import { expect, it } from "vitest";

import { reportActivity } from "./activity";
import { describeSavePost, runSavePost } from "./save-post";
import { ALL_DOWN, withTargetsDown } from "./table-variants";

/**
 * The ball save's post on the table with all three drop targets down (09-13, D-29), over the
 * balls that `save-post-a` plays with the targets standing. `bank-down-post-b` plays the
 * other half beside it. The limits are those of `save-post-a`, where their reasons stand.
 */

const FIRST_SEED = 1000;
const BALLS = 400;
const MIN_SENT_BACK = 0.67;
const MAX_TAKEN = 6;

it(`brings most early drains of ${BALLS} balls from seed ${FIRST_SEED} back with all targets down, and leaves balls in play alone`, () => {
  const r = runSavePost({
    table: withTargetsDown(ALL_DOWN),
    firstSeed: FIRST_SEED,
    balls: BALLS,
  });
  console.log(describeSavePost("a, bank down", r));
  reportActivity(
    "bank-down/a-save-post",
    { balls: r.balls, early: r.early, touched: r.touched, sentBack: r.sentBack, taken: r.taken },
    ["balls", "early", "touched", "sentBack"],
  );
  expect(r.sentBack / r.early).toBeGreaterThanOrEqual(MIN_SENT_BACK);
  expect(r.taken).toBeLessThanOrEqual(MAX_TAKEN);
});
