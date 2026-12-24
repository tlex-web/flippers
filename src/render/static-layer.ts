/**
 * Static playfield bake (RND-01/RND-02, research Pattern 2). Everything that
 * never moves is drawn once per resize into an offscreen layer of the backing
 * size, and the live frame blits it with one `drawImage` at identity.
 *
 * Draw order: at identity, the space background gradient, two nebula clouds and
 * a seeded starfield (identical on every load, quieter inside the cabinet); then, in
 * world meters, a "lighter" light pool over the lower-center play area and every
 * non-mount table element by kind, each bumper, slingshot and wall preceded by its own
 * down-right drop shadow (PLSH-03, D-20), and each slingshot gets a slate rim
 * on its passive faces under the amber kick-face rubber (06.4); then every
 * unlit lamp lens from `buildLampShapes` with its faint specular rim (D-21; none on
 * a closed ring); last, back at identity, the vignette over the whole backing.
 * Flipper mounts are skipped: the bats are drawn live. Of the spinner only the axle is
 * baked (09-08), of a drop target only the slot it leaves (09-14), and of the saucer the cup
 * without its ball (09-19).
 * `shadowBlur` is used only here (bake time, D-24) and is reset to 0 before
 * returning. Pure geometry and gradients, no assets.
 */

import { mulberry32 } from "../harness/prng";
import { deriveKickFace } from "../game/reactive-elements";
import { BALL_RADIUS_M } from "../physics/constants";
import type { ResolvedElement } from "../table/resolve";
import {
  buildLampShapes,
  SAUCER_HOLE_M,
  SAUCER_RING_M,
  SAUCER_RING_WIDTH_M,
  type LampShape,
} from "./lamps";
import {
  BG_BOTTOM,
  BG_TOP,
  BUMPER_BODY,
  BUMPER_CAP,
  BUMPER_RING,
  CHUTE,
  DRAIN,
  DROP_SHADOW,
  LAMP_RIM,
  LANE,
  LIGHT_POOL,
  LIGHT_POOL_FADE,
  NEBULA_TEAL,
  NEBULA_TEAL_FADE,
  NEBULA_VIOLET,
  NEBULA_VIOLET_FADE,
  ROLLOVER_UNLIT,
  RUBBER_LINE_M,
  SAUCER_HOLE,
  SAUCER_UNLIT,
  SENSOR_LINE_M,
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
  WALL_GLOW_LINE_M,
  WALL_LINE_M,
} from "./palette";
import {
  METER_MARGIN_X_M,
  PULLBACK_MARGIN_Y_M,
  tableBounds,
  type ViewTransform,
} from "./view-transform";

/** One offscreen drawing surface. */
export interface Layer {
  readonly canvas: CanvasImageSource;
  readonly ctx: CanvasRenderingContext2D;
}

/** Creates offscreen layers (a DOM canvas in production, a recorder in tests). */
export interface LayerFactory {
  create(width: number, height: number): Layer;
}

/** Seed of the starfield PRNG, so the sky is identical on every load. */
export const STARFIELD_SEED = 0x05f1a5;

/** Number of background stars. */
export const STAR_COUNT = 220;

/** Star radius range (device px). */
const STAR_MIN_PX = 0.5;
const STAR_SPAN_PX = 1.1;

/** Star alpha range. */
const STAR_MIN_ALPHA = 0.35;
const STAR_SPAN_ALPHA = 0.65;

/**
 * Stars inside the cabinet are quieter, so that none looks like a ball (phase 9, UI-05):
 * this share of their alpha, and a radius of at most this share of the drawn ball's.
 */
const STAR_INSIDE_ALPHA = 0.45;
const STAR_INSIDE_BALL_SHARE = 0.12;

/** Alpha of the chute and drain glow pass (the wall glow carries its own alpha). */
const GLOW_PASS_ALPHA = 0.22;

/** Alpha of the dim lane inserts. */
const LANE_ALPHA = 0.55;

/** Bake-time bumper glow radius (meters, converted to device px for shadowBlur). */
const BUMPER_GLOW_M = 0.06;

/** Light pool center and radius (meters): the lower-center play area (UI-SPEC Depth). */
const LIGHT_POOL_X_M = 1.45;
const LIGHT_POOL_Y_M = 4.6;
const LIGHT_POOL_R_M = 2.6;

/** Bumper and sling drop-shadow offset and bake-time blur (meters, down-right). */
const SOLID_SHADOW_DX_M = 0.04;
const SOLID_SHADOW_DY_M = 0.06;
const SOLID_SHADOW_BLUR_M = 0.04;

/** Wall drop-shadow stroke offset and width (meters, down-right). */
const WALL_SHADOW_DX_M = 0.02;
const WALL_SHADOW_DY_M = 0.03;
const WALL_SHADOW_LINE_M = 0.04;

/** Specular rim stroke width on every unlit lens (meters, UI-SPEC lens look). */
const LENS_RIM_LINE_M = 0.008;

/** Up-table offset of a rollover's rim line from its sensor stroke (meters). */
const STROKE_RIM_DY_M = 0.012;

/**
 * The spinner's axle (09-UI-SPEC, "3. Spinner"): its alpha and line width (m), the dot at
 * each end (m), and how far inside the ends of the element's line the dots are (m).
 */
const AXLE_ALPHA = 0.5;
const AXLE_LINE_M = 0.012;
const AXLE_DOT_M = 0.018;
const AXLE_INSET_M = 0.02;

/**
 * The guide wall above the drop bank (`DROP_BANK_ELEMENTS`). It alone is filled, up to the
 * cabinet, so that it reads as a thick piece of that wall (09-UI-SPEC, "1. Guide wall").
 */
const GUIDE_WALL_ID = 160;

/** Width of the rim inside a drop target's slot (m, 09-UI-SPEC "2. Drop targets"). */
const SLOT_RIM_M = 0.014;

/** Vignette clear radius as a fraction of the backing half-diagonal. */
const VIGNETTE_INNER = 0.5;

const TAU = Math.PI * 2;

/**
 * Trace an element's outline as the current path: a full circle for circle
 * elements, else its polyline (closed for loops). Shared with the live frame's
 * lit-rollover pass; allocation-free.
 */
export function traceElement(ctx: CanvasRenderingContext2D, el: ResolvedElement): void {
  ctx.beginPath();
  if (el.circle) {
    const c = el.circle;
    ctx.arc(c.center.x, c.center.y, c.radius, 0, TAU);
    return;
  }
  const v = el.vertices;
  const first = v[0];
  if (!first) return;
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < v.length; i++) {
    const p = v[i];
    if (p) ctx.lineTo(p.x, p.y);
  }
  if (el.loop) ctx.closePath();
}

/** Two-pass neon stroke of the current path: a wide glow, then the thin bright line. */
function neon(
  ctx: CanvasRenderingContext2D,
  glow: string,
  glowAlpha: number,
  line: string,
  lineWidth: number,
): void {
  ctx.globalAlpha = glowAlpha;
  ctx.strokeStyle = glow;
  ctx.lineWidth = WALL_GLOW_LINE_M;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = line;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  elements: readonly ResolvedElement[],
  view: ViewTransform,
): void {
  const w = view.backingW;
  const h = view.backingH;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, BG_TOP);
  bg.addColorStop(1, BG_BOTTOM);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const big = Math.max(w, h);
  const violet = ctx.createRadialGradient(w * 0.28, h * 0.22, 0, w * 0.28, h * 0.22, big * 0.55);
  violet.addColorStop(0, NEBULA_VIOLET);
  violet.addColorStop(1, NEBULA_VIOLET_FADE);
  ctx.fillStyle = violet;
  ctx.fillRect(0, 0, w, h);

  const teal = ctx.createRadialGradient(w * 0.78, h * 0.7, 0, w * 0.78, h * 0.7, big * 0.45);
  teal.addColorStop(0, NEBULA_TEAL);
  teal.addColorStop(1, NEBULA_TEAL_FADE);
  ctx.fillStyle = teal;
  ctx.fillRect(0, 0, w, h);

  // The cabinet in device px: the table's box without its margins for meter and plunger.
  const b = tableBounds(elements);
  const left = view.offX + b.minX * view.scale;
  const top = view.offY + b.minY * view.scale;
  const right = view.offX + (b.maxX - METER_MARGIN_X_M) * view.scale;
  const bottom = view.offY + (b.maxY - PULLBACK_MARGIN_Y_M) * view.scale;
  const maxInside = Math.max(STAR_MIN_PX, STAR_INSIDE_BALL_SHARE * BALL_RADIUS_M * view.scale);

  const rng = mulberry32(STARFIELD_SEED);
  ctx.fillStyle = STAR;
  for (let i = 0; i < STAR_COUNT; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = STAR_MIN_PX + rng() * STAR_SPAN_PX;
    const alpha = STAR_MIN_ALPHA + rng() * STAR_SPAN_ALPHA;
    const inside = x >= left && x <= right && y >= top && y <= bottom;
    ctx.globalAlpha = inside ? alpha * STAR_INSIDE_ALPHA : alpha;
    ctx.beginPath();
    ctx.arc(x, y, inside ? Math.min(r, maxInside) : r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** World transform shifted by (dx, dy) meters. */
function setWorld(
  ctx: CanvasRenderingContext2D,
  view: ViewTransform,
  dx: number,
  dy: number,
): void {
  const s = view.scale;
  ctx.setTransform(s, 0, 0, s, view.offX + dx * s, view.offY + dy * s);
}

/** Additive radial falloff brightening the lower-center play area (world transform set). */
function drawLightPool(ctx: CanvasRenderingContext2D, elements: readonly ResolvedElement[]): void {
  const b = tableBounds(elements);
  const g = ctx.createRadialGradient(
    LIGHT_POOL_X_M,
    LIGHT_POOL_Y_M,
    0,
    LIGHT_POOL_X_M,
    LIGHT_POOL_Y_M,
    LIGHT_POOL_R_M,
  );
  g.addColorStop(0, LIGHT_POOL);
  g.addColorStop(1, LIGHT_POOL_FADE);
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = g;
  ctx.fillRect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
  ctx.globalCompositeOperation = "source-over";
}

/**
 * Down-right drop shadow under one element, drawn before it. Bumpers and slings
 * fill their shape blurred; walls stroke their path. Leaves the world transform
 * set and shadowBlur at 0.
 */
function drawDropShadow(
  ctx: CanvasRenderingContext2D,
  el: ResolvedElement,
  view: ViewTransform,
): void {
  if (el.kind === "wall") {
    setWorld(ctx, view, WALL_SHADOW_DX_M, WALL_SHADOW_DY_M);
    traceElement(ctx, el);
    ctx.strokeStyle = DROP_SHADOW;
    ctx.lineWidth = WALL_SHADOW_LINE_M;
    ctx.stroke();
  } else {
    setWorld(ctx, view, SOLID_SHADOW_DX_M, SOLID_SHADOW_DY_M);
    ctx.shadowColor = DROP_SHADOW;
    ctx.shadowBlur = SOLID_SHADOW_BLUR_M * view.scale;
    traceElement(ctx, el);
    ctx.fillStyle = DROP_SHADOW;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  setWorld(ctx, view, 0, 0);
}

/** Darkened corners over the whole backing, at identity. */
function drawVignette(ctx: CanvasRenderingContext2D, view: ViewTransform): void {
  const w = view.backingW;
  const h = view.backingH;
  const cx = w / 2;
  const cy = h / 2;
  const half = Math.hypot(w, h) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const g = ctx.createRadialGradient(cx, cy, half * VIGNETTE_INNER, cx, cy, half);
  g.addColorStop(0, VIGNETTE_CLEAR);
  g.addColorStop(1, VIGNETTE_EDGE);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function drawBumper(ctx: CanvasRenderingContext2D, el: ResolvedElement, view: ViewTransform): void {
  const c = el.circle;
  if (!c) return;
  const cx = c.center.x;
  const cy = c.center.y;
  const r = c.radius;
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  g.addColorStop(0, BUMPER_CAP);
  g.addColorStop(1, BUMPER_BODY);
  ctx.shadowColor = BUMPER_CAP;
  ctx.shadowBlur = BUMPER_GLOW_M * view.scale;
  traceElement(ctx, el);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = BUMPER_RING;
  ctx.lineWidth = RUBBER_LINE_M;
  ctx.stroke();
}

function drawSlingshot(ctx: CanvasRenderingContext2D, el: ResolvedElement): void {
  traceElement(ctx, el);
  ctx.fillStyle = SLING_BODY;
  ctx.fill();
  // Passive-face rim (06.4): every segment but the kick face, under the rubber.
  ctx.beginPath();
  for (let i = 0; i < el.segments.length; i++) {
    if (i === el.kickFace) continue;
    const s = el.segments[i];
    if (!s) continue;
    ctx.moveTo(s.a.x, s.a.y);
    ctx.lineTo(s.b.x, s.b.y);
  }
  ctx.strokeStyle = SLING_RIM;
  ctx.lineWidth = SLING_RIM_LINE_M;
  ctx.stroke();
  const face = deriveKickFace(el);
  if (!face) return;
  ctx.beginPath();
  ctx.moveTo(face.ax, face.ay);
  ctx.lineTo(face.bx, face.by);
  ctx.strokeStyle = SLING_RUBBER;
  ctx.lineWidth = RUBBER_LINE_M;
  ctx.stroke();
}

/**
 * The axle the spinner's plate turns on. Balls pass under it, so it is a dim line with a dot
 * at each end, without a bracket and without a shadow. The plate itself is drawn live.
 */
function drawAxle(ctx: CanvasRenderingContext2D, el: ResolvedElement): void {
  const [a, b] = el.vertices;
  if (!a || !b) return;
  const left = Math.min(a.x, b.x) + AXLE_INSET_M;
  const right = Math.max(a.x, b.x) - AXLE_INSET_M;
  ctx.globalAlpha = AXLE_ALPHA;
  ctx.beginPath();
  ctx.moveTo(left + AXLE_DOT_M, a.y);
  ctx.lineTo(right - AXLE_DOT_M, a.y);
  ctx.strokeStyle = SPINNER_PLATE;
  ctx.lineWidth = AXLE_LINE_M;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(left, a.y, AXLE_DOT_M, 0, TAU);
  ctx.arc(right, a.y, AXLE_DOT_M, 0, TAU);
  ctx.fillStyle = SPINNER_PLATE;
  ctx.fill();
  ctx.globalAlpha = 1;
}

/**
 * The slot of a drop target: the outline of the target, dark, with a rim along its three free
 * sides. It is always there, and a standing target covers it. The rim is a line of twice its
 * width of which the clip keeps the inner half, so nothing shows beyond the target's front.
 */
function drawSlot(ctx: CanvasRenderingContext2D, el: ResolvedElement): void {
  traceElement(ctx, el);
  ctx.fillStyle = TARGET_SLOT;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = TARGET_SLOT_RIM;
  ctx.lineWidth = 2 * SLOT_RIM_M;
  ctx.stroke();
  ctx.restore();
}

/** The saucer's cup: a flat dark hole, and the ring around it, unlit. */
function drawCup(ctx: CanvasRenderingContext2D, el: ResolvedElement): void {
  const at = el.circle?.center;
  if (!at) return;
  ctx.beginPath();
  ctx.arc(at.x, at.y, SAUCER_HOLE_M, 0, TAU);
  ctx.fillStyle = SAUCER_HOLE;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(at.x, at.y, SAUCER_RING_M, 0, TAU);
  ctx.strokeStyle = SAUCER_UNLIT;
  ctx.lineWidth = SAUCER_RING_WIDTH_M;
  ctx.stroke();
}

/** Trace a lens outline as the current path (closed for fill and ring lenses). */
function traceLens(ctx: CanvasRenderingContext2D, s: LampShape, dy: number): void {
  ctx.beginPath();
  const xs = s.xs;
  const ys = s.ys;
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i] ?? 0;
    const y = (ys[i] ?? 0) + dy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  if (s.closed) ctx.closePath();
}

/**
 * Trace a filled lens's specular rim: each outline edge whose midpoint lies in
 * the upper-left half (dx + dy < 0 from the lens center) and whose outward
 * normal faces up-left, so the rim catches the light only where the plastic's
 * top-left edge would.
 */
function traceFillRim(ctx: CanvasRenderingContext2D, s: LampShape): void {
  const xs = s.xs;
  const ys = s.ys;
  const n = xs.length;
  let area2 = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area2 += (xs[i] ?? 0) * (ys[j] ?? 0) - (xs[j] ?? 0) * (ys[i] ?? 0);
  }
  const orient = area2 >= 0 ? 1 : -1;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = xs[i] ?? 0;
    const ay = ys[i] ?? 0;
    const bx = xs[j] ?? 0;
    const by = ys[j] ?? 0;
    if ((ax + bx) / 2 - s.cx + ((ay + by) / 2 - s.cy) >= 0) continue;
    // Outward normal of edge (ex, ey): (ey, -ex) for a positive orientation.
    const nx = orient * (by - ay);
    const ny = -orient * (bx - ax);
    if (nx + ny >= 0) continue;
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
  }
}

/** Trace the upper-left quarter of an open stroke lens: edges whose midpoint is above-left of center. */
function traceStrokeRim(ctx: CanvasRenderingContext2D, s: LampShape): void {
  const xs = s.xs;
  const ys = s.ys;
  ctx.beginPath();
  for (let i = 0; i + 1 < xs.length; i++) {
    const ax = xs[i] ?? 0;
    const ay = ys[i] ?? 0;
    const bx = xs[i + 1] ?? 0;
    const by = ys[i + 1] ?? 0;
    if ((ax + bx) / 2 >= s.cx || (ay + by) / 2 >= s.cy) continue;
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
  }
}

/**
 * Bake every unlit lamp lens and its LAMP_RIM specular rim (D-21), generically
 * over the lamp shape table, in the current transform (world meters):
 * - fill lenses (chevrons, arrows): the polygon in its unlit color, then the
 *   rim over its upper-left outer edges;
 * - stroke lenses the element pass does not draw (the 06-10 save ring class):
 *   the path in its unlit color at its lineWidth, then, on an open one only, the
 *   rim over its upper-left quarter (phase 9, UI-04);
 * - element-drawn stroke lenses (the rollovers, already stroked ROLLOVER_UNLIT
 *   by the element pass): only a rim line STROKE_RIM_DY_M up-table.
 * A new row in the shape table is baked here with no edit. Leaves globalAlpha
 * 1 and source-over.
 */
export function drawUnlitLenses(ctx: CanvasRenderingContext2D, shapes: readonly LampShape[]): void {
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  for (const s of shapes) {
    if (s.style === "fill") {
      traceLens(ctx, s, 0);
      ctx.fillStyle = s.unlit;
      ctx.fill();
      traceFillRim(ctx, s);
    } else if (!s.elementDrawn) {
      traceLens(ctx, s, 0);
      ctx.strokeStyle = s.unlit;
      ctx.lineWidth = s.lineWidth;
      ctx.stroke();
      if (s.closed) continue;
      traceStrokeRim(ctx, s);
    } else {
      traceLens(ctx, s, -STROKE_RIM_DY_M);
    }
    ctx.strokeStyle = LAMP_RIM;
    ctx.lineWidth = LENS_RIM_LINE_M;
    ctx.stroke();
  }
}

/**
 * Bake the static playfield into `ctx` (a layer of the view's backing size) and
 * return the ids of the elements drawn, in draw order. Mounts are never baked.
 * `lampShapes` is the lamp table whose unlit lenses are baked; pass the one the
 * renderer already holds so there is one source for it (06-REVIEW IN-05). It
 * defaults to `buildLampShapes(elements)`.
 */
export function bakeStatic(
  ctx: CanvasRenderingContext2D,
  elements: readonly ResolvedElement[],
  view: ViewTransform,
  lampShapes: readonly LampShape[] = buildLampShapes(elements),
): readonly number[] {
  const drawn: number[] = [];
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.shadowBlur = 0;
  drawBackground(ctx, elements, view);

  setWorld(ctx, view, 0, 0);
  drawLightPool(ctx, elements);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const el of elements) {
    if (el.mount) continue;
    switch (el.kind) {
      case "wall":
        drawDropShadow(ctx, el, view);
        traceElement(ctx, el);
        if (el.id === GUIDE_WALL_ID) {
          // The open path fills up to a straight line along the cabinet.
          ctx.fillStyle = WALL_GLOW;
          ctx.fill();
        }
        neon(ctx, WALL_GLOW, 1, WALL, WALL_LINE_M);
        break;
      case "chute":
        traceElement(ctx, el);
        neon(ctx, CHUTE, GLOW_PASS_ALPHA, CHUTE, WALL_LINE_M);
        break;
      case "drain":
        traceElement(ctx, el);
        neon(ctx, DRAIN, GLOW_PASS_ALPHA, DRAIN, SENSOR_LINE_M);
        break;
      case "lane":
        traceElement(ctx, el);
        ctx.globalAlpha = LANE_ALPHA;
        ctx.strokeStyle = LANE;
        ctx.lineWidth = SENSOR_LINE_M;
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      case "rollover":
        traceElement(ctx, el);
        ctx.strokeStyle = ROLLOVER_UNLIT;
        ctx.lineWidth = RUBBER_LINE_M;
        ctx.stroke();
        break;
      case "bumper":
        drawDropShadow(ctx, el, view);
        drawBumper(ctx, el, view);
        break;
      case "slingshot":
        drawDropShadow(ctx, el, view);
        drawSlingshot(ctx, el);
        break;
      case "flipper":
        // A flipper element without a mount has nothing static to draw.
        continue;
      case "post":
        // The virtual center post (PLSH-07) rises and falls with the ball
        // save, so it is drawn live (06-10), never baked, and has no drop
        // shadow here.
        continue;
      case "target":
        drawSlot(ctx, el);
        break;
      case "spinner":
        drawAxle(ctx, el);
        break;
      case "saucer":
        drawCup(ctx, el);
        break;
      case "orbit":
        // Nothing solid is there, and the orbit lines are never drawn (09-UI-SPEC).
        continue;
      default: {
        const unknown: never = el.kind;
        throw new Error(`bakeStatic: unhandled element kind ${String(unknown)}`);
      }
    }
    drawn.push(el.id);
  }
  ctx.shadowBlur = 0;
  drawUnlitLenses(ctx, lampShapes);
  ctx.globalAlpha = 1;
  drawVignette(ctx, view);
  ctx.globalCompositeOperation = "source-over";
  return drawn;
}
