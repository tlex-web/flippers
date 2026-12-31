import { describe, expect, it, vi } from "vitest";

import type { SaucerUse } from "../game/missions";
import { BALL_RADIUS_M } from "../physics/constants";
import { reportActivity } from "./activity";
import type { ComposedGame } from "./compose-game";
import {
  REQUIRED,
  REQUIRED_FINALE,
  sumWatchedGames,
  watchGame,
  type WatchOptions,
} from "./multiball-watchdog";
import { seedsFrom } from "./two-balls";

// Heavy simulation suite: whole games, and controls that run into the cap.
vi.setConfig({ testTimeout: 60_000 });

/**
 * The short form of the watchdog (11 D-29, 12 D-34, MBALL-04, FINAL-01), and the proof that it can
 * bark. The 120 games from the start are in `multiball-watchdog-a.gate.test.ts` and
 * `multiball-watchdog-b.gate.test.ts`, and the 60 from Dawnwarden in
 * `multiball-watchdog-c.gate.test.ts`.
 *
 * The controls take a rule out by hand, in the test. The game has no switch for it.
 */

const FIRST_SEED = 1001;

/** Replace a private method of the session. */
const replace =
  (name: "isTiltWithTwo" | "unjam", by: () => unknown) =>
  ({ session }: ComposedGame): void => {
    Object.assign(session, { [name]: by });
  };

/** Play the games of `seeds` until one fails, and tell how. */
function firstFailure(
  seeds: readonly number[],
  prepare: (game: ComposedGame) => void,
  options: WatchOptions = {},
): string | null {
  for (const seed of seeds) {
    try {
      watchGame(seed, { ...options, prepare });
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  }
  return null;
}

describe("the watchdog of the multiball (MBALL-04, 11 D-29)", () => {
  it("six games with locks, multiballs and tilts reach their end", () => {
    const counts = sumWatchedGames(seedsFrom(FIRST_SEED, 6).map((seed) => watchGame(seed)));
    reportActivity(
      "multiball-watchdog/unit",
      counts,
      [...REQUIRED, "games", "steps", "longestTilt"],
      { ballRadius: BALL_RADIUS_M, seed: FIRST_SEED },
    );
    expect(counts.ends).toBe(6);
    expect(counts.longestTilt).toBeLessThanOrEqual(1200);
  });

  it("the same seed gives the same game", () => {
    const game = watchGame(FIRST_SEED);
    expect(watchGame(FIRST_SEED)).toEqual(game);
    expect(watchGame(FIRST_SEED + 1).steps).not.toBe(game.steps);
  });

  it("control: without the rule for a ball on the plunger after a tilt a game does not end", () => {
    // Only every fourth game tilts, so the other ones cannot fail.
    const seeds = seedsFrom(1, 60).filter((seed) => seed % 4 === 0);
    const failure = firstFailure(
      seeds,
      replace("isTiltWithTwo", () => false),
    );
    console.info(`[multiball-watchdog] without the plunger rule: ${failure}`);
    expect(failure).toMatch(
      /seed=\d+ step=60000: the game has not ended \(tilted, none, ball \d: plunger at \(3\.05/,
    );
  });

  it("control: without the search in play two wedged balls end no game", () => {
    const failure = firstFailure(
      seedsFrom(1, 60),
      replace("unjam", () => {}),
    );
    console.info(`[multiball-watchdog] without the search in play: ${failure}`);
    expect(failure).toMatch(
      /step=60000: the game has not ended \(playing, running, ball \d: inPlay at \(1\.\d+, 5\.5\d+\), inPlay/,
    );
  });

  it("control: a ball that the ledger does not know is reported on its step", () => {
    expect(() =>
      watchGame(FIRST_SEED, {
        onStep: (_, world, step) => {
          if (step === 500) world.addBall({ x: 0.6, y: 3.2 });
        },
      }),
    ).toThrow(`seed=${FIRST_SEED} step=500: 2 balls on the table, 1 in the ledger`);
  });
});

describe("the watchdog in games from Dawnwarden (FINAL-01, 12 D-34)", () => {
  const FROM_THE_TOP = { fromDawnwarden: true } as const;

  it("four games with First Lights that end on time or tilt reach their end", () => {
    const games = seedsFrom(FIRST_SEED, 4).map((seed) => watchGame(seed, FROM_THE_TOP));
    const counts = sumWatchedGames(games);
    reportActivity(
      "multiball-watchdog/unit-finale",
      counts,
      [...REQUIRED_FINALE, "games", "steps", "longestTilt"],
      { ballRadius: BALL_RADIUS_M, seed: FIRST_SEED },
    );
    expect(counts.ends).toBe(4);
    expect(counts.longestTilt).toBeLessThanOrEqual(1200);
    // Each one is over in one of the two ways.
    expect((counts.finaleEnds ?? 0) + (counts.finaleTilts ?? 0)).toBe(counts.finaleCatches);
  });

  it("First Light is lit from the end of the first step on, and only in them", () => {
    const lit = (options: WatchOptions): boolean[] => {
      const seen: boolean[] = [];
      const twoSteps: WatchOptions["onStep"] = ({ multiball }, _, step) => {
        seen.push(multiball.firstLight.isLit());
        if (step === 2) throw new Error("two steps are enough");
      };
      expect(() => watchGame(FIRST_SEED, { ...options, onStep: twoSteps })).toThrow("two steps");
      return seen;
    };
    expect(lit(FROM_THE_TOP)).toEqual([true, true]);
    expect(lit({})).toEqual([false, false]);
  });

  /**
   * The order at the saucer before 12-05: a lit lock locks, whatever runs. First Light leaves a lit
   * lock lit (12 D-02), so then the next catch feeds a third ball.
   */
  const lockFirst = ({ multiball }: ComposedGame): void => {
    const inside = multiball as unknown as {
      lockLit: boolean;
      useOfCatch(jackpotLit: boolean): SaucerUse;
    };
    const useOfCatch = inside.useOfCatch.bind(multiball);
    inside.useOfCatch = (jackpotLit) => {
      const use = useOfCatch(jackpotLit);
      return inside.lockLit && use !== "firstLight" ? "lock" : use;
    };
  };

  it("control: with the old order at the saucer a lit lock makes a third ball", () => {
    const failure = firstFailure(seedsFrom(FIRST_SEED, 10), lockFirst, FROM_THE_TOP);
    console.info(`[multiball-watchdog] with the old order at the saucer: ${failure}`);
    expect(failure).toMatch(/seed=\d+ step=\d+: 3 balls while playing \(playing, locked, ball \d/);
  });

  /** Judge the counts of the finale as part `c` of the gate does. */
  const judge = (counts: Record<string, number>) => () => {
    const shared: readonly string[] = REQUIRED;
    const required = REQUIRED_FINALE.filter((key) => !shared.includes(key));
    reportActivity("multiball-watchdog/control", counts, required);
  };

  it("control: without its drop at a lit First Light every start needs a lit lock, and the gate fails", () => {
    // The rules know that it is lit. The watchdog, which reads the view, does not.
    const blind = ({ multiball }: ComposedGame): void => {
      const { firstLight } = multiball;
      Object.assign(multiball, {
        firstLight: Object.create(firstLight, { isLit: { value: () => false } }) as object,
      });
    };
    // In both of these it starts with a dark lock otherwise.
    const seeds = seedsFrom(FIRST_SEED + 2, 2);
    const counts = sumWatchedGames(
      seeds.map((seed) => watchGame(seed, { ...FROM_THE_TOP, prepare: blind })),
    );
    expect(counts.finaleCatches).toBeGreaterThan(0);
    expect(judge(counts)).toThrow('"finaleCatchesUnlocked" is 0, so this run proves nothing');
  });

  it("control: with a First Light that is never lit nothing of it is counted, and the gate fails", () => {
    const dark = ({ multiball }: ComposedGame): void => {
      Object.assign(multiball.firstLight, { isLit: () => false });
    };
    const counts = sumWatchedGames([watchGame(FIRST_SEED, { ...FROM_THE_TOP, prepare: dark })]);
    expect(
      Object.entries(counts).filter(([key, count]) => key.startsWith("finale") && count > 0),
    ).toEqual([]);
    expect(judge(counts)).toThrow("so this run proves nothing");
  });
});
