/**
 * Every gap and every resting spot of a table (08-05, BALL-05).
 *
 * The wedge rule in `src/table/spec.ts` only looks at gaps, and accepts any two
 * solids nearer than one ball. The v1.0 hinge passed it, although a ball could
 * lie on top of that closed gap for good. So there are two questions here:
 * `gapTable` asks how far apart two solids are, and `restPoints` asks where a
 * ball could come to rest on two of them.
 *
 * Pure geometry on `resolve(table)`, the source of the colliders too. Each solid
 * becomes capsules: a wall segment has radius 0, a bumper has length 0, and a
 * bat runs between its two end circles. The ball radius is an argument, so one
 * run can judge a table at several sizes.
 *
 * Not found: a ball on a single level wall, away from both of its ends. It has
 * one support, not two. The only level wall of this table is its floor.
 */

import {
  FLIPPER_LENGTH_M,
  FLIPPER_LOWER_ANGLE,
  FLIPPER_TIP_RADIUS_M,
  FLIPPER_UPPER_ANGLE,
} from "../physics/constants";
import { DEFAULT_BALL_RADIUS_M } from "../physics/ball-radius";
import type { Segment, Vec2 } from "../physics/types";
import { resolve } from "../table/resolve";
import { DRAIN_Y, TARGET_ELEMENTS } from "../table/spec";
import type { TableSpec } from "../table/spec";

/** Both bats drooping, both raised, or both at the top of their overshoot. */
export type BatPose = "rest" | "raised" | "overshoot";

/** Every pose the table is judged in. */
export const BAT_POSES: readonly BatPose[] = ["rest", "raised", "overshoot"];

const DEG = Math.PI / 180;

/** How far a bat swings past its raise limit (degrees); 2.76 was measured. */
const OVERSHOOT_DEG = 2.8;

/** The left bat's angle in each pose (radians, y-down). The right bat mirrors it. */
const BAT_ANGLE: Readonly<Record<BatPose, number>> = {
  rest: FLIPPER_UPPER_ANGLE,
  raised: FLIPPER_LOWER_ANGLE,
  overshoot: FLIPPER_LOWER_ANGLE - OVERSHOOT_DEG * DEG,
};

/**
 * How steeply (degrees) a ball must roll off a spot for it not to count as a
 * resting spot. Friction alone holds a ball up to about 4 degrees, but a pocket
 * a ball should leave by 6 degrees still held up to 4 of 150 dropped balls.
 */
export const ROLL_OFF_MARGIN_DEG = 12;

/** A ball passes a gap this much wider than itself (meters): clearance rule (1). */
const PASS_MARGIN_M = 0.05;

/** Solids nearer than this touch (meters). */
const JOINED_M = 1e-6;

/** Rounding error allowed when a gap is compared with a limit (meters). */
const ROUNDING_M = 1e-9;

/** How a table is judged: where its bats are and how big its ball is. */
export interface GapSetup {
  readonly pose: BatPose;
  /** Ball radius (meters). */
  readonly ballRadius: number;
}

/** The part of an element that a ball can touch: all points within `rho` of `axis`. */
interface Capsule {
  readonly id: number;
  readonly axis: Segment;
  readonly rho: number;
}

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The point of segment `s` nearest to `p`. */
function nearestOn(p: Vec2, s: Segment): Vec2 {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const len2 = dx * dx + dy * dy;
  const t =
    len2 > 0 ? Math.max(0, Math.min(1, ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / len2)) : 0;
  return { x: s.a.x + t * dx, y: s.a.y + t * dy };
}

/** Distance from point `p` to segment `s`. */
export function distToSegment(p: Vec2, s: Segment): number {
  return dist(p, nearestOn(p, s));
}

/** 2D cross product (q - p) x (r - p): its sign says which side of line pq r is on. */
function cross(p: Vec2, q: Vec2, r: Vec2): number {
  return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
}

/**
 * Distance between segments a and b, exact for every pair (06.1-REVIEW IN-01):
 * 0 when they properly cross (each segment's endpoints lie strictly on opposite
 * sides of the other's line), else the min of the four endpoint-to-segment
 * distances. Touching and collinear-overlap pairs get 0 from the endpoints.
 */
export function segToSegDist(a: Segment, b: Segment): number {
  const crosses =
    cross(a.a, a.b, b.a) * cross(a.a, a.b, b.b) < 0 &&
    cross(b.a, b.b, a.a) * cross(b.a, b.b, a.b) < 0;
  if (crosses) return 0;
  return Math.min(
    distToSegment(a.a, b),
    distToSegment(a.b, b),
    distToSegment(b.a, a),
    distToSegment(b.b, a),
  );
}

/** Every solid of the table as capsules, in element order. Sensors are left out. */
function capsules(table: TableSpec, pose: BatPose): Capsule[] {
  const out: Capsule[] = [];
  for (const el of resolve(table)) {
    if (el.sensor) continue;
    if (el.mount) {
      const { pivot, mirror } = el.mount;
      const angle = mirror ? Math.PI - BAT_ANGLE[pose] : BAT_ANGLE[pose];
      const along = (d: number): Vec2 => ({
        x: pivot.x + d * Math.cos(angle),
        y: pivot.y + d * Math.sin(angle),
      });
      const axis = {
        a: along(FLIPPER_TIP_RADIUS_M),
        b: along(FLIPPER_LENGTH_M - FLIPPER_TIP_RADIUS_M),
      };
      out.push({ id: el.id, axis, rho: FLIPPER_TIP_RADIUS_M });
    } else if (el.circle) {
      const { center, radius } = el.circle;
      out.push({ id: el.id, axis: { a: center, b: center }, rho: radius });
    } else {
      for (const axis of el.segments) out.push({ id: el.id, axis, rho: 0 });
    }
  }
  return out;
}

/** Every unordered pair of capsules. */
function* pairsOf(all: readonly Capsule[]): Generator<readonly [Capsule, Capsule]> {
  for (const [i, a] of all.entries()) {
    for (const b of all.slice(i + 1)) yield [a, b];
  }
}

/* ------------------------------------------------------------------------- *
 * Gaps
 * ------------------------------------------------------------------------- */

/**
 * `joined`: the solids touch. `closed`: no ball fits. `open`: a ball passes.
 * `forbidden`: from exactly one ball width up to 0.05 m more, where a ball can
 * get in and stick.
 */
export type GapClass = "joined" | "closed" | "forbidden" | "open";

/** The smallest gap between two elements; `a` is the lower id. */
export interface GapRow {
  readonly a: number;
  readonly b: number;
  /** Meters between the two surfaces. Below 0 when they overlap. */
  readonly gap: number;
  readonly cls: GapClass;
}

function classify(gap: number, ballRadius: number): GapClass {
  if (gap <= JOINED_M) return "joined";
  if (gap < 2 * ballRadius - ROUNDING_M) return "closed";
  if (gap < 2 * ballRadius + PASS_MARGIN_M - ROUNDING_M) return "forbidden";
  return "open";
}

/**
 * One row per pair of different solid elements, smallest gap first. Gaps that
 * are equal apart from rounding, such as a gap and its mirror, go by id.
 */
export function gapTable(table: TableSpec, { pose, ballRadius }: GapSetup): GapRow[] {
  const smallest = new Map<string, { a: number; b: number; gap: number }>();
  for (const [p, q] of pairsOf(capsules(table, pose))) {
    if (p.id === q.id) continue;
    const a = Math.min(p.id, q.id);
    const b = Math.max(p.id, q.id);
    const gap = segToSegDist(p.axis, q.axis) - p.rho - q.rho;
    const known = smallest.get(`${a}-${b}`);
    if (!known || gap < known.gap) smallest.set(`${a}-${b}`, { a, b, gap });
  }
  const size = (row: { gap: number }): number => Math.round(row.gap / ROUNDING_M);
  return [...smallest.values()]
    .sort((p, q) => size(p) - size(q) || p.a - q.a || p.b - q.b)
    .map((row) => ({ ...row, cls: classify(row.gap, ballRadius) }));
}

const NEW_IDS: ReadonlySet<number> = new Set(TARGET_ELEMENTS.map((el) => el.id));

/**
 * Whether a forbidden gap fails the table with this ball. Between approved elements it does
 * at every size. A gap at a part of Phase 9 counts only for the ball that ships, because
 * the bank is not moved for a ball nobody plays (09-11).
 *
 * Measured with all targets up: none at 0.10 and 0.09 m. At 0.12 m two, 0.260 m each, which
 * is 0.03 m less than that ball needs: guide 160 to target 721, and 720 to 722. A standing
 * target fills each of them.
 */
export function isJudgedGap(row: GapRow, ballRadius: number): boolean {
  return ballRadius === DEFAULT_BALL_RADIUS_M || !(NEW_IDS.has(row.a) || NEW_IDS.has(row.b));
}

/* ------------------------------------------------------------------------- *
 * Resting spots
 * ------------------------------------------------------------------------- */

/** A place where a ball could come to rest on elements `a` and `b` (`a` <= `b`). */
export interface RestPoint {
  /** Ball center (meters). */
  readonly x: number;
  readonly y: number;
  readonly a: number;
  readonly b: number;
  /**
   * How far (degrees) "straight up" lies between the two support directions.
   * Below 0 the ball rolls off, by that slope.
   */
  readonly heldByDeg: number;
}

/** Where the center of a ball touching a capsule can be: circles and straight lines. */
type Outline =
  | { readonly center: Vec2; readonly radius: number; readonly line?: never }
  | { readonly line: Segment };

function outlines({ axis, rho }: Capsule, ballRadius: number): Outline[] {
  const radius = rho + ballRadius;
  const { a, b } = axis;
  const len = dist(a, b);
  if (len === 0) return [{ center: a, radius }];
  const nx = (-(b.y - a.y) / len) * radius;
  const ny = ((b.x - a.x) / len) * radius;
  const beside = (sign: 1 | -1): Segment => ({
    a: { x: a.x + sign * nx, y: a.y + sign * ny },
    b: { x: b.x + sign * nx, y: b.y + sign * ny },
  });
  return [{ center: a, radius }, { center: b, radius }, { line: beside(1) }, { line: beside(-1) }];
}

/** Is `t` on a segment that runs from 0 to 1, ends included? */
function onUnit(t: number): boolean {
  return t >= -1e-9 && t <= 1 + 1e-9;
}

/** The point at `t` along `s`. */
function at(s: Segment, t: number): Vec2 {
  return { x: s.a.x + t * (s.b.x - s.a.x), y: s.a.y + t * (s.b.y - s.a.y) };
}

function lineMeetsLine(p: Segment, q: Segment): Vec2[] {
  const px = p.b.x - p.a.x;
  const py = p.b.y - p.a.y;
  const qx = q.b.x - q.a.x;
  const qy = q.b.y - q.a.y;
  const den = px * qy - py * qx;
  if (Math.abs(den) < 1e-12) return []; // parallel
  const dx = q.a.x - p.a.x;
  const dy = q.a.y - p.a.y;
  const t = (dx * qy - dy * qx) / den;
  const u = (dx * py - dy * px) / den;
  return onUnit(t) && onUnit(u) ? [at(p, t)] : [];
}

function lineMeetsCircle(s: Segment, center: Vec2, radius: number): Vec2[] {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const fx = s.a.x - center.x;
  const fy = s.a.y - center.y;
  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;
  const root = b * b - 4 * a * c;
  if (root < 0) return [];
  return [-1, 1]
    .map((sign) => (-b + sign * Math.sqrt(root)) / (2 * a))
    .filter(onUnit)
    .map((t) => at(s, t));
}

function circleMeetsCircle(p: Vec2, rp: number, q: Vec2, rq: number): Vec2[] {
  const d = dist(p, q);
  if (d < 1e-9 || d > rp + rq || d < Math.abs(rp - rq)) return [];
  const along = (rp * rp - rq * rq + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, rp * rp - along * along));
  const ux = (q.x - p.x) / d;
  const uy = (q.y - p.y) / d;
  return [1, -1].map((sign) => ({
    x: p.x + along * ux + sign * off * uy,
    y: p.y + along * uy - sign * off * ux,
  }));
}

function intersections(p: Outline, q: Outline): Vec2[] {
  if (p.line) {
    return q.line ? lineMeetsLine(p.line, q.line) : lineMeetsCircle(p.line, q.center, q.radius);
  }
  if (q.line) return lineMeetsCircle(q.line, p.center, p.radius);
  return circleMeetsCircle(p.center, p.radius, q.center, q.radius);
}

function isInside(p: Vec2, loop: readonly Vec2[]): boolean {
  let inside = false;
  let prev = loop[loop.length - 1];
  for (const v of loop) {
    if (
      prev &&
      v.y > p.y !== prev.y > p.y &&
      p.x < ((prev.x - v.x) * (p.y - v.y)) / (prev.y - v.y) + v.x
    ) {
      inside = !inside;
    }
    prev = v;
  }
  return inside;
}

/**
 * Tells whether a point is where a ball can be: inside the cabinet, which is the
 * closed wall of the table, and not inside a slingshot, which is hollow. A table
 * without a closed wall has no outside.
 */
export function playArea(table: TableSpec): (p: Vec2) => boolean {
  const loops = resolve(table).filter((el) => el.loop && !el.sensor);
  const slings = loops.filter((el) => el.kind === "slingshot");
  const cabinets = loops.filter((el) => el.kind !== "slingshot");
  if (cabinets.length > 1) {
    const ids = cabinets.map((el) => el.id).join(", ");
    throw new Error(`table-gaps: more than one closed wall (${ids}); which one is the cabinet?`);
  }
  return (p) =>
    cabinets.every((el) => isInside(p, el.vertices)) &&
    !slings.some((el) => isInside(p, el.vertices));
}

/**
 * The direction (degrees) in which a support at `s` pushes a ball at `c`: 0 is
 * straight up, below 0 is to the left and above 0 is to the right.
 */
function pushDeg(c: Vec2, s: Vec2): number {
  return Math.atan2(c.x - s.x, -(c.y - s.y)) / DEG;
}

/**
 * How far (degrees) "straight up" lies between the two push directions, or null
 * when the supports are above the ball, which then falls.
 */
function heldBy(c: Vec2, p: Capsule, q: Capsule): number | null {
  const one = pushDeg(c, nearestOn(c, p.axis));
  const two = pushDeg(c, nearestOn(c, q.axis));
  const lo = Math.min(one, two);
  const hi = Math.max(one, two);
  if (hi - lo >= 180) return null;
  if (hi - lo < 1e-3) return null; // one support seen twice, where two segments meet
  return Math.min(-lo, hi);
}

/**
 * Every ball center that touches two solids, overlaps no other, and would not
 * roll off by at least `ROLL_OFF_MARGIN_DEG`. Sorted by element ids, then x.
 */
export function restPoints(table: TableSpec, { pose, ballRadius }: GapSetup): RestPoint[] {
  const solids = capsules(table, pose).map((cap) => ({
    cap,
    outlines: outlines(cap, ballRadius),
  }));
  const canHoldBall = playArea(table);
  const isFree = (c: Vec2): boolean =>
    solids.every(({ cap }) => distToSegment(c, cap.axis) >= cap.rho + ballRadius - JOINED_M);

  const found: RestPoint[] = [];
  for (const [i, one] of solids.entries()) {
    for (const two of solids.slice(i + 1)) {
      const a = Math.min(one.cap.id, two.cap.id);
      const b = Math.max(one.cap.id, two.cap.id);
      for (const p of one.outlines) {
        for (const q of two.outlines) {
          for (const c of intersections(p, q)) {
            const heldByDeg = heldBy(c, one.cap, two.cap);
            if (heldByDeg === null || heldByDeg <= -ROLL_OFF_MARGIN_DEG) continue;
            if (!isFree(c) || !canHoldBall(c)) continue;
            const known = found.findIndex((r) => r.a === a && r.b === b && dist(r, c) < 1e-4);
            const point = { x: c.x, y: c.y, a, b, heldByDeg };
            if (known < 0) found.push(point);
            else if (heldByDeg > (found[known]?.heldByDeg ?? 0)) found[known] = point;
          }
        }
      }
    }
  }
  return found.sort((p, q) => p.a - q.a || p.b - q.b || p.x - q.x || p.y - q.y);
}

/** Each bat with the funnel wall that leads onto it, lower id first. */
const CRADLES: readonly (readonly [number, number])[] = [
  [0, 120],
  [1, 121],
];

/**
 * May a ball rest here? Only in two kinds of place, and never because of where
 * exactly a point lies:
 * - below the drain line: the chute floor, where the ball waits for the plunger,
 *   and the floor under and behind the troughs, where the ball has drained;
 * - in the cradle, between a bat held up and its funnel wall.
 */
export function isAllowedRest(point: RestPoint, pose: BatPose): boolean {
  if (point.y > DRAIN_Y) return true;
  return pose !== "rest" && CRADLES.some(([bat, funnel]) => point.a === bat && point.b === funnel);
}
