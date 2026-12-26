/**
 * PerBall: a number for each ball on the table (11 D-31), such as the step on which a bumper
 * may kick that ball again. With one number for all balls, one ball would take the kick or
 * the points of the other.
 *
 * Use it like this:
 * - build it once, with the value of a ball that has no entry (0 by default);
 * - `set(id, value)` in a bus listener or a rule, `get(id)` where the rule asks;
 * - `keep(balls)` once per fixed step, with the balls of the world. Ids rise and are never used
 *   again, so without this the places would fill up with balls that are long gone.
 *
 * `NO_BALL` never has an entry. It has as many places as the ledger, `LEDGER_PLACES`, and a
 * ball beyond that throws, because a silent loss would be a rule that sometimes does not hold.
 *
 * Pure: no world, no clock. Allocation-free after construction, except for the error.
 */

import type { BallId, BallState } from "../physics/types";
import { LEDGER_PLACES, NO_BALL } from "./ball-ledger";

export class PerBall {
  /** The ball of each place, `NO_BALL` in a free one. */
  private readonly ids: BallId[] = new Array<BallId>(LEDGER_PLACES).fill(NO_BALL);

  /** The number of the ball at the same place. */
  private readonly values: number[] = new Array<number>(LEDGER_PLACES).fill(0);

  /** `empty`: what a ball without an entry has. Setting it takes the entry away. */
  constructor(private readonly empty = 0) {}

  /** The number of ball `id`, or `empty` without an entry. */
  get(id: BallId): number {
    if (id === NO_BALL) return this.empty;
    const at = this.ids.indexOf(id);
    return at < 0 ? this.empty : (this.values[at] ?? this.empty);
  }

  /** Give ball `id` a number; `empty` frees its place. Ignored for `NO_BALL`. */
  set(id: BallId, value: number): void {
    if (id === NO_BALL) return;
    let at = this.ids.indexOf(id);
    if (value === this.empty) {
      if (at >= 0) this.ids[at] = NO_BALL;
      return;
    }
    if (at < 0) at = this.ids.indexOf(NO_BALL);
    if (at < 0) throw new Error(`no place for ball ${id} (${LEDGER_PLACES} balls)`);
    this.ids[at] = id;
    this.values[at] = value;
  }

  /** Free the places of all balls that are not among `balls`. */
  keep(balls: readonly BallState[]): void {
    for (let i = 0; i < LEDGER_PLACES; i++) {
      const id = this.ids[i];
      let there = false;
      for (let j = 0; j < balls.length && !there; j++) there = balls[j]?.id === id;
      if (!there) this.ids[i] = NO_BALL;
    }
  }

  /** Free every place. */
  clear(): void {
    this.ids.fill(NO_BALL);
  }

  /** Whether some ball has an entry. */
  any(): boolean {
    for (let i = 0; i < LEDGER_PLACES; i++) if (this.ids[i] !== NO_BALL) return true;
    return false;
  }
}
