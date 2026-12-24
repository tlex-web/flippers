import { describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import type { Segment, Vec2 } from "../physics/types";
import { resolve, type ResolvedElement } from "../table/resolve";
import { CHUTE_X, RESERVED_SPACE, TABLE_SPEC } from "../table/spec";
import type { ElementSpec, TableSpec } from "../table/spec";
import { reportActivity } from "./activity";
import { aimedFlip, FLIP_PLACES, FLIP_ROLLS } from "./aimed-flip";
import { BAT_POSES, gapTable, isAllowedRest, isJudgedGap, restPoints } from "./table-gaps";
import { trapSweep } from "./trap-sweep";

// 288 short flights, and 150 balls that are followed until they drain.
vi.setConfig({ testTimeout: 60_000 });

/**
 * SPACE FOR PHASE 9 (08-09): the places named in `RESERVED_SPACE` hold only the parts
 * they were kept for, and a ball gets there from the bats. The drop bank and its guide
 * stand since 09-11; the spinner and the orbit lines are no solids.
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
/**
 * Least distance from the saucer's center to anything solid (meters). It was 0.8 for the
 * place at y 4.35. The saucer now stands lower, at 4.60 (09 D-13), where the tips of the
 * raised bats come to 0.64 m, so the limit is 0.5.
 */
const SAUCER_CLEARANCE_M = 0.5;
const ROUNDING_M = 1e-9;

/** The three targets of the drop bank, and the guide wall above them (09 D-01). */
const TARGET_IDS: readonly number[] = [720, 721, 722];
const GUIDE_ID = 160;
/** The solids that belong in a pad, as `intruders` names them. */
const RESERVED_FOR: readonly string[] = [
  ...TARGET_IDS.map((id) => `dropBank: ${id}`),
  `leftOrbit: ${GUIDE_ID}`,
];
/** How far the guide may reach into the left orbit lane (meters, 09 D-01). */
const MAX_GUIDE_DEPTH_M = 0.02;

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

/** How deep (meters) a solid reaches into `area`; 0 or less when it does not. */
const depthOf = ({ circle, segments }: ResolvedElement, area: Area): number =>
  circle
    ? circleDepth(circle.center, circle.radius, area)
    : Math.max(...segments.map((s) => wallDepth(s, area)));

/** One entry `pad: element id` for every solid that lies in a pad. */
function intruders(table: TableSpec): string[] {
  const found: string[] = [];
  const solids = resolve(table).filter((el) => !el.sensor && !el.mount);
  for (const [pad, area] of Object.entries(AREAS)) {
    for (const el of solids) {
      const allowed = el.id === CABINET_ID ? MAX_CABINET_DEPTH_M : ROUNDING_M;
      if (depthOf(el, area) > allowed) found.push(`${pad}: ${el.id}`);
    }
  }
  const near = nearestToSaucer(table);
  if (near.distance < saucer.radius) found.push(`saucer: ${near.id}`);
  return found;
}

/** A solid wall through the given points. */
const wall = (id: number, ...path: Vec2[]): ElementSpec => ({ id, kind: "wall", path });

describe("the reserved space holds what it was kept for", () => {
  it("holds the bank and a sliver of its guide, and nothing solid is within 0.5 m of the saucer", () => {
    const found = intruders(TABLE_SPEC);
    const near = nearestToSaucer(TABLE_SPEC);
    // The place kept free is the place of the saucer that stands on the table.
    const cup = resolve(TABLE_SPEC).find((el) => el.kind === "saucer");
    expect(cup?.circle?.center).toEqual(saucer.center);
    console.info(
      `[pads] nearest solid to the saucer's center: ${near.id} at ${near.distance.toFixed(3)} m`,
    );
    reportActivity(
      "pads/static",
      {
        pads: Object.keys(AREAS).length + 1,
        solids: resolve(TABLE_SPEC).filter((el) => !el.sensor).length,
        inPads: found.length,
      },
      ["pads", "solids", "inPads"],
    );
    expect(found).toEqual(RESERVED_FOR);
    const guide = resolve(TABLE_SPEC).find((el) => el.id === GUIDE_ID);
    if (!guide) throw new Error(`the table has no guide ${GUIDE_ID}`);
    const depth = depthOf(guide, leftOrbit);
    console.info(`[pads] the guide reaches ${depth.toFixed(4)} m into the left orbit lane`);
    expect(depth).toBeLessThanOrEqual(MAX_GUIDE_DEPTH_M);
    expect(near.distance).toBeGreaterThanOrEqual(SAUCER_CLEARANCE_M);
    expect(spinnerY).toBeGreaterThan(rightOrbit.minY);
    expect(spinnerY).toBeLessThan(rightOrbit.maxY);
  });

  it.each([
    ["dropBank", { x: 0.05, y: 2.0 }, { x: 0.05, y: 3.0 }],
    ["saucer", { x: 1.2, y: 4.55 }, { x: 1.7, y: 4.65 }],
    ["leftOrbit", { x: 0.0, y: 1.7 }, { x: 0.7, y: 1.5 }],
    ["rightOrbit", { x: 2.2, y: 1.7 }, { x: 2.9, y: 1.5 }],
  ])("RED control: a wall across %s is found", (pad, a, b) => {
    const found = intruders([...TABLE_SPEC, wall(700, a, b)]);
    expect(found.filter((entry) => !RESERVED_FOR.includes(entry))).toEqual([`${pad}: 700`]);
  });
});

/* ------------------------------------------------------------------------- *
 * Reached
 * ------------------------------------------------------------------------- */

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
 * its first solid or starts to fall. The bank is reached when one of its targets is
 * that first solid, the saucer when the ball's center passes over its disc, and an orbit lane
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
  for (const place of FLIP_PLACES) {
    for (const roll of FLIP_ROLLS) {
      let firstSolid: number | null = null;
      const over = { saucer: false, leftOrbit: false, rightOrbit: false, highInLane: false };
      const flight = aimedFlip({
        table: TABLE_SPEC,
        bat: id,
        place,
        roll,
        maxSteps: FLIGHT_STEPS,
        onEvent: (e, { away }) => {
          const isSolid = ["wall", "chute", "bumper", "slingshot", "target"].includes(
            e.elementKind,
          );
          if (away && firstSolid === null && isSolid) firstSolid = e.elementId;
        },
        onStep: ({ ball, away }) => {
          if (away && ball.vy > 0) return true;
          const { x, y } = saucer.center;
          if (Math.hypot(ball.x - x, ball.y - y) <= saucer.radius) over.saucer = true;
          for (const lane of ["leftOrbit", "rightOrbit"] as const) {
            if (!isIn(ball, AREAS[lane])) continue;
            over[lane] = true;
            if (ball.y <= spinnerY) over.highInLane = true;
          }
          return firstSolid !== null;
        },
      });
      if (!flight) {
        reach.noRoom++;
        continue;
      }
      if (flight.away) reach.flights++;
      if (firstSolid !== null && TARGET_IDS.includes(firstSolid)) reach.dropBank++;
      for (const pad of ["saucer", "leftOrbit", "rightOrbit", "highInLane"] as const) {
        if (over[pad]) reach[pad]++;
      }
    }
  }
  return reach;
}

describe("flips reach the reserved space", () => {
  const FLIPS = FLIP_PLACES.length * FLIP_ROLLS.length;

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

/** The new solids: every gap and resting spot at one of them is judged by its id. */
const NEW_SOLIDS: readonly number[] = [GUIDE_ID, ...TARGET_IDS];

describe("the standing bank and its guide", () => {
  const DROPS = 150;
  const MAX_STUCK = 6;

  it("leaves no gap a ball can wedge in, holds no ball, and traps none", () => {
    for (const pose of BAT_POSES) {
      const setup = { pose, ballRadius: BALL_RADIUS_M };
      const gaps = gapTable(TABLE_SPEC, setup);
      // Not empty: each new solid is in the gap table.
      for (const id of NEW_SOLIDS) {
        expect(gaps.some((row) => row.a === id || row.b === id)).toBe(true);
      }
      const forbidden = gaps.filter(
        (row) => row.cls === "forbidden" && isJudgedGap(row, BALL_RADIUS_M),
      );
      expect(forbidden, `forbidden gaps, bats ${pose}`).toEqual([]);
      const held = restPoints(TABLE_SPEC, setup).filter(
        (p) => (NEW_SOLIDS.includes(p.a) || NEW_SOLIDS.includes(p.b)) && !isAllowedRest(p, pose),
      );
      expect(held, `resting spots on bank or guide, bats ${pose}`).toEqual([]);
    }

    // A seed of its own: trap-sweep.test.ts plays 1 to 3 over the same region (R1-IN-16).
    const seed = 4;
    const r = trapSweep({
      table: TABLE_SPEC,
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
