/**
 * Presentation cues (Phase 5, AUD-01/RND-03): the vocabulary of things the
 * player should hear or see, a fixed ring that carries them from the 120 Hz
 * step path to the render frame, and the adapter that turns the rules'
 * registered hits (`ReactiveFeedback`, `TargetFeedback`) into cues and flashes.
 *
 * Step-path writes, render-frame reads (the collision-router contract):
 * - producers call `push()` on the fixed step; it writes scalars into one of
 *   `capacity` records preallocated at construction, so a push never allocates;
 * - the render frame reads `at(i)` for `i < size`, plays each cue, then calls
 *   `clear()`;
 * - records are pooled and rewritten after `clear()`, so a reader copies out
 *   anything it keeps and never retains the record itself;
 * - on overflow the NEWEST cue is dropped and counted (`dropped`); the ring
 *   never grows (T-05-01).
 *
 * There is no wall or chute cue kind: walls flash but stay silent by
 * construction (D-03).
 *
 * One headline sound at a time (10 D-22): while the fanfare of a completed mission or of a jackpot
 * rings (`fanfareRings`), `orbit` is left out here and `bankClear`, `lockLit`, `sweep` and
 * `skillShot` in the presentation observer. Only the sound is: points, lamps, glints and texts stay.
 *
 * Engine-agnostic and DOM-free: the only imports from the rules are types and two
 * tuning values.
 */

import type { SaveKind } from "../game/game-session";
import type { Missions } from "../game/missions";
import type { Multiball } from "../game/multiball";
import type { ReactiveFeedback } from "../game/reactive-elements";
import type { TargetFeedback } from "../game/table-targets";
import { SPINNER_MAX_SPEED, SPINNER_RATE_PER_SPEED, type NudgeDir } from "../game/tuning";
import { BALL_RADIUS_M, ballMass } from "../physics/constants";

/** Every presentation cue the game can emit. */
export type CueKind =
  | "bumper"
  | "slingshot"
  | "rollover"
  | "lane"
  | "bank"
  | "flipperUp"
  | "flipperDown"
  | "launch"
  | "drain"
  | "tilt"
  | "warning"
  | "start"
  | "gameOver"
  | "nudge"
  | "skillShot"
  | "ballSave"
  | "highScore"
  | "bonusTick"
  | "spin"
  | "orbit"
  | "target"
  | "sweep"
  | "bankClear"
  | "bankReset"
  | "ballLost"
  | "saucerCatch"
  | "saucerWarn"
  | "saucerEject"
  | "missionStart"
  | "missionTick"
  | "missionDone"
  | "rankUp"
  | "missionFail"
  | "lockLit"
  | "ballLocked"
  | "doubleDawn"
  | "jackpot"
  | "jackpotUp"
  | "jackpotLit"
  | "multiballEnd"
  | "ballClack"
  | "firstLight"
  | "firstLightEnd";

/** All 43 cue kinds, for exhaustive tests. */
export const CUE_KINDS: readonly CueKind[] = Object.freeze([
  "bumper",
  "slingshot",
  "rollover",
  "lane",
  "bank",
  "flipperUp",
  "flipperDown",
  "launch",
  "drain",
  "tilt",
  "warning",
  "start",
  "gameOver",
  "nudge",
  "skillShot",
  "ballSave",
  "highScore",
  "bonusTick",
  "spin",
  "orbit",
  "target",
  "sweep",
  "bankClear",
  "bankReset",
  "ballLost",
  "saucerCatch",
  "saucerWarn",
  "saucerEject",
  "missionStart",
  "missionTick",
  "missionDone",
  "rankUp",
  "missionFail",
  "lockLit",
  "ballLocked",
  "doubleDawn",
  "jackpot",
  "jackpotUp",
  "jackpotLit",
  "multiballEnd",
  "ballClack",
  "firstLight",
  "firstLightEnd",
]);

/** One recorded cue, as the render frame reads it. */
export interface Cue {
  readonly kind: CueKind;
  readonly elementId: number;
  /** In [0, 1]; clamped on push. */
  readonly strength: number;
}

/** Ring capacity: far above a frame's worth of cues (bumper rearm caps ~60/s). */
export const CUE_QUEUE_CAPACITY = 64;

/** Ball speed change (m/s) that counts as a full-strength kick (research A4). */
export const KICK_REF_SPEED = 8;

/** The fastest a spinner plate can turn (17.55 turns/s): a tick of full strength (09 D-25). */
const SPIN_REF_RATE = SPINNER_RATE_PER_SPEED * SPINNER_MAX_SPEED;

/**
 * Element id of the tick of a lit turn. No table element has it. The `spin` recipe gives it
 * a higher pitch, so a cue needs no field for "lit" (09-UI-SPEC, "Sound Contract").
 */
export const LIT_SPIN_CUE_ID = 731;

/** A soft registered kick, or a soft hit on a drop target, still flashes at least this strong. */
export const KICK_FLASH_FLOOR = 0.5;

/**
 * How long after a completed mission or a jackpot no other headline sound starts: the length of
 * the longest fanfares, `rankUp` and `jackpotUp`, which are over after 1.33 s. It is a matter of
 * presentation, so it stands here and not in `tuning.ts`.
 */
export const FANFARE_QUIET_STEPS = 160;

/** What tells whether the fanfare of a mission rings: the age of the last completion. */
export type FanfareClock = Pick<Missions, "getCompletionAge">;

/** What tells whether the fanfare of a jackpot rings: its age. */
export type JackpotClock = Pick<Multiball, "getJackpotAge">;

/** Whether something of this age (steps, -1 for never) still has its fanfare. */
function ringsAt(age: number): boolean {
  return age >= 0 && age <= FANFARE_QUIET_STEPS;
}

/**
 * Whether the fanfare of a completed mission or of a jackpot rings, from the step of the event to
 * `FANFARE_QUIET_STEPS` steps after it. False without both. A tilt and game over end the ages
 * and so the quiet time, but nothing that would sound is paid before the next ball is launched.
 */
export function fanfareRings(
  missions: FanfareClock | null,
  multiball: JackpotClock | null = null,
): boolean {
  return (
    (missions !== null && ringsAt(missions.getCompletionAge())) ||
    (multiball !== null && ringsAt(multiball.getJackpotAge()))
  );
}

/** Clamp to [0, 1]; NaN and anything <= 0 become 0. */
export function clamp01(x: number): number {
  if (!(x > 0)) return 0;
  return x >= 1 ? 1 : x;
}

/**
 * Kick strength from a raw post-solve impulse: the ball's speed change J / m
 * normalized to `refSpeed`, clamped to [0, 1].
 */
export function impulseStrength(
  normalImpulse: number,
  ballMassKg: number,
  refSpeed: number = KICK_REF_SPEED,
): number {
  return clamp01(normalImpulse / (ballMassKg * refSpeed));
}

/** Where element flashes are recorded (the render side implements it). */
export interface FlashSink {
  record(elementId: number, strength: number): void;
}

/**
 * Where registered hits reach the presentation effects (06-09: the screen
 * shake; 06-12: the impact particles at the contact point (px, py); 09-10: a paid orbit
 * at the arrow of its lane; 09-14: a dropped target at the contact point). Step-path
 * writes of scalars only; the render side implements it and never holds a
 * world or rules handle.
 */
export interface FxSink {
  onKick(
    kind: "bumper" | "slingshot",
    elementId: number,
    strength: number,
    px: number,
    py: number,
  ): void;
  onSensor(kind: "rollover" | "lane", elementId: number, bank: boolean): void;
  onOrbit(elementId: number): void;
  onTarget(elementId: number, strength: number, px: number, py: number): void;
}

/**
 * Where the presentation observer's game events reach the presentation
 * effects (06-09). The render side implements it; scalar step-path writes
 * only. Lives here beside `FxSink` so render never imports the sandbox
 * composition layer (06-REVIEW IN-03).
 */
export interface ObserverFx {
  onNudge(dir: NudgeDir): void;
  onTilt(): void;
  /** A drain that costs the ball, or that the save of the only ball brings back (11 D-22). */
  onDrain(): void;
  /** A skill-shot award through rollover `laneId` (06-13). */
  onSkillShot(laneId: number): void;
  /** A ball save of `kind` (06-13). */
  onSave(kind: SaveKind | "none"): void;
  /** The whole drop bank was cleared (09-15). */
  onBankClear(): void;
  /** Ball search gave a ball up, which last was at (x, y) in m (09-15, D-33). */
  onGiveUp(x: number, y: number): void;
  /** The saucer caught a ball (09-19). */
  onSaucerCatch(): void;
  /** The saucer sent its ball off (09-19). */
  onSaucerEject(): void;
  /** A jackpot was paid by the shot at `elementId` (11-14, 12 D-29). */
  onJackpot(elementId: number): void;
}

/** A pooled, mutable cue record. */
interface CueRecord {
  kind: CueKind;
  elementId: number;
  strength: number;
}

/** Fixed-capacity FIFO of cues; drop-newest on overflow, never grows. */
export class CueQueue {
  private readonly records: CueRecord[];
  private readonly capacity: number;
  private count = 0;
  private droppedCount = 0;

  constructor(capacity: number = CUE_QUEUE_CAPACITY) {
    const cap = Math.max(1, Math.floor(capacity));
    this.capacity = cap;
    this.records = new Array<CueRecord>(cap);
    for (let i = 0; i < cap; i++) {
      this.records[i] = { kind: "bumper", elementId: -1, strength: 0 };
    }
  }

  /**
   * Record a cue. Strength is clamped to [0, 1] (NaN as 0). Returns false and
   * counts a drop when the ring is full.
   */
  push(kind: CueKind, elementId: number, strength: number): boolean {
    if (this.count >= this.capacity) {
      this.droppedCount++;
      return false;
    }
    const r = this.records[this.count];
    if (!r) return false;
    r.kind = kind;
    r.elementId = elementId;
    r.strength = clamp01(strength);
    this.count++;
    return true;
  }

  /**
   * Take the newest cue of `kind` back, for a sound that the rest of its step made superfluous.
   * The others keep their order, and the record goes back to the free ones. Returns false when
   * there is none.
   */
  withdraw(kind: CueKind): boolean {
    let i = this.count - 1;
    while (i >= 0 && this.records[i]?.kind !== kind) i--;
    const taken = this.records[i];
    if (!taken) return false;
    this.count--;
    for (; i < this.count; i++) {
      const next = this.records[i + 1];
      if (next) this.records[i] = next;
    }
    this.records[this.count] = taken;
    return true;
  }

  /** Cues recorded since the last `clear()`. */
  get size(): number {
    return this.count;
  }

  /** The i-th oldest cue, or undefined out of range. Do not retain it. */
  at(i: number): Cue | undefined {
    if (!(i >= 0 && i < this.count)) return undefined;
    return this.records[i];
  }

  /** Forget every recorded cue (the records are reused). */
  clear(): void {
    this.count = 0;
  }

  /** Cues dropped on overflow since construction. */
  get dropped(): number {
    return this.droppedCount;
  }
}

/** Mass of the game ball, computed once (never hardcoded). */
const BALL_MASS = ballMass(BALL_RADIUS_M);

/**
 * Turns the rules' registered hits into cues, flashes and effects (the optional
 * `FxSink`, forwarded after the cue and flash writes). Total: scalar writes
 * only, no allocation, no world or rules handle (T-05-03).
 */
export class CueFeedback implements ReactiveFeedback, TargetFeedback {
  private readonly cues: CueQueue;
  private readonly flash: FlashSink | null;
  private readonly fx: FxSink | null;
  /** The missions, once they are attached. Until then nothing is left out. */
  private missions: FanfareClock | null = null;
  /** The multiball, once it is attached. Its jackpots have the same quiet time. */
  private multiball: JackpotClock | null = null;

  constructor(cues: CueQueue, flash: FlashSink | null = null, fx: FxSink | null = null) {
    this.cues = cues;
    this.flash = flash;
    this.fx = fx;
  }

  /**
   * Link the missions, right after `composeGame()`: the feedback is built before the game and
   * handed to it. Once only.
   */
  attachMissions(missions: FanfareClock): void {
    if (this.missions !== null) throw new Error("the missions are already attached");
    this.missions = missions;
  }

  /** Link the multiball at the same moment. Once only. */
  attachMultiball(multiball: JackpotClock): void {
    if (this.multiball !== null) throw new Error("the multiball is already attached");
    this.multiball = multiball;
  }

  onKick(
    kind: "bumper" | "slingshot",
    elementId: number,
    normalImpulse: number,
    px: number,
    py: number,
  ): void {
    const s = impulseStrength(normalImpulse, BALL_MASS);
    this.cues.push(kind, elementId, s);
    if (this.flash) this.flash.record(elementId, Math.max(KICK_FLASH_FLOOR, s));
    if (this.fx) this.fx.onKick(kind, elementId, s, px, py);
  }

  onSensor(kind: "rollover" | "lane", elementId: number, bank: boolean): void {
    this.cues.push(bank ? "bank" : kind, elementId, 1);
    if (this.flash) this.flash.record(elementId, 1);
    if (this.fx) this.fx.onSensor(kind, elementId, bank);
  }

  /**
   * One tick per paid turn, higher and louder the faster the plate turns. No flash: up to
   * 17 of them a second would strobe (09-UI-SPEC, "3. Spinner").
   */
  onSpin(elementId: number, rate: number, lit: boolean): void {
    this.cues.push("spin", lit ? LIT_SPIN_CUE_ID : elementId, rate / SPIN_REF_RATE);
  }

  /**
   * A paid orbit: its hum, and its glint. No flash, because the line is not drawn (09-10). No hum
   * while a fanfare rings. The rules tell the missions first, so the orbit that completes one
   * comes here behind its completion.
   */
  onOrbit(elementId: number): void {
    if (!fanfareRings(this.missions, this.multiball)) this.cues.push("orbit", elementId, 1);
    if (this.fx) this.fx.onOrbit(elementId);
  }

  /** A dropped target (09-14): its clack, its flash, its sparks and a small shake. */
  onTarget(elementId: number, normalImpulse: number, px: number, py: number): void {
    const s = impulseStrength(normalImpulse, BALL_MASS);
    this.cues.push("target", elementId, s);
    if (this.flash) this.flash.record(elementId, Math.max(KICK_FLASH_FLOOR, s));
    if (this.fx) this.fx.onTarget(elementId, s, px, py);
  }
}
