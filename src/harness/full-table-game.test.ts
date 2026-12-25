import { afterEach, describe, expect, it, vi } from "vitest";

import { GameSession } from "../game/game-session";
import { BALL_RADIUS_M } from "../physics/constants";
import { reportActivity } from "./activity";
import {
  FULL_TABLE_PARTS,
  FULL_TABLE_SEED,
  V11_TARGETS_PARTS,
  V11_TARGETS_SEED,
  fullTableColumns,
  playFullTable,
  requireEveryPart,
  type FullTableGame,
} from "./full-table-game";
import closedText from "./recordings/v1.1-targets/full-table.txt?raw";
import {
  RECORDING_SETS,
  V11_META,
  compareRecording,
  decodeRecording,
  describeDifference,
  type RecordingDifference,
} from "./replay-record";

// Heavy simulation suite: the 5 s default timeout is too tight under load.
vi.setConfig({ testTimeout: 30_000 });

/**
 * One whole game on the shipped table in which every part of Phase 9 happens, and a mission is
 * completed, one fails, a rank goes up and a bonus is multiplied, bit for bit the same at 60,
 * 120 and 144 Hz (09-22, D-28, T-09-39; 10-10).
 *
 * The recorded v1.1 balls never turn the spinner and never pay an orbit, and they play a
 * table without the new parts, so a green replay says nothing about them. Here every count
 * of `FULL_TABLE_PARTS` has to be above zero. The controls are the games of two other seeds,
 * one without a cleared bank and one without a completed mission: each has to fail and name
 * what is missing.
 *
 * The closed recording of this game was made before the missions, and its replay plays without
 * them (10 D-34). Another control shows that it has to: with the mission rules the same keys
 * give another game, from the first catch on.
 *
 * `playFullTable` throws by itself when the session's balls are not the balls on the
 * table after any step (09 D-20).
 */

/** A game with everything but a cleared bank, and so without a bank that rises after one. */
const SEED_WITHOUT_CLEAR = 519;

/** A game with everything but a completed mission, and so without what one brings. */
const SEED_WITHOUT_COMPLETION = 1412;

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
        played.rows.at(row)?.[fullTableColumns().indexOf(column)];
      // State 1 is "playing", 0 is "game-over" (`stateIndex`).
      expect([cell(0, "state"), cell(0, "ballNumber")]).toEqual([1, 1]);
      expect([cell(-1, "state"), cell(-1, "ballNumber")]).toEqual([0, 3]);
      // The bank stands again in the attract mode, and the cup is empty.
      expect([cell(-1, "targetsUp"), cell(-1, "holdLeft")]).toEqual([7, 0]);
    });

    it.each([120, 144])("is the same game at %d Hz as at 60 Hz, on every step", (hz) => {
      const columns = fullTableColumns();
      const played = playFullTable(1000 / hz, FULL_TABLE_SEED);
      const diff = compareRecording({ columns, rows: at60().rows }, { columns, rows: played.rows });
      if (diff) expect.fail(describeDifference("full-table", hz, diff));
      expect(played.counts).toEqual(at60().counts);
    });

    it.each([
      { what: "clears the bank", seed: SEED_WITHOUT_CLEAR, missing: "clears, raises" },
      {
        what: "completes a mission",
        seed: SEED_WITHOUT_COMPLETION,
        missing: "missionsCompleted, rankUps, multipliedTallies",
      },
    ])("control: a game that never $what fails, and the message says so", ({ seed, missing }) => {
      const played = playFullTable(1000 / 60, seed);
      expect(() => requireEveryPart(played)).toThrow(
        `full-table seed ${seed}: no ${missing}, so the game proves nothing`,
      );
    });

    describe("the closed recording of v1.1-targets (10 D-34, D-05)", () => {
      const closed = decodeRecording(closedText);
      const table = RECORDING_SETS.find((set) => set.name === "v1.1-targets")?.table;
      if (!table) throw new Error("there is no set v1.1-targets");
      const differenceWith = (missionRules: boolean): RecordingDifference | null => {
        const [seed, parts] = [V11_TARGETS_SEED, V11_TARGETS_PARTS];
        const { rows } = playFullTable(1000 / 60, seed, table, parts, missionRules);
        return compareRecording(closed, { columns: fullTableColumns(parts), rows });
      };

      it("is the same game without the mission rules", () => {
        expect(differenceWith(false)).toBeNull();
      });

      it("control: with them it differs from the step of the first catch on, in holdLeft", () => {
        const holdLeft = closed.columns.indexOf("holdLeft");
        const firstCatch = closed.rows.findIndex((row) => (row[holdLeft] ?? 0) > 0);
        expect(firstCatch).toBeGreaterThan(0);
        const diff = differenceWith(true);
        if (diff) console.info(describeDifference("full-table with missions", 60, diff));
        expect(diff).toEqual({
          row: firstCatch,
          fields: [{ column: "holdLeft", expected: 120, actual: 180 }],
        });
      });
    });

    it("control: a session that counts a ball too many is found on its first step", () => {
      vi.spyOn(GameSession.prototype, "getBallCount").mockReturnValue(2);
      expect(() => playFullTable(1000 / 60, FULL_TABLE_SEED)).toThrow(
        `full-table seed ${FULL_TABLE_SEED}, step 0: 1 balls on the table, 2 in the session`,
      );
    });
  },
);
