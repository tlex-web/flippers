import { describe, expect, it } from "vitest";

import { BALL_RADIUS_M, ballMass } from "../physics/constants";
import type { Vec2 } from "../physics/types";
import { DROP_BANK_ELEMENTS } from "../table/spec";
import { DropBank, isRealHit } from "./drop-bank";
import { TARGET_MAX_UP, TARGET_MIN_IMPULSE, TARGET_MIN_SPEED, TARGET_POINTS } from "./tuning";

/**
 * The drop bank without a table (plan 09-09): what counts as a hit, and which target is up.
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

describe("DropBank: up and down", () => {
  const states = (bank: DropBank) => [0, 1, 2].map((i) => bank.isUp(i));

  it("starts with every target up, and a drop pays 1,500 once", () => {
    expect(TARGET_POINTS).toBe(1500);
    const bank = new DropBank(3);
    expect(states(bank)).toEqual([true, true, true]);
    expect(bank.drop(1)).toBe(1500);
    expect(states(bank)).toEqual([true, false, true]);
    expect(bank.getDropCount()).toBe(1);
    // It stays down, and a target that is down cannot be dropped.
    expect(bank.drop(1)).toBe(0);
    expect(bank.getDropCount()).toBe(1);
  });

  it("knows no target outside the bank", () => {
    const bank = new DropBank(3);
    for (const i of [-1, 3, NaN]) {
      expect(bank.isUp(i)).toBe(false);
      expect(bank.drop(i)).toBe(0);
    }
    expect(bank.getDropCount()).toBe(0);
  });

  it("raise() puts every target up and says whether one rose", () => {
    const bank = new DropBank(3);
    expect(bank.raise()).toBe(false);
    bank.drop(0);
    bank.drop(2);
    expect(bank.raise()).toBe(true);
    expect(states(bank)).toEqual([true, true, true]);
    expect(bank.raise()).toBe(false);
    expect(bank.drop(0)).toBe(1500);
  });
});
