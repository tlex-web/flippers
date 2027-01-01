// Pictures of the table from any commit, through the real renderer (12-UI-SPEC, Acceptance), and
// what a frame costs (11 D-36). Made from .planning/milestones/v1.1-phases/11-lock-multiball-jackpot/look/shots.mjs,
// which still draws the pictures of that phase.
//
//   node .planning/milestones/v1.1-phases/12-first-light-finale/look/shots.mjs --ref <commit|WORK> --out <folder>
//        [--scenes lamps-all,goals-all] [--tag before] [--vision protanopia,tritanopia]
//   node .planning/milestones/v1.1-phases/12-first-light-finale/look/shots.mjs --ref <commit|WORK> --bench together
//        [--wait 60]
//   node .planning/milestones/v1.1-phases/12-first-light-finale/look/shots.mjs --ref HEAD --wait 60
//        --bench first-light-busiest,multiball-busiest,first-light-played
//   node .planning/milestones/v1.1-phases/12-first-light-finale/look/shots.mjs --ref WORK --pairs together-rings-stroked,together
//
// Copies the commit (or, with WORK, the working tree) into a new temporary folder,
// serves that copy with Vite's dev server, and lets headless Chrome draw the scenes of
// scenes.js, the file beside this one. Each picture is the table's canvas alone, without
// the HUD, written to <out>/<tag>-<scene>-<width>x<height>.png, where width x height is
// the window. Without --scenes it draws every scene that 823fa0b can draw too, which is the last
// commit with code before Phase 10. The pages with the HUD come from hud-widths.mjs of Phase 10.
//
// For a scene that is about the payoff of a jackpot it also prints, for each picture, how wide its
// ring is and how it stands out from the table beside it (12-UI-SPEC acceptance 16).
//
// With --vision it takes the picture of each picture again, as Chrome shows it with that color
// deficiency simulated: <out>/<tag>-<scene>-<vision>-<width>x<height>.png.
//
// With --bench it takes no picture but the time: the scene is drawn 600 times for a
// window of 1440 x 900 at pixel ratio 1 and 2, each time to the end, and one line per pixel
// ratio gives the median and the 99th percentile in ms. With --pairs it compares two scenes in
// one browser: ten pairs of runs of 160 frames each, the two runs of a pair in turns. It gives
// the median of each run, the ten differences (second scene less first) and their median.
// --bench takes several scenes, one after the other, each in a browser of its own. Both say the load
// of the computer before, during and after, for each scene, and the version of Chrome.
//
// With --wait <minutes> either of them waits for a quiet moment and then measures at once, all
// scenes in one go. Quiet means: the load of all processors together was below 10 % in each of six
// looks of 5 seconds in a row, so for 30 seconds. When none has come after that many minutes it
// measures nothing, says "no quiet moment in N minutes" and ends with exit 3. Six looks that have
// begun well are looked at to the end, also with --wait 0, which asks whether it is quiet now.
// Whether it stayed quiet is not checked: the loads of each scene say so.
//
// `together+4+5` is `together` with the lamps 4 and 5 lit besides. Other programs that use the
// graphics card, another browser above all, can double the times: run it alone.
//
// Exits 1 when a scene threw or a picture is missing or empty, and 3 as said above. Both servers listen on
// 127.0.0.1 only. Chrome and the servers are stopped and the folder is deleted at the end.
// Nothing is written into the repo but the pictures.

import { spawn, spawnSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer as createHttpServer } from "node:http";
import { cpus, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { createServer as createViteServer } from "vite";

const REPO = fileURLToPath(new URL("../../../../../", import.meta.url));
const SCENES = fileURLToPath(new URL("scenes.js", import.meta.url));
const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
/** What a picture needs from a commit. */
const PARTS = ["src", "index.html", "vite.config.ts", "tsconfig.json", "package.json"];
/** Longest time for all scenes together (ms). A page that never answers ends here. */
const LIMIT_MS = 240_000;
/** A quiet moment: so many looks of LOOK_MS in a row, each with a load below QUIET_LOAD (%). */
const QUIET_LOAD = 10;
const QUIET_LOOKS = 6;
const LOOK_MS = 5000;
/** What the page can be asked for. */
const NOTHING = { scenes: "", bench: "", pairs: "", check: "" };
/** The exit of a run that waited for a quiet moment in vain. */
const NOT_QUIET = 3;
/** What Chrome can simulate, by the names of its protocol. */
const VISIONS = ["protanopia", "deuteranopia", "tritanopia"];
/** The first eight bytes of every PNG. */
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const { values: args } = parseArgs({
  options: {
    ref: { type: "string" },
    out: { type: "string" },
    scenes: { type: "string", default: "" },
    tag: { type: "string", default: "now" },
    bench: { type: "string", default: "" },
    pairs: { type: "string", default: "" },
    vision: { type: "string", default: "" },
    wait: { type: "string" },
  },
});
/** What is timed, one after the other: each scene of --bench, or the one pair. */
const timings = args.pairs
  ? [{ pairs: args.pairs }]
  : args.bench
      .split(",")
      .filter(Boolean)
      .map((bench) => ({ bench }));
const timing = timings.length > 0;
const visions = args.vision.split(",").filter(Boolean);
if (
  !args.ref ||
  !(args.out || timing) ||
  !/^[a-z0-9-]+$/.test(args.tag) ||
  (args.bench && args.pairs) ||
  (args.wait !== undefined && !(timing && /^\d+(\.\d+)?$/.test(args.wait))) ||
  !visions.every((vision) => VISIONS.includes(vision))
) {
  console.error("usage: shots.mjs --ref <commit|WORK> --out <folder> [--scenes a,b] [--tag name]");
  console.error(`                 [--vision ${VISIONS.join(",")}]`);
  console.error("       shots.mjs --ref <commit|WORK> --bench <scene>,... [--wait <minutes>]");
  console.error("       shots.mjs --ref <commit|WORK> --pairs <scene>,<scene> [--wait <minutes>]");
  process.exit(1);
}
const out = resolve(args.out ?? ".");

/** Run a program to its end, or throw with what it said. */
function run(program, programArgs, cwd) {
  const r = spawnSync(program, programArgs, { cwd, encoding: "utf8" });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${program} ${programArgs.join(" ")}: ${r.stderr.trim()}`);
  return r.stdout.trim();
}

/** Put the commit's files, or the working tree's, into `dir`. */
function fillCopy(dir) {
  if (args.ref === "WORK") {
    for (const part of PARTS) cpSync(join(REPO, part), join(dir, part), { recursive: true });
    return "the working tree";
  }
  // The full hash, so that a ref that looks like an option never reaches git archive.
  const verify = ["rev-parse", "--verify", "--end-of-options", `${args.ref}^{commit}`];
  const hash = run("git", verify, REPO);
  run("git", ["archive", "--format=tar", "-o", join(dir, "copy.tar"), hash, ...PARTS], REPO);
  // A relative name: GNU tar takes "C:" for the name of another computer.
  run("tar", ["-xf", "copy.tar"], dir);
  return hash;
}

/** Collect what the page sends: PNG files by name, then one report. */
async function startCollector() {
  const pictures = new Map();
  let finish;
  let report;
  /** Wait for a new report from now on. */
  const expect = () => (report = new Promise((done) => (finish = done)));
  const server = createHttpServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    // The browser asks first whether it may send image/png to another port.
    res.setHeader("Access-Control-Allow-Headers", "content-type");
    if (req.method !== "POST") return void res.writeHead(204).end();
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const body = Buffer.concat(chunks);
      const name = decodeURIComponent((req.url ?? "/").slice(1));
      if (name === "report") finish(JSON.parse(body.toString("utf8")));
      else pictures.set(name, body);
      res.writeHead(204).end();
    });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return {
    server,
    pictures,
    expect,
    report: () => report,
    url: `http://127.0.0.1:${server.address().port}/`,
  };
}

/** Busy and whole time of all processors together since the computer started (ms). */
function processorTime() {
  let busy = 0;
  let whole = 0;
  for (const { times } of cpus()) {
    const sum = Object.values(times).reduce((a, b) => a + b, 0);
    whole += sum;
    busy += sum - times.idle;
  }
  return { busy, whole };
}

/** Load of the computer (%) from one `processorTime()` to another. */
const loadBetween = (a, b) => (100 * (b.busy - a.busy)) / (b.whole - a.whole);

/** Load of the computer over `ms` from now (%). */
async function loadOver(ms) {
  const start = processorTime();
  await sleep(ms);
  return loadBetween(start, processorTime());
}

/** Wait for a quiet moment, at most `minutes` long. Says what it saw and whether one came. */
async function quietMoment(minutes) {
  const start = Date.now();
  const loads = [];
  let inARow = 0;
  while (inARow < QUIET_LOOKS) {
    const load = await loadOver(LOOK_MS);
    loads.push(load);
    inARow = load < QUIET_LOAD ? inARow + 1 : 0;
    if (inARow === 0 && Date.now() - start >= minutes * 60_000) break;
  }
  const quiet = inARow === QUIET_LOOKS;
  const waited = ((Date.now() - start) / 60_000).toFixed(1);
  const [low, middle] = [Math.min(...loads), loads.toSorted((a, b) => a - b)[loads.length >> 1]];
  console.log(
    quiet
      ? `quiet after ${waited} minutes: the last ${QUIET_LOOKS} looks had at most ${Math.max(...loads.slice(-QUIET_LOOKS)).toFixed(1)} % load`
      : `no quiet moment in ${minutes} minutes`,
  );
  console.log(
    `${loads.length} looks of ${LOOK_MS / 1000} s: lowest load ${low.toFixed(1)} %, median ${middle.toFixed(1)} %`,
  );
  return quiet;
}

/** Stop Chrome and its helpers by the id of the process this tool started. */
async function stopChrome(chrome) {
  if (chrome.exitCode !== null || chrome.pid === undefined) return;
  const gone = new Promise((done) => chrome.once("exit", done));
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    chrome.kill();
  }
  await gone;
}

/**
 * The PNG `picture` as Chrome shows it with `vision` simulated. A page of its own shows it, and
 * the answer is a screenshot of that page: the simulation works on what the browser puts on the
 * screen, so a canvas that is read back would not have it.
 */
async function simulate(profile, picture, vision) {
  // Chrome writes its port and the path of its socket into this file.
  const [port, path] = readFileSync(join(profile, "DevToolsActivePort"), "utf8").trim().split("\n");
  const socket = new WebSocket(`ws://127.0.0.1:${port.trim()}${path.trim()}`);
  await new Promise((done, fail) => {
    socket.onopen = done;
    socket.onerror = () => fail(new Error("no connection to Chrome"));
  });
  const waiting = new Map();
  let last = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  };
  const send = async (method, params, sessionId) => {
    const id = ++last;
    const answer = new Promise((done) => waiting.set(id, done));
    socket.send(JSON.stringify({ id, method, params, sessionId }));
    const { result, error } = await answer;
    if (error) throw new Error(`${method}: ${error.message}`);
    return result;
  };
  try {
    // Bytes 16 to 23 of a PNG are its width and its height.
    const [width, height] = [picture.readUInt32BE(16), picture.readUInt32BE(20)];
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const size = { width, height, deviceScaleFactor: 1, mobile: false };
    await send("Emulation.setDeviceMetricsOverride", size, sessionId);
    await send("Emulation.setEmulatedVisionDeficiency", { type: vision }, sessionId);
    const show = `new Promise((done, fail) => {
      document.body.style.margin = "0";
      const image = new Image();
      image.style.display = "block";
      image.onload = () => requestAnimationFrame(() => requestAnimationFrame(() => done(1)));
      image.onerror = fail;
      image.src = "data:image/png;base64,${picture.toString("base64")}";
      document.body.append(image);
    })`;
    await send("Runtime.evaluate", { expression: show, awaitPromise: true }, sessionId);
    const { data } = await send("Page.captureScreenshot", { format: "png" }, sessionId);
    await send("Target.closeTarget", { targetId });
    return Buffer.from(data, "base64");
  } finally {
    socket.close();
  }
}

const dir = mkdtempSync(join(tmpdir(), "flippers-shots-"));
const modules = join(dir, "node_modules");
const problems = [];
let collector;
let vite;
let chrome;
let exit = 0;
try {
  const source = fillCopy(dir);
  symlinkSync(join(REPO, "node_modules"), modules, "junction");
  copyFileSync(SCENES, join(dir, "scenes.js"));
  collector = await startCollector();
  writeFileSync(
    join(dir, "shots.html"),
    `<!doctype html><script type="module" src="/scenes.js" onerror="fetch('${collector.url}report',{method:'POST',body:JSON.stringify({names:[],problems:['scenes.js or a module it needs did not load']})})"></script>\n`,
  );

  vite = await createViteServer({
    root: dir,
    configFile: false,
    // Not in node_modules: that is the repo's own folder behind the junction.
    cacheDir: join(dir, "vite-cache"),
    logLevel: "error",
    server: {
      host: "127.0.0.1",
      port: 0,
      hmr: false,
      watch: null,
      fs: { allow: [dir, join(REPO, "node_modules")] },
      // A page that is cut off from others gets a clock of 5 us, any other one of 100 us.
      headers: {
        "Cross-Origin-Opener-Policy": "same-origin",
        "Cross-Origin-Embedder-Policy": "require-corp",
      },
    },
  });
  await vite.listen();
  const address = `http://127.0.0.1:${vite.httpServer.address().port}/shots.html`;
  /** Let the page do `what` in a browser of its own, which stays open. */
  const ask = async (what) => {
    collector.expect();
    const page = new URL(address);
    for (const [name, value] of Object.entries({ ...NOTHING, ...what })) {
      page.searchParams.set(name, value);
    }
    page.searchParams.set("to", collector.url);
    const profile = mkdtempSync(join(dir, "chrome-"));
    chrome = spawn(
      CHROME,
      [
        "--headless=new",
        `--user-data-dir=${profile}`,
        ...(visions.length > 0 ? ["--remote-debugging-port=0"] : []),
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        "--force-color-profile=srgb",
        page.href,
      ],
      { stdio: "ignore" },
    );
    const failed = new Promise((_, fail) => chrome.once("error", fail));
    let timer;
    const late = new Promise((_, fail) => {
      timer = setTimeout(() => fail(new Error(`no answer in ${LIMIT_MS / 1000} s`)), LIMIT_MS);
    });
    const report = await Promise.race([collector.report(), failed, late]).finally(() =>
      clearTimeout(timer),
    );
    problems.push(...report.problems);
    if (report.names.length === 0) problems.push("no scene was drawn");
    for (const line of report.lines ?? []) console.log(line);
    return { profile, names: report.names };
  };
  /** Time one scene or one pair, with the load around it. The measurement is part of that during it. */
  const measure = async (what) => {
    const seconds = [];
    const before = await loadOver(LOOK_MS);
    const start = processorTime();
    let last = start;
    const watch = setInterval(() => {
      const now = processorTime();
      seconds.push(loadBetween(last, now));
      last = now;
    }, 1000);
    const { profile } = await ask(what).finally(() => clearInterval(watch));
    const during = loadBetween(start, processorTime());
    await stopChrome(chrome);
    const after = await loadOver(LOOK_MS);
    const range = `${Math.min(...seconds).toFixed(0)} to ${Math.max(...seconds).toFixed(0)}`;
    console.log(
      `load before ${before.toFixed(1)} %, during ${during.toFixed(1)} % (${range}), after ${after.toFixed(1)} %`,
    );
    return `Chrome ${readFileSync(join(profile, "Last Version"), "utf8").trim()}`;
  };

  if (args.wait !== undefined) {
    // A wrong name has to show before an hour of waiting and not after it.
    await ask({ check: args.pairs || args.bench });
    await stopChrome(chrome);
  }
  if (problems.length > 0) {
    // Nothing is waited for and nothing is measured.
  } else if (args.wait !== undefined && !(await quietMoment(Number(args.wait)))) {
    exit = NOT_QUIET;
  } else if (timing) {
    let version = "";
    for (const what of timings) version = await measure(what);
    console.log(version);
  } else {
    const { profile, names } = await ask({ scenes: args.scenes });
    mkdirSync(out, { recursive: true });
    for (const name of names) {
      const body = collector.pictures.get(name);
      if (!/^[a-z0-9-]+-\d+x\d+$/.test(name)) {
        problems.push(`not a picture name: ${name}`);
      } else if (!body?.subarray(0, 8).equals(PNG)) {
        problems.push(`${name}: the picture is missing or empty`);
      } else {
        writeFileSync(join(out, `${args.tag}-${name}.png`), body);
        console.log(`${args.tag}-${name}.png  ${body.length} bytes`);
        const [, scene, size] = /^(.+)-(\d+x\d+)$/.exec(name);
        for (const vision of visions) {
          const file = `${args.tag}-${scene}-${vision}-${size}.png`;
          const seen = await Promise.race([simulate(profile, body, vision), sleep(20_000)]);
          if (!seen) throw new Error(`${file}: Chrome did not answer`);
          writeFileSync(join(out, file), seen);
          console.log(`${file}  ${seen.length} bytes`);
        }
      }
    }
  }
  console.log(`drawn from ${source}`);
} catch (error) {
  problems.push(error instanceof Error ? error.message : String(error));
} finally {
  if (chrome) await stopChrome(chrome);
  await vite?.close();
  collector?.server.closeAllConnections();
  collector?.server.close();
  // The junction goes first and alone: behind it is the repo's node_modules.
  if (existsSync(modules)) unlinkSync(modules);
  if (existsSync(modules)) problems.push(`left behind, the junction did not go: ${dir}`);
  else rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
for (const problem of problems) console.error(`shots: ${problem}`);
process.exit(problems.length > 0 ? 1 : exit);
