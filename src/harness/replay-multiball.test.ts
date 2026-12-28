import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

import { GameSession } from "../game/game-session";
import { JACKPOT_POINTS, JACKPOT_STEP_POINTS } from "../game/tuning";
import { BALL_RADIUS_M } from "../physics/constants";
import { TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { changedParts, decodeApprovedTable, tableParts } from "./approved-table";
import approvedText from "./recordings/v1.1-multiball/approved-table.jsonl?raw";
import {
  RECORDING_SETS,
  V11_META,
  compareRecording,
  decodeRecording,
  describeDifference,
} from "./replay-record";
import { MULTIBALL_SCENARIOS, type ReplayScenario } from "./replay-scenarios";

// Heavy simulation suite: the 5 s default timeout is too tight under load.
vi.setConfig({ testTimeout: 30_000 });

/**
 * THE GAME WITH TWO BALLS THE USER APPROVED on 2026-12-28, at 60 and at 144 Hz ("approved 60 and
 * 144, looks good"), bit for bit (11 D-35, plan 11-21). A later difference has to be explained,
 * never recorded over.
 *
 * One whole game belongs to it, `multiball-game`, at each of its render rates: a lock, Double Dawn,
 * a hit of two balls, four saved balls that start by themselves, four jackpots, and the turn that
 * goes on with one ball (`multiball-game.ts`). Each row has both balls, the state of the multiball,
 * the running mission and the rank. Every element of the table and every value of
 * `src/game/tuning.ts` is stored beside it. New elements of the shipped table and new values are
 * allowed; one that is changed or missing fails and is named.
 *
 * The set plays the frozen list `V11_FULL_TABLE_SPEC` (11 D-34). A part that is added to the table
 * that ships does not reach this replay. When the frozen list changes, "the replay plays just the
 * approved elements" fails for an id, and "every approved element and rule value is still there"
 * for a place or a size.
 *
 * Not covered:
 * - A tilt in multiball or with a locked ball, a second lock, which two cleared banks light, and
 *   what `main.ts` passes to `composeGame()`. No replay runs that file.
 * - Read from the stored file: the jackpot is not lit when Double Dawn ends, so there is no last
 *   chance. Of three missions one is completed, during Double Dawn, and two end with their ball.
 *   There is no last second, no grace and no time-out, and the rank ends at 3.
 * - Tried with broken rules (11-18-SUMMARY.md): a save that is one step shorter, and which of two
 *   balls on each other starts first, give the same game. `multiball.test.ts` and
 *   `multiball.table.test.ts` test the rules.
 * - What is drawn and what is heard.
 *
 * `replay-missions.test.ts` compares the same table with one ball.
 */

const NAME = "v1.1-multiball";
const FOLDER = `./recordings/${NAME}`;

const RECORDINGS = import.meta.glob<string>("./recordings/v1.1-multiball/*.txt", {
  query: "?raw",
  import: "default",
  eager: true,
});
const APPROVED = decodeApprovedTable(approvedText);

/**
 * The commit of the approved recording, and how many parts were stored with it (32 elements
 * and 87 values). Another commit in a file means that it was made again (09-REVIEW IN-01).
 * `approved-table.jsonl` names no commit, so this file does not see a part that was changed in
 * the code and in that file alike. `git log` does. Neither constant changes when the table does.
 */
const RECORDED_AT = "ac02a28db29e71fbcdb559940186566fb1e005b1";
const APPROVED_PARTS = 119;

const found = RECORDING_SETS.find((set) => set.name === NAME);
if (!found) throw new Error(`there is no set "${NAME}"`);
const SET = found;

const SCENARIOS: readonly ReplayScenario[] = SET.scenarios.map((name) => {
  const scenario = MULTIBALL_SCENARIOS.find((s) => s.name === name);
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
  `the replay equals the approved game with two balls bit for bit (skipped unless the ball radius is ${RECORDED_RADIUS_M} m)`,
  () => {
    const compared = { replays: 0, rows: 0 };
    afterAll(() => reportActivity("replay-multiball/replays", compared, ["replays", "rows"]));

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

    it("control: a second jackpot that pays no more than the first is found, by row and column", () => {
      const [scenario = missing()] = SCENARIOS;
      const engine = GameSession.prototype;
      const award = engine.award;
      const second = JACKPOT_POINTS + JACKPOT_STEP_POINTS;
      vi.spyOn(engine, "award").mockImplementation(function (this: GameSession, points) {
        award.call(this, points === second ? JACKPOT_POINTS : points);
      });
      const recording = decodeRecording(RECORDINGS[fileOf(scenario.name)] ?? "");
      const rows = scenario.run(1000 / 60, SET.table);
      const diff = compareRecording(recording, { columns: scenario.columns, rows });
      // The step of the second jackpot. The balls go the same way, so nothing but the score differs.
      expect(diff).toEqual({
        row: 3950,
        fields: [{ column: "score", expected: 239700, actual: 219700 }],
      });
    });
  },
);

describe.skipIf(otherRadius)(
  `the table of the approved game with two balls (skipped unless the ball radius is ${RECORDED_RADIUS_M} m)`,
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
        "replay-multiball/table",
        { elements: count("element"), values: count("value") },
        ["elements", "values"],
      );
    });
  },
);
