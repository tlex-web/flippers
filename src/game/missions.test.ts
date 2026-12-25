import { describe, expect, it } from "vitest";

import { MISSIONS, Missions, NO_MISSION, saucerUse } from "./missions";
import { BestRank, Ranks } from "./ranks";
import type { SwitchKind } from "./reactive-elements";

/**
 * The rules of the four missions by themselves (plan 10-02, MISS-01, MISS-02, MISS-05): what
 * counts, the queue, the points, and what ends a mission for good. That a hit on the table
 * reaches them is in game-e2e.test.ts.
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
  return { missions, ranks, awards, hit, catchBall, startMission, finish, queue };
}

/** The same, in a started game. */
function makeGame() {
  const rig = makeRig();
  rig.missions.onGameStart();
  return rig;
}

describe("saucerUse: what a catch does (10 D-01)", () => {
  it("the lit lock comes first, also when a mission is ready", () => {
    expect(saucerUse(true, true)).toBe("lock");
    expect(saucerUse(true, false)).toBe("lock");
  });

  it("then the mission", () => {
    expect(saucerUse(false, true)).toBe("mission");
  });

  it("and with neither it is a plain catch", () => {
    expect(saucerUse(false, false)).toBe("plain");
  });
});

describe("Missions: what counts (10 D-07, D-08)", () => {
  it("counts 10 bumpers, 20 spins, 2 targets and 3 orbits, in this order", () => {
    expect(MISSIONS.map((m) => [m.counts, m.goal])).toEqual([
      ["bumper", 10],
      ["spinner", 20],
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

describe("Missions: counters and ages for the readers", () => {
  it("before anything happened there is no last completion and no age", () => {
    const { missions } = makeRig();
    expect(missions.getMission()).toBe(NO_MISSION);
    expect(missions.getRank()).toBe(0);
    expect(missions.getLastCompleted()).toBe(NO_MISSION);
    expect(missions.getLastAward()).toBe(0);
    expect(missions.wasPromoted()).toBe(false);
    missions.tick();
    expect([missions.getStartAge(), missions.getCompletionAge()]).toEqual([-1, -1]);
  });

  it("an age is 0 at the end of its own step and goes on, also when the mission is over", () => {
    const { missions, catchBall, finish } = makeGame();
    const ages = () => [missions.getStartAge(), missions.getCompletionAge()];
    missions.tick();
    catchBall();
    expect(ages()).toEqual([0, -1]);
    missions.tick();
    missions.tick();
    expect(ages()).toEqual([2, -1]);
    finish();
    expect(ages()).toEqual([2, 0]);
    missions.tick();
    expect(ages()).toEqual([3, 1]);
    catchBall();
    expect(ages()).toEqual([0, 1]);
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
      missions.getPromotionCount(),
      awards.length,
    ];
    const from = counts();
    return () => ({
      counts: counts().map((n, i) => n - (from[i] ?? 0)),
      mission: missions.getMission(),
      progress: missions.getProgress(),
      rank: missions.getRank(),
      lastCompleted: missions.getLastCompleted(),
      lastAward: missions.getLastAward(),
      promoted: missions.wasPromoted(),
      ages: [missions.getStartAge(), missions.getCompletionAge()],
    });
  }

  /** One game with a jackpot, every mission done in the order offered, and what was seen in it. */
  function play(rig: Rig): unknown[] {
    const { missions, ranks, catchBall, finish } = rig;
    const read = reader(rig);
    const seen: unknown[] = [];
    const note = (): void => {
      missions.tick();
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
    const { missions, ranks, hit, startMission, finish, queue } = rig;
    ranks.onJackpot();
    startMission(2);
    finish();
    startMission(1);
    finish();
    startMission(0);
    hit("bumper", 7);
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
