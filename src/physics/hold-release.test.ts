import { describe, expect, it } from "vitest";

import { RESERVED_SPACE, TABLE_SPEC } from "../table/spec";
import { FIXED_DT } from "./constants";
import { PlanckWorld } from "./planck-world";
import type { BallId, BallState } from "./types";

/**
 * Holding a ball and sending it off (plan 09-16 Task 1, SCOOP-01). Both calls come between
 * fixed steps, from the saucer's rules. Bad values and unknown ids change nothing (T-09-28).
 *
 * While another ball is on the table a held ball is solid (11 D-30). Alone it stays out of
 * the simulation, so that a game with one ball plays as before.
 */

/** The cup of the shipped table (m). Nothing solid is within 0.5 m of it. */
const CUP = RESERVED_SPACE.saucer.center;
/** Longer than any hold of the game (steps, 2 s). */
const WATCHED = 240;

const run = (world: PlanckWorld, steps: number): void => {
  for (let i = 0; i < steps; i++) world.step(FIXED_DT);
};

const ballOf = (world: PlanckWorld, id: BallId): BallState => {
  const b = world.getBalls().find((ball) => ball.id === id);
  if (!b) throw new Error(`no ball ${id}`);
  return b;
};

/** Place and velocity, copied out of the pool. */
const stateOf = (world: PlanckWorld, id: BallId): number[] => {
  const { x, y, vx, vy } = ballOf(world, id);
  return [x, y, vx, vy];
};

/** What these tests look at or replace inside the adapter. */
interface Inside {
  readonly balls: readonly { readonly id: BallId; readonly body: { isActive(): boolean } }[];
  refreshHeld: () => void;
}

const inside = (world: PlanckWorld): Inside => world as unknown as Inside;

/** Whether the engine simulates this ball. */
const isActive = (world: PlanckWorld, id: BallId): boolean | undefined =>
  inside(world)
    .balls.find((ball) => ball.id === id)
    ?.body.isActive();

/** The hold as it was before 11 D-30: a held ball is never solid. The control. */
const neverSolid = (world: PlanckWorld): void => {
  inside(world).refreshHeld = () => {};
};

describe("holdBall()", () => {
  it("shows the new place and speed 0 at once, before any step", () => {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const id = world.addBall({ x: 1.4, y: 4.6, vx: 3, vy: -9 });
    run(world, 1);
    world.holdBall(id, CUP.x, CUP.y);
    expect(stateOf(world, id)).toEqual([CUP.x, CUP.y, 0, 0]);
  });

  describe("a ball that falls on the held one", () => {
    /** Steps in which it may not get past the cup (0.5 s). */
    const BLOCKED = 60;

    type Cup = "held" | "control" | "empty";
    interface Fall {
      /** The way of the falling ball: x, y, vx, vy after each step. */
      readonly rows: number[][];
      /** Every hit of two balls. */
      readonly hits: { readonly ballId: BallId; readonly elementId: number }[];
      readonly first: BallId;
      readonly other: BallId;
    }

    /** Drop a ball over the cup. The held one has to lie still in it on every step. */
    function fall(cup: Cup): Fall {
      const world = new PlanckWorld({ table: TABLE_SPEC });
      if (cup === "control") neverSolid(world);
      const first = world.addBall({ x: CUP.x, y: CUP.y });
      if (cup === "empty") world.removeBall(first);
      else world.holdBall(first, CUP.x, CUP.y);
      const other = world.addBall({ x: CUP.x + 0.02, y: 4.2, vy: 2 });
      const rows: number[][] = [];
      const hits: Fall["hits"] = [];
      for (let i = 0; i < WATCHED; i++) {
        run(world, 1);
        for (const e of world.drainEvents()) {
          if (e.elementKind === "ball") hits.push({ ballId: e.ballId, elementId: e.elementId });
        }
        if (cup !== "empty") {
          const [x = NaN, y = NaN, vx, vy] = stateOf(world, first);
          expect(Math.hypot(x - CUP.x, y - CUP.y), `step ${i}: off the cup`).toBeLessThan(1e-12);
          expect([vx, vy], `step ${i}: speed of the held ball`).toEqual([0, 0]);
        }
        rows.push(stateOf(world, other));
      }
      return { rows, hits, first, other };
    }

    function expectBounce({ rows, hits, first, other }: Fall): void {
      const lowest = Math.max(...rows.slice(0, BLOCKED).map(([, y]) => y ?? NaN));
      expect(lowest, "it gets past the held ball").toBeLessThan(CUP.y);
      expect(hits.length, "hits of the two balls").toBeGreaterThan(0);
      for (const hit of hits) expect(hit).toEqual({ ballId: first, elementId: other });
    }

    it("bounces off, and the held one keeps its place for 240 steps", () => {
      expectBounce(fall("held"));
    });

    it("control: with the old hold it falls through, on the way it takes past an empty cup", () => {
      const through = fall("control");
      expect(() => expectBounce(through)).toThrow("it gets past the held ball");
      expect(through.hits).toEqual([]);
      expect(through.rows.some(([, y]) => (y ?? 0) > CUP.y + 0.3)).toBe(true);
      // Not a touch: the same path as with an empty cup, bit for bit.
      expect(through.rows).toStrictEqual(fall("empty").rows);
    });
  });

  it("a held ball is solid only while another one is on the table", () => {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const id = world.addBall({ x: 1.4, y: 4.6 });
    world.holdBall(id, CUP.x, CUP.y);
    expect(isActive(world, id), "alone").toBe(false);
    const other = world.addBall({ x: 1.4, y: 3 });
    expect(isActive(world, id), "a second ball comes").toBe(true);
    run(world, 5);
    world.removeBall(other);
    expect(isActive(world, id), "the second ball is gone").toBe(false);
    run(world, 5);
    expect(stateOf(world, id)).toEqual([CUP.x, CUP.y, 0, 0]);
  });

  it("a ball that is caught while another one is on the table is solid at once", () => {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const id = world.addBall({ x: 1.4, y: 4.6 });
    world.addBall({ x: 1.4, y: 3 });
    world.holdBall(id, CUP.x, CUP.y);
    expect(isActive(world, id)).toBe(true);
    expect(stateOf(world, id)).toEqual([CUP.x, CUP.y, 0, 0]);
  });

  it("control: a ball that is not held is pushed away by the other one", () => {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const first = world.addBall({ x: CUP.x, y: CUP.y });
    world.addBall({ x: CUP.x + 0.02, y: 4.2, vy: 2 });
    let touched = false;
    for (let i = 0; i < WATCHED; i++) {
      run(world, 1);
      touched ||= world.drainEvents().some((e) => e.elementKind === "ball");
    }
    expect(touched).toBe(true);
    expect(stateOf(world, first)).not.toEqual([CUP.x, CUP.y, 0, 0]);
  });

  it("a held ball can be removed", () => {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const id = world.addBall({ x: 1.4, y: 4.6 });
    world.holdBall(id, CUP.x, CUP.y);
    world.removeBall(id);
    run(world, 2);
    expect(world.getBalls()).toHaveLength(0);
  });

  it("a ball added after a held one was removed is not held", () => {
    /** The way of a new ball, after a held one that is alone or not was removed. */
    const way = (held: boolean, together: boolean): number[][] => {
      const world = new PlanckWorld({ table: TABLE_SPEC });
      const old = world.addBall({ x: 1.4, y: 4.6 });
      if (held) world.holdBall(old, CUP.x, CUP.y);
      if (!together) world.removeBall(old);
      const id = world.addBall({ x: 1.2, y: 4.2, vx: 0.4 });
      if (together) world.removeBall(old);
      world.releaseBall(id, -5, -5); // nobody holds it, so this does nothing
      return Array.from({ length: 60 }, () => {
        run(world, 1);
        return stateOf(world, id);
      });
    };
    for (const together of [false, true]) {
      expect(way(true, together), `together ${together}`).toStrictEqual(way(false, together));
    }
  });
});

describe("releaseBall()", () => {
  it("shows the velocity at once and moves the ball on the next step", () => {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const id = world.addBall({ x: 1.4, y: 4.6 });
    world.holdBall(id, CUP.x, CUP.y);
    run(world, WATCHED);
    world.releaseBall(id, -0.85, 0);
    expect(stateOf(world, id)).toEqual([CUP.x, CUP.y, -0.85, 0]);
    run(world, 1);
    const b = ballOf(world, id);
    // The rolling drag takes 0.02 mm off the way.
    expect(b.x).toBeCloseTo(CUP.x - 0.85 * FIXED_DT, 4);
    expect(b.vy).toBeGreaterThan(0); // the slope of the table pulls on it again
  });

  it("lets a ball go that is solid", () => {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const id = world.addBall({ x: 1.4, y: 4.6 });
    const other = world.addBall({ x: 1.4, y: 3 });
    world.holdBall(id, CUP.x, CUP.y);
    run(world, 5);
    world.releaseBall(id, -0.85, 0);
    expect(stateOf(world, id)).toEqual([CUP.x, CUP.y, -0.85, 0]);
    run(world, 10);
    const b = ballOf(world, id);
    expect(b.x).toBeLessThan(CUP.x - 0.05);
    expect(b.vy).toBeGreaterThan(0);
    // It is in play now: a second release does nothing, with the other ball there or not.
    const before = stateOf(world, id);
    world.releaseBall(id, 5, 5);
    world.removeBall(other);
    world.releaseBall(id, 5, 5);
    expect(stateOf(world, id)).toEqual(before);
    run(world, 1);
    expect(ballOf(world, id).x).toBeLessThan(b.x + 1e-12);
  });

  it("the way after it does not depend on how the ball came in (D-17)", () => {
    /** Catch a ball that arrives like this, hold it for `held` steps, follow it for 200. */
    const eject = (vx: number, vy: number, held: number): number[][] => {
      const world = new PlanckWorld({ table: TABLE_SPEC });
      const id = world.addBall({ x: 1.4, y: 4.6, vx, vy });
      run(world, 3);
      world.holdBall(id, CUP.x, CUP.y);
      run(world, held);
      world.releaseBall(id, -0.85, 0);
      return Array.from({ length: 200 }, () => {
        run(world, 1);
        return stateOf(world, id);
      });
    };
    const first = eject(0, 0, 120);
    expect(eject(4, -13, 120)).toStrictEqual(first);
    expect(eject(-6, 5, 120)).toStrictEqual(first);
  });

  it("the ball loses its spin, too", () => {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const id = world.addBall({ x: 0.3, y: 4.3 }); // rolls down the left inlane
    const turns = (): boolean => {
      const { angle } = ballOf(world, id);
      run(world, 1);
      return ballOf(world, id).angle !== angle;
    };
    run(world, 120);
    expect(turns()).toBe(true);
    world.holdBall(id, CUP.x, CUP.y);
    run(world, 120);
    world.releaseBall(id, -0.85, 0);
    for (let i = 0; i < 20; i++) expect(turns(), `step ${i}`).toBe(false);
  });

  it("a ball that was asleep wakes", () => {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const id = world.addBall({ x: 3.05, y: 5.8 }); // in the chute, comes to rest
    run(world, 1200);
    world.holdBall(id, CUP.x, CUP.y);
    run(world, 10);
    world.releaseBall(id, 0, 0);
    run(world, 10);
    expect(ballOf(world, id).y).toBeGreaterThan(CUP.y);
  });
});

describe("bad calls change nothing (T-09-28)", () => {
  type Call = (world: PlanckWorld, id: BallId) => void;
  const BAD = [NaN, Infinity, -Infinity];
  const NOBODY = [-1, 99, NaN];
  const badHolds: [string, Call][] = [
    ...BAD.map((v): [string, Call] => [`x ${v}`, (w, id) => w.holdBall(id, v, CUP.y)]),
    ...BAD.map((v): [string, Call] => [`y ${v}`, (w, id) => w.holdBall(id, CUP.x, v)]),
    ...NOBODY.map((n): [string, Call] => [`id ${n}`, (w) => w.holdBall(n, CUP.x, CUP.y)]),
  ];
  const badReleases: [string, Call][] = [
    ...BAD.map((v): [string, Call] => [`vx ${v}`, (w, id) => w.releaseBall(id, v, 0)]),
    ...BAD.map((v): [string, Call] => [`vy ${v}`, (w, id) => w.releaseBall(id, 0, v)]),
    ...NOBODY.map((n): [string, Call] => [`id ${n}`, (w) => w.releaseBall(n, 1, 1)]),
  ];

  /** 60 steps of a rolling ball, with `call` made after step 5. */
  function roll(call: Call): number[][] {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const id = world.addBall({ x: 1.2, y: 4.2, vx: 0.4 });
    return Array.from({ length: 60 }, (_, i) => {
      if (i === 5) call(world, id);
      const now = stateOf(world, id);
      run(world, 1);
      return now;
    });
  }
  const plain = roll(() => {});

  it.each(badHolds)("holdBall with %s leaves a rolling ball alone", (_name, call) => {
    expect(roll(call)).toStrictEqual(plain);
  });

  it.each(badReleases)("releaseBall with %s keeps the ball held", (_name, call) => {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const id = world.addBall({ x: 1.4, y: 4.6 });
    world.holdBall(id, CUP.x, CUP.y);
    call(world, id);
    run(world, 5);
    expect(stateOf(world, id)).toEqual([CUP.x, CUP.y, 0, 0]);
    world.releaseBall(id, -0.85, 0);
    run(world, 1);
    expect(ballOf(world, id).x).toBeLessThan(CUP.x);
  });

  it("releaseBall leaves a ball alone that nobody holds", () => {
    expect(roll((world, id) => world.releaseBall(id, -5, -5))).toStrictEqual(plain);
  });

  it("control: a good call does change the way", () => {
    expect(roll((world, id) => world.holdBall(id, CUP.x, CUP.y))).not.toStrictEqual(plain);
  });
});
