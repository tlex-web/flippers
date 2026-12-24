import { afterAll, describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { reportActivity } from "./activity";
import { V11_META, compareRecording, decodeRecording, describeDifference } from "./replay-record";
import { REPLAY_SCENARIOS } from "./replay-scenarios";

// Heavy simulation suite: the 5 s default timeout is too tight under load.
vi.setConfig({ testTimeout: 30_000 });

/**
 * Nine replays on the table the user approved on 2026-12-24, bit for bit (plan 08-18).
 *
 * The determinism suites compare 60, 120 and 144 Hz with each other, so a change
 * that moved all three together would pass them. This suite compares each one with
 * the doubles that the approved table produced: the 0.10 m ball, on Planck 1.5.1
 * and Vite 8.4.5, recorded from a clean checkout of the build the user played.
 *
 * A pass proves that the recorded balls still take the same paths, and nothing about
 * the places they do not reach. With the upper-left bumper 5 cm further right, or the
 * right orbit guide moved by 3 cm, every replay still passes. That is why
 * `approved-table.test.ts` compares every part and rule value. A new target shows here
 * only when a recorded ball reaches it.
 *
 * A failure here means that the game no longer plays like that table. From Phase 9
 * on such a difference has to be explained. Never record over it to make it pass.
 */

const RECORDINGS = import.meta.glob<string>("./recordings/v1.1/*.txt", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** The ball radius the recordings were made at. */
const RECORDED_RADIUS_M = Number(V11_META.ballRadius);
const otherRadius = BALL_RADIUS_M !== RECORDED_RADIUS_M;

/**
 * The `playedBalls` header of a scenario. Some scenarios play the table's ball, and
 * at another radius the recordings still name the one they were made with.
 */
const recordedBalls = (balls: readonly number[]): string =>
  balls.map((r) => (r === BALL_RADIUS_M ? RECORDED_RADIUS_M : r)).join(" ") || "none";

const fileOf = (name: string): string => `./recordings/v1.1/${name}.txt`;

describe("the v1.1 recordings", () => {
  it("there is exactly one recording per scenario, with the packages and balls of v1.1", () => {
    expect(Object.keys(RECORDINGS).sort()).toEqual(
      REPLAY_SCENARIOS.map((s) => fileOf(s.name)).sort(),
    );
    for (const { name, balls } of REPLAY_SCENARIOS) {
      const recording = decodeRecording(RECORDINGS[fileOf(name)] ?? "");
      expect(recording.scenario).toBe(name);
      expect(recording.meta, name).toMatchObject({
        ...V11_META,
        playedBalls: recordedBalls(balls),
      });
    }
  });
});

if (otherRadius) {
  console.log(
    `v1.1 replays skipped: the ball radius is ${BALL_RADIUS_M} m, recorded at ${RECORDED_RADIUS_M} m`,
  );
}

describe.skipIf(otherRadius)(
  `replays equal the approved table bit for bit (skipped unless the ball radius is ${RECORDED_RADIUS_M} m)`,
  () => {
    const compared = { replays: 0, rows: 0 };

    // The printed ball is the table's. Some scenarios play others (`balls`).
    afterAll(() => reportActivity("replay-v11", compared, ["replays", "rows"]));

    for (const scenario of REPLAY_SCENARIOS) {
      for (const hz of scenario.cadences) {
        it(`${scenario.name} at ${hz} Hz`, () => {
          const text = RECORDINGS[fileOf(scenario.name)];
          if (text === undefined) throw new Error(`no v1.1 recording of ${scenario.name}`);
          const recording = decodeRecording(text);
          const diff = compareRecording(recording, {
            columns: scenario.columns,
            rows: scenario.run(1000 / hz),
          });
          compared.replays++;
          compared.rows += recording.rows.length;
          if (diff) expect.fail(describeDifference(scenario.name, hz, diff));
        });
      }
    }
  },
);
