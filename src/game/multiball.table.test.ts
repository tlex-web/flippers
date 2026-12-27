import { afterEach, describe, expect, it, vi } from "vitest";

import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
} from "../harness/compose-game";
import { madeUpHit, TableWithHits } from "../harness/table-with-hits";
import type { GameEdges } from "../input/game-input";
import type { PlungerEdges } from "../input/plunger-input";
import { FIXED_DT } from "../physics/constants";
import type { BallId, BallState, Vec2 } from "../physics/types";
import { CHUTE_X, RESERVED_SPACE, SAUCER_RADIUS_M } from "../table/spec";
import { NO_MISSION } from "./missions";
import { Multiball } from "./multiball";

// Heavy simulation suite: the 5 s default timeout is too tight under load.
vi.setConfig({ testTimeout: 30_000 });

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Lock, second ball and start of Double Dawn in the game of main.ts (`composeGame`) on the
 * shipped table (plan 11-07, LOCK-01, MBALL-01). The rules by themselves are in
 * multiball.test.ts.
 *
 * Everything reaches the rules as it does in the game: a target, a bat, a rollover and a drain as
 * events on the bus, a catch as a ball that falls into the cup, a launch as key edges. The test
 * holds a ball in play still where it would only wait, so that nothing else is hit.
 */

/** Times in steps and points, written out: a changed value of tuning.ts has to show here. */
const HOLD = 120;
const WARNING = 60;
const CATCH_POINTS = 2500;
const EJECT_SPEED = 0.85;
/** Charge of a full plunge, and of one that falls back (11-RESEARCH, question 5). */
const FULL_PLUNGE = 100;
/** Steps from the release of a full plunge until the ball is clear of the chute, with room. */
const OUT_OF_CHUTE_CAP = 120;

const CUP = RESERVED_SPACE.saucer.center;
/** 1 cm outside the capture radius, right above the cup. */
const ABOVE: Vec2 = { x: CUP.x, y: CUP.y - SAUCER_RADIUS_M - 0.01 };
/** On the way there, so that the ball comes from above. */
const FAR_ABOVE: Vec2 = { x: CUP.x, y: 3.5 };
/** Steps after which a ball sent off is clear of the cup. */
const CLEAR_OF_CUP = 40;

/** Height (m) of each drop target. */
const TARGET_Y = { 720: 2.28, 721: 2.51, 722: 2.74 } as const;
type TargetId = keyof typeof TARGET_Y;

interface Keys {
  readonly game?: Partial<GameEdges>;
  readonly plunger?: Partial<PlungerEdges>;
  readonly plungerHeld?: boolean;
}

interface GameOptions {
  readonly lockRules?: boolean;
  readonly ballSaveSteps?: number;
}

/** A started game whose first ball hangs still in play, over the cup. */
function makeGame({ lockRules = true, ballSaveSteps = 0 }: GameOptions = {}) {
  const world = new TableWithHits();
  const game = composeGame(world, { lockRules, session: { ballSaveSteps } });
  const { session, targets, missions, multiball } = game;

  const step = (keys: Keys = {}): void => {
    game.beforeStep(
      NO_FLIPPER_EDGES,
      { ...NO_PLUNGER_EDGES, ...keys.plunger },
      keys.plungerHeld ?? false,
      { ...NO_GAME_EDGES, ...keys.game },
    );
    world.step(FIXED_DT);
    game.afterStep();
  };
  const steps = (n: number): void => {
    for (let i = 0; i < n; i++) step();
  };
  /** Step until `done()`. Returns the steps it took, and throws after `cap`. */
  const until = (done: () => boolean, cap: number, what: string): number => {
    for (let i = 0; ; i++) {
      if (done()) return i;
      if (i >= cap) {
        throw new Error(
          `${what}: not within ${cap} steps (${session.getState()}, ${multiball.getPhase()})`,
        );
      }
      step();
    }
  };
  const ball = (id: BallId): BallState => {
    const b = world.getBalls().find((other) => other.id === id);
    if (!b) throw new Error(`ball ${id} is not on the table`);
    return b;
  };
  /** Hold ball `id` still at a place in play, outside the rules: no role changes by it. */
  const park = (id: BallId, at: Vec2 = FAR_ABOVE): void => {
    world.holdBall(id, at.x, at.y);
    step();
  };
  /** One step in which ball `id` hits these targets, each after a bat touch. */
  const hitTargets = (id: BallId, ...hit: TargetId[]): void => {
    for (const target of hit) {
      world.hits.push(
        madeUpHit("flipper", 0, undefined, id),
        madeUpHit("target", target, { x: 0.07, y: TARGET_Y[target] }, id),
      );
    }
    step();
  };
  /** Let ball `id` fall into the cup from above. Ends with the step of the catch. */
  const catchBall = (id: BallId): void => {
    const catches = targets.getCatchCount();
    park(id);
    park(id, ABOVE);
    world.releaseBall(id, 0, 2);
    step();
    expect(targets.getCatchCount(), "the ball is caught").toBe(catches + 1);
    expect(targets.getHeldBallId()).toBe(id);
  };
  /** Charge the plunger for `charge` steps and let go: the last step is that of the release. */
  const plunge = (charge: number): void => {
    step({ plunger: { press: true }, plungerHeld: true });
    for (let i = 1; i < charge; i++) step({ plungerHeld: true });
    step({ plunger: { release: true } });
  };
  /** Light the lock of a new game and lock ball `id`. Returns the id of the second ball. */
  const lock = (id: BallId): BallId => {
    hitTargets(id, 720, 721);
    expect(multiball.isLockLit()).toBe(true);
    catchBall(id);
    expect(multiball.getPhase()).toBe("locked");
    return onPlunger();
  };
  const onPlunger = (): BallId => {
    const b = world.getBalls().find(({ id }) => session.getBallRole(id) === "plunger");
    if (!b) throw new Error("no ball on the plunger");
    return b.id;
  };
  /** Whether ball `id` is wholly left of the chute wall. */
  const isClear = (id: BallId): boolean => ball(id).x + ball(id).radius < CHUTE_X;

  step({ game: { start: true } });
  const first = session.activeBallId;
  park(first);
  step();
  expect(session.getBallRole(first)).toBe("inPlay");
  return {
    world,
    game,
    session,
    targets,
    missions,
    multiball,
    first,
    step,
    steps,
    until,
    ball,
    park,
    hitTargets,
    catchBall,
    plunge,
    lock,
    onPlunger,
    isClear,
  };
}
type Game = ReturnType<typeof makeGame>;

/** Ball `id` lies in the cup, but for the rounding of a body that is solid there. */
function expectInCup(g: Game, id: BallId): void {
  expect(g.targets.getHeldBallId()).toBe(id);
  expect(g.session.getBallRole(id)).toBe("held");
  expect(Math.hypot(g.ball(id).x - CUP.x, g.ball(id).y - CUP.y)).toBeLessThan(1e-9);
}

describe("from two fallen targets to Double Dawn (LOCK-01, MBALL-01)", () => {
  it("the second target lights the lock on its step, and a catch locks the ball", () => {
    const g = makeGame();
    const { session, targets, missions, multiball, first } = g;
    g.hitTargets(first, 720);
    expect([multiball.isLockLit(), multiball.getLockProgress()]).toEqual([false, 1]);
    g.hitTargets(first, 721);
    expect([multiball.isLockLit(), multiball.getLockProgress()]).toEqual([true, 0]);
    expect(multiball.getSaucerUse()).toBe("lock");

    const score = session.getScore();
    g.catchBall(first);
    expect(multiball.getPhase()).toBe("locked");
    expect(session.getScore() - score).toBe(CATCH_POINTS);
    expect([missions.getMission(), missions.getStartCount()]).toEqual([NO_MISSION, 0]);
    expect([multiball.isLockLit(), multiball.getLockCount()]).toEqual([false, 1]);
    // The second ball is there on the same step.
    expect(session.getBallCount()).toBe(2);
    expect(session.getOwedBalls()).toBe(0);
    expect(session.getBallRole(g.onPlunger())).toBe("plunger");
    // What this catch does, and what the next one would.
    expect([multiball.getCatchUse(), multiball.getSaucerUse()]).toEqual(["lock", "plain"]);
    g.step();
    expect([multiball.getCatchUse(), multiball.getSaucerUse()]).toEqual(["plain", "plain"]);

    g.steps(1000);
    expectInCup(g, first);
    expect([targets.getWarnCount(), targets.getEjectCount()]).toEqual([0, 0]);
    // The lamps read this: no warning, so the whole hold.
    expect(targets.getHoldLeft()).toBe(HOLD);
  });

  it("a full plunge starts it on the step on which the second ball is clear of the chute", () => {
    const g = makeGame();
    const { session, targets, multiball, first } = g;
    const second = g.lock(first);
    g.steps(30);
    g.plunge(FULL_PLUNGE);
    // The rules see a step begin: the place of the ball is that of the last world step.
    for (let i = 0; !g.isClear(second); i++) {
      if (i > OUT_OF_CHUTE_CAP) throw new Error("the second ball did not leave the chute");
      expect([multiball.getPhase(), targets.getWarnCount()], `step ${i}`).toEqual(["locked", 0]);
      g.step();
    }
    g.step();
    expect([multiball.getPhase(), multiball.getStartAge()]).toEqual(["running", 0]);
    expect([multiball.isRunning(), multiball.getStartCount()]).toEqual([true, 1]);
    expect([targets.getWarnCount(), targets.getHoldLeft()]).toEqual([1, WARNING]);

    for (let i = 1; i < WARNING; i++) {
      g.step();
      expect(targets.getHeldBallId(), `step ${i} after the start`).toBe(first);
    }
    g.step();
    expect([targets.getEjectCount(), targets.isHolding()]).toEqual([1, false]);
    expect(multiball.getStartAge()).toBe(WARNING);
    expect([g.ball(first).vx, g.ball(first).vy]).toEqual([-EJECT_SPEED, 0]);
    expect([first, second].map((id) => session.getBallRole(id))).toEqual(["inPlay", "inPlay"]);
    expect([session.getBall(), session.getState()]).toEqual([1, "playing"]);
  });

  it("with the switch off the same steps lock nothing, and the rules hear nothing", () => {
    const tick = vi.spyOn(Multiball.prototype, "tick");
    const onSwitch = vi.spyOn(Multiball.prototype, "onSwitch");
    const g = makeGame({ lockRules: false });
    const { session, targets, missions, multiball, first } = g;
    /** Per answer, how often it came at a step end, and how often it was wrong. */
    const seen = { mission: 0, plain: 0, wrong: 0 };
    const look = (): void => {
      const canStart = missions.getMission() === NO_MISSION || missions.isInGrace();
      const use = multiball.getSaucerUse();
      if (use === "mission" || use === "plain") seen[use]++;
      if (use !== (canStart ? "mission" : "plain")) seen.wrong++;
    };
    look();
    g.hitTargets(first, 720, 721);
    look();
    expect(multiball.isLockLit()).toBe(false);
    g.catchBall(first);
    look();
    expect(multiball.getPhase()).toBe("none");
    expect(missions.getStartCount()).toBe(1);
    expect(session.getBallCount()).toBe(1);
    g.until(() => !targets.isHolding(), 180, "eject");
    g.steps(CLEAR_OF_CUP);
    g.park(first);
    // Through the clock of the mission, its grace and its end.
    for (let i = 0; i < 5200; i++) {
      g.step();
      look();
    }
    expect(missions.getTimeOutCount()).toBe(1);
    expect(seen.wrong).toBe(0);
    expect(seen.mission).toBeGreaterThan(240);
    expect(seen.plain).toBeGreaterThan(4000);
    expect(multiball.getCatchUse()).toBe("plain");
    expect(tick).not.toHaveBeenCalled();
    expect(onSwitch).not.toHaveBeenCalled();
  });
});
