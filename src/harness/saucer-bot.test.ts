import { describe, expect, it, vi } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import { SAUCER_HOLD_STEPS } from "../game/tuning";
import { FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { CollisionEvent, CollisionPartnerKind } from "../physics/types";
import { RESERVED_SPACE, SAUCER_RADIUS_M, TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { aimedFlip } from "./aimed-flip";
import { playRowBall } from "./drain-bot";
import {
  cupNumbers,
  cupRules,
  describeSaucerBot,
  noCounts,
  runSaucerBot,
  saucerGateSettings,
  tableWithCup,
  type CupCounts,
  type EjectSetup,
} from "./saucer-bot";

/**
 * How the saucer bot counts (09-18, SCOOP-01, D-15). What it measures on the shipped table
 * stands in the two `saucer-*.gate.test.ts`. The balls played here are short ones, 3 to 6 s,
 * and all but 1264 are caught once.
 */

const CUP = RESERVED_SPACE.saucer.center;

type Contact = readonly [CollisionPartnerKind, number];

/** A ball that falls into the cup, with contacts made up by the test. */
function makeDrop(setup: EjectSetup = {}, seed = 0) {
  const world = new PlanckWorld({ table: TABLE_SPEC });
  const id = world.addBall({ x: CUP.x, y: CUP.y - 0.3, vy: 2 });
  let batch: CollisionEvent[] = [];
  const router = new CollisionRouter({ drainEvents: () => batch });
  const counts = noCounts();
  const rules = cupRules(world, router, counts, seed, setup);
  const ball = world.getBalls()[0];
  if (!ball) throw new Error("no ball");
  /** The ball touches these, one after the other. */
  const touch = (...contacts: readonly Contact[]): void => {
    batch = contacts.map(([elementKind, elementId]) => ({
      type: elementKind === "flipper" ? "ball-flipper" : "ball-wall",
      ballId: id,
      elementKind,
      elementId,
      point: { x: 0, y: 0 },
      center: { x: 0, y: 0 },
      normalImpulse: 1,
    }));
    router.dispatch();
    batch = [];
  };
  /** Step until `done`, at most a second and a half. */
  const until = (done: () => boolean): void => {
    for (let i = 0; !done(); i++) {
      if (i > 180) throw new Error("it did not happen");
      world.step(FIXED_DT);
      rules.service();
    }
  };
  return { world, id, ball, counts, touch, until };
}

describe("what counts as direct", () => {
  it.each<[string, Contact[], number, number]>([
    ["no contact at all", [], 0, 0],
    ["left bat, cup", [["flipper", 0]], 1, 0],
    ["right bat, cup", [["flipper", 1]], 0, 1],
    [
      "left bat, right bat, cup",
      [
        ["flipper", 0],
        ["flipper", 1],
      ],
      0,
      1,
    ],
    [
      "wall, left bat, cup",
      [
        ["wall", 100],
        ["flipper", 0],
      ],
      1,
      0,
    ],
    [
      "left bat, inlane and rollover, cup",
      [
        ["flipper", 0],
        ["lane", 410],
        ["rollover", 401],
      ],
      1,
      0,
    ],
    [
      "left bat, wall, cup",
      [
        ["flipper", 0],
        ["wall", 100],
      ],
      0,
      0,
    ],
    [
      "left bat, chute, cup",
      [
        ["flipper", 0],
        ["chute", 110],
      ],
      0,
      0,
    ],
    [
      "right bat, bumper, cup",
      [
        ["flipper", 1],
        ["bumper", 200],
      ],
      0,
      0,
    ],
    [
      "right bat, sling, cup",
      [
        ["flipper", 1],
        ["slingshot", 300],
      ],
      0,
      0,
    ],
    [
      "right bat, target, cup",
      [
        ["flipper", 1],
        ["target", 720],
      ],
      0,
      0,
    ],
    [
      "right bat, the save's bar, cup",
      [
        ["flipper", 1],
        ["post", 500],
      ],
      0,
      0,
    ],
  ])("%s", (_name, contacts, left, right) => {
    const drop = makeDrop();
    drop.touch(...contacts);
    drop.until(() => drop.counts.catches > 0);
    expect([drop.counts.directLeft, drop.counts.directRight]).toEqual([left, right]);
  });

  it.each([
    { name: "a real shot of the left bat", bat: 0, place: 0.39, roll: 0, direct: [1, 0] },
    { name: "a real shot of the right bat", bat: 1, place: 0.38, roll: 0, direct: [0, 1] },
    { name: "a real shot off a bumper", bat: 1, place: 0.2, roll: 2, direct: [0, 0] },
  ] as const)("$name", ({ bat, place, roll, direct }) => {
    const counts = noCounts();
    aimedFlip({
      table: TABLE_SPEC,
      bat,
      place,
      roll,
      maxSteps: 200,
      releaseAfter: 24,
      rules: (world, router) => cupRules(world, router, counts),
      onStep: () => counts.catches > 0,
    });
    expect(counts.catches).toBe(1);
    expect([counts.directLeft, counts.directRight]).toEqual(direct);
  });
});

describe("after the eject", () => {
  /** Catch, eject, touch `contacts`, and put the ball back above the cup. */
  function comesBack(...contacts: Contact[]): CupCounts {
    const drop = makeDrop();
    drop.until(() => drop.counts.catches === 1);
    drop.until(() => Math.hypot(drop.ball.x - CUP.x, drop.ball.y - CUP.y) > 0.25);
    expect(drop.counts.heldSteps).toBe(SAUCER_HOLD_STEPS);
    drop.touch(...contacts);
    drop.world.holdBall(drop.id, CUP.x, CUP.y - 0.3);
    drop.world.releaseBall(drop.id, 0, 2);
    drop.until(() => drop.counts.catches === 2);
    return drop.counts;
  }

  it("a ball that comes back without a bat is a return, and not direct", () => {
    expect(comesBack()).toMatchObject({ returns: 1, directLeft: 0, directRight: 0 });
    expect(comesBack(["wall", 100])).toMatchObject({ returns: 1 });
  });

  it("a ball that touched a bat first is none", () => {
    expect(comesBack(["flipper", 0])).toMatchObject({ returns: 0, directLeft: 1 });
  });

  it("counts a drain before a bat, and not one after it", () => {
    for (const [contacts, drains] of [
      [[], 1],
      [[["flipper", 0]], 0],
    ] as [Contact[], number][]) {
      const drop = makeDrop();
      drop.until(() => drop.counts.heldSteps === SAUCER_HOLD_STEPS && drop.ball.vx !== 0);
      drop.touch(...contacts, ["drain", 600]);
      expect(drop.counts.straightDrains).toBe(drains);
    }
  });

  /** Velocity (m/s) with which ball `seed` leaves the cup. */
  function ejectOf(setup: EjectSetup, seed = 0): readonly [number, number] {
    const drop = makeDrop(setup, seed);
    drop.until(() => drop.counts.catches === 1);
    drop.until(() => drop.ball.vx !== 0);
    return [drop.ball.vx, drop.ball.vy];
  }

  it("goes as in the game, or at the asked speed", () => {
    expect(ejectOf({})).toEqual([-0.85, 0]);
    expect(ejectOf({ ejectSpeed: 0.7 })).toEqual([-0.7, 0]);
  });

  it("varied: within 10% and 5 degrees, by the seed alone, and really different", () => {
    const seeds = Array.from({ length: 20 }, (_, i) => i);
    const all = seeds.map((seed) => ejectOf({ ejectJitter: true }, seed));
    const speeds = all.map(([vx, vy]) => Math.hypot(vx, vy) / 0.85);
    const angles = all.map(([vx, vy]) => (Math.atan2(vy, -vx) * 180) / Math.PI);
    expect(Math.min(...speeds)).toBeGreaterThanOrEqual(0.9);
    expect(Math.max(...speeds)).toBeLessThanOrEqual(1.1);
    expect(Math.max(...speeds) - Math.min(...speeds)).toBeGreaterThan(0.1);
    expect(Math.max(...angles.map(Math.abs))).toBeLessThanOrEqual(5);
    expect(Math.max(...angles) - Math.min(...angles)).toBeGreaterThan(5);
    expect(ejectOf({ ejectJitter: true }, 3)).toEqual(all[3]);
  });
});

describe("a row of balls", () => {
  const SEED = 1025;
  const row = (firstSeed: number, balls = 1, more: EjectSetup = {}) =>
    runSaucerBot({ table: TABLE_SPEC, firstSeed, balls, ...more });

  it.each([{}, { ejectJitter: true }])("the same seed gives the same ball, %o", (more) => {
    const first = row(SEED, 1, more);
    expect(first.catches).toBeGreaterThan(0);
    expect(row(SEED, 1, more)).toStrictEqual(first);
  });

  it("a varied eject changes the ball", () => {
    expect(row(SEED, 1, { ejectJitter: true }).mean).not.toBe(row(SEED).mean);
  });

  it("takes the time in the cup out of the ball's seconds", () => {
    const r = row(SEED);
    const counts = noCounts();
    const whole = playRowBall(TABLE_SPEC, SEED, (world, router) => cupRules(world, router, counts));
    expect(r.heldSteps).toBe(r.catches * SAUCER_HOLD_STEPS);
    expect(r.mean).toBeCloseTo(whole.seconds - r.catches, 9);
  });

  it("adds up its balls", () => {
    const both = row(1264, 2);
    const [a, b] = [row(1264), row(1265)];
    expect(both.balls).toBe(2);
    expect(both.mean).toBeCloseTo((a.mean + b.mean) / 2, 9);
    for (const key of ["catches", "direct", "returns", "heldSteps", "batHits"] as const) {
      expect(both[key], key).toBe(a[key] + b[key]);
    }
    expect(both.shareDirect).toBe(both.direct / both.catches);
  });

  it("without a cup nothing is caught, and the gate's activity would fail", () => {
    const table = tableWithCup("none");
    const setup = { table, firstSeed: SEED, balls: 1 };
    const r = runSaucerBot(setup);
    expect([r.catches, r.heldSteps]).toEqual([0, 0]);
    // The rules push no other ball, so it is the drain bot's own.
    expect(r.mean).toBe(playRowBall(table, SEED).seconds);
    expect(describeSaucerBot("x", setup, r)).toMatch(/^\[saucer-bot\] x, no cup: 1 balls/);
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      expect(() => reportActivity("saucer-bot/empty", { catches: r.catches }, ["catches"])).toThrow(
        /"catches" is 0/,
      );
    } finally {
      log.mockRestore();
    }
  });
});

describe("the settings of a gate", () => {
  it("are the shipped cup and 400 balls when nothing is set", () => {
    const { table, ...rest } = saucerGateSettings({ SAUCER_BOT_Y: "" });
    expect(table).toEqual(TABLE_SPEC);
    expect(rest).toEqual({ balls: 400, ejectSpeed: undefined, ejectJitter: false });
    expect(cupNumbers(table, rest)).toEqual({
      cupY: CUP.y,
      cupRadius: SAUCER_RADIUS_M,
      eject: 0.85,
      varied: 0,
    });
  });

  it("name another cup, which moves nothing else", () => {
    const { table, ...rest } = saucerGateSettings({
      SAUCER_BOT_BALLS: "1600",
      SAUCER_BOT_Y: "4.35",
      SAUCER_BOT_RADIUS: "0.1",
      SAUCER_BOT_EJECT: "0.7",
      SAUCER_BOT_JITTER: "1",
    });
    expect(rest).toEqual({ balls: 1600, ejectSpeed: 0.7, ejectJitter: true });
    expect(cupNumbers(table, rest)).toEqual({ cupY: 4.35, cupRadius: 0.1, eject: 0.7, varied: 1 });
    expect(table.filter((el, i) => el !== TABLE_SPEC[i]).map((el) => el.kind)).toEqual(["saucer"]);
  });

  it("leave the cup out for y none", () => {
    const { table } = saucerGateSettings({ SAUCER_BOT_Y: "none" });
    expect(table).toEqual(TABLE_SPEC.filter((el) => el.kind !== "saucer"));
    expect(cupNumbers(table, {})).toEqual({});
  });

  it.each([
    { SAUCER_BOT_Y: "4,35" },
    { SAUCER_BOT_RADIUS: "0" },
    { SAUCER_BOT_BALLS: "1.5" },
    { SAUCER_BOT_JITTER: "yes" },
  ])("refuse %o", (env) => {
    expect(() => saucerGateSettings(env)).toThrow(Object.keys(env)[0]);
  });
});
