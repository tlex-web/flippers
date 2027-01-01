// Measures the HUD of the real page in headless Chrome, with the texts of the lock, Double Dawn,
// the jackpot and First Light (11-UI-SPEC, acceptance 13 and 17; 12-UI-SPEC, 17).
//
//   node .planning/milestones/v1.1-phases/12-first-light-finale/look/hud-widths.mjs [--ref <commit|WORK>]
//        [--only <width>x<height>] [--shots <folder>] [--texts]
//
// Copied from .planning/milestones/v1.1-phases/11-lock-multiball-jackpot/look/hud-widths.mjs, with the two states
// of 12-02 (what to shoot in Double Dawn while a mission runs) and those of 12-08 (First Light). A
// commit from before 12-08 has not all of these texts and fails.
//
// Copies the commit, or with WORK (the default) the working tree, into two temporary folders,
// one for each font: Consolas and Courier New take the place of --mono in index.html. Vite's
// dev server serves each copy, and headless Chrome opens the real index.html, with main.ts
// running, in a tab of its own for each window and font. All tabs are measured side by side.
//
// Every state is then written with HudView, BonusView and MuteView over fake sources, with the
// longest texts: a score and a high score of 99,999,999, a jackpot of 1,000,000, 14,100,000 for a
// First Light of 188 jackpots, DAWNWARDEN and MUTED. One page is one state in one window and one font:
// - the page shows the texts of the state, in the font asked for, and does not scroll;
// - no text passes the inner edge of its panel, is cut off, or touches another text;
// - the time of a mission is muted and of weight 400 exactly in the states of a multiball, and that
//   of First Light exactly while its clock stands;
// - HUD panel and canvas have the place and size of the other states of that window, lie inside
//   it and do not overlap;
// - the bonus panel is inside the window. Its middle is at half the height, or under a bar that
//   reaches so far down, its upper edge is 8 px below the bar. In the column layout it is
//   centered on a table that is at least as wide as it is; at a narrower table it starts at the
//   table's left edge or ends 16 px before the window's edge.
// At the end each tab is resized and set back, and HUD and canvas must be where they were.
//
// Prints one line for each window and font, one line for each problem, and at last
// "<n> pages measured, <m> problems". Exits 1 with a problem or with a page that was not
// measured. With --shots each page is also written to <folder>/<font>-<window>-<state>.png. With
// --texts each window also lists its status texts, each with its width and the room between its
// end and the inner edge of the panel.
//
// The servers listen on 127.0.0.1 only. Chrome and the servers are stopped and the folders are
// deleted at the end. Nothing is written into the repo.

import { spawn, spawnSync } from "node:child_process";
import {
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
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { createServer as createViteServer } from "vite";

const REPO = fileURLToPath(new URL("../../../../../", import.meta.url));
const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
/** What the page needs from a commit. */
const PARTS = ["src", "index.html", "vite.config.ts", "tsconfig.json", "package.json"];
/** Longest time for everything (ms). A page that never answers ends here. */
const LIMIT_MS = 300_000;

const WINDOWS = [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [900, 700],
  [812, 375],
  [375, 812],
  [345, 700],
  [320, 568],
];

/** Each font with the width of its characters in em, which proves that the page uses it. */
const FONTS = [
  { name: "Consolas", ch: 0.55 },
  { name: "Courier New", ch: 0.6 },
];

const IN_GAME = { score: "99,999,999", rank: "RANK DAWNWARDEN", ball: "BALL 3 / 3", muted: true };
const AFTER_GAME = {
  bestRank: "BEST DAWNWARDEN",
  best: "HIGH SCORE 99,999,999",
  muted: true,
};
const mission = (number, name, progress, goal, seconds) => ({
  mission: name,
  count: `${progress}/${goal}`,
  time: `${seconds}s`,
  is: { mission: number, progress, seconds },
});
const SHUTTERS = mission(2, "CLEAR THE SHUTTERS", 0, 2, 40);
const DYNAMO = mission(1, "CRANK THE DYNAMO", 14, 15, 40);

/** The time of a mission stands, muted, while a ball is locked or two are in play. */
const FROZEN = { ...DYNAMO, frozen: true };
const LOCKED = { phase: "locked", firstLock: false };
const TWO_BALLS = { phase: "running", dawnAge: 1000 };
const LIT = { ...TWO_BALLS, jackpotLit: true };

/** First Light is lit, and a catch would do `saucerUse`. */
const finaleLit = (saucerUse) => ({ finaleLit: true, saucerUse });
/** The mission line of First Light. For the rules it is a multiball without the age of a start. */
const finale = (jackpots, seconds, more = {}) => ({
  mission: "FIRST LIGHT",
  count: `${jackpots} JACKPOTS`,
  time: `${seconds}s`,
  is: {
    phase: "running",
    jackpotLit: true,
    finaleOn: true,
    finaleCounts: true,
    finaleJackpots: jackpots,
    finaleSeconds: seconds,
    ...more,
  },
});
/** After its end, with what 188 jackpots pay. */
const ENDED = { ...TWO_BALLS, finaleEndAge: 1, finaleTotal: 14_100_000 };

/**
 * The states of Phase 10, then those of two balls: each new text, and each row of the mission
 * line with and without a mission, then the texts of Double Dawn that no clock ends. Last First
 * Light: lit, held, running, over. The texts are
 * what the page must show; a cell that is not named is empty. `is` holds what the fake game answers
 * besides.
 */
const STATES = [
  { name: "nothing-stored", score: "0", status: "PRESS ENTER TO START", is: { rank: 0 } },
  { name: "before-the-first-game", score: "0", ...AFTER_GAME, status: "PRESS ENTER TO START" },
  { name: "plunger", ...IN_GAME, mission: "SHOOT THE SAUCER", hint: true },
  { name: "plunger-sound-on", ...IN_GAME, mission: "SHOOT THE SAUCER", hint: true, muted: false },
  {
    name: "play-no-mission",
    ...IN_GAME,
    mission: "SHOOT THE SAUCER",
    status: "BANK CLEARED 12,000",
    is: { clearAge: 1 },
  },
  {
    name: "mission-starts",
    ...IN_GAME,
    ...SHUTTERS,
    status: "DROP 2 TARGETS",
    is: { ...SHUTTERS.is, startAge: 1 },
  },
  { name: "mission-runs", ...IN_GAME, ...DYNAMO },
  { name: "mission-on-the-plunger", ...IN_GAME, ...DYNAMO, hint: true },
  {
    name: "last-5-seconds",
    ...IN_GAME,
    ...mission(1, "CRANK THE DYNAMO", 14, 15, 5),
    status: "SKILL SHOT 25,000",
    is: { mission: 1, progress: 14, seconds: 5, skillValue: 25_000 },
    low: true,
  },
  { name: "grace", ...IN_GAME, ...mission(3, "TRACE THE CABLE", 2, 3, 0), low: true },
  { name: "tilt", ...IN_GAME, status: "TILT", is: { state: "tilted" } },
  {
    name: "tilt-no-bonus",
    ...IN_GAME,
    status: "TILT · NO BONUS",
    is: { state: "bonus", forfeit: true },
  },
  {
    name: "tally-mission-done",
    ...IN_GAME,
    status: "MISSION DONE 125,000",
    is: { state: "bonus", completionAge: 1 },
    bonus: true,
  },
  {
    name: "tally-rank-up",
    ...IN_GAME,
    status: "RANK UP DAWNWARDEN",
    is: { state: "bonus", completionAge: 181 },
    bonus: true,
  },
  {
    name: "tally",
    ...IN_GAME,
    status: "BONUS 1,234,000",
    is: { state: "bonus" },
    bonus: true,
  },
  {
    name: "new-high-score",
    score: "99,999,999",
    rank: "DAWNWARDEN",
    ...AFTER_GAME,
    status: "NEW HIGH SCORE",
    is: { state: "game-over", played: true, newBest: true, gameOverStep: 1000 },
  },
  {
    name: "game-over",
    score: "99,999,999",
    rank: "DAWNWARDEN",
    ...AFTER_GAME,
    status: "GAME OVER · PRESS ENTER",
    is: { state: "game-over", played: true, newBest: true, gameOverStep: 0 },
  },
  {
    name: "lock-one-more-target",
    ...IN_GAME,
    mission: "SHOOT THE SAUCER",
    status: "LOCK: 1 MORE TARGET",
    is: { lockAge: 1 },
  },
  {
    name: "lock-one-more-bank",
    ...IN_GAME,
    mission: "SHOOT THE SAUCER",
    status: "LOCK NEEDS 1 MORE BANK",
    is: { lockAge: 1, firstLock: false },
  },
  {
    name: "lock-one-more-target-mission",
    ...IN_GAME,
    ...SHUTTERS,
    status: "LOCK: 1 MORE TARGET",
    is: { ...SHUTTERS.is, lockAge: 1 },
  },
  {
    name: "lock-lit",
    ...IN_GAME,
    mission: "SHOOT THE SAUCER",
    status: "LOCK LIT AT THE SAUCER",
    is: { lockAge: 1, lockLit: true },
  },
  {
    name: "lock-lit-mission",
    ...IN_GAME,
    ...SHUTTERS,
    status: "LOCK LIT AT THE SAUCER",
    is: { ...SHUTTERS.is, lockAge: 1, lockLit: true },
  },
  {
    name: "ball-locked",
    ...IN_GAME,
    mission: "LAUNCH THE BALL",
    status: "BALL LOCKED · LAUNCH",
    is: LOCKED,
    frozen: true,
  },
  {
    name: "ball-locked-mission",
    ...IN_GAME,
    ...FROZEN,
    status: "BALL LOCKED · LAUNCH",
    is: { ...DYNAMO.is, ...LOCKED },
  },
  {
    name: "warning-over-locked",
    ...IN_GAME,
    mission: "LAUNCH THE BALL",
    status: "WARNING",
    is: { ...LOCKED, warning: true },
    frozen: true,
  },
  {
    name: "double-dawn",
    ...IN_GAME,
    mission: "SHOOT THE SAUCER",
    status: "DOUBLE DAWN MULTIBALL",
    is: { ...LIT, dawnAge: 1 },
    frozen: true,
  },
  {
    name: "double-dawn-mission",
    ...IN_GAME,
    ...FROZEN,
    status: "DOUBLE DAWN MULTIBALL",
    is: { ...DYNAMO.is, ...LIT, dawnAge: 1 },
  },
  {
    name: "jackpot-lit",
    ...IN_GAME,
    mission: "SHOOT THE SAUCER",
    status: "JACKPOT LIT 1,000,000",
    is: { ...LIT, relitAge: 1 },
    frozen: true,
  },
  {
    name: "jackpot-lit-mission",
    ...IN_GAME,
    ...FROZEN,
    status: "JACKPOT LIT 1,000,000",
    is: { ...DYNAMO.is, ...LIT, relitAge: 1 },
  },
  {
    name: "jackpot",
    ...IN_GAME,
    mission: "SHOOT AN ORBIT",
    status: "JACKPOT 1,000,000",
    is: { ...TWO_BALLS, jackpotAge: 1 },
    frozen: true,
  },
  {
    name: "jackpot-unlit-mission",
    ...IN_GAME,
    ...FROZEN,
    status: "JACKPOT 1,000,000",
    is: { ...DYNAMO.is, ...TWO_BALLS, jackpotAge: 1 },
  },
  {
    // The hint stays away, although a ball lies on the plunger.
    name: "jackpot-unlit-on-the-plunger",
    ...IN_GAME,
    mission: "SHOOT AN ORBIT",
    is: { ...TWO_BALLS, onPlunger: true },
    frozen: true,
  },
  {
    name: "last-chance",
    ...IN_GAME,
    mission: "SHOOT THE SAUCER",
    status: "JACKPOT · LAST CHANCE",
    is: { lastChance: true, jackpotLit: true, endAge: 1 },
  },
  {
    name: "last-chance-mission",
    ...IN_GAME,
    ...mission(1, "CRANK THE DYNAMO", 14, 15, 5),
    status: "JACKPOT · LAST CHANCE",
    is: { mission: 1, progress: 14, seconds: 5, lastChance: true, jackpotLit: true, endAge: 1 },
    low: true,
  },
  {
    name: "one-ball",
    ...IN_GAME,
    mission: "SHOOT THE SAUCER",
    status: "BACK TO ONE BALL",
    is: { endAge: 1 },
  },
  {
    name: "tally-jackpot",
    ...IN_GAME,
    status: "JACKPOT 1,000,000",
    is: { state: "bonus", jackpotAge: 1 },
    bonus: true,
  },
  {
    name: "jackpot-lit-lasting-mission",
    ...IN_GAME,
    ...FROZEN,
    status: "JACKPOT LIT 1,000,000",
    is: { ...DYNAMO.is, ...LIT },
  },
  {
    name: "shoot-an-orbit-mission",
    ...IN_GAME,
    ...FROZEN,
    status: "SHOOT AN ORBIT",
    is: { ...DYNAMO.is, ...TWO_BALLS },
  },
  {
    name: "first-light-lit",
    ...IN_GAME,
    mission: "SHOOT THE SAUCER",
    status: "FIRST LIGHT AT SAUCER",
    is: finaleLit("firstLight"),
  },
  {
    name: "first-light-lit-mission",
    ...IN_GAME,
    ...DYNAMO,
    status: "FIRST LIGHT AT SAUCER",
    is: { ...DYNAMO.is, ...finaleLit("firstLight") },
  },
  {
    name: "first-light-waits",
    ...IN_GAME,
    mission: "SHOOT THE SAUCER",
    status: "FIRST LIGHT WAITS",
    is: { ...LIT, ...finaleLit("jackpot") },
    frozen: true,
  },
  {
    name: "first-light-waits-jackpot-unlit",
    ...IN_GAME,
    mission: "SHOOT AN ORBIT",
    status: "FIRST LIGHT WAITS",
    is: { ...TWO_BALLS, ...finaleLit("plain") },
    frozen: true,
  },
  {
    name: "first-light-launch",
    ...IN_GAME,
    ...finale(0, 45, { phase: "locked", jackpotLit: false, finaleCounts: false }),
    status: "FIRST LIGHT · LAUNCH",
    frozen: true,
  },
  {
    name: "first-light-starts",
    ...IN_GAME,
    ...finale(0, 45, { finaleStartAge: 1 }),
    status: "ALL JACKPOTS LIT",
  },
  // Nothing between two jackpots, and no hint, although a ball lies on the plunger.
  { name: "first-light-runs", ...IN_GAME, ...finale(13, 22, { onPlunger: true }) },
  {
    name: "first-light-most-jackpots",
    ...IN_GAME,
    ...finale(99, 22, { jackpotAge: 1, lastJackpot: 450_000 }),
    status: "JACKPOT 450,000",
  },
  {
    // The bold digits of the last seconds beside the longest count.
    name: "first-light-last-5-seconds",
    ...IN_GAME,
    ...finale(99, 5, { jackpotAge: 1, lastJackpot: 450_000 }),
    status: "JACKPOT 450,000",
    low: true,
  },
  { name: "first-light-grace", ...IN_GAME, ...finale(13, 0), low: true },
  {
    name: "first-light-no-ball-in-play",
    ...IN_GAME,
    ...finale(13, 22, { finaleCounts: false }),
    frozen: true,
  },
  {
    name: "first-light-no-ball-in-play-last-seconds",
    ...IN_GAME,
    ...finale(99, 3, { finaleCounts: false }),
    frozen: true,
  },
  {
    name: "first-light-ends",
    ...IN_GAME,
    mission: "SHOOT AN ORBIT",
    status: "FIRST LIGHT 14,100,000",
    is: ENDED,
    frozen: true,
  },
  {
    name: "first-light-over",
    ...IN_GAME,
    mission: "SHOOT AN ORBIT",
    status: "FIRST LIGHT OVER",
    is: { ...ENDED, finaleTotal: 0 },
    frozen: true,
  },
  {
    name: "missions-pay-double",
    ...IN_GAME,
    mission: "SHOOT AN ORBIT",
    status: "MISSIONS PAY DOUBLE",
    is: { ...ENDED, finaleEndAge: 361 },
    frozen: true,
  },
  {
    name: "tally-first-light",
    ...IN_GAME,
    status: "FIRST LIGHT 14,100,000",
    is: { ...ENDED, state: "bonus", phase: "none" },
    bonus: true,
  },
];

/** Six rows as Dawnwarden: (99,000 + 56,000 + 45,000 + 18,000 + 14,800 + 14,000) x 5. */
const BONUS = [
  ["ROLLOVERS × 99", "99,000"],
  ["INLANES × 28", "56,000"],
  ["LANE SETS × 9", "45,000"],
  ["TARGETS × 18", "18,000"],
  ["SPINS × 148", "14,800"],
  ["ORBITS × 7", "14,000"],
  ["DAWNWARDEN", "× 5"],
  ["TOTAL", "1,234,000"],
];

const { values: args } = parseArgs({
  options: {
    ref: { type: "string", default: "WORK" },
    only: { type: "string" },
    shots: { type: "string" },
    texts: { type: "boolean", default: false },
  },
});
const windows = WINDOWS.filter(([w, h]) => !args.only || args.only === `${w}x${h}`);
if (windows.length === 0) {
  console.error(`--only takes one of ${WINDOWS.map((w) => w.join("x")).join(", ")}`);
  process.exit(1);
}
const expectedPages = windows.length * STATES.length * FONTS.length;

/* ---- In the page ---------------------------------------------------------------------- */

/** Runs in the page once: makes `window.__hud` with `write`, `measure` and `place`. */
async function setUpPage(font, bonusRows) {
  const $ = (id) => document.getElementById(id);
  const text = (id) => $(id)?.textContent?.trim() ?? "";
  const hud = $("hud");
  const canvas = $("stage");
  const bonus = $("hud-bonus");
  const CELLS = {
    score: "hud-score",
    rank: "hud-rank",
    ball: "hud-ball",
    bestRank: "hud-best-rank",
    mission: "hud-mission",
    best: "hud-best",
    count: "hud-mission-count",
    time: "hud-mission-time",
    status: "hud-status",
  };
  const slots = (part) =>
    [0, 1, 2, 3, 4, 5].map((i) => $(`hud-bonus-${part}-${i}`)).filter(Boolean);

  // Proof of the font: ten characters at 100 px, in the panel's own font family.
  const probe = document.createElement("span");
  probe.textContent = "0123456789";
  probe.style.cssText = "position:absolute;font-size:100px;visibility:hidden";
  hud.append(probe);
  const ch = probe.getBoundingClientRect().width / 1000;
  probe.style.color = "var(--text-muted)";
  const muted = getComputedStyle(probe).color;
  probe.remove();

  const views = await import("/src/ui/hud.ts");
  const { BonusCounters, BonusTally } = await import("/src/game/bonus.ts");
  const counters = new BonusCounters(true);
  const tally = new BonusTally();
  Object.assign(counters, {
    rollovers: 99,
    inlanes: 28,
    banks: 9,
    targets: 18,
    spins: 148,
    orbits: 7,
  });
  tally.snapshot(counters, 5);

  let is = {};
  const answers = (names) =>
    Object.fromEntries(Object.entries(names).map(([name, key]) => [name, () => is[key]]));
  const session = {
    ...answers({
      getScore: "score",
      getBall: "ball",
      getState: "state",
      hasPlayed: "played",
      isWarning: "warning",
      getStep: "step",
      getSkillShotCount: "skillCount",
      getLastSkillValue: "skillValue",
      getLastSkillStep: "skillStep",
      getBonusTotal: "bonusTotal",
      isBonusForfeit: "forfeit",
      getSaveCount: "zero",
      getLastSaveStep: "none",
      getBest: "best",
      isNewBest: "newBest",
      getGameOverStep: "gameOverStep",
      isBallOnPlunger: "onPlunger",
    }),
    getBonusTally: () => (is.forfeit ? { ...tally, forfeit: true } : tally),
    getBonusElapsed: () => 456,
  };
  const missions = answers({
    getMission: "mission",
    getProgress: "progress",
    getSecondsLeft: "seconds",
    getRank: "rank",
    getBestRank: "bestRank",
    getStartAge: "startAge",
    getCompletionAge: "completionAge",
    getTimeOutAge: "none",
    getLastAward: "award",
    wasPromoted: "promoted",
  });
  const targets = answers({
    getOrbitAge: "none",
    getClearAge: "clearAge",
    getSweepAge: "none",
    getLastSweepValue: "zero",
  });
  const firstLight = answers({
    isLit: "finaleLit",
    isOn: "finaleOn",
    isClockRunning: "finaleCounts",
    getSecondsLeft: "finaleSeconds",
    getJackpots: "finaleJackpots",
    getTotal: "finaleTotal",
    getStartAge: "finaleStartAge",
    getEndAge: "finaleEndAge",
    didRaise: "yes",
  });
  const multiball = answers({
    getPhase: "phase",
    isLockLit: "lockLit",
    isFirstLock: "firstLock",
    getLockAge: "lockAge",
    getStartAge: "dawnAge",
    getEndAge: "endAge",
    isLastChance: "lastChance",
    isJackpotLit: "jackpotLit",
    getJackpotValue: "million",
    getRelitAge: "relitAge",
    getLastJackpot: "lastJackpot",
    getJackpotAge: "jackpotAge",
    didJackpotPromote: "jackpotPromoted",
    getSaucerUse: "saucerUse",
  });
  multiball.firstLight = firstLight;
  const hudView = new views.HudView(
    $("hud-score"),
    $("hud-ball"),
    $("hud-status"),
    $("hud-best"),
    $("hud-best"),
    $("hud-hint"),
    targets,
    {
      missions,
      rank: $("hud-rank"),
      bestRank: $("hud-best-rank"),
      mission: $("hud-mission"),
      count: $("hud-mission-count"),
      time: $("hud-mission-time"),
      timeAttr: $("hud-mission-time"),
    },
    multiball,
  );
  const bonusView = new views.BonusView(
    bonus,
    slots("row"),
    slots("label"),
    slots("value"),
    $("hud-bonus-total-row"),
    $("hud-bonus-total"),
    {
      row: $("hud-bonus-rank-row"),
      name: $("hud-bonus-rank"),
      multiplier: $("hud-bonus-multiplier"),
    },
  );
  const muteView = new views.MuteView($("hud-mute"), $("hud-mute-live"));
  const write = (s) => {
    is = {
      zero: 0,
      none: -1,
      yes: true,
      score: Number(s.score.replaceAll(",", "")),
      ball: 3,
      state: s.ball ? "playing" : "game-over",
      played: false,
      warning: false,
      step: 1000,
      skillCount: s.is?.skillValue ? 1 : 0,
      skillValue: 0,
      skillStep: 999,
      bonusTotal: tally.total,
      forfeit: false,
      best: s.best ? 99_999_999 : 0,
      newBest: false,
      gameOverStep: -1,
      onPlunger: s.hint === true,
      mission: -1,
      progress: 0,
      seconds: 0,
      rank: s.rank ? 5 : 0,
      bestRank: s.bestRank ? 5 : 0,
      startAge: -1,
      completionAge: -1,
      clearAge: -1,
      award: 125_000,
      promoted: true,
      million: 1_000_000,
      phase: "none",
      lockLit: false,
      firstLock: true,
      lockAge: -1,
      dawnAge: -1,
      endAge: -1,
      lastChance: false,
      jackpotLit: false,
      relitAge: -1,
      jackpotAge: -1,
      jackpotPromoted: true,
      lastJackpot: 1_000_000,
      saucerUse: "plain",
      finaleLit: false,
      finaleOn: false,
      finaleCounts: false,
      finaleSeconds: 0,
      finaleJackpots: 0,
      finaleTotal: 0,
      finaleStartAge: -1,
      finaleEndAge: -1,
      ...s.is,
    };
    hudView.update(session, 0, true);
    bonusView.update(session, true);
    muteView.update(s.muted === true);
  };

  const box = (el) => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    return { left, top, right, bottom };
  };
  /** Shown to the player: laid out, visible, and not taken out of view for screen readers. */
  const isShown = (el, panel) => {
    if (!el.checkVisibility({ visibilityProperty: true })) return false;
    for (let at = el; at && at !== panel; at = at.parentElement) {
      if (getComputedStyle(at).clipPath.startsWith("inset(50%")) return false;
    }
    return true;
  };
  /** Every shown text of a panel: its words, the cell it stands in, and its rectangles. */
  const textsOf = (panel) => {
    const found = [];
    const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
    const keys = new Set();
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const words = node.data.trim();
      const parent = node.parentElement;
      if (words === "" || !isShown(parent, panel)) continue;
      const cell = parent.closest("dt, dd, p, div, span:not([data-layout-only])");
      const range = document.createRange();
      range.setStart(node, node.data.indexOf(words));
      range.setEnd(node, node.data.indexOf(words) + words.length);
      const key = parent.closest("kbd");
      // A key counts with its frame.
      const rects = key ? [box(key)] : [...range.getClientRects()].map((r) => r.toJSON());
      if (key && keys.has(key)) continue;
      if (key) keys.add(key);
      for (const rect of rects) found.push({ words, cell, rect });
    }
    return found;
  };
  const px = (n) => `${Math.round(n * 10) / 10} px`;

  /** Problems with the texts of one panel. */
  const checkPanel = (panel, name, problems) => {
    const style = getComputedStyle(panel);
    const edge = (side) =>
      Number.parseFloat(style[`border${side}Width`]) + Number.parseFloat(style[`padding${side}`]);
    const outer = box(panel);
    const inner = {
      left: outer.left + edge("Left"),
      top: outer.top + edge("Top"),
      right: outer.right - edge("Right"),
      bottom: outer.bottom - edge("Bottom"),
    };
    const texts = textsOf(panel);
    if (texts.length === 0) problems.push(`no text in the ${name}`);
    for (const { words, rect } of texts) {
      for (const side of ["left", "top", "right", "bottom"]) {
        const sign = side === "left" || side === "top" ? -1 : 1;
        const by = sign * (rect[side] - inner[side]);
        if (by <= 0.5) continue;
        const beyond = sign * (rect[side] - outer[side]);
        problems.push(
          beyond > 0
            ? `"${words}" ends ${px(beyond)} beyond the ${side} edge of the ${name}`
            : `"${words}" ends ${px(by)} inside the ${side} padding of the ${name}`,
        );
      }
      if (rect.right - rect.left < 1) problems.push(`"${words}" has no width`);
    }
    for (const el of panel.querySelectorAll("*")) {
      if (getComputedStyle(el).overflowX === "visible" || !isShown(el, panel)) continue;
      if (el.scrollWidth > el.clientWidth) problems.push(`"${el.textContent.trim()}" is cut off`);
    }
    for (let i = 0; i < texts.length; i++) {
      for (let j = i + 1; j < texts.length; j++) {
        const [a, b] = [texts[i], texts[j]];
        const down = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
        const gap = Math.max(a.rect.left, b.rect.left) - Math.min(a.rect.right, b.rect.right);
        // Words of one cell may stand close, two cells need 4 px between them.
        if (down <= 0.5 || gap >= (a.cell === b.cell ? -0.5 : 4)) continue;
        problems.push(`"${a.words}" and "${b.words}" touch (${px(gap)} apart)`);
      }
    }
  };

  const place = () => ({
    layout: document.getElementById("sandbox").getAttribute("data-hud"),
    hud: box(hud),
    canvas: box(canvas),
  });

  const measure = (s) => {
    const problems = [];
    for (const [cell, id] of Object.entries(CELLS)) {
      const wanted = s[cell] ?? "";
      if (text(id) !== wanted) problems.push(`#${id} reads "${text(id)}", not "${wanted}"`);
      else if (wanted !== "" && !isShown($(id), hud)) problems.push(`"${wanted}" is not shown`);
    }
    if (text("hud-mute") !== (s.muted ? "MUTED" : "")) problems.push("MUTED is wrong");
    if (s.muted && !isShown($("hud-mute"), hud)) problems.push("MUTED is not shown");
    const { layout, hud: panel, canvas: table } = place();
    if (layout !== "side" && isShown($("hud-hint"), hud) !== (s.hint === true)) {
      problems.push(`the hint is ${s.hint ? "not " : ""}shown`);
    }
    const time = $("hud-mission-time");
    if ((time.dataset.low === "true") !== (s.low === true)) problems.push("data-low is wrong");
    if ((time.dataset.frozen === "true") !== (s.frozen === true)) {
      problems.push("data-frozen is wrong");
    }
    const { color, fontWeight } = getComputedStyle(time);
    if (s.time && (color === muted) !== (s.frozen === true)) {
      problems.push(`the time is ${color}, and --text-muted is ${muted}`);
    }
    if (s.time && fontWeight !== (s.low ? "700" : "400")) {
      problems.push(`the time has the weight ${fontWeight}`);
    }
    if (Math.abs(ch - font.ch) > 0.006) {
      problems.push(`the font has ${ch.toFixed(3)} em per character, not ${font.ch}`);
    }
    checkPanel(hud, "HUD", problems);

    const [vw, vh] = [window.innerWidth, window.innerHeight];
    const { scrollWidth, scrollHeight } = document.documentElement;
    if (scrollWidth > vw || scrollHeight > vh) {
      problems.push(`the page is ${scrollWidth}x${scrollHeight} and scrolls`);
    }
    const inWindow = (r) =>
      r.left >= 0 && r.top >= 0 && r.right <= vw + 0.01 && r.bottom <= vh + 0.01;
    if (!inWindow(panel)) problems.push("the HUD leaves the window");
    if (!inWindow(table)) problems.push("the canvas leaves the window");
    if (
      panel.right > table.left &&
      table.right > panel.left &&
      panel.bottom > table.top &&
      table.bottom > panel.top
    ) {
      problems.push("the HUD lies on the canvas");
    }
    if (bonus.hidden === (s.bonus === true)) problems.push("the bonus panel is wrong");
    let tally = null;
    if (!bonus.hidden) {
      checkPanel(bonus, "bonus panel", problems);
      tally = box(bonus);
      const shown = textsOf(bonus).map((t) => t.words);
      if (shown.join("|") !== ["BONUS", ...bonusRows.flat()].join("|")) {
        problems.push(`the bonus panel reads ${shown.join(", ")}`);
      }
      if (!inWindow(tally)) problems.push("the bonus panel leaves the window");
      const clear = tally.top - panel.bottom;
      if (layout === "bar" && clear < 7.9) {
        problems.push(
          clear < 0
            ? `the bonus panel lies ${px(-clear)} over the bar`
            : `the bonus panel is only ${px(clear)} below the bar`,
        );
      }
      const low = (tally.top + tally.bottom) / 2 - vh / 2;
      if (Math.abs(low) > 0.6 && !(layout === "bar" && low > 0 && Math.abs(clear - 8) <= 0.1)) {
        problems.push("the middle of the bonus panel is not at half the window's height");
      }
      const wide = table.right - table.left >= tally.right - tally.left;
      const aside = (tally.left + tally.right) / 2 - (table.left + table.right) / 2;
      if (layout === "column" && wide && Math.abs(aside) > 0.6) {
        const side = aside < 0 ? "left" : "right";
        problems.push(`the bonus panel is ${px(Math.abs(aside))} ${side} of the table's middle`);
      }
      if (
        layout === "column" &&
        !wide &&
        Math.abs(tally.left - table.left) > 0.1 &&
        !(tally.left < table.left && Math.abs(tally.right - (vw - 16)) <= 0.1)
      ) {
        problems.push("the bonus panel starts neither at the table nor 16 px before the edge");
      }
    }
    let status = null;
    if (s.status) {
      const range = document.createRange();
      range.selectNodeContents($("hud-status"));
      const { width, right } = range.getBoundingClientRect();
      const { paddingRight, borderRightWidth } = getComputedStyle(hud);
      const inner =
        panel.right - Number.parseFloat(paddingRight) - Number.parseFloat(borderRightWidth);
      status = { words: s.status, width: px(width), room: px(inner - right) };
    }
    return { problems, place: place(), bonus: tally, status };
  };
  window.__hud = { write, measure, place };
}

/* ---- Around it ------------------------------------------------------------------------ */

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

/** Stop Chrome and its helpers by the id of the process this tool started. */
async function stopChrome(process_) {
  if (process_.exitCode !== null || process_.pid === undefined) return;
  const gone = new Promise((done) => process_.once("exit", done));
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(process_.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    process_.kill();
  }
  await gone;
}

/** Chrome's DevTools protocol over one WebSocket; `sessionId` names the tab. */
async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((done, fail) => {
    socket.onopen = done;
    socket.onerror = () => fail(new Error("no connection to Chrome"));
  });
  const waiting = new Map();
  const listeners = [];
  let last = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    const call = waiting.get(message.id);
    if (!call) return void listeners.forEach((listener) => listener(message));
    waiting.delete(message.id);
    if (message.error) call.fail(new Error(`${call.method}: ${message.error.message}`));
    else call.done(message.result);
  };
  socket.onclose = () => {
    for (const { fail } of waiting.values()) fail(new Error("Chrome closed the connection"));
    waiting.clear();
  };
  return {
    socket,
    listen: (listener) => listeners.push(listener),
    send: (method, params = {}, sessionId = undefined) =>
      new Promise((done, fail) => {
        waiting.set(++last, { done, fail, method });
        socket.send(JSON.stringify({ id: last, method, params, sessionId }));
      }),
  };
}

/** Whether two rectangles are the same to a tenth of a pixel. */
const same = (a, b) => Object.keys(a).every((side) => Math.abs(a[side] - b[side]) <= 0.1);
const size = (r) => `${(r.right - r.left).toFixed(1)}x${(r.bottom - r.top).toFixed(1)}`;

/** Open one window with one font, and measure every state in it. */
async function measureWindow(chrome, errors, address, font, [width, height]) {
  const at = `${width}x${height} ${font.name}`;
  const result = { at, pages: 0, problems: [], line: "" };
  const { targetId } = await chrome.send("Target.createTarget", {
    url: "about:blank",
    newWindow: true,
  });
  const { sessionId } = await chrome.send("Target.attachToTarget", { targetId, flatten: true });
  errors.set(sessionId, result.problems);
  const tab = (method, params) => chrome.send(method, params, sessionId);
  const ask = async (expression) => {
    const { result: answer, exceptionDetails: bad } = await tab("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (bad) throw new Error(`${at}: ${bad.exception?.description ?? bad.text}`);
    return answer.value;
  };
  const resize = (w, h) =>
    tab("Emulation.setDeviceMetricsOverride", {
      width: w,
      height: h,
      deviceScaleFactor: 1,
      mobile: false,
    });
  const frames = () =>
    ask("new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(1))))");

  await tab("Runtime.enable");
  await tab("Page.enable");
  await resize(width, height); // before the page loads, or it chooses its layout for another window
  await tab("Page.navigate", { url: address });
  // The first frame of main.ts writes the prompt. After it nothing of the page changes by itself.
  const ready = `location.href === ${JSON.stringify(address)} &&
    document.getElementById("hud-status")?.textContent === "PRESS ENTER TO START"`;
  while (!(await ask(ready))) await sleep(50);
  await ask(`(${setUpPage})(${JSON.stringify(font)}, ${JSON.stringify(BONUS)})`);

  const photograph = async (file) => {
    await frames();
    const { data } = await tab("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(resolve(args.shots), file), Buffer.from(data, "base64"));
  };
  const first = await ask("window.__hud.place()");
  const texts = new Map();
  for (const state of STATES) {
    const json = JSON.stringify(state);
    const page = await ask(`(window.__hud.write(${json}), window.__hud.measure(${json}))`);
    for (const what of ["hud", "canvas"]) {
      if (!same(first[what], page.place[what])) {
        page.problems.push(`the ${what} moved: ${size(first[what])} to ${size(page.place[what])}`);
      }
    }
    if (page.bonus) result.bonus = page.bonus;
    result.problems.push(...page.problems.map((problem) => `${state.name}: ${problem}`));
    result.pages++;
    if (page.status) {
      texts.set(page.status.words, `${page.status.width}, ${page.status.room} left`);
    }
    if (args.shots) {
      const name = font.name.toLowerCase().replace(" ", "-");
      await photograph(`${name}-${width}x${height}-${state.name}.png`);
    }
  }
  // Through both other kinds of window and back.
  for (const [w, h] of [
    [1440, 900],
    [320, 568],
    [812, 375],
    [width, height],
  ]) {
    await resize(w, h);
    await frames();
  }
  const back = await ask("window.__hud.place()");
  if (
    first.layout !== back.layout ||
    !same(first.hud, back.hud) ||
    !same(first.canvas, back.canvas)
  ) {
    result.problems.push("after a resize and back the page looks different");
  }
  result.line =
    `${at}: ${first.layout}, HUD ${size(first.hud)}, canvas ${size(first.canvas)}` +
    ` at x ${first.canvas.left.toFixed(1)}, bonus ${size(result.bonus)}` +
    ` at ${result.bonus.left.toFixed(1)}, ${result.bonus.top.toFixed(1)}, ${result.pages} states`;
  if (args.texts) for (const [words, room] of texts) result.line += `\n    ${words}: ${room}`;
  await chrome.send("Target.closeTarget", { targetId });
  return result;
}

const base = mkdtempSync(join(tmpdir(), "flippers-hud-"));
const problems = [];
const servers = [];
const junctions = [];
let browser;
let chrome;
let pages = 0;
try {
  if (args.shots) mkdirSync(resolve(args.shots), { recursive: true });
  const limit = AbortSignal.timeout(LIMIT_MS);
  const late = new Promise((_, fail) => {
    limit.onabort = () => fail(new Error(`not done in ${LIMIT_MS / 1000} s`));
  });
  late.catch(() => {});

  const addresses = [];
  let source = "";
  for (const [i, font] of FONTS.entries()) {
    const dir = join(base, `font-${i}`);
    mkdirSync(dir);
    source = fillCopy(dir);
    const page = join(dir, "index.html");
    const html = readFileSync(page, "utf8");
    const changed = html.replace(/--mono:[^;]+;/, `--mono: "${font.name}", monospace;`);
    if (changed === html) throw new Error("index.html has no --mono to replace");
    writeFileSync(page, changed);
    symlinkSync(join(REPO, "node_modules"), join(dir, "node_modules"), "junction");
    junctions.push(join(dir, "node_modules"));
    const server = await createViteServer({
      root: dir,
      configFile: false,
      // Not in node_modules: that is the repo's own folder behind the junction.
      cacheDir: join(dir, "vite-cache"),
      logLevel: "error",
      // Known from the start, or the first page would load twice.
      optimizeDeps: { include: ["planck"] },
      server: {
        host: "127.0.0.1",
        port: 0,
        hmr: false,
        watch: null,
        fs: { allow: [dir, join(REPO, "node_modules")] },
      },
    });
    servers.push(server);
    await server.listen();
    addresses.push(`http://127.0.0.1:${server.httpServer.address().port}/`);
  }

  const profile = join(base, "chrome");
  browser = spawn(
    CHROME,
    [
      "--headless=new",
      `--user-data-dir=${profile}`,
      "--remote-debugging-port=0",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--force-color-profile=srgb",
      // Every tab draws as if it were in front.
      "--disable-background-timer-throttling",
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const failed = new Promise((_, fail) => {
    browser.once("error", fail);
    browser.once("exit", () => fail(new Error("Chrome ended")));
  });
  failed.catch(() => {});
  const work = async () => {
    // Chrome writes its port and the path of its socket into this file.
    const portFile = join(profile, "DevToolsActivePort");
    let lines = [];
    while (lines.length < 2) {
      await sleep(50);
      if (existsSync(portFile)) lines = readFileSync(portFile, "utf8").trim().split("\n");
      if (limit.aborted) return [];
    }
    chrome = await connect(`ws://127.0.0.1:${lines[0].trim()}${lines[1].trim()}`);
    const errors = new Map();
    chrome.listen(({ method, params, sessionId }) => {
      if (method !== "Runtime.exceptionThrown") return;
      const { exception, text } = params.exceptionDetails;
      errors.get(sessionId)?.push(`the page threw: ${exception?.description ?? text}`);
    });
    return Promise.allSettled(
      FONTS.flatMap((font, i) =>
        windows.map((window) => measureWindow(chrome, errors, addresses[i], font, window)),
      ),
    );
  };
  for (const { value, reason } of await Promise.race([work(), failed, late])) {
    if (reason) {
      problems.push(reason.message);
      continue;
    }
    pages += value.pages;
    console.log(value.line);
    problems.push(...value.problems.map((problem) => `${value.at}, ${problem}`));
  }
  console.log(`measured from ${source}`);
} catch (error) {
  problems.push(error instanceof Error ? error.message : String(error));
} finally {
  chrome?.socket.close();
  if (browser) await stopChrome(browser);
  for (const server of servers) await server.close();
  // The junctions go first and alone: behind them is the repo's node_modules.
  for (const junction of junctions) unlinkSync(junction);
  if (junctions.some((junction) => existsSync(junction))) {
    problems.push(`left behind, a junction did not go: ${base}`);
  } else {
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}
if (pages !== expectedPages) problems.push(`${expectedPages - pages} pages were not measured`);
for (const problem of problems) console.log(`hud-widths: ${problem}`);
console.log(`${pages} pages measured, ${problems.length} problems`);
process.exit(problems.length > 0 ? 1 : 0);
