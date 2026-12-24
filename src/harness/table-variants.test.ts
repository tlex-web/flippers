import { describe, expect, it } from "vitest";

import { TABLE_SPEC, TARGET_ELEMENTS, V11_TABLE_SPEC, type ElementSpec } from "../table/spec";
import {
  approvedPlus,
  isBehindBank,
  stateName,
  TARGET_STATES,
  withoutElements,
  withoutNewSolids,
  withTargetsDown,
} from "./table-variants";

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

describe("approvedPlus", () => {
  it("is the approved table when no kind is named", () => {
    expect(approvedPlus([])).toEqual(V11_TABLE_SPEC);
  });

  it("adds every new element of the named kinds, in the shipped order", () => {
    const table = approvedPlus(["orbit", "spinner"]);
    const added = ids(table).filter((id) => !ids(V11_TABLE_SPEC).includes(id));
    expect(added).toEqual([730, 740, 741]);
    expect(ids(table)).toEqual(ids(TABLE_SPEC).filter((id) => ids(table).includes(id)));
  });

  it("throws on a kind of which the table has nothing new", () => {
    expect(() => approvedPlus(["spinner", "drain"])).toThrow(/no new drain/);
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

describe("the states of the drop bank (09-13, D-29)", () => {
  it("are the eight ways three targets can stand or lie, none twice", () => {
    expect(TARGET_STATES).toHaveLength(8);
    expect(new Set(TARGET_STATES.map((down) => down.join())).size).toBe(8);
    for (const down of TARGET_STATES) {
      expect(new Set(down).size, stateName(down)).toBe(down.length);
      for (const id of down) expect([720, 721, 722]).toContain(id);
    }
    expect(TARGET_STATES[0]).toEqual([]);
  });

  it("have names without spaces, for the activity lines", () => {
    expect(TARGET_STATES.map(stateName)).toEqual([
      "up",
      "720-down",
      "721-down",
      "720-721-down",
      "722-down",
      "720-722-down",
      "721-722-down",
      "720-721-722-down",
    ]);
  });

  it("leave out just the fallen targets", () => {
    for (const down of TARGET_STATES) {
      const left = ids(TABLE_SPEC).filter((id) => !down.includes(id));
      expect(ids(withTargetsDown(down)), stateName(down)).toEqual(left);
    }
  });

  it("refuse an element that is no drop target", () => {
    expect(() => withTargetsDown([720, 160])).toThrow(/160 is no drop target/);
    expect(() => withTargetsDown([720], V11_TABLE_SPEC)).toThrow(/720 is no drop target/);
  });
});

describe("isBehindBank", () => {
  it("is true only for a ball center where a standing target would be in its way", () => {
    expect(isBehindBank([])).toBe(false);
    expect(isBehindBank([{ x: 0.1, y: 2.5 }])).toBe(true);
    // Touching the front of a standing target, and beside it.
    expect(isBehindBank([{ x: 0.17, y: 2.5 }])).toBe(false);
    expect(isBehindBank([{ x: 0.15, y: 2.5 }])).toBe(false);
    // Above and below the bank.
    expect(isBehindBank([{ x: 0.1, y: 2.17 }])).toBe(false);
    expect(isBehindBank([{ x: 0.1, y: 2.85 }])).toBe(false);
    // Any ball of the list counts.
    expect(
      isBehindBank([
        { x: 1, y: 2.5 },
        { x: 0.12, y: 2.2 },
      ]),
    ).toBe(true);
  });
});
