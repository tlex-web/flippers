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
 * points in every case.
 */
export function saucerUse(lockLit: boolean, missionReady: boolean): SaucerUse {
  if (lockLit) return "lock";
  return missionReady ? "mission" : "plain";
}

export class Missions implements SessionTargets {
  private readonly gate: Pick<RulesGate, "award">;
  private readonly ranks: Ranks;

  /** Lives for a ball: number of the running mission, or `NO_MISSION`. */
  private running = NO_MISSION;
  /** Lives for a ball: how many of the running mission's switches were hit. */
  private progress = 0;

  constructor(gate: Pick<RulesGate, "award">, ranks: Ranks) {
    this.gate = gate;
    this.ranks = ranks;
  }

  /** One fixed step, at its top. */
  tick(): void {}

  onGameStart(): void {
    this.ranks.reset();
  }

  onServe(): void {}

  onReServe(): void {}

  onBallLost(): void {}

  onTilt(): void {}

  onGameOver(): void {}

  /**
   * A scored switch, passed on by the session. First the running mission, then the catch: a
   * catch counts for no mission.
   */
  onSwitch(kind: SwitchKind): void {
    const mission = MISSIONS[this.running];
    if (mission !== undefined && kind === mission.counts) {
      this.progress++;
      if (this.progress >= mission.goal) this.complete();
    }
    if (kind !== "saucer") return;
    // Nothing lights the lock yet.
    if (saucerUse(false, this.running === NO_MISSION) === "mission") this.start();
  }

  private start(): void {
    this.running = 0;
    this.progress = 0;
  }

  private complete(): void {
    this.running = NO_MISSION;
    this.progress = 0;
    this.gate.award(MISSION_POINTS);
    this.ranks.promote();
  }

  /** Number of the running mission in `MISSIONS`, or `NO_MISSION`. */
  getMission(): number {
    return this.running;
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
}
