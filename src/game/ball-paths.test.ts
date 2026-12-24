import { describe, expect, it } from "vitest";

import type { BallState } from "../physics/types";
import { BallPaths, MAX_PATH_BALLS, type Crossing, type LevelLine } from "./ball-paths";

/**
 * BallPaths contracts (plan 09-05 Task 1, SPIN-01): which way a ball crossed a level
 * line, and that a ball without an earlier place crosses nothing.
 */

const LINE: LevelLine = { y: 1.6, minX: 2.2, maxX: 2.95 };

function ball(x: number, y: number, id = 0): BallState {
  return { id, x, y, vx: 0, vy: 0, radius: 0.1, angle: 0 };
}

/** What each step of one ball through `places` reports. */
function crossings(places: readonly (readonly [number, number])[]): Crossing[] {
  const paths = new BallPaths();
  return places.map(([x, y]) => {
    const b = ball(x, y);
    const c = paths.crossed(b, LINE);
    paths.update([b]);
    return c;
  });
}

describe("BallPaths.distanceTo (09-16, D-14)", () => {
  const POINT = { x: 1.45, y: 4.65 };

  /** How near a ball came to the point on its way between two places. */
  function near(from: readonly [number, number], to: readonly [number, number]): number {
    const paths = new BallPaths();
    paths.update([ball(...from)]);
    return paths.distanceTo(ball(...to), POINT);
  }

  it("measures to the way between the two places, not to its ends", () => {
    // Both ends 0.0615 m and more from the point, the way passes it at 0.03 m.
    expect(near([1.48, 4.6], [1.48, 4.71])).toBeCloseTo(0.03, 12);
    expect(near([1.4, 4.65], [1.5, 4.65])).toBeCloseTo(0, 12);
  });

  it("measures to the nearer end when the ball turned back before the point or came from it", () => {
    expect(near([1.45, 4.35], [1.45, 4.45])).toBeCloseTo(0.2, 12);
    expect(near([1.45, 4.45], [1.45, 4.35])).toBeCloseTo(0.2, 12);
  });

  it("takes the place itself for a ball that lies still, is new or was forgotten", () => {
    expect(near([1.45, 4.55], [1.45, 4.55])).toBeCloseTo(0.1, 12);
    const paths = new BallPaths();
    expect(paths.distanceTo(ball(1.45, 4.55), POINT)).toBeCloseTo(0.1, 12);
    paths.update([ball(1.45, 4.75)]);
    paths.forget(0);
    expect(paths.distanceTo(ball(1.45, 4.55), POINT)).toBeCloseTo(0.1, 12);
  });

  it("is NaN for a broken position", () => {
    expect(near([1.45, 4.6], [NaN, 4.7])).toBeNaN();
    expect(near([1.45, 4.6], [1.45, NaN])).toBeNaN();
    expect(near([1.45, 4.6], [Infinity, 4.7])).toBeNaN();
  });
});

describe("BallPaths.crossed", () => {
  it("names the direction, and only on the step that crosses", () => {
    const down = [1.4, 1.5, 1.55, 1.65, 1.7].map((y) => [2.5, y] as const);
    expect(crossings(down)).toEqual(["none", "none", "none", "down", "none"]);
    expect(crossings([...down].reverse())).toEqual(["none", "none", "up", "none", "none"]);
  });

  it("a ball that stops exactly on the line and rolls on crossed once, in either direction", () => {
    const down = [1.5, 1.6, 1.6, 1.7].map((y) => [2.5, y] as const);
    expect(crossings(down)).toEqual(["none", "down", "none", "none"]);
    expect(crossings([...down].reverse())).toEqual(["none", "none", "none", "up"]);
  });

  it.each([
    [2.19, "none"],
    [2.2, "none"],
    [2.21, "down"],
    [2.94, "down"],
    [2.95, "none"],
    [2.96, "none"],
  ] as const)("straight down at x %d: %s", (x, expected) => {
    expect(
      crossings([
        [x, 1.55],
        [x, 1.65],
      ])[1],
    ).toBe(expected);
  });

  it("takes x where the way meets the line, not where the ball ends up", () => {
    // Meets the line at x 2.25, then at 2.15, both halfway through the step.
    expect(
      crossings([
        [2.15, 1.55],
        [2.35, 1.65],
      ])[1],
    ).toBe("down");
    expect(
      crossings([
        [2.25, 1.55],
        [2.05, 1.65],
      ])[1],
    ).toBe("none");
  });

  it("a fast ball crosses, however far the step", () => {
    expect(
      crossings([
        [2.5, 1.66],
        [2.5, 1.54],
      ])[1],
    ).toBe("up");
    expect(
      crossings([
        [2.5, 5],
        [2.5, 0],
      ])[1],
    ).toBe("up");
  });

  it("a position that is no number crosses nothing", () => {
    expect(
      crossings([
        [2.5, 1.5],
        [2.5, NaN],
        [2.5, 1.7],
      ]),
    ).toEqual(["none", "none", "none"]);
    expect(
      crossings([
        [NaN, 1.5],
        [2.5, 1.7],
      ])[1],
    ).toBe("none");
  });
});

describe("BallPaths memory", () => {
  it("a new ball id has no earlier place, so its first step crosses nothing", () => {
    const paths = new BallPaths();
    paths.update([ball(2.5, 1.5, 0)]);
    expect(paths.crossed(ball(2.5, 1.7, 1), LINE)).toBe("none");
    paths.update([ball(2.5, 1.7, 1)]);
    expect(paths.crossed(ball(2.5, 1.5, 1), LINE)).toBe("up");
  });

  it("drops a ball that is gone", () => {
    const paths = new BallPaths();
    paths.update([ball(2.5, 1.5, 0)]);
    paths.update([]);
    expect(paths.crossed(ball(2.5, 1.7, 0), LINE)).toBe("none");
  });

  it("forget() drops one ball until the next update, and ignores an unknown id", () => {
    const paths = new BallPaths();
    paths.update([ball(2.5, 1.5, 0), ball(2.6, 1.5, 1)]);
    paths.forget(0);
    paths.forget(77);
    paths.forget(-1);
    expect(paths.crossed(ball(2.5, 1.7, 0), LINE)).toBe("none");
    expect(paths.crossed(ball(2.6, 1.7, 1), LINE)).toBe("down");
    paths.update([ball(2.5, 1.7, 0)]);
    expect(paths.crossed(ball(2.5, 1.5, 0), LINE)).toBe("up");
  });

  it("keeps balls apart when their order changes, and follows no more than its limit", () => {
    const before = Array.from({ length: MAX_PATH_BALLS + 1 }, (_, i) => ball(2.5, 1.5, i));
    const paths = new BallPaths();
    paths.update(before);
    const after = before.map((b) => ball(2.5, b.id === 1 ? 1.5 : 1.7, b.id)).reverse();
    const seen = after.map((b) => [b.id, paths.crossed(b, LINE)]);
    expect(seen).toEqual([
      [4, "none"], // the fifth ball
      [3, "down"],
      [2, "down"],
      [1, "none"],
      [0, "down"],
    ]);
  });
});
