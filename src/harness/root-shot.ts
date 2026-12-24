/**
 * The root-shot probe: puts a ball on a bat, flips, and counts which flips rise
 * past the slingshot above the bat (06.3, BALL-02). No asserts here: they are in
 * root-shot.test.ts (the table) and root-shot-v1.test.ts (the frozen baseline).
 *
 * Frozen in 08-07. Do not change the drop rule, the bands or the floor to make a
 * table pass. Moving the drop point by itself shifts the root share by several
 * points, so a table that misses the goal goes to the user, not back in here.
 *
 * Everything drives the REAL `PlanckWorld` through the production
 * `FixedStepLoop` with the slings live: a `CollisionRouter` plus
 * `ReactiveElements`, the rules registered first exactly as in `main.ts`, so a
 * sling contact kicks the ball as it would in play. A second router listener,
 * registered after the rules, records the contacts. The probe never drains the
 * world's events itself (that would steal them from the rules). No `Math.random`
 * and no environment switch: every scenario is a fixed placement or a fixed
 * inlane drop and a fixed flip step (06.3 research Pitfall 3).
 *
 * Which group a flip belongs to:
 * - An inlane flip is sorted by `along`, the ball's position along the bat at the
 *   flip step: in [D_MIN, D_MAX] it is a mid-bat-to-tip flip, below D_MIN a root
 *   flip, above D_MAX the ball has left the tip.
 * - A rest flip is sorted by where the ball was PLACED. The bat droops for up to
 *   10 steps before it flips, so the ball can roll into the other group. Such a
 *   ball is not moved over (06.3-REVIEW IN-02): the v1.0 count and the 50% goal
 *   were both made with this sorting, and another one would change what they
 *   mean. `restStrays` counts these flips, so nobody has to guess how many.
 *
 * About half of the root flips are fired before the ball has reached the bat
 * (`along` below 0). They count, because BALL-02 defines the share that way; the
 * flips with the ball already on the bat are counted a second time by themselves.
 *
 * KNOWN LIMIT (08-REVIEW-ROUND1 R1-WR-03): the rest places are not checked for room,
 * as the inlane drop is. On the refitted table a ball placed 0.05 m along the bat
 * overlaps the end of the funnel wall, by 5.9 mm at 0.10 m, 13.2 mm at 0.12 m and
 * 1.2 mm at 0.09 m, and the solver pushes it out. That is 12 of about 150 root
 * flips. All 12 clear, and so do 12 from the nearest place with room (0.06 m, and
 * 0.07 m for the 0.12 m ball), so the share would be the same. The place stays,
 * because the rule is frozen.
 */

import { CollisionRouter } from "../app/collision-router";
import { ReactiveElements, type RulesGate } from "../game/reactive-elements";
import { FIXED_DT, FLIPPER_HALF_WIDTH_M } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { Vec2 } from "../physics/types";
import { FixedStepLoop } from "../sim/loop";
import { PLAYFIELD_CENTER_X, TABLE_SPEC, mirrorX } from "../table/spec";
import type { TableSpec } from "../table/spec";
import { distToSegment } from "./table-gaps";

/** The left slingshot, whose inlane face the drop point is measured from. */
const LEFT_SLING_ID = 300;

/** x of the left sling's inlane face: the smallest x of element 300 on `table`. */
function slingFaceX(table: TableSpec): number {
  const sling = table.find((e) => e.id === LEFT_SLING_ID);
  if (!sling || !("path" in sling)) {
    throw new Error(`root-shot: the table has no element ${LEFT_SLING_ID} with a path`);
  }
  return Math.min(...sling.path.map((p) => ("center" in p ? p.center.x - p.radius : p.x)));
}

/** The drop point of v1.0 (m), and the furthest from the wall a ball is dropped. */
const DROP_X_MAX = 0.6;
/** Room between the dropped ball and the sling face (m), as in v1.0. */
const DROP_CLEARANCE = 0.06;

/**
 * x of the inlane drop on the left side of `table` (mirrored for the right bat):
 * `min(0.6, slingFaceX - ballRadius - 0.06)`. It is taken from the table under
 * test, so a sling that moves takes the drop point along. On the v1.0 table, and
 * on every table with an old sling, it is 0.6 to the last bit; that is why the
 * two lengths are added before they are subtracted.
 */
export function dropX(table: TableSpec, ballRadius: number): number {
  return Math.min(DROP_X_MAX, slingFaceX(table) - (ballRadius + DROP_CLEARANCE));
}

/** Height (m) and downward speed (m/s) of the inlane drop. */
const DROP_Y = 4.5;
const DROP_VY = 1.0;

/**
 * Drop a ball down the inlane of bat `id`. `table` is the table `world` was built
 * from. Throws when the drop overlaps a collider: the solver would push the ball
 * out and fake a launch (06.1 research Pitfall 2).
 */
export function dropDownInlane(
  world: PlanckWorld,
  table: TableSpec,
  id: 0 | 1,
  ballRadius: number,
): void {
  const left = dropX(table, ballRadius);
  const spawn: Vec2 = { x: id === 0 ? left : 2 * PLAYFIELD_CENTER_X - left, y: DROP_Y };
  for (const s of world.getBoundarySegments()) {
    const d = distToSegment(spawn, s);
    if (d < ballRadius) {
      throw new Error(`spawn (${spawn.x}, ${spawn.y}) is ${d.toFixed(4)} m from a wall`);
    }
  }
  world.addBall({ x: spawn.x, y: spawn.y, vx: 0, vy: DROP_VY, radius: ballRadius });
}

/**
 * The no-sling control: `table` with slings 300/301 as sensors, so the ball
 * passes through them. They are not left out, because removing elements changes
 * the order in which Planck solves simultaneous contacts, and the two tables
 * would then see two different shots.
 */
export function withSensorSlings(table: TableSpec): TableSpec {
  return table.map((e) =>
    "path" in e && (e.id === 300 || e.id === 301)
      ? { id: e.id, kind: "lane", path: e.path, loop: true, sensor: true }
      : e,
  );
}

/**
 * A wall across the left inlane above the bat, from the cabinet to the sling
 * face: the drop never reaches the bat, so no inlane flip lands in the band. The
 * blind probe of 06.1-REVIEW WR-02, a permanent RED control for liveness.
 */
const BLIND_LEFT_WALL: readonly Vec2[] = [
  { x: 0.0, y: 4.85 },
  { x: slingFaceX(TABLE_SPEC), y: 4.85 },
];

/** TABLE_SPEC with both inlanes walled off above the bats (walls 190/191). */
export const BLIND_SPEC: TableSpec = [
  ...TABLE_SPEC,
  { id: 190, kind: "wall", path: BLIND_LEFT_WALL },
  { id: 191, kind: "wall", path: BLIND_LEFT_WALL.map(mirrorX) },
];

/** Steps both bats droop before the ball is added. */
const SETTLE_STEPS = 30;
/** First and last inlane flip step after the drop (every step in between is tried). */
const K_MIN = 36;
const K_MAX = 110;
/**
 * The gated band along the bat from the pivot (m). Beyond D_MAX the ball has
 * rolled off the tip and even the no-sling control times out. The band is
 * never narrowed (D-07, D-13).
 */
export const D_MIN = 0.25;
export const D_MAX = 0.45;
/**
 * A flip has cleared once its centre is at or above this line, moving up. The
 * line must not be below the top of the sling, or a ball that is still beside the
 * sling would count as clear.
 */
export const CLEAR_Y = 3.85;
/**
 * Kept inlane flips per bat below which the probe counts as blind. The refit
 * tables measured in 08-07 keep 10 to 13, depending on the feel, and a walled-off
 * inlane keeps 0. The floor only has to tell those two apart. At 11 it would fail
 * for a steeper table, not for a blind probe.
 */
export const MIN_KEPT_INLANE = 6;

/**
 * The measured cross-shot ceiling at t = 0.28 (06.3-RESEARCH); exceeding it is a regression
 * (D-13). It holds with the drop bank standing and down (09 D-29).
 */
export const MAX_OPP_CONTACTS = 30;
export const MAX_OPP_DOWN = 2;

/** Steps a raised flip has to reach CLEAR_Y. */
export const WINDOW_STEPS = 60;
/** Rest-grid contact points along the bat (D-04). */
const REST_D = [0.25, 0.3, 0.35, 0.4, 0.45];
/** Rest-grid root strip below D_MIN, never gated flip by flip (D-06). */
const ROOT_REST_D = [0.05, 0.1, 0.15, 0.2];
/** Rest-grid flip steps after the ball is placed (D-04). */
const REST_K = [0, 2, 4, 6, 8, 10];
/** Rules always live, awards ignored: the kicks fire, the score is not under test. */
const LIVE: RulesGate = { isLive: () => true, award: () => undefined };

/** First sling contact after the raise starts. */
interface Contact {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

/** One flip's outcome. */
interface FlipResult {
  /** Ball position along the bat from the pivot at the flip step (m). */
  readonly along: number;
  /** The ball reached y <= CLEAR_Y going up within WINDOW_STEPS. */
  readonly cleared: boolean;
  /**
   * The ball's first sling contact of the window, before clearing, was its own
   * sling. Classified by the FIRST sling contact, as the research probe did
   * (D-13 as amended at 06.4; user ruling A, 06.3-REVIEW CR-01): a cross shot
   * that meets the opposite sling first is governed by the cross-shot cap,
   * even if it later ricochets into its own sling.
   */
  readonly ownTouched: boolean;
  /** The first sling contact of the window, or null. */
  readonly first: Contact | null;
}

/**
 * Flip bat `id` on `table`: both bats droop (motor -1) for SETTLE_STEPS, the
 * ball is placed at rest on the bat's top surface d along it (`place` a
 * number) or dropped down the inlane (`place` "inlane"), both droop k more
 * steps, then bat `id` raises (+1, the other bat -1) for up to WINDOW_STEPS.
 */
function flip(
  table: TableSpec,
  ballRadius: number,
  id: 0 | 1,
  place: number | "inlane",
  k: number,
): FlipResult {
  // The world needs the ball's size before the ball is there: it sizes the bat's
  // sub-steps by the smaller of the two, and those move the bat's last bits.
  const world = new PlanckWorld({ table, ballRadius });
  const router = new CollisionRouter(world);
  // Rules first, recorder second (main.ts order): the rules see each event first.
  const reactive = new ReactiveElements(world, router, LIVE);
  const own = id === 0 ? 300 : 301;
  let armed = false;
  let first: Contact | null = null;
  let ownTouched = false;
  router.register((e) => {
    if (!armed || e.elementKind !== "slingshot") return;
    // Records are pooled: copy the numbers, never keep the event.
    if (first !== null) return;
    first = { id: e.elementId, x: e.point.x, y: e.point.y };
    if (e.elementId === own) ownTouched = true;
  });
  const loop = new FixedStepLoop(world);
  const post = (): void => {
    router.dispatch();
    reactive.service();
  };
  const step = (drive: () => void): void => {
    loop.advance(FIXED_DT * 1000, drive, post);
  };
  const droop = (): void => {
    world.setFlipperMotor(0, -1);
    world.setFlipperMotor(1, -1);
  };
  for (let i = 0; i < SETTLE_STEPS; i++) step(droop);

  const bat = world.getFlippers().find((f) => f.id === id);
  if (!bat) throw new Error(`flipper ${id} missing`);
  // (cos a, sin a) points from the pivot to the tip on both bats.
  const ux = Math.cos(bat.angle);
  const uy = Math.sin(bat.angle);
  // Up-normal of the bat's top surface.
  let nx = uy;
  let ny = -ux;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }

  if (typeof place === "number") {
    const off = FLIPPER_HALF_WIDTH_M + ballRadius + 0.002;
    world.addBall({
      x: bat.pivotX + place * ux + off * nx,
      y: bat.pivotY + place * uy + off * ny,
      vx: 0,
      vy: 0,
      radius: ballRadius,
    });
  } else {
    dropDownInlane(world, table, id, ballRadius);
  }
  for (let i = 0; i < k; i++) step(droop);

  const b0 = world.getBalls()[0];
  const f0 = world.getFlippers().find((f) => f.id === id);
  if (!b0 || !f0) throw new Error(`ball or flipper ${id} missing at the flip step`);
  const along = (b0.x - f0.pivotX) * Math.cos(f0.angle) + (b0.y - f0.pivotY) * Math.sin(f0.angle);

  armed = true;
  const raise = (): void => {
    world.setFlipperMotor(id, 1);
    world.setFlipperMotor(1 - id, -1);
  };
  let cleared = false;
  for (let i = 0; i < WINDOW_STEPS; i++) {
    step(raise);
    const b = world.getBalls()[0];
    if (!b) break;
    if (b.y <= CLEAR_Y && b.vy < 0) {
      cleared = true;
      break;
    }
  }
  return { along, cleared, ownTouched, first };
}

/** One run of the probe on one table. */
export interface RootShotReport {
  /** Mid-bat-to-tip flips: the rest grid and the kept inlane flips. */
  readonly gated: number;
  /** Kept inlane flips, left and right bat. */
  readonly kept: readonly [number, number];
  /** Inlane flips with the ball past the tip, left and right bat. */
  readonly offTip: readonly [number, number];
  /** Mid-bat-to-tip flips whose first sling contact is their own sling, and those knocked down. */
  readonly own: number;
  readonly ownDown: number;
  /** Cross shots: the first sling contact is the opposite sling, and those knocked down. */
  readonly opp: number;
  readonly oppDown: number;
  /** Root flips that cleared with no sling contact, and all root flips (BALL-02). */
  readonly rootClear: number;
  readonly rootTotal: number;
  /** The same two counts for the root flips with the ball already on the bat (`along` >= 0). */
  readonly onBatClear: number;
  readonly onBatTotal: number;
  /** Rest flips whose `along` lies outside the group they were placed in (IN-02), of all of them. */
  readonly restStrays: number;
  readonly restTotal: number;
  /** One line per own-sling failure and per flip that timed out without a contact. */
  readonly failures: readonly string[];
  /** Every count except the root flips, in one line. */
  readonly summary: string;
}

/** "10/142 = 7%", or "0/0" when there is nothing to divide. */
export function share(part: number, total: number): string {
  return total > 0 ? `${part}/${total} = ${Math.round((100 * part) / total)}%` : `${part}/${total}`;
}

/** Kept inlane flips per bat, for `reportActivity`. */
export function keptCounts(r: RootShotReport): { keptLeft: number; keptRight: number } {
  return { keptLeft: r.kept[0], keptRight: r.kept[1] };
}

/** The root flips of `r`: the share as BALL-02 defines it, and the one with the ball on the bat. */
export function rootShares(r: RootShotReport): string {
  return (
    `root flips (d < ${D_MIN}) clear ${share(r.rootClear, r.rootTotal)}, ` +
    `on the bat ${share(r.onBatClear, r.onBatTotal)}`
  );
}

/**
 * Run the probe on `table` with a ball of `ballRadius`: per bat, the rest grid
 * (when `opts.rest`) and the inlane sweep k in K_MIN..K_MAX. Root flips count as
 * clear only when they cleared with no sling contact.
 */
export function probeRootShots(
  table: TableSpec,
  ballRadius: number,
  opts: { readonly rest: boolean } = { rest: true },
): RootShotReport {
  let gated = 0;
  const kept: [number, number] = [0, 0];
  const offTip: [number, number] = [0, 0];
  let own = 0;
  let ownDown = 0;
  let opp = 0;
  let oppDown = 0;
  let timeouts = 0;
  let rootClear = 0;
  let rootTotal = 0;
  let onBatClear = 0;
  let onBatTotal = 0;
  let restStrays = 0;
  let restTotal = 0;
  const failures: string[] = [];

  const classify = (id: 0 | 1, label: string, r: FlipResult): void => {
    gated++;
    const at = r.first ? `(${r.first.x.toFixed(2)}, ${r.first.y.toFixed(2)})` : "none";
    const line = (tag: string): string =>
      `bat ${id} ${label} along=${r.along.toFixed(2)} ${tag} first contact ${at}`;
    if (r.ownTouched) {
      own++;
      if (!r.cleared) ownDown++;
      failures.push(line("own"));
    } else if (r.first !== null) {
      opp++;
      if (!r.cleared) oppDown++;
    } else if (!r.cleared) {
      timeouts++;
      failures.push(line("timeout"));
    }
  };

  const root = (r: FlipResult): void => {
    const clear = r.first === null && r.cleared;
    rootTotal++;
    if (clear) rootClear++;
    if (r.along < 0) return;
    onBatTotal++;
    if (clear) onBatClear++;
  };

  const rest = (id: 0 | 1, d: number, k: number, stays: (along: number) => boolean): FlipResult => {
    const r = flip(table, ballRadius, id, d, k);
    restTotal++;
    if (!stays(r.along)) restStrays++;
    return r;
  };

  for (const id of [0, 1] as const) {
    if (opts.rest) {
      const inBand = (along: number): boolean => along >= D_MIN && along <= D_MAX;
      for (const d of REST_D) {
        for (const k of REST_K) classify(id, `rest d=${d} k=${k}`, rest(id, d, k, inBand));
      }
      for (const d of ROOT_REST_D) {
        for (const k of REST_K) root(rest(id, d, k, (along) => along < D_MIN));
      }
    }
    for (let k = K_MIN; k <= K_MAX; k++) {
      const r = flip(table, ballRadius, id, "inlane", k);
      if (r.along > D_MAX) {
        offTip[id]++;
      } else if (r.along >= D_MIN) {
        kept[id]++;
        classify(id, `inlane k=${k}`, r);
      } else {
        root(r);
      }
    }
  }

  const summary =
    `gated ${gated}, own-sling failures ${own} (knocked down ${ownDown}), ` +
    `opposite-sling contacts ${opp} (knocked down ${oppDown}), timeouts ${timeouts}, ` +
    `kept inlane ${kept[0]}/${kept[1]}, off-tip ${offTip[0]}/${offTip[1]}, ` +
    `rest flips outside their group ${restStrays}/${restTotal}`;
  return {
    gated,
    kept,
    offTip,
    own,
    ownDown,
    opp,
    oppDown,
    rootClear,
    rootTotal,
    onBatClear,
    onBatTotal,
    restStrays,
    restTotal,
    failures,
    summary,
  };
}
