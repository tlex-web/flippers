import { describe, expect, it, vi } from "vitest";

import { NO_BALL } from "../game/ball-ledger";
import type { GameState } from "../game/game-session";
import { MAX_RANK } from "../game/ranks";
import { FIRST_LIGHT_JACKPOT_POINTS } from "../game/tuning";
import { FIXED_DT } from "../physics/constants";
import type { BallState } from "../physics/types";
import type { ComposedGame } from "./compose-game";
import { GAME_STEP_CAP, playMissionGame, shotOf, type MissionGameOptions } from "./mission-players";
import type { MissionGame, Player } from "./mission-scores";
import type * as Prng from "./prng";

/** How often a player asked its random source. The numbers it gets are the real ones. */
const { draws } = vi.hoisted(() => ({ draws: { count: 0 } }));
vi.mock("./prng", async (importOriginal) => {
  const real = await importOriginal<typeof Prng>();
  const mulberry32 = (seed: number) => {
    const next = real.mulberry32(seed);
    return () => {
      draws.count++;
      return next();
    };
  };
  return { ...real, mulberry32 };
});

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
/**
 * What else a game said on 4d131b4, before First Light was counted, for the same games: seconds in
 * play as steps, rank, missions started, completed and failed, catches, aimed shots, flips.
 */
const BEFORE_REST: Readonly<Record<Player, readonly (readonly number[])[]>> = {
  idle: [
    [2713, 1, 1, 0, 1, 1, 0, 0],
    [2944, 1, 0, 0, 0, 0, 0, 0],
    [3290, 1, 2, 0, 2, 2, 0, 0],
    [2982, 1, 1, 0, 1, 1, 0, 0],
    [2908, 1, 1, 0, 1, 1, 0, 0],
  ],
  bumpers: [
    [6914, 1, 2, 0, 2, 2, 2, 29],
    [5853, 2, 2, 1, 1, 3, 3, 31],
    [6805, 1, 2, 0, 2, 3, 3, 30],
    [3536, 1, 1, 0, 1, 1, 1, 17],
    [12_065, 1, 3, 0, 3, 9, 9, 57],
  ],
  aiming: [
    [8171, 2, 3, 1, 2, 4, 4, 38],
    [6811, 2, 2, 1, 1, 4, 4, 35],
    [13_788, 2, 3, 1, 2, 8, 8, 63],
    [3536, 1, 1, 0, 1, 1, 1, 17],
    [10_929, 1, 3, 0, 3, 7, 7, 43],
  ],
  saucer: [
    [32_797, 4, 7, 3, 4, 55, 55, 189],
    [18_424, 3, 5, 2, 3, 30, 30, 89],
    [10_177, 2, 2, 1, 1, 9, 9, 41],
    [9603, 2, 2, 1, 1, 7, 7, 46],
    [36_826, 4, 7, 3, 4, 68, 68, 190],
  ],
};
/** The numbers of First Light in a game that has none. */
const NO_FIRST_LIGHT = {
  firstLights: 0,
  firstLightEnds: 0,
  firstLightJackpots: 0,
  firstLightPoints: 0,
  firstLightInPlay: 0,
  firstLightSaved: 0,
} as const;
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
      const { seconds, rank, started, completed, failed, catches, aimed, flips } = game;
      expect([
        Math.round(seconds / FIXED_DT),
        ...[rank, started, completed, failed, catches, aimed, flips],
      ]).toEqual(BEFORE_REST[player][seed - 1]);
      expect(game).toMatchObject(NO_FIRST_LIGHT);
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

    // Every field, as it was on 4d131b4.
    expect(game).toEqual({
      ...{ seed: 8, score: 185_800, seconds: 49.516666666666666, steps: 8063, rank: 2 },
      ...{ started: 1, completed: 0, failed: 1, catches: 5, aimed: 5, flips: 34 },
      ...{ locks: 1, multiballs: 1, jackpots: 1, savedInMultiball: 3 },
      ...NO_FIRST_LIGHT,
    });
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

/**
 * Below Dawnwarden the finale changes nothing (12 D-32): the same game with its rules on and off,
 * compared on every step to the end. A hash of a step takes in how many balls there are, id, place
 * and speed of each in the order of the world's list, the score and the state.
 */
describe("finaleRules: games that never reach Dawnwarden are the same with them (12 D-31, D-32)", () => {
  const STATES: readonly GameState[] = ["game-over", "playing", "tilted", "bonus"];
  const BALL_VALUES = ["id", "x", "y", "vx", "vy"] as const;
  /** The values of a step into `out`, which starts empty each time. */
  function valuesOf(
    out: number[],
    { session }: ComposedGame,
    balls: readonly BallState[],
  ): readonly number[] {
    out.length = 0;
    out.push(balls.length, session.getScore(), STATES.indexOf(session.getState()));
    for (const ball of balls) for (const key of BALL_VALUES) out.push(ball[key]);
    return out;
  }
  function nameOf(at: number): string {
    const ofBall = at - 3;
    if (ofBall < 0) return ["number of balls", "score", "state"][at] ?? "";
    return `${BALL_VALUES[ofBall % BALL_VALUES.length]} of ball ${Math.floor(ofBall / BALL_VALUES.length)}`;
  }

  /** FNV-1a over the bits of all values. */
  const bits = new Float64Array(1);
  const words = new Uint32Array(bits.buffer);
  function hashOf(values: readonly number[]): number {
    let hash = 0x811c9dc5;
    for (const value of values) {
      bits[0] = value;
      hash = Math.imul(hash ^ (words[0] ?? 0), 0x01000193);
      hash = Math.imul(hash ^ (words[1] ?? 0), 0x01000193);
    }
    return hash >>> 0;
  }

  /**
   * Play a game and keep the hash of each step, and the step on which it reached the top rank. With
   * `cap` that is a longer game which is broken off there, and has no result.
   */
  function hashesOf(player: Player, seed: number, finaleRules: boolean, cap?: number) {
    const hashes: number[] = [];
    const values: number[] = [];
    let top = -1;
    draws.count = 0;
    let game: MissionGame | null = null;
    const play = (): void => {
      game = playMissionGame(player, seed, {
        lockRules: true,
        finaleRules,
        ...(cap === undefined ? {} : { cap }),
        onStep: (composed, _, balls) => {
          if (top < 0 && composed.missions.getRank() === MAX_RANK) top = hashes.length;
          hashes.push(hashOf(valuesOf(values, composed, balls)));
        },
      });
    };
    if (cap === undefined) play();
    else expect(play).toThrow(`no end after ${cap} steps`);
    return { game: game as MissionGame | null, hashes, top, draws: draws.count };
  }

  /** The values of step `at` of a game. */
  function stepOf(player: Player, seed: number, finaleRules: boolean, at: number): number[] {
    let step = 0;
    let found: number[] = [];
    try {
      playMissionGame(player, seed, {
        lockRules: true,
        finaleRules,
        cap: at + 1,
        onStep: (game, _, balls) => {
          if (step++ === at) found = [...valuesOf([], game, balls)];
        },
      });
    } catch {
      // It has not ended by then.
    }
    return found;
  }

  /** Where two runs of a game differ first, and in what, or null when they do not. */
  function difference(
    player: Player,
    seed: number,
    off: readonly number[],
    on: readonly number[],
  ): { step: number; what: string } | null {
    const length = Math.max(off.length, on.length);
    let step = 0;
    while (step < length && off[step] === on[step]) step++;
    if (step === length) return null;
    const [without, having] = [false, true].map((rules) => stepOf(player, seed, rules, step));
    const names: string[] = [];
    for (let i = 0; i < Math.max(without?.length ?? 0, having?.length ?? 0); i++) {
      if (!Object.is(without?.[i], having?.[i])) {
        names.push(`${nameOf(i)} ${without?.[i]} without and ${having?.[i]} with them`);
      }
    }
    return { step, what: `${player}, seed ${seed}, step ${step}: ${names.join(", ")}` };
  }

  /**
   * Score, steps and Double Dawns, played on 93dcb28, before the players knew of the switch. So the
   * rules of Phase 11 still give the games of that day too.
   */
  const BELOW: readonly (readonly [
    Player,
    seed: number,
    score: number,
    steps: number,
    dawns: number,
  ])[] = [
    ["bumpers", 35, 50_700, 4792, 0],
    ["bumpers", 8, 300_700, 7735, 1],
    ["bumpers", 13, 561_300, 12_446, 1],
    ["aiming", 22, 73_600, 4909, 0],
    ["aiming", 8, 185_800, 8063, 1],
    ["aiming", 31, 407_700, 10_331, 1],
    ["aiming", 14, 532_700, 13_232, 1],
    ["saucer", 28, 129_400, 6590, 0],
    ["saucer", 24, 230_500, 6801, 0],
    ["saucer", 8, 366_100, 9777, 1],
  ];

  let compared = 0;
  it.each(BELOW)(
    "%s, seed %i: %i points in %i steps with %i Double Dawns, step for step",
    (player, seed, score, steps, dawns) => {
      const off = hashesOf(player, seed, false);
      const on = hashesOf(player, seed, true);
      expect(off.game).toMatchObject({ score, steps, multiballs: dawns });
      expect(off.hashes).toHaveLength(steps);
      expect(difference(player, seed, off.hashes, on.hashes)?.what ?? "the same").toBe("the same");
      expect(on.game).toStrictEqual(off.game);
      // The hand of the player asked for no number more.
      expect(on.draws).toBe(off.draws);
      expect([off.top, on.top]).toEqual([-1, -1]);
      compared += steps;
    },
  );

  it("control: a game that reaches Dawnwarden is the same up to there and differs later", () => {
    const [player, seed] = ["aiming", 379] as const;
    // Its first 12,000 steps are enough: it reaches Dawnwarden before and catches First Light.
    const off = hashesOf(player, seed, false, 12_000);
    const on = hashesOf(player, seed, true, 12_000);
    expect(off.top).toBeGreaterThan(0);
    expect(on.top).toBe(off.top);
    const first = difference(player, seed, off.hashes, on.hashes);
    console.info(
      `[finale-rules] ${compared} steps of ${BELOW.length} games are the same. ` +
        `At Dawnwarden on step ${off.top}, and then: ${first?.what}`,
    );
    expect(first?.step).toBeGreaterThan(off.top);
    expect(first?.what).toMatch(new RegExp(`^${player}, seed ${seed}, step ${first?.step}: .+`));
  });

  it("without the rules of the lock the switch does nothing, on or off", () => {
    const { score, steps } = BEFORE_GAMES.find((g) => g.player === "aiming" && g.seed === 4)!;
    for (const finaleRules of [false, true]) {
      const game = playMissionGame("aiming", 4, { lockRules: false, finaleRules });
      expect([game.score, game.steps, game.locks]).toEqual([score, steps, 0]);
    }
  });
});

describe("a game from Dawnwarden through one First Light (12 D-35)", () => {
  const FROM_THE_TOP = { lockRules: true, finaleRules: true, fromDawnwarden: true } as const;
  /** First Light has ended on time, and the Double Dawn of its two balls is over too. */
  const isOver = ({ multiball }: ComposedGame): boolean =>
    multiball.firstLight.getEndCount() > 0 && !multiball.isActive();

  it("the aiming player starts it with its own key, collects at several shots and gets to its end", () => {
    const pulls: string[] = [];
    const shots = new Set<number>();
    const wanted = new Set<string>();
    let phase = "idle";
    let paid = 0;
    let counter = 0;
    let saves = 0;
    let points = 0;
    let running = 0;
    let inPlay = 0;
    let before = 0;
    const game = playMissionGame("aiming", 1, {
      ...FROM_THE_TOP,
      stopWhen: isOver,
      onStep: (composed) => {
        const { multiball, plunger, session } = composed;
        const { firstLight } = multiball;
        if (phase === "idle" && plunger.getPhase() === "charging" && firstLight.isOn()) {
          pulls.push(multiball.getPhase());
        }
        phase = plunger.getPhase();
        for (let n = firstLight.getJackpotCount() - paid; n > 0; n--) {
          shots.add(multiball.getJackpotShot(n - 1));
        }
        paid = firstLight.getJackpotCount();
        if (firstLight.isRunning()) {
          points += session.getScore() - before;
          running++;
          if (session.isBallInPlay()) inPlay++;
          wanted.add(shotOf("aiming", composed));
        }
        before = session.getScore();
        counter = multiball.getJackpotCount();
        saves = session.getSaveCount();
      },
    });
    expect(game.firstLights).toBe(1);
    expect(game.firstLightEnds).toBe(1);
    // One pull, for the second ball. All later ones start by themselves.
    expect(pulls).toEqual(["locked"]);
    expect(shots.size).toBeGreaterThan(1);
    expect([...wanted]).toEqual(["saucer"]);
    expect(game.firstLightJackpots).toBe(paid);
    expect(game.jackpots + game.firstLightJackpots).toBe(counter);
    expect(game.firstLightPoints).toBe(points);
    expect(game.firstLightPoints).toBeGreaterThanOrEqual(
      FIRST_LIGHT_JACKPOT_POINTS * game.firstLightJackpots,
    );
    expect(game.firstLightPoints).toBeLessThan(game.score);
    // The 47 s of its clock, which stands while no ball is in play.
    expect(game.firstLightInPlay).toBeCloseTo(inPlay * FIXED_DT, 9);
    expect(game.firstLightInPlay).toBeGreaterThan(46.9);
    expect(game.firstLightInPlay).toBeLessThan(47.1);
    expect(inPlay).toBeLessThanOrEqual(running);
    expect(game.firstLightInPlay).toBeLessThan(game.seconds);
    expect(game.firstLightSaved).toBeGreaterThan(0);
    expect(game.firstLightSaved + game.savedInMultiball).toBeLessThanOrEqual(saves);
    expect(game.rank).toBe(MAX_RANK);
  });

  it("stopWhen ends a game after the step on which it says so, with the numbers up to there", () => {
    const asked: number[] = [];
    let steps = 0;
    const game = playMissionGame("aiming", 1, {
      ...FROM_THE_TOP,
      onStep: () => steps++,
      stopWhen: ({ session }) => {
        asked.push(steps);
        return session.getScore() > 0;
      },
    });
    expect(asked).toEqual(Array.from({ length: game.steps }, (_, i) => i + 1));
    expect(game.score).toBeGreaterThan(0);
    // It is lit there from the first step on, and has not started yet.
    expect(game).toMatchObject({ rank: MAX_RANK, ...NO_FIRST_LIGHT });
  });
});
