import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { OPEN_FIELD_REGION, TABLE_SPEC } from "../table/spec";
import { addContacts, countContact, reportActivity } from "./activity";
import type { ContactTally } from "./activity";
import { runSoak, soakCounts } from "./soak";

describe("contact counts", () => {
  it("counts each bat apart, and their sum", () => {
    const counts: ContactTally = {};
    countContact(counts, { elementKind: "wall", elementId: 2 });
    countContact(counts, { elementKind: "flipper", elementId: 0 });
    countContact(counts, { elementKind: "flipper", elementId: 1 });
    countContact(counts, { elementKind: "flipper", elementId: 1 });
    expect(counts).toEqual({ wall: 1, flipper: 3, flipper0: 1, flipper1: 2 });

    addContacts(counts, { flipper: 1, flipper1: 1, drain: 1 });
    expect(counts).toEqual({ wall: 1, flipper: 4, flipper0: 1, flipper1: 3, drain: 1 });
  });
});

describe("reportActivity", () => {
  // Swallow the lines: a real one from here could stand in for a missing probe
  // when scripts/check.mjs looks for them.
  const log = vi.spyOn(console, "log");
  beforeEach(() => {
    log.mockReset();
    log.mockImplementation(() => undefined);
  });
  afterEach(() => {
    expect(log, "one line, printed before any throw").toHaveBeenCalledTimes(1);
  });

  it("prints every count in the order given, with the table ball radius", () => {
    reportActivity("demo/case", { flips: 12, wall: 340, drain: 0 }, ["flips", "wall"]);
    expect(log.mock.calls).toEqual([
      [`[activity] demo/case ball=${BALL_RADIUS_M}: flips=12 wall=340 drain=0`],
    ]);
  });

  it("prints the ball the run was made with when it is not the table's", () => {
    reportActivity("demo", { wall: 1 }, ["wall"], { ballRadius: 0.05 });
    expect(log.mock.calls).toEqual([["[activity] demo ball=0.05: wall=1"]]);
  });

  it("prints a soak's launch speed, seed and number of cases", () => {
    const { setup } = runSoak({ seed: 7, durationSeconds: 0.1, maxLaunchSpeed: 60, cases: 2 });
    reportActivity("demo", { wall: 1 }, ["wall"], setup);
    // The aim is the middle of the proof box's thin wall.
    expect(log.mock.calls).toEqual([
      ["[activity] demo ball=0.2 speed=60 seed=7 cases=2 aim=0.500,2.000: wall=1"],
    ]);
  });

  it("prints where a soak on the table aims: the slope of the guide since 09-11 (R1-IN-09)", () => {
    const soak = { seed: 7, durationSeconds: 0.1, maxLaunchSpeed: 60, cases: 1 };
    const { setup } = runSoak({ ...soak, table: TABLE_SPEC, originRegion: OPEN_FIELD_REGION });
    expect(setup.aim).toEqual({ x: expect.closeTo(0.035, 3), y: expect.closeTo(2.15, 2) });
    reportActivity("demo", { wall: 1 }, ["wall"], setup);
    expect(log.mock.calls[0]?.[0]).toMatch(/ cases=1 aim=0\.035,2\.1\d\d: /);
  });

  it("passes on a single contact", () => {
    expect(() => reportActivity("demo", { wall: 1 }, ["wall"])).not.toThrow();
  });

  it.each([
    ["zero", { flips: 3, wall: 0 }, ["flips", "wall"], /demo: "wall" is 0/],
    ["NaN", { wall: NaN }, ["wall"], /demo: "wall" is NaN/],
    ["infinite", { wall: Infinity }, ["wall"], /demo: "wall" is Infinity/],
    ["negative", { wall: -1 }, ["wall"], /demo: "wall" is -1/],
    ["a missing key", { flips: 3 }, ["flips", "wall"], /demo: "wall" was never counted/],
    ["an empty required list", { wall: 5 }, [], /demo: no required activity/],
  ] as const)("throws on %s", (_name, counts, required, message) => {
    expect(() => reportActivity("demo", counts, required)).toThrow(message);
  });

  it("fails a soak that ran no case, which the soak itself calls passed", () => {
    const result = runSoak({ seed: 1, durationSeconds: 1, maxLaunchSpeed: 60, cases: 0 });
    expect(result.passed).toBe(true);
    expect(result.activity).toEqual({
      flips: 0,
      sweptCases: 0,
      sweptByBat: [0, 0],
      turningHits: 0,
      contacts: {},
    });
    expect(() => reportActivity("demo", soakCounts(result), ["flips", "wall"])).toThrow(
      /demo: "flips" is 0/,
    );
  });
});
