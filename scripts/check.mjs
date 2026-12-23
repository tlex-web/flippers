// `npm run check`: every check of this project behind one exit code (plan 07-01).
//
//   npm run check                      typecheck, lint, format, soak, then test
//   npm run check -- --build           the same, plus build and dev-server
//   npm run check -- --only lint,test  just the named checks
//
// Two switches prove that the runner cannot hide a failure. Each must exit 1:
//   --with-failing-check   adds a check that exits 3
//   --with-skipped-tests   adds a Vitest run that skips every v1.0 replay comparison
//
// The soak and test checks also fail when one of their gates or probes printed no
// `[activity]` line (src/harness/activity.ts): a gate that says nothing may have
// checked nothing.
//
// Stage 1 runs side by side. The unit suite uses every core and times out next to
// other work, so it runs alone in stage 2, and runs even when stage 1 failed.

import { spawn } from "node:child_process";
import { createServer as createTcpServer } from "node:net";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SELF = fileURLToPath(import.meta.url);

const VITEST = ["node_modules/vitest/vitest.mjs", "run", "--reporter=default"];

/** The one test of replay-v1.test.ts that compares nothing: `-t` on it skips the rest. */
const FILE_SET_TEST = "there is exactly one recording per scenario, made on the v1.0 packages";

/**
 * Each check is Node running the tool's own entry file, with no shell, so it
 * behaves the same in Git Bash and PowerShell. `vitest: true` applies the two
 * extra rules of `vitestProblems`; `activity` names who must report activity.
 */
const CHECKS = {
  typecheck: { stage: 1, args: ["node_modules/typescript/bin/tsc", "--noEmit"] },
  lint: { stage: 1, args: ["node_modules/eslint/bin/eslint.js", "."] },
  format: { stage: 1, args: ["node_modules/prettier/bin/prettier.cjs", "--check", "."] },
  soak: {
    stage: 1,
    vitest: true,
    args: [...VITEST, "--config", "vitest.gate.config.ts", "--testTimeout=900000"],
    activity: ["soak", "table-soak", "flipper-tunnel", "reactive-table-soak"],
  },
  build: { stage: 1, optional: true, args: ["node_modules/vite/bin/vite.js", "build"] },
  "dev-server": { stage: 1, optional: true, args: [SELF, "--dev-server-probe"] },
  test: {
    stage: 2,
    vitest: true,
    args: VITEST,
    activity: [
      "soak",
      "table-soak",
      "reactive-soak",
      "flipper-tunnel",
      "stability",
      "root-shot",
      "sling-pinch",
      "ball-search",
    ],
  },
};

const RED_CONTROL = { stage: 1, args: ["-e", "process.exit(3)"] };
const RED_SKIP = {
  stage: 1,
  vitest: true,
  args: [...VITEST, "src/harness/replay-v1.test.ts", "-t", FILE_SET_TEST],
};

/** The caller's environment without the ball-size override, which would change the results. */
function childEnv() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.toUpperCase() === "VITE_BALL_RADIUS_M") delete env[key];
  }
  return env;
}

/**
 * Why a Vitest run fails even though it exited 0: `passWithNoTests` lets an empty
 * run through, and a skipped test (the v1.0 comparisons can be) proves nothing.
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

/** One problem per expected gate or probe that printed no `[activity]` line. */
function activityProblems(lines, expected) {
  const seen = new Set(lines.map((line) => /^\[activity\] ([^/ ]*)/.exec(line)?.[1]));
  return expected
    .filter((name) => !seen.has(name))
    .map((name) => `no [activity] line from ${name}`);
}

function run(name, check) {
  return new Promise((done) => {
    const start = performance.now();
    let output = "";
    const child = spawn(process.execPath, check.args, {
      cwd: ROOT,
      env: childEnv(),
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
      const seconds = ((performance.now() - start) / 1000).toFixed(1);
      const ok = exit === 0 && !problems.length;
      done({ name, exit, seconds, problems, activity, output: plain, ok });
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
    } else if (["--build", "--with-failing-check", "--with-skipped-tests"].includes(arg)) {
      switches.add(arg);
    } else {
      throw new Error(`unknown option "${arg}"`);
    }
  }
  const names = Object.keys(CHECKS);
  const unknown = (only ?? []).filter((name) => !names.includes(name));
  if (unknown.length > 0) {
    throw new Error(`unknown check "${unknown.join('", "')}". Known: ${names.join(", ")}`);
  }
  const chosen = Object.entries(CHECKS).filter(([name, check]) =>
    only ? only.includes(name) : !check.optional || switches.has("--build"),
  );
  if (switches.has("--with-failing-check")) chosen.push(["red-control", RED_CONTROL]);
  if (switches.has("--with-skipped-tests")) chosen.push(["red-skip", RED_SKIP]);
  return chosen;
}

async function main(argv) {
  if (argv[0] === "--dev-server-probe") return probeDevServer();

  const chosen = select(argv);
  const results = [];
  for (const stage of [1, 2]) {
    const now = chosen.filter(([, check]) => check.stage === stage);
    results.push(...(await Promise.all(now.map(([name, check]) => run(name, check)))));
  }
  for (const r of results) {
    const failed = r.problems.length > 0 ? ` FAILED: ${r.problems.join(", ")}` : "";
    console.log(`${r.name} exit ${r.exit} ${r.seconds}s${failed}`);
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
