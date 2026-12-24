import { describe, expect, it } from "vitest";

import { TABLE_SPEC, TARGET_ELEMENTS, V11_TABLE_SPEC, type ElementSpec } from "../table/spec";
import { withoutElements, withoutNewSolids } from "./table-variants";

/** The table variants of the replays, and how the shipped table is put together (09 D-27). */

const ids = (table: readonly ElementSpec[]): number[] => table.map((el) => el.id);

/** Two parts that are on no table: a solid one and a sensor. */
const NEW_SOLID: ElementSpec = { id: 90_001, kind: "bumper", center: { x: 1, y: 3 }, radius: 0.1 };
const NEW_SENSOR: ElementSpec = {
  id: 90_002,
  kind: "lane",
  path: [
    { x: 1, y: 3 },
    { x: 2, y: 3 },
  ],
  sensor: true,
};

describe("the shipped table", () => {
  it("holds the approved elements themselves, in their order", () => {
    const old = withoutElements(TABLE_SPEC, ids(TARGET_ELEMENTS));
    expect(old).toHaveLength(V11_TABLE_SPEC.length);
    old.forEach((el, i) => expect(el, `element ${el.id}`).toBe(V11_TABLE_SPEC[i]));
  });

  it("has the new parts right before the two flipper mounts", () => {
    expect(ids(TABLE_SPEC).slice(-2 - TARGET_ELEMENTS.length)).toEqual([
      ...ids(TARGET_ELEMENTS),
      0,
      1,
    ]);
  });
});

describe("withoutElements", () => {
  it("leaves out just the named elements and keeps the order", () => {
    const table = withoutElements(V11_TABLE_SPEC, [200, 610]);
    expect(ids(table)).toEqual(ids(V11_TABLE_SPEC).filter((id) => id !== 200 && id !== 610));
    expect(table).toHaveLength(V11_TABLE_SPEC.length - 2);
  });

  it("throws on an id that is not on the table", () => {
    expect(() => withoutElements(V11_TABLE_SPEC, [200, 90_001])).toThrow(/no element 90001/);
  });
});

describe("withoutNewSolids", () => {
  it("leaves out a new solid, and keeps a new sensor and everything approved", () => {
    const table = [NEW_SOLID, ...V11_TABLE_SPEC, NEW_SENSOR];
    expect(withoutNewSolids(table)).toEqual([...V11_TABLE_SPEC, NEW_SENSOR]);
  });

  it("counts a new part with `sensor: false` as solid", () => {
    expect(withoutNewSolids([...V11_TABLE_SPEC, { ...NEW_SENSOR, sensor: false }])).toEqual(
      V11_TABLE_SPEC,
    );
  });

  it("takes the shipped table by default", () => {
    expect(withoutNewSolids()).toEqual(withoutNewSolids(TABLE_SPEC));
  });
});
