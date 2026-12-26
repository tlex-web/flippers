/**
 * Orbits: whether a ball that goes up through an orbit lane pays (plan 09-06, ORB-01,
 * D-11).
 *
 * A pure module: no world, no clock, no random source. One flag per ball, for both lanes, says
 * "a bat has touched this ball, and nothing after it ended that" (11 D-31):
 * - `onBat(ball)` sets it, however often the bats touch the ball;
 * - `onKick(ball)` clears it: a registered bumper or sling hit. Launches held 58, 59, 63
 *   and 65 steps go up through a lane off a bumper, and those are no shots;
 * - `reset(ball)` clears it: a catch in the saucer, a ball in the launch chute. `resetAll()`
 *   clears it for every ball: a new ball, a re-serve, a tilt;
 * - `pass(id, ball)`: the ball went up over the line of lane `id`. Returns whether that pays,
 *   and then clears the flag, so one bat touch pays at most once.
 * Call `keep(balls)` once per step: it forgets the balls that have left the table.
 *
 * Coming down is no pass, so the caller does not report it. The lamp reads the same flags
 * through `isLit()`: it is lit when any ball has one.
 *
 * Allocation-free after construction.
 */

import type { BallId, BallState } from "../physics/types";
import { NO_BALL } from "./ball-ledger";
import { PerBall } from "./per-ball";

export class Orbits {
  /** 1 for a ball with a bat touch, no entry for any other. */
  private readonly touched = new PerBall();
  private count = 0;
  private lastId = -1;

  /** A bat touched ball `ballId`. */
  onBat(ballId: BallId): void {
    this.touched.set(ballId, 1);
  }

  /**
   * A bumper or a sling hit ball `ballId`. `NO_BALL`, a hit that names no ball, takes the
   * touch of every ball.
   */
  onKick(ballId: BallId): void {
    if (ballId === NO_BALL) this.resetAll();
    else this.reset(ballId);
  }

  /** Forget the bat touch of ball `ballId`. The count and the last lane stay. */
  reset(ballId: BallId): void {
    this.touched.set(ballId, 0);
  }

  /** Forget the bat touch of every ball. The count and the last lane stay. */
  resetAll(): void {
    this.touched.clear();
  }

  /** Forget the balls that are not among `balls`. */
  keep(balls: readonly BallState[]): void {
    this.touched.keep(balls);
  }

  /** Ball `ballId` went up over the line of lane `id`. Returns whether that pays. */
  pass(id: number, ballId: BallId): boolean {
    if (this.touched.get(ballId) === 0) return false;
    this.reset(ballId);
    this.count++;
    this.lastId = id;
    return true;
  }

  /** Whether an upward pass of some ball would pay now. */
  isLit(): boolean {
    return this.touched.any();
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
