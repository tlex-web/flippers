import { describe, expect, it } from "vitest";

import { BALL_RADIUS_M, ballMass } from "../physics/constants";
import type { Vec2 } from "../physics/types";
import { DROP_BANK_ELEMENTS } from "../table/spec";
import { DropBank, isRealHit, type DropPoints } from "./drop-bank";
import {
  BANK_CLEAR_POINTS,
  BANK_RESET_STEPS,
  SWEEP_CHAIN_STEPS,
  SWEEP_THREE_POINTS,
  SWEEP_TWO_POINTS,
  TARGET_MAX_UP,
  TARGET_MIN_IMPULSE,
  TARGET_MIN_SPEED,
  TARGET_POINTS,
} from "./tuning";

/**
 * The drop bank without a table (plan 09-09): what counts as a hit, which target is up,
 * what a drop pays, when the bank rises, and what makes a sweep.
 * How it is wired to contacts, points and the engine is in table-targets.test.ts.
 */

describe("the parts of the bank (D-01)", () => {
  it("are the guide and three targets at the planned places", () => {
    const target = (id: number, a: number) => ({
      id,
      kind: "target",
      path: [
        { x: 0, y: a },
        { x: 0.07, y: +(a + 0.02).toFixed(2) },
        { x: 0.07, y: +(a + 0.18).toFixed(2) },
        { x: 0, y: +(a + 0.2).toFixed(2) },
      ],
    });
    expect(DROP_BANK_ELEMENTS).toEqual([
      {
        id: 160,
        kind: "wall",
        path: [
          { x: 0, y: 1.8167 },
          { x: 0.07, y: 2.15 },
          { x: 0, y: 2.15 },
        ],
      },
      target(720, 2.18),
      target(721, 2.41),
      target(722, 2.64),
    ]);
  });
});

describe("isRealHit (D-02)", () => {
  /** The contact point on the front, and a ball beside it whose normal points up by `up`. */
  const POINT: Vec2 = { x: 0.07, y: 2.5 };
  const hit = (speed: number, up = 0) => ({
    normalImpulse: speed * ballMass(BALL_RADIUS_M),
    point: POINT,
    // y grows downward, so a normal that points up has a negative y.
    center: {
      x: POINT.x + BALL_RADIUS_M * Math.sqrt(1 - up * up),
      y: POINT.y - BALL_RADIUS_M * up,
    },
  });

  it("asks for 1.5 m/s into the face", () => {
    expect(TARGET_MIN_SPEED).toBe(1.5);
    expect(TARGET_MIN_IMPULSE).toBe(1.5 * ballMass(BALL_RADIUS_M));
    expect(isRealHit(hit(1.5))).toBe(true);
    expect(isRealHit(hit(1.49))).toBe(false);
    expect(isRealHit(hit(15))).toBe(true);
    expect(isRealHit(hit(0))).toBe(false);
  });

  it("asks for a normal that points up by at most 0.3", () => {
    expect(TARGET_MAX_UP).toBe(0.3);
    expect(isRealHit(hit(5, 0.29))).toBe(true);
    expect(isRealHit(hit(5, 0.31))).toBe(false);
    expect(isRealHit(hit(5, 0.96))).toBe(false); // the upper bevel
    expect(isRealHit(hit(5, 1))).toBe(false);
  });

  it("does not mind a normal that points down: a shot from the bat comes from below", () => {
    expect(isRealHit(hit(5, -0.31))).toBe(true);
  });

  it("is no hit when any number is NaN, or when the ball's center is the contact point", () => {
    const good = hit(5);
    expect(isRealHit({ ...good, normalImpulse: NaN })).toBe(false);
    expect(isRealHit({ ...good, point: { x: NaN, y: 2.5 } })).toBe(false);
    expect(isRealHit({ ...good, point: { x: 0.07, y: NaN } })).toBe(false);
    expect(isRealHit({ ...good, center: { x: NaN, y: 2.5 } })).toBe(false);
    expect(isRealHit({ ...good, center: { x: 0.17, y: NaN } })).toBe(false);
    expect(isRealHit({ ...good, center: POINT })).toBe(false);
  });
});

const states = (bank: DropBank) => [0, 1, 2].map((i) => bank.isUp(i));

/** The points of one drop without those of a sweep. */
const worth = ({ target, clear }: DropPoints): number => target + clear;

/** One fixed step with these drops in it, as `TableTargets` runs it. Returns whether it rose. */
function step(bank: DropBank, clear = true, ...drops: number[]): boolean {
  const rose = bank.tick(clear);
  for (const i of drops) bank.drop(i);
  return rose;
}

describe("DropBank: up and down", () => {
  it("starts with every target up, and a drop pays 1,500 once", () => {
    expect(TARGET_POINTS).toBe(1500);
    const bank = new DropBank(3);
    expect(states(bank)).toEqual([true, true, true]);
    expect(bank.drop(1)).toEqual({ target: 1500, clear: 0, sweep: 0 });
    expect(states(bank)).toEqual([true, false, true]);
    expect(bank.getDropCount()).toBe(1);
    // It stays down, and a target that is down cannot be dropped.
    expect(bank.drop(1)).toEqual({ target: 0, clear: 0, sweep: 0 });
    expect(bank.getDropCount()).toBe(1);
  });

  it("knows no target outside the bank", () => {
    const bank = new DropBank(3);
    for (const i of [-1, 3, NaN]) {
      expect(bank.isUp(i)).toBe(false);
      expect(worth(bank.drop(i))).toBe(0);
    }
    expect(bank.getDropCount()).toBe(0);
  });

  it("a bank without targets is never cleared and never rises", () => {
    const bank = new DropBank(0);
    for (let i = 0; i < 200; i++) expect(step(bank)).toBe(false);
    expect(bank.raise(true)).toBe(false);
    expect([bank.getClearCount(), bank.getRaiseCount()]).toEqual([0, 0]);
  });
});

describe("DropBank: clearing it (TARG-02, D-04)", () => {
  it.each([
    [0, 1, 2],
    [2, 1, 0],
    [1, 2, 0],
  ])("the third drop pays 12,000 on top, in the order %d, %d, %d", (a, b, c) => {
    expect(BANK_CLEAR_POINTS).toBe(12000);
    const bank = new DropBank(3);
    // The record is reused, so each result is read before the next drop.
    expect(worth(bank.drop(a))).toBe(1500);
    expect(worth(bank.drop(b))).toBe(1500);
    expect(bank.getClearCount()).toBe(0);
    expect(bank.drop(c)).toMatchObject({ target: 1500, clear: 12000 });
    expect(bank.getClearCount()).toBe(1);
  });

  it("rises on step end 90 after the clear, all three together, not on 89", () => {
    expect(BANK_RESET_STEPS).toBe(90);
    const bank = new DropBank(3);
    step(bank, true, 0, 1, 2);
    for (let n = 1; n <= 89; n++) {
      expect(step(bank), `step end ${n}`).toBe(false);
      expect(states(bank)).toEqual([false, false, false]);
    }
    expect(step(bank)).toBe(true);
    expect(states(bank)).toEqual([true, true, true]);
    expect(step(bank)).toBe(false); // 91: once only
    expect(bank.getRaiseCount()).toBe(1);
  });

  it("the second clear pays the same and rises again after 90 steps", () => {
    const bank = new DropBank(3);
    for (let round = 1; round <= 3; round++) {
      step(bank, true, 0, 1);
      expect(bank.drop(2)).toMatchObject({ target: 1500, clear: 12000 });
      for (let n = 1; n <= 89; n++) expect(step(bank)).toBe(false);
      expect(step(bank)).toBe(true);
      expect([bank.getClearCount(), bank.getRaiseCount()]).toEqual([round, round]);
    }
  });

  it("waits for a clear space without a limit, and rises on the first clear step end", () => {
    for (const blocked of [1, 10000]) {
      const bank = new DropBank(3);
      step(bank, false, 0, 1, 2);
      for (let n = 1; n < 90; n++) expect(step(bank, true)).toBe(false);
      for (let n = 0; n < blocked; n++) expect(step(bank, false)).toBe(false);
      expect(step(bank, true)).toBe(true);
    }
  });

  it("one or two fallen targets start no timer", () => {
    const bank = new DropBank(3);
    step(bank, true, 0);
    for (let n = 0; n < 10000; n++) expect(step(bank)).toBe(false);
    step(bank, true, 2);
    for (let n = 0; n < 10000; n++) expect(step(bank)).toBe(false);
    expect(states(bank)).toEqual([false, true, false]);
  });
});

describe("DropBank: raise(), for a new ball and the end of the game (D-05)", () => {
  it("raises whatever is down at once and cancels the timer", () => {
    for (const down of [[1], [0, 2], [0, 1, 2]]) {
      const bank = new DropBank(3);
      step(bank, true, ...down);
      expect(bank.raise(true)).toBe(true);
      expect(states(bank)).toEqual([true, true, true]);
      for (let n = 0; n < 200; n++) expect(step(bank)).toBe(false);
      expect(bank.getRaiseCount()).toBe(1);
    }
  });

  it("changes and counts nothing when all targets stand (idempotency)", () => {
    const bank = new DropBank(3);
    expect(bank.raise(true)).toBe(false);
    expect(bank.raise(false)).toBe(false);
    expect(bank.getRaiseCount()).toBe(0);
    expect(step(bank)).toBe(false);
  });

  it("with a ball in the way it leaves the bank waiting, the timer already spent", () => {
    for (const down of [[1], [0, 1, 2]]) {
      const bank = new DropBank(3);
      step(bank, true, ...down);
      expect(bank.raise(false)).toBe(false);
      expect(step(bank, false)).toBe(false);
      expect(bank.isUp(1)).toBe(false);
      expect(step(bank, true)).toBe(true);
      expect(states(bank)).toEqual([true, true, true]);
    }
  });
});

describe("DropBank: the age of the clear", () => {
  it("is 0 at the end of its own step, then counts, and is -1 once the ball is lost", () => {
    const bank = new DropBank(3);
    step(bank, true, 0, 1);
    step(bank);
    expect(bank.getClearAge()).toBe(-1);
    step(bank, true, 2);
    expect(bank.getClearAge()).toBe(0);
    for (let n = 1; n <= 200; n++) {
      step(bank);
      expect(bank.getClearAge()).toBe(n); // the rise does not end it
    }
    bank.endAges();
    expect(bank.getClearAge()).toBe(-1);
    step(bank);
    expect(bank.getClearAge()).toBe(-1);
    expect(bank.getClearCount()).toBe(1);
  });
});

describe("DropBank: a sweep, two or three targets with one shot (COMBO-02, D-06)", () => {
  /** Let `steps` steps go by, then drop target `index`. Returns what the sweep pays. */
  const after = (bank: DropBank, steps: number, index: number): number => {
    for (let n = 0; n < steps; n++) bank.tick(false);
    return bank.drop(index).sweep;
  };
  const record = (bank: DropBank) => [bank.getSweepCount(), bank.getLastSweepValue()];

  it("two drops 60 steps apart pay 5,000, 61 apart nothing", () => {
    expect([SWEEP_CHAIN_STEPS, SWEEP_TWO_POINTS]).toEqual([60, 5000]);
    const near = new DropBank(3);
    expect(after(near, 0, 0)).toBe(0);
    expect(after(near, 60, 1)).toBe(5000);
    expect(record(near)).toEqual([1, 5000]);
    const far = new DropBank(3);
    expect(after(far, 0, 0)).toBe(0);
    expect(after(far, 61, 1)).toBe(0);
    expect(record(far)).toEqual([0, 0]);
  });

  it("a drop that comes too late starts a new chain", () => {
    const bank = new DropBank(3);
    after(bank, 0, 0);
    expect(after(bank, 61, 1)).toBe(0);
    expect(after(bank, 60, 2)).toBe(5000);
    expect(record(bank)).toEqual([1, 5000]);
  });

  it("drops at steps 0, 40 and 95: 5,000 and 5,000 more, one sweep of 10,000", () => {
    expect(SWEEP_THREE_POINTS).toBe(10000);
    const bank = new DropBank(3);
    expect(after(bank, 0, 2)).toBe(0);
    expect(after(bank, 40, 0)).toBe(5000);
    expect(record(bank)).toEqual([1, 5000]);
    for (let n = 0; n < 55; n++) bank.tick(false);
    expect(bank.drop(1)).toEqual({ target: 1500, clear: 12000, sweep: 5000 });
    expect(record(bank)).toEqual([1, 10000]);
  });

  it("a new shot ends the chain", () => {
    const bank = new DropBank(3);
    after(bank, 0, 0);
    bank.newShot();
    expect(after(bank, 10, 1)).toBe(0);
    expect(after(bank, 10, 2)).toBe(5000);
  });

  it("a hit from before a bat touch counts for the shot it belonged to", () => {
    // Target 1 is hit, then a bat is touched, then target 0 is hit, all in one step. The
    // step's drops run in ascending order, so 0 comes first.
    const bank = new DropBank(3);
    const early = bank.getShot();
    bank.newShot();
    const late = bank.getShot();
    expect(bank.drop(0, late).sweep).toBe(0);
    expect(bank.drop(1, early).sweep).toBe(0);
    // The chain of the later shot is still open.
    for (let n = 0; n < 60; n++) bank.tick(false);
    expect(bank.drop(2, late).sweep).toBe(5000);
  });

  it("a hit that dropped nothing neither pays nor makes the chain longer", () => {
    const bank = new DropBank(3);
    after(bank, 0, 0);
    expect(after(bank, 50, 0)).toBe(0);
    expect(after(bank, 50, 1)).toBe(0); // 100 steps after the drop
  });

  it("tells the age of the last award, and forgets it with the ball", () => {
    const bank = new DropBank(3);
    after(bank, 0, 0);
    expect(bank.getSweepAge()).toBe(-1);
    after(bank, 5, 1);
    expect(bank.getSweepAge()).toBe(0);
    bank.tick(true);
    expect(bank.getSweepAge()).toBe(1);
    after(bank, 5, 2); // the sweep grows: a new award
    expect(bank.getSweepAge()).toBe(0);
    bank.endAges();
    bank.tick(true);
    expect(bank.getSweepAge()).toBe(-1);
    expect(record(bank)).toEqual([1, 10000]);
  });
});
