import { describe, it, expect, vi } from "vitest";

import { reportActivity, type RunSetup } from "../harness/activity";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
  type RulesWorld,
} from "../harness/compose-game";
import { withV1LowerTable } from "../harness/v1-layout";
import { FIXED_DT, V1_BALL_RADIUS_M } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, BallState, Vec2 } from "../physics/types";
import { FixedStepLoop } from "../sim/loop";
import { PLAYFIELD_CENTER_X, PLUNGER_REST, TABLE_SPEC } from "../table/spec";
import { GameSession, type GameSessionOptions } from "./game-session";
import {
  BALL_SEARCH_KICKS,
  BALL_SEARCH_STEPS,
  NUDGE_COOLDOWN_STEPS,
  TILT_FORFEIT_HOLD_STEPS,
  type NudgeDir,
} from "./tuning";

// Heavy simulation suite: the 5 s default timeout is too tight under load, so
// this file alone gets 30 s (05-REVIEW IN-07; the fast suites keep the default).
vi.setConfig({ testTimeout: 30_000 });

/**
 * Tilted hinge-pocket soft-lock on the v1.0 lower table (6590dce IN-04, plan
 * 06.2-02; protects GAME-02 and GAME-03). With the flippers dead, a v1.0 ball can
 * come to rest there on a bat's hinge cap against the funnel-wall end (the left
 * pocket near (0.745, 5.211), and its mirror).
 *
 * The refitted table has no such pocket any more: table-gaps.test.ts and
 * trap-sweep.test.ts find no place where a ball stays. Ball search stays in the
 * game as a safety net, and a net has to be tested with something in it. So every
 * world here is built with `withV1LowerTable` and the 0.2 m ball, at every ball size
 * of the build: a ball that is really stuck, on a frozen fixture (08-10).
 *
 * Nothing on a tilted table frees the ball: the flippers are off, nudges are
 * ignored and the kickers are dead. No drain ever fires, and `onStart()` is refused
 * while tilted, so before 06.2 the only recovery was a page reload. The 3-ball loop
 * stalled (GAME-02) and "a tilt costs only the current ball" was not delivered
 * (GAME-03).
 *
 * Everything drives the REAL `PlanckWorld` through the production `FixedStepLoop` and
 * the shared composition (`composeGame`, 09 D-34) with no key pressed but the nudges:
 * it has a plunger, which nobody pulls. No `Math.random`: every case is a fixed spawn
 * and a fixed nudge schedule.
 *
 * Teeth: the RED control runs the identical case with the ball search off and
 * must stay soft-locked, so the GREEN case cannot pass because the ball merely
 * rolled out of the pocket on its own.
 */

/** Spawn that settles into the left hinge pocket (the todo's reproduction). */
const POCKET_SPAWN: Vec2 = { x: 0.741, y: 5.206 };
/** Where the left pocket ball comes to rest (Probe 1: (0.7454, 5.2110)). */
const POCKET_REST: Vec2 = { x: 0.745, y: 5.211 };
/**
 * Tolerance around POCKET_REST. Measured 0.011 m (left) / 0.009 m (right) from
 * POCKET_REST at the probe's kick step.
 */
const POCKET_TOL_M = 0.03;
/** Steps the served ball settles into the pocket before the tilt nudges. */
const SETTLE_STEPS = 300;
/** Nudges NUDGE_COOLDOWN_STEPS apart: the 4th tilts (tuning.ts worked numbers). */
const TILT_NUDGES = 4;
/** Steps the RED control runs after the tilt. */
const RED_RUN_STEPS = 3000;
/** Cap on reaching the bus drain after the tilt (measured 386 / 423 steps). */
const SEARCH_CAP_STEPS = 1500;
/** Cap on the forfeit's fixed hold ending in the next serve. */
const SERVE_CAP_STEPS = TILT_FORFEIT_HOLD_STEPS + 120;
/** "Still" speed for the RED control's pocket assertion (m/s). */
const STILL_SPEED = 0.05;

/** The ball that gets stuck, and that every line here reports: v1.0's, not the table's. */
const STUCK_BALL: RunSetup = { ballRadius: V1_BALL_RADIUS_M };

/** A side's point: as given on the left, mirrored about the centre on the right. */
function sidePoint(p: Vec2, side: 0 | 1): Vec2 {
  return side === 0 ? p : { x: 2 * PLAYFIELD_CENTER_X - p.x, y: p.y };
}

interface PocketGame {
  readonly world: PlanckWorld;
  readonly session: GameSession;
  /** Search kicks that were kept from the ball (`dropSearchKicks`). */
  readonly droppedKicks: () => number;
  /** Ball id of every drain event on the bus, in order. */
  readonly drainedIds: BallId[];
  /** Run one fixed step, with the key of `nudge` (if given) going down on it. */
  step(nudge?: NudgeDir): void;
}

/** The game of main.ts (`composeGame`) on the v1.0 lower table, serving into the side's hinge pocket. */
function makePocketGame(side: 0 | 1, options: GameSessionOptions): PocketGame {
  const world = new PlanckWorld({
    table: withV1LowerTable(TABLE_SPEC),
    ballRadius: STUCK_BALL.ballRadius,
  });
  return makeGame(world, sidePoint(POCKET_SPAWN, side), options, false);
}

/**
 * The game of main.ts around `world`, serving at `spawn`. With `dropSearchKicks` the kicks
 * of the ball search never reach the ball, so it stays where it is. The nudges do.
 */
function makeGame(
  world: PlanckWorld,
  spawn: Vec2,
  options: GameSessionOptions,
  dropSearchKicks: boolean,
): PocketGame {
  let dropped = 0;
  const rulesWorld: RulesWorld = {
    addBall: (spec) => world.addBall(spec),
    removeBall: (id) => world.removeBall(id),
    getBalls: () => world.getBalls(),
    getElements: () => world.getElements(),
    setElementEnabled: (id, enabled) => world.setElementEnabled(id, enabled),
    holdBall: (id, x, y) => world.holdBall(id, x, y),
    releaseBall: (id, vx, vy) => world.releaseBall(id, vx, vy),
    applyImpulse: (id, ix, iy) => {
      // The tilting nudge still comes while playing. In a tilt only the search pushes.
      if (dropSearchKicks && session.getState() === "tilted") dropped++;
      else world.applyImpulse(id, ix, iy);
    },
  };
  const { router, session, beforeStep, afterStep } = composeGame(world, {
    spawn,
    session: options,
    rulesWorld,
  });
  const loop = new FixedStepLoop(world);

  const drainedIds: BallId[] = [];
  router.register((e) => {
    if (e.elementKind === "drain") drainedIds.push(e.ballId);
  });

  let gameEdges = NO_GAME_EDGES;
  const pre = (): void => beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, gameEdges);

  return {
    world,
    session,
    droppedKicks: () => dropped,
    drainedIds,
    step(nudge?: NudgeDir): void {
      gameEdges = {
        ...NO_GAME_EDGES,
        nudgeLeft: nudge === "left",
        nudgeRight: nudge === "right",
        nudgeUp: nudge === "up",
      };
      const steps = loop.advance(FIXED_DT * 1000, pre, afterStep);
      if (steps !== 1) throw new Error(`expected one fixed step, ran ${steps}`);
    },
  };
}

/** The active ball's state, or undefined. */
function activeBall(g: PocketGame): BallState | undefined {
  const id = g.session.activeBallId;
  return g.world.getBalls().find((b) => b.id === id);
}

/** Distance from the active ball to the side's pocket rest point (Infinity with no ball). */
function pocketDistance(g: PocketGame, side: 0 | 1): number {
  const b = activeBall(g);
  if (!b) return Number.POSITIVE_INFINITY;
  const rest = sidePoint(POCKET_REST, side);
  return Math.hypot(b.x - rest.x, b.y - rest.y);
}

/**
 * Start, let the ball settle into the side's hinge pocket, then tilt with
 * nudges AWAY from the centre ("right" is -x for the left pocket, "left" is +x
 * for the right one), which pin it back into the pocket. An "up" nudge knocks
 * it free instead (research Pattern 2).
 */
function tiltInPocket(g: PocketGame, side: 0 | 1): void {
  expect(g.session.onStart(), "game starts").toBe(true);
  for (let i = 0; i < SETTLE_STEPS; i++) g.step();
  const d = pocketDistance(g, side);
  expect(
    d,
    `ball settled in the ${side === 0 ? "left" : "right"} hinge pocket (d=${d.toFixed(4)} m)`,
  ).toBeLessThan(POCKET_TOL_M);
  const away: NudgeDir = side === 0 ? "right" : "left";
  for (let n = 0; n < TILT_NUDGES; n++) {
    g.step(away);
    for (let i = 1; i < NUDGE_COOLDOWN_STEPS; i++) g.step();
  }
  expect(
    g.session.getState(),
    `tilted after ${TILT_NUDGES} nudges (measured tilt at session step 391; now ${g.session.getStep()})`,
  ).toBe("tilted");
}

describe("tilted hinge-pocket ball search on the v1.0 lower table (6590dce IN-04, GAME-02, GAME-03)", () => {
  for (const sideIdx of [0, 1] as const) {
    const side = sideIdx === 0 ? "left" : "right";

    it(`RED control: with the ball search off, the tilted ${side} hinge-pocket ball never drains and the game stays tilted (the soft-lock)`, () => {
      const g = makePocketGame(sideIdx, { ballSaveSteps: 0, ballSearchSteps: 0 });
      tiltInPocket(g, sideIdx);
      let stuckSteps = 0;
      for (let i = 0; i < RED_RUN_STEPS; i++) {
        g.step();
        if (pocketDistance(g, sideIdx) < POCKET_TOL_M) stuckSteps++;
      }

      expect(g.session.getState(), `${side}: still tilted after ${RED_RUN_STEPS} steps`).toBe(
        "tilted",
      );
      expect(g.drainedIds, `${side}: no drain event`).toEqual([]);
      const d = pocketDistance(g, sideIdx);
      expect(d, `${side}: ball still in the pocket (d=${d.toFixed(4)} m)`).toBeLessThan(
        POCKET_TOL_M,
      );
      const b = activeBall(g);
      const speed = b ? Math.hypot(b.vx, b.vy) : Number.POSITIVE_INFINITY;
      expect(speed, `${side}: ball at rest`).toBeLessThan(STILL_SPEED);
      expect(g.session.onStart(), `${side}: onStart() refused while tilted`).toBe(false);
      expect(g.session.getBall()).toBe(1);
      reportActivity(`ball-search/${side}-search-off`, { stuckSteps }, ["stuckSteps"], STUCK_BALL);
    });

    it(`a tilted ${side} hinge-pocket ball is searched free, drains as a forfeit, and the next ball is served`, () => {
      const g = makePocketGame(sideIdx, { ballSaveSteps: 0 });
      tiltInPocket(g, sideIdx);
      const id = g.session.activeBallId;
      const tiltStep = g.session.getStep();

      let n = 0;
      let firstKickStep = -1;
      while (!g.drainedIds.includes(id)) {
        if (n++ >= SEARCH_CAP_STEPS) {
          throw new Error(
            `${side}: no bus drain of ball ${id} within ${SEARCH_CAP_STEPS} steps of the tilt (session step ${g.session.getStep()}, state ${g.session.getState()})`,
          );
        }
        g.step();
        if (firstKickStep < 0 && g.session.getBallSearchCount() > 0) {
          firstKickStep = g.session.getStep();
        }
      }
      const drainStep = g.session.getStep();
      const steps = `tilt ${tiltStep}, first kick ${firstKickStep}, bus drain ${drainStep}`;

      expect(g.session.getBallSearchCount(), `${side}: searched (${steps})`).toBeGreaterThanOrEqual(
        1,
      );
      expect(g.session.getState(), `${side}: ${steps}`).toBe("bonus");
      expect(g.session.isBonusForfeit(), `${side}: the tilted ball is a forfeit`).toBe(true);
      expect(g.session.getNudgeCount(), `${side}: the search is not a nudge`).toBe(TILT_NUDGES);
      const nudges = g.session.getNudgeCount();
      const searchKicks = g.session.getBallSearchCount();

      let s = 0;
      while (g.session.getState() !== "playing") {
        if (s++ >= SERVE_CAP_STEPS) {
          throw new Error(
            `${side}: next ball not served within ${SERVE_CAP_STEPS} steps of the drain`,
          );
        }
        g.step();
      }
      expect(g.session.getBall(), `${side}: ball 2 served`).toBe(2);
      const drains = g.drainedIds.length;
      reportActivity(
        `ball-search/${side}`,
        { nudges, searchKicks, drains },
        ["nudges", "searchKicks", "drains"],
        STUCK_BALL,
      );
    });
  }
});

/**
 * 06.2 IN-02: the way out when the kicks do not help, on the table that ships and with
 * `service()` after every tick. The table has no place where a ball stays, so it gets one: a
 * V-shaped cup in the open center, deep enough that the nudges before the tilt do not
 * throw the ball out. The search kicks would, so they are kept from the ball.
 */
const CUP: readonly Vec2[] = [
  { x: 1.2, y: 4.0 },
  { x: 1.45, y: 4.6 },
  { x: 1.7, y: 4.0 },
];
/** Id of the cup, free in the table. */
const CUP_ID = 990;
/** Serve point, inside the cup. */
const CUP_SPAWN: Vec2 = { x: 1.45, y: 4.2 };

describe("a tilted ball that no kick frees, on the shipped table (06.2 IN-02, WR-01)", () => {
  it("is given up after the last kick without a drain, and the next ball is served", () => {
    expect(TABLE_SPEC.some((el) => el.id === CUP_ID)).toBe(false);
    const world = new PlanckWorld({
      table: [...TABLE_SPEC, { id: CUP_ID, kind: "wall", path: CUP }],
    });
    const g = makeGame(world, CUP_SPAWN, {}, true);
    const { session } = g;
    const inCup = (b: BallState | undefined): boolean =>
      b !== undefined && b.x > 1.2 && b.x < 1.7 && b.y > 4.0 && b.y < 4.6;

    expect(session.onStart()).toBe(true);
    const first = session.activeBallId;
    for (let n = 0; n < TILT_NUDGES; n++) {
      for (let i = 1; i < NUDGE_COOLDOWN_STEPS; i++) g.step();
      g.step(n % 2 === 0 ? "left" : "right");
    }
    expect(session.getState()).toBe("tilted");

    let last: BallState | undefined;
    let n = 0;
    while (session.getState() === "tilted") {
      if (n++ >= SEARCH_CAP_STEPS) throw new Error(`not given up within ${SEARCH_CAP_STEPS} steps`);
      const b = activeBall(g);
      expect(inCup(b), `step ${n}: in the cup`).toBe(true);
      if (b) last = { ...b };
      g.step();
      expect(session.getBallCount(), `step ${n}`).toBe(world.getBalls().length);
    }

    // On this very step the ball left the table and the turn was over.
    expect(world.getBalls()).toHaveLength(0);
    expect(session.getState()).toBe("bonus");
    expect(session.isBonusForfeit()).toBe(true);
    expect(session.getBallSearchCount()).toBe(BALL_SEARCH_KICKS);
    expect(g.droppedKicks()).toBe(BALL_SEARCH_KICKS);
    expect(n).toBeGreaterThanOrEqual((BALL_SEARCH_KICKS + 1) * BALL_SEARCH_STEPS);
    // No drain, on the bus or in the count that sounds and flashes at the drain.
    expect(g.drainedIds).toEqual([]);
    expect(session.getDrainCount()).toBe(0);
    expect(session.getGiveUpCount()).toBe(1);
    // It lay still, so its place of the step before is its last place.
    expect(session.getLastGiveUpX()).toBeCloseTo(last?.x ?? NaN, 4);
    expect(session.getLastGiveUpY()).toBeCloseTo(last?.y ?? NaN, 4);

    let s = 0;
    while (session.getState() !== "playing") {
      if (s++ >= SERVE_CAP_STEPS) throw new Error(`no next ball within ${SERVE_CAP_STEPS} steps`);
      g.step();
    }
    expect(session.getBall()).toBe(2);
    expect(world.getBalls().map((b) => b.id)).toEqual([session.activeBallId]);
    expect(session.activeBallId).not.toBe(first);
    expect(g.drainedIds).toEqual([]);
    reportActivity(
      "ball-search/given-up",
      {
        nudges: session.getNudgeCount(),
        kicks: g.droppedKicks(),
        givenUp: session.getGiveUpCount(),
      },
      ["nudges", "kicks", "givenUp"],
    );
  });
});

/**
 * A tilt with two balls, one of them on the plunger (11 D-28). Nothing on a dead table moves that
 * ball, and the search leaves the plunger zone out. With one ball the player launches it, but a
 * turn with two must end by itself.
 */
describe("a tilt with two balls, one of them at rest on the plunger (11 D-28)", () => {
  /** Longest way from such a tilt to the next serve (steps), as 11-CONTEXT.md allows. */
  const LIMIT_STEPS = 1200;
  /** How long the control has to stay where it is (steps). */
  const HANGS_FOR_STEPS = 20_000;

  /** The second ball lies on the plunger, the first one is in the field, and the table tilts. */
  function tiltWithTwo(): PocketGame {
    const world = new PlanckWorld();
    const g = makeGame(world, { x: PLUNGER_REST.x, y: PLUNGER_REST.y }, {}, false);
    const { session } = g;
    expect(session.onStart()).toBe(true);
    const first = session.activeBallId;
    // As if the first ball had been launched: high in the field, on its way down.
    world.holdBall(first, 1.4, 1);
    world.releaseBall(first, 0, 0);
    g.step();
    expect(session.getBallRole(first)).toBe("inPlay");
    session.lockBall();
    g.step();
    expect(session.getBallCount()).toBe(2);
    for (let n = 0; n < TILT_NUDGES; n++) {
      if (n > 0) for (let i = 1; i < NUDGE_COOLDOWN_STEPS; i++) g.step();
      g.step(n % 2 === 0 ? "left" : "right");
    }
    expect(g.drainedIds).toEqual([]);
    return g;
  }

  it("the ball on the plunger is given up on that step, and the next one is served in time", () => {
    const { session, world, drainedIds, step } = tiltWithTwo();
    expect(session.getState()).toBe("tilted");
    expect(session.getGiveUpCount()).toBe(1);
    expect(session.getLastGiveUpX()).toBeCloseTo(PLUNGER_REST.x, 1);
    expect(session.getLastGiveUpY()).toBeCloseTo(PLUNGER_REST.y, 1);
    expect(world.getBalls()).toHaveLength(1);
    let steps = 0;
    for (; session.getState() !== "playing"; steps++) {
      if (steps > LIMIT_STEPS) throw new Error(`no next ball within ${LIMIT_STEPS} steps`);
      step();
    }
    expect(session.getBall()).toBe(2);
    expect(drainedIds).toHaveLength(1);
    expect(session.getDrainCount()).toBe(1);
    reportActivity("ball-search/tilt-with-two", { steps, givenUp: session.getGiveUpCount() }, [
      "steps",
      "givenUp",
    ]);
  });

  it(`RED control: without the rule for the plunger the game has not gone on after ${HANGS_FOR_STEPS} steps`, () => {
    // The field that carries the rule stays false, as if the tilt had come with one ball.
    const without = vi
      .spyOn(GameSession.prototype as unknown as { isTiltWithTwo(): boolean }, "isTiltWithTwo")
      .mockReturnValue(false);
    try {
      const { session, world, step } = tiltWithTwo();
      for (let i = 0; i < HANGS_FOR_STEPS; i++) step();
      expect(session.getState()).toBe("tilted");
      expect(session.getBall()).toBe(1);
      expect(session.getGiveUpCount()).toBe(0);
      expect(world.getBalls()).toHaveLength(1);
      expect(world.getBalls()[0]?.y).toBeCloseTo(PLUNGER_REST.y, 1);
      expect(session.onStart()).toBe(false);
    } finally {
      without.mockRestore();
    }
  });
});
