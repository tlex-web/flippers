import { describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import type { Segment, Vec2 } from "../physics/types";
import { TABLE_SPEC } from "../table/spec";
import type { TableSpec } from "../table/spec";
import { reportActivity } from "./activity";
import {
  BAT_POSES,
  gapTable,
  isAllowedRest,
  isJudgedGap,
  restPoints,
  segToSegDist,
} from "./table-gaps";
import type { BatPose, GapRow, RestPoint } from "./table-gaps";
import { stateName, TARGET_STATES, withTargetsDown } from "./table-variants";
import { withV1LowerTable, withV1Slings } from "./v1-layout";

/**
 * GAPS AND RESTING SPOTS of the whole table (08-05, BALL-05). No gap may be one
 * a ball can wedge in, and no place may hold a ball, with the bats at rest,
 * raised and overshooting. The same holds with any of the three drop targets down
 * (09-13, D-29): a target that falls can open a gap as well as close one.
 *
 * Teeth: the v1.0 hinge, with a 0.12, 0.10 and 0.09 m ball, must be reported.
 * Every known resting spot of v1.0 is that pocket (07 RS-01 to RS-04), and the
 * wedge rule in spec.ts, which only looks at gaps, had passed it.
 */

/** Gaps wider than this are not printed (meters). */
const PRINT_BELOW_M = 0.75;

const pair = (row: { a: number; b: number }): string => `${row.a}-${row.b}`;

function describeRest(p: RestPoint): string {
  const deg = Math.abs(p.heldByDeg).toFixed(1);
  const how = p.heldByDeg > -0.05 ? `held by ${deg} deg` : `rolls off by only ${deg} deg`;
  return `(${p.x.toFixed(3)}, ${p.y.toFixed(3)}) on ${pair(p)}, ${how}`;
}

interface Judged {
  readonly pose: BatPose;
  readonly gaps: readonly GapRow[];
  readonly forbidden: readonly GapRow[];
  readonly rests: readonly RestPoint[];
  readonly unexpected: readonly RestPoint[];
}

/** Judge `table` in every pose and print what was found. */
function judge(name: string, table: TableSpec, ballRadius: number): Judged[] {
  return BAT_POSES.map((pose) => {
    const gaps = gapTable(table, { pose, ballRadius });
    const rests = restPoints(table, { pose, ballRadius });
    const shown = gaps
      .filter((row) => row.cls !== "joined" && row.gap < PRINT_BELOW_M)
      .map((row) => `${pair(row)}=${row.gap.toFixed(3)} ${row.cls}`);
    const spots = rests.map(
      (p) => `  rest ${describeRest(p)}${isAllowedRest(p, pose) ? " (allowed)" : ""}`,
    );
    console.info(
      [`${name}, ball ${ballRadius}, bats ${pose}`, `  gaps ${shown.join(", ")}`, ...spots].join(
        "\n",
      ),
    );
    return {
      pose,
      gaps,
      forbidden: gaps.filter((row) => row.cls === "forbidden"),
      rests,
      unexpected: rests.filter((p) => !isAllowedRest(p, pose)),
    };
  });
}

const sum = (runs: readonly Judged[], count: (run: Judged) => number): number =>
  runs.reduce((total, run) => total + count(run), 0);

/** Two parallel upright walls, `gap` apart, starting at `x`. */
function twoWalls(gap: number, x = 0): TableSpec {
  const wall = (id: number, wx: number) =>
    ({
      id,
      kind: "wall",
      path: [
        { x: wx, y: 0 },
        { x: wx, y: 1 },
      ],
    }) as const;
  return [wall(1, x), wall(2, x + gap)];
}

describe("the shipped table", () => {
  const states = TARGET_STATES.map((down) => ({ name: stateName(down), down }));

  it.each(states)("$name: no gap a ball can wedge in, and no place where a ball stays", (state) => {
    const runs = judge(`table ${state.name}`, withTargetsDown(state.down), BALL_RADIUS_M);
    reportActivity(
      `table-gaps/table-${state.name}`,
      {
        pairs: sum(runs, (run) => run.gaps.length),
        rests: sum(runs, (run) => run.rests.length),
        forbidden: sum(runs, (run) => run.forbidden.length),
        unexpected: sum(runs, (run) => run.unexpected.length),
      },
      ["pairs"],
    );
    for (const run of runs) {
      const failing = run.forbidden.filter((row) => isJudgedGap(row, BALL_RADIUS_M));
      expect(failing, `forbidden gaps, bats ${run.pose}`).toEqual([]);
      expect(run.unexpected.map(describeRest), `resting spots, bats ${run.pose}`).toEqual([]);
    }
  });

  it("control: a guide that ends 0.02 m lower leaves a forbidden gap above the second target", () => {
    const table = withTargetsDown([720]).map((el) =>
      el.id === 160 && el.kind === "wall" && "path" in el
        ? { ...el, path: el.path.map((p) => ("y" in p ? { ...p, y: p.y + 0.02 } : p)) }
        : el,
    );
    const runs = judge("guide to 2.17", table, 0.1);
    for (const { pose, forbidden } of runs) {
      expect(forbidden.map(pair), `bats ${pose}`).toEqual(["160-721"]);
      expect(forbidden[0]?.gap).toBeCloseTo(0.24, 9);
    }
    reportActivity(
      "table-gaps/low-guide",
      { forbidden: sum(runs, (run) => run.forbidden.length) },
      ["forbidden"],
      { ballRadius: 0.1 },
    );
  });
});

describe("which gaps are judged", () => {
  const row = (a: number, b: number): GapRow => ({ a, b, gap: 0.26, cls: "forbidden" });

  it.each([
    ["two approved elements, a ball that does not ship", row(100, 120), 0.12, true],
    ["two targets, the ball that ships", row(720, 722), 0.1, true],
    ["the guide and a target, a ball that does not ship", row(160, 721), 0.12, false],
    ["an approved element and a target, a ball that does not ship", row(200, 721), 0.09, false],
  ])("%s", (_name, gap, ballRadius, judged) => {
    expect(isJudgedGap(gap, ballRadius)).toBe(judged);
  });
});

describe("the v1.0 lower table", () => {
  /** The left hinge pocket with the bats at rest, and the ids of the forbidden gaps. */
  const CASES: readonly { radius: number; pocket: Vec2; forbidden: readonly string[] }[] = [
    { radius: 0.12, pocket: { x: 0.695, y: 5.296 }, forbidden: ["120-130", "121-131"] },
    { radius: 0.1, pocket: { x: 0.687, y: 5.321 }, forbidden: [] },
    { radius: 0.09, pocket: { x: 0.682, y: 5.334 }, forbidden: [] },
  ];
  /** Only what this fixture freezes is judged: the rest of the table may change. */
  const FROZEN = new Set([0, 1, 120, 121, 130, 131]);
  const isFrozen = (row: { a: number; b: number }): boolean =>
    FROZEN.has(row.a) && FROZEN.has(row.b);

  it.each(CASES)("fails with a $radius m ball", ({ radius, pocket, forbidden }) => {
    const runs = judge("v1.0 hinge", withV1LowerTable(TABLE_SPEC), radius);
    reportActivity(
      `table-gaps/v1-${radius}`,
      {
        rests: sum(runs, (run) => run.unexpected.length),
        forbidden: sum(runs, (run) => run.forbidden.length),
      },
      ["rests"],
      { ballRadius: radius },
    );
    const atRest = runs.find((run) => run.pose === "rest");
    if (!atRest) throw new Error("the bats were never at rest");

    // A small ball also has a second, weaker spot behind the bat, on the trough
    // wall (0-130). It is printed and not required.
    const pockets = atRest.unexpected.filter((p) => p.b === 120 || p.b === 121);
    expect(pockets.map(pair)).toEqual(["0-120", "1-121"]);
    const [left, right] = pockets;
    if (!left || !right) throw new Error("missing pocket");
    expect(Math.hypot(left.x - pocket.x, left.y - pocket.y)).toBeLessThan(0.01);
    expect(Math.hypot(right.x - (2.9 - pocket.x), right.y - pocket.y)).toBeLessThan(0.01);

    expect(atRest.forbidden.filter(isFrozen).map(pair)).toEqual(forbidden);
  });

  it("replaces its elements in place: every id and the order stay", () => {
    const lower = withV1LowerTable(TABLE_SPEC);
    const slings = withV1Slings(TABLE_SPEC);
    const ids = TABLE_SPEC.map((el) => el.id);
    expect(lower.map((el) => el.id)).toEqual(ids);
    expect(slings.map((el) => el.id)).toEqual(ids);
  });

  it("refuses a table that lacks one of its elements", () => {
    const noFunnel = TABLE_SPEC.filter((el) => el.id !== 120);
    expect(() => withV1LowerTable(noFunnel)).toThrow(/no element 120/);
  });
});

describe("segToSegDist", () => {
  it("(06.1-REVIEW IN-01) crossing segments are at distance 0; touching 0; parallel at their gap", () => {
    const seg = (ax: number, ay: number, bx: number, by: number): Segment => ({
      a: { x: ax, y: ay },
      b: { x: bx, y: by },
    });
    // Proper crossing (an X): every endpoint is ~0.7071 from the other segment.
    expect(segToSegDist(seg(0, 0, 1, 1), seg(0, 1, 1, 0))).toBe(0);
    // T: one segment's endpoint lies on the other.
    expect(segToSegDist(seg(0, 0, 1, 0), seg(0.5, 0, 0.5, 1))).toBe(0);
    // Parallel: the gap between them.
    expect(segToSegDist(seg(0, 0, 1, 0), seg(0, 0.3, 1, 0.3))).toBeCloseTo(0.3, 12);
  });
});

describe("gapTable", () => {
  const r = 0.1;
  const classOf = (gap: number, x?: number): string | undefined =>
    gapTable(twoWalls(gap, x), { pose: "rest", ballRadius: r })[0]?.cls;

  // At x = 1.45 the walls' distance carries rounding error, at 0 it does not.
  it.each([0, 1.45])("draws the line at one ball width, walls from x = %d", (x) => {
    expect(classOf(2 * r - 1e-6, x)).toBe("closed");
    expect(classOf(2 * r, x)).toBe("forbidden");
    expect(classOf(2 * r + 0.05 - 1e-6, x)).toBe("forbidden");
    expect(classOf(2 * r + 0.05, x)).toBe("open");
  });

  it("calls walls that touch joined", () => {
    const corner: TableSpec = [
      {
        id: 1,
        kind: "wall",
        path: [
          { x: 0, y: 0 },
          { x: 0, y: 1 },
        ],
      },
      {
        id: 2,
        kind: "wall",
        path: [
          { x: 0, y: 1 },
          { x: 1, y: 1 },
        ],
      },
    ];
    expect(gapTable(corner, { pose: "rest", ballRadius: r })).toEqual([
      { a: 1, b: 2, gap: 0, cls: "joined" },
    ]);
  });

  it("lists small gaps first and equal gaps by id, whatever the element order", () => {
    const post = (id: number, x: number) =>
      ({ id, kind: "bumper", center: { x, y: 0 }, radius: 0.1 }) as const;
    // 0.3 m between neighbors, with rounding error in the positions.
    const table = [post(9, 0.1), post(4, 0.6), post(7, 1.1), post(2, 1.6)];
    const rows = (spec: TableSpec): string[] =>
      gapTable(spec, { pose: "rest", ballRadius: r }).map(pair);
    expect(rows(table)).toEqual(["2-7", "4-7", "4-9", "2-4", "7-9", "2-9"]);
    expect(rows([...table].reverse())).toEqual(rows(table));
  });

  it.each([
    ["no solids", TABLE_SPEC.filter((el) => el.id === 600)],
    ["one solid", TABLE_SPEC.filter((el) => el.id === 100)],
  ])("a table with %s has no pairs, which fails the report", (_name, table) => {
    const pairs = gapTable(table, { pose: "rest", ballRadius: r }).length;
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      expect(() => reportActivity("table-gaps/empty", { pairs }, ["pairs"])).toThrow(
        /"pairs" is 0/,
      );
    } finally {
      log.mockRestore();
    }
  });
});

describe("restPoints", () => {
  /** A V of two walls that meet at (1, 1), each `deg` degrees from level. */
  const vee = (left: number, right: number): TableSpec => {
    const end = (deg: number, side: 1 | -1): Vec2 => ({
      x: 1 + side * Math.cos((deg * Math.PI) / 180),
      y: 1 - Math.sin((deg * Math.PI) / 180),
    });
    const bottom = { x: 1, y: 1 };
    return [
      { id: 1, kind: "wall", path: [end(left, -1), bottom] },
      { id: 2, kind: "wall", path: [bottom, end(right, 1)] },
    ];
  };
  const rests = (table: TableSpec): RestPoint[] =>
    restPoints(table, { pose: "rest", ballRadius: 0.1 });

  it("finds the bottom of a V, held by its flatter side", () => {
    const [spot, ...more] = rests(vee(30, 50));
    expect(more).toEqual([]);
    expect(spot).toMatchObject({ a: 1, b: 2 });
    expect(spot?.heldByDeg).toBeCloseTo(30, 9);
  });

  it("reports a spot a ball leaves by less than 12 degrees, and not one it leaves by more", () => {
    // The right wall slopes down to the right, so the ball rolls off that way.
    expect(rests(vee(40, -11))[0]?.heldByDeg).toBeCloseTo(-11, 9);
    expect(rests(vee(40, -13))).toEqual([]);
  });

  it("finds nothing under a roof", () => {
    expect(rests(vee(-40, -40))).toEqual([]);
  });

  it("skips the hollow inside of a slingshot", () => {
    const path = [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 0 },
    ];
    expect(rests([{ id: 1, kind: "wall", path, loop: true }])).toHaveLength(1);
    expect(rests([{ id: 1, kind: "slingshot", path, loop: true, kickFace: 0 }])).toEqual([]);
  });
});
