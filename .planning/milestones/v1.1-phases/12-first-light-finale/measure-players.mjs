// The long measurement of the four scripted players, with the finale (12-11, 12 D-35, D-36).
// Made from the script of Phase 11, 11-lock-multiball-jackpot/measure-players.mjs.
//
//   node .planning/milestones/v1.1-phases/12-first-light-finale/measure-players.mjs --jobs 5 --out FILE --resume
//   node .planning/milestones/v1.1-phases/12-first-light-finale/measure-players.mjs --players aiming --games 100 --from-dawnwarden
//
//   --players idle,bumpers,aiming,saucer   whom to measure (default: all four)
//   --games 400                            games of each player, with the seeds 1 to this number
//   --jobs N                               child processes (default: free cores less two, and no
//                                          more than the free memory has room for)
//   --lock-rules on|off                    the switch of Phase 11, always given by name (default: on)
//   --finale-rules on|off                  the switch of the finale, the same way (default: on)
//   --from-dawnwarden                      games that begin at the top rank and are left after the
//                                          Double Dawn that follows the first First Light, with a
//                                          table of their own. Needs both rules.
//   --out FILE                             one JSON line per game, written as soon as it is played,
//                                          behind a first line that says what was measured. Sorted
//                                          at the end. A file that is there is not written over.
//   --resume                               go on with the file of --out: only games that are not in
//                                          it are played. Without that file it starts one, so the
//                                          same command can be given again after each stop.
//                                          Refused when the file is of other rules or other code.
//   --root DIR                             play the source of another checkout, e.g. one with
//                                          changed values. It needs a node_modules folder.
//
// Plays whole games with `playMissionGame()`, and games from Dawnwarden with the function of the
// probe in the soak, `playFromDawnwarden()`, in child processes, and sums them up with
// `summarizeGames()`. All three are from src/harness, loaded with Vite's own ssrLoadModule. So
// nothing is installed, and the numbers mean the same as those of the gates. Prints the tables of
// 12-MEASUREMENTS.md, and to stderr what it plays and how far it is.
//
// The numbers compare rules and players with each other. They say nothing about how often a
// person gets anywhere.
//
// It uses all the cores it is given for a long time: never beside `npm run check`. Ctrl+C ends its
// children too, and they end by themselves, after the game they play, when the parent is gone.

import { fork, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { availableParallelism, cpus, freemem } from "node:os";
import { join } from "node:path";
import { setImmediate, setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createServer } from "vite";

const SELF = fileURLToPath(import.meta.url);
const REPO = fileURLToPath(new URL("../../../../", import.meta.url));
const PLAYERS = ["idle", "bumpers", "aiming", "saucer"];
/** Jackpots of one Double Dawn of the aiming player (11-MEASUREMENTS.md). */
const DOUBLE_DAWN_JACKPOTS = 1.83;
/** What a child needs of the memory (170 MB on 2026-12-31), and what is left to the others (bytes). */
const CHILD_MEMORY = 0.2 * 1024 ** 3;
const LEFT_MEMORY = 1.5 * 1024 ** 3;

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
  const probe = await vite.ssrLoadModule("/src/harness/first-light-probe.ts");
  const scores = await vite.ssrLoadModule("/src/harness/mission-scores.ts");
  return { vite, players, probe, scores };
}

/** A child: plays the games it is sent, one JSON line for each. */
async function child(root, { lockRules, finaleRules, fromDawnwarden }) {
  process.on("disconnect", () => process.exit(1));
  const { players, probe } = await loadHarness(root);
  process.on("message", async ({ player, seed, end }) => {
    if (end) {
      // Behind everything that is still on its way out.
      process.stdout.write("", () => process.exit(0));
      return;
    }
    const game = fromDawnwarden
      ? probe.playFromDawnwarden(player, seed)
      : players.playMissionGame(player, seed, { lockRules, finaleRules });
    process.stdout.write(`${JSON.stringify({ player, ...game })}\n`);
    // Lets the loss of the parent through between two games.
    await setImmediate();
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
      "finale-rules": { type: "string", default: "on" },
      "from-dawnwarden": { type: "boolean", default: false },
      out: { type: "string" },
      resume: { type: "boolean", default: false },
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
  const isOn = (name) => {
    const value = values[name];
    if (value !== "on" && value !== "off") throw new Error(`--${name} ${value}: on or off`);
    return value === "on";
  };
  const rules = {
    lockRules: isOn("lock-rules"),
    finaleRules: isOn("finale-rules"),
    fromDawnwarden: values["from-dawnwarden"],
  };
  if (rules.fromDawnwarden && !(rules.lockRules && rules.finaleRules)) {
    throw new Error("--from-dawnwarden: without both rules there is no First Light");
  }
  if (values.resume && !values.out) throw new Error("--resume needs the file of --out");
  if (values.out && !values.resume && existsSync(values.out)) {
    throw new Error(`${values.out} is there already: --resume goes on with it, or name another`);
  }
  return {
    players,
    games: count("games", values.games),
    jobs: values.jobs === undefined ? undefined : count("jobs", values.jobs),
    rules,
    out: values.out,
    root: values.root,
  };
}

/** The cores that nobody used in the last second, less two, as far as the memory goes. */
async function freeCores() {
  const read = () =>
    cpus().map(({ times }) => [times.idle, Object.values(times).reduce((a, b) => a + b, 0)]);
  const before = read();
  await setTimeout(1000);
  const idle = read().reduce((sum, [idleNow, allNow], i) => {
    const all = allNow - before[i][1];
    return sum + (all > 0 ? (idleNow - before[i][0]) / all : 0);
  }, 0);
  const cores = Math.min(availableParallelism(), Math.floor(idle)) - 2;
  return Math.max(1, Math.min(cores, Math.floor((freemem() - LEFT_MEMORY) / CHILD_MEMORY)));
}

/**
 * What a game hangs on: the source without its tests, and the packages. Read from the disk and not
 * from the commit, so that a change that is not committed counts and a commit of documents does not.
 */
function codeOf(root) {
  const files = readdirSync(join(root, "src"), { recursive: true })
    .map((file) => `src/${String(file).replaceAll("\\", "/")}`)
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
    .sort();
  const hash = createHash("sha1");
  for (const file of [...files, "package-lock.json"]) {
    const path = join(root, file);
    if (existsSync(path)) hash.update(`${file}\n${readFileSync(path, "utf8")}\n`);
  }
  return hash.digest("hex").slice(0, 12);
}

/**
 * The games of an earlier run in `out`. A run that was stopped while it wrote leaves half a line at
 * the end: that game is played again. Throws when the file is of other rules or other code.
 */
function readPlayed(out, measured) {
  const lines = readFileSync(out, "utf8").split("\n");
  const rest = lines.pop();
  if (rest) console.error("the last line is not whole: its game is played again");
  const before = JSON.parse(lines.shift() ?? "{}").measured;
  for (const key of ["code", "lockRules", "finaleRules", "fromDawnwarden"]) {
    if (before?.[key] === measured[key]) continue;
    throw new Error(`--resume: ${key} is ${measured[key]} now, and ${before?.[key]} in ${out}`);
  }
  // The same game is the same line, should it be there twice.
  const games = lines.map((line) => JSON.parse(line));
  return [...new Map(games.map((g) => [`${g.player} ${g.seed}`, g])).values()];
}

/**
 * Play all games that are not in `before`, and hand each new one to `onGame` at once. Gives all
 * games by player, in the order of their seeds.
 */
function playAll({ players, games, rules, root }, jobs, before, onGame) {
  const isWanted = (g) => players.includes(g.player) && g.seed <= games;
  const played = before.filter(isWanted);
  const have = new Set(played.map((g) => `${g.player} ${g.seed}`));
  const todo = [];
  for (const player of players) {
    for (let seed = 1; seed <= games; seed++) {
      if (!have.has(`${player} ${seed}`)) todo.push({ player, seed });
    }
  }
  const total = players.length * games;
  const started = Date.now();
  let steps = 0;
  const children = new Set();
  const endChildren = () => {
    for (const one of children) one.kill();
  };
  process.on("exit", endChildren);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) {
    process.on(signal, () => process.exit(130));
  }

  return new Promise((resolve, reject) => {
    if (todo.length === 0) resolve();
    for (let i = Math.min(jobs, todo.length); i > 0; i--) {
      const one = fork(SELF, ["--child", root, JSON.stringify(rules)], {
        stdio: ["ignore", "pipe", "inherit", "ipc"],
      });
      children.add(one);
      let rest = "";
      one.stdout.setEncoding("utf8");
      one.stdout.on("data", (text) => {
        const lines = (rest + text).split("\n");
        rest = lines.pop();
        for (const line of lines) {
          const game = JSON.parse(line);
          played.push(game);
          steps += game.steps;
          onGame(line);
          if (played.length % 25 !== 0) continue;
          const seconds = (Date.now() - started) / 1000;
          console.error(
            `${played.length} of ${total} games, ${Math.round(seconds)} s, ` +
              `${Math.round(steps / seconds)} steps a second`,
          );
        }
      });
      let done = false;
      one.on("message", () => {
        const next = todo.shift();
        done = !next;
        one.send(next ?? { end: true });
      });
      // "close" comes after the last line of its output.
      one.on("close", (code) => {
        children.delete(one);
        if (!done || code !== 0) {
          reject(new Error(`a child ended with ${code}: see its message above`));
        } else if (children.size === 0) resolve();
      });
    }
  }).then(() => {
    const byPlayer = new Map();
    for (const player of players) {
      const own = played.filter((g) => g.player === player).sort((a, b) => a.seed - b.seed);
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
const fine = ({ mean, error }) => `${mean.toFixed(2)} ± ${error.toFixed(2)}`;
const seedsOf = (n) => `${n} (1 to ${n})`;

/** The games from Dawnwarden: what one First Light brings, in the columns of 12-RESEARCH.md. */
function printFirstLights(byPlayer, { summarizeGames }) {
  const rows = [...byPlayer].map(([player, games]) => ({
    player,
    games,
    r: summarizeGames(games),
  }));
  console.log(`
| Player | Games (seeds) | First Lights | Ended on time | Jackpots each | Left orbit | Right orbit | Targets | Saucer | Points each | Balls saved each | Length in s |
|---|---|---|---|---|---|---|---|---|---|---|---|`);
  for (const { player, games, r } of rows) {
    const lit = games.filter((g) => g.firstLights > 0);
    const mean = (of) => lit.reduce((sum, g) => sum + of(g), 0) / lit.length;
    const each = (of) => {
      const m = mean(of);
      return { mean: m, error: Math.sqrt(mean((g) => (of(g) - m) ** 2) / lit.length) };
    };
    const shots = ["leftOrbit", "rightOrbit", "target", "saucer"].map((shot) =>
      mean((g) => g.shots[shot]).toFixed(2),
    );
    const { jackpots, points } = r.perFirstLight;
    console.log(
      `| ${player} | ${seedsOf(r.games)} | ${r.firstLights} | ${r.firstLightEnds} | ` +
        `${fine(jackpots)} | ${shots.join(" | ")} | ${measured(points)} | ` +
        `${fine(each((g) => g.firstLightSaved))} | ${fine(each((g) => g.firstLightSeconds))} |`,
    );
  }
  console.log("");
  for (const { player, r } of rows) {
    const { jackpots, points } = r.perFirstLight;
    console.log(
      `One First Light, ${player} player: ${fine(jackpots)} jackpots, ${measured(points)} points, ` +
        `${r.firstLights} First Lights`,
    );
    console.log(
      `That is ${(jackpots.mean / DOUBLE_DAWN_JACKPOTS).toFixed(1)} times the ` +
        `${DOUBLE_DAWN_JACKPOTS} jackpots of a Double Dawn of the aiming player`,
    );
  }
  const aiming = rows.find(({ player }) => player === "aiming")?.r;
  if (!aiming) return;
  const { mean, error } = aiming.perFirstLight.jackpots;
  console.log(
    `\nFIRST_LIGHT_REFERENCE: { mean: ${mean.toFixed(2)}, error: ${error.toFixed(2)}, ` +
      `games: ${aiming.firstLights} }`,
  );
}

function printTables(byPlayer, { summarizeGames, limitsOf }) {
  const rows = [...byPlayer].map(([player, games]) => ({
    player,
    games,
    r: summarizeGames(games),
  }));
  console.log(`
| Player | Games (seeds) | Points per game | Points per 60 s in play | In play per game | Missions started, done, failed | Rank at the end, 1 to 5 | Longest game |
|---|---|---|---|---|---|---|---|`);
  for (const { player, r } of rows) {
    console.log(
      `| ${player} | ${seedsOf(r.games)} | ${measured(r.score)} | ${measured(r.perMinute)} | ` +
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
  console.log(`
| Player | Games that end at Dawnwarden | Games with a First Light | First Lights | Ended on time | Their jackpots | Jackpots per First Light | Their points | Points per First Light | Their balls saved |
|---|---|---|---|---|---|---|---|---|---|`);
  for (const { player, games, r } of rows) {
    const { jackpots, points } = r.perFirstLight;
    const none = r.firstLights === 0;
    console.log(
      `| ${player} | ${r.ranks[4]} | ${games.filter((g) => g.firstLights > 0).length} | ` +
        `${r.firstLights} | ${r.firstLightEnds} | ${r.firstLightJackpots} | ` +
        `${none ? "none" : fine(jackpots)} | ${whole(r.firstLightPoints)} | ` +
        `${none ? "none" : measured(points)} | ${r.firstLightSaved} |`,
    );
  }
  console.log(
    "\nThe jackpots of Double Dawn, in the table above it, have those of the Double Dawn after a " +
      "First Light in them. That one has no start of its own, so it is not among the Double Dawns.",
  );

  const of = Object.fromEntries(rows.map(({ player, r }) => [player, r]));
  if (PLAYERS.some((player) => !of[player])) return;
  /** a / b with its error, for two means that do not hang together. */
  const ratio = (a, b) => {
    const mean = a.mean / b.mean;
    return `${mean.toFixed(3)} ± ${(mean * Math.hypot(a.error / a.mean, b.error / b.mean)).toFixed(3)}`;
  };
  const limits = (player, value) => limitsOf({ ...value, games: of[player].games });
  const { idle, bumpers, aiming, saucer } = of;
  // The gate judges the means without First Light, so its limits are theirs (12-12).
  const gate = (player, mean) => limits(player, of[player].withoutFirstLight[mean]);
  const floor = gate("aiming", "score").floor / gate("idle", "score").ceiling;
  const ceiling = gate("saucer", "perMinute").ceiling / gate("aiming", "perMinute").floor;
  // "Kept" is about the measured ratio. mission-scores.test.ts asks two of them at the limits too.
  const kept = (holds) => (holds ? "kept" : "missed");
  const least = (a, b, limit) => kept(a.mean / b.mean >= limit);
  console.log(`
| Without First Light | Points per game | Limits | Points per 60 s in play | Limits |
|---|---|---|---|---|`);
  for (const { player, r } of rows) {
    const { score, perMinute } = r.withoutFirstLight;
    const range = ({ floor, ceiling }) => `${whole(floor)} to ${whole(ceiling)}`;
    console.log(
      `| ${player} | ${measured(score)} | ${range(gate(player, "score"))} | ` +
        `${measured(perMinute)} | ${range(gate(player, "perMinute"))} |`,
    );
  }
  console.log(`
| 11 D-32 | Asked | At the limits of the gate, without First Light | Measured | Kept |
|---|---|---|---|---|
| Aiming against bumpers, per game | at least 1.15 | not asked | ${ratio(aiming.score, bumpers.score)} | ${least(aiming.score, bumpers.score, 1.15)} |
| Aiming against idle, per game | at least 4 | ${floor.toFixed(2)}: ${kept(floor >= 4)} there | ${ratio(aiming.score, idle.score)} | ${least(aiming.score, idle.score, 4)} |
| Saucer against aiming, per minute | at most 1.15 | ${ceiling.toFixed(3)}: ${kept(ceiling <= 1.15)} there | ${ratio(saucer.perMinute, aiming.perMinute)} | ${kept(saucer.perMinute.mean / aiming.perMinute.mean <= 1.15)} |

Saucer against aiming, per game, not judged: ${ratio(saucer.score, aiming.score)}
`);
  for (const { player, r } of rows) {
    const numbers = (m) => `{ mean: ${Math.round(m.mean)}, error: ${Math.round(m.error)} }`;
    console.log(`${player}: score ${numbers(r.score)}, perMinute ${numbers(r.perMinute)}`);
    const { score, perMinute } = r.withoutFirstLight;
    console.log(`  without First Light: ${numbers(score)}, perMinute ${numbers(perMinute)}`);
  }
}

async function main() {
  const wanted = readArguments();
  const git = (...args) =>
    spawnSync("git", ["-C", wanted.root, ...args], { encoding: "utf8" }).stdout?.trim() ?? "";
  const changed = git("status", "--porcelain", "--", "src");
  const jobs = wanted.jobs ?? (await freeCores());
  const { rules, out } = wanted;
  const commit = git("rev-parse", "--short", "HEAD") || "unknown";
  const measuredNow = { commit, code: codeOf(wanted.root), ...rules };
  const before = out && existsSync(out) ? readPlayed(out, measuredNow) : [];
  const onOff = (rule) => (rule ? "on" : "off");
  console.error(
    `${new Date().toISOString()}, commit ${commit}` +
      `${changed ? ", with changes in src that are not committed" : ""}, code ${measuredNow.code}, ` +
      `lock rules ${onOff(rules.lockRules)}, finale rules ${onOff(rules.finaleRules)}, ` +
      `${rules.fromDawnwarden ? "from Dawnwarden, " : ""}${wanted.players.join(", ")}, ` +
      `seeds 1 to ${wanted.games}, ${jobs} processes`,
  );
  /**
   * The whole file, first beside the old one, so that a stop in between loses nothing. Games of
   * other players or higher seeds in it stay.
   */
  const write = (games) => {
    const lines = [{ measured: measuredNow }, ...games].map((line) => JSON.stringify(line));
    writeFileSync(`${out}.new`, `${lines.join("\n")}\n`);
    renameSync(`${out}.new`, out);
  };
  if (out) write(before);
  if (before.length > 0) console.error(`${before.length} games were in the file`);
  const started = Date.now();
  const byPlayer = await playAll(wanted, jobs, before, (line) => {
    if (out) appendFileSync(out, `${line}\n`);
  });
  console.error(`played in ${Math.round((Date.now() - started) / 1000)} s`);
  if (out) {
    const place = (g) => PLAYERS.indexOf(g.player) * 1e6 + g.seed;
    write(readPlayed(out, measuredNow).sort((a, b) => place(a) - place(b)));
  }
  const { vite, scores } = await loadHarness(wanted.root);
  if (rules.fromDawnwarden) printFirstLights(byPlayer, scores);
  else printTables(byPlayer, scores);
  await vite.close();
}

if (process.argv[2] === "--child") await child(process.argv[3], JSON.parse(process.argv[4]));
else {
  await main();
  process.exit(0);
}
