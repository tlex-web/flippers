import { describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { V1_META, compareRecording, describeDifference, encodeRecording } from "./replay-record";
import { REPLAY_SCENARIOS } from "./replay-scenarios";

/**
 * Writes the v1.0 recordings that do not exist yet. Only `npm run record:replays`
 * runs this file (`vitest.record.config.ts`); no ordinary test run includes it.
 *
 * It never overwrites: an existing recording is kept as it is, because the
 * recordings are the reference that later changes are judged against. A scenario
 * is written only after it gave the same rows at every one of its render rates.
 *
 * It also refuses to record on other packages or another ball than v1.0 had. It
 * cannot see a change to the game itself, so a run on later code with the old
 * packages would store new play as v1.0. To add a scenario, record it on commit
 * ec3f8e2, which has v1.0's packages and game and this recorder, and copy the
 * file over. The commit tagged v1.0 has no recorder.
 */

vi.setConfig({ testTimeout: 60_000 });

const FOLDER = "src/harness/recordings/v1.0";

/** The few `node:fs` calls used here, typed by hand: the project has no Node typings. */
interface FileSystem {
  existsSync(path: string): boolean;
  mkdirSync(path: string, options: { recursive: boolean }): void;
  readFileSync(path: string, encoding: "utf8"): string;
  writeFileSync(path: string, text: string, options: { flag: "wx" }): void;
}
interface ProcessLike {
  readonly version: string;
  getBuiltinModule(name: "node:fs"): FileSystem;
}

const proc = (globalThis as unknown as { process: ProcessLike }).process;
const fs = proc.getBuiltinModule("node:fs");

function installedVersion(name: string): string {
  const manifest = JSON.parse(fs.readFileSync(`node_modules/${name}/package.json`, "utf8")) as {
    version?: unknown;
  };
  if (typeof manifest.version !== "string") throw new Error(`no version for ${name}`);
  return manifest.version;
}

/** What this run would record on. Throws unless the packages and the ball are v1.0's. */
function v1Meta(): Record<string, string> {
  const meta = {
    planck: installedVersion("planck"),
    vite: installedVersion("vite"),
    ballRadius: String(BALL_RADIUS_M),
  };
  for (const key of ["planck", "vite", "ballRadius"] as const) {
    if (meta[key] !== V1_META[key]) {
      throw new Error(
        `refusing to record v1.0 play: ${key} is ${meta[key]}, v1.0 had ${V1_META[key]}`,
      );
    }
  }
  return { planck: meta.planck, vite: meta.vite, node: proc.version, ballRadius: meta.ballRadius };
}

describe("record the missing v1.0 replays", () => {
  for (const scenario of REPLAY_SCENARIOS) {
    it(scenario.name, () => {
      const path = `${FOLDER}/${scenario.name}.txt`;
      if (fs.existsSync(path)) {
        console.log(`kept ${scenario.name}`);
        return;
      }
      const meta = v1Meta();
      const { columns } = scenario;
      const [firstHz, ...otherHz] = scenario.cadences;
      if (firstHz === undefined) throw new Error(`${scenario.name} has no cadence`);
      const rows = scenario.run(1000 / firstHz);
      for (const hz of otherHz) {
        const diff = compareRecording(
          { columns, rows },
          { columns, rows: scenario.run(1000 / hz) },
        );
        expect(diff && describeDifference(scenario.name, hz, diff)).toBeNull();
      }
      const text = encodeRecording({
        scenario: scenario.name,
        meta,
        columns,
        rows,
      });
      fs.mkdirSync(FOLDER, { recursive: true });
      fs.writeFileSync(path, text, { flag: "wx" });
      console.log(`wrote ${scenario.name}`);
    });
  }
});
