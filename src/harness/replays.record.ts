import { describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { encodeApprovedTable, tableParts } from "./approved-table";
import {
  V11_META,
  compareRecording,
  describeDifference,
  encodeRecording,
  openRecordingSet,
} from "./replay-record";
import { REPLAY_SCENARIOS, TARGET_SCENARIOS } from "./replay-scenarios";

/**
 * Writes one set of recordings and the table they were made on (`approved-table.ts`), as
 * far as its files do not exist yet. Only `npm run record:replays` runs this file
 * (`vitest.record.config.ts`); no ordinary test run includes it.
 *
 * `REPLAY_SET` names the set (`RECORDING_SETS`, 09 D-28). Without a name, with an unknown
 * one or with a closed set the run ends before it touches a file.
 *
 * Record a set once, from a clean checkout, after the user has approved the table by
 * playing it. This file cannot check that. It does refuse other packages or another ball
 * than `V11_META` names.
 *
 * It never overwrites: an existing file is kept as it is, because these files are
 * the reference that later changes are judged against. A scenario is written only
 * after it gave the same rows at every one of its render rates.
 *
 * A trial run writes to the folder named in `REPLAY_TRIAL_FOLDER` instead. That
 * folder must lie outside the repo, so a trial can never leave a recording here:
 *
 *   REPLAY_SET=v1.1-targets REPLAY_TRIAL_FOLDER=<folder> npm run record:replays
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

/** What this run records. Throws unless `REPLAY_SET` names an open set. */
const SET = openRecordingSet(proc.env.REPLAY_SET);

/** Where this run writes. Throws when a trial folder lies in the repo (Vitest runs at its root). */
function targetFolder(): string {
  const trial = proc.env.REPLAY_TRIAL_FOLDER;
  if (trial === undefined) return SET.folder;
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

/** What this run would record on. Throws unless the packages and the ball are `V11_META`'s. */
function recordedOn(): Record<string, string> {
  const meta = {
    planck: installedVersion("planck"),
    vite: installedVersion("vite"),
    ballRadius: String(BALL_RADIUS_M),
  };
  for (const key of ["planck", "vite", "ballRadius"] as const) {
    if (meta[key] !== V11_META[key]) {
      throw new Error(
        `refusing to record ${SET.name}: ${key} is ${meta[key]}, expected ${V11_META[key]}`,
      );
    }
  }
  return { planck: meta.planck, vite: meta.vite, node: proc.version, ballRadius: meta.ballRadius };
}

describe(`record the missing replays of ${SET.name}`, () => {
  for (const name of SET.scenarios) {
    it(name, () => {
      const scenario = [...REPLAY_SCENARIOS, ...TARGET_SCENARIOS].find((s) => s.name === name);
      if (!scenario) throw new Error(`${SET.name}: there is no scenario "${name}"`);
      const path = `${FOLDER}/${scenario.name}.txt`;
      if (fs.existsSync(path)) {
        console.log(`kept ${scenario.name}`);
        return;
      }
      const meta = recordedOn();
      const { columns } = scenario;
      const [firstHz, ...otherHz] = scenario.cadences;
      if (firstHz === undefined) throw new Error(`${scenario.name} has no cadence`);
      const rows = scenario.run(1000 / firstHz, SET.table);
      for (const hz of otherHz) {
        const diff = compareRecording(
          { columns, rows },
          { columns, rows: scenario.run(1000 / hz, SET.table) },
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

describe(`store the table of ${SET.name} if it is missing`, () => {
  it("elements and rule values", () => {
    const path = `${FOLDER}/approved-table.jsonl`;
    if (fs.existsSync(path)) {
      console.log("kept approved-table");
      return;
    }
    recordedOn();
    const text = encodeApprovedTable({ ballRadius: BALL_RADIUS_M, parts: tableParts(SET.table) });
    fs.mkdirSync(FOLDER, { recursive: true });
    fs.writeFileSync(path, text, { flag: "wx" });
    console.log(`wrote ${path}`);
  });
});
