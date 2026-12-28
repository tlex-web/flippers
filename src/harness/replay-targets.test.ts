import { afterAll, describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { changedParts, decodeApprovedTable, tableParts } from "./approved-table";
import approvedText from "./recordings/v1.1-targets/approved-table.jsonl?raw";
import {
  RECORDING_SETS,
  V11_META,
  compareRecording,
  decodeRecording,
  describeDifference,
} from "./replay-record";
import { REPLAY_SCENARIOS, TARGET_SCENARIOS, type ReplayScenario } from "./replay-scenarios";

// Heavy simulation suite: the 5 s default timeout is too tight under load.
vi.setConfig({ testTimeout: 30_000 });

/**
 * THE FULL TABLE THE USER APPROVED on 2026-12-24, at 60 and at 144 Hz ("approved 60 and 144,
 * look ok"), bit for bit (09 D-28, plan 09-25). A later difference has to be explained,
 * never recorded over.
 *
 * Seven replays belong to it, each at every one of its render rates. Six are scenarios of
 * v1.1, here on the table with the new parts, and `full-table` is a whole game in which each
 * of the twelve counted parts of Phase 9 happens (`full-table-game.ts`). Every element of the
 * table and every value of `src/game/tuning.ts` is stored beside them, because a replay says
 * nothing about a place that no recorded ball reaches. New elements of the shipped table and
 * new values are allowed; one that is changed or missing fails and is named.
 *
 * The set has a frozen list of its own, `V11_FULL_TABLE_SPEC`, as `V11_TABLE_SPEC` is for v1.1
 * (09 D-27, 11 D-34). A part that is added to the table that ships does not reach these replays.
 * When the frozen list changes, "the replays play just the approved elements" fails for an id, and
 * "every approved element and rule value is still there" for a place or a size.
 *
 * Not covered, read from the stored files and from a run of the seven (09-REVIEW IN-02):
 * - A sweep of two targets. The only sweep that is played takes all three.
 * - A save that puts the ball back on the plunger, with the spinner lit or not. All four saves
 *   that are played, two in `game` and two in `full-table`, are kicks by the post.
 * - The numbers in `src/physics/constants.ts` that no replay reaches, such as `MAX_FRAME_MS`.
 * - What `main.ts` passes to `composeGame()`. No replay runs that file.
 *
 * Three replays say little about this table. `sling-threshold` steps no world: it feeds a
 * made-up hit at three strengths to the rules. In `soak-cases` 36 of the 40 rows are the
 * proof box. `flipper-loop` has no ball.
 *
 * `replay-v11.test.ts` compares the table without the new parts, which was approved before.
 */

const NAME = "v1.1-targets";
const FOLDER = `./recordings/${NAME}`;

const RECORDINGS = import.meta.glob<string>("./recordings/v1.1-targets/*.txt", {
  query: "?raw",
  import: "default",
  eager: true,
});
const APPROVED = decodeApprovedTable(approvedText);

/**
 * The commit of the approved recordings, and how many parts were stored with them (32 elements
 * and 65 values). Another commit in a file means that it was made again (09-REVIEW IN-01).
 * `approved-table.jsonl` names no commit, so this file does not see a part that was changed in
 * the code and in that file alike. `git log` does. Neither constant changes when the table does.
 */
const RECORDED_AT = "2f7602fd601cb9ec9c9514957d1b4b17cd676328";
const APPROVED_PARTS = 97;

const found = RECORDING_SETS.find((set) => set.name === NAME);
if (!found) throw new Error(`there is no set "${NAME}"`);
const SET = found;

const SCENARIOS: readonly ReplayScenario[] = SET.scenarios.map((name) => {
  const scenario = [...REPLAY_SCENARIOS, ...TARGET_SCENARIOS].find((s) => s.name === name);
  if (!scenario) throw new Error(`${NAME}: there is no scenario "${name}"`);
  return scenario;
});

/** The ball radius the recordings were made at. */
const RECORDED_RADIUS_M = Number(V11_META.ballRadius);
const otherRadius = BALL_RADIUS_M !== RECORDED_RADIUS_M;
if (otherRadius) {
  console.log(
    `${NAME} skipped: the ball radius is ${BALL_RADIUS_M} m, recorded at ${RECORDED_RADIUS_M} m`,
  );
}

/** The `playedBalls` header. At another radius the files still name the ball of theirs. */
const recordedBalls = (balls: readonly number[]): string =>
  balls.map((r) => (r === BALL_RADIUS_M ? RECORDED_RADIUS_M : r)).join(" ") || "none";

const fileOf = (name: string): string => `${FOLDER}/${name}.txt`;

describe(`the ${NAME} recordings`, () => {
  it("there is exactly one recording per scenario, with its packages, its balls and the approved commit", () => {
    expect(SET.folder).toBe(`src/harness/recordings/${NAME}`);
    expect(Object.keys(RECORDINGS).sort()).toEqual(SCENARIOS.map((s) => fileOf(s.name)).sort());
    for (const { name, balls } of SCENARIOS) {
      const recording = decodeRecording(RECORDINGS[fileOf(name)] ?? "");
      expect(recording.scenario).toBe(name);
      expect(recording.meta, name).toMatchObject({
        ...V11_META,
        playedBalls: recordedBalls(balls),
      });
      expect(recording.meta.commit, name).toBe(RECORDED_AT);
    }
  });

  it("the stored table has as many parts as were approved", () => {
    expect(APPROVED.parts.size).toBe(APPROVED_PARTS);
  });

  it("the replays play just the approved elements, in the stored order", () => {
    const stored = [...APPROVED.parts.keys()].filter((name) => name.startsWith("element "));
    expect(SET.table.map((el) => `element ${el.id}`)).toEqual(stored);
  });
});

describe.skipIf(otherRadius)(
  `replays equal the approved full table bit for bit (skipped unless the ball radius is ${RECORDED_RADIUS_M} m)`,
  () => {
    const compared = { replays: 0, rows: 0 };
    afterAll(() => reportActivity("replay-targets/replays", compared, ["replays", "rows"]));

    for (const scenario of SCENARIOS) {
      for (const hz of scenario.cadences) {
        it(`${scenario.name} at ${hz} Hz`, () => {
          const recording = decodeRecording(RECORDINGS[fileOf(scenario.name)] ?? "");
          // Without a table the scenarios of v1.1 would play the older one.
          const rows = scenario.run(1000 / hz, SET.table);
          const diff = compareRecording(recording, { columns: scenario.columns, rows });
          compared.replays++;
          compared.rows += recording.rows.length;
          if (diff) expect.fail(describeDifference(scenario.name, hz, diff));
        });
      }
    }
  },
);

describe.skipIf(otherRadius)(
  `the approved full table (skipped unless the ball radius is ${RECORDED_RADIUS_M} m)`,
  () => {
    it("every approved element and rule value is still there, unchanged", () => {
      expect(APPROVED.ballRadius).toBe(RECORDED_RADIUS_M);
      expect(changedParts(APPROVED.parts, tableParts(TABLE_SPEC))).toEqual([]);
      // And in the frozen list that the replays play: above only its ids are compared.
      const elements = new Map([...APPROVED.parts].filter(([name]) => name.startsWith("element ")));
      expect(changedParts(elements, tableParts(SET.table))).toEqual([]);
      const count = (kind: string): number =>
        [...APPROVED.parts.keys()].filter((name) => name.startsWith(`${kind} `)).length;
      reportActivity(
        "replay-targets/table",
        { elements: count("element"), values: count("value") },
        ["elements", "values"],
      );
    });
  },
);
