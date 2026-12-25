import { describe, expect, it, vi } from "vitest";

import { HISCORE_KEY, type StorageLike } from "./high-score";
import { MISSIONS, Missions } from "./missions";
import { BestRank, BESTRANK_KEY, MAX_RANK, parseBestRank, Ranks, type BestRankSink } from "./ranks";

/**
 * The ladder of ranks (plan 10-02, RANK-01, RANK-02) and the best rank ever reached
 * (RANK-03). Which completions promote is in missions.test.ts. The storages are those of
 * high-score.test.ts.
 */

/** A Map-backed `StorageLike` that records every call. */
class FakeStorage implements StorageLike {
  readonly map = new Map<string, string>();
  getCount = 0;
  readonly sets: [string, string][] = [];
  constructor(rank?: string) {
    if (rank !== undefined) this.map.set(BESTRANK_KEY, rank);
  }
  getItem(key: string): string | null {
    this.getCount++;
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.sets.push([key, value]);
    this.map.set(key, value);
  }
}

/** A storage whose getItem throws (a SecurityError on read). */
class ThrowingReadStorage implements StorageLike {
  sets = 0;
  getItem(): string | null {
    const err = new Error("The operation is insecure.");
    err.name = "SecurityError";
    throw err;
  }
  setItem(): void {
    this.sets++;
  }
}

/** A storage that reads fine but whose setItem throws a QuotaExceededError. */
class QuotaStorage implements StorageLike {
  setCalls = 0;
  getItem(): string | null {
    return null;
  }
  setItem(): void {
    this.setCalls++;
    const err = new Error("The quota has been exceeded.");
    err.name = "QuotaExceededError";
    throw err;
  }
}

/** The ladder in a started game. */
function started(): Ranks {
  const ranks = new Ranks(new BestRank(null));
  ranks.reset();
  return ranks;
}

describe("Ranks: the ladder (10 D-24)", () => {
  it("starts at 1, goes up by one and stops at 5", () => {
    const ranks = started();
    expect(MAX_RANK).toBe(5);
    expect(ranks.getRank()).toBe(1);
    for (const next of [2, 3, 4, 5]) {
      expect(ranks.promote()).toBe(true);
      expect(ranks.getRank()).toBe(next);
    }
    expect(ranks.promote()).toBe(false);
    expect([ranks.getRank(), ranks.getBest(), ranks.getPromotionCount()]).toEqual([5, 5, 4]);
  });

  it("has no rank and no promotion before the first game", () => {
    const ranks = new Ranks(new BestRank(null));
    expect(ranks.promote()).toBe(false);
    expect(ranks.onJackpot()).toBe(false);
    expect([ranks.getRank(), ranks.getBest(), ranks.getPromotionCount()]).toEqual([0, 0, 0]);
  });

  it("a new game starts at 1 again and keeps the best rank and the count", () => {
    const ranks = started();
    ranks.promote();
    ranks.promote();
    ranks.reset();
    expect([ranks.getRank(), ranks.getBest(), ranks.getPromotionCount()]).toEqual([1, 3, 2]);
  });
});

describe("Ranks: the jackpot (10 D-24)", () => {
  it("promotes once per game, also before any mission", () => {
    const ranks = started();
    expect(ranks.onJackpot()).toBe(true);
    expect(ranks.getRank()).toBe(2);
    expect(ranks.onJackpot()).toBe(false);
    expect(ranks.getRank()).toBe(2);
    ranks.reset();
    expect(ranks.onJackpot()).toBe(true);
    expect(ranks.getRank()).toBe(2);
  });

  it("changes nothing at the top", () => {
    const ranks = started();
    for (let i = 0; i < 4; i++) ranks.promote();
    expect(ranks.onJackpot()).toBe(false);
    expect([ranks.getRank(), ranks.getPromotionCount()]).toEqual([5, 4]);
  });
});

describe("parseBestRank: what is in the browser is not trusted (10 D-25, T-10-03)", () => {
  it.each([1, 2, 3, 4, 5])("reads the digit %d as it is", (rank) => {
    expect(parseBestRank(String(rank))).toBe(rank);
    expect(new BestRank(new FakeStorage(String(rank))).getBest()).toBe(rank);
  });

  it.each([
    null,
    "",
    "0",
    "6",
    "9",
    "-1",
    "+3",
    "3\n",
    " 3",
    "3 ",
    "3.0",
    "03",
    "33",
    "1e0",
    "0x3",
    "NaN",
    "Infinity",
    "Wickhand",
    "\u0663",
    "<img src=x onerror=alert(1)>",
    "12345".repeat(8),
  ])("%j counts as none", (raw) => {
    expect(parseBestRank(raw)).toBe(0);
    if (raw !== null) expect(new BestRank(new FakeStorage(raw)).getBest()).toBe(0);
  });

  it("a hostile value is replaced by the first promotion", () => {
    const storage = new FakeStorage("Wickhand");
    const ranks = new Ranks(new BestRank(storage));
    ranks.reset();
    ranks.promote();
    expect(storage.sets).toEqual([[BESTRANK_KEY, "2"]]);
  });
});

describe("BestRank: written at the promotion, and only for a better rank (10 D-25)", () => {
  /** A started game over `storage`, with `promotions` behind it. */
  function promoted(storage: StorageLike, promotions: number) {
    const ranks = new Ranks(new BestRank(storage));
    const missions = new Missions({ award: () => {} }, ranks);
    missions.onGameStart();
    for (let i = 0; i < promotions; i++) ranks.promote();
    return { missions, ranks };
  }

  it("has a key of its own, beside that of the high score", () => {
    expect(BESTRANK_KEY).toBe("flippers.bestrank.v1");
    expect(HISCORE_KEY).toBe("flippers.hiscore.v1");
  });

  it("writes rank 3 over a stored 2 in the call that promotes, and nothing for rank 2", () => {
    const storage = new FakeStorage("2");
    const { ranks } = promoted(storage, 1);
    expect(storage.sets).toEqual([]);
    ranks.promote();
    expect(storage.sets).toEqual([[BESTRANK_KEY, "3"]]);
  });

  it.each(["3", "5"])("writes nothing for rank 3 over a stored %s", (stored) => {
    const storage = new FakeStorage(stored);
    const { ranks, missions } = promoted(storage, 2);
    expect(ranks.getRank()).toBe(3);
    expect(storage.sets).toEqual([]);
    expect(missions.getBestRank()).toBe(Number(stored));
  });

  it("nothing that comes later takes it back, and the next page reads it", () => {
    const storage = new FakeStorage();
    const { missions } = promoted(storage, 2);
    missions.onTilt();
    missions.onBallLost();
    missions.onGameOver();
    missions.onGameStart();
    expect(missions.getRank()).toBe(1);
    expect(missions.getBestRank()).toBe(3);
    expect(storage.map.get(BESTRANK_KEY)).toBe("3");
    expect(new BestRank(storage).getBest()).toBe(3);
  });

  it("a second page never puts a worse rank over the one this browser has by now (R1-WR-02)", () => {
    const storage = new FakeStorage();
    // Two tabs, both opened before anything was stored.
    const first = new Ranks(new BestRank(storage));
    const second = new Ranks(new BestRank(storage));
    first.reset();
    for (let i = 0; i < 3; i++) first.promote();
    second.reset();
    second.promote();
    expect(storage.map.get(BESTRANK_KEY)).toBe("4");
    expect(second.getBest()).toBe(4);
    for (let i = 0; i < 3; i++) second.promote();
    expect(storage.map.get(BESTRANK_KEY)).toBe("5");
    // The first tab has not heard of it, and has nothing better to offer.
    expect(first.getBest()).toBe(4);
    first.promote();
    expect(storage.sets.map(([, digit]) => digit)).toEqual(["2", "3", "4", "5"]);
    expect(new BestRank(storage).getBest()).toBe(5);
  });

  it("what another page wrote is not trusted either: anything but a rank is replaced", () => {
    const storage = new FakeStorage();
    const ranks = new Ranks(new BestRank(storage));
    ranks.reset();
    storage.map.set(BESTRANK_KEY, "99");
    ranks.promote();
    expect([ranks.getBest(), storage.map.get(BESTRANK_KEY)]).toEqual([2, "2"]);
  });

  it("reads at the start and before each write, and writes single digits under its own key only", () => {
    const storage = new FakeStorage();
    const { missions, ranks } = promoted(storage, 4);
    missions.onGameStart();
    for (let i = 0; i < 4; i++) ranks.promote();
    // The second game reached no better rank, so it did not touch the storage.
    expect(storage.getCount).toBe(1 + 4);
    expect(storage.sets).toEqual(["2", "3", "4", "5"].map((digit) => [BESTRANK_KEY, digit]));
  });

  it("stores nothing for a game without a promotion", () => {
    const storage = new FakeStorage();
    const { missions } = promoted(storage, 0);
    missions.onBallLost();
    missions.onGameOver();
    expect(storage.sets).toEqual([]);
    expect(missions.getBestRank()).toBe(0);
  });

  it.each([0, -1, 1.5, MAX_RANK + 1, Number.NaN, Number.POSITIVE_INFINITY])(
    "refuses %d, which is no rank",
    (rank) => {
      const storage = new FakeStorage();
      const best = new BestRank(storage);
      expect(best.submit(rank)).toBe(false);
      expect(best.getBest()).toBe(0);
      expect(storage.sets).toEqual([]);
    },
  );
});

describe("BestRank: a storage that fails never stops the game (10 D-25, T-10-04)", () => {
  /** Two missions done in a game over `best`: the ranks climb and the best rank follows. */
  function playTo3(best: BestRankSink): Missions {
    const missions = new Missions({ award: () => {} }, new Ranks(best));
    missions.onGameStart();
    for (let done = 0; done < 2; done++) {
      missions.onSwitch("saucer");
      const mission = MISSIONS[missions.getMission()];
      if (!mission) throw new Error("no mission started");
      for (let i = 0; i < mission.goal; i++) missions.onSwitch(mission.counts);
    }
    return missions;
  }

  it.each([
    ["no storage", () => null],
    ["a read that throws", () => new ThrowingReadStorage()],
    ["a write that throws", () => new QuotaStorage()],
  ])("%s: the game goes on and the value in memory stands, without a word", (_, make) => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const missions = playTo3(new BestRank(make()));
      expect([missions.getRank(), missions.getBestRank()]).toEqual([3, 3]);
      missions.onGameStart();
      expect([missions.getRank(), missions.getBestRank()]).toEqual([1, 3]);
      expect(error).not.toHaveBeenCalled();
      expect(warn).not.toHaveBeenCalled();
    } finally {
      error.mockRestore();
      warn.mockRestore();
    }
  });

  it("tries each better rank once", () => {
    const quota = new QuotaStorage();
    playTo3(new BestRank(quota));
    expect(quota.setCalls).toBe(2);
    // A storage that cannot be read may still take a write.
    const unreadable = new ThrowingReadStorage();
    playTo3(new BestRank(unreadable));
    expect(unreadable.sets).toBe(2);
  });
});
