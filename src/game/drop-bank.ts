/**
 * DropBank: the rules of the drop-target bank (plan 09-09, TARG-01, D-01, D-02).
 *
 * A pure module: no world, no clock, no random source. It knows which targets are up and
 * what a drop is worth. `TableTargets` listens for the hits, switches the targets in the
 * engine and awards the points. Targets are named by their index in the bank, 0 first:
 * - `isRealHit(contact)`: whether a contact with a standing target drops it;
 * - `drop(index)`: a standing target falls, and the call returns its points. A target that
 *   is down stays down and is worth nothing;
 * - `raise()`: every target stands again. Returns whether any had been down.
 *
 * Allocation-free after construction.
 */

import type { CollisionEvent } from "../physics/types";
import { TARGET_MAX_UP, TARGET_MIN_IMPULSE, TARGET_POINTS } from "./tuning";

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

export class DropBank {
  private readonly up: boolean[];
  private drops = 0;

  /** `count`: how many targets the bank has. All of them stand. */
  constructor(count: number) {
    this.up = Array.from({ length: count }, () => true);
  }

  /** Target `index` was hit. Returns its points, or 0 when it is not up. */
  drop(index: number): number {
    if (!this.isUp(index)) return 0;
    this.up[index] = false;
    this.drops++;
    return TARGET_POINTS;
  }

  /** Put every target up. Returns whether any was down. */
  raise(): boolean {
    let rose = false;
    for (let i = 0; i < this.up.length; i++) {
      if (this.up[i]) continue;
      this.up[i] = true;
      rose = true;
    }
    return rose;
  }

  /** Whether target `index` stands. False for an index the bank does not have. */
  isUp(index: number): boolean {
    return this.up[index] === true;
  }

  /** Targets dropped since construction. */
  getDropCount(): number {
    return this.drops;
  }
}
