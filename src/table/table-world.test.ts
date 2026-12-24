import { describe, expect, it, vi } from "vitest";

import { contactSlop, sweptEscaped } from "../harness/containment";
import { mulberry32 } from "../harness/prng";
import { distToSegment, gapTable, segToSegDist } from "../harness/table-gaps";
import { BALL_RADIUS_M, FIXED_DT, FLIPPER_LENGTH_M } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallState, FlipperState, Segment, Vec2 } from "../physics/types";
import { resolve, type ResolvedElement } from "./resolve";
import {
  BUMPER_RADIUS_M,
  DRAIN_Y,
  HEIGHT_M,
  OPEN_FIELD_REGION,
  ORBIT_Y,
  PLAYFIELD_CENTER_X,
  PLUNGER_REST,
  PLUNGER_ZONE,
  RESERVED_SPACE,
  TABLE_SPEC,
  WIDTH_M,
  mirrorPath,
  mirrorX,
  type ElementKind,
  type MountSpec,
} from "./spec";

// Heavy simulation suite: the 5 s default timeout is too tight under load, so
// this file alone gets 30 s (05-REVIEW IN-07; the fast suites keep the default).
vi.setConfig({ testTimeout: 30_000 });

/**
 * Real-table smoke proof (03-01): the world built from `TABLE_SPEC` has its two
 * spec-mounted flippers, keeps a dropped ball inside the walls, parks a ball on
 * the plunger, and exposes only solid geometry as its containment boundary.
 * Node env, no DOM; reads the world through the engine-agnostic interface.
 */

/** Sandbox drop point (mirrors BALL_SPAWN in src/sandbox/main.ts). */
const DROP_POINT: Vec2 = { x: PLAYFIELD_CENTER_X + 0.05, y: 1.4 };

function mounts(): MountSpec[] {
  const out: MountSpec[] = [];
  for (const el of TABLE_SPEC) if ("pivot" in el) out.push(el);
  return out;
}

function makeTableWorld(): PlanckWorld {
  const world = new PlanckWorld({ table: TABLE_SPEC });
  // Freeze both bats (the controller's resting == motor 0 invariant) before any
  // ball exists, exactly as the sandbox does.
  for (const f of world.getFlippers()) world.setFlipperMotor(f.id, 0);
  return world;
}

describe("TABLE_SPEC world", () => {
  it("mounts exactly two flippers at the spec pivots, right mirrored from left", () => {
    const world = makeTableWorld();
    const flippers = world.getFlippers();
    expect(flippers).toHaveLength(2);
    const specMounts = mounts();
    for (const m of specMounts) {
      const f = flippers.find((x) => x.id === m.id);
      expect(f).toBeDefined();
      expect(f?.pivotX).toBe(m.pivot.x);
      expect(f?.pivotY).toBe(m.pivot.y);
    }
    const left = specMounts.find((m) => !m.mirror);
    const right = specMounts.find((m) => m.mirror);
    expect(left && right).toBeTruthy();
    if (left && right) expect(right.pivot).toEqual(mirrorX(left.pivot));
  });

  it("keeps a ball dropped at the sandbox feed point inside the walls for 6 s", () => {
    const world = makeTableWorld();
    const id = world.addBall(DROP_POINT);
    const walls = world.getBoundarySegments();
    let prev: Vec2 = { x: DROP_POINT.x, y: DROP_POINT.y };
    const steps = Math.round(6 / FIXED_DT);
    for (let i = 0; i < steps; i++) {
      world.step(FIXED_DT);
      const b = world.getBalls().find((x) => x.id === id);
      expect(b).toBeDefined();
      if (!b) return;
      expect(Number.isFinite(b.x) && Number.isFinite(b.y)).toBe(true);
      const next: Vec2 = { x: b.x, y: b.y };
      if (sweptEscaped(prev, next, BALL_RADIUS_M - contactSlop(BALL_RADIUS_M), walls)) {
        throw new Error(
          `ball escaped at step ${i}: (${prev.x},${prev.y}) -> (${next.x},${next.y})`,
        );
      }
      prev = next;
    }
  });

  it("PLUNGER_REST is one ball radius above the chute floor", () => {
    expect(Math.abs(PLUNGER_REST.y + BALL_RADIUS_M - HEIGHT_M)).toBeLessThanOrEqual(1e-12);
  });

  it("parks a ball placed at PLUNGER_REST inside PLUNGER_ZONE", () => {
    const world = makeTableWorld();
    const id = world.addBall(PLUNGER_REST);
    const steps = Math.round(2 / FIXED_DT);
    for (let i = 0; i < steps; i++) world.step(FIXED_DT);
    const b = world.getBalls().find((x) => x.id === id);
    expect(b).toBeDefined();
    if (!b) return;
    expect(b.x).toBeGreaterThanOrEqual(PLUNGER_ZONE.minX);
    expect(b.x).toBeLessThanOrEqual(PLUNGER_ZONE.maxX);
    expect(b.y).toBeGreaterThanOrEqual(PLUNGER_ZONE.minY);
    expect(b.y).toBeLessThanOrEqual(PLUNGER_ZONE.maxY);
  });

  it("two balls in the chute settle one above the other, never side by side", () => {
    const world = makeTableWorld();
    const drop = (x: number, y: number): BallState => {
      const id = world.addBall({ x, y });
      const ball = world.getBalls().find((b) => b.id === id);
      if (!ball) throw new Error(`ball ${id} was not added`);
      return ball; // the world updates it in place
    };
    // The second one is dropped off center, so that it slides off to a side.
    const first = drop(PLUNGER_REST.x, PLUNGER_REST.y);
    const second = drop(PLUNGER_REST.x + 0.01, PLUNGER_REST.y - 3 * BALL_RADIUS_M);
    for (let i = 0; i < Math.round(5 / FIXED_DT); i++) world.step(FIXED_DT);

    for (const b of [first, second]) {
      expect(Math.hypot(b.vx, b.vy), "has settled").toBeLessThan(0.01);
      expect(b.x).toBeGreaterThan(PLUNGER_ZONE.minX);
      expect(b.x).toBeLessThan(PLUNGER_ZONE.maxX);
    }
    const lean = Math.atan2(Math.abs(second.x - first.x), first.y - second.y) * (180 / Math.PI);
    console.info(`[table] two balls in the chute lean ${lean.toFixed(1)} deg from vertical`);
    // The first ball is still the lower one: above 90 degrees it would not be.
    expect(lean).toBeLessThan(30);
  });

  it("excludes the drain sensor from the boundary and keeps every endpoint in bounds", () => {
    const world = makeTableWorld();
    const walls = world.getBoundarySegments();
    expect(walls.length).toBeGreaterThan(0);
    // The drain sensor is the only horizontal line on DRAIN_Y; no solid
    // boundary segment may lie along it.
    expect(TABLE_SPEC.some((el) => el.kind === "drain")).toBe(true);
    for (const s of walls) {
      expect(s.a.y === DRAIN_Y && s.b.y === DRAIN_Y).toBe(false);
    }
    for (const s of walls) {
      for (const p of [s.a, s.b]) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(WIDTH_M);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(HEIGHT_M);
      }
    }
  });

  it("has unique ids and exactly two flipper mounts", () => {
    const ids = TABLE_SPEC.map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(mounts()).toHaveLength(2);
  });
});

/**
 * Default world (03-04, D-05): a `PlanckWorld` built with no options is our
 * original table, not the throwaway proof rig. Proofs that need the rig name
 * `PROOF_BOX_SPEC` explicitly.
 */
describe("default world", () => {
  it("a no-options PlanckWorld is TABLE_SPEC with its two spec-placed flippers", () => {
    const world = new PlanckWorld();
    expect(world.getElements().some((el) => el.kind === "chute")).toBe(true);
    const flippers = world.getFlippers();
    expect(flippers).toHaveLength(2);
    const specMounts = mounts();
    expect(specMounts).toHaveLength(2);
    for (const m of specMounts) {
      const f = flippers.find((x) => x.id === m.id);
      expect(f).toBeDefined();
      expect(f?.pivotX).toBe(m.pivot.x);
      expect(f?.pivotY).toBe(m.pivot.y);
    }
  });
});

/**
 * One-resolve identity proof (SC#4 structural, D-01/D-02): the containment
 * boundary is not a second copy of the table geometry, it is the solid subset
 * of the very element list the colliders were built from and the renderer
 * draws, checked by object reference.
 */
describe("getElements() / getBoundarySegments() identity", () => {
  it("every solid element segment appears by reference in the boundary, and nothing else", () => {
    const world = makeTableWorld();
    const elements = world.getElements();
    const boundary = world.getBoundarySegments();
    let solidCount = 0;
    for (const el of elements) {
      if (el.sensor || el.mount) continue;
      for (const seg of el.segments) {
        expect(boundary.some((b) => b === seg)).toBe(true);
        solidCount++;
      }
    }
    expect(solidCount).toBeGreaterThan(0);
    expect(boundary.length).toBe(solidCount);
  });

  it("returns the identical element array on every call", () => {
    const world = makeTableWorld();
    expect(world.getElements()).toBe(world.getElements());
  });

  it("keeps every sensor segment out of the boundary", () => {
    const world = makeTableWorld();
    const boundary = world.getBoundarySegments();
    const sensors = world.getElements().filter((el) => el.sensor);
    expect(sensors.length).toBeGreaterThan(0);
    for (const el of sensors) {
      for (const seg of el.segments) {
        expect(boundary.some((b) => b === seg)).toBe(false);
      }
    }
  });
});

/**
 * Bumper-cluster tracer (03-02 Task 1, D-06): the three upper bumpers exist as
 * inert solid circles built through the one resolve, and a real solver contact
 * lands on the lower bumper's spec position. Events are read only through
 * `type`, `point` and `normalImpulse`, the fields that survive 03-06.
 */
describe("TABLE_SPEC bumper cluster", () => {
  it("has exactly three bumper circles of 0.22 m, whatever the ball size", () => {
    expect(BUMPER_RADIUS_M).toBeCloseTo(0.22, 12);
    const world = makeTableWorld();
    const bumpers = world.getElements().filter((el) => el.kind === "bumper");
    expect(bumpers.map((el) => el.id).sort((a, b) => a - b)).toEqual([200, 201, 202]);
    for (const el of bumpers) {
      expect(el.circle).not.toBeNull();
      expect(el.circle?.radius).toBe(BUMPER_RADIUS_M);
      expect(el.sensor).toBe(false);
    }
  });

  it("deflects a dropped ball off bumper 202's rim without adding energy", () => {
    const world = makeTableWorld();
    const bumper = world.getElements().find((el) => el.id === 202);
    const c = bumper?.circle;
    expect(c).toBeDefined();
    if (!c) return;
    const drop: Vec2 = { x: c.center.x + 0.05, y: c.center.y - 1.0 };
    const id = world.addBall(drop);
    world.drainEvents();

    let prevSpeed = 0;
    let contactStep = -1;
    let speedBefore = 0;
    const steps = Math.round(2 / FIXED_DT);
    for (let i = 0; i < steps; i++) {
      world.step(FIXED_DT);
      const b = world.getBalls().find((x) => x.id === id);
      if (!b) throw new Error("ball vanished");
      const speed = Math.hypot(b.vx, b.vy);
      const events = world.drainEvents();
      if (contactStep < 0) {
        for (const e of events) {
          if (e.type !== "ball-wall" || e.normalImpulse <= 0) continue;
          const d = Math.hypot(e.point.x - c.center.x, e.point.y - c.center.y);
          // The first contact of the drop is the bumper rim, nothing else.
          expect(Math.abs(d - BUMPER_RADIUS_M)).toBeLessThanOrEqual(0.02);
          contactStep = i;
          speedBefore = prevSpeed;
          break;
        }
        if (contactStep === i) {
          // Inert (D-06): no kick, so the bounce never adds speed.
          expect(speed).toBeLessThanOrEqual(speedBefore * 1.01);
          // It deflected sideways off the rim.
          expect(Math.abs(b.vx)).toBeGreaterThan(0.1);
          return;
        }
      }
      prevSpeed = speed;
    }
    throw new Error("no bumper contact within 2 s");
  });
});

/** World-space point `d` meters from the pivot along a bat. */
function alongBat(f: FlipperState, d: number): Vec2 {
  return { x: f.pivotX + d * Math.cos(f.angle), y: f.pivotY + d * Math.sin(f.angle) };
}

/** World-space outer end of a bat, round tip included. */
function tipOf(f: FlipperState): Vec2 {
  return alongBat(f, f.length);
}

/**
 * The smallest gap (meters) between bat `target` and `segments` while the bat is
 * raised and lowered in a real world. The 40 raise steps include the overshoot of
 * about 2.76 degrees past the raise limit.
 */
function sweepClearance(target: number, segments: readonly Segment[]): number {
  expect(segments.length).toBeGreaterThan(0);
  const world = makeTableWorld();
  let min = Infinity;
  const sample = (): void => {
    const f = world.getFlippers().find((x) => x.id === target);
    if (!f) throw new Error(`no flipper ${target}`);
    // Capsule axis: hinge-circle center to tip-circle center, radius halfWidth.
    const axis: Segment = { a: alongBat(f, f.tipRadius), b: alongBat(f, f.length - f.tipRadius) };
    for (const seg of segments) min = Math.min(min, segToSegDist(axis, seg) - f.halfWidth);
  };
  sample();
  for (const direction of [1, -1] as const) {
    world.setFlipperMotor(target, direction);
    for (let i = 0; i < 40; i++) {
      world.step(FIXED_DT);
      sample();
    }
  }
  return min;
}

/** One element of the resolved table. */
function elementOf(id: number): ResolvedElement {
  const el = resolve(TABLE_SPEC).find((e) => e.id === id);
  if (!el) throw new Error(`no element ${id}`);
  return el;
}

/**
 * The completed original layout (03-02 Task 2, D-03/D-05/D-06): inventory of
 * standard elements, the resting inverted-V, an unobstructed flipper sweep, and
 * seeded drain flow with swept containment. All on `TABLE_SPEC`.
 */
describe("TABLE_SPEC layout", () => {
  it("(a) has the standard element inventory with unique ids; sensors are not boundary", () => {
    const world = makeTableWorld();
    const elements = world.getElements();
    const ofKind = (k: ElementKind) => elements.filter((el) => el.kind === k);
    expect(ofKind("bumper").length).toBeGreaterThanOrEqual(3);
    expect(ofKind("slingshot").length).toBeGreaterThanOrEqual(2);
    for (const el of ofKind("slingshot")) {
      expect(el.sensor).toBe(false);
      expect(el.loop).toBe(true);
    }
    expect(ofKind("rollover").length).toBeGreaterThanOrEqual(3);
    for (const el of ofKind("rollover")) expect(el.sensor).toBe(true);
    expect(ofKind("lane").length).toBeGreaterThanOrEqual(2);
    for (const el of ofKind("lane")) expect(el.sensor).toBe(true);
    expect(ofKind("drain")).toHaveLength(1);
    expect(ofKind("drain")[0]?.sensor).toBe(true);
    expect(ofKind("chute").length).toBeGreaterThanOrEqual(1);
    expect(ofKind("flipper")).toHaveLength(2);

    // Phase 9: the spinner across the right orbit lane, at its reserved height (D-07).
    expect(ofKind("spinner").map((el) => el.id)).toEqual([730]);
    const [spinner] = ofKind("spinner");
    expect(spinner?.sensor).toBe(true);
    expect(spinner?.vertices).toEqual([
      { x: 2.2, y: RESERVED_SPACE.spinnerY },
      { x: 2.95, y: RESERVED_SPACE.spinnerY },
    ]);

    // Phase 9: one line across each orbit lane, both at the same height (D-11).
    expect(ofKind("orbit").map(({ id, sensor, vertices }) => ({ id, sensor, vertices }))).toEqual([
      {
        id: 740,
        sensor: true,
        vertices: [
          { x: 0, y: 1.75 },
          { x: 0.7, y: 1.75 },
        ],
      },
      {
        id: 741,
        sensor: true,
        vertices: [
          { x: 2.2, y: 1.75 },
          { x: 2.95, y: 1.75 },
        ],
      },
    ]);
    for (const lane of [RESERVED_SPACE.leftOrbit, RESERVED_SPACE.rightOrbit]) {
      expect(ORBIT_Y).toBeGreaterThan(lane.minY);
      expect(ORBIT_Y).toBeLessThan(lane.maxY);
    }

    // Phase 9: the saucer on the axis, where the user put it (D-13). It has no body, like the
    // lines. Plain numbers on purpose: this pins the place.
    expect(ofKind("saucer").map(({ id, sensor, circle }) => ({ id, sensor, circle }))).toEqual([
      { id: 750, sensor: true, circle: { center: { x: 1.45, y: 4.6 }, radius: 0.08 } },
    ]);

    // Phase 9: three drop targets on the left wall, solid and open paths, because a second
    // closed wall would break the gap table (D-01).
    expect(
      ofKind("target").map(({ id, sensor, loop, vertices }) => ({ id, sensor, loop, vertices })),
    ).toEqual(
      [2.18, 2.41, 2.64].map((a, i) => ({
        id: 720 + i,
        sensor: false,
        loop: false,
        vertices: [
          { x: 0, y: a },
          { x: 0.07, y: expect.closeTo(a + 0.02, 9) as number },
          { x: 0.07, y: expect.closeTo(a + 0.18, 9) as number },
          { x: 0, y: expect.closeTo(a + 0.2, 9) as number },
        ],
      })),
    );
    // The guide above them is an open wall too.
    const guide = elements.find((el) => el.id === 160);
    expect(guide).toMatchObject({ kind: "wall", sensor: false, loop: false });
    expect(guide?.vertices).toEqual([
      { x: 0, y: 1.8167 },
      { x: 0.07, y: 2.15 },
      { x: 0, y: 2.15 },
    ]);

    const ids = elements.map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);

    const boundary = world.getBoundarySegments();
    for (const el of elements) {
      if (el.sensor) {
        for (const seg of el.segments) expect(boundary.includes(seg)).toBe(false);
      } else if (el.kind === "target") {
        for (const seg of el.segments) expect(boundary.includes(seg)).toBe(true);
      }
    }
  });

  it("derives right-hand twins with mirrorPath, arcs included", () => {
    const arcPath = [
      { x: 0.2, y: 1.0 },
      { center: { x: 0.6, y: 1.0 }, radius: 0.4, a0: Math.PI, a1: 1.5 * Math.PI },
      { x: 1.2, y: 0.6 },
    ];
    const [left, right] = resolve([
      { id: 1, kind: "wall", path: arcPath },
      { id: 2, kind: "wall", path: mirrorPath(arcPath) },
    ]);
    expect(left && right).toBeTruthy();
    if (!left || !right) return;
    expect(right.vertices).toHaveLength(left.vertices.length);
    left.vertices.forEach((v, i) => {
      const m = mirrorX(v);
      expect(right.vertices[i]?.x).toBeCloseTo(m.x, 12);
      expect(right.vertices[i]?.y).toBeCloseTo(m.y, 12);
    });
  });

  it("(b) rests the flippers at construction as a symmetric inverted-V wider than the ball", () => {
    const world = makeTableWorld();
    const flippers = world.getFlippers();
    expect(flippers).toHaveLength(2);
    const tips = flippers.map(tipOf);
    flippers.forEach((f, i) => {
      // y-down: the tip lies BELOW its pivot.
      expect(tips[i]?.y).toBeGreaterThan(f.pivotY);
    });
    const [t0, t1] = tips;
    if (!t0 || !t1) throw new Error("missing tip");
    expect(Math.abs(t0.y - t1.y)).toBeLessThan(1e-6);

    // Between the round tips: a tip circle's center lies one tip radius inside
    // the bat's length. Measuring from the outer ends and then taking off two
    // radii counted the tips twice, 0.456 m instead of 0.585 m on the v1.0
    // table. That would fail a 0.09 m ball on a table that is fine for it.
    const [c0, c1] = flippers.map((f) => alongBat(f, f.length - f.tipRadius));
    if (!c0 || !c1) throw new Error("missing tip circle");
    const tipRadii = flippers.reduce((total, f) => total + f.tipRadius, 0);
    const gap = Math.hypot(c0.x - c1.x, c0.y - c1.y) - tipRadii;
    expect(gap).toBeGreaterThan(2 * BALL_RADIUS_M);
    // The gap table must measure the bats the game really builds.
    const row = gapTable(TABLE_SPEC, { pose: "rest", ballRadius: BALL_RADIUS_M }).find(
      ({ a, b }) => a === 0 && b === 1,
    );
    expect(Math.abs((row?.gap ?? NaN) - gap)).toBeLessThan(1e-9);

    // The pose holds: one simulated second at motor 0 leaves both bats at rest.
    const before = flippers.map((f) => f.angle);
    for (let i = 0; i < 120; i++) world.step(FIXED_DT);
    world.getFlippers().forEach((f, i) => {
      expect(Math.abs(f.angle - (before[i] ?? NaN))).toBeLessThan(1e-3);
    });
  });

  it("(c) sweeps each bat through its full raise and return with nothing in the way", () => {
    const minRange = 0.9 * 2 * FLIPPER_LENGTH_M * Math.sin(Math.PI / 8);
    for (const target of [0, 1]) {
      const world = makeTableWorld();
      let minY = Infinity;
      let maxY = -Infinity;
      const sample = (): void => {
        const f = world.getFlippers().find((x) => x.id === target);
        if (!f) throw new Error(`no flipper ${target}`);
        const y = tipOf(f).y;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      };
      sample();
      world.setFlipperMotor(target, 1);
      for (let i = 0; i < 30; i++) {
        world.step(FIXED_DT);
        sample();
      }
      world.setFlipperMotor(target, -1);
      for (let i = 0; i < 40; i++) {
        world.step(FIXED_DT);
        sample();
      }
      expect(maxY - minY, `bat ${target} tip-y range`).toBeGreaterThanOrEqual(minRange);
    }
  });

  it("(e) sling clearance: every slingshot stays >= 2*BALL_RADIUS_M + 0.05 from each bat over its simulated raise and return (rule (1), WR-03)", () => {
    const minGap = 2 * BALL_RADIUS_M + 0.05;
    // Pre-06.1 slings (HEAD 5a412cf), kept so this case keeps its teeth.
    const oldLeftSling: readonly Vec2[] = [
      { x: 0.86, y: 4.2 },
      { x: 0.86, y: 4.95 },
      { x: 1.16, y: 5.1 },
    ];
    const oldSlingSegments = resolve([
      { id: 300, kind: "slingshot", path: oldLeftSling, loop: true, kickFace: 2 },
      { id: 301, kind: "slingshot", path: mirrorPath(oldLeftSling), loop: true, kickFace: 2 },
    ]).flatMap((el) => el.segments);

    const slingSegments = resolve(TABLE_SPEC)
      .filter((el) => el.kind === "slingshot")
      .flatMap((el) => el.segments);
    for (const target of [0, 1]) {
      const now = sweepClearance(target, slingSegments);
      expect(now, `bat ${target}`).toBeGreaterThanOrEqual(minGap);
      // Teeth: the pre-fix slings break rule (1) over the same sweep.
      const old = sweepClearance(target, oldSlingSegments);
      expect(old, `bat ${target} old slings`).toBeLessThan(minGap);
    }
  });

  it("(g) funnel and trough walls stay >= 0.025 m from each bat over its simulated raise and return (rule (4))", () => {
    const MIN_WALL_GAP = 0.025;
    for (const [target, walls] of [
      [0, [120, 130]],
      [1, [121, 131]],
    ] as const) {
      for (const id of walls) {
        const gap = sweepClearance(target, elementOf(id).segments);
        console.info(`[table] bat ${target} passes wall ${id} at ${gap.toFixed(4)} m`);
        expect(gap, `bat ${target}, wall ${id}`).toBeGreaterThanOrEqual(MIN_WALL_GAP);
      }
    }
    // Teeth: a trough that runs straight from the funnel to below the hinge,
    // without the bend, is hit by the raised bat.
    const { x, y } = mounts().find((m) => !m.mirror)?.pivot ?? { x: NaN, y: NaN };
    const straight = [{ a: { x: x + 0.02, y: y - 0.12 }, b: { x: x - 0.07, y: y + 0.17 } }];
    expect(sweepClearance(0, straight)).toBeLessThan(MIN_WALL_GAP);
  });

  it("(h) the drain sensor reaches from trough wall to trough wall", () => {
    const [drain] = elementOf(600).segments;
    if (!drain) throw new Error("the drain has no segment");
    for (const [end, wallId] of [
      [drain.a, 130],
      [drain.b, 131],
    ] as const) {
      const d = Math.min(...elementOf(wallId).segments.map((s) => distToSegment(end, s)));
      expect(d, `drain end ${end.x.toFixed(4)}, wall ${wallId}`).toBeLessThanOrEqual(0.02);
    }
  });

  it("(f) inlane sensors span the inlane: each one's wall-side end lies within 0.02 m of its funnel wall (06.1-REVIEW WR-01), and its other end 0.02 m before the sling", () => {
    for (const [id, wallId, slingId] of [
      [500, 120, 300],
      [501, 121, 301],
    ] as const) {
      const sensorSegs = elementOf(id).segments;
      const wallSegs = elementOf(wallId).segments;
      expect(sensorSegs).toHaveLength(1);
      expect(wallSegs).toHaveLength(1);
      const sensor = sensorSegs[0] as Segment;
      const wall = wallSegs[0] as Segment;
      const d = Math.min(distToSegment(sensor.a, wall), distToSegment(sensor.b, wall));
      const msg = `lane ${id} wall-side end ${d.toFixed(4)} m from wall ${wallId}`;
      expect(d, msg).toBeLessThanOrEqual(0.02);
      expect(d, msg).toBeGreaterThan(0);
      const toSling = elementOf(slingId).segments.flatMap((s) => [
        distToSegment(sensor.a, s),
        distToSegment(sensor.b, s),
      ]);
      expect(Math.min(...toSling), `lane ${id} to sling ${slingId}`).toBeCloseTo(0.02, 9);
    }
  });

  it("(d) drains seeded open-field drops within 30 s with no trap and no escape", () => {
    const probe = makeTableWorld();
    const walls = probe.getBoundarySegments();
    const circles = probe
      .getElements()
      .flatMap((el) => (el.circle && !el.sensor ? [el.circle] : []));
    const clearance = BALL_RADIUS_M + 0.05;
    const tooClose = (p: Vec2): boolean =>
      walls.some((s) => distToSegment(p, s) < clearance) ||
      // From the center, not the rim: a small ball fits inside a bumper.
      circles.some((c) => Math.hypot(p.x - c.center.x, p.y - c.center.y) < c.radius + clearance);

    // One seeded stream for all eight drops (replay: same seed, same index).
    const SEED = 0x0302;
    const rng = mulberry32(SEED);
    const R = OPEN_FIELD_REGION;
    const maxSteps = Math.round(30 / FIXED_DT);
    for (let k = 0; k < 8; k++) {
      let drop: Vec2 | null = null;
      for (let tries = 0; tries < 1000 && !drop; tries++) {
        const p = {
          x: R.minX + rng() * (R.maxX - R.minX),
          y: R.minY + rng() * (R.maxY - R.minY),
        };
        if (!tooClose(p)) drop = p;
      }
      if (!drop) throw new Error(`seed ${SEED} ball ${k}: no admissible drop point`);
      const where = `seed ${SEED} ball ${k}, drop (${drop.x.toFixed(4)}, ${drop.y.toFixed(4)})`;

      const world = makeTableWorld();
      const id = world.addBall(drop);
      const boundary = world.getBoundarySegments();
      let prev: Vec2 = { x: drop.x, y: drop.y };
      let drained = false;
      for (let i = 0; i < maxSteps; i++) {
        world.step(FIXED_DT);
        const b = world.getBalls().find((x) => x.id === id);
        if (!b) throw new Error(`${where}: ball vanished`);
        const next: Vec2 = { x: b.x, y: b.y };
        if (sweptEscaped(prev, next, BALL_RADIUS_M - contactSlop(BALL_RADIUS_M), boundary)) {
          throw new Error(`${where}: escaped at step ${i}`);
        }
        prev = next;
        if (b.y > DRAIN_Y) {
          drained = true;
          break;
        }
      }
      if (!drained) {
        throw new Error(
          `${where}: still in play after 30 s at (${prev.x.toFixed(3)}, ${prev.y.toFixed(3)})`,
        );
      }
    }
  });
});
