/**
 * Spinner: how a spinner plate turns after a ball has passed it (plan 09-05, SPIN-01, D-08).
 *
 * A pure module: no world, no clock, no random source. Time is the number of `step()`
 * calls (one per fixed step), so a replay of the same passes on the same steps gives the
 * same turns.
 *
 * The angle counts in turns, and each whole number it passes is one full turn:
 * - at rest the plate stands at half a turn (some whole number plus 0.5);
 * - `cross(speed)`: a ball passes. The rate becomes the higher of today's rate and
 *   `SPINNER_RATE_PER_SPEED` times the speed, which is capped at `SPINNER_MAX_SPEED`. It
 *   never adds up. A plate at rest or settling starts at angle 0.5. A pass too slow for
 *   `SPINNER_MIN_RATE` does nothing;
 * - `step()`: turns the plate by one step, multiplies the rate by `SPINNER_DECAY` and
 *   returns the turns completed. Below `SPINNER_MIN_RATE` the plate stops;
 * - a stopped plate eases to the half of the turn it is in over `SPINNER_SETTLE_STEPS`.
 *   It passes no whole number, so no turn is seen that did not count.
 *
 * One pass therefore turns it for at most 256 steps and at most 12 times.
 *
 * Allocation-free after construction.
 */

import {
  SPINNER_DECAY,
  SPINNER_MAX_SPEED,
  SPINNER_MIN_RATE,
  SPINNER_RATE_PER_SPEED,
  SPINNER_SETTLE_STEPS,
} from "./tuning";
import { FIXED_DT } from "../physics/constants";

/** Where the plate stands when nothing turns it (turns). */
const REST_ANGLE = 0.5;

export class Spinner {
  private angle = REST_ANGLE;
  private previousAngle = REST_ANGLE;
  /** Turns per second; 0 when stopped. */
  private rate = 0;
  /** Steps left until a stopped plate rests; 0 when turning or at rest. */
  private settleLeft = 0;
  /** Angle at which the plate stopped. */
  private settleFrom = REST_ANGLE;
  /** Full turns since construction. */
  private turns = 0;

  /** A ball passes at `speed` (m/s). A speed that is no number does nothing. */
  cross(speed: number): void {
    const rate = SPINNER_RATE_PER_SPEED * Math.min(speed, SPINNER_MAX_SPEED);
    if (!(rate >= SPINNER_MIN_RATE)) return;
    if (this.rate === 0) {
      this.angle = REST_ANGLE;
      this.settleLeft = 0;
    }
    if (rate > this.rate) this.rate = rate;
  }

  /** One fixed step. Returns the full turns completed in it. */
  step(): number {
    this.previousAngle = this.angle;
    if (this.rate === 0) {
      this.settle();
      return 0;
    }
    const before = Math.floor(this.angle);
    this.angle += this.rate * FIXED_DT;
    this.rate *= SPINNER_DECAY;
    if (this.rate < SPINNER_MIN_RATE) {
      this.rate = 0;
      this.settleFrom = this.angle;
      this.settleLeft = SPINNER_SETTLE_STEPS;
    }
    const done = Math.floor(this.angle) - before;
    this.turns += done;
    return done;
  }

  /** One step of coming to rest: fast at first, and exactly on the half at the end. */
  private settle(): void {
    if (this.settleLeft === 0) return;
    this.settleLeft--;
    const rest = Math.floor(this.settleFrom) + REST_ANGLE;
    const left = this.settleLeft / SPINNER_SETTLE_STEPS;
    this.angle = rest + (this.settleFrom - rest) * left * left;
  }

  /** The angle after the last step (turns). */
  getAngle(): number {
    return this.angle;
  }

  /** The angle before the last step (turns), to draw between the two. */
  getPreviousAngle(): number {
    return this.previousAngle;
  }

  /** Turns per second right now; 0 when stopped. */
  getRate(): number {
    return this.rate;
  }

  /** Whether the plate is turning or coming to rest. */
  isMoving(): boolean {
    return this.rate > 0 || this.settleLeft > 0;
  }

  /** Full turns since construction. */
  getTurns(): number {
    return this.turns;
  }
}
