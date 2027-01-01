// The builds of a play session, side by side, one address each (10 D-40).
//
//   node .planning/milestones/v1.1-phases/10-missions-ranks/play-session.mjs 1
//   node .planning/milestones/v1.1-phases/10-missions-ranks/play-session.mjs 2
//
//   http://localhost:5179  start page: links, keys, sound, and whether motion is reduced
//
//   Session 1 (10-08), the missions:
//   http://localhost:5180  "Flippers": HEAD as it is. The build to judge.
//   http://localhost:5181  "Flippers, short missions": HEAD with low counts, so that a finished
//                          mission, a new rank and their sounds come within a few minutes
//
//   Session 2 (10-14), the finished phase:
//   http://localhost:5180  "Flippers": HEAD as it is, the same script as the deployed page would have
//   http://localhost:5180/hz.html    how many frames per second the browser draws
//   http://localhost:5180/look.html  the changed looks, before and after
//   http://localhost:5181  "Flippers, short missions": as in session 1
//   http://localhost:5182  "Flippers before": commit 823fa0b, the last code before this phase
//
// Exports each commit into a new temporary folder, changes the numbers in that copy only,
// builds it and serves it from this process until Ctrl+C. The repo is not written to, so the
// low counts cannot get into the game (T-10-21). All servers listen on this machine only.
//
// Ctrl+C or closing the window deletes the folder. If the process is killed the hard way,
// the servers end with it and only the folder stays; the next start says so and deletes it.
// This tool never stops a program, it only names the one that is in its way.
//
// Made from the tool of Phase 9. Folder names and record are the same, so that each of the two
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
/** The picture pairs of LOOK.md. */
const PICTURES = fileURLToPath(new URL("look/", import.meta.url));
/** What a build needs from a commit. */
const PARTS = ["src", "index.html", "vite.config.ts", "tsconfig.json", "package.json"];
/** The last commit with code before this phase: the game the user approved in Phase 9. */
const BEFORE = "823fa0b";
const START_PORT = 5179;
const FOLDER_PREFIX = "flippers-play-";
/** Written into the folder first of all: proof for a later start whose folder it is. */
const RECORD = "session.json";
const TOOL = "flippers play-session";

const TUNING = "src/game/tuning.ts";
/** The low counts of "Flippers, short missions". */
const SHORT_MISSIONS = {
  MISSION_COILS_HITS: 3,
  MISSION_DYNAMO_SPINS: 3,
  MISSION_SHUTTERS_TARGETS: 1,
  MISSION_CABLE_ORBITS: 1,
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
          ? "<p><b>This browser reports reduced motion.</b> The light does not run around the table " +
            "after a finished mission, the targets jump instead of sliding, and nothing shakes.</p>" +
            "<p>For this session please switch this on in Windows: Settings, Accessibility, Visual " +
            "effects, Animation effects. This box and the open games follow at once. You can " +
            "switch it back afterwards.</p>"
          : "<p><b>Motion is on: this browser does not report reduced motion.</b> The light runs around the table " +
            "after a finished mission, the targets slide, and the table shakes on hard hits. Nothing to do.</p>";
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
  const title = `Flippers, the missions: play session ${session.number}`;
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

      <h2>The missions</h2>
      <p>${text.rules}</p>

      <h2>The games</h2>
      <ul>
      ${linkRows(games)}
      </ul>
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

/**
 * The changed looks as the user reads them (D-29 to D-33). `picture` ends with
 * the size of the window, `size` is the picture itself: some show the table without the page. `crop`
 * is the place in question in pixels: x, y, width, height. LOOK.md has the findings behind them.
 */
const LOOK_CHANGES = [
  {
    picture: "in-01-game-over-320x568",
    size: [320, 568],
    crop: [0, 0, 320, 180],
    name: "The bar with a long score and MUTED",
    text: "In a narrow window, high score and MUTED ran out of the bar at the right, and the page scrolled. Now everything stands inside the bar.",
  },
  {
    picture: "ui-06-mission-812x375",
    size: [812, 375],
    crop: [0, 0, 812, 375],
    name: "A low, wide window",
    text: "A bar on top with a lot of empty space, and a very small table under it. Now the score panel stands beside the table, and the table has the full height.",
  },
  {
    picture: "window-900x700-mission-900x700",
    size: [900, 700],
    crop: [0, 0, 900, 700],
    name: "A window of 900 x 700",
    text: "The same change in a window of middle size: the panel moves from above the table to its side, and the table gets larger.",
  },
  {
    picture: "ui-07-readout-1440x900",
    size: [1440, 900],
    crop: [0, 640, 480, 260],
    name: "No FPS line on the page",
    text: "At the lower left the page showed frame rate and physics numbers that only a developer needs. Now the corner is empty.",
  },
  {
    picture: "ui-08-8-steps-1440x900",
    size: [457, 864],
    crop: [102, 535, 180, 120],
    name: "The ring when the cup catches the ball",
    text: "The ring that runs outward lay on the cup's own blue ring and could not be told from it. Now it is lighter and runs outside of it. The picture is taken a moment after the catch.",
  },
  {
    picture: "ui-09-lit-turning-1440x900",
    size: [457, 864],
    crop: [276, 178, 120, 80],
    name: "The lit spinner while it turns, with motion switched off",
    text: "With motion switched off the plate does not turn, and a lit spinner looked the same whether it was hit or not. Now it has a copper line around the teal one while it turns.",
    note: "You see this only with Animation effects switched off in Windows. With motion on the plate turns as before.",
  },
  {
    picture: "bonus-six-rows-900x700",
    size: [900, 700],
    crop: [0, 0, 900, 700],
    name: "The place of the bonus panel",
    text: "Beside the new score panel the bonus stood left of the table's middle. Now it stands in the middle of the table. In a very small window it also no longer reaches over the bar.",
    note: 'This one came on top of the six. Its "before" comes from between your two sessions, so you have not played it.',
  },
];

/** One picture of a pair: the crop, enlarged by CSS from the whole picture behind the link. */
function lookPicture(change, tag, label) {
  const [wide, high] = change.size;
  const [x, y, width, height] = change.crop;
  const percent = (part, whole) => `${((part / whole) * 100).toFixed(3)}%`;
  const place =
    `width: ${percent(wide, width)}; ` +
    `left: ${percent(-x, width)}; top: ${percent(-y, height)}`;
  const file = `look/${tag}-${change.picture}.png`;
  return `<figure>
            <figcaption>${label}</figcaption>
            <a href="${file}" target="_blank" rel="noopener" style="aspect-ratio: ${width} / ${height}">
              <img src="${file}" alt="${label}: ${change.name}. Opens the whole picture." style="${place}" />
            </a>
          </figure>`;
}

/** The changed looks in pairs, so that the user can say which one goes back (D-33). */
function lookPage() {
  const changes = LOOK_CHANGES.map(
    (change, i) => `
      <section>
        <h2>${i + 1}. ${change.name}</h2>
        <p>${change.text}</p>
        <div class="pair">
          ${lookPicture(change, "before", "Before")}
          ${lookPicture(change, "after", "After")}
        </div>${change.note ? `\n        <p class="note">${change.note}</p>` : ""}
      </section>
`,
  ).join("");
  const body = `      <h1>Seven changes of the look</h1>
      <p>
        Each pair shows the same moment. Click a picture to see all of it. "Before" is the game
        from before the missions, so rank and mission are missing there. The scores are made up,
        to show the longest texts.
      </p>
${changes}
      <h2>Your answer</h2>
      <p>If all of them may stay, say "looks ok". If you want one back, say its number, for example "5 back".</p>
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
  return htmlPage("Flippers, the look before and after", body, { css });
}

/** Put the two pages of session 2 beside the built game. The repo's own build never has them. */
function addPages(dist) {
  writeFileSync(join(dist, "hz.html"), ratePage());
  writeFileSync(join(dist, "look.html"), lookPage());
  mkdirSync(join(dist, "look"));
  for (const { picture } of LOOK_CHANGES) {
    for (const tag of ["before", "after"]) {
      const name = `${tag}-${picture}.png`;
      copyFileSync(join(PICTURES, name), join(dist, "look", name));
    }
  }
}

/** The builds of session 1 (10-08): the missions as they are, and with low counts. */
function sessionOne(head) {
  return [
    {
      key: "missions",
      port: 5180,
      title: "Flippers",
      name: "1. Flippers",
      look: "Two or three games. This is the one to judge.",
      commit: head,
      settings: {},
    },
    {
      key: "short",
      port: 5181,
      title: "Flippers, short missions",
      name: "2. Flippers, short missions",
      look:
        "Then one game here. 3 bumpers, 3 spins, 1 target and 1 orbit are enough, so you soon see " +
        "and hear a finished mission, a new rank and the multiplied bonus. Do not judge the counts here. " +
        "Its texts keep the plural, as in DROP 1 TARGETS.",
      commit: head,
      settings: SHORT_MISSIONS,
    },
  ];
}

/** The builds of session 2 (10-14): the finished phase, with low counts, and the game before it. */
function sessionTwo(head) {
  return [
    {
      key: "finished",
      port: 5180,
      title: "Flippers",
      name: "1. Flippers, the finished build",
      look: "One or two games at 60 Hz, then again at 144 Hz. This is the one to judge.",
      commit: head,
      settings: {},
      pages: true,
    },
    {
      key: "short",
      port: 5181,
      title: "Flippers, short missions",
      name: "2. Flippers, short missions",
      look:
        "The same game, but 3 bumpers, 3 spins, 1 target and 1 orbit are enough. So you soon see " +
        "all ranks and hear all sounds. Do not judge the counts here.",
      commit: head,
      settings: SHORT_MISSIONS,
    },
    {
      key: "before",
      port: 5182,
      title: "Flippers before",
      name: "3. Flippers before the missions",
      look: "Only to compare: bats, plunger and ball should feel the same.",
      commit: run("git", ["rev-parse", "--verify", `${BEFORE}^{commit}`]),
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
      sound: `Turn the sound on, at a moderate volume first. Nobody has listened to the five new
        sounds yet: mission start, the tick in the last five seconds, time up, mission done and
        rank up.`,
      rules: `Shoot the blue cup when the white diamond above it blinks. That starts a mission.
        Then shoot what blinks white.`,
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
      sound: `Turn the sound on, at a moderate volume first. You have not said yet how the five
        sounds of the missions are, so please listen this time: mission start, the tick in the
        last five seconds, time up, mission done and rank up.`,
      rules: `Shoot the blue cup when the white diamond above it blinks. That starts a mission.
        Then shoot what blinks white. A finished mission can raise your rank, and the rank
        multiplies the bonus at the end of each ball.`,
      after: `
      <p class="note">
        Your browser may still have a best rank or a high score from an earlier session at these
        addresses. That is no fault, just leave it.
      </p>

      <h2>What changed since you last played</h2>
      <ul class="plain">
        <li>Crank the Dynamo takes 15 spins instead of 20.</li>
        <li>A diamond that is not lit is not drawn any more. Only the shot that counts blinks.</li>
        <li>The light that runs around the table after a finished mission is as it was. It shows
          white diamonds for a moment at places that are otherwise empty now.</li>
        <li>In low, wide windows and at about 900 x 700 the score panel stands beside the table.</li>
        <li>A long score and MUTED stay inside the bar, and the FPS line is gone.</li>
        <li>The ring of a catch can be seen, and with motion off also that a lit spinner turns.</li>
        <li>The bonus panel stands in the middle of the table and does not touch the bar.</li>
        <li>With the game open in two tabs, the better best rank is kept.</li>
      </ul>

      <h2>After playing: the changed looks</h2>
      <ul>
      ${linkRows([
        {
          address: "5180/look.html",
          name: "Seven changes, before and after",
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
      // No host: Vite then listens on this machine only (T-10-22). No store, because the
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
