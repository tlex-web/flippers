import { describe, expect, it } from "vitest";

import { Saucer, type SaucerEvent } from "./saucer";
import { SAUCER_HOLD_STEPS, SAUCER_WARN_STEPS } from "./tuning";

/**
 * Saucer contracts (plan 09-16 Task 1, SCOOP-01, D-16): the countdown from the catch to the
 * eject, its warning, and the wait until the ball sent off has left. Pure: driven only by
 * `catch()`, `tick()` and `left()`.
 */

/** What each of `steps` ticks reports, by the number of the tick (1 is the first). */
function events(s: Saucer, steps: number): (readonly [number, SaucerEvent])[] {
  return Array.from({ length: steps }, (_, i) => [i + 1, s.tick()] as const).filter(
    ([, event]) => event !== "none",
  );
}

const shipped = (): Saucer => new Saucer(SAUCER_HOLD_STEPS, SAUCER_WARN_STEPS);

describe("Saucer: the hold (D-16)", () => {
  it("lasts 120 steps, with the warning in the middle", () => {
    expect([SAUCER_HOLD_STEPS, SAUCER_WARN_STEPS]).toEqual([120, 60]);
    const s = shipped();
    s.catch(7);
    expect(s.getHoldLeft()).toBe(120);
    expect(events(s, 400)).toEqual([
      [60, "warn"],
      [120, "eject"],
    ]);
  });

  it("holds the ball up to the tick that ejects it", () => {
    const s = shipped();
    s.catch(7);
    for (let i = 1; i <= 119; i++) {
      s.tick();
      expect(s.getHeldBallId(), `tick ${i}`).toBe(7);
      expect(s.getHoldLeft()).toBe(120 - i);
    }
    s.tick();
    expect(s.isHolding()).toBe(false);
    expect(s.getHeldBallId()).toBe(-1);
    expect(s.getHoldLeft()).toBe(0);
  });

  it.each([
    [300, 60, 240],
    [90, 30, 60],
    [2, 1, 1],
  ])("its length is a parameter: %d steps with the last %d warned", (hold, warn, warnAt) => {
    const s = new Saucer(hold, warn);
    s.catch(1);
    expect(events(s, hold + 10)).toEqual([
      [warnAt, "warn"],
      [hold, "eject"],
    ]);
  });

  it.each([
    [0, 0],
    [120, 0],
    [120, 120],
    [120, 121],
    [1.5, 1],
    [120, 0.5],
    [NaN, 60],
    [Infinity, 60],
  ])("refuses a hold of %d with a warning of %d", (hold, warn) => {
    expect(() => new Saucer(hold, warn)).toThrow(RangeError);
  });

  it("can be made longer for one catch, and the next one has the old length (10 D-05)", () => {
    const s = shipped();
    s.catch(7);
    s.extendHold(180);
    expect(s.getHoldLeft()).toBe(180);
    expect(events(s, 400)).toEqual([
      [120, "warn"],
      [180, "eject"],
    ]);
    s.left();
    s.catch(7);
    expect(s.getHoldLeft()).toBe(120);
  });

  it("extendHold does nothing with an empty cup", () => {
    const s = shipped();
    s.extendHold(180);
    expect([s.isHolding(), s.getHoldLeft()]).toEqual([false, 0]);
    expect(events(s, 400)).toEqual([]);
    s.catch(7);
    expect(s.getHoldLeft()).toBe(120);
  });

  it.each([0, -180, 59, 60, 180.5, NaN, Infinity])(
    "extendHold refuses %d steps with a warning of 60, and changes nothing",
    (steps) => {
      const s = shipped();
      s.catch(7);
      expect(() => s.extendHold(steps)).toThrow(RangeError);
      expect(s.getHoldLeft()).toBe(120);
      s.extendHold(61);
      expect(s.getHoldLeft()).toBe(61);
    },
  );

  it("releaseSoon does nothing to a hold with an end: 120 stays 120 (11 D-11)", () => {
    const s = shipped();
    s.releaseSoon();
    expect([s.isHolding(), s.getHoldLeft()]).toEqual([false, 0]);
    s.catch(7);
    s.releaseSoon();
    expect(s.getHoldLeft()).toBe(120);
    expect(events(s, 30)).toEqual([]);
    s.releaseSoon();
    expect(s.getHoldLeft()).toBe(90);
    // The numbers go on from tick 30.
    expect(events(s, 400)).toEqual([
      [30, "warn"],
      [90, "eject"],
    ]);
  });

  it("an empty cup counts nothing", () => {
    const s = shipped();
    expect(events(s, 500)).toEqual([]);
    expect([s.isHolding(), s.getHeldBallId(), s.getHoldLeft()]).toEqual([false, -1, 0]);
    expect([s.getCatchCount(), s.getWarnCount(), s.getEjectCount()]).toEqual([0, 0, 0]);
  });
});

describe("Saucer: a hold without an end (11 D-08, D-11)", () => {
  function heldOpen(): Saucer {
    const s = shipped();
    s.catch(7);
    s.holdOpen();
    return s;
  }

  it("reports nothing, keeps the ball and stands at the whole hold", () => {
    const s = heldOpen();
    expect(events(s, 7200)).toEqual([]);
    expect([s.getHeldBallId(), s.getHoldLeft()]).toEqual([7, 120]);
    expect([s.canCatch(7), s.canCatch(8)]).toEqual([false, false]);
    expect([s.getWarnCount(), s.getEjectCount()]).toEqual([0, 0]);
  });

  it.each([0, 1, 59, 60, 61, 1000])(
    "ended after %d steps, it warns on the next tick and sends the ball off 60 later",
    (steps) => {
      const s = heldOpen();
      events(s, steps);
      s.releaseSoon();
      expect(events(s, 400)).toEqual([
        [1, "warn"],
        [61, "eject"],
      ]);
      expect([s.getAwaitedBallId(), s.getWarnCount(), s.getEjectCount()]).toEqual([7, 1, 1]);
    },
  );

  it("ending it again on every step changes nothing", () => {
    const s = heldOpen();
    const seen: number[] = [];
    for (let i = 1; i <= 100; i++) {
      s.releaseSoon();
      if (s.tick() !== "none") seen.push(i);
    }
    expect(seen).toEqual([1, 61]);
  });

  it("lasts for one catch, and an empty cup has none", () => {
    const s = shipped();
    s.holdOpen();
    s.catch(7);
    expect(events(s, 120)).toHaveLength(2);
    const open = heldOpen();
    open.releaseSoon();
    events(open, 61);
    open.catch(8);
    expect(events(open, 120)).toEqual([
      [60, "warn"],
      [120, "eject"],
    ]);
  });
});

describe("Saucer: which ball it catches (T-09-29)", () => {
  it("catches any ball while empty, and none while it holds one", () => {
    const s = shipped();
    expect(s.canCatch(1)).toBe(true);
    s.catch(1);
    expect(s.canCatch(1)).toBe(false);
    expect(s.canCatch(2)).toBe(false);
    s.catch(2); // refused: the first ball stays
    expect(s.getHeldBallId()).toBe(1);
    expect(s.getCatchCount()).toBe(1);
  });

  it("ignores the ball it sent off until that has left, and no other one", () => {
    const s = shipped();
    s.catch(1);
    events(s, 120);
    expect(s.getAwaitedBallId()).toBe(1);
    expect(s.canCatch(1)).toBe(false);
    expect(s.canCatch(2)).toBe(true);
    s.catch(1);
    expect(s.isHolding()).toBe(false);
    s.left();
    expect(s.getAwaitedBallId()).toBe(-1);
    expect(s.canCatch(1)).toBe(true);
  });

  it("counts each catch, warning and eject", () => {
    const s = shipped();
    for (let round = 1; round <= 3; round++) {
      s.catch(1);
      expect(s.getCatchCount()).toBe(round);
      events(s, 60);
      expect([s.getWarnCount(), s.getEjectCount()]).toEqual([round, round - 1]);
      events(s, 60);
      expect(s.getEjectCount()).toBe(round);
      s.left();
    }
  });
});
