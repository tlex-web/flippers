import { expect, it } from "vitest";

import { reportActivity } from "./activity";
import { describeDrainBot, runDrainBot } from "./drain-bot";
import { ALL_DOWN, withTargetsDown } from "./table-variants";

/**
 * The drain bot on the table with all three drop targets down (09-13, D-29), over the balls
 * that `drain-bot-b` plays with the targets standing. `bank-down-bot-a` plays the other
 * half beside it, and `bank-down-post-b` the ball save.
 *
 * NO LIMIT ON THE SECONDS, on purpose: they only rank tables. But no ball may stay lying
 * anywhere (R1-IN-14).
 */

const FIRST_SEED = 5000;
const BALLS = 400;

it(`plays ${BALLS} balls from seed ${FIRST_SEED} with all targets down, and prints how soon they drain`, () => {
  const r = runDrainBot({ table: withTargetsDown(ALL_DOWN), firstSeed: FIRST_SEED, balls: BALLS });
  console.log(describeDrainBot("b, bank down", r));
  reportActivity(
    "bank-down/b-drain-bot",
    { balls: r.balls, batHits: r.batHits, flips: r.flips, trapped: r.trapped.length },
    ["balls", "batHits", "flips"],
  );
  expect(r.balls).toBe(BALLS);
  expect(r.trapped, "balls that stayed lying").toEqual([]);
});
