import { describe, expect, it } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import { mulberry32 } from "../harness/prng";
import type { BallState, CollisionEvent } from "../physics/types";
import { resolve } from "../table/resolve";
import { TABLE_SPEC, V11_TABLE_SPEC, type TableSpec } from "../table/spec";
import type { SessionTargets } from "./game-session";
import { TableTargets } from "./table-targets";
import {
  ORBIT_POINTS,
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
 * with bat, bumper and sling contacts on a real bus.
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

function contact(elementKind: Touched): CollisionEvent {
  return {
    type: elementKind === "flipper" ? "ball-flipper" : "ball-wall",
    ballId: 0,
    elementKind,
    elementId: 1,
    point: { x: 0, y: 0 },
    center: { x: 0, y: 0 },
    normalImpulse: 1,
  };
}

function makeRig(table: TableSpec = TABLE_SPEC) {
  const elements = resolve(table);
  const balls: Ball[] = [];
  const log: (readonly unknown[])[] = [];
  const gate = {
    live: true,
    isLive: () => gate.live,
    award: (points: number) => void log.push(["award", points]),
  };
  let batch: CollisionEvent[] = [];
  const router = new CollisionRouter({ drainEvents: () => batch });
  // Stands for the reactive elements, which hear the bus first: a bumper or sling hit
  // reaches the targets through the session, inside the same event.
  router.register(({ elementKind: kind, elementId }) => {
    if (kind === "bumper" || kind === "slingshot") session.onSwitch(kind, elementId);
  });
  const targets = new TableTargets(
    { getElements: () => elements, getBalls: () => balls },
    router,
    gate,
    {
      onSwitch: (kind, id, bank) => void log.push(["switch", kind, id, bank]),
      trySave: () => false,
    },
    {
      onSpin: (id, rate, lit) => void log.push(["spin", id, rate, lit]),
      onOrbit: (id) => void log.push(["orbit", id]),
    },
  );
  /** The same rules, as the session calls them. */
  const session: SessionTargets = targets;
  /** One bus batch: the ball touches these, in this order. */
  const touch = (...kinds: Touched[]): void => {
    batch = kinds.map(contact);
    router.dispatch();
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
    // No ball for one step, so that the way to the starting place crosses nothing.
    balls.length = 0;
    targets.service();
    place(x, ORBIT_Y + side, 0, down ? 5 : -5);
    targets.service();
    between();
    place(x, ORBIT_Y - side, 0, down ? 5 : -5);
    targets.service();
  };
  return { targets, session, balls, log, gate, touch, place, pass, orbit, run, paid };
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

describe("TableTargets: an inlane lights the spinner (09-06, COMBO-01, D-09, D-10)", () => {
  it("either inlane lights it, and no other switch does", () => {
    for (const id of [500, 501]) {
      const rig = makeRig();
      expect(rig.targets.getSpinnerLampPhase()).toBe("off");
      rig.session.onSwitch("lane", id);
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
    for (const kind of others) rig.session.onSwitch(kind, 1);
    rig.run(1);
    expect(rig.targets.getSpinnerLampPhase()).toBe("off");
  });

  it("a turn while lit pays 1,000 and tells the feedback so", () => {
    expect(SPINNER_LIT_POINTS).toBe(1000);
    const rig = makeRig();
    rig.session.onSwitch("lane", 500);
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
      rig.session.onSwitch("lane", 500);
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
    rig.session.onSwitch("lane", 501);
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
      rig.touch("flipper");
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
      rig.session.onSwitch(kind, 1);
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

  /** A ball that comes up from the plunger and goes down over the line at x 2.94, 2.8 m/s. */
  function launched() {
    const rig = makeRig();
    for (const [x, y] of [PLUNGER, [3.05, 2.5], [3.05, 1.0], [2.94, 1.55], [2.94, 1.65]] as const) {
      rig.place(x, y, 0, 2.8);
      rig.targets.service();
    }
    rig.place(...OVER_THE_TOP, 0, 2.8);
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
    rig.session.onSwitch("lane", 500);
    rig.touch("flipper");
    rig.orbit(LANE_X);
    rig.pass(13);
    rig.run(TO_REST);
    expect(rig.log).toEqual([]);
    expect(rig.targets.getSpinnerLampPhase()).toBe("off");
    expect(rig.targets.getSpinnerAngle()).toBe(0.5);
    expect(rig.targets.getPreviousSpinnerAngle()).toBe(0.5);
    expect(rig.targets.isSpinnerMoving()).toBe(false);
    expect(rig.targets.getSpinnerRate()).toBe(0);
    expect(rig.targets.getSpinCount()).toBe(0);
  });
});
