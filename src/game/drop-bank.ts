/**
 * DropBank: the rules of the drop-target bank (plan 09-09, TARG-01, TARG-02, D-01 to D-05).
 *
 * A pure module: no world, no clock, no random source. It knows which targets are up and
 * what a drop is worth. `TableTargets` listens for the hits, switches the targets in the
 * engine and awards the points. Targets are named by their index in the bank, 0 first:
 * - `isRealHit(contact)`: whether a contact with a standing target drops it;
 * - `drop(index)`: a standing target falls, and the call returns its points. The last one
 *   pays for the cleared bank too, every time the same (D-04). A target that is down stays
 *   down and is worth nothing;
 * - `tick(clear)`: one fixed step, before the drops of that step. A cleared bank rises as a
 *   whole on tick `BANK_RESET_STEPS` after the clear. While a ball is in the way it waits,
 *   for as long as that takes (D-05);
 * - `raise(clear)`: a new ball or the end of the game raises whatever is down at once, or as
 *   soon as no ball is in the way.
 *
 * With one or two targets down nothing runs: they stay down until the ball is lost.
 *
 * Allocation-free after construction.
 */

import type { CollisionEvent } from "../physics/types";
import {
  BANK_CLEAR_POINTS,
  BANK_RESET_STEPS,
  TARGET_MAX_UP,
  TARGET_MIN_IMPULSE,
  TARGET_POINTS,
} from "./tuning";

/**
 * Whether a contact with a standing target is a real hit on its front (D-02): hard enough,
 * and with a normal that hardly points up. The normal runs from the contact point to the
 * ball's center. A ball that rolls down the wall is too soft, one that falls on the upper
 * bevel meets a normal that points up. NaN anywhere is no hit.
 */
export function isRealHit(
  contact: Pick<CollisionEvent, "normalImpulse" | "point" | "center">,
): boolean {
  if (!(contact.normalImpulse >= TARGET_MIN_IMPULSE)) return false;
  const nx = contact.center.x - contact.point.x;
  const ny = contact.center.y - contact.point.y;
  // y grows downward, so up is negative.
  return -ny / Math.hypot(nx, ny) <= TARGET_MAX_UP;
}

/** What one drop is worth, part by part, in the order in which the parts are paid. */
export interface DropPoints {
  /** For the target itself: 0 when it was not up. */
  readonly target: number;
  /** For clearing the bank: 0 unless this was the last standing target. */
  readonly clear: number;
}

export class DropBank {
  private readonly up: boolean[];
  /** Steps left until the bank may rise: 0 while it waits for a clear space, -1 when idle. */
  private wait = -1;
  private drops = 0;
  private clears = 0;
  private raises = 0;
  /** Step ends since the latest clear of the ball in play, or -1. */
  private clearAge = -1;
  /** Handed out by `drop()` and written anew by the next one. */
  private readonly points = { target: 0, clear: 0 };

  /** `count`: how many targets the bank has. All of them stand. */
  constructor(count: number) {
    this.up = Array.from({ length: count }, () => true);
  }

  /** Target `index` was hit. The result is reused: read it before the next drop. */
  drop(index: number): DropPoints {
    const points = this.points;
    points.target = 0;
    points.clear = 0;
    if (!this.isUp(index)) return points;
    this.up[index] = false;
    this.drops++;
    points.target = TARGET_POINTS;
    if (!this.up.includes(true)) {
      points.clear = BANK_CLEAR_POINTS;
      this.clears++;
      this.clearAge = 0;
      this.wait = BANK_RESET_STEPS;
    }
    return points;
  }

  /**
   * One fixed step, before its drops. `clear`: whether no ball is in the way. Returns
   * whether the bank rises now.
   */
  tick(clear: boolean): boolean {
    if (this.clearAge >= 0) this.clearAge++;
    if (this.wait > 0) this.wait--;
    return this.riseIfDue(clear);
  }

  /**
   * Raise whatever is down now and forget the timer. With a ball in the way (`clear` false)
   * the bank rises on the first `tick(true)` instead. Returns whether it rises now: never
   * when all targets stand.
   */
  raise(clear: boolean): boolean {
    if (!this.up.includes(false)) return false;
    this.wait = 0;
    return this.riseIfDue(clear);
  }

  private riseIfDue(clear: boolean): boolean {
    if (this.wait !== 0 || !clear) return false;
    this.wait = -1;
    this.up.fill(true);
    this.raises++;
    return true;
  }

  /** The ball in play is lost: what it did has no age any more. */
  endAges(): void {
    this.clearAge = -1;
  }

  /** Whether target `index` stands. False for an index the bank does not have. */
  isUp(index: number): boolean {
    return this.up[index] === true;
  }

  /** Targets dropped since construction. */
  getDropCount(): number {
    return this.drops;
  }

  /** Times the whole bank was down since construction. */
  getClearCount(): number {
    return this.clears;
  }

  /** Step ends since the latest clear: 0 at the end of its own step, -1 for none. */
  getClearAge(): number {
    return this.clearAge;
  }

  /** Times the bank rose since construction, for whatever reason. */
  getRaiseCount(): number {
    return this.raises;
  }
}
