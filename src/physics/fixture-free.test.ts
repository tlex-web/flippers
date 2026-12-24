import { describe, expect, it } from "vitest";

import { withoutElements } from "../harness/table-variants";
import { TABLE_SPEC, type ElementSpec, type TableSpec } from "../table/spec";
import { FIXED_DT } from "./constants";
import { PlanckWorld } from "./planck-world";

/**
 * Parts without a body (plan 09-05 Task 1, D-07). The spinner, the orbit lines and the
 * saucer are on the table, but the world makes no fixture for them: a ball takes the same
 * way, bit for bit, with and without them, and no contact names them. The control puts an
 * ordinary sensor on the spinner's line, and that one is named.
 */

const STEPS = 300;

interface Run {
  /** x, y, vx, vy, angle of the ball after every step. */
  readonly rows: number[][];
  /** Ids named by contact events. */
  readonly named: Set<number>;
}

/** Let a ball roll down the right orbit lane, over the spinner's line, for 300 steps. */
function roll(table: TableSpec): Run {
  const world = new PlanckWorld({ table });
  for (const f of world.getFlippers()) world.setFlipperMotor(f.id, 0);
  world.addBall({ x: 2.5, y: 1.2, vx: 0.2, vy: 1 });
  const rows: number[][] = [];
  const named = new Set<number>();
  for (let i = 0; i < STEPS; i++) {
    world.step(FIXED_DT);
    for (const e of world.drainEvents()) named.add(e.elementId);
    const b = world.getBalls()[0];
    if (!b) throw new Error("the ball vanished");
    rows.push([b.x, b.y, b.vx, b.vy, b.angle]);
  }
  return { rows, named };
}

/** The shipped table without the spinner, which each case adds a part to. */
const WITHOUT = withoutElements(TABLE_SPEC, [730]);
const plain = roll(WITHOUT);

/** The spinner's line, as an element of any kind. */
const LINE = [
  { x: 2.2, y: 1.6 },
  { x: 2.95, y: 1.6 },
] as const;

/** Right after the walls, where a fixture would shift every later one. */
const withPart = (part: ElementSpec): TableSpec => [
  ...WITHOUT.slice(0, 5),
  part,
  ...WITHOUT.slice(5),
];

describe("parts without a body", () => {
  it("the ball of these runs crosses the line and hits something solid", () => {
    expect(plain.rows[0]?.[1]).toBeLessThan(1.6);
    expect(plain.rows.some(([x, y]) => (y ?? 0) > 1.6 && (x ?? 0) > 2.2)).toBe(true);
    expect(plain.named.size).toBeGreaterThan(0);
  });

  it("the shipped spinner (730) is in getElements(), moves no ball and is in no event", () => {
    const world = new PlanckWorld();
    expect(world.getElements().find((el) => el.id === 730)?.kind).toBe("spinner");
    const run = roll(TABLE_SPEC);
    expect(run.rows).toStrictEqual(plain.rows);
    expect(run.named).not.toContain(730);
  });

  it.each<ElementSpec>([
    { id: 9001, kind: "spinner", path: LINE, sensor: true },
    { id: 9001, kind: "orbit", path: LINE, sensor: true },
    { id: 9001, kind: "saucer", center: { x: 2.55, y: 1.6 }, radius: 0.1, sensor: true },
  ])("a $kind on the way of the ball moves it by nothing and is in no event", (part) => {
    const table = withPart(part);
    expect(new PlanckWorld({ table }).getElements().some((el) => el.id === part.id)).toBe(true);
    const run = roll(table);
    expect(run.rows).toStrictEqual(plain.rows);
    expect(run.named).not.toContain(part.id);
  });

  it("control: an ordinary sensor on the same line is named", () => {
    const run = roll(withPart({ id: 9001, kind: "lane", path: LINE, sensor: true }));
    expect(run.named).toContain(9001);
  });

  it("a target has a body: the ball bounces off it", () => {
    const run = roll(withPart({ id: 9001, kind: "target", path: LINE }));
    expect(run.named).toContain(9001);
    expect(run.rows).not.toStrictEqual(plain.rows);
  });
});
