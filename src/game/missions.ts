/**
 * Missions: what the player is asked to shoot (plans 10-02 and 10-03, MISS-01, MISS-02,
 * MISS-04, MISS-05).
 *
 * A pure module: no world, no wall clock, no random source. `composeGame` attaches it to the
 * session behind the table's targets, so it hears the same scored switches as the score
 * (D-07), and calls `tick()` once per fixed step.
 *
 * - A catch in the saucer starts the next mission when none runs (D-02). What a catch does
 *   is decided in `saucerUse()` alone (D-01). The ball is then held for
 *   `MISSION_START_HOLD_STEPS`, and as before for any other catch (D-05, `getHoldSteps()`).
 * - The running mission counts one kind of switch up to its goal (`MISSIONS`). The hit that
 *   reaches the goal completes it in the same call: points through the gate, then the
 *   promotion.
 * - A mission has `MISSION_CLOCK_STEPS`. The clock counts only the steps on which the session
 *   says that it runs, so it stands while the ball is held, on the plunger, or in the chute at
 *   a launch or after a ball save (D-10). A hidden grace of `MISSION_GRACE_STEPS` follows, in
 *   which hits still count and the display shows 0. Then the time is out (D-12).
 * - From a lock to the end of multiball the clock stands too, while hits still count. A mission
 *   that has less than `MISSION_RESUME_STEPS` left gets them on the step of the lock (11 D-25,
 *   D-26).
 * - A catch in the grace fails the old mission, which is no time-out, and starts the next one.
 *   A catch before that is a plain one (D-06).
 * - A time-out, a lost ball and a tilt fail the running mission: its progress is gone and
 *   nothing else. All of them go through `fail()`, which does nothing without a running
 *   mission, so that each mission ends once. A ball given up by the ball search needs no rule:
 *   the search runs only after a tilt, which has ended the mission already.
 *   A failed mission goes to the back of the queue, a completed one leaves it. When all four
 *   are done, the queue is full again in the first order, so there is always a goal (D-03,
 *   D-04). A ball save changes nothing.
 * - The first completion of a mission in a game promotes and pays more for each other one done
 *   before it. A repeat pays `MISSION_POINTS` and promotes nobody (D-21, D-24).
 * - First Light (Phase 12) uses three calls, and the multiball makes them. `endForFirstLight()`
 *   ends a mission that still runs at the catch, without points and without a time-out (12 D-04).
 *   `startAfresh()` begins a second round: none is done, the first order, and
 *   `MISSION_RAISED_POINTS` and `MISSION_RAISED_STEP_POINTS` instead of the two values above, for
 *   the rest of the game and only once (12 D-16, D-17). `getDoneCount()` says when all four are
 *   done, which lights the next First Light (12 D-05). None of the three touches the ranks.
 *
 * Order of a step: nudge and tilt, `session.tick()`, `tick()` here, the contacts, the targets,
 * the drain. So a time-out comes before the hits of its step, and a hit on the last counted
 * step still counts. A completion comes before the drain of its step and counts (D-13). After a
 * tilt nothing completes, also on the step of the tilt.
 *
 * Counters only go up, over a new game too, so that a reader can keep the last value and
 * compare. Ages count step ends: 0 at the end of the event's own step, and they go on while the
 * clock stands. Those of a start and a time-out end with the turn. That of a completion goes on
 * into the tally and the next ball. A tilt and game over end all three.
 *
 * Each field names how long it lives (D-14): turn, game or page. A turn is over with its last
 * ball: one lost of two ends nothing here (11 D-22). Allocation-free after construction.
 */

import { FIXED_DT } from "../physics/constants";
import type { SessionTargets } from "./game-session";
import type { Ranks } from "./ranks";
import type { RulesGate, SwitchKind } from "./reactive-elements";
import {
  MISSION_CABLE_ORBITS,
  MISSION_CLOCK_STEPS,
  MISSION_COILS_HITS,
  MISSION_DYNAMO_SPINS,
  MISSION_GRACE_STEPS,
  MISSION_POINTS,
  MISSION_RAISED_POINTS,
  MISSION_RAISED_STEP_POINTS,
  MISSION_RESUME_STEPS,
  MISSION_SHUTTERS_TARGETS,
  MISSION_START_HOLD_STEPS,
  MISSION_STEP_POINTS,
  SAUCER_HOLD_STEPS,
} from "./tuning";

/** The four missions. */
export type MissionKind = "coils" | "dynamo" | "shutters" | "cable";

/** One mission: which scored switch it counts, and how many of them complete it (D-08). */
export interface Mission {
  readonly kind: MissionKind;
  readonly counts: SwitchKind;
  readonly goal: number;
}

/**
 * The missions in the order in which a new game offers them (D-03). The place in this list is
 * the number of the mission. Their names for people stand in `src/ui/hud.ts`.
 */
export const MISSIONS: readonly Mission[] = [
  { kind: "coils", counts: "bumper", goal: MISSION_COILS_HITS },
  { kind: "dynamo", counts: "spinner", goal: MISSION_DYNAMO_SPINS },
  { kind: "shutters", counts: "target", goal: MISSION_SHUTTERS_TARGETS },
  { kind: "cable", counts: "orbit", goal: MISSION_CABLE_ORBITS },
];

/** The number that stands for no mission. */
export const NO_MISSION = -1;

/** Fixed steps in a second, a whole number. */
export const STEPS_PER_SECOND = Math.round(1 / FIXED_DT);

/** What a catch in the saucer is used for. */
export type SaucerUse = "firstLight" | "lock" | "jackpot" | "mission" | "plain";

/**
 * What a catch does, in this order (D-01, 11 D-07, 12 D-02): First Light, then lock, then jackpot,
 * then mission, then a plain catch. It pays its points in every case.
 *
 * - First Light waits while a ball is locked, a multiball runs or a jackpot is lit, which it still
 *   is in its last chance. Until then the order of the others holds.
 * - A lit lock locks only without a multiball. It stays lit through First Light and the two balls
 *   after it, and a ball locked then would bring a third one.
 * - In multiball, which begins with the catch that keeps the ball, no mission starts.
 *
 * `jackpotLit` is the raw flag of the catch (`Multiball.catchBall()`): on the last step of the last
 * chance no time is left, and the catch still collects.
 */
export function saucerUse(
  lockLit: boolean,
  jackpotLit: boolean,
  inMultiball: boolean,
  missionReady: boolean,
  firstLightLit: boolean,
): SaucerUse {
  if (firstLightLit && !inMultiball && !jackpotLit) return "firstLight";
  if (lockLit && !inMultiball) return "lock";
  if (jackpotLit) return "jackpot";
  return missionReady && !inMultiball ? "mission" : "plain";
}

export class Missions implements SessionTargets {
  private readonly gate: Pick<RulesGate, "award">;
  private readonly ranks: Ranks;
  private readonly getCatchUse: () => SaucerUse;

  /** Lives for a turn: whether a mission runs. It is the one at the head of the queue. */
  private running = false;
  /** Lives for a turn: how many of the running mission's switches were hit. */
  private progress = 0;
  /** Lives for a turn: counted steps until the time is out, the grace included. 0 without one. */
  private countdown = 0;

  /**
   * Lives for a game: the numbers of the missions still to do, the next one first. The first
   * `queued` places count, and there is always at least one.
   */
  private readonly queue: number[] = MISSIONS.map((_, mission) => mission);
  /** Lives for a game: how many places of `queue` count. */
  private queued = MISSIONS.length;
  /** Lives for a game, or until First Light is over: per mission, whether it was completed. */
  private readonly done: boolean[] = MISSIONS.map(() => false);
  /** Lives as long as `done`: how many different missions were completed. */
  private doneCount = 0;
  /** Lives for a game: whether missions pay the raised values. */
  private raised = false;

  /** Lives for a game: the mission completed last, or `NO_MISSION`. */
  private lastCompleted = NO_MISSION;
  /** Lives for a game: what the latest completion paid. */
  private lastAward = 0;
  /** Lives for a game: whether the latest completion promoted. */
  private promoted = false;
  /** Lives for a turn: step ends since the latest start, or -1. */
  private startAge = -1;
  /** Lives for a turn: step ends since the latest time-out, or -1. */
  private timeOutAge = -1;
  /** Lives for a game, but not past a tilt: step ends since the latest completion, or -1. */
  private completionAge = -1;

  /** Live as long as the page. */
  private starts = 0;
  private completions = 0;
  private fails = 0;
  private timeOuts = 0;

  /**
   * `getCatchUse`: what the catch of this step does, asked in the step of each catch
   * (`Multiball.getCatchUse()`). Default: `saucerUse()` with no lock, no jackpot and
   * no First Light.
   */
  constructor(gate: Pick<RulesGate, "award">, ranks: Ranks, getCatchUse?: () => SaucerUse) {
    this.gate = gate;
    this.ranks = ranks;
    this.getCatchUse = getCatchUse ?? (() => saucerUse(false, false, false, this.isReady(), false));
  }

  /**
   * One fixed step, at its top: the ages go on, and with `clockRuns` the time of the running
   * mission too (`GameSession.isMissionClockRunning()`, and no multiball).
   */
  tick(clockRuns: boolean): void {
    if (this.startAge >= 0) this.startAge++;
    if (this.timeOutAge >= 0) this.timeOutAge++;
    if (this.completionAge >= 0) this.completionAge++;
    if (!clockRuns || !this.running) return;
    this.countdown--;
    if (this.countdown > 0) return;
    this.fail();
    this.timeOuts++;
    this.timeOutAge = 0;
  }

  /**
   * The ball was locked in this step: the running mission has at least `MISSION_RESUME_STEPS` left
   * from now on, also when it was in its grace, and its whole grace after them (11 D-26). `tick()`
   * is told that the clock stands until multiball is over (11 D-25), so this is the time it goes
   * on with. Without a mission nothing happens.
   */
  freezeForLock(): void {
    if (!this.running) return;
    this.countdown = Math.max(this.countdown, MISSION_RESUME_STEPS + MISSION_GRACE_STEPS);
  }

  /**
   * The catch of this step starts First Light: a mission that still runs has failed, without points
   * and without a time-out, on whose count the sound and the text hang (12 D-04).
   */
  endForFirstLight(): void {
    this.fail();
  }

  /**
   * First Light is over or lost: no mission is done any more, the queue is in its first order, and
   * from now on missions pay the raised values until the game ends (12 D-16, D-17). Rank, last
   * completion and ages stay. Returns whether this call raised the values: a second one in a game
   * does not. No mission runs in First Light. One that did would fail here, because it would lose
   * its place at the head of the queue.
   */
  startAfresh(): boolean {
    this.fail();
    this.clearDone();
    const raises = !this.raised;
    this.raised = true;
    return raises;
  }

  /** A new game: everything that lives for a game or a ball starts afresh. */
  onGameStart(): void {
    this.stop();
    this.clearDone();
    this.raised = false;
    this.lastCompleted = NO_MISSION;
    this.lastAward = 0;
    this.promoted = false;
    this.endAges();
    this.ranks.reset();
  }

  onServe(): void {}

  /** The ball save brought the ball back: mission, progress and time stay (D-13). */
  onReServe(): void {}

  onBallLost(): void {
    this.fail();
    this.startAge = -1;
    this.timeOutAge = -1;
  }

  onTilt(): void {
    this.fail();
    this.endAges();
  }

  /** Rank and last completion stay for the HUD. The lost ball has ended the mission already. */
  onGameOver(): void {
    this.endAges();
  }

  /**
   * A scored switch, passed on by the session. First the running mission, then the catch: a
   * catch counts for no mission.
   */
  onSwitch(kind: SwitchKind): void {
    const mission = MISSIONS[this.getMission()];
    if (mission !== undefined && kind === mission.counts) {
      this.progress++;
      if (this.progress >= mission.goal) this.complete();
    }
    if (kind !== "saucer") return;
    if (this.getCatchUse() !== "mission") return;
    this.fail();
    this.start();
  }

  /** Start the mission at the head of the queue. */
  private start(): void {
    this.running = true;
    this.progress = 0;
    this.countdown = MISSION_CLOCK_STEPS + MISSION_GRACE_STEPS;
    this.starts++;
    this.startAge = 0;
  }

  /** The running mission is done: out of the queue, then points, then the promotion. */
  private complete(): void {
    const mission = this.takeHead();
    if (this.queued === 0) this.fillQueue();
    this.stop();

    const first = this.done[mission] === false;
    const points = this.raised ? MISSION_RAISED_POINTS : MISSION_POINTS;
    const step = this.raised ? MISSION_RAISED_STEP_POINTS : MISSION_STEP_POINTS;
    this.lastAward = points + (first ? step * this.doneCount : 0);
    this.gate.award(this.lastAward);
    if (first) {
      this.done[mission] = true;
      this.doneCount++;
    }
    this.promoted = first && this.ranks.promote();
    this.lastCompleted = mission;
    this.completions++;
    this.completionAge = 0;
  }

  /** The running mission has failed: to the back of the queue. Without one nothing happens. */
  private fail(): void {
    if (!this.running) return;
    const mission = this.takeHead();
    this.queue[this.queued] = mission;
    this.queued++;
    this.stop();
    this.fails++;
  }

  /** No mission runs any more, whatever ended it. */
  private stop(): void {
    this.running = false;
    this.progress = 0;
    this.countdown = 0;
  }

  private endAges(): void {
    this.startAge = -1;
    this.timeOutAge = -1;
    this.completionAge = -1;
  }

  /** Take the first mission out of the queue; the others move up in place. */
  private takeHead(): number {
    const head = this.queue[0] ?? NO_MISSION;
    this.queued--;
    for (let i = 0; i < this.queued; i++) this.queue[i] = this.queue[i + 1] ?? NO_MISSION;
    return head;
  }

  /** No mission is done, and all are offered in the first order. */
  private clearDone(): void {
    this.fillQueue();
    this.done.fill(false);
    this.doneCount = 0;
  }

  /** All missions in the order of `MISSIONS`. */
  private fillQueue(): void {
    for (let i = 0; i < this.queue.length; i++) this.queue[i] = i;
    this.queued = this.queue.length;
  }

  /** Number of the running mission in `MISSIONS`, or `NO_MISSION`. */
  getMission(): number {
    return this.running ? (this.queue[0] ?? NO_MISSION) : NO_MISSION;
  }

  /** How many of the running mission's switches were hit, 0 without a mission. */
  getProgress(): number {
    return this.progress;
  }

  /**
   * Fixed steps left on the clock of the running mission, 0 in the grace and without a
   * mission. `MISSION_CLOCK_STEPS` up to the step in which the ball leaves the saucer.
   */
  getStepsLeft(): number {
    return Math.max(0, this.countdown - MISSION_GRACE_STEPS);
  }

  /** `getStepsLeft()` in whole seconds, rounded up. The one place that rounds them (D-17). */
  getSecondsLeft(): number {
    return Math.ceil(this.getStepsLeft() / STEPS_PER_SECOND);
  }

  /** Whether the clock of the running mission is at 0 and its hits still count (D-12). */
  isInGrace(): boolean {
    return this.running && this.countdown <= MISSION_GRACE_STEPS;
  }

  /** Whether a catch could start a mission: none runs, or the one that does is in its grace. */
  isReady(): boolean {
    return !this.running || this.isInGrace();
  }

  /** The rank of this game or the last one: 1 to 5, 0 before the first game. */
  getRank(): number {
    return this.ranks.getRank();
  }

  /** The rank multiplies the bonus of a lost ball (10 D-26). */
  getBonusMultiplier(): number {
    return Math.max(1, this.getRank());
  }

  /** The best rank ever reached, 0 for none. */
  getBestRank(): number {
    return this.ranks.getBest();
  }

  /**
   * How long the saucer holds the ball it caught in this step: longer when that catch started a
   * mission, so that its name can be read (D-05).
   */
  getHoldSteps(): number {
    return this.startAge === 0 ? MISSION_START_HOLD_STEPS : SAUCER_HOLD_STEPS;
  }

  /** Missions started since construction. */
  getStartCount(): number {
    return this.starts;
  }

  /** Missions completed since construction, repeats included. */
  getCompletionCount(): number {
    return this.completions;
  }

  /**
   * How many different missions are done: 0 to 4, counted from the start of the game or from the
   * latest First Light. The next First Light is lit by it (12 D-05).
   */
  getDoneCount(): number {
    return this.doneCount;
  }

  /** Missions failed since construction, those whose time ran out included. */
  getFailCount(): number {
    return this.fails;
  }

  /** Missions whose grace ran out since construction. A catch in the grace is none. */
  getTimeOutCount(): number {
    return this.timeOuts;
  }

  /** Promotions since construction, that of a jackpot included. */
  getPromotionCount(): number {
    return this.ranks.getPromotionCount();
  }

  /** Number of the mission completed last in this game, or `NO_MISSION`. */
  getLastCompleted(): number {
    return this.lastCompleted;
  }

  /** What the latest completion of this game paid, 0 before any. */
  getLastAward(): number {
    return this.lastAward;
  }

  /** Whether the latest completion of this game promoted. */
  wasPromoted(): boolean {
    return this.promoted;
  }

  /**
   * Step ends since the latest start on this ball: 0 at the end of its own step, -1 before any,
   * after the ball and after a tilt.
   */
  getStartAge(): number {
    return this.startAge;
  }

  /** Step ends since the latest time-out on this ball, counted like `getStartAge()`. */
  getTimeOutAge(): number {
    return this.timeOutAge;
  }

  /**
   * Step ends since the latest completion in this game, counted like `getStartAge()`. It goes on
   * into the next ball, and is -1 after a tilt and after the game.
   */
  getCompletionAge(): number {
    return this.completionAge;
  }
}
