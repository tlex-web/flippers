import { expect, it } from "vitest";

import { TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { describeSavePost, runSavePost } from "./save-post";

/**
 * The ball save's post on the shipped table, over half of the drain bot's 800 balls.
 * `save-post-b` plays the other half beside it.
 */

const FIRST_SEED = 1000;
const BALLS = 400;
/**
 * Share of the early drains that the kick must bring back above the bats. In both parts
 * together the bar brings back 77% of 340, v1.0 brought back 84% and the round post
 * before the bar 43%. With about 170 early drains in one part the standard error is 3.2
 * points. 0.67 lies three of them below the bar and seven above the round post, so only
 * a real loss fails.
 */
const MIN_SENT_BACK = 0.67;
/**
 * Balls the post may meet although they would have stayed in play: the most that v1.0
 * took in one part (2 and 6, on these same seeds). The bar takes 1 and 3. A bar 0.1 m
 * higher takes only 2 and 5, so this limit does not guard its height:
 * `src/render/save-post.test.ts` does.
 */
const MAX_TAKEN = 6;

it(`brings most early drains of ${BALLS} balls from seed ${FIRST_SEED} back, and leaves balls in play alone`, () => {
  const r = runSavePost({ table: TABLE_SPEC, firstSeed: FIRST_SEED, balls: BALLS });
  console.log(describeSavePost("a", r));
  reportActivity(
    "save-post/a",
    { balls: r.balls, early: r.early, touched: r.touched, sentBack: r.sentBack, taken: r.taken },
    ["balls", "early", "touched", "sentBack"],
  );
  expect(r.sentBack / r.early).toBeGreaterThanOrEqual(MIN_SENT_BACK);
  expect(r.taken).toBeLessThanOrEqual(MAX_TAKEN);
});
