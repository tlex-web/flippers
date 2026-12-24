/**
 * Concurrent voice limiter (Phase 5, AUD-01, research Pitfall 7, T-05-10).
 *
 * The bumper cluster can fire about 60 cues a second (6-step rearm, three
 * bumpers); voicing all of them would pile up into distortion and audio-thread
 * load. The pool keeps at most `maxVoices` voices sounding and each cue kind
 * at or under its recipe cap. Admitting a voice over its kind's cap steals the
 * oldest voice of that kind. While the pool is full, admitting one steals the
 * least important voice, and among equals the oldest, so a bumper storm cannot
 * cut off a drain or a skill shot (phase 9, D-25). A new sound that ranks below
 * every sounding one is refused instead: nothing is stolen and nothing starts.
 *
 * A stolen voice gets a `STEAL_FADE_S` linear fade so the cut does not click.
 * "Oldest" is the earliest `startedAt`, ties broken by admission order, so the
 * same cue sequence always steals the same voices (deterministic automation
 * logs).
 *
 * Bookkeeping only: the engine builds and wires voices; the pool sees handles
 * (their envelope gains, sources and a `teardown` the engine supplies). The
 * active list is a plain array that never grows past `maxVoices`; allocation
 * stays event-rate (one handle per voice), never per frame or per step.
 *
 * A voice normally detaches itself in its last source's `onended`. A context
 * that is not rendering (still starting, or suspended) never fires `onended`,
 * so a voice stolen there (`rendering` false) is torn down at once, and
 * `discardAll` tears down every voice the engine will no longer let play. The
 * 16-voice bound therefore holds for the audio graph, not only for this list.
 */

import type { CueKind } from "../app/cue-queue";
import type { AudioParamLike, ScheduledSourceLike } from "./audio-context-like";
import { envelopeValueAt, type EnvPoint } from "./envelope";

/** Most voices sounding at once (assumption A3). */
export const MAX_VOICES = 16;

/** Linear fade applied to a stolen voice (s). */
export const STEAL_FADE_S = 0.005;

/** A stolen voice's sources stop this long after the fade ends (s). */
export const STEAL_STOP_PAD_S = 0.0005;

/** How important a sound is when the pool is full (phase 9, D-25). */
export type VoicePriority = "low" | "middle" | "high";

/** The order of the three ranks: a lower number is stolen first. */
const RANK: Readonly<Record<VoicePriority, number>> = Object.freeze({
  low: 0,
  middle: 1,
  high: 2,
});

/** What the pool needs to know about one sounding voice. */
export interface VoiceHandle {
  readonly kind: CueKind;
  /** The rank its recipe gives the kind. */
  readonly priority: VoicePriority;
  /** When the voice starts (audio clock, s). */
  readonly startedAt: number;
  /** When its last source stops (audio clock, s). */
  readonly endsAt: number;
  /**
   * Every envelope gain of the voice, with the points scheduled on it, so a
   * steal can anchor the fade at the gain's live level.
   */
  readonly envs: readonly { readonly gain: AudioParamLike; readonly points: readonly EnvPoint[] }[];
  /** Every source of the voice (each already started). */
  readonly sources: readonly ScheduledSourceLike[];
  /**
   * Disconnect every node of the voice from the master bus (the body of its
   * `onended`, minus the pool release). Called when the voice is stolen on a
   * context that is not rendering, or discarded; must be safe to call twice.
   */
  readonly teardown: () => void;
}

/**
 * Freeze a parameter at `value`, its level at `time`, so a following ramp
 * starts there. A linear or exponential ramp always starts at the previous
 * automation event, never at "now", so the hold must leave an event at `time`:
 * - with `cancelAndHoldAtTime` the in-progress ramp is cut at `time`, and the
 *   explicit set covers the cases where nothing is inserted (a hold segment,
 *   or past the last point), where the ramp would otherwise start from a stale
 *   earlier event;
 * - Firefox has no `cancelAndHoldAtTime`: the pending automation is cancelled
 *   from `time` and re-created up to it with an exponential ramp to `value`,
 *   which retraces the cancelled set/exp segment exactly (envelope points are
 *   all set or exp), so the level between now and `time` does not jump.
 */
export function holdAt(param: AudioParamLike, time: number, value: number): void {
  if (typeof param.cancelAndHoldAtTime === "function") {
    param.cancelAndHoldAtTime(time);
    param.setValueAtTime(value, time);
  } else {
    param.cancelScheduledValues(time);
    if (value > 0) param.exponentialRampToValueAtTime(value, time);
    else param.setValueAtTime(value, time);
  }
}

export class VoicePool {
  private readonly maxVoices: number;
  /** Sounding voices in admission order. */
  private readonly active: VoiceHandle[] = [];

  constructor(maxVoices: number = MAX_VOICES) {
    this.maxVoices = Math.max(1, Math.floor(maxVoices));
  }

  /**
   * Make room for one new voice of `kind` starting at `now`: drop voices that
   * have ended, steal the oldest of this kind while the kind is at or above
   * `cap`, then the least important voice while the pool is full. Returns false
   * when the pool is full and every sounding voice outranks `priority`: then
   * nothing was stolen and the caller must not build the voice. A new sound of
   * the same rank as the least important voice still replaces it.
   *
   * `rendering` is false when the context is not rendering: a voice stolen then
   * is torn down at once, because its `onended` will not fire. Required, not
   * defaulted, so a caller that forgets it gets a type error rather than a quiet
   * leak on a context that never renders (05-REVIEW IN-07).
   */
  admit(
    kind: CueKind,
    cap: number,
    now: number,
    rendering: boolean,
    priority: VoicePriority,
  ): boolean {
    this.prune(now);
    const limit = Math.max(1, Math.floor(cap));
    while (this.activeCount(kind) >= limit && this.steal(this.oldest(kind), now, rendering));
    while (this.active.length >= this.maxVoices) {
      const index = this.leastImportant();
      const v = this.active[index];
      if (!v) break;
      if (RANK[priority] < RANK[v.priority]) return false;
      this.steal(index, now, rendering);
    }
    return true;
  }

  /**
   * Track a voice built after `admit`. Never grows past the cap: the engine
   * always admits first, so its steal loop only runs for a caller that skips
   * `admit` (a public-API invariant, kept on purpose). The voice exists already,
   * so it is never refused: the least important voice goes. `rendering` as in
   * `admit`, required for the same reason.
   */
  add(v: VoiceHandle, rendering: boolean): void {
    while (
      this.active.length >= this.maxVoices &&
      this.steal(this.leastImportant(), v.startedAt, rendering)
    );
    this.active.push(v);
  }

  /**
   * Stop, tear down and forget every voice, for a context that will not
   * render them (a starting window that expired, or a suspended context).
   * Each voice is faded and stopped as in a steal, then disconnected at once.
   */
  discardAll(now: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) this.steal(i, now, false);
  }

  /** Forget a voice (its `onended`); a no-op if it is no longer tracked. */
  release(v: VoiceHandle): void {
    const i = this.active.indexOf(v);
    if (i >= 0) this.active.splice(i, 1);
  }

  /** Sounding voices, of one kind or in total. */
  activeCount(kind?: CueKind): number {
    if (kind === undefined) return this.active.length;
    let n = 0;
    for (let i = 0; i < this.active.length; i++) if (this.active[i]?.kind === kind) n++;
    return n;
  }

  /** Drop voices whose last source has stopped by `now` (onended may lag). */
  private prune(now: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const v = this.active[i];
      if (v && v.endsAt <= now) this.active.splice(i, 1);
    }
  }

  /** Index of the earliest-starting voice of `kind`; the first admitted wins ties. */
  private oldest(kind: CueKind): number {
    let best = -1;
    let bestStart = Infinity;
    for (let i = 0; i < this.active.length; i++) {
      const v = this.active[i];
      if (!v || v.kind !== kind) continue;
      if (v.startedAt < bestStart) {
        best = i;
        bestStart = v.startedAt;
      }
    }
    return best;
  }

  /**
   * Index of the voice to steal from a full pool: the lowest rank, among those
   * the earliest start, among those the first admitted. -1 when it is empty.
   */
  private leastImportant(): number {
    let best = -1;
    let bestRank = Infinity;
    let bestStart = Infinity;
    for (let i = 0; i < this.active.length; i++) {
      const v = this.active[i];
      if (!v) continue;
      const rank = RANK[v.priority];
      if (rank < bestRank || (rank === bestRank && v.startedAt < bestStart)) {
        best = i;
        bestRank = rank;
        bestStart = v.startedAt;
      }
    }
    return best;
  }

  /**
   * Fade the voice at `index` out over STEAL_FADE_S from `now`, stop it and
   * forget it; when the context is not `rendering`, also tear it down now
   * (it has no `onended` to do it). False when `index` resolves to no voice
   * (ends the caller's loop).
   */
  private steal(index: number, now: number, rendering: boolean): boolean {
    const v = this.active[index];
    if (!v) return false;
    this.active.splice(index, 1);
    const fadeEnd = now + STEAL_FADE_S;
    for (let i = 0; i < v.envs.length; i++) {
      const env = v.envs[i];
      if (!env) continue;
      holdAt(env.gain, now, envelopeValueAt(env.points, now));
      env.gain.linearRampToValueAtTime(0, fadeEnd);
    }
    const stop = fadeEnd + STEAL_STOP_PAD_S;
    for (let i = 0; i < v.sources.length; i++) v.sources[i]?.stop(stop);
    if (!rendering) v.teardown();
    return true;
  }
}
