import { describe, it, expect } from "vitest";

import {
  BONUS_MAX_PLACES,
  BONUS_MAX_ROWS,
  BonusCounters,
  BonusTally,
  bonusDurationSteps,
  revealedRowCount,
  rowRevealed,
  rowShownValue,
} from "./bonus";
import {
  BONUS_BANK_UNIT,
  BONUS_ORBIT_UNIT,
  BONUS_ROLLOVER_UNIT,
  BONUS_ROW_STEPS,
  BONUS_SPIN_UNIT,
  BONUS_TARGET_UNIT,
  TILT_FORFEIT_HOLD_STEPS,
} from "./tuning";

/**
 * Bonus contracts (plan 06-05 Task 2, PLSH-06, D-11, D-12, D-13): the pure tally
 * schedule (durations, reveal and count-up edges, guards) and the per-ball
 * counters and their itemized snapshot. With 10-04: the parts of Phase 9 as rows of
 * their own and the multiplier of the rank (BONUS-01, 10 D-26, D-27).
 */

/** Counters with a count of 1 in the first `rows` rows. */
function countersWith(rows: number): BonusCounters {
  const c = new BonusCounters(true);
  const kinds = ["rollovers", "inlanes", "banks", "targets", "spins", "orbits"] as const;
  for (const kind of kinds.slice(0, rows)) c[kind] = 1;
  return c;
}

describe("bonusDurationSteps (D-12 tally timing)", () => {
  it.each([
    [0, 60],
    [1, 168],
    [2, 216],
    [3, 264],
    [4, 312],
    [5, 360],
    [6, 408],
    [7, 456],
  ])("%d places hold for %d steps", (places, steps) => {
    expect(bonusDurationSteps(places, false)).toBe(steps);
  });

  /** Steps for 0 to 6 rows: without a rank row, and with one from rank 2 on. */
  const AT_RANK_1 = [60, 168, 216, 264, 312, 360, 408];
  const FROM_RANK_2 = [60, 216, 264, 312, 360, 408, 456];
  const TABLE = [1, 2, 3, 4, 5].flatMap((rank) =>
    (rank === 1 ? AT_RANK_1 : FROM_RANK_2).map((steps, rows) => ({ rank, rows, steps })),
  );

  it("the table below has 35 rows", () => {
    expect(TABLE).toHaveLength(35);
  });

  it.each(TABLE)("rank $rank with $rows rows: $steps steps", ({ rank, rows, steps }) => {
    const t = new BonusTally();
    t.snapshot(countersWith(rows), rank);
    expect(t.rows).toBe(rows);
    expect(t.places).toBe(rows + (rank > 1 && rows > 0 ? 1 : 0));
    expect(bonusDurationSteps(t.places, t.forfeit)).toBe(steps);
  });

  it("a forfeit holds TILT_FORFEIT_HOLD_STEPS (120) whatever the rows", () => {
    for (const rows of [0, 1, 2, 3]) {
      expect(bonusDurationSteps(rows, true)).toBe(TILT_FORFEIT_HOLD_STEPS);
      expect(bonusDurationSteps(rows, true)).toBe(120);
    }
  });

  it("is at most 456 steps; out-of-range and non-finite places clamp", () => {
    expect([BONUS_MAX_ROWS, BONUS_MAX_PLACES]).toEqual([6, 7]);
    expect(bonusDurationSteps(8, false)).toBe(456);
    expect(bonusDurationSteps(-1, false)).toBe(60);
    expect(bonusDurationSteps(Number.NaN, false)).toBe(60);
  });
});

describe("rowRevealed / rowShownValue / revealedRowCount (D-12 schedule edges)", () => {
  it("row i is revealed at elapsed 48 i and not at 48 i - 1", () => {
    expect(rowRevealed(2, 95)).toBe(false);
    expect(rowRevealed(2, 96)).toBe(true);
    expect(rowRevealed(0, 0)).toBe(true);
    expect(rowRevealed(1, BONUS_ROW_STEPS - 1)).toBe(false);
    expect(rowRevealed(1, BONUS_ROW_STEPS)).toBe(true);
  });

  it("a row counts up linearly and reaches its full value at 48 i + 48", () => {
    expect(rowShownValue(3000, 0, 24)).toBe(1500);
    expect(rowShownValue(3000, 0, 48)).toBe(3000);
    expect(rowShownValue(3000, 0, 500)).toBe(3000);
    expect(rowShownValue(3000, 1, 47)).toBe(0);
    expect(rowShownValue(3000, 1, 48)).toBe(0);
    expect(rowShownValue(3000, 1, 72)).toBe(1500);
    expect(rowShownValue(3000, 1, 96)).toBe(3000);
  });

  it("the shown value is rounded to an integer", () => {
    expect(rowShownValue(1000, 0, 1)).toBe(21); // 1000 / 48 = 20.83
  });

  it("a NaN or negative elapsed shows 0 and reveals nothing", () => {
    for (const e of [Number.NaN, -1, Number.NEGATIVE_INFINITY]) {
      expect(rowShownValue(3000, 0, e)).toBe(0);
      expect(rowRevealed(0, e)).toBe(false);
      expect(revealedRowCount(3, e)).toBe(0);
    }
  });

  it("revealedRowCount: (3, 0) = 1, (3, 47) = 1, (3, 48) = 2, (3, 96) = 3, never more than rows", () => {
    expect(revealedRowCount(3, 0)).toBe(1);
    expect(revealedRowCount(3, 47)).toBe(1);
    expect(revealedRowCount(3, 48)).toBe(2);
    expect(revealedRowCount(3, 96)).toBe(3);
    expect(revealedRowCount(3, 1000)).toBe(3);
    expect(revealedRowCount(1, 1000)).toBe(1);
    expect(revealedRowCount(0, 1000)).toBe(0);
  });

  it("revealedRowCount: the seventh place, the rank row under six rows, comes at 288", () => {
    expect(revealedRowCount(7, 287)).toBe(6);
    expect(revealedRowCount(7, 288)).toBe(7);
    expect(revealedRowCount(8, 1000)).toBe(7);
  });
});

describe("BonusCounters and BonusTally (D-11 itemized rows)", () => {
  it("two rollovers with the third completing a bank give rollovers 3, banks 1", () => {
    const c = new BonusCounters();
    c.count("rollover", false);
    c.count("rollover", false);
    c.count("rollover", true);
    expect(c.rollovers).toBe(3);
    expect(c.banks).toBe(1);
    expect(c.inlanes).toBe(0);
  });

  it("the snapshot omits zero rows: ROLLOVERS x 3 = 3,000 and BANKS x 1 = 5,000, total 8,000", () => {
    const c = new BonusCounters();
    c.count("rollover", false);
    c.count("rollover", false);
    c.count("rollover", true);
    const t = new BonusTally();
    t.snapshot(c);
    expect(t.rows).toBe(2);
    expect(t.kinds.slice(0, t.rows)).toEqual(["rollovers", "banks"]);
    expect(t.counts.slice(0, t.rows)).toEqual([3, 1]);
    expect(t.values.slice(0, t.rows)).toEqual([3 * BONUS_ROLLOVER_UNIT, BONUS_BANK_UNIT]);
    expect(t.values.slice(0, t.rows)).toEqual([3000, 5000]);
    expect(t.total).toBe(8000);
    expect(t.forfeit).toBe(false);
  });

  it("rows keep the order ROLLOVERS, INLANES, BANKS", () => {
    const c = new BonusCounters();
    c.count("lane", false);
    c.count("rollover", true);
    const t = new BonusTally();
    t.snapshot(c);
    expect(t.rows).toBe(3);
    expect(t.kinds.slice(0, 3)).toEqual(["rollovers", "inlanes", "banks"]);
    expect(t.values.slice(0, 3)).toEqual([1000, 2000, 5000]);
    expect(t.total).toBe(8000);
  });

  it.each([
    ["bumper", true],
    ["slingshot", true],
    ["saucer", true],
    ["target", false],
    ["spinner", false],
    ["orbit", false],
  ] as const)(
    "%s switches never count, with the parts of the table counted: %s",
    (kind, countParts) => {
      const c = new BonusCounters(countParts);
      c.count(kind, true);
      c.count(kind, false);
      const t = new BonusTally();
      t.snapshot(c);
      expect(t.rows).toBe(0);
      expect(t.total).toBe(0);
    },
  );

  it("the parts of the table do not count unless asked for", () => {
    const c = new BonusCounters();
    c.count("target", false);
    c.count("spinner", false);
    c.count("orbit", false);
    expect([c.targets, c.spins, c.orbits]).toEqual([0, 0, 0]);
  });

  it("targets, spins and orbits are rows of their own behind the first three (10 D-27)", () => {
    const c = new BonusCounters(true);
    for (let i = 0; i < 24; i++) c.count("spinner", false);
    c.count("orbit", false);
    c.count("orbit", false);
    for (let i = 0; i < 3; i++) c.count("target", false);
    c.count("rollover", true);
    c.count("lane", false);
    const t = new BonusTally();
    t.snapshot(c);
    expect([BONUS_TARGET_UNIT, BONUS_SPIN_UNIT, BONUS_ORBIT_UNIT]).toEqual([1000, 100, 2000]);
    expect(t.rows).toBe(6);
    expect(t.kinds).toEqual(["rollovers", "inlanes", "banks", "targets", "spins", "orbits"]);
    expect(t.counts).toEqual([1, 1, 1, 3, 24, 2]);
    expect(t.values).toEqual([1000, 2000, 5000, 3000, 2400, 4000]);
    expect(t.total).toBe(17400);
  });

  it("reset zeroes every counter and goes on counting the same kinds", () => {
    const c = new BonusCounters(true);
    for (const kind of ["rollover", "lane", "target", "spinner", "orbit"] as const) {
      c.count(kind, true);
    }
    const all = (): number[] => [c.rollovers, c.inlanes, c.banks, c.targets, c.spins, c.orbits];
    expect(all()).toEqual([1, 1, 1, 1, 1, 1]);
    c.reset();
    expect(all()).toEqual([0, 0, 0, 0, 0, 0]);
    c.count("target", false);
    expect(c.targets).toBe(1);
  });

  it("a forfeit has zero rows and total 0; the next snapshot clears it; the arrays are reused", () => {
    const c = new BonusCounters();
    c.count("rollover", false);
    const t = new BonusTally();
    const { kinds, counts, values } = t;
    t.snapshot(c);
    t.markForfeit();
    expect(t.forfeit).toBe(true);
    expect(t.rows).toBe(0);
    expect(t.total).toBe(0);
    t.snapshot(c);
    expect(t.forfeit).toBe(false);
    expect(t.total).toBe(1000);
    expect(t.kinds).toBe(kinds);
    expect(t.counts).toBe(counts);
    expect(t.values).toBe(values);
    expect([t.kinds.length, t.counts.length, t.values.length]).toEqual([6, 6, 6]);
  });
});

describe("BonusTally: the multiplier of the rank (BONUS-01, 10 D-26)", () => {
  it.each([1, 2, 3, 4, 5])(
    "x %i goes over the sum of the rows, not over the rows",
    (multiplier) => {
      const t = new BonusTally();
      t.snapshot(countersWith(6), multiplier);
      expect(t.values).toEqual([1000, 2000, 5000, 1000, 100, 2000]);
      expect(t.multiplier).toBe(multiplier);
      expect(t.total).toBe(11_100 * multiplier);
    },
  );

  it("is 1 without rows, after a forfeit, and when nobody gives one", () => {
    const t = new BonusTally();
    t.snapshot(countersWith(0), 5);
    expect([t.multiplier, t.places, t.total]).toEqual([1, 0, 0]);
    t.snapshot(countersWith(2), 5);
    expect([t.multiplier, t.places, t.total]).toEqual([5, 3, 15_000]);
    t.markForfeit();
    expect([t.multiplier, t.places, t.total]).toEqual([1, 0, 0]);
    t.snapshot(countersWith(2), 5);
    t.snapshot(countersWith(2));
    expect([t.multiplier, t.places, t.total]).toEqual([1, 2, 3000]);
  });
});
