import { describe, expect, it } from "vitest";

import type { MultiballRules } from "../game/game-session";
import { NO_BALL } from "../game/ball-ledger";
import { NUDGE_COOLDOWN_STEPS, SELF_START_REST_STEPS } from "../game/tuning";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
} from "../harness/compose-game";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId } from "../physics/types";
import { FixedStepLoop } from "../sim/loop";
import { CHUTE_X, PLUNGER_REST } from "../table/spec";
import { PLUNGER_SETTLE_STEPS, PlungerMotion } from "./plunger-motion";

/** Milliseconds of a frame at 60 Hz: two fixed steps. */
const FRAME_MS = 1000 / 60;

/** Rules of a multiball that a test sets by hand. */
class HandRules implements MultiballRules {
  running = true;
  isRunning(): boolean {
    return this.running;
  }
  isDrainSaved(): boolean {
    return true;
  }
  onBallsLeft(): void {}
}

/** The real game on the real table, its first ball on the plunger, with the motion as in main.ts. */
function rig() {
  const world = new PlanckWorld();
  const { session, plunger, beforeStep, afterStep } = composeGame(world, {
    session: { ballSaveSteps: 0 },
    lockRules: false,
  });
  const rules = new HandRules();
  session.attachMultiball(rules);
  const motion = new PlungerMotion(session, plunger);
  let started = false;
  let nudgeLeft = false;
  let press = false;
  let release = false;
  let held = false;
  const loop = new FixedStepLoop(world);
  const top = (): void => {
    const edges = { ...NO_PLUNGER_EDGES, press, release };
    press = release = false;
    beforeStep(NO_FLIPPER_EDGES, edges, held, { ...NO_GAME_EDGES, start: !started, nudgeLeft });
    started = true;
    nudgeLeft = false;
  };
  const bottom = (): void => {
    afterStep();
    motion.update();
  };
  /** Run `ms` and say what is drawn: the pull of the plunger and how high ball `id` is. */
  const frame = (ms: number, id: BallId = NO_BALL) => {
    const before = plunger.getSelfLaunchCount();
    loop.advance(ms, top, bottom);
    const at = (balls: typeof loop.current) => balls.find((b) => b.id === id)?.y ?? NaN;
    const y = at(loop.previous) + (at(loop.current) - at(loop.previous)) * loop.alpha;
    return {
      pull: motion.pullAt(plunger.getCharge(), loop.alpha),
      launched: plunger.getSelfLaunchCount() - before,
      y,
    };
  };
  const step = (id?: BallId) => frame(1000 / 120 + 1e-9, id);
  const key = (down: boolean): void => {
    held = down;
    if (down) press = true;
    else release = true;
  };
  const feed = (): BallId => (session as unknown as { feedBall(): BallId }).feedBall();
  return {
    ...{ world, session, plunger, rules, motion, frame, step, key, feed },
    nudge: (): void => void (nudgeLeft = true),
  };
}

describe("PlungerMotion: a ball that starts by itself shows the plunger (session 1, 11-17)", () => {
  // A frame can begin on either of its two steps, and at any place between two steps.
  it.each([0, 1.5, 4, 6.5, 8])(
    "at 60 Hz it is pulled back in three frames or more, and in front when the ball leaves (offset %f ms)",
    (offset) => {
      const { session, frame } = rig();
      frame(offset);
      const drawn: { pull: number; y: number; launched: number }[] = [];
      let id = NO_BALL;
      for (let i = 0; i < 20 && !drawn.some(({ launched }) => launched); i++) {
        const now = frame(FRAME_MS, id);
        if (id === NO_BALL) id = session.activeBallId;
        else drawn.push(now);
      }
      const start = drawn.findIndex(({ launched }) => launched === 1);
      expect(start).toBeGreaterThan(0);
      const pulls = drawn.slice(0, start).map(({ pull }) => pull);
      expect(pulls.filter((p) => p > 0.3).length).toBeGreaterThanOrEqual(3);
      expect(pulls.at(-1)).toBe(1);
      expect(pulls).toEqual([...pulls].sort((a, b) => a - b));
      // The ball lay still in all of them and moves in the frame in which the plunger is in front.
      const rest = drawn[start - 1]?.y ?? NaN;
      expect(rest).toBeCloseTo(PLUNGER_REST.y, 1);
      expect(drawn[start]?.y).toBeLessThanOrEqual(rest);
      expect(drawn[start]?.pull).toBeLessThanOrEqual(0);
      expect(frame(FRAME_MS, id).y).toBeLessThan(rest - 0.1);
    },
  );

  it("follows through beyond its place and is back there after the settling, for good", () => {
    const { step, plunger, motion } = rig();
    while (plunger.getSelfLaunchCount() === 0) step();
    const after: number[] = [];
    for (let i = 1; i < PLUNGER_SETTLE_STEPS; i++) after.push(step().pull);
    expect(Math.min(...after)).toBeLessThan(-0.5);
    expect(Math.min(...after)).toBeGreaterThanOrEqual(-1);
    for (let i = 0; i < 20; i++) expect(step().pull).toBeCloseTo(0, 12);
    expect(motion.pullAt(0, 0.5)).toBe(0);
  });

  it("never goes back a second time without a start: one pull and one snap for one ball", () => {
    const { step, plunger } = rig();
    let pulls = 0;
    let last = 0;
    for (let i = 0; i < 100; i++) {
      const { pull } = step();
      if (pull > 0 && last <= 0) pulls++;
      last = pull;
    }
    expect([pulls, plunger.getSelfLaunchCount()]).toEqual([1, 1]);
  });

  it("two balls on each other: a pull and a snap for the upper one, then the same for the lower one", () => {
    const { step, feed, session, plunger, world } = rig();
    step();
    feed();
    const events: string[] = [];
    let last = 0;
    for (let i = 0; i < 400 && plunger.getSelfLaunchCount() < 2; i++) {
      const chute = world.getBalls().filter((b) => b.x + b.radius >= CHUTE_X).length;
      const { pull, launched } = step();
      if (pull > 0 && last <= 0) events.push(`pull, ${chute} in the chute`);
      if (launched) events.push(last > 0.99 && pull <= 0 ? "snap" : `no snap: ${last}, ${pull}`);
      last = pull;
    }
    expect(session.getBallCount()).toBe(2);
    expect(events).toEqual(["pull, 2 in the chute", "snap", "pull, 1 in the chute", "snap"]);
  });

  it.each([1.5, 4, 5])(
    "does not twitch under a ball that bounces in the chute (it falls from y = %f m)",
    (y) => {
      const { step, session, world, plunger } = rig();
      step();
      const id = session.activeBallId;
      world.holdBall(id, PLUNGER_REST.x, y);
      world.releaseBall(id, 0, 0);
      let pulls = 0;
      let last = 0;
      let broken = 0;
      for (let i = 0; plunger.getSelfLaunchCount() === 0; i++) {
        if (i > 1200) throw new Error("the ball did not start");
        const rest = session.getSelfStartRest();
        const { pull } = step();
        if (rest > 0 && session.getSelfStartRest() === 0) broken++;
        if (pull > 0 && last === 0) pulls++;
        last = pull;
      }
      expect(broken, "rests at the top of a bounce").toBeGreaterThan(0);
      expect(pulls).toBe(1);
    },
  );

  it("goes back without a snap when the rest is broken off", () => {
    const { step, session, world, plunger } = rig();
    for (let i = 0; i < 9; i++) step();
    expect(step().pull).toBeGreaterThan(0.8);
    // Too weak to leave the chute.
    world.applyImpulse(session.activeBallId, 0, -0.02);
    step(); // its tick still finds the ball at rest
    const back = [step(), step(), step(), step()].map(({ pull }) => pull);
    expect(plunger.getSelfLaunchCount()).toBe(0);
    for (const [i, pull] of back.entries()) {
      expect(pull).toBeGreaterThan(0);
      expect(pull).toBeLessThan(back[i - 1] ?? 1);
    }
    for (let i = 0; i < 8; i++) expect(step().pull).toBeGreaterThanOrEqual(0);
  });

  it("snaps under a held launch key too, and then shows the player's own pull again", () => {
    const { step, key, plunger } = rig();
    step();
    key(true);
    let last = 0;
    for (;;) {
      const { pull, launched } = step();
      if (launched) {
        expect(last).toBe(1);
        expect(pull).toBeLessThanOrEqual(0);
        break;
      }
      expect(pull).toBeGreaterThanOrEqual(plunger.getCharge());
      last = pull;
    }
    for (let i = 0; i < PLUNGER_SETTLE_STEPS; i++) step();
    expect(plunger.getCharge()).toBeGreaterThan(0.2);
    expect(step().pull).toBe(plunger.getCharge());
    key(false);
    expect(step().pull).toBe(0);
  });

  it("a full pull of the player that waits for the ball snaps as well", () => {
    const { step, key, plunger, rules, feed, world, session } = rig();
    rules.running = false;
    step();
    world.removeBall(session.activeBallId);
    key(true);
    for (let i = 0; i < 100; i++) step();
    expect(step().pull).toBe(1);
    rules.running = true;
    feed();
    let drawn = step();
    while (!drawn.launched) {
      expect(drawn.pull).toBe(1);
      drawn = step();
    }
    expect(drawn.pull).toBeLessThanOrEqual(0);
    expect(plunger.getCharge()).toBe(1);
  });

  it("the end of the multiball while the ball waits changes nothing: it still starts by itself", () => {
    const { step, rules, plunger } = rig();
    for (let i = 0; i < 6; i++) step();
    rules.running = false;
    let last = 0;
    for (let i = 0; plunger.getSelfLaunchCount() === 0; i++) {
      if (i > SELF_START_REST_STEPS) throw new Error("the ball did not start");
      last = step().pull;
    }
    expect(last).toBeLessThanOrEqual(0);
  });

  it("a tilt that takes both balls off the plunger: back to its place, and no snap", () => {
    const { step, feed, nudge, session, plunger, rules } = rig();
    rules.running = false;
    step();
    feed();
    for (let i = 0; i < 3 * (NUDGE_COOLDOWN_STEPS + 1); i++) {
      if (i % (NUDGE_COOLDOWN_STEPS + 1) === 0) nudge();
      step();
    }
    expect([session.getState(), session.getBallCount()]).toEqual(["playing", 2]);
    rules.running = true;
    let waited = 0;
    while (step().pull < 0.8) if (++waited > 100) throw new Error("no pull");
    nudge();
    const drawn: number[] = [];
    for (let i = 0; i < 60; i++) {
      drawn.push(step().pull);
      // Both are given up on the step of the tilt, so the turn is over.
      if (i === 0) expect([session.getState(), session.isBonusForfeit()]).toEqual(["bonus", true]);
    }
    expect(plunger.getSelfLaunchCount()).toBe(0);
    expect(session.getBallCount()).toBe(0);
    expect(Math.min(...drawn)).toBe(0);
    expect(drawn.at(-1)).toBe(0);
  });

  it("is the player's charge to the last bit while no ball starts by itself", () => {
    const { step, key, plunger, rules, session, motion } = rig();
    rules.running = false;
    for (let i = 0; i < 30; i++) expect(step().pull).toBe(0);
    key(true);
    for (let i = 0; i < 90; i++) {
      step();
      for (const alpha of [0, 0.3, 0.99]) {
        expect(motion.pullAt(plunger.getCharge(), alpha)).toBe(plunger.getCharge());
      }
    }
    key(false);
    for (let i = 0; i < 40; i++) expect(step().pull).toBe(0);
    expect(session.getBallRole(session.activeBallId)).not.toBeNull();
    expect(plunger.getReleaseCount()).toBe(1);
  });

  it("stands still while no step runs", () => {
    const { step, frame } = rig();
    for (let i = 0; i < 5; i++) step();
    const { pull } = frame(0);
    expect(pull).toBeGreaterThan(0);
    for (let i = 0; i < 100; i++) expect(frame(0).pull).toBe(pull);
  });

  it("changes nothing in the game: two balls that start by themselves, with and without it", () => {
    const [drawn, bare] = [true, false].map((attached) => {
      const { step, feed, world, motion, plunger, session } = rig();
      if (!attached) motion.update = () => {};
      step();
      feed();
      const path: number[] = [];
      for (let i = 0; i < 400; i++) {
        step();
        for (const b of world.getBalls()) path.push(b.id, b.x, b.y, b.vx, b.vy, b.angle);
        path.push(plunger.getSelfLaunchCount(), session.getScore());
      }
      expect(plunger.getSelfLaunchCount()).toBeGreaterThanOrEqual(2);
      return path;
    });
    expect(drawn).toEqual(bare);
  });
});
