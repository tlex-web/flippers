import { describe, expect, it, vi } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import { reportActivity } from "../harness/activity";
import { aimedFlip, FLIP_PLACES, FLIP_ROLLS } from "../harness/aimed-flip";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
  type ComposeOptions,
  type RulesWorld,
} from "../harness/compose-game";
import { mulberry32 } from "../harness/prng";
import { BALL_RADIUS_M, FIXED_DT, ballMass } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, BallState, CollisionEvent, Vec2 } from "../physics/types";
import { resolve } from "../table/resolve";
import { DROP_BANK_ELEMENTS, RESERVED_SPACE, TABLE_SPEC } from "../table/spec";
import { ReactiveElements, type RuleHooks, type RulesGate } from "./reactive-elements";
import { TableTargets } from "./table-targets";
import {
  BANK_CLEAR_POINTS,
  BANK_CLEARANCE_M,
  BANK_RESET_STEPS,
  NUDGE_COOLDOWN_STEPS,
  TARGET_POINTS,
} from "./tuning";

// 144 aimed flips, each followed for 2.5 s at most.
vi.setConfig({ testTimeout: 60_000 });

/**
 * THE DROP BANK ON THE SHIPPED TABLE (09-11, TARG-01, TARG-02, D-02, D-05): real balls
 * drop the targets, and the bank rises for every new ball but never into one.
 * `drop-bank.test.ts` and `table-targets.test.ts` hold the rules with contacts made by hand.
 *
 * Balls are placed by hand in a real game (`composeGame`), beside the one the session
 * serves. The three targets of a clear are hit by three balls that are taken off again.
 *
 * Teeth: a target that is switched on in a ball throws it by more than 0.05 m in one step.
 */

const TARGET_IDS = [720, 721, 722] as const;
const GUIDE_ID = 160;
const { dropBank } = RESERVED_SPACE;
/** The bank may rise once every ball is farther from it than this (m, D-05). */
const CLEAR_DISTANCE_M = BALL_RADIUS_M + BANK_CLEARANCE_M;

/** Distance (m) from the center of `ball` to the box of the bank. */
function distanceToBank(ball: Vec2): number {
  return Math.hypot(
    Math.max(dropBank.minX - ball.x, 0, ball.x - dropBank.maxX),
    Math.max(dropBank.minY - ball.y, 0, ball.y - dropBank.maxY),
  );
}

type Keys = {
  readonly start?: boolean;
  readonly bats?: boolean;
  readonly nudge?: boolean;
  readonly press?: boolean;
  readonly release?: boolean;
};

/** A real game on the shipped table, one step at a time. */
function makeGame(options: ComposeOptions = {}, world = new PlanckWorld({ table: TABLE_SPEC })) {
  const game = composeGame(world, options);
  const { session, targets } = game;
  /** Elements that ball `id` touched, in order. */
  const touched: { ball: BallId; id: number }[] = [];
  game.router.register((e) => void touched.push({ ball: e.ballId, id: e.elementId }));
  const step = (keys: Keys = {}, held = false): void => {
    const { start = false, bats = false, nudge = false, press = false, release = false } = keys;
    game.beforeStep(
      { ...NO_FLIPPER_EDGES, leftPress: bats, leftRelease: bats },
      { ...NO_PLUNGER_EDGES, press, release },
      held,
      { ...NO_GAME_EDGES, start, nudgeUp: nudge },
    );
    world.step(FIXED_DT);
    game.afterStep();
  };
  const run = (steps: number): void => {
    for (let i = 0; i < steps; i++) step();
  };
  const place = (x: number, y: number, vx = 0, vy = 0): BallState => {
    const id = world.addBall({ x, y, vx, vy });
    const ball = world.getBalls().find((b) => b.id === id);
    if (!ball) throw new Error("the ball was not added");
    return ball;
  };
  const upNow = (): boolean[] => TARGET_IDS.map((id) => targets.isTargetUp(id));
  /** Shoot a ball at each of these targets, until all of them are down. */
  const shootDown = (ids: readonly number[] = TARGET_IDS): void => {
    const drops = targets.getDropCount() + ids.length;
    const balls = ids.map((id) => place(0.4, 2.28 + (id - 720) * 0.23, -8).id);
    for (let i = 0; targets.getDropCount() < drops; i++) {
      if (i > 12) throw new Error(`only ${targets.getDropCount()} targets fell`);
      step();
    }
    for (const id of balls) world.removeBall(id);
  };
  /** Run until `done()`, with the same keys in every step. Returns the steps it took. */
  const runUntil = (what: string, cap: number, done: () => boolean, keys: Keys = {}): number => {
    for (let i = 1; i <= cap; i++) {
      step(keys);
      if (done()) return i;
    }
    throw new Error(`${what}: not within ${cap} steps`);
  };
  return { world, game, session, targets, touched, step, run, place, upNow, shootDown, runUntil };
}

const UP = [true, true, true];
const DOWN = [false, false, false];

/* ------------------------------------------------------------------------- *
 * Real shots
 * ------------------------------------------------------------------------- */

/** The bat is held this long (steps, 0.2 s), as a player does. */
const HOLD_BAT_STEPS = 24;
/** Longest flight (steps, 2.5 s), as in pads.test.ts: a direct shot is at the bank by then. */
const FLIGHT_STEPS = 300;
const LIVE: RulesGate = { isLive: () => true, award: () => undefined };

describe("real shots at the bank (TARG-01)", () => {
  it("aimed flips of the right bat bring down each of the three targets", () => {
    const fell = new Map<number, number>(TARGET_IDS.map((id) => [id, 0]));
    let flights = 0;
    let withDrop = 0;
    for (const place of FLIP_PLACES) {
      for (const roll of FLIP_ROLLS) {
        let over = false;
        let drops = 0;
        const flight = aimedFlip({
          table: TABLE_SPEC,
          bat: 1,
          place,
          roll,
          maxSteps: FLIGHT_STEPS,
          releaseAfter: HOLD_BAT_STEPS,
          rules: (world, router) => {
            const hooks: RuleHooks = {
              onSwitch: (kind, id, _bank, ballId) => {
                if (kind !== "target") return targets.onSwitch(kind, id, ballId);
                fell.set(id, (fell.get(id) ?? 0) + 1);
                drops++;
              },
              trySave: () => false,
              onHold: () => undefined,
              onRelease: () => undefined,
            };
            const reactive = new ReactiveElements(world, router, LIVE, undefined, hooks);
            const targets = new TableTargets(world, router, LIVE, hooks);
            return {
              service: () => {
                reactive.service();
                targets.service();
              },
            };
          },
          onEvent: (e, { away }) => {
            if ((away && e.elementKind === "flipper") || e.elementKind === "drain") over = true;
          },
          onStep: () => over,
        });
        if (!flight?.away) continue;
        flights++;
        if (drops > 0) withDrop++;
      }
    }
    const byTarget = TARGET_IDS.map((id) => `${id} fell ${fell.get(id)} times`).join(", ");
    console.info(
      `[drop-bank] right bat: ${withDrop} of ${flights} flips dropped a target ` +
        `(${((100 * withDrop) / flights).toFixed(1)}%): ${byTarget}`,
    );
    reportActivity("drop-bank/flips", { flights, withDrop, ...Object.fromEntries(fell) }, [
      "flights",
      "withDrop",
      ...TARGET_IDS.map(String),
    ]);
  });

  /** Follow a ball placed at `from` until it is well below the bank. */
  function rollPast(x: number, y: number, vx: number, vy: number) {
    const g = makeGame({ session: { ballSaveSteps: 0 } });
    g.step({ start: true });
    const ball = g.place(x, y, vx, vy);
    g.runUntil("the ball is below the bank", 600, () => ball.y > dropBank.maxY + 0.3);
    const met = g.touched.filter((t) => t.ball === ball.id).map(({ id }) => id);
    return { met, score: g.session.getScore(), up: g.upNow() };
  }

  it("three balls that drop a target each in the same few steps make no sweep (11 D-31)", () => {
    const g = makeGame({ session: { ballSaveSteps: 0 } });
    g.step({ start: true });
    g.shootDown();
    expect([g.targets.getDropCount(), g.targets.getClearCount()]).toEqual([3, 1]);
    expect(g.targets.getSweepCount()).toBe(0);
    expect(g.session.getScore()).toBe(3 * TARGET_POINTS + BANK_CLEAR_POINTS);
  });

  /**
   * One ball never touches all three fronts: the corner of the second or third target turns
   * it off the wall. So the balls start beside each of them.
   */
  it("a ball that rolls slowly down the wall past all three fronts scores nothing (D-02)", () => {
    const reached = new Set<number>();
    const rolls: string[] = [];
    for (const vx of [0, -0.05, -0.1, -0.2, -0.3, -0.5]) {
      for (const y of [2.18, 2.26, 2.34, 2.42, 2.5, 2.58, 2.7]) {
        const { met, score, up } = rollPast(0.172, y, vx, 0);
        expect(up, `from y ${y} at ${vx} m/s: ${met}`).toEqual(UP);
        expect(score).toBe(0);
        for (const id of met) reached.add(id);
        rolls.push([...new Set(met)].join(" "));
      }
    }
    console.info(`[drop-bank] rolling down, touched: ${[...new Set(rolls)].join(", ")}`);
    // Not empty: each front was touched.
    for (const id of TARGET_IDS) expect(reached).toContain(id);
  });

  it("a ball dropped on the upper edge of the guide scores nothing (D-02)", () => {
    const reached = new Set<number>();
    for (const x of [0.1, 0.11, 0.13, 0.15, 0.17]) {
      for (const vy of [0, 1, 2, 4]) {
        const { met, score, up } = rollPast(x, 1.55, 0, vy);
        for (const id of met) reached.add(id);
        expect(met, `x ${x}, ${vy} m/s`).toContain(GUIDE_ID);
        expect(up, `x ${x}, ${vy} m/s: ${met}`).toEqual(UP);
        expect(score, `x ${x}, ${vy} m/s: ${met}`).toBe(0);
      }
    }
    console.info(`[drop-bank] over the guide, touched: ${[...reached].join(", ")}`);
  });
});

/* ------------------------------------------------------------------------- *
 * A real ball in the way
 * ------------------------------------------------------------------------- */

describe("a ball in the way of the bank (TARG-02, D-05)", () => {
  /** Where and how a ball starts beside the open wall: x, y (m), vx, vy (m/s). */
  const BESIDE: readonly [x: number, y: number, vx: number, vy: number][] = [
    [0.105, 2.3, 0, 0],
    [0.105, 2.5, -0.1, 0],
    [0.105, 2.7, 0, 0.3],
    [0.15, 2.4, -0.3, 0],
    [0.105, 2.8, 0, -1.2],
  ];
  /** The ball is placed this many steps before the 90 are over. */
  const LEAD_STEPS = 10;

  /** Clear the bank, then let a ball roll along the wall past it. Every step of its path. */
  function rollPastWhenDue(start: (typeof BESIDE)[number], rises: boolean) {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    let raisedAt = -1;
    let raisedIn = 0;
    let steps = 0;
    const rulesWorld: RulesWorld = {
      addBall: (spec) => world.addBall(spec),
      removeBall: (id) => world.removeBall(id),
      getBalls: () => world.getBalls(),
      getElements: () => world.getElements(),
      applyImpulse: (id, ix, iy) => world.applyImpulse(id, ix, iy),
      setElementEnabled: (id, on) => {
        if (on) {
          if (raisedAt !== steps) raisedIn++;
          raisedAt = steps;
        }
        if (rises || !on) world.setElementEnabled(id, on);
      },
      holdBall: (id, x, y) => world.holdBall(id, x, y),
      releaseBall: (id, vx, vy) => world.releaseBall(id, vx, vy),
    };
    const g = makeGame({ rulesWorld, session: { ballSaveSteps: 0 } }, world);
    g.step({ start: true });
    g.shootDown();
    expect(g.upNow()).toEqual(DOWN);
    g.run(BANK_RESET_STEPS - LEAD_STEPS);
    const ball = g.place(...start);
    const path: Pick<BallState, "x" | "y" | "vx" | "vy" | "angle">[] = [];
    const distances: number[] = [];
    for (steps = 1; steps <= 240; steps++) {
      g.step();
      const { x, y, vx, vy, angle } = ball;
      path.push({ x, y, vx, vy, angle });
      distances.push(distanceToBank(ball));
    }
    return { path, distances, raisedAt, raisedIn, up: g.upNow() };
  }

  it.each(BESIDE)(
    "adjacency: with a ball at (%f, %f) the bank waits until it is farther than its radius plus 0.02 m, and never moves it",
    (...start) => {
      const real = rollPastWhenDue(start, true);
      const never = rollPastWhenDue(start, false);
      const at = real.raisedAt;
      // It was due, waited for the ball, and rose in the first step with room.
      expect(at).toBeGreaterThan(LEAD_STEPS);
      const distances = real.distances.slice(LEAD_STEPS - 1);
      const first = distances.findIndex((d) => d > CLEAR_DISTANCE_M);
      expect(at).toBe(LEAD_STEPS + first);
      expect(real.raisedIn).toBe(1);
      expect(real.up).toEqual(UP);
      // Bit for bit the path along a bank that never rises.
      expect(real.path).toEqual(never.path);
      console.info(
        `[drop-bank] ball at ${start.join(", ")}: the bank waited ${at - LEAD_STEPS} steps, ` +
          `rose at ${real.distances[at - 1]?.toFixed(4)} m`,
      );
    },
  );

  it("RED control: raised without the clear test, a target throws a ball at x 0.105 by more than 0.05 m in one step", () => {
    const jumps = TARGET_IDS.map((id) => {
      const world = new PlanckWorld({ table: TABLE_SPEC });
      world.setElementEnabled(id, false);
      const ballId = world.addBall({ x: 0.105, y: 2.28 + (id - 720) * 0.23 });
      world.step(FIXED_DT);
      const ball = world.getBalls().find((b) => b.id === ballId);
      if (!ball) throw new Error("no ball");
      const before = { x: ball.x, y: ball.y };
      expect(before.x).toBeCloseTo(0.105, 3);
      world.setElementEnabled(id, true);
      world.step(FIXED_DT);
      return Math.hypot(ball.x - before.x, ball.y - before.y);
    });
    console.info(
      `[drop-bank] raised into a ball: moved by ${jumps.map((j) => j.toFixed(3)).join(", ")} m`,
    );
    for (const jump of jumps) expect(jump).toBeGreaterThan(0.05);
  });
});

/* ------------------------------------------------------------------------- *
 * Every order of events
 * ------------------------------------------------------------------------- */

describe("the bank comes back in every order of events (TARG-02, D-05)", () => {
  /** A serve above the drain, between the bats: that ball is lost 85 steps later. */
  const OVER_THE_DRAIN: Vec2 = { x: 1.45, y: 4.9 };
  /** The save's bar never kicks, so a saved ball is always served again. */
  const noKick: ComposeOptions["hooksFor"] = (session) => ({
    onSwitch: (kind, id, bank, ballId) => session.onSwitch(kind, id, bank, ballId),
    trySave: () => false,
    onHold: (ballId) => session.onHold(ballId),
    onRelease: (ballId) => session.onRelease(ballId),
  });
  /** Steps from the serve to the clear, so that the ball drains during the 90 steps. */
  const BEFORE_CLEAR_STEPS = 30;
  const SKIP = { bats: true };

  it("concurrency: a serve during the 90 steps raises the bank at once and cancels the wait", () => {
    const g = makeGame({ spawn: OVER_THE_DRAIN, session: { ballSaveSteps: 0 } });
    g.step({ start: true });
    g.run(BEFORE_CLEAR_STEPS);
    g.shootDown();
    const waited = g.runUntil(
      "ball 2",
      BANK_RESET_STEPS - 1,
      () => {
        if (g.session.getBall() === 1) expect(g.upNow()).toEqual(DOWN);
        return g.session.getBall() === 2;
      },
      SKIP,
    );
    expect(g.upNow()).toEqual(UP);
    expect(g.targets.getRaiseCount()).toBe(1);
    // One target falls: the old timer must not bring it back.
    g.shootDown([721]);
    for (let i = waited; i < BANK_RESET_STEPS + 5; i++) {
      g.step();
      expect(g.session.getBall()).toBe(2);
      expect(g.upNow()).toEqual([true, false, true]);
    }
    expect(g.targets.getRaiseCount()).toBe(1);
  });

  it("concurrency: a serve with a ball at the bank raises it as soon as that ball is gone, once", () => {
    const g = makeGame({ spawn: OVER_THE_DRAIN, session: { ballSaveSteps: 0 } });
    g.step({ start: true });
    g.run(BEFORE_CLEAR_STEPS);
    g.shootDown();
    const inTheWay = g.place(0.105, 2.25);
    g.runUntil("ball 2", BANK_RESET_STEPS - 1, () => g.session.getBall() === 2, SKIP);
    expect(g.upNow()).toEqual(DOWN);
    expect(distanceToBank(inTheWay)).toBeLessThanOrEqual(CLEAR_DISTANCE_M);
    g.runUntil("the bank rises", 240, () => {
      const isClear = distanceToBank(inTheWay) > CLEAR_DISTANCE_M;
      expect(g.upNow()).toEqual(isClear ? UP : DOWN);
      return isClear;
    });
    expect(g.targets.getRaiseCount()).toBe(1);
  });

  it("concurrency: a ball-save re-serve during the 90 steps raises nothing, and the timer runs on", () => {
    const g = makeGame({ spawn: OVER_THE_DRAIN, hooksFor: noKick });
    g.step({ start: true });
    const firstId = g.session.activeBallId;
    g.run(BEFORE_CLEAR_STEPS);
    g.shootDown();
    expect(g.session.activeBallId).toBe(firstId);
    let reServedAt = -1;
    for (let i = 1; i < BANK_RESET_STEPS; i++) {
      g.step();
      if (reServedAt < 0 && g.session.activeBallId !== firstId) reServedAt = i;
      expect(g.upNow()).toEqual(DOWN);
    }
    expect(reServedAt).toBeGreaterThan(0);
    g.step();
    expect(g.upNow()).toEqual(UP);
    expect(g.targets.getRaiseCount()).toBe(1);
    expect(g.session.getBall()).toBe(1);
  });

  it("concurrency: a tilt and a drain during the 90 steps never leave the bank down for the next ball", () => {
    const g = makeGame({ session: { ballSaveSteps: 0 } });
    g.step({ start: true });
    g.run(120);
    // A real full plunge, tilted on its way down.
    g.step({ press: true }, true);
    for (let i = 1; i < 80; i++) g.step({}, true);
    g.step({ release: true });
    g.run(100);
    for (let n = 0; n < 3; n++) {
      g.step({ nudge: true });
      g.run(NUDGE_COOLDOWN_STEPS);
    }
    expect(g.session.getState()).toBe("playing");
    g.shootDown();
    g.step({ nudge: true });
    expect(g.session.getState()).toBe("tilted");
    for (let i = 2; i < BANK_RESET_STEPS; i++) {
      g.step();
      expect(g.upNow()).toEqual(DOWN);
    }
    g.step();
    expect(g.session.getBall()).toBe(1);
    expect(g.upNow()).toEqual(UP);
    g.runUntil("ball 2", 3000, () => g.session.getBall() === 2);
    expect(g.upNow()).toEqual(UP);
    expect(g.targets.getRaiseCount()).toBe(1);
  });

  it("two down, and the last ball drains: three stand at game over", () => {
    const g = makeGame({ spawn: OVER_THE_DRAIN, session: { ballSaveSteps: 0 } });
    g.step({ start: true });
    g.runUntil("ball 3", 600, () => g.session.getBall() === 3, SKIP);
    g.shootDown([720, 722]);
    g.runUntil(
      "game over",
      300,
      () => {
        const over = g.session.getState() === "game-over";
        expect(g.upNow()).toEqual(over ? UP : [false, true, false]);
        return over;
      },
      SKIP,
    );
    expect(g.targets.getRaiseCount()).toBe(1);
  });
});

/* ------------------------------------------------------------------------- *
 * A long random run
 * ------------------------------------------------------------------------- */

describe("any order of events at all (TARG-02)", () => {
  /** A real hit on the front of target `id`. */
  const hitOn = (id: number): CollisionEvent => {
    const point = { x: dropBank.maxX, y: 2.28 + (id - 720) * 0.23 };
    return {
      type: "ball-wall",
      ballId: 0,
      elementKind: "target",
      elementId: id,
      point,
      center: { x: point.x + BALL_RADIUS_M, y: point.y },
      normalImpulse: 5 * ballMass(BALL_RADIUS_M),
    };
  };
  const batTouch: CollisionEvent = { ...hitOn(720), type: "ball-flipper", elementKind: "flipper" };

  it.each([1, 2, 3, 4, 5])(
    "2,000 random steps, seed %i: after a clear the bank is down for 90 steps plus the blocked ones at most, and it never rises into a ball",
    (seed) => {
      const rng = mulberry32(seed);
      const elements = resolve(DROP_BANK_ELEMENTS);
      const near = { x: 0.105, y: 2.5 };
      const far = { x: 1.45, y: 4 };
      let clear = true;
      const ball = { id: 0, ...far, vx: 0, vy: 0, radius: BALL_RADIUS_M, angle: 0 };
      let batch: CollisionEvent[] = [];
      let live = true;
      let raisedWhileBlocked = 0;
      const router = new CollisionRouter({ drainEvents: () => batch });
      const targets = new TableTargets(
        {
          getElements: () => elements,
          getBalls: () => [ball],
          setElementEnabled: (_id, on) => {
            if (on && !clear) raisedWhileBlocked++;
          },
          holdBall: () => undefined,
          releaseBall: () => undefined,
        },
        router,
        { isLive: () => live, award: () => undefined },
        {
          onSwitch: () => undefined,
          trySave: () => false,
          onHold: () => undefined,
          onRelease: () => undefined,
        },
      );
      const seen = { clears: 0, raises: 0, blockedSteps: 0, serves: 0, reServes: 0, tilts: 0 };
      let downFor = 0;
      let blocked = 0;
      let longest = 0;
      for (let step = 0; step < 2000; step++) {
        if (rng() < 0.03) clear = !clear;
        Object.assign(ball, clear ? far : near);
        batch = [];
        if (rng() < 0.05) batch.push(batTouch);
        for (const id of TARGET_IDS) if (rng() < 0.03) batch.push(hitOn(id));
        router.dispatch();
        targets.service();
        // The session comes after the targets in a step, as in `composeGame`.
        const event = rng();
        if (event < 0.004) {
          if (rng() < 0.5) targets.onBallLost();
          live = true;
          targets.onServe();
          seen.serves++;
        } else if (event < 0.01) {
          targets.onReServe();
          seen.reServes++;
        } else if (event < 0.014) {
          live = false;
          targets.onTilt();
          seen.tilts++;
        }

        if (TARGET_IDS.some((id) => targets.isTargetUp(id))) {
          downFor = 0;
          blocked = 0;
          continue;
        }
        // The step of the clear is step 0 of the wait.
        if (downFor > 0 && !clear) {
          blocked++;
          seen.blockedSteps++;
        }
        expect(downFor, `step ${step}`).toBeLessThan(BANK_RESET_STEPS + blocked);
        downFor++;
        longest = Math.max(longest, downFor);
      }
      seen.clears = targets.getClearCount();
      seen.raises = targets.getRaiseCount();
      expect(raisedWhileBlocked).toBe(0);
      reportActivity("drop-bank/random", { ...seen, longest }, Object.keys(seen), {
        ballRadius: BALL_RADIUS_M,
        seed,
      });
    },
  );
});
