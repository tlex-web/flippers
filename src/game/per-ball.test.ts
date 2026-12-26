import { describe, expect, it } from "vitest";

import type { BallId, BallState } from "../physics/types";
import { LEDGER_PLACES, NO_BALL } from "./ball-ledger";
import { PerBall } from "./per-ball";

/** Contracts of the numbers per ball (plan 11-03 Task 1, D-31). */

const ball = (id: BallId): BallState => ({ id, x: 0, y: 0, vx: 0, vy: 0, radius: 0.1, angle: 0 });

describe("PerBall (11 D-31)", () => {
  it("keeps a number for each of four balls, and `empty` for every other one", () => {
    const steps = new PerBall();
    expect(LEDGER_PLACES).toBe(4);
    for (const id of [7, 0, 3, 12]) steps.set(id, 100 + id);
    expect([7, 0, 3, 12].map((id) => steps.get(id))).toEqual([107, 100, 103, 112]);
    expect(steps.get(1)).toBe(0);
    steps.set(3, 5);
    expect([3, 12].map((id) => steps.get(id))).toEqual([5, 112]);
  });

  it("answers with the `empty` it was built with", () => {
    const shots = new PerBall(-1);
    expect(shots.get(0)).toBe(-1);
    shots.set(0, 0); // no entry with the default, but one here
    expect([shots.get(0), shots.any()]).toEqual([0, true]);
    shots.set(0, -1);
    expect([shots.get(0), shots.any()]).toEqual([-1, false]);
  });

  it("knows no number of NO_BALL, and does not take one", () => {
    const steps = new PerBall(9);
    steps.set(NO_BALL, 5);
    expect([steps.get(NO_BALL), steps.any()]).toEqual([9, false]);
    steps.set(1, 5);
    expect(steps.get(NO_BALL)).toBe(9);
  });

  it("uses a freed place again, and throws for a fifth ball instead of forgetting one", () => {
    const steps = new PerBall();
    for (const id of [1, 2, 3, 4]) steps.set(id, id);
    expect(() => steps.set(5, 5)).toThrow("ball 5");
    expect([1, 2, 3, 4, 5].map((id) => steps.get(id))).toEqual([1, 2, 3, 4, 0]);
    steps.set(4, 44); // has its place already
    steps.set(5, 0); // needs none
    steps.set(2, 0);
    steps.set(5, 5);
    expect([1, 2, 3, 4, 5].map((id) => steps.get(id))).toEqual([1, 0, 3, 44, 5]);
  });

  it("keep() frees the places of the balls that are gone, and no other", () => {
    const steps = new PerBall();
    for (const id of [1, 2, 3, 4]) steps.set(id, id);
    steps.keep([ball(9), ball(4), ball(2)]);
    expect([1, 2, 3, 4].map((id) => steps.get(id))).toEqual([0, 2, 0, 4]);
    steps.keep([]);
    expect(steps.any()).toBe(false);
  });

  it("clear() frees them all", () => {
    const steps = new PerBall();
    for (const id of [1, 2, 3, 4]) steps.set(id, id);
    steps.clear();
    expect([1, 2, 3, 4].map((id) => steps.get(id))).toEqual([0, 0, 0, 0]);
    expect(steps.any()).toBe(false);
  });

  it("1,000 rounds of set() and keep() with ever new balls leave no entry behind", () => {
    const steps = new PerBall();
    for (let id = 0; id < 4000; id += 4) {
      const four = [id, id + 1, id + 2, id + 3];
      for (const n of four) steps.set(n, n + 1);
      steps.keep(four.map(ball));
      expect(four.map((n) => steps.get(n))).toEqual(four.map((n) => n + 1));
      steps.keep([]);
    }
    expect(steps.any()).toBe(false);
  });
});
