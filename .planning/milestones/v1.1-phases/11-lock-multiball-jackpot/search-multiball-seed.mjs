// Looks for the seed of the game with two balls (11-18, 11 D-35): V11_MULTIBALL_SEED in
// src/harness/multiball-game.ts.
//
//   node .planning/milestones/v1.1-phases/11-lock-multiball-jackpot/search-multiball-seed.mjs
//
//   --seeds 2000       play the seeds 1 to this number
//   --max-steps 14000  give a game up that is not over by then
//   --jobs N           child processes (default: free cores less two, and at most one for each 0.5 GB
//                      of free memory)
//   --out FILE         also write one JSON line per game, as they end
//   --resume           keep the games that are in --out already, on the same code: for a run that
//                      broke off, or to play on with a higher --max-steps
//
// Run it again when a rule, a value, the table or the hand of the game has changed while the set
// v1.1-multiball is still open. Then put one of the shortest games with every part into
// V11_MULTIBALL_SEED, best one with many saved starts, relits and jackpots, and new seeds into the
// controls of multiball-game.test.ts if they fail. On 2026-12-27, 21 of 2,000 seeds had every part
// within 20,000 steps, 5 of them within 14,000 and none within 12,000.
//
// It plays the game itself, playMultiballGame(), in child processes, loaded with Vite's own
// ssrLoadModule, so nothing is installed. A game is given up as soon as it cannot have every part
// within --max-steps: every test that plays the chosen game takes as long as the game is. No replay
// may be longer than 20,000 steps (STEP_CAP in src/harness/replay-drive.ts). It prints how many
// games had each part, the games with all of them, and those that miss the least of the games
// without a lock, a hit of two balls or a jackpot, for the controls.
//
// The seeds hold for Node only (11-16-SUMMARY.md). Never run it beside `npm run check`. Ctrl+C ends
// its children too, and they end by themselves when the parent is gone.

import { fork } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism, cpus, freemem } from "node:os";
import { setImmediate, setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createServer } from "vite";

const SELF = fileURLToPath(import.meta.url);
const REPO = fileURLToPath(new URL("../../../../", import.meta.url));
/** Seeds handed to a child at a time: few, so that all children end at about the same time. */
const PART_SEEDS = 10;
const FRAME_MS = 1000 / 60;
/** Games shown of each kind, the shortest or fullest first. */
const SHOWN = 8;
/**
 * From the catch that locks a ball to the end of a game with every part it takes more steps than
 * this. The save brings every ball back for the first 1,440 steps of Double Dawn, and after that
 * two balls have to be lost.
 */
const LEAST_AFTER_LOCK = 1440;
/** The parts that need no Double Dawn. */
const WITHOUT_MULTIBALL = ["firstLocksLit", "locks", "ballsLostAfter", "gamesOver"];
/** What the three controls lack. */
const CONTROLS = ["locks", "ballHits", "jackpots"];

async function loadGame() {
  delete process.env.VITE_BALL_RADIUS_M;
  const vite = await createServer({
    root: REPO,
    configFile: false,
    mode: "test",
    appType: "custom",
    logLevel: "error",
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  return { vite, game: await vite.ssrLoadModule("/src/harness/multiball-game.ts") };
}

/** A child: plays the seeds it is sent, one JSON line for each game. */
async function child(maxSteps) {
  process.on("disconnect", () => process.exit(1));
  const { game } = await loadGame();
  const inMultiball = game.V11_MULTIBALL_PARTS.filter((name) => !WITHOUT_MULTIBALL.includes(name));
  /** Throws when the game cannot have every part in time. */
  const onStep = (step, counts, { multiball }) => {
    if (step >= maxSteps) throw new Error("given up");
    if (step < maxSteps - LEAST_AFTER_LOCK) return;
    if (multiball.isActive() || multiball.isJackpotLit()) return;
    if (inMultiball.some((name) => counts[name] === 0)) throw new Error("given up");
  };
  process.on("message", async ({ seeds, end }) => {
    if (end) {
      // Behind everything that is still on its way out.
      process.stdout.write("", () => process.exit(0));
      return;
    }
    for (const seed of seeds) {
      let line;
      try {
        const { rows, counts } = game.playMultiballGame(FRAME_MS, seed, { onStep });
        const score = rows.at(-1)[game.V11_MULTIBALL_COLUMNS.indexOf("score")];
        line = { seed, steps: rows.length, score, counts };
      } catch (error) {
        // Anything else is a fault and ends the search.
        if (error.message !== "given up") throw error;
        line = { seed, givenUp: maxSteps };
      }
      process.stdout.write(`${JSON.stringify(line)}\n`);
      // Lets the loss of the parent through between two games.
      await setImmediate();
    }
    process.send("next");
  });
  process.send("next");
}

/** The cores that nobody used in the last second, less two, and one per 0.5 GB that is free. */
async function freeJobs() {
  const read = () =>
    cpus().map(({ times }) => [times.idle, Object.values(times).reduce((a, b) => a + b, 0)]);
  const before = read();
  await setTimeout(1000);
  const idle = read().reduce((sum, [idleNow, allNow], i) => {
    const all = allNow - before[i][1];
    return sum + (all > 0 ? (idleNow - before[i][0]) / all : 0);
  }, 0);
  const cores = Math.min(availableParallelism(), Math.floor(idle)) - 2;
  return Math.max(1, Math.min(cores, Math.floor(freemem() / 2 ** 29)));
}

/** Play what is missing in `played`, and give all games back in the order of their seeds. */
function playAll(seeds, maxSteps, jobs, played, onGame) {
  const known = new Set(played.map((g) => g.seed));
  const missing = [];
  for (let seed = 1; seed <= seeds; seed++) if (!known.has(seed)) missing.push(seed);
  const parts = [];
  for (let i = 0; i < missing.length; i += PART_SEEDS) {
    parts.push({ seeds: missing.slice(i, i + PART_SEEDS) });
  }
  const children = new Set();
  process.on("exit", () => {
    for (const one of children) one.kill();
  });
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) {
    process.on(signal, () => process.exit(130));
  }
  return new Promise((resolve, reject) => {
    if (parts.length === 0) resolve(played);
    for (let i = 0; i < Math.min(jobs, parts.length); i++) {
      const one = fork(SELF, ["--child", String(maxSteps)], {
        stdio: ["ignore", "pipe", "inherit", "ipc"],
      });
      children.add(one);
      let rest = "";
      one.stdout.setEncoding("utf8");
      one.stdout.on("data", (text) => {
        const lines = (rest + text).split("\n");
        rest = lines.pop();
        for (const line of lines) {
          played.push(JSON.parse(line));
          onGame(line);
          if (played.length % 200 === 0) console.error(`${played.length} of ${seeds} games`);
        }
      });
      let done = false;
      one.on("message", () => {
        const part = parts.shift();
        done = !part;
        one.send(part ?? { end: true });
      });
      // "close" comes after the last line of its output.
      one.on("close", (code) => {
        children.delete(one);
        if (!done || code !== 0) {
          reject(new Error(`a child ended with ${code}: see its message above`));
        } else if (children.size === 0) resolve(played);
      });
    }
  });
}

async function main() {
  const { values } = parseArgs({
    options: {
      seeds: { type: "string", default: "2000" },
      "max-steps": { type: "string", default: "14000" },
      jobs: { type: "string" },
      out: { type: "string" },
      resume: { type: "boolean", default: false },
    },
  });
  const count = (name, text) => {
    const n = Number(text);
    if (!Number.isInteger(n) || n < 1) throw new Error(`--${name} ${text}: not a count`);
    return n;
  };
  const seeds = count("seeds", values.seeds);
  const maxSteps = count("max-steps", values["max-steps"]);
  const jobs = values.jobs === undefined ? await freeJobs() : count("jobs", values.jobs);
  const { vite, game } = await loadGame();
  const names = [...game.V11_MULTIBALL_PARTS];
  await vite.close();

  console.error(
    `${new Date().toISOString()}, seeds 1 to ${seeds}, up to ${maxSteps} steps, ${jobs} processes`,
  );
  const started = Date.now();
  const { out } = values;
  let before = [];
  if (values.resume) {
    if (out && existsSync(out)) before = readFileSync(out, "utf8").split("\n").filter(Boolean);
    // Of a seed that was played twice the later game counts. Those given up too early play again.
    before = [...new Map(before.map((line) => JSON.parse(line)).map((g) => [g.seed, g])).values()];
    before = before.filter((g) => g.seed <= seeds && !(g.givenUp < maxSteps));
    console.error(`${before.length} games were played before`);
  } else if (out) writeFileSync(out, "");
  const all = await playAll(seeds, maxSteps, jobs, before, (line) => {
    if (out) appendFileSync(out, `${line}\n`);
  });
  all.sort((a, b) => a.seed - b.seed);
  console.error(`played in ${Math.round((Date.now() - started) / 1000)} s`);
  if (all.length !== seeds || all.some((g, i) => g.seed !== i + 1)) {
    throw new Error("not every seed came once");
  }

  const games = all.filter((g) => !g.givenUp);
  const missing = (g) => names.filter((name) => !(g.counts[name] > 0));
  const show = (g) =>
    `  seed ${g.seed}: ${g.steps} steps, ${g.score} points, ` +
    (missing(g).length > 0
      ? `no ${missing(g).join(", ")}`
      : names.map((name) => `${name}=${g.counts[name]}`).join(" "));

  console.log(`${games.length} games ended in time, ${all.length - games.length} were given up`);
  console.log("\nGames with each part:");
  for (const name of names) {
    console.log(`  ${name}: ${games.filter((g) => g.counts[name] > 0).length}`);
  }
  const whole = games.filter((g) => missing(g).length === 0).sort((a, b) => a.steps - b.steps);
  console.log(`\nGames with every part: ${whole.length}. The shortest:`);
  for (const g of whole.slice(0, SHOWN)) console.log(show(g));
  const near = games.filter((g) => missing(g).length === 1);
  console.log(`\nGames that miss one part: ${near.length}, by that part:`);
  for (const name of names) {
    const own = near.filter((g) => missing(g)[0] === name).length;
    if (own > 0) console.log(`  ${name}: ${own}`);
  }
  for (const name of CONTROLS) {
    const without = games
      .filter((g) => missing(g).includes(name))
      .sort((a, b) => missing(a).length - missing(b).length || a.steps - b.steps);
    console.log(`\nWithout ${name}: ${without.length}. Those that miss the least:`);
    for (const g of without.slice(0, 3)) console.log(show(g));
  }
}

if (process.argv[2] === "--child") await child(Number(process.argv[3]));
else {
  await main();
  process.exit(0);
}
