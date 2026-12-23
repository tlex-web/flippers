import { describe, it, expect } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { CHUTE_X } from "../table/spec";
import { BallSave } from "./ball-save";
import { BALL_SAVE_BLINK_STEPS, BALL_SAVE_STEPS } from "./tuning";

/**
 * BallSave contracts (plan 06-07 Task 2, PLSH-07, D-09, D-10): the chute-exit
 * start (strict `x + BALL_RADIUS_M < CHUTE_X`), the counted window, the lamp
 * phases and one save per arm. Pure: driven only by `update(x)` calls.
 */

/** Inside the chute: the plunger lane centre. */
const IN_CHUTE_X = 3.15;

/** Just clear of the chute: the ball's edge is 0.01 m left of the chute line. */
const CLEAR_X = CHUTE_X - BALL_RADIUS_M - 0.01;

/**
 * One double past the line (2 * EPSILON is the gap between doubles from 2 to 4):
 * the ball's edge is not strictly left of it, so not clear.
 */
const ON_LINE_X = CHUTE_X - BALL_RADIUS_M + 2 * Number.EPSILON;

/** A save armed and started on its first update. */
function started(): BallSave {
  const s = new BallSave();
  s.arm();
  s.update(CLEAR_X);
  return s;
}

describe("BallSave chute-exit start (D-09, research Pitfall 3)", () => {
  it("armed with the ball in the chute, 1000 updates never start it and the lamp stays steady", () => {
    const s = new BallSave();
    s.arm();
    for (let i = 0; i < 1000; i++) {
      s.update(IN_CHUTE_X);
      expect(s.isStarted()).toBe(false);
      expect(s.lampPhase()).toBe("steady");
    }
    expect(s.getRemaining()).toBe(BALL_SAVE_STEPS);
    expect(s.canSave()).toBe(false);
  });

  it("a ball 0.01 m clear of the chute line starts it", () => {
    const s = new BallSave();
    s.arm();
    s.update(CLEAR_X);
    expect(s.isStarted()).toBe(true);
    expect(s.canSave()).toBe(true);
  });

  it("a ball one double past the chute line does not start it", () => {
    const s = new BallSave();
    s.arm();
    s.update(ON_LINE_X);
    expect(s.isStarted()).toBe(false);
    expect(s.canSave()).toBe(false);
  });

  it("a ball exactly on the line (x + BALL_RADIUS_M === CHUTE_X in floating point) does not start it: the test is strict", () => {
    // ON_LINE_X sums to just past CHUTE_X in binary floating point, so it cannot
    // tell < from <=; CHUTE_X - BALL_RADIUS_M sums back to CHUTE_X exactly.
    const x = CHUTE_X - BALL_RADIUS_M;
    expect(x + BALL_RADIUS_M).toBe(CHUTE_X);
    const s = new BallSave();
    s.arm();
    s.update(x);
    expect(s.isStarted()).toBe(false);
  });

  it("NaN (no ball) never starts it", () => {
    const s = new BallSave();
    s.arm();
    s.update(Number.NaN);
    expect(s.isStarted()).toBe(false);
  });

  it("an unarmed save ignores updates", () => {
    const s = new BallSave();
    s.update(CLEAR_X);
    expect(s.isStarted()).toBe(false);
    expect(s.canSave()).toBe(false);
    expect(s.lampPhase()).toBe("off");
  });
});

describe("BallSave window and lamp (D-09, D-10)", () => {
  it("after starting, remaining counts down one per update, even back in the chute", () => {
    const s = started();
    expect(s.getRemaining()).toBe(BALL_SAVE_STEPS);
    s.update(CLEAR_X);
    expect(s.getRemaining()).toBe(BALL_SAVE_STEPS - 1);
    s.update(IN_CHUTE_X);
    expect(s.getRemaining()).toBe(BALL_SAVE_STEPS - 2);
  });

  it("the lamp is steady at 241 left, blinks at 240, and is off at 0 with canSave() false", () => {
    const s = started();
    while (s.getRemaining() > BALL_SAVE_BLINK_STEPS + 1) s.update(CLEAR_X);
    expect(s.getRemaining()).toBe(241);
    expect(s.lampPhase()).toBe("steady");
    s.update(CLEAR_X);
    expect(s.getRemaining()).toBe(240);
    expect(s.lampPhase()).toBe("blink");
    expect(s.canSave()).toBe(true);
    while (s.getRemaining() > 1) s.update(CLEAR_X);
    expect(s.lampPhase()).toBe("blink");
    expect(s.canSave()).toBe(true);
    s.update(CLEAR_X);
    expect(s.getRemaining()).toBe(0);
    expect(s.lampPhase()).toBe("off");
    expect(s.canSave()).toBe(false);
  });

  it("the window is exactly BALL_SAVE_STEPS updates once started", () => {
    const s = new BallSave();
    s.arm();
    let usable = 0;
    s.update(CLEAR_X); // the start
    while (s.canSave()) {
      usable++;
      s.update(CLEAR_X);
    }
    expect(usable).toBe(BALL_SAVE_STEPS);
  });
});

describe("BallSave one save per arm (D-09, T-6-13)", () => {
  it("consume() succeeds once; a second consume fails", () => {
    const s = started();
    expect(s.consume()).toBe(true);
    expect(s.canSave()).toBe(false);
    expect(s.lampPhase()).toBe("off");
    expect(s.consume()).toBe(false);
  });

  it("consume before the timer starts fails and changes nothing", () => {
    const s = new BallSave();
    s.arm();
    expect(s.consume()).toBe(false);
    expect(s.lampPhase()).toBe("steady");
    s.update(CLEAR_X);
    expect(s.consume()).toBe(true);
  });

  it("arm() after a consume re-arms with a full, unstarted window", () => {
    const s = started();
    s.update(CLEAR_X);
    s.consume();
    s.arm();
    expect(s.isStarted()).toBe(false);
    expect(s.getRemaining()).toBe(BALL_SAVE_STEPS);
    expect(s.lampPhase()).toBe("steady");
    s.update(CLEAR_X);
    expect(s.canSave()).toBe(true);
  });

  it("disarm() ends the save: no consume, lamp off", () => {
    const s = started();
    s.disarm();
    expect(s.canSave()).toBe(false);
    expect(s.consume()).toBe(false);
    expect(s.lampPhase()).toBe("off");
  });

  it("BallSave(0).arm() never arms (the save disabled)", () => {
    const s = new BallSave(0);
    s.arm();
    s.update(CLEAR_X);
    expect(s.canSave()).toBe(false);
    expect(s.lampPhase()).toBe("off");
    expect(s.consume()).toBe(false);
  });
});
