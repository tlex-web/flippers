import { beforeAll, describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { WIDTH_M } from "../table/spec";
import { reportActivity } from "./activity";
import {
  describeCrossing,
  playTwoBallCase,
  seedsFrom,
  sumTwoBallCases,
  TWO_BALL_SPEED,
} from "./two-balls";
import type { TwoBallCase, TwoBallOptions } from "./two-balls";

// Heavy simulation suite, as reactive-soak.test.ts: the 5 s default is too tight under load.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

/**
 * The short form of the soak with two balls (11 D-30, D-31, MBALL-05), and the proof that it
 * can fail. The whole soak is in `two-balls-a.gate.test.ts` and `two-balls-b.gate.test.ts`.
 *
 * Controls: without continuous collision the same launches cross walls, bumpers and bats, and
 * the two balls each other. A wall that is only in the list, and not on the table, is reported
 * for each of the two balls.
 */

const FIRST_SEED = 1001;

const play = (count: number, options: TwoBallOptions): TwoBallCase[] =>
  seedsFrom(FIRST_SEED, count).map((seed) => playTwoBallCase(seed, options));

describe("two balls on one table (11 D-31)", () => {
  let green: TwoBallCase[] = [];
  beforeAll(() => {
    green = play(30, { bullet: true });
  });

  it("neither of them crosses a wall, a bumper, a bat, the held ball or the other one", () => {
    expect(green.flatMap((c) => c.crossings).map(describeCrossing)).toEqual([]);
    reportActivity(
      "two-balls/unit",
      sumTwoBallCases(green),
      ["cases", "steps", "ballHits", "heldHits", "kicks", "flipper0", "flipper1"],
      { ballRadius: BALL_RADIUS_M, launchSpeed: TWO_BALL_SPEED, seed: FIRST_SEED },
    );
  });

  it("every ball is judged on every step, and in every fourth case one is held", () => {
    for (const c of green) {
      const held = c.seed % 4 === 0;
      expect(c.steps, `case ${c.seed}`).toBe(360);
      expect(c.heldSteps, `held steps of case ${c.seed}`).toBe(held ? 360 : 0);
      expect(c.judged, `judged ball steps of case ${c.seed}`).toBe(2 * c.steps - c.heldSteps);
      expect(c.end).toHaveLength(2);
    }
  });

  it("control: a wall that is only in the list is reported for each ball", () => {
    /** Across the table between the bumpers and the cup. Every ball starts above it. */
    const listed = { a: { x: 0, y: 4.4 }, b: { x: WIDTH_M, y: 4.4 } };
    const found = [0, 0];
    const cases = play(8, {
      bullet: true,
      prepare: (world) => {
        const standing = world.getBoundarySegments();
        world.getBoundarySegments = () => [...standing, listed];
      },
    });
    for (const c of cases) {
      const balls = c.crossings.filter((x) => x.through === "wall").map((x) => x.ball);
      for (const ball of balls) found[ball] = (found[ball] ?? 0) + 1;
      // Some balls are still in the upper half after 3 s. One that lies below it came through.
      const below = c.end.filter((b) => b.y > 4.4 && !(b.id === 0 && c.heldSteps > 0));
      expect(balls, `case ${c.seed}`).toEqual(expect.arrayContaining(below.map((b) => b.id)));
    }
    // 6 of the 8 cases have ball 0 in play, all 8 have ball 1.
    expect(found[0], "times that ball 0 was found").toBeGreaterThanOrEqual(5);
    expect(found[1], "times that ball 1 was found").toBeGreaterThanOrEqual(5);
  });

  it("control: without continuous collision the same launches cross what is solid", () => {
    const crossings = play(60, { bullet: false }).flatMap((c) => c.crossings);
    console.info(`[two-balls] without CCD:\n${crossings.map(describeCrossing).join("\n")}`);
    for (const ball of [0, 1]) {
      expect(crossings.filter((c) => c.ball === ball).length, `ball ${ball}`).toBeGreaterThan(0);
    }
    const [one] = crossings;
    if (!one) throw new Error("no crossing to play again");
    expect(playTwoBallCase(one.seed, { bullet: false }).crossings).toContainEqual(one);
  });

  it("control: without continuous collision two balls in play go through each other (R1-IN-03)", () => {
    const crossed = play(60, { bullet: false }).filter((c) =>
      c.crossings.some((x) => x.through === "other ball"),
    );
    // Thrown at each other: the first step already takes one through the other.
    expect(crossed.length, "cases in which they do").toBeGreaterThanOrEqual(5);
    for (const { seed, heldSteps, crossings } of crossed) {
      expect(heldSteps, `held steps of case ${seed}`).toBe(0);
      expect(crossings.filter((x) => x.through === "other ball")).toHaveLength(1);
    }
  });

  it("the same seed gives the same case, bit for bit, and another one does not", () => {
    // Two balls in play, and one that meets the held ball.
    for (const seed of [FIRST_SEED, FIRST_SEED + 3]) {
      const again = playTwoBallCase(seed, { bullet: true });
      expect(again).toStrictEqual(green.find((c) => c.seed === seed));
      expect(again.end).not.toEqual(playTwoBallCase(seed + 4, { bullet: true }).end);
    }
  });
});
