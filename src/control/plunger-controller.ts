/**
 * Engine-agnostic plunger controller (D-07/D-08/D-10). It imports NO physics
 * engine — only the `PhysicsWorld` interface, and only as a TYPE — and launches
 * the ball SOLELY through the generic `applyImpulse(ballId, ix, iy)` hook (D-09).
 *
 * Model (our design, D-07): impulse-on-release. While the launch key is held the
 * controller accumulates a scalar charge once per fixed 120 Hz step
 * (`PLUNGER_CHARGE_RATE · FIXED_DT`, clamped at `PLUNGER_MAX_CHARGE`). On release
 * it applies ONE impulse along `PLUNGER_AXIS` whose magnitude maps the charge
 * linearly onto [PLUNGER_MIN_SPEED, PLUNGER_MAX_SPEED] times the ball's mass, so
 * a ball of any size leaves at the same speed, but only when the named ball is
 * resting inside the plunger zone: its center inside the zone AND its speed below
 * `PLUNGER_REST_SPEED_EPS` (IN-01). A ball falling back down the chute after a
 * weak launch, or shoved by a nudge, is not launched. There is no spring body and
 * no moving plunger body.
 *
 * Observable FSM: `idle -> charging -> idle`, driven by edges drained from the
 * keyboard latch at the top of each fixed step (`onPressEdge` /
 * `onReleaseEdge` / `onCancelEdge`, or all of one window's edges in their real
 * order through `applyEdges`) and advanced by `update()` once per step.
 * Release and cancel always return to idle with charge 0; cancel (focus loss)
 * never launches.
 *
 * Determinism (threat T-03-11): the charge depends only on the number of
 * `update()` calls while charging. No wall-clock, no global RNG, no jitter, so
 * the same edge script always yields the identical impulse.
 *
 * Meter honesty (D-10): `getCharge()` is the SAME normalized value the release
 * impulse is computed from, so the meter can never show a different power from
 * the one the launch uses.
 *
 * Zero per-frame allocation: the ball lookup loops the pooled `getBalls()`
 * snapshot in place.
 */

import {
  FIXED_DT,
  PLUNGER_AXIS,
  PLUNGER_CHARGE_RATE,
  PLUNGER_MAX_CHARGE,
  PLUNGER_MAX_SPEED,
  PLUNGER_MIN_SPEED,
  ballMass,
} from "../physics/constants";
import type { BallId, BallState, PhysicsWorld } from "../physics/types";
import { PLUNGER_ZONE } from "../table/spec";

/**
 * "Is resting" speed threshold (m/s) for the release gate (IN-01). A detector
 * threshold, not a feel magnitude, so it lives with the controller (same
 * reasoning as `ANGLE_SETTLE_EPS` in the flipper FSM). Plan-time probe: a ball
 * parked at PLUNGER_REST on TABLE_SPEC reads exactly 0 m/s from step 0 through
 * step 600, while a ball dropping back after a minimum tap passes through the
 * zone at several m/s, so 0.05 m/s sits far from both regimes. Strict
 * less-than: a ball at exactly this speed is not resting. Shared with the
 * skill shot's fall-back test through `isRestingInZone` (one threshold, one
 * meaning).
 */
export const PLUNGER_REST_SPEED_EPS = 0.05;

/** The slice of `PhysicsWorld` the plunger reads and drives. */
export type PlungerWorld = Pick<PhysicsWorld, "applyImpulse" | "getBalls">;

/** The two observable plunger states. */
export type PlungerPhase = "idle" | "charging";

/** Axis-aligned region a ball must be inside for a release to launch it. */
export interface PlungerZone {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/**
 * The plunger's rest test (IN-01), pure: `ball`'s center is inside `zone`
 * (inclusive bounds) AND its speed is strictly below `PLUNGER_REST_SPEED_EPS`.
 * The release gate and the skill shot's fall-back reopen both use it.
 */
export function isRestingInZone(ball: BallState, zone: PlungerZone): boolean {
  const inZone =
    ball.x >= zone.minX && ball.x <= zone.maxX && ball.y >= zone.minY && ball.y <= zone.maxY;
  return inZone && Math.hypot(ball.vx, ball.vy) < PLUNGER_REST_SPEED_EPS;
}

export class PlungerController {
  private readonly world: PlungerWorld;
  private readonly zone: PlungerZone;
  private phase: PlungerPhase = "idle";
  /** Fixed steps spent charging since the press (an integer, never drifts). */
  private heldSteps = 0;
  /** Raw charge in [0, PLUNGER_MAX_CHARGE]. */
  private charge = 0;
  /** Releases that ended a charge, since construction (presentation counter). */
  private releaseCount = 0;
  /** Normalized charge the most recent counted release ended at. */
  private lastReleaseCharge = 0;
  /** Full plunges without the player, since construction (presentation counter). */
  private selfLaunchCount = 0;

  constructor(world: PlungerWorld, zone: PlungerZone = PLUNGER_ZONE) {
    this.world = world;
    this.zone = zone;
  }

  /** Launch key went down: start charging from 0. Ignored while already charging. */
  onPressEdge(): void {
    if (this.phase !== "idle") return;
    this.phase = "charging";
    this.heldSteps = 0;
    this.charge = 0;
  }

  /**
   * Launch key went up. Only while charging: if `ballId` is a live ball resting
   * inside the zone (center inside the zone and speed below
   * `PLUNGER_REST_SPEED_EPS`), apply one impulse along `PLUNGER_AXIS` scaled by
   * the current charge. A moving ball gets nothing, so the launch can never add
   * to a velocity the meter does not show (IN-01, D-10). Always returns to idle
   * with charge 0. Every release that ends a charge is counted (with the charge
   * it ended at) for the presentation layer, whether or not a ball launched:
   * the spring fires either way.
   */
  onReleaseEdge(ballId: BallId): void {
    if (this.phase !== "charging") return;
    this.lastReleaseCharge = this.getCharge();
    this.releaseCount++;
    this.plunge(ballId, this.getCharge());
    this.reset();
  }

  /**
   * Give `ballId` a full plunge without the player: the impulse of a release at charge 1, under
   * the same rest gate (11 D-15). Returns whether it launched. It is no release, so it raises
   * `getSelfLaunchCount()` alone, and a charge that the player has begun goes on untouched.
   */
  launchFull(ballId: BallId): boolean {
    if (!this.plunge(ballId, 1)) return false;
    this.selfLaunchCount++;
    return true;
  }

  /** Focus lost mid-hold: drop the charge and launch nothing. */
  onCancelEdge(): void {
    this.reset();
  }

  /**
   * Apply the edges drained from one fixed-step window in the order they really
   * happened (IN-02). The latch's booleans do not record order, but the held
   * state at drain time does:
   *  - `heldNow`: the key is down, so the last edge was a press. Apply release,
   *    then cancel, then press. A release and re-press inside one window launches
   *    and then starts a new charge; a blur and re-press drops the old charge and
   *    starts a new one.
   *  - not held: the last edge was a release or cancel, so a press in the same
   *    window came first. Apply press, then release, then cancel. A tap shorter
   *    than one window launches at PLUNGER_MIN_SPEED and ends idle instead of
   *    stranding a charge that never ends.
   * The review's fixed release-cancel-press order would strand that sub-window
   * tap, which is why held state decides the order. Edges that are false are
   * skipped, so a single edge behaves exactly like its direct `on*Edge` call.
   */
  applyEdges(
    press: boolean,
    release: boolean,
    cancel: boolean,
    heldNow: boolean,
    ballId: BallId,
  ): void {
    if (heldNow) {
      if (release) this.onReleaseEdge(ballId);
      if (cancel) this.onCancelEdge();
      if (press) this.onPressEdge();
    } else {
      if (press) this.onPressEdge();
      if (release) this.onReleaseEdge(ballId);
      if (cancel) this.onCancelEdge();
    }
  }

  /**
   * Advance one fixed step: while charging, raise the charge up to the cap. The
   * charge is the integer step count times `PLUNGER_CHARGE_RATE * FIXED_DT`, not
   * a running float sum: 80 additions of 0.0125 land at 0.9999999999999984, so a
   * running sum would miss the cap at its nominal step and the meter would read
   * just under full for one extra step.
   */
  update(): void {
    if (this.phase !== "charging") return;
    if (this.charge >= PLUNGER_MAX_CHARGE) return;
    this.heldSteps++;
    this.charge = Math.min(this.heldSteps * PLUNGER_CHARGE_RATE * FIXED_DT, PLUNGER_MAX_CHARGE);
  }

  /** Normalized charge in [0, 1]: the meter value AND the launch power. */
  getCharge(): number {
    return this.charge / PLUNGER_MAX_CHARGE;
  }

  /** Observable phase (read-only, for the renderer and tests). */
  getPhase(): PlungerPhase {
    return this.phase;
  }

  /**
   * Releases that ended a charge since construction (read-only, for the
   * presentation layer). Counts every charging release whether or not a ball
   * launched; an idle release and a cancel (focus loss) count nothing. Changes
   * no behavior: it is incremented inside the existing release transition.
   */
  getReleaseCount(): number {
    return this.releaseCount;
  }

  /**
   * Normalized charge in [0, 1] the most recent counted release ended at (the
   * same value the impulse used); 0 before any release. A tap shorter than one
   * step releases at 0.
   */
  getLastReleaseCharge(): number {
    return this.lastReleaseCharge;
  }

  /** Full plunges without the player since construction (`launchFull()`; presentation counter). */
  getSelfLaunchCount(): number {
    return this.selfLaunchCount;
  }

  /**
   * The one launch: an impulse along `PLUNGER_AXIS` for the normalized `charge`, only for a
   * ball at rest inside the zone. Returns whether there was one.
   */
  private plunge(ballId: BallId, charge: number): boolean {
    const ball = this.restingBallInZone(ballId);
    if (!ball) return false;
    // Blend between two impulses, not two speeds: blending the speeds rounds
    // differently on 32 of the 81 charge steps, and those launches would no
    // longer be v1.0's to the last bit.
    const m = ballMass(ball.radius);
    const min = PLUNGER_MIN_SPEED * m;
    const max = PLUNGER_MAX_SPEED * m;
    const mag = min + (max - min) * charge;
    this.world.applyImpulse(ballId, PLUNGER_AXIS.x * mag, PLUNGER_AXIS.y * mag);
    return true;
  }

  private reset(): void {
    this.phase = "idle";
    this.heldSteps = 0;
    this.charge = 0;
  }

  /** The ball `ballId` if it is live, centered inside the zone and at rest (IN-01), else null. */
  private restingBallInZone(ballId: BallId): BallState | null {
    const balls = this.world.getBalls();
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b || b.id !== ballId) continue;
      return isRestingInZone(b, this.zone) ? b : null;
    }
    return null;
  }
}
