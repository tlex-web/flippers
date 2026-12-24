import { afterEach, describe, expect, it, vi } from "vitest";

import { GameSession } from "../game/game-session";
import { BALL_RADIUS_M } from "../physics/constants";
import { reportActivity } from "./activity";
import {
  FULL_TABLE_COLUMNS,
  FULL_TABLE_PARTS,
  FULL_TABLE_SEED,
  playFullTable,
  requireEveryPart,
  type FullTableGame,
} from "./full-table-game";
import { V11_META, compareRecording, describeDifference } from "./replay-record";

// Heavy simulation suite: the 5 s default timeout is too tight under load.
vi.setConfig({ testTimeout: 30_000 });

/**
 * One whole game on the shipped table in which every part of Phase 9 happens, bit for bit
 * the same at 60, 120 and 144 Hz (09-22, D-28, T-09-39).
 *
 * The recorded v1.1 balls never turn the spinner and never pay an orbit, and they play a
 * table without the new parts, so a green replay says nothing about them. Here twelve
 * counts have to be above zero. The control is the game of another seed, in which the bank
 * is never cleared: it has to fail and name what is missing.
 *
 * `playFullTable` throws by itself when the session's balls are not the balls on the
 * table after any step (09 D-20).
 */

/** A game with everything but a cleared bank, and so without a bank that rises after one. */
const SEED_WITHOUT_CLEAR = 519;

const otherRadius = BALL_RADIUS_M !== Number(V11_META.ballRadius);
if (otherRadius) {
  console.log(`full table skipped: the seeds hold for the ball of ${V11_META.ballRadius} m`);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe.skipIf(otherRadius)(
  `a whole game with every new part (skipped unless the ball radius is ${V11_META.ballRadius} m)`,
  () => {
    /** The game at 60 Hz, which the other rates are compared with. Played once. */
    let first: FullTableGame | undefined;
    const at60 = (): FullTableGame => (first ??= playFullTable(1000 / 60, FULL_TABLE_SEED));

    it("every part happens, from the first serve to the end of ball 3", () => {
      const played = at60();
      reportActivity("full-table", played.counts, FULL_TABLE_PARTS, {
        ballRadius: BALL_RADIUS_M,
        seed: FULL_TABLE_SEED,
      });
      expect(() => requireEveryPart(played)).not.toThrow();
      const cell = (row: number, column: string): number | undefined =>
        played.rows.at(row)?.[FULL_TABLE_COLUMNS.indexOf(column)];
      // State 1 is "playing", 0 is "game-over" (`stateIndex`).
      expect([cell(0, "state"), cell(0, "ballNumber")]).toEqual([1, 1]);
      expect([cell(-1, "state"), cell(-1, "ballNumber")]).toEqual([0, 3]);
      // The bank stands again in the attract mode, and the cup is empty.
      expect([cell(-1, "targetsUp"), cell(-1, "holdLeft")]).toEqual([7, 0]);
    });

    it.each([120, 144])("is the same game at %d Hz as at 60 Hz, on every step", (hz) => {
      const columns = FULL_TABLE_COLUMNS;
      const played = playFullTable(1000 / hz, FULL_TABLE_SEED);
      const diff = compareRecording({ columns, rows: at60().rows }, { columns, rows: played.rows });
      if (diff) expect.fail(describeDifference("full-table", hz, diff));
      expect(played.counts).toEqual(at60().counts);
    });

    it("control: a game that never clears the bank fails, and the message says so", () => {
      const played = playFullTable(1000 / 60, SEED_WITHOUT_CLEAR);
      expect(() => requireEveryPart(played)).toThrow(
        `full-table seed ${SEED_WITHOUT_CLEAR}: no clears, raises, so the game proves nothing`,
      );
    });

    it("control: a session that counts a ball too many is found on its first step", () => {
      vi.spyOn(GameSession.prototype, "getBallCount").mockReturnValue(2);
      expect(() => playFullTable(1000 / 60, FULL_TABLE_SEED)).toThrow(
        `full-table seed ${FULL_TABLE_SEED}, step 0: 1 balls on the table, 2 in the session`,
      );
    });
  },
);
