import { describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { compareRecording, decodeRecording, describeDifference } from "./replay-record";
import { REPLAY_SCENARIOS } from "./replay-scenarios";

// Heavy simulation suite: the 5 s default timeout is too tight under load.
vi.setConfig({ testTimeout: 30_000 });

/**
 * v1.0 play, bit for bit (MAINT-01/MAINT-02, plan 07-01).
 *
 * The determinism suites compare 60, 120 and 144 Hz with each other, so a change
 * that moved all three together would pass them. This suite compares each one with
 * the doubles v1.0 produced, recorded on Planck 1.5.0 and Vite 8.1.4 before any
 * package or game source changed.
 *
 * A failure here means the game no longer plays like v1.0. Never regenerate a
 * recording to make it pass: show the difference and decide.
 */

const RECORDINGS = import.meta.glob<string>("./recordings/v1.0/*.txt", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** The ball radius the recordings were made at. */
const RECORDED_RADIUS_M = 0.2;
const otherRadius = BALL_RADIUS_M !== RECORDED_RADIUS_M;

const fileOf = (name: string): string => `./recordings/v1.0/${name}.txt`;

describe("the v1.0 recordings", () => {
  it("there is exactly one recording per scenario, made on the v1.0 packages", () => {
    expect(Object.keys(RECORDINGS).sort()).toEqual(
      REPLAY_SCENARIOS.map((s) => fileOf(s.name)).sort(),
    );
    for (const [file, text] of Object.entries(RECORDINGS)) {
      const recording = decodeRecording(text);
      expect(fileOf(recording.scenario)).toBe(file);
      expect(recording.meta, file).toMatchObject({
        planck: "1.5.0",
        vite: "8.1.4",
        ballRadius: String(RECORDED_RADIUS_M),
      });
    }
  });
});

if (otherRadius) {
  console.log(
    `v1.0 replays skipped: the ball radius is ${BALL_RADIUS_M} m, recorded at ${RECORDED_RADIUS_M} m`,
  );
}

describe.skipIf(otherRadius)(
  `replays equal v1.0 bit for bit (skipped unless the ball radius is ${RECORDED_RADIUS_M} m)`,
  () => {
    for (const scenario of REPLAY_SCENARIOS) {
      for (const hz of scenario.cadences) {
        it(`${scenario.name} at ${hz} Hz`, () => {
          const text = RECORDINGS[fileOf(scenario.name)];
          if (text === undefined) throw new Error(`no v1.0 recording of ${scenario.name}`);
          const diff = compareRecording(decodeRecording(text), {
            columns: scenario.columns,
            rows: scenario.run(1000 / hz),
          });
          if (diff) expect.fail(describeDifference(scenario.name, hz, diff));
        });
      }
    }
  },
);
