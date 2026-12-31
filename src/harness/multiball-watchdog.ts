/**
 * THE WATCHDOG OF THE MULTIBALL (11 D-29, 12 D-34, MBALL-04, FINAL-01): whole games with every rule
 * on and nobody at the bats, to find the state from which a game does not go on.
 *
 * Only the launcher acts. It waits 20 to 200 steps when a ball lies ready for it, and plunges with
 * any strength, also one that is too weak. After a tilt with two balls it keeps its hands off: that
 * turn has to end by itself (11 D-28).
 *
 * Without a player no ball would ever be locked, so the watchdog brings about what play does:
 * - it reports hits on standing drop targets, which light the lock;
 * - it drops a ball in play over the cup, full or not, once the lock or First Light is lit;
 * - now and then it lets both balls of Double Dawn come down to the gap between the bats at the
 *   same moment, where they can wedge each other, and then leaves them alone until one drains;
 * - in every fourth game somebody nudges each ball until it tilts.
 * All of it comes at random steps that the seed decides, so a seed alone brings a game back.
 *
 * A game from Dawnwarden (`fromDawnwarden`) is at the top rank from its first step on, so First Light
 * is lit. The others get there too seldom to say anything about it.
 *
 * Everything reaches the rules as in the game: a hit on the bus, a catch as a ball that falls into
 * the cup, plunges and nudges as key edges. On every step `watchGame()` asks whether
 * - the balls on the table are the balls of the ledger;
 * - in the tally and after the game there is none, on the table or owed;
 * - while playing there are one or two, those that are owed included, and after a tilt none is owed.
 * And the game has to end within `GAME_STEP_CAP` steps.
 *
 * A red run is a hang or a wrong count in the rules. Mend it there, and give the case a row in
 * `multiball.table.test.ts`. Never raise the cap or leave out a seed for it.
 */

import { expect, it } from "vitest";

import { BALL_RADIUS_M, FIXED_DT } from "../physics/constants";
import type { BallId } from "../physics/types";
import { PLAYFIELD_CENTER_X, RESERVED_SPACE, SAUCER_RADIUS_M } from "../table/spec";
import { reportActivity } from "./activity";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
  type ComposedGame,
} from "./compose-game";
import { mulberry32 } from "./prng";
import { madeUpHit, TableWithHits } from "./table-with-hits";
import { promoteToTop } from "./top-rank";
import { seedsFrom } from "./two-balls";

/** A game that has not ended after this many steps (500 s) hangs. */
export const GAME_STEP_CAP = 60_000;
/** Of four seeds in a row, one plays with somebody who nudges. */
const TILTS_EVERY = 4;

/** The launcher waits this long (steps) with a ball that lies ready. */
const WAIT_STEPS = [20, 200] as const;
/** It holds the plunger this long (steps). At 80 it is full, and from about 50 on the ball gets out. */
const CHARGE_STEPS = [5, 100] as const;
/** Steps in play between two hits on a drop target while the lock is not lit. */
const HIT_STEPS = [30, 200] as const;
/** Steps in play until a ball is dropped over the cup, with the lock or First Light lit or on. */
const DROP_STEPS = [20, 400] as const;
/** Steps from the first ball in play, or from the lock, to the first nudge. */
const NUDGE_STEPS = [0, 600] as const;

const TARGETS = [720, 721, 722] as const;
const CUP = RESERVED_SPACE.saucer.center;
/** 1 cm outside the capture radius, right above the cup, and the speed (m/s) of the drop. */
const ABOVE_CUP = { x: CUP.x, y: CUP.y - SAUCER_RADIUS_M - 0.01 };
const DROP_SPEED = 2;
/** Of the drops in a multiball, one in this many is one of both balls over the gap of the bats. */
const GAP_EVERY = 6;
/** Where they start: side by side right above the tips, each up to `GAP_JITTER_M` off. */
const OVER_GAP = { dx: BALL_RADIUS_M, y: 5.5 } as const;
const GAP_JITTER_M = 0.004;
/** Longest time (steps) from a tilt to the next serve or game over (10 D-05, 11 D-28). */
const TILT_CAP = 1200;

/** What one game did. */
export interface WatchedGame {
  readonly seed: number;
  readonly steps: number;
  readonly locks: number;
  readonly multiballs: number;
  /** Balls that came back while one was kept in the cup or a multiball of either kind ran. */
  readonly saved: number;
  /** Balls that started without the launcher. */
  readonly selfStarts: number;
  readonly tilts: number;
  /** Balls taken off the table where they lay. */
  readonly givenUp: number;
  /** Kicks of the ball search in play: each came to two balls that had wedged each other. */
  readonly freed: number;
  /**
   * The longest time (steps) from a tilt to the next serve or game over, 0 without a tilt. After a
   * tilt with one ball that lies on the plunger the time is the player's, so it does not count.
   */
  readonly longestTilt: number;
  /** Games that came to their end: 1. One that does not throws. */
  readonly ends: number;
  /** Catches that kept a ball for First Light, those of them with a dark lock, and starts. */
  readonly finaleCatches: number;
  readonly finaleCatchesUnlocked: number;
  readonly finales: number;
  /** First Lights that ended on time, and those lost to a tilt between the catch and the end. */
  readonly finaleEnds: number;
  readonly finaleTilts: number;
  readonly finaleJackpots: number;
  /** Balls that came back between the catch and the end. They count in `saved` too. */
  readonly finaleSaved: number;
}

export interface WatchOptions {
  /** Start at the top rank, with First Light lit. Default: false. */
  readonly fromDawnwarden?: boolean;
  /** For controls: changes the rules before the game starts. */
  readonly prepare?: (game: ComposedGame) => void;
  readonly onStep?: (game: ComposedGame, world: TableWithHits, step: number) => void;
}

/** Play the game of `seed` to its end, and judge it on every step. */
export function watchGame(
  seed: number,
  { fromDawnwarden = false, prepare, onStep }: WatchOptions = {},
): WatchedGame {
  const rng = mulberry32(seed);
  const between = ([least, most]: readonly [number, number]): number =>
    least + Math.floor(rng() * (most - least + 1));
  const world = new TableWithHits();
  const game = composeGame(world, { lockRules: true, finaleRules: true });
  const { session, targets, multiball, plunger, ranks } = game;
  prepare?.(game);
  const { firstLight } = multiball;

  /** Steps to the next pull, 0 while no ball lies ready for it, and steps left of the charge. */
  let waits = 0;
  let charge = 0;
  let hitIn = between(HIT_STEPS);
  let dropIn = between(DROP_STEPS);
  /** Drains after which the watchdog helps again: one more than at the latest drop over the gap. */
  let helpsFrom = 0;
  const nudges = seed % TILTS_EVERY === 0;
  /** Of the tilts, two thirds come at some time after a ball was kept in the cup. */
  let afterLock = rng() < 2 / 3;
  let nudgeIn = between(NUDGE_STEPS);

  let saved = 0;
  let tilts = 0;
  let freed = 0;
  let finaleCatchesUnlocked = 0;
  let finaleTilts = 0;
  let finaleSaved = 0;
  let tiltedAt = -1;
  /** The table tilted with two balls, on it or owed: no hand on the plunger. */
  let handsOff = false;
  let longestTilt = 0;

  const inPlay = (): BallId[] =>
    world
      .getBalls()
      .map((b) => b.id)
      .filter((id) => session.getBallRole(id) === "inPlay");

  /** The hits and drops of this step. */
  function help(): void {
    if (session.getDrainCount() < helpsFrom) return;
    const balls = session.isLive() ? inPlay() : [];
    const id = balls[Math.floor(rng() * balls.length)];
    if (id === undefined) return;
    if (!multiball.isActive() && !multiball.isLockLit() && --hitIn <= 0) {
      hitIn = between(HIT_STEPS);
      const up = TARGETS.filter((target) => targets.isTargetUp(target));
      const target = up[Math.floor(rng() * up.length)];
      if (target !== undefined) world.hits.push(madeUpHit("target", target, undefined, id));
    }
    if ((multiball.isActive() || multiball.isLockLit() || firstLight.isLit()) && --dropIn <= 0) {
      dropIn = between(DROP_STEPS);
      if (balls.length === 2 && rng() < 1 / GAP_EVERY) {
        for (const [i, one] of balls.entries()) {
          const off = (): number => (rng() - 0.5) * 2 * GAP_JITTER_M;
          const x = PLAYFIELD_CENTER_X + (i === 0 ? -1 : 1) * OVER_GAP.dx;
          world.holdBall(one, x + off(), OVER_GAP.y + off());
          world.releaseBall(one, 0, 0);
        }
        helpsFrom = session.getDrainCount() + 1;
        return;
      }
      world.holdBall(id, ABOVE_CUP.x, ABOVE_CUP.y);
      world.releaseBall(id, 0, DROP_SPEED);
    }
  }

  /** Whether somebody nudges on this step. */
  function nudge(): boolean {
    if (!nudges || !session.isLive() || !session.isBallInPlay()) return false;
    if (afterLock && !multiball.isActive()) return false;
    return --nudgeIn <= 0;
  }

  function fail(step: number, what: string): never {
    const at = world
      .getBalls()
      .map((b) => `${session.getBallRole(b.id)} at (${b.x.toFixed(3)}, ${b.y.toFixed(3)})`);
    throw new Error(
      `multiball-watchdog: seed=${seed} step=${step}: ${what} (${session.getState()}, ${multiball.getPhase()}, ball ${session.getBall()}: ${at.join(", ") || "none"})`,
    );
  }

  for (let step = 1; step <= GAME_STEP_CAP; step++) {
    help();
    // The launcher.
    let press = false;
    let release = false;
    if (charge > 0) release = --charge === 0;
    else if (waits > 0) {
      press = --waits === 0;
      if (press) charge = between(CHARGE_STEPS);
    } else if (!handsOff && session.isBallOnPlunger()) waits = between(WAIT_STEPS);
    const saves = session.getSaveCount();
    const guarded = multiball.isActive();
    const shone = firstLight.isOn();
    const ball = session.getBall();
    const balls = session.getBallCount() + session.getOwedBalls();
    const wasTilted = session.getState() === "tilted";
    const kicks = session.getBallSearchCount();

    game.beforeStep(NO_FLIPPER_EDGES, { ...NO_PLUNGER_EDGES, press, release }, charge > 0, {
      ...NO_GAME_EDGES,
      start: step === 1,
      nudgeUp: nudge(),
    });
    if (!wasTilted && session.getState() === "tilted") {
      tilts++;
      if (shone) finaleTilts++;
      tiltedAt = step;
      handsOff = balls > 1;
      // A pull that has begun is let go.
      if (handsOff) waits = 0;
    }
    if (session.isLive()) freed += session.getBallSearchCount() - kicks;
    const shines = firstLight.isOn();
    const catches = firstLight.getCatchCount();
    world.step(FIXED_DT);
    game.afterStep();
    // Not before: the start sets the rank back to 1.
    if (step === 1 && fromDawnwarden) promoteToTop(ranks);
    onStep?.(game, world, step);

    if (guarded) saved += session.getSaveCount() - saves;
    if (shines) finaleSaved += session.getSaveCount() - saves;
    if (firstLight.getCatchCount() > catches && !multiball.isLockLit()) finaleCatchesUnlocked++;
    const state = session.getState();
    const onTable = world.getBalls();
    const owed = session.getOwedBalls();
    if (
      onTable.length !== session.getBallCount() ||
      onTable.some((b) => session.getBallRole(b.id) === null)
    ) {
      fail(step, `${onTable.length} balls on the table, ${session.getBallCount()} in the ledger`);
    }
    const all = onTable.length + owed;
    if (state === "bonus" || state === "game-over") {
      if (all > 0) fail(step, `${all} balls in the ${state}`);
    } else if (all < 1 || all > 2) fail(step, `${all} balls while ${state}`);
    if (state === "tilted" && owed > 0) fail(step, "a ball is owed after a tilt");
    if (!handsOff && session.isBallOnPlunger()) tiltedAt = -1;
    if (tiltedAt >= 0 && (state === "playing" || state === "game-over")) {
      longestTilt = Math.max(longestTilt, step - tiltedAt);
      tiltedAt = -1;
    }
    if (session.getBall() !== ball) {
      handsOff = false;
      afterLock = rng() < 2 / 3;
      nudgeIn = between(NUDGE_STEPS);
    }
    if (state !== "game-over") continue;
    return {
      seed,
      steps: step,
      locks: multiball.getLockCount(),
      multiballs: multiball.getStartCount(),
      saved,
      selfStarts: plunger.getSelfLaunchCount(),
      tilts,
      givenUp: session.getGiveUpCount(),
      freed,
      longestTilt,
      ends: 1,
      finaleCatches: firstLight.getCatchCount(),
      finaleCatchesUnlocked,
      finales: firstLight.getStartCount(),
      finaleEnds: firstLight.getEndCount(),
      finaleTilts,
      finaleJackpots: firstLight.getJackpotCount(),
      finaleSaved,
    };
  }
  return fail(GAME_STEP_CAP, "the game has not ended");
}

/** The sums of a list of games, and the longest way from a tilt to the next serve. */
export function sumWatchedGames(games: readonly WatchedGame[]): Record<string, number> {
  const sum = (key: keyof WatchedGame): number => games.reduce((n, game) => n + game[key], 0);
  return {
    games: games.length,
    steps: sum("steps"),
    locks: sum("locks"),
    multiballs: sum("multiballs"),
    saved: sum("saved"),
    selfStarts: sum("selfStarts"),
    freed: sum("freed"),
    tilts: sum("tilts"),
    givenUp: sum("givenUp"),
    longestTilt: Math.max(...games.map((game) => game.longestTilt)),
    ends: sum("ends"),
    finaleCatches: sum("finaleCatches"),
    finaleCatchesUnlocked: sum("finaleCatchesUnlocked"),
    finales: sum("finales"),
    finaleEnds: sum("finaleEnds"),
    finaleTilts: sum("finaleTilts"),
    finaleJackpots: sum("finaleJackpots"),
    finaleSaved: sum("finaleSaved"),
  };
}

/** What a run has to have done, or it proves nothing. */
export const REQUIRED = [
  "locks",
  "multiballs",
  "saved",
  "selfStarts",
  "freed",
  "tilts",
  "ends",
] as const;

/**
 * The same for games from Dawnwarden. Without these a run in which nothing shone would pass. A catch
 * with a dark lock shows that the watchdog goes for a lit First Light by itself: with a lit lock it
 * drops a ball over the cup anyway.
 */
export const REQUIRED_FINALE = [
  ...REQUIRED,
  "finaleCatchesUnlocked",
  "finales",
  "finaleEnds",
  "finaleTilts",
  "finaleJackpots",
  "finaleSaved",
] as const;

/** Games in each gate file, the first seed of each, and which of them start at Dawnwarden. */
const GATE_GAMES = 60;
const GATE_PARTS = {
  a: { seed: 1, fromDawnwarden: false },
  b: { seed: 1 + GATE_GAMES, fromDawnwarden: false },
  c: { seed: 1 + 2 * GATE_GAMES, fromDawnwarden: true },
} as const;

/** Define the one test of a gate file: 60 of the 180 games. */
export function watchdogGate(part: keyof typeof GATE_PARTS): void {
  const { seed, fromDawnwarden } = GATE_PARTS[part];
  it(`multiball-watchdog/${part}: ${GATE_GAMES} games from seed ${seed} on reach their end`, () => {
    const games = seedsFrom(seed, GATE_GAMES).map((s) => watchGame(s, { fromDawnwarden }));
    const counts = sumWatchedGames(games);
    const required = fromDawnwarden ? REQUIRED_FINALE : REQUIRED;
    reportActivity(`multiball-watchdog/${part}`, counts, required, {
      ballRadius: BALL_RADIUS_M,
      seed,
    });
    expect(counts.ends).toBe(GATE_GAMES);
    expect(counts.longestTilt).toBeLessThanOrEqual(TILT_CAP);
  }, 900_000);
}
