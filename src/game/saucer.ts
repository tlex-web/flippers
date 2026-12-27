/**
 * Saucer: the rules of the cup that catches a ball, holds it and sends it off (plan 09-16,
 * SCOOP-01, D-16).
 *
 * A pure module: no world, no clock, no random source, and no idea where the cup is.
 * `TableTargets` finds the balls that pass over the cup, holds and releases them in the
 * engine and awards the points:
 * - `canCatch(id)`: whether a ball that passes over the cup now is caught;
 * - `catch(id)`: it is, on this step end;
 * - `extendHold(steps)`: another length for this catch alone, in the step of the catch;
 * - `holdOpen()`: no end at all for this catch, in the step of the catch, and `releaseSoon()`
 *   gives it one: the usual warning, then the eject (11 D-08, D-11);
 * - `tick()`: one fixed step, before the catches of that step. It reports when the warning
 *   starts and when the ball goes off, which is on tick `holdSteps` after the catch;
 * - `left()`: the ball sent off is clear of the cup. Until then it is not caught again, or
 *   it would never get out and pay for each step (T-09-29).
 *
 * The countdown does not ask whether the game is live. After a tilt the ball still has to
 * come out, or the game would never end (D-19). The length is the caller's, because the start
 * of a mission needs a longer one (10 D-05).
 *
 * Allocation-free after construction.
 */

import type { BallId } from "../physics/types";

/** What a step of the countdown brought. */
export type SaucerEvent = "none" | "warn" | "eject";

/** Stands for no ball. Ball ids are 0 and up. */
const NO_BALL: BallId = -1;

function badHold(holdSteps: number, warnSteps: number): RangeError {
  return new RangeError(`a hold of ${holdSteps} steps cannot warn for its last ${warnSteps}`);
}

/** `holdSteps`, if it is a whole number of steps and longer than the warning. */
function checkedHold(holdSteps: number, warnSteps: number): number {
  if (Number.isSafeInteger(holdSteps) && holdSteps > warnSteps) return holdSteps;
  throw badHold(holdSteps, warnSteps);
}

export class Saucer {
  private readonly holdSteps: number;
  private readonly warnSteps: number;
  private held: BallId = NO_BALL;
  /** Ticks until the eject, 0 with an empty cup. */
  private holdLeft = 0;
  /** Whether the hold has no end yet: `holdLeft` stands still. */
  private open = false;
  /** The ball sent off last, until it is clear of the cup. */
  private awaited: BallId = NO_BALL;
  private catches = 0;
  private warns = 0;
  private ejects = 0;

  /**
   * `holdSteps`: fixed steps from the catch to the eject. `warnSteps`: how many of the last
   * ones are the warning, fewer than the hold has. Throws a RangeError for anything else.
   */
  constructor(holdSteps: number, warnSteps: number) {
    if (!Number.isSafeInteger(warnSteps) || warnSteps < 1) throw badHold(holdSteps, warnSteps);
    this.holdSteps = checkedHold(holdSteps, warnSteps);
    this.warnSteps = warnSteps;
  }

  /** Whether ball `id` would be caught: the cup is empty and did not just send it off. */
  canCatch(id: BallId): boolean {
    return !this.isHolding() && id !== this.awaited;
  }

  /** Take ball `id` in and start the countdown. Ignored for a ball that `canCatch()` refuses. */
  catch(id: BallId): void {
    if (!this.canCatch(id)) return;
    this.held = id;
    this.holdLeft = this.holdSteps;
    this.catches++;
  }

  /**
   * Hold the ball that was caught in this step for `steps` instead, counted from the end of this
   * step. The warning stays as long as it is. The next catch has the usual length again.
   * Ignored with an empty cup. Throws a RangeError for a length that the constructor refuses.
   */
  extendHold(steps: number): void {
    if (!this.isHolding()) return;
    this.holdLeft = checkedHold(steps, this.warnSteps);
  }

  /**
   * Hold the ball that was caught in this step until `releaseSoon()`. `getHoldLeft()` stays at the
   * whole hold, above the warning. Ignored with an empty cup.
   */
  holdOpen(): void {
    this.open = this.isHolding();
  }

  /**
   * End an open hold: the `tick()` of the same step reports `"warn"`, and the ball goes off when
   * the warning is over. Any other hold runs on as it is.
   */
  releaseSoon(): void {
    if (!this.open) return;
    this.open = false;
    this.holdLeft = this.warnSteps + 1;
  }

  /** One fixed step. After `"eject"` the cup is empty and waits for that ball to leave. */
  tick(): SaucerEvent {
    if (!this.isHolding() || this.open) return "none";
    this.holdLeft--;
    if (this.holdLeft === 0) {
      this.awaited = this.held;
      this.held = NO_BALL;
      this.ejects++;
      return "eject";
    }
    if (this.holdLeft !== this.warnSteps) return "none";
    this.warns++;
    return "warn";
  }

  /** The ball sent off is clear of the cup, or off the table: it may be caught again. */
  left(): void {
    this.awaited = NO_BALL;
  }

  /** The ball sent off that has not left yet, or -1. */
  getAwaitedBallId(): BallId {
    return this.awaited;
  }

  /** Whether a ball lies in the cup. */
  isHolding(): boolean {
    return this.held !== NO_BALL;
  }

  /** The ball in the cup, or -1. */
  getHeldBallId(): BallId {
    return this.held;
  }

  /**
   * Steps until the ball goes off: the whole hold at the end of the catch's step and for as long
   * as the hold is open, 0 when empty.
   */
  getHoldLeft(): number {
    return this.holdLeft;
  }

  /** Balls caught since construction. */
  getCatchCount(): number {
    return this.catches;
  }

  /** Warnings started since construction. */
  getWarnCount(): number {
    return this.warns;
  }

  /** Balls sent off since construction. */
  getEjectCount(): number {
    return this.ejects;
  }
}
