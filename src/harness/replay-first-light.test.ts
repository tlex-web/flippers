import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

import { FirstLight } from "../game/first-light";
import { BALL_RADIUS_M } from "../physics/constants";
import { TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { changedParts, decodeApprovedTable, tableParts } from "./approved-table";
import { V11_FIRST_LIGHT_SEED, playFirstLightGame } from "./first-light-game";
import approvedText from "./recordings/v1.1-first-light/approved-table.jsonl?raw";
import {
  RECORDING_SETS,
  V11_META,
  compareRecording,
  decodeRecording,
  describeDifference,
} from "./replay-record";
import { FIRST_LIGHT_SCENARIOS, type ReplayScenario } from "./replay-scenarios";

// Heavy simulation suite: the 5 s default timeout is too tight under load.
vi.setConfig({ testTimeout: 60_000 });

/**
 * THE GAME WITH FIRST LIGHT THE USER APPROVED on 2026-12-31, at 60 and at 144 Hz ("defaults
 * approved, look ok"), bit for bit (12 D-37, plan 12-19). A later difference has to be explained,
 * never recorded over.
 *
 * One whole game belongs to it, `first-light-game`, at each of its render rates: Dawnwarden by its
 * own play, the catch that starts First Light, 16 jackpots at all four main shots, two saved balls
 * that start by themselves, the end on time, and a mission that starts afterwards
 * (`first-light-game.ts`). Each row has both balls, the state of the multiball, the mission, the
 * rank and First Light. Every element of the table and every value of `src/game/tuning.ts` is
 * stored beside it. New elements of the shipped table and new values are allowed; one that is
 * changed or missing fails and is named.
 *
 * The set plays the frozen list `V11_FULL_TABLE_SPEC` (11 D-34). A part that is added to the table
 * that ships does not reach this replay. When the frozen list changes, "the replay plays just the
 * approved elements" fails for an id, and "every approved element and rule value is still there"
 * for a place or a size.
 *
 * Not covered:
 * - What the seed lacks: two jackpots on one step, a mission completed at its raised value, and a
 *   lock that is lit during First Light.
 * - A tilt, a second First Light in one game, and what `main.ts` passes to `composeGame()`. No
 *   replay runs that file.
 * - Read from the stored file: there is no last chance. The mission after First Light is lost with
 *   its ball, so no mission runs out of time. The two saved balls are lost 2,410 and 4,151 steps
 *   after the start, so a save that ends a little before First Light does would give the same game.
 * - What is drawn and what is heard. The approval says nothing about the time of a frame either:
 *   see 12-MEASUREMENTS.md, "Play session".
 *
 * `multiball.table.test.ts` and `missions.test.ts` test the rules behind the first three points.
 * `replay-multiball.test.ts` compares the game with Double Dawn, without the rules of the finale.
 */

const NAME = "v1.1-first-light";
const FOLDER = `./recordings/${NAME}`;

const RECORDINGS = import.meta.glob<string>("./recordings/v1.1-first-light/*.txt", {
  query: "?raw",
  import: "default",
  eager: true,
});
const APPROVED = decodeApprovedTable(approvedText);

/**
 * The commit of the approved recording, and how many parts were stored with it (32 elements
 * and 92 values). The build that the user approved is 655a04c. The commits between the two changed
 * documents only. Another commit in a file means that it was made again (09-REVIEW IN-01).
 * `approved-table.jsonl` names no commit, so this file does not see a part that was changed in
 * the code and in that file alike. `git log` does. Neither constant changes when the table does.
 */
const RECORDED_AT = "7d881a8efa8eb27e355c4738746d5702227a549c";
const APPROVED_PARTS = 124;

const found = RECORDING_SETS.find((set) => set.name === NAME);
if (!found) throw new Error(`there is no set "${NAME}"`);
const SET = found;

const SCENARIOS: readonly ReplayScenario[] = SET.scenarios.map((name) => {
  const scenario = FIRST_LIGHT_SCENARIOS.find((s) => s.name === name);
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

  it("the replay plays just the approved elements, in the stored order", () => {
    const stored = [...APPROVED.parts.keys()].filter((name) => name.startsWith("element "));
    expect(SET.table.map((el) => `element ${el.id}`)).toEqual(stored);
  });
});

describe.skipIf(otherRadius)(
  `the replay equals the approved game with First Light bit for bit (skipped unless the ball radius is ${RECORDED_RADIUS_M} m)`,
  () => {
    const compared = { replays: 0, rows: 0 };
    afterAll(() => reportActivity("replay-first-light/replays", compared, ["replays", "rows"]));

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

    it("the approved game has the parts that D-37 asks for: the start, jackpots, a saved ball, the end on time and a mission after it", () => {
      const [scenario = missing()] = SCENARIOS;
      const { rows, counts } = playFirstLightGame(1000 / 60, V11_FIRST_LIGHT_SEED, {
        table: SET.table,
      });
      // The rows do not say which shot paid a jackpot, so the counts come from a game that is played
      // here. They are those of the recording, because it is the same game.
      const recording = decodeRecording(RECORDINGS[fileOf(scenario.name)] ?? "");
      const diff = compareRecording(recording, { columns: scenario.columns, rows });
      if (diff) expect.fail(describeDifference(scenario.name, 60, diff));
      expect(counts).toEqual({
        topRanks: 1,
        handLaunches: 1,
        firstLights: 1,
        leftOrbitJackpots: 1,
        rightOrbitJackpots: 2,
        targetJackpots: 3,
        saucerJackpots: 10,
        mainShots: 4,
        savedStarts: 2,
        endsOnTime: 1,
        missionsAfter: 1,
        gamesOver: 1,
        // What the seed lacks: see "Not covered".
        doubleJackpots: 0,
        raisedCompletions: 0,
        litLocks: 0,
      });
    });

    it("control: one jackpot of First Light with another value is found, by row and column", () => {
      const [scenario = missing()] = SCENARIOS;
      const pay = FirstLight.prototype.pay;
      // The last of the 16. It falls in the grace, so the comparison reaches that far too.
      vi.spyOn(FirstLight.prototype, "pay").mockImplementation(function (this: FirstLight) {
        const points = pay.call(this);
        return this.getJackpots() === 16 ? 40_000 : points;
      });
      const recording = decodeRecording(RECORDINGS[fileOf(scenario.name)] ?? "");
      const rows = scenario.run(1000 / 60, SET.table);
      const diff = compareRecording(recording, { columns: scenario.columns, rows });
      // The balls go the same way, so nothing but the score differs.
      expect(diff).toEqual({
        row: 21481,
        fields: [{ column: "score", expected: 2204500, actual: 2169500 }],
      });
    });
  },
);

describe.skipIf(otherRadius)(
  `the table of the approved game with First Light (skipped unless the ball radius is ${RECORDED_RADIUS_M} m)`,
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
        "replay-first-light/table",
        { elements: count("element"), values: count("value") },
        ["elements", "values"],
      );
    });
  },
);
