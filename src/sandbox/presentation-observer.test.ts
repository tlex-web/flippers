import { describe, it, expect } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import { CueQueue, type CueKind, type FlashSink } from "../app/cue-queue";
import { RECIPES } from "../audio/recipes";
import { BonusCounters, BonusTally } from "../game/bonus";
import { SKILL_SHOT_MAX_POINTS, type NudgeDir } from "../game/tuning";
import {
  GameSession,
  type GameState,
  type GameSessionWorld,
  type SaveKind,
} from "../game/game-session";
import { BALL_RADIUS_M } from "../physics/constants";
import type { BallId, CollisionEvent } from "../physics/types";
import { PLUNGER_REST, TABLE_SPEC } from "../table/spec";
import {
  PresentationObserver,
  type ObserverFirstLight,
  type ObserverFlippers,
  type ObserverFx,
  type ObserverMissions,
  type ObserverMultiball,
  type ObserverPlunger,
  type ObserverSession,
  type ObserverTargets,
} from "./presentation-observer";

/**
 * Unit proof for the presentation observer (plan 05-05, AUD-01): hand-rolled
 * mutable fakes for the session and plunger getters, a real CueQueue and a spy
 * FlashSink. Each case mutates the fakes between observe() calls, exactly as a
 * fixed step would, and reads back the cues that step pushed.
 */

const DRAIN = 600;

class FakeSession implements ObserverSession {
  state: GameState = "game-over";
  ball = 0;
  warning = false;
  skillShots = 0;
  lastSkillValue = 0;
  lastSkillLane = -1;
  drains = 0;
  /** Balls that are left after the step. */
  balls = 0;
  nudges = 0;
  lastNudgeDir: NudgeDir = "left";
  saves = 0;
  reserves = 0;
  lastSaveKind: SaveKind | "none" = "none";
  newBests = 0;
  givenUp = 0;
  givenUpX = NaN;
  givenUpY = NaN;
  /** The ball given up before that one. */
  earlierX = NaN;
  earlierY = NaN;
  elapsed = 0;
  readonly tally = new BonusTally();
  getState(): GameState {
    return this.state;
  }
  getBall(): number {
    return this.ball;
  }
  isWarning(): boolean {
    return this.warning;
  }
  getSkillShotCount(): number {
    return this.skillShots;
  }
  getLastSkillValue(): number {
    return this.lastSkillValue;
  }
  getLastSkillLane(): number {
    return this.lastSkillLane;
  }
  getDrainCount(): number {
    return this.drains;
  }
  getBallCount(): number {
    return this.balls;
  }
  getNudgeCount(): number {
    return this.nudges;
  }
  getLastNudgeDir(): NudgeDir {
    return this.lastNudgeDir;
  }
  getSaveCount(): number {
    return this.saves;
  }
  getReserveCount(): number {
    return this.reserves;
  }
  getLastSaveKind(): SaveKind | "none" {
    return this.lastSaveKind;
  }
  getNewBestCount(): number {
    return this.newBests;
  }
  getGiveUpCount(): number {
    return this.givenUp;
  }
  getLastGiveUpX(back = 0): number {
    return back === 0 ? this.givenUpX : this.earlierX;
  }
  getLastGiveUpY(back = 0): number {
    return back === 0 ? this.givenUpY : this.earlierY;
  }
  isBonusForfeit(): boolean {
    return this.state === "bonus" && this.tally.forfeit;
  }
  getBonusTally(): Readonly<BonusTally> {
    return this.tally;
  }
  getBonusElapsed(): number {
    return this.elapsed;
  }
  /**
   * Drain the ball as the session does: the drain counter rises and the state
   * enters "bonus" at elapsed 0 with a tally of these counters (a forfeit when
   * `forfeit`); the ball number is unchanged. `parts` counts for targets, spins and orbits each.
   */
  drain(rollovers = 0, inlanes = 0, banks = 0, forfeit = false, parts = 0, rank = 1): void {
    const c = new BonusCounters(true);
    c.rollovers = rollovers;
    c.inlanes = inlanes;
    c.banks = banks;
    c.targets = parts;
    c.spins = parts;
    c.orbits = parts;
    this.tally.snapshot(c, rank);
    if (forfeit) this.tally.markForfeit();
    this.drains++;
    this.state = "bonus";
    this.elapsed = 0;
  }
}

class FakePlunger implements ObserverPlunger {
  releases = 0;
  lastCharge = 0;
  getReleaseCount(): number {
    return this.releases;
  }
  getLastReleaseCharge(): number {
    return this.lastCharge;
  }
  selfLaunches = 0;
  getSelfLaunchCount(): number {
    return this.selfLaunches;
  }
}

class FakeFlippers implements ObserverFlippers {
  readonly on: number[] = [0, 0];
  readonly off: number[] = [0, 0];
  getCoilOnCount(id: number): number {
    return this.on[id] ?? 0;
  }
  getCoilOffCount(id: number): number {
    return this.off[id] ?? 0;
  }
}

/** Settable counters of the drop bank (09-15) and the saucer (09-19). */
class FakeTargets implements ObserverTargets {
  clears = 0;
  sweeps = 0;
  sweepValue = 0;
  raises = 0;
  getClearCount(): number {
    return this.clears;
  }
  getSweepCount(): number {
    return this.sweeps;
  }
  getLastSweepValue(): number {
    return this.sweepValue;
  }
  getRaiseCount(): number {
    return this.raises;
  }
  orbitAge = -1;
  getOrbitAge(): number {
    return this.orbitAge;
  }
  catches = 0;
  warns = 0;
  ejects = 0;
  getCatchCount(): number {
    return this.catches;
  }
  getWarnCount(): number {
    return this.warns;
  }
  getEjectCount(): number {
    return this.ejects;
  }
}

/** Settable counters of the missions (10-07). */
class FakeMissions implements ObserverMissions {
  starts = 0;
  completions = 0;
  timeOuts = 0;
  promoted = false;
  seconds = 0;
  completionAge = -1;
  getStartCount(): number {
    return this.starts;
  }
  getCompletionCount(): number {
    return this.completions;
  }
  getTimeOutCount(): number {
    return this.timeOuts;
  }
  wasPromoted(): boolean {
    return this.promoted;
  }
  getSecondsLeft(): number {
    return this.seconds;
  }
  getCompletionAge(): number {
    return this.completionAge;
  }
}

/** Settable counters and the shown second of First Light (12-10). */
class FakeFirstLight implements ObserverFirstLight {
  catches = 0;
  starts = 0;
  ends = 0;
  jackpots = 0;
  seconds = 0;
  getCatchCount(): number {
    return this.catches;
  }
  getStartCount(): number {
    return this.starts;
  }
  getEndCount(): number {
    return this.ends;
  }
  getJackpotCount(): number {
    return this.jackpots;
  }
  getSecondsLeft(): number {
    return this.seconds;
  }
}

/** Settable counters of the lock, Double Dawn and the jackpots (11-14, 11-15). */
class FakeMultiball implements ObserverMultiball {
  readonly firstLight = new FakeFirstLight();
  jackpots = 0;
  jackpotAge = -1;
  jackpotNumber = 0;
  promoted = false;
  getJackpotCount(): number {
    return this.jackpots;
  }
  getJackpotAge(): number {
    return this.jackpotAge;
  }
  getJackpotNumber(): number {
    return this.jackpotNumber;
  }
  didJackpotPromote(): boolean {
    return this.promoted;
  }
  /** The shots that paid, the latest one last. */
  readonly shots: number[] = [];
  getJackpotShot(back = 0): number {
    return this.shots[this.shots.length - 1 - back] ?? -1;
  }
  lockLits = 0;
  locks = 0;
  starts = 0;
  relits = 0;
  ends = 0;
  active = false;
  getLockLitCount(): number {
    return this.lockLits;
  }
  getLockCount(): number {
    return this.locks;
  }
  getStartCount(): number {
    return this.starts;
  }
  getRelitCount(): number {
    return this.relits;
  }
  getEndCount(): number {
    return this.ends;
  }
  isActive(): boolean {
    return this.active;
  }
  /** Pay jackpot `number` of the multiball at element `shot`, as the rules do on the step of a catch. */
  pay(number: number, promoted = false, shot = 750): void {
    this.jackpots++;
    this.shots.push(shot);
    this.jackpotNumber = number;
    this.promoted = promoted;
    this.jackpotAge = 0;
  }
  /** Pay a jackpot of First Light at element `shot`: Double Dawn's number does not move. */
  payFinale(shot: number): void {
    this.pay(0, false, shot);
    this.firstLight.jackpots++;
  }
}

/** Flipper ids the observer watches (left 0, right 1). */
const FLIPPER_IDS: readonly number[] = [0, 1];

class SpyFlash implements FlashSink {
  readonly records: { id: number; strength: number }[] = [];
  record(elementId: number, strength: number): void {
    this.records.push({ id: elementId, strength });
  }
}

/**
 * Records every effects call as "nudge:<dir>", "tilt" or "drain" (06-09), and
 * "skill:<lane>" or "save:<kind>" (06-13), and "clear" or
 * "lost:<x>,<y>" (09-15), "catch" or "eject" (09-19), and "jackpot:<shot>" (11-14, 12-03).
 */
class SpyFx implements ObserverFx {
  readonly calls: string[] = [];
  onNudge(dir: NudgeDir): void {
    this.calls.push(`nudge:${dir}`);
  }
  onTilt(): void {
    this.calls.push("tilt");
  }
  onDrain(): void {
    this.calls.push("drain");
  }
  onSkillShot(laneId: number): void {
    this.calls.push(`skill:${laneId}`);
  }
  onSave(kind: SaveKind | "none"): void {
    this.calls.push(`save:${kind}`);
  }
  onBankClear(): void {
    this.calls.push("clear");
  }
  onGiveUp(x: number, y: number): void {
    this.calls.push(`lost:${x},${y}`);
  }
  onSaucerCatch(): void {
    this.calls.push("catch");
  }
  onSaucerEject(): void {
    this.calls.push("eject");
  }
  onJackpot(elementId: number): void {
    this.calls.push(`jackpot:${elementId}`);
  }
}

interface Rig {
  session: FakeSession;
  plunger: FakePlunger;
  flippers: FakeFlippers;
  cues: CueQueue;
  flash: SpyFlash;
  fx: SpyFx;
  targets: FakeTargets;
  missions: FakeMissions;
  multiball: FakeMultiball;
  observer: PresentationObserver;
}

function rig(state: GameState = "game-over", ball = 0): Rig {
  const session = new FakeSession();
  session.state = state;
  session.ball = ball;
  const plunger = new FakePlunger();
  const flippers = new FakeFlippers();
  const cues = new CueQueue();
  const flash = new SpyFlash();
  const fx = new SpyFx();
  const targets = new FakeTargets();
  const missions = new FakeMissions();
  const multiball = new FakeMultiball();
  const observer = new PresentationObserver(
    cues,
    flash,
    session,
    plunger,
    DRAIN,
    flippers,
    FLIPPER_IDS,
    fx,
    targets,
    missions,
    multiball,
  );
  return { session, plunger, flippers, cues, flash, fx, targets, missions, multiball, observer };
}

/** Run one observe() and return the kinds it pushed (then clear the ring). */
function step(r: Rig): CueKind[] {
  r.cues.clear();
  r.observer.observe();
  const out: CueKind[] = [];
  for (let i = 0; i < r.cues.size; i++) {
    const c = r.cues.at(i);
    if (c) out.push(c.kind);
  }
  return out;
}

describe("PresentationObserver: game-event cues (05-05)", () => {
  it("construction then observe() with nothing changed pushes nothing", () => {
    const r = rig("playing", 2);
    r.session.warning = false;
    expect(step(r)).toEqual([]);
    expect(step(r)).toEqual([]);
    expect(r.flash.records).toEqual([]);
  });

  it("construction snapshots a non-zero release count, so the first observe pushes no launch", () => {
    const session = new FakeSession();
    const plunger = new FakePlunger();
    plunger.releases = 5;
    plunger.lastCharge = 0.4;
    const cues = new CueQueue();
    const observer = new PresentationObserver(
      cues,
      new SpyFlash(),
      session,
      plunger,
      DRAIN,
      new FakeFlippers(),
      FLIPPER_IDS,
    );
    observer.observe();
    expect(cues.size).toBe(0);
  });

  it("game-over/0 -> playing/1 pushes exactly start", () => {
    const r = rig("game-over", 0);
    r.session.state = "playing";
    r.session.ball = 1;
    expect(step(r)).toEqual(["start"]);
    const c = r.cues.at(0);
    expect(c?.elementId).toBe(-1);
    expect(c?.strength).toBe(1);
    expect(r.flash.records).toEqual([]);
  });

  it("a new game after game over (ball 3 -> 1) is a start, not a drain", () => {
    const r = rig("game-over", 3);
    r.session.state = "playing";
    r.session.ball = 1;
    expect(step(r)).toEqual(["start"]);
  });

  it("a drain-count increment (ball unchanged, bonus) pushes drain on element 600 and flashes the drain apron", () => {
    const r = rig("playing", 1);
    r.session.drain();
    expect(r.session.ball).toBe(1);
    expect(step(r)).toEqual(["drain"]);
    const c = r.cues.at(0);
    expect(c?.elementId).toBe(DRAIN);
    expect(c?.strength).toBe(1);
    expect(r.flash.records).toEqual([{ id: DRAIN, strength: 1 }]);
  });

  it("the later serve (ball increment after the tally) pushes no second drain", () => {
    const r = rig("playing", 1);
    r.session.drain();
    step(r);
    r.session.elapsed = 60;
    step(r);
    r.session.state = "playing";
    r.session.ball = 2;
    r.session.elapsed = 0;
    expect(step(r)).toEqual([]);
    expect(r.flash.records).toEqual([{ id: DRAIN, strength: 1 }]);
  });

  it("a ball increment with no drain-count increment pushes nothing (the drain is never inferred)", () => {
    const r = rig("playing", 1);
    r.session.ball = 2;
    expect(step(r)).toEqual([]);
    expect(r.flash.records).toEqual([]);
  });

  it("a tilted drain (forfeit tally) pushes only drain", () => {
    const r = rig("tilted", 2);
    r.session.drain(3, 1, 1, true);
    expect(step(r)).toEqual(["drain"]);
  });

  it("drain on the last ball, then bonus -> game-over pushes gameOver only (its drain was already pushed)", () => {
    const r = rig("playing", 3);
    r.session.drain();
    expect(step(r)).toEqual(["drain"]);
    r.session.elapsed = 60;
    expect(step(r)).toEqual([]);
    r.session.state = "game-over";
    r.session.elapsed = 0;
    expect(step(r)).toEqual(["gameOver"]);
    expect(r.flash.records).toEqual([{ id: DRAIN, strength: 1 }]);
  });

  it("a tilt on the last ball: forfeit drain, then game-over pushes drain, then gameOver", () => {
    const r = rig("tilted", 3);
    r.session.drain(0, 0, 0, true);
    expect(step(r)).toEqual(["drain"]);
    r.session.state = "game-over";
    expect(step(r)).toEqual(["gameOver"]);
  });

  it("construction snapshots a non-zero drain count, so the first observe pushes no drain", () => {
    const session = new FakeSession();
    session.state = "playing";
    session.ball = 2;
    session.drains = 4;
    const cues = new CueQueue();
    const observer = new PresentationObserver(
      cues,
      new SpyFlash(),
      session,
      new FakePlunger(),
      DRAIN,
      new FakeFlippers(),
      FLIPPER_IDS,
    );
    observer.observe();
    expect(cues.size).toBe(0);
  });

  it("playing -> tilted pushes tilt once; a second observe while still tilted pushes nothing", () => {
    const r = rig("playing", 1);
    r.session.state = "tilted";
    expect(step(r)).toEqual(["tilt"]);
    expect(step(r)).toEqual([]);
  });

  it("playing -> bonus with a forfeit is a tilt that ended the turn on its own step (R1-WR-01)", () => {
    const r = rig("playing", 1);
    r.session.nudges = 1;
    r.session.drain(0, 0, 0, true);
    expect(step(r)).toEqual(["nudge", "tilt", "drain"]);
    expect(r.fx.calls).toEqual(["nudge:left", "tilt", "drain"]);
    // The forfeit goes on, and the tilt is not heard again.
    r.session.elapsed = 60;
    expect(step(r)).toEqual([]);
  });

  it("a turn that ends without a tilt never buzzes, also with nothing to tally", () => {
    const r = rig("playing", 1);
    r.session.drain();
    expect(r.session.tally.total).toBe(0);
    expect(step(r)).toEqual(["drain"]);
  });

  it("warning false -> true pushes warning; true -> true and true -> false push nothing", () => {
    const r = rig("playing", 1);
    r.session.warning = true;
    expect(step(r)).toEqual(["warning"]);
    expect(step(r)).toEqual([]);
    r.session.warning = false;
    expect(step(r)).toEqual([]);
  });

  it("a release-count increment with last charge 0.6 pushes launch at strength 0.6", () => {
    const r = rig("playing", 1);
    r.plunger.releases = 1;
    r.plunger.lastCharge = 0.6;
    expect(step(r)).toEqual(["launch"]);
    const c = r.cues.at(0);
    expect(c?.strength).toBeCloseTo(0.6, 12);
    expect(c?.elementId).toBe(-1);
    expect(step(r)).toEqual([]);
  });

  it("a sub-window tap (count up, last charge 0) pushes launch at strength 0", () => {
    const r = rig("playing", 1);
    r.plunger.releases = 1;
    r.plunger.lastCharge = 0;
    expect(step(r)).toEqual(["launch"]);
    expect(r.cues.at(0)?.strength).toBe(0);
  });

  it("game-over -> playing with a release in the same step pushes start then launch", () => {
    const r = rig("game-over", 0);
    r.session.state = "playing";
    r.session.ball = 1;
    r.plunger.releases = 1;
    r.plunger.lastCharge = 0.25;
    expect(step(r)).toEqual(["start", "launch"]);
  });
});

/** Kinds and element ids of one step, as one flat string ("kind@id,..."). */
function stepTagged(r: Rig): string {
  r.cues.clear();
  r.observer.observe();
  const out: string[] = [];
  for (let i = 0; i < r.cues.size; i++) {
    const c = r.cues.at(i);
    if (c) out.push(`${c.kind}@${String(c.elementId)}`);
  }
  return out.join(",");
}

describe("PresentationObserver: flipper coil cues (05-05 Task 2)", () => {
  it("an on-count increment for flipper 0 pushes flipperUp on element 0", () => {
    const r = rig("playing", 1);
    r.flippers.on[0] = 1;
    expect(stepTagged(r)).toBe("flipperUp@0");
    expect(stepTagged(r)).toBe("");
  });

  it("an off-count increment for flipper 1 pushes flipperDown on element 1", () => {
    const r = rig("playing", 1);
    r.flippers.off[1] = 1;
    expect(stepTagged(r)).toBe("flipperDown@1");
  });

  it("a same-step tap (both counts up by 1) pushes flipperUp then flipperDown", () => {
    const r = rig("playing", 1);
    r.flippers.on[0] = 1;
    r.flippers.off[0] = 1;
    expect(stepTagged(r)).toBe("flipperUp@0,flipperDown@0");
  });

  it("a tilt that drops both bats pushes flipperDown, flipperDown, tilt in that order", () => {
    const r = rig("playing", 1);
    r.session.state = "tilted";
    r.flippers.off[0] = 1;
    r.flippers.off[1] = 1;
    expect(stepTagged(r)).toBe("flipperDown@0,flipperDown@1,tilt@-1");
  });

  it("flipper cues sit after start and before launch", () => {
    const r = rig("game-over", 0);
    r.session.state = "playing";
    r.session.ball = 1;
    r.flippers.on[1] = 1;
    r.flippers.off[0] = 1;
    r.plunger.releases = 1;
    r.plunger.lastCharge = 0.5;
    expect(stepTagged(r)).toBe("start@-1,flipperUp@1,flipperDown@0,launch@-1");
  });

  it("construction snapshots the coil counts, so the first observe pushes nothing", () => {
    const session = new FakeSession();
    const flippers = new FakeFlippers();
    flippers.on[0] = 3;
    flippers.off[0] = 2;
    flippers.on[1] = 7;
    flippers.off[1] = 7;
    const cues = new CueQueue();
    const observer = new PresentationObserver(
      cues,
      new SpyFlash(),
      session,
      new FakePlunger(),
      DRAIN,
      flippers,
      FLIPPER_IDS,
    );
    observer.observe();
    expect(cues.size).toBe(0);
  });
});

describe("PresentationObserver: skill-shot sting (06-04, D-25)", () => {
  it("a playing step with no skill-shot increment pushes nothing", () => {
    const r = rig("playing", 1);
    r.session.lastSkillValue = 5000;
    r.session.lastSkillLane = 401;
    expect(step(r)).toEqual([]);
  });

  it("an increment with value 5000 on lane 401 pushes one skillShot on 401 at strength 0.2", () => {
    const r = rig("playing", 1);
    r.session.skillShots = 1;
    r.session.lastSkillValue = 5000;
    r.session.lastSkillLane = 401;
    r.cues.clear();
    r.observer.observe();
    expect(r.cues.size).toBe(1);
    const c = r.cues.at(0);
    expect(c?.kind).toBe("skillShot");
    expect(c?.elementId).toBe(401);
    expect(c?.strength).toBeCloseTo(0.2, 12);
    expect(SKILL_SHOT_MAX_POINTS).toBe(25000);
    expect(step(r)).toEqual([]);
  });

  it("a warning edge, a skill increment and a drain in one step push warning, skillShot, drain", () => {
    const r = rig("playing", 1);
    r.session.warning = true;
    r.session.skillShots = 1;
    r.session.lastSkillValue = 10000;
    r.session.lastSkillLane = 400;
    r.session.drains = 1;
    expect(step(r)).toEqual(["warning", "skillShot", "drain"]);
  });

  it("construction with count 3 pushes nothing on the first observe", () => {
    const session = new FakeSession();
    session.state = "playing";
    session.ball = 2;
    session.skillShots = 3;
    session.lastSkillValue = 15000;
    session.lastSkillLane = 402;
    const cues = new CueQueue();
    const observer = new PresentationObserver(
      cues,
      new SpyFlash(),
      session,
      new FakePlunger(),
      DRAIN,
      new FakeFlippers(),
      FLIPPER_IDS,
    );
    observer.observe();
    expect(cues.size).toBe(0);
  });

  it("a new game resetting the count to 0 pushes no skillShot", () => {
    const r = rig("game-over", 3);
    r.session.skillShots = 2;
    r.cues.clear();
    r.observer.observe();
    r.session.state = "playing";
    r.session.ball = 1;
    r.session.skillShots = 0;
    expect(step(r)).toEqual(["start"]);
  });
});

describe("PresentationObserver: bonus row ticks (06-06, D-25)", () => {
  it("a 3-row tally pushes one bonusTick on the drain step after the drain cue, then one at 48 and one at 96", () => {
    const r = rig("playing", 1);
    r.session.drain(3, 2, 1);
    expect(stepTagged(r)).toBe(`drain@${String(DRAIN)},bonusTick@-1`);
    expect(r.cues.size).toBe(2);
    expect(r.cues.at(1)?.strength).toBe(1);
    const ticks: number[] = [];
    for (let e = 1; e <= 264; e++) {
      r.session.elapsed = e;
      const kinds = step(r);
      if (kinds.length > 0) {
        expect(kinds).toEqual(["bonusTick"]);
        ticks.push(e);
      }
    }
    // TOTAL (elapsed 144) and every counted step in between push nothing.
    expect(ticks).toEqual([48, 96]);
  });

  it("six rows at rank 5 push seven, the rank row's last, and TOTAL pushes none (10 D-26)", () => {
    const r = rig("playing", 1);
    r.session.drain(1, 1, 1, false, 1, 5);
    expect(step(r)).toEqual(["drain", "bonusTick"]);
    const ticks = [0];
    for (let e = 1; e <= 456; e++) {
      r.session.elapsed = e;
      for (const kind of step(r)) {
        expect(kind).toBe("bonusTick");
        ticks.push(e);
      }
    }
    expect(ticks).toEqual([0, 48, 96, 144, 192, 240, 288]);
  });

  it("an all-zero tally pushes no bonusTick, whatever the rank", () => {
    const top = rig("playing", 1);
    top.session.drain(0, 0, 0, false, 0, 5);
    expect(step(top)).toEqual(["drain"]);
    const r = rig("playing", 1);
    r.session.drain(0, 0, 0);
    expect(step(r)).toEqual(["drain"]);
    for (let e = 1; e <= 60; e++) {
      r.session.elapsed = e;
      expect(step(r)).toEqual([]);
    }
  });

  it("a forfeit pushes no bonusTick", () => {
    const r = rig("tilted", 1);
    r.session.drain(3, 2, 1, true);
    expect(step(r)).toEqual(["drain"]);
    for (let e = 1; e <= 200; e++) {
      r.session.elapsed = e;
      expect(step(r)).toEqual([]);
    }
  });

  it("a skipped tally pushes no further tick, and the next ball's tally ticks again from row 0", () => {
    const r = rig("playing", 1);
    r.session.drain(3, 0, 1);
    expect(step(r)).toEqual(["drain", "bonusTick"]);
    r.session.elapsed = 10;
    expect(step(r)).toEqual([]);
    // A flipper press skips: the next ball is served.
    r.session.state = "playing";
    r.session.ball = 2;
    r.session.elapsed = 0;
    expect(step(r)).toEqual([]);
    r.session.drain(1, 0, 0);
    expect(step(r)).toEqual(["drain", "bonusTick"]);
  });

  it("construction mid-tally snapshots the revealed rows, so the first observe pushes nothing", () => {
    const session = new FakeSession();
    session.drain(3, 2, 1);
    session.elapsed = 50;
    const cues = new CueQueue();
    const observer = new PresentationObserver(
      cues,
      new SpyFlash(),
      session,
      new FakePlunger(),
      DRAIN,
      new FakeFlippers(),
      FLIPPER_IDS,
    );
    observer.observe();
    expect(cues.size).toBe(0);
    session.elapsed = 96;
    observer.observe();
    expect(cues.size).toBe(1);
    expect(cues.at(0)?.kind).toBe("bonusTick");
  });
});

describe("PresentationObserver: nudge thump and effects (06-09, D-17, D-25)", () => {
  it("a nudge-count increment with last dir right pushes one nudge on element 1 at strength 1 and calls fx.onNudge(right) once", () => {
    const r = rig("playing", 1);
    r.session.nudges = 1;
    r.session.lastNudgeDir = "right";
    expect(step(r)).toEqual(["nudge"]);
    const c = r.cues.at(0);
    expect(c?.elementId).toBe(1);
    expect(c?.strength).toBe(1);
    expect(r.fx.calls).toEqual(["nudge:right"]);
    expect(r.flash.records).toEqual([]);
  });

  it("the nudge cue carries its direction as the element id: left 0, right 1, up 2", () => {
    const r = rig("playing", 1);
    const dirs: readonly NudgeDir[] = ["left", "right", "up"];
    const tags: string[] = [];
    for (const dir of dirs) {
      r.session.nudges++;
      r.session.lastNudgeDir = dir;
      tags.push(stepTagged(r));
    }
    expect(tags).toEqual(["nudge@0", "nudge@1", "nudge@2"]);
    expect(r.fx.calls).toEqual(["nudge:left", "nudge:right", "nudge:up"]);
  });

  it("a step with no nudge-count increment pushes nothing and calls no effect", () => {
    const r = rig("playing", 1);
    r.session.lastNudgeDir = "up";
    expect(step(r)).toEqual([]);
    expect(step(r)).toEqual([]);
    expect(r.fx.calls).toEqual([]);
  });

  it("a tilting nudge pushes nudge then tilt and calls onNudge then onTilt", () => {
    const r = rig("playing", 1);
    r.session.nudges = 1;
    r.session.lastNudgeDir = "left";
    r.session.state = "tilted";
    expect(step(r)).toEqual(["nudge", "tilt"]);
    expect(r.fx.calls).toEqual(["nudge:left", "tilt"]);
  });

  it("nudge sits after launch and before tilt in the push order", () => {
    const r = rig("game-over", 0);
    r.session.state = "playing";
    r.session.ball = 1;
    r.flippers.on[0] = 1;
    r.flippers.off[1] = 1;
    r.plunger.releases = 1;
    r.session.nudges = 1;
    r.session.lastNudgeDir = "up";
    expect(stepTagged(r)).toBe("start@-1,flipperUp@0,flipperDown@1,launch@-1,nudge@2");
    r.session.nudges = 2;
    r.session.state = "tilted";
    r.session.warning = true;
    r.session.drains = 1;
    expect(step(r)).toEqual(["nudge", "tilt", "warning", "drain"]);
  });

  it("a drain-count increment calls fx.onDrain() once, after its cue", () => {
    const r = rig("playing", 1);
    r.session.drain();
    expect(step(r)).toEqual(["drain"]);
    expect(r.fx.calls).toEqual(["drain"]);
    r.session.elapsed = 60;
    step(r);
    expect(r.fx.calls).toEqual(["drain"]);
  });

  it("playing -> tilted calls fx.onTilt() once", () => {
    const r = rig("playing", 1);
    r.session.state = "tilted";
    step(r);
    step(r);
    expect(r.fx.calls).toEqual(["tilt"]);
  });

  it("construction snapshots a non-zero nudge count, so the first observe pushes no nudge", () => {
    const session = new FakeSession();
    session.state = "playing";
    session.nudges = 4;
    session.lastNudgeDir = "right";
    const cues = new CueQueue();
    const fx = new SpyFx();
    const observer = new PresentationObserver(
      cues,
      new SpyFlash(),
      session,
      new FakePlunger(),
      DRAIN,
      new FakeFlippers(),
      FLIPPER_IDS,
      fx,
    );
    observer.observe();
    expect(cues.size).toBe(0);
    expect(fx.calls).toEqual([]);
  });

  it("with fx null a nudge, a tilt and a drain push their cues and nothing throws", () => {
    const session = new FakeSession();
    session.state = "playing";
    const cues = new CueQueue();
    const observer = new PresentationObserver(
      cues,
      new SpyFlash(),
      session,
      new FakePlunger(),
      DRAIN,
      new FakeFlippers(),
      FLIPPER_IDS,
      null,
    );
    session.nudges = 1;
    session.lastNudgeDir = "right";
    session.state = "tilted";
    session.drains = 1;
    expect(() => {
      observer.observe();
    }).not.toThrow();
    const kinds: CueKind[] = [];
    for (let i = 0; i < cues.size; i++) {
      const c = cues.at(i);
      if (c) kinds.push(c.kind);
    }
    expect(kinds).toEqual(["nudge", "tilt", "drain"]);
  });
});

describe("PresentationObserver: save sting (06-10, D-10, D-25)", () => {
  it("a save-count increment with no drain (kickback) pushes exactly ballSave on no element at strength 1", () => {
    const r = rig("playing", 1);
    r.session.saves = 1;
    expect(step(r)).toEqual(["ballSave"]);
    const c = r.cues.at(0);
    expect(c?.elementId).toBe(-1);
    expect(c?.strength).toBe(1);
  });

  it("a backstop save (drain-count and save-count increments in one step) pushes drain then ballSave", () => {
    const r = rig("playing", 1);
    r.session.drains = 1;
    r.session.saves = 1;
    expect(step(r)).toEqual(["drain", "ballSave"]);
  });

  it("a step with no save increment pushes nothing", () => {
    const r = rig("playing", 1);
    r.session.saves = 1;
    step(r);
    expect(step(r)).toEqual([]);
  });

  it("construction with count 2 pushes nothing on the first observe", () => {
    const session = new FakeSession();
    session.state = "playing";
    session.ball = 2;
    session.saves = 2;
    const cues = new CueQueue();
    const observer = new PresentationObserver(
      cues,
      new SpyFlash(),
      session,
      new FakePlunger(),
      DRAIN,
      new FakeFlippers(),
      FLIPPER_IDS,
    );
    observer.observe();
    expect(cues.size).toBe(0);
  });

  it("ballSave sits after drain and before bonusTick in the push order", () => {
    const r = rig("playing", 1);
    r.session.drain(2, 0, 0);
    r.session.saves = 1;
    expect(step(r)).toEqual(["drain", "ballSave", "bonusTick"]);
  });
});

describe("PresentationObserver: high score fanfare (06-11, D-15, D-25)", () => {
  it("a new-best increment on the game-over step pushes highScore after gameOver on no element at strength 1", () => {
    const r = rig("bonus", 3);
    step(r);
    r.session.state = "game-over";
    r.session.newBests = 1;
    expect(step(r)).toEqual(["gameOver", "highScore"]);
    const c = r.cues.at(1);
    expect(c?.elementId).toBe(-1);
    expect(c?.strength).toBe(1);
  });

  it("a game over with no new-best increment pushes gameOver only", () => {
    const r = rig("bonus", 3);
    r.session.newBests = 1;
    step(r);
    r.session.state = "game-over";
    expect(step(r)).toEqual(["gameOver"]);
  });

  it("a held game-over after the fanfare pushes nothing", () => {
    const r = rig("bonus", 3);
    r.session.state = "game-over";
    r.session.newBests = 1;
    step(r);
    expect(step(r)).toEqual([]);
  });

  it("construction with a new-best count of 2 pushes nothing on the first observe", () => {
    const session = new FakeSession();
    session.state = "game-over";
    session.newBests = 2;
    const cues = new CueQueue();
    const observer = new PresentationObserver(
      cues,
      new SpyFlash(),
      session,
      new FakePlunger(),
      DRAIN,
      new FakeFlippers(),
      FLIPPER_IDS,
    );
    observer.observe();
    expect(cues.size).toBe(0);
  });
});

describe("PresentationObserver: skill-shot and save effects (06-13, D-19)", () => {
  it("a skill-count increment calls fx.onSkillShot(getLastSkillLane()) once, after its cue", () => {
    const r = rig("playing", 1);
    r.session.skillShots = 1;
    r.session.lastSkillLane = 402;
    r.session.lastSkillValue = 5000;
    expect(step(r)).toEqual(["skillShot"]);
    expect(r.fx.calls).toEqual(["skill:402"]);
    step(r);
    expect(r.fx.calls).toEqual(["skill:402"]);
  });

  it("a kickback save-count increment calls fx.onSave(kickback) once", () => {
    const r = rig("playing", 1);
    r.session.saves = 1;
    r.session.lastSaveKind = "kickback";
    expect(step(r)).toEqual(["ballSave"]);
    expect(r.fx.calls).toEqual(["save:kickback"]);
    step(r);
    expect(r.fx.calls).toEqual(["save:kickback"]);
  });

  it("a backstop save calls onDrain then fx.onSave(backstop), once each", () => {
    const r = rig("playing", 1);
    r.session.drains = 1;
    r.session.saves = 1;
    r.session.reserves = 1;
    r.session.lastSaveKind = "backstop";
    expect(step(r)).toEqual(["drain", "ballSave"]);
    expect(r.fx.calls).toEqual(["drain", "save:backstop"]);
  });

  it("a grace re-serve (drain and re-serve counts up, save count unchanged) pushes drain then ballSave and calls onDrain only, no save sparks (06-REVIEW WR-01)", () => {
    const r = rig("playing", 1);
    r.session.saves = 1;
    r.session.lastSaveKind = "kickback";
    step(r); // the kickback
    r.fx.calls.length = 0;
    r.session.drains = 1;
    r.session.reserves = 1;
    expect(step(r)).toEqual(["drain", "ballSave"]);
    expect(r.fx.calls).toEqual(["drain"]);
    expect(step(r)).toEqual([]);
  });

  it("a kickback and its grace re-serve on the same step push one ballSave, not two", () => {
    const r = rig("playing", 1);
    r.session.drains = 1;
    r.session.saves = 1;
    r.session.reserves = 1;
    r.session.lastSaveKind = "backstop";
    expect(step(r)).toEqual(["drain", "ballSave"]);
  });

  it("a step with no skill or save increment calls neither", () => {
    const r = rig("playing", 1);
    r.session.lastSkillLane = 401;
    r.session.lastSaveKind = "kickback";
    step(r);
    step(r);
    expect(r.fx.calls).toEqual([]);
  });

  it("construction snapshots non-zero skill and save counts, so the first observe calls neither", () => {
    const session = new FakeSession();
    session.state = "playing";
    session.skillShots = 2;
    session.saves = 3;
    const fx = new SpyFx();
    const observer = new PresentationObserver(
      new CueQueue(),
      new SpyFlash(),
      session,
      new FakePlunger(),
      DRAIN,
      new FakeFlippers(),
      FLIPPER_IDS,
      fx,
    );
    observer.observe();
    expect(fx.calls).toEqual([]);
  });
});

describe("PresentationObserver: the drop bank (09-15, TARG-02, COMBO-02)", () => {
  it("a sweep is one sweep cue on no element at full strength, and no effect", () => {
    const r = rig("playing", 1);
    r.targets.sweeps = 1;
    r.targets.sweepValue = 5000;
    expect(step(r)).toEqual(["sweep"]);
    expect(r.cues.at(0)).toEqual({ kind: "sweep", elementId: -1, strength: 1 });
    expect(r.fx.calls).toEqual([]);
    expect(step(r)).toEqual([]);
  });

  it("a cleared bank is one bankClear and its effect, and no flash", () => {
    const r = rig("playing", 1);
    r.targets.clears = 1;
    expect(step(r)).toEqual(["bankClear"]);
    expect(r.cues.at(0)).toEqual({ kind: "bankClear", elementId: -1, strength: 1 });
    expect(r.fx.calls).toEqual(["clear"]);
    expect(r.flash.records).toEqual([]);
    expect(step(r)).toEqual([]);
    expect(r.fx.calls).toEqual(["clear"]);
  });

  it("the drop that clears the bank never sounds as a sweep, whether it started one or made one longer", () => {
    const started = rig("playing", 1);
    Object.assign(started.targets, { clears: 1, sweeps: 1, sweepValue: 5000 });
    expect(step(started)).toEqual(["bankClear"]);
    expect(step(started), "nor a step later").toEqual([]);

    const longer = rig("playing", 1);
    Object.assign(longer.targets, { sweeps: 1, sweepValue: 5000 });
    expect(step(longer)).toEqual(["sweep"]);
    Object.assign(longer.targets, { clears: 1, sweepValue: 10_000 });
    expect(step(longer)).toEqual(["bankClear"]);
    expect(step(longer)).toEqual([]);
  });

  it("a sweep that grows without clearing the bank is heard again, and its count alone does not say so (09-09)", () => {
    const r = rig("playing", 1);
    Object.assign(r.targets, { sweeps: 1, sweepValue: 5000 });
    step(r);
    r.targets.sweepValue = 10_000;
    expect(step(r)).toEqual(["sweep"]);
    // The next sweep is of two again: the value falls and the count rises, one cue.
    Object.assign(r.targets, { sweeps: 2, sweepValue: 5000 });
    expect(step(r)).toEqual(["sweep"]);
    expect(step(r)).toEqual([]);
  });

  it("targets that rise are one bankReset, tilted or not", () => {
    for (const state of ["playing", "tilted", "game-over"] as const) {
      const r = rig(state, 1);
      r.targets.raises = 1;
      expect(step(r), state).toEqual(["bankReset"]);
      expect(r.fx.calls).toEqual([]);
      expect(step(r)).toEqual([]);
    }
  });

  it("construction snapshots the counters, and without targets nothing of the bank or the saucer is heard", () => {
    const targets = new FakeTargets();
    Object.assign(targets, { clears: 2, sweeps: 3, sweepValue: 5000, raises: 4 });
    Object.assign(targets, { catches: 5, warns: 5, ejects: 4 });
    for (const given of [targets, null]) {
      const cues = new CueQueue();
      const observer = new PresentationObserver(
        cues,
        new SpyFlash(),
        new FakeSession(),
        new FakePlunger(),
        DRAIN,
        new FakeFlippers(),
        FLIPPER_IDS,
        null,
        given,
      );
      observer.observe();
      expect(cues.size).toBe(0);
    }
  });
});

describe("PresentationObserver: the saucer (09-19, SCOOP-01, D-19, D-24)", () => {
  it("catch, warning and eject are one cue each, on no element, tilted or not", () => {
    for (const state of ["playing", "tilted"] as const) {
      const r = rig(state, 1);
      const seen: string[][] = [];
      for (const count of ["catches", "warns", "ejects"] as const) {
        r.targets[count]++;
        seen.push(step(r));
        expect(r.cues.at(0)).toMatchObject({ elementId: -1, strength: 1 });
        expect(step(r), `${count}, a step later`).toEqual([]);
      }
      expect(seen, state).toEqual([["saucerCatch"], ["saucerWarn"], ["saucerEject"]]);
      // The warning is the lamp's and the tone's: it has no effect of its own.
      expect(r.fx.calls).toEqual(["catch", "eject"]);
      expect(r.flash.records).toEqual([]);
    }
  });

  it("a ball sent off and another one caught on one step are heard in this order", () => {
    const r = rig("playing", 1);
    Object.assign(r.targets, { catches: 1, ejects: 1 });
    expect(step(r)).toEqual(["saucerEject", "saucerCatch"]);
    expect(r.fx.calls).toEqual(["eject", "catch"]);
  });
});

describe("PresentationObserver: a ball that ball search gives up (09-15, D-33, 06.2 WR-01)", () => {
  it("is one ballLost with its effect at the ball's last place, and no drain in sound, flash or shake", () => {
    const r = rig("tilted", 1);
    Object.assign(r.session, { givenUp: 1, givenUpX: 0.75, givenUpY: 5.25, state: "bonus" });
    r.session.tally.markForfeit();
    expect(step(r)).toEqual(["ballLost"]);
    expect(r.cues.at(0)).toEqual({ kind: "ballLost", elementId: -1, strength: 1 });
    expect(r.fx.calls).toEqual(["lost:0.75,5.25"]);
    expect(r.flash.records).toEqual([]);
    expect(step(r)).toEqual([]);
    expect(r.fx.calls).toEqual(["lost:0.75,5.25"]);
  });

  it("two on one step have a ring each at their own place (R1-IN-06)", () => {
    const r = rig("tilted", 1);
    Object.assign(r.session, { givenUp: 2, givenUpX: 2.5, givenUpY: 4 });
    Object.assign(r.session, { earlierX: 0.75, earlierY: 5.25, state: "bonus" });
    r.session.tally.markForfeit();
    expect(step(r)).toEqual(["ballLost", "ballLost"]);
    expect(r.fx.calls).toEqual(["lost:0.75,5.25", "lost:2.5,4"]);
  });

  it("a drain is no ballLost", () => {
    const r = rig("playing", 1);
    r.session.drain();
    expect(step(r)).toEqual(["drain"]);
    expect(r.fx.calls).toEqual(["drain"]);
  });

  it("construction snapshots the count, so the first observe pushes nothing", () => {
    const session = new FakeSession();
    session.givenUp = 3;
    const cues = new CueQueue();
    const fx = new SpyFx();
    const observer = new PresentationObserver(
      cues,
      new SpyFlash(),
      session,
      new FakePlunger(),
      DRAIN,
      new FakeFlippers(),
      FLIPPER_IDS,
      fx,
    );
    observer.observe();
    expect(cues.size).toBe(0);
    expect(fx.calls).toEqual([]);
  });
});

describe("PresentationObserver: the missions (10-07, 10 D-12, D-22, D-23)", () => {
  const whole = { elementId: -1, strength: 1 };

  it("a start, a time-out and each kind of completion are one cue, on no element, without an effect", () => {
    const cases = [
      [{ starts: 1 }, "missionStart"],
      [{ timeOuts: 1 }, "missionFail"],
      [{ completions: 1, promoted: false, completionAge: 0 }, "missionDone"],
      [{ completions: 1, promoted: true, completionAge: 0 }, "rankUp"],
    ] as const;
    for (const [change, kind] of cases) {
      const r = rig("playing", 1);
      Object.assign(r.missions, change);
      expect(step(r)).toEqual([kind]);
      expect(r.cues.at(0)).toEqual({ kind, ...whole });
      expect(step(r), `${kind}, a step later`).toEqual([]);
      expect(r.fx.calls).toEqual([]);
      expect(r.flash.records).toEqual([]);
    }
  });

  it("a completion without a promotion after one with it is missionDone again", () => {
    const r = rig("playing", 1);
    Object.assign(r.missions, { completions: 1, promoted: true });
    expect(step(r)).toEqual(["rankUp"]);
    Object.assign(r.missions, { completions: 2, promoted: false });
    expect(step(r)).toEqual(["missionDone"]);
  });

  it("the clock ticks when the shown second becomes 5, 4, 3, 2 and 1, once each, and not at 0", () => {
    const r = rig("playing", 1);
    const heard: [number, CueKind[]][] = [];
    for (const seconds of [40, 7, 6, 5, 5, 5, 4, 4, 3, 2, 2, 1, 1, 0, 0]) {
      r.missions.seconds = seconds;
      const kinds = step(r);
      if (kinds.length > 0) heard.push([seconds, kinds]);
    }
    expect(heard).toEqual([5, 4, 3, 2, 1].map((s) => [s, ["missionTick"]]));
  });

  it("a new mission, a completion and a failure change the shown second without a tick", () => {
    const r = rig("playing", 1);
    r.missions.seconds = 3;
    expect(step(r)).toEqual(["missionTick"]);
    r.missions.seconds = 40;
    expect(step(r)).toEqual([]);
    r.missions.seconds = 0;
    expect(step(r)).toEqual([]);
  });

  it("order of one step: fanfare, skill shot, saucer, start, time-out, tick, drain", () => {
    const r = rig("playing", 1);
    Object.assign(r.session, { skillShots: 1, lastSkillValue: 5000, lastSkillLane: 401 });
    Object.assign(r.targets, { catches: 1, ejects: 1 });
    // The age says that this fanfare is long over, so that the skill shot is heard.
    Object.assign(r.missions, { starts: 1, completions: 1, timeOuts: 1, seconds: 5 });
    Object.assign(r.missions, { completionAge: 1000 });
    r.session.drain();
    expect(step(r)).toEqual([
      "missionDone",
      "skillShot",
      "saucerEject",
      "saucerCatch",
      "missionStart",
      "missionFail",
      "missionTick",
      "drain",
    ]);
  });

  it("acceptance 20: a completion that also clears the bank, pays a sweep and a skill shot has one fanfare, and all effects", () => {
    for (const [promoted, fanfare] of [
      [true, "rankUp"],
      [false, "missionDone"],
    ] as const) {
      const r = rig("playing", 1);
      Object.assign(r.missions, { completions: 1, promoted, completionAge: 0 });
      Object.assign(r.targets, { clears: 1, sweeps: 1, sweepValue: 5000 });
      Object.assign(r.session, { skillShots: 1, lastSkillValue: 5000, lastSkillLane: 401 });
      expect(step(r)).toEqual([fanfare]);
      expect(r.fx.calls).toEqual(["skill:401", "clear"]);
      expect(step(r), "nor a step later").toEqual([]);
    }
  });

  /** One of each headline sound that comes from the observer, and what it does besides. */
  const HEADLINES: readonly (readonly [CueKind, (r: Rig) => void, readonly string[]])[] = [
    ["lockLit", (r) => void r.multiball.lockLits++, []],
    ["bankClear", (r) => void r.targets.clears++, ["clear"]],
    ["sweep", (r) => void r.targets.sweeps++, []],
    [
      "skillShot",
      (r) => void Object.assign(r.session, { skillShots: r.session.skillShots + 1 }),
      ["skill:-1"],
    ],
  ];

  it.each<[string, (r: Rig, age: number) => void]>([
    ["a completion", (r, age) => void (r.missions.completionAge = age)],
    ["a jackpot (11-15)", (r, age) => void (r.multiball.jackpotAge = age)],
  ])(
    "acceptance 20: the same for the 160 steps after %s, and each is heard again on step 161",
    (_, setAge) => {
      for (const [kind, happen, effects] of HEADLINES) {
        for (const [age, heard] of [
          [0, []],
          [1, []],
          [160, []],
          [161, [kind]],
          [-1, [kind]],
        ] as const) {
          const r = rig("playing", 1);
          setAge(r, age);
          happen(r);
          expect(step(r), `${kind} at age ${age}`).toEqual(heard);
          expect(r.fx.calls, `${kind} at age ${age}`).toEqual(effects);
          setAge(r, 1000);
          expect(step(r), `${kind} is not made up for later`).toEqual([]);
        }
      }
    },
  );

  it("acceptance 20: what happens to the ball or the game is heard over a fanfare, highScore above all", () => {
    const cases: readonly (readonly [readonly CueKind[], (r: Rig) => void])[] = [
      [["drain"], (r) => r.session.drain()],
      [["tilt"], (r) => void (r.session.state = "tilted")],
      [
        ["gameOver", "highScore"],
        (r) => void Object.assign(r.session, { state: "game-over", newBests: 1 }),
      ],
      [["missionStart"], (r) => void r.missions.starts++],
      [["missionFail"], (r) => void r.missions.timeOuts++],
      [["missionTick"], (r) => void (r.missions.seconds = 5)],
      [["bankReset"], (r) => void r.targets.raises++],
      [["saucerCatch"], (r) => void r.targets.catches++],
      [["ballSave"], (r) => void r.session.saves++],
      [["ballLocked"], (r) => void r.multiball.locks++],
      [["doubleDawn"], (r) => void r.multiball.starts++],
      [["jackpotLit"], (r) => void r.multiball.relits++],
      [
        ["multiballEnd"],
        (r) => {
          r.session.drains++;
          r.multiball.ends++;
        },
      ],
      [["jackpot"], (r) => r.multiball.pay(2)],
      [["missionDone"], (r) => void r.missions.completions++],
      [["rankUp"], (r) => void Object.assign(r.missions, { completions: 1, promoted: true })],
    ];
    for (const age of [0, 80, 160]) {
      for (const [kinds, happen] of cases) {
        const r = rig("playing", 1);
        r.missions.completionAge = age;
        r.multiball.jackpotAge = age;
        happen(r);
        expect(step(r), `age ${age}`).toEqual(kinds);
      }
    }
  });

  it("a completion on the step of a drain has its fanfare and the drain", () => {
    const r = rig("playing", 1);
    Object.assign(r.missions, { completions: 1, promoted: true, completionAge: 0 });
    r.session.drain();
    expect(step(r)).toEqual(["rankUp", "drain"]);
  });

  it("an orbit paid earlier in the step of the completion loses its hum, one of an earlier step keeps it", () => {
    for (const [orbitAge, left] of [
      [0, ["spin", "rankUp"]],
      [1, ["orbit", "spin", "rankUp"]],
      [-1, ["orbit", "spin", "rankUp"]],
    ] as const) {
      const r = rig("playing", 1);
      // The rules pay the orbit first and the turn of the spinner after it.
      r.cues.push("orbit", 741, 1);
      r.cues.push("spin", 730, 1);
      r.targets.orbitAge = orbitAge;
      Object.assign(r.missions, { completions: 1, promoted: true, completionAge: 0 });
      r.observer.observe();
      const kinds = Array.from({ length: r.cues.size }, (_, i) => r.cues.at(i)?.kind);
      expect(kinds, `orbit age ${orbitAge}`).toEqual(left);
    }
  });

  it("construction snapshots the counters, and without missions nothing of them is heard", () => {
    const missions = new FakeMissions();
    Object.assign(missions, { starts: 3, completions: 2, timeOuts: 1, seconds: 4 });
    for (const given of [missions, null]) {
      const cues = new CueQueue();
      const observer = new PresentationObserver(
        cues,
        new SpyFlash(),
        new FakeSession(),
        new FakePlunger(),
        DRAIN,
        new FakeFlippers(),
        FLIPPER_IDS,
        null,
        null,
        given,
      );
      observer.observe();
      expect(cues.size).toBe(0);
    }
  });
});

describe("PresentationObserver over a real GameSession: the kickback grace re-serve (06-REVIEW WR-01)", () => {
  it("a kickback, then a drain of the kicked ball 100 steps later, pushes ballSave on the kick and drain then ballSave on the re-serve", () => {
    let nextId: BallId = 10;
    const live = new Set<BallId>();
    const world: GameSessionWorld = {
      addBall: () => {
        live.add(nextId);
        return nextId++;
      },
      removeBall: (id) => {
        live.delete(id);
      },
      // Every ball sits at x = 0, clear of the chute: the save timer starts at once.
      getBalls: () =>
        [...live].map((id) => ({ id, x: 0, y: 0, vx: 0, vy: 0, radius: BALL_RADIUS_M, angle: 0 })),
      applyImpulse: () => {},
    };
    let batch: CollisionEvent[] = [];
    const router = new CollisionRouter({ drainEvents: () => batch });
    const session = new GameSession(world, router, PLUNGER_REST, { setEnabled: () => {} });
    const cues = new CueQueue();
    const fx = new SpyFx();
    const observer = new PresentationObserver(
      cues,
      new SpyFlash(),
      session,
      new FakePlunger(),
      DRAIN,
      new FakeFlippers(),
      FLIPPER_IDS,
      fx,
    );
    const kinds = (): CueKind[] => {
      const out: CueKind[] = [];
      for (let i = 0; i < cues.size; i++) {
        const c = cues.at(i);
        if (c) out.push(c.kind);
      }
      return out;
    };
    /** One fixed step: tick, dispatch `events` (calling `during` first), service, observe. */
    const fixedStep = (events: CollisionEvent[] = [], during?: () => void): CueKind[] => {
      cues.clear();
      session.tick();
      during?.();
      batch = events;
      router.dispatch();
      batch = [];
      session.service();
      observer.observe();
      return kinds();
    };

    session.onStart();
    expect(fixedStep()).toEqual(["start"]); // the save timer starts
    const kicked = session.activeBallId;
    expect(
      fixedStep([], () => {
        expect(session.trySave(kicked)).toBe(true);
      }),
    ).toEqual(["ballSave"]);
    expect(fx.calls).toEqual(["save:kickback"]);
    for (let i = 0; i < 99; i++) expect(fixedStep()).toEqual([]);

    fx.calls.length = 0;
    const drain: CollisionEvent = {
      type: "ball-wall",
      ballId: kicked,
      elementKind: "drain",
      elementId: DRAIN,
      point: { x: 0, y: 0 },
      center: { x: 0, y: 0 },
      normalImpulse: 0,
    };
    expect(fixedStep([drain])).toEqual(["drain", "ballSave"]);
    expect(fx.calls).toEqual(["drain"]); // the growl's shake, no second save's sparks
    expect(session.getState()).toBe("playing");
    expect(session.getBall()).toBe(1);
    expect(session.getSaveCount()).toBe(1);
    expect(session.getReserveCount()).toBe(1);
  });
});

describe("PresentationObserver: a paid jackpot (11-14, JACK-01, 11-UI-SPEC, Payoff of a jackpot)", () => {
  it("throws its light once, on the step it is paid, after the ring of its catch and with nothing else", () => {
    const r = rig("playing", 1);
    step(r);
    r.targets.catches++;
    r.multiball.pay(1);
    step(r);
    expect(r.fx.calls).toEqual(["catch", "jackpot:750"]);
    for (let n = 0; n < 60; n++) step(r);
    expect(r.fx.calls).toEqual(["catch", "jackpot:750"]);
    r.multiball.pay(2);
    step(r);
    expect(r.fx.calls).toEqual(["catch", "jackpot:750", "jackpot:750"]);
    // No part of the table flashes.
    expect(r.flash.records).toEqual([]);
  });

  it("several paid on one step throw their light each at its own shot, the earlier one first, with one sound (12-03, 12 D-29)", () => {
    const r = rig("playing", 1);
    r.multiball.pay(1, false, 722);
    step(r);
    r.fx.calls.length = 0;
    r.multiball.pay(2, false, 741);
    r.multiball.pay(3, false, 720);
    r.multiball.pay(4, false, 750);
    expect(step(r)).toEqual(["jackpot"]);
    expect(r.cues.at(0)).toEqual({ kind: "jackpot", elementId: -1, strength: 3 / 5 });
    expect(r.fx.calls).toEqual(["jackpot:741", "jackpot:720", "jackpot:750"]);
    expect(step(r)).toEqual([]);
    expect(r.fx.calls).toHaveLength(3);
  });

  it("is one fanfare on its own step, after the sound of its catch, higher with each one of a multiball", () => {
    const r = rig("playing", 1);
    for (const [number, promoted, kind, strength] of [
      [1, true, "jackpotUp", 0],
      [2, false, "jackpot", 0.2],
      [3, false, "jackpot", 0.4],
      [6, false, "jackpot", 1],
      [7, false, "jackpot", 1],
      // The next multiball starts low again.
      [1, false, "jackpot", 0],
    ] as const) {
      r.targets.catches++;
      r.multiball.pay(number, promoted);
      expect(step(r), `number ${number}`).toEqual(["saucerCatch", kind]);
      expect(r.cues.at(1)).toEqual({ kind, elementId: -1, strength });
      expect(step(r), "a step later").toEqual([]);
    }
  });

  it("beside the completion of a mission both are heard, and the rank only once", () => {
    for (const [mission, jackpot, kinds] of [
      [true, true, ["missionDone", "jackpotUp"]],
      [false, true, ["missionDone", "jackpotUp"]],
      [true, false, ["rankUp", "jackpot"]],
      [false, false, ["missionDone", "jackpot"]],
    ] as const) {
      const r = rig("playing", 1);
      Object.assign(r.missions, { completions: 1, promoted: mission, completionAge: 0 });
      r.multiball.pay(1, jackpot);
      expect(step(r), `mission ${mission}, jackpot ${jackpot}`).toEqual(kinds);
    }
    // A promotion by an earlier jackpot takes nothing from a mission.
    const r = rig("playing", 1);
    r.multiball.pay(1, true);
    step(r);
    r.multiball.jackpotAge = 1;
    Object.assign(r.missions, { completions: 1, promoted: true, completionAge: 0 });
    expect(step(r)).toEqual(["rankUp"]);
  });

  it("of two orbits paid on the step of a fanfare or a relight neither hums (11-RESEARCH, P2)", () => {
    for (const [happen, kinds] of [
      [(r: Rig) => r.multiball.pay(2), ["spin", "jackpot"]],
      [(r: Rig) => void r.missions.completions++, ["spin", "missionDone"]],
      [(r: Rig) => void r.multiball.relits++, ["spin", "jackpotLit"]],
    ] as const) {
      const r = rig("playing", 1);
      r.cues.push("orbit", 740, 1);
      r.cues.push("spin", 730, 1);
      r.cues.push("orbit", 741, 1);
      r.targets.orbitAge = 0;
      happen(r);
      r.observer.observe();
      expect(Array.from({ length: r.cues.size }, (_, i) => r.cues.at(i)?.kind)).toEqual(kinds);
    }
  });

  it("an orbit paid earlier on its step has no hum, and one of the step before keeps it", () => {
    for (const [orbitAge, left] of [
      [0, ["jackpot"]],
      [1, ["orbit", "jackpot"]],
    ] as const) {
      const r = rig("playing", 1);
      r.cues.push("orbit", 741, 1);
      r.targets.orbitAge = orbitAge;
      r.multiball.pay(2);
      r.observer.observe();
      const kinds = Array.from({ length: r.cues.size }, (_, i) => r.cues.at(i)?.kind);
      expect(kinds, `orbit age ${orbitAge}`).toEqual(left);
    }
  });

  it("construction snapshots the count, and without the multiball or the effects nothing is called", () => {
    const paid = new FakeMultiball();
    Object.assign(paid, { jackpots: 3, lockLits: 2, locks: 2, starts: 2, relits: 4, ends: 1 });
    Object.assign(paid.firstLight, { catches: 2, starts: 2, ends: 1, jackpots: 3, seconds: 4 });
    const fx = new SpyFx();
    const cues = new CueQueue();
    const build = (sink: SpyFx | null, multiball?: FakeMultiball): PresentationObserver =>
      new PresentationObserver(
        cues,
        new SpyFlash(),
        new FakeSession(),
        new FakePlunger(),
        DRAIN,
        new FakeFlippers(),
        FLIPPER_IDS,
        sink,
        new FakeTargets(),
        new FakeMissions(),
        multiball,
      );
    build(fx, paid).observe();
    build(fx).observe();
    expect(cues.size).toBe(0);
    const blind = build(null, paid);
    paid.pay(4);
    blind.observe();
    expect(fx.calls).toEqual([]);
  });
});

describe("PresentationObserver: lock, Double Dawn and its drains (11-15, 11-UI-SPEC, Sound Contract)", () => {
  it("lock, start and relight are one cue each, on no element, on their own step alone", () => {
    for (const [kind, happen] of [
      ["ballLocked", (r: Rig) => void r.multiball.locks++],
      ["doubleDawn", (r: Rig) => void r.multiball.starts++],
      ["jackpotLit", (r: Rig) => void r.multiball.relits++],
      ["lockLit", (r: Rig) => void r.multiball.lockLits++],
    ] as const) {
      const r = rig("playing", 1);
      happen(r);
      expect(step(r)).toEqual([kind]);
      expect(r.cues.at(0)).toEqual({ kind, elementId: -1, strength: 1 });
      expect(step(r), `${kind}, a step later`).toEqual([]);
      expect(r.fx.calls).toEqual([]);
      expect(r.flash.records).toEqual([]);
    }
  });

  it("a lock that lights takes the place of the award of its drop, and the light of the bank stays", () => {
    const r = rig("playing", 1);
    r.multiball.lockLits++;
    Object.assign(r.targets, { clears: 1, sweeps: 1, sweepValue: 10_000 });
    expect(step(r)).toEqual(["lockLit"]);
    expect(r.fx.calls).toEqual(["clear"]);
    expect(step(r)).toEqual([]);
  });

  it("a ball that starts by itself is a launch at full strength, beside the player's own release", () => {
    const r = rig("playing", 1);
    r.plunger.selfLaunches++;
    expect(step(r)).toEqual(["launch"]);
    expect(r.cues.at(0)).toEqual({ kind: "launch", elementId: -1, strength: 1 });
    expect(step(r)).toEqual([]);
    Object.assign(r.plunger, { releases: 1, lastCharge: 0.3 });
    expect(step(r)).toEqual(["launch"]);
    expect(r.cues.at(0)?.strength).toBeCloseTo(0.3, 12);
  });

  it("two balls drained on one step are one sound, whatever becomes of them", () => {
    const LIGHT = [{ id: DRAIN, strength: 0.4 }];
    const saved = rig("playing", 1);
    saved.multiball.active = true;
    saved.session.drains += 2;
    saved.session.saves += 2;
    saved.session.reserves += 2;
    expect(step(saved)).toEqual(["ballSave"]);
    expect([saved.flash.records, saved.fx.calls]).toEqual([LIGHT, ["save:none"]]);

    const lost = rig("playing", 1);
    lost.multiball.active = true;
    step(lost);
    lost.multiball.active = false;
    lost.session.drain();
    lost.session.drains++;
    expect(step(lost)).toEqual(["drain"]);
    expect(lost.flash.records).toEqual([{ id: DRAIN, strength: 1 }]);
    expect(lost.fx.calls).toEqual(["drain"]);
  });

  it("a drain on the step of the tilt has no sound of its own when another ball is left", () => {
    const r = rig("playing", 1);
    r.multiball.active = true;
    step(r);
    Object.assign(r.multiball, { active: false });
    Object.assign(r.session, { state: "tilted", drains: 1, balls: 1 });
    expect(step(r)).toEqual(["tilt"]);
    expect(r.flash.records).toEqual([{ id: DRAIN, strength: 0.4 }]);
    expect(r.fx.calls).toEqual(["tilt"]);
  });
});

describe("PresentationObserver: First Light (12-10, FINAL-01, 12 D-13, D-24)", () => {
  it("the catch that starts it, its start and its end are one cue each, on no element, also beside a jackpot", () => {
    for (const [kind, happen] of [
      ["firstLightEnd", (r: Rig) => void r.multiball.firstLight.ends++],
      ["ballLocked", (r: Rig) => void r.multiball.firstLight.catches++],
      ["firstLight", (r: Rig) => void r.multiball.firstLight.starts++],
    ] as const) {
      for (const age of [-1, 0, 80, 160]) {
        const r = rig("playing", 1);
        r.missions.completionAge = age;
        r.multiball.jackpotAge = age;
        happen(r);
        expect(step(r), `${kind}, age ${age}`).toEqual([kind]);
        expect(r.cues.at(0)).toEqual({ kind, elementId: -1, strength: 1 });
        expect(step(r), `${kind}, a step later`).toEqual([]);
        expect([r.fx.calls, r.flash.records]).toEqual([[], []]);
      }
    }
  });

  /** The strength of each main shot: its semitones over the five of the recipe. */
  const STRENGTH: readonly (readonly [shot: number, strength: number])[] = [
    [750, 0],
    [720, 0.4],
    [721, 0.4],
    [722, 0.4],
    [740, 0.8],
    [741, 1],
  ];

  it("acceptance 28: a jackpot has the strength of its shot, and an unknown shot has none", () => {
    const shots = TABLE_SPEC.filter(({ kind }) => ["saucer", "target", "orbit"].includes(kind));
    expect(shots.map(({ id }) => id).sort()).toEqual(STRENGTH.map(([id]) => id).sort());
    for (const [shot, strength] of [...STRENGTH, [200, 0], [-1, 0]] as const) {
      const r = rig("playing", 1);
      r.multiball.payFinale(shot);
      expect(step(r), `shot ${shot}`).toEqual(["jackpot"]);
      expect(r.cues.at(0)).toEqual({ kind: "jackpot", elementId: -1, strength });
      expect(r.fx.calls).toEqual([`jackpot:${shot}`]);
      expect(step(r), "a step later").toEqual([]);
    }
    // In semitones of the recipe: 0, 2, 4 and 5.
    const { maxSemitones } = RECIPES.jackpot;
    const semitones = STRENGTH.map(([, strength]) => strength * maxSemitones);
    expect(semitones).toEqual([0, 2, 2, 2, 4, 5]);
  });

  it("one, two and all six on one step are one jackpot at the highest of their pitches, and a light for each", () => {
    for (const [shots, strength] of [
      [[741, 720], 1],
      [[720, 741], 1],
      [[721, 750], 0.4],
      [[740, 722, 750], 0.8],
      [[720, 721, 722, 740, 741, 750], 1],
    ] as const) {
      const r = rig("playing", 1);
      // The pitch of an earlier step has no say.
      r.multiball.payFinale(741);
      step(r);
      r.fx.calls.length = 0;
      for (const shot of shots) r.multiball.payFinale(shot);
      expect(step(r)).toEqual(["jackpot"]);
      expect(r.cues.at(0)?.strength, shots.join()).toBe(strength);
      expect(r.fx.calls).toEqual(shots.map((shot) => `jackpot:${shot}`));
    }
  });

  it("a jackpot of Double Dawn after it goes by its number again", () => {
    const r = rig("playing", 1);
    r.multiball.payFinale(741);
    step(r);
    for (const [number, strength] of [
      [1, 0],
      [2, 0.2],
      [3, 0.4],
    ] as const) {
      r.multiball.pay(number);
      expect(step(r)).toEqual(["jackpot"]);
      expect(r.cues.at(0)?.strength).toBe(strength);
    }
  });

  it("acceptance 30: its clock ticks when the shown second becomes 5, 4, 3, 2 and 1, once each, not at 0 and not while it stands", () => {
    const r = rig("playing", 1);
    const { firstLight } = r.multiball;
    const heard: number[] = [];
    const show = (...seconds: number[]): void => {
      for (const s of seconds) {
        firstLight.seconds = s;
        const kinds = step(r);
        if (kinds.length > 0) heard.push(s);
        expect(kinds, `${s}`).toEqual(kinds.length > 0 ? ["missionTick"] : []);
      }
    };
    // 0 without one, then all of the time from the catch on.
    show(0, 45, 45, 44, 7, 6, 5, 5, 4, 4, 3, 3, 3, 3, 2, 1, 1, 0, 0, 0);
    expect(heard).toEqual([5, 4, 3, 2, 1]);
    // The next one ticks as well.
    show(45, 6, 5);
    expect(heard).toEqual([5, 4, 3, 2, 1, 5]);
    // Each clock is compared with its own second of the step before.
    r.missions.seconds = 5;
    expect(step(r)).toEqual(["missionTick"]);
    expect(step(r)).toEqual([]);
    r.missions.seconds = 0;
    expect(step(r)).toEqual([]);
  });

  it("a ball lost on the step of the end is heard beside it", () => {
    const r = rig("playing", 1);
    r.multiball.firstLight.ends++;
    r.multiball.ends++;
    r.session.drains++;
    expect(step(r)).toEqual(["firstLightEnd", "multiballEnd"]);
    expect(r.flash.records).toEqual([{ id: DRAIN, strength: 0.4 }]);
  });
});
