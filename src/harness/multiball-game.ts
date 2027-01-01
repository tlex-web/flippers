/**
 * THE GAME WITH TWO BALLS (11-18, 11 D-35, MBALL-05): one whole game with every rule of Phase 11,
 * played by a seeded hand, in which a ball is locked, two balls hit each other and a jackpot is
 * collected.
 *
 * The recordings up to `v1.1-missions` play with one ball, so they say nothing about a second one.
 * This game counts what happens (`V11_MULTIBALL_PARTS`), and `requireEveryPart()` throws and names
 * what is missing. After every step the balls of the session have to be the balls on the table.
 *
 * The hand uses the keys of a player: Enter, the two bats and the plunger. It decides at the top of
 * a fixed step from the state alone and draws from the seed, so the render rate cannot change what
 * it does. A bat flips for any ball in play that the drain bot would flip at (`wantsFlip`), with a
 * timing error of its own. The plunger is for `getHandBallId()` alone: balls that start by
 * themselves are left alone. It does not aim: the seed was chosen by what happens in it.
 *
 * It is the game of the recording set `v1.1-multiball`. Its hand, seed, parts and columns are
 * its own, and `full-table-game.ts` has those of the older sets. The set is closed since 11-21, so
 * never change anything here: a new part, column or habit of the hand needs a game of its own.
 * The one exception is the line `finaleRules: false` (12-04, 12 D-31). It names a switch that did
 * not exist when the game was recorded, and `replay-multiball.test.ts` proves that nothing else
 * has changed.
 * `.planning/milestones/v1.1-phases/11-lock-multiball-jackpot/search-multiball-seed.mjs` found the seed.
 *
 * THE SEED HOLDS FOR NODE. Chrome plays another game from the same seed, and repeats it exactly
 * too (11-16-SUMMARY.md). The recordings are made and compared in Node. Why is at
 * `RECORDING_SETS` in replay-record.ts.
 */

import { isRestingInZone } from "../control/plunger-controller";
import type { BallRole } from "../game/ball-ledger";
import type { MultiballPhase } from "../game/multiball";
import { FlipperInput, type KeyEventLike } from "../input/flipper-input";
import { GameInput } from "../input/game-input";
import { PlungerInput } from "../input/plunger-input";
import { BALL_RADIUS_M, ballMass } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, BallState, FlipperState } from "../physics/types";
import { PLUNGER_ZONE, V11_FULL_TABLE_SPEC, type TableSpec } from "../table/spec";
import { composeGame, type ComposedGame } from "./compose-game";
import { wantsFlip } from "./drain-bot";
import { mulberry32 } from "./prng";
import { drive, stateIndex } from "./replay-drive";

/** What has to happen in the game, about in the order in which it can. */
export const V11_MULTIBALL_PARTS = [
  /** 1 once the first lock was lit, which only fallen targets do (11 D-01). */
  "firstLocksLit",
  /** Balls that stayed in the cup. */
  "locks",
  /** Second balls that the launch key sent off while the first one was locked. */
  "handLaunches",
  /** Starts of Double Dawn. */
  "multiballs",
  /** Full plunges, without the key, of a ball that the save had brought back. */
  "savedStarts",
  /** Hits of two balls in play. */
  "ballHits",
  /** Hits on the ball in the cup by the other one. */
  "heldHits",
  "jackpots",
  /** Jackpots that raised the rank: the first one of the game. */
  "jackpotPromotions",
  /** Orbits that lit the jackpot again. */
  "relits",
  /** Jackpots after the first one of the same Double Dawn, which pay more. */
  "laterJackpots",
  /** Double Dawns that ended with one ball left, which played on. */
  "endsWithOneBall",
  /** Double Dawns that started while a mission ran, whose clock stands meanwhile (11 D-25). */
  "frozenMissions",
  /** Balls of the game that were lost after a Double Dawn had ended in the same turn. */
  "ballsLostAfter",
  "gamesOver",
] as const;

export type MultiballPart = (typeof V11_MULTIBALL_PARTS)[number];
export type MultiballCounts = Readonly<Record<MultiballPart, number>>;

/** The columns of one ball. The one with the lower id comes first. */
const ballColumns = (place: 0 | 1): string[] =>
  ["id", "x", "y", "vx", "vy", "role"].map((what) => `${what}${place}`);

/** One row per fixed step, as it is after `afterStep()`. */
export const V11_MULTIBALL_COLUMNS: readonly string[] = [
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
  // Jackpots of the Double Dawn that runs, or of the last one.
  "jackpotNumber",
  "lastChanceLeft",
  "owedBalls",
  "mission",
  "missionHits",
  "missionStepsLeft",
  "rank",
];

/** The cells of a place without a ball. */
const NO_BALL_CELLS: readonly number[] = [-1, 0, 0, 0, 0, 0];
/** The `role` columns hold a place in this list, counted from 1. */
const ROLES: readonly BallRole[] = ["plunger", "inPlay", "held"];
/** The `phase` column holds a place in this list, counted from 0. */
const PHASES: readonly MultiballPhase[] = ["none", "locked", "running"];

export interface MultiballGame {
  readonly seed: number;
  readonly rows: number[][];
  readonly counts: MultiballCounts;
}

export interface MultiballGameOptions {
  /** Default: `V11_FULL_TABLE_SPEC`, the frozen table of the set. */
  readonly table?: TableSpec;
  /** Off only in a control. */
  readonly lockRules?: boolean;
  /**
   * Called after each step with what has happened so far. For the search for a seed, which gives
   * a game up by throwing, and for tests. It must not touch the game.
   */
  readonly onStep?: (step: number, counts: MultiballCounts, game: ComposedGame) => void;
}

/**
 * The seed of the game: 12,706 steps. Of the seeds 1 to 2000, 21 have every part (11-18). Seed 3
 * has the shortest of these games, with 12,288 steps. This one was taken because more happens in
 * it: the save brings four balls back, one of them has to wait for a free launch lane, and four
 * jackpots are paid. See the notes at the top for how long it holds.
 */
export const V11_MULTIBALL_SEED = 1710;

/** Steps from the decision to flip to the press: 0 to 5, the hand's timing error. */
const DELAY_STEPS = 6;
/** Steps a bat stays up: 18 to 27, as the drain bot's. */
const UP_STEPS = 18;
const UP_STEPS_RANGE = 10;
/** Steps the plunger is held: 52 to 90. 52 is 8.9 m/s, enough for the field; 80 is full power. */
const PLUNGE_STEPS = 52;
const PLUNGE_STEPS_RANGE = 39;
/** Rows after the end of the game. */
const STEPS_AFTER_GAME = 30;
/** A contact of two balls counts as a hit when it changes their speed by this much (m/s). */
const HIT_MIN_SPEED = 1;

/** What the hand is doing with one bat key. */
interface BatHand {
  readonly code: string;
  readonly bat: FlipperState;
  /** How far along the bat (m) a ball may roll before the hand flips. */
  aim: number;
  /** The step of the next press or release, or -1. */
  pressAt: number;
  releaseAt: number;
}

function key(code: string): KeyEventLike {
  return { code, repeat: false, preventDefault: () => {} };
}

/**
 * Play the game of `seed` in render frames of `frameMs`, from the start key to `STEPS_AFTER_GAME`
 * steps after its end. The rows have the columns `V11_MULTIBALL_COLUMNS`.
 *
 * Throws when the session's balls are not the balls on the table after a step, or when the game
 * does not end within the limit of `drive()`. Whether every part happened is for the caller to
 * ask: see `requireEveryPart`.
 */
export function playMultiballGame(
  frameMs: number,
  seed: number = V11_MULTIBALL_SEED,
  { table = V11_FULL_TABLE_SPEC, lockRules = true, onStep }: MultiballGameOptions = {},
): MultiballGame {
  const rng = mulberry32(seed);
  const world = new PlanckWorld({ table });
  const batKeys = new FlipperInput();
  const plungerKey = new PlungerInput();
  const gameKeys = new GameInput();
  const game = composeGame(world, {
    isHeld: (side) => batKeys.isHeld(side),
    missionRules: true,
    lockRules,
    finaleRules: false,
  });
  const { plunger, session, targets, missions, multiball } = game;

  const counts: Record<MultiballPart, number> = {
    firstLocksLit: 0,
    locks: 0,
    handLaunches: 0,
    multiballs: 0,
    savedStarts: 0,
    ballHits: 0,
    heldHits: 0,
    jackpots: 0,
    jackpotPromotions: 0,
    relits: 0,
    laterJackpots: 0,
    endsWithOneBall: 0,
    frozenMissions: 0,
    ballsLostAfter: 0,
    gamesOver: 0,
  };

  function batHand(code: string, id: number): BatHand {
    const bat = world.getFlippers().find((f) => f.id === id);
    if (!bat) throw new Error(`multiball-game: no bat ${id}`);
    return { code, bat, aim: 0.2 + 0.25 * rng(), pressAt: -1, releaseAt: -1 };
  }
  const left = batHand("KeyZ", game.leftFlipperId);
  const right = batHand("Slash", game.rightFlipperId);

  /** Whether any ball in play is on the bat, or about to be. */
  function wantsAnyFlip(hand: BatHand): boolean {
    return (
      session.isLive() &&
      world
        .getBalls()
        .some((b) => session.getBallRole(b.id) === "inPlay" && wantsFlip(b, hand.bat, hand.aim))
    );
  }

  function useBat(hand: BatHand, step: number): void {
    if (step === hand.releaseAt) {
      batKeys.handleKeyUp(key(hand.code));
      hand.releaseAt = -1;
      hand.aim = 0.1 + 0.35 * rng();
    }
    if (hand.releaseAt >= 0) return;
    if (hand.pressAt < 0 && wantsAnyFlip(hand)) {
      hand.pressAt = step + Math.floor(DELAY_STEPS * rng());
    }
    if (step !== hand.pressAt) return;
    batKeys.handleKeyDown(key(hand.code));
    hand.pressAt = -1;
    hand.releaseAt = step + UP_STEPS + Math.floor(UP_STEPS_RANGE * rng());
  }

  let plungeUntil = -1;
  /** The locked phase's ball that the key lets go on this step, or -1. */
  let letGo: BallId = -1;
  function usePlunger(step: number): void {
    letGo = -1;
    const id = session.getHandBallId();
    const ball = session.isLive() ? world.getBalls().find((b) => b.id === id) : undefined;
    const ready = ball !== undefined && isRestingInZone(ball, PLUNGER_ZONE);
    if (step === plungeUntil) {
      plungerKey.handleKeyUp(key("Space"));
      plungeUntil = -1;
      if (ready && multiball.getPhase() === "locked") letGo = id;
    } else if (plungeUntil < 0 && ready && plunger.getPhase() === "idle") {
      plungerKey.handleKeyDown(key("Space"));
      plungeUntil = step + PLUNGE_STEPS + Math.floor(PLUNGE_STEPS_RANGE * rng());
    }
  }

  /** The step that is being played, and the last one with a hit of two balls. */
  let now = 0;
  let lastHit = -2;
  game.router.register((e) => {
    if (e.elementKind !== "ball") return;
    if (!(e.normalImpulse >= HIT_MIN_SPEED * ballMass(BALL_RADIUS_M))) return;
    const roles = [session.getBallRole(e.ballId), session.getBallRole(e.elementId)];
    // Two on top of each other in the launch lane are no hit of the game.
    if (roles.includes("plunger")) return;
    if (now > lastHit + 1) counts[roles.includes("held") ? "heldHits" : "ballHits"]++;
    lastHit = now;
  });

  /** Balls that were in play. One that the save brings back is new, and never was. */
  const played = new Set<BallId>();
  let selfStarts = 0;
  function countStarts(): void {
    if (plunger.getSelfLaunchCount() === selfStarts) return;
    selfStarts = plunger.getSelfLaunchCount();
    if (!played.has(session.getSelfStartBallId())) counts.savedStarts++;
  }

  let wasState = session.getState();
  let endedInTurn = false;
  function count(balls: readonly BallState[]): void {
    for (const { id } of balls) if (session.getBallRole(id) === "inPlay") played.add(id);
    if (balls.some((b) => b.id === letGo && b.vy < 0)) counts.handLaunches++;
    // The mark of the first lock goes with its catch, so it still stands on the step of the light.
    if (multiball.isFirstLock() && multiball.isLockLit()) counts.firstLocksLit = 1;
    counts.locks = multiball.getLockCount();
    if (multiball.getStartCount() > counts.multiballs && missions.getMission() >= 0) {
      counts.frozenMissions++;
    }
    counts.multiballs = multiball.getStartCount();
    if (multiball.getJackpotCount() > counts.jackpots) {
      if (multiball.didJackpotPromote()) counts.jackpotPromotions++;
      if (multiball.getJackpotNumber() > 1) counts.laterJackpots++;
    }
    counts.jackpots = multiball.getJackpotCount();
    counts.relits = multiball.getRelitCount();
    if (multiball.getEndCount() > counts.endsWithOneBall) endedInTurn = true;
    counts.endsWithOneBall = multiball.getEndCount();
    const state = session.getState();
    if (state !== wasState) {
      if (state === "bonus") {
        if (endedInTurn) counts.ballsLostAfter++;
        endedInTurn = false;
      }
      if (state === "game-over") counts.gamesOver++;
    }
    wasState = state;
  }

  function checkLedger(step: number, balls: readonly BallState[]): void {
    const state = session.getState();
    const held = targets.getHeldBallId();
    const owed = session.getOwedBalls();
    const all = balls.length + owed;
    const known = balls.every((b) => {
      const role = session.getBallRole(b.id);
      return role !== null && (role === "held") === (b.id === held);
    });
    const over = state === "bonus" || state === "game-over";
    const right = over ? all === 0 : all === 1 || all === 2;
    if (known && right && session.getBallCount() === balls.length) return;
    throw new Error(
      `multiball-game seed ${seed}, step ${step}: ${balls.length} balls on the table, ` +
        `${session.getBallCount()} in the session, ${owed} owed, state ${state}, held ${held}`,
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
      now = step;
      if (step === 0) gameKeys.handleKeyDown(key("Enter"));
      if (step === 1) gameKeys.handleKeyUp(key("Enter"));
      useBat(left, step);
      useBat(right, step);
      usePlunger(step);
      const batEdges = batKeys.drainEdges();
      const plungerEdges = plungerKey.drainEdges();
      game.beforeStep(batEdges, plungerEdges, plungerKey.isHeld(), gameKeys.drainEdges());
      countStarts();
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
      ]);
      onStep?.(step, counts, game);
      return session.getState() !== "game-over" || stepsLeft-- > 0;
    },
  );
  return { seed, rows, counts };
}

/** Throw, and name what is missing, unless each part happened at least once. */
export function requireEveryPart({ seed, counts }: Pick<MultiballGame, "seed" | "counts">): void {
  const missing = V11_MULTIBALL_PARTS.filter((part) => !(counts[part] > 0));
  if (missing.length === 0) return;
  throw new Error(
    `multiball-game seed ${seed}: no ${missing.join(", ")}, so the game proves nothing`,
  );
}
