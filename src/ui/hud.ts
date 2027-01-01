/**
 * Game HUD (GAME-01, GAME-02, GAME-03, MISS-03, RANK-02): a DOM text overlay with the
 * running score, the rank line, the mission line and the game status.
 *
 * DOM text, not canvas text, so it stays crisp at any display fit (canvas text
 * rendered at about 3.4 px once the table was fitted to the viewport, G-04-6).
 * The diagnosis readout (FPS, physics Hz, kinetic energy) is DOM text too, in
 * its own panel (`DiagView`); the canvas paints no text.
 *
 * Lines:
 * - score: the running score with thousands separators (`formatScore`),
 *   counted up as a display-only exponential chase on the step clock (D-14):
 *   `shown += (target - shown) * (1 - exp(-dt / COUNT_UP_TAU_S))`, snapping
 *   when within `COUNT_UP_SNAP`, when the target drops (a new game never counts
 *   down), under reduced motion and when no dt is given. `getScore()` stays
 *   the true value; only the line lags;
 * - ball: "BALL n / 3" while a ball is in play, tilted or in its bonus tally,
 *   empty in game-over (`ballText`);
 * - best (optional, plan 06-11, PLSH-08): `HIGH SCORE <best>` in game-over when
 *   the best is above 0, else empty (`bestText`); a game over that set a new
 *   best sets `data-new="true"` on it through an `AttrSink` (the CSS pulse),
 *   removed again on the next game start;
 * - rank line (optional, 10-02, 10-05): at the left `RANK WICKHAND` in a game and `WICKHAND`
 *   after it (`rankText`), at the right the ball line, or outside a game `BEST SKYKEEPER`
 *   (`bestRankText`). The one is always empty when the other stands there;
 * - mission line (optional, 10-02, 10-05): while playing `STOKE THE COILS`, `7/10` and `40s`, or
 *   without a mission what to do next, `SHOOT THE SAUCER`, `LAUNCH THE BALL` or `SHOOT AN
 *   ORBIT` (`missionText`, `missionCountText`, `missionTimeText`), and after a game the best
 *   line in the place of the name. In First Light `FIRST LIGHT`, `13 JACKPOTS` and `45s`
 *   (12-08). `data-low="true"` on the time marks its last `MISSION_LAST_SECONDS`, down to the
 *   end of the mission, and `data-frozen="true"` that it stands: from a lock to the end of the
 *   multiball, and in First Light while no ball is in play. Neither line is announced;
 * - status: one message at a time, the highest one of the table at `StatusCode`
 *   (`statusText`). It is the only HUD line announced to assistive tech; the score and the
 *   time of a mission change too often to announce. The mute announcer (`MuteView`'s
 *   second sink, a visually hidden live region) is the page's other one.
 * - hint (optional, 06.4.1.1 D-01, D-03): no text; an `AttrSink` on the bar
 *   hint that gets `data-ready="true"` (`HINT_READY_ATTR`) only while playing
 *   with no status and the ball in play resting on the plunger, and
 *   never while a multiball is on.
 *
 * Write-on-change, per line: `HudView.update()` runs every render frame but
 * caches the inputs of each line and rebuilds and writes a line only when its
 * own inputs changed, so a steady frame costs no DOM write and no string
 * building (threats T-04-03, T-04-19). Text-only: it assigns `textContent`,
 * never parses markup (T-04-20).
 *
 * The end-of-ball bonus overlay (`BonusView`, plan 06-06) is a separate,
 * centered panel that reveals the drained ball's tally row by row from the
 * session's tally getters and the closed-form schedule in `game/bonus.ts`.
 *
 * No engine import and no DOM globals at module scope: the sinks are injected
 * as `TextSink`s (an `HTMLElement` satisfies it structurally), so this module is
 * testable in Vitest's node environment.
 */

import { BONUS_MAX_ROWS, rowRevealed, rowShownValue, type BonusRowKind } from "../game/bonus";
import { BALLS_PER_GAME, type GameSession, type GameState } from "../game/game-session";
import type { FirstLightView } from "../game/first-light";
import { MISSIONS, NO_MISSION, type MissionKind, type Missions } from "../game/missions";
import type { Multiball } from "../game/multiball";
import type { TableTargets } from "../game/table-targets";
import { BANK_CLEAR_POINTS, MISSION_LAST_SECONDS, ORBIT_POINTS } from "../game/tuning";

/** Where the HUD writes text. An `HTMLElement` satisfies it. */
export interface TextSink {
  textContent: string | null;
}

/** Where a view toggles attributes (`hidden`, `data-revealed`). An `HTMLElement` satisfies it. */
export interface AttrSink {
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
}

/** What the HUD reads. `GameSession` satisfies it. */
export interface HudSource {
  getScore(): number;
  getBall(): number;
  getState(): GameState;
  hasPlayed(): boolean;
  isWarning(): boolean;
  /** Fixed steps since construction: the clock transient statuses expire on. */
  getStep(): number;
  getSkillShotCount(): number;
  getLastSkillValue(): number;
  /** `getStep()` at the most recent skill shot (-1 before any). */
  getLastSkillStep(): number;
  /** The bonus total of the tally in progress (read in the `"bonus"` state). */
  getBonusTotal(): number;
  /** Whether the tally in progress is a tilt forfeit (read in the `"bonus"` state). */
  isBonusForfeit(): boolean;
  /** Saves since construction, kickback or backstop. */
  getSaveCount(): number;
  /** `getStep()` at the most recent save of the ball in play (-1 before any, or once that ball is lost). */
  getLastSaveStep(): number;
  /** The best score (0 when none is stored or storage is unreadable). */
  getBest(): number;
  /** Whether the game that just ended set a new best (cleared on the next start). */
  isNewBest(): boolean;
  /** `getStep()` at the most recent game over (-1 before any). */
  getGameOverStep(): number;
  /** The ball in play rests on the plunger: the bar hint's ready signal (06.4.1.1 D-02). */
  isBallOnPlunger(): boolean;
}

/**
 * What the HUD reads from the rules of the new targets (09-10): ages in step ends, never
 * step numbers, because session and targets count their own steps.
 */
export type HudTargets = Pick<
  TableTargets,
  "getOrbitAge" | "getClearAge" | "getSweepAge" | "getLastSweepValue"
>;

/** What the HUD reads from the missions (10-02, 10-05): numbers, and ages as in `HudTargets`. */
export type HudMissions = Pick<
  Missions,
  | "getMission"
  | "getProgress"
  | "getSecondsLeft"
  | "getRank"
  | "getBestRank"
  | "getStartAge"
  | "getCompletionAge"
  | "getTimeOutAge"
  | "getLastAward"
  | "wasPromoted"
>;

/** What the HUD reads from First Light (12-08): what it is up to, numbers, and ages as above. */
export type HudFirstLight = Pick<
  FirstLightView,
  | "isLit"
  | "isOn"
  | "isClockRunning"
  | "getSecondsLeft"
  | "getJackpots"
  | "getTotal"
  | "getStartAge"
  | "getEndAge"
  | "didRaise"
>;

/**
 * What the HUD reads from the lock and Double Dawn (11-13): the phase, what is lit and what a catch
 * would do, numbers, and ages as in `HudTargets`.
 */
export type HudMultiball = Pick<
  Multiball,
  | "getPhase"
  | "isLockLit"
  | "isFirstLock"
  | "getLockAge"
  | "getStartAge"
  | "getEndAge"
  | "isLastChance"
  | "isJackpotLit"
  | "getJackpotValue"
  | "getRelitAge"
  | "getLastJackpot"
  | "getJackpotAge"
  | "didJackpotPromote"
  | "getSaucerUse"
> & { readonly firstLight: HudFirstLight };

/**
 * The missions, and the cells of the rank line and the mission line that show them. The ball
 * line and the best line stand in the same two lines, but not in here.
 */
export interface HudMissionLines {
  readonly missions: HudMissions;
  readonly rank: TextSink;
  readonly bestRank: TextSink;
  readonly mission: TextSink;
  readonly count: TextSink;
  readonly time: TextSink;
  /** Gets `LOW_TIME_ATTR` and `FROZEN_TIME_ATTR`. */
  readonly timeAttr: AttrSink;
}

/**
 * The attribute HudView sets to "true" on the bar hint while it is ready (the
 * ball in play rests on the plunger and no status shows). index.html shows the
 * hint on it; hud-layout.test.ts pins the CSS to this name.
 */
export const HINT_READY_ATTR = "data-ready";

/**
 * The attribute HudView sets to "true" on the time of a mission in its last
 * `MISSION_LAST_SECONDS`, the grace included. index.html colors the time by it.
 */
export const LOW_TIME_ATTR = "data-low";

/**
 * The attribute HudView sets to "true" on the time of a mission from a lock to the end of the
 * multiball: the clock stands then (11 D-25). In First Light it is there exactly while that clock
 * stands: before the start, and while no ball is in play (12 D-06). index.html mutes the time by
 * it. Never beside `LOW_TIME_ATTR`, because a clock that stands is not urgent.
 */
export const FROZEN_TIME_ATTR = "data-frozen";

/** Built once: en-US thousands grouping, integers only. */
const SCORE_FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/**
 * The score count-up time constant (D-14, UI-SPEC): 0.20 s, so a jump closes
 * 63 % of the gap in 0.2 s and is within the snap band in well under a second.
 */
export const COUNT_UP_TAU_S = 0.2;

/**
 * The count-up snap band (points): when the shown score is within this of the
 * target it lands on the target exactly, so the chase never runs forever on a
 * sub-point remainder and the shown value never overshoots.
 */
export const COUNT_UP_SNAP = 10;

/** Format a score with thousands separators: 1234567 -> "1,234,567". */
export function formatScore(score: number): string {
  return SCORE_FORMAT.format(score);
}

/** The ball line: "BALL n / 3" while playing, tilted or in the bonus tally, "" in game-over. */
export function ballText(state: GameState, ball: number): string {
  switch (state) {
    case "playing":
    case "tilted":
    case "bonus":
      return `BALL ${ball} / ${BALLS_PER_GAME}`;
    case "game-over":
      return "";
  }
}

/**
 * What the status line shows, highest first (12-UI-SPEC, "Status line, highest first"). Each
 * lasts `STATUS_TRANSIENT_STEPS` where nothing else is said.
 *
 *  1. `tilt`, then `tiltNoBonus` for the forfeit hold;
 *  2. `newHighScore`, `NEW_BEST_STATUS_STEPS` after a game over that set a new best;
 *  3. `warning`, for its `WARNING_FLASH_STEPS`: the next nudge may cost the ball (11 D-38);
 *  4. `ballLocked`, or `firstLightLaunch` for the ball of First Light: from the catch until the
 *     second ball has left the chute, however long the player takes. Without it the game looks as
 *     if it had stopped (11 D-39, 12 D-22);
 *  5. `missionStarted`: what to hit, for the whole hold of the ball. It goes with its mission;
 *  6. `lastChance`, as long as the jackpot of a multiball that is over can still be collected;
 *  7. `jackpot`, in play and in the tally, and on into the next ball;
 *  8. `doubleDawn`, the start of the multiball; for `FIRST_LIGHT_STATUS_STEPS` `firstLightStart`,
 *     while First Light runs, or `firstLightEnd` with what its jackpots paid, as 7;
 *  9. `missionDone`, as 7;
 * 10. `rankUp`, for as long after 7 or 9, whichever promoted last;
 * 11. `bonus`, the whole tally, or what 7 to 10 leave of it: the total also stands in the panel;
 * 12. `ballSaved` or `skillShot`, the newer of the two;
 * 13. `jackpotLit` with what the next one pays, while it is lit: after an orbit that lit it
 *     again, and for as long after 8;
 * 14. `lock`: lit, or what is missing, `LOCK_STATUS_STEPS` from the target or bank that counted
 *     or until the lock is used. Lit, it does not show while a catch starts First Light (12 D-02);
 * 15. `missionsDouble`, after a `firstLightEnd` that raised the values of the missions (12 D-17):
 *     the first of a game, unless a tilt has raised them before. It waits for a free line and
 *     starts again when something covers it, until it has stood for its whole time;
 * 16. `missionTimeUp`;
 * 17. `bankCleared`, then `sweep`, then `orbit`;
 * 18. `oneBall`, the end of the multiball;
 * 19. `jackpotLit` again, or `shootOrbit`: what to shoot in Double Dawn while a mission runs, for
 *     as long as it is so (12 D-28);
 * 20. `firstLightLit`: at the saucer, or that it waits, for as long as it is lit (12 D-20);
 * 21. `jackpotLit` as in 19, without a mission. Then the mission line says `SHOOT AN ORBIT`;
 * 22. `attract` and `gameOver`, the prompts;
 * 23. `none`: empty, and the bar hint when the ball is on the plunger.
 *
 * The rule behind it: what stops the game, what the player must do now (3 to 6), what just began
 * or happened (7 to 12), what comes next (13 to 15), the rest. A text about a state (19 to 21)
 * stands below every text about an event, and is there again when the event is over.
 *
 * A covered message shows for what is left of its own time, or not at all: only 15 waits. 7,
 * `firstLightEnd`, 9, 10 and 15 go on when the ball is lost. All others from 3 to 21 but 11 end
 * with it, and a tilt and game over end every one from 3 to 21.
 */
export type StatusCode =
  | "none"
  | "tilt"
  | "tiltNoBonus"
  | "newHighScore"
  | "warning"
  | "ballLocked"
  | "missionStarted"
  | "lastChance"
  | "jackpot"
  | "doubleDawn"
  | "missionDone"
  | "rankUp"
  | "bonus"
  | "skillShot"
  | "ballSaved"
  | "jackpotLit"
  | "lock"
  | "missionTimeUp"
  | "bankCleared"
  | "sweep"
  | "orbit"
  | "oneBall"
  | "shootOrbit"
  | "firstLightLaunch"
  | "firstLightStart"
  | "firstLightEnd"
  | "firstLightLit"
  | "missionsDouble"
  | "attract"
  | "gameOver";

/**
 * How long a transient status holds (SKILL SHOT, BALL SAVED, BANK CLEARED, SWEEP, ORBIT, the
 * four of the missions and four of the multiball), in fixed physics steps: 180 steps = 1.5 s at
 * 120 Hz. Counted on the step clocks of the rules, never the wall clock, so it freezes on tab
 * blur.
 */
export const STATUS_TRANSIENT_STEPS = 180;

/**
 * How long NEW HIGH SCORE holds after the game over that set it (UI-SPEC row
 * 4): 360 fixed steps = 3 s at 120 Hz, then the game-over prompt. Step clock.
 */
export const NEW_BEST_STATUS_STEPS = 360;

/**
 * How long the texts of the lock hold: 360 steps. The hit that lights it may also complete Clear
 * the Shutters, and then 180 of them are left behind MISSION DONE.
 */
export const LOCK_STATUS_STEPS = 360;

/**
 * How long the start and the end of First Light hold: 360 steps, so that half of it is left behind
 * a jackpot of the last step (12-UI-SPEC).
 */
export const FIRST_LIGHT_STATUS_STEPS = 360;

/** The values of the code `lock`: what the lock says about itself. */
const LOCK_LIT = 1;
const LOCK_ONE_TARGET = 2;
const LOCK_ONE_BANK = 3;

const LOCK_TEXTS: Readonly<Record<number, string>> = {
  [LOCK_LIT]: "LOCK LIT AT THE SAUCER",
  [LOCK_ONE_TARGET]: "LOCK: 1 MORE TARGET",
  [LOCK_ONE_BANK]: "LOCK NEEDS 1 MORE BANK",
};

/** The values of the code `firstLightLit`: a catch starts it now, or does something else first. */
const FIRST_LIGHT_NOW = 1;
const FIRST_LIGHT_WAITS = 2;

const FIRST_LIGHT_TEXTS: Readonly<Record<number, string>> = {
  [FIRST_LIGHT_NOW]: "FIRST LIGHT AT SAUCER",
  [FIRST_LIGHT_WAITS]: "FIRST LIGHT WAITS",
};

/**
 * The status line text for a resolved code. `value` is used only by codes that
 * carry a number (`skillShot`: the points just paid, 5,000 to 25,000; `bankCleared`,
 * `sweep`, `orbit` and `missionDone`: what that award paid, without the others; `bonus`: the
 * tally total, known at the drain; `missionStarted`: the number of the mission; `rankUp`: the
 * rank; `jackpot`: what it paid, without the points of the catch; `jackpotLit`: what the next one
 * pays; `lock`: 1 lit, 2 one more target, 3 one more bank; `firstLightLit`: 1 a catch starts it,
 * 2 it waits; `firstLightEnd`: what all its jackpots paid, 0 without one); built from fixed strings
 * and `formatScore` only (T-6-06, T-11-30, T-12-17).
 * The longest text is the 23-character game-over prompt; LOCK LIT AT THE SAUCER is 22, and so is
 * FIRST LIGHT 14,100,000.
 */
export function statusText(code: StatusCode, value: number): string {
  switch (code) {
    case "tilt":
      return "TILT";
    case "tiltNoBonus":
      return "TILT · NO BONUS";
    case "bonus":
      return `BONUS ${formatScore(value)}`;
    case "newHighScore":
      return "NEW HIGH SCORE";
    case "ballLocked":
      return "BALL LOCKED · LAUNCH";
    case "lastChance":
      return "JACKPOT · LAST CHANCE";
    case "jackpot":
      return `JACKPOT ${formatScore(value)}`;
    case "doubleDawn":
      return "DOUBLE DAWN MULTIBALL";
    case "jackpotLit":
      return `JACKPOT LIT ${formatScore(value)}`;
    case "lock":
      return LOCK_TEXTS[value] ?? "";
    case "oneBall":
      return "BACK TO ONE BALL";
    case "shootOrbit":
      return NEXT_SHOTS.orbit;
    case "firstLightLaunch":
      return "FIRST LIGHT · LAUNCH";
    case "firstLightStart":
      return "ALL JACKPOTS LIT";
    case "firstLightEnd":
      return value > 0 ? `FIRST LIGHT ${formatScore(value)}` : "FIRST LIGHT OVER";
    case "firstLightLit":
      return FIRST_LIGHT_TEXTS[value] ?? "";
    case "missionsDouble":
      return "MISSIONS PAY DOUBLE";
    case "missionStarted":
      return MISSION_ORDERS[value] ?? "";
    case "missionDone":
      return `MISSION DONE ${formatScore(value)}`;
    case "rankUp":
      return RANK_NAMES[value - 1] === undefined ? "" : `RANK UP ${RANK_NAMES[value - 1]}`;
    case "missionTimeUp":
      return "TIME UP";
    case "skillShot":
      return `SKILL SHOT ${formatScore(value)}`;
    case "ballSaved":
      return "BALL SAVED";
    case "bankCleared":
      return `BANK CLEARED ${formatScore(value)}`;
    case "sweep":
      return `SWEEP ${formatScore(value)}`;
    case "orbit":
      return `ORBIT ${formatScore(value)}`;
    case "attract":
      return "PRESS ENTER TO START";
    case "gameOver":
      return "GAME OVER · PRESS ENTER";
    case "warning":
      return "WARNING";
    case "none":
      return "";
  }
}

/**
 * The best line (`#hud-best`, UI-SPEC): `HIGH SCORE 48,250` in game-over
 * (attract and after a game) when the best is above 0, empty during play and
 * empty for a best of 0 (the empty state never shows `HIGH SCORE 0`). Fixed
 * text plus a formatted integer, nothing user-authored.
 */
export function bestText(state: GameState, best: number): string {
  return state === "game-over" && best > 0 ? `HIGH SCORE ${formatScore(best)}` : "";
}

/**
 * The words for each mission: its name, and what to hit, around the number from `tuning.ts`. A
 * new kind in `MISSIONS` fails tsc until it has them.
 */
const MISSION_WORDS: Readonly<
  Record<MissionKind, { readonly name: string; readonly order: (goal: number) => string }>
> = {
  coils: { name: "STOKE THE COILS", order: (goal) => `HIT ${goal} BUMPERS` },
  dynamo: { name: "CRANK THE DYNAMO", order: (goal) => `MAKE ${goal} SPINS` },
  shutters: { name: "CLEAR THE SHUTTERS", order: (goal) => `DROP ${goal} TARGETS` },
  cable: { name: "TRACE THE CABLE", order: (goal) => `SHOOT ${goal} ORBITS` },
};

/** The names of the missions, by mission number. */
export const MISSION_NAMES: readonly string[] = MISSIONS.map((m) => MISSION_WORDS[m.kind].name);

/** What to hit in each mission, by mission number: the text of its start. */
const MISSION_ORDERS: readonly string[] = MISSIONS.map((m) => MISSION_WORDS[m.kind].order(m.goal));

/** The names of the ranks, rank 1 first (10 D-24). */
export const RANK_NAMES: readonly string[] = [
  "STOWAWAY",
  "WICKHAND",
  "LAMPWRIGHT",
  "SKYKEEPER",
  "DAWNWARDEN",
];

/**
 * The rank line: `RANK WICKHAND` during a game, the name alone after it, and "" for anything
 * but a rank from 1 to 5 (0 before the first game and without the mission rules).
 */
export function rankText(state: GameState, rank: number): string {
  const name = RANK_NAMES[rank - 1];
  if (name === undefined) return "";
  return state === "game-over" ? name : `RANK ${name}`;
}

/**
 * The best rank: `BEST SKYKEEPER` outside a game, when it is above Stowaway (10 D-19). "" in a
 * game, where the ball line stands in its place, and for anything but a rank up to 5.
 */
export function bestRankText(state: GameState, best: number): string {
  const name = best > 1 ? RANK_NAMES[best - 1] : undefined;
  return state === "game-over" && name !== undefined ? `BEST ${name}` : "";
}

/** What the player should do next while no mission runs. */
export type NextShot = "saucer" | "launch" | "orbit";

const NEXT_SHOTS: Readonly<Record<NextShot, string>> = {
  saucer: "SHOOT THE SAUCER",
  launch: "LAUNCH THE BALL",
  orbit: "SHOOT AN ORBIT",
};

/**
 * What comes next by the rules of the lock: the launch while a ball is locked, the orbit that
 * lights the jackpot again, else the saucer, which starts a mission, locks and pays the jackpot.
 */
function nextShot(multiball: HudMultiball | null): NextShot {
  const phase = multiball?.getPhase() ?? "none";
  if (phase === "locked") return "launch";
  return phase === "running" && multiball?.isJackpotLit() === false ? "orbit" : "saucer";
}

/**
 * The first cell of the mission line while playing: the name of the running mission, or what to
 * do without one. "" in every other state, because the saucer starts nothing there, and with rank
 * 0, because then there are no mission rules.
 */
export function missionText(
  state: GameState,
  rank: number,
  mission: number,
  next: NextShot = "saucer",
): string {
  if (state !== "playing" || rank < 1) return "";
  return MISSION_NAMES[mission] ?? NEXT_SHOTS[next];
}

/** Hits so far and the goal of the running mission, `7/10`. "" without one. */
export function missionCountText(mission: number, progress: number): string {
  const running = MISSIONS[mission];
  return running === undefined ? "" : `${progress}/${running.goal}`;
}

/** The time of the running mission in whole seconds, `40s`. "" without one. */
export function missionTimeText(mission: number, seconds: number): string {
  return MISSIONS[mission] === undefined ? "" : `${seconds}s`;
}

/** The name in the mission line while First Light is on (12 D-22). */
const FIRST_LIGHT_NAME = "FIRST LIGHT";

/** The most jackpots that are shown: a third digit would make the panel wider (12-UI-SPEC). */
const FIRST_LIGHT_MAX_SHOWN = 99;

/** The count of First Light: `0 JACKPOTS`, `1 JACKPOT`, `13 JACKPOTS`. */
export function firstLightCountText(jackpots: number): string {
  return jackpots === 1 ? "1 JACKPOT" : `${jackpots} JACKPOTS`;
}

/**
 * Whether an award of the new targets or an event of the missions or the multiball is still
 * shown, by its age in step ends: 0 at the end of its own step, -1 before any and once the rules
 * have ended it.
 */
function isFresh(age: number, steps = STATUS_TRANSIENT_STEPS): boolean {
  return age >= 0 && age < steps;
}

/** The age of the later of two events, each -1 for none. */
function latest(a: number, b: number): number {
  return a < 0 || b < 0 ? Math.max(a, b) : Math.min(a, b);
}

export class HudView {
  private readonly score: TextSink;
  private readonly ball: TextSink;
  private readonly status: TextSink;
  /** The best line and its `data-new` attribute (optional: older compositions omit them). */
  private readonly best: TextSink | null;
  private readonly bestAttr: AttrSink | null;
  /** The bar hint's `data-ready` attribute sink (optional: older compositions omit it). */
  private readonly hint: AttrSink | null;
  /** The rules of the new targets (optional: without them their messages never show). */
  private readonly targets: HudTargets | null;
  /** The missions with their cells (optional: without them none of these is written). */
  private readonly missions: HudMissionLines | null;
  /** The lock and the multiball (optional: without them every text is that of one ball). */
  private readonly multiball: HudMultiball | null;

  /** Whether any line has been written; false so the first update writes all of them. */
  private written = false;

  /** The count-up chase value (a float; the line shows it rounded). */
  private shown = 0;

  /** The inputs each line was last written from (the score line: the shown integer). */
  private lastScore = 0;
  private lastBall = 0;
  private lastState: GameState = "game-over";
  /** The resolved status the status line was last written from. */
  private lastCode: StatusCode = "none";
  /** The age of the end when `missionsDouble` came on the line, -1 while it is not there. */
  private doubleSince = -1;
  /** Whether the latest end of First Light has had that text for its whole time. */
  private doubleRead = false;
  private lastValue = 0;
  /** The best-line inputs last written (with `lastState`). */
  private lastBest = 0;
  private lastNewBest = false;
  /** The bar hint's ready flag last written. */
  private lastReady = false;
  /** The numbers the cells of the rank line were last written from (with `lastState`). */
  private lastRank = 0;
  private lastBestRank = 0;
  /**
   * The same for the mission line. The name also depends on `lastPlaying` and `lastNext`, and in
   * First Light (`lastFinale`) count and time are its own.
   */
  private lastPlaying = false;
  private lastFinale = false;
  private lastMission = NO_MISSION;
  private lastNext: NextShot = "saucer";
  private lastProgress = 0;
  private lastSeconds = 0;
  private lastLow = false;
  private lastFrozen = false;

  constructor(
    score: TextSink,
    ball: TextSink,
    status: TextSink,
    best: TextSink | null = null,
    bestAttr: AttrSink | null = null,
    hint: AttrSink | null = null,
    targets: HudTargets | null = null,
    missions: HudMissionLines | null = null,
    multiball: HudMultiball | null = null,
  ) {
    this.score = score;
    this.ball = ball;
    this.status = status;
    this.best = best;
    this.bestAttr = bestAttr;
    this.hint = hint;
    this.targets = targets;
    this.missions = missions;
    this.multiball = multiball;
  }

  /**
   * Rewrite each line only when its own inputs changed since its last write.
   * The status line is resolved to a (code, value) pair first, without
   * allocating; its text is rebuilt and written only when that pair changes.
   *
   * `dtSeconds` is the simulated time this frame advanced (fixed steps times
   * `FIXED_DT`), so the count-up runs on the step clock: it freezes on a hidden
   * tab and replays identically. The default (+Infinity) snaps, as does
   * `reducedMotion` (D-18). The score line is written only when the rounded
   * shown value changes (T-6-11).
   */
  update(src: HudSource, dtSeconds = Number.POSITIVE_INFINITY, reducedMotion = false): void {
    const target = src.getScore();
    const ball = src.getBall();
    const state = src.getState();

    // Snap: reduced motion, no (or a non-finite) dt, a drop in the target (a new
    // game never counts down, gap < 0) or a gap within the snap band.
    const gap = target - this.shown;
    if (reducedMotion || !(dtSeconds < Number.POSITIVE_INFINITY) || gap <= COUNT_UP_SNAP) {
      this.shown = target;
    } else if (dtSeconds > 0) {
      this.shown += gap * (1 - Math.exp(-dtSeconds / COUNT_UP_TAU_S));
    }
    const score = Math.round(this.shown);

    const first = !this.written;
    if (first || score !== this.lastScore) {
      this.score.textContent = formatScore(score);
    }
    if (first || state !== this.lastState || ball !== this.lastBall) {
      this.ball.textContent = ballText(state, ball);
    }

    // The best line and the new-best pulse: rewritten only when the state, the
    // best or the new-best flag changed. data-new="true" marks a game over that
    // set a new best (CSS pulses it); the next game start clears it.
    const best = src.getBest();
    const newBest = src.isNewBest();
    if (
      first ||
      state !== this.lastState ||
      best !== this.lastBest ||
      newBest !== this.lastNewBest
    ) {
      if (this.best !== null) this.best.textContent = bestText(state, best);
      if (this.bestAttr !== null) {
        if (state === "game-over" && newBest) this.bestAttr.setAttribute("data-new", "true");
        else this.bestAttr.removeAttribute("data-new");
      }
    }

    if (this.missions !== null) this.updateMissions(this.missions, state, first);

    // The order is the table at `StatusCode`. A sweep that clears the bank shows the bank
    // (09 D-24). The bonus total is fixed for the whole tally, so BONUS is written (and
    // announced) once.
    const now = src.getStep();
    const skillStep = src.getLastSkillStep();
    const saveStep = src.getLastSaveStep();
    // SKILL SHOT and BALL SAVED belong to a ball in play: never over the
    // game-over prompt (the session also clears both steps when a ball is
    // lost, 06-REVIEW WR-01, IN-01).
    const skillOn =
      state === "playing" &&
      src.getSkillShotCount() > 0 &&
      skillStep >= 0 &&
      now < skillStep + STATUS_TRANSIENT_STEPS;
    const saveOn =
      state === "playing" &&
      src.getSaveCount() > 0 &&
      saveStep >= 0 &&
      now < saveStep + STATUS_TRANSIENT_STEPS;
    const targets = state === "playing" ? this.targets : null;
    const bankOn = targets !== null && isFresh(targets.getClearAge());
    const sweepOn = targets !== null && isFresh(targets.getSweepAge());
    const orbitOn = targets !== null && isFresh(targets.getOrbitAge());
    // The missions are read in the tally too: many are completed just before the ball is lost,
    // and nobody would ever read the promotion.
    const missions = state === "playing" || state === "bonus" ? this.missions?.missions : undefined;
    const mission = missions?.getMission() ?? NO_MISSION;
    const startOn =
      state === "playing" && mission !== NO_MISSION && isFresh(missions?.getStartAge() ?? -1);
    const timeUpOn = state === "playing" && isFresh(missions?.getTimeOutAge() ?? -1);
    const doneAge = missions?.getCompletionAge() ?? -1;
    // A jackpot and the end of First Light are read in the tally as a completed mission is. All else
    // ends with the turn.
    const paid = state === "playing" || state === "bonus" ? this.multiball : null;
    const jackpotAge = paid?.getJackpotAge() ?? -1;
    const promotionAge = latest(
      missions?.wasPromoted() ? doneAge : -1,
      paid?.didJackpotPromote() ? jackpotAge : -1,
    );
    const finaleAge = paid?.firstLight.getEndAge() ?? -1;
    // The one text that waits for a free line, because nothing else says it (12 D-17).
    if (finaleAge < FIRST_LIGHT_STATUS_STEPS) this.doubleRead = false;
    else if (this.doubleSince >= 0 && !isFresh(finaleAge - this.doubleSince))
      this.doubleRead = true;
    const multiball = state === "playing" ? this.multiball : null;
    const startAge = multiball?.getStartAge() ?? -1;
    // At game over the rank stands, so a lit First Light counts in play alone.
    const finale = multiball?.firstLight ?? null;
    const startsFinale = multiball?.getSaucerUse() === "firstLight";
    // In First Light the jackpot counts as lit for the rules, and the line says nothing of it: every
    // main shot pays, and the mission line has the rest.
    const inFinale = finale?.isOn() === true;
    const lockOn =
      multiball !== null &&
      isFresh(multiball.getLockAge(), LOCK_STATUS_STEPS) &&
      !(startsFinale && multiball.isLockLit());
    // The start of Double Dawn lights the jackpot too, but only an orbit counts as a relight.
    const jackpotLitOn =
      multiball !== null &&
      !inFinale &&
      multiball.isJackpotLit() &&
      (isFresh(multiball.getRelitAge()) || isFresh(startAge - STATUS_TRANSIENT_STEPS));
    const dawn = multiball?.getPhase() === "running" && !inFinale ? multiball : null;
    let code: StatusCode;
    let value = 0;
    if (state === "tilted") {
      code = "tilt";
    } else if (state === "bonus" && src.isBonusForfeit()) {
      code = "tiltNoBonus";
    } else if (
      state === "game-over" &&
      newBest &&
      now < src.getGameOverStep() + NEW_BEST_STATUS_STEPS
    ) {
      code = "newHighScore";
    } else if (src.isWarning()) {
      code = "warning";
    } else if (multiball?.getPhase() === "locked") {
      code = inFinale ? "firstLightLaunch" : "ballLocked";
    } else if (startOn) {
      code = "missionStarted";
      value = mission;
    } else if (multiball?.isLastChance()) {
      code = "lastChance";
    } else if (paid !== null && isFresh(jackpotAge)) {
      code = "jackpot";
      value = paid.getLastJackpot();
    } else if (isFresh(startAge)) {
      code = "doubleDawn";
    } else if (isFresh(finale?.getStartAge() ?? -1, FIRST_LIGHT_STATUS_STEPS)) {
      code = "firstLightStart";
    } else if (paid !== null && isFresh(finaleAge, FIRST_LIGHT_STATUS_STEPS)) {
      code = "firstLightEnd";
      value = paid.firstLight.getTotal();
    } else if (missions !== undefined && isFresh(doneAge)) {
      code = "missionDone";
      value = missions.getLastAward();
    } else if (missions !== undefined && isFresh(promotionAge - STATUS_TRANSIENT_STEPS)) {
      code = "rankUp";
      value = missions.getRank();
    } else if (state === "bonus") {
      code = "bonus";
      value = src.getBonusTotal();
    } else if (saveOn && (!skillOn || saveStep > skillStep)) {
      code = "ballSaved";
    } else if (skillOn) {
      code = "skillShot";
      value = src.getLastSkillValue();
    } else if (jackpotLitOn) {
      code = "jackpotLit";
      value = multiball.getJackpotValue();
    } else if (lockOn) {
      code = "lock";
      value = multiball.isLockLit()
        ? LOCK_LIT
        : multiball.isFirstLock()
          ? LOCK_ONE_TARGET
          : LOCK_ONE_BANK;
    } else if (
      paid?.firstLight.didRaise() &&
      finaleAge >= FIRST_LIGHT_STATUS_STEPS &&
      !this.doubleRead
    ) {
      code = "missionsDouble";
    } else if (timeUpOn) {
      code = "missionTimeUp";
    } else if (bankOn) {
      code = "bankCleared";
      value = BANK_CLEAR_POINTS;
    } else if (sweepOn) {
      code = "sweep";
      value = targets.getLastSweepValue();
    } else if (orbitOn) {
      code = "orbit";
      value = ORBIT_POINTS;
    } else if (isFresh(multiball?.getEndAge() ?? -1)) {
      code = "oneBall";
    } else if (dawn !== null && mission !== NO_MISSION && !dawn.isJackpotLit()) {
      code = "shootOrbit";
    } else if (finale?.isLit() && (dawn === null || mission === NO_MISSION)) {
      // With a mission in Double Dawn the lit jackpot below comes first: what to shoot now.
      code = "firstLightLit";
      value = startsFinale ? FIRST_LIGHT_NOW : FIRST_LIGHT_WAITS;
    } else if (dawn?.isJackpotLit()) {
      // The code of the event: when that turns into the lasting text, nothing is written, and a
      // screen reader does not say it twice.
      code = "jackpotLit";
      value = dawn.getJackpotValue();
    } else if (state === "game-over") {
      code = src.hasPlayed() ? "gameOver" : "attract";
    } else {
      code = "none";
    }
    if (code !== "missionsDouble") this.doubleSince = -1;
    else if (this.doubleSince < 0) this.doubleSince = finaleAge;
    if (first || code !== this.lastCode || value !== this.lastValue) {
      this.status.textContent = statusText(code, value);
    }

    // Bar hint (06.4.1.1 D-01, D-03): ready only while the ball in play rests
    // on the plunger and no status shows, so the status always wins, and never from a lock to
    // the end of the multiball: there every ball but the second one starts by itself, and that
    // one has a message (11 D-15, D-43). Read only when a hint sink is wired (main.ts and the
    // presented replay pass #hud-hint), with no layout read and no allocation; written only on
    // change.
    const ready =
      this.hint !== null &&
      state === "playing" &&
      code === "none" &&
      (this.multiball?.getPhase() ?? "none") === "none" &&
      src.isBallOnPlunger();
    if (this.hint !== null && (first || ready !== this.lastReady)) {
      if (ready) this.hint.setAttribute(HINT_READY_ATTR, "true");
      else this.hint.removeAttribute(HINT_READY_ATTR);
    }

    this.written = true;
    this.lastScore = score;
    this.lastBall = ball;
    this.lastState = state;
    this.lastCode = code;
    this.lastValue = value;
    this.lastBest = best;
    this.lastNewBest = newBest;
    this.lastReady = ready;
  }

  /**
   * Rewrite the cells of the rank line and the mission line, each only when its own numbers
   * changed. A number that has no text in this state counts as unchanged: the best rank in a
   * game, and the mission outside of play.
   */
  private updateMissions(lines: HudMissionLines, state: GameState, first: boolean): void {
    const { missions } = lines;
    const rank = missions.getRank();
    if (first || state !== this.lastState || rank !== this.lastRank) {
      lines.rank.textContent = rankText(state, rank);
    }
    const bestRank = state === "game-over" ? missions.getBestRank() : 0;
    if (first || bestRank !== this.lastBestRank) {
      lines.bestRank.textContent = bestRankText(state, bestRank);
    }

    const playing = state === "playing" && rank >= 1;
    // First Light stands in the place of a mission. None runs then, so it has no number.
    const firstLight = playing && this.multiball ? this.multiball.firstLight : null;
    const finale = firstLight?.isOn() ? firstLight : null;
    const mission = playing && finale === null ? missions.getMission() : NO_MISSION;
    const progress =
      finale === null
        ? missions.getProgress()
        : Math.min(finale.getJackpots(), FIRST_LIGHT_MAX_SHOWN);
    const seconds = (finale ?? missions).getSecondsLeft();
    // Behind the name of a mission it has no text.
    const next =
      playing && finale === null && mission === NO_MISSION ? nextShot(this.multiball) : "saucer";
    const other = first || mission !== this.lastMission || (finale !== null) !== this.lastFinale;
    if (other || playing !== this.lastPlaying || next !== this.lastNext) {
      lines.mission.textContent =
        finale === null ? missionText(state, rank, mission, next) : FIRST_LIGHT_NAME;
    }
    if (other || progress !== this.lastProgress) {
      lines.count.textContent =
        finale === null ? missionCountText(mission, progress) : firstLightCountText(progress);
    }
    if (other || seconds !== this.lastSeconds) {
      lines.time.textContent = finale === null ? missionTimeText(mission, seconds) : `${seconds}s`;
    }
    // Outside of First Light with or without a mission, so that it says exactly when a ball is
    // locked or two are in play.
    const frozen =
      finale === null
        ? playing && (this.multiball?.getPhase() ?? "none") !== "none"
        : !finale.isClockRunning();
    const timed = finale !== null || mission !== NO_MISSION;
    const low = timed && seconds <= MISSION_LAST_SECONDS && !frozen;
    if (first || low !== this.lastLow) {
      if (low) lines.timeAttr.setAttribute(LOW_TIME_ATTR, "true");
      else lines.timeAttr.removeAttribute(LOW_TIME_ATTR);
    }
    if (first || frozen !== this.lastFrozen) {
      if (frozen) lines.timeAttr.setAttribute(FROZEN_TIME_ATTR, "true");
      else lines.timeAttr.removeAttribute(FROZEN_TIME_ATTR);
    }

    this.lastRank = rank;
    this.lastBestRank = bestRank;
    this.lastPlaying = playing;
    this.lastFinale = finale !== null;
    this.lastMission = mission;
    this.lastNext = next;
    this.lastProgress = progress;
    this.lastSeconds = seconds;
    this.lastLow = low;
    this.lastFrozen = frozen;
  }
}

/** What the bonus overlay reads. `GameSession` satisfies it. */
export type BonusSource = Pick<GameSession, "getState" | "getBonusTally" | "getBonusElapsed">;

/** The rank row of the bonus overlay: its line, the name of the rank and the multiplier. */
export interface BonusRankRow {
  readonly row: AttrSink;
  readonly name: TextSink;
  readonly multiplier: TextSink;
}

/**
 * The overlay label word for each row kind (06-UI-SPEC copywriting). A lane set is all three top
 * lanes lit: "bank" means the drop targets (10 D-28).
 */
const BONUS_ROW_WORD: Readonly<Record<BonusRowKind, string>> = {
  rollovers: "ROLLOVERS",
  inlanes: "INLANES",
  banks: "LANE SETS",
  targets: "TARGETS",
  spins: "SPINS",
  orbits: "ORBITS",
};

/**
 * A bonus row label: `ROLLOVERS × 3` (U+00D7 with a space each side). The form
 * is the same for every n, so n = 1 reads `LANE SETS × 1` (no plural change).
 */
export function bonusRowLabel(kind: BonusRowKind, count: number): string {
  return `${BONUS_ROW_WORD[kind]} × ${count}`;
}

/** A cached attribute state: not yet written, off, on. */
const UNKNOWN = -1;
const OFF = 0;
const ON = 1;

/**
 * The end-of-ball bonus overlay (`#hud-bonus`, 06-UI-SPEC, D-11, D-12): a
 * centered panel that shows the tally of the drained ball row by row.
 *
 * - Hidden (`hidden` attribute) outside the `"bonus"` state and during a tilt
 *   forfeit hold, which has nothing to tally (the status line reads
 *   TILT · NO BONUS).
 * - Every included row (n >= 1) is laid out from the first step with
 *   `data-revealed="false"` (CSS `visibility: hidden`), so a partial reveal never
 *   reflows the panel; unused rows carry `hidden`. Row i is revealed at elapsed
 *   48 i and counts linearly from 0 to its value over its 48 steps
 *   (`rowRevealed`, `rowShownValue` from `game/bonus.ts`).
 * - The rank row stands under them when the bonus is multiplied (10 D-26): the name of
 *   the rank, which is the multiplier, and `× 2` to `× 5`. It takes the next turn of
 *   48 steps, label and value together, and nothing in it counts up. Else it is `hidden`.
 * - TOTAL is revealed after the last of these at full value, the one that is credited;
 *   its text is written from the first step, so the panel is sized before anything shows.
 * - `reducedMotion`: a revealed row shows its final value at once; the reveal
 *   timing is the rule's and does not change.
 *
 * Write-on-change per row (T-6-11): it caches each row's included flag, label
 * inputs, shown integer and revealed flag, plus the overlay visibility, the rank row
 * and the TOTAL, and touches the DOM (and formats a string) only when one changes.
 * Text-only: it assigns `textContent`, never markup. The constructor throws with fewer
 * slots than a tally can have rows, or a row would be missing without a word.
 */
export class BonusView {
  private readonly overlay: AttrSink;
  private readonly rows: readonly AttrSink[];
  private readonly labels: readonly TextSink[];
  private readonly values: readonly TextSink[];
  private readonly totalRow: AttrSink;
  private readonly total: TextSink;
  private readonly rank: BonusRankRow | null;

  /** Overlay visibility last written (UNKNOWN until the first update). */
  private visible = UNKNOWN;
  /** Per row: included (not `hidden`) as last written. */
  private readonly included: number[];
  /** Per row: the label inputs last written (kind, count). */
  private readonly labelKind: (BonusRowKind | null)[];
  private readonly labelCount: number[];
  /** Per row: the shown integer last written (-1 before any). */
  private readonly shownValue: number[];
  /** Per row: `data-revealed` as last written. */
  private readonly revealed: number[];
  private totalRevealed = UNKNOWN;
  /** The multiplier the rank row was last written for: 1 while it is `hidden`. */
  private multiplier = UNKNOWN;
  private rankRevealed = UNKNOWN;
  /** The TOTAL integer last written (-1 before any). */
  private totalValue = -1;

  constructor(
    overlay: AttrSink,
    rows: readonly AttrSink[],
    labels: readonly TextSink[],
    values: readonly TextSink[],
    totalRow: AttrSink,
    total: TextSink,
    rank: BonusRankRow | null = null,
  ) {
    if (Math.min(rows.length, labels.length, values.length) < BONUS_MAX_ROWS) {
      throw new Error(`the bonus overlay needs slots for ${BONUS_MAX_ROWS} rows`);
    }
    this.overlay = overlay;
    this.rows = rows;
    this.labels = labels;
    this.values = values;
    this.totalRow = totalRow;
    this.total = total;
    this.rank = rank;
    const n = rows.length;
    this.included = new Array<number>(n).fill(UNKNOWN);
    this.labelKind = new Array<BonusRowKind | null>(n).fill(null);
    this.labelCount = new Array<number>(n).fill(-1);
    this.shownValue = new Array<number>(n).fill(-1);
    this.revealed = new Array<number>(n).fill(UNKNOWN);
  }

  /** Bring the overlay up to date with the tally; writes only what changed. */
  update(src: BonusSource, reducedMotion = false): void {
    const tally = src.getBonusTally();
    const show = src.getState() === "bonus" && !tally.forfeit;
    if (!show) {
      if (this.visible !== OFF) {
        this.overlay.setAttribute("hidden", "");
        this.visible = OFF;
      }
      return;
    }
    if (this.visible !== ON) {
      this.overlay.removeAttribute("hidden");
      this.visible = ON;
    }

    const elapsed = src.getBonusElapsed();
    const rowCount = tally.rows;
    for (let i = 0; i < this.rows.length; i++) {
      const row = this.rows[i];
      if (row === undefined) continue;
      if (i >= rowCount) {
        if (this.included[i] !== OFF) {
          row.setAttribute("hidden", "");
          this.included[i] = OFF;
        }
        continue;
      }
      if (this.included[i] !== ON) {
        row.removeAttribute("hidden");
        this.included[i] = ON;
      }

      const kind = tally.kinds[i] ?? "rollovers";
      const count = tally.counts[i] ?? 0;
      const label = this.labels[i];
      if (label !== undefined && (kind !== this.labelKind[i] || count !== this.labelCount[i])) {
        label.textContent = bonusRowLabel(kind, count);
        this.labelKind[i] = kind;
        this.labelCount[i] = count;
      }

      const isRevealed = rowRevealed(i, elapsed);
      this.writeRevealed(row, isRevealed, i);

      const full = tally.values[i] ?? 0;
      const shown = !isRevealed ? 0 : reducedMotion ? full : rowShownValue(full, i, elapsed);
      const value = this.values[i];
      if (value !== undefined && shown !== this.shownValue[i]) {
        value.textContent = formatScore(shown);
        this.shownValue[i] = shown;
      }
    }

    if (this.rank !== null) {
      this.updateRank(this.rank, tally.multiplier, rowRevealed(rowCount, elapsed));
    }

    // TOTAL: revealed after the last row, the rank row included (at once for an
    // all-zero tally), always at its full value.
    const totalOn = rowRevealed(tally.places, elapsed) ? ON : OFF;
    if (totalOn !== this.totalRevealed) {
      this.totalRow.setAttribute("data-revealed", totalOn === ON ? "true" : "false");
      this.totalRevealed = totalOn;
    }
    if (tally.total !== this.totalValue) {
      this.total.textContent = formatScore(tally.total);
      this.totalValue = tally.total;
    }
  }

  /** The rank row: hidden at x 1, else the rank whose number is the multiplier. */
  private updateRank(rank: BonusRankRow, multiplier: number, isRevealed: boolean): void {
    if (multiplier !== this.multiplier) {
      if (multiplier > 1) {
        rank.name.textContent = RANK_NAMES[multiplier - 1] ?? "";
        rank.multiplier.textContent = `× ${multiplier}`;
        rank.row.removeAttribute("hidden");
      } else {
        rank.row.setAttribute("hidden", "");
      }
      this.multiplier = multiplier;
    }
    const on = isRevealed ? ON : OFF;
    if (multiplier <= 1 || on === this.rankRevealed) return;
    rank.row.setAttribute("data-revealed", isRevealed ? "true" : "false");
    this.rankRevealed = on;
  }

  /** Write row i's `data-revealed` only when it changed. */
  private writeRevealed(row: AttrSink, isRevealed: boolean, i: number): void {
    const on = isRevealed ? ON : OFF;
    if (on === this.revealed[i]) return;
    row.setAttribute("data-revealed", isRevealed ? "true" : "false");
    this.revealed[i] = on;
  }
}

/** The diagnosis readout's numbers. The sandbox mutates one instance in place. */
export interface DiagData {
  /** Rendered frames per second (smoothed). */
  fps: number;
  /** Fixed physics steps per real second (windowed); should track ~120. */
  physicsHz: number;
  /** Total kinetic energy across all balls (J); a settle/energy-trend read. */
  kineticEnergy: number;
}

/** The readout line: "FPS 60 | PHYS 120 Hz | KE 0.012 J". */
export function diagText(d: Readonly<DiagData>): string {
  return `FPS ${d.fps.toFixed(0)} | PHYS ${d.physicsHz.toFixed(0)} Hz | KE ${d.kineticEnergy.toFixed(3)} J`;
}

/**
 * The diagnosis readout (G-04-6): one line of DOM text. Write-on-change like
 * `HudView`: it caches the three numbers it last wrote, so a steady frame builds
 * no string and costs no DOM write (T-04-25). Text-only (T-04-24).
 */
export class DiagView {
  private readonly sink: TextSink;

  /** False so the first update writes. */
  private written = false;

  /** The numbers the line was last written from. */
  private lastFps = 0;
  private lastHz = 0;
  private lastKe = 0;

  constructor(sink: TextSink) {
    this.sink = sink;
  }

  /** Rewrite the line only when one of the three numbers changed since the last write. */
  update(d: Readonly<DiagData>): void {
    if (
      this.written &&
      d.fps === this.lastFps &&
      d.physicsHz === this.lastHz &&
      d.kineticEnergy === this.lastKe
    ) {
      return;
    }
    this.sink.textContent = diagText(d);
    this.written = true;
    this.lastFps = d.fps;
    this.lastHz = d.physicsHz;
    this.lastKe = d.kineticEnergy;
  }
}

/** The mute marker's text: "MUTED" while the sound is off, empty otherwise. */
export function muteText(muted: boolean): string {
  return muted ? "MUTED" : "";
}

/** What the mute announcer reads out on a toggle: both states have words. */
export function muteAnnouncement(muted: boolean): string {
  return muted ? "Muted" : "Sound on";
}

/**
 * The mute marker (05-REVIEW IN-03): shows that M silenced the game, including
 * a mute armed before the first gesture unlocked audio. Write-on-change like
 * the other lines: a steady frame costs no DOM write. Text-only.
 *
 * The visible marker is empty while the sound is on, and clearing a live
 * region announces nothing, so announcements go to a separate `announce` sink
 * (a visually hidden live region, 05-REVIEW IN-02): "Muted" or "Sound on" on
 * each change. The initial state is not announced.
 */
export class MuteView {
  private readonly sink: TextSink;
  private readonly announce: TextSink | null;
  /** False so the first update writes. */
  private written = false;
  private lastMuted = false;

  constructor(sink: TextSink, announce: TextSink | null = null) {
    this.sink = sink;
    this.announce = announce;
  }

  /** Rewrite the marker only when the mute state changed since the last write. */
  update(muted: boolean): void {
    if (this.written && muted === this.lastMuted) return;
    this.sink.textContent = muteText(muted);
    if (this.written && this.announce !== null) {
      this.announce.textContent = muteAnnouncement(muted);
    }
    this.written = true;
    this.lastMuted = muted;
  }
}
