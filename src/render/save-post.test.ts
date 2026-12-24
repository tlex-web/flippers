import { describe, expect, it } from "vitest";

import {
  BALL_RADIUS_M,
  FIXED_DT,
  FLIPPER_LENGTH_M,
  FLIPPER_LOWER_ANGLE,
  FLIPPER_TIP_RADIUS_M,
  FLIPPER_UPPER_ANGLE,
} from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { Segment, Vec2 } from "../physics/types";
import { DRAIN_Y } from "../table/spec";
import { LAMP_SAVE, buildLampShapes } from "./lamps";
import { SAVE_LIT, SENSOR_LINE_M, WALL_GLOW_LINE_M } from "./palette";
import { TableRenderer } from "./table-renderer";
import { RecordingLayerFactory, createRecordingContext } from "./test/recording-context";
import { computeView, tableBounds } from "./view-transform";

/**
 * The ball save's bar as it is drawn, against its sensor and against everything around
 * it. What a player sees must be what kicks, and it must not lie on anything else.
 */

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
    lamps: { level: () => 0, postAge: () => 10 },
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

  it("has a glow that ends at least 0.01 m below the tips of the resting bats (phase 9, D-26, UI-03)", () => {
    const ring = buildLampShapes(elements).find((s) => s.lamp === LAMP_SAVE);
    if (!ring) throw new Error("no ring");
    const glowTop = ring.cy - ring.haloRadius;
    const tips = batAxes(FLIPPER_UPPER_ANGLE).map(({ b }) => b.y + FLIPPER_TIP_RADIUS_M);
    expect(tips).toHaveLength(2);
    expect(glowTop - Math.max(...tips)).toBeGreaterThanOrEqual(0.01);
    // The glow is a bar with round ends as well: no part of it reaches a bat anywhere.
    const toBat = Math.min(
      ...batAxes(FLIPPER_UPPER_ANGLE).flatMap((bat) => spine.map((p) => distanceToSegment(p, bat))),
    );
    expect(toBat - FLIPPER_TIP_RADIUS_M - ring.haloRadius).toBeGreaterThanOrEqual(0.01);
  });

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
