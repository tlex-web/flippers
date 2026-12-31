import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

import { isRestingInZone } from "../control/plunger-controller";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
} from "../harness/compose-game";
import { madeUpHit, TableWithHits } from "../harness/table-with-hits";
import { promoteToTop } from "../harness/top-rank";
import type { InputEdges } from "../input/flipper-input";
import type { GameEdges } from "../input/game-input";
import type { PlungerEdges } from "../input/plunger-input";
import { FIXED_DT } from "../physics/constants";
import type { BallId, BallState, CollisionEvent, Vec2 } from "../physics/types";
import {
  CHUTE_X,
  PLUNGER_REST,
  PLUNGER_ZONE,
  RESERVED_SPACE,
  SAUCER_RADIUS_M,
} from "../table/spec";
import { MISSIONS, NO_MISSION } from "./missions";
import { Multiball } from "./multiball";
import { deriveKickFace } from "./reactive-elements";

// Heavy simulation suite: the 5 s default timeout is too tight under load.
vi.setConfig({ testTimeout: 30_000 });

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Lock, second ball, Double Dawn and its ball save, and First Light, in the game of main.ts
 * (`composeGame`) on the shipped table (plans 11-07, 11-09, 11-10 and 12-06, LOCK-01, MBALL-01 to
 * MBALL-04, JACK-01, FINAL-01). The rules by themselves are in multiball.test.ts.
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
const ORBIT_POINTS = 5000;
/** Charge of a full plunge, and of one that falls back (11-RESEARCH, question 5). */
const FULL_PLUNGE = 100;
const WEAK_PLUNGE = 40;
/** Steps after which a ball that fell back lies ready again, with room. */
const FALL_BACK_CAP = 600;
/** Steps in a minute. */
const MINUTE = 7200;
const ROLLOVER_POINTS = 1000;
/** Steps from the release of a full plunge until the ball is clear of the chute, with room. */
const OUT_OF_CHUTE_CAP = 120;

/** Steps of rest after which a ball starts by itself. */
const REST = 12;
/** What a full plunge meets before the left bat (plunge-guide.test.ts has it on record). */
const APPROVED_WAY = "100 160 100 160 300 100 500 120";
const LEFT_BAT = 0;

const CUP = RESERVED_SPACE.saucer.center;
/** 1 cm outside the capture radius, right above the cup. */
const ABOVE: Vec2 = { x: CUP.x, y: CUP.y - SAUCER_RADIUS_M - 0.01 };
/** On the way there, so that the ball comes from above. */
const FAR_ABOVE: Vec2 = { x: CUP.x, y: 3.5 };
/** A place in play far from the cup and from the way of a full plunge. */
const ASIDE: Vec2 = { x: 2.3, y: 3.2 };
/** Half way up the chute. */
const IN_CHUTE: Vec2 = { x: PLUNGER_REST.x, y: 3 };
/** Steps after which a ball sent off is clear of the cup. */
const CLEAR_OF_CUP = 40;
/** The line across both orbit lanes (m), and a place in each lane right below it. */
const ORBIT_LINE_Y = 1.75;
const BELOW_ORBIT = {
  left: { x: 0.35, y: ORBIT_LINE_Y + 0.06 },
  right: { x: 2.55, y: ORBIT_LINE_Y + 0.06 },
} as const;

/** A place in the right lane from which a fast shot crosses the line of the spinner next. */
const SPIN_SPEED = 12;
const BELOW_SPINNER: Vec2 = { x: 2.55, y: 1.6 + 1.5 * SPIN_SPEED * FIXED_DT };

/** What a main shot pays in First Light (12 D-10). */
const FIRST_LIGHT_JACKPOT = 75_000;
/** Steps with a ball in play from its start to its end, the hidden grace included (12 D-06, D-08). */
const FIRST_LIGHT_LENGTH = 5640;
/** How old it is when `firstLight()` hands it over: the hold of the first ball, and one step. */
const FIRST_LIGHT_STARTED = WARNING + 1;
const TARGET_POINTS = 1500;

/** Height (m) of each drop target. */
const TARGET_Y = { 720: 2.28, 721: 2.51, 722: 2.74 } as const;
type TargetId = keyof typeof TARGET_Y;

interface Keys {
  readonly flippers?: Partial<InputEdges>;
  readonly game?: Partial<GameEdges>;
  readonly plunger?: Partial<PlungerEdges>;
  readonly plungerHeld?: boolean;
}

interface GameOptions {
  readonly lockRules?: boolean;
  readonly finaleRules?: boolean;
  readonly ballSaveSteps?: number;
}

/** A started game whose first ball hangs still in play, over the cup. */
function makeGame({ lockRules = true, finaleRules = false, ballSaveSteps = 0 }: GameOptions = {}) {
  const world = new TableWithHits();
  const game = composeGame(world, { lockRules, finaleRules, session: { ballSaveSteps } });
  const { session, plunger, targets, missions, multiball, ranks } = game;

  const step = (keys: Keys = {}): void => {
    game.beforeStep(
      { ...NO_FLIPPER_EDGES, ...keys.flippers },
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
  /**
   * Shoot ball `id` up through an orbit lane, off a bat or not. It crosses the line on the last
   * step, and is held still on the next one.
   */
  const shootOrbit = (id: BallId, side: keyof typeof BELOW_ORBIT = "left", offBat = true): void => {
    park(id, BELOW_ORBIT[side]);
    if (offBat) world.hits.push(madeUpHit("flipper", 0, undefined, id));
    world.releaseBall(id, 0, -5);
    steps(2);
    expect(ball(id).y, "above the line").toBeLessThan(ORBIT_LINE_Y);
    world.holdBall(id, FAR_ABOVE.x, FAR_ABOVE.y);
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
    return lockLit(id);
  };
  /** Lock ball `id`, with the lock lit already. Returns the id of the second ball. */
  const lockLit = (id: BallId): BallId => {
    expect(multiball.isLockLit()).toBe(true);
    catchBall(id);
    expect(multiball.getPhase()).toBe("locked");
    return onPlunger();
  };
  /** Catch ball `id` for First Light, which is lit. Returns the id of the second ball. */
  const catchForFirstLight = (id: BallId): BallId => {
    expect(multiball.firstLight.isLit()).toBe(true);
    catchBall(id);
    expect([multiball.getCatchUse(), multiball.getPhase()]).toEqual(["firstLight", "locked"]);
    return onPlunger();
  };
  const onPlunger = (): BallId => {
    const b = world.getBalls().find(({ id }) => session.getBallRole(id) === "plunger");
    if (!b) throw new Error("no ball on the plunger");
    return b.id;
  };
  /** One step in which these balls drain, for the rules an event on the bus for each. */
  const drain = (...ids: BallId[]): void => {
    for (const id of ids) world.hits.push(madeUpHit("drain", 600, undefined, id));
    step();
  };
  /** The same on the step that is `age` steps after the start of Double Dawn. */
  const drainAt = (age: number, ...ids: BallId[]): void => {
    until(() => multiball.getStartAge() === age - 1, age, `step ${age - 1} of Double Dawn`);
    drain(...ids);
  };
  /** Step until a ball starts by itself. Returns the steps it took. */
  const untilOwnStart = (cap: number): number => {
    const launches = plunger.getSelfLaunchCount();
    return until(() => plunger.getSelfLaunchCount() > launches, cap, "start by itself");
  };
  /** Follow ball `id` to its first bat: what it met on the way, each run of one element once. */
  const followToBat = (id: BallId): { way: string; bat: number } => {
    const met: number[] = [];
    let bat = -1;
    game.router.register((e: CollisionEvent) => {
      if (e.ballId !== id || bat >= 0) return;
      if (e.elementKind === "flipper") bat = e.elementId;
      else if (met.at(-1) !== e.elementId) met.push(e.elementId);
    });
    until(() => bat >= 0, 600, "first bat");
    return { way: met.join(" "), bat };
  };
  /** Ball `id` falls back: from here on it lies on the plunger, or falls there from `y`. */
  const fallBack = (id: BallId, y = PLUNGER_REST.y): void => {
    world.holdBall(id, PLUNGER_REST.x, y);
    world.releaseBall(id, 0, 0);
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
    plunger,
    targets,
    missions,
    multiball,
    ranks,
    first,
    step,
    steps,
    until,
    ball,
    park,
    hitTargets,
    catchBall,
    shootOrbit,
    plunge,
    lock,
    lockLit,
    catchForFirstLight,
    onPlunger,
    drain,
    drainAt,
    untilOwnStart,
    followToBat,
    fallBack,
    isClear,
  };
}
type Game = ReturnType<typeof makeGame>;

/** With `g.first` kept in the cup: both balls in play and still, the first one far above the cup. */
function withBothInPlay(g: Game, second: BallId) {
  g.steps(20);
  g.park(second, ASIDE);
  g.until(() => g.multiball.isRunning(), 2, "start of the multiball");
  g.until(() => !g.targets.isHolding(), WARNING, "eject");
  g.park(g.first);
  return { ...g, second };
}

/** Lock ball `g.first` and start Double Dawn (`withBothInPlay()`). */
function doubleDawn(g: Game = makeGame()) {
  return withBothInPlay(g, g.lock(g.first));
}

/** A started game at Dawnwarden with the rules of the finale: First Light is lit. */
function atTheTop(options: GameOptions = {}): Game {
  const g = makeGame({ finaleRules: true, ...options });
  promoteToTop(g.ranks);
  return g;
}

/**
 * Catch ball `g.first` for First Light and start it (`withBothInPlay()`). Its clock has counted
 * `FIRST_LIGHT_STARTED` steps.
 */
function firstLight(g: Game = atTheTop()) {
  const running = withBothInPlay(g, g.catchForFirstLight(g.first));
  expect(g.multiball.firstLight.getStartAge()).toBe(FIRST_LIGHT_STARTED);
  return running;
}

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

/** Nudge until the table tilts. */
function tilt(g: Game): void {
  g.until(
    () => {
      if (g.session.getState() === "playing") g.step({ game: { nudgeUp: true } });
      return g.session.getState() === "tilted";
    },
    200,
    "tilt",
  );
}

/** What the jackpot shows a reader. */
const jackpot = ({ multiball }: Game) => ({
  lit: multiball.isJackpotLit(),
  lastChance: multiball.getLastChanceLeft(),
  next: multiball.getJackpotValue(),
  last: multiball.getLastJackpot(),
  paid: multiball.getJackpotNumber(),
  promoted: multiball.didJackpotPromote(),
});

/** Let ball `id` fall into the cup, and tell what that paid and did. */
function catchOf(g: Game, id: BallId) {
  const score = g.session.getScore();
  g.catchBall(id);
  return {
    paid: g.session.getScore() - score,
    use: g.multiball.getCatchUse(),
    rank: g.missions.getRank(),
    missions: g.missions.getStartCount(),
    hold: g.targets.getHoldLeft(),
  };
}
/** The hold of a catch from its step on: warning after 60 steps, eject after 120. */
function sitOut(g: Game, id: BallId): void {
  const [warns, ejects] = [g.targets.getWarnCount(), g.targets.getEjectCount()];
  g.steps(HOLD - WARNING - 1);
  expect(g.targets.getWarnCount()).toBe(warns);
  g.step();
  expect(g.targets.getWarnCount(), "the warning").toBe(warns + 1);
  g.steps(WARNING - 1);
  expect([g.targets.getHeldBallId(), g.targets.getEjectCount()]).toEqual([id, ejects]);
  g.step();
  expect([g.targets.isHolding(), g.targets.getEjectCount()]).toEqual([false, ejects + 1]);
  g.park(id, ASIDE);
}

describe("the jackpot of Double Dawn (JACK-01, 11 D-18 to D-21)", () => {
  it("tracer: lit from the start, a catch collects it, and an orbit brings it back for more", () => {
    const start = makeGame();
    const second = start.lock(start.first);
    start.steps(20);
    expect(jackpot(start)).toMatchObject({ lit: false, next: 40_000, last: 0, paid: 0 });
    start.park(second, ASIDE);
    start.until(() => start.multiball.isRunning(), 2, "start of Double Dawn");
    expect(start.multiball.getStartAge()).toBe(0);
    expect(jackpot(start)).toMatchObject({ lit: true, next: 40_000, last: 0, paid: 0 });
    expect(start.multiball.getSaucerUse()).toBe("jackpot");
    start.until(() => !start.targets.isHolding(), WARNING, "eject");
    start.park(start.first);
    const g = { ...start, second };
    const { session, multiball, first } = g;

    expect(catchOf(g, second)).toEqual({
      paid: CATCH_POINTS + 40_000,
      use: "jackpot",
      rank: 2,
      missions: 0,
      hold: HOLD,
    });
    expect(jackpot(g)).toEqual({
      lit: false,
      lastChance: 0,
      next: 60_000,
      last: 40_000,
      paid: 1,
      promoted: true,
    });
    expect([multiball.getJackpotCount(), multiball.getJackpotAge()]).toEqual([1, 0]);
    expect(multiball.getSaucerUse()).toBe("plain");
    sitOut(g, second);

    expect(catchOf(g, first), "with the jackpot unlit").toEqual({
      paid: CATCH_POINTS,
      use: "plain",
      rank: 2,
      missions: 0,
      hold: HOLD,
    });
    expect([multiball.getJackpotCount(), multiball.getSaucerUse()]).toEqual([1, "plain"]);
    sitOut(g, first);

    const score = session.getScore();
    g.shootOrbit(first);
    expect(session.getScore() - score).toBe(ORBIT_POINTS);
    expect([multiball.getRelitCount(), multiball.getRelitAge()]).toEqual([1, 0]);
    expect(jackpot(g)).toMatchObject({ lit: true, next: 60_000, last: 40_000, paid: 1 });
    expect(multiball.getSaucerUse()).toBe("jackpot");

    expect(catchOf(g, second)).toEqual({
      paid: CATCH_POINTS + 60_000,
      use: "jackpot",
      rank: 2,
      missions: 0,
      hold: HOLD,
    });
    expect(jackpot(g)).toEqual({
      lit: false,
      lastChance: 0,
      next: 80_000,
      last: 60_000,
      paid: 2,
      promoted: false,
    });
    expect(Number.isSafeInteger(session.getScore())).toBe(true);
    sitOut(g, second);
  });

  it.each(["left", "right"] as const)("a paid orbit on the %s lights it again", (side) => {
    const g = doubleDawn();
    const { session, multiball, first, second } = g;
    catchOf(g, second);
    const score = session.getScore();
    // Without a bat touch before it, the way up the lane is no orbit shot.
    g.shootOrbit(first, side, false);
    expect([session.getScore() - score, multiball.isJackpotLit()]).toEqual([0, false]);
    g.shootOrbit(first, side);
    expect([session.getScore() - score, multiball.isJackpotLit()]).toEqual([ORBIT_POINTS, true]);
  });

  it("no other shot does", () => {
    const g = doubleDawn();
    const { world, session, multiball, first, second } = g;
    catchOf(g, second);
    const score = session.getScore();
    for (const [kind, id] of [
      ["bumper", 200],
      ["slingshot", 300],
      ["rollover", 400],
      ["lane", 500],
    ] as const) {
      world.hits.push(madeUpHit(kind, id, undefined, first));
      g.step();
    }
    g.hitTargets(first, 722);
    expect(session.getScore() - score).toBeGreaterThan(ROLLOVER_POINTS);
    expect([multiball.isJackpotLit(), multiball.getRelitCount()]).toEqual([false, 0]);
  });

  it("an orbit while it is lit pays its own points and changes nothing else (empty)", () => {
    const g = doubleDawn();
    const before = jackpot(g);
    const score = g.session.getScore();
    g.shootOrbit(g.first);
    expect(g.session.getScore() - score).toBe(ORBIT_POINTS);
    expect(jackpot(g)).toEqual(before);
    expect([g.multiball.getRelitCount(), g.multiball.getRelitAge()]).toEqual([0, -1]);
  });

  it("after a tilt a catch pays nothing and promotes nobody", () => {
    const g = doubleDawn();
    const { session, missions, multiball, second } = g;
    g.park(second);
    tilt(g);
    expect(jackpot(g)).toMatchObject({ lit: false, last: 0, paid: 0 });
    const score = session.getScore();
    g.catchBall(second);
    expect([session.getScore(), missions.getRank()]).toEqual([score, 1]);
    expect(multiball.getJackpotCount()).toBe(0);
  });
});

/** Hit the whole bank in one step, and wait until it is up again. */
function clearBank(g: Game, id: BallId): void {
  g.hitTargets(id, 720, 721, 722);
  g.until(() => g.targets.isTargetUp(720), 600, "the bank is up again");
}

describe("what the jackpots of a multiball are worth (JACK-01, 11 D-19, D-21)", () => {
  /** Collect the lit jackpot with ball `g.second`, and tell what it paid and whether it promoted. */
  function collect(g: ReturnType<typeof doubleDawn>): [number, boolean] {
    const { paid } = catchOf(g, g.second);
    const promoted = g.multiball.didJackpotPromote();
    g.until(() => !g.targets.isHolding(), HOLD, "eject");
    g.park(g.second, ASIDE);
    return [paid - CATCH_POINTS, promoted];
  }

  it("40,000 to 140,000, again from 40,000 in the next multiball, and in the next game", () => {
    const g = doubleDawn();
    const { session, targets, missions, multiball, first, second } = g;
    const paid = [collect(g)];
    for (let i = 1; i < 6; i++) {
      g.shootOrbit(first);
      paid.push(collect(g));
    }
    expect(paid).toEqual([
      [40_000, true],
      [60_000, false],
      [80_000, false],
      [100_000, false],
      [120_000, false],
      [140_000, false],
    ]);
    expect(missions.getRank()).toBe(2);

    // The next multiball of the same game. The jackpot is unlit, so there is no last chance.
    g.park(first);
    g.until(() => multiball.getStartAge() >= 1440, 1440, "end of the save");
    g.drain(first);
    expect([multiball.getPhase(), multiball.isLastChance()]).toEqual(["none", false]);
    g.hitTargets(second, 722);
    g.until(() => targets.isTargetUp(720), 600, "the bank is up again");
    // That target cleared the bank of the first lock, so one more bank is needed.
    expect(multiball.getLockProgress()).toBe(1);
    clearBank(g, second);
    const third = g.lockLit(second);
    g.park(third, ASIDE);
    g.until(() => multiball.isRunning(), 2, "start of Double Dawn");
    g.until(() => !targets.isHolding(), WARNING, "eject");
    g.park(second);
    expect(collect({ ...g, first: second, second: third })).toEqual([40_000, false]);
    expect(missions.getRank()).toBe(2);

    // The next game.
    g.step({ game: { nudgeUp: true } });
    for (let i = 0; session.getState() !== "game-over"; i++) {
      if (i > 5000) throw new Error("the game did not end");
      const ids = session.getState() === "bonus" ? [] : g.world.getBalls().map(({ id }) => id);
      g.drain(...ids);
    }
    g.step({ game: { start: true } });
    expect([missions.getRank(), session.getScore(), multiball.getLastJackpot()]).toEqual([1, 0, 0]);
    const next = doubleDawn({ ...g, first: session.activeBallId });
    expect(collect(next)).toEqual([40_000, true]);
    expect(missions.getRank()).toBe(2);
  });

  it("at rank 5 it pays and promotes nobody", () => {
    const g = doubleDawn();
    promoteToTop(g.ranks);
    expect(collect(g)).toEqual([40_000, false]);
    expect(g.missions.getRank()).toBe(5);
  });
});

/** Let First Light end on time. Both balls hang still in play, so every step counts. */
function toItsEnd(g: Game): void {
  const { firstLight } = g.multiball;
  const ends = firstLight.getEndCount();
  g.until(() => firstLight.getStartAge() === FIRST_LIGHT_LENGTH - 1, FIRST_LIGHT_LENGTH, "end");
  expect([firstLight.isOn(), firstLight.getEndCount()], "one step before the end").toEqual([
    true,
    ends,
  ]);
  g.step();
  expect([firstLight.isOn(), firstLight.getEndCount(), firstLight.getEndAge()]).toEqual([
    false,
    ends + 1,
    0,
  ]);
}

describe("First Light, from the catch to the two balls after it (FINAL-01, 12 D-02, D-03, D-14, D-15)", () => {
  it("tracer: caught at Dawnwarden, launched by hand, one target pays, it ends on time, and play goes on", () => {
    const g = atTheTop();
    const { session, targets, missions, multiball, plunger, first } = g;
    const { firstLight } = multiball;
    expect([firstLight.isLit(), multiball.getSaucerUse()]).toEqual([true, "firstLight"]);

    // The catch pays as always, and keeps its ball.
    expect(catchOf(g, first)).toMatchObject({
      paid: CATCH_POINTS,
      use: "firstLight",
      rank: 5,
      missions: 0,
    });
    expect([multiball.getPhase(), firstLight.isOn(), firstLight.isRunning()]).toEqual([
      "locked",
      true,
      false,
    ]);
    expect([firstLight.getCatchCount(), multiball.getLockCount()]).toEqual([1, 0]);
    const second = g.onPlunger();
    g.steps(5000);
    expectInCup(g, first);
    expect([targets.getWarnCount(), targets.getEjectCount()]).toEqual([0, 0]);
    expect([session.getBallRole(second), plunger.getSelfLaunchCount()]).toEqual(["plunger", 0]);
    expect([multiball.getPhase(), firstLight.getStepsLeft()]).toEqual(["locked", 5400]);

    // It starts when the second ball is clear of the chute.
    g.plunge(FULL_PLUNGE);
    for (let i = 0; !g.isClear(second); i++) {
      if (i > OUT_OF_CHUTE_CAP) throw new Error("the second ball did not leave the chute");
      expect([multiball.getPhase(), firstLight.isRunning()], `step ${i}`).toEqual([
        "locked",
        false,
      ]);
      g.step();
    }
    g.step();
    expect([multiball.getPhase(), firstLight.isRunning(), firstLight.getStartAge()]).toEqual([
      "running",
      true,
      0,
    ]);
    // Double Dawn has not started.
    expect([multiball.getStartCount(), multiball.getStartAge()]).toEqual([0, -1]);
    expect([targets.getWarnCount(), targets.getHoldLeft()]).toEqual([1, WARNING]);
    g.park(second, ASIDE);
    g.steps(WARNING - 2);
    expect(targets.getHeldBallId()).toBe(first);
    g.step();
    expect([targets.isHolding(), firstLight.getStartAge()]).toEqual([false, WARNING]);
    g.park(first);

    // One main shot.
    let score = session.getScore();
    g.hitTargets(first, 720);
    expect(session.getScore() - score).toBe(TARGET_POINTS + FIRST_LIGHT_JACKPOT);
    expect([firstLight.getJackpots(), firstLight.getTotal()]).toEqual([1, 75_000]);

    // Its last step, and the step of its end.
    toItsEnd(g);
    expect(firstLight.getTotal()).toBe(75_000);
    expect([multiball.getPhase(), multiball.getStartCount(), multiball.getStartAge()]).toEqual([
      "running",
      0,
      1440,
    ]);
    expect([first, second].map((id) => session.getBallRole(id))).toEqual(["inPlay", "inPlay"]);
    expect([session.getBall(), session.getState(), missions.getRank()]).toEqual([1, "playing", 5]);
    expect([multiball.isJackpotLit(), multiball.getSaucerUse()]).toEqual([false, "plain"]);

    // The Double Dawn after it: an orbit lights its first jackpot.
    score = session.getScore();
    g.shootOrbit(first);
    expect([session.getScore() - score, multiball.isJackpotLit()]).toEqual([ORBIT_POINTS, true]);
    expect(catchOf(g, second)).toMatchObject({
      paid: CATCH_POINTS + 40_000,
      use: "jackpot",
      missions: 0,
    });
    sitOut(g, second);

    // No save any more: a lost ball is lost, and with one ball left it is over.
    const saves = session.getSaveCount();
    g.drain(first);
    expect([session.getSaveCount() - saves, session.getBallCount()]).toEqual([0, 1]);
    expect([multiball.getPhase(), multiball.getEndCount(), multiball.getEndAge()]).toEqual([
      "none",
      1,
      0,
    ]);
    expect([session.getState(), session.getBall()]).toEqual(["playing", 1]);
  });

  it.each([
    [FIRST_LIGHT_LENGTH - 1, "comes back", 1, 2],
    [FIRST_LIGHT_LENGTH, "is lost", 0, 1],
    [FIRST_LIGHT_LENGTH + 1, "is lost", 0, 1],
    [FIRST_LIGHT_LENGTH + 2000, "is lost", 0, 1],
  ])("a ball that drains %i steps after the start %s (boundary)", (age, _, saved, left) => {
    const g = firstLight();
    const { session } = g;
    g.steps(age - 1 - FIRST_LIGHT_STARTED);
    g.drain(g.first);
    expect(session.getSaveCount()).toBe(saved);
    expect(session.getBallCount() + session.getOwedBalls()).toBe(left);
    expect([session.getState(), session.getBall()]).toEqual(["playing", 1]);
  });

  it("a weak plunge falls back and changes nothing, and a full one starts it", () => {
    const g = atTheTop();
    const { session, targets, multiball, first } = g;
    const { firstLight } = multiball;
    const second = g.catchForFirstLight(first);
    const before = kept(g);
    g.steps(30);
    g.plunge(WEAK_PLUNGE);
    g.steps(60);
    expect(g.ball(second).y, "on its way").toBeLessThan(PLUNGER_REST.y - 0.1);
    g.until(() => isRestingInZone(g.ball(second), PLUNGER_ZONE), FALL_BACK_CAP, "back at rest");
    expect([multiball.getPhase(), firstLight.isRunning(), firstLight.getStepsLeft()]).toEqual([
      "locked",
      false,
      5400,
    ]);
    expectInCup(g, first);
    expect(targets.getWarnCount()).toBe(0);
    g.plunge(FULL_PLUNGE);
    g.until(() => firstLight.isRunning(), OUT_OF_CHUTE_CAP, "start of First Light");
    expect([firstLight.getStartCount(), session.getBallRole(second)]).toEqual([1, "inPlay"]);
    // The same ball of the game goes on, and the tally with it.
    expect(kept(g)).toMatchObject({ state: before.state, ball: 1, tilt: before.tilt });
  });

  it("with the switch off the same steps start a mission at the catch, and nothing is lit", () => {
    const g = atTheTop({ finaleRules: false });
    const { session, missions, multiball, first } = g;
    const { firstLight } = multiball;
    expect([missions.getRank(), firstLight.isLit()]).toEqual([5, false]);
    expect(catchOf(g, first)).toMatchObject({ paid: CATCH_POINTS, use: "mission", missions: 1 });
    expect([multiball.getPhase(), firstLight.isOn(), session.getBallCount()]).toEqual([
      "none",
      false,
      1,
    ]);
    g.until(() => !g.targets.isHolding(), 180, "eject");
    g.park(first);
    const score = session.getScore();
    g.hitTargets(first, 720);
    expect(session.getScore() - score).toBe(TARGET_POINTS);
    for (let i = 0; i < FIRST_LIGHT_LENGTH; i++) {
      g.step();
      if (firstLight.isLit() || firstLight.isOn()) throw new Error(`First Light on step ${i}`);
    }
    expect([firstLight.getCatchCount(), firstLight.getStartCount()]).toEqual([0, 0]);
  });
});

describe("what First Light pays (FINAL-01, 12 D-09 to D-12)", () => {
  /** What First Light has paid, and the jackpot as every reader sees it. */
  const paidIn = ({ multiball }: Game) => ({
    jackpots: multiball.firstLight.getJackpots(),
    total: multiball.firstLight.getTotal(),
    last: multiball.getLastJackpot(),
    lit: multiball.isJackpotLit(),
    next: multiball.getJackpotValue(),
    use: multiball.getSaucerUse(),
  });

  it.each<[string, number, number, (g: ReturnType<typeof firstLight>) => void]>([
    ["left orbit", 740, 5000, (g) => g.shootOrbit(g.first, "left")],
    ["right orbit", 741, 5000, (g) => g.shootOrbit(g.first, "right")],
    ["upper target", 720, 1500, (g) => g.hitTargets(g.first, 720)],
    ["middle target", 721, 1500, (g) => g.hitTargets(g.first, 721)],
    ["lower target", 722, 1500, (g) => g.hitTargets(g.first, 722)],
    ["catch", 750, 2500, (g) => g.catchBall(g.second)],
  ])("the %s (%i) pays its %i and 75,000, and stays lit", (_, id, points, shoot) => {
    const g = firstLight();
    const { session, missions, multiball } = g;
    const start = { jackpots: 0, total: 0, last: 0, lit: true, next: 75_000, use: "jackpot" };
    expect(paidIn(g)).toEqual(start);
    let score = session.getScore();
    shoot(g);
    expect(session.getScore() - score).toBe(points + 75_000);
    expect(paidIn(g)).toEqual({ ...start, jackpots: 1, total: 75_000, last: 75_000 });
    expect([multiball.getJackpotShot(), multiball.getJackpotCount()]).toEqual([id, 1]);
    expect([multiball.getJackpotAge(), multiball.getRelitCount()]).toEqual([0, 0]);
    // It promotes nobody, starts no mission and does not move the value of Double Dawn's.
    expect([missions.getRank(), missions.getPromotionCount()]).toEqual([5, 4]);
    expect([missions.getStartCount(), multiball.getJackpotNumber()]).toEqual([0, 0]);

    // The next one needs nothing in between.
    if (id === 750) sitOut(g, g.second);
    score = session.getScore();
    g.shootOrbit(g.first);
    expect(session.getScore() - score).toBe(5000 + 75_000);
    expect(paidIn(g)).toMatchObject({ jackpots: 2, total: 150_000, last: 75_000 });
  });

  it("bumper, sling, inlane, rollover and spinner pay their usual points and no jackpot", () => {
    const g = firstLight();
    const { world, session, targets, multiball, first } = g;
    // The spinner first: an inlane would light it.
    const [before, spins] = [session.getScore(), targets.getSpinCount()];
    g.park(first, BELOW_SPINNER);
    world.releaseBall(first, 0, -SPIN_SPEED);
    g.steps(2);
    g.park(first);
    g.until(() => !targets.isSpinnerMoving(), 2000, "the spinner stands still");
    const turns = targets.getSpinCount() - spins;
    expect(turns).toBeGreaterThan(0);
    expect(session.getScore() - before).toBe(100 * turns);
    const sling = world.getElements().find(({ id }) => id === 300);
    const face = sling && deriveKickFace(sling);
    if (!face) throw new Error("the table has no left sling");
    const onFace: Vec2 = { x: (face.ax + face.bx) / 2, y: (face.ay + face.by) / 2 };
    for (const [kind, id, points, at] of [
      ["bumper", 200, 1000, undefined],
      ["slingshot", 300, 500, onFace],
      ["lane", 500, 2000, undefined],
      ["rollover", 400, 1000, undefined],
    ] as const) {
      const score = session.getScore();
      world.hits.push(madeUpHit(kind, id, at, first));
      g.step();
      expect(session.getScore() - score, kind).toBe(points);
    }
    expect([multiball.getJackpotCount(), multiball.firstLight.getJackpots()]).toEqual([0, 0]);
  });

  it("the whole bank on one step: three jackpots, clear and sweep as always, and it rises", () => {
    const g = firstLight();
    const { session, targets, multiball, first } = g;
    const [score, clears] = [session.getScore(), targets.getClearCount()];
    // One shot: no bat touch between them, so they are a sweep too.
    g.world.hits.push(
      madeUpHit("flipper", 0, undefined, first),
      ...([720, 721, 722] as const).map((id) =>
        madeUpHit("target", id, { x: 0.07, y: TARGET_Y[id] }, first),
      ),
    );
    g.step();
    expect(session.getScore() - score).toBe(3 * 1500 + 12_000 + 10_000 + 225_000);
    expect(paidIn(g)).toMatchObject({ jackpots: 3, total: 225_000, last: 225_000 });
    expect([0, 1, 2, 3].map((back) => multiball.getJackpotShot(back))).toEqual([722, 721, 720, -1]);
    expect(targets.getClearCount()).toBe(clears + 1);
    g.until(() => targets.isTargetUp(720), 90, "the bank is up again");
    // On the next step with a jackpot a new sum begins.
    g.hitTargets(first, 720);
    expect(paidIn(g)).toMatchObject({ jackpots: 4, total: 300_000, last: 75_000 });
  });

  it("two and three main shots on one step by two balls each pay, and are summed for that step", () => {
    const g = firstLight();
    const { world, session, multiball, first, second } = g;
    /** The second ball falls into the cup on the step on which the first one hits these targets. */
    const withCatch = (...targets: TargetId[]): number => {
      g.park(second);
      g.park(second, ABOVE);
      world.releaseBall(second, 0, 2);
      const score = session.getScore();
      g.hitTargets(first, ...targets);
      expect(g.targets.getHeldBallId()).toBe(second);
      return session.getScore() - score;
    };
    expect(withCatch(720)).toBe(1500 + 2500 + 150_000);
    expect(paidIn(g)).toMatchObject({ jackpots: 2, last: 150_000 });
    expect([0, 1, 2].map((back) => multiball.getJackpotShot(back))).toEqual([750, 720, -1]);
    g.step();
    expect(multiball.getLastJackpot(), "until the next jackpot").toBe(150_000);
    g.until(() => !g.targets.isHolding(), HOLD, "eject");

    // The bank is cleared with these two.
    expect(withCatch(721, 722)).toBe(2 * 1500 + 12_000 + 2500 + 225_000);
    expect(paidIn(g)).toMatchObject({ jackpots: 5, total: 375_000, last: 225_000 });
    expect([0, 1, 2].map((back) => multiball.getJackpotShot(back))).toEqual([750, 722, 721]);
    g.step();
    g.shootOrbit(first);
    expect(multiball.getLastJackpot()).toBe(75_000);
  });

  it("the jackpot that promoted in an earlier Double Dawn does not make these promote (trap)", () => {
    const g = doubleDawn(makeGame({ finaleRules: true }));
    const { missions, multiball, ranks, first, second } = g;
    expect(catchOf(g, second)).toMatchObject({ paid: CATCH_POINTS + 40_000, rank: 2 });
    expect(multiball.didJackpotPromote()).toBe(true);
    sitOut(g, second);
    promoteToTop(ranks);
    g.drainAt(1440, first);
    expect([multiball.getPhase(), multiball.isLastChance()]).toEqual(["none", false]);

    const finale = firstLight({ ...g, first: second });
    const promotions = missions.getPromotionCount();
    // The lock of that Double Dawn left one target standing.
    for (const target of [722, 720, 721] as const) {
      g.until(() => g.targets.isTargetUp(target), 90, "the bank is up again");
      finale.hitTargets(finale.first, target);
      expect([multiball.getJackpotAge(), multiball.didJackpotPromote()]).toEqual([0, false]);
    }
    expect([missions.getRank(), missions.getPromotionCount()]).toEqual([5, promotions]);

    // Neither they nor the one before count for the value of the next Double Dawn (12 D-11).
    toItsEnd(finale);
    expect(jackpot(finale)).toMatchObject({ lit: false, next: 40_000, paid: 0 });
    finale.shootOrbit(finale.first);
    expect(catchOf(finale, finale.second).paid).toBe(CATCH_POINTS + 40_000);
    expect(jackpot(finale)).toMatchObject({ next: 60_000, last: 40_000, paid: 1, promoted: false });
  });
});

describe("what First Light leaves alone (FINAL-01, 12 D-02 to D-04, D-12)", () => {
  /** The most balls there were on any step from now on, on the table or owed. */
  function mostBalls(g: Game): () => number {
    const { game, session } = g;
    let most = 0;
    const afterStep = game.afterStep.bind(game);
    vi.spyOn(game, "afterStep").mockImplementation(() => {
      afterStep();
      most = Math.max(most, session.getBallCount() + session.getOwedBalls());
    });
    return () => most;
  }

  it("a lit lock stays lit to the end, and no catch in between locks: never a third ball", () => {
    const g = atTheTop();
    const { session, multiball, first } = g;
    const most = mostBalls(g);
    g.hitTargets(first, 720, 721);
    expect([multiball.isLockLit(), multiball.getSaucerUse()]).toEqual([true, "firstLight"]);
    const running = firstLight(g);
    const { second } = running;
    const lockAhead = () => [multiball.isLockLit(), multiball.isFirstLock()];
    expect([...lockAhead(), multiball.getLockAge()]).toEqual([true, true, -1]);
    expect(catchOf(g, second)).toMatchObject({ paid: 2500 + 75_000, use: "jackpot" });
    sitOut(g, second);
    toItsEnd(g);
    expect([...lockAhead(), multiball.getSaucerUse()]).toEqual([true, true, "plain"]);
    expect(catchOf(g, second)).toMatchObject({ paid: 2500, use: "plain" });
    sitOut(g, second);
    expect([multiball.getLockCount(), most()]).toEqual([0, 2]);

    // With one ball left it locks as if nothing had been.
    g.drain(second);
    expect([session.getBallCount(), multiball.getSaucerUse()]).toEqual([1, "lock"]);
    g.lockLit(first);
    expect([multiball.getLockCount(), most()]).toEqual([1, 2]);
  });

  it("one of two targets stays one of two, and nothing that falls in it counts", () => {
    const g = atTheTop();
    const { targets, multiball, first } = g;
    g.hitTargets(first, 720);
    const lock = () => [
      multiball.isLockLit(),
      multiball.getLockProgress(),
      multiball.getLockLitCount(),
    ];
    expect([...lock(), multiball.getLockAge()]).toEqual([false, 1, 0, 0]);
    const { second } = firstLight(g);
    // The rest of the bank, and a whole one after it.
    g.hitTargets(first, 721, 722);
    g.until(() => targets.isTargetUp(720), 90, "the bank is up again");
    clearBank(g, second);
    expect([...lock(), multiball.getLockAge()]).toEqual([false, 1, 0, -1]);
    toItsEnd(g);
    g.hitTargets(first, 720);
    expect(lock(), "two balls are still on").toEqual([false, 1, 0]);
    g.drain(second);
    g.hitTargets(first, 721);
    expect(lock(), "the second one of two").toEqual([true, 0, 1]);
  });

  it("a mission that runs at the catch is over: no points and no time-out, and no catch starts one", () => {
    const g = makeGame({ finaleRules: true });
    const { targets, missions, multiball, ranks, first } = g;
    expect(catchOf(g, first)).toMatchObject({ use: "mission", missions: 1 });
    g.until(() => !targets.isHolding(), 180, "eject");
    g.steps(CLEAR_OF_CUP);
    g.park(first);
    expect(missions.getMission()).toBe(0);
    promoteToTop(ranks);
    expect(catchOf(g, first), "First Light").toMatchObject({
      paid: CATCH_POINTS,
      use: "firstLight",
      missions: 1,
    });
    expect([missions.getMission(), missions.getCompletionCount()]).toEqual([NO_MISSION, 0]);
    expect([missions.getTimeOutCount(), missions.getTimeOutAge()]).toEqual([0, -1]);

    const second = g.onPlunger();
    withBothInPlay(g, second);
    for (let i = 0; i < 3; i++) {
      expect(missions.isReady()).toBe(true);
      expect(catchOf(g, second)).toMatchObject({ use: "jackpot", missions: 1, hold: HOLD });
      sitOut(g, second);
    }
    expect([missions.getMission(), multiball.firstLight.getJackpots()]).toEqual([NO_MISSION, 3]);
  });

  it("ball number, bonus and tilt level stay as with a plain catch, and there is no skill shot", () => {
    /** The same steps up to the end of a hold, with First Light and without. */
    const play = (finaleRules: boolean) => {
      const g = atTheTop({ finaleRules });
      const { world, session, first } = g;
      world.hits.push(madeUpHit("lane", 500, undefined, first));
      g.step({ game: { nudgeUp: true } });
      g.hitTargets(first, 720);
      const before = kept(g);
      g.catchBall(first);
      const after = [kept(g)];
      for (let i = 0; i < 110; i++) {
        g.step();
        after.push(kept(g));
        expect([session.getSkillPhase(), session.getSkillLitLane()]).toEqual(["off", -1]);
      }
      return { g, before, after };
    };
    const [finale, plain] = [play(true), play(false)];
    expect([finale, plain].map(({ g }) => g.session.getBallCount())).toEqual([2, 1]);
    expect(finale.before).toMatchObject({ state: "playing", ball: 1, lanes: [true, false] });
    expect(finale.after).toEqual(plain.after);
    for (const now of finale.after) expect(now).toEqual({ ...finale.before, tilt: now.tilt });

    // Nor does the launch change them.
    const { g, before } = finale;
    g.plunge(FULL_PLUNGE);
    g.until(() => g.multiball.isRunning(), OUT_OF_CHUTE_CAP, "start of First Light");
    expect(kept(g)).toEqual({ ...before, tilt: g.session.getTiltLevel() });
    expect([g.session.getSkillPhase(), g.session.getSkillShotCount()]).toEqual(["off", 0]);
  });

  it("a ball save that still runs ends with the catch, and does not come back after the end", () => {
    const g = atTheTop({ ballSaveSteps: 100_000 });
    const { session } = g;
    expect(session.getSaveLampPhase()).toBe("steady");
    const reServe = vi.spyOn(g.targets, "onReServe");
    const { first } = firstLight(g);
    expect(session.getSaveLampPhase()).toBe("off");
    toItsEnd(g);
    expect(session.getSaveLampPhase()).toBe("off");
    g.drain(first);
    expect([session.getSaveCount(), session.getBallCount()]).toEqual([0, 1]);
    expect(reServe).not.toHaveBeenCalled();
  });
});

describe("no ball is lost in First Light (FINAL-01, 12 D-06 to D-08)", () => {
  /** Balls on the table and owed, and what the turn shows. */
  const now = ({ session }: Game) => ({
    state: session.getState(),
    ball: session.getBall(),
    saves: session.getSaveCount(),
    balls: [session.getBallCount(), session.getOwedBalls()],
  });
  /** These balls drain on the step that is `clock` counted steps after the start. */
  const drainAtClock = (g: Game, clock: number, ...ids: BallId[]): void => {
    const { firstLight } = g.multiball;
    g.until(() => firstLight.getStartAge() === clock - 1, clock, `step ${clock - 1}`);
    g.drain(...ids);
  };

  it("on its first step: the second ball, right out of the chute, comes back by itself", () => {
    const g = atTheTop();
    const { session, multiball, first } = g;
    const second = g.catchForFirstLight(first);
    g.steps(20);
    // It is seen in play on the next step, which is the start.
    g.world.holdBall(second, ASIDE.x, ASIDE.y);
    g.drain(second);
    expect([multiball.firstLight.getStartAge(), multiball.firstLight.getStepsLeft()]).toEqual([
      0, 5400,
    ]);
    // The other one lies in the cup, so both cannot drain on this step.
    expect(now(g)).toEqual({ state: "playing", ball: 1, saves: 1, balls: [2, 0] });
    expect(session.getBallRole(g.onPlunger())).toBe("plunger");
    expect(g.untilOwnStart(20)).toBe(REST);
  });

  it.each([1440, 5399, 5639])("one drains %i steps after the start, and comes back", (clock) => {
    const g = firstLight();
    drainAtClock(g, clock, g.first);
    expect(now(g)).toEqual({ state: "playing", ball: 1, saves: 1, balls: [2, 0] });
    const back = g.onPlunger();
    expect(g.untilOwnStart(20)).toBe(REST);
    expect(g.followToBat(back)).toEqual({ way: APPROVED_WAY, bat: LEFT_BAT });
    expect(now(g)).toEqual({ state: "playing", ball: 1, saves: 1, balls: [2, 0] });
  });

  it.each([1440, 5399, 5639])(
    "both drain %i steps after the start: both come back, and the time stands until then",
    (clock) => {
      const g = firstLight();
      const { world, session, multiball, first, second } = g;
      const { firstLight: finale } = multiball;
      drainAtClock(g, clock, second, first);
      expect(now(g)).toEqual({ state: "playing", ball: 1, saves: 2, balls: [1, 1] });
      expect(finale.isClockRunning(), "the step of the drain counted").toBe(true);
      const left = Math.max(0, 5400 - clock);
      expect(finale.getStepsLeft()).toBe(left);

      const one = g.onPlunger();
      expect(g.untilOwnStart(20)).toBe(REST);
      for (let i = 0; !g.isClear(one); i++) {
        if (i > OUT_OF_CHUTE_CAP) throw new Error("the first one did not leave the chute");
        expect([finale.isOn(), finale.isClockRunning(), finale.getStepsLeft()]).toEqual([
          true,
          false,
          left,
        ]);
        g.step();
      }
      // It goes on with the first ball that is clear, and that step counts.
      expect(finale.isClockRunning()).toBe(false);
      g.step();
      const over = clock === FIRST_LIGHT_LENGTH - 1;
      expect([finale.isOn(), finale.isClockRunning(), finale.getStepsLeft()]).toEqual([
        !over,
        !over,
        Math.max(0, left - 1),
      ]);

      // The other one starts by itself too, also in the Double Dawn after the end.
      g.until(() => session.getOwedBalls() === 0, OUT_OF_CHUTE_CAP, "feed of the other one");
      const other = world.getBalls().find(({ id }) => id !== one)?.id ?? -1;
      expect(g.untilOwnStart(20)).toBeLessThanOrEqual(REST);
      g.until(() => g.isClear(other), OUT_OF_CHUTE_CAP, "the other one in play");
      expect(now(g)).toEqual({ state: "playing", ball: 1, saves: 2, balls: [2, 0] });
      expect(multiball.isRunning()).toBe(true);
    },
  );

  it("the clock runs while one ball is held and the other one plays, and stands while both wait", () => {
    const g = firstLight();
    const { multiball, first, second } = g;
    const { firstLight: finale } = multiball;
    let left = finale.getStepsLeft();
    const passed = (): number => {
      const before = left;
      left = finale.getStepsLeft();
      return before - left;
    };
    g.catchBall(second);
    passed();
    g.steps(100);
    expect(passed(), "one held").toBe(100);
    // The other one drains: it is on the plunger, and the held one is not in play.
    g.drain(first);
    expect(passed()).toBe(1);
    g.steps(REST - 1);
    expect([finale.isRunning(), passed()]).toEqual([true, 0]);
    g.until(() => !g.targets.isHolding(), HOLD, "eject");
    g.step();
    expect(finale.isClockRunning()).toBe(true);
    // Below the start age of every step, the time that stood.
    expect(finale.getStartAge()).toBeGreaterThan(5400 - finale.getStepsLeft());
  });

  it("the lamp is steady from the catch to step 5,159, blinks to 5,399 and is dark from 5,400 on", () => {
    const g = atTheTop();
    const { multiball, first } = g;
    const { firstLight: finale } = multiball;
    expect(multiball.getSaveLampPhase()).toBe("off");
    const second = g.catchForFirstLight(first);
    for (let i = 0; i < 100; i++) {
      expect(multiball.getSaveLampPhase(), `step ${i} after the catch`).toBe("steady");
      g.step();
    }
    g.park(second, ASIDE);
    g.until(() => finale.isRunning(), 2, "start of First Light");
    const seen: [number, string][] = [];
    for (let age = 0; age < 6000; age++) {
      if (age < 5640) expect(finale.getStartAge()).toBe(age);
      const lamp = multiball.getSaveLampPhase();
      if (seen.at(-1)?.[1] !== lamp) seen.push([age, lamp]);
      // The first ball would drain without anybody at the bats.
      if (age === WARNING) g.park(first);
      else g.step();
    }
    expect(seen).toEqual([
      [0, "steady"],
      [5160, "blink"],
      [5400, "off"],
    ]);
  });

  it("the center post stays down", () => {
    const g = firstLight(atTheTop({ ballSaveSteps: 100_000 }));
    const { session, first } = g;
    expect(overThePost(g, first)).toEqual({ met: ["post", "drain"], up: 0, asked: [false] });
    expect([session.getSaveCount(), session.getLastSaveKind()]).toEqual([1, "backstop"]);
    expect(session.getBallRole(g.onPlunger())).toBe("plunger");
  });
});

describe("the last chance for a lit jackpot (JACK-01, 11 D-23)", () => {
  /** Double Dawn has just ended with the jackpot lit. `g.second` is left, still and in play. */
  function lastChance() {
    const g = doubleDawn();
    g.drainAt(1440, g.first);
    expect([g.multiball.getPhase(), g.multiball.getEndAge()]).toEqual(["none", 0]);
    expect(jackpot(g)).toMatchObject({ lit: true, lastChance: 360, next: 40_000 });
    return g;
  }
  /** Steps of `catchBall()`: the catch is on the last one. */
  const CATCH_STEPS = 3;

  it.each([
    [360, "jackpot", 40_000, 2, 0, HOLD],
    [361, "mission", 0, 1, 1, 180],
  ])(
    "a catch on step %i of it is a %s (boundary)",
    (step, use, points, rank, missionStarts, hold) => {
      const g = lastChance();
      g.steps(step - CATCH_STEPS);
      expect(g.multiball.getLastChanceLeft()).toBe(360 - step + CATCH_STEPS);
      expect(catchOf(g, g.second)).toEqual({
        paid: CATCH_POINTS + points,
        use,
        rank,
        missions: missionStarts,
        hold,
      });
      expect([g.multiball.isJackpotLit(), g.multiball.isLastChance()]).toEqual([false, false]);
    },
  );

  it("collected: over at once, with the usual hold, and the next catch starts a mission", () => {
    const g = lastChance();
    const { missions, multiball, second } = g;
    g.steps(100);
    expect([missions.isReady(), multiball.getSaucerUse()]).toEqual([true, "jackpot"]);
    expect(catchOf(g, second)).toMatchObject({ paid: CATCH_POINTS + 40_000, missions: 0 });
    expect([multiball.getCatchUse(), multiball.getSaucerUse()]).toEqual(["jackpot", "mission"]);
    expect(jackpot(g)).toMatchObject({ lit: false, lastChance: 0, last: 40_000 });
    sitOut(g, second);
    expect(catchOf(g, second)).toMatchObject({ paid: CATCH_POINTS, use: "mission", missions: 1 });
  });

  it("left alone it is over after 360 steps", () => {
    const g = lastChance();
    for (let i = 1; i <= 400; i++) {
      g.step();
      const left = Math.max(0, 360 - i);
      expect(jackpot(g), `step ${i}`).toMatchObject({ lit: left > 0, lastChance: left });
      expect(g.multiball.getSaucerUse()).toBe(left > 0 ? "jackpot" : "mission");
    }
  });

  it("it stands still while the ball that is left lies in the cup: 360 steps in play in all", () => {
    const g = doubleDawn();
    const { session, targets, multiball, first, second } = g;
    catchOf(g, second);
    sitOut(g, second);
    g.until(() => multiball.getStartAge() === 1380, 1440, "step 1,380");
    // Caught while it is unlit. Then the other ball lights it, and is lost.
    expect(catchOf(g, second)).toMatchObject({ paid: CATCH_POINTS, use: "plain" });
    g.shootOrbit(first);
    g.drainAt(1440, first);
    expect(targets.getHeldBallId()).toBe(second);
    const held = g.until(
      () => {
        expect(jackpot(g)).toMatchObject({ lit: true, lastChance: 360, next: 60_000 });
        return !targets.isHolding();
      },
      HOLD,
      "eject",
    );
    expect(held).toBeGreaterThan(40);
    g.steps(CLEAR_OF_CUP);
    expect(multiball.getLastChanceLeft()).toBe(360 - CLEAR_OF_CUP);
    g.park(second);
    g.steps(360 - CLEAR_OF_CUP - 1 - CATCH_STEPS);
    expect(catchOf(g, second)).toMatchObject({ paid: CATCH_POINTS + 60_000, use: "jackpot" });
    expect(session.getState()).toBe("playing");
  });

  it("an orbit pays its points, and changes neither its time nor its light", () => {
    const g = lastChance();
    const { session, multiball, second } = g;
    for (const [at, lit] of [
      [100, true],
      [400, false],
    ] as const) {
      g.until(() => multiball.getEndAge() === at, 400, `step ${at}`);
      const score = session.getScore();
      g.shootOrbit(second);
      expect(session.getScore() - score).toBe(ORBIT_POINTS);
      expect(jackpot(g)).toMatchObject({ lit, lastChance: Math.max(0, 360 - at - 3) });
      expect(multiball.getRelitCount()).toBe(0);
    }
  });

  it("the catch on the step of the loss collects it, and there is no last chance", () => {
    const g = doubleDawn();
    const { world, session, multiball, first, second } = g;
    g.until(() => multiball.getStartAge() === 1450, 1450, "step 1,450");
    g.park(second);
    g.park(second, ABOVE);
    world.releaseBall(second, 0, 2);
    const score = session.getScore();
    g.drain(first);
    expect(g.targets.getHeldBallId()).toBe(second);
    expect(session.getScore() - score).toBe(CATCH_POINTS + 40_000);
    expect([multiball.getPhase(), multiball.isLastChance()]).toEqual(["none", false]);
  });
});

describe("an orbit and a catch on one step, by two balls (JACK-01, ordering)", () => {
  /** The first ball crosses the orbit line on the step on which the second one is caught. */
  function both(g: ReturnType<typeof doubleDawn>): number {
    const { world, session, targets, first, second } = g;
    g.park(second);
    g.park(second, ABOVE);
    g.park(first, BELOW_ORBIT.left);
    const [score, orbits] = [session.getScore(), targets.getOrbitAge()];
    world.hits.push(madeUpHit("flipper", 0, undefined, first));
    world.releaseBall(first, 0, -5);
    g.step();
    expect(targets.getOrbitAge()).toBe(orbits < 0 ? -1 : orbits + 1);
    world.releaseBall(second, 0, 2);
    g.step();
    expect([targets.getOrbitAge(), targets.getHeldBallId()]).toEqual([0, second]);
    g.park(first);
    return session.getScore() - score;
  }

  it("unlit before: the catch collects what the orbit has just lit", () => {
    const g = doubleDawn();
    catchOf(g, g.second);
    sitOut(g, g.second);
    expect(both(g)).toBe(ORBIT_POINTS + CATCH_POINTS + 60_000);
    expect(jackpot(g)).toMatchObject({ lit: false, paid: 2, last: 60_000 });
    expect(g.multiball.getRelitCount()).toBe(1);
  });

  it("lit before: one jackpot, and it takes a later orbit to light it", () => {
    const g = doubleDawn();
    expect(both(g)).toBe(ORBIT_POINTS + CATCH_POINTS + 40_000);
    expect(jackpot(g)).toMatchObject({ lit: false, paid: 1, last: 40_000 });
    expect(g.multiball.getRelitCount()).toBe(0);
    g.shootOrbit(g.first);
    expect(jackpot(g)).toMatchObject({ lit: true, next: 60_000 });
  });
});

describe("a mission waits while multiball lasts (JACK-01, MBALL-04, 11 D-25, D-26)", () => {
  /**
   * Mission `number` runs, its ball is still in play, and the lock is lit. The missions before it
   * in the queue have failed. One target is hit before its start and one after it, so Clear the
   * Shutters lacks one more.
   */
  function missionWithLock(number: number): Game {
    const g = makeGame();
    const { session, targets, missions, multiball, first } = g;
    for (let i = 0; i < number; i++) {
      session.onSwitch("saucer", 750);
      missions.onBallLost();
    }
    g.hitTargets(first, 720);
    g.catchBall(first);
    expect(missions.getMission()).toBe(number);
    g.until(() => !targets.isHolding(), 180, "eject");
    g.steps(CLEAR_OF_CUP);
    g.park(first);
    g.hitTargets(first, 721);
    expect(multiball.isLockLit()).toBe(true);
    return g;
  }
  /** Lock the first ball and start Double Dawn. Both balls are in play and still. */
  function start(g: Game) {
    const second = g.lockLit(g.first);
    g.steps(20);
    g.park(second, ASIDE);
    g.until(() => g.multiball.isRunning(), 2, "start of Double Dawn");
    g.until(() => !g.targets.isHolding(), WARNING, "eject");
    g.park(g.first);
    return { ...g, second };
  }
  /** One shot of ball `id` at what the running mission counts. */
  function shoot(g: Game, id: BallId): void {
    const { world, missions } = g;
    switch (MISSIONS[missions.getMission()]?.counts) {
      case "bumper":
        world.hits.push(madeUpHit("bumper", 200, undefined, id));
        return g.steps(40);
      case "spinner":
        g.park(id, BELOW_SPINNER);
        world.releaseBall(id, 0, -SPIN_SPEED);
        g.steps(2);
        g.park(id);
        return g.steps(40);
      case "target":
        return g.hitTargets(id, 722);
      case "orbit":
        g.shootOrbit(id);
        return g.step();
      default:
        throw new Error("no mission to shoot at");
    }
  }
  const time = ({ missions }: Game) => ({
    left: missions.getStepsLeft(),
    seconds: missions.getSecondsLeft(),
    grace: missions.isInGrace(),
  });

  it.each([
    ["20 s", 2400, 2400, 20],
    ["one step more than 10 s", 1201, 1201, 11],
    ["one step less than 10 s", 1199, 1200, 10],
    ["3 s", 360, 1200, 10],
  ])(
    "locked with %s left, its time stands from that step to the end, then it runs",
    (_, at, left, seconds) => {
      const g = missionWithLock(0);
      // The catch is on the third step from here.
      g.until(() => g.missions.getStepsLeft() === at + 3, 4800, "time of the lock");
      waits(g, left, seconds);
    },
  );

  it("locked in its grace, it has 10 s from that step on, and no grace shows", () => {
    const g = missionWithLock(0);
    g.until(() => g.missions.isInGrace(), 4800, "grace");
    g.steps(100);
    waits(g, 1200, 10);
  });

  /** Lock the ball and play Double Dawn to its end. The time is `left` on each step, then it runs. */
  function waits(g: Game, left: number, seconds: number): void {
    const { session, missions, multiball, first } = g;
    const frozen = { left, seconds, grace: false };
    const stand = (steps: number, what: string): void => {
      for (let i = 0; i < steps; i++) {
        g.step();
        expect(time(g), `${what}, step ${i}`).toEqual(frozen);
      }
    };
    const second = g.lockLit(first);
    expect(time(g), "on the step of the lock").toEqual(frozen);
    stand(300, "the second ball waits");
    g.park(second, ASIDE);
    expect(multiball.getStartAge()).toBe(0);
    stand(WARNING, "the first ball is about to leave");
    g.park(first);
    expect(session.isMissionClockRunning(), "for one ball the clock would run").toBe(true);
    stand(200, "two balls in play and none held");
    g.catchBall(second);
    stand(HOLD, "one of them held again");
    g.park(second, ASIDE);
    g.shootOrbit(first);
    g.until(() => multiball.getStartAge() === 1449, 1449, "step 1,449");
    expect(time(g)).toEqual(frozen);
    g.drain(first);
    expect([multiball.getPhase(), multiball.isLastChance()]).toEqual(["none", true]);
    expect(time(g), "on the step of the loss").toEqual(frozen);
    for (let i = 1; i <= 400; i++) {
      g.step();
      expect(missions.getStepsLeft(), `step ${i} after it`).toBe(left - i);
    }
    expect(multiball.isLastChance()).toBe(false);
    expect([missions.getMission(), missions.getFailCount()]).toEqual([0, 0]);
  }

  it.each(MISSIONS.map(({ kind }, number) => ({ kind, number })))(
    "$kind is completed in it by the shots of both balls, and no other one starts before its end",
    ({ number }) => {
      const g = start(missionWithLock(number));
      const { targets, missions, multiball, first, second } = g;
      const before = {
        rank: missions.getRank(),
        starts: missions.getStartCount(),
        fails: missions.getFailCount(),
      };
      const by = [0, 0];
      for (let i = 0; missions.getCompletionCount() === 0; i++) {
        if (i > 20) throw new Error("the mission did not end");
        const done = missions.getProgress();
        shoot(g, i % 2 === 0 ? second : first);
        const now = missions.getCompletionCount() === 1 ? done + 1 : missions.getProgress();
        by[i % 2] = (by[i % 2] ?? 0) + now - done;
      }
      expect(by[0], "hits of the second ball").toBeGreaterThan(0);
      if (MISSIONS[number]?.counts !== "target") expect(by[1]).toBeGreaterThan(0);
      expect([missions.getMission(), missions.getLastCompleted()]).toEqual([NO_MISSION, number]);
      expect([missions.getLastAward(), missions.wasPromoted()]).toEqual([50_000, true]);
      expect(missions.getRank()).toBe(before.rank + 1);

      // A jackpot, then a plain catch: neither starts the next one, though one could.
      expect(missions.isReady()).toBe(true);
      for (const use of ["jackpot", "plain"]) {
        g.park(first);
        expect(catchOf(g, second)).toMatchObject({ use, missions: before.starts, hold: HOLD });
        sitOut(g, second);
      }
      g.park(first);
      g.until(() => multiball.getStartAge() >= 1440, 1440, "end of the save");
      g.drain(first);
      expect([multiball.getPhase(), multiball.isLastChance()]).toEqual(["none", false]);
      expect(catchOf(g, second)).toMatchObject({ use: "mission", missions: before.starts + 1 });
      expect(missions.getMission()).toBe((number + 1) % MISSIONS.length);
      expect(missions.getFailCount()).toBe(before.fails);
      g.until(() => !targets.isHolding(), 180, "eject");
      g.steps(10);
      expect(missions.getStepsLeft()).toBe(4790);
    },
  );

  it("a completion and a jackpot on one step: both pay, and the first ones promote by two", () => {
    const g = start(missionWithLock(0));
    const { world, session, missions, multiball, first, second } = g;
    for (let i = 0; i < 9; i++) shoot(g, first);
    expect([missions.getProgress(), missions.getRank()]).toEqual([9, 1]);
    g.park(second);
    g.park(second, ABOVE);
    const score = session.getScore();
    world.hits.push(madeUpHit("bumper", 200, undefined, first));
    world.releaseBall(second, 0, 2);
    g.step();
    expect([missions.getCompletionAge(), multiball.getJackpotAge()]).toEqual([0, 0]);
    expect(session.getScore() - score).toBe(1000 + 50_000 + CATCH_POINTS + 40_000);
    expect([missions.wasPromoted(), multiball.didJackpotPromote()]).toEqual([true, true]);
    expect(missions.getRank()).toBe(3);
    expect([missions.getMission(), missions.getStartCount()]).toEqual([NO_MISSION, 1]);
  });

  it.each<[string, (g: Game) => void]>([
    [
      "a tilt with a locked ball",
      (g) => {
        g.lockLit(g.first);
        tilt(g);
      },
    ],
    ["a tilt in Double Dawn", (g) => tilt(start(g))],
    [
      "both balls on one step",
      (g) => {
        const { first, second, drainAt } = start(g);
        drainAt(1440, first, second);
      },
    ],
    [
      "one ball, and later the other",
      (g) => {
        const { first, second, drainAt, drain, steps } = start(g);
        drainAt(1440, first);
        steps(10);
        drain(second);
      },
    ],
  ])("%s fails it, and the time of the next one runs", (_, end) => {
    const g = missionWithLock(0);
    const { session, targets, missions, multiball } = g;
    end(g);
    expect([missions.getMission(), missions.getFailCount()]).toEqual([NO_MISSION, 1]);
    expect(multiball.getPhase()).toBe("none");
    for (let i = 0; session.getState() !== "playing"; i++) {
      if (i > 2000) throw new Error("no next ball");
      if (session.getState() === "tilted") g.drain(...g.world.getBalls().map(({ id }) => id));
      else g.step();
    }
    g.catchBall(session.activeBallId);
    expect(missions.getMission()).toBe(1);
    g.until(() => !targets.isHolding(), 180, "eject");
    g.steps(10);
    expect(missions.getStepsLeft()).toBe(4790);
  });
});

/** What a new ball of the game would reset. */
function kept({ session }: Game) {
  const { bonusCounters } = session as unknown as { bonusCounters: Record<string, unknown> };
  return {
    state: session.getState(),
    ball: session.getBall(),
    counters: { ...bonusCounters },
    lanes: [500, 501].map((id) => session.isInlaneScored(id)),
    tilt: session.getTiltLevel(),
  };
}

describe("a catch locks only with a lit lock, and then always (LOCK-01, 11 D-07)", () => {
  /** The ball is caught without a lit lock, which starts a mission, and is in play again. */
  function withMission(): Game {
    const g = makeGame();
    g.catchBall(g.first);
    expect([g.missions.getMission(), g.multiball.getPhase()]).toEqual([0, "none"]);
    g.until(() => !g.targets.isHolding(), 180, "eject");
    g.steps(CLEAR_OF_CUP);
    g.park(g.first);
    return g;
  }

  it("without a lit lock it locks nothing, also with one of two targets done", () => {
    const g = makeGame();
    g.hitTargets(g.first, 720);
    g.catchBall(g.first);
    expect(g.multiball.getCatchUse()).toBe("mission");
    expect([g.multiball.getPhase(), g.multiball.getLockCount()]).toEqual(["none", 0]);
    expect([g.session.getBallCount(), g.session.getOwedBalls()]).toEqual([1, 0]);
    expect(g.multiball.getLockProgress()).toBe(1);
    g.until(() => !g.targets.isHolding(), 180, "eject");
  });

  it.each<[string, () => Game]>([
    ["no mission", () => makeGame()],
    ["a mission running", withMission],
    [
      "a mission in its grace",
      () => {
        const g = withMission();
        g.until(() => g.missions.isInGrace(), 4800, "grace");
        return g;
      },
    ],
  ])("with %s it locks the ball, starts no mission and fails none", (_, play) => {
    const g = play();
    const { missions, multiball } = g;
    const read = () => ({
      mission: missions.getMission(),
      starts: missions.getStartCount(),
      fails: missions.getFailCount(),
    });
    const before = read();
    g.lock(g.first);
    expect(missions.isInGrace(), "it has time again (11 D-26)").toBe(false);
    expect(multiball.getLockCount()).toBe(1);
    expect(read()).toEqual(before);
    g.steps(300);
    expect(read()).toEqual(before);
    expectInCup(g, g.first);
  });

  it("a target that falls on the step of the catch counts before it (adjacency)", () => {
    const g = makeGame();
    const { world, multiball, first } = g;
    g.hitTargets(first, 720);
    g.park(first);
    g.park(first, ABOVE);
    world.releaseBall(first, 0, 2);
    expect(multiball.isLockLit()).toBe(false);
    g.hitTargets(first, 721);
    expect(g.targets.getHeldBallId()).toBe(first);
    expect([multiball.getPhase(), multiball.getLockLitCount()]).toEqual(["locked", 1]);
  });

  it("the first of two targets is kept after a drain (11 D-02)", () => {
    const g = makeGame();
    const { world, session, multiball, first } = g;
    g.hitTargets(first, 720);
    world.hits.push(madeUpHit("drain", 600, undefined, first));
    g.until(() => session.getBall() === 2, 1200, "next ball");
    expect(multiball.getLockProgress()).toBe(1);
    const next = session.activeBallId;
    g.park(next);
    // The bank has risen for the new ball, so the same target counts again.
    g.hitTargets(next, 720);
    expect(multiball.isLockLit()).toBe(true);
  });
});

describe("the second ball waits for the player (MBALL-01, 11 D-08, D-11)", () => {
  /** Everything that could tell that something happened while the second ball waits. */
  const situation = (g: Game) => ({
    ...kept(g),
    phase: g.multiball.getPhase(),
    score: g.session.getScore(),
    balls: g.world.getBalls().map(({ id }) => [id, g.session.getBallRole(id)]),
    owed: g.session.getOwedBalls(),
    ready: g.session.isBallOnPlunger(),
    held: g.targets.getHeldBallId(),
    holdLeft: g.targets.getHoldLeft(),
    cup: [g.targets.getCatchCount(), g.targets.getWarnCount(), g.targets.getEjectCount()],
    starts: g.multiball.getStartCount(),
  });

  /** A weak plunge, until the ball lies ready again. The multiball never starts on the way. */
  function plungeWeakly(g: Game, second: BallId): void {
    const before = situation(g);
    g.plunge(WEAK_PLUNGE);
    let top = Infinity;
    for (let i = 0; i < 30 || !g.session.isBallOnPlunger(); i++) {
      if (i > FALL_BACK_CAP) throw new Error("the ball did not come back");
      g.step();
      top = Math.min(top, g.ball(second).y);
      expect([g.multiball.getPhase(), g.targets.getWarnCount()], `step ${i}`).toEqual([
        "locked",
        0,
      ]);
    }
    expect(top, "the ball was launched").toBeLessThan(5);
    expect(situation(g)).toEqual(before);
    expect(g.onPlunger()).toBe(second);
  }

  /** A full plunge, until Double Dawn runs. */
  function plungeFully(g: Game): void {
    g.plunge(FULL_PLUNGE);
    g.until(() => g.multiball.isRunning(), OUT_OF_CHUTE_CAP, "start of Double Dawn");
  }

  it.each([1, 3])("%d weak plunges fall back and change nothing, a full one starts it", (weak) => {
    const g = makeGame();
    const second = g.lock(g.first);
    g.steps(20);
    for (let i = 0; i < weak; i++) plungeWeakly(g, second);
    plungeFully(g);
    expect(g.multiball.getStartCount()).toBe(1);
    expect(g.session.getBallRole(second)).toBe("inPlay");
    g.until(() => !g.targets.isHolding(), WARNING, "eject");
    expect(g.session.getBallCount()).toBe(2);
  });

  it("a minute on the plunger changes nothing", () => {
    const g = makeGame();
    g.lock(g.first);
    g.steps(20);
    const before = situation(g);
    expect(before).toMatchObject({ phase: "locked", ready: true, holdLeft: HOLD, owed: 0 });
    let changed = 0;
    for (let i = 0; i < MINUTE; i++) {
      g.step();
      if (g.multiball.getPhase() !== "locked" || !g.session.isBallOnPlunger()) changed++;
    }
    expect(changed).toBe(0);
    expect(situation(g)).toEqual(before);
    expectInCup(g, g.first);
    plungeFully(g);
  });

  it("a chute that is not free at the lock: the second ball is fed when it is", () => {
    const g = makeGame();
    const { world, session, first } = g;
    // The game never has a ball there at a lock, so the test puts one in.
    const stray = (session as unknown as { feedBall(): BallId }).feedBall();
    g.hitTargets(first, 720, 721);
    g.catchBall(first);
    for (let i = 0; i < 300; i++) {
      expect([session.getBallCount(), session.getOwedBalls()], `step ${i}`).toEqual([2, 1]);
      g.step();
    }
    world.holdBall(stray, FAR_ABOVE.x, FAR_ABOVE.y);
    g.step();
    expect([session.getBallCount(), session.getOwedBalls()]).toEqual([3, 0]);
    expect(g.ball(g.onPlunger()).x).toBeGreaterThan(CHUTE_X);
  });
});

describe("the second ball is no new ball of the game (MBALL-01, 11 D-08 to D-10)", () => {
  it("counters, inlanes, tilt level, ball number and state stay as they are", () => {
    /** The same steps up to the end of a hold, with and without a lock. */
    const play = (lockRules: boolean) => {
      const g = makeGame({ lockRules });
      const { world, session, first } = g;
      world.hits.push(
        madeUpHit("lane", 500, undefined, first),
        madeUpHit("rollover", 400, undefined, first),
      );
      g.step({ game: { nudgeUp: true } });
      g.hitTargets(first, 720, 721);
      const before = kept(g);
      g.catchBall(first);
      const after = [kept(g)];
      for (let i = 0; i < 110; i++) {
        g.step();
        after.push(kept(g));
      }
      return { g, before, after, balls: session.getBallCount() };
    };
    const locked = play(true);
    const plain = play(false);
    expect([locked.balls, plain.balls]).toEqual([2, 1]);
    expect(locked.before).toMatchObject({ state: "playing", ball: 1, lanes: [true, false] });
    expect(locked.before.counters).toMatchObject({ rollovers: 1, inlanes: 1, targets: 2 });
    expect(locked.before.tilt).toBeGreaterThan(0.1);
    // The tilt level falls a little on every step, as it does without a lock.
    expect(locked.after).toEqual(plain.after);
    expect(locked.after.at(-1)?.tilt).toBeGreaterThan(0);
    for (const now of locked.after) expect(now).toEqual({ ...locked.before, tilt: now.tilt });

    // Nor does the start of Double Dawn change them.
    const { g } = locked;
    g.plunge(FULL_PLUNGE);
    g.until(() => g.multiball.isRunning(), OUT_OF_CHUTE_CAP, "start of Double Dawn");
    expect(kept(g)).toEqual({ ...locked.before, tilt: g.session.getTiltLevel() });
  });

  it("it has no skill shot, and a rollover pays its usual points", () => {
    const g = makeGame();
    const { world, session } = g;
    const second = g.lock(g.first);
    for (let i = 0; i < 200; i++) {
      expect([session.getSkillPhase(), session.getSkillLitLane()], `step ${i}`).toEqual([
        "off",
        -1,
      ]);
      g.step();
    }
    g.park(second);
    g.until(() => !g.targets.isHolding(), WARNING + 1, "eject");
    g.park(g.first, { x: 0.6, y: 3.2 });
    for (const lane of [400, 401]) {
      const score = session.getScore();
      world.hits.push(madeUpHit("rollover", lane, undefined, second));
      g.step();
      expect(session.getScore() - score, `lane ${lane}`).toBe(ROLLOVER_POINTS);
    }
    expect(session.getSkillShotCount()).toBe(0);
  });

  it("a ball save that still runs ends with the lock", () => {
    const g = makeGame({ ballSaveSteps: 100_000 });
    const { world, session, targets, multiball, first } = g;
    expect(session.getSaveLampPhase()).toBe("steady");
    const reServe = vi.spyOn(targets, "onReServe");
    let second = g.lock(first);
    expect(session.getSaveLampPhase()).toBe("off");
    // It would save one ball once. The lock feeds the second ball again each time.
    for (let round = 1; round <= 2; round++) {
      world.hits.push(madeUpHit("drain", 600, undefined, second));
      g.step();
      const next = g.onPlunger();
      expect(next, `round ${round}`).not.toBe(second);
      expect([session.getState(), session.getBall()]).toEqual(["playing", 1]);
      expect([session.getBallCount(), multiball.getPhase()]).toEqual([2, "locked"]);
      expect(session.getSaveLampPhase()).toBe("off");
      second = next;
    }
    expect(reServe, "the ball save brought none back").not.toHaveBeenCalled();
    expectInCup(g, first);
  });

  it("control: without a lock that ball save brings the ball back", () => {
    const g = makeGame({ ballSaveSteps: 100_000 });
    const reServe = vi.spyOn(g.targets, "onReServe");
    g.world.hits.push(madeUpHit("drain", 600, undefined, g.first));
    g.step();
    expect(reServe).toHaveBeenCalledTimes(1);
  });
});

describe("two balls at the cup (MBALL-01)", () => {
  /** Double Dawn on its first step, with the second ball still at `at`. */
  function justStarted(at: Vec2) {
    const g = makeGame();
    const second = g.lock(g.first);
    g.steps(20);
    g.park(second, at);
    g.until(() => g.multiball.isRunning(), 2, "start of Double Dawn");
    return { g, second };
  }

  it("the other ball rolls over the shut cup: no catch, no points and no switch", () => {
    // 2 cm beside the middle, or it might come to rest on the held ball.
    const { g, second } = justStarted({ x: CUP.x + 0.02, y: CUP.y - 0.35 });
    const { world, game, session, targets, first } = g;
    let met = 0;
    game.router.register((e: CollisionEvent) => {
      if (e.elementKind === "ball") met++;
    });
    const onSwitch = vi.spyOn(session, "onSwitch");
    const score = session.getScore();
    world.releaseBall(second, 0, 4);
    for (let i = 0; i < 40; i++) {
      g.step();
      expect(targets.getHeldBallId(), `step ${i}`).toBe(first);
    }
    expect(met).toBeGreaterThan(0);
    expect(targets.getCatchCount()).toBe(1);
    expect(session.getScore()).toBe(score);
    expect(onSwitch).not.toHaveBeenCalled();
    expect(session.getBallRole(second)).toBe("inPlay");
  });

  it("a ball caught right behind the first one is sent off too, and none stays for ever", () => {
    const { g, second } = justStarted({ x: CUP.x + 0.3, y: CUP.y });
    const { world, session, targets, first } = g;
    g.until(() => !targets.isHolding(), WARNING, "eject");
    // The first one has just left the middle of the cup when the second one rolls in.
    world.releaseBall(second, -4, 0);
    g.until(() => targets.getHeldBallId() === second, 20, "second catch");
    const away = Math.hypot(g.ball(first).x - CUP.x, g.ball(first).y - CUP.y);
    expect(away, "the first ball is still near the cup").toBeLessThan(0.35);

    // From here on nobody plays. No hold lasts longer than usual, and the turn ends.
    let held = 0;
    let longest = 0;
    for (let i = 0; session.getState() === "playing"; i++) {
      if (i > 5000) throw new Error("the turn did not end");
      g.step();
      held = targets.isHolding() ? held + 1 : 0;
      longest = Math.max(longest, held);
    }
    expect(longest).toBeLessThanOrEqual(HOLD);
    expect(targets.getEjectCount()).toBe(targets.getCatchCount());
    expect(targets.getEjectCount()).toBeGreaterThanOrEqual(2);
    expect(session.getState()).toBe("bonus");
  });
});

/** Let ball `id` fall through the gap of the bats, over the center post, up to its drain. */
function overThePost(g: Game, id: BallId) {
  const { world, game, session } = g;
  const trySave = vi.spyOn(session, "trySave");
  const met: string[] = [];
  game.router.register((e: CollisionEvent) => {
    if (e.ballId === id && (e.elementKind === "post" || e.elementKind === "drain")) {
      met.push(e.elementKind);
    }
  });
  g.park(id, { x: CUP.x, y: 5.2 });
  world.releaseBall(id, 0, 3);
  let up = 0;
  for (let i = 0; i < 60 && !met.includes("drain"); i++) {
    g.step();
    up = Math.min(up, world.getBalls().find((b) => b.id === id)?.vy ?? 0);
  }
  return { met, up, asked: trySave.mock.results.map(({ value }) => value as boolean) };
}

describe("a ball lost in Double Dawn comes back (MBALL-03, 11 D-12, D-14, D-15)", () => {
  it("tracer: it is fed, starts by itself, takes the approved way, and comes back again", () => {
    const g = doubleDawn();
    const { session, plunger, multiball, first, second } = g;
    const saves = session.getSaveCount();
    const releases = plunger.getReleaseCount();

    g.drainAt(300, first);
    expect([session.getState(), session.getBall()]).toEqual(["playing", 1]);
    expect(session.getSaveCount() - saves).toBe(1);
    expect([session.getBallCount(), session.getOwedBalls()]).toEqual([2, 0]);
    const back = g.onPlunger();
    expect([first, second]).not.toContain(back);
    expect(g.untilOwnStart(20)).toBe(REST);
    expect(g.followToBat(back)).toEqual({ way: APPROVED_WAY, bat: LEFT_BAT });
    expect(plunger.getReleaseCount(), "no key was let go").toBe(releases);

    g.park(back);
    g.drainAt(900, back);
    expect([session.getState(), session.getBall()]).toEqual(["playing", 1]);
    expect(session.getSaveCount() - saves).toBe(2);
    expect([session.getBallCount(), session.getOwedBalls()]).toEqual([2, 0]);
    expect(g.untilOwnStart(20)).toBe(REST);
    // The time of the save goes on from the one start.
    expect([multiball.getStartAge(), multiball.getStartCount()]).toEqual([900 + REST, 1]);
  });

  it("the center post kicks no ball: one over it drains, and is back in the chute", () => {
    const g = doubleDawn(makeGame({ ballSaveSteps: 100_000 }));
    const { session, first } = g;
    expect(overThePost(g, first)).toEqual({ met: ["post", "drain"], up: 0, asked: [false] });
    expect([session.getSaveCount(), session.getLastSaveKind()]).toEqual([1, "backstop"]);
    expect(session.getBallRole(first)).toBeNull();
    expect(session.getBallRole(g.onPlunger())).toBe("plunger");
  });

  it("control: without a lock the same ball is kicked up by the post", () => {
    const g = makeGame({ ballSaveSteps: 100_000 });
    const { up, asked } = overThePost(g, g.first);
    expect(asked[0]).toBe(true);
    expect(up).toBeLessThan(-1);
    expect(g.session.getLastSaveKind()).toBe("kickback");
  });
});

describe("the limits of the save (MBALL-03, 11 D-12, D-13, D-16, D-17, D-24)", () => {
  /** How the turn stands, and what the save has done since `saves` of them. */
  const now = ({ session }: Game, saves = 0) => ({
    state: session.getState(),
    ball: session.getBall(),
    saved: session.getSaveCount() - saves,
    left: session.getBallCount() + session.getOwedBalls(),
  });

  it.each([
    [1439, "comes back", 1, 2],
    [1440, "is lost", 0, 1],
  ])("one ball that drains %i steps after the start %s", (age, _, saved, left) => {
    const g = doubleDawn();
    g.drainAt(age, g.first);
    expect(now(g)).toEqual({ state: "playing", ball: 1, saved, left });
    expect(g.session.getDrainCount()).toBe(1);
  });

  it("the lamp says so at every step, from the lock on", () => {
    const g = makeGame();
    const { multiball } = g;
    expect(multiball.getSaveLampPhase()).toBe("off");
    const second = g.lock(g.first);
    for (let i = 0; i < 100; i++) {
      expect(multiball.getSaveLampPhase(), `step ${i} of the lock`).toBe("steady");
      g.step();
    }
    g.park(second, ASIDE);
    g.until(() => multiball.isRunning(), 2, "start of Double Dawn");
    for (let age = 0; age < 1600; age++) {
      const lamp = age < 960 ? "steady" : age < 1200 ? "blink" : "off";
      expect([multiball.getStartAge(), multiball.getSaveLampPhase()]).toEqual([age, lamp]);
      // The first ball would drain without anybody at the bats.
      if (age === WARNING) g.park(g.first);
      else g.step();
    }
  });

  it("a tilt puts the lamp out in the same step, and nothing is saved any more", () => {
    const g = doubleDawn();
    expect(g.multiball.getSaveLampPhase()).toBe("steady");
    for (let i = 0; g.session.getState() === "playing"; i++) {
      if (i > 10) throw new Error("the table did not tilt");
      g.step({ game: { nudgeUp: true } });
      if (g.session.getState() === "playing") g.steps(30);
    }
    expect(g.session.getState()).toBe("tilted");
    expect(g.multiball.getSaveLampPhase()).toBe("off");
    g.drain(g.first);
    expect(now(g)).toEqual({ state: "tilted", ball: 1, saved: 0, left: 1 });
  });

  it("both drain 1,439 steps after the start: both come back, one after the other", () => {
    const g = doubleDawn();
    const { session, multiball, first, second } = g;
    g.drainAt(1439, second, first);
    expect(now(g)).toEqual({ state: "playing", ball: 1, saved: 2, left: 2 });
    expect([session.getBallCount(), session.getOwedBalls()]).toEqual([1, 1]);
    const one = g.onPlunger();
    expect(g.untilOwnStart(20)).toBe(REST);
    g.until(() => session.getOwedBalls() === 0, OUT_OF_CHUTE_CAP, "feed of the other one");
    expect(g.isClear(one), "never onto a ball in the chute").toBe(true);
    // The first one is in play from the next step on.
    const other = g.world.getBalls().find(({ id }) => id !== one)?.id ?? -1;
    expect(session.getBallRole(other)).toBe("plunger");
    expect(g.untilOwnStart(20)).toBe(REST);
    g.until(() => g.isClear(other), OUT_OF_CHUTE_CAP, "the other one in play");
    expect(now(g)).toEqual({ state: "playing", ball: 1, saved: 2, left: 2 });
    expect(multiball.isRunning()).toBe(true);
  });

  it("both drain 1,440 steps after the start: the turn ends once, with one tally", () => {
    const g = doubleDawn();
    const { session, targets, first, second } = g;
    const lost = vi.spyOn(targets, "onBallLost");
    const score = session.getScore();
    g.drainAt(1440, second, first);
    expect(now(g)).toEqual({ state: "bonus", ball: 1, saved: 0, left: 0 });
    expect(session.getDrainCount()).toBe(2);
    const total = session.getBonusTotal();
    expect(total).toBeGreaterThan(0);
    g.until(() => session.getState() === "playing", 1200, "next ball");
    expect(now(g)).toEqual({ state: "playing", ball: 2, saved: 0, left: 1 });
    expect(session.getScore() - score).toBe(total);
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it("a ball saved at 1,439 waits for the chute until 1,500, and is still owed then", () => {
    const g = doubleDawn();
    const { world, session, multiball, first, second } = g;
    g.until(() => multiball.getStartAge() === 1400, 1400, "step 1,400");
    g.park(second, IN_CHUTE);
    g.drainAt(1439, first);
    while (multiball.getStartAge() < 1499) {
      expect([session.getBallCount(), session.getOwedBalls()]).toEqual([1, 1]);
      g.step();
    }
    expect(multiball.isDrainSaved(), "the save has run out").toBe(false);
    world.holdBall(second, ASIDE.x, ASIDE.y);
    g.step();
    expect(multiball.getStartAge()).toBe(1500);
    expect([session.getBallCount(), session.getOwedBalls()]).toEqual([2, 0]);
    expect(g.untilOwnStart(20)).toBe(REST);
    expect(now(g)).toEqual({ state: "playing", ball: 1, saved: 1, left: 2 });
  });

  it("two balls that came back make the save no longer, and the ball that is left has none", () => {
    const g = doubleDawn();
    const { session, first, second } = g;
    let ball = first;
    for (const age of [300, 900]) {
      g.drainAt(age, ball);
      ball = g.onPlunger();
      g.park(ball);
    }
    expect(now(g)).toEqual({ state: "playing", ball: 1, saved: 2, left: 2 });
    g.drainAt(1440, second);
    expect(now(g)).toEqual({ state: "playing", ball: 1, saved: 2, left: 1 });
    g.steps(100);
    expect(session.getSaveLampPhase()).toBe("off");
    g.drain(ball);
    expect(now(g)).toEqual({ state: "bonus", ball: 1, saved: 2, left: 0 });
  });
});

describe("a ball in play that falls back into the chute (11 D-16, D-43)", () => {
  it.each([100, 2000])(
    "at step %i: it starts by itself, free of charge, and no key does",
    (age) => {
      const g = doubleDawn();
      const { session, multiball, plunger, second } = g;
      g.until(() => multiball.getStartAge() === age, age, `step ${age}`);
      const read = () => ({
        saves: [session.getSaveCount(), session.getReserveCount(), session.getDrainCount()],
        score: session.getScore(),
        balls: [session.getBallCount(), session.getOwedBalls()],
      });
      const before = read();
      const launches = plunger.getSelfLaunchCount();
      g.fallBack(second);
      // The launch key goes down on the first step and up on the eighth.
      for (let i = 1; i <= REST; i++) {
        expect(plunger.getSelfLaunchCount(), `before step ${i}`).toBe(launches);
        expect(Math.abs(g.ball(second).vy), `before step ${i}`).toBeLessThan(0.05);
        expect(session.isBallOnPlunger(), "no hint").toBe(false);
        g.step({ plunger: { press: i === 1, release: i === 8 }, plungerHeld: i < 8 });
      }
      expect(plunger.getSelfLaunchCount()).toBe(launches + 1);
      expect(read()).toEqual(before);
      expect(g.followToBat(second)).toEqual({ way: APPROVED_WAY, bat: LEFT_BAT });
      expect(read().saves).toEqual(before.saves);
    },
  );

  it("one that falls onto a ball that waits there starts first, and both get out", () => {
    const g = doubleDawn();
    const { plunger, session, first, second } = g;
    const starts: BallId[] = [];
    const launchFull = plunger.launchFull.bind(plunger);
    vi.spyOn(plunger, "launchFull").mockImplementation((id) => {
      const launched = launchFull(id);
      if (launched) starts.push(id);
      return launched;
    });
    g.fallBack(first);
    g.fallBack(second, 2.5);
    const out = new Set<BallId>();
    for (let i = 0; i < 600 && out.size < 2; i++) {
      g.step();
      for (const id of starts) if (g.isClear(id)) out.add(id);
    }
    expect(starts).toEqual([second, first]);
    expect([...out]).toEqual([second, first]);
    expect(session.getSaveCount()).toBe(0);
  });
});

describe("losing one of two balls costs nothing (MBALL-02, 11 D-22, D-24)", () => {
  /** Every value of the turn and the game that a lost ball could change. */
  const turn = (g: Game) => ({
    ...kept(g),
    score: g.session.getScore(),
    saves: [g.session.getSaveCount(), g.session.getReserveCount()],
    skill: [g.session.getSkillPhase(), g.session.getSkillShotCount()],
    lamp: g.session.getSaveLampPhase(),
    rank: g.missions.getRank(),
    mission: {
      number: g.missions.getMission(),
      progress: g.missions.getProgress(),
      stepsLeft: g.missions.getStepsLeft(),
      starts: g.missions.getStartCount(),
      fails: g.missions.getFailCount(),
      completions: g.missions.getCompletionCount(),
    },
    lock: [
      g.multiball.isLockLit(),
      g.multiball.getLockProgress(),
      g.multiball.isFirstLock(),
      g.multiball.getLockCount(),
    ],
    bank: [720, 721, 722].map((id) => g.targets.isTargetUp(id)),
    cup: [g.targets.getCatchCount(), g.targets.getEjectCount()],
    flippers: g.game.controller.isEnabled(),
  });

  /** Catch the ball of the game without a lit lock, and put it back in play. */
  function plainCatch(g: Game): void {
    g.catchBall(g.first);
    g.until(() => !g.targets.isHolding(), 180, "eject");
    g.steps(CLEAR_OF_CUP);
    g.park(g.first);
  }

  /**
   * Double Dawn in a turn in which there is something to lose: a rank, a running mission, bonus
   * counters, an inlane and some tilt. It stands at step 1,439.
   */
  function richTurn() {
    const start = makeGame();
    plainCatch(start); // a mission of ten bumper hits
    for (let i = 0; i < 10; i++) {
      start.world.hits.push(madeUpHit("bumper", 200));
      start.steps(40);
    }
    expect([start.missions.getCompletionCount(), start.missions.getRank()]).toEqual([1, 2]);
    plainCatch(start); // the next mission
    const g = doubleDawn(start);
    g.world.hits.push(
      madeUpHit("lane", 500, undefined, g.first),
      madeUpHit("rollover", 400, undefined, g.first),
    );
    g.step();
    g.until(() => g.multiball.getStartAge() === 1430, 1430, "step 1,430");
    g.step({ game: { nudgeUp: true } });
    g.until(() => g.multiball.getStartAge() === 1439, 1439, "step 1,439");
    const now = turn(g);
    expect(now).toMatchObject({ state: "playing", ball: 1, lanes: [true, false], rank: 2 });
    expect(now.counters).toMatchObject({ rollovers: 1, inlanes: 1, targets: 2 });
    expect(now.mission).toMatchObject({ number: 1, fails: 0 });
    expect(now.tilt).toBeGreaterThan(0.1);
    return g;
  }

  /** The step in which the other ball rolls over a lane for 1,000 points, and `lost` drains. */
  function lossStep(g: ReturnType<typeof richTurn>, ...lost: BallId[]): void {
    g.world.hits.push(madeUpHit("rollover", 401, undefined, g.second));
    g.drain(...lost);
  }

  /** The same turn twice, up to 200 steps after the loss: with it and without. */
  function withAndWithout(change: (g: ReturnType<typeof richTurn>) => void = () => {}) {
    const [lost, whole] = [true, false].map((loses) => {
      const g = richTurn();
      change(g);
      const before = turn(g);
      const ends = g.multiball.getEndCount();
      lossStep(g, ...(loses ? [g.first] : []));
      const onStep = {
        phase: g.multiball.getPhase(),
        ends: g.multiball.getEndCount() - ends,
        age: g.multiball.getEndAge(),
        balls: g.session.getBallCount(),
      };
      const after = [turn(g)];
      for (let i = 0; i < 200; i++) {
        g.step();
        after.push(turn(g));
      }
      return { before, onStep, after };
    });
    if (!lost || !whole) throw new Error("two turns are needed");
    return { lost, whole };
  }

  /** The values of each step without the time of the mission, and that time. */
  function splitTime(after: readonly ReturnType<typeof turn>[]) {
    return {
      rest: after.map((now) => ({ ...now, mission: { ...now.mission, stepsLeft: 0 } })),
      time: after.map(({ mission }) => mission.stepsLeft),
    };
  }

  it("multiball ends on that step, and every value of the turn goes on as with both balls", () => {
    const { lost, whole } = withAndWithout();
    expect(lost.onStep).toEqual({ phase: "none", ends: 1, age: 0, balls: 1 });
    expect(whole.onStep).toEqual({ phase: "running", ends: 0, age: -1, balls: 2 });
    expect(lost.before).toEqual(whole.before);
    const [one, two] = [splitTime(lost.after), splitTime(whole.after)];
    expect(one.rest).toEqual(two.rest);
    // But for the time of the mission: it goes on from the next step on, and stands with both.
    const { stepsLeft } = lost.before.mission;
    expect(one.time).toEqual(one.time.map((_, i) => stepsLeft - i));
    expect(two.time).toEqual(two.time.map(() => stepsLeft));
    // Nor does the step itself change more than what it pays, and what runs by the clock.
    const { before } = lost;
    const [now] = lost.after;
    expect(now).toEqual({
      ...before,
      score: before.score + ROLLOVER_POINTS,
      counters: { ...before.counters, rollovers: 2 },
      tilt: now?.tilt,
    });
  });

  it("control: rules that end the turn with the first lost ball fail that", () => {
    const { lost, whole } = withAndWithout(({ session, multiball }) => {
      vi.spyOn(multiball, "onBallsLeft").mockImplementation(() =>
        (session as unknown as { endTurn(): void }).endTurn(),
      );
    });
    expect(lost.before).toEqual(whole.before);
    expect(lost.after[0]).not.toEqual(whole.after[0]);
    expect(lost.after[0]).toMatchObject({ state: "bonus", mission: { fails: 1 } });
  });

  it("the other ball drains 1,000 steps later: one tally with everything since the serve", () => {
    const g = richTurn();
    const { session, targets, first, second } = g;
    const lost = vi.spyOn(targets, "onBallLost");
    lossStep(g, first);
    g.steps(999);
    expect(lost).not.toHaveBeenCalled();
    g.drain(second);
    expect(session.getState()).toBe("bonus");
    // Two rollovers, an inlane and two targets, times two for the rank.
    expect(session.getBonusTally()).toMatchObject({ rows: 3, multiplier: 2, forfeit: false });
    expect(session.getBonusTotal()).toBe((2 * 1000 + 2000 + 2 * 1000) * 2);
    const score = session.getScore();
    g.until(() => session.getState() === "playing", 1200, "next ball");
    expect(session.getScore() - score).toBe(session.getBonusTotal());
    expect([session.getBall(), session.getBallCount(), session.getOwedBalls()]).toEqual([2, 1, 0]);
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it("the other one waits for the chute: it is fed and still starts by itself", () => {
    const g = doubleDawn();
    const { session, multiball, first, second } = g;
    g.until(() => multiball.getStartAge() === 1430, 1430, "step 1,430");
    g.park(second, IN_CHUTE);
    g.drainAt(1439, first);
    expect([session.getBallCount(), session.getOwedBalls()]).toEqual([1, 1]);
    g.drain(second);
    expect([multiball.getPhase(), multiball.getEndCount()]).toEqual(["none", 1]);
    expect([session.getState(), session.getBall()]).toEqual(["playing", 1]);
    expect([session.getBallCount(), session.getOwedBalls()]).toEqual([1, 0]);
    // A late report of balls that are gone.
    const drains = session.getDrainCount();
    g.drain(first, second);
    expect([session.getState(), session.getDrainCount()]).toEqual(["playing", drains]);
    expect([session.getBallCount(), multiball.getEndCount()]).toEqual([1, 1]);
    const left = g.onPlunger();
    expect(g.untilOwnStart(20)).toBe(REST - 1);
    expect(g.followToBat(left)).toEqual({ way: APPROVED_WAY, bat: LEFT_BAT });
    expect(session.getState()).toBe("playing");
  });

  it("a late report of a lost ball changes nothing while the other one is still owed", () => {
    const g = doubleDawn();
    const { session, multiball, first, second } = g;
    g.until(() => multiball.getStartAge() === 1430, 1430, "step 1,430");
    // A third ball keeps the chute busy. The game never has one, so the test puts it in.
    const stray = (session as unknown as { feedBall(): BallId }).feedBall();
    g.park(stray, IN_CHUTE);
    g.drainAt(1439, first);
    g.drain(second);
    const read = () => [
      multiball.getPhase(),
      session.getState(),
      session.getBallCount(),
      session.getOwedBalls(),
      session.getDrainCount(),
    ];
    // Two are left in all, so it goes on.
    expect(read()).toEqual(["running", "playing", 1, 1, 2]);
    g.drain(second, first);
    expect(read()).toEqual(["running", "playing", 1, 1, 2]);
  });

  it("the other one lies on the plunger: it still starts by itself", () => {
    const g = doubleDawn();
    const { session, multiball, first, second } = g;
    g.drainAt(1435, first);
    const left = g.onPlunger();
    g.drainAt(1440, second);
    expect([multiball.getPhase(), multiball.getEndCount()]).toEqual(["none", 1]);
    expect(session.isBallOnPlunger(), "no hint for the player").toBe(false);
    expect(g.untilOwnStart(20)).toBe(REST - 5);
    expect(g.followToBat(left)).toEqual({ way: APPROVED_WAY, bat: LEFT_BAT });
    expect([session.getState(), session.getBall()]).toEqual(["playing", 1]);
  });

  it("the other one lies in the cup: it is sent off as usual and plays on", () => {
    const g = doubleDawn();
    const { session, targets, multiball, first, second } = g;
    g.until(() => multiball.getStartAge() === 1395, 1395, "step 1,395");
    g.catchBall(second);
    g.drainAt(1440, first);
    expect([multiball.getPhase(), multiball.getEndCount()]).toEqual(["none", 1]);
    expect(targets.getHeldBallId()).toBe(second);
    const ejects = targets.getEjectCount();
    g.until(() => !targets.isHolding(), HOLD, "eject");
    expect(targets.getEjectCount()).toBe(ejects + 1);
    expect(session.getBallRole(second)).toBe("inPlay");
    expect([session.getState(), session.getBall()]).toEqual(["playing", 1]);
  });

  it("both of the last ball of the game on one step: one tally, game over, and a clean new game", () => {
    const start = makeGame();
    const { session, multiball } = start;
    for (const ball of [2, 3]) {
      start.drain(session.activeBallId);
      start.until(() => session.getBall() === ball, 1200, `ball ${ball}`);
    }
    const third = session.activeBallId;
    start.park(third);
    const g = doubleDawn({ ...start, first: third });
    const lost = vi.spyOn(g.targets, "onBallLost");
    const over = vi.spyOn(g.targets, "onGameOver");
    g.drainAt(1440, g.first, g.second);
    expect(session.getState()).toBe("bonus");
    g.until(() => session.getState() === "game-over", 1200, "game over");
    expect([lost.mock.calls.length, over.mock.calls.length]).toEqual([1, 1]);
    expect(session.getScore()).toBeGreaterThan(0);

    const clean = (one: Game) => ({
      ...turn(one),
      saves: 0,
      cup: 0,
      locks: [one.multiball.isLockLit(), one.multiball.getLockProgress()],
      lock: one.multiball.isFirstLock(),
      phase: one.multiball.getPhase(),
      ages: [one.multiball.getLockAge(), one.multiball.getStartAge(), one.multiball.getEndAge()],
      balls: [one.session.getBallCount(), one.session.getOwedBalls()],
    });
    g.step({ game: { start: true } });
    g.park(session.activeBallId);
    g.step();
    expect(clean(g)).toEqual(clean(makeGame()));
    g.steps(REST * 2);
    expect(multiball.getEndCount()).toBe(0);
    g.drain(session.activeBallId);
    expect(session.getState(), "nothing is saved in it").toBe("bonus");
  });
});

describe("Double Dawn with nobody at the bats (MBALL-02, MBALL-03)", () => {
  it("every ball that really drains comes back in time, then one is lost, then the turn ends", () => {
    const g = doubleDawn();
    const { world, session, targets, multiball, first, second } = g;
    const lost = vi.spyOn(targets, "onBallLost");
    world.releaseBall(first, 0, 0);
    world.releaseBall(second, 0, 0);
    /** Steps after the start at which a ball was saved, and the number of balls after each loss. */
    const savedAt: number[] = [];
    const left: number[] = [];
    let saves = session.getSaveCount();
    for (let i = 0; session.getState() === "playing"; i++) {
      if (i > 6000) throw new Error("the turn did not end");
      const drains = session.getDrainCount();
      g.step();
      expect(world.getBalls(), `step ${i}`).toHaveLength(session.getBallCount());
      if (session.getSaveCount() > saves) savedAt.push(multiball.getStartAge());
      else if (session.getDrainCount() > drains) left.push(session.getBallCount());
      saves = session.getSaveCount();
    }
    expect(savedAt.length).toBeGreaterThanOrEqual(2);
    expect(savedAt.filter((age) => age < 0 || age > 1439)).toEqual([]);
    expect(left).toEqual([1, 0]);
    expect(multiball.getEndCount()).toBe(1);
    expect([session.getState(), session.getBall()]).toEqual(["bonus", 1]);
    expect(lost).toHaveBeenCalledTimes(1);
  });
});

describe("after Double Dawn, in the same game (LOCK-01, MBALL-03, 11 D-03)", () => {
  it("single targets count for nothing, two banks light the lock, and it has a fresh save", () => {
    const g = doubleDawn();
    const { session, targets, multiball, first, second } = g;
    // Two targets lit the first lock. The third one clears that bank in Double Dawn.
    g.hitTargets(first, 722);
    expect(targets.getClearCount()).toBe(1);
    g.drainAt(1440, first);
    expect(multiball.getEndCount()).toBe(1);
    expect(targets.isTargetUp(720)).toBe(true);
    const ahead = () => [multiball.isLockLit(), multiball.getLockProgress()];
    g.hitTargets(second, 720);
    g.hitTargets(second, 721);
    expect(ahead()).toEqual([false, 0]);
    g.hitTargets(second, 722);
    expect(ahead()).toEqual([false, 1]);
    g.until(() => targets.isTargetUp(720), 600, "the bank is up again");
    clearBank(g, second);
    expect(ahead()).toEqual([true, 0]);

    g.catchBall(second);
    const third = g.onPlunger();
    g.steps(20);
    g.park(third, ASIDE);
    g.until(() => multiball.isRunning(), 2, "start of Double Dawn");
    expect([multiball.getStartCount(), multiball.getStartAge()]).toEqual([2, 0]);
    expect(multiball.getSaveLampPhase()).toBe("steady");
    g.until(() => !targets.isHolding(), WARNING, "eject");
    g.park(second);
    const saves = session.getSaveCount();
    g.drainAt(1439, second);
    expect(session.getSaveCount() - saves).toBe(1);
    const back = g.onPlunger();
    g.drain(back);
    expect([session.getSaveCount() - saves, multiball.getEndCount()]).toEqual([1, 2]);
    expect([session.getState(), session.getBallCount()]).toEqual(["playing", 1]);
    expect(session.getBallRole(third)).toBe("inPlay");
  });
});

/** Longest way from a tilt to the next serve or game over (steps, 10 D-05, 11 D-28). */
const TILT_CAP = 1200;
/** Steps of `TILT · NO BONUS`. */
const FORFEIT_TALLY = 120;
/** Four nudges this many steps apart tilt the table, and the first three do not. */
const NUDGE_EVERY = 30;
const TILT_NUDGES = 4;
/** Steps from the first of them to the tilt. */
const NUDGING = NUDGE_EVERY * (TILT_NUDGES - 1);
/** Where the ball search gives a ball up: after two kicks, each time after 240 still steps. */
const SEARCH_GIVES_UP = 720;

/**
 * Nudge as a player does, with key edges, so that the table tilts on the `steps`-th step from now.
 * `keys` tells what else is pressed on each of these steps, counted from 1.
 */
function tiltIn(
  g: Game,
  steps: number,
  keys: (step: number) => Keys = () => ({}),
  nudge: "nudgeLeft" | "nudgeRight" | "nudgeUp" = "nudgeLeft",
): void {
  if (steps <= NUDGING) throw new Error("no time for the first three nudges");
  for (let i = 1; i <= steps; i++) {
    expect(g.session.getState(), `step ${i} of ${steps}`).toBe("playing");
    const left = steps - i;
    const nudges = left % NUDGE_EVERY === 0 && left <= NUDGING;
    g.step({ ...keys(i), game: { [nudge]: nudges } });
  }
  expect(g.session.getState()).toBe("tilted");
}

/**
 * From the step of a tilt to the next serve or game over: the steps it takes. On each of them no
 * ball is fed, nothing scores, no rule of the multiball runs, and the balls of the table are those
 * of the ledger. `before` comes before each step.
 */
function toNextServe(g: Game, before: () => void = () => {}): number {
  const { world, session, multiball } = g;
  const score = session.getScore();
  let balls = session.getBallCount();
  for (let n = 0; ; n++) {
    const state = session.getState();
    expect(world.getBalls().length, `balls on the table, step ${n}`).toBe(session.getBallCount());
    if (state === "playing") return n;
    expect(session.getBallCount(), `balls, step ${n}`).toBeLessThanOrEqual(balls);
    balls = session.getBallCount();
    if (state !== "tilted") expect(balls, `balls in ${state}, step ${n}`).toBe(0);
    if (state === "game-over") return n;
    expect([session.getScore(), session.getOwedBalls()], `step ${n}`).toEqual([score, 0]);
    expect([multiball.getPhase(), multiball.isJackpotLit()], `step ${n}`).toEqual(["none", false]);
    if (n >= TILT_CAP) throw new Error(`no serve within ${TILT_CAP} steps of the tilt (${state})`);
    before();
    g.step();
  }
}

/** Let every ball fall that hangs in play. */
function letFall({ world, session }: Game): void {
  for (const { id } of world.getBalls()) {
    if (session.getBallRole(id) === "inPlay") world.releaseBall(id, 0, 0);
  }
}

/** The bank is cleared twice in the ball that just began: the first one does not light the lock. */
function expectTwoBanksForTheLock(g: Game): void {
  const { session, multiball } = g;
  const next = session.activeBallId;
  g.park(next);
  const lock = () => [multiball.isLockLit(), multiball.getLockProgress()];
  expect([...lock(), multiball.isFirstLock()]).toEqual([false, 0, false]);
  clearBank(g, next);
  expect(lock()).toEqual([false, 1]);
  clearBank(g, next);
  expect(lock()).toEqual([true, 0]);
  g.lockLit(next);
}

/** Start the next mission with ball `id` and complete it: its number, and what it paid. */
function completeNext(g: Game, id: BallId): [number, number] {
  const { session, targets, missions } = g;
  expect(catchOf(g, id).use).toBe("mission");
  const number = missions.getMission();
  const mission = MISSIONS[number];
  if (!mission) throw new Error("no mission runs");
  g.until(() => !targets.isHolding(), 180, "eject");
  g.steps(CLEAR_OF_CUP);
  g.park(id);
  const score = session.getScore();
  // What the parts report, without their points.
  for (let i = 0; i < mission.goal; i++) session.onSwitch(mission.counts, 720);
  expect([missions.getMission(), missions.getLastCompleted()]).toEqual([NO_MISSION, number]);
  return [number, session.getScore() - score];
}

/**
 * With one ball `id` in play, no mission done and the first lock ahead: complete all four at the
 * raised values. The targets of the third light the lock, so its Double Dawn and a jackpot come
 * before the fourth. First Light is lit by the last one alone (12 D-05). Returns the ball that is
 * left.
 */
function earnAgain(g: Game, id: BallId): BallId {
  const { missions, multiball, targets } = g;
  const { firstLight } = multiball;
  for (const next of [
    [0, 100_000],
    [1, 150_000],
    [2, 200_000],
  ]) {
    expect(completeNext(g, id)).toEqual(next);
    expect(firstLight.isLit()).toBe(false);
  }
  const second = g.lockLit(id);
  g.steps(20);
  g.park(second, ASIDE);
  g.until(() => !targets.isHolding(), WARNING + 2, "eject");
  g.park(id);
  const count = multiball.getJackpotCount();
  expect(catchOf(g, second)).toMatchObject({ use: "jackpot", rank: 5 });
  expect([multiball.getJackpotCount() - count, missions.getDoneCount()]).toEqual([1, 3]);
  expect(firstLight.isLit(), "three missions and a jackpot").toBe(false);
  sitOut(g, second);
  g.drainAt(1440, second);
  expect(multiball.getPhase()).toBe("none");
  expect(completeNext(g, id)).toEqual([3, 250_000]);
  expect([firstLight.isLit(), multiball.getSaucerUse()]).toEqual([true, "firstLight"]);
  return id;
}

describe("a tilt sends every ball off and costs the lock (MBALL-04, 11 D-27, D-28)", () => {
  /** Steps from the tilt to the next serve, by row. */
  const took = new Map<string, number>();
  afterAll(() => {
    const longest = Math.max(...took.values());
    console.info(
      [
        `[multiball-table] from a tilt to the next serve, longest ${longest} of ${TILT_CAP} steps:`,
        ...[...took].map(([name, n]) => `  ${n} ${name}`),
      ].join("\n"),
    );
  });

  /** The first lock of the game, and the first ball lies in the cup. */
  const firstLock = (): Game => {
    const g = makeGame();
    g.lock(g.first);
    return g;
  };
  /** The second lock of the game, lit by two banks. The ball in the cup is `g.first` again. */
  const laterLock = (): Game => {
    const g = doubleDawn();
    g.drainAt(1440, g.first);
    g.hitTargets(g.second, 722);
    g.until(() => g.targets.isTargetUp(720), 600, "the bank is up again");
    clearBank(g, g.second);
    if (!g.multiball.isLockLit()) clearBank(g, g.second);
    g.lockLit(g.second);
    return { ...g, first: g.second };
  };

  interface Second {
    readonly name: string;
    /** Bring the second ball there, up to the step of the tilt. */
    readonly tilt: (g: Game) => void;
    /** Whether it is given up on that step. */
    readonly givenUp: boolean;
  }
  /** A plunge that lets go on step `charge` from now. */
  const plunging =
    (charge: number) =>
    (step: number): Keys => ({
      plunger: { press: step === 1, release: step === charge },
      plungerHeld: step < charge,
    });
  const SECOND: readonly Second[] = [
    {
      name: "at rest on the plunger",
      tilt: (g) => {
        g.steps(20);
        tiltIn(g, 100);
      },
      givenUp: true,
    },
    {
      name: "on its way up the chute",
      tilt: (g) => {
        const second = g.onPlunger();
        g.steps(20);
        tiltIn(g, FULL_PLUNGE + 30, plunging(FULL_PLUNGE));
        expect(g.isClear(second)).toBe(false);
        expect(g.ball(second).vy).toBeLessThan(-1);
      },
      givenUp: false,
    },
    {
      name: "falling back in the chute",
      tilt: (g) => {
        const second = g.onPlunger();
        g.steps(20);
        tiltIn(g, WEAK_PLUNGE + 200, plunging(WEAK_PLUNGE));
        expect(g.ball(second).y).toBeLessThan(5.6);
        expect(g.ball(second).vy).toBeGreaterThan(0.5);
      },
      givenUp: false,
    },
  ];

  /** The first ball lies in the cup until the 60th step after the tilt, and leaves for nothing. */
  function expectSentOff(g: Game, warns: number, ejects: number): void {
    const { targets, first } = g;
    expect([targets.getWarnCount(), targets.getHoldLeft()], "the warning").toEqual([
      warns + 1,
      WARNING,
    ]);
    for (let i = 1; i < WARNING; i++) {
      g.step();
      expect(targets.getHeldBallId(), `step ${i} after the tilt`).toBe(first);
    }
    g.step();
    expect([targets.getEjectCount(), targets.isHolding()]).toEqual([ejects + 1, false]);
    expect([g.ball(first).vx, g.ball(first).vy]).toEqual([-EJECT_SPEED, 0]);
  }

  describe.each<[string, () => Game]>([
    ["the first lock of the game", firstLock],
    ["a later one", laterLock],
  ])("%s", (which, start) => {
    it.each(SECOND)("the second ball $name", ({ name, tilt: tiltWith, givenUp }) => {
      const g = start();
      const { session, targets } = g;
      const [warns, ejects] = [targets.getWarnCount(), targets.getEjectCount()];
      const score = session.getScore();
      tiltWith(g);
      expect(session.getGiveUpCount()).toBe(givenUp ? 1 : 0);
      expect(session.getBallCount()).toBe(givenUp ? 1 : 2);
      expect([session.getOwedBalls(), session.getScore()]).toEqual([0, score]);
      expect(g.multiball.getPhase()).toBe("none");
      expectSentOff(g, warns, ejects);
      const n = WARNING + toNextServe(g);
      expect(n).toBeLessThanOrEqual(TILT_CAP);
      took.set(`${which}, the second ball ${name}`, n);
      expect([session.getScore(), session.getBall()]).toEqual([score, 2]);
      expectTwoBanksForTheLock(g);
    });
  });

  it.each(["nudgeRight", "nudgeUp"] as const)(
    "tilted by %s, the second ball at rest on the plunger is given up on that step as well",
    (nudge) => {
      const g = firstLock();
      g.steps(20);
      tiltIn(g, 100, undefined, nudge);
      expect([g.session.getGiveUpCount(), g.session.getBallCount()]).toEqual([1, 1]);
      took.set(`the first lock of the game, tilted by ${nudge}`, toNextServe(g));
    },
  );

  it("the second ball still owed, because the chute was not free", () => {
    const g = makeGame();
    const { session, targets, first } = g;
    // The game never has a ball there at a lock, so the test puts one in.
    const stray = (session as unknown as { feedBall(): BallId }).feedBall();
    g.hitTargets(first, 720, 721);
    g.catchBall(first);
    g.steps(20);
    expect([session.getBallCount(), session.getOwedBalls()]).toEqual([2, 1]);
    const [warns, ejects] = [targets.getWarnCount(), targets.getEjectCount()];
    tiltIn(g, 100);
    expect([session.getBallCount(), session.getOwedBalls()]).toEqual([1, 0]);
    expect([session.getGiveUpCount(), session.getBallRole(stray)]).toEqual([1, null]);
    expectSentOff(g, warns, ejects);
    took.set("the second ball still owed", WARNING + toNextServe(g));
    expectTwoBanksForTheLock(g);
  });

  it("the locked ball gets stuck right above the drain: the longest way", () => {
    const g = firstLock();
    const { session, targets, first } = g;
    g.steps(20);
    const [warns, ejects] = [targets.getWarnCount(), targets.getEjectCount()];
    tiltIn(g, 100);
    expectSentOff(g, warns, ejects);
    let stuck: Vec2 | null = null;
    let still = 0;
    const n = toNextServe(g, () => {
      const b = g.world.getBalls().find(({ id }) => id === first);
      if (!b) return;
      if (!stuck && b.y > 5.8) stuck = { x: b.x, y: b.y };
      // No kick of the search moves it.
      if (!stuck) return;
      still++;
      g.world.holdBall(first, stuck.x, stuck.y);
    });
    expect(still).toBeGreaterThanOrEqual(SEARCH_GIVES_UP);
    expect(still).toBeLessThan(SEARCH_GIVES_UP + 5);
    expect([session.getGiveUpCount(), session.getBallSearchCount()]).toEqual([2, 2]);
    took.set("the locked ball stuck right above the drain", WARNING + n);
    expect(WARNING + n).toBeLessThanOrEqual(TILT_CAP);
    expect(WARNING + n).toBeGreaterThan(WARNING + SEARCH_GIVES_UP + FORFEIT_TALLY);
  });

  it("on the last ball the game is over in time, and the next one starts with the first lock", () => {
    const g = makeGame();
    const { session, multiball } = g;
    for (const ball of [2, 3]) {
      g.drain(session.activeBallId);
      g.until(() => session.getBall() === ball, TILT_CAP, `ball ${ball}`);
    }
    const third = session.activeBallId;
    g.park(third);
    g.lock(third);
    tiltIn(g, 100);
    took.set("the first lock on the last ball, to game over", toNextServe(g));
    expect(session.getState()).toBe("game-over");
    g.step({ game: { start: true } });
    expect([multiball.isFirstLock(), multiball.getLockProgress()]).toEqual([true, 0]);
    g.park(session.activeBallId);
    g.lock(session.activeBallId);
  });

  describe("First Light is lost with its balls (FINAL-01, 12 D-18)", () => {
    /** Caught at the top rank: the first ball lies in the cup, and the second one waits. */
    const caught = (): Game => {
      const g = atTheTop();
      g.catchForFirstLight(g.first);
      return g;
    };
    /** On the step of the tilt: nothing of it is left, and the missions start afresh. */
    function expectLost({ missions, multiball }: Game): void {
      const { firstLight } = multiball;
      expect([firstLight.isOn(), firstLight.isRunning(), firstLight.isLit()]).toEqual([
        false,
        false,
        false,
      ]);
      expect([firstLight.getStartAge(), firstLight.getEndAge()]).toEqual([-1, -1]);
      expect([firstLight.getEndCount(), firstLight.didRaise()]).toEqual([0, false]);
      expect([multiball.getPhase(), multiball.getStartAge()]).toEqual(["none", -1]);
      expect([multiball.isDrainSaved(), multiball.getSaveLampPhase()]).toEqual([false, "off"]);
      expect([missions.getDoneCount(), missions.getRank()]).toEqual([0, 5]);
    }
    /** To the next ball in time, on which the first mission pays the raised value. */
    function expectNextBall(g: Game, name: string, passed = 0): void {
      const { session, multiball } = g;
      const n = passed + toNextServe(g);
      took.set(`First Light, ${name}`, n);
      expect(n).toBeLessThanOrEqual(TILT_CAP);
      expect(session.getBall()).toBe(2);
      const next = session.activeBallId;
      g.park(next);
      expect(completeNext(g, next)).toEqual([0, 100_000]);
      expect([multiball.firstLight.isLit(), multiball.isFirstLock()]).toEqual([false, true]);
    }

    it.each(SECOND)("caught, the second ball $name", ({ name, tilt: tiltWith, givenUp }) => {
      const g = caught();
      const { session, targets } = g;
      const [warns, ejects] = [targets.getWarnCount(), targets.getEjectCount()];
      tiltWith(g);
      expectLost(g);
      expect(session.getGiveUpCount()).toBe(givenUp ? 1 : 0);
      expectSentOff(g, warns, ejects);
      expectNextBall(g, `the second ball ${name}`, WARNING);
    });

    it("caught, the second ball still owed", () => {
      const g = atTheTop();
      const { session, targets, first } = g;
      // As with the lock, the test puts a ball in the chute that the game never has there.
      (session as unknown as { feedBall(): BallId }).feedBall();
      g.catchBall(first);
      g.steps(20);
      expect([session.getBallCount(), session.getOwedBalls()]).toEqual([2, 1]);
      const [warns, ejects] = [targets.getWarnCount(), targets.getEjectCount()];
      tiltIn(g, 100);
      expectLost(g);
      expect([session.getBallCount(), session.getOwedBalls()]).toEqual([1, 0]);
      expectSentOff(g, warns, ejects);
      expectNextBall(g, "the second ball still owed", WARNING);
    });

    /**
     * The second ball is out of the chute on step `at` of a nudged table, which starts First Light.
     * Once the first one has left the cup it hangs still.
     */
    const startingOn =
      (g: Game, at: number) =>
      (step: number): Keys => {
        const { world, targets, first } = g;
        if (step === at) world.holdBall(g.onPlunger(), ASIDE.x, ASIDE.y);
        if (step > at && !targets.isHolding()) world.holdBall(first, FAR_ABOVE.x, FAR_ABOVE.y);
        return {};
      };
    it.each<[string, () => Game, (g: Game) => void]>([
      [
        "30 steps after the start, the first ball still held",
        caught,
        (g) => {
          g.steps(20);
          tiltIn(g, 121, startingOn(g, 91));
          expectInCup(g, g.first);
        },
      ],
      [
        "100 steps after the start, both in play",
        caught,
        (g) => {
          g.steps(20);
          tiltIn(g, 101, startingOn(g, 1));
          expect(g.targets.isHolding()).toBe(false);
        },
      ],
      [
        "with a jackpot paid and its ball held",
        firstLight,
        (g) => {
          g.catchBall(g.world.getBalls().find(({ id }) => id !== g.first)?.id ?? -1);
          tiltIn(g, NUDGING + 1);
          expect(g.targets.isHolding()).toBe(true);
          expect(g.multiball.firstLight.getTotal(), "for the readers").toBe(75_000);
        },
      ],
      [
        "with one ball that waits for the chute",
        firstLight,
        (g) => {
          g.drain(...g.world.getBalls().map(({ id }) => id));
          tiltIn(g, NUDGING + 1, () => {
            expect(g.session.getOwedBalls()).toBe(1);
            return {};
          });
        },
      ],
      [
        "in the grace",
        firstLight,
        (g) => {
          const { firstLight: finale } = g.multiball;
          g.until(() => finale.getStartAge() === 5400, 5400, "the grace");
          tiltIn(g, 100, () => {
            expect(finale.isInGrace()).toBe(true);
            return {};
          });
        },
      ],
      [
        "on the step on which the time would be out",
        firstLight,
        (g) => {
          g.until(() => g.multiball.firstLight.getStartAge() === 5540, 5540, "step 5,540");
          tiltIn(g, 100);
        },
      ],
    ])("%s", (name, start, tiltWith) => {
      const g = start();
      const { firstLight: finale } = g.multiball;
      tiltWith(g);
      expect(finale.getStartCount()).toBe(1);
      expectLost(g);
      letFall(g);
      expectNextBall(g, name);
    });

    it("after it all four missions light the next one, at 100,000 to 250,000 (12 D-05)", () => {
      const g = firstLight();
      const { session, multiball } = g;
      tiltIn(g, 100);
      expectLost(g);
      letFall(g);
      took.set("First Light, both in play", toNextServe(g));
      const next = session.activeBallId;
      g.park(next);
      earnAgain(g, next);
      const { first } = firstLight({ ...g, first: next });
      expect(multiball.firstLight.getCatchCount()).toBe(2);
      g.hitTargets(first, 722);
      expect(multiball.firstLight.getTotal()).toBe(75_000);
      // The tilt has raised the values already.
      toItsEnd(g);
      expect(multiball.firstLight.didRaise()).toBe(false);
    });

    it("one that is only lit stays lit, and the missions keep their values (12 D-01)", () => {
      const g = atTheTop();
      const { session, missions, multiball, first } = g;
      tiltIn(g, 100);
      expect(multiball.firstLight.isLit()).toBe(true);
      g.world.releaseBall(first, 0, 0);
      took.set("one ball in play, First Light lit", toNextServe(g));
      g.park(session.activeBallId);
      expect(multiball.getSaucerUse()).toBe("firstLight");
      const { first: kept } = firstLight({ ...g, first: session.activeBallId });
      expect(g.ball(kept).id).toBe(kept);
      expect(missions.getRank()).toBe(5);
    });
  });

  describe("what a tilt does not cost", () => {
    /** Tilt with the one ball in play, and go on with the next one. */
    function nextBall(g: Game, id: BallId, what: string): BallId {
      tiltIn(g, 100);
      g.world.releaseBall(id, 0, 0);
      took.set(`one ball in play, ${what}`, toNextServe(g));
      expect(g.session.getBall()).toBe(2);
      g.park(g.session.activeBallId);
      return g.session.activeBallId;
    }

    it("a lit lock that was not used: the next catch locks", () => {
      const g = makeGame();
      g.hitTargets(g.first, 720, 721);
      const next = nextBall(g, g.first, "a lit lock");
      expect([g.multiball.isLockLit(), g.multiball.isFirstLock()]).toEqual([true, true]);
      g.lockLit(next);
    });

    it("the first of two targets", () => {
      const g = makeGame();
      g.hitTargets(g.first, 720);
      const next = nextBall(g, g.first, "one of two targets");
      expect(g.multiball.getLockProgress()).toBe(1);
      g.hitTargets(next, 721);
      expect(g.multiball.isLockLit()).toBe(true);
    });

    it("the first of two banks", () => {
      const g = doubleDawn();
      const { multiball, first, second } = g;
      g.hitTargets(first, 722);
      g.drainAt(1440, first);
      g.until(() => g.targets.isTargetUp(720), 600, "the bank is up again");
      clearBank(g, second);
      expect([multiball.isLockLit(), multiball.getLockProgress()]).toEqual([false, 1]);
      const next = nextBall(g, second, "one of two banks");
      expect([multiball.isLockLit(), multiball.getLockProgress()]).toEqual([false, 1]);
      clearBank(g, next);
      expect(multiball.isLockLit()).toBe(true);
    });
  });

  it.each<[string, (g: ReturnType<typeof doubleDawn>) => void]>([
    [
      "two balls in play",
      (g) => {
        tiltIn(g, 100);
        for (const id of [g.first, g.second]) g.world.releaseBall(id, 0, 0);
      },
    ],
    [
      "one ball held for a jackpot",
      (g) => {
        g.catchBall(g.second);
        tiltIn(g, NUDGING + 1);
        expect([g.targets.getHeldBallId(), g.multiball.getJackpotCount()]).toEqual([g.second, 1]);
        g.world.releaseBall(g.first, 0, 0);
      },
    ],
    [
      "one ball that waits for the chute",
      (g) => {
        g.drain(g.first, g.second);
        tiltIn(g, NUDGING + 1, () => {
          expect([g.session.getBallCount(), g.session.getOwedBalls()]).toEqual([1, 1]);
          return {};
        });
      },
    ],
    [
      "one ball in the last chance",
      (g) => {
        g.drainAt(1440, g.first);
        expect(g.multiball.isLastChance()).toBe(true);
        tiltIn(g, 100);
        g.world.releaseBall(g.second, 0, 0);
      },
    ],
  ])("a tilt with %s", (name, tiltWith) => {
    const g = doubleDawn();
    const { session, multiball } = g;
    tiltWith(g);
    const paid = multiball.getJackpotCount();
    expect(jackpot(g)).toMatchObject({ lit: false, lastChance: 0, next: 40_000 });
    const n = toNextServe(g);
    took.set(name, n);
    expect(session.getBall()).toBe(2);
    expect([multiball.getJackpotCount(), multiball.getPhase()]).toEqual([paid, "none"]);
    expectTwoBanksForTheLock(g);
  });
});

describe("the end of First Light, and what comes after it (FINAL-01, 12 D-05, D-14 to D-19)", () => {
  it("the missions start afresh on that step, and the next one pays 100,000", () => {
    const g = makeGame({ finaleRules: true });
    const { session, missions, multiball, ranks, first } = g;
    // One mission is done before it, so that something can start afresh.
    expect(completeNext(g, first)).toEqual([0, 50_000]);
    promoteToTop(ranks);
    const { second } = firstLight(g);
    const { firstLight: finale } = multiball;
    g.shootOrbit(first, "left");
    g.shootOrbit(first, "right");
    expect(catchOf(g, second).use).toBe("jackpot");
    sitOut(g, second);
    expect(missions.getDoneCount()).toBe(1);
    toItsEnd(g);
    expect([finale.getTotal(), finale.getJackpots(), finale.didRaise()]).toEqual([
      225_000,
      3,
      true,
    ]);
    expect([missions.getDoneCount(), missions.getRank(), finale.isLit()]).toEqual([0, 5, false]);

    // Two balls play on, and no mission starts. Then the last chance, and then one does.
    g.shootOrbit(first);
    g.drain(first);
    expect([multiball.isLastChance(), multiball.getSaucerUse()]).toEqual([true, "jackpot"]);
    g.until(() => !multiball.isLastChance(), 360, "end of the last chance");
    g.step();
    expect(session.getBallCount()).toBe(1);
    expect(completeNext(g, second)).toEqual([0, 100_000]);
    expect(missions.getRank()).toBe(5);
  });

  it("one in which nothing was hit ends the same way, with a total of 0 (empty)", () => {
    const g = firstLight();
    const { missions, multiball } = g;
    toItsEnd(g);
    const { firstLight: finale } = multiball;
    expect([finale.getTotal(), finale.getJackpots(), finale.didRaise()]).toEqual([0, 0, true]);
    expect([multiball.getPhase(), multiball.getStartAge()]).toEqual(["running", 1440]);
    expect([missions.getDoneCount(), missions.getRank()]).toEqual([0, 5]);
  });

  it("its age goes on over lost balls, the tally and the next ball, and ends with a tilt", () => {
    const g = firstLight();
    const { session, multiball, first, second } = g;
    const { firstLight: finale } = multiball;
    toItsEnd(g);
    let age = 0;
    const goesOn = (): void => expect(finale.getEndAge()).toBe(++age);
    g.drain(first);
    goesOn();
    g.drain(second);
    goesOn();
    expect(session.getState()).toBe("bonus");
    while (session.getState() === "bonus") {
      g.step();
      goesOn();
    }
    expect([session.getState(), session.getBall()]).toEqual(["playing", 2]);
    g.park(session.activeBallId);
    goesOn();
    tiltIn(g, 100);
    expect(finale.getEndAge()).toBe(-1);
    expect([finale.getEndCount(), finale.isLit()]).toEqual([1, false]);
  });

  it("a second one in the same game is as long, starts at 0, and raises nothing (12 D-17)", () => {
    const g = firstLight();
    const { missions, multiball, first, second } = g;
    const { firstLight: finale } = multiball;
    g.shootOrbit(first);
    toItsEnd(g);
    expect(finale.didRaise()).toBe(true);
    g.drain(second);
    earnAgain(g, first);

    const again = firstLight(g);
    expect([finale.getJackpots(), finale.getTotal(), finale.getEndAge()]).toEqual([0, 0, -1]);
    expect(finale.getStepsLeft()).toBe(5400 - FIRST_LIGHT_STARTED);
    expect([finale.getStartCount(), finale.getJackpotCount()]).toEqual([2, 1]);
    toItsEnd(g);
    expect([finale.didRaise(), missions.getDoneCount(), finale.isLit()]).toEqual([false, 0, false]);
    g.drain(again.second);
    expect(completeNext(g, first)).toEqual([0, 100_000]);
  });

  describe("a new game is clean (12 D-19)", () => {
    /** The last ball of a game at the top rank, still and in play. */
    function lastBall(): Game {
      const g = atTheTop();
      const { session } = g;
      for (const ball of [2, 3]) {
        g.drain(session.activeBallId);
        g.until(() => session.getBall() === ball, TILT_CAP, `ball ${ball}`);
      }
      g.park(session.activeBallId);
      return { ...g, first: session.activeBallId };
    }
    /** Tilt, let the balls fall that hang in play, and go on to game over. */
    function tiltToTheEnd(g: Game): void {
      tiltIn(g, 100);
      letFall(g);
      toNextServe(g);
    }
    it.each<[string, (g: Game) => void, boolean]>([
      ["lit and never caught", (g) => g.drain(g.first), true],
      [
        "caught",
        (g) => {
          g.catchForFirstLight(g.first);
          g.steps(20);
          tiltToTheEnd(g);
        },
        false,
      ],
      ["running", (g) => tiltToTheEnd(firstLight(g)), false],
      [
        "in its grace",
        (g) => {
          const running = firstLight(g);
          g.until(() => g.multiball.firstLight.isInGrace(), 5400, "the grace");
          tiltToTheEnd(running);
        },
        false,
      ],
      [
        "over, with two balls",
        (g) => {
          const { first, second } = firstLight(g);
          g.shootOrbit(first);
          toItsEnd(g);
          g.steps(50);
          g.drain(first, second);
        },
        false,
      ],
    ])("after one that was %s", (_, play, litAfter) => {
      const g = lastBall();
      const { session, multiball } = g;
      const { firstLight: finale } = multiball;
      play(g);
      g.until(() => session.getState() === "game-over", TILT_CAP, "game over");
      expect([finale.getStartAge(), finale.getEndAge(), finale.isOn()]).toEqual([-1, -1, false]);
      expect(finale.isLit(), "the rank stays until the next start").toBe(litAfter);

      g.step({ game: { start: true } });
      expect([finale.isLit(), finale.isOn(), finale.didRaise()]).toEqual([false, false, false]);
      expect([finale.getStartAge(), finale.getEndAge()]).toEqual([-1, -1]);
      expect([finale.getJackpots(), finale.getTotal(), finale.getStepsLeft()]).toEqual([0, 0, 0]);
      expectFreshGame(g, "a new game");
    });
  });
});

/**
 * What comes first when two things fall on one step. Nudge and tilt, then the clock of First Light
 * and its end, then the contacts, the targets, the orbits, the saucer, and last the drains.
 */
describe("First Light: the order of events in one step (FINAL-01, ordering)", () => {
  /** Go on until the clock has counted `clock` steps. Both balls hang still in play. */
  function toClock(g: Game, clock: number): void {
    const { firstLight: finale } = g.multiball;
    g.until(() => finale.getStartAge() === clock, clock, `step ${clock}`);
  }
  /** A game at the top rank in which one mission is done, so that something can start afresh. */
  function withOneDone(): Game {
    const g = makeGame({ finaleRules: true });
    expect(completeNext(g, g.first)).toEqual([0, 50_000]);
    promoteToTop(g.ranks);
    return g;
  }
  /** Each main shot, the steps that it takes up to the one on which it counts, and its points. */
  const SHOTS: readonly [string, number, number, (g: ReturnType<typeof firstLight>) => void][] = [
    ["a target", 1, TARGET_POINTS, (g) => g.hitTargets(g.first, 720)],
    ["an orbit", 3, ORBIT_POINTS, (g) => g.shootOrbit(g.first)],
    ["a catch", 3, CATCH_POINTS, (g) => g.catchBall(g.second)],
  ];

  it("(1) the mission that brings Dawnwarden is completed on the step of a catch: it starts First Light", () => {
    const g = makeGame({ finaleRules: true });
    const { world, session, targets, missions, multiball, ranks, first } = g;
    for (let i = 0; i < 3; i++) ranks.promote();
    expect(catchOf(g, first)).toMatchObject({ use: "mission", rank: 4 });
    g.until(() => !targets.isHolding(), 180, "eject");
    g.steps(CLEAR_OF_CUP);
    g.park(first);
    // Ten hits on the bumpers complete it.
    for (let i = 0; i < 9; i++) {
      world.hits.push(madeUpHit("bumper", 200));
      g.steps(40);
    }
    g.park(first);
    g.park(first, ABOVE);
    expect([missions.getProgress(), missions.getRank()]).toEqual([9, 4]);
    expect([multiball.firstLight.isLit(), multiball.getSaucerUse()]).toEqual([false, "plain"]);
    const score = session.getScore();
    world.releaseBall(first, 0, 2);
    world.hits.push(madeUpHit("bumper", 200));
    g.step();
    expect([missions.getCompletionCount(), missions.getRank()]).toEqual([1, 5]);
    expect(targets.getHeldBallId()).toBe(first);
    expect([multiball.getCatchUse(), multiball.getPhase()]).toEqual(["firstLight", "locked"]);
    expect(session.getScore() - score).toBe(1000 + 50_000 + CATCH_POINTS);
    expect([missions.getMission(), missions.getStartCount()]).toEqual([NO_MISSION, 1]);
    withBothInPlay(g, g.onPlunger());
    expect(multiball.firstLight.isRunning()).toBe(true);
  });

  it("(2) a jackpot brings Dawnwarden: lit from that step, but it waits for Double Dawn and its last chance", () => {
    const g = doubleDawn(makeGame({ finaleRules: true }));
    const { multiball, ranks, first, second } = g;
    for (let i = 0; i < 3; i++) ranks.promote();
    const now = () => [
      multiball.firstLight.isLit(),
      multiball.getSaucerUse(),
      multiball.isLastChance(),
    ];
    expect(now()).toEqual([false, "jackpot", false]);
    // The catch itself was used for the jackpot.
    expect(catchOf(g, second)).toMatchObject({ paid: 42_500, use: "jackpot", rank: 5 });
    expect(multiball.firstLight.getCatchCount()).toBe(0);
    expect(now()).toEqual([true, "plain", false]);
    sitOut(g, second);
    g.shootOrbit(first);
    expect(now()).toEqual([true, "jackpot", false]);
    g.drainAt(1440, second);
    expect(now()).toEqual([true, "jackpot", true]);
    g.until(() => !multiball.isLastChance(), 360, "end of the last chance");
    expect(now()).toEqual([true, "firstLight", false]);
    firstLight(g);
    expect(multiball.firstLight.getStartCount()).toBe(1);
  });

  it.each([
    ["on the last step of that chance collects the jackpot, and First Light waits", 3, 62_500],
    ["on the step after it starts First Light", 2, 2500],
  ])("(2) a catch %s", (_, left, points) => {
    const g = doubleDawn(makeGame({ finaleRules: true }));
    const { multiball, ranks, first, second } = g;
    for (let i = 0; i < 3; i++) ranks.promote();
    expect(catchOf(g, second).rank).toBe(5);
    sitOut(g, second);
    g.shootOrbit(first);
    g.drainAt(1440, second);
    // A catch takes three steps.
    g.until(() => multiball.getLastChanceLeft() === left, 360, `${left} steps left`);
    const starts = points === 2500;
    expect(catchOf(g, first)).toMatchObject({
      paid: points,
      use: starts ? "firstLight" : "jackpot",
    });
    expect([multiball.isLastChance(), multiball.firstLight.isLit()]).toEqual([false, !starts]);
    expect(multiball.firstLight.getCatchCount()).toBe(starts ? 1 : 0);
  });

  it.each(SHOTS)("(3) %s on the last step pays 75,000 too", (_, takes, points, shoot) => {
    const g = firstLight();
    const { session, multiball } = g;
    toClock(g, FIRST_LIGHT_LENGTH - 1 - takes);
    const score = session.getScore();
    shoot(g);
    expect(multiball.firstLight.getStartAge()).toBe(FIRST_LIGHT_LENGTH - 1);
    expect(session.getScore() - score).toBe(points + 75_000);
    g.step();
    expect([multiball.firstLight.getEndAge(), multiball.firstLight.getTotal()]).toEqual([
      0, 75_000,
    ]);
  });

  it.each(SHOTS)(
    "(4) %s on the step of the end pays its usual points alone, and belongs to the Double Dawn after it",
    (name, takes, points, shoot) => {
      const g = firstLight();
      const { session, multiball } = g;
      toClock(g, FIRST_LIGHT_LENGTH - takes);
      const score = session.getScore();
      shoot(g);
      expect([multiball.firstLight.getEndAge(), multiball.firstLight.getTotal()]).toEqual([0, 0]);
      expect(session.getScore() - score).toBe(points);
      // An orbit lights its jackpot, a target counts for no lock, and a catch starts nothing.
      const orbit = name === "an orbit";
      expect(jackpot(g)).toMatchObject({ lit: orbit, next: 40_000, paid: 0 });
      expect(multiball.getRelitCount()).toBe(orbit ? 1 : 0);
      expect([multiball.getLockProgress(), multiball.getLockAge()]).toEqual([0, -1]);
      expect(multiball.getCatchUse()).toBe("plain");
      expect([multiball.getPhase(), session.getBallCount()]).toEqual(["running", 2]);
    },
  );

  it("(5) a tilt on the step on which the time would run out wins: no end, and the next ball in time", () => {
    const g = firstLight(withOneDone());
    const { session, missions, multiball } = g;
    const { firstLight: finale } = multiball;
    toClock(g, FIRST_LIGHT_LENGTH - 100);
    tiltIn(g, 99 + 1, () => {
      expect([finale.isOn(), finale.getEndCount(), missions.getDoneCount()]).toEqual([true, 0, 1]);
      return {};
    });
    expect([finale.isOn(), finale.getEndCount(), finale.getEndAge()]).toEqual([false, 0, -1]);
    expect([multiball.getPhase(), missions.getDoneCount()]).toEqual(["none", 0]);
    letFall(g);
    const n = toNextServe(g);
    console.info(`[multiball-table] tilted on the step of the end: the next ball after ${n} steps`);
    expect(n).toBeLessThanOrEqual(TILT_CAP);
    expect([session.getBall(), finale.isLit(), finale.getEndCount()]).toEqual([2, false, 0]);
  });

  it("(6) both drain on the last saved step: both come back, and it ends when the first one is out", () => {
    const g = firstLight();
    const { session, multiball, plunger, first, second } = g;
    const { firstLight: finale } = multiball;
    /** What is left of the clock, which shows 0 to everybody else. */
    const countdown = () => (finale as unknown as { countdown: number }).countdown;
    toClock(g, FIRST_LIGHT_LENGTH - 2);
    g.drain(first, second);
    expect([session.getSaveCount(), session.getBallCount(), session.getOwedBalls()]).toEqual([
      2, 1, 1,
    ]);
    expect(countdown()).toBe(1);
    const one = g.onPlunger();
    const waited = g.until(
      () => {
        if (g.isClear(one)) return true;
        expect([finale.isOn(), countdown()]).toEqual([true, 1]);
        return false;
      },
      REST + OUT_OF_CHUTE_CAP,
      "the first one is out",
    );
    const launches = plunger.getSelfLaunchCount();
    g.step();
    console.info(`[multiball-table] both drained on the last step: it ended ${waited + 1} later`);
    expect([finale.isOn(), finale.getEndCount(), multiball.getStartAge()]).toEqual([
      false,
      1,
      1440,
    ]);
    // The second one was fed on the step on which the chute was free, and starts by itself.
    expect([session.getOwedBalls(), session.getBallCount()]).toEqual([0, 2]);
    const other = g.onPlunger();
    g.until(() => g.isClear(other), REST + OUT_OF_CHUTE_CAP, "the second one is out");
    expect(plunger.getSelfLaunchCount()).toBe(launches + 1);
    expect([session.getState(), session.getBall(), multiball.isRunning()]).toEqual([
      "playing",
      1,
      true,
    ]);
  });

  it("(7) both drain on the step of the end: it ends, and so does the turn", () => {
    const g = firstLight();
    const { session, missions, multiball, first, second } = g;
    const { firstLight: finale } = multiball;
    toClock(g, FIRST_LIGHT_LENGTH - 1);
    g.drain(first, second);
    expect([finale.getEndCount(), finale.getEndAge(), finale.didRaise()]).toEqual([1, 0, true]);
    expect([session.getState(), session.getSaveCount()]).toEqual(["bonus", 0]);
    expect([session.getBallCount(), session.getOwedBalls()]).toEqual([0, 0]);
    // No Double Dawn is left to end.
    expect([multiball.getPhase(), multiball.getEndCount()]).toEqual(["none", 0]);
    g.until(() => session.getState() === "playing", TILT_CAP, "the next ball");
    expect([session.getBall(), missions.getRank(), finale.isLit()]).toEqual([2, 5, false]);
  });

  it("(8) a tilt on the step after the catch: the held ball leaves for nothing, the second one is given up", () => {
    const g = withOneDone();
    const { session, targets, missions, multiball, first } = g;
    almostTilt(g);
    const second = g.catchForFirstLight(first);
    const [score, ejects] = [session.getScore(), targets.getEjectCount()];
    g.step({ game: { nudgeLeft: true } });
    expect(session.getState()).toBe("tilted");
    expect([multiball.firstLight.isOn(), multiball.firstLight.isLit()]).toEqual([false, false]);
    expect([multiball.getPhase(), missions.getDoneCount()]).toEqual(["none", 0]);
    expectInCup(g, first);
    expect(targets.getHoldLeft()).toBe(WARNING);
    const n = toNextServe(g);
    console.info(`[multiball-table] tilted on the step after the catch: the next ball after ${n}`);
    expect(n).toBeLessThanOrEqual(TILT_CAP);
    expect(targets.getEjectCount()).toBe(ejects + 1);
    expect(session.getBallRole(second)).toBe(null);
    expect([session.getScore(), session.getBall()]).toEqual([score, 2]);
  });
});

/**
 * Every state of the turn against everything that can happen in it, with the balls at every place
 * they can have (MBALL-04, 11 D-29, 12 D-34).
 *
 * The five states of First Light: lit with one ball on, so that a catch starts it now; its ball
 * held and the second one not yet in play; running; in its hidden grace; and the two balls after
 * its end. One that is lit but waits for the end of a Double Dawn is that Double Dawn's state, and
 * stands in "the order of events in one step".
 */
const STATES = [
  "playing",
  "lock lit",
  "locked",
  "in the save",
  "after the save",
  "last chance",
  "first light lit",
  "held for first light",
  "first light",
  "first light, grace",
  "after first light",
  "tilted",
  "bonus",
  "game over",
] as const;
type TurnState = (typeof STATES)[number];

const EVENTS = ["catch", "drain", "both drains", "tilt", "start", "give-up"] as const;
type TurnEvent = (typeof EVENTS)[number];

/** Where a ball on the table can be. */
const SPOTS = ["held", "plunger", "chute", "play"] as const;
type Place = (typeof SPOTS)[number] | "owed";
/** No ball, one, and two: all pairs, and each place with a second ball that is owed. */
const PLACES: readonly (readonly Place[])[] = [
  [],
  ...SPOTS.map((a) => [a]),
  ["owed"],
  ...SPOTS.flatMap((a, i) => SPOTS.slice(i).map((b) => [a, b])),
  ...SPOTS.map((a) => [a, "owed" as const]),
];

interface Row {
  readonly state: TurnState;
  readonly places: readonly Place[];
  readonly event: TurnEvent;
  /** How the row is named in a report. */
  readonly name: string;
  /** Why it cannot occur, or null when it can. */
  readonly whyNot: string | null;
}

/** The states of the finale. Their games have its rules on, and one mission done before it. */
const isFinale = (state: TurnState): boolean => state.includes("first light");
/** The first ball lies in the cup for as long as the second one is not in play. */
const isKept = (state: TurnState): boolean =>
  state === "locked" || state === "held for first light";
/** First Light runs. */
const isShining = (state: TurnState): boolean =>
  state === "first light" || state === "first light, grace";
/** A multiball of either kind runs. */
const isRunning = (state: TurnState): boolean =>
  isShining(state) ||
  state === "in the save" ||
  state === "after the save" ||
  state === "after first light";

/** Why the balls cannot be at these places in this state, or null. */
function whyNotThere(state: TurnState, places: readonly Place[]): string | null {
  const has = (place: Place): boolean => places.includes(place);
  const two = places.length === 2;
  if (state === "bonus" || state === "game over") {
    return places.length > 0 ? "no ball is left in the tally and after the game" : null;
  }
  if (places.length === 0) return "a turn has a ball until its last step";
  if (state === "tilted" && has("owed")) return "a tilt empties the queue";
  if (places.every((p) => p === "held") && two) return "the cup holds one ball";
  if (has("owed") && !has("plunger") && !has("chute")) {
    return "the chute is free, so an owed ball is fed on that step";
  }
  if (isKept(state)) {
    if (!two || !has("held")) return "one ball lies in the cup and the player has a second one";
  } else if (isShining(state)) {
    if (!two) return "in First Light every ball that drains comes back";
  } else if (isRunning(state)) {
    if (!two) return "Double Dawn ends with one ball left";
  } else if (state !== "tilted" && two) return "only a ball kept in the cup brings a second one";
  if (state === "lock lit" && has("held")) return "a catch with a lit lock locks its ball";
  return null;
}

/**
 * Whether the balls are there for one step end alone, because the rules look at them on the next
 * step: a second ball that has just left the chute, before the multiball starts, and one that has just
 * come to rest on the plunger of a table that tilted with two, before it is given up.
 */
const isMoment = (state: TurnState, places: readonly Place[]): boolean =>
  (isKept(state) && places.includes("play")) ||
  (state === "tilted" && places.length === 2 && places.includes("plunger"));

/** Why the event cannot happen in it, or null. */
function whyNot(state: TurnState, places: readonly Place[], event: TurnEvent): string | null {
  const there = whyNotThere(state, places);
  if (there) return there;
  const inPlay = places.filter((p) => p === "play").length;
  switch (event) {
    case "catch":
      return inPlay > 0 ? null : "only a ball in play can fall into the cup";
    case "drain":
      return inPlay > 0 ? null : "only a ball in play can drain";
    case "both drains":
      return inPlay > 1 ? null : "only two balls in play can both drain";
    case "give-up":
      if (state !== "tilted") return "the search gives a ball up on a tilted table alone";
      return inPlay > 0 || places.includes("chute") || isMoment(state, places)
        ? null
        : "the search leaves out the cup and the plunger";
    // Keys can be pressed at any time.
    case "tilt":
    case "start":
      return null;
  }
}

const ALL_ROWS: readonly Row[] = STATES.flatMap((state) =>
  PLACES.flatMap((places) =>
    EVENTS.map((event) => ({
      state,
      places,
      event,
      name: `${state} | ${places.join(" + ") || "no ball"} | ${event}`,
      whyNot: whyNot(state, places, event),
    })),
  ),
);
const ROWS = ALL_ROWS.filter((row) => row.whyNot === null);

/** What a row looks at right after the step of its event. */
interface Outcome {
  readonly state: string;
  readonly phase: string;
  /** Balls on the table, and those still to come. */
  readonly balls: number;
  readonly owed: number;
  /** Points of that step. */
  readonly points: number;
  /** Whether the cup began to warn on that step. */
  readonly warned: boolean;
  /** Where First Light stands. */
  readonly light: Light;
  /** Missions that are done. One was before a First Light, and none when they start afresh. */
  readonly done: number;
}

type Light = "none" | "lit" | "held" | "running" | "grace";
/** First Light as its readers see it. */
function lightOf({ multiball: { firstLight } }: Game): Light {
  if (firstLight.isInGrace()) return "grace";
  if (firstLight.isRunning()) return "running";
  if (firstLight.isOn()) return "held";
  return firstLight.isLit() ? "lit" : "none";
}
const LIGHTS: Partial<Record<TurnState, Light>> = {
  "first light lit": "lit",
  "held for first light": "held",
  "first light": "running",
  "first light, grace": "grace",
};

/** What the rules say about it, written down from 11-CONTEXT.md and 12-CONTEXT.md. */
function expected({ state, places, event }: Row): Outcome {
  const count = (...of: Place[]): number => places.filter((p) => of.includes(p)).length;
  const chuteBusy = count("plunger", "chute") > 0;
  const comesBack = state === "in the save" || isShining(state);
  const balls = places.length - count("owed");
  const session = { tilted: "tilted", bonus: "bonus", "game over": "game-over" } as const;
  const before: Outcome = {
    state: state in session ? session[state as keyof typeof session] : "playing",
    phase: isKept(state) ? "locked" : isRunning(state) ? "running" : "none",
    balls,
    owed: count("owed"),
    points: 0,
    warned: false,
    light: LIGHTS[state] ?? "none",
    // The end of First Light has started the missions afresh.
    done: isFinale(state) && state !== "after first light" ? 1 : 0,
  };
  /** The turn as it goes on with `left` balls, and without a multiball. */
  const goesOn = (left: number, as = before.state): Outcome => ({
    ...before,
    state: left > 0 ? as : "bonus",
    phase: "none",
    balls: left,
    owed: 0,
  });
  if (isMoment(state, places) && state === "tilted") {
    const rest = balls - count("plunger");
    return goesOn(event === "drain" ? rest - 1 : rest);
  }
  if (isMoment(state, places) && event !== "tilt") {
    // The multiball starts, so a lost ball comes back and the full cup warns.
    const light = state === "locked" ? "none" : "running";
    return { ...before, phase: "running", warned: true, light };
  }
  switch (event) {
    case "start":
      return state === "game over" ? { ...before, state: "playing", balls: 1 } : before;
    case "tilt": {
      if (before.state !== "playing") return before;
      // It costs a First Light from the catch on, and starts the missions afresh (12 D-18). One
      // that is only lit stays lit (12 D-01).
      const keeps = before.light === "lit";
      // Of two balls, one at rest on the plunger is given up at once.
      return {
        ...goesOn(places.length === 1 ? 1 : count("held", "chute", "play"), "tilted"),
        warned: isKept(state),
        light: keeps ? "lit" : "none",
        done: keeps ? 1 : 0,
      };
    }
    case "catch":
      if (count("held") > 0 || state === "tilted") return before; // the cup is full, or it pays nothing
      if (state === "playing") return { ...before, points: 2500 };
      if (state === "lock lit") return { ...before, points: 2500, phase: "locked", balls: 2 };
      if (state === "first light lit") {
        return { ...before, points: 2500, phase: "locked", balls: 2, light: "held" };
      }
      if (isShining(state)) return { ...before, points: 77_500 };
      // The jackpot is dark until an orbit lights it (12 D-15).
      if (state === "after first light") return { ...before, points: 2500 };
      return { ...before, points: 42_500 };
    case "drain":
      if (!comesBack) return goesOn(balls - 1);
      return { ...before, balls: chuteBusy ? 1 : 2, owed: chuteBusy ? 1 : 0 };
    case "both drains":
      return comesBack ? { ...before, balls: 1, owed: 1 } : goesOn(0);
    case "give-up":
      return goesOn(balls - 1);
  }
}

/** Two places in play where nothing is near, and two in the chute. */
const PLAY_SPOTS: readonly Vec2[] = [ASIDE, { x: 0.6, y: 3.2 }];
const CHUTE_SPOTS: readonly Vec2[] = [IN_CHUTE, { x: IN_CHUTE.x, y: 4.2 }];
/** The upper one of two balls on the plunger lies on the other one. */
const PLUNGER_SPOTS: readonly Vec2[] = [
  PLUNGER_REST,
  { x: PLUNGER_REST.x, y: PLUNGER_REST.y - 0.2 },
];
/** Right above a ball in the cup, a step of a falling ball away from it. */
const ABOVE_HELD: Vec2 = { x: CUP.x, y: CUP.y - 0.21 };
/** Longest way from an event to the next serve or game over without a tilt, nobody at the bats. */
const PLAY_CAP = 10_000;

type Wire = (g: Game) => void;

/** The first three nudges of a tilt. A fourth one within a second and a half tilts. */
function almostTilt(g: Game): void {
  for (let i = 0; i <= NUDGING; i++) {
    g.step({ game: { nudgeLeft: i % NUDGE_EVERY === 0 && i < NUDGING } });
  }
  expect(g.session.getState()).toBe("playing");
}

/**
 * Bring a game to `row.state` on ball `ball`, with the balls at `row.places`. Ends one step before
 * the event.
 */
function arrange(row: Row, ball: number, wire: Wire) {
  const { state, places, event } = row;
  const start = makeGame({ finaleRules: isFinale(state) });
  const { session, ranks } = start;
  while (session.getBall() < ball) {
    const next = session.getBall() + 1;
    start.drain(session.activeBallId);
    start.until(() => session.getBall() === next, TILT_CAP, `ball ${next}`);
  }
  let g: Game = { ...start, first: session.activeBallId };
  wire(g);
  g.park(g.first);
  // So that something can start afresh, and rank 2.
  if (isFinale(state)) expect(completeNext(g, g.first)).toEqual([0, 50_000]);
  /** The balls of the turn, in the order of `places`: a held one comes first. */
  let ids: BallId[] = [g.first];
  const both = (): void => {
    const two = doubleDawn(g);
    g = two;
    ids = [two.first, two.second];
  };
  /** The same in First Light, which counts to `clock`. */
  const shine = (clock = FIRST_LIGHT_STARTED): void => {
    promoteToTop(ranks);
    const two = firstLight(g);
    g = two;
    ids = [two.first, two.second];
    g.until(() => g.multiball.firstLight.getStartAge() === clock, clock, `step ${clock}`);
  };
  const early = (): void => {
    if (event === "tilt") almostTilt(g);
  };
  /** Both balls drain in the save: one is fed, and the other one waits for the chute. */
  const oweOne = (): void => {
    g.drain(...ids);
    ids = [g.onPlunger()];
    g.steps(places.includes("chute") ? REST + 15 : 5);
  };

  switch (state) {
    case "playing":
      early();
      break;
    case "lock lit":
      g.hitTargets(g.first, 720, 721);
      early();
      break;
    case "locked":
      ids = [g.first, g.lock(g.first)];
      early();
      break;
    case "in the save":
      both();
      early();
      if (places.includes("owed")) oweOne();
      break;
    case "after the save":
      both();
      g.until(() => g.multiball.getStartAge() === 1300, 1300, "step 1,300");
      early();
      if (places.includes("owed")) {
        g.until(() => g.multiball.getStartAge() === 1436, 200, "step 1,436");
        oweOne();
      }
      g.until(() => g.multiball.getStartAge() >= 1440, 200, "the end of the save");
      break;
    case "last chance": {
      both();
      g.until(() => g.multiball.getStartAge() === 1300, 1300, "step 1,300");
      early();
      g.until(() => g.multiball.getStartAge() >= 1440, 200, "the end of the save");
      const [lost, left] = ids as [BallId, BallId];
      if (places.includes("held")) {
        // It collected the jackpot, and the other one lit it again.
        g.catchBall(left);
        g.shootOrbit(lost);
      }
      g.drain(lost);
      ids = [left];
      expect(g.multiball.isLastChance()).toBe(true);
      break;
    }
    case "first light lit":
      if (places.includes("held")) {
        // The jackpot of a last chance brought the rank, so its ball lies there for a second.
        for (let i = 0; i < 2; i++) ranks.promote();
        both();
        g.until(() => g.multiball.getStartAge() >= 1440, 1440, "the end of the save");
        g.drain(ids[0]!);
        ids = [ids[1]!];
        early();
        expect(catchOf(g, ids[0]!)).toMatchObject({ use: "jackpot", paid: 42_500, rank: 5 });
        break;
      }
      promoteToTop(ranks);
      early();
      break;
    case "held for first light":
      promoteToTop(ranks);
      ids = [g.first, g.catchForFirstLight(g.first)];
      early();
      break;
    case "first light":
      shine();
      early();
      if (places.includes("owed")) oweOne();
      break;
    case "first light, grace":
      shine(5400);
      early();
      if (places.includes("owed")) oweOne();
      break;
    case "after first light": {
      if (!places.includes("owed")) {
        shine();
        toItsEnd(g);
        early();
        break;
      }
      // A ball in play that drops back into the chute counts as in play until it rests on the
      // plunger, so the clock runs out while the other one waits for the chute.
      shine(5500);
      early();
      const [saved, back] = ids as [BallId, BallId];
      g.park(back, IN_CHUTE);
      g.until(() => g.multiball.firstLight.getStartAge() === 5638, 200, "step 5,638");
      g.drain(saved);
      expect(session.getOwedBalls()).toBe(1);
      g.step();
      if (places.includes("plunger")) g.fallBack(back);
      else g.world.releaseBall(back, 0, 0);
      g.steps(5);
      ids = [back];
      expect([lightOf(g), g.multiball.firstLight.getEndCount()]).toEqual(["none", 1]);
      break;
    }
    case "tilted":
      if (places.length === 2) both();
      tilt(g);
      break;
    case "bonus":
    case "game over":
      g.hitTargets(g.first, 720, 721);
      g.drain(g.first);
      ids = [];
      if (state === "game over") g.until(() => session.getState() === "game-over", 1200, state);
      g.steps(10);
  }

  if (sticksOne(row)) stick(g, places, ids);
  if (!places.includes("owed")) putDown(g, row, ids);
  expect(placesOf(g), "the places before the event").toEqual(places);
  return { ...g, ids };
}

/**
 * One ball lies stuck until the search gives it up on the 240th step after its second kick, and the
 * other one never comes to rest meanwhile.
 */
function stick(g: Game, places: readonly Place[], ids: readonly BallId[]): void {
  const at = stuckOne(places);
  const spot = (i: number): Vec2 => (places[i] === "chute" ? CHUTE_SPOTS : PLAY_SPOTS)[i] ?? ASIDE;
  const hold = (): void => {
    for (const [i, id] of ids.entries()) {
      g.world.holdBall(id, spot(i).x, spot(i).y);
      if (i !== at) g.world.releaseBall(id, 0, 1);
    }
  };
  const kicks = g.session.getBallSearchCount();
  for (let i = 0; g.session.getBallSearchCount() < kicks + 2; i++) {
    if (i > 500) throw new Error("the search does not kick");
    hold();
    g.step();
  }
  for (let i = 0; i < 240 - PUT_DOWN_STEPS - 1; i++) {
    hold();
    g.step();
  }
}
/** Whether the search has to find a ball that lies stuck. One on the plunger is given up at once. */
const sticksOne = ({ state, places, event }: Row): boolean =>
  event === "give-up" && !isMoment(state, places);
/** Which of the balls that is: the last one, unless it lies in the cup. */
const stuckOne = (places: readonly Place[]): number =>
  places[1] === "play" || places[1] === "chute" ? 1 : 0;

/** Steps that `putDown()` takes. */
const PUT_DOWN_STEPS = 6;

/**
 * Put each ball down at its place. One that is there for a moment alone comes after the last step,
 * so that the event is on the next one. For a catch the ball in play hangs over the cup already.
 */
function putDown(g: Game, row: Row, ids: readonly BallId[]): void {
  const { world, session, targets } = g;
  const { state, places, event } = row;
  const from = session.getStep();
  const stuck = sticksOne(row) ? stuckOne(places) : -1;
  const falls = event === "catch" ? places.lastIndexOf("play") : -1;
  const comesLast = (place: Place): boolean =>
    isMoment(state, places) && place === (isKept(state) ? "play" : "plunger");
  const overCup = places.includes("held") ? ABOVE_HELD : ABOVE;
  const spotOf = (i: number): Vec2 => {
    const place = places[i];
    if (place === "plunger") return PLUNGER_SPOTS[places[0] === place ? i : 0]!;
    if (place === "chute") return CHUTE_SPOTS[i]!;
    return i === falls ? overCup : PLAY_SPOTS[i]!;
  };
  const wait = (steps: number): void => {
    while (session.getStep() < from + steps) g.step();
  };

  const cupBall = ids[places.indexOf("held")];
  for (const [i, id] of ids.entries()) {
    if (id === cupBall || i === stuck || isKept(state)) continue;
    world.holdBall(id, PLAY_SPOTS[i]!.x, PLAY_SPOTS[i]!.y);
  }
  if (cupBall !== undefined && targets.getHeldBallId() !== cupBall) g.catchBall(cupBall);
  wait(3);
  if (falls >= 0 && !isKept(state)) world.holdBall(ids[falls]!, FAR_ABOVE.x, FAR_ABOVE.y);
  wait(4);
  for (const last of [false, true]) {
    for (const [i, id] of ids.entries()) {
      const place = places[i]!;
      if (place === "held" || comesLast(place) !== last) continue;
      const at = spotOf(i);
      world.holdBall(id, at.x, at.y);
      if (place !== "play" && i !== stuck && !last) world.releaseBall(id, 0, 0);
    }
    if (!last) wait(PUT_DOWN_STEPS);
  }
}

/** Where the balls are, in the order of `SPOTS`, and an owed one last. */
function placesOf({ world, session }: Game): Place[] {
  const found = world.getBalls().map((b): Place => {
    const role = session.getBallRole(b.id);
    if (role === "held") return "held";
    if (b.x + b.radius < CHUTE_X) return "play";
    return isRestingInZone(b, PLUNGER_ZONE) ? "plunger" : "chute";
  });
  const order: readonly Place[] = SPOTS;
  found.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  for (let i = 0; i < session.getOwedBalls(); i++) found.push("owed");
  return found;
}

/** Play the step of the event. */
function happen(g: ReturnType<typeof arrange>, { places, event }: Row): void {
  const { world, ids } = g;
  const inPlay = ids.filter((_, i) => places[i] === "play");
  switch (event) {
    case "catch":
      world.releaseBall(inPlay.at(-1)!, 0, 2);
      break;
    case "drain":
    case "both drains":
      for (const id of event === "drain" ? inPlay.slice(-1) : inPlay) {
        world.hits.push(madeUpHit("drain", 600, undefined, id));
      }
      break;
    case "tilt":
      return g.step({ game: { nudgeLeft: true } });
    case "start":
      return g.step({ game: { start: true } });
    case "give-up":
  }
  g.step();
}

/**
 * Nobody but the launcher acts from here on, and the balls that the test held still fall. After a
 * tilt with two balls it does not act either: that turn ends by itself (11 D-28). `two` says that
 * the table tilted so. Returns the steps to the next serve or to the end of the game. The two rules
 * of 11 D-29 hold on each.
 */
function playOn(g: Game, cap: number, name: string, two = false): number {
  const { world, session, plunger } = g;
  for (const { id, x, radius } of world.getBalls()) {
    if (x + radius < CHUTE_X && session.getBallRole(id) === "inPlay") world.releaseBall(id, 0, 0);
  }
  const ball = session.getBall();
  let release = -1;
  for (let n = 0; ; n++) {
    const state = session.getState();
    const balls = session.getBallCount();
    const all = balls + session.getOwedBalls();
    const over = state === "bonus" || state === "game-over";
    if (world.getBalls().length !== balls || (over ? all !== 0 : all < 1 || all > 2)) {
      throw new Error(
        `${name}: ${world.getBalls().length} balls on the table, ${balls} in the ledger, ${all} with the owed ones, ${state}, ${n} steps after the event`,
      );
    }
    if (session.getBall() !== ball || state === "game-over") return n;
    if (n >= cap) {
      throw new Error(
        `${name}: neither the next ball nor game over within ${cap} steps (${state})`,
      );
    }
    if (!two && release < 0 && session.isBallOnPlunger() && plunger.getPhase() === "idle") {
      release = n + FULL_PLUNGE;
      g.step({ plunger: { press: true }, plungerHeld: true });
    } else if (n === release) {
      release = -1;
      g.step({ plunger: { release: true } });
    } else g.step({ plungerHeld: release >= 0 });
  }
}

/** Everything that the start key must leave alone in play. */
const unmoved = (g: Game) => ({
  ...kept(g),
  tilt: 0,
  score: g.session.getScore(),
  places: placesOf(g),
  lock: [g.multiball.isLockLit(), g.multiball.getLockProgress(), g.multiball.isFirstLock()],
  jackpot: { ...jackpot(g), lastChance: g.multiball.isLastChance() },
  mission: [g.missions.getMission(), g.missions.getStartCount(), g.missions.getRank()],
  finale: [lightOf(g), g.multiball.firstLight.getTotal(), g.missions.getDoneCount()],
});

/**
 * A game that starts afresh: no lock, no progress, no jackpot, no points and no First Light. With
 * the rules of the finale its first mission pays the first value again (12 D-19).
 */
function expectFreshGame(g: Game, name: string): void {
  const { session, missions, multiball } = g;
  expect(
    {
      state: session.getState(),
      ball: session.getBall(),
      score: session.getScore(),
      lock: [multiball.isLockLit(), multiball.getLockProgress(), multiball.isFirstLock()],
      phase: multiball.getPhase(),
      jackpot: jackpot(g),
      rank: missions.getRank(),
      light: lightOf(g),
      done: missions.getDoneCount(),
      places: placesOf(g),
    },
    `${name}: the next game`,
  ).toEqual({
    state: "playing",
    ball: 1,
    score: 0,
    lock: [false, 0, true],
    phase: "none",
    jackpot: { lit: false, lastChance: 0, next: 40_000, last: 0, paid: 0, promoted: false },
    rank: 1,
    light: "none",
    done: 0,
    places: ["plunger"],
  });
  if (!g.game.finaleRules) return;
  g.park(session.activeBallId);
  expect(completeNext(g, session.activeBallId), `${name}: its first mission`).toEqual([0, 50_000]);
}

/** Play `row` on ball `ball` of a game, and check all of it. Returns the steps to the next serve. */
function playRow(row: Row, ball: number, wire: Wire = () => {}): number {
  const { state, event } = row;
  const name = `${row.name}, ball ${ball}`;
  const g = arrange(row, ball, wire);
  const { session, targets, missions, multiball } = g;
  const before = unmoved(g);
  const warns = targets.getWarnCount();
  happen(g, row);
  const fresh = state === "game over" && event === "start";
  expect(
    {
      state: session.getState(),
      phase: multiball.getPhase(),
      balls: session.getBallCount(),
      owed: session.getOwedBalls(),
      points: fresh ? 0 : session.getScore() - before.score,
      warned: targets.getWarnCount() > warns,
      light: lightOf(g),
      done: missions.getDoneCount(),
    },
    `${name}: right after the step`,
  ).toEqual(expected(row));
  expect(session.getBall(), `${name}: the ball number`).toBe(fresh ? 1 : ball);
  if (fresh) expectFreshGame(g, name);
  else if (event === "start" && !isMoment(state, row.places))
    expect(unmoved(g), `${name}: the key changes nothing`).toEqual(before);
  if (state === "game over" && !fresh) return 0;

  const tilted = event === "tilt" || state === "tilted";
  const steps = playOn(g, tilted ? TILT_CAP : PLAY_CAP, name, tilted && row.places.length === 2);
  if (session.getState() !== "game-over") {
    expect(session.getState(), `${name}: the next ball`).toBe("playing");
    expect(placesOf(g), `${name}: the next ball`).toEqual(["plunger"]);
    // Nothing brings First Light back, and nothing else puts it out.
    if (event === "tilt") {
      const { light, done } = expected(row);
      expect([lightOf(g), missions.getDoneCount()], `${name}: the next ball`).toEqual([
        light,
        done,
      ]);
    }
  } else {
    g.step({ game: { start: true } });
    expectFreshGame(g, name);
  }
  return steps;
}

describe("every state against every event, with no, one and two balls (MBALL-04, FINAL-01, 11 D-29, 12 D-34)", () => {
  /** Per state: rows played, and the longest way to the next serve or game over. */
  const ran = new Map<string, { rows: number; longest: number; name: string }>();
  afterAll(() => {
    const lines = [...ran].map(
      ([state, { rows, longest, name }]) =>
        `  ${state}: ${rows} rows, longest ${longest} (${name})`,
    );
    console.info(`[multiball-table] steps from the event to the next ball:\n${lines.join("\n")}`);
  });
  const run = (row: Row, ball: number): void => {
    const steps = playRow(row, ball);
    const key = row.event === "tilt" && row.state !== "tilted" ? "any, tilted" : row.state;
    const so = ran.get(key) ?? { rows: 0, longest: -1, name: "" };
    so.rows++;
    if (steps > so.longest) [so.longest, so.name] = [steps, `${row.name}, ball ${ball}`];
    ran.set(key, so);
  };

  it.each(ROWS.filter(({ state }) => state !== "game over"))("$name, on the first ball", (row) =>
    run(row, 1),
  );
  it.each(ROWS)("$name, on the last ball", (row) => run(row, 3));

  it("a state, a place or an event that is new shows up here", () => {
    expect(ALL_ROWS).toHaveLength(14 * 20 * 6);
    expect(ROWS).toHaveLength(261);
    const left = new Map<string, Row[]>();
    for (const row of ALL_ROWS) {
      if (row.whyNot !== null) left.set(row.whyNot, [...(left.get(row.whyNot) ?? []), row]);
    }
    expect(Object.fromEntries([...left].map(([why, rows]) => [why, rows.length]))).toEqual({
      "a turn has a ball until its last step": 72,
      "no ball is left in the tally and after the game": 228,
      "only a ball kept in the cup brings a second one": 264,
      "the cup holds one ball": 72,
      "the chute is free, so an owed ball is fed on that step": 198,
      "a catch with a lit lock locks its ball": 6,
      "one ball lies in the cup and the player has a second one": 144,
      "in First Light every ball that drains comes back": 48,
      "Double Dawn ends with one ball left": 72,
      "a tilt empties the queue": 30,
      "only a ball in play can fall into the cup": 60,
      "only a ball in play can drain": 60,
      "only two balls in play can both drain": 85,
      "the search gives a ball up on a tilted table alone": 78,
      "the search leaves out the cup and the plunger": 2,
    });
    const lines = [...left].map(([why, rows]) => {
      const names = new Map<string, Set<string>>();
      for (const { state, places, event } of rows) {
        const at = whyNotThere(state, places) ? state : `${state}, ${event}`;
        names.set(at, (names.get(at) ?? new Set()).add(places.join(" + ") || "no ball"));
      }
      return `  ${why}:\n${[...names].map(([at, of]) => `    ${at}: ${[...of].join(", ")}`).join("\n")}`;
    });
    console.info(`[multiball-table] cannot occur:\n${lines.join("\n")}`);
  });

  describe("control: with one rule broken its row fails, or does not end", () => {
    const rowOf = (name: string): Row => {
      const row = ROWS.find((other) => other.name === name);
      if (!row) throw new Error(`no row "${name}"`);
      return row;
    };
    /** The rules hear of the tilt after the targets have looked at the cup. */
    const hearLate: Wire = ({ targets, multiball }) => {
      const [onTilt, service] = [multiball.onTilt.bind(multiball), targets.service.bind(targets)];
      let late = false;
      multiball.onTilt = () => void (late = true);
      targets.service = () => {
        service();
        if (late) onTilt();
        late = false;
      };
    };
    /** The cup keeps its ball for as long as the multiball did not start. */
    const stayOpen: Wire = ({ session, targets, multiball }) => {
      const { holds } = targets as unknown as { holds: { isHoldOpen(): boolean } };
      const isOpen = holds.isHoldOpen.bind(holds);
      holds.isHoldOpen = () =>
        isOpen() || (session.getState() === "tilted" && multiball.getStartCount() === 0);
    };
    /** What is owed survives a tilt and is fed. */
    const feedOn: Wire = ({ session }) => {
      const inside = session as unknown as {
        owedSelfStarts: number;
        clearOwed(): void;
        feedOwed(): void;
        feedBall(): BallId;
        isChuteFree(): boolean;
      };
      const [clearOwed, feedOwed] = [inside.clearOwed.bind(session), inside.feedOwed.bind(session)];
      const isTilted = (): boolean => session.getState() === "tilted";
      inside.clearOwed = () => {
        if (!isTilted()) clearOwed();
      };
      inside.feedOwed = () => {
        if (!isTilted()) return feedOwed();
        if (inside.owedSelfStarts === 0 || !inside.isChuteFree()) return;
        inside.owedSelfStarts--;
        inside.feedBall();
      };
    };

    /** A tilt does not reach First Light. */
    const shineOn: Wire = ({ multiball }) => {
      Object.assign(multiball.firstLight, { lose: () => {} });
    };

    it.each<[string, string, Wire]>([
      ["rules that hear the tilt after the targets", "locked | held + plunger | tilt", hearLate],
      ["the same with the second ball in the chute", "locked | held + chute | tilt", hearLate],
      ["an open hold that ignores the tilt", "locked | held + plunger | tilt", stayOpen],
      ["an owed ball that is fed after a tilt", "in the save | plunger + owed | tilt", feedOn],
      ["the same with a ball in the chute", "after the save | chute + owed | tilt", feedOn],
      ["the open hold in First Light", "held for first light | held + plunger | tilt", stayOpen],
      ["a First Light that outlives the tilt", "first light | play + play | tilt", shineOn],
    ])("%s: %s", (_, name, wire) => {
      expect(() => playRow(rowOf(name), 1, wire)).toThrow(`${name}, ball 1: right after the step`);
    });

    it("the open hold does not end within the limit either", () => {
      const row = rowOf("locked | held + plunger | tilt");
      const g = arrange(row, 1, stayOpen);
      happen(g, row);
      expect(() => playOn(g, TILT_CAP, row.name, true)).toThrow(
        "neither the next ball nor game over",
      );
      expectInCup(g, g.first);
    });
  });
});

/**
 * Two balls that come down both bats at the same moment wedge each other between the tips and lie
 * still for good. A flip frees them. Found by the rows above: with nobody at the bats the game
 * never went on.
 */
describe("two balls that wedge each other between the resting bats (MBALL-04, 11 D-29)", () => {
  /** Where they lie, seen in the game, and how far (m) from there they still get stuck. */
  const LEFT: Vec2 = { x: 1.3504, y: 5.5293 };
  const RIGHT: Vec2 = { x: 1.5496, y: 5.5293 };
  const OFF = [
    { dx: 0, dy: 0 },
    { dx: 0.002, dy: 0.001 },
    { dx: -0.004, dy: 0 },
    { dx: 0, dy: -0.002 },
  ];
  /** Steps of rest after which one of them gets a kick. */
  const KICK = 240;

  function wedge(age: number, { dx, dy } = { dx: 0, dy: 0 }, swap = false) {
    const g = doubleDawn();
    const { multiball, first, second } = g;
    g.until(() => multiball.getStartAge() === age, 1500, `step ${age}`);
    const ids = swap ? [second, first] : [first, second];
    // Round the cup, or they would be caught on the way.
    ids.forEach((id, i) => g.world.holdBall(id, i === 0 ? 1 : 1.9, CUP.y));
    g.step();
    for (const [i, at] of [LEFT, RIGHT].entries()) {
      const id = ids[i]!;
      g.world.holdBall(id, at.x + dx, at.y - 0.02 + (i === 0 ? dy : 0));
      g.world.releaseBall(id, 0, 0);
    }
    g.steps(100);
    for (const { x, y, vx, vy } of g.world.getBalls()) {
      expect(Math.hypot(vx, vy), "they lie still").toBeLessThan(0.05);
      expect(Math.min(...[LEFT, RIGHT].map((p) => Math.hypot(p.x - x, p.y - y)))).toBeLessThan(
        0.03,
      );
    }
    // The balls that the test held still before that have been kicked too.
    const before = g.session.getBallSearchCount();
    return { ...g, kicks: () => g.session.getBallSearchCount() - before };
  }

  it.each([
    { when: "in the save", age: 400 },
    { when: "after the save", age: 1500 },
  ])("$when one kick of the ball search frees them, and the turn ends", ({ age }) => {
    for (const off of OFF) {
      for (const swap of [false, true]) {
        const name = `off by ${off.dx}, ${off.dy}${swap ? ", swapped" : ""}`;
        const g = wedge(age, off, swap);
        const { session } = g;
        const drains = session.getDrainCount();
        const kicked = g.until(() => g.kicks() === 1, KICK, `${name}: kick`);
        expect(kicked, name).toBeGreaterThan(KICK - 100);
        g.until(() => session.getDrainCount() > drains, 200, `${name}: a ball drains`);
        const n = playOn(g, PLAY_CAP, name);
        expect(session.getBall(), `${name}, after ${n} steps`).toBe(2);
        expect([g.kicks(), session.getGiveUpCount()], name).toEqual([1, 0]);
      }
    }
  });

  it("control: without that search they lie there after 10,000 steps", () => {
    const g = wedge(1500);
    const inside = g.session as unknown as { unjam(): void };
    inside.unjam = () => {};
    expect(() => playOn(g, PLAY_CAP, "wedged")).toThrow("neither the next ball nor game over");
    expect(g.session.getDrainCount()).toBe(0);
  });

  it("a player who holds a bat up is left alone, and a flip frees them without a kick", () => {
    const held = wedge(1500);
    // A ball that lies on a raised bat is as still as a stuck one.
    held.park(held.first, { x: 1.1, y: 5.2 });
    held.step({ flippers: { leftPress: true } });
    held.world.holdBall(held.second, 1.9, CUP.y);
    held.steps(1000);
    expect(held.kicks()).toBe(0);
    held.step({ flippers: { leftRelease: true } });
    held.until(() => held.kicks() > 0, KICK + 60, "a kick with the bat down");

    const g = wedge(1500);
    g.step({ flippers: { leftPress: true, rightPress: true } });
    g.steps(20);
    g.step({ flippers: { leftRelease: true, rightRelease: true } });
    playOn(g, PLAY_CAP, "after a flip");
    expect(g.kicks()).toBe(0);
  });

  it("after a tilt they are given up in time", () => {
    const g = wedge(1500);
    tiltIn(g, NUDGING + 1);
    // The nudges may have freed them already. What counts is that it ends.
    expect(playOn(g, TILT_CAP, "wedged, tilted", true)).toBeLessThanOrEqual(TILT_CAP);
  });
});
