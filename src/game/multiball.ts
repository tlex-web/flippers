/**
 * Multiball: the lock in the saucer, the second ball and Double Dawn with its ball save (plans
 * 11-07 and 11-09, LOCK-01, MBALL-01 to MBALL-03).
 *
 * A pure module like the missions: no world, no wall clock, no random source. `composeGame`
 * attaches it to the session between the table's targets and the missions, and calls `tick()`
 * once per fixed step.
 *
 * - The first lock of a game is lit by `LOCK_FIRST_TARGETS` fallen targets, counted over all of
 *   its balls (11 D-01, D-02), and each later one by `LOCK_BANKS` cleared banks. Nothing else
 *   lights it.
 * - What falls while the lock is lit, a ball is locked or Double Dawn runs counts for no lock,
 *   also not later (11 D-03, D-04).
 * - A catch with a lit lock keeps the ball in the cup, with no time limit, and the session owes
 *   the player a second one to launch (`GameSession.lockBall()`, 11 D-08).
 * - Double Dawn starts on the step on which that ball is clear of the launch chute. From that step
 *   on the cup is no longer to be held open, so it warns and sends the first ball off (11 D-11).
 *   A weak plunge that falls back changes nothing.
 * - Every ball that drains in the first 10 seconds comes back, and for 2 more that nobody sees
 *   (11 D-12, D-13). The age of the start is the only clock of that save, so a ball that comes
 *   back cannot start it afresh. The one-ball save ended with the lock and is not armed again
 *   before the next ball of the game, so the center post stays down (11 D-14, D-17).
 * - It is over on the step on which one ball is left in all, on the table or owed (11 D-22). That
 *   costs nothing, and the turn goes on. The last ball ends the turn, a tilt the multiball at once.
 *
 * What a catch does is decided by `saucerUse()` of the missions alone (11 D-07). Two getters give
 * its answer for two moments: `getSaucerUse()` for a catch that came now, and `getCatchUse()` for
 * the catch of this step.
 *
 * Phases: `"none"`, `"locked"` from the catch until the second ball is clear of the chute, and
 * `"running"`. They are no states of the game: the session stays `"playing"` in all three.
 *
 * Order of a step: nudge and tilt, `session.tick()`, `tick()` here, the clock of the missions, the
 * contacts, the targets, the saucer, the drain. So a target that falls on the step of a catch
 * counts before it.
 *
 * Counters only go up, over a new game too. Ages count step ends: 0 at the end of the event's own
 * step, -1 for none.
 *
 * Each field names how long it lives: step, turn, game or page. Allocation-free after
 * construction.
 */

import type { SaveLampPhase } from "./ball-save";
import type { GameSession, MultiballRules, SessionTargets } from "./game-session";
import { saucerUse, type Missions, type SaucerUse } from "./missions";
import type { SwitchKind } from "./reactive-elements";
import type { TableTargets } from "./table-targets";
import {
  BALL_SAVE_BLINK_STEPS,
  LOCK_BANKS,
  LOCK_FIRST_TARGETS,
  MULTIBALL_SAVE_GRACE_STEPS,
  MULTIBALL_SAVE_STEPS,
} from "./tuning";

/** Where the multiball stands. */
export type MultiballPhase = "none" | "locked" | "running";

/** What the rules ask of the session. */
export type MultiballTable = Pick<GameSession, "award" | "lockBall">;

export class Multiball implements SessionTargets, MultiballRules {
  private readonly table: MultiballTable;
  private readonly bank: Pick<TableTargets, "getClearCount">;
  private readonly missions: Pick<Missions, "isReady">;

  /** Lives for a turn, but not past a tilt. */
  private phase: MultiballPhase = "none";
  /** Lives for a step, from its catch to the next `tick()`: what that catch does. */
  private catchUse: SaucerUse = "plain";
  /** Lives for a turn, but not past a tilt: step ends since the start of Double Dawn, or -1. */
  private startAge = -1;
  /** Lives for a turn, but not past a tilt: step ends since the latest end of Double Dawn, or -1. */
  private endAge = -1;
  /**
   * Lives for a turn, but not past a tilt or the use of the lock: step ends since the latest target
   * or bank that counted, or -1.
   */
  private lockAge = -1;

  /** Lives for a game: whether the next catch locks its ball. */
  private lockLit = false;
  /** Lives for a game: what has fallen for the lock ahead. 0 while one is lit. */
  private progress = 0;
  /** Lives for a game: whether no ball of it was locked yet. */
  private firstLock = true;

  /**
   * Lives as long as the page: how many clears of the bank these rules have heard of. Every fallen
   * target brings it up to date, whether or not it counts. Otherwise a bank that counted for
   * nothing would be counted by the next target.
   */
  private clearsSeen: number;

  /** Live as long as the page. */
  private lockLits = 0;
  private locks = 0;
  private starts = 0;
  private ends = 0;

  constructor(
    table: MultiballTable,
    bank: Pick<TableTargets, "getClearCount">,
    missions: Pick<Missions, "isReady">,
  ) {
    this.table = table;
    this.bank = bank;
    this.missions = missions;
    this.clearsSeen = bank.getClearCount();
  }

  /**
   * One fixed step, after `session.tick()`, which has brought the roles of the balls up to date.
   * `ballInPlay`: whether any ball is clear of the chute and not held. `ballHeld`: whether one is.
   */
  tick(ballInPlay: boolean, ballHeld: boolean): void {
    this.catchUse = "plain";
    if (this.startAge >= 0) this.startAge++;
    if (this.endAge >= 0) this.endAge++;
    if (this.lockAge >= 0) this.lockAge++;
    // With the first ball in the cup, one in play is the second one.
    if (this.phase === "locked" && ballHeld && ballInPlay) this.start();
  }

  /** A new game: no lock, no progress, and the first lock ahead (11 D-01). */
  onGameStart(): void {
    this.endTurn();
    this.lockLit = false;
    this.progress = 0;
    this.firstLock = true;
  }

  /** A lit lock and its progress go on to the next ball (11 D-02). */
  onServe(): void {}

  onReServe(): void {}

  onBallLost(): void {
    this.endTurn();
  }

  /** The locked ball is lost with the others. A lit lock and its progress stay (11 D-27). */
  onTilt(): void {
    this.endTurn();
  }

  onGameOver(): void {
    this.endTurn();
  }

  /** A scored switch, passed on by the session: a fallen target, then the catches of the step. */
  onSwitch(kind: SwitchKind): void {
    if (kind === "target") this.countTarget();
    else if (kind === "saucer") this.catchBall();
  }

  /** The rank multiplies the bonus, not the multiball. `composeGame` asks the missions. */
  getBonusMultiplier(): number {
    return 1;
  }

  /**
   * A target has fallen. The bank counts its clear before anybody hears of the target, so the last
   * target of a bank is known by the count.
   */
  private countTarget(): void {
    const clears = this.bank.getClearCount();
    const cleared = clears !== this.clearsSeen;
    this.clearsSeen = clears;
    if (this.isActive() || this.lockLit) return;
    if (!this.firstLock && !cleared) return;
    this.lockAge = 0;
    this.progress++;
    if (this.progress < (this.firstLock ? LOCK_FIRST_TARGETS : LOCK_BANKS)) return;
    this.progress = 0;
    this.lockLit = true;
    this.lockLits++;
  }

  private catchBall(): void {
    // Before anything changes: a used lock is no longer lit.
    this.catchUse = this.getSaucerUse();
    if (this.catchUse !== "lock") return;
    this.phase = "locked";
    this.lockLit = false;
    this.firstLock = false;
    this.lockAge = -1;
    this.locks++;
    this.table.lockBall();
  }

  private start(): void {
    this.phase = "running";
    this.starts++;
    this.startAge = 0;
  }

  /** Nothing is locked and no multiball runs any more. */
  private stop(): void {
    this.phase = "none";
    this.startAge = -1;
  }

  /** The turn is over, or the table tilted. What lives for a game stays. */
  private endTurn(): void {
    this.stop();
    this.lockAge = -1;
    this.endAge = -1;
  }

  getPhase(): MultiballPhase {
    return this.phase;
  }

  /** Whether a ball is locked or Double Dawn runs. */
  isActive(): boolean {
    return this.phase !== "none";
  }

  /** For the session: whether every ball on the plunger starts by itself. Not while one is locked. */
  isRunning(): boolean {
    return this.phase === "running";
  }

  /**
   * For the session: whether a drained ball comes back. While one is locked it does, or the ball
   * in the cup would wait for a partner that never comes (11 D-08). In Double Dawn it does for
   * the time of the save and its grace, any number of times (11 D-12, D-13).
   */
  isDrainSaved(): boolean {
    if (this.phase !== "running") return this.phase === "locked";
    return this.startAge < MULTIBALL_SAVE_STEPS + MULTIBALL_SAVE_GRACE_STEPS;
  }

  /**
   * The save lamp: steady while a ball is locked and in Double Dawn, blinking in the last
   * `BALL_SAVE_BLINK_STEPS` of the save, then off. Nothing shows the grace (11 D-13). Always off
   * without a multiball: then the session's own save has the lamp.
   */
  getSaveLampPhase(): SaveLampPhase {
    if (this.phase === "locked") return "steady";
    if (this.phase === "none" || this.startAge >= MULTIBALL_SAVE_STEPS) return "off";
    return this.startAge < MULTIBALL_SAVE_STEPS - BALL_SAVE_BLINK_STEPS ? "steady" : "blink";
  }

  /**
   * From the session: balls were lost for good, and `left` are still on the table or owed. With
   * one left Double Dawn is over, wherever that one is, and it costs nothing else (11 D-22).
   */
  onBallsLeft(left: number): void {
    if (this.phase !== "running" || left !== 1) return;
    this.stop();
    this.ends++;
    this.endAge = 0;
  }

  /** For the saucer: whether it keeps its ball without a time limit. */
  isHoldOpen(): boolean {
    return this.phase === "locked";
  }

  /**
   * What a catch would do if it came now. Computed on each call and right on every step, also
   * between two catches and without `lockRules`. It does not look at a tilt, the tally or game
   * over. The lamps read it.
   */
  getSaucerUse(): SaucerUse {
    return saucerUse(this.lockLit, false, this.isActive(), this.missions.isReady());
  }

  /**
   * What the catch of this step does, `"plain"` without one. Kept from before the catch, because
   * the catch itself changes the answer of `getSaucerUse()`. Only the missions read it, later in
   * the same step.
   */
  getCatchUse(): SaucerUse {
    return this.catchUse;
  }

  /** Whether the next catch locks its ball. */
  isLockLit(): boolean {
    return this.lockLit;
  }

  /** How much of the two that light the lock ahead is done: 0 or 1. */
  getLockProgress(): number {
    return this.progress;
  }

  /** Whether the lock ahead, lit or not, is the first one of the game. */
  isFirstLock(): boolean {
    return this.firstLock;
  }

  /**
   * Step ends since the latest target or bank that counted for the lock: 0 at the end of its own
   * step, -1 before any, after the lock was used, and after the turn, a tilt or the game.
   */
  getLockAge(): number {
    return this.lockAge;
  }

  /** Times the lock was lit since construction. */
  getLockLitCount(): number {
    return this.lockLits;
  }

  /** Balls locked since construction. */
  getLockCount(): number {
    return this.locks;
  }

  /** Starts of Double Dawn since construction. */
  getStartCount(): number {
    return this.starts;
  }

  /**
   * Step ends since Double Dawn started: 0 at the end of the step on which the second ball was
   * clear of the chute, -1 when none runs.
   */
  getStartAge(): number {
    return this.startAge;
  }

  /** Times Double Dawn ended with one ball left. The end of the turn and a tilt do not count. */
  getEndCount(): number {
    return this.ends;
  }

  /**
   * Step ends since the latest of these: 0 at the end of the step on which the other ball was
   * lost, -1 before any, and after the turn, a tilt or the game.
   */
  getEndAge(): number {
    return this.endAge;
  }
}
