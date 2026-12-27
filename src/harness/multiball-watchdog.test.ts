import { describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { reportActivity } from "./activity";
import type { ComposedGame } from "./compose-game";
import { REQUIRED, sumWatchedGames, watchGame } from "./multiball-watchdog";
import { seedsFrom } from "./two-balls";

// Heavy simulation suite: whole games, and controls that run into the cap.
vi.setConfig({ testTimeout: 60_000 });

/**
 * The short form of the watchdog (11 D-29, MBALL-04), and the proof that it can bark. The 120 games
 * are in `multiball-watchdog-a.gate.test.ts` and `multiball-watchdog-b.gate.test.ts`.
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
): string | null {
  for (const seed of seeds) {
    try {
      watchGame(seed, { prepare });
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
