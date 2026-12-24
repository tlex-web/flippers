import { describe, expect, it } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import type { BallState } from "../physics/types";
import { resolve } from "../table/resolve";
import { TABLE_SPEC, V11_TABLE_SPEC, type TableSpec } from "../table/spec";
import type { SessionTargets } from "./game-session";
import { TableTargets } from "./table-targets";
import {
  SPINNER_LIT_POINTS,
  SPINNER_LIT_STEPS,
  SPINNER_POINTS,
  SPINNER_RATE_PER_SPEED,
} from "./tuning";

/**
 * TableTargets contracts (plan 09-05 Task 1, SPIN-01): a ball placed by hand crosses the
 * spinner of the shipped table, and each full turn pays, reaches the rule hook and then
 * the feedback. The plate itself is tested in spinner.test.ts, the path in
 * ball-paths.test.ts.
 */

const LINE_Y = 1.6;
/** In the middle of the right orbit lane. */
const LANE_X = 2.55;

type Ball = { -readonly [K in keyof BallState]: BallState[K] };

function makeRig(table: TableSpec = TABLE_SPEC) {
  const elements = resolve(table);
  const balls: Ball[] = [];
  const log: (readonly unknown[])[] = [];
  const gate = {
    live: true,
    isLive: () => gate.live,
    award: (points: number) => void log.push(["award", points]),
  };
  const targets = new TableTargets(
    { getElements: () => elements, getBalls: () => balls },
    new CollisionRouter({ drainEvents: () => [] }),
    gate,
    {
      onSwitch: (kind, id, bank) => void log.push(["switch", kind, id, bank]),
      trySave: () => false,
    },
    { onSpin: (id, rate, lit) => void log.push(["spin", id, rate, lit]) },
  );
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
  /** The same rules, as the session calls them. */
  const session: SessionTargets = targets;
  return { targets, session, balls, log, gate, place, pass, run, paid };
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

describe("TableTargets: a table without a spinner", () => {
  it("scores nothing, throws nothing and shows a plate at rest", () => {
    const rig = makeRig(V11_TABLE_SPEC);
    rig.session.onSwitch("lane", 500);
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
