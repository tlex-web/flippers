/**
 * BallPaths: where each ball was after the previous fixed step, and whether its last
 * step took it across a level line (plan 09-05, SPIN-01).
 *
 * The spinner and the orbit lines have no body, so no contact event names them. The rules
 * compare a ball's place before and after the step instead. A shot moves up to 0.12 m per
 * step, so a look at the place after the step alone would miss it.
 *
 * A pure module: no world, no clock, no random source. Use it like this, once per fixed
 * step after `world.step()`:
 * - ask `crossed(ball, line)` for each ball and line, and `distanceTo(ball, point)` for the
 *   saucer (09-16);
 * - then `update(balls)`, which stores every ball's place for the next step.
 *
 * A ball that was not there on the previous step has no earlier place and crosses
 * nothing. So a serve, a re-serve or a removed ball never looks like a jump over a line.
 * `forget(id)` does the same for a ball that the rules put somewhere else.
 *
 * Allocation-free after construction.
 */

import type { BallId, BallState, Vec2 } from "../physics/types";

/** Most balls followed at once. Today there is one; more than this many are not followed. */
export const MAX_PATH_BALLS = 4;

/** A level line that the ball's center can cross (meters). */
export interface LevelLine {
  readonly y: number;
  /** Both ends. A crossing exactly at an end does not count. */
  readonly minX: number;
  readonly maxX: number;
}

/** Which way a ball crossed a line: up the table (-y), down the table (+y) or not at all. */
export type Crossing = "up" | "down" | "none";

/** Marks a free place in the arrays. Ball ids are 0 and up. */
const FREE = -1;

export class BallPaths {
  private readonly ids = new Float64Array(MAX_PATH_BALLS).fill(FREE);
  private readonly xs = new Float64Array(MAX_PATH_BALLS);
  private readonly ys = new Float64Array(MAX_PATH_BALLS);

  /**
   * Which way `ball` crossed `line` since the last `update()`, on the straight way
   * between the two places. A point exactly on the line belongs to the lower side, so a
   * ball that stops there and rolls on has crossed once, not twice.
   */
  crossed(ball: BallState, line: LevelLine): Crossing {
    const i = this.ids.indexOf(ball.id);
    if (i < 0) return "none";
    const px = this.xs[i] ?? NaN;
    const py = this.ys[i] ?? NaN;
    const wasBelow = py >= line.y;
    if (wasBelow === ball.y >= line.y) return "none";
    const x = px + ((ball.x - px) * (line.y - py)) / (ball.y - py);
    // Also false for NaN, so a broken position crosses nothing.
    if (!(x > line.minX && x < line.maxX)) return "none";
    return wasBelow ? "up" : "down";
  }

  /**
   * How near (m) `ball` came to `point` since the last `update()`, on the straight way
   * between the two places. A fast ball can jump over a small circle within one step, with
   * both ends outside it (09 D-14). For a ball without an earlier place it is the distance
   * of the place where it is now, and for a broken position NaN.
   */
  distanceTo(ball: BallState, point: Vec2): number {
    const i = this.ids.indexOf(ball.id);
    const fromX = i < 0 ? ball.x : (this.xs[i] ?? NaN);
    const fromY = i < 0 ? ball.y : (this.ys[i] ?? NaN);
    const dx = ball.x - fromX;
    const dy = ball.y - fromY;
    const lengthSquared = dx * dx + dy * dy;
    // Share of the way at which the ball is nearest to the point.
    const along = (point.x - fromX) * dx + (point.y - fromY) * dy;
    const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, along / lengthSquared));
    return Math.hypot(fromX + t * dx - point.x, fromY + t * dy - point.y);
  }

  /** Store every ball's place, and drop the balls that are gone. */
  update(balls: readonly BallState[]): void {
    for (let i = 0; i < MAX_PATH_BALLS; i++) {
      const b = balls[i];
      this.ids[i] = b ? b.id : FREE;
      this.xs[i] = b ? b.x : 0;
      this.ys[i] = b ? b.y : 0;
    }
  }

  /** Forget ball `id`, so that its next step crosses nothing. No-op for an unknown id. */
  forget(id: BallId): void {
    const i = this.ids.indexOf(id);
    if (i >= 0) this.ids[i] = FREE;
  }
}
