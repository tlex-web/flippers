import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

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
import type { BallState, Vec2 } from "../physics/types";
import { CHUTE_TOP_Y, CHUTE_X, RESERVED_SPACE, SAUCER_RADIUS_M } from "../table/spec";
import { MISSIONS, NO_MISSION } from "./missions";
import type { SwitchKind } from "./reactive-elements";
import { NUDGE_COOLDOWN_STEPS } from "./tuning";

// Heavy simulation suite: the 5 s default timeout is too tight under load.
vi.setConfig({ testTimeout: 30_000 });

/**
 * Every mission to every ending, at every place of the ball in which it can come (plan 10-03,
 * MISS-05, 10 D-13, D-14, T-10-07, T-10-08). A mission that never ends, or that survives its
 * ball, is the most likely serious fault of these rules (10-RESEARCH, Pitfall 2).
 *
 * Each row plays the game of main.ts (`composeGame`) on the shipped table. The ball falls into
 * the cup, which starts the mission, and is played to the place of the row. The test holds it
 * there where nothing else would, so that only the hits of the test count. Each hit reaches the
 * rules as one of the table does: a bumper, a target and a bat as events on the bus, a turn of
 * the spinner and an orbit by a second ball that is not part of the game. Every ending comes
 * through the session: a drain on the bus, the nudge key, the clock, or the ball search.
 *
 * All of it runs without the rules of the lock and with them, which change nothing for one ball.
 *
 * Teeth: three controls play the same steps on a wiring that breaks one rule, and get the wrong
 * result (10-VALIDATION, "Deliberately Failing Controls").
 */

/** Times in steps and points, written out: a changed value of tuning.ts has to show here. */
const CLOCK = 4800;
const GRACE = 240;
const START_HOLD = 180;
/** What each switch pays by itself. The test makes no sweep, no clear and no lit spinner. */
const POINTS: Partial<Record<SwitchKind, number>> = {
  saucer: 2500,
  bumper: 1000,
  spinner: 100,
  target: 1500,
  orbit: 5000,
};
/** What the first completion pays with `done` missions completed before in the game. */
const awardAfter = (done: number): number => 50_000 + 25_000 * done;

const CUP = RESERVED_SPACE.saucer.center;
/** 1 cm outside the capture radius, right above the cup. */
const ABOVE: Vec2 = { x: CUP.x, y: CUP.y - SAUCER_RADIUS_M - 0.01 };
/** On the way there, so that the ball comes from above. */
const FAR_ABOVE: Vec2 = { x: CUP.x, y: 3.5 };
/** Steps after which a ball sent off is clear of the cup. */
const CLEAR_OF_CUP = 40;
/** Longest tally with room to spare, and longest way to a tilt. */
const TALLY_CAP = 1200;
const TILT_CAP = 4 * NUDGE_COOLDOWN_STEPS;
/** Three waits of 240 still steps, with a kick after the first two, and some room. */
const GIVE_UP_CAP = 800;

const BUMPERS = [200, 201, 202];
/** Two of the three targets, so that the bank never falls. */
const TARGETS = [
  { id: 720, y: 2.28 },
  { id: 721, y: 2.51 },
];

interface Keys {
  readonly game?: Partial<GameEdges>;
  readonly plunger?: Partial<PlungerEdges>;
  readonly plungerHeld?: boolean;
}

/** What one step of `finish()` may bring besides the hit. */
interface OnStep {
  readonly nudgeOn?: readonly number[];
  readonly drainOn?: number;
}

/**
 * With the rules of the lock and without them, for one ball (11 D-33). The two targets of Clear
 * the Shutters would light the first lock of a game, and the next catch would lock its ball. So
 * these games stand behind their first lock: each later one takes two whole banks, and no row
 * clears one.
 */
const SWITCH = [
  { rules: "lockRules off", lockRules: false },
  { rules: "lockRules on", lockRules: true },
];
let lockRules = false;

function makeGame(ballSaveSteps = 0) {
  const world = new TableWithHits();
  /** Switches that scored, by kind, and the bonuses credited, in this game. */
  const scored = new Map<SwitchKind, number>();
  let credited = 0;
  const game = composeGame(world, {
    lockRules,
    // These rows are about the missions alone. Many complete all four and go on, and at Dawnwarden
    // the next catch would start First Light and no mission (12 D-01, D-02).
    finaleRules: false,
    session: { ballSaveSteps },
    hooksFor: (s) => ({
      onSwitch(kind, id, bank, ballId) {
        scored.set(kind, (scored.get(kind) ?? 0) + 1);
        s.onSwitch(kind, id, bank, ballId);
      },
      trySave: (id) => s.trySave(id),
      onHold: (id) => s.onHold(id),
      onRelease: (id) => s.onRelease(id),
    }),
  });
  const { session, targets, missions } = game;

  const step = (keys: Keys = {}): void => {
    const was = session.getState();
    game.beforeStep(
      NO_FLIPPER_EDGES,
      { ...NO_PLUNGER_EDGES, ...keys.plunger },
      keys.plungerHeld ?? false,
      { ...NO_GAME_EDGES, ...keys.game },
    );
    world.step(FIXED_DT);
    game.afterStep();
    if (was === "bonus" && session.getState() !== "bonus") credited += session.getBonusTotal();
  };
  const steps = (n: number): void => {
    for (let i = 0; i < n; i++) step();
  };
  /** Step until `done()`. Throws after `cap` steps, with the state. */
  const until = (done: () => boolean, cap: number, what: string, each = step): void => {
    for (let i = 0; !done(); i++) {
      if (i >= cap) {
        const at = `${session.getState()}, mission ${missions.getMission()}, ${missions.getProgress()} hits, ${missions.getStepsLeft()} steps left`;
        throw new Error(`${what}: not within ${cap} steps (${at})`);
      }
      each();
    }
  };
  const ball = (): BallState => {
    const b = world.getBalls().find(({ id }) => id === session.activeBallId);
    if (!b) throw new Error("the game has no ball");
    return b;
  };
  /** Hold the ball where it is, outside the rules: its role stays as it was. */
  const park = (): void => {
    const { id, x, y } = ball();
    world.holdBall(id, x, y);
  };
  const drain = (): void => {
    world.hits.push(madeUpHit("drain", 600, undefined, session.activeBallId));
  };

  /** Let the ball fall into the cup from above, wherever it is, at the end of the catch's step. */
  const catchBall = (): void => {
    if (targets.isHolding()) until(() => !targets.isHolding(), START_HOLD, "eject");
    steps(CLEAR_OF_CUP);
    for (const place of [FAR_ABOVE, ABOVE]) {
      world.holdBall(session.activeBallId, place.x, place.y);
      step();
    }
    world.releaseBall(session.activeBallId, 0, 2);
    step();
    expect(targets.isHolding()).toBe(true);
  };
  /** Until the ball of the catch is out of the cup, then hold it still below it. */
  const sendOff = (): void => {
    until(() => !targets.isHolding(), START_HOLD, "eject");
    steps(CLEAR_OF_CUP);
    park();
  };

  const visitor = { id: -1 };
  /**
   * A second ball that shoots up over a line on its second step, and is gone after that. Only
   * its own bat touch makes that a shot (11 D-31).
   */
  const visit = (x: number, y: number, speed: number, offBat: boolean, keys: Keys): void => {
    visitor.id = world.addBall({ x, y: y + 1.5 * speed * FIXED_DT, vx: 0, vy: -speed });
    if (offBat) world.hits.push(madeUpHit("flipper", 0, undefined, visitor.id));
    step(keys);
  };
  const visitorOver = (): void => {
    if (visitor.id >= 0) world.removeBall(visitor.id);
    visitor.id = -1;
  };

  /**
   * Hit what the running mission counts until `done()`. Returns the steps it took.
   * `n` counts them from 1, and `also` names the steps of a nudge or a drain.
   */
  const shoot = (done: () => boolean, cap: number, also: OnStep = {}): number => {
    const counts = MISSIONS[missions.getMission()]?.counts;
    let n = 0;
    let hits = 0;
    until(done, cap, `shots at the ${counts}`, () => {
      n++;
      const keys: Keys = { game: { nudgeUp: also.nudgeOn?.includes(n) ?? false } };
      if (n === also.drainOn) drain();
      if (counts === "bumper" && n % 10 === 1) {
        world.hits.push(madeUpHit("bumper", BUMPERS[hits++ % BUMPERS.length] ?? -1));
      } else if (counts === "target" && n % 10 === 1) {
        // A bat touch before each target, or two of them were a sweep.
        const { id, y } = TARGETS.find((t) => targets.isTargetUp(t.id)) ?? { id: -1, y: 0 };
        world.hits.push(madeUpHit("flipper", 0), madeUpHit("target", id, { x: 0.07, y }));
      } else if (counts === "orbit" || counts === "spinner") {
        // On two steps in ten: the first brings the ball, the second takes it over the line.
        if (n % 10 === 1) {
          if (counts === "orbit") visit(0.35, 1.75, 5, true, keys);
          else visit(2.55, 1.6, 12, false, keys);
          return;
        }
        step(keys);
        if (n % 10 === 2) visitorOver();
        return;
      }
      step(keys);
    });
    visitorOver();
    return n;
  };
  /** Shoot until the mission lacks its last hits. */
  const almostFinish = (): void => {
    const mission = MISSIONS[missions.getMission()];
    if (!mission) throw new Error("no mission runs");
    if (mission.counts === "spinner") {
      // One shot turns the plate some times more after it, and then it stands.
      shoot(() => missions.getProgress() > 0, 20);
      steps(300);
      expect(missions.getProgress()).toBeGreaterThan(5);
    } else {
      shoot(() => missions.getProgress() === mission.goal - 1, 200);
      steps(10);
    }
    expect(missions.getProgress()).toBeLessThan(mission.goal);
    expect(missions.getProgress()).toBeGreaterThan(0);
  };

  /** Four nudges in a row tilt. */
  const tilt = (): void => {
    until(
      () => session.getState() === "tilted",
      TILT_CAP,
      "tilt",
      () => step({ game: { nudgeUp: true } }),
    );
  };
  /** Drain the ball for good, also when the ball save brings it back first. */
  const loseBall = (): void => {
    until(
      () => session.getState() === "bonus",
      3,
      "lost ball",
      () => {
        drain();
        step();
      },
    );
  };
  const tallyOver = (): void =>
    until(() => session.getState() !== "bonus", TALLY_CAP, "end of the tally");
  const start = (): void => {
    scored.clear();
    credited = 0;
    step({ game: { start: true } });
    expect(session.getState()).toBe("playing");
    expect(game.lockRules).toBe(lockRules);
    if (lockRules) (game.multiball as unknown as { firstLock: boolean }).firstLock = false;
  };

  /** Complete the missions the queue offers next, by the hook of the rules alone. */
  const runQueue = (count: number): number[] =>
    Array.from({ length: count }, () => {
      session.onSwitch("saucer", 750);
      const number = missions.getMission();
      const mission = MISSIONS[number];
      if (!mission) throw new Error("no mission started");
      for (let i = 0; i < mission.goal; i++) session.onSwitch(mission.counts, 0);
      return number;
    });

  start();
  return {
    world,
    game,
    session,
    targets,
    missions,
    step,
    steps,
    until,
    ball,
    park,
    drain,
    catchBall,
    sendOff,
    shoot,
    almostFinish,
    tilt,
    loseBall,
    tallyOver,
    start,
    runQueue,
    /** What the switches that scored in this game and its bonuses have paid. */
    paidForHits: (): number =>
      [...scored].reduce((sum, [kind, n]) => sum + n * (POINTS[kind] ?? NaN), credited),
  };
}
type Game = ReturnType<typeof makeGame>;

type Place = "held" | "plunger" | "chute" | "play" | "grace";
type Ending = "completion" | "time-out" | "drain" | "tilt" | "give-up" | "game over";

/**
 * Where the ball can be when a mission ends so. A held ball, one on the plunger and one in the
 * chute cannot drain, and the clock stands for them. On the plunger and in the chute the test
 * makes no hit. The ball search leaves a ball on the plunger alone, and one in the cup until it
 * has come out. A game ends there by a tilt on ball 3 with the ball lost after it.
 */
const PLACES: Readonly<Record<Ending, readonly Place[]>> = {
  completion: ["held", "play", "grace"],
  "time-out": ["grace"],
  drain: ["play", "grace"],
  tilt: ["held", "plunger", "chute", "play", "grace"],
  "give-up": ["held", "chute", "play", "grace"],
  "game over": ["held", "plunger", "chute", "play", "grace"],
};
const ENDINGS = Object.keys(PLACES) as Ending[];

interface Row {
  readonly mission: number;
  readonly name: string;
  readonly ending: Ending;
  readonly place: Place;
}

const ROWS: readonly Row[] = MISSIONS.flatMap(({ kind }, mission) =>
  ENDINGS.flatMap((ending) =>
    PLACES[ending].map((place) => ({ mission, name: kind, ending, place })),
  ),
);

/** What a reader sees of the running mission. */
const shown = ({ missions }: Game) => ({
  mission: missions.getMission(),
  progress: missions.getProgress(),
  stepsLeft: missions.getStepsLeft(),
  seconds: missions.getSecondsLeft(),
  grace: missions.isInGrace(),
});
const IDLE = { mission: NO_MISSION, progress: 0, stepsLeft: 0, seconds: 0, grace: false };

/** Missions started, completed, failed, and failed by the clock. */
const counts = ({ missions }: Game): number[] => [
  missions.getStartCount(),
  missions.getCompletionCount(),
  missions.getFailCount(),
  missions.getTimeOutCount(),
];

/**
 * A game in which `mission` runs with some hits, and its ball lies still below the cup. The
 * missions before it in the queue are completed first.
 */
function startMission(mission: number, ballSaveSteps = 0, ballNumber = 1): Game {
  const g = makeGame(ballSaveSteps);
  while (g.session.getBall() < ballNumber) {
    g.loseBall();
    g.tallyOver();
  }
  expect(g.runQueue(mission)).toEqual([0, 1, 2, 3].slice(0, mission));
  g.catchBall();
  expect(shown(g)).toEqual({ ...IDLE, mission, stepsLeft: CLOCK, seconds: 40 });
  g.sendOff();
  g.almostFinish();
  return g;
}

/** Bring the ball to `place`. Mission and hits stay, and only play takes time from the clock. */
function bringTo(g: Game, place: Place): void {
  const { session, missions } = g;
  const { mission, progress } = shown(g);
  if (place === "grace") {
    g.until(() => missions.isInGrace(), CLOCK, "grace");
  } else if (place === "held") {
    g.catchBall(); // a plain one (D-06)
  } else if (place !== "play") {
    g.drain();
    g.step();
    expect(session.getReserveCount()).toBeGreaterThan(0);
    g.until(() => session.isBallOnPlunger(), 600, "ball on the plunger");
  }
  if (place === "chute") {
    g.step({ plunger: { press: true }, plungerHeld: true });
    for (let i = 0; i < 60; i++) g.step({ plungerHeld: true });
    g.step({ plunger: { release: true } });
    g.until(() => g.ball().y < 4, 60, "ball in the chute");
    g.park();
    expect(g.ball().x).toBeGreaterThan(CHUTE_X);
    expect(g.ball().y).toBeGreaterThan(CHUTE_TOP_Y);
  }
  const role = { held: "held", plunger: "plunger", chute: "plunger", play: "inPlay" };
  expect(session.getBallRole(session.activeBallId)).toBe(
    place === "grace" ? "inPlay" : role[place],
  );
  expect(shown(g)).toMatchObject({ mission, progress, grace: place === "grace" });
  const left = missions.getStepsLeft();
  g.steps(20);
  expect(missions.getStepsLeft()).toBe(place === "play" ? left - 20 : left);
}

/** End the mission of `row`. Everything that says how is on the step that ends it. */
function end(g: Game, { ending, place }: Row): void {
  const { session, missions } = g;
  const running = (): boolean => missions.getMission() !== NO_MISSION;
  switch (ending) {
    case "completion":
      g.shoot(() => !running(), 95);
      expect(missions.getCompletionAge()).toBe(0);
      return;
    case "time-out":
      g.until(() => !running(), GRACE, "time-out");
      expect(missions.getTimeOutAge()).toBe(0);
      return;
    case "drain":
      g.drain();
      g.step();
      expect(session.getState()).toBe("bonus");
      return;
    case "tilt":
      g.tilt();
      return;
    case "give-up": {
      g.tilt();
      // The tilt is the reason. What follows changes nothing any more.
      expect(shown(g)).toEqual(IDLE);
      const before = counts(g);
      if (place === "held") g.sendOff();
      g.until(
        () => session.getGiveUpCount() === 1,
        GIVE_UP_CAP,
        "give-up",
        () => {
          g.park(); // stuck: the kicks of the search do not free it
          g.step();
        },
      );
      expect(session.getBallSearchCount()).toBe(2);
      expect(counts(g)).toEqual(before);
      expect(session.getState()).toBe("bonus");
      return;
    }
    case "game over": {
      expect(session.getBall()).toBe(3);
      if (place !== "play" && place !== "grace") g.tilt();
      g.loseBall();
      // It has ended with the ball already, not with the game.
      expect(shown(g)).toEqual(IDLE);
      g.tallyOver();
      expect(session.getState()).toBe("game-over");
      return;
    }
  }
}

/** Play `row` up to its ending, and check all that has to hold there. */
function play(row: Row): Game {
  const { mission, ending, place } = row;
  // One save brings the ball to the plunger. Later balls have one too.
  const save = place === "plunger" || place === "chute" ? 100_000 : 0;
  const g = startMission(mission, save, ending === "game over" ? 3 : 1);
  const { session, missions } = g;
  bringTo(g, place);
  expect(counts(g)).toEqual([mission + 1, mission, 0, 0]);
  expect(missions.getRank()).toBe(1 + mission);

  end(g, row);
  expect(shown(g)).toEqual(IDLE);
  const done = mission + (ending === "completion" ? 1 : 0);
  const failed = ending === "completion" ? 0 : 1;
  expect(counts(g)).toEqual([mission + 1, done, failed, ending === "time-out" ? 1 : 0]);
  expect(missions.getRank()).toBe(1 + done);
  const awards = [0, 1, 2, 3].slice(0, done).reduce((sum, n) => sum + awardAfter(n), 0);
  expect(session.getScore()).toBe(g.paidForHits() + awards);
  return g;
}

describe.each(SWITCH)("every mission to every ending (10 D-13, D-14, MISS-05), $rules", (row) => {
  beforeEach(() => void (lockRules = row.lockRules));

  const ran = new Map<string, number>();
  afterAll(() => {
    const rows = [...ran.values()].reduce((sum, n) => sum + n, 0);
    const each = [...ran].map(([ending, n]) => `${ending} ${n}`).join(", ");
    console.info(`[missions-table] ${row.rules}: ${rows} rows, the mission over in each: ${each}`);
  });

  it("has 80 rows", () => {
    expect(ROWS).toHaveLength(80);
  });

  it.each(ROWS)(
    "$name to its $ending with the ball at $place: a catch starts the next one",
    (row) => {
      const { mission, ending } = row;
      const g = play(row);
      const { session, missions } = g;
      ran.set(ending, (ran.get(ending) ?? 0) + 1);
      if (session.getState() === "game-over") return; // the next game is the test below
      if (session.getState() === "tilted") g.loseBall();
      if (session.getState() === "bonus") g.tallyOver();
      expect(session.getState()).toBe("playing");
      expect(shown(g)).toEqual(IDLE);
      // A completed mission leaves the queue, any other goes to the back (D-03).
      const ahead = [0, 1, 2, 3].slice(mission + 1);
      const queue = ending === "completion" ? ahead : [...ahead, mission];
      const next = queue[0] ?? 0; // empty: it starts anew
      g.catchBall();
      expect(shown(g)).toEqual({ ...IDLE, mission: next, stepsLeft: CLOCK, seconds: 40 });
      expect(missions.getStartCount()).toBe(mission + 2);
      // The rest of the queue: complete the one that runs, then those behind it.
      const { counts: kind, goal } = MISSIONS[next] ?? MISSIONS[0]!;
      for (let i = 0; i < goal; i++) session.onSwitch(kind, 0);
      if (queue.length === 0) expect(g.runQueue(3)).toEqual([1, 2, 3]);
      else expect(g.runQueue(queue.length)).toEqual([...queue.slice(1), 0]);
    },
  );

  it.each(ROWS)(
    "$name to its $ending with the ball at $place: the next game starts clean",
    (row) => {
      const g = play(row);
      const { session, missions } = g;
      for (let i = 0; session.getState() !== "game-over"; i++) {
        if (i >= 3) throw new Error("the game did not end");
        if (session.getState() !== "bonus") g.loseBall();
        g.tallyOver();
      }
      expect(shown(g)).toEqual(IDLE);
      expect([
        missions.getStartAge(),
        missions.getTimeOutAge(),
        missions.getCompletionAge(),
      ]).toEqual([-1, -1, -1]);
      g.start();
      expect(shown(g)).toEqual(IDLE);
      expect([missions.getRank(), session.getScore()]).toEqual([1, 0]);
      expect([missions.getLastCompleted(), missions.getLastAward()]).toEqual([NO_MISSION, 0]);
      g.catchBall();
      expect(shown(g)).toEqual({ ...IDLE, mission: 0, stepsLeft: CLOCK, seconds: 40 });
      for (let i = 0; i < 10; i++) session.onSwitch("bumper", 200);
      expect(missions.getLastAward()).toBe(50_000);
      // The whole queue in its first order, and each pays as in a first game.
      expect(g.runQueue(3)).toEqual([1, 2, 3]);
      expect([missions.getRank(), missions.getLastAward()]).toEqual([5, 125_000]);
      expect(session.getScore()).toBe(2500 + 50_000 + 75_000 + 100_000 + 125_000);
    },
  );
});

const EACH_MISSION = MISSIONS.map(({ kind }, mission) => ({ name: kind, mission }));

/** Step of the completing hit, counted from the first shot, found by playing it once. */
function stepOfCompletion(mission: number): number {
  const g = startMission(mission);
  g.steps(WAIT);
  return g.shoot(() => g.missions.getCompletionCount() > mission, 95);
}
/** Steps before the first shot, enough for the three nudges before the one that tilts. */
const WAIT = 100;

describe.each(SWITCH)("two endings on one step (10 D-13), $rules", (row) => {
  beforeEach(() => void (lockRules = row.lockRules));

  it.each(EACH_MISSION)("$name: the drain on the step of the time-out", ({ mission }) => {
    const g = startMission(mission);
    bringTo(g, "grace");
    // `bringTo` has looked at 20 steps of the grace after its first one.
    g.steps(GRACE - 21);
    expect(shown(g)).toMatchObject({ mission, grace: true });
    g.drain();
    g.step();
    expect(g.session.getState()).toBe("bonus");
    expect(counts(g)).toEqual([mission + 1, mission, 1, 1]);
    // It went to the back once, and TIME UP is over with the ball.
    expect(g.missions.getTimeOutAge()).toBe(-1);
    g.tallyOver();
    const queue = [...[0, 1, 2, 3].slice(mission + 1), mission];
    expect(g.runQueue(queue.length)).toEqual(queue);
  });

  it.each(EACH_MISSION)("$name: the completing hit on the step of the drain", ({ mission }) => {
    const n = stepOfCompletion(mission);
    const g = startMission(mission);
    g.steps(WAIT);
    expect(g.shoot(() => g.session.getState() === "bonus", 95, { drainOn: n })).toBe(n);
    expect(counts(g)).toEqual([mission + 1, mission + 1, 0, 0]);
    expect(g.missions.getLastAward()).toBe(awardAfter(mission));
    expect([g.missions.wasPromoted(), g.missions.getRank()]).toEqual([true, 2 + mission]);
    // MISSION DONE goes on into the tally.
    expect([g.missions.getCompletionAge(), shown(g)]).toEqual([0, IDLE]);
    const awards = [0, 1, 2, 3].slice(0, mission + 1).reduce((s, i) => s + awardAfter(i), 0);
    expect(g.session.getScore()).toBe(g.paidForHits() + awards);
  });

  it.each(EACH_MISSION)("$name: the completing hit on the step of the tilt", ({ mission }) => {
    const n = stepOfCompletion(mission);
    const playWith = (nudges: number): Game => {
      const g = startMission(mission);
      const on = Array.from({ length: 4 }, (_, i) => WAIT + n - (3 - i) * NUDGE_COOLDOWN_STEPS);
      const nudgeOn = on.slice(0, nudges);
      for (let i = 1; i <= WAIT; i++) g.step({ game: { nudgeUp: nudgeOn.includes(i) } });
      const over = (): boolean => g.missions.getMission() === NO_MISSION;
      expect(g.shoot(over, 95, { nudgeOn: nudgeOn.map((at) => at - WAIT) })).toBe(n);
      return g;
    };
    const g = playWith(4);
    expect(g.session.getState()).toBe("tilted");
    expect(counts(g)).toEqual([mission + 1, mission, 1, 0]);
    expect(g.missions.getRank()).toBe(1 + mission);
    const score = g.session.getScore();
    g.steps(100); // a plate may turn on, but pays nothing
    expect(g.session.getScore()).toBe(score);
    expect(counts(g)).toEqual([mission + 1, mission, 1, 0]);
    // The same steps without the last nudge complete it there.
    const without = playWith(3);
    expect(without.session.getState()).toBe("playing");
    expect(counts(without)).toEqual([mission + 1, mission + 1, 0, 0]);
  });
});

/** One step in which the ball is saved: kicked by the post, or brought back to the plunger. */
function save(g: Game, how: "post" | "plunger"): void {
  const { session, world } = g;
  if (how === "post") {
    world.hits.push(madeUpHit("post", 610, { x: 1.45, y: 5 }, session.activeBallId));
  } else g.drain();
  g.step();
  expect([session.getSaveCount(), session.getState()]).toEqual([1, "playing"]);
  expect(session.getReserveCount()).toBe(how === "post" ? 0 : 1);
}

describe.each(SWITCH)("a ball save ends nothing (10 D-13), $rules", (row) => {
  beforeEach(() => void (lockRules = row.lockRules));

  it.each(
    EACH_MISSION.flatMap((row) => (["post", "plunger"] as const).map((how) => ({ ...row, how }))),
  )("$name: saved by the $how, it goes on with its hits and its time", ({ mission, how }) => {
    const g = startMission(mission, 100_000);
    const before = shown(g);
    save(g, how);
    // One step passed on the clock before the save, at the top of its step.
    expect(shown(g)).toMatchObject({ ...before, stepsLeft: before.stepsLeft - 1 });
    if (how === "plunger") {
      g.steps(300);
      expect(g.missions.getStepsLeft()).toBe(before.stepsLeft - 1);
    }
    g.catchBall();
    g.sendOff();
    g.shoot(() => g.missions.getMission() === NO_MISSION, 95);
    expect(counts(g)).toEqual([mission + 1, mission + 1, 0, 0]);
  });
});

describe("the controls: a wiring that breaks one rule gets the wrong result", () => {
  beforeEach(() => void (lockRules = false));

  it("control: missions that hear a step's switches after session.service() lose the completion on the drain", () => {
    const n = stepOfCompletion(0);
    const g = startMission(0);
    const { missions, session } = g;
    const hear = missions.onSwitch.bind(missions);
    const service = session.service.bind(session);
    const late: SwitchKind[] = [];
    missions.onSwitch = (kind) => void late.push(kind);
    session.service = () => {
      service();
      for (const kind of late.splice(0)) hear(kind);
    };
    g.steps(WAIT);
    g.shoot(() => session.getState() === "bonus", 95, { drainOn: n });
    expect(counts(g)).toEqual([1, 0, 1, 0]);
    expect(missions.getRank()).toBe(1);
  });

  it("control: a clock that does not ask the session runs during a hold", () => {
    const g = startMission(0);
    const tick = g.missions.tick.bind(g.missions);
    g.missions.tick = () => tick(true);
    g.catchBall();
    const left = g.missions.getStepsLeft();
    g.steps(100);
    expect(g.targets.isHolding()).toBe(true);
    expect(g.missions.getStepsLeft()).toBe(left - 100);
  });

  it("control: missions that end on a re-serve lose their hits to a ball save", () => {
    const g = startMission(0, 100_000);
    expect(g.missions.getProgress()).toBe(9);
    g.missions.onReServe = () => g.missions.onBallLost();
    save(g, "plunger");
    expect(shown(g)).toEqual(IDLE);
    expect(g.missions.getFailCount()).toBe(1);
  });
});
