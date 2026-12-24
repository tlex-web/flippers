import { describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { encodeApprovedTable, tableParts } from "./approved-table";
import { V11_META, compareRecording, describeDifference, encodeRecording } from "./replay-record";
import { REPLAY_SCENARIOS } from "./replay-scenarios";

/**
 * Writes the v1.1 recordings and the approved table (`approved-table.ts`) if they do
 * not exist yet. Only `npm run record:replays` runs this file
 * (`vitest.record.config.ts`); no ordinary test run includes it.
 *
 * It never overwrites: an existing file is kept as it is, because these files are
 * the reference that later changes are judged against. A scenario is written only
 * after it gave the same rows at every one of its render rates.
 *
 * It also refuses to record on other packages or another ball than v1.1 has. It
 * cannot see a change to the game itself, so record only a table that the user has
 * approved, once, from a clean checkout.
 *
 * A trial run writes to the folder named in `REPLAY_TRIAL_FOLDER` instead. That
 * folder must lie outside the repo, so a trial can never leave a recording here.
 *
 * The v1.0 set in `recordings/v1.0` is never written by this file. To replay it,
 * check out commit ec3f8e2 with its own packages (`npm ci`) and run its
 * `src/harness/replay-v1.test.ts`. The commit tagged v1.0 has no recordings.
 */

vi.setConfig({ testTimeout: 60_000 });

/** The few Node calls used here, typed by hand: the project has no Node typings. */
interface FileSystem {
  existsSync(path: string): boolean;
  mkdirSync(path: string, options: { recursive: boolean }): void;
  readFileSync(path: string, encoding: "utf8"): string;
  writeFileSync(path: string, text: string, options: { flag: "wx" }): void;
}
interface Paths {
  readonly sep: string;
  isAbsolute(path: string): boolean;
  relative(from: string, to: string): string;
  resolve(path: string): string;
}
interface ProcessLike {
  readonly version: string;
  readonly env: Readonly<Record<string, string | undefined>>;
  getBuiltinModule(name: "node:fs"): FileSystem;
  getBuiltinModule(name: "node:path"): Paths;
}

const proc = (globalThis as unknown as { process: ProcessLike }).process;
const fs = proc.getBuiltinModule("node:fs");
const paths = proc.getBuiltinModule("node:path");

/** Where this run writes. Throws when a trial folder lies in the repo (Vitest runs at its root). */
function targetFolder(): string {
  const trial = proc.env.REPLAY_TRIAL_FOLDER;
  if (trial === undefined) return "src/harness/recordings/v1.1";
  const folder = paths.resolve(trial);
  const fromRepo = paths.relative(paths.resolve("."), folder);
  // Another drive has no relative path on Windows, so `relative` returns an absolute one.
  if (!paths.isAbsolute(fromRepo) && fromRepo.split(paths.sep)[0] !== "..") {
    throw new Error(`REPLAY_TRIAL_FOLDER must lie outside the repo, got "${trial}"`);
  }
  return folder;
}

const FOLDER = targetFolder();

function installedVersion(name: string): string {
  const manifest = JSON.parse(fs.readFileSync(`node_modules/${name}/package.json`, "utf8")) as {
    version?: unknown;
  };
  if (typeof manifest.version !== "string") throw new Error(`no version for ${name}`);
  return manifest.version;
}

/** What this run would record on. Throws unless the packages and the ball are v1.1's. */
function v11Meta(): Record<string, string> {
  const meta = {
    planck: installedVersion("planck"),
    vite: installedVersion("vite"),
    ballRadius: String(BALL_RADIUS_M),
  };
  for (const key of ["planck", "vite", "ballRadius"] as const) {
    if (meta[key] !== V11_META[key]) {
      throw new Error(
        `refusing to record v1.1 play: ${key} is ${meta[key]}, v1.1 has ${V11_META[key]}`,
      );
    }
  }
  return { planck: meta.planck, vite: meta.vite, node: proc.version, ballRadius: meta.ballRadius };
}

describe("record the missing v1.1 replays", () => {
  for (const scenario of REPLAY_SCENARIOS) {
    it(scenario.name, () => {
      const path = `${FOLDER}/${scenario.name}.txt`;
      if (fs.existsSync(path)) {
        console.log(`kept ${scenario.name}`);
        return;
      }
      const meta = v11Meta();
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
        // `ballRadius` is the ball of the table; some scenarios play another one.
        meta: { ...meta, playedBalls: scenario.balls.join(" ") || "none" },
        columns,
        rows,
      });
      fs.mkdirSync(FOLDER, { recursive: true });
      fs.writeFileSync(path, text, { flag: "wx" });
      console.log(`wrote ${path}`);
    });
  }
});

describe("store the approved table if it is missing", () => {
  it("elements and rule values", () => {
    const path = `${FOLDER}/approved-table.jsonl`;
    if (fs.existsSync(path)) {
      console.log("kept approved-table");
      return;
    }
    v11Meta();
    const text = encodeApprovedTable({ ballRadius: BALL_RADIUS_M, parts: tableParts() });
    fs.mkdirSync(FOLDER, { recursive: true });
    fs.writeFileSync(path, text, { flag: "wx" });
    console.log(`wrote ${path}`);
  });
});
