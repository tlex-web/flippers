import { describe, expect, it } from "vitest";

import { Spinner } from "../game/spinner";
import {
  MovingParts,
  PLATE_HALF_HEIGHT_M,
  PLATE_MIN_HALF_HEIGHT_M,
  plateHalfHeight,
  plateShowsFront,
  SPIN_OUTLINE_FADE_STEPS,
  spinnerAngleAt,
} from "./moving-parts";

/** The two getters the drawing reads, over the rules' own spinner. */
const view = (s: Spinner) => ({
  getSpinnerAngle: () => s.getAngle(),
  getPreviousSpinnerAngle: () => s.getPreviousAngle(),
});

describe("the spinner plate's angle (09 D-22, 09-UI-SPEC acceptance 15)", () => {
  it("is the rules' angle at alpha 0, 0.5 and 1 for 300 steps of a real spin", () => {
    const s = new Spinner();
    s.cross(13);
    let fastest = 0;
    for (let i = 0; i < 300; i++) {
      s.step();
      const [before, now] = [s.getPreviousAngle(), s.getAngle()];
      fastest = Math.max(fastest, now - before);
      expect(spinnerAngleAt(view(s), 0)).toBe(before);
      expect(spinnerAngleAt(view(s), 0.5)).toBeCloseTo((before + now) / 2, 12);
      expect(spinnerAngleAt(view(s), 1)).toBeCloseTo(now, 12);
    }
    expect(fastest).toBeGreaterThan(0.14); // 17.55 turns/s, so the test is not empty
    expect(s.isMoving()).toBe(false);
  });

  it("never turns back while the plate spins, and passes no whole turn while it settles", () => {
    const s = new Spinner();
    s.cross(13);
    let last = spinnerAngleAt(view(s), 1);
    let settled = 0;
    while (s.isMoving()) {
      const settling = s.getRate() === 0;
      s.step();
      for (const alpha of [0.25, 0.5, 0.75, 1]) {
        const at = spinnerAngleAt(view(s), alpha);
        if (settling) expect(Math.floor(at)).toBe(Math.floor(last));
        else expect(at).toBeGreaterThanOrEqual(last);
        last = at;
      }
      if (settling) settled++;
    }
    expect(settled).toBe(30);
    expect(last % 1).toBeCloseTo(0.5, 12);
  });

  it("keeps alpha within the step", () => {
    const at = { getSpinnerAngle: () => 2, getPreviousSpinnerAngle: () => 1 };
    expect(spinnerAngleAt(at, -1)).toBe(1);
    expect(spinnerAngleAt(at, 3)).toBe(2);
    expect(spinnerAngleAt(at, Number.NaN)).toBe(1);
  });
});

describe("the spinner plate's shape", () => {
  it("is flat to the player at rest, front side up, and thin but visible edge-on", () => {
    expect(plateHalfHeight(0.5)).toBeCloseTo(PLATE_HALF_HEIGHT_M, 12);
    expect(plateHalfHeight(7.5)).toBeCloseTo(PLATE_HALF_HEIGHT_M, 12);
    expect(plateShowsFront(0.5)).toBe(true);
    expect(plateHalfHeight(0.75)).toBe(PLATE_MIN_HALF_HEIGHT_M);
    // A whole number, where a turn counts, shows the back.
    expect(plateHalfHeight(3)).toBeCloseTo(PLATE_HALF_HEIGHT_M, 12);
    expect(plateShowsFront(3)).toBe(false);
    expect([PLATE_HALF_HEIGHT_M, PLATE_MIN_HALF_HEIGHT_M]).toEqual([0.07, 0.012]);
  });
});

describe("MovingParts: the outline of a spinning plate under reduced motion", () => {
  it("is on in the first step the plate moves, and gone 15 steps after it stops", () => {
    let moving = false;
    const parts = new MovingParts({ isSpinnerMoving: () => moving });
    parts.update();
    expect(parts.spinnerOutline(1)).toBe(0);
    moving = true;
    for (let i = 0; i < 40; i++) {
      parts.update();
      expect(parts.spinnerOutline(1)).toBe(1);
    }
    moving = false;
    for (let k = 1; k < SPIN_OUTLINE_FADE_STEPS; k++) {
      parts.update();
      expect(parts.spinnerOutline(1)).toBeCloseTo(1 - k / 15, 12);
    }
    parts.update();
    expect(parts.spinnerOutline(1)).toBe(0);
    expect(SPIN_OUTLINE_FADE_STEPS).toBe(15);
  });

  it("is read between the last two steps, with alpha kept within them", () => {
    const parts = new MovingParts({ isSpinnerMoving: () => true });
    parts.update();
    expect([0, 0.5, 1, -2, 9].map((a) => parts.spinnerOutline(a))).toEqual([0, 0.5, 1, 0, 1]);
  });
});
