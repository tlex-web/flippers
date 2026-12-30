/**
 * Procedural table renderer (RND-01/RND-02, research Patterns 1-3).
 *
 * `resize(view)` sizes the visible canvas from the display (the backing follows
 * the CSS fit, Finding 1), bakes the static playfield once into an offscreen
 * layer and rebuilds the cached gradients. `draw(frame)` fills the backing with
 * BG_BOTTOM at identity, blits that layer with one `drawImage` at the shake
 * offset, sets the shaken world transform and draws only what moves, in this
 * order: insert lamps, element flashes, the drop targets with their hit flash (09-14), the
 * spinner plate (09-08), the ball-save post
 * flourish, both bats at their interpolated angles, the plunger and its charge meter, one
 * baked soft shadow per ball (PLSH-03, D-20), every ball at its interpolated position and,
 * last, the impact particles. A ball in the saucer is drawn at the center of the cup, a little
 * smaller and without its shadow (09-19).
 *
 * Lamp pass (PLSH-04, D-21): every shape in the lamp table (`buildLampShapes`,
 * built once in the constructor) reads its level from the frame's `LampReader`
 * at `frame.alpha`. A lamp above FLASH_EPS draws three layers at its level L:
 * the lens in its lit color at globalAlpha L (a round-capped stroke or a filled
 * polygon over the precomputed vertices, or for a goal, a closed ring, a sun and the rays a
 * picture made on resize), its baked halo under "lighter" at L (none for the rays),
 * and a LAMP_HOTSPOT mark at 0.8 * L (a short stroke over the middle half of an
 * open stroke lens, a small disc up-left of a fill lens's spot, none on a closed
 * stroke lens such as the ball-save ring, on a sun or on a ray). One halo sprite is
 * baked per distinct lit color in the table, after the ball shadow, so a new lamp color
 * needs no renderer edit. Unlit lenses live in the static layer; a goal (10-09), a sun and
 * the rays (11-08) have none. The glow of the saucer's ring widens with
 * `saucerSwell`, except under reduced motion (09-19).
 *
 * Flash pass (RND-03): every flashable element reads its level from the frame's
 * `FlashReader` at `frame.alpha` with its kind's timing. A lit element draws only
 * element-local marks under "lighter" with its level as `globalAlpha`: a baked
 * halo sprite (bumpers, rollover and lane passes), a bright stroke of its own
 * outline (sling rubber, sensor, drain apron, wall, chute) or a glowing rim
 * around a bat. The cabinet's outline is as large as the table, so its stroke is baked
 * (`bakePathFlash`, 09-20). Nothing larger than the element is ever drawn (photosensitive
 * safety). Halos are baked once per resize (`bakeHalo`).
 *
 * Post flourish (PLSH-07, D-07, D-10, 06-10): the frame's `LampReader` gives
 * the post age; the pure `postPose` turns it into scale, alpha and flash, and
 * the bar, its SAVE_LIT rim and the flash halo (the ring's SAVE_LIT sprite,
 * no extra bake) are drawn at the "post" element's own bar, after the flash
 * pass and before the bats.
 *
 * Ball shadows (PLSH-03, D-20): one radial sprite baked per resize
 * (`bakeShadow`), stamped source-over at globalAlpha 1 with one `drawImage` per
 * ball at ball center + (SHADOW_OFFSET_X_M, SHADOW_OFFSET_Y_M). Size and offset
 * follow BALL_RADIUS_M and never scale with speed.
 *
 * Ball outline (BALL-06): over the body each ball gets a bright BALL_RIM whose
 * outer edge is exactly the ball radius, then a dark BALL_OUTLINE just outside
 * it, then the glint. No single color shows on both the dark playfield and a
 * light bat, so there are two. Both widths are a share of the ball radius with
 * a floor in device pixels, computed once per resize.
 *
 * Particle pass (PLSH-02, D-19, 06-12): drawn last, over the balls, under
 * "lighter" from `frame.effects.particles` at `frame.alpha`. One index loop per
 * particle kind with its color assigned once (bumper rings and sparks
 * FLASH_BUMPER, the ring of a ball given up BALL_EDGE, sling sparks SLING_RUBBER, the ring of a
 * catch SAUCER_WAVE, the sparks of an eject SAUCER_LIT, ring and sparks of a jackpot the color of
 * the dawn); dead slots are skipped. A spark is a
 * streak of length max(PARTICLE_STREAK_MIN_M, speed * PARTICLE_STREAK_S) back
 * along its velocity from its interpolated position, PARTICLE_STREAK_WIDTH_M
 * wide, at globalAlpha (1 - age/life)^2; a ring is an arc of radius
 * size * (1 + age/life) (1.0R to 2.0R, under HALO_SCALE) whose width goes
 * RING_WIDTH_START_M to RING_WIDTH_END_M at 0.9 * (1 - age/life)^2. The ring of a jackpot goes
 * from JACKPOT_RING_WIDTH_START_M to JACKPOT_RING_WIDTH_END_M at 0.9 * (1 - age/life), and over it
 * lies a white core of JACKPOT_RING_CORE of its width at the same alpha (12 D-29). Save sparks
 * (06-13) are SAVE_LIT streaks on the same model, target sparks (09-14) TARGET_FACE ones.
 * Reward particles (06-13,
 * D-19): a glint stamps its color's baked star (`bakeStar`, one per glint color
 * per resize: FLASH_SENSOR rollover, INLANE_LIT inlane, SKILL_LIT skill shot, ORBIT_LIT orbit,
 * TARGET_FACE cleared bank)
 * centered on it with side STAR_GLINT_M * (0.6 + 0.4 * age/life), never more
 * than STAR_GLINT_M; a mote is one disc of radius MOTE_RADIUS_M in the same
 * color; both at globalAlpha (1 - age/life)^2. Particles stay on under reduced
 * motion (D-18).
 *
 * Screen shake (PLSH-01, D-17, D-18, research Pitfall 8): `frame.effects.shake`
 * is sampled once per `draw()` at `frame.alpha` into a renderer-owned
 * preallocated pair (whole device pixels, exactly 0 with no effects and under
 * `frame.reducedMotion`, where draw() skips the sample, so no effects source can
 * move the view against the preference). The BG_BOTTOM fill comes first so a
 * shaken blit never uncovers an edge strip, the static blit lands at
 * (shakeX, shakeY), and every world transform in the frame (the frame start, the
 * flipper flash, the bats and the balls) goes through one `resetWorld()` with
 * offX + shakeX and offY + shakeY, so no layer swims against the table. The
 * renderer never writes the tracker's state. The DOM HUD never shakes.
 *
 * Frame rules (Pitfalls 3-4): no string building, no gradient creation, no
 * closures, no shadowBlur or filter and no save()/restore() in `draw()`; index
 * loops only; every frame ends with
 * `globalAlpha` 1 and `globalCompositeOperation` "source-over". The canvas paints
 * no text (D-01: the HUD is DOM). No DOM globals: the canvas, its context and the
 * layer factory are injected, and the world is read only through `PhysicsWorld`.
 */

import { BALL_RADIUS_M } from "../physics/constants";
import type { BallId, BallState, FlipperState, PhysicsWorld, Vec2 } from "../physics/types";
import { deriveKickFace } from "../game/reactive-elements";
import type { TableTargets } from "../game/table-targets";
import { pathMidpoint, type ResolvedElement } from "../table/resolve";
import { PLUNGER_REST, PLUNGER_ZONE, type Bar, type ElementKind } from "../table/spec";
import type { EffectsReader } from "./effects";
import { FLASH_EPS, FLASH_TIMING, type FlashTracker } from "./flash";
import {
  buildLampShapes,
  LAMP_SAUCER,
  LAMP_SAVE,
  LAMP_SPINNER,
  postPose,
  SAUCER_HOLE_M,
  type LampReader,
  type LampShape,
  type PostPose,
} from "./lamps";
import {
  PLATE_HALF_HEIGHT_M,
  plateHalfHeight,
  plateShowsFront,
  spinnerAngleAt,
  type BankView,
  type MovingPartsReader,
  type SpinnerView,
} from "./moving-parts";
import {
  BALL_CORE,
  BALL_EDGE,
  BALL_GLINT,
  BALL_OUTLINE,
  BALL_OUTLINE_MIN_PX,
  BALL_OUTLINE_SHARE,
  BALL_RIM,
  BALL_RIM_MIN_PX,
  BALL_RIM_SHARE,
  BG_BOTTOM,
  DAWN_LIT,
  FLASH_BUMPER,
  FLASH_DRAIN,
  FLASH_FLIPPER,
  FLASH_SENSOR,
  FLASH_SLING,
  FLASH_TARGET,
  FLASH_WALL,
  FLIPPER_BODY,
  INLANE_LIT,
  FLIPPER_EDGE,
  LAMP_HOTSPOT,
  METER_FILL,
  METER_FRAME,
  METER_FULL,
  ORBIT_LIT,
  PLUNGER,
  RUBBER_LINE_M,
  SAUCER_HOLE,
  SAUCER_LIT,
  SAUCER_WAVE,
  SAVE_LIT,
  SENSOR_LINE_M,
  SKILL_LIT,
  SLING_RUBBER,
  SPINNER_COIL,
  SPINNER_PLATE,
  TARGET_BODY,
  TARGET_FACE,
} from "./palette";
import {
  GLINT_INLANE,
  GLINT_ORBIT,
  GLINT_ROLLOVER,
  GLINT_SKILL,
  GLINT_TARGET,
  MOTE_INLANE,
  MOTE_ORBIT,
  MOTE_RADIUS_M,
  MOTE_ROLLOVER,
  MOTE_SKILL,
  MOTE_TARGET,
  RING,
  RING_BALL,
  RING_JACKPOT,
  RING_SAUCER,
  SPARK_BUMPER,
  SPARK_JACKPOT,
  SPARK_SAUCER,
  SPARK_SAVE,
  SPARK_SLING,
  SPARK_TARGET,
  type ParticlePool,
} from "./particles";
import {
  bakeHalo,
  bakeShadow,
  bakeStar,
  haloSide,
  HALO_SCALE,
  SENSOR_HALO_M,
  SHADOW_OFFSET_X_M,
  SHADOW_OFFSET_Y_M,
  SHADOW_RADIUS_M,
  STAR_GLINT_M,
} from "./sprites";
import type { ShakeOut } from "./shake";
import { bakeStatic, traceElement, type Layer, type LayerFactory } from "./static-layer";
import {
  METER_GAP_M,
  METER_WIDTH_M,
  PLUNGER_TIP_INSET_M,
  PLUNGER_TIP_THICK_M,
  PULLBACK_M,
  PULLBACK_MARGIN_Y_M,
  type ViewTransform,
} from "./view-transform";

/** The read-only world surface the renderer needs. */
export type RenderWorld = Pick<PhysicsWorld, "getElements" | "getFlippers">;

/** The visible canvas surface the renderer sizes. */
export interface CanvasTarget {
  width: number;
  height: number;
  readonly style: { width: string; height: string };
}

/** The read side of the flash clock (a `FlashTracker` in production). */
export type FlashReader = Pick<FlashTracker, "level">;

/** What the drawing reads of the saucer: whether a ball lies in it, and which one. */
type SaucerView = Pick<TableTargets, "isHolding" | "getHeldBallId">;

/** What a frame reads from the rules of the new targets (a `TableTargets` in production). */
export type TargetsView = SpinnerView & BankView & SaucerView;

/** Everything one frame draws beyond the static layer. */
export interface RenderFrame {
  /** Balls at their drawn (interpolated) positions. */
  readonly balls: readonly BallState[];
  /** Interpolated bat angles (rad), in `getFlippers()` order. */
  readonly flipperAngles: readonly number[];
  /** Plunger charge in [0, 1]: what the charge meter shows. */
  readonly plungerCharge: number;
  /**
   * How far the plunger is drawn back, as a share of a full pull; negative: beyond its place, into
   * the chute (`PlungerMotion.pullAt()`, 11-17). Absent: as far as the charge.
   */
  readonly plungerPull?: number;
  /** Insert lamp levels, or absent / null to draw every lamp unlit (06-03). */
  readonly lamps?: LampReader | null;
  /** Element flash levels, or null to draw no flashes. */
  readonly flash: FlashReader | null;
  /** Render point between the last two fixed steps, in [0, 1] (`loop.alpha`). */
  readonly alpha: number;
  /** Presentation effects (the screen shake), or absent / null for no shake (06-09). */
  readonly effects?: EffectsReader | null;
  /** The new targets, or absent / null to draw none of their moving parts (09-08). */
  readonly targets?: TargetsView | null;
  /** Their state on the step clock, or absent / null for none (09-08). */
  readonly movingParts?: MovingPartsReader | null;
  /**
   * `prefers-reduced-motion: reduce`: the shake offset is exactly 0 (D-18), the spinner
   * plate stays flat (09-08), and a drop target is there or gone at once (09-14).
   */
  readonly reducedMotion?: boolean;
}

/** A flashable circle element (bumper): drawn as a halo. */
interface FlashCircle {
  readonly id: number;
  readonly kind: ElementKind;
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

/** A slingshot's rubber face: drawn as a bright stroke. */
interface FlashFace {
  readonly id: number;
  readonly kind: ElementKind;
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
}

/** A rollover or inlane: a halo at its path midpoint plus a bright stroke. */
interface FlashSensor {
  readonly el: ResolvedElement;
  readonly mx: number;
  readonly my: number;
}

/** A drain, wall or chute path: drawn as a bright stroke of its outline. */
interface FlashPath {
  readonly el: ResolvedElement;
  readonly color: string;
  readonly lineWidth: number;
  /** Whether the flash is a baked picture of the whole outline, and not a stroke (09-20). */
  readonly baked: boolean;
}

/** A drop target: its outline, its place on the wall, and the line on its front (m). */
interface DrawnTarget {
  readonly el: ResolvedElement;
  readonly wallX: number;
  /** The line's middle: half its width inside the front. */
  readonly x: number;
  readonly top: number;
  readonly bottom: number;
}

/** A closed outline at least this wide and tall (m) has a baked flash. Only the cabinet is. */
const LARGE_OUTLINE_M = 1;

/**
 * Whether the outline of `el` is closed and that large. As a stroke the cabinet's flash was the
 * dearest mark of a frame: the browser works out a bent line for the whole area around it, here
 * the whole table. On an Intel Iris Xe that took 1.6 to 2.4 ms at pixel ratio 2 and 0.5 to
 * 0.7 ms at 1. The baked picture takes 0.3 and 0.1 ms, and no pixel differs by more than 1 of
 * 255 (09-20, 09-UI-SPEC acceptance 25).
 */
function isLargeOutline({ loop, vertices }: ResolvedElement): boolean {
  const xs = vertices.map((v) => v.x);
  const ys = vertices.map((v) => v.y);
  const span = (of: number[]): number => Math.max(...of) - Math.min(...of);
  return loop && span(xs) >= LARGE_OUTLINE_M && span(ys) >= LARGE_OUTLINE_M;
}

/** Stands for no ball. Ball ids are 0 and up. */
const NO_BALL: BallId = -1;

const TAU = Math.PI * 2;
const HALF_PI = Math.PI / 2;

/** Spark streak: length speed * PARTICLE_STREAK_S, at least PARTICLE_STREAK_MIN_M (UI-SPEC). */
export const PARTICLE_STREAK_S = 0.025;
export const PARTICLE_STREAK_MIN_M = 0.02;
/** Spark streak width (photosensitive cap, T-6-25). */
export const PARTICLE_STREAK_WIDTH_M = 0.012;
/** Shockwave ring line width over its life, and its peak alpha factor. */
export const RING_WIDTH_START_M = 0.02;
export const RING_WIDTH_END_M = 0.006;
export const RING_ALPHA = 0.9;
/** The same of a jackpot's ring, and the share of its width that is white (12-UI-SPEC). */
export const JACKPOT_RING_WIDTH_START_M = 0.05;
export const JACKPOT_RING_WIDTH_END_M = 0.02;
export const JACKPOT_RING_CORE = 0.35;
/** A reward glint's star starts at this fraction of STAR_GLINT_M and grows to 1 (UI-SPEC). */
export const GLINT_SCALE_START = 0.6;

/** Meter quarter-tick alpha (fixed color, intensity through globalAlpha). */
const METER_TICK_ALPHA = 0.45;

/** Plunger rod width (m). */
const PLUNGER_ROD_M = 0.015;

/** Ball glint: offset and radius as fractions of the ball radius. */
const GLINT_OFFSET = 0.35;
const GLINT_RADIUS = 0.22;

/**
 * A flipper flash is a rim this much wider than the bat (m): the bat is drawn
 * opaque on top of the flash pass, so only the rim shows.
 */
const FLIPPER_FLASH_RIM_M = 0.02;

/** Lamp hot-spot: its alpha as a fraction of the lamp level. */
const LAMP_HOTSPOT_ALPHA = 0.8;
/** Stroke-lens hot-spot: line width (m) and the span along the segment it covers. */
const LAMP_HOTSPOT_LINE_M = 0.01;
const LAMP_HOTSPOT_FROM = 0.25;
const LAMP_HOTSPOT_TO = 0.75;
/** Fill-lens hot-spot disc: radius and up-left offset, as fractions of the lens radius. */
const LAMP_HOTSPOT_DISC = 0.35;
const LAMP_HOTSPOT_OFFSET = 0.2;

/** Ball-save post rim stroke width (m, UI-SPEC post flourish). */
const POST_RIM_M = 0.02;
/** Alpha of the post's body, as a share of the pose's: a light one looks like a third bat (UI-01). */
const POST_BODY_ALPHA = 0.35;

/** Spinner plate (m, 09-UI-SPEC "3. Spinner"): width, corner radius, and its outline's width. */
const PLATE_HALF_WIDTH_M = 0.285;
const PLATE_CORNER_M = 0.02;
const PLATE_OUTLINE_M = 0.016;
/** How far outside the teal outline of a lit plate the copper one of a turning plate runs. */
const PLATE_TURNING_GROW_M = 0.02;
/** Coil lines on the plate's front: how many, evenly spread, and how wide (m). */
const COIL_LINES = 5;
const COIL_LINE_M = 0.014;
const COIL_PITCH_M = (2 * PLATE_HALF_WIDTH_M) / (COIL_LINES + 1);

/** Width of the bright line on a drop target's front (m, 09-UI-SPEC "2. Drop targets"). */
const TARGET_FACE_M = 0.03;

/** A lamp's lit lens as a picture, and where it lies on the table (m). */
interface BakedLens {
  readonly canvas: CanvasImageSource;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export class TableRenderer {
  private readonly canvas: CanvasTarget;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly layers: LayerFactory;
  private readonly elements: readonly ResolvedElement[];
  private readonly lampShapes: readonly LampShape[];
  /** Distinct lit colors in the lamp table, and each one's largest halo radius (m). */
  private readonly lampColors: readonly string[];
  private readonly lampColorHaloR: readonly number[];
  /** Per lamp shape, its index into `lampColors` / `lampHalos`. */
  private readonly lampHaloSlot: Int32Array;
  private readonly flippers: readonly FlipperState[];
  private readonly flashCircles: readonly FlashCircle[];
  private readonly flashFaces: readonly FlashFace[];
  private readonly flashSensors: readonly FlashSensor[];
  private readonly flashPaths: readonly FlashPath[];
  private readonly dropTargets: readonly DrawnTarget[];
  private readonly maxBumperRadius: number;
  /** The "post" element's bar, the sensor's own field (null without one). */
  private readonly postBar: Bar | null;
  /** Radius of the post's halo, the one its ring has (m). */
  private readonly postHaloR: number;
  /** Index of SAVE_LIT in `lampColors` / `lampHalos` (-1 without the ring). */
  private readonly postHaloSlot: number;
  /** Middle of the "spinner" element's line, where its plate is (null without one). */
  private readonly plateAt: Vec2 | null;
  /** Center of the saucer, where its ball is drawn (null without one). */
  private readonly cupAt: Vec2 | null;
  /** This frame's post pose (renderer-owned, preallocated). */
  private readonly postPose: PostPose = { scale: 0, alpha: 0, flash: 0, visible: false };

  private view: ViewTransform | null = null;
  private layer: Layer | null = null;
  private bumperHalo: Layer | null = null;
  private sensorHalo: Layer | null = null;
  private ballShadow: Layer | null = null;
  /** One baked star per glint color: rollover, inlane, skill shot (06-13), orbit (09-10). */
  private starRollover: Layer | null = null;
  private starInlane: Layer | null = null;
  private starSkill: Layer | null = null;
  private starOrbit: Layer | null = null;
  private starTarget: Layer | null = null;
  private lampHalos: (Layer | null)[] = [];
  /** Side of each sprite in `lampHalos` (device px). */
  private lampHaloSides: number[] = [];
  /** Per lamp shape, its level in this frame (reused), 0 for one that is not drawn. */
  private readonly lampLevels: Float64Array;
  /** Per lamp shape, its baked lens, or null for one that is drawn as a path. */
  private lampLenses: (BakedLens | null)[] = [];
  private flashLit = false;
  private ballGradient: CanvasGradient | null = null;
  /** Ball rim and outline widths (m, for a ball of BALL_RADIUS_M), set by `resize`. */
  private ballRimM = 0;
  private ballOutlineM = 0;
  private flipperGradients: CanvasGradient[] = [];
  private bakes = 0;
  /** This frame's shake offset in whole device px (renderer-owned, preallocated). */
  private readonly shakeOut: ShakeOut = { x: 0, y: 0 };
  /** Per flash path, the picture of its flash, or null for one that is stroked (09-20). */
  private pathFlashes: (Layer | null)[] = [];
  /** This frame's world translation: view offset plus shake offset (device px). */
  private tx = 0;
  private ty = 0;

  constructor(
    canvas: CanvasTarget,
    ctx: CanvasRenderingContext2D,
    layers: LayerFactory,
    world: RenderWorld,
  ) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.layers = layers;
    this.elements = world.getElements();
    // The lamp shape table, built once, and one halo slot per distinct lit color.
    this.lampShapes = buildLampShapes(this.elements);
    const colors: string[] = [];
    const colorR: number[] = [];
    this.lampHaloSlot = new Int32Array(this.lampShapes.length);
    this.lampLevels = new Float64Array(this.lampShapes.length);
    for (let i = 0; i < this.lampShapes.length; i++) {
      const s = this.lampShapes[i];
      if (!s) continue;
      let slot = colors.indexOf(s.lit);
      if (slot < 0) {
        slot = colors.length;
        colors.push(s.lit);
        colorR.push(0);
      }
      const largest = Math.max(s.haloRadius, s.haloSwellRadius ?? 0);
      if (largest > (colorR[slot] ?? 0)) colorR[slot] = largest;
      this.lampHaloSlot[i] = slot;
    }
    this.lampColors = colors;
    this.lampColorHaloR = colorR;
    // The ball-save post: the resolved element's bar, the same field its sensor uses,
    // and the ring's halo.
    this.postBar = this.elements.find((e) => e.kind === "post")?.bar ?? null;
    this.postHaloR = this.lampShapes.find((s) => s.lamp === LAMP_SAVE)?.haloRadius ?? 0;
    this.postHaloSlot = colors.indexOf(SAVE_LIT);
    const spinner = this.elements.find((e) => e.kind === "spinner");
    this.plateAt = spinner ? pathMidpoint(spinner) : null;
    this.cupAt = this.elements.find((e) => e.kind === "saucer")?.circle?.center ?? null;
    // The pooled flipper snapshots: geometry is constant, and `angle` is the
    // live fallback when a frame's angle array is short.
    this.flippers = world.getFlippers();

    // Flashable elements by kind, precomputed once (geometry never changes).
    const circles: FlashCircle[] = [];
    const faces: FlashFace[] = [];
    const sensors: FlashSensor[] = [];
    const paths: FlashPath[] = [];
    const targets: DrawnTarget[] = [];
    let maxR = 0;
    for (const el of this.elements) {
      if (el.mount) continue;
      switch (el.kind) {
        case "bumper":
          if (el.circle) {
            const c = el.circle;
            circles.push({ id: el.id, kind: el.kind, cx: c.center.x, cy: c.center.y, r: c.radius });
            if (c.radius > maxR) maxR = c.radius;
          }
          break;
        case "slingshot": {
          const f = deriveKickFace(el);
          if (f) faces.push({ id: el.id, kind: el.kind, ax: f.ax, ay: f.ay, bx: f.bx, by: f.by });
          break;
        }
        case "rollover":
        case "lane": {
          const m = pathMidpoint(el);
          sensors.push({ el, mx: m.x, my: m.y });
          break;
        }
        case "target": {
          // From the wall to the front, down it and back (`dropTarget` in spec.ts).
          const [wall, top, bottom] = el.vertices;
          if (!wall || !top || !bottom) break;
          const inset = TARGET_FACE_M / 2;
          targets.push({
            el,
            wallX: wall.x,
            x: top.x - inset,
            top: top.y + inset,
            bottom: bottom.y - inset,
          });
          break;
        }
        case "drain":
          paths.push({ el, color: FLASH_DRAIN, lineWidth: RUBBER_LINE_M, baked: false });
          break;
        case "wall":
        case "chute":
          paths.push({
            el,
            color: FLASH_WALL,
            lineWidth: RUBBER_LINE_M,
            baked: isLargeOutline(el),
          });
          break;
        default:
          break;
      }
    }
    this.flashCircles = circles;
    this.flashFaces = faces;
    this.flashSensors = sensors;
    this.flashPaths = paths;
    this.dropTargets = targets;
    this.maxBumperRadius = maxR;
  }

  /** Static-layer bakes so far (one per resize). */
  get bakeCount(): number {
    return this.bakes;
  }

  /**
   * Size the canvas for `view`, bake the static layer and rebuild the cached
   * gradients. Setting the canvas size resets its context state (Pitfall 9),
   * so everything cached on it is rebuilt here.
   */
  resize(view: ViewTransform): void {
    this.canvas.width = view.backingW;
    this.canvas.height = view.backingH;
    this.canvas.style.width = `${view.cssW}px`;
    this.canvas.style.height = `${view.cssH}px`;

    const layer = this.layers.create(view.backingW, view.backingH);
    bakeStatic(layer.ctx, this.elements, view, this.lampShapes);
    this.layer = layer;
    this.view = view;

    const ctx = this.ctx;
    // Ball gradient in ball-local meters at BALL_RADIUS_M (scaled per ball).
    const r = BALL_RADIUS_M;
    const ball = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    ball.addColorStop(0, BALL_CORE);
    ball.addColorStop(1, BALL_EDGE);
    this.ballGradient = ball;
    // The rim stops at the full radius: on a canvas a few pixels high the pixel
    // floor would exceed the ball, and `arc` throws on a negative radius.
    this.ballRimM = Math.min(Math.max(BALL_RIM_SHARE * r, BALL_RIM_MIN_PX / view.scale), r);
    this.ballOutlineM = Math.max(BALL_OUTLINE_SHARE * r, BALL_OUTLINE_MIN_PX / view.scale);

    // One cross-section gradient per bat, in flipper-local meters.
    const grads: CanvasGradient[] = [];
    for (let i = 0; i < this.flippers.length; i++) {
      const f = this.flippers[i];
      const t = f ? f.tipRadius : BALL_RADIUS_M * 0.5;
      const g = ctx.createLinearGradient(0, -t, 0, t);
      g.addColorStop(0, FLIPPER_EDGE);
      g.addColorStop(0.5, FLIPPER_BODY);
      g.addColorStop(1, FLIPPER_EDGE);
      grads.push(g);
    }
    this.flipperGradients = grads;

    // One halo sprite per halo color, sized to its on-screen device pixels.
    this.bumperHalo =
      this.maxBumperRadius > 0
        ? bakeHalo(this.layers, FLASH_BUMPER, 2 * HALO_SCALE * this.maxBumperRadius * view.scale)
        : null;
    this.sensorHalo =
      this.flashSensors.length > 0
        ? bakeHalo(this.layers, FLASH_SENSOR, 2 * SENSOR_HALO_M * view.scale)
        : null;
    // One ball-shadow sprite at its on-screen device-pixel size.
    this.ballShadow = bakeShadow(this.layers, 2 * SHADOW_RADIUS_M * view.scale);
    // One lamp halo per distinct lit color, sized from that color's largest radius.
    const lampHalos: (Layer | null)[] = [];
    const sides: number[] = [];
    for (let i = 0; i < this.lampColors.length; i++) {
      const color = this.lampColors[i];
      const hr = this.lampColorHaloR[i] ?? 0;
      lampHalos.push(color && hr > 0 ? bakeHalo(this.layers, color, 2 * hr * view.scale) : null);
      sides.push(haloSide(2 * hr * view.scale));
    }
    this.lampHalos = lampHalos;
    this.lampHaloSides = sides;
    // One reward star per glint color, at its full on-screen size.
    const starPx = STAR_GLINT_M * view.scale;
    this.starRollover = bakeStar(this.layers, FLASH_SENSOR, starPx);
    this.starInlane = bakeStar(this.layers, INLANE_LIT, starPx);
    this.starSkill = bakeStar(this.layers, SKILL_LIT, starPx);
    this.starOrbit = bakeStar(this.layers, ORBIT_LIT, starPx);
    this.starTarget = bakeStar(this.layers, TARGET_FACE, starPx);
    this.pathFlashes = this.flashPaths.map((p) => (p.baked ? this.bakePathFlash(p, view) : null));
    this.lampLenses = this.lampShapes.map((s) => (s.baked ? this.bakeLampLens(s, view) : null));
    this.bakes++;
  }

  /** The flash of a whole outline at full level, as large as the canvas. */
  private bakePathFlash(p: FlashPath, view: ViewTransform): Layer {
    const layer = this.layers.create(view.backingW, view.backingH);
    const { ctx } = layer;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.offX, view.offY);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = p.color;
    ctx.lineWidth = p.lineWidth;
    traceElement(ctx, p.el);
    ctx.stroke();
    return layer;
  }

  /**
   * The lit lens of a lamp at full level: its fill, or its strokes one after the other. The
   * picture is as large as the widest of them and lies on whole device pixels, so that it shows
   * the same pixels as if it were drawn on the table.
   */
  private bakeLampLens(s: LampShape, view: ViewTransform): BakedLens {
    const { scale, offX, offY } = view;
    const strokes = s.strokes ?? [{ width: s.lineWidth, alpha: 1, color: s.lit }];
    const edge = s.style === "stroke" ? Math.max(...strokes.map(({ width }) => width)) / 2 : 0;
    const left = Math.floor(offX + scale * (Math.min(...s.xs) - edge)) - 1;
    const top = Math.floor(offY + scale * (Math.min(...s.ys) - edge)) - 1;
    const width = Math.ceil(offX + scale * (Math.max(...s.xs) + edge)) + 1 - left;
    const height = Math.ceil(offY + scale * (Math.max(...s.ys) + edge)) + 1 - top;
    const { canvas, ctx } = this.layers.create(width, height);
    ctx.setTransform(scale, 0, 0, scale, offX - left, offY - top);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    this.traceLamp(s, ctx);
    if (s.style === "fill") {
      ctx.fillStyle = s.lit;
      ctx.fill();
    } else {
      for (const { width, alpha, color } of strokes) {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      }
    }
    return {
      canvas,
      x: (left - offX) / scale,
      y: (top - offY) / scale,
      w: width / scale,
      h: height / scale,
    };
  }

  /** Draw one frame. A no-op before the first `resize`. */
  draw(frame: RenderFrame): void {
    const view = this.view;
    const layer = this.layer;
    if (!view || !layer) return;
    const ctx = this.ctx;

    // Identity first: fill the whole backing so a shaken blit never uncovers an
    // edge strip, then sample the shake once and blit the static layer there.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BG_BOTTOM;
    ctx.fillRect(0, 0, view.backingW, view.backingH);
    const shake = this.shakeOut;
    const effects = frame.effects;
    // Reduced motion zeroes the whole-view offset here as well as in the
    // tracker, so no effects source can move the view against the preference.
    const reduced = frame.reducedMotion === true;
    if (effects && !reduced) {
      effects.shake.sample(frame.alpha, view.dpr, false, shake);
    } else {
      shake.x = 0;
      shake.y = 0;
    }
    ctx.drawImage(layer.canvas, shake.x, shake.y);
    this.tx = view.offX + shake.x;
    this.ty = view.offY + shake.y;
    this.resetWorld();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (frame.lamps) this.drawLamps(frame.lamps, frame.alpha, reduced);
    if (frame.flash) this.drawFlashes(frame.flash, frame.alpha, frame.flipperAngles);
    this.drawDropTargets(frame, reduced);
    if (frame.targets) this.drawSpinner(frame, frame.targets, reduced);
    if (frame.lamps) this.drawPost(frame.lamps, frame.alpha);
    this.drawFlippers(frame.flipperAngles);
    this.drawMeter(frame.plungerCharge);
    this.drawPlunger(frame.plungerPull ?? frame.plungerCharge, frame.balls);
    const { targets } = frame;
    const held = this.cupAt && targets?.isHolding() ? targets.getHeldBallId() : NO_BALL;
    this.drawBallShadows(frame.balls, held);
    this.drawBalls(frame, held);
    if (effects) this.drawParticles(effects.particles, frame.alpha);

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  /**
   * The world transform with this frame's shake offset: the one place a world
   * `setTransform` is issued, so every layer stays registered (Pitfall 8).
   */
  private resetWorld(): void {
    const view = this.view;
    if (!view) return;
    this.ctx.setTransform(view.scale, 0, 0, view.scale, this.tx, this.ty);
  }

  /**
   * The lamp pass (D-21) for every lamp shape above FLASH_EPS: first every lens in its lit color
   * at globalAlpha L (some are baked pictures), then every baked halo under "lighter" at L,
   * then the hot-spots at 0.8 * L (none on a closed ring, a sun or a ray) and the hole of the cup,
   * source-over.
   * One kind of mark after the other, because each change between them costs time (10-12). No
   * glow reaches another lamp's lens, so the pixels are those of one lamp after the other.
   * Index loops over the precomputed vertex arrays; nothing allocated. Ends source-over
   * at alpha 1.
   */
  private drawLamps(lamps: LampReader, alpha: number, reduced: boolean): void {
    const ctx = this.ctx;
    const shapes = this.lampShapes;
    const levels = this.lampLevels;
    let drew = false;

    // 1. The lenses.
    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i];
      const level = s ? lamps.level(s.lamp, alpha) : 0;
      const l = level > FLASH_EPS ? (level < 1 ? level : 1) : 0;
      levels[i] = l;
      if (!s || l === 0) continue;
      if (!drew) ctx.globalCompositeOperation = "source-over";
      drew = true;
      ctx.globalAlpha = l;
      const lens = this.lampLenses[i];
      if (lens) {
        ctx.drawImage(lens.canvas, lens.x, lens.y, lens.w, lens.h);
        continue;
      }
      this.traceLamp(s, ctx);
      if (s.style === "stroke") {
        ctx.strokeStyle = s.lit;
        ctx.lineWidth = s.lineWidth;
        ctx.lineCap = "round";
        ctx.stroke();
      } else {
        ctx.fillStyle = s.lit;
        ctx.fill();
      }
    }
    if (!drew) return;

    // 2. The halos.
    const swell = reduced ? 0 : lamps.saucerSwell(alpha);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i];
      const l = levels[i] ?? 0;
      const slot = this.lampHaloSlot[i] ?? -1;
      const halo = this.lampHalos[slot];
      if (!s || l === 0 || !halo || s.haloRadius === 0) continue;
      const hr = s.haloRadius + ((s.haloSwellRadius ?? s.haloRadius) - s.haloRadius) * swell;
      ctx.globalAlpha = l;
      if (s.haloHalfSpan > 0) this.drawBarHalo(slot, s.cx, s.haloCy, s.haloHalfSpan, hr);
      else ctx.drawImage(halo.canvas, s.cx - hr, s.haloCy - hr, 2 * hr, 2 * hr);
    }
    ctx.globalCompositeOperation = "source-over";

    // 3. The hot-spots, and the hole over the glow of its ring. A closed ring has no hot-spot:
    // along the save's bar it read as a white streak (phase 9, UI-04).
    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i];
      const l = levels[i] ?? 0;
      if (!s || l === 0) continue;
      if (s.lamp === LAMP_SAUCER) this.drawHole(s.cx, s.cy);
      if (s.noHotSpot || (s.style === "stroke" && s.closed)) continue;
      ctx.globalAlpha = LAMP_HOTSPOT_ALPHA * l;
      if (s.style === "stroke") {
        const n = s.xs.length - 1;
        const ax = s.xs[0] ?? 0;
        const ay = s.ys[0] ?? 0;
        const dx = (s.xs[n] ?? ax) - ax;
        const dy = (s.ys[n] ?? ay) - ay;
        ctx.beginPath();
        ctx.moveTo(ax + LAMP_HOTSPOT_FROM * dx, ay + LAMP_HOTSPOT_FROM * dy);
        ctx.lineTo(ax + LAMP_HOTSPOT_TO * dx, ay + LAMP_HOTSPOT_TO * dy);
        ctx.strokeStyle = LAMP_HOTSPOT;
        ctx.lineWidth = LAMP_HOTSPOT_LINE_M;
        ctx.stroke();
      } else {
        const r = s.lensRadius;
        ctx.beginPath();
        ctx.arc(
          s.spotCx - LAMP_HOTSPOT_OFFSET * r,
          s.spotCy - LAMP_HOTSPOT_OFFSET * r,
          LAMP_HOTSPOT_DISC * r,
          0,
          TAU,
        );
        ctx.fillStyle = LAMP_HOTSPOT;
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  /**
   * The hole of the saucer once more, over the glow of its ring. A glow is brightest in the
   * middle, so it would fill the dark gap around a held ball (09-UI-SPEC, acceptance 6).
   */
  private drawHole(x: number, y: number): void {
    const ctx = this.ctx;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(x, y, SAUCER_HOLE_M, 0, TAU);
    ctx.fillStyle = SAUCER_HOLE;
    ctx.fill();
  }

  /**
   * The drop targets (09-14, D-21, D-22). Each one that is not all the way in the wall is its
   * outline in TARGET_BODY with a TARGET_FACE line on the front, every x drawn in towards the
   * wall by its pose, the width of the line too. Under reduced motion it is there or gone.
   * Over it, or over the slot it left, comes the hit flash: the line in FLASH_TARGET at the
   * flash level, at the place where the target stood. It is drawn source-over and not with
   * the other flashes, because under "lighter" orange on orange turns yellow (09-UI-SPEC).
   * Ends source-over at alpha 1.
   */
  private drawDropTargets(frame: RenderFrame, reduced: boolean): void {
    const ctx = this.ctx;
    const { targets, flash, alpha } = frame;
    const parts = reduced ? null : frame.movingParts;
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    for (let i = 0; i < this.dropTargets.length; i++) {
      const target = this.dropTargets[i];
      if (!target) continue;
      const id = target.el.id;
      if (targets) {
        const out = parts ? parts.targetOut(id, alpha) : targets.isTargetUp(id) ? 1 : 0;
        if (out > 0) this.drawTarget(target, out);
      }
      const level = flash ? flash.level(id, alpha, FLASH_TIMING.target) : 0;
      if (!(level > FLASH_EPS)) continue;
      ctx.globalAlpha = level < 1 ? level : 1;
      this.strokeFront(target, FLASH_TARGET);
      ctx.globalAlpha = 1;
    }
  }

  /** One drop target that stands out by the share `out` of its depth. */
  private drawTarget(target: DrawnTarget, out: number): void {
    const ctx = this.ctx;
    if (out < 1) {
      ctx.translate(target.wallX * (1 - out), 0);
      ctx.scale(out, 1);
    }
    traceElement(ctx, target.el);
    ctx.fillStyle = TARGET_BODY;
    ctx.fill();
    this.strokeFront(target, TARGET_FACE);
    if (out < 1) this.resetWorld();
  }

  /** The round-capped line on a drop target's front, in `color`. */
  private strokeFront(target: DrawnTarget, color: string): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(target.x, target.top);
    ctx.lineTo(target.x, target.bottom);
    ctx.strokeStyle = color;
    ctx.lineWidth = TARGET_FACE_M;
    ctx.stroke();
  }

  /**
   * The spinner's plate (09-08, D-22): a rounded plate as high as the rules' angle makes it,
   * with the coil lines while its front is up. No flash per turn: the motion is the mark.
   * A lit plate has a teal outline at the level of its bolt. Under reduced motion the plate
   * stays flat, and a steady brighter edge shows that it spins. On a lit plate that edge stands
   * just outside the teal one (UI-09, 10 D-32). Ends source-over at alpha 1.
   */
  private drawSpinner(frame: RenderFrame, spinner: SpinnerView, reduced: boolean): void {
    const at = this.plateAt;
    if (!at) return;
    const ctx = this.ctx;
    const turns = spinnerAngleAt(spinner, frame.alpha);
    const half = reduced ? PLATE_HALF_HEIGHT_M : plateHalfHeight(turns);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    this.tracePlate(at, half);
    ctx.fillStyle = SPINNER_PLATE;
    ctx.fill();
    if (reduced || plateShowsFront(turns)) {
      ctx.fillStyle = SPINNER_COIL;
      const first = at.x - ((COIL_LINES - 1) / 2) * COIL_PITCH_M - COIL_LINE_M / 2;
      for (let i = 0; i < COIL_LINES; i++) {
        ctx.fillRect(first + i * COIL_PITCH_M, at.y - half, COIL_LINE_M, 2 * half);
      }
    }
    const lit = frame.lamps?.level(LAMP_SPINNER, frame.alpha) ?? 0;
    const edge = reduced ? (frame.movingParts?.spinnerOutline(frame.alpha) ?? 0) : 0;
    if (!(lit > FLASH_EPS) && !(edge > FLASH_EPS)) return;
    if (edge > FLASH_EPS) {
      this.tracePlate(at, half, PLATE_TURNING_GROW_M * lit);
      ctx.lineWidth = PLATE_OUTLINE_M;
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = edge;
      ctx.strokeStyle = SPINNER_PLATE;
      ctx.stroke();
      ctx.globalCompositeOperation = "source-over";
    }
    if (lit > FLASH_EPS) {
      this.tracePlate(at, half);
      ctx.lineWidth = PLATE_OUTLINE_M;
      ctx.globalAlpha = lit;
      ctx.strokeStyle = INLANE_LIT;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Path of the spinner's plate, `half` high to either side of its axle, and `grow` larger all around. */
  private tracePlate(at: Vec2, half: number, grow = 0): void {
    const ctx = this.ctx;
    const r = (half < PLATE_CORNER_M ? half : PLATE_CORNER_M) + grow;
    const left = at.x - PLATE_HALF_WIDTH_M - grow;
    const right = at.x + PLATE_HALF_WIDTH_M + grow;
    const top = at.y - half - grow;
    const bottom = at.y + half + grow;
    ctx.beginPath();
    ctx.moveTo(left + r, top);
    ctx.arcTo(right, top, right, bottom, r);
    ctx.arcTo(right, bottom, left, bottom, r);
    ctx.arcTo(left, bottom, left, top, r);
    ctx.arcTo(left, top, right, top, r);
    ctx.closePath();
  }

  /**
   * The ball-save post flourish (D-10): at the lamp clock's post age, a bar with
   * round ends at the pose's scale, BG_BOTTOM at the pose alpha under SAVE_LIT at
   * POST_BODY_ALPHA of it, and a SAVE_LIT rim POST_RIM_M wide at the full pose alpha,
   * then, while the flash is above FLASH_EPS, the ring's SAVE_LIT halo under "lighter".
   * At scale 1 the bar covers exactly what the sensor covers. Drawn between the flash
   * pass and the bats; nothing without a flourish. Ends source-over at alpha 1.
   */
  private drawPost(lamps: LampReader, alpha: number): void {
    const bar = this.postBar;
    if (!bar) return;
    const age = lamps.postAge(alpha);
    if (!(age >= 0)) return;
    const pose = this.postPose;
    postPose(age, pose);
    if (!pose.visible || !(pose.alpha > 0)) return;
    const ctx = this.ctx;
    ctx.globalCompositeOperation = "source-over";
    const rimAlpha = pose.alpha < 1 ? pose.alpha : 1;
    const { x, y } = bar.center;
    const half = bar.halfSpan * pose.scale;
    const r = bar.radius * pose.scale;
    ctx.beginPath();
    ctx.arc(x - half, y, r, 0.5 * Math.PI, 1.5 * Math.PI);
    ctx.arc(x + half, y, r, -0.5 * Math.PI, 0.5 * Math.PI);
    ctx.closePath();
    // The lamp stays lit through a kick's grace (`getSaveLampPhase`). Without a dark
    // base its glow made the body as bright as the bats: luminance 0.39 to their 0.44.
    ctx.globalAlpha = rimAlpha;
    ctx.fillStyle = BG_BOTTOM;
    ctx.fill();
    ctx.globalAlpha = POST_BODY_ALPHA * rimAlpha;
    ctx.fillStyle = SAVE_LIT;
    ctx.fill();
    ctx.globalAlpha = rimAlpha;
    ctx.strokeStyle = SAVE_LIT;
    ctx.lineWidth = POST_RIM_M;
    ctx.stroke();
    if (pose.flash > FLASH_EPS) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = pose.flash < 1 ? pose.flash : 1;
      this.drawBarHalo(this.postHaloSlot, x, y, bar.halfSpan, this.postHaloR);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  /**
   * Stamp lamp halo `slot` along a bar: the sprite's left half at the left end, its
   * right half at the right end, and its middle column stretched between them, so the
   * glow keeps the same width all the way round. The caller sets "lighter", under which
   * the three parts join without a seam.
   */
  private drawBarHalo(slot: number, cx: number, cy: number, halfSpan: number, r: number): void {
    const halo = this.lampHalos[slot];
    const n = this.lampHaloSides[slot] ?? 0;
    if (!halo || !(n > 0)) return;
    const ctx = this.ctx;
    const mid = n / 2;
    const top = cy - r;
    ctx.drawImage(halo.canvas, 0, 0, mid, n, cx - halfSpan - r, top, r, 2 * r);
    ctx.drawImage(halo.canvas, mid - 0.5, 0, 1, n, cx - halfSpan, top, 2 * halfSpan, 2 * r);
    ctx.drawImage(halo.canvas, mid, 0, mid, n, cx + halfSpan, top, r, 2 * r);
  }

  /** Path of a lamp lens from its precomputed vertices. */
  private traceLamp(s: LampShape, ctx: CanvasRenderingContext2D): void {
    const { xs, ys, pieceStarts } = s;
    let piece = 1;
    ctx.beginPath();
    ctx.moveTo(xs[0] ?? 0, ys[0] ?? 0);
    for (let k = 1; k < xs.length; k++) {
      if (k === pieceStarts?.[piece]) {
        if (s.closed) ctx.closePath();
        ctx.moveTo(xs[k] ?? 0, ys[k] ?? 0);
        piece++;
      } else ctx.lineTo(xs[k] ?? 0, ys[k] ?? 0);
    }
    if (s.closed) ctx.closePath();
  }

  /**
   * The flash pass: element-local marks for every element whose level is above
   * FLASH_EPS, under "lighter" with the level as globalAlpha. Composite and
   * alpha are switched only when something is drawn, and reset after the pass.
   */
  private drawFlashes(flash: FlashReader, alpha: number, angles: readonly number[]): void {
    const ctx = this.ctx;
    const view = this.view;
    if (!view) return;
    this.flashLit = false;

    const halo = this.bumperHalo;
    const circles = this.flashCircles;
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      if (!c || !halo) continue;
      if (!this.flashOn(flash.level(c.id, alpha, FLASH_TIMING[c.kind]))) continue;
      const hr = HALO_SCALE * c.r;
      ctx.drawImage(halo.canvas, c.cx - hr, c.cy - hr, 2 * hr, 2 * hr);
    }

    const faces = this.flashFaces;
    for (let i = 0; i < faces.length; i++) {
      const f = faces[i];
      if (!f) continue;
      if (!this.flashOn(flash.level(f.id, alpha, FLASH_TIMING[f.kind]))) continue;
      ctx.beginPath();
      ctx.moveTo(f.ax, f.ay);
      ctx.lineTo(f.bx, f.by);
      ctx.strokeStyle = FLASH_SLING;
      ctx.lineWidth = RUBBER_LINE_M;
      ctx.stroke();
    }

    const sensorHalo = this.sensorHalo;
    const sensors = this.flashSensors;
    for (let i = 0; i < sensors.length; i++) {
      const s = sensors[i];
      if (!s) continue;
      if (!this.flashOn(flash.level(s.el.id, alpha, FLASH_TIMING[s.el.kind]))) continue;
      if (sensorHalo) {
        const hr = SENSOR_HALO_M;
        ctx.drawImage(sensorHalo.canvas, s.mx - hr, s.my - hr, 2 * hr, 2 * hr);
      }
      traceElement(ctx, s.el);
      ctx.strokeStyle = FLASH_SENSOR;
      ctx.lineWidth = RUBBER_LINE_M;
      ctx.stroke();
    }

    const paths = this.flashPaths;
    for (let i = 0; i < paths.length; i++) {
      const p = paths[i];
      if (!p) continue;
      if (!this.flashOn(flash.level(p.el.id, alpha, FLASH_TIMING[p.el.kind]))) continue;
      const baked = this.pathFlashes[i];
      if (baked) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(baked.canvas, this.shakeOut.x, this.shakeOut.y);
        this.resetWorld();
        continue;
      }
      traceElement(ctx, p.el);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.lineWidth;
      ctx.stroke();
    }

    // A flipper flash: one stadium contour a rim wider than the bat, at the
    // bat's interpolated angle; the opaque bat drawn next covers its core.
    const flippers = this.flippers;
    for (let i = 0; i < flippers.length; i++) {
      const f = flippers[i];
      if (!f) continue;
      if (!this.flashOn(flash.level(f.id, alpha, FLASH_TIMING.flipper))) continue;
      const a = angles[i];
      const angle = a === undefined ? f.angle : a;
      const tr = f.tipRadius;
      const tipC = f.length - tr;
      const rr = tr + FLIPPER_FLASH_RIM_M;
      ctx.translate(f.pivotX, f.pivotY);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(tr, -rr);
      ctx.lineTo(tipC, -rr);
      ctx.arc(tipC, 0, rr, -HALF_PI, HALF_PI);
      ctx.lineTo(tr, rr);
      ctx.arc(tr, 0, rr, HALF_PI, 3 * HALF_PI);
      ctx.closePath();
      ctx.fillStyle = FLASH_FLIPPER;
      ctx.fill();
      this.resetWorld();
    }

    if (this.flashLit) {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      this.flashLit = false;
    }
  }

  /**
   * Prepare to draw one flash at `level`: false (draw nothing) at or below
   * FLASH_EPS; else switch to "lighter" once per pass and set globalAlpha.
   */
  private flashOn(level: number): boolean {
    if (!(level > FLASH_EPS)) return false;
    const ctx = this.ctx;
    if (!this.flashLit) {
      ctx.globalCompositeOperation = "lighter";
      this.flashLit = true;
    }
    ctx.globalAlpha = level < 1 ? level : 1;
    return true;
  }

  /**
   * Each bat as the stadium of its collider (drawn equals hit, 03-REVIEW WR-03):
   * a core between the hinge and tip circle centres, half-thickness tipRadius,
   * spanning local x in [0, length], rotated to its interpolated angle.
   */
  private drawFlippers(angles: readonly number[]): void {
    const ctx = this.ctx;
    const view = this.view;
    if (!view) return;
    const flippers = this.flippers;
    for (let i = 0; i < flippers.length; i++) {
      const f = flippers[i];
      const grad = this.flipperGradients[i];
      if (!f || !grad) continue;
      const a = angles[i];
      const angle = a === undefined ? f.angle : a;
      const tr = f.tipRadius;
      const tipC = f.length - tr;
      ctx.translate(f.pivotX, f.pivotY);
      ctx.rotate(angle);
      ctx.fillStyle = grad;
      ctx.fillRect(tr, -tr, tipC - tr, tr * 2);
      ctx.beginPath();
      ctx.arc(tipC, 0, tr, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tr, 0, tr, 0, TAU);
      ctx.fill();
      this.resetWorld();
    }
  }

  /** The charge meter beside the chute. It shows the player's charge alone. */
  private drawMeter(charge: number): void {
    const ctx = this.ctx;
    const c = Math.min(Math.max(Number.isFinite(charge) ? charge : 0, 0), 1);
    const z = PLUNGER_ZONE;

    const x = z.maxX + METER_GAP_M;
    const w = METER_WIDTH_M;
    const top = z.minY;
    const h = z.maxY - z.minY;
    if (c > 0) {
      ctx.fillStyle = c >= 1 ? METER_FULL : METER_FILL;
      ctx.fillRect(x, top + h * (1 - c), w, h * c);
    }
    ctx.globalAlpha = METER_TICK_ALPHA;
    ctx.strokeStyle = METER_FRAME;
    ctx.lineWidth = SENSOR_LINE_M * 0.5;
    ctx.beginPath();
    for (let q = 1; q < 4; q++) {
      const ty = top + (h * q) / 4;
      ctx.moveTo(x, ty);
      ctx.lineTo(x + w, ty);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = SENSOR_LINE_M;
    ctx.strokeRect(x, top, w, h);
  }

  /**
   * The plunger's tip and rod under the resting ball. Beyond its place it stops at the lowest of
   * `balls` in the chute: it never gets ahead of the one it launched, nor into one that still
   * lies there.
   */
  private drawPlunger(pull: number, balls: readonly BallState[]): void {
    const ctx = this.ctx;
    const z = PLUNGER_ZONE;
    const rest = PLUNGER_REST.y + BALL_RADIUS_M;
    const p = Math.min(Math.max(Number.isFinite(pull) ? pull : 0, -1), 1);
    let tipY = rest + p * PULLBACK_M;
    if (p < 0) {
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        if (b && b.x > z.minX) tipY = Math.max(tipY, Math.min(b.y + b.radius, rest));
      }
    }
    const tipX0 = z.minX + PLUNGER_TIP_INSET_M;
    const tipX1 = z.maxX - PLUNGER_TIP_INSET_M;
    ctx.fillStyle = PLUNGER;
    ctx.fillRect(tipX0, tipY, tipX1 - tipX0, PLUNGER_TIP_THICK_M);
    ctx.strokeStyle = PLUNGER;
    ctx.lineWidth = PLUNGER_ROD_M;
    ctx.beginPath();
    ctx.moveTo(PLUNGER_REST.x, tipY + PLUNGER_TIP_THICK_M);
    ctx.lineTo(PLUNGER_REST.x, z.maxY + PULLBACK_MARGIN_Y_M);
    ctx.stroke();
  }

  /**
   * One baked soft shadow per ball, source-over at full alpha, down-right of
   * its drawn center (D-20). Its size and offset are fixed shares of
   * BALL_RADIUS_M. Drawn after the bats and plunger and before the balls. None for ball `held`,
   * which lies in the saucer and not on the playfield.
   */
  private drawBallShadows(balls: readonly BallState[], held: BallId): void {
    const shadow = this.ballShadow;
    if (!shadow || balls.length === 0) return;
    const ctx = this.ctx;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    const d = 2 * SHADOW_RADIUS_M;
    const dx = SHADOW_OFFSET_X_M - SHADOW_RADIUS_M;
    const dy = SHADOW_OFFSET_Y_M - SHADOW_RADIUS_M;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b || b.id === held) continue;
      ctx.drawImage(shadow.canvas, b.x + dx, b.y + dy, d, d);
    }
  }

  /**
   * The particle pass (D-19): under "lighter", rings then bumper, sling, save,
   * target, saucer and jackpot sparks, the white cores of the jackpots' rings, then the reward
   * glints and motes, each kind's color assigned once. Index loops over the pool's typed arrays; no allocation, gradient,
   * blur or text. Ends source-over at alpha 1.
   */
  private drawParticles(particles: ParticlePool, alpha: number): void {
    const ctx = this.ctx;
    const a = alpha > 0 ? (alpha < 1 ? alpha : 1) : 0;
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = BALL_EDGE;
    this.drawRings(particles, a, RING_BALL);
    ctx.strokeStyle = FLASH_BUMPER;
    this.drawRings(particles, a, RING);
    this.drawSparks(particles, a, SPARK_BUMPER);
    ctx.strokeStyle = SLING_RUBBER;
    this.drawSparks(particles, a, SPARK_SLING);
    ctx.strokeStyle = SAVE_LIT;
    this.drawSparks(particles, a, SPARK_SAVE);
    ctx.strokeStyle = TARGET_FACE;
    this.drawSparks(particles, a, SPARK_TARGET);
    ctx.strokeStyle = SAUCER_WAVE;
    this.drawRings(particles, a, RING_SAUCER);
    ctx.strokeStyle = SAUCER_LIT;
    this.drawSparks(particles, a, SPARK_SAUCER);
    ctx.strokeStyle = DAWN_LIT;
    this.drawJackpotRings(particles, a, 1);
    this.drawSparks(particles, a, SPARK_JACKPOT);
    ctx.strokeStyle = LAMP_HOTSPOT;
    this.drawJackpotRings(particles, a, JACKPOT_RING_CORE);
    this.drawGlints(particles, a, GLINT_ROLLOVER, this.starRollover);
    this.drawGlints(particles, a, GLINT_INLANE, this.starInlane);
    this.drawGlints(particles, a, GLINT_SKILL, this.starSkill);
    this.drawGlints(particles, a, GLINT_ORBIT, this.starOrbit);
    this.drawGlints(particles, a, GLINT_TARGET, this.starTarget);
    this.drawMotes(particles, a, MOTE_ROLLOVER, FLASH_SENSOR);
    this.drawMotes(particles, a, MOTE_INLANE, INLANE_LIT);
    this.drawMotes(particles, a, MOTE_SKILL, SKILL_LIT);
    this.drawMotes(particles, a, MOTE_ORBIT, ORBIT_LIT);
    this.drawMotes(particles, a, MOTE_TARGET, TARGET_FACE);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  /**
   * Every live glint of `kind`: its baked star centered on it, side
   * STAR_GLINT_M * (0.6 + 0.4 * age/life), at (1 - age/life)^2.
   */
  private drawGlints(p: ParticlePool, a: number, kind: number, star: Layer | null): void {
    if (!star) return;
    const ctx = this.ctx;
    const n = p.capacity;
    for (let i = 0; i < n; i++) {
      if (p.kind[i] !== kind) continue;
      const life = p.life[i] ?? 0;
      const age = p.age[i] ?? 0;
      if (!(age < life)) continue;
      const t = age / life;
      const f = 1 - t;
      const x0 = p.px[i] ?? 0;
      const y0 = p.py[i] ?? 0;
      const x = x0 + ((p.x[i] ?? 0) - x0) * a;
      const y = y0 + ((p.y[i] ?? 0) - y0) * a;
      const side = STAR_GLINT_M * (GLINT_SCALE_START + (1 - GLINT_SCALE_START) * t);
      ctx.globalAlpha = f * f;
      ctx.drawImage(star.canvas, x - side / 2, y - side / 2, side, side);
    }
  }

  /** Every live mote of `kind`: one disc of radius MOTE_RADIUS_M in `color`, fading. */
  private drawMotes(p: ParticlePool, a: number, kind: number, color: string): void {
    const ctx = this.ctx;
    const n = p.capacity;
    let colored = false;
    for (let i = 0; i < n; i++) {
      if (p.kind[i] !== kind) continue;
      const life = p.life[i] ?? 0;
      const age = p.age[i] ?? 0;
      if (!(age < life)) continue;
      if (!colored) {
        ctx.fillStyle = color;
        colored = true;
      }
      const f = 1 - age / life;
      const x0 = p.px[i] ?? 0;
      const y0 = p.py[i] ?? 0;
      const x = x0 + ((p.x[i] ?? 0) - x0) * a;
      const y = y0 + ((p.y[i] ?? 0) - y0) * a;
      ctx.globalAlpha = f * f;
      ctx.beginPath();
      ctx.arc(x, y, MOTE_RADIUS_M, 0, TAU);
      ctx.fill();
    }
  }

  /** Every live ring of a jackpot, `share` of its width: 1 for the ring, less for its core. */
  private drawJackpotRings(p: ParticlePool, a: number, share: number): void {
    const from = share * JACKPOT_RING_WIDTH_START_M;
    const to = share * JACKPOT_RING_WIDTH_END_M;
    this.drawRings(p, a, RING_JACKPOT, from, to, true);
  }

  /**
   * Every live ring of `kind`: an arc growing 1.0R to 2.0R, thinning from `widthStart` to
   * `widthEnd` (m) and fading, with the square of what is left of its life unless `linear`.
   */
  private drawRings(
    p: ParticlePool,
    a: number,
    kind: number,
    widthStart = RING_WIDTH_START_M,
    widthEnd = RING_WIDTH_END_M,
    linear = false,
  ): void {
    const ctx = this.ctx;
    const n = p.capacity;
    for (let i = 0; i < n; i++) {
      if (p.kind[i] !== kind) continue;
      const life = p.life[i] ?? 0;
      const age = p.age[i] ?? 0;
      if (!(age < life)) continue;
      const t = age / life;
      const f = 1 - t;
      const x0 = p.px[i] ?? 0;
      const y0 = p.py[i] ?? 0;
      const x = x0 + ((p.x[i] ?? 0) - x0) * a;
      const y = y0 + ((p.y[i] ?? 0) - y0) * a;
      ctx.globalAlpha = linear ? RING_ALPHA * f : RING_ALPHA * f * f;
      ctx.lineWidth = widthStart + (widthEnd - widthStart) * t;
      ctx.beginPath();
      ctx.arc(x, y, (p.size[i] ?? 0) * (1 + t), 0, TAU);
      ctx.stroke();
    }
  }

  /** Every live spark of `kind`: a streak back along its velocity, fading. */
  private drawSparks(p: ParticlePool, a: number, kind: number): void {
    const ctx = this.ctx;
    const n = p.capacity;
    ctx.lineWidth = PARTICLE_STREAK_WIDTH_M;
    for (let i = 0; i < n; i++) {
      if (p.kind[i] !== kind) continue;
      const life = p.life[i] ?? 0;
      const age = p.age[i] ?? 0;
      if (!(age < life)) continue;
      const vx = p.vx[i] ?? 0;
      const vy = p.vy[i] ?? 0;
      const speed = Math.hypot(vx, vy);
      if (!(speed > 0)) continue;
      const f = 1 - age / life;
      const x0 = p.px[i] ?? 0;
      const y0 = p.py[i] ?? 0;
      const x = x0 + ((p.x[i] ?? 0) - x0) * a;
      const y = y0 + ((p.y[i] ?? 0) - y0) * a;
      const len = Math.max(PARTICLE_STREAK_MIN_M, speed * PARTICLE_STREAK_S) / speed;
      ctx.globalAlpha = f * f;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - vx * len, y - vy * len);
      ctx.stroke();
    }
  }

  /**
   * Each ball at its drawn position: the cached gradient body, the bright rim
   * inside its radius, the dark line outside it and a fixed glint. Ball `held` is drawn at the
   * center of the saucer: the snapshots are taken before the rules catch it, so for one step
   * it would be up to 0.13 m past the cup (09-RESEARCH, Pitfall 6).
   */
  private drawBalls(frame: RenderFrame, held: BallId): void {
    const { balls, movingParts, alpha } = frame;
    const ctx = this.ctx;
    const grad = this.ballGradient;
    if (!grad) return;
    const r = BALL_RADIUS_M;
    const rim = this.ballRimM;
    const outline = this.ballOutlineM;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b) continue;
      const at = b.id === held && this.cupAt ? this.cupAt : b;
      ctx.translate(at.x, at.y);
      const k = (b.radius / r) * (movingParts?.ballScale(b.id, alpha) ?? 1);
      if (k !== 1 && Number.isFinite(k) && k > 0) ctx.scale(k, k);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = BALL_RIM;
      ctx.lineWidth = rim;
      ctx.beginPath();
      ctx.arc(0, 0, r - rim / 2, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = BALL_OUTLINE;
      ctx.lineWidth = outline;
      ctx.beginPath();
      ctx.arc(0, 0, r + outline / 2, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = BALL_GLINT;
      ctx.beginPath();
      ctx.arc(-r * GLINT_OFFSET, -r * GLINT_OFFSET, r * GLINT_RADIUS, 0, TAU);
      ctx.fill();
      this.resetWorld();
    }
  }
}
