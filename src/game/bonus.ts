/**
 * Bonus: the end-of-ball bonus counters, tally and tally schedule (plan 06-05,
 * PLSH-06, D-11, D-12, D-13), with the parts of Phase 9 and the multiplier of the rank
 * (plan 10-04, BONUS-01, 10 D-26, D-27).
 *
 * A pure module: no world, no clock, no random source. Time is the number of
 * elapsed fixed steps passed in by the caller, so a replay of the same switches
 * on the same steps gives the same tally and the same timing.
 *
 * Counters (D-11): `BonusCounters.count()` is fed from `RuleHooks.onSwitch`,
 * which `ReactiveElements` calls only for registered, live hits. A rollover adds
 * a rollover and, when it completed the bank of 3, a bank; a lane adds an
 * inlane; bumpers and slingshots never count. Targets, spinner turns and orbits
 * count only with `countParts`, because the recordings of the sets `v1.1` and
 * `v1.1-targets` play without them (10 D-34). The session resets the counters on
 * every serve, so they never carry between balls.
 *
 * Tally (D-11): `BonusTally.snapshot()` copies the counters into at most six
 * rows, in the order rollovers, inlanes, banks, targets, spins, orbits, keeping
 * only rows with n >= 1, each worth n * its unit. The total is their sum times the
 * multiplier, and it is both what the panel shows and what the session credits. A
 * tilted ball's tally is a forfeit (`markForfeit()`): zero rows, total 0 (D-13).
 *
 * Places: a multiplier of 2 or more has a row of its own under the item rows, the
 * rank row, which takes a turn in the schedule like them. `BonusTally.places` counts
 * it, and everything that times the tally goes by that one number. Without rows there
 * is no multiplier.
 *
 * Schedule (D-12, UI-SPEC tally timing), all closed-form in the elapsed steps:
 * - place i is revealed at elapsed `BONUS_ROW_STEPS * i` (`rowRevealed`), and TOTAL
 *   after the last one;
 * - the shown value of an item row is `round(value * min(1, (elapsed - 48 i) / 48))`, so it
 *   reaches the full value at `48 i + 48` (`rowShownValue`);
 * - the tally lasts `48 * places + BONUS_TOTAL_HOLD_STEPS`, or
 *   `BONUS_EMPTY_HOLD_STEPS` with no rows, or `TILT_FORFEIT_HOLD_STEPS` for a
 *   forfeit (`bonusDurationSteps`): 60 steps for none, 168 for one, 456 for seven.
 * A non-finite or negative elapsed reveals nothing and shows 0.
 *
 * Allocation-free after construction: the tally's arrays are preallocated at
 * length 6 and overwritten in place.
 */

import type { SwitchKind } from "./reactive-elements";
import {
  BONUS_BANK_UNIT,
  BONUS_EMPTY_HOLD_STEPS,
  BONUS_INLANE_UNIT,
  BONUS_ORBIT_UNIT,
  BONUS_ROLLOVER_UNIT,
  BONUS_ROW_STEPS,
  BONUS_SPIN_UNIT,
  BONUS_TARGET_UNIT,
  BONUS_TOTAL_HOLD_STEPS,
  TILT_FORFEIT_HOLD_STEPS,
} from "./tuning";

/** A tally row's kind, in display order. */
export type BonusRowKind = "rollovers" | "inlanes" | "banks" | "targets" | "spins" | "orbits";

/** The most item rows a tally can have (one per kind). */
export const BONUS_MAX_ROWS = 6;

/** The most places a tally can have: every item row and the rank row. */
export const BONUS_MAX_PLACES = BONUS_MAX_ROWS + 1;

/** Per-ball bonus counters, fed by the rule hook. */
export class BonusCounters {
  /** Rollover passes this ball. */
  rollovers = 0;
  /** Inlane passes this ball. */
  inlanes = 0;
  /** Completed banks of 3 rollovers this ball. */
  banks = 0;
  /** Drop targets hit this ball. */
  targets = 0;
  /** Scored spinner turns this ball. */
  spins = 0;
  /** Paid orbits this ball. */
  orbits = 0;

  /** Whether targets, spinner turns and orbits count. */
  private readonly countParts: boolean;

  constructor(countParts = false) {
    this.countParts = countParts;
  }

  /** Zero every counter (every serve and every new game). */
  reset(): void {
    this.rollovers = 0;
    this.inlanes = 0;
    this.banks = 0;
    this.targets = 0;
    this.spins = 0;
    this.orbits = 0;
  }

  /**
   * Count one live registered switch: a rollover (plus a bank when `bank` is
   * true, i.e. it completed the 3-lit bank), a lane, or with `countParts` a target, a
   * spinner turn or an orbit. Bumpers, slingshots and the saucer add nothing.
   */
  count(kind: SwitchKind, bank: boolean): void {
    switch (kind) {
      case "rollover":
        this.rollovers++;
        if (bank) this.banks++;
        return;
      case "lane":
        this.inlanes++;
        return;
      case "target":
        if (this.countParts) this.targets++;
        return;
      case "spinner":
        if (this.countParts) this.spins++;
        return;
      case "orbit":
        if (this.countParts) this.orbits++;
        return;
      case "bumper":
      case "slingshot":
      case "saucer":
        return;
    }
  }
}

/** One ball's itemized bonus, snapshotted from the counters on the drain. */
export class BonusTally {
  /** Number of included item rows (0..6); entries past it are stale. */
  rows = 0;
  /** Row kinds, in display order. */
  readonly kinds: BonusRowKind[] = ["rollovers", "inlanes", "banks", "targets", "spins", "orbits"];
  /** Row counts (n >= 1 for every included row). */
  readonly counts: number[] = [0, 0, 0, 0, 0, 0];
  /** Row values: count * unit, without the multiplier. */
  readonly values: number[] = [0, 0, 0, 0, 0, 0];
  /** What the sum of the rows is multiplied by: 1 without rows and for a forfeit. */
  multiplier = 1;
  /** Sum of the included row values, times the multiplier. */
  total = 0;
  /** Whether this tally is a tilt forfeit (no rows, total 0, D-13). */
  forfeit = false;

  /** Places in the schedule: the item rows, and one more for the rank row from x 2 on. */
  get places(): number {
    return this.multiplier > 1 ? this.rows + 1 : this.rows;
  }

  /**
   * Fill the rows from `c` in display order, only rows with n >= 1, each worth
   * n * its unit, then the total, multiplied by `multiplier`. Clears the forfeit
   * flag.
   */
  snapshot(c: BonusCounters, multiplier = 1): void {
    this.rows = 0;
    this.total = 0;
    this.forfeit = false;
    this.addRow("rollovers", c.rollovers, BONUS_ROLLOVER_UNIT);
    this.addRow("inlanes", c.inlanes, BONUS_INLANE_UNIT);
    this.addRow("banks", c.banks, BONUS_BANK_UNIT);
    this.addRow("targets", c.targets, BONUS_TARGET_UNIT);
    this.addRow("spins", c.spins, BONUS_SPIN_UNIT);
    this.addRow("orbits", c.orbits, BONUS_ORBIT_UNIT);
    this.multiplier = this.rows > 0 ? multiplier : 1;
    this.total *= this.multiplier;
  }

  /** Mark a tilt forfeit: zero rows, no multiplier, total 0 (D-13). */
  markForfeit(): void {
    this.rows = 0;
    this.multiplier = 1;
    this.total = 0;
    this.forfeit = true;
  }

  private addRow(kind: BonusRowKind, n: number, unit: number): void {
    if (!(n >= 1)) return;
    const i = this.rows;
    this.kinds[i] = kind;
    this.counts[i] = n;
    const value = n * unit;
    this.values[i] = value;
    this.total += value;
    this.rows = i + 1;
  }
}

/** Clamp a number of places to an integer in 0..BONUS_MAX_PLACES (non-finite: 0). */
function clampPlaces(places: number): number {
  if (!Number.isFinite(places) || places <= 0) return 0;
  return Math.min(BONUS_MAX_PLACES, Math.floor(places));
}

/**
 * How many fixed steps the tally holds the serve: `TILT_FORFEIT_HOLD_STEPS`
 * for a forfeit, `BONUS_EMPTY_HOLD_STEPS` with no rows, else
 * `BONUS_ROW_STEPS * places + BONUS_TOTAL_HOLD_STEPS` (at most 456). `places` is
 * `BonusTally.places`.
 */
export function bonusDurationSteps(places: number, forfeit: boolean): number {
  if (forfeit) return TILT_FORFEIT_HOLD_STEPS;
  const n = clampPlaces(places);
  if (n === 0) return BONUS_EMPTY_HOLD_STEPS;
  return BONUS_ROW_STEPS * n + BONUS_TOTAL_HOLD_STEPS;
}

/** Whether place `i` is revealed at `elapsed` steps: elapsed >= 48 i. */
export function rowRevealed(i: number, elapsed: number): boolean {
  if (!Number.isFinite(elapsed) || elapsed < 0) return false;
  if (!Number.isFinite(i) || i < 0) return false;
  return elapsed >= BONUS_ROW_STEPS * i;
}

/**
 * Row `i`'s shown value at `elapsed` steps: 0 until revealed, then
 * `round(value * min(1, (elapsed - 48 i) / 48))`. Non-finite input shows 0.
 */
export function rowShownValue(value: number, i: number, elapsed: number): number {
  if (!Number.isFinite(value) || !rowRevealed(i, elapsed)) return 0;
  const t = Math.min(1, (elapsed - BONUS_ROW_STEPS * i) / BONUS_ROW_STEPS);
  return Math.round(value * t);
}

/** How many of `places` places, the rank row included, are revealed at `elapsed` steps. */
export function revealedRowCount(places: number, elapsed: number): number {
  const n = clampPlaces(places);
  if (!Number.isFinite(elapsed) || elapsed < 0) return 0;
  return Math.min(n, Math.floor(elapsed / BONUS_ROW_STEPS) + 1);
}
