import { describe, expect, it } from "vitest";

import { Spinner } from "../game/spinner";
import { BANK_RESET_STEPS } from "../game/tuning";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
} from "../harness/compose-game";
import { FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import { resolve } from "../table/resolve";
import { TABLE_SPEC } from "../table/spec";
import {
  HELD_BALL_SCALE,
  HELD_BALL_STEPS,
  MovingParts,
  PLATE_HALF_HEIGHT_M,
  PLATE_MIN_HALF_HEIGHT_M,
  plateHalfHeight,
  plateShowsFront,
  SPIN_OUTLINE_FADE_STEPS,
  spinnerAngleAt,
  TARGET_DROP_STEPS,
  TARGET_RISE_STEPS,
  targetDropPose,
  targetRisePose,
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

/** Rules in which nothing moves. */
const STILL = {
  isSpinnerMoving: () => false,
  isTargetUp: () => true,
  getHeldBallId: () => -1,
};

describe("MovingParts: the size of a ball in the saucer (09-19, D-22, 09-UI-SPEC, Motion Contract)", () => {
  function cup() {
    const rules = { ...STILL, held: -1, getHeldBallId: () => rules.held };
    return { rules, parts: new MovingParts(rules, []) };
  }
  const ALPHAS = [0, 0.5, 1] as const;

  it("sinks from 1.0 to 0.94 over 6 steps, stays, and grows back over 6", () => {
    const { rules, parts } = cup();
    parts.update();
    expect(parts.ballScale(7, 0.5)).toBe(1);
    rules.held = 7;
    for (let n = 0; n < 120; n++) {
      parts.update();
      for (const a of ALPHAS) {
        const sunk = Math.min(6, n + a) / 6;
        expect(parts.ballScale(7, a), `hold step ${n} + ${a}`).toBeCloseTo(1 - 0.06 * sunk, 12);
      }
    }
    rules.held = -1;
    for (let n = 0; n < 10; n++) {
      parts.update();
      for (const a of ALPHAS) {
        const sunk = Math.max(0, 6 - n - a) / 6;
        expect(parts.ballScale(7, a), `step ${n} + ${a} after`).toBeCloseTo(1 - 0.06 * sunk, 12);
      }
    }
    expect(parts.ballScale(7, 1)).toBe(1);
    expect([HELD_BALL_SCALE, HELD_BALL_STEPS]).toEqual([0.94, 6]);
  });

  it("concerns that ball alone, and the next one caught starts at its full size", () => {
    const { rules, parts } = cup();
    rules.held = 7;
    for (let i = 0; i < 20; i++) parts.update();
    for (const id of [-1, 0, 6, 8]) expect(parts.ballScale(id, 1)).toBe(1);
    // Sent off, and another one caught two steps later.
    rules.held = -1;
    parts.update();
    parts.update();
    rules.held = 8;
    parts.update();
    expect([parts.ballScale(8, 0), parts.ballScale(8, 1)]).toEqual([1, 0.99]);
    // The first one is still on its way up (11-14).
    expect(parts.ballScale(7, 0)).toBeCloseTo(0.96, 12);
    expect(parts.ballScale(7, 1)).toBeCloseTo(0.97, 12);
  });

  it.each([1, 3, 6, 40])(
    "two balls: one rises out of the cup while the other sinks in %i steps later, each with its own size on every step",
    (gap) => {
      const { rules, parts } = cup();
      rules.held = 7;
      for (let i = 0; i < 60; i++) parts.update();
      // 7 goes off on step 0, 8 is caught on step `gap`, leaves 60 later, and 7 is back then.
      const size = (sunk: number): number => 1 - 0.01 * Math.min(6, Math.max(0, sunk));
      for (let n = 0; n < gap + 60; n++) {
        rules.held = n < gap ? -1 : 8;
        parts.update();
        for (const a of ALPHAS) {
          expect(parts.ballScale(7, a), `7, step ${n} + ${a}`).toBeCloseTo(size(6 - n - a), 12);
          expect(parts.ballScale(8, a), `8, step ${n} + ${a}`).toBeCloseTo(size(n - gap + a), 12);
          expect(parts.ballScale(9, a)).toBe(1);
        }
      }
      rules.held = 7;
      parts.update();
      expect([parts.ballScale(7, 1), parts.ballScale(8, 1)]).toEqual([
        expect.closeTo(0.99, 12),
        expect.closeTo(0.95, 12),
      ]);
    },
  );

  it("keeps alpha within the step", () => {
    const { rules, parts } = cup();
    rules.held = 7;
    parts.update();
    expect([-2, NaN, 9].map((a) => parts.ballScale(7, a))).toEqual([1, 1, 0.99]);
  });
});

describe("MovingParts: the outline of a spinning plate under reduced motion", () => {
  it("is on in the first step the plate moves, and gone 15 steps after it stops", () => {
    let moving = false;
    const parts = new MovingParts({ ...STILL, isSpinnerMoving: () => moving }, []);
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
    const parts = new MovingParts({ ...STILL, isSpinnerMoving: () => true }, []);
    parts.update();
    expect([0, 0.5, 1, -2, 9].map((a) => parts.spinnerOutline(a))).toEqual([0, 0.5, 1, 0, 1]);
  });
});

describe("the poses of a drop target (09-14, 09 D-22)", () => {
  it("a drop starts slowly, ends at the wall after 8 steps and stays there", () => {
    expect(TARGET_DROP_STEPS).toBe(8);
    for (let age = 0; age <= 8; age += 0.5) {
      expect(targetDropPose(age)).toBeCloseTo(1 - (age / 8) ** 2, 12);
    }
    expect([0, 8, 9, 1e9, Infinity].map(targetDropPose)).toEqual([1, 0, 0, 0, 0]);
  });

  it("a rise starts fast, ends fully out after 12 steps and never goes beyond", () => {
    expect(TARGET_RISE_STEPS).toBe(12);
    for (let age = 0; age <= 12; age += 0.5) {
      expect(targetRisePose(age)).toBeCloseTo(1 - (1 - age / 12) ** 2, 12);
    }
    expect([0, 12, 13, 1e9, Infinity].map(targetRisePose)).toEqual([0, 1, 1, 1, 1]);
  });
});

describe("MovingParts: the drop targets (09-14, D-22, 09-UI-SPEC acceptance 14)", () => {
  const IDS = [720, 721, 722];
  const ELEMENTS = resolve(TABLE_SPEC);

  function makeBank() {
    const up = new Map(IDS.map((id) => [id, true]));
    const reads: number[] = [];
    const parts = new MovingParts(
      {
        ...STILL,
        isTargetUp: (id) => {
          reads.push(id);
          return up.get(id) === true;
        },
      },
      ELEMENTS,
    );
    reads.length = 0;
    const run = (steps: number): void => {
      for (let i = 0; i < steps; i++) parts.update();
    };
    return { up, parts, reads, run };
  }

  it("is fully out from the first frame on, before any step", () => {
    const { parts, run } = makeBank();
    for (const id of IDS) expect(parts.targetOut(id, 0.5)).toBe(1);
    run(3);
    for (const id of IDS) expect(parts.targetOut(id, 0)).toBe(1);
    // An id that is no target stands nowhere.
    for (const id of [160, -1, 1.5, 99_999, NaN]) expect(parts.targetOut(id, 0)).toBe(0);
  });

  it("reads each target of the table once per step, and nothing in a frame", () => {
    const { parts, reads } = makeBank();
    parts.update();
    expect(reads).toEqual(IDS);
    parts.targetOut(721, 0.3);
    expect(reads).toEqual(IDS);
  });

  it("the front is at the wall 8 steps after the hit, and out again 12 steps after the rise began", () => {
    const { up, parts, run } = makeBank();
    run(5);
    up.set(721, false);
    parts.update(); // the step of the hit
    expect(parts.targetOut(721, 0)).toBe(1);
    expect(parts.targetOut(721, 0.5)).toBeCloseTo(1 - (0.5 / 8) ** 2, 12);
    run(7);
    expect(parts.targetOut(721, 0)).toBeCloseTo(1 - (7 / 8) ** 2, 12);
    expect(parts.targetOut(721, 1)).toBe(0);
    run(1);
    expect(parts.targetOut(721, 0)).toBe(0);
    expect([720, 722].map((id) => parts.targetOut(id, 0))).toEqual([1, 1]);
    run(500);
    expect(parts.targetOut(721, 0.7)).toBe(0);
    up.set(721, true);
    parts.update(); // the step on which it is solid again
    expect(parts.targetOut(721, 0)).toBe(0);
    run(11);
    expect(parts.targetOut(721, 0)).toBeCloseTo(1 - (1 / 12) ** 2, 12);
    expect(parts.targetOut(721, 0)).toBeLessThan(1);
    run(1);
    expect(parts.targetOut(721, 0)).toBe(1);
  });

  it("moves without a jump from frame to frame, also when it is hit while it rises", () => {
    const { up, parts, run } = makeBank();
    // Largest way of one step: the first of a rise and the last of a drop.
    const most = Math.max(targetRisePose(1), targetDropPose(7)) + 1e-9;
    let last = 1;
    const follow = (steps: number): void => {
      for (let i = 0; i < steps; i++) {
        run(1);
        expect(Math.abs(parts.targetOut(720, 0) - last)).toBeLessThan(1e-9);
        last = parts.targetOut(720, 1);
        expect(Math.abs(last - parts.targetOut(720, 0))).toBeLessThanOrEqual(most);
      }
    };
    follow(2);
    for (const steps of [20, 4, 3, 30]) {
      up.set(720, up.get(720) !== true);
      follow(steps);
    }
    expect(last).toBe(1);
    // Cut short after 4 steps, it was on its way: the drop began from there.
    up.set(720, false);
    follow(20);
    up.set(720, true);
    follow(4);
    const there = last;
    expect(there).toBeCloseTo(targetRisePose(4), 12);
    up.set(720, false);
    follow(1);
    expect(parts.targetOut(720, 0)).toBeCloseTo(there, 12);
    follow(8);
    expect(last).toBe(0);
  });

  it("in a real game: from the step a hit is paid, and from the step the targets are solid again", () => {
    const world = new PlanckWorld();
    const game = composeGame(world, { spawn: { x: 1.45, y: 3.6 } });
    const parts = new MovingParts(game.targets, world.getElements());
    const walls = world.getBoundarySegments().length;
    const step = (start = false): void => {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, start });
      world.step(FIXED_DT);
      game.afterStep();
      parts.update();
    };
    step(true);
    world.removeBall(game.session.activeBallId);
    const paidAt: number[] = [];
    for (const [i, y] of [2.28, 2.51, 2.74].entries()) {
      const id = 720 + i;
      const ball = world.addBall({ x: 0.5, y, vx: -8 });
      let steps = 0;
      while (game.targets.getDropCount() === i && steps < 20) {
        step();
        steps++;
      }
      paidAt.push(game.session.getScore());
      world.removeBall(ball);
      for (let age = 0; age <= 8; age++) {
        if (age > 0) step();
        expect(parts.targetOut(id, 0), `${id} at age ${age}`).toBeCloseTo(1 - (age / 8) ** 2, 12);
      }
    }
    expect(paidAt[0]).toBe(1500);
    // The bank is empty, and stays so until the engine has all three walls back.
    let waited = 8;
    while (world.getBoundarySegments().length < walls && waited < 200) {
      for (const id of IDS) expect(parts.targetOut(id, 0.9)).toBe(0);
      step();
      waited++;
    }
    expect(waited).toBe(BANK_RESET_STEPS);
    for (let age = 0; age <= 12; age++) {
      if (age > 0) step();
      for (const id of IDS) {
        expect(parts.targetOut(id, 0)).toBeCloseTo(1 - (1 - age / 12) ** 2, 12);
      }
    }
  });
});
