// The long measurement of the four scripted players (11-12, D-05, D-32).
//
//   node .planning/milestones/v1.1-phases/11-lock-multiball-jackpot/measure-players.mjs
//   node .planning/milestones/v1.1-phases/11-lock-multiball-jackpot/measure-players.mjs --games 100 --lock-rules off
//
//   --players idle,bumpers,aiming,saucer   whom to measure (default: all four)
//   --games 400                            games of each player, with the seeds 1 to this number
//   --jobs N                               child processes (default: free cores less two)
//   --lock-rules on|off                    the switch of Phase 11, always given by name (default: on)
//   --out FILE                             also write one JSON line per game, sorted
//   --root DIR                             play the source of another checkout, e.g. one with
//                                          changed values. It needs a node_modules folder.
//
// Plays whole games with `playMissionGame()` in child processes and sums them up with
// `summarizeGames()`, both from src/harness, loaded with Vite's own ssrLoadModule. So nothing is
// installed, and the numbers mean the same as those of the gate. Prints the tables of
// 11-MEASUREMENTS.md, "Scripted players", and to stderr what it plays and how far it is.
//
// The numbers compare rules and players with each other. They say nothing about how often a
// person gets anywhere.
//
// It uses all the cores it is given for several minutes: never beside `npm run check`. Ctrl+C
// ends its children too, and they end by themselves when the parent is gone.

import { fork, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { availableParallelism, cpus } from "node:os";
import { setImmediate, setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createServer } from "vite";

const SELF = fileURLToPath(import.meta.url);
const REPO = fileURLToPath(new URL("../../../../", import.meta.url));
const PLAYERS = ["idle", "bumpers", "aiming", "saucer"];
/** Games handed to a child at a time: few, so that all children end at about the same time. */
const PART_GAMES = 5;

/** The TypeScript modules of `root`, through Vite. */
async function loadHarness(root) {
  delete process.env.VITE_BALL_RADIUS_M;
  const vite = await createServer({
    root,
    configFile: false,
    mode: "test",
    appType: "custom",
    logLevel: "error",
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  const players = await vite.ssrLoadModule("/src/harness/mission-players.ts");
  const scores = await vite.ssrLoadModule("/src/harness/mission-scores.ts");
  return { vite, players, scores };
}

/** A child: plays the parts it is sent, one JSON line for each game. */
async function child(root, lockRules) {
  process.on("disconnect", () => process.exit(1));
  const { players } = await loadHarness(root);
  process.on("message", async ({ player, first, last, end }) => {
    if (end) {
      // Behind everything that is still on its way out.
      process.stdout.write("", () => process.exit(0));
      return;
    }
    for (let seed = first; seed <= last; seed++) {
      const game = players.playMissionGame(player, seed, { lockRules });
      process.stdout.write(`${JSON.stringify({ player, ...game })}\n`);
      // Lets the loss of the parent through between two games.
      await setImmediate();
    }
    process.send("next");
  });
  process.send("next");
}

function readArguments() {
  const { values } = parseArgs({
    options: {
      players: { type: "string", default: PLAYERS.join() },
      games: { type: "string", default: "400" },
      jobs: { type: "string" },
      "lock-rules": { type: "string", default: "on" },
      out: { type: "string" },
      root: { type: "string", default: REPO },
    },
  });
  const count = (name, text) => {
    const n = Number(text);
    if (!Number.isInteger(n) || n < 1) throw new Error(`--${name} ${text}: not a count`);
    return n;
  };
  const players = values.players.split(",");
  for (const player of players) {
    if (!PLAYERS.includes(player)) throw new Error(`--players: there is no "${player}"`);
  }
  if (new Set(players).size !== players.length) throw new Error("--players: one is named twice");
  const lockRules = values["lock-rules"];
  if (lockRules !== "on" && lockRules !== "off") throw new Error(`--lock-rules ${lockRules}`);
  return {
    players,
    games: count("games", values.games),
    jobs: values.jobs === undefined ? undefined : count("jobs", values.jobs),
    lockRules: lockRules === "on",
    out: values.out,
    root: values.root,
  };
}

/** The cores that nobody used in the last second, less two. */
async function freeCores() {
  const read = () =>
    cpus().map(({ times }) => [times.idle, Object.values(times).reduce((a, b) => a + b, 0)]);
  const before = read();
  await setTimeout(1000);
  const idle = read().reduce((sum, [idleNow, allNow], i) => {
    const all = allNow - before[i][1];
    return sum + (all > 0 ? (idleNow - before[i][0]) / all : 0);
  }, 0);
  return Math.max(1, Math.min(availableParallelism(), Math.floor(idle)) - 2);
}

/** Play all parts, and give the games back by player, in the order of their seeds. */
function playAll({ players, games, lockRules, root }, jobs) {
  const parts = [];
  for (const player of players) {
    for (let first = 1; first <= games; first += PART_GAMES) {
      parts.push({ player, first, last: Math.min(games, first + PART_GAMES - 1) });
    }
  }
  const total = players.length * games;
  const played = [];
  const children = new Set();
  const endChildren = () => {
    for (const one of children) one.kill();
  };
  process.on("exit", endChildren);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) {
    process.on(signal, () => process.exit(130));
  }

  return new Promise((resolve, reject) => {
    for (let i = 0; i < Math.min(jobs, parts.length); i++) {
      const one = fork(SELF, ["--child", root, lockRules ? "on" : "off"], {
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
          if (played.length % 50 === 0) console.error(`${played.length} of ${total} games`);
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
  }).then((all) => {
    const byPlayer = new Map();
    for (const player of players) {
      const own = all.filter((g) => g.player === player).sort((a, b) => a.seed - b.seed);
      const seeds = own.map((g) => g.seed);
      if (seeds.length !== games || seeds.some((seed, i) => seed !== i + 1)) {
        throw new Error(`${player}: not every seed from 1 to ${games} came once: ${seeds}`);
      }
      byPlayer.set(player, own);
    }
    return byPlayer;
  });
}

const whole = (x) => Math.round(x).toLocaleString("en-US");
const measured = ({ mean, error }) => `${whole(mean)} ± ${whole(error)}`;

function printTables(byPlayer, { summarizeGames, limitsOf }) {
  const rows = [...byPlayer].map(([player, games]) => ({ player, games, r: summarizeGames(games) }));
  const seeds = (n) => `${n} (1 to ${n})`;
  console.log(`
| Player | Games (seeds) | Points per game | Points per 60 s in play | In play per game | Missions started, done, failed | Rank at the end, 1 to 5 | Longest game |
|---|---|---|---|---|---|---|---|`);
  for (const { player, r } of rows) {
    console.log(
      `| ${player} | ${seeds(r.games)} | ${measured(r.score)} | ${measured(r.perMinute)} | ` +
        `${r.seconds.toFixed(1)} s | ${whole(r.started)}, ${whole(r.completed)}, ${whole(r.failed)} | ` +
        `${r.ranks.join(", ")} | ${whole(r.longestSteps)} steps |`,
    );
  }
  console.log(`
| Player | Balls locked | Games with a lock | Double Dawns | Jackpots | Jackpots per Double Dawn | Balls saved | Points of one game scatter by |
|---|---|---|---|---|---|---|---|`);
  for (const { player, r } of rows) {
    const share = r.gamesWithLock / r.games;
    const error = Math.sqrt((share * (1 - share)) / r.games);
    console.log(
      `| ${player} | ${r.locks} | ${r.gamesWithLock} (${(100 * share).toFixed(1)}% ± ${(100 * error).toFixed(1)}) | ` +
        `${r.multiballs} | ${r.jackpots} | ${r.multiballs ? (r.jackpots / r.multiballs).toFixed(2) : "none"} | ` +
        `${r.savedInMultiball} | ${whole(r.score.error * Math.sqrt(r.games))} |`,
    );
  }

  const of = Object.fromEntries(rows.map(({ player, r }) => [player, r]));
  if (PLAYERS.some((player) => !of[player])) return;
  /** a / b with its error, for two means that do not hang together. */
  const ratio = (a, b) => {
    const mean = a.mean / b.mean;
    return `${mean.toFixed(3)} ± ${(mean * Math.hypot(a.error / a.mean, b.error / b.mean)).toFixed(3)}`;
  };
  const limits = (player, value) => limitsOf({ ...value, games: of[player].games });
  const { idle, bumpers, aiming, saucer } = of;
  const floor = limits("aiming", aiming.score).floor / limits("idle", idle.score).ceiling;
  const ceiling =
    limits("saucer", saucer.perMinute).ceiling / limits("aiming", aiming.perMinute).floor;
  console.log(`
| D-32 | Asked | Measured | At the limits of the gate |
|---|---|---|---|
| Aiming against bumpers, per game | at least 1.15 | ${ratio(aiming.score, bumpers.score)} | not asked |
| Aiming against idle, per game | at least 4 | ${ratio(aiming.score, idle.score)} | ${floor.toFixed(2)}, at least 4 |
| Saucer against aiming, per minute | at most 1.15 | ${ratio(saucer.perMinute, aiming.perMinute)} | ${ceiling.toFixed(3)}, at most 1.15 |
| Saucer against aiming, per game | not judged | ${ratio(saucer.score, aiming.score)} | |
`);
  for (const { player, r } of rows) {
    const numbers = (m) => `{ mean: ${Math.round(m.mean)}, error: ${Math.round(m.error)} }`;
    console.log(`${player}: score ${numbers(r.score)}, perMinute ${numbers(r.perMinute)}`);
  }
}

async function main() {
  const wanted = readArguments();
  const git = (...args) =>
    spawnSync("git", ["-C", wanted.root, ...args], { encoding: "utf8" }).stdout?.trim() ?? "";
  const changed = git("status", "--porcelain", "--", "src");
  const jobs = wanted.jobs ?? (await freeCores());
  console.error(
    `${new Date().toISOString()}, commit ${git("rev-parse", "--short", "HEAD") || "unknown"}` +
      `${changed ? ", with changes in src that are not committed" : ""}, lock rules ` +
      `${wanted.lockRules ? "on" : "off"}, ${wanted.players.join(", ")}, seeds 1 to ` +
      `${wanted.games}, ${jobs} processes`,
  );
  const started = Date.now();
  const byPlayer = await playAll(wanted, jobs);
  console.error(`played in ${Math.round((Date.now() - started) / 1000)} s`);
  if (wanted.out) {
    const lines = [...byPlayer.values()].flat().map((game) => JSON.stringify(game));
    writeFileSync(wanted.out, `${lines.join("\n")}\n`);
  }
  const { vite, scores } = await loadHarness(wanted.root);
  printTables(byPlayer, scores);
  await vite.close();
}

if (process.argv[2] === "--child") await child(process.argv[3], process.argv[4] === "on");
else {
  await main();
  process.exit(0);
}
