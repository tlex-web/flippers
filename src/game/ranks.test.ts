import { describe, expect, it } from "vitest";

import { BestRank, MAX_RANK, Ranks } from "./ranks";

/**
 * The ladder of ranks (plan 10-02, RANK-01, RANK-02) and the best rank ever reached
 * (RANK-03). Which completions promote is in missions.test.ts.
 */

/** The ladder in a started game. */
function started(): Ranks {
  const ranks = new Ranks(new BestRank());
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
    const ranks = new Ranks(new BestRank());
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
