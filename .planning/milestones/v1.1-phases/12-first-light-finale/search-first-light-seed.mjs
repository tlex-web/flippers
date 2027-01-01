// Looks for the seed of the game with First Light (12-13, 12 D-37): V11_FIRST_LIGHT_SEED in
// src/harness/first-light-game.ts. Made from search-multiball-seed.mjs of Phase 11.
//
//   node .planning/milestones/v1.1-phases/12-first-light-finale/search-first-light-seed.mjs --minutes 10 --out FILE
//
//   --from 401         the first seed. 1 to 400 are known: 12-MEASUREMENTS.md played them with the
//                      aiming player, whose hand this one is
//   --seeds 4000       how many seeds, from there on
//   --only 379,370     play these seeds instead
//   --minutes N        hand out no new seed after this time (default: no limit). Games that run then
//                      are played to their end
//   --max-steps 22500  give a game up that is not over by then
//   --rank-by 16000    give a game up that is not at Dawnwarden by then
//   --jobs N           child processes (default: free cores less two, at most 5, and at most one for
//                      each 0.5 GB of free memory)
//   --out FILE         also write one JSON line per game, as they end
//   --resume           keep the games that are in --out already, on the same code, and go on: for a
//                      run whose time was over, or to play on with higher limits
//
// Run it again when a rule, the table or the hand of the game has changed while the set
// v1.1-first-light is still open: then another seed may be the short one, and this one may have lost
// a part. A changed number of POINTS changes no ball and needs no new search. After a search put the
// shortest game with all of D-37 into V11_FIRST_LIGHT_SEED, its parts into V11_FIRST_LIGHT_PARTS,
// and new seeds into the controls of first-light-game.test.ts if they fail. Of two games that are
// about as long take the one with all four main shots, or with more of the further parts.
//
// It plays the game itself, playFirstLightGame(), in child processes, loaded with Vite's own
// ssrLoadModule, so nothing is installed. It prints how many games had each part, the games with all
// of D-37, and those that lack exactly one part of it, for the controls. A shorter game only makes
// every later test run shorter: do not search for long.
//
// On 2026-12-31 ten minutes played the seeds 401 to 1707. One of them had a First Light and ended
// within 22,500 steps, 662, and it starts no mission afterwards. So the seed is one of the known three.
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
const FRAME_MS = 1000 / 60;
/** Games shown of each kind, the shortest first. */
const SHOWN = 8;
/** More children than this are only started when --jobs says so. */
const MOST_JOBS = 5;
const TOP_RANK = 5;
/** What D-37 asks for. The rest of what the game counts is welcome and not needed. */
const ASKED = [
  "topRanks",
  "handLaunches",
  "firstLights",
  "mainShots",
  "savedStarts",
  "endsOnTime",
  "missionsAfter",
  "gamesOver",
];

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
  return {
    vite,
    game: await vite.ssrLoadModule("/src/harness/first-light-game.ts"),
    tuning: await vite.ssrLoadModule("/src/game/tuning.ts"),
  };
}

/** A child: plays the seeds it is sent, one JSON line for each game. */
async function child(maxSteps, rankBy) {
  process.on("disconnect", () => process.exit(1));
  const { game, tuning } = await loadGame();
  /** A First Light that starts later than this cannot end in time. */
  const startBy = maxSteps - tuning.FIRST_LIGHT_STEPS - tuning.FIRST_LIGHT_GRACE_STEPS;
  const onStep = (step, counts, { missions, multiball }) => {
    if (step >= maxSteps) throw new Error("given up");
    if (step >= rankBy && missions.getRank() < TOP_RANK) throw new Error("given up");
    if (step >= startBy && counts.endsOnTime === 0 && !multiball.firstLight.isOn()) {
      throw new Error("given up");
    }
  };
  process.on("message", async ({ seed, end }) => {
    if (end) {
      // Behind everything that is still on its way out.
      process.stdout.write("", () => process.exit(0));
      return;
    }
    let line;
    try {
      const { rows, counts } = game.playFirstLightGame(FRAME_MS, seed, { onStep });
      const score = rows.at(-1)[game.V11_FIRST_LIGHT_COLUMNS.indexOf("score")];
      // The names alone: a missing count of main shots has its number behind it.
      const missing = game.missingParts(counts).map((part) => part.split(" ")[0]);
      line = { seed, steps: rows.length, score, counts, missing };
    } catch (error) {
      // Anything else is a fault and ends the search.
      if (error.message !== "given up") throw error;
      line = { seed, givenUp: maxSteps, rankBy };
    }
    process.stdout.write(`${JSON.stringify(line)}\n`);
    // Lets the loss of the parent through between two games.
    await setImmediate();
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
  return Math.max(1, Math.min(cores, MOST_JOBS, Math.floor(freemem() / 2 ** 29)));
}

/** Play the seeds that are missing in `played`, until all are done or the time is over. */
function playAll(seeds, { maxSteps, rankBy, jobs, until }, played, onGame) {
  const known = new Set(played.map((g) => g.seed));
  const missing = seeds.filter((seed) => !known.has(seed));
  const children = new Set();
  process.on("exit", () => {
    for (const one of children) one.kill();
  });
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) {
    process.on(signal, () => process.exit(130));
  }
  return new Promise((resolve, reject) => {
    if (missing.length === 0) resolve(played);
    for (let i = 0; i < Math.min(jobs, missing.length); i++) {
      const one = fork(SELF, ["--child", String(maxSteps), String(rankBy)], {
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
          if (played.length % 100 === 0) console.error(`${played.length} games`);
        }
      });
      let done = false;
      one.on("message", () => {
        const seed = Date.now() < until ? missing.shift() : undefined;
        done = seed === undefined;
        one.send(done ? { end: true } : { seed });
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
      from: { type: "string", default: "401" },
      seeds: { type: "string", default: "4000" },
      only: { type: "string" },
      minutes: { type: "string" },
      "max-steps": { type: "string", default: "22500" },
      "rank-by": { type: "string", default: "16000" },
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
  const from = count("from", values.from);
  const seeds =
    values.only === undefined
      ? Array.from({ length: count("seeds", values.seeds) }, (_, i) => from + i)
      : values.only.split(",").map((text) => count("only", text));
  const maxSteps = count("max-steps", values["max-steps"]);
  const rankBy = count("rank-by", values["rank-by"]);
  const minutes = values.minutes === undefined ? Infinity : count("minutes", values.minutes);
  const jobs = values.jobs === undefined ? await freeJobs() : count("jobs", values.jobs);
  const { vite, game } = await loadGame();
  const names = [...game.V11_FIRST_LIGHT_PARTS, ...game.V11_FIRST_LIGHT_OTHER_COUNTS];
  const cap = game.FIRST_LIGHT_STEP_CAP;
  await vite.close();
  if (maxSteps > cap) throw new Error(`--max-steps ${maxSteps}: a replay ends at ${cap}`);
  if (values.resume && !values.out) throw new Error("--resume needs the --out of the first run");

  const started = Date.now();
  console.error(
    `${new Date(started).toISOString()}, ${seeds.length} seeds from ${seeds[0]} on, up to ` +
      `${maxSteps} steps, Dawnwarden by ${rankBy}, ${minutes} minutes, ${jobs} processes`,
  );
  const { out } = values;
  let before = [];
  if (values.resume && existsSync(out)) {
    const lines = readFileSync(out, "utf8").split("\n").filter(Boolean);
    // Of a seed that was played twice the later game counts. Those given up too early play again.
    before = [...new Map(lines.map((line) => JSON.parse(line)).map((g) => [g.seed, g])).values()];
    const wanted = new Set(seeds);
    before = before.filter(
      (g) => wanted.has(g.seed) && !(g.givenUp < maxSteps) && !(g.rankBy < rankBy),
    );
    console.error(`${before.length} games were played before`);
  } else if (out) writeFileSync(out, "");
  const until = started + minutes * 60_000;
  const all = await playAll(seeds, { maxSteps, rankBy, jobs, until }, before, (line) => {
    if (out) appendFileSync(out, `${line}\n`);
  });
  all.sort((a, b) => a.seed - b.seed);
  console.error(`played in ${Math.round((Date.now() - started) / 1000)} s`);
  if (new Set(all.map((g) => g.seed)).size !== all.length) throw new Error("a seed came twice");

  const games = all.filter((g) => !g.givenUp);
  const lacks = (g) => ASKED.filter((name) => g.missing.includes(name));
  const show = (g) =>
    `  seed ${g.seed}: ${g.steps} steps, ${g.score} points, ` +
    names.map((name) => `${name}=${g.counts[name]}`).join(" ");

  console.log(
    `${all.length} of ${seeds.length} seeds played, up to ${all.at(-1)?.seed}: ${games.length} ` +
      `games ended in time, ${all.length - games.length} were given up`,
  );
  console.log("\nGames with each part:");
  for (const name of names) {
    console.log(`  ${name}: ${games.filter((g) => g.counts[name] > 0).length}`);
  }
  const bySteps = [...games].sort((a, b) => a.steps - b.steps);
  const whole = bySteps.filter((g) => lacks(g).length === 0);
  console.log(`\nGames with all of D-37: ${whole.length}. The shortest:`);
  for (const g of whole.slice(0, SHOWN)) console.log(show(g));
  for (const name of ASKED) {
    const near = bySteps.filter((g) => lacks(g).length === 1 && lacks(g)[0] === name);
    if (near.length === 0) continue;
    console.log(`\nWithout ${name} alone: ${near.length}. The shortest, for a control:`);
    for (const g of near.slice(0, 3)) console.log(show(g));
  }
}

if (process.argv[2] === "--child") await child(Number(process.argv[3]), Number(process.argv[4]));
else {
  await main();
  process.exit(0);
}
