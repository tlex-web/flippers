import { describe, it, expect } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import { FlipperController } from "../control/flipper-controller";
import { PlungerController } from "../control/plunger-controller";
import {
  BALL_RADIUS_M,
  FIXED_DT,
  PLUNGER_CHARGE_RATE,
  PLUNGER_MAX_CHARGE,
  PLUNGER_MAX_SPEED,
  PLUNGER_MIN_SPEED,
  V1_BALL_RADIUS_M,
  ballMass,
} from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, BallState, Vec2 } from "../physics/types";
import { FixedStepLoop } from "../sim/loop";
import { PLUNGER_REST } from "../table/spec";
import { GameSession } from "./game-session";
import { ReactiveElements, deriveKickFace, type RuleHooks } from "./reactive-elements";
import { BALL_SEARCH_KICK_SPEED, NUDGE_SPEED, SLING_MIN_SPEED } from "./tuning";

/**
 * BALL-03: the ball leaves launch, nudge, bumper, slingshot and kickback as fast
 * as it did in v1.0, whatever its size. Each v1.0 number stands here once, written
 * out, and is never read from a constant of the game: a table that compared a
 * constant with itself would pass after any change.
 *
 * If the user asks for another speed, only the row of that speed changes. Its v1.0
 * number stays, and the new one goes beside it with the user's words.
 */

/** Mass (kg) of the v1.0 ball: radius 0.2 m, at v1.0's `BALL_DENSITY` of 1.0 kg/m². */
const V1_MASS = Math.PI * 0.2 * 0.2 * 1.0;

/** Speeds v1.0 stored as an impulse (kg·m/s) on its own ball. */
const V1_IMPULSES = {
  "launch, tap": 0.4, // about 3.18 m/s
  "launch, full charge": 1.5, // about 11.94 m/s
  nudge: 0.15, // about 1.19 m/s
  "ball-search kick": 0.15, // about 1.19 m/s
  "slingshot threshold": 0.02, // about 0.16 m/s
} as const;

/** Speeds (m/s) v1.0 gave the ball along the outward normal of what it hit. */
const V1_KICKS = { bumper: 5.5, slingshot: 4.5, kickback: 5.5 } as const;

/** What gravity, damping and the solver may change in the one step after a kick (m/s). */
const KICK_TOLERANCE = 0.25;

/** The v1.0 ball and the three candidates of Phase 8, for speeds that need no table. */
const RADII = [0.2, 0.12, 0.1, 0.09];

function report(name: string, v1: number, measured: number): void {
  console.info(
    `[speed] ${name}: v1.0 ${v1.toFixed(3)} m/s, measured ${measured.toFixed(3)} m/s, ball ${BALL_RADIUS_M} m`,
  );
}

const BALL: BallId = 7;

/** A world with one ball at rest on the plunger that adds up the impulses it gets. */
class StubWorld {
  readonly impulses: Vec2[] = [];
  private readonly ball: BallState;

  constructor(radius: number) {
    this.ball = { id: BALL, x: PLUNGER_REST.x, y: PLUNGER_REST.y, vx: 0, vy: 0, radius, angle: 0 };
  }
  addBall(): BallId {
    return BALL;
  }
  removeBall(): void {}
  getBalls(): readonly BallState[] {
    return [this.ball];
  }
  applyImpulse(_id: BallId, x: number, y: number): void {
    this.impulses.push({ x, y });
  }
  /** The speed (m/s) the one impulse it got gives the ball. */
  speed(): number {
    const [j, ...more] = this.impulses;
    if (!j || more.length > 0) throw new Error(`expected one impulse, got ${this.impulses.length}`);
    return Math.hypot(j.x, j.y) / ballMass(this.ball.radius);
  }
}

/** Speed of a ball launched after holding the key for `steps` fixed steps. */
function launchSpeed(radius: number, steps: number): number {
  const world = new StubWorld(radius);
  const plunger = new PlungerController(world);
  plunger.onPressEdge();
  for (let i = 0; i < steps; i++) plunger.update();
  plunger.onReleaseEdge(BALL);
  return world.speed();
}

const FULL_CHARGE_STEPS = Math.ceil(PLUNGER_MAX_CHARGE / (PLUNGER_CHARGE_RATE * FIXED_DT));

/** Speed one accepted nudge gives the ball in play. */
function nudgeSpeed(radius: number): number {
  const world = new StubWorld(radius);
  const router = new CollisionRouter({ drainEvents: () => [] });
  const session = new GameSession(world, router, PLUNGER_REST, { setEnabled: () => {} });
  session.onStart();
  session.onNudge("left");
  return world.speed();
}

describe("launch and nudge give a ball of any size the v1.0 speed (BALL-03)", () => {
  const rows: readonly [keyof typeof V1_IMPULSES, (radius: number) => number][] = [
    ["launch, tap", (r) => launchSpeed(r, 0)],
    ["launch, full charge", (r) => launchSpeed(r, FULL_CHARGE_STEPS)],
    ["nudge", nudgeSpeed],
  ];
  it.each(rows)("%s", (name, measure) => {
    const v1 = V1_IMPULSES[name] / V1_MASS;
    report(name, v1, measure(BALL_RADIUS_M));
    for (const radius of new Set([...RADII, BALL_RADIUS_M])) {
      expect(measure(radius), `${name}, ball ${radius} m`).toBeCloseTo(v1, 12);
    }
  });
});

describe("the stored speeds convert back to the v1.0 impulses to the last bit", () => {
  const rows: readonly [keyof typeof V1_IMPULSES, number][] = [
    ["launch, tap", PLUNGER_MIN_SPEED],
    ["launch, full charge", PLUNGER_MAX_SPEED],
    ["nudge", NUDGE_SPEED],
    ["ball-search kick", BALL_SEARCH_KICK_SPEED],
    ["slingshot threshold", SLING_MIN_SPEED],
  ];
  it.each(rows)("%s", (name, stored) => {
    expect(stored * ballMass(V1_BALL_RADIUS_M)).toBe(V1_IMPULSES[name]);
  });
});

/** Room (m) between the ball and what it is thrown at, and the speed (m/s) of the throw. */
const THROW_GAP = 0.15;
const THROW_SPEED = 2;
const ONE_SECOND = Math.round(1 / FIXED_DT);

/** Where a kick starts: a point on the element, and the direction it kicks in. */
interface Target {
  readonly at: Vec2;
  readonly normal: Vec2;
}

/**
 * The middle of the top of circle or bar `id`, with its normal straight up-table. The
 * save bar's aim point lies straight above its middle.
 */
function topOf(world: PlanckWorld, id: number): Target {
  const el = world.getElements().find((e) => e.id === id);
  const top = el?.circle ?? el?.bar;
  if (!top) throw new Error(`element ${id} has neither a circle nor a bar`);
  const { center, radius } = top;
  return { at: { x: center.x, y: center.y - radius }, normal: { x: 0, y: -1 } };
}

/** The middle of slingshot `id`'s kick face. */
function faceOf(world: PlanckWorld, id: number): Target {
  const el = world.getElements().find((e) => e.id === id);
  const face = el ? deriveKickFace(el) : null;
  if (!face) throw new Error(`slingshot ${id} has no kick face`);
  return {
    at: { x: (face.ax + face.bx) / 2, y: (face.ay + face.by) / 2 },
    normal: { x: face.nx, y: face.ny },
  };
}

/**
 * Throw a ball of the configured size straight at element `id` of the real table,
 * with the rules live and the ball save armed. Returns its speed along the normal
 * one step after the hit. The element must be the first thing the ball touches.
 */
function kickSpeed(id: number, aim: (world: PlanckWorld, id: number) => Target): number {
  const world = new PlanckWorld();
  new FlipperController(world);
  const router = new CollisionRouter(world);
  const hooks: RuleHooks = {
    onSwitch: () => {},
    trySave: () => true,
    onHold: () => {},
    onRelease: () => {},
  };
  const gate = { isLive: () => true, award: () => {} };
  const reactive = new ReactiveElements(world, router, gate, undefined, hooks);
  let hit: number | undefined;
  router.register((e) => (hit ??= e.elementId));
  const loop = new FixedStepLoop(world);
  const step = (): void => {
    loop.advance(FIXED_DT * 1000, undefined, () => {
      router.dispatch();
      reactive.service();
    });
  };

  const { at, normal } = aim(world, id);
  const away = BALL_RADIUS_M + THROW_GAP;
  world.addBall({
    x: at.x + away * normal.x,
    y: at.y + away * normal.y,
    vx: -THROW_SPEED * normal.x,
    vy: -THROW_SPEED * normal.y,
  });
  for (let i = 0; i < ONE_SECOND && hit === undefined; i++) step();
  if (hit !== id) throw new Error(`the ball met ${hit ?? "nothing"} before element ${id}`);
  step();
  const ball = world.getBalls()[0];
  if (!ball) throw new Error("ball missing");
  return ball.vx * normal.x + ball.vy * normal.y;
}

describe("bumper, slingshot and kickback give the configured ball the v1.0 speed on the real table (BALL-03)", () => {
  it.each([
    ["bumper", 202, topOf],
    ["slingshot", 300, faceOf],
    ["slingshot", 301, faceOf],
    ["kickback", 610, topOf],
  ] as const)("%s %i", (name, id, aim) => {
    const v1 = V1_KICKS[name];
    const measured = kickSpeed(id, aim);
    report(`${name} ${id}`, v1, measured);
    expect(Math.abs(measured - v1), `${name} ${id}: ${measured}`).toBeLessThanOrEqual(
      KICK_TOLERANCE,
    );
  });
});
