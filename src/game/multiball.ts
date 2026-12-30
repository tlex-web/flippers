/**
 * Multiball: the lock in the saucer, the second ball, Double Dawn with its ball save and its
 * jackpot, and First Light (plans 11-07, 11-09, 11-10 and 12-06, LOCK-01, MBALL-01 to MBALL-04,
 * JACK-01, FINAL-01). There are two kinds of multiball, Double Dawn and First Light, and one
 * object for both: who asks whether there are two balls gets one answer.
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
 * - The jackpot is lit from the first step of Double Dawn. A catch collects it, on top of the
 *   points of every catch, and a paid orbit on either side lights it again; nothing else does
 *   (11 D-18, D-20). An orbit is what the targets report as one: there is no second rule for it.
 *   The first jackpot of each Double Dawn pays `JACKPOT_POINTS`, and each one after it
 *   `JACKPOT_STEP_POINTS` more (11 D-19). The first one of a game promotes (11 D-21).
 * - It is over on the step on which one ball is left in all, on the table or owed (11 D-22). That
 *   costs nothing, and the turn goes on. The last ball ends the turn, a tilt the multiball at once.
 * - A jackpot that is lit then can still be collected for `LAST_CHANCE_STEPS`, which stand still
 *   while the ball that is left is held. No orbit lights it again (11 D-23). The turn, a tilt and a
 *   used lock end this last chance too.
 *
 * First Light, only with the rules of the finale. When it is lit, its clock and its numbers are in
 * `first-light.ts`, which is written here alone and read by all others through `firstLight`:
 *
 * - The catch with it lit keeps its ball like a lock, and the player launches the second one by hand
 *   (12 D-03). The lock ahead stays as it is, lit or not, and a mission that still runs is over.
 * - From the start on, the step on which the second ball is clear of the chute, each main shot pays
 *   `FIRST_LIGHT_JACKPOT_POINTS`: a paid orbit, a target that falls and a catch, always, and several
 *   on one step each (12 D-09, D-10). They promote nobody, do not count for the value of Double
 *   Dawn's jackpot, and what falls counts for no lock (12 D-11, D-12).
 * - From the catch to the end every ball that drains comes back (12 D-07).
 * - It ends on time and in no other way but a tilt. Then its two balls play on as a Double Dawn
 *   without a save and with an unlit jackpot. That one is no start: no count and no sign of one
 *   (12 D-14, D-15). The missions start afresh on that step, at higher values (12 D-16, D-17).
 * - A tilt between the catch and the end loses it. The missions start afresh all the same (12 D-18).
 *
 * What a catch does is decided by `saucerUse()` of the missions alone (11 D-07). Two getters give
 * its answer for two moments: `getSaucerUse()` for a catch that came now, and `getCatchUse()` for
 * the catch of this step.
 *
 * Phases: `"none"`, `"locked"` from the catch until the second ball is clear of the chute, and
 * `"running"`. Both kinds share the last two, and `firstLight.isOn()` tells them apart. They are no
 * states of the game: the session stays `"playing"` in all three.
 *
 * Order of a step: nudge and tilt, `session.tick()`, `tick()` here, the clock of the missions, the
 * contacts, the targets, the orbits, the saucer, the drain. So a target that falls and an orbit
 * that is paid on the step of a catch count before it. First Light ends in `tick()`: a shot of that
 * step pays its usual points alone, an orbit lights the jackpot already, and a ball that drains is
 * lost. A tilt of that step comes first and loses it.
 *
 * Counters only go up, over a new game too. Ages count step ends: 0 at the end of the event's own
 * step, -1 for none.
 *
 * Each field names how long it lives: step, turn, game or page. Allocation-free after
 * construction.
 */

import type { SaveLampPhase } from "./ball-save";
import { FirstLight, type FirstLightView } from "./first-light";
import type { GameSession, MultiballRules, SessionTargets } from "./game-session";
import { saucerUse, type Missions, type SaucerUse } from "./missions";
import type { Ranks } from "./ranks";
import type { SwitchKind } from "./reactive-elements";
import type { TableTargets } from "./table-targets";
import {
  BALL_SAVE_BLINK_STEPS,
  FIRST_LIGHT_JACKPOT_POINTS,
  JACKPOT_POINTS,
  JACKPOT_STEP_POINTS,
  LAST_CHANCE_STEPS,
  LOCK_BANKS,
  LOCK_FIRST_TARGETS,
  MULTIBALL_SAVE_GRACE_STEPS,
  MULTIBALL_SAVE_STEPS,
} from "./tuning";

/** How many of the latest jackpots keep their shot. More are never paid on one step. */
const JACKPOT_SHOT_PLACES = 8;

/** Where the multiball stands. */
export type MultiballPhase = "none" | "locked" | "running";

/** What the rules ask of the session. */
export type MultiballTable = Pick<GameSession, "award" | "lockBall">;

/** What the rules ask of the missions, and tell them. */
export type MultiballMissions = Pick<
  Missions,
  "isReady" | "freezeForLock" | "getDoneCount" | "endForFirstLight" | "startAfresh"
>;

export class Multiball implements SessionTargets, MultiballRules {
  private readonly table: MultiballTable;
  private readonly bank: Pick<TableTargets, "getClearCount">;
  private readonly missions: MultiballMissions;
  private readonly ranks: Pick<Ranks, "onJackpot" | "getRank">;
  /** The one object behind `firstLight`. Nothing outside of this class writes to it. */
  private readonly finale: FirstLight;
  /** First Light as everybody else reads it. Without the rules of the finale it is never lit. */
  readonly firstLight: FirstLightView;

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
  /**
   * Lives for one Double Dawn and the last chance after it: whether a catch of this step collects
   * the jackpot. Still true in the last step of the last chance, at whose end no time is left.
   */
  private jackpotLit = false;
  /** Lives for the last chance: the steps left of it, 0 without one. */
  private lastChance = 0;
  /** Lives for a turn, but not past a tilt: step ends since an orbit last lit it, or -1. */
  private relitAge = -1;

  /**
   * Lives for a game, and from one ball kept in the saucer to the next: the jackpots of this Double
   * Dawn. Those of First Light count there alone.
   */
  private jackpots = 0;
  /** Lives for a game: what the latest jackpot paid, in First Light all of its step together. */
  private lastJackpot = 0;
  /** Lives for a game: whether the latest jackpot promoted. */
  private promoted = false;
  /** Lives for a game, but not past a tilt: step ends since the latest jackpot, or -1. */
  private jackpotAge = -1;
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
  private jackpotCount = 0;
  private relits = 0;
  /** The element that paid each of the latest jackpots: the one with count n is at n % places. */
  private readonly jackpotShots = new Int32Array(JACKPOT_SHOT_PLACES).fill(-1);

  /**
   * `ranks`: those of the missions. They start afresh with a new game, so nothing here does it.
   * `finaleRules`: whether First Light can be lit (12 D-31).
   */
  constructor(
    table: MultiballTable,
    bank: Pick<TableTargets, "getClearCount">,
    missions: MultiballMissions,
    ranks: Pick<Ranks, "onJackpot" | "getRank">,
    finaleRules = false,
  ) {
    this.table = table;
    this.bank = bank;
    this.missions = missions;
    this.ranks = ranks;
    this.finale = new FirstLight(ranks, missions, finaleRules);
    this.firstLight = this.finale;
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
    if (this.jackpotAge >= 0) this.jackpotAge++;
    if (this.relitAge >= 0) this.relitAge++;
    if (this.phase === "none" && this.jackpotLit) this.tickLastChance(ballHeld);
    // Before the look for a start, so that the start step is the first one on its clock.
    if (this.finale.tick(ballInPlay)) this.endFirstLight();
    // With the first ball in the cup, one in play is the second one.
    if (this.phase === "locked" && ballHeld && ballInPlay) this.start();
  }

  private tickLastChance(ballHeld: boolean): void {
    if (this.lastChance === 0) this.jackpotLit = false;
    else if (!ballHeld) this.lastChance--;
  }

  /** A new game: no lock, no progress, and the first lock ahead (11 D-01). */
  onGameStart(): void {
    this.endTurn();
    this.lockLit = false;
    this.progress = 0;
    this.firstLock = true;
    this.jackpots = 0;
    this.lastJackpot = 0;
    this.promoted = false;
    this.jackpotAge = -1;
    this.finale.onGameStart();
  }

  /** A lit lock and its progress go on to the next ball (11 D-02). */
  onServe(): void {}

  onReServe(): void {}

  /** The ages of the latest jackpot and of First Light's end go on into tally and next ball. */
  onBallLost(): void {
    this.endTurn();
  }

  /**
   * The locked ball is lost with the others, and First Light with its balls. A lit lock and its
   * progress stay (11 D-27), and so does a First Light that is only lit (12 D-01). The missions hear
   * of the tilt after this and have none to fail then.
   */
  onTilt(): void {
    this.endTurn();
    this.jackpotAge = -1;
    this.finale.endAges();
  }

  onGameOver(): void {
    this.endTurn();
    this.jackpotAge = -1;
    this.finale.endAges();
  }

  /**
   * A scored switch, passed on by the session: the fallen targets of the step, then its orbits,
   * then its catches.
   */
  onSwitch(kind: SwitchKind, elementId: number): void {
    if (kind === "target") this.countTarget(elementId);
    else if (kind === "orbit") this.hearOrbit(elementId);
    else if (kind === "saucer") this.catchBall(elementId);
  }

  /** The rank multiplies the bonus, not the multiball. `composeGame` asks the missions. */
  getBonusMultiplier(): number {
    return 1;
  }

  /**
   * A target has fallen. The bank counts its clear before anybody hears of the target, so the last
   * target of a bank is known by the count. In First Light it pays a jackpot and counts for no lock.
   */
  private countTarget(elementId: number): void {
    const clears = this.bank.getClearCount();
    const cleared = clears !== this.clearsSeen;
    this.clearsSeen = clears;
    if (this.finale.isRunning()) this.payFirstLight(elementId);
    if (this.isActive() || this.lockLit) return;
    if (!this.firstLock && !cleared) return;
    this.lockAge = 0;
    this.progress++;
    if (this.progress < (this.firstLock ? LOCK_FIRST_TARGETS : LOCK_BANKS)) return;
    this.progress = 0;
    this.lockLit = true;
    this.lockLits++;
  }

  private catchBall(elementId: number): void {
    // Before anything changes: a used lock is no longer lit.
    this.catchUse = this.useOfCatch(this.jackpotLit);
    if (this.catchUse === "firstLight") this.keepForFirstLight();
    else if (this.catchUse === "lock") this.lockBall();
    else if (this.catchUse === "jackpot" && this.finale.isRunning()) this.payFirstLight(elementId);
    else if (this.catchUse === "jackpot") this.payJackpot(elementId);
  }

  private lockBall(): void {
    this.phase = "locked";
    this.unlight();
    this.lockLit = false;
    this.firstLock = false;
    this.lockAge = -1;
    this.jackpots = 0;
    this.locks++;
    // Before the missions hear of this catch.
    this.missions.freezeForLock();
    this.table.lockBall();
  }

  /**
   * The catch starts First Light: its ball is kept like a locked one. The lock ahead stays as it
   * is, lit or not (12 D-02), and a mission that still runs is over (12 D-04).
   */
  private keepForFirstLight(): void {
    this.phase = "locked";
    this.unlight();
    this.lockAge = -1;
    this.jackpots = 0;
    // Before the missions hear of this catch.
    this.missions.endForFirstLight();
    this.table.lockBall();
    this.finale.onCatch();
  }

  /** Points through the one gate, then the promotion. `elementId`: the shot that pays it. */
  private payJackpot(elementId: number): void {
    this.lastJackpot = JACKPOT_POINTS + JACKPOT_STEP_POINTS * this.jackpots;
    this.table.award(this.lastJackpot);
    this.promoted = this.ranks.onJackpot();
    this.unlight();
    this.jackpots++;
    this.jackpotShots[this.jackpotCount % JACKPOT_SHOT_PLACES] = elementId;
    this.jackpotCount++;
    this.jackpotAge = 0;
  }

  /**
   * A main shot in First Light: points through the one gate, and `lastJackpot` adds up what this
   * step paid. It promotes nobody, which has to be said: the readers ask for the latest jackpot, and
   * one before it may have promoted. The light stays on, and the value of Double Dawn's jackpot does
   * not move (12 D-10, D-11). `elementId`: the shot that pays it.
   */
  private payFirstLight(elementId: number): void {
    const points = this.finale.pay();
    this.table.award(points);
    this.lastJackpot = points + (this.jackpotAge === 0 ? this.lastJackpot : 0);
    this.promoted = false;
    this.jackpotShots[this.jackpotCount % JACKPOT_SHOT_PLACES] = elementId;
    this.jackpotCount++;
    this.jackpotAge = 0;
  }

  /** No jackpot to collect any more, in a last chance either. */
  private unlight(): void {
    this.jackpotLit = false;
    this.lastChance = 0;
  }

  /** An orbit was paid: a jackpot in First Light, and the light of one in Double Dawn. */
  private hearOrbit(elementId: number): void {
    if (this.finale.isRunning()) this.payFirstLight(elementId);
    else this.relight();
  }

  /** An orbit was paid in Double Dawn or outside of any multiball. */
  private relight(): void {
    if (this.phase !== "running" || this.jackpotLit) return;
    this.jackpotLit = true;
    this.relits++;
    this.relitAge = 0;
  }

  /** The second ball is in play. A jackpot is lit from now on, in First Light until its end. */
  private start(): void {
    this.phase = "running";
    this.jackpotLit = true;
    this.relitAge = -1;
    if (this.finale.isOn()) {
      this.finale.start();
      return;
    }
    this.starts++;
    this.startAge = 0;
  }

  /**
   * The time of First Light is out, and its two balls play on as a Double Dawn whose jackpot an
   * orbit has to light first (12 D-14, D-15). It is as old as one whose save is over: no ball comes
   * back any more, and nothing shows a start. With an age of -1 every ball would come back for good.
   */
  private endFirstLight(): void {
    this.unlight();
    this.jackpots = 0;
    this.relitAge = -1;
    this.startAge = MULTIBALL_SAVE_STEPS + MULTIBALL_SAVE_GRACE_STEPS;
    this.finale.end(this.missions.startAfresh());
  }

  /** Nothing is locked and no multiball runs any more. */
  private stop(): void {
    this.phase = "none";
    this.startAge = -1;
  }

  /**
   * The turn is over, or the table tilted. What lives for a game stays. A First Light that is on is
   * lost, and the missions start afresh as after an end (12 D-18). Only a tilt can do that, because
   * every ball that drains in it comes back. It is asked for any end of a turn all the same: one
   * that stayed on would save balls for good.
   */
  private endTurn(): void {
    if (this.finale.isOn()) {
      this.missions.startAfresh();
      this.finale.lose();
    }
    this.stop();
    this.unlight();
    this.lockAge = -1;
    this.endAge = -1;
    this.relitAge = -1;
  }

  getPhase(): MultiballPhase {
    return this.phase;
  }

  /**
   * Whether a ball is locked or a multiball of either kind runs. The clock of a mission stands
   * meanwhile (11 D-25).
   */
  isActive(): boolean {
    return this.phase !== "none";
  }

  /** For the session: whether every ball on the plunger starts by itself. Not while one is locked. */
  isRunning(): boolean {
    return this.phase === "running";
  }

  /**
   * For the session: whether a drained ball comes back. While one is locked it does, or the ball
   * in the cup would wait for a partner that never comes (11 D-08). In First Light it does from
   * the catch to the end (12 D-07), which no number says but the mode: so nothing can end between
   * two balls of one step. In Double Dawn it does for the time of the save and its grace, any
   * number of times (11 D-12, D-13).
   */
  isDrainSaved(): boolean {
    if (this.finale.isOn()) return true;
    if (this.phase !== "running") return this.phase === "locked";
    return this.startAge < MULTIBALL_SAVE_STEPS + MULTIBALL_SAVE_GRACE_STEPS;
  }

  /**
   * The save lamp: steady while a ball is locked and in Double Dawn, blinking in the last
   * `BALL_SAVE_BLINK_STEPS` of the save, then off. Nothing shows the grace (11 D-13). In First Light
   * the same by its clock, which can stand (12 D-08). Always off without a multiball: then the
   * session's own save has the lamp.
   */
  getSaveLampPhase(): SaveLampPhase {
    if (this.phase === "locked") return "steady";
    if (this.finale.isRunning()) {
      const left = this.finale.getStepsLeft();
      if (left === 0) return "off";
      return left > BALL_SAVE_BLINK_STEPS ? "steady" : "blink";
    }
    if (this.phase === "none" || this.startAge >= MULTIBALL_SAVE_STEPS) return "off";
    return this.startAge < MULTIBALL_SAVE_STEPS - BALL_SAVE_BLINK_STEPS ? "steady" : "blink";
  }

  /**
   * From the session: balls were lost for good, and `left` are still on the table or owed. With
   * one left Double Dawn is over, wherever that one is, and it costs nothing else (11 D-22). A lit
   * jackpot gets its last chance. First Light ends on time alone.
   */
  onBallsLeft(left: number): void {
    if (this.phase !== "running" || left !== 1 || this.finale.isOn()) return;
    this.stop();
    this.ends++;
    this.endAge = 0;
    if (this.jackpotLit) this.lastChance = LAST_CHANCE_STEPS;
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
    return this.useOfCatch(this.isJackpotLit());
  }

  private useOfCatch(jackpotLit: boolean): SaucerUse {
    return saucerUse(
      this.lockLit,
      jackpotLit,
      this.isActive(),
      this.missions.isReady(),
      this.finale.isLit(),
    );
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
   * clear of the chute, -1 when none runs. In First Light it is -1. The Double Dawn after First
   * Light has no start of its own and begins at 1,440, where the save is over.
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

  /**
   * Whether the next catch collects the jackpot, in Double Dawn or in the last chance. In First Light
   * always, from its start to its end.
   */
  isJackpotLit(): boolean {
    return this.jackpotLit && (this.isRunning() || this.isLastChance());
  }

  /** Whether Double Dawn is over and its lit jackpot can still be collected. */
  isLastChance(): boolean {
    return this.lastChance > 0;
  }

  /**
   * Fixed steps left of the last chance, 0 without one: `LAST_CHANCE_STEPS` at the end of the step
   * on which the other ball was lost. They stand still while the ball that is left is held.
   */
  getLastChanceLeft(): number {
    return this.lastChance;
  }

  /**
   * What the next jackpot pays, lit or not. From the catch for First Light to its end that is always
   * the same. Outside of Double Dawn and the last chance it is the first one of the next multiball.
   */
  getJackpotValue(): number {
    if (this.finale.isOn()) return FIRST_LIGHT_JACKPOT_POINTS;
    const paid = this.isRunning() || this.isLastChance() ? this.jackpots : 0;
    return JACKPOT_POINTS + JACKPOT_STEP_POINTS * paid;
  }

  /**
   * What the latest jackpot of this game paid, 0 before any. In First Light several can fall on one
   * step: then it is what those of the step paid together.
   */
  getLastJackpot(): number {
    return this.lastJackpot;
  }

  /**
   * Jackpots of this Double Dawn, or of the last one until a ball is kept in the saucer again or a new
   * game starts. Those of First Light do not count: `firstLight.getJackpots()`.
   */
  getJackpotNumber(): number {
    return this.jackpots;
  }

  /** Whether the latest jackpot of this game promoted. One of First Light never does. */
  didJackpotPromote(): boolean {
    return this.promoted;
  }

  /** Jackpots paid since construction, in Double Dawn and First Light: one for each shot. */
  getJackpotCount(): number {
    return this.jackpotCount;
  }

  /**
   * Element id of the shot that paid the latest jackpot, or the one `back` jackpots before it:
   * several can fall on one step. -1 where none was paid, and for a `back` below 0 or above 7,
   * because no older shot is kept.
   */
  getJackpotShot(back = 0): number {
    if (!(back >= 0 && back < JACKPOT_SHOT_PLACES)) return -1;
    return this.jackpotShots[(this.jackpotCount - 1 - back) % JACKPOT_SHOT_PLACES] ?? -1;
  }

  /**
   * Step ends since the latest jackpot of this game: 0 at the end of its own step. It goes on into
   * the tally and the next ball, and is -1 before any, after a tilt and after the game.
   */
  getJackpotAge(): number {
    return this.jackpotAge;
  }

  /** Times an orbit lit the jackpot again since construction. */
  getRelitCount(): number {
    return this.relits;
  }

  /**
   * Step ends since the latest of these: 0 at the end of its own step, -1 before any in this
   * Double Dawn, and after the turn, a tilt or the game.
   */
  getRelitAge(): number {
    return this.relitAge;
  }
}
