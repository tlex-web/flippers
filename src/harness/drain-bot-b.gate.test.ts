import { expect, it } from "vitest";

import { TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { describeDrainBot, runDrainBot } from "./drain-bot";

/**
 * Half of the drain bot's 800 balls on the shipped table; `drain-bot-a` plays the
 * other half beside it, because 400 balls are too few to compare two tables.
 *
 * NO LIMIT ON THE SECONDS, on purpose: they only rank tables and do not say how
 * long a person's ball lasts. This part fails when the bot did not play, when a ball stayed
 * lying anywhere, and when one was still in play after 240 s (R2-IN-03). Both were 0 of 400
 * when that became a limit.
 */

const FIRST_SEED = 5000;
const BALLS = 400;

it(`plays ${BALLS} balls from seed ${FIRST_SEED} and prints how soon they drain`, () => {
  const r = runDrainBot({ table: TABLE_SPEC, firstSeed: FIRST_SEED, balls: BALLS });
  console.log(describeDrainBot("b", r));
  reportActivity(
    "drain-bot/b",
    {
      balls: r.balls,
      batHits: r.batHits,
      flips: r.flips,
      trapped: r.trapped.length,
      gaveUp: r.gaveUp,
    },
    ["balls", "batHits", "flips"],
  );
  expect(r.balls).toBe(BALLS);
  expect(r.trapped, "balls that stayed lying").toEqual([]);
  expect(r.gaveUp, "balls still in play after 240 s").toBe(0);
});
