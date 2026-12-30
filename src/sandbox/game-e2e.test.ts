import { describe, it, expect, vi } from "vitest";

import type { FlipperController, FlipperPhase } from "../control/flipper-controller";
import type { PlungerController } from "../control/plunger-controller";
import { BONUS_MAX_ROWS, bonusDurationSteps } from "../game/bonus";
import type { GameSession, GameSessionOptions } from "../game/game-session";
import { HighScore } from "../game/high-score";
import type { Missions } from "../game/missions";
import type { Multiball } from "../game/multiball";
import { BestRank } from "../game/ranks";
import type { ReactiveElements, RuleHooks } from "../game/reactive-elements";
import type { TableTargets } from "../game/table-targets";
import { composeGame, type ComposeOptions } from "../harness/compose-game";
import { madeUpHit, TableWithHits } from "../harness/table-with-hits";
import { FlipperInput, type KeyEventLike } from "../input/flipper-input";
import { GameInput } from "../input/game-input";
import { PlungerInput } from "../input/plunger-input";
import {
  BALL_SAVE_STEPS,
  BUMPER_POINTS,
  NUDGE_COOLDOWN_STEPS,
  NUDGE_SPEED,
  SAUCER_POINTS,
  WARNING_FLASH_STEPS,
} from "../game/tuning";
import {
  BALL_LINEAR_DAMPING,
  BALL_RADIUS_M,
  FIXED_DT,
  PLUNGER_CHARGE_RATE,
  PLUNGER_MAX_CHARGE,
} from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, BallState, CollisionEvent, Vec2 } from "../physics/types";
import { FixedStepLoop } from "../sim/loop";
import {
  CHUTE_X,
  PLUNGER_REST,
  PLUNGER_ZONE,
  RESERVED_SPACE,
  SAUCER_RADIUS_M,
} from "../table/spec";
import {
  BonusView,
  formatScore,
  HudView,
  NEW_BEST_STATUS_STEPS,
  RANK_NAMES,
  type TextSink,
} from "../ui/hud";

// Heavy simulation suite: the 5 s default timeout is too tight under load, so
// this file alone gets 30 s (05-REVIEW IN-07; the fast suites keep the default).
vi.setConfig({ testTimeout: 30_000 });

/**
 * Headless no-mock proof of the whole game (plan 04-05, GAME-02): the game of
 * `main.ts`, from the same `composeGame` (09 D-34), driven by synthetic keys on the
 * real table.
 *
 * Around it: a no-options `PlanckWorld` (TABLE_SPEC), the three inputs, not attached
 * to a window, and the real `FixedStepLoop`. The flippers are pressed only in the
 * relay and stale-Shift cases, so every other launched ball eventually drains (the
 * 04-03 dead-flipper energy bound).
 *
 * It also carries the real-world cases of the retired sandbox ball feed
 * (03-REVIEW CR-01) into a started game: the parked ball sits BELOW the drain
 * line (PLUNGER_REST.y 6.2 > DRAIN_Y 6.05), so only a bus drain may replace it;
 * a launch at real render cadences keeps the same ball; and the IN-02 plunger
 * fix is proven live through `applyEdges` with `isHeld()`.
 *
 * Plan 06-05 (PLSH-06, D-12): every drain enters the counted "bonus" state before
 * the next serve or game over; `finishTally` runs it out. A flipper press during a
 * tally ends it, as in the browser (since 09-01; before, this file never told the
 * session about a press). No case here presses a flipper during a tally, so every
 * tally runs its full counted length.
 */

/** Steps until a held charge reaches the cap (the clamp lands on this step). */
const STEPS_TO_CAP = Math.ceil(PLUNGER_MAX_CHARGE / (PLUNGER_CHARGE_RATE * FIXED_DT));

/** Settle steps for a freshly served ball on the plunger. */
const SETTLE_STEPS = 60;

/** Per-ball cap on the wait for the drain: 60 simulated seconds. */
const DRAIN_CAP_STEPS = Math.round(60 / FIXED_DT);

/** One fixed step per render frame. */
const FRAME_120_HZ = 1000 / 120;

/**
 * Ball 1's plunger hold: a part charge that sends the ball through top rollover
 * 401 (lighting it) and then on to the drain on this table, so the restart's
 * light reset has a lit rollover to clear. Balls 2 and 3 use a full charge.
 * Holds that reach 401 first: 61 to 64 steps with the 0.2 m ball, 60 to 62 on the
 * refits (08-10).
 */
const LIGHTING_HOLD_STEPS = 61;

/** A full-charge hold: past the cap, so the charge is clamped at 1. */
const FULL_HOLD_STEPS = STEPS_TO_CAP + 10;

/** The top rollovers (spec ids 400..402). */
const ROLLOVER_IDS = [400, 401, 402] as const;

function key(code: string): KeyEventLike {
  return { code, repeat: false, preventDefault: () => {} };
}
const SPACE = key("Space");
const ENTER = key("Enter");

interface Game {
  readonly world: PlanckWorld;
  readonly input: FlipperInput;
  readonly controller: FlipperController;
  readonly leftFlipperId: number;
  readonly rightFlipperId: number;
  readonly session: GameSession;
  readonly reactive: ReactiveElements;
  readonly missions: Missions;
  readonly multiball: Multiball;
  readonly targets: TableTargets;
  readonly plunger: PlungerController;
  readonly plungerInput: PlungerInput;
  readonly gameInput: GameInput;
  readonly chuteTopY: number;
  /** Every drain event seen on the bus, in order. */
  readonly drainedIds: BallId[];
  /** Every ball id that appeared in any bus event. */
  readonly touchedIds: Set<BallId>;
  /**
   * Called after every render frame, as `main.ts` calls `hudView.update()`
   * right after drawing; null when nothing listens.
   */
  onFrame: (() => void) | null;
  /** One render frame of `deltaMs`; returns the fixed steps it ran. */
  frame(deltaMs: number): number;
  /** The ball in play; throws if it is not on the table. */
  ball(): BallState;
}

/**
 * The game of `main.ts`. `options` are merged over its `{ plunger }` (production
 * defaults otherwise). `hooksFor` replaces the rule hooks (the session itself), e.g.
 * to deny the center-post kickback so a drain falls to the backstop. `compose` goes over
 * the options of the composition, and `world` replaces the plain table.
 */
function makeGame(
  options: GameSessionOptions = {},
  hooksFor: (session: GameSession) => RuleHooks = (session) => session,
  compose: ComposeOptions = {},
  world: PlanckWorld = new PlanckWorld(),
): Game {
  const input = new FlipperInput();
  const plungerInput = new PlungerInput();
  const gameInput = new GameInput();
  const {
    controller,
    plunger,
    router,
    session,
    reactive,
    missions,
    multiball,
    targets,
    leftFlipperId,
    rightFlipperId,
    beforeStep,
    afterStep,
  } = composeGame(world, {
    session: options,
    isHeld: (side) => input.isHeld(side),
    hooksFor,
    ...compose,
  });

  const loop = new FixedStepLoop(world);

  const drainedIds: BallId[] = [];
  const touchedIds = new Set<BallId>();
  router.register((e) => {
    if (e.elementKind === "drain") drainedIds.push(e.ballId);
    touchedIds.add(e.ballId);
  });

  function onFixedStep(): void {
    const edges = input.drainEdges();
    const pe = plungerInput.drainEdges();
    beforeStep(edges, pe, plungerInput.isHeld(), gameInput.drainEdges());
  }

  const chute = world.getElements().find((el) => el.kind === "chute");
  if (!chute) throw new Error("table has no chute");
  const chuteTopY = Math.min(...chute.vertices.map((v) => v.y));

  const game: Game = {
    world,
    input,
    controller,
    leftFlipperId,
    rightFlipperId,
    session,
    reactive,
    missions,
    multiball,
    targets,
    plunger,
    plungerInput,
    gameInput,
    chuteTopY,
    drainedIds,
    touchedIds,
    onFrame: null,
    frame: (deltaMs) => {
      const steps = loop.advance(deltaMs, onFixedStep, afterStep);
      game.onFrame?.();
      return steps;
    },
    ball: () => {
      const id = session.activeBallId;
      const b = world.getBalls().find((x) => x.id === id);
      if (!b) throw new Error(`active ball ${id} missing`);
      return b;
    },
  };
  return game;
}

/**
 * The ball save disabled (plan 06-07): the legacy cases that launch and drain
 * to count balls, whose early drains would otherwise be saved.
 */
const NO_SAVE: GameSessionOptions = { ballSaveSteps: 0 };

/** Run render frames of `deltaMs` until `steps` fixed steps have elapsed. */
function runSteps(g: Game, deltaMs: number, steps: number): void {
  let done = 0;
  while (done < steps) done += g.frame(deltaMs);
}

/** Cap on the steps `finishTally` runs (the longest tally is 456). */
const TALLY_CAP_STEPS = 600;

/**
 * Run fixed steps until the session leaves the "bonus" state; returns the steps
 * run. Throws if the tally does not end within `TALLY_CAP_STEPS`.
 */
function finishTally(g: Game): number {
  let steps = 0;
  while (g.session.getState() === "bonus") {
    if (steps >= TALLY_CAP_STEPS) {
      throw new Error(`bonus tally did not end within ${TALLY_CAP_STEPS} steps`);
    }
    steps += g.frame(FRAME_120_HZ);
  }
  return steps;
}

/** Press and release Enter, then run one render frame's worth of fixed steps. */
function pressEnter(g: Game, deltaMs = FRAME_120_HZ): void {
  g.gameInput.handleKeyDown(ENTER);
  g.gameInput.handleKeyUp(ENTER);
  runSteps(g, deltaMs, 1);
}

function inZone(b: { x: number; y: number }): boolean {
  const z = PLUNGER_ZONE;
  return b.x >= z.minX && b.x <= z.maxX && b.y >= z.minY && b.y <= z.maxY;
}

/** Settle, hold Space for `holdSteps`, release, then run until the ball in play drains. */
function launchAndDrain(g: Game, holdSteps: number): { scoreBefore: number; scoreAfter: number } {
  runSteps(g, FRAME_120_HZ, SETTLE_STEPS);
  g.plungerInput.handleKeyDown(SPACE);
  runSteps(g, FRAME_120_HZ, holdSteps);
  g.plungerInput.handleKeyUp(SPACE);

  const id = g.session.activeBallId;
  for (let steps = 0; steps < DRAIN_CAP_STEPS;) {
    const scoreBefore = g.session.getScore();
    steps += g.frame(FRAME_120_HZ);
    if (g.drainedIds.includes(id)) return { scoreBefore, scoreAfter: g.session.getScore() };
  }
  throw new Error(`ball ${id} did not drain within ${DRAIN_CAP_STEPS} steps`);
}

describe("game e2e (GAME-02): Enter, three balls on the real table, game over, restart", () => {
  it("plays a full 3-ball game through the main.ts composition", () => {
    const g = makeGame(NO_SAVE);

    // Boot: attract, no ball, and the plunger has nothing to launch.
    expect(g.world.getBalls()).toHaveLength(0);
    expect(g.session.getState()).toBe("game-over");
    expect(g.session.hasPlayed()).toBe(false);
    expect(g.session.activeBallId).toBe(-1);
    g.plungerInput.handleKeyDown(SPACE);
    runSteps(g, FRAME_120_HZ, FULL_HOLD_STEPS);
    g.plungerInput.handleKeyUp(SPACE);
    runSteps(g, FRAME_120_HZ, 60);
    expect(g.world.getBalls()).toHaveLength(0);
    expect(g.session.getState()).toBe("game-over");

    // Enter starts a game: one ball parked in the plunger zone.
    pressEnter(g);
    expect(g.session.getState()).toBe("playing");
    expect(g.session.getBall()).toBe(1);
    expect(g.session.getScore()).toBe(0);
    expect(g.world.getBalls()).toHaveLength(1);
    expect(inZone(g.ball())).toBe(true);
    expect(g.ball().x).toBeCloseTo(PLUNGER_REST.x, 9);

    for (let n = 1; n <= 3; n++) {
      expect(g.session.getBall()).toBe(n);
      if (n === 2) {
        // Enter mid-game is ignored.
        const id = g.session.activeBallId;
        pressEnter(g);
        expect(g.session.getBall()).toBe(2);
        expect(g.session.activeBallId).toBe(id);
        expect(g.world.getBalls()).toHaveLength(1);
      }
      const drained = g.session.activeBallId;
      const { scoreBefore, scoreAfter } = launchAndDrain(
        g,
        n === 1 ? LIGHTING_HOLD_STEPS : FULL_HOLD_STEPS,
      );
      // Lights persist across balls: rollover 401 stays lit from ball 1 on.
      expect(g.reactive.isLit(401)).toBe(true);

      // The drain enters the bonus tally: no ball, flippers off, then the
      // credit lands as the tally ends.
      expect(g.session.getState()).toBe("bonus");
      expect(g.world.getBalls()).toHaveLength(0);
      expect(g.session.activeBallId).toBe(-1);
      expect(g.controller.isEnabled()).toBe(false);
      const total = g.session.getBonusTotal();
      finishTally(g);
      const scoreFinal = g.session.getScore();
      expect(scoreFinal - scoreAfter).toBe(total);

      if (n < 3) {
        expect(g.session.getState()).toBe("playing");
        expect(g.session.getBall()).toBe(n + 1);
        expect(g.session.activeBallId).not.toBe(drained);
        const balls = g.world.getBalls();
        expect(balls).toHaveLength(1);
        expect(balls[0]?.id).toBe(g.session.activeBallId);
        expect(balls[0]?.x).toBe(PLUNGER_REST.x);
        expect(balls[0]?.y).toBe(PLUNGER_REST.y);
      } else {
        expect(g.session.getState()).toBe("game-over");
        expect(g.world.getBalls()).toHaveLength(0);
        expect(g.session.activeBallId).toBe(-1);
        expect(g.session.isLive()).toBe(false);
        expect(scoreAfter).toBe(scoreBefore);
        runSteps(g, FRAME_120_HZ, 120);
        expect(g.session.getScore()).toBe(scoreFinal);
        expect(g.world.getBalls()).toHaveLength(0);
      }
    }
    expect(g.session.getScore()).toBeGreaterThan(0);

    // Enter after game over: a fresh game at 0 with every light off (R12).
    pressEnter(g);
    expect(g.session.getState()).toBe("playing");
    expect(g.session.getBall()).toBe(1);
    expect(g.session.getScore()).toBe(0);
    expect(g.world.getBalls()).toHaveLength(1);
    for (const r of ROLLOVER_IDS) expect(g.reactive.isLit(r)).toBe(false);
  });
});

const RATES_HZ = [60, 120, 144] as const;

describe("ported ball-feed cases (CR-01) in a started game", () => {
  it("after Enter, the parked ball is never respawned while idle (120 Hz, 1 step/frame)", () => {
    const g = makeGame();
    pressEnter(g);
    const id = g.session.activeBallId;
    for (let i = 0; i < 600; i++) {
      g.frame(FRAME_120_HZ);
      expect(g.session.activeBallId).toBe(id);
      expect(g.world.getBalls()).toHaveLength(1);
    }
    expect(inZone(g.ball())).toBe(true);
    expect(g.session.getBall()).toBe(1);
  });

  for (const hz of RATES_HZ) {
    it(`a full-charge Space launch clears the chute top at ${hz} Hz`, () => {
      const g = makeGame();
      const dt = 1000 / hz;
      pressEnter(g, dt);
      runSteps(g, dt, SETTLE_STEPS);
      const id = g.session.activeBallId;

      g.plungerInput.handleKeyDown(SPACE);
      runSteps(g, dt, FULL_HOLD_STEPS);
      g.plungerInput.handleKeyUp(SPACE);

      let cleared = false;
      let steps = 0;
      while (!cleared && steps < Math.round(3 / FIXED_DT)) {
        steps += g.frame(dt);
        expect(g.session.activeBallId).toBe(id);
        if (g.ball().y < g.chuteTopY) cleared = true;
      }
      expect(cleared).toBe(true);
    });
  }

  it("a minimum-impulse tap at 60 Hz keeps the same ball: it climbs and falls back onto the plunger", () => {
    const g = makeGame();
    const dt = 1000 / 60;
    pressEnter(g, dt);
    runSteps(g, dt, SETTLE_STEPS);
    const id = g.session.activeBallId;
    const restY = g.ball().y;

    g.plungerInput.handleKeyDown(SPACE);
    g.frame(dt);
    g.plungerInput.handleKeyUp(SPACE);

    let minY = restY;
    for (let i = 0; i < 180; i++) {
      g.frame(dt);
      expect(g.session.activeBallId).toBe(id);
      minY = Math.min(minY, g.ball().y);
    }
    expect(restY - minY).toBeGreaterThan(0.3);
    expect(inZone(g.ball())).toBe(true);
  });
});

describe("IN-02 live: a release and re-press inside one fixed-step window", () => {
  it("launches the ball and starts a new charge", () => {
    const g = makeGame();
    pressEnter(g);
    runSteps(g, FRAME_120_HZ, SETTLE_STEPS);
    g.plungerInput.handleKeyDown(SPACE);
    runSteps(g, FRAME_120_HZ, 40);
    expect(g.plunger.getPhase()).toBe("charging");
    const id = g.session.activeBallId;

    // Both edges land before the next step drains the latch.
    g.plungerInput.handleKeyUp(SPACE);
    g.plungerInput.handleKeyDown(SPACE);
    runSteps(g, FRAME_120_HZ, 1);
    expect(g.plunger.getPhase()).toBe("charging");

    // Launched: the ball climbs on every one of the next 10 steps.
    let prevY = g.ball().y;
    for (let i = 0; i < 10; i++) {
      runSteps(g, FRAME_120_HZ, 1);
      const y = g.ball().y;
      expect(y).toBeLessThan(prevY);
      prevY = y;
    }
    expect(g.session.activeBallId).toBe(id);
    expect(g.plunger.getPhase()).toBe("charging");
    expect(g.plunger.getCharge()).toBeGreaterThan(0);
  });
});

/**
 * Nudge (plan 04-06 Task 1, GAME-03, R9): two identical games, A and B, run in
 * lockstep; only A gets the nudge key. An untracked free ball in open field
 * (below the bumper cluster, clear of every element) shows the nudge as a pure
 * velocity change: A minus B is one NUDGE_SPEED along +x, and the
 * positions differ only by that change integrated over one step, never a jump.
 */

/**
 * A free ball in open field below the bumper cluster. Every case asserts it
 * touches nothing in either world, so the point is proven clear, not assumed
 * (the plan point 1.45, 2.2 reached the upper-right bumper within the cooldown).
 */
const FREE_BALL = { x: 1.2, y: 3.8 } as const;
const KEY_X = key("KeyX");

/**
 * Per-step decay of a velocity difference between the twins: both feel the same
 * gravity, so their difference changes only by the ball's linear damping, which
 * Box2D applies as v *= 1 / (1 + dt * k) each step.
 */
const DAMP_PER_STEP = 1 / (1 + FIXED_DT * BALL_LINEAR_DAMPING);

/** Exactly one fixed step (a FIXED_DT frame on a drained accumulator). */
function stepOnce(g: Game): void {
  expect(g.frame(FRAME_120_HZ)).toBe(1);
}

function ballById(g: Game, id: BallId): BallState {
  const b = g.world.getBalls().find((x) => x.id === id);
  if (!b) throw new Error(`ball ${id} missing`);
  return b;
}

interface Twins {
  readonly a: Game;
  readonly b: Game;
  readonly freeA: BallId;
  readonly freeB: BallId;
}

/** Two lockstep games, started (or not), each with the same free ball added. */
function makeTwins(started: boolean): Twins {
  const a = makeGame();
  const b = makeGame();
  if (started) {
    pressEnter(a);
    pressEnter(b);
    runSteps(a, FRAME_120_HZ, SETTLE_STEPS);
    runSteps(b, FRAME_120_HZ, SETTLE_STEPS);
  }
  const freeA = a.world.addBall(FREE_BALL);
  const freeB = b.world.addBall(FREE_BALL);
  stepOnce(a);
  stepOnce(b);
  return { a, b, freeA, freeB };
}

/** Step both twins once. */
function stepBoth(t: Twins): void {
  stepOnce(t.a);
  stepOnce(t.b);
}

/** The free ball in A minus the free ball in B: velocity and position differences. */
function diff(t: Twins): { dvx: number; dvy: number; dx: number; dy: number } {
  const pa = ballById(t.a, t.freeA);
  const pb = ballById(t.b, t.freeB);
  return { dvx: pa.vx - pb.vx, dvy: pa.vy - pb.vy, dx: pa.x - pb.x, dy: pa.y - pb.y };
}

/** Press KeyX in A only (a genuine edge: keyup first, so it always latches). */
function nudgeA(t: Twins): void {
  t.a.gameInput.handleKeyUp(KEY_X);
  t.a.gameInput.handleKeyDown(KEY_X);
}

describe("nudge (GAME-03, R9): a velocity impulse, never a teleport", () => {
  it("KeyX changes the free ball velocity by NUDGE_SPEED along +x, and its position only by the integrated change", () => {
    const t = makeTwins(true);
    const dvExpected = NUDGE_SPEED;

    nudgeA(t);
    stepBoth(t);

    const d = diff(t);
    expect(Math.abs(d.dvx - dvExpected)).toBeLessThanOrEqual(0.03 * dvExpected);
    expect(Math.abs(d.dvy)).toBeLessThanOrEqual(0.03 * dvExpected);
    const dvMag = Math.hypot(d.dvx, d.dvy);
    const dpMag = Math.hypot(d.dx, d.dy);
    expect(dpMag).toBeGreaterThan(0);
    expect(dpMag).toBeLessThanOrEqual(1.05 * dvMag * FIXED_DT);
    // Open field: the free ball touched nothing in either world.
    expect(t.a.touchedIds.has(t.freeA)).toBe(false);
    expect(t.b.touchedIds.has(t.freeB)).toBe(false);
  });

  it("a second nudge inside NUDGE_COOLDOWN_STEPS does nothing; one at the cooldown adds another impulse", () => {
    const t = makeTwins(true);
    const dvExpected = NUDGE_SPEED;

    nudgeA(t);
    stepBoth(t); // the step of the first edge: accepted
    const once = diff(t).dvx;
    expect(Math.abs(once - dvExpected)).toBeLessThanOrEqual(0.03 * dvExpected);

    // Steps 1 .. COOLDOWN-1 after it: a fresh edge is refused (tried at 10 and
    // at the last one), so the difference only decays by the damping.
    let prev = once;
    for (let k = 1; k < NUDGE_COOLDOWN_STEPS; k++) {
      if (k === 10 || k === NUDGE_COOLDOWN_STEPS - 1) nudgeA(t);
      stepBoth(t);
      const now = diff(t).dvx;
      expect(Math.abs(now - prev * DAMP_PER_STEP)).toBeLessThan(1e-9);
      prev = now;
    }

    // Exactly NUDGE_COOLDOWN_STEPS after the first: accepted again, so the
    // difference grows by another impulse on top of the damped carry-over.
    nudgeA(t);
    stepBoth(t);
    const grown = diff(t).dvx - prev * DAMP_PER_STEP;
    expect(Math.abs(grown - dvExpected)).toBeLessThanOrEqual(0.03 * dvExpected);
    expect(t.a.touchedIds.has(t.freeA)).toBe(false);
    expect(t.b.touchedIds.has(t.freeB)).toBe(false);
  });

  it("before Enter (attract), KeyX leaves the free ball bit-identical to its un-nudged twin", () => {
    const t = makeTwins(false);
    expect(t.a.session.getState()).toBe("game-over");
    nudgeA(t);
    stepBoth(t);
    stepBoth(t);
    const pa = ballById(t.a, t.freeA);
    const pb = ballById(t.b, t.freeB);
    expect(pa.x).toBe(pb.x);
    expect(pa.y).toBe(pb.y);
    expect(pa.vx).toBe(pb.vx);
    expect(pa.vy).toBe(pb.vy);
  });
});

/** Fake text node whose setter stores the value and counts every write. */
class CountingSink implements TextSink {
  writes = 0;
  private text: string | null = null;
  get textContent(): string | null {
    return this.text;
  }
  set textContent(value: string | null) {
    this.writes++;
    this.text = value;
  }
}

/** Steps after a nudge keydown before its keyup. */
const NUDGE_KEY_HOLD_STEPS = 2;

/** Spacing between nudge edges: just past the cooldown, so every one is accepted. */
const NUDGE_SPACING_STEPS = NUDGE_COOLDOWN_STEPS + 2;

/** Steps the launched ball runs before the first nudge, so it is in the field. */
const IN_FIELD_STEPS = 120;

describe("HUD walk-through (GAME-01..03): the HUD follows a real game from boot to game over", () => {
  it("shows the start prompt, the ball number, WARNING, TILT, TILT · NO BONUS, BONUS, the next ball and GAME OVER", () => {
    const g = makeGame(NO_SAVE);
    const score = new CountingSink();
    const ball = new CountingSink();
    const status = new CountingSink();
    const hud = new HudView(score, ball, status);
    g.onFrame = () => hud.update(g.session);

    // Boot: attract.
    runSteps(g, FRAME_120_HZ, 1);
    expect(score.textContent).toBe("0");
    expect(ball.textContent).toBe("");
    expect(status.textContent).toBe("PRESS ENTER TO START");

    // Enter, one step: ball 1, plain play.
    pressEnter(g);
    expect(ball.textContent).toBe("BALL 1 / 3");
    expect(status.textContent).toBe("");

    // Settle, full-charge launch, and let the ball reach the field.
    runSteps(g, FRAME_120_HZ, SETTLE_STEPS);
    g.plungerInput.handleKeyDown(SPACE);
    runSteps(g, FRAME_120_HZ, FULL_HOLD_STEPS);
    g.plungerInput.handleKeyUp(SPACE);
    runSteps(g, FRAME_120_HZ, IN_FIELD_STEPS);
    const tiltedId = g.session.activeBallId;
    expect(g.drainedIds).not.toContain(tiltedId);

    // Four rapid nudges, each just past the cooldown: the third warns, the
    // fourth tilts, and the ball line stays on ball 1.
    for (let n = 1; n <= 4; n++) {
      g.gameInput.handleKeyDown(KEY_X);
      runSteps(g, FRAME_120_HZ, NUDGE_KEY_HOLD_STEPS);
      g.gameInput.handleKeyUp(KEY_X);
      expect(g.session.activeBallId).toBe(tiltedId);
      if (n === 3) expect(status.textContent).toBe("WARNING");
      if (n === 4) {
        expect(status.textContent).toBe("TILT");
        expect(ball.textContent).toBe("BALL 1 / 3");
      } else {
        runSteps(g, FRAME_120_HZ, NUDGE_SPACING_STEPS - NUDGE_KEY_HOLD_STEPS);
      }
    }

    // The tilted ball drains: its bonus is forfeit for a fixed hold, then
    // ball 2 is served clean.
    let steps = 0;
    while (!g.drainedIds.includes(tiltedId)) {
      if (steps >= DRAIN_CAP_STEPS) throw new Error(`tilted ball ${tiltedId} did not drain`);
      steps += g.frame(FRAME_120_HZ);
    }
    expect(g.session.getState()).toBe("bonus");
    expect(ball.textContent).toBe("BALL 1 / 3");
    expect(status.textContent).toBe("TILT · NO BONUS");
    finishTally(g);
    expect(ball.textContent).toBe("BALL 2 / 3");
    expect(status.textContent).toBe("");

    // Balls 2 and 3 play out as in the 3-ball scenario, each through its tally.
    launchAndDrain(g, FULL_HOLD_STEPS);
    expect(ball.textContent).toBe("BALL 2 / 3");
    expect(status.textContent).toBe(`BONUS ${formatScore(g.session.getBonusTotal())}`);
    finishTally(g);
    expect(ball.textContent).toBe("BALL 3 / 3");
    expect(status.textContent).toBe("");
    launchAndDrain(g, FULL_HOLD_STEPS);
    expect(ball.textContent).toBe("BALL 3 / 3");
    expect(status.textContent).toBe(`BONUS ${formatScore(g.session.getBonusTotal())}`);
    finishTally(g);
    expect(g.session.getState()).toBe("game-over");
    expect(ball.textContent).toBe("");
    // The first scoring game beats the session's empty in-memory best (06-11,
    // PLSH-08): NEW HIGH SCORE holds for NEW_BEST_STATUS_STEPS, then the prompt.
    expect(g.session.getScore()).toBeGreaterThan(0);
    expect(g.session.isNewBest()).toBe(true);
    expect(status.textContent).toBe("NEW HIGH SCORE");
    runSteps(g, FRAME_120_HZ, NEW_BEST_STATUS_STEPS);
    expect(status.textContent).toBe("GAME OVER · PRESS ENTER");
    expect(score.textContent).toBe(formatScore(g.session.getScore()));

    // Write-on-change on the real table: each line was written once per change
    // of its own inputs. Ball (state or ball): "", BALL 1, BALL 1 again on the
    // tilt and on its forfeit hold (state changes), BALL 2, BALL 2 on its tally,
    // BALL 3, BALL 3 on its tally, "". Status: attract, "", WARNING, TILT,
    // TILT · NO BONUS, "", BONUS (once for the whole tally), "", BONUS,
    // NEW HIGH SCORE, GAME OVER.
    expect(ball.writes).toBe(9);
    expect(status.writes).toBe(11);
  });
});

/** An element whose attributes nobody looks at. */
const NO_ATTRS = { setAttribute: () => {}, removeAttribute: () => {} };

describe("Stoke the Coils from the cup to the HUD (MISS-01, RANK-01, 10 D-02, D-07)", () => {
  /** 1 cm outside the capture radius, right above the cup: the ball falls in by itself. */
  const ABOVE_CUP = {
    x: RESERVED_SPACE.saucer.center.x,
    y: RESERVED_SPACE.saucer.center.y - SAUCER_RADIUS_M - 0.01,
  };
  /** The three bumpers of the table, hit in turn: each rests for some steps after a hit. */
  const BUMPERS = [200, 201, 202];

  /** A started game served above the cup, at the end of the step of the first catch. */
  function catchFirstBall(compose: ComposeOptions = {}) {
    const world = new TableWithHits();
    const g = makeGame(NO_SAVE, undefined, { spawn: ABOVE_CUP, ...compose }, world);
    const rank = new CountingSink();
    const mission = new CountingSink();
    const count = new CountingSink();
    const sink = new CountingSink();
    const lines = {
      missions: g.missions,
      rank,
      bestRank: sink,
      mission,
      count,
      time: sink,
      timeAttr: NO_ATTRS,
    };
    const hud = new HudView(sink, sink, sink, null, null, null, null, lines);
    g.onFrame = () => hud.update(g.session);
    runSteps(g, FRAME_120_HZ, 1);
    expect([rank.textContent, mission.textContent]).toEqual(["", ""]); // attract
    pressEnter(g);
    for (let i = 0; !g.session.isBallHeld(); i++) {
      if (i > 60) throw new Error("the ball did not fall into the cup");
      runSteps(g, FRAME_120_HZ, 1);
    }
    let hits = 0;
    /** One step with a hit on the next bumper in it, after 10 steps in which it re-arms. */
    const hitNextBumper = (): void => {
      runSteps(g, FRAME_120_HZ, 10);
      world.hits.push(madeUpHit("bumper", BUMPERS[hits++ % BUMPERS.length] ?? -1));
      runSteps(g, FRAME_120_HZ, 1);
    };
    return { g, world, rank, mission, count, hitNextBumper };
  }

  /** Until the cup has sent the ball off, then keep it still where it meets nothing. */
  function parkAfterEject(g: Game): void {
    for (let i = 0; g.session.isBallHeld(); i++) {
      if (i > 300) throw new Error("the ball never left the cup");
      runSteps(g, FRAME_120_HZ, 1);
    }
    runSteps(g, FRAME_120_HZ, 40);
    const { id, x, y } = g.ball();
    g.world.holdBall(id, x, y);
  }

  /** Show the tally of `g` in a panel from now on. Returns what it says. */
  function watchPanel(g: Game) {
    const attrs = NO_ATTRS;
    const labels = Array.from({ length: BONUS_MAX_ROWS }, () => new CountingSink());
    const [name, multiplier, total, value] = [0, 1, 2, 3].map(() => new CountingSink());
    if (!name || !multiplier || !total || !value) throw new Error("no sinks");
    const view = new BonusView(
      attrs,
      labels.map(() => attrs),
      labels,
      labels.map(() => value),
      attrs,
      total,
      { row: attrs, name, multiplier },
    );
    view.update(g.session);
    g.onFrame = () => view.update(g.session);
    return () => ({
      rows: labels.map((label) => label.textContent ?? ""),
      rank: `${name.textContent} ${multiplier.textContent}`,
      total: total.textContent,
    });
  }

  /** Two of the three drop targets, each hit on its face. */
  const hitTarget = (index: 0 | 1): CollisionEvent =>
    madeUpHit("target", 720 + index, { x: 0.07, y: [2.28, 2.51][index] ?? NaN });
  const DRAIN_ID = 600;

  it("a catch starts it, nine hits leave it running, and the tenth pays and promotes in its step", () => {
    const { g, rank, mission, count, hitNextBumper } = catchFirstBall();
    expect(g.session.getScore()).toBe(SAUCER_POINTS);
    expect(g.missions.getMission()).toBe(0);
    expect(mission.textContent).toBe("STOKE THE COILS");
    expect(count.textContent).toBe("0/10");
    expect(rank.textContent).toBe("RANK STOWAWAY");

    for (let n = 1; n <= 9; n++) {
      hitNextBumper();
      expect(g.session.getScore()).toBe(SAUCER_POINTS + n * BUMPER_POINTS);
      expect(count.textContent).toBe(`${n}/10`);
    }
    expect(g.missions.getMission()).toBe(0);
    expect(rank.textContent).toBe("RANK STOWAWAY");

    hitNextBumper();
    expect(g.session.getScore()).toBe(SAUCER_POINTS + 10 * BUMPER_POINTS + 50_000);
    expect(g.missions.getMission()).toBe(-1);
    expect(g.missions.getRank()).toBe(2);
    expect(mission.textContent).toBe("SHOOT THE SAUCER");
    expect(rank.textContent).toBe("RANK WICKHAND");

    // On change only. Mission: "", SHOOT THE SAUCER, STOKE THE COILS, SHOOT THE SAUCER.
    // Count: "", 0 to 9, "".
    expect(mission.writes).toBe(4);
    expect(count.writes).toBe(12);
    expect(rank.writes).toBe(3);
  });

  it.each([
    ["runs out", false, 216],
    ["is skipped by a bat press", true, 1],
  ])(
    "a ball with two targets at Wickhand is paid double when its tally %s (BONUS-01, 10 D-26, D-27)",
    (_, press, lasts) => {
      const { g, world, hitNextBumper } = catchFirstBall();
      for (let n = 0; n < 10; n++) hitNextBumper();
      expect(g.missions.getRank()).toBe(2);
      parkAfterEject(g);
      for (const index of [0, 1] as const) {
        world.hits.push(hitTarget(index));
        runSteps(g, FRAME_120_HZ, 10);
      }
      world.hits.push(madeUpHit("drain", DRAIN_ID, undefined, g.session.activeBallId));
      runSteps(g, FRAME_120_HZ, 1);

      expect(g.session.getState()).toBe("bonus");
      const tally = g.session.getBonusTally();
      expect(tally).toMatchObject({ rows: 1, places: 2, multiplier: 2, total: 4000 });
      expect([tally.kinds[0], tally.counts[0], tally.values[0]]).toEqual(["targets", 2, 2000]);
      const before = g.session.getScore();
      const panel = watchPanel(g);
      if (press) g.input.handleKeyDown(KEY_Z);
      expect(finishTally(g)).toBe(lasts);
      expect(g.session.getScore()).toBe(before + 4000);
      // What the player reads is what the player gets.
      expect(panel()).toEqual({
        rows: ["TARGETS × 2", "", "", "", "", ""],
        rank: "WICKHAND × 2",
        total: formatScore(g.session.getScore() - before),
      });
      expect(g.session.getBall()).toBe(2);
      // Once only. The next thing that pays is the cup, into which ball 2 falls.
      for (let i = 0; !g.session.isBallHeld(); i++) {
        if (i > 60) throw new Error("ball 2 did not fall into the cup");
        expect(g.session.getScore()).toBe(before + 4000);
        runSteps(g, FRAME_120_HZ, 1);
      }
      expect(g.session.getScore()).toBe(before + 4000 + SAUCER_POINTS);
    },
  );

  it("a promotion on the step of the drain counts for that ball's bonus (RANK-02, 10 D-13)", () => {
    const { g, world, hitNextBumper } = catchFirstBall();
    for (let n = 0; n < 9; n++) hitNextBumper();
    parkAfterEject(g);
    world.hits.push(hitTarget(0));
    runSteps(g, FRAME_120_HZ, 10);
    expect(g.missions.getRank()).toBe(1);
    // The drain is reported first, and the hit that completes the mission after it.
    world.hits.push(madeUpHit("drain", DRAIN_ID, undefined, g.session.activeBallId));
    world.hits.push(madeUpHit("bumper", BUMPERS[0] ?? -1));
    runSteps(g, FRAME_120_HZ, 1);
    expect(g.missions.getRank()).toBe(2);
    expect(g.session.getState()).toBe("bonus");
    expect(g.session.getBonusTally()).toMatchObject({
      rows: 1,
      places: 2,
      multiplier: 2,
      total: 2000,
    });
  });

  it("without the mission rules a catch starts nothing and both lines stay empty", () => {
    const { g, rank, mission, hitNextBumper } = catchFirstBall({ missionRules: false });
    for (let n = 0; n < 10; n++) hitNextBumper();
    expect(g.session.getScore()).toBe(SAUCER_POINTS + 10 * BUMPER_POINTS);
    expect(g.missions.getMission()).toBe(-1);
    expect(g.missions.getRank()).toBe(0);
    expect([rank.textContent, mission.textContent]).toEqual(["", ""]);
  });
});

const CUP = RESERVED_SPACE.saucer.center;
/** On the way into the cup from above. */
const TO_CUP = [
  { x: CUP.x, y: 3.5 },
  { x: CUP.x, y: CUP.y - SAUCER_RADIUS_M - 0.01 },
];
/** The capture radius, the eject and the way out of it. */
const CLEAR_OF_CUP = 40;
/** The time of a mission and its grace. */
const CLOCK = 4800;
const GRACE = 240;

/**
 * A game whose every text is written down, with balls that the test moves by hand. Between the
 * shots it holds a ball still in the field, where it stays "in play" for the rules.
 */
function walk(options: GameSessionOptions, compose: ComposeOptions = {}) {
  const world = new TableWithHits();
  const g = makeGame(options, undefined, compose, world);
  const other = new CountingSink();
  const status = new CountingSink();
  /** What the status line said, in order, each with the step on which it came. */
  const said: [string, number][] = [];
  const [rank, ball, bestRank, mission, best, count, time] = Array.from(
    { length: 7 },
    () => new CountingSink(),
  );
  if (!rank || !ball || !bestRank || !mission || !best || !count || !time) throw new Error();
  const [timeAttrs, hintAttrs] = [new Map<string, string>(), new Map<string, string>()];
  const sinkOf = (attrs: Map<string, string>) => ({
    setAttribute: (name: string, value: string) => void attrs.set(name, value),
    removeAttribute: (name: string) => void attrs.delete(name),
  });
  const timeAttr = sinkOf(timeAttrs);
  const lines = { missions: g.missions, rank, bestRank, mission, count, time, timeAttr };
  const hint = sinkOf(hintAttrs);
  const hud = new HudView(other, ball, status, best, null, hint, g.targets, lines, g.multiball);
  /** Every step on which the hint to launch showed. */
  const hinted: number[] = [];
  g.onFrame = () => {
    hud.update(g.session);
    if (hintAttrs.get("data-ready") === "true") hinted.push(g.session.getStep());
    const text = status.textContent ?? "";
    if (text !== said.at(-1)?.[0]) said.push([text, g.session.getStep()]);
  };
  const step = (n = 1): void => runSteps(g, FRAME_120_HZ, n);
  const until = (done: () => boolean, cap: number, what: string): void => {
    for (let i = 0; !done(); i++) {
      if (i >= cap) throw new Error(`${what}: not within ${cap} steps`);
      step();
    }
  };
  /** Rank line and mission line, each as its left and its right part. */
  const shown = (): string[] =>
    [
      [rank.textContent, `${ball.textContent}${bestRank.textContent}`],
      [`${mission.textContent}${best.textContent}`, `${count.textContent} ${time.textContent}`],
    ].map((line) => line.join(" | ").trim());
  const park = (id = g.session.activeBallId, at: Vec2 = ballById(g, id)): void =>
    world.holdBall(id, at.x, at.y);
  /** Take a ball to the cup, up to the step of the catch. */
  const catchBall = (id = g.session.activeBallId): void => {
    for (const place of TO_CUP) {
      world.holdBall(id, place.x, place.y);
      step();
    }
    world.releaseBall(id, 0, 2);
    step();
    expect(g.session.isBallHeld()).toBe(true);
  };
  /** Until the cup has sent the ball off. */
  const eject = (): void => until(() => !g.session.isBallHeld(), 300, "eject");
  const drain = (id = g.session.activeBallId): void => {
    world.hits.push(madeUpHit("drain", 600, undefined, id));
    step();
  };
  return {
    g,
    world,
    status,
    said,
    mission,
    time,
    isLow: () => timeAttrs.get("data-low") === "true",
    isFrozen: () => timeAttrs.get("data-frozen") === "true",
    hinted,
    step,
    until,
    shown,
    park,
    catchBall,
    eject,
    drain,
  };
}

/** The texts of a line, each with the steps it stood for, the last one up to step `end`. */
const lengths = (said: readonly [string, number][], end: number): [string, number][] =>
  said.map(([text, step], i) => [text, (said[i + 1]?.[1] ?? end) - step]);

/**
 * Rank line and mission line in every state of a game that is really played (10-05, MISS-03,
 * RANK-02): the clock comes from the session, which knows where the ball is.
 */
describe("rank line and mission line through a real game (MISS-03, MISS-06, RANK-02, 10 D-17, D-19)", () => {
  it("UI acceptance 6: from the prompt over a mission, a tilt and a tally to game over", () => {
    const stored = (value: string) => ({ getItem: () => value, setItem: () => {} });
    const { g, world, step, until, shown, park, catchBall, eject, drain } = walk(
      { ...NO_SAVE, highScore: new HighScore(stored("48250")) },
      { bestRank: new BestRank(stored("4")) },
    );
    step();
    expect(shown()).toEqual(["| BEST SKYKEEPER", "HIGH SCORE 48,250 |"]);
    pressEnter(g);
    until(() => g.session.isBallOnPlunger(), 120, "ball on the plunger");
    expect(shown()).toEqual(["RANK STOWAWAY | BALL 1 / 3", "SHOOT THE SAUCER |"]);

    // Ball 1: Stoke the Coils, up to the promotion, then the ball is lost.
    catchBall();
    expect(shown()).toEqual(["RANK STOWAWAY | BALL 1 / 3", "STOKE THE COILS | 0/10 40s"]);
    eject();
    step(CLEAR_OF_CUP);
    park();
    const bumper = (n: number): void => {
      world.hits.push(madeUpHit("bumper", [200, 201, 202][n % 3] ?? -1));
      step(10);
    };
    for (let n = 0; n < 9; n++) bumper(n);
    expect(shown()[1]).toBe("STOKE THE COILS | 9/10 39s");
    until(() => g.missions.getSecondsLeft() === 5, CLOCK, "last 5 s");
    expect(shown()[1]).toBe("STOKE THE COILS | 9/10 5s");
    until(() => g.missions.isInGrace(), CLOCK, "grace");
    expect(shown()[1]).toBe("STOKE THE COILS | 9/10 0s");
    bumper(9);
    expect(shown()).toEqual(["RANK WICKHAND | BALL 1 / 3", "SHOOT THE SAUCER |"]);
    drain();
    expect(g.session.getState()).toBe("bonus");
    expect(shown()).toEqual(["RANK WICKHAND | BALL 1 / 3", "|"]);
    finishTally(g);

    // Ball 2: the next mission of the queue, ended by a tilt.
    expect(shown()).toEqual(["RANK WICKHAND | BALL 2 / 3", "SHOOT THE SAUCER |"]);
    catchBall();
    expect(shown()[1]).toBe("CRANK THE DYNAMO | 0/15 40s");
    until(
      () => {
        g.gameInput.handleKeyDown(KEY_X);
        g.gameInput.handleKeyUp(KEY_X);
        return g.session.getState() === "tilted";
      },
      4 * NUDGE_SPACING_STEPS,
      "tilt",
    );
    expect(shown()).toEqual(["RANK WICKHAND | BALL 2 / 3", "|"]);
    eject();
    drain();
    expect(g.session.isBonusForfeit()).toBe(true);
    expect(shown()).toEqual(["RANK WICKHAND | BALL 2 / 3", "|"]);
    finishTally(g);

    // Ball 3 without a mission, and the end.
    step(SETTLE_STEPS);
    drain();
    finishTally(g);
    expect(g.session.getState()).toBe("game-over");
    // This game paid more than the stored 48,250.
    const best = g.session.getScore();
    expect(best).toBeGreaterThan(48_250);
    expect(shown()).toEqual(["WICKHAND | BEST SKYKEEPER", `HIGH SCORE ${formatScore(best)} |`]);

    // And a second game starts as the first one did.
    pressEnter(g);
    expect(shown()).toEqual(["RANK STOWAWAY | BALL 1 / 3", "SHOOT THE SAUCER |"]);
  });

  it("UI acceptance 7 and 8: 40 to 1 in 120 steps each, 0 in the grace, and still for a ball that does not play", () => {
    const { g, world, time, isLow, step, until, shown, park, catchBall, drain } = walk({
      ballSaveSteps: 20_000,
    });
    pressEnter(g);
    until(() => g.session.isBallOnPlunger(), 120, "ball on the plunger");
    catchBall();
    /** The time has to stand on `text` for as long as `during()` says, on every step. */
    const stands = (text: string, during: () => boolean, cap: number, what: string): number => {
      let steps = 0;
      until(
        () => {
          if (!during()) return true;
          expect(time.textContent, what).toBe(text);
          steps++;
          return false;
        },
        cap,
        what,
      );
      return steps;
    };
    // Held in the cup.
    expect(stands("40s", () => g.session.isBallHeld(), 300, "hold")).toBeGreaterThan(170);
    // The steps in which the time counts from here on: 120 for each second.
    let left = CLOCK;
    const play = (steps: number): void => {
      for (let i = 0; i < steps; i++) {
        step();
        left--;
        expect(time.textContent, `${left} steps left`).toBe(`${Math.ceil(left / 120)}s`);
        expect(isLow()).toBe(left <= 600);
      }
    };
    play(CLEAR_OF_CUP);
    park();
    play(1200 - CLEAR_OF_CUP);
    expect(time.textContent).toBe("30s");
    play(60);

    // The ball save brings it back: on the plunger, and in the chute at the launch.
    drain();
    expect(g.session.getReserveCount()).toBe(1);
    left--;
    const served = g.session.activeBallId;
    stands("30s", () => !g.session.isBallOnPlunger(), 300, "serve");
    let waits = 0;
    expect(stands("30s", () => waits++ < 400, 500, "plunger")).toBe(400);
    g.plungerInput.handleKeyDown(SPACE);
    step(30);
    g.plungerInput.handleKeyUp(SPACE);
    // A weak launch: it goes up in the chute, falls back and rests, and nothing counts.
    until(() => g.ball().vy > 1, 300, "weak launch");
    expect(g.ball().x).toBeGreaterThan(CHUTE_X);
    stands("30s", () => !g.session.isBallOnPlunger(), 600, "chute at the launch");
    expect(g.session.activeBallId).toBe(served);
    expect(g.missions.getStepsLeft()).toBe(left);

    // In play, back into the open chute: the clock runs until the ball rests.
    world.holdBall(served, 1.45, 3.5);
    step(2);
    left = g.missions.getStepsLeft();
    world.holdBall(served, PLUNGER_REST.x, 4);
    step();
    world.releaseBall(served, 0, 0);
    left--;
    let falling = 0;
    while (!inZone(g.ball()) || Math.abs(g.ball().vy) > 0.05) {
      play(1);
      if (++falling > 600) throw new Error("the ball did not come to rest");
    }
    expect(falling).toBeGreaterThan(30);
    until(() => g.session.isBallOnPlunger(), 120, "rest");
    left = g.missions.getStepsLeft();
    const atRest = time.textContent ?? "";
    waits = 0;
    stands(atRest, () => waits++ < 300, 400, "after the fall");
    expect(g.missions.getStepsLeft()).toBe(left);

    // In play up to the end of the time.
    world.holdBall(served, 1.45, 3.5);
    until(() => g.missions.getStepsLeft() < left, 5, "in play");
    left = g.missions.getStepsLeft();
    play(left - 1);
    expect([left, time.textContent, isLow()]).toEqual([1, "1s", true]);
    step();
    waits = 0;
    until(
      () => {
        if (!g.missions.isInGrace()) return true;
        expect([time.textContent, isLow()]).toEqual(["0s", true]);
        waits++;
        return false;
      },
      GRACE + 1,
      "grace",
    );
    expect(waits).toBe(GRACE);
    expect(shown()[1]).toBe("SHOOT THE SAUCER |");
    expect(isLow()).toBe(false);
  });

  it("the status line hears of start and time-out only, never of count or clock (T-10-14, 10 D-18)", () => {
    const { g, world, said, step, until, park, catchBall, eject } = walk(NO_SAVE);
    pressEnter(g);
    step(SETTLE_STEPS);
    catchBall();
    const start = said.length - 1;
    eject();
    step(CLEAR_OF_CUP);
    park();
    for (let n = 0; n < 9; n++) {
      world.hits.push(madeUpHit("bumper", [200, 201, 202][n % 3] ?? -1));
      step(10);
    }
    expect(g.missions.getProgress()).toBe(9);
    until(() => g.missions.getTimeOutCount() === 1, CLOCK + GRACE + 1, "time-out");
    step(400);
    const texts = lengths(said.slice(start), g.session.getStep());
    expect(texts.map(([text]) => text)).toEqual(["HIT 10 BUMPERS", "", "TIME UP", ""]);
    expect([texts[0]?.[1], texts[2]?.[1]]).toEqual([180, 180]);
  });

  it("UI acceptance 9: completed just before the ball is lost, MISSION DONE and RANK UP go on over the tally and the next ball", () => {
    const { g, world, said, step, until, park, catchBall, eject, drain } = walk(NO_SAVE);
    pressEnter(g);
    step(SETTLE_STEPS);
    catchBall();
    eject();
    step(CLEAR_OF_CUP);
    park();
    for (let n = 0; n < 10; n++) {
      if (n === 9) until(() => g.missions.getStartAge() > 200, 200, "start message over");
      world.hits.push(madeUpHit("bumper", [200, 201, 202][n % 3] ?? -1));
      step(n === 9 ? 1 : 10);
    }
    expect(g.missions.getCompletionAge()).toBe(0);
    const done = said.length - 1;
    step(9);
    drain();
    expect(g.session.getState()).toBe("bonus");
    const tally = finishTally(g);
    expect(tally).toBeLessThan(170);
    expect([g.session.getState(), g.session.getBall()]).toEqual(["playing", 2]);
    step(500);
    expect(g.session.getBall()).toBe(2);
    const texts = lengths(said.slice(done), g.session.getStep()).slice(0, 2);
    expect(texts).toEqual([
      ["MISSION DONE 50,000", 180],
      ["RANK UP WICKHAND", 180],
    ]);
    expect(said.at(-1)?.[0]).toBe("");
  });

  it.each([
    ["a tilt on ball 1", 1, "TILT", "playing"],
    ["the end of the game", 3, "NEW HIGH SCORE", "game-over"],
  ])("%s ends MISSION DONE and RANK UP for good", (_, on, text, after) => {
    const { g, said, step, drain } = walk(NO_SAVE);
    pressEnter(g);
    for (let ball = 1; ball < on; ball++) {
      step(SETTLE_STEPS);
      drain();
      finishTally(g);
    }
    step(SETTLE_STEPS);
    g.session.onSwitch("saucer", 750);
    for (let n = 0; n < 10; n++) g.session.onSwitch("bumper", 200);
    step();
    expect(said.at(-1)?.[0]).toBe("MISSION DONE 50,000");
    const done = g.session.getStep();
    if (text === "TILT") {
      for (let i = 0; g.session.getState() !== "tilted"; i++) {
        if (i > 4 * NUDGE_SPACING_STEPS) throw new Error("no tilt");
        g.gameInput.handleKeyDown(KEY_X);
        g.gameInput.handleKeyUp(KEY_X);
        step();
      }
    } else {
      drain();
      expect(said.at(-1)?.[0]).toBe("MISSION DONE 50,000");
      finishTally(g);
    }
    const from = said.length - 1;
    expect(said[from]?.[0]).toBe(text);
    if (text === "TILT") {
      drain();
      finishTally(g);
      // Ball 2 is there while RANK UP would still have its time.
      expect(g.session.getStep()).toBeLessThan(done + 350);
    }
    step(500);
    expect(said.slice(from).map(([t]) => t)).not.toContain("RANK UP WICKHAND");
    expect(g.session.getState()).toBe(after);
  });

  it("with the mission rules off, both lines show ball and high score and nothing else", () => {
    const stored = { getItem: () => "4", setItem: () => {} };
    const { g, step, shown, catchBall } = walk(NO_SAVE, {
      missionRules: false,
      bestRank: new BestRank(stored),
    });
    step();
    expect(shown()).toEqual(["|", "|"]);
    pressEnter(g);
    expect(shown()).toEqual(["| BALL 1 / 3", "|"]);
    step(SETTLE_STEPS);
    catchBall();
    expect(shown()).toEqual(["| BALL 1 / 3", "|"]);
  });
});

/**
 * Lock, Double Dawn and jackpot on the HUD (11-13, LOCK-01, MBALL-01, MBALL-02, JACK-01): what a
 * player who has never heard of them reads, from the first fallen target to the last ball. The
 * second ball is launched with the key; the other ways of the balls are the test's.
 */
describe("two balls on the HUD (LOCK-01, MBALL-01, MBALL-02, JACK-01, 11 D-38, D-39)", () => {
  /** Places in play that no other ball passes: over the cup, and at the right side. */
  const OVER_CUP: Vec2 = { x: CUP.x, y: 3.5 };
  const ASIDE: Vec2 = { x: 2.3, y: 3.2 };
  /** In the left orbit lane, right below the line that counts. */
  const BELOW_ORBIT: Vec2 = { x: 0.35, y: 1.81 };
  const TARGET_Y = { 720: 2.28, 721: 2.51, 722: 2.74 } as const;
  /** The steps after the start in which a drained ball comes back. */
  const SAVED = 1440;

  /** A started game whose first ball hangs still over the cup. */
  function start(compose: ComposeOptions = {}) {
    const w = walk(NO_SAVE, compose);
    const { g, world, step, until, park, catchBall } = w;
    pressEnter(g);
    until(() => g.session.isBallOnPlunger(), 120, "ball on the plunger");
    const first = g.session.activeBallId;
    park(first, OVER_CUP);
    step(2);
    /** One step in which `first` shoots down a target, off the bat. */
    const hitTarget = (id: keyof typeof TARGET_Y): void => {
      world.hits.push(madeUpHit("flipper", 0, undefined, first));
      world.hits.push(madeUpHit("target", id, { x: 0.07, y: TARGET_Y[id] }, first));
      step();
    };
    /** Two targets and a catch: `first` is locked. Returns the second ball. */
    const lock = (): BallId => {
      hitTarget(720);
      hitTarget(721);
      catchBall(first);
      return g.session.activeBallId;
    };
    /** Hold the key for `steps` steps and let go. */
    const plunge = (steps: number): void => {
      g.plungerInput.handleKeyDown(SPACE);
      step(steps);
      g.plungerInput.handleKeyUp(SPACE);
      step();
    };
    /** Launch the second ball with the key and hold it still. Ends with the step of the start. */
    const launch = (second: BallId): void => {
      until(() => inZone(ballById(g, second)), 60, "second ball at rest");
      step(20);
      plunge(FULL_HOLD_STEPS);
      until(() => g.multiball.isRunning(), 120, "start of Double Dawn");
      park(second, ASIDE);
    };
    /** Wait for the eject and hold `first` still over the cup again. */
    const takeOut = (): void => {
      w.eject();
      park(first, OVER_CUP);
    };
    /** Shoot `first` up the left orbit. Ends with the step on which it is paid. */
    const shootOrbit = (): void => {
      park(first, BELOW_ORBIT);
      step();
      world.hits.push(madeUpHit("flipper", 0, undefined, first));
      world.releaseBall(first, 0, -5);
      const paid = g.targets.getOrbitCount();
      until(() => g.targets.getOrbitCount() > paid, 5, "orbit");
      park(first, OVER_CUP);
    };
    /** Nudge `n` times, each time as soon as it counts. The third warns, the fourth tilts. */
    const nudge = (n: number): void => {
      for (let i = 0; i < n; i++) {
        if (i > 0) step(NUDGE_SPACING_STEPS);
        g.gameInput.handleKeyDown(KEY_X);
        g.gameInput.handleKeyUp(KEY_X);
        step();
      }
    };
    /** Lock `first`, launch the second ball and hold both still. Returns the second one. */
    const dawn = (): BallId => {
      const second = lock();
      launch(second);
      takeOut();
      return second;
    };
    /** Until Double Dawn is `age` steps old. */
    const untilAge = (age: number): void =>
      until(() => g.multiball.getStartAge() === age, age, `step ${age} of Double Dawn`);
    /** Step until the next ball of the game waits on the plunger, and some more. */
    const nextBall = (): void => {
      const ball = g.session.getBall();
      until(() => g.session.getBall() === ball + 1, 2000, "next ball");
      step(500);
    };
    return {
      ...w,
      first,
      hitTarget,
      lock,
      plunge,
      launch,
      takeOut,
      shootOrbit,
      nudge,
      dawn,
      untilAge,
      nextBall,
    };
  }

  it("tracer: from the first target to one ball, both lines say what to do", () => {
    const w = start();
    const { g, said, mission, step, until, first, hitTarget, catchBall, takeOut } = w;
    const reads = (): (string | undefined | null)[] => [said.at(-1)?.[0], mission.textContent];
    expect(reads()).toEqual(["", "SHOOT THE SAUCER"]);

    hitTarget(720);
    expect(reads()).toEqual(["LOCK: 1 MORE TARGET", "SHOOT THE SAUCER"]);
    hitTarget(721);
    expect(reads()).toEqual(["LOCK LIT AT THE SAUCER", "SHOOT THE SAUCER"]);
    catchBall(first);
    expect(g.multiball.getPhase()).toBe("locked");
    expect(reads()).toEqual(["BALL LOCKED · LAUNCH", "LAUNCH THE BALL"]);
    const second = g.session.activeBallId;
    expect(second).not.toBe(first);

    w.launch(second);
    const dawn = said.length - 1;
    expect(g.multiball.getStartAge()).toBe(0);
    expect(reads()).toEqual(["DOUBLE DAWN MULTIBALL", "SHOOT THE SAUCER"]);
    takeOut();
    until(() => g.multiball.getStartAge() === 180, 180, "first 180 steps");
    expect(reads()).toEqual(["JACKPOT LIT 40,000", "SHOOT THE SAUCER"]);
    step(200);
    // It stays for as long as the jackpot is lit (12 D-28).
    expect(reads()).toEqual(["JACKPOT LIT 40,000", "SHOOT THE SAUCER"]);

    catchBall(first);
    const collected = g.session.getStep();
    expect(reads()).toEqual(["JACKPOT 40,000", "SHOOT AN ORBIT"]);
    expect(g.missions.getRank()).toBe(2);
    takeOut();
    step(300);
    expect(reads()).toEqual(["", "SHOOT AN ORBIT"]);
    w.shootOrbit();
    const relit = g.session.getStep();
    expect(reads()).toEqual(["JACKPOT LIT 60,000", "SHOOT THE SAUCER"]);

    // The save is over: one of the two is lost while the jackpot is lit.
    until(() => g.multiball.getStartAge() === SAVED, SAVED, "end of the save");
    w.drain(second);
    const lost = g.session.getStep();
    expect(g.multiball.getEndCount()).toBe(1);
    expect(reads()).toEqual(["JACKPOT · LAST CHANCE", "SHOOT THE SAUCER"]);
    step(500);
    expect(reads()).toEqual(["", "SHOOT THE SAUCER"]);
    expect([g.session.getState(), g.session.getBall()]).toEqual(["playing", 1]);

    const texts = lengths(said.slice(dawn), g.session.getStep());
    expect(texts.filter(([text]) => text !== "")).toEqual([
      ["DOUBLE DAWN MULTIBALL", 180],
      ["JACKPOT LIT 40,000", collected - (said[dawn]?.[1] ?? 0) - 180],
      ["JACKPOT 40,000", 180],
      [`RANK UP ${RANK_NAMES[1]}`, 180],
      ["JACKPOT LIT 60,000", lost - relit],
      ["JACKPOT · LAST CHANCE", 360],
    ]);
    expect(Math.min(collected - (said[dawn]?.[1] ?? 0) - 180, lost - relit)).toBeGreaterThan(190);
  });

  it("UI acceptance 21: with a mission running, Double Dawn says what to shoot on every step without a message (12 D-28)", () => {
    const w = start();
    const { g, said, status, mission, step, first } = w;
    w.catchBall(first);
    w.takeOut();
    expect(mission.textContent).toBe("STOKE THE COILS");
    const second = w.lock();
    w.launch(second);
    const dawn = said.length - 1;
    const writes = status.writes;
    w.takeOut();
    w.untilAge(600); // the jackpot is lit
    expect(said.at(-1)?.[0]).toBe("JACKPOT LIT 40,000");
    w.nudge(3); // a warning
    expect(said.at(-1)?.[0]).toBe("WARNING");
    step(200);
    expect(said.at(-1)?.[0]).toBe("JACKPOT LIT 40,000");
    w.catchBall(first);
    w.takeOut();
    step(400); // it is not
    expect(said.at(-1)?.[0]).toBe("SHOOT AN ORBIT");
    w.hitTarget(722); // the last target of the bank
    expect(said.at(-1)?.[0]).toBe("BANK CLEARED 12,000");
    step(200);
    expect(said.at(-1)?.[0]).toBe("SHOOT AN ORBIT");
    w.shootOrbit();
    w.untilAge(SAVED + 600);
    expect([mission.textContent, g.multiball.getPhase()]).toEqual(["STOKE THE COILS", "running"]);

    // No step of all these is empty, and each text is written once when it comes.
    const texts = said.slice(dawn).map(([text]) => text);
    expect(texts).toEqual([
      "DOUBLE DAWN MULTIBALL",
      "JACKPOT LIT 40,000",
      "WARNING",
      "JACKPOT LIT 40,000",
      "JACKPOT 40,000",
      `RANK UP ${RANK_NAMES[1]}`,
      "SHOOT AN ORBIT",
      "BANK CLEARED 12,000",
      "SHOOT AN ORBIT",
      "JACKPOT LIT 60,000",
    ]);
    expect(status.writes - writes).toBe(texts.length - 1);
  });

  it("UI acceptance 16: BALL LOCKED · LAUNCH stands for the minute that a ball waits, but for a warning", () => {
    const w = start();
    const { g, said, mission, step } = w;
    const second = w.lock();
    const locked = said.length - 1;
    const from = g.session.getStep();
    /** Every step of the wait, each with what the rules say about a warning. */
    let warned = 0;
    const wait = (steps: number): void => {
      for (let i = 0; i < steps; i++) {
        step();
        const text = g.session.isWarning() ? "WARNING" : "BALL LOCKED · LAUNCH";
        expect(said.at(-1)?.[0], `${g.session.getStep() - from} steps after the lock`).toBe(text);
        expect(mission.textContent).toBe("LAUNCH THE BALL");
        if (text === "WARNING") warned++;
      }
    };
    wait(3000);
    // A weak plunge: the ball goes up in the chute and falls back.
    g.plungerInput.handleKeyDown(SPACE);
    wait(40);
    g.plungerInput.handleKeyUp(SPACE);
    const rest = ballById(g, second).y;
    let highest = rest;
    for (let i = 0; i < 600; i++) {
      wait(1);
      highest = Math.min(highest, ballById(g, second).y);
    }
    expect(highest).toBeLessThan(rest - 0.5);
    expect(ballById(g, second).y).toBeCloseTo(rest, 2);
    expect(g.multiball.getPhase()).toBe("locked");
    // Three nudges warn, and the fourth one never comes.
    w.nudge(3);
    expect(said.at(-1)?.[0]).toBe("WARNING");
    warned++;
    wait(7200 - (g.session.getStep() - from));
    // The step of the nudge is the first of the 120, and the rules count it before it ends.
    expect(warned).toBe(WARNING_FLASH_STEPS - 1);

    w.launch(second);
    const texts = lengths(said.slice(locked), g.session.getStep());
    expect(texts.map(([text]) => text)).toEqual([
      "BALL LOCKED · LAUNCH",
      "WARNING",
      "BALL LOCKED · LAUNCH",
      "DOUBLE DAWN MULTIBALL",
    ]);
    expect(texts[1]?.[1]).toBe(warned);
    expect(said.at(-1)?.[1]).toBeGreaterThan(from + 7200);
  });

  it("UI acceptance 19: after a tilt with a locked ball TILT, then TILT · NO BONUS, and nothing else", () => {
    const w = start();
    const { g, said, mission, step, until } = w;
    w.lock();
    step(30);
    w.nudge(4);
    expect(g.session.getState()).toBe("tilted");
    const tilt = said.length - 1;
    until(
      () => {
        if (g.session.getState() !== "tilted") return true;
        expect([said.at(-1)?.[0], mission.textContent]).toEqual(["TILT", ""]);
        expect(g.session.getBallCount()).toBeGreaterThan(0);
        return false;
      },
      1200,
      "both balls gone",
    );
    expect([g.session.getState(), said.at(-1)?.[0]]).toEqual(["bonus", "TILT · NO BONUS"]);
    w.nextBall();
    expect(said.slice(tilt).map(([text]) => text)).toEqual(["TILT", "TILT · NO BONUS", ""]);
    expect(mission.textContent).toBe("SHOOT THE SAUCER");
  });

  it("the hint to launch comes for each ball of the game, and for no ball in between (UI acceptance 18)", () => {
    const w = start();
    const { g, world, hinted, said, first, step, until, park } = w;
    expect(hinted.length).toBeGreaterThan(0); // ball 1
    hinted.length = 0;
    /** Until a ball lies on the plunger. Returns it. */
    const atRest = (): BallId => {
      const role = (): string | null => g.session.getBallRole(g.session.activeBallId);
      const lies = (): boolean => role() === "plunger" && inZone(g.ball()) && g.ball().vy === 0;
      until(lies, 300, "a ball on the plunger");
      return g.session.activeBallId;
    };
    /** Until it has started by itself. Then it is held still in play. */
    const ownStart = (id: BallId): void => {
      const starts = g.plunger.getSelfLaunchCount();
      until(() => g.plunger.getSelfLaunchCount() > starts, 60, "its own start");
      until(() => g.session.getBallRole(id) === "inPlay", 120, "out of the chute");
      park(id, ASIDE);
    };

    // The second ball waits for the player, but it has a message.
    let second = w.lock();
    step(300);
    expect(g.session.isBallOnPlunger()).toBe(true);
    w.launch(second);
    w.takeOut();
    // Collected, and no mission: from here on the status line of Double Dawn is empty.
    w.catchBall(first);
    w.takeOut();
    // A saved ball.
    w.untilAge(400);
    w.drain(second);
    expect(g.session.getSaveCount()).toBe(1);
    second = atRest();
    ownStart(second);
    // One that falls back into the chute, with no message to cover the hint.
    w.untilAge(1000);
    world.holdBall(second, PLUNGER_REST.x, PLUNGER_REST.y);
    world.releaseBall(second, 0, 0);
    expect(atRest()).toBe(second);
    expect(said.at(-1)?.[0]).toBe("");
    ownStart(second);
    // Saved on the last step of the grace. Multiball is over while that ball waits.
    w.untilAge(1438);
    w.drain(second);
    expect(g.session.getSaveCount()).toBe(2);
    w.drain(first);
    expect([g.multiball.getEndCount(), g.multiball.getPhase()]).toEqual([1, "none"]);
    second = atRest();
    expect(g.session.isBallOnPlunger()).toBe(false);
    ownStart(second);
    step(600);
    expect(said.at(-1)?.[0]).toBe("");
    expect(hinted).toEqual([]);

    // Ball 2 waits for the player again.
    w.drain(second);
    w.nextBall();
    expect(g.session.isBallOnPlunger()).toBe(true);
    expect(hinted.at(-1)).toBe(g.session.getStep());
  });

  /** What brings each text up that ends with the turn. `true`: the turn can end by a drain. */
  const MOMENTS: readonly [string, boolean, (w: ReturnType<typeof start>) => void][] = [
    ["LOCK: 1 MORE TARGET", true, (w) => w.hitTarget(720)],
    [
      "LOCK LIT AT THE SAUCER",
      true,
      (w) => {
        w.hitTarget(720);
        w.hitTarget(721);
      },
    ],
    ["BALL LOCKED · LAUNCH", false, (w) => w.lock()],
    ["DOUBLE DAWN MULTIBALL", false, (w) => w.dawn()],
    [
      "JACKPOT LIT 60,000",
      true,
      (w) => {
        w.dawn();
        w.catchBall(w.first);
        w.takeOut();
        w.untilAge(SAVED);
        w.shootOrbit();
      },
    ],
    [
      "JACKPOT · LAST CHANCE",
      true,
      (w) => {
        const second = w.dawn();
        w.untilAge(SAVED);
        w.drain(second);
      },
    ],
    [
      "BACK TO ONE BALL",
      true,
      (w) => {
        const second = w.dawn();
        w.catchBall(w.first);
        w.takeOut();
        w.untilAge(SAVED);
        w.drain(second);
      },
    ],
  ];

  it.each(MOMENTS)("%s ends with the turn and at a tilt", (text, byDrain, bring) => {
    for (const end of byDrain ? ["drain", "tilt"] : ["tilt"]) {
      const w = start();
      const { g, world, said } = w;
      bring(w);
      expect(said.at(-1)?.[0]).toBe(text);
      if (end === "tilt") {
        w.nudge(4);
        expect(g.session.getState()).toBe("tilted");
      }
      // The balls that the test holds still are lost now, and one in the cup or the chute goes
      // its own way.
      for (const { id } of world.getBalls()) {
        if (g.session.getBallRole(id) !== "inPlay") continue;
        world.hits.push(madeUpHit("drain", 600, undefined, id));
      }
      const from = said.length - (end === "tilt" ? 1 : 0);
      w.step();
      if (end === "drain") expect(g.session.getState()).toBe("bonus");
      w.nextBall();
      const after = said.slice(from).map(([t]) => t);
      if (end === "tilt") expect(after).toEqual(["TILT", "TILT · NO BONUS", ""]);
      else expect(after).toEqual([expect.stringMatching(/^BONUS /), ""]);
    }
  });

  it("the texts of the lock stand for 360 steps, and a later lock asks for a bank", () => {
    const w = start();
    const { g, said, step, first, hitTarget } = w;
    const texts = (from: number) => lengths(said.slice(from), g.session.getStep());
    let from = said.length;
    hitTarget(720);
    step(500);
    hitTarget(721);
    step(500);
    expect(texts(from)).toEqual([
      ["LOCK: 1 MORE TARGET", 360],
      ["", 141],
      ["LOCK LIT AT THE SAUCER", 360],
      ["", 140],
    ]);

    // Use it, and play Double Dawn to its end with the jackpot collected.
    w.catchBall(first);
    const second = g.session.activeBallId;
    w.launch(second);
    w.takeOut();
    w.catchBall(first);
    w.takeOut();
    w.untilAge(SAVED);
    w.drain(second);
    expect(said.at(-1)?.[0]).toBe("BACK TO ONE BALL");
    step(500);
    expect([g.multiball.isFirstLock(), g.multiball.getLockProgress()]).toEqual([false, 0]);

    // A bank has no text of its own when it counts for the lock.
    from = said.length;
    hitTarget(722); // the last one of the bank whose other two lit the first lock
    expect(g.targets.getClearCount()).toBe(1);
    step(400);
    for (const id of [720, 721, 722] as const) hitTarget(id);
    expect([g.targets.getClearCount(), g.multiball.isLockLit()]).toEqual([2, true]);
    step(359);
    expect(said.at(-1)?.[0]).toBe("LOCK LIT AT THE SAUCER");
    step(100);
    const shownTexts = texts(from).filter(([text]) => text !== "");
    expect(shownTexts).toEqual([
      ["LOCK NEEDS 1 MORE BANK", 360],
      ["LOCK LIT AT THE SAUCER", 360],
    ]);
  });

  it("a jackpot of the last chance and its RANK UP go on over the tally and the next ball", () => {
    const w = start();
    const { g, said, first } = w;
    const second = w.dawn();
    w.untilAge(SAVED);
    w.drain(second);
    w.catchBall(first);
    const from = said.length - 1;
    expect(said[from]?.[0]).toBe("JACKPOT 40,000");
    w.takeOut();
    w.drain(first);
    expect([g.session.getState(), said.at(-1)?.[0]]).toEqual(["bonus", "JACKPOT 40,000"]);
    w.nextBall();
    const texts = lengths(said.slice(from), g.session.getStep());
    expect(texts.slice(0, 2)).toEqual([
      ["JACKPOT 40,000", 180],
      [`RANK UP ${RANK_NAMES[1]}`, 180],
    ]);
    expect(texts.at(-1)?.[0]).toBe("");
  });

  it.each([
    ["3 s before its end", 360],
    ["in its grace", 0],
  ])("UI acceptance 17: a mission locked %s reads 10s until multiball is over", (_, left) => {
    const w = start();
    const { g, step, until, first, isLow, isFrozen } = w;
    w.catchBall(first);
    w.takeOut();
    // The lock is lit already when the time runs out.
    w.hitTarget(720);
    w.hitTarget(721);
    until(() => g.missions.getStepsLeft() === left, 4800, "end of the time");
    if (left === 0) step(100);
    expect(g.missions.isInGrace()).toBe(left === 0);
    expect([w.shown()[1], isLow(), isFrozen()]).toEqual([
      `STOKE THE COILS | 0/10 ${left / 120}s`,
      true,
      false,
    ]);
    const HOLDS = "STOKE THE COILS | 0/10 10s";
    /** On every step: the time stands exactly while the multiball is on. */
    const follow = (done: () => boolean, cap: number, what: string): void =>
      until(
        () => {
          const on = g.multiball.isActive();
          expect(isFrozen(), what).toBe(on);
          if (on) expect([w.shown()[1], isLow()], what).toEqual([HOLDS, false]);
          return done();
        },
        cap,
        what,
      );
    // Three steps for the way to the cup, which count for the mission.
    w.catchBall(first);
    expect(g.multiball.getPhase()).toBe("locked");
    const second = g.session.activeBallId;
    follow(() => g.session.isBallOnPlunger(), 60, "locked");
    g.plungerInput.handleKeyDown(SPACE);
    let held = 0;
    follow(() => held++ === FULL_HOLD_STEPS, 200, "charge");
    g.plungerInput.handleKeyUp(SPACE);
    follow(() => g.multiball.isRunning(), 120, "launch");
    w.park(second, { x: 2.3, y: 3.2 });
    follow(() => !g.session.isBallHeld(), 120, "eject");
    w.park(first, { x: CUP.x, y: 3.5 });
    follow(() => g.multiball.getStartAge() === SAVED, SAVED, "Double Dawn");

    // The end, with the last chance: bright again, and the time goes on from 10 s.
    w.drain(second);
    expect(g.multiball.isLastChance()).toBe(true);
    expect([w.shown()[1], isLow(), isFrozen()]).toEqual([HOLDS, false, false]);
    step(121);
    expect(w.shown()[1]).toBe("STOKE THE COILS | 0/10 9s");
    until(() => isLow(), 500, "last 5 s");
    expect(w.shown()[1]).toBe("STOKE THE COILS | 0/10 5s");
  });

  it("with the switch off the same shots read as in Phase 10", () => {
    const w = start({ lockRules: false });
    const { g, said, mission, step, first, hitTarget, catchBall } = w;
    const from = said.length;
    hitTarget(720);
    hitTarget(721);
    step(300);
    expect(said.slice(from)).toEqual([]);
    expect(mission.textContent).toBe("SHOOT THE SAUCER");
    catchBall(first);
    w.takeOut();
    step(200);
    expect(g.multiball.getLockCount()).toBe(0);
    expect(said.slice(from).map(([text]) => text)).toEqual(["HIT 10 BUMPERS", ""]);
    expect(mission.textContent).toBe("STOKE THE COILS");
  });
});

/**
 * The flipper relay (plan 04-08 Task 1, GAME-03, R11, Open Question 1,
 * Pitfall 5): the flippers are dead before a game and after the last ball,
 * live in play, dropped and locked by a tilt, and back on with the next serve,
 * where a key still held raises its bat with no new press.
 */

const KEY_Z = key("KeyZ");
const SLASH = key("Slash");

/** Steps a dead bat is watched for after a press. */
const DEAD_WATCH_STEPS = 30;

/** Steps for a pressed bat to reach its upper limit. */
const RAISE_CAP_STEPS = 30;

/** Steps for a dropped bat to settle at rest. */
const SETTLE_CAP_STEPS = 60;

/** Press `k` and watch both bats for `steps` steps: neither may leave resting. */
function expectDeadPress(g: Game, k: KeyEventLike, steps: number): void {
  g.input.handleKeyDown(k);
  for (let i = 0; i < steps; i++) {
    runSteps(g, FRAME_120_HZ, 1);
    expect(g.controller.getPhase(g.leftFlipperId)).toBe("resting");
    expect(g.controller.getPhase(g.rightFlipperId)).toBe("resting");
  }
  g.input.handleKeyUp(k);
  runSteps(g, FRAME_120_HZ, 1);
}

/** Run single steps until the left bat reaches `phase`; returns the steps taken. */
function stepsUntilLeft(g: Game, phase: FlipperPhase, cap: number): number {
  for (let i = 1; i <= cap; i++) {
    runSteps(g, FRAME_120_HZ, 1);
    if (g.controller.getPhase(g.leftFlipperId) === phase) return i;
  }
  throw new Error(`left bat never reached ${phase} within ${cap} steps`);
}

/** Whether a bat is up or on its way up (what a dead relay must never allow). */
function isRaised(phase: FlipperPhase): boolean {
  return phase === "flipping-up" || phase === "held-up";
}

describe("flipper relay (GAME-03, R11): dead outside a game, dropped by TILT, back on the next serve", () => {
  it("before Enter (attract), KeyZ keeps the left bat resting", () => {
    const g = makeGame();
    expect(g.session.getState()).toBe("game-over");
    expect(g.controller.isEnabled()).toBe(false);
    expectDeadPress(g, KEY_Z, DEAD_WATCH_STEPS);
  });

  it("after Enter, KeyZ raises the left bat to flipping-up and then held-up", () => {
    const g = makeGame();
    pressEnter(g);
    expect(g.controller.isEnabled()).toBe(true);
    g.input.handleKeyDown(KEY_Z);
    runSteps(g, FRAME_120_HZ, 1);
    expect(g.controller.getPhase(g.leftFlipperId)).toBe("flipping-up");
    stepsUntilLeft(g, "held-up", RAISE_CAP_STEPS);
    expect(g.controller.getPhase(g.rightFlipperId)).toBe("resting");
  });

  it("a tilt drops a held-up bat and locks it; the key held through the drain raises it on ball 2; game over leaves both bats dead", () => {
    const g = makeGame(NO_SAVE);
    pressEnter(g);

    // Launch ball 1 into the field.
    runSteps(g, FRAME_120_HZ, SETTLE_STEPS);
    g.plungerInput.handleKeyDown(SPACE);
    runSteps(g, FRAME_120_HZ, FULL_HOLD_STEPS);
    g.plungerInput.handleKeyUp(SPACE);
    runSteps(g, FRAME_120_HZ, IN_FIELD_STEPS);

    // Hold KeyZ: the left bat goes up and stays up.
    g.input.handleKeyDown(KEY_Z);
    stepsUntilLeft(g, "held-up", RAISE_CAP_STEPS);
    const tiltedId = g.session.activeBallId;
    expect(g.drainedIds).not.toContain(tiltedId);

    // Four nudge edges, NUDGE_SPACING_STEPS apart, stepped one at a time so
    // the tilt step is known exactly. The fourth tilts.
    let tiltStep = -1;
    let step = 0;
    for (let n = 1; n <= 4; n++) {
      g.gameInput.handleKeyDown(KEY_X);
      for (let i = 0; i < NUDGE_SPACING_STEPS; i++) {
        if (i === NUDGE_KEY_HOLD_STEPS) g.gameInput.handleKeyUp(KEY_X);
        runSteps(g, FRAME_120_HZ, 1);
        step++;
        expect(g.session.activeBallId).toBe(tiltedId);
        if (tiltStep < 0 && g.session.getState() === "tilted") tiltStep = step;
        if (n === 4) break;
      }
      if (n < 4) {
        expect(g.session.getState()).toBe("playing");
        expect(g.controller.getPhase(g.leftFlipperId)).toBe("held-up");
      }
    }
    expect(g.session.getState()).toBe("tilted");
    expect(tiltStep).toBe(step);
    expect(g.controller.isEnabled()).toBe(false);

    // Dropped within 2 steps of the tilt, then settled at rest.
    const tiltScore = g.session.getScore();
    let dropSteps = 0;
    while (g.controller.getPhase(g.leftFlipperId) !== "returning") {
      runSteps(g, FRAME_120_HZ, 1);
      dropSteps++;
      expect(dropSteps).toBeLessThanOrEqual(2);
    }
    stepsUntilLeft(g, "resting", SETTLE_CAP_STEPS);
    expect(g.controller.getPhase(g.rightFlipperId)).toBe("resting");

    // While tilted: a fresh KeyZ keyup/keydown never raises the bat, and the
    // score stays put until the drain. KeyZ stays held through the drain.
    g.input.handleKeyUp(KEY_Z);
    g.input.handleKeyDown(KEY_Z);
    let steps = 0;
    for (;;) {
      if (steps >= DRAIN_CAP_STEPS) throw new Error(`tilted ball ${tiltedId} did not drain`);
      steps += g.frame(FRAME_120_HZ);
      if (g.drainedIds.includes(tiltedId)) break;
      expect(g.session.getState()).toBe("tilted");
      expect(isRaised(g.controller.getPhase(g.leftFlipperId))).toBe(false);
      expect(g.session.getScore()).toBe(tiltScore);
    }
    expect(g.session.getScore()).toBe(tiltScore);

    // The forfeit hold: the bats stay dead with KeyZ held, nothing is credited.
    expect(g.session.getState()).toBe("bonus");
    expect(g.session.isBonusForfeit()).toBe(true);
    while (g.session.getState() === "bonus") {
      expect(isRaised(g.controller.getPhase(g.leftFlipperId))).toBe(false);
      expect(g.controller.isEnabled()).toBe(false);
      steps += g.frame(FRAME_120_HZ);
    }
    expect(g.session.getScore()).toBe(tiltScore);

    // Ball 2 is served live, and the held key raises the left bat with no new
    // press; the right bat stays resting.
    expect(g.session.getState()).toBe("playing");
    expect(g.session.getBall()).toBe(2);
    expect(g.controller.isEnabled()).toBe(true);
    expect(g.controller.getPhase(g.leftFlipperId)).toBe("flipping-up");
    stepsUntilLeft(g, "held-up", RAISE_CAP_STEPS);
    expect(g.controller.getPhase(g.rightFlipperId)).toBe("resting");

    // Release, then play balls 2 and 3 out.
    g.input.handleKeyUp(KEY_Z);
    stepsUntilLeft(g, "resting", SETTLE_CAP_STEPS);
    launchAndDrain(g, FULL_HOLD_STEPS);
    expect(g.controller.isEnabled()).toBe(false); // off through the tally
    finishTally(g);
    launchAndDrain(g, FULL_HOLD_STEPS);
    finishTally(g);
    expect(g.session.getState()).toBe("game-over");
    expect(g.controller.isEnabled()).toBe(false);

    // Game over: KeyZ and Slash leave both bats resting.
    expectDeadPress(g, KEY_Z, DEAD_WATCH_STEPS);
    expectDeadPress(g, SLASH, DEAD_WATCH_STEPS);
  });
});

/* ------------------------------------------------------------------------- *
 * G-04-11: a stale Shift (keyup lost to the OS) is dropped by the next key
 * event that reports Shift up, so the flipper gate does not re-raise it.
 * ------------------------------------------------------------------------- */

/** A synthetic key event carrying an explicit Shift modifier state. */
function shiftKeyEvent(code: string, shiftKey: boolean): KeyEventLike {
  return { code, shiftKey, repeat: false, preventDefault: () => {} };
}

describe("G-04-11: a stale Shift is not re-raised on the next serve", () => {
  it("a stale ShiftLeft is dropped by the launch key and the left bat stays down on ball 2", () => {
    const g = makeGame(NO_SAVE);
    pressEnter(g);

    // ShiftLeft goes down; its keyup is lost (taken by the OS).
    g.input.handleKeyDown(shiftKeyEvent("ShiftLeft", true));
    stepsUntilLeft(g, "held-up", RAISE_CAP_STEPS);
    runSteps(g, FRAME_120_HZ, SETTLE_STEPS);

    // Space with Shift up reaches every input, as main.ts's window listeners
    // deliver every key event to each of them.
    const spaceDown = shiftKeyEvent("Space", false);
    g.input.handleKeyDown(spaceDown);
    g.plungerInput.handleKeyDown(spaceDown);
    let dropped = false;
    for (let i = 0; i < 2 && !dropped; i++) {
      runSteps(g, FRAME_120_HZ, 1);
      const phase = g.controller.getPhase(g.leftFlipperId);
      dropped = phase === "returning" || phase === "resting";
    }
    expect(dropped).toBe(true);

    runSteps(g, FRAME_120_HZ, FULL_HOLD_STEPS);
    const spaceUp = shiftKeyEvent("Space", false);
    g.input.handleKeyUp(spaceUp);
    g.plungerInput.handleKeyUp(spaceUp);

    // Ball 1 runs to the drain (inline, modelled on launchAndDrain).
    const id = g.session.activeBallId;
    let steps = 0;
    while (!g.drainedIds.includes(id)) {
      if (steps >= DRAIN_CAP_STEPS) {
        throw new Error(`ball ${id} did not drain within ${DRAIN_CAP_STEPS} steps`);
      }
      steps += g.frame(FRAME_120_HZ);
    }
    finishTally(g);

    // Ball 2: the flipper gate must not re-raise the dropped stale Shift.
    expect(g.session.getBall()).toBe(2);
    expect(g.session.getState()).toBe("playing");
    expect(g.input.isHeld("left")).toBe(false);
    for (let i = 0; i < DEAD_WATCH_STEPS; i++) {
      runSteps(g, FRAME_120_HZ, 1);
      expect(isRaised(g.controller.getPhase(g.leftFlipperId))).toBe(false);
    }
  });
});

/* ------------------------------------------------------------------------- *
 * PLSH-06 (plan 06-05 Task 1, D-11, D-12): the end-of-ball bonus on the real
 * table, through the main.ts composition.
 * ------------------------------------------------------------------------- */

describe("end-of-ball bonus (PLSH-06): a drained ball's tally is counted, then credited before the next serve", () => {
  it("a launch that lights a rollover drains into a bonusDurationSteps tally and the score rises by its total before ball 2", () => {
    // Without the ball save: on a refitted table this ball drains inside the save
    // window, and a saved ball gets no tally. The cases below cover the save.
    const g = makeGame(NO_SAVE);
    pressEnter(g);
    launchAndDrain(g, LIGHTING_HOLD_STEPS);
    expect(g.reactive.isLit(401)).toBe(true);

    expect(g.session.getState()).toBe("bonus");
    const tally = g.session.getBonusTally();
    expect(tally.rows).toBeGreaterThanOrEqual(1);
    expect(tally.kinds[0]).toBe("rollovers");
    const total = g.session.getBonusTotal();
    expect(total).toBeGreaterThan(0);
    const duration = bonusDurationSteps(tally.places, false);
    const scoreAtDrain = g.session.getScore();

    let steps = 0;
    while (g.session.getState() === "bonus") {
      expect(g.session.getScore()).toBe(scoreAtDrain);
      expect(g.world.getBalls()).toHaveLength(0);
      if (steps > duration) throw new Error(`tally outlasted ${duration} steps`);
      steps += g.frame(FRAME_120_HZ);
    }
    expect(steps).toBe(duration);
    expect(g.session.getScore()).toBe(scoreAtDrain + total);
    expect(g.session.getState()).toBe("playing");
    expect(g.session.getBall()).toBe(2);
    expect(g.world.getBalls()).toHaveLength(1);
  });
});

/* ------------------------------------------------------------------------- *
 * PLSH-07 (plan 06-07 Task 1, D-08, D-09): the ball-save backstop on the real
 * table, through the main.ts composition with the production save window.
 * ------------------------------------------------------------------------- */

/**
 * Rule hooks that forward every switch to the session but never grant the
 * center-post kickback (06-08): the ball drains past the post, as a ball that
 * misses it would, so the drain reaches the 06-07 backstop.
 */
function noKickback(session: GameSession): RuleHooks {
  return {
    onSwitch: (kind, elementId, bank, ballId) => session.onSwitch(kind, elementId, bank, ballId),
    trySave: () => false,
    onHold: (ballId) => session.onHold(ballId),
    onRelease: (ballId) => session.onRelease(ballId),
  };
}

describe("ball save (PLSH-07): a launched ball that drains inside the window is re-served without costing the ball", () => {
  it("a full plunge drains inside BALL_SAVE_STEPS of the chute exit, is re-served on the plunger as ball 1, and the next drain enters the bonus state", () => {
    // Production options with the save on; the kickback is denied so this
    // drain reaches the backstop (the kickback path is pinned below).
    const g = makeGame({}, noKickback);
    pressEnter(g);
    runSteps(g, FRAME_120_HZ, SETTLE_STEPS);
    const first = g.session.activeBallId;
    expect(g.session.getSaveLampPhase()).toBe("steady");

    g.plungerInput.handleKeyDown(SPACE);
    runSteps(g, FRAME_120_HZ, FULL_HOLD_STEPS);
    g.plungerInput.handleKeyUp(SPACE);

    // Run to the drain, noting the first step the ball has cleared the chute.
    let step = 0;
    let exitStep = -1;
    while (!g.drainedIds.includes(first)) {
      if (step >= DRAIN_CAP_STEPS) throw new Error(`ball ${first} did not drain`);
      step += g.frame(FRAME_120_HZ);
      if (g.drainedIds.includes(first)) break;
      if (exitStep < 0 && ballById(g, first).x + BALL_RADIUS_M < CHUTE_X) exitStep = step;
    }
    // Precondition, asserted so a geometry or tuning change fails loudly
    // instead of silently testing nothing: the drain lands inside the window.
    expect(exitStep).toBeGreaterThan(0);
    expect(step - exitStep).toBeLessThan(BALL_SAVE_STEPS);

    // Saved: same ball number, still playing, flippers on, one backstop.
    expect(g.session.getState()).toBe("playing");
    expect(g.session.getBall()).toBe(1);
    expect(g.session.getSaveCount()).toBe(1);
    expect(g.session.getLastSaveKind()).toBe("backstop");
    expect(g.controller.isEnabled()).toBe(true);
    const second = g.session.activeBallId;
    expect(second).not.toBe(first);
    const balls = g.world.getBalls();
    expect(balls).toHaveLength(1);
    expect(balls[0]?.id).toBe(second);
    runSteps(g, FRAME_120_HZ, SETTLE_STEPS);
    expect(inZone(g.ball())).toBe(true);
    expect(g.session.activeBallId).toBe(second);

    // The save is spent (one per ball): the re-served ball's drain is real.
    expect(g.session.getSaveLampPhase()).toBe("off");
    launchAndDrain(g, FULL_HOLD_STEPS);
    expect(g.session.getState()).toBe("bonus");
    expect(g.session.getSaveCount()).toBe(1);
    expect(g.session.getBall()).toBe(1);
    finishTally(g);
    expect(g.session.getState()).toBe("playing");
    expect(g.session.getBall()).toBe(2);
    expect(g.session.getSaveLampPhase()).toBe("steady"); // re-armed on the next serve
  });

  it("in the live composition the same plunge is kicked back up off the center post; left alone it drains inside the original window and the CR-01 grace re-serves the same ball (one kickback save), and the re-served ball's drain enters the bonus state", () => {
    const g = makeGame(); // main.ts composition: the session is the rule hooks
    pressEnter(g);
    runSteps(g, FRAME_120_HZ, SETTLE_STEPS);
    const first = g.session.activeBallId;

    g.plungerInput.handleKeyDown(SPACE);
    runSteps(g, FRAME_120_HZ, FULL_HOLD_STEPS);
    g.plungerInput.handleKeyUp(SPACE);

    // Run to the kickback (the session's save counter), noting the chute exit.
    let step = 0;
    let exitStep = -1;
    // Session step whose world step first put the ball clear of the chute: the
    // save timer starts on the next tick (it reads the previous step's ball),
    // so the original window's last backstopped step is this + BALL_SAVE_STEPS.
    let exitSessionStep = -1;
    while (g.session.getSaveCount() === 0) {
      if (step >= DRAIN_CAP_STEPS) throw new Error("no kickback save");
      if (g.drainedIds.includes(first)) throw new Error(`ball ${first} drained unsaved`);
      step += g.frame(FRAME_120_HZ);
      if (exitStep < 0 && ballById(g, first).x + BALL_RADIUS_M < CHUTE_X) {
        exitStep = step;
        exitSessionStep = g.session.getStep();
      }
    }
    expect(exitStep).toBeGreaterThan(0);
    expect(step - exitStep).toBeLessThan(BALL_SAVE_STEPS);
    expect(g.session.getLastSaveKind()).toBe("kickback");
    const kickStep = g.session.getStep();
    // One step later (the kick lands in that step's service()), the same ball
    // is still in play and heading back up the table.
    step += g.frame(FRAME_120_HZ);
    expect(g.drainedIds).not.toContain(first);
    expect(g.session.activeBallId).toBe(first);
    expect(ballById(g, first).vy).toBeLessThan(0);
    expect(g.session.getBall()).toBe(1);

    // Left alone (no player input after the launch), the kicked ball drains
    // inside the original save window, and the CR-01 grace backstops it: the
    // same ball comes back on the plunger, still one kickback save. This is
    // the gameplay since the 06.1 sling move. The rule "a kickback, then a
    // real drain past the original window, enters bonus" is pinned at rule
    // level in game-session.test.ts, case "a kickback never makes a drain
    // inside the original save window cost the ball ..." (lastWindowStep + 1
    // goes to "bonus").
    while (!g.drainedIds.includes(first)) {
      if (step >= 2 * DRAIN_CAP_STEPS) throw new Error(`ball ${first} did not drain`);
      step += g.frame(FRAME_120_HZ);
    }
    const drainStep = g.session.getStep();
    // Premise, asserted so a geometry or tuning change that moves the drain
    // past the window fails loudly instead of silently testing something else.
    expect(exitSessionStep).toBeGreaterThan(0);
    expect(
      drainStep,
      `kick ${kickStep}, drain ${drainStep}, window end ${exitSessionStep + BALL_SAVE_STEPS} (measured 534 / 783 / 1075)`,
    ).toBeLessThanOrEqual(exitSessionStep + BALL_SAVE_STEPS);

    // The CR-01 grace re-serve: still ball 1, still one save (the kickback),
    // one re-serve, and a new ball on the plunger.
    expect(g.session.getState()).toBe("playing");
    expect(g.session.getBall()).toBe(1);
    expect(g.session.getSaveCount()).toBe(1);
    expect(g.session.getReserveCount()).toBe(1);
    expect(g.session.getLastSaveKind()).toBe("kickback");
    expect(g.session.activeBallId).not.toBe(first);

    // The grace is used up: the re-served ball's drain is real.
    runSteps(g, FRAME_120_HZ, SETTLE_STEPS);
    expect(inZone(g.ball())).toBe(true);
    launchAndDrain(g, FULL_HOLD_STEPS);
    expect(g.session.getState()).toBe("bonus");
    expect(g.session.getSaveCount()).toBe(1);
    expect(g.session.getBall()).toBe(1);
  });
});
