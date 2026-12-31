/**
 * Insert lamps (PLSH-04, D-21, D-22): the lamp levels on the fixed-step clock
 * and the one lamp shape table.
 *
 * `LampTracker` reads the rules' boolean light state (`LampLights`, the
 * `ReactiveElements.isLit` shape) and the session's read-only skill-shot
 * getters (`LampRules`) and extends them into a per-lamp level in [0, 1]. Each
 * `update()` (one per fixed step, in `onPostStep` after `observer.observe()`
 * and before `flash.tick()`) computes every lamp's target and moves its level
 * toward it by 1 / LAMP_FADE_IN_STEPS up or 1 / LAMP_FADE_OUT_STEPS down, an
 * incandescent fade. The renderer reads `level(lamp, alpha)` between the last
 * two steps, so the lamps freeze with the sim on a hidden tab and replay
 * identically. Presentation never writes the rules.
 *
 * Targets:
 * - Rollovers 400/401/402: `isLit(id)` (bank progress), steady.
 * - Skill chevrons (only while playing): the lane under `getSkillLitLane()`
 *   steady while rotating; blinking while frozen, LAMP_BLINK_PERIOD_STEPS long
 *   (on for the first half, off for the second) counted from the freeze, so
 *   every on/off cycle is exactly one period (2 Hz, WCAG 2.3.1); after a
 *   `getSkillShotCount()` increment the `getLastSkillLane()` chevron is steady
 *   for LAMP_AWARD_HOLD_STEPS whatever the phase. Off, tilted and game over:
 *   unlit.
 * - Inlane arrows 500/501 (playing and tilted): `isInlaneScored(id)`, steady
 *   once that inlane scored on this ball; the session clears it on every serve.
 * - Attract (game over): rule light state is ignored and a chase runs one lap around
 *   the table (09-10): 500, left orbit, 400, 401, 402, spinner, right orbit, 501, saucer, and
 *   again, one lamp lit per LAMP_CHASE_DWELL_STEPS, counted from the step game over
 *   began. The chevrons and the save ring stay unlit.
 * - Tilted: the session disarms the skill shot, so the chevrons go out; the
 *   rollover and arrow lamps keep their rule state.
 * - Ball-save ring (06-10, D-10): `getSaveLampPhase()` "steady" lit, "blink"
 *   on the same LAMP_BLINK_PERIOD_STEPS blink counted from the blink edge, "off"
 *   unlit (the session reads "off" when spent, timed out, tilted or not
 *   playing); unlit in attract whatever it reads.
 * - Spinner bolt (09-08, COMBO-01): `getSpinnerLampPhase()` in the same words, read once
 *   per step. The rule itself puts it out with a lost ball and a tilt, so the lamp says
 *   what a turn pays. Without the targets, and in attract, it is unlit.
 * - Orbit arrows 740/741 (09-10, ORB-01): both steady while `isOrbitLit()`, the test the
 *   rule itself makes. After a `getOrbitCount()` increment the `getLastOrbitId()` arrow
 *   stays on for LAMP_AWARD_HOLD_STEPS, then follows the rule again. A lost ball, a tilt or
 *   a ball back on the plunger or in the saucer ends that hold at once. In Double Dawn only a
 *   tilt and the end of the turn do, because the ball there may be the other one.
 * - Saucer ring 750 (09-19, SCOOP-01, D-23): steady while playing, because a catch always pays
 *   then. While a ball lies in the cup, tilted or not (D-19), it goes to LAMP_HELD_LEVEL at the
 *   normal fade speed. Over the last SAUCER_WARN_STEPS it climbs in one straight line to 1 on
 *   the step of the eject, without a blink (D-16). `saucerSwell(alpha)` is how far that climb
 *   has come: the renderer widens the glow with it.
 * - Goal lamps (10-06, D-15, D-16): white diamonds at what a player should shoot. While playing
 *   the saucer's blinks when a mission can be started, otherwise those of the running mission,
 *   on the 2 Hz blink above, counted from the step on which the goal began. Trace the Cable has
 *   two, which blink together. On the plunger and at a launch the saucer's one blinks beside
 *   the skill chevron. In any other state, and without the mission rules, all of them are dark.
 *   A dark goal lamp cannot be seen at all: it is the one kind without a lens in the static
 *   layer, because six dark diamonds crowded the table (10-09, play session 1).
 * - Sweep (10-06, D-22, D-23): from the step of a completion on, one lap of light goes over all
 *   lamps (LAMP_SWEEP_ORDER). It only adds light: a lamp shows the brighter of the lap and its
 *   own state. It goes on into the tally and the next ball. A new mission, a tilt and game over
 *   end it on their step. The saucer's goal waits for its turn, the last one, and from there on
 *   blinks as soon as the state is playing.
 *   With reduced motion, `update(true)`, there is no lap: the goals of the finished mission are
 *   steady for the same LAMP_SWEEP_STEPS, and the saucer's goal waits until they are over.
 * - Lock, jackpot and last chance (11-14, 11-UI-SPEC "What shows at the saucer"). What a catch
 *   would do now is asked of `getSaucerUse()`, so the saucer invites to one thing at a time: the
 *   goal lamp blinks only when it says "mission", and after a jackpot not before the rays are out.
 *   Suns: both blink with a lit lock and are steady while a ball is locked. With one of the two
 *   things done that light the lock, the left one is on and the right one a shadow of it. In a
 *   tilt and in the tally none blinks: a lit lock shows two steady suns there.
 *   Rays: steady in Double Dawn with a lit jackpot and for LAMP_AWARD_HOLD_STEPS after a paid
 *   one, blinking in the last chance. With an unlit jackpot both orbit arrows blink instead, in
 *   step with the goal of a running mission, from its next lit half on. The save ring follows the
 *   save of the multiball while one is on.
 *   Neither lap has suns or rays, and dark they cannot be seen, like a goal.
 * - First Light (12-09, 12-UI-SPEC "Lamp Contract"), the four stars and two looks for "lit": what the
 *   next catch does blinks at full light, and what is lit but has to wait glows steadily at
 *   LAMP_WAIT_LEVEL. So the star at the saucer blinks while a catch starts First Light and glows while
 *   a multiball or a last chance goes first, in a tilt and in the tally. A lit lock waits the same way
 *   for as long as a catch while playing does not lock: beside a lit First Light, through one, and in
 *   the Double Dawn after it. A star and the diamond at its place are never wanted on one step.
 *   From the catch to the end two kinds of lamps are told apart. Bolt, save ring, ring of the cup and
 *   suns follow the truth, because a player acts on what they say. Rollovers, chevrons, inlane and
 *   orbit arrows are on while it runs, whatever the rules say: what they tell waits, and sends nobody
 *   to a wrong shot. The goals would, so all of them stay dark, and the lap of light ends with the
 *   catch. Rays and stars stand at the shots that pay a jackpot, which is all of them all the time.
 *   The start lights 14 lamps one after the other (FIRST_LIGHT_ORDER), each stays on, and the rays come
 *   last. The end puts out stars and rays at once, also within the steps that a paid jackpot holds its
 *   rays, and the others in turn (FIRST_LIGHT_OUT). Whatever ends the turn puts out the rest at once.
 *   With reduced motion all of them come on together, and go out together.
 * - Sunrise (11-14, 11-UI-SPEC "The sunrise"): from the first step of Double Dawn light climbs the
 *   left side of the table and then the right one (SUNRISE_ORDER). Like the lap it only adds light,
 *   and it runs beside one. The multiball's own clock drives it, so a tilt ends it on its step.
 *   With reduced motion nothing climbs: both suns are steady for LAMP_DAWN_STEPS.
 *   The arrows are in the climb, in the lap and in the blink of an unlit jackpot. So that these
 *   three never turn one on more than three times in a second, the lap goes without them from the
 *   start of Double Dawn on for ARROW_REST_STEPS.
 * - The limit of three (12 D-26, WCAG 2.3.1): no lamp comes on more than three times in a second,
 *   whatever comes together. The rules above keep the arrows to it by themselves in most games. What
 *   is left, a bat touch on top of them or the bolt's blink beside a lap, is caught by `limited()`,
 *   for every lamp and in one place: a light that would be the fourth waits until the second is over.
 *
 * Post flourish (06-10, D-07): a `getSaveCount()` increment whose
 * `getLastSaveKind()` is "kickback" starts the flourish clock on the update
 * that sees it, so the first frame after the kick step reads age `alpha`, like
 * a flash. `postAge(alpha)` is -1 when no flourish is showing (before any
 * kickback, and from rise + hold + sink steps on); the pure `postPose(age,
 * out)` turns an age into the drawn scale, alpha and flash level. A backstop
 * save shows no post.
 *
 * `buildLampShapes(elements)` is the shape table the renderer's lamp pass (and
 * the bake of the unlit lenses) iterate: vertex lists in preallocated Float64Arrays, built
 * once. A later lamp is one more row here, with no renderer edit.
 *
 * Allocation-free after construction; DOM-free and engine-free.
 */

import type { SaveLampPhase } from "../game/ball-save";
import type { FirstLightView } from "../game/first-light";
import type { GameSession, GameState } from "../game/game-session";
import {
  MISSIONS,
  NO_MISSION,
  type MissionKind,
  type Missions,
  type SaucerUse,
} from "../game/missions";
import type { Multiball } from "../game/multiball";
import type { TableTargets } from "../game/table-targets";
import { SAUCER_WARN_STEPS, SKILL_SHOT_LANES } from "../game/tuning";
import { BALL_RADIUS_M } from "../physics/constants";
import type { Vec2 } from "../physics/types";
import { pathMidpoint, type ResolvedElement } from "../table/resolve";
import { FLASH_TIMING, flashLevel } from "./flash";
import {
  DAWN_LIT,
  FIRST_LIT,
  GOAL_LIT,
  INLANE_LIT,
  INLANE_UNLIT,
  LAMP_HOTSPOT,
  ORBIT_LIT,
  ORBIT_UNLIT,
  ROLLOVER_LIT,
  ROLLOVER_UNLIT,
  RUBBER_LINE_M,
  SAUCER_LIT,
  SAUCER_UNLIT,
  SAVE_LIT,
  SAVE_UNLIT,
  SKILL_LIT,
  SKILL_UNLIT,
} from "./palette";
import { SENSOR_HALO_M } from "./sprites";

/** The rules' boolean light state (`ReactiveElements`). */
export interface LampLights {
  isLit(elementId: number): boolean;
}

/** The read-only session getters the lamps show. */
export type LampRules = Pick<
  GameSession,
  | "getState"
  | "getSkillPhase"
  | "getSkillLitLane"
  | "getSkillShotCount"
  | "getLastSkillLane"
  | "isInlaneScored"
  | "getSaveLampPhase"
  | "getSaveCount"
  | "getLastSaveKind"
  | "isBallOnPlunger"
>;

/** What the lamps read from the rules of the new targets (09-08, 09-10, 09-19). */
export type LampTargets = Pick<
  TableTargets,
  | "getSpinnerLampPhase"
  | "isOrbitLit"
  | "getOrbitCount"
  | "getLastOrbitId"
  | "isHolding"
  | "getHoldLeft"
>;

/** What the lamps read from the missions (10-06). */
export type LampMissions = Pick<
  Missions,
  | "getRank"
  | "getMission"
  | "getStartCount"
  | "getCompletionCount"
  | "getCompletionAge"
  | "getLastCompleted"
>;

/** What the lamps read from First Light (12-09). */
export type LampFirstLight = Pick<
  FirstLightView,
  "isLit" | "isOn" | "isRunning" | "getStartAge" | "getEndAge"
>;

/** What the lamps read from the lock, Double Dawn (11-14) and First Light. */
export type LampMultiball = Pick<
  Multiball,
  | "getPhase"
  | "isActive"
  | "getSaucerUse"
  | "isLockLit"
  | "getLockProgress"
  | "getJackpotAge"
  | "getStartAge"
  | "getSaveLampPhase"
> & { readonly firstLight: LampFirstLight };

/** Lamp indices into the level arrays. */
export const LAMP_ROLLOVER_400 = 0;
export const LAMP_ROLLOVER_401 = 1;
export const LAMP_ROLLOVER_402 = 2;
export const LAMP_SKILL_400 = 3;
export const LAMP_SKILL_401 = 4;
export const LAMP_SKILL_402 = 5;
export const LAMP_INLANE_500 = 6;
export const LAMP_INLANE_501 = 7;
export const LAMP_SAVE = 8;
export const LAMP_SPINNER = 9;
export const LAMP_ORBIT_740 = 10;
export const LAMP_ORBIT_741 = 11;
export const LAMP_SAUCER = 12;
/** The goal lamps: what to shoot for a mission, or to start one (10 D-15). */
export const LAMP_GOAL_BUMPERS = 13;
export const LAMP_GOAL_SPINNER = 14;
export const LAMP_GOAL_BANK = 15;
export const LAMP_GOAL_ORBIT_740 = 16;
export const LAMP_GOAL_ORBIT_741 = 17;
export const LAMP_GOAL_SAUCER = 18;
/** The lock's two suns, and the rays of the jackpot (phase 11). */
export const LAMP_LOCK_LEFT = 19;
export const LAMP_LOCK_RIGHT = 20;
export const LAMP_JACKPOT = 21;
/** The stars of First Light: at the main shots, and at the saucer, which starts it (phase 12). */
export const LAMP_FIRST_ORBIT_740 = 22;
export const LAMP_FIRST_ORBIT_741 = 23;
export const LAMP_FIRST_BANK = 24;
export const LAMP_FIRST_SAUCER = 25;
/** Number of lamps. */
export const LAMP_COUNT = 26;

/** Fixed steps from unlit to fully lit. */
export const LAMP_FADE_IN_STEPS = 4;
/** Fixed steps from fully lit to unlit (the incandescent tail). */
export const LAMP_FADE_OUT_STEPS = 15;
/** One blink cycle: on for the first half, off for the second (2 Hz at 120 Hz). */
export const LAMP_BLINK_PERIOD_STEPS = 60;
/** Steps an award holds its lamp steady: a skill shot its chevron, an orbit its arrow, a jackpot its rays. */
export const LAMP_AWARD_HOLD_STEPS = 60;
/** Steps each attract-chase lamp stays the lit one (0.15 s at 120 Hz). */
export const LAMP_CHASE_DWELL_STEPS = 18;
/** Steps from one lamp of the lap after a completed mission to the next. */
export const LAMP_SWEEP_STEP_STEPS = 6;
/** Steps each lamp of that lap is on before it fades. */
export const LAMP_SWEEP_ON_STEPS = 12;
/** Steps until the last lamp of the lap starts to fade (1.0 s at 120 Hz). */
export const LAMP_SWEEP_STEPS = 120;
/** Steps each lamp of the sunrise at the start of Double Dawn is on before it fades. */
export const LAMP_SUNRISE_ON_STEPS = 18;
/** Steps the two suns stay on in its place with reduced motion (1.0 s at 120 Hz). */
export const LAMP_DAWN_STEPS = 120;
/** Level of the saucer's ring while a ball lies in the cup, before the warning. */
export const LAMP_HELD_LEVEL = 0.3;
/** Level of the right sun while one of two is done for the lock: a shadow of the one that is up. */
export const LAMP_LOCK_SHADOW_LEVEL = 0.25;
/** Level of what is lit at the saucer but has to wait, because the next catch does something else. */
export const LAMP_WAIT_LEVEL = 0.4;

/** Skill chevron: an upward chevron this wide and tall, with this arm thickness (m). */
const CHEVRON_W_M = 0.2;
const CHEVRON_H_M = 0.12;
const CHEVRON_ARM_M = 0.05;
/**
 * Chevron center offset (m): this far down-table of its skill lane's rollover
 * midpoint (0.95 + 0.37 = 1.32 on the current table). Derived from the
 * element, so a moved lane carries its chevron (06-REVIEW WR-03).
 */
const CHEVRON_DROP_M = 0.37;
/** Chevron halo radius (m). */
const CHEVRON_HALO_M = 0.16;

/** Inlane arrow: a head this wide and tall over a stem this wide and tall (m). */
const ARROW_HEAD_W_M = 0.16;
const ARROW_HEAD_H_M = 0.12;
const ARROW_STEM_W_M = 0.05;
const ARROW_STEM_H_M = 0.08;
/**
 * Inlane arrow center offset (m): this far up-table of its inlane sensor's
 * midpoint (4.6 - 0.23 = 4.37 on the current table), on the same x.
 */
const ARROW_RISE_M = 0.23;
/** Arrow halo radius (m). */
const ARROW_HALO_M = 0.14;

/** Ball-save ring: inner edge this far outside the post's sensor, this wide (m). */
const SAVE_RING_GAP_M = 0.02;
const SAVE_RING_WIDTH_M = 0.035;
/**
 * The ring's halo ends this far outside the post's sensor (m): 0.015 below the tips of
 * the resting bats, so a dark gap stays between them (phase 9, UI-03). The flash of the
 * kick has the same size.
 */
const SAVE_RING_HALO_M = 0.08;
/** Points on the ring's closed polyline: a multiple of 4, one set per quarter. */
const SAVE_RING_POINTS = 48;

/**
 * The lines of the right orbit lane run on over the open top of the chute, so the middle of
 * the lane is this far left of theirs (m). The bolt and the right orbit arrow stand there.
 */
const RIGHT_LANE_LEFT_M = 0.025;

/**
 * Spinner bolt (09-UI-SPEC, "3. Spinner"): its center is this far below the spinner's line
 * (m), which puts it between the plate and the right orbit arrow. Its points are around
 * that center (m).
 */
const BOLT_DROP_M = 0.23;
const BOLT_XS: readonly number[] = [0.03, -0.07, -0.01, -0.03, 0.07, 0.01];
const BOLT_YS: readonly number[] = [-0.12, 0.02, 0.02, 0.12, -0.02, -0.02];
/** Half the bolt's width (m). */
const BOLT_HALF_W_M = 0.07;
/** Bolt halo radius (m). */
const BOLT_HALO_M = 0.16;

/**
 * Orbit arrow (09-UI-SPEC, "4. Orbit lanes"): a hook that goes up and bends toward the
 * middle, the way the ball travels around the top. Its center is this far below its
 * orbit line (m). All other values are around that center, for the left arrow (m); the
 * right one is its mirror.
 */
const ORBIT_DROP_M = 0.42;
/** The stem: how wide, where its middle is, and its foot. */
const HOOK_WIDTH_M = 0.044;
const HOOK_STEM_X_M = -0.075;
const HOOK_FOOT_Y_M = 0.12;
/** The quarter bend: its center and radius, and the straight pieces that draw it. */
const HOOK_BEND_X_M = 0.015;
const HOOK_BEND_Y_M = -0.02;
const HOOK_BEND_R_M = 0.09;
const HOOK_BEND_PIECES = 8;
/** The head: from here to its tip, and how tall. The tip is on the bend's upper end. */
const HOOK_HEAD_X_M = 0.03;
const HOOK_TIP_X_M = 0.115;
const HOOK_HEAD_H_M = 0.12;
/** The hot-spot is on the head, because the middle of the hook is empty. */
const HOOK_SPOT_X_M = 0.055;
const HOOK_SPOT_Y_M = -0.1;
/** Its halo: radius, and how far above the center (m). */
const HOOK_HALO_M = 0.18;
const HOOK_HALO_RISE_M = 0.04;

/**
 * The saucer's cup (09-UI-SPEC, "5. Saucer"), in ball radii: the hole, and the middle and the
 * width of the ring around it, which so goes from 1.4 to 1.7. It is sized by the ball and not
 * by the capture radius, which is smaller than the ball (09-16): the ball has to lie in the
 * hole with a dark gap around it.
 */
export const SAUCER_HOLE_M = 1.25 * BALL_RADIUS_M;
const SAUCER_RING_M = 1.55 * BALL_RADIUS_M;
const SAUCER_RING_WIDTH_M = 0.3 * BALL_RADIUS_M;
/** Its glow, and the same at the end of the warning. */
const SAUCER_HALO_M = 2.2 * BALL_RADIUS_M;
const SAUCER_HALO_SWELL_M = 3 * BALL_RADIUS_M;
/** Points on the ring's closed polyline. */
const SAUCER_RING_POINTS = 48;

/**
 * Goal lamp (10-UI-SPEC, "Goal lamps"): a hollow diamond, upright, the same for every goal.
 * From its center to the middle of its line (m), the width of that line, and its halo radius.
 */
const GOAL_HALF_W_M = 0.1;
const GOAL_HALF_H_M = 0.12;
const GOAL_LINE_M = 0.045;
const GOAL_HALO_M = 0.17;
/**
 * Where a goal lamp stands (10-UI-SPEC, "Goal lamps"): the element, and the lamp's center from
 * the middle of that element's line or face (m). The spinner's is over the plate and the bank's
 * in front of its middle target. The two of the orbits are not mirrored, on purpose: the left
 * one keeps clear of the bank's lamp and the right one of the spinner's.
 */
const GOAL_PLACES: readonly (readonly [number, number, number, number])[] = [
  [LAMP_GOAL_SPINNER, 730, -RIGHT_LANE_LEFT_M, -0.3],
  [LAMP_GOAL_BANK, 721, 0.17, 0],
  [LAMP_GOAL_ORBIT_740, 740, 0, -0.15],
  [LAMP_GOAL_ORBIT_741, 741, -RIGHT_LANE_LEFT_M, 0.75],
];
/** The saucer's goal lamp is this far above the middle of the cup (m). */
const GOAL_SAUCER_RISE_M = 0.45;

/**
 * Sun of the lock (11-UI-SPEC, "Shapes"): a half disc, flat side down, over two bars, like a sun
 * over water. Its center is this far beside and above the middle of the cup (m).
 */
const SUN_ASIDE_M = 0.285;
const SUN_RISE_M = 0.62;
/** The half disc: its radius, how far its flat side lies below the center, and its pieces. */
const SUN_RADIUS_M = 0.09;
const SUN_FLAT_DROP_M = 0.004;
const SUN_ARC_PIECES = 24;
/** The bars from top to bottom: their widths, their height, and the gap above each. */
const SUN_BAR_WIDTHS_M: readonly number[] = [0.16, 0.1];
const SUN_BAR_HEIGHT_M = 0.022;
const SUN_BAR_GAP_M = 0.02;
const SUN_HALO_M = 0.15;

/**
 * Rays of the jackpot (11-UI-SPEC, "Shapes"): lines around the cup, from here to there from its
 * middle (m), at these angles from straight up (degrees).
 */
const RAY_FROM_M = 0.33;
const RAY_TO_M = 0.45;
const RAY_WIDTH_M = 0.05;
export const RAY_ANGLES_DEG: readonly number[] = [30, 90, 150, 210, 270, 330];
/**
 * What is drawn along each ray. The two wide ones are its glow: a halo large enough for all six
 * would lie over the ring, the diamond and the hole. Without the white core the rays were as red
 * as the drain.
 */
const RAY_STROKES: readonly LampStroke[] = [
  { width: 0.15, alpha: 0.14, color: DAWN_LIT },
  { width: 0.1, alpha: 0.22, color: DAWN_LIT },
  { width: RAY_WIDTH_M, alpha: 1, color: DAWN_LIT },
  { width: 0.018, alpha: 0.8, color: LAMP_HOTSPOT },
];

/**
 * Star of First Light (12-UI-SPEC, "The star"): full, with five points, one of them up. From its
 * center to a point and to a notch between two (m). Its glow is as large as that of a diamond.
 */
const STAR_OUTER_M = 0.14;
const STAR_INNER_M = 0.058;
const STAR_POINTS = 5;
/** Each star and the goal lamp at whose place it stands. One star means all three targets. */
const STAR_PLACES: readonly (readonly [star: number, goal: number])[] = [
  [LAMP_FIRST_ORBIT_740, LAMP_GOAL_ORBIT_740],
  [LAMP_FIRST_ORBIT_741, LAMP_GOAL_ORBIT_741],
  [LAMP_FIRST_BANK, LAMP_GOAL_BANK],
  [LAMP_FIRST_SAUCER, LAMP_GOAL_SAUCER],
];

/** Post flourish (UI-SPEC): rise, hold and sink lengths in fixed steps. */
export const POST_RISE_STEPS = 3;
export const POST_HOLD_STEPS = 48;
export const POST_SINK_STEPS = 24;
/** Steps from the kick to the post hiding. */
const POST_TOTAL_STEPS = POST_RISE_STEPS + POST_HOLD_STEPS + POST_SINK_STEPS;
/** The post's drawn scale at the start of the rise and the end of the sink. */
const POST_LOW_SCALE = 0.7;

/** A fade step that lands within this of its target snaps to it (Float32 drift). */
const SNAP_EPS = 1e-4;

const UP = 1 / LAMP_FADE_IN_STEPS;
const DOWN = 1 / LAMP_FADE_OUT_STEPS;

/** One stroke along the path of a baked lens. */
export interface LampStroke {
  /** Width of the line (m). */
  readonly width: number;
  readonly alpha: number;
  readonly color: string;
}

/** One lamp's lens: geometry, style and colors, built once. */
export interface LampShape {
  /** Index into the tracker's levels. */
  readonly lamp: number;
  /** "stroke": a path stroked at `lineWidth`; "fill": a closed polygon. */
  readonly style: "stroke" | "fill";
  readonly xs: Float64Array;
  readonly ys: Float64Array;
  /**
   * Where each piece begins in the points, the first at 0. Without it the lens is one piece. The
   * static layer does not know of pieces: a lens that has some has no `unlit` color.
   */
  readonly pieceStarts?: readonly number[];
  readonly closed: boolean;
  readonly lineWidth: number;
  /** The renderer bakes the lit lens as a picture on resize: a closed stroke costs the most (10-12). */
  readonly baked?: boolean;
  /** The strokes of a baked lens, the lowest first. Without them: one of `lineWidth` in `lit`. */
  readonly strokes?: readonly LampStroke[];
  /** No white hot-spot: on a round shape it looks like the glint of a ball (11-UI-SPEC). */
  readonly noHotSpot?: boolean;
  /** The element bake already draws this unlit lens (the rollover inserts). */
  readonly elementDrawn: boolean;
  readonly lit: string;
  /** Color of the dark lens in the static layer. Without one a dark lamp is not there. */
  readonly unlit?: string;
  /** Halo radius (m), centered on (cx, haloCy). 0 for a lamp without a halo. */
  readonly haloRadius: number;
  /** Halo radius at the full swell of a warning (m). Only the saucer's ring has one. */
  readonly haloSwellRadius?: number;
  readonly haloCy: number;
  /**
   * A halo as long as a bar: it is stretched this far to either side (m), and its
   * radius is then that of its round ends. 0 for a round halo.
   */
  readonly haloHalfSpan: number;
  /** Lens center (m). */
  readonly cx: number;
  readonly cy: number;
  /** Lens radius (m): the hot-spot's scale. */
  readonly lensRadius: number;
  /** Where a filled lens has its hot-spot (m): its center, unless that is empty. */
  readonly spotCx: number;
  readonly spotCy: number;
}

/** The rollover lamp for each rollover id, in lane order. */
const ROLLOVER_LAMPS: readonly (readonly [number, number])[] = [
  [400, LAMP_ROLLOVER_400],
  [401, LAMP_ROLLOVER_401],
  [402, LAMP_ROLLOVER_402],
];

/**
 * Skill chevron lamps, in `SKILL_SHOT_LANES` order: one per lane (the lamp
 * tests pin the lengths equal, so a lane added without a chevron fails loudly).
 */
export const SKILL_LAMPS: readonly number[] = [LAMP_SKILL_400, LAMP_SKILL_401, LAMP_SKILL_402];

/** The inlane arrow lamp for each inlane (lane sensor) id. */
const INLANE_LAMPS: readonly (readonly [number, number])[] = [
  [500, LAMP_INLANE_500],
  [501, LAMP_INLANE_501],
];

/** The arrow for each orbit line id, and which way it bends: 1 to the right, -1 to the left. */
const ORBIT_LAMPS: readonly (readonly [number, number, 1 | -1])[] = [
  [740, LAMP_ORBIT_740, 1],
  [741, LAMP_ORBIT_741, -1],
];

/** The attract chase: one lap around the table, clockwise, each lamp once (09-UI-SPEC). */
const CHASE_ORDER: readonly number[] = [
  LAMP_INLANE_500,
  LAMP_ORBIT_740,
  LAMP_ROLLOVER_400,
  LAMP_ROLLOVER_401,
  LAMP_ROLLOVER_402,
  LAMP_SPINNER,
  LAMP_ORBIT_741,
  LAMP_INLANE_501,
  LAMP_SAUCER,
];

/** The lap after a completion: around the table once, each lamp once, and home to the saucer. */
export const LAMP_SWEEP_ORDER: readonly number[] = [
  LAMP_INLANE_500,
  LAMP_GOAL_BANK,
  LAMP_ORBIT_740,
  LAMP_GOAL_ORBIT_740,
  LAMP_ROLLOVER_400,
  LAMP_SKILL_400,
  LAMP_ROLLOVER_401,
  LAMP_SKILL_401,
  LAMP_SKILL_402,
  LAMP_ROLLOVER_402,
  LAMP_GOAL_SPINNER,
  LAMP_SPINNER,
  LAMP_ORBIT_741,
  LAMP_GOAL_ORBIT_741,
  LAMP_INLANE_501,
  LAMP_SAVE,
  LAMP_GOAL_BUMPERS,
  LAMP_SAUCER,
  LAMP_GOAL_SAUCER,
];
/**
 * The sunrise at the start of Double Dawn: the step of each turn, and its lamp. One sun rises on
 * the left side, a second one on the right, and both meet over the middle top lane.
 */
export const SUNRISE_ORDER: readonly (readonly [number, number])[] = [
  [0, LAMP_INLANE_500],
  [10, LAMP_LOCK_LEFT],
  [20, LAMP_ORBIT_740],
  [30, LAMP_SKILL_400],
  [40, LAMP_ROLLOVER_400],
  [48, LAMP_INLANE_501],
  [58, LAMP_LOCK_RIGHT],
  [68, LAMP_ORBIT_741],
  [78, LAMP_SKILL_402],
  [88, LAMP_ROLLOVER_402],
  [98, LAMP_SKILL_401],
  [98, LAMP_ROLLOVER_401],
];

/**
 * The start of First Light (12-UI-SPEC, "The start"): the step of each turn, and its lamp. It goes the
 * way of the lap after a mission, but nothing goes out behind it. The star at the saucer and the save
 * ring are on already.
 */
export const FIRST_LIGHT_ORDER: readonly (readonly [number, number])[] = [
  [0, LAMP_INLANE_500],
  [8, LAMP_FIRST_BANK],
  [16, LAMP_ORBIT_740],
  [24, LAMP_FIRST_ORBIT_740],
  [32, LAMP_ROLLOVER_400],
  [40, LAMP_SKILL_400],
  [48, LAMP_ROLLOVER_401],
  [56, LAMP_SKILL_401],
  [64, LAMP_SKILL_402],
  [72, LAMP_ROLLOVER_402],
  [80, LAMP_ORBIT_741],
  [88, LAMP_FIRST_ORBIT_741],
  [96, LAMP_INLANE_501],
  [104, LAMP_JACKPOT],
];
/**
 * Its end (12-UI-SPEC, "The end: out again"): the step on which each lamp goes out, and the lamp. What
 * stood for a jackpot goes at once and the others go the way back. The orbit arrows are not in it: an
 * orbit lights the jackpot from then on, and they blink.
 */
export const FIRST_LIGHT_OUT: readonly (readonly [number, number])[] = [
  [0, LAMP_FIRST_ORBIT_740],
  [0, LAMP_FIRST_ORBIT_741],
  [0, LAMP_FIRST_BANK],
  [0, LAMP_FIRST_SAUCER],
  [0, LAMP_JACKPOT],
  [8, LAMP_INLANE_501],
  [16, LAMP_ROLLOVER_402],
  [24, LAMP_SKILL_402],
  [32, LAMP_SKILL_401],
  [40, LAMP_ROLLOVER_401],
  [48, LAMP_SKILL_400],
  [56, LAMP_ROLLOVER_400],
  [64, LAMP_INLANE_500],
];

/** Step of that end from which on none of its lamps is on. */
const FIRST_LIGHT_DARK = Math.max(...FIRST_LIGHT_OUT.map(([step]) => step));

/** Steps of Double Dawn without the arrows in a lap: until 1 s after the last one's turn above. */
const ARROW_REST_STEPS = 68 + 120;

/**
 * No lamp comes on more than RISES_IN_WINDOW times within RISE_WINDOW_STEPS (12 D-26): WCAG 2.3.1
 * allows three flashes in any one second, which is 120 steps.
 */
const RISE_WINDOW_STEPS = 120;
const RISES_IN_WINDOW = 3;

/** Step of the lap on which its last lamp, the saucer's goal, has its turn. */
const SWEEP_LAST_TURN = (LAMP_SWEEP_ORDER.length - 1) * LAMP_SWEEP_STEP_STEPS;

/** The lamps of each mission's goal. */
const MISSION_GOALS: Readonly<Record<MissionKind, readonly number[]>> = {
  coils: [LAMP_GOAL_BUMPERS],
  dynamo: [LAMP_GOAL_SPINNER],
  shutters: [LAMP_GOAL_BANK],
  cable: [LAMP_GOAL_ORBIT_740, LAMP_GOAL_ORBIT_741],
};
/** The goal of a player without a mission: the saucer, which starts one. */
const SAUCER_GOAL: readonly number[] = [LAMP_GOAL_SAUCER];
const NO_GOAL: readonly number[] = [];

/** The lamps of the goal of mission number `mission`, none for `NO_MISSION`. */
function missionGoal(mission: number): readonly number[] {
  const kind = MISSIONS[mission]?.kind;
  return kind ? MISSION_GOALS[kind] : NO_GOAL;
}

/**
 * The one goal whose lamps blink (10-UI-SPEC, "When they blink"). Rank 0 is no mission rules.
 * `allWait` holds every goal back: First Light is on, and none of them counts for anything.
 * `saucerWaits` holds the saucer's goal back: after a completion, and while a catch would start
 * no mission.
 */
function goalOf(
  state: GameState,
  rank: number,
  mission: number,
  saucerWaits: boolean,
  allWait: boolean,
): readonly number[] {
  if (state !== "playing" || rank === 0 || allWait) return NO_GOAL;
  if (mission !== NO_MISSION) return missionGoal(mission);
  return saucerWaits ? NO_GOAL : SAUCER_GOAL;
}

/** The chevron lamp under a skill lane (by its `SKILL_SHOT_LANES` slot), or -1. */
function skillLampOf(laneId: number): number {
  const i = SKILL_SHOT_LANES.indexOf(laneId);
  return i < 0 ? -1 : (SKILL_LAMPS[i] ?? -1);
}

/** The arrow lamp of orbit line `id`, or -1. */
function orbitLampOf(id: number): number {
  for (let i = 0; i < ORBIT_LAMPS.length; i++) {
    const e = ORBIT_LAMPS[i];
    if (e && e[0] === id) return e[1];
  }
  return -1;
}

/** A rollover lens: the sensor path as a round-capped stroke. */
function rolloverShape(el: ResolvedElement, lamp: number): LampShape | null {
  const v = el.vertices;
  const first = v[0];
  const last = v[v.length - 1];
  if (!first || !last || v.length < 2) return null;
  const xs = new Float64Array(v.length);
  const ys = new Float64Array(v.length);
  for (let i = 0; i < v.length; i++) {
    xs[i] = v[i]?.x ?? 0;
    ys[i] = v[i]?.y ?? 0;
  }
  const cx = (first.x + last.x) / 2;
  const cy = (first.y + last.y) / 2;
  return {
    lamp,
    style: "stroke",
    xs,
    ys,
    closed: false,
    lineWidth: RUBBER_LINE_M,
    elementDrawn: true,
    lit: ROLLOVER_LIT,
    unlit: ROLLOVER_UNLIT,
    haloRadius: SENSOR_HALO_M,
    haloHalfSpan: 0,
    cx,
    cy,
    haloCy: cy,
    lensRadius: Math.hypot(last.x - first.x, last.y - first.y) / 2,
    spotCx: cx,
    spotCy: cy,
  };
}

/**
 * An upward chevron centered on (cx, cy): outer left foot, apex, outer right
 * foot, inner right foot, inner notch, inner left foot. The inner edges are the
 * outer ones moved CHEVRON_ARM_M along their normal.
 */
function chevronShape(cx: number, cy: number, lamp: number): LampShape {
  const hw = CHEVRON_W_M / 2;
  const hh = CHEVRON_H_M / 2;
  const len = Math.hypot(hw, CHEVRON_H_M);
  const notchDrop = (CHEVRON_ARM_M * len) / hw; // vertical shift of an arm edge
  const footInset = (CHEVRON_ARM_M * len) / CHEVRON_H_M; // horizontal shift at the feet
  const top = cy - hh;
  const foot = cy + hh;
  const xs = new Float64Array([cx - hw, cx, cx + hw, cx + hw - footInset, cx, cx - hw + footInset]);
  const ys = new Float64Array([foot, top, foot, foot, top + notchDrop, foot]);
  return {
    lamp,
    style: "fill",
    xs,
    ys,
    closed: true,
    lineWidth: 0,
    elementDrawn: false,
    lit: SKILL_LIT,
    unlit: SKILL_UNLIT,
    haloRadius: CHEVRON_HALO_M,
    haloHalfSpan: 0,
    cx,
    cy,
    haloCy: cy,
    lensRadius: hw,
    spotCx: cx,
    spotCy: cy,
  };
}

/**
 * An upward arrow (head over stem) centered on (cx, cy), the whole arrow
 * ARROW_HEAD_H_M + ARROW_STEM_H_M tall: apex, right head corner, right stem
 * top, right stem foot, left stem foot, left stem top, left head corner.
 */
function arrowShape(cx: number, cy: number, lamp: number): LampShape {
  const hw = ARROW_HEAD_W_M / 2;
  const sw = ARROW_STEM_W_M / 2;
  const top = cy - (ARROW_HEAD_H_M + ARROW_STEM_H_M) / 2;
  const base = top + ARROW_HEAD_H_M;
  const foot = base + ARROW_STEM_H_M;
  const xs = new Float64Array([cx, cx + hw, cx + sw, cx + sw, cx - sw, cx - sw, cx - hw]);
  const ys = new Float64Array([top, base, base, foot, foot, base, base]);
  return {
    lamp,
    style: "fill",
    xs,
    ys,
    closed: true,
    lineWidth: 0,
    elementDrawn: false,
    lit: INLANE_LIT,
    unlit: INLANE_UNLIT,
    haloRadius: ARROW_HALO_M,
    haloHalfSpan: 0,
    cx,
    cy,
    haloCy: cy,
    lensRadius: hw,
    spotCx: cx,
    spotCy: cy,
  };
}

/** The spinner's bolt centered on (cx, cy). It shares the inlanes' teal, which light it (D-21). */
function boltShape(cx: number, cy: number): LampShape {
  return {
    lamp: LAMP_SPINNER,
    style: "fill",
    xs: Float64Array.from(BOLT_XS, (x) => cx + x),
    ys: Float64Array.from(BOLT_YS, (y) => cy + y),
    closed: true,
    lineWidth: 0,
    elementDrawn: false,
    lit: INLANE_LIT,
    unlit: INLANE_UNLIT,
    haloRadius: BOLT_HALO_M,
    haloHalfSpan: 0,
    cx,
    cy,
    haloCy: cy,
    lensRadius: BOLT_HALF_W_M,
    spotCx: cx,
    spotCy: cy,
  };
}

/**
 * Where an orbit line's arrow lights up (m): the middle of its glow, where an award shows
 * too. Null for an element without an arrow.
 */
export function orbitGlowCenter(el: ResolvedElement): Vec2 | null {
  const lamp = orbitLampOf(el.id);
  if (el.kind !== "orbit" || lamp < 0) return null;
  const m = pathMidpoint(el);
  const left = lamp === LAMP_ORBIT_741 ? RIGHT_LANE_LEFT_M : 0;
  return { x: m.x - left, y: m.y + ORBIT_DROP_M - HOOK_HALO_RISE_M };
}

/**
 * An orbit lane's hooked arrow around (cx, cy), bending to the right for `side` 1 and to the
 * left for -1. Outline: the outer side from the foot around the bend to the head, the head,
 * and the inner side back.
 */
function hookShape(cx: number, cy: number, lamp: number, side: 1 | -1): LampShape {
  const xs: number[] = [];
  const ys: number[] = [];
  const point = (x: number, y: number): void => {
    xs.push(cx + side * x);
    ys.push(cy + y);
  };
  const half = HOOK_WIDTH_M / 2;
  const top = HOOK_BEND_Y_M - HOOK_BEND_R_M;
  /** One side of the bend, `r` from its center. */
  const bend = (r: number, i: number): void => {
    const t = ((i / HOOK_BEND_PIECES) * Math.PI) / 2;
    point(HOOK_BEND_X_M - r * Math.cos(t), HOOK_BEND_Y_M - r * Math.sin(t));
  };
  point(HOOK_STEM_X_M - half, HOOK_FOOT_Y_M);
  for (let i = 0; i <= HOOK_BEND_PIECES; i++) bend(HOOK_BEND_R_M + half, i);
  point(HOOK_HEAD_X_M, top - half);
  point(HOOK_HEAD_X_M, top - HOOK_HEAD_H_M / 2);
  point(HOOK_TIP_X_M, top);
  point(HOOK_HEAD_X_M, top + HOOK_HEAD_H_M / 2);
  point(HOOK_HEAD_X_M, top + half);
  for (let i = HOOK_BEND_PIECES; i >= 0; i--) bend(HOOK_BEND_R_M - half, i);
  point(HOOK_STEM_X_M + half, HOOK_FOOT_Y_M);
  return {
    lamp,
    style: "fill",
    xs: Float64Array.from(xs),
    ys: Float64Array.from(ys),
    closed: true,
    lineWidth: 0,
    elementDrawn: false,
    lit: ORBIT_LIT,
    unlit: ORBIT_UNLIT,
    haloRadius: HOOK_HALO_M,
    haloHalfSpan: 0,
    cx,
    cy,
    haloCy: cy - HOOK_HALO_RISE_M,
    lensRadius: HOOK_HEAD_H_M / 2,
    spotCx: cx + side * HOOK_SPOT_X_M,
    spotCy: cy + HOOK_SPOT_Y_M,
  };
}

/**
 * The ball-save ring around the post's bar: a closed polyline of SAVE_RING_POINTS on
 * the bar's outline moved out by gap + width / 2, stroked at the ring width, so its
 * inner edge sits SAVE_RING_GAP_M outside the sensor. It runs clockwise on screen from
 * the left tip; the first quarter ends at the middle of the top edge.
 */
function ringShape(el: ResolvedElement): LampShape | null {
  const bar = el.bar;
  if (!bar) return null;
  const rc = bar.radius + SAVE_RING_GAP_M + SAVE_RING_WIDTH_M / 2;
  const { x: cx, y: cy } = bar.center;
  const xs = new Float64Array(SAVE_RING_POINTS);
  const ys = new Float64Array(SAVE_RING_POINTS);
  const quarter = SAVE_RING_POINTS / 4;
  for (let i = 0; i < quarter; i++) {
    // From the tip up around the round end.
    const t = (Math.PI / 2) * (i / (quarter - 1));
    const dx = bar.halfSpan + rc * Math.cos(t);
    const dy = rc * Math.sin(t);
    xs[i] = cx - dx;
    ys[i] = cy - dy;
    xs[2 * quarter + i] = cx + dx;
    ys[2 * quarter + i] = cy + dy;
    if (i === 0) continue;
    xs[2 * quarter - i] = cx + dx;
    ys[2 * quarter - i] = cy - dy;
    xs[SAVE_RING_POINTS - i] = cx - dx;
    ys[SAVE_RING_POINTS - i] = cy + dy;
  }
  xs[quarter] = cx;
  ys[quarter] = cy - rc;
  xs[3 * quarter] = cx;
  ys[3 * quarter] = cy + rc;
  return {
    lamp: LAMP_SAVE,
    style: "stroke",
    xs,
    ys,
    closed: true,
    lineWidth: SAVE_RING_WIDTH_M,
    baked: true,
    elementDrawn: false,
    lit: SAVE_LIT,
    unlit: SAVE_UNLIT,
    haloRadius: bar.radius + SAVE_RING_HALO_M,
    haloHalfSpan: bar.halfSpan,
    cx,
    cy,
    haloCy: cy,
    lensRadius: rc,
    spotCx: cx,
    spotCy: cy,
  };
}

/** The saucer's ring around the hole at `at`, a closed polyline. */
function saucerShape(at: Vec2): LampShape {
  const xs = new Float64Array(SAUCER_RING_POINTS);
  const ys = new Float64Array(SAUCER_RING_POINTS);
  for (let i = 0; i < SAUCER_RING_POINTS; i++) {
    const t = (2 * Math.PI * i) / SAUCER_RING_POINTS;
    xs[i] = at.x + SAUCER_RING_M * Math.cos(t);
    ys[i] = at.y + SAUCER_RING_M * Math.sin(t);
  }
  return {
    lamp: LAMP_SAUCER,
    style: "stroke",
    xs,
    ys,
    closed: true,
    lineWidth: SAUCER_RING_WIDTH_M,
    baked: true,
    elementDrawn: false,
    lit: SAUCER_LIT,
    unlit: SAUCER_UNLIT,
    haloRadius: SAUCER_HALO_M,
    haloSwellRadius: SAUCER_HALO_SWELL_M,
    haloHalfSpan: 0,
    cx: at.x,
    cy: at.y,
    haloCy: at.y,
    lensRadius: SAUCER_RING_M,
    spotCx: at.x,
    spotCy: at.y,
  };
}

/**
 * The goal lamp around (cx, cy), from the top clockwise. It has no `unlit` color: between its
 * blinks and when it is not the goal there is only the table (10-UI-SPEC, "Goal lamps").
 */
function goalShape(cx: number, cy: number, lamp: number): LampShape {
  return {
    lamp,
    style: "stroke",
    xs: new Float64Array([cx, cx + GOAL_HALF_W_M, cx, cx - GOAL_HALF_W_M]),
    ys: new Float64Array([cy - GOAL_HALF_H_M, cy, cy + GOAL_HALF_H_M, cy]),
    closed: true,
    lineWidth: GOAL_LINE_M,
    baked: true,
    elementDrawn: false,
    lit: GOAL_LIT,
    haloRadius: GOAL_HALO_M,
    haloHalfSpan: 0,
    cx,
    cy,
    haloCy: cy,
    lensRadius: GOAL_HALF_H_M,
    spotCx: cx,
    spotCy: cy,
  };
}

/**
 * The goal lamps, each at its element: none without that element, and none at all without a
 * saucer, because then nothing can start a mission. The bumpers share one in their middle.
 */
function goalShapes(elements: readonly ResolvedElement[]): LampShape[] {
  const cup = elements.find((e) => e.kind === "saucer")?.circle;
  if (!cup) return [];
  const out: LampShape[] = [];
  const bumpers = elements.flatMap((e) =>
    e.kind === "bumper" && e.circle ? [e.circle.center] : [],
  );
  if (bumpers.length > 0) {
    const mean = (values: readonly number[]): number =>
      values.reduce((sum, v) => sum + v, 0) / values.length;
    const at = { x: mean(bumpers.map((c) => c.x)), y: mean(bumpers.map((c) => c.y)) };
    out.push(goalShape(at.x, at.y, LAMP_GOAL_BUMPERS));
  }
  for (const [lamp, id, dx, dy] of GOAL_PLACES) {
    const el = elements.find((e) => e.id === id);
    if (!el) continue;
    const m = pathMidpoint(el);
    out.push(goalShape(m.x + dx, m.y + dy, lamp));
  }
  const { x, y } = cup.center;
  out.push(goalShape(x, y - GOAL_SAUCER_RISE_M, LAMP_GOAL_SAUCER));
  return out;
}

/** A sun of the lock around (cx, cy). Dark, it is not there, like a goal lamp. */
function sunShape(cx: number, cy: number, lamp: number): LampShape {
  const xs: number[] = [];
  const ys: number[] = [];
  const pieceStarts = [0];
  let y = cy + SUN_FLAT_DROP_M;
  // Over the top from the left end of the flat side to the right one.
  for (let i = 0; i <= SUN_ARC_PIECES; i++) {
    const t = (Math.PI * i) / SUN_ARC_PIECES;
    xs.push(cx - SUN_RADIUS_M * Math.cos(t));
    ys.push(y - SUN_RADIUS_M * Math.sin(t));
  }
  for (const width of SUN_BAR_WIDTHS_M) {
    pieceStarts.push(xs.length);
    const top = y + SUN_BAR_GAP_M;
    y = top + SUN_BAR_HEIGHT_M;
    xs.push(cx - width / 2, cx + width / 2, cx + width / 2, cx - width / 2);
    ys.push(top, top, y, y);
  }
  return {
    lamp,
    style: "fill",
    xs: Float64Array.from(xs),
    ys: Float64Array.from(ys),
    pieceStarts,
    closed: true,
    lineWidth: 0,
    baked: true,
    noHotSpot: true,
    elementDrawn: false,
    lit: DAWN_LIT,
    haloRadius: SUN_HALO_M,
    haloHalfSpan: 0,
    cx,
    cy,
    haloCy: cy,
    lensRadius: SUN_RADIUS_M,
    spotCx: cx,
    spotCy: cy,
  };
}

/** The rays of the jackpot around the cup at `at`. Dark, they are not there. */
function raysShape(at: Vec2): LampShape {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const degrees of RAY_ANGLES_DEG) {
    const t = (degrees * Math.PI) / 180;
    for (const r of [RAY_FROM_M, RAY_TO_M]) {
      xs.push(at.x + r * Math.sin(t));
      ys.push(at.y - r * Math.cos(t));
    }
  }
  return {
    lamp: LAMP_JACKPOT,
    style: "stroke",
    xs: Float64Array.from(xs),
    ys: Float64Array.from(ys),
    pieceStarts: RAY_ANGLES_DEG.map((_, i) => 2 * i),
    closed: false,
    lineWidth: RAY_WIDTH_M,
    baked: true,
    strokes: RAY_STROKES,
    noHotSpot: true,
    elementDrawn: false,
    lit: DAWN_LIT,
    haloRadius: 0,
    haloHalfSpan: 0,
    cx: at.x,
    cy: at.y,
    haloCy: at.y,
    lensRadius: RAY_TO_M,
    spotCx: at.x,
    spotCy: at.y,
  };
}

/** A star of First Light around (cx, cy), from its upper point clockwise. Dark, it is not there. */
function starShape(cx: number, cy: number, lamp: number): LampShape {
  const xs = new Float64Array(2 * STAR_POINTS);
  const ys = new Float64Array(2 * STAR_POINTS);
  for (let i = 0; i < xs.length; i++) {
    const r = i % 2 === 0 ? STAR_OUTER_M : STAR_INNER_M;
    const t = (Math.PI * i) / STAR_POINTS;
    xs[i] = cx + r * Math.sin(t);
    ys[i] = cy - r * Math.cos(t);
  }
  return {
    lamp,
    style: "fill",
    xs,
    ys,
    closed: true,
    lineWidth: 0,
    baked: true,
    // With one the star is whiter, and nearer to the ball.
    noHotSpot: true,
    elementDrawn: false,
    lit: FIRST_LIT,
    haloRadius: GOAL_HALO_M,
    haloHalfSpan: 0,
    cx,
    cy,
    haloCy: cy,
    lensRadius: STAR_OUTER_M,
    spotCx: cx,
    spotCy: cy,
  };
}

/** The stars, each at the center of its goal lamp: none where that one is missing. */
function starShapes(goals: readonly LampShape[]): LampShape[] {
  return STAR_PLACES.flatMap(([star, goal]) => {
    const at = goals.find((s) => s.lamp === goal);
    return at ? [starShape(at.cx, at.cy, star)] : [];
  });
}

/**
 * The lamp shape table: the three rollover strokes from elements 400-402 (a
 * missing element has no shape), then the three skill chevrons (each
 * CHEVRON_DROP_M below its `SKILL_SHOT_LANES` rollover's midpoint), then the
 * two inlane arrows (each ARROW_RISE_M above its lane sensor's midpoint), then
 * the ball-save ring around the "post" element (none without one), then the bolt under
 * the "spinner" element, then the hooked arrow under each "orbit" line, then the ring around
 * the "saucer" element, then the diamonds of the goals, then the two suns and the rays around
 * that saucer (none without one), then the stars of First Light at four of the diamonds. Every lens
 * is placed from its resolved element, never a copied coordinate (06-REVIEW WR-03), so a missing
 * element has no lens.
 */
export function buildLampShapes(elements: readonly ResolvedElement[]): readonly LampShape[] {
  const out: LampShape[] = [];
  for (const [id, lamp] of ROLLOVER_LAMPS) {
    const el = elements.find((e) => e.id === id && e.kind === "rollover");
    const s = el ? rolloverShape(el, lamp) : null;
    if (s) out.push(s);
  }
  for (let i = 0; i < SKILL_SHOT_LANES.length; i++) {
    const id = SKILL_SHOT_LANES[i];
    const lamp = SKILL_LAMPS[i];
    if (lamp === undefined) continue; // a lane with no chevron lamp has no lens
    const el = elements.find((e) => e.id === id && e.kind === "rollover");
    if (!el) continue;
    const m = pathMidpoint(el);
    out.push(chevronShape(m.x, m.y + CHEVRON_DROP_M, lamp));
  }
  for (const [id, lamp] of INLANE_LAMPS) {
    const el = elements.find((e) => e.id === id && e.kind === "lane");
    if (!el) continue;
    const m = pathMidpoint(el);
    out.push(arrowShape(m.x, m.y - ARROW_RISE_M, lamp));
  }
  const post = elements.find((e) => e.kind === "post");
  const ring = post ? ringShape(post) : null;
  if (ring) out.push(ring);
  const spinner = elements.find((e) => e.kind === "spinner");
  if (spinner) {
    const m = pathMidpoint(spinner);
    out.push(boltShape(m.x - RIGHT_LANE_LEFT_M, m.y + BOLT_DROP_M));
  }
  for (const [id, lamp, side] of ORBIT_LAMPS) {
    const el = elements.find((e) => e.id === id);
    const glow = el ? orbitGlowCenter(el) : null;
    if (glow) out.push(hookShape(glow.x, glow.y + HOOK_HALO_RISE_M, lamp, side));
  }
  const cup = elements.find((e) => e.kind === "saucer")?.circle;
  if (cup) out.push(saucerShape(cup.center));
  const goals = goalShapes(elements);
  out.push(...goals);
  if (cup) {
    const { x, y } = cup.center;
    out.push(sunShape(x - SUN_ASIDE_M, y - SUN_RISE_M, LAMP_LOCK_LEFT));
    out.push(sunShape(x + SUN_ASIDE_M, y - SUN_RISE_M, LAMP_LOCK_RIGHT));
    out.push(raysShape(cup.center));
  }
  out.push(...starShapes(goals));
  return out;
}

/** The drawn post at one flourish age (a caller-owned, reused object). */
export interface PostPose {
  /** Drawn size as a fraction of the sensor's. */
  scale: number;
  /** Disc and rim alpha. */
  alpha: number;
  /** Flash halo level (FLASH_TIMING.post). */
  flash: number;
  visible: boolean;
}

/**
 * Write the post pose at `age` fixed steps after the kick into `out` (no
 * allocation): rise from 0.7 to full size over POST_RISE_STEPS, hold for
 * POST_HOLD_STEPS, sink to 0.7 with alpha 1 to 0 over POST_SINK_STEPS, then
 * hidden; the flash is `flashLevel` at the post kind's timing (FLASH_BUMPER).
 * A negative, non-finite or spent age is invisible.
 */
export function postPose(age: number, out: PostPose): void {
  if (!Number.isFinite(age) || age < 0 || age >= POST_TOTAL_STEPS) {
    out.visible = false;
    out.scale = 0;
    out.alpha = 0;
    out.flash = 0;
    return;
  }
  out.visible = true;
  out.flash = flashLevel(age, FLASH_TIMING.post.decaySteps, FLASH_TIMING.post.holdSteps);
  if (age < POST_RISE_STEPS) {
    out.scale = POST_LOW_SCALE + ((1 - POST_LOW_SCALE) * age) / POST_RISE_STEPS;
    out.alpha = 1;
  } else if (age <= POST_RISE_STEPS + POST_HOLD_STEPS) {
    out.scale = 1;
    out.alpha = 1;
  } else {
    const u = (age - POST_RISE_STEPS - POST_HOLD_STEPS) / POST_SINK_STEPS;
    out.scale = 1 - (1 - POST_LOW_SCALE) * u;
    out.alpha = 1 - u;
  }
}

/**
 * A blink of its own that keeps step with the goal of a running mission while one blinks, and with
 * its pace when it is done. It joins that goal with its next lit half, because the rest of one would
 * be a flash too many. Without a goal it begins with its lit half.
 */
class JoiningBlink {
  /** Step on which it began, or the goal it keeps step with. */
  private start = 0;
  /** Whether the previous call wanted it. */
  private was = false;
  /** It joined in the middle of a lit half, and waits for the next. */
  private waits = false;

  /**
   * Whether it is in a lit half on this step. Call it once per step. `goalStart`: the step on which
   * the goal began to blink, or -1 without one.
   */
  isOn(wanted: boolean, step: number, goalStart: number): boolean {
    const joins = wanted && !this.was;
    this.was = wanted;
    if (!wanted) return false;
    if (goalStart >= 0) this.start = goalStart;
    else if (joins) this.start = step;
    const age = (step - this.start) % LAMP_BLINK_PERIOD_STEPS;
    if (joins) this.waits = age > 0;
    const on = age < LAMP_BLINK_PERIOD_STEPS / 2;
    if (!on) this.waits = false;
    return on && !this.waits;
  }
}

/** Per-lamp levels on the fixed-step clock. */
export class LampTracker {
  private readonly lights: LampLights;
  private readonly rules: LampRules;
  private readonly targets: LampTargets | null;
  private readonly missions: LampMissions | null;
  private readonly multiball: LampMultiball | null;
  private readonly prev = new Float32Array(LAMP_COUNT);
  private readonly cur = new Float32Array(LAMP_COUNT);
  private readonly target = new Float32Array(LAMP_COUNT);
  /** The target that `limited()` let through last, for each lamp. */
  private readonly allowed = new Float32Array(LAMP_COUNT);
  /**
   * `lampStep` of the last RISES_IN_WINDOW times each lamp came on, and the place of the oldest.
   * They begin a second before the first update: from 0 every lamp would be dark for the first
   * second after the page loads.
   */
  private readonly cameOn = new Int32Array(RISES_IN_WINDOW * LAMP_COUNT).fill(-RISE_WINDOW_STEPS);
  private readonly oldest = new Uint8Array(LAMP_COUNT);
  /** Updates so far. */
  private lampStep = 0;
  /** `lampStep` when the skill shot last froze (the blink phase origin). */
  private blinkStart = 0;
  /** Whether the previous update saw the skill shot frozen. */
  private wasFrozen = false;
  /** `lampStep` when game over (attract) last began (the chase origin). */
  private attractStart = 0;
  /** Whether the previous update saw game over. */
  private wasAttract = false;
  /** `getSkillShotCount()` as last seen (snapshot at construction). */
  private shots: number;
  /** Chevron held lit by an award, and the updates left on the hold. */
  private holdLamp = -1;
  private holdLeft = 0;
  /** `getSaveCount()` as last seen (snapshot at construction). */
  private saves: number;
  /** `lampStep` when the save lamp last began blinking (its blink origin). */
  private saveBlinkStart = 0;
  /** Whether the previous update saw the save lamp blinking. */
  private wasSaveBlink = false;
  /** `lampStep` when the spinner's bolt last began blinking (its blink origin). */
  private spinnerBlinkStart = 0;
  /** Whether the previous update saw the bolt blinking. */
  private wasSpinnerBlink = false;
  /** `getOrbitCount()` as last seen (snapshot at construction). */
  private orbits: number;
  /** Arrow held lit by an orbit's award, the updates left on that hold, and whether this one had it. */
  private orbitHoldLamp = -1;
  private orbitHoldLeft = 0;
  private orbitHeld = false;
  /** `getHoldLeft()` as last seen: steps until the saucer sends its ball off, 0 when empty. */
  private cupLeft = 0;
  /** How far the warning before an eject has come, in [0, 1], and the same a step ago. */
  private swell = 0;
  private prevSwell = 0;
  /** `lampStep` of the update that saw the last kickback, or -1. */
  private postStart = -1;
  /** The goal that blinked at the last update, and `lampStep` when it began to. */
  private goal = NO_GOAL;
  private goalBlinkStart = 0;
  /** `getStartCount()` as last seen: the same mission started again is a new goal. */
  private starts: number;
  /** `getCompletionCount()` as last seen, and `lampStep` when the sweep began, or -1. */
  private completions: number;
  private sweepStart = -1;
  /** `lampStep` when the suns and the rays last began to blink for the lock's rules. */
  private sunBlinkStart = 0;
  private rayBlinkStart = 0;
  /** Whether the previous update saw them blinking. */
  private wasSunBlink = false;
  private wasRayBlink = false;
  /**
   * How far the light of First Light has come (FIRST_LIGHT_ORDER): each turn up to this step is on.
   * -1 without any, which is also so again as soon as the way back of its end is over or broken off.
   */
  private lightTo = -1;
  /** The arrows of an unlit jackpot, and the star at the saucer. */
  private readonly arrowBlink = new JoiningBlink();
  private readonly starBlink = new JoiningBlink();

  /**
   * Without `targets` the lamps of the new targets stay unlit, and without `missions` those of
   * the goals are never seen. Without `multiball`, or with one whose rules are off, no lamp shows
   * anything of the lock, and none anything of First Light.
   */
  constructor(
    lights: LampLights,
    rules: LampRules,
    targets: LampTargets | null = null,
    missions: LampMissions | null = null,
    multiball: LampMultiball | null = null,
  ) {
    this.lights = lights;
    this.rules = rules;
    this.targets = targets;
    this.missions = missions;
    this.multiball = multiball;
    this.shots = rules.getSkillShotCount();
    this.saves = rules.getSaveCount();
    this.orbits = targets?.getOrbitCount() ?? 0;
    this.starts = missions?.getStartCount() ?? 0;
    this.completions = missions?.getCompletionCount() ?? 0;
  }

  /**
   * One fixed step: compute every target, then fade every level toward it. `reducedMotion` is
   * the player's setting on this step: it picks the form of the sweep and nothing else.
   */
  update(reducedMotion = false): void {
    this.lampStep++;
    const prev = this.prev;
    const cur = this.cur;
    const target = this.target;
    prev.set(cur);
    target.fill(0);

    const attract = this.rules.getState() === "game-over";
    if (attract) {
      if (!this.wasAttract) this.attractStart = this.lampStep;
      this.wasAttract = true;
      const k =
        Math.floor((this.lampStep - this.attractStart) / LAMP_CHASE_DWELL_STEPS) %
        CHASE_ORDER.length;
      target[CHASE_ORDER[k] ?? 0] = 1;
    } else {
      this.wasAttract = false;
      const lights = this.lights;
      for (let i = 0; i < ROLLOVER_LAMPS.length; i++) {
        const r = ROLLOVER_LAMPS[i];
        if (r && lights.isLit(r[0])) target[r[1]] = 1;
      }
      this.updateInlanes(target);
    }

    // Always run: they track the shot and save counts and the blink edges in every state.
    this.updateSkill(target);
    this.updateSave(target, attract);
    if (this.targets) {
      this.updateSpinner(target, this.targets.getSpinnerLampPhase(), attract);
      this.updateOrbits(target, this.targets);
      if (this.targets.isHolding()) target[LAMP_SAUCER] = LAMP_HELD_LEVEL;
      else if (this.rules.getState() === "playing") target[LAMP_SAUCER] = 1;
    }

    const sweep = this.missions ? this.sweepAge(this.missions) : Infinity;
    if (this.missions) {
      const waits = sweep < (reducedMotion ? LAMP_SWEEP_STEPS : SWEEP_LAST_TURN);
      this.updateGoals(target, this.missions, waits || !this.invitesToMission());
    }
    // Behind the lamps it takes light from.
    if (this.multiball) this.updateMultiball(target, this.multiball);
    // Behind every other target, because it only adds light.
    if (this.missions && sweep < LAMP_SWEEP_STEPS) {
      this.addSweep(target, this.missions, sweep, reducedMotion);
    }
    if (this.multiball) {
      this.addSunrise(target, this.multiball.getStartAge(), reducedMotion);
      this.addFirstLight(target, this.multiball.firstLight, reducedMotion);
    }

    for (let i = 0; i < LAMP_COUNT; i++) {
      const c = cur[i] ?? 0;
      const t = this.limited(i, target[i] ?? 0);
      if (t > c) {
        const n = c + UP;
        cur[i] = n >= t - SNAP_EPS ? t : n;
      } else if (t < c) {
        const n = c - DOWN;
        cur[i] = n <= t + SNAP_EPS ? t : n;
      }
    }
    // Last, because the warning is no fade: it sets its level. The limit is not asked, because the
    // climb is one rise per hold.
    if (this.targets) this.updateWarning(cur, this.targets);
  }

  /**
   * The target that `lamp` may fade to on this step (12 D-26). One that would make its level begin
   * to rise a fourth time within a second is refused: the lamp keeps to the target it had, which is
   * dark for all but the right sun with its shadow and the ring of a held ball. Asked again on every
   * step, it comes on as soon as the second is over. Call it once per lamp and step, before the fade.
   */
  private limited(lamp: number, target: number): number {
    const level = this.cur[lamp] ?? 0;
    const allowed = this.allowed[lamp] ?? 0;
    if (target > level && allowed <= level) {
      const oldest = this.oldest[lamp] ?? 0;
      const place = RISES_IN_WINDOW * lamp + oldest;
      if (this.lampStep - (this.cameOn[place] ?? 0) < RISE_WINDOW_STEPS) return allowed;
      this.cameOn[place] = this.lampStep;
      this.oldest[lamp] = (oldest + 1) % RISES_IN_WINDOW;
    }
    this.allowed[lamp] = target;
    return target;
  }

  /**
   * The last steps before an eject and the eject itself: the saucer's ring is as bright as the
   * steps left say. Afterwards the swell of its glow goes back at the speed of a fading lamp.
   */
  private updateWarning(cur: Float32Array, targets: LampTargets): void {
    const ejected = this.cupLeft === 1;
    this.cupLeft = targets.isHolding() ? targets.getHoldLeft() : 0;
    this.prevSwell = this.swell;
    if (ejected) this.swell = 1;
    else if (this.cupLeft > 0 && this.cupLeft <= SAUCER_WARN_STEPS) {
      this.swell = 1 - this.cupLeft / SAUCER_WARN_STEPS;
    } else {
      const left = this.swell - DOWN;
      this.swell = left > SNAP_EPS ? left : 0;
      return;
    }
    // Only the sweep can be brighter than the climb.
    const climb = LAMP_HELD_LEVEL + (1 - LAMP_HELD_LEVEL) * this.swell;
    cur[LAMP_SAUCER] = Math.max(cur[LAMP_SAUCER] ?? 0, climb);
  }

  /** Inlane arrow targets: the session's per-ball flags (playing and tilted). */
  private updateInlanes(target: Float32Array): void {
    const rules = this.rules;
    for (let i = 0; i < INLANE_LAMPS.length; i++) {
      const e = INLANE_LAMPS[i];
      if (e && rules.isInlaneScored(e[0])) target[e[1]] = 1;
    }
  }

  /** Chevron targets from the skill-shot getters (only while playing). */
  private updateSkill(target: Float32Array): void {
    const rules = this.rules;
    const shots = rules.getSkillShotCount();
    if (shots !== this.shots) {
      if (shots > this.shots) {
        this.holdLamp = skillLampOf(rules.getLastSkillLane());
        this.holdLeft = this.holdLamp >= 0 ? LAMP_AWARD_HOLD_STEPS : 0;
      }
      this.shots = shots;
    }

    const phase = rules.getSkillPhase();
    const frozen = phase === "frozen";
    if (frozen && !this.wasFrozen) this.blinkStart = this.lampStep;
    this.wasFrozen = frozen;

    if (rules.getState() !== "playing") {
      this.holdLeft = 0;
      return;
    }
    if (this.holdLeft > 0) {
      this.holdLeft--;
      target[this.holdLamp] = 1;
      return;
    }
    const lamp = skillLampOf(rules.getSkillLitLane());
    if (lamp < 0) return;
    if (phase === "rotating") target[lamp] = 1;
    else if (frozen && this.isBlinkOn(this.blinkStart)) target[lamp] = 1;
  }

  /**
   * The save ring target and the post flourish clock: a kickback save-count
   * increment starts the flourish on this update; the ring follows the save
   * lamp phase (never in attract), from a lock to the end of multiball the one of its save.
   */
  private updateSave(target: Float32Array, attract: boolean): void {
    const rules = this.rules;
    const saves = rules.getSaveCount();
    if (saves !== this.saves) {
      if (saves > this.saves && rules.getLastSaveKind() === "kickback") {
        this.postStart = this.lampStep;
      }
      this.saves = saves;
    }

    const multiball = this.multiball;
    const phase = multiball?.isActive() ? multiball.getSaveLampPhase() : rules.getSaveLampPhase();
    const blink = phase === "blink";
    if (blink && !this.wasSaveBlink) this.saveBlinkStart = this.lampStep;
    this.wasSaveBlink = blink;

    if (attract) return;
    if (phase === "steady") target[LAMP_SAVE] = 1;
    else if (blink && this.isBlinkOn(this.saveBlinkStart)) target[LAMP_SAVE] = 1;
  }

  /** The bolt target from the spinner's lamp phase (never in attract). */
  private updateSpinner(target: Float32Array, phase: SaveLampPhase, attract: boolean): void {
    const blink = phase === "blink";
    if (blink && !this.wasSpinnerBlink) this.spinnerBlinkStart = this.lampStep;
    this.wasSpinnerBlink = blink;

    if (attract) return;
    if (phase === "steady") target[LAMP_SPINNER] = 1;
    else if (blink && this.isBlinkOn(this.spinnerBlinkStart)) target[LAMP_SPINNER] = 1;
  }

  /**
   * Steps since the latest completion, 0 on its own step, or Infinity without a sweep: a new
   * mission, the catch for First Light, a tilt and game over end it for good. A tilt that leaves no
   * ball goes from "playing" to "bonus" within its step, so the state alone would miss it (12
   * D-27): the missions take the age of the completion back on the step of every tilt.
   */
  private sweepAge(missions: LampMissions): number {
    const completions = missions.getCompletionCount();
    if (completions > this.completions) this.sweepStart = this.lampStep;
    this.completions = completions;
    const state = this.rules.getState();
    if (
      missions.getMission() !== NO_MISSION ||
      missions.getCompletionAge() < 0 ||
      this.multiball?.firstLight.isOn() ||
      state === "tilted" ||
      state === "game-over"
    ) {
      this.sweepStart = -1;
    }
    return this.sweepStart < 0 ? Infinity : this.lampStep - this.sweepStart;
  }

  /**
   * The light of the sweep at `age`: the lap, or with reduced motion the finished goals. An arrow
   * whose turn begins early in Double Dawn has none, and neither has the saucer's goal while First
   * Light is lit: its star stands there.
   */
  private addSweep(
    target: Float32Array,
    missions: LampMissions,
    age: number,
    reducedMotion: boolean,
  ): void {
    if (reducedMotion) {
      const goal = missionGoal(missions.getLastCompleted());
      for (let i = 0; i < goal.length; i++) target[goal[i] ?? 0] = 1;
      return;
    }
    const dawn = this.multiball ? this.multiball.getStartAge() : -1;
    const star = this.multiball?.firstLight.isLit() ?? false;
    for (let k = 0; k < LAMP_SWEEP_ORDER.length; k++) {
      const t = age - k * LAMP_SWEEP_STEP_STEPS;
      if (t < 0 || t >= LAMP_SWEEP_ON_STEPS) continue;
      const lamp = LAMP_SWEEP_ORDER[k] ?? 0;
      const arrow = lamp === LAMP_ORBIT_740 || lamp === LAMP_ORBIT_741;
      if (arrow && dawn >= t && dawn - t < ARROW_REST_STEPS) continue;
      if (star && lamp === LAMP_GOAL_SAUCER) continue;
      target[lamp] = 1;
    }
  }

  /** The light of the sunrise `age` steps after the start of Double Dawn, none for -1. */
  private addSunrise(target: Float32Array, age: number, reducedMotion: boolean): void {
    if (age < 0) return;
    if (reducedMotion) {
      if (age >= LAMP_DAWN_STEPS) return;
      target[LAMP_LOCK_LEFT] = 1;
      target[LAMP_LOCK_RIGHT] = 1;
      return;
    }
    for (let k = 0; k < SUNRISE_ORDER.length; k++) {
      const turn = SUNRISE_ORDER[k];
      if (turn && age >= turn[0] && age < turn[0] + LAMP_SUNRISE_ON_STEPS) target[turn[1]] = 1;
    }
  }

  /**
   * The light of First Light: from its start on lamp by lamp and to stay, and after its end the way
   * back. It only adds light, so a lamp that the rules light stays lit. The age of the end goes on
   * into the tally and the next ball. So that no light comes back there, the end of the turn, or
   * reduced motion, takes all of it for good.
   */
  private addFirstLight(
    target: Float32Array,
    firstLight: LampFirstLight,
    reducedMotion: boolean,
  ): void {
    if (firstLight.isRunning()) {
      // Never back, also when the player takes the setting back in the middle of the start.
      this.lightTo = reducedMotion ? Infinity : Math.max(this.lightTo, firstLight.getStartAge());
      for (let k = 0; k < FIRST_LIGHT_ORDER.length; k++) {
        const turn = FIRST_LIGHT_ORDER[k];
        if (turn && this.lightTo >= turn[0]) target[turn[1]] = 1;
      }
      return;
    }
    if (this.lightTo < 0) return;
    const age = firstLight.getEndAge();
    if (
      age < 0 ||
      age >= FIRST_LIGHT_DARK ||
      reducedMotion ||
      this.rules.getState() !== "playing"
    ) {
      this.lightTo = -1;
      return;
    }
    for (let k = 0; k < FIRST_LIGHT_OUT.length; k++) {
      const turn = FIRST_LIGHT_OUT[k];
      if (turn && age < turn[0]) target[turn[1]] = 1;
    }
  }

  /** The lamps of the one goal there is, on the blink that began with that goal. */
  private updateGoals(target: Float32Array, missions: LampMissions, saucerWaits: boolean): void {
    const goal = goalOf(
      this.rules.getState(),
      missions.getRank(),
      missions.getMission(),
      saucerWaits,
      this.multiball?.firstLight.isOn() ?? false,
    );
    const starts = missions.getStartCount();
    if (goal !== this.goal || starts !== this.starts) this.goalBlinkStart = this.lampStep;
    this.goal = goal;
    this.starts = starts;

    if (!this.isBlinkOn(this.goalBlinkStart)) return;
    for (let i = 0; i < goal.length; i++) target[goal[i] ?? 0] = 1;
  }

  /**
   * The arrow targets (09-UI-SPEC, "Lamp Contract"): both follow the rule, which says no
   * outside live play. The lane that just paid keeps its arrow for the award hold, which
   * only a ball in play has: a lost ball, a tilt, the plunger or the saucer ends it. With two
   * balls the one on the plunger or in the saucer may be the other one, so there it goes on.
   */
  private updateOrbits(target: Float32Array, targets: LampTargets): void {
    const count = targets.getOrbitCount();
    if (count > this.orbits) {
      this.orbitHoldLamp = orbitLampOf(targets.getLastOrbitId());
      this.orbitHoldLeft = this.orbitHoldLamp >= 0 ? LAMP_AWARD_HOLD_STEPS : 0;
    }
    this.orbits = count;
    this.orbitHeld = false;

    const rules = this.rules;
    if (rules.getState() !== "playing") {
      this.orbitHoldLeft = 0;
      return;
    }
    if (targets.isOrbitLit()) {
      target[LAMP_ORBIT_740] = 1;
      target[LAMP_ORBIT_741] = 1;
    }
    if (this.orbitHoldLeft === 0) return;
    const twoBalls = this.multiball?.getPhase() === "running";
    if (!twoBalls && (rules.isBallOnPlunger() || targets.isHolding())) {
      this.orbitHoldLeft = 0;
      return;
    }
    this.orbitHoldLeft--;
    this.orbitHeld = true;
    target[this.orbitHoldLamp] = 1;
  }

  /** Whether a blink that began on update `start` is in its lit half. */
  private isBlinkOn(start: number): boolean {
    return (this.lampStep - start) % LAMP_BLINK_PERIOD_STEPS < LAMP_BLINK_PERIOD_STEPS / 2;
  }

  /**
   * Whether the saucer may invite to a mission: a catch would start one, and the rays of a paid
   * jackpot are out.
   */
  private invitesToMission(): boolean {
    const multiball = this.multiball;
    if (!multiball) return true;
    if (this.sinceAward(multiball) < LAMP_FADE_OUT_STEPS) return false;
    return multiball.getSaucerUse() === "mission";
  }

  /**
   * Steps since the latest jackpot stopped holding its rays: below 0 while it holds them, and Infinity
   * without one. The end of First Light takes them from all of its own, which were paid before it.
   */
  private sinceAward(multiball: LampMultiball): number {
    const age = multiball.getJackpotAge();
    if (age < 0) return Infinity;
    const end = multiball.firstLight.getEndAge();
    return end >= 0 && age > end ? end : age - LAMP_AWARD_HOLD_STEPS;
  }

  /**
   * The lamps of lock, jackpot and last chance (11-UI-SPEC, "What shows at the saucer"). The state
   * of the game comes first, because `getSaucerUse()` does not look at it. At game over the rules
   * keep lock and progress until the next game, but nothing shows them.
   */
  private updateMultiball(target: Float32Array, multiball: LampMultiball): void {
    const state = this.rules.getState();
    const playing = state === "playing";
    const use = multiball.getSaucerUse();
    const running = multiball.getPhase() === "running";
    if (state !== "game-over") this.updateSuns(target, multiball, use, playing);
    else this.wasSunBlink = false;
    this.updateRays(target, multiball, use, playing, running);
    this.updateRelight(target, playing && running && use !== "jackpot");
    this.updateStar(target, multiball.firstLight, state, use);
  }

  /**
   * The star at the saucer (12-UI-SPEC, "Two looks for lit"): it blinks while a catch starts First
   * Light, glows while that has to wait, and is on from the catch to the end. The rank of the last
   * game stands at game over, and with it a First Light that is lit, so the state comes first here
   * too.
   */
  private updateStar(
    target: Float32Array,
    firstLight: LampFirstLight,
    state: GameState,
    use: SaucerUse,
  ): void {
    const starts = state === "playing" && use === "firstLight";
    const on = this.starBlink.isOn(starts, this.lampStep, this.goalStart());
    if (firstLight.isOn()) target[LAMP_FIRST_SAUCER] = 1;
    else if (starts) target[LAMP_FIRST_SAUCER] = on ? 1 : 0;
    else if (state !== "game-over" && firstLight.isLit()) {
      target[LAMP_FIRST_SAUCER] = LAMP_WAIT_LEVEL;
    }
  }

  /** `lampStep` when the goal of the running mission began to blink, or -1 while none blinks. */
  private goalStart(): number {
    return this.goal.length > 0 ? this.goalBlinkStart : -1;
  }

  /**
   * The suns: what is done for the lock, a lit lock, or a locked ball. The ball kept for First Light
   * is none. A lit lock blinks while a catch locks, and glows while playing when one does not. In a
   * tilt and in the tally, where nothing can be caught, it is steady at full light.
   */
  private updateSuns(
    target: Float32Array,
    multiball: LampMultiball,
    use: SaucerUse,
    playing: boolean,
  ): void {
    const blink = playing && use === "lock";
    if (blink && !this.wasSunBlink) this.sunBlinkStart = this.lampStep;
    this.wasSunBlink = blink;

    const locked = multiball.getPhase() === "locked" && !multiball.firstLight.isOn();
    if (locked || multiball.isLockLit()) {
      let level = 1;
      if (blink) level = this.isBlinkOn(this.sunBlinkStart) ? 1 : 0;
      else if (playing && !locked) level = LAMP_WAIT_LEVEL;
      target[LAMP_LOCK_LEFT] = level;
      target[LAMP_LOCK_RIGHT] = level;
    } else if (multiball.getLockProgress() > 0) {
      target[LAMP_LOCK_LEFT] = 1;
      target[LAMP_LOCK_RIGHT] = LAMP_LOCK_SHADOW_LEVEL;
    }
  }

  /**
   * The rays: a lit jackpot, the last chance for it, or the award of one that was paid. From the catch
   * to the end of First Light nothing of that: `addFirstLight()` lights them there.
   */
  private updateRays(
    target: Float32Array,
    multiball: LampMultiball,
    use: SaucerUse,
    playing: boolean,
    running: boolean,
  ): void {
    const lit = playing && use === "jackpot";
    const blink = lit && !running;
    if (blink && !this.wasRayBlink) this.rayBlinkStart = this.lampStep;
    this.wasRayBlink = blink;

    if (!playing || multiball.firstLight.isOn()) return;
    const paid = this.sinceAward(multiball) < 0;
    if (blink ? this.isBlinkOn(this.rayBlinkStart) : lit || paid) target[LAMP_JACKPOT] = 1;
  }

  /**
   * The orbit arrows while an orbit would light the jackpot again: both blink, whether or not a bat
   * touched a ball, and only the one of the lane that just paid stays on. They keep step with the
   * goal of a running mission (`JoiningBlink`).
   */
  private updateRelight(target: Float32Array, unlit: boolean): void {
    const level = this.arrowBlink.isOn(unlit, this.lampStep, this.goalStart()) ? 1 : 0;
    if (!unlit) return;
    target[LAMP_ORBIT_740] = level;
    target[LAMP_ORBIT_741] = level;
    if (this.orbitHeld) target[this.orbitHoldLamp] = 1;
  }

  /**
   * Post flourish age at the render point (fixed steps since the kickback,
   * plus `alpha` clamped to [0, 1]), or -1 when no flourish is showing.
   */
  postAge(alpha: number): number {
    if (this.postStart < 0) return -1;
    const n = this.lampStep - this.postStart;
    if (n >= POST_TOTAL_STEPS) return -1;
    const a = alpha > 0 ? (alpha < 1 ? alpha : 1) : 0;
    return n + a;
  }

  /**
   * How far the warning before an eject has come at the render point: 0 before it, 1 on the
   * step of the eject. The saucer's glow widens with it.
   */
  saucerSwell(alpha: number): number {
    const a = alpha > 0 ? (alpha < 1 ? alpha : 1) : 0;
    return this.prevSwell + (this.swell - this.prevSwell) * a;
  }

  /**
   * Level of `lamp` at the render point between the last two steps:
   * prev + (cur - prev) * alpha, alpha clamped to [0, 1]. 0 out of range.
   */
  level(lamp: number, alpha: number): number {
    if (!Number.isInteger(lamp) || lamp < 0 || lamp >= LAMP_COUNT) return 0;
    const a = alpha > 0 ? (alpha < 1 ? alpha : 1) : 0;
    const p = this.prev[lamp] ?? 0;
    const c = this.cur[lamp] ?? 0;
    return p + (c - p) * a;
  }
}

/**
 * The read side of the lamp clock (a `LampTracker` in production): levels, the post flourish
 * and the swell of the saucer's glow.
 */
export type LampReader = Pick<LampTracker, "level" | "postAge" | "saucerSwell">;
