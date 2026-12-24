/**
 * Moving parts of the table, for drawing (09-08, SPIN-01, D-22). So far the spinner's plate.
 *
 * The plate has no motion of its own: it is drawn at the angle the rules count turns with,
 * between the last two fixed steps. Rest is half a turn, and a whole number is where a turn
 * counts (`Spinner`). Seen from above, a plate that turns about its long axis gets lower and
 * higher again, and shows its front and its back in turn.
 *
 * `MovingParts` holds what a frame cannot read from the rules, on the fixed-step clock like
 * `LampTracker`: call `update()` once per step, after the rules' part of it. Today that is
 * the outline that stands for the motion under `prefers-reduced-motion`.
 *
 * Presentation only: it reads the rules and never writes them. Allocation-free after
 * construction, DOM-free and engine-free.
 */

import type { TableTargets } from "../game/table-targets";

/** What the drawing reads of the spinner: its angle after and before the last step (turns). */
export type SpinnerView = Pick<TableTargets, "getSpinnerAngle" | "getPreviousSpinnerAngle">;

/** Half the plate's height when it lies flat to the player (m, 09-UI-SPEC "3. Spinner"). */
export const PLATE_HALF_HEIGHT_M = 0.07;
/** Half the height of the plate seen edge-on (m): it never vanishes. */
export const PLATE_MIN_HALF_HEIGHT_M = 0.012;
/** Fixed steps the reduced-motion outline takes to fade once the plate stands still. */
export const SPIN_OUTLINE_FADE_STEPS = 15;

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

export class MovingParts {
  private readonly parts: Pick<TableTargets, "isSpinnerMoving">;
  /** Steps left of the outline's fade: all of them while the plate moves, 0 when dark. */
  private outlineLeft = 0;
  private previousOutlineLeft = 0;

  constructor(parts: Pick<TableTargets, "isSpinnerMoving">) {
    this.parts = parts;
  }

  /** One fixed step. */
  update(): void {
    this.previousOutlineLeft = this.outlineLeft;
    if (this.parts.isSpinnerMoving()) this.outlineLeft = SPIN_OUTLINE_FADE_STEPS;
    else if (this.outlineLeft > 0) this.outlineLeft--;
  }

  /** Level of the outline of a moving plate at the render point, in [0, 1]. */
  spinnerOutline(alpha: number): number {
    const previous = this.previousOutlineLeft;
    const left = previous + (this.outlineLeft - previous) * within(alpha);
    return left / SPIN_OUTLINE_FADE_STEPS;
  }
}

/** The read side of the moving parts (a `MovingParts` in production). */
export type MovingPartsReader = Pick<MovingParts, "spinnerOutline">;
