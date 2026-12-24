import { describe, expect, it } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import type { Vec2 } from "../physics/types";
import { ARC_CHORD_EPS, MIN_VERTEX_SPACING, resolve } from "./resolve";
import type { ElementSpec, TableSpec } from "./spec";

/**
 * Contract proof of the table resolver (03-01 Task 2). Every case uses a small
 * INLINE fixture spec — never the playfield — so the suite proves the resolver
 * contract, not the layout.
 */

const TOL = 1e-9;

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function arcPoint(c: Vec2, r: number, a: number): Vec2 {
  return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
}

/** A slingshot-sized triangle loop: 3 segments, so a valid kickFace is 0, 1 or 2. */
const TRIANGLE: readonly Vec2[] = [
  { x: 0, y: 0 },
  { x: 0, y: 1 },
  { x: 1, y: 1 },
];

/** Index of the vertex equal (within TOL) to `p`, or -1. */
function indexOfPoint(vs: readonly Vec2[], p: Vec2): number {
  return vs.findIndex((v) => dist(v, p) <= TOL);
}

describe("resolve() — shape", () => {
  it("returns one element per descriptor, ids and order preserved", () => {
    const spec: TableSpec = [
      {
        id: 7,
        kind: "wall",
        path: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ],
      },
      { id: 3, kind: "bumper", center: { x: 1, y: 1 }, radius: 0.3 },
      { id: 9, kind: "flipper", pivot: { x: 0.5, y: 2 }, mirror: false },
    ];
    const out = resolve(spec);
    expect(out.map((e) => e.id)).toEqual([7, 3, 9]);
    expect(out.map((e) => e.kind)).toEqual(["wall", "bumper", "flipper"]);
  });

  it("a looped polyline of n vertices yields n segments closing on the first vertex", () => {
    const [el] = resolve([
      {
        id: 1,
        kind: "wall",
        path: [
          { x: 0, y: 0 },
          { x: 2, y: 0 },
          { x: 2, y: 2 },
          { x: 0, y: 2 },
        ],
        loop: true,
      },
    ]);
    expect(el?.segments).toHaveLength(4);
    const last = el?.segments[3];
    expect(last?.b).toBe(el?.vertices[0]);
    expect(el?.loop).toBe(true);
  });

  it("an open polyline of n vertices yields n-1 segments", () => {
    const [el] = resolve([
      {
        id: 1,
        kind: "wall",
        path: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 1, y: 1 },
        ],
      },
    ]);
    expect(el?.segments).toHaveLength(2);
    expect(el?.loop).toBe(false);
  });

  it("a circle yields circle set and no segments; a sensor flag carries through", () => {
    const [solid, sensor] = resolve([
      { id: 1, kind: "bumper", center: { x: 1, y: 2 }, radius: 0.25 },
      {
        id: 2,
        kind: "drain",
        path: [
          { x: 0, y: 5 },
          { x: 1, y: 5 },
        ],
        sensor: true,
      },
    ]);
    expect(solid?.circle).toEqual({ center: { x: 1, y: 2 }, radius: 0.25 });
    expect(solid?.segments).toHaveLength(0);
    expect(solid?.sensor).toBe(false);
    expect(sensor?.sensor).toBe(true);
  });

  it("a post yields its bar and no segments, and is always a sensor", () => {
    const bar = { center: { x: 1, y: 5 }, halfSpan: 0.2, radius: 0.05, aim: { x: 1, y: 4 } };
    const [post, bumper] = resolve([
      { id: 1, kind: "post", bar, sensor: true },
      { id: 2, kind: "bumper", center: { x: 1, y: 2 }, radius: 0.25 },
    ]);
    expect(post?.bar).toEqual(bar);
    expect(post?.bar).not.toBe(bar);
    expect(post?.circle).toBeNull();
    expect(post?.segments).toHaveLength(0);
    expect(post?.sensor).toBe(true);
    expect(bumper?.bar).toBeNull();
  });

  it("a spinner and an orbit yield their line, a target its open path, a saucer its circle (09-05)", () => {
    const [spinner, orbit, target, saucer] = resolve([
      SPINNER,
      { ...SPINNER, id: 778, kind: "orbit" },
      TARGET,
      SAUCER,
    ]);
    for (const line of [spinner, orbit]) {
      expect(line?.vertices).toEqual(SPINNER.path);
      expect(line?.segments).toHaveLength(1);
      expect(line?.sensor).toBe(true);
    }
    expect(target?.segments).toHaveLength(3);
    expect(target?.loop).toBe(false);
    expect(target?.sensor).toBe(false);
    expect(saucer?.circle).toEqual({ center: SAUCER.center, radius: SAUCER.radius });
    expect(saucer?.sensor).toBe(true);
  });

  it("a mount yields mount set and no segments", () => {
    const [el] = resolve([{ id: 0, kind: "flipper", pivot: { x: 0.7, y: 5.4 }, mirror: true }]);
    expect(el?.mount).toEqual({ pivot: { x: 0.7, y: 5.4 }, mirror: true, restPose: false });
    expect(el?.segments).toHaveLength(0);
    expect(el?.circle).toBeNull();
  });

  it("carries a mount's restPose through", () => {
    const [el] = resolve([
      { id: 0, kind: "flipper", pivot: { x: 0.7, y: 5.4 }, mirror: false, restPose: true },
    ]);
    expect(el?.mount?.restPose).toBe(true);
  });

  it("carries a slingshot's kickFace through; walls, circles and mounts carry null (06.3 D-09)", () => {
    const [sling, wall, bumper, mount] = resolve([
      { id: 1, kind: "slingshot", path: TRIANGLE, loop: true, kickFace: 2 },
      {
        id: 2,
        kind: "wall",
        path: [
          { x: 0, y: 3 },
          { x: 1, y: 3 },
        ],
      },
      { id: 3, kind: "bumper", center: { x: 2, y: 2 }, radius: 0.25 },
      { id: 4, kind: "flipper", pivot: { x: 0.7, y: 5.4 }, mirror: false },
    ]);
    expect(sling?.kickFace).toBe(2);
    expect(wall?.kickFace).toBeNull();
    expect(bumper?.kickFace).toBeNull();
    expect(mount?.kickFace).toBeNull();
  });
});

describe("resolve() — arc tessellation", () => {
  for (const radius of [1.5, 0.15]) {
    it(`tessellates an arc node in place within the chord bounds (r=${radius})`, () => {
      const center = { x: 2, y: 2 };
      const a0 = Math.PI;
      const a1 = 1.5 * Math.PI;
      const [el] = resolve([
        {
          id: 5,
          kind: "wall",
          path: [
            { x: 0, y: 5 },
            { center, radius, a0, a1 },
            { x: 5, y: 0.2 },
          ],
        },
      ]);
      const vs = el?.vertices ?? [];
      const first = indexOfPoint(vs, arcPoint(center, radius, a0));
      const last = indexOfPoint(vs, arcPoint(center, radius, a1));
      expect(first).toBe(1);
      expect(last).toBeGreaterThan(first + 1);
      expect(last).toBe(vs.length - 2);
      for (let i = first; i < last; i++) {
        const p = vs[i] as Vec2;
        const q = vs[i + 1] as Vec2;
        const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
        const sagitta = radius - dist(center, mid);
        expect(sagitta).toBeLessThanOrEqual(ARC_CHORD_EPS + TOL);
        expect(dist(p, q)).toBeLessThanOrEqual(BALL_RADIUS_M + TOL);
      }
    });
  }

  it("merges an arc endpoint that coincides with its neighbouring straight vertex", () => {
    const center = { x: 1, y: 1 };
    const [el] = resolve([
      {
        id: 6,
        kind: "wall",
        path: [
          { x: 0, y: 1 },
          { center, radius: 1, a0: Math.PI, a1: 1.5 * Math.PI },
          { x: 1, y: 0 },
          { x: 3, y: 0 },
        ],
      },
    ]);
    const segs = el?.segments ?? [];
    expect(segs.length).toBeGreaterThan(2);
    for (const s of segs) expect(dist(s.a, s.b)).toBeGreaterThan(TOL);
    const vs = el?.vertices ?? [];
    for (let i = 0; i + 1 < vs.length; i++) {
      expect(dist(vs[i] as Vec2, vs[i + 1] as Vec2)).toBeGreaterThanOrEqual(MIN_VERTEX_SPACING);
    }
  });
});

/*
 * Slingshots the types refuse. Each `@ts-expect-error` is a check of its own:
 * `tsc` fails when the type starts to accept the line below it.
 */

// @ts-expect-error a slingshot needs a kickFace
const SLING_WITHOUT_FACE: ElementSpec = { id: 777, kind: "slingshot", path: TRIANGLE, loop: true };

const SLING_WITH_ARC: ElementSpec = {
  id: 777,
  kind: "slingshot",
  path: [
    { x: 0, y: 0 },
    { x: 0, y: 1 },
    // @ts-expect-error a slingshot path has no arcs
    { center: { x: 0, y: 0 }, radius: 1, a0: 0.5 * Math.PI, a1: 0 },
  ],
  loop: true,
  kickFace: 2,
};

const CIRCLE_SLING: ElementSpec = {
  id: 777,
  kind: "slingshot",
  // @ts-expect-error a slingshot is never a circle
  center: { x: 1, y: 1 },
  radius: 0.2,
};

const POST = {
  id: 777,
  kind: "post",
  bar: { center: { x: 1, y: 5 }, halfSpan: 0.2, radius: 0.05, aim: { x: 1, y: 4 } },
  sensor: true,
} as const satisfies ElementSpec;

const ROUND_POST: ElementSpec = {
  id: 777,
  kind: "post",
  // @ts-expect-error a post is never a circle
  center: { x: 1, y: 5 },
  radius: 0.09,
  sensor: true,
};

// @ts-expect-error a post is never solid
const SOLID_POST: ElementSpec = { ...POST, sensor: false };

/* The kinds of Phase 9 (09-05, T-09-08): one good descriptor each, and what the types refuse. */

const SPINNER = {
  id: 777,
  kind: "spinner",
  path: [
    { x: 2.2, y: 1.6 },
    { x: 2.95, y: 1.6 },
  ],
  sensor: true,
} as const satisfies ElementSpec;

const TARGET = {
  id: 779,
  kind: "target",
  path: [
    { x: 0, y: 2.18 },
    { x: 0.07, y: 2.2 },
    { x: 0.07, y: 2.36 },
    { x: 0, y: 2.38 },
  ],
} as const satisfies ElementSpec;

const SAUCER = {
  id: 780,
  kind: "saucer",
  center: { x: 1.45, y: 4.65 },
  radius: 0.1,
  sensor: true,
} as const satisfies ElementSpec;

// @ts-expect-error a spinner is never solid
const SOLID_SPINNER: ElementSpec = { ...SPINNER, sensor: false };

const THREE_POINT_SPINNER: ElementSpec = {
  ...SPINNER,
  // @ts-expect-error a spinner has two points
  path: [...SPINNER.path, { x: 3.1, y: 1.6 }],
};

// @ts-expect-error a saucer is never solid
const SOLID_SAUCER: ElementSpec = { ...SAUCER, sensor: false };

/** A quarter circle that ends level with the spinner's line. */
const ARC = { center: { x: 2.5, y: 1.2 }, radius: 0.4, a0: 0, a1: 0.5 * Math.PI };

/** What a cast gets past the types: `el` as if it were a good element. */
const cast = (el: object): ElementSpec => el as ElementSpec;

const WALL_WITH_FACE: ElementSpec = {
  id: 777,
  kind: "wall",
  path: [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
  ],
  // @ts-expect-error only a slingshot has a kickFace
  kickFace: 0,
};

describe("resolve() — rejection (throws naming the element id)", () => {
  const cases: [string, TableSpec][] = [
    [
      "a NaN vertex",
      [
        {
          id: 777,
          kind: "wall",
          path: [
            { x: 0, y: 0 },
            { x: NaN, y: 1 },
          ],
        },
      ],
    ],
    [
      "an Infinity vertex",
      [
        {
          id: 777,
          kind: "wall",
          path: [
            { x: 0, y: 0 },
            { x: 1, y: Infinity },
          ],
        },
      ],
    ],
    ["radius 0", [{ id: 777, kind: "bumper", center: { x: 1, y: 1 }, radius: 0 }]],
    ["a negative radius", [{ id: 777, kind: "bumper", center: { x: 1, y: 1 }, radius: -0.2 }]],
    [
      "a duplicate id",
      [
        {
          id: 777,
          kind: "wall",
          path: [
            { x: 0, y: 0 },
            { x: 1, y: 0 },
          ],
        },
        { id: 777, kind: "bumper", center: { x: 1, y: 1 }, radius: 0.2 },
      ],
    ],
    [
      "a self-intersecting (bow-tie) loop",
      [
        {
          id: 777,
          kind: "wall",
          path: [
            { x: 0, y: 0 },
            { x: 1, y: 1 },
            { x: 1, y: 0 },
            { x: 0, y: 1 },
          ],
          loop: true,
        },
      ],
    ],
    [
      "consecutive vertices closer than MIN_VERTEX_SPACING",
      [
        {
          id: 777,
          kind: "wall",
          path: [
            { x: 0, y: 0 },
            { x: 0.005, y: 0 },
            { x: 1, y: 0 },
          ],
        },
      ],
    ],
    ["a one-vertex polyline", [{ id: 777, kind: "wall", path: [{ x: 0, y: 0 }] }]],
    ["a slingshot without kickFace", [SLING_WITHOUT_FACE]],
    ["an arc in a slingshot path", [SLING_WITH_ARC]],
    [
      "an out-of-range kickFace (3 on a triangle)",
      [{ id: 777, kind: "slingshot", path: TRIANGLE, loop: true, kickFace: 3 }],
    ],
    [
      "a negative kickFace",
      [{ id: 777, kind: "slingshot", path: TRIANGLE, loop: true, kickFace: -1 }],
    ],
    [
      "a non-integer kickFace (1.5)",
      [{ id: 777, kind: "slingshot", path: TRIANGLE, loop: true, kickFace: 1.5 }],
    ],
    ["a kickFace on a wall", [WALL_WITH_FACE]],
    ["a circle slingshot (no kickFace possible)", [CIRCLE_SLING]],
    ["a round post", [ROUND_POST]],
    ["a solid bar", [SOLID_POST]],
    ["a bar without length", [{ ...POST, bar: { ...POST.bar, halfSpan: 0 } }]],
    ["a bar without thickness", [{ ...POST, bar: { ...POST.bar, radius: NaN } }]],
    ["a solid spinner", [SOLID_SPINNER]],
    ["a spinner of three points", [THREE_POINT_SPINNER]],
    ["a spinner of one point", [cast({ ...SPINNER, path: [SPINNER.path[0]] })]],
    [
      "a spinner that is not level",
      [{ ...SPINNER, path: [SPINNER.path[0], { x: 2.95, y: 1.61 }] }],
    ],
    ["a spinner with an arc", [cast({ ...SPINNER, path: [SPINNER.path[0], ARC] })]],
    ["a looped spinner", [cast({ ...SPINNER, loop: true })]],
    ["a round spinner", [cast({ ...SAUCER, id: 777, kind: "spinner" })]],
    ["a spinner without a shape", [cast({ id: 777, kind: "spinner" })]],
    ["a solid orbit", [cast({ ...SPINNER, kind: "orbit", sensor: false })]],
    [
      "an orbit that is not level",
      [{ ...SPINNER, kind: "orbit", path: [SPINNER.path[0], { x: 2.95, y: 1.61 }] }],
    ],
    ["a round orbit", [cast({ ...SAUCER, id: 777, kind: "orbit" })]],
    ["a looped target", [cast({ ...TARGET, id: 777, loop: true })]],
    ["a target that is a sensor", [cast({ ...TARGET, id: 777, sensor: true })]],
    ["a target with an arc", [cast({ ...TARGET, id: 777, path: [{ x: 0, y: 0 }, ARC] })]],
    ["a round target", [cast({ ...SAUCER, id: 777, kind: "target" })]],
    ["a solid saucer", [{ ...SOLID_SAUCER, id: 777 }]],
    ["a saucer without the sensor flag", [cast({ ...SAUCER, id: 777, sensor: undefined })]],
    ["a saucer that is a path", [cast({ ...SPINNER, kind: "saucer" })]],
    ["a saucer without a size", [{ ...SAUCER, id: 777, radius: 0 }]],
    ["a post that aims down", [{ ...POST, bar: { ...POST.bar, aim: { x: 1, y: 5 } } }]],
  ];
  for (const [name, spec] of cases) {
    it(`throws on ${name}`, () => {
      expect(() => resolve(spec)).toThrow(/777/);
    });
  }

  it("says why a slingshot path takes no arc: it would move the kick face index", () => {
    expect(() => resolve([SLING_WITH_ARC])).toThrow(/777 \(slingshot\).*arc.*kick face index/);
  });
});

describe("resolve() — the kinds of Phase 9 say what is wrong (09-05)", () => {
  it.each([
    ["solid", { ...SPINNER, sensor: false }, /must be a sensor/],
    ["three points", { ...SPINNER, path: [...SPINNER.path, { x: 3.1, y: 1.6 }] }, /two points/],
    ["an arc", { ...SPINNER, path: [SPINNER.path[0], ARC] }, /two points/],
    ["not level", { ...SPINNER, path: [SPINNER.path[0], { x: 2.95, y: 1.61 }] }, /level/],
    ["a looped target", { ...TARGET, loop: true }, /open path/],
    ["a target sensor", { ...TARGET, sensor: true }, /must be solid/],
    ["a solid saucer", { ...SAUCER, sensor: false }, /must be a sensor/],
    ["a saucer path", { ...SPINNER, kind: "saucer" }, /must be a circle/],
    ["a spinner without a shape", { id: 777, kind: "spinner" }, /mount/],
  ])("%s", (_name, el, reason) => {
    expect(() => resolve([cast(el)])).toThrow(reason);
  });
});

describe("resolve() — purity", () => {
  it("is deterministic and never mutates its input", () => {
    const spec: TableSpec = [
      {
        id: 1,
        kind: "wall",
        path: [
          { x: 0, y: 4 },
          { center: { x: 1, y: 1 }, radius: 1, a0: Math.PI, a1: 1.5 * Math.PI },
          { x: 3, y: 0 },
        ],
      },
      { id: 2, kind: "bumper", center: { x: 1.5, y: 2 }, radius: 0.3 },
      { id: 3, kind: "flipper", pivot: { x: 0.5, y: 3.5 }, mirror: false },
    ];
    const before = structuredClone(spec);
    const a = resolve(spec);
    const b = resolve(spec);
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
    expect(spec).toEqual(before);
  });
});
