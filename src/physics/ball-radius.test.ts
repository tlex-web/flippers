import { describe, expect, it } from "vitest";

import { parseBallRadius } from "./ball-radius";
import { BALL_RADIUS_M } from "./constants";

describe("parseBallRadius (VITE_BALL_RADIUS_M)", () => {
  it("gives exactly 0.1 m when the setting is absent", () => {
    expect(parseBallRadius(undefined)).toBe(0.1);
  });

  it.each([
    ["0.12", 0.12],
    ["0.10", 0.1],
    ["0.09", 0.09],
  ])('reads "%s"', (raw, radius) => {
    expect(parseBallRadius(raw)).toBe(radius);
  });

  it.each([
    "0.05",
    "0.08",
    "0.0899",
    "0.1201",
    "0.13",
    "0.2",
    "0",
    "-0.1",
    "",
    "   ",
    "abc",
    "0.1m",
    "NaN",
    "Infinity",
  ])('refuses "%s", naming the setting, the range and the text', (raw) => {
    expect(() => parseBallRadius(raw)).toThrow(
      `VITE_BALL_RADIUS_M must be a number from 0.09 to 0.12 (metres), got "${raw}".`,
    );
  });
});

it.skipIf(import.meta.env.VITE_BALL_RADIUS_M !== undefined)(
  "the shipped ball is exactly 0.1 m (skipped when VITE_BALL_RADIUS_M is set)",
  () => {
    expect(BALL_RADIUS_M).toBe(0.1);
  },
);
