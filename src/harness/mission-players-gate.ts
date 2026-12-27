import { expect, it } from "vitest";

import { reportActivity } from "./activity";
import type {} from "./mission-judge";
import { playMissionGame } from "./mission-players";
import type { Player } from "./mission-scores";

/**
 * GATE OF THE SCRIPTED PLAYERS (10-09, D-37): whole games with every shipped rule, 100 for each
 * player, seeds 1 to 100. One after the other, the games of the saucer player take 11 minutes on
 * a free computer and twice that on a busy one, so each player is split by seeds over several
 * files, none longer than the slowest gate.
 *
 * A file only plays its part. One that finds no end fails here and names its seed. How the
 * players score is judged over all parts together, in mission-judge.ts with the limits of
 * mission-scores.ts, because the few games of one part scatter too much.
 */

/** Games in each part of a player: 140,000 to 290,000 steps. */
const PART_GAMES: Readonly<Record<Player, number>> = {
  idle: 50,
  bumpers: 20,
  aiming: 20,
  saucer: 10,
};

/** Define the one test of a gate file. Part `a` starts at seed 1, `b` follows it, and so on. */
export function missionPlayersGate(player: Player, part: string): void {
  const count = PART_GAMES[player];
  const firstSeed = 1 + count * "abcdefghij".indexOf(part);

  it(`${player}, part ${part}: ${count} whole games from seed ${firstSeed}`, ({ task }) => {
    const games = Array.from({ length: count }, (_, i) => playMissionGame(player, firstSeed + i));
    task.meta.missionPart = { player, games };
    const sum = (of: "steps" | "catches" | "flips" | "started" | "locks" | "jackpots"): number =>
      games.reduce((s, g) => s + g[of], 0);
    reportActivity(
      `mission-players/${player}/${part}`,
      {
        firstSeed,
        games: games.length,
        steps: sum("steps"),
        catches: sum("catches"),
        flips: sum("flips"),
        started: sum("started"),
        locks: sum("locks"),
        jackpots: sum("jackpots"),
      },
      [
        "games",
        "steps",
        "catches",
        "started",
        ...(player === "idle" ? [] : ["flips"]),
        ...(player === "aiming" ? ["locks", "jackpots"] : []),
      ],
    );
    expect(games).toHaveLength(count);
  });
}
