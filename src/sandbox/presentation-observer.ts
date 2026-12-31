/**
 * PresentationObserver (Phase 5, AUD-01/RND-03): derives the game-event cues
 * that no collision reports by diffing read-only getters once per fixed step.
 *
 * Call `observe()` once per fixed step at the end of `onPostStep`, after
 * `session.service()` (so a drain and its serve have landed) and before
 * `flash.tick()` (so a drain flash starts on this step's clock). It compares the
 * current state against the snapshot taken on the previous call (or at
 * construction, so the first call pushes nothing) and pushes, in this fixed
 * order:
 * - `"start"`: the state went from game-over to playing;
 * - `"flipperUp"` (on the flipper id): once per coil-on count increment, for
 *   each watched flipper in `flipperIds` order;
 * - `"flipperDown"` (on the flipper id): once per coil-off count increment,
 *   for each watched flipper (a same-step tap is up then down; the tilt drop
 *   counts here, ahead of `"tilt"`);
 * - `"launch"`: once per plunger release-count increment, at the charge that
 *   release ended at (a sub-window tap launches at 0, a cancel counts nothing), and once per
 *   ball that starts by itself, at strength 1 (11-15, 11 D-15, D-43);
 * - `"nudge"` (element id = direction: left 0, right 1, up 2): once per
 *   accepted nudge (`getNudgeCount()` increment) at strength 1, so the cabinet
 *   thump is heard (06-09, D-17, D-25); a cooldown-rejected nudge counts nothing;
 * - `"tilt"`: the state became tilted, or the tilt ended the turn on its own step, as a forfeit:
 *   then no ball was left, and nobody ever sees the state `"tilted"` (R1-WR-01 of Phase 11);
 * - `"warning"`: a false -> true edge of `isWarning()`;
 * - `"rankUp"` or `"missionDone"` (10-07, 10 D-22): a mission was completed on this step, with or
 *   without a promotion. Never both. A jackpot that promotes on this very step tells the rank in
 *   its own fanfare, so the mission is then `"missionDone"`. From this step, and from that of a
 *   jackpot, to `FANFARE_QUIET_STEPS` after it no other headline sound starts: `"skillShot"`,
 *   `"bankClear"`, `"lockLit"` and `"sweep"` are left out here, and `"orbit"` in `CueFeedback`.
 *   The orbits that were paid in the same step before the hit that completes the mission, or
 *   before a jackpot, are in the ring already and are taken back. What these events do besides
 *   their sound stays. `"highScore"` is never left out, because the user has approved it;
 * - `"skillShot"` (on the lane the shot went through): once per skill-shot
 *   count increment, at strength value / `SKILL_SHOT_MAX_POINTS` (06-04, D-25;
 *   a new game resets the count, which pushes nothing);
 * - the drop bank (09-15), after the `"target"` clack that the rules pushed during the step.
 *   `"bankClear"`: the clear count went up. `"sweep"`: a sweep was paid by a drop that did
 *   not clear the bank, so one drop never has two award sounds. A sweep that grows from two to
 *   three targets raises its value and not its count. `"lockLit"` (11-15): the drop lit the lock,
 *   and this sound takes the place of the other two, whose notes it begins with.
 *   `"bankReset"`: fallen targets rose, for whatever reason; a serve with a standing bank raises
 *   nothing;
 * - the saucer (09-19). `"saucerEject"`, `"saucerCatch"` and `"saucerWarn"`: their counts went
 *   up. The warning is the first of the last 60 steps of a hold. All three are heard tilted
 *   or not, because the ball still moves then (D-19);
 * - the lock and Double Dawn (11-15). `"ballLocked"`: a catch locked its ball. `"doubleDawn"`:
 *   the second ball left the chute. `"jackpotLit"`: an orbit lit the jackpot again; it takes the
 *   place of every `"orbit"` of the step. The first of two targets or banks for the lock and the
 *   ends of the save and of the last chance have no sound of their own;
 * - First Light (12-10). `"ballLocked"`: the catch that keeps its ball, which is no lock.
 *   `"firstLight"`: the second ball left the chute. `"firstLightEnd"`: its time is out. Never kept
 *   quiet by a fanfare, and never beside a `"doubleDawn"`: neither its start nor the Double Dawn
 *   after it is counted as one (12 D-15). `"missionTick"`: its shown second became 5, 4, 3, 2 or 1,
 *   by the rule of the missions below (12 D-13). A tilt that loses it has its buzzer alone, and the
 *   mission that its catch ended has no sound (12 D-04);
 * - `"jackpotUp"` or `"jackpot"` (11-15, 11 D-21, D-37): a jackpot was paid, with or without a
 *   promotion. Never both. Its strength is its place in the multiball, (n - 1) / 5, which the
 *   recipe turns into semitones. In First Light each jackpot is worth the same, so there it says
 *   which shot paid (`SHOT_SEMITONES`), and of several on one step the highest (12-10, 12 D-24);
 * - the missions (10-07). `"missionStart"`: a catch started one. `"missionFail"`: the grace of
 *   one ran out. Every other failure is silent: a lost ball has its drain, a tilt its buzzer and
 *   a catch in the grace its new mission (10 D-23). `"missionTick"`: the shown second became 5,
 *   4, 3, 2 or 1. None at 0, so none in the grace, and none while the clock stands (10 D-12);
 * - a drain (`getDrainCount()` went up), i.e. on the drain step itself, not when the
 *   next ball is served after the bonus tally (06-06, research Pitfall 2). It is told by what the
 *   session says after it and not by the number of balls (11-15, 11 D-22). The last ball, one or
 *   both in the step, or the only one, saved or not: one `"drain"` on the drain element and a full
 *   flash of the drain apron. One of two is lost: `"multiballEnd"` and a weaker flash. One or both
 *   come back in a multiball, or another ball is left on a tilted table: the weaker flash alone;
 * - `"ballLost"`: once per `getGiveUpCount()` increment (09-15, D-33). Ball search took a
 *   ball off the table that no kick had freed. It never reached the drain, so there is no
 *   `"drain"`, no flash and no shake (06.2 WR-01);
 * - `"ballSave"`: `getSaveCount()` went up, kickback or backstop, at
 *   strength 1 on no element (06-10, D-10, D-25), once for two balls saved on one step (11-15).
 *   A backstop save of the only ball also raises the drain count on the same step, so it is heard
 *   as the drain growl, then the save sting. A backstop re-serve that adds no save (a drain
 *   inside a kickback's grace, `getReserveCount()` alone went up) pushes the sting too, so the
 *   re-served ball never sounds lost (06-REVIEW WR-01);
 * - `"bonusTick"`: once per increase of `revealedRowCount(places, elapsed)`
 *   while in `"bonus"`, so one tick per reveal of an item row (the first on the
 *   drain step, after the drain cue) and one for the rank row (10 D-26), none per
 *   counted step and none for TOTAL (D-25); the count resets outside the bonus
 *   state, so the next ball's tally ticks from row 0 again;
 * - `"gameOver"`: the state became game-over from another state (its drain
 *   was already pushed on the drain step);
 * - `"highScore"`: once per `getNewBestCount()` increment, at strength 1 on no
 *   element (06-11, D-15, D-25); the session submits the final score as it
 *   enters game-over, so the fanfare follows the game-over cue on that step.
 * A step with no change pushes nothing, so a held state never spams (T-05-17).
 *
 * Effects (06-09, D-17): with an `ObserverFx` attached, every nudge-count
 * increment calls `fx.onNudge(dir)` after its cue (the view kicks), the tilt
 * edge calls `fx.onTilt()` after its cue and every drain that is heard as `"drain"` calls
 * `fx.onDrain()` after its cue and flash, so tilts and drains shake the view. The lighter
 * drains of a multiball do not (11 D-22).
 * A backstop-saved drain (06-07) also raises the drain count, so it shakes too.
 * Every skill-shot count increment calls `fx.onSkillShot(getLastSkillLane())`
 * and every save-count increment `fx.onSave(getLastSaveKind())`, each after its
 * cue (06-13, D-19: the reward glint and the kickback sparks). A grace
 * re-serve's sting calls no effect: no save was spent, so no sparks. A cleared bank calls
 * `fx.onBankClear()` after its cue, and each ball given up `fx.onGiveUp(x, y)` with its last
 * place (09-15). A catch calls `fx.onSaucerCatch()` and an eject `fx.onSaucerEject()`, the
 * warning nothing: its light is the lamp's (09-19). Each paid jackpot calls `fx.onJackpot()` once
 * with the shot that paid it, after that of its catch (11-14, 12 D-29).
 *
 * Read-only by construction (T-05-16): it holds only `Pick<>` getter slices of
 * the session, the plunger, the flipper controller, the targets, the missions and the multiball, never a
 * world handle, and writes only scalars into the cue ring, the flash sink and the effects
 * sink. No allocation, no closures, no DOM, no engine import (type-only imports, plus
 * `fanfareRings`, the plain `SKILL_SHOT_MAX_POINTS` and `MISSION_LAST_SECONDS` tuning
 * constants and the pure `revealedRowCount` schedule).
 */

import { fanfareRings, type CueQueue, type FlashSink, type ObserverFx } from "../app/cue-queue";
import type { FlipperController } from "../control/flipper-controller";
import type { PlungerController } from "../control/plunger-controller";
import { revealedRowCount } from "../game/bonus";
import type { FirstLightView } from "../game/first-light";
import type { GameSession, GameState } from "../game/game-session";
import type { Missions } from "../game/missions";
import type { Multiball } from "../game/multiball";
import type { TableTargets } from "../game/table-targets";
import { MISSION_LAST_SECONDS, SKILL_SHOT_MAX_POINTS, type NudgeDir } from "../game/tuning";

/** The session getters the observer diffs. */
export type ObserverSession = Pick<
  GameSession,
  | "getState"
  | "isWarning"
  | "getSkillShotCount"
  | "getLastSkillValue"
  | "getLastSkillLane"
  | "getDrainCount"
  | "getBallCount"
  | "getGiveUpCount"
  | "getLastGiveUpX"
  | "getLastGiveUpY"
  | "getNudgeCount"
  | "getLastNudgeDir"
  | "getSaveCount"
  | "getReserveCount"
  | "getLastSaveKind"
  | "getNewBestCount"
  | "isBonusForfeit"
  | "getBonusTally"
  | "getBonusElapsed"
>;

/** The plunger's read-only counters: releases, and starts without the player (11-15). */
export type ObserverPlunger = Pick<
  PlungerController,
  "getReleaseCount" | "getLastReleaseCharge" | "getSelfLaunchCount"
>;

/** The flipper controller's read-only coil counters. */
export type ObserverFlippers = Pick<FlipperController, "getCoilOnCount" | "getCoilOffCount">;

/** The read-only counters of the drop bank (09-15) and the saucer (09-19), and an orbit's age. */
export type ObserverTargets = Pick<
  TableTargets,
  | "getClearCount"
  | "getSweepCount"
  | "getLastSweepValue"
  | "getRaiseCount"
  | "getOrbitAge"
  | "getCatchCount"
  | "getWarnCount"
  | "getEjectCount"
>;

/** The read-only counters and the shown second of the missions (10-07). */
export type ObserverMissions = Pick<
  Missions,
  | "getStartCount"
  | "getCompletionCount"
  | "getCompletionAge"
  | "getTimeOutCount"
  | "wasPromoted"
  | "getSecondsLeft"
>;

/** The read-only counters of First Light (12-10). */
export type ObserverFirstLight = Pick<
  FirstLightView,
  "getCatchCount" | "getStartCount" | "getEndCount" | "getJackpotCount" | "getSecondsLeft"
>;

/** The read-only counters of the lock, both multiballs and the jackpots (11-14, 11-15, 12-10). */
export type ObserverMultiball = Pick<
  Multiball,
  | "isActive"
  | "getLockLitCount"
  | "getLockCount"
  | "getStartCount"
  | "getEndCount"
  | "getRelitCount"
  | "getJackpotCount"
  | "getJackpotAge"
  | "getJackpotNumber"
  | "getJackpotShot"
  | "didJackpotPromote"
> & { readonly firstLight: ObserverFirstLight };

/** Where the observer's game events reach the effects (defined in app/cue-queue). */
export type { ObserverFx };

/** Element id for a cue that belongs to no table element. */
const NO_ELEMENT = -1;

/** After so many jackpots of one multiball the next ones sound no higher (11-UI-SPEC). */
const JACKPOT_PITCH_STEPS = 5;

/**
 * In First Light each main shot has a pitch of its own, in steps of a scale: semitones by element
 * id, at most `JACKPOT_PITCH_STEPS` (12-UI-SPEC, "Sound Contract"). An unknown id has 0.
 */
const SHOT_SEMITONES: Readonly<Record<number, number>> = Object.freeze({
  750: 0,
  720: 2,
  721: 2,
  722: 2,
  740: 4,
  741: 5,
});

/** The flash of the drain apron for a drain that ends no turn (11 D-22, 11-UI-SPEC). */
const LIGHT_DRAIN_FLASH = 0.4;

/** The nudge cue's element id: its direction (left 0, right 1, up 2). */
function nudgeElementId(dir: NudgeDir): number {
  return dir === "left" ? 0 : dir === "right" ? 1 : 2;
}

export class PresentationObserver {
  private readonly cues: CueQueue;
  private readonly flash: FlashSink;
  private readonly session: ObserverSession;
  private readonly plunger: ObserverPlunger;
  private readonly drainElementId: number;
  private readonly flippers: ObserverFlippers;
  private readonly flipperIds: readonly number[];
  private readonly fx: ObserverFx | null;
  /** The rules of the new targets (optional: without them nothing of them is heard). */
  private readonly targets: ObserverTargets | null;
  /** The missions (optional: without them nothing of them is heard). */
  private readonly missions: ObserverMissions | null;
  /** The lock and Double Dawn (optional: without them nothing of them is heard or shown). */
  private readonly multiball: ObserverMultiball | null;

  private prevState: GameState;
  private prevWarning: boolean;
  private prevReleases: number;
  private prevSkillShots: number;
  private prevDrains: number;
  private prevGiveUps: number;
  private prevNudges: number;
  private prevSaves: number;
  private prevReserves: number;
  private prevNewBests: number;
  private prevClears = 0;
  private prevSweeps = 0;
  private prevSweepValue = 0;
  private prevRaises = 0;
  private prevCatches = 0;
  private prevWarns = 0;
  private prevEjects = 0;
  private prevStarts = 0;
  private prevCompletions = 0;
  private prevTimeOuts = 0;
  private prevSeconds = 0;
  private prevSelfLaunches: number;
  private prevLockLits = 0;
  private prevLocks = 0;
  private prevDawns = 0;
  private prevEnds = 0;
  private prevRelits = 0;
  private prevJackpots = 0;
  private prevFinaleCatches = 0;
  private prevFinaleStarts = 0;
  private prevFinaleEnds = 0;
  private prevFinaleJackpots = 0;
  private prevFinaleSeconds = 0;
  /**
   * Bonus tally rows, the rank row included, revealed at the previous observe (0 outside a
   * tickable tally).
   */
  private prevRevealed: number;
  /** Per watched flipper (same index as flipperIds), preallocated once. */
  private readonly prevCoilOn: number[];
  private readonly prevCoilOff: number[];

  constructor(
    cues: CueQueue,
    flash: FlashSink,
    session: ObserverSession,
    plunger: ObserverPlunger,
    drainElementId: number,
    flippers: ObserverFlippers,
    flipperIds: readonly number[],
    fx: ObserverFx | null = null,
    targets: ObserverTargets | null = null,
    missions: ObserverMissions | null = null,
    multiball: ObserverMultiball | null = null,
  ) {
    this.cues = cues;
    this.fx = fx;
    this.targets = targets;
    this.missions = missions;
    this.multiball = multiball;
    if (multiball) this.rememberMultiball(multiball);
    this.flash = flash;
    this.session = session;
    this.plunger = plunger;
    this.drainElementId = drainElementId;
    this.prevState = session.getState();
    this.prevWarning = session.isWarning();
    this.prevReleases = plunger.getReleaseCount();
    this.prevSelfLaunches = plunger.getSelfLaunchCount();
    this.prevSkillShots = session.getSkillShotCount();
    this.prevDrains = session.getDrainCount();
    this.prevGiveUps = session.getGiveUpCount();
    this.prevNudges = session.getNudgeCount();
    this.prevSaves = session.getSaveCount();
    this.prevReserves = session.getReserveCount();
    this.prevNewBests = session.getNewBestCount();
    this.prevRevealed = this.revealedRows(this.prevState);
    if (targets) {
      this.rememberBank(targets);
      this.rememberSaucer(targets);
    }
    if (missions) this.rememberMissions(missions);
    this.flippers = flippers;
    this.flipperIds = flipperIds;
    this.prevCoilOn = new Array<number>(flipperIds.length);
    this.prevCoilOff = new Array<number>(flipperIds.length);
    for (let i = 0; i < flipperIds.length; i++) {
      const id = flipperIds[i] ?? -1;
      this.prevCoilOn[i] = flippers.getCoilOnCount(id);
      this.prevCoilOff[i] = flippers.getCoilOffCount(id);
    }
  }

  /** Diff once per fixed step and push this step's cues in the fixed order. */
  observe(): void {
    const state = this.session.getState();
    const warning = this.session.isWarning();
    const releases = this.plunger.getReleaseCount();
    const skillShots = this.session.getSkillShotCount();
    const drains = this.session.getDrainCount();
    const giveUps = this.session.getGiveUpCount();
    const nudges = this.session.getNudgeCount();
    const saves = this.session.getSaveCount();
    const reserves = this.session.getReserveCount();
    const newBests = this.session.getNewBestCount();
    const revealed = this.revealedRows(state);
    const prev = this.prevState;
    const fanfare = fanfareRings(this.missions, this.multiball);

    if (prev === "game-over" && state === "playing") this.cues.push("start", NO_ELEMENT, 1);

    const ids = this.flipperIds;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i] ?? -1;
      const on = this.flippers.getCoilOnCount(id);
      for (let n = this.prevCoilOn[i] ?? on; n < on; n++) this.cues.push("flipperUp", id, 1);
      this.prevCoilOn[i] = on;
    }
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i] ?? -1;
      const off = this.flippers.getCoilOffCount(id);
      for (let n = this.prevCoilOff[i] ?? off; n < off; n++) this.cues.push("flipperDown", id, 1);
      this.prevCoilOff[i] = off;
    }

    if (releases > this.prevReleases) {
      const charge = this.plunger.getLastReleaseCharge();
      for (let n = this.prevReleases; n < releases; n++)
        this.cues.push("launch", NO_ELEMENT, charge);
    }
    const selfLaunches = this.plunger.getSelfLaunchCount();
    if (selfLaunches > this.prevSelfLaunches) this.cues.push("launch", NO_ELEMENT, 1);
    this.prevSelfLaunches = selfLaunches;

    if (nudges > this.prevNudges) {
      const dir = this.session.getLastNudgeDir();
      const id = nudgeElementId(dir);
      for (let n = this.prevNudges; n < nudges; n++) {
        this.cues.push("nudge", id, 1);
        if (this.fx) this.fx.onNudge(dir);
      }
    }

    // From playing straight to a forfeit: the tilt of this step has ended the turn as well.
    const tiltedOut = prev === "playing" && state === "bonus" && this.session.isBonusForfeit();
    if ((state === "tilted" && prev !== "tilted") || tiltedOut) {
      this.cues.push("tilt", NO_ELEMENT, 1);
      if (this.fx) this.fx.onTilt();
    }

    if (warning && !this.prevWarning) this.cues.push("warning", NO_ELEMENT, 1);

    if (this.missions && this.missions.getCompletionCount() > this.prevCompletions) {
      this.withdrawOrbits();
      const rankUp = this.missions.wasPromoted() && !this.promotesNow();
      this.cues.push(rankUp ? "rankUp" : "missionDone", NO_ELEMENT, 1);
    }

    if (skillShots > this.prevSkillShots) {
      const lane = this.session.getLastSkillLane();
      const strength = this.session.getLastSkillValue() / SKILL_SHOT_MAX_POINTS;
      for (let n = this.prevSkillShots; n < skillShots; n++) {
        if (!fanfare) this.cues.push("skillShot", lane, strength);
        if (this.fx) this.fx.onSkillShot(lane);
      }
    }

    if (this.targets) {
      this.observeBank(this.targets, fanfare);
      this.observeSaucer(this.targets);
    }
    if (this.multiball) this.observeMultiball(this.multiball);
    if (this.missions) this.observeMissions(this.missions);

    if (drains > this.prevDrains) this.observeDrain(state);

    for (let n = this.prevGiveUps; n < giveUps; n++) {
      this.cues.push("ballLost", NO_ELEMENT, 1);
      // Each at its own place, the earlier one first.
      const back = giveUps - 1 - n;
      const { session, fx } = this;
      if (fx) fx.onGiveUp(session.getLastGiveUpX(back), session.getLastGiveUpY(back));
    }

    // A re-serve without a new save spent none (a kickback's grace backstop): still a saved
    // ball, so the sting, but no save sparks.
    if (saves > this.prevSaves || reserves > this.prevReserves) {
      this.cues.push("ballSave", NO_ELEMENT, 1);
      if (saves > this.prevSaves && this.fx) this.fx.onSave(this.session.getLastSaveKind());
    }

    for (let n = this.prevRevealed; n < revealed; n++) this.cues.push("bonusTick", NO_ELEMENT, 1);

    if (state === "game-over" && prev !== "game-over") this.cues.push("gameOver", NO_ELEMENT, 1);

    for (let n = this.prevNewBests; n < newBests; n++) this.cues.push("highScore", NO_ELEMENT, 1);

    this.prevState = state;
    this.prevWarning = warning;
    this.prevReleases = releases;
    this.prevSkillShots = skillShots;
    this.prevDrains = drains;
    this.prevGiveUps = giveUps;
    this.prevNudges = nudges;
    this.prevSaves = saves;
    this.prevReserves = reserves;
    this.prevNewBests = newBests;
    this.prevRevealed = revealed;
    if (this.multiball) this.rememberMultiball(this.multiball);
  }

  /**
   * The drains of a step, one or more. The session has dealt with them: after a tilt it says
   * whether another ball is left, and otherwise the multiball says whether it goes on or has just
   * ended with one ball. Everything else is a drain as in a game with one ball.
   */
  private observeDrain(state: GameState): void {
    const { multiball } = this;
    const oneLeft = multiball !== null && multiball.getEndCount() > this.prevEnds;
    const oneTilted = state === "tilted" && this.session.getBallCount() > 0;
    if (oneTilted || oneLeft || multiball?.isActive()) {
      if (oneLeft) this.cues.push("multiballEnd", NO_ELEMENT, 1);
      this.flash.record(this.drainElementId, LIGHT_DRAIN_FLASH);
      return;
    }
    this.cues.push("drain", this.drainElementId, 1);
    this.flash.record(this.drainElementId, 1);
    if (this.fx) this.fx.onDrain();
  }

  /**
   * The sounds of the drop bank: at most one award, none during a fanfare, then the reset. A lock
   * that lights is heard in place of the award.
   */
  private observeBank(targets: ObserverTargets, fanfare: boolean): void {
    const cleared = targets.getClearCount() > this.prevClears;
    if (cleared && this.fx) this.fx.onBankClear();
    if (this.multiball && this.multiball.getLockLitCount() > this.prevLockLits) {
      if (!fanfare) this.cues.push("lockLit", NO_ELEMENT, 1);
    } else if (cleared) {
      if (!fanfare) this.cues.push("bankClear", NO_ELEMENT, 1);
    } else if (
      targets.getSweepCount() > this.prevSweeps ||
      targets.getLastSweepValue() > this.prevSweepValue
    ) {
      if (!fanfare) this.cues.push("sweep", NO_ELEMENT, 1);
    }
    if (targets.getRaiseCount() > this.prevRaises) this.cues.push("bankReset", NO_ELEMENT, 1);
    this.rememberBank(targets);
  }

  private rememberBank(targets: ObserverTargets): void {
    this.prevClears = targets.getClearCount();
    this.prevSweeps = targets.getSweepCount();
    this.prevSweepValue = targets.getLastSweepValue();
    this.prevRaises = targets.getRaiseCount();
  }

  /** The three sounds of the saucer, in the order in which the rules can do them in one step. */
  private observeSaucer(targets: ObserverTargets): void {
    if (targets.getEjectCount() > this.prevEjects) {
      this.cues.push("saucerEject", NO_ELEMENT, 1);
      if (this.fx) this.fx.onSaucerEject();
    }
    if (targets.getCatchCount() > this.prevCatches) {
      this.cues.push("saucerCatch", NO_ELEMENT, 1);
      if (this.fx) this.fx.onSaucerCatch();
    }
    if (targets.getWarnCount() > this.prevWarns) this.cues.push("saucerWarn", NO_ELEMENT, 1);
    this.rememberSaucer(targets);
  }

  private rememberSaucer(targets: ObserverTargets): void {
    this.prevCatches = targets.getCatchCount();
    this.prevWarns = targets.getWarnCount();
    this.prevEjects = targets.getEjectCount();
  }

  /**
   * Lock, start of either multiball, end and clock of First Light, and relight. Then the fanfare
   * and the light of a paid jackpot, beside the clonk and the ring of its catch. Several on one step
   * have one fanfare, and each its light at its own shot. A lit lock is heard with the bank, the end
   * of Double Dawn with the drains.
   */
  private observeMultiball(multiball: ObserverMultiball): void {
    const { firstLight } = multiball;
    const kept = firstLight.getCatchCount() > this.prevFinaleCatches;
    if (kept || multiball.getLockCount() > this.prevLocks) {
      this.cues.push("ballLocked", NO_ELEMENT, 1);
    }
    if (firstLight.getStartCount() > this.prevFinaleStarts) {
      this.cues.push("firstLight", NO_ELEMENT, 1);
    }
    if (firstLight.getEndCount() > this.prevFinaleEnds) {
      this.cues.push("firstLightEnd", NO_ELEMENT, 1);
    }
    this.observeSecond(firstLight.getSecondsLeft(), this.prevFinaleSeconds);
    if (multiball.getStartCount() > this.prevDawns) this.cues.push("doubleDawn", NO_ELEMENT, 1);
    if (multiball.getRelitCount() > this.prevRelits) {
      this.withdrawOrbits();
      this.cues.push("jackpotLit", NO_ELEMENT, 1);
    }
    const jackpots = multiball.getJackpotCount();
    if (jackpots > this.prevJackpots) {
      this.withdrawOrbits();
      const semitones =
        firstLight.getJackpotCount() > this.prevFinaleJackpots
          ? this.highestShot(multiball, jackpots - this.prevJackpots)
          : multiball.getJackpotNumber() - 1;
      const kind = multiball.didJackpotPromote() ? "jackpotUp" : "jackpot";
      this.cues.push(kind, NO_ELEMENT, semitones / JACKPOT_PITCH_STEPS);
    }
    for (let n = this.prevJackpots; n < jackpots; n++) {
      if (this.fx) this.fx.onJackpot(multiball.getJackpotShot(jackpots - 1 - n));
    }
  }

  /** The highest pitch of the shots that paid the latest `count` jackpots (semitones). */
  private highestShot(multiball: ObserverMultiball, count: number): number {
    let highest = 0;
    for (let back = 0; back < count; back++) {
      highest = Math.max(highest, SHOT_SEMITONES[multiball.getJackpotShot(back)] ?? 0);
    }
    return highest;
  }

  /** At the end of a step, because the drains and the fanfare of a mission ask for it too. */
  private rememberMultiball(multiball: ObserverMultiball): void {
    this.prevLockLits = multiball.getLockLitCount();
    this.prevLocks = multiball.getLockCount();
    this.prevDawns = multiball.getStartCount();
    this.prevEnds = multiball.getEndCount();
    this.prevRelits = multiball.getRelitCount();
    this.prevJackpots = multiball.getJackpotCount();
    this.prevFinaleCatches = multiball.firstLight.getCatchCount();
    this.prevFinaleStarts = multiball.firstLight.getStartCount();
    this.prevFinaleEnds = multiball.firstLight.getEndCount();
    this.prevFinaleJackpots = multiball.firstLight.getJackpotCount();
    this.prevFinaleSeconds = multiball.firstLight.getSecondsLeft();
  }

  /** Whether a jackpot of this very step promotes. */
  private promotesNow(): boolean {
    const { multiball } = this;
    if (!multiball || multiball.getJackpotCount() === this.prevJackpots) return false;
    return multiball.didJackpotPromote();
  }

  /**
   * Take back the hums of the orbits that were paid on this step, before a more important sound.
   * With two balls there can be two of them (11-RESEARCH, P2).
   */
  private withdrawOrbits(): void {
    let more = this.targets?.getOrbitAge() === 0;
    while (more) more = this.cues.withdraw("orbit");
  }

  /** Start, time-out and tick of a mission. Its fanfare is above, at the skill shot. */
  private observeMissions(missions: ObserverMissions): void {
    if (missions.getStartCount() > this.prevStarts) this.cues.push("missionStart", NO_ELEMENT, 1);
    if (missions.getTimeOutCount() > this.prevTimeOuts) {
      this.cues.push("missionFail", NO_ELEMENT, 1);
    }
    this.observeSecond(missions.getSecondsLeft(), this.prevSeconds);
    this.rememberMissions(missions);
  }

  /** The tick of a clock whose shown second was `before` on the step before, in its last seconds. */
  private observeSecond(seconds: number, before: number): void {
    if (seconds !== before && seconds > 0 && seconds <= MISSION_LAST_SECONDS) {
      this.cues.push("missionTick", NO_ELEMENT, 1);
    }
  }

  private rememberMissions(missions: ObserverMissions): void {
    this.prevStarts = missions.getStartCount();
    this.prevCompletions = missions.getCompletionCount();
    this.prevTimeOuts = missions.getTimeOutCount();
    this.prevSeconds = missions.getSecondsLeft();
  }

  /**
   * Rows of the tally in progress revealed so far, the rank row included: 0 outside
   * `"bonus"`, and for a forfeit and an all-zero tally, which have none (nothing to tick).
   */
  private revealedRows(state: GameState): number {
    if (state !== "bonus") return 0;
    return revealedRowCount(this.session.getBonusTally().places, this.session.getBonusElapsed());
  }
}
