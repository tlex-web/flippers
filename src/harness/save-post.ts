/**
 * What the ball save's post does to early drains, measured with the drain bot.
 *
 * Every ball is played without the save first. A ball that drains while the save would
 * still run is an early drain. The balls among them that meet the post are played again
 * with the save, and a ball counts as sent back when it then gets above the raised bats:
 * touching the post alone brings nothing back into play. A ball that meets the post but
 * would not have drained in that time is one the post takes out of play it was still in.
 */

import {
  BALL_RADIUS_M,
  FIXED_DT,
  FLIPPER_LENGTH_M,
  FLIPPER_LOWER_ANGLE,
  FLIPPER_TIP_RADIUS_M,
} from "../physics/constants";
import { BALL_SAVE_STEPS } from "../game/tuning";
import type { TableSpec } from "../table/spec";
import { playBall } from "./drain-bot";

/** The save's window (seconds). */
const SAVE_S = BALL_SAVE_STEPS * FIXED_DT;
/** A kicked ball that comes back at all is above the bats within this time (seconds). */
const RETURN_S = 5;

export interface SavePostSetup {
  readonly table: TableSpec;
  readonly firstSeed: number;
  readonly balls: number;
}

export interface SavePostResult {
  readonly balls: number;
  /** Balls that drain while the save runs, when nothing kicks them back. */
  readonly early: number;
  /** Early drains that meet the post from above. */
  readonly touched: number;
  /** Early drains that the kick brings back above the raised bats. */
  readonly sentBack: number;
  /** Balls that meet the post although they would have stayed in play. */
  readonly taken: number;
}

/** The highest point of a raised bat (y). */
function raisedBatTop(table: TableSpec): number {
  const bat = table.find((el) => el.kind === "flipper");
  if (bat?.kind !== "flipper") throw new Error("save-post: the table has no bat");
  const reach = FLIPPER_LENGTH_M - FLIPPER_TIP_RADIUS_M;
  return bat.pivot.y + reach * Math.sin(FLIPPER_LOWER_ANGLE) - FLIPPER_TIP_RADIUS_M;
}

/** Play the seeds `firstSeed` to `firstSeed + balls - 1` on `table`, as the drain bot does. */
export function runSavePost({ table, firstSeed, balls }: SavePostSetup): SavePostResult {
  const above = raisedBatTop(table);
  let early = 0;
  let touched = 0;
  let sentBack = 0;
  let taken = 0;
  for (let seed = firstSeed; seed < firstSeed + balls; seed++) {
    const ball = { table, seed, noise: 4, miss: 0.1 };
    const plain = playBall({ ...ball, maxSeconds: SAVE_S });
    const drains = plain.end === "drained";
    if (drains) early++;
    if (plain.post === null) continue;
    if (!drains) {
      taken++;
      continue;
    }
    touched++;
    const saved = playBall({
      ...ball,
      ballSave: true,
      maxSeconds: plain.post.seconds + RETURN_S,
    });
    if (saved.post !== null && saved.post.highest < above) sentBack++;
  }
  return { balls, early, touched, sentBack, taken };
}

/** One line for people, starting with `[save-post]`. */
export function describeSavePost(part: string, r: SavePostResult): string {
  const share = (n: number): string => `${n} (${((100 * n) / r.early).toFixed(1)}%)`;
  return (
    `[save-post] ${part}: ${r.balls} balls of ${BALL_RADIUS_M} m, ${r.early} drain while the save runs; ` +
    `${share(r.touched)} meet the post, ${share(r.sentBack)} come back above the bats, ` +
    `${r.taken} met it although still in play`
  );
}
