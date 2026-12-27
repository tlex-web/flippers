/**
 * The plunger of a ball that starts by itself, for drawing (11-17). The user saw such a ball
 * shoot out while the plunger stood still, and chose that it "visibly pulls back and snaps
 * forward, and the ball leaves exactly with the snap".
 *
 * Nothing here decides when a ball starts. `GameSession.getSelfStartRest()` says how long it has
 * lain still, and in that time the plunger comes back. `PlungerController.getSelfLaunchCount()`
 * says that it was launched: on that step the plunger is at its place, where it touches the
 * ball, and goes on into the chute behind it, as far as `FOLLOW_THROUGH`. Then it settles.
 * When the rest is broken off, it goes back to its place without a snap.
 *
 * The player's own pull is drawn as before, at the charge. A charge that is held while a ball
 * starts by itself does not hold the plunger back: it snaps all the same, and the player's
 * pull comes back while it settles. The charge meter is no part of this: it shows the charge
 * alone (11-UI-SPEC, "Charge meter").
 *
 * On the fixed-step clock like `MovingParts`: call `update()` once per step, after the rules'
 * part of it. With reduced motion it is the same, as the player's own pull is too.
 *
 * Presentation only: it reads the rules and never writes them. Allocation-free, DOM-free and
 * engine-free.
 */

import type { PlungerController } from "../control/plunger-controller";
import type { GameSession } from "../game/game-session";

/**
 * Steps of rest before the plunger moves. A ball that falls into the chute bounces twice before
 * it lies, and at the top of a bounce it counts as still for up to 3 steps (measured from five
 * heights, with and without a ball below). The plunger would twitch under it.
 */
export const PLUNGER_PULL_AFTER_STEPS = 3;
/**
 * Steps in which it then comes all the way back. It stays there until the start on the 12th step
 * of rest (`SELF_START_REST_STEPS`): two frames at 60 Hz.
 */
export const PLUNGER_PULL_STEPS = 5;
/** Steps in which it goes back to its place when the rest is broken off. */
export const PLUNGER_RETURN_STEPS = 8;
/** How far it goes beyond its place after a start, as a share of a full pull. */
export const FOLLOW_THROUGH = 0.8;
/** The step after the start on which it is out furthest, and the one on which it is still. */
export const FOLLOW_PEAK_STEP = 4;
export const PLUNGER_SETTLE_STEPS = 24;

/** Smooth from 0 to 1 over [0, 1], and still at both ends. */
function smooth(t: number): number {
  const c = t > 0 ? (t < 1 ? t : 1) : 0;
  return c * c * (3 - 2 * c);
}

/** How far the plunger is back after `rest` steps of rest, 1 all the way. */
export function selfPull(rest: number): number {
  return smooth((rest - PLUNGER_PULL_AFTER_STEPS) / PLUNGER_PULL_STEPS);
}

/** How far it is beyond its place `age` steps after the start, as a negative pull. */
export function followThrough(age: number): number {
  if (age <= FOLLOW_PEAK_STEP) {
    const left = 1 - Math.max(age, 0) / FOLLOW_PEAK_STEP;
    return -FOLLOW_THROUGH * (1 - left * left);
  }
  const t = (age - FOLLOW_PEAK_STEP) / (PLUNGER_SETTLE_STEPS - FOLLOW_PEAK_STEP);
  return -FOLLOW_THROUGH * (1 - smooth(t));
}

export class PlungerMotion {
  private readonly session: Pick<GameSession, "getSelfStartRest">;
  private readonly plunger: Pick<PlungerController, "getSelfLaunchCount">;
  private launches: number;
  /** Steps since the last start, counted as far as the settling. */
  private age = PLUNGER_SETTLE_STEPS;
  /** The pull that is not the player's, after the last step and before it. */
  private own = 0;
  private previousOwn = 0;
  /** The share of the player's charge that shows: 0 at a start, 1 once it has settled. */
  private share = 1;
  private previousShare = 1;

  constructor(
    session: Pick<GameSession, "getSelfStartRest">,
    plunger: Pick<PlungerController, "getSelfLaunchCount">,
  ) {
    this.session = session;
    this.plunger = plunger;
    this.launches = plunger.getSelfLaunchCount();
  }

  /** One fixed step. */
  update(): void {
    const launches = this.plunger.getSelfLaunchCount();
    if (launches !== this.launches) {
      this.launches = launches;
      // The ball left its place at the top of this step, so that is where the plunger was then.
      this.age = 0;
      this.own = 0;
      this.share = 0;
    }
    this.previousOwn = this.own;
    this.previousShare = this.share;
    if (this.age < PLUNGER_SETTLE_STEPS) this.age++;
    this.share = smooth(this.age / PLUNGER_SETTLE_STEPS);
    // On the step of a start the session still counts the rest that led to it.
    const rest = this.age === 1 ? 0 : this.session.getSelfStartRest();
    const pull = Math.max(selfPull(rest), this.own - 1 / PLUNGER_RETURN_STEPS);
    this.own = pull > 0 ? pull : followThrough(this.age);
  }

  /**
   * How far the plunger is drawn back at the render point, as a share of a full pull: that of
   * the player at `charge`, or its own when that is further. Negative: beyond its place.
   */
  pullAt(charge: number, alpha: number): number {
    const own = this.previousOwn + (this.own - this.previousOwn) * alpha;
    const hand = charge * (this.previousShare + (this.share - this.previousShare) * alpha);
    return own > 0 ? Math.max(own, hand) : hand + own;
  }
}
