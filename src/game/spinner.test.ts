import { describe, expect, it } from "vitest";

import { Spinner } from "./spinner";
import {
  SPINNER_DECAY,
  SPINNER_MAX_SPEED,
  SPINNER_MIN_RATE,
  SPINNER_RATE_PER_SPEED,
  SPINNER_SETTLE_STEPS,
} from "./tuning";

/**
 * Spinner contracts (plan 09-05 Task 1, SPIN-01, D-08): the turns per crossing speed, a
 * second pass, and the plate coming to rest without a turn that did not count. Pure:
 * driven only by `cross()` and `step()`.
 */

/** Longer than any spin: at most 256 steps, then 30 to settle. */
const CAP_STEPS = 400;

/** Step the plate until it rests, and return the turns it made on the way. */
function runToRest(s: Spinner): number {
  let turns = 0;
  for (let i = 0; s.isMoving(); i++) {
    if (i >= CAP_STEPS) throw new Error(`the plate still moves after ${CAP_STEPS} steps`);
    turns += s.step();
  }
  return turns;
}

/** Step the plate until its rate is 0. It still has to settle then. */
function runToStop(s: Spinner): void {
  for (let i = 0; s.getRate() > 0; i++) {
    if (i >= CAP_STEPS) throw new Error(`the plate still turns after ${CAP_STEPS} steps`);
    s.step();
  }
}

/** The turns of one pass at `speed` on a plate at rest. */
function turnsOf(speed: number): number {
  const s = new Spinner();
  s.cross(speed);
  return runToRest(s);
}

/** The slowest pass that turns the plate at all (m/s): about 0.59. */
const SLOWEST = SPINNER_MIN_RATE / SPINNER_RATE_PER_SPEED;

describe("Spinner turns per crossing speed (D-08)", () => {
  it.each([
    [0.8, 0],
    [1.6, 1],
    [2.8, 2],
    [3.5, 3],
    [4.7, 4],
    [7, 6],
    [8.5, 7],
    [9.7, 9],
    [11.3, 10],
    [12.2, 11],
    [13, 12],
    [20, 12],
  ])("%d m/s gives %d turns", (speed, turns) => {
    expect(turnsOf(speed)).toBe(turns);
  });

  it("no speed gives more than 12 turns or keeps the plate turning for more than 256 steps", () => {
    for (let speed = 0; speed <= 40; speed += 0.05) {
      const s = new Spinner();
      s.cross(speed);
      let turns = 0;
      let steps = 0;
      while (s.getRate() > 0 && steps <= CAP_STEPS) {
        turns += s.step();
        steps++;
      }
      expect(turns, `turns at ${speed} m/s`).toBeLessThanOrEqual(12);
      expect(steps, `steps at ${speed} m/s`).toBeLessThanOrEqual(256);
    }
  });

  it("a pass below 0.8 turns per second does not move the plate, and one just above does", () => {
    const s = new Spinner();
    s.cross(SLOWEST * 0.999);
    expect(s.isMoving()).toBe(false);
    s.step();
    expect(s.getAngle()).toBe(0.5);
    s.cross(SLOWEST * 1.001);
    expect(s.isMoving()).toBe(true);
  });

  it("a speed of 0, below 0 or NaN does nothing, also while the plate turns", () => {
    const s = new Spinner();
    for (const speed of [0, -5, NaN]) s.cross(speed);
    expect(s.isMoving()).toBe(false);
    s.cross(5);
    const rate = s.getRate();
    for (const speed of [0, -5, NaN]) s.cross(speed);
    expect(s.getRate()).toBe(rate);
  });
});

describe("Spinner second pass (D-08)", () => {
  it("takes the higher rate and does not add to it", () => {
    const s = new Spinner();
    s.cross(5);
    for (let i = 0; i < 10; i++) s.step();
    const now = s.getRate();
    const angle = s.getAngle();
    s.cross(2); // slower than the plate turns now
    expect(s.getRate()).toBe(now);
    s.cross(8);
    expect(s.getRate()).toBe(SPINNER_RATE_PER_SPEED * 8);
    expect(s.getAngle()).toBe(angle); // a turning plate goes on from where it is
    s.cross(8);
    expect(s.getRate()).toBe(SPINNER_RATE_PER_SPEED * 8);
    s.cross(99);
    expect(s.getRate()).toBe(SPINNER_RATE_PER_SPEED * SPINNER_MAX_SPEED);
  });

  it("after the plate has come to rest it gives the same turns again", () => {
    const s = new Spinner();
    s.cross(7);
    expect(runToRest(s)).toBe(6);
    s.cross(7);
    expect(s.getAngle()).toBe(0.5);
    expect(runToRest(s)).toBe(6);
    expect(s.getTurns()).toBe(12);
  });

  it("while the plate settles it starts again from half a turn", () => {
    const s = new Spinner();
    s.cross(7);
    runToStop(s);
    for (let i = 0; i < 5; i++) s.step();
    expect(s.isMoving()).toBe(true);
    s.cross(7);
    expect(s.getAngle()).toBe(0.5);
    expect(runToRest(s)).toBe(6);
  });
});

describe("Spinner angle", () => {
  it("stands at 0.5 at rest, previous angle included", () => {
    const s = new Spinner();
    s.step();
    expect(s.getAngle()).toBe(0.5);
    expect(s.getPreviousAngle()).toBe(0.5);
    expect(s.getRate()).toBe(0);
  });

  it("advances by rate / 120 per step while the rate decays, and shows the angle before", () => {
    const s = new Spinner();
    s.cross(9.7);
    const rate = SPINNER_RATE_PER_SPEED * 9.7;
    s.step();
    expect(s.getPreviousAngle()).toBe(0.5);
    expect(s.getAngle()).toBeCloseTo(0.5 + rate / 120, 12);
    expect(s.getRate()).toBe(rate * SPINNER_DECAY);
    const angle = s.getAngle();
    s.step();
    expect(s.getPreviousAngle()).toBe(angle);
  });

  it("comes to rest at k + 0.5 in 30 steps and passes no whole number on the way", () => {
    for (let speed = SLOWEST * 1.001; speed <= 13; speed += 0.05) {
      const s = new Spinner();
      s.cross(speed);
      runToStop(s);
      const turn = Math.floor(s.getAngle());
      let settled = 0;
      while (s.isMoving() && settled <= SPINNER_SETTLE_STEPS) {
        if (s.step() !== 0 || Math.floor(s.getAngle()) !== turn) {
          expect.fail(`left turn ${turn} while settling after ${speed} m/s`);
        }
        settled++;
      }
      expect(settled).toBe(SPINNER_SETTLE_STEPS);
      expect(s.isMoving()).toBe(false);
      expect(s.getAngle()).toBe(turn + 0.5);
      expect(s.getTurns()).toBe(turn);
    }
  });
});
