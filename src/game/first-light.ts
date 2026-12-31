/**
 * First Light: the finale at the top rank (plan 12-05, FINAL-01). When it is lit, its clock, its
 * jackpots and its ages.
 *
 * A pure module: no world, no wall clock, no random source. It hears no event and knows neither the
 * session nor a state of the game. The multiball calls it, and everybody else reads it through
 * `FirstLightView`.
 *
 * - The first one of a game is lit at `MAX_RANK`. Each later one is lit when all four missions are
 *   done once more (12 D-01, D-05). Rank and missions are asked on each call and never told, so the
 *   catch on the very step of the promotion counts already, and no lost ball and no tilt can put it
 *   out. After a game the rank stays until the next start, so a reader asks for `"playing"` first.
 * - From the catch to the end it is on and not lit: all four missions can count as done during the
 *   first one, which would light it again while it runs.
 * - The catch keeps the ball, and the time stands at `FIRST_LIGHT_STEPS`. It starts when the second
 *   ball is clear of the chute.
 * - The clock counts the steps on which a ball is in play, the start step included, and stands on
 *   all others. A hidden grace of `FIRST_LIGHT_GRACE_STEPS` follows, in which the display shows 0
 *   and everything else goes on (12 D-06, D-08). Then the time is out.
 * - Every jackpot pays `FIRST_LIGHT_JACKPOT_POINTS`. The caller awards the points (12 D-10).
 * - A tilt loses it: no end is counted, and it has to be earned again like after an end (12 D-18).
 *
 * What a catch does is decided by `saucerUse()` of the missions, which waits with a lit First Light
 * through a multiball and a last chance. Nothing here looks at them.
 *
 * Counters only go up, over a new game too. Ages count step ends: 0 at the end of the event's own
 * step, -1 for none. They are no clocks: they go on while the time stands.
 *
 * Each field names how long it lives: one First Light, game or page. Allocation-free after
 * construction.
 */

import { MISSIONS, STEPS_PER_SECOND, type Missions } from "./missions";
import { MAX_RANK, type Ranks } from "./ranks";
import { FIRST_LIGHT_GRACE_STEPS, FIRST_LIGHT_JACKPOT_POINTS, FIRST_LIGHT_STEPS } from "./tuning";

/** What everybody but the multiball may ask. */
export interface FirstLightView {
  /** Whether it can be started. Not while it is on. */
  isLit(): boolean;
  /** Whether it is on: from the catch that keeps the ball to the end. */
  isOn(): boolean;
  /** Whether it runs: from the step on which the second ball is clear of the chute to the end. */
  isRunning(): boolean;
  /** Whether it runs with its clock at 0. Balls are still saved, and main shots still pay. */
  isInGrace(): boolean;
  /** Whether it runs and this step counted. False while no ball is in play. */
  isClockRunning(): boolean;
  /** Fixed steps left on the clock: all of them from the catch on, 0 in the grace and without one. */
  getStepsLeft(): number;
  /** `getStepsLeft()` in whole seconds, rounded up. */
  getSecondsLeft(): number;
  /** Jackpots of this First Light, or of the last one of the game until the next catch. */
  getJackpots(): number;
  /** What those jackpots paid together. */
  getTotal(): number;
  /** Jackpots of every First Light since construction. */
  getJackpotCount(): number;
  /** Step ends since it started, -1 while none runs. */
  getStartAge(): number;
  /**
   * Step ends since the last one ended on time. It goes on over a lost ball, into the tally and the
   * next ball. -1 before any, after a tilt and the game, and from the next catch on.
   */
  getEndAge(): number;
  /** Catches that kept a ball for it since construction. */
  getCatchCount(): number;
  /** Starts since construction. */
  getStartCount(): number;
  /** Ends on time since construction. One that was lost is none. */
  getEndCount(): number;
  /** Whether the latest end of this game raised the values of the missions (12 D-17). */
  didRaise(): boolean;
}

export class FirstLight implements FirstLightView {
  private readonly ranks: Pick<Ranks, "getRank">;
  private readonly missions: Pick<Missions, "getDoneCount">;
  private readonly enabled: boolean;

  /** Lives for one First Light. */
  private on = false;
  /** Lives for one First Light, from its start. */
  private running = false;
  /** Lives for one First Light: whether the latest step counted. */
  private counted = false;
  /** Lives for one First Light: steps until the time is out, the grace included. 0 without one. */
  private countdown = 0;
  /** Lives for one First Light: step ends since its start, or -1. */
  private startAge = -1;

  /** Lives for a game: whether a ball was caught for one, so that the next has to be earned again. */
  private hadOne = false;
  /** Lives for a game, and from one catch to the next: the jackpots paid. */
  private jackpots = 0;
  /** Lives as long as `jackpots`: what they paid together. */
  private total = 0;
  /** Lives for a game, but not past the next catch: whether the latest end raised the values. */
  private raised = false;
  /**
   * Lives for a game, but not past a tilt or the next catch: step ends since the latest end, or -1.
   */
  private endAge = -1;

  /** Live as long as the page. */
  private jackpotCount = 0;
  private catches = 0;
  private starts = 0;
  private ends = 0;

  /** `enabled`: with false it is never lit, so nothing ever starts it. */
  constructor(
    ranks: Pick<Ranks, "getRank">,
    missions: Pick<Missions, "getDoneCount">,
    enabled: boolean,
  ) {
    this.ranks = ranks;
    this.missions = missions;
    this.enabled = enabled;
  }

  /** A new game: none is on, and the rank lights the first one (12 D-19). */
  onGameStart(): void {
    this.lose();
    this.hadOne = false;
    this.clearNumbers();
  }

  /** A catch with First Light lit has kept its ball. The time stands until `start()`. */
  onCatch(): void {
    this.on = true;
    this.hadOne = true;
    this.countdown = FIRST_LIGHT_STEPS + FIRST_LIGHT_GRACE_STEPS;
    this.clearNumbers();
    this.endAges();
    this.catches++;
  }

  /** The second ball is clear of the chute. This step is the first of the time. */
  start(): void {
    this.running = true;
    this.counted = true;
    this.startAge = 0;
    this.starts++;
  }

  /**
   * One fixed step, at its top. Returns true on the step on which the time is out, and on each one
   * after it until `end()` or `lose()`. A shot of that step pays no jackpot any more.
   */
  tick(ballInPlay: boolean): boolean {
    if (this.startAge >= 0) this.startAge++;
    if (this.endAge >= 0) this.endAge++;
    this.counted = this.running && ballInPlay;
    if (!this.counted) return false;
    this.countdown--;
    return this.countdown <= 0;
  }

  /** A main shot was made: count its jackpot. Returns the points, which the caller awards. */
  pay(): number {
    this.jackpots++;
    this.jackpotCount++;
    this.total += FIRST_LIGHT_JACKPOT_POINTS;
    return FIRST_LIGHT_JACKPOT_POINTS;
  }

  /** The time is out. `raised`: whether the missions pay more from now on (`startAfresh()`). */
  end(raised: boolean): void {
    this.stop();
    this.startAge = -1;
    this.endAge = 0;
    this.raised = raised;
    this.ends++;
  }

  /** The table tilted. Without one that is on only the ages end. */
  lose(): void {
    this.stop();
    this.endAges();
  }

  /** The table tilted or the game is over: nothing of it is shown any more. */
  endAges(): void {
    this.startAge = -1;
    this.endAge = -1;
  }

  private stop(): void {
    this.on = false;
    this.running = false;
    this.counted = false;
    this.countdown = 0;
  }

  private clearNumbers(): void {
    this.jackpots = 0;
    this.total = 0;
    this.raised = false;
  }

  isLit(): boolean {
    if (!this.enabled || this.on) return false;
    if (this.hadOne) return this.missions.getDoneCount() === MISSIONS.length;
    return this.ranks.getRank() === MAX_RANK;
  }

  isOn(): boolean {
    return this.on;
  }

  isRunning(): boolean {
    return this.running;
  }

  isInGrace(): boolean {
    return this.running && this.countdown <= FIRST_LIGHT_GRACE_STEPS;
  }

  isClockRunning(): boolean {
    return this.counted;
  }

  getStepsLeft(): number {
    return Math.max(0, this.countdown - FIRST_LIGHT_GRACE_STEPS);
  }

  getSecondsLeft(): number {
    return Math.ceil(this.getStepsLeft() / STEPS_PER_SECOND);
  }

  getJackpots(): number {
    return this.jackpots;
  }

  getTotal(): number {
    return this.total;
  }

  getJackpotCount(): number {
    return this.jackpotCount;
  }

  getStartAge(): number {
    return this.startAge;
  }

  getEndAge(): number {
    return this.endAge;
  }

  getCatchCount(): number {
    return this.catches;
  }

  getStartCount(): number {
    return this.starts;
  }

  getEndCount(): number {
    return this.ends;
  }

  didRaise(): boolean {
    return this.raised;
  }
}
