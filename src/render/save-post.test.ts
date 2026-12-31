import { describe, expect, it } from "vitest";

import {
  BALL_RADIUS_M,
  FIXED_DT,
  FLIPPER_LENGTH_M,
  FLIPPER_LOWER_ANGLE,
  FLIPPER_TIP_RADIUS_M,
  FLIPPER_UPPER_ANGLE,
} from "../physics/constants";
import { tableWithCup } from "../harness/saucer-bot";
import { PlanckWorld } from "../physics/planck-world";
import type { Segment, Vec2 } from "../physics/types";
import { DRAIN_Y } from "../table/spec";
import {
  LAMP_COUNT,
  LAMP_FIRST_BANK,
  LAMP_FIRST_ORBIT_740,
  LAMP_FIRST_ORBIT_741,
  LAMP_FIRST_SAUCER,
  LAMP_GOAL_BANK,
  LAMP_GOAL_BUMPERS,
  LAMP_GOAL_ORBIT_740,
  LAMP_GOAL_ORBIT_741,
  LAMP_GOAL_SAUCER,
  LAMP_GOAL_SPINNER,
  LAMP_INLANE_500,
  LAMP_INLANE_501,
  LAMP_JACKPOT,
  LAMP_LOCK_LEFT,
  LAMP_LOCK_RIGHT,
  LAMP_ORBIT_740,
  LAMP_ORBIT_741,
  LAMP_SAUCER,
  LAMP_SAVE,
  LAMP_SPINNER,
  SAUCER_HOLE_M,
  buildLampShapes,
  type LampShape,
} from "./lamps";
import {
  BALL_OUTLINE_SHARE,
  RUBBER_LINE_M,
  SAVE_LIT,
  SENSOR_LINE_M,
  WALL_GLOW_LINE_M,
} from "./palette";
import { SAUCER_CATCH_RING_M } from "./effects";
import { HELD_BALL_SCALE } from "./moving-parts";
import { HALO_SCALE } from "./sprites";
import { RING_WIDTH_END_M, RING_WIDTH_START_M, TableRenderer } from "./table-renderer";
import { RecordingLayerFactory, createRecordingContext } from "./test/recording-context";
import { computeView, tableBounds } from "./view-transform";

/**
 * The ball save's bar as it is drawn, against its sensor and against everything around
 * it. What a player sees must be what kicks, and it must not lie on anything else. At the end
 * the same for the saucer's ring and its glow (09-19), for the glow of every new lamp (09-20),
 * every goal (10-06), the suns and the rays (11-08), the stars of First Light (12-09), and for the
 * ring of a catch (10-12).
 */

/** The bar follows the size of the ball, so a ball smaller than the shipped 0.1 m has other gaps. */
const IS_SMALL_BALL = BALL_RADIUS_M < 0.1;
if (IS_SMALL_BALL) {
  console.log(`save post: the glow's gap to the bats is skipped at a ball of ${BALL_RADIUS_M} m`);
}

const world = new PlanckWorld();
const elements = world.getElements();
const bar = elements.find((el) => el.kind === "post")?.bar;
if (!bar) throw new Error("the table has no post");

/** A point on the outline of the drawn bar, and the way out from there. */
interface OutlinePoint {
  readonly at: Vec2;
  readonly out: Vec2;
}

/** The outline of the bar's body as the renderer fills it at full size. */
function drawnOutline(): OutlinePoint[] {
  const rec = createRecordingContext();
  const canvas = { width: 0, height: 0, style: { width: "", height: "" } };
  const renderer = new TableRenderer(canvas, rec.ctx, new RecordingLayerFactory(), world);
  renderer.resize(computeView(tableBounds(elements), 1440, 900, 1));
  rec.clear();
  renderer.draw({
    balls: [],
    flipperAngles: [],
    plungerCharge: 0,
    alpha: 0,
    // Held at full size.
    lamps: { level: () => 0, postAge: () => 10, saucerSwell: () => 0 },
  } as unknown as Parameters<TableRenderer["draw"]>[0]);

  // With every lamp off, the pose's fill is the only one in the save's color.
  const fill = rec.log.findIndex(
    (e) => e.kind === "set" && e.name === "fillStyle" && e.value === SAVE_LIT,
  );
  const begin = rec.log.map((e) => e.name).lastIndexOf("beginPath", fill);
  const arcs = rec.log.slice(begin, fill).flatMap((e) => {
    if (e.kind !== "call" || e.name !== "arc") return [];
    const [x, y, r, from, to] = e.args as number[];
    return [{ x: x ?? 0, y: y ?? 0, r: r ?? 0, from: from ?? 0, to: to ?? 0 }];
  });
  const points: OutlinePoint[] = [];
  for (const [k, arc] of arcs.entries()) {
    const on = (a: number): Vec2 => ({
      x: arc.x + arc.r * Math.cos(a),
      y: arc.y + arc.r * Math.sin(a),
    });
    for (let i = 0; i <= 12; i++) {
      const a = arc.from + ((arc.to - arc.from) * i) / 12;
      points.push({ at: on(a), out: { x: Math.cos(a), y: Math.sin(a) } });
    }
    // The straight edge from the end of this arc to the start of the next one.
    const next = arcs[(k + 1) % arcs.length] ?? arc;
    const p = on(arc.to);
    const q = {
      x: next.x + next.r * Math.cos(next.from),
      y: next.y + next.r * Math.sin(next.from),
    };
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    for (let i = 1; i < 12; i++) {
      points.push({
        at: { x: p.x + ((q.x - p.x) * i) / 12, y: p.y + ((q.y - p.y) * i) / 12 },
        out: { x: (q.y - p.y) / len, y: -(q.x - p.x) / len },
      });
    }
  }
  return points;
}

/** Whether a small ball at `p` meets the post's sensor. */
function meetsPost(p: Vec2, radius: number): boolean {
  const probe = new PlanckWorld();
  probe.addBall({ ...p, radius });
  probe.step(FIXED_DT);
  return probe.drainEvents().some((e) => e.elementKind === "post");
}

function distanceToSegment(p: Vec2, { a, b }: Segment): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** The middle line of each bat at `angle` below level, hinge circle to tip circle. */
function batAxes(angle: number): Segment[] {
  return world.getFlippers().map((bat) => {
    const side = Math.cos(bat.restLimitAngle) > 0 ? 1 : -1;
    const at = (d: number): Vec2 => ({
      x: bat.pivotX + side * d * Math.cos(angle),
      y: bat.pivotY + d * Math.sin(angle),
    });
    return { a: at(FLIPPER_TIP_RADIUS_M), b: at(FLIPPER_LENGTH_M - FLIPPER_TIP_RADIUS_M) };
  });
}

/** The bar's center line, and points along it. */
const axis: Segment = {
  a: { x: bar.center.x - bar.halfSpan, y: bar.center.y },
  b: { x: bar.center.x + bar.halfSpan, y: bar.center.y },
};
const spine = Array.from({ length: 101 }, (_, i): Vec2 => ({
  x: bar.center.x + ((2 * i) / 100 - 1) * bar.halfSpan,
  y: bar.center.y,
}));

describe("the ball save's bar", () => {
  it("is drawn exactly where its sensor is", () => {
    const outline = drawnOutline();
    expect(outline.length).toBe(48);
    const ball = 0.02;
    for (const { at, out } of outline) {
      const from = (d: number): Vec2 => ({ x: at.x + d * out.x, y: at.y + d * out.y });
      const where = `(${at.x.toFixed(3)}, ${at.y.toFixed(3)})`;
      expect(meetsPost(from(ball - 0.001), ball), `1 mm inside at ${where}`).toBe(true);
      expect(meetsPost(from(ball + 0.001), ball), `1 mm outside at ${where}`).toBe(false);
    }
    expect(meetsPost(bar.center, ball)).toBe(true);
  });

  it("with its ring lies clear of every wall, the drain line and both bats in any pose", () => {
    const ring = buildLampShapes(elements).find((s) => s.lamp === LAMP_SAVE);
    if (!ring) throw new Error("no ring");
    const edge = ring.lensRadius + ring.lineWidth / 2;

    const solids = elements.filter((el) => !el.sensor && !el.mount).flatMap((el) => el.segments);
    expect(solids.length).toBeGreaterThan(0);
    const toSolid = Math.min(...spine.flatMap((p) => solids.map((s) => distanceToSegment(p, s))));
    expect(toSolid - edge).toBeGreaterThan(WALL_GLOW_LINE_M / 2);

    const drainTop = DRAIN_Y - Math.max(WALL_GLOW_LINE_M, SENSOR_LINE_M) / 2;
    expect(drainTop - (bar.center.y + edge)).toBeGreaterThan(0);

    let toBat = Infinity;
    // From a little past the raise limit, because a bat overshoots it, down to rest.
    for (let i = -4; i <= 40; i++) {
      const angle = FLIPPER_LOWER_ANGLE + ((FLIPPER_UPPER_ANGLE - FLIPPER_LOWER_ANGLE) * i) / 40;
      for (const bat of batAxes(angle)) {
        for (const p of spine) toBat = Math.min(toBat, distanceToSegment(p, bat));
      }
    }
    expect(toBat - FLIPPER_TIP_RADIUS_M - edge).toBeGreaterThan(0.02);
  });

  // 0.0012 m at 0.09 m, a size that does not ship. It holds at 0.12 m (R2-IN-06).
  it.skipIf(IS_SMALL_BALL)(
    "has a glow that ends at least 0.01 m below the tips of the resting bats (phase 9, D-26, UI-03)",
    () => {
      const ring = buildLampShapes(elements).find((s) => s.lamp === LAMP_SAVE);
      if (!ring) throw new Error("no ring");
      const glowTop = ring.cy - ring.haloRadius;
      const tips = batAxes(FLIPPER_UPPER_ANGLE).map(({ b }) => b.y + FLIPPER_TIP_RADIUS_M);
      expect(tips).toHaveLength(2);
      expect(glowTop - Math.max(...tips)).toBeGreaterThanOrEqual(0.01);
      // The glow is a bar with round ends as well: no part of it reaches a bat anywhere.
      const toBat = Math.min(
        ...batAxes(FLIPPER_UPPER_ANGLE).flatMap((bat) =>
          spine.map((p) => distanceToSegment(p, bat)),
        ),
      );
      expect(toBat - FLIPPER_TIP_RADIUS_M - ring.haloRadius).toBeGreaterThanOrEqual(0.01);
    },
  );

  it("leaves alone every ball that touches a resting bat from above or straight ahead", () => {
    const reach = BALL_RADIUS_M + FLIPPER_TIP_RADIUS_M;
    let nearest = Infinity;
    for (const { a, b } of batAxes(FLIPPER_UPPER_ANGLE)) {
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
      const up = { x: u.y * Math.sign(u.x), y: -Math.abs(u.x) };
      const near = (p: Vec2): void => {
        nearest = Math.min(nearest, distanceToSegment(p, axis));
      };
      for (let i = 0; i <= 40; i++) {
        // Along the top of the bat, then around its tip down to the bat's own direction.
        const d = (len * i) / 40;
        near({ x: a.x + d * u.x + reach * up.x, y: a.y + d * u.y + reach * up.y });
        const t = (Math.PI / 2) * (i / 40);
        near({
          x: b.x + reach * (Math.cos(t) * up.x + Math.sin(t) * u.x),
          y: b.y + reach * (Math.cos(t) * up.y + Math.sin(t) * u.y),
        });
      }
    }
    // The lowest of them just touches the bar: any higher and it would take playable balls.
    expect(nearest).toBeCloseTo(bar.radius + BALL_RADIUS_M, 9);
  });
});

describe("the saucer's ring and its glow at the largest (09-19, 09-UI-SPEC, Clearances)", () => {
  const shapes = buildLampShapes(elements);
  const ring = shapes.find((s) => s.lamp === LAMP_SAUCER);
  if (!ring) throw new Error("no saucer ring");
  const at: Vec2 = { x: ring.cx, y: ring.cy };
  const glow = ring.haloSwellRadius ?? NaN;
  const toPoint = (p: Vec2): number => Math.hypot(p.x - at.x, p.y - at.y);

  it("reaches no bat, sling, save bar, bumper flash or inlane arrow", () => {
    let toBat = Infinity;
    for (let i = -4; i <= 40; i++) {
      const angle = FLIPPER_LOWER_ANGLE + ((FLIPPER_UPPER_ANGLE - FLIPPER_LOWER_ANGLE) * i) / 40;
      for (const bat of batAxes(angle)) toBat = Math.min(toBat, distanceToSegment(at, bat));
    }
    const slings = elements.filter((el) => el.kind === "slingshot").flatMap((el) => el.segments);
    const save = shapes.find((s) => s.lamp === LAMP_SAVE);
    const bumpers = elements.flatMap((el) =>
      el.kind === "bumper" && el.circle
        ? [toPoint(el.circle.center) - HALO_SCALE * el.circle.radius]
        : [],
    );
    const arrows = shapes.filter((s) => [LAMP_INLANE_500, LAMP_INLANE_501].includes(s.lamp));
    expect([slings.length > 0, bumpers.length, arrows.length]).toEqual([true, 3, 2]);
    /** From the edge of the glow to the edge of the other part (m). */
    const gaps = {
      bats: toBat - FLIPPER_TIP_RADIUS_M - glow,
      slings: Math.min(...slings.map((s) => distanceToSegment(at, s))) - glow,
      saveGlow: distanceToSegment(at, axis) - (save?.haloRadius ?? NaN) - glow,
      bumperFlash: Math.min(...bumpers) - glow,
      arrowGlow:
        Math.min(...arrows.map((s) => toPoint({ x: s.cx, y: s.haloCy }) - s.haloRadius)) - glow,
    };
    console.info(
      `[saucer] clear of its glow (m): ${Object.entries(gaps)
        .map(([name, gap]) => `${name} ${gap.toFixed(3)}`)
        .join(", ")}`,
    );
    for (const [name, gap] of Object.entries(gaps)) expect(gap, name).toBeGreaterThan(0.25);
    // No other lens or solid thing either.
    for (const s of shapes) {
      if (s === ring) continue;
      const nearest = Math.min(...Array.from(s.xs, (x, i) => toPoint({ x, y: s.ys[i] ?? NaN })));
      expect(nearest - s.lineWidth / 2, `lamp ${s.lamp}`).toBeGreaterThan(glow);
    }
    const solids = elements.filter((el) => !el.sensor && !el.mount).flatMap((el) => el.segments);
    for (const s of solids) expect(distanceToSegment(at, s)).toBeGreaterThan(glow);
  });

  it("the goal above it ends 0.3075 m from the middle of the cup, past the largest glow (10-UI-SPEC, Goal lamps)", () => {
    const goal = shapes.find((s) => s.lamp === LAMP_GOAL_SAUCER);
    if (!goal) throw new Error("no goal at the saucer");
    expect(toLens(at, goal)).toBeCloseTo(0.3075, 9);
    expect(glow).toBeCloseTo(0.3, 9);
  });

  it("leaves the place above it free for Phases 10 and 11: x 1.05 to 1.85, y 3.87 to 4.33", () => {
    expect(at.y - ring.lensRadius - ring.lineWidth / 2).toBeGreaterThan(4.33);
  });

  it("leaves a dark gap all around a held ball: its hole is wider than the ball with its outline", () => {
    const ballEdge = HELD_BALL_SCALE * BALL_RADIUS_M * (1 + BALL_OUTLINE_SHARE);
    expect(SAUCER_HOLE_M - ballEdge).toBeGreaterThan(0.2 * BALL_RADIUS_M);
    expect(ring.lensRadius - ring.lineWidth / 2).toBeGreaterThan(SAUCER_HOLE_M);
  });
});

/** The straight lines a lamp's lens is made of, piece by piece. */
function sidesOf({ xs, ys, closed, pieceStarts = [0] }: LampShape): Segment[] {
  return pieceStarts.flatMap((from, k) => {
    const to = pieceStarts[k + 1] ?? xs.length;
    const points = Array.from(xs.subarray(from, to), (x, i): Vec2 => ({
      x,
      y: ys[from + i] ?? NaN,
    }));
    return points.flatMap((a, i) => {
      const b = points[i + 1] ?? (closed ? points[0] : undefined);
      return b ? [{ a, b }] : [];
    });
  });
}

/** From `p` to the edge of a lamp's lens (m), its line included. */
function toLens(p: Vec2, lamp: LampShape): number {
  return Math.min(...sidesOf(lamp).map((s) => distanceToSegment(p, s))) - lamp.lineWidth / 2;
}

/** Points along a line, both ends included, 2 mm apart or less for a line of a lamp. */
function along({ a, b }: Segment): Vec2[] {
  return Array.from({ length: 101 }, (_, i): Vec2 => {
    const t = i / 100;
    return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
  });
}

/** Each star of First Light and the diamond at its place. */
const STAR_PLACES: readonly (readonly [star: number, diamond: number])[] = [
  [LAMP_FIRST_ORBIT_740, LAMP_GOAL_ORBIT_740],
  [LAMP_FIRST_ORBIT_741, LAMP_GOAL_ORBIT_741],
  [LAMP_FIRST_BANK, LAMP_GOAL_BANK],
  [LAMP_FIRST_SAUCER, LAMP_GOAL_SAUCER],
];

/**
 * Whether two lamps are a star and a diamond at the same place. They cover each other, and that is
 * meant: only one of them is lit at a time (12-UI-SPEC, "The star").
 */
function sharePlace(a: LampShape, b: LampShape): boolean {
  return STAR_PLACES.some((pair) => pair.includes(a.lamp) && pair.includes(b.lamp) && a !== b);
}

/** Where the glow of a lamp comes from, and how far it reaches from there at the most (m). */
function glowOf(lamp: LampShape): { from: readonly Vec2[]; reach: number } {
  // The rays have no halo: the widest of their strokes is their glow.
  if (lamp.strokes) {
    const widest = Math.max(...lamp.strokes.map(({ width }) => width));
    return { from: sidesOf(lamp).flatMap(along), reach: widest / 2 };
  }
  // A glow as long as a bar is measured from all along the bar.
  const from = lamp.haloHalfSpan > 0 ? spine : [{ x: lamp.cx, y: lamp.haloCy }];
  return { from, reach: Math.max(lamp.haloRadius, lamp.haloSwellRadius ?? 0) };
}

/** The two places the user compares in play session 1: 4.60 ships. */
describe.each([4.6, 4.35])("the glow of every new lamp, with the cup at y %f (09-20)", (cupY) => {
  const own = new PlanckWorld({ table: tableWithCup({ y: cupY }) }).getElements();
  const shapes = buildLampShapes(own);
  const slings = own.filter((el) => el.kind === "slingshot").flatMap((el) => el.segments);
  const lamps = [
    LAMP_SPINNER,
    LAMP_ORBIT_740,
    LAMP_ORBIT_741,
    LAMP_SAUCER,
    LAMP_GOAL_BUMPERS,
    LAMP_GOAL_SPINNER,
    LAMP_GOAL_BANK,
    LAMP_GOAL_ORBIT_740,
    LAMP_GOAL_ORBIT_741,
    LAMP_GOAL_SAUCER,
    LAMP_LOCK_LEFT,
    LAMP_LOCK_RIGHT,
    LAMP_JACKPOT,
    LAMP_FIRST_ORBIT_740,
    LAMP_FIRST_ORBIT_741,
    LAMP_FIRST_BANK,
    LAMP_FIRST_SAUCER,
  ];

  it("acceptance 5: with all new lamps lit no glow reaches a bat, a sling, the save bar or another lamp's lens", () => {
    const lit = shapes.filter((s) => lamps.includes(s.lamp));
    expect(lit.map((s) => s.lamp)).toEqual(lamps);
    expect(slings.length).toBeGreaterThan(0);
    for (const lamp of lit) {
      const { from, reach: glow } = glowOf(lamp);
      const nearestTo = (gap: (at: Vec2) => number): number => Math.min(...from.map(gap));
      let toBat = Infinity;
      for (let i = -4; i <= 40; i++) {
        const angle = FLIPPER_LOWER_ANGLE + ((FLIPPER_UPPER_ANGLE - FLIPPER_LOWER_ANGLE) * i) / 40;
        for (const bat of batAxes(angle)) {
          toBat = Math.min(
            toBat,
            nearestTo((at) => distanceToSegment(at, bat)),
          );
        }
      }
      const others = shapes
        .filter((s) => s !== lamp && !sharePlace(s, lamp))
        .map((s) => ({ lamp: s.lamp, gap: nearestTo((at) => toLens(at, s)) - glow }))
        .sort((a, b) => a.gap - b.gap);
      const twins = STAR_PLACES.some((pair) => pair.includes(lamp.lamp)) ? 1 : 0;
      expect(others).toHaveLength(shapes.length - 1 - twins);
      const [nearest = { lamp: NaN, gap: NaN }] = others;
      /** From the edge of the glow to the edge of the other part (m). */
      const gaps = {
        bats: toBat - FLIPPER_TIP_RADIUS_M - glow,
        slings:
          nearestTo((at) => Math.min(...slings.map((s) => distanceToSegment(at, s)))) -
          RUBBER_LINE_M / 2 -
          glow,
        saveBar: nearestTo((at) => distanceToSegment(at, axis)) - bar.radius - glow,
        [`lens of lamp ${nearest.lamp}`]: nearest.gap,
      };
      console.info(
        `[glow] cup ${cupY}, lamp ${lamp.lamp}, clear of its glow (m): ${Object.entries(gaps)
          .map(([name, gap]) => `${name} ${gap.toFixed(4)}`)
          .join(", ")}`,
      );
      for (const [name, gap] of Object.entries(gaps)) {
        expect(gap, `lamp ${lamp.lamp}: ${name}`).toBeGreaterThan(0);
      }
    }
  });
});

/** The renderer draws every lens before the first glow, which only looks the same if this holds. */
describe("the glow of every lamp there is (10-12)", () => {
  const shapes = buildLampShapes(elements);

  it("reaches no other lamp's lens, but for a star and the diamond at its place, of which one at a time is lit", () => {
    expect(shapes).toHaveLength(LAMP_COUNT);
    let left = 0;
    for (const lamp of shapes) {
      const { from, reach } = glowOf(lamp);
      for (const other of shapes) {
        if (other === lamp) continue;
        if (sharePlace(lamp, other)) {
          left++;
          continue;
        }
        const gap = Math.min(...from.map((p) => toLens(p, other))) - reach;
        expect(gap, `lamp ${lamp.lamp} to lamp ${other.lamp}`).toBeGreaterThan(0);
      }
    }
    expect(left, "four pairs, both ways").toBe(8);
  });
});

/** From the lens of `lamp` to the lens of `other` (m). */
function apart(lamp: LampShape, other: LampShape): number {
  const points = sidesOf(lamp).flatMap(along);
  return Math.min(...points.map((p) => toLens(p, other))) - lamp.lineWidth / 2;
}

describe("the suns and the rays (11-08, 11-UI-SPEC, Clearances and acceptance 7)", () => {
  const shapes = buildLampShapes(elements);
  /** The lamps around the cup. All five have to be there. */
  const around = () => {
    const wanted = [LAMP_LOCK_LEFT, LAMP_LOCK_RIGHT, LAMP_JACKPOT, LAMP_GOAL_SAUCER, LAMP_SAUCER];
    const found = wanted.flatMap((lamp) => shapes.filter((s) => s.lamp === lamp));
    expect(found.map((s) => s.lamp)).toEqual(wanted);
    const [left, right, rays, goal, cup] = found as [
      LampShape,
      LampShape,
      LampShape,
      LampShape,
      LampShape,
    ];
    return { suns: [left, right], rays, goal, cup };
  };
  it("keep the distances of the contract to each other, to the diamond and to the largest glow of the cup", () => {
    const { suns, rays, goal, cup } = around();
    for (const sun of suns) {
      expect(apart(sun, rays)).toBeGreaterThan(0.115);
      expect(apart(sun, goal)).toBeGreaterThan(0.115);
      const { from, reach } = glowOf(sun);
      // The star at the saucer is larger than the diamond there and has a distance of its own.
      const others = shapes.filter((s) => s !== sun && s.lamp !== LAMP_FIRST_SAUCER);
      const nearest = Math.min(...others.flatMap((s) => from.map((p) => toLens(p, s)))) - reach;
      expect(nearest).toBeGreaterThan(0.055);
    }
    expect(apart(rays, goal)).toBeGreaterThan(0.085);
    expect(apart(rays, goal) - (glowOf(rays).reach - rays.lineWidth / 2)).toBeGreaterThan(0.035);
    // The glow of the cup's ring lies over the lenses, so it has to end before the rays.
    const at = { x: cup.cx, y: cup.cy };
    expect(toLens(at, rays) - (cup.haloSwellRadius ?? NaN)).toBeCloseTo(0.005, 9);
  });

  it("no glow of theirs reaches the flash of a bumper", () => {
    const { suns, rays } = around();
    const bumpers = elements.flatMap((el) =>
      el.kind === "bumper" && el.circle ? [el.circle] : [],
    );
    expect(bumpers).toHaveLength(3);
    const gaps = [...suns, rays].map((lamp) => {
      const { from, reach } = glowOf(lamp);
      const toFlash = bumpers.flatMap(({ center, radius }) =>
        from.map((p) => Math.hypot(p.x - center.x, p.y - center.y) - HALO_SCALE * radius),
      );
      return Math.min(...toFlash) - reach;
    });
    console.info(
      `[glow] suns and rays, clear of a bumper's flash (m): ${gaps.map((g) => g.toFixed(4)).join(", ")}`,
    );
    for (const gap of gaps) expect(gap).toBeGreaterThan(0.055);
  });

  it("no wall, rail or sling stands within 0.4 m of them", () => {
    const { suns, rays } = around();
    const solids = elements.filter((el) => !el.sensor && !el.mount).flatMap((el) => el.segments);
    expect(solids.length).toBeGreaterThan(0);
    for (const lamp of [...suns, rays]) {
      const points = sidesOf(lamp).flatMap(along);
      let nearest = Infinity;
      for (const s of solids) {
        for (const p of points) nearest = Math.min(nearest, distanceToSegment(p, s));
      }
      console.info(`[lens] lamp ${lamp.lamp}, clear of what is solid (m): ${nearest.toFixed(4)}`);
      expect(nearest - lamp.lineWidth / 2, `lamp ${lamp.lamp}`).toBeGreaterThan(0.4);
    }
  });

  it("control: taken as one line, the rays would fill the gaps between them, where there is nothing", () => {
    const { rays } = around();
    const joined = { ...rays, pieceStarts: [0] };
    // In the middle between the outer end of the first ray and the inner end of the second.
    const [x1 = NaN, x2 = NaN] = rays.xs.subarray(1, 3);
    const [y1 = NaN, y2 = NaN] = rays.ys.subarray(1, 3);
    const gap = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
    expect(toLens(gap, joined)).toBeLessThan(0);
    expect(toLens(gap, rays)).toBeGreaterThan(0.1);
    expect(sidesOf(rays)).toHaveLength(6);
    expect(sidesOf(joined)).toHaveLength(11);
  });
});

describe("the stars of First Light (12-09, 12-UI-SPEC, The star, acceptance 10)", () => {
  const shapes = buildLampShapes(elements);
  const lampOf = (lamp: number): LampShape => {
    const shape = shapes.find((s) => s.lamp === lamp);
    if (!shape) throw new Error(`no lamp ${lamp}`);
    return shape;
  };
  const stars = STAR_PLACES.map(([star]) => lampOf(star));

  it("keep the distances of the contract to targets, rays and suns, and stay clear of bats and slings", () => {
    const fronts = elements.filter((el) => el.kind === "target").flatMap((el) => el.segments);
    const slings = elements.filter((el) => el.kind === "slingshot").flatMap((el) => el.segments);
    expect([fronts.length, slings.length].every((n) => n > 0)).toBe(true);
    const bats = Array.from({ length: 45 }, (_, i) =>
      batAxes(FLIPPER_LOWER_ANGLE + ((FLIPPER_UPPER_ANGLE - FLIPPER_LOWER_ANGLE) * (i - 4)) / 40),
    ).flat();
    const nearest = (star: LampShape, to: readonly Segment[]): number =>
      Math.min(
        ...sidesOf(star)
          .flatMap(along)
          .flatMap((p) => to.map((s) => distanceToSegment(p, s))),
      );
    const rays = lampOf(LAMP_JACKPOT);
    const suns = [LAMP_LOCK_LEFT, LAMP_LOCK_RIGHT].map(lampOf);
    const least = {
      front: Math.min(...stars.map((s) => nearest(s, fronts))),
      ray: Math.min(...stars.map((s) => apart(s, rays))),
      rayGlow: Math.min(...stars.map((s) => apart(s, rays))) - (0.15 - 0.05) / 2,
      sun: Math.min(...stars.flatMap((s) => suns.map((sun) => apart(s, sun)))),
      sunGlow: Math.min(
        ...stars.flatMap((s) =>
          suns.map((sun) => toLens({ x: sun.cx, y: sun.haloCy }, s) - sun.haloRadius),
        ),
      ),
      bat: Math.min(...stars.map((s) => nearest(s, bats))) - FLIPPER_TIP_RADIUS_M,
      sling: Math.min(...stars.map((s) => nearest(s, slings))) - RUBBER_LINE_M / 2,
    };
    console.info(`[lens] stars, least clearance (m): ${JSON.stringify(least)}`);
    expect(least.front).toBeGreaterThan(0.036);
    expect(least.ray).toBeGreaterThan(0.065);
    expect(least.rayGlow).toBeGreaterThan(0.015);
    expect(least.sun).toBeGreaterThan(0.105);
    expect(least.sunGlow).toBeGreaterThan(0.045);
    // The glow of 0.17 reaches 0.03 beyond the points.
    expect(least.bat).toBeGreaterThan(0.1);
    expect(least.sling).toBeGreaterThan(0.1);
  });

  it("their glow ends where that of the diamond at the same place does", () => {
    for (const [star, diamond] of STAR_PLACES) {
      expect(glowOf(lampOf(star))).toEqual(glowOf(lampOf(diamond)));
    }
  });
});

/** The ring of a catch grows to twice its first radius, past the cup and its lamp (UI-08, 10 D-32). */
describe("the ring of a catch", () => {
  it("ends at least 0.25 m away from both bats, from past the raise limit down to rest", () => {
    const cup = elements.find((el) => el.kind === "saucer")?.circle?.center;
    if (!cup) throw new Error("the table has no saucer");
    // The outer edge of its line at its largest.
    const edge = 2 * SAUCER_CATCH_RING_M + Math.max(RING_WIDTH_START_M, RING_WIDTH_END_M) / 2;
    expect(2 * SAUCER_CATCH_RING_M).toBeCloseTo(0.36, 12);
    let toBat = Infinity;
    for (let i = -4; i <= 40; i++) {
      const angle = FLIPPER_LOWER_ANGLE + ((FLIPPER_UPPER_ANGLE - FLIPPER_LOWER_ANGLE) * i) / 40;
      const bats = batAxes(angle);
      expect(bats).toHaveLength(2);
      for (const bat of bats) toBat = Math.min(toBat, distanceToSegment(cup, bat));
    }
    expect(toBat - FLIPPER_TIP_RADIUS_M - edge).toBeGreaterThanOrEqual(0.25);
  });
});
