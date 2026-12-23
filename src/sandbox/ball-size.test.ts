/**
 * One ball played headless at the configured radius (plan 07-08): it is served
 * and rests on the plunger, a full plunge takes it out of the chute, and it
 * drains. `npm run check -- --sizes` runs this file once per candidate size with
 * `VITE_BALL_RADIUS_M` set; the ordinary suite runs it at the default size.
 *
 * It asserts limits, not exact steps, so a small shift in the physics does not
 * fail it. Both bats flip on a fixed schedule, as a player's would: on this
 * table a 0.10 m ball comes to rest beside an idle bat's hinge and never drains.
 */

import { expect, it, vi } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import { FlipperController } from "../control/flipper-controller";
import { isRestingInZone, PlungerController } from "../control/plunger-controller";
import { GameSession, type FlipperGate } from "../game/game-session";
import { ReactiveElements } from "../game/reactive-elements";
import { reportActivity } from "../harness/activity";
import { FlipperInput, type KeyEventLike } from "../input/flipper-input";
import { GameInput } from "../input/game-input";
import { PlungerInput } from "../input/plunger-input";
import { BALL_RADIUS_M, FIXED_DT, PLUNGER_MAX_SPEED } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, BallState } from "../physics/types";
import { FixedStepLoop } from "../sim/loop";
import { CHUTE_X, PLUNGER_REST, PLUNGER_ZONE, TABLE_SPEC } from "../table/spec";

// Heavy simulation suite: 30 s instead of the 5 s default, like the other ones.
vi.setConfig({ testTimeout: 30_000 });

const REST_STEPS = 120;
const REST_TOLERANCE_M = 0.01;
/** Past the 80 steps a full charge takes. */
const HOLD_STEPS = 90;
const LAUNCH_SPEED_TOLERANCE = 0.02;
const EXIT_CAP_STEPS = 240;
const FLIP_EVERY_STEPS = 90;
const FLIP_HOLD_STEPS = 20;
/** 60 simulated seconds. */
const DRAIN_CAP_STEPS = 7200;

function key(code: string): KeyEventLike {
  return { code, repeat: false, preventDefault: () => {} };
}

/** The `main.ts` composition without a browser and with the ball save off. */
function makeGame() {
  const world = new PlanckWorld({ table: TABLE_SPEC });
  const input = new FlipperInput();
  const controller = new FlipperController(world);
  const plungerInput = new PlungerInput();
  const plunger = new PlungerController(world);
  const gameInput = new GameInput();
  const router = new CollisionRouter(world);

  const [left, right] = world
    .getFlippers()
    .slice()
    .sort((a, b) => a.pivotX - b.pivotX);
  if (!left || !right) throw new Error("the table needs two flippers");
  const leftId = left.id;
  const rightId = right.id;

  const flipperGate: FlipperGate = {
    setEnabled(on: boolean): void {
      controller.setEnabled(on);
      if (!on) return;
      if (input.isHeld("left")) controller.onPressEdge(leftId);
      if (input.isHeld("right")) controller.onPressEdge(rightId);
    },
  };
  const session = new GameSession(world, router, PLUNGER_REST, flipperGate, {
    plunger,
    ballSaveSteps: 0,
  });
  const reactive = new ReactiveElements(world, router, session, undefined, session);
  const loop = new FixedStepLoop(world);

  /** Contacts and drains per ball, off the bus. */
  const contacts = new Map<BallId, number>();
  const drained = new Set<BallId>();
  router.register((e) => {
    if (e.elementKind === "drain") drained.add(e.ballId);
    else contacts.set(e.ballId, (contacts.get(e.ballId) ?? 0) + 1);
  });

  function onFixedStep(): void {
    const edges = input.drainEdges();
    if (edges.leftPress) controller.onPressEdge(leftId);
    if (edges.leftRelease) controller.onReleaseEdge(leftId);
    if (edges.rightPress) controller.onPressEdge(rightId);
    if (edges.rightRelease) controller.onReleaseEdge(rightId);
    if (edges.leftPress || edges.rightPress) session.onFlipperPress();
    controller.update();

    const pe = plungerInput.drainEdges();
    plunger.applyEdges(
      pe.press,
      pe.release,
      pe.cancel,
      plungerInput.isHeld(),
      session.activeBallId,
    );
    plunger.update();

    const ge = gameInput.drainEdges();
    if (ge.start && session.onStart()) reactive.resetLights();
    session.tick();
  }
  function onPostStep(): void {
    router.dispatch();
    reactive.service();
    session.service();
  }

  return {
    session,
    input,
    plungerInput,
    gameInput,
    contacts,
    drained,
    /** How often the two coils fired: flips that happened, not keys pressed. */
    flips: () => controller.getCoilOnCount(leftId) + controller.getCoilOnCount(rightId),
    ball(id: BallId): BallState {
      const ball = world.getBalls().find((b) => b.id === id);
      if (!ball) throw new Error(`ball ${id} is not on the table`);
      return ball;
    },
    step(): void {
      const steps = loop.advance(FIXED_DT * 1000, onFixedStep, onPostStep);
      if (steps !== 1) throw new Error(`one frame ran ${steps} fixed steps`);
    },
  };
}

it(`serves, launches and drains a ${BALL_RADIUS_M} m ball`, () => {
  const g = makeGame();

  // Part 1, the serve.
  g.gameInput.handleKeyDown(key("Enter"));
  g.gameInput.handleKeyUp(key("Enter"));
  let restSteps = 0;
  while (restSteps < REST_STEPS) {
    g.step();
    const b = g.ball(g.session.activeBallId);
    const at = `${BALL_RADIUS_M} m, part 1, step ${restSteps + 1}: (${b.x}, ${b.y})`;
    expect(b.radius, `${at} has the configured radius`).toBe(BALL_RADIUS_M);
    expect(isRestingInZone(b, PLUNGER_ZONE), `${at} rests in the plunger zone`).toBe(true);
    expect(
      Math.hypot(b.x - PLUNGER_REST.x, b.y - PLUNGER_REST.y),
      `${at} stays at the plunger's rest point`,
    ).toBeLessThanOrEqual(REST_TOLERANCE_M);
    restSteps++;
  }
  const ballId = g.session.activeBallId;

  // Part 2, the plunge.
  g.plungerInput.handleKeyDown(key("Space"));
  for (let i = 0; i < HOLD_STEPS; i++) g.step();
  g.plungerInput.handleKeyUp(key("Space"));
  const contactsBefore = g.contacts.get(ballId) ?? 0;
  const flipsBefore = g.flips();
  g.step();
  const launched = g.ball(ballId);
  const speed = Math.hypot(launched.vx, launched.vy);
  expect(
    Math.abs(speed / PLUNGER_MAX_SPEED - 1),
    `${BALL_RADIUS_M} m, part 2: launched at ${speed} m/s, full speed is ${PLUNGER_MAX_SPEED}`,
  ).toBeLessThanOrEqual(LAUNCH_SPEED_TOLERANCE);

  // Parts 2 and 3 share this loop. Step 1 is the first one after the launch.
  let exitStep = 0;
  let drainStep = 0;
  for (let step = 1; step <= DRAIN_CAP_STEPS && drainStep === 0; step++) {
    const phase = step % FLIP_EVERY_STEPS;
    if (phase === 0) {
      g.input.handleKeyDown(key("KeyZ"));
      g.input.handleKeyDown(key("Slash"));
    } else if (phase === FLIP_HOLD_STEPS) {
      g.input.handleKeyUp(key("KeyZ"));
      g.input.handleKeyUp(key("Slash"));
    }
    g.step();
    if (g.drained.has(ballId)) {
      drainStep = step;
      break;
    }
    const b = g.ball(ballId);
    if (exitStep === 0 && b.x + b.radius < CHUTE_X) exitStep = step;
    if (exitStep === 0 && step >= EXIT_CAP_STEPS) break;
  }
  expect(
    exitStep,
    `${BALL_RADIUS_M} m, part 2: the whole ball leaves the chute within ${EXIT_CAP_STEPS} steps`,
  ).toBeGreaterThan(0);
  expect(
    drainStep,
    `${BALL_RADIUS_M} m, part 3: the ball drains within ${DRAIN_CAP_STEPS} steps`,
  ).toBeGreaterThan(0);

  reportActivity(
    "ball-size",
    {
      restSteps,
      exitStep,
      drainStep,
      contacts: (g.contacts.get(ballId) ?? 0) - contactsBefore,
      flips: g.flips() - flipsBefore,
    },
    // The three steps are printed only: the asserts above already need them.
    ["contacts", "flips"],
  );
});
