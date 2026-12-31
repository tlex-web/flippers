import { describe, it, expect } from "vitest";

import { Spinner } from "../game/spinner";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
} from "../harness/compose-game";
import { tableWithCup } from "../harness/saucer-bot";
import { BALL_RADIUS_M, FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallState } from "../physics/types";
import { FixedStepLoop } from "../sim/loop";
import {
  type Bar,
  type ElementKind,
  PLUNGER_REST,
  PLUNGER_ZONE,
  TABLE_SPEC,
  type TableSpec,
  V11_TABLE_SPEC,
} from "../table/spec";
import {
  CONTACT_FLASH_PEAK,
  FLASH_BUMPER as BUMPER_TIMING,
  FLASH_CUTOFF_TAUS,
  FLASH_EPS,
  FLASH_TARGET as TARGET_TIMING,
  FLASH_TIMING,
  FlashTracker,
  maxElementId,
} from "./flash";
import {
  buildLampShapes,
  LAMP_COUNT,
  LAMP_GOAL_ORBIT_740,
  LAMP_GOAL_ORBIT_741,
  LAMP_JACKPOT,
  LAMP_LOCK_LEFT,
  LAMP_LOCK_RIGHT,
  LAMP_ORBIT_740,
  LAMP_ORBIT_741,
  LAMP_ROLLOVER_401,
  LAMP_SAUCER,
  LAMP_SAVE,
  LAMP_SKILL_400,
  LAMP_SKILL_401,
  LAMP_SKILL_402,
  LAMP_SPINNER,
  LampTracker,
  type LampReader,
  type LampShape,
} from "./lamps";
import {
  EffectsTracker,
  JACKPOT_RING_LIFE_S,
  RING_LIFE_S,
  SAUCER_CATCH_RING_M,
  type EffectsReader,
} from "./effects";
import {
  GLINT_INLANE,
  GLINT_ORBIT,
  GLINT_TARGET,
  GLINT_ROLLOVER,
  GLINT_SKILL,
  MOTE_INLANE,
  MOTE_ORBIT,
  MOTE_TARGET,
  MOTE_RADIUS_M,
  MOTE_ROLLOVER,
  MOTE_SKILL,
  ParticlePool,
  RING,
  RING_BALL,
  RING_JACKPOT,
  RING_SAUCER,
  SPARK_BUMPER,
  SPARK_SAUCER,
  SPARK_SAVE,
  SPARK_SLING,
  SPARK_TARGET,
} from "./particles";
import {
  BALL_GLINT,
  BALL_EDGE,
  BALL_OUTLINE,
  BALL_OUTLINE_MIN_PX,
  BALL_OUTLINE_SHARE,
  BALL_RIM,
  BALL_RIM_MIN_PX,
  BALL_RIM_SHARE,
  BG_BOTTOM,
  DAWN_LIT,
  FIRST_LIT,
  FLASH_BUMPER,
  FLASH_FLIPPER,
  FLASH_SENSOR,
  FLASH_TARGET,
  FLASH_WALL,
  INLANE_LIT,
  GOAL_LIT,
  LAMP_HOTSPOT,
  ORBIT_LIT,
  ORBIT_UNLIT,
  PLUNGER,
  ROLLOVER_LIT,
  RUBBER_LINE_M,
  SAUCER_HOLE,
  SAUCER_LIT,
  SAUCER_UNLIT,
  SAUCER_WAVE,
  SAVE_LIT,
  SKILL_LIT,
  SLING_RUBBER,
  SPINNER_COIL,
  SPINNER_PLATE,
  TARGET_BODY,
  TARGET_FACE,
  TARGET_SLOT,
  TARGET_SLOT_RIM,
} from "./palette";
import {
  HALO_SCALE,
  SENSOR_HALO_M,
  SHADOW_OFFSET_X_M,
  SHADOW_OFFSET_Y_M,
  SHADOW_RADIUS_M,
  STAR_GLINT_M,
} from "./sprites";
import { interpolateBalls, type MutableBall } from "./interpolate";
import { MovingParts, targetDropPose, targetRisePose } from "./moving-parts";
import { ShakeTracker, type ShakeOut } from "./shake";
import { bakeStatic } from "./static-layer";
import { TableRenderer, type CanvasTarget, type RenderFrame } from "./table-renderer";
import {
  createRecordingContext,
  GradientStub,
  RecordingLayerFactory,
  type CallEntry,
  type Recorder,
} from "./test/recording-context";
import {
  computeView,
  METER_GAP_M,
  PULLBACK_M,
  tableBounds,
  type ViewTransform,
} from "./view-transform";

/**
 * RND-02 frame contract (plan 05-02 Task 2, research Pitfalls 3-4, T-05-08):
 * the static layer is baked once per resize and blitted with one drawImage at
 * identity; draw() creates no gradient, never raises shadowBlur, paints no text
 * (D-01) and leaves globalAlpha 1 and source-over behind it. Driven over a real
 * PlanckWorld on TABLE_SPEC so the drawn geometry is the collider geometry.
 *
 * Re-pinned by plan 06-02 (PLSH-03): resize also bakes one ball-shadow sprite,
 * and each frame stamps it once per ball between the bats and the balls.
 *
 * Re-pinned by plan 06-03 (PLSH-04): resize also bakes one lamp halo per
 * distinct lit color in the lamp shape table (after the shadow), and the lamp
 * pass replaces the Phase-5 lit-rollover stroke as the first live pass.
 *
 * Re-pinned by plan 06-09 (PLSH-01, D-17): every frame fills BG_BOTTOM over the
 * backing at identity before the static blit, and the blit and every world
 * transform carry the sampled shake offset (zero under reducedMotion).
 */

/** Halo sprites baked per resize: one bumper halo and one sensor halo (05-04). */
const HALO_LAYERS = 2;

/** Ball-shadow sprites baked per resize (06-02, D-20). */
const SHADOW_LAYERS = 1;

/** The lamp shape table for TABLE_SPEC, and its distinct lit colors in table order (06-03). */
const LAMP_SHAPES: readonly LampShape[] = buildLampShapes(
  new PlanckWorld({ table: TABLE_SPEC }).getElements(),
);
const LAMP_COLORS: readonly string[] = [...new Set(LAMP_SHAPES.map((s) => s.lit))];

/** Lamp halo sprites baked per resize: one per distinct lit color (06-03, D-21). */
const LAMP_HALO_LAYERS = LAMP_COLORS.length;

/** The lit colors of the lamps whose lens is a picture, in table order. */
const BAKED_COLORS: readonly string[] = [
  ...new Set(LAMP_SHAPES.filter((s) => s.baked).map((s) => s.lit)),
];

/** Reward star sprites baked per resize: one per glint color, after the lamp halos (06-13, D-19). */
const STAR_LAYERS = 5;

/** The flash of the cabinet's outline (09-20). */
const OUTLINE_LAYERS = 1;

/** The lit lenses that are pictures: goals, both rings, suns, rays and stars (10-12, 11-08, 12-09). */
const LENS_LAYERS = LAMP_SHAPES.filter((s) => s.baked).length;

/**
 * Every layer one resize creates: the static layer, the halos, the shadow, the
 * lamp halos, the reward stars, the cabinet's flash and the baked lenses.
 */
const LAYERS_PER_RESIZE =
  1 + HALO_LAYERS + SHADOW_LAYERS + LAMP_HALO_LAYERS + STAR_LAYERS + OUTLINE_LAYERS + LENS_LAYERS;

/** Where one resize's reward stars end among its layers. */
const STARS_END = LAYERS_PER_RESIZE - LENS_LAYERS - OUTLINE_LAYERS;

/** Index of the ball-shadow sprite among one resize's layers (baked after the halos). */
const SHADOW_LAYER_INDEX = 1 + HALO_LAYERS;

interface Rig {
  readonly world: PlanckWorld;
  readonly canvas: CanvasTarget;
  readonly rec: Recorder;
  readonly layers: RecordingLayerFactory;
  readonly renderer: TableRenderer;
  readonly view: ViewTransform;
}

function makeRig(table: TableSpec = TABLE_SPEC): Rig {
  const world = new PlanckWorld({ table });
  const canvas: CanvasTarget = { width: 0, height: 0, style: { width: "", height: "" } };
  const rec = createRecordingContext();
  const layers = new RecordingLayerFactory();
  const renderer = new TableRenderer(canvas, rec.ctx, layers, world);
  const view = computeView(tableBounds(world.getElements()), 1280, 684, 1.5);
  renderer.resize(view);
  rec.clear();
  return { world, canvas, rec, layers, renderer, view };
}

function ball(x: number, y: number): BallState {
  return { id: 1, x, y, vx: 0, vy: 0, radius: BALL_RADIUS_M, angle: 0 };
}

function frameOf(world: PlanckWorld, extra?: Partial<RenderFrame>): RenderFrame {
  return {
    balls: [ball(1.2, 3.4)],
    flipperAngles: world.getFlippers().map((f) => f.angle),
    plungerCharge: 0.5,
    flash: null,
    alpha: 0,
    ...extra,
  };
}

function callsOf(rec: Recorder): CallEntry[] {
  return rec.log.filter((e): e is CallEntry => e.kind === "call");
}

function isWorldTransform(c: CallEntry, view: ViewTransform): boolean {
  return (
    c.name === "setTransform" &&
    c.args[0] === view.scale &&
    c.args[1] === 0 &&
    c.args[2] === 0 &&
    c.args[3] === view.scale &&
    c.args[4] === view.offX &&
    c.args[5] === view.offY
  );
}

/** Run `n` draws, returning each frame's log on its own (the log is cleared between frames). */
function drawFrames(rig: Rig, n: number, frame: RenderFrame): CallEntry[][] {
  const out: CallEntry[][] = [];
  for (let i = 0; i < n; i++) {
    rig.rec.clear();
    rig.renderer.draw(frame);
    out.push(callsOf(rig.rec));
  }
  return out;
}

describe("TableRenderer frame contract (RND-02)", () => {
  it("bakes once across ten draws: bakeCount 1 and no layer created by draw()", () => {
    const rig = makeRig();
    // One static layer plus the halo and shadow sprites, all created by resize().
    const atResize = rig.layers.createCount;
    expect(atResize).toBe(LAYERS_PER_RESIZE);
    drawFrames(rig, 10, frameOf(rig.world));
    expect(rig.renderer.bakeCount).toBe(1);
    expect(rig.layers.createCount).toBe(atResize);
  });

  it("starts every frame with an identity setTransform, a BG_BOTTOM fill over the backing, then exactly one drawImage of the static layer at (0, 0)", () => {
    const rig = makeRig();
    const layer = rig.layers.layers[0];
    expect(layer).toBeDefined();
    for (let i = 0; i < 10; i++) {
      rig.rec.clear();
      rig.renderer.draw(frameOf(rig.world));
      const first = rig.rec.log[0];
      expect(first).toEqual({ kind: "call", name: "setTransform", args: [1, 0, 0, 1, 0, 0] });
      const calls = callsOf(rig.rec);
      // Re-pinned by 06-09 (D-17): the backing is filled before the blit, so a
      // shaken blit never uncovers an edge strip; unshaken, the blit stays at (0, 0).
      expect(calls[1]).toEqual({
        kind: "call",
        name: "fillRect",
        args: [0, 0, rig.view.backingW, rig.view.backingH],
      });
      expect(calls[2]?.name).toBe("drawImage");
      expect(calls[2]?.args[0]).toBe(layer?.canvas);
      expect(calls[2]?.args.slice(1)).toEqual([0, 0]);
      // The static blit is the only drawImage of the static layer; the frame's
      // one ball adds exactly one shadow stamp.
      const draws = calls.filter((c) => c.name === "drawImage");
      expect(draws.filter((c) => c.args[0] === layer?.canvas)).toHaveLength(1);
      expect(draws).toHaveLength(1 + 1);
    }
  });

  it("creates no linear or radial gradient during ten draws", () => {
    const rig = makeRig();
    const frames = drawFrames(rig, 10, frameOf(rig.world));
    for (const calls of frames) {
      expect(calls.filter((c) => c.name === "createLinearGradient")).toHaveLength(0);
      expect(calls.filter((c) => c.name === "createRadialGradient")).toHaveLength(0);
    }
  });

  it("never sets shadowBlur above 0 during ten draws", () => {
    const rig = makeRig();
    for (let i = 0; i < 10; i++) {
      rig.rec.clear();
      rig.renderer.draw(frameOf(rig.world));
      const raised = rig.rec
        .sets("shadowBlur")
        .filter((s) => typeof s.value !== "number" || s.value > 0);
      expect(raised).toHaveLength(0);
    }
  });

  it("never calls fillText or strokeText (D-01: the canvas paints no text)", () => {
    const rig = makeRig();
    const frames = drawFrames(rig, 10, frameOf(rig.world));
    for (const calls of frames) {
      expect(calls.filter((c) => c.name === "fillText" || c.name === "strokeText")).toHaveLength(0);
    }
  });

  it("leaves globalAlpha 1 and globalCompositeOperation source-over after each draw", () => {
    const rig = makeRig();
    for (let i = 0; i < 10; i++) {
      // Stain the state as a leaking pass would, so the reset is what is proven.
      rig.rec.ctx.globalAlpha = 0.3;
      rig.rec.ctx.globalCompositeOperation = "lighter";
      rig.renderer.draw(frameOf(rig.world));
      expect(rig.rec.ctx.globalAlpha).toBe(1);
      expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
    }
  });

  it("translates a ball at (1.2, 3.4) to (1.2, 3.4) in world meters after the world setTransform", () => {
    const rig = makeRig();
    rig.renderer.draw(frameOf(rig.world, { balls: [ball(1.2, 3.4)] }));
    const calls = callsOf(rig.rec);
    const at = calls.findIndex(
      (c) => c.name === "translate" && c.args[0] === 1.2 && c.args[1] === 3.4,
    );
    expect(at).toBeGreaterThan(0);
    let lastTransform: CallEntry | undefined;
    for (let i = at - 1; i >= 0; i--) {
      const c = calls[i];
      if (
        c &&
        (c.name === "setTransform" ||
          c.name === "translate" ||
          c.name === "rotate" ||
          c.name === "scale")
      ) {
        lastTransform = c;
        break;
      }
    }
    expect(lastTransform).toBeDefined();
    expect(lastTransform && isWorldTransform(lastTransform, rig.view)).toBe(true);
  });

  it("a second resize sets the canvas to the new backing size and bakes again", () => {
    const rig = makeRig();
    expect(rig.canvas.width).toBe(rig.view.backingW);
    expect(rig.canvas.height).toBe(rig.view.backingH);
    const next = computeView(tableBounds(rig.world.getElements()), 1920, 1080, 2);
    expect(next.backingW).not.toBe(rig.view.backingW);
    rig.renderer.resize(next);
    expect(rig.canvas.width).toBe(next.backingW);
    expect(rig.canvas.height).toBe(next.backingH);
    expect(rig.canvas.style.width).toBe(`${next.cssW}px`);
    expect(rig.canvas.style.height).toBe(`${next.cssH}px`);
    expect(rig.renderer.bakeCount).toBe(2);
    expect(rig.layers.createCount).toBe(2 * LAYERS_PER_RESIZE);
  });

  it("a resize then two draws do not re-bake: bakeCount and createCount unchanged by draw()", () => {
    const rig = makeRig();
    const next = computeView(tableBounds(rig.world.getElements()), 1920, 1080, 2);
    rig.renderer.resize(next);
    const bakes = rig.renderer.bakeCount;
    const created = rig.layers.createCount;
    expect(bakes).toBe(2);
    rig.renderer.draw(frameOf(rig.world));
    rig.renderer.draw(frameOf(rig.world, { balls: [ball(1.2, 3.4), ball(2, 5)] }));
    expect(rig.renderer.bakeCount).toBe(bakes);
    expect(rig.layers.createCount).toBe(created);
  });
});

/** The ball-shadow sprite's canvas from the rig's first resize. */
function shadowCanvas(rig: Rig): unknown {
  return rig.layers.layers[SHADOW_LAYER_INDEX]?.canvas;
}

/** drawImage calls that stamp the ball-shadow sprite. */
function shadowDraws(rig: Rig): CallEntry[] {
  const shadow = shadowCanvas(rig);
  return rig.rec.calls("drawImage").filter((c) => c.args[0] === shadow);
}

describe("TableRenderer ball shadows (PLSH-03, D-20)", () => {
  it("bakes the shadow sprite at resize at 2 * SHADOW_RADIUS_M * scale device px", () => {
    const rig = makeRig();
    const layer = rig.layers.layers[SHADOW_LAYER_INDEX];
    expect(layer).toBeDefined();
    const n = Math.max(2, Math.round(2 * SHADOW_RADIUS_M * rig.view.scale));
    expect(layer?.width).toBe(n);
    expect(layer?.height).toBe(n);
    expect(SHADOW_RADIUS_M).toBeCloseTo(1.25 * BALL_RADIUS_M, 12);
  });

  it("a frame with N balls has the static blit plus N shadow stamps, each at ball + offset, sized 2 * SHADOW_RADIUS_M", () => {
    const rig = makeRig();
    const staticCanvas = rig.layers.layers[0]?.canvas;
    const cases: BallState[][] = [
      [],
      [ball(1.2, 3.4)],
      [ball(1.2, 3.4), ball(2.1, 5.3), ball(0.7, 1.9)],
    ];
    for (const balls of cases) {
      rig.rec.clear();
      rig.renderer.draw(frameOf(rig.world, { balls }));
      const draws = rig.rec.calls("drawImage");
      expect(draws.filter((c) => c.args[0] === staticCanvas)).toHaveLength(1);
      const shadows = shadowDraws(rig);
      expect(shadows).toHaveLength(balls.length);
      expect(draws).toHaveLength(1 + balls.length);
      const d = 2 * SHADOW_RADIUS_M;
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        const [x, y, w, h] = (shadows[i]?.args.slice(1) ?? []) as number[];
        expect(w).toBeCloseTo(d, 12);
        expect(h).toBeCloseTo(d, 12);
        expect((x ?? 0) + (w ?? 0) / 2).toBeCloseTo((b?.x ?? 0) + SHADOW_OFFSET_X_M, 12);
        expect((y ?? 0) + (h ?? 0) / 2).toBeCloseTo((b?.y ?? 0) + SHADOW_OFFSET_Y_M, 12);
      }
    }
  });

  it("sits 0.3 radii right of and 0.45 radii below the ball at every ball size, as in v1.0", () => {
    const rig = makeRig();
    rig.renderer.draw(frameOf(rig.world, { balls: [ball(1.2, 3.4)] }));
    const [x, y, w, h] = (shadowDraws(rig)[0]?.args.slice(1) ?? []) as number[];
    expect(((x ?? 0) + (w ?? 0) / 2 - 1.2) / BALL_RADIUS_M).toBeCloseTo(0.3, 12);
    expect(((y ?? 0) + (h ?? 0) / 2 - 3.4) / BALL_RADIUS_M).toBeCloseTo(0.45, 12);
  });

  it("stamps every shadow after the last bat fill and before the first ball fill, source-over at alpha 1", () => {
    const rig = makeRig();
    const balls = [ball(1.2, 3.4), ball(2.1, 5.3)];
    rig.renderer.draw(frameOf(rig.world, { balls }));
    const log = rig.rec.log;
    const shadow = shadowCanvas(rig);
    const shadowAt: number[] = [];
    for (let i = 0; i < log.length; i++) {
      const e = log[i];
      if (e?.kind === "call" && e.name === "drawImage" && e.args[0] === shadow) shadowAt.push(i);
    }
    expect(shadowAt).toHaveLength(2);

    // The first ball fill: the first fill after the translate to the first ball's center.
    const ballTranslate = log.findIndex(
      (e) => e.kind === "call" && e.name === "translate" && e.args[0] === 1.2 && e.args[1] === 3.4,
    );
    expect(ballTranslate).toBeGreaterThan(0);
    const firstBallFill = log.findIndex(
      (e, i) => i > ballTranslate && e.kind === "call" && e.name === "fill",
    );
    expect(firstBallFill).toBeGreaterThan(ballTranslate);

    // The last bat fill: every bat rotates once, then fills, then resets to the world transform.
    const flipperCount = rig.world.getFlippers().length;
    expect(flipperCount).toBeGreaterThan(0);
    let rotates = 0;
    let lastBatFill = -1;
    for (let i = 0; i < log.length; i++) {
      const e = log[i];
      if (e?.kind !== "call") continue;
      if (e.name === "rotate") rotates++;
      if (rotates === flipperCount && e.name === "fill") lastBatFill = i;
      if (rotates === flipperCount && e.name === "setTransform") break;
    }
    expect(lastBatFill).toBeGreaterThan(0);
    for (const at of shadowAt) {
      expect(at).toBeGreaterThan(lastBatFill);
      expect(at).toBeLessThan(firstBallFill);
    }

    // State in force at each shadow stamp: source-over, alpha 1.
    for (const at of shadowAt) {
      let op: unknown = "source-over";
      let alpha: unknown = 1;
      for (let i = 0; i < at; i++) {
        const e = log[i];
        if (e?.kind === "set" && e.name === "globalCompositeOperation") op = e.value;
        if (e?.kind === "set" && e.name === "globalAlpha") alpha = e.value;
      }
      expect(op).toBe("source-over");
      expect(alpha).toBe(1);
    }
  });

  it("the shadow does not scale with speed: a fast ball stamps the same size as a resting one", () => {
    const rig = makeRig();
    const fast: BallState = { ...ball(1.2, 3.4), vx: 30, vy: -40 };
    rig.renderer.draw(frameOf(rig.world, { balls: [fast] }));
    const [, , w, h] = (shadowDraws(rig)[0]?.args.slice(1) ?? []) as number[];
    expect(w).toBeCloseTo(2 * SHADOW_RADIUS_M, 12);
    expect(h).toBeCloseTo(2 * SHADOW_RADIUS_M, 12);
  });
});

/** One paint call inside a ball's drawing, with the style, width and arc in force. */
interface BallPaint {
  readonly call: "fill" | "stroke";
  readonly style: unknown;
  readonly lineWidth: unknown;
  /** Arguments of the only arc in the painted path. */
  readonly arc: readonly number[];
}

/** One ball's drawing: from the translate to its center up to the next world transform. */
interface BallDrawing {
  readonly scales: readonly (readonly unknown[])[];
  readonly paints: readonly BallPaint[];
}

/** The recorded drawing of the ball at (x, y). */
function ballDrawing(rig: Rig, x: number, y: number): BallDrawing {
  const log = rig.rec.log;
  const at = log.findIndex(
    (e) => e.kind === "call" && e.name === "translate" && e.args[0] === x && e.args[1] === y,
  );
  expect(at).toBeGreaterThan(0);
  const scales: (readonly unknown[])[] = [];
  const paints: BallPaint[] = [];
  const props = new Map<string, unknown>();
  let arcs: (readonly number[])[] = [];
  for (let i = at + 1; i < log.length; i++) {
    const e = log[i];
    if (!e) continue;
    if (e.kind === "set") {
      props.set(e.name, e.value);
      continue;
    }
    if (e.name === "setTransform") break;
    if (e.name === "scale") scales.push(e.args);
    if (e.name === "beginPath") arcs = [];
    if (e.name === "arc") arcs.push(e.args as readonly number[]);
    if (e.name === "fill" || e.name === "stroke") {
      expect(arcs).toHaveLength(1);
      paints.push({
        call: e.name,
        style: props.get(e.name === "fill" ? "fillStyle" : "strokeStyle"),
        lineWidth: props.get("lineWidth"),
        arc: arcs[0] ?? [],
      });
    }
  }
  return { scales, paints };
}

/** The rim and outline strokes of a ball drawn at `scale` device px per meter. */
function outlineAt(scale: number, radius = BALL_RADIUS_M) {
  const rig = makeRig();
  rig.renderer.resize({ ...rig.view, scale });
  rig.rec.clear();
  rig.renderer.draw(frameOf(rig.world, { balls: [{ ...ball(1.2, 3.4), radius }] }));
  const { scales, paints } = ballDrawing(rig, 1.2, 3.4);
  const strokes = paints.filter((p) => p.call === "stroke");
  expect(strokes).toHaveLength(2);
  const read = (p: BallPaint | undefined) => ({
    width: p?.lineWidth as number,
    radius: p?.arc[2] as number,
  });
  return { scales, rim: read(strokes[0]), outline: read(strokes[1]) };
}

describe("TableRenderer ball outline (BALL-06)", () => {
  const r = BALL_RADIUS_M;
  /** Well above the scale where a pixel floor takes over (16.7 / r and 14.3 / r). */
  const SHARE_SCALE = 40 / r;
  /** Well below it. */
  const FLOOR_SCALE = 8 / r;

  it("paints one body fill, the rim, the outline and one glint fill per ball, in that order", () => {
    const rig = makeRig();
    for (const balls of [[ball(1.2, 3.4)], [ball(1.2, 3.4), ball(2.1, 5.3), ball(0.7, 1.9)]]) {
      rig.rec.clear();
      rig.renderer.draw(frameOf(rig.world, { balls }));
      for (const b of balls) {
        const { scales, paints } = ballDrawing(rig, b.x, b.y);
        expect(paints.map((p) => p.call)).toEqual(["fill", "stroke", "stroke", "fill"]);
        const [body, rim, outline, glint] = paints;
        expect(body?.style).toBeInstanceOf(GradientStub);
        expect(body?.arc.slice(0, 3)).toEqual([0, 0, r]);
        expect(rim?.style).toBe(BALL_RIM);
        expect(outline?.style).toBe(BALL_OUTLINE);
        expect(glint?.style).toBe(BALL_GLINT);
        for (const p of [rim, outline]) {
          expect(p?.arc.slice(0, 2)).toEqual([0, 0]);
          expect(p?.arc.slice(3)).toEqual([0, Math.PI * 2]);
        }
        expect(scales).toEqual([]);
      }
      expect(rig.rec.sets("strokeStyle").filter((s) => s.value === BALL_RIM)).toHaveLength(
        balls.length,
      );
    }
  });

  it("takes both widths from the ball radius where the share is the wider one", () => {
    const { rim, outline } = outlineAt(SHARE_SCALE);
    expect(rim.width).toBeCloseTo(BALL_RIM_SHARE * r, 12);
    expect(outline.width).toBeCloseTo(BALL_OUTLINE_SHARE * r, 12);
  });

  it("holds both widths at their pixel floor on a small display", () => {
    const { rim, outline } = outlineAt(FLOOR_SCALE);
    expect(rim.width * FLOOR_SCALE).toBeCloseTo(BALL_RIM_MIN_PX, 12);
    expect(outline.width * FLOOR_SCALE).toBeCloseTo(BALL_OUTLINE_MIN_PX, 12);
  });

  it("keeps the rim inside the ball radius and the dark line outside it, touching at the radius", () => {
    for (const scale of [SHARE_SCALE, FLOOR_SCALE]) {
      const { rim, outline } = outlineAt(scale);
      expect(rim.radius + rim.width / 2).toBeCloseTo(r, 12);
      expect(outline.radius - outline.width / 2).toBeCloseTo(r, 12);
    }
  });

  it("scales the outline with a ball that is not BALL_RADIUS_M", () => {
    const usual = outlineAt(SHARE_SCALE);
    const big = outlineAt(SHARE_SCALE, 1.5 * r);
    expect(big.scales).toHaveLength(1);
    expect(big.scales[0]?.[0]).toBeCloseTo(1.5, 12);
    expect(big.scales[0]?.[1]).toBeCloseTo(1.5, 12);
    expect(big.rim).toEqual(usual.rim);
    expect(big.outline).toEqual(usual.outline);
  });

  it("never asks for a negative arc radius, even on a canvas a few pixels high", () => {
    const { rim } = outlineAt(0.5 / r);
    expect(rim.width).toBeCloseTo(r, 12);
    expect(rim.radius).toBeCloseTo(r / 2, 12);
  });
});

/** A FlashTracker sized for the rig's table. */
function trackerFor(world: PlanckWorld): FlashTracker {
  return new FlashTracker(maxElementId(world.getElements()));
}

/** The baked flash of the cabinet's outline from the rig's first resize (09-20). */
function outlineCanvas(rig: Rig): unknown {
  return rig.layers.layers[STARS_END]?.canvas;
}

/** drawImage calls that are none of the static layer, a ball's shadow and the cabinet's flash. */
function haloDraws(rig: Rig): CallEntry[] {
  const others = [rig.layers.layers[0]?.canvas, shadowCanvas(rig), outlineCanvas(rig)];
  return rig.rec.calls("drawImage").filter((c) => !others.includes(c.args[0]));
}

function setsLighter(rec: Recorder): boolean {
  return rec.sets("globalCompositeOperation").some((s) => s.value === "lighter");
}

/** How many `name` = `value` sets are followed by a `call` call before the next `name` set. */
function styledCalls(rec: Recorder, name: string, value: string, call: string): number {
  let n = 0;
  const log = rec.log;
  for (let i = 0; i < log.length; i++) {
    const e = log[i];
    if (!e || e.kind !== "set" || e.name !== name || e.value !== value) continue;
    for (let j = i + 1; j < log.length; j++) {
      const f = log[j];
      if (f && f.kind === "call" && f.name === call) {
        n++;
        break;
      }
      if (f && f.kind === "set" && f.name === name) break;
    }
  }
  return n;
}

describe("TableRenderer flash pass (RND-03, T-05-15)", () => {
  it("a recorded bumper 202 issues exactly one halo drawImage centered on it at 2 * HALO_SCALE * radius, under lighter, and ends clean", () => {
    const rig = makeRig();
    const flash = trackerFor(rig.world);
    const circle = rig.world.getElements().find((el) => el.id === 202)?.circle;
    expect(circle).toBeTruthy();
    const cx = circle?.center.x ?? Number.NaN;
    const cy = circle?.center.y ?? Number.NaN;
    const r = circle?.radius ?? Number.NaN;

    flash.record(202, 1);
    rig.renderer.draw(frameOf(rig.world, { flash, alpha: 0 }));

    const halos = haloDraws(rig);
    expect(halos).toHaveLength(1);
    const halo = halos[0];
    expect(halo?.args[0]).toBe(rig.layers.layers[1]?.canvas);
    const [x, y, w, h] = (halo?.args.slice(1) ?? []) as number[];
    const size = 2 * HALO_SCALE * r;
    expect(w).toBeCloseTo(size, 12);
    expect(h).toBeCloseTo(size, 12);
    expect((x ?? 0) + (w ?? 0) / 2).toBeCloseTo(cx, 12);
    expect((y ?? 0) + (h ?? 0) / 2).toBeCloseTo(cy, 12);

    // "lighter" is switched on before the halo is drawn, and the frame ends clean.
    const lighterAt = rig.rec.log.findIndex(
      (e) => e.kind === "set" && e.name === "globalCompositeOperation" && e.value === "lighter",
    );
    const haloAt = halo ? rig.rec.log.indexOf(halo) : -1;
    expect(lighterAt).toBeGreaterThanOrEqual(0);
    expect(lighterAt).toBeLessThan(haloAt);
    expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
    expect(rig.rec.ctx.globalAlpha).toBe(1);
  });

  it("with no flash recorded, or frame.flash null, never sets lighter and draws no halo (static blit plus one ball shadow)", () => {
    const rig = makeRig();
    const flash = trackerFor(rig.world);

    rig.renderer.draw(frameOf(rig.world, { flash }));
    expect(setsLighter(rig.rec)).toBe(false);
    expect(haloDraws(rig)).toHaveLength(0);
    expect(rig.rec.calls("drawImage")).toHaveLength(1 + 1);

    rig.rec.clear();
    flash.record(202, 1);
    rig.renderer.draw(frameOf(rig.world, { flash: null }));
    expect(setsLighter(rig.rec)).toBe(false);
    expect(haloDraws(rig)).toHaveLength(0);
    expect(rig.rec.calls("drawImage")).toHaveLength(1 + 1);
  });

  it("with every flashable id lit: no blur, no gradient, no new layer, and only element-local static and halo sprites", () => {
    const rig = makeRig();
    const flash = trackerFor(rig.world);
    const elements = rig.world.getElements();
    for (const el of elements) flash.record(el.id, 1);
    for (const f of rig.world.getFlippers()) flash.record(f.id, 1);

    let maxR = 0;
    for (const el of elements) if (el.circle && el.circle.radius > maxR) maxR = el.circle.radius;
    const maxHalo = 2 * HALO_SCALE * maxR;
    const allowed = new Set<unknown>(rig.layers.layers.map((l) => l.canvas));
    const atResize = rig.layers.createCount;
    expect(atResize).toBe(LAYERS_PER_RESIZE);

    for (let i = 0; i < 10; i++) {
      rig.rec.clear();
      rig.renderer.draw(frameOf(rig.world, { flash, alpha: 0.5 }));
      expect(setsLighter(rig.rec)).toBe(true);
      const raised = rig.rec
        .sets("shadowBlur")
        .filter((s) => typeof s.value !== "number" || s.value > 0);
      expect(raised).toHaveLength(0);
      expect(rig.rec.calls("createLinearGradient")).toHaveLength(0);
      expect(rig.rec.calls("createRadialGradient")).toHaveLength(0);
      for (const d of rig.rec.calls("drawImage")) expect(allowed.has(d.args[0])).toBe(true);
      const halos = haloDraws(rig);
      expect(halos.length).toBeGreaterThan(0);
      for (const d of halos) {
        expect(d.args[3]).toBeLessThanOrEqual(maxHalo + 1e-12);
        expect(d.args[4]).toBeLessThanOrEqual(maxHalo + 1e-12);
      }
      expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
      expect(rig.rec.ctx.globalAlpha).toBe(1);
    }
    expect(rig.layers.createCount).toBe(atResize);
  });

  it("a level at or below FLASH_EPS draws nothing for that element", () => {
    const rig = makeRig();
    const flash = trackerFor(rig.world);

    // Decayed past the hard cutoff.
    flash.record(202, 1);
    // One tick for the recording step itself, then hold + cutoff.
    const steps = 1 + BUMPER_TIMING.holdSteps + FLASH_CUTOFF_TAUS * BUMPER_TIMING.decaySteps;
    for (let i = 0; i < steps; i++) flash.tick();
    expect(flash.level(202, 0, BUMPER_TIMING)).toBeLessThanOrEqual(FLASH_EPS);
    rig.renderer.draw(frameOf(rig.world, { flash }));
    expect(haloDraws(rig)).toHaveLength(0);
    expect(setsLighter(rig.rec)).toBe(false);

    // Freshly hit, but too faint to show.
    rig.rec.clear();
    flash.record(202, FLASH_EPS / 2);
    rig.renderer.draw(frameOf(rig.world, { flash }));
    expect(haloDraws(rig)).toHaveLength(0);
    expect(setsLighter(rig.rec)).toBe(false);
  });

  it("a recorded wall (120) adds one FLASH_WALL stroke an unflashed frame lacks", () => {
    const rig = makeRig();
    const flash = trackerFor(rig.world);
    rig.renderer.draw(frameOf(rig.world, { flash }));
    const before = styledCalls(rig.rec, "strokeStyle", FLASH_WALL, "stroke");
    expect(before).toBe(0);

    rig.rec.clear();
    flash.record(120, CONTACT_FLASH_PEAK);
    rig.renderer.draw(frameOf(rig.world, { flash }));
    expect(styledCalls(rig.rec, "strokeStyle", FLASH_WALL, "stroke")).toBe(before + 1);
  });

  it("the cabinet (100) flashes as a baked picture of its outline that shakes with the view, and is not stroked (09-20)", () => {
    const rig = makeRig();
    const { view } = rig;
    const outline = rig.world.getElements().find((el) => el.id === 100);
    const layer = rig.layers.layers[STARS_END];
    if (!outline || !layer) throw new Error("no outline, or no layer");
    // The same line that the other walls get, once around in the view of the table.
    expect([layer.width, layer.height]).toEqual([view.backingW, view.backingH]);
    const calls = callsOf(layer.recorder);
    expect(calls[0]?.args).toEqual([view.scale, 0, 0, view.scale, view.offX, view.offY]);
    const corners = calls.filter((c) => /To$/.test(c.name)).map((c) => c.args);
    expect(corners).toEqual(outline.vertices.map((v) => [v.x, v.y]));
    expect(calls.slice(-2).map((c) => c.name)).toEqual(["closePath", "stroke"]);
    const at = layer.recorder.log.length;
    expect(stateAt(layer.recorder, at, "strokeStyle", null)).toBe(FLASH_WALL);
    expect(stateAt(layer.recorder, at, "lineWidth", null)).toBe(RUBBER_LINE_M);
    expect(stateAt(layer.recorder, at, "lineJoin", null)).toBe("round");

    const flash = trackerFor(rig.world);
    const stamps = (): number[] =>
      rig.rec.log.flatMap((e, i) =>
        e.kind === "call" && e.name === "drawImage" && e.args[0] === layer.canvas ? [i] : [],
      );
    rig.renderer.draw(frameOf(rig.world, { flash }));
    expect(stamps(), "without a flash").toEqual([]);
    flash.record(100, 0.6);
    rig.rec.clear();
    rig.renderer.draw(frameOf(rig.world, { flash, effects: fixedEffects(3, -2) }));
    const [stamp = -1, ...more] = stamps();
    expect(stamp).toBeGreaterThan(0);
    expect(more).toEqual([]);
    expect((rig.rec.log[stamp] as CallEntry).args.slice(1)).toEqual([3, -2]);
    expect(lastCallBefore(rig.rec, stamp, "setTransform")?.args).toEqual([1, 0, 0, 1, 0, 0]);
    expect(stateAt(rig.rec, stamp, "globalCompositeOperation", null)).toBe("lighter");
    expect(stateAt(rig.rec, stamp, "globalAlpha", null)).toBeCloseTo(
      flash.level(100, 0, FLASH_TIMING.wall),
      12,
    );
    expect(styledCalls(rig.rec, "strokeStyle", FLASH_WALL, "stroke")).toBe(0);
    // What comes after it is in the view of the table again.
    const next = rig.rec.log.slice(stamp + 1).find((e) => e.kind === "call") as CallEntry;
    expect([next.name, ...next.args]).toEqual([
      "setTransform",
      view.scale,
      0,
      0,
      view.scale,
      view.offX + 3,
      view.offY - 2,
    ]);
  });

  it("a recorded flipper (0) adds one FLASH_FLIPPER fill an unflashed frame lacks", () => {
    const rig = makeRig();
    const flash = trackerFor(rig.world);
    rig.renderer.draw(frameOf(rig.world, { flash }));
    const before = styledCalls(rig.rec, "fillStyle", FLASH_FLIPPER, "fill");

    rig.rec.clear();
    flash.record(0, CONTACT_FLASH_PEAK);
    rig.renderer.draw(frameOf(rig.world, { flash }));
    expect(styledCalls(rig.rec, "fillStyle", FLASH_FLIPPER, "fill")).toBe(before + 1);
  });
});

describe("TableRenderer drop target flash (09-14, D-22, D-24)", () => {
  it("a hit target flashes on its face alone, source-over, holds 2 steps and fades with tau 8", () => {
    const rig = makeRig();
    const flash = trackerFor(rig.world);
    flash.record(721, 1);
    flash.tick();
    for (let age = 0; age <= 35; age++) {
      rig.rec.clear();
      rig.renderer.draw(frameOf(rig.world, { flash }));
      const level = flash.level(721, 0, TARGET_TIMING);
      expect(level).toBeCloseTo(age <= 2 ? 1 : age < 34 ? Math.exp(-(age - 2) / 8) : 0, 12);
      const strokes = styledCalls(rig.rec, "strokeStyle", FLASH_TARGET, "stroke");
      expect(strokes, `age ${age}`).toBe(level > 0 ? 1 : 0);
      // Orange added to orange would turn yellow (09-UI-SPEC, "2. Drop targets").
      expect(setsLighter(rig.rec)).toBe(false);
      flash.tick();
      if (strokes === 0) continue;
      const at = callAfterSet(rig.rec, "strokeStyle", FLASH_TARGET, "stroke");
      expect(stateAt(rig.rec, at, "globalAlpha", 1)).toBe(level);
      expect(stateAt(rig.rec, at, "globalCompositeOperation", "source-over")).toBe("source-over");
      expect(stateAt(rig.rec, at, "lineWidth", 0)).toBe(0.03);
      expect(stateAt(rig.rec, at, "lineCap", "")).toBe("round");
      const from = lastCallBefore(rig.rec, at, "moveTo")?.args as number[];
      const to = lastCallBefore(rig.rec, at, "lineTo")?.args as number[];
      [0.055, 2.41 + 0.035].forEach((v, i) => expect(from[i]).toBeCloseTo(v, 12));
      [0.055, 2.41 + 0.165].forEach((v, i) => expect(to[i]).toBeCloseTo(v, 12));
      expect(rig.rec.ctx.globalAlpha).toBe(1);
    }
  });

  it("is drawn after the other flashes and before the bats, one mark per target", () => {
    const rig = makeRig();
    const flash = trackerFor(rig.world);
    for (const id of [202, 720, 721, 722]) flash.record(id, 1);
    rig.renderer.draw(frameOf(rig.world, { flash }));
    expect(rig.rec.sets("strokeStyle").filter((s) => s.value === FLASH_TARGET)).toHaveLength(3);
    const at = callAfterSet(rig.rec, "strokeStyle", FLASH_TARGET, "stroke");
    const halo = haloDraws(rig)[0];
    expect(halo && rig.rec.log.indexOf(halo)).toBeLessThan(at);
    expect(stateAt(rig.rec, at, "globalCompositeOperation", "")).toBe("source-over");
    const firstBat = rig.rec.log.findIndex((e) => e.kind === "call" && e.name === "rotate");
    expect(at).toBeLessThan(firstBat);
  });
});

/** A lamp reader with fixed levels (absent lamps read 0) and no post flourish. */
function lampsAt(levels: Readonly<Record<number, number>>): LampReader {
  return { level: (lamp: number) => levels[lamp] ?? 0, postAge: () => -1, saucerSwell: () => 0 };
}

/** Every lamp at `level`, no post flourish. */
function allLampsAt(level: number): LampReader {
  return {
    level: (lamp: number) => (lamp >= 0 && lamp < LAMP_COUNT ? level : 0),
    postAge: () => -1,
    saucerSwell: () => 0,
  };
}

/** Every lamp unlit and the post flourish at a fixed age (06-10). */
function postAt(age: number): LampReader {
  return { level: () => 0, postAge: () => age, saucerSwell: () => 0 };
}

function shapeOf(lamp: number): LampShape {
  const s = LAMP_SHAPES.find((x) => x.lamp === lamp);
  if (!s) throw new Error(`no lamp shape ${lamp}`);
  return s;
}

/** Whether (x, y) lies inside a closed lens (even-odd rule). */
function isInside(s: LampShape, x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = s.xs.length - 1; i < s.xs.length; j = i++) {
    const [ax = 0, ay = 0, bx = 0, by = 0] = [s.xs[j], s.ys[j], s.xs[i], s.ys[i]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

/** The lamp halo sprite canvases from the rig's first resize (baked after the shadow). */
function lampHaloCanvases(rig: Rig): unknown[] {
  return rig.layers.layers.slice(SHADOW_LAYER_INDEX + 1, STARS_END).map((l) => l.canvas);
}

/** The lamp halo canvas baked for `color`. */
function lampHaloCanvas(rig: Rig, color: string): unknown {
  return rig.layers.layers[SHADOW_LAYER_INDEX + 1 + LAMP_COLORS.indexOf(color)]?.canvas;
}

function lampHaloDraws(rig: Rig): CallEntry[] {
  const canvases = new Set(lampHaloCanvases(rig));
  return rig.rec.calls("drawImage").filter((c) => canvases.has(c.args[0]));
}

/** The value of property `name` in force at log index `at` (`dflt` when never set before it). */
function stateAt(rec: Recorder, at: number, name: string, dflt: unknown): unknown {
  let v = dflt;
  for (let i = 0; i < at; i++) {
    const e = rec.log[i];
    if (e?.kind === "set" && e.name === name) v = e.value;
  }
  return v;
}

/** Log index of the first `call` after the first `name` = `value` set, or -1. */
function callAfterSet(rec: Recorder, name: string, value: unknown, call: string): number {
  const log = rec.log;
  const at = log.findIndex((e) => e.kind === "set" && e.name === name && e.value === value);
  if (at < 0) return -1;
  return log.findIndex((e, i) => i > at && e.kind === "call" && e.name === call);
}

/** Log index of the last call named `name` before log index `at`, or -1. */
function lastCallIndexBefore(rec: Recorder, at: number, name: string): number {
  for (let i = at - 1; i >= 0; i--) {
    const e = rec.log[i];
    if (e?.kind === "call" && e.name === name) return i;
  }
  return -1;
}

/** The last call named `name` before log index `at`. */
function lastCallBefore(rec: Recorder, at: number, name: string): CallEntry | undefined {
  const e = rec.log[lastCallIndexBefore(rec, at, name)];
  return e?.kind === "call" ? e : undefined;
}

describe("TableRenderer lamp pass (PLSH-04, D-21, D-24)", () => {
  it("bakes one lamp halo per distinct lit color at resize, sized from that color's largest halo radius", () => {
    const rig = makeRig();
    expect(LAMP_COLORS).toContain(ROLLOVER_LIT);
    expect(LAMP_COLORS).toContain(SKILL_LIT);
    for (const color of LAMP_COLORS) {
      let maxR = 0;
      for (const s of LAMP_SHAPES) {
        if (s.lit === color) maxR = Math.max(maxR, s.haloRadius, s.haloSwellRadius ?? 0);
      }
      const layer = rig.layers.layers[SHADOW_LAYER_INDEX + 1 + LAMP_COLORS.indexOf(color)];
      const n = Math.max(2, Math.round(2 * maxR * rig.view.scale));
      expect(layer?.width).toBe(n);
      expect(layer?.height).toBe(n);
    }
  });

  it("a rollover lamp at level 1: ROLLOVER_LIT lens stroke at alpha 1, one halo under lighter, a LAMP_HOTSPOT stroke at 0.8 over the middle half", () => {
    const rig = makeRig();
    const s = shapeOf(LAMP_ROLLOVER_401);
    rig.renderer.draw(frameOf(rig.world, { lamps: lampsAt({ [LAMP_ROLLOVER_401]: 1 }) }));

    // 1. The lens: the sensor path stroked in its lit color at the shape's width, round-capped.
    expect(styledCalls(rig.rec, "strokeStyle", ROLLOVER_LIT, "stroke")).toBe(1);
    const lens = callAfterSet(rig.rec, "strokeStyle", ROLLOVER_LIT, "stroke");
    expect(stateAt(rig.rec, lens, "globalAlpha", 1)).toBe(1);
    expect(stateAt(rig.rec, lens, "globalCompositeOperation", "source-over")).toBe("source-over");
    expect(stateAt(rig.rec, lens, "lineWidth", 0)).toBe(RUBBER_LINE_M);
    expect(stateAt(rig.rec, lens, "lineCap", "butt")).toBe("round");

    // 2. The halo: one drawImage of the ROLLOVER_LIT sprite, centered on the lens, under lighter.
    const halos = lampHaloDraws(rig);
    expect(halos).toHaveLength(1);
    const halo = halos[0];
    expect(halo?.args[0]).toBe(lampHaloCanvas(rig, ROLLOVER_LIT));
    const [x, y, w, h] = (halo?.args.slice(1) ?? []) as number[];
    expect(w).toBeCloseTo(2 * SENSOR_HALO_M, 12);
    expect(h).toBeCloseTo(2 * SENSOR_HALO_M, 12);
    expect((x ?? 0) + (w ?? 0) / 2).toBeCloseTo(s.cx, 12);
    expect((y ?? 0) + (h ?? 0) / 2).toBeCloseTo(s.cy, 12);
    const haloAt = halo ? rig.rec.log.indexOf(halo) : -1;
    expect(stateAt(rig.rec, haloAt, "globalCompositeOperation", "source-over")).toBe("lighter");
    expect(stateAt(rig.rec, haloAt, "globalAlpha", 1)).toBe(1);

    // 3. The hot-spot: a 0.01 m white stroke from 25 to 75 percent of the segment, at 0.8.
    expect(styledCalls(rig.rec, "strokeStyle", LAMP_HOTSPOT, "stroke")).toBe(1);
    const hot = callAfterSet(rig.rec, "strokeStyle", LAMP_HOTSPOT, "stroke");
    expect(stateAt(rig.rec, hot, "globalAlpha", 1)).toBeCloseTo(0.8, 12);
    expect(stateAt(rig.rec, hot, "lineWidth", 0)).toBe(0.01);
    const ax = s.xs[0] ?? 0;
    const ay = s.ys[0] ?? 0;
    const bx = s.xs[s.xs.length - 1] ?? 0;
    const by = s.ys[s.ys.length - 1] ?? 0;
    const move = lastCallBefore(rig.rec, hot, "moveTo");
    const line = lastCallBefore(rig.rec, hot, "lineTo");
    expect(move?.args[0]).toBeCloseTo(ax + 0.25 * (bx - ax), 12);
    expect(move?.args[1]).toBeCloseTo(ay + 0.25 * (by - ay), 12);
    expect(line?.args[0]).toBeCloseTo(ax + 0.75 * (bx - ax), 12);
    expect(line?.args[1]).toBeCloseTo(ay + 0.75 * (by - ay), 12);

    // Order: lens, then halo, then hot-spot; the frame ends clean.
    expect(lens).toBeLessThan(haloAt);
    expect(haloAt).toBeLessThan(hot);
    expect(rig.rec.ctx.globalAlpha).toBe(1);
    expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
  });

  it("a chevron lamp at level 1: SKILL_LIT lens fill at alpha 1, one halo of radius 0.16 under lighter, a LAMP_HOTSPOT disc at 0.8", () => {
    const rig = makeRig();
    const s = shapeOf(LAMP_SKILL_402);
    rig.renderer.draw(frameOf(rig.world, { lamps: lampsAt({ [LAMP_SKILL_402]: 1 }) }));

    expect(styledCalls(rig.rec, "fillStyle", SKILL_LIT, "fill")).toBe(1);
    const lens = callAfterSet(rig.rec, "fillStyle", SKILL_LIT, "fill");
    expect(stateAt(rig.rec, lens, "globalAlpha", 1)).toBe(1);
    expect(stateAt(rig.rec, lens, "globalCompositeOperation", "source-over")).toBe("source-over");
    // The polygon: one moveTo and one lineTo per further vertex, closed.
    const begin = lastCallIndexBefore(rig.rec, lens, "beginPath");
    const path = rig.rec.log.slice(begin, lens).filter((e): e is CallEntry => e.kind === "call");
    expect(path.filter((c) => c.name === "moveTo")).toHaveLength(1);
    expect(path.filter((c) => c.name === "lineTo")).toHaveLength(s.xs.length - 1);
    expect(path.filter((c) => c.name === "closePath")).toHaveLength(1);
    expect(path.find((c) => c.name === "moveTo")?.args).toEqual([s.xs[0], s.ys[0]]);

    const halos = lampHaloDraws(rig);
    expect(halos).toHaveLength(1);
    expect(halos[0]?.args[0]).toBe(lampHaloCanvas(rig, SKILL_LIT));
    const [x, y, w, h] = (halos[0]?.args.slice(1) ?? []) as number[];
    expect(w).toBeCloseTo(0.32, 12);
    expect(h).toBeCloseTo(0.32, 12);
    expect((x ?? 0) + (w ?? 0) / 2).toBeCloseTo(s.cx, 12);
    expect((y ?? 0) + (h ?? 0) / 2).toBeCloseTo(s.cy, 12);
    const haloAt = halos[0] ? rig.rec.log.indexOf(halos[0]) : -1;
    expect(stateAt(rig.rec, haloAt, "globalCompositeOperation", "source-over")).toBe("lighter");

    expect(styledCalls(rig.rec, "fillStyle", LAMP_HOTSPOT, "fill")).toBe(1);
    const hot = callAfterSet(rig.rec, "fillStyle", LAMP_HOTSPOT, "fill");
    expect(stateAt(rig.rec, hot, "globalAlpha", 1)).toBeCloseTo(0.8, 12);
    const arc = lastCallBefore(rig.rec, hot, "arc");
    const r = s.lensRadius;
    expect(arc?.args[0]).toBeCloseTo(s.cx - 0.2 * r, 12);
    expect(arc?.args[1]).toBeCloseTo(s.cy - 0.2 * r, 12);
    expect(arc?.args[2]).toBeCloseTo(0.35 * r, 12);
    expect(rig.rec.ctx.globalAlpha).toBe(1);
    expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
  });

  it.each([LAMP_ORBIT_740, LAMP_ORBIT_741])(
    "orbit arrow %i at level 1: its glow is 0.04 m above its center, and its hot-spot lies on the arrow (09-10)",
    (lamp) => {
      const rig = makeRig();
      const s = shapeOf(lamp);
      rig.renderer.draw(frameOf(rig.world, { lamps: lampsAt({ [lamp]: 1 }) }));
      const [halo, ...more] = lampHaloDraws(rig);
      expect(more).toEqual([]);
      expect(halo?.args[0]).toBe(lampHaloCanvas(rig, ORBIT_LIT));
      const [x = NaN, y = NaN, w = NaN, h = NaN] = (halo?.args.slice(1) ?? []) as number[];
      expect([w, h]).toEqual([0.36, 0.36]);
      expect(x + w / 2).toBeCloseTo(s.cx, 12);
      expect(y + h / 2).toBeCloseTo(s.cy - 0.04, 12);

      const hot = callAfterSet(rig.rec, "fillStyle", LAMP_HOTSPOT, "fill");
      const [sx = NaN, sy = NaN, r = NaN] = (lastCallBefore(rig.rec, hot, "arc")?.args ??
        []) as number[];
      expect(r).toBeGreaterThan(0.015);
      // The middle of the hook is empty, so a disc there would float beside the lens.
      expect(isInside(s, s.cx, s.cy)).toBe(false);
      for (let i = 0; i < 16; i++) {
        const t = (i / 16) * 2 * Math.PI;
        const at = [sx + 0.99 * r * Math.cos(t), sy + 0.99 * r * Math.sin(t)] as const;
        expect(isInside(s, ...at), `rim point ${i}`).toBe(true);
      }
    },
  );

  it("a lamp at level 0.5 draws its lens and halo at alpha 0.5 and its hot-spot at 0.4", () => {
    const rig = makeRig();
    rig.renderer.draw(frameOf(rig.world, { lamps: lampsAt({ [LAMP_SKILL_402]: 0.5 }) }));
    const lens = callAfterSet(rig.rec, "fillStyle", SKILL_LIT, "fill");
    expect(stateAt(rig.rec, lens, "globalAlpha", 1)).toBeCloseTo(0.5, 12);
    const halo = lampHaloDraws(rig)[0];
    const haloAt = halo ? rig.rec.log.indexOf(halo) : -1;
    expect(stateAt(rig.rec, haloAt, "globalAlpha", 1)).toBeCloseTo(0.5, 12);
    const hot = callAfterSet(rig.rec, "fillStyle", LAMP_HOTSPOT, "fill");
    expect(stateAt(rig.rec, hot, "globalAlpha", 1)).toBeCloseTo(0.4, 12);
  });

  it("a lamp at level 0 or at FLASH_EPS draws nothing: no lit color, no lamp halo, no lighter", () => {
    const rig = makeRig();
    for (const level of [0, FLASH_EPS]) {
      rig.rec.clear();
      // Charge 0: the meter fill shares SKILL_LIT by design (launch aim).
      rig.renderer.draw(frameOf(rig.world, { lamps: allLampsAt(level), plungerCharge: 0 }));
      for (const color of LAMP_COLORS) {
        expect(rig.rec.sets("strokeStyle").filter((e) => e.value === color)).toHaveLength(0);
        expect(rig.rec.sets("fillStyle").filter((e) => e.value === color)).toHaveLength(0);
      }
      expect(rig.rec.sets("strokeStyle").filter((e) => e.value === LAMP_HOTSPOT)).toHaveLength(0);
      expect(rig.rec.sets("fillStyle").filter((e) => e.value === LAMP_HOTSPOT)).toHaveLength(0);
      expect(lampHaloDraws(rig)).toHaveLength(0);
      expect(setsLighter(rig.rec)).toBe(false);
      expect(rig.rec.calls("drawImage")).toHaveLength(1 + 1);
    }
  });

  it("a frame with no lamps (absent or null) draws no lamp marks", () => {
    const rig = makeRig();
    // Charge 0: the meter fill shares SKILL_LIT by design (launch aim).
    const bare = { plungerCharge: 0 };
    for (const frame of [frameOf(rig.world, bare), frameOf(rig.world, { ...bare, lamps: null })]) {
      rig.rec.clear();
      rig.renderer.draw(frame);
      expect(lampHaloDraws(rig)).toHaveLength(0);
      expect(setsLighter(rig.rec)).toBe(false);
      expect(rig.rec.sets("strokeStyle").filter((e) => e.value === ROLLOVER_LIT)).toHaveLength(0);
      expect(rig.rec.sets("fillStyle").filter((e) => e.value === SKILL_LIT)).toHaveLength(0);
    }
  });

  it("every lamp at 1: one halo per shape but the rays (the bar's in three parts), all before the bats; no gradient, blur, filter, text or new layer; ends clean (11-UI-SPEC acceptance 26)", () => {
    const rig = makeRig();
    expect(LAMP_SHAPES).toHaveLength(26);
    const atResize = rig.layers.createCount;
    const allowed = new Set<unknown>(rig.layers.layers.map((l) => l.canvas));
    for (let f = 0; f < 10; f++) {
      rig.rec.clear();
      rig.rec.ctx.globalAlpha = 0.3;
      rig.rec.ctx.globalCompositeOperation = "lighter";
      rig.renderer.draw(frameOf(rig.world, { lamps: allLampsAt(1), alpha: 0.5 }));
      const halos = lampHaloDraws(rig);
      expect(halos).toHaveLength(LAMP_SHAPES.length - 1 + 2);
      const firstRotate = rig.rec.log.findIndex((e) => e.kind === "call" && e.name === "rotate");
      expect(firstRotate).toBeGreaterThan(0);
      for (const d of halos) expect(rig.rec.log.indexOf(d)).toBeLessThan(firstRotate);
      expect(rig.rec.calls("createLinearGradient")).toHaveLength(0);
      expect(rig.rec.calls("createRadialGradient")).toHaveLength(0);
      expect(
        rig.rec.sets("shadowBlur").filter((s) => typeof s.value !== "number" || s.value > 0),
      ).toHaveLength(0);
      expect(rig.rec.sets("filter")).toHaveLength(0);
      expect(rig.rec.calls("fillText")).toHaveLength(0);
      expect(rig.rec.calls("strokeText")).toHaveLength(0);
      for (const d of rig.rec.calls("drawImage")) expect(allowed.has(d.args[0])).toBe(true);
      expect(rig.rec.ctx.globalAlpha).toBe(1);
      expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
    }
    expect(rig.layers.createCount).toBe(atResize);
  });
});

/**
 * A shake that always reports a fixed offset, ignoring reducedMotion, so the
 * renderer's own reduced-motion guard is what the reduced case proves.
 */
class FixedShake extends ShakeTracker {
  constructor(
    private readonly fx: number,
    private readonly fy: number,
  ) {
    super();
  }
  override sample(_alpha: number, _dpr: number, _reducedMotion: boolean, out: ShakeOut): void {
    out.x = this.fx;
    out.y = this.fy;
  }
}

function fixedEffects(x: number, y: number): EffectsReader {
  return { shake: new FixedShake(x, y), particles: new ParticlePool() };
}

/** Every setTransform after the frame's opening identity, as its (e, f) pair. */
function worldOffsets(calls: readonly CallEntry[], view: ViewTransform): [number, number][] {
  const out: [number, number][] = [];
  for (const c of calls.slice(1)) {
    if (c.name !== "setTransform") continue;
    expect(c.args.slice(0, 4)).toEqual([view.scale, 0, 0, view.scale]);
    out.push([c.args[4] as number, c.args[5] as number]);
  }
  return out;
}

/** A frame exercising every world reset site: a flashed flipper, both bats and two balls. */
function busyFrame(rig: Rig, extra: Partial<RenderFrame>): RenderFrame {
  const flash = trackerFor(rig.world);
  flash.record(0, CONTACT_FLASH_PEAK);
  return frameOf(rig.world, { flash, balls: [ball(1.2, 3.4), ball(2, 5)], ...extra });
}

describe("TableRenderer screen shake (PLSH-01, D-17, D-18, Pitfall 8)", () => {
  it("a shaken frame: identity, BG_BOTTOM fill over the backing, the static blit at (3, -2), and every world transform at offX + 3, offY - 2", () => {
    const rig = makeRig();
    const flippers = rig.world.getFlippers().length;
    rig.renderer.draw(busyFrame(rig, { effects: fixedEffects(3, -2) }));
    const calls = callsOf(rig.rec);

    expect(calls[0]).toEqual({ kind: "call", name: "setTransform", args: [1, 0, 0, 1, 0, 0] });
    expect(calls[1]).toEqual({
      kind: "call",
      name: "fillRect",
      args: [0, 0, rig.view.backingW, rig.view.backingH],
    });
    expect(stateAt(rig.rec, rig.rec.log.indexOf(calls[1] as CallEntry), "fillStyle", "")).toBe(
      BG_BOTTOM,
    );
    expect(calls[2]?.name).toBe("drawImage");
    expect(calls[2]?.args[0]).toBe(rig.layers.layers[0]?.canvas);
    expect(calls[2]?.args.slice(1)).toEqual([3, -2]);

    const offsets = worldOffsets(calls, rig.view);
    // The frame start, the flipper flash, one per bat and one per ball at least.
    expect(offsets.length).toBeGreaterThanOrEqual(1 + 1 + flippers + 2);
    for (const [e, f] of offsets) {
      expect(e).toBe(rig.view.offX + 3);
      expect(f).toBe(rig.view.offY - 2);
    }
    expect(calls.some((c) => isWorldTransform(c, rig.view))).toBe(false);
  });

  it("the shaken frame keeps the contract: no save/restore, no gradient, no blur, no text, ends at alpha 1 / source-over", () => {
    const rig = makeRig();
    rig.rec.ctx.globalAlpha = 0.3;
    rig.rec.ctx.globalCompositeOperation = "lighter";
    const atResize = rig.layers.createCount;
    rig.renderer.draw(busyFrame(rig, { effects: fixedEffects(3, -2) }));
    const calls = callsOf(rig.rec);
    const banned = [
      "save",
      "restore",
      "createLinearGradient",
      "createRadialGradient",
      "fillText",
      "strokeText",
    ];
    expect(calls.filter((c) => banned.includes(c.name))).toEqual([]);
    expect(rig.rec.sets("shadowBlur").filter((s) => s.value !== 0)).toEqual([]);
    expect(rig.rec.sets("filter")).toEqual([]);
    expect(rig.layers.createCount).toBe(atResize);
    expect(rig.rec.ctx.globalAlpha).toBe(1);
    expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
  });

  it("with reducedMotion true the blit is at (0, 0) and every world transform uses offX/offY, even if the shake reports an offset", () => {
    const rig = makeRig();
    rig.renderer.draw(busyFrame(rig, { effects: fixedEffects(3, -2), reducedMotion: true }));
    const calls = callsOf(rig.rec);
    expect(calls[2]?.name).toBe("drawImage");
    expect(calls[2]?.args.slice(1)).toEqual([0, 0]);
    const offsets = worldOffsets(calls, rig.view);
    expect(offsets.length).toBeGreaterThan(0);
    for (const [e, f] of offsets) {
      expect(e).toBe(rig.view.offX);
      expect(f).toBe(rig.view.offY);
    }
  });

  it("with reducedMotion true a live kick plus trauma 1 moves nothing, while the flash halo still draws", () => {
    const rig = makeRig();
    const shake = new ShakeTracker();
    shake.kick("left");
    shake.addTrauma(1);
    shake.tick();
    shake.tick();
    const flash = trackerFor(rig.world);
    flash.record(202, 1);
    for (const alpha of [0, 0.5]) {
      rig.rec.clear();
      rig.renderer.draw(
        frameOf(rig.world, {
          flash,
          alpha,
          effects: { shake, particles: new ParticlePool() },
          reducedMotion: true,
        }),
      );
      const calls = callsOf(rig.rec);
      expect(calls[2]?.args.slice(1)).toEqual([0, 0]);
      for (const [e, f] of worldOffsets(calls, rig.view)) {
        expect(e).toBe(rig.view.offX);
        expect(f).toBe(rig.view.offY);
      }
      expect(haloDraws(rig)).toHaveLength(1);
    }
    // The same state without reducedMotion does move the view.
    rig.rec.clear();
    rig.renderer.draw(
      frameOf(rig.world, { flash, effects: { shake, particles: new ParticlePool() } }),
    );
    const moved = callsOf(rig.rec)[2]?.args.slice(1) as number[];
    expect(moved[0] !== 0 || moved[1] !== 0).toBe(true);
  });

  it("with no effects (absent or null) the frame is unshaken", () => {
    const rig = makeRig();
    const extras: readonly Partial<RenderFrame>[] = [{}, { effects: null }];
    for (const extra of extras) {
      rig.rec.clear();
      rig.renderer.draw(busyFrame(rig, extra));
      const calls = callsOf(rig.rec);
      expect(calls[2]?.args.slice(1)).toEqual([0, 0]);
      for (const [e, f] of worldOffsets(calls, rig.view)) {
        expect(e).toBe(rig.view.offX);
        expect(f).toBe(rig.view.offY);
      }
    }
  });
});

/** Middle of element 730, the spinner's line (m). */
const PLATE_AT = { x: 2.575, y: 1.6 };

/** What the frame reads of the spinner, with the plate between two angles (turns). */
function spinnerAt(now: number, before = now): NonNullable<RenderFrame["targets"]> {
  return {
    getSpinnerAngle: () => now,
    getPreviousSpinnerAngle: () => before,
    isTargetUp: () => true,
    isHolding: () => false,
    getHeldBallId: () => -1,
  };
}

/** Half the width of the plate filled (or outlined) at log index `at`. */
function plateHalfWidthAt(rec: Recorder, at: number): number {
  const begin = lastCallIndexBefore(rec, at, "beginPath");
  const xs = rec.log
    .slice(begin, at)
    .filter((e): e is CallEntry => e.kind === "call")
    .flatMap((c) => c.args.filter((_, i) => i < 4 && i % 2 === 0) as number[]);
  expect((Math.max(...xs) + Math.min(...xs)) / 2).toBeCloseTo(PLATE_AT.x, 12);
  return (Math.max(...xs) - Math.min(...xs)) / 2;
}

/** Half the height of the plate filled (or outlined) at log index `at`. */
function plateHalfHeightAt(rec: Recorder, at: number): number {
  const begin = lastCallIndexBefore(rec, at, "beginPath");
  const ys = rec.log
    .slice(begin, at)
    .filter((e): e is CallEntry => e.kind === "call")
    .flatMap((c) => c.args.filter((_, i) => i < 4 && i % 2 === 1) as number[]);
  expect((Math.max(...ys) + Math.min(...ys)) / 2).toBeCloseTo(PLATE_AT.y, 12);
  return (Math.max(...ys) - Math.min(...ys)) / 2;
}

/** The coil lines of the last frame: x of the middle, width, top and height of each. */
function coilLines(rec: Recorder): number[][] {
  return rec.log.flatMap((e, i) =>
    e.kind === "call" &&
    e.name === "fillRect" &&
    stateAt(rec, i, "fillStyle", null) === SPINNER_COIL
      ? [e.args as number[]]
      : [],
  );
}

describe("TableRenderer spinner plate (09-08, SPIN-01, 09 D-22)", () => {
  it("at rest: a plate 0.57 x 0.14 on the middle of element 730, with five coil lines", () => {
    const rig = makeRig();
    rig.renderer.draw(frameOf(rig.world, { targets: spinnerAt(0.5) }));
    expect(styledCalls(rig.rec, "fillStyle", SPINNER_PLATE, "fill")).toBe(1);
    const fill = callAfterSet(rig.rec, "fillStyle", SPINNER_PLATE, "fill");
    expect(plateHalfHeightAt(rig.rec, fill)).toBeCloseTo(0.07, 12);
    expect(stateAt(rig.rec, fill, "globalAlpha", 1)).toBe(1);
    const corners = rig.rec.calls("arcTo");
    expect(corners).toHaveLength(4);
    for (const c of corners) {
      expect(Math.abs((c.args[0] as number) - PLATE_AT.x)).toBeCloseTo(0.285, 12);
      expect(c.args[4]).toBe(0.02);
    }
    const coil = coilLines(rig.rec);
    expect(coil).toHaveLength(5);
    const middles = coil.map(([x, , w]) => (x ?? 0) + (w ?? 0) / 2 - PLATE_AT.x);
    [-0.19, -0.095, 0, 0.095, 0.19].forEach((x, i) => expect(middles[i]).toBeCloseTo(x, 12));
    for (const [, y, w, h] of coil) {
      expect(w).toBe(0.014);
      expect(h).toBeCloseTo(0.14, 12);
      expect(y).toBeCloseTo(PLATE_AT.y - 0.07, 12);
    }
  });

  it("turning: the height follows the rules' angle at alpha 0, 0.5 and 1 for 300 steps, and the lines show only on the front (acceptance 15)", () => {
    const rig = makeRig();
    const spinner = new Spinner();
    const targets = {
      ...spinnerAt(0),
      getSpinnerAngle: () => spinner.getAngle(),
      getPreviousSpinnerAngle: () => spinner.getPreviousAngle(),
    };
    spinner.cross(13);
    const seen = { front: 0, back: 0, edge: 0 };
    for (let i = 0; i < 300; i++) {
      spinner.step();
      const [before, now] = [spinner.getPreviousAngle(), spinner.getAngle()];
      for (const [alpha, turns] of [
        [0, before],
        [0.5, (before + now) / 2],
        [1, now],
      ] as const) {
        rig.rec.clear();
        rig.renderer.draw(frameOf(rig.world, { targets, alpha }));
        const cos = Math.cos(2 * Math.PI * turns);
        const fill = callAfterSet(rig.rec, "fillStyle", SPINNER_PLATE, "fill");
        const half = plateHalfHeightAt(rig.rec, fill);
        expect(half).toBeCloseTo(Math.max(0.012, 0.07 * Math.abs(cos)), 9);
        expect(coilLines(rig.rec)).toHaveLength(cos < 0 ? 5 : 0);
        seen[cos < 0 ? "front" : "back"]++;
        if (half < 0.0121) seen.edge++;
      }
    }
    for (const n of Object.values(seen)) expect(n).toBeGreaterThan(20);
    expect(spinner.isMoving()).toBe(false);
  });

  it("is drawn after the flashes and before the bats, the ball and the particles", () => {
    const rig = makeRig();
    const flash = trackerFor(rig.world);
    flash.record(202, 1);
    rig.renderer.draw(frameOf(rig.world, { targets: spinnerAt(0.5), flash }));
    const plate = callAfterSet(rig.rec, "fillStyle", SPINNER_PLATE, "fill");
    const halo = haloDraws(rig)[0];
    expect(halo && rig.rec.log.indexOf(halo)).toBeLessThan(plate);
    const firstBat = rig.rec.log.findIndex((e) => e.kind === "call" && e.name === "rotate");
    expect(plate).toBeLessThan(firstBat);
  });

  it("with reduced motion it stays flat at any angle and shows the steady outline while it spins", () => {
    const rig = makeRig();
    for (const [level, turns] of [
      [1, 0.75],
      [0.4, 1],
      [0, 0.6],
    ] as const) {
      rig.rec.clear();
      rig.renderer.draw(
        frameOf(rig.world, {
          targets: spinnerAt(turns),
          movingParts: { ballScale: () => 1, spinnerOutline: () => level, targetOut: () => 1 },
          reducedMotion: true,
        }),
      );
      const fill = callAfterSet(rig.rec, "fillStyle", SPINNER_PLATE, "fill");
      expect(plateHalfHeightAt(rig.rec, fill)).toBeCloseTo(0.07, 12);
      expect(coilLines(rig.rec)).toHaveLength(5);
      const strokes = styledCalls(rig.rec, "strokeStyle", SPINNER_PLATE, "stroke");
      expect(strokes).toBe(level > 0 ? 1 : 0);
      if (level === 0) continue;
      const outline = callAfterSet(rig.rec, "strokeStyle", SPINNER_PLATE, "stroke");
      expect(stateAt(rig.rec, outline, "globalAlpha", 1)).toBe(level);
      expect(stateAt(rig.rec, outline, "lineWidth", 0)).toBe(0.016);
      expect(stateAt(rig.rec, outline, "globalCompositeOperation", "")).toBe("lighter");
      expect(plateHalfHeightAt(rig.rec, outline)).toBeCloseTo(0.07, 12);
    }
  });

  it("lit: a teal outline 0.016 m wide around the plate as it stands, at the bolt's level", () => {
    const rig = makeRig();
    for (const [level, turns, reducedMotion, half] of [
      [1, 0.5, false, 0.07],
      [0.4, 0.75, false, 0.012],
      [0.7, 0.75, true, 0.07],
    ] as const) {
      rig.rec.clear();
      const lamps = lampsAt({ [LAMP_SPINNER]: level });
      rig.renderer.draw(frameOf(rig.world, { targets: spinnerAt(turns), lamps, reducedMotion }));
      expect(styledCalls(rig.rec, "strokeStyle", INLANE_LIT, "stroke")).toBe(1);
      const at = callAfterSet(rig.rec, "strokeStyle", INLANE_LIT, "stroke");
      expect(plateHalfHeightAt(rig.rec, at)).toBeCloseTo(half, 12);
      expect(stateAt(rig.rec, at, "globalAlpha", 1)).toBe(level);
      expect(stateAt(rig.rec, at, "lineWidth", 0)).toBe(0.016);
      expect(stateAt(rig.rec, at, "globalCompositeOperation", "")).toBe("source-over");
      expect(at).toBeGreaterThan(callAfterSet(rig.rec, "fillStyle", SPINNER_PLATE, "fill"));
    }
    rig.rec.clear();
    rig.renderer.draw(frameOf(rig.world, { targets: spinnerAt(0.5), lamps: allLampsAt(0) }));
    expect(styledCalls(rig.rec, "strokeStyle", INLANE_LIT, "stroke")).toBe(0);
  });

  it("10 D-32: with reduced motion a lit plate that spins has a copper outline outside its teal one, up to 0.02 m larger on every side", () => {
    // Until Phase 10 the copper one gave way to the teal one, so a lit plate that turned looked
    // as if it were at rest (UI-09).
    const rig = makeRig();
    for (const [lit, spinning] of [
      [1, 1],
      [0.5, 1],
      [1, 0.4],
      [0, 1],
      [1, 0],
      [0, 0],
    ] as const) {
      rig.rec.clear();
      rig.renderer.draw(
        frameOf(rig.world, {
          targets: spinnerAt(0.8),
          movingParts: { ballScale: () => 1, spinnerOutline: () => spinning, targetOut: () => 1 },
          lamps: lampsAt({ [LAMP_SPINNER]: lit }),
          reducedMotion: true,
        }),
      );
      expect(styledCalls(rig.rec, "strokeStyle", INLANE_LIT, "stroke")).toBe(lit > 0 ? 1 : 0);
      expect(styledCalls(rig.rec, "strokeStyle", SPINNER_PLATE, "stroke")).toBe(
        spinning > 0 ? 1 : 0,
      );
      const size = (at: number) => [plateHalfWidthAt(rig.rec, at), plateHalfHeightAt(rig.rec, at)];
      const teal = lit > 0 ? callAfterSet(rig.rec, "strokeStyle", INLANE_LIT, "stroke") : Infinity;
      if (lit > 0) {
        const [w, h] = size(teal);
        expect(w).toBeCloseTo(0.285, 12);
        expect(h).toBeCloseTo(0.07, 12);
        expect(stateAt(rig.rec, teal, "globalAlpha", 1)).toBe(lit);
      }
      if (spinning > 0) {
        const copper = callAfterSet(rig.rec, "strokeStyle", SPINNER_PLATE, "stroke");
        const [w, h] = size(copper);
        expect(w).toBeCloseTo(0.285 + 0.02 * lit, 12);
        expect(h).toBeCloseTo(0.07 + 0.02 * lit, 12);
        expect(stateAt(rig.rec, copper, "globalAlpha", 1)).toBe(spinning);
        expect(stateAt(rig.rec, copper, "globalCompositeOperation", "")).toBe("lighter");
        // The teal one is drawn over it. 0.02 m apart, two lines of 0.016 m do not touch.
        expect(copper).toBeLessThan(teal);
        expect(stateAt(rig.rec, copper, "lineWidth", 0)).toBe(0.016);
      }
      expect(rig.rec.ctx.globalAlpha).toBe(1);
      expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
    }
  });

  it("without reduced motion there is no copper outline, and without `targets` no plate", () => {
    const rig = makeRig();
    const movingParts = { ballScale: () => 1, spinnerOutline: () => 1, targetOut: () => 1 };
    rig.renderer.draw(frameOf(rig.world, { targets: spinnerAt(0.8), movingParts }));
    expect(styledCalls(rig.rec, "strokeStyle", SPINNER_PLATE, "stroke")).toBe(0);
    rig.rec.clear();
    rig.renderer.draw(frameOf(rig.world, { movingParts }));
    expect(styledCalls(rig.rec, "fillStyle", SPINNER_PLATE, "fill")).toBe(0);
  });

  it("keeps the frame contract while it turns: no gradient, blur, filter, save or new layer; ends clean", () => {
    const rig = makeRig();
    const atResize = rig.layers.createCount;
    for (const reducedMotion of [false, true]) {
      for (let i = 0; i < 20; i++) {
        rig.rec.clear();
        rig.rec.ctx.globalAlpha = 0.3;
        rig.rec.ctx.globalCompositeOperation = "lighter";
        rig.renderer.draw(
          frameOf(rig.world, {
            targets: spinnerAt(0.5 + 0.1 * (i + 1), 0.5 + 0.1 * i),
            movingParts: { ballScale: () => 1, spinnerOutline: () => 0.5, targetOut: () => 0.5 },
            lamps: allLampsAt(0.7),
            alpha: 0.5,
            reducedMotion,
          }),
        );
        const names = new Set(callsOf(rig.rec).map((c) => c.name));
        for (const banned of [
          "createLinearGradient",
          "createRadialGradient",
          "createConicGradient",
          "save",
          "restore",
        ]) {
          expect(names.has(banned), banned).toBe(false);
        }
        expect(rig.rec.sets("shadowBlur")).toHaveLength(0);
        expect(rig.rec.sets("filter")).toHaveLength(0);
        expect(rig.rec.ctx.globalAlpha).toBe(1);
        expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
      }
    }
    expect(rig.layers.createCount).toBe(atResize);
  });
});

/** One fill or stroke of the last frame, in world meters. */
interface Mark {
  readonly index: number;
  readonly call: "fill" | "stroke";
  readonly color: unknown;
  /** Corners of the path, and half the drawn width of the line in x (0 for a fill). */
  readonly points: readonly (readonly [number, number])[];
  readonly halfWidth: number;
  readonly alpha: unknown;
  readonly composite: unknown;
}

/** Every fill and stroke in `color` up to the first bat, with scale and shift worked in. */
function marksOf(rig: Rig, color: string): Mark[] {
  const out: Mark[] = [];
  const props = new Map<string, unknown>([
    ["globalAlpha", 1],
    ["globalCompositeOperation", "source-over"],
  ]);
  let [sx, sy, tx, ty] = [1, 1, 0, 0];
  let points: [number, number][] = [];
  for (const [index, e] of rig.rec.log.entries()) {
    if (e.kind === "set") {
      props.set(e.name, e.value);
      continue;
    }
    const [a = 0, b = 0] = e.args as number[];
    if (e.name === "rotate") break;
    if (e.name === "setTransform") [sx, sy, tx, ty] = [1, 1, 0, 0];
    else if (e.name === "translate") [tx, ty] = [tx + sx * a, ty + sy * b];
    else if (e.name === "scale") [sx, sy] = [sx * a, sy * b];
    else if (e.name === "beginPath") points = [];
    else if (e.name === "moveTo" || e.name === "lineTo") points.push([tx + sx * a, ty + sy * b]);
    else if (e.name === "fill" || e.name === "stroke") {
      const drawn = props.get(e.name === "fill" ? "fillStyle" : "strokeStyle");
      if (drawn !== color) continue;
      out.push({
        index,
        call: e.name,
        color,
        points: [...points],
        halfWidth: e.name === "stroke" ? (sx * (props.get("lineWidth") as number)) / 2 : 0,
        alpha: props.get("globalAlpha"),
        composite: props.get("globalCompositeOperation"),
      });
    }
  }
  return out;
}

/** The largest x (m) a mark reaches. */
const reach = (m: Mark | undefined): number =>
  m ? Math.max(...m.points.map(([x]) => x)) + m.halfWidth : NaN;

const elementsOf = (rig: Rig, kind: ElementKind) =>
  rig.world.getElements().filter((el) => el.kind === kind);

describe("TableRenderer drop targets (09-14, TARG-01, 09 D-21, D-22)", () => {
  /** What the frame reads of the bank, with these targets standing. */
  const bankWith = (up: readonly number[]): NonNullable<RenderFrame["targets"]> => ({
    ...spinnerAt(0.5),
    isTargetUp: (id) => up.includes(id),
  });
  /** A bank at rest: each target fully out or gone. */
  const atRest = (up: readonly number[]) => ({
    ballScale: () => 1,
    spinnerOutline: () => 0,
    targetOut: (id: number) => (up.includes(id) ? 1 : 0),
  });
  const STATES = Array.from({ length: 8 }, (_, bits) =>
    [720, 721, 722].filter((_id, i) => (bits >> i) & 1),
  );

  it.each(STATES.map((up) => [up.length > 0 ? up.join(", ") : "none", up] as const))(
    "standing %s: a filled body with a bright front for each, and nothing for the others",
    (_name, up) => {
      const rig = makeRig();
      for (const reducedMotion of [false, true]) {
        rig.rec.clear();
        rig.renderer.draw(
          frameOf(rig.world, { targets: bankWith(up), movingParts: atRest(up), reducedMotion }),
        );
        const bodies = marksOf(rig, TARGET_BODY);
        const fronts = marksOf(rig, TARGET_FACE);
        expect([bodies.length, fronts.length]).toEqual([up.length, up.length]);
        up.forEach((id, i) => {
          const el = elementsOf(rig, "target").find((e) => e.id === id);
          const [body, front] = [bodies[i], fronts[i]];
          // The outline the slot has too, so all eight states are made of the same shapes.
          expect(body?.call).toBe("fill");
          expect(body?.points).toEqual(el?.vertices.map((v) => [v.x, v.y]));
          const a = el?.vertices[0]?.y ?? NaN;
          expect(front?.call).toBe("stroke");
          expect(front?.halfWidth).toBe(0.015);
          const [from = [], to = []] = front?.points ?? [];
          [0.055, a + 0.035].forEach((v, k) => expect(from[k]).toBeCloseTo(v, 12));
          [0.055, a + 0.165].forEach((v, k) => expect(to[k]).toBeCloseTo(v, 12));
          for (const m of [body, front]) {
            expect([m?.alpha, m?.composite]).toEqual([1, "source-over"]);
            expect(reach(m)).toBeLessThanOrEqual(0.07 + 1e-12);
          }
          expect(body && front && body.index < front.index).toBe(true);
        });
        // The slot below is baked, and the same in every state.
        expect(rig.renderer.bakeCount).toBe(1);
      }
    },
  );

  it("slides into the wall in 8 steps and out in 12: every x follows the pose, no y does (acceptance 14)", () => {
    const rig = makeRig();
    for (const [pose, ages] of [
      [targetDropPose, [0, 4, 7, 8]],
      [targetRisePose, [0, 6, 11, 12]],
    ] as const) {
      for (const age of ages) {
        const out = pose(age);
        rig.rec.clear();
        rig.renderer.draw(
          frameOf(rig.world, {
            targets: bankWith([720, 722]),
            movingParts: {
              ballScale: () => 1,
              spinnerOutline: () => 0,
              targetOut: (id) => (id === 721 ? out : 1),
            },
          }),
        );
        const mine = (color: string) =>
          marksOf(rig, color).filter((m) => (m.points[0]?.[1] ?? 0) > 2.4)[0];
        const [body, front] = [mine(TARGET_BODY), mine(TARGET_FACE)];
        if (out === 0) {
          // The next one down is all that is left below y 2.4.
          expect(body?.points[0]?.[1]).toBeCloseTo(2.64, 12);
          expect(marksOf(rig, TARGET_FACE)).toHaveLength(2);
          continue;
        }
        const el = elementsOf(rig, "target")[1];
        el?.vertices.forEach((v, i) => {
          expect(body?.points[i]?.[0]).toBeCloseTo(v.x * out, 12);
          expect(body?.points[i]?.[1]).toBeCloseTo(v.y, 12);
        });
        expect(reach(body)).toBeCloseTo(0.07 * out, 12);
        expect(reach(front)).toBeCloseTo(0.07 * out, 12);
        // The front line never hangs out over the cabinet either.
        expect((front?.points[0]?.[0] ?? NaN) - (front?.halfWidth ?? NaN)).toBeGreaterThan(0);
      }
    }
  });

  it("with reduced motion a target is there or gone on the next frame, whatever its pose", () => {
    const rig = makeRig();
    for (const [up, out] of [
      [[720, 721, 722], 0.2],
      [[720, 722], 0.9],
    ] as const) {
      rig.rec.clear();
      const movingParts = { ballScale: () => 1, spinnerOutline: () => 0, targetOut: () => out };
      rig.renderer.draw(
        frameOf(rig.world, { targets: bankWith(up), movingParts, reducedMotion: true }),
      );
      const fronts = marksOf(rig, TARGET_FACE);
      expect(fronts.map((m) => m.points[0]?.[1])).toHaveLength(up.length);
      for (const m of fronts) expect(reach(m)).toBeCloseTo(0.07, 12);
    }
  });

  it("without `movingParts` it follows the rules, and without `targets` none is drawn", () => {
    const rig = makeRig();
    rig.renderer.draw(frameOf(rig.world, { targets: bankWith([721]) }));
    expect(marksOf(rig, TARGET_BODY)).toHaveLength(1);
    rig.rec.clear();
    rig.renderer.draw(frameOf(rig.world, { movingParts: atRest([721]) }));
    expect(marksOf(rig, TARGET_BODY)).toHaveLength(0);
  });

  it("the hit flash stays at its place over the slot while the target leaves", () => {
    const rig = makeRig();
    const flash = trackerFor(rig.world);
    flash.record(721, 1);
    for (const reducedMotion of [false, true]) {
      rig.rec.clear();
      const movingParts = {
        ballScale: () => 1,
        spinnerOutline: () => 0,
        targetOut: (id: number) => (id === 721 ? 0.4 : 1),
      };
      rig.renderer.draw(
        frameOf(rig.world, { targets: bankWith([720, 722]), movingParts, flash, reducedMotion }),
      );
      const [hit, ...more] = marksOf(rig, FLASH_TARGET);
      expect(more).toHaveLength(0);
      expect(hit?.points[0]?.[0]).toBeCloseTo(0.055, 12);
      expect(reach(hit)).toBeCloseTo(0.07, 12);
      expect(hit?.composite).toBe("source-over");
      const faces = marksOf(rig, TARGET_FACE).filter((m) => (m.points[0]?.[1] ?? 9) < 2.6);
      for (const m of faces) expect(m.index).toBeLessThan(hit?.index ?? -1);
    }
  });

  it("is drawn after the other flashes and before the plate, the bats and the ball", () => {
    const rig = makeRig();
    const flash = trackerFor(rig.world);
    flash.record(120, 1);
    rig.renderer.draw(
      frameOf(rig.world, { targets: bankWith([720]), movingParts: atRest([720]), flash }),
    );
    const at = marksOf(rig, TARGET_BODY)[0]?.index ?? -1;
    expect(marksOf(rig, FLASH_WALL)[0]?.index).toBeLessThan(at);
    expect(callAfterSet(rig.rec, "fillStyle", SPINNER_PLATE, "fill")).toBeGreaterThan(at);
  });

  it("keeps the frame contract while the bank moves: nothing is made, and the state ends clean", () => {
    const rig = makeRig();
    const atResize = rig.layers.createCount;
    const flash = trackerFor(rig.world);
    for (const id of [720, 721, 722]) flash.record(id, 1);
    for (const reducedMotion of [false, true]) {
      for (let i = 0; i <= 20; i++) {
        rig.rec.clear();
        rig.rec.ctx.globalAlpha = 0.3;
        rig.rec.ctx.globalCompositeOperation = "lighter";
        rig.renderer.draw(
          frameOf(rig.world, {
            targets: bankWith([720]),
            movingParts: { ballScale: () => 1, spinnerOutline: () => 0, targetOut: () => i / 20 },
            flash,
            alpha: 0.5,
            reducedMotion,
          }),
        );
        flash.tick();
        for (const m of marksOf(rig, TARGET_BODY)) {
          expect([m.alpha, m.composite]).toEqual([1, "source-over"]);
        }
        const names = new Set(callsOf(rig.rec).map((c) => c.name));
        for (const banned of [
          "createLinearGradient",
          "createRadialGradient",
          "createConicGradient",
          "createPattern",
          "clip",
          "save",
          "restore",
        ]) {
          expect(names.has(banned), banned).toBe(false);
        }
        expect(rig.rec.sets("shadowBlur")).toHaveLength(0);
        expect(rig.rec.sets("filter")).toHaveLength(0);
        expect(rig.rec.ctx.globalAlpha).toBe(1);
        expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
        // The next parts are drawn in plain meters again.
        const plate = callAfterSet(rig.rec, "fillStyle", SPINNER_PLATE, "fill");
        const last = lastCallBefore(rig.rec, plate, "setTransform");
        expect(last && isWorldTransform(last, rig.view)).toBe(true);
        const [scaled, reset] = [
          lastCallIndexBefore(rig.rec, plate, "scale"),
          lastCallIndexBefore(rig.rec, plate, "setTransform"),
        ];
        expect(scaled).toBeLessThan(reset);
      }
    }
    expect(rig.layers.createCount).toBe(atResize);
  });
});

/** The resolved "post" element's bar: the one field the sensor and the drawing share. */
function postBar(rig: Rig): Bar {
  const bar = rig.world.getElements().find((e) => e.kind === "post")?.bar;
  if (!bar) throw new Error("no post element");
  return bar;
}

/** The two round ends of the bar traced for the fill or stroke at log index `at`. */
function barArcs(rec: Recorder, at: number): (readonly unknown[])[] {
  const begin = lastCallIndexBefore(rec, at, "beginPath");
  return rec.log
    .slice(begin, at)
    .filter((e): e is CallEntry => e.kind === "call" && e.name === "arc")
    .map((e) => e.args);
}

/** Expect a bar at `scale` times the size of `bar`: two half circles, left and right. */
function expectBarPath(rec: Recorder, at: number, bar: Bar, scale: number): void {
  const { center, halfSpan, radius } = bar;
  const ends = barArcs(rec, at);
  expect(ends).toHaveLength(2);
  for (const [k, side] of [-1, 1].entries()) {
    const want = [
      center.x + side * scale * halfSpan,
      center.y,
      scale * radius,
      (-side * Math.PI) / 2,
      (-side * Math.PI) / 2 + Math.PI,
    ];
    want.forEach((v, i) => expect(ends[k]?.[i]).toBeCloseTo(v, 12));
  }
}

/** Expect `draws` to be one halo of radius `r` as long as `bar`, in three parts that meet. */
function expectBarHalo(draws: readonly CallEntry[], bar: Bar, r: number): void {
  expect(draws).toHaveLength(3);
  const { center, halfSpan } = bar;
  const edges = [
    [center.x - halfSpan - r, r],
    [center.x - halfSpan, 2 * halfSpan],
    [center.x + halfSpan, r],
  ];
  for (const [k, d] of draws.entries()) {
    const canvas = d.args[0] as { width: number };
    const [sx, sy, sw, sh, x, y, w, h] = d.args.slice(1) as number[];
    const n = canvas.width;
    expect([sx, sy, sw, sh]).toEqual(
      [
        [0, 0, n / 2, n],
        [n / 2 - 0.5, 0, 1, n],
        [n / 2, 0, n / 2, n],
      ][k],
    );
    expect(x).toBeCloseTo(edges[k]?.[0] ?? NaN, 12);
    expect(w).toBeCloseTo(edges[k]?.[1] ?? NaN, 12);
    expect(y).toBeCloseTo(center.y - r, 12);
    expect(h).toBeCloseTo(2 * r, 12);
  }
}

/** drawImage calls of the SAVE_LIT lamp halo sprite. */
function saveHaloDraws(rig: Rig): CallEntry[] {
  const canvas = lampHaloCanvas(rig, SAVE_LIT);
  return rig.rec.calls("drawImage").filter((c) => c.args[0] === canvas);
}

describe("TableRenderer ball in the saucer (09-19, SCOOP-01, 09 D-22)", () => {
  const ALPHAS = [0, 0.5, 1] as const;

  /** The game of main.ts with its loop, one drawn frame at a time. */
  function play() {
    const rig = makeRig();
    const { world } = rig;
    const cup = world.getElements().find((el) => el.kind === "saucer")?.circle?.center;
    if (!cup) throw new Error("no saucer");
    const game = composeGame(world);
    const parts = new MovingParts(game.targets, world.getElements());
    const loop = new FixedStepLoop(world);
    let start = true;
    const before = (): void => {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, start });
      start = false;
    };
    const after = (): void => {
      game.afterStep();
      parts.update();
    };
    const step = (): void => void expect(loop.advance(FIXED_DT * 1000, before, after)).toBe(1);
    /** Draw at `alpha` as main.ts does. Returns each ball's place and size, and the shadows. */
    const draw = (alpha: number) => {
      const balls: MutableBall[] = [];
      interpolateBalls(loop.previous, loop.current, alpha, balls);
      rig.rec.clear();
      const { targets } = game;
      rig.renderer.draw(frameOf(world, { balls, alpha, targets, movingParts: parts }));
      const calls = callsOf(rig.rec);
      const drawn = calls.flatMap((c, i) => {
        const next = calls[i + 1];
        if (c.name !== "translate" || next?.name === "rotate") return [];
        const [x, y] = c.args as number[];
        return [{ x, y, size: next?.name === "scale" ? (next.args[0] as number) : 1 }];
      });
      return { balls, drawn, shadows: shadowDraws(rig).length };
    };
    return { world, cup, game, loop, step, draw };
  }

  it("the first frame after a catch draws the ball at the cup's center, for alpha 0, 0.5 and 1 (09-UI-SPEC acceptance 16)", () => {
    const { world, cup, game, loop, step, draw } = play();
    step();
    // As fast as the hardest shot over the cup (14.7 m/s, 09-18) and 0.075 m beside its middle:
    // just outside its edge in one step, and 0.12 m past it in the next.
    const id = world.addBall({ x: cup.x + 0.075, y: cup.y + 0.1515, vy: -14.7 });
    for (let n = 0; !game.targets.isHolding(); n++) {
      if (n > 3) throw new Error("not caught");
      step();
    }
    expect(game.targets.getHeldBallId()).toBe(id);
    // The snapshots do not know of the catch: they were taken before the rules ran.
    const seen = loop.current.find((b) => b.id === id);
    expect(Math.hypot((seen?.x ?? NaN) - cup.x, (seen?.y ?? NaN) - cup.y)).toBeCloseTo(0.12, 2);

    for (const alpha of ALPHAS) {
      const { balls, drawn, shadows } = draw(alpha);
      const other = balls.find((b) => b.id !== id);
      expect(drawn).toHaveLength(2);
      // The served ball beside it stays where it is, with its shadow (T-09-54).
      expect(drawn[0]).toEqual({ x: other?.x, y: other?.y, size: 1 });
      expect([drawn[1]?.x, drawn[1]?.y]).toEqual([cup.x, cup.y]);
      expect(drawn[1]?.size).toBeCloseTo(1 - (0.06 * alpha) / 6, 12);
      expect(shadows).toBe(1);
    }
  });

  it("it stays there at 0.94 of its size, without a shadow, and leaves without a jump", () => {
    const { world, cup, game, step, draw } = play();
    step();
    const id = world.addBall({ x: cup.x, y: cup.y - 0.09, vy: 1 });
    while (!game.targets.isHolding()) step();
    for (let left = game.targets.getHoldLeft(); left > 1; left--) {
      step();
      const { drawn, shadows } = draw(0.5);
      expect([drawn[1]?.x, drawn[1]?.y, shadows]).toEqual([cup.x, cup.y, 1]);
      if (left < 110) expect(drawn[1]?.size).toBeCloseTo(0.94, 12);
    }
    step();
    expect(game.targets.isHolding()).toBe(false);
    // On its way: the shadow is back at once, and each frame goes on from the last one.
    let last = cup.x;
    for (let n = 0; n < 8; n++) {
      if (n > 0) step();
      for (const alpha of ALPHAS) {
        const { balls, drawn, shadows } = draw(alpha);
        const own = balls.findIndex((b) => b.id === id);
        expect(shadows).toBe(2);
        expect(drawn[own]?.x).toBe(balls[own]?.x);
        expect(drawn[own]?.x).toBeLessThanOrEqual(last + 1e-9);
        expect(drawn[own]?.x).toBeGreaterThan(last - 0.01);
        expect(drawn[own]?.size).toBeCloseTo(1 - 0.01 * Math.max(0, 6 - n - alpha), 12);
        last = drawn[own]?.x ?? NaN;
      }
    }
    expect(last).toBeLessThan(cup.x - 0.02);
  });

  /** The ring at `level` with its glow swollen by `swell`: its marks up to the first bat. */
  function drawRing(level: number, swell: number, extra: Partial<RenderFrame> = {}) {
    const rig = makeRig();
    const lamps = { ...lampsAt({ [LAMP_SAUCER]: level }), saucerSwell: () => swell };
    rig.renderer.draw(frameOf(rig.world, { lamps, alpha: 0.5, ...extra }));
    const [halo, ...halos] = lampHaloDraws(rig);
    expect(halos).toEqual([]);
    return { rig, halo, at: (name: string, i: number) => stateAt(rig.rec, i, name, null) };
  }

  it("the ring at its level: a picture of a blue stroke 0.3 radii wide, its glow under lighter, and the hole dark again over the glow", () => {
    for (const level of [0.3, 1]) {
      const { rig, halo, at } = drawRing(level, 0);
      const { log } = rig.rec;
      const [lens, ...lenses] = lensDraws(rig, SAUCER_LIT);
      if (!lens) throw new Error("no ring");
      expect(lenses).toEqual([]);
      const stroke = callAfterSet(lens.baked, "strokeStyle", SAUCER_LIT, "stroke");
      expect(stateAt(lens.baked, stroke, "lineWidth", 0)).toBeCloseTo(0.3 * BALL_RADIUS_M, 12);
      expect([at("globalAlpha", lens.at), at("globalCompositeOperation", lens.at)]).toEqual([
        level,
        "source-over",
      ]);
      if (!halo) throw new Error("no glow");
      const glow = log.indexOf(halo);
      expect(glow).toBeGreaterThan(lens.at);
      expect(halo.args[0]).toBe(lampHaloCanvas(rig, SAUCER_LIT));
      expect([at("globalAlpha", glow), at("globalCompositeOperation", glow)]).toEqual([
        level,
        "lighter",
      ]);
      // Without this the brightest part of the glow would fill the hole under the ball.
      const hole = callAfterSet(rig.rec, "fillStyle", SAUCER_HOLE, "fill");
      expect(hole).toBeGreaterThan(glow);
      expect([at("globalAlpha", hole), at("globalCompositeOperation", hole)]).toEqual([
        1,
        "source-over",
      ]);
      const [x, y, r] = (lastCallBefore(rig.rec, hole, "arc")?.args ?? []) as number[];
      expect([x, y]).toEqual([1.45, 4.6]);
      expect(r).toBeCloseTo(1.25 * BALL_RADIUS_M, 12);
      expect(hole).toBeLessThan(log.findIndex((e) => e.kind === "call" && e.name === "rotate"));
      // No white line on a closed ring (UI-04).
      expect(rig.rec.sets("strokeStyle").map((e) => e.value)).not.toContain(LAMP_HOTSPOT);
    }
    // A dark ring draws nothing: the baked hole is enough.
    const dark = makeRig();
    dark.renderer.draw(frameOf(dark.world, { lamps: lampsAt({}) }));
    expect(dark.rec.sets("fillStyle").map((e) => e.value)).not.toContain(SAUCER_HOLE);
  });

  it("its glow grows from 2.2 to 3 ball radii with the warning, and stays 2.2 with reduced motion (09-UI-SPEC acceptance 17)", () => {
    const radius = (swell: number, reducedMotion: boolean): number => {
      const [x = NaN, y = NaN, w = NaN, h = NaN] = (drawRing(0.8, swell, {
        reducedMotion,
      }).halo?.args.slice(1) ?? []) as number[];
      expect(h).toBe(w);
      expect([x + w / 2, y + w / 2].map((v) => Math.round(v * 1e9) / 1e9)).toEqual([1.45, 4.6]);
      return w / 2 / BALL_RADIUS_M;
    };
    for (const swell of [0, 0.25, 0.5, 1]) {
      expect(radius(swell, false)).toBeCloseTo(2.2 + 0.8 * swell, 9);
      expect(radius(swell, true)).toBeCloseTo(2.2, 9);
    }
  });

  it("keeps the frame contract through a whole hold: nothing is made, and the state ends clean (acceptance 24)", () => {
    const rig = makeRig();
    const { renderer, layers } = rig;
    const atResize = layers.createCount;
    const targets = { ...spinnerAt(0.5), isHolding: () => true, getHeldBallId: () => 1 };
    for (let i = 0; i <= 20; i++) {
      rig.rec.clear();
      renderer.draw(
        frameOf(rig.world, {
          targets,
          movingParts: { ballScale: () => 0.94, spinnerOutline: () => 0, targetOut: () => 1 },
          lamps: { ...allLampsAt(1), saucerSwell: () => i / 20 },
          alpha: i / 20,
        }),
      );
      const names = new Set(callsOf(rig.rec).map((c) => c.name));
      for (const banned of ["createLinearGradient", "createRadialGradient", "save", "restore"]) {
        expect(names.has(banned), banned).toBe(false);
      }
      expect(rig.rec.sets("shadowBlur")).toHaveLength(0);
      expect(rig.rec.sets("filter")).toHaveLength(0);
      expect(rig.rec.ctx.globalAlpha).toBe(1);
      expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
    }
    expect(layers.createCount).toBe(atResize);
  });

  it("without `movingParts` it is drawn in the cup at its full size, and without a saucer where it is", () => {
    const rig = makeRig();
    const held = { ...spinnerAt(0.5), isHolding: () => true, getHeldBallId: () => 1 };
    const at = (r: Rig): unknown[] => {
      r.rec.clear();
      r.renderer.draw(frameOf(r.world, { targets: held }));
      const calls = callsOf(r.rec);
      const [ball] = calls.filter(
        (c, i) => c.name === "translate" && calls[i + 1]?.name !== "rotate",
      );
      expect(r.rec.calls("scale")).toEqual([]);
      return [ball?.args, shadowDraws(r).length];
    };
    expect(at(rig)).toEqual([[1.45, 4.6], 0]);
    const world = new PlanckWorld({ table: TABLE_SPEC.filter((el) => el.kind !== "saucer") });
    const renderer = new TableRenderer(rig.canvas, rig.rec.ctx, rig.layers, world);
    const first = rig.layers.createCount;
    renderer.resize(rig.view);
    const own = { ...rig, world, renderer };
    expect(at(own)[0]).toEqual([1.2, 3.4]);
    const shadow = rig.layers.layers[first + SHADOW_LAYER_INDEX]?.canvas;
    expect(rig.rec.calls("drawImage").filter((c) => c.args[0] === shadow)).toHaveLength(1);
  });
});

describe("TableRenderer ball-save ring and post flourish (plan 06-10, D-07, D-10, D-24)", () => {
  it("the ring at level 1: the picture of a closed SAVE_LIT stroke at 0.035 m, the SAVE_LIT halo under lighter, and no white line (phase 9, D-26, UI-04)", () => {
    const rig = makeRig();
    const s = shapeOf(LAMP_SAVE);
    rig.renderer.draw(frameOf(rig.world, { lamps: lampsAt({ [LAMP_SAVE]: 1 }) }));

    // 1. The lens: a picture of the 48-point ring, closed, stroked SAVE_LIT at the ring width.
    expect(styledCalls(rig.rec, "strokeStyle", SAVE_LIT, "stroke")).toBe(0);
    const [picture, ...pictures] = lensDraws(rig, SAVE_LIT);
    if (!picture) throw new Error("no ring");
    expect(pictures).toEqual([]);
    const { at: lens, baked } = picture;
    expect(stateAt(rig.rec, lens, "globalAlpha", 1)).toBe(1);
    expect(stateAt(rig.rec, lens, "globalCompositeOperation", "source-over")).toBe("source-over");
    const stroke = callAfterSet(baked, "strokeStyle", SAVE_LIT, "stroke");
    expect(stateAt(baked, stroke, "lineWidth", 0)).toBe(0.035);
    const begin = lastCallIndexBefore(baked, stroke, "beginPath");
    const path = baked.log.slice(begin, stroke).filter((e): e is CallEntry => e.kind === "call");
    expect(path.filter((c) => c.name === "moveTo")).toHaveLength(1);
    expect(path.filter((c) => c.name === "lineTo")).toHaveLength(47);
    expect(path.filter((c) => c.name === "closePath")).toHaveLength(1);

    // 2. The halo: the SAVE_LIT sprite stretched along the bar, under lighter.
    const halos = lampHaloDraws(rig);
    for (const d of halos) expect(d.args[0]).toBe(lampHaloCanvas(rig, SAVE_LIT));
    expectBarHalo(halos, postBar(rig), s.haloRadius);
    const haloAt = halos[0] ? rig.rec.log.indexOf(halos[0]) : -1;
    expect(stateAt(rig.rec, haloAt, "globalCompositeOperation", "source-over")).toBe("lighter");

    // 3. No hot-spot: a closed ring has none, every other lens keeps its own.
    expect(rig.rec.sets("strokeStyle").filter((e) => e.value === LAMP_HOTSPOT)).toHaveLength(0);
    expect(rig.rec.sets("fillStyle").filter((e) => e.value === LAMP_HOTSPOT)).toHaveLength(0);

    expect(lens).toBeLessThan(haloAt);
    expect(rig.rec.ctx.globalAlpha).toBe(1);
    expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
  });

  it("with every lamp lit, every lens but the closed ones, the suns, the rays and the stars has its hot-spot (phase 9, UI-04, 11-UI-SPEC, 12-UI-SPEC)", () => {
    const rig = makeRig();
    const all = Object.fromEntries(LAMP_SHAPES.map((s) => [s.lamp, 1]));
    rig.renderer.draw(frameOf(rig.world, { lamps: lampsAt(all) }));
    const old = LAMP_SHAPES.filter((s) => s.lit !== DAWN_LIT && s.lit !== FIRST_LIT);
    const open = old.filter((s) => s.style === "stroke" && !s.closed);
    const filled = old.filter((s) => s.style === "fill");
    // The bar of the ball save, the ring of the saucer (09-19) and the six goals (10-06), and
    // the two suns and the rays (11-08), and the four stars (12-09).
    expect(open.length + filled.length).toBe(LAMP_SHAPES.length - 8 - 3 - 4);
    expect(styledCalls(rig.rec, "strokeStyle", LAMP_HOTSPOT, "stroke")).toBe(open.length);
    expect(styledCalls(rig.rec, "fillStyle", LAMP_HOTSPOT, "fill")).toBe(filled.length);
  });

  it("draws all lenses, then all glows, then all hot-spots, so the compositing changes twice for any number of lamps (10-12)", () => {
    const rig = makeRig();
    const { rec } = rig;
    rig.renderer.draw(frameOf(rig.world, { lamps: allLampsAt(1) }));
    const at = (calls: readonly CallEntry[]) => calls.map((c) => rec.log.indexOf(c));
    const glows = at(lampHaloDraws(rig));
    // The bar of the ball save has three pieces, and the rays have no halo.
    expect(glows).toHaveLength(LAMP_SHAPES.length - 1 + 2);
    const [first, last] = [Math.min(...glows), Math.max(...glows)];
    const lensColors = LAMP_SHAPES.map((s) => s.lit);
    const paints = rec.log.flatMap((e, i) => {
      if (e.kind !== "call" || (e.name !== "fill" && e.name !== "stroke")) return [];
      return [{ i, color: stateAt(rec, i, `${e.name}Style`, "") as string }];
    });
    const spots = paints.filter(({ color }) => color === LAMP_HOTSPOT).map(({ i }) => i);
    expect(Math.min(...spots)).toBeGreaterThan(last);
    const lenses = paints.filter(({ i, color }) => i < first && lensColors.includes(color));
    const pictures = BAKED_COLORS.flatMap((color) => lensDraws(rig, color));
    expect(lenses.length + pictures.length).toBe(LAMP_SHAPES.length);
    expect(Math.max(...pictures.map((d) => d.at))).toBeLessThan(first);
    const changes = rec.log.slice(first, last).filter((e) => e.name === "globalCompositeOperation");
    expect(changes).toEqual([]);
    expect(stateAt(rec, first, "globalCompositeOperation", "")).toBe("lighter");
    expect(stateAt(rec, Math.min(...spots), "globalCompositeOperation", "")).toBe("source-over");
  });

  it("with every lamp lit the live frame strokes no closed path of a lamp: both rings and the six goals are pictures (11 D-36)", () => {
    const rig = makeRig();
    const { rec } = rig;
    rig.renderer.draw(frameOf(rig.world, { lamps: allLampsAt(1) }));
    const strokes = rec.log.flatMap((e, i) => {
      if (e.kind !== "call" || e.name !== "stroke") return [];
      const color = stateAt(rec, i, "strokeStyle", "") as string;
      if (!LAMP_COLORS.includes(color)) return [];
      const path = rec.log.slice(lastCallIndexBefore(rec, i, "beginPath"), i);
      return [{ color, closed: path.some((p) => p.name === "closePath") }];
    });
    expect(strokes.filter(({ closed }) => closed)).toEqual([]);
    // The open ones, the three rollovers, are found: the search does not pass by being blind.
    expect(strokes.map(({ color }) => color)).toEqual([ROLLOVER_LIT, ROLLOVER_LIT, ROLLOVER_LIT]);
    const pictures = BAKED_COLORS.map((color) => lensDraws(rig, color).length);
    expect(pictures).toEqual([1, 1, 6, 3, 4]);
  });

  it.each([1, 0.4])(
    "a star at level %f is one picture and one glow at that level, without a hot-spot, and dark it makes no draw call (12-UI-SPEC acceptance 10)",
    (level) => {
      const stars = LAMP_SHAPES.filter((s) => s.lit === FIRST_LIT);
      expect(stars).toHaveLength(4);
      for (const star of stars) {
        const draws = [level, 0].map((of) => {
          const rig = makeRig();
          rig.renderer.draw(frameOf(rig.world, { lamps: lampsAt({ [star.lamp]: of }) }));
          const calls = callsOf(rig.rec).length;
          return { rig, calls, lenses: lensDraws(rig, FIRST_LIT), halos: lampHaloDraws(rig) };
        });
        const [lit, dark] = draws;
        if (!lit || !dark) throw new Error("no draw");
        expect([lit.lenses.length, lit.halos.length]).toEqual([1, 1]);
        const { rec } = lit.rig;
        const halo = lit.halos[0]?.args as number[];
        expect(stateAt(rec, lit.lenses[0]?.at ?? -1, "globalAlpha", 1)).toBe(level);
        expect(halo.slice(1)).toEqual([
          expect.closeTo(star.cx - 0.17, 9),
          expect.closeTo(star.cy - 0.17, 9),
          expect.closeTo(0.34, 9),
          expect.closeTo(0.34, 9),
        ]);
        expect(rec.sets("fillStyle").filter((e) => e.value === LAMP_HOTSPOT)).toEqual([]);
        // The two pictures are all there is more than without the star.
        expect([dark.lenses.length, dark.halos.length]).toEqual([0, 0]);
        expect(lit.calls - dark.calls).toBe(2);
      }
    },
  );

  it("the static layer is the same with and without the four stars (12-UI-SPEC acceptance 10)", () => {
    const { world, view } = makeRig();
    const [having, without] = [LAMP_SHAPES, LAMP_SHAPES.filter((s) => s.lit !== FIRST_LIT)].map(
      (shapes) => {
        const rec = createRecordingContext();
        bakeStatic(rec.ctx, world.getElements(), view, shapes);
        return rec.log;
      },
    );
    expect(having?.length).toBeGreaterThan(100);
    expect(having).toEqual(without);
  });

  it("a post at age 0 (rise start, flash 1): after the flash pass and before the bats, a dim SAVE_LIT bar at 0.7 of its size, a 0.02 m SAVE_LIT rim, and the ring's SAVE_LIT halo under lighter", () => {
    const rig = makeRig();
    // The drawn bar reads the sensor's own field (T-6-21).
    const post = postBar(rig);
    const flash = trackerFor(rig.world);
    flash.record(202, 1);
    rig.renderer.draw(frameOf(rig.world, { lamps: postAt(0), flash, alpha: 0 }));

    // The body: dim, so that it does not look like a third bat (phase 9, UI-01).
    expect(styledCalls(rig.rec, "fillStyle", SAVE_LIT, "fill")).toBe(1);
    const body = callAfterSet(rig.rec, "fillStyle", SAVE_LIT, "fill");
    expectBarPath(rig.rec, body, post, 0.7);
    expect(stateAt(rig.rec, body, "globalAlpha", 1)).toBe(0.35);
    // Right under it, on the same path, a dark one: the lamp stays lit through the grace
    // of a kick, and its glow would shine through the dim body (measured, UI-01).
    const base = lastCallIndexBefore(rig.rec, body, "fill");
    expect(base).toBeGreaterThan(lastCallIndexBefore(rig.rec, body, "beginPath"));
    expect(stateAt(rig.rec, base, "fillStyle", "")).toBe(BG_BOTTOM);
    expect(stateAt(rig.rec, base, "globalAlpha", 0)).toBe(1);
    expect(stateAt(rig.rec, body, "globalCompositeOperation", "source-over")).toBe("source-over");

    // The rim.
    expect(styledCalls(rig.rec, "strokeStyle", SAVE_LIT, "stroke")).toBe(1);
    const rim = callAfterSet(rig.rec, "strokeStyle", SAVE_LIT, "stroke");
    expect(stateAt(rig.rec, rim, "lineWidth", 0)).toBe(0.02);
    expect(stateAt(rig.rec, rim, "globalAlpha", 0)).toBe(1);
    expectBarPath(rig.rec, rim, post, 0.7);
    expect(stateAt(rig.rec, rim, "globalCompositeOperation", "source-over")).toBe("source-over");

    // The flash halo: the ring's SAVE_LIT halo, at full length from the first frame.
    const halos = saveHaloDraws(rig);
    expectBarHalo(halos, post, shapeOf(LAMP_SAVE).haloRadius);
    const haloAt = halos[0] ? rig.rec.log.indexOf(halos[0]) : -1;
    expect(stateAt(rig.rec, haloAt, "globalCompositeOperation", "source-over")).toBe("lighter");
    expect(stateAt(rig.rec, haloAt, "globalAlpha", 1)).toBe(1);

    // Pass order: the bumper flash halo, then the post, then the first bat.
    const bumperHalo = rig.rec
      .calls("drawImage")
      .find((c) => c.args[0] === rig.layers.layers[1]?.canvas);
    const bumperAt = bumperHalo ? rig.rec.log.indexOf(bumperHalo) : -1;
    const firstRotate = rig.rec.log.findIndex((e) => e.kind === "call" && e.name === "rotate");
    expect(bumperAt).toBeGreaterThan(0);
    expect(bumperAt).toBeLessThan(body);
    expect(body).toBeLessThan(rim);
    expect(rim).toBeLessThan(haloAt);
    expect(haloAt).toBeLessThan(firstRotate);

    expect(rig.rec.ctx.globalAlpha).toBe(1);
    expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
  });

  it("a post at age 63 (mid-sink): the bar at 0.85 of its size and half of its alphas, and no halo once the flash has decayed", () => {
    const rig = makeRig();
    rig.renderer.draw(frameOf(rig.world, { lamps: postAt(63) }));
    const body = callAfterSet(rig.rec, "fillStyle", SAVE_LIT, "fill");
    expect(body).toBeGreaterThan(0);
    expectBarPath(rig.rec, body, postBar(rig), 0.85);
    expect(stateAt(rig.rec, body, "globalAlpha", 1)).toBeCloseTo(0.35 * 0.5, 12);
    const base = lastCallIndexBefore(rig.rec, body, "fill");
    expect(stateAt(rig.rec, base, "fillStyle", "")).toBe(BG_BOTTOM);
    expect(stateAt(rig.rec, base, "globalAlpha", 1)).toBeCloseTo(0.5, 12);
    const rim = callAfterSet(rig.rec, "strokeStyle", SAVE_LIT, "stroke");
    expect(stateAt(rig.rec, rim, "globalAlpha", 1)).toBeCloseTo(0.5, 12);
    expect(saveHaloDraws(rig)).toHaveLength(0);
    expect(setsLighter(rig.rec)).toBe(false);
    expect(rig.rec.ctx.globalAlpha).toBe(1);
    expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
  });

  it("with no flourish (postAge -1, age 75 or later) or no lamps, nothing post-related is drawn", () => {
    const rig = makeRig();
    for (const lamps of [postAt(-1), postAt(75), postAt(200), null]) {
      rig.rec.clear();
      rig.renderer.draw(frameOf(rig.world, { lamps, plungerCharge: 0 }));
      expect(rig.rec.sets("fillStyle").filter((e) => e.value === SAVE_LIT)).toHaveLength(0);
      expect(rig.rec.sets("strokeStyle").filter((e) => e.value === SAVE_LIT)).toHaveLength(0);
      expect(saveHaloDraws(rig)).toHaveLength(0);
      expect(setsLighter(rig.rec)).toBe(false);
      expect(rig.rec.calls("drawImage")).toHaveLength(1 + 1);
    }
  });

  it("ten frames across the flourish keep the frame contract: no gradient, blur, text, save/restore or new layer; ends clean", () => {
    const rig = makeRig();
    const atResize = rig.layers.createCount;
    const allowed = new Set<unknown>(rig.layers.layers.map((l) => l.canvas));
    for (const age of [0, 1.5, 2, 3, 10, 30, 51, 60, 70, 74.5]) {
      rig.rec.clear();
      rig.rec.ctx.globalAlpha = 0.3;
      rig.rec.ctx.globalCompositeOperation = "lighter";
      rig.renderer.draw(frameOf(rig.world, { lamps: postAt(age), alpha: 0.5 }));
      expect(rig.rec.calls("createLinearGradient")).toHaveLength(0);
      expect(rig.rec.calls("createRadialGradient")).toHaveLength(0);
      expect(
        rig.rec.sets("shadowBlur").filter((s) => typeof s.value !== "number" || s.value > 0),
      ).toHaveLength(0);
      expect(rig.rec.calls("fillText")).toHaveLength(0);
      expect(rig.rec.calls("strokeText")).toHaveLength(0);
      expect(rig.rec.calls("save")).toHaveLength(0);
      expect(rig.rec.calls("restore")).toHaveLength(0);
      for (const d of rig.rec.calls("drawImage")) expect(allowed.has(d.args[0])).toBe(true);
      // The flash never reaches farther than the ring's halo (T-6-20).
      const flashes = saveHaloDraws(rig);
      if (flashes.length > 0) expectBarHalo(flashes, postBar(rig), shapeOf(LAMP_SAVE).haloRadius);
      expect(rig.rec.ctx.globalAlpha).toBe(1);
      expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
    }
    expect(rig.layers.createCount).toBe(atResize);
  });
});

/** Effects with a still shake and the given particles. */
function particleEffects(particles: ParticlePool): EffectsReader {
  return { shake: new ShakeTracker(), particles };
}

/**
 * A pool with 3 live bumper sparks, 2 live sling sparks, 1 live ring and one
 * dead spark, each live one ticked once so px/py trail x/y.
 */
function livePool(): ParticlePool {
  const p = new ParticlePool();
  p.emitSpark(SPARK_BUMPER, 1, 1, 1, 0, 0, 2, 2, 2 * FIXED_DT, 2 * FIXED_DT);
  for (let i = 0; i < 3; i++) p.tick();
  p.emitSpark(SPARK_BUMPER, 1.5, 4, 1, 0, 0, 2, 2, 0.4, 0.4);
  p.emitSpark(SPARK_BUMPER, 1.5, 4, 0, -1, 0, 0.5, 0.5, 0.4, 0.4);
  p.emitSpark(SPARK_BUMPER, 1.5, 4, -0.6, 0.8, 0, 3, 3, 0.4, 0.4);
  p.emitSpark(SPARK_SLING, 0.8, 6, 0.8, -0.6, 0, 1.5, 1.5, 0.3, 0.3);
  p.emitSpark(SPARK_SLING, 0.8, 6, 0.6, -0.8, 0, 2.2, 2.2, 0.3, 0.3);
  p.emitRing(RING, 1.5, 4, 0.12, 24 * FIXED_DT);
  p.tick();
  return p;
}

/** The log after the frame's last "lighter" set: the particle pass. */
function particlePass(rec: Recorder): { start: number; calls: CallEntry[] } {
  let start = -1;
  rec.log.forEach((e, i) => {
    if (e.kind === "set" && e.name === "globalCompositeOperation" && e.value === "lighter")
      start = i;
  });
  const calls: CallEntry[] = [];
  if (start < 0) return { start, calls };
  for (let i = start + 1; i < rec.log.length; i++) {
    const e = rec.log[i];
    if (e?.kind === "call") calls.push(e);
  }
  return { start, calls };
}

const MARKS = ["moveTo", "lineTo", "arc", "stroke", "fill"] as const;

function markCounts(rec: Recorder): Record<string, number> {
  const out: Record<string, number> = {};
  for (const m of MARKS) out[m] = rec.calls(m).length;
  return out;
}

describe("TableRenderer particle pass (PLSH-02, D-19, D-24)", () => {
  it("live sparks and a ring: last, under lighter, one streak per live spark in its element color and one arc per live ring; ends clean", () => {
    const rig = makeRig();
    const pool = livePool();
    expect(pool.aliveCount()).toBe(6);
    rig.renderer.draw(frameOf(rig.world, { effects: particleEffects(pool), alpha: 0.5 }));

    const { start, calls } = particlePass(rig.rec);
    expect(start).toBeGreaterThan(0);
    // Drawn last: after the final ball fill.
    const lastFill = rig.rec.log
      .map((e) => e.kind === "call" && e.name === "fill")
      .lastIndexOf(true);
    expect(start).toBeGreaterThan(lastFill);
    expect(calls.filter((c) => c.name === "fill")).toHaveLength(0);
    expect(calls.filter((c) => c.name === "moveTo")).toHaveLength(5);
    expect(calls.filter((c) => c.name === "lineTo")).toHaveLength(5);
    expect(calls.filter((c) => c.name === "arc")).toHaveLength(1);
    expect(calls.filter((c) => c.name === "stroke")).toHaveLength(6);

    // Each stroke under lighter, in its kind's color, at a positive alpha <= 1.
    const colors: string[] = [];
    const widths: number[] = [];
    rig.rec.log.forEach((e, i) => {
      if (i <= start || e.kind !== "call" || e.name !== "stroke") return;
      expect(stateAt(rig.rec, i, "globalCompositeOperation", "source-over")).toBe("lighter");
      const a = stateAt(rig.rec, i, "globalAlpha", 1) as number;
      expect(a).toBeGreaterThan(0);
      expect(a).toBeLessThanOrEqual(1);
      expect(stateAt(rig.rec, i, "lineWidth", 0) as number).toBeLessThanOrEqual(0.02);
      colors.push(stateAt(rig.rec, i, "strokeStyle", "") as string);
      widths.push(stateAt(rig.rec, i, "lineWidth", 0) as number);
    });
    expect(colors.filter((c) => c === FLASH_BUMPER)).toHaveLength(4);
    expect(colors.filter((c) => c === SLING_RUBBER)).toHaveLength(2);
    expect(widths.filter((w) => w === 0.012)).toHaveLength(5);

    // Streaks: from the position interpolated at alpha, back along the velocity,
    // max(0.02, speed * 0.025) long, 0.012 m wide.
    const moves = calls.filter((c) => c.name === "moveTo");
    const lines = calls.filter((c) => c.name === "lineTo");
    let k = 0;
    for (let i = 0; i < pool.capacity; i++) {
      const kind = pool.kind[i];
      if (kind !== SPARK_BUMPER && kind !== SPARK_SLING) continue;
      if (!((pool.age[i] ?? 0) < (pool.life[i] ?? 0))) continue;
      const found = moves.findIndex((m) => {
        const x = (pool.px[i] ?? 0) + ((pool.x[i] ?? 0) - (pool.px[i] ?? 0)) * 0.5;
        const y = (pool.py[i] ?? 0) + ((pool.y[i] ?? 0) - (pool.py[i] ?? 0)) * 0.5;
        return (
          Math.abs((m.args[0] as number) - x) < 1e-9 && Math.abs((m.args[1] as number) - y) < 1e-9
        );
      });
      expect(found).toBeGreaterThanOrEqual(0);
      const m = moves[found] as CallEntry;
      const l = lines[found] as CallEntry;
      const dx = (m.args[0] as number) - (l.args[0] as number);
      const dy = (m.args[1] as number) - (l.args[1] as number);
      const vx = pool.vx[i] ?? 0;
      const vy = pool.vy[i] ?? 0;
      const speed = Math.hypot(vx, vy);
      expect(Math.hypot(dx, dy)).toBeCloseTo(Math.max(0.02, speed * 0.025), 9);
      expect((dx * vx + dy * vy) / (Math.hypot(dx, dy) * speed)).toBeCloseTo(1, 9);
      k++;
    }
    expect(k).toBe(5);

    // The ring: one arc at its center, radius size * (1 + age/life) <= 2R.
    const arc = calls.find((c) => c.name === "arc") as CallEntry;
    expect(arc.args[0]).toBeCloseTo(1.5, 6);
    expect(arc.args[1]).toBeCloseTo(4, 6);
    expect(arc.args[2]).toBeCloseTo(0.12 * (1 + 1 / 24), 6);
    expect(arc.args[2] as number).toBeLessThanOrEqual(2 * 0.12);

    expect(rig.rec.calls("createLinearGradient")).toHaveLength(0);
    expect(rig.rec.calls("createRadialGradient")).toHaveLength(0);
    expect(
      rig.rec.sets("shadowBlur").filter((s) => typeof s.value !== "number" || s.value > 0),
    ).toHaveLength(0);
    expect(rig.rec.calls("fillText")).toHaveLength(0);
    expect(rig.rec.calls("strokeText")).toHaveLength(0);
    expect(rig.rec.ctx.globalAlpha).toBe(1);
    expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
  });

  it("the ring of a ball given up grows from R to 2R in BALL_EDGE, and a bumper's ring beside it is drawn as without it (09-15, D-33)", () => {
    /** Every ring drawn over 24 steps: its arc, color, width and alpha. */
    const rings = (...kinds: number[]) => {
      const rig = makeRig();
      const pool = new ParticlePool();
      for (const kind of kinds) pool.emitRing(kind, kind, 4, 0.1, 24 * FIXED_DT);
      const drawn: unknown[][] = [];
      for (let t = 0; t < 26; t++) {
        rig.rec.clear();
        rig.renderer.draw(frameOf(rig.world, { effects: particleEffects(pool), alpha: 1 }));
        const { start } = particlePass(rig.rec);
        rig.rec.log.forEach((e, i) => {
          if (i <= start || e.kind !== "call" || e.name !== "arc") return;
          const at = (name: string) => stateAt(rig.rec, i, name, "none");
          drawn.push([...e.args, at("strokeStyle"), at("lineWidth"), at("globalAlpha")]);
        });
        expectCleanPass(rig);
        pool.tick();
      }
      return drawn;
    };
    const lost = rings(RING_BALL);
    expect(lost).toHaveLength(24);
    const radii = lost.map(([, , r]) => r as number);
    expect(radii[0]).toBeCloseTo(0.1, 6);
    expect(radii[12]).toBeCloseTo(0.15, 6);
    for (const [k, r] of radii.entries()) if (k > 0) expect(r).toBeGreaterThan(radii[k - 1] ?? NaN);
    expect(Math.max(...radii)).toBeLessThanOrEqual(0.2);
    expect(new Set(lost.map(([, , , , , color]) => color))).toEqual(new Set([BALL_EDGE]));

    const bumper = rings(RING);
    expect(new Set(bumper.map(([, , , , , color]) => color))).toEqual(new Set([FLASH_BUMPER]));
    const both = rings(RING, RING_BALL);
    expect(both.filter(([x]) => x === RING)).toEqual(bumper);
    expect(both.filter(([x]) => x === RING_BALL)).toEqual(lost);
  });

  it("the ring of a catch grows from 0.18 to 0.36 m in SAUCER_WAVE, and the sparks of an eject fly in SAUCER_LIT (09-19, 10 D-32)", () => {
    const rig = makeRig();
    const pool = new ParticlePool();
    pool.emitRing(RING_SAUCER, 1.45, 4.6, SAUCER_CATCH_RING_M, 24 * FIXED_DT);
    pool.emitSpark(SPARK_SAUCER, 1.3, 4.6, -1, 0, 0, 2, 2, 0.3, 0.3);
    const radii: number[] = [];
    for (let t = 0; t < 26; t++) {
      rig.rec.clear();
      rig.renderer.draw(frameOf(rig.world, { effects: particleEffects(pool), alpha: 1 }));
      const { start } = particlePass(rig.rec);
      const colors: unknown[] = [];
      rig.rec.log.forEach((e, i) => {
        if (i <= start || e.kind !== "call") return;
        if (e.name === "arc") radii.push(e.args[2] as number);
        if (e.name === "stroke") colors.push(stateAt(rig.rec, i, "strokeStyle", "none"));
      });
      expect(colors).toEqual(t < 24 ? [SAUCER_WAVE, SAUCER_LIT] : [SAUCER_LIT]);
      expectCleanPass(rig);
      pool.tick();
    }
    expect(radii).toHaveLength(24);
    expect(radii[0]).toBeCloseTo(0.18, 6);
    expect(radii[23]).toBeCloseTo(0.18 * (1 + 23 / 24), 6);
    for (const [k, r] of radii.entries()) if (k > 0) expect(r).toBeGreaterThan(radii[k - 1] ?? NaN);
  });

  it.each([false, true])(
    "the ring of a jackpot grows from 0.30 to 0.60 m in 48 steps in DAWN_LIT with a white core, and its 12 sparks fly in DAWN_LIT, with reduced motion %s (11-14, 12-03)",
    (reducedMotion) => {
      const rig = makeRig();
      const effects = new EffectsTracker(rig.world.getElements());
      effects.onJackpot(750);
      const radii: number[] = [];
      const cores: number[] = [];
      let sparks = 0;
      for (let t = 0; t < 56; t++) {
        rig.rec.clear();
        rig.renderer.draw(frameOf(rig.world, { effects, alpha: 1, reducedMotion }));
        const { start } = particlePass(rig.rec);
        rig.rec.log.forEach((e, i) => {
          if (i <= start || e.kind !== "call" || e.name !== "stroke") return;
          const color = stateAt(rig.rec, i, "strokeStyle", "none");
          const [arc] = rig.rec.log
            .slice(lastCallIndexBefore(rig.rec, i, "beginPath"), i)
            .filter((p) => p.name === "arc");
          if (color === LAMP_HOTSPOT && arc?.kind === "call") cores.push(arc.args[2] as number);
          else expect(color).toBe(DAWN_LIT);
          if (color === DAWN_LIT && arc?.kind === "call") radii.push(arc.args[2] as number);
          else if (color === DAWN_LIT && t === 0) sparks++;
        });
        expectCleanPass(rig);
        effects.tick();
      }
      expect(sparks).toBe(12);
      expect(radii).toHaveLength(48);
      expect(radii[0]).toBeCloseTo(0.3, 6);
      expect(radii[47]).toBeCloseTo(0.3 * (1 + 47 / 48), 5);
      expect(cores).toEqual(radii);
    },
  );

  it("12-UI-SPEC acceptance 15: a jackpot's ring is 0.050 to 0.020 m wide at 0.9 x (1 - age/life), its core 0.35 of that, and every other ring is as before", () => {
    /** The rings of `kind` at each of their steps: color, width, alpha and the radius's growth. */
    const rings = (kind: number, lifeS: number) => {
      const rig = makeRig();
      const pool = new ParticlePool();
      pool.emitRing(kind, 1.2, 4, 0.3, lifeS);
      return Array.from({ length: 49 }, () => {
        rig.rec.clear();
        rig.renderer.draw(frameOf(rig.world, { effects: particleEffects(pool), alpha: 1 }));
        const { start } = particlePass(rig.rec);
        const drawn = rig.rec.log.flatMap((e, i) => {
          if (i <= start || e.kind !== "call" || e.name !== "stroke") return [];
          const arc = rig.rec.log[lastCallIndexBefore(rig.rec, i, "arc")];
          const [x, y, radius] = arc?.kind === "call" ? (arc.args as number[]) : [];
          expect([x, y]).toEqual([expect.closeTo(1.2, 6), 4]);
          const at = (name: string) => stateAt(rig.rec, i, name, NaN);
          return [[at("strokeStyle"), at("lineWidth"), at("globalAlpha"), (radius ?? NaN) / 0.3]];
        });
        expectCleanPass(rig);
        pool.tick();
        return drawn;
      });
    };
    const near = (color: string, width: number, alpha: number, growth: number) => [
      color,
      expect.closeTo(width, 5),
      expect.closeTo(alpha, 4),
      expect.closeTo(growth, 4),
    ];
    const jackpot = rings(RING_JACKPOT, JACKPOT_RING_LIFE_S);
    for (const [age, width, alpha, growth] of [
      [0, 0.05, 0.9, 1],
      [24, 0.035, 0.45, 1.5],
      [47, 0.020625, 0.01875, 1.97917],
    ] as const) {
      expect(jackpot[age], `age ${age}`).toEqual([
        near(DAWN_LIT, width, alpha, growth),
        near(LAMP_HOTSPOT, 0.35 * width, alpha, growth),
      ]);
    }
    expect(jackpot.map((drawn) => drawn.length)).toEqual([...Array<number>(48).fill(2), 0]);

    for (const [kind, color] of [
      [RING, FLASH_BUMPER],
      [RING_BALL, BALL_EDGE],
      [RING_SAUCER, SAUCER_WAVE],
    ] as const) {
      const other = rings(kind, RING_LIFE_S);
      expect(other[0]).toEqual([near(color, 0.02, 0.9, 1)]);
      expect(other[12]).toEqual([near(color, 0.013, 0.225, 1.5)]);
      expect(other[23]).toEqual([near(color, 0.0065833, 0.0015625, 1.95833)]);
      expect(other.map((drawn) => drawn.length)).toEqual([
        ...Array<number>(24).fill(1),
        ...Array<number>(25).fill(0),
      ]);
    }
  });

  it("the payoffs of six jackpots at once set each color once, and nothing is made (12-03, T-12-06)", () => {
    const rig = makeRig();
    const effects = new EffectsTracker(rig.world.getElements());
    const frame = frameOf(rig.world, { effects, alpha: 0.5 });
    rig.renderer.draw(frame);
    const layers = rig.layers.createCount;
    for (const id of [740, 741, 720, 721, 722, 750]) effects.onJackpot(id);
    for (let t = 0; t < 56; t++) {
      rig.rec.clear();
      rig.renderer.draw(frame);
      expectCleanPass(rig);
      const { start, calls } = particlePass(rig.rec);
      const colors = rig.rec.log
        .slice(start)
        .flatMap((e) => (e.kind === "set" && e.name === "strokeStyle" ? [e.value] : []));
      for (const color of [DAWN_LIT, LAMP_HOTSPOT])
        expect(colors.filter((c) => c === color)).toHaveLength(1);
      expect(calls.filter((c) => c.name === "arc")).toHaveLength(t < 48 ? 12 : 0);
      if (t === 0) expect(calls.filter((c) => c.name === "stroke")).toHaveLength(12 + 72);
      for (const banned of ["createPattern", "createConicGradient", "save", "drawImage"])
        expect(calls.filter((c) => c.name === banned)).toHaveLength(0);
      expect(rig.rec.sets("filter")).toHaveLength(0);
      expect(rig.layers.createCount).toBe(layers);
      effects.tick();
    }
  });

  it("the particle pass still draws under reducedMotion (D-18)", () => {
    const rig = makeRig();
    rig.renderer.draw(
      frameOf(rig.world, { effects: particleEffects(livePool()), reducedMotion: true }),
    );
    const { calls } = particlePass(rig.rec);
    expect(calls.filter((c) => c.name === "stroke")).toHaveLength(6);
  });

  it("with no live particles (empty or all dead) it draws no particle marks", () => {
    const base = makeRig();
    base.renderer.draw(frameOf(base.world, { effects: null }));
    const expected = markCounts(base.rec);

    const empty = makeRig();
    empty.renderer.draw(frameOf(empty.world, { effects: particleEffects(new ParticlePool()) }));
    expect(markCounts(empty.rec)).toEqual(expected);

    const dead = new ParticlePool();
    dead.emitSpark(SPARK_BUMPER, 1, 1, 1, 0, 0, 2, 2, FIXED_DT, FIXED_DT);
    dead.emitRing(RING, 1, 1, 0.1, FIXED_DT);
    for (let i = 0; i < 3; i++) dead.tick();
    expect(dead.aliveCount()).toBe(0);
    const spent = makeRig();
    spent.renderer.draw(frameOf(spent.world, { effects: particleEffects(dead) }));
    expect(markCounts(spent.rec)).toEqual(expected);
    expect(spent.rec.ctx.globalAlpha).toBe(1);
    expect(spent.rec.ctx.globalCompositeOperation).toBe("source-over");
  });
});

/** The reward star sprites one resize bakes, in order rollover, inlane, skill, orbit, target. */
function starCanvases(rig: Rig): unknown[] {
  return rig.layers.layers.slice(STARS_END - STAR_LAYERS, STARS_END).map((l) => l.canvas);
}

/** Every drawImage of a star sprite, with its log index. */
function starDraws(rig: Rig): { at: number; call: CallEntry }[] {
  const stars = new Set(starCanvases(rig));
  const out: { at: number; call: CallEntry }[] = [];
  rig.rec.log.forEach((e, i) => {
    if (e.kind === "call" && e.name === "drawImage" && stars.has(e.args[0]))
      out.push({ at: i, call: e });
  });
  return out;
}

/** The live slot of `kind` (the first one). */
function slotOf(p: ParticlePool, kind: number): number {
  for (let i = 0; i < p.capacity; i++) {
    if (p.kind[i] === kind && (p.age[i] ?? 0) < (p.life[i] ?? 0)) return i;
  }
  throw new Error(`no live slot of kind ${kind}`);
}

/** Assert the frame drew no gradient, blur or text and ended source-over at alpha 1. */
function expectCleanPass(rig: Rig): void {
  expect(rig.rec.calls("createLinearGradient")).toHaveLength(0);
  expect(rig.rec.calls("createRadialGradient")).toHaveLength(0);
  expect(
    rig.rec.sets("shadowBlur").filter((s) => typeof s.value !== "number" || s.value > 0),
  ).toHaveLength(0);
  expect(rig.rec.calls("fillText")).toHaveLength(0);
  expect(rig.rec.calls("strokeText")).toHaveLength(0);
  expect(rig.rec.ctx.globalAlpha).toBe(1);
  expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
}

describe("TableRenderer reward particles (plan 06-13, D-19, D-24)", () => {
  it("resize bakes one star sprite per glint color after the lamp halos, and draws never bake again", () => {
    const rig = makeRig();
    expect(starCanvases(rig)).toHaveLength(5);
    const pool = new ParticlePool();
    pool.emitGlint(GLINT_ROLLOVER, 1, 2);
    rig.renderer.draw(frameOf(rig.world, { effects: particleEffects(pool) }));
    expect(rig.layers.createCount).toBe(LAYERS_PER_RESIZE);
  });

  it("a live glint stamps its color's star centered on it, side STAR_GLINT_M * (0.6 + 0.4 * age/life), under lighter at (1 - age/life)^2", () => {
    const rig = makeRig();
    const pool = new ParticlePool();
    pool.emitGlint(GLINT_ROLLOVER, 1.0, 2.0);
    for (let i = 0; i < 21; i++) pool.tick();
    pool.emitGlint(GLINT_INLANE, 0.6, 7.0);
    for (let i = 0; i < 7; i++) pool.tick();
    pool.emitGlint(GLINT_SKILL, 2.2, 1.9);
    pool.emitGlint(GLINT_ORBIT, 0.35, 2.1);
    pool.emitGlint(GLINT_TARGET, 0.12, 2.5);
    pool.tick();
    rig.renderer.draw(frameOf(rig.world, { effects: particleEffects(pool), alpha: 0.5 }));

    const draws = starDraws(rig);
    expect(draws).toHaveLength(5);
    const [rollover, inlane, skill, orbit, target] = starCanvases(rig);
    for (const [kind, canvas] of [
      [GLINT_ROLLOVER, rollover],
      [GLINT_INLANE, inlane],
      [GLINT_SKILL, skill],
      [GLINT_ORBIT, orbit],
      [GLINT_TARGET, target],
    ] as const) {
      const i = slotOf(pool, kind);
      const t = (pool.age[i] ?? 0) / (pool.life[i] ?? 1);
      const side = STAR_GLINT_M * (0.6 + 0.4 * t);
      const d = draws.find((e) => e.call.args[0] === canvas);
      expect(d).toBeDefined();
      const [, x, y, w, h] = (d as { call: CallEntry }).call.args as number[];
      expect(w).toBeCloseTo(side, 9);
      expect(h).toBeCloseTo(side, 9);
      expect((x ?? 0) + (w ?? 0) / 2).toBeCloseTo(pool.x[i] ?? 0, 6);
      expect((y ?? 0) + (h ?? 0) / 2).toBeCloseTo(pool.y[i] ?? 0, 6);
      const at = (d as { at: number }).at;
      expect(stateAt(rig.rec, at, "globalCompositeOperation", "source-over")).toBe("lighter");
      expect(stateAt(rig.rec, at, "globalAlpha", 1) as number).toBeCloseTo((1 - t) * (1 - t), 9);
    }
    expectCleanPass(rig);
  });

  it("a live mote draws one disc of radius 0.018 m in its reward color at the interpolated position", () => {
    const rig = makeRig();
    const pool = new ParticlePool();
    pool.emitMote(MOTE_ROLLOVER, 1, 2);
    pool.emitMote(MOTE_ROLLOVER, 1.2, 2);
    pool.emitMote(MOTE_INLANE, 0.6, 7);
    pool.emitMote(MOTE_SKILL, 2.2, 1.9);
    pool.emitMote(MOTE_ORBIT, 0.35, 2.1);
    pool.emitMote(MOTE_TARGET, 0.12, 2.5);
    pool.tick();
    rig.renderer.draw(frameOf(rig.world, { effects: particleEffects(pool), alpha: 0.5 }));

    const { start, calls } = particlePass(rig.rec);
    expect(start).toBeGreaterThan(0);
    const arcs = calls.filter((c) => c.name === "arc");
    expect(arcs).toHaveLength(6);
    expect(calls.filter((c) => c.name === "fill")).toHaveLength(6);
    expect(calls.filter((c) => c.name === "stroke")).toHaveLength(0);
    expect(MOTE_RADIUS_M).toBe(0.018);
    for (const a of arcs) expect(a.args[2]).toBe(MOTE_RADIUS_M);
    // Each disc sits at its mote's position interpolated at alpha.
    for (let i = 0; i < pool.capacity; i++) {
      if (!((pool.age[i] ?? 0) < (pool.life[i] ?? 0))) continue;
      const x = (pool.px[i] ?? 0) + ((pool.x[i] ?? 0) - (pool.px[i] ?? 0)) * 0.5;
      const y = (pool.py[i] ?? 0) + ((pool.y[i] ?? 0) - (pool.py[i] ?? 0)) * 0.5;
      expect(
        arcs.some(
          (a) =>
            Math.abs((a.args[0] as number) - x) < 1e-9 &&
            Math.abs((a.args[1] as number) - y) < 1e-9,
        ),
      ).toBe(true);
    }
    const colors: string[] = [];
    rig.rec.log.forEach((e, i) => {
      if (i <= start || e.kind !== "call" || e.name !== "fill") return;
      expect(stateAt(rig.rec, i, "globalCompositeOperation", "source-over")).toBe("lighter");
      colors.push(stateAt(rig.rec, i, "fillStyle", "") as string);
    });
    expect(colors.filter((c) => c === FLASH_SENSOR)).toHaveLength(2);
    expect(colors.filter((c) => c === INLANE_LIT)).toHaveLength(1);
    expect(colors.filter((c) => c === SKILL_LIT)).toHaveLength(1);
    expect(colors.filter((c) => c === ORBIT_LIT)).toHaveLength(1);
    expect(colors.filter((c) => c === TARGET_FACE)).toHaveLength(1);
    expectCleanPass(rig);
  });

  it("a live save spark draws one SAVE_LIT streak under lighter", () => {
    const rig = makeRig();
    const pool = new ParticlePool();
    pool.emitSpark(SPARK_SAVE, 1.3, 5.7, 0, -1, 0, 2, 2, 0.4, 0.4);
    pool.emitSpark(SPARK_SAVE, 1.3, 5.7, 0.5, -0.8, 0, 2.5, 2.5, 0.4, 0.4);
    pool.tick();
    rig.renderer.draw(frameOf(rig.world, { effects: particleEffects(pool), alpha: 0.5 }));
    const { start } = particlePass(rig.rec);
    const colors: string[] = [];
    rig.rec.log.forEach((e, i) => {
      if (i <= start || e.kind !== "call" || e.name !== "stroke") return;
      expect(stateAt(rig.rec, i, "globalCompositeOperation", "source-over")).toBe("lighter");
      colors.push(stateAt(rig.rec, i, "strokeStyle", "") as string);
    });
    expect(colors).toEqual([SAVE_LIT, SAVE_LIT]);
    expectCleanPass(rig);
  });

  it("a live target spark draws one TARGET_FACE streak under lighter (09-14)", () => {
    const rig = makeRig();
    const pool = new ParticlePool();
    pool.emitSpark(SPARK_TARGET, 0.07, 2.5, 1, 0, 0, 2, 2, 0.3, 0.3);
    pool.emitSpark(SPARK_TARGET, 0.07, 2.5, 0.8, -0.6, 0, 1.5, 1.5, 0.3, 0.3);
    pool.tick();
    rig.renderer.draw(frameOf(rig.world, { effects: particleEffects(pool), alpha: 0.5 }));
    const { start } = particlePass(rig.rec);
    const colors: string[] = [];
    rig.rec.log.forEach((e, i) => {
      if (i <= start || e.kind !== "call" || e.name !== "stroke") return;
      expect(stateAt(rig.rec, i, "globalCompositeOperation", "source-over")).toBe("lighter");
      colors.push(stateAt(rig.rec, i, "strokeStyle", "") as string);
    });
    expect(colors).toEqual([TARGET_FACE, TARGET_FACE]);
    expectCleanPass(rig);
  });

  it("footprint (T-6-28): over a glint's whole life the drawn side never exceeds 0.24 m, below the 0.4 m sensor", () => {
    expect(STAR_GLINT_M).toBe(0.24);
    expect(STAR_GLINT_M).toBeLessThan(0.4);
    const rig = makeRig();
    const pool = new ParticlePool();
    pool.emitGlint(GLINT_ROLLOVER, 1, 2);
    pool.emitGlint(GLINT_INLANE, 0.6, 7);
    pool.emitGlint(GLINT_SKILL, 2.2, 1.9);
    let maxSide = 0;
    let stamps = 0;
    for (let t = 0; t < 42; t++) {
      rig.rec.clear();
      rig.renderer.draw(frameOf(rig.world, { effects: particleEffects(pool), alpha: 1 }));
      for (const d of starDraws(rig)) {
        maxSide = Math.max(maxSide, d.call.args[3] as number, d.call.args[4] as number);
        stamps++;
      }
      pool.tick();
    }
    expect(stamps).toBe(3 * 42);
    expect(maxSide).toBeLessThanOrEqual(STAR_GLINT_M + 1e-12);
    rig.rec.clear();
    rig.renderer.draw(frameOf(rig.world, { effects: particleEffects(pool), alpha: 1 }));
    expect(starDraws(rig)).toHaveLength(0);
  });
});

/** The colors that came with Phase 9 (09-UI-SPEC, "New constants"). The bolt has the inlanes'. */
const NEW_COLORS: readonly string[] = [
  TARGET_FACE,
  TARGET_BODY,
  TARGET_SLOT,
  TARGET_SLOT_RIM,
  FLASH_TARGET,
  SPINNER_PLATE,
  SPINNER_COIL,
  ORBIT_LIT,
  ORBIT_UNLIT,
  SAUCER_LIT,
  SAUCER_UNLIT,
  SAUCER_HOLE,
  SAUCER_WAVE,
  GOAL_LIT,
];

/** The new colors that a fill or a stroke of `rec` was really drawn in. */
function newColorsDrawn(rec: Recorder): Set<string> {
  const now: Record<string, unknown> = {};
  const drawn = new Set<string>();
  for (const e of rec.log) {
    if (e.kind === "set") now[e.name] = e.value;
    else if (/^(fill|stroke)/.test(e.name)) {
      const color = now[e.name.startsWith("fill") ? "fillStyle" : "strokeStyle"];
      if (NEW_COLORS.includes(color as string)) drawn.add(color as string);
    }
  }
  return drawn;
}

/** The static layer of the rig's first resize. */
function bakedLayer(rig: Rig): Recorder {
  const layer = rig.layers.layers[0];
  if (!layer) throw new Error("nothing was baked");
  return layer.recorder;
}

/** The baked lenses in `color` that the last frame drew: each draw and what is baked in it. */
function lensDraws(rig: Rig, color: string): { at: number; args: number[]; baked: Recorder }[] {
  const lenses = rig.layers.layers.filter(
    ({ recorder }) =>
      styledCalls(recorder, "strokeStyle", color, "stroke") > 0 ||
      styledCalls(recorder, "fillStyle", color, "fill") > 0,
  );
  return rig.rec.log.flatMap((e, at) => {
    if (e.kind !== "call" || e.name !== "drawImage") return [];
    const layer = lenses.find(({ canvas }) => canvas === e.args[0]);
    return layer ? [{ at, args: e.args.slice(1) as number[], baked: layer.recorder }] : [];
  });
}

/** One pixel of a picture drawn at `args` (m) is one device pixel, and they lie on each other. */
function expectOnDevicePixels(rig: Rig, args: readonly number[]): void {
  const { scale, offX, offY } = rig.view;
  const [x = NaN, y = NaN, w = NaN, h = NaN] = args;
  for (const edge of [offX + scale * x, offY + scale * y, scale * w, scale * h]) {
    expect(edge).toBeCloseTo(Math.round(edge), 6);
  }
}

const goalLensDraws = (rig: Rig) => lensDraws(rig, GOAL_LIT);

/** All new parts of Phase 9 together, through the game's own classes (09-20). */
describe("TableRenderer with all new parts", () => {
  /** The fastest the plate can turn (turns per step, 09-UI-SPEC "Sound Contract": 17.55 a second). */
  const TOP_SPEED = 17.55 * FIXED_DT;

  /**
   * The busiest moment there can be, one step per call of `step`: the bank rises, the plate
   * turns at full speed, a held ball is 22 steps from its eject, every element flashes, and
   * every kind of particle flies.
   */
  function busiest(rig: Rig) {
    const elements = rig.world.getElements();
    let up = false;
    let left = 0;
    let turns = 0.5;
    const targets = {
      getSpinnerAngle: () => turns,
      getPreviousSpinnerAngle: () => turns - TOP_SPEED,
      isSpinnerMoving: () => true,
      getSpinnerLampPhase: () => "steady" as const,
      isTargetUp: () => up,
      isHolding: () => left > 0,
      getHeldBallId: () => (left > 0 ? 1 : -1),
      getHoldLeft: () => left,
      isOrbitLit: () => true,
      getOrbitCount: () => 0,
      getLastOrbitId: () => -1,
    };
    const lamps = new LampTracker(
      { isLit: () => true },
      {
        getState: () => "playing",
        getSkillPhase: () => "off",
        getSkillLitLane: () => -1,
        getSkillShotCount: () => 0,
        getLastSkillLane: () => -1,
        isInlaneScored: () => true,
        getSaveLampPhase: () => "steady",
        getSaveCount: () => 0,
        getLastSaveKind: () => "none",
        isBallOnPlunger: () => false,
      },
      targets,
      // The first mission runs, so the goal at the bumpers blinks.
      {
        getRank: () => 1,
        getMission: () => 0,
        getStartCount: () => 1,
        getCompletionCount: () => 0,
        getCompletionAge: () => -1,
        getLastCompleted: () => -1,
      },
    );
    const parts = new MovingParts(targets, elements);
    const effects = new EffectsTracker(elements);
    const flash = trackerFor(rig.world);
    const step = (): void => {
      turns += TOP_SPEED;
      if (left > 0) left--;
      lamps.update();
      parts.update();
      effects.tick();
      flash.tick();
    };
    left = 54;
    for (let i = 0; i < 30; i++) step();
    up = true;
    for (const el of elements) flash.record(el.id, 1);
    for (let id = 200; id <= 202; id++) effects.onKick("bumper", id, 1, 1.5, 3);
    for (const el of elements) {
      if (el.kind === "slingshot") effects.onKick("slingshot", el.id, 1, 0.6, 4);
      if (el.kind === "orbit") effects.onOrbit(el.id);
      if (el.kind === "target") effects.onTarget(el.id, 1, 0.07, 2.5);
    }
    effects.onBankClear();
    effects.onGiveUp(1.45, 3);
    effects.onSaucerCatch();
    effects.onSaucerEject();
    effects.onSave("kickback");
    effects.shake.kick("left");
    // On the step of the rise itself a target is still all the way in the wall.
    step();
    return { targets, lamps, movingParts: parts, effects, flash, step };
  }

  it("acceptance 24: bank rising, plate at full speed, warning at 0.8, sparks and rings: no gradient, blur, filter, text or new layer, and a clean end", () => {
    const rig = makeRig();
    const { step, ...readers } = busiest(rig);
    const atResize = rig.layers.createCount;
    const balls = [ball(1.45, 4.6), { ...ball(1.2, 3.4), id: 2 }];
    const plate = new Set<number>();
    const levels: number[] = [];
    let sliding = 0;
    for (let n = 0; n < 11; n++) {
      step();
      for (const alpha of [0, 0.5, 1]) {
        rig.rec.clear();
        rig.renderer.draw(frameOf(rig.world, { ...readers, balls, alpha, plungerCharge: 1 }));
        const names = new Set(callsOf(rig.rec).map((c) => c.name));
        for (const banned of [
          "createLinearGradient",
          "createRadialGradient",
          "createConicGradient",
          "createPattern",
          "fillText",
          "strokeText",
          "save",
          "restore",
        ]) {
          expect(names.has(banned), banned).toBe(false);
        }
        expect(rig.rec.sets("shadowBlur")).toHaveLength(0);
        expect(rig.rec.sets("filter")).toHaveLength(0);
        expect(rig.rec.ctx.globalAlpha).toBe(1);
        expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");

        // All of it was in the frame.
        const drawn = newColorsDrawn(rig.rec);
        for (const color of [TARGET_BODY, TARGET_FACE, SPINNER_PLATE, ORBIT_LIT, SAUCER_LIT]) {
          expect(drawn.has(color), color).toBe(true);
        }
        const fill = callAfterSet(rig.rec, "fillStyle", SPINNER_PLATE, "fill");
        plate.add(plateHalfHeightAt(rig.rec, fill));
        levels.push(readers.lamps.level(LAMP_SAUCER, alpha));
        if (rig.rec.calls("scale").some(({ args: [x, y] }) => x !== y)) sliding++;
      }
    }
    expect(rig.layers.createCount).toBe(atResize);
    expect(sliding).toBeGreaterThan(30);
    expect(plate.size).toBeGreaterThan(20);
    expect(Math.min(...levels)).toBeLessThan(0.8);
    expect(Math.max(...levels)).toBeGreaterThan(0.8);
    expect(readers.effects.particles.aliveCount()).toBeGreaterThan(60);
    expect(rig.rec.calls("drawImage")[0]?.args.slice(1), "shaken").not.toEqual([0, 0]);
  });

  it("10-UI-SPEC acceptance 25: both orbit goals and four lamps of the sweep: no gradient, blur, filter or new layer, and a clean end", () => {
    const rig = makeRig();
    const atResize = rig.layers.createCount;
    const lamps = lampsAt({
      [LAMP_GOAL_ORBIT_740]: 1,
      [LAMP_GOAL_ORBIT_741]: 1,
      [LAMP_SKILL_400]: 0.2,
      [LAMP_ROLLOVER_401]: 0.6,
      [LAMP_SKILL_401]: 1,
      [LAMP_SKILL_402]: 0.75,
    });
    rig.rec.clear();
    rig.renderer.draw(frameOf(rig.world, { lamps }));
    // The lamps are in the frame: a hollow diamond of each goal, and a glow under all six.
    const { rec } = rig;
    expect(goalLensDraws(rig)).toHaveLength(2);
    expect(lampHaloDraws(rig)).toHaveLength(6);
    for (const banned of ["createLinearGradient", "createRadialGradient", "createConicGradient"]) {
      expect(rec.calls(banned), banned).toHaveLength(0);
    }
    expect(rec.sets("shadowBlur")).toHaveLength(0);
    expect(rec.sets("filter")).toHaveLength(0);
    expect(rec.ctx.globalAlpha).toBe(1);
    expect(rec.ctx.globalCompositeOperation).toBe("source-over");
    expect(rig.layers.createCount).toBe(atResize);
  });

  it("11-UI-SPEC acceptance 26: 26 lamps, a sunrise, two balls and a full pool: no gradient, blur, filter or new layer, and a clean end", () => {
    const rig = makeRig();
    const { step, ...readers } = busiest(rig);
    const { effects, targets } = readers;
    let age = -1;
    const climbing = new LampTracker(
      { isLit: () => true },
      {
        getState: () => "playing",
        getSkillPhase: () => "off",
        getSkillLitLane: () => -1,
        getSkillShotCount: () => 0,
        getLastSkillLane: () => -1,
        isInlaneScored: () => true,
        getSaveLampPhase: () => "off",
        getSaveCount: () => 0,
        getLastSaveKind: () => "none",
        isBallOnPlunger: () => false,
      },
      targets,
      null,
      {
        getPhase: () => "running",
        isActive: () => true,
        getSaucerUse: () => "jackpot",
        isLockLit: () => false,
        getLockProgress: () => 0,
        getJackpotAge: () => 0,
        getStartAge: () => age,
        getSaveLampPhase: () => "steady",
        firstLight: {
          isLit: () => false,
          isOn: () => false,
          isRunning: () => false,
          getStartAge: () => -1,
          getEndAge: () => -1,
        },
      },
    );
    const everyLamp = { ...allLampsAt(1), saucerSwell: () => 1 };
    const balls = [ball(1.45, 4.6), { ...ball(1.2, 3.4), id: 2 }];
    // One frame first: whatever it sets up is there from then on.
    rig.renderer.draw(frameOf(rig.world, { ...readers, balls }));
    const layers = rig.layers.createCount;
    /** Every color and gradient that a frame may use is there after the first ones. */
    const styles = new Set<unknown>();
    let climbed = 0;
    for (; age < 131; age++) {
      climbing.update();
      step();
      while (effects.particles.aliveCount() < effects.particles.capacity) effects.onJackpot(750);
      for (const lamps of [climbing, everyLamp]) {
        rig.rec.clear();
        rig.renderer.draw(frameOf(rig.world, { ...readers, lamps, balls, alpha: 0.5 }));
        for (const banned of ["createLinearGradient", "createRadialGradient", "createPattern"]) {
          expect(rig.rec.calls(banned), banned).toHaveLength(0);
        }
        expect(rig.rec.sets("shadowBlur")).toHaveLength(0);
        expect(rig.rec.sets("filter")).toHaveLength(0);
        expect(rig.rec.ctx.globalAlpha).toBe(1);
        expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
        // Suns or rays of the lamps are in the frame, and the jackpot's particles.
        expect(lensDraws(rig, DAWN_LIT).length).toBeGreaterThanOrEqual(lamps === everyLamp ? 3 : 1);
        const strokes = rig.rec.log.filter(
          (e, i) =>
            e.kind === "call" &&
            e.name === "stroke" &&
            stateAt(rig.rec, i, "strokeStyle", "") === DAWN_LIT,
        );
        expect(strokes.length).toBeGreaterThan(12);
        for (const name of ["fillStyle", "strokeStyle"]) {
          for (const { value } of rig.rec.sets(name)) styles.add(value);
        }
      }
      if (climbing.level(LAMP_LOCK_LEFT, 1) + climbing.level(LAMP_LOCK_RIGHT, 1) > 0) climbed++;
    }
    expect(climbed).toBeGreaterThan(50);
    expect(rig.layers.createCount).toBe(layers);
    expect(styles.size).toBeLessThan(40);
  });

  it("12-UI-SPEC acceptance 31: everything of First Light lit, two balls and two payoffs on one step: no gradient, blur, filter or new layer, and a clean end", () => {
    const rig = makeRig();
    const { step, ...readers } = busiest(rig);
    const { effects, targets } = readers;
    let age = 0;
    const lamps = new LampTracker(
      { isLit: () => false },
      {
        getState: () => "playing",
        getSkillPhase: () => "off",
        getSkillLitLane: () => -1,
        getSkillShotCount: () => 0,
        getLastSkillLane: () => -1,
        isInlaneScored: () => false,
        getSaveLampPhase: () => "off",
        getSaveCount: () => 0,
        getLastSaveKind: () => "none",
        isBallOnPlunger: () => false,
      },
      targets,
      null,
      {
        getPhase: () => "running",
        isActive: () => true,
        getSaucerUse: () => "jackpot",
        isLockLit: () => true,
        getLockProgress: () => 0,
        getJackpotAge: () => -1,
        getStartAge: () => -1,
        getSaveLampPhase: () => "steady",
        firstLight: {
          isLit: () => false,
          isOn: () => true,
          isRunning: () => true,
          getStartAge: () => age,
          getEndAge: () => -1,
        },
      },
    );
    for (; age < 120; age++) lamps.update();
    const balls = [ball(1.45, 4.6), { ...ball(1.2, 3.4), id: 2 }];
    rig.renderer.draw(frameOf(rig.world, { ...readers, lamps, balls }));
    const layers = rig.layers.createCount;
    const styles = new Set<unknown>();
    for (let n = 0; n < 60; n++) {
      if (n === 0) for (const shot of [740, 750]) effects.onJackpot(shot);
      lamps.update();
      step();
      rig.rec.clear();
      rig.renderer.draw(frameOf(rig.world, { ...readers, lamps, balls, alpha: 0.5 }));
      for (const banned of ["createLinearGradient", "createRadialGradient", "createPattern"]) {
        expect(rig.rec.calls(banned), banned).toHaveLength(0);
      }
      expect(rig.rec.sets("shadowBlur")).toHaveLength(0);
      expect(rig.rec.sets("filter")).toHaveLength(0);
      expect(rig.rec.ctx.globalAlpha).toBe(1);
      expect(rig.rec.ctx.globalCompositeOperation).toBe("source-over");
      // All of it is in the frame: four stars, the suns with the rays, and no diamond.
      expect(lensDraws(rig, FIRST_LIT)).toHaveLength(4);
      expect(lensDraws(rig, DAWN_LIT)).toHaveLength(3);
      expect(goalLensDraws(rig)).toHaveLength(0);
      // Every lamp but the six goals is on: a glow each, none for the rays and three for the save's bar.
      expect(lampHaloDraws(rig).length).toBeGreaterThanOrEqual(26 - 6 - 1 + 2);
      for (const name of ["fillStyle", "strokeStyle"]) {
        for (const { value } of rig.rec.sets(name)) styles.add(value);
      }
    }
    expect(rig.layers.createCount).toBe(layers);
    expect(styles.size).toBeLessThan(40);
  });

  it("a goal lamp and a closed ring are drawn as the picture of their stroke, on whole device pixels, at their level and under their glow (10-12, 11-08)", () => {
    const rig = makeRig();
    const { scale, offX, offY } = rig.view;
    const closed = LAMP_SHAPES.filter((s) => s.style === "stroke" && s.closed);
    expect(closed).toHaveLength(8);
    for (const shape of closed) {
      rig.rec.clear();
      rig.renderer.draw(frameOf(rig.world, { lamps: lampsAt({ [shape.lamp]: 0.6 }) }));
      const [lens, ...more] = lensDraws(rig, shape.lit);
      if (!lens) throw new Error(`lamp ${shape.lamp} is not drawn`);
      expect(more).toEqual([]);
      expect(stateAt(rig.rec, lens.at, "globalAlpha", 1)).toBe(0.6);
      expect(stateAt(rig.rec, lens.at, "globalCompositeOperation", "")).toBe("source-over");
      const [halo] = lampHaloDraws(rig);
      expect(halo && rig.rec.log.indexOf(halo)).toBeGreaterThan(lens.at);

      // One picture pixel is one device pixel, and they lie on each other.
      const [x = NaN, y = NaN, w = NaN, h = NaN] = lens.args;
      const left = offX + scale * x;
      const top = offY + scale * y;
      expectOnDevicePixels(rig, lens.args);
      // The same path as a stroke on the table would have.
      const { baked } = lens;
      const [transform] = baked.calls("setTransform");
      expect(transform?.args.slice(0, 4)).toEqual([scale, 0, 0, scale]);
      expect(transform?.args[4]).toBeCloseTo(offX - left, 6);
      expect(transform?.args[5]).toBeCloseTo(offY - top, 6);
      const corners = callsOf(baked).filter((c) => c.name === "moveTo" || c.name === "lineTo");
      expect(corners.map((c) => c.args)).toEqual(
        Array.from(shape.xs, (px, i) => [px, shape.ys[i]]),
      );
      expect(baked.calls("closePath")).toHaveLength(1);
      const stroke = callAfterSet(baked, "strokeStyle", shape.lit, "stroke");
      expect(stateAt(baked, stroke, "lineWidth", 0)).toBe(shape.lineWidth);
      expect(stateAt(baked, stroke, "lineJoin", "")).toBe("round");
      // Nothing of the line is cut off.
      const reach = shape.lineWidth / 2;
      expect(x).toBeLessThan(Math.min(...shape.xs) - reach);
      expect(x + w).toBeGreaterThan(Math.max(...shape.xs) + reach);
      expect(y).toBeLessThan(Math.min(...shape.ys) - reach);
      expect(y + h).toBeGreaterThan(Math.max(...shape.ys) + reach);
    }
  });

  it("a goal lamp at level 0 draws nothing, also on the step after its fade, and nothing of it is baked (10-09)", () => {
    const goals = LAMP_SHAPES.filter((s) => s.lit === GOAL_LIT).map((s) => s.lamp);
    expect(goals).toHaveLength(6);
    const rig = makeRig();
    const drawn = (level: number) => {
      rig.rec.clear();
      const lamps = lampsAt(Object.fromEntries(goals.map((lamp) => [lamp, level])));
      rig.renderer.draw(frameOf(rig.world, { lamps }));
      return rig.rec.log.slice();
    };
    // The first frame after a resize may set up more than the later ones.
    drawn(0);
    rig.rec.clear();
    rig.renderer.draw(frameOf(rig.world, { lamps: null }));
    const bare = rig.rec.log.slice();
    expect(drawn(0)).toEqual(bare);
    expect(styledCalls(bakedLayer(rig), "strokeStyle", GOAL_LIT, "stroke")).toBe(0);
    // Control: on the last step of the fade all six are still there.
    drawn(1 / 15);
    expect(goalLensDraws(rig)).toHaveLength(6);
    expect(drawn(0)).toEqual(bare);
  });

  /** What frames with the suns and the rays at `level` record, after a first one that sets up. */
  function dawnFrames(rig: Rig) {
    const drawn = (lamps: LampReader | null) => {
      rig.rec.clear();
      rig.renderer.draw(frameOf(rig.world, { lamps }));
      return rig.rec.log.slice();
    };
    drawn(null);
    const at = (level: number) =>
      drawn(lampsAt({ [LAMP_LOCK_LEFT]: level, [LAMP_LOCK_RIGHT]: level, [LAMP_JACKPOT]: level }));
    return { bare: drawn(null), at };
  }

  it("11-UI-SPEC acceptance 7: the suns and the rays at level 0 draw nothing, and nothing of them is baked into the table", () => {
    const rig = makeRig();
    const { bare, at } = dawnFrames(rig);
    expect(at(0)).toEqual(bare);
    const painted = bakedLayer(rig).log.filter((e) => e.kind === "set" && e.value === DAWN_LIT);
    expect(painted).toEqual([]);
    // Control: on the last step of a fade all three are still there.
    at(1 / 15);
    expect(lensDraws(rig, DAWN_LIT)).toHaveLength(3);
    expect(at(0)).toEqual(bare);
  });

  it("a sun is the picture of its three pieces, filled, at its level, with one halo and no white dot (11-08)", () => {
    for (const lamp of [LAMP_LOCK_LEFT, LAMP_LOCK_RIGHT]) {
      const rig = makeRig();
      const sun = shapeOf(lamp);
      rig.renderer.draw(frameOf(rig.world, { lamps: lampsAt({ [lamp]: 0.6 }) }));
      const [lens, ...more] = lensDraws(rig, DAWN_LIT);
      if (!lens) throw new Error(`lamp ${lamp} is not drawn`);
      expect(more).toEqual([]);
      expect(stateAt(rig.rec, lens.at, "globalAlpha", 1)).toBe(0.6);
      expect(stateAt(rig.rec, lens.at, "globalCompositeOperation", "")).toBe("source-over");
      expectOnDevicePixels(rig, lens.args);

      const { baked } = lens;
      const path = callsOf(baked).filter((c) => /^(moveTo|lineTo|closePath)$/.test(c.name));
      const starts = sun.pieceStarts ?? [];
      expect(starts).toHaveLength(3);
      // Each piece is closed before the next one begins, so no line joins two of them.
      expect(path.map((c) => c.name)).toEqual(
        starts.flatMap((from, i) => [
          "moveTo",
          ...Array.from({ length: (starts[i + 1] ?? sun.xs.length) - from - 1 }, () => "lineTo"),
          "closePath",
        ]),
      );
      expect(path.filter((c) => c.name !== "closePath").map((c) => c.args)).toEqual(
        Array.from(sun.xs, (x, i) => [x, sun.ys[i]]),
      );
      expect(styledCalls(baked, "fillStyle", DAWN_LIT, "fill")).toBe(1);
      expect(baked.calls("stroke")).toEqual([]);
      const [x = NaN, y = NaN, w = NaN, h = NaN] = lens.args;
      expect(x).toBeLessThan(Math.min(...sun.xs));
      expect(x + w).toBeGreaterThan(Math.max(...sun.xs));
      expect(y).toBeLessThan(Math.min(...sun.ys));
      expect(y + h).toBeGreaterThan(Math.max(...sun.ys));

      const [halo, ...halos] = lampHaloDraws(rig);
      expect(halos).toEqual([]);
      expect(halo?.args[0]).toBe(lampHaloCanvas(rig, DAWN_LIT));
      const [hx = NaN, hy = NaN, side = NaN] = (halo?.args.slice(1) ?? []) as number[];
      expect(side).toBeCloseTo(0.3, 12);
      expect([hx + side / 2, hy + side / 2]).toEqual([
        expect.closeTo(sun.cx, 12),
        expect.closeTo(sun.cy, 12),
      ]);
      const colors = rig.rec.log.flatMap((e) => (e.kind === "set" ? [e.value] : []));
      expect(colors).not.toContain(LAMP_HOTSPOT);
    }
  });

  it("the rays are one picture of four strokes, as large as the widest, without a halo or a white mark on the live frame (11-08)", () => {
    const rig = makeRig();
    const rays = shapeOf(LAMP_JACKPOT);
    rig.renderer.draw(frameOf(rig.world, { lamps: lampsAt({ [LAMP_JACKPOT]: 1 }) }));
    const [lens, ...more] = lensDraws(rig, DAWN_LIT);
    if (!lens) throw new Error("no rays");
    expect(more).toEqual([]);
    expect(lampHaloDraws(rig)).toEqual([]);
    const colors = rig.rec.log.flatMap((e) => (e.kind === "set" ? [e.value] : []));
    expect(colors).not.toContain(LAMP_HOTSPOT);
    expectOnDevicePixels(rig, lens.args);

    const { baked } = lens;
    const strokes = baked.log.flatMap((e, i) =>
      e.kind === "call" && e.name === "stroke"
        ? [["lineWidth", "globalAlpha", "strokeStyle"].map((name) => stateAt(baked, i, name, null))]
        : [],
    );
    expect(strokes).toEqual([
      [0.15, 0.14, DAWN_LIT],
      [0.1, 0.22, DAWN_LIT],
      [0.05, 1, DAWN_LIT],
      [0.018, 0.8, LAMP_HOTSPOT],
    ]);
    expect(baked.sets("lineCap").map((e) => e.value)).toEqual(["round"]);
    expect(baked.calls("moveTo")).toHaveLength(6);
    expect(baked.calls("lineTo")).toHaveLength(6);
    expect(baked.calls("closePath")).toHaveLength(0);
    const [x = NaN, y = NaN, w = NaN, h = NaN] = lens.args;
    expect(x).toBeLessThan(Math.min(...rays.xs) - 0.075);
    expect(x + w).toBeGreaterThan(Math.max(...rays.xs) + 0.075);
    expect(y).toBeLessThan(Math.min(...rays.ys) - 0.075);
    expect(y + h).toBeGreaterThan(Math.max(...rays.ys) + 0.075);
  });

  it("every new part is there on the first frame after the page builds the table", () => {
    const rig = makeRig();
    // As main.ts does it: no step has run and nobody has pressed a key.
    const { targets } = composeGame(rig.world);
    const movingParts = new MovingParts(targets, rig.world.getElements());
    rig.renderer.draw(frameOf(rig.world, { targets, movingParts, balls: [] }));
    expect(styledCalls(rig.rec, "fillStyle", TARGET_BODY, "fill")).toBe(3);
    expect(styledCalls(rig.rec, "fillStyle", SPINNER_PLATE, "fill")).toBe(1);
    expect([...newColorsDrawn(bakedLayer(rig))].sort()).toEqual(
      [TARGET_SLOT, TARGET_SLOT_RIM, SPINNER_PLATE, ORBIT_UNLIT, SAUCER_HOLE, SAUCER_UNLIT].sort(),
    );
    for (const layer of rig.layers.layers) {
      const text = layer.recorder.log.filter((e) => /Text$/.test(e.name));
      expect(text, "the canvas paints no text").toEqual([]);
    }
  });

  it("on the table of v1.1 nothing new is baked, drawn, lit or thrown in the air", () => {
    const rig = makeRig(V11_TABLE_SPEC);
    const elements = rig.world.getElements();
    expect(buildLampShapes(elements).filter((s) => s.lamp >= LAMP_SPINNER)).toEqual([]);
    expect(newColorsDrawn(bakedLayer(rig))).toEqual(new Set());

    const parts = {
      targets: { ...spinnerAt(0.6), isHolding: () => true, getHeldBallId: () => 1 },
      movingParts: { spinnerOutline: () => 1, targetOut: () => 0.5, ballScale: () => 1 },
      lamps: { ...allLampsAt(1), saucerSwell: () => 1 },
    };
    for (const reducedMotion of [false, true]) {
      const seen = [parts, { lamps: allLampsAt(1) }].map((extra) => {
        rig.rec.clear();
        rig.renderer.draw(frameOf(rig.world, { ...extra, reducedMotion }));
        return rig.rec.log.slice();
      });
      expect(seen[0]?.length).toBeGreaterThan(50);
      expect(seen[0]).toEqual(seen[1]);
    }

    const effects = new EffectsTracker(elements);
    for (const id of [720, 721, 722]) effects.onTarget(id, 1, 0.07, 2.5);
    for (const id of [740, 741]) effects.onOrbit(id);
    effects.onBankClear();
    effects.onSaucerCatch();
    effects.onSaucerEject();
    for (const id of [750, 740, 741, 720, 721, 722]) effects.onJackpot(id);
    expect([effects.particles.aliveCount(), effects.shake.getTrauma()]).toEqual([0, 0]);
  });

  it.each([
    ["target", [TARGET_FACE, TARGET_BODY, TARGET_SLOT, TARGET_SLOT_RIM, FLASH_TARGET]],
    ["spinner", [SPINNER_PLATE, SPINNER_COIL]],
    ["orbit", [ORBIT_LIT, ORBIT_UNLIT]],
    // Without a saucer nothing starts a mission, so there is no goal either (10-06). A dark
    // goal lamp is not drawn, so it has a lit color only (10-09). The suns and the rays, which
    // go with it too, are no part of Phase 9: lamps.test.ts looks at them (11-08).
    ["saucer", [SAUCER_LIT, SAUCER_UNLIT, SAUCER_HOLE, SAUCER_WAVE, GOAL_LIT]],
  ] as const)(
    "without its %s the table shows the other new parts and none of that",
    (kind, own) => {
      const rig = makeRig(TABLE_SPEC.filter((el) => el.kind !== kind));
      const { step, ...readers } = busiest(rig);
      step();
      rig.rec.clear();
      // Half a turn on from an edge, so that the front with the coil lines is up.
      const targets = { ...readers.targets, ...spinnerAt(0.5), isHolding: () => true };
      rig.renderer.draw(frameOf(rig.world, { ...readers, targets }));
      const lenses = goalLensDraws(rig).map(({ baked }) => baked);
      const drawn = new Set(
        [rig.rec, bakedLayer(rig), ...lenses].flatMap((rec) => [...newColorsDrawn(rec)]),
      );
      const others = NEW_COLORS.filter((c) => !(own as readonly string[]).includes(c));
      expect([...drawn].sort()).toEqual([...others].sort());
    },
  );

  it("a moved saucer takes its hole, ring, glow, held ball and the ring of a catch with it", () => {
    const at = [1.45, 4.35];
    const rig = makeRig(tableWithCup({ y: 4.35 }));
    const hole = callAfterSet(bakedLayer(rig), "fillStyle", SAUCER_HOLE, "fill");
    expect(lastCallBefore(bakedLayer(rig), hole, "arc")?.args.slice(0, 2)).toEqual(at);

    const effects = new EffectsTracker(rig.world.getElements());
    effects.onSaucerCatch();
    effects.tick();
    const targets = { ...spinnerAt(0.5), isHolding: () => true, getHeldBallId: () => 1 };
    const lamps = { ...lampsAt({ [LAMP_SAUCER]: 1 }), saucerSwell: () => 1 };
    rig.renderer.draw(frameOf(rig.world, { targets, lamps, effects }));
    const [glow, ...glows] = lampHaloDraws(rig);
    expect(glows).toEqual([]);
    const [x = NaN, y = NaN, side = NaN] = (glow?.args.slice(1) ?? []) as number[];
    expect(side).toBeCloseTo(6 * BALL_RADIUS_M, 12);
    expect(x + side / 2).toBeCloseTo(1.45, 12);
    expect(y + side / 2).toBeCloseTo(4.35, 12);
    const [ring, ...rings] = lensDraws(rig, SAUCER_LIT);
    if (!ring) throw new Error("no ring");
    expect(rings).toEqual([]);
    const points = callsOf(ring.baked).filter((c) => /To$/.test(c.name));
    expect(points).toHaveLength(48);
    for (const { args } of points) {
      const [px = NaN, py = NaN] = args as number[];
      expect(Math.hypot(px - 1.45, py - 4.35)).toBeCloseTo(1.55 * BALL_RADIUS_M, 12);
    }
    const calls = callsOf(rig.rec);
    const held = calls.filter((c, i) => c.name === "translate" && calls[i + 1]?.name !== "rotate");
    expect(held.map((c) => c.args)).toEqual([at]);
    const caught = lastCallBefore(rig.rec, rig.rec.log.length, "arc");
    const [cx = NaN, cy = NaN] = (caught?.args ?? []) as number[];
    // The pool keeps its places in single precision.
    expect(cx).toBeCloseTo(1.45, 6);
    expect(cy).toBeCloseTo(4.35, 6);
  });

  it.each([
    [1440, 900],
    [345, 700],
    [345, 375],
  ])(
    "acceptance 6: at %i x %i a held ball lies in the middle of the cup with more than two dark pixels all around it",
    (width, height) => {
      const rig = makeRig();
      const view = computeView(tableBounds(rig.world.getElements()), width, height, 1);
      rig.renderer.resize(view);
      rig.rec.clear();
      const targets = { ...spinnerAt(0.5), isHolding: () => true, getHeldBallId: () => 1 };
      const movingParts = { spinnerOutline: () => 0, targetOut: () => 1, ballScale: () => 0.94 };
      const lamps = { ...lampsAt({ [LAMP_SAUCER]: 1 }), saucerSwell: () => 1 };
      rig.renderer.draw(frameOf(rig.world, { targets, movingParts, lamps }));

      const { log } = rig.rec;
      const cup = rig.world.getElements().find((el) => el.kind === "saucer")?.circle?.center;
      const hole = callAfterSet(rig.rec, "fillStyle", SAUCER_HOLE, "fill");
      const place = log.findIndex(
        (e) => e.kind === "call" && e.name === "translate" && e.args[0] === cup?.x,
      );
      expect(place).toBeGreaterThan(hole);
      expect((log[place] as CallEntry).args).toEqual([cup?.x, cup?.y]);
      // The rim is the last bright line of the ball. Its dark outline belongs to the gap.
      const rim = callAfterSet(rig.rec, "strokeStyle", BALL_RIM, "stroke");
      const rimAt = lastCallBefore(rig.rec, rim, "arc")?.args[2] as number;
      const ballEdge = 0.94 * (rimAt + (stateAt(rig.rec, rim, "lineWidth", NaN) as number) / 2);
      const ring = shapeOf(LAMP_SAUCER);
      const inner = ring.lensRadius - ring.lineWidth / 2;
      expect((inner - ballEdge) * view.scale).toBeGreaterThan(2);
    },
  );
});

describe("the plunger and the charge meter (11-17, 11-UI-SPEC, Around it)", () => {
  /** Top of the plunger's tip and height of the meter's fill (m), as drawn. */
  function drawn(extra: Partial<RenderFrame>, rig = makeRig()) {
    rig.rec.clear();
    rig.renderer.draw(frameOf(rig.world, extra));
    const tip = callAfterSet(rig.rec, "fillStyle", PLUNGER, "fillRect");
    const fill = callsOf(rig.rec).find(
      ({ name, args }) => name === "fillRect" && args[0] === PLUNGER_ZONE.maxX + METER_GAP_M,
    );
    const [, y, , thick] = (rig.rec.log[tip] as CallEntry).args as number[];
    return { tip: y ?? NaN, bottom: (y ?? NaN) + (thick ?? NaN), meter: fill?.args[3] ?? 0 };
  }
  const REST_Y = PLUNGER_REST.y + BALL_RADIUS_M;

  it("without a pull of its own the plunger is where the charge is, as before", () => {
    for (const plungerCharge of [0, 0.25, 1]) {
      const { tip } = drawn({ plungerCharge });
      expect(tip).toBeCloseTo(REST_Y + plungerCharge * PULLBACK_M, 12);
      expect(drawn({ plungerCharge, plungerPull: plungerCharge }).tip).toBe(tip);
    }
  });

  it("a ball that starts by itself pulls the plunger and leaves the meter empty", () => {
    const { tip, meter } = drawn({ plungerCharge: 0, plungerPull: 1 });
    expect(tip).toBeCloseTo(REST_Y + PULLBACK_M, 12);
    expect(meter).toBe(0);
  });

  it("the meter shows the player's charge while the plunger snaps", () => {
    const { tip, meter } = drawn({ plungerCharge: 1, plungerPull: 0, balls: [] });
    expect(tip).toBeCloseTo(REST_Y, 12);
    expect(meter).toBeCloseTo(PLUNGER_ZONE.maxY - PLUNGER_ZONE.minY, 12);
  });

  it("follows a ball into the chute and never into one", () => {
    const at = (y: number, x = PLUNGER_REST.x) => ball(x, y);
    const follow = { plungerCharge: 0, plungerPull: -0.8 };
    const free = REST_Y - 0.8 * PULLBACK_M;
    expect(drawn({ ...follow, balls: [] }).tip).toBeCloseTo(free, 12);
    // A ball elsewhere on the table, as low as the plunger, is not in the way.
    expect(drawn({ ...follow, balls: [at(REST_Y - 0.05, 1.45)] }).tip).toBeCloseTo(free, 12);
    // The lower one of two still lies there, or the ball itself has only just left.
    expect(drawn({ ...follow, balls: [at(PLUNGER_REST.y), at(3)] }).tip).toBeCloseTo(REST_Y, 12);
    const near = drawn({ ...follow, balls: [at(PLUNGER_REST.y - 0.05)] }).tip;
    expect(near).toBeCloseTo(REST_Y - 0.05, 12);
    // A ball that sits a hair deeper in the floor does not push it back.
    expect(drawn({ ...follow, balls: [at(PLUNGER_REST.y + 0.01)] }).tip).toBeCloseTo(REST_Y, 12);
  });

  it("stays between the room below the cabinet and the chute for any number", () => {
    const { maxY } = tableBounds(makeRig().world.getElements());
    for (const plungerPull of [7, -7, NaN, Infinity, -Infinity]) {
      const { tip, bottom } = drawn({ plungerPull, balls: [] });
      expect(bottom).toBeLessThan(maxY);
      expect(tip).toBeGreaterThanOrEqual(REST_Y - PULLBACK_M - 1e-12);
    }
  });
});
