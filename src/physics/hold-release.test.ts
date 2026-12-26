import { beforeAll, describe, expect, it, vi } from "vitest";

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

vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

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

describe("hits on a held ball from all sides (11 D-30)", () => {
  const DIRECTIONS = 72;
  const SPEEDS = [1, 5, 10, 20];
  const SHOTS = DIRECTIONS * SPEEDS.length;
  /** Where the thrown ball starts, from the center of the cup (m). */
  const THROWN_FROM = 0.45;
  /** Longer than the slowest shot needs to the cup (steps). */
  const FOLLOWED = 60;
  /** The eject of the game (m/s), and how long its way is compared (steps). */
  const EJECT = -0.85;
  const EJECTED = 200;

  /** What becomes of the thrown ball before the release. The control has the old hold. */
  type Thrown = "removed" | "set aside" | "control";

  interface Shot {
    /** Direction and speed, for the message of a failure. */
    readonly name: string;
    readonly hit: boolean;
    /** The nearest the two centers came after a step (m). */
    readonly nearest: number;
    /** The most speed the thrown ball gained in a step with a hit (m/s). */
    readonly gained: number;
    /** The way of the held ball after its release, empty for a shot that missed. */
    readonly way: number[][];
  }

  /** Release the held ball and follow it. */
  function eject(world: PlanckWorld, id: BallId): number[][] {
    world.releaseBall(id, EJECT, 0);
    return Array.from({ length: EJECTED }, () => {
      run(world, 1);
      return stateOf(world, id);
    });
  }

  /**
   * Throw a ball at the held one. The shot is over when the ball is back at the distance it
   * came from: further on it meets a bat and moves it, and then the ball that is sent off
   * later meets that bat in another place. That is no matter of the hold.
   */
  function shoot(direction: number, speed: number, then: Thrown): Shot {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    if (then === "control") neverSolid(world);
    const held = world.addBall({ x: 1.4, y: 4.6 });
    world.holdBall(held, CUP.x, CUP.y);
    const angle = (2 * Math.PI * direction) / DIRECTIONS;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const thrown = world.addBall({
      x: CUP.x + THROWN_FROM * cos,
      y: CUP.y + THROWN_FROM * sin,
      vx: -speed * cos,
      vy: -speed * sin,
    });
    let hit = false;
    let nearest = Infinity;
    let gained = -Infinity;
    let before = speed;
    for (let i = 0; i < FOLLOWED; i++) {
      run(world, 1);
      const { x, y, vx, vy } = ballOf(world, thrown);
      const now = Math.hypot(vx, vy);
      const distance = Math.hypot(x - CUP.x, y - CUP.y);
      nearest = Math.min(nearest, distance);
      if (world.drainEvents().some((e) => e.elementKind === "ball")) {
        hit = true;
        gained = Math.max(gained, now - before);
      }
      before = now;
      if (distance > THROWN_FROM + 0.01) break;
    }
    if (then === "set aside") world.holdBall(thrown, 1.4, 3);
    else world.removeBall(thrown);
    const name = `${(360 * direction) / DIRECTIONS} degrees at ${speed} m/s`;
    return { name, hit, nearest, gained, way: hit ? eject(world, held) : [] };
  }

  const shootAll = (then: Thrown): Shot[] =>
    SPEEDS.flatMap((speed) =>
      Array.from({ length: DIRECTIONS }, (_, direction) => shoot(direction, speed, then)),
    );

  let shots: Shot[] = [];
  beforeAll(() => {
    shots = shootAll("removed");
  });

  it("at least 200 of the 288 shots hit", () => {
    expect(shots).toHaveLength(SHOTS);
    expect(SHOTS).toBe(288);
    expect(shots.filter((s) => s.hit).length).toBeGreaterThanOrEqual(200);
  });

  it("no shot comes nearer than 0.18 m, center to center", () => {
    const near = shots.filter((s) => !(s.nearest >= 0.18));
    expect(near.map((s) => `${s.name}: ${s.nearest} m`)).toEqual([]);
  });

  it("no hit makes the other ball more than 0.05 m/s faster", () => {
    const faster = shots.filter((s) => s.hit && !(s.gained <= 0.05));
    expect(faster.map((s) => `${s.name}: ${s.gained} m/s`)).toEqual([]);
  });

  /** Shots after which the held ball takes another way than one that was never hit. */
  function otherWays(hits: readonly Shot[]): string[] {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const id = world.addBall({ x: 1.4, y: 4.6 });
    world.holdBall(id, CUP.x, CUP.y);
    run(world, FOLLOWED);
    const untouched = eject(world, id);
    return hits.flatMap(({ name, way }) => {
      expect(way).toHaveLength(EJECTED);
      const step = way.findIndex((row, i) => row.some((v, k) => !Object.is(v, untouched[i]?.[k])));
      return step < 0 ? [] : [`${name}: step ${step}`];
    });
  }

  it("after any hit the held ball is sent off on the way of one that was never hit", () => {
    const hits = shots.filter((s) => s.hit);
    expect(hits.length).toBeGreaterThanOrEqual(200);
    expect(otherWays(hits)).toEqual([]);
  });

  it("also when the other ball is still on the table, clear of that way", () => {
    const hits = Array.from({ length: DIRECTIONS }, (_, d) => shoot(d, 10, "set aside")).filter(
      (s) => s.hit,
    );
    expect(hits.length).toBeGreaterThan(50);
    expect(otherWays(hits)).toEqual([]);
  });

  it("control: with the old hold no shot hits, and shots pass through the middle", () => {
    const through = shootAll("control");
    expect(through).toHaveLength(SHOTS);
    expect(through.filter((s) => s.hit)).toEqual([]);
    expect(through.filter((s) => s.nearest < 0.1).length).toBeGreaterThan(200);
  });
});

describe("a held ball and another one beside or on it (11 D-30)", () => {
  /** The two balls touch at this distance of their centers (m). */
  const TOUCHING = 0.2;
  /** What the engine leaves two bodies that lie on each other overlapping, rounded up (m). */
  const SLOP = 0.006;

  it.each([0, 45, 90, 135, 180, 225, 270, 315])(
    "a catch with a ball 0.12 m beside the cup, at %i degrees, parts the two without a fling",
    (degrees) => {
      const world = new PlanckWorld({ table: TABLE_SPEC });
      const angle = (degrees * Math.PI) / 180;
      const beside = world.addBall({
        x: CUP.x + 0.12 * Math.cos(angle),
        y: CUP.y + 0.12 * Math.sin(angle),
      });
      const caught = world.addBall({ x: 1.4, y: 3 });
      world.holdBall(caught, CUP.x, CUP.y);
      let fastest = 0;
      for (let i = 0; i < 30; i++) {
        run(world, 1);
        const { vx, vy } = ballOf(world, beside);
        fastest = Math.max(fastest, Math.hypot(vx, vy));
        expect(stateOf(world, caught).slice(2), `step ${i}`).toEqual([0, 0]);
      }
      // A ball that came from above lies on the held one by now, the others are gone.
      const { x, y } = ballOf(world, beside);
      expect(Math.hypot(x - CUP.x, y - CUP.y), "distance").toBeGreaterThan(TOUCHING - SLOP);
      expect(fastest, "speed").toBeLessThan(1.5);
    },
  );

  it.each<[string, (world: PlanckWorld, held: BallId) => void]>([
    ["removed", (world, held) => world.removeBall(held)],
    ["released", (world, held) => world.releaseBall(held, -0.85, 0)],
  ])("a ball that rests on the held one falls when that one is %s", (_name, letGo) => {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const held = world.addBall({ x: 1.4, y: 4.6 });
    world.holdBall(held, CUP.x, CUP.y);
    const resting = world.addBall({ x: CUP.x, y: CUP.y - TOUCHING });
    run(world, WATCHED);
    const [, y = NaN, vx, vy] = stateOf(world, resting);
    // It balances on the exact middle and has fallen asleep there.
    expect([vx, vy]).toEqual([0, 0]);
    expect(Math.abs(y - (CUP.y - TOUCHING))).toBeLessThan(0.01);
    letGo(world, held);
    run(world, 60);
    expect(ballOf(world, resting).y).toBeGreaterThan(y + 0.1);
  });

  it("two held balls, let go in the other order: each release moves only its own ball", () => {
    /** Clear of the cup and of the way of the ball that is sent off from it (m). */
    const ABOVE = { x: CUP.x, y: CUP.y - 0.5 };
    /** The way of the second ball, with the first one let go 20 steps later or never. */
    const way = (letFirstGo: boolean): number[][] => {
      const world = new PlanckWorld({ table: TABLE_SPEC });
      const first = world.addBall({ x: 1.4, y: 3 });
      const second = world.addBall({ x: 1.4, y: 3.4 });
      world.holdBall(first, CUP.x, CUP.y);
      run(world, 10);
      world.holdBall(second, ABOVE.x, ABOVE.y);
      run(world, 10);
      world.releaseBall(second, 0.85, 0);
      expect(stateOf(world, second)).toEqual([ABOVE.x, ABOVE.y, 0.85, 0]);
      const rows: number[][] = [];
      for (let i = 0; i < 40; i++) {
        if (i === 20 && letFirstGo) {
          const before = stateOf(world, second);
          world.releaseBall(first, -0.85, 0);
          expect(stateOf(world, second)).toEqual(before);
          expect(stateOf(world, first)).toEqual([CUP.x, CUP.y, -0.85, 0]);
        }
        run(world, 1);
        rows.push(stateOf(world, second));
        if (i < 20 || !letFirstGo) {
          expect(stateOf(world, first), `step ${i}`).toEqual([CUP.x, CUP.y, 0, 0]);
        }
      }
      if (letFirstGo) expect(ballOf(world, first).x).toBeLessThan(CUP.x - 0.1);
      expect(ballOf(world, second).x).toBeGreaterThan(ABOVE.x + 0.2);
      return rows;
    };
    expect(way(true)).toStrictEqual(way(false));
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
