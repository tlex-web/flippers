import { describe, it, expect } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import { BALL_RADIUS_M, FIXED_DT } from "./constants";
import { normalizeContact, PlanckWorld, type ContactIdentity } from "./planck-world";
import type { BallId, CollisionEventType, CollisionPartnerKind } from "./types";
import { FixedStepLoop } from "../sim/loop";
import { PLUNGER_REST, PROOF_BOX_WORLD } from "../table/spec";

/**
 * The typed bus tracer (plan 03-06 Task 1, D-11/D-12): a real solver contact on
 * the real table travels post-solve -> pooled source -> CollisionRouter ->
 * listener, carrying normalized spec identity, one dispatch per fixed step.
 */

/** A copied-out event record (the pooled one is mutated next step). */
interface Seen {
  readonly type: CollisionEventType;
  readonly ballId: BallId;
  readonly elementKind: CollisionPartnerKind;
  readonly elementId: number;
  readonly normalImpulse: number;
}

interface Rig {
  readonly world: PlanckWorld;
  readonly seen: Seen[];
  /** Advance `n` fixed steps; returns the total steps advance() reported. */
  run(n: number): number;
  /** onPostStep invocations so far. */
  postSteps(): number;
}

function makeRig(): Rig {
  const world = new PlanckWorld();
  // Both bats held at motor 0 (they rest at their droop limits).
  for (const f of world.getFlippers()) world.setFlipperMotor(f.id, 0);
  const loop = new FixedStepLoop(world);
  const router = new CollisionRouter(world);
  const seen: Seen[] = [];
  router.register((e) => {
    seen.push({
      type: e.type,
      ballId: e.ballId,
      elementKind: e.elementKind,
      elementId: e.elementId,
      normalImpulse: e.normalImpulse,
    });
  });
  let postSteps = 0;
  const onPostStep = (): void => {
    postSteps++;
    router.dispatch();
  };
  const run = (n: number): number => {
    let total = 0;
    for (let i = 0; i < n; i++) total += loop.advance(FIXED_DT * 1000, undefined, onPostStep);
    return total;
  };
  return { world, seen, run, postSteps: () => postSteps };
}

const TWO_SECONDS = Math.round(2 / FIXED_DT);

describe("typed collision bus on the real table (D-11/D-12)", () => {
  it("a ball dropped onto bumper 202 reaches the listener as a ball-wall bumper event", () => {
    const rig = makeRig();
    const bumper = rig.world.getElements().find((el) => el.id === 202);
    const c = bumper?.circle;
    if (!c) throw new Error("bumper 202 missing");
    const ballId = rig.world.addBall({ x: c.center.x + 0.05, y: c.center.y - 1.0 });

    const total = rig.run(TWO_SECONDS);

    const hit = rig.seen.find((e) => e.elementKind === "bumper" && e.elementId === 202);
    expect(hit).toBeDefined();
    expect(hit?.ballId).toBe(ballId);
    expect(hit?.type).toBe("ball-wall");
    expect(hit?.normalImpulse).toBeGreaterThan(0);
    // One dispatch per fixed step.
    expect(rig.postSteps()).toBe(total);
    expect(total).toBe(TWO_SECONDS);
  });

  it("a solid contact carries the ball's own center, one radius from the contact point (08, R1-WR-05)", () => {
    const world = new PlanckWorld();
    const router = new CollisionRouter(world);
    const gaps: number[] = [];
    router.register((e) => {
      if (e.elementKind !== "bumper") return;
      const ball = world.getBalls()[0];
      if (!ball) throw new Error("ball missing");
      // The step the contact falls in has moved the ball on by less than this.
      expect(Math.hypot(e.center.x - ball.x, e.center.y - ball.y)).toBeLessThan(0.05);
      gaps.push(Math.hypot(e.center.x - e.point.x, e.center.y - e.point.y));
    });
    world.addBall({ x: 1.45, y: 2.8 });
    for (let i = 0; i < 120; i++) {
      world.step(FIXED_DT);
      router.dispatch();
    }
    expect(gaps.length).toBeGreaterThan(0);
    for (const gap of gaps) expect(Math.abs(gap - BALL_RADIUS_M)).toBeLessThan(0.015);
  });

  it("a ball released in the left inlane rolls onto the drooped left flipper", () => {
    const rig = makeRig();
    const left = rig.world
      .getFlippers()
      .slice()
      .sort((a, b) => a.pivotX - b.pivotX)[0];
    if (!left) throw new Error("no flipper");
    const ballId = rig.world.addBall({ x: 0.55, y: 4.6 });

    const total = rig.run(TWO_SECONDS);

    const hit = rig.seen.find((e) => e.elementKind === "flipper");
    expect(hit).toBeDefined();
    expect(hit?.elementId).toBe(left.id);
    expect(hit?.type).toBe("ball-flipper");
    expect(hit?.ballId).toBe(ballId);
    expect(rig.postSteps()).toBe(total);
  });

  it("onPostStep never runs when a call drains no whole step", () => {
    const rig = makeRig();
    const world = rig.world;
    const loop = new FixedStepLoop(world);
    let post = 0;
    const steps = loop.advance(FIXED_DT * 1000 * 0.4, undefined, () => post++);
    expect(steps).toBe(0);
    expect(post).toBe(0);
    const more = loop.advance(FIXED_DT * 1000 * 2.7, undefined, () => post++);
    expect(post).toBe(more);
  });
});

describe("normalizeContact (D-12): order-independent identity", () => {
  const blank = (): ContactIdentity => ({
    type: "ball-wall",
    ballId: -1,
    elementKind: "wall",
    elementId: -1,
  });

  it("(ball, bumper) and (bumper, ball) produce the same identity", () => {
    const ab = blank();
    const ba = blank();
    expect(normalizeContact(ab, { kind: "ball", id: 7 }, { kind: "bumper", id: 202 })).toBe(true);
    expect(normalizeContact(ba, { kind: "bumper", id: 202 }, { kind: "ball", id: 7 })).toBe(true);
    expect(ab).toEqual({ type: "ball-wall", ballId: 7, elementKind: "bumper", elementId: 202 });
    expect(ba).toEqual(ab);
  });

  it("(ball, flipper) in either order is ball-flipper naming the bat", () => {
    const ab = blank();
    const ba = blank();
    normalizeContact(ab, { kind: "ball", id: 2 }, { kind: "flipper", id: 1 });
    normalizeContact(ba, { kind: "flipper", id: 1 }, { kind: "ball", id: 2 });
    expect(ab).toEqual({ type: "ball-flipper", ballId: 2, elementKind: "flipper", elementId: 1 });
    expect(ba).toEqual(ab);
  });

  it("(wall, flipper) has no ball side: returns false and writes nothing", () => {
    const out = blank();
    expect(normalizeContact(out, { kind: "wall", id: 100 }, { kind: "flipper", id: 0 })).toBe(
      false,
    );
    expect(out).toEqual(blank());
  });

  it("(ball 3, ball 1) names the smaller id as the ball and the larger as the element", () => {
    const a = blank();
    const b = blank();
    normalizeContact(a, { kind: "ball", id: 3 }, { kind: "ball", id: 1 });
    normalizeContact(b, { kind: "ball", id: 1 }, { kind: "ball", id: 3 });
    expect(a).toEqual({ type: "ball-ball", ballId: 1, elementKind: "ball", elementId: 3 });
    expect(b).toEqual(a);
  });
});

/**
 * v1.0's `addBall` ran a hidden step of the whole world, so every ball already in
 * play moved one step too far. Commit a84204e (08-06) removed the step and showed
 * this test red with it switched on: x differed on the first step after `addBall`.
 */
describe("addBall touches nothing but the ball it adds", () => {
  const BEFORE = 60;
  const AFTER = 120;

  /**
   * A ball rolls down the left funnel wall and over the bat. After BEFORE steps it
   * is rolling; then optionally add a second ball at the same height in the chute,
   * where it falls to the floor. The chute wall keeps the two apart at every ball
   * size: between the bats, where the second ball used to fall, small balls meet
   * (08-10). Two balls that touch, or that touch the same bat, do move each other,
   * so that throws. Returns x, y, vx, vy of the first ball on each of
   * the next AFTER steps, and how many contacts it had meanwhile.
   */
  function rollingPath(options: { addSecond: boolean }): {
    path: [number, number, number, number][];
    contacts: number;
  } {
    const world = new PlanckWorld();
    for (const f of world.getFlippers()) world.setFlipperMotor(f.id, 0);
    const rolling = world.addBall({ x: 0.3, y: 4.5 });
    for (let i = 0; i < BEFORE; i++) world.step(FIXED_DT);
    world.drainEvents();
    if (world.getContactPoints().length === 0) throw new Error("the ball is not rolling yet");
    if (options.addSecond) {
      const b = world.getBalls()[0];
      if (!b) throw new Error("the rolling ball vanished");
      world.addBall({ x: PLUNGER_REST.x, y: b.y });
    }
    const path: [number, number, number, number][] = [];
    let contacts = 0;
    for (let i = 0; i < AFTER; i++) {
      world.step(FIXED_DT);
      for (const e of world.drainEvents()) {
        if (e.ballId === rolling && e.type !== "ball-ball") contacts++;
        else if (e.type !== "ball-wall") throw new Error("the two balls can move each other");
      }
      const b = world.getBalls().find((ball) => ball.id === rolling);
      if (!b) throw new Error("the rolling ball vanished");
      path.push([b.x, b.y, b.vx, b.vy]);
    }
    return { path, contacts };
  }

  it("another ball's path is the same to the last bit whether or not a second one is added", () => {
    const alone = rollingPath({ addSecond: false });
    const joined = rollingPath({ addSecond: true });
    expect(alone.contacts).toBeGreaterThan(0);
    expect(alone.path).toHaveLength(AFTER);
    alone.path.forEach((row, step) => {
      ["x", "y", "vx", "vy"].forEach((name, k) => {
        expect(joined.path[step]?.[k], `${name}, step ${step + 1} after addBall`).toBe(row[k]);
      });
    });
  });
});

/**
 * The hidden step was there because of Planck issue #167: CCD might do nothing for
 * a ball that never had a contact. These balls meet the wall on their first steps.
 */
describe("a fast ball stops at a thin wall on its first steps (PHYS-02)", () => {
  /** The proof box's thin wall, id 3, from (0.2, 2.0) to (0.8, 2.0). */
  const WALL = { x: 0.5, y: 2.0 };
  const STEPS = 6;
  const GAPS = 10;

  /**
   * Shoot balls straight down at the wall from 0.001 m to one step of travel above
   * it, each in its own world. Returns how many were ever below the wall's line.
   */
  function shoot(ballRadius: number, bullet: boolean): { shots: number; through: number } {
    let shots = 0;
    let through = 0;
    for (const speed of [12, 40, 105]) {
      for (let g = 0; g < GAPS; g++) {
        const gap = 0.001 + (g / (GAPS - 1)) * (speed * FIXED_DT - 0.001);
        const world = new PlanckWorld({ ...PROOF_BOX_WORLD, ballRadius, bullet });
        world.addBall({ x: WALL.x, y: WALL.y - ballRadius - gap, vy: speed });
        let below = false;
        for (let i = 0; i < STEPS; i++) {
          world.step(FIXED_DT);
          below ||= (world.getBalls()[0]?.y ?? Infinity) > WALL.y;
        }
        shots++;
        if (below) through++;
      }
    }
    return { shots, through };
  }

  it.each([0.2, 0.12, 0.1, 0.09])("no %s m ball at 12 to 105 m/s passes the wall", (radius) => {
    expect(shoot(radius, true)).toEqual({ shots: 3 * GAPS, through: 0 });
    // The same shots without CCD do pass, so the line above can fail.
    expect(shoot(radius, false).through).toBeGreaterThan(0);
  });
});
