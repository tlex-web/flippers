import { describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { reportActivity } from "./activity";
import type { ComposedGame } from "./compose-game";
import {
  FIRST_LIGHT_REFERENCE,
  judgeFirstLights,
  MAIN_SHOTS,
  playFromDawnwarden,
  PROBE_REQUIRED,
} from "./first-light-probe";
import {
  GATE_GAMES,
  GATE_REFERENCE,
  judgeGames,
  limitsOf,
  type MissionGame,
} from "./mission-scores";
import { seedsFrom } from "./two-balls";

// Whole games on the real table.
vi.setConfig({ testTimeout: 60_000 });

/**
 * The short form of the probe of First Light (12 D-35, D-36), and the proof that its judge can say
 * no. The 40 games are in `first-light-probe-a.gate.test.ts` and `first-light-probe-b.gate.test.ts`.
 */

const FIRST_SEED = 1001;

/** A made-up game from Dawnwarden with one First Light of `jackpots`. */
function game(seed: number, jackpots: number, over: Partial<MissionGame> = {}): MissionGame {
  return {
    ...{ seed, score: 1_000_000, seconds: 60, steps: 9000, rank: 5 },
    ...{ started: 0, completed: 0, failed: 0, catches: 9, aimed: 9, flips: 40 },
    ...{ locks: 0, multiballs: 0, jackpots: 0, savedInMultiball: 0 },
    ...{ firstLights: 1, firstLightEnds: 1, firstLightJackpots: jackpots },
    ...{ firstLightPoints: 80_000 * jackpots, firstLightInPlay: 47, firstLightSaved: 4 },
    ...over,
  };
}
/** 20 of them, half with one jackpot less and half with one more. */
const games = (mean: number): MissionGame[] =>
  Array.from({ length: 20 }, (_, i) => game(i + 1, mean + (i % 2 === 0 ? -1 : 1)));

describe("the probe of First Light (12 D-35, D-36)", () => {
  it("two games from Dawnwarden pass, and each jackpot has its shot", () => {
    const played = seedsFrom(FIRST_SEED, 2).map((seed) => playFromDawnwarden("aiming", seed));
    const { counts, problems } = judgeFirstLights(played);
    reportActivity("first-light-probe/unit", counts, PROBE_REQUIRED, {
      ballRadius: BALL_RADIUS_M,
      seed: FIRST_SEED,
    });
    expect(problems).toEqual([]);
    for (const { shots, firstLightJackpots, firstLightSeconds } of played) {
      expect(MAIN_SHOTS.reduce((sum, shot) => sum + shots[shot], 0)).toBe(firstLightJackpots);
      // 45 s and the grace of 2 s, and longer when its clock had to stand.
      expect(firstLightSeconds).toBeGreaterThanOrEqual(46.9);
      expect(firstLightSeconds).toBeLessThan(60);
    }
  });

  it("puts the limits three errors of the difference away, for as many as were played", () => {
    // One First Light scatters by 2, so 25 have an error of 0.4, and 100 one of 0.2.
    const { floor, ceiling } = limitsOf({ mean: 13, error: 0.2, games: 100 }, 25, 3);
    const error = Math.hypot(0.4, 0.2);
    expect(floor).toBeCloseTo(13 - 3 * error, 9);
    expect(ceiling).toBeCloseTo(13 + 3 * error, 9);
    // The gate of the players has the limits it had.
    const reference = { mean: 1000, error: 10, games: 400 };
    expect(limitsOf(reference)).toEqual(limitsOf(reference, GATE_GAMES, 2));
  });

  it("says the numbers of its games", () => {
    const { floor, ceiling } = limitsOf(FIRST_LIGHT_REFERENCE, 20, 3);
    expect(judgeFirstLights(games(13)).counts).toEqual({
      ...{ games: 20, steps: 180_000, firstLights: 20, ends: 20, jackpots: 260 },
      ...{ jackpotsEach: 13, jackpotsError: 0.22 },
      ...{ floor: Number(floor.toFixed(2)), ceiling: Number(ceiling.toFixed(2)) },
      ...{ points: 20_800_000, pointsEach: 1_040_000, saved: 80 },
    });
  });

  it("control: a mean of 13 jackpots passes, one of 6 fails and is named with its limit", () => {
    expect(judgeFirstLights(games(13)).problems).toEqual([]);
    const { floor, ceiling } = limitsOf(FIRST_LIGHT_REFERENCE, 20, 3);
    const problemsOf = (mean: number): string => judgeFirstLights(games(mean)).problems.join("; ");
    expect(problemsOf(6)).toContain(
      `6.00 jackpots in 20 First Lights is below its floor of ${floor.toFixed(2)}`,
    );
    expect(problemsOf(20)).toContain(
      `20.00 jackpots in 20 First Lights is above its ceiling of ${ceiling.toFixed(2)}`,
    );
    // Nothing else is wrong with them.
    expect(problemsOf(6) + problemsOf(20)).not.toContain(";");
  });

  it("control: fewer than three times the 1.83 jackpots of a Double Dawn fail besides", () => {
    const { problems } = judgeFirstLights(games(5));
    expect(problems).toHaveLength(2);
    expect(problems[1]).toContain("5.00 jackpots are fewer than 3 times the 1.83 of a Double Dawn");
  });

  it("control: when only First Light pays less, this judge says so and that of the players does not", () => {
    // Whole games of the aiming player that pay without it what the gate expects.
    const rest = GATE_REFERENCE.score.aiming.mean;
    const seconds = (60 * rest) / GATE_REFERENCE.perMinute.aiming.mean;
    const played = (mean: number): MissionGame[] =>
      Array.from({ length: GATE_GAMES }, (_, i) => {
        const g = game(i + 1, mean + (i % 2 === 0 ? -1 : 1));
        return {
          ...g,
          ...{ score: rest + g.firstLightPoints, seconds: seconds + g.firstLightInPlay },
          ...{ started: 2, completed: 1, failed: 1, locks: 1, jackpots: 1 },
        };
      });
    expect(judgeGames("aiming", played(13)).problems).toEqual([]);
    expect(judgeFirstLights(played(13)).problems).toEqual([]);
    expect(judgeGames("aiming", played(10)).problems).toEqual([]);
    expect(judgeFirstLights(played(10)).problems).toEqual([
      expect.stringContaining("10.00 jackpots in 100 First Lights is below its floor of"),
    ]);
  });

  it("control: a First Light that did not end fails", () => {
    const played = games(13).map((g) => (g.seed === 7 ? { ...g, firstLightEnds: 0 } : g));
    expect(judgeFirstLights(played).problems).toEqual([
      "1 of 20 First Lights did not end on time: seed 7",
    ]);
  });

  it("control: too few First Lights to judge fail, however they paid", () => {
    const none = {
      ...{ firstLights: 0, firstLightEnds: 0, firstLightPoints: 0, firstLightInPlay: 0 },
      firstLightSaved: 0,
    };
    const played = games(13).map((g) => (g.seed > 14 ? game(g.seed, 0, none) : g));
    expect(judgeFirstLights(played).problems).toEqual([
      expect.stringContaining("14 First Lights in 20 games"),
    ]);
  });

  it("control: with the real rules and a third of the time the mean is below its floor", () => {
    const shorter = ({ multiball }: ComposedGame): void => {
      const finale = multiball.firstLight as unknown as { onCatch(): void; countdown: number };
      const onCatch = finale.onCatch.bind(finale);
      finale.onCatch = () => {
        onCatch();
        finale.countdown = Math.round(finale.countdown / 3);
      };
    };
    const played = seedsFrom(FIRST_SEED, 3).map((seed) =>
      playFromDawnwarden("aiming", seed, { prepare: shorter }),
    );
    const { problems } = judgeFirstLights(played);
    console.info(`[first-light-probe] with a third of the time: ${problems.join("; ")}`);
    expect(problems[0]).toMatch(/jackpots in 3 First Lights is below its floor of/);
  });
});
