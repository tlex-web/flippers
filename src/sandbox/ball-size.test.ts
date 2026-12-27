/**
 * One ball played headless at the configured radius (plan 07-08): it is served
 * and rests on the plunger, a full plunge takes it out of the chute, and it
 * drains. A ball that falls back into the chute is launched again, as a player would. So is the
 * second ball that waits when this one was locked in the saucer (11 D-08): without it the first
 * one would lie there for good.
 * `npm run check -- --sizes` runs this file once per candidate size with
 * `VITE_BALL_RADIUS_M` set; the ordinary suite runs it at the default size.
 *
 * It asserts limits, not exact steps, so a small shift in the physics does not
 * fail it. Both bats flip on a fixed schedule, as a player's would. Whether a
 * ball drains past idle bats is for trap-sweep.test.ts.
 */

import { expect, it, vi } from "vitest";

import { isRestingInZone } from "../control/plunger-controller";
import { reportActivity } from "../harness/activity";
import { composeGame } from "../harness/compose-game";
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

/** The game of `main.ts` (`composeGame`) without a browser and with the ball save off. */
function makeGame() {
  const world = new PlanckWorld({ table: TABLE_SPEC });
  const input = new FlipperInput();
  const plungerInput = new PlungerInput();
  const gameInput = new GameInput();
  const {
    controller,
    router,
    session,
    leftFlipperId: leftId,
    rightFlipperId: rightId,
    beforeStep,
    afterStep,
  } = composeGame(world, {
    session: { ballSaveSteps: 0 },
    isHeld: (side) => input.isHeld(side),
  });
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
    const pe = plungerInput.drainEdges();
    beforeStep(edges, pe, plungerInput.isHeld(), gameInput.drainEdges());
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
      const steps = loop.advance(FIXED_DT * 1000, onFixedStep, afterStep);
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
  let relaunches = 0;
  /** Steps until the plunger is let go again; 0 while nobody holds it. */
  let holdLeft = 0;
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
    if (holdLeft > 0) {
      if (--holdLeft === 0) g.plungerInput.handleKeyUp(key("Space"));
    } else if (exitStep > 0 && (isRestingInZone(b, PLUNGER_ZONE) || g.session.isBallOnPlunger())) {
      g.plungerInput.handleKeyDown(key("Space"));
      holdLeft = HOLD_STEPS;
      relaunches++;
    }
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
      relaunches,
    },
    // The three steps and the relaunches are printed only: the asserts above already need them.
    ["contacts", "flips"],
  );
});
