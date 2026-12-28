import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

import { Missions } from "../game/missions";
import { BALL_RADIUS_M } from "../physics/constants";
import { TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { changedParts, decodeApprovedTable, tableParts } from "./approved-table";
import approvedText from "./recordings/v1.1-missions/approved-table.jsonl?raw";
import {
  RECORDING_SETS,
  V11_META,
  compareRecording,
  decodeRecording,
  describeDifference,
} from "./replay-record";
import { MISSION_SCENARIOS, type ReplayScenario } from "./replay-scenarios";

// Heavy simulation suite: the 5 s default timeout is too tight under load.
vi.setConfig({ testTimeout: 30_000 });

/**
 * THE GAME WITH MISSIONS THE USER APPROVED on 2026-12-25, at 60 and at 144 Hz ("approved 60 and
 * 144, looks and feels ok, no stutter and clear objectives, table looks cleaner and missions
 * more easy to find"), bit for bit (10 D-36, plan 10-14). A later difference has to be explained,
 * never recorded over.
 *
 * One whole game belongs to it, `mission-game`, at each of its render rates: a mission completed,
 * three failed, a promotion and two multiplied bonuses beside the twelve parts of Phase 9
 * (`full-table-game.ts`). Each row also has the running mission, its hits, its time, its grace and
 * the rank. Every element of the table and every value of `src/game/tuning.ts` is stored beside
 * it. New elements of the shipped table and new values are allowed; one that is changed or
 * missing fails and is named.
 *
 * The set has a frozen list of its own, `V11_FULL_TABLE_SPEC`, as `V11_TABLE_SPEC` is for v1.1
 * (10 D-35, 11 D-34). A part that is added to the table that ships does not reach this replay.
 * When the frozen list changes, "the replays play just the approved elements" fails for an id, and
 * "every approved element and rule value is still there" for a place or a size.
 *
 * Not covered:
 * - A completion on the step of a drain, a catch in the grace, the best rank in the browser, and
 *   what `main.ts` passes to `composeGame()`. No replay runs that file.
 * - Read from the stored file: every mission starts, but only Stoke the Coils gets hits and is
 *   completed. No mission runs for more than 6 of its 40 s, so there is no last second, no grace
 *   and no time-out. The rank ends at 2, so no bonus is multiplied by 3 or more, and no mission
 *   is completed a second time. Each mission is offered once, so no failed one comes back from
 *   the end of the queue. `missions.test.ts` and `missions.table.test.ts` test the rules.
 *
 * `replay-targets.test.ts` compares the same table with the mission rules off.
 */

const NAME = "v1.1-missions";
const FOLDER = `./recordings/${NAME}`;

const RECORDINGS = import.meta.glob<string>("./recordings/v1.1-missions/*.txt", {
  query: "?raw",
  import: "default",
  eager: true,
});
const APPROVED = decodeApprovedTable(approvedText);

/**
 * The commit of the approved recording, and how many parts were stored with it (32 elements
 * and 78 values). Another commit in a file means that it was made again (09-REVIEW IN-01).
 * `approved-table.jsonl` names no commit, so this file does not see a part that was changed in
 * the code and in that file alike. `git log` does. Neither constant changes when the table does.
 */
const RECORDED_AT = "eeaa463b41499cef34134b326cb8303f06963bb0";
const APPROVED_PARTS = 110;

const found = RECORDING_SETS.find((set) => set.name === NAME);
if (!found) throw new Error(`there is no set "${NAME}"`);
const SET = found;

const SCENARIOS: readonly ReplayScenario[] = SET.scenarios.map((name) => {
  const scenario = MISSION_SCENARIOS.find((s) => s.name === name);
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

function missing(): never {
  throw new Error(`${NAME} has no scenario`);
}

afterEach(() => {
  vi.restoreAllMocks();
});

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
  `replays equal the approved game with missions bit for bit (skipped unless the ball radius is ${RECORDED_RADIUS_M} m)`,
  () => {
    const compared = { replays: 0, rows: 0 };
    afterAll(() => reportActivity("replay-missions/replays", compared, ["replays", "rows"]));

    for (const scenario of SCENARIOS) {
      for (const hz of scenario.cadences) {
        it(`${scenario.name} at ${hz} Hz`, () => {
          const recording = decodeRecording(RECORDINGS[fileOf(scenario.name)] ?? "");
          const rows = scenario.run(1000 / hz, SET.table);
          const diff = compareRecording(recording, { columns: scenario.columns, rows });
          compared.replays++;
          compared.rows += recording.rows.length;
          if (diff) expect.fail(describeDifference(scenario.name, hz, diff));
        });
      }
    }

    it("control: a mission clock that never stands still is found, by row and column", () => {
      const [scenario = missing()] = SCENARIOS;
      const engine = Missions.prototype;
      const tick = engine.tick;
      vi.spyOn(engine, "tick").mockImplementation(function (this: Missions) {
        tick.call(this, true);
      });
      const recording = decodeRecording(RECORDINGS[fileOf(scenario.name)] ?? "");
      const rows = scenario.run(1000 / 60, SET.table);
      const diff = compareRecording(recording, { columns: scenario.columns, rows });
      // The first step after the catch that starts the first mission: the ball lies in the cup.
      expect(diff).toEqual({
        row: 802,
        fields: [{ column: "missionStepsLeft", expected: 4800, actual: 4799 }],
      });
    });
  },
);

describe.skipIf(otherRadius)(
  `the table of the approved game with missions (skipped unless the ball radius is ${RECORDED_RADIUS_M} m)`,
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
        "replay-missions/table",
        { elements: count("element"), values: count("value") },
        ["elements", "values"],
      );
    });
  },
);
