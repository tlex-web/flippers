// The builds of a play session, side by side, one address each (11 D-41).
//
//   node .planning/milestones/v1.1-phases/11-lock-multiball-jackpot/play-session.mjs 1   (or 2)
//
//   http://localhost:5179  start page: links, keys, sound, and whether motion is reduced
//
//   Session 1 (11-16), lock, multiball and jackpot:
//   http://localhost:5180  "Flippers": HEAD as it is. The build to judge.
//   http://localhost:5181  "Flippers, quick lock": HEAD with a lock after one fallen target and
//                          then after each cleared bank, so that multiball comes within a minute
//
//   Session 2 (11-21), the finished phase:
//   http://localhost:5180            "Flippers": HEAD as the public page is built. The build to judge.
//   http://localhost:5180/hz.html    how many frames per second the browser draws
//   http://localhost:5180/look.html  the pictures that look/LOOK.md names for session 2
//   http://localhost:5181            "Flippers, quick lock": as in session 1
//   http://localhost:5182            "Flippers before": the last code before this phase, to compare
//
// Exports each commit into a new temporary folder, changes the numbers in that copy only,
// builds it and serves it from this process until Ctrl+C. The repo is not written to, so the
// quick numbers cannot get into the game (T-11-38). All servers listen on this machine only.
//
// Ctrl+C or closing the window deletes the folder. If the process is killed the hard way,
// the servers end with it and only the folder stays; the next start says so and deletes it.
// This tool never stops a program, it only names the one that is in its way.
//
// Made from the tool of Phase 10. Folder names and record are the same, so that each of the two
// sees a session of the other one that still runs.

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

const REPO = resolve(fileURLToPath(new URL("../../../../", import.meta.url)));
const MODULES = join(REPO, "node_modules");
/** What a build needs from a commit. */
const PARTS = ["src", "index.html", "vite.config.ts", "tsconfig.json", "package.json"];
/** Where 11-17 and 11-19 left the pictures of session 2. */
const PICTURES = fileURLToPath(new URL("look/", import.meta.url));
/** The last code before Phase 11, for "Flippers before". */
const BEFORE = "2b13376";
const START_PORT = 5179;
const FOLDER_PREFIX = "flippers-play-";
/** Written into the folder first of all: proof for a later start whose folder it is. */
const RECORD = "session.json";
const TOOL = "flippers play-session";

const TUNING = "src/game/tuning.ts";
/** The numbers of "Flippers, quick lock". */
const QUICK_LOCK = {
  LOCK_FIRST_TARGETS: 1,
  LOCK_BANKS: 1,
};

/** End with a message for the person at the keyboard, not with a stack. */
class Stop extends Error {}

/** Run a program to its end, or throw with what it said. */
function run(program, args, cwd = REPO) {
  const r = spawnSync(program, args, { cwd, encoding: "utf8", windowsHide: true });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Stop(`${program} ${args.join(" ")}: ${r.stderr.trim()}`);
  return r.stdout.trim();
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
  for (const [name, value] of Object.entries(build.settings)) {
    replaceOnce(copy, TUNING, new RegExp(`\\b${name} = \\d+;`, "g"), `${name} = ${value};`, name);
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
          ? "<p><b>This browser reports reduced motion.</b> At the start of Double Dawn no light climbs " +
            "the table, the two suns only stand lit for a second. The targets jump instead of sliding, " +
            "and nothing shakes.</p>" +
            "<p>For this session please switch this on in Windows: Settings, Accessibility, Visual " +
            "effects, Animation effects. This box and the open games follow at once. You can " +
            "switch it back afterwards.</p>"
          : "<p><b>Motion is on: this browser does not report reduced motion.</b> At the start of Double " +
            "Dawn light climbs the table to the two suns, the targets slide, and the table shakes on " +
            "hard hits. Nothing to do.</p>";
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
  const title = `Flippers, Double Dawn: play session ${session.number}`;
  const games = builds.map((b) => ({ ...b, address: `${b.port}/` }));
  const body = `      <h1>${title}</h1>

      <h2>First: motion</h2>
      <div id="motion" role="status"></div>
${text.rate}
      <h2>Then: sound</h2>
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
      <p>
        <kbd>X</kbd>, <kbd>.</kbd> and the arrow key up nudge the table. Too many nudges in a row
        tilt it.
      </p>

      <h2>Lock, Double Dawn and jackpot</h2>
${text.rules}

      <h2>The games</h2>
      <ul>
      ${linkRows(games)}
      </ul>
      <p class="note">
        Your browser may still have a best rank or a high score from an earlier session at these
        addresses. That is no fault, just leave it.
      </p>
${text.after}
      <footer>Commit ${commit}. The builds run only on this computer, and only until the tool ends.</footer>
`;
  const css = `      .plain { list-style: disc; padding-left: 20px; color: #c3cbe6; }
      .note { margin-top: 12px; font-size: 14px; color: #9aa6d0; }
      @media (max-width: 560px) { a small { grid-column: 1; grid-row: auto; } }
`;
  return htmlPage(title, body, { css, script: MOTION_SCRIPT });
}

/** The page that counts frames (D-40): is this browser drawing at 60 or at 144 Hz? */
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
          "but please say the number in your answer. If this is your 240 Hz screen: Windows can set it to 144 under " +
          "Settings, System, Display, Advanced display."];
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

/** The cup and the two suns above it, in a picture of a 1440 x 900 window. */
const CUP = { size: [457, 864], crop: [72, 480, 240, 180] };
/** What LOOK.md names under "Pictures for session 2": the pictures, what they show, what to look at. */
const LOOK_ROWS = [
  {
    ...CUP,
    name: "Two targets are down",
    text:
      "Before, the white diamond said that the cup starts a mission. Now two pink suns say that it locks " +
      "the ball, and the diamond waits until that is done.",
    pictures: [
      ["before-lock-lit-1440x900", "Before"],
      ["after-lock-lit-1440x900", "Now"],
    ],
  },
  {
    ...CUP,
    name: "Only one target is down",
    text: "One sun is lit and the other one is only a shadow. Can you tell that from two lit suns?",
    pictures: [
      ["after-lock-one-of-two-1440x900", "One is down"],
      ["after-lock-lit-1440x900", "Two are down"],
    ],
  },
  {
    size: [457, 864],
    crop: [0, 90, 457, 570],
    name: "The start of Double Dawn",
    text: "Light climbs the left side first, then the right side, each up to its sun.",
    pictures: [
      ["after-sunrise-40-1440x900", "After a third of a second"],
      ["after-sunrise-88-1440x900", "After three quarters of a second"],
    ],
  },
  {
    ...CUP,
    name: "A ball falls into the cup during Double Dawn",
    text: "Before, this catch started a mission. Now it pays a jackpot, with six pink rays, one more ring and sparks.",
    pictures: [
      ["before-jackpot-paid-8-1440x900", "Before"],
      ["after-jackpot-paid-8-1440x900", "Now, with a jackpot"],
    ],
  },
  {
    size: [3002, 628],
    crop: [0, 0, 3002, 628],
    stacked: true,
    name: "Two balls on each other in the launch lane",
    text:
      "One picture after the other, 60 in a second. The yellow +0 is the picture in which the ball leaves. " +
      "In the upper row the upper ball starts, in the lower row the one below it.",
    pictures: [
      ["before-plunger-two-812x375", "When you last played: the plunger stands still"],
      ["after-plunger-two-812x375", "Now: it pulls back and snaps forward"],
    ],
  },
  {
    size: [190, 360],
    crop: [36, 186, 90, 60],
    pixels: true,
    name: "The closest mix-up: a sun beside a ball in a small window",
    text:
      "Compare the white ball with the sun right beside it, in the right picture above all: can you tell them " +
      "apart at once? Click a picture to see it at its real size.",
    note:
      "The window is 812 x 375 here. The right picture shows it as people with a green deficiency see it, " +
      "the most common kind of color blindness.",
    pictures: [
      ["after-lock-lit-812x375", "Normal color vision"],
      ["after-lock-lit-deuteranopia-812x375", "With color blindness"],
    ],
  },
];

/** One picture of a row: the crop, enlarged by CSS from the whole picture behind the link. */
function lookPicture(row, [picture, label]) {
  const [wide, high] = row.size;
  const [x, y, width, height] = row.crop;
  const percent = (part, whole) => `${((part / whole) * 100).toFixed(3)}%`;
  const place =
    `width: ${percent(wide, width)}; height: ${percent(high, height)}; ` +
    `left: ${percent(-x, width)}; top: ${percent(-y, height)}`;
  const file = `look/${picture}.png`;
  return `<figure>
            <figcaption>${label}</figcaption>
            <a href="${file}" target="_blank" rel="noopener" style="aspect-ratio: ${width} / ${height}">
              <img src="${file}" alt="${row.name}. ${label}. Opens the whole picture." style="${place}" />
            </a>
          </figure>`;
}

/** The pictures of session 2, two by two, with one sentence each about what to compare. */
function lookPage() {
  const rows = LOOK_ROWS.map(
    (row, i) => `
      <section>
        <h2>${i + 1}. ${row.name}</h2>
        <p>${row.text}</p>
        <div class="pair${row.stacked ? " stacked" : ""}${row.pixels ? " pixels" : ""}">
          ${row.pictures.map((picture) => lookPicture(row, picture)).join("\n          ")}
        </div>${row.note ? `\n        <p class="note">${row.note}</p>` : ""}
      </section>
`,
  ).join("");
  const body = `      <h1>The new looks</h1>
      <p>
        Click a picture to see all of it. In some of them one or two more balls lie beside a sun or a
        ray, only to compare them. In the game there are never more than two.
      </p>
${rows}
      <h2>Your answer</h2>
      <p>If all of them may stay, say "looks ok". If one is wrong, say its number and what is wrong.</p>
`;
  const css = `      main { max-width: 1040px; }
      main > p, section > p { max-width: 720px; }
      section { margin-top: 40px; }
      .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 12px; }
      .pair.stacked { grid-template-columns: 1fr; }
      .pair.pixels img { image-rendering: pixelated; }
      figure { margin: 0; }
      figcaption { margin-bottom: 4px; font-weight: 600; color: #e8f7ff; }
      figure a { display: block; position: relative; overflow: hidden; padding: 0; background: #03040a; }
      figure img { position: absolute; display: block; }
      .note { margin-top: 12px; font-size: 14px; color: #9aa6d0; }
      @media (max-width: 560px) { .pair { grid-template-columns: 1fr; } }
`;
  return htmlPage("Flippers, the new looks", body, { css });
}

/** Put the two pages of session 2 beside the built game. The repo's own build never has them. */
function addPages(dist) {
  writeFileSync(join(dist, "hz.html"), ratePage());
  writeFileSync(join(dist, "look.html"), lookPage());
  mkdirSync(join(dist, "look"));
  for (const [picture] of LOOK_ROWS.flatMap((row) => row.pictures)) {
    copyFileSync(join(PICTURES, `${picture}.png`), join(dist, "look", `${picture}.png`));
  }
}

/** The builds of session 1 (11-16): the game as it is, and one in which a lock comes at once. */
function sessionOne(head) {
  return [
    {
      key: "game",
      port: 5180,
      title: "Flippers",
      name: "1. Flippers",
      look: "Three games. This is the one to judge.",
      commit: head,
      settings: {},
    },
    {
      key: "quick",
      port: 5181,
      title: "Flippers, quick lock",
      name: "2. Flippers, quick lock",
      look:
        "Then one game here. One fallen target lights the first lock and one cleared bank each later " +
        "one, so you get to Double Dawn soon. Do not judge here how often it comes.",
      commit: head,
      settings: QUICK_LOCK,
    },
  ];
}

/** The builds of session 2 (11-21): the finished phase, with a quick lock, and the game before it. */
function sessionTwo(head) {
  return [
    {
      key: "game",
      port: 5180,
      title: "Flippers",
      name: "1. Flippers, the finished build",
      look: "Two games at 60 Hz, then a Double Dawn at 144 Hz. This is the one to judge.",
      commit: head,
      settings: {},
      pages: true,
    },
    {
      key: "quick",
      port: 5181,
      title: "Flippers, quick lock",
      name: "2. Flippers, quick lock",
      look:
        "The same game, but one fallen target lights the first lock and one cleared bank each later " +
        "one, so you get to Double Dawn soon.",
      commit: head,
      settings: QUICK_LOCK,
    },
    {
      key: "before",
      port: 5182,
      title: "Flippers before",
      name: "3. Flippers before the lock",
      look: "Only to compare: bats, plunger and a single ball should feel the same.",
      commit: run("git", ["rev-parse", "--verify", `${BEFORE}^{commit}`]),
      settings: {},
    },
  ];
}

/** What a player has to know to get to Double Dawn. Whether the rest is clear is a question to the user. */
const LOCK_RULES = `      <p>
        Two fallen targets light the first lock of a game, two cleared banks each later one. Shoot
        the blue cup when the two suns above it blink: the ball stays there, and you launch a second
        one.
      </p>`;

const SESSIONS = {
  1: {
    number: 1,
    builds: sessionOne,
    text: {
      rate: "",
      sound: `Turn the sound on, at a moderate volume first. Nobody has listened to the eight new
        sounds yet: lock lit, ball locked, the start of Double Dawn, the jackpot, the first jackpot
        of a game, jackpot lit again, back to one ball, and the click of two balls that meet.`,
      rules: LOCK_RULES,
      after: "",
    },
  },
  2: {
    number: 2,
    builds: sessionTwo,
    text: {
      rate: `
      <h2>Then: frame rate</h2>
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
      sound: `Turn the sound on, at a moderate volume first. You said that the click of two balls is ok.
        Please listen to the other seven sounds this time: lock lit, ball locked, the start of Double
        Dawn, the jackpot, the first jackpot of a game, jackpot lit again, and back to one ball.`,
      rules: LOCK_RULES,
      after: `
      <h2>What changed since you last played</h2>
      <ul class="plain">
        <li>A ball that starts by itself shows the plunger: it pulls back, snaps forward, and the ball
          leaves with the snap. With two balls on each other it does that once for each.</li>
        <li>If you hold Space meanwhile, the plunger snaps too and then shows your pull again.</li>
        <li>A tilt that ends the turn at once now has its buzzer and its shake.</li>
        <li>When a tilt takes both balls at once, each ring is where that ball lay.</li>
        <li>The green arrows at the two orbits flash at most three times in a second. After a jackpot
          during a mission they may begin to blink up to half a second later.</li>
      </ul>

      <h2>After playing: the pictures</h2>
      <ul>
      ${linkRows([
        {
          address: "5180/look.html",
          name: "The new looks",
          look: "Six rows of pictures. Say whether they may stay, or which one is wrong.",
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
  const wanted = process.argv.slice(2).join(" ");
  if (!Object.hasOwn(SESSIONS, wanted)) throw new Stop("usage: play-session.mjs 1 or play-session.mjs 2");
  const session = SESSIONS[wanted];
  if (!existsSync(MODULES)) throw new Stop(`no node_modules in ${REPO}`);

  lookForEarlierSessions();
  const changed = run("git", ["status", "--porcelain", "--", "src", "index.html", "vite.config.ts"]);
  if (changed) throw new Stop(`commit these first, a session is played on a commit:\n${changed}`);
  const head = run("git", ["rev-parse", "HEAD"]);
  const builds = session.builds(head);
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

  console.log(`Building ${builds.length} games, HEAD is ${head} ...`);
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
      // No host: Vite then listens on this machine only (T-11-39). No store, because the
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
