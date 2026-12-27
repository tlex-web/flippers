import { describe, expect, it, vi } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
} from "../harness/compose-game";
import { mulberry32 } from "../harness/prng";
import { BALL_RADIUS_M, FIXED_DT, ballMass } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, BallState, CollisionEvent, Vec2 } from "../physics/types";
import { resolve } from "../table/resolve";
import {
  DROP_BANK_ELEMENTS,
  PLUNGER_REST,
  RESERVED_SPACE,
  SAUCER_RADIUS_M,
  TABLE_SPEC,
  V11_TABLE_SPEC,
  type ElementSpec,
  type TableSpec,
} from "../table/spec";
import type { GameSessionOptions, SessionTargets } from "./game-session";
import type { SwitchKind } from "./reactive-elements";
import { TableTargets, type HoldRules } from "./table-targets";
import {
  BANK_CLEARANCE_M,
  NUDGE_COOLDOWN_STEPS,
  ORBIT_POINTS,
  SAUCER_POINTS,
  SPINNER_LIT_POINTS,
  SPINNER_LIT_STEPS,
  SPINNER_POINTS,
  SPINNER_RATE_PER_SPEED,
} from "./tuning";

/**
 * TableTargets contracts (plan 09-05 Task 1, SPIN-01): a ball placed by hand crosses the
 * spinner of the shipped table, and each full turn pays, reaches the rule hook and then
 * the feedback. The plate itself is tested in spinner.test.ts, the path in
 * ball-paths.test.ts. The orbits (plan 09-06 Task 2, ORB-01) are driven the same way,
 * with bat, bumper and sling contacts on a real bus. The drop bank (plan 09-09, TARG-01)
 * gets its hits on the same bus, on the shipped table with the bank added. The saucer (plan
 * 09-16, SCOOP-01) is tested with balls placed by hand and then in the real game. What it
 * catches off a bat, and where varied ejects go, is in src/harness/saucer.test.ts (09-18).
 */

const LINE_Y = 1.6;
/** In the middle of the right orbit lane. */
const LANE_X = 2.55;

/** Height of both orbit lines. */
const ORBIT_Y = 1.75;
/** The middle of each orbit lane. */
const LANES = [
  { name: "left", id: 740, x: 0.35 },
  { name: "right", id: 741, x: LANE_X },
] as const;

type Ball = { -readonly [K in keyof BallState]: BallState[K] };

/** What the ball can touch in these cases. */
type Touched = "flipper" | "bumper" | "slingshot" | "wall";

function contact(elementKind: Touched, ballId: BallId = 0): CollisionEvent {
  return {
    type: elementKind === "flipper" ? "ball-flipper" : "ball-wall",
    ballId,
    elementKind,
    elementId: 1,
    point: { x: 0, y: 0 },
    center: { x: 0, y: 0 },
    normalImpulse: 1,
  };
}

function makeRig(table: TableSpec = TABLE_SPEC, holds?: HoldRules) {
  const elements = resolve(table);
  const balls: Ball[] = [];
  const log: (readonly unknown[])[] = [];
  const gate = {
    live: true,
    isLive: () => gate.live,
    award: (points: number) => void log.push(["award", points]),
  };
  let batch: CollisionEvent[] = [];
  let dispatching = false;
  const callsWhileDispatching: string[] = [];
  const calledWorld = (what: string): void => {
    if (dispatching) callsWhileDispatching.push(what);
  };
  const router = new CollisionRouter({ drainEvents: () => batch });
  // Stands for the reactive elements, which hear the bus first: a bumper or sling hit
  // reaches the targets through the session, inside the same event.
  router.register(({ elementKind: kind, elementId, ballId }) => {
    if (kind === "bumper" || kind === "slingshot") session.onSwitch(kind, elementId, ballId);
  });
  /** What the feedback heard of a dropped target, and what was written down just before. */
  const struck: { hit: readonly number[]; after: readonly unknown[] | undefined }[] = [];
  /** Each switch the rule hook heard of, with the ball that made it (11 D-31). */
  const makers: (readonly [SwitchKind, number, BallId])[] = [];
  const targets = new TableTargets(
    {
      getElements: () => elements,
      getBalls: () => {
        calledWorld("getBalls");
        return balls;
      },
      setElementEnabled: (id, on) => {
        calledWorld("setElementEnabled");
        log.push(["enabled", id, on]);
      },
      // As the adapter does it: the snapshot shows the new place and speed at once.
      holdBall: (id, x, y) => {
        calledWorld("holdBall");
        log.push(["hold", id, x, y]);
        place(x, y, 0, 0, id);
      },
      releaseBall: (id, vx, vy) => {
        calledWorld("releaseBall");
        log.push(["release", id, vx, vy]);
        const b = balls.find((ball) => ball.id === id);
        if (b) place(b.x, b.y, vx, vy, id);
      },
    },
    router,
    gate,
    {
      onSwitch: (kind, id, bank, ballId) => {
        log.push(["switch", kind, id, bank]);
        makers.push([kind, id, ballId]);
      },
      trySave: () => false,
      onHold: (id) => void log.push(["onHold", id]),
      onRelease: (id) => void log.push(["onRelease", id]),
    },
    {
      onSpin: (id, rate, lit) => void log.push(["spin", id, rate, lit]),
      onOrbit: (id) => void log.push(["orbit", id]),
      onTarget: (...hit) => void struck.push({ hit, after: log.at(-1) }),
    },
    holds,
  );
  /** The same rules, as the session calls them. */
  const session: SessionTargets = targets;
  /** One bus batch: the ball touches these, in this order. */
  const touch = (...kinds: Touched[]): void => send(...kinds.map((kind) => contact(kind)));
  /** One bus batch of these events, in this order. */
  const send = (...events: CollisionEvent[]): void => {
    batch = events;
    dispatching = true;
    router.dispatch();
    dispatching = false;
    batch = [];
  };
  /** Put ball `id` at (x, y) with the speed (vx, vy), for the next service. */
  const place = (x: number, y: number, vx: number, vy: number, id = 0): void => {
    const next: Ball = { id, x, y, vx, vy, radius: 0.1, angle: 0 };
    const at = balls.findIndex((b) => b.id === id);
    if (at >= 0) balls[at] = next;
    else balls.push(next);
  };
  /** Take ball `id` over the line at `speed` m/s, downward unless `up`. Two steps. */
  const pass = (speed: number, up = false, x = LANE_X, id = 0): void => {
    const side = up ? 0.05 : -0.05;
    const vy = up ? -speed : speed;
    place(x, LINE_Y + side, 0, vy, id);
    targets.service();
    place(x, LINE_Y - side, 0, vy, id);
    targets.service();
  };
  const run = (steps: number): void => {
    for (let i = 0; i < steps; i++) targets.service();
  };
  const paid = (): number => log.filter(([what]) => what === "award").length;
  /** Put the ball just below the orbit line (above it for `down`), then take it across. */
  const orbit = (x: number, down = false, between: () => void = () => {}): void => {
    const side = down ? -0.04 : 0.04;
    // Over the middle of the table, at the same height, so that the way to the starting place
    // crosses no line: a ball that left the table would lose its bat touch (11 D-31).
    place(1.45, ORBIT_Y + side, 0, 0);
    targets.service();
    place(x, ORBIT_Y + side, 0, down ? 5 : -5);
    targets.service();
    between();
    place(x, ORBIT_Y - side, 0, down ? 5 : -5);
    targets.service();
  };
  return {
    targets,
    session,
    balls,
    log,
    makers,
    struck,
    gate,
    callsWhileDispatching,
    touch,
    send,
    place,
    pass,
    orbit,
    run,
    paid,
  };
}

/** Longer than any spin and its settling. */
const TO_REST = 300;

describe("TableTargets: the spinner of the shipped table (SPIN-01)", () => {
  it.each([
    ["down", false],
    ["up", true],
  ] as const)("a ball going %s at 7 m/s turns it 6 times, 100 points each", (_name, up) => {
    const rig = makeRig();
    rig.pass(7, up);
    expect(rig.targets.isSpinnerMoving()).toBe(true);
    rig.run(TO_REST);
    expect(rig.log.filter(([what]) => what === "award")).toEqual(
      Array.from({ length: 6 }, () => ["award", 100]),
    );
    expect(rig.targets.getSpinCount()).toBe(6);
    expect(rig.targets.isSpinnerMoving()).toBe(false);
    expect(rig.targets.getSpinnerRate()).toBe(0);
    expect(rig.targets.getSpinnerAngle()).toBe(6.5);
    expect(rig.targets.getPreviousSpinnerAngle()).toBe(6.5);
  });

  it("each turn pays first, then reaches the rule hook, then the feedback with its rate", () => {
    const rig = makeRig();
    rig.pass(13);
    rig.run(TO_REST);
    expect(rig.log).toHaveLength(12 * 3);
    let last = Infinity;
    for (let i = 0; i < rig.log.length; i += 3) {
      const [award, sw, spin] = rig.log.slice(i, i + 3);
      expect(award).toEqual(["award", SPINNER_POINTS]);
      expect(sw).toEqual(["switch", "spinner", 730, false]);
      expect(spin).toEqual(["spin", 730, expect.any(Number), false]);
      const rate = spin?.[2] as number;
      expect(rate).toBeGreaterThan(0.79);
      expect(rate).toBeLessThan(last);
      last = rate;
    }
  });

  it("uses the whole speed of the ball, not only its way down the table", () => {
    const rig = makeRig();
    rig.place(2.5, 1.55, 3, 4);
    rig.targets.service();
    rig.place(2.55, 1.65, 3, 4);
    rig.targets.service();
    // One step after the crossing: the rate has decayed once.
    expect(rig.targets.getSpinnerRate()).toBeCloseTo(SPINNER_RATE_PER_SPEED * 5 * 0.988, 12);
  });

  it.each([
    [2.19, 0],
    [2.21, 6],
    [2.94, 6],
    [2.96, 0],
  ])("at x %d a pass gives %d turns", (x, turns) => {
    const rig = makeRig();
    rig.pass(7, false, x);
    rig.run(TO_REST);
    expect(rig.paid()).toBe(turns);
  });

  it("a ball that stops exactly on the line and rolls on turns it once", () => {
    const rig = makeRig();
    rig.place(LANE_X, 1.55, 0, 7);
    rig.targets.service();
    rig.place(LANE_X, LINE_Y, 0, 7);
    rig.targets.service();
    const rate = rig.targets.getSpinnerRate();
    rig.place(LANE_X, 1.65, 0, 7);
    rig.targets.service();
    // A second crossing would have put the rate back up.
    expect(rig.targets.getSpinnerRate()).toBe(rate * 0.988);
  });

  it("a pass too slow for 0.8 turns per second gives no turn and no points", () => {
    const rig = makeRig();
    rig.pass(0.5);
    rig.run(TO_REST);
    expect(rig.log).toEqual([]);
    expect(rig.targets.getSpinnerAngle()).toBe(0.5);
  });

  it("a new ball id counts no crossing on its first step", () => {
    const rig = makeRig();
    rig.place(LANE_X, 1.55, 0, 7, 0);
    rig.targets.service();
    rig.balls.length = 0;
    rig.place(LANE_X, 1.65, 0, 7, 1);
    rig.targets.service();
    expect(rig.targets.isSpinnerMoving()).toBe(false);
  });

  it("two balls in one step turn it at the rate of the faster one", () => {
    const rig = makeRig();
    rig.place(2.4, 1.55, 0, 3, 0);
    rig.place(2.7, 1.55, 0, 9, 1);
    rig.targets.service();
    rig.place(2.4, 1.65, 0, 3, 0);
    rig.place(2.7, 1.65, 0, 9, 1);
    rig.targets.service();
    expect(rig.targets.getSpinnerRate()).toBeCloseTo(SPINNER_RATE_PER_SPEED * 9 * 0.988, 12);
  });
});

describe("TableTargets: turns left over from a lost ball (R1-WR-01)", () => {
  it("a serve ends their pay, and the next crossing pays again", () => {
    const rig = makeRig();
    rig.pass(13);
    rig.run(30);
    rig.session.onBallLost();
    rig.gate.live = false;
    rig.run(3);
    rig.gate.live = true;
    rig.session.onServe();
    rig.log.length = 0;
    const turns = rig.targets.getSpinCount();
    rig.run(TO_REST);
    expect(rig.log).toEqual([]);
    // The plate itself went on turning, so there was something not to pay.
    expect(rig.targets.getSpinCount()).toBeGreaterThan(turns);
    rig.pass(7);
    rig.run(TO_REST);
    expect(rig.paid()).toBe(6);
  });

  it("a pass too slow to turn the plate does not bring the pay back", () => {
    const rig = makeRig();
    rig.pass(13);
    rig.run(30);
    rig.session.onServe();
    rig.log.length = 0;
    rig.pass(0.5);
    rig.run(TO_REST);
    expect(rig.log).toEqual([]);
  });

  it("in a real game: spin, drain, tally skipped, and ball 2 starts without points", () => {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const game = composeGame(world, { session: { ballSaveSteps: 0 } });
    const { session, targets } = game;
    const step = (start = false, leftPress = false): void => {
      const flips = { ...NO_FLIPPER_EDGES, leftPress };
      game.beforeStep(flips, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, start });
      world.step(FIXED_DT);
      game.afterStep();
    };
    step(true);
    const id = session.activeBallId;
    const put = (x: number, y: number, vy: number): void => {
      world.holdBall(id, x, y);
      world.releaseBall(id, 0, vy);
    };
    put(LANE_X, LINE_Y - 0.15, 13);
    for (let i = 0; i < 6; i++) step();
    put(1.45, 5.75, 0); // right above the drain
    for (let i = 0; session.getState() === "playing"; i++) {
      if (i >= 120) throw new Error("the ball did not drain");
      step();
    }
    expect(session.getScore()).toBeGreaterThan(0);
    expect(targets.isSpinnerMoving()).toBe(true);
    step(false, true);
    expect([session.getState(), session.getBall()]).toEqual(["playing", 2]);
    const score = session.getScore();
    const turns = targets.getSpinCount();
    for (let i = 0; i < TO_REST; i++) step();
    expect(targets.getSpinCount()).toBeGreaterThan(turns);
    expect(session.getScore()).toBe(score);
  });
});

describe("TableTargets: an inlane lights the spinner (09-06, COMBO-01, D-09, D-10)", () => {
  it("either inlane lights it, and no other switch does", () => {
    for (const id of [500, 501]) {
      const rig = makeRig();
      expect(rig.targets.getSpinnerLampPhase()).toBe("off");
      rig.session.onSwitch("lane", id, 0);
      rig.run(1);
      expect(rig.targets.getSpinnerLampPhase(), `inlane ${id}`).toBe("steady");
    }
    const rig = makeRig();
    const others = [
      "bumper",
      "slingshot",
      "rollover",
      "target",
      "spinner",
      "orbit",
      "saucer",
    ] as const;
    for (const kind of others) rig.session.onSwitch(kind, 1, 0);
    rig.run(1);
    expect(rig.targets.getSpinnerLampPhase()).toBe("off");
  });

  it("a turn while lit pays 1,000 and tells the feedback so", () => {
    expect(SPINNER_LIT_POINTS).toBe(1000);
    const rig = makeRig();
    rig.session.onSwitch("lane", 500, 0);
    rig.pass(7);
    rig.run(TO_REST);
    expect(rig.log).toHaveLength(6 * 3);
    for (let i = 0; i < rig.log.length; i += 3) {
      expect(rig.log.slice(i, i + 3)).toEqual([
        ["award", 1000],
        ["switch", "spinner", 730, false],
        ["spin", 730, expect.any(Number), true],
      ]);
    }
  });

  it("a turn on lit step 720 pays 1,000, and one on step 721 pays 100", () => {
    /** Slow enough for exactly one turn (D-08). */
    const ONE_TURN = 1.6;
    // Steps from the one before the crossing to the one of the turn, both included.
    const probe = makeRig();
    probe.pass(ONE_TURN);
    let toTurn = 2;
    for (; probe.paid() === 0 && toTurn < TO_REST; toTurn++) probe.run(1);
    expect(probe.paid()).toBe(1);

    for (const [turnOn, points] of [
      [SPINNER_LIT_STEPS, 1000],
      [SPINNER_LIT_STEPS + 1, 100],
    ] as const) {
      const rig = makeRig();
      rig.session.onSwitch("lane", 500, 0);
      rig.run(turnOn - toTurn);
      rig.pass(ONE_TURN);
      rig.run(toTurn - 2);
      expect(rig.log[0], `turn on step ${turnOn}`).toEqual(["award", points]);
      expect(rig.log).toHaveLength(3);
      // The lamp at the end of that step says what the turn paid.
      expect(rig.targets.getSpinnerLampPhase()).toBe(points === 1000 ? "blink" : "off");
    }
  });

  it.each(["onBallLost", "onTilt"] as const)("%s puts it out at once", (end) => {
    const rig = makeRig();
    rig.session.onSwitch("lane", 501, 0);
    rig.run(5);
    rig.session[end]();
    expect(rig.targets.getSpinnerLampPhase()).toBe("off");
    rig.pass(7);
    rig.run(TO_REST);
    expect(rig.log[0]).toEqual(["award", SPINNER_POINTS]);
  });
});

describe("TableTargets: orbit shots (09-06, ORB-01, D-11)", () => {
  describe.each(LANES)("the $name lane", ({ id, x }) => {
    /** What one paid orbit writes down: points, then rule hook, then feedback. */
    const PAID = [
      ["award", 5000],
      ["switch", "orbit", id, false],
      ["orbit", id],
    ];

    it("a bat, then up through the line: 5,000, once", () => {
      expect(ORBIT_POINTS).toBe(5000);
      const rig = makeRig();
      rig.touch("flipper");
      rig.orbit(x);
      expect(rig.log).toEqual(PAID);
      rig.orbit(x);
      expect(rig.log).toEqual(PAID);
      rig.touch("flipper");
      rig.orbit(x);
      expect(rig.log).toEqual([...PAID, ...PAID]);
    });

    it.each(["bumper", "slingshot"] as const)("a %s after the bat takes it back", (kick) => {
      const rig = makeRig();
      rig.touch("flipper");
      rig.touch(kick);
      rig.orbit(x);
      expect(rig.log).toEqual([]);
      rig.touch("flipper");
      rig.touch(kick);
      rig.touch("flipper");
      rig.orbit(x);
      expect(rig.log).toEqual(PAID);
    });

    it("down through the line pays nothing and does not use up the bat touch", () => {
      const rig = makeRig();
      rig.touch("flipper");
      rig.orbit(x, true);
      expect(rig.log).toEqual([]);
      expect(rig.targets.isOrbitLit()).toBe(true);
      rig.orbit(x);
      expect(rig.log).toEqual(PAID);
    });

    it("up without a bat touch since the serve pays nothing", () => {
      const rig = makeRig();
      rig.orbit(x);
      rig.touch("wall");
      rig.orbit(x);
      rig.touch("flipper");
      rig.session.onServe();
      rig.orbit(x);
      expect(rig.log).toEqual([]);
    });

    it("while not live it pays nothing, and a tilt takes the bat touch back", () => {
      const rig = makeRig();
      rig.touch("flipper");
      rig.gate.live = false;
      rig.orbit(x);
      expect(rig.log).toEqual([]);
      rig.session.onTilt();
      rig.gate.live = true;
      expect(rig.targets.isOrbitLit()).toBe(false);
      rig.orbit(x);
      expect(rig.log).toEqual([]);
    });

    it("a bat touch in the step of the crossing counts", () => {
      const rig = makeRig();
      rig.orbit(x, false, () => rig.touch("flipper"));
      expect(rig.log).toEqual(PAID);
    });

    it("of a bat and a bumper in one batch the later one decides", () => {
      const rig = makeRig();
      rig.orbit(x, false, () => rig.touch("flipper", "bumper"));
      expect(rig.log).toEqual([]);
      rig.orbit(x, false, () => rig.touch("bumper", "flipper"));
      expect(rig.log).toEqual(PAID);
    });

    it("a new ball id has no earlier place, so its first step pays nothing", () => {
      const rig = makeRig();
      rig.place(x, ORBIT_Y + 0.04, 0, -5, 0);
      rig.targets.service();
      rig.balls.length = 0;
      rig.send(contact("flipper", 1));
      rig.place(x, ORBIT_Y - 0.04, 0, -5, 1);
      rig.targets.service();
      expect(rig.log).toEqual([]);
      expect(rig.targets.isOrbitLit()).toBe(true);
    });
  });

  it.each([
    [0.01, 740],
    [0.69, 740],
    [0.71, 0],
    [2.19, 0],
    [2.21, 741],
    [2.94, 741],
    [2.96, 0],
    [3.05, 0], // the middle of the launch chute
  ])("a bat shot that crosses at x %d pays on %d", (x, id) => {
    const rig = makeRig();
    rig.touch("flipper");
    rig.orbit(x);
    expect(rig.log.filter(([what]) => what === "orbit")).toEqual(id ? [["orbit", id]] : []);
  });

  it("no other switch takes the bat touch back", () => {
    const rig = makeRig();
    rig.touch("flipper");
    for (const kind of ["rollover", "lane", "target", "spinner", "orbit"] as const) {
      rig.session.onSwitch(kind, 1, 0);
    }
    expect(rig.targets.isOrbitLit()).toBe(true);
  });

  it("a shot up the right lane pays the orbit, and then its spins", () => {
    const rig = makeRig();
    rig.touch("flipper");
    for (const y of [1.85, 1.78, 1.7, 1.62, 1.55]) {
      rig.place(LANE_X, y, 0, -9.7);
      rig.targets.service();
    }
    rig.run(TO_REST);
    const paid = rig.log.filter(([what]) => what === "award").map(([, points]) => points);
    expect(paid).toEqual([ORBIT_POINTS, ...Array.from({ length: 9 }, () => SPINNER_POINTS)]);
  });

  it("the ball save's re-serve takes the bat touch back: the ball is on the plunger", () => {
    const rig = makeRig();
    rig.touch("flipper");
    rig.session.onReServe();
    expect(rig.targets.isOrbitLit()).toBe(false);
  });

  describe("two balls, each with a bat touch of its own (11 D-31)", () => {
    /** Balls 0 and 1 below the two orbit lines, both touched by a bat. */
    function bothBatted() {
      const rig = makeRig();
      for (const [ball, { x }] of LANES.entries()) rig.place(x, ORBIT_Y + 0.04, 0, -5, ball);
      rig.targets.service();
      rig.send(contact("flipper", 0), contact("flipper", 1));
      return rig;
    }

    it("each is paid, on one step or on two, and the lamp is lit until the last of them was", () => {
      const rig = bothBatted();
      rig.place(LANES[1].x, ORBIT_Y - 0.04, 0, -5, 1);
      rig.targets.service();
      expect([rig.targets.getOrbitCount(), rig.targets.isOrbitLit()]).toEqual([1, true]);
      rig.place(LANES[0].x, ORBIT_Y - 0.04, 0, -5, 0);
      rig.targets.service();
      expect([rig.targets.getOrbitCount(), rig.targets.isOrbitLit()]).toEqual([2, false]);
      const together = bothBatted();
      for (const [ball, { x }] of LANES.entries()) together.place(x, ORBIT_Y - 0.04, 0, -5, ball);
      together.targets.service();
      expect([together.targets.getOrbitCount(), together.targets.isOrbitLit()]).toEqual([2, false]);
    });

    it.each(["onServe", "onReServe", "onTilt"] as const)("%s takes the touch of both", (end) => {
      const rig = bothBatted();
      expect(rig.targets.isOrbitLit()).toBe(true);
      rig.session[end]();
      expect(rig.targets.isOrbitLit()).toBe(false);
    });

    it("a ball that leaves the table takes its own touch along", () => {
      const rig = bothBatted();
      rig.balls.splice(0, 1);
      rig.run(1);
      expect(rig.targets.isOrbitLit()).toBe(true);
      rig.balls.length = 0;
      rig.run(1);
      expect(rig.targets.isOrbitLit()).toBe(false);
    });
  });

  it("counts the awards, names the last lane and tells the age of the last one", () => {
    const rig = makeRig();
    const { targets } = rig;
    expect([targets.getOrbitCount(), targets.getLastOrbitId(), targets.getOrbitAge()]).toEqual([
      0, -1, -1,
    ]);
    rig.run(3);
    expect(targets.getOrbitAge()).toBe(-1);
    rig.touch("flipper");
    rig.orbit(0.35);
    // 0 at the end of the award's own step, then one more per step.
    expect([targets.getOrbitCount(), targets.getLastOrbitId(), targets.getOrbitAge()]).toEqual([
      1, 740, 0,
    ]);
    rig.run(7);
    expect(targets.getOrbitAge()).toBe(7);
    rig.touch("flipper");
    rig.orbit(LANE_X);
    expect([targets.getOrbitCount(), targets.getLastOrbitId(), targets.getOrbitAge()]).toEqual([
      2, 741, 0,
    ]);
    rig.session.onReServe(); // the same ball
    rig.run(1);
    expect(targets.getOrbitAge()).toBe(1);
    rig.session.onBallLost();
    expect(targets.getOrbitAge()).toBe(-1);
    rig.run(1);
    expect(targets.getOrbitAge()).toBe(-1);
    expect(targets.getOrbitCount()).toBe(2);
  });

  it("isOrbitLit() right before a pass says whether it pays, in 200 seeded sequences", () => {
    let paidPasses = 0;
    let unpaidPasses = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const next = mulberry32(seed);
      const rig = makeRig();
      /** D-11 in the words of this test: a bat touch with nothing after it that ends it. */
      let expected = false;
      for (let n = 0; n < 40; n++) {
        const where = `seed ${seed}, action ${n}`;
        const roll = next();
        if (roll < 0.3) {
          rig.touch("flipper");
          expected = rig.gate.live;
        } else if (roll < 0.4) {
          rig.touch(next() < 0.5 ? "bumper" : "slingshot");
          expected = false;
        } else if (roll < 0.48) {
          rig.gate.live = true;
          rig.session.onServe();
          expected = false;
        } else if (roll < 0.52) {
          rig.gate.live = false;
          rig.session.onTilt();
          expected = false;
        } else {
          const before = rig.paid();
          const { x } = LANES[next() < 0.5 ? 0 : 1];
          const down = next() < 0.25;
          let lit = false;
          rig.orbit(x, down, () => {
            lit = rig.targets.isOrbitLit();
          });
          const paid = rig.paid() - before;
          expect(lit, where).toBe(expected);
          expect(paid, where).toBe(lit && !down ? 1 : 0);
          if (paid) {
            paidPasses++;
            expected = false;
          } else unpaidPasses++;
        }
        expect(rig.targets.isOrbitLit(), where).toBe(expected);
      }
    }
    expect(paidPasses).toBeGreaterThan(200);
    expect(unpaidPasses).toBeGreaterThan(200);
  });
});

describe("TableTargets: the launch chute (09-07)", () => {
  /** On the plunger. */
  const PLUNGER = [3.05, 6.3] as const;
  /** Over the open top of the chute, right of its wall and above it. */
  const OVER_THE_TOP = [3.0, 1.8] as const;

  /** Ball `id` comes up from the plunger and goes down over the line at x 2.94, 2.8 m/s. */
  function launched(rig = makeRig(), id = 0) {
    for (const [x, y] of [PLUNGER, [3.05, 2.5], [3.05, 1.0], [2.94, 1.55], [2.94, 1.65]] as const) {
      rig.place(x, y, 0, 2.8, id);
      rig.targets.service();
    }
    rig.place(...OVER_THE_TOP, 0, 2.8, id);
    return rig;
  }

  it("a launch that falls back into the chute pays none of its turns, then or later", () => {
    const rig = launched();
    rig.run(60); // long enough for a turn before the ball falls back
    expect(rig.targets.getSpinCount()).toBeGreaterThan(0);
    expect(rig.log).toEqual([]);
    rig.place(...PLUNGER, 0, 0);
    rig.run(TO_REST);
    expect(rig.targets.getSpinCount()).toBe(2);
    rig.place(2.5, 2.5, 0, 2.8);
    rig.run(TO_REST);
    expect(rig.log).toEqual([]);
  });

  it("a launch into the field pays every turn, those from before it was clear of the chute too", () => {
    const rig = launched();
    rig.run(60);
    expect(rig.targets.getSpinCount()).toBe(1);
    expect(rig.log).toEqual([]);
    rig.place(2.7, 2.0, 0, 2.8);
    rig.run(1);
    const PAID = [
      ["award", SPINNER_POINTS],
      ["switch", "spinner", 730, false],
      ["spin", 730, expect.any(Number), false],
    ];
    expect(rig.log).toEqual(PAID);
    expect(rig.log[2]?.[2]).toBeGreaterThan(0);
    rig.run(TO_REST);
    expect(rig.targets.getSpinCount()).toBe(2);
    expect(rig.log).toEqual([...PAID, ...PAID]);
  });

  it("turns kept for a ball that is replaced on the way are dropped by the serve (R1-WR-01)", () => {
    const rig = launched();
    rig.run(60);
    expect(rig.targets.getSpinCount()).toBe(1);
    rig.session.onServe();
    rig.place(2.7, 2.0, 0, 2.8);
    rig.run(TO_REST);
    expect(rig.targets.getSpinCount()).toBe(2);
    expect(rig.log).toEqual([]);
  });

  it("a launch that tilts before it is clear of the chute pays nothing", () => {
    const rig = launched();
    rig.run(60);
    rig.gate.live = false;
    rig.session.onTilt();
    rig.place(2.7, 2.0, 0, 2.8);
    rig.run(TO_REST);
    expect(rig.log).toEqual([]);
  });

  it("a shot from the field keeps its turns when the ball then falls into the chute", () => {
    const rig = makeRig();
    rig.pass(7, true);
    // Over the chute wall and down, without passing the line again.
    rig.place(3.05, 1.55, 1, 0);
    rig.run(1);
    rig.place(...PLUNGER, 0, 0);
    rig.run(TO_REST);
    expect(rig.paid()).toBe(6);
  });

  it("no orbit would pay with the ball in the chute, nor after it, until a bat touches it", () => {
    const rig = makeRig();
    rig.touch("flipper");
    rig.place(3.0, 2.0, 0, 3);
    rig.run(1);
    expect(rig.targets.isOrbitLit()).toBe(false);
    rig.place(...PLUNGER, 0, 0);
    rig.run(1);
    expect(rig.targets.isOrbitLit()).toBe(false);
    rig.orbit(LANE_X);
    expect(rig.log).toEqual([]);
    rig.touch("flipper");
    rig.orbit(LANE_X);
    expect(rig.log[0]).toEqual(["award", ORBIT_POINTS]);
  });

  it("a shot that drifts over the open top of the chute and comes back still pays", () => {
    const rig = makeRig();
    rig.touch("flipper");
    rig.place(...OVER_THE_TOP, 0, -5);
    rig.run(1);
    expect(rig.targets.isOrbitLit()).toBe(true);
    rig.orbit(2.85);
    expect(rig.log[0]).toEqual(["award", ORBIT_POINTS]);
  });

  describe("two balls, each with a launch of its own (11 D-31)", () => {
    const A = 0;
    const B = 1;
    /** Left of the chute wall with its whole width. */
    const IN_THE_FIELD = [2.7, 2.0] as const;
    /** In play, but so near the chute that the ball is not left of its wall with its whole width. */
    const BESIDE_THE_WALL_X = 2.85;

    it.each([
      ["before", [B, A]],
      ["behind", [A, B]],
    ] as const)(
      "the turns of a ball in the field are paid at once while one %s it is in the chute",
      (_name, order) => {
        const rig = makeRig();
        for (const id of order) {
          const [x, y] = id === B ? PLUNGER : IN_THE_FIELD;
          rig.place(x, y, 0, 0, id);
        }
        rig.run(1);
        rig.pass(7, false, BESIDE_THE_WALL_X, A);
        for (let i = 0; i < TO_REST; i++) {
          rig.run(1);
          expect(rig.paid(), `step ${i}`).toBe(rig.targets.getSpinCount());
        }
        expect(rig.paid()).toBe(6);
      },
    );

    it.each([
      ["paid when that ball is in the field", IN_THE_FIELD, 1],
      ["lost when it falls back", PLUNGER, 0],
    ] as const)(
      "a pass of the ball in the field leaves the kept turns of a launch alone: %s",
      (_name, [x, y], kept) => {
        const rig = launched();
        rig.run(60);
        expect([rig.targets.getSpinCount(), rig.paid()]).toEqual([1, 0]);
        rig.pass(7, false, LANE_X, B);
        rig.run(TO_REST);
        const later = rig.targets.getSpinCount() - 1;
        expect(later).toBeGreaterThan(5);
        expect(rig.paid()).toBe(later);
        rig.place(x, y, 0, 0, A);
        rig.run(TO_REST);
        expect(rig.paid()).toBe(later + kept);
      },
    );

    it("a ball in the chute takes its own kept turns and its own bat touch, not those of the other", () => {
      const rig = launched();
      rig.send(contact("flipper", A), contact("flipper", B));
      rig.run(60);
      expect([rig.targets.getSpinCount(), rig.paid()]).toEqual([1, 0]);
      rig.place(...PLUNGER, 0, 0, B);
      rig.run(5);
      expect(rig.targets.isOrbitLit()).toBe(true);
      rig.place(...IN_THE_FIELD, 0, 2.8, A);
      rig.run(TO_REST);
      expect(rig.targets.getSpinCount()).toBe(2);
      expect(rig.paid()).toBe(2);
      rig.place(...PLUNGER, 0, 0, A);
      rig.run(1);
      expect(rig.targets.isOrbitLit()).toBe(false);
    });

    it("a second launch over the line takes the place of the first, whose kept turns are gone", () => {
      const rig = launched();
      rig.run(60);
      expect(rig.targets.getSpinCount()).toBe(1);
      launched(rig, B);
      expect(rig.targets.getSpinCount()).toBe(1);
      rig.place(...IN_THE_FIELD, 0, 2.8, A);
      rig.run(TO_REST);
      expect(rig.log).toEqual([]);
      rig.place(...IN_THE_FIELD, 0, 2.8, B);
      rig.run(1);
      expect(rig.targets.getSpinCount()).toBeGreaterThan(1);
      expect(rig.paid()).toBe(rig.targets.getSpinCount() - 1);
    });

    it("kept turns of a ball that left the table are paid to nobody", () => {
      const rig = launched();
      rig.run(60);
      expect(rig.targets.getSpinCount()).toBe(1);
      rig.balls.length = 0;
      rig.place(...IN_THE_FIELD, 0, 0, B);
      rig.run(TO_REST);
      expect(rig.targets.getSpinCount()).toBe(2);
      expect(rig.log).toEqual([]);
    });

    it("in a real game: the ball in play turns the plate while a second one lies on the plunger", () => {
      const world = new PlanckWorld({ table: TABLE_SPEC });
      const game = composeGame(world);
      const { session, targets } = game;
      const step = (start = false): void => {
        game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, start });
        world.step(FIXED_DT);
        game.afterStep();
      };
      step(true);
      world.holdBall(session.activeBallId, BESIDE_THE_WALL_X, LINE_Y - 0.15);
      world.releaseBall(session.activeBallId, 0, 13);
      world.addBall(PLUNGER_REST);
      // Short enough that the ball meets nothing that scores on its way down.
      for (let i = 0; i < 12; i++) step();
      expect(targets.getSpinCount()).toBeGreaterThan(0);
      expect(session.getScore()).toBe(targets.getSpinCount() * SPINNER_POINTS);
    });
  });
});

/** The shipped table with the drop bank, whether it holds one already or not. */
const WITH_BANK: TableSpec = (() => {
  const bank = DROP_BANK_ELEMENTS.map((el) => el.id);
  const isMount = (el: ElementSpec): boolean => el.kind === "flipper";
  const others = TABLE_SPEC.filter((el) => !bank.includes(el.id));
  return [...others.filter((el) => !isMount(el)), ...DROP_BANK_ELEMENTS, ...others.filter(isMount)];
})();

/** Ids of the three targets, the top one first. */
const IDS = [720, 721, 722] as const;

/** A contact with target `id`: `speed` m/s into the front, the normal pointing up by `up`. */
function hitOn(id: number, speed = 5, up = 0, ballId: BallId = 0): CollisionEvent {
  const point = { x: 0.07, y: 2.28 + (id - 720) * 0.23 };
  return {
    type: "ball-wall",
    ballId,
    elementKind: "target",
    elementId: id,
    point,
    center: {
      x: point.x + BALL_RADIUS_M * Math.sqrt(1 - up * up),
      y: point.y - BALL_RADIUS_M * up,
    },
    normalImpulse: speed * ballMass(BALL_RADIUS_M),
  };
}

/** What one dropped target writes down: switched off, points, then the rule hook. */
const dropped = (id: number, points = 1500) => [
  ["enabled", id, false],
  ["award", points],
  ["switch", "target", id, false],
];

describe("TableTargets: a hit drops a target (09-09, TARG-01, D-01, D-02)", () => {
  const upNow = (targets: TableTargets) => IDS.map((id) => targets.isTargetUp(id));

  it("switches it off, pays 1,500 and tells the rule hook, and it stays down", () => {
    const rig = makeRig(WITH_BANK);
    expect(upNow(rig.targets)).toEqual([true, true, true]);
    rig.send(hitOn(721));
    expect(rig.log).toEqual([]); // the listener only records
    rig.run(1);
    expect(rig.log).toEqual(dropped(721));
    expect(upNow(rig.targets)).toEqual([true, false, true]);
    expect(rig.targets.getDropCount()).toBe(1);
    rig.run(2000);
    expect(rig.log).toHaveLength(3);
    expect(upNow(rig.targets)).toEqual([true, false, true]);
  });

  it("tells the feedback the hit's impulse and place, after the points and the rule hook (09-14, D-24)", () => {
    const rig = makeRig(WITH_BANK);
    const [low, high] = [hitOn(722, 3), hitOn(720, 6)];
    rig.send(low, high, hitOn(722, 9)); // the first hit on a target is the one that counts
    expect(rig.struck).toEqual([]);
    rig.run(1);
    expect(rig.struck).toEqual([
      {
        hit: [720, high.normalImpulse, high.point.x, high.point.y],
        after: ["switch", "target", 720, false],
      },
      {
        hit: [722, low.normalImpulse, low.point.x, low.point.y],
        after: ["switch", "target", 722, false],
      },
    ]);
    // A hit on a fallen target, a brush and a hit while tilted say nothing.
    rig.send(hitOn(720), hitOn(721, 1.49), hitOn(721, 5, 0.31));
    rig.run(3);
    rig.gate.live = false;
    rig.send(hitOn(721));
    rig.run(3);
    expect(rig.struck).toHaveLength(2);
  });

  it("makes no call to the world while events are dispatched", () => {
    const rig = makeRig(WITH_BANK);
    for (const id of IDS) {
      rig.send(hitOn(id), hitOn(id));
      rig.run(1);
    }
    expect(rig.targets.getDropCount()).toBe(3);
    expect(rig.callsWhileDispatching).toEqual([]);
  });

  it.each([
    ["1.49 m/s into the face", hitOn(720, 1.49)],
    ["a normal that points up by 0.31", hitOn(720, 5, 0.31)],
    ["an impulse that is NaN", { ...hitOn(720), normalImpulse: NaN }],
    ["a contact point that is NaN", { ...hitOn(720), point: { x: NaN, y: NaN } }],
    ["a target id the table does not have", hitOn(723)],
  ])("nothing for %s", (_name, event) => {
    const rig = makeRig(WITH_BANK);
    rig.send(event);
    rig.run(3);
    expect(rig.log).toEqual([]);
    expect(upNow(rig.targets)).toEqual([true, true, true]);
  });

  it.each([
    ["1.5 m/s into the face", hitOn(720, 1.5)],
    ["a normal that points up by 0.29", hitOn(720, 5, 0.29)],
  ])("drops it for %s", (_name, event) => {
    const rig = makeRig(WITH_BANK);
    rig.send(event);
    rig.run(1);
    expect(rig.log).toEqual(dropped(720));
  });

  it("nothing while the game is not live, then or later", () => {
    const rig = makeRig(WITH_BANK);
    rig.gate.live = false;
    rig.send(hitOn(720));
    rig.gate.live = true;
    rig.run(3);
    expect(rig.log).toEqual([]);
  });

  it("counts two events of one target in one step once, and hits on a fallen one never", () => {
    const rig = makeRig(WITH_BANK);
    rig.send(hitOn(722), hitOn(722));
    rig.run(1);
    rig.send(hitOn(722));
    rig.run(1);
    expect(rig.log).toEqual(dropped(722));
  });

  it("a hard hit after a soft one in the same step still counts", () => {
    const rig = makeRig(WITH_BANK);
    rig.send(hitOn(722, 0.2), hitOn(722, 6));
    rig.run(1);
    expect(rig.log).toEqual(dropped(722));
  });

  it("onServe raises every fallen target at once, a re-serve raises none", () => {
    const rig = makeRig(WITH_BANK);
    rig.send(hitOn(722));
    rig.run(1);
    rig.send(hitOn(720));
    rig.run(1);
    rig.log.length = 0;
    rig.session.onReServe();
    expect(rig.log).toEqual([]);
    expect(upNow(rig.targets)).toEqual([false, true, false]);
    rig.session.onServe();
    expect(rig.log).toEqual([
      ["enabled", 720, true],
      ["enabled", 722, true],
    ]);
    expect(upNow(rig.targets)).toEqual([true, true, true]);
  });

  it("knows no other id as a target that is up", () => {
    const rig = makeRig(WITH_BANK);
    for (const id of [160, 719, 723, NaN]) expect(rig.targets.isTargetUp(id)).toBe(false);
  });
});

describe("TableTargets: clearing the bank (09-09, TARG-02, D-04, D-05)", () => {
  const upNow = (targets: TableTargets) => IDS.map((id) => targets.isTargetUp(id));
  const RAISED = IDS.map((id) => ["enabled", id, true]);

  /** A rig whose bank has just been cleared, one target per step, with an empty log. */
  function cleared() {
    const rig = makeRig(WITH_BANK);
    for (const id of IDS) {
      rig.send(hitOn(id));
      rig.run(1);
    }
    expect(upNow(rig.targets)).toEqual([false, false, false]);
    rig.log.length = 0;
    return rig;
  }

  it.each([[[720, 721, 722]], [[722, 720, 721]]])(
    "the third drop of %j pays 1,500 and then 12,000 in the same step",
    (order) => {
      const rig = makeRig(WITH_BANK);
      for (const id of order) {
        rig.log.length = 0;
        rig.run(200); // far apart, so that nothing but the bank pays
        rig.send(hitOn(id));
        rig.run(1);
      }
      const last = order[2] ?? -1;
      expect(rig.log).toEqual([
        ["enabled", last, false],
        ["award", 1500],
        ["award", 12000],
        ["switch", "target", last, false],
      ]);
      expect(rig.targets.getClearCount()).toBe(1);
      expect(rig.targets.getClearAge()).toBe(0);
    },
  );

  it("raises all three in one service(), 90 step ends later, in ascending id", () => {
    const rig = cleared();
    rig.run(89);
    expect(rig.log).toEqual([]);
    rig.run(1);
    expect(rig.log).toEqual(RAISED);
    expect(upNow(rig.targets)).toEqual([true, true, true]);
    expect(rig.targets.getRaiseCount()).toBe(1);
    rig.run(1);
    expect(rig.log).toEqual(RAISED);
  });

  it("the timer runs on while the game is not live", () => {
    const rig = cleared();
    rig.gate.live = false;
    rig.session.onTilt();
    rig.run(90);
    expect(rig.log).toEqual(RAISED);
  });

  it("a ball-save re-serve leaves the bank down and the timer running", () => {
    const rig = cleared();
    rig.run(40);
    rig.session.onReServe();
    rig.run(49);
    expect(rig.log).toEqual([]);
    rig.run(1);
    expect(rig.log).toEqual(RAISED);
  });

  it.each(["onServe", "onGameOver"] as const)("%s raises it at once, and only once", (call) => {
    const rig = cleared();
    rig.run(40);
    rig.session[call]();
    expect(rig.log).toEqual(RAISED);
    expect(rig.targets.getRaiseCount()).toBe(1);
    rig.run(200);
    rig.session[call]();
    expect(rig.log).toEqual(RAISED);
    expect(rig.targets.getRaiseCount()).toBe(1);
  });

  it.each(["onServe", "onGameOver"] as const)(
    "%s with three standing targets makes no call to the world",
    (call) => {
      const rig = makeRig(WITH_BANK);
      rig.session[call]();
      rig.run(5);
      expect(rig.log).toEqual([]);
      expect(rig.targets.getRaiseCount()).toBe(0);
    },
  );

  /** Radius of a ball of the rig plus the clearance of 0.02 m. */
  const FREE = 0.12;
  it.each([
    ["right of the front", 0.07, 2.51, 1, 0],
    ["above the top target", 0.035, 2.18, 0, -1],
    ["below the last one", 0.035, 2.84, 0, 1],
    ["off the corner", 0.07, 2.84, Math.SQRT1_2, Math.SQRT1_2],
  ])("waits for a ball %s that is nearer than its radius plus 0.02 m", (_name, x, y, dx, dy) => {
    expect(BANK_CLEARANCE_M).toBe(0.02);
    const at = (distance: number) => [x + dx * distance, y + dy * distance, 0, 0] as const;
    const rig = cleared();
    rig.place(...at(FREE - 0.001));
    rig.run(500);
    expect(rig.log).toEqual([]);
    rig.place(...at(FREE + 0.001));
    rig.run(1);
    expect(rig.log).toEqual(RAISED);
  });

  it("waits for a ball between the targets and for the second of two balls", () => {
    const rig = cleared();
    rig.place(0.1, 2.5, 0, 0, 0);
    rig.run(200);
    rig.place(1.5, 4, 0, 0, 0);
    rig.place(0.1, 2.5, 0, 0, 1);
    rig.run(200);
    expect(rig.log).toEqual([]);
    rig.place(1.5, 3, 0, 0, 1);
    rig.run(1);
    expect(rig.log).toEqual(RAISED);
  });

  it.each(["onServe", "onGameOver"] as const)(
    "%s with a ball in the way leaves the bank waiting, and it rises when the ball has gone",
    (call) => {
      const rig = cleared();
      rig.place(0.17, 2.5, 0, 0);
      rig.session[call]();
      rig.run(10);
      expect(rig.log).toEqual([]);
      rig.place(1.5, 4, 0, 0);
      rig.run(1);
      expect(rig.log).toEqual(RAISED);
    },
  );

  it("tells the age of the clear of the ball in play", () => {
    const rig = cleared();
    expect(rig.targets.getClearAge()).toBe(0);
    rig.run(120);
    expect(rig.targets.getClearAge()).toBe(120);
    rig.session.onBallLost();
    expect(rig.targets.getClearAge()).toBe(-1);
    rig.run(1);
    expect([rig.targets.getClearAge(), rig.targets.getClearCount()]).toEqual([-1, 1]);
  });
});

describe("TableTargets: a sweep (09-09, COMBO-02, D-06)", () => {
  const points = (rig: ReturnType<typeof makeRig>) =>
    rig.log.filter(([what]) => what === "award").map(([, value]) => value);
  /** The bank with ball 0 on the table, away from everything: a ball that is gone has no chain. */
  function oneBall() {
    const rig = makeRig(WITH_BANK);
    rig.place(1.45, 4, 0, 0);
    return rig;
  }
  /** Hit target `id` in the step that ends `steps` steps after the one before. */
  const hitAfter = (rig: ReturnType<typeof makeRig>, steps: number, id: number): void => {
    rig.run(steps - 1);
    rig.send(hitOn(id));
    rig.run(1);
  };

  it("two drops 60 steps apart pay 5,000 more, 61 steps apart nothing more", () => {
    for (const [gap, paid] of [
      [60, [1500, 1500, 5000]],
      [61, [1500, 1500]],
    ] as const) {
      const rig = oneBall();
      hitAfter(rig, 1, 720);
      hitAfter(rig, gap, 722);
      expect(points(rig), `${gap} steps`).toEqual(paid);
    }
  });

  it("a bat touch between the two drops ends it", () => {
    const rig = oneBall();
    hitAfter(rig, 1, 720);
    rig.touch("flipper");
    hitAfter(rig, 10, 721);
    expect(points(rig)).toEqual([1500, 1500]);
    expect(rig.targets.getSweepCount()).toBe(0);
  });

  it("a wall or a bumper between the two drops does not", () => {
    const rig = oneBall();
    hitAfter(rig, 1, 720);
    rig.touch("wall", "bumper");
    hitAfter(rig, 10, 721);
    expect(points(rig)).toEqual([1500, 1500, 5000]);
  });

  it("two drops in one step are a sweep of two, in ascending id whatever the contacts' order", () => {
    const rig = oneBall();
    rig.send(hitOn(721), hitOn(720));
    rig.run(1);
    expect(rig.log).toEqual([
      ["enabled", 720, false],
      ["award", 1500],
      ["switch", "target", 720, false],
      ["enabled", 721, false],
      ["award", 1500],
      ["award", 5000],
      ["switch", "target", 721, false],
    ]);
    expect(rig.targets.getSweepCount()).toBe(1);
    expect(rig.targets.getLastSweepValue()).toBe(5000);
  });

  it("names the ball of each hit, also when two balls drop two targets in one step (11 D-31)", () => {
    const rig = oneBall();
    rig.send({ ...hitOn(721), ballId: 2 }, { ...hitOn(720), ballId: 4 });
    rig.run(1);
    expect(rig.makers).toEqual([
      ["target", 720, 4],
      ["target", 721, 2],
    ]);
  });

  it("goes by the element ids, not by the order of the table", () => {
    const rig = makeRig([...WITH_BANK].reverse());
    rig.send(hitOn(720), hitOn(721));
    rig.run(1);
    expect(rig.log.filter(([what]) => what === "switch").map(([, , id]) => id)).toEqual([720, 721]);
  });

  it("three in one step pay 26,500 in all: target, clear and sweep, in this order", () => {
    const rig = oneBall();
    rig.send(hitOn(722), hitOn(720), hitOn(721));
    rig.run(1);
    expect(points(rig)).toEqual([1500, 1500, 5000, 1500, 12000, 5000]);
    expect(rig.log.slice(-5)).toEqual([
      ["enabled", 722, false],
      ["award", 1500],
      ["award", 12000],
      ["award", 5000],
      ["switch", "target", 722, false],
    ]);
    expect(rig.targets.getSweepCount()).toBe(1);
    expect(rig.targets.getLastSweepValue()).toBe(10000);
  });

  it("drops at steps 0, 40 and 95 are one sweep, 10,000 with the clear on top", () => {
    const rig = oneBall();
    hitAfter(rig, 1, 721);
    hitAfter(rig, 40, 720);
    expect(points(rig)).toEqual([1500, 1500, 5000]);
    expect([rig.targets.getSweepCount(), rig.targets.getLastSweepValue()]).toEqual([1, 5000]);
    hitAfter(rig, 55, 722);
    expect(points(rig)).toEqual([1500, 1500, 5000, 1500, 12000, 5000]);
    expect([rig.targets.getSweepCount(), rig.targets.getLastSweepValue()]).toEqual([1, 10000]);
    expect([rig.targets.getSweepAge(), rig.targets.getClearAge()]).toEqual([0, 0]);
    rig.run(7);
    expect(rig.targets.getSweepAge()).toBe(7);
    rig.session.onBallLost();
    expect(rig.targets.getSweepAge()).toBe(-1);
  });

  it("a drop after a serve never joins the chain of the ball before", () => {
    const rig = oneBall();
    hitAfter(rig, 1, 720);
    rig.session.onBallLost();
    rig.session.onServe();
    hitAfter(rig, 5, 721);
    expect(points(rig)).toEqual([1500, 1500]);
    expect(rig.targets.getSweepCount()).toBe(0);
  });

  it("a hit, a bat touch and a hit in one step belong to two shots", () => {
    const rig = oneBall();
    rig.send(hitOn(721), contact("flipper"), hitOn(720));
    rig.run(1);
    expect(points(rig)).toEqual([1500, 1500]);
    // The one after the bat touch can still become a sweep.
    hitAfter(rig, 60, 722);
    expect(points(rig)).toEqual([1500, 1500, 1500, 12000, 5000]);
  });

  describe("two balls, each with a sweep of its own (11 D-31)", () => {
    const A = 0;
    const B = 1;
    /** The bank with two balls on the table, away from everything. */
    function twoBalls() {
      const rig = makeRig(WITH_BANK);
      rig.place(1.45, 4, 0, 0, A);
      rig.place(1.45, 3, 0, 0, B);
      return rig;
    }
    /** Ball `id` hits `target` in the step that ends `steps` steps after the one before. */
    const hitBy = (
      rig: ReturnType<typeof makeRig>,
      id: BallId,
      steps: number,
      target: number,
    ): void => {
      rig.run(steps - 1);
      rig.send(hitOn(target, 5, 0, id));
      rig.run(1);
    };

    it("a bat that touches the other ball does not end it", () => {
      const rig = twoBalls();
      hitBy(rig, A, 1, 720);
      rig.send(contact("flipper", B));
      hitBy(rig, A, 60, 721);
      expect(points(rig)).toEqual([1500, 1500, 5000]);
      expect(rig.targets.getSweepCount()).toBe(1);
    });

    it("one target from each of them is none", () => {
      const rig = twoBalls();
      hitBy(rig, A, 1, 720);
      hitBy(rig, B, 10, 721);
      expect(points(rig)).toEqual([1500, 1500]);
      expect(rig.targets.getSweepCount()).toBe(0);
    });

    it("in one step: the ball with two targets is paid for two, and the clear pays once", () => {
      const rig = twoBalls();
      rig.send(hitOn(722, 5, 0, A), hitOn(721, 5, 0, B), hitOn(720, 5, 0, A));
      rig.run(1);
      expect(points(rig)).toEqual([1500, 1500, 1500, 12000, 5000]);
      expect([rig.targets.getSweepCount(), rig.targets.getLastSweepValue()]).toEqual([1, 5000]);
    });

    it("a hit from before the bat touch of its own ball pays none, with the other ball between", () => {
      const rig = twoBalls();
      // Handled in the order 720, 721, 722: the late shot of A, then its early one, then B.
      rig.send(
        hitOn(721, 5, 0, A),
        contact("flipper", A),
        contact("flipper", B),
        hitOn(720, 5, 0, A),
        hitOn(722, 5, 0, B),
      );
      rig.run(1);
      expect(points(rig)).toEqual([1500, 1500, 1500, 12000]);
    });

    it("a ball that leaves the table takes its own chain along", () => {
      const rig = twoBalls();
      hitBy(rig, A, 1, 720);
      hitBy(rig, B, 1, 721);
      rig.balls.splice(0, 1);
      hitBy(rig, B, 10, 722);
      expect(points(rig)).toEqual([1500, 1500, 1500, 12000, 5000]);
    });
  });
});

describe("the drop bank in a real game (09-09, TARG-01)", () => {
  /**
   * Serve a ball at `at`, give it `velocity` (m/s) and play `steps` steps, or until the ball
   * is below `untilY`. Returns the game and what the ball did: the target ids that dropped,
   * in order, and the step of each, the ids it touched, and its smallest x.
   */
  function play(at: Vec2, velocity: Vec2, steps: number, untilY = Infinity) {
    const world = new PlanckWorld({ table: WITH_BANK });
    const drops: number[] = [];
    const dropSteps: number[] = [];
    let step = 0;
    const game = composeGame(world, {
      spawn: at,
      hooksFor: (session) => ({
        onSwitch(kind, id, bank, ballId) {
          if (kind === "target") {
            drops.push(id);
            dropSteps.push(step);
          }
          session.onSwitch(kind, id, bank, ballId);
        },
        trySave: (ballId) => session.trySave(ballId),
        onHold: (ballId) => session.onHold(ballId),
        onRelease: (ballId) => session.onRelease(ballId),
      }),
    });
    const touched = new Set<number>();
    game.router.register((e) => {
      if (e.elementKind === "target") touched.add(e.elementId);
    });
    game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, start: true });
    const m = ballMass(BALL_RADIUS_M);
    world.applyImpulse(game.session.activeBallId, velocity.x * m, velocity.y * m);
    let minX = Infinity;
    for (; step < steps && !((world.getBalls()[0]?.y ?? 0) > untilY); step++) {
      if (step > 0) game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
      world.step(FIXED_DT);
      minX = Math.min(minX, world.getBalls()[0]?.x ?? Infinity);
      game.afterStep();
    }
    return { game, world, drops, dropSteps, touched, minX };
  }

  it.each([
    [720, 2.28],
    [721, 2.51],
    [722, 2.74],
  ])("a ball shot at target %d drops that one, and the score is 1,500", (id, y) => {
    const { game, drops } = play({ x: 0.5, y }, { x: -8, y: 0 }, 12);
    expect(drops).toEqual([id]);
    expect(game.targets.isTargetUp(id)).toBe(false);
    expect(game.session.getScore()).toBe(1500);
  });

  it.each([4.5, 8, 15, 20])(
    "drops one at %d m/s, also when it comes steeply from below",
    (speed) => {
      // 60 degrees up from level, as from the right bat. Aimed at the middle of 721.
      const v = { x: -speed / 2, y: (-speed * Math.sqrt(3)) / 2 };
      const from = { x: 0.17 + 0.2, y: 2.51 + 0.2 * Math.sqrt(3) };
      const { game, drops } = play(from, v, 12);
      expect(drops).toEqual([721]);
      expect(game.session.getScore()).toBe(1500);
    },
  );

  it("the place of a fallen target is empty: the next ball reaches the wall behind it", () => {
    const standing = play({ x: 0.5, y: 2.51 }, { x: -8, y: 0 }, 12);
    expect(standing.minX).toBeGreaterThan(0.07 + BALL_RADIUS_M - 0.02);
    const { world, game } = standing;
    world.removeBall(game.session.activeBallId);
    const id = world.addBall({ x: 0.5, y: 2.51, vx: -8 });
    let minX = Infinity;
    for (let i = 0; i < 12; i++) {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
      world.step(FIXED_DT);
      minX = Math.min(minX, world.getBalls().find((b) => b.id === id)?.x ?? Infinity);
      game.afterStep();
    }
    // Targets 720 and 722 still stand, 0.03 m above and below the place of 721.
    expect(minX).toBeLessThan(0.07 + BALL_RADIUS_M - 0.02);
  });

  it("a ball that rolls down over the fronts drops nothing and scores nothing (D-02)", () => {
    const met = new Set<number>();
    // Leaning on the bank at 0.3 m/s, from beside each target in turn.
    for (const y of [2.2, 2.43, 2.66]) {
      const from = { x: 0.07 + BALL_RADIUS_M + 0.005, y };
      const { game, drops, touched } = play(from, { x: -0.3, y: 0 }, 240, 2.95);
      for (const id of touched) met.add(id);
      expect(drops).toEqual([]);
      expect(game.session.getScore()).toBe(0);
    }
    expect(met).toEqual(new Set(IDS));
  });

  it("a ball that falls on the upper edge of a target drops nothing (D-02)", () => {
    // 720 is down, so the top of 721 is bare. Straight down on it at 6 m/s.
    const { game, world, drops, touched } = play({ x: 0.5, y: 2.28 }, { x: -8, y: 0 }, 12);
    expect(drops).toEqual([720]);
    touched.clear();
    world.removeBall(game.session.activeBallId);
    world.addBall({ x: BALL_RADIUS_M + 0.001, y: 2.24, vy: 6 });
    for (let i = 0; i < 60; i++) {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
      world.step(FIXED_DT);
      game.afterStep();
    }
    expect(touched).toContain(721);
    expect(drops).toEqual([720]);
  });

  it("two real hits in the same step drop both, 720 before 721 (adjacency, ordering)", () => {
    // Level shots around the gap between the two, y 2.36 to 2.43, 2 mm apart. Not every one
    // that touches both drops both: 721 may be met on its upper corner, with a normal that
    // points up by more than 0.3, which is no hit on its front (D-02).
    let pairs = 0;
    for (let mm = 2360; mm <= 2430; mm += 2) {
      const { game, drops, dropSteps } = play({ x: 0.5, y: mm / 1000 }, { x: -8, y: 0 }, 12);
      if (drops.length < 2 || dropSteps[0] !== dropSteps[1]) continue;
      expect(drops, `y ${mm} mm`).toEqual([720, 721]);
      expect(game.session.getScore()).toBe(2 * 1500 + 5000); // a sweep of two
      pairs++;
    }
    expect(pairs).toBeGreaterThan(0);
  });

  it("a cleared bank rises and can be cleared again, for the same 16,500 points (TARG-02)", () => {
    const { game, world } = play({ x: 1.45, y: 3.6 }, { x: 0, y: 0 }, 1);
    const step = (): void => {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
      world.step(FIXED_DT);
      game.afterStep();
    };
    world.removeBall(game.session.activeBallId);
    const walls = world.getBoundarySegments().length;
    for (let round = 1; round <= 2; round++) {
      const before = game.session.getScore();
      for (const y of [2.28, 2.51, 2.74]) {
        const id = world.addBall({ x: 0.5, y, vx: -8 });
        for (let i = 0; i < 12; i++) step();
        world.removeBall(id);
        for (let i = 0; i < 70; i++) if (y < 2.7) step(); // farther apart than a sweep
      }
      expect(game.session.getScore() - before, `round ${round}`).toBe(3 * 1500 + 12000);
      expect(world.getBoundarySegments()).toHaveLength(walls - 9);
      for (let i = 0; i < 90; i++) step();
      expect(world.getBoundarySegments()).toHaveLength(walls);
      expect(game.targets.getClearCount()).toBe(round);
    }
  });

  it("with targetRules: false a hit does nothing", () => {
    const world = new PlanckWorld({ table: WITH_BANK });
    const game = composeGame(world, { spawn: { x: 0.5, y: 2.51 }, targetRules: false });
    game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, start: true });
    world.applyImpulse(game.session.activeBallId, -8 * ballMass(BALL_RADIUS_M), 0);
    for (let i = 0; i < 12; i++) {
      world.step(FIXED_DT);
      game.afterStep();
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
    }
    expect(game.targets.isTargetUp(721)).toBe(true);
    expect(game.session.getScore()).toBe(0);
  });
});

/** The cup of the shipped table (m): its center and its capture radius. */
const CUP = { ...RESERVED_SPACE.saucer.center, radius: SAUCER_RADIUS_M };

describe("TableTargets: the saucer catches (09-16, SCOOP-01, D-14)", () => {
  /** Take ball `id` from one place to the other within one step. Returns whether it is caught. */
  function goes(
    rig: ReturnType<typeof makeRig>,
    from: readonly [number, number],
    to: readonly [number, number],
    id = 0,
  ): boolean {
    for (const at of [from, to]) {
      rig.place(...at, 0, 0, id);
      rig.targets.service();
    }
    return rig.log.some(([what, who]) => what === "hold" && who === id);
  }

  /** The way of a step of `length` m, `offset` m beside the center, going at `angle` degrees. */
  function beside(offset: number, angle: number, length: number) {
    const a = (angle * Math.PI) / 180;
    const at = (along: number): readonly [number, number] => [
      CUP.x + along * Math.cos(a) - offset * Math.sin(a),
      CUP.y + along * Math.sin(a) + offset * Math.cos(a),
    ];
    return [at(-length / 2), at(length / 2)] as const;
  }

  /** Every 15 degrees: up from the bats, down from above, and across. */
  const ANGLES = Array.from({ length: 24 }, (_, i) => i * 15);

  it.each([1, 5, 14])(
    "at %d m/s, from every side: at its radius a ball is caught, 1 mm outside it is not",
    (speed) => {
      for (const angle of ANGLES) {
        for (const side of [1, -1]) {
          const length = speed * FIXED_DT;
          const name = `${angle} degrees, side ${side}`;
          expect(goes(makeRig(), ...beside(side * CUP.radius, angle, length)), name).toBe(true);
          expect(goes(makeRig(), ...beside(side * (CUP.radius + 0.001), angle, length)), name).toBe(
            false,
          );
          expect(goes(makeRig(), ...beside(0, angle, length)), name).toBe(true);
        }
      }
    },
  );

  it("catches a ball at 14 m/s that jumps over the cup within one step", () => {
    const [from, to] = beside(CUP.radius - 0.01, -90, 14 * FIXED_DT);
    for (const [x, y] of [from, to]) {
      expect(Math.hypot(x - CUP.x, y - CUP.y)).toBeGreaterThan(CUP.radius);
    }
    expect(goes(makeRig(), from, to)).toBe(true);
  });

  it("a ball with a broken position is not caught", () => {
    expect(goes(makeRig(), [CUP.x, CUP.y - 0.15], [NaN, CUP.y + 0.05])).toBe(false);
  });

  it("puts the ball in the middle of the cup, and only service() does", () => {
    const rig = makeRig();
    goes(rig, [CUP.x + 0.05, CUP.y + 0.1], [CUP.x + 0.05, CUP.y]);
    expect(rig.log.filter(([what]) => what === "hold")).toEqual([["hold", 0, CUP.x, CUP.y]]);
    expect(rig.callsWhileDispatching).toEqual([]);
  });

  it("catches one ball of two in a step, and the other one passes", () => {
    const rig = makeRig();
    rig.place(CUP.x, CUP.y + 0.15, 0, -12, 3);
    rig.place(CUP.x + 0.05, CUP.y + 0.15, 0, -12, 2);
    rig.run(1);
    rig.place(CUP.x, CUP.y + 0.05, 0, -12, 3);
    rig.place(CUP.x + 0.05, CUP.y + 0.05, 0, -12, 2);
    rig.run(1);
    expect(rig.log.filter(([what]) => what === "hold")).toEqual([["hold", 3, CUP.x, CUP.y]]);
  });

  it("a table without a saucer catches nothing, and one with two is refused", () => {
    const saucer = TABLE_SPEC.find((el) => el.kind === "saucer");
    if (!saucer) throw new Error("the table has no saucer");
    const without = TABLE_SPEC.filter((el) => el !== saucer);
    expect(goes(makeRig(without), [CUP.x, CUP.y + 0.05], [CUP.x, CUP.y - 0.05])).toBe(false);
    expect(() => makeRig([...TABLE_SPEC, { ...saucer, id: 751 }])).toThrow("751");
  });
});

describe("TableTargets: the saucer holds and sends off (09-16, D-16, D-17)", () => {
  type Rig = ReturnType<typeof makeRig>;

  /** Drop ball 0 into the cup. The service of the catch is the last one run. */
  function caught(live = true): Rig {
    const rig = makeRig();
    rig.gate.live = live;
    rig.place(CUP.x, CUP.y - 0.15, 0, 1);
    rig.run(1);
    rig.place(CUP.x, CUP.y - 0.05, 0, 1);
    rig.run(1);
    expect(rig.log.filter(([what]) => what === "hold")).toHaveLength(1);
    return rig;
  }
  const releases = (rig: Rig) => rig.log.filter(([what]) => what === "release");

  it.each([
    ["live", true],
    ["not live", false],
  ])("sends the ball off on step end 120 and not on 119, while %s", (_name, live) => {
    const rig = caught(live);
    rig.run(119);
    expect(releases(rig)).toEqual([]);
    rig.run(1);
    expect(releases(rig)).toEqual([["release", 0, -0.85, 0]]);
  });

  it("a tilt during the hold does not stop the countdown (D-19)", () => {
    const rig = caught();
    rig.run(50);
    rig.gate.live = false;
    rig.session.onTilt();
    rig.run(70);
    expect(releases(rig)).toHaveLength(1);
  });

  it("ignores the ball until all of it is outside the cup, then catches it again (T-09-29)", () => {
    const rig = caught();
    rig.run(120);
    const holds = () => rig.log.filter(([what]) => what === "hold").length;
    /** From here on (m from the center) the ball of the rig, 0.1 m in radius, is outside. */
    const out = CUP.radius + 0.1;
    // On its way out, at the edge, and back over the middle: still the same visit.
    for (const away of [0.01, 0.15, out - 1e-6, 0, 0.15]) {
      rig.place(CUP.x - away, CUP.y, -0.85, 0);
      rig.run(1);
      expect(holds(), `${away} m from the center`).toBe(1);
    }
    rig.place(CUP.x - out - 1e-6, CUP.y, -0.85, 0);
    rig.run(1);
    expect(holds()).toBe(1);
    rig.place(CUP.x - CUP.radius + 0.01, CUP.y, 0.85, 0);
    rig.run(1);
    expect(holds()).toBe(2);
  });

  it("the step in which the ball leaves is no new catch, however fast it is", () => {
    const rig = caught();
    rig.run(120);
    // Pushed from inside the capture radius to well outside the cup in one step.
    rig.place(CUP.x - CUP.radius + 0.01, CUP.y, 0, 0);
    rig.run(1);
    rig.place(CUP.x - CUP.radius - 0.11, CUP.y, -15, 0);
    rig.run(1);
    expect(rig.log.filter(([what]) => what === "hold")).toHaveLength(1);
  });

  it("a ball taken off the table while it is held does not block the cup", () => {
    const rig = caught();
    rig.balls.length = 0;
    rig.run(121);
    rig.place(CUP.x, CUP.y - 0.05, 0, 1, 5);
    rig.run(1);
    expect(rig.log.filter(([what]) => what === "hold").at(-1)).toEqual(["hold", 5, CUP.x, CUP.y]);
  });

  it("a catch pays 2,500 once: the world, the ball list, the points, then the switch (D-18)", () => {
    expect(SAUCER_POINTS).toBe(2500);
    const rig = caught();
    rig.run(120);
    expect(rig.log).toEqual([
      ["hold", 0, CUP.x, CUP.y],
      ["onHold", 0],
      ["award", 2500],
      ["switch", "saucer", 750, false],
      ["release", 0, -0.85, 0],
      ["onRelease", 0],
    ]);
  });

  it("while not live it catches, holds and ejects without points and without a switch", () => {
    const rig = caught(false);
    rig.run(120);
    expect(rig.log.map(([what]) => what)).toEqual(["hold", "onHold", "release", "onRelease"]);
  });

  it("takes back the bat touch: no orbit is lit until a bat touches the ball again", () => {
    const rig = makeRig();
    rig.touch("flipper");
    expect(rig.targets.isOrbitLit()).toBe(true);
    rig.place(CUP.x, CUP.y + 0.15, 0, -12);
    rig.run(1);
    rig.place(CUP.x, CUP.y + 0.05, 0, -12);
    rig.run(1);
    for (let i = 0; i < 125; i++) {
      expect(rig.targets.isOrbitLit(), `step ${i}`).toBe(false);
      rig.run(1);
    }
    rig.touch("flipper");
    expect(rig.targets.isOrbitLit()).toBe(true);
  });

  it("tells presentation what it holds, for how long, and counts", () => {
    const { targets } = makeRig();
    const seen = (t: TableTargets) => [t.isHolding(), t.getHeldBallId(), t.getHoldLeft()];
    const counts = (t: TableTargets) => [t.getCatchCount(), t.getWarnCount(), t.getEjectCount()];
    expect(seen(targets)).toEqual([false, -1, 0]);
    expect(counts(targets)).toEqual([0, 0, 0]);
    const rig = caught();
    expect(seen(rig.targets)).toEqual([true, 0, 120]);
    expect(counts(rig.targets)).toEqual([1, 0, 0]);
    rig.run(59);
    expect(counts(rig.targets)).toEqual([1, 0, 0]);
    rig.run(1);
    expect(seen(rig.targets)).toEqual([true, 0, 60]);
    expect(counts(rig.targets)).toEqual([1, 1, 0]);
    rig.run(59);
    expect(seen(rig.targets)).toEqual([true, 0, 1]);
    rig.run(1);
    expect(seen(rig.targets)).toEqual([false, -1, 0]);
    expect(counts(rig.targets)).toEqual([1, 1, 1]);
  });
});

describe("TableTargets: a hold without an end (11 D-08, D-11)", () => {
  /** A rig whose rules keep a caught ball for as long as `rules.open` says, with ball 0 caught. */
  function openHold(live = true) {
    const rules = { open: true };
    const rig = makeRig(TABLE_SPEC, {
      isBallHeld: () => rig.targets.isHolding(),
      getHoldSteps: () => 120,
      isHoldOpen: () => rules.open,
    });
    rig.gate.live = live;
    for (const above of [0.15, 0.05]) {
      rig.place(CUP.x, CUP.y - above, 0, 1);
      rig.run(1);
    }
    expect(rig.targets.isHolding()).toBe(true);
    return { rig, rules };
  }
  const seen = ({ targets }: ReturnType<typeof makeRig>) => ({
    left: targets.getHoldLeft(),
    warns: targets.getWarnCount(),
    ejects: targets.getEjectCount(),
  });

  it("lasts until the rules end it, warns on that very step and ejects 60 steps later", () => {
    const { rig, rules } = openHold();
    rig.run(1000);
    expect(seen(rig)).toEqual({ left: 120, warns: 0, ejects: 0 });
    rules.open = false;
    rig.run(1);
    expect(seen(rig)).toEqual({ left: 60, warns: 1, ejects: 0 });
    rig.run(59);
    expect(seen(rig)).toEqual({ left: 1, warns: 1, ejects: 0 });
    rig.run(1);
    expect(seen(rig)).toEqual({ left: 0, warns: 1, ejects: 1 });
    expect(rig.log.filter(([what]) => what === "release")).toEqual([["release", 0, -0.85, 0]]);
  });

  it("a catch while the game is not live has the usual hold, whatever the rules say", () => {
    const { rig } = openHold(false);
    rig.run(119);
    expect(seen(rig)).toEqual({ left: 1, warns: 1, ejects: 0 });
    rig.run(1);
    expect(seen(rig).ejects).toBe(1);
  });

  it("a ball that is still near the cup when the next one is sent off can be caught again (R12)", () => {
    const { rig, rules } = openHold();
    rules.open = false;
    rig.run(61);
    const paid = () => rig.log.filter(([what, points]) => what === "award" && points === 2500);
    expect(paid()).toHaveLength(1);
    // Ball 0 hangs at the edge of the cup and is not caught, also not over the middle.
    rig.place(CUP.x - 0.15, CUP.y, 0, 0, 0);
    rig.run(1);
    rig.place(CUP.x, CUP.y, 0, 0, 0);
    rig.run(1);
    expect(rig.targets.isHolding()).toBe(false);
    rig.place(CUP.x - 0.15, CUP.y, 0, 0, 0);
    rig.run(1);
    // Ball 1 is caught and sent off meanwhile.
    for (const beside of [0.15, 0.05]) {
      rig.place(CUP.x + beside, CUP.y, -5, 0, 1);
      rig.run(1);
    }
    expect(rig.targets.getHeldBallId()).toBe(1);
    rig.run(120);
    expect(rig.targets.isHolding()).toBe(false);
    // Now ball 0 is caught again and pays, and it is sent off like any other.
    rig.place(CUP.x, CUP.y, 0, 0, 0);
    rig.run(1);
    expect([rig.targets.getHeldBallId(), paid().length]).toEqual([0, 3]);
    rig.place(CUP.x - 0.6, CUP.y, 0, 0, 1);
    rig.run(120);
    expect([rig.targets.isHolding(), rig.targets.getEjectCount()]).toEqual([false, 3]);
  });
});

describe("TableTargets: the spinner while a ball is held (09-17, D-10, D-19)", () => {
  /** Drop ball 0 into the cup, in two steps. */
  function dropIn(rig: ReturnType<typeof makeRig>): void {
    rig.place(CUP.x, CUP.y - 0.15, 0, 1);
    rig.run(1);
    rig.place(CUP.x, CUP.y - 0.05, 0, 1);
    rig.run(1);
    expect(rig.targets.isHolding()).toBe(true);
  }

  it("lit with 100 steps left at the catch, it blinks on and has 100 left at the eject", () => {
    const rig = makeRig();
    const lamp = () => rig.targets.getSpinnerLampPhase();
    rig.session.onSwitch("lane", 500, 0);
    rig.run(SPINNER_LIT_STEPS - 100 - 2);
    dropIn(rig);
    for (let i = 1; i <= 120; i++) {
      expect(lamp(), `before step ${i} of the hold`).toBe("blink");
      rig.run(1);
    }
    expect(rig.targets.getEjectCount()).toBe(1);
    for (let i = 1; i <= 100; i++) {
      rig.run(1);
      expect(lamp(), `step ${i} after the eject`).toBe("blink");
    }
    rig.run(1);
    expect(lamp()).toBe("off");
  });

  it("a plate that turns goes on turning and paying, on the same steps as with an empty cup", () => {
    /** The step of each paid turn, for a pass of ball 1 at 7 m/s with the spinner lit. */
    const paidOn = (held: boolean): number[] => {
      const rig = makeRig();
      rig.session.onSwitch("lane", 500, 0);
      rig.pass(7, false, LANE_X, 1);
      if (held) dropIn(rig);
      else rig.run(2);
      const steps: number[] = [];
      for (let i = 0; i < 120; i++) {
        const before = rig.log.length;
        rig.run(1);
        const turns = rig.log.slice(before).filter(([what]) => what === "spin");
        for (const spin of turns) {
          expect(spin).toEqual(["spin", 730, expect.any(Number), true]);
          steps.push(i);
        }
      }
      const points = rig.log.filter(([what, p]) => what === "award" && p === SPINNER_LIT_POINTS);
      expect(points).toHaveLength(steps.length);
      return steps;
    };
    // The sixth and last turn of this pass comes after the hold.
    const steps = paidOn(true);
    expect(steps).toHaveLength(5);
    expect(steps).toEqual(paidOn(false));
  });

  /** The real game, its world standing still, so that no ball is caught or lost. */
  function litGame() {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const game = composeGame(world);
    // The control: the same rules without a word from the session ask their own saucer.
    const alone = new TableTargets(world, null, game.session, game.session);
    const run = (steps: number): void => {
      for (let i = 0; i < steps; i++) {
        game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
        game.afterStep();
        alone.service();
      }
    };
    game.session.onStart();
    run(1);
    game.session.onSwitch("lane", 500);
    alone.onSwitch("lane", 500, 0);
    const lamps = () => [game.targets.getSpinnerLampPhase(), alone.getSpinnerLampPhase()];
    return { world, game, run, lamps };
  }

  it("the lit time stands still for a ball that the session holds without the saucer (10 D-11)", () => {
    const { game, run, lamps } = litGame();
    const { session, targets } = game;
    run(SPINNER_LIT_STEPS - 100);
    expect(lamps()).toEqual(["blink", "blink"]);
    session.onHold(session.activeBallId);
    run(300);
    expect(targets.isHolding()).toBe(false);
    expect(lamps()).toEqual(["blink", "off"]);
    session.onRelease(session.activeBallId);
    run(100);
    expect(lamps()[0]).toBe("blink");
    run(1);
    expect(lamps()[0]).toBe("off");
  });

  it("the lit time runs on after a re-serve, while the ball waits on the plunger (10 D-11)", () => {
    const { world, game, run, lamps } = litGame();
    const { session } = game;
    const first = session.activeBallId;
    world.holdBall(first, 1.4, 2); // clear of the chute: the ball save starts
    run(10);
    const drain: CollisionEvent = { ...contact("wall"), ballId: first, elementKind: "drain" };
    vi.spyOn(world, "drainEvents").mockReturnValueOnce([drain]);
    run(1);
    expect(session.getReserveCount()).toBe(1);
    run(SPINNER_LIT_STEPS - 11);
    expect(session.getBallRole(session.activeBallId)).toBe("plunger");
    expect(lamps()).toEqual(["blink", "blink"]);
    run(1);
    expect(lamps()).toEqual(["off", "off"]);
  });
});

describe("the saucer in a real game (09-16, SCOOP-01)", () => {
  /** A game with its ball at `spawn`, given `velocity` (m/s), and its step function. */
  function makeGame(
    spawn: Vec2,
    velocity: Vec2 = { x: 0, y: 0 },
    targetRules = true,
    session: GameSessionOptions = {},
  ) {
    const world = new PlanckWorld({ table: TABLE_SPEC });
    const game = composeGame(world, {
      spawn,
      targetRules,
      session: { ballSaveSteps: 0, ...session },
    });
    const touched: string[] = [];
    game.router.register((e) => void touched.push(`${e.elementKind} ${e.elementId}`));
    const id = (): number => game.session.activeBallId;
    const ball = (): BallState => {
      const b = world.getBalls()[0];
      if (!b) throw new Error("no ball on the table");
      return b;
    };
    const step = (nudgeLeft = false): void => {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, nudgeLeft });
      world.step(FIXED_DT);
      game.afterStep();
    };
    game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, start: true });
    const m = ballMass(BALL_RADIUS_M);
    world.applyImpulse(id(), velocity.x * m, velocity.y * m);
    world.step(FIXED_DT);
    game.afterStep();
    /** Step until the ball lies in the cup. Throws when it is not there within a second. */
    const toCatch = (): void => {
      for (let i = 0; !(ball().x === CUP.x && ball().y === CUP.y); i++) {
        if (i >= 120) throw new Error("the ball was not caught");
        step();
      }
    };
    return { world, game, touched, ball, step, toCatch };
  }

  it.each([
    ["falls in from above", { x: 1.45, y: 4.2 }, { x: 0, y: 0 }],
    ["is shot up from the left bat at 14 m/s", { x: 1.2, y: 5.2 }, { x: 5.8, y: -12.7 }],
    ["rolls in from the side", { x: 1.8, y: CUP.y - 0.01 }, { x: -3, y: -0.2 }],
  ])("a ball that %s lies still for 180 steps and goes to the left bat", (_name, from, v) => {
    const g = makeGame(from, v);
    g.toCatch();
    for (let i = 1; i <= 179; i++) {
      g.step();
      const { x, y, vx, vy } = g.ball();
      expect([x, y, vx, vy], `step ${i}`).toEqual([CUP.x, CUP.y, 0, 0]);
    }
    g.step();
    expect([g.ball().x, g.ball().y, g.ball().vx, g.ball().vy]).toEqual([CUP.x, CUP.y, -0.85, 0]);
    // The first thing it meets is the left bat (id 0).
    g.touched.length = 0;
    for (let i = 0; g.touched.length === 0; i++) {
      if (i >= 600) throw new Error("the ball met nothing");
      g.step();
    }
    expect(g.touched[0]).toBe("flipper 0");
  });

  const ABOVE_CUP: Vec2 = { x: 1.45, y: 4.2 };
  const STILL: Vec2 = { x: 0, y: 0 };

  it("one catch raises the score by exactly 2,500, and the ball is held until the eject", () => {
    const g = makeGame(ABOVE_CUP);
    const { session, targets } = g.game;
    const id = session.activeBallId;
    expect(session.getBallRole(id)).toBe("inPlay");
    while (!targets.isHolding()) {
      expect(session.getScore()).toBe(0);
      g.step();
    }
    // The first catch of a game starts a mission (10 D-05).
    for (let i = 0; i < 180; i++) {
      expect(session.getScore(), `step ${i}`).toBe(2500);
      expect(session.getBallRole(id)).toBe("held");
      expect(session.getBallCount()).toBe(1);
      g.step();
    }
    expect(targets.getEjectCount()).toBe(1);
    expect(session.getBallRole(id)).toBe("inPlay");
    expect(session.getBallCount()).toBe(1);
    expect(session.getScore()).toBe(2500);
  });

  it("ends an armed skill shot without an award (D-12)", () => {
    const g = makeGame(ABOVE_CUP);
    const { session } = g.game;
    expect(session.getSkillPhase()).not.toBe("off");
    g.toCatch();
    expect(session.getSkillPhase()).toBe("off");
    expect(session.getSkillShotCount()).toBe(0);
    expect(session.getScore()).toBe(2500);
  });

  it("a tilted ball is caught and sent off without points, and the game goes on (D-19)", () => {
    // The search would act after 10 still steps, far inside the hold.
    const g = makeGame(ABOVE_CUP, STILL, true, { ballSearchSteps: 10 });
    const { session, targets } = g.game;
    // The test keeps the ball above the cup until the table is tilted.
    const { id } = g.ball();
    g.world.holdBall(id, ABOVE_CUP.x, ABOVE_CUP.y);
    for (let i = 0; session.getState() === "playing"; i++) {
      if (i >= 4 * NUDGE_COOLDOWN_STEPS) throw new Error("no tilt");
      g.step(true);
    }
    g.world.releaseBall(id, 0, 0);
    const score = session.getScore();
    g.toCatch();
    expect(session.getBallRole(id)).toBe("held");
    for (let i = 0; i < 120; i++) g.step();
    expect(targets.getEjectCount()).toBe(1);
    expect(session.getBallSearchCount()).toBe(0);
    for (let i = 0; session.getState() === "tilted"; i++) {
      if (i >= 1200) throw new Error("the tilted ball did not drain within 10 s");
      g.step();
    }
    expect(session.getGiveUpCount()).toBe(0);
    expect(session.getScore()).toBe(score);
    expect(session.getState()).toBe("bonus");
  });

  it("in the bonus and at game over it catches a ball without points", () => {
    const g = makeGame({ x: 1.45, y: 5.75 }); // right above the drain
    const { session, targets } = g.game;
    const drain = (): void => {
      for (let i = 0; session.getState() === "playing"; i++) {
        if (i >= 240) throw new Error("the ball did not drain");
        g.step();
      }
    };
    /** Drop a ball that is none of the game over the cup, until it is caught. */
    const visit = (): void => {
      const catches = targets.getCatchCount();
      const score = session.getScore();
      const id = g.world.addBall({ ...ABOVE_CUP, vy: 6 });
      for (let i = 0; targets.getCatchCount() === catches; i++) {
        if (i >= 60) throw new Error("the ball was not caught");
        g.step();
      }
      expect(targets.getHeldBallId()).toBe(id);
      expect(session.getScore()).toBe(score);
      expect(session.getBallRole(id)).toBeNull();
      g.world.removeBall(id);
    };
    drain();
    expect(session.getState()).toBe("bonus");
    visit();
    expect(session.getState()).toBe("bonus");
    for (let i = 0; session.getState() !== "game-over"; i++) {
      if (i >= 3000) throw new Error("the game did not end");
      g.step();
    }
    for (let i = 0; targets.isHolding(); i++) {
      if (i >= 120) throw new Error("the cup did not empty");
      g.step();
    }
    visit();
    expect(session.getState()).toBe("game-over");
  });

  it("with targetRules: false the ball rolls on", () => {
    const g = makeGame({ x: 1.45, y: 4.2 }, { x: 0, y: 0 }, false);
    let nearest = Infinity;
    for (let i = 0; g.ball().y < 4.9; i++) {
      if (i >= 240) throw new Error("the ball did not get past the cup");
      g.step();
      nearest = Math.min(nearest, Math.hypot(g.ball().x - CUP.x, g.ball().y - CUP.y));
      expect(g.ball().vy, `step ${i}`).toBeGreaterThan(0);
    }
    expect(nearest).toBeLessThan(CUP.radius);
  });
});

describe("TableTargets: while the game is not live", () => {
  it("a crossing does nothing, and none is made up when the game is live again", () => {
    const rig = makeRig();
    rig.gate.live = false;
    rig.pass(7);
    rig.gate.live = true;
    rig.run(TO_REST);
    expect(rig.log).toEqual([]);
    expect(rig.targets.getSpinCount()).toBe(0);
  });

  it("a plate that turns at a tilt goes on turning, without points, switch or feedback", () => {
    const rig = makeRig();
    rig.pass(7);
    for (let i = 0; i < TO_REST && rig.paid() < 2; i++) rig.targets.service();
    expect(rig.paid()).toBe(2);
    const heard = rig.log.length;
    rig.gate.live = false;
    const angle = rig.targets.getSpinnerAngle();
    rig.targets.service();
    expect(rig.targets.getSpinnerAngle()).toBeGreaterThan(angle);
    rig.run(TO_REST);
    expect(rig.log).toHaveLength(heard);
    expect(rig.targets.getSpinCount()).toBe(6);
    expect(rig.targets.getSpinnerAngle()).toBe(6.5);
  });
});

describe("TableTargets: a table without the new parts", () => {
  it("scores nothing, throws nothing and shows a plate at rest", () => {
    const rig = makeRig(V11_TABLE_SPEC);
    rig.session.onSwitch("lane", 500, 0);
    rig.touch("flipper");
    rig.orbit(LANE_X);
    rig.pass(13);
    rig.send(...IDS.map((id) => hitOn(id)));
    rig.run(TO_REST);
    rig.session.onServe();
    rig.session.onGameOver();
    expect(rig.log).toEqual([]);
    for (const id of IDS) expect(rig.targets.isTargetUp(id)).toBe(false);
    expect(rig.targets.getDropCount()).toBe(0);
    expect(rig.targets.getClearCount()).toBe(0);
    expect(rig.targets.getClearAge()).toBe(-1);
    expect(rig.targets.getRaiseCount()).toBe(0);
    expect(rig.targets.getSweepCount()).toBe(0);
    expect(rig.targets.getLastSweepValue()).toBe(0);
    expect(rig.targets.getSweepAge()).toBe(-1);
    expect(rig.targets.getSpinnerLampPhase()).toBe("off");
    expect(rig.targets.getSpinnerAngle()).toBe(0.5);
    expect(rig.targets.getPreviousSpinnerAngle()).toBe(0.5);
    expect(rig.targets.isSpinnerMoving()).toBe(false);
    expect(rig.targets.getSpinnerRate()).toBe(0);
    expect(rig.targets.getSpinCount()).toBe(0);
  });
});
