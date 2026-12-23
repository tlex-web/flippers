import { describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { compareRecording, describeDifference, encodeRecording } from "./replay-record";
import { REPLAY_SCENARIOS } from "./replay-scenarios";

/**
 * Writes the v1.0 recordings that do not exist yet. Only `npm run record:replays`
 * runs this file (`vitest.record.config.ts`); no ordinary test run includes it.
 *
 * It never overwrites: an existing recording is kept as it is, because the
 * recordings are the reference that later changes are judged against. A scenario
 * is written only after it gave the same rows at every one of its render rates.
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

describe("record the missing v1.0 replays", () => {
  for (const scenario of REPLAY_SCENARIOS) {
    it(scenario.name, () => {
      const path = `${FOLDER}/${scenario.name}.txt`;
      if (fs.existsSync(path)) {
        console.log(`kept ${scenario.name}`);
        return;
      }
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
        meta: {
          planck: installedVersion("planck"),
          vite: installedVersion("vite"),
          node: proc.version,
          ballRadius: String(BALL_RADIUS_M),
        },
        columns,
        rows,
      });
      fs.mkdirSync(FOLDER, { recursive: true });
      fs.writeFileSync(path, text, { flag: "wx" });
      console.log(`wrote ${scenario.name}`);
    });
  }
});
