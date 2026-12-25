/**
 * Missions: what the player is asked to shoot (plan 10-02, MISS-01, MISS-02, MISS-05).
 *
 * A pure module: no world, no clock, no random source. `composeGame` attaches it to the
 * session behind the table's targets, so it hears the same scored switches as the score
 * (D-07), and calls `tick()` once per fixed step.
 *
 * - A catch in the saucer starts the next mission when none runs (D-02). What a catch does
 *   is decided in `saucerUse()` alone (D-01).
 * - The running mission counts one kind of switch up to its goal (`MISSIONS`). The hit that
 *   reaches the goal completes it in the same call: points through the gate, then the
 *   promotion. A drain of the same step is worked through later, in `session.service()`, so
 *   such a completion still counts (D-13).
 * - A lost ball and a tilt fail the running mission: its progress is gone and nothing else.
 *   A failed mission goes to the back of the queue, a completed one leaves it. When all four
 *   are done, the queue is full again in the first order, so there is always a goal (D-03,
 *   D-04). A ball save changes nothing.
 * - The first completion of a mission in a game promotes and pays more for each other one done
 *   before it. A repeat pays `MISSION_POINTS` and promotes nobody (D-21, D-24).
 *
 * Counters only go up, over a new game too, so that a reader can keep the last value and
 * compare. Ages count step ends: 0 at the end of the event's own step. `tick()` comes at the
 * top of a step, before its hits.
 *
 * Each field names how long it lives (D-14): ball, game or page. Allocation-free after
 * construction.
 */

import type { SessionTargets } from "./game-session";
import type { Ranks } from "./ranks";
import type { RulesGate, SwitchKind } from "./reactive-elements";
import {
  MISSION_CABLE_ORBITS,
  MISSION_COILS_HITS,
  MISSION_DYNAMO_SPINS,
  MISSION_POINTS,
  MISSION_SHUTTERS_TARGETS,
  MISSION_STEP_POINTS,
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

/** What a catch in the saucer is used for. */
export type SaucerUse = "lock" | "mission" | "plain";

/**
 * What a catch does, in this order (D-01): lock, then mission, then a plain catch. It pays its
 * points in every case. Phase 11 lights the lock, and Phase 12 adds an entry of its own.
 */
export function saucerUse(lockLit: boolean, missionReady: boolean): SaucerUse {
  if (lockLit) return "lock";
  return missionReady ? "mission" : "plain";
}

export class Missions implements SessionTargets {
  private readonly gate: Pick<RulesGate, "award">;
  private readonly ranks: Ranks;

  /** Lives for a ball: whether a mission runs. It is the one at the head of the queue. */
  private running = false;
  /** Lives for a ball: how many of the running mission's switches were hit. */
  private progress = 0;

  /**
   * Lives for a game: the numbers of the missions still to do, the next one first. The first
   * `queued` places count, and there is always at least one.
   */
  private readonly queue: number[] = MISSIONS.map((_, mission) => mission);
  /** Lives for a game: how many places of `queue` count. */
  private queued = MISSIONS.length;
  /** Lives for a game: per mission, whether it was completed. */
  private readonly done: boolean[] = MISSIONS.map(() => false);
  /** Lives for a game: how many different missions were completed. */
  private doneCount = 0;

  /** Lives for a game: the mission completed last, or `NO_MISSION`. */
  private lastCompleted = NO_MISSION;
  /** Lives for a game: what the latest completion paid. */
  private lastAward = 0;
  /** Lives for a game: whether the latest completion promoted. */
  private promoted = false;
  /** Lives for a game: step ends since the latest start, -1 before any. */
  private startAge = -1;
  /** Lives for a game: step ends since the latest completion, -1 before any. */
  private completionAge = -1;

  /** Live as long as the page. */
  private starts = 0;
  private completions = 0;
  private fails = 0;

  constructor(gate: Pick<RulesGate, "award">, ranks: Ranks) {
    this.gate = gate;
    this.ranks = ranks;
  }

  /** One fixed step, at its top: the ages go on. */
  tick(): void {
    if (this.startAge >= 0) this.startAge++;
    if (this.completionAge >= 0) this.completionAge++;
  }

  /** A new game: everything that lives for a game or a ball starts afresh. */
  onGameStart(): void {
    this.running = false;
    this.progress = 0;
    this.fillQueue();
    this.done.fill(false);
    this.doneCount = 0;
    this.lastCompleted = NO_MISSION;
    this.lastAward = 0;
    this.promoted = false;
    this.startAge = -1;
    this.completionAge = -1;
    this.ranks.reset();
  }

  onServe(): void {}

  /** The ball save brought the ball back: mission and progress stay (D-13). */
  onReServe(): void {}

  onBallLost(): void {
    this.fail();
  }

  onTilt(): void {
    this.fail();
  }

  /** Rank and last completion stay for the HUD. The lost ball has ended the mission already. */
  onGameOver(): void {}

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
    // Nothing lights the lock before Phase 11.
    if (saucerUse(false, !this.running) === "mission") this.start();
  }

  /** Start the mission at the head of the queue. */
  private start(): void {
    this.running = true;
    this.progress = 0;
    this.starts++;
    this.startAge = 0;
  }

  /** The running mission is done: out of the queue, then points, then the promotion. */
  private complete(): void {
    const mission = this.takeHead();
    if (this.queued === 0) this.fillQueue();
    this.running = false;
    this.progress = 0;

    const first = this.done[mission] === false;
    this.lastAward = MISSION_POINTS + (first ? MISSION_STEP_POINTS * this.doneCount : 0);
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
    this.running = false;
    this.progress = 0;
    this.fails++;
  }

  /** Take the first mission out of the queue; the others move up in place. */
  private takeHead(): number {
    const head = this.queue[0] ?? NO_MISSION;
    this.queued--;
    for (let i = 0; i < this.queued; i++) this.queue[i] = this.queue[i + 1] ?? NO_MISSION;
    return head;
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

  /** The rank of this game or the last one: 1 to 5, 0 before the first game. */
  getRank(): number {
    return this.ranks.getRank();
  }

  /** The best rank ever reached, 0 for none. */
  getBestRank(): number {
    return this.ranks.getBest();
  }

  /** Missions started since construction. */
  getStartCount(): number {
    return this.starts;
  }

  /** Missions completed since construction, repeats included. */
  getCompletionCount(): number {
    return this.completions;
  }

  /** Missions failed since construction. */
  getFailCount(): number {
    return this.fails;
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

  /** Step ends since the latest start in this game: 0 at the end of its own step, -1 before any. */
  getStartAge(): number {
    return this.startAge;
  }

  /** Step ends since the latest completion in this game, counted like `getStartAge()`. */
  getCompletionAge(): number {
    return this.completionAge;
  }
}
