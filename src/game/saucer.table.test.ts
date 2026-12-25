import { afterAll, describe, expect, it } from "vitest";

import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
} from "../harness/compose-game";
import type { InputEdges } from "../input/flipper-input";
import type { GameEdges } from "../input/game-input";
import { BALL_RADIUS_M, FIXED_DT, ballMass } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallState, CollisionEvent, Vec2 } from "../physics/types";
import { RESERVED_SPACE, SAUCER_RADIUS_M } from "../table/spec";
import type { GameSessionOptions } from "./game-session";
import {
  BANK_RESET_STEPS,
  KICKBACK_GRACE_STEPS,
  NUDGE_COOLDOWN_STEPS,
  SAUCER_EJECT_SPEED,
} from "./tuning";

/**
 * A held ball against everything that can happen meanwhile (plan 09-17, SCOOP-01, D-19,
 * T-09-27, T-09-53). A ball in the saucer cannot react, so the game depends on the countdown
 * alone. Each row plays the game of main.ts (`composeGame`) on the shipped table, lets one
 * event fall on one step of the hold, and expects the ball to leave on its step all the same:
 * step 180 when the catch starts a mission (10 D-05), and step 120 without the mission rules,
 * as in Phase 9.
 *
 * The test keeps the ball just above the cup until step `CATCH`, so that every row knows
 * where its steps are, also those before the catch. Hold step `k` is session step `CATCH + k`.
 *
 * Teeth: the control services the targets only while the game is live, and a tilt with a held
 * ball then never ends.
 */

const CUP = { ...RESERVED_SPACE.saucer.center, radius: SAUCER_RADIUS_M };
/** Serve point: 1 cm outside the capture radius, right above the cup. */
const ABOVE: Vec2 = { x: CUP.x, y: CUP.y - CUP.radius - 0.01 };
/** How fast the test lets the ball go (m/s): far enough in one step to be caught in it. */
const DROP_SPEED = 2;
/** Session step of the catch: later than the longest lead of an event, 239 steps (the grace). */
const CATCH = 260;
/** Length of the hold in steps, written out: a changed SAUCER_HOLD_STEPS has to show here. */
const HOLD = 120;
/** The same for a catch that starts a mission, MISSION_START_HOLD_STEPS. */
const MISSION_HOLD = 180;
/** The clock of a mission in steps, which stands still for the whole hold. */
const CLOCK = 4800;
/** Cap from a tilt to the next serve or game over (plan 09-17). */
const TILT_CAP = 1200;
/** Steps the control runs after the tilt. */
const CONTROL_STEPS = 5000;
/** Nudges `NUDGE_COOLDOWN_STEPS` apart: the fourth tilts (tuning.ts worked numbers). */
const TILT_NUDGES = 4;
/** Steps a bat gets to rise. A raise takes about 3. */
const RAISE_STEPS = 5;

/** The real table, which can also report hits that no ball made. */
class TableWithHits extends PlanckWorld {
  readonly hits: CollisionEvent[] = [];

  override drainEvents(): readonly CollisionEvent[] {
    return [...super.drainEvents(), ...this.hits.splice(0)];
  }
}

/** A hit at 5 m/s on the front of drop target `id`. */
function hitOn(id: number): CollisionEvent {
  const point = { x: 0.07, y: 2.28 + (id - 720) * 0.23 };
  return {
    type: "ball-wall",
    ballId: 0,
    elementKind: "target",
    elementId: id,
    point,
    center: { x: point.x + BALL_RADIUS_M, y: point.y },
    normalImpulse: 5 * ballMass(BALL_RADIUS_M),
  };
}

interface Keys {
  readonly flippers?: Partial<InputEdges>;
  readonly game?: Partial<GameEdges>;
}

/**
 * A game that serves above the cup. The first ball stays there until `drop()`. With
 * `missionRules` false it is the game of Phase 9.
 */
function makeGame(options: GameSessionOptions = {}, missionRules = true) {
  const world = new TableWithHits();
  const game = composeGame(world, {
    spawn: ABOVE,
    session: { ballSaveSteps: 0, ...options },
    missionRules,
  });
  const { session, targets, missions } = game;

  const before = (keys: Keys): void =>
    game.beforeStep({ ...NO_FLIPPER_EDGES, ...keys.flippers }, NO_PLUNGER_EDGES, false, {
      ...NO_GAME_EDGES,
      ...keys.game,
    });
  const after = (): void => {
    world.step(FIXED_DT);
    game.afterStep();
  };
  const step = (keys: Keys = {}): void => {
    before(keys);
    after();
  };
  const ball = (): BallState => {
    const b = world.getBalls()[0];
    if (!b) throw new Error("no ball on the table");
    return b;
  };
  /** The current hold step: 0 at the end of the step of the catch. */
  const holdStep = (): number => session.getStep() - CATCH;
  /** Step until `done()`. Throws after `cap` steps. Returns the steps it took. */
  const until = (done: () => boolean, cap: number, what: string): number => {
    let n = 0;
    for (; !done(); n++) {
      if (n >= cap) throw new Error(`${what}: not within ${cap} steps (${session.getState()})`);
      step();
    }
    return n;
  };

  before({ game: { start: true } });
  world.holdBall(session.activeBallId, ABOVE.x, ABOVE.y);
  after();
  return {
    world,
    session,
    targets,
    missions,
    /** How long the first catch holds the ball, if it comes before a tilt. */
    hold: missionRules ? MISSION_HOLD : HOLD,
    step,
    ball,
    holdStep,
    until,
    drop: () => world.releaseBall(ball().id, 0, DROP_SPEED),
  };
}
type Game = ReturnType<typeof makeGame>;

/** Nudge until the table tilts. */
function tilt(g: Game): void {
  for (let n = 0; g.session.getState() === "playing"; n++) {
    if (n >= TILT_NUDGES * NUDGE_COOLDOWN_STEPS) throw new Error("no tilt");
    g.step({ game: { nudgeLeft: true } });
  }
  expect(g.session.getState()).toBe("tilted");
}

/** Hold the ball where it is, outside the rules: for the session it stays in play. */
function park(g: Game): void {
  const { id, x, y } = g.ball();
  g.world.holdBall(id, x, y);
}

/** Whether both bats stand well above their rest. */
const batsUp = (g: Game): boolean =>
  g.world.getFlippers().every((f) => Math.abs(f.angle - f.restLimitAngle) > 0.5);

interface Event {
  readonly name: string;
  /** What the whole hold pays, the catch (2,500) included. */
  readonly points: number;
  /** Session options for the event on hold step `m`. */
  readonly options?: (m: number) => GameSessionOptions;
  /** Keys that go down or up at the top of hold step `k`. */
  readonly keys?: (k: number, m: number) => Keys;
  /** Something other than a key, right after hold step `k`. */
  readonly after?: (g: Game, k: number, m: number) => void;
  /** What has to hold at the end of hold step `k`, from 0 to the eject and `watchedAfter()` more. */
  readonly check: (g: Game, k: number, m: number) => void;
}

/** Steps watched after the eject, unless the table is tilted: a few more than the hold had. */
const watchedAfter = (g: Game): number => g.hold + 5;

const EVENTS: readonly Event[] = [
  {
    name: "nothing",
    points: 2500,
    check: (g) => expect(g.session.getState()).toBe("playing"),
  },
  {
    name: "tilt by four nudges, the last one",
    points: 2500,
    keys: (k, m) => {
      const early = (m - k) / NUDGE_COOLDOWN_STEPS;
      return { game: { nudgeLeft: Number.isInteger(early) && early >= 0 && early < TILT_NUDGES } };
    },
    check: (g, k, m) => expect(g.session.getState()).toBe(k < m ? "playing" : "tilted"),
  },
  {
    name: "one nudge",
    points: 2500,
    keys: (k, m) => ({ game: { nudgeUp: k === m } }),
    check: (g, k, m) => {
      expect(g.session.getNudgeCount()).toBe(k < m ? 0 : 1);
      if (k === m) expect(g.session.getTiltLevel()).toBeGreaterThan(0);
      expect(g.session.getState()).toBe("playing");
    },
  },
  {
    name: "start key",
    points: 2500,
    keys: (k, m) => ({ game: { start: k === m } }),
    check: (g) => {
      expect(g.session.getState()).toBe("playing");
      expect(g.session.getBall()).toBe(1);
      expect(g.session.getBallCount()).toBe(1);
    },
  },
  {
    name: "both bats pressed and released",
    points: 2500,
    keys: (k, m) => ({
      flippers: {
        leftPress: k === m,
        rightPress: k === m,
        leftRelease: k === m + RAISE_STEPS + 1,
        rightRelease: k === m + RAISE_STEPS + 1,
      },
    }),
    check: (g, k, m) => {
      if (k === m - 1 || k === m + 30) expect(batsUp(g), "bats down").toBe(false);
      if (k === m + RAISE_STEPS) expect(batsUp(g), "bats up").toBe(true);
    },
  },
  {
    name: "both bats held",
    points: 2500,
    keys: (k, m) => ({ flippers: { leftPress: k === m, rightPress: k === m } }),
    check: (g, k, m) => {
      if (k >= m + RAISE_STEPS) expect(batsUp(g), "bats up").toBe(true);
    },
  },
  {
    // Without the pause the save would run out on hold step m.
    name: "ball save with as many steps left",
    points: 2500,
    // From step 125 after the eject on the test holds the ball where it is, or the center post
    // would spend the save.
    options: (m) => ({ ballSaveSteps: CATCH - 1 + m }),
    after: (g, k) => {
      if (k !== g.hold + 125) return;
      park(g);
    },
    check: (g, k, m) => expect(g.session.getSaveLampPhase()).toBe(k - g.hold < m ? "blink" : "off"),
  },
  {
    // The post's kick 240 steps before hold step m, so that its grace would end there.
    name: "kickback grace with as many steps left",
    points: 2500,
    options: () => ({ ballSaveSteps: CATCH }),
    after: (g, k, m) => {
      if (k !== m - KICKBACK_GRACE_STEPS) return;
      expect(g.session.trySave(g.session.activeBallId)).toBe(true);
    },
    check: (g, k, m) =>
      expect(g.session.getSaveLampPhase()).toBe(k - g.hold <= m ? "blink" : "off"),
  },
  {
    // Three targets in one step pay 26,500. The bank rises 90 steps later, on hold step m.
    name: "bank that rises",
    points: 2500 + 26_500,
    after: (g, k, m) => {
      // Heard in the next step.
      if (k === m - BANK_RESET_STEPS - 1) g.world.hits.push(...[720, 721, 722].map(hitOn));
    },
    check: (g, k, m) => {
      const up = k < m - BANK_RESET_STEPS || k >= m;
      for (const id of [720, 721, 722]) expect(g.targets.isTargetUp(id)).toBe(up);
    },
  },
];

/** The first step, the two around the warning (after 60 steps), and the last two. */
const MOMENTS = [1, 59, 60, 119, 120] as const;
/** The same steps for a mission start, whose warning comes on step 120, and its last two. */
const MISSION_MOMENTS = [...MOMENTS, 179, 180] as const;

/** Play up to the end of the step of the catch, then the hold up to the eject. */
function playHold(event: Event, m: number, missionRules: boolean): Game {
  const g = makeGame(event.options?.(m), missionRules);
  const { hold } = g;
  while (g.holdStep() < hold) {
    const k = g.holdStep() + 1;
    if (k === 0) {
      expect(g.targets.getCatchCount()).toBe(0);
      g.drop();
    }
    g.step(event.keys?.(k, m));
    event.after?.(g, k, m);
    if (k < 0) continue;
    const { x, y, vx, vy } = g.ball();
    const speed = k === hold ? -SAUCER_EJECT_SPEED : 0;
    expect([x, y, vx, vy], `hold step ${k}`).toEqual([CUP.x, CUP.y, speed, 0]);
    expect(g.targets.getHoldLeft(), `hold step ${k}`).toBe(hold - k);
    expect(g.targets.getEjectCount(), `hold step ${k}`).toBe(k === hold ? 1 : 0);
    expect(g.targets.getWarnCount(), `hold step ${k}`).toBe(k >= hold - 60 ? 1 : 0);
    const clock = missionRules && g.session.getState() === "playing" ? CLOCK : 0;
    expect(g.missions.getStepsLeft(), `hold step ${k}`).toBe(clock);
    event.check(g, k, m);
  }
  expect(g.targets.getCatchCount()).toBe(1);
  expect(g.missions.getStartCount()).toBe(missionRules ? 1 : 0);
  expect(g.session.getScore()).toBe(event.points);
  return g;
}

describe.each([
  { catches: "without the mission rules", missionRules: false, hold: HOLD, moments: MOMENTS },
  {
    catches: "that starts a mission",
    missionRules: true,
    hold: MISSION_HOLD,
    moments: MISSION_MOMENTS,
  },
])(
  "a catch $catches: a held ball against every event at every moment (09-17, 10 D-05, SCOOP-01, T-09-27)",
  ({ catches, missionRules, hold, moments }) => {
    /** What ran, printed at the end. */
    const ran = new Map<string, number[]>();
    /** Steps from a tilt to the next serve, by the hold step of the tilt. */
    const toServe = new Map<number, number>();

    afterAll(() => {
      const rows = [...ran.values()].flat().length;
      console.info(
        [
          `[saucer-table] a catch ${catches}: ${rows} rows, every ball sent off on hold step ${hold}:`,
          ...[...ran].map(([name, steps]) => `  ${name} on hold step ${steps.join(", ")}`),
        ].join("\n"),
      );
      const times = [...toServe].map(([m, n]) => `${n} (tilt on ${m})`).join(", ");
      const longest = Math.max(...toServe.values());
      console.info(
        `[saucer-table] a catch ${catches}: longest from a tilt with a held ball to the next serve: ${longest} steps, ${(longest * FIXED_DT).toFixed(2)} s; all: ${times}`,
      );
    });

    const rows = EVENTS.flatMap((event) => moments.map((m) => ({ name: event.name, m, event })));

    it("has a row for every event on every moment", () => {
      expect(rows.length).toBeGreaterThanOrEqual(9 * moments.length);
    });

    it.each(rows)("$name on hold step $m", ({ name, m, event }) => {
      const g = playHold(event, m, missionRules);
      if (g.session.getState() === "tilted") {
        const id = g.session.activeBallId;
        const since = hold - m;
        const n = g.until(() => g.session.getState() === "playing", TILT_CAP - since, "next serve");
        toServe.set(m, since + n);
        expect(g.session.getBall()).toBe(2);
        expect(g.session.activeBallId).not.toBe(id);
        expect(g.session.getGiveUpCount()).toBe(0);
        expect(g.session.getScore()).toBe(event.points);
      } else {
        for (let k = hold + 1; k <= hold + watchedAfter(g); k++) {
          g.step(event.keys?.(k, m));
          event.after?.(g, k, m);
          event.check(g, k, m);
          if (k === hold + 40) {
            const { x, y } = g.ball();
            expect(Math.hypot(x - CUP.x, y - CUP.y)).toBeGreaterThan(CUP.radius + BALL_RADIUS_M);
          }
        }
        expect(g.targets.getCatchCount()).toBe(1);
      }
      ran.set(name, [...(ran.get(name) ?? []), m]);
    });
  },
);

describe("a tilt and a held ball always end (09-17, D-19)", () => {
  it("a ball that falls in after the tilt is held and sent off without points, and drains", () => {
    const g = makeGame();
    tilt(g);
    g.drop();
    g.step();
    expect(g.targets.isHolding()).toBe(true);
    for (let k = 1; k < HOLD; k++) g.step();
    expect(g.targets.getEjectCount()).toBe(0);
    g.step();
    expect(g.targets.getEjectCount()).toBe(1);
    const drains = g.session.getDrainCount();
    g.until(() => g.session.getState() === "playing", TILT_CAP, "next serve");
    expect(g.session.getDrainCount()).toBe(drains + 1);
    expect(g.session.getBall()).toBe(2);
    expect(g.session.getScore()).toBe(0);
  });

  it("control: with the targets serviced only while the game is live, a tilt never ends", () => {
    const g = makeGame();
    const service = g.targets.service.bind(g.targets);
    g.targets.service = () => {
      if (g.session.isLive()) service();
    };
    g.drop();
    g.step();
    expect(g.targets.isHolding()).toBe(true);
    tilt(g);
    for (let i = 0; i < CONTROL_STEPS; i++) g.step();
    expect(g.session.getState()).toBe("tilted");
    expect(g.targets.isHolding()).toBe(true);
    expect(g.targets.getEjectCount()).toBe(0);
    expect([g.ball().x, g.ball().y]).toEqual([CUP.x, CUP.y]);
    console.info(`[saucer-table] control: still tilted after ${CONTROL_STEPS} steps`);
  });

  it("a tilt with the third ball in the cup ends the game, and the next game starts clean", () => {
    const g = makeGame();
    const { session, targets } = g;
    g.drop();
    // Balls 1 and 2 fall in, come out and drain. Later balls fall in on their own.
    g.until(() => session.getBall() === 3 && targets.isHolding(), 6000, "third ball in the cup");
    tilt(g);
    expect(targets.isHolding()).toBe(true);
    const score = session.getScore();
    g.until(() => session.getState() === "game-over", TILT_CAP, "game over");
    expect(session.getScore()).toBe(score);
    expect(targets.isHolding()).toBe(false);
    expect(g.world.getBalls()).toHaveLength(0);

    const catches = targets.getCatchCount();
    g.step({ game: { start: true } });
    expect(session.getState()).toBe("playing");
    expect([session.getBall(), session.getScore(), session.getBallCount()]).toEqual([1, 0, 1]);
    expect(session.getTiltLevel()).toBe(0);
    expect(session.getBallRole(session.activeBallId)).not.toBe("held");
    expect(targets.isHolding()).toBe(false);
    // The cup works as in the first game.
    g.until(() => targets.isHolding(), 60, "catch in the new game");
    expect(targets.getCatchCount()).toBe(catches + 1);
    expect(session.getScore()).toBe(2500);
    // It starts a mission again.
    const held = g.until(() => !targets.isHolding(), MISSION_HOLD, "eject in the new game");
    expect(held).toBe(MISSION_HOLD);
  });
});

describe("only a catch that starts a mission holds longer (10 D-05, D-06)", () => {
  /** Let the ball fall in, wherever it is, and count the steps to the warning and the eject. */
  function catchAndTime(g: Game): { warn: number; eject: number } {
    const warns = g.targets.getWarnCount();
    g.world.holdBall(g.ball().id, ABOVE.x, ABOVE.y);
    g.drop();
    g.step();
    expect(g.targets.isHolding()).toBe(true);
    const warn = g.until(() => g.targets.getWarnCount() > warns, 200, "warning");
    return { warn, eject: warn + g.until(() => !g.targets.isHolding(), 200, "eject") };
  }
  /** Until the ball sent off is clear of the cup and can be caught again. */
  const letGo = (g: Game): void => {
    for (let i = 0; i < 40; i++) g.step();
  };
  const START = { warn: 120, eject: 180 };
  const PLAIN = { warn: 60, eject: 120 };

  it("a catch while a mission runs, in the grace and after it", () => {
    const g = makeGame();
    const { missions } = g;
    expect(catchAndTime(g)).toEqual(START);
    letGo(g);
    const left = missions.getStepsLeft();
    expect(left).toBe(CLOCK - 40);
    expect(catchAndTime(g)).toEqual(PLAIN);
    // One step for the fall into the cup, and none for the hold.
    expect([missions.getStepsLeft(), missions.getStartCount()]).toEqual([left - 1, 1]);
    letGo(g);
    // The clock runs down while the test holds the ball below the cup.
    park(g);
    g.until(() => missions.isInGrace(), CLOCK, "grace");
    expect(catchAndTime(g)).toEqual(START);
    expect([missions.getStartCount(), missions.getTimeOutCount()]).toEqual([2, 0]);
    letGo(g);
    park(g);
    g.until(() => missions.getTimeOutCount() === 1, CLOCK + 240, "time-out");
    expect(catchAndTime(g)).toEqual(START);
    expect(missions.getStartCount()).toBe(3);
  });

  it("a catch while tilted, and any catch without the mission rules", () => {
    const g = makeGame();
    tilt(g);
    expect(catchAndTime(g)).toEqual(PLAIN);
    expect(g.missions.getStartCount()).toBe(0);
    const old = makeGame({}, false);
    expect(catchAndTime(old)).toEqual(PLAIN);
    letGo(old);
    expect(catchAndTime(old)).toEqual(PLAIN);
  });
});
