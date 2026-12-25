import { describe, expect, it, vi } from "vitest";

import {
  playMissionGame,
  summarizeGames,
  type MissionGame,
  type MissionGameOptions,
  type Player,
} from "./mission-players";

/**
 * The scripted players can be replayed: a game is given by its player and its seed. How they
 * score stands in 10-MEASUREMENTS.md, "Scripted players".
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

  it("sums up games by hand-checked numbers", () => {
    const game = (seed: number, score: number, seconds: number, rank: number): MissionGame => ({
      seed,
      score,
      seconds,
      rank,
      steps: 100 * seed,
      started: 2,
      completed: 1,
      failed: 1,
      catches: 3,
      aimed: 2,
      flips: 5,
    });
    const r = summarizeGames([game(1, 100, 30, 1), game(2, 300, 90, 2)]);
    expect(r.score.mean).toBe(200);
    // Both are 100 from the mean: sqrt(2 * 100^2) / 2.
    expect(r.score.error).toBeCloseTo(70.71, 2);
    // 400 points in 120 s. The two games score 100 / 30 and 300 / 90 a second, the same.
    expect(r.perMinute.mean).toBeCloseTo(200, 9);
    expect(r.perMinute.error).toBeCloseTo(0, 9);
    expect(r.ranks).toEqual([1, 1, 0, 0, 0]);
    expect([r.games, r.started, r.completed, r.failed, r.longestSteps]).toEqual([2, 4, 2, 2, 200]);
  });
});
