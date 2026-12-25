import { describe, it, expect } from "vitest";

import { mulberry32 } from "../harness/prng";
import { BALL_RADIUS_M } from "../physics/constants";
import { resolve, type ResolvedElement } from "../table/resolve";
import { HEIGHT_M, TABLE_SPEC, WIDTH_M, type ElementKind, type ElementSpec } from "../table/spec";
import { buildLampShapes, type LampShape } from "./lamps";
import {
  BALL_CORE,
  BALL_OUTLINE,
  BALL_RIM,
  BG_BOTTOM,
  BG_TOP,
  BUMPER_RING,
  CHUTE,
  DROP_SHADOW,
  FLIPPER_BODY,
  FLIPPER_EDGE,
  LAMP_RIM,
  ORBIT_LIT,
  LIGHT_POOL,
  LIGHT_POOL_FADE,
  ROLLOVER_UNLIT,
  RUBBER_LINE_M,
  SAUCER_HOLE,
  SAUCER_UNLIT,
  SAVE_LIT,
  SAVE_UNLIT,
  SLING_BODY,
  SLING_RIM,
  SLING_RIM_LINE_M,
  SLING_RUBBER,
  SPINNER_PLATE,
  STAR,
  TARGET_SLOT,
  TARGET_SLOT_RIM,
  VIGNETTE_CLEAR,
  VIGNETTE_EDGE,
  WALL,
  WALL_GLOW,
} from "./palette";
import * as palette from "./palette";
import {
  bakeStatic,
  drawUnlitLenses,
  STAR_COUNT,
  STARFIELD_SEED,
  traceElement,
} from "./static-layer";
import { contrast } from "./test/contrast";
import {
  createRecordingContext,
  GradientStub,
  type CallEntry,
  type Recorder,
} from "./test/recording-context";
import { computeView, tableBounds } from "./view-transform";

/**
 * RND-01 static bake (plan 05-02 Task 2): every non-mount element of TABLE_SPEC
 * is drawn, mounts never are (the bats are live), the seeded starfield makes the
 * bake reproducible, and the bake-only shadowBlur is reset before it returns.
 */

const elements = resolve(TABLE_SPEC);

/**
 * Whether bakeStatic draws `el`: every non-mount element except the virtual
 * center post (PLSH-07), which rises and falls with the save and is drawn live, and the orbit
 * lines, which are never drawn.
 */
const NOT_BAKED: readonly ElementKind[] = ["post", "orbit"];
function isBaked(el: ResolvedElement): boolean {
  return !el.mount && !NOT_BAKED.includes(el.kind);
}
const view = computeView(tableBounds(elements), 1280, 684, 1.5);

function bake(): { rec: Recorder; ids: readonly number[] } {
  const rec = createRecordingContext();
  const ids = bakeStatic(rec.ctx, elements, view);
  return { rec, ids };
}

/** The calls made after the world transform is set (the element pass). */
function worldCalls(rec: Recorder): CallEntry[] {
  const all = rec.log.filter((e): e is CallEntry => e.kind === "call");
  const at = all.findIndex(
    (c) =>
      c.name === "setTransform" &&
      c.args[0] === view.scale &&
      c.args[3] === view.scale &&
      c.args[4] === view.offX &&
      c.args[5] === view.offY,
  );
  expect(at).toBeGreaterThanOrEqual(0);
  return all.slice(at + 1);
}

/** The spinner's axle is shorter than its line, so it has a test of its own. */
function isPolyline(el: ResolvedElement): boolean {
  return isBaked(el) && el.kind !== "spinner" && !el.circle && el.vertices.length > 1;
}

describe("bakeStatic (RND-01)", () => {
  it("returns exactly the set of non-mount element ids", () => {
    const { ids } = bake();
    const expected = elements.filter(isBaked).map((el) => el.id);
    expect(expected.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort((a, b) => a - b)).toEqual([...expected].sort((a, b) => a - b));
    const mountIds = elements.filter((el) => el.mount).map((el) => el.id);
    expect(mountIds.length).toBeGreaterThan(0);
  });

  it("draws at least one arc at every circle element's centre and radius", () => {
    const { rec } = bake();
    const arcs = worldCalls(rec).filter((c) => c.name === "arc");
    // The saucer's circle is where it catches. Its hole is as large as the ball needs (09-19).
    const circles = elements.filter((el) => isBaked(el) && el.kind !== "saucer" && el.circle);
    expect(circles.length).toBeGreaterThan(0);
    for (const el of circles) {
      const c = el.circle;
      if (!c) continue;
      const hits = arcs.filter(
        (a) => a.args[0] === c.center.x && a.args[1] === c.center.y && a.args[2] === c.radius,
      );
      expect(hits.length, `element ${el.id}`).toBeGreaterThanOrEqual(1);
    }
  });

  it("draws at least (vertices - 1) lineTo calls along every polyline element", () => {
    const { rec } = bake();
    const lineTos = worldCalls(rec).filter((c) => c.name === "lineTo");
    const polylines = elements.filter(isPolyline);
    expect(polylines.length).toBeGreaterThan(0);
    for (const el of polylines) {
      let matched = 0;
      for (let i = 1; i < el.vertices.length; i++) {
        const v = el.vertices[i];
        if (v && lineTos.some((l) => l.args[0] === v.x && l.args[1] === v.y)) matched++;
      }
      expect(matched, `element ${el.id}`).toBeGreaterThanOrEqual(el.vertices.length - 1);
    }
  });

  it("produces identical call logs for two bakes of the same view (seeded starfield)", () => {
    const a = bake();
    const b = bake();
    expect(a.rec.log.length).toBeGreaterThan(0);
    expect(b.rec.log).toEqual(a.rec.log);
    expect(b.ids).toEqual(a.ids);
  });

  it("leaves shadowBlur at 0 when it returns, after using it for the bumper glow", () => {
    const { rec } = bake();
    const raised = rec.sets("shadowBlur").filter((s) => typeof s.value === "number" && s.value > 0);
    expect(raised.length).toBeGreaterThan(0);
    expect(rec.ctx.shadowBlur).toBe(0);
  });
});

/**
 * PLSH-03 depth bake (plan 06-02 Task 2, D-20/D-24): a lighter light pool right
 * after the background, a down-right drop shadow before every bumper, sling and
 * wall, and the vignette last at identity. All of it is bake time only.
 */

type Transform = readonly [number, number, number, number, number, number];

/** Context state replayed from the log at one call. */
interface Snapshot {
  readonly transform: Transform;
  readonly props: ReadonlyMap<string, unknown>;
  /** Path calls since the last beginPath (excluding it). */
  readonly path: readonly CallEntry[];
}

interface DrawCall {
  readonly index: number;
  readonly call: CallEntry;
  readonly state: Snapshot;
}

const IDENTITY: Transform = [1, 0, 0, 1, 0, 0];
const WORLD: Transform = [view.scale, 0, 0, view.scale, view.offX, view.offY];

function shifted(dxM: number, dyM: number): Transform {
  return [view.scale, 0, 0, view.scale, view.offX + dxM * view.scale, view.offY + dyM * view.scale];
}

const DRAW_NAMES = new Set(["fill", "fillRect", "stroke"]);
const PATH_NAMES = new Set(["moveTo", "lineTo", "arc", "closePath"]);

/** Every fill, fillRect and stroke of the bake with the state it ran under. */
function draws(rec: Recorder): DrawCall[] {
  const out: DrawCall[] = [];
  let transform: Transform = IDENTITY;
  const props = new Map<string, unknown>([
    ["globalAlpha", 1],
    ["globalCompositeOperation", "source-over"],
    ["shadowBlur", 0],
  ]);
  let path: CallEntry[] = [];
  rec.log.forEach((e, index) => {
    if (e.kind === "set") {
      props.set(e.name, e.value);
      return;
    }
    if (e.name === "setTransform") {
      transform = e.args as unknown as Transform;
    } else if (e.name === "beginPath") {
      path = [];
    } else if (PATH_NAMES.has(e.name)) {
      path.push(e);
    } else if (DRAW_NAMES.has(e.name)) {
      out.push({ index, call: e, state: { transform, props: new Map(props), path: [...path] } });
    }
  });
  return out;
}

/** The exact path calls traceElement makes for `el`. */
function expectedPath(el: ResolvedElement): CallEntry[] {
  const r = createRecordingContext();
  traceElement(r.ctx, el);
  return r.log.filter((e): e is CallEntry => e.kind === "call" && e.name !== "beginPath");
}

function samePath(a: readonly CallEntry[], b: readonly CallEntry[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((c, i) => {
    const d = b[i];
    return d !== undefined && c.name === d.name && c.args.every((v, j) => v === d.args[j]);
  });
}

function drawsOf(rec: Recorder, el: ResolvedElement, name: string): DrawCall[] {
  const want = expectedPath(el);
  return draws(rec).filter((d) => d.call.name === name && samePath(d.state.path, want));
}

function gradientOf(d: DrawCall, prop: string): GradientStub {
  const g = d.state.props.get(prop);
  expect(g).toBeInstanceOf(GradientStub);
  return g as GradientStub;
}

function setsBetween(rec: Recorder, name: string, from: number, to: number): unknown[] {
  return rec.log
    .slice(from + 1, to)
    .filter((e) => e.kind === "set" && e.name === name)
    .map((e) => (e as { value: unknown }).value);
}

const ofKind = (kind: string): ResolvedElement[] =>
  elements.filter((el) => !el.mount && el.kind === kind);

describe("bakeStatic depth (PLSH-03)", () => {
  it("draws a lighter radial light pool as the first fill after the background", () => {
    const { rec } = bake();
    const all = draws(rec);
    const worldAt = all.findIndex((d) => d.state.transform.every((v, i) => v === WORLD[i]));
    expect(worldAt).toBeGreaterThan(0);
    const pool = all[worldAt];
    expect(pool).toBeDefined();
    if (!pool) return;
    expect(pool.call.name).toBe("fillRect");
    expect(pool.state.props.get("globalCompositeOperation")).toBe("lighter");
    const g = gradientOf(pool, "fillStyle");
    expect(g.type).toBe("radial");
    expect(g.params).toEqual([1.45, 4.6, 0, 1.45, 4.6, 2.6]);
    expect(g.stops).toEqual([
      [0, LIGHT_POOL],
      [1, LIGHT_POOL_FADE],
    ]);
    const next = all[worldAt + 1];
    expect(next).toBeDefined();
    expect(next?.state.props.get("globalCompositeOperation")).toBe("source-over");
  });

  it("drops a blurred DROP_SHADOW fill offset (0.04, 0.06) m before every bumper and slingshot", () => {
    const { rec } = bake();
    const solids = [...ofKind("bumper"), ...ofKind("slingshot")];
    expect(ofKind("bumper").length).toBeGreaterThan(0);
    expect(ofKind("slingshot").length).toBeGreaterThan(0);
    const offset = shifted(0.04, 0.06);
    for (const el of solids) {
      const fills = drawsOf(rec, el, "fill");
      expect(fills.length, `element ${el.id}`).toBeGreaterThanOrEqual(2);
      const [shadow, body] = fills;
      if (!shadow || !body) continue;
      expect(shadow.state.props.get("fillStyle"), `element ${el.id}`).toBe(DROP_SHADOW);
      expect(shadow.state.props.get("shadowColor"), `element ${el.id}`).toBe(DROP_SHADOW);
      expect(shadow.state.props.get("shadowBlur"), `element ${el.id}`).toBeCloseTo(
        0.04 * view.scale,
        9,
      );
      expect([...shadow.state.transform], `element ${el.id}`).toEqual([...offset]);
      expect(body.index).toBeGreaterThan(shadow.index);
      expect(body.state.props.get("fillStyle"), `element ${el.id}`).not.toBe(DROP_SHADOW);
      expect([...body.state.transform], `element ${el.id}`).toEqual([...WORLD]);
      expect(
        setsBetween(rec, "shadowBlur", shadow.index, body.index),
        `element ${el.id}`,
      ).toContain(0);
    }
  });

  it("strokes a 0.04 m DROP_SHADOW offset (0.02, 0.03) m under every wall's neon", () => {
    const { rec } = bake();
    const walls = ofKind("wall");
    expect(walls.length).toBeGreaterThan(0);
    const offset = shifted(0.02, 0.03);
    for (const el of walls) {
      const strokes = drawsOf(rec, el, "stroke");
      expect(strokes.length, `element ${el.id}`).toBeGreaterThanOrEqual(3);
      const [shadow, ...neon] = strokes;
      if (!shadow) continue;
      expect(shadow.state.props.get("strokeStyle"), `element ${el.id}`).toBe(DROP_SHADOW);
      expect(shadow.state.props.get("lineWidth"), `element ${el.id}`).toBe(0.04);
      expect([...shadow.state.transform], `element ${el.id}`).toEqual([...offset]);
      for (const n of neon) {
        expect(n.index).toBeGreaterThan(shadow.index);
        expect([...n.state.transform], `element ${el.id}`).toEqual([...WORLD]);
        expect(n.state.props.get("strokeStyle")).not.toBe(DROP_SHADOW);
      }
    }
  });

  it("ends with the vignette over the whole backing at identity", () => {
    const { rec } = bake();
    const fills = draws(rec).filter((d) => d.call.name !== "stroke");
    const last = fills[fills.length - 1];
    expect(last).toBeDefined();
    if (!last) return;
    expect(last.call.name).toBe("fillRect");
    expect(last.call.args).toEqual([0, 0, view.backingW, view.backingH]);
    expect([...last.state.transform]).toEqual([...IDENTITY]);
    expect(last.state.props.get("globalCompositeOperation")).toBe("source-over");
    const g = gradientOf(last, "fillStyle");
    expect(g.type).toBe("radial");
    const [x0, y0, r0, x1, y1, r1] = g.params as number[];
    const cx = view.backingW / 2;
    const cy = view.backingH / 2;
    const half = Math.hypot(view.backingW, view.backingH) / 2;
    expect([x0, y0, x1, y1]).toEqual([cx, cy, cx, cy]);
    const radiusAt = (stop: number): number => (r0 ?? 0) + stop * ((r1 ?? 0) - (r0 ?? 0));
    const clear = g.stops.find(([, c]) => c === VIGNETTE_CLEAR);
    const edge = g.stops.find(([, c]) => c === VIGNETTE_EDGE);
    expect(clear).toBeDefined();
    expect(edge).toBeDefined();
    if (!clear || !edge) return;
    expect(radiusAt(clear[0])).toBeCloseTo(0.5 * half, 6);
    expect(radiusAt(edge[0])).toBeCloseTo(half, 6);
    expect(g.stops[g.stops.length - 1]).toEqual([1, VIGNETTE_EDGE]);
  });

  it("returns with shadowBlur 0, globalAlpha 1 and source-over", () => {
    const { rec } = bake();
    expect(rec.ctx.shadowBlur).toBe(0);
    expect(rec.ctx.globalAlpha).toBe(1);
    expect(rec.ctx.globalCompositeOperation).toBe("source-over");
  });

  it("keeps the drawn-id list in element order, mounts excluded", () => {
    const { ids } = bake();
    expect(ids).toEqual(elements.filter(isBaked).map((el) => el.id));
  });

  it("bakes the slot of each target: its own outline, dark, with a rim inside it (09-14, 09 D-22)", () => {
    const { rec } = bake();
    const targets = ofKind("target");
    expect(targets.map((el) => el.id)).toEqual([720, 721, 722]);
    for (const el of targets) {
      const [hole, ...more] = drawsOf(rec, el, "fill");
      expect(more).toHaveLength(0);
      expect(hole?.state.props.get("fillStyle")).toBe(TARGET_SLOT);
      expect(hole?.state.props.get("globalAlpha")).toBe(1);
      const [rim, ...others] = drawsOf(rec, el, "stroke");
      expect(others).toHaveLength(0); // no neon line, no shadow
      expect(rim?.state.props.get("strokeStyle")).toBe(TARGET_SLOT_RIM);
      expect(rim && hole && rim.index > hole.index).toBe(true);
      // 0.014 m of the line show: the clip to the outline cuts off its outer half, so
      // that nothing is drawn beyond the front at x 0.07.
      expect(rim?.state.props.get("lineWidth")).toBe(0.028);
      const between = rec.log.slice((hole?.index ?? 0) + 1, rim?.index);
      expect(between.filter((e) => e.kind === "call").map((e) => e.name)).toEqual(["save", "clip"]);
      const after = rec.log.slice((rim?.index ?? 0) + 1).find((e) => e.kind === "call");
      expect(after?.name).toBe("restore");
      expect(Math.max(...el.vertices.map((v) => v.x))).toBe(0.07);
    }
    // No slot on a table without targets.
    const bare = createRecordingContext();
    bakeStatic(
      bare.ctx,
      elements.filter((el) => el.kind !== "target"),
      view,
    );
    const colors = [...bare.sets("fillStyle"), ...bare.sets("strokeStyle")].map((e) => e.value);
    expect(colors).not.toContain(TARGET_SLOT);
    expect(colors).not.toContain(TARGET_SLOT_RIM);
  });

  it("fills the wedge behind the guide 160 with the wall's glow, and no other wall (09-UI-SPEC)", () => {
    const { rec } = bake();
    const guide = ofKind("wall").find((el) => el.id === 160);
    if (!guide) throw new Error("no guide 160");
    for (const el of ofKind("wall")) {
      const fills = drawsOf(rec, el, "fill").map((d) => d.state.props.get("fillStyle"));
      expect(fills, `wall ${el.id}`).toEqual(el === guide ? [WALL_GLOW] : []);
    }
    // Between its shadow and its line, which is the one every wall has.
    const [fill] = drawsOf(rec, guide, "fill");
    const [shadow, glow, line] = drawsOf(rec, guide, "stroke");
    expect(fill && shadow && fill.index > shadow.index).toBe(true);
    expect(fill && glow && fill.index < glow.index).toBe(true);
    expect([line?.state.props.get("strokeStyle"), line?.state.props.get("lineWidth")]).toEqual([
      WALL,
      0.014,
    ]);
  });

  it("draws nothing for an orbit (09-05)", () => {
    const line = [
      { x: 1, y: 3 },
      { x: 1.8, y: 3 },
    ] as const;
    const bakeOne = (el: ElementSpec): { ids: readonly number[]; strokes: number } => {
      const rec = createRecordingContext();
      const ids = bakeStatic(rec.ctx, resolve([el]), view, []);
      const colors = draws(rec).filter((d) => d.state.props.get("strokeStyle") === WALL);
      return { ids, strokes: colors.length };
    };
    const wall = bakeOne({ id: 9, kind: "wall", path: line });
    expect(wall.strokes).toBeGreaterThan(0);
    const none = { ids: [], strokes: 0 };
    expect(bakeOne({ id: 9, kind: "orbit", path: line, sensor: true })).toEqual(none);
  });

  it("bakes the cup: a dark hole and an unlit ring, sized by the ball and not by the capture radius (09-19)", () => {
    const cup = elements.find((el) => el.kind === "saucer")?.circle;
    if (!cup) throw new Error("no saucer");
    const r = BALL_RADIUS_M;
    for (const [center, radius] of [
      [cup.center, cup.radius],
      [{ x: 1.2, y: 4.35 }, 0.1],
    ] as const) {
      const table = TABLE_SPEC.map((el) => (el.kind === "saucer" ? { ...el, center, radius } : el));
      const rec = createRecordingContext();
      expect(bakeStatic(rec.ctx, resolve(table), view)).toContain(750);
      const [hole, ...more] = draws(rec).filter(
        (d) => d.state.props.get("fillStyle") === SAUCER_HOLE && d.call.name === "fill",
      );
      expect(more).toEqual([]);
      const [arc] = hole?.state.path ?? [];
      expect(arc?.args.slice(0, 2)).toEqual([center.x, center.y]);
      expect(arc?.args[2]).toBeCloseTo(1.25 * r, 12);
      expect(hole?.state.props.get("globalAlpha")).toBe(1);

      const [ring, ...rings] = draws(rec).filter(
        (d) => d.state.props.get("strokeStyle") === SAUCER_UNLIT && d.call.name === "stroke",
      );
      expect(rings).toEqual([]);
      expect(ring?.state.props.get("lineWidth")).toBeCloseTo(0.3 * r, 12);
      expect(ring && hole && ring.index > hole.index).toBe(true);
    }
    // A flat hole and no solid thing: no shadow, and no lit color.
    const alone = createRecordingContext();
    bakeStatic(
      alone.ctx,
      elements.filter((el) => el.kind === "saucer"),
      view,
    );
    const colors = [...alone.sets("fillStyle"), ...alone.sets("strokeStyle")].map((e) => e.value);
    expect(colors).not.toContain(DROP_SHADOW);
    expect(colors).not.toContain(palette.SAUCER_LIT);
  });

  it("bakes the spinner's axle with a dot at each end, dim and without a shadow (09-UI-SPEC)", () => {
    const { rec } = bake();
    const mine = draws(rec).filter(
      ({ state: { props } }) =>
        props.get("fillStyle") === SPINNER_PLATE || props.get("strokeStyle") === SPINNER_PLATE,
    );
    const stroke = mine.find((d) => d.call.name === "stroke");
    const [from, to] = stroke?.state.path ?? [];
    expect(stroke?.state.props.get("lineWidth")).toBe(0.012);
    expect([from?.args[1], to?.args[1]]).toEqual([1.6, 1.6]);
    // The line ends at the dots, so that the two dim colors do not add up.
    expect(from?.args[0]).toBeCloseTo(2.22 + 0.018, 12);
    expect(to?.args[0]).toBeCloseTo(2.93 - 0.018, 12);
    const dots = worldCalls(rec).filter((c) => c.name === "arc" && c.args[2] === 0.018);
    expect(dots).toHaveLength(2);
    expect(dots.map((c) => c.args[1])).toEqual([1.6, 1.6]);
    expect(dots[0]?.args[0]).toBeCloseTo(2.22, 12);
    expect(dots[1]?.args[0]).toBeCloseTo(2.93, 12);
    const axle = mine.filter((d) => ["stroke", "fill"].includes(d.call.name)).slice(0, 2);
    expect(axle.map((d) => d.state.props.get("globalAlpha"))).toEqual([0.5, 0.5]);
    // Nothing solid is there, so nothing casts a shadow.
    const spinner = elements.filter((el) => el.kind === "spinner");
    const alone = createRecordingContext();
    bakeStatic(alone.ctx, spinner, view, []);
    expect(alone.sets("strokeStyle").map((e) => e.value)).toEqual([SPINNER_PLATE]);
    expect(alone.sets("fillStyle").map((e) => e.value)).not.toContain(DROP_SHADOW);
  });

  it("never bakes the virtual center post (610), not even an arc at an end of its bar", () => {
    const { rec, ids } = bake();
    const post = elements.find((el) => el.kind === "post");
    const bar = post?.bar;
    if (!post || !bar) throw new Error("post 610 missing");
    expect(ids).not.toContain(post.id);
    const hits = worldCalls(rec).filter(
      (a) =>
        a.name === "arc" &&
        Math.abs(Math.abs((a.args[0] as number) - bar.center.x) - bar.halfSpan) < 1e-9 &&
        a.args[1] === bar.center.y,
    );
    expect(hits).toHaveLength(0);
  });
});

/**
 * Unlit lens bake (plan 06-03 Task 3, D-21): every lamp in the shape table gets
 * its unlit lens and a faint specular rim, after the element loop and before
 * the vignette, generically over buildLampShapes.
 */

/** Index of the last draw of any element's own path (the end of the element loop). */
function elementLoopEnd(rec: Recorder): number {
  let end = -1;
  for (const el of elements) {
    if (el.mount) continue;
    const want = expectedPath(el);
    for (const d of draws(rec)) {
      if (samePath(d.state.path, want) && d.index > end) end = d.index;
    }
  }
  return end;
}

/** Index of the vignette (the last fillRect at identity). */
function vignetteIndex(rec: Recorder): number {
  const fills = draws(rec).filter(
    (d) => d.call.name === "fillRect" && d.state.transform.every((v, i) => v === IDENTITY[i]),
  );
  return fills[fills.length - 1]?.index ?? -1;
}

/** The closed polygon path of a lens: moveTo, lineTo per vertex, closePath. */
function polygonPath(s: LampShape): CallEntry[] {
  const out: CallEntry[] = [];
  for (let i = 0; i < s.xs.length; i++) {
    out.push({ kind: "call", name: i === 0 ? "moveTo" : "lineTo", args: [s.xs[i], s.ys[i]] });
  }
  out.push({ kind: "call", name: "closePath", args: [] });
  return out;
}

/** The segments of a stroke path as point quads (each moveTo followed by a lineTo). */
function segmentsOf(path: readonly CallEntry[]): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i];
    const b = path[i + 1];
    if (a?.name === "moveTo" && b?.name === "lineTo") {
      out.push([
        a.args[0] as number,
        a.args[1] as number,
        b.args[0] as number,
        b.args[1] as number,
      ]);
    }
  }
  return out;
}

/** LAMP_RIM strokes 0.008 m wide after draw index `from`. */
function rimsAfter(rec: Recorder, from: number): DrawCall[] {
  return draws(rec).filter(
    (d) =>
      d.index > from &&
      d.call.name === "stroke" &&
      d.state.props.get("strokeStyle") === LAMP_RIM &&
      d.state.props.get("lineWidth") === 0.008,
  );
}

const lampShapes = buildLampShapes(elements);
const fillShapes = lampShapes.filter((s) => s.style === "fill");
const rolloverShapes = lampShapes.filter((s) => s.style === "stroke" && s.elementDrawn);

describe("bakeStatic unlit lenses (D-21)", () => {
  it("fills every fill lens (3 chevrons, 2 arrows, the bolt, 2 orbit arrows) with its UNLIT color after the element loop, before the vignette", () => {
    const { rec } = bake();
    expect(fillShapes.length).toBe(8);
    const end = elementLoopEnd(rec);
    const vig = vignetteIndex(rec);
    expect(end).toBeGreaterThan(0);
    for (const s of fillShapes) {
      const want = polygonPath(s);
      const fills = draws(rec).filter(
        (d) => d.call.name === "fill" && samePath(d.state.path, want),
      );
      expect(fills.length, `lamp ${s.lamp}`).toBe(1);
      const f = fills[0];
      if (!f) continue;
      expect(f.state.props.get("fillStyle"), `lamp ${s.lamp}`).toBe(s.unlit);
      expect(f.state.props.get("globalAlpha")).toBe(1);
      expect([...f.state.transform]).toEqual([...WORLD]);
      expect(f.index).toBeGreaterThan(end);
      expect(f.index).toBeLessThan(vig);
    }
  });

  it("rims every fill lens with one 0.008 m LAMP_RIM stroke along its upper-left outer edge", () => {
    const { rec } = bake();
    const vig = vignetteIndex(rec);
    for (const s of fillShapes) {
      if (s.lit === ORBIT_LIT) continue; // a bent outline, in the next case
      const want = polygonPath(s);
      const fill = draws(rec).find((d) => d.call.name === "fill" && samePath(d.state.path, want));
      expect(fill).toBeDefined();
      if (!fill) continue;
      const rim = rimsAfter(rec, fill.index)[0];
      expect(rim, `lamp ${s.lamp}`).toBeDefined();
      if (!rim) continue;
      expect(rim.index).toBeLessThan(vig);
      expect([...rim.state.transform]).toEqual([...WORLD]);
      // The upper-left outer edge: from the left foot (chevron) or the left head
      // corner (arrow, bolt) up to the apex.
      const xs = Array.from(s.xs);
      const apexY = Math.min(...Array.from(s.ys));
      const apexX = xs[Array.from(s.ys).indexOf(apexY)] ?? NaN;
      const leftX = Math.min(...xs);
      const leftY = s.ys[xs.indexOf(leftX)] ?? 0;
      const segs = segmentsOf(rim.state.path);
      expect(segs.length, `lamp ${s.lamp}`).toBe(1);
      const seg = segs[0];
      if (!seg) continue;
      const pts = [
        [seg[0], seg[1]],
        [seg[2], seg[3]],
      ].sort((p, q) => (p[0] ?? 0) - (q[0] ?? 0));
      expect(pts[0]?.[0]).toBeCloseTo(leftX, 12);
      expect(pts[0]?.[1]).toBeCloseTo(leftY, 12);
      expect(pts[1]?.[0]).toBeCloseTo(apexX, 12);
      expect(pts[1]?.[1]).toBeCloseTo(apexY, 12);
    }
  });

  it("rims an orbit arrow along the edges that face up-left: the stem or the bend, and the head", () => {
    const { rec } = bake();
    const hooks = fillShapes.filter((s) => s.lit === ORBIT_LIT);
    expect(hooks.length).toBe(2);
    for (const s of hooks) {
      const want = polygonPath(s);
      const fill = draws(rec).find((d) => d.call.name === "fill" && samePath(d.state.path, want));
      const rim = fill && rimsAfter(rec, fill.index)[0];
      if (!rim) throw new Error(`lamp ${s.lamp} has no rim`);
      const segs = segmentsOf(rim.state.path);
      expect(segs.length, `lamp ${s.lamp}`).toBeGreaterThan(5);
      // It reaches the arrow's highest point, and all of it is on the outline.
      const ys = segs.flatMap((seg) => [seg[1], seg[3]]);
      expect(Math.min(...ys)).toBe(Math.min(...s.ys));
      const corners = new Set(Array.from(s.xs, (x, i) => `${x},${s.ys[i] ?? NaN}`));
      for (const [ax, ay, bx, by] of segs) {
        expect(corners.has(`${ax},${ay}`) && corners.has(`${bx},${by}`)).toBe(true);
      }
    }
  });

  it("rims every rollover with a 0.008 m LAMP_RIM line 0.012 m up-table, and strokes no second unlit lens", () => {
    const { rec } = bake();
    expect(rolloverShapes.length).toBe(3);
    const end = elementLoopEnd(rec);
    for (const s of rolloverShapes) {
      const el = elements.find((e) => e.kind === "rollover" && e.vertices[0]?.x === s.xs[0]);
      expect(el).toBeDefined();
      if (!el) continue;
      const unlit = drawsOf(rec, el, "stroke").filter(
        (d) => d.state.props.get("strokeStyle") === ROLLOVER_UNLIT,
      );
      expect(unlit.length, `rollover ${el.id}`).toBe(1);
      const want: CallEntry[] = [];
      for (let i = 0; i < s.xs.length; i++) {
        want.push({
          kind: "call",
          name: i === 0 ? "moveTo" : "lineTo",
          args: [s.xs[i], (s.ys[i] ?? 0) - 0.012],
        });
      }
      const rims = rimsAfter(rec, end).filter((d) => samePath(d.state.path, want));
      expect(rims.length, `rollover ${el.id}`).toBe(1);
    }
  });

  /** A synthetic round stroke lens that no element draws, closed or open. */
  function roundLens(closed: boolean): LampShape {
    const n = 16;
    const xs = new Float64Array(n);
    const ys = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      xs[i] = 1 + 0.2 * Math.cos((i / n) * Math.PI * 2);
      ys[i] = 3 + 0.2 * Math.sin((i / n) * Math.PI * 2);
    }
    return {
      lamp: 0,
      style: "stroke",
      xs,
      ys,
      closed,
      lineWidth: 0.035,
      elementDrawn: false,
      lit: "#c77dff",
      unlit: "#3c264d",
      haloRadius: 0.22,
      haloHalfSpan: 0,
      cx: 1,
      cy: 3,
      haloCy: 3,
      lensRadius: 0.2,
      spotCx: 1,
      spotCy: 3,
    };
  }

  /** The draws that stroke `lens` itself in its UNLIT color. */
  function unlitStrokes(rec: Recorder, lens: LampShape): DrawCall[] {
    const want = polygonPath(lens).filter((c) => lens.closed || c.name !== "closePath");
    return draws(rec).filter(
      (d) =>
        d.call.name === "stroke" &&
        d.state.props.get("strokeStyle") === "#3c264d" &&
        samePath(d.state.path, want),
    );
  }

  it("strokes a closed ring that no element draws in its UNLIT color at its lineWidth, and nothing over it (phase 9, D-26, UI-04)", () => {
    const ring = roundLens(true);
    const rec = createRecordingContext();
    drawUnlitLenses(rec.ctx, [ring]);
    const body = unlitStrokes(rec, ring);
    expect(body).toHaveLength(1);
    expect(body[0]?.state.props.get("lineWidth")).toBe(0.035);
    expect(draws(rec)).toHaveLength(1);
    expect(rec.ctx.globalAlpha).toBe(1);
    expect(rec.ctx.globalCompositeOperation).toBe("source-over");
  });

  it("strokes the six goal lamps in one dark color around their diamonds, and nothing over them (10-06, D-15)", () => {
    const goals = lampShapes.filter((s) => s.unlit === palette.GOAL_UNLIT);
    const rec = createRecordingContext();
    bakeStatic(rec.ctx, elements, view);
    const strokes = draws(rec).filter(
      (d) => d.call.name === "stroke" && d.state.props.get("strokeStyle") === palette.GOAL_UNLIT,
    );
    expect(goals).toHaveLength(6);
    expect(strokes).toHaveLength(6);
    strokes.forEach(({ state }, i) => {
      const goal = goals[i];
      expect(state.props.get("lineWidth")).toBe(0.045);
      expect(state.props.get("lineJoin")).toBe("round");
      const corners = state.path.filter((c) => c.name === "moveTo" || c.name === "lineTo");
      expect(corners.map((c) => c.args)).toEqual(
        Array.from(goal?.xs ?? [], (x, k) => [x, goal?.ys[k]]),
      );
      expect(state.path.at(-1)?.name).toBe("closePath");
    });
    expect([...rec.sets("strokeStyle")].map((e) => e.value)).not.toContain(palette.GOAL_LIT);
  });

  it("strokes an open lens that no element draws in its UNLIT color at its lineWidth, then rims its upper-left quarter", () => {
    const lens = roundLens(false);
    const rec = createRecordingContext();
    drawUnlitLenses(rec.ctx, [lens]);
    const body = unlitStrokes(rec, lens)[0];
    expect(body).toBeDefined();
    if (!body) return;
    expect(body.state.props.get("lineWidth")).toBe(0.035);
    const rim = rimsAfter(rec, body.index)[0];
    expect(rim).toBeDefined();
    if (!rim) return;
    const segs = segmentsOf(rim.state.path);
    expect(segs.length).toBeGreaterThan(0);
    for (const [ax, ay, bx, by] of segs) {
      expect((ax + bx) / 2).toBeLessThan(1);
      expect((ay + by) / 2).toBeLessThan(3);
    }
    expect(rec.ctx.globalAlpha).toBe(1);
    expect(rec.ctx.globalCompositeOperation).toBe("source-over");
  });
});

/**
 * The stars (phase 9, D-26, UI-05). In a small window a bright star was as large as the
 * ball's own glint, so the ones on the playfield are quieter. The sky is the same sky.
 */
describe("bakeStatic stars, quiet inside the cabinet (phase 9, D-26, UI-05)", () => {
  interface Star {
    readonly x: number;
    readonly y: number;
    readonly r: number;
    readonly alpha: number;
  }

  /** The stars as they were before phase 9: four draws each, in this order. */
  function oldStars(w: number, h: number): Star[] {
    const rng = mulberry32(STARFIELD_SEED);
    return Array.from({ length: STAR_COUNT }, () => ({
      x: rng() * w,
      y: rng() * h,
      r: 0.5 + rng() * 1.1,
      alpha: 0.35 + rng() * 0.65,
    }));
  }

  it.each([
    [1440, 900, 1],
    [345, 700, 1],
    [812, 375, 1],
    [345, 700, 3],
  ])("in a window of %i x %i at dpr %i", (width, height, dpr) => {
    const v = computeView(tableBounds(elements), width, height, dpr);
    const rec = createRecordingContext();
    bakeStatic(rec.ctx, elements, v);
    const stars = draws(rec).filter(
      (d) => d.call.name === "fill" && d.state.props.get("fillStyle") === STAR,
    );
    const old = oldStars(v.backingW, v.backingH);
    expect(stars).toHaveLength(220);
    expect(old).toHaveLength(220);
    const ballPx = BALL_RADIUS_M * v.scale;
    let inside = 0;
    stars.forEach((star, i) => {
      const [x, y, r] = (star.state.path[0]?.args ?? []) as number[];
      const alpha = star.state.props.get("globalAlpha") as number;
      const was = old[i];
      if (!was || x === undefined || y === undefined || r === undefined) throw new Error("no star");
      expect([x, y]).toEqual([was.x, was.y]);
      const xM = (x - v.offX) / v.scale;
      const yM = (y - v.offY) / v.scale;
      if (xM >= 0 && xM <= WIDTH_M && yM >= 0 && yM <= HEIGHT_M) {
        inside++;
        expect(alpha).toBeCloseTo(0.45 * was.alpha, 12);
        expect(alpha).toBeLessThanOrEqual(0.45);
        expect(r).toBeCloseTo(Math.max(0.5, Math.min(was.r, 0.12 * ballPx)), 12);
      } else {
        expect([r, alpha]).toEqual([was.r, was.alpha]);
      }
    });
    // Both kinds must be there, or half of this test compares nothing.
    expect(inside).toBeGreaterThan(100);
    expect(220 - inside).toBeGreaterThan(10);
  });
});

/** The [ax, ay, bx, by] quads of every segment of `el` other than its kick face, in segment order. */
function passiveQuads(el: ResolvedElement): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  el.segments.forEach((s, i) => {
    if (i !== el.kickFace) out.push([s.a.x, s.a.y, s.b.x, s.b.y]);
  });
  return out;
}

/** Every SLING_RIM stroke of the bake. */
function slingRims(rec: Recorder): DrawCall[] {
  return draws(rec).filter(
    (d) => d.call.name === "stroke" && d.state.props.get("strokeStyle") === SLING_RIM,
  );
}

/** The SLING_RIM stroke whose path is exactly `el`'s passive faces. */
function rimOf(rec: Recorder, el: ResolvedElement): DrawCall | undefined {
  const want = passiveQuads(el);
  return slingRims(rec).find((d) => {
    const got = segmentsOf(d.state.path);
    return got.length === want.length && got.every((q, i) => q.every((v, j) => v === want[i]?.[j]));
  });
}

describe("bakeStatic slingshot rim (06.4; ELEM-02, RND-01)", () => {
  it("strokes exactly one SLING_RIM path per slingshot", () => {
    const slings = ofKind("slingshot");
    expect(slings.length).toBe(2);
    const { rec } = bake();
    expect(slingRims(rec).length).toBe(2);
    for (const el of slings) {
      expect(rimOf(rec, el), `element ${el.id}`).toBeDefined();
    }
  });

  it("draws each rim after its SLING_BODY fill, at SLING_RIM_LINE_M in world space, over every non-kick face only", () => {
    const { rec } = bake();
    for (const el of ofKind("slingshot")) {
      const body = drawsOf(rec, el, "fill").filter(
        (d) => d.state.props.get("fillStyle") === SLING_BODY,
      );
      expect(body.length, `element ${el.id}`).toBe(1);
      const rim = rimOf(rec, el);
      expect(rim, `element ${el.id}`).toBeDefined();
      const fill = body[0];
      if (!rim || !fill) return;
      expect(rim.index, `element ${el.id}`).toBeGreaterThan(fill.index);
      expect(rim.state.props.get("lineWidth"), `element ${el.id}`).toBe(SLING_RIM_LINE_M);
      expect([...rim.state.transform], `element ${el.id}`).toEqual([...WORLD]);
      const quads = segmentsOf(rim.state.path);
      expect(quads, `element ${el.id}`).toEqual(passiveQuads(el));
      expect(quads.length, `element ${el.id}`).toBe(el.segments.length - 1);
      const kick = el.kickFace === null ? undefined : el.segments[el.kickFace];
      expect(kick, `element ${el.id}`).toBeDefined();
      if (!kick) return;
      for (const q of quads) {
        expect(q, `element ${el.id}`).not.toEqual([kick.a.x, kick.a.y, kick.b.x, kick.b.y]);
      }
    }
  });

  it("draws the amber kick-face rubber right after each rim (rim under rubber)", () => {
    const { rec } = bake();
    const all = draws(rec);
    for (const el of ofKind("slingshot")) {
      const rim = rimOf(rec, el);
      expect(rim, `element ${el.id}`).toBeDefined();
      if (!rim) return;
      const next = all[all.findIndex((d) => d.index === rim.index) + 1];
      expect(next, `element ${el.id}`).toBeDefined();
      if (!next) return;
      expect(next.call.name, `element ${el.id}`).toBe("stroke");
      expect(next.state.props.get("strokeStyle"), `element ${el.id}`).toBe(SLING_RUBBER);
      expect(next.state.props.get("lineWidth"), `element ${el.id}`).toBe(RUBBER_LINE_M);
    }
  });
});

describe("SLING_RIM contrast and meaning (06.4; ELEM-02)", () => {
  it("clears 3:1 against both background gradient stops", () => {
    expect(contrast(SLING_RIM, BG_TOP)).toBeGreaterThanOrEqual(3);
    expect(contrast(SLING_RIM, BG_BOTTOM)).toBeGreaterThanOrEqual(3);
  });

  it("clears 3:1 against the sling's own SLING_BODY fill", () => {
    expect(contrast(SLING_RIM, SLING_BODY)).toBeGreaterThanOrEqual(3);
  });

  it("stays below the amber rubber, so the kick face is the brightest sling edge", () => {
    expect(contrast(SLING_RIM, BG_BOTTOM)).toBeLessThan(contrast(SLING_RUBBER, BG_BOTTOM));
  });

  it("control: today's unstroked SLING_BODY edge is under 3:1, so the helper tells the two apart", () => {
    expect(contrast(SLING_BODY, BG_BOTTOM)).toBeLessThan(3);
  });

  it("is a color no other palette export uses (one meaning per color)", () => {
    const rim = SLING_RIM.toLowerCase();
    const clashes = Object.entries(palette)
      .filter(([k, v]) => k !== "SLING_RIM" && typeof v === "string")
      .filter(([, v]) => (v as string).toLowerCase() === rim)
      .map(([k]) => k);
    expect(clashes).toEqual([]);
  });
});

describe("the ball save's unlit bar can be seen (phase 9, D-26, UI-02)", () => {
  /** The lightest background on the playfield, measured in the baked layer. */
  const LIGHTEST = "#151f43";

  it("stands out from the lightest background by at least 2.1:1", () => {
    expect(contrast(SAVE_UNLIT, LIGHTEST)).toBeGreaterThanOrEqual(2.1);
  });

  it("cannot be mistaken for the lit bar, which is at least 2.5:1 brighter", () => {
    expect(contrast(SAVE_LIT, SAVE_UNLIT)).toBeGreaterThanOrEqual(2.5);
  });
});

/**
 * These ratios show that the outline exists on every surface the ball touches.
 * They do not show that a player can follow the ball: the user judges that.
 */
describe("ball outline contrast and meaning (BALL-06)", () => {
  /** What the ball is seen against: the playfield, the bats, the walls and the rubber. */
  const SURFACES = {
    BG_TOP,
    BG_BOTTOM,
    FLIPPER_BODY,
    FLIPPER_EDGE,
    WALL,
    CHUTE,
    SLING_RUBBER,
    BUMPER_RING,
  };

  it("the bright rim clears 3:1 against both background gradient stops", () => {
    expect(contrast(BALL_RIM, BG_TOP)).toBeGreaterThanOrEqual(3);
    expect(contrast(BALL_RIM, BG_BOTTOM)).toBeGreaterThanOrEqual(3);
  });

  it("the dark line clears 3:1 against the bats, the walls and the rim beside it", () => {
    for (const [name, color] of Object.entries({
      FLIPPER_BODY,
      FLIPPER_EDGE,
      WALL,
      CHUTE,
      BALL_RIM,
    })) {
      expect(contrast(BALL_OUTLINE, color), name).toBeGreaterThanOrEqual(3);
    }
  });

  it("at least one of the two strokes clears 3:1 on every surface", () => {
    for (const [name, color] of Object.entries(SURFACES)) {
      const best = Math.max(contrast(BALL_RIM, color), contrast(BALL_OUTLINE, color));
      expect(best, name).toBeGreaterThanOrEqual(3);
    }
  });

  it("control: the ball's own white on a bat is under 3:1, which is why the outline exists", () => {
    expect(contrast(BALL_CORE, FLIPPER_BODY)).toBeLessThan(3);
  });

  it("uses two colors no other palette export uses (one meaning per color)", () => {
    for (const name of ["BALL_RIM", "BALL_OUTLINE"] as const) {
      const clashes = Object.entries(palette)
        .filter(([k, v]) => k !== name && typeof v === "string")
        .filter(([, v]) => (v as string).toLowerCase() === palette[name].toLowerCase())
        .map(([k]) => k);
      expect(clashes, name).toEqual([]);
    }
  });
});
