/**
 * Presentation effects (06-09, D-17, D-23/D-24): the one tracker the step path
 * writes and the renderer reads.
 *
 * Inputs, all step-path scalar writes:
 * - `FxSink` (from `CueFeedback`): registered bumper and slingshot kicks add
 *   trauma at TRAUMA_BUMPER / TRAUMA_SLING times the kick strength and burst
 *   into particles at the contact point (06-12, PLSH-02, D-19): a bumper emits
 *   one shockwave ring at its center and round(12 + 4 * strength) sparks from
 *   its rim, a slingshot round(6 + 4 * strength) sparks along its kick-face
 *   normal; a rollover or inlane pass adds no shake (D-17: the bank bonus gets
 *   lights only) but sparkles (06-13, D-19): one reward glint and 3 or 4 motes
 *   at the sensor's path midpoint, in the rollover kinds for "rollover" (a
 *   bank pass is a rollover pass) and the inlane kinds for "lane"; a paid orbit does the
 *   same in the orbit kinds, in the glow of its lane's arrow (09-10); a dropped target
 *   adds TRAUMA_TARGET times the hit's strength and throws round(5 + 3 * strength) sparks
 *   of its own kind from the contact point, away from the wall (09-14);
 * - `ObserverFx` (from `PresentationObserver`): an accepted nudge kicks the view,
 *   a tilt adds TRAUMA_TILT, a drain adds TRAUMA_DRAIN, unless a multiball brings the ball back
 *   or another one is left (11-15): then the observer does not report it here; a skill-shot award
 *   plays the reward glint and motes in the skill kinds at the awarded lane, and
 *   a kickback save throws SAVE_SPARK_COUNT save sparks along the top of the post
 *   within SAVE_SPARK_SPREAD_RAD of straight up (06-13); a backstop save throws
 *   none (it already shakes as a drain). A cleared drop bank shows one glint and 3 motes in
 *   front of each slot, and no shake of its own (09-15). A ball that ball search gives up
 *   leaves one ring where it was, and no shake: it did not drain (D-33). A ball caught in the
 *   saucer adds TRAUMA_SAUCER and one ring around the cup, and its eject throws
 *   SAUCER_SPARK_COUNT sparks to the left, without a shake (09-19). A paid jackpot throws a
 *   ring and two sparks in each of six directions at the shot that paid it, saucer, orbit or
 *   drop target, without a shake of its own (11-14, 12-03, 12 D-29).
 * `tick()` runs once per fixed step in `onPostStep` (after `lamps.update()`,
 * before `flash.tick()`) and advances every effect clock.
 *
 * Read-only by construction: it holds the resolved table geometry (emitter
 * geometry is precomputed from it per element id) and no world or rules
 * handle, so nothing here can write the simulation. Allocation-free after
 * construction. Particles stay on under reduced motion (D-18).
 */

import type { FxSink, ObserverFx } from "../app/cue-queue";
import { deriveKickFace } from "../game/reactive-elements";
import type { SaveKind } from "../game/game-session";
import type { NudgeDir } from "../game/tuning";
import { BALL_RADIUS_M, FIXED_DT } from "../physics/constants";
import type { Vec2 } from "../physics/types";
import { pathMidpoint, type ResolvedElement } from "../table/resolve";
import type { Bar } from "../table/spec";
import { maxElementId } from "./flash";
import { orbitGlowCenter, SAUCER_HOLE_M } from "./lamps";
import {
  GLINT_INLANE,
  GLINT_ORBIT,
  GLINT_ROLLOVER,
  GLINT_SKILL,
  GLINT_TARGET,
  MOTE_INLANE,
  MOTE_ORBIT,
  MOTE_ROLLOVER,
  MOTE_SKILL,
  MOTE_TARGET,
  ParticlePool,
  RING,
  RING_BALL,
  RING_JACKPOT,
  RING_SAUCER,
  SPARK_BUMPER,
  SPARK_JACKPOT,
  SPARK_SAUCER,
  SPARK_SAVE,
  SPARK_SLING,
  SPARK_TARGET,
} from "./particles";
import {
  ShakeTracker,
  TRAUMA_BUMPER,
  TRAUMA_DRAIN,
  TRAUMA_SAUCER,
  TRAUMA_SLING,
  TRAUMA_TARGET,
  TRAUMA_TILT,
} from "./shake";

const DEG = Math.PI / 180;

/** Shockwave ring life, of a bumper, a ball given up and a catch: 24 fixed steps (UI-SPEC). */
export const RING_LIFE_S = 24 * FIXED_DT;
/**
 * The ring of a jackpot lives twice as long, so that it is told from the rays (12 D-29): 48 fixed
 * steps. The ages of the pool are 32-bit sums, and 48 steps add up to a hair less than 0.4 s. So
 * the life ends that much earlier, or the ring would be drawn a 49th time.
 */
export const JACKPOT_RING_LIFE_S = (48 - 1e-4) * FIXED_DT;
/** Bumper sparks: count round(BASE + PER_STRENGTH * s), spread, speed and life (D-19). */
export const BUMPER_SPARK_BASE = 12;
export const BUMPER_SPARK_PER_STRENGTH = 4;
export const BUMPER_SPARK_SPREAD_RAD = 80 * DEG;
export const BUMPER_SPARK_SPEED_MIN = 1.5;
export const BUMPER_SPARK_SPEED_MAX = 3.0;
export const BUMPER_SPARK_LIFE_MIN = 0.3;
export const BUMPER_SPARK_LIFE_MAX = 0.45;
/** Slingshot sparks (UI-SPEC: round(6 + 4s), +/- 35 degrees of the face normal). */
export const SLING_SPARK_BASE = 6;
export const SLING_SPARK_PER_STRENGTH = 4;
export const SLING_SPARK_SPREAD_RAD = 35 * DEG;
export const SLING_SPARK_SPEED_MIN = 1.2;
export const SLING_SPARK_SPEED_MAX = 2.4;
export const SLING_SPARK_LIFE_MIN = 0.2;
export const SLING_SPARK_LIFE_MAX = 0.32;
/**
 * Drop target sparks (09-UI-SPEC, "2. Drop targets"): round(5 + 3s), with the spread, speed
 * and life of the sling's.
 */
export const TARGET_SPARK_BASE = 5;
export const TARGET_SPARK_PER_STRENGTH = 3;

/**
 * A cleared bank (09-UI-SPEC, "2. Drop targets"): the glint and the motes of each slot stand
 * at this x (m), in front of the empty slot. The glint is at the slot's middle. The three
 * motes start this far apart (m), one above the other: all in one place they add up to a
 * yellow spot, because particles are drawn under "lighter".
 */
export const BANK_CLEAR_X_M = 0.12;
export const BANK_CLEAR_MOTE_STEP_M = 0.07;

/** Motes per reward: REWARD_MOTES_MIN or one more, drawn from the pool's stream (UI-SPEC: 3-4). */
export const REWARD_MOTES_MIN = 3;
/**
 * Kickback save sparks (UI-SPEC post flourish): this many, within +/- the
 * spread of straight up (0, -1), evenly along the post's top edge, on the bumper
 * (impact) speed and life ranges.
 */
export const SAVE_SPARK_COUNT = 10;
export const SAVE_SPARK_SPREAD_RAD = 80 * DEG;

/**
 * The saucer (09-UI-SPEC, "5. Saucer"). The ring of a catch starts just outside the lamp ring
 * (m), which would hide it, and grows to twice that (UI-08, 10 D-32). The sparks of an eject
 * leave the left edge of the hole, with the spread, speed and life of the sling's.
 */
export const SAUCER_CATCH_RING_M = 1.8 * BALL_RADIUS_M;
export const SAUCER_SPARK_COUNT = 6;

/**
 * A paid jackpot, by the kind of shot that paid it (12-UI-SPEC, "Payoff of a Jackpot"). Its ring
 * starts `ringM` from the middle (m) and grows to twice that. In each direction, in degrees from
 * straight up and clockwise like the rays of the lamp, `JACKPOT_SPARKS_PER_ANGLE` sparks start
 * `sparksFromM` from the middle and fly outward within the spread, with the speed and life of a
 * bumper's.
 */
interface PayoffShape {
  readonly ringM: number;
  readonly sparksFromM: number;
  readonly anglesDeg: readonly number[];
}
export const JACKPOT_SPARKS_PER_ANGLE = 2;
export const JACKPOT_SPARK_SPREAD_RAD = 20 * DEG;
/** Between the rays of the lamp. No spark starts over the cup, or it would cover the ball there. */
const PAYOFF_SAUCER: PayoffShape = {
  ringM: 0.3,
  sparksFromM: 0.4,
  anglesDeg: [0, 60, 120, 180, 240, 300],
};
const PAYOFF_ORBIT: PayoffShape = { ...PAYOFF_SAUCER, ringM: 0.18, sparksFromM: 0.22 };
/** All into the table. */
const PAYOFF_TARGET: PayoffShape = {
  ringM: 0.18,
  sparksFromM: 0.1,
  anglesDeg: [15, 45, 75, 105, 135, 165],
};
/** The payoff of a drop target stands this far (m) from the wall, at the middle of its slot. */
const PAYOFF_FROM_WALL_M = 0.2;

/** Where one shot pays off, and how. */
interface Payoff extends PayoffShape {
  readonly x: number;
  readonly y: number;
}

/** Which award shows at an element, as the codes in `rewardAt`. 0 is none. */
const AT_ROLLOVER = 1;
const AT_LANE = 2;
const AT_ORBIT = 3;

/** Spark count for a kick strength, with the strength clamped to [0, 1]. */
function sparkCount(base: number, perStrength: number, strength: number): number {
  const s = strength > 0 ? (strength < 1 ? strength : 1) : 0;
  return Math.round(base + perStrength * s);
}

export class EffectsTracker implements FxSink, ObserverFx {
  /** The whole-view shake (kick and trauma). */
  readonly shake: ShakeTracker = new ShakeTracker();
  /** The particles (bumper rings and sparks, sling sparks, reward glints and motes). */
  readonly particles: ParticlePool = new ParticlePool();
  /** The resolved table, for the emitter geometry. */
  readonly elements: readonly ResolvedElement[];
  /** Per element id: a bumper's center and radius (radius 0 when not a bumper). */
  private readonly bumperX: Float64Array;
  private readonly bumperY: Float64Array;
  private readonly bumperR: Float64Array;
  /** Per element id: a slingshot's unit kick-face normal (0, 0 when none). */
  private readonly slingNx: Float64Array;
  private readonly slingNy: Float64Array;
  /**
   * Per element id: where its award shows, and which one. A rollover's or an inlane's path
   * midpoint, or the glow of an orbit's arrow.
   */
  private readonly rewardX: Float64Array;
  private readonly rewardY: Float64Array;
  private readonly rewardAt: Uint8Array;
  /** Per element id: 1 for a drop target. */
  private readonly isTarget: Uint8Array;
  /** Middle (y, m) of each drop target's slot. */
  private readonly slotY: number[] = [];
  /** The ball-save post's bar (null when the table has none). */
  private postBar: Bar | null = null;
  /** The center of the saucer (null when the table has none). */
  private cupAt: Vec2 | null = null;
  /** By element id: the payoff of every shot that can pay a jackpot. */
  private readonly payoffs = new Map<number, Payoff>();
  private readonly maxId: number;

  constructor(elements: readonly ResolvedElement[]) {
    this.elements = elements;
    const m = maxElementId(elements);
    this.maxId = m;
    this.bumperX = new Float64Array(m + 1);
    this.bumperY = new Float64Array(m + 1);
    this.bumperR = new Float64Array(m + 1);
    this.slingNx = new Float64Array(m + 1);
    this.slingNy = new Float64Array(m + 1);
    this.rewardX = new Float64Array(m + 1);
    this.rewardY = new Float64Array(m + 1);
    this.rewardAt = new Uint8Array(m + 1);
    this.isTarget = new Uint8Array(m + 1);
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      if (!el || !(el.id >= 0)) continue;
      if (el.kind === "bumper" && el.circle) {
        this.bumperX[el.id] = el.circle.center.x;
        this.bumperY[el.id] = el.circle.center.y;
        this.bumperR[el.id] = el.circle.radius;
      } else if (el.kind === "slingshot") {
        const face = deriveKickFace(el);
        if (face) {
          this.slingNx[el.id] = face.nx;
          this.slingNy[el.id] = face.ny;
        }
      } else if ((el.kind === "rollover" || el.kind === "lane") && el.vertices.length > 0) {
        const mid = pathMidpoint(el);
        this.rewardX[el.id] = mid.x;
        this.rewardY[el.id] = mid.y;
        this.rewardAt[el.id] = el.kind === "lane" ? AT_LANE : AT_ROLLOVER;
      } else if (el.kind === "orbit") {
        const glow = orbitGlowCenter(el);
        if (!glow) continue;
        this.rewardX[el.id] = glow.x;
        this.rewardY[el.id] = glow.y;
        this.rewardAt[el.id] = AT_ORBIT;
        this.payoffs.set(el.id, { ...PAYOFF_ORBIT, x: glow.x, y: glow.y });
      } else if (el.kind === "target") {
        this.isTarget[el.id] = 1;
        const ys = el.vertices.map((v) => v.y);
        const y = (Math.min(...ys) + Math.max(...ys)) / 2;
        this.slotY.push(y);
        const wallX = Math.min(...el.vertices.map((v) => v.x));
        this.payoffs.set(el.id, { ...PAYOFF_TARGET, x: wallX + PAYOFF_FROM_WALL_M, y });
      } else if (el.kind === "post") {
        this.postBar = el.bar;
      } else if (el.kind === "saucer") {
        const at = el.circle?.center ?? null;
        this.cupAt = at;
        if (at) this.payoffs.set(el.id, { ...PAYOFF_SAUCER, x: at.x, y: at.y });
      }
    }
  }

  /**
   * A registered kick at contact point (px, py): trauma scaled by the kick
   * strength, then the particle burst for the element (none for an unknown id).
   */
  onKick(
    kind: "bumper" | "slingshot",
    elementId: number,
    strength: number,
    px: number,
    py: number,
  ): void {
    this.shake.addTrauma((kind === "bumper" ? TRAUMA_BUMPER : TRAUMA_SLING) * strength);
    if (!Number.isInteger(elementId) || elementId < 0 || elementId > this.maxId) return;
    if (kind === "bumper") this.burstBumper(elementId, strength, px, py);
    else this.burstSling(elementId, strength, px, py);
  }

  /** One ring at the bumper center and the sparks from the rim point toward the contact. */
  private burstBumper(id: number, strength: number, px: number, py: number): void {
    const r = this.bumperR[id] ?? 0;
    if (!(r > 0)) return;
    const cx = this.bumperX[id] ?? 0;
    const cy = this.bumperY[id] ?? 0;
    let nx = px - cx;
    let ny = py - cy;
    const len = Math.hypot(nx, ny);
    if (len > 1e-9 && Number.isFinite(len)) {
      nx /= len;
      ny /= len;
    } else {
      nx = 0;
      ny = -1;
    }
    const pool = this.particles;
    pool.emitRing(RING, cx, cy, r, RING_LIFE_S);
    const sx = cx + r * nx;
    const sy = cy + r * ny;
    const n = sparkCount(BUMPER_SPARK_BASE, BUMPER_SPARK_PER_STRENGTH, strength);
    for (let k = 0; k < n; k++) {
      pool.emitSpark(
        SPARK_BUMPER,
        sx,
        sy,
        nx,
        ny,
        BUMPER_SPARK_SPREAD_RAD,
        BUMPER_SPARK_SPEED_MIN,
        BUMPER_SPARK_SPEED_MAX,
        BUMPER_SPARK_LIFE_MIN,
        BUMPER_SPARK_LIFE_MAX,
      );
    }
  }

  /** Sparks from the contact point along the sling's kick-face normal. */
  private burstSling(id: number, strength: number, px: number, py: number): void {
    const nx = this.slingNx[id] ?? 0;
    const ny = this.slingNy[id] ?? 0;
    if (nx === 0 && ny === 0) return;
    const n = sparkCount(SLING_SPARK_BASE, SLING_SPARK_PER_STRENGTH, strength);
    this.burstFrom(SPARK_SLING, n, px, py, nx, ny);
  }

  /**
   * `n` sparks of `kind` from the contact point (px, py) around the direction (nx, ny), with
   * the spread, speed and life of the sling's. None from a point that is no number.
   */
  private burstFrom(kind: number, n: number, px: number, py: number, nx: number, ny: number): void {
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;
    const pool = this.particles;
    for (let k = 0; k < n; k++) {
      pool.emitSpark(
        kind,
        px,
        py,
        nx,
        ny,
        SLING_SPARK_SPREAD_RAD,
        SLING_SPARK_SPEED_MIN,
        SLING_SPARK_SPEED_MAX,
        SLING_SPARK_LIFE_MIN,
        SLING_SPARK_LIFE_MAX,
      );
    }
  }

  /**
   * A rollover or inlane pass (a bank completion is a rollover pass): no shake
   * (D-17: the bank gets lights only), one reward glint and its motes at the
   * sensor's midpoint (06-13, D-19). An unknown or non-sensor id emits nothing.
   */
  onSensor(kind: "rollover" | "lane", elementId: number): void {
    switch (kind) {
      case "rollover":
        this.reward(AT_ROLLOVER, GLINT_ROLLOVER, MOTE_ROLLOVER, elementId);
        break;
      case "lane":
        this.reward(AT_LANE, GLINT_INLANE, MOTE_INLANE, elementId);
        break;
    }
  }

  /**
   * A paid orbit through lane `elementId`: one glint and its motes at that lane's arrow, and
   * no shake (09-10). Any other id emits nothing.
   */
  onOrbit(elementId: number): void {
    this.reward(AT_ORBIT, GLINT_ORBIT, MOTE_ORBIT, elementId);
  }

  /**
   * Drop target `elementId` was hit and fell (09-14): a small shake, and sparks from the
   * contact point straight away from the left wall. Any other id does nothing.
   */
  onTarget(elementId: number, strength: number, px: number, py: number): void {
    if (this.isTarget[elementId] !== 1) return;
    this.shake.addTrauma(TRAUMA_TARGET * strength);
    const n = sparkCount(TARGET_SPARK_BASE, TARGET_SPARK_PER_STRENGTH, strength);
    this.burstFrom(SPARK_TARGET, n, px, py, 1, 0);
  }

  /** The whole drop bank is cleared (09-15): a glint and its motes in front of every slot. */
  onBankClear(): void {
    const pool = this.particles;
    for (let i = 0; i < this.slotY.length; i++) {
      const y = this.slotY[i] ?? 0;
      pool.emitGlint(GLINT_TARGET, BANK_CLEAR_X_M, y);
      for (let k = -1; k <= 1; k++) {
        pool.emitMote(MOTE_TARGET, BANK_CLEAR_X_M, y + k * BANK_CLEAR_MOTE_STEP_M);
      }
    }
  }

  /**
   * Ball search gave up a ball at (x, y) (09-15, D-33): one ring from the ball's radius to
   * twice that. None at a place that is no number.
   */
  onGiveUp(x: number, y: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    this.particles.emitRing(RING_BALL, x, y, BALL_RADIUS_M, RING_LIFE_S);
  }

  /** The saucer caught a ball (09-19, D-24): a small shake and one ring around the cup. */
  onSaucerCatch(): void {
    const at = this.cupAt;
    if (!at) return;
    this.shake.addTrauma(TRAUMA_SAUCER);
    this.particles.emitRing(RING_SAUCER, at.x, at.y, SAUCER_CATCH_RING_M, RING_LIFE_S);
  }

  /** The saucer sent its ball off (09-19): sparks to the left, the way the ball goes. */
  onSaucerEject(): void {
    const at = this.cupAt;
    if (at) this.burstFrom(SPARK_SAUCER, SAUCER_SPARK_COUNT, at.x - SAUCER_HOLE_M, at.y, -1, 0);
  }

  /**
   * A jackpot was paid by the shot at `elementId`: a ring there and sparks away from it (12 D-29).
   * An id that is no saucer, orbit or drop target of this table throws nothing.
   */
  onJackpot(elementId: number): void {
    const at = this.payoffs.get(elementId);
    if (!at) return;
    const pool = this.particles;
    pool.emitRing(RING_JACKPOT, at.x, at.y, at.ringM, JACKPOT_RING_LIFE_S);
    for (let i = 0; i < at.anglesDeg.length; i++) {
      const t = (at.anglesDeg[i] ?? 0) * DEG;
      const nx = Math.sin(t);
      const ny = -Math.cos(t);
      for (let k = 0; k < JACKPOT_SPARKS_PER_ANGLE; k++) {
        pool.emitSpark(
          SPARK_JACKPOT,
          at.x + at.sparksFromM * nx,
          at.y + at.sparksFromM * ny,
          nx,
          ny,
          JACKPOT_SPARK_SPREAD_RAD,
          BUMPER_SPARK_SPEED_MIN,
          BUMPER_SPARK_SPEED_MAX,
          BUMPER_SPARK_LIFE_MIN,
          BUMPER_SPARK_LIFE_MAX,
        );
      }
    }
  }

  /**
   * One glint of `glintKind` and 3 or 4 motes of `moteKind` where element `id` shows its
   * award, if that is award `at`.
   */
  private reward(at: number, glintKind: number, moteKind: number, id: number): void {
    if (!Number.isInteger(id) || id < 0 || id > this.maxId) return;
    if (this.rewardAt[id] !== at) return;
    const x = this.rewardX[id] ?? 0;
    const y = this.rewardY[id] ?? 0;
    const pool = this.particles;
    pool.emitGlint(glintKind, x, y);
    const n = REWARD_MOTES_MIN + (pool.draw() < 0.5 ? 0 : 1);
    for (let k = 0; k < n; k++) pool.emitMote(moteKind, x, y);
  }

  /**
   * A skill-shot award through lane `laneId`: the reward glint and motes in the
   * skill kinds at that rollover's midpoint (an unknown or non-sensor id, such
   * as -1 before any award, emits nothing).
   */
  onSkillShot(laneId: number): void {
    this.reward(AT_ROLLOVER, GLINT_SKILL, MOTE_SKILL, laneId);
  }

  /**
   * A ball save: a kickback throws SAVE_SPARK_COUNT save sparks from the post's
   * top edge, end to end, each spread around straight up; a backstop (or "none")
   * emits nothing.
   */
  onSave(kind: SaveKind | "none"): void {
    if (kind !== "kickback") return;
    const bar = this.postBar;
    if (!bar) return;
    const pool = this.particles;
    const sy = bar.center.y - bar.radius;
    for (let k = 0; k < SAVE_SPARK_COUNT; k++) {
      const along = (2 * k) / (SAVE_SPARK_COUNT - 1) - 1;
      pool.emitSpark(
        SPARK_SAVE,
        bar.center.x + along * bar.halfSpan,
        sy,
        0,
        -1,
        SAVE_SPARK_SPREAD_RAD,
        BUMPER_SPARK_SPEED_MIN,
        BUMPER_SPARK_SPEED_MAX,
        BUMPER_SPARK_LIFE_MIN,
        BUMPER_SPARK_LIFE_MAX,
      );
    }
  }

  /** An accepted nudge: the view kicks opposite the ball's impulse. */
  onNudge(dir: NudgeDir): void {
    this.shake.kick(dir);
  }

  /** The game tilted. */
  onTilt(): void {
    this.shake.addTrauma(TRAUMA_TILT);
  }

  /** A drain (one per drain-count increment). */
  onDrain(): void {
    this.shake.addTrauma(TRAUMA_DRAIN);
  }

  /** Advance every effect one fixed step. */
  tick(): void {
    this.shake.tick();
    this.particles.tick();
  }
}

/** The renderer's read side of the effects. */
export type EffectsReader = Pick<EffectsTracker, "shake" | "particles">;
