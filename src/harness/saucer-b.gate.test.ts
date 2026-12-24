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
 * SAUCER GATE, second half (09-18): the 400 balls after those of `saucer-a`, on the same two
 * tables. The limits and their reasons stand there. In a larger run by hand its seeds start
 * where those of `saucer-a` end, so no ball is played twice.
 */

/** Least share of the catches that come straight from a bat (D-15). */
const LEAST_DIRECT = 0.5;

/** Minimal `process.env` shape, read without depending on `@types/node`. */
const env =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const { balls, table, ...eject } = saucerGateSettings(env);
const FIRST_SEED = 1000 + balls;

const RUNS = [
  { name: "saucer-bot", bank: "up", table },
  { name: "saucer-bot-down", bank: "down", table: withTargetsDown(ALL_DOWN, table) },
];

describe(`${balls} balls from seed ${FIRST_SEED} with every rule live`, () => {
  it.each(RUNS)("targets $bank: at least half of the catches come straight from a bat", (run) => {
    const setup: SaucerBotSetup = { table: run.table, firstSeed: FIRST_SEED, balls, ...eject };
    const cup = cupNumbers(run.table, eject);
    const r = runSaucerBot(setup);
    console.log(describeSaucerBot(`b, bank ${run.bank}`, setup, r));
    const { batHits, flips, catches, direct, returns, straightDrains, heldSteps } = r;
    const hasCup = "cupY" in cup;
    reportActivity(
      `${run.name}/b`,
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
