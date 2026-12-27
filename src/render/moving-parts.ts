/**
 * Moving parts of the table, for drawing (D-22): the spinner's plate (09-08, SPIN-01), the
 * drop targets (09-14, TARG-01) and the ball in the saucer (09-19, SCOOP-01).
 *
 * The plate has no motion of its own: it is drawn at the angle the rules count turns with,
 * between the last two fixed steps. Rest is half a turn, and a whole number is where a turn
 * counts (`Spinner`). Seen from above, a plate that turns about its long axis gets lower and
 * higher again, and shows its front and its back in turn.
 *
 * A drop target is up or down for the rules, from one step to the next. For the eye it slides
 * into the wall in `TARGET_DROP_STEPS` and out again in `TARGET_RISE_STEPS`: a view from
 * above has no "down". A pose is how far it stands out, 1 all the way and 0 in the wall.
 *
 * A ball in the saucer lies deeper than the playfield, so it is drawn a little smaller. It
 * sinks in within `HELD_BALL_STEPS` and comes up in as many. With two balls one can still rise
 * while the next one sinks, so each has its own way (11-14). Where it is drawn is the
 * renderer's part: at the center of the cup, from the first frame on.
 *
 * `MovingParts` holds what a frame cannot read from the rules, on the fixed-step clock like
 * `LampTracker`: call `update()` once per step, after the rules' part of it. That is how long
 * ago each target fell or rose, how far the held ball has sunk, and the outline that stands
 * for the spinner's motion under `prefers-reduced-motion`.
 *
 * Presentation only: it reads the rules and never writes them. Allocation-free after
 * construction, DOM-free and engine-free.
 */

import type { TableTargets } from "../game/table-targets";
import type { BallId } from "../physics/types";
import type { ResolvedElement } from "../table/resolve";
import { maxElementId } from "./flash";

/** What the drawing reads of the spinner: its angle after and before the last step (turns). */
export type SpinnerView = Pick<TableTargets, "getSpinnerAngle" | "getPreviousSpinnerAngle">;

/** What the drawing reads of the drop bank: which targets stand. */
export type BankView = Pick<TableTargets, "isTargetUp">;

/** Half the plate's height when it lies flat to the player (m, 09-UI-SPEC "3. Spinner"). */
export const PLATE_HALF_HEIGHT_M = 0.07;
/** Half the height of the plate seen edge-on (m): it never vanishes. */
export const PLATE_MIN_HALF_HEIGHT_M = 0.012;
/** Fixed steps the reduced-motion outline takes to fade once the plate stands still. */
export const SPIN_OUTLINE_FADE_STEPS = 15;

/** Fixed steps a hit target takes to slide into the wall (67 ms, 09-UI-SPEC "Motion Contract"). */
export const TARGET_DROP_STEPS = 8;
/** Fixed steps the bank takes to slide out again (100 ms). */
export const TARGET_RISE_STEPS = 12;

/** Size of a ball in the saucer, as a share of its own (09-UI-SPEC, "5. Saucer"). */
export const HELD_BALL_SCALE = 0.94;
/** Fixed steps it takes to sink in, and to come up again after the eject (50 ms). */
export const HELD_BALL_STEPS = 6;

const TAU = Math.PI * 2;

/** Clamp to [0, 1]; NaN becomes 0. */
function within(alpha: number): number {
  return alpha > 0 ? (alpha < 1 ? alpha : 1) : 0;
}

/**
 * The plate's angle at the render point (turns). A plain straight line between the two
 * steps: `lerpAngle` takes the shorter way round and would turn a fast plate backwards.
 */
export function spinnerAngleAt(spinner: SpinnerView, alpha: number): number {
  const previous = spinner.getPreviousSpinnerAngle();
  return previous + (spinner.getSpinnerAngle() - previous) * within(alpha);
}

/** Half the drawn height of the plate at an angle in turns (m). */
export function plateHalfHeight(turns: number): number {
  return Math.max(PLATE_MIN_HALF_HEIGHT_M, PLATE_HALF_HEIGHT_M * Math.abs(Math.cos(TAU * turns)));
}

/** Whether the front of the plate, the side with the coil lines, is up at an angle in turns. */
export function plateShowsFront(turns: number): boolean {
  return Math.cos(TAU * turns) < 0;
}

/** How far a target stands out `age` steps after the hit: slow to leave, then fast. */
export function targetDropPose(age: number): number {
  const t = within(age / TARGET_DROP_STEPS);
  return 1 - t * t;
}

/** How far a target stands out `age` steps into its rise: fast at first, no overshoot. */
export function targetRisePose(age: number): number {
  const left = 1 - within(age / TARGET_RISE_STEPS);
  return 1 - left * left;
}

/** The rules a `MovingParts` follows. */
type MovingRules = Pick<TableTargets, "isSpinnerMoving" | "isTargetUp" | "getHeldBallId">;

export class MovingParts {
  private readonly parts: MovingRules;
  /** Steps left of the outline's fade: all of them while the plate moves, 0 when dark. */
  private outlineLeft = 0;
  private previousOutlineLeft = 0;

  /** The drop targets of the table, and per element id what the last step knew of each. */
  private readonly targetIds: readonly number[];
  /** 1 while it stands for the rules. */
  private readonly up: Uint8Array;
  /** Steps since it fell or rose, counted as far as the longer way of the two. */
  private readonly age: Uint8Array;
  /** How far it stood out then: 1 before most drops, less for a target hit while it rises. */
  private readonly from: Float64Array;

  /** The last two balls of the saucer, or -1: one lies in it at most, the others left it. */
  private readonly cupBalls: BallId[] = [-1, -1];
  /** Steps each has sunk in: all of `HELD_BALL_STEPS` at the bottom, 0 when it is out. */
  private readonly sunk = [0, 0];
  private readonly previousSunk = [0, 0];

  /** `elements`: the resolved table, for the ids of its drop targets. */
  constructor(parts: MovingRules, elements: readonly ResolvedElement[]) {
    this.parts = parts;
    this.targetIds = elements.filter((el) => el.kind === "target").map((el) => el.id);
    const size = maxElementId(elements) + 1;
    this.up = new Uint8Array(size);
    this.age = new Uint8Array(size).fill(TARGET_RISE_STEPS);
    this.from = new Float64Array(size);
    for (const id of this.targetIds) this.up[id] = parts.isTargetUp(id) ? 1 : 0;
  }

  /** One fixed step. */
  update(): void {
    this.previousOutlineLeft = this.outlineLeft;
    if (this.parts.isSpinnerMoving()) this.outlineLeft = SPIN_OUTLINE_FADE_STEPS;
    else if (this.outlineLeft > 0) this.outlineLeft--;
    for (let i = 0; i < this.targetIds.length; i++) this.updateTarget(this.targetIds[i] ?? -1);
    this.updateCupBalls(this.parts.getHeldBallId());
  }

  /** One step of the balls of the saucer. A new one takes the place of the one that is up further. */
  private updateCupBalls(held: BallId): void {
    const { cupBalls, sunk, previousSunk } = this;
    if (held >= 0 && !cupBalls.includes(held)) {
      const i = (sunk[0] ?? 0) <= (sunk[1] ?? 0) ? 0 : 1;
      cupBalls[i] = held;
      sunk[i] = 0;
    }
    for (let i = 0; i < cupBalls.length; i++) {
      const now = sunk[i] ?? 0;
      previousSunk[i] = now;
      if (held >= 0 && cupBalls[i] === held) sunk[i] = Math.min(now + 1, HELD_BALL_STEPS);
      else if (now > 0) sunk[i] = now - 1;
    }
  }

  /** Drawn size of ball `id` at the render point, as a share of its own: 1 for any but the saucer's. */
  ballScale(id: BallId, alpha: number): number {
    const i = this.cupBalls.indexOf(id);
    if (i < 0) return 1;
    const previous = this.previousSunk[i] ?? 0;
    const sunk = previous + ((this.sunk[i] ?? 0) - previous) * within(alpha);
    return 1 - ((1 - HELD_BALL_SCALE) * sunk) / HELD_BALL_STEPS;
  }

  /** One step of target `id`. A change starts from the place it was last drawn at. */
  private updateTarget(id: number): void {
    const now = this.parts.isTargetUp(id) ? 1 : 0;
    if (now === this.up[id]) {
      const age = this.age[id] ?? 0;
      if (age < TARGET_RISE_STEPS) this.age[id] = age + 1;
      return;
    }
    this.from[id] = this.targetOut(id, 1);
    this.up[id] = now;
    this.age[id] = 0;
  }

  /**
   * How far drop target `id` stands out at the render point, in [0, 1]. The first frame after
   * the step of a hit has age `alpha`, as its flash has. 0 for an id that is no target.
   */
  targetOut(id: number, alpha: number): number {
    const age = (this.age[id] ?? 0) + within(alpha);
    const from = this.from[id] ?? 0;
    if (this.up[id] === 1) return from + (1 - from) * targetRisePose(age);
    return from * targetDropPose(age);
  }

  /** Level of the outline of a moving plate at the render point, in [0, 1]. */
  spinnerOutline(alpha: number): number {
    const previous = this.previousOutlineLeft;
    const left = previous + (this.outlineLeft - previous) * within(alpha);
    return left / SPIN_OUTLINE_FADE_STEPS;
  }
}

/** The read side of the moving parts (a `MovingParts` in production). */
export type MovingPartsReader = Pick<MovingParts, "spinnerOutline" | "targetOut" | "ballScale">;
