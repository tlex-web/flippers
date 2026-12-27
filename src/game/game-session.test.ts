import { describe, it, expect } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import type { PlungerPhase } from "../control/plunger-controller";
import { BALL_RADIUS_M, ballMass } from "../physics/constants";
import type { BallId, BallSpec, BallState, CollisionEvent, Vec2 } from "../physics/types";
import { CHUTE_X, PLAYFIELD_CENTER_X, PLUNGER_REST, RESERVED_SPACE } from "../table/spec";
import { NO_BALL } from "./ball-ledger";
import {
  BALLS_PER_GAME,
  GameSession,
  type FlipperGate,
  type GameSessionOptions,
  type GameSessionWorld,
  type MultiballRules,
  type SessionTargets,
} from "./game-session";
import { bonusDurationSteps, type BonusCounters } from "./bonus";
import {
  BALL_SAVE_BLINK_STEPS,
  BALL_SAVE_STEPS,
  BALL_SEARCH_KICK_SPEED,
  BALL_SEARCH_KICKS,
  BALL_SEARCH_SPEED_EPS,
  BALL_SEARCH_STEPS,
  KICKBACK_GRACE_STEPS,
  NUDGE_COOLDOWN_STEPS,
  NUDGE_SPEED,
  PLUNGER_HINT_SETTLE_STEPS,
  SELF_START_REST_STEPS,
  TILT_FORFEIT_HOLD_STEPS,
  WARNING_FLASH_STEPS,
} from "./tuning";

/**
 * GameSession contracts:
 * - score (plan 04-01 Task 2, GAME-01 precision edge): the score is an exact,
 *   non-negative, saturating integer;
 * - 3-ball FSM (plan 04-05 Task 2, GAME-02): start, serve, drain, game over and
 *   restart, against a spy world and a real `CollisionRouter` over a scripted
 *   source. Each simulated step is `dispatch()` then `service()`, as in main.ts.
 * - nudge and tilt (plan 04-06 Task 2, GAME-03, R9-R11): the direction table,
 *   the warning window, the tilted state, and the tilt costing only the current
 *   ball, against the same spy world (which also records every impulse).
 * - flipper relay (plan 04-08 Task 2, GAME-03, R11): every `setEnabled` call
 *   the session makes on its `FlipperGate`, recorded by the rig.
 * - end-of-ball bonus (plan 06-05, PLSH-06, D-11..D-13): every drain now enters
 *   the counted "bonus" state before the serve or game over, so the legacy
 *   drain cases pass through it with `finishBonus` (a flipper-press skip, or a
 *   forfeit's full hold), and the gate logs record the bonus entry (false).
 * - ball save (plan 06-07, PLSH-07, D-08..D-10): `makeRig` takes
 *   `GameSessionOptions`. The spy balls report x = 0, left of the chute, so any
 *   tick would start the save timer at once: every legacy drain/serve/
 *   game-over/relay case passes `NO_SAVE` (`ballSaveSteps: 0`) explicitly, and
 *   the save cases use the production default with `setBallX` to place the
 *   ball in or out of the chute.
 * - ball search (plan 06.2-02, 6590dce IN-04): spy balls are still by default,
 *   so a tilted case that ticks BALL_SEARCH_STEPS or more now gets search kicks
 *   (and, after BALL_SEARCH_KICKS, a forfeit drain). The "ball search" describe
 *   drives y and vx through `setBallY` / `setBallVx`, and `NO_SEARCH` is its
 *   off control.
 */

/** A flipper gate that ignores every call (the score and FSM cases do not read it). */
const NO_GATE: FlipperGate = { setEnabled: () => {} };

/**
 * The ONE place a score-contract session is built: a minimal spy world (addBall
 * hands out increasing ids, removeBall does nothing) and a router over an empty
 * source, then `onStart()` so the session is live for the award cases.
 */
function makeSession(): GameSession {
  let nextId: BallId = 0;
  const world: GameSessionWorld = {
    addBall: () => nextId++,
    removeBall: () => {},
    getBalls: () => [],
    applyImpulse: () => {},
  };
  const router = new CollisionRouter({ drainEvents: () => [] });
  const session = new GameSession(world, router, { x: 0, y: 0 }, NO_GATE);
  session.onStart();
  return session;
}

describe("GameSession score (GAME-01)", () => {
  it("a freshly started session has score 0 and is live", () => {
    const s = makeSession();
    expect(s.getScore()).toBe(0);
    expect(s.isLive()).toBe(true);
  });

  it("award(1000) twice gives 2000", () => {
    const s = makeSession();
    s.award(1000);
    s.award(1000);
    expect(s.getScore()).toBe(2000);
  });

  it("negative, fractional, NaN and infinite points leave the score unchanged", () => {
    const s = makeSession();
    s.award(1000);
    s.award(-1);
    s.award(1.5);
    s.award(Number.NaN);
    s.award(Number.POSITIVE_INFINITY);
    expect(s.getScore()).toBe(1000);
  });

  it("saturates at Number.MAX_SAFE_INTEGER", () => {
    const s = makeSession();
    s.award(Number.MAX_SAFE_INTEGER);
    s.award(1);
    expect(s.getScore()).toBe(Number.MAX_SAFE_INTEGER);
  });
});

/** Spawn the FSM serves to. */
const SPAWN: BallSpec = PLUNGER_REST;

/** Radius of the spy balls by default, and the impulses the two kicks come to on it. */
const RADIUS = BALL_RADIUS_M;
const NUDGE_J = NUDGE_SPEED * ballMass(RADIUS);
const SEARCH_J = BALL_SEARCH_KICK_SPEED * ballMass(RADIUS);

/** First id the spy world hands out. */
const FIRST_ID = 10;

type Call =
  { readonly op: "add"; readonly spec: BallSpec } | { readonly op: "remove"; readonly id: BallId };

interface Impulse {
  readonly id: BallId;
  readonly ix: number;
  readonly iy: number;
}

interface Rig {
  readonly session: GameSession;
  /** Every add/remove world call, in order. */
  readonly calls: Call[];
  /** Every applyImpulse call, in order. */
  readonly impulses: Impulse[];
  /** Every FlipperGate.setEnabled value, in order. */
  readonly gate: boolean[];
  /** Advance the session clock `n` fixed steps. */
  tick(n: number): void;
  /** Balls currently in the spy world (added and not yet removed). */
  liveCount(): number;
  /** Deliver `events` as one bus batch WITHOUT the service() that follows it. */
  dispatchOnly(...events: CollisionEvent[]): void;
  /** Run one step whose bus batch is `events`: dispatch, then service. */
  step(...events: CollisionEvent[]): void;
  /** Move every spy ball to `x` (default 0, left of the chute). */
  setBallX(x: number): void;
  /** Move every spy ball to `y` (default 0, up-table of PLUNGER_ZONE). */
  setBallY(y: number): void;
  /** Set every spy ball's vx (default 0, at rest; vy stays 0). */
  setBallVx(vx: number): void;
  /** Set every spy ball's radius (default RADIUS). */
  setBallRadius(radius: number): void;
  /** Say whether both bats rest (default false: then nobody looks for a still ball in play). */
  setBatsAtRest(atRest: boolean): void;
  /** Put one spy ball at (x, y) with speed `vx`; it no longer follows the four calls above. */
  put(id: BallId, at: Vec2, vx?: number): void;
}

function drainOf(ballId: BallId): CollisionEvent {
  return {
    type: "ball-wall",
    ballId,
    elementKind: "drain",
    elementId: 600,
    point: { x: 0, y: 0 },
    center: { x: 0, y: 0 },
    normalImpulse: 0,
  };
}

/**
 * A spy ball snapshot: the id, x for the ball-save chute-exit test, and y and
 * vx for the ball-search zone and stillness tests (both 0 by default), and the
 * radius that sets the mass of a kick.
 */
function spyBall(id: BallId, x: number, y: number, vx: number, radius: number): BallState {
  return { id, x, y, vx, vy: 0, radius, angle: 0 };
}

/** The ball save disabled: the legacy FSM cases, whose spy balls sit at x = 0. */
const NO_SAVE: GameSessionOptions = { ballSaveSteps: 0 };

/**
 * The search-off control (06.2): ball save and ball search both disabled, so a
 * tilted motionless spy ball is never kicked or given up.
 */
const NO_SEARCH: GameSessionOptions = { ballSaveSteps: 0, ballSearchSteps: 0 };

/**
 * The spy world: addBall hands out increasing ids from FIRST_ID, getBalls
 * reports every live ball plus `extraBallIds` (untracked balls on the table)
 * at x = `ballX`, and applyImpulse is recorded. `options` go to the session
 * (production defaults when omitted).
 */
function makeRig(options: GameSessionOptions = {}, extraBallIds: readonly BallId[] = []): Rig {
  const calls: Call[] = [];
  const impulses: Impulse[] = [];
  const gate: boolean[] = [];
  const live = new Set<BallId>();
  let nextId: BallId = FIRST_ID;
  let ballX = 0;
  let ballY = 0;
  let ballVx = 0;
  let ballRadius = RADIUS;
  let batsAtRest = false;
  const placed = new Map<BallId, BallState>();
  const world: GameSessionWorld = {
    addBall: (spec) => {
      calls.push({ op: "add", spec });
      live.add(nextId);
      return nextId++;
    },
    removeBall: (id) => {
      calls.push({ op: "remove", id });
      live.delete(id);
    },
    getBalls: () =>
      [...live, ...extraBallIds].map(
        (id) => placed.get(id) ?? spyBall(id, ballX, ballY, ballVx, ballRadius),
      ),
    applyImpulse: (id, ix, iy) => {
      impulses.push({ id, ix, iy });
    },
  };
  let batch: CollisionEvent[] = [];
  const router = new CollisionRouter({ drainEvents: () => batch });
  const session = new GameSession(
    world,
    router,
    SPAWN,
    {
      setEnabled: (enabled) => {
        gate.push(enabled);
      },
      areAtRest: () => batsAtRest,
    },
    options,
  );
  const dispatchOnly = (...events: CollisionEvent[]): void => {
    batch = events;
    router.dispatch();
    batch = [];
  };
  return {
    session,
    calls,
    impulses,
    gate,
    tick: (n) => {
      for (let i = 0; i < n; i++) session.tick();
    },
    liveCount: () => live.size,
    dispatchOnly,
    step: (...events) => {
      dispatchOnly(...events);
      session.service();
    },
    setBallX: (x) => {
      ballX = x;
    },
    setBallY: (y) => {
      ballY = y;
    },
    setBallVx: (vx) => {
      ballVx = vx;
    },
    setBallRadius: (radius) => {
      ballRadius = radius;
    },
    setBatsAtRest: (atRest) => {
      batsAtRest = atRest;
    },
    put: (id, { x, y }, vx = 0) => {
      placed.set(id, spyBall(id, x, y, vx, RADIUS));
    },
  };
}

/** Upper bound on the steps `finishBonus` runs (the longest tally is 456). */
const FINISH_BONUS_CAP = 600;

/**
 * Run the bonus tally out the way main.ts would: each fixed step latches a
 * flipper press (the skip), ticks the clock and services, until the state
 * leaves "bonus". A normal tally ends on the first such step; a tilt forfeit
 * ignores the press and runs its full hold. Bounded; throws if it never ends.
 */
function finishBonus(r: Rig): void {
  for (let i = 0; i < FINISH_BONUS_CAP && r.session.getState() === "bonus"; i++) {
    r.session.onFlipperPress();
    r.tick(1);
    r.step();
  }
  if (r.session.getState() === "bonus") throw new Error("bonus tally never ended");
}

/** One step whose batch drains the active ball, then the bonus tally run out. */
function drainAndFinish(r: Rig): void {
  r.step(drainOf(r.session.activeBallId));
  expect(r.session.getState()).toBe("bonus");
  finishBonus(r);
}

/** Start a game and drain the active ball `n` times, each through its tally. */
function startAndDrain(r: Rig, n: number): void {
  r.session.onStart();
  for (let i = 0; i < n; i++) drainAndFinish(r);
}

describe("GameSession 3-ball FSM (GAME-02)", () => {
  it("boots into game-over: ball 0, never played, no ball, not live, awards ignored", () => {
    const r = makeRig(NO_SAVE);
    expect(r.session.getState()).toBe("game-over");
    expect(r.session.getBall()).toBe(0);
    expect(r.session.hasPlayed()).toBe(false);
    expect(r.session.activeBallId).toBe(-1);
    expect(r.calls).toEqual([]);
    expect(r.session.isLive()).toBe(false);
    r.session.award(1000);
    expect(r.session.getScore()).toBe(0);
  });

  it("onStart() serves one ball to the spawn and starts ball 1 at score 0", () => {
    const r = makeRig(NO_SAVE);
    expect(r.session.onStart()).toBe(true);
    expect(r.calls).toEqual([{ op: "add", spec: SPAWN }]);
    expect(r.session.activeBallId).toBe(FIRST_ID);
    expect(r.session.getBall()).toBe(1);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getScore()).toBe(0);
    expect(r.session.hasPlayed()).toBe(true);
    expect(r.session.isLive()).toBe(true);
  });

  it("a second onStart() while playing returns false and adds nothing", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.session.award(500);
    expect(r.session.onStart()).toBe(false);
    expect(r.calls).toHaveLength(1);
    expect(r.session.getBall()).toBe(1);
    expect(r.session.getScore()).toBe(500);
    expect(r.session.activeBallId).toBe(FIRST_ID);
  });

  it("a drain of the active ball removes it BEFORE serving the next, then ball 2", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.step(drainOf(FIRST_ID));
    expect(r.calls).toEqual([
      { op: "add", spec: SPAWN },
      { op: "remove", id: FIRST_ID },
    ]);
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.activeBallId).toBe(-1);
    finishBonus(r);
    expect(r.calls).toEqual([
      { op: "add", spec: SPAWN },
      { op: "remove", id: FIRST_ID },
      { op: "add", spec: SPAWN },
    ]);
    expect(r.session.getBall()).toBe(2);
    expect(r.session.activeBallId).toBe(FIRST_ID + 1);
    expect(r.session.getState()).toBe("playing");
  });

  it("the bus listener only records: the world is touched in service(), not dispatch()", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.dispatchOnly(drainOf(FIRST_ID));
    expect(r.calls).toHaveLength(1);
    expect(r.session.activeBallId).toBe(FIRST_ID);
    r.session.service();
    expect(r.calls).toHaveLength(2);
    expect(r.session.activeBallId).toBe(-1);
    expect(r.liveCount()).toBe(0);
    finishBonus(r);
    expect(r.calls).toHaveLength(3);
    expect(r.session.activeBallId).toBe(FIRST_ID + 1);
    expect(r.liveCount()).toBe(1);
  });

  it("a drain event for a non-active id is ignored: no remove, no add", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.step(drainOf(FIRST_ID + 99));
    expect(r.calls).toHaveLength(1);
    expect(r.session.getBall()).toBe(1);
    expect(r.session.activeBallId).toBe(FIRST_ID);
  });

  it("600 steps with no drain event never remove or respawn the parked ball (CR-01)", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    for (let i = 0; i < 600; i++) r.step();
    expect(r.calls).toHaveLength(1);
    expect(r.session.activeBallId).toBe(FIRST_ID);
    expect(r.session.getBall()).toBe(1);
  });

  it("the third drain removes the ball, serves nothing, and ends the game with the score kept", () => {
    const r = makeRig(NO_SAVE);
    startAndDrain(r, BALLS_PER_GAME - 1);
    r.session.award(4200);
    const last = r.session.activeBallId;
    const callsBefore = r.calls.length;
    r.step(drainOf(last));
    expect(r.session.getState()).toBe("bonus");
    finishBonus(r);
    expect(r.calls.slice(callsBefore)).toEqual([{ op: "remove", id: last }]);
    expect(r.session.getState()).toBe("game-over");
    expect(r.session.activeBallId).toBe(-1);
    expect(r.liveCount()).toBe(0);
    expect(r.session.getScore()).toBe(4200);
    expect(r.session.isLive()).toBe(false);
    expect(r.session.getBall()).toBe(BALLS_PER_GAME);
    r.session.award(1000);
    expect(r.session.getScore()).toBe(4200);
  });

  it("after game over, steps and stray drain events change nothing", () => {
    const r = makeRig(NO_SAVE);
    startAndDrain(r, BALLS_PER_GAME);
    const callsBefore = r.calls.length;
    for (let i = 0; i < 120; i++) r.step(drainOf(-1));
    expect(r.calls).toHaveLength(callsBefore);
    expect(r.session.getState()).toBe("game-over");
  });

  it("onStart() after game over resets the score to 0 and the ball to 1", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.session.award(7000);
    for (let i = 0; i < BALLS_PER_GAME; i++) drainAndFinish(r);
    expect(r.session.getScore()).toBe(7000);
    expect(r.session.onStart()).toBe(true);
    expect(r.session.getScore()).toBe(0);
    expect(r.session.getBall()).toBe(1);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.hasPlayed()).toBe(true);
    expect(r.liveCount()).toBe(1);
  });

  it("two drain events for the active id in one batch remove it once and serve once", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.step(drainOf(FIRST_ID), drainOf(FIRST_ID));
    finishBonus(r);
    expect(r.calls).toEqual([
      { op: "add", spec: SPAWN },
      { op: "remove", id: FIRST_ID },
      { op: "add", spec: SPAWN },
    ]);
    expect(r.session.getBall()).toBe(2);
  });
});

/** Nudge, then tick through the cooldown, `n` times: `n` accepted nudges. */
function nudgeTimes(r: Rig, n: number): void {
  for (let i = 0; i < n; i++) {
    if (i > 0) r.tick(NUDGE_COOLDOWN_STEPS);
    r.session.onNudge("left");
  }
}

describe("GameSession nudge and tilt (GAME-03, R9-R11)", () => {
  it("direction table: left gives +x, right gives -x, up gives -y, to every ball", () => {
    const r = makeRig(NO_SAVE, [77]);
    r.session.onStart();
    r.session.onNudge("left");
    r.tick(NUDGE_COOLDOWN_STEPS);
    r.session.onNudge("right");
    r.tick(NUDGE_COOLDOWN_STEPS);
    r.session.onNudge("up");
    expect(r.impulses).toEqual([
      { id: FIRST_ID, ix: NUDGE_J, iy: 0 },
      { id: 77, ix: NUDGE_J, iy: 0 },
      { id: FIRST_ID, ix: -NUDGE_J, iy: 0 },
      { id: 77, ix: -NUDGE_J, iy: 0 },
      { id: FIRST_ID, ix: 0, iy: -NUDGE_J },
      { id: 77, ix: 0, iy: -NUDGE_J },
    ]);
  });

  it("a 0.1 m ball gets the same velocity change from a nudge as a 0.2 m ball", () => {
    const r = makeRig(NO_SAVE);
    r.setBallRadius(0.1);
    r.session.onStart();
    r.session.onNudge("left");
    expect(r.impulses).toHaveLength(1);
    expect((r.impulses[0]?.ix ?? NaN) / ballMass(0.1)).toBeCloseTo(NUDGE_SPEED, 12);
  });

  it("onNudge in game-over applies nothing", () => {
    const r = makeRig(NO_SAVE, [77]);
    r.session.onNudge("left");
    r.session.onNudge("up");
    expect(r.impulses).toEqual([]);
  });

  it("the third rapid nudge warns: isWarning() is true for exactly WARNING_FLASH_STEPS ticks", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    nudgeTimes(r, 2);
    expect(r.session.isWarning()).toBe(false);
    r.tick(NUDGE_COOLDOWN_STEPS);
    r.session.onNudge("left");
    expect(r.session.isWarning()).toBe(true);
    expect(r.session.getTiltLevel()).toBeCloseTo(2.75, 9);
    r.tick(WARNING_FLASH_STEPS - 1);
    expect(r.session.isWarning()).toBe(true);
    r.tick(1);
    expect(r.session.isWarning()).toBe(false);
    expect(r.session.getState()).toBe("playing");
  });

  it("the fourth rapid nudge tilts: state tilted, not live, awards ignored, no warning shown", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.session.award(3000);
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    expect(r.session.getTiltLevel()).toBeCloseTo(3.625, 9);
    expect(r.session.isLive()).toBe(false);
    expect(r.session.isWarning()).toBe(false);
    r.session.award(1000);
    expect(r.session.getScore()).toBe(3000);
    expect(r.session.onStart()).toBe(false);
  });

  it("while tilted, onNudge applies no impulse and does not move the meter", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    nudgeTimes(r, 4);
    const impulsesAtTilt = r.impulses.length;
    const levelAtTilt = r.session.getTiltLevel();
    r.tick(NUDGE_COOLDOWN_STEPS);
    const levelBefore = r.session.getTiltLevel();
    expect(levelBefore).toBeLessThan(levelAtTilt); // the meter still decays
    r.session.onNudge("left");
    r.session.onNudge("up");
    expect(r.impulses).toHaveLength(impulsesAtTilt);
    expect(r.session.getTiltLevel()).toBe(levelBefore);
  });

  it("a drain while tilted on ball 1 serves ball 2 playing, with a reset meter and the score kept", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.session.award(2500);
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    const tilted = r.session.activeBallId;
    r.step(drainOf(tilted));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.isBonusForfeit()).toBe(true);
    finishBonus(r);
    expect(r.calls.slice(-2)).toEqual([
      { op: "remove", id: tilted },
      { op: "add", spec: SPAWN },
    ]);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getBall()).toBe(2);
    expect(r.session.isLive()).toBe(true);
    expect(r.session.getTiltLevel()).toBe(0);
    r.tick(NUDGE_COOLDOWN_STEPS);
    r.session.onNudge("left");
    expect(r.session.isWarning()).toBe(false);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getTiltLevel()).toBe(1);
    expect(r.session.getScore()).toBe(2500);
  });

  it("a serve clears a live warning window", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    nudgeTimes(r, 3);
    expect(r.session.isWarning()).toBe(true);
    drainAndFinish(r);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.isWarning()).toBe(false);
    expect(r.session.getTiltLevel()).toBe(0);
  });

  it("a tilt on ball 3 followed by its drain ends the game with the score kept", () => {
    const r = makeRig(NO_SAVE);
    startAndDrain(r, BALLS_PER_GAME - 1);
    r.session.award(9000);
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    drainAndFinish(r);
    expect(r.session.getState()).toBe("game-over");
    expect(r.session.activeBallId).toBe(-1);
    expect(r.liveCount()).toBe(0);
    expect(r.session.getScore()).toBe(9000);
  });

  it("onStart() after a tilted game over resets the meter: the first nudge of the new game does not warn", () => {
    const r = makeRig(NO_SAVE);
    startAndDrain(r, BALLS_PER_GAME - 1);
    nudgeTimes(r, 4);
    drainAndFinish(r);
    expect(r.session.getState()).toBe("game-over");
    expect(r.session.onStart()).toBe(true);
    expect(r.session.getTiltLevel()).toBe(0);
    r.tick(NUDGE_COOLDOWN_STEPS);
    r.session.onNudge("left");
    expect(r.session.getState()).toBe("playing");
    expect(r.session.isWarning()).toBe(false);
    expect(r.session.getTiltLevel()).toBe(1);
  });
});

/**
 * Start a game and tilt it with four "left" nudges (nudgeTimes). Returns the
 * impulse count right after the tilt, so search kicks are read as
 * `r.impulses.slice(mark)` and the four nudge impulses never count.
 */
function tiltAndMark(r: Rig): number {
  r.session.onStart();
  nudgeTimes(r, 4);
  expect(r.session.getState()).toBe("tilted");
  return r.impulses.length;
}

/** Ticks a still tilted ball needs for every kick plus the fallback trigger. */
const SEARCH_OUT_TICKS = (BALL_SEARCH_KICKS + 1) * BALL_SEARCH_STEPS;

describe("GameSession ball search (tilted soft-lock, 06.2)", () => {
  it("B1: a still tilted ball left of centre is kicked +x on exactly the BALL_SEARCH_STEPS-th still tick", () => {
    const r = makeRig(NO_SAVE);
    const mark = tiltAndMark(r);
    const active = r.session.activeBallId;
    r.tick(BALL_SEARCH_STEPS - 1);
    expect(r.impulses.slice(mark)).toEqual([]);
    r.tick(1);
    expect(r.impulses.slice(mark)).toEqual([{ id: active, ix: SEARCH_J, iy: 0 }]);
    expect(r.session.getBallSearchCount()).toBe(1);
  });

  it("B2: a still tilted ball right of PLAYFIELD_CENTER_X (outside the chute) is kicked -x, toward the centre", () => {
    const r = makeRig(NO_SAVE);
    r.setBallX(2.5);
    expect(2.5).toBeGreaterThan(PLAYFIELD_CENTER_X);
    const mark = tiltAndMark(r);
    const active = r.session.activeBallId;
    r.tick(BALL_SEARCH_STEPS);
    expect(r.impulses.slice(mark)).toEqual([{ id: active, ix: -SEARCH_J, iy: 0 }]);
  });

  it("a 0.1 m ball gets the same velocity change from a search kick as a 0.2 m ball", () => {
    const r = makeRig(NO_SAVE);
    r.setBallRadius(0.1);
    const mark = tiltAndMark(r);
    r.tick(BALL_SEARCH_STEPS);
    expect(r.impulses).toHaveLength(mark + 1);
    expect((r.impulses[mark]?.ix ?? NaN) / ballMass(0.1)).toBeCloseTo(BALL_SEARCH_KICK_SPEED, 12);
  });

  it("B3: after BALL_SEARCH_KICKS kicks leave it still, the next trigger forfeits the ball through service() and ball 2 is served", () => {
    const r = makeRig(NO_SAVE);
    const mark = tiltAndMark(r);
    const active = r.session.activeBallId;
    const drains = r.session.getDrainCount();
    // service() after every tick, as in the game (06.2 IN-02).
    for (let i = 1; i < SEARCH_OUT_TICKS; i++) {
      r.tick(1);
      r.step();
    }
    r.tick(1);
    expect(r.impulses.slice(mark)).toHaveLength(BALL_SEARCH_KICKS);
    expect(r.session.getState(), "the fallback only records").toBe("tilted");
    expect(r.session.getGiveUpCount()).toBe(0);
    r.step();
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.isBonusForfeit()).toBe(true);
    expect(r.calls[r.calls.length - 1]).toEqual({ op: "remove", id: active });
    // A ball given up never reached the drain (06.2 WR-01).
    expect(r.session.getDrainCount()).toBe(drains);
    expect(r.session.getGiveUpCount()).toBe(1);
    expect(r.session.getBallSearchCount()).toBe(BALL_SEARCH_KICKS);
    finishBonus(r);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getBall()).toBe(2);
    expect(r.session.getGiveUpCount(), "counts since construction").toBe(1);
  });

  it("a ball given up leaves the place where it lay, read before it is removed (06.2 WR-01)", () => {
    const r = makeRig(NO_SAVE);
    expect(r.session.getGiveUpCount()).toBe(0);
    expect(r.session.getLastGiveUpX()).toBeNaN();
    expect(r.session.getLastGiveUpY()).toBeNaN();
    r.setBallX(0.75);
    r.setBallY(5.25);
    tiltAndMark(r);
    r.tick(SEARCH_OUT_TICKS);
    r.step();
    expect(r.session.getLastGiveUpX()).toBe(0.75);
    expect(r.session.getLastGiveUpY()).toBe(5.25);
    r.setBallX(2);
    r.setBallY(1);
    finishBonus(r);
    r.tick(1);
    r.step(drainOf(r.session.activeBallId)); // a real drain moves nothing
    expect(r.session.getDrainCount()).toBe(1);
    expect(r.session.getGiveUpCount()).toBe(1);
    expect(r.session.getLastGiveUpX()).toBe(0.75);
    expect(r.session.getLastGiveUpY()).toBe(5.25);
  });

  it("a ball that reaches the drain in the step the search gives it up has drained, once", () => {
    const r = makeRig(NO_SAVE);
    tiltAndMark(r);
    const id = r.session.activeBallId;
    r.tick(SEARCH_OUT_TICKS);
    r.step(drainOf(id));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getDrainCount()).toBe(1);
    expect(r.session.getGiveUpCount()).toBe(0);
    expect(r.calls.filter((c) => c.op === "remove")).toEqual([{ op: "remove", id }]);
    finishBonus(r);
    r.step(); // the next ball does not inherit the decision
    expect(r.session.getBallCount()).toBe(1);
    expect(r.session.getState()).toBe("playing");
  });

  it("B4: a still ball while playing (a cradle) is never searched", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    const mark = r.impulses.length;
    for (let i = 0; i < 3 * BALL_SEARCH_STEPS; i++) {
      r.tick(1);
      r.step();
    }
    expect(r.impulses.slice(mark)).toEqual([]);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getBallSearchCount()).toBe(0);
  });

  it("B5: a tilted ball parked in PLUNGER_ZONE is never searched or drained (03-REVIEW CR-01)", () => {
    const r = makeRig(NO_SAVE);
    r.setBallX(SPAWN.x);
    r.setBallY(SPAWN.y);
    const mark = tiltAndMark(r);
    const callsBefore = r.calls.length;
    r.tick(SEARCH_OUT_TICKS + 10);
    r.step();
    expect(r.impulses.slice(mark)).toEqual([]);
    expect(r.calls.slice(callsBefore).filter((c) => c.op === "remove")).toEqual([]);
    expect(r.session.getState()).toBe("tilted");
    expect(r.session.getBallSearchCount()).toBe(0);
  });

  it("B6: a moving step restarts the still count; a speed of exactly BALL_SEARCH_SPEED_EPS counts as moving", () => {
    for (const vx of [1, BALL_SEARCH_SPEED_EPS]) {
      const r = makeRig(NO_SAVE);
      const mark = tiltAndMark(r);
      r.tick(BALL_SEARCH_STEPS - 1);
      r.setBallVx(vx);
      r.tick(1);
      r.setBallVx(0);
      r.tick(BALL_SEARCH_STEPS - 1);
      expect(r.impulses.slice(mark), `vx ${vx}: no kick yet`).toEqual([]);
      r.tick(1);
      expect(r.impulses.slice(mark), `vx ${vx}: kick after a full still run`).toHaveLength(1);
    }
  });

  it("B7: with ballSearchSteps 0 (NO_SEARCH) a still tilted ball is never kicked or given up", () => {
    const r = makeRig(NO_SEARCH);
    const mark = tiltAndMark(r);
    r.tick(3000);
    r.step();
    expect(r.impulses.slice(mark)).toEqual([]);
    expect(r.session.getState()).toBe("tilted");
    expect(r.session.getBallSearchCount()).toBe(0);
  });

  it("B8: the search never touches the nudge count, the last nudge direction or the tilt meter", () => {
    const r = makeRig(NO_SAVE);
    const twin = makeRig(NO_SEARCH);
    tiltAndMark(r);
    tiltAndMark(twin);
    r.tick(SEARCH_OUT_TICKS);
    twin.tick(SEARCH_OUT_TICKS);
    expect(r.session.getBallSearchCount()).toBe(BALL_SEARCH_KICKS);
    expect(r.session.getTiltLevel()).toBe(twin.session.getTiltLevel());
    r.step();
    twin.step();
    expect(r.session.isBonusForfeit()).toBe(true);
    expect(r.session.getNudgeCount()).toBe(4);
    expect(r.session.getLastNudgeDir()).toBe("left");
    expect(r.session.getTiltLevel()).toBe(twin.session.getTiltLevel());
  });

  it("B9: only the active ball is searched, never an untracked ball", () => {
    const r = makeRig(NO_SAVE, [77]);
    const mark = tiltAndMark(r);
    const active = r.session.activeBallId;
    r.tick(BALL_SEARCH_KICKS * BALL_SEARCH_STEPS);
    const kicks = r.impulses.slice(mark);
    expect(kicks).toHaveLength(BALL_SEARCH_KICKS);
    for (const k of kicks) expect(k.id).toBe(active);
  });

  it("B10: the kick budget resets per ball, and a tilted last ball's forfeit reaches game over (onStart accepted again)", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    for (let ball = 1; ball <= BALLS_PER_GAME; ball++) {
      expect(r.session.getBall()).toBe(ball);
      nudgeTimes(r, 4);
      expect(r.session.getState()).toBe("tilted");
      r.tick(SEARCH_OUT_TICKS);
      r.step();
      expect(r.session.isBonusForfeit(), `ball ${ball} forfeit`).toBe(true);
      expect(r.session.getBallSearchCount()).toBe(ball * BALL_SEARCH_KICKS);
      finishBonus(r);
    }
    expect(r.session.getState()).toBe("game-over");
    expect(r.session.onStart()).toBe(true);
  });

  it("B11: with ballSearchSteps 10 the first kick lands on exactly the 10th still tick", () => {
    const r = makeRig({ ballSaveSteps: 0, ballSearchSteps: 10 });
    const mark = tiltAndMark(r);
    r.tick(9);
    expect(r.impulses.slice(mark)).toEqual([]);
    r.tick(1);
    expect(r.impulses.slice(mark)).toHaveLength(1);
  });
});

/** The last value the session gave its flipper gate. */
function lastGate(r: Rig): boolean | undefined {
  return r.gate[r.gate.length - 1];
}

/** The relay invariant: on while playing, off when tilted, in the bonus tally or game over. */
function expectRelayMatchesState(r: Rig): void {
  expect(lastGate(r)).toBe(r.session.getState() === "playing");
}

describe("GameSession flipper relay (GAME-03, R11, Open Question 1)", () => {
  it("the constructor switches the flippers off (attract)", () => {
    const r = makeRig(NO_SAVE);
    expect(r.gate).toEqual([false]);
    expectRelayMatchesState(r);
  });

  it("onStart switches them on, after serving", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    expect(r.gate).toEqual([false, true]);
    expectRelayMatchesState(r);
  });

  it("a refused onStart (already playing) records nothing", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.session.onStart();
    expect(r.gate).toEqual([false, true]);
  });

  it("the tilting nudge switches them off; the warning and earlier nudges do not", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    nudgeTimes(r, 3);
    expect(r.session.getState()).toBe("playing");
    expect(r.gate).toEqual([false, true]);
    r.tick(NUDGE_COOLDOWN_STEPS);
    r.session.onNudge("left");
    expect(r.session.getState()).toBe("tilted");
    expect(r.gate).toEqual([false, true, false]);
    expectRelayMatchesState(r);
  });

  it("the drain switches them off for the bonus tally and the serve after it switches them on, after a tilt or not", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.step(drainOf(r.session.activeBallId)); // plain drain: the tally
    expect(r.gate).toEqual([false, true, false]);
    expectRelayMatchesState(r);
    finishBonus(r); // ball 2
    expect(r.gate).toEqual([false, true, false, true]);
    nudgeTimes(r, 4); // tilt ball 2
    expect(r.session.getState()).toBe("tilted");
    drainAndFinish(r); // tilted drain: the forfeit hold, then ball 3
    expect(r.session.getBall()).toBe(3);
    expect(r.gate).toEqual([false, true, false, true, false, false, true]);
    expectRelayMatchesState(r);
  });

  it("the final drain switches them off", () => {
    const r = makeRig(NO_SAVE);
    startAndDrain(r, BALLS_PER_GAME);
    expect(r.session.getState()).toBe("game-over");
    // Start on; each drain off (the tally) then on (the serve); the last drain
    // off (the tally) then off again at game over.
    expect(r.gate).toEqual([false, true, false, true, false, true, false, false]);
    expectRelayMatchesState(r);
  });

  it("a step with no drain records nothing", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.step();
    r.tick(10);
    expect(r.gate).toEqual([false, true]);
  });

  it("across two full games with tilts, the last value is on exactly while playing", () => {
    const r = makeRig(NO_SAVE);
    const check = (): void => expectRelayMatchesState(r);
    check();
    for (let game = 0; game < 2; game++) {
      r.session.onStart();
      check();
      for (let ball = 1; ball <= BALLS_PER_GAME; ball++) {
        if (ball !== 2) {
          r.tick(NUDGE_COOLDOWN_STEPS); // clear the last ball's nudge cooldown
          nudgeTimes(r, 4);
          expect(r.session.getState()).toBe("tilted");
          check();
          r.session.onNudge("up"); // ignored while tilted
          check();
        }
        r.step(drainOf(r.session.activeBallId));
        expect(r.session.getState()).toBe("bonus");
        check();
        finishBonus(r);
        check();
      }
      expect(r.session.getState()).toBe("game-over");
      r.session.onNudge("left"); // ignored in game over
      r.step();
      check();
    }
  });
});

describe("GameSession inlane flags (plan 06-03 Task 2, D-21)", () => {
  it("while playing, a lane switch on 500 scores 500 only; a second call changes nothing", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    expect(r.session.isInlaneScored(500)).toBe(false);
    expect(r.session.isInlaneScored(501)).toBe(false);
    r.session.onSwitch("lane", 500);
    expect(r.session.isInlaneScored(500)).toBe(true);
    expect(r.session.isInlaneScored(501)).toBe(false);
    r.session.onSwitch("lane", 500);
    expect(r.session.isInlaneScored(500)).toBe(true);
    expect(r.session.isInlaneScored(501)).toBe(false);
    r.session.onSwitch("lane", 501);
    expect(r.session.isInlaneScored(501)).toBe(true);
  });

  it("a drain followed by the next serve clears both", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.session.onSwitch("lane", 500);
    r.session.onSwitch("lane", 501);
    drainAndFinish(r);
    expect(r.session.getBall()).toBe(2);
    expect(r.session.isInlaneScored(500)).toBe(false);
    expect(r.session.isInlaneScored(501)).toBe(false);
  });

  it("onStart clears both (a new game after game over)", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    drainAndFinish(r);
    drainAndFinish(r);
    r.session.onSwitch("lane", 500);
    r.session.onSwitch("lane", 501);
    drainAndFinish(r);
    expect(r.session.getState()).toBe("game-over");
    r.session.onStart();
    expect(r.session.isInlaneScored(500)).toBe(false);
    expect(r.session.isInlaneScored(501)).toBe(false);
  });

  it("a non-lane switch sets nothing, and outside play a lane switch sets nothing", () => {
    const r = makeRig(NO_SAVE);
    r.session.onSwitch("lane", 500); // game over (attract)
    expect(r.session.isInlaneScored(500)).toBe(false);
    r.session.onStart();
    r.session.onSwitch("rollover", 500);
    r.session.onSwitch("bumper", 500);
    r.session.onSwitch("slingshot", 501);
    expect(r.session.isInlaneScored(500)).toBe(false);
    expect(r.session.isInlaneScored(501)).toBe(false);
  });

  it("an unknown id reads false", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.session.onSwitch("lane", 500);
    for (const id of [-1, 0, 400, 502, 600, Number.NaN]) {
      expect(r.session.isInlaneScored(id)).toBe(false);
    }
  });
});

describe("GameSession end-of-ball bonus (plan 06-05 Task 1, PLSH-06, D-11, D-12)", () => {
  it("tracer: 2 rollovers and 1 inlane are tallied over 216 counted steps, credited, then ball 2 is served", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.session.onSwitch("rollover", 400, false);
    r.session.onSwitch("rollover", 401, false);
    r.session.onSwitch("lane", 500, false);
    const before = r.session.getScore();

    r.step(drainOf(FIRST_ID));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.activeBallId).toBe(-1);
    expect(r.liveCount()).toBe(0);
    expect(r.session.getBonusTally().rows).toBe(2);
    expect(r.session.getBonusTotal()).toBe(4000);
    expect(r.session.isBonusForfeit()).toBe(false);

    r.session.award(1000); // not live during the tally: ignored
    expect(r.session.getScore()).toBe(before);

    for (let i = 0; i < 215; i++) {
      r.tick(1);
      r.step();
    }
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getScore()).toBe(before);
    r.tick(1);
    r.step(); // step 216: the credit lands and ball 2 is served
    expect(r.session.getScore()).toBe(before + 4000);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getBall()).toBe(2);
    expect(r.session.activeBallId).toBe(FIRST_ID + 1);
    expect(r.liveCount()).toBe(1);
  });
});

/** Tick and service one fixed step with no events (no flipper press). */
function idleStep(r: Rig): void {
  r.tick(1);
  r.step();
}

/** Three rollovers (the third completing the bank) and one inlane: 3 rows, 10,000. */
function fillThreeRows(r: Rig): void {
  r.session.onSwitch("rollover", 400, false);
  r.session.onSwitch("rollover", 401, false);
  r.session.onSwitch("rollover", 402, true);
  r.session.onSwitch("lane", 500, false);
}

describe("GameSession bonus edges (plan 06-05 Task 2, PLSH-06, D-11..D-13)", () => {
  it("at elapsed duration - 1 the state is still bonus and the score unchanged; at duration the credit lands and ball 2 is served in the same service()", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    fillThreeRows(r);
    const before = r.session.getScore();
    r.step(drainOf(FIRST_ID));
    expect(r.session.getBonusTally().rows).toBe(3);
    expect(r.session.getBonusTotal()).toBe(10000);
    const duration = bonusDurationSteps(3, false);
    expect(duration).toBe(264);
    expect(r.session.getBonusElapsed()).toBe(0);
    for (let i = 1; i < duration; i++) {
      idleStep(r);
      expect(r.session.getBonusElapsed()).toBe(i);
    }
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getScore()).toBe(before);
    expect(r.liveCount()).toBe(0);
    idleStep(r);
    expect(r.session.getScore()).toBe(before + 10000);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getBall()).toBe(2);
    expect(r.liveCount()).toBe(1);
    expect(r.session.getBonusElapsed()).toBe(0);
  });

  it("skip: onFlipperPress during a 3-row tally ends it on the next service with the full credit", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    fillThreeRows(r);
    const before = r.session.getScore(); // includes the skill shot on 400
    r.step(drainOf(FIRST_ID));
    idleStep(r);
    idleStep(r);
    expect(r.session.getState()).toBe("bonus");
    r.session.onFlipperPress();
    expect(r.session.getState()).toBe("bonus"); // latched, not acted on yet
    idleStep(r);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getScore()).toBe(before + 10000);
    expect(r.session.getBall()).toBe(2);
  });

  it("onFlipperPress while playing, tilted or game-over changes nothing and does not shorten a later tally", () => {
    const r = makeRig(NO_SAVE);
    r.session.onFlipperPress(); // game over (attract)
    expect(r.session.getState()).toBe("game-over");
    r.session.onStart();
    r.session.onSwitch("rollover", 400, false);
    const before = r.session.getScore(); // includes the skill shot on 400
    r.session.onFlipperPress(); // playing
    expect(r.session.getState()).toBe("playing");
    expect(r.calls).toHaveLength(1);
    r.step(drainOf(FIRST_ID));
    let steps = 0;
    while (r.session.getState() === "bonus") {
      idleStep(r);
      steps++;
    }
    expect(steps).toBe(bonusDurationSteps(1, false));
    expect(r.session.getScore()).toBe(before + 1000);

    // Tilted: a press before the drain does not shorten the forfeit or a skip.
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    r.session.onFlipperPress();
    r.step(drainOf(r.session.activeBallId));
    steps = 0;
    while (r.session.getState() === "bonus") {
      idleStep(r);
      steps++;
    }
    expect(steps).toBe(TILT_FORFEIT_HOLD_STEPS);
  });

  it("forfeit: a drain while tilted holds exactly 120 steps that onFlipperPress does not shorten, credits nothing, then ball 2 plays", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    fillThreeRows(r); // counted before the tilt, forfeit all the same
    r.session.award(2500);
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    const scoreAtTilt = r.session.getScore();
    r.step(drainOf(FIRST_ID));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.isBonusForfeit()).toBe(true);
    expect(r.session.getBonusTotal()).toBe(0);
    expect(r.session.getBonusTally().rows).toBe(0);
    for (let i = 1; i < TILT_FORFEIT_HOLD_STEPS; i++) {
      r.session.onFlipperPress();
      idleStep(r);
      expect(r.session.getState()).toBe("bonus");
    }
    r.session.onFlipperPress();
    idleStep(r);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.isBonusForfeit()).toBe(false);
    expect(r.session.getBall()).toBe(2);
    expect(r.session.getScore()).toBe(scoreAtTilt);
  });

  it("all zero: a drain with no switches holds 60 steps and credits 0", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.session.onSwitch("bumper", 200, false);
    r.session.onSwitch("slingshot", 300, false);
    r.step(drainOf(FIRST_ID));
    expect(r.session.getBonusTally().rows).toBe(0);
    expect(r.session.getBonusTotal()).toBe(0);
    let steps = 0;
    while (r.session.getState() === "bonus") {
      idleStep(r);
      steps++;
    }
    expect(steps).toBe(60);
    expect(r.session.getScore()).toBe(0);
    expect(r.session.getBall()).toBe(2);
  });

  it("last ball: the third drain's tally ends in game over with the credit in the final score and the flippers off", () => {
    const r = makeRig(NO_SAVE);
    startAndDrain(r, BALLS_PER_GAME - 1);
    fillThreeRows(r);
    const before = r.session.getScore();
    r.step(drainOf(r.session.activeBallId));
    expect(r.session.getState()).toBe("bonus");
    finishBonus(r);
    expect(r.session.getState()).toBe("game-over");
    expect(r.session.getScore()).toBe(before + 10000);
    expect(r.session.activeBallId).toBe(-1);
    expect(r.liveCount()).toBe(0);
    expect(lastGate(r)).toBe(false);
    expect(r.calls.filter((c) => c.op === "add")).toHaveLength(BALLS_PER_GAME);
  });

  it("the credit keeps the saturating integer guard: a tally past MAX_SAFE_INTEGER saturates", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.session.onSwitch("rollover", 400, false);
    r.session.award(Number.MAX_SAFE_INTEGER - 500 - r.session.getScore());
    expect(r.session.getScore()).toBe(Number.MAX_SAFE_INTEGER - 500);
    r.step(drainOf(FIRST_ID));
    finishBonus(r);
    expect(r.session.getScore()).toBe(Number.MAX_SAFE_INTEGER);
    expect(Number.isSafeInteger(r.session.getScore())).toBe(true);
  });

  it("reset: counters are zero on every new serve and on onStart, so nothing carries between balls or games", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    fillThreeRows(r);
    drainAndFinish(r); // ball 1: 3 rows
    r.step(drainOf(r.session.activeBallId)); // ball 2: nothing scored
    expect(r.session.getBonusTally().rows).toBe(0);
    expect(r.session.getBonusTotal()).toBe(0);
    finishBonus(r);
    fillThreeRows(r);
    drainAndFinish(r); // ball 3 ends the game with its counters
    expect(r.session.getState()).toBe("game-over");
    r.session.onStart();
    r.step(drainOf(r.session.activeBallId));
    expect(r.session.getBonusTally().rows).toBe(0);
    expect(r.session.getBonusTotal()).toBe(0);
  });

  it("switches outside play (game over, tilted, the tally itself) never count", () => {
    const r = makeRig(NO_SAVE);
    r.session.onSwitch("rollover", 400, true); // attract
    r.session.onStart();
    r.step(drainOf(FIRST_ID));
    r.session.onSwitch("rollover", 400, true); // during the tally
    expect(r.session.getBonusTotal()).toBe(0);
    finishBonus(r);
    r.step(drainOf(r.session.activeBallId));
    expect(r.session.getBonusTally().rows).toBe(0);
  });

  it("targets, spins and orbits count only with countParts, and nothing is multiplied with nobody attached", () => {
    const tallyOf = (options: GameSessionOptions) => {
      const r = makeRig({ ...NO_SAVE, ...options });
      r.session.onStart();
      fillThreeRows(r);
      for (const kind of ["target", "spinner", "orbit"] as const) r.session.onSwitch(kind, 0);
      r.step(drainOf(FIRST_ID));
      const { rows, places, multiplier, total } = r.session.getBonusTally();
      return { rows, places, multiplier, total };
    };
    const asBefore = { rows: 3, places: 3, multiplier: 1, total: 10_000 };
    expect(tallyOf({})).toEqual(asBefore);
    expect(tallyOf({ countParts: false })).toEqual(asBefore);
    expect(tallyOf({ countParts: true })).toEqual({
      rows: 6,
      places: 6,
      multiplier: 1,
      total: 13_100,
    });
  });

  it("getDrainCount() rises once per drain of the active ball, never for a stray id or a repeated event", () => {
    const r = makeRig(NO_SAVE);
    expect(r.session.getDrainCount()).toBe(0);
    r.session.onStart();
    r.step(drainOf(FIRST_ID + 99)); // stray id
    expect(r.session.getDrainCount()).toBe(0);
    r.step(drainOf(FIRST_ID), drainOf(FIRST_ID));
    expect(r.session.getDrainCount()).toBe(1);
    r.step(drainOf(-1)); // during the tally: no active ball
    expect(r.session.getDrainCount()).toBe(1);
    finishBonus(r);
    expect(r.session.getDrainCount()).toBe(1);
    drainAndFinish(r);
    expect(r.session.getDrainCount()).toBe(2);
  });

  it("getNudgeCount() rises only for accepted nudges and getLastNudgeDir() names the last accepted direction", () => {
    const r = makeRig(NO_SAVE);
    r.session.onNudge("up"); // game over: refused
    expect(r.session.getNudgeCount()).toBe(0);
    r.session.onStart();
    r.session.onNudge("right");
    expect(r.session.getNudgeCount()).toBe(1);
    expect(r.session.getLastNudgeDir()).toBe("right");
    r.session.onNudge("up"); // inside the cooldown: refused
    expect(r.session.getNudgeCount()).toBe(1);
    expect(r.session.getLastNudgeDir()).toBe("right");
    r.tick(NUDGE_COOLDOWN_STEPS);
    r.session.onNudge("up");
    expect(r.session.getNudgeCount()).toBe(2);
    expect(r.session.getLastNudgeDir()).toBe("up");
  });

  it("getBonusElapsed() is 0 outside the bonus state", () => {
    const r = makeRig(NO_SAVE);
    expect(r.session.getBonusElapsed()).toBe(0);
    r.session.onStart();
    r.tick(50);
    expect(r.session.getBonusElapsed()).toBe(0);
    expect(r.session.isBonusForfeit()).toBe(false);
  });
});

describe("GameSession ball save (plan 06-07 Task 1, PLSH-07, D-08, D-09)", () => {
  it("tracer: a drain inside the save window costs no ball: remove then add, still ball 1 and playing, one backstop save; the re-served ball's drain enters the bonus state", () => {
    const r = makeRig(); // production options: the save on
    r.session.onStart();
    expect(r.session.getSaveLampPhase()).toBe("steady");
    r.tick(10); // the spy ball is left of the chute: the timer starts and runs
    const gateBefore = r.gate.slice();

    r.step(drainOf(FIRST_ID));
    expect(r.session.getBall()).toBe(1);
    expect(r.session.getState()).toBe("playing");
    expect(r.calls).toEqual([
      { op: "add", spec: SPAWN },
      { op: "remove", id: FIRST_ID },
      { op: "add", spec: SPAWN },
    ]);
    expect(r.session.activeBallId).toBe(FIRST_ID + 1);
    expect(r.liveCount()).toBe(1);
    expect(r.session.getSaveCount()).toBe(1);
    expect(r.session.getLastSaveKind()).toBe("backstop");
    expect(r.session.getLastSaveStep()).toBe(10);
    expect(r.session.getDrainCount()).toBe(1);
    expect(r.gate).toEqual(gateBefore); // the flippers stayed on
    expect(r.session.getSaveLampPhase()).toBe("off");

    r.tick(10);
    r.step(drainOf(FIRST_ID + 1));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getSaveCount()).toBe(1);
    finishBonus(r);
    expect(r.session.getBall()).toBe(2);
  });
});

/** A spy-ball x inside the launch chute (the plunger lane centre). */
const IN_CHUTE_X = 3.15;

/** Start a game with the save on and tick once with the ball clear of the chute. */
function startSaved(r: Rig): void {
  r.session.onStart();
  r.tick(1); // spy balls at x = 0: the save timer starts
}

describe("GameSession ball save rules (plan 06-07 Task 2, PLSH-07, D-08, D-09, research A3, A4)", () => {
  it("one save per ball: a drain inside the window is saved, the re-served ball's drain enters the bonus state, and the next serve re-arms the save", () => {
    const r = makeRig();
    startSaved(r);
    r.step(drainOf(FIRST_ID));
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getSaveCount()).toBe(1);
    r.tick(1);
    r.step(drainOf(FIRST_ID + 1));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getSaveLampPhase()).toBe("off");
    finishBonus(r);
    expect(r.session.getBall()).toBe(2);
    expect(r.session.getSaveLampPhase()).toBe("steady"); // armed again, in the chute
    r.tick(1);
    r.step(drainOf(r.session.activeBallId));
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getBall()).toBe(2);
    expect(r.session.getSaveCount()).toBe(2);
  });

  it("a backstop is the same ball: bonus counts, inlane flags and the ball number carry over", () => {
    const r = makeRig();
    startSaved(r);
    r.session.onSwitch("lane", 500, false); // first switch: disarms the skill shot
    expect(r.session.getSkillPhase()).toBe("off");
    r.session.onSwitch("rollover", 400, false);
    r.session.onSwitch("rollover", 401, false);
    r.step(drainOf(FIRST_ID));
    expect(r.session.getSaveCount()).toBe(1);
    expect(r.session.getBall()).toBe(1);
    expect(r.session.isInlaneScored(500)).toBe(true);
    expect(r.session.getSkillPhase()).toBe("off");

    r.tick(1);
    r.step(drainOf(r.session.activeBallId));
    expect(r.session.getState()).toBe("bonus");
    const tally = r.session.getBonusTally();
    expect(tally.rows).toBe(2); // rollovers and inlanes from before the backstop
    expect(r.session.getBonusTotal()).toBe(2 * 1000 + 2000);
  });

  it("a backstop re-serve disarms an unresolved (frozen) skill shot: one attempt per ball (06-REVIEW IN-04)", () => {
    let phase: PlungerPhase = "idle";
    const r = makeRig({ plunger: { getPhase: () => phase } });
    r.session.onStart();
    expect(r.session.getSkillPhase()).toBe("rotating");
    phase = "charging";
    r.tick(1); // freezes the lane; spy balls at x = 0 start the save
    expect(r.session.getSkillPhase()).toBe("frozen");
    phase = "idle";
    r.tick(1);
    r.step(drainOf(FIRST_ID)); // drained without touching a scoring switch
    expect(r.session.getSaveCount()).toBe(1);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getSkillPhase()).toBe("off");
    expect(r.session.getSkillLitLane()).toBe(-1);
    r.tick(2);
    expect(r.session.getSkillPhase()).toBe("off");
    // A rollover on the re-served ball awards nothing.
    r.session.onSwitch("rollover", 400, false);
    expect(r.session.getSkillShotCount()).toBe(0);
    expect(r.session.getScore()).toBe(0);
  });

  it("a tilt disarms the save: a drain while tilted inside the window is a forfeit tally, not a save", () => {
    const r = makeRig();
    startSaved(r);
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    expect(r.session.getSaveLampPhase()).toBe("off");
    r.step(drainOf(FIRST_ID));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.isBonusForfeit()).toBe(true);
    expect(r.session.getSaveCount()).toBe(0);
  });

  it("a drain before the timer starts (ball still in the chute) is a real drain", () => {
    const r = makeRig();
    r.setBallX(IN_CHUTE_X);
    r.session.onStart();
    r.tick(100);
    expect(r.session.getSaveLampPhase()).toBe("steady");
    r.step(drainOf(FIRST_ID));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getSaveCount()).toBe(0);
  });

  it("a drain after the window timed out enters the bonus state", () => {
    const r = makeRig();
    startSaved(r);
    r.tick(BALL_SAVE_STEPS);
    expect(r.session.getSaveLampPhase()).toBe("off");
    r.step(drainOf(FIRST_ID));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getSaveCount()).toBe(0);
  });

  it("trySave(active) returns true once inside the window and records a kickback; a second call returns false", () => {
    const r = makeRig();
    startSaved(r);
    expect(r.session.trySave(FIRST_ID)).toBe(true);
    expect(r.session.getSaveCount()).toBe(1);
    expect(r.session.getLastSaveKind()).toBe("kickback");
    expect(r.session.getLastSaveStep()).toBe(1);
    expect(r.session.getSaveLampPhase()).toBe("steady"); // the grace still protects
    expect(r.session.trySave(FIRST_ID)).toBe(false);
    expect(r.session.getSaveCount()).toBe(1);
    expect(r.calls).toHaveLength(1); // a kickback touches no ball
  });

  it("trySave returns false and changes nothing for another id, while tilted, in game over, before the timer starts, or after a backstop", () => {
    // Another id.
    let r = makeRig();
    startSaved(r);
    expect(r.session.trySave(FIRST_ID + 99)).toBe(false);
    expect(r.session.trySave(-1)).toBe(false);
    expect(r.session.getSaveCount()).toBe(0);
    expect(r.session.trySave(FIRST_ID)).toBe(true); // still armed

    // Tilted.
    r = makeRig();
    startSaved(r);
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    expect(r.session.trySave(FIRST_ID)).toBe(false);

    // Game over (attract, and after the last ball).
    r = makeRig();
    expect(r.session.trySave(-1)).toBe(false);
    expect(r.session.trySave(FIRST_ID)).toBe(false);

    // Before the timer starts.
    r = makeRig();
    r.setBallX(IN_CHUTE_X);
    r.session.onStart();
    r.tick(10);
    expect(r.session.trySave(FIRST_ID)).toBe(false);
    expect(r.session.getSaveLampPhase()).toBe("steady");

    // After a backstop save of this ball.
    r = makeRig();
    startSaved(r);
    r.step(drainOf(FIRST_ID));
    r.tick(1);
    expect(r.session.trySave(r.session.activeBallId)).toBe(false);
    expect(r.session.getSaveCount()).toBe(1);
    expect(r.session.getLastSaveKind()).toBe("backstop");
  });

  it("trySave in the bonus state and in game over after the last ball returns false", () => {
    const r = makeRig(NO_SAVE);
    startAndDrain(r, BALLS_PER_GAME);
    expect(r.session.getState()).toBe("game-over");
    expect(r.session.trySave(-1)).toBe(false);
    const s = makeRig();
    s.session.onStart();
    s.setBallX(IN_CHUTE_X);
    s.step(drainOf(FIRST_ID)); // not started: a real drain
    expect(s.session.getState()).toBe("bonus");
    expect(s.session.trySave(-1)).toBe(false);
    expect(s.session.trySave(FIRST_ID)).toBe(false);
  });

  it("two drain events for the active id in one batch give one remove, one add and one save; a later drain for the replaced id changes nothing", () => {
    const r = makeRig();
    startSaved(r);
    r.step(drainOf(FIRST_ID), drainOf(FIRST_ID));
    expect(r.calls).toEqual([
      { op: "add", spec: SPAWN },
      { op: "remove", id: FIRST_ID },
      { op: "add", spec: SPAWN },
    ]);
    expect(r.session.getSaveCount()).toBe(1);
    expect(r.session.getDrainCount()).toBe(1);
    r.tick(1);
    r.step(drainOf(FIRST_ID)); // the replaced ball
    expect(r.calls).toHaveLength(3);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.activeBallId).toBe(FIRST_ID + 1);
    expect(r.session.getDrainCount()).toBe(1);
  });

  it("a kickback and a drain of the same ball on the same step keep the ball: remove then add, the ball unchanged, one save, reported as a backstop (the kick never reached a live ball, 06-REVIEW WR-02)", () => {
    const r = makeRig();
    startSaved(r);
    // The post kicker calls trySave during the step's dispatch; the drain is
    // delivered in the same batch, and service() follows.
    expect(r.session.trySave(FIRST_ID)).toBe(true);
    r.step(drainOf(FIRST_ID));
    expect(r.calls).toEqual([
      { op: "add", spec: SPAWN },
      { op: "remove", id: FIRST_ID },
      { op: "add", spec: SPAWN },
    ]);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getBall()).toBe(1);
    expect(r.session.getSaveCount()).toBe(1);
    // Read on the same step the presentation diffs it: no post flourish or
    // kick sparks for a ball that is now sitting on the plunger.
    expect(r.session.getLastSaveKind()).toBe("backstop");

    // The save is spent: the next drain of the re-served ball is real.
    r.tick(1);
    r.step(drainOf(r.session.activeBallId));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getSaveCount()).toBe(1);
  });

  it("a kickback followed by a drain of the kicked ball within KICKBACK_GRACE_STEPS is a backstop re-serve that counts once (06-REVIEW CR-01)", () => {
    const r = makeRig();
    startSaved(r);
    expect(r.session.trySave(FIRST_ID)).toBe(true); // kickback on step 1
    r.step();
    r.tick(KICKBACK_GRACE_STEPS); // step 1 + grace: the last step of the grace
    r.step(drainOf(FIRST_ID));
    expect(r.calls).toEqual([
      { op: "add", spec: SPAWN },
      { op: "remove", id: FIRST_ID },
      { op: "add", spec: SPAWN },
    ]);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getBall()).toBe(1);
    expect(r.session.getSaveCount()).toBe(1);
    expect(r.session.getLastSaveKind()).toBe("kickback");
    expect(r.session.getLastSaveStep()).toBe(1 + KICKBACK_GRACE_STEPS);

    // The grace is used up: the re-served ball's drain is real.
    r.tick(1);
    r.step(drainOf(r.session.activeBallId));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getSaveCount()).toBe(1);
  });

  it("a lost ball clears getLastSkillStep() so SKILL SHOT never outlives the ball that made it (06-REVIEW IN-01)", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.tick(5);
    const lit = r.session.getSkillLitLane();
    r.session.onSwitch("rollover", lit, false);
    expect(r.session.getSkillShotCount()).toBe(1);
    expect(r.session.getLastSkillStep()).toBe(5);
    r.step(drainOf(FIRST_ID));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getLastSkillStep()).toBe(-1);
    expect(r.session.getSkillShotCount()).toBe(1); // the ladder is per game
    expect(r.session.getLastSkillValue()).toBeGreaterThan(0);
  });

  it("a lost ball and a new game clear getLastSaveStep() so BALL SAVED never outlives the saved ball (06-REVIEW WR-01)", () => {
    const r = makeRig();
    startSaved(r);
    r.step(drainOf(FIRST_ID)); // backstop save on step 1
    expect(r.session.getLastSaveStep()).toBe(1);
    r.tick(1);
    r.step(drainOf(r.session.activeBallId)); // the re-served ball is lost
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getLastSaveStep()).toBe(-1);
    expect(r.session.getSaveCount()).toBe(1);

    const g = makeRig();
    startSaved(g);
    expect(g.session.trySave(FIRST_ID)).toBe(true);
    nudgeTimes(g, 4); // tilt: the drain is a forfeit, the grace is over
    g.step(drainOf(FIRST_ID));
    expect(g.session.getLastSaveStep()).toBe(-1);
  });

  it("a kickback late in the window keeps the KICKBACK_GRACE_STEPS floor: a drain on its last step is re-served, one step later it is real", () => {
    // The timer starts on step 1 (remaining 840) and would time out on step
    // 841; a kick on step 800 has 41 window steps left, under the 240 floor.
    for (const [drainStep, saved] of [
      [800 + KICKBACK_GRACE_STEPS, true],
      [800 + KICKBACK_GRACE_STEPS + 1, false],
    ] as const) {
      const r = makeRig();
      startSaved(r);
      r.tick(799);
      expect(r.session.getStep()).toBe(800);
      expect(r.session.trySave(FIRST_ID)).toBe(true);
      r.step();
      r.tick(drainStep - 800);
      r.step(drainOf(FIRST_ID));
      expect(r.session.getState()).toBe(saved ? "playing" : "bonus");
      expect(r.session.getBall()).toBe(1);
      expect(r.session.getSaveCount()).toBe(1);
    }
  });

  it("a kickback never makes a drain inside the original save window cost the ball: the grace runs to the window's end, past KICKBACK_GRACE_STEPS (06-REVIEW CR-01)", () => {
    // Without a kick, the save started on step 1 backstops a drain through
    // step BALL_SAVE_STEPS and times out on the step after (the parity case).
    const lastWindowStep = BALL_SAVE_STEPS;
    const plain = makeRig();
    startSaved(plain);
    plain.tick(lastWindowStep - 1);
    plain.step(drainOf(FIRST_ID));
    expect(plain.session.getState()).toBe("playing");
    expect(plain.session.getSaveCount()).toBe(1);

    // Kick at window step 100 (session step 101), then drain the kicked ball
    // after the 240-step grace floor but inside the window, on the window's
    // last step, and one step past it.
    const kickStep = 101;
    for (const [drainStep, saved] of [
      [kickStep + 600, true],
      [lastWindowStep, true],
      [lastWindowStep + 1, false],
    ] as const) {
      expect(drainStep - kickStep).toBeGreaterThan(KICKBACK_GRACE_STEPS);
      const r = makeRig();
      startSaved(r);
      r.tick(kickStep - 1);
      expect(r.session.getStep()).toBe(kickStep);
      expect(r.session.trySave(FIRST_ID)).toBe(true);
      r.step();
      r.tick(drainStep - kickStep);
      r.step(drainOf(FIRST_ID));
      expect(r.session.getBall()).toBe(1);
      expect(r.session.getSaveCount()).toBe(1);
      if (saved) {
        // No ball lost: remove then add, same ball, still playing, counted
        // once as the kickback.
        expect(r.session.getState()).toBe("playing");
        expect(r.calls).toEqual([
          { op: "add", spec: SPAWN },
          { op: "remove", id: FIRST_ID },
          { op: "add", spec: SPAWN },
        ]);
        expect(r.session.getLastSaveKind()).toBe("kickback");
        expect(r.session.getLastSaveStep()).toBe(drainStep);
        // The grace is used up: the re-served ball's drain is real.
        r.tick(1);
        r.step(drainOf(r.session.activeBallId));
        expect(r.session.getState()).toBe("bonus");
      } else {
        expect(r.session.getState()).toBe("bonus");
      }
    }
  });

  it("a tilt ends the kickback grace: the tilted drain is a forfeit, and the next ball's unstarted-save drain inside the old grace is real", () => {
    const r = makeRig();
    startSaved(r);
    expect(r.session.trySave(FIRST_ID)).toBe(true); // kickback on step 1
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    r.step(drainOf(FIRST_ID));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.isBonusForfeit()).toBe(true);
    finishBonus(r);
    expect(r.session.getBall()).toBe(2);
    expect(r.session.getStep()).toBeLessThanOrEqual(1 + KICKBACK_GRACE_STEPS);
    r.setBallX(IN_CHUTE_X); // ball 2's save never starts
    r.step(drainOf(r.session.activeBallId));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getBall()).toBe(2);
    expect(r.session.getSaveCount()).toBe(1);
  });

  it("getSaveLampPhase() mirrors the save while playing and is off in game over, tilted and bonus", () => {
    const r = makeRig();
    expect(r.session.getSaveLampPhase()).toBe("off"); // attract
    startSaved(r);
    expect(r.session.getSaveLampPhase()).toBe("steady");
    r.tick(BALL_SAVE_STEPS - BALL_SAVE_BLINK_STEPS - 1);
    expect(r.session.getSaveLampPhase()).toBe("steady");
    r.tick(1);
    expect(r.session.getSaveLampPhase()).toBe("blink");
    r.tick(BALL_SAVE_BLINK_STEPS);
    expect(r.session.getSaveLampPhase()).toBe("off"); // timed out

    const t = makeRig();
    startSaved(t);
    nudgeTimes(t, 4);
    expect(t.session.getState()).toBe("tilted");
    expect(t.session.getSaveLampPhase()).toBe("off");
    t.step(drainOf(FIRST_ID));
    expect(t.session.getState()).toBe("bonus");
    expect(t.session.getSaveLampPhase()).toBe("off");

    const g = makeRig(NO_SAVE);
    startAndDrain(g, BALLS_PER_GAME);
    expect(g.session.getState()).toBe("game-over");
    expect(g.session.getSaveLampPhase()).toBe("off");
  });

  it("the save lamp stays lit through the kickback grace: steady, then blink, then off once it ends (06-REVIEW IN-02)", () => {
    // Kick on step 1: the grace runs through step BALL_SAVE_STEPS, the
    // original window's last step.
    const r = makeRig();
    startSaved(r);
    expect(r.session.trySave(FIRST_ID)).toBe(true);
    expect(r.session.getSaveLampPhase()).toBe("steady");
    r.tick(BALL_SAVE_STEPS - BALL_SAVE_BLINK_STEPS - 2); // 241 grace steps follow
    expect(r.session.getSaveLampPhase()).toBe("steady");
    r.tick(1); // 240 follow
    expect(r.session.getSaveLampPhase()).toBe("blink");
    r.tick(BALL_SAVE_BLINK_STEPS); // the grace's last step
    expect(r.session.getStep()).toBe(BALL_SAVE_STEPS);
    expect(r.session.getSaveLampPhase()).toBe("blink");
    r.tick(1);
    expect(r.session.getSaveLampPhase()).toBe("off");

    // Kick on step 800 (41 window steps left): the floor governs and the lamp
    // blinks from the kick to the floor's last step.
    const late = makeRig();
    startSaved(late);
    late.tick(799);
    expect(late.session.getSaveLampPhase()).toBe("blink");
    expect(late.session.trySave(FIRST_ID)).toBe(true);
    expect(late.session.getSaveLampPhase()).toBe("blink");
    late.tick(KICKBACK_GRACE_STEPS);
    expect(late.session.getSaveLampPhase()).toBe("blink");
    late.tick(1);
    expect(late.session.getSaveLampPhase()).toBe("off");

    // A grace re-serve ends the grace: the lamp goes off.
    const used = makeRig();
    startSaved(used);
    expect(used.session.trySave(FIRST_ID)).toBe(true);
    used.tick(10);
    used.step(drainOf(FIRST_ID));
    expect(used.session.getState()).toBe("playing");
    expect(used.session.getSaveLampPhase()).toBe("off");
  });

  it("the save is disarmed in game over after the last ball: onStart re-arms it", () => {
    const r = makeRig();
    r.setBallX(IN_CHUTE_X); // never start the timer: every drain is real
    startAndDrain(r, BALLS_PER_GAME);
    expect(r.session.getState()).toBe("game-over");
    expect(r.session.getSaveCount()).toBe(0);
    r.setBallX(0);
    r.session.onStart();
    expect(r.session.getSaveLampPhase()).toBe("steady");
    r.tick(1);
    r.step(drainOf(r.session.activeBallId));
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getSaveCount()).toBe(1);
  });
});

describe("GameSession isBallOnPlunger (06.4.1.1 D-02, D-04)", () => {
  it("is false before onStart, even with a resting ball that carries the NO_BALL id (06.4.1.1-REVIEW IN-01)", () => {
    // Before onStart() no spy ball exists, so without this ball the loop in
    // findBall() falls through and the case never reached the
    // NO_BALL guard. -1 is the only id that can match activeBallId while no
    // ball is in play, so this resting ball at SPAWN pins the guard itself.
    const r = makeRig(NO_SAVE, [-1]);
    r.setBallX(SPAWN.x);
    r.setBallY(SPAWN.y);
    r.setBallVx(0);
    expect(r.session.activeBallId).toBe(-1);
    r.tick(2 * PLUNGER_HINT_SETTLE_STEPS);
    expect(r.session.isBallOnPlunger()).toBe(false);
  });

  it("is true once the served ball has rested at SPAWN for PLUNGER_HINT_SETTLE_STEPS ticks (06.4.1.1 D-10)", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.setBallX(SPAWN.x);
    r.setBallY(SPAWN.y);
    r.setBallVx(0);
    expect(r.session.isBallOnPlunger()).toBe(false);
    r.tick(PLUNGER_HINT_SETTLE_STEPS);
    expect(r.session.isBallOnPlunger()).toBe(true);
  });

  it("is false while the ball moves (vx 1) and out of the zone (y 0), over PLUNGER_HINT_SETTLE_STEPS ticks (D-10)", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.setBallX(SPAWN.x);
    r.setBallY(SPAWN.y);
    r.setBallVx(1);
    r.tick(PLUNGER_HINT_SETTLE_STEPS);
    expect(r.session.isBallOnPlunger()).toBe(false);
    r.setBallVx(0);
    r.setBallY(0);
    r.tick(PLUNGER_HINT_SETTLE_STEPS);
    expect(r.session.isBallOnPlunger()).toBe(false);
  });

  it("is false at every serve and true after the settle, balls 1-3, false in the bonus tally (D-04, D-10)", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.setBallX(SPAWN.x);
    r.setBallY(SPAWN.y);
    expect(r.session.isBallOnPlunger()).toBe(false);
    r.tick(PLUNGER_HINT_SETTLE_STEPS);
    expect(r.session.isBallOnPlunger()).toBe(true);
    for (const next of [2, 3]) {
      r.step(drainOf(r.session.activeBallId));
      expect(r.session.getState()).toBe("bonus");
      expect(r.session.isBallOnPlunger()).toBe(false);
      finishBonus(r);
      expect(r.session.getState()).toBe("playing");
      expect(r.session.getBall()).toBe(next);
      expect(r.session.isBallOnPlunger(), `ball ${next} at the serve`).toBe(false);
      r.tick(PLUNGER_HINT_SETTLE_STEPS);
      expect(r.session.isBallOnPlunger(), `ball ${next} after the settle`).toBe(true);
    }
  });

  it("is pure: 100 reads change no world call, impulse, gate value or step", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    r.setBallX(SPAWN.x);
    r.setBallY(SPAWN.y);
    const calls = r.calls.length;
    const impulses = r.impulses.length;
    const gate = r.gate.length;
    const step = r.session.getStep();
    for (let i = 0; i < 100; i++) r.session.isBallOnPlunger();
    expect(r.calls.length).toBe(calls);
    expect(r.impulses.length).toBe(impulses);
    expect(r.gate.length).toBe(gate);
    expect(r.session.getStep()).toBe(step);
  });
});

/**
 * The bar hint's settle window (06.4.1.1 D-10, 06.4.1.1-REVIEW CR-01): the
 * ready signal waits PLUNGER_HINT_SETTLE_STEPS consecutive resting ticks, so a
 * bounce apex (at most 3 resting ticks on the real table) never reads true. The
 * spy ball sits at SPAWN, inside PLUNGER_ZONE, with vx 0 unless a case moves it.
 */
describe("GameSession isBallOnPlunger settle window (06.4.1.1 D-10, CR-01)", () => {
  /** The longest bounce-apex rest window in the 06.4.1.1-REVIEW CR-01 trace, in ticks. */
  const CR01_MAX_APEX_TICKS = 3;

  /** A started game with the served spy ball at rest at SPAWN. */
  function servedAtSpawn(options: GameSessionOptions = NO_SAVE): Rig {
    const r = makeRig(options);
    r.session.onStart();
    r.setBallX(SPAWN.x);
    r.setBallY(SPAWN.y);
    r.setBallVx(0);
    return r;
  }

  it("boundary: false after PLUNGER_HINT_SETTLE_STEPS - 1 resting ticks, true after one more (D-10)", () => {
    const r = servedAtSpawn();
    r.tick(PLUNGER_HINT_SETTLE_STEPS - 1);
    expect(r.session.isBallOnPlunger()).toBe(false);
    r.tick(1);
    expect(r.session.isBallOnPlunger()).toBe(true);
  });

  it("live term: once true, a moving ball reads false before the next tick (D-10)", () => {
    const r = servedAtSpawn();
    r.tick(PLUNGER_HINT_SETTLE_STEPS);
    expect(r.session.isBallOnPlunger()).toBe(true);
    r.setBallVx(1);
    expect(r.session.isBallOnPlunger()).toBe(false);
  });

  it("restart: one moving tick restarts the count (D-10)", () => {
    const r = servedAtSpawn();
    r.tick(PLUNGER_HINT_SETTLE_STEPS);
    expect(r.session.isBallOnPlunger()).toBe(true);
    r.setBallVx(1);
    r.tick(1);
    r.setBallVx(0);
    r.tick(PLUNGER_HINT_SETTLE_STEPS - 1);
    expect(r.session.isBallOnPlunger()).toBe(false);
    r.tick(1);
    expect(r.session.isBallOnPlunger()).toBe(true);
  });

  it("apex windows: 20 rest windows of PLUNGER_HINT_SETTLE_STEPS - 1 ticks, and of the CR-01 apex length, never read true (D-10)", () => {
    const r = servedAtSpawn();
    // The window's own edge, then the longest bounce apex on the real table
    // (06.4.1.1-REVIEW CR-01 trace: 3 resting ticks), which pins the settle
    // window above the apex length independent of the constant's value.
    for (const restTicks of [PLUNGER_HINT_SETTLE_STEPS - 1, CR01_MAX_APEX_TICKS]) {
      for (let cycle = 0; cycle < 20; cycle++) {
        r.setBallVx(0);
        for (let i = 0; i < restTicks; i++) {
          r.tick(1);
          expect(
            r.session.isBallOnPlunger(),
            `window ${restTicks} cycle ${cycle} rest tick ${i}`,
          ).toBe(false);
        }
        r.setBallVx(1);
        r.tick(1);
        expect(r.session.isBallOnPlunger(), `window ${restTicks} cycle ${cycle} moving tick`).toBe(
          false,
        );
      }
    }
  });

  it("reads do not count: 100 reads leave it false and change nothing (D-10)", () => {
    const r = servedAtSpawn();
    r.tick(PLUNGER_HINT_SETTLE_STEPS - 1);
    const calls = r.calls.length;
    const impulses = r.impulses.length;
    const gate = r.gate.length;
    const step = r.session.getStep();
    for (let i = 0; i < 100; i++) expect(r.session.isBallOnPlunger()).toBe(false);
    expect(r.calls.length).toBe(calls);
    expect(r.impulses.length).toBe(impulses);
    expect(r.gate.length).toBe(gate);
    expect(r.session.getStep()).toBe(step);
    r.tick(1);
    expect(r.session.isBallOnPlunger()).toBe(true);
  });

  it("re-serve restarts the count: a backstopped drain reads false until a fresh settle (D-10)", () => {
    const r = makeRig(); // the default save
    r.setBallX(0);
    r.session.onStart();
    r.tick(1); // the ball left the chute: the save starts
    r.setBallX(SPAWN.x);
    r.setBallY(SPAWN.y);
    r.setBallVx(0);
    r.tick(PLUNGER_HINT_SETTLE_STEPS);
    expect(r.session.isBallOnPlunger()).toBe(true);
    const before = r.session.activeBallId;
    r.step(drainOf(before));
    expect(r.session.getState()).toBe("playing");
    expect(r.session.activeBallId).not.toBe(before);
    expect(r.session.getSaveCount()).toBe(1);
    expect(r.session.isBallOnPlunger()).toBe(false);
    r.tick(PLUNGER_HINT_SETTLE_STEPS - 1);
    expect(r.session.isBallOnPlunger()).toBe(false);
    r.tick(1);
    expect(r.session.isBallOnPlunger()).toBe(true);
  });
});

/**
 * The list of balls the session tracks (09 D-20). The spy world holds one ball at a time;
 * the comparison with the real table runs in the scripted game.
 */
describe("GameSession ball list (09-12, D-20)", () => {
  /** x (m) at which a ball has just cleared the chute, and one that has not: the save's test. */
  const CLEAR_X = CHUTE_X - BALL_RADIUS_M - 1e-9;
  const NOT_CLEAR_X = CHUTE_X - BALL_RADIUS_M;

  it("holds one ball from the serve to its drain, and none in the tally or in game over", () => {
    const r = makeRig(NO_SAVE);
    expect(r.session.getBallCount()).toBe(0);
    r.session.onStart();
    for (let ball = 1; ball <= BALLS_PER_GAME; ball++) {
      const id = r.session.activeBallId;
      expect(r.session.getBallCount()).toBe(1);
      expect(r.session.getBallRole(id)).toBe("plunger");
      r.step(drainOf(id));
      expect(r.session.getBallCount()).toBe(0);
      expect(r.session.getBallRole(id)).toBeNull();
      finishBonus(r);
    }
    expect(r.session.getState()).toBe("game-over");
    expect(r.session.getBallCount()).toBe(0);
  });

  it("a ball is on the plunger until it clears the chute, and again once it rests there", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    const role = (): string | null => r.session.getBallRole(FIRST_ID);
    const tickAt = (x: number, y: number, vx: number): string | null => {
      r.setBallX(x);
      r.setBallY(y);
      r.setBallVx(vx);
      r.tick(1);
      return role();
    };
    expect(role()).toBe("plunger");
    expect(tickAt(SPAWN.x, 2, 1), "on its way up the chute").toBe("plunger");
    expect(tickAt(NOT_CLEAR_X, 0.5, 1), "touching the chute wall's line").toBe("plunger");
    expect(tickAt(CLEAR_X, 0.5, 1), "clear of the chute").toBe("inPlay");
    expect(tickAt(SPAWN.x, SPAWN.y, 1), "back down, still moving").toBe("inPlay");
    expect(tickAt(SPAWN.x, SPAWN.y, 0), "at rest on the plunger").toBe("plunger");
    expect(tickAt(SPAWN.x, SPAWN.y, 1), "launched again").toBe("plunger");
  });

  it("a re-serve swaps the ball in the list, and the new one is on the plunger", () => {
    const r = makeRig(); // the default save
    r.session.onStart();
    r.tick(1); // the ball left the chute: the save starts
    expect(r.session.getBallRole(FIRST_ID)).toBe("inPlay");
    r.step(drainOf(FIRST_ID));
    expect(r.session.getBallCount()).toBe(1);
    expect(r.session.getBallRole(FIRST_ID)).toBeNull();
    expect(r.session.getBallRole(FIRST_ID + 1)).toBe("plunger");
  });

  it("a nudge pushes every ball on the table in getBalls() order, also one that is not in the list", () => {
    const r = makeRig(NO_SAVE, [77, 5]);
    r.session.onStart();
    r.session.onNudge("left");
    expect(r.session.getBallCount()).toBe(1);
    expect(r.impulses).toEqual([
      { id: FIRST_ID, ix: NUDGE_J, iy: 0 },
      { id: 77, ix: NUDGE_J, iy: 0 },
      { id: 5, ix: NUDGE_J, iy: 0 },
    ]);
  });

  it("never lists a ball that somebody else put on the table", () => {
    const r = makeRig(NO_SAVE, [77]);
    r.session.onStart();
    r.tick(10);
    r.step(drainOf(77));
    expect(r.session.getBallCount()).toBe(1);
    expect(r.session.getBallRole(77)).toBeNull();
    expect(r.session.getState()).toBe("playing");
    expect(r.calls).toEqual([{ op: "add", spec: SPAWN }]);
  });
});

/**
 * A ball in the saucer (09-16, D-19, D-20). The saucer itself is tested in
 * table-targets.test.ts; here only its two calls to the session.
 */
describe("GameSession with a held ball (09-16, D-20)", () => {
  const HELD_ID = FIRST_ID;
  const SECOND_ID = FIRST_ID + 1;
  const SEARCH = { ballSaveSteps: 0, ballSearchSteps: 5 };
  /** More steps than the search needs for its kicks and the give-up. */
  const WHOLE_SEARCH = 5 * (BALL_SEARCH_KICKS + 2);

  /** A started game whose balls lie still in the open field, the first one held. */
  function holding(options: GameSessionOptions = SEARCH, balls: 1 | 2 = 1): Rig {
    const r = makeRig(options);
    r.setBallX(RESERVED_SPACE.saucer.center.x);
    r.setBallY(RESERVED_SPACE.saucer.center.y);
    r.session.onStart();
    if (balls === 2) (r.session as unknown as { feedBall(): void }).feedBall();
    r.tick(1);
    r.session.onHold(HELD_ID);
    return r;
  }

  const tiltIt = (r: Rig): void => {
    for (let i = 0; r.session.getState() === "playing"; i++) {
      if (i > 10) throw new Error("no tilt after 10 nudges");
      if (i > 0) r.tick(NUDGE_COOLDOWN_STEPS);
      r.session.onNudge("left");
    }
  };

  it("has the role held until the release, counts as a ball, and is in play again after it", () => {
    const r = holding();
    r.tick(200);
    expect(r.session.getBallRole(HELD_ID)).toBe("held");
    expect(r.session.getBallCount()).toBe(1);
    expect(r.session.activeBallId).toBe(HELD_ID);
    r.session.onRelease(HELD_ID);
    expect(r.session.getBallRole(HELD_ID)).toBe("inPlay");
    expect(r.session.getBallCount()).toBe(1);
  });

  it("a ball that is not tracked gets no role, in any state", () => {
    const r = makeRig(NO_SAVE, [77]);
    r.session.onHold(77); // attract
    r.session.onStart();
    r.session.onHold(77);
    expect(r.session.getBallRole(77)).toBeNull();
    expect(r.session.getBallCount()).toBe(1);
  });

  it("a nudge counts but does not push it; every other ball is pushed", () => {
    const r = holding(SEARCH, 2);
    r.session.onNudge("left");
    expect(r.session.getNudgeCount()).toBe(1);
    expect(r.session.getTiltLevel()).toBeGreaterThan(0);
    expect(r.impulses.map((i) => i.id)).toEqual([SECOND_ID]);
  });

  it("the ball search of a tilted table neither kicks it nor gives it up", () => {
    const r = holding();
    tiltIt(r);
    r.impulses.length = 0;
    for (let i = 0; i < WHOLE_SEARCH; i++) {
      r.tick(1);
      r.step();
    }
    expect(r.impulses).toEqual([]);
    expect(r.session.getBallSearchCount()).toBe(0);
    expect(r.session.getGiveUpCount()).toBe(0);
    expect(r.session.getState()).toBe("tilted");
    // Sent off and still again, it is searched like any other ball.
    r.session.onRelease(HELD_ID);
    r.tick(5);
    expect(r.session.getBallSearchCount()).toBe(1);
  });

  it("the search gives up a stuck ball beside it, and the turn goes on with the held one", () => {
    const r = holding(SEARCH, 2);
    tiltIt(r);
    r.impulses.length = 0;
    for (let i = 0; i < WHOLE_SEARCH; i++) {
      r.tick(1);
      r.step();
    }
    expect(r.impulses.map((i) => i.id)).toEqual(
      Array.from({ length: BALL_SEARCH_KICKS }, () => SECOND_ID),
    );
    expect(r.session.getGiveUpCount()).toBe(1);
    expect(r.session.getBallCount()).toBe(1);
    expect(r.session.getBallRole(HELD_ID)).toBe("held");
    expect(r.session.getState()).toBe("tilted");
  });

  it("activeBallId is the ball in play beside it, not the held one that came first", () => {
    expect(holding(SEARCH, 2).session.activeBallId).toBe(SECOND_ID);
  });
});

/**
 * The clocks of the ball save while a ball is held (09-17, D-19). A hold is 120 ticks between
 * the two calls of the saucer, because the eject comes after the 120th tick.
 */
describe("GameSession: the clocks stand still while a ball is held (09-17, D-19)", () => {
  const HELD_ID = FIRST_ID;
  const SECOND_ID = FIRST_ID + 1;
  const HOLD = 120;

  /** Hold ball `id` for 120 steps. Returns the save lamp's phases seen, before it included. */
  function hold(r: Rig, id: BallId = HELD_ID): Set<string> {
    const seen = new Set<string>([r.session.getSaveLampPhase()]);
    r.session.onHold(id);
    for (let i = 0; i < HOLD; i++) {
      r.tick(1);
      seen.add(r.session.getSaveLampPhase());
    }
    r.session.onRelease(id);
    return seen;
  }

  /** A game whose save has `left` steps to go. */
  function savedFor(left: number): Rig {
    const r = makeRig({ ballSaveSteps: 400 });
    startSaved(r);
    r.tick(400 - left);
    return r;
  }

  it.each([
    [300, "steady"],
    [241, "steady"],
    [240, "blink"],
    [1, "blink"],
  ])(
    "a save with %d steps left has as many left at the eject, and its lamp stays %s",
    (left, lamp) => {
      const r = savedFor(left);
      expect([...hold(r)]).toEqual([lamp]);
      r.tick(left - 1);
      expect(r.session.getSaveLampPhase()).toBe("blink");
      r.tick(1);
      expect(r.session.getSaveLampPhase()).toBe("off");
    },
  );

  it("the save still brings the ball back on its last step after the hold, and not on the next", () => {
    for (const [ticks, saves] of [
      [299, 1],
      [300, 0],
    ] as const) {
      const r = savedFor(300);
      hold(r);
      r.tick(ticks);
      r.step(drainOf(HELD_ID));
      expect(r.session.getSaveCount(), `drain on tick ${ticks}`).toBe(saves);
      expect(r.session.getState()).toBe(saves === 1 ? "playing" : "bonus");
    }
  });

  it("a kickback grace with 200 steps left covers a drain on step 200 after the eject, not on 201", () => {
    for (const [ticks, reserves] of [
      [200, 1],
      [201, 0],
    ] as const) {
      const r = makeRig({ ballSaveSteps: 100 });
      startSaved(r);
      expect(r.session.trySave(HELD_ID)).toBe(true);
      r.tick(KICKBACK_GRACE_STEPS - 200);
      expect([...hold(r)]).toEqual(["blink"]);
      r.tick(ticks);
      r.step(drainOf(HELD_ID));
      expect(r.session.getReserveCount(), `drain on tick ${ticks}`).toBe(reserves);
      expect(r.session.getSaveCount()).toBe(1);
    }
  });

  it("a grace that has run out does not come back with a hold", () => {
    const r = makeRig({ ballSaveSteps: 100 });
    startSaved(r);
    r.session.trySave(HELD_ID);
    r.tick(KICKBACK_GRACE_STEPS + 1);
    expect([...hold(r)]).toEqual(["off"]);
    r.step(drainOf(HELD_ID));
    expect(r.session.getReserveCount()).toBe(0);
  });

  it("with another ball in play both clocks run on: they protect that one", () => {
    const twoBalls = (): Rig => {
      const r = makeRig({ ballSaveSteps: 100 });
      r.session.onStart();
      (r.session as unknown as { feedBall(): void }).feedBall();
      r.tick(1);
      return r;
    };
    const save = twoBalls();
    hold(save);
    expect(save.session.getSaveLampPhase()).toBe("off");

    const grace = twoBalls();
    expect(grace.session.trySave(SECOND_ID)).toBe(true);
    grace.tick(KICKBACK_GRACE_STEPS - HOLD + 1);
    hold(grace);
    expect(grace.session.getSaveLampPhase()).toBe("off");
  });

  it("a nudge pushes a ball that nobody tracks and not the held one, and fills the tilt meter", () => {
    const r = makeRig(NO_SAVE, [77]);
    startSaved(r);
    r.session.onHold(HELD_ID);
    const level = r.session.getTiltLevel();
    r.session.onNudge("up");
    expect(r.session.getNudgeCount()).toBe(1);
    expect(r.session.getTiltLevel()).toBeGreaterThan(level);
    expect(r.impulses.map((i) => i.id)).toEqual([77]);
  });
});

/**
 * The two questions of 10 D-11, asked at every place a ball can be. The list of balls answers
 * both. "Held" also stops the spinner's light, the clock of the missions stops more often.
 */
describe("GameSession: is a ball held, and does the mission clock run (10 D-10, D-11)", () => {
  const BALL = FIRST_ID;
  const IN_FIELD = { x: 1.4, y: 2 };
  const asked = (r: Rig) => ({
    held: r.session.isBallHeld(),
    runs: r.session.isMissionClockRunning(),
  });
  const NEITHER = { held: false, runs: false };
  const RUNS = { held: false, runs: true };
  const HELD = { held: true, runs: false };

  /** Put every ball at (x, y), moving unless `still`, and let one tick see it there. */
  function tickAt(r: Rig, { x, y }: { x: number; y: number }, still = false): void {
    r.setBallX(x);
    r.setBallY(y);
    r.setBallVx(still ? 0 : 1);
    r.tick(1);
  }

  /** A started game with its ball in the field. */
  function inPlay(options: GameSessionOptions = NO_SAVE, extra: readonly BallId[] = []): Rig {
    const r = makeRig(options, extra);
    r.session.onStart();
    tickAt(r, IN_FIELD);
    return r;
  }

  it("neither before the first game, in the tally or after the last ball", () => {
    const r = makeRig(NO_SAVE);
    expect(asked(r)).toEqual(NEITHER);
    r.session.onStart();
    for (let ball = 1; ball <= BALLS_PER_GAME; ball++) {
      tickAt(r, IN_FIELD);
      expect(asked(r)).toEqual(RUNS);
      r.step(drainOf(r.session.activeBallId));
      expect(r.session.getState()).toBe("bonus");
      expect(asked(r)).toEqual(NEITHER);
      finishBonus(r);
    }
    expect(r.session.getState()).toBe("game-over");
    expect(asked(r)).toEqual(NEITHER);
  });

  it("the clock stands on the plunger and on the way up the chute, and runs once it is clear", () => {
    const r = makeRig(NO_SAVE);
    r.session.onStart();
    expect(asked(r)).toEqual(NEITHER);
    tickAt(r, SPAWN, true);
    expect(asked(r), "at rest on the plunger").toEqual(NEITHER);
    tickAt(r, { x: SPAWN.x, y: 2 });
    expect(asked(r), "on its way up").toEqual(NEITHER);
    tickAt(r, { x: CHUTE_X - BALL_RADIUS_M, y: 0.5 });
    expect(asked(r), "still touching the line of the chute wall").toEqual(NEITHER);
    tickAt(r, { x: CHUTE_X - BALL_RADIUS_M - 1e-9, y: 0.5 });
    expect(asked(r), "clear of the chute").toEqual(RUNS);
  });

  it("a ball in play that falls back into the open chute keeps it running until it rests", () => {
    const r = inPlay();
    tickAt(r, { x: SPAWN.x, y: 2 });
    expect(asked(r), "falling").toEqual(RUNS);
    tickAt(r, SPAWN);
    expect(asked(r), "bouncing on the plunger").toEqual(RUNS);
    tickAt(r, SPAWN, true);
    expect(asked(r), "at rest").toEqual(NEITHER);
  });

  it("the clock stands after a re-serve until the ball has cleared the chute again", () => {
    const r = inPlay({}); // the default save, started by the ball in the field
    r.step(drainOf(BALL));
    expect(r.session.getReserveCount()).toBe(1);
    expect(asked(r)).toEqual(NEITHER);
    tickAt(r, SPAWN, true);
    expect(asked(r)).toEqual(NEITHER);
    tickAt(r, { x: SPAWN.x, y: 2 });
    expect(asked(r)).toEqual(NEITHER);
    tickAt(r, IN_FIELD);
    expect(asked(r)).toEqual(RUNS);
  });

  it("a ball is held from onHold() to onRelease(), and the clock stands for just that time", () => {
    const r = inPlay();
    r.session.onHold(BALL);
    for (let i = 0; i < 120; i++) {
      expect(asked(r)).toEqual(HELD);
      r.tick(1);
    }
    expect(asked(r)).toEqual(HELD);
    r.session.onRelease(BALL);
    expect(asked(r)).toEqual(RUNS);
  });

  it("a tilt stops the clock for the rest of the ball, and a held ball stays held", () => {
    const r = inPlay();
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    expect(asked(r)).toEqual(NEITHER);
    r.session.onHold(BALL);
    expect(asked(r)).toEqual(HELD);
    r.session.onRelease(BALL);
    expect(asked(r)).toEqual(NEITHER);
  });

  it("a ball the session does not track is never held", () => {
    const r = inPlay(NO_SAVE, [77]);
    r.session.onHold(77);
    expect(asked(r)).toEqual(RUNS);
  });

  it("a held ball stops the clock for a second one in play, and one on the plunger does not", () => {
    const r = inPlay();
    (r.session as unknown as { feedBall(): void }).feedBall();
    expect(r.session.getBallRole(BALL + 1)).toBe("plunger");
    expect(asked(r)).toEqual(RUNS);
    r.tick(1);
    expect(r.session.getBallRole(BALL + 1)).toBe("inPlay");
    r.session.onHold(BALL);
    expect(asked(r)).toEqual(HELD);
  });
});

/**
 * What the list is for: more than one ball (09 D-20). The game never feeds a second ball, so
 * these cases call the session's private `feedBall()` to get one.
 */
describe("GameSession with a second ball in the list (09-12, D-20)", () => {
  const SECOND_ID = FIRST_ID + 1;

  /** A started game with two balls, both at x 0 and y 0, clear of the chute after a tick. */
  function twoBalls(options: GameSessionOptions = NO_SAVE): Rig {
    const r = makeRig(options);
    r.session.onStart();
    (r.session as unknown as { feedBall(): void }).feedBall();
    expect(r.session.getBallCount()).toBe(2);
    return r;
  }

  const removed = (r: Rig): BallId[] => r.calls.flatMap((c) => (c.op === "remove" ? [c.id] : []));

  it("the turn goes on while a ball is left and ends with the last one", () => {
    const r = twoBalls();
    r.step(drainOf(FIRST_ID));
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getBallCount()).toBe(1);
    expect(r.session.getDrainCount()).toBe(1);
    r.step(drainOf(SECOND_ID));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getBallCount()).toBe(0);
    expect(r.session.getDrainCount()).toBe(2);
    expect(r.session.getBall()).toBe(1);
  });

  it("two drains in one step are handled in ascending id, whatever the order of the contacts", () => {
    const r = twoBalls();
    r.step(drainOf(SECOND_ID), drainOf(FIRST_ID), drainOf(SECOND_ID));
    expect(removed(r)).toEqual([FIRST_ID, SECOND_ID]);
    expect(r.session.getDrainCount()).toBe(2);
    expect(r.session.getState()).toBe("bonus");
  });

  it("activeBallId is the ball on the plunger, else the one that came first", () => {
    const r = twoBalls();
    expect(r.session.activeBallId).toBe(FIRST_ID);
    r.tick(1); // both clear the chute
    expect(r.session.activeBallId).toBe(FIRST_ID);
    (r.session as unknown as { feedBall(): void }).feedBall();
    expect(r.session.activeBallId).toBe(SECOND_ID + 1);
    r.step(drainOf(FIRST_ID), drainOf(SECOND_ID + 1));
    expect(r.session.activeBallId).toBe(SECOND_ID);
  });

  it("the grace of a kickback is for the ball that was kicked", () => {
    const r = twoBalls({});
    r.tick(1); // the save starts
    expect(r.session.trySave(SECOND_ID)).toBe(true);
    r.step(drainOf(FIRST_ID));
    expect(r.session.getReserveCount()).toBe(0);
    expect(r.session.getBallCount()).toBe(1);
    r.step(drainOf(SECOND_ID));
    expect(r.session.getReserveCount()).toBe(1);
    expect(r.session.getState()).toBe("playing");
  });

  it("the ball search kicks both and gives both up in one step", () => {
    const r = twoBalls();
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    const mark = r.impulses.length;
    r.tick(BALL_SEARCH_STEPS);
    expect(r.impulses.slice(mark).map((i) => i.id)).toEqual([FIRST_ID, SECOND_ID]);
    r.tick(BALL_SEARCH_KICKS * BALL_SEARCH_STEPS);
    r.step();
    expect(removed(r)).toEqual([FIRST_ID, SECOND_ID]);
    expect(r.session.getGiveUpCount()).toBe(2);
    expect(r.session.getState()).toBe("bonus");
  });
});

/**
 * The rules of the new targets, told by the session (plan 09-06): seven direct
 * calls, each in the step it happens and after the session's own work, so that a rule
 * never reacts a step late.
 */
describe("GameSession tells the rules of the targets (09-06)", () => {
  /** A collaborator that writes down each call and what it sees of the session. */
  function listenTo(r: Rig): string[] {
    const heard: string[] = [];
    const note = (what: string): void => {
      const { session } = r;
      const bats = r.gate.at(-1) ? "on" : "off";
      heard.push(`${what}: ${session.getState()}, ball ${session.activeBallId}, bats ${bats}`);
    };
    const targets: SessionTargets = {
      onGameStart: () => note(`game start at ${r.session.getScore()}`),
      onServe: () => note("serve"),
      onReServe: () => note("re-serve"),
      onBallLost: () => note("lost"),
      onTilt: () => note("tilt"),
      onGameOver: () => note("game over"),
      onSwitch: (kind, id) => note(`${kind} ${id} at ${r.session.getScore()}`),
      getBonusMultiplier: () => 1,
    };
    r.session.attachTargets(targets);
    return heard;
  }

  /** A collaborator that does nothing but multiply, and is 1 again once the ball is lost. */
  function multiplyBy(r: Rig, multiplier: number): void {
    let rank = multiplier;
    const nothing = (): void => {};
    r.session.attachTargets({
      onGameStart: nothing,
      onServe: () => {
        rank = multiplier;
      },
      onReServe: nothing,
      onBallLost: () => {
        rank = 1;
      },
      onTilt: nothing,
      onGameOver: nothing,
      onSwitch: nothing,
      getBonusMultiplier: () => rank,
    });
  }

  it("asks for the multiplier at the drain, before it tells of the lost ball, and credits the product once", () => {
    const r = makeRig({ ...NO_SAVE, countParts: true });
    multiplyBy(r, 5);
    r.session.onStart();
    fillThreeRows(r);
    r.session.onSwitch("spinner", 730);
    const before = r.session.getScore();
    r.step(drainOf(FIRST_ID));
    const tally = r.session.getBonusTally();
    expect([tally.rows, tally.places, tally.multiplier, tally.total]).toEqual([4, 5, 5, 50_500]);
    let steps = 0;
    while (r.session.getState() === "bonus") {
      expect(r.session.getScore()).toBe(before);
      idleStep(r);
      steps++;
    }
    expect(steps).toBe(360);
    expect(r.session.getScore()).toBe(before + 50_500);
    r.tick(200);
    r.step();
    expect(r.session.getScore()).toBe(before + 50_500);
  });

  it("a tilt forfeits the multiplier too: x 1, total 0, 120 steps", () => {
    const r = makeRig({ ...NO_SAVE, countParts: true });
    multiplyBy(r, 5);
    r.session.onStart();
    fillThreeRows(r);
    const before = r.session.getScore();
    nudgeTimes(r, 4);
    r.step(drainOf(FIRST_ID));
    const tally = r.session.getBonusTally();
    expect([tally.rows, tally.places, tally.multiplier, tally.total]).toEqual([0, 0, 1, 0]);
    let steps = 0;
    while (r.session.getState() === "bonus") {
      r.session.onFlipperPress();
      idleStep(r);
      steps++;
    }
    expect(steps).toBe(120);
    expect(r.session.getScore()).toBe(before);
  });

  it("credits a total far above any that a ball can reach unchanged", () => {
    const r = makeRig({ ...NO_SAVE, countParts: true });
    multiplyBy(r, 5);
    r.session.onStart();
    // One switch of each kind on every step of a whole year.
    const count = 120 * 60 * 60 * 24 * 365;
    const counters = (r.session as unknown as { bonusCounters: BonusCounters }).bonusCounters;
    for (const kind of ["rollovers", "inlanes", "banks", "targets", "spins", "orbits"] as const) {
      counters[kind] = count;
    }
    r.step(drainOf(FIRST_ID));
    const total = count * 11_100 * 5;
    expect(Number.isSafeInteger(total)).toBe(true);
    expect(r.session.getBonusTotal()).toBe(total);
    finishBonus(r);
    expect(r.session.getScore()).toBe(total);
  });

  it("takes one collaborator and throws on a second", () => {
    const r = makeRig();
    listenTo(r);
    expect(() => listenTo(r)).toThrow("already");
  });

  it("tells a whole game in order, each call after the session's own work", () => {
    const r = makeRig(NO_SAVE);
    const heard = listenTo(r);
    startAndDrain(r, BALLS_PER_GAME);
    expect(heard).toEqual([
      "game start at 0: game-over, ball -1, bats off",
      "serve: playing, ball 10, bats on",
      "lost: bonus, ball -1, bats off",
      "serve: playing, ball 11, bats on",
      "lost: bonus, ball -1, bats off",
      "serve: playing, ball 12, bats on",
      "lost: bonus, ball -1, bats off",
      "game over: game-over, ball -1, bats off",
    ]);
  });

  it("tells a second game before its first serve, with the score and the ball number fresh", () => {
    const r = makeRig(NO_SAVE);
    const heard = listenTo(r);
    startAndDrain(r, BALLS_PER_GAME - 1);
    r.session.award(700);
    drainAndFinish(r);
    expect(r.session.getState()).toBe("game-over");
    expect(r.session.getScore()).toBe(700);
    expect(r.session.getBall()).toBe(BALLS_PER_GAME);
    heard.length = 0;
    expect(r.session.onStart()).toBe(true);
    expect(heard).toEqual([
      "game start at 0: game-over, ball -1, bats off",
      "serve: playing, ball 13, bats on",
    ]);
    expect(r.session.getBall()).toBe(1);
    // Refused in the middle of a game, so nobody is told.
    expect(r.session.onStart()).toBe(false);
    expect(heard).toHaveLength(2);
  });

  it("tells a lost ball in the service() of its drain, not in the dispatch before", () => {
    const r = makeRig(NO_SAVE);
    const heard = listenTo(r);
    r.session.onStart();
    heard.length = 0;
    r.dispatchOnly(drainOf(FIRST_ID));
    expect(heard).toEqual([]);
    r.session.service();
    expect(heard).toEqual(["lost: bonus, ball -1, bats off"]);
    r.session.service();
    expect(heard).toHaveLength(1);
  });

  it("tells a tilt inside the nudge that tilts, once, and the lost ball at its drain", () => {
    const r = makeRig(NO_SAVE);
    const heard = listenTo(r);
    r.session.onStart();
    heard.length = 0;
    for (let i = 0; i < 4; i++) {
      expect(heard).toEqual([]);
      r.tick(NUDGE_COOLDOWN_STEPS);
      r.session.onNudge("left");
    }
    expect(heard).toEqual(["tilt: tilted, ball 10, bats off"]);
    r.tick(NUDGE_COOLDOWN_STEPS);
    r.session.onNudge("left");
    r.step(drainOf(FIRST_ID));
    expect(heard).toEqual(["tilt: tilted, ball 10, bats off", "lost: bonus, ball -1, bats off"]);
  });

  it("tells a lost ball when the ball search gives the ball up", () => {
    const r = makeRig(NO_SAVE);
    const heard = listenTo(r);
    tiltAndMark(r);
    heard.length = 0;
    r.tick(SEARCH_OUT_TICKS);
    expect(heard).toEqual([]);
    r.step();
    expect(heard).toEqual(["lost: bonus, ball -1, bats off"]);
  });

  it("tells a re-serve, and no serve or lost ball, when the ball save brings the ball back", () => {
    const r = makeRig(); // the default save
    const heard = listenTo(r);
    r.session.onStart();
    r.tick(1); // the ball left the chute: the save starts
    heard.length = 0;
    r.step(drainOf(FIRST_ID));
    expect(r.session.getReserveCount()).toBe(1);
    expect(heard).toEqual(["re-serve: playing, ball 11, bats on"]);
  });

  it("passes every switch on after the session has scored it", () => {
    const r = makeRig(NO_SAVE);
    const heard = listenTo(r);
    r.session.onStart();
    heard.length = 0;
    const lit = r.session.getSkillLitLane();
    r.session.onSwitch("rollover", lit); // the skill shot pays inside this call
    r.session.onSwitch("lane", 500);
    r.session.onSwitch("spinner", 730);
    expect(heard).toEqual([
      `rollover ${lit} at 5000: playing, ball 10, bats on`,
      "lane 500 at 5000: playing, ball 10, bats on",
      "spinner 730 at 5000: playing, ball 10, bats on",
    ]);
  });

  it("does the same to the world, the bats and the score with and without a collaborator", () => {
    const play = (listen: boolean) => {
      const r = makeRig();
      if (listen) listenTo(r);
      r.session.onStart();
      r.tick(1);
      r.step(drainOf(r.session.activeBallId)); // saved
      r.session.onSwitch("lane", 500);
      drainAndFinish(r);
      nudgeTimes(r, 4);
      expect(r.session.getState()).toBe("tilted");
      r.tick(BALL_SEARCH_STEPS); // one search kick
      drainAndFinish(r);
      r.session.onSwitch("bumper", 200);
      drainAndFinish(r);
      expect(r.session.getState()).toBe("game-over");
      const { calls, impulses, gate } = r;
      return { calls, impulses, gate, score: r.session.getScore(), step: r.session.getStep() };
    };
    const alone = play(false);
    expect(alone.impulses).toHaveLength(5);
    expect(play(true)).toEqual(alone);
  });
});

/** Rules of a multiball that a test sets by hand. */
class HandRules implements MultiballRules {
  running = true;
  /** One answer for each question to come; `saved` once they are used up. */
  readonly answers: boolean[] = [];
  saved = true;
  /** What `onBallsLeft()` was told, in order. */
  readonly left: number[] = [];

  isRunning(): boolean {
    return this.running;
  }
  isDrainSaved(): boolean {
    return this.answers.shift() ?? this.saved;
  }
  onBallsLeft(left: number): void {
    this.left.push(left);
  }
}

/** A place in the open field, and one on the plunger. */
const IN_FIELD: Vec2 = { x: 1.4, y: 2 };
const ON_PLUNGER: Vec2 = { x: SPAWN.x, y: SPAWN.y };

/**
 * A started game with `rules` and `balls` balls in the field. A ball that is fed later lies on
 * the plunger until it is put elsewhere.
 */
function multiballRig(
  rules: HandRules,
  balls: number,
  options: GameSessionOptions = NO_SAVE,
  extra: readonly BallId[] = [],
): Rig {
  const r = makeRig(options, extra);
  r.setBallX(ON_PLUNGER.x);
  r.setBallY(ON_PLUNGER.y);
  r.session.attachMultiball(rules);
  r.session.onStart();
  for (let i = 1; i < balls; i++) (r.session as unknown as { feedBall(): void }).feedBall();
  for (let i = 0; i < balls; i++) r.put(FIRST_ID + i, IN_FIELD, 1);
  r.tick(1);
  expect(r.session.getBallCount()).toBe(balls);
  return r;
}

const removedFrom = (r: Rig): BallId[] => r.calls.flatMap((c) => (c.op === "remove" ? [c.id] : []));
const addedTo = (r: Rig): number => r.calls.filter((c) => c.op === "add").length;

describe("GameSession owes balls and feeds them one at a time (11 D-16, MBALL-03)", () => {
  const [A, B, NEXT, AFTER] = [FIRST_ID, FIRST_ID + 1, FIRST_ID + 2, FIRST_ID + 3];

  it("takes its rules once and throws on a second", () => {
    const r = makeRig();
    r.session.attachMultiball(new HandRules());
    expect(() => r.session.attachMultiball(new HandRules())).toThrow("already");
  });

  it("two drains in one step, both saved: two owed, one fed at once, the other once the chute is free", () => {
    const rules = new HandRules();
    const r = multiballRig(rules, 2);
    // Each of them is reported twice, the younger one first.
    r.step(drainOf(B), drainOf(A), drainOf(B), drainOf(A));
    expect(removedFrom(r)).toEqual([A, B]);
    expect(r.session.getDrainCount()).toBe(2);
    expect(r.session.getSaveCount()).toBe(2);
    expect(r.session.getReserveCount()).toBe(2);
    expect(r.session.getLastSaveKind()).toBe("backstop");
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getBallRole(NEXT)).toBe("plunger");
    expect([r.session.getBallCount(), r.session.getOwedBalls()]).toEqual([1, 1]);

    // A late second report of a ball that is gone changes nothing.
    r.tick(1);
    r.step(drainOf(A), drainOf(B));
    expect([r.session.getBallCount(), r.session.getOwedBalls()]).toEqual([1, 1]);
    expect(r.session.getSaveCount()).toBe(2);

    r.put(NEXT, { x: CHUTE_X - RADIUS, y: 0.5 }, 1);
    r.tick(1);
    r.step();
    expect(addedTo(r), "still touching the line of the chute wall").toBe(3);
    r.put(NEXT, { x: CHUTE_X - RADIUS - 1e-9, y: 0.5 }, 1);
    r.step();
    expect(addedTo(r), "clear of it").toBe(4);
    expect(r.session.getBallRole(AFTER)).toBe("plunger");
    expect([r.session.getBallCount(), r.session.getOwedBalls()]).toEqual([2, 0]);
    r.put(AFTER, IN_FIELD, 1);
    for (let i = 0; i < 100; i++) {
      r.tick(1);
      r.step();
    }
    expect(addedTo(r), "nothing is fed twice").toBe(4);
    expect(rules.left).toEqual([]);
  });

  it("both drain in one step and are not saved: the turn ends once, and nobody is told of balls left", () => {
    const rules = new HandRules();
    rules.saved = false;
    const r = multiballRig(rules, 2);
    r.step(drainOf(B), drainOf(A));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.getDrainCount()).toBe(2);
    expect(rules.left).toEqual([]);
    r.step();
    finishBonus(r);
    expect(r.session.getBall()).toBe(2);
    expect(rules.left).toEqual([]);
  });

  it("one of two is lost: one ball left, told once, and the turn goes on", () => {
    const rules = new HandRules();
    rules.saved = false;
    const r = multiballRig(rules, 2);
    r.step(drainOf(A));
    expect(rules.left).toEqual([1]);
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getBall()).toBe(1);
    r.tick(1);
    r.step();
    expect(rules.left).toEqual([1]);
    r.step(drainOf(B));
    expect(rules.left).toEqual([1]);
    expect(r.session.getState()).toBe("bonus");
  });

  it("a lost ball counts what is owed as well, once per step and after the last drain", () => {
    const rules = new HandRules();
    rules.answers.push(true, false);
    const r = multiballRig(rules, 2);
    r.step(drainOf(A), drainOf(B)); // A comes back, B is lost
    expect(rules.left).toEqual([1]);
    expect(r.session.getState()).toBe("playing");

    // With a third ball in the chute the saved one is still owed when the lost one is told.
    const more = new HandRules();
    more.answers.push(true, false);
    const s = multiballRig(more, 3);
    s.put(NEXT, { x: SPAWN.x, y: 3 }, 1);
    s.step(drainOf(A), drainOf(B));
    expect([s.session.getBallCount(), s.session.getOwedBalls()]).toEqual([1, 1]);
    expect(more.left).toEqual([2]);

    // Two lost of three: one call.
    const lost = new HandRules();
    lost.saved = false;
    const t = multiballRig(lost, 3);
    t.step(drainOf(NEXT), drainOf(A));
    expect(lost.left).toEqual([1]);
  });

  it("a ball that is owed is fed and starts by itself, also when the rules say no by then", () => {
    const rules = new HandRules();
    const r = multiballRig(rules, 2);
    r.step(drainOf(A), drainOf(B));
    rules.saved = false;
    rules.running = false;
    r.put(NEXT, IN_FIELD, 1);
    r.tick(1);
    r.step();
    expect(r.session.getBallRole(AFTER)).toBe("plunger");
    expect(r.session.getHandBallId(), "not the player's").toBe(NO_BALL);
    r.tick(SELF_START_REST_STEPS - 1);
    expect(r.session.getSelfStartBallId()).toBe(NO_BALL);
    r.tick(1);
    expect(r.session.getSelfStartBallId()).toBe(AFTER);
    expect(r.session.isBallOnPlunger()).toBe(false);
  });

  it("one saved while another ball is locked is the player's: fed without a mark (11 D-08)", () => {
    const rules = new HandRules();
    rules.running = false;
    const r = multiballRig(rules, 2);
    r.session.onHold(A);
    r.step(drainOf(B));
    expect(r.session.getState()).toBe("playing");
    expect(r.session.getSaveCount()).toBe(1);
    expect([r.session.getBallCount(), r.session.getOwedBalls()]).toEqual([2, 0]);
    expect(r.session.getBallRole(NEXT)).toBe("plunger");
    for (let i = 1; i <= 600; i++) {
      r.tick(1);
      r.step();
      expect(r.session.getSelfStartBallId(), `tick ${i}`).toBe(NO_BALL);
      expect(r.session.getHandBallId(), `tick ${i}`).toBe(NEXT);
    }
    expect(r.session.isBallOnPlunger()).toBe(true);
  });

  it("the same while the multiball runs: it has the mark and starts by itself (11 D-15)", () => {
    const rules = new HandRules();
    const r = multiballRig(rules, 2);
    r.session.onHold(A);
    r.step(drainOf(B));
    // It has the mark from its feed, not from its rest while the rules still say that they run.
    rules.running = false;
    r.tick(SELF_START_REST_STEPS - 1);
    expect(r.session.getSelfStartBallId()).toBe(NO_BALL);
    r.tick(1);
    expect(r.session.getSelfStartBallId()).toBe(NEXT);
    expect(r.session.getHandBallId()).toBe(NO_BALL);
  });

  it.each<[string, Vec2, number]>([
    ["is on its way up the chute", { x: SPAWN.x, y: 3 }, 1],
    ["is over the open top of the chute", { x: 2.95, y: 0.5 }, 1],
    ["lies on the plunger", ON_PLUNGER, 0],
  ])("feeds nothing while a ball %s", (_, at, vx) => {
    const rules = new HandRules();
    rules.running = false;
    const r = multiballRig(rules, 2);
    r.put(B, at, vx);
    r.step(drainOf(A));
    for (let i = 0; i < 50; i++) {
      r.tick(1);
      r.step();
    }
    expect([r.session.getBallCount(), r.session.getOwedBalls()]).toEqual([1, 1]);
    r.put(B, IN_FIELD, 1);
    r.step();
    expect([r.session.getBallCount(), r.session.getOwedBalls()]).toEqual([2, 0]);
  });

  it("a held ball does not block the chute, and neither does one that is not in the ledger", () => {
    const r = multiballRig(new HandRules(), 2, NO_SAVE, [77]);
    r.put(77, { x: SPAWN.x, y: 3 });
    r.put(B, { x: SPAWN.x, y: 3 }); // no saucer is there: only the role counts
    r.session.onHold(B);
    r.step(drainOf(A));
    expect([r.session.getBallCount(), r.session.getOwedBalls()]).toEqual([2, 0]);
  });

  it("the ball that starts by itself is fed before the player's", () => {
    const rules = new HandRules();
    const r = multiballRig(rules, 2);
    r.put(B, { x: SPAWN.x, y: 3 }, 1);
    r.session.lockBall();
    r.step(drainOf(A));
    rules.running = false;
    expect(r.session.getOwedBalls()).toBe(2);
    r.put(B, IN_FIELD, 1);
    r.tick(1);
    r.step();
    r.tick(SELF_START_REST_STEPS);
    expect(r.session.getSelfStartBallId()).toBe(NEXT);
    r.put(NEXT, IN_FIELD, 1);
    r.tick(1);
    r.step();
    r.tick(SELF_START_REST_STEPS);
    expect(r.session.getSelfStartBallId()).toBe(NO_BALL);
    expect(r.session.getHandBallId()).toBe(AFTER);
    expect(r.session.isBallOnPlunger()).toBe(true);
  });

  it("a tilt empties the queue: nothing is fed, and the turn ends with the last ball", () => {
    const rules = new HandRules();
    const r = multiballRig(rules, 2);
    r.put(B, { x: SPAWN.x, y: 3 }, 1);
    r.session.lockBall();
    r.step(drainOf(A));
    expect(r.session.getOwedBalls()).toBe(2);
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    expect(r.session.getOwedBalls()).toBe(0);
    const added = addedTo(r);
    r.put(B, IN_FIELD, 1);
    r.tick(1);
    r.step();
    expect(addedTo(r)).toBe(added);
    r.step(drainOf(B));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.isBonusForfeit()).toBe(true);
    finishBonus(r);
    expect([r.session.getBallCount(), r.session.getOwedBalls()]).toEqual([1, 0]);
  });
});

describe("GameSession: who launches a ball on the plunger (11 D-15, D-43)", () => {
  /** A ball in play falls back and comes to rest on the plunger. */
  function fallenBack(rules: HandRules): Rig {
    const r = multiballRig(rules, 2);
    r.put(FIRST_ID + 1, { x: SPAWN.x, y: 3 }, 1);
    r.tick(1);
    expect(r.session.getSelfStartBallId()).toBe(NO_BALL);
    r.put(FIRST_ID + 1, ON_PLUNGER);
    return r;
  }

  it("one that falls back while the multiball runs starts by itself after 12 ticks of rest", () => {
    const rules = new HandRules();
    const r = fallenBack(rules);
    for (let i = 1; i < SELF_START_REST_STEPS; i++) {
      r.tick(1);
      expect(r.session.getSelfStartBallId(), `tick ${i}`).toBe(NO_BALL);
      expect(r.session.getHandBallId(), `tick ${i}`).toBe(NO_BALL);
    }
    r.tick(1);
    expect(r.session.getSelfStartBallId()).toBe(FIRST_ID + 1);
    expect(r.session.isBallOnPlunger()).toBe(false);
    // It costs nothing (D-43).
    expect(r.session.getSaveCount()).toBe(0);
    expect(r.session.getDrainCount()).toBe(0);
    // The mark goes once it is clear of the chute: the next time it waits for the player.
    rules.running = false;
    r.put(FIRST_ID + 1, IN_FIELD, 1);
    r.tick(1);
    r.put(FIRST_ID + 1, ON_PLUNGER);
    r.tick(100);
    expect(r.session.getSelfStartBallId()).toBe(NO_BALL);
    expect(r.session.getHandBallId()).toBe(FIRST_ID + 1);
  });

  it("one that falls back while it does not run waits for the player", () => {
    const rules = new HandRules();
    rules.running = false;
    const r = fallenBack(rules);
    r.tick(600);
    expect(r.session.getSelfStartBallId()).toBe(NO_BALL);
    expect(r.session.getHandBallId()).toBe(FIRST_ID + 1);
    expect(r.session.isBallOnPlunger()).toBe(true);
  });

  it("no ball at all is the player's while the multiball runs, wherever it is", () => {
    const rules = new HandRules();
    const r = multiballRig(rules, 1);
    expect(r.session.activeBallId).toBe(FIRST_ID);
    expect(r.session.getHandBallId()).toBe(NO_BALL);
    rules.running = false;
    expect(r.session.getHandBallId()).toBe(FIRST_ID);
  });

  it("of two that rest in the chute the upper one comes first, for the start and for the player", () => {
    const UPPER: Vec2 = { x: SPAWN.x, y: SPAWN.y - 2 * RADIUS };
    for (const [first, second] of [
      [UPPER, ON_PLUNGER],
      [ON_PLUNGER, UPPER],
    ] as const) {
      const upper = first === UPPER ? FIRST_ID : FIRST_ID + 1;
      const rules = new HandRules();
      const r = multiballRig(rules, 2);
      r.put(FIRST_ID, first);
      r.put(FIRST_ID + 1, second);
      r.tick(SELF_START_REST_STEPS);
      expect(r.session.getSelfStartBallId()).toBe(upper);

      const hand = new HandRules();
      hand.running = false;
      const s = multiballRig(hand, 2);
      s.put(FIRST_ID, first);
      s.put(FIRST_ID + 1, second);
      s.tick(SELF_START_REST_STEPS);
      expect(s.session.getSelfStartBallId()).toBe(NO_BALL);
      expect(s.session.getHandBallId()).toBe(upper);
    }
  });

  it("a ball that waits for the player on top of a marked one is launched by the player first", () => {
    const rules = new HandRules();
    const r = multiballRig(rules, 2);
    r.put(FIRST_ID, ON_PLUNGER);
    r.tick(1); // marked
    rules.running = false;
    r.put(FIRST_ID + 1, { x: SPAWN.x, y: SPAWN.y - 2 * RADIUS });
    r.tick(600);
    // Launched from below, the marked one would only push the other one up and come back.
    expect(r.session.getSelfStartBallId()).toBe(NO_BALL);
    expect(r.session.getHandBallId()).toBe(FIRST_ID + 1);
    expect(r.session.isBallOnPlunger()).toBe(true);
    r.put(FIRST_ID + 1, IN_FIELD, 1);
    r.tick(SELF_START_REST_STEPS);
    expect(r.session.getSelfStartBallId()).toBe(FIRST_ID);
  });

  it("a ball that still moves in the chute holds the start back", () => {
    const r = multiballRig(new HandRules(), 2);
    r.put(FIRST_ID, ON_PLUNGER);
    r.put(FIRST_ID + 1, { x: SPAWN.x, y: 3 }, 1);
    r.tick(100);
    expect(r.session.getSelfStartBallId()).toBe(NO_BALL);
    r.put(FIRST_ID + 1, IN_FIELD, 1);
    r.tick(SELF_START_REST_STEPS - 1);
    expect(r.session.getSelfStartBallId()).toBe(NO_BALL);
    r.tick(1);
    expect(r.session.getSelfStartBallId()).toBe(FIRST_ID);
  });
});

describe("GameSession.lockBall(): a second ball for the player (11 D-08, D-09, D-10)", () => {
  const [A, SECOND] = [FIRST_ID, FIRST_ID + 1];

  it("ends the running save and an armed skill shot, and one ball is owed", () => {
    const rules = new HandRules();
    rules.running = false;
    rules.saved = false;
    const r = multiballRig(rules, 1, {}); // the default save, started by the ball in the field
    r.tick(1);
    expect(r.session.getSaveLampPhase()).toBe("steady");
    expect(r.session.getSkillPhase()).not.toBe("off");
    r.session.onHold(A);
    r.session.lockBall();
    expect(r.session.getSaveLampPhase()).toBe("off");
    expect(r.session.getSkillPhase()).toBe("off");
    expect(r.session.getOwedBalls()).toBe(1);
    expect(r.session.trySave(A)).toBe(false);
    r.step();
    r.put(SECOND, IN_FIELD, 1);
    r.tick(1);
    r.step(drainOf(SECOND));
    expect(r.session.getReserveCount(), "the drain is real").toBe(0);
    expect(rules.left).toEqual([1]);
  });

  it("ends the grace of a kickback", () => {
    const rules = new HandRules();
    rules.running = false;
    rules.saved = false;
    const r = multiballRig(rules, 1, {});
    r.tick(1);
    expect(r.session.trySave(A)).toBe(true);
    expect(r.session.getSaveLampPhase()).toBe("steady");
    r.session.lockBall();
    expect(r.session.getSaveLampPhase()).toBe("off");
    r.step();
    r.step(drainOf(A));
    expect(r.session.getReserveCount()).toBe(0);
  });

  it("the feed resets nothing and tells nobody of a serve, and the ball waits for the player", () => {
    const rules = new HandRules();
    rules.running = false;
    const r = multiballRig(rules, 1, {});
    const heard: string[] = [];
    r.session.attachTargets({
      onGameStart: () => heard.push("game start"),
      onServe: () => heard.push("serve"),
      onReServe: () => heard.push("re-serve"),
      onBallLost: () => heard.push("lost"),
      onTilt: () => heard.push("tilt"),
      onGameOver: () => heard.push("game over"),
      onSwitch: () => {},
      getBonusMultiplier: () => 1,
    });
    r.session.onSwitch("lane", 500);
    r.session.onSwitch("rollover", 400, true);
    r.session.onNudge("left");
    r.session.onHold(A);
    const { bonusCounters } = r.session as unknown as { bonusCounters: BonusCounters };
    const seen = () => ({
      counters: JSON.stringify(bonusCounters),
      lanes: [500, 501].map((id) => r.session.isInlaneScored(id)),
      tilt: r.session.getTiltLevel(),
      ball: r.session.getBall(),
      state: r.session.getState(),
      score: r.session.getScore(),
      gate: r.gate.length,
      saves: [r.session.getSaveCount(), r.session.getReserveCount()],
    });
    const before = seen();
    expect(before.lanes).toEqual([true, false]);
    expect(before.tilt).toBeGreaterThan(0);
    r.session.lockBall();
    r.step();
    expect([r.session.getBallCount(), r.session.getOwedBalls()]).toEqual([2, 0]);
    expect(r.session.getBallRole(SECOND)).toBe("plunger");
    expect(seen()).toEqual(before);
    expect(heard).toEqual([]);
    r.tick(600);
    expect(r.session.getSelfStartBallId()).toBe(NO_BALL);
    expect(r.session.getHandBallId()).toBe(SECOND);
    expect(r.session.isBallOnPlunger()).toBe(true);
    expect(r.session.getSkillPhase()).toBe("off");
  });

  it("does nothing outside play: no ball is owed to a tilted, a lost or no game", () => {
    const r = makeRig(NO_SAVE);
    const nothing = (): void => {
      r.session.lockBall();
      expect(r.session.getOwedBalls(), r.session.getState()).toBe(0);
    };
    nothing();
    r.session.onStart();
    r.step(drainOf(r.session.activeBallId));
    expect(r.session.getState()).toBe("bonus");
    nothing();
    finishBonus(r);
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    nothing();
  });
});

describe("GameSession: a tilt with two balls always ends (11 D-28)", () => {
  const [A, B] = [FIRST_ID, FIRST_ID + 1];
  /** No ball comes back and the multiball does not run. */
  const quiet = (): HandRules => {
    const rules = new HandRules();
    rules.running = false;
    rules.saved = false;
    return rules;
  };
  /** One step as the game makes it: the tick, then the end of the step. */
  const play = (r: Rig, ...events: CollisionEvent[]): void => {
    r.tick(1);
    r.step(...events);
  };
  function tilted(r: Rig): Rig {
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    return r;
  }

  it("a stuck ball is kicked and given up on its own count while the other one rolls", () => {
    const rules = quiet();
    const r = multiballRig(rules, 2);
    tilted(r);
    r.put(A, IN_FIELD); // still from here on, and B rolls
    const seen: [number, string][] = [];
    let kicks = r.impulses.length;
    for (let i = 1; i <= SEARCH_OUT_TICKS; i++) {
      play(r);
      for (; kicks < r.impulses.length; kicks++) seen.push([i, `kick ${r.impulses[kicks]?.id}`]);
      if (!r.session.getBallRole(A)) seen.push([i, "A is gone"]);
    }
    expect(seen).toEqual([
      [BALL_SEARCH_STEPS, `kick ${A}`],
      [2 * BALL_SEARCH_STEPS, `kick ${A}`],
      [3 * BALL_SEARCH_STEPS, "A is gone"],
    ]);
    expect(r.session.getGiveUpCount()).toBe(1);
    expect(r.session.getDrainCount()).toBe(0);
    expect(r.session.getState()).toBe("tilted");
    expect(rules.left).toEqual([1]);
    play(r, drainOf(B));
    expect(r.session.getState()).toBe("bonus");
  });

  it("each ball has its own two kicks, whenever it got stuck", () => {
    const r = multiballRig(quiet(), 2);
    tilted(r);
    r.put(A, IN_FIELD);
    const seen: [number, BallId][] = [];
    let kicks = r.impulses.length;
    const LATER = 100;
    let i = 0;
    while (r.session.getState() === "tilted") {
      if (i++ > 2000) throw new Error("the turn never ended");
      if (i === LATER + 1) r.put(B, { x: 2.5, y: 4 });
      play(r);
      for (; kicks < r.impulses.length; kicks++) seen.push([i, r.impulses[kicks]?.id ?? NO_BALL]);
    }
    expect(seen).toEqual([
      [BALL_SEARCH_STEPS, A],
      [LATER + BALL_SEARCH_STEPS, B],
      [2 * BALL_SEARCH_STEPS, A],
      [LATER + 2 * BALL_SEARCH_STEPS, B],
    ]);
    expect(i).toBe(LATER + SEARCH_OUT_TICKS);
    expect(r.session.getBallSearchCount()).toBe(2 * BALL_SEARCH_KICKS);
    expect(r.session.getGiveUpCount()).toBe(2);
    expect(r.session.getLastGiveUpX()).toBe(2.5);
  });

  it("two balls given up on one step each keep their place, the lower id first (R1-IN-06)", () => {
    const r = multiballRig(quiet(), 2);
    const there = { x: 2.5, y: 4 };
    tilted(r);
    r.put(A, IN_FIELD);
    r.put(B, there);
    for (let i = 0; r.session.getState() === "tilted"; i++) {
      if (i > SEARCH_OUT_TICKS) throw new Error("the turn never ended");
      expect(r.session.getGiveUpCount()).toBe(0);
      play(r);
    }
    const { session } = r;
    expect(session.getGiveUpCount()).toBe(2);
    expect([session.getLastGiveUpX(1), session.getLastGiveUpY(1)]).toEqual([
      IN_FIELD.x,
      IN_FIELD.y,
    ]);
    expect([session.getLastGiveUpX(), session.getLastGiveUpY()]).toEqual([there.x, there.y]);
  });

  it("a ball at rest on the plunger is given up on the step of the tilt, with its place, and is no drain", () => {
    const rules = quiet();
    const r = multiballRig(rules, 2);
    r.put(B, ON_PLUNGER);
    play(r);
    expect(r.session.getBallRole(B)).toBe("plunger");
    tilted(r);
    play(r);
    expect(r.session.getBallRole(B)).toBeNull();
    expect(removedFrom(r)).toEqual([B]);
    expect(r.session.getGiveUpCount()).toBe(1);
    expect([r.session.getLastGiveUpX(), r.session.getLastGiveUpY()]).toEqual([SPAWN.x, SPAWN.y]);
    expect(r.session.getDrainCount()).toBe(0);
    expect(r.session.getBallSearchCount()).toBe(0);
    expect(r.session.getState()).toBe("tilted");
    expect(rules.left).toEqual([1]);
    play(r, drainOf(A));
    expect(r.session.getState()).toBe("bonus");
    expect(r.session.isBonusForfeit()).toBe(true);
  });

  it("so is one that falls back there on a later step of that tilt, also as the last ball", () => {
    const r = multiballRig(quiet(), 2, NO_SEARCH); // not the search: that is off
    r.put(B, { x: SPAWN.x, y: 3 }, 1);
    tilted(r);
    for (let i = 0; i < 300; i++) play(r);
    play(r, drainOf(A));
    expect(r.session.getState()).toBe("tilted");
    expect(r.session.getGiveUpCount()).toBe(0);
    r.put(B, ON_PLUNGER);
    play(r);
    expect(r.session.getGiveUpCount()).toBe(1);
    expect(r.session.getDrainCount()).toBe(1);
    expect(r.session.getState()).toBe("bonus");
  });

  it("a ball that is still owed counts for that, and is not fed", () => {
    const r = multiballRig(quiet(), 1);
    r.put(A, ON_PLUNGER);
    play(r);
    r.session.lockBall(); // the chute is not free, so it stays owed
    play(r);
    expect(r.session.getOwedBalls()).toBe(1);
    const added = addedTo(r);
    tilted(r);
    play(r);
    expect(r.session.getOwedBalls()).toBe(0);
    expect(addedTo(r)).toBe(added);
    expect(r.session.getGiveUpCount()).toBe(1);
    expect(r.session.getState()).toBe("bonus");
  });

  it("with one ball on the plunger nothing changes: the player can still launch it", () => {
    for (const running of [false, true]) {
      // `running`: a saved ball, marked to start by itself, and rules that have not heard yet.
      const rules = quiet();
      rules.running = running;
      const r = multiballRig(rules, 1);
      r.put(A, ON_PLUNGER);
      play(r);
      tilted(r);
      for (let i = 0; i < 2000; i++) play(r);
      expect(r.session.getState()).toBe("tilted");
      expect(r.session.getGiveUpCount()).toBe(0);
      expect(r.session.getSelfStartBallId(), "nothing starts by itself").toBe(NO_BALL);
      expect(r.session.getHandBallId()).toBe(A);
    }
  });

  it("the next ball starts afresh: a tilt with it alone gives nothing up on the plunger", () => {
    const r = multiballRig(quiet(), 2);
    tilted(r);
    play(r, drainOf(A), drainOf(B));
    finishBonus(r);
    const next = r.session.activeBallId;
    tilted(r);
    for (let i = 0; i < 1000; i++) play(r);
    expect(r.session.getBallRole(next)).toBe("plunger");
    expect(r.session.getGiveUpCount()).toBe(0);
  });

  it("a held ball is left alone, and its count begins when it is sent off", () => {
    const r = multiballRig(quiet(), 2);
    r.session.onHold(A);
    r.put(A, IN_FIELD);
    tilted(r);
    const mark = r.impulses.length;
    for (let i = 0; i < 3 * SEARCH_OUT_TICKS; i++) play(r);
    expect(r.impulses.length).toBe(mark);
    r.session.onRelease(A);
    for (let i = 1; i < BALL_SEARCH_STEPS; i++) play(r);
    expect(r.impulses.length).toBe(mark);
    play(r);
    expect(r.impulses.slice(mark).map(({ id }) => id)).toEqual([A]);
  });

  it("a ball that the saucer takes in on the step it is given up stays on the table", () => {
    const r = multiballRig(quiet(), 2);
    tilted(r);
    r.put(A, IN_FIELD);
    r.tick(SEARCH_OUT_TICKS);
    r.session.onHold(A);
    r.step();
    expect(r.session.getBallRole(A)).toBe("held");
    r.session.onRelease(A);
    play(r);
    expect(r.session.getBallRole(A)).toBe("inPlay");
    expect(r.session.getGiveUpCount()).toBe(0);
  });
});

describe("GameSession looks for a still ball in play when there are two (11 D-29)", () => {
  const [A, B] = [FIRST_ID, FIRST_ID + 1];
  /** Left and right of the center line. */
  const LEFT: Vec2 = { x: 1.35, y: 5.5 };
  const RIGHT: Vec2 = { x: 1.55, y: 5.5 };
  /** Two still balls between the resting bats. */
  function wedged(options: GameSessionOptions = NO_SAVE): Rig {
    const r = multiballRig(new HandRules(), 2, options);
    r.put(A, LEFT);
    r.put(B, RIGHT);
    r.setBatsAtRest(true);
    return r;
  }
  /** Play `n` steps, and tell on which of them which ball got a kick, and to which side. */
  function kicksIn(r: Rig, n: number, each: (step: number) => void = () => {}): string[] {
    const seen: string[] = [];
    let known = r.impulses.length;
    for (let i = 1; i <= n; i++) {
      each(i);
      r.tick(1);
      r.step();
      for (; known < r.impulses.length; known++) {
        const { id, ix } = r.impulses[known]!;
        seen.push(`${i}: ${id === A ? "A" : "B"} ${ix > 0 ? "right" : "left"}`);
      }
    }
    return seen;
  }
  const T = BALL_SEARCH_STEPS;

  it("one ball at a time gets a kick toward the center, in turns, and none is given up", () => {
    const r = wedged();
    expect(kicksIn(r, 5 * T)).toEqual([
      `${T}: A right`,
      `${2 * T}: B left`,
      `${3 * T}: A right`,
      `${4 * T}: B left`,
      `${5 * T}: A right`,
    ]);
    expect(r.session.getBallSearchCount()).toBe(5);
    expect([r.session.getGiveUpCount(), r.session.getBallCount()]).toEqual([0, 2]);
    expect(r.session.getState()).toBe("playing");
    expect([r.session.getNudgeCount(), r.session.getTiltLevel()]).toEqual([0, 0]);
  });

  it("the steps count in a row: a bat that goes up or a ball that moves starts them again", () => {
    expect(kicksIn(wedged(), T + 100, (i) => void i)).toEqual([`${T}: A right`]);
    const flip = wedged();
    expect(kicksIn(flip, T + 99, (i) => flip.setBatsAtRest(i !== 100))).toEqual([]);
    expect(kicksIn(flip, 1)).toEqual(["1: A right"]);
    const roll = wedged();
    const seen = kicksIn(roll, T + 100, (i) => roll.put(A, LEFT, i === 100 ? 1 : 0));
    expect(seen).toEqual([`${T}: B left`]);
  });

  it.each<[string, () => Rig]>([
    [
      "with a bat up",
      () => {
        const r = wedged();
        r.setBatsAtRest(false);
        return r;
      },
    ],
    ["with the search off", () => wedged(NO_SEARCH)],
    [
      "with one ball on the table",
      () => {
        const r = multiballRig(new HandRules(), 1);
        r.put(A, LEFT);
        r.setBatsAtRest(true);
        return r;
      },
    ],
    [
      "for a ball in the saucer and one on the plunger",
      () => {
        const rules = new HandRules();
        rules.running = false;
        const r = multiballRig(rules, 2);
        r.put(A, LEFT);
        r.session.onHold(A);
        r.put(B, ON_PLUNGER);
        r.setBatsAtRest(true);
        return r;
      },
    ],
  ])("%s there is no kick", (_, make) => {
    expect(kicksIn(make(), 3 * T)).toEqual([]);
  });

  it("kicks in play take none from the two after a tilt", () => {
    const r = wedged();
    kicksIn(r, 4 * T);
    nudgeTimes(r, 4);
    expect(r.session.getState()).toBe("tilted");
    const seen = kicksIn(r, SEARCH_OUT_TICKS);
    expect(seen.map((kick) => kick.split(": ")[1])).toEqual([
      "A right",
      "B left",
      "A right",
      "B left",
    ]);
    expect(r.session.getGiveUpCount()).toBe(2);
    expect(r.session.getState()).toBe("bonus");
  });
});
