/**
 * DropBank: the rules of the drop-target bank (plan 09-09, TARG-01, TARG-02, COMBO-02,
 * D-01 to D-06).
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
 * Sweep (D-06): each drop at most `SWEEP_CHAIN_STEPS` after the one before and of the same
 * shot makes the chain longer. A chain of two is worth 5,000 and one of three 10,000 in all.
 * Nobody knows at the second drop whether a third will fall, so each drop pays what the
 * chain is worth now minus what it has paid already. `newShot()` starts another shot: a bat
 * touch or a new ball. A hit that is dropped later in its step names its own shot.
 *
 * Allocation-free after construction.
 */

import type { CollisionEvent } from "../physics/types";
import {
  BANK_CLEAR_POINTS,
  BANK_RESET_STEPS,
  SWEEP_CHAIN_STEPS,
  SWEEP_THREE_POINTS,
  SWEEP_TWO_POINTS,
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
  /** For a sweep that this drop started or made longer: 0 without one. */
  readonly sweep: number;
}

/** What a sweep of `length` targets is worth in all. */
function sweepValue(length: number): number {
  if (length < 2) return 0;
  return length === 2 ? SWEEP_TWO_POINTS : SWEEP_THREE_POINTS;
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
  /** Number of the shot now on its way. It only rises. */
  private shot = 0;
  /** Targets in the latest chain, the shot it belongs to, and steps since its last drop. */
  private chain = 0;
  private chainShot = 0;
  private sinceDrop = 0;
  private sweeps = 0;
  private lastSweepValue = 0;
  /** Step ends since the latest sweep award of the ball in play, or -1. */
  private sweepAge = -1;
  /** Handed out by `drop()` and written anew by the next one. */
  private readonly points = { target: 0, clear: 0, sweep: 0 };

  /** `count`: how many targets the bank has. All of them stand. */
  constructor(count: number) {
    this.up = Array.from({ length: count }, () => true);
  }

  /** A bat touched the ball, or a new ball was served: later hits are of another shot. */
  newShot(): void {
    this.shot++;
  }

  /** The number of the shot now on its way, to keep with a hit until `drop()`. */
  getShot(): number {
    return this.shot;
  }

  /**
   * Target `index` was hit by shot `shot`, the present one by default. The result is reused:
   * read it before the next drop.
   */
  drop(index: number, shot: number = this.shot): DropPoints {
    const points = this.points;
    points.target = 0;
    points.clear = 0;
    points.sweep = 0;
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
    points.sweep = this.extendChain(shot);
    return points;
  }

  /** Add a drop of shot `shot` to the chain, or start a new one. Returns what that pays. */
  private extendChain(shot: number): number {
    // A hit from before the bat touch of this very step, handled after one from behind it.
    if (this.chain > 0 && shot < this.chainShot) return 0;
    const joins = this.chain > 0 && shot === this.chainShot && this.sinceDrop <= SWEEP_CHAIN_STEPS;
    this.chain = joins ? this.chain + 1 : 1;
    this.chainShot = shot;
    this.sinceDrop = 0;
    const value = sweepValue(this.chain);
    const award = value - sweepValue(this.chain - 1);
    if (award === 0) return 0;
    if (this.chain === 2) this.sweeps++;
    this.lastSweepValue = value;
    this.sweepAge = 0;
    return award;
  }

  /**
   * One fixed step, before its drops. `clear`: whether no ball is in the way. Returns
   * whether the bank rises now.
   */
  tick(clear: boolean): boolean {
    if (this.clearAge >= 0) this.clearAge++;
    if (this.sweepAge >= 0) this.sweepAge++;
    this.sinceDrop++;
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
    this.sweepAge = -1;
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

  /** Sweeps since construction. One that grows from two to three targets stays one. */
  getSweepCount(): number {
    return this.sweeps;
  }

  /** What the latest sweep is worth in all: 5000 or 10000, 0 before any. */
  getLastSweepValue(): number {
    return this.lastSweepValue;
  }

  /** Step ends since the latest sweep award: 0 at the end of its own step, -1 for none. */
  getSweepAge(): number {
    return this.sweepAge;
  }
}
