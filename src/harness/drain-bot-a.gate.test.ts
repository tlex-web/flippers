import { expect, it } from "vitest";

import { TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { describeDrainBot, runDrainBot } from "./drain-bot";

/**
 * Half of the drain bot's 800 balls on the shipped table; `drain-bot-b` plays the
 * other half beside it, because 400 balls are too few to compare two tables.
 *
 * NO LIMIT ON THE SECONDS, on purpose: they only rank tables and do not say how
 * long a person's ball lasts. This part fails only when the bot did not play.
 */

const FIRST_SEED = 1000;
const BALLS = 400;

it(`plays ${BALLS} balls from seed ${FIRST_SEED} and prints how soon they drain`, () => {
  const r = runDrainBot({ table: TABLE_SPEC, firstSeed: FIRST_SEED, balls: BALLS });
  console.log(describeDrainBot("a", r));
  reportActivity(
    "drain-bot/a",
    { balls: r.balls, batHits: r.batHits, flips: r.flips, trapped: r.trapped.length },
    ["balls", "batHits", "flips"],
  );
  expect(r.balls).toBe(BALLS);
});
