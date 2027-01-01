/**
 * THE GAME WITH FIRST LIGHT (12-13, 12 D-37, FINAL-01): one whole game that reaches Dawnwarden by
 * its own play, starts First Light, plays it to its end on time and starts a mission afterwards.
 *
 * No older recording gets to the top rank, so they say nothing about the finale. This game counts
 * what happens (`V11_FIRST_LIGHT_PARTS`), and `requireEveryPart()` throws and names what is
 * missing. After every step the balls of the session have to be the balls on the table.
 *
 * The hand uses the keys of a player: Enter, the two bats and the plunger. It decides at the top of
 * a fixed step from the state alone and draws from the seed, so the render rate cannot change what
 * it does. It has to aim: a hand that only flips gets to the top rank too seldom. So it is a copy
 * of the aiming player of mission-players.ts as that was in 12-12, with constants of its own and
 * the same order of draws. Why it plays like this is written there. It stays a copy, because that
 * player may change one day and a recorded hand may not.
 *
 * It is the game of the recording set `v1.1-first-light`. Hand, seed, parts and columns are frozen
 * with the recording: from then on a new part, column or habit of the hand needs a game of its own.
 * `.planning/milestones/v1.1-phases/12-first-light-finale/search-first-light-seed.mjs` looked for the seed.
 *
 * It is longer than all other replays, because four promotions come before First Light and three
 * lost balls behind it. So it asks `drive()` for a limit of its own (`FIRST_LIGHT_STEP_CAP`).
 *
 * THE SEED HOLDS FOR NODE. Chrome plays another game from the same seed. Why is at
 * `RECORDING_SETS` in replay-record.ts.
 */

import { isRestingInZone } from "../control/plunger-controller";
import { NO_BALL, type BallRole } from "../game/ball-ledger";
import { MISSIONS } from "../game/missions";
import type { MultiballPhase } from "../game/multiball";
import { MAX_RANK } from "../game/ranks";
import { FlipperInput, type KeyEventLike } from "../input/flipper-input";
import { GameInput } from "../input/game-input";
import { PlungerInput } from "../input/plunger-input";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, BallState, FlipperState } from "../physics/types";
import {
  PLAYFIELD_CENTER_X,
  PLUNGER_ZONE,
  V11_FULL_TABLE_SPEC,
  type TableSpec,
} from "../table/spec";
import { composeGame, type ComposedGame } from "./compose-game";
import { wantsFlip } from "./drain-bot";
import { mulberry32 } from "./prng";
import { drive, stateIndex } from "./replay-drive";

/** What has to happen in the game, about in the order in which it can. */
export const V11_FIRST_LIGHT_PARTS = [
  /** 1 once the game has reached Dawnwarden, by missions and a jackpot. */
  "topRanks",
  /** Second balls that the launch key sent off while the first one was kept for First Light. */
  "handLaunches",
  /** Starts of First Light. */
  "firstLights",
  /** Jackpots of First Light, by the shot that paid them. The targets count as one. */
  "leftOrbitJackpots",
  "rightOrbitJackpots",
  "targetJackpots",
  "saucerJackpots",
  /** How many of the four main shots paid one. At least `LEAST_MAIN_SHOTS`. */
  "mainShots",
  /** Full plunges in First Light, without the key, of a ball that the save had brought back. */
  "savedStarts",
  /** First Lights that ended on time. */
  "endsOnTime",
  /** Missions that started after such an end. */
  "missionsAfter",
  "gamesOver",
] as const;

/** Counted too, but not asked for: the game of the seed has none. */
export const V11_FIRST_LIGHT_OTHER_COUNTS = [
  /** Steps of First Light on which two or more jackpots fell. */
  "doubleJackpots",
  /** Missions completed after the end of a First Light, at the raised value. */
  "raisedCompletions",
  /** First Lights that began with the lock lit, which stays lit through them. */
  "litLocks",
] as const;

export type FirstLightPart = (typeof V11_FIRST_LIGHT_PARTS)[number];
type Counted = FirstLightPart | (typeof V11_FIRST_LIGHT_OTHER_COUNTS)[number];
export type FirstLightCounts = Readonly<Record<Counted, number>>;

/** How many of the four main shots have to pay a jackpot of First Light (12 D-37). */
const LEAST_MAIN_SHOTS = 3;

const MAIN_SHOT_PARTS = [
  "leftOrbitJackpots",
  "rightOrbitJackpots",
  "targetJackpots",
  "saucerJackpots",
] as const satisfies readonly Counted[];
type MainShotPart = (typeof MAIN_SHOT_PARTS)[number];

/** The columns of one ball. The one with the lower id comes first. */
const ballColumns = (place: 0 | 1): string[] =>
  ["id", "x", "y", "vx", "vy", "role"].map((what) => `${what}${place}`);

/** One row per fixed step, as it is after `afterStep()`. */
export const V11_FIRST_LIGHT_COLUMNS: readonly string[] = [
  "step",
  "state",
  "ballNumber",
  "score",
  "balls",
  ...ballColumns(0),
  ...ballColumns(1),
  "phase",
  "lockProgress",
  "lockLit",
  "jackpotLit",
  // Jackpots of the Double Dawn that runs, or of the last one. Those of First Light are below.
  "jackpotNumber",
  "lastChanceLeft",
  "owedBalls",
  "mission",
  "missionHits",
  "missionStepsLeft",
  "rank",
  "firstLightLit",
  "firstLightStepsLeft",
  // Of the First Light that is on, or of the last one: its jackpots, and what they paid together.
  "firstLightNumber",
  "firstLightTotal",
  // Different missions done, since the start of the game or the end of First Light.
  "missionsDone",
  // 1 from the end that raised the values of the missions on.
  "valuesRaised",
];

/** The cells of a place without a ball. */
const NO_BALL_CELLS: readonly number[] = [-1, 0, 0, 0, 0, 0];
/** The `role` columns hold a place in this list, counted from 1. */
const ROLES: readonly BallRole[] = ["plunger", "inPlay", "held"];
/** The `phase` column holds a place in this list, counted from 0. */
const PHASES: readonly MultiballPhase[] = ["none", "locked", "running"];

export interface FirstLightGame {
  readonly seed: number;
  readonly rows: number[][];
  readonly counts: FirstLightCounts;
}

export interface FirstLightGameOptions {
  /** Default: `V11_FULL_TABLE_SPEC`, the frozen table of the set. */
  readonly table?: TableSpec;
  /** Off only in a control. */
  readonly finaleRules?: boolean;
  /**
   * Called after each step with what has happened so far. For the search for a seed, which gives
   * a game up by throwing, and for tests. It must not touch the game.
   */
  readonly onStep?: (step: number, counts: FirstLightCounts, game: ComposedGame) => void;
}

/**
 * The seed of the game: 23,477 steps to its end. The shortest known game with all of D-37 is that of
 * seed 379, with 22,218 steps, but the left orbit pays no jackpot in it. This one is 6% longer and
 * has all four main shots. Ten minutes with the seeds 401 to 1707 found none with all of it. That
 * search gave a game up after 22,500 steps, or without Dawnwarden by step 16,000. See the notes at
 * the top for how long the seed holds.
 */
export const V11_FIRST_LIGHT_SEED = 370;

/** The game may be this long (fixed steps). Every other replay has the limit of `drive()`. */
export const FIRST_LIGHT_STEP_CAP = 30_000;

/** What a caught ball is shot at. */
type Shot = "saucer" | "bumper" | "spinner" | "orbit" | "target";
/** Steps from the drop of the left bat to the flip, for a ball that lay still on it. */
const FLIP_STEPS: Readonly<Record<Shot, number>> = {
  saucer: 73,
  bumper: 46,
  spinner: 82,
  orbit: 82,
  target: 48,
};
/** The same for a ball that would not lie still. */
const FLIP_STEPS_UNSTEADY = 40;
/** Standard deviation of the hand's timing (steps). */
const NOISE_STEPS = 4;
/** Steps from the eject to the raise of the bat that catches the ball. */
const CATCH_STEPS = 8;
/** A ball slower than this (m/s) for more than this many steps lies still. */
const STILL_SPEED = 0.05;
const STILL_STEPS = 40;
/** The hand waits this long for it (steps). */
const PATIENCE_STEPS = 480;
/** A bat stays up this long after an aimed flip (steps). */
const AIMED_UP_STEPS = 24;
/** A flip without aim comes 0 to 5 steps late, and the bat stays up for 18 to 27. */
const DELAY_STEPS = 6;
const UP_STEPS = 18;
const UP_STEPS_RANGE = 10;
/** Steps the plunger is held: 52 to 90. */
const PLUNGE_STEPS = 52;
const PLUNGE_STEPS_RANGE = 39;
/** Rows after the end of the game. */
const STEPS_AFTER_GAME = 30;

/** What the hand is doing with one bat key. */
interface BatHand {
  readonly code: string;
  readonly bat: FlipperState;
  /** How far along the bat (m) a ball may roll before the hand flips. */
  aim: number;
  down: boolean;
  /** The step of the next press or release, or -1. */
  pressAt: number;
  releaseAt: number;
}

function key(code: string): KeyEventLike {
  return { code, repeat: false, preventDefault: () => {} };
}

/** Which main shot each element of `table` is. */
function mainShotsOf(table: TableSpec): ReadonlyMap<number, MainShotPart> {
  const shots = new Map<number, MainShotPart>();
  for (const el of table) {
    if (el.kind === "target") shots.set(el.id, "targetJackpots");
    else if (el.kind === "saucer") shots.set(el.id, "saucerJackpots");
    else if (el.kind === "orbit") {
      const left = (el.path[0]?.x ?? 0) < PLAYFIELD_CENTER_X;
      shots.set(el.id, left ? "leftOrbitJackpots" : "rightOrbitJackpots");
    }
  }
  return shots;
}

/**
 * Play the game of `seed` in render frames of `frameMs`, from the start key to `STEPS_AFTER_GAME`
 * steps after its end. The rows have the columns `V11_FIRST_LIGHT_COLUMNS`.
 *
 * Throws when the session's balls are not the balls on the table after a step, or when the game
 * does not end within `FIRST_LIGHT_STEP_CAP`. Whether every part happened is for the caller to
 * ask: see `requireEveryPart`.
 */
export function playFirstLightGame(
  frameMs: number,
  seed: number = V11_FIRST_LIGHT_SEED,
  { table = V11_FULL_TABLE_SPEC, finaleRules = true, onStep }: FirstLightGameOptions = {},
): FirstLightGame {
  const rng = mulberry32(seed);
  const noise = (): number =>
    Math.round(NOISE_STEPS * Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng()));
  const world = new PlanckWorld({ table });
  const mainShots = mainShotsOf(table);
  const batKeys = new FlipperInput();
  const plungerKey = new PlungerInput();
  const gameKeys = new GameInput();
  const game = composeGame(world, {
    isHeld: (side) => batKeys.isHeld(side),
    missionRules: true,
    lockRules: true,
    finaleRules,
  });
  const { plunger, session, targets, missions, multiball } = game;
  const { firstLight } = multiball;

  /** Ball `id` while the balls count: not before the game, in the tally or after a tilt. */
  function liveBall(id: BallId): BallState | undefined {
    return session.isLive() ? world.getBalls().find((b) => b.id === id) : undefined;
  }

  function batHand(code: string, id: number): BatHand {
    const bat = world.getFlippers().find((f) => f.id === id);
    if (!bat) throw new Error(`first-light-game: no bat ${id}`);
    return { code, bat, aim: 0.2 + 0.25 * rng(), down: false, pressAt: -1, releaseAt: -1 };
  }
  const left = batHand("KeyZ", game.leftFlipperId);
  const right = batHand("Slash", game.rightFlipperId);
  function press(hand: BatHand): void {
    if (hand.down) return;
    hand.down = true;
    batKeys.handleKeyDown(key(hand.code));
  }
  function release(hand: BatHand): void {
    if (!hand.down) return;
    hand.down = false;
    batKeys.handleKeyUp(key(hand.code));
  }

  /** Whether any ball in play is on the bat, or about to be. */
  function wantsAnyFlip(hand: BatHand): boolean {
    return (
      session.isLive() &&
      world
        .getBalls()
        .some((b) => session.getBallRole(b.id) === "inPlay" && wantsFlip(b, hand.bat, hand.aim))
    );
  }

  /** A flip without aim. */
  function useBat(hand: BatHand, step: number): void {
    if (step === hand.releaseAt) {
      release(hand);
      hand.releaseAt = -1;
      hand.aim = 0.1 + 0.35 * rng();
    }
    if (hand.releaseAt >= 0) return;
    if (hand.pressAt < 0 && wantsAnyFlip(hand)) {
      hand.pressAt = step + Math.floor(DELAY_STEPS * rng());
    }
    if (step !== hand.pressAt) return;
    press(hand);
    hand.pressAt = -1;
    hand.releaseAt = step + UP_STEPS + Math.floor(UP_STEPS_RANGE * rng());
  }

  /** What blinks: a lit lock or jackpot first, then the goal of the mission, or the saucer. */
  function shot(): Shot {
    if (multiball.isLockLit() || multiball.isJackpotLit()) return "saucer";
    if (multiball.isRunning()) return "orbit";
    return (MISSIONS[missions.getMission()]?.counts as Shot | undefined) ?? "saucer";
  }

  /** The aimed shot: raise the left bat, wait for the ball to lie still, drop the bat, flip. */
  let trap: "none" | "raise" | "wait" | "flip" = "none";
  let trapAt = 0;
  let still = 0;
  let held: BallId = NO_BALL;
  /** The ball that the saucer sent off last. */
  let caught: BallId = NO_BALL;
  function useTrap(step: number): void {
    const before = held;
    held = targets.getHeldBallId();
    if (before !== NO_BALL && held !== before && liveBall(before)) {
      caught = before;
      trap = "raise";
      trapAt = step + CATCH_STEPS + Math.max(0, noise());
    }
    if (trap === "none") return;
    const ball = liveBall(caught);
    if (!ball) {
      release(left);
      trap = "none";
    } else if (trap === "raise") {
      if (step < trapAt) return;
      press(left);
      left.pressAt = -1;
      left.releaseAt = -1;
      trap = "wait";
      trapAt = step;
      still = 0;
    } else if (trap === "wait") {
      still = Math.hypot(ball.vx, ball.vy) < STILL_SPEED ? still + 1 : 0;
      const lies = still > STILL_STEPS;
      if (!lies && step <= trapAt + PATIENCE_STEPS) return;
      release(left);
      const steps = lies ? FLIP_STEPS[shot()] : FLIP_STEPS_UNSTEADY;
      trapAt = step + Math.max(1, steps + noise());
      trap = "flip";
    } else if (step >= trapAt) {
      press(left);
      left.releaseAt = step + AIMED_UP_STEPS;
      trap = "none";
    }
  }

  let plungeUntil = -1;
  /** The second ball of First Light that the key lets go on this step, or `NO_BALL`. */
  let letGo: BallId = NO_BALL;
  function usePlunger(step: number): void {
    letGo = NO_BALL;
    const ball = liveBall(session.getHandBallId());
    const ready = ball !== undefined && isRestingInZone(ball, PLUNGER_ZONE);
    if (step === plungeUntil) {
      plungerKey.handleKeyUp(key("Space"));
      plungeUntil = -1;
      if (ready && firstLight.isOn() && !firstLight.isRunning()) letGo = ball.id;
    } else if (plungeUntil < 0 && ready && plunger.getPhase() === "idle") {
      plungerKey.handleKeyDown(key("Space"));
      plungeUntil = step + PLUNGE_STEPS + Math.floor(PLUNGE_STEPS_RANGE * rng());
    }
  }

  const counts: Record<Counted, number> = {
    topRanks: 0,
    handLaunches: 0,
    firstLights: 0,
    leftOrbitJackpots: 0,
    rightOrbitJackpots: 0,
    targetJackpots: 0,
    saucerJackpots: 0,
    mainShots: 0,
    doubleJackpots: 0,
    savedStarts: 0,
    endsOnTime: 0,
    missionsAfter: 0,
    raisedCompletions: 0,
    gamesOver: 0,
    litLocks: 0,
  };

  /** Balls that were in play. One that the save brings back is new, and never was. */
  const played = new Set<BallId>();
  let selfStarts = 0;
  function countSavedStart(): void {
    if (plunger.getSelfLaunchCount() === selfStarts) return;
    selfStarts = plunger.getSelfLaunchCount();
    if (firstLight.isOn() && !played.has(session.getSelfStartBallId())) counts.savedStarts++;
  }

  let paid = 0;
  function countJackpots(): void {
    const paidNow = firstLight.getJackpotCount() - paid;
    paid += paidNow;
    if (paidNow > 1) counts.doubleJackpots++;
    for (let back = 0; back < paidNow; back++) {
      const id = multiball.getJackpotShot(back);
      const part = mainShots.get(id);
      if (!part) throw new Error(`first-light-game seed ${seed}: element ${id} paid a jackpot`);
      counts[part]++;
    }
    counts.mainShots = MAIN_SHOT_PARTS.filter((part) => counts[part] > 0).length;
  }

  let wasState = session.getState();
  let started = 0;
  let completed = 0;
  function count(balls: readonly BallState[]): void {
    for (const { id } of balls) if (session.getBallRole(id) === "inPlay") played.add(id);
    if (missions.getRank() === MAX_RANK) counts.topRanks = 1;
    if (balls.some((b) => b.id === letGo && b.vy < 0)) counts.handLaunches++;
    if (firstLight.getStartCount() > counts.firstLights && multiball.isLockLit()) counts.litLocks++;
    counts.firstLights = firstLight.getStartCount();
    countJackpots();
    counts.endsOnTime = firstLight.getEndCount();
    if (counts.endsOnTime > 0) {
      counts.missionsAfter += missions.getStartCount() - started;
      counts.raisedCompletions += missions.getCompletionCount() - completed;
    }
    started = missions.getStartCount();
    completed = missions.getCompletionCount();
    const state = session.getState();
    if (state !== wasState && state === "game-over") counts.gamesOver++;
    wasState = state;
  }

  function checkLedger(step: number, balls: readonly BallState[]): void {
    const state = session.getState();
    const inCup = targets.getHeldBallId();
    const owed = session.getOwedBalls();
    const all = balls.length + owed;
    const known = balls.every((b) => {
      const role = session.getBallRole(b.id);
      return role !== null && (role === "held") === (b.id === inCup);
    });
    const over = state === "bonus" || state === "game-over";
    const right = over ? all === 0 : all === 1 || all === 2;
    if (known && right && session.getBallCount() === balls.length) return;
    throw new Error(
      `first-light-game seed ${seed}, step ${step}: ${balls.length} balls on the table, ` +
        `${session.getBallCount()} in the session, ${owed} owed, state ${state}, held ${inCup}`,
    );
  }

  function ballCells(ball: BallState | undefined): readonly number[] {
    if (!ball) return NO_BALL_CELLS;
    const role = session.getBallRole(ball.id);
    return [ball.id, ball.x, ball.y, ball.vx, ball.vy, role ? ROLES.indexOf(role) + 1 : 0];
  }

  const rows: number[][] = [];
  let stepsLeft = STEPS_AFTER_GAME;
  drive(
    world,
    frameMs,
    (step) => {
      if (step === 0) gameKeys.handleKeyDown(key("Enter"));
      if (step === 1) gameKeys.handleKeyUp(key("Enter"));
      useTrap(step);
      if (trap === "none") useBat(left, step);
      useBat(right, step);
      usePlunger(step);
      const batEdges = batKeys.drainEdges();
      const plungerEdges = plungerKey.drainEdges();
      game.beforeStep(batEdges, plungerEdges, plungerKey.isHeld(), gameKeys.drainEdges());
      countSavedStart();
    },
    (step) => {
      game.afterStep();
      // The world keeps no order that is fixed for good, so the ids decide.
      const balls = [...world.getBalls()].sort((a, b) => a.id - b.id);
      checkLedger(step, balls);
      count(balls);
      rows.push([
        step,
        stateIndex(session.getState()),
        session.getBall(),
        session.getScore(),
        balls.length,
        ...ballCells(balls[0]),
        ...ballCells(balls[1]),
        PHASES.indexOf(multiball.getPhase()),
        multiball.getLockProgress(),
        multiball.isLockLit() ? 1 : 0,
        multiball.isJackpotLit() ? 1 : 0,
        multiball.getJackpotNumber(),
        multiball.getLastChanceLeft(),
        session.getOwedBalls(),
        missions.getMission(),
        missions.getProgress(),
        missions.getStepsLeft(),
        missions.getRank(),
        firstLight.isLit() ? 1 : 0,
        firstLight.getStepsLeft(),
        firstLight.getJackpots(),
        firstLight.getTotal(),
        missions.getDoneCount(),
        firstLight.didRaise() ? 1 : 0,
      ]);
      onStep?.(step, counts, game);
      return session.getState() !== "game-over" || stepsLeft-- > 0;
    },
    FIRST_LIGHT_STEP_CAP,
  );
  return { seed, rows, counts };
}

/**
 * The parts that did not happen: each has to at least once, and `mainShots` has to reach
 * `LEAST_MAIN_SHOTS`. It comes with how many of the four there were.
 */
export function missingParts(counts: FirstLightCounts): string[] {
  return V11_FIRST_LIGHT_PARTS.flatMap((part) => {
    if (part !== "mainShots") return counts[part] > 0 ? [] : [part];
    const shots = counts.mainShots;
    if (shots >= LEAST_MAIN_SHOTS) return [];
    return [`mainShots (${shots} of ${MAIN_SHOT_PARTS.length}, not ${LEAST_MAIN_SHOTS})`];
  });
}

/** Throw, and name what is missing, unless every part happened. */
export function requireEveryPart({ seed, counts }: Pick<FirstLightGame, "seed" | "counts">): void {
  const missing = missingParts(counts);
  if (missing.length === 0) return;
  throw new Error(
    `first-light-game seed ${seed}: no ${missing.join(", ")}, so the game proves nothing`,
  );
}
