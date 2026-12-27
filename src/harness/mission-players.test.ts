import { describe, expect, it, vi } from "vitest";

import { NO_BALL } from "../game/ball-ledger";
import { FIXED_DT } from "../physics/constants";
import type { ComposedGame } from "./compose-game";
import { GAME_STEP_CAP, playMissionGame, shotOf, type MissionGameOptions } from "./mission-players";
import type { MissionGame, Player } from "./mission-scores";

/**
 * The scripted players can be replayed: a game is given by its player and its seed. How they
 * score is judged by the gate, with the limits of mission-scores.ts.
 */

// A game takes a few seconds when the whole suite runs.
vi.setConfig({ testTimeout: 30_000 });

/** A short game in which an aiming player shoots with aim and completes a mission. */
const SEED = 153;

/** The ball, the score and the mission after each step of a game, `COLUMNS` numbers a step. */
const COLUMNS = 4;
function watch(rows: number[]): MissionGameOptions {
  return {
    onStep: ({ session, missions }, ball) => {
      rows.push(ball?.x ?? NaN, ball?.y ?? NaN, session.getScore(), missions.getMission());
    },
  };
}
function trace(player: Player, seed: number) {
  const rows: number[] = [];
  return { game: playMissionGame(player, seed, watch(rows)), rows };
}
/** The first `cap` steps only, of a game that is longer. */
function beginning(player: Player, seed: number, cap = 4000): number[] {
  const rows: number[] = [];
  expect(() => playMissionGame(player, seed, { ...watch(rows), cap })).toThrow(`seed ${seed}`);
  return rows;
}

/** The first step in which two games differ, or -1. A diff of whole games would take minutes. */
function firstDifference(a: readonly number[], b: readonly number[]): number {
  const at = a.findIndex((v, i) => !Object.is(v, b[i]));
  return at < 0 ? -1 : Math.floor(at / COLUMNS);
}

describe("the scripted players of the missions (D-37)", () => {
  it("the same player and seed give the same game, step by step", () => {
    const [a, b] = [trace("aiming", SEED), trace("aiming", SEED)];
    expect(a.game.aimed).toBeGreaterThan(0);
    expect(a.game.completed).toBeGreaterThan(0);
    expect(a.rows).toHaveLength(COLUMNS * a.game.steps);
    expect(firstDifference(a.rows, b.rows)).toBe(-1);
    expect(b.game).toStrictEqual(a.game);
  });

  it("another seed is another game, and so is another shot from the first aimed flip on", () => {
    const [aiming, saucer] = [beginning("aiming", SEED), beginning("saucer", SEED)];
    expect(firstDifference(aiming, beginning("aiming", SEED + 1))).toBeGreaterThanOrEqual(0);
    // Both are the same hand up to there. Then Stoke the Coils (0) runs, and one of them
    // shoots at the bumpers.
    const differs = firstDifference(aiming, saucer);
    expect(differs).toBeGreaterThan(200);
    expect(aiming[COLUMNS * differs + 3]).toBe(0);
  });

  it("the idle player never flips", () => {
    const { game } = trace("idle", SEED);
    expect([game.flips, game.aimed]).toEqual([0, 0]);
    expect(game.score).toBeGreaterThan(0);
  });

  it("a game that does not end within the cap fails and names its player and seed", () => {
    expect(() => playMissionGame("idle", 7, { cap: 500 })).toThrow(
      "mission-players: idle, seed 7: no end after 500 steps",
    );
  });
});

/**
 * Score and steps of the seeds 1 to 5, played on d3b39f1, the commit before the players learned
 * to play with two balls (11-12). Without the rules of the lock they still play these very games.
 */
const BEFORE: Readonly<Record<Player, readonly (readonly [score: number, steps: number])[]>> = {
  idle: [
    [38_500, 4464],
    [41_500, 4341],
    [29_800, 5343],
    [32_100, 4999],
    [35_400, 4751],
  ],
  bumpers: [
    [143_200, 9125],
    [180_600, 8114],
    [139_700, 9115],
    [101_800, 5069],
    [301_300, 14_841],
  ],
  aiming: [
    [259_500, 10_874],
    [236_100, 9384],
    [494_900, 16_854],
    [101_800, 5069],
    [328_500, 13_536],
  ],
  saucer: [
    [1_163_000, 42_186],
    [619_400, 24_410],
    [306_000, 13_056],
    [372_900, 12_108],
    [1_428_400, 47_688],
  ],
};
const BEFORE_GAMES = (Object.keys(BEFORE) as Player[]).flatMap((player) =>
  BEFORE[player].map(([score, steps], i) => ({ player, seed: i + 1, score, steps })),
);

describe("with the lock rules off the players play their old games (11 D-33)", () => {
  // The longest has 47,688 steps.
  it.each(BEFORE_GAMES)(
    "$player, seed $seed",
    { timeout: 60_000 },
    ({ player, seed, score, steps }) => {
      const game = playMissionGame(player, seed, { lockRules: false });
      expect([game.score, game.steps]).toEqual([score, steps]);
      expect([game.locks, game.multiballs, game.jackpots, game.savedInMultiball]).toEqual([
        0, 0, 0, 0,
      ]);
    },
  );
});

/** What a player did in a game with the lock rules, seen from outside on every step. */
function watchLocks(player: Player, seed: number, prepare?: (game: ComposedGame) => void) {
  const seen = {
    /** Pulls that began while a ball was locked: they are for the second one. */
    pullsWhileLocked: 0,
    /** Pulls that began without a ball that the player launches by hand. Must be 0. */
    pullsForNothing: 0,
    selfStarts: 0,
    /** Steps with any ball in play, and with two. */
    inPlay: 0,
    twoInPlay: 0,
    steps: 0,
  };
  let phase = "idle";
  let hand = NO_BALL;
  const play = (): MissionGame =>
    playMissionGame(player, seed, {
      lockRules: true,
      onStep: (game) => {
        const { session, multiball, plunger } = game;
        if (seen.steps++ === 0) prepare?.(game);
        // `hand` is from the end of the step before, when the player decided.
        if (phase === "idle" && plunger.getPhase() === "charging") {
          if (hand === NO_BALL) seen.pullsForNothing++;
          if (multiball.getPhase() === "locked") seen.pullsWhileLocked++;
        }
        phase = plunger.getPhase();
        hand = session.getHandBallId();
        seen.selfStarts = plunger.getSelfLaunchCount();
        if (session.isBallInPlay()) seen.inPlay++;
        const count = session.getBallCount();
        if (count === 2 && multiball.isRunning() && !session.isBallHeld()) seen.twoInPlay++;
      },
    });
  return { play, seen };
}

describe("the players play with two balls (11 D-05, D-32)", () => {
  // Trace the Cable (3) asks for orbits, Stoke the Coils (0) for bumpers.
  it.each([
    ["no mission", -1, {}, "saucer"],
    ["a mission", 0, {}, "bumper"],
    ["a mission and a lit lock", 0, { isLockLit: true }, "saucer"],
    ["Double Dawn with a lit jackpot", 0, { isRunning: true, isJackpotLit: true }, "saucer"],
    ["Double Dawn with a dark jackpot", 0, { isRunning: true }, "orbit"],
    ["the last chance for a jackpot", 3, { isJackpotLit: true }, "saucer"],
  ] as const)(
    "with %s (%i) the aiming player shoots as the lights ask",
    (_, mission, lit, shot) => {
      const {
        isLockLit = false,
        isJackpotLit = false,
        isRunning = false,
      } = { ...lit } as {
        isLockLit?: boolean;
        isJackpotLit?: boolean;
        isRunning?: boolean;
      };
      const game = {
        missions: { getMission: () => mission },
        multiball: {
          isLockLit: () => isLockLit,
          isJackpotLit: () => isJackpotLit,
          isRunning: () => isRunning,
        },
      };
      expect(shotOf("aiming", game)).toBe(shot);
      // The others keep their one shot.
      expect([shotOf("bumpers", game), shotOf("saucer", game)]).toEqual(["bumper", "saucer"]);
    },
  );

  it("the aiming player locks a ball, launches the second one, collects a jackpot and gets to the end", () => {
    // A short game in which three balls come back during Double Dawn.
    const { play, seen } = watchLocks("aiming", 8);
    let game: MissionGame | undefined;
    expect(() => (game = play())).not.toThrow();
    if (!game) return;
    expect(game.locks).toBeGreaterThan(0);
    expect(seen.pullsWhileLocked).toBeGreaterThan(0);
    expect(game.multiballs).toBe(game.locks);
    expect(game.jackpots).toBeGreaterThan(0);
    expect(game.steps).toBeLessThan(GAME_STEP_CAP);

    expect(game.savedInMultiball).toBeGreaterThan(0);
    expect(seen.selfStarts).toBeGreaterThan(0);
    expect(seen.pullsForNothing).toBe(0);
    // The time counts a step once, however many balls are in play.
    expect(seen.twoInPlay).toBeGreaterThan(0);
    expect(game.seconds).toBeCloseTo(seen.inPlay * FIXED_DT, 9);
  });

  it("the idle player plays through Double Dawn too, when a ball falls into the lit cup", () => {
    // Without a bat no lock was lit in 1,200 games, so it is lit here by hand.
    const { play, seen } = watchLocks("idle", 1, ({ multiball }) => {
      (multiball as unknown as { lockLit: boolean }).lockLit = true;
    });
    let game: MissionGame | undefined;
    expect(() => (game = play())).not.toThrow();
    if (!game) return;
    expect([game.locks, game.multiballs, game.flips]).toEqual([1, 1, 0]);
    expect(seen.pullsWhileLocked).toBeGreaterThan(0);
    expect(seen.pullsForNothing).toBe(0);
  });
});
