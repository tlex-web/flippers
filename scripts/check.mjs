// `npm run check`: every check of this project behind one exit code (plan 07-01).
//
//   npm run check                      typecheck, lint, format, soak, then test
//   npm run check -- --build           the same, plus build and dev-server
//   npm run check -- --sizes           the same, plus the whole-table checks at 0.12, 0.10 (ships) and 0.09 m
//   npm run check -- --only lint,test  just the named checks (not with --build or --sizes)
//
// Two switches prove that the runner cannot hide a failure. Each must exit 1:
//   --with-failing-check   adds a check that exits 3
//   --with-skipped-tests   adds a Vitest run that skips all but one test of its file
//
// The soak and test checks also fail when one of their gates or probes printed no
// `[activity]` line (src/harness/activity.ts): a gate that says nothing may have
// checked nothing. A size check also fails when its ball had another size than the
// one asked for.
//
// Some goals may be missed on record (src/harness/target-records.ts). The size and
// test checks fail when the probe did not judge such a goal, and their result line
// names every goal that was missed or accepted, also when they pass.
//
// The checks of one stage run side by side, and a stage starts when the one before
// it has ended, whether it passed or not. Three size checks beside the gates would
// need more than 16 cores, so they have stage 2 to themselves. The unit suite uses
// every core and times out next to other work, so it runs alone in stage 3.

import { spawn } from "node:child_process";
import { createServer as createTcpServer } from "node:net";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";

import { modesSettingInFiles } from "./env-files.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SELF = fileURLToPath(import.meta.url);

const VITEST = ["node_modules/vitest/vitest.mjs", "run", "--reporter=default"];

/** One test of ball-radius.test.ts: `-t` on it skips the others in that file. */
const DEFAULT_SIZE_TEST = "gives exactly 0.1 m when the setting is absent";

/**
 * The ball radii the user chose from in Phase 8, as the names of the size checks
 * spell them. 0.10 is the one that ships.
 */
const CANDIDATE_SIZES = ["0.12", "0.10", "0.09"];
const SIZE_NOTE = `The size checks judge the whole table at the size that ships (0.10) and at the two that do not (0.12 and 0.09). The full unit suite runs at the shipped size only. At the other two some of its tests fail, because their seeds, places and times belong to the 0.10 m ball: 6 at 0.09 m and 10 at 0.12 m on 2026-12-24, named in 09-REVIEW-LEDGER.md. By hand: VITE_BALL_RADIUS_M=0.12 npx vitest run`;

/** What a size check runs: everything that judges the table, and one played ball. */
const SIZE_FILES = [
  "src/sandbox/ball-size.test.ts",
  "src/harness/table-gaps.test.ts",
  "src/harness/trap-sweep.test.ts",
  "src/harness/root-shot.test.ts",
  "src/harness/root-shot-controls.test.ts",
  "src/harness/sling-pinch.test.ts",
  "src/harness/pads.test.ts",
  "src/table/table-world.test.ts",
];

/** The parts of the root-shot probe at every size, which are played in two files (09-24). */
const ROOT_SHOT_PARTS = [
  "root-shot/table",
  "root-shot/no-sling",
  "root-shot/pre-trim",
  "root-shot/blind",
];

/** The goals that the root-shot probe judges, one `[target]` line each. */
const GOALS = ["root-share", "cross-shots"];

/**
 * Each check is Node running the tool's own entry file, with no shell, so it
 * behaves the same in Git Bash and PowerShell. `vitest: true` applies the two
 * extra rules of `vitestProblems`; `activity` names who must report activity, and
 * `goals` which goals must be judged. A name with a `/` is a full label. The gates that are
 * played in parts name each part, so one that is missing is noticed (09-24), and so do the
 * cases that test a part of Phase 9 (R1-IN-12).
 * `mode` is the Vite mode the tool runs in, which decides the env files it reads.
 * `optional` is the switch that adds the check; `ballRadius` is the ball it plays.
 */
const CHECKS = {
  typecheck: { stage: 1, args: ["node_modules/typescript/bin/tsc", "--noEmit"] },
  lint: { stage: 1, args: ["node_modules/eslint/bin/eslint.js", "."] },
  format: { stage: 1, args: ["node_modules/prettier/bin/prettier.cjs", "--check", "."] },
  soak: {
    stage: 1,
    vitest: true,
    mode: "test",
    args: [...VITEST, "--config", "vitest.gate.config.ts", "--testTimeout=900000"],
    activity: [
      "soak",
      "table-soak",
      "table-soak-down",
      "flipper-tunnel",
      "reactive-table-soak",
      "reactive-table-soak-down",
      "drain-bot/a",
      "drain-bot/b",
      "save-post/a",
      "save-post/b",
      "bank-down/a-drain-bot",
      "bank-down/b-drain-bot",
      "bank-down/a-save-post",
      "bank-down/b-save-post",
      "saucer-bot/a",
      "saucer-bot/b",
      "saucer-bot-down/a",
      "saucer-bot-down/b",
      "two-balls/a",
      "two-balls/b",
      "multiball-watchdog/a",
      "multiball-watchdog/b",
      "multiball-watchdog/c",
      "first-light-probe/a",
      "first-light-probe/b",
      // The players' own lines come from the judge over all their parts (mission-judge.ts).
      "mission-players/idle",
      "mission-players/idle/a",
      "mission-players/idle/b",
      "mission-players/bumpers",
      "mission-players/bumpers/a",
      "mission-players/bumpers/b",
      "mission-players/bumpers/c",
      "mission-players/bumpers/d",
      "mission-players/bumpers/e",
      "mission-players/aiming",
      "mission-players/aiming/a",
      "mission-players/aiming/b",
      "mission-players/aiming/c",
      "mission-players/aiming/d",
      "mission-players/aiming/e",
      "mission-players/saucer",
      "mission-players/saucer/a",
      "mission-players/saucer/b",
      "mission-players/saucer/c",
      "mission-players/saucer/d",
      "mission-players/saucer/e",
      "mission-players/saucer/f",
      "mission-players/saucer/g",
      "mission-players/saucer/h",
      "mission-players/saucer/i",
      "mission-players/saucer/j",
    ],
  },
  build: {
    stage: 1,
    optional: "--build",
    mode: "production",
    args: ["node_modules/vite/bin/vite.js", "build"],
  },
  "dev-server": {
    stage: 1,
    optional: "--build",
    mode: "development",
    args: [SELF, "--dev-server-probe"],
  },
  ...Object.fromEntries(
    CANDIDATE_SIZES.map((ballRadius) => [
      `size-${ballRadius}`,
      {
        stage: 2,
        optional: "--sizes",
        vitest: true,
        mode: "test",
        args: [...VITEST, "--maxWorkers=4", ...SIZE_FILES],
        activity: [
          "ball-size",
          "table-gaps",
          "trap-sweep",
          ...ROOT_SHOT_PARTS,
          "sling-pinch",
          "pads",
        ],
        goals: GOALS,
        ballRadius,
      },
    ]),
  ),
  test: {
    stage: 3,
    vitest: true,
    mode: "test",
    args: VITEST,
    activity: [
      "soak",
      "table-soak",
      "reactive-soak/green",
      "reactive-soak/bank",
      "reactive-soak/saucer",
      "drop-bank/flips",
      "drop-bank/random",
      "flipper-tunnel",
      "stability",
      "two-balls/unit",
      "multiball-watchdog/unit",
      "multiball-watchdog/unit-finale",
      "first-light-probe/unit",
      ...ROOT_SHOT_PARTS,
      "root-shot/down",
      "root-shot-v1",
      "sling-pinch",
      "ball-search",
      "ball-search/tilt-with-two",
      "ball-size",
      "table-gaps",
      "trap-sweep",
      "pads",
      "orbit-shots",
      "mission-shots",
      "plunge-guide",
      "saucer",
      "replay-v11",
      "replay-targets/replays",
      "replay-targets/table",
      "replay-missions/replays",
      "replay-missions/table",
      "replay-multiball/replays",
      "replay-multiball/table",
      "replay-first-light/replays",
      "replay-first-light/table",
      "full-table",
      "multiball-game",
      "first-light-game",
      "approved-table",
    ],
    goals: GOALS,
  },
};

const RED_CONTROL = { stage: 1, args: ["-e", "process.exit(3)"] };
const RED_SKIP = {
  stage: 1,
  vitest: true,
  mode: "test",
  args: [...VITEST, "src/physics/ball-radius.test.ts", "-t", DEFAULT_SIZE_TEST],
};

const BALL_SIZE = "VITE_BALL_RADIUS_M";

/**
 * Settings that change what a check tests: the ball size, the density, speed and seed of
 * the soak gates, and the cup and the number of balls of the saucer gates (09-18). They are
 * for running one gate by hand.
 */
const DROPPED =
  /^(VITE_BALL_RADIUS_M|(SOAK|TABLE_SOAK|REACTIVE_SOAK|FLIP04)_(DURATION|CASES|MAXSPEED|SEED)|SAUCER_BOT_(BALLS|Y|RADIUS|EJECT|JITTER))$/i;

/**
 * The caller's environment with the ball size this check asks for. Anything in
 * `DROPPED` that the caller's shell set is always dropped. A ball size in an env
 * file would still reach a check that asks for none, so `refuseBallSizeInFiles`
 * stops first.
 */
function childEnv(ballRadius) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (DROPPED.test(key)) delete env[key];
  }
  if (ballRadius !== undefined) env[BALL_SIZE] = ballRadius;
  return env;
}

/**
 * Throw when an env file that one of these checks would read sets the ball size.
 * A check with its own `ballRadius` is left out: `childEnv` passes that size
 * through the environment, which wins over any file.
 */
async function refuseBallSizeInFiles(checks) {
  const shipped = checks.filter((check) => check.ballRadius === undefined);
  const modes = [...new Set(shipped.map((check) => check.mode).filter(Boolean))];
  if (modes.length === 0) return;
  const { loadEnv } = await import("vite");
  const found = modesSettingInFiles(BALL_SIZE, modes, (mode) => loadEnv(mode, ROOT, "VITE_"));
  if (found.length > 0) {
    throw new Error(
      `an env file in the project folder sets ${BALL_SIZE} (Vite mode ${found.join(", ")}), so these checks would not play the shipped ball. Remove it there and run again`,
    );
  }
}

/**
 * Why a Vitest run fails even though it exited 0: `passWithNoTests` lets an empty
 * run through, and a skipped test proves nothing.
 */
function vitestProblems(output) {
  const summary = [...output.matchAll(/^\s*Tests\s+(.*)$/gm)].at(-1)?.[1] ?? "";
  const count = (word) => Number(new RegExp(`(\\d+) ${word}\\b`).exec(summary)?.[1] ?? 0);
  const problems = [];
  if (count("passed") === 0) problems.push("no passed tests");
  for (const word of ["skipped", "todo"]) {
    const n = count(word);
    if (n > 0) problems.push(`${n} ${word} test${n === 1 ? "" : "s"}`);
  }
  return problems;
}

/** The `[activity]` lines of an output, as printed by `reportActivity`. */
function activityLines(output) {
  return output.match(/^\[activity\] .*$/gm) ?? [];
}

/** One problem per expected gate, probe or full label that printed no `[activity]` line. */
function activityProblems(lines, expected) {
  const seen = new Set(lines.flatMap((line) => [reporterOf(line), line.split(" ")[1]]));
  return expected
    .filter((name) => !seen.has(name))
    .map((name) => `no [activity] line from ${name}`);
}

/** The gate or probe an `[activity]` line comes from. */
function reporterOf(line) {
  return /^\[activity\] ([^/ ]*)/.exec(line)?.[1];
}

/**
 * One problem when the played ball of a size check had another size than `asked`.
 * Only `ball-size` is compared: some failing controls name another ball on purpose.
 */
function sizeProblems(lines, asked) {
  return lines
    .filter((line) => reporterOf(line) === "ball-size")
    .map((line) => / ball=([^:\s]*)/.exec(line)?.[1])
    .filter((ran) => Number(ran) !== Number(asked))
    .map((ran) => `asked for ${asked} m, ran at ${ran} m`);
}

/** The `[target]` lines of an output, as printed by root-shot.test.ts. */
function targetLines(output) {
  return output.match(/^\[target\] .*$/gm) ?? [];
}

/** One problem per expected goal that no `[target]` line judges. */
function goalProblems(lines, expected) {
  const judged = new Set(lines.map((line) => line.split(" ")[1]));
  return expected.filter((goal) => !judged.has(goal)).map((goal) => `no [target] line for ${goal}`);
}

/** The goals that were missed or accepted, as `root-share MISSED 71 of 152`. */
function missedGoals(lines) {
  return lines.flatMap((line) => {
    const found = /^\[target\] (\S+) ball=\S+ (MISSED|ACCEPTED) ([^,]*)/.exec(line);
    return found ? [`${found[1]} ${found[2]} ${found[3].replace(/ clear$/, "")}`] : [];
  });
}

function run(name, check) {
  return new Promise((done) => {
    const start = performance.now();
    let output = "";
    const child = spawn(process.execPath, check.args, {
      cwd: ROOT,
      env: childEnv(check.ballRadius),
      stdio: ["ignore", "pipe", "pipe"],
    });
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding("utf8");
      stream.on("data", (text) => (output += text));
    }
    let settled = false;
    const finish = (exit) => {
      if (settled) return;
      settled = true;
      const plain = stripVTControlCharacters(output);
      const problems = check.vitest ? vitestProblems(plain) : [];
      const activity = check.activity ? activityLines(plain) : [];
      if (check.activity) problems.push(...activityProblems(activity, check.activity));
      const targets = check.goals ? targetLines(plain) : [];
      if (check.goals) problems.push(...goalProblems(targets, check.goals));
      if (check.ballRadius !== undefined)
        problems.push(...sizeProblems(activity, check.ballRadius));
      const seconds = ((performance.now() - start) / 1000).toFixed(1);
      const ok = exit === 0 && !problems.length;
      done({ name, exit, seconds, problems, activity, targets, output: plain, ok });
    };
    child.on("error", (error) => {
      output += `\n${error.stack}`;
      finish("not-started");
    });
    child.on("close", (code, signal) => finish(code ?? signal));
  });
}

/** Start the dev server, load the page and the module chain to Planck, and stop it again. */
async function probeDevServer() {
  const port = await new Promise((resolve, reject) => {
    const probe = createTcpServer();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
  const { createServer } = await import("vite");
  const server = await createServer({
    root: ROOT,
    logLevel: "warn",
    server: { host: "127.0.0.1", port, open: false },
  });
  try {
    await server.listen();
    const { port: actual } = server.httpServer.address();
    const load = async (path, type) => {
      const response = await fetch(`http://127.0.0.1:${actual}${path}`, {
        headers: { accept: type === "html" ? "text/html" : "*/*" },
        signal: AbortSignal.timeout(60_000),
      });
      const body = await response.text();
      const got = response.headers.get("content-type") ?? "";
      console.log(`${response.status} ${got} ${path}`);
      if (response.status !== 200) throw new Error(`${path} answered ${response.status}`);
      // The dev server answers an unknown path with the page, so the type matters too.
      if (!got.includes(type)) throw new Error(`${path} is ${got || "untyped"}, expected ${type}`);
      return body;
    };
    const entry = "/src/sandbox/main.ts";
    const page = await load("/", "html");
    if (!page.includes(entry)) throw new Error(`the page does not load ${entry}`);
    await load(entry, "javascript");
    const adapter = await load("/src/physics/planck-world.ts", "javascript");
    const planck = /["']([^"']*\/deps\/planck\.js[^"']*)["']/.exec(adapter)?.[1];
    if (!planck) throw new Error("planck-world.ts does not import a pre-bundled planck");
    await load(planck, "javascript");
  } finally {
    await server.close();
  }
}

/** Pick the checks to run from the command line. Throws on anything it does not know. */
function select(argv) {
  const switches = new Set();
  let only = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--only") {
      only = (argv[++i] ?? "").split(",").filter(Boolean);
      if (only.length === 0) throw new Error("--only needs a comma-separated list of checks");
    } else if (
      ["--build", "--sizes", "--with-failing-check", "--with-skipped-tests"].includes(arg)
    ) {
      switches.add(arg);
    } else {
      throw new Error(`unknown option "${arg}"`);
    }
  }
  // `--only` names the whole run, so these two would be ignored beside it.
  const ignored = only ? ["--build", "--sizes"].filter((name) => switches.has(name)) : [];
  if (ignored.length > 0) {
    throw new Error(
      `--only runs just the checks it names, so ${ignored.join(" and ")} cannot be added. Name them in --only instead`,
    );
  }
  const names = Object.keys(CHECKS);
  const unknown = (only ?? []).filter((name) => !names.includes(name));
  if (unknown.length > 0) {
    throw new Error(`unknown check "${unknown.join('", "')}". Known: ${names.join(", ")}`);
  }
  const chosen = Object.entries(CHECKS).filter(([name, check]) =>
    only ? only.includes(name) : !check.optional || switches.has(check.optional),
  );
  if (switches.has("--with-failing-check")) chosen.push(["red-control", RED_CONTROL]);
  if (switches.has("--with-skipped-tests")) chosen.push(["red-skip", RED_SKIP]);
  return chosen;
}

async function main(argv) {
  if (argv[0] === "--dev-server-probe") return probeDevServer();

  const chosen = select(argv);
  await refuseBallSizeInFiles(chosen.map(([, check]) => check));
  const results = [];
  for (const stage of [1, 2, 3]) {
    const now = chosen.filter(([, check]) => check.stage === stage);
    results.push(...(await Promise.all(now.map(([name, check]) => run(name, check)))));
  }
  for (const r of results) {
    const missed = missedGoals(r.targets).map((goal) => `, ${goal}`);
    const failed = r.problems.length > 0 ? ` FAILED: ${r.problems.join(", ")}` : "";
    console.log(`${r.name} exit ${r.exit} ${r.seconds}s${missed.join("")}${failed}`);
  }
  if (chosen.some(([, check]) => check.ballRadius !== undefined)) console.log(SIZE_NOTE);
  for (const r of results.filter((r) => r.targets.length > 0)) {
    console.log(`\n${r.name}:\n${r.targets.join("\n")}`);
  }
  for (const r of results.filter((r) => r.activity.length > 0)) {
    console.log(`\n${r.name}:\n${r.activity.join("\n")}`);
  }
  for (const r of results.filter((r) => !r.ok)) {
    console.log(`\n===== ${r.name} failed, full output =====\n${r.output.trim() || "(no output)"}`);
  }
  if (results.length === 0 || results.some((r) => !r.ok)) process.exitCode = 1;
}

main(process.argv.slice(2)).catch((error) => {
  console.error(`check: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});
