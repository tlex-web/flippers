/**
 * Table spec — the single source of truth for every static collider and every
 * flipper mount (D-01/D-02). The geometric sibling of `src/physics/constants.ts`:
 * plain exported data, per-const documented, and HMR-tunable ("change a number,
 * feel it" — edit a vertex, see the wall move).
 *
 * Engine-agnostic by construction: this module never imports the physics
 * engine. `resolve()` (`./resolve`) turns these descriptors into vertex lists
 * ONCE, and that one output feeds the Planck fixtures, the containment boundary
 * and the debug drawing alike — so what the ball hits is exactly what is drawn
 * (SC#4), structurally rather than by discipline.
 *
 * Frame: meters, origin top-left, y-down, down-slope = +y (the incline is
 * already modeled as reduced in-plane gravity, so no tilt geometry lives here).
 */

import {
  BALL_RADIUS_M,
  FLIPPER_LENGTH_M,
  FLIPPER_TIP_RADIUS_M,
  FLIPPER_UPPER_ANGLE,
  V1_BALL_RADIUS_M,
} from "../physics/constants";
import type { Vec2 } from "../physics/types";

/**
 * Semantic element taxonomy (D-12). Defined HERE and nowhere else: every element
 * identity (fixture tags, collision events, renderer styling, later rules and
 * audio) originates from this union.
 *
 * `"post"` (Phase 6, PLSH-07) is the virtual center post of the ball save: a flat
 * bar SENSOR across the mirror axis above the drain. It deflects nothing by itself;
 * while the save is armed the rules kick an overlapping ball back up through the gap
 * between the bats. It was a round post until the user chose the bar in Phase 8.
 *
 * The kinds of Phase 9: a `"target"` is solid. A `"spinner"`, `"orbit"` or `"saucer"`
 * has no body at all (D-07): the world makes no fixture for it, and the rules in
 * `src/game/table-targets.ts` compare the ball's path with it.
 */
export type ElementKind =
  | "wall"
  | "chute"
  | "drain"
  | "bumper"
  | "slingshot"
  | "lane"
  | "rollover"
  | "flipper"
  | "post"
  | "target"
  | "spinner"
  | "orbit"
  | "saucer";

/** The kinds with a descriptor type of their own. The two general types refuse them. */
type OwnTypeKind = "flipper" | "slingshot" | "post" | "target" | "spinner" | "orbit" | "saucer";

/** Every descriptor carries a stable numeric id plus its semantic kind. */
interface ElementBase {
  readonly id: number;
  readonly kind: ElementKind;
}

/**
 * A circular arc inside a polyline path: center, radius, and start/end angles
 * in radians in the y-down frame (point = center + radius·(cos a, sin a), so
 * increasing angle turns clockwise on screen). `resolve()` tessellates it in
 * place into chords no coarser than the ball-radius-tied bounds in
 * `./resolve` (ARC_CHORD_EPS, BALL_RADIUS_M). Sweeps from `a0` to `a1`.
 */
export interface ArcNode {
  readonly center: Vec2;
  readonly radius: number;
  readonly a0: number;
  readonly a1: number;
}

/** One node of a polyline path: a straight vertex or an arc. */
export type PathNode = Vec2 | ArcNode;

/**
 * A polyline collider: vertices and arcs joined in order. `loop` closes the
 * last vertex back to the first; `sensor` makes it a non-solid trigger (drain
 * line, lane, rollover) that reports contact but never deflects the ball.
 */
export interface PolylineSpec extends ElementBase {
  readonly kind: Exclude<ElementKind, OwnTypeKind>;
  readonly path: readonly PathNode[];
  readonly loop?: boolean;
  readonly sensor?: boolean;
}

/**
 * A slingshot: a closed solid polygon with straight sides that kicks the ball
 * off one of them, its kick face.
 *
 * `kickFace` is the index of that side (06.3 D-09). Segment i runs from vertex
 * i to vertex i + 1, and the last index is the closing segment. The path takes
 * no arcs: `resolve()` turns an arc into several segments, which would move the
 * index to another side.
 */
export interface SlingshotSpec extends ElementBase {
  readonly kind: "slingshot";
  readonly path: readonly Vec2[];
  readonly loop: true;
  readonly kickFace: number;
}

/** A circle collider (bumper) or circular sensor (rollover button). */
export interface CircleSpec extends ElementBase {
  readonly kind: Exclude<ElementKind, OwnTypeKind>;
  readonly center: Vec2;
  readonly radius: number;
  readonly sensor?: boolean;
}

/** A level bar with round ends. */
export interface Bar {
  readonly center: Vec2;
  /** From the center to the middle of either round end (meters). */
  readonly halfSpan: number;
  /** Radius of the round ends, which is half the bar's thickness (meters). */
  readonly radius: number;
  /** The point its kick sends the ball toward. */
  readonly aim: Vec2;
}

/** The ball save's post: always a sensor, because the engine has no solid bar. */
export interface PostSpec extends ElementBase {
  readonly kind: "post";
  readonly bar: Bar;
  readonly sensor: true;
}

/** A level line without a body that the ball's center crosses: spinner or orbit (09 D-07, D-11). */
export interface LineSensorSpec extends ElementBase {
  readonly kind: "spinner" | "orbit";
  readonly path: readonly [Vec2, Vec2];
  readonly sensor: true;
}

/** A drop target: an open solid path with straight sides that starts and ends on a wall. */
export interface TargetSpec extends ElementBase {
  readonly kind: "target";
  readonly path: readonly Vec2[];
}

/** A capture saucer without a body: it catches a ball whose center passes within `radius`. */
export interface SaucerSpec extends ElementBase {
  readonly kind: "saucer";
  readonly center: Vec2;
  readonly radius: number;
  readonly sensor: true;
}

/**
 * A flipper mount: where a bat's hinge sits and whether it is the mirrored
 * (right-hand, pointing −x) bat. The bat itself is built by the adapter from
 * the unchanged feel constants; the spec only places it (D-05).
 */
export interface MountSpec extends ElementBase {
  readonly kind: "flipper";
  readonly pivot: Vec2;
  readonly mirror: boolean;
  /**
   * Build the bat resting at its droop limit (the limit opposite its raise
   * direction) with a zero construction motor, instead of level with the
   * construction-default motor. Set on the playfield mounts so the real flippers
   * start as a resting inverted-V; left unset on the harness proof box so its
   * calibrated proofs stay byte-identical. Defaults to false.
   */
  readonly restPose?: boolean;
}

/** One table element descriptor. */
export type ElementSpec =
  | PolylineSpec
  | SlingshotSpec
  | CircleSpec
  | PostSpec
  | LineSensorSpec
  | TargetSpec
  | SaucerSpec
  | MountSpec;

/** A whole table: an ordered descriptor list. Order is fixture-creation order. */
export type TableSpec = readonly ElementSpec[];

/* ------------------------------------------------------------------------- *
 * Harness proof fixture.
 * ------------------------------------------------------------------------- */

/**
 * The Phase-1/2 proof geometry, expressed as plain data: a closed 2 × 3 m box
 * (id 2), one zero-width thin interior wall as the standing tunneling target
 * (id 3), and the level mirrored flipper pair (ids 0/1) the primitive proofs
 * were calibrated against.
 *
 * This is the HARNESS fixture for the Phase-1/2 primitive proofs (soak gates,
 * flipper feel/tunnel, stability), NOT the playfield. Its element order
 * reproduces the original body/fixture/flipper creation order exactly, which
 * is what keeps every seeded, calibrated proof byte-identical. Do not edit.
 */
export const PROOF_BOX_SPEC: TableSpec = [
  {
    id: 2,
    kind: "wall",
    path: [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 3 },
      { x: 0, y: 3 },
    ],
    loop: true,
  },
  {
    id: 3,
    kind: "wall",
    path: [
      { x: 0.2, y: 2.0 },
      { x: 0.8, y: 2.0 },
    ],
  },
  { id: 0, kind: "flipper", pivot: { x: 0.35, y: 2.6 }, mirror: false },
  { id: 1, kind: "flipper", pivot: { x: 1.65, y: 2.6 }, mirror: true },
];

/**
 * The ball radius (meters) every proof-box proof was calibrated with. It never
 * follows `BALL_RADIUS_M`: the table's ball may change size, the box keeps this.
 */
export const PROOF_BOX_BALL_RADIUS_M = 0.2;

/**
 * World options for the proof box: its geometry and its own ball. Build every
 * proof-box world from this, spreading it when another option is needed, so a
 * change to the table's ball cannot move a calibrated proof.
 */
export const PROOF_BOX_WORLD = {
  table: PROOF_BOX_SPEC,
  ballRadius: PROOF_BOX_BALL_RADIUS_M,
} as const;

/* ------------------------------------------------------------------------- *
 * The playfield — our original table (D-03), sized from the unchanged Phase-2
 * feel constants (D-04): a 0.5 m bat on a 2.9 m wide playfield.
 *
 * The chute and the lower table (hinges, funnels, troughs, drain, slings and
 * inlanes) follow the ball: `refitLowerTable` computes them from its radius
 * (08-09). Everything above the slings is the same at every ball size.
 *
 * Clearance rules every tuned value must keep:
 *   (1) a gap the ball must pass is ≥ 2·BALL_RADIUS_M + 0.05; a gap it must not
 *       pass is < 2·BALL_RADIUS_M;
 *   (2) each chain is non-self-intersecting (separate chains may touch);
 *   (3) every coordinate lies inside [0, WIDTH_M] × [0, HEIGHT_M];
 *   (4) static walls stay ≥ 0.025 m from a bat over its whole sweep, the
 *       overshoot past the raise limit included (tested in table-world.test.ts).
 * ------------------------------------------------------------------------- */

/** Cabinet height (meters). Portrait, 2 : 1 with the 0.10 m ball. */
export const HEIGHT_M = 6.4;

/**
 * Playfield mirror axis (meters). The playfield (not the cabinet) is symmetric
 * about x = 1.45; the chute lane sits to the right of it.
 */
export const PLAYFIELD_CENTER_X = 1.45;

/** Mirror a point across the playfield axis — derive every right-hand twin. */
export function mirrorX(p: Vec2): Vec2 {
  return { x: 2 * PLAYFIELD_CENTER_X - p.x, y: p.y };
}

/**
 * Mirror a whole path across the playfield axis: a vertex maps through
 * `mirrorX`; an arc maps its center through `mirrorX` and each angle a to π − a
 * (the reflection of (cos a, sin a) about the vertical). Path order is kept, so
 * the mirrored chain traverses the reflected points in the same sequence. A
 * path without arcs keeps its type, so it still fits a slingshot.
 */
export function mirrorPath(path: readonly Vec2[]): Vec2[];
export function mirrorPath(path: readonly PathNode[]): PathNode[];
export function mirrorPath(path: readonly PathNode[]): PathNode[] {
  return path.map((node) =>
    "center" in node
      ? {
          center: mirrorX(node.center),
          radius: node.radius,
          a0: Math.PI - node.a0,
          a1: Math.PI - node.a1,
        }
      : mirrorX(node),
  );
}

/**
 * Inner wall of the launch chute (x), and the right edge of the playfield.
 * Also the ball-save chute-exit test (06-07): the save timer starts on the first
 * step the ball center plus BALL_RADIUS_M is left of this line.
 */
export const CHUTE_X = 2.9;

/**
 * Width of the chute lane (meters): one ball diameter + 0.1. Two balls in it can
 * only lie on top of each other, never side by side.
 */
const CHUTE_LANE_M = 2 * BALL_RADIUS_M + 0.1;

/**
 * Cabinet width (meters): the 2.9 m playfield plus the chute lane, 3.2 with the
 * 0.10 m ball. Another ball size changes the width of the lane and leaves the
 * playfield where it is.
 */
export const WIDTH_M = CHUTE_X + CHUTE_LANE_M;

/** Top of the chute's inner wall (y): where a launched ball enters the field. */
export const CHUTE_TOP_Y = 1.9;

/**
 * Drain line (y). The drain sensor (id 600) lies on this line between the
 * trough walls and fires on begin-contact, when the ball's rim first overlaps
 * it: about one ball radius before the ball's center reaches the line.
 */
export const DRAIN_Y = 6.05;

/**
 * Plunger rest position, centred in the chute lane. The ball rests on the chute
 * floor (y = HEIGHT_M), so its center is one radius above it at any ball size.
 */
export const PLUNGER_REST: Vec2 = { x: (CHUTE_X + WIDTH_M) / 2, y: HEIGHT_M - BALL_RADIUS_M };

/** Region a ball parked on the plunger stays inside until launched. */
export const PLUNGER_ZONE = {
  minX: CHUTE_X,
  maxX: WIDTH_M,
  minY: 5.6,
  maxY: HEIGHT_M,
} as const;

/**
 * Bumper radius (meters): 0.22 at every ball size. Keep it written as 1.1 v1.0
 * ball radii: that is one rounding step above 0.22, and a plain 0.22 changes the
 * path of every ball that hits a bumper, so stored play no longer matches.
 */
export const BUMPER_RADIUS_M = 1.1 * V1_BALL_RADIUS_M;

/**
 * Upper-left bumper of the three-bumper cluster. The upper-right one is its
 * mirror. The 1.0 m top-pair spacing leaves a 0.56 m gap between rims.
 */
const BUMPER_UPPER_LEFT: Vec2 = { x: 0.95, y: 2.55 };

/**
 * Lower (center) bumper of the cluster, on the mirror axis. Its rim gap to each
 * upper bumper is ≈ 0.46 m, far wider than a ball, so no wedge forms.
 */
const BUMPER_LOWER: Vec2 = { x: PLAYFIELD_CENTER_X, y: 3.3 };

/**
 * Left orbit guide: a vertical wall that separates the left orbit lane
 * (x 0..0.7, 0.7 m wide) from the upper field and doubles as the outer wall of
 * the leftmost rollover lane. Its mirror (x = 2.2) bounds the right orbit lane
 * along the chute wall. A full-power plunge rides the top-right arc, the top
 * edge and the top-left arc, then drops down the left orbit; a weaker plunge
 * falls into a rollover lane. The lower end (y 1.9) sits ≈ 0.48 m from the
 * upper-left bumper rim, so no wedge forms there.
 */
const LEFT_ORBIT_GUIDE: readonly Vec2[] = [
  { x: 0.7, y: 1.9 },
  { x: 0.7, y: 0.75 },
];

/** Top of the rollover-lane guides (y). Leaves a 0.7 m pass above to the arc. */
const LANE_TOP_Y = 0.75;

/** Bottom of the short rollover-lane guides (y). */
const LANE_GUIDE_BOTTOM_Y = 1.15;

/**
 * Left rollover-lane guide (x = 1.2). With its mirror (x = 1.7) and the two
 * orbit guides it splits the top into three 0.5 m lanes: [0.7, 1.2],
 * [1.2, 1.7], [1.7, 2.2].
 */
const LEFT_LANE_GUIDE: readonly Vec2[] = [
  { x: 1.2, y: LANE_TOP_Y },
  { x: 1.2, y: LANE_GUIDE_BOTTOM_Y },
];

/** Rollover sensor line (y), mid-way down the lane guides. */
const ROLLOVER_Y = 0.95;

/**
 * Inlane exit line (y): shared by the left sling's bottom corner and the left
 * inlane sensor, so the two cannot drift apart.
 */
const INLANE_Y = 4.6;

/**
 * Open mid-field below the orbit guides and lane guides, around the bumper
 * cluster: the region the 03-03 table soak and the seeded flow proof draw ball
 * drop points from. The top vertices of the slings (y 3.85) lie inside the region;
 * callers reject points too close to a collider.
 */
export const OPEN_FIELD_REGION = {
  minX: 0.45,
  maxX: 2.45,
  minY: 2.0,
  maxY: 4.0,
} as const;

/**
 * The left half of the lower table, as far as it follows the ball. The right half
 * is its mirror.
 */
interface LowerTable {
  /** Left flipper hinge. */
  readonly pivot: Vec2;
  /** Funnel wall: guides a ball off the left side down onto the left bat. */
  readonly funnel: readonly [Vec2, Vec2];
  /**
   * Trough wall: behind and below the left bat, closing the outlane toward the
   * drain. It ends on the floor and crosses DRAIN_Y on its last segment.
   */
  readonly trough: readonly Vec2[];
  /** Slingshot: top vertex, bottom corner (at INLANE_Y), right corner. */
  readonly sling: readonly [Vec2, Vec2, Vec2];
  /** Left end of the drain sensor. */
  readonly drainX: number;
  /** The ball save's bar, below the gap between the bats. */
  readonly saveBar: Bar;
}

/**
 * Half the thickness of the ball save's bar (meters). Not tied to the ball: it only has
 * to be seen. At 0.09 m the bar is half as thick as the round post before it, and even
 * its ring stays clear of the drain line.
 */
const SAVE_BAR_RADIUS_M = 0.045;

/**
 * The ball save's bar for a ball of radius `r` and the left hinge at `pivot`.
 *
 * - Height: just under the lowest ball a bat can still play, so it leaves the others
 *   alone. That ball touches the round tip of a resting bat from straight ahead. A ball
 *   any lower only slides off the rising tip.
 * - Width: its round ends sit under the round tips of the resting bats, so it spans the
 *   gap and both tips. A narrower one misses balls that cross the gap at a slant.
 * - Aim: the middle between the hinges. The other kicks we tried send more balls up
 *   against the underside of a bat. Of the early drains (drain bot, 800 balls) 77% come
 *   back with the aim, 45% with a kick straight up or away from the nearest point of the
 *   bar, and 22% with a kick away from the bar's center.
 */
function saveBar(r: number, pivot: Vec2): Bar {
  const drop = Math.sin(FLIPPER_UPPER_ANGLE);
  const lowestPlayableY = pivot.y + (FLIPPER_LENGTH_M + r) * drop;
  const tipX = pivot.x + (FLIPPER_LENGTH_M - FLIPPER_TIP_RADIUS_M) * Math.cos(FLIPPER_UPPER_ANGLE);
  return {
    center: { x: PLAYFIELD_CENTER_X, y: lowestPlayableY + r + SAVE_BAR_RADIUS_M },
    halfSpan: PLAYFIELD_CENTER_X - tipX,
    radius: SAVE_BAR_RADIUS_M,
    aim: { x: PLAYFIELD_CENTER_X, y: pivot.y },
  };
}

/** x at height y on the straight line through a and b. */
function lineXAt(a: Vec2, b: Vec2, y: number): number {
  return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
}

/**
 * The left half of the lower table for a ball of radius `r` (meters), up to
 * BALL_RADIUS_MAX_M.
 *
 * - Hinge: puts the resting bat tips 1.7 ball widths apart (0.408 m for a 0.12 m
 *   ball). That gap decides how soon a ball drains.
 * - Funnel: ends above the hinge, so a ball rolls from it onto the bat. A funnel
 *   that ends beside the hinge leaves a pocket in which a ball can lie.
 * - Trough: starts where the funnel ends and bends around the hinge, so there is
 *   no gap behind the bat. The bend keeps clear of the raised bat (rule (4)).
 * - Sling: the same at every ball size, and far enough out that a flip from the
 *   root of the bat passes it.
 * - Ball save's bar: see `saveBar`.
 *
 * The 1.7 ball widths, the size of the sling and its place are our defaults. The
 * user played them in 08-11 and asked for no change.
 */
function refitLowerTable(r: number): LowerTable {
  const pivot: Vec2 = { x: 0.9827 - 1.7 * r, y: 5.45 };
  const funnelEnd: Vec2 = { x: pivot.x + 0.02, y: pivot.y - 0.12 };
  const troughTop: Vec2 = { x: pivot.x - 0.07, y: pivot.y + 0.17 };
  const troughEnd: Vec2 = { x: pivot.x + 0.36, y: HEIGHT_M };
  return {
    pivot,
    funnel: [{ x: 0.0, y: 4.5 }, funnelEnd],
    trough: [funnelEnd, { x: pivot.x - 0.06, y: pivot.y - 0.05 }, troughTop, troughEnd],
    sling: [
      { x: 0.56, y: 3.85 },
      { x: 0.56, y: INLANE_Y },
      { x: 0.644, y: 4.102 },
    ],
    drainX: lineXAt(troughTop, troughEnd, DRAIN_Y),
    saveBar: saveBar(r, pivot),
  };
}

/** The left half of the lower table for the ball this build plays with. */
const LOWER = refitLowerTable(BALL_RADIUS_M);

/** Left flipper hinge. The right hinge is its mirror. */
const LEFT_PIVOT = LOWER.pivot;

/** Left funnel wall. */
const LEFT_FUNNEL = LOWER.funnel;

/** Left trough wall. */
const LEFT_TROUGH = LOWER.trough;

/**
 * Left slingshot: a closed triangle above the left bat, 0.75 m tall. Its vertical
 * face bounds the inlane. The right corner sits 0.252 m below the top vertex; from
 * there the kick face runs back up to the top vertex (0.266 m long), and the
 * inner face runs down to the bottom corner, which is a sharp 9.6° spike.
 *
 * The right corner was the lower-right corner of a larger triangle until phase
 * 06.3 slid it up the kick face, so that flips from mid-bat to the tip clear
 * their own sling (D-13, D-14); the kick normal did not change. How far the sling
 * stays from the bats and from the funnel wall is measured by table-world.test.ts
 * and table-gaps.test.ts.
 */
const LEFT_SLING = LOWER.sling;

/**
 * LEFT_SLING's kick face: segment 2, the closing segment from the right corner
 * back to the top vertex. mirrorPath keeps path order, so the right sling uses
 * the same index (06.3 D-09).
 */
const SLING_KICK_FACE = 2;

/**
 * Left inlane sensor: across the inlane from the funnel wall to 0.02 m short of
 * the sling. Both ends are derived from their neighbour, so the sensor follows
 * the funnel, the sling and INLANE_Y (06.1-REVIEW WR-01).
 */
const LEFT_INLANE: readonly Vec2[] = [
  { x: lineXAt(LEFT_FUNNEL[0], LEFT_FUNNEL[1], INLANE_Y) + 0.02, y: INLANE_Y },
  { x: LEFT_SLING[1].x - 0.02, y: INLANE_Y },
];

/** Left end of the drain sensor, on the trough wall. */
const LEFT_DRAIN_END: Vec2 = { x: LOWER.drainX, y: DRAIN_Y };

/**
 * Height (y) of the saucer's center on the table's axis. The user chose it with the capture
 * radius on 2026-12-24 (09 D-13). At 4.65 with a radius of 0.10 the cup caught 9 of the left
 * bat's 21 orbit shots of 144 starts and 6 of the right bat's 15. Here the bats keep 19 and
 * 12. The drain bot's balls get longer the higher the cup stands: 13% here, 29% at 4.35, the
 * place kept free in Phase 8, each with an eject that varies a little (09-16).
 */
export const SAUCER_Y = 4.6;

/**
 * Capture radius (m): a ball is caught when its center passes this near to the saucer's
 * center, at any speed and from any side (D-13, D-14).
 */
export const SAUCER_RADIUS_M = 0.08;

/**
 * Space kept free for the targets of Phase 9 (08-09). Plain data and no part of
 * TABLE_SPEC; the parts themselves are in TARGET_ELEMENTS. pads.test.ts checks that no
 * other solid of the table lies in it, and that flips from the bats reach every part of it.
 *
 * The user chose the place of the saucer from measurements (09 D-13) and confirmed it in the
 * first play session of Phase 9, against a build with the cup at y 4.35 ("A").
 */
export const RESERVED_SPACE = {
  /**
   * Drop-target bank on the left wall, hit from the right bat. Keep it at most
   * 0.07 m deep: the top edge of a deeper one could hold a 0.09 m ball.
   */
  dropBank: { minX: 0, maxX: 0.07, minY: 2.18, maxY: 2.84 },
  /**
   * Capture saucer in the open center. Nothing solid within 0.5 m of its center: the tips
   * of the raised bats come to 0.64 m. This radius is room for its ring, not its capture radius.
   */
  saucer: { center: { x: PLAYFIELD_CENTER_X, y: SAUCER_Y }, radius: 0.15 },
  /**
   * Orbit lanes with their sensors. The rounded corner of the cabinet cuts about
   * 0.03 m off the top left corner of the left one.
   */
  leftOrbit: { minX: 0, maxX: 0.7, minY: 0.75, maxY: 1.9 },
  rightOrbit: { minX: 2.2, maxX: 2.9, minY: 0.75, maxY: 1.9 },
  /** Height (y) of the spinner, across the whole right orbit lane. */
  spinnerY: 1.6,
} as const;

/**
 * The table the user approved on 2026-12-24. Never edited: the nine recordings in
 * `src/harness/recordings/v1.1` play on it (09 D-27), and `approved-table.test.ts`
 * compares its ids and values with the stored ones. A new part goes into
 * TABLE_SPEC, never in here.
 */
export const V11_TABLE_SPEC: TableSpec = [
  {
    id: 100,
    kind: "wall",
    path: [
      { x: 0, y: HEIGHT_M },
      // Rounded top-left corner: (0, 1.0) sweeping up to (1.0, 0).
      { center: { x: 1.0, y: 1.0 }, radius: 1.0, a0: Math.PI, a1: 1.5 * Math.PI },
      // Rounded top-right corner: (WIDTH_M - 1, 0) sweeping down to (WIDTH_M, 1.0).
      { center: { x: WIDTH_M - 1, y: 1.0 }, radius: 1.0, a0: -0.5 * Math.PI, a1: 0 },
      { x: WIDTH_M, y: HEIGHT_M },
    ],
    loop: true,
  },
  {
    id: 110,
    kind: "chute",
    path: [
      { x: CHUTE_X, y: HEIGHT_M },
      { x: CHUTE_X, y: CHUTE_TOP_Y },
    ],
  },
  { id: 120, kind: "wall", path: LEFT_FUNNEL },
  { id: 121, kind: "wall", path: LEFT_FUNNEL.map(mirrorX) },
  { id: 130, kind: "wall", path: LEFT_TROUGH },
  { id: 131, kind: "wall", path: LEFT_TROUGH.map(mirrorX) },
  // Rollover-lane guides and orbit guides.
  { id: 141, kind: "wall", path: LEFT_LANE_GUIDE },
  { id: 142, kind: "wall", path: mirrorPath(LEFT_LANE_GUIDE) },
  { id: 150, kind: "wall", path: LEFT_ORBIT_GUIDE },
  { id: 151, kind: "wall", path: mirrorPath(LEFT_ORBIT_GUIDE) },
  // Upper bumper cluster (D-06): solid circles of ordinary wall material. The kick
  // and the points come from the rules (`src/game/reactive-elements.ts`).
  { id: 200, kind: "bumper", center: BUMPER_UPPER_LEFT, radius: BUMPER_RADIUS_M },
  { id: 201, kind: "bumper", center: mirrorX(BUMPER_UPPER_LEFT), radius: BUMPER_RADIUS_M },
  { id: 202, kind: "bumper", center: BUMPER_LOWER, radius: BUMPER_RADIUS_M },
  // Slingshots: solid triangles that kick off their named face (kickFace, 06.3 D-09).
  { id: 300, kind: "slingshot", path: LEFT_SLING, loop: true, kickFace: SLING_KICK_FACE },
  {
    id: 301,
    kind: "slingshot",
    path: mirrorPath(LEFT_SLING),
    loop: true,
    kickFace: SLING_KICK_FACE,
  },
  // Top rollover sensors, one per lane.
  {
    id: 400,
    kind: "rollover",
    path: [
      { x: 0.75, y: ROLLOVER_Y },
      { x: 1.15, y: ROLLOVER_Y },
    ],
    sensor: true,
  },
  {
    id: 401,
    kind: "rollover",
    path: [
      { x: 1.25, y: ROLLOVER_Y },
      { x: 1.65, y: ROLLOVER_Y },
    ],
    sensor: true,
  },
  {
    id: 402,
    kind: "rollover",
    path: mirrorPath([
      { x: 0.75, y: ROLLOVER_Y },
      { x: 1.15, y: ROLLOVER_Y },
    ]),
    sensor: true,
  },
  // Inlane sensors.
  { id: 500, kind: "lane", path: LEFT_INLANE, sensor: true },
  { id: 501, kind: "lane", path: mirrorPath(LEFT_INLANE), sensor: true },
  {
    id: 600,
    kind: "drain",
    path: [LEFT_DRAIN_END, mirrorX(LEFT_DRAIN_END)],
    sensor: true,
  },
  // Virtual center post (D-06, PLSH-07): a sensor, not solid geometry, between the
  // bat tips and DRAIN_Y. While the ball save is armed the rules kick a center drain
  // back up off it. The live drawing reads this same bar, so the kick and the drawn
  // post always agree. Inserted before the flipper mounts.
  { id: 610, kind: "post", bar: LOWER.saveBar, sensor: true },
  { id: 0, kind: "flipper", pivot: LEFT_PIVOT, mirror: false, restPose: true },
  { id: 1, kind: "flipper", pivot: mirrorX(LEFT_PIVOT), mirror: true, restPose: true },
];

/**
 * Right end (x) of the line across the right orbit lane. It runs 0.05 m past the chute
 * wall, because the lane is open there and shots drift over it. A ball in the chute runs
 * at x 3.05 and never meets the line (09-RESEARCH, "Numbers to plan with").
 *
 * A launch that is just too weak meets the spinner's line on its way back to the plunger, at
 * x 2.917 and up. No shorter line helps: shots that complete the orbit cross there up to
 * x 2.930. So the line stays, and `TableTargets` does not pay such a launch (09-07).
 */
const RIGHT_LANE_LINE_END_X = 2.95;

/**
 * Height (y) of the line across each orbit lane that a shot has to pass going up (D-11).
 * On the left the height hardly matters. A higher right line loses the shots that drift
 * over the open top of the chute: of 138 completed ones 138 cross at y 1.85, 136 at 1.6,
 * 107 at 1.2 and 82 at 1.0 (09-RESEARCH, "4. Orbits").
 */
export const ORBIT_Y = 1.75;

/** How far (m) a drop target stands out from the wall. A deeper one could hold a ball (08-09). */
export const TARGET_DEPTH_M = 0.07;

/** Height (m) of one drop target on the wall. */
export const TARGET_HEIGHT_M = 0.2;

/** Gap (m) between two targets, and between the guide and the top one. */
export const TARGET_GAP_M = 0.03;

/** How far (m) the top and bottom corner of a target lie inside its ends on the wall. */
export const TARGET_BEVEL_M = 0.02;

/**
 * Slope of the guide above the bank: how far it stands out per meter of its height (09
 * D-01). It leads a full plunge past the bank to the left bat. The window is narrow: 0.21
 * works, 0.20 and 0.24 are clearly worse (09-RESEARCH, "1. Launches").
 */
export const GUIDE_SLOPE = 0.21;

/** `v` (m) rounded to a tenth of a millimeter, so that a sum reads as it was planned. */
const tenthMm = (v: number): number => Math.round(v * 1e4) / 1e4;

/** Lower end (y) of the guide, one gap above the top target. */
const GUIDE_END_Y = tenthMm(RESERVED_SPACE.dropBank.minY - TARGET_GAP_M);

/** Upper end (y) of target `n` on the wall, counted from the top one, 0. */
const targetTopY = (n: number): number =>
  tenthMm(RESERVED_SPACE.dropBank.minY + n * (TARGET_HEIGHT_M + TARGET_GAP_M));

/** Drop target `n` from the top: its front stands off the wall, both corners beveled. */
function dropTarget(n: number): ElementSpec {
  const top = targetTopY(n);
  const end = tenthMm(top + TARGET_HEIGHT_M);
  const wallX = RESERVED_SPACE.dropBank.minX;
  const frontX = tenthMm(wallX + TARGET_DEPTH_M);
  return {
    id: 720 + n,
    kind: "target",
    path: [
      { x: wallX, y: top },
      { x: frontX, y: tenthMm(top + TARGET_BEVEL_M) },
      { x: frontX, y: tenthMm(end - TARGET_BEVEL_M) },
      { x: wallX, y: end },
    ],
  };
}

/**
 * The drop bank on the left wall (09 D-01): the guide, a wall that always stays up, and
 * the three targets below it, top one first. After any change to the guide or the depth of a
 * target run plunge-guide.test.ts: a wall that looks as good can lose every full plunge.
 */
export const DROP_BANK_ELEMENTS: readonly ElementSpec[] = [
  {
    id: 160,
    kind: "wall",
    path: [
      { x: 0, y: tenthMm(GUIDE_END_Y - TARGET_DEPTH_M / GUIDE_SLOPE) },
      { x: TARGET_DEPTH_M, y: GUIDE_END_Y },
      { x: 0, y: GUIDE_END_Y },
    ],
  },
  dropTarget(0),
  dropTarget(1),
  dropTarget(2),
];

/**
 * The parts Phase 9 adds to the approved table. This list is closed too: it is a part of
 * V11_FULL_TABLE_SPEC, which stored games play on. A new part goes into TABLE_SPEC.
 */
export const TARGET_ELEMENTS: readonly ElementSpec[] = [
  ...DROP_BANK_ELEMENTS,
  // The spinner across the right orbit lane (D-07).
  {
    id: 730,
    kind: "spinner",
    path: [
      { x: RESERVED_SPACE.rightOrbit.minX, y: RESERVED_SPACE.spinnerY },
      { x: RIGHT_LANE_LINE_END_X, y: RESERVED_SPACE.spinnerY },
    ],
    sensor: true,
  },
  // The two orbit lines (D-11). The right one ends where the spinner does.
  {
    id: 740,
    kind: "orbit",
    path: [
      { x: RESERVED_SPACE.leftOrbit.minX, y: ORBIT_Y },
      { x: RESERVED_SPACE.leftOrbit.maxX, y: ORBIT_Y },
    ],
    sensor: true,
  },
  {
    id: 741,
    kind: "orbit",
    path: [
      { x: RESERVED_SPACE.rightOrbit.minX, y: ORBIT_Y },
      { x: RIGHT_LANE_LINE_END_X, y: ORBIT_Y },
    ],
    sensor: true,
  },
  // The saucer in the open center (D-13).
  {
    id: 750,
    kind: "saucer",
    center: { x: PLAYFIELD_CENTER_X, y: SAUCER_Y },
    radius: SAUCER_RADIUS_M,
    sensor: true,
  },
];

/**
 * The full table of Phases 9 and 10: the approved one with TARGET_ELEMENTS put in before the
 * two flipper mounts. Never edited, like V11_TABLE_SPEC: the recordings of the sets
 * `v1.1-targets` and `v1.1-missions` play on it (11 D-34), and `replay-targets.test.ts` and
 * `replay-missions.test.ts` compare its ids with the stored ones. The set `v1.1-multiball`
 * plays on it too (11-18) and is recorded once the user has approved the game. A new part goes
 * into TABLE_SPEC, never in here.
 */
export const V11_FULL_TABLE_SPEC: TableSpec = [
  ...V11_TABLE_SPEC.filter((el) => el.kind !== "flipper"),
  ...TARGET_ELEMENTS,
  ...V11_TABLE_SPEC.filter((el) => el.kind === "flipper"),
];

/**
 * Our original table (D-03). Outer cabinet with rounded top corners, a
 * right-side launch chute, a center-bottom drain funnel, and two lower flippers
 * in a classic inverted-V whose droop-limit tip gap is 1.7 ball widths. Right-hand
 * elements are derived from their left twins with `mirrorX` / `mirrorPath`. Ids:
 * 0/1 flipper mounts, 1xx static walls, 2xx bumpers, 3xx slingshots, 4xx rollover
 * sensors, 5xx lane sensors, 600 drain, 610 the ball save's bar (a sensor), 720 to 722 the
 * drop targets, 730 the spinner, 740/741 the orbit lines and 750 the saucer (no bodies).
 *
 * Wedge rule: a gap between one ball width and one ball width + 0.05 m can catch
 * a ball. A closed gap is not safe either, because a ball can lie on top of it. So
 * table-gaps.test.ts looks for places where a ball could rest, not only for gaps,
 * and trap-sweep.test.ts drops balls all over the table. Run both whenever a
 * position moves.
 *
 * It is the full table of Phases 9 and 10 in an array of its own. A new part goes in between
 * its two lines, behind the older parts and before the two flipper mounts. The order matters:
 * the world makes its fixtures in it.
 */
export const TABLE_SPEC: TableSpec = [
  ...V11_FULL_TABLE_SPEC.filter((el) => el.kind !== "flipper"),
  ...V11_FULL_TABLE_SPEC.filter((el) => el.kind === "flipper"),
];
