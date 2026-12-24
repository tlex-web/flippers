import { describe, expect, it } from "vitest";

import { reportActivity } from "./activity";
import {
  cupNumbers,
  describeSaucerBot,
  runSaucerBot,
  saucerGateSettings,
  type SaucerBotSetup,
} from "./saucer-bot";
import { ALL_DOWN, withTargetsDown } from "./table-variants";

/**
 * SAUCER GATE, first half (09-18, SCOOP-01, D-15, D-29): the drain bot plays 400 balls with
 * the cup, once with the drop bank standing at the start and falling by its rules, and once
 * with all three targets down. `saucer-b` plays the other half beside it.
 *
 * At least half of the catches must come straight from a bat, and no eject may come back
 * into the cup before a bat touched the ball. 09-16 measured 63% and 0 on this table.
 *
 * NO LIMIT ON THE SECONDS, on purpose: they only compare tables, and the bot does not aim.
 * To compare cups by hand set `SAUCER_BOT_BALLS`, `_Y`, `_RADIUS`, `_EJECT` and `_JITTER`
 * (see `saucerGateSettings`). `npm run check` drops them.
 */

/** Least share of the catches that come straight from a bat (D-15). */
const LEAST_DIRECT = 0.5;

/** Minimal `process.env` shape, read without depending on `@types/node`. */
const env =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const { balls, table, ...eject } = saucerGateSettings(env);
const FIRST_SEED = 1000;

const RUNS = [
  { name: "saucer-bot", bank: "up", table },
  { name: "saucer-bot-down", bank: "down", table: withTargetsDown(ALL_DOWN, table) },
];

describe(`${balls} balls from seed ${FIRST_SEED} with every rule live`, () => {
  it.each(RUNS)("targets $bank: at least half of the catches come straight from a bat", (run) => {
    const setup: SaucerBotSetup = { table: run.table, firstSeed: FIRST_SEED, balls, ...eject };
    const cup = cupNumbers(run.table, eject);
    const r = runSaucerBot(setup);
    console.log(describeSaucerBot(`a, bank ${run.bank}`, setup, r));
    const { batHits, flips, catches, direct, returns, straightDrains, heldSteps } = r;
    const hasCup = "cupY" in cup;
    reportActivity(
      `${run.name}/a`,
      {
        ...cup,
        balls: r.balls,
        batHits,
        flips,
        catches,
        direct,
        returns,
        straightDrains,
        heldSteps,
      },
      ["balls", "batHits", "flips", ...(hasCup ? ["catches", "direct", "heldSteps"] : [])],
    );
    expect(r.balls).toBe(balls);
    if (!hasCup) return;
    expect(r.shareDirect).toBeGreaterThanOrEqual(LEAST_DIRECT);
    expect(returns, "ejects that came back before a bat").toBe(0);
  });
});
