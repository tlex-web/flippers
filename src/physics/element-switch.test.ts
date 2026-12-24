import { describe, expect, it } from "vitest";

import { DROP_BANK_ELEMENTS, TABLE_SPEC, type ElementSpec, type TableSpec } from "../table/spec";
import { FIXED_DT } from "./constants";
import { PlanckWorld } from "./planck-world";
import type { Segment } from "./types";

/**
 * Switching a drop target off and on (plan 09-09 Task 1, TARG-01, D-01). The adapter does it
 * with the collision filter. The control does it with `setSensor()`, the way that looks
 * simpler, and leaves a sleeping ball in the air (09-VALIDATION.md, control 3).
 */

/** The parts of the adapter these tests look into. The game has no way to them. */
interface Inside {
  readonly balls: readonly { readonly body: { isAwake(): boolean } }[];
  readonly targets: ReadonlyMap<number, { readonly fixture: { setSensor(on: boolean): void } }>;
}
const inside = (world: PlanckWorld): Inside => world as unknown as Inside;

const run = (world: PlanckWorld, steps: number): void => {
  for (let i = 0; i < steps; i++) world.step(FIXED_DT);
};

const ballOf = (world: PlanckWorld) => {
  const b = world.getBalls()[0];
  if (!b) throw new Error("the ball vanished");
  return b;
};

/** The shipped table with the drop bank, whether it holds one already or not. */
const BANK_IDS = DROP_BANK_ELEMENTS.map((el) => el.id);
const isMount = (el: ElementSpec): boolean => el.kind === "flipper";
const others = TABLE_SPEC.filter((el) => !BANK_IDS.includes(el.id));
const WITH_BANK: TableSpec = [
  ...others.filter((el) => !isMount(el)),
  ...DROP_BANK_ELEMENTS,
  ...others.filter(isMount),
];

describe("a ball asleep on a target", () => {
  const SHELF_ID = 9001;
  /** A flat V in the open, in which a ball comes to rest. */
  const SHELF: TableSpec = [
    {
      id: SHELF_ID,
      kind: "target",
      path: [
        { x: 1, y: 3 },
        { x: 1.5, y: 3.1 },
        { x: 2, y: 3 },
      ],
    },
  ];
  /** The steps of 09-RESEARCH, "Pattern 2". */
  const WATCHED = 200;

  /** A world whose ball has gone to sleep on the shelf, and the height at which it lies. */
  function asleep(): { world: PlanckWorld; y: number } {
    const world = new PlanckWorld({ table: SHELF });
    world.addBall({ x: 1.5, y: 2.9 });
    for (let i = 0; i < 2400 && inside(world).balls[0]?.body.isAwake(); i++) run(world, 1);
    expect(inside(world).balls[0]?.body.isAwake()).toBe(false);
    return { world, y: ballOf(world).y };
  }

  it("wakes and falls when the target is switched off", () => {
    const { world, y } = asleep();
    run(world, WATCHED);
    expect(ballOf(world).y).toBe(y); // it does lie still
    world.setElementEnabled(SHELF_ID, false);
    run(world, 1);
    expect(inside(world).balls[0]?.body.isAwake()).toBe(true);
    run(world, WATCHED - 1);
    expect(ballOf(world).y).toBeGreaterThan(y + 1);
  });

  it("control: with setSensor(true) instead it stays in the air for 200 steps", () => {
    const { world, y } = asleep();
    const target = inside(world).targets.get(SHELF_ID);
    if (!target) throw new Error("the adapter keeps no fixture of the target");
    target.fixture.setSensor(true);
    run(world, WATCHED);
    expect(ballOf(world).y).toBe(y);
    expect(ballOf(world).vy).toBe(0);
    expect(inside(world).balls[0]?.body.isAwake()).toBe(false);
  });
});

describe("a target that is switched off and on again", () => {
  /** Speed (m/s) of a shot, above anything the bats give a ball (4.5 to 15 m/s). */
  const SPEED = 20;
  /** Middle of the front of target 721. */
  const FRONT = { x: 0.07, y: 2.51 };

  /**
   * Shoot a ball of every size straight at the front of 721, from ten distances within one
   * step of travel. The bank stands alone, without the wall behind it, so a ball that gets
   * past the front flies on to the left. Returns how many did.
   */
  function shoot(prepare: (world: PlanckWorld) => void): { shots: number; through: number } {
    let shots = 0;
    let through = 0;
    for (const ballRadius of [0.12, 0.1, 0.09]) {
      for (let g = 0; g < 10; g++) {
        const world = new PlanckWorld({ table: DROP_BANK_ELEMENTS, ballRadius });
        prepare(world);
        const gap = 0.001 + (g / 9) * SPEED * FIXED_DT;
        world.addBall({ x: FRONT.x + ballRadius + gap, y: FRONT.y, vx: -SPEED });
        let past = false;
        for (let i = 0; i < 12; i++) {
          run(world, 1);
          past ||= ballOf(world).x < FRONT.x;
        }
        shots++;
        if (past) through++;
      }
    }
    return { shots, through };
  }

  it("stops a ball at 20 m/s", () => {
    const offAndOn = (world: PlanckWorld): void => {
      world.setElementEnabled(721, false);
      run(world, 5);
      world.setElementEnabled(721, true);
    };
    expect(shoot(offAndOn)).toEqual({ shots: 30, through: 0 });
  });

  it("lets the same balls through while it is off, so the test above can fail", () => {
    expect(shoot((world) => world.setElementEnabled(721, false))).toEqual({
      shots: 30,
      through: 30,
    });
  });
});

describe("getBoundarySegments() is a live list", () => {
  it("lacks exactly the segments of a target that is off, and has the same objects again", () => {
    const world = new PlanckWorld({ table: WITH_BANK });
    const list = world.getBoundarySegments();
    const before = [...list];
    const sides = (id: number): readonly Segment[] =>
      world.getElements().find((el) => el.id === id)?.segments ?? [];
    expect(sides(721)).toHaveLength(3);

    world.setElementEnabled(721, false);
    expect(world.getBoundarySegments()).toBe(list); // rewritten in place
    const off = before.filter((seg) => !sides(721).includes(seg));
    expect(off).toHaveLength(before.length - 3);
    expect(list).toHaveLength(off.length);
    off.forEach((seg, i) => expect(list[i]).toBe(seg));

    world.setElementEnabled(720, false);
    world.setElementEnabled(721, true);
    world.setElementEnabled(720, true);
    expect(list).toHaveLength(before.length);
    before.forEach((seg, i) => expect(list[i]).toBe(seg)); // same objects, spec order
  });
});

describe("setElementEnabled() with an id that is no target (T-09-12)", () => {
  /** A ball that rolls down the left side, over an inlane, the bat and into the drain. */
  function roll(prepare: (world: PlanckWorld) => void) {
    const world = new PlanckWorld({ table: WITH_BANK });
    prepare(world);
    world.addBall({ x: 0.4, y: 3.2, vx: -0.5 });
    const rows: number[][] = [];
    const named = new Set<number>();
    for (let i = 0; i < 600; i++) {
      run(world, 1);
      for (const e of world.drainEvents()) named.add(e.elementId);
      const b = ballOf(world);
      rows.push([b.x, b.y, b.vx, b.vy, b.angle]);
    }
    return { rows, named, walls: [...world.getBoundarySegments()] };
  }

  const plain = roll(() => {});

  it("the ball of this test touches a wall, a sensor and a bat", () => {
    for (const id of [100, 500, 0]) expect(plain.named).toContain(id);
  });

  it.each([
    ["the cabinet wall", 100],
    ["the guide wall", 160],
    ["an inlane sensor", 500],
    ["the spinner, which has no body", 730],
    ["a flipper mount", 0],
    ["an unknown id", 9999],
    ["no id at all", NaN],
  ])("%s (%d) changes nothing", (_name, id) => {
    for (const on of [false, true]) {
      const touched = roll((world) => world.setElementEnabled(id, on));
      expect(touched.rows).toStrictEqual(plain.rows);
      expect(touched.walls).toStrictEqual(plain.walls);
    }
  });

  it("switching a target to the state it is in changes nothing either", () => {
    const touched = roll((world) => world.setElementEnabled(721, true));
    expect(touched.rows).toStrictEqual(plain.rows);
  });
});
