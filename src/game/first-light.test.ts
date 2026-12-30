import { describe, expect, it } from "vitest";

import { promoteToTop } from "../harness/top-rank";
import { FirstLight } from "./first-light";
import { MISSIONS, Missions } from "./missions";
import { BestRank, Ranks } from "./ranks";
import { FIRST_LIGHT_GRACE_STEPS, FIRST_LIGHT_JACKPOT_POINTS, FIRST_LIGHT_STEPS } from "./tuning";

/**
 * First Light by itself (plan 12-05, 12 D-01, D-05, D-06, D-08, D-10, D-14, D-19): when it is lit,
 * its clock, its numbers and its ages. Rank and missions are the real ones where they decide, and a
 * number where only the answer counts. That a catch starts it on the table is plan 12-06.
 */

/** The clock and the whole time, written out: a changed value has to show here. */
const CLOCK = 5400;
const WHOLE = 5640;

/** First Light over a rank and a number of done missions that the test sets. */
function makeRig(enabled = true) {
  const rules = { rank: 1, done: 0 };
  const light = new FirstLight(
    { getRank: () => rules.rank },
    { getDoneCount: () => rules.done },
    enabled,
  );
  /** `steps` steps with a ball in play. Returns on which of them it said that the time is out. */
  const run = (steps: number): number[] => {
    const out: number[] = [];
    for (let step = 1; step <= steps; step++) if (light.tick(true)) out.push(step);
    return out;
  };
  return { light, rules, run };
}

/** The same at the top rank, in a First Light that has just started. */
function makeStarted() {
  const rig = makeRig();
  rig.rules.rank = 5;
  rig.light.onGameStart();
  rig.light.onCatch();
  rig.light.start();
  return rig;
}

/** First Light over the real ranks and missions, in a started game. */
function makeGame(enabled = true) {
  const ranks = new Ranks(new BestRank(null));
  const missions = new Missions({ award: () => {} }, ranks);
  const light = new FirstLight(ranks, missions, enabled);
  const startGame = (): void => {
    light.onGameStart();
    missions.onGameStart();
  };
  /** Do the next mission of the queue. */
  const doMission = (): void => {
    missions.onSwitch("saucer");
    const mission = MISSIONS[missions.getMission()];
    if (!mission) throw new Error("no mission started");
    for (let i = 0; i < mission.goal; i++) missions.onSwitch(mission.counts);
  };
  startGame();
  return { light, ranks, missions, startGame, doMission };
}

describe("FirstLight: when it is lit (12 D-01, D-05, D-19)", () => {
  it("is lit on the very call that brings the top rank, without being told", () => {
    const { light, ranks, doMission } = makeGame();
    for (const rank of [2, 3, 4]) {
      doMission();
      expect([ranks.getRank(), light.isLit()]).toEqual([rank, false]);
    }
    doMission();
    expect([ranks.getRank(), light.isLit()]).toEqual([5, true]);
  });

  it("the first one asks the rank alone: a jackpot can bring it with a mission still to do", () => {
    const { light, ranks, missions, doMission } = makeGame();
    ranks.onJackpot();
    for (let i = 0; i < 3; i++) doMission();
    expect([ranks.getRank(), missions.getDoneCount(), light.isLit()]).toEqual([5, 3, true]);
  });

  it("all four missions without the top rank do not light the first one", () => {
    const { light, rules } = makeRig();
    Object.assign(rules, { rank: 4, done: 4 });
    expect(light.isLit()).toBe(false);
  });

  it("with the switch off never", () => {
    const { light, ranks, missions, doMission } = makeGame(false);
    expect(light.isLit()).toBe(false);
    for (let i = 0; i < 4; i++) doMission();
    expect([ranks.getRank(), missions.getDoneCount(), light.isLit()]).toEqual([5, 4, false]);
  });

  it("stays lit through any time, a lost ball and a tilt, and a new game puts it out", () => {
    const { light, ranks, missions, startGame } = makeGame();
    promoteToTop(ranks);
    for (let i = 0; i < 20_000; i++) light.tick(i % 3 === 0);
    expect(light.isLit()).toBe(true);
    missions.onBallLost();
    light.endAges();
    expect(light.isLit()).toBe(true);
    missions.onTilt();
    light.lose();
    expect(light.isLit()).toBe(true);
    startGame();
    expect([ranks.getRank(), light.isLit()]).toEqual([1, false]);
  });

  it("is not lit from the catch to the end, also with all four missions done", () => {
    const { light, rules, run } = makeRig();
    Object.assign(rules, { rank: 5, done: 4 });
    expect(light.isLit()).toBe(true);
    light.onCatch();
    expect(light.isLit()).toBe(false);
    light.start();
    expect(light.isLit()).toBe(false);
    run(WHOLE);
    expect(light.isLit()).toBe(false);
  });

  it.each(["end", "lose"] as const)(
    "after %s it is lit again with four missions done, whatever the rank says",
    (how) => {
      const { light, rules } = makeStarted();
      if (how === "end") light.end(true);
      else light.lose();
      for (const rank of [5, 4, 1]) {
        for (const done of [0, 1, 2, 3, 4]) {
          Object.assign(rules, { rank, done });
          expect(light.isLit(), `rank ${rank}, ${done} done`).toBe(done === 4);
        }
      }
    },
  );

  it("with the real missions: afresh at the end, and lit again by the fourth one", () => {
    const { light, ranks, missions, doMission } = makeGame();
    promoteToTop(ranks);
    light.onCatch();
    light.start();
    light.end(missions.startAfresh());
    expect([light.isLit(), light.didRaise()]).toEqual([false, true]);
    // A jackpot of Double Dawn does not count for it.
    ranks.onJackpot();
    for (const lit of [false, false, false, true]) {
      doMission();
      expect(light.isLit()).toBe(lit);
    }
    light.onCatch();
    light.start();
    light.end(missions.startAfresh());
    expect([light.isLit(), light.didRaise()]).toEqual([false, false]);
  });
});

describe("FirstLight: the clock (12 D-06, D-08)", () => {
  it("has 45 s and 2 s of grace, and pays 75,000", () => {
    expect([FIRST_LIGHT_STEPS, FIRST_LIGHT_GRACE_STEPS]).toEqual([5400, 240]);
    expect(FIRST_LIGHT_JACKPOT_POINTS).toBe(75_000);
  });

  it("before a catch there is none", () => {
    const { light, run } = makeRig();
    expect([light.isOn(), light.isRunning(), light.isInGrace()]).toEqual([false, false, false]);
    expect([light.getStepsLeft(), light.getSecondsLeft()]).toEqual([0, 0]);
    expect(run(2 * WHOLE)).toEqual([]);
    expect([light.getStartAge(), light.getEndAge()]).toEqual([-1, -1]);
  });

  it("the catch shows the full time, and it stands until the start, also with a ball in play", () => {
    const { light, rules, run } = makeRig();
    rules.rank = 5;
    light.onCatch();
    const waiting = () => [
      [light.isOn(), light.isLit(), light.isRunning(), light.isInGrace(), light.isClockRunning()],
      [light.getStepsLeft(), light.getSecondsLeft()],
      [light.getCatchCount(), light.getStartCount(), light.getStartAge()],
    ];
    const full = [
      [true, false, false, false, false],
      [5400, 45],
      [1, 0, -1],
    ];
    expect(waiting()).toEqual(full);
    expect(run(2 * WHOLE)).toEqual([]);
    expect(waiting()).toEqual(full);
  });

  it("starts with 5,400 steps, and k steps with a ball in play leave 5,400 - k", () => {
    const { light, run } = makeStarted();
    expect([light.isRunning(), light.isClockRunning(), light.isOn()]).toEqual([true, true, true]);
    expect([light.getStartAge(), light.getStartCount()]).toEqual([0, 1]);
    // One comparison at the end: 5,400 of them would take a second.
    const wrong: number[] = [];
    for (let k = 0; k < CLOCK; k++) {
      const right =
        light.getStepsLeft() === 5400 - k &&
        light.getSecondsLeft() === Math.ceil((5400 - k) / 120) &&
        light.getStartAge() === k &&
        !light.isInGrace();
      if (!right) wrong.push(k);
      run(1);
    }
    expect(wrong).toEqual([]);
    expect([light.getStepsLeft(), light.getSecondsLeft(), light.isInGrace()]).toEqual([0, 0, true]);
  });

  it("the time is out on step 5,640 and on none before, and shows 0 from step 5,400 on", () => {
    const { light, run } = makeStarted();
    expect(run(CLOCK - 1)).toEqual([]);
    expect([light.getStepsLeft(), light.getSecondsLeft(), light.isInGrace()]).toEqual([
      1,
      1,
      false,
    ]);
    for (let step = CLOCK; step < WHOLE; step++) {
      expect(light.tick(true), `step ${step}`).toBe(false);
      expect([light.getStepsLeft(), light.isInGrace()], `step ${step}`).toEqual([0, true]);
      expect(light.isRunning()).toBe(true);
    }
    expect(light.tick(true), "step 5,640").toBe(true);
    // It says so until somebody ends it, so that it cannot go on without an end.
    expect(run(3)).toEqual([1, 2, 3]);
    light.end(true);
    expect(run(3)).toEqual([]);
  });

  it.each([
    ["the clock", 100, 5300],
    ["the last step of the clock", 5399, 1],
    ["the grace", 5500, 0],
    ["the last step of the grace", 5639, 0],
  ])("stands without a ball in play, in %s", (_, steps, left) => {
    const { light, run } = makeStarted();
    run(steps);
    const grace = light.isInGrace();
    expect(light.getStepsLeft()).toBe(left);
    let ran = 0;
    for (let i = 0; i < 2 * WHOLE; i++) if (light.tick(false) || light.isClockRunning()) ran++;
    expect(ran).toBe(0);
    expect([light.getStepsLeft(), light.isInGrace(), light.isRunning()]).toEqual([
      left,
      grace,
      true,
    ]);
    // The age is no clock: it went on, and the time is out after the same counted steps.
    expect(light.getStartAge()).toBe(steps + 2 * WHOLE);
    expect(run(WHOLE - steps)).toEqual([WHOLE - steps]);
    expect(light.isClockRunning()).toBe(true);
  });
});

describe("FirstLight: jackpots, the end and what is left (12 D-10, D-14, D-18, D-19)", () => {
  it("each jackpot pays 75,000, the tenth too, and number and total count them", () => {
    const { light } = makeStarted();
    expect([light.getJackpots(), light.getTotal()]).toEqual([0, 0]);
    for (let n = 1; n <= 10; n++) {
      expect(light.pay()).toBe(75_000);
      expect([light.getJackpots(), light.getTotal(), light.getJackpotCount()]).toEqual([
        n,
        n * 75_000,
        n,
      ]);
    }
  });

  it.each([true, false])("the end leaves number and total, and says raised: %s", (raised) => {
    const { light, run } = makeStarted();
    light.pay();
    light.pay();
    run(WHOLE);
    light.end(raised);
    expect([light.isOn(), light.isRunning(), light.isInGrace()]).toEqual([false, false, false]);
    expect([light.isClockRunning(), light.getStepsLeft()]).toEqual([false, 0]);
    expect([light.getStartAge(), light.getEndAge(), light.getEndCount()]).toEqual([-1, 0, 1]);
    expect(light.didRaise()).toBe(raised);
    expect(run(30)).toEqual([]);
    expect([light.getStartAge(), light.getEndAge()]).toEqual([-1, 30]);
    expect([light.getJackpots(), light.getTotal(), light.didRaise()]).toEqual([2, 150_000, raised]);
  });

  it("without a jackpot it ends like every other, with a total of 0", () => {
    const { light, run } = makeStarted();
    run(WHOLE);
    light.end(true);
    expect([light.getEndCount(), light.getJackpots(), light.getTotal()]).toEqual([1, 0, 0]);
  });

  it.each(["held", "running", "in its grace"])("one that is lost while %s is no end", (when) => {
    const { light, rules, run } = makeRig();
    rules.rank = 5;
    light.onCatch();
    if (when !== "held") light.start();
    run(when === "in its grace" ? CLOCK + 10 : 100);
    light.lose();
    expect([light.isOn(), light.isRunning(), light.isInGrace()]).toEqual([false, false, false]);
    expect([light.isClockRunning(), light.getStepsLeft()]).toEqual([false, 0]);
    expect([light.getStartAge(), light.getEndAge()]).toEqual([-1, -1]);
    expect([light.getEndCount(), light.didRaise(), light.isLit()]).toEqual([0, false, false]);
    expect(run(2 * WHOLE)).toEqual([]);
    expect([light.getStartAge(), light.getEndAge()]).toEqual([-1, -1]);
  });

  it.each(["end", "lose"] as const)("a second one after %s starts like the first", (how) => {
    const { light, rules, run } = makeStarted();
    light.pay();
    run(WHOLE);
    if (how === "end") light.end(true);
    else light.lose();
    run(50);
    rules.done = 4;
    light.onCatch();
    expect([light.getStepsLeft(), light.getSecondsLeft()]).toEqual([5400, 45]);
    expect([light.getJackpots(), light.getTotal()]).toEqual([0, 0]);
    // The text of the end belongs to the total that is gone.
    expect([light.getEndAge(), light.didRaise()]).toEqual([-1, false]);
    light.start();
    expect(light.getStartAge()).toBe(0);
    expect(run(WHOLE)).toEqual([WHOLE]);
    light.pay();
    // The counts of the page go on.
    expect([light.getCatchCount(), light.getStartCount(), light.getJackpotCount()]).toEqual([
      2, 2, 2,
    ]);
  });

  it("endAges() ends both ages and nothing else", () => {
    const { light, run } = makeStarted();
    run(10);
    light.endAges();
    run(1);
    expect([light.getStartAge(), light.isRunning(), light.getStepsLeft()]).toEqual([
      -1,
      true,
      5389,
    ]);
    light.pay();
    light.end(true);
    light.endAges();
    run(1);
    expect([light.getEndAge(), light.getTotal(), light.didRaise()]).toEqual([-1, 75_000, true]);
  });

  /** Everything a reader can ask that does not count over the page. */
  const read = (light: FirstLight): unknown[] => [
    [light.isLit(), light.isOn(), light.isRunning(), light.isInGrace(), light.isClockRunning()],
    [light.getStepsLeft(), light.getSecondsLeft(), light.getJackpots(), light.getTotal()],
    [light.getStartAge(), light.getEndAge(), light.didRaise()],
  ];

  it.each(["lit", "held", "running", "in its grace", "over", "lost", "lit again"])(
    "a new game is clean when the one before was %s",
    (state) => {
      const clean = read(makeGame().light);
      const { light, ranks, missions, startGame, doMission } = makeGame();
      promoteToTop(ranks);
      if (state !== "lit") light.onCatch();
      if (!["lit", "held"].includes(state)) {
        light.start();
        light.pay();
        const steps = state === "in its grace" ? CLOCK + 10 : 100;
        for (let i = 0; i < steps; i++) light.tick(true);
      }
      if (state === "over" || state === "lit again") light.end(missions.startAfresh());
      if (state === "lost") light.lose();
      if (state === "lit again") for (let i = 0; i < 4; i++) doMission();
      expect(read(light)).not.toEqual(clean);

      startGame();
      expect(read(light)).toEqual(clean);
      // Four missions do not light it: in a new game the rank decides again.
      expect(ranks.getRank()).toBe(1);
      promoteToTop(ranks);
      expect(light.isLit()).toBe(true);
    },
  );
});

describe("promoteToTop (12-05)", () => {
  it("brings a started game to the top rank, and refuses before the first start", () => {
    const ranks = new Ranks(new BestRank(null));
    expect(() => promoteToTop(ranks)).toThrow("no game has started");
    ranks.reset();
    promoteToTop(ranks);
    expect([ranks.getRank(), ranks.getPromotionCount()]).toEqual([5, 4]);
  });
});
