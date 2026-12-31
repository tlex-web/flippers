import { afterAll, describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { encodeApprovedTable, requireSameTable, tableParts } from "./approved-table";
import {
  V11_META,
  compareRecording,
  describeDifference,
  encodeRecording,
  filesOfOtherCommits,
  openRecordingSet,
  recordingSetFiles,
  requireSameRecording,
  type Recording,
} from "./replay-record";
import {
  FIRST_LIGHT_SCENARIOS,
  MISSION_SCENARIOS,
  MULTIBALL_SCENARIOS,
  REPLAY_SCENARIOS,
  TARGET_SCENARIOS,
} from "./replay-scenarios";

/**
 * Writes one set of recordings and the table they were made on (`approved-table.ts`), as
 * far as its files do not exist yet. Only `npm run record:replays` runs this file
 * (`vitest.record.config.ts`); no ordinary test run includes it.
 *
 * `REPLAY_SET` names the set (`RECORDING_SETS`, 09 D-28). Without a name, with an unknown
 * one or with a closed set the run ends before it touches a file.
 *
 * Record a set once, after the user has approved the table by playing it. This file cannot
 * check that. It does refuse other packages or another ball than `V11_META` names, and a
 * tree in which something that decides a recording is not committed (`DECIDES`, R2-IN-05).
 * Each recording names the commit it was made on.
 *
 * It never overwrites: an existing file is kept as it is, because these files are
 * the reference that later changes are judged against. A scenario is written only
 * after it gave the same rows at every one of its render rates. A kept file is read and
 * compared with a fresh run, and the run fails when it is cut off, cannot be read or
 * differs (R1-IN-13). At the end the folder must hold every file of the set and no other
 * (R2-IN-04), also after a run filtered with `-t`. Such a run compares only what it plays,
 * so the last run before the commit has to be one without a filter: when that ends without
 * an error, the set is whole, of one state and of one commit. A filter that matches nothing
 * plays nothing and checks nothing.
 *
 * A run that goes on after another commit, even one that touched only documents, fails at
 * the end and names the files of the earlier commit (09-REVIEW IN-04). Delete those that are
 * not in the repo yet and run it again.
 *
 * A trial run writes to the folder named in `REPLAY_TRIAL_FOLDER` instead. That
 * folder must lie outside the repo, so a trial can never leave a recording here. Links are
 * followed before that is checked. A trial may play a changed tree, and its files say so:
 *
 *   REPLAY_SET=<set> REPLAY_TRIAL_FOLDER=<folder> npm run record:replays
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
  readdirSync(path: string): string[];
  /** The path with every link followed. Throws when nothing is there. */
  readonly realpathSync: { native(path: string): string };
  writeFileSync(path: string, text: string, options: { flag: "wx" }): void;
}
interface ChildProcess {
  /** Runs a program without a shell. Throws when it cannot start or does not exit 0. */
  execFileSync(file: string, args: readonly string[], options: { encoding: "utf8" }): string;
}
interface Paths {
  readonly sep: string;
  dirname(path: string): string;
  isAbsolute(path: string): boolean;
  relative(from: string, to: string): string;
  resolve(path: string): string;
}
interface ProcessLike {
  readonly version: string;
  readonly env: Readonly<Record<string, string | undefined>>;
  getBuiltinModule(name: "node:child_process"): ChildProcess;
  getBuiltinModule(name: "node:fs"): FileSystem;
  getBuiltinModule(name: "node:path"): Paths;
}

const proc = (globalThis as unknown as { process: ProcessLike }).process;
const fs = proc.getBuiltinModule("node:fs");
const paths = proc.getBuiltinModule("node:path");
const { execFileSync } = proc.getBuiltinModule("node:child_process");

/** What this run records. Throws unless `REPLAY_SET` names an open set. */
const SET = openRecordingSet(proc.env.REPLAY_SET);

/** Where `path` really lies: the links of the part of it that exists are followed. */
function realPath(path: string): string {
  const full = paths.resolve(path);
  let known = full;
  while (!fs.existsSync(known) && paths.dirname(known) !== known) known = paths.dirname(known);
  return fs.realpathSync.native(known) + full.slice(known.length);
}

/** Throw when a trial would write into the repo (Vitest runs at its root), links followed. */
function refuseTrialInRepo(folder: string): void {
  if (folder === SET.folder) return;
  const real = realPath(folder);
  const fromRepo = paths.relative(realPath("."), real);
  // Another drive has no relative path on Windows, so `relative` returns an absolute one.
  if (!paths.isAbsolute(fromRepo) && fromRepo.split(paths.sep)[0] !== "..") {
    throw new Error(`REPLAY_TRIAL_FOLDER must lie outside the repo, "${folder}" is ${real}`);
  }
}

/** Where this run writes: the folder of the set, or that of a trial. */
const FOLDER =
  proc.env.REPLAY_TRIAL_FOLDER === undefined
    ? SET.folder
    : paths.resolve(proc.env.REPLAY_TRIAL_FOLDER);
refuseTrialInRepo(FOLDER);

/** What decides a recording, as git paths. The set's own folder is written by this run. */
const DECIDES: readonly string[] = [
  "src",
  `:(exclude)${SET.folder}`,
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  ":(glob)vite*.config.ts",
];

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trimEnd();
}

/** The commit this run plays. Throws when `DECIDES` holds a change, unless this is a trial. */
function playedCommit(): string {
  const commit = git("rev-parse", "HEAD");
  const changed = git("status", "--porcelain", "--untracked-files=all", "--", ...DECIDES);
  if (changed === "") return commit;
  if (FOLDER !== SET.folder) return `${commit} and changes`;
  throw new Error(`refusing to record ${SET.name}: not committed:\n${changed}`);
}
const COMMIT = playedCommit();

/** Write a new file in the folder. Never opens one that exists. */
function writeNew(path: string, text: string): void {
  fs.mkdirSync(FOLDER, { recursive: true });
  // Again, now that the folder is there: a link to nothing could not be followed before.
  refuseTrialInRepo(FOLDER);
  fs.writeFileSync(path, text, { flag: "wx" });
  console.log(`wrote ${path}`);
}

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

/** Every file of a whole set, by name. */
const SET_FILES: readonly string[] = recordingSetFiles(SET);

// Outside every `describe`, so that it runs after a filtered run too (R2-IN-04).
afterAll(() => {
  const there = fs.existsSync(FOLDER) ? fs.readdirSync(FOLDER) : [];
  const missing = SET_FILES.filter((file) => !there.includes(file));
  const strange = there.filter((file) => !SET_FILES.includes(file));
  const recordings = there.filter((file) => file.endsWith(".txt") && SET_FILES.includes(file));
  const others = filesOfOtherCommits(
    new Map(recordings.map((file) => [file, fs.readFileSync(`${FOLDER}/${file}`, "utf8")])),
    COMMIT,
  );
  const faults: string[] = [];
  if (missing.length > 0 || strange.length > 0) {
    faults.push(
      `${SET.name} is not whole in ${FOLDER}: missing ${missing.join(", ") || "none"}, ` +
        `not of the set ${strange.join(", ") || "none"}`,
    );
  }
  if (others.length > 0) {
    faults.push(
      `${SET.name} names more than one commit in ${FOLDER}: delete ${others.join(", ")} ` +
        `and record again, this run played ${COMMIT}`,
    );
  }
  if (faults.length > 0) throw new Error(faults.join("\n"));
});

/** Every scenario there is, looked up by name. */
const SCENARIOS = [
  ...REPLAY_SCENARIOS,
  ...TARGET_SCENARIOS,
  ...MISSION_SCENARIOS,
  ...MULTIBALL_SCENARIOS,
  ...FIRST_LIGHT_SCENARIOS,
];

describe(`record the missing replays of ${SET.name} and check the others`, () => {
  for (const name of SET.scenarios) {
    it(name, () => {
      const scenario = SCENARIOS.find((s) => s.name === name);
      if (!scenario) throw new Error(`${SET.name}: there is no scenario "${name}"`);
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
      const fresh: Recording = {
        scenario: scenario.name,
        // `ballRadius` is the ball of the table; some scenarios play another one.
        // `commit` is left out when a kept file is compared: a later run has another one.
        meta: { ...meta, commit: COMMIT, playedBalls: scenario.balls.join(" ") || "none" },
        columns,
        rows,
      };
      const path = `${FOLDER}/${scenario.name}.txt`;
      if (fs.existsSync(path)) {
        requireSameRecording(fs.readFileSync(path, "utf8"), fresh, firstHz);
        console.log(`kept ${scenario.name}, the same as a fresh run`);
        return;
      }
      writeNew(path, encodeRecording(fresh));
    });
  }
});

describe(`store the table of ${SET.name} if it is missing, or check it`, () => {
  it("elements and rule values", () => {
    recordedOn();
    const table = { ballRadius: BALL_RADIUS_M, parts: tableParts(SET.table) };
    const path = `${FOLDER}/approved-table.jsonl`;
    if (fs.existsSync(path)) {
      requireSameTable(fs.readFileSync(path, "utf8"), table);
      console.log("kept approved-table, the same as today's");
      return;
    }
    writeNew(path, encodeApprovedTable(table));
  });
});
