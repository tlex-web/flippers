import type { TestProject } from "vitest/node";

import { judgeGames, type MissionGame, type Player } from "./mission-scores";

/** What a part of the players' gate hands from its worker to the judge. */
export interface PlayedPart {
  readonly player: Player;
  readonly games: readonly MissionGame[];
}

declare module "vitest" {
  interface TaskMeta {
    missionPart?: PlayedPart;
  }
}

/**
 * THE JUDGE OF THE SCRIPTED PLAYERS (10-09, D-37). The games of one player are played in
 * several files side by side, and no file knows the others. This global setup of
 * vitest.gate.config.ts puts them together when the run is over, and makes it exit 1 when
 * `judgeGames` finds a problem.
 *
 * It is no reporter, because `--reporter` on the command line, which scripts/check.mjs uses,
 * replaces every reporter of the config, and then nothing would be judged.
 *
 * A player without a single file in the run is not judged, so that another gate can be run by
 * hand. In `npm run check` that fails, because the player's `[activity]` line is missing.
 */
export default function setup(project: TestProject): () => void {
  return function teardown() {
    const played = new Map<Player, MissionGame[]>();
    for (const module of project.vitest.state.getTestModules()) {
      for (const test of module.children.allTests()) {
        const part = test.meta().missionPart;
        if (part) played.set(part.player, [...(played.get(part.player) ?? []), ...part.games]);
      }
    }
    for (const [player, games] of played) {
      const { line, problems } = judgeGames(player, games);
      console.log(line);
      if (problems.length === 0) continue;
      for (const problem of problems) console.error(`[mission-players] FAILED ${problem}`);
      // Typed by hand, without a dependency on `@types/node`.
      (globalThis as unknown as { process: { exitCode: number } }).process.exitCode = 1;
    }
  };
}
