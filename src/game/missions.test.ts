import { describe, expect, it } from "vitest";

import { MISSIONS, Missions, NO_MISSION, saucerUse, type SaucerUse } from "./missions";
import { BestRank, Ranks } from "./ranks";
import type { SwitchKind } from "./reactive-elements";
import {
  MISSION_CLOCK_STEPS,
  MISSION_GRACE_STEPS,
  MISSION_LAST_SECONDS,
  MISSION_RAISED_POINTS,
  MISSION_RAISED_STEP_POINTS,
} from "./tuning";

/**
 * The rules of the four missions by themselves (plans 10-02 and 10-03, MISS-01, MISS-02,
 * MISS-04, MISS-05): what counts, the queue, the points, the clock, and what ends a mission for
 * good. And the second round of them, which First Light brings (plan 12-05, 12 D-04, D-16, D-17).
 * That a hit on the table reaches them is in game-e2e.test.ts, and every ending in the real game in
 * missions.table.test.ts.
 */

/** Every kind of switch. A new one fails tsc until it is here. */
const KINDS = Object.keys({
  bumper: 0,
  slingshot: 0,
  rollover: 0,
  lane: 0,
  target: 0,
  spinner: 0,
  orbit: 0,
  saucer: 0,
} satisfies Record<SwitchKind, 0>) as SwitchKind[];

const ALL = [0, 1, 2, 3];
const nameOf = (mission: number): string => MISSIONS[mission]?.kind ?? "no mission";
const namesOf = (order: readonly number[]): string => order.map(nameOf).join(", ");

function makeRig() {
  const awards: number[] = [];
  const ranks = new Ranks(new BestRank(null));
  const missions = new Missions({ award: (points) => void awards.push(points) }, ranks);
  const hit = (kind: SwitchKind, times = 1): void => {
    for (let i = 0; i < times; i++) missions.onSwitch(kind);
  };
  const catchBall = (): void => hit("saucer");
  /** Fail missions until `mission` is the one that runs. */
  const startMission = (mission: number): void => {
    if (missions.getMission() === NO_MISSION) catchBall();
    for (let i = 0; missions.getMission() !== mission; i++) {
      if (i >= MISSIONS.length) throw new Error(`${nameOf(mission)} is not in the queue`);
      missions.onBallLost();
      catchBall();
    }
  };
  /** Hit what the running mission counts, as often as it asks for. */
  const finish = (): void => {
    const mission = MISSIONS[missions.getMission()];
    if (!mission) throw new Error("no mission to finish");
    hit(mission.counts, mission.goal - missions.getProgress());
  };
  /** The queue from its head on, read by failing each mission once, which leaves it as it was. */
  const queue = (): number[] => {
    const seen: number[] = [];
    for (;;) {
      catchBall();
      const mission = missions.getMission();
      if (seen.includes(mission)) break;
      seen.push(mission);
      missions.onBallLost();
    }
    // One mission runs too many: put it behind the others again, then go once around.
    missions.onBallLost();
    for (let i = 1; i < seen.length; i++) {
      catchBall();
      missions.onBallLost();
    }
    return seen;
  };
  /** Let the clock run for `steps` steps. */
  const run = (steps: number): void => {
    for (let i = 0; i < steps; i++) missions.tick(true);
  };
  return { missions, ranks, awards, hit, catchBall, startMission, finish, queue, run };
}

/** The same, in a started game. */
function makeGame() {
  const rig = makeRig();
  rig.missions.onGameStart();
  return rig;
}

describe("saucerUse: what a catch does (10 D-01, 11 D-07, 12 D-02)", () => {
  /** Lock lit, jackpot lit, in multiball, mission ready, First Light lit: all 32 cases. */
  const CASES: [boolean, boolean, boolean, boolean, boolean, SaucerUse][] = [
    [false, false, false, false, false, "plain"],
    [false, false, false, true, false, "mission"],
    [false, false, true, false, false, "plain"],
    [false, false, true, true, false, "plain"],
    [false, true, false, false, false, "jackpot"],
    [false, true, false, true, false, "jackpot"],
    [false, true, true, false, false, "jackpot"],
    [false, true, true, true, false, "jackpot"],
    [true, false, false, false, false, "lock"],
    [true, false, false, true, false, "lock"],
    // A lit lock in a multiball: another locked ball would bring a third one, so it waits.
    [true, false, true, false, false, "plain"],
    [true, false, true, true, false, "plain"],
    [true, true, false, false, false, "lock"],
    [true, true, false, true, false, "lock"],
    [true, true, true, false, false, "jackpot"],
    [true, true, true, true, false, "jackpot"],

    // First Light is lit, and nothing with two balls runs: it comes first.
    [false, false, false, false, true, "firstLight"],
    [false, false, false, true, true, "firstLight"],
    [true, false, false, false, true, "firstLight"],
    [true, false, false, true, true, "firstLight"],
    // In the last chance of a jackpot it waits, so that the jackpot can still be collected.
    [false, true, false, false, true, "jackpot"],
    [false, true, false, true, true, "jackpot"],
    // First Light, lock and last chance all lit: the lock wins, and that is meant. While First Light
    // waits, the order of 11 D-07 holds (12 D-02), and there the lock comes before the jackpot. So
    // First Light waits through that Double Dawn too. Do not "repair" it.
    [true, true, false, false, true, "lock"],
    [true, true, false, true, true, "lock"],
    // In a multiball it waits as well.
    [false, false, true, false, true, "plain"],
    [false, false, true, true, true, "plain"],
    [false, true, true, false, true, "jackpot"],
    [false, true, true, true, true, "jackpot"],
    [true, false, true, false, true, "plain"],
    [true, false, true, true, true, "plain"],
    [true, true, true, false, true, "jackpot"],
    [true, true, true, true, true, "jackpot"],
  ];

  it.each(CASES)(
    "lock lit %s, jackpot lit %s, multiball %s, mission ready %s, First Light lit %s: %s",
    (lockLit, jackpotLit, inMultiball, missionReady, firstLightLit, use) => {
      expect(saucerUse(lockLit, jackpotLit, inMultiball, missionReady, firstLightLit)).toBe(use);
    },
  );

  it("the table names each case once", () => {
    expect(CASES).toHaveLength(32);
    expect(new Set(CASES.map((row) => row.slice(0, 5).join())).size).toBe(32);
  });

  it("without First Light only a lit lock in a multiball does something else than in Phase 11", () => {
    /** The order of 11 D-07 as Phase 11 had it. */
    const before = (lock: boolean, jackpot: boolean, multiball: boolean, mission: boolean) =>
      lock ? "lock" : jackpot ? "jackpot" : mission && !multiball ? "mission" : "plain";
    const changed = CASES.filter(
      ([lock, jackpot, multiball, mission, firstLight, use]) =>
        !firstLight && use !== before(lock, jackpot, multiball, mission),
    );
    expect(changed.map((row) => row.slice(0, 4))).toEqual([
      [true, false, true, false],
      [true, false, true, true],
      [true, true, true, false],
      [true, true, true, true],
    ]);
  });
});

describe("Missions: what a catch is used for (11 D-07)", () => {
  it("is ready without a mission and in the grace of one", () => {
    const { missions, catchBall, run } = makeGame();
    expect(missions.isReady()).toBe(true);
    catchBall();
    expect(missions.isReady()).toBe(false);
    run(CLOCK - 1);
    expect(missions.isReady()).toBe(false);
    run(1);
    expect(missions.isReady()).toBe(true);
    run(GRACE);
    expect([missions.getMission(), missions.isReady()]).toEqual([NO_MISSION, true]);
  });

  it.each(["lock", "jackpot", "plain"] as const)(
    "a catch that is a %s starts no mission and fails none in its grace",
    (use) => {
      let answer: SaucerUse = "mission";
      const ranks = new Ranks(new BestRank(null));
      const missions = new Missions({ award: () => {} }, ranks, () => answer);
      missions.onGameStart();
      answer = use;
      missions.onSwitch("saucer");
      expect(missions.getStartCount()).toBe(0);
      answer = "mission";
      missions.onSwitch("saucer");
      expect(missions.getMission()).toBe(0);
      for (let i = 0; i < CLOCK; i++) missions.tick(true);
      expect(missions.isInGrace()).toBe(true);
      answer = use;
      missions.onSwitch("saucer");
      expect([missions.getMission(), missions.getFailCount()]).toEqual([0, 0]);
    },
  );
});

describe("Missions: what counts (10 D-07, D-08)", () => {
  it("counts 10 bumpers, 15 spins, 2 targets and 3 orbits, in this order", () => {
    expect(MISSIONS.map((m) => [m.counts, m.goal])).toEqual([
      ["bumper", 10],
      ["spinner", 15],
      ["target", 2],
      ["orbit", 3],
    ]);
  });

  it.each(MISSIONS.map((m, i) => ({ ...m, i })))(
    "$kind runs up to one hit below its goal and is complete at it",
    ({ i, counts, goal }) => {
      const { missions, awards, hit, startMission } = makeGame();
      startMission(i);
      for (let n = 1; n < goal; n++) {
        hit(counts);
        expect([missions.getMission(), missions.getProgress()]).toEqual([i, n]);
      }
      expect(awards).toEqual([]);
      hit(counts);
      expect([missions.getMission(), missions.getProgress()]).toEqual([NO_MISSION, 0]);
      expect(awards).toEqual([50_000]);
      // More hits of the same step find no mission.
      hit(counts, goal);
      expect(missions.getProgress()).toBe(0);
      expect(awards).toEqual([50_000]);
    },
  );

  it.each(MISSIONS.map((m, i) => ({ ...m, i })))(
    "$kind ignores every other switch, a plain catch included",
    ({ i, counts, goal }) => {
      const { missions, awards, hit, startMission } = makeGame();
      startMission(i);
      hit(counts, goal - 1);
      const starts = missions.getStartCount();
      const others = KINDS.filter((kind) => kind !== counts);
      expect(others).toHaveLength(KINDS.length - 1);
      for (const kind of others) {
        hit(kind, 25);
        expect([missions.getMission(), missions.getProgress()], kind).toEqual([i, goal - 1]);
      }
      expect(missions.getStartCount()).toBe(starts);
      expect(awards).toEqual([]);
    },
  );

  it("hits without a mission count for nothing, also for the next one", () => {
    const { missions, hit, catchBall } = makeGame();
    hit("bumper", 25);
    expect(missions.getProgress()).toBe(0);
    catchBall();
    expect([missions.getMission(), missions.getProgress()]).toEqual([0, 0]);
  });
});

describe("Missions: the queue (10 D-03, D-04)", () => {
  it("starts in the order of the list, and reading it here changes nothing", () => {
    const { queue } = makeGame();
    expect(queue()).toEqual(ALL);
    expect(queue()).toEqual(ALL);
  });

  it("a failed mission goes to the back, a completed one leaves", () => {
    const { missions, queue, startMission, finish } = makeGame();
    startMission(0);
    missions.onBallLost();
    expect(queue()).toEqual([1, 2, 3, 0]);
    startMission(1);
    finish();
    expect(queue()).toEqual([2, 3, 0]);
  });

  it("is full again in the first order when all four are done, and a repeat promotes nobody", () => {
    const { missions, awards, queue, startMission, finish } = makeGame();
    for (const mission of [2, 0, 3, 1]) {
      startMission(mission);
      finish();
    }
    expect(queue()).toEqual(ALL);
    expect(awards).toEqual([50_000, 75_000, 100_000, 125_000]);
    // Once more around, and the queue is full a third time.
    for (const mission of ALL) {
      startMission(mission);
      finish();
      expect(awards.at(-1), nameOf(mission)).toBe(50_000);
      expect(missions.getLastAward()).toBe(50_000);
      expect(missions.wasPromoted(), nameOf(mission)).toBe(false);
    }
    expect(queue()).toEqual(ALL);
    expect(missions.getCompletionCount()).toBe(8);
    expect(missions.getPromotionCount()).toBe(4);
    expect(missions.getRank()).toBe(5);
  });

  it("the catch that follows a completion in the same step starts the next mission", () => {
    const { missions, hit, catchBall } = makeGame();
    catchBall();
    hit("bumper", 10);
    catchBall();
    expect(missions.getMission()).toBe(1);
  });
});

/** Every order of `items`. */
function ordersOf(items: readonly number[]): number[][] {
  if (items.length <= 1) return [[...items]];
  return items.flatMap((first) =>
    ordersOf(items.filter((item) => item !== first)).map((rest) => [first, ...rest]),
  );
}

describe("Missions: points and ranks (10 D-21, D-24)", () => {
  it("pays 50,000 to 125,000 and ends at rank 5 in all 24 orders of the four missions", () => {
    const played = new Set<string>();
    for (const order of ordersOf(ALL)) {
      const { missions, awards, startMission, finish } = makeGame();
      order.forEach((mission, done) => {
        const at = `${nameOf(mission)} as number ${done + 1} of ${namesOf(order)}`;
        startMission(mission);
        finish();
        const points = 50_000 + 25_000 * done;
        expect(awards, at).toHaveLength(done + 1);
        expect(awards.at(-1), at).toBe(points);
        expect(missions.getLastAward(), at).toBe(points);
        expect(missions.getLastCompleted(), at).toBe(mission);
        expect(missions.wasPromoted(), at).toBe(true);
        expect(missions.getRank(), at).toBe(done + 2);
      });
      expect(missions.getBestRank(), namesOf(order)).toBe(5);
      played.add(namesOf(order));
    }
    expect(played.size).toBe(24);
  });

  it("the fourth completion after a jackpot pays in full and promotes nobody", () => {
    const { missions, ranks, awards, startMission, finish } = makeGame();
    ranks.onJackpot();
    for (const mission of ALL) {
      startMission(mission);
      finish();
    }
    expect(awards.at(-1)).toBe(125_000);
    expect(missions.wasPromoted()).toBe(false);
    expect(missions.getRank()).toBe(5);
    expect(missions.getPromotionCount()).toBe(4);
  });
});

describe("Missions: what ends one, and what does not (10 D-13)", () => {
  it.each(["onBallLost", "onTilt"] as const)("%s fails a running mission once", (ending) => {
    const { missions, awards, hit, catchBall, queue } = makeGame();
    missions[ending]();
    expect(missions.getFailCount()).toBe(0);
    catchBall();
    hit("bumper", 9);
    missions[ending]();
    missions[ending]();
    expect(missions.getFailCount()).toBe(1);
    expect([missions.getMission(), missions.getProgress()]).toEqual([NO_MISSION, 0]);
    // It costs the progress and nothing else.
    expect([awards, missions.getRank(), missions.getCompletionCount()]).toEqual([[], 1, 0]);
    expect(queue()).toEqual([1, 2, 3, 0]);
  });

  it("a tilted ball that is then lost fails it once", () => {
    const { missions, catchBall } = makeGame();
    catchBall();
    missions.onTilt();
    missions.onBallLost();
    expect(missions.getFailCount()).toBe(1);
  });

  it.each(["onServe", "onReServe"] as const)("%s keeps mission and progress", (call) => {
    const { missions, hit, catchBall } = makeGame();
    catchBall();
    hit("bumper", 9);
    missions[call]();
    expect([missions.getMission(), missions.getProgress()]).toEqual([0, 9]);
    hit("bumper");
    expect(missions.getCompletionCount()).toBe(1);
  });

  it("game over keeps the rank until the next game starts", () => {
    const { missions, catchBall, finish } = makeGame();
    catchBall();
    finish();
    missions.onBallLost();
    missions.onGameOver();
    expect(missions.getRank()).toBe(2);
    missions.onGameStart();
    expect(missions.getRank()).toBe(1);
    expect(missions.getBestRank()).toBe(2);
  });
});

/** Length of the clock and of the grace in steps, written out: a changed value has to show here. */
const CLOCK = 4800;
const GRACE = 240;

describe("Missions: the clock and the grace (10 D-10, D-12, MISS-04)", () => {
  /** A game in which Stoke the Coils lacks one hit, before the first step of its clock. */
  function lackingOne() {
    const rig = makeGame();
    rig.catchBall();
    rig.hit("bumper", 9);
    return rig;
  }

  it("has 40 s, 2 s of grace and warns for 5 s", () => {
    expect([MISSION_CLOCK_STEPS, MISSION_GRACE_STEPS, MISSION_LAST_SECONDS]).toEqual([
      CLOCK,
      GRACE,
      5,
    ]);
  });

  it("starts at 4800 steps, and the first step on which it runs makes it 4799", () => {
    const { missions, catchBall, run } = makeGame();
    expect([missions.getStepsLeft(), missions.getSecondsLeft()]).toEqual([0, 0]);
    catchBall();
    expect([missions.getStepsLeft(), missions.getSecondsLeft()]).toEqual([CLOCK, 40]);
    run(1);
    expect([missions.getStepsLeft(), missions.getSecondsLeft()]).toEqual([CLOCK - 1, 40]);
  });

  it("shows the seconds rounded up on every step, 0 only in the grace", () => {
    const { missions, catchBall, run } = makeGame();
    catchBall();
    /** The step count at which each second came up. */
    const cameUp: number[][] = [];
    let shown = 0;
    for (let left = CLOCK; left > 0; left--) {
      expect(missions.getStepsLeft()).toBe(left);
      expect(missions.isInGrace()).toBe(false);
      if (missions.getSecondsLeft() !== shown) {
        shown = missions.getSecondsLeft();
        cameUp.push([shown, left]);
      }
      run(1);
    }
    expect(cameUp).toEqual(Array.from({ length: 40 }, (_, i) => [40 - i, CLOCK - 120 * i]));
    // Five of them are the last seconds, 5 down to 1.
    expect(cameUp.filter(([second = 0]) => second <= MISSION_LAST_SECONDS)).toEqual([
      [5, 600],
      [4, 480],
      [3, 360],
      [2, 240],
      [1, 120],
    ]);
    expect([missions.getStepsLeft(), missions.getSecondsLeft()]).toEqual([0, 0]);
    expect(missions.isInGrace()).toBe(true);
  });

  it("the grace lasts 240 steps, and on the step after it the mission has failed", () => {
    const { missions, catchBall, run, queue } = makeGame();
    catchBall();
    run(CLOCK - 1);
    expect([missions.isInGrace(), missions.getSecondsLeft()]).toEqual([false, 1]);
    for (let step = 1; step <= GRACE; step++) {
      run(1);
      expect([missions.isInGrace(), missions.getMission()], `step ${step}`).toEqual([true, 0]);
      expect(missions.getSecondsLeft()).toBe(0);
    }
    expect([missions.getTimeOutCount(), missions.getTimeOutAge()]).toEqual([0, -1]);
    run(1);
    expect([missions.isInGrace(), missions.getMission()]).toEqual([false, NO_MISSION]);
    expect([missions.getTimeOutCount(), missions.getTimeOutAge()]).toEqual([1, 0]);
    expect(missions.getFailCount()).toBe(1);
    run(3 * CLOCK);
    expect([missions.getTimeOutCount(), missions.getFailCount()]).toEqual([1, 1]);
    expect(missions.getTimeOutAge()).toBe(3 * CLOCK);
    expect(queue()).toEqual([1, 2, 3, 0]);
  });

  it.each([
    ["the last step of the clock", CLOCK - 1, true],
    ["the first step of the grace", CLOCK, true],
    ["the last step of the grace", CLOCK + GRACE - 1, true],
    ["the step after the grace", CLOCK + GRACE, false],
  ])("a hit on %s", (_, steps, completes) => {
    const { missions, awards, hit, run } = lackingOne();
    run(steps);
    hit("bumper");
    expect(awards).toEqual(completes ? [50_000] : []);
    expect(missions.getTimeOutCount()).toBe(completes ? 0 : 1);
    expect([missions.getMission(), missions.getProgress()]).toEqual([NO_MISSION, 0]);
    run(CLOCK);
    expect(missions.getTimeOutCount()).toBe(completes ? 0 : 1);
  });

  it.each([
    ["the clock", 100],
    ["the grace", CLOCK + 100],
  ])("a standing clock changes no count in %s, but the ages go on", (_, steps) => {
    const { missions, run } = lackingOne();
    run(steps);
    const left = [missions.getStepsLeft(), missions.isInGrace()];
    for (let i = 0; i < 2 * CLOCK; i++) missions.tick(false);
    expect([missions.getStepsLeft(), missions.isInGrace()]).toEqual(left);
    expect([missions.getMission(), missions.getProgress()]).toEqual([0, 9]);
    expect(missions.getStartAge()).toBe(steps + 2 * CLOCK);
    // It ends on the same counted step as without the pause.
    run(CLOCK + GRACE - steps - 1);
    expect(missions.getTimeOutCount()).toBe(0);
    run(1);
    expect(missions.getTimeOutCount()).toBe(1);
  });

  it("a catch while the clock runs changes nothing", () => {
    const { missions, catchBall, run } = lackingOne();
    run(100);
    catchBall();
    expect([missions.getMission(), missions.getProgress()]).toEqual([0, 9]);
    expect([missions.getStepsLeft(), missions.getStartCount()]).toEqual([CLOCK - 100, 1]);
  });

  it("a catch in the grace fails the old mission, without a time-out, and starts the next", () => {
    const { missions, catchBall, run, queue } = lackingOne();
    run(CLOCK);
    catchBall();
    expect([missions.getFailCount(), missions.getTimeOutCount()]).toEqual([1, 0]);
    expect(missions.getTimeOutAge()).toBe(-1);
    expect([missions.getMission(), missions.getProgress()]).toEqual([1, 0]);
    expect([missions.getStepsLeft(), missions.isInGrace()]).toEqual([CLOCK, false]);
    missions.onBallLost();
    expect(queue()).toEqual([2, 3, 0, 1]);
  });

  it("with one mission left in the queue, that catch starts the same one again", () => {
    const { missions, hit, catchBall, startMission, finish, run } = makeGame();
    for (const mission of [0, 1, 2]) {
      startMission(mission);
      finish();
    }
    catchBall();
    hit("orbit", 2);
    run(CLOCK);
    catchBall();
    expect([missions.getMission(), missions.getProgress()]).toEqual([3, 0]);
    expect([missions.getStepsLeft(), missions.getFailCount()]).toEqual([CLOCK, 1]);
  });

  it.each(["onBallLost", "onTilt"] as const)(
    "%s on the step of the time-out fails it once",
    (call) => {
      const { missions, catchBall, run, queue } = makeGame();
      catchBall();
      run(CLOCK + GRACE);
      missions[call]();
      expect([missions.getFailCount(), missions.getTimeOutCount()]).toEqual([1, 1]);
      expect(queue()).toEqual([1, 2, 3, 0]);
    },
  );
});

describe("Missions: the time that a lock leaves (11 D-26)", () => {
  /** Ten seconds, written out. */
  const RESUME = 1200;

  it.each<[string, number, number]>([
    ["40 s", CLOCK, CLOCK],
    ["20 s", 2400, 2400],
    ["one step more than 10 s", RESUME + 1, RESUME + 1],
    ["10 s", RESUME, RESUME],
    ["one step less", RESUME - 1, RESUME],
    ["3 s", 360, RESUME],
    ["one step", 1, RESUME],
    ["the first step of the grace", 0, RESUME],
    ["the last step of the grace", 1 - GRACE, RESUME],
  ])("with %s left it goes on with at least 10 s, and its grace after that", (_, left, then) => {
    const { missions, awards, catchBall, hit, run } = makeGame();
    catchBall();
    hit("bumper", 9);
    run(CLOCK - left);
    expect([missions.getStepsLeft(), missions.isInGrace()]).toEqual([Math.max(0, left), left <= 0]);
    missions.freezeForLock();
    expect([missions.getStepsLeft(), missions.isInGrace()]).toEqual([then, false]);
    expect([missions.getMission(), missions.getProgress(), missions.isReady()]).toEqual([
      0,
      9,
      false,
    ]);
    expect([missions.getStartCount(), missions.getFailCount()]).toEqual([1, 0]);
    run(then);
    expect([missions.getStepsLeft(), missions.isInGrace()]).toEqual([0, true]);
    run(GRACE - 1);
    expect(missions.getTimeOutCount()).toBe(0);
    hit("bumper");
    expect(awards).toEqual([50_000]);
  });

  it("a second one adds nothing, and without a mission there is none", () => {
    const { missions, catchBall, run } = makeGame();
    missions.freezeForLock();
    expect([missions.getMission(), missions.getStepsLeft()]).toEqual([NO_MISSION, 0]);
    run(2 * CLOCK);
    expect([missions.getTimeOutCount(), missions.getFailCount()]).toEqual([0, 0]);
    catchBall();
    run(CLOCK - 100);
    missions.freezeForLock();
    missions.freezeForLock();
    expect(missions.getStepsLeft()).toBe(RESUME);
  });
});

describe("Missions: counters and ages for the readers", () => {
  it("before anything happened there is no last completion and no age", () => {
    const { missions } = makeRig();
    expect(missions.getMission()).toBe(NO_MISSION);
    expect(missions.getRank()).toBe(0);
    expect(missions.getLastCompleted()).toBe(NO_MISSION);
    expect(missions.getLastAward()).toBe(0);
    expect(missions.wasPromoted()).toBe(false);
    missions.tick(false);
    expect([missions.getStartAge(), missions.getCompletionAge()]).toEqual([-1, -1]);
  });

  it("an age is 0 at the end of its own step and goes on, also when the mission is over", () => {
    const { missions, catchBall, finish } = makeGame();
    const ages = () => [missions.getStartAge(), missions.getCompletionAge()];
    missions.tick(false);
    catchBall();
    expect(ages()).toEqual([0, -1]);
    missions.tick(false);
    missions.tick(false);
    expect(ages()).toEqual([2, -1]);
    finish();
    expect(ages()).toEqual([2, 0]);
    missions.tick(false);
    expect(ages()).toEqual([3, 1]);
    catchBall();
    expect(ages()).toEqual([0, 1]);
  });
});

describe("Missions: how long a catch holds the ball (10 D-05)", () => {
  it("180 steps in the step of a start, 120 before, after and for a plain catch", () => {
    const { missions, catchBall, run } = makeGame();
    expect(missions.getHoldSteps()).toBe(120);
    catchBall();
    expect(missions.getHoldSteps()).toBe(180);
    missions.tick(false);
    expect(missions.getHoldSteps()).toBe(120);
    catchBall();
    expect(missions.getHoldSteps()).toBe(120);
    run(CLOCK);
    catchBall();
    expect(missions.getHoldSteps()).toBe(180);
  });
});

describe("Missions: how long the ages live (10 UI contract, status line)", () => {
  /** A game with a completion 30 steps, a time-out 20 steps and a start 10 steps ago. */
  function withAges() {
    const rig = makeGame();
    const { missions, catchBall, finish, run } = rig;
    catchBall();
    finish();
    catchBall();
    run(CLOCK + GRACE);
    run(10);
    catchBall();
    run(10);
    const ages = () => [
      missions.getStartAge(),
      missions.getTimeOutAge(),
      missions.getCompletionAge(),
    ];
    expect(ages()).toEqual([10, 20, CLOCK + GRACE + 20]);
    return { missions, ages };
  }

  it("a lost ball ends start and time-out, and the completion goes on", () => {
    const { missions, ages } = withAges();
    missions.onBallLost();
    missions.tick(false);
    missions.onServe();
    missions.tick(false);
    expect(ages()).toEqual([-1, -1, CLOCK + GRACE + 22]);
  });

  it.each(["onTilt", "onGameOver", "onGameStart"] as const)("%s ends all three", (call) => {
    const { missions, ages } = withAges();
    missions[call]();
    missions.tick(false);
    expect(ages()).toEqual([-1, -1, -1]);
  });

  it("a ball save ends none", () => {
    const { missions, ages } = withAges();
    const before = ages();
    missions.onReServe();
    expect(ages()).toEqual(before);
  });
});

describe("Missions: the end of one for First Light (12 D-04)", () => {
  it("goes to the back of the queue without points, a time-out or a change of the ages", () => {
    const { missions, awards, hit, catchBall, startMission, finish, queue, run } = makeGame();
    startMission(1);
    finish();
    catchBall();
    hit("target");
    run(7);
    const read = () => ({
      ages: [missions.getStartAge(), missions.getTimeOutAge(), missions.getCompletionAge()],
      timeOuts: missions.getTimeOutCount(),
      awards: [...awards],
      last: [missions.getLastCompleted(), missions.getLastAward(), missions.wasPromoted()],
      done: [missions.getDoneCount(), missions.getCompletionCount(), missions.getRank()],
    });
    const before = read();
    expect(before.ages).toEqual([7, -1, 7]);
    const fails = missions.getFailCount();
    expect(missions.getMission()).toBe(2);

    missions.endForFirstLight();
    expect(read()).toEqual(before);
    expect([missions.getMission(), missions.getProgress()]).toEqual([NO_MISSION, 0]);
    expect([missions.getStepsLeft(), missions.isInGrace()]).toEqual([0, false]);
    expect(missions.getFailCount()).toBe(fails + 1);
    // Its clock is gone too: nothing runs out later.
    run(2 * CLOCK);
    expect(missions.getTimeOutCount()).toBe(0);
    expect(queue()).toEqual([3, 0, 2]);
  });

  it("changes nothing without a mission", () => {
    const { missions, awards, queue } = makeGame();
    missions.endForFirstLight();
    expect([missions.getFailCount(), missions.getTimeOutCount(), awards]).toEqual([0, 0, []]);
    expect(queue()).toEqual(ALL);
  });
});

describe("Missions: a second round with higher values (12 D-16, D-17)", () => {
  type Rig = ReturnType<typeof makeRig>;

  /** Every mission done once in the order offered, and what each of them paid. */
  function playRound({ missions, awards, catchBall, finish }: Rig): number[] {
    const from = awards.length;
    for (let i = 0; i < MISSIONS.length; i++) {
      catchBall();
      finish();
      expect(missions.getLastAward()).toBe(awards.at(-1));
    }
    return awards.slice(from);
  }

  it("the raised values are 100,000 and 50,000", () => {
    expect([MISSION_RAISED_POINTS, MISSION_RAISED_STEP_POINTS]).toEqual([100_000, 50_000]);
  });

  it("counts how many different missions are done, 4 at most until it starts afresh", () => {
    const rig = makeGame();
    const { missions, startMission, finish } = rig;
    expect(missions.getDoneCount()).toBe(0);
    [2, 0, 3, 1].forEach((mission, i) => {
      startMission(mission);
      expect(missions.getDoneCount()).toBe(i);
      finish();
      expect(missions.getDoneCount()).toBe(i + 1);
    });
    playRound(rig);
    expect(missions.getDoneCount()).toBe(4);
  });

  it("starts afresh: none is done, the first order, and nothing that a player sees changes", () => {
    const { missions, awards, queue, startMission, finish, run } = makeGame();
    startMission(2);
    finish();
    startMission(1);
    finish();
    run(9);
    const read = () => ({
      rank: missions.getRank(),
      last: [missions.getLastCompleted(), missions.getLastAward(), missions.wasPromoted()],
      ages: [missions.getStartAge(), missions.getTimeOutAge(), missions.getCompletionAge()],
      counts: [missions.getStartCount(), missions.getCompletionCount(), missions.getFailCount()],
      awards: [...awards],
    });
    const before = read();
    expect(before).toMatchObject({ rank: 3, last: [1, 75_000, true], ages: [9, -1, 9] });

    expect(missions.startAfresh()).toBe(true);
    expect(missions.getDoneCount()).toBe(0);
    expect(read()).toEqual(before);
    expect(queue()).toEqual(ALL);
  });

  it("pays 100,000 to 250,000 for four different ones, and a second time not more", () => {
    const rig = makeGame();
    const { missions } = rig;
    expect(playRound(rig)).toEqual([50_000, 75_000, 100_000, 125_000]);
    expect(missions.startAfresh()).toBe(true);
    expect(playRound(rig)).toEqual([100_000, 150_000, 200_000, 250_000]);
    // Four promotions of the first round reached the top rank, and nothing goes above it.
    expect([missions.getRank(), missions.getPromotionCount()]).toEqual([5, 4]);
    expect(missions.wasPromoted()).toBe(false);

    for (let again = 0; again < 2; again++) {
      expect(missions.startAfresh()).toBe(false);
      expect(missions.getDoneCount()).toBe(0);
      expect(playRound(rig)).toEqual([100_000, 150_000, 200_000, 250_000]);
    }
  });

  it("below the top rank each of them promotes as before", () => {
    const { missions, catchBall, finish } = makeGame();
    missions.startAfresh();
    for (let rank = 2; rank <= 5; rank++) {
      catchBall();
      finish();
      expect([missions.getRank(), missions.wasPromoted()]).toEqual([rank, true]);
    }
  });

  // No game can reach this: a repeat needs all four done, and then First Light is lit again and
  // takes the catch that would start a fifth mission (12 D-02, D-05). So only the module is asked.
  it("a repeat pays 100,000", () => {
    const rig = makeGame();
    rig.missions.startAfresh();
    playRound(rig);
    expect(playRound(rig)).toEqual([100_000, 100_000, 100_000, 100_000]);
  });

  it("a mission that still runs fails first, so the first one offered starts without its hits", () => {
    const { missions, hit, catchBall, startMission } = makeGame();
    startMission(3);
    hit("orbit", 2);
    const fails = missions.getFailCount();
    missions.startAfresh();
    expect([missions.getMission(), missions.getFailCount()]).toEqual([NO_MISSION, fails + 1]);
    catchBall();
    expect([missions.getMission(), missions.getProgress()]).toEqual([0, 0]);
  });

  it("a new game has the first values again, whatever was raised before", () => {
    const rig = makeGame();
    const { missions, catchBall } = rig;
    playRound(rig);
    missions.startAfresh();
    playRound(rig);
    missions.startAfresh();
    catchBall();
    missions.endForFirstLight();

    missions.onGameStart();
    expect(missions.getDoneCount()).toBe(0);
    expect(playRound(rig)).toEqual([50_000, 75_000, 100_000, 125_000]);
    // And its own First Light raises them again.
    expect(missions.startAfresh()).toBe(true);
    expect(playRound(rig)).toEqual([100_000, 150_000, 200_000, 250_000]);
  });
});

describe("Missions: a second game (10 D-14)", () => {
  type Rig = ReturnType<typeof makeRig>;

  /** Everything a reader can ask, with the page's counters taken from the start of the game. */
  function reader({ missions, awards }: Rig) {
    const counts = () => [
      missions.getStartCount(),
      missions.getCompletionCount(),
      missions.getFailCount(),
      missions.getTimeOutCount(),
      missions.getPromotionCount(),
      awards.length,
    ];
    const from = counts();
    return () => ({
      counts: counts().map((n, i) => n - (from[i] ?? 0)),
      mission: missions.getMission(),
      progress: missions.getProgress(),
      clock: [missions.getStepsLeft(), missions.isInGrace()],
      rank: missions.getRank(),
      doneCount: missions.getDoneCount(),
      lastCompleted: missions.getLastCompleted(),
      lastAward: missions.getLastAward(),
      promoted: missions.wasPromoted(),
      ages: [missions.getStartAge(), missions.getTimeOutAge(), missions.getCompletionAge()],
    });
  }

  /** One game with a jackpot, every mission done in the order offered, and what was seen in it. */
  function play(rig: Rig): unknown[] {
    const { missions, ranks, catchBall, finish } = rig;
    const read = reader(rig);
    const seen: unknown[] = [];
    const note = (): void => {
      missions.tick(true);
      seen.push(read());
    };
    missions.onGameStart();
    note();
    expect(ranks.onJackpot()).toBe(true);
    note();
    for (let i = 0; i < 5; i++) {
      catchBall();
      note();
      finish();
      note();
    }
    return seen;
  }

  it("starts like the first one, whatever the game before it left behind", () => {
    const first = play(makeRig());
    expect(first).toHaveLength(12);

    const rig = makeGame();
    const { missions, ranks, hit, startMission, finish, queue, run } = rig;
    ranks.onJackpot();
    startMission(2);
    finish();
    startMission(1);
    finish();
    startMission(0);
    hit("bumper", 7);
    run(CLOCK);
    missions.onBallLost();
    missions.onGameOver();
    // Left behind: a queue out of order, two missions done, rank 4 and a jackpot.
    expect([queue(), missions.getRank()]).toEqual([[3, 0], 4]);

    const starts = missions.getStartCount();
    expect(play(rig)).toEqual(first);
    // The counters of the page went on.
    expect(missions.getStartCount()).toBe(starts + 5);
  });
});
