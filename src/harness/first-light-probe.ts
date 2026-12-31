/**
 * THE PROBE OF FIRST LIGHT (12-11, 12 D-35, D-36): games of the scripted players that begin at
 * Dawnwarden, and what one First Light brings in them.
 *
 * It is needed beside the gate of the players, which leaves First Light out (`GATE_REFERENCE` in
 * mission-scores.ts). So only this probe judges how many jackpots one brings, and only for the
 * aiming player. Its points are printed. Of 100 whole games of that player three to seven have one,
 * here nearly every game.
 *
 * A game starts at the top rank, with First Light lit, and is left when the Double Dawn of its two
 * balls is over. A game that loses its three balls before a catch has no First Light. The research
 * had 10 of these in 600.
 *
 * `firstLightGate` judges the number of jackpots. Everything else is printed. The seeds are fixed,
 * so only a change of the game can fail it. It hands over no `task.meta.missionPart`, or
 * mission-judge.ts would count these games with the whole ones of the player.
 */

import { expect, it } from "vitest";

import { BALL_RADIUS_M, FIXED_DT } from "../physics/constants";
import { PLAYFIELD_CENTER_X, TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import type { ComposedGame } from "./compose-game";
import { playMissionGame } from "./mission-players";
import {
  limitsOf,
  summarizeGames,
  type MissionGame,
  type Player,
  type Reference,
} from "./mission-scores";
import { seedsFrom } from "./two-balls";

/**
 * Jackpots of one First Light of the aiming player: the mean with its error, and over how many of
 * them it was taken (`games`). Measured on 2026-12-31 with the finished rules of commit 2040ab2,
 * 100 games from Dawnwarden, seeds 1 to 100 (12-MEASUREMENTS.md, "What one First Light brings").
 * Never move one by hand to let the gate pass: measure again, with
 * `measure-players.mjs --players aiming --from-dawnwarden` in the folder of Phase 12.
 */
export const FIRST_LIGHT_REFERENCE: Reference = { mean: 13.5, error: 0.25, games: 98 };

/** Jackpots of one Double Dawn of the aiming player (11-MEASUREMENTS.md, "Scripted players"). */
const DOUBLE_DAWN_JACKPOTS = 1.83;
/** "Clearly more" (12 D-36): a First Light brings at least this many times as many. */
const LEAST_FACTOR = 3;
/** Standard errors between the reference and its limits. */
const LIMIT_ERRORS = 3;
/**
 * The least share of the games that must come to a First Light. It was 98% in the research. With a
 * few of them the limits would be so wide that every mean passes.
 */
const LEAST_SHARE = 0.75;

/** The main shots, as 12-RESEARCH.md counts them. */
export const MAIN_SHOTS = ["leftOrbit", "rightOrbit", "target", "saucer"] as const;
export type MainShot = (typeof MAIN_SHOTS)[number];

/** Which main shot an element is. */
const SHOT_OF: ReadonlyMap<number, MainShot> = new Map(
  TABLE_SPEC.flatMap((el): [number, MainShot][] => {
    if (el.kind === "target" || el.kind === "saucer") return [[el.id, el.kind]];
    if (el.kind !== "orbit") return [];
    const left = (el.path[0]?.x ?? 0) < PLAYFIELD_CENTER_X;
    return [[el.id, left ? "leftOrbit" : "rightOrbit"]];
  }),
);

export interface ProbedGame extends MissionGame {
  /** The jackpots of First Light by the shot that paid them. */
  readonly shots: Readonly<Record<MainShot, number>>;
  /** Seconds from the start of First Light to its end, also those in which its clock stands. */
  readonly firstLightSeconds: number;
}

export interface ProbeOptions {
  /** For controls: changes the rules on the first step, before anything is caught. */
  readonly prepare?: (game: ComposedGame) => void;
}

/** Play the game of `seed` from Dawnwarden through its first First Light and what follows. */
export function playFromDawnwarden(
  player: Player,
  seed: number,
  { prepare }: ProbeOptions = {},
): ProbedGame {
  const shots: Record<MainShot, number> = { leftOrbit: 0, rightOrbit: 0, target: 0, saucer: 0 };
  let paid = 0;
  let running = 0;
  let steps = 0;
  const game = playMissionGame(player, seed, {
    lockRules: true,
    finaleRules: true,
    fromDawnwarden: true,
    onStep: (composed) => {
      if (steps++ === 0) prepare?.(composed);
      const { multiball } = composed;
      const { firstLight } = multiball;
      if (firstLight.isRunning()) running++;
      for (let back = firstLight.getJackpotCount() - paid - 1; back >= 0; back--) {
        const id = multiball.getJackpotShot(back);
        const shot = SHOT_OF.get(id);
        if (!shot) throw new Error(`first-light-probe: seed ${seed}: element ${id} paid a jackpot`);
        shots[shot]++;
      }
      paid = firstLight.getJackpotCount();
    },
    stopWhen: ({ multiball }) => multiball.firstLight.getEndCount() > 0 && !multiball.isActive(),
  });
  return { ...game, shots, firstLightSeconds: running * FIXED_DT };
}

export interface ProbeVerdict {
  /** The numbers of the `[activity]` line. */
  readonly counts: Readonly<Record<string, number>>;
  readonly problems: readonly string[];
}

/** What a run has to have counted, or it proves nothing. */
export const PROBE_REQUIRED = ["firstLights", "ends", "jackpots", "saved"] as const;

/**
 * Judge games from Dawnwarden together. A First Light can only end on time in them, because no
 * scripted player nudges. The mean number of jackpots lies within `LIMIT_ERRORS` errors of the
 * difference to the reference, for as many First Lights as were played.
 */
export function judgeFirstLights(played: readonly MissionGame[]): ProbeVerdict {
  const r = summarizeGames(played);
  const { jackpots, points } = r.perFirstLight;
  const limits = limitsOf(FIRST_LIGHT_REFERENCE, r.firstLights, LIMIT_ERRORS);
  const places = (x: number): number => Number(x.toFixed(2));
  const counts = {
    games: r.games,
    steps: played.reduce((sum, g) => sum + g.steps, 0),
    firstLights: r.firstLights,
    ends: r.firstLightEnds,
    jackpots: r.firstLightJackpots,
    jackpotsEach: places(jackpots.mean),
    jackpotsError: places(jackpots.error),
    floor: places(limits.floor),
    ceiling: places(limits.ceiling),
    points: r.firstLightPoints,
    pointsEach: Math.round(points.mean),
    saved: r.firstLightSaved,
  };

  const problems: string[] = [];
  const open = played.filter((g) => g.firstLightEnds !== g.firstLights).map((g) => g.seed);
  if (open.length > 0) {
    problems.push(
      `${r.firstLights - r.firstLightEnds} of ${r.firstLights} First Lights did not end on time: ` +
        `seed ${open.join(" ")}`,
    );
  }
  if (r.firstLights < LEAST_SHARE * r.games) {
    problems.push(
      `${r.firstLights} First Lights in ${r.games} games: too few to judge what they pay`,
    );
    return { counts, problems };
  }
  const each = jackpots.mean.toFixed(2);
  const { mean, error, games } = FIRST_LIGHT_REFERENCE;
  if (!(jackpots.mean >= limits.floor && jackpots.mean <= limits.ceiling)) {
    const beyond =
      jackpots.mean > limits.ceiling
        ? `above its ceiling of ${limits.ceiling.toFixed(2)}`
        : `below its floor of ${limits.floor.toFixed(2)}`;
    problems.push(
      `${each} jackpots in ${r.firstLights} First Lights is ${beyond}: ` +
        `the reference is ${mean} +- ${error} from ${games}`,
    );
  }
  if (!(jackpots.mean >= LEAST_FACTOR * DOUBLE_DAWN_JACKPOTS)) {
    problems.push(
      `${each} jackpots are fewer than ${LEAST_FACTOR} times the ${DOUBLE_DAWN_JACKPOTS} of a ` +
        `Double Dawn (12 D-36)`,
    );
  }
  return { counts, problems };
}

/** Games in each gate file. 20 give the mean number of jackpots within about 0.6. */
const PART_GAMES = 20;

/** Define the one test of a gate file: 20 of the 40 games. */
export function firstLightGate(part: "a" | "b"): void {
  const firstSeed = 1 + PART_GAMES * "ab".indexOf(part);
  it(`first-light-probe/${part}: ${PART_GAMES} games from Dawnwarden, from seed ${firstSeed} on`, () => {
    const games = seedsFrom(firstSeed, PART_GAMES).map((s) => playFromDawnwarden("aiming", s));
    const { counts, problems } = judgeFirstLights(games);
    reportActivity(`first-light-probe/${part}`, counts, PROBE_REQUIRED, {
      ballRadius: BALL_RADIUS_M,
      seed: firstSeed,
    });
    expect(problems).toEqual([]);
  });
}
