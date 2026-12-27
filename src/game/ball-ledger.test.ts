import { describe, it, expect } from "vitest";

import { BallLedger, LEDGER_PLACES } from "./ball-ledger";

/** A ledger with `ids` in play, in the order given. */
function ledgerOf(...ids: readonly number[]): BallLedger {
  const ledger = new BallLedger();
  for (const id of ids) ledger.add(id, "inPlay");
  return ledger;
}

/** The ids of the list, front to back. */
function idsOf(ledger: BallLedger): number[] {
  return Array.from({ length: ledger.size }, (_, i) => ledger.at(i));
}

/** Every drain that is waiting, in the order the ledger hands them out. */
function takeAll(ledger: BallLedger): number[] {
  const taken: number[] = [];
  for (let id = ledger.takeDrain(); id !== -1; id = ledger.takeDrain()) taken.push(id);
  return taken;
}

describe("BallLedger: ids and roles (D-20)", () => {
  it("starts empty and answers every question about a ball it does not hold", () => {
    const ledger = new BallLedger();
    expect(ledger.size).toBe(0);
    expect(ledger.at(0)).toBe(-1);
    expect(ledger.has(0)).toBe(false);
    expect(ledger.roleOf(0)).toBeNull();
    expect(ledger.firstWithRole("plunger")).toBe(-1);
    expect(ledger.takeDrain()).toBe(-1);
  });

  it("keeps the balls in the order they came, each with its role", () => {
    const ledger = new BallLedger();
    ledger.add(7, "plunger");
    ledger.add(3, "inPlay");
    expect(idsOf(ledger)).toEqual([7, 3]);
    expect(ledger.roleOf(7)).toBe("plunger");
    expect(ledger.roleOf(3)).toBe("inPlay");
    expect(ledger.at(2)).toBe(-1);
    expect(ledger.at(-1)).toBe(-1);
  });

  it("finds the first ball with a role, and follows a change of role", () => {
    const ledger = ledgerOf(5, 6);
    expect(ledger.firstWithRole("inPlay")).toBe(5);
    ledger.setRole(5, "plunger");
    expect(ledger.firstWithRole("inPlay")).toBe(6);
    expect(ledger.firstWithRole("plunger")).toBe(5);
    ledger.setRole(99, "plunger"); // not listed: nothing changes
    expect(idsOf(ledger)).toEqual([5, 6]);
  });

  it("a held ball is still on the list, with a role of its own (09-16)", () => {
    const ledger = ledgerOf(5, 6);
    ledger.setRole(5, "held");
    expect(ledger.roleOf(5)).toBe("held");
    expect(ledger.size).toBe(2);
    expect(ledger.firstWithRole("held")).toBe(5);
    expect(ledger.firstWithRole("inPlay")).toBe(6);
  });

  it("closes the gap when a ball goes, with the roles of the others kept", () => {
    const ledger = ledgerOf(1, 2, 3);
    ledger.setRole(3, "plunger");
    ledger.remove(2);
    ledger.remove(2); // gone already: nothing changes
    expect(idsOf(ledger)).toEqual([1, 3]);
    expect(ledger.has(2)).toBe(false);
    expect(ledger.roleOf(1)).toBe("inPlay");
    expect(ledger.roleOf(3)).toBe("plunger");
  });

  it("has four places: a fifth ball throws and the list stays as it was", () => {
    const ledger = ledgerOf(1, 2, 3, 4);
    expect(LEDGER_PLACES).toBe(4);
    expect(() => ledger.add(5, "inPlay")).toThrow("full");
    expect(idsOf(ledger)).toEqual([1, 2, 3, 4]);
    ledger.remove(1);
    ledger.add(5, "inPlay");
    expect(idsOf(ledger)).toEqual([2, 3, 4, 5]);
  });

  it("refuses a ball twice, and an id that would read as no ball", () => {
    const ledger = ledgerOf(1);
    expect(() => ledger.add(1, "plunger")).toThrow("ball 1");
    expect(() => ledger.add(-1, "plunger")).toThrow("ball -1");
    expect(ledger.roleOf(1)).toBe("inPlay");
    expect(ledger.size).toBe(1);
  });
});

describe("BallLedger: a ball that starts by itself (11 D-15)", () => {
  it("has a mark for each ball, set and taken away, and none for a ball it does not hold", () => {
    const ledger = ledgerOf(5, 6);
    expect([5, 6].map((id) => ledger.startsItself(id))).toEqual([false, false]);
    ledger.setStartsItself(6, true);
    ledger.setStartsItself(99, true);
    ledger.setStartsItself(-1, true);
    expect([5, 6, 99, -1].map((id) => ledger.startsItself(id))).toEqual([
      false,
      true,
      false,
      false,
    ]);
    ledger.setStartsItself(6, false);
    expect(ledger.startsItself(6)).toBe(false);
  });

  it("the mark moves up with its ball and goes with it: a new ball at that place has none", () => {
    const ledger = ledgerOf(1, 2, 3, 4);
    ledger.setStartsItself(1, true);
    ledger.setStartsItself(3, true);
    ledger.remove(1);
    expect(idsOf(ledger)).toEqual([2, 3, 4]);
    expect([2, 3, 4].map((id) => ledger.startsItself(id))).toEqual([false, true, false]);
    ledger.add(5, "plunger");
    expect(idsOf(ledger)).toEqual([2, 3, 4, 5]);
    expect(ledger.startsItself(5)).toBe(false);
  });
});

describe("BallLedger: drains (D-20)", () => {
  it("hands the drained balls out in ascending id, whatever the order of list and reports", () => {
    const ledger = ledgerOf(9, 4, 12, 6);
    for (const id of [12, 4, 9]) ledger.recordDrain(id);
    expect(takeAll(ledger)).toEqual([4, 9, 12]);
    expect(ledger.takeDrain()).toBe(-1);
    // Taking a drain does not take the ball off the list: that is the session's.
    expect(idsOf(ledger)).toEqual([9, 4, 12, 6]);
  });

  it("ignores a ball it does not hold, and a second report of the same ball", () => {
    const ledger = ledgerOf(1);
    ledger.recordDrain(2);
    ledger.recordDrain(-1);
    ledger.recordDrain(1);
    ledger.recordDrain(1);
    expect(takeAll(ledger)).toEqual([1]);
  });

  it("forgets the drain of a ball that goes, and never gives it to the ball that moves up", () => {
    const ledger = ledgerOf(1, 2, 3);
    ledger.recordDrain(1);
    ledger.recordDrain(3);
    ledger.remove(1);
    expect(takeAll(ledger)).toEqual([3]);
    ledger.add(4, "plunger");
    expect(takeAll(ledger)).toEqual([]);
  });
});

describe("BallLedger: what the ball search knows of each ball (11 D-28)", () => {
  it("counts still steps and kicks for each ball, and starts both at 0 for a new one", () => {
    const ledger = ledgerOf(1, 2);
    expect([1, 2, 3].map(() => ledger.addStillStep(1))).toEqual([1, 2, 3]);
    expect(ledger.addStillStep(2)).toBe(1);
    ledger.clearStillSteps(1);
    expect(ledger.addStillStep(1)).toBe(1);
    expect(ledger.addStillStep(2)).toBe(2);

    expect([1, 2, 3].map(() => ledger.takeSearchKick(1, 2))).toEqual([true, true, false]);
    expect(ledger.takeSearchKick(2, 2)).toBe(true);

    ledger.remove(1);
    expect(ledger.addStillStep(2), "ball 2 moved up with its count").toBe(3);
    ledger.add(3, "plunger"); // the record that ball 1 left
    expect(ledger.addStillStep(3)).toBe(1);
    expect([1, 2, 3].map(() => ledger.takeSearchKick(3, 2))).toEqual([true, true, false]);
  });

  it("tells the kicks of a ball, and forgets them and its still steps on request", () => {
    const ledger = ledgerOf(1, 2);
    for (const id of [1, 1, 2]) ledger.takeSearchKick(id, 2);
    ledger.addStillStep(1);
    expect([1, 2].map((id) => ledger.getSearchKicks(id))).toEqual([2, 1]);
    ledger.resetSearch(1);
    expect([1, 2].map((id) => ledger.getSearchKicks(id))).toEqual([0, 1]);
    expect(ledger.addStillStep(1)).toBe(1);
    expect(ledger.takeSearchKick(1, 1)).toBe(true);
  });

  it("hands out once that a ball is given up, and forgets it with the ball", () => {
    const ledger = ledgerOf(1, 2);
    ledger.giveUp(1);
    ledger.giveUp(2);
    expect([ledger.takeGivenUp(1), ledger.takeGivenUp(1)]).toEqual([true, false]);
    ledger.remove(2);
    ledger.add(3, "inPlay");
    expect(ledger.takeGivenUp(3)).toBe(false);
  });

  it("knows nothing of a ball it does not hold", () => {
    const ledger = ledgerOf(1);
    ledger.giveUp(9);
    ledger.clearStillSteps(9);
    ledger.resetSearch(9);
    expect(ledger.getSearchKicks(9)).toBe(0);
    expect(ledger.addStillStep(9)).toBe(0);
    expect(ledger.takeSearchKick(9, 2)).toBe(false);
    expect(ledger.takeGivenUp(9)).toBe(false);
  });
});
