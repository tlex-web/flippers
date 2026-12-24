import { describe, expect, it } from "vitest";

import { Orbits } from "./orbits";

/**
 * Orbits contracts (plan 09-06 Task 2, ORB-01, D-11): an upward pass pays only after a bat
 * touch with no bumper or sling hit since, and once per touch. Pure: which way a ball went
 * and whether the game is live is for `TableTargets`.
 */

const LEFT = 740;
const RIGHT = 741;

/** The module after one bat touch. */
function batted(): Orbits {
  const o = new Orbits();
  o.onBat();
  return o;
}

describe("Orbits (ORB-01, D-11)", () => {
  it("pays nothing before a bat has touched the ball", () => {
    const o = new Orbits();
    expect(o.isLit()).toBe(false);
    expect(o.pass(RIGHT)).toBe(false);
    expect(o.getCount()).toBe(0);
    expect(o.getLastId()).toBe(-1);
  });

  it("pays once per bat touch, on either side", () => {
    const o = batted();
    expect(o.isLit()).toBe(true);
    expect(o.pass(LEFT)).toBe(true);
    expect(o.isLit()).toBe(false);
    expect(o.pass(LEFT)).toBe(false);
    expect(o.pass(RIGHT)).toBe(false);
    o.onBat();
    expect(o.pass(RIGHT)).toBe(true);
    expect(o.getCount()).toBe(2);
  });

  it("two touches before a pass still pay once", () => {
    const o = batted();
    o.onBat();
    expect(o.pass(LEFT)).toBe(true);
    expect(o.pass(LEFT)).toBe(false);
  });

  it("pays nothing after a kick, until a bat touches the ball again", () => {
    const o = batted();
    o.onKick();
    expect(o.isLit()).toBe(false);
    expect(o.pass(LEFT)).toBe(false);
    o.onBat();
    expect(o.pass(LEFT)).toBe(true);
  });

  it("reset() forgets the touch and keeps the count and the last lane", () => {
    const o = batted();
    o.pass(RIGHT);
    o.onBat();
    o.reset();
    expect(o.pass(LEFT)).toBe(false);
    expect(o.getCount()).toBe(1);
    expect(o.getLastId()).toBe(RIGHT);
  });
});
