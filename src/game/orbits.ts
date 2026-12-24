/**
 * Orbits: whether a ball that goes up through an orbit lane pays (plan 09-06, ORB-01,
 * D-11).
 *
 * A pure module: no world, no clock, no random source. One flag for both lanes says "a bat
 * has touched the ball, and nothing after it ended that":
 * - `onBat()` sets it, however often the bats touch the ball;
 * - `onKick()` clears it: a registered bumper or sling hit. Launches held 58, 59, 63
 *   and 65 steps go up through a lane off a bumper, and those are no shots;
 * - `reset()` clears it: a new ball, a re-serve, a tilt, a ball in the launch chute;
 * - `pass(id)`: the ball went up over the line of lane `id`. Returns whether that pays,
 *   and then clears the flag, so one bat touch pays at most once.
 *
 * Coming down is no pass, so the caller does not report it. The lamp reads the same flag
 * through `isLit()`.
 *
 * Allocation-free after construction.
 */

export class Orbits {
  private lit = false;
  private count = 0;
  private lastId = -1;

  /** A bat touched the ball. */
  onBat(): void {
    this.lit = true;
  }

  /** A bumper or a sling hit the ball. */
  onKick(): void {
    this.lit = false;
  }

  /** Forget the bat touch. The count and the last lane stay. */
  reset(): void {
    this.lit = false;
  }

  /** The ball went up over the line of lane `id`. Returns whether that pays. */
  pass(id: number): boolean {
    if (!this.lit) return false;
    this.lit = false;
    this.count++;
    this.lastId = id;
    return true;
  }

  /** Whether an upward pass would pay now. */
  isLit(): boolean {
    return this.lit;
  }

  /** Paid orbits since construction. */
  getCount(): number {
    return this.count;
  }

  /** Element id of the lane that paid last, or -1 before any. */
  getLastId(): number {
    return this.lastId;
  }
}
