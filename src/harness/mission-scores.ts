/**
 * WHAT THE SCRIPTED PLAYERS SCORE, AND WHAT THEY MAY SCORE (10-09, D-37). The players
 * themselves are in mission-players.ts. This file imports nothing of the game, because the
 * main process of Vitest loads it as well (mission-judge.ts).
 *
 * D-37 is checked in two steps (user decision, 2026-12-25, 10-MEASUREMENTS.md):
 *
 * 1. `REFERENCE` holds the means of a long measurement, and mission-scores.test.ts compares
 *    them with each other: aiming pays at least 1.15 times what the bumpers pay.
 * 2. Every soak run plays `GATE_GAMES` games for each player, and `judgeGames` fails when a
 *    mean has moved away from its `GATE_REFERENCE`.
 *
 * It takes both. The first alone would not notice a change of the game, and the second alone
 * does not prove the 1.15: 100 games scatter too much for that.
 *
 * The first is about whole games. The second leaves out First Light, its points and its time (user
 * decision, 2026-12-31, 12-MEASUREMENTS.md, "What the gate judges"): few games have one, it pays 1.2
 * million, and with it the limits would be too wide to hold the saucer below 1.15.
 * first-light-probe.ts judges how many jackpots one brings the aiming player, and prints its points.
 * Nothing in the soak judges those points, how often a whole game comes to one, or what it brings
 * the other players.
 */

export type Player = "idle" | "bumpers" | "aiming" | "saucer";

export interface MissionGame {
  readonly seed: number;
  readonly score: number;
  /**
   * Seconds with a ball in play, without the time in the saucer and on the plunger. Two balls in
   * play at once count once.
   */
  readonly seconds: number;
  /** Fixed steps of the whole game. */
  readonly steps: number;
  /** The rank at its end, 1 to 5. */
  readonly rank: number;
  readonly started: number;
  readonly completed: number;
  readonly failed: number;
  readonly catches: number;
  /** Balls from the saucer that came to lie on the left bat, and were then shot with aim. */
  readonly aimed: number;
  readonly flips: number;
  /** Balls locked in the saucer (11 D-08). This and the next three are 0 without the lock rules. */
  readonly locks: number;
  /** Starts of Double Dawn. The one that follows a First Light has none. */
  readonly multiballs: number;
  /** Jackpots of Double Dawn, also of the one after a First Light. Those of First Light are apart. */
  readonly jackpots: number;
  /** Balls that came back while one was locked or Double Dawn ran. */
  readonly savedInMultiball: number;
  /** Starts of First Light. This and the next five are 0 without the rules of the finale. */
  readonly firstLights: number;
  /** First Lights that ended on time. No scripted player nudges, so none is lost to a tilt. */
  readonly firstLightEnds: number;
  readonly firstLightJackpots: number;
  /** Everything that was scored from the start of a First Light to its end, its jackpots too. */
  readonly firstLightPoints: number;
  /** The part of `seconds` that lies in the same steps as `firstLightPoints`. */
  readonly firstLightInPlay: number;
  /** Balls that came back between the catch and the end. */
  readonly firstLightSaved: number;
}

/** A number with its standard error. */
export interface Measured {
  readonly mean: number;
  readonly error: number;
}

export interface GamesSummary {
  readonly games: number;
  readonly score: Measured;
  /** Points of all games over the time in play of all games (points in 60 s). */
  readonly perMinute: Measured;
  /**
   * The same two means without First Light: the points and the seconds in play of all other steps.
   * What came of it stays in: missions that pay double, and the Double Dawn that follows.
   */
  readonly withoutFirstLight: { readonly score: Measured; readonly perMinute: Measured };
  /** Mean seconds in play of a game. */
  readonly seconds: number;
  /** How many games ended at each rank, from rank 1 on. */
  readonly ranks: readonly number[];
  readonly started: number;
  readonly completed: number;
  readonly failed: number;
  readonly catches: number;
  readonly aimed: number;
  readonly flips: number;
  readonly locks: number;
  /** In how many of the games a ball was locked at all (11 D-05). */
  readonly gamesWithLock: number;
  readonly multiballs: number;
  readonly jackpots: number;
  readonly savedInMultiball: number;
  readonly firstLights: number;
  readonly firstLightEnds: number;
  readonly firstLightJackpots: number;
  readonly firstLightPoints: number;
  readonly firstLightSaved: number;
  /** What one First Light brings (12 D-35). NaN when none was played. */
  readonly perFirstLight: { readonly jackpots: Measured; readonly points: Measured };
  readonly longestSteps: number;
}

/** The numbers of a row of games. */
export function summarizeGames(played: readonly MissionGame[]): GamesSummary {
  const n = played.length;
  const sum = (of: (g: MissionGame) => number): number => played.reduce((s, g) => s + of(g), 0);
  /** Points per game and per 60 s in play, for games of `points` and `seconds`. */
  const meansOf = (
    points: (g: MissionGame) => number,
    seconds: (g: MissionGame) => number,
  ): { score: Measured; perMinute: Measured } => {
    const mean = sum(points) / n;
    const inPlay = sum(seconds) / n;
    const perSecond = mean / inPlay;
    return {
      score: { mean, error: Math.sqrt(sum((g) => (points(g) - mean) ** 2)) / n },
      perMinute: {
        mean: 60 * perSecond,
        error:
          (60 * Math.sqrt(sum((g) => (points(g) - perSecond * seconds(g)) ** 2))) / (n * inPlay),
      },
    };
  };
  const firstLights = sum((g) => g.firstLights);
  /** The sum of `of` over all games for each First Light. */
  const perFirstLight = (of: (g: MissionGame) => number): Measured => {
    const each = sum(of) / firstLights;
    return {
      mean: each,
      error: Math.sqrt(sum((g) => (of(g) - each * g.firstLights) ** 2)) / firstLights,
    };
  };
  return {
    games: n,
    ...meansOf(
      (g) => g.score,
      (g) => g.seconds,
    ),
    withoutFirstLight: meansOf(
      (g) => g.score - g.firstLightPoints,
      (g) => g.seconds - g.firstLightInPlay,
    ),
    seconds: sum((g) => g.seconds) / n,
    ranks: [1, 2, 3, 4, 5].map((rank) => played.filter((g) => g.rank === rank).length),
    started: sum((g) => g.started),
    completed: sum((g) => g.completed),
    failed: sum((g) => g.failed),
    catches: sum((g) => g.catches),
    aimed: sum((g) => g.aimed),
    flips: sum((g) => g.flips),
    locks: sum((g) => g.locks),
    gamesWithLock: played.filter((g) => g.locks > 0).length,
    multiballs: sum((g) => g.multiballs),
    jackpots: sum((g) => g.jackpots),
    savedInMultiball: sum((g) => g.savedInMultiball),
    firstLights,
    firstLightEnds: sum((g) => g.firstLightEnds),
    firstLightJackpots: sum((g) => g.firstLightJackpots),
    firstLightPoints: sum((g) => g.firstLightPoints),
    firstLightSaved: sum((g) => g.firstLightSaved),
    perFirstLight: {
      jackpots: perFirstLight((g) => g.firstLightJackpots),
      points: perFirstLight((g) => g.firstLightPoints),
    },
    longestSteps: Math.max(0, ...played.map((g) => g.steps)),
  };
}

/** A measured mean that later runs are compared with, and over how many games it was taken. */
export interface Reference extends Measured {
  readonly games: number;
}

/**
 * The long measurement: 2026-12-31, the game of commit 2040ab2 with every rule, those of First Light
 * too, seeds 1 to 400. Points per game, and points per 60 s in play. The score of a single game
 * scatters by about 737,000 (aiming) and 447,000 (bumpers), because one First Light pays 1.2 million
 * and few games have one. All of it stands in
 * .planning/milestones/v1.1-phases/12-first-light-finale/12-MEASUREMENTS.md, "Scripted players".
 *
 * To measure again after a change of the rules: measure-players.mjs beside that file. Never move a
 * number here by hand to let a gate pass.
 */
export const REFERENCE = {
  score: {
    idle: { mean: 43_352, error: 702, games: 400 },
    bumpers: { mean: 540_951, error: 22_329, games: 400 },
    aiming: { mean: 716_643, error: 36_856, games: 400 },
  },
  perMinute: {
    aiming: { mean: 412_716, error: 12_760, games: 400 },
    saucer: { mean: 405_525, error: 10_455, games: 400 },
  },
} as const satisfies Record<string, Partial<Record<Player, Reference>>>;

/**
 * What the gate compares its games with: the same 1,600 games without First Light, as
 * `GamesSummary.withoutFirstLight` counts them. NOT what a whole game pays. The score of one game
 * scatters by about 503,000 (aiming) and 372,000 (bumpers) then. 12-MEASUREMENTS.md, "What the gate
 * judges". The rule about moving a number by hand is the same.
 */
export const GATE_REFERENCE = {
  score: {
    idle: { mean: 43_352, error: 702, games: 400 },
    bumpers: { mean: 526_182, error: 18_576, games: 400 },
    aiming: { mean: 639_198, error: 25_136, games: 400 },
  },
  perMinute: {
    aiming: { mean: 379_233, error: 7_973, games: 400 },
    saucer: { mean: 353_398, error: 6_341, games: 400 },
  },
} as const satisfies Record<string, Partial<Record<Player, Reference>>>;

/** Games of each player in every soak run, with the seeds 1 to 100. */
export const GATE_GAMES = 100;
/** Standard errors between a reference and its limits. */
const LIMIT_ERRORS = 2;

export interface Limits {
  readonly floor: number;
  readonly ceiling: number;
}

/**
 * Where the mean of `games` games may lie. Both means are uncertain, the one of the gate
 * and the reference, so their errors are added as squares. With the scatter `sd` of one game:
 *
 *     reference.error = sd / sqrt(reference.games)
 *     error of the difference = sqrt(sd^2 / games + sd^2 / reference.games)
 *                             = reference.error * sqrt(reference.games / games + 1)
 *
 * The limits lie `errors` of these away, for the players two. A change that does not touch the score
 * still shuffles the games, and then falls outside on one side or the other in about 1 of 20 cases
 * for each mean.
 */
export function limitsOf(
  reference: Reference,
  games: number = GATE_GAMES,
  errors: number = LIMIT_ERRORS,
): Limits {
  const error = reference.error * Math.sqrt(reference.games / games + 1);
  return {
    floor: reference.mean - errors * error,
    ceiling: reference.mean + errors * error,
  };
}

interface JudgedMean {
  /** Of `GamesSummary.withoutFirstLight`. */
  readonly of: "score" | "perMinute";
  readonly reference: Reference;
  /** The side on which D-37 itself breaks. Beyond the other one only the reference is out of date. */
  readonly side: keyof Limits;
}

/**
 * What the gate holds each player to, without First Light. A mean fails on both sides, but `side` is
 * the one that matters for D-37. The saucer's score per game is printed and not judged, and so are
 * the means of the whole games.
 */
export const JUDGED: Readonly<Record<Player, readonly JudgedMean[]>> = {
  idle: [{ of: "score", reference: GATE_REFERENCE.score.idle, side: "ceiling" }],
  bumpers: [{ of: "score", reference: GATE_REFERENCE.score.bumpers, side: "ceiling" }],
  aiming: [
    { of: "score", reference: GATE_REFERENCE.score.aiming, side: "floor" },
    { of: "perMinute", reference: GATE_REFERENCE.perMinute.aiming, side: "floor" },
  ],
  saucer: [{ of: "perMinute", reference: GATE_REFERENCE.perMinute.saucer, side: "ceiling" }],
};

/** An idle player completes at most this many missions in `GATE_GAMES` games (D-37). */
const IDLE_COMPLETIONS = 1;

export interface Verdict {
  /** The `[activity]` line of the player, for people and for scripts/check.mjs. */
  readonly line: string;
  readonly problems: readonly string[];
}

/** Judge all games of one player in a soak run together, from whichever files they came. */
export function judgeGames(player: Player, played: readonly MissionGame[]): Verdict {
  const r = summarizeGames(played);
  const points = (x: number): string => Math.round(x).toString();
  const value = ({ mean, error }: Measured): string => `${points(mean)}+-${points(error)}`;
  const mean = (of: JudgedMean["of"]): string => {
    const judged = JUDGED[player].find((j) => j.of === of);
    const { floor, ceiling } = judged ? limitsOf(judged.reference) : { floor: NaN, ceiling: NaN };
    const range = judged ? `${points(floor)} to ${points(ceiling)}` : "not judged";
    return `${of}WithoutFirstLight=${value(r.withoutFirstLight[of])} (${range})`;
  };
  const line =
    `[activity] mission-players/${player} games=${r.games} ${mean("score")} ` +
    `${mean("perMinute")} wholeScore=${value(r.score)} wholePerMinute=${value(r.perMinute)} ` +
    `(not judged) secondsInPlay=${r.seconds.toFixed(1)} started=${r.started} ` +
    `completed=${r.completed} failed=${r.failed} ranks=${r.ranks.join("/")} ` +
    `locks=${r.locks} multiballs=${r.multiballs} jackpots=${r.jackpots} ` +
    `firstLights=${r.firstLights} firstLightJackpots=${r.firstLightJackpots} ` +
    `longestSteps=${r.longestSteps}`;

  // Every seed once, or a part is missing and the mean is one of other games.
  const times = new Map<number, number>();
  for (const { seed } of played) times.set(seed, (times.get(seed) ?? 0) + 1);
  const expected = Array.from({ length: GATE_GAMES }, (_, i) => i + 1);
  const missing = expected.filter((seed) => !times.has(seed));
  if (missing.length > 0 || played.length !== GATE_GAMES) {
    const named = missing.length > 0 ? `, missing seeds ${missing.join(" ")}` : "";
    return {
      line,
      problems: [`${player}: ${played.length} games instead of ${GATE_GAMES}${named}: not judged`],
    };
  }

  const problems: string[] = [];
  for (const { of, reference, side } of JUDGED[player]) {
    const limits = limitsOf(reference);
    const { mean } = r.withoutFirstLight[of];
    if (mean >= limits.floor && mean <= limits.ceiling) continue;
    const broken = mean > limits.ceiling ? "ceiling" : "floor";
    problems.push(
      `${player}: ${of} without First Light ${points(mean)} is beyond its ${broken} of ${points(limits[broken])}, ` +
        (broken === side
          ? "the side on which aiming no longer pays as D-37 asks"
          : "so the reference no longer describes this game: measure it again"),
    );
  }
  if (player === "idle" && r.completed > IDLE_COMPLETIONS) {
    problems.push(`idle: completed ${r.completed} missions, at most ${IDLE_COMPLETIONS} (D-37)`);
  }
  if (player === "aiming") {
    for (const what of ["started", "completed", "failed"] as const) {
      if (r[what] === 0) problems.push(`aiming: no mission was ${what}`);
    }
    if (r.locks === 0) problems.push("aiming: no ball was locked");
    if (r.jackpots === 0) problems.push("aiming: no jackpot was paid");
  }
  return { line, problems };
}
