import { describe, expect, it } from "vitest";

import * as TUNING from "../game/tuning";
import { BALL_RADIUS_M } from "../physics/constants";
import { TABLE_SPEC, type ElementSpec, type TableSpec } from "../table/spec";
import { reportActivity } from "./activity";
import {
  changedParts,
  decodeApprovedTable,
  encodeApprovedTable,
  tableParts,
} from "./approved-table";
import approvedText from "./recordings/v1.1/approved-table.jsonl?raw";

/**
 * Every element of the table the user approved on 2026-12-24, and every value of
 * `src/game/tuning.ts` on that day, must still be there with the same doubles
 * (08-REVIEW WR-02). This sees a part that no recorded ball meets, which
 * `replay-v11.test.ts` cannot.
 *
 * New elements and new values are allowed. One that is changed or missing fails and is
 * named. The stored file is never written over to make this pass.
 *
 * Not covered: what only a run shows, such as the order of the elements, the material
 * of a wall, or the numbers in `src/physics/constants.ts`. The replays cover those as
 * far as a recorded ball meets them.
 */

const APPROVED = decodeApprovedTable(approvedText);
const otherRadius = BALL_RADIUS_M !== APPROVED.ballRadius;

if (otherRadius) {
  console.log(
    `approved table skipped: the ball radius is ${BALL_RADIUS_M} m, approved at ${APPROVED.ballRadius} m`,
  );
}

describe.skipIf(otherRadius)(
  `the approved table (skipped unless the ball radius is ${APPROVED.ballRadius} m)`,
  () => {
    it("every approved element and rule value is still there, unchanged", () => {
      expect(changedParts(APPROVED.parts, tableParts())).toEqual([]);
      const count = (kind: string): number =>
        [...APPROVED.parts.keys()].filter((name) => name.startsWith(`${kind} `)).length;
      reportActivity("approved-table", { elements: count("element"), values: count("value") }, [
        "elements",
        "values",
      ]);
    });
  },
);

/** The table with one element replaced, or removed when `edit` returns null. */
function withElement(id: number, edit: (el: ElementSpec) => ElementSpec | null): TableSpec {
  expect(TABLE_SPEC.some((el) => el.id === id)).toBe(true);
  return TABLE_SPEC.flatMap((el) => (el.id === id ? (edit(el) ?? []) : el));
}

/** The element moved sideways by `dx` meters. For circles and straight walls. */
function moved(el: ElementSpec, dx: number): ElementSpec {
  if ("path" in el && el.kind === "wall") {
    return {
      ...el,
      path: el.path.map((p) => {
        if ("center" in p) throw new Error("only straight walls");
        return { x: p.x + dx, y: p.y };
      }),
    };
  }
  if (!("center" in el)) throw new Error(`cannot move element ${el.id}`);
  return { ...el, center: { x: el.center.x + dx, y: el.center.y } };
}

describe("the comparison, on today's table", () => {
  const today = tableParts();

  it.each([
    { what: "the upper-left bumper moved by 5 cm", id: 200, dx: 0.05 },
    { what: "the right orbit guide moved by 3 cm", id: 151, dx: 0.03 },
    { what: "a bumper one rounding step away", id: 202, dx: Number.EPSILON },
  ])("names $what", ({ id, dx }) => {
    const found = changedParts(today, tableParts(withElement(id, (el) => moved(el, dx))));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(new RegExp(`^element ${id} changed: `));
  });

  it("names a missing element, a changed score and a missing value", () => {
    expect(changedParts(today, tableParts(withElement(200, () => null)))).toEqual([
      "element 200 is missing",
    ]);
    expect(
      changedParts(today, tableParts(TABLE_SPEC, { ...TUNING, ROLLOVER_BANK_BONUS: 1 })),
    ).toEqual([`value ROLLOVER_BANK_BONUS changed: was ${TUNING.ROLLOVER_BANK_BONUS}, now 1`]);
    const rest = Object.fromEntries(
      Object.entries(TUNING).filter(([name]) => name !== "SLING_POINTS"),
    );
    expect(changedParts(today, tableParts(TABLE_SPEC, rest))).toEqual([
      "value SLING_POINTS is missing",
    ]);
  });

  it("allows a new element and a new value", () => {
    const target: ElementSpec = { id: 99_999, kind: "bumper", center: { x: 1, y: 1 }, radius: 0.1 };
    const more = tableParts([target, ...TABLE_SPEC], { ...TUNING, NOT_A_REAL_VALUE: 1 });
    expect(more.size).toBe(today.size + 2);
    expect(changedParts(today, more)).toEqual([]);
  });

  it("allows a new field only while it is empty", () => {
    const was = new Map([["element 1", { id: 1 }]]);
    expect(changedParts(was, new Map([["element 1", { id: 1, target: null }]]))).toEqual([]);
    expect(changedParts(was, new Map([["element 1", { id: 1, target: 2 }]]))).toEqual([
      "element 1 changed: target is new: 2",
    ]);
  });
});

describe("the stored text", () => {
  const table = { ballRadius: 0.1, parts: new Map<string, unknown>([["value A", [0.1 + 0.2, 3]]]) };

  it("reads back the same doubles", () => {
    expect(decodeApprovedTable(encodeApprovedTable(table))).toEqual(table);
  });

  it.each([-0, NaN, Infinity])("refuses %s, which JSON cannot hold", (value) => {
    const parts = new Map([["value A", value]]);
    expect(() => encodeApprovedTable({ ballRadius: 0.1, parts })).toThrow(/stored exactly/);
  });

  it("refuses an empty text and one that is cut off", () => {
    expect(() => decodeApprovedTable("")).toThrow(/empty/);
    const cut = encodeApprovedTable(table).split("\n")[0] ?? "";
    expect(() => decodeApprovedTable(cut)).toThrow(/0 parts, but the first line says 1/);
  });
});
