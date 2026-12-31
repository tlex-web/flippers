import { beforeEach, describe, it, expect, vi } from "vitest";

import { NO_BALL } from "../game/ball-ledger";
import type { SaveLampPhase } from "../game/ball-save";
import type { GameState, SaveKind } from "../game/game-session";
import { MISSIONS, NO_MISSION, saucerUse, type SaucerUse } from "../game/missions";
import type { MultiballPhase } from "../game/multiball";
import type { SkillPhase } from "../game/skill-shot";
import { TableTargets } from "../game/table-targets";
import {
  NUDGE_COOLDOWN_STEPS,
  SAUCER_HOLD_STEPS,
  SAUCER_WARN_STEPS,
  SKILL_SHOT_LANES,
} from "../game/tuning";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
  type ComposeOptions,
} from "../harness/compose-game";
import { playMissionGame } from "../harness/mission-players";
import { playMultiballGame } from "../harness/multiball-game";
import { mulberry32 } from "../harness/prng";
import { promoteToTop } from "../harness/top-rank";
import { BALL_RADIUS_M, FIXED_DT, ballMass } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, BallState, CollisionEvent, Vec2 } from "../physics/types";
import { pathMidpoint, resolve } from "../table/resolve";
import {
  PLUNGER_ZONE,
  RESERVED_SPACE,
  SAUCER_RADIUS_M,
  TABLE_SPEC,
  V11_TABLE_SPEC,
} from "../table/spec";
import { flashLevel } from "./flash";
import {
  buildLampShapes,
  LAMP_SAVE,
  POST_HOLD_STEPS,
  POST_RISE_STEPS,
  POST_SINK_STEPS,
  postPose,
  type PostPose,
  LAMP_AWARD_HOLD_STEPS,
  LAMP_BLINK_PERIOD_STEPS,
  LAMP_CHASE_DWELL_STEPS,
  LAMP_COUNT,
  LAMP_FADE_IN_STEPS,
  LAMP_FADE_OUT_STEPS,
  LAMP_FIRST_BANK,
  LAMP_FIRST_ORBIT_740,
  LAMP_FIRST_ORBIT_741,
  LAMP_FIRST_SAUCER,
  FIRST_LIGHT_ORDER,
  FIRST_LIGHT_OUT,
  LAMP_GOAL_BANK,
  LAMP_GOAL_BUMPERS,
  LAMP_GOAL_ORBIT_740,
  LAMP_GOAL_ORBIT_741,
  LAMP_GOAL_SAUCER,
  LAMP_GOAL_SPINNER,
  LAMP_INLANE_500,
  LAMP_INLANE_501,
  LAMP_JACKPOT,
  LAMP_LOCK_LEFT,
  LAMP_LOCK_RIGHT,
  LAMP_LOCK_SHADOW_LEVEL,
  LAMP_ORBIT_740,
  LAMP_ORBIT_741,
  LAMP_ROLLOVER_400,
  LAMP_ROLLOVER_401,
  LAMP_ROLLOVER_402,
  LAMP_SAUCER,
  LAMP_SKILL_400,
  LAMP_SKILL_401,
  LAMP_SKILL_402,
  LAMP_SPINNER,
  LAMP_SWEEP_ON_STEPS,
  LAMP_SWEEP_ORDER,
  LAMP_SWEEP_STEP_STEPS,
  LAMP_SWEEP_STEPS,
  LAMP_WAIT_LEVEL,
  LampTracker,
  orbitGlowCenter,
  SUNRISE_ORDER,
  SKILL_LAMPS,
  type LampFirstLight,
  type LampLights,
  type LampMissions,
  type LampMultiball,
  type LampRules,
  type LampTargets,
} from "./lamps";
import {
  DAWN_LIT,
  FIRST_LIT,
  GOAL_LIT,
  INLANE_LIT,
  INLANE_UNLIT,
  ORBIT_LIT,
  ORBIT_UNLIT,
  ROLLOVER_LIT,
  ROLLOVER_UNLIT,
  RUBBER_LINE_M,
  SAUCER_LIT,
  SAUCER_UNLIT,
  SAVE_LIT,
  SAVE_UNLIT,
  SKILL_LIT,
  SKILL_UNLIT,
} from "./palette";
import { SENSOR_HALO_M } from "./sprites";

/**
 * Insert lamps (plan 06-03, PLSH-04, D-21, D-22): the LampTracker extends the
 * rules' boolean light state into per-lamp levels on the fixed-step clock, and
 * buildLampShapes is the one shape table the renderer and the bake read.
 */

/** Mutable fake rules: every getter reads a field the test sets. */
class FakeRules implements LampRules {
  state: GameState = "playing";
  phase: SkillPhase = "off";
  litLane = -1;
  shots = 0;
  lastLane = -1;
  getState(): GameState {
    return this.state;
  }
  getSkillPhase(): SkillPhase {
    return this.phase;
  }
  getSkillLitLane(): number {
    return this.litLane;
  }
  getSkillShotCount(): number {
    return this.shots;
  }
  getLastSkillLane(): number {
    return this.lastLane;
  }
  readonly inlanes = new Set<number>();
  isInlaneScored(elementId: number): boolean {
    return this.inlanes.has(elementId);
  }
  saveLamp: SaveLampPhase = "off";
  saves = 0;
  lastSaveKind: SaveKind | "none" = "none";
  getSaveLampPhase(): SaveLampPhase {
    return this.saveLamp;
  }
  getSaveCount(): number {
    return this.saves;
  }
  getLastSaveKind(): SaveKind | "none" {
    return this.lastSaveKind;
  }
  onPlunger = false;
  isBallOnPlunger(): boolean {
    return this.onPlunger;
  }
}

/** Mutable fake rules of the targets. */
class FakeTargets implements LampTargets {
  spinner: SaveLampPhase = "off";
  orbitLit = false;
  orbits = 0;
  lastOrbit = -1;
  getSpinnerLampPhase(): SaveLampPhase {
    return this.spinner;
  }
  isOrbitLit(): boolean {
    return this.orbitLit;
  }
  getOrbitCount(): number {
    return this.orbits;
  }
  getLastOrbitId(): number {
    return this.lastOrbit;
  }
  /** Steps until the eject, 0 with an empty saucer. */
  holdLeft = 0;
  isHolding(): boolean {
    return this.holdLeft > 0;
  }
  getHoldLeft(): number {
    return this.holdLeft;
  }
  /** What the rule does for a paid shot: it counts it and takes the bat touch back. */
  pay(id: number): void {
    this.orbits++;
    this.lastOrbit = id;
    this.orbitLit = false;
  }
}

/** Mutable fake lights: the lit set is edited by the test. */
class FakeLights implements LampLights {
  readonly lit = new Set<number>();
  isLit(elementId: number): boolean {
    return this.lit.has(elementId);
  }
}

/** Mutable fake missions of a running game. */
class FakeMissions implements LampMissions {
  rank = 1;
  mission = NO_MISSION;
  starts = 0;
  getRank(): number {
    return this.rank;
  }
  getMission(): number {
    return this.mission;
  }
  getStartCount(): number {
    return this.starts;
  }
  start(mission: number): void {
    this.mission = mission;
    this.starts++;
  }
  completions = 0;
  last = NO_MISSION;
  getCompletionCount(): number {
    return this.completions;
  }
  getLastCompleted(): number {
    return this.last;
  }
  complete(mission: number): void {
    this.mission = NO_MISSION;
    this.last = mission;
    this.completions++;
    this.age = 0;
  }
  /** Only whether it is below 0 counts for the lamps, so it stands. */
  age = -1;
  getCompletionAge(): number {
    return this.age;
  }
  /** What a tilt does: it ends the mission and takes the age of the completion back. */
  tilt(): void {
    this.mission = NO_MISSION;
    this.age = -1;
  }
}

/** Mutable fake First Light. The multiball below moves it on. */
class FakeFirstLight implements LampFirstLight {
  /** Whether it can be started, as long as it is not on. */
  ready = false;
  on = false;
  startAge = -1;
  endAge = -1;
  isLit(): boolean {
    return this.ready && !this.on;
  }
  isOn(): boolean {
    return this.on;
  }
  isRunning(): boolean {
    return this.startAge >= 0;
  }
  getStartAge(): number {
    return this.startAge;
  }
  getEndAge(): number {
    return this.endAge;
  }
}

/** Mutable fake rules of the lock and of Double Dawn. What a catch does is decided by the real rule. */
class FakeMultiball implements LampMultiball {
  phase: MultiballPhase = "none";
  lockLit = false;
  progress = 0;
  jackpotLit = false;
  missionReady = true;
  jackpotAge = -1;
  startAge = -1;
  saveLamp: SaveLampPhase = "off";
  readonly firstLight = new FakeFirstLight();
  getPhase(): MultiballPhase {
    return this.phase;
  }
  isActive(): boolean {
    return this.phase !== "none";
  }
  getSaucerUse(): SaucerUse {
    return saucerUse(
      this.lockLit,
      this.jackpotLit,
      this.isActive(),
      this.missionReady,
      this.firstLight.isLit(),
    );
  }
  isLockLit(): boolean {
    return this.lockLit;
  }
  getLockProgress(): number {
    return this.progress;
  }
  getJackpotAge(): number {
    return this.jackpotAge;
  }
  getSaveLampPhase(): SaveLampPhase {
    return this.saveLamp;
  }
  getStartAge(): number {
    return this.startAge;
  }
  /** One step of its clocks. */
  tick(): void {
    if (this.jackpotAge >= 0) this.jackpotAge++;
    if (this.startAge >= 0) this.startAge++;
    const { firstLight } = this;
    if (firstLight.startAge >= 0) firstLight.startAge++;
    if (firstLight.endAge >= 0) firstLight.endAge++;
  }
  /** What the end of a turn and a tilt leave. A First Light that is on is lost. */
  endTurn(): void {
    this.phase = "none";
    this.jackpotLit = false;
    this.startAge = -1;
    Object.assign(this.firstLight, { on: false, startAge: -1 });
  }
  /** What First Light does to it: the catch, the start and the end on time (12 D-03, D-15). */
  catchFirstLight(): void {
    this.phase = "locked";
    this.jackpotLit = false;
    Object.assign(this.firstLight, { ready: false, on: true, endAge: -1 });
  }
  startFirstLight(): void {
    this.phase = "running";
    this.jackpotLit = true;
    this.firstLight.startAge = 0;
  }
  endFirstLight(): void {
    this.jackpotLit = false;
    this.startAge = 1440;
    Object.assign(this.firstLight, { on: false, startAge: -1, endAge: 0 });
  }
}

interface Rig {
  readonly rules: FakeRules;
  readonly lights: FakeLights;
  readonly targets: FakeTargets;
  readonly lamps: LampTracker;
}

function makeRig(): Rig {
  const rules = new FakeRules();
  const lights = new FakeLights();
  const targets = new FakeTargets();
  return { rules, lights, targets, lamps: new LampTracker(lights, rules, targets) };
}

function run(lamps: LampTracker, n: number): void {
  for (let i = 0; i < n; i++) lamps.update();
}

/** Every lamp level at alpha 1 (the current step). */
function levels(lamps: LampTracker): number[] {
  const out: number[] = [];
  for (let i = 0; i < LAMP_COUNT; i++) out.push(lamps.level(i, 1));
  return out;
}

/**
 * How often each lamp comes on, as 11-REVIEW counts it: the steps on which its level begins to
 * rise. Call `look(step)` after every update.
 */
function watchRises(lamps: LampTracker) {
  const rises = Array.from({ length: LAMP_COUNT }, (): number[] => []);
  const before = levels(lamps);
  const rising = before.map(() => false);
  const look = (step: number): void => {
    for (let lamp = 0; lamp < LAMP_COUNT; lamp++) {
      const now = lamps.level(lamp, 1);
      const up = now > (before[lamp] ?? 0);
      if (up && !rising[lamp]) rises[lamp]?.push(step);
      before[lamp] = now;
      rising[lamp] = up;
    }
  };
  return { rises, look };
}

/** Every time a lamp came on four times within 120 steps: the lamp and the four steps. */
function fourthRises(rises: readonly (readonly number[])[]): [lamp: number, steps: number[]][] {
  return rises.flatMap((all, lamp) =>
    all.flatMap((step, i): [number, number[]][] =>
      i >= 3 && step - (all[i - 3] ?? 0) < 120 ? [[lamp, all.slice(i - 3, i + 1)]] : [],
    ),
  );
}

/** The control of every test of the limit: the same lamps with the limit taken out. */
function withoutLimit(lamps: LampTracker): LampTracker {
  return Object.assign(lamps, { limited: (_lamp: number, target: number) => target });
}

describe("LampTracker fade (D-21)", () => {
  it("a lamp whose target turns 1 reaches exactly 1 after 4 updates, 0.25 per step", () => {
    const { lights, lamps } = makeRig();
    lights.lit.add(400);
    for (let k = 1; k <= LAMP_FADE_IN_STEPS; k++) {
      lamps.update();
      expect(lamps.level(LAMP_ROLLOVER_400, 1)).toBeCloseTo(k / LAMP_FADE_IN_STEPS, 6);
    }
    expect(lamps.level(LAMP_ROLLOVER_400, 1)).toBe(1);
    expect(LAMP_FADE_IN_STEPS).toBe(4);
  });

  it("a lamp whose target turns 0 reaches exactly 0 after 15 updates and not before", () => {
    const { lights, lamps } = makeRig();
    lights.lit.add(400);
    run(lamps, LAMP_FADE_IN_STEPS);
    lights.lit.clear();
    for (let k = 1; k < LAMP_FADE_OUT_STEPS; k++) {
      lamps.update();
      expect(lamps.level(LAMP_ROLLOVER_400, 1)).toBeGreaterThan(0);
    }
    lamps.update();
    expect(lamps.level(LAMP_ROLLOVER_400, 1)).toBe(0);
    expect(LAMP_FADE_OUT_STEPS).toBe(15);
  });

  it("level(i, alpha) is prev + (cur - prev) * alpha, with alpha clamped to [0, 1]", () => {
    const { lights, lamps } = makeRig();
    lights.lit.add(401);
    lamps.update(); // 0 -> 0.25
    lamps.update(); // 0.25 -> 0.5
    expect(lamps.level(LAMP_ROLLOVER_401, 0)).toBeCloseTo(0.25, 6);
    expect(lamps.level(LAMP_ROLLOVER_401, 0.5)).toBeCloseTo(0.375, 6);
    expect(lamps.level(LAMP_ROLLOVER_401, 1)).toBeCloseTo(0.5, 6);
    expect(lamps.level(LAMP_ROLLOVER_401, -3)).toBeCloseTo(0.25, 6);
    expect(lamps.level(LAMP_ROLLOVER_401, 7)).toBeCloseTo(0.5, 6);
    expect(lamps.level(LAMP_ROLLOVER_401, Number.NaN)).toBeCloseTo(0.25, 6);
  });

  it("an out-of-range lamp index reads 0", () => {
    const { lights, lamps } = makeRig();
    lights.lit.add(400);
    run(lamps, 10);
    for (const i of [-1, LAMP_COUNT, LAMP_COUNT + 5, 1.5, Number.NaN]) {
      expect(lamps.level(i, 1)).toBe(0);
    }
  });
});

describe("LampTracker targets (D-21, D-22)", () => {
  it("rollover lamps follow LampLights.isLit(400/401/402)", () => {
    const { lights, lamps } = makeRig();
    lights.lit.add(400);
    lights.lit.add(402);
    run(lamps, LAMP_FADE_IN_STEPS);
    expect(lamps.level(LAMP_ROLLOVER_400, 1)).toBe(1);
    expect(lamps.level(LAMP_ROLLOVER_401, 1)).toBe(0);
    expect(lamps.level(LAMP_ROLLOVER_402, 1)).toBe(1);
  });

  it("rotating lights only the chevron under getSkillLitLane(), steady", () => {
    const { rules, lamps } = makeRig();
    rules.phase = "rotating";
    rules.litLane = 401;
    for (let i = 0; i < 200; i++) {
      lamps.update();
      if (i >= LAMP_FADE_IN_STEPS - 1) expect(lamps.level(LAMP_SKILL_401, 1)).toBe(1);
      expect(lamps.level(LAMP_SKILL_400, 1)).toBe(0);
      expect(lamps.level(LAMP_SKILL_402, 1)).toBe(0);
    }
    // The lane moves on: the old chevron fades out, the new one fades in.
    rules.litLane = 402;
    run(lamps, LAMP_FADE_OUT_STEPS);
    expect(lamps.level(LAMP_SKILL_401, 1)).toBe(0);
    expect(lamps.level(LAMP_SKILL_402, 1)).toBe(1);
  });

  it("frozen blinks the lit chevron: on for 30 updates, off for 30, from the freeze", () => {
    const { rules, lamps } = makeRig();
    rules.phase = "rotating";
    rules.litLane = 400;
    run(lamps, 37); // freeze mid-way through any step-counter cycle
    rules.phase = "frozen";
    const half = LAMP_BLINK_PERIOD_STEPS / 2;
    // On half: stays saturated (it was already lit while rotating).
    for (let i = 0; i < half; i++) {
      lamps.update();
      expect(lamps.level(LAMP_SKILL_400, 1)).toBe(1);
    }
    // Off half: fades out to exactly 0 after 15 updates and stays dark.
    for (let i = 0; i < half; i++) {
      lamps.update();
      if (i >= LAMP_FADE_OUT_STEPS - 1) expect(lamps.level(LAMP_SKILL_400, 1)).toBe(0);
      else expect(lamps.level(LAMP_SKILL_400, 1)).toBeGreaterThan(0);
    }
    // Next on half: back to 1 within 4 updates.
    run(lamps, LAMP_FADE_IN_STEPS);
    expect(lamps.level(LAMP_SKILL_400, 1)).toBe(1);
    expect(lamps.level(LAMP_SKILL_401, 1)).toBe(0);
    expect(lamps.level(LAMP_SKILL_402, 1)).toBe(0);
  });

  it("a getSkillShotCount() increment lights the getLastSkillLane() chevron steady for 60 updates whatever the phase", () => {
    const { rules, lamps } = makeRig();
    rules.phase = "rotating";
    rules.litLane = 400;
    run(lamps, 10);
    // The shot resolves on lane 402: disarmed, count up.
    rules.phase = "off";
    rules.litLane = -1;
    rules.shots = 1;
    rules.lastLane = 402;
    for (let i = 0; i < LAMP_AWARD_HOLD_STEPS; i++) {
      lamps.update();
      if (i >= LAMP_FADE_IN_STEPS - 1) expect(lamps.level(LAMP_SKILL_402, 1)).toBe(1);
      expect(lamps.level(LAMP_SKILL_401, 1)).toBe(0);
    }
    // The hold is over: it fades out.
    run(lamps, LAMP_FADE_OUT_STEPS);
    expect(lamps.level(LAMP_SKILL_402, 1)).toBe(0);
    expect(LAMP_AWARD_HOLD_STEPS).toBe(60);
  });

  it("the award hold also shows over a re-armed rotating lane, counted from the construction snapshot", () => {
    const rules = new FakeRules();
    rules.shots = 2;
    rules.lastLane = 401;
    const tracker = new LampTracker(new FakeLights(), rules); // snapshot: 2 shots
    rules.phase = "rotating";
    rules.litLane = 400;
    rules.shots = 3;
    rules.lastLane = 402;
    run(tracker, LAMP_FADE_IN_STEPS);
    expect(tracker.level(LAMP_SKILL_402, 1)).toBe(1);
    expect(tracker.level(LAMP_SKILL_400, 1)).toBe(0);
    // A tracker built after the third shot sees no increment, so no hold: the rotating lane shows.
    const late = new LampTracker(new FakeLights(), rules);
    run(late, LAMP_FADE_IN_STEPS);
    expect(late.level(LAMP_SKILL_402, 1)).toBe(0);
    expect(late.level(LAMP_SKILL_400, 1)).toBe(1);
  });

  it("a new game (the count dropping to 0) starts no hold", () => {
    const rules = new FakeRules();
    rules.shots = 4;
    rules.lastLane = 401;
    const tracker = new LampTracker(new FakeLights(), rules);
    rules.shots = 0;
    rules.lastLane = -1;
    rules.phase = "rotating";
    rules.litLane = 400;
    run(tracker, LAMP_FADE_IN_STEPS);
    expect(tracker.level(LAMP_SKILL_400, 1)).toBe(1);
    expect(tracker.level(LAMP_SKILL_401, 1)).toBe(0);
  });

  it("phase off with no hold leaves every chevron at 0", () => {
    const { rules, lamps } = makeRig();
    rules.phase = "rotating";
    rules.litLane = 402;
    run(lamps, 10);
    rules.phase = "off";
    rules.litLane = -1;
    run(lamps, LAMP_FADE_OUT_STEPS);
    expect(lamps.level(LAMP_SKILL_400, 1)).toBe(0);
    expect(lamps.level(LAMP_SKILL_401, 1)).toBe(0);
    expect(lamps.level(LAMP_SKILL_402, 1)).toBe(0);
  });

  it("idempotency: 100 updates with unchanged state keep a saturated lamp at exactly 1 and an idle lamp at exactly 0", () => {
    const { rules, lights, lamps } = makeRig();
    lights.lit.add(401);
    rules.phase = "rotating";
    rules.litLane = 400;
    run(lamps, LAMP_FADE_IN_STEPS);
    for (let i = 0; i < 100; i++) {
      lamps.update();
      expect(lamps.level(LAMP_ROLLOVER_401, 1)).toBe(1);
      expect(lamps.level(LAMP_ROLLOVER_401, 0)).toBe(1);
      expect(lamps.level(LAMP_SKILL_400, 1)).toBe(1);
      expect(lamps.level(LAMP_ROLLOVER_400, 1)).toBe(0);
      expect(lamps.level(LAMP_ROLLOVER_400, 0)).toBe(0);
      expect(lamps.level(LAMP_SKILL_402, 1)).toBe(0);
    }
  });

  it("concurrency: frames with no update() leave every level and the blink phase unchanged", () => {
    const { rules, lights, targets, lamps } = makeRig();
    const twin = new LampTracker(lights, rules, targets);
    lights.lit.add(400);
    rules.phase = "rotating";
    rules.litLane = 401;
    run(lamps, 2);
    run(twin, 2);
    rules.phase = "frozen";
    run(lamps, 20);
    run(twin, 20);
    const before = levels(lamps);
    const alphaHalf: number[] = [];
    for (let i = 0; i < LAMP_COUNT; i++) alphaHalf.push(lamps.level(i, 0.5));
    // A hidden tab: many frames read the tracker, none steps it.
    for (let f = 0; f < 500; f++) {
      for (let i = 0; i < LAMP_COUNT; i++) {
        lamps.level(i, f / 500);
      }
    }
    expect(levels(lamps)).toEqual(before);
    for (let i = 0; i < LAMP_COUNT; i++) expect(lamps.level(i, 0.5)).toBe(alphaHalf[i]);
    // The blink phase froze too: resuming replays exactly what the twin does.
    for (let s = 0; s < 120; s++) {
      lamps.update();
      twin.update();
      expect(levels(lamps)).toEqual(levels(twin));
    }
  });
});

describe("LampTracker inlane arrows (plan 06-03 Task 2, D-21)", () => {
  it("arrow 500 follows isInlaneScored(500) and arrow 501 follows 501 while playing", () => {
    const { rules, lamps } = makeRig();
    rules.inlanes.add(500);
    run(lamps, LAMP_FADE_IN_STEPS);
    expect(lamps.level(LAMP_INLANE_500, 1)).toBe(1);
    expect(lamps.level(LAMP_INLANE_501, 1)).toBe(0);
    rules.inlanes.add(501);
    run(lamps, LAMP_FADE_IN_STEPS);
    expect(lamps.level(LAMP_INLANE_501, 1)).toBe(1);
    // The next serve clears both: they fade out.
    rules.inlanes.clear();
    run(lamps, LAMP_FADE_OUT_STEPS);
    expect(lamps.level(LAMP_INLANE_500, 1)).toBe(0);
    expect(lamps.level(LAMP_INLANE_501, 1)).toBe(0);
  });

  it("a tilt leaves the arrows as they were (rule state)", () => {
    const { rules, lamps } = makeRig();
    rules.inlanes.add(501);
    run(lamps, LAMP_FADE_IN_STEPS);
    rules.state = "tilted";
    for (let i = 0; i < 100; i++) {
      lamps.update();
      expect(lamps.level(LAMP_INLANE_501, 1)).toBe(1);
      expect(lamps.level(LAMP_INLANE_500, 1)).toBe(0);
    }
  });
});

/** The attract lap (09-UI-SPEC, "Attract mode"). */
const CHASE = [
  LAMP_INLANE_500,
  LAMP_ORBIT_740,
  LAMP_ROLLOVER_400,
  LAMP_ROLLOVER_401,
  LAMP_ROLLOVER_402,
  LAMP_SPINNER,
  LAMP_ORBIT_741,
  LAMP_INLANE_501,
  LAMP_SAUCER,
] as const;
const CHEVRONS = [LAMP_SKILL_400, LAMP_SKILL_401, LAMP_SKILL_402] as const;

describe("LampTracker attract chase (plan 06-03 Task 3, D-22)", () => {
  it("game over runs one lap 500, left orbit, 400, 401, 402, spinner, right orbit, 501, saucer, each lamp once for 18 updates", () => {
    const { rules, lights, targets, lamps } = makeRig();
    rules.state = "game-over";
    // Rule light state and stale flags are ignored in attract.
    lights.lit.add(401);
    rules.inlanes.add(501);
    rules.saveLamp = "steady";
    targets.spinner = "steady";
    targets.orbitLit = true;
    expect(new Set(CHASE).size).toBe(CHASE.length);
    expect(LAMP_CHASE_DWELL_STEPS).toBe(18);
    const dwell = LAMP_CHASE_DWELL_STEPS;
    for (let d = 0; d < CHASE.length * 2; d++) {
      const lamp = CHASE[d % CHASE.length] ?? -1;
      const next = CHASE[(d + 1) % CHASE.length] ?? -1;
      for (let i = 0; i < dwell; i++) {
        lamps.update();
        // The dwell lamp rises from its first update.
        expect(lamps.level(lamp, 1), `dwell ${d} update ${i}`).toBeGreaterThan(0);
      }
      // End of the dwell: only that lamp is lit, the previous one has faded out.
      // The chevrons and the save bar are among them, and stay dark.
      for (let l = 0; l < LAMP_COUNT; l++) {
        expect(lamps.level(l, 1), `dwell ${d} lamp ${l}`).toBe(l === lamp ? 1 : 0);
      }
      expect(lamps.level(next, 1)).toBe(0);
    }
  });

  it("the chase stops when a game starts: the lamps follow rule state again", () => {
    const { rules, lights, lamps } = makeRig();
    rules.state = "game-over";
    run(lamps, LAMP_CHASE_DWELL_STEPS * 3);
    rules.state = "playing";
    lights.lit.add(402);
    run(lamps, LAMP_FADE_OUT_STEPS);
    for (const l of CHASE) {
      // A catch pays from the first step on (09-19).
      expect(lamps.level(l, 1)).toBe(l === LAMP_ROLLOVER_402 || l === LAMP_SAUCER ? 1 : 0);
    }
  });

  it("tilted: chevrons go out with the disarm, rollover and arrow lamps keep their rule state", () => {
    const { rules, lights, lamps } = makeRig();
    rules.phase = "rotating";
    rules.litLane = 400;
    lights.lit.add(401);
    rules.inlanes.add(500);
    run(lamps, LAMP_FADE_IN_STEPS);
    expect(lamps.level(LAMP_SKILL_400, 1)).toBe(1);
    rules.state = "tilted";
    rules.phase = "off";
    rules.litLane = -1;
    run(lamps, LAMP_FADE_OUT_STEPS);
    for (const c of CHEVRONS) expect(lamps.level(c, 1)).toBe(0);
    expect(lamps.level(LAMP_ROLLOVER_401, 1)).toBe(1);
    expect(lamps.level(LAMP_INLANE_500, 1)).toBe(1);
    expect(lamps.level(LAMP_ROLLOVER_400, 1)).toBe(0);
    expect(lamps.level(LAMP_INLANE_501, 1)).toBe(0);
  });

  it("blink limit: across 600 frozen updates every on/off cycle of the blinking chevron is exactly 60 updates", () => {
    const { rules, lamps } = makeRig();
    rules.phase = "rotating";
    rules.litLane = 402;
    run(lamps, 37);
    rules.phase = "frozen";
    const onEdges: number[] = [];
    const offEdges: number[] = [];
    let last = lamps.level(LAMP_SKILL_402, 1);
    let lastDelta = 0;
    for (let n = 0; n < 600; n++) {
      lamps.update();
      const lv = lamps.level(LAMP_SKILL_402, 1);
      const delta = lv - last;
      if (delta > 0 && lastDelta <= 0) onEdges.push(n);
      if (delta < 0 && lastDelta >= 0) offEdges.push(n);
      if (delta !== 0) lastDelta = delta;
      last = lv;
    }
    expect(onEdges.length).toBeGreaterThanOrEqual(9);
    expect(offEdges.length).toBeGreaterThanOrEqual(9);
    for (const edges of [onEdges, offEdges]) {
      for (let i = 1; i < edges.length; i++) {
        expect((edges[i] ?? 0) - (edges[i - 1] ?? 0)).toBe(LAMP_BLINK_PERIOD_STEPS);
      }
    }
    // The first blink is a full on half, never a short flash.
    expect(offEdges[0]).toBe(LAMP_BLINK_PERIOD_STEPS / 2);
  });
});

describe("buildLampShapes (D-21 lamp table)", () => {
  const elements = new PlanckWorld({ table: TABLE_SPEC }).getElements();
  const shapes = buildLampShapes(elements);

  it("builds the three rollover strokes from elements 400, 401 and 402", () => {
    for (const [lamp, id] of [
      [LAMP_ROLLOVER_400, 400],
      [LAMP_ROLLOVER_401, 401],
      [LAMP_ROLLOVER_402, 402],
    ] as const) {
      const s = shapes.find((x) => x.lamp === lamp);
      const el = elements.find((e) => e.id === id);
      expect(s).toBeDefined();
      expect(el).toBeDefined();
      if (!s || !el) continue;
      expect(s.style).toBe("stroke");
      expect(s.closed).toBe(false);
      expect(s.elementDrawn).toBe(true);
      expect(s.lineWidth).toBe(RUBBER_LINE_M);
      expect(s.haloRadius).toBe(SENSOR_HALO_M);
      expect(s.lit).toBe(ROLLOVER_LIT);
      expect(s.unlit).toBe(ROLLOVER_UNLIT);
      expect(s.xs).toBeInstanceOf(Float64Array);
      expect(s.ys).toBeInstanceOf(Float64Array);
      expect(Array.from(s.xs)).toEqual(el.vertices.map((v) => v.x));
      expect(Array.from(s.ys)).toEqual(el.vertices.map((v) => v.y));
      const a = el.vertices[0];
      const b = el.vertices[el.vertices.length - 1];
      expect(s.cx).toBeCloseTo(((a?.x ?? 0) + (b?.x ?? 0)) / 2, 12);
      expect(s.cy).toBeCloseTo(((a?.y ?? 0) + (b?.y ?? 0)) / 2, 12);
    }
  });

  it("builds the three skill chevrons as 0.20 x 0.12 fill polygons at (0.95|1.45|1.95, 1.32)", () => {
    for (const [lamp, cx] of [
      [LAMP_SKILL_400, 0.95],
      [LAMP_SKILL_401, 1.45],
      [LAMP_SKILL_402, 1.95],
    ] as const) {
      const s = shapes.find((x) => x.lamp === lamp);
      expect(s).toBeDefined();
      if (!s) continue;
      expect(s.style).toBe("fill");
      expect(s.closed).toBe(true);
      expect(s.elementDrawn).toBe(false);
      expect(s.lit).toBe(SKILL_LIT);
      expect(s.unlit).toBe(SKILL_UNLIT);
      expect(s.haloRadius).toBe(0.16);
      expect(s.lensRadius).toBeCloseTo(0.1, 12);
      expect(s.cx).toBeCloseTo(cx, 12);
      expect(s.cy).toBeCloseTo(1.32, 12);
      const xs = Array.from(s.xs);
      const ys = Array.from(s.ys);
      expect(xs.length).toBe(6);
      expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(0.2, 12);
      expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(0.12, 12);
      // Upward: the apex is the top-most (smallest y) vertex, on the center line.
      const apex = ys.indexOf(Math.min(...ys));
      expect(xs[apex]).toBeCloseTo(cx, 12);
      // Arm thickness: the inner notch sits one arm (0.05 m, normal to the arm) below the outer edge.
      const dx = 0.1;
      const dy = 0.12;
      const len = Math.hypot(dx, dy);
      const innerApex =
        ys.filter((_, i) => Math.abs((xs[i] ?? 0) - cx) < 1e-9).sort((p, q) => p - q)[1] ?? 0;
      expect(innerApex - (ys[apex] ?? 0)).toBeCloseTo((0.05 * len) / dx, 9);
    }
  });

  it("builds the two inlane arrows: a 0.16 x 0.12 head plus a 0.05 x 0.08 stem at y 4.37, over the middle of each inlane sensor", () => {
    for (const [lamp, id] of [
      [LAMP_INLANE_500, 500],
      [LAMP_INLANE_501, 501],
    ] as const) {
      // The inlane moves with the ball size (08-09), and the arrow with it.
      const [a, b] = elements.find((e) => e.id === id)?.vertices ?? [];
      if (!a || !b) throw new Error(`inlane sensor ${id} missing`);
      const cx = (a.x + b.x) / 2;
      const s = shapes.find((x) => x.lamp === lamp);
      expect(s).toBeDefined();
      if (!s) continue;
      expect(s.style).toBe("fill");
      expect(s.closed).toBe(true);
      expect(s.elementDrawn).toBe(false);
      expect(s.lit).toBe(INLANE_LIT);
      expect(s.unlit).toBe(INLANE_UNLIT);
      expect(s.haloRadius).toBe(0.14);
      expect(s.lensRadius).toBeCloseTo(0.08, 12);
      expect(s.cx).toBeCloseTo(cx, 12);
      expect(s.cy).toBeCloseTo(4.37, 12);
      const xs = Array.from(s.xs);
      const ys = Array.from(s.ys);
      expect(xs.length).toBe(7);
      // Head: 0.16 wide; whole arrow 0.12 + 0.08 tall, centered on (cx, 4.37).
      expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(0.16, 12);
      expect(Math.min(...ys)).toBeCloseTo(4.37 - 0.1, 12);
      expect(Math.max(...ys)).toBeCloseTo(4.37 + 0.1, 12);
      // Upward: the apex is the single top-most vertex, on the center line.
      const top = Math.min(...ys);
      expect(ys.filter((y) => Math.abs(y - top) < 1e-9).length).toBe(1);
      expect(xs[ys.indexOf(top)]).toBeCloseTo(cx, 12);
      // Stem: 0.05 wide over the bottom 0.08.
      const bottom = Math.max(...ys);
      const stemXs = xs.filter((_, i) => Math.abs((ys[i] ?? 0) - bottom) < 1e-9);
      expect(stemXs.length).toBe(2);
      expect(Math.abs((stemXs[0] ?? 0) - (stemXs[1] ?? 0))).toBeCloseTo(0.05, 12);
      const headBase = ys.filter((y) => Math.abs(y - (top + 0.12)) < 1e-9);
      expect(headBase.length).toBe(4);
    }
    // Mirror images about x = 1.45.
    const l = shapes.find((x) => x.lamp === LAMP_INLANE_500);
    const r = shapes.find((x) => x.lamp === LAMP_INLANE_501);
    if (l && r) {
      const lx = Array.from(l.xs)
        .map((x) => 2.9 - x)
        .sort((p, q) => p - q);
      const rx = Array.from(r.xs).sort((p, q) => p - q);
      for (let i = 0; i < lx.length; i++) expect(rx[i]).toBeCloseTo(lx[i] ?? 0, 12);
    }
  });

  it("every skill lane is a top rollover in TABLE_SPEC, left to right, and its chevron sits under its midpoint (06-REVIEW WR-03)", () => {
    // One chevron lamp per skill lane: a lane added without one fails here,
    // not by a geometry coincidence (06-REVIEW IN-05).
    expect(SKILL_SHOT_LANES.length).toBe(SKILL_LAMPS.length);
    const xs: number[] = [];
    SKILL_SHOT_LANES.forEach((id, i) => {
      const el = elements.find((e) => e.id === id);
      expect(el?.kind).toBe("rollover");
      if (!el) return;
      const m = pathMidpoint(el);
      xs.push(m.x);
      const s = shapes.find((x) => x.lamp === SKILL_LAMPS[i]);
      expect(s).toBeDefined();
      expect(s?.cx).toBeCloseTo(m.x, 12);
      expect(s?.cy ?? 0).toBeGreaterThan(m.y);
    });
    expect(xs).toEqual([...xs].sort((p, q) => p - q));
  });

  it("each inlane arrow sits on its lane sensor's midpoint x, above it (06-REVIEW WR-03)", () => {
    for (const [lamp, id] of [
      [LAMP_INLANE_500, 500],
      [LAMP_INLANE_501, 501],
    ] as const) {
      const el = elements.find((e) => e.id === id);
      expect(el?.kind).toBe("lane");
      if (!el) continue;
      const m = pathMidpoint(el);
      const s = shapes.find((x) => x.lamp === lamp);
      expect(s?.cx).toBeCloseTo(m.x, 12);
      expect(s?.cy ?? Infinity).toBeLessThan(m.y);
    }
  });

  it("returns no shape for a missing rollover element", () => {
    const only = buildLampShapes(elements.filter((e) => e.id !== 401));
    expect(only.find((s) => s.lamp === LAMP_ROLLOVER_401)).toBeUndefined();
    expect(only.find((s) => s.lamp === LAMP_ROLLOVER_400)).toBeDefined();
  });
});

/**
 * Ball-save ring lamp and post flourish (plan 06-10, PLSH-07, D-07, D-10,
 * D-22): the ring is one more row in the lamp table, at the same distance all
 * around the "post" element's bar; the post flourish clock lives in the tracker and
 * starts on a kickback save-count increment.
 */
describe("Ball-save ring shape (plan 06-10, D-07, D-10)", () => {
  const elements = new PlanckWorld({ table: TABLE_SPEC }).getElements();
  const post = elements.find((e) => e.kind === "post");

  it("LAMP_SAVE is lamp 8 of 26", () => {
    expect(LAMP_SAVE).toBe(8);
    expect(LAMP_COUNT).toBe(26);
  });

  it("buildLampShapes adds one closed 48-point SAVE_LIT / SAVE_UNLIT stroke around the post's bar: centerline R + 0.02 + 0.035 / 2, width 0.035, halo R + 0.08", () => {
    const shapes = buildLampShapes(elements);
    const rings = shapes.filter((s) => s.lamp === LAMP_SAVE);
    expect(rings).toHaveLength(1);
    const s = rings[0];
    const bar = post?.bar;
    expect(bar).toBeTruthy();
    if (!s || !bar) return;
    const R = bar.radius;
    const rc = R + 0.02 + 0.035 / 2;
    expect(s.style).toBe("stroke");
    expect(s.closed).toBe(true);
    expect(s.elementDrawn).toBe(false);
    expect(s.lineWidth).toBe(0.035);
    expect(s.lit).toBe(SAVE_LIT);
    expect(s.unlit).toBe(SAVE_UNLIT);
    // 0.025 m past the ring's outer edge (phase 9, UI-03).
    expect(s.haloRadius).toBeCloseTo(R + 0.08, 12);
    expect(s.haloHalfSpan).toBe(bar.halfSpan);
    expect(s.cx).toBe(bar.center.x);
    expect(s.cy).toBe(bar.center.y);
    expect(s.lensRadius).toBeCloseTo(rc, 12);
    expect(s.xs).toBeInstanceOf(Float64Array);
    expect(s.ys).toBeInstanceOf(Float64Array);
    expect(s.xs.length).toBe(48);
    expect(s.ys.length).toBe(48);
    for (let i = 0; i < s.xs.length; i++) {
      // Distance to the bar's center line, which ends at the middle of the round ends.
      const dx = Math.max(0, Math.abs((s.xs[i] ?? 0) - bar.center.x) - bar.halfSpan);
      const d = Math.hypot(dx, (s.ys[i] ?? 0) - bar.center.y);
      expect(d).toBeCloseTo(rc, 12);
    }
    // The first quarter runs from the left tip to the middle of the top edge.
    expect([s.xs[0], s.ys[0]]).toEqual([bar.center.x - bar.halfSpan - rc, bar.center.y]);
    expect([s.xs[12], s.ys[12]]).toEqual([bar.center.x, bar.center.y - rc]);
    // Inner edge of the stroke sits 0.02 m outside the sensor.
    expect(rc - s.lineWidth / 2).toBeCloseTo(R + 0.02, 12);
  });

  it("a table without a post element yields no ring", () => {
    const shapes = buildLampShapes(elements.filter((e) => e.kind !== "post"));
    expect(shapes.find((s) => s.lamp === LAMP_SAVE)).toBeUndefined();
    expect(shapes.length).toBe(buildLampShapes(elements).length - 1);
  });
});

describe("LampTracker ball-save ring (plan 06-10, D-10, D-22)", () => {
  it("steady lights the ring to exactly 1 and holds it; off fades it to exactly 0", () => {
    const { rules, lamps } = makeRig();
    rules.saveLamp = "steady";
    for (let i = 0; i < 200; i++) {
      lamps.update();
      if (i >= LAMP_FADE_IN_STEPS - 1) expect(lamps.level(LAMP_SAVE, 1)).toBe(1);
    }
    rules.saveLamp = "off";
    run(lamps, LAMP_FADE_OUT_STEPS);
    expect(lamps.level(LAMP_SAVE, 1)).toBe(0);
  });

  it("blink follows the 60-step blink from the blink edge: on for 30 updates, off for 30", () => {
    const { rules, lamps } = makeRig();
    rules.saveLamp = "steady";
    run(lamps, 41);
    rules.saveLamp = "blink";
    const half = LAMP_BLINK_PERIOD_STEPS / 2;
    for (let i = 0; i < half; i++) {
      lamps.update();
      expect(lamps.level(LAMP_SAVE, 1)).toBe(1);
    }
    for (let i = 0; i < half; i++) {
      lamps.update();
      if (i >= LAMP_FADE_OUT_STEPS - 1) expect(lamps.level(LAMP_SAVE, 1)).toBe(0);
      else expect(lamps.level(LAMP_SAVE, 1)).toBeGreaterThan(0);
    }
    run(lamps, LAMP_FADE_IN_STEPS);
    expect(lamps.level(LAMP_SAVE, 1)).toBe(1);
  });

  it("blink limit: every on/off cycle of the blinking ring is exactly 60 updates (2 Hz)", () => {
    const { rules, lamps } = makeRig();
    rules.saveLamp = "blink";
    const onEdges: number[] = [];
    let last = 0;
    for (let n = 0; n < 600; n++) {
      lamps.update();
      const lv = lamps.level(LAMP_SAVE, 1);
      if (lv > 0 && last === 0) onEdges.push(n);
      last = lv;
    }
    expect(onEdges.length).toBeGreaterThanOrEqual(9);
    for (let i = 1; i < onEdges.length; i++) {
      expect((onEdges[i] ?? 0) - (onEdges[i - 1] ?? 0)).toBe(LAMP_BLINK_PERIOD_STEPS);
    }
  });

  it("game over (attract) keeps the ring at 0 whatever the save phase reads", () => {
    const { rules, lamps } = makeRig();
    rules.state = "game-over";
    rules.saveLamp = "steady";
    for (let i = 0; i < 300; i++) {
      lamps.update();
      expect(lamps.level(LAMP_SAVE, 1)).toBe(0);
    }
  });
});

describe("LampTracker post flourish clock (plan 06-10, D-07)", () => {
  const TOTAL = POST_RISE_STEPS + POST_HOLD_STEPS + POST_SINK_STEPS;

  it("the flourish constants are rise 3, hold 48, sink 24", () => {
    expect(POST_RISE_STEPS).toBe(3);
    expect(POST_HOLD_STEPS).toBe(48);
    expect(POST_SINK_STEPS).toBe(24);
  });

  it("postAge is -1 before any kickback", () => {
    const { lamps } = makeRig();
    expect(lamps.postAge(0)).toBe(-1);
    run(lamps, 50);
    expect(lamps.postAge(0.5)).toBe(-1);
  });

  it("a kickback save-count increment starts the flourish: the update that sees it reads age 0 at alpha 0, then one step per update", () => {
    const { rules, lamps } = makeRig();
    run(lamps, 10);
    rules.saves = 1;
    rules.lastSaveKind = "kickback";
    lamps.update();
    expect(lamps.postAge(0)).toBe(0);
    expect(lamps.postAge(0.5)).toBeCloseTo(0.5, 12);
    expect(lamps.postAge(7)).toBeCloseTo(1, 12);
    expect(lamps.postAge(-2)).toBe(0);
    for (let k = 1; k < TOTAL; k++) {
      lamps.update();
      expect(lamps.postAge(0)).toBe(k);
    }
    // Past rise + hold + sink: no flourish showing.
    lamps.update();
    expect(lamps.postAge(0)).toBe(-1);
    expect(lamps.postAge(1)).toBe(-1);
  });

  it("a backstop save-count increment never starts it", () => {
    const { rules, lamps } = makeRig();
    rules.saves = 1;
    rules.lastSaveKind = "backstop";
    for (let i = 0; i < 100; i++) {
      lamps.update();
      expect(lamps.postAge(0)).toBe(-1);
    }
  });

  it("a kickback seen at construction (the snapshot) starts nothing", () => {
    const rules = new FakeRules();
    rules.saves = 2;
    rules.lastSaveKind = "kickback";
    const tracker = new LampTracker(new FakeLights(), rules);
    run(tracker, 5);
    expect(tracker.postAge(0)).toBe(-1);
  });

  it("a second kickback restarts the flourish at age 0", () => {
    const { rules, lamps } = makeRig();
    rules.saves = 1;
    rules.lastSaveKind = "kickback";
    lamps.update();
    run(lamps, 20);
    expect(lamps.postAge(0)).toBe(20);
    rules.saves = 2;
    lamps.update();
    expect(lamps.postAge(0)).toBe(0);
  });

  it("frames with no update() leave the flourish age unchanged (it freezes with the sim)", () => {
    const { rules, lamps } = makeRig();
    rules.saves = 1;
    rules.lastSaveKind = "kickback";
    lamps.update();
    run(lamps, 4);
    for (let f = 0; f < 200; f++) lamps.postAge(f / 200);
    expect(lamps.postAge(0.25)).toBeCloseTo(4.25, 12);
  });
});

describe("postPose (plan 06-10, UI-SPEC post flourish)", () => {
  function pose(age: number): PostPose {
    const out: PostPose = { scale: -1, alpha: -1, flash: -1, visible: true };
    postPose(age, out);
    return out;
  }

  it("rises from 0.7R at age 0 to R at age 3", () => {
    expect(pose(0).visible).toBe(true);
    expect(pose(0).scale).toBeCloseTo(0.7, 12);
    expect(pose(1.5).scale).toBeCloseTo(0.85, 12);
    expect(pose(3).scale).toBeCloseTo(1, 12);
    expect(pose(0).alpha).toBe(1);
  });

  it("holds scale 1 and alpha 1 from age 3 through 51", () => {
    for (const age of [3, 10, 25.5, 40, 51]) {
      const p = pose(age);
      expect(p.visible).toBe(true);
      expect(p.scale).toBeCloseTo(1, 12);
      expect(p.alpha).toBeCloseTo(1, 12);
    }
  });

  it("sinks from R to 0.7R with alpha 1 to 0 over 24 steps: age 63 gives scale 0.85 and alpha 0.5", () => {
    const p = pose(63);
    expect(p.visible).toBe(true);
    expect(p.scale).toBeCloseTo(0.85, 12);
    expect(p.alpha).toBeCloseTo(0.5, 12);
    expect(pose(74.9).scale).toBeGreaterThan(0.7);
  });

  it("is invisible at age 75 and beyond, and for a negative or non-finite age", () => {
    for (const age of [75, 76, 500, -0.001, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const p = pose(age);
      expect(p.visible).toBe(false);
      expect(p.alpha).toBe(0);
      expect(p.flash).toBe(0);
    }
  });

  it("flash equals flashLevel(age, 10, 2): 1 through age 2, then decaying", () => {
    for (const age of [0, 1, 2, 2.5, 3, 5, 10, 20, 30, 41, 42, 50, 63, 74]) {
      expect(pose(age).flash).toBeCloseTo(flashLevel(age, 10, 2), 12);
    }
    expect(pose(2).flash).toBe(1);
    expect(pose(5).flash).toBeLessThan(1);
    expect(pose(5).flash).toBeGreaterThan(0);
  });

  it("writes into the caller-owned pose (no new object)", () => {
    const out: PostPose = { scale: 0, alpha: 0, flash: 0, visible: false };
    const ref = out;
    postPose(10, out);
    expect(out).toBe(ref);
    expect(out.visible).toBe(true);
  });
});

/**
 * Lamp state map backstop (06-UI-SPEC E5): every lamp's target in every FSM
 * state the rules can show, driven through the tracker's read-only getters.
 */
describe("LampTracker state map (06-UI-SPEC E5 backstop)", () => {
  type Scene = {
    readonly name: string;
    readonly set: (r: FakeRules, l: FakeLights) => void;
    readonly lit: readonly number[];
  };
  const SCENES: readonly Scene[] = [
    {
      name: "serve: ball in the chute, skill rotating on 400, save armed (steady)",
      set: (r) => {
        r.phase = "rotating";
        r.litLane = 400;
        r.saveLamp = "steady";
      },
      lit: [LAMP_SKILL_400, LAMP_SAVE, LAMP_SAUCER],
    },
    {
      name: "armed play with rollover 401 lit and inlane 501 scored, save steady",
      set: (r, l) => {
        l.lit.add(401);
        r.inlanes.add(501);
        r.saveLamp = "steady";
      },
      lit: [LAMP_ROLLOVER_401, LAMP_INLANE_501, LAMP_SAVE, LAMP_SAUCER],
    },
    {
      name: "save spent: every save-ring level is 0",
      set: (r) => {
        r.saveLamp = "off";
      },
      lit: [LAMP_SAUCER],
    },
    {
      name: "tilted: skill and save out, rollover 400 and inlane 500 keep rule state",
      set: (r, l) => {
        r.state = "tilted";
        r.saveLamp = "off";
        l.lit.add(400);
        r.inlanes.add(500);
      },
      lit: [LAMP_ROLLOVER_400, LAMP_INLANE_500],
    },
  ];

  for (const scene of SCENES) {
    it(`${scene.name}`, () => {
      const { rules, lights, lamps } = makeRig();
      scene.set(rules, lights);
      run(lamps, LAMP_FADE_OUT_STEPS + 1);
      for (let i = 0; i < LAMP_COUNT; i++) {
        expect(lamps.level(i, 1)).toBe(scene.lit.includes(i) ? 1 : 0);
      }
    });
  }

  it("frozen skill and the last 2 s of the save both blink at 2 Hz, each from its own edge", () => {
    const { rules, lamps } = makeRig();
    rules.phase = "rotating";
    rules.litLane = 402;
    rules.saveLamp = "steady";
    run(lamps, 17);
    rules.phase = "frozen";
    run(lamps, LAMP_FADE_OUT_STEPS);
    rules.saveLamp = "blink";
    // Skill froze 15 updates before the save began blinking: when the skill
    // chevron has faded out its off half, the ring is still in its on half.
    const half = LAMP_BLINK_PERIOD_STEPS / 2;
    run(lamps, half);
    expect(lamps.level(LAMP_SKILL_402, 1)).toBe(0);
    expect(lamps.level(LAMP_SAVE, 1)).toBe(1);
    run(lamps, 1);
    expect(lamps.level(LAMP_SAVE, 1)).toBeLessThan(1);
  });

  it("attract: only the chase lamps light; chevrons and the ring stay unlit", () => {
    const { rules, lamps } = makeRig();
    rules.state = "game-over";
    rules.phase = "rotating";
    rules.litLane = 401;
    rules.saveLamp = "steady";
    for (let n = 0; n < 400; n++) {
      lamps.update();
      for (const c of CHEVRONS) expect(lamps.level(c, 1)).toBe(0);
      expect(lamps.level(LAMP_SAVE, 1)).toBe(0);
    }
  });
});

describe("the spinner's bolt: its lens (09-08, 09 D-21, D-23)", () => {
  const elements = new PlanckWorld({ table: TABLE_SPEC }).getElements();
  const boltOf = (of: typeof elements) =>
    buildLampShapes(of).filter((s) => s.lamp === LAMP_SPINNER);

  it("is a filled six-point bolt under element 730, in the inlanes' teal", () => {
    const [bolt, ...more] = boltOf(elements);
    expect(more).toEqual([]);
    if (!bolt) throw new Error("no bolt");
    expect([bolt.style, bolt.closed, bolt.elementDrawn]).toEqual(["fill", true, false]);
    expect([bolt.lit, bolt.unlit]).toEqual([INLANE_LIT, INLANE_UNLIT]);
    expect([bolt.haloRadius, bolt.haloHalfSpan]).toEqual([0.16, 0]);
    expect(bolt.cx).toBeCloseTo(2.55, 12);
    expect(bolt.cy).toBeCloseTo(1.83, 12);
    // Points around the center (09-UI-SPEC, "3. Spinner").
    [
      [0.03, -0.12],
      [-0.07, 0.02],
      [-0.01, 0.02],
      [-0.03, 0.12],
      [0.07, -0.02],
      [0.01, -0.02],
    ].forEach(([dx, dy], i) => {
      expect(bolt.xs[i]).toBeCloseTo(2.55 + (dx ?? NaN), 12);
      expect(bolt.ys[i]).toBeCloseTo(1.83 + (dy ?? NaN), 12);
    });
    expect(bolt.xs).toHaveLength(6);
    // Its place: between the plate and the right orbit arrow (09-UI-SPEC, "Where everything stands").
    expect(Math.min(...bolt.xs)).toBeGreaterThanOrEqual(2.48 - 1e-9);
    expect(Math.max(...bolt.xs)).toBeLessThanOrEqual(2.62 + 1e-9);
    expect(Math.min(...bolt.ys)).toBeGreaterThanOrEqual(1.71 - 1e-9);
    expect(Math.max(...bolt.ys)).toBeLessThanOrEqual(1.95 + 1e-9);
  });

  it("moves with its element, and a table without a spinner has none", () => {
    const moved = elements.map((e) =>
      e.id === 730 ? { ...e, vertices: e.vertices.map((v) => ({ x: v.x - 1, y: v.y + 2 })) } : e,
    );
    expect(boltOf(moved)[0]?.cx).toBeCloseTo(1.55, 12);
    expect(boltOf(moved)[0]?.cy).toBeCloseTo(3.83, 12);
    expect(boltOf(elements.filter((e) => e.kind !== "spinner"))).toEqual([]);
  });
});

describe("the spinner's bolt: its light (09-08, COMBO-01, 09-UI-SPEC acceptance 11 and 12)", () => {
  /** The lamp over the real rules. `balls` is what the rules see on the table: nothing at first. */
  function overRules() {
    const elements = new PlanckWorld({ table: TABLE_SPEC }).getElements();
    const balls: BallState[] = [];
    const targets = new TableTargets(
      {
        getElements: () => elements,
        getBalls: () => balls,
        setElementEnabled: () => {},
        holdBall: () => {},
        releaseBall: () => {},
      },
      null,
      { isLive: () => true, award: () => {} },
      { onSwitch: () => {}, trySave: () => false, onHold: () => {}, onRelease: () => {} },
    );
    const lamps = new LampTracker(new FakeLights(), new FakeRules(), targets);
    const level = (): number => lamps.level(LAMP_SPINNER, 1);
    /** One fixed step: the rules, then the lamps. */
    const step = (inlane = false): number => {
      if (inlane) targets.onSwitch("lane", 500, NO_BALL);
      targets.service();
      lamps.update();
      return level();
    };
    return { step, phase: () => targets.getSpinnerLampPhase(), balls, targets };
  }

  it("is steady for 480 steps and then blinks for 240, with 4 lit phases", () => {
    const { step, phase } = overRules();
    for (let i = 0; i < 50; i++) expect(step()).toBe(0);
    const levels: number[] = [];
    const phases: string[] = [];
    for (let n = 1; n <= 760; n++) {
      levels[n] = step(n === 1);
      phases[n] = phase();
    }
    expect([480, 481, 720, 721].map((n) => phases[n])).toEqual(["steady", "blink", "blink", "off"]);
    // Steady: up in 4 steps, then no change until the first half of the first blink is over.
    for (let n = 4; n <= 510; n++) expect(levels[n], `step ${n}`).toBe(1);
    // Four phases on, 30 steps each, the first right at step 481; dark at the end of each off half.
    for (let blink = 0; blink < 4; blink++) {
      const from = 481 + 60 * blink;
      expect(levels[from], `blink ${blink}`).toBeGreaterThan(0);
      for (let n = from + 3; n < from + 30; n++) expect(levels[n], `step ${n}`).toBe(1);
      for (let n = from + 44; n < from + 60; n++) expect(levels[n], `step ${n}`).toBe(0);
    }
    for (let n = 720; n <= 760; n++) expect(levels[n], `step ${n}`).toBe(0);
    // It comes on at most twice a second.
    const on = levels.flatMap((level, n) => (level > 0 && !(levels[n - 1] ?? 0) ? [n] : []));
    expect(on).toEqual([1, 541, 601, 661]);
    for (let i = 1; i < on.length; i++) {
      expect((on[i] ?? 0) - (on[i - 1] ?? 0)).toBeGreaterThanOrEqual(LAMP_BLINK_PERIOD_STEPS);
    }
  });

  it("a held ball adds the 120 steps of its hold: steady stays steady, and a blink goes on (09-19, D-10)", () => {
    const cup = resolve(TABLE_SPEC).find((e) => e.kind === "saucer")?.circle?.center;
    if (!cup) throw new Error("no saucer");
    for (const { caughtAt, blinksFrom, phases } of [
      { caughtAt: 100, blinksFrom: 601, phases: 4 },
      { caughtAt: 500, blinksFrom: 481, phases: 6 },
    ]) {
      const { step, phase, balls, targets } = overRules();
      const lit: number[] = [];
      const seen: string[] = [];
      for (let n = 1; n <= 900; n++) {
        if (n === caughtAt) {
          balls.push({ id: 3, ...cup, vx: 0, vy: 0, radius: BALL_RADIUS_M, angle: 0 });
        }
        lit[n] = step(n === 1);
        seen[n] = phase();
        if (targets.getEjectCount() === 1) balls.length = 0;
      }
      expect(targets.getCatchCount()).toBe(1);
      expect(seen.indexOf("blink"), `caught at ${caughtAt}`).toBe(blinksFrom);
      expect(seen.lastIndexOf("blink")).toBe(840);
      // Every blink begins with its lit half, and none is cut short.
      const rises = lit.flatMap((l, n) => (n > 1 && l > 0 && !(lit[n - 1] ?? 0) ? [n] : []));
      expect(rises).toEqual(
        Array.from({ length: phases - 1 }, (_, i) => blinksFrom + 60 * (i + 1)),
      );
      for (let n = 4; n < blinksFrom + 30; n++) expect(lit[n], `step ${n}`).toBe(1);
    }
  });

  it("lit again in a dark half of the blink, it is steady at once for the full time", () => {
    const { step, phase } = overRules();
    for (let n = 1; n < 530; n++) step(n === 1);
    expect(step()).toBe(0);
    expect(step(true)).toBeGreaterThan(0);
    expect(phase()).toBe("steady");
    // The step of the new pass was its first.
    for (let n = 2; n <= 510; n++) {
      const level = step();
      if (n >= 4) expect(level, `step ${n}`).toBe(1);
    }
  });

  it("a second blink starts with its lit half too", () => {
    const { step } = overRules();
    for (let n = 1; n <= 1000; n++) step(n === 1);
    for (let n = 1; n <= 510; n++) {
      const level = step(n === 1);
      if (n >= 4) expect(level, `step ${n}`).toBe(1);
    }
  });

  it("without the targets it stays dark, and in attract it waits for its turn whatever the rules say", () => {
    const without = new LampTracker(new FakeLights(), new FakeRules());
    run(without, 30);
    expect(without.level(LAMP_SPINNER, 1)).toBe(0);
    const { rules, targets, lamps } = makeRig();
    targets.spinner = "steady";
    run(lamps, 30);
    expect(lamps.level(LAMP_SPINNER, 1)).toBe(1);
    rules.state = "game-over";
    run(lamps, LAMP_FADE_OUT_STEPS);
    for (let n = LAMP_FADE_OUT_STEPS; n < CHASE.indexOf(LAMP_SPINNER) * 18; n++) {
      expect(lamps.level(LAMP_SPINNER, 1), `step ${n}`).toBe(0);
      lamps.update();
    }
  });
});

describe("the orbit arrows: their lenses (09-10, 09 D-21)", () => {
  const elements = new PlanckWorld({ table: TABLE_SPEC }).getElements();
  const arrowOf = (lamp: number, of: typeof elements = elements) =>
    buildLampShapes(of).filter((s) => s.lamp === lamp);

  it("are two filled hooks in the orbits' green, below lines 740 and 741", () => {
    for (const [lamp, cx] of [
      [LAMP_ORBIT_740, 0.35],
      [LAMP_ORBIT_741, 2.55],
    ] as const) {
      const [arrow, ...more] = arrowOf(lamp);
      expect(more).toEqual([]);
      if (!arrow) throw new Error(`no arrow ${lamp}`);
      expect([arrow.style, arrow.closed, arrow.elementDrawn]).toEqual(["fill", true, false]);
      expect([arrow.lit, arrow.unlit]).toEqual([ORBIT_LIT, ORBIT_UNLIT]);
      expect(arrow.cx).toBeCloseTo(cx, 12);
      expect(arrow.cy).toBeCloseTo(2.17, 12);
      expect([arrow.haloRadius, arrow.haloHalfSpan]).toEqual([0.18, 0]);
      expect(arrow.haloCy).toBeCloseTo(2.13, 12);
      // Its place (09-UI-SPEC, "Where everything stands").
      expect(Math.min(...arrow.ys)).toBeCloseTo(2.0, 12);
      expect(Math.max(...arrow.ys)).toBeCloseTo(2.29, 12);
    }
  });

  it("go up and bend toward the middle: stem, quarter bend, head (09-UI-SPEC, 4. Orbit lanes)", () => {
    const [left] = arrowOf(LAMP_ORBIT_740);
    if (!left) throw new Error("no left arrow");
    const at = Array.from(left.xs, (x, i) => [x - left.cx, (left.ys[i] ?? NaN) - left.cy] as const);
    const near = (x: number, y: number): boolean =>
      at.some(([px, py]) => Math.hypot(px - x, py - y) < 1e-9);
    // The stem, 0.044 wide around x -0.075, from y 0.12 up to -0.02.
    for (const x of [-0.097, -0.053]) for (const y of [0.12, -0.02]) expect(near(x, y)).toBe(true);
    // The bend: radius 0.09 around (0.015, -0.02), 0.044 wide. Its edges stray by less than 1 mm.
    const bend = at.filter(([x, y]) => x < 0.0149 && y < -0.0201);
    expect(bend.length).toBeGreaterThanOrEqual(10);
    for (const [x, y] of bend) {
      expect(Math.abs(Math.hypot(x - 0.015, y + 0.02) - 0.09)).toBeCloseTo(0.022, 9);
    }
    // The head, 0.12 tall, from x 0.03 to its tip.
    expect(near(0.03, -0.17) && near(0.03, -0.05) && near(0.115, -0.11)).toBe(true);
    expect(Math.max(...at.map(([x]) => x))).toBeCloseTo(0.115, 12);

    // The right one is its mirror.
    const [right] = arrowOf(LAMP_ORBIT_741);
    if (!right) throw new Error("no right arrow");
    expect(right.xs).toHaveLength(left.xs.length);
    left.xs.forEach((x, i) => {
      expect((right.xs[i] ?? NaN) - right.cx).toBeCloseTo(left.cx - x, 12);
      expect((right.ys[i] ?? NaN) - right.cy).toBeCloseTo((left.ys[i] ?? NaN) - left.cy, 12);
    });
  });

  it("the right one keeps clear of the bolt above it, and the bolt of the plate", () => {
    const bolt = arrowOf(LAMP_SPINNER)[0];
    const arrow = arrowOf(LAMP_ORBIT_741)[0];
    if (!bolt || !arrow) throw new Error("a lens is missing");
    expect(Math.min(...arrow.ys) - Math.max(...bolt.ys)).toBeCloseTo(0.05, 9);
    // The plate lies flat 0.07 to either side of y 1.6.
    expect(Math.min(...bolt.ys) - 1.67).toBeCloseTo(0.04, 9);
  });

  it("move with their lines, and a table without an orbit line has none", () => {
    const moved = elements.map((e) =>
      e.kind === "orbit"
        ? { ...e, vertices: e.vertices.map((v) => ({ x: v.x + 0.1, y: v.y + 1 })) }
        : e,
    );
    for (const [lamp, cx] of [
      [LAMP_ORBIT_740, 0.45],
      [LAMP_ORBIT_741, 2.65],
    ] as const) {
      expect(arrowOf(lamp, moved)[0]?.cx).toBeCloseTo(cx, 12);
      expect(arrowOf(lamp, moved)[0]?.cy).toBeCloseTo(3.17, 12);
      expect(
        arrowOf(
          lamp,
          elements.filter((e) => e.kind !== "orbit"),
        ),
      ).toEqual([]);
    }
  });

  it("an award shows in the middle of the glow, and only orbit lines have such a place", () => {
    for (const e of elements) {
      const glow = orbitGlowCenter(e);
      const arrow = arrowOf(e.id === 740 ? LAMP_ORBIT_740 : LAMP_ORBIT_741)[0];
      if (e.kind !== "orbit") expect(glow).toBeNull();
      else expect(glow).toEqual({ x: arrow?.cx, y: arrow?.haloCy });
    }
  });
});

describe("the orbit arrows: their light (09-10, ORB-01, 09-UI-SPEC, Lamp Contract)", () => {
  const ARROWS = [LAMP_ORBIT_740, LAMP_ORBIT_741] as const;
  const arrows = (lamps: LampTracker): number[] => ARROWS.map((lamp) => lamps.level(lamp, 1));

  it("both follow the rule, steady, with the usual fades", () => {
    const { targets, lamps } = makeRig();
    run(lamps, 50);
    expect(arrows(lamps)).toEqual([0, 0]);
    targets.orbitLit = true;
    for (let n = 1; n <= 300; n++) {
      lamps.update();
      const level = Math.min(1, n / LAMP_FADE_IN_STEPS);
      expect(arrows(lamps)).toEqual([level, level]);
    }
    targets.orbitLit = false;
    run(lamps, LAMP_FADE_OUT_STEPS - 1);
    for (const level of arrows(lamps)) expect(level).toBeGreaterThan(0);
    lamps.update();
    expect(arrows(lamps)).toEqual([0, 0]);
  });

  it.each([
    [740, 0],
    [741, 1],
  ] as const)(
    "after orbit %i pays, that arrow stays on for 60 steps and the other goes out at once",
    (id, paid) => {
      const { targets, lamps } = makeRig();
      targets.orbitLit = true;
      run(lamps, 10);
      targets.pay(id);
      for (let n = 1; n <= LAMP_AWARD_HOLD_STEPS; n++) {
        lamps.update();
        expect(arrows(lamps)[paid], `step ${n}`).toBe(1);
        const other = arrows(lamps)[1 - paid];
        if (n >= LAMP_FADE_OUT_STEPS) expect(other, `step ${n}`).toBe(0);
        else expect(other, `step ${n}`).toBeLessThan(1);
      }
      lamps.update();
      expect(arrows(lamps)[paid]).toBeLessThan(1);
      run(lamps, LAMP_FADE_OUT_STEPS);
      expect(arrows(lamps)).toEqual([0, 0]);
    },
  );

  it("after the hold the arrow follows the rule: with a new bat touch it stays on", () => {
    const { targets, lamps } = makeRig();
    targets.orbitLit = true;
    run(lamps, 10);
    targets.pay(741);
    run(lamps, 30);
    targets.orbitLit = true;
    for (let n = 0; n < 200; n++) {
      lamps.update();
      expect(arrows(lamps)[1]).toBe(1);
    }
    expect(arrows(lamps)).toEqual([1, 1]);
  });

  it("a second award within the hold starts it anew on its own lane", () => {
    const { targets, lamps } = makeRig();
    targets.pay(740);
    run(lamps, 40);
    targets.pay(741);
    run(lamps, LAMP_AWARD_HOLD_STEPS);
    expect(arrows(lamps)).toEqual([0, 1]);
    lamps.update();
    expect(arrows(lamps)[1]).toBeLessThan(1);
  });

  it.each([
    { name: "a lost ball", state: "bonus", onPlunger: false, holdLeft: 0 },
    { name: "a tilt", state: "tilted", onPlunger: false, holdLeft: 0 },
    { name: "the ball on the plunger", state: "playing", onPlunger: true, holdLeft: 0 },
    { name: "a catch in the saucer (09-19)", state: "playing", onPlunger: false, holdLeft: 120 },
  ] as const)("$name ends the hold at once, for good", ({ state, onPlunger, holdLeft }) => {
    const { rules, targets, lamps } = makeRig();
    targets.pay(740);
    run(lamps, 10);
    expect(arrows(lamps)).toEqual([1, 0]);
    rules.state = state;
    rules.onPlunger = onPlunger;
    targets.holdLeft = holdLeft;
    lamps.update();
    expect(arrows(lamps)[0]).toBeLessThan(1);
    rules.state = "playing";
    rules.onPlunger = false;
    targets.holdLeft = 0;
    run(lamps, LAMP_FADE_OUT_STEPS - 1);
    expect(arrows(lamps)).toEqual([0, 0]);
  });

  it("an orbit paid before the lamps were built holds nothing, and without the targets they stay dark", () => {
    const targets = new FakeTargets();
    targets.pay(740);
    const late = new LampTracker(new FakeLights(), new FakeRules(), targets);
    run(late, 10);
    expect(arrows(late)).toEqual([0, 0]);
    const without = new LampTracker(new FakeLights(), new FakeRules());
    run(without, 10);
    expect(arrows(without)).toEqual([0, 0]);
  });
});

describe("the saucer's ring: its lens (09-19, 09 D-21, D-23, 09-UI-SPEC, 5. Saucer)", () => {
  const elements = resolve(TABLE_SPEC);
  const ringOf = (of: typeof elements) => buildLampShapes(of).filter((s) => s.lamp === LAMP_SAUCER);
  const R = BALL_RADIUS_M;

  it("is a closed blue ring around element 750, from 1.4 to 1.7 ball radii, with a glow of 2.2 that grows to 3", () => {
    const [ring, ...more] = ringOf(elements);
    expect(more).toEqual([]);
    if (!ring) throw new Error("no ring");
    expect([ring.style, ring.closed, ring.elementDrawn]).toEqual(["stroke", true, false]);
    expect([ring.lit, ring.unlit, ring.baked]).toEqual([SAUCER_LIT, SAUCER_UNLIT, true]);
    const [first, last] = [
      ring.lensRadius - ring.lineWidth / 2,
      ring.lensRadius + ring.lineWidth / 2,
    ];
    expect(first).toBeCloseTo(1.4 * R, 12);
    expect(last).toBeCloseTo(1.7 * R, 12);
    expect(ring.xs).toHaveLength(48);
    ring.xs.forEach((x, i) => {
      expect(Math.hypot(x - 1.45, (ring.ys[i] ?? NaN) - 4.6)).toBeCloseTo(1.55 * R, 12);
    });
    expect([ring.cx, ring.cy, ring.haloCy, ring.haloHalfSpan]).toEqual([1.45, 4.6, 4.6, 0]);
    expect(ring.haloRadius).toBeCloseTo(2.2 * R, 12);
    expect(ring.haloSwellRadius).toBeCloseTo(3 * R, 12);
  });

  it("moves with its element, whatever radius that catches in, and a table without a saucer has none", () => {
    const moved = resolve(
      TABLE_SPEC.map((el) =>
        el.kind === "saucer" ? { ...el, center: { x: 1.3, y: 4.35 }, radius: 0.1 } : el,
      ),
    );
    const [ring] = ringOf(moved);
    expect([ring?.cx, ring?.cy]).toEqual([1.3, 4.35]);
    expect(ring?.lensRadius).toBe(ringOf(elements)[0]?.lensRadius);
    expect(ringOf(elements.filter((e) => e.kind !== "saucer"))).toEqual([]);
  });
});

describe("the saucer's ring: its light (09-19, SCOOP-01, D-16, D-19, 09-UI-SPEC, Lamp Contract)", () => {
  const ring = (lamps: LampTracker, alpha = 1): number => lamps.level(LAMP_SAUCER, alpha);

  /** One whole hold, as the rules count it. Calls `seen` after each step with the steps left. */
  function hold({ targets, lamps }: Rig, seen: (left: number) => void): void {
    for (let left = SAUCER_HOLD_STEPS; left >= 0; left--) {
      targets.holdLeft = left;
      lamps.update();
      seen(left);
    }
  }

  it("is steady while playing, and dark while tilted, in the bonus and without the targets", () => {
    const { rules, lamps } = makeRig();
    run(lamps, LAMP_FADE_IN_STEPS);
    for (let n = 0; n < 300; n++) {
      expect(ring(lamps)).toBe(1);
      lamps.update();
    }
    for (const state of ["tilted", "bonus"] as const) {
      rules.state = "playing";
      run(lamps, 10);
      rules.state = state;
      run(lamps, LAMP_FADE_OUT_STEPS - 1);
      expect(ring(lamps), state).toBeGreaterThan(0);
      lamps.update();
      expect(ring(lamps), state).toBe(0);
    }
    const without = new LampTracker(new FakeLights(), new FakeRules());
    run(without, 30);
    expect([ring(without), without.saucerSwell(1)]).toEqual([0, 0]);
  });

  it.each(["playing", "tilted"] as const)(
    "%s: a held ball takes it to 0.3 at the usual speed, and over the last 60 steps it climbs in one straight line to 1.0 on the eject step, never falling (09-UI-SPEC acceptance 13)",
    (state) => {
      const rig = makeRig();
      const { rules, lamps } = rig;
      rules.state = state;
      run(lamps, 30);
      const start = state === "playing" ? 1 : 0;
      expect(ring(lamps)).toBe(start);
      let last = 0;
      hold(rig, (left) => {
        const n = SAUCER_HOLD_STEPS - left + 1;
        const want =
          left > SAUCER_WARN_STEPS
            ? start === 1
              ? Math.max(0.3, 1 - n / LAMP_FADE_OUT_STEPS)
              : Math.min(0.3, n / LAMP_FADE_IN_STEPS)
            : 1 - (0.7 * left) / SAUCER_WARN_STEPS;
        expect(ring(lamps), `${left} left`).toBeCloseTo(want, 5);
        if (left >= SAUCER_WARN_STEPS) {
          if (n > 20) expect(lamps.saucerSwell(1)).toBe(0);
          last = ring(lamps);
          return;
        }
        // Between the steps too: what a 144 Hz screen shows.
        for (const alpha of [0, 0.25, 0.5, 0.75, 1]) {
          expect(ring(lamps, alpha), `${left} left at ${alpha}`).toBeGreaterThanOrEqual(last);
          last = ring(lamps, alpha);
          const grown = 1 - (left + 1 - alpha) / SAUCER_WARN_STEPS;
          expect(lamps.saucerSwell(alpha)).toBeCloseTo(grown, 12);
        }
      });
      expect(ring(lamps)).toBe(1);
      expect(lamps.saucerSwell(1)).toBe(1);
      // The ball is out: lit again at once, or dark at the usual speed. The glow goes back with it.
      for (let n = 1; n <= LAMP_FADE_OUT_STEPS; n++) {
        lamps.update();
        const left = Math.max(0, 1 - n / LAMP_FADE_OUT_STEPS);
        expect(ring(lamps)).toBeCloseTo(state === "playing" ? 1 : left, 5);
        expect(lamps.saucerSwell(1)).toBeCloseTo(left, 12);
      }
      expect([ring(lamps), lamps.saucerSwell(1)]).toEqual([start, 0]);
    },
  );

  it("a tilt during the hold changes nothing until the ball is out (D-19)", () => {
    for (const tiltAt of [115, 60, 1]) {
      const plain = makeRig();
      const tilted = makeRig();
      for (const { lamps } of [plain, tilted]) run(lamps, 10);
      const path: number[] = [];
      hold(plain, () => path.push(ring(plain.lamps)));
      hold(tilted, (left) => {
        expect(ring(tilted.lamps), `${left} left`).toBe(path[SAUCER_HOLD_STEPS - left]);
        if (left === tiltAt) tilted.rules.state = "tilted";
      });
      run(tilted.lamps, LAMP_FADE_OUT_STEPS);
      expect(ring(tilted.lamps)).toBe(0);
    }
  });

  it("another ball caught on the eject step is held like the first one", () => {
    const rig = makeRig();
    run(rig.lamps, 10);
    for (let left = SAUCER_HOLD_STEPS; left > 0; left--) {
      rig.targets.holdLeft = left;
      rig.lamps.update();
    }
    hold(rig, (left) => {
      if (left === SAUCER_HOLD_STEPS) expect(ring(rig.lamps)).toBe(1);
      else if (left > SAUCER_WARN_STEPS && left < 100) expect(ring(rig.lamps)).toBeCloseTo(0.3, 5);
    });
    expect(ring(rig.lamps)).toBe(1);
  });
});

describe("no lamp comes on more than twice a second in a blink or in the chase (09-UI-SPEC acceptance 12)", () => {
  /** Steps at which each lamp began to rise, over `n` updates. */
  function risesOf(lamps: LampTracker, n: number): number[][] {
    const rises: number[][] = Array.from({ length: LAMP_COUNT }, () => []);
    const before = levels(lamps);
    const rising = before.map(() => false);
    for (let i = 0; i < n; i++) {
      lamps.update();
      levels(lamps).forEach((level, lamp) => {
        const up = level > (before[lamp] ?? 0);
        if (up && !rising[lamp]) rises[lamp]?.push(i);
        rising[lamp] = up;
        before[lamp] = level;
      });
    }
    return rises;
  }

  function closest(rises: readonly number[]): number {
    let least = Infinity;
    for (let i = 1; i < rises.length; i++) {
      least = Math.min(least, (rises[i] ?? NaN) - (rises[i - 1] ?? NaN));
    }
    return least;
  }

  it("every lamp of the chase comes on once per lap of 162 steps", () => {
    const { rules, lamps } = makeRig();
    rules.state = "game-over";
    const rises = risesOf(lamps, 1200);
    for (let lamp = 0; lamp < LAMP_COUNT; lamp++) {
      const inChase = (CHASE as readonly number[]).includes(lamp);
      expect(rises[lamp]?.length, `lamp ${lamp}`)[inChase ? "toBeGreaterThan" : "toBe"](
        inChase ? 5 : 0,
      );
      if (inChase) expect(closest(rises[lamp] ?? []), `lamp ${lamp}`).toBe(162);
    }
  });

  it("the saucer's ring rises once per hold, with a ball in it time after time", () => {
    for (const state of ["playing", "tilted"] as const) {
      const { rules, targets, lamps } = makeRig();
      rules.state = state;
      run(lamps, 30);
      const rises: number[] = [];
      let [before, rising] = [lamps.level(LAMP_SAUCER, 1), false];
      for (let n = 0; n < 8 * 130; n++) {
        // Held for 120 steps, then out for 10: more often than any ball can come back.
        targets.holdLeft = Math.max(0, SAUCER_HOLD_STEPS - (n % 130));
        lamps.update();
        const level = lamps.level(LAMP_SAUCER, 1);
        if (level > before && !rising) rises.push(n);
        rising = level > before;
        before = level;
      }
      expect(rises.length).toBeGreaterThanOrEqual(8);
      expect(closest(rises), state).toBeGreaterThanOrEqual(LAMP_BLINK_PERIOD_STEPS);
    }
  });

  it("every lamp that blinks comes on once per 60 steps", () => {
    const { rules, targets, lamps } = makeRig();
    rules.phase = "frozen";
    rules.litLane = 401;
    rules.saveLamp = "blink";
    targets.spinner = "blink";
    const rises = risesOf(lamps, 1200);
    for (const lamp of [LAMP_SKILL_401, LAMP_SAVE, LAMP_SPINNER]) {
      expect(rises[lamp]?.length, `lamp ${lamp}`).toBeGreaterThan(10);
      expect(closest(rises[lamp] ?? []), `lamp ${lamp}`).toBe(LAMP_BLINK_PERIOD_STEPS);
    }
  });
});

/**
 * A whole game with its lamps. `step` is one fixed step in the order of main.ts. The contracts of
 * Phases 6 to 10 are about one ball: its orbit arrows, and a saucer that starts missions. So the
 * rules of the lock are off, or two fallen targets would light the lock and a catch keep the ball.
 * With `lockRules: true` the lamps read them too.
 */
function makeGame(options: ComposeOptions = {}) {
  const world = new PlanckWorld();
  const game = composeGame(world, { lockRules: false, ...options });
  const lamps = new LampTracker(
    game.reactive,
    game.session,
    game.targets,
    game.missions,
    game.lockRules ? game.multiball : null,
  );
  /** Called at the end of every step, whoever plays it. */
  const onStep: (() => void)[] = [];
  /** The player's setting, which may change at any time. */
  const motion = { reduced: false };
  const step = (
    keys: { start?: boolean; nudgeLeft?: boolean } = {},
    bats: Partial<typeof NO_FLIPPER_EDGES> = {},
    plunger: Partial<typeof NO_PLUNGER_EDGES> = {},
    held = false,
  ): void => {
    game.beforeStep({ ...NO_FLIPPER_EDGES, ...bats }, { ...NO_PLUNGER_EDGES, ...plunger }, held, {
      ...NO_GAME_EDGES,
      ...keys,
    });
    world.step(FIXED_DT);
    game.afterStep();
    lamps.update(motion.reduced);
    for (const look of onStep) look();
  };
  const steps = (n: number): void => {
    for (let i = 0; i < n; i++) step();
  };
  const until = (done: () => boolean): void => {
    for (let i = 0; !done(); i++) {
      if (i > 2400) throw new Error("not done after 2400 steps");
      step();
    }
  };
  /** Nudge until the table tilts. */
  const tilt = (): void => {
    while (game.session.getState() === "playing") {
      step({ nudgeLeft: true });
      steps(NUDGE_COOLDOWN_STEPS - 1);
    }
    expect(game.session.getState()).toBe("tilted");
  };
  /** Let the world report one contact of the ball with the right bat in the next step. */
  const touchBat = (): void => {
    const bat: CollisionEvent = {
      type: "ball-flipper",
      ballId: game.session.activeBallId,
      elementKind: "flipper",
      elementId: game.rightFlipperId,
      point: { x: 0, y: 0 },
      center: { x: 0, y: 0 },
      normalImpulse: 1,
    };
    vi.spyOn(world, "drainEvents").mockReturnValueOnce([bat]);
    step();
  };
  const ball = () => {
    const b = world.getBalls().find(({ id }) => id === game.session.activeBallId);
    if (!b) throw new Error("no ball in play");
    return b;
  };
  return {
    world,
    game,
    session: game.session,
    lamps,
    motion,
    onStep,
    step,
    steps,
    until,
    tilt,
    touchBat,
    ball,
  };
}

describe("bolt, arrows and saucer ring in every state of a real game (09-UI-SPEC acceptance 9)", () => {
  /** In the left inlane, above its sensor at y 4.6. */
  const ABOVE_INLANE = { x: 0.3, y: 4.3 };
  /** Just above the left bat at rest. */
  const ABOVE_BAT = { x: 1.0, y: 5.2 };
  /** Above the upper left bumper, a little beside its middle. */
  const bumper = resolve(TABLE_SPEC).find((e) => e.id === 200)?.circle;
  const ABOVE_BUMPER = {
    x: (bumper?.center.x ?? NaN) + 0.02,
    y: (bumper?.center.y ?? NaN) - 0.6,
  };
  const NO_SAVE = { session: { ballSaveSteps: 0 } };
  /** In the open center, 0.3 m above the middle of the saucer. */
  const ABOVE_CUP = { x: 1.45, y: 4.3 };
  /** Let the ball fall into the saucer, and the ring go down to its level. */
  const intoTheCup = (g: Game): void => {
    g.until(() => g.game.targets.isHolding());
    g.steps(LAMP_FADE_OUT_STEPS);
  };

  type Game = ReturnType<typeof makeGame>;
  interface Row {
    readonly state: string;
    readonly options?: ComposeOptions;
    /** The row is left out at a ball smaller than the one that ships. */
    readonly notForSmallBalls?: boolean;
    /** Play until the lamps show the state. */
    readonly play: (g: Game) => void;
    readonly bolt: 0 | 1;
    readonly arrows: 0 | 1;
    readonly ring: 0 | 0.3 | 1;
  }

  const ROWS: readonly Row[] = [
    {
      state: "plunger, new ball",
      play: (g) => g.steps(300),
      bolt: 0,
      arrows: 0,
      ring: 1,
    },
    {
      state: "launch, up to the first switch",
      play: (g) => {
        g.steps(120);
        g.step({}, {}, { press: true }, true);
        for (let i = 0; i < 60; i++) g.step({}, {}, {}, true);
        g.step({}, {}, { release: true });
        g.until(() => g.ball().y < 1.2);
      },
      bolt: 0,
      arrows: 0,
      ring: 1,
    },
    {
      state: "play, before a bat touches the ball",
      options: { spawn: { x: 1.45, y: 3.9 } },
      play: (g) => g.steps(20),
      bolt: 0,
      arrows: 0,
      ring: 1,
    },
    {
      state: "after a bat",
      options: { spawn: ABOVE_BAT },
      play: (g) => {
        g.until(() => g.game.targets.isOrbitLit());
        g.steps(3);
      },
      bolt: 0,
      arrows: 1,
      ring: 1,
    },
    {
      state: "after an inlane, before a bat",
      options: { spawn: ABOVE_INLANE },
      play: (g) => {
        g.until(() => g.session.isInlaneScored(500));
        g.steps(3);
      },
      bolt: 1,
      arrows: 0,
      ring: 1,
    },
    {
      state: "after an inlane and a bat",
      options: { spawn: ABOVE_INLANE },
      play: (g) => {
        g.until(() => g.session.isInlaneScored(500) && g.game.targets.isOrbitLit());
        g.steps(3);
      },
      bolt: 1,
      arrows: 1,
      ring: 1,
    },
    {
      state: "after a bat and then a bumper",
      options: { spawn: ABOVE_BUMPER },
      play: (g) => {
        g.touchBat();
        g.steps(3);
        expect(g.lamps.level(LAMP_ORBIT_740, 1)).toBe(1);
        g.until(() => g.session.getScore() > 0);
        g.steps(LAMP_FADE_OUT_STEPS - 1);
      },
      bolt: 0,
      arrows: 0,
      ring: 1,
    },
    {
      state: "tilted, after an inlane and a bat",
      options: { spawn: ABOVE_INLANE },
      play: (g) => {
        g.until(() => g.session.isInlaneScored(500) && g.game.targets.isOrbitLit());
        g.tilt();
      },
      bolt: 0,
      arrows: 0,
      ring: 0,
    },
    {
      state: "bonus",
      options: { spawn: ABOVE_INLANE, ...NO_SAVE },
      play: (g) => {
        g.until(() => g.session.isInlaneScored(500) && g.game.targets.isOrbitLit());
        g.until(() => g.session.getState() === "bonus");
        g.steps(LAMP_FADE_OUT_STEPS);
        expect(g.session.getState()).toBe("bonus");
      },
      bolt: 0,
      arrows: 0,
      ring: 0,
    },
    {
      state: "the next ball",
      options: { spawn: ABOVE_INLANE, ...NO_SAVE },
      play: (g) => {
        g.until(() => g.session.isInlaneScored(500) && g.game.targets.isOrbitLit());
        g.until(() => g.session.getState() === "bonus");
        g.until(() => g.session.getState() === "playing");
        g.steps(LAMP_FADE_IN_STEPS);
      },
      bolt: 0,
      arrows: 0,
      ring: 1,
    },
    {
      // The one exception to "off on the plunger" (09-08): the ball save brings the same ball
      // back, a turn still pays 1,000 (D-10), and the bolt says so. The bat touch is gone.
      state: "the same ball, back after a save",
      // A 0.09 m ball takes longer to drain, so its light blinks by then. It holds at 0.12 m
      // (R2-IN-06).
      notForSmallBalls: true,
      options: { spawn: ABOVE_INLANE },
      play: (g) => {
        g.until(() => g.session.getReserveCount() > 0);
        expect(g.game.targets.getSpinnerLampPhase()).toBe("steady");
        // The arrows fade within 15 steps. The ball passes the inlane again only later.
        g.steps(LAMP_FADE_OUT_STEPS);
      },
      bolt: 1,
      arrows: 0,
      ring: 1,
    },
    {
      state: "held, with a lit spinner, after a bat",
      options: { spawn: ABOVE_CUP },
      play: (g) => {
        g.touchBat();
        // What an inlane does.
        g.game.targets.onSwitch("lane", 500, NO_BALL);
        g.steps(4);
        expect(g.lamps.level(LAMP_ORBIT_740, 1)).toBe(1);
        intoTheCup(g);
      },
      bolt: 1,
      arrows: 0,
      ring: 0.3,
    },
    {
      state: "tilted and held",
      options: { spawn: ABOVE_CUP },
      play: (g) => {
        g.game.targets.onSwitch("lane", 500, NO_BALL);
        g.world.holdBall(g.session.activeBallId, ABOVE_CUP.x, ABOVE_CUP.y);
        g.tilt();
        expect(g.lamps.level(LAMP_SAUCER, 1), "tilted and empty").toBe(0);
        g.world.releaseBall(g.session.activeBallId, 0, 0);
        intoTheCup(g);
        expect(g.session.getState()).toBe("tilted");
      },
      bolt: 0,
      arrows: 0,
      ring: 0.3,
    },
    {
      state: "played on after the eject",
      options: { spawn: ABOVE_CUP },
      play: (g) => {
        intoTheCup(g);
        g.until(() => !g.game.targets.isHolding());
        g.steps(LAMP_FADE_OUT_STEPS);
      },
      bolt: 0,
      arrows: 0,
      ring: 1,
    },
  ];

  const rows = ROWS.filter((row) => BALL_RADIUS_M >= 0.1 || !row.notForSmallBalls);
  if (rows.length < ROWS.length) {
    console.log(`lamps: the row after a save is left out at a ball of ${BALL_RADIUS_M} m`);
  }

  it.each(rows)("$state: bolt $bolt, arrows $arrows, ring $ring", (row) => {
    const { options, play, bolt, arrows, ring } = row;
    const g = makeGame(options);
    g.step({ start: true });
    play(g);
    expect(
      [LAMP_SPINNER, LAMP_ORBIT_740, LAMP_ORBIT_741].map((lamp) => g.lamps.level(lamp, 1)),
    ).toEqual([bolt, arrows, arrows]);
    expect(g.lamps.level(LAMP_SAUCER, 1)).toBeCloseTo(ring, 5);
  });

  it("a real hold: 1.0 on the eject step and never falling before it, also after a tilt, then dark (09-UI-SPEC acceptance 13)", () => {
    for (const tilt of [false, true]) {
      const g = makeGame({ spawn: ABOVE_CUP });
      g.step({ start: true });
      // Three nudges are spent before the catch, so that one more tilts within the hold.
      g.world.holdBall(g.session.activeBallId, ABOVE_CUP.x, ABOVE_CUP.y);
      for (let i = 0; i < 3; i++) {
        g.step({ nudgeLeft: true });
        g.steps(NUDGE_COOLDOWN_STEPS);
      }
      g.world.releaseBall(g.session.activeBallId, 0, 1);
      intoTheCup(g);
      g.step({ nudgeLeft: tilt });
      expect(g.session.getState()).toBe(tilt ? "tilted" : "playing");
      g.until(() => g.game.targets.getHoldLeft() === SAUCER_WARN_STEPS);
      let last = g.lamps.level(LAMP_SAUCER, 1);
      expect(last).toBeCloseTo(0.3, 5);
      for (let n = 1; n <= SAUCER_WARN_STEPS; n++) {
        g.step();
        expect(g.game.targets.isHolding()).toBe(n < SAUCER_WARN_STEPS);
        const level = g.lamps.level(LAMP_SAUCER, 1);
        expect(level).toBeGreaterThan(last);
        last = level;
      }
      expect(last).toBe(1);
      g.steps(LAMP_FADE_OUT_STEPS);
      expect(g.lamps.level(LAMP_SAUCER, 1)).toBe(tilt ? 0 : 1);
    }
  });

  it("attract: each only in its turn of the chase, before the first game", () => {
    const g = makeGame();
    const lit = new Map<number, number>();
    for (let n = 0; n < 2 * CHASE.length * 18; n++) {
      g.step();
      expect(g.session.getState()).toBe("game-over");
      for (const lamp of [LAMP_SPINNER, LAMP_ORBIT_740, LAMP_ORBIT_741, LAMP_SAUCER]) {
        if (g.lamps.level(lamp, 1) === 1) lit.set(lamp, (lit.get(lamp) ?? 0) + 1);
      }
    }
    // Full for 15 of the 18 steps of each turn: a lamp needs 4 steps to come on.
    expect([...lit].sort((a, b) => a[0] - b[0])).toEqual([
      [LAMP_SPINNER, 30],
      [LAMP_ORBIT_740, 30],
      [LAMP_ORBIT_741, 30],
      [LAMP_SAUCER, 30],
    ]);
  });

  it("the launch and play rows are what they say: no bat touch, and the ball in the field", () => {
    const launch = ROWS[1];
    if (!launch) throw new Error("no launch row");
    const g = makeGame(launch.options);
    g.step({ start: true });
    launch.play(g);
    expect(g.session.getScore()).toBe(0);
    expect(g.ball().y).toBeLessThan(1.2);
    expect(g.session.getState()).toBe("playing");
  });
});

describe("the arrows are lit exactly when an upward pass pays (09-UI-SPEC acceptance 10)", () => {
  const ARROWS = [
    { id: 740, lamp: LAMP_ORBIT_740 },
    { id: 741, lamp: LAMP_ORBIT_741 },
  ] as const;

  /** The orbit lines as they stand on the table: y, and the x range (m). */
  const LINES = ARROWS.map(({ id }) => {
    const path = resolve(TABLE_SPEC).find((e) => e.id === id)?.vertices ?? [];
    const xs = path.map((p) => p.x);
    return { y: path[0]?.y ?? NaN, minX: Math.min(...xs), maxX: Math.max(...xs) };
  });

  interface Seen {
    steps: number;
    litSteps: number;
    held: number;
    /** Upward passes of a live ball in play, by whether they paid. */
    paid: number;
    unpaid: number;
    tilts: number;
    games: number;
    /** Balls the saucer caught, whose ring is checked on every step too (09-19). */
    catches: number;
  }

  /** Play a seeded game for `steps` steps, and check both arrows after each one. */
  function play(seed: number, steps: number): Seen {
    const g = makeGame();
    const rng = mulberry32(seed);
    const seen: Seen = {
      steps,
      litSteps: 0,
      held: 0,
      paid: 0,
      unpaid: 0,
      tilts: 0,
      games: 0,
      catches: 0,
    };
    const { targets, session } = { targets: g.game.targets, session: g.session };
    /** Steps left until each bat goes down again, and until the plunger is let go. */
    const batUp = [0, 0];
    let charge = 0;
    let nudges = 0;
    let last = { id: -1, x: 0, y: 0 };
    let orbits = 0;
    let holdLeft = 0;
    let holdLamp = -1;
    let before = ARROWS.map(() => 0);
    let couldPay = false;
    let ringBefore = 0;
    let holdBefore = 0;
    for (let n = 0; n < steps; n++) {
      const state = session.getState();
      const b = g.world.getBalls().find(({ id }) => id === session.activeBallId);
      const keys = { start: false, nudgeLeft: false };
      if (state === "game-over" && n % 200 === 0) {
        keys.start = true;
        seen.games++;
      }
      // Now and then the player loses patience and tilts the table.
      if (nudges === 0 && state === "playing" && rng() < 0.0003) nudges = 6;
      if (nudges > 0 && n % (NUDGE_COOLDOWN_STEPS + 1) === 0) {
        keys.nudgeLeft = true;
        nudges--;
      }
      const bats = { leftPress: false, leftRelease: false, rightPress: false, rightRelease: false };
      for (const side of [0, 1] as const) {
        const near = b && b.y > 5.0 && b.vy >= 0 && (side === 0 ? b.x < 1.45 : b.x >= 1.45);
        if (batUp[side] === 0 && near && b.x > 0.6 && b.x < 2.3 && rng() < 0.12) {
          batUp[side] = 24;
          if (side === 0) bats.leftPress = true;
          else bats.rightPress = true;
        } else if ((batUp[side] ?? 0) > 0) {
          batUp[side] = (batUp[side] ?? 0) - 1;
          if (batUp[side] === 0) {
            if (side === 0) bats.leftRelease = true;
            else bats.rightRelease = true;
          }
        }
      }
      const plunger = { press: false, release: false, cancel: false };
      if (charge > 0) {
        charge--;
        if (charge === 0) plunger.release = true;
      } else if (b && b.y > PLUNGER_ZONE.minY && b.x > PLUNGER_ZONE.minX && Math.abs(b.vy) < 0.05) {
        charge = 60 + Math.floor(rng() * 60);
        plunger.press = true;
      }
      const wasLive = state === "playing";
      g.step(keys, bats, plunger, charge > 0);

      // What the UI contract says about this step. `couldPay` is the rule before the step.
      const paidNow = targets.getOrbitCount() > orbits;
      if (paidNow) {
        holdLeft = LAMP_AWARD_HOLD_STEPS;
        holdLamp = targets.getLastOrbitId() === 740 ? LAMP_ORBIT_740 : LAMP_ORBIT_741;
      }
      orbits = targets.getOrbitCount();
      if (session.getState() !== "playing" || session.isBallOnPlunger()) holdLeft = 0;
      const lit = targets.isOrbitLit();
      if (lit) seen.litSteps++;
      const after = ARROWS.map(({ lamp }, i) => {
        const level = g.lamps.level(lamp, 1);
        const on = lit || (holdLeft > 0 && holdLamp === lamp);
        if (!lit && on) seen.held++;
        const was = before[i] ?? 0;
        const label = `seed ${seed}, step ${n}, lamp ${lamp}`;
        // On: rising or full. Off: falling or dark. In attract the chase has them.
        if (session.getState() !== "game-over") {
          if (on) expect(level > was || level === 1, `${label} is on`).toBe(true);
          else expect(level < was || level === 0, `${label} is off`).toBe(true);
        }
        return level;
      });
      // The saucer's ring: lit while a catch pays, on its own path while a ball lies in it.
      const ring = g.lamps.level(LAMP_SAUCER, 1);
      const left = targets.getHoldLeft();
      const label = `seed ${seed}, step ${n}, ring`;
      if (left > 0 && left <= SAUCER_WARN_STEPS) {
        expect(ring, label).toBeCloseTo(1 - (0.7 * left) / SAUCER_WARN_STEPS, 5);
      } else if (left > 0) {
        expect(ring < ringBefore || Math.abs(ring - 0.3) < 1e-5 || ringBefore < 0.3, label).toBe(
          true,
        );
      } else if (holdBefore > 0) expect(ring, `${label} on the eject`).toBe(1);
      else if (session.getState() === "playing")
        expect(ring > ringBefore || ring === 1, label).toBe(true);
      else if (session.getState() !== "game-over") {
        expect(ring < ringBefore || ring === 0, label).toBe(true);
      }
      ringBefore = ring;
      holdBefore = left;
      seen.catches = targets.getCatchCount();
      // The ball itself, seen without the rules: what an upward pass really paid.
      const now = g.world.getBalls().find(({ id }) => id === session.activeBallId);
      if (now && now.id === last.id && wasLive) {
        LINES.forEach((line, i) => {
          if (!(last.y > line.y && now.y <= line.y)) return;
          const x = last.x + ((last.y - line.y) / (last.y - now.y)) * (now.x - last.x);
          if (x < line.minX || x > line.maxX) return;
          expect(paidNow, `seed ${seed}, step ${n}, line ${i}`).toBe(couldPay);
          if (paidNow) seen.paid++;
          else seen.unpaid++;
        });
      }
      last = now ? { id: now.id, x: now.x, y: now.y } : { id: -1, x: 0, y: 0 };
      couldPay = lit;
      if (wasLive && session.getState() === "tilted") {
        seen.tilts++;
        expect(lit).toBe(false);
      }
      before = after;
      if (holdLeft > 0) holdLeft--;
    }
    return seen;
  }

  // Seed 3 since the hold of a mission start: game 1 now has a single unpaid pass (10-03).
  it.each([2, 3])(
    "on every step of seeded game %i, apart from the 60 steps after an award",
    (seed) => {
      const seen = play(seed, 24_000);
      console.info(`[lamps] seed ${seed}: ${JSON.stringify(seen)}`);
      // Without these the check above would say nothing.
      expect(seen.litSteps).toBeGreaterThan(1000);
      expect(seen.held).toBeGreaterThan(100);
      expect(seen.paid).toBeGreaterThan(1);
      expect(seen.unpaid).toBeGreaterThan(1);
      expect(seen.tilts).toBeGreaterThan(0);
      expect(seen.catches).toBeGreaterThan(2);
    },
    60_000,
  );
});

/** The goal lamps in the order of their numbers, each with its place (10-UI-SPEC, "Goal lamps"). */
const GOALS = [
  { name: "bumpers", lamp: LAMP_GOAL_BUMPERS, x: 1.45, y: 2.8 },
  { name: "spinner", lamp: LAMP_GOAL_SPINNER, x: 2.55, y: 1.3 },
  { name: "drop bank", lamp: LAMP_GOAL_BANK, x: 0.24, y: 2.51 },
  { name: "left orbit", lamp: LAMP_GOAL_ORBIT_740, x: 0.35, y: 1.6 },
  { name: "right orbit", lamp: LAMP_GOAL_ORBIT_741, x: 2.55, y: 2.5 },
  { name: "saucer", lamp: LAMP_GOAL_SAUCER, x: 1.45, y: 4.15 },
] as const;
const GOAL_LAMPS: readonly number[] = GOALS.map(({ lamp }) => lamp);

describe("the goal lamps: their lenses (10-06, 10 D-15, 10-UI-SPEC, Goal lamps)", () => {
  const elements = new PlanckWorld({ table: TABLE_SPEC }).getElements();
  type Elements = typeof elements;
  const goalsOf = (of: Elements) => buildLampShapes(of).filter((s) => GOAL_LAMPS.includes(s.lamp));

  it("are lamps 13 to 18 behind the old ones, which keep their numbers", () => {
    expect(GOAL_LAMPS).toEqual([13, 14, 15, 16, 17, 18]);
    const shapes = buildLampShapes(elements);
    expect(shapes).toHaveLength(26);
    expect(shapes.map((s) => s.lamp).sort((a, b) => a - b)).toEqual(
      Array.from({ length: LAMP_COUNT }, (_, i) => i),
    );
  });

  it.each(GOALS)("$name: a hollow diamond around ($x, $y)", ({ lamp, x, y }) => {
    const goal = goalsOf(elements).find((s) => s.lamp === lamp);
    if (!goal) throw new Error("no lamp");
    expect([goal.style, goal.closed, goal.elementDrawn]).toEqual(["stroke", true, false]);
    expect([goal.lit, goal.unlit]).toEqual([GOAL_LIT, undefined]);
    expect([goal.lineWidth, goal.haloRadius, goal.haloHalfSpan]).toEqual([0.045, 0.17, 0]);
    expect(goal.haloSwellRadius).toBeUndefined();
    expect([goal.cx, goal.cy, goal.haloCy]).toEqual([
      expect.closeTo(x, 9),
      expect.closeTo(y, 9),
      expect.closeTo(y, 9),
    ]);
    const corners = Array.from(goal.xs, (px, i) => [px, goal.ys[i]]);
    expect(corners).toEqual(
      [
        [x, y - 0.12],
        [x + 0.1, y],
        [x, y + 0.12],
        [x - 0.1, y],
      ].map((p) => p.map((v) => expect.closeTo(v, 9) as number)),
    );
  });

  it("no center is a copied number: with the elements moved by 0.1 m the lamps move too", () => {
    for (const [dx, dy] of [
      [0.1, 0],
      [0, 0.1],
    ] as const) {
      const by = (p: { x: number; y: number }) => ({ x: p.x + dx, y: p.y + dy });
      const moved: Elements = elements.map((e) => ({
        ...e,
        vertices: e.vertices.map(by),
        circle: e.circle && { ...e.circle, center: by(e.circle.center) },
      }));
      const before = goalsOf(elements);
      const after = goalsOf(moved);
      expect(after).toHaveLength(6);
      after.forEach((goal, i) => {
        expect(goal.cx - (before[i]?.cx ?? NaN), `lamp ${goal.lamp}`).toBeCloseTo(dx, 9);
        expect(goal.cy - (before[i]?.cy ?? NaN), `lamp ${goal.lamp}`).toBeCloseTo(dy, 9);
      });
    }
  });

  it.each([
    { off: "bumpers", ids: [200, 201, 202], lamp: LAMP_GOAL_BUMPERS },
    { off: "spinner", ids: [730], lamp: LAMP_GOAL_SPINNER },
    { off: "middle target", ids: [721], lamp: LAMP_GOAL_BANK },
    { off: "left orbit line", ids: [740], lamp: LAMP_GOAL_ORBIT_740 },
    { off: "right orbit line", ids: [741], lamp: LAMP_GOAL_ORBIT_741 },
  ])("without the $off its lamp is missing and the others stay", ({ ids, lamp }) => {
    const left = goalsOf(elements.filter((e) => !ids.includes(e.id)));
    expect(left.map((s) => s.lamp)).toEqual(GOAL_LAMPS.filter((l) => l !== lamp));
  });

  it("without a saucer there is none at all, so the table of v1.1 has none", () => {
    expect(goalsOf(elements.filter((e) => e.kind !== "saucer"))).toEqual([]);
    const v11 = new PlanckWorld({ table: V11_TABLE_SPEC }).getElements();
    expect(v11.some((e) => e.kind === "bumper")).toBe(true);
    expect(goalsOf(v11)).toEqual([]);
  });
});

describe("the suns of the lock and the rays of the jackpot (11-08, 11-UI-SPEC, Lamp Contract, Shapes)", () => {
  const elements = new PlanckWorld({ table: TABLE_SPEC }).getElements();
  type Elements = typeof elements;
  const DAWN = [LAMP_LOCK_LEFT, LAMP_LOCK_RIGHT, LAMP_JACKPOT];
  const dawnOf = (of: Elements) => buildLampShapes(of).filter((s) => DAWN.includes(s.lamp));
  const shapeOf = (lamp: number, of: Elements = elements) => {
    const [shape, ...more] = dawnOf(of).filter((s) => s.lamp === lamp);
    if (!shape || more.length > 0) throw new Error(`not one lamp ${lamp}`);
    return shape;
  };
  /** The points of each piece, from the center of the lamp (m). */
  const piecesOf = ({ xs, ys, pieceStarts = [0], cx, cy }: ReturnType<typeof shapeOf>) =>
    pieceStarts.map((from, i) =>
      Array.from(xs.subarray(from, pieceStarts[i + 1]), (x, k): [number, number] => [
        x - cx,
        (ys[from + k] ?? NaN) - cy,
      ]),
    );
  const close = (points: readonly (readonly number[])[]) =>
    points.map((p) => p.map((v) => expect.closeTo(v, 9) as number));

  it("are lamps 19 to 21, behind the goals, and the only ones in the color of the dawn", () => {
    expect(DAWN).toEqual([19, 20, 21]);
    const shapes = buildLampShapes(elements);
    expect(shapes.slice(19, 22).map((s) => s.lamp)).toEqual(DAWN);
    expect(shapes.filter((s) => s.lit === DAWN_LIT).map((s) => s.lamp)).toEqual(DAWN);
    for (const s of dawnOf(elements)) {
      // Dark, nothing of them is there, not even a lens.
      expect([s.unlit, s.elementDrawn, s.baked, s.noHotSpot]).toEqual([
        undefined,
        false,
        true,
        true,
      ]);
      expect([s.haloHalfSpan, s.haloSwellRadius, s.haloCy]).toEqual([0, undefined, s.cy]);
    }
  });

  it("stand around the cup, wherever it is, and without a saucer there is none", () => {
    for (const [x, y] of [
      [1.45, 4.6],
      [1.3, 4.35],
    ] as const) {
      const moved = resolve(
        TABLE_SPEC.map((el) => (el.kind === "saucer" ? { ...el, center: { x, y } } : el)),
      );
      expect(dawnOf(moved).map((s) => [s.cx, s.cy])).toEqual(
        close([
          [x - 0.285, y - 0.62],
          [x + 0.285, y - 0.62],
          [x, y],
        ]),
      );
    }
    expect(dawnOf(elements.filter((e) => e.kind !== "saucer"))).toEqual([]);
    expect(dawnOf(new PlanckWorld({ table: V11_TABLE_SPEC }).getElements())).toEqual([]);
  });

  it.each([LAMP_LOCK_LEFT, LAMP_LOCK_RIGHT])(
    "sun %i: a half disc of 0.09 m, flat side down, over two bars, with a glow of 0.15 m",
    (lamp) => {
      const sun = shapeOf(lamp);
      expect([sun.style, sun.closed, sun.haloRadius, sun.strokes]).toEqual([
        "fill",
        true,
        0.15,
        undefined,
      ]);
      const [disc = [], ...bars] = piecesOf(sun);
      expect(disc.length).toBeGreaterThan(16);
      for (const [x, y] of disc) {
        expect(Math.hypot(x, y - 0.004)).toBeCloseTo(0.09, 9);
        expect(y).toBeLessThan(0.004 + 1e-9);
      }
      expect([disc[0], disc.at(-1)]).toEqual(
        close([
          [-0.09, 0.004],
          [0.09, 0.004],
        ]),
      );
      const bar = (half: number, top: number, bottom: number) =>
        close([
          [-half, top],
          [half, top],
          [half, bottom],
          [-half, bottom],
        ]);
      expect(bars).toEqual([bar(0.08, 0.024, 0.046), bar(0.05, 0.066, 0.088)]);
    },
  );

  it("the rays: six lines from 0.33 to 0.45 m around the cup, with a white core over a glow of two wider strokes and no halo", () => {
    const rays = shapeOf(LAMP_JACKPOT);
    expect([rays.style, rays.closed, rays.lineWidth, rays.haloRadius]).toEqual([
      "stroke",
      false,
      0.05,
      0,
    ]);
    const pieces = piecesOf(rays);
    expect(pieces).toHaveLength(6);
    [30, 90, 150, 210, 270, 330].forEach((degrees, i) => {
      const t = (degrees * Math.PI) / 180;
      expect(pieces[i], `${degrees} degrees`).toEqual(
        close([0.33, 0.45].map((r) => [r * Math.sin(t), -r * Math.cos(t)])),
      );
    });
    expect(rays.strokes).toEqual([
      { width: 0.15, alpha: 0.14, color: DAWN_LIT },
      { width: 0.1, alpha: 0.22, color: DAWN_LIT },
      { width: 0.05, alpha: 1, color: DAWN_LIT },
      { width: 0.018, alpha: 0.8, color: "#ffffff" },
    ]);
  });
});

/** The stars of First Light, each with the diamond at its place. */
const STARS = [
  { name: "left orbit", lamp: LAMP_FIRST_ORBIT_740, goal: LAMP_GOAL_ORBIT_740, x: 0.35, y: 1.6 },
  { name: "right orbit", lamp: LAMP_FIRST_ORBIT_741, goal: LAMP_GOAL_ORBIT_741, x: 2.55, y: 2.5 },
  { name: "drop bank", lamp: LAMP_FIRST_BANK, goal: LAMP_GOAL_BANK, x: 0.24, y: 2.51 },
  { name: "saucer", lamp: LAMP_FIRST_SAUCER, goal: LAMP_GOAL_SAUCER, x: 1.45, y: 4.15 },
] as const;

/** The places at which a star and a diamond both have a target above 0: there may be none. */
function bothAtOnePlace(lamps: LampTracker): string[] {
  const { target } = lamps as unknown as { target: Float32Array };
  const wanted = (lamp: number): boolean => (target[lamp] ?? NaN) > 0;
  return STARS.filter(({ lamp, goal }) => wanted(lamp) && wanted(goal)).map(({ name }) => name);
}

describe("the stars of First Light: their lenses (12-09, 12 D-20, D-21, 12-UI-SPEC, The star)", () => {
  const elements = new PlanckWorld({ table: TABLE_SPEC }).getElements();
  type Elements = typeof elements;
  const lampsOf = STARS.map(({ lamp }): number => lamp);
  const starsOf = (of: Elements) => buildLampShapes(of).filter((s) => lampsOf.includes(s.lamp));

  it("are lamps 22 to 25, the last ones, and the only ones in the first gold; the table has no new part (12 D-33)", () => {
    expect(lampsOf).toEqual([22, 23, 24, 25]);
    const shapes = buildLampShapes(elements);
    expect(shapes.slice(-4).map((s) => s.lamp)).toEqual(lampsOf);
    expect(shapes.filter((s) => s.lit === FIRST_LIT).map((s) => s.lamp)).toEqual(lampsOf);
    expect(TABLE_SPEC).toHaveLength(32);
  });

  it.each(STARS)(
    "$name: a full star with five points around ($x, $y), where its diamond stands",
    ({ lamp, goal, x, y }) => {
      const star = starsOf(elements).find((s) => s.lamp === lamp);
      const diamond = buildLampShapes(elements).find((s) => s.lamp === goal);
      if (!star || !diamond) throw new Error("no lamp");
      expect([star.style, star.closed, star.baked, star.elementDrawn, star.noHotSpot]).toEqual([
        "fill",
        true,
        true,
        false,
        true,
      ]);
      // Dark it is not there, not even a lens.
      expect([star.lit, star.unlit]).toEqual([FIRST_LIT, undefined]);
      expect([star.haloRadius, star.haloHalfSpan, star.haloSwellRadius]).toEqual([
        0.17,
        0,
        undefined,
      ]);
      expect([star.strokes, star.pieceStarts]).toEqual([undefined, undefined]);
      expect([star.cx, star.cy]).toEqual([diamond.cx, diamond.cy]);
      expect([star.cx, star.cy, star.haloCy]).toEqual([
        expect.closeTo(x, 9),
        expect.closeTo(y, 9),
        expect.closeTo(y, 9),
      ]);
      expect(star.xs).toHaveLength(10);
      for (let i = 0; i < 10; i++) {
        // Outer and inner points in turn, clockwise, the first one straight up.
        const [r, t] = [i % 2 === 0 ? 0.14 : 0.058, (i * Math.PI) / 5];
        expect((star.xs[i] ?? NaN) - star.cx, `x of point ${i}`).toBeCloseTo(r * Math.sin(t), 9);
        expect((star.ys[i] ?? NaN) - star.cy, `y of point ${i}`).toBeCloseTo(-r * Math.cos(t), 9);
      }
    },
  );

  it("no center is a copied number: with the elements moved by 0.1 m the stars move too", () => {
    const by = (p: Vec2) => ({ x: p.x + 0.1, y: p.y - 0.1 });
    const moved: Elements = elements.map((e) => ({
      ...e,
      vertices: e.vertices.map(by),
      circle: e.circle && { ...e.circle, center: by(e.circle.center) },
    }));
    expect(starsOf(moved).map((s) => [s.lamp, s.cx, s.cy])).toEqual(
      STARS.map(({ lamp, x, y }) => [lamp, expect.closeTo(x + 0.1, 9), expect.closeTo(y - 0.1, 9)]),
    );
  });

  it("a star whose element is missing is missing too, and without a saucer there is none", () => {
    for (const [id, gone] of [
      [740, LAMP_FIRST_ORBIT_740],
      [741, LAMP_FIRST_ORBIT_741],
      [721, LAMP_FIRST_BANK],
    ] as const) {
      const left = starsOf(elements.filter((e) => e.id !== id)).map((s) => s.lamp);
      expect(left, `without ${id}`).toEqual(lampsOf.filter((lamp) => lamp !== gone));
    }
    expect(starsOf(elements.filter((e) => e.kind !== "saucer"))).toEqual([]);
  });
});

/** Level of a lamp that blinks from dark, `t` steps after its first lit one. */
function blinkLevel(t: number): number {
  const at = t % 60;
  return at < 30 ? Math.min(1, (at + 1) / 4) : Math.max(0, 1 - (at - 29) / 15);
}

type MissionGame = ReturnType<typeof makeMissionGame>;

/** A game with the plays of a mission. The ball rests where the test puts it. */
function makeMissionGame(options: ComposeOptions = {}, start = true) {
  const g = makeGame({ session: { ballSaveSteps: 0 }, ...options });
  const { world, session, lamps } = g;
  const { missions, targets } = g.game;
  const CUP = RESERVED_SPACE.saucer.center;
  /** One step in which the world reports `events` alone, each made by a ball of its own or `ballId`. */
  const stepWith = (
    ...events: (Pick<CollisionEvent, "elementKind" | "elementId"> & { ballId?: BallId })[]
  ): void => {
    vi.spyOn(world, "drainEvents").mockReturnValueOnce(
      events.map((e) => ({
        type: e.elementKind === "flipper" ? "ball-flipper" : "ball-wall",
        ballId: e.elementKind === "drain" ? session.activeBallId : 999,
        ...e,
        point: { x: 0.07, y: 2.51 },
        center: { x: 0.07 + BALL_RADIUS_M, y: 2.51 },
        normalImpulse: 5 * ballMass(BALL_RADIUS_M),
      })),
    );
    g.step();
  };
  const park = (): void => {
    const { id, x, y } = g.ball();
    world.holdBall(id, x, y);
  };
  /** Up to the step before the ball falls into the cup. */
  const aboveCup = (): void => {
    for (const y of [3.5, CUP.y - SAUCER_RADIUS_M - 0.01]) {
      world.holdBall(session.activeBallId, CUP.x, y);
      g.step();
    }
    world.releaseBall(session.activeBallId, 0, 2);
  };
  /** The step of a catch. */
  const catchBall = (): void => {
    aboveCup();
    g.step();
    expect(targets.isHolding()).toBe(true);
  };
  /** Past the eject, and then the ball stands still. */
  const sendOff = (): void => {
    g.until(() => !targets.isHolding());
    g.steps(40);
    park();
  };
  /** Complete the next `count` missions by the hook of the rules, between two steps. */
  const runQueue = (count: number): void => {
    for (let n = 0; n < count; n++) {
      session.onSwitch("saucer", 750);
      const mission = MISSIONS[missions.getMission()];
      if (!mission) throw new Error("no mission started");
      for (let i = 0; i < mission.goal; i++) session.onSwitch(mission.counts, 0);
    }
  };
  /** All but the last hit of the running mission, by the same hook. */
  const almostFinish = (): void => {
    const mission = MISSIONS[missions.getMission()];
    if (!mission) throw new Error("no mission runs");
    while (missions.getProgress() < mission.goal - 1) session.onSwitch(mission.counts, 0);
  };
  const drain = (): void => stepWith({ elementKind: "drain", elementId: 600 });
  const goalLevels = (): number[] => GOAL_LAMPS.map((lamp) => lamps.level(lamp, 1));
  /**
   * Play `n` steps and check every goal lamp on each: `on` blink, and the last step was the
   * `t0`-th of that blink, counted from 0. All others go out and stay dark. `each` plays a step.
   */
  const follow = (
    on: readonly number[],
    n: number,
    { t0 = 0, each = () => g.step() }: { t0?: number; each?: (n: number) => void } = {},
  ): void => {
    let before = goalLevels();
    // Collected and not expected one by one: for a whole mission that would be 30,000 expects,
    // which took over 5 s on a busy computer.
    const wrong: string[] = [];
    for (let i = 1; i <= n; i++) {
      each(i);
      const now = goalLevels();
      GOAL_LAMPS.forEach((lamp, k) => {
        const [was, is] = [before[k] ?? NaN, now[k] ?? NaN];
        const right = on.includes(lamp)
          ? Math.abs(is - blinkLevel(t0 + i)) < 5e-6
          : i < 15
            ? is <= was
            : is === 0;
        if (!right && wrong.length < 20) wrong.push(`lamp ${lamp}, ${i} steps on: ${was}, ${is}`);
      });
      before = now;
    }
    expect(wrong).toEqual([]);
  };
  /** The last step was the first one of a blink of `on`. */
  const beginsNow = (on: readonly number[]): void => {
    for (const lamp of on) expect(lamps.level(lamp, 1), `lamp ${lamp}`).toBeCloseTo(0.25, 5);
  };
  if (start) g.step({ start: true });
  return {
    ...g,
    missions,
    targets,
    stepWith,
    park,
    aboveCup,
    catchBall,
    sendOff,
    runQueue,
    almostFinish,
    drain,
    follow,
    beginsNow,
  };
}

const MISSION_GOALS = [
  { name: "coils", mission: 0, goal: [LAMP_GOAL_BUMPERS] },
  { name: "dynamo", mission: 1, goal: [LAMP_GOAL_SPINNER] },
  { name: "shutters", mission: 2, goal: [LAMP_GOAL_BANK] },
  { name: "cable", mission: 3, goal: [LAMP_GOAL_ORBIT_740, LAMP_GOAL_ORBIT_741] },
] as const;
const SAUCER = [LAMP_GOAL_SAUCER];

describe("the goal lamps in every state of a real game (10-UI-SPEC acceptance 12, 10 D-16)", () => {
  /** A game in which `mission` was started by the last step. */
  const started = (mission: number, options: ComposeOptions = {}): MissionGame => {
    const g = makeMissionGame(options);
    g.runQueue(mission);
    g.catchBall();
    expect(g.missions.getMission()).toBe(mission);
    return g;
  };

  it("no mission: the saucer's blinks from the serve on, on the plunger, at the launch and in play", () => {
    const g = makeMissionGame();
    g.beginsNow(SAUCER);
    g.follow(SAUCER, 480, {
      each: (n) => {
        if (n < 120) g.step();
        else if (n === 120) g.step({}, {}, { press: true }, true);
        else if (n < 180) g.step({}, {}, {}, true);
        else g.step({}, {}, { release: n === 180 });
      },
    });
    expect(g.session.getState()).toBe("playing");
    expect(g.ball().y).toBeLessThan(4);
  });

  it.each(MISSION_GOALS)(
    "$name: its goal blinks from the catch on, through the hold and in play, and the saucer's goes out",
    ({ mission, goal }) => {
      const g = started(mission);
      g.beginsNow(goal);
      let held = 0;
      g.follow(goal, 420, {
        each: (n) => {
          if (n === 200) g.park();
          g.step();
          if (g.targets.isHolding()) held++;
        },
      });
      expect(held).toBe(179);
      expect(g.missions.getMission()).toBe(mission);
    },
  );

  it("shutters: also while the bank is down", () => {
    const g = makeMissionGame();
    g.runQueue(2);
    for (const elementId of [720, 721]) g.stepWith({ elementKind: "target", elementId });
    g.catchBall();
    let down = 0;
    g.follow([LAMP_GOAL_BANK], 420, {
      each: (n) => {
        if (n === 200) g.park();
        // The last one that stands: one of the two hits the mission asks for.
        if (n === 230) g.stepWith({ elementKind: "target", elementId: 722 });
        else g.step();
        if ([720, 721, 722].every((t) => !g.targets.isTargetUp(t))) down++;
      },
    });
    expect(down).toBeGreaterThan(60);
    expect([g.missions.getMission(), g.missions.getProgress()]).toEqual([2, 1]);
  });

  it("a ball save brings the ball to the plunger: the goal blinks on in step", () => {
    const g = started(0, { session: { ballSaveSteps: 100_000 } });
    g.sendOff();
    const t0 = 180 + 40;
    g.follow([LAMP_GOAL_BUMPERS], 300, { t0, each: (n) => (n === 25 ? g.drain() : g.step()) });
    expect([g.session.getReserveCount(), g.missions.getMission()]).toEqual([1, 0]);
    expect(g.session.isBallOnPlunger()).toBe(true);
  });

  it("the blink keeps its pace to the end of the grace, and a time-out starts the saucer's on its step", () => {
    const g = started(3);
    g.sendOff();
    const left = g.missions.getStepsLeft() + 240;
    const goal = [LAMP_GOAL_ORBIT_740, LAMP_GOAL_ORBIT_741];
    g.follow(goal, left - 1, { t0: 220 });
    expect(g.missions.isInGrace()).toBe(true);
    // The last step of the grace: the orbits go out, and the saucer's begins.
    g.follow(SAUCER, 300, { t0: -1 });
    expect(g.missions.getTimeOutCount()).toBe(1);
  });

  it.each([
    { name: "the next mission", done: 0, from: [LAMP_GOAL_BUMPERS], to: [LAMP_GOAL_SPINNER] },
    {
      name: "the same mission again",
      done: 3,
      from: [LAMP_GOAL_ORBIT_740, LAMP_GOAL_ORBIT_741],
      to: [LAMP_GOAL_ORBIT_740, LAMP_GOAL_ORBIT_741],
    },
  ])("a catch in the grace starts $name with its lit half on that step", ({ done, from, to }) => {
    const g = started(done);
    g.sendOff();
    g.steps(g.missions.getStepsLeft());
    expect(g.missions.isInGrace()).toBe(true);
    // Into a dark half of the old blink, so that the new one can be seen to start.
    const dark = (): boolean => from.every((lamp) => g.lamps.level(lamp, 1) === 0);
    g.until(() => !dark());
    g.until(dark);
    g.aboveCup();
    expect(dark()).toBe(true);
    const starts = g.missions.getStartCount();
    g.follow(to, 200, { t0: -1 });
    expect(g.missions.getStartCount()).toBe(starts + 1);
    expect(g.missions.getTimeOutCount()).toBe(0);
  });

  it.each([true, false])(
    "a lost ball, with a mission %s: dark in the tally, and the saucer's begins with the serve",
    (runs) => {
      const g = runs ? started(0) : makeMissionGame();
      if (runs) g.sendOff();
      g.drain();
      expect(g.session.getState()).toBe("bonus");
      g.follow([], 55);
      expect(g.session.getState()).toBe("bonus");
      g.until(() => g.session.getState() === "playing");
      g.beginsNow(SAUCER);
      g.follow(SAUCER, 130);
    },
  );

  it("a tilt puts them out until the next serve", () => {
    const g = started(1);
    g.sendOff();
    g.tilt();
    g.follow([], 100);
    g.drain();
    g.follow([], 30);
    g.until(() => g.session.getState() === "playing");
    g.beginsNow(SAUCER);
  });

  it("game over and attract: none, before the first game and after one", () => {
    const g = makeMissionGame({}, false);
    g.follow([], 400);
    g.step({ start: true });
    g.beginsNow(SAUCER);
    for (let ball = 1; ball <= 3; ball++) {
      g.drain();
      g.until(() => g.session.getState() !== "bonus");
    }
    expect(g.session.getState()).toBe("game-over");
    g.follow([], 400);
    // A new game right away: the goal is there again from its first step.
    g.step({ start: true });
    g.follow(SAUCER, 100);
  });

  it("with the mission rules off none blinks, also after a catch", () => {
    const g = makeMissionGame({ missionRules: false });
    g.follow([], 150);
    g.catchBall();
    g.follow([], 150);
    expect([g.game.missionRules, g.session.getState()]).toEqual([false, "playing"]);
  });
});

function goalRig() {
  const rules = new FakeRules();
  const lights = new FakeLights();
  const targets = new FakeTargets();
  const missions = new FakeMissions();
  return {
    rules,
    lights,
    targets,
    missions,
    lamps: new LampTracker(lights, rules, targets, missions),
  };
}

describe("the goal blink on its own (10-UI-SPEC, When they blink)", () => {
  it("at 2 Hz and never faster, whatever goal follows another within a mission's clock", () => {
    const { missions, lamps } = goalRig();
    for (const mission of [NO_MISSION, 0, 1, 2, 3]) {
      if (mission !== NO_MISSION) missions.start(mission);
      const lit = new Set<number>();
      const rises = new Map<number, number[]>();
      let before = levels(lamps);
      let rising = before.map(() => false);
      for (let n = 0; n < 600; n++) {
        lamps.update();
        const now = levels(lamps);
        const up = now.map((level, lamp) => level > (before[lamp] ?? 0));
        for (const lamp of GOAL_LAMPS) {
          if (!up[lamp] || rising[lamp]) continue;
          lit.add(lamp);
          rises.set(lamp, [...(rises.get(lamp) ?? []), n]);
        }
        [before, rising] = [now, up];
      }
      const goal = MISSION_GOALS.find((g) => g.mission === mission)?.goal ?? SAUCER;
      expect([...lit]).toEqual(goal);
      for (const at of rises.values())
        expect(at).toEqual([0, 60, 120, 180, 240, 300, 360, 420, 480, 540]);
    }
  });

  it("without the missions, and with rank 0, no goal lamp comes on", () => {
    const without = new LampTracker(new FakeLights(), new FakeRules(), new FakeTargets());
    const { missions, lamps } = goalRig();
    missions.rank = 0;
    for (let n = 0; n < 130; n++) {
      without.update();
      lamps.update();
      for (const lamp of GOAL_LAMPS) {
        expect([without.level(lamp, 1), lamps.level(lamp, 1)]).toEqual([0, 0]);
      }
    }
  });
});

/** The lap of a completed mission (10-UI-SPEC, "Payoff: the lamp sweep"). */
const SWEEP = [
  LAMP_INLANE_500,
  LAMP_GOAL_BANK,
  LAMP_ORBIT_740,
  LAMP_GOAL_ORBIT_740,
  LAMP_ROLLOVER_400,
  LAMP_SKILL_400,
  LAMP_ROLLOVER_401,
  LAMP_SKILL_401,
  LAMP_SKILL_402,
  LAMP_ROLLOVER_402,
  LAMP_GOAL_SPINNER,
  LAMP_SPINNER,
  LAMP_ORBIT_741,
  LAMP_GOAL_ORBIT_741,
  LAMP_INLANE_501,
  LAMP_SAVE,
  LAMP_GOAL_BUMPERS,
  LAMP_SAUCER,
  LAMP_GOAL_SAUCER,
];
/** Level of the `k`-th lamp of the lap, `t` steps after the completion, with no other light. */
function sweepLevel(k: number, t: number): number {
  const at = t - 6 * k;
  if (at < 0) return 0;
  return at < 12 ? Math.min(1, (at + 1) / 4) : Math.max(0, 1 - (at - 11) / 15);
}

describe("the lap of light after a completion (10 D-22, D-23)", () => {
  it("goes once over 19 of the 26 lamps, 0 to 18: the next one every 6 steps, 12 steps long, 120 in all", () => {
    expect(LAMP_SWEEP_ORDER).toEqual(SWEEP);
    // The suns, the rays and the stars, 19 to 25, have no turn in it (11-UI-SPEC, "The sunrise").
    expect([...LAMP_SWEEP_ORDER].sort((a, b) => a - b)).toEqual(
      Array.from({ length: LAMP_COUNT - 7 }, (_, i) => i),
    );
    expect([LAMP_SWEEP_STEP_STEPS, LAMP_SWEEP_ON_STEPS, LAMP_SWEEP_STEPS]).toEqual([6, 12, 120]);
  });

  it("with nothing else lit each of its 19 lamps rises exactly once, in its turn, the other 7 never, and 135 steps after the start all are dark", () => {
    const { rules, missions, lamps } = goalRig();
    rules.state = "bonus";
    run(lamps, 40);
    missions.complete(0);
    const rises = Array.from({ length: LAMP_COUNT }, () => 0);
    let [before, rising] = [levels(lamps), levels(lamps).map(() => false)];
    let [most, brightest] = [0, 0];
    for (let t = 0; t < 400; t++) {
      lamps.update();
      const now = levels(lamps);
      SWEEP.forEach((lamp, k) => {
        expect(now[lamp], `lamp ${lamp}, step ${t}`).toBeCloseTo(sweepLevel(k, t), 5);
      });
      const up = now.map((level, lamp) => level > (before[lamp] ?? 0));
      up.forEach((is, lamp) => {
        if (is && !rising[lamp]) rises[lamp] = (rises[lamp] ?? 0) + 1;
      });
      [before, rising] = [now, up];
      brightest = Math.max(brightest, now.filter((level) => level > 0.7).length);
      most = Math.max(most, now.filter((level) => level > 0).length);
      if (t === 133) expect(Math.max(...now)).toBeGreaterThan(0);
      if (t >= 134) expect(Math.max(...now), `step ${t}`).toBe(0);
    }
    expect(rises).toEqual(rises.map((_, lamp) => (SWEEP.some((l) => l === lamp) ? 1 : 0)));
    // Two or three are bright at a time, and it is a light that moves, not a flash of the table.
    expect(brightest).toBeLessThanOrEqual(3);
    expect(most).toBeLessThanOrEqual(5);
  });

  it("only adds light, but for a light that the limit holds back: on every step a lamp is at least as bright as without the lap, whatever else it shows", () => {
    const random = mulberry32(1006);
    const swept = goalRig();
    const plain = goalRig();
    const both = [swept, plain];
    const { rises, look } = watchRises(swept.lamps);
    let [added, held, heldBack] = [0, 0, 0];
    // Collected and not expected one by one: 78,000 expects took over 5 s on a busy computer.
    const darker: string[] = [];
    for (let n = 0; n < 6000; n++) {
      if (random() < 0.05) {
        const [lane, id] = [400 + Math.floor(random() * 3), 500 + Math.floor(random() * 2)];
        const phase = (["off", "steady", "blink"] as const)[Math.floor(random() * 3)] ?? "off";
        const state = random() < 0.8 ? "playing" : "bonus";
        const [bolt, lit, holdLeft] = [random() < 0.5, random() < 0.5, random() < 0.3 ? 120 : 0];
        for (const { rules, lights, targets } of both) {
          rules.state = state;
          rules.phase = lit ? "frozen" : "rotating";
          rules.litLane = lane;
          rules.saveLamp = phase;
          targets.spinner = bolt ? phase : "off";
          targets.orbitLit = lit;
          if (targets.holdLeft === 0) targets.holdLeft = holdLeft;
          for (const [set, key] of [
            [lights.lit, lane],
            [rules.inlanes, id],
          ] as const) {
            if (!set.delete(key)) set.add(key);
          }
        }
      }
      for (const { targets } of both) if (targets.holdLeft > 0) targets.holdLeft--;
      if (n % 150 === 20) swept.missions.complete(0);
      for (const { lamps } of both) lamps.update();
      look(n);
      for (const lamp of SWEEP) {
        if (GOAL_LAMPS.includes(lamp)) continue; // the lap holds the saucer's goal back
        const [a, b] = [swept.lamps.level(lamp, 1), plain.lamps.level(lamp, 1)];
        // The lap can use up the third time that a later light of the lamp wanted (12 D-26). That
        // light is missing until the second is over, and its fade after that.
        const thirdLast = rises[lamp]?.at(-3) ?? -Infinity;
        if (a < b && n - thirdLast < 120 + LAMP_FADE_OUT_STEPS) heldBack++;
        else if (!(a >= b)) darker.push(`lamp ${lamp}, step ${n}`);
        if (a > b) added++;
        if (a > b && lamp === LAMP_SAUCER && swept.targets.isHolding()) held++;
      }
    }
    expect(darker).toEqual([]);
    // 1,080 of the 78,000 levels, in a game that switches its lights once in 20 steps.
    expect(heldBack).toBeGreaterThan(500);
    expect(heldBack).toBeLessThan(2000);
    expect(added).toBeGreaterThan(2000);
    expect(held, "in the ring of a held ball too").toBeGreaterThan(20);
  });

  it("also while the ring of a held ball climbs to its eject", () => {
    const { targets, missions, lamps } = goalRig();
    targets.holdLeft = 150;
    run(lamps, 30);
    missions.complete(0);
    const turn = SWEEP.indexOf(LAMP_SAUCER);
    for (let t = 0; t < 150; t++) {
      targets.holdLeft = 150 - t;
      lamps.update();
      const climb = 0.3 + 0.7 * Math.max(0, 1 - targets.holdLeft / SAUCER_WARN_STEPS);
      const want = Math.max(climb, sweepLevel(turn, t));
      expect(lamps.level(LAMP_SAUCER, 1), `step ${t}`).toBeGreaterThanOrEqual(want - 1e-6);
    }
  });

  it("no lamp comes on more than three times in any second, however it blinks beside the lap", () => {
    // The blink is at most twice a second and the lap adds one: the limit of WCAG 2.3.1.
    let most = 0;
    for (let offset = 0; offset < 60; offset++) {
      const { rules, targets, missions, lamps } = goalRig();
      missions.start(0);
      rules.phase = "frozen";
      rules.litLane = 401;
      rules.saveLamp = "blink";
      targets.spinner = "blink";
      run(lamps, 200 + offset);
      const rises = SWEEP.map((): number[] => []);
      let [before, rising] = [levels(lamps), SWEEP.map(() => true)];
      for (let t = -10; t < 360; t++) {
        if (t === 0) missions.complete(0);
        lamps.update();
        const now = levels(lamps);
        const up = now.map((level, lamp) => level > (before[lamp] ?? 0));
        up.forEach((is, lamp) => {
          if (is && !rising[lamp]) rises[lamp]?.push(t);
        });
        [before, rising] = [now, up];
      }
      for (const at of rises) {
        for (const t of at) most = Math.max(most, at.filter((u) => u >= t && u < t + 120).length);
      }
    }
    expect(most).toBe(3);
  });

  it("a mission completed before the lamps were built starts no lap", () => {
    const missions = new FakeMissions();
    missions.complete(2);
    const rules = new FakeRules();
    rules.state = "bonus";
    const lamps = new LampTracker(new FakeLights(), rules, new FakeTargets(), missions);
    run(lamps, 60);
    expect(Math.max(...levels(lamps))).toBe(0);
  });

  it("reduced motion set or taken back in the middle shows the other form from its current step", () => {
    const goal = [LAMP_GOAL_ORBIT_740, LAMP_GOAL_ORBIT_741];
    const { rules, missions, lamps } = goalRig();
    rules.state = "bonus";
    missions.complete(3);
    for (let t = 0; t < 30; t++) lamps.update(false);
    for (let t = 30; t < 60; t++) lamps.update(true);
    for (let lamp = 0; lamp < LAMP_COUNT; lamp++) {
      expect(lamps.level(lamp, 1), `reduced, lamp ${lamp}`).toBe(goal.includes(lamp) ? 1 : 0);
    }
    for (let t = 60; t < 90; t++) lamps.update(false);
    SWEEP.forEach((lamp, k) => {
      // The steady goals had their turn at 18 and at 78: only what the lap says is left.
      expect(lamps.level(lamp, 1), `lap, lamp ${lamp}`).toBeCloseTo(sweepLevel(k, 89), 5);
    });
    for (let t = 90; t < 135; t++) lamps.update(false);
    expect(Math.max(...levels(lamps))).toBe(0);
  });
});

/** A real game whose last step completed `mission`, the ball at rest in the field. */
function completed(mission: number, reduced: boolean, options: ComposeOptions = {}, ball = 1) {
  const g = makeMissionGame(options);
  while (g.session.getBall() < ball) {
    g.drain();
    g.until(() => g.session.getState() === "playing");
  }
  g.motion.reduced = reduced;
  g.runQueue(mission);
  g.catchBall();
  g.sendOff();
  g.almostFinish();
  g.steps(60);
  const before = g.missions.getCompletionCount();
  if (mission === 0) g.stepWith({ elementKind: "bumper", elementId: 200 });
  else {
    g.session.onSwitch(MISSIONS[mission]?.counts ?? "bumper", 0);
    g.step();
  }
  expect(g.missions.getCompletionCount()).toBe(before + 1);
  const level = (lamp: number): number => g.lamps.level(lamp, 1);
  /** Lose the ball, and end the tally by a bat: `n` steps in all. */
  const loseAndSkip = (n: number): void => {
    g.drain();
    expect(g.session.getState()).toBe("bonus");
    g.steps(n - 3);
    g.step({}, { leftPress: true });
    g.step({}, { leftRelease: true });
    expect(g.session.getState()).not.toBe("bonus");
  };
  return { ...g, level, loseAndSkip };
}

describe("the saucer's goal after a completion, in a real game (10-UI-SPEC acceptance 17)", () => {
  /** The turn of the saucer's goal: the last of the lap. */
  const TURN = 108;

  it("still playing: the lap goes over its 19 of 26 lamps beside their own light, and the blink begins on step 108", () => {
    const g = completed(0, false);
    const own = [LAMP_SAUCER]; // a catch pays all the time
    const dark = SWEEP.filter((lamp) => !own.includes(lamp) && lamp !== LAMP_GOAL_BUMPERS);
    for (let t = 0; t < 400; t++) {
      if (t > 0) g.step();
      SWEEP.forEach((lamp, k) => {
        const at = `lamp ${lamp}, step ${t}`;
        if (lamp === LAMP_GOAL_SAUCER) {
          expect(g.level(lamp), at).toBeCloseTo(t < TURN ? 0 : blinkLevel(t - TURN), 5);
        } else if (dark.includes(lamp)) expect(g.level(lamp), at).toBeCloseTo(sweepLevel(k, t), 5);
        else expect(g.level(lamp), at).toBeGreaterThanOrEqual(sweepLevel(k, t) - 1e-6);
        if (own.includes(lamp)) expect(g.level(lamp), at).toBe(1);
      });
      if (t >= 134) expect(g.level(LAMP_GOAL_BUMPERS)).toBe(0);
    }
    expect(g.session.getState()).toBe("playing");
  });

  it("a ball lost on the way: the lap goes on in the tally, the goal has its 12 steps and its fade, is dark, and blinks from the serve", () => {
    const g = completed(0, false);
    g.steps(89);
    g.drain();
    let t = 90;
    for (; g.session.getState() === "bonus"; t++) {
      SWEEP.forEach((lamp, k) => {
        // The rules put the ring out in the tally: it fades, and is lit again in its turn.
        if (lamp === LAMP_SAUCER) return;
        expect(g.level(lamp), `lamp ${lamp}, step ${t}`).toBeCloseTo(sweepLevel(k, t), 5);
      });
      if (t === 105) expect(g.level(LAMP_SAUCER)).toBe(1);
      if (t === 134) expect(g.level(LAMP_SAUCER)).toBe(0);
      g.step();
    }
    expect(t).toBeGreaterThan(145);
    g.beginsNow(SAUCER);
    g.follow(SAUCER, 130);
  });

  it("a serve before step 108: the lap goes on in play, and the blink begins at step 108", () => {
    const g = completed(0, false);
    g.steps(19);
    g.loseAndSkip(20);
    expect([g.session.getState(), g.session.getBall()]).toEqual(["playing", 2]);
    for (let t = 40; t < 300; t++) {
      g.step();
      const at = `step ${t}`;
      expect(g.level(LAMP_GOAL_SAUCER), at).toBeCloseTo(t < TURN ? 0 : blinkLevel(t - TURN), 5);
      for (const lamp of [LAMP_GOAL_SPINNER, LAMP_SPINNER, LAMP_ORBIT_741, LAMP_GOAL_ORBIT_741]) {
        expect(g.level(lamp), at).toBeCloseTo(sweepLevel(SWEEP.indexOf(lamp), t), 5);
      }
    }
  });

  /** What ends the lap: the step that does it, and what blinks from then on. */
  const ENDS = [
    {
      name: "a tilt",
      ball: 1,
      end: (g: ReturnType<typeof completed>) => {
        for (let i = 1; i <= 4; i++) {
          g.step({ nudgeLeft: true });
          if (i < 4) g.steps(NUDGE_COOLDOWN_STEPS - 1);
        }
        expect(g.session.getState()).toBe("tilted");
        expect(g.missions.getCompletionAge()).toBe(-1);
      },
      goal: [] as readonly number[],
    },
    {
      name: "a new mission",
      ball: 1,
      end: (g: ReturnType<typeof completed>) => {
        g.steps(40);
        g.catchBall();
        expect(g.missions.getMission()).toBe(1);
      },
      goal: [LAMP_GOAL_SPINNER],
    },
    {
      name: "game over",
      ball: 3,
      end: (g: ReturnType<typeof completed>) => {
        g.steps(20);
        g.loseAndSkip(20);
        expect(g.session.getState()).toBe("game-over");
      },
      goal: [],
    },
  ];

  it.each(ENDS)(
    "$name ends the lap on that step, and its lamps go out with the usual fade",
    ({ ball, end, goal }) => {
      for (const reduced of [false, true]) {
        const g = completed(0, reduced, {}, ball);
        let steps = 0;
        const update = g.lamps.update.bind(g.lamps);
        vi.spyOn(g.lamps, "update").mockImplementation((r) => {
          steps++;
          update(r);
        });
        end(g);
        expect(steps, "within the lap").toBeLessThan(108);
        // What the lap alone would light from here on. The attract lap has the other lamps.
        const lap = [LAMP_SKILL_400, LAMP_SKILL_401, LAMP_SKILL_402, LAMP_SAVE];
        let before = lap.map(g.level);
        g.follow(goal, 135, {
          each: (n) => {
            g.step();
            const now = lap.map(g.level);
            lap.forEach((lamp, i) => {
              expect(now[i], `lamp ${lamp}, ${n} steps on`).toBeLessThanOrEqual(before[i] ?? NaN);
              if (n >= 15) expect(now[i]).toBe(0);
            });
            before = now;
          },
        });
      }
    },
  );

  it("after a tilt the goal blinks with the next serve, also when that comes before step 108 of the old lap", () => {
    for (const reduced of [false, true]) {
      const g = completed(0, reduced);
      g.tilt();
      g.drain();
      g.until(() => g.session.getState() === "playing");
      g.beginsNow(SAUCER);
    }
    // The forfeit takes its time, so the early serve is played on the lamps alone.
    const { rules, missions, lamps } = goalRig();
    missions.complete(0);
    run(lamps, 20);
    rules.state = "tilted";
    missions.tilt();
    run(lamps, 20);
    rules.state = "playing";
    lamps.update();
    expect(lamps.level(LAMP_GOAL_SAUCER, 1)).toBe(0.25);
  });
});

describe("the same with reduced motion: no lap, the goals of the finished mission are steady (10-UI-SPEC acceptance 18)", () => {
  /** Every lamp that neither the mission nor the rules light stays dark on this step. */
  const noLap = (g: ReturnType<typeof completed>, goal: readonly number[], at: string): void => {
    for (const lamp of SWEEP) {
      if (lamp === LAMP_SAUCER || lamp === LAMP_SAVE || lamp === LAMP_GOAL_SAUCER) continue;
      if (goal.includes(lamp)) continue;
      if (SKILL_LAMPS.includes(lamp) && g.session.getSkillLitLane() >= 0) continue;
      expect(g.level(lamp), `lamp ${lamp}, ${at}`).toBe(0);
    }
  };

  it.each(MISSION_GOALS)(
    "$name: steady for 120 steps, then dark, and the saucer's blink begins on step 120",
    ({ mission, goal }) => {
      const g = completed(mission, true);
      const first = goal.map(g.level);
      for (let t = 1; t < 400; t++) {
        g.step();
        noLap(g, goal, `step ${t}`);
        goal.forEach((lamp, i) => {
          const want =
            t < 120 ? Math.min(1, (first[i] ?? 0) + t / 4) : Math.max(0, 1 - (t - 119) / 15);
          expect(g.level(lamp), `lamp ${lamp}, step ${t}`).toBeCloseTo(want, 5);
        });
        expect(g.level(LAMP_GOAL_SAUCER)).toBeCloseTo(t < 120 ? 0 : blinkLevel(t - 120), 5);
      }
    },
  );

  it("a lost ball: they stay on into the tally and past a serve, and the blink waits for step 120", () => {
    const g = completed(0, true);
    g.steps(19);
    g.loseAndSkip(20);
    expect([g.session.getState(), g.session.getBall()]).toEqual(["playing", 2]);
    for (let t = 40; t < 300; t++) {
      g.step();
      const steady = t < 120 ? 1 : Math.max(0, 1 - (t - 119) / 15);
      expect(g.level(LAMP_GOAL_BUMPERS), `step ${t}`).toBeCloseTo(steady, 5);
      expect(g.level(LAMP_GOAL_SAUCER), `step ${t}`).toBeCloseTo(
        t < 120 ? 0 : blinkLevel(t - 120),
        5,
      );
    }
  });

  it("a later serve: dark from step 120 on, and the blink begins with the serve", () => {
    const g = completed(0, true);
    g.steps(89);
    g.drain();
    let t = 90;
    for (; g.session.getState() === "bonus"; t++) {
      const steady = t < 120 ? 1 : Math.max(0, 1 - (t - 119) / 15);
      expect(g.level(LAMP_GOAL_BUMPERS), `step ${t}`).toBeCloseTo(steady, 5);
      expect(g.level(LAMP_GOAL_SAUCER), `step ${t}`).toBe(0);
      noLap(g, [LAMP_GOAL_BUMPERS], `step ${t}`);
      g.step();
    }
    expect(t).toBeGreaterThan(145);
    g.beginsNow(SAUCER);
  });
});

/** What a lamp aims for on step `n` of a game, or null where nothing is said about it. */
type Aim = ((n: number) => number) | null;

const LIT: Aim = () => 1;
const DARK: Aim = () => 0;
const HELD: Aim = () => 0.3;
/** On for 30 steps and off for 30, from step `first` on. */
const blinkFrom =
  (first: number) =>
  (n: number): number =>
    (n - first) % 60 < 30 ? 1 : 0;
/** On before step `end`, dark from there on. */
const until =
  (end: number) =>
  (n: number): number =>
    n < end ? 1 : 0;

/** The lamps that the rules of the lock speak of (11-UI-SPEC, "What shows at the saucer"). */
const WATCHED = {
  cup: LAMP_SAUCER,
  diamond: LAMP_GOAL_SAUCER,
  left: LAMP_LOCK_LEFT,
  right: LAMP_LOCK_RIGHT,
  rays: LAMP_JACKPOT,
  arrow740: LAMP_ORBIT_740,
  arrow741: LAMP_ORBIT_741,
  save: LAMP_SAVE,
  bumpers: LAMP_GOAL_BUMPERS,
  star: LAMP_FIRST_SAUCER,
} as const;
type Watched = keyof typeof WATCHED;
type Row = Readonly<Record<Watched, Aim>>;
const ALL_DARK: Row = {
  cup: DARK,
  diamond: DARK,
  left: DARK,
  right: DARK,
  rays: DARK,
  arrow740: DARK,
  arrow741: DARK,
  save: DARK,
  bumpers: DARK,
  star: DARK,
};
const NOT_WATCHED: Partial<Row> = { cup: null, arrow740: null, arrow741: null, save: null };

/** A turn of 18 steps in the sunrise of Double Dawn, from step `first` on. */
const turnFrom =
  (first: number) =>
  (n: number): number =>
    n >= first && n < first + 18 ? 1 : 0;

/** One step of the fade of a lamp from `level` toward `aim`. */
function faded(level: number, aim: number): number {
  return aim > level ? Math.min(aim, level + 1 / 4) : Math.max(aim, level - 1 / 15);
}

/**
 * A real game with the rules of the lock, and the row of the contract's table that holds. The test
 * says what each lamp aims for, and every step of the game compares all of them with it.
 */
function makeLockGame(options: ComposeOptions = {}) {
  const g = makeMissionGame({ lockRules: true, ...options }, false);
  const { world, session, targets, lamps, stepWith } = g;
  const { multiball } = g.game;
  const CUP = RESERVED_SPACE.saucer.center;
  /** Places that no other ball passes: over the cup, and at the right side. */
  const OVER_CUP: Vec2 = { x: CUP.x, y: 3.5 };
  const ASIDE: Vec2 = { x: 2.3, y: 3.2 };

  let n = 0;
  let row = ALL_DARK;
  let next: { when: () => boolean; row: (n: number) => Partial<Row> } | null = null;
  const names = Object.keys(WATCHED) as Watched[];
  const now = names.map((name) => lamps.level(WATCHED[name], 1));
  let cupLeft = 0;
  const wrong: string[] = [];
  g.onStep.push(() => {
    n++;
    if (next?.when()) {
      row = { ...row, ...next.row(n) };
      next = null;
    }
    const left = targets.getHoldLeft();
    names.forEach((name, i) => {
      const is = lamps.level(WATCHED[name], 1);
      const aim = row[name];
      let want = aim ? faded(now[i] ?? 0, aim(n)) : is;
      // The warning before an eject is no fade: it sets the level of the ring (09 D-16).
      if (aim && name === "cup" && left > 0 && left <= 60) want = 1 - (0.7 * left) / 60;
      if (aim && name === "cup" && left === 0 && cupLeft === 1) want = 1;
      if (Math.abs(is - want) > 2e-5 && wrong.length < 20) {
        wrong.push(`${name}, step ${n}: ${is.toFixed(3)}, not ${want.toFixed(3)}`);
      }
      now[i] = want;
    });
    cupLeft = left;
    for (const place of bothAtOnePlace(lamps)) wrong.push(`star and diamond, ${place}, step ${n}`);
  });
  /** From the next step on these lamps aim for something else. */
  const from = (change: Partial<Row>): void => {
    row = { ...row, ...change };
  };
  /** The same from the step on at whose end `when` is true for the first time. */
  const fromWhen = (when: () => boolean, change: (n: number) => Partial<Row>): void => {
    if (next) throw new Error("the last change never came");
    next = { when, row: change };
  };
  const checked = (): void => {
    expect(next, "a change that never came").toBeNull();
    expect(wrong).toEqual([]);
  };
  const park = (id: BallId, at: Vec2): void => world.holdBall(id, at.x, at.y);
  const hitTarget = (elementId: number): void => stepWith({ elementKind: "target", elementId });
  const hitBumper = (): void => stepWith({ elementKind: "bumper", elementId: 200 });
  const drainBall = (ballId: BallId): void =>
    stepWith({ elementKind: "drain", elementId: 600, ballId });
  /** To the step before `id` falls into the cup. */
  const aboveCup = (id: BallId): void => {
    park(id, { x: CUP.x, y: CUP.y - SAUCER_RADIUS_M - 0.01 });
    g.step();
    world.releaseBall(id, 0, 2);
  };
  /** Until the cup has sent `id` off. It hangs still over the cup again. */
  const takeOut = (id: BallId): void => {
    g.until(() => !targets.isHolding());
    g.steps(30);
    park(id, OVER_CUP);
    g.step();
  };
  /** The second ball leaves the chute and hangs still: the first step of Double Dawn. */
  const launch = (): BallId => {
    g.until(() => session.isBallOnPlunger());
    const second = session.activeBallId;
    park(second, ASIDE);
    g.until(() => multiball.isRunning());
    return second;
  };
  /** Shoot `id` up the left orbit. Ends with the step on which it is paid. */
  const shootOrbit = (id: BallId): void => {
    park(id, { x: 0.35, y: 1.81 });
    g.step();
    world.releaseBall(id, 0, -5);
    const paid = targets.getOrbitCount();
    stepWith({ elementKind: "flipper", elementId: g.game.leftFlipperId, ballId: id });
    for (let i = 0; targets.getOrbitCount() === paid; i++) {
      if (i > 5) throw new Error("no orbit");
      g.step();
    }
    park(id, OVER_CUP);
  };
  const untilAge = (age: number): void => {
    while (multiball.getStartAge() < age) g.step();
    expect(multiball.getStartAge()).toBe(age);
  };
  /** The first step of the game. Its ball hangs still over the cup from then on. */
  const begin = (): BallId => {
    from({ cup: LIT, diamond: blinkFrom(n + 1) });
    g.step({ start: true });
    const first = session.activeBallId;
    park(first, OVER_CUP);
    g.steps(2);
    return first;
  };
  return {
    ...g,
    multiball,
    count: () => n,
    from,
    fromWhen,
    checked,
    park,
    hitTarget,
    hitBumper,
    drainBall,
    aboveCup,
    takeOut,
    launch,
    shootOrbit,
    untilAge,
    begin,
  };
}

/** The save ring in Double Dawn, which began on step `start` (11 D-12, D-13). */
const dawnSave =
  (start: number) =>
  (n: number): number => {
    const age = n - start;
    if (age <= 959) return 1;
    return age <= 1199 ? blinkFrom(960)(age) : 0;
  };

describe("the lamps of lock, jackpot and last chance in a real game (11-14, 11-UI-SPEC, What shows at the saucer)", () => {
  it("tracer: from the first target to the end of the last chance every lamp is that of the row that holds", () => {
    const g = makeLockGame();
    const first = g.begin();
    g.steps(47);

    // One of two done: a sun and a shadow. The diamond blinks on as it did.
    g.from({ left: LIT, right: () => 0.25 });
    g.hitTarget(720);
    g.steps(100);
    // Lock lit: both suns blink, and nothing else invites to the saucer.
    g.from({ left: blinkFrom(g.count() + 1), right: blinkFrom(g.count() + 1), diamond: DARK });
    g.hitTarget(721);
    g.steps(150);
    // Locked: steady suns, and the violet ring of the save to come.
    g.aboveCup(first);
    g.from({ left: LIT, right: LIT, cup: HELD, save: LIT });
    g.step();
    expect(g.multiball.getPhase()).toBe("locked");
    g.steps(300);
    // Double Dawn: the rays are steady from its first step on.
    let start = NaN;
    g.fromWhen(
      () => g.multiball.isRunning(),
      (n) => {
        start = n;
        return {
          left: turnFrom(n + 10),
          right: turnFrom(n + 58),
          arrow740: turnFrom(n + 20),
          arrow741: turnFrom(n + 68),
          rays: LIT,
          save: dawnSave(n),
        };
      },
    );
    const second = g.launch();
    g.from({ cup: LIT });
    g.takeOut(first);
    g.untilAge(250);
    // A jackpot: its rays stay for 60 steps, and both arrows blink from its step on.
    g.aboveCup(first);
    const paid = g.count() + 1;
    g.from({ rays: until(paid + 60), arrow740: blinkFrom(paid), arrow741: blinkFrom(paid) });
    g.from({ cup: (n) => (g.targets.isHolding() ? 0.3 : n > 0 ? 1 : 0) });
    g.step();
    expect(g.multiball.getJackpotCount()).toBe(1);
    g.takeOut(first);
    g.steps(170);
    // An orbit lights it again. The lane that paid keeps its arrow for 60 steps.
    g.fromWhen(
      () => g.multiball.getRelitCount() === 1,
      (n) => ({ rays: LIT, arrow740: until(n + 60), arrow741: DARK }),
    );
    g.shootOrbit(first);
    g.untilAge(1439);
    g.steps(5);
    // The last chance: 360 steps of blinking rays, then the diamond of the next mission.
    const end = g.count() + 1;
    const blink = blinkFrom(end);
    g.from({ rays: (n) => (n < end + 360 ? blink(n) : 0) });
    g.from({ diamond: (n) => (n < end + 360 ? 0 : blinkFrom(end + 360)(n)) });
    g.drainBall(second);
    expect(g.multiball.isLastChance()).toBe(true);
    g.steps(359);
    expect(g.multiball.isLastChance()).toBe(true);
    g.steps(150);
    expect([g.multiball.isLastChance(), end - start]).toEqual([false, 1445]);
    g.checked();
  });

  it("a last chance goes on blinking while the ball is held, and its jackpot keeps the diamond back until the rays have faded", () => {
    const g = makeLockGame();
    const first = g.begin();
    g.from({ left: null, right: null, arrow740: null, arrow741: null, diamond: null, cup: null });
    g.hitTarget(720);
    g.hitTarget(721);
    g.aboveCup(first);
    g.from({ save: LIT, diamond: DARK });
    g.step();
    g.fromWhen(
      () => g.multiball.isRunning(),
      (n) => ({ rays: LIT, save: dawnSave(n) }),
    );
    const second = g.launch();
    g.takeOut(first);
    g.untilAge(1500);
    // Collected and lit again by the other ball, while the first one lies in the cup.
    g.aboveCup(first);
    g.from({ rays: until(g.count() + 61) });
    g.step();
    g.steps(20);
    g.fromWhen(
      () => g.multiball.getRelitCount() === 1,
      () => ({ rays: LIT }),
    );
    g.shootOrbit(second);
    // It drains within the 60 steps of that jackpot: the rays blink from there, through the hold.
    g.steps(10);
    g.from({ rays: blinkFrom(g.count() + 1) });
    g.drainBall(second);
    expect([g.multiball.getLastChanceLeft(), g.targets.isHolding()]).toEqual([360, true]);
    g.steps(60);
    expect([g.multiball.getLastChanceLeft(), g.targets.isHolding()]).toEqual([360, true]);
    g.takeOut(first);
    expect(g.multiball.getLastChanceLeft()).toBeGreaterThan(300);
    // The last one is paid: 60 steps, 15 of fading, and only then the next mission.
    g.aboveCup(first);
    const paid = g.count() + 1;
    g.from({
      rays: until(paid + 60),
      diamond: (n) => (n < paid + 75 ? 0 : blinkFrom(paid + 75)(n)),
    });
    g.step();
    expect([g.multiball.getJackpotCount(), g.multiball.isLastChance()]).toEqual([2, false]);
    g.steps(300);
    g.checked();
  });

  it("the save ring is steady to step 959 of Double Dawn, blinks from 960 to 1,199 and is dark from 1,200 on, and a drain at 1,439 is still saved", () => {
    const g = makeLockGame();
    const first = g.begin();
    g.hitTarget(720);
    g.hitTarget(721);
    g.aboveCup(first);
    g.step();
    const second = g.launch();
    g.takeOut(first);
    /** Level at the end of each step of Double Dawn. */
    const levels: number[] = [];
    g.onStep.push(() => {
      levels[g.multiball.getStartAge()] = g.lamps.level(LAMP_SAVE, 1);
    });
    g.untilAge(1438);
    expect(levels.slice(100, 960).every((level) => level === 1)).toBe(true);
    for (let age = 960; age <= 1199; age++) {
      const at = (age - 960) % 60;
      const want = at < 30 ? (age < 990 ? 1 : (at + 1) / 4) : 1 - (at - 29) / 15;
      expect(levels[age], `step ${age}`).toBeCloseTo(Math.min(1, Math.max(0, want)), 5);
    }
    // The last blink ended with its dark half, so nothing is left to fade.
    expect(levels.slice(1200).every((level) => level === 0)).toBe(true);
    g.drainBall(second);
    expect([g.multiball.getStartAge(), g.session.getSaveCount()]).toEqual([1439, 1]);
    expect(g.multiball.isRunning()).toBe(true);
    // A tilt puts it out.
    g.tilt();
    g.steps(15);
    expect(g.lamps.level(LAMP_SAVE, 1)).toBe(0);
  });

  it("with a mission running the arrows of an unlit jackpot keep step with its goal, also when it is done meanwhile", () => {
    const g = makeLockGame();
    g.motion.reduced = true; // no lap, which has turns for both arrows
    const first = g.begin();
    g.from({ left: null, right: null, arrow740: null, arrow741: null, cup: null, save: null });
    g.aboveCup(first);
    const mission = g.count() + 1;
    g.from({ bumpers: blinkFrom(mission), diamond: DARK });
    g.step();
    expect(g.missions.getMission()).toBe(0);
    g.takeOut(first);
    g.hitTarget(720);
    g.hitTarget(721);
    g.aboveCup(first);
    g.step();
    expect(g.multiball.getPhase()).toBe("locked");
    g.fromWhen(
      () => g.multiball.isRunning(),
      () => ({ rays: LIT }),
    );
    g.launch();
    g.takeOut(first);
    g.untilAge(200);
    g.from({ arrow740: DARK, arrow741: DARK, left: DARK, right: DARK });
    g.steps(20);
    // Caught in a dark half of the mission's blink: no lit half begins with the catch.
    while ((g.count() + 2 - mission) % 60 !== 40) g.step();
    g.aboveCup(first);
    expect((g.count() + 1 - mission) % 60).toBe(40);
    const blink = blinkFrom(mission);
    g.from({ rays: until(g.count() + 61), arrow740: blink, arrow741: blink });
    g.step();
    expect(g.multiball.getJackpotCount()).toBe(1);
    g.steps(200);
    for (let hit = 1; hit < 10; hit++) g.hitBumper();
    // Done: its goal is steady for the reduced lap, and the arrows keep their pace.
    const done = g.count() + 1;
    g.from({ bumpers: until(done + 120) });
    g.hitBumper();
    expect(g.missions.getCompletionCount()).toBe(1);
    g.steps(300);
    g.checked();
  });

  it("with a lit lock a tilt makes the suns steady on its step, the tally keeps them, and the next ball starts their blink", () => {
    const g = makeLockGame();
    g.begin();
    const state = () => g.session.getState();
    g.from({ left: LIT, right: () => 0.25 });
    g.hitTarget(720);
    g.from({ left: blinkFrom(g.count() + 1), right: blinkFrom(g.count() + 1), diamond: DARK });
    g.hitTarget(721);
    g.steps(40);
    g.fromWhen(
      () => state() === "tilted",
      () => ({ left: LIT, right: LIT, cup: DARK }),
    );
    g.tilt();
    g.steps(200);
    const serve = (): void => {
      g.fromWhen(
        () => state() === "playing",
        (n) => ({ left: blinkFrom(n), right: blinkFrom(n), cup: LIT }),
      );
      g.drain();
      expect(state()).toBe("bonus");
      g.until(() => state() === "playing");
      g.steps(200);
    };
    serve();
    // The same without a tilt.
    g.from({ left: LIT, right: LIT, cup: DARK });
    serve();
    // The last ball: steady through its tally, dark from the step of game over on.
    g.from({ left: LIT, right: LIT, cup: DARK });
    g.fromWhen(
      () => state() === "game-over",
      () => ({ ...NOT_WATCHED, left: DARK, right: DARK }),
    );
    g.drain();
    g.until(() => state() === "game-over");
    expect(g.multiball.getSaucerUse()).toBe("lock"); // the rules keep it until the next game
    g.steps(400);
    g.checked();
    g.step({ start: true });
    g.steps(100);
    expect([g.session.getBall(), g.lamps.level(LAMP_LOCK_LEFT, 1)]).toEqual([1, 0]);
  });

  it("a tilt in Double Dawn puts rays, arrows and suns out, within the 60 steps after a jackpot too", () => {
    const g = makeLockGame();
    const first = g.begin();
    g.from({ left: null, right: null, diamond: null, cup: null, save: null });
    g.hitTarget(720);
    g.hitTarget(721);
    g.aboveCup(first);
    g.step();
    g.fromWhen(
      () => g.multiball.isRunning(),
      () => ({ rays: LIT, arrow740: null, arrow741: null }),
    );
    g.launch();
    g.takeOut(first);
    g.untilAge(300);
    // Two nudges short of the tilt, and then the jackpot.
    for (let i = 0; i < 2; i++) {
      g.step({ nudgeLeft: true });
      g.steps(NUDGE_COOLDOWN_STEPS - 1);
    }
    g.aboveCup(first);
    const paid = g.count() + 1;
    g.from({ arrow740: blinkFrom(paid), arrow741: blinkFrom(paid) });
    g.step();
    g.fromWhen(
      () => g.session.getState() === "tilted",
      () => ({
        rays: DARK,
        arrow740: DARK,
        arrow741: DARK,
        left: DARK,
        right: DARK,
        diamond: DARK,
      }),
    );
    g.tilt();
    g.steps(100);
    g.checked();
  });

  it("with the rules of the lock off every lamp is on every step the one it is without them", () => {
    const g = makeMissionGame({ lockRules: false }, false);
    const { reactive, session, targets, missions, multiball } = g.game;
    const read = new LampTracker(reactive, session, targets, missions, multiball);
    const wrong: string[] = [];
    let [n, most] = [0, 0];
    g.onStep.push(() => {
      read.update(g.motion.reduced);
      n++;
      for (let lamp = 0; lamp < LAMP_COUNT; lamp++) {
        const [is, was] = [read.level(lamp, 1), g.lamps.level(lamp, 1)];
        most = Math.max(most, was);
        if (is !== was && wrong.length < 20) wrong.push(`lamp ${lamp}, step ${n}: ${is}, ${was}`);
      }
    });
    g.step({ start: true });
    for (let ball = 1; ball <= 3; ball++) {
      g.park();
      for (const elementId of [720, 721, 722]) {
        g.stepWith({ elementKind: "target", elementId });
        g.steps(70);
      }
      g.catchBall();
      g.steps(100);
      g.sendOff();
      g.touchBat();
      g.steps(100);
      if (ball === 1) {
        g.almostFinish();
        g.stepWith({ elementKind: "bumper", elementId: 200 });
        expect(missions.getCompletionCount()).toBe(1);
        g.steps(200);
        g.catchBall();
        g.sendOff();
      }
      if (ball === 2) g.tilt();
      g.drain();
      g.until(() => session.getState() === "playing" || session.getState() === "game-over");
      g.steps(200);
    }
    expect([session.getState(), multiball.isActive(), multiball.isLockLit()]).toEqual([
      "game-over",
      false,
      false,
    ]);
    expect(wrong).toEqual([]);
    expect(most).toBe(1);
    expect(n).toBeGreaterThan(2000);
  });

  it("with two balls the arrow of the lane that paid stays on for its 60 steps, whatever the other ball does", () => {
    const { rules, lights, targets, missions } = goalRig();
    const multiball = new FakeMultiball();
    multiball.phase = "running";
    multiball.jackpotLit = true;
    const lamps = new LampTracker(lights, rules, targets, missions, multiball);
    run(lamps, 20);
    targets.pay(741);
    const seen: number[][] = [];
    for (let n = 0; n < 110; n++) {
      // The other ball collects the jackpot 10 steps later, and lies in the cup from then on.
      if (n === 10) [targets.holdLeft, multiball.jackpotLit] = [120, false];
      if (n === 30) rules.onPlunger = true;
      lamps.update();
      seen.push([LAMP_ORBIT_740, LAMP_ORBIT_741].map((lamp) => lamps.level(lamp, 1)));
    }
    // 741: 60 steps of its own, then the dark rest of the blink that began on step 10.
    expect(seen.slice(3, 60).every(([, level]) => level === 1)).toBe(true);
    expect(seen[59]?.[1]).toBe(1);
    expect(seen[60]?.[1]).toBeLessThan(1);
    // 740 blinks alone: on from step 10 to 39, dark to 69, and on again.
    expect([9, 13, 39, 54, 69, 73].map((n) => seen[n]?.[0])).toEqual([0, 1, 1, 0, 0, 1]);
    expect(seen[73]?.[1]).toBe(1);
  });
});

/** At 0.4: lit, but it has to wait (12-UI-SPEC, "Two looks for lit"). */
const WAITS: Aim = () => 0.4;

describe("the star at the saucer while First Light is lit, in a real game (12-09, FINAL-01, 12 D-01, D-02, D-20)", () => {
  /** What the lamps beside the star do is not of interest here. */
  const ONLY_STAR: Partial<Row> = {
    cup: null,
    left: null,
    right: null,
    rays: null,
    arrow740: null,
    arrow741: null,
    save: null,
    bumpers: null,
  };
  /** A lock game with the rules of the finale. Its first ball hangs over the cup. */
  function finaleGame() {
    const g = makeLockGame({ finaleRules: true });
    g.from(ONLY_STAR);
    const first = g.begin();
    g.from(ONLY_STAR);
    return { ...g, first, use: () => g.multiball.getSaucerUse() };
  }

  it("tracer: it blinks from the step of the top rank on, and the diamond there goes out", () => {
    const g = finaleGame();
    g.steps(47);
    // At Dawnwarden: the star, and no diamond any more.
    promoteToTop(g.game.ranks);
    g.from({ star: blinkFrom(g.count() + 1), diamond: DARK });
    g.steps(200);
    expect(g.use()).toBe("firstLight");
    g.checked();
    expect(LAMP_WAIT_LEVEL).toBe(0.4);
  });

  it("it waits at 0.4 while Double Dawn runs, with the jackpot lit and unlit, and in the last chance; then the blink begins with its lit half", () => {
    const g = finaleGame();
    const { multiball, first } = g;
    g.from({ diamond: null });
    g.hitTarget(720);
    g.hitTarget(721);
    g.aboveCup(first);
    g.from({ diamond: DARK });
    g.step();
    const second = g.launch();
    g.takeOut(first);
    // Promoted in the middle of it, as a jackpot can.
    promoteToTop(g.game.ranks);
    g.from({ star: WAITS });
    g.steps(100);
    expect([g.use(), multiball.isJackpotLit()]).toEqual(["jackpot", true]);
    g.aboveCup(first);
    g.step();
    g.takeOut(first);
    g.steps(100);
    expect([g.use(), multiball.isJackpotLit()]).toEqual(["plain", false]);
    g.shootOrbit(first);
    g.untilAge(1500);
    g.drainBall(second);
    g.steps(200);
    expect([g.use(), multiball.isLastChance()]).toEqual(["jackpot", true]);
    // The last chance runs out: from that step on a catch starts First Light.
    g.fromWhen(
      () => g.use() === "firstLight",
      (n) => ({ star: blinkFrom(n) }),
    );
    g.steps(400);
    g.checked();
  });

  it("steady at 0.4 in a tilt and in the tally, blinking again from the serve on, and dark at game over and in the next game", () => {
    const g = finaleGame();
    const { session } = g;
    promoteToTop(g.game.ranks);
    g.from({ star: blinkFrom(g.count() + 1), diamond: DARK });
    g.steps(75);
    g.fromWhen(
      () => session.getState() === "tilted",
      () => ({ star: WAITS }),
    );
    g.tilt();
    g.steps(60);
    /** Lose the ball. The star shows `star` from the end of the tally on. */
    const loseBall = (then: GameState, star: (n: number) => Aim): void => {
      g.from({ star: WAITS });
      g.drainBall(session.activeBallId);
      expect(session.getState()).toBe("bonus");
      g.steps(5);
      g.fromWhen(
        () => session.getState() === then,
        (n) => ({ star: star(n) }),
      );
      g.until(() => session.getState() === then);
    };
    for (let ball = 2; ball <= 3; ball++) {
      loseBall("playing", blinkFrom);
      expect(session.getBall()).toBe(ball);
      g.steps(130);
    }
    loseBall("game-over", () => DARK);
    // The rank of the last game stands, and the rules still say that a catch would start it.
    g.steps(200);
    expect(g.use()).toBe("firstLight");
    g.from({ diamond: blinkFrom(g.count() + 1) });
    g.step({ start: true });
    g.steps(130);
    g.checked();
  });

  it("the mission that brings the top rank: the star blinks from its step on, and the lap goes on beside it without its last turn, the diamond", () => {
    const g = makeMissionGame({ lockRules: true, finaleRules: true });
    const { ranks } = g.game;
    for (let i = 0; i < 3; i++) ranks.promote();
    g.catchBall();
    g.sendOff();
    g.almostFinish();
    g.steps(60);
    const wrong: string[] = [];
    for (let t = 0; t < 200; t++) {
      if (t === 0) g.stepWith({ elementKind: "bumper", elementId: 200 });
      else g.step();
      if (t === 0) expect(g.missions.getRank()).toBe(5);
      const star = g.lamps.level(LAMP_FIRST_SAUCER, 1);
      if (Math.abs(star - blinkLevel(t)) > 1e-5) wrong.push(`star, step ${t}: ${star}`);
      if (g.lamps.level(LAMP_GOAL_SAUCER, 1) > 0) wrong.push(`diamond, step ${t}`);
      // The turn before the last one, and one early on: the lap is there.
      for (const lamp of [LAMP_INLANE_501, LAMP_GOAL_BANK]) {
        const want = sweepLevel(SWEEP.indexOf(lamp), t);
        if (Math.abs(g.lamps.level(lamp, 1) - want) > 1e-5) wrong.push(`lap, ${lamp}, step ${t}`);
      }
      wrong.push(...bothAtOnePlace(g.lamps));
    }
    expect(wrong).toEqual([]);
  });

  it("with the switch off there is no star at the top rank", () => {
    const g = makeLockGame({ finaleRules: false });
    g.from(ONLY_STAR);
    g.begin();
    g.from({ ...ONLY_STAR, diamond: null });
    promoteToTop(g.game.ranks);
    g.steps(130);
    g.checked();
  });

  it.each([1, 10, 29, 30, 45, 59, 60])(
    "beside the goal of a mission that still runs it joins that blink with its next lit half: lit %i steps into it",
    (joins) => {
      const { rules, lights, targets, missions } = goalRig();
      const multiball = new FakeMultiball();
      Object.assign(multiball, { missionReady: false, jackpotLit: true });
      const lamps = new LampTracker(lights, rules, targets, missions, multiball);
      missions.start(0);
      const seen: number[] = [];
      for (let t = 0; t < 260; t++) {
        // The jackpot of a last chance brings the rank while the mission runs.
        if (t === joins) {
          multiball.jackpotLit = false;
          multiball.firstLight.ready = true;
        }
        // The mission is over: the star keeps its pace.
        if (t === 190) missions.tilt();
        lamps.update();
        seen.push(lamps.level(LAMP_FIRST_SAUCER, 1));
        if (t >= 60 && t < 190) {
          expect(seen[t], `step ${t}`).toBe(lamps.level(LAMP_GOAL_BUMPERS, 1));
        }
        if (t >= 60) expect(seen[t], `step ${t}`).toBeCloseTo(blinkLevel(t), 5);
      }
      expect(seen.slice(0, 60)).toEqual(Array(60).fill(0));
    },
  );
});

/** Where the lock, Double Dawn and the jackpot stand, one after the other as a game takes them. */
const SITUATIONS = [
  "one ball",
  "locked",
  "jackpot lit",
  "jackpot unlit",
  "jackpot paid",
  "last chance",
  "last chance, held",
  "last chance paid",
] as const;
type Situation = (typeof SITUATIONS)[number];
/** What was done for a lock. A used one is that of a locked ball or of Double Dawn. */
const LOCKS = ["none", "one of two", "lit", "used"] as const;
type Lock = (typeof LOCKS)[number];
const DAWN_RUNS: readonly Situation[] = ["jackpot lit", "jackpot unlit", "jackpot paid"];
/** A ball was locked for these, or First Light kept one, and then a lit lock stays lit (12 D-02). */
const USES_LOCK: readonly Situation[] = ["locked", ...DAWN_RUNS];
const canHave = (situation: Situation, lock: Lock): boolean =>
  (lock === "used") === USES_LOCK.includes(situation) ||
  (lock === "lit" && DAWN_RUNS.includes(situation));

type Shows = Readonly<
  Record<"cup" | "star" | "diamond" | "left" | "right" | "rays" | "arrows", Aim>
>;

/** The rows of the contract while playing. Step 0 is the first one of the row. */
function rowOf(
  situation: Situation,
  lock: Lock,
  mission: boolean,
  touched: boolean,
  first: boolean,
): Shows {
  const blink = blinkFrom(0);
  /** Whether the next catch starts First Light: it goes before lock and mission (12 D-02). */
  const starts = first && ["one ball", "last chance paid"].includes(situation);
  const lit = starts || DAWN_RUNS.includes(situation) ? WAITS : blink;
  const suns = {
    none: { left: DARK, right: DARK },
    "one of two": { left: LIT, right: () => 0.25 },
    lit: { left: lit, right: lit },
    used: { left: DARK, right: DARK },
  }[lock];
  const today = touched ? LIT : DARK;
  const star = starts ? blink : first ? WAITS : DARK;
  const idle = { cup: LIT, star, diamond: DARK, rays: DARK, arrows: today, ...suns };
  const invites = !mission && lock !== "lit" && !first;
  switch (situation) {
    case "one ball":
      return { ...idle, diamond: invites ? blink : DARK };
    case "locked":
      return { ...idle, cup: HELD, left: LIT, right: LIT };
    case "jackpot lit":
      return { ...idle, rays: LIT };
    case "jackpot unlit":
      return { ...idle, arrows: blink };
    case "jackpot paid":
      return { ...idle, cup: HELD, rays: until(60), arrows: blink };
    case "last chance":
      return { ...idle, rays: lock === "lit" ? DARK : blink };
    case "last chance, held":
      return { ...idle, cup: HELD, rays: lock === "lit" ? DARK : blink };
    case "last chance paid":
      return {
        ...idle,
        cup: HELD,
        rays: until(60),
        diamond: invites ? (n) => (n < 75 ? 0 : blinkFrom(75)(n)) : DARK,
      };
  }
}

/** The same in a tilt and in the tally: no blink, and nothing of a used lock. */
function rowAfter(lock: Lock, first: boolean): Shows {
  const suns = {
    none: { left: DARK, right: DARK },
    "one of two": { left: LIT, right: () => 0.25 },
    lit: { left: LIT, right: LIT },
    used: { left: DARK, right: DARK },
  }[lock];
  const star = first ? WAITS : DARK;
  return { cup: DARK, star, diamond: DARK, rays: DARK, arrows: DARK, ...suns };
}

const SHOWN: readonly (readonly [string, keyof Shows, number])[] = [
  ["cup's ring", "cup", LAMP_SAUCER],
  ["star", "star", LAMP_FIRST_SAUCER],
  ["white diamond", "diamond", LAMP_GOAL_SAUCER],
  ["left sun", "left", LAMP_LOCK_LEFT],
  ["right sun", "right", LAMP_LOCK_RIGHT],
  ["rays", "rays", LAMP_JACKPOT],
  ["left arrow", "arrows", LAMP_ORBIT_740],
  ["right arrow", "arrows", LAMP_ORBIT_741],
];

describe("every combination of First Light, mission, lock, multiball, jackpot, tilt and tally (11-UI-SPEC acceptance 1 and 3, 12-UI-SPEC acceptance 1 to 3)", () => {
  /** The rules in one situation, from its first step on, and the lamps that read them. */
  function stage(
    situation: Situation,
    lock: Lock,
    mission: boolean,
    touched: boolean,
    first = false,
  ) {
    const rig = goalRig();
    const { rules, lights, targets, missions } = rig;
    const multiball = new FakeMultiball();
    multiball.lockLit = lock === "lit";
    multiball.progress = lock === "one of two" ? 1 : 0;
    multiball.missionReady = !mission;
    multiball.firstLight.ready = first;
    targets.orbitLit = touched;
    if (mission) missions.start(0);
    if (USES_LOCK.includes(situation)) {
      multiball.phase = situation === "locked" ? "locked" : "running";
    }
    multiball.jackpotLit = ["jackpot lit", "last chance", "last chance, held"].includes(situation);
    if (situation.endsWith("paid")) multiball.jackpotAge = 0;
    // The ball stays in the cup, well before the warning.
    if (rowOf(situation, lock, mission, touched, first).cup === HELD) targets.holdLeft = 100_000;
    const read = new LampTracker(lights, rules, targets, missions, multiball);
    const without = new LampTracker(lights, rules, targets, missions);
    return { rules, targets, missions, multiball, read, without };
  }
  type Stage = ReturnType<typeof stage>;

  const wrong: string[] = [];
  /** Play `n` steps from step 0 of `row` on, and write down every lamp that is not in it. */
  function compare(name: string, { read, multiball }: Stage, row: Shows, n: number): void {
    const level = SHOWN.map(([, , lamp]) => read.level(lamp, 1));
    for (let t = 0; t < n; t++) {
      if (t > 0) multiball.tick();
      read.update();
      SHOWN.forEach(([label, key, lamp], i) => {
        const want = faded(level[i] ?? 0, row[key]?.(t) ?? NaN);
        const is = read.level(lamp, 1);
        if (!(Math.abs(is - want) < 2e-5)) {
          wrong.push(`${name}: ${label}, step ${t}: ${is.toFixed(3)}, not ${want.toFixed(3)}`);
        }
        level[i] = want;
      });
      for (const place of bothAtOnePlace(read)) wrong.push(`${name}: ${place}, step ${t}: both`);
    }
  }

  const COMBINATIONS = SITUATIONS.flatMap((situation) =>
    LOCKS.filter((lock) => canHave(situation, lock)).flatMap((lock) =>
      [false, true].flatMap((mission) =>
        [false, true].flatMap((touched) =>
          [false, true].map((first) => ({
            situation,
            lock,
            mission,
            touched,
            first,
            name: `${situation}, lock ${lock}, mission ${mission ? "running" : "none"}, bat touch ${touched}, First Light ${first ? "lit" : "none"}`,
          })),
        ),
      ),
    ),
  );
  beforeEach(() => {
    wrong.length = 0;
  });

  it("Star, suns, rays and diamond at the saucer follow the table for every combination of First Light, lock, jackpot, mission, tilt and tally: while playing", () => {
    expect(COMBINATIONS).toHaveLength((4 * 3 + 4 + 3) * 4 * 2);
    for (const { situation, lock, mission, touched, first, name } of COMBINATIONS) {
      const s = stage(situation, lock, mission, touched, first);
      compare(name, s, rowOf(situation, lock, mission, touched, first), 260);
    }
    expect(wrong.slice(0, 20)).toEqual([]);
  });

  it.each(["tilted", "bonus"] as const)(
    "the same, %s: from any of them no sun, ray, diamond, star or arrow blinks, a lit lock is steady, a lit First Light waits, and a used lock fades",
    (state) => {
      for (const { situation, lock, mission, touched, first, name } of COMBINATIONS) {
        const s = stage(situation, lock, mission, touched, first);
        for (let i = 0; i < 40; i++) {
          s.read.update();
          s.multiball.tick();
        }
        // What the rules do at the end of a turn. A tally begins with an empty cup.
        s.rules.state = state;
        s.multiball.endTurn();
        if (state === "tilted") s.multiball.jackpotAge = -1;
        s.missions.mission = NO_MISSION;
        s.multiball.missionReady = true;
        s.targets.holdLeft = 0;
        s.targets.orbitLit = false;
        compare(`${state} after ${name}`, s, rowAfter(lock, first), 150);
        // The next ball: a lit lock or First Light blinks from its first step on, with the lit half.
        s.rules.state = "playing";
        if (lock === "used") continue;
        s.multiball.jackpotAge = -1;
        compare(`next ball after ${name}`, s, rowOf("one ball", lock, false, false, first), 150);
      }
      expect(wrong.slice(0, 20)).toEqual([]);
    },
  );

  it("at game over the lap of today runs, and no sun, ray or star is on, whatever the rules keep", () => {
    for (const { situation, lock, mission, touched, first, name } of COMBINATIONS) {
      const s = stage(situation, lock, mission, touched, first);
      s.rules.state = "game-over";
      s.multiball.endTurn();
      s.multiball.jackpotAge = -1;
      s.missions.mission = NO_MISSION;
      s.targets.holdLeft = 0;
      let brightest = 0;
      for (let t = 0; t < 200; t++) {
        s.read.update();
        s.without.update();
        const [is, today] = [levels(s.read), levels(s.without)];
        brightest = Math.max(brightest, ...is);
        if (is.some((level, lamp) => level !== today[lamp])) wrong.push(`${name}, step ${t}`);
        if (is.slice(LAMP_LOCK_LEFT).some((level) => level > 0))
          wrong.push(`${name}: sun, ray or star`);
      }
      expect(brightest, name).toBe(1);
    }
    expect(wrong.slice(0, 20)).toEqual([]);
  });

  it("the arrows join the blink of a running mission with its next lit half, never in the middle of one (R1-IN-07)", () => {
    for (const joins of [1, 10, 29, 30, 45, 59, 60]) {
      const s = stage("jackpot lit", "used", true, false);
      const seen: number[] = [];
      for (let t = 0; t < 200; t++) {
        if (t === joins) s.multiball.jackpotLit = false;
        s.read.update();
        seen.push(s.read.level(LAMP_ORBIT_740, 1));
        if (t >= 60) {
          expect(seen[t], `joins ${joins}, step ${t}`).toBe(s.read.level(LAMP_GOAL_BUMPERS, 1));
        }
      }
      expect(seen.slice(0, 60), `joins ${joins}`).toEqual(Array(60).fill(0));
    }
  });

  it("a jackpot that is lit again within its 60 steps keeps its rays on", () => {
    const s = stage("jackpot paid", "used", false, false);
    for (let t = 0; t < 200; t++) {
      if (t === 40) s.multiball.jackpotLit = true;
      if (t > 0) s.multiball.tick();
      s.read.update();
      if (t >= 3) expect(s.read.level(LAMP_JACKPOT, 1), `step ${t}`).toBe(1);
    }
  });

  it("only the arrow of the lane that just paid is on in the dark half of their blink", () => {
    const s = stage("jackpot lit", "used", false, true);
    run(s.read, 20);
    s.targets.pay(740);
    run(s.read, 5);
    s.multiball.jackpotLit = false;
    const seen: number[][] = [];
    for (let t = 0; t < 60; t++) {
      s.read.update();
      seen.push([LAMP_ORBIT_740, LAMP_ORBIT_741].map((lamp) => s.read.level(lamp, 1)));
    }
    expect([seen[50]?.[0], seen[50]?.[1]]).toEqual([1, 0]);
    expect(seen[55]?.[0]).toBeLessThan(1);
  });
});

/** One row of the contract's table, for a step `t` after it began (12-UI-SPEC, "Two looks for lit"). */
interface LookRow {
  readonly row: number;
  readonly name: string;
  /** What the rules say in it, on top of a First Light that is lit. */
  readonly rules: (multiball: FakeMultiball) => void;
  readonly state?: GameState;
  readonly star: Aim;
  readonly suns: readonly [left: Aim, right: Aim];
  readonly rays: Aim;
}

describe("two looks for lit: every row of the table of 12-UI-SPEC (12-09, acceptance 1 to 3)", () => {
  const BLINK = blinkFrom(0);
  const NO_SUN = [DARK, DARK] as const;
  const DIM = [WAITS, WAITS] as const;
  const locked = (m: FakeMultiball): void => void (m.phase = "locked");
  const dawn =
    (jackpotLit: boolean, lockLit = false) =>
    (m: FakeMultiball): void =>
      void Object.assign(m, { phase: "running", jackpotLit, lockLit });
  const lit = (m: FakeMultiball): void => void (m.lockLit = true);
  const oneOfTwo = (m: FakeMultiball): void => void (m.progress = 1);
  const chance = (m: FakeMultiball): void => void (m.jackpotLit = true);
  const nothing = (): void => {};
  const HALF = [LIT, () => 0.25] as const;
  const ROWS: readonly LookRow[] = [
    { row: 1, name: "a catch starts it", rules: nothing, star: BLINK, suns: NO_SUN, rays: DARK },
    { row: 1, name: "one of two done", rules: oneOfTwo, star: BLINK, suns: HALF, rays: DARK },
    { row: 2, name: "a lock is lit too", rules: lit, star: BLINK, suns: DIM, rays: DARK },
    { row: 3, name: "jackpot lit", rules: dawn(true), star: WAITS, suns: NO_SUN, rays: LIT },
    { row: 3, name: "and the lock", rules: dawn(true, true), star: WAITS, suns: DIM, rays: LIT },
    { row: 4, name: "jackpot unlit", rules: dawn(false), star: WAITS, suns: NO_SUN, rays: DARK },
    { row: 4, name: "but the lock", rules: dawn(false, true), star: WAITS, suns: DIM, rays: DARK },
    { row: 5, name: "last chance", rules: chance, star: WAITS, suns: NO_SUN, rays: BLINK },
    {
      row: 5,
      name: "last chance, one of two done",
      rules: (m) => (chance(m), oneOfTwo(m)),
      star: WAITS,
      suns: HALF,
      rays: BLINK,
    },
    {
      row: 6,
      name: "last chance and a lit lock",
      rules: (m) => (chance(m), lit(m)),
      star: WAITS,
      suns: [BLINK, BLINK],
      rays: DARK,
    },
    { row: 7, name: "a ball is locked", rules: locked, star: WAITS, suns: [LIT, LIT], rays: DARK },
    ...(["tilted", "bonus"] as const).flatMap((state): LookRow[] => [
      { row: 8, name: state, rules: nothing, state, star: WAITS, suns: NO_SUN, rays: DARK },
      {
        row: 8,
        name: `${state}, lock`,
        rules: lit,
        state,
        star: WAITS,
        suns: [LIT, LIT],
        rays: DARK,
      },
    ]),
    {
      row: 9,
      name: "game over and attract",
      rules: lit,
      state: "game-over",
      star: DARK,
      suns: NO_SUN,
      rays: DARK,
    },
  ];

  it("has all nine rows of it", () => {
    expect([...new Set(ROWS.map(({ row }) => row))]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(ROWS).toHaveLength(16);
  });

  it.each(ROWS)("row $row, $name", ({ rules: change, state = "playing", star, suns, rays }) => {
    const { rules, lights, targets, missions } = goalRig();
    const multiball = new FakeMultiball();
    multiball.firstLight.ready = true;
    change(multiball);
    rules.state = state;
    const lamps = new LampTracker(lights, rules, targets, missions, multiball);
    const want = [
      [LAMP_FIRST_SAUCER, star],
      [LAMP_GOAL_SAUCER, DARK],
      [LAMP_LOCK_LEFT, suns[0]],
      [LAMP_LOCK_RIGHT, suns[1]],
      [LAMP_JACKPOT, rays],
    ] as const;
    const level = want.map(() => 0);
    for (let t = 0; t < 200; t++) {
      lamps.update();
      want.forEach(([lamp, aim], i) => {
        level[i] = faded(level[i] ?? NaN, aim?.(t) ?? NaN);
        expect(lamps.level(lamp, 1), `lamp ${lamp}, step ${t}`).toBeCloseTo(level[i], 5);
      });
      expect(bothAtOnePlace(lamps)).toEqual([]);
    }
  });
});

/** The situations of First Light in the contract, but for the one in which it is only lit. */
const COLUMNS = ["held", "running", "grace", "after"] as const;
type Column = (typeof COLUMNS)[number];
/** What the rules say of a lamp apart from First Light: "truth" in the contract. */
type Cell = "truth" | "lock" | Aim;
/** The arrows of an unlit jackpot blink from the step of the end on. */
const RELIGHT = blinkFrom(0);

/** "What each lamp does" (12-UI-SPEC): lamp, and its cells for held, running, grace and after. */
const EACH_LAMP: readonly (readonly [lamp: number, ...cells: readonly [Cell, Cell, Cell, Cell]])[] =
  [
    [LAMP_ROLLOVER_400, "truth", LIT, LIT, "truth"],
    [LAMP_ROLLOVER_401, "truth", LIT, LIT, "truth"],
    [LAMP_ROLLOVER_402, "truth", LIT, LIT, "truth"],
    [LAMP_SKILL_400, DARK, LIT, LIT, DARK],
    [LAMP_SKILL_401, DARK, LIT, LIT, DARK],
    [LAMP_SKILL_402, DARK, LIT, LIT, DARK],
    [LAMP_INLANE_500, "truth", LIT, LIT, "truth"],
    [LAMP_INLANE_501, "truth", LIT, LIT, "truth"],
    [LAMP_SAVE, LIT, LIT, DARK, DARK],
    [LAMP_SPINNER, "truth", "truth", "truth", "truth"],
    [LAMP_ORBIT_740, "truth", LIT, LIT, RELIGHT],
    [LAMP_ORBIT_741, "truth", LIT, LIT, RELIGHT],
    [LAMP_SAUCER, HELD, LIT, LIT, LIT],
    [LAMP_GOAL_BUMPERS, DARK, DARK, DARK, DARK],
    [LAMP_GOAL_SPINNER, DARK, DARK, DARK, DARK],
    [LAMP_GOAL_BANK, DARK, DARK, DARK, DARK],
    [LAMP_GOAL_ORBIT_740, DARK, DARK, DARK, DARK],
    [LAMP_GOAL_ORBIT_741, DARK, DARK, DARK, DARK],
    [LAMP_GOAL_SAUCER, DARK, DARK, DARK, DARK],
    [LAMP_LOCK_LEFT, "lock", "lock", "lock", "lock"],
    [LAMP_LOCK_RIGHT, "lock", "lock", "lock", "lock"],
    [LAMP_JACKPOT, DARK, LIT, LIT, DARK],
    [LAMP_FIRST_ORBIT_740, DARK, LIT, LIT, DARK],
    [LAMP_FIRST_ORBIT_741, DARK, LIT, LIT, DARK],
    [LAMP_FIRST_BANK, DARK, LIT, LIT, DARK],
    [LAMP_FIRST_SAUCER, LIT, LIT, LIT, DARK],
  ];

describe("what each of the 26 lamps does in First Light (12-09, 12 D-21, 12-UI-SPEC acceptance 1)", () => {
  /** Steps after which every light of the start is on, and every one of the end out. */
  const SETTLED = 130;

  it("has all 26 rows and four cells in each", () => {
    expect(EACH_LAMP.map(([lamp]) => lamp)).toEqual(Array.from({ length: 26 }, (_, i) => i));
    expect(EACH_LAMP.flatMap(([, ...cells]) => cells)).toHaveLength(104);
  });

  /**
   * First Light from its catch on. `truth`: everything else is lit too, or nothing is. `look` is
   * called for each step on which the lamps are settled, with its number in the column.
   */
  function play(
    truth: boolean,
    lock: "none" | "one of two" | "lit",
    look: (column: Column, t: number, lamps: LampTracker) => void,
  ): void {
    const { rules, lights, targets, missions } = goalRig();
    const multiball = new FakeMultiball();
    const lamps = new LampTracker(lights, rules, targets, missions, multiball);
    multiball.firstLight.ready = true;
    multiball.lockLit = lock === "lit";
    multiball.progress = lock === "one of two" ? 1 : 0;
    if (truth) {
      for (const id of [400, 401, 402]) lights.lit.add(id);
      for (const id of [500, 501]) rules.inlanes.add(id);
      targets.spinner = "steady";
      targets.orbitLit = true;
    }
    run(lamps, 200);
    const column = (name: Column, n: number): void => {
      for (let t = 0; t < n; t++) {
        lamps.update();
        multiball.tick();
        if (t >= SETTLED) look(name, t, lamps);
        expect(bothAtOnePlace(lamps), `${name}, step ${t}`).toEqual([]);
      }
    };
    targets.holdLeft = SAUCER_HOLD_STEPS;
    multiball.catchFirstLight();
    multiball.saveLamp = "steady";
    column("held", 200);
    targets.holdLeft = 0;
    multiball.startFirstLight();
    column("running", 400);
    multiball.saveLamp = "off";
    column("grace", 240);
    multiball.endFirstLight();
    column("after", 400);
  }

  it.each(
    [true, false].flatMap((truth) =>
      (["none", "one of two", "lit"] as const).map((lock) => ({ truth, lock })),
    ),
  )("everything else lit: $truth, lock $lock", ({ truth, lock }) => {
    const suns = {
      none: { [LAMP_LOCK_LEFT]: 0, [LAMP_LOCK_RIGHT]: 0 },
      "one of two": { [LAMP_LOCK_LEFT]: 1, [LAMP_LOCK_RIGHT]: 0.25 },
      lit: { [LAMP_LOCK_LEFT]: 0.4, [LAMP_LOCK_RIGHT]: 0.4 },
    }[lock] as Record<number, number>;
    const wrong: string[] = [];
    const blinking = new Map<number, number>();
    let looked = 0;
    play(truth, lock, (column, t, lamps) => {
      looked++;
      for (const [lamp, ...cells] of EACH_LAMP) {
        const cell = cells[COLUMNS.indexOf(column)];
        const is = lamps.level(lamp, 1);
        let want: number;
        if (cell === "truth") want = truth ? 1 : 0;
        else if (cell === "lock") want = suns[lamp] ?? NaN;
        else if (cell === RELIGHT) {
          want = faded(blinking.get(lamp) ?? is, RELIGHT(t));
          blinking.set(lamp, want);
        } else want = cell?.(t) ?? NaN;
        if (!(Math.abs(is - want) < 2e-5) && wrong.length < 20) {
          wrong.push(`lamp ${lamp}, ${column}, step ${t}: ${is}, not ${want}`);
        }
      }
    });
    expect(wrong).toEqual([]);
    expect(looked).toBe(70 + 270 + 110 + 270);
  });

  it("a goal waits while First Light is on, whatever else the missions say, and a lap of light ends with its catch", () => {
    for (const reduced of [false, true]) {
      const { rules, lights, targets, missions } = goalRig();
      const multiball = new FakeMultiball();
      multiball.firstLight.ready = true;
      const lamps = new LampTracker(lights, rules, targets, missions, multiball);
      run(lamps, 20);
      // Shutters: its goal, the bank, is also one of the stars.
      missions.complete(2);
      for (let t = 0; t < 4; t++) lamps.update(reduced);
      multiball.catchFirstLight();
      const seen: number[] = [];
      for (let t = 0; t < 400; t++) {
        if (t === 20) multiball.startFirstLight();
        if (t === 200) missions.start(0);
        lamps.update(reduced);
        multiball.tick();
        expect(bothAtOnePlace(lamps), `step ${t}`).toEqual([]);
        seen.push(Math.max(...GOAL_LAMPS.map((lamp) => lamps.level(lamp, 1))));
      }
      expect(Math.max(...seen.slice(15)), `reduced motion ${reduced}`).toBe(0);
    }
  });
});

describe("the save ring and the suns of a First Light that is played (12-09, 12 D-07, D-08, 12-UI-SPEC acceptance 9)", () => {
  it("steady from the catch to clock step 5,159, blinking to 5,399 and dark from 5,400 on, while a drain at 5,639 is saved; a lit lock glows at 0.4 all the time", () => {
    const g = makeLockGame({ finaleRules: true });
    const { firstLight } = g.multiball;
    const first = g.begin();
    g.from({ cup: null, arrow740: null, arrow741: null, rays: null, left: LIT, right: () => 0.25 });
    g.hitTarget(720);
    g.from({ left: blinkFrom(g.count() + 1), right: blinkFrom(g.count() + 1), diamond: DARK });
    g.hitTarget(721);
    g.steps(20);
    promoteToTop(g.game.ranks);
    g.from({ left: WAITS, right: WAITS, star: blinkFrom(g.count() + 1) });
    g.steps(50);
    g.aboveCup(first);
    // From the catch on: the ring, the star, and still the lock.
    g.from({ save: LIT, star: LIT });
    g.step();
    expect([g.multiball.getPhase(), firstLight.isOn()]).toEqual(["locked", true]);
    g.steps(300);
    g.fromWhen(
      () => firstLight.isRunning(),
      (n) => ({
        save: (at) => {
          const clock = at - n;
          if (clock <= 5159) return 1;
          return clock <= 5399 ? blinkFrom(5160)(clock) : 0;
        },
      }),
    );
    const second = g.launch();
    g.takeOut(first);
    while (firstLight.getStartAge() < 5638) g.step();
    const saves = g.session.getSaveCount();
    g.drainBall(second);
    expect([firstLight.getStartAge(), g.session.getSaveCount() - saves]).toEqual([5639, 1]);
    // The end, and then Double Dawn with a lock that waits.
    g.from({ star: DARK });
    g.step();
    expect([firstLight.getEndAge(), g.multiball.isLockLit()]).toEqual([0, true]);
    g.steps(200);
    g.checked();
  });
});

/** The start of First Light, as the contract has it (12-UI-SPEC, "The start"): step and lamp. */
const START: readonly (readonly [step: number, lamp: number])[] = [
  [0, LAMP_INLANE_500],
  [8, LAMP_FIRST_BANK],
  [16, LAMP_ORBIT_740],
  [24, LAMP_FIRST_ORBIT_740],
  [32, LAMP_ROLLOVER_400],
  [40, LAMP_SKILL_400],
  [48, LAMP_ROLLOVER_401],
  [56, LAMP_SKILL_401],
  [64, LAMP_SKILL_402],
  [72, LAMP_ROLLOVER_402],
  [80, LAMP_ORBIT_741],
  [88, LAMP_FIRST_ORBIT_741],
  [96, LAMP_INLANE_501],
  [104, LAMP_JACKPOT],
];
/** Its end (12-UI-SPEC, "The end: out again"): stars and rays at once, and the way back in turn. */
const OUT_AT_ONCE: readonly number[] = [
  LAMP_FIRST_ORBIT_740,
  LAMP_FIRST_ORBIT_741,
  LAMP_FIRST_BANK,
  LAMP_FIRST_SAUCER,
  LAMP_JACKPOT,
];
const OUT_IN_TURN: readonly (readonly [step: number, lamp: number])[] = [
  [8, LAMP_INLANE_501],
  [16, LAMP_ROLLOVER_402],
  [24, LAMP_SKILL_402],
  [32, LAMP_SKILL_401],
  [40, LAMP_ROLLOVER_401],
  [48, LAMP_SKILL_400],
  [56, LAMP_ROLLOVER_400],
  [64, LAMP_INLANE_500],
];
const FIRST_ARROWS: readonly number[] = [LAMP_ORBIT_740, LAMP_ORBIT_741];
/** Steps from its start to its end, while a ball is in play all the time (12 D-06, D-08). */
const FIRST_LIGHT_LENGTH = 5640;
/** Level of a lamp that comes on at `at` and stays, and of one that goes out at `at` for good. */
const onFrom = (at: number, t: number): number => Math.min(1, Math.max(0, (t - at + 1) / 4));
const outFrom = (at: number, t: number): number => Math.min(1, Math.max(0, 1 - (t - at + 1) / 15));

describe("the start of First Light and its end (12-09, FINAL-01, 12 D-14, D-15, D-18, D-21, 12-UI-SPEC acceptance 4 to 7)", () => {
  /** A real game in which First Light is lit, and the ball that starts it is right over the cup. */
  function lit() {
    const g = makeLockGame({ finaleRules: true });
    const { firstLight } = g.multiball;
    const first = g.begin();
    promoteToTop(g.game.ranks);
    g.steps(100);
    g.aboveCup(first);
    g.step();
    expect(firstLight.isOn()).toBe(true);
    const untilClock = (age: number): void => {
      while (firstLight.getStartAge() < age) g.step();
      expect(firstLight.getStartAge()).toBe(age);
    };
    const level = (lamp: number): number => g.lamps.level(lamp, 1);
    return { ...g, first, firstLight, untilClock, level };
  }
  /** The same with both balls in play, `TAKEN_OUT` steps after the start. */
  function started() {
    const g = lit();
    g.steps(50);
    const second = g.launch();
    expect(g.firstLight.getStartAge()).toBe(0);
    g.takeOut(g.first);
    return { ...g, second };
  }
  /** To the step on which the time is out. */
  const toTheEnd = (g: ReturnType<typeof lit>): void => {
    g.untilClock(FIRST_LIGHT_LENGTH - 1);
    g.step();
    expect(g.firstLight.getEndAge()).toBe(0);
  };

  it("has the 14 turns of the start and the 13 of the end that the contract gives", () => {
    expect(FIRST_LIGHT_ORDER).toEqual(START);
    expect([...FIRST_LIGHT_OUT].sort(([a, l], [b, m]) => a - b || l - m)).toEqual(
      [...OUT_AT_ONCE.map((lamp) => [0, lamp]), ...OUT_IN_TURN].sort(
        ([a = 0, l = 0], [b = 0, m = 0]) => a - b || l - m,
      ),
    );
    expect(new Set(START.map(([, lamp]) => lamp)).size).toBe(14);
  });

  it("lights its 14 lamps in their turns, and all stay on to the end; then stars and rays go at once and eight in turn, the arrows blink, and no sunrise follows", () => {
    const g = lit();
    const { firstLight, multiball, level } = g;
    const wrong: string[] = [];
    let [started, ended] = [0, 0];
    const rises = Array.from({ length: LAMP_COUNT }, () => 0);
    let before = levels(g.lamps);
    let rising = before.map(() => false);
    const check = (what: string, t: number, lamp: number, want: number): void => {
      const is = level(lamp);
      if (Math.abs(is - want) > 2e-5 && wrong.length < 20) {
        wrong.push(`lamp ${lamp}, ${what} ${t}: ${is.toFixed(3)}, not ${want.toFixed(3)}`);
      }
    };
    g.onStep.push(() => {
      const [age, end] = [firstLight.getStartAge(), firstLight.getEndAge()];
      const now = levels(g.lamps);
      if (age >= 0) {
        started++;
        for (const [at, lamp] of START) check("start", age, lamp, onFrom(at, age));
        if (age >= 107) for (const [, lamp] of START) check("lit", age, lamp, 1);
        check("start", age, LAMP_FIRST_SAUCER, 1);
        const up = now.map((l, lamp) => l > (before[lamp] ?? 0));
        up.forEach((is, lamp) => {
          if (is && !rising[lamp]) rises[lamp] = (rises[lamp] ?? 0) + 1;
        });
        rising = up;
      }
      if (end >= 0) {
        ended++;
        for (const lamp of OUT_AT_ONCE) check("end", end, lamp, outFrom(0, end));
        for (const [at, lamp] of OUT_IN_TURN) check("end", end, lamp, outFrom(at, end));
        for (const lamp of FIRST_ARROWS) if (end < 30) check("end", end, lamp, 1);
        // Blinking from then on: 30 steps out, with the usual fade.
        for (const lamp of FIRST_ARROWS) {
          const at = end % 60;
          if (at >= 44 || (at >= 4 && at < 30)) check("blink", end, lamp, at < 30 ? 1 : 0);
        }
        // The two suns are lamps of a sunrise alone here.
        for (const lamp of [LAMP_LOCK_LEFT, LAMP_LOCK_RIGHT]) check("end", end, lamp, 0);
      }
      before = now;
    });
    g.from({ star: null, diamond: null, bumpers: null, ...NOT_WATCHED, rays: null });
    g.steps(50);
    const second = g.launch();
    g.takeOut(g.first);
    toTheEnd(g);
    // The Double Dawn after it to its own end, which is on no clock.
    g.steps(400);
    expect([multiball.getPhase(), multiball.getStartAge()]).toEqual(["running", 1840]);
    g.drainBall(second);
    expect(multiball.isActive()).toBe(false);
    expect(wrong).toEqual([]);
    expect([started, ended]).toEqual([FIRST_LIGHT_LENGTH, 402]);
    // One rise for each lamp of the start. The other lamps: the star was on already.
    expect(START.map(([, lamp]) => rises[lamp])).toEqual(Array(14).fill(1));
  });

  it.each([1, 30, 59])(
    "the rays go out with the end, also when a jackpot was paid %i steps before it (12-PATTERNS, trap 3)",
    (before) => {
      const g = started();
      g.untilClock(FIRST_LIGHT_LENGTH - before - 1);
      g.hitTarget(720);
      expect([g.multiball.getJackpotAge(), g.firstLight.getJackpots()]).toEqual([0, 1]);
      while (g.firstLight.getEndAge() < 0) g.step();
      expect(g.multiball.getJackpotAge()).toBe(before);
      for (let t = 0; t < 80; t++) {
        expect(g.level(LAMP_JACKPOT), `step ${t} of the end`).toBeCloseTo(outFrom(0, t), 5);
        g.step();
      }
    },
  );

  it("a jackpot of the Double Dawn after it keeps its rays for 60 steps as ever, also within 60 steps of the end", () => {
    const { rules, lights, targets, missions } = goalRig();
    const multiball = new FakeMultiball();
    const lamps = new LampTracker(lights, rules, targets, missions, multiball);
    multiball.catchFirstLight();
    multiball.startFirstLight();
    for (let t = 0; t < 200; t++) {
      lamps.update();
      multiball.tick();
    }
    multiball.jackpotAge = 3;
    multiball.endFirstLight();
    const seen: number[] = [];
    for (let t = 0; t < 120; t++) {
      // An orbit has lit it again, and the other ball collects it on step 20.
      if (t === 20) multiball.jackpotAge = 0;
      lamps.update();
      seen.push(lamps.level(LAMP_JACKPOT, 1));
      multiball.tick();
    }
    expect(seen).toEqual(
      seen.map((_, t): unknown =>
        expect.closeTo(t < 20 ? outFrom(0, t) : t < 80 ? onFrom(20, t) : outFrom(80, t), 5),
      ),
    );
  });

  it("a lamp that the rules light stays lit through start and end", () => {
    const { rules, lights, targets, missions } = goalRig();
    const multiball = new FakeMultiball();
    const lamps = new LampTracker(lights, rules, targets, missions, multiball);
    lights.lit.add(401);
    rules.inlanes.add(500);
    multiball.catchFirstLight();
    run(lamps, 20);
    multiball.startFirstLight();
    for (let t = 0; t < 400; t++) {
      if (t === 200) multiball.endFirstLight();
      lamps.update();
      multiball.tick();
      expect([lamps.level(LAMP_ROLLOVER_401, 1), lamps.level(LAMP_INLANE_500, 1)]).toEqual([1, 1]);
    }
    expect(lamps.level(LAMP_ROLLOVER_400, 1)).toBe(0);
  });

  it("both balls lost 10 steps after the end: the rest goes out at once, and a ball served within the 64 steps lights none of it again", () => {
    const g = started();
    toTheEnd(g);
    g.steps(9);
    expect(g.firstLight.getEndAge()).toBe(9);
    const before = levels(g.lamps);
    expect(OUT_IN_TURN.slice(1).map(([, lamp]) => before[lamp])).toEqual(Array(7).fill(1));
    g.stepWith(
      { elementKind: "drain", elementId: 600, ballId: g.first },
      { elementKind: "drain", elementId: 600, ballId: g.second },
    );
    expect(g.session.getState()).toBe("bonus");
    // A bat ends the tally early.
    let fresh: LampTracker | null = null;
    let compared = 0;
    for (let n = 1; n <= 120; n++) {
      if (n > 1) g.step({}, n === 2 ? { leftPress: true } : n === 3 ? { leftRelease: true } : {});
      if (g.session.getState() === "playing" && !fresh) {
        expect(g.firstLight.getEndAge(), "served in time").toBeLessThan(40);
        const { reactive, session, targets, missions, multiball } = g.game;
        // Lamps that know nothing of the turn before.
        fresh = new LampTracker(reactive, session, targets, missions, multiball);
      }
      fresh?.update();
      for (const [, lamp] of OUT_IN_TURN) {
        const old = Math.max(0, (before[lamp] ?? NaN) - n / 15);
        // The skill shot of the new ball lights a chevron, and nothing else is on.
        if (!fresh) expect(g.level(lamp), `lamp ${lamp}, ${n} steps on`).toBeCloseTo(old, 5);
        else if (n > 40) {
          compared++;
          expect(g.level(lamp), `lamp ${lamp}, ${n} steps on`).toBe(fresh.level(lamp, 1));
        }
      }
    }
    expect(compared).toBe(80 * 8);
    expect([LAMP_ROLLOVER_400, LAMP_INLANE_500].map(g.level)).toEqual([0, 0]);
  });

  /** Nudges come 40 steps apart, and the fourth one tilts. */
  const tiltAfter = (g: ReturnType<typeof lit>, last: () => void = () => {}): void => {
    for (let n = 1; n <= 4; n++) {
      if (n === 4) last();
      g.step({ nudgeLeft: true });
      if (n < 4) g.steps(39);
    }
    expect(g.session.getState()).toBe("tilted");
  };

  it.each([-30, 0, 50, 3000, 5500])(
    "a tilt on clock step %i puts out everything that First Light has lit within 15 steps, all of it at once",
    (clock) => {
      const g = lit();
      g.until(() => g.session.isBallOnPlunger());
      const second = g.session.activeBallId;
      const toStart = (): void => {
        g.park(second, { x: 2.3, y: 3.2 });
      };
      let before: number[] = [];
      g.onStep.push(() => {
        if (g.session.getState() === "playing") before = levels(g.lamps);
      });
      if (clock === -30) tiltAfter(g);
      else if (clock === 0) tiltAfter(g, toStart);
      else if (clock === 50) {
        // The start comes between the second nudge and the third.
        g.step({ nudgeLeft: true });
        g.steps(39);
        g.step({ nudgeLeft: true });
        g.steps(29);
        toStart();
        g.steps(10);
        expect(g.firstLight.getStartAge()).toBe(9);
        g.step({ nudgeLeft: true });
        g.steps(39);
        g.step({ nudgeLeft: true });
      } else {
        toStart();
        g.step();
        g.takeOut(g.first);
        g.untilClock(clock - 121);
        tiltAfter(g);
      }
      expect([g.session.getState(), g.firstLight.isOn()]).toEqual(["tilted", false]);
      const on = before.filter((level) => level > 0).length;
      expect(on).toBeGreaterThanOrEqual(clock <= 0 ? 3 : 10);
      for (let n = 1; n <= 200; n++) {
        levels(g.lamps).forEach((is, lamp) => {
          // The ball in the cup is sent off, and its ring says so.
          if (lamp === LAMP_SAUCER) return;
          const want = Math.max(0, (before[lamp] ?? NaN) - n / 15);
          expect(is, `lamp ${lamp}, ${n} steps on`).toBeCloseTo(want, 4);
        });
        if (g.session.getState() !== "tilted") break;
        g.step();
      }
    },
  );

  it("a tilt on any step from the catch over the start to the end of the way back does the same", () => {
    const wrong: string[] = [];
    for (let at = -20; at < 330; at += 3) {
      const { rules, lights, targets, missions } = goalRig();
      const multiball = new FakeMultiball();
      const lamps = new LampTracker(lights, rules, targets, missions, multiball);
      multiball.catchFirstLight();
      for (let t = -20; t < at; t++) {
        if (t === 0) multiball.startFirstLight();
        if (t === 250) multiball.endFirstLight();
        lamps.update();
        multiball.tick();
      }
      const before = levels(lamps);
      rules.state = "tilted";
      multiball.endTurn();
      multiball.firstLight.endAge = -1;
      for (let n = 1; n <= 100; n++) {
        lamps.update();
        // Collected and not expected one by one: 300,000 expects took over 5 s.
        levels(lamps).forEach((is, lamp) => {
          const want = Math.max(0, (before[lamp] ?? NaN) - n / 15);
          if (!(Math.abs(is - want) < 1e-4)) wrong.push(`tilt ${at}, lamp ${lamp}, ${n} steps on`);
        });
      }
    }
    expect(wrong.slice(0, 20)).toEqual([]);
  });

  it("With reduced motion the lamps of First Light come on and go out together, and points and times are the same", () => {
    /** One First Light with two jackpots: what the rules say on each step, and the lamps. */
    const play = (reduced: boolean) => {
      const g = lit();
      const rules: string[] = [];
      const lamps: { start: number[][]; end: number[][] } = { start: [], end: [] };
      g.motion.reduced = reduced;
      g.onStep.push(() => {
        const { firstLight: light, multiball } = g;
        const [age, end] = [light.getStartAge(), light.getEndAge()];
        rules.push(
          [age, end, light.getStepsLeft(), light.getTotal(), multiball.getJackpotAge()].join() +
            `,${g.session.getScore()},${g.session.getState()}`,
        );
        if (age >= 0) lamps.start[age] = levels(g.lamps);
        if (end >= 0) lamps.end[end] = levels(g.lamps);
      });
      g.steps(50);
      g.launch();
      g.takeOut(g.first);
      g.untilClock(600);
      g.hitTarget(720);
      g.untilClock(5590);
      g.hitTarget(721);
      toTheEnd(g);
      g.steps(200);
      return { rules, lamps };
    };
    const [normal, reduced] = [play(false), play(true)];
    expect(reduced.rules).toEqual(normal.rules);
    expect(reduced.rules.length).toBeGreaterThan(FIRST_LIGHT_LENGTH);
    const { start, end } = reduced.lamps;
    for (const [t, now] of start.entries()) {
      const levelsNow = START.map(([, lamp]) => now[lamp]);
      if (levelsNow.some((level) => Math.abs((level ?? NaN) - onFrom(0, t)) > 1e-5)) {
        throw new Error(`start, step ${t}: ${levelsNow.join()}`);
      }
    }
    for (const [t, now] of end.entries()) {
      for (const lamp of [...OUT_AT_ONCE, ...OUT_IN_TURN.map(([, l]) => l)]) {
        expect(now[lamp], `end, lamp ${lamp}, step ${t}`).toBeCloseTo(outFrom(0, t), 5);
      }
    }
    // The arrows alone go on: they blink, a change of light and no movement.
    expect([20, 50, 70, 110].map((t) => FIRST_ARROWS.map((lamp) => end[t]?.[lamp]))).toEqual([
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 0],
    ]);
    // Control: without the setting the lamps of the start are not on together.
    expect(START.map(([, lamp]) => normal.lamps.start[3]?.[lamp])).toEqual([
      1,
      ...Array(13).fill(0),
    ]);
  });

  it("the setting taken back or set in the middle takes no light away that is on, and brings none back that is out", () => {
    const { rules, lights, targets, missions } = goalRig();
    const multiball = new FakeMultiball();
    const lamps = new LampTracker(lights, rules, targets, missions, multiball);
    multiball.catchFirstLight();
    multiball.startFirstLight();
    for (let t = 0; t < 200; t++) {
      lamps.update(t >= 20 && t < 30);
      multiball.tick();
      if (t < 24) continue;
      expect(
        START.map(([, lamp]) => lamps.level(lamp, 1)),
        `step ${t}`,
      ).toEqual(Array(14).fill(1));
    }
    multiball.endFirstLight();
    for (let t = 0; t < 100; t++) {
      lamps.update(t >= 20 && t < 30);
      multiball.tick();
      if (t < 34) continue;
      for (const [, lamp] of OUT_IN_TURN) expect(lamps.level(lamp, 1), `end, step ${t}`).toBe(0);
    }
  });
});

/** The turns of the sunrise (11-UI-SPEC, "The sunrise: start of Double Dawn"). */
const SUNRISE: readonly (readonly [number, readonly number[]])[] = [
  [0, [LAMP_INLANE_500]],
  [10, [LAMP_LOCK_LEFT]],
  [20, [LAMP_ORBIT_740]],
  [30, [LAMP_SKILL_400]],
  [40, [LAMP_ROLLOVER_400]],
  [48, [LAMP_INLANE_501]],
  [58, [LAMP_LOCK_RIGHT]],
  [68, [LAMP_ORBIT_741]],
  [78, [LAMP_SKILL_402]],
  [88, [LAMP_ROLLOVER_402]],
  [98, [LAMP_SKILL_401, LAMP_ROLLOVER_401]],
];
const SUNRISE_TURNS = SUNRISE.flatMap(([at, lamps]) => lamps.map((lamp) => [at, lamp] as const));
/** Level of a lamp of the sunrise whose turn is at step `at`, `t` steps after the start. */
function sunriseLevel(at: number, t: number): number {
  const age = t - at;
  if (age < 0) return 0;
  return age < 18 ? Math.min(1, (age + 1) / 4) : Math.max(0, 1 - (age - 17) / 15);
}

describe("the sunrise at the start of Double Dawn (11-UI-SPEC, The sunrise, acceptance 5)", () => {
  /** Double Dawn begins with the next update, and nothing else is lit but rays and ring. */
  function dawnRig() {
    const rig = goalRig();
    const multiball = new FakeMultiball();
    const lamps = new LampTracker(rig.lights, rig.rules, rig.targets, rig.missions, multiball);
    multiball.phase = "locked";
    run(lamps, 1);
    multiball.phase = "none";
    multiball.missionReady = false;
    run(lamps, 40);
    multiball.phase = "running";
    multiball.jackpotLit = true;
    multiball.startAge = -1;
    /** The step `t` of Double Dawn. */
    const at = (t: number, reduced = false): void => {
      multiball.startAge = t;
      lamps.update(reduced);
    };
    return { ...rig, multiball, lamps, at };
  }
  const ORBIT_ARROWS: readonly number[] = [LAMP_ORBIT_740, LAMP_ORBIT_741];
  /** Those that are on whatever the climb does. */
  const BESIDE: readonly number[] = [LAMP_JACKPOT, LAMP_SAUCER];

  it("has 12 lamps in 11 turns: the left side, the right side, and the middle lane", () => {
    expect(SUNRISE_ORDER).toEqual(SUNRISE_TURNS);
    expect(new Set(SUNRISE_TURNS.map(([, lamp]) => lamp)).size).toBe(12);
  });

  it("each lamp is on for 18 steps in its turn, once, all are dark by step 131, and no more than three are at full light", () => {
    const { lamps, at } = dawnRig();
    let most = 0;
    for (let t = 0; t < 400; t++) {
      at(t);
      const now = levels(lamps);
      for (const [turn, lamp] of SUNRISE_TURNS) {
        expect(now[lamp], `lamp ${lamp}, step ${t}`).toBeCloseTo(sunriseLevel(turn, t), 5);
      }
      const others = now.filter(
        (level, lamp) =>
          level > 0 && !BESIDE.includes(lamp) && !SUNRISE_TURNS.some(([, l]) => l === lamp),
      );
      expect(others, `step ${t}`).toEqual([]);
      most = Math.max(most, now.filter((l, lamp) => l === 1 && !BESIDE.includes(lamp)).length);
      if (t === 128) expect(now[LAMP_SKILL_401]).toBeGreaterThan(0);
      if (t >= 131)
        expect(now.filter((_, lamp) => !BESIDE.includes(lamp))).toEqual(Array(24).fill(0));
    }
    expect(most).toBe(3);
  });

  it.each(["tilted", "game-over"] as const)(
    "%s ends it on that step, with the usual fade",
    (state) => {
      const { rules, multiball, lamps, at } = dawnRig();
      for (let t = 0; t < 93; t++) at(t);
      const before = levels(lamps);
      expect(before.filter((level) => level > 0).length).toBeGreaterThan(4);
      rules.state = state;
      multiball.endTurn();
      const chase = state === "game-over" ? [LAMP_INLANE_500] : [];
      for (let n = 1; n <= 15; n++) {
        lamps.update();
        levels(lamps).forEach((level, lamp) => {
          if (chase.includes(lamp)) return;
          expect(level, `lamp ${lamp}, ${n} steps on`).toBeCloseTo(
            Math.max(0, (before[lamp] ?? 0) - n / 15),
            5,
          );
        });
      }
    },
  );

  it("a lamp shows the brighter of the climb and its own light", () => {
    const { rules, lights, lamps, at } = dawnRig();
    lights.lit.add(400);
    rules.inlanes.add(501);
    run(lamps, 10);
    for (let t = 0; t < 140; t++) {
      at(t);
      expect([lamps.level(LAMP_ROLLOVER_400, 1), lamps.level(LAMP_INLANE_501, 1)]).toEqual([1, 1]);
      expect(lamps.level(LAMP_INLANE_500, 1)).toBeCloseTo(sunriseLevel(0, t), 5);
    }
  });

  /** What comes on top of a sunrise, on which of its steps. Without a step it does not come. */
  interface OnTop {
    /** A mission begins here, and the arrows then blink on the clock of its goal until the lap. */
    readonly missionAt?: number;
    /** It is completed, and its lap begins. */
    readonly lapAt?: number;
    readonly paidAt?: number;
    /** A bat touches a ball, and a bumper takes that light back 3 steps later. */
    readonly touchedAt?: number;
  }

  /** The steps on which each lamp comes on from 120 steps before that sunrise on. */
  function dawnRises(
    { missionAt, lapAt = Infinity, paidAt, touchedAt = Infinity }: OnTop,
    limited = true,
  ): number[][] {
    const { targets, missions, multiball, lamps, at } = dawnRig();
    if (!limited) withoutLimit(lamps);
    const { rises, look } = watchRises(lamps);
    for (let t = -120; t < 400; t++) {
      if (t === missionAt) missions.start(0);
      if (t === lapAt) missions.complete(0);
      if (t === paidAt) multiball.jackpotLit = false;
      targets.orbitLit = t >= touchedAt && t < touchedAt + 3;
      if (t < 0) lamps.update();
      else at(t);
      look(t);
      for (const [turn, lamp] of SUNRISE_TURNS) {
        const lap = SWEEP.indexOf(lamp);
        const lapTurn = lapAt + 6 * lap;
        // An arrow has no turn in a lap from the start of Double Dawn to a second after 741's own.
        const without =
          lap < 0 || (ORBIT_ARROWS.includes(lamp) && lapTurn >= 0 && lapTurn < 68 + 120);
        const want = Math.max(sunriseLevel(turn, t), without ? 0 : sweepLevel(lap, t - lapAt));
        const is = lamps.level(lamp, 1);
        // Only a bat touch can use up the third time that the climb or the lap wanted (12 D-26).
        const heldBack = touchedAt < Infinity && t - (rises[lamp]?.at(-3) ?? -Infinity) < 120;
        if (is < want - 1e-5 && !heldBack) {
          throw new Error(`lamp ${lamp}, step ${t}, lap at ${lapAt}: ${is}, not ${want}`);
        }
      }
    }
    return rises;
  }

  /** How often any lamp comes on within a second, the light of a bat touch included. */
  function mostRises(onTop: OnTop, limited = true): number {
    return Math.max(
      ...dawnRises(onTop, limited).flatMap((all) =>
        all.map((t) => all.filter((u) => u >= t && u < t + 120).length),
      ),
    );
  }

  it("beside a lap of a completed mission both run, and each lamp comes on at most once for each", () => {
    let most = 0;
    for (let lapAt = -120; lapAt <= 130; lapAt++) most = Math.max(most, mostRises({ lapAt }));
    expect(most).toBe(2);
  });

  it("with the blink of an unlit jackpot no lamp comes on more than three times in a second", () => {
    // The blink is at most twice a second and the climb adds one: the limit of WCAG 2.3.1.
    let most = 0;
    // The first ball leaves the cup on step 60, so nothing can be paid before.
    for (let paidAt = 61; paidAt <= 180; paidAt++) most = Math.max(most, mostRises({ paidAt }));
    expect(most).toBe(3);
  });

  it("with a lap and an unlit jackpot at once no lamp comes on more than three times in a second either (R1-IN-07)", () => {
    let most = 0;
    for (let lapAt = -120; lapAt <= 190; lapAt += 9)
      for (let paidAt = 61; paidAt <= 190; paidAt += 7)
        most = Math.max(most, mostRises({ lapAt, paidAt }));
    expect(most).toBe(3);
  });

  it("nor when the arrows join the blink of a running mission (R1-IN-07)", () => {
    let most = 0;
    for (let missionAt = -60; missionAt < 0; missionAt += 3)
      for (let paidAt = 61; paidAt <= 121; paidAt += 3)
        most = Math.max(most, mostRises({ paidAt, missionAt }));
    expect(most).toBe(3);
  });

  it("nor when that mission is completed, and its lap comes on top (R1-IN-07)", () => {
    let most = 0;
    for (let missionAt = -60; missionAt < 0; missionAt += 12)
      for (let paidAt = 61; paidAt <= 190; paidAt += 13)
        for (let lapAt = 0; lapAt <= 190; lapAt += 11)
          most = Math.max(most, mostRises({ lapAt, paidAt, missionAt }));
    expect(most).toBe(3);
  });

  /** The made-up case of 11-REVIEW IN-01: four lights of an arrow in 113 steps. */
  const IN_01: OnTop = { missionAt: -48, touchedAt: 40, paidAt: 61 };

  it("with the light of a bat touch on top an arrow comes on three times, and the fourth waits until the second is over (12 D-26, 11-REVIEW IN-01)", () => {
    // On 132 the blink wants it a fourth time. Its first time was on 20, so it comes on 140.
    expect(dawnRises(IN_01)[LAMP_ORBIT_740]?.slice(0, 4)).toEqual([20, 40, 72, 140]);
  });

  it("control: without the limit it comes on a fourth time on step 132", () => {
    const rises = dawnRises(IN_01, false);
    expect(rises[LAMP_ORBIT_740]?.slice(0, 4)).toEqual([20, 40, 72, 132]);
    expect(fourthRises(rises)).toContainEqual([LAMP_ORBIT_740, [20, 40, 72, 132]]);
  });

  it("nor with a bat touch at any time beside mission, lap and unlit jackpot (12 D-26)", () => {
    let [most, without] = [0, 0];
    for (let touchedAt = -30; touchedAt <= 190; touchedAt += 20)
      for (let paidAt = 61; paidAt <= 190; paidAt += 43)
        for (const lapAt of [Infinity, 60]) {
          const onTop = { missionAt: -48, touchedAt, paidAt, lapAt };
          most = Math.max(most, mostRises(onTop));
          without = Math.max(without, mostRises(onTop, false));
        }
    expect([most, without]).toEqual([3, 4]);
  });

  it("an arrow turns with the lap again once a second has passed since its turn in the sunrise", () => {
    const { missions, lamps, at } = dawnRig();
    // Its place in the lap is the 13th, so 741 has its turn 72 steps after the lap began.
    for (let t = 0; t < 300; t++) {
      if (t === 120) missions.complete(0);
      at(t);
      expect(lamps.level(LAMP_ORBIT_741, 1), `step ${t}`).toBeCloseTo(
        Math.max(sunriseLevel(68, t), sweepLevel(12, t - 120)),
        5,
      );
    }
  });

  it("with reduced motion both suns are steady for 120 steps, and no other lamp of the climb comes on", () => {
    const { lamps, at } = dawnRig();
    for (let t = 0; t < 300; t++) {
      at(t, true);
      const sun = t < 120 ? Math.min(1, (t + 1) / 4) : Math.max(0, 1 - (t - 119) / 15);
      levels(lamps).forEach((level, lamp) => {
        if (BESIDE.includes(lamp)) return;
        const want = lamp === LAMP_LOCK_LEFT || lamp === LAMP_LOCK_RIGHT ? sun : 0;
        expect(level, `lamp ${lamp}, step ${t}`).toBeCloseTo(want, 5);
      });
    }
  });
});

/** Seed and length of the made-up game below. */
const MADE_UP_SEED = 1201;
const MADE_UP_STEPS = 100_000;

/**
 * Everything that lights a lamp, switched on and off by a seeded source: far more often than in a
 * game, but in the order of the rules. A hold has its 120 steps and only a tilt comes into it, and
 * no state is left again within half a second. Returns the steps on which each lamp came on.
 */
function madeUpRises(steps: number, limited: boolean): number[][] {
  const random = mulberry32(MADE_UP_SEED);
  const chance = (every: number): boolean => random() * every < 1;
  const pick = <T>(of: readonly [T, ...T[]]): T => of[Math.floor(random() * of.length)] ?? of[0];
  const PHASES = ["off", "steady", "blink"] as const;
  const { rules, lights, targets, missions } = goalRig();
  const multiball = new FakeMultiball();
  const lamps = new LampTracker(lights, rules, targets, missions, multiball);
  if (!limited) withoutLimit(lamps);
  const { rises, look } = watchRises(lamps);
  const toggle = (set: Set<number>, id: number): void => void (set.delete(id) || set.add(id));
  let [reduced, stateLeft, firstLeft] = [false, 0, 0];

  for (let n = 0; n < steps; n++) {
    multiball.tick();
    if (targets.holdLeft > 0) targets.holdLeft--;
    if (stateLeft > 0) stateLeft--;
    else if (chance(200)) {
      const next = pick<GameState>(["playing", "playing", "bonus", "tilted", "game-over"]);
      if (targets.holdLeft === 0 || next === "tilted") {
        rules.state = next;
        stateLeft = 60;
        if (next !== "playing") multiball.endTurn();
        if (next === "tilted") missions.tilt();
      }
    }
    // Bat touch, and the shot or the bumper that takes its light back.
    if (chance(30)) targets.orbitLit = !targets.orbitLit;
    if (chance(100)) targets.pay(pick([740, 741]));
    if (chance(50)) targets.spinner = pick(PHASES);
    if (chance(120)) rules.saveLamp = pick(PHASES);
    if (chance(120)) multiball.saveLamp = pick(PHASES);
    if (chance(60)) toggle(lights.lit, pick([400, 401, 402]));
    if (chance(60)) toggle(rules.inlanes, pick([500, 501]));
    if (chance(100)) {
      rules.phase = pick(["off", "rotating", "frozen"]);
      rules.litLane = rules.phase === "off" ? -1 : pick([400, 401, 402]);
    }
    if (chance(300)) {
      rules.shots++;
      rules.lastLane = pick([400, 401, 402]);
    }
    if (chance(100)) {
      if (multiball.firstLight.isOn()) missions.mission = NO_MISSION;
      else if (missions.mission === NO_MISSION) missions.start(pick([0, 1, 2, 3]));
      else if (chance(3)) missions.mission = NO_MISSION;
      else missions.complete(missions.mission);
    }
    if (rules.state === "playing") {
      if (targets.holdLeft === 0 && chance(300)) targets.holdLeft = SAUCER_HOLD_STEPS;
      // From the catch to the end of First Light its phase and its jackpot are its own.
      const free = !multiball.firstLight.isOn();
      if (free && chance(200)) {
        const was = multiball.phase;
        multiball.phase = pick(["none", "locked", "running"]);
        if (multiball.phase !== "running") multiball.startAge = -1;
        else if (was !== "running") Object.assign(multiball, { startAge: 0, jackpotLit: true });
      }
      if (free && chance(60)) {
        // A jackpot is paid, or an orbit lights it again.
        if (multiball.jackpotLit) multiball.jackpotAge = 0;
        multiball.jackpotLit = !multiball.jackpotLit;
      }
    }
    const { firstLight } = multiball;
    if (chance(100)) firstLight.ready = !firstLight.ready;
    if (firstLeft > 0) firstLeft--;
    else if (rules.state === "playing" && (firstLight.isOn() || chance(300))) {
      if (firstLight.isRunning()) multiball.endFirstLight();
      else if (firstLight.isOn()) multiball.startFirstLight();
      else {
        multiball.catchFirstLight();
        missions.mission = NO_MISSION;
      }
      firstLeft = firstLight.isRunning() ? pick([60, 150, 400]) : 30;
    }
    // Each main shot pays a jackpot while it runs, and its light stays on.
    if (firstLight.isRunning() && chance(60)) multiball.jackpotAge = 0;
    if (chance(60)) {
      multiball.lockLit = chance(2);
      multiball.progress = multiball.lockLit ? 0 : pick([0, 1]);
      multiball.missionReady = chance(2);
    }
    if (chance(5000)) reduced = !reduced;
    lamps.update(reduced);
    look(n);
  }
  return rises;
}

describe("no lamp comes on more than three times in a second, whatever comes together (12 D-26, WCAG 2.3.1)", () => {
  it.each([1, 60, 119])(
    "a lamp that is lit for the first time on update %i after the page loads is at full light 4 updates on: the limit does not count rises that never were",
    (first) => {
      const { lights, lamps } = makeRig();
      run(lamps, first - 1);
      lights.lit.add(400);
      for (let k = 1; k <= LAMP_FADE_IN_STEPS; k++) {
        lamps.update();
        expect(lamps.level(LAMP_ROLLOVER_400, 1)).toBeCloseTo(k / LAMP_FADE_IN_STEPS, 6);
      }
    },
  );

  /** The level of rollover 400 on steps 0 to 129: it comes on at 0, 40 and 80 and is wanted from 100 on. */
  function wantedAgain(limited: boolean): number[] {
    const { lights, lamps } = makeRig();
    if (!limited) withoutLimit(lamps);
    return Array.from({ length: 130 }, (_, n) => {
      if (n >= 100 || (n < 90 && n % 40 < 5)) lights.lit.add(400);
      else lights.lit.clear();
      lamps.update();
      return lamps.level(LAMP_ROLLOVER_400, 1);
    });
  }

  it("a lamp that came on at 0, 40 and 80 and is wanted again at 100 is dark until 119 and comes on at 120", () => {
    const level = wantedAgain(true);
    expect(level.slice(100, 120)).toEqual(Array(20).fill(0));
    expect(level.slice(120, 125)).toEqual([0.25, 0.5, 0.75, 1, 1]);
    expect(wantedAgain(false).slice(100, 104), "control").toEqual([0.25, 0.5, 0.75, 1]);
  });

  it("the shadow of the right sun counts as well: from it to full light the lamp comes on again", () => {
    /** The levels of the right sun, which goes from shadow to full light every 30 steps. */
    const suns = (limited: boolean) => {
      const { rules, lights, targets, missions } = goalRig();
      const multiball = new FakeMultiball();
      const lamps = new LampTracker(lights, rules, targets, missions, multiball);
      if (!limited) withoutLimit(lamps);
      const { rises, look } = watchRises(lamps);
      // No mission, whose goal lamp would blink beside them.
      Object.assign(multiball, { progress: 1, missionReady: false });
      let least = 1;
      for (let n = 0; n < 240; n++) {
        multiball.lockLit = n % 30 >= 20;
        lamps.update();
        look(n);
        if (n > 10) least = Math.min(least, lamps.level(LAMP_LOCK_RIGHT, 1));
      }
      return { fourths: fourthRises(rises), least };
    };
    // Held back it keeps the light it was allowed last, so the shadow stays.
    expect(suns(true)).toEqual({ fourths: [], least: LAMP_LOCK_SHADOW_LEVEL });
    expect(suns(false).fourths).toContainEqual([LAMP_LOCK_RIGHT, [0, 20, 50, 80]]);
  });

  it("the ring of the cup climbs before an eject all the same: the warning comes after the limit", () => {
    const { rules, targets, lamps } = makeRig();
    // It comes on at 0, 20 and 40, so the limit holds it back until 120.
    for (let n = 0; n < 60; n++) {
      rules.state = n % 20 < 4 ? "playing" : "bonus";
      lamps.update();
    }
    rules.state = "playing";
    run(lamps, 5);
    expect(lamps.level(LAMP_SAUCER, 1)).toBe(0);
    for (targets.holdLeft = SAUCER_WARN_STEPS; targets.holdLeft > 0; targets.holdLeft--) {
      lamps.update();
      const climb = 0.3 + 0.7 * (1 - targets.holdLeft / SAUCER_WARN_STEPS);
      expect(lamps.level(LAMP_SAUCER, 1), `${targets.holdLeft} left`).toBeCloseTo(climb, 5);
    }
    lamps.update();
    expect(lamps.level(LAMP_SAUCER, 1)).toBe(1);
  });

  it("100,000 steps of a made-up game that switches every light on and off: none of the 26 lamps does", () => {
    const rises = madeUpRises(MADE_UP_STEPS, true);
    expect(fourthRises(rises)).toEqual([]);
    // Each of them has something to say in it.
    expect(Math.min(...rises.map((all) => all.length))).toBeGreaterThan(20);
  }, 30_000);

  it("control: without the limit the same made-up game breaks it", () => {
    const fourths = fourthRises(madeUpRises(MADE_UP_STEPS, false));
    expect(fourths).toContainEqual([LAMP_ORBIT_740, [957, 986, 1001, 1051]]);
    expect(fourths).toContainEqual([LAMP_SPINNER, [15152, 15167, 15227, 15256]]);
    // How often in all, and on how many lamps.
    expect([fourths.length, new Set(fourths.map(([lamp]) => lamp)).size]).toEqual([281, 10]);
  }, 30_000);

  // The two of 211 seeded games in which 11-REVIEW IN-01 saw it, played once for both lamps.
  it.each([
    [109, [[LAMP_ORBIT_740, [2423, 2452, 2487, 2532]]]],
    [
      127,
      [
        [LAMP_ORBIT_740, [13451, 13511, 13546, 13553]],
        [LAMP_ORBIT_741, [13451, 13511, 13546, 13553]],
      ],
    ],
  ])(
    "nor in the game of seed %i with the real rules, and without the limit it does",
    (seed, expected) => {
      const seen: { lamps: LampTracker; watch: ReturnType<typeof watchRises> }[] = [];
      playMultiballGame(1000 / 60, seed, {
        onStep: (step, _counts, { reactive, session, targets, missions, multiball }) => {
          if (step === 0) {
            for (const limited of [true, false]) {
              const lamps = new LampTracker(reactive, session, targets, missions, multiball);
              if (!limited) withoutLimit(lamps);
              seen.push({ lamps, watch: watchRises(lamps) });
            }
          }
          for (const { lamps, watch } of seen) {
            lamps.update();
            watch.look(step);
          }
        },
      });
      const [limited, control] = seen.map(({ watch }) => fourthRises(watch.rises));
      expect(limited).toEqual([]);
      expect(control).toEqual(expected);
    },
    30_000,
  );
});

/** Whole games of the aiming player from Dawnwarden: First Light, and all that comes after it. */
describe("no lamp comes on more than three times in a second in games from Dawnwarden (12-09, 12 D-26, 12-UI-SPEC acceptance 8)", () => {
  it.each([
    // Long after First Light, whose own lights bring no such case.
    [12, LAMP_SPINNER, [18827, 18887, 18923, 18940]],
    [27, LAMP_ORBIT_740, [10734, 10762, 10801, 10836]],
  ] as const)(
    "seed %i with the real rules, and without the limit lamp %i does",
    (seed, lamp, steps) => {
      const seen: { lamps: LampTracker; watch: ReturnType<typeof watchRises> }[] = [];
      let [step, ends] = [0, 0];
      const both: string[] = [];
      playMissionGame("aiming", seed, {
        lockRules: true,
        finaleRules: true,
        onStep: ({ ranks, reactive, session, targets, missions, multiball }) => {
          if (step === 0) {
            promoteToTop(ranks);
            for (const limited of [true, false]) {
              const lamps = new LampTracker(reactive, session, targets, missions, multiball);
              if (!limited) withoutLimit(lamps);
              seen.push({ lamps, watch: watchRises(lamps) });
            }
          }
          for (const { lamps, watch } of seen) {
            lamps.update();
            watch.look(step);
            both.push(...bothAtOnePlace(lamps));
          }
          step++;
          ends = multiball.firstLight.getEndCount();
        },
      });
      expect(ends).toBe(1);
      const [limited, control] = seen.map(({ watch }) => fourthRises(watch.rises));
      expect(limited).toEqual([]);
      expect(both).toEqual([]);
      expect(control).toEqual([[lamp, steps]]);
      // First Light was in it: each star came on.
      expect(STARS.map((star) => (seen[0]?.watch.rises[star.lamp]?.length ?? 0) > 0)).toEqual(
        Array(4).fill(true),
      );
    },
    60_000,
  );
});

describe("without First Light every lamp is on every step as it was before it (12-09, 12 D-31)", () => {
  /**
   * FNV-1a over the levels of the 22 older lamps on every step of a game of the aiming player. Every
   * other 1,000 steps are played with reduced motion. `top`: from the top rank on, from its first step.
   */
  function lampsOf(seed: number, finaleRules: boolean, top: boolean) {
    let lamps: LampTracker | null = null;
    let [steps, hash, others, dawns] = [0, 0x811c9dc5, 0, 0];
    playMissionGame("aiming", seed, {
      lockRules: true,
      finaleRules,
      onStep: ({ ranks, reactive, session, targets, missions, multiball }) => {
        if (!lamps) {
          if (top) promoteToTop(ranks);
          lamps = new LampTracker(reactive, session, targets, missions, multiball);
        }
        lamps.update(steps % 2000 >= 1000);
        steps++;
        dawns = multiball.getStartCount();
        for (let lamp = 0; lamp < LAMP_COUNT; lamp++) {
          const level = Math.round(lamps.level(lamp, 1) * 1e5);
          if (lamp < 22) hash = Math.imul(hash ^ level, 0x01000193) >>> 0;
          else others += level;
        }
      },
    });
    return { steps, dawns, hash: hash.toString(16), others };
  }

  // The hashes were taken with lamps.ts of 2ced97e, before First Light had a lamp.
  it.each([
    ["the switch off", 8, false, false, { steps: 8063, dawns: 1, hash: "d829c363" }],
    [
      "the switch on, and never at Dawnwarden",
      8,
      true,
      false,
      { steps: 8063, dawns: 1, hash: "d829c363" },
    ],
    [
      "the switch off, at Dawnwarden",
      31,
      false,
      true,
      { steps: 10_427, dawns: 1, hash: "ad9ed314" },
    ],
  ] as const)(
    "%s: the game of seed %i",
    (_, seed, finaleRules, top, before) => {
      expect(lampsOf(seed, finaleRules, top)).toEqual({ ...before, others: 0 });
    },
    60_000,
  );
});
