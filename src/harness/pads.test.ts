import { describe, expect, it, vi } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import { BALL_RADIUS_M, FIXED_DT, FLIPPER_HALF_WIDTH_M } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { Segment, Vec2 } from "../physics/types";
import { resolve } from "../table/resolve";
import { CHUTE_X, RESERVED_SPACE, TABLE_SPEC } from "../table/spec";
import type { ElementSpec, TableSpec } from "../table/spec";
import { reportActivity } from "./activity";
import { BAT_POSES, distToSegment, gapTable, isAllowedRest, restPoints } from "./table-gaps";
import { trapSweep } from "./trap-sweep";

// 288 short flights, and 150 balls that are followed until they drain.
vi.setConfig({ testTimeout: 60_000 });

/**
 * SPACE FOR PHASE 9 (08-09): the places named in `RESERVED_SPACE` must be empty,
 * and a ball must get there from the bats. Otherwise the drop bank, the saucer,
 * the spinner and the orbit sensors have to move the walls again.
 */

const { dropBank, saucer, leftOrbit, rightOrbit, spinnerY } = RESERVED_SPACE;
const AREAS = { dropBank, leftOrbit, rightOrbit } as const;

interface Area {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/* ------------------------------------------------------------------------- *
 * Empty
 * ------------------------------------------------------------------------- */

const CABINET_ID = 100;
/** How far the cabinet's rounded corner may cut into a pad (meters). */
const MAX_CABINET_DEPTH_M = 0.03;
/** Least distance from the saucer's center to anything solid (meters). */
const SAUCER_CLEARANCE_M = 0.8;
const ROUNDING_M = 1e-9;

/** Distance (meters) from a point inside `area` to each edge. Below 0 beyond that edge. */
function edgeDistances(p: Vec2, { minX, maxX, minY, maxY }: Area): number[] {
  return [p.x - minX, maxX - p.x, p.y - minY, maxY - p.y];
}

/**
 * How deep (meters) a wall reaches into `area`; 0 or less when it only touches an
 * edge or stays outside. The four edge distances are linear along the wall, so
 * their minimum is largest at one end or where two of them are equal.
 */
function wallDepth({ a, b }: Segment, area: Area): number {
  const from = edgeDistances(a, area);
  const to = edgeDistances(b, area);
  const along = from.map((start, i) => ({ start, slope: (to[i] ?? NaN) - start }));
  const candidates = [0, 1];
  for (const [i, p] of along.entries()) {
    for (const q of along.slice(i + 1)) {
      const t = (q.start - p.start) / (p.slope - q.slope);
      if (t > 0 && t < 1) candidates.push(t);
    }
  }
  return Math.max(
    ...candidates.map((t) => Math.min(...along.map(({ start, slope }) => start + t * slope))),
  );
}

/** How deep (meters) a circle reaches into `area`; 0 or less when it does not. */
function circleDepth(center: Vec2, radius: number, area: Area): number {
  const nearest = {
    x: Math.max(area.minX, Math.min(area.maxX, center.x)),
    y: Math.max(area.minY, Math.min(area.maxY, center.y)),
  };
  const outside = Math.hypot(center.x - nearest.x, center.y - nearest.y);
  return outside > 0 ? radius - outside : radius + Math.min(...edgeDistances(center, area));
}

/**
 * Distance (meters) from the saucer's center to the nearest solid, the bats in all
 * three poses included, and the id of that solid.
 */
function nearestToSaucer(table: TableSpec): { id: number; distance: number } {
  const DISC_ID = 799;
  const withDisc: TableSpec = [...table, { id: DISC_ID, kind: "bumper", ...saucer }];
  const rows = BAT_POSES.flatMap((pose) =>
    gapTable(withDisc, { pose, ballRadius: BALL_RADIUS_M }).filter((row) => row.b === DISC_ID),
  );
  const [first, ...rest] = rows;
  if (!first) throw new Error("the table has no solids");
  const row = rest.reduce((best, next) => (next.gap < best.gap ? next : best), first);
  return { id: row.a, distance: row.gap + saucer.radius };
}

/** One entry `pad: element id` for every solid that lies in a pad. */
function intruders(table: TableSpec): string[] {
  const found: string[] = [];
  const solids = resolve(table).filter((el) => !el.sensor && !el.mount);
  for (const [pad, area] of Object.entries(AREAS)) {
    for (const el of solids) {
      const depth = el.circle
        ? circleDepth(el.circle.center, el.circle.radius, area)
        : Math.max(...el.segments.map((s) => wallDepth(s, area)));
      const allowed = el.id === CABINET_ID ? MAX_CABINET_DEPTH_M : ROUNDING_M;
      if (depth > allowed) found.push(`${pad}: ${el.id}`);
    }
  }
  const near = nearestToSaucer(table);
  if (near.distance < saucer.radius) found.push(`saucer: ${near.id}`);
  return found;
}

/** A solid wall through the given points. */
const wall = (id: number, ...path: Vec2[]): ElementSpec => ({ id, kind: "wall", path });

describe("the reserved space is empty", () => {
  it("holds no solid of the table, and nothing solid is within 0.8 m of the saucer", () => {
    const found = intruders(TABLE_SPEC);
    const near = nearestToSaucer(TABLE_SPEC);
    console.info(
      `[pads] nearest solid to the saucer's center: ${near.id} at ${near.distance.toFixed(3)} m`,
    );
    reportActivity(
      "pads/static",
      {
        pads: Object.keys(AREAS).length + 1,
        solids: resolve(TABLE_SPEC).filter((el) => !el.sensor).length,
        intruders: found.length,
      },
      ["pads", "solids"],
    );
    expect(found).toEqual([]);
    expect(near.distance).toBeGreaterThanOrEqual(SAUCER_CLEARANCE_M);
    expect(spinnerY).toBeGreaterThan(rightOrbit.minY);
    expect(spinnerY).toBeLessThan(rightOrbit.maxY);
  });

  it.each([
    ["dropBank", { x: 0.05, y: 2.0 }, { x: 0.05, y: 3.0 }],
    ["saucer", { x: 1.2, y: 4.3 }, { x: 1.7, y: 4.4 }],
    ["leftOrbit", { x: 0.0, y: 1.7 }, { x: 0.7, y: 1.5 }],
    ["rightOrbit", { x: 2.2, y: 1.7 }, { x: 2.9, y: 1.5 }],
  ])("RED control: a wall across %s is found", (pad, a, b) => {
    expect(intruders([...TABLE_SPEC, wall(700, a, b)])).toEqual([`${pad}: 700`]);
  });
});

/* ------------------------------------------------------------------------- *
 * Reached
 * ------------------------------------------------------------------------- */

const BANK_ID = 700;
/** The table with a solid block where the drop bank goes. */
const WITH_BANK: TableSpec = [
  ...TABLE_SPEC,
  wall(
    BANK_ID,
    { x: dropBank.minX, y: dropBank.minY },
    { x: dropBank.maxX, y: dropBank.minY + 0.02 },
    { x: dropBank.maxX, y: dropBank.maxY - 0.02 },
    { x: dropBank.minX, y: dropBank.maxY },
  ),
];

/** Steps both bats droop before the ball is placed. */
const SETTLE_STEPS = 30;
/** Contact points along the bat (meters): 0.02 to 0.49. At 0.5 the bat ends. */
const PLACES = Array.from({ length: 48 }, (_, i) => 0.02 + 0.01 * i);
/** How fast the ball rolls toward the tip when the bat flips (m/s). */
const ROLLS = [0, 1, 2];
/** A flight has left the bat this far above the hinge (meters). */
const AWAY_M = 0.45;
/** Longest flight (steps, 2.5 s). */
const FLIGHT_STEPS = 300;

/** How many flips of one bat reached each pad. */
interface Reach {
  /** Places without room for the ball: it would start inside a wall. Not flipped. */
  noRoom: number;
  flights: number;
  dropBank: number;
  saucer: number;
  leftOrbit: number;
  rightOrbit: number;
  /** Flights that rise past the spinner's height in either lane. Printed only. */
  highInLane: number;
}

const isIn = (p: Vec2, area: Area): boolean => Math.min(...edgeDistances(p, area)) >= 0;

/**
 * Flip bat `id` once from every place and roll, and follow each ball until it hits
 * its first solid or starts to fall. The bank is reached when it is that first
 * solid, the saucer when the ball's center passes over its disc, and an orbit lane
 * when the ball's center enters it.
 *
 * A ball that would start inside a wall is left out: at the root of the bat there is
 * no room beside the end of the funnel wall (08-REVIEW-ROUND1 R1-IN-01).
 *
 * `highInLane` is the stricter count, taken at the height of the spinner. With a
 * 0.12 m ball the right lane gets 4 at its mouth, which is just enough, and 3 at
 * the spinner. A ball that touches a wall first is in neither count.
 */
function reachOf(id: 0 | 1): Reach {
  const reach = {
    noRoom: 0,
    flights: 0,
    dropBank: 0,
    saucer: 0,
    leftOrbit: 0,
    rightOrbit: 0,
    highInLane: 0,
  };
  for (const place of PLACES) {
    for (const roll of ROLLS) {
      const world = new PlanckWorld({ table: WITH_BANK });
      for (let i = 0; i < SETTLE_STEPS; i++) {
        world.setFlipperMotor(0, -1);
        world.setFlipperMotor(1, -1);
        world.step(FIXED_DT);
      }
      const bat = world.getFlippers().find((f) => f.id === id);
      if (!bat) throw new Error(`no flipper ${id}`);
      // `u` runs along the bat to its tip, `n` points up from it.
      const ux = Math.cos(bat.angle);
      const uy = Math.sin(bat.angle);
      const side = ux > 0 ? 1 : -1;
      const off = FLIPPER_HALF_WIDTH_M + BALL_RADIUS_M + 0.002;
      const start: Vec2 = {
        x: bat.pivotX + place * ux + off * side * uy,
        y: bat.pivotY + place * uy - off * side * ux,
      };
      if (world.getBoundarySegments().some((s) => distToSegment(start, s) < BALL_RADIUS_M)) {
        reach.noRoom++;
        continue;
      }
      world.addBall({ ...start, vx: roll * ux, vy: roll * uy });
      const ball = world.getBalls()[0];
      if (!ball) throw new Error("no ball was added");

      let away = false;
      let firstSolid: number | null = null;
      const router = new CollisionRouter(world);
      router.register((e) => {
        const isSolid = ["wall", "chute", "bumper", "slingshot"].includes(e.elementKind);
        if (away && firstSolid === null && isSolid) firstSolid = e.elementId;
      });
      world.drainEvents();

      const over = { saucer: false, leftOrbit: false, rightOrbit: false, highInLane: false };
      world.setFlipperMotor(id, 1);
      for (let i = 0; i < FLIGHT_STEPS && firstSolid === null; i++) {
        world.step(FIXED_DT);
        if (ball.y < bat.pivotY - AWAY_M) away = true;
        router.dispatch();
        if (away && ball.vy > 0) break;
        const { x, y } = saucer.center;
        if (Math.hypot(ball.x - x, ball.y - y) <= saucer.radius) over.saucer = true;
        for (const lane of ["leftOrbit", "rightOrbit"] as const) {
          if (!isIn(ball, AREAS[lane])) continue;
          over[lane] = true;
          if (ball.y <= spinnerY) over.highInLane = true;
        }
      }
      if (away) reach.flights++;
      if (firstSolid === BANK_ID) reach.dropBank++;
      for (const pad of ["saucer", "leftOrbit", "rightOrbit", "highInLane"] as const) {
        if (over[pad]) reach[pad]++;
      }
    }
  }
  return reach;
}

describe("flips reach the reserved space", () => {
  const FLIPS = PLACES.length * ROLLS.length;

  it(`flips from ${FLIPS} starts per bat reach the bank, the saucer and both orbits`, () => {
    expect(FLIPS).toBe(144);
    const left = reachOf(0);
    const right = reachOf(1);
    for (const [name, r] of Object.entries({ left, right })) {
      console.info(
        `[pads] ${BALL_RADIUS_M} m, ${name} bat, of ${FLIPS - r.noRoom} flips: bank ${r.dropBank}, ` +
          `saucer ${r.saucer}, left orbit ${r.leftOrbit}, right orbit ${r.rightOrbit} ` +
          `(${r.highInLane} still untouched at the spinner's height), ` +
          `${r.noRoom} starts without room`,
      );
      // Only the root of the bat may lack room, not the places that count.
      expect(r.noRoom, `${name} bat, starts without room`).toBeLessThanOrEqual(FLIPS / 8);
    }
    /** What must be reached, from which bat, and at least how often. */
    const needed = [
      { key: "bankFromRight", count: right.dropBank, least: 4 },
      { key: "saucerFromLeft", count: left.saucer, least: 15 },
      { key: "saucerFromRight", count: right.saucer, least: 15 },
      { key: "rightOrbitFromLeft", count: left.rightOrbit, least: 4 },
      { key: "leftOrbitFromRight", count: right.leftOrbit, least: 1 },
    ];
    reportActivity(
      "pads/reach",
      {
        flights: left.flights + right.flights,
        ...Object.fromEntries(needed.map(({ key, count }) => [key, count])),
      },
      ["flights", ...needed.map(({ key }) => key)],
    );
    for (const { key, count, least } of needed) {
      expect(count, key).toBeGreaterThanOrEqual(least);
    }
  });
});

describe("a solid bank", () => {
  const DROPS = 150;
  const MAX_STUCK = 6;

  it("leaves no gap a ball can wedge in, holds no ball, and traps none", () => {
    for (const pose of BAT_POSES) {
      const setup = { pose, ballRadius: BALL_RADIUS_M };
      const forbidden = gapTable(WITH_BANK, setup).filter((row) => row.cls === "forbidden");
      expect(forbidden, `forbidden gaps, bats ${pose}`).toEqual([]);
      const held = restPoints(WITH_BANK, setup).filter(
        (p) => (p.a === BANK_ID || p.b === BANK_ID) && !isAllowedRest(p, pose),
      );
      expect(held, `resting spots on the bank, bats ${pose}`).toEqual([]);
    }

    const seed = 1;
    const r = trapSweep({
      table: WITH_BANK,
      ballRadius: BALL_RADIUS_M,
      seed,
      drops: DROPS,
      seconds: 40,
      region: { minX: 0, maxX: CHUTE_X, minY: 0, maxY: 5.4 },
    });
    reportActivity(
      "pads/bank",
      { drops: r.drops, drained: r.drained, stuck: r.stuck.length, plunger: r.onPlunger.length },
      ["drops", "drained"],
      { ballRadius: BALL_RADIUS_M, seed },
    );
    expect(r.drops).toBe(DROPS);
    expect(r.stuck.length, JSON.stringify(r.stuck)).toBeLessThanOrEqual(MAX_STUCK);
  });
});
