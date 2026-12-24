// The builds of a play session, side by side, one address each (09 D-13, D-31).
//
//   node .planning/phases/09-new-targets/play-session.mjs 1
//        [--c y=<m>,radius=<m>,eject=<m/s>,hold=<steps>,guide=<slope>|none]
//
//   http://localhost:5179  start page: links, keys, sound, and whether motion is reduced
//   http://localhost:5180  A, cup low: HEAD as it is
//   http://localhost:5181  B, cup high: HEAD with other saucer numbers
//   http://localhost:5182  the approved table, commit 3d5e29a
//   http://localhost:5183  C, only with --c: HEAD with the numbers given, the rest as in A
//
// Exports each commit into one new temporary folder, changes the numbers in that copy only,
// builds it and serves it from this process until Ctrl+C. The repo is not written to, so the
// game has no switch between the places (T-09-36). All servers listen on this machine only.
//
// Ctrl+C or closing the window deletes the folder. If the process is killed the hard way,
// the servers end with it and only the folder stays; the next start says so and deletes it.
// This tool never stops a program, it only names the one that is in its way.

import { spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const REPO = resolve(fileURLToPath(new URL("../../../", import.meta.url)));
const MODULES = join(REPO, "node_modules");
/** What a build needs from a commit. */
const PARTS = ["src", "index.html", "vite.config.ts", "tsconfig.json", "package.json"];
/** The table the user approved at the end of Phase 8. */
const APPROVED = "3d5e29a";
const START_PORT = 5179;
const FOLDER_PREFIX = "flippers-play-";
/** Written into the folder first of all: proof for a later start whose folder it is. */
const RECORD = "session.json";
const TOOL = "flippers play-session";

const SPEC = "src/table/spec.ts";
const TUNING = "src/game/tuning.ts";
/** The numbers that --c may change: where each one stands and how the start page says it. */
const SETTINGS = {
  y: { file: SPEC, name: "SAUCER_Y", says: (v) => `cup at y ${v}` },
  radius: { file: SPEC, name: "SAUCER_RADIUS_M", says: (v) => `capture radius ${v} m` },
  eject: { file: TUNING, name: "SAUCER_EJECT_SPEED", says: (v) => `eject ${v} m/s` },
  hold: { file: TUNING, name: "SAUCER_HOLD_STEPS", says: (v) => `hold ${v} steps` },
  guide: { file: SPEC, name: "GUIDE_SLOPE", says: (v) => `wall slope ${v}` },
};
/** Element 160, the guide wall, as it stands in DROP_BANK_ELEMENTS. */
const GUIDE_ELEMENT = / {2}\{\n {4}id: 160,\n {4}kind: "wall",\n {4}path: \[\n(?: {6}\{.*\},\n)+ {4}\],\n {2}\},\n/g;

/** End with a message for the person at the keyboard, not with a stack. */
class Stop extends Error {}

/** Run a program to its end, or throw with what it said. */
function run(program, args, cwd = REPO) {
  const r = spawnSync(program, args, { cwd, encoding: "utf8", windowsHide: true });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Stop(`${program} ${args.join(" ")}: ${r.stderr.trim()}`);
  return r.stdout.trim();
}

/** Read `y=4.6,radius=0.1`. A name or number that makes no sense stops the tool. */
function parseSettings(text) {
  const settings = {};
  for (const part of text.split(",")) {
    const [, key, value] = /^(\w+)=(\d+(?:\.\d+)?|none)$/.exec(part.trim()) ?? [];
    const number = Number(value);
    const fits = value === "none" ? key === "guide" : number > 0;
    if (!Object.hasOwn(SETTINGS, key ?? "") || !fits || key in settings) {
      throw new Stop(`--c: cannot use "${part}". Known: y, radius, eject, hold, guide, each once.`);
    }
    if (key === "hold" && !(Number.isInteger(number) && number > 60)) {
      throw new Stop("--c: hold is a whole number above 60, because the warning alone takes 60.");
    }
    settings[key] = value === "none" ? value : String(number);
  }
  return settings;
}

/** Replace what must stand exactly once in a file of the copy. */
function replaceOnce(copy, file, pattern, text, what) {
  const path = join(copy, file);
  const before = readFileSync(path, "utf8");
  const found = before.match(pattern)?.length ?? 0;
  if (found !== 1) throw new Stop(`${what} stands ${found} times in ${file}, expected once.`);
  writeFileSync(
    path,
    before.replace(pattern, () => text),
  );
}

/** Put the commit into the copy and change its numbers and its title there. */
function exportBuild(build, copy) {
  mkdirSync(copy);
  run("git", ["archive", "--format=tar", "-o", join(copy, "copy.tar"), build.commit, ...PARTS]);
  // A relative name: GNU tar takes "C:" for the name of another computer.
  run("tar", ["-xf", "copy.tar"], copy);
  for (const [key, value] of Object.entries(build.settings)) {
    const { file, name } = SETTINGS[key];
    if (value === "none") replaceOnce(copy, file, GUIDE_ELEMENT, "", "The guide wall 160");
    else replaceOnce(copy, file, new RegExp(`\\b${name} = [\\d.]+;`, "g"), `${name} = ${value};`, name);
  }
  replaceOnce(copy, "index.html", /<title>.*<\/title>/g, `<title>${build.title}</title>`, "The title");
}

const children = new Set();

/** Build the copy with the repo's own Vite, as `npx vite build` does. */
async function viteBuild(build, copy) {
  // No ball setting from the shell: the user plays the ball that ships.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^VITE_/i.test(k)));
  const child = spawn(process.execPath, [join(MODULES, "vite/bin/vite.js"), "build"], {
    cwd: copy,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  children.add(child);
  let said = "";
  child.stdout.on("data", (chunk) => (said += chunk));
  child.stderr.on("data", (chunk) => (said += chunk));
  const code = await new Promise((done, fail) => child.once("error", fail).once("close", done));
  children.delete(child);
  if (code !== 0) throw new Stop(`the build of "${build.title}" failed:\n${said.trim()}`);
  const scripts = readdirSync(join(copy, "dist/assets")).filter((name) => name.endsWith(".js"));
  return scripts.join(", ");
}

/** The command line of a process, or "" when it cannot be read. */
function commandLine(pid) {
  const [program, args] =
    process.platform === "win32"
      ? [
          "powershell",
          [
            "-NoProfile",
            "-Command",
            `(Get-CimInstance Win32_Process -Filter 'ProcessId=${Number(pid)}').CommandLine`,
          ],
        ]
      : ["ps", ["-o", "args=", "-p", String(Number(pid))]];
  return spawnSync(program, args, { encoding: "utf8", windowsHide: true }).stdout?.trim() ?? "";
}

function isAlive(pid) {
  try {
    process.kill(pid, 0); // signal 0 only asks
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

/** Delete a folder of this tool. The link goes first: behind it is the repo's node_modules. */
function deleteFolder(dir) {
  const link = join(dir, "node_modules");
  if (existsSync(link)) unlinkSync(link);
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

/** Look for folders of earlier sessions: one that still runs, or one that was cut off. */
function lookForEarlierSessions() {
  for (const name of readdirSync(tmpdir()).filter((n) => n.startsWith(FOLDER_PREFIX))) {
    const dir = join(tmpdir(), name);
    let record;
    try {
      record = JSON.parse(readFileSync(join(dir, RECORD), "utf8"));
    } catch {
      record = null;
    }
    if (record?.tool !== TOOL || record.repo !== REPO || !Number.isInteger(record.pid)) {
      console.log(`Left alone, because nothing proves that this checkout made it: ${dir}\n`);
      continue;
    }
    const about = `process id ${record.pid}, started ${record.started}`;
    if (isAlive(record.pid)) {
      const line = commandLine(record.pid);
      if (line.includes("play-session.mjs")) {
        throw new Stop(
          `a play session is still running (${about}).\n` +
            `Use it at http://localhost:${START_PORT}, or end it with Ctrl+C in its window first.`,
        );
      }
      if (line === "") {
        console.log(`Left alone, because process ${record.pid} may still use it: ${dir}\n`);
        continue;
      }
    }
    // The process is gone, or its number belongs to another program by now.
    deleteFolder(dir);
    console.log(`The last play session (${about}) was cut off. Its servers ended with it.`);
    console.log(`It left this folder behind, which is deleted now: ${dir}\n`);
  }
}

/** Whether something answers on the port, on either of the two local addresses. */
async function isTaken(port) {
  const answers = ["127.0.0.1", "::1"].map(
    (host) =>
      new Promise((done) => {
        const socket = connect({ host, port });
        socket.setTimeout(1000, () => socket.destroy());
        socket.once("connect", () => {
          done(true);
          socket.destroy();
        });
        socket.once("error", () => done(false));
        socket.once("close", () => done(false));
      }),
  );
  return (await Promise.all(answers)).includes(true);
}

/** Who listens on the port, in words. */
function listener(port) {
  const table = spawnSync("netstat", ["-ano"], { encoding: "utf8", windowsHide: true }).stdout ?? "";
  // Windows only: elsewhere the last column is no process id, and the message does without.
  const row = new RegExp(`:${port}\\s+\\S+:0\\s+\\S+\\s+(\\d+)\\s*$`, "m").exec(table);
  return row ? `process ${row[1]}: ${commandLine(row[1]) || "command line not readable"}` : "unknown";
}

function startPage(builds, commit) {
  const rows = builds
    .map(
      (b) => `<li><a href="http://localhost:${b.port}/" target="_blank" rel="noopener">
        <b>${b.name}</b><span>${b.look}</span><small>localhost:${b.port}</small></a></li>`,
    )
    .join("\n      ");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" href="data:," />
    <title>Flippers, play session 1</title>
    <style>
      :root { color-scheme: dark; }
      body {
        margin: 0; min-height: 100vh; color: #e8f7ff; font: 16px/1.5 system-ui, sans-serif;
        background: radial-gradient(ellipse at center, #0b0420, #03040a) fixed #03040a;
      }
      main { max-width: 720px; margin: 0 auto; padding: 32px 20px 48px; }
      h1 { margin: 0 0 20px; font-size: 26px; }
      h2 { margin: 32px 0 8px; font-size: 17px; color: #4cc9f0; }
      p { margin: 0 0 8px; color: #c3cbe6; }
      ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
      a {
        display: grid; grid-template-columns: 1fr auto; gap: 2px 16px; padding: 12px 16px;
        color: inherit; text-decoration: none; border: 1px solid rgba(76, 201, 240, 0.35);
        border-radius: 8px; background: rgba(8, 10, 32, 0.78);
      }
      a:hover, a:focus-visible { border-color: #4cc9f0; outline: none; background: #10143a; }
      a b { grid-column: 1; }
      a span { grid-column: 1; color: #c3cbe6; }
      a small { grid-column: 2; grid-row: 1; color: #9aa6d0; }
      kbd {
        padding: 1px 7px; border: 1px solid #5b6799; border-radius: 4px;
        font: 14px ui-monospace, Consolas, monospace; color: #e8f7ff;
      }
      #motion { padding: 12px 16px; border-radius: 8px; border: 1px solid #5b6799; }
      #motion[data-reduced="true"] { border-color: #ffb703; }
      #motion b { color: #e8f7ff; }
      footer { margin-top: 32px; font-size: 13px; color: #9aa6d0; }
    </style>
  </head>
  <body>
    <main>
      <h1>Flippers, play session 1</h1>

      <h2>First: motion</h2>
      <div id="motion" role="status"></div>

      <h2>Then: sound</h2>
      <p>
        Turn the sound on, at a moderate volume first. Nobody has listened to these sounds yet:
        the cup's catch, its rising warning and its eject, and the fanfare when all three orange
        targets are down. By its numbers the fanfare is one of the loudest sounds of the game.
        <kbd>M</kbd> mutes.
      </p>

      <h2>Keys</h2>
      <p>
        <kbd>Enter</kbd> starts a game. <kbd>Space</kbd> is the plunger: hold it and let go, or
        hold it until its bar is full for a full plunge. <kbd>Shift</kbd> left and right are the
        bats. On Windows a Shift key can stick, so the arrow keys left and right work as well.
      </p>

      <h2>The tables</h2>
      <ul>
      ${rows}
      </ul>

      <footer>Commit ${commit}. The builds run only on this computer, and only until the tool ends.</footer>
    </main>
    <script>
      const query = matchMedia("(prefers-reduced-motion: reduce)");
      const box = document.getElementById("motion");
      function show() {
        box.dataset.reduced = String(query.matches);
        box.innerHTML = query.matches
          ? "<p><b>This browser reports reduced motion.</b> The spinner plate stays flat, the " +
            "targets jump instead of sliding, and nothing shakes.</p>" +
            "<p>To see everything move, switch this on in Windows: Settings, Accessibility, Visual " +
            "effects, Animation effects. This box and the open tables follow at once. You can " +
            "switch it back after the session.</p>"
          : "<p><b>Motion is on: this browser does not report reduced motion.</b> The spinner plate turns, the " +
            "targets slide, and the table shakes on hard hits. Nothing to do.</p>";
      }
      query.addEventListener("change", show);
      show();
    </script>
  </body>
</html>
`;
}

/** What to try in A and in B. The same words for both, so that they favor neither. */
const LOOK =
  "Catch balls, watch the hold and the eject, play full plunges, look at the wall above the targets.";

/** The builds of session 1 (09-21). The user decides between A and B (D-31). */
function sessionOne(head, c) {
  const builds = [
    {
      key: "a",
      port: 5180,
      title: "Flippers A, cup low",
      name: "A, cup low",
      look: `The cup at y 4.6, eject 0.85 m/s. ${LOOK}`,
      commit: head,
      settings: {},
    },
    {
      key: "b",
      port: 5181,
      title: "Flippers B, cup high",
      name: "B, cup high",
      look: `The cup at y 4.35, eject 0.7 m/s. ${LOOK}`,
      commit: head,
      // Each place has the eject speed measured for it (09-18). The radius is the same.
      settings: { y: "4.35", eject: "0.7" },
    },
    {
      key: "before",
      port: 5182,
      title: "Flippers before",
      name: "Before, the table you approved",
      look: "No cup, targets or spinner. Play full plunges here and in A.",
      commit: run("git", ["rev-parse", "--verify", `${APPROVED}^{commit}`]),
      settings: {},
    },
  ];
  if (c) {
    const changes = Object.entries(c).map(([key, value]) =>
      value === "none" ? "no wall above the targets" : SETTINGS[key].says(value),
    );
    builds.push({
      key: "c",
      port: 5183,
      title: "Flippers C",
      name: "C",
      look: `As A, but: ${changes.join(", ")}.`,
      commit: head,
      settings: c,
    });
  }
  return builds;
}

let folder = null;
let ready = false;

/** Runs at every end that Windows lets a program notice. Nothing in here may wait. */
function cleanUp() {
  for (const child of children) child.kill();
  if (!folder) return;
  try {
    deleteFolder(folder);
    console.log(`Ended. Deleted: ${folder}`);
  } catch (error) {
    console.error(`Could not delete ${folder}: ${error.message}\nThe next start will try again.`);
  }
}

async function main() {
  const began = Date.now();
  let args;
  try {
    args = parseArgs({ options: { c: { type: "string" } }, allowPositionals: true });
  } catch (error) {
    throw new Stop(error.message);
  }
  if (args.positionals.join(" ") !== "1") {
    throw new Stop("usage: play-session.mjs 1 [--c y=4.5,radius=0.08,eject=0.8,hold=120,guide=0.32|none]");
  }
  const c = args.values.c === undefined ? null : parseSettings(args.values.c);
  if (!existsSync(MODULES)) throw new Stop(`no node_modules in ${REPO}`);

  lookForEarlierSessions();
  const changed = run("git", ["status", "--porcelain", "--", "src", "index.html", "vite.config.ts"]);
  if (changed) throw new Stop(`commit these first, a session is played on a commit:\n${changed}`);
  const head = run("git", ["rev-parse", "HEAD"]);
  const builds = sessionOne(head, c);
  for (const port of [START_PORT, ...builds.map((b) => b.port)]) {
    if (await isTaken(port)) {
      throw new Stop(`port ${port} is taken by ${listener(port)}\nNothing was stopped. End that program yourself, then start again.`);
    }
  }

  process.on("exit", cleanUp);
  // SIGBREAK is Ctrl+Break, SIGHUP the closed window. A hard kill sends nothing.
  for (const signal of ["SIGINT", "SIGTERM", "SIGBREAK", "SIGHUP"]) {
    process.on(signal, () => process.exit(ready ? 0 : 130));
  }
  folder = mkdtempSync(join(tmpdir(), FOLDER_PREFIX));
  const record = { tool: TOOL, repo: REPO, pid: process.pid, started: new Date().toISOString() };
  writeFileSync(join(folder, RECORD), JSON.stringify(record));
  // One link for all copies: Node and Vite look for packages in the folders above as well.
  const link = join(folder, "node_modules");
  symlinkSync(MODULES, link, "junction");

  console.log(`Building ${builds.length} tables from commit ${head} ...`);
  for (const build of builds) exportBuild(build, join(folder, build.key));
  const scripts = await Promise.all(builds.map((b) => viteBuild(b, join(folder, b.key))));
  // Only the builds need it. Without it a folder left behind holds nothing but copies.
  unlinkSync(link);

  const { preview } = await import("vite");
  for (const build of builds) {
    await preview({
      root: join(folder, build.key),
      configFile: false,
      logLevel: "error",
      // No host: Vite then listens on this machine only (T-09-34). No store, because the
      // next session may serve another build at the same address.
      preview: { port: build.port, strictPort: true, headers: { "Cache-Control": "no-store" } },
    });
  }
  const page = startPage(builds, head.slice(0, 7));
  const server = createServer((req, res) => {
    const found = req.url === "/";
    res.writeHead(found ? 200 : 404, {
      "Content-Type": found ? "text/html; charset=utf-8" : "text/plain",
      "Cache-Control": "no-store",
    });
    res.end(found ? page : "not found");
  });
  await new Promise((done, fail) => {
    server.once("error", fail).listen(START_PORT, "localhost", done);
  });
  ready = true;

  console.log(`\nStart here:  http://localhost:${START_PORT}\n`);
  builds.forEach((b, i) => {
    console.log(`http://localhost:${b.port}  ${b.title}\n    ${b.look}`);
    console.log(`    commit ${b.commit.slice(0, 7)}, script ${scripts[i]}`);
  });
  console.log(`\nReady after ${((Date.now() - began) / 1000).toFixed(1)} s. Process id ${process.pid}, folder ${folder}`);
  console.log("Ctrl+C stops everything and deletes the folder.");
}

try {
  await main();
} catch (error) {
  console.error(`play-session: ${error instanceof Stop ? error.message : error.stack}`);
  process.exit(1);
}
