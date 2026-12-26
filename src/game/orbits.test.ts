import { describe, expect, it } from "vitest";

import type { BallId, BallState } from "../physics/types";
import { NO_BALL } from "./ball-ledger";
import { Orbits } from "./orbits";

/**
 * Orbits contracts (plan 09-06 Task 2, ORB-01, D-11): an upward pass pays only after a bat
 * touch with no bumper or sling hit since, and once per touch. Each ball has a touch of its
 * own (plan 11-03 Task 1, D-31). Pure: which way a ball went and whether the game is live is
 * for `TableTargets`.
 */

const LEFT = 740;
const RIGHT = 741;

/** Two balls of one table. */
const A: BallId = 0;
const B: BallId = 1;

/** The module after one bat touch of each of these balls. */
function batted(...balls: BallId[]): Orbits {
  const o = new Orbits();
  for (const ball of balls) o.onBat(ball);
  return o;
}

describe("Orbits (ORB-01, D-11)", () => {
  it("pays nothing before a bat has touched the ball", () => {
    const o = new Orbits();
    expect(o.isLit()).toBe(false);
    expect(o.pass(RIGHT, A)).toBe(false);
    expect(o.getCount()).toBe(0);
    expect(o.getLastId()).toBe(-1);
  });

  it("pays once per bat touch, on either side", () => {
    const o = batted(A);
    expect(o.isLit()).toBe(true);
    expect(o.pass(LEFT, A)).toBe(true);
    expect(o.isLit()).toBe(false);
    expect(o.pass(LEFT, A)).toBe(false);
    expect(o.pass(RIGHT, A)).toBe(false);
    o.onBat(A);
    expect(o.pass(RIGHT, A)).toBe(true);
    expect(o.getCount()).toBe(2);
  });

  it("two touches before a pass still pay once", () => {
    const o = batted(A, A);
    expect(o.pass(LEFT, A)).toBe(true);
    expect(o.pass(LEFT, A)).toBe(false);
  });

  it("pays nothing after a kick, until a bat touches the ball again", () => {
    const o = batted(A);
    o.onKick(A);
    expect(o.isLit()).toBe(false);
    expect(o.pass(LEFT, A)).toBe(false);
    o.onBat(A);
    expect(o.pass(LEFT, A)).toBe(true);
  });

  it("reset() forgets the touch and keeps the count and the last lane", () => {
    const o = batted(A);
    o.pass(RIGHT, A);
    o.onBat(A);
    o.reset(A);
    expect(o.pass(LEFT, A)).toBe(false);
    expect(o.getCount()).toBe(1);
    expect(o.getLastId()).toBe(RIGHT);
  });
});

describe("Orbits: each ball has a bat touch of its own (11 D-31)", () => {
  it.each(["onKick", "reset"] as const)("%s() of one ball leaves the other one its shot", (end) => {
    const o = batted(A, B);
    o[end](B);
    expect(o.isLit()).toBe(true);
    expect(o.pass(LEFT, B)).toBe(false);
    expect(o.pass(LEFT, A)).toBe(true);
    expect(o.isLit()).toBe(false);
  });

  it("each ball is paid for its own touch, and the lamp is lit until the last one is", () => {
    const o = batted(A, B);
    expect(o.pass(RIGHT, B)).toBe(true);
    expect(o.isLit()).toBe(true);
    expect(o.pass(RIGHT, B)).toBe(false);
    expect(o.pass(LEFT, A)).toBe(true);
    expect([o.isLit(), o.getCount(), o.getLastId()]).toEqual([false, 2, LEFT]);
  });

  it("a ball does not earn the shot of the other one", () => {
    const o = batted(A);
    expect(o.pass(LEFT, B)).toBe(false);
    expect(o.pass(LEFT, A)).toBe(true);
  });

  it.each([
    ["resetAll()", (o: Orbits) => o.resetAll()],
    ["a hit without a ball", (o: Orbits) => o.onKick(NO_BALL)],
  ])("%s takes the touch of every ball", (_, end) => {
    const o = batted(A, B);
    end(o);
    expect([o.isLit(), o.pass(LEFT, A), o.pass(LEFT, B)]).toEqual([false, false, false]);
  });

  it("keep() forgets a ball that has left the table, and the lamp with it", () => {
    const o = batted(A, B);
    const left: BallState = { id: B, x: 0, y: 0, vx: 0, vy: 0, radius: 0.1, angle: 0 };
    o.keep([left]);
    expect([o.isLit(), o.pass(LEFT, A), o.pass(LEFT, B)]).toEqual([true, false, true]);
    o.onBat(B);
    o.keep([]);
    expect(o.isLit()).toBe(false);
  });
});
