// The builds of a play session, side by side, one address each (09 D-13, D-31).
//
//   node .planning/milestones/v1.1-phases/09-new-targets/play-session.mjs 1
//        [--c y=<m>,radius=<m>,eject=<m/s>,hold=<steps>,guide=<slope>|none]
//   node .planning/milestones/v1.1-phases/09-new-targets/play-session.mjs 2
//
//   http://localhost:5179  start page: links, keys, sound, and whether motion is reduced
//
//   Session 1 (09-21), where the cup goes:
//   http://localhost:5180  A, cup low: HEAD as it is
//   http://localhost:5181  B, cup high: HEAD with other saucer numbers
//   http://localhost:5182  the approved table, commit 3d5e29a
//   http://localhost:5183  C, only with --c: HEAD with the numbers given, the rest as in A
//
//   Session 2 (09-25), the finished table:
//   http://localhost:5180  HEAD as it is, the same script as the deployed page would have
//   http://localhost:5180/hz.html    how many frames per second the browser draws
//   http://localhost:5180/look.html  the look fixes UI-01 to UI-05, before and after
//   http://localhost:5181  the approved table, commit 3d5e29a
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
  copyFileSync,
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

const REPO = resolve(fileURLToPath(new URL("../../../../", import.meta.url)));
const MODULES = join(REPO, "node_modules");
/** The pictures of the look fixes, taken with look/shots.mjs. */
const PICTURES = fileURLToPath(new URL("look/", import.meta.url));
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

/** A page in the look of the game. All pages of the tool share the frame and the style. */
function htmlPage(title, body, { css = "", script = "" } = {}) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" href="data:," />
    <title>${title}</title>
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
${css}    </style>
  </head>
  <body>
    <main>
${body}    </main>
    <script>
${script}    </script>
  </body>
</html>
`;
}

/** The motion box follows the system setting while the page is open. */
const MOTION_SCRIPT = `      const query = matchMedia("(prefers-reduced-motion: reduce)");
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
`;

/** A row of links, each with a name, a line about it and its address. */
function linkRows(links) {
  return links
    .map(
      (l) => `<li><a href="http://localhost:${l.address}" target="_blank" rel="noopener">
        <b>${l.name}</b><span>${l.look}</span><small>localhost:${l.address.replace(/\/$/, "")}</small></a></li>`,
    )
    .join("\n      ");
}

/** The page the user starts from. `text` holds what differs between the sessions. */
function startPage(session, builds, commit) {
  const { text } = session;
  const title = `Flippers, play session ${session.number}`;
  const tables = builds.map((b) => ({ ...b, address: `${b.port}/` }));
  const body = `      <h1>${title}</h1>

      <h2>First: motion</h2>
      <div id="motion" role="status"></div>

${text.rate}      <h2>Then: sound</h2>
      <p>
        ${text.sound}
        <kbd>M</kbd> mutes.
      </p>

      <h2>Keys</h2>
      <p>
        <kbd>Enter</kbd> starts a game. <kbd>Space</kbd> is the plunger: hold it and let go, or
        hold it until its bar is full for a full plunge. <kbd>Shift</kbd> left and right are the
        bats. On Windows a Shift key can stick, so the arrow keys left and right work as well.
      </p>
${text.keys}
      <h2>The tables</h2>
      <ul>
      ${linkRows(tables)}
      </ul>
${text.after}
      <footer>Commit ${commit}. The builds run only on this computer, and only until the tool ends.</footer>
`;
  const css = "      @media (max-width: 560px) { a small { grid-column: 1; grid-row: auto; } }\n";
  return htmlPage(title, body, { css, script: MOTION_SCRIPT });
}

/** Counts animation frames and says what the number means (D-31: 60 and 144 Hz). */
function ratePage() {
  const body = `      <h1>How fast does this browser draw?</h1>
      <div id="meter" data-fits="false">
        <p id="rate"><b>...</b> <span>frames per second</span></p>
        <p id="means" role="status">Counting.</p>
      </div>

      <h2>Longest gap</h2>
      <p id="gap">Counting.</p>

      <h2>Good to know</h2>
      <p>
        The count follows at once when you move this window to another screen or change the rate in
        Windows. It runs only while this tab is in front, and starts again when you come back.
      </p>
      <p>
        This page draws almost nothing. It shows what the screen and the browser can do, not whether
        the game keeps up. If the game stutters, that is worth telling.
      </p>
`;
  const css = `      #meter { padding: 20px 24px; border-radius: 8px; border: 1px solid #ffb703; background: rgba(8, 10, 32, 0.78); }
      #meter[data-fits="true"] { border-color: #4cc9f0; }
      #rate { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 16px; }
      #rate b { font-size: clamp(88px, 24vw, 168px); line-height: 1; color: #e8f7ff; font-variant-numeric: tabular-nums; }
      #rate span { font-size: 18px; }
      #means { margin: 8px 0 0; }
      #means b, #gap b { color: #e8f7ff; }
`;
  const script = `      const RATE_MS = 2000; // the rate is the mean of the last two seconds
      const GAP_MS = 5000; // the longest gap is looked for in the last five
      const rate = document.querySelector("#rate b");
      const meter = document.getElementById("meter");
      const means = document.getElementById("means");
      const gap = document.getElementById("gap");
      let times = [];
      let shownAt = 0;

      function meaning(n) {
        if (n >= 57 && n <= 63) {
          return [true, "<b>About 60.</b> This is a 60 Hz screen at full speed. What you play now counts for 60 Hz."];
        }
        if (n >= 138 && n <= 150) {
          return [true, "<b>About 144.</b> This is a 144 Hz screen at full speed. What you play now counts for 144 Hz."];
        }
        if (n < 57) {
          return [false, "<b>Less than 60.</b> Windows or the browser may be saving power, the screen may be set to a " +
            "lower rate, or another program keeps the computer busy. The screen's rate is in Windows under " +
            "Settings, System, Display, Advanced display."];
        }
        return [false, "<b>Neither 60 nor 144.</b> The screen runs at a rate of its own. You can play like this, " +
          "but please say the number in your answer."];
      }

      function show(now) {
        // From the last frame before the two seconds began, so that a long gap counts whole.
        const from = Math.max(0, times.findLastIndex((t) => t <= now - RATE_MS));
        const n = Math.round(((times.length - 1 - from) * 1000) / (now - times[from]));
        rate.textContent = String(n);
        const [fits, text] = meaning(n);
        meter.dataset.fits = String(fits);
        // Only when it changes, so that a screen reader does not say it four times a second.
        if (means.dataset.text !== text) means.innerHTML = means.dataset.text = text;
        const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
        const longest = gaps[gaps.length - 1];
        const frames = Math.round(longest / gaps[gaps.length >> 1]);
        gap.innerHTML = "<b>" + Math.round(longest) + " ms</b> in the last five seconds. " + (frames <= 1
          ? "Every frame came on time."
          : "The picture stood still for the length of " + frames + " frames. Once in a while, as when a window opens, that is normal.");
      }

      function frame(now) {
        times.push(now);
        // The frame before the five seconds stays, because a gap may have begun with it.
        while (times[1] < now - GAP_MS) times.shift();
        if (now - times[0] > 1000 && now - shownAt > 250) {
          shownAt = now;
          show(now);
        }
        requestAnimationFrame(frame);
      }
      // A hidden tab gets no frames. Without this the pause would count as one long gap.
      document.addEventListener("visibilitychange", () => (times = []));
      requestAnimationFrame(frame);
`;
  return htmlPage("Flippers, frame rate", body, { css, script });
}

const LARGE = { size: "1440x900", width: 457, height: 864 };
const LOW = { size: "812x375", width: 190, height: 360 };
/**
 * The look fixes of D-26 as the user reads them. `crop` is the place in question in
 * pixels of the picture: x, y, width, height. LOOK.md has the findings behind them.
 */
const LOOK_FIXES = [
  {
    scene: "ui-01",
    picture: LARGE,
    crop: [97, 688, 192, 96],
    name: "The save bar while it kicks the ball back",
    text: "Its middle was as pale as the bats, so it looked like a third bat. Now the middle is dark violet.",
  },
  {
    scene: "ui-02",
    picture: LARGE,
    crop: [97, 688, 192, 96],
    name: "The save bar when it is off",
    text: "Its outline was so dark that you could hardly find it. Now you can follow it all the way round, and it still looks off.",
  },
  {
    scene: "ui-03",
    picture: LARGE,
    crop: [129, 709, 128, 64],
    name: "The glow around the lit save bar",
    text: "The glow reached up to the tips of the bats. Now it ends below them. Look at the dark gap between the bar and the bats.",
  },
  {
    scene: "ui-04",
    picture: LARGE,
    crop: [145, 731, 72, 36],
    name: "The edge of the lit save bar",
    text: "A white streak ran along the left half of the top edge. Now the edge has one color all the way round. This is the same picture as in 3, only closer.",
  },
  {
    scene: "ui-05",
    picture: LOW,
    crop: [0, 104, 174, 164],
    name: "The stars behind the table",
    text: "In a small window some stars were as white as the ball and nearly half as wide. Now the stars on the table are small and gray, and the ball is the only white dot there.",
    note: "The orange targets, the bent green arrows and the blue cup are new parts and not meant here. The ball lies over the upper edge of the cup only because its place in this picture is older than the cup.",
  },
];

/** The name of a picture in the look folder. */
const pictureName = (fix, tag) => `${tag}-${fix.scene}-${fix.picture.size}.png`;

/** One picture of a pair: the crop, enlarged by CSS from the whole picture behind the link. */
function lookPicture(fix, tag, label) {
  const [x, y, width, height] = fix.crop;
  const percent = (part, whole) => `${((part / whole) * 100).toFixed(3)}%`;
  const place =
    `width: ${percent(fix.picture.width, width)}; ` +
    `left: ${percent(-x, width)}; top: ${percent(-y, height)}`;
  const file = `look/${pictureName(fix, tag)}`;
  return `<figure>
            <figcaption>${label}</figcaption>
            <a href="${file}" target="_blank" rel="noopener" style="aspect-ratio: ${width} / ${height}">
              <img src="${file}" alt="${label}: ${fix.name}. Opens the whole picture." style="${place}" />
            </a>
          </figure>`;
}

/** The five look fixes in pairs, so that the user can say which one goes back (D-26). */
function lookPage() {
  const fixes = LOOK_FIXES.map(
    (fix, i) => `
      <section>
        <h2>${i + 1}. ${fix.name}</h2>
        <p>${fix.text}</p>
        <div class="pair">
          ${lookPicture(fix, "before", "Before")}
          ${lookPicture(fix, "after", "After")}
        </div>${fix.note ? `\n        <p class="note">${fix.note}</p>` : ""}
      </section>
`,
  ).join("");
  const body = `      <h1>Five small corrections of the old look</h1>
      <p>
        Each pair shows the same moment, enlarged. Click a picture to see the whole table. The save
        bar is the flat bar below the bats that kicks an early ball back up.
      </p>
${fixes}
      <h2>Your answer</h2>
      <p>If all five may stay, say "look ok". If you want one back, say its number, for example "5 back".</p>
`;
  const css = `      main { max-width: 1040px; }
      main > p, section > p { max-width: 720px; }
      section { margin-top: 40px; }
      .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 12px; }
      figure { margin: 0; }
      figcaption { margin-bottom: 4px; font-weight: 600; color: #e8f7ff; }
      figure a { display: block; position: relative; overflow: hidden; padding: 0; background: #03040a; }
      figure img { position: absolute; display: block; }
      .note { margin-top: 12px; font-size: 14px; color: #9aa6d0; }
      @media (max-width: 560px) { .pair { grid-template-columns: 1fr; } }
`;
  return htmlPage("Flippers, the old look before and after", body, { css });
}

/** Put the pages of session 2 beside the built game. The repo's own build never has them. */
function addPages(dist) {
  writeFileSync(join(dist, "hz.html"), ratePage());
  writeFileSync(join(dist, "look.html"), lookPage());
  mkdirSync(join(dist, "look"));
  for (const fix of LOOK_FIXES) {
    for (const tag of ["before", "after"]) {
      const name = pictureName(fix, tag);
      copyFileSync(join(PICTURES, name), join(dist, "look", name));
    }
  }
}

/** What to try in A and in B. The same words for both, so that they favor neither. */
const LOOK =
  "Catch balls, watch the hold and the eject, play full plunges, look at the wall above the targets.";

const approvedCommit = () => run("git", ["rev-parse", "--verify", `${APPROVED}^{commit}`]);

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
      commit: approvedCommit(),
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

/** The builds of session 2 (09-25): the table that closes the phase, and the one before it. */
function sessionTwo(head) {
  return [
    {
      key: "finished",
      port: 5180,
      title: "Flippers",
      name: "The finished table",
      look: "This is the one to judge. Orange targets, spinner, two lanes and the blue cup.",
      commit: head,
      settings: {},
      pages: true,
    },
    {
      key: "before",
      port: 5181,
      title: "Flippers before",
      name: "Before, the table you approved",
      look: "To compare: bats, plunger and drains should feel the same.",
      commit: approvedCommit(),
      settings: {},
    },
  ];
}

const SESSIONS = {
  1: {
    number: 1,
    builds: sessionOne,
    text: {
      rate: "",
      sound: `Turn the sound on, at a moderate volume first. Nobody has listened to these sounds yet:
        the cup's catch, its rising warning and its eject, and the fanfare when all three orange
        targets are down. By its numbers the fanfare is one of the loudest sounds of the game.`,
      keys: "",
      after: "",
    },
  },
  2: {
    number: 2,
    builds: sessionTwo,
    text: {
      rate: `      <h2>Then: frame rate</h2>
      <ul>
      ${linkRows([
        {
          address: "5180/hz.html",
          name: "How fast does this browser draw?",
          look: "Shows whether you play at 60 or at 144 Hz. Look here before you play.",
        },
      ])}
      </ul>

`,
      sound: `Turn the sound on, at a moderate volume first. You have not said yet how the new sounds
        are, so please listen this time: the spinner's ticks, the cup's catch, its rising warning
        and its eject, and the fanfare when all three orange targets are down. By its numbers the
        fanfare is one of the loudest sounds of the game.`,
      keys: `      <p>
        <kbd>X</kbd>, <kbd>.</kbd> and the arrow key up nudge the table. Too many nudges in a row
        tilt it.
      </p>
`,
      after: `
      <h2>After playing: the old look</h2>
      <ul>
      ${linkRows([
        {
          address: "5180/look.html",
          name: "Five small corrections, before and after",
          look: "Say whether they may stay, or which one you want back.",
        },
      ])}
      </ul>
`,
    },
  },
};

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
  const wanted = args.positionals.join(" ");
  if (!Object.hasOwn(SESSIONS, wanted) || (wanted !== "1" && args.values.c !== undefined)) {
    throw new Stop(
      "usage: play-session.mjs 1 [--c y=4.5,radius=0.08,eject=0.8,hold=120,guide=0.32|none]\n" +
        "       play-session.mjs 2",
    );
  }
  const session = SESSIONS[wanted];
  const c = args.values.c === undefined ? null : parseSettings(args.values.c);
  if (!existsSync(MODULES)) throw new Stop(`no node_modules in ${REPO}`);

  lookForEarlierSessions();
  const changed = run("git", ["status", "--porcelain", "--", "src", "index.html", "vite.config.ts"]);
  if (changed) throw new Stop(`commit these first, a session is played on a commit:\n${changed}`);
  const head = run("git", ["rev-parse", "HEAD"]);
  const builds = session.builds(head, c);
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
  for (const b of builds) if (b.pages) addPages(join(folder, b.key, "dist"));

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
  const page = startPage(session, builds, head.slice(0, 7));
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
