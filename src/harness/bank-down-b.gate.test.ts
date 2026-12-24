import { describe, expect, it } from "vitest";

import { reportActivity } from "./activity";
import { describeDrainBot, runDrainBot } from "./drain-bot";
import { describeSavePost, runSavePost } from "./save-post";
import { ALL_DOWN, withTargetsDown } from "./table-variants";

/**
 * Drain bot and ball save on the table with all three drop targets down (09-13, D-29), over
 * the balls that `drain-bot-b` and `save-post-b` play with the targets standing.
 * `bank-down-a` plays the other half beside it.
 *
 * NO LIMIT ON THE SECONDS, on purpose: they only rank tables. The limits of the ball save
 * are those of `save-post-b`, where their reasons stand.
 */

const FIRST_SEED = 5000;
const BALLS = 400;
const MIN_SENT_BACK = 0.67;
const MAX_TAKEN = 6;

const TABLE = withTargetsDown(ALL_DOWN);

describe(`${BALLS} balls from seed ${FIRST_SEED}, all targets down`, () => {
  it("the bot plays them, and prints how soon they drain", () => {
    const r = runDrainBot({ table: TABLE, firstSeed: FIRST_SEED, balls: BALLS });
    console.log(describeDrainBot("b, bank down", r));
    reportActivity(
      "bank-down/b-drain-bot",
      { balls: r.balls, batHits: r.batHits, flips: r.flips, trapped: r.trapped.length },
      ["balls", "batHits", "flips"],
    );
    expect(r.balls).toBe(BALLS);
  });

  it("the ball save brings most early drains back, and leaves balls in play alone", () => {
    const r = runSavePost({ table: TABLE, firstSeed: FIRST_SEED, balls: BALLS });
    console.log(describeSavePost("b, bank down", r));
    reportActivity(
      "bank-down/b-save-post",
      { balls: r.balls, early: r.early, touched: r.touched, sentBack: r.sentBack, taken: r.taken },
      ["balls", "early", "touched", "sentBack"],
    );
    expect(r.sentBack / r.early).toBeGreaterThanOrEqual(MIN_SENT_BACK);
    expect(r.taken).toBeLessThanOrEqual(MAX_TAKEN);
  });
});
