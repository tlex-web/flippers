/**
 * THE FULL TABLE (09-22, D-28): one whole game on the shipped table with every rule, played
 * by a seeded hand, in which every part of Phases 9 and 10 has to happen.
 *
 * The replays of v1.1 play the approved table, so they say nothing about the new parts
 * (09-RESEARCH, Pitfall 4). This game counts what happens (`FULL_TABLE_PARTS`: the
 * twelve parts of Phase 9 and six of the missions, ranks and the multiplied bonus), and
 * `requireEveryPart` throws when one of them never happened.
 *
 * The hand uses the keys of a player: Enter, the two bats, the plunger and the nudge. It
 * decides at the top of a fixed step from the state alone and draws from the seed, so the
 * render rate cannot change what it does. It flips when the drain bot would (`wantsFlip`),
 * with a timing error of its own. It does not aim: a seed is chosen by what happens in it.
 *
 * One thing is scripted. On the third catch the hand nudges four times while the ball lies
 * in the cup, which tilts the table before the eject (D-19).
 *
 * The game is played for three purposes. `full-table-game.test.ts` plays it on the table that
 * ships, with `FULL_TABLE_SEED` and `FULL_TABLE_PARTS`, and both may change with that table.
 * `recordings/v1.1-targets/full-table.txt` is closed and has `V11_TARGETS_SEED` and
 * `V11_TARGETS_PARTS` of its own, which never change (09-REVIEW WR-01).
 *
 * The third list, `V11_MISSIONS_PARTS`, is for the set `v1.1-missions` (10 D-36): the game that
 * was recorded after the user had approved the missions. It has a seed of its own too.
 *
 * The rest of this file is shared: the fixed columns, the numbers of the hand and its draws
 * decide those recordings too.
 */

import { isRestingInZone } from "../control/plunger-controller";
import type { Missions } from "../game/missions";
import { MISSION_START_HOLD_STEPS, NUDGE_COOLDOWN_STEPS } from "../game/tuning";
import { FlipperInput, type KeyEventLike } from "../input/flipper-input";
import { GameInput } from "../input/game-input";
import { PlungerInput } from "../input/plunger-input";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, BallState, FlipperState } from "../physics/types";
import { PLAYFIELD_CENTER_X, PLUNGER_ZONE, TABLE_SPEC, type TableSpec } from "../table/spec";
import { composeGame } from "./compose-game";
import { wantsFlip } from "./drain-bot";
import { mulberry32 } from "./prng";
import { drive, stateIndex } from "./replay-drive";

/**
 * The twelve parts of `recordings/v1.1-targets/full-table.txt`, in the order of its columns.
 * That recording is closed: never add, remove or move one. A new part goes into
 * `FULL_TABLE_PARTS`.
 */
export const V11_TARGETS_PARTS = [
  /** Drop targets that fell. */
  "drops",
  /** Times the whole bank was down. */
  "clears",
  /** Times the bank rose again by its own timer after a clear, not for a new ball. */
  "raises",
  "sweeps",
  /** Paid turns of the spinner, without and with its light. */
  "turnsUnlit",
  "turnsLit",
  "orbitsLeft",
  "orbitsRight",
  "catches",
  "ejects",
  /** Balls the ball save brought back, by the post or to the plunger. */
  "saves",
  /** Tilts while a ball lay in the cup. */
  "tiltsWithHeldBall",
] as const;

/**
 * The parts of `recordings/v1.1-missions/mission-game.txt`, in the order of its columns (10
 * D-36). Written out, and not taken from `FULL_TABLE_PARTS`, which may grow. That set
 * is closed: never add, remove or move one.
 */
export const V11_MISSIONS_PARTS = [
  "drops",
  "clears",
  "raises",
  "sweeps",
  "turnsUnlit",
  "turnsLit",
  "orbitsLeft",
  "orbitsRight",
  "catches",
  "ejects",
  "saves",
  "tiltsWithHeldBall",
  "missionsStarted",
  "missionsCompleted",
  "missionsFailed",
  "rankUps",
  "multipliedTallies",
  "longHolds",
] as const;

/**
 * What has to happen in the game on the table that ships, in the order of the columns and the
 * activity line: the twelve parts of Phase 9 and those of the missions behind them (10-10). A
 * later phase adds its own at the end; no recording reads this list.
 *
 * A mission whose time runs out is no part: no game of the seeds 1 to 2000 had one beside all
 * the others. `missions.test.ts` and `missions.table.test.ts` cover it.
 */
export const FULL_TABLE_PARTS = [
  ...V11_TARGETS_PARTS,
  /** Missions that a catch in the saucer started. */
  "missionsStarted",
  /** Missions whose goal was reached, repeats included. */
  "missionsCompleted",
  /** Missions that ended without it, by time, a lost ball, a tilt or a catch in the grace. */
  "missionsFailed",
  /** Promotions: the first completion of a mission in the game. */
  "rankUps",
  /** Tallies of a lost ball that were multiplied by 2 or more. */
  "multipliedTallies",
  /** Catches that were held for `MISSION_START_HOLD_STEPS`, because they started a mission. */
  "longHolds",
] as const;

/**
 * What the missions show at the end of each step, as columns behind the parts. The counts among
 * the parts say only how many missions there were. A clock that runs in the saucer, or a queue in
 * another order, need not change one of them (10-REVIEW-ROUND1, R1-WR-01).
 *
 * `recordings/v1.1-missions/mission-game.txt` has these columns. It is closed: never add,
 * remove or move one. No other recording has them.
 */
const MISSION_STATE: Readonly<Record<string, (missions: Missions) => number>> = {
  /** Number of the running mission, or -1. */
  mission: (missions) => missions.getMission(),
  missionHits: (missions) => missions.getProgress(),
  missionStepsLeft: (missions) => missions.getStepsLeft(),
  missionInGrace: (missions) => (missions.isInGrace() ? 1 : 0),
  rank: (missions) => missions.getRank(),
};
/** The names of these columns, in their order. */
export const MISSION_STATE_COLUMNS: readonly string[] = Object.keys(MISSION_STATE);

export type FullTablePart = (typeof FULL_TABLE_PARTS)[number];
export type FullTableCounts = Readonly<Record<FullTablePart, number>>;

/**
 * The columns before those of the parts. The closed recordings `full-table` and `mission-game`
 * have them too, so never add, remove or move one. What is new becomes a part in
 * `FULL_TABLE_PARTS`, which no closed recording reads.
 */
const FIXED_COLUMNS: readonly string[] = [
  "ballId",
  "x",
  "y",
  "vx",
  "vy",
  "angle",
  "leftAngle",
  "rightAngle",
  "score",
  "state",
  "ballNumber",
  "plateAngle",
  // Bit 0 is the target with the lowest id.
  "targetsUp",
  "holdLeft",
  // A sweep that grows from two to three targets does not raise the count of sweeps.
  "sweepValue",
  "sweepAge",
];

/** The columns of a game that counts `parts`: one row per fixed step, after `afterStep()`. */
export function fullTableColumns(parts: readonly FullTablePart[] = FULL_TABLE_PARTS): string[] {
  return [...FIXED_COLUMNS, ...parts];
}

export interface FullTableGame {
  readonly seed: number;
  readonly rows: number[][];
  readonly counts: FullTableCounts;
}

/**
 * The seed of the closed recording `recordings/v1.1-targets/full-table.txt`: 8,206 steps, the
 * shortest of the 8 games in which every part happened, among the seeds 1 to 1080 (09-22).
 * Never change it.
 */
export const V11_TARGETS_SEED = 287;

/**
 * The seed of the closed recording `recordings/v1.1-missions/mission-game.txt`, found with the
 * rules of 10-09. Never change it.
 */
export const V11_MISSIONS_SEED = 1402;

/**
 * The seed of the game on the table that ships: 7,761 steps, the shortest of the 18 games in
 * which every part happened, among the seeds 1 to 2000 (10-10). It holds for the table, the
 * ball, the rules and the parts of today. After a change to one of them another seed may be
 * needed. It is free to change, because no recording reads it.
 */
export const FULL_TABLE_SEED = 1402;

/** Steps from the decision to flip to the press: 0 to 5, the hand's timing error. */
const DELAY_STEPS = 6;
/** Steps a bat stays up: 18 to 27, as the drain bot's. */
const UP_STEPS = 18;
const UP_STEPS_RANGE = 10;
/** Steps the plunger is held: 52 to 90. 52 is 8.9 m/s, enough for the field; 80 is full power. */
const PLUNGE_STEPS = 52;
const PLUNGE_STEPS_RANGE = 39;
/** The catch on which the hand tilts the table, and how: the fourth nudge in a row tilts. */
const TILT_ON_CATCH = 3;
const TILT_NUDGES = 4;
/** Rows after the end of the game, so that the bank is seen standing in the attract mode. */
const STEPS_AFTER_GAME = 30;

/** What the hand is doing with one bat key. */
interface BatHand {
  readonly code: string;
  readonly bat: FlipperState;
  /** How far along the bat (m) the ball may roll before the hand flips. */
  aim: number;
  /** The step of the next press or release, or -1. */
  pressAt: number;
  releaseAt: number;
}

function key(code: string): KeyEventLike {
  return { code, repeat: false, preventDefault: () => {} };
}

/**
 * Play the game of `seed` in render frames of `frameMs`, from the start key to
 * `STEPS_AFTER_GAME` steps after its end.
 *
 * Throws when the session's balls are not the balls on the table after a step (09 D-20),
 * or when the game does not end. Whether every part happened is for the caller to ask:
 * see `requireEveryPart`. The rows have the columns `fullTableColumns(parts)`, and with
 * `missionState` those of `MISSION_STATE_COLUMNS` behind them.
 * The closed recording `full-table` plays with `missionRules` false (10 D-34).
 *
 * It is the game with one ball of the closed sets, so `lockRules` (11 D-33) and `finaleRules`
 * (12 D-31) are always false and no parameters.
 */
export function playFullTable(
  frameMs: number,
  seed: number,
  table: TableSpec = TABLE_SPEC,
  parts: readonly FullTablePart[] = FULL_TABLE_PARTS,
  missionRules = true,
  missionState = false,
): FullTableGame {
  const rng = mulberry32(seed);
  const world = new PlanckWorld({ table });
  const batKeys = new FlipperInput();
  const plungerKey = new PlungerInput();
  const gameKeys = new GameInput();

  const counts: Record<FullTablePart, number> = {
    drops: 0,
    clears: 0,
    raises: 0,
    sweeps: 0,
    turnsUnlit: 0,
    turnsLit: 0,
    orbitsLeft: 0,
    orbitsRight: 0,
    catches: 0,
    ejects: 0,
    saves: 0,
    tiltsWithHeldBall: 0,
    missionsStarted: 0,
    missionsCompleted: 0,
    missionsFailed: 0,
    rankUps: 0,
    multipliedTallies: 0,
    longHolds: 0,
  };
  const targetIds = idsOf("target");
  const leftOrbits = table.flatMap((el) =>
    el.kind === "orbit" && el.path.every((p) => "x" in p && p.x < PLAYFIELD_CENTER_X)
      ? [el.id]
      : [],
  );

  const game = composeGame(world, {
    isHeld: (side) => batKeys.isHeld(side),
    missionRules,
    lockRules: false,
    finaleRules: false,
    targetFeedback: {
      onSpin: (_id, _rate, lit) => {
        counts[lit ? "turnsLit" : "turnsUnlit"]++;
      },
      onOrbit: (id) => {
        counts[leftOrbits.includes(id) ? "orbitsLeft" : "orbitsRight"]++;
      },
    },
  });
  const { plunger, session, targets, missions, beforeStep, afterStep } = game;

  function idsOf(kind: string): readonly number[] {
    return table.filter((el) => el.kind === kind).map((el) => el.id);
  }
  function batHand(code: string, id: number): BatHand {
    const bat = world.getFlippers().find((f) => f.id === id);
    if (!bat) throw new Error(`full-table: no bat ${id}`);
    return { code, bat, aim: 0.2 + 0.25 * rng(), pressAt: -1, releaseAt: -1 };
  }
  const hands = [batHand("KeyZ", game.leftFlipperId), batHand("Slash", game.rightFlipperId)];
  let plungeUntil = -1;
  let firstNudge = -1;

  function useBat(hand: BatHand, step: number, ball: BallState | undefined): void {
    if (step === hand.releaseAt) {
      batKeys.handleKeyUp(key(hand.code));
      hand.releaseAt = -1;
      hand.aim = 0.1 + 0.35 * rng();
    }
    if (hand.releaseAt >= 0) return;
    if (hand.pressAt < 0 && ball && session.isLive() && wantsFlip(ball, hand.bat, hand.aim)) {
      hand.pressAt = step + Math.floor(DELAY_STEPS * rng());
    }
    if (step !== hand.pressAt) return;
    batKeys.handleKeyDown(key(hand.code));
    hand.pressAt = -1;
    hand.releaseAt = step + UP_STEPS + Math.floor(UP_STEPS_RANGE * rng());
  }

  function usePlunger(step: number, ball: BallState | undefined): void {
    if (step === plungeUntil) {
      plungerKey.handleKeyUp(key("Space"));
      plungeUntil = -1;
    } else if (
      plungeUntil < 0 &&
      ball &&
      session.isLive() &&
      plunger.getPhase() === "idle" &&
      isRestingInZone(ball, PLUNGER_ZONE)
    ) {
      plungerKey.handleKeyDown(key("Space"));
      plungeUntil = step + PLUNGE_STEPS + Math.floor(PLUNGE_STEPS_RANGE * rng());
    }
  }

  function useNudge(step: number): void {
    if (firstNudge < 0 && targets.isHolding() && targets.getCatchCount() === TILT_ON_CATCH) {
      firstNudge = step;
    }
    if (firstNudge < 0) return;
    const since = step - firstNudge;
    if (since >= TILT_NUDGES * NUDGE_COOLDOWN_STEPS) return;
    if (since % NUDGE_COOLDOWN_STEPS === 0) gameKeys.handleKeyDown(key("KeyX"));
    if (since % NUDGE_COOLDOWN_STEPS === 1) gameKeys.handleKeyUp(key("KeyX"));
  }

  let raisesSeen = targets.getRaiseCount();
  let clearedOnBall = -1;
  let wasTilted = false;
  let wasTally = false;
  function count(): void {
    if (targets.getClearCount() > counts.clears) clearedOnBall = session.getBall();
    if (targets.getRaiseCount() > raisesSeen) {
      // A serve raises the bank too, but it counts the ball up in the same step.
      if (clearedOnBall === session.getBall() && session.getState() !== "game-over") {
        counts.raises++;
      }
      clearedOnBall = -1;
      raisesSeen = targets.getRaiseCount();
    }
    counts.drops = targets.getDropCount();
    counts.clears = targets.getClearCount();
    counts.sweeps = targets.getSweepCount();
    // At the end of the step of a catch its whole hold is still left.
    if (targets.getCatchCount() > counts.catches) {
      if (targets.getHoldLeft() === MISSION_START_HOLD_STEPS) counts.longHolds++;
    }
    counts.catches = targets.getCatchCount();
    counts.ejects = targets.getEjectCount();
    counts.saves = session.getSaveCount();
    const tilted = session.getState() === "tilted";
    if (tilted && !wasTilted && targets.isHolding()) counts.tiltsWithHeldBall++;
    wasTilted = tilted;
    counts.missionsStarted = missions.getStartCount();
    counts.missionsCompleted = missions.getCompletionCount();
    counts.missionsFailed = missions.getFailCount();
    counts.rankUps = missions.getPromotionCount();
    const tally = session.getState() === "bonus";
    if (tally && !wasTally && session.getBonusTally().multiplier > 1) counts.multipliedTallies++;
    wasTally = tally;
  }

  function checkLedger(step: number, balls: readonly BallState[]): void {
    const state = session.getState();
    const expected = state === "bonus" || state === "game-over" ? 0 : 1;
    const held: BallId = targets.getHeldBallId();
    const known = balls.every((b) => {
      const role = session.getBallRole(b.id);
      return role !== null && (role === "held") === (b.id === held);
    });
    if (known && balls.length === expected && session.getBallCount() === expected) return;
    throw new Error(
      `full-table seed ${seed}, step ${step}: ${balls.length} balls on the table, ` +
        `${session.getBallCount()} in the session, state ${state}, held ${held}`,
    );
  }

  const [left, right] = hands as [BatHand, BatHand];
  const states = missionState ? Object.values(MISSION_STATE) : [];
  const rows: number[][] = [];
  let stepsLeft = STEPS_AFTER_GAME;
  drive(
    world,
    frameMs,
    (step) => {
      const ball = world.getBalls()[0];
      if (step === 0) gameKeys.handleKeyDown(key("Enter"));
      if (step === 1) gameKeys.handleKeyUp(key("Enter"));
      useBat(left, step, ball);
      useBat(right, step, ball);
      usePlunger(step, ball);
      useNudge(step);
      const batEdges = batKeys.drainEdges();
      const plungerEdges = plungerKey.drainEdges();
      beforeStep(batEdges, plungerEdges, plungerKey.isHeld(), gameKeys.drainEdges());
    },
    (step) => {
      afterStep();
      const balls = world.getBalls();
      checkLedger(step, balls);
      count();
      const ball = balls[0];
      rows.push([
        ball?.id ?? -1,
        ball?.x ?? NaN,
        ball?.y ?? NaN,
        ball?.vx ?? NaN,
        ball?.vy ?? NaN,
        ball?.angle ?? NaN,
        left.bat.angle,
        right.bat.angle,
        session.getScore(),
        stateIndex(session.getState()),
        session.getBall(),
        targets.getSpinnerAngle(),
        targetIds.reduce((bits, id, i) => bits + (targets.isTargetUp(id) ? 2 ** i : 0), 0),
        targets.getHoldLeft(),
        targets.getLastSweepValue(),
        targets.getSweepAge(),
        ...parts.map((part) => counts[part]),
        ...states.map((of) => of(missions)),
      ]);
      return session.getState() !== "game-over" || stepsLeft-- > 0;
    },
  );
  return { seed, rows, counts };
}

/** Throw, and name what is missing, unless each of `parts` happened at least once. */
export function requireEveryPart(
  { seed, counts }: FullTableGame,
  parts: readonly FullTablePart[] = FULL_TABLE_PARTS,
): void {
  const missing = parts.filter((part) => !(counts[part] > 0));
  if (missing.length === 0) return;
  throw new Error(`full-table seed ${seed}: no ${missing.join(", ")}, so the game proves nothing`);
}
