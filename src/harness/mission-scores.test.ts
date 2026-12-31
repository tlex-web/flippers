import { describe, expect, it } from "vitest";

import {
  GATE_GAMES,
  GATE_REFERENCE,
  JUDGED,
  judgeGames,
  limitsOf,
  REFERENCE,
  summarizeGames,
  type MissionGame,
  type Player,
} from "./mission-scores";

function game(seed: number, over: Partial<MissionGame> = {}): MissionGame {
  return {
    seed,
    score: 100,
    seconds: 60,
    rank: 1,
    steps: 100 * seed,
    started: 2,
    completed: 1,
    failed: 1,
    catches: 3,
    aimed: 2,
    flips: 5,
    locks: 1,
    multiballs: 1,
    jackpots: 2,
    savedInMultiball: 1,
    firstLights: 0,
    firstLightEnds: 0,
    firstLightJackpots: 0,
    firstLightPoints: 0,
    firstLightInPlay: 0,
    firstLightSaved: 0,
    ...over,
  };
}

/**
 * The ratios of D-37, on the recorded means.
 *
 * This notices a reference that was measured again and no longer keeps the ratios, or was
 * changed by hand. It CANNOT notice a change of the game: it plays nothing. That the game still
 * gives these means is what the gate checks, 100 games for each player in every soak run.
 *
 * The means are those of whole games. "At their limits" is about the limits of the gate, and it
 * judges the games without First Light (`GATE_REFERENCE`, user decision of 2026-12-31).
 *
 * The gate in turn misses small shifts. Its limits lie 18% from the mean of the aiming player
 * and 16% from the one of the bumpers, so at worst a run passes in which aiming pays 0.86 times
 * what the bumpers pay, First Light left out. The user has accepted a gate of this form, when that
 * was 0.96 (10-MEASUREMENTS.md and 12-MEASUREMENTS.md).
 */
describe("the reference of the scripted players keeps D-37", () => {
  const { score, perMinute } = REFERENCE;
  const gate = GATE_REFERENCE;

  it("aiming pays at least 1.15 times what the bumpers pay, per game", () => {
    expect(score.aiming.mean / score.bumpers.mean).toBeGreaterThanOrEqual(1.15);
  });

  it("aiming pays at least 4 times what idling pays, also at their limits", () => {
    expect(score.aiming.mean / score.idle.mean).toBeGreaterThanOrEqual(4);
    expect(
      limitsOf(gate.score.aiming).floor / limitsOf(gate.score.idle).ceiling,
    ).toBeGreaterThanOrEqual(4);
  });

  it("the saucer pays at most 1.15 times what aiming pays per minute, also at their limits", () => {
    expect(perMinute.saucer.mean / perMinute.aiming.mean).toBeLessThanOrEqual(1.15);
    const [saucer, aiming] = [limitsOf(gate.perMinute.saucer), limitsOf(gate.perMinute.aiming)];
    expect(saucer.ceiling / aiming.floor).toBeLessThanOrEqual(1.15);
  });
});

describe("the judge of the scripted players", () => {
  it("sums up games by hand-checked numbers", () => {
    const r = summarizeGames([
      game(1, { score: 100, seconds: 30, rank: 1, locks: 0, multiballs: 0, jackpots: 0 }),
      game(2, { score: 300, seconds: 90, rank: 2, locks: 3, multiballs: 2, jackpots: 5 }),
    ]);
    expect(r.score.mean).toBe(200);
    // Both are 100 from the mean: sqrt(2 * 100^2) / 2.
    expect(r.score.error).toBeCloseTo(70.71, 2);
    // 400 points in 120 s. The two games score 100 / 30 and 300 / 90 a second, the same.
    expect(r.perMinute.mean).toBeCloseTo(200, 9);
    expect(r.perMinute.error).toBeCloseTo(0, 9);
    expect(r.ranks).toEqual([1, 1, 0, 0, 0]);
    expect([r.games, r.started, r.completed, r.failed, r.longestSteps]).toEqual([2, 4, 2, 2, 200]);
    expect([r.locks, r.gamesWithLock, r.multiballs, r.jackpots]).toEqual([3, 1, 2, 5]);
    expect(r.savedInMultiball).toBe(2);
  });

  it("sums up First Lights, and what one of them brings, by hand-checked numbers", () => {
    const numbers = (
      firstLights: number,
      firstLightEnds: number,
      firstLightJackpots: number,
      firstLightPoints: number,
      firstLightSaved: number,
    ): Partial<MissionGame> => ({
      ...{ firstLights, firstLightEnds, firstLightJackpots, firstLightPoints, firstLightSaved },
    });
    const r = summarizeGames([
      game(1, numbers(1, 1, 10, 800, 3)),
      game(2, numbers(1, 0, 14, 1200, 4)),
      game(3, numbers(2, 2, 24, 2000, 5)),
      game(4),
    ]);
    expect([r.firstLights, r.firstLightEnds, r.firstLightSaved]).toEqual([4, 3, 12]);
    expect([r.firstLightJackpots, r.firstLightPoints]).toEqual([48, 4000]);
    // 48 in 4: 12 each. The games are 2, 2, 0 and 0 away from it: sqrt(8) / 4.
    expect(r.perFirstLight.jackpots.mean).toBe(12);
    expect(r.perFirstLight.jackpots.error).toBeCloseTo(Math.sqrt(8) / 4, 9);
    // 1,000 each, 200 away twice.
    expect(r.perFirstLight.points.mean).toBe(1000);
    expect(r.perFirstLight.points.error).toBeCloseTo(Math.sqrt(80_000) / 4, 9);
    // Those of Double Dawn are apart, as they were.
    expect([r.jackpots, r.savedInMultiball]).toEqual([8, 4]);
    // Without one there is no mean.
    expect(summarizeGames([game(1)]).perFirstLight.jackpots).toEqual({ mean: NaN, error: NaN });
  });

  it("takes First Light out of points and time, by hand-checked numbers", () => {
    const r = summarizeGames([
      // 100 points in 30 s without it.
      game(1, { score: 900, seconds: 77, firstLightPoints: 800, firstLightInPlay: 47 }),
      game(2, { score: 300, seconds: 90 }),
    ]);
    expect(r.score.mean).toBe(600);
    expect(r.withoutFirstLight.score.mean).toBe(200);
    // Both are 100 from the mean: sqrt(2 * 100^2) / 2.
    expect(r.withoutFirstLight.score.error).toBeCloseTo(70.71, 2);
    // 400 points in 120 s, and both games score the same a second.
    expect(r.withoutFirstLight.perMinute.mean).toBeCloseTo(200, 9);
    expect(r.withoutFirstLight.perMinute.error).toBeCloseTo(0, 9);
    // Without a First Light the two pairs are the same.
    const plain = summarizeGames([game(1), game(2, { score: 300, seconds: 80 })]);
    expect(plain.withoutFirstLight).toEqual({ score: plain.score, perMinute: plain.perMinute });
  });

  it("puts the limits two errors of the difference away", () => {
    // One game scatters by 200, so 100 games have an error of 20 and 400 one of 10.
    const { floor, ceiling } = limitsOf({ mean: 1000, error: 10, games: 400 });
    const error = Math.sqrt(20 ** 2 + 10 ** 2);
    expect(floor).toBeCloseTo(1000 - 2 * error, 9);
    expect(ceiling).toBeCloseTo(1000 + 2 * error, 9);
  });

  /** 100 games of `player` that all score as its references say, moved by `factor`. */
  function games(player: Player, factor = 1, over: Partial<MissionGame> = {}): MissionGame[] {
    const mean = (of: "score" | "perMinute"): number | undefined =>
      JUDGED[player].find((j) => j.of === of)?.reference.mean;
    const score = mean("score") ?? 500_000;
    const seconds = (60 * score) / (mean("perMinute") ?? score);
    const missions = { completed: player === "idle" ? 0 : 1 };
    return Array.from({ length: GATE_GAMES }, (_, i) =>
      game(i + 1, { score: factor * score, seconds, ...missions, ...over }),
    );
  }
  const PLAYERS: readonly Player[] = ["idle", "bumpers", "aiming", "saucer"];

  it.each(PLAYERS)("%s passes on its reference and fails far from it on both sides", (player) => {
    const { line, problems } = judgeGames(player, games(player));
    expect(problems).toEqual([]);
    expect(line).toMatch(new RegExp(`^\\[activity\\] mission-players/${player} games=100 `));

    const judged = JUDGED[player];
    for (const [factor, broken] of [
      [0.8, "floor"],
      [1.2, "ceiling"],
    ] as const) {
      const found = judgeGames(player, games(player, factor)).problems;
      expect(found).toHaveLength(judged.length);
      judged.forEach(({ of, side }, i) => {
        expect(found[i]).toContain(`${player}: ${of}`);
        expect(found[i]).toContain(`its ${broken} of`);
        expect(found[i]).toContain(side === broken ? "D-37" : "measure it again");
      });
    }
  });

  /**
   * The same 100 games with a First Light in the first ten, which pays `pays` points each. The rest
   * of each game is moved by `factor`.
   */
  function withFirstLights(player: Player, pays: number, factor = 1): MissionGame[] {
    return games(player, factor).map((g) =>
      g.seed > 10
        ? g
        : {
            ...g,
            ...{ score: g.score + pays, seconds: g.seconds + 47, firstLights: 1 },
            ...{ firstLightPoints: pays, firstLightInPlay: 47 },
          },
    );
  }

  it.each(PLAYERS)("%s: a shift of 20%% is found beside First Lights, and named", (player) => {
    expect(judgeGames(player, withFirstLights(player, 1_170_000)).problems).toEqual([]);
    for (const factor of [0.8, 1.2]) {
      const { problems } = judgeGames(player, withFirstLights(player, 1_170_000, factor));
      expect(problems).toHaveLength(JUDGED[player].length);
      for (const problem of problems) expect(problem).toContain(" without First Light ");
    }
  });

  it.each(PLAYERS)("%s: what First Light pays is printed and not judged", (player) => {
    for (const pays of [0, 5_000_000]) {
      const played = withFirstLights(player, pays);
      const { line, problems } = judgeGames(player, played);
      expect(problems).toEqual([]);
      const whole = Math.round(summarizeGames(played).score.mean);
      expect(line).toContain(` wholeScore=${whole}+-`);
      if (pays === 0) continue;
      expect(line).not.toContain(`scoreWithoutFirstLight=${whole}+-`);
      // On the whole points it would have been far beyond its ceiling.
      const judged = JUDGED[player].find((j) => j.of === "score");
      if (judged) expect(whole).toBeGreaterThan(limitsOf(judged.reference).ceiling);
    }
  });

  it("does not judge a player of whom a part is missing or was played twice", () => {
    const all = games("aiming");
    const [short] = judgeGames("aiming", all.slice(0, 98)).problems;
    expect(short).toBe("aiming: 98 games instead of 100, missing seeds 99 100: not judged");
    const twice = [...all.slice(0, 99), game(1, { score: all[0]!.score })];
    expect(judgeGames("aiming", twice).problems[0]).toContain("missing seeds 100");
    expect(judgeGames("aiming", [...all, game(1)]).problems[0]).toContain("101 games instead");
  });

  it("allows an idle player one completed mission in 100 games", () => {
    const one = games("idle").map((g) => (g.seed === 7 ? { ...g, completed: 1 } : g));
    expect(judgeGames("idle", one).problems).toEqual([]);
    const two = one.map((g) => (g.seed === 8 ? { ...g, completed: 1 } : g));
    expect(judgeGames("idle", two).problems).toEqual([
      "idle: completed 2 missions, at most 1 (D-37)",
    ]);
  });

  it.each(["started", "completed", "failed"] as const)(
    "wants an aiming player with %s missions",
    (what) => {
      expect(judgeGames("aiming", games("aiming", 1, { [what]: 0 })).problems).toEqual([
        `aiming: no mission was ${what}`,
      ]);
    },
  );

  it.each([
    ["locks", "aiming: no ball was locked"],
    ["jackpots", "aiming: no jackpot was paid"],
  ] as const)("wants an aiming player with %s", (what, problem) => {
    expect(judgeGames("aiming", games("aiming", 1, { [what]: 0 })).problems).toEqual([problem]);
    // The others may play without: only the aiming player goes for them.
    expect(judgeGames("bumpers", games("bumpers", 1, { [what]: 0 })).problems).toEqual([]);
  });
});
