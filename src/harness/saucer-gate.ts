import { expect, it } from "vitest";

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
 * SAUCER GATE (09-18, SCOOP-01, D-15, D-29): the drain bot plays 800 balls with the cup, once
 * with the drop bank standing at the start and falling by its rules, and once with all three
 * targets down. Four files play it side by side, each 400 balls on one of the two tables:
 * `saucer-a-up`, `saucer-a-down`, `saucer-b-up` and `saucer-b-down`. Part b plays the seeds
 * after those of part a, also in a larger run by hand, so no ball is played twice.
 *
 * At least half of the catches must come straight from a bat, and no eject may come back
 * into the cup before a bat touched the ball. 09-16 measured 63% and 0 on this table. No
 * eject may go straight down the drain (D-17), no ball may stay lying anywhere
 * (R1-IN-14), and none may still be in play after 240 s (R2-IN-03). All three were 0 in all
 * four runs when that became a limit.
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

/** Define the one test of a gate file: `part` picks the balls, `bank` the table. */
export function saucerGate(part: "a" | "b", bank: "up" | "down"): void {
  const firstSeed = part === "a" ? FIRST_SEED : FIRST_SEED + balls;
  const tested = bank === "up" ? table : withTargetsDown(ALL_DOWN, table);
  const name = bank === "up" ? "saucer-bot" : "saucer-bot-down";

  it(`${balls} balls from seed ${firstSeed} with every rule live, targets ${bank}: at least half of the catches come straight from a bat`, () => {
    const setup: SaucerBotSetup = { table: tested, firstSeed, balls, ...eject };
    const cup = cupNumbers(tested, eject);
    const r = runSaucerBot(setup);
    console.log(describeSaucerBot(`${part}, bank ${bank}`, setup, r));
    const { batHits, flips, catches, direct, returns, straightDrains, heldSteps } = r;
    const hasCup = "cupY" in cup;
    reportActivity(
      `${name}/${part}`,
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
        trapped: r.trapped.length,
        gaveUp: r.gaveUp,
      },
      ["balls", "batHits", "flips", ...(hasCup ? ["catches", "direct", "heldSteps"] : [])],
    );
    expect(r.balls).toBe(balls);
    expect(r.trapped, "balls that stayed lying").toEqual([]);
    expect(r.gaveUp, "balls still in play after 240 s").toBe(0);
    if (!hasCup) return;
    expect(r.shareDirect).toBeGreaterThanOrEqual(LEAST_DIRECT);
    expect(returns, "ejects that came back before a bat").toBe(0);
    expect(straightDrains, "ejects that drained before a bat").toBe(0);
  });
}
