/// <reference types="vite/client" />
import { afterEach, describe, it, expect, vi } from "vitest";

import { BallClack } from "../app/ball-clack";
import { CollisionRouter } from "../app/collision-router";
import {
  CUE_KINDS,
  CueFeedback,
  CueQueue,
  FANFARE_QUIET_STEPS,
  KICK_FLASH_FLOOR,
  type Cue,
  type CueKind,
  type FlashSink,
  type FxSink,
} from "../app/cue-queue";
import { AudioEngine, ENV_FLOOR } from "../audio/audio-engine";
import { AudioUnlock } from "../audio/audio-unlock";
import { semitoneRatio } from "../audio/mapping";
import { RECIPES } from "../audio/recipes";
import {
  FakeAudioContext,
  FakeGain,
  FakeOscillator,
  FakeParam,
  FakeSource,
  reaches,
  type FakeNode,
} from "../audio/test/fake-audio-context";
import { MAX_VOICES, STEAL_FADE_S, VoicePool, type VoiceHandle } from "../audio/voice-pool";
import { FlipperController } from "../control/flipper-controller";
import { ReactiveElements, type ReactiveFeedback, type RulesGate } from "../game/reactive-elements";
import { MISSIONS } from "../game/missions";
import { BUMPER_POINTS, NUDGE_COOLDOWN_STEPS } from "../game/tuning";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
  type ComposeOptions,
} from "../harness/compose-game";
import { playMissionGame } from "../harness/mission-players";
import { mulberry32 } from "../harness/prng";
import { madeUpHit, TableWithHits } from "../harness/table-with-hits";
import { promoteToTop } from "../harness/top-rank";
import type { InputEdges } from "../input/flipper-input";
import type { GameEdges } from "../input/game-input";
import type { PlungerEdges } from "../input/plunger-input";
import { FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, CollisionEvent, Vec2 } from "../physics/types";
import { ContactFlash } from "../render/contact-flash";
import { EffectsTracker } from "../render/effects";
import { LAMP_SWEEP_ORDER, LampTracker } from "../render/lamps";
import { RING_JACKPOT, SPARK_BUMPER, SPARK_JACKPOT } from "../render/particles";
import { FixedStepLoop } from "../sim/loop";
import { RESERVED_SPACE, SAUCER_RADIUS_M } from "../table/spec";
import mainSrc from "./main.ts?raw";
import { PresentationObserver } from "./presentation-observer";

// Heavy simulation suite: the 5 s default timeout is too tight under load, so
// this file alone gets 30 s (05-REVIEW IN-07; the fast suites keep the default).
vi.setConfig({ testTimeout: 30_000 });

/**
 * Phase-5 tracer (plan 05-01, AUD-01) on the REAL table: a registered bumper
 * kick travels solver -> CollisionRouter -> ReactiveElements (gates) ->
 * ReactiveFeedback -> CueFeedback -> CueQueue, and the render-frame
 * AudioEngine.flush() turns the cue into a started, enveloped voice routed
 * through the master gain and compressor to the destination.
 *
 * Composition mirrors main.ts: FlipperController before the first ball, the
 * rules listener on the router, service() right after dispatch() in onPostStep.
 * The world is PlanckWorld with no options (TABLE_SPEC); no engine import here.
 */

/** Always-live (or never-live) test gate that sums its awards. */
class TestGate implements RulesGate {
  score = 0;
  constructor(private readonly live: boolean) {}
  isLive(): boolean {
    return this.live;
  }
  award(points: number): void {
    this.score += points;
  }
}

/** Copies every flash record out. */
class SpyFlash implements FlashSink {
  readonly records: { elementId: number; strength: number }[] = [];
  record(elementId: number, strength: number): void {
    this.records.push({ elementId, strength });
  }
}

interface Rig {
  readonly world: PlanckWorld;
  readonly gate: TestGate;
  readonly cues: CueQueue;
  readonly flash: SpyFlash;
  /** Contact points of every bumper-202 event, copied out (cases k-l). */
  readonly points202: { x: number; y: number }[];
  run(n: number): void;
}

/**
 * The main.ts composition. `feedback` replaces the CueFeedback sink when given
 * (case j); `cues` and `flash` then stay empty because nothing writes to them.
 * `fxFor` builds the FxSink handed to CueFeedback's third argument (cases k-l,
 * plan 06-12); a read-only listener registered ahead of ReactiveElements copies
 * the bumper-202 contact points out of the pooled events.
 */
function makeRig(
  live: boolean,
  feedbackOverride?: ReactiveFeedback,
  fxFor?: (world: PlanckWorld) => FxSink,
): Rig {
  const world = new PlanckWorld();
  new FlipperController(world);
  const router = new CollisionRouter(world);
  const points202: { x: number; y: number }[] = [];
  if (fxFor) {
    router.register((e) => {
      if (e.elementId === 202 && e.elementKind === "bumper") {
        points202.push({ x: e.point.x, y: e.point.y });
      }
    });
  }
  const gate = new TestGate(live);
  const cues = new CueQueue();
  const flash = new SpyFlash();
  const feedback = feedbackOverride ?? new CueFeedback(cues, flash, fxFor?.(world));
  const reactive = new ReactiveElements(world, router, gate, feedback);
  const loop = new FixedStepLoop(world);
  const onPostStep = (): void => {
    router.dispatch();
    reactive.service();
  };
  const run = (n: number): void => {
    for (let i = 0; i < n; i++) loop.advance(FIXED_DT * 1000, undefined, onPostStep);
  };
  return { world, gate, cues, flash, points202, run };
}

const TWO_SECONDS = Math.round(2 / FIXED_DT);

/** Drop a ball onto bumper 202 from 1 m above, slightly right of center. */
function dropOnBumper202(rig: Rig): void {
  const c = rig.world.getElements().find((el) => el.id === 202)?.circle;
  if (!c) throw new Error("bumper 202 missing");
  rig.world.addBall({ x: c.center.x + 0.05, y: c.center.y - 1.0 });
}

function hasCue(cues: CueQueue, kind: CueKind, elementId: number): boolean {
  for (let i = 0; i < cues.size; i++) {
    const c = cues.at(i);
    if (c && c.kind === kind && c.elementId === elementId) return true;
  }
  return false;
}

/** Step (without flushing) until a bumper-202 cue is queued; false on timeout. */
function runToBumperCue(rig: Rig): boolean {
  for (let i = 0; i < TWO_SECONDS; i++) {
    rig.run(1);
    if (hasCue(rig.cues, "bumper", 202)) return true;
  }
  return false;
}

/** A rig with a queued bumper-202 cue and an unlocked engine over a fake context. */
function rigWithCue(): { rig: Rig; fake: FakeAudioContext; engine: AudioEngine } {
  const rig = makeRig(true);
  dropOnBumper202(rig);
  if (!runToBumperCue(rig)) throw new Error("no bumper-202 cue within 2 s");
  const fake = new FakeAudioContext();
  const engine = new AudioEngine(() => fake, mulberry32(0x0501));
  engine.unlock();
  return { rig, fake, engine };
}

describe("cue pipeline on the real table (AUD-01 tracer)", () => {
  it("(a) a registered kick on bumper 202 queues a bumper cue and a floored flash", () => {
    const rig = makeRig(true);
    dropOnBumper202(rig);
    expect(runToBumperCue(rig)).toBe(true);
    let strength = -1;
    for (let i = 0; i < rig.cues.size; i++) {
      const c = rig.cues.at(i);
      if (c && c.kind === "bumper" && c.elementId === 202) strength = c.strength;
    }
    expect(strength).toBeGreaterThan(0);
    expect(strength).toBeLessThanOrEqual(1);
    const flash202 = rig.flash.records.filter((r) => r.elementId === 202);
    expect(flash202.length).toBeGreaterThan(0);
    for (const r of flash202) expect(r.strength).toBeGreaterThanOrEqual(KICK_FLASH_FLOOR);
  });

  it("(b) flush starts an enveloped voice that reaches the destination through master and compressor", () => {
    const { rig, fake, engine } = rigWithCue();
    const before = fake.nodes.length;
    const chain = fake.nodes.slice(0, before);
    const master = chain.find((n) => n.kind === "gain");
    const comp = chain.find((n) => n.kind === "compressor");
    if (!master || !comp) throw new Error("master chain missing");
    expect(master.connections).toContain(comp);
    expect(comp.connections).toContain(fake.destination);

    fake.currentTime = 1.25;
    const started = engine.flush(rig.cues);
    expect(started).toBeGreaterThanOrEqual(1);
    expect(rig.cues.size).toBe(0);

    const voice = fake.nodes.slice(before);
    const sources = fake.sources();
    expect(sources.length).toBeGreaterThanOrEqual(2);
    for (const s of sources) {
      expect(s.startTime).not.toBeNull();
      expect(s.startTime ?? -1).toBeGreaterThanOrEqual(fake.currentTime);
      expect(s.stopTime ?? -1).toBeGreaterThan(s.startTime ?? Infinity);
      expect(reaches(s, master)).toBe(true);
      expect(fake.reachesDestination(s)).toBe(true);
    }
    const gains = voice.filter((n): n is FakeGain => n instanceof FakeGain);
    expect(gains.length).toBeGreaterThan(0);
    for (const g of gains) {
      // applyEnvelope clears pending automation first (05-03); the first
      // scheduled value is still the ENV_FLOOR anchor.
      const first = g.gain.events.find((e) => e.type !== "cancel");
      expect(first?.type).toBe("set");
      expect(first?.value).toBe(ENV_FLOOR);
    }
    for (const n of voice) {
      for (const p of Object.values(n)) {
        if (p && typeof p === "object" && "events" in p) {
          for (const e of (p as { events: { type: string; value: number }[] }).events) {
            if (e.type === "exp") expect(e.value).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("(c) onended disconnects every voice node; the master chain stays connected", () => {
    const { rig, fake, engine } = rigWithCue();
    const before = fake.nodes.length;
    const chain = fake.nodes.slice(0, before);
    engine.flush(rig.cues);
    const voice: FakeNode[] = fake.nodes.slice(before);
    expect(voice.length).toBeGreaterThan(0);
    fake.fireAllEnded();
    for (const n of voice) expect(n.disconnected).toBe(true);
    for (const n of chain) {
      expect(n.disconnected).toBe(false);
      expect(n.connections.length).toBeGreaterThan(0);
    }
    expect(fake.reachesDestination(chain[0] as FakeNode)).toBe(true);
  });

  it("(d) the same drop under a not-live gate yields zero cues and zero flashes", () => {
    const rig = makeRig(false);
    dropOnBumper202(rig);
    rig.run(TWO_SECONDS);
    expect(rig.cues.size).toBe(0);
    expect(rig.flash.records.length).toBe(0);
  });

  it("(e) empty edge: empty and pre-unlock flushes create nothing; strengths are clamped", () => {
    const fake = new FakeAudioContext();
    const engine = new AudioEngine(() => fake, mulberry32(1));
    engine.unlock();
    const before = fake.nodes.length;
    const empty = new CueQueue();
    expect(engine.flush(empty)).toBe(0);
    expect(fake.nodes.length).toBe(before);

    let calls = 0;
    const lockedFake = new FakeAudioContext();
    const locked = new AudioEngine(() => {
      calls++;
      return lockedFake;
    });
    const q = new CueQueue();
    q.push("bumper", 202, 0.7);
    expect(locked.flush(q)).toBe(0);
    expect(calls).toBe(0);
    expect(locked.context).toBeNull();
    expect(lockedFake.nodes.length).toBe(0);
    expect(q.size).toBe(0);

    const c = new CueQueue();
    c.push("bumper", 1, Number.NaN);
    c.push("bumper", 2, -1);
    c.push("bumper", 3, 2);
    expect(c.at(0)?.strength).toBe(0);
    expect(c.at(1)?.strength).toBe(0);
    expect(c.at(2)?.strength).toBe(1);
  });

  it("(f) concurrency edge: a suspended flush drops the cues, unlock resumes, nothing replays", () => {
    const { rig, fake, engine } = rigWithCue();
    const before = fake.nodes.length;
    expect(rig.cues.size).toBeGreaterThan(0);
    fake.state = "suspended";
    expect(engine.flush(rig.cues)).toBe(0);
    expect(rig.cues.size).toBe(0);
    expect(fake.nodes.length).toBe(before);

    engine.unlock();
    expect(fake.resumeCalls).toBe(1);
    fake.state = "running";
    expect(engine.flush(rig.cues)).toBe(0);
    expect(fake.nodes.length).toBe(before);
  });
});

/** A real engine behind AudioUnlock, over a fake context factory that counts calls. */
function gestureRig(): {
  fake: FakeAudioContext;
  engine: AudioEngine;
  unlock: AudioUnlock;
  factoryCalls: () => number;
} {
  const fake = new FakeAudioContext();
  let calls = 0;
  const engine = new AudioEngine(() => {
    calls++;
    return fake;
  }, mulberry32(0x0502));
  return { fake, engine, unlock: new AudioUnlock(engine), factoryCalls: () => calls };
}

/** Drop on bumper 202 and step until its cue is queued. */
function bumperCues(): CueQueue {
  const rig = makeRig(true);
  dropOnBumper202(rig);
  if (!runToBumperCue(rig)) throw new Error("no bumper-202 cue within 2 s");
  return rig.cues;
}

describe("gesture gate on the real table (AUD-01, Pattern 5)", () => {
  it("(g) no context before a gesture; a trusted Enter creates exactly one and the drop is voiced", () => {
    const g = gestureRig();
    expect(g.engine.context).toBeNull();
    expect(g.factoryCalls()).toBe(0);
    g.unlock.handleGesture({ isTrusted: true, type: "keydown", key: "Enter" });
    expect(g.factoryCalls()).toBe(1);
    expect(g.engine.context).toBe(g.fake);
    const before = g.fake.nodes.length;
    expect(g.engine.flush(bumperCues())).toBeGreaterThanOrEqual(1);
    const started = g.fake.sources().filter((s) => s.startTime !== null);
    expect(started.length).toBeGreaterThan(0);
    expect(g.fake.nodes.length).toBeGreaterThan(before);
  });

  it("(h) an untrusted keydown and a trusted Escape never create a context; cues are dropped", () => {
    const g = gestureRig();
    g.unlock.handleGesture({ isTrusted: false, type: "keydown", key: "Enter" });
    g.unlock.handleGesture({ isTrusted: true, type: "keydown", key: "Escape" });
    expect(g.factoryCalls()).toBe(0);
    expect(g.engine.context).toBeNull();
    const cues = bumperCues();
    expect(cues.size).toBeGreaterThan(0);
    expect(g.engine.flush(cues)).toBe(0);
    expect(cues.size).toBe(0);
    expect(g.fake.nodes.length).toBe(0);
  });

  it("(i) after unlock, a trusted pointerdown on a suspended context resumes it once", () => {
    const g = gestureRig();
    g.unlock.handleGesture({ isTrusted: true, type: "keydown", key: "Enter" });
    expect(g.factoryCalls()).toBe(1);
    g.fake.state = "suspended";
    g.unlock.handleGesture({ isTrusted: true, type: "pointerdown" });
    expect(g.fake.resumeCalls).toBe(1);
    expect(g.factoryCalls()).toBe(1);
  });
});

/** A presentation sink that throws on every call. */
const THROWING_FEEDBACK: ReactiveFeedback = {
  onKick(): void {
    throw new Error("presentation sink failed (onKick)");
  },
  onSensor(): void {
    throw new Error("presentation sink failed (onSensor)");
  },
};

/** Every fixed step: each ball's (x, y, vx, vy), then the gate's running total. */
function traceBumperDrop(rig: Rig): number[][] {
  dropOnBumper202(rig);
  const trace: number[][] = [];
  for (let i = 0; i < TWO_SECONDS; i++) {
    rig.run(1);
    const row: number[] = [];
    for (const b of rig.world.getBalls()) row.push(b.x, b.y, b.vx, b.vy);
    row.push(rig.gate.score);
    trace.push(row);
  }
  return trace;
}

describe("presentation sink fault isolation on the real table (T-05-21, Pitfall 8)", () => {
  it("(j) a throwing feedback sink leaves the simulation bit-identical and is reported by the router", () => {
    const cueRig = makeRig(true);
    const cueTrace = traceBumperDrop(cueRig);

    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    let throwTrace: number[][];
    let throwRig: Rig;
    let reports: unknown[][];
    try {
      throwRig = makeRig(true, THROWING_FEEDBACK);
      throwTrace = traceBumperDrop(throwRig);
      reports = errors.mock.calls.slice();
    } finally {
      errors.mockRestore();
    }

    // Not vacuous: the drop registered at least one scored hit in both runs.
    expect(cueRig.gate.score).toBeGreaterThan(0);
    expect(throwTrace).toHaveLength(TWO_SECONDS);
    // Bit-identical: fixed step, no wall clock, no PRNG draw from presentation.
    expect(throwTrace).toEqual(cueTrace);

    // The router caught and reported each throw instead of breaking the step.
    const busReports = reports.filter((c) => c[0] === "[bus] collision listener threw");
    expect(busReports.length).toBeGreaterThanOrEqual(1);
    for (const c of busReports) expect(c[1]).toBeInstanceOf(Error);

    // Only the CueFeedback run queued a bumper cue for 202.
    expect(hasCue(cueRig.cues, "bumper", 202)).toBe(true);
    expect(throwRig.cues.size).toBe(0);
    expect(throwRig.flash.records.length).toBe(0);
  });
});

/** One recorded kick: what reached the EffectsTracker, and the first spark it spawned. */
interface KickRecord {
  readonly kind: "bumper" | "slingshot";
  readonly elementId: number;
  readonly px: number;
  readonly py: number;
  /** The first spark slot this kick spawned (-1 when none). */
  readonly spark: number;
  readonly sparkX: number;
  readonly sparkY: number;
}

/** The real EffectsTracker, recording each kick it receives. */
class SpyEffects extends EffectsTracker {
  readonly kicks: KickRecord[] = [];
  override onKick(
    kind: "bumper" | "slingshot",
    elementId: number,
    strength: number,
    px: number,
    py: number,
  ): void {
    const p = this.particles;
    const before = new Float32Array(p.age);
    const beforeLife = new Float32Array(p.life);
    super.onKick(kind, elementId, strength, px, py);
    let spark = -1;
    for (let i = 0; i < p.capacity && spark < 0; i++) {
      const fresh = p.age[i] === 0 && (p.life[i] !== beforeLife[i] || p.age[i] !== before[i]);
      if (fresh && p.kind[i] === SPARK_BUMPER) spark = i;
    }
    this.kicks.push({
      kind,
      elementId,
      px,
      py,
      spark,
      sparkX: spark >= 0 ? (p.x[spark] ?? NaN) : NaN,
      sparkY: spark >= 0 ? (p.y[spark] ?? NaN) : NaN,
    });
  }
}

describe("impact particles on the real table (PLSH-02, D-19, plan 06-12)", () => {
  it("(k) a registered kick on bumper 202 reaches the EffectsTracker with the event's contact point; the first spark spawns within 0.01 m of the rim", () => {
    const box: { fx: SpyEffects | null } = { fx: null };
    const rig = makeRig(true, undefined, (world) => (box.fx = new SpyEffects(world.getElements())));
    dropOnBumper202(rig);
    expect(runToBumperCue(rig)).toBe(true);
    const spy = box.fx;
    if (!spy) throw new Error("no EffectsTracker attached");
    const kick = spy.kicks.find((k) => k.kind === "bumper" && k.elementId === 202);
    if (!kick) throw new Error("no bumper-202 kick reached the EffectsTracker");

    // The scalars are the event's own contact point, copied bit for bit.
    expect(rig.points202.some((pt) => pt.x === kick.px && pt.y === kick.py)).toBe(true);

    const c = rig.world.getElements().find((el) => el.id === 202)?.circle;
    if (!c) throw new Error("bumper 202 missing");
    expect(kick.spark).toBeGreaterThanOrEqual(0);
    const d = Math.hypot(kick.sparkX - c.center.x, kick.sparkY - c.center.y);
    expect(Math.abs(d - c.radius)).toBeLessThanOrEqual(0.01);
    // On the rim facing the contact.
    const ux = (kick.sparkX - c.center.x) / d;
    const uy = (kick.sparkY - c.center.y) / d;
    const cx = kick.px - c.center.x;
    const cy = kick.py - c.center.y;
    expect((ux * cx + uy * cy) / Math.hypot(cx, cy)).toBeGreaterThan(0.999);
    expect(spy.particles.aliveCount()).toBeGreaterThanOrEqual(13);
  });

  it("(l) while the session is not live (tilted), the same drop emits no particle", () => {
    const box: { fx: SpyEffects | null } = { fx: null };
    const rig = makeRig(
      false,
      undefined,
      (world) => (box.fx = new SpyEffects(world.getElements())),
    );
    dropOnBumper202(rig);
    rig.run(TWO_SECONDS);
    const spy = box.fx;
    if (!spy) throw new Error("no EffectsTracker attached");
    // Not vacuous: the ball did strike bumper 202.
    expect(rig.points202.length).toBeGreaterThan(0);
    expect(spy.kicks).toHaveLength(0);
    expect(spy.particles.aliveCount()).toBe(0);
  });
});

class Table extends TableWithHits {
  /** Report a hit on an element with the next batch, of `ballId` or of a ball that is not there. */
  hit(kind: CollisionEvent["elementKind"], elementId: number, y = 1, ballId?: BallId): void {
    this.hits.push(madeUpHit(kind, elementId, { x: 0.07, y }, ballId));
  }
}

/** The five sounds of the missions. */
const MISSION_CUES: readonly CueKind[] = [
  "missionStart",
  "missionTick",
  "missionDone",
  "rankUp",
  "missionFail",
];

/** The keys of one step. Left out: none is pressed, let go or held. */
interface StepKeys {
  readonly flippers?: Partial<InputEdges>;
  readonly plunger?: Partial<PlungerEdges>;
  readonly plungerHeld?: boolean;
  readonly game?: Partial<GameEdges>;
}

/**
 * The game of main.ts with its cues, effects, observer, lamps and audio, before its first step.
 * `step()` returns the cues of its step.
 * With `attach: false` the feedback knows of no missions and no multiball, which is a control.
 */
function presentedGame(options: ComposeOptions = {}, attach = true) {
  const world = new Table();
  const cues = new CueQueue();
  const flash = new SpyFlash();
  const effects = new EffectsTracker(world.getElements());
  const feedback = new CueFeedback(cues, flash, effects);
  const game = composeGame(world, { ...options, feedback, targetFeedback: feedback });
  const { session, targets, missions, multiball } = game;
  const clack = new BallClack(game.router, cues);
  const observer = new PresentationObserver(
    cues,
    flash,
    session,
    game.plunger,
    600,
    game.controller,
    [game.leftFlipperId, game.rightFlipperId],
    effects,
    targets,
    missions,
    multiball,
  );
  const lamps = new LampTracker(game.reactive, session, targets, missions, multiball);
  const fake = new FakeAudioContext();
  const audio = new AudioEngine(() => fake, mulberry32(0x1007));
  audio.unlock();

  if (attach) {
    feedback.attachMissions(missions);
    feedback.attachMultiball(multiball);
  }
  /** Every cue so far: the step it came on, and its kind. */
  const heard: [number, CueKind][] = [];
  /** The cues of the latest step in full. */
  let latest: Cue[] = [];
  /** Called at the start of each step. */
  const eachStep: (() => void)[] = [];
  let n = 0;
  const step = (keys: StepKeys = {}): CueKind[] => {
    for (const before of eachStep) before();
    game.beforeStep(
      { ...NO_FLIPPER_EDGES, ...keys.flippers },
      { ...NO_PLUNGER_EDGES, ...keys.plunger },
      keys.plungerHeld ?? false,
      { ...NO_GAME_EDGES, ...keys.game },
    );
    world.step(FIXED_DT);
    game.afterStep();
    observer.observe();
    lamps.update();
    effects.tick();
    clack.tick();
    n++;
    fake.currentTime = n * FIXED_DT;
    latest = [];
    for (let i = 0; i < cues.size; i++) latest.push({ ...(cues.at(i) as Cue) });
    const kinds = latest.map(({ kind }) => kind);
    for (const kind of kinds) heard.push([n, kind]);
    audio.flush(cues);
    return kinds;
  };
  const until = (done: () => boolean, cap: number, what: string): void => {
    for (let i = 0; !done(); i++) {
      if (i >= cap) throw new Error(`${what}: not within ${cap} steps`);
      step();
    }
  };
  return {
    world,
    cues,
    flash,
    effects,
    game,
    session,
    targets,
    missions,
    multiball,
    lamps,
    fake,
    audio,
    heard,
    eachStep,
    step,
    until,
    stepCount: () => n,
    latest: () => latest,
  };
}

/**
 * The same game for the missions. Every ball is served above the cup and falls into it, which
 * starts a mission.
 * The rules of the lock are off: the targets of Clear the Shutters would light the lock, and the
 * next catch would then keep the ball instead of starting a mission.
 */
function missionGame({ missionRules = true, attach = true } = {}) {
  const g = presentedGame(
    { session: { ballSaveSteps: 0 }, spawn: { x: 1.45, y: 4.3 }, missionRules, lockRules: false },
    attach,
  );
  const { world, session, targets, missions, lamps, fake, heard, until, stepCount } = g;
  const orbitGlints = vi.spyOn(g.effects, "onOrbit");
  const bankGlints = vi.spyOn(g.effects, "onBankClear");
  const step = (game: Partial<GameEdges> = {}): CueKind[] => g.step({ game });
  /** Complete the mission that runs, by the hook of the rules alone, up to its last `left` hits. */
  const almost = (left: number): void => {
    const mission = MISSIONS[missions.getMission()];
    if (!mission) throw new Error("no mission runs");
    for (let i = missions.getProgress(); i < mission.goal - left; i++)
      session.onSwitch(mission.counts, -1);
  };
  /** Complete missions in this way until number `mission` runs, and let their fanfares end. */
  const startMission = (mission: number): void => {
    while (missions.getMission() !== mission) {
      almost(0);
      session.onSwitch("saucer", 750);
    }
    for (let i = 0; i < 170; i++) step();
    expect(missions.getMission()).toBe(mission);
  };
  /** Hold the ball still in the field, below the cup, where it is in play for the rules. */
  const park = (): void => world.holdBall(session.activeBallId, 1.45, 5.2);
  /** Bring the parked ball around the cup, so that it falls into it again. */
  const catchAgain = (): void => {
    for (const [x, y] of [
      [0.8, 5.2],
      [0.8, 3.5],
      [1.45, 3.5],
      [1.45, 4.3],
    ] as const) {
      world.holdBall(session.activeBallId, x, y);
      step();
      expect(targets.isHolding()).toBe(false);
    }
    world.releaseBall(session.activeBallId, 0, 2);
    until(() => targets.isHolding(), 60, "catch");
  };
  /** Wait until the ball is out of the cup, then park it. Returns the step of the eject. */
  const eject = (): number => {
    until(() => !targets.isHolding(), 200, "eject");
    const at = stepCount();
    for (let i = 0; i < 40; i++) step();
    park();
    return at;
  };
  /** The cues of the missions, each with the steps since `from`. */
  const ofMissions = (from = 0): [number, CueKind][] =>
    heard.flatMap(([at, kind]) => (MISSION_CUES.includes(kind) ? [[at - from, kind]] : []));

  step({ start: true });
  until(() => targets.isHolding(), 60, "first catch");
  return {
    world,
    session,
    targets,
    missions,
    lamps,
    fake,
    heard,
    step,
    until,
    catchAgain,
    eject,
    almost,
    startMission,
    orbitGlints,
    bankGlints,
    ofMissions,
    stepCount,
  };
}

describe("the missions on the real table, from the rule to the audio node (10-07)", () => {
  it("(m) MISS-06: points, promotion, first lamp and fanfare come at the end of one step, and the fanfare is a started source", () => {
    const g = missionGame();
    const { session, missions, lamps, fake, world } = g;
    g.eject();
    const FIRST_LAMP = LAMP_SWEEP_ORDER[0] ?? -1;
    const now = () => ({
      score: session.getScore(),
      rank: missions.getRank(),
      completions: missions.getCompletionCount(),
      lamp: lamps.level(FIRST_LAMP, 1) > 0,
    });
    // Balls thrown at the lower bumper, one after the other: every hit is one of the solver.
    let before = now();
    let kinds: CueKind[] = [];
    let id = -1;
    for (let i = 0; missions.getCompletionCount() === 0; i++) {
      if (i > 1000) throw new Error("no completion");
      if (i % 25 === 0) {
        world.removeBall(id);
        id = world.addBall({ x: 1.45, y: 2.75, vy: 6 });
      }
      before = now();
      kinds = g.step();
    }
    expect(before).toMatchObject({ rank: 1, completions: 0, lamp: false });
    expect(now()).toEqual({
      score: before.score + BUMPER_POINTS + 50_000,
      rank: 2,
      completions: 1,
      lamp: true,
    });
    expect(kinds).toEqual(["bumper", "rankUp"]);

    // Its highest note, 1047 Hz, stands for the whole sound: no other cue has it here.
    const last = fake
      .sources()
      .filter(
        (o): o is FakeOscillator =>
          o instanceof FakeOscillator && o.frequency.events.some((e) => e.value === 1047),
      );
    expect(last).toHaveLength(1);
    const [note] = last;
    if (!note) throw new Error("no note");
    expect(note.type).toBe("sawtooth");
    expect((note.startTime ?? NaN) - fake.currentTime).toBeCloseTo(0.48, 1);
    expect(fake.reachesDestination(note)).toBe(true);
    // And only once, however long the text and the lamps go on.
    for (let i = 0; i < 400; i++) g.step();
    expect(g.ofMissions().map(([, kind]) => kind)).toEqual(["missionStart", "rankUp"]);
  });

  it("(n) 10-UI-SPEC acceptance 21: five ticks a second apart in a mission that runs out, then one missionFail", () => {
    const g = missionGame();
    expect(g.ofMissions()).toEqual([[g.stepCount(), "missionStart"]]);
    expect(g.heard.slice(-2).map(([, kind]) => kind)).toEqual(["saucerCatch", "missionStart"]);
    const out = g.eject();
    for (let i = 0; i < 6000; i++) g.step();
    // The clock has 4,800 steps from the eject on. The second 5 is shown from 600 left.
    expect(g.ofMissions(out)).toEqual([
      [-180, "missionStart"],
      [4200, "missionTick"],
      [4320, "missionTick"],
      [4440, "missionTick"],
      [4560, "missionTick"],
      [4680, "missionTick"],
      [5040, "missionFail"],
    ]);
  });

  it("(o) a held ball stops the clock and its ticks, and they go on after the eject", () => {
    const g = missionGame();
    g.eject();
    g.until(() => g.missions.getSecondsLeft() === 3, 4800, "3 s left");
    g.catchAgain();
    const from = g.stepCount();
    expect(g.missions.getSecondsLeft()).toBe(3);
    const out = g.eject() - from;
    expect(out).toBe(120);
    for (let i = 0; i < 400; i++) g.step();
    const [first = NaN, second = NaN, ...more] = g
      .ofMissions(from)
      .flatMap(([at]) => (at > 0 ? [at] : []));
    expect(more).toEqual([]);
    expect(first).toBeGreaterThan(out);
    expect(second - first).toBe(120);
  });

  /** A mission with `seconds` left, or in its grace with 0. */
  function lateInMission(seconds: number) {
    const g = missionGame();
    g.eject();
    const { missions } = g;
    g.until(() => missions.getSecondsLeft() === seconds, 5000, `${seconds} s left`);
    for (let i = 0; i < 10; i++) g.step();
    return { g, from: g.stepCount() };
  }

  it("(p) acceptance 21: a lost ball has its drain and a tilt its buzzer, with no missionFail and no tick after it", () => {
    for (const seconds of [3, 0]) {
      const lost = lateInMission(seconds);
      lost.g.world.hit("drain", 600, 6, lost.g.session.activeBallId);
      expect(lost.g.step()).toEqual(["drain"]);
      expect(lost.g.missions.getFailCount()).toBe(1);

      const tilted = lateInMission(seconds);
      const { g } = tilted;
      const kinds: CueKind[] = [];
      for (let i = 0; g.session.getState() !== "tilted"; i++) {
        if (i > 4 * NUDGE_COOLDOWN_STEPS) throw new Error("no tilt");
        kinds.push(...g.step({ nudgeUp: true }));
      }
      expect(kinds.at(-1)).toBe("tilt");
      expect(g.missions.getFailCount()).toBe(1);

      for (const { g: game, from } of [lost, tilted]) {
        for (let i = 0; i < 50; i++) game.step();
        expect(game.ofMissions(from).filter(([at]) => at > 0)).toEqual([]);
        expect(game.missions.getTimeOutCount()).toBe(0);
      }
    }
  });

  it("(q) acceptance 21: a catch in the grace is a missionStart and no missionFail", () => {
    const { g, from } = lateInMission(0);
    expect(g.missions.isInGrace()).toBe(true);
    g.catchAgain();
    expect(g.missions.getFailCount()).toBe(1);
    g.eject();
    for (let i = 0; i < 400; i++) g.step();
    expect(g.ofMissions(from).flatMap(([at, kind]) => (at > 0 ? [kind] : []))).toEqual([
      "missionStart",
    ]);
  });

  it("(r) without the mission rules the same game has none of the five sounds", () => {
    const g = missionGame({ missionRules: false });
    g.eject();
    for (let i = 0; i < MISSIONS.length * 10; i++) {
      g.world.hit("bumper", 202, 3.1);
      for (let k = 0; k < 10; k++) g.step();
    }
    for (let i = 0; i < 5200; i++) g.step();
    expect(g.heard.filter(([, kind]) => kind === "bumper")).toHaveLength(40);
    expect(g.ofMissions()).toEqual([]);
  });
});

describe("one headline sound at a time, on the real table (10-07, 10 D-22, 10-UI-SPEC acceptance 20)", () => {
  /** The middle of the front of each drop target (m). */
  const FRONTS: Readonly<Record<number, number>> = { 720: 2.28, 721: 2.51, 722: 2.74 };
  /** A ball that shoots up over the line of the left orbit on its second step. */
  function orbit(g: ReturnType<typeof missionGame>): CueKind[] {
    const id = g.world.addBall({ x: 0.35, y: 1.75 + 1.5 * 5 * FIXED_DT, vx: 0, vy: -5 });
    // An orbit pays only with a bat touch of the same ball before it.
    g.world.hit("flipper", 0, 1, id);
    g.step();
    const kinds = g.step();
    g.world.removeBall(id);
    expect(g.targets.getOrbitAge()).toBe(0);
    return kinds;
  }

  it.each([
    ["with two targets of one shot", [721, 722], 0],
    ["and clears the bank as well", [720, 721, 722], 1],
  ])(
    "(s) acceptance 20: the last target completes the mission and pays a sweep, %s",
    (_, ids, clears) => {
      const g = missionGame();
      const { session, targets, missions, world } = g;
      g.startMission(2);
      g.eject();
      // A sweep belongs to a ball that is on the table (11 D-31): the one in play makes the hits.
      const ball = session.activeBallId;
      // The first of three falls before the mission counts it, so that the last one completes it.
      const missing = ids.length - 2;
      const last = ids.at(-1);
      let before = session.getScore();
      let kinds: CueKind[] = [];
      if (missing > 0) {
        const progress = vi.spyOn(missions, "onSwitch").mockImplementationOnce(() => {});
        world.hit("target", ids[0] ?? -1, FRONTS[ids[0] ?? -1], ball);
        expect(g.step()).toEqual(["target"]);
        progress.mockRestore();
        expect(missions.getProgress()).toBe(0);
      }
      for (const id of ids.slice(missing)) {
        for (let i = 0; i < 5; i++) g.step();
        expect(missions.getCompletionCount()).toBe(2);
        before = session.getScore();
        world.hit("target", id, FRONTS[id], ball);
        kinds = g.step();
        if (id !== last) expect(kinds).toEqual(clears ? ["target", "sweep"] : ["target"]);
      }
      expect(kinds).toEqual(["target", "rankUp"]);
      // Points, ages for the texts, and the glint of the bank are all there.
      expect(session.getScore() - before).toBe(1500 + 5000 + clears * 12_000 + 100_000);
      expect([targets.getSweepAge(), missions.getCompletionAge()]).toEqual([0, 0]);
      expect(targets.getClearAge()).toBe(clears ? 0 : -1);
      expect(g.bankGlints).toHaveBeenCalledTimes(clears);
    },
  );

  it("(t) acceptance 20: the third orbit completes the mission: one fanfare, no hum, and its glint. Not attached, the next hum sounds over the fanfare", () => {
    for (const attach of [true, false]) {
      const g = missionGame({ attach });
      g.startMission(3);
      g.eject();
      g.almost(1);
      g.orbitGlints.mockClear();
      // On this step the observer alone would do: it takes the hum back.
      expect(orbit(g)).toEqual(["rankUp"]);
      expect(g.orbitGlints).toHaveBeenCalledTimes(1);

      // The next orbit up to 160 steps later has its glint and no hum, and after that both.
      const from = g.stepCount();
      for (const after of [158, 161]) {
        while (g.stepCount() < from + after - 2) g.step();
        expect(orbit(g), `${after} steps later`).toEqual(attach && after < 161 ? [] : ["orbit"]);
      }
      expect(g.orbitGlints).toHaveBeenCalledTimes(3);
    }
  });

  it("(u) an orbit paid on the same step before the turn that completes the mission is not heard", () => {
    /** One shot through the spinner, and one over the left orbit that pays on step `orbitAt`. */
    const play = (hits: number, orbitAt: number) => {
      const g = missionGame();
      g.startMission(1);
      g.eject();
      g.almost(hits);
      const from = g.stepCount();
      const balls = [g.world.addBall({ x: 2.55, y: 1.6 + 1.5 * 12 * FIXED_DT, vy: -12 })];
      for (let i = 1; i <= 60; i++) {
        if (i === orbitAt - 1) {
          const shot = g.world.addBall({ x: 0.35, y: 1.75 + 1.5 * 5 * FIXED_DT, vy: -5 });
          g.world.hit("flipper", 0, 1, shot);
          balls.push(shot);
        }
        g.step();
        if (i === 3 || i === orbitAt) g.world.removeBall(balls.shift() ?? -1);
      }
      return { g, heard: g.heard.flatMap(([at, kind]) => (at > from ? [[at - from, kind]] : [])) };
    };
    // First without a completion, to see on which steps the plate turns.
    const plain = play(20, 12);
    expect(plain.heard).toContainEqual([12, "orbit"]);
    const turns = plain.heard.flatMap(([at, kind]) => (kind === "spin" ? [Number(at)] : []));
    const third = turns[2] ?? NaN;
    expect(third).toBeGreaterThan(6);
    // Then the orbit on the step of the third turn, which is the last hit of the mission.
    const { g, heard } = play(3, third);
    expect(g.targets.getOrbitCount()).toBeGreaterThan(0);
    expect(heard.filter(([at]) => at === third)).toEqual([
      [third, "spin"],
      [third, "rankUp"],
    ]);
    expect(heard.map(([, kind]) => kind)).not.toContain("orbit");
    // One step earlier it is a hum that began before the fanfare, and rings out.
    const early = play(3, third - 1);
    expect(early.heard).toContainEqual([third - 1, "orbit"]);
    expect(early.heard).toContainEqual([third, "rankUp"]);
  });

  it("(v) acceptance 20: a completion on the step of the drain is heard together with it", () => {
    const g = missionGame();
    g.eject();
    g.almost(1);
    g.world.hit("drain", 600, 6, g.session.activeBallId);
    g.world.hit("bumper", 202);
    expect(g.step()).toEqual(["bumper", "rankUp", "drain"]);
  });

  it("(w) acceptance 20: the high score is heard over a fanfare that still rings", () => {
    const g = missionGame();
    const { session, world } = g;
    for (let ball = 1; ball < 3; ball++) {
      g.eject();
      world.hit("drain", 600, 6, session.activeBallId);
      g.until(() => session.getBall() > ball && g.targets.isHolding(), 700, "next ball");
    }
    g.eject();
    g.almost(1);
    // Two missions went to the back of the queue with their balls, so the third one runs.
    world.hit("target", 720, FRONTS[720]);
    expect(g.step()).toEqual(["target", "rankUp"]);
    const from = g.stepCount();
    world.hit("drain", 600, 6, session.activeBallId);
    for (let i = 0; i < 30; i++) g.step();
    expect(session.getState()).toBe("bonus");
    // A bat press skips the tally.
    session.onFlipperPress();
    g.until(() => session.getState() === "game-over", 100, "game over");
    const last = g.heard.filter(([at]) => at === g.stepCount()).map(([, kind]) => kind);
    expect(last).toEqual(["bankReset", "gameOver", "highScore"]);
    expect(g.stepCount() - from).toBeLessThan(FANFARE_QUIET_STEPS);
  });

  it("(x) main.ts attaches the missions to the feedback, once and after it has composed the game", () => {
    const code = mainSrc.replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
    const composed = code.indexOf("composeGame(world");
    const attached = code.indexOf("cueFeedback.attachMissions(missions);");
    expect(composed).toBeGreaterThan(0);
    expect(attached).toBeGreaterThan(composed);
    expect(code.split("attachMissions(")).toHaveLength(2);
    // And before the first frame.
    expect(attached).toBeLessThan(code.indexOf("new FixedStepLoop("));
  });
});

const CUP = RESERVED_SPACE.saucer.center;
/** Places that no other ball passes: over the cup, and at the right side. */
const OVER_CUP: Vec2 = { x: CUP.x, y: 3.5 };
const ASIDE: Vec2 = { x: 2.3, y: 3.2 };

/** The same game with the rules of the lock. Its ball hangs still over the cup, in play. */
function dawnGame(options: ComposeOptions = {}) {
  const g = presentedGame(options);
  const { world, session, targets, multiball, step, until } = g;
  const steps = (count: number): void => {
    for (let i = 0; i < count; i++) step();
  };
  const park = (id: BallId, at: Vec2): void => world.holdBall(id, at.x, at.y);
  /** Up to the step before ball `id` falls into the cup. */
  const aboveCup = (id: BallId): void => {
    park(id, { x: CUP.x, y: CUP.y - SAUCER_RADIUS_M - 0.01 });
    step();
    world.releaseBall(id, 0, 2);
  };
  /** Let ball `id` fall into the cup. Returns the cues of the step of the catch. */
  const catchBall = (id: BallId): CueKind[] => {
    aboveCup(id);
    const kinds = step();
    expect(targets.isHolding()).toBe(true);
    return kinds;
  };
  /** Until the cup has sent ball `id` off. It hangs still over the cup again. */
  const takeOut = (id: BallId): void => {
    until(() => !targets.isHolding(), 200, "eject");
    steps(30);
    park(id, OVER_CUP);
    step();
  };
  /** The two targets that light the first lock of a game. Returns the cues of both steps. */
  const lightLock = (): CueKind[][] =>
    ([720, 721] as const).map((id) => {
      world.hit("target", id, id === 720 ? 2.28 : 2.51);
      return step();
    });
  /** The second ball leaves the chute and hangs still. Ends with the first step of Double Dawn. */
  const launch = (): BallId => {
    until(() => session.isBallOnPlunger(), 60, "second ball");
    const second = session.activeBallId;
    park(second, ASIDE);
    until(() => multiball.isRunning(), 3, "Double Dawn");
    return second;
  };
  /**
   * Shoot ball `id` up an orbit. Returns the cues of the step on which it is paid. `beside` is
   * called at the start of that step.
   */
  const orbit = (id: BallId, lane: 740 | 741 = 740, beside: () => void = () => {}): CueKind[] => {
    park(id, { x: lane === 740 ? 0.35 : 2.55, y: 1.81 });
    step();
    world.releaseBall(id, 0, -5);
    world.hit("flipper", g.game.leftFlipperId, 1, id);
    const paid = targets.getOrbitCount();
    step();
    beside();
    const kinds = step();
    if (targets.getOrbitCount() === paid) throw new Error("no orbit");
    park(id, OVER_CUP);
    return kinds;
  };
  step({ game: { start: true } });
  const first = session.activeBallId;
  park(first, OVER_CUP);
  steps(2);
  /** Double Dawn runs, the first ball is out of the cup again, and no jackpot is paid yet. */
  const dawn = (): BallId => {
    lightLock();
    catchBall(first);
    const second = launch();
    takeOut(first);
    expect(multiball.isJackpotLit()).toBe(true);
    return second;
  };
  return { ...g, first, steps, park, aboveCup, catchBall, takeOut, lightLock, launch, orbit, dawn };
}

type Dawn = ReturnType<typeof dawnGame>;

/**
 * What the rest of the table does while both balls are in the bumpers: a bumper on every step,
 * and beside it so many sounds of middle rank that they alone would fill the pool.
 */
const NOISE: readonly (readonly [CueKind, number])[] = [
  ["flipperUp", 0],
  ["flipperDown", 1],
  ["rollover", 401],
  ["lane", 500],
  ["target", 722],
  ["nudge", 0],
];

/** The voices of the kind so far, in the order they began. */
const voicesOf = (admitted: { mock: { calls: [VoiceHandle, boolean][] } }, kind: CueKind) =>
  admitted.mock.calls.flatMap(([voice]) => (voice.kind === kind ? [voice] : []));

/** How much earlier than its own end each node of a voice stops (s), and whether it was faded. */
const cutOf = (voice: VoiceHandle) =>
  voice.sources.map((source, i) => {
    const layer = RECIPES[voice.kind].layers[i];
    const gain = voice.envs[i]?.gain;
    if (!layer || !(source instanceof FakeSource) || !(gain instanceof FakeParam)) {
      throw new Error("a voice of another make");
    }
    const { attack, hold, decay } = layer.envelope;
    const end = voice.startedAt + layer.offset + attack + hold + decay;
    return {
      early: Math.max(0, end - (source.stopTime ?? -Infinity)) > 1e-9,
      faded: gain.events.some((e) => e.type === "cancelAndHold"),
    };
  });

/** From now on both balls are in the bumpers: `NOISE` and a bumper on every step. */
function makeNoise(g: Dawn): void {
  let k = 0;
  g.eachStep.push(() => {
    k++;
    g.world.hit("bumper", 200 + (k % 3));
    g.cues.push("bumper", 200 + (k % 3), 1);
    for (const [kind, id] of NOISE) g.cues.push(kind, id, 1);
  });
}

/** The cut of a voice of this kind when nothing cuts it. */
const uncut = (kind: CueKind) => RECIPES[kind].layers.map(() => ({ early: false, faded: false }));

describe("a jackpot, from the catch to its last sample (11-15, D-37, 11-UI-SPEC acceptance 21 and 22)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Two jackpots with an orbit between them, in that noise. Returns the voice of each. */
  function play() {
    const g = dawnGame();
    const admitted = vi.spyOn(VoicePool.prototype, "add");
    const second = g.dawn();
    makeNoise(g);
    const out = [];
    for (const kind of ["jackpotUp", "jackpot"] as const) {
      g.steps(40);
      if (kind === "jackpot") g.orbit(second);
      expect(g.catchBall(g.first)).toContain(kind);
      expect(g.audio.activeVoices()).toBe(MAX_VOICES);
      const [voice, ...more] = voicesOf(admitted, kind);
      if (!voice || more.length > 0) throw new Error(`${kind}: not one voice`);
      // Past its end, while the cup sends the ball off again.
      while (g.fake.currentTime < voice.endsAt) g.step();
      out.push(cutOf(voice));
      g.takeOut(g.first);
    }
    return out;
  }

  it("tracer: with bumpers on every step and a full pool, every node of both fanfares stops at its own end and none earlier", () => {
    expect(play()).toEqual([uncut("jackpotUp"), uncut("jackpot")]);
  });

  it("control: with the rank of a middle sound both are cut off", () => {
    const kinds = ["jackpotUp", "jackpot"] as const;
    try {
      for (const kind of kinds) Object.assign(RECIPES[kind], { priority: "middle" });
      for (const nodes of play()) {
        expect(nodes.length).toBeGreaterThan(0);
        for (const node of nodes) expect(node.faded).toBe(true);
        expect(nodes.some((node) => node.early)).toBe(true);
      }
    } finally {
      for (const kind of kinds) Object.assign(RECIPES[kind], { priority: "high" });
    }
  });

  it("acceptance 22: the first one of a game is one jackpotUp, and each one after it a semitone higher", () => {
    const g = dawnGame();
    const second = g.dawn();
    const pitches: number[] = [];
    for (let i = 0; i < 7; i++) {
      if (i > 0) g.orbit(second);
      const rank = g.missions.getRank();
      expect(g.catchBall(g.first)).toEqual(["saucerCatch", i === 0 ? "jackpotUp" : "jackpot"]);
      expect(g.missions.getRank() - rank).toBe(i === 0 ? 1 : 0);
      expect(g.latest()[1]).toMatchObject({ elementId: -1, strength: Math.min(i, 5) / 5 });
      // The three short notes and the ringing one: the only sawtooths that start on this step.
      const [note] = g.fake
        .sources()
        .filter(
          (o): o is FakeOscillator =>
            o instanceof FakeOscillator &&
            o.type === "sawtooth" &&
            (o.startTime ?? 0) >= g.fake.currentTime,
        );
      pitches.push(note?.frequency.events[0]?.value ?? NaN);
      g.takeOut(g.first);
    }
    pitches.forEach((hz, i) => {
      expect(hz, `jackpot ${i + 1}`).toBeCloseTo(523 * semitoneRatio(Math.min(i, 5)), 6);
    });
  });

  it("a mission that is completed on the same step is heard as well, and the rank only once", () => {
    const g = dawnGame();
    // The first catch of the game starts a mission.
    expect(g.catchBall(g.first)).toEqual(["saucerCatch", "missionStart"]);
    g.takeOut(g.first);
    g.dawn();
    const goal = MISSIONS[g.missions.getMission()]?.goal ?? NaN;
    for (let i = g.missions.getProgress(); i < goal - 1; i++) g.session.onSwitch("bumper", -1);
    g.aboveCup(g.first);
    const before = g.session.getScore();
    g.world.hit("bumper", 202);
    expect(g.step()).toEqual(["bumper", "missionDone", "saucerCatch", "jackpotUp"]);
    expect(g.session.getScore() - before).toBe(BUMPER_POINTS + 50_000 + 2500 + 40_000);
    expect(g.missions.getRank()).toBe(3);
  });

  it("in the 160 steps after it an orbit has its points, its glint and no hum, and on step 161 both", () => {
    for (const age of [160, 161]) {
      const g = dawnGame();
      const second = g.dawn();
      g.catchBall(g.first);
      // This one lights the jackpot again, so that the next one is an orbit and nothing more.
      g.orbit(second);
      // It is paid on the third step from here.
      while (g.multiball.getJackpotAge() < age - 3) g.step();
      const glints = vi.spyOn(g.effects, "onOrbit");
      const before = g.session.getScore();
      const kinds = g.orbit(second);
      expect(g.multiball.getJackpotAge()).toBe(age);
      expect(kinds).toEqual(age > 160 ? ["orbit"] : []);
      expect(glints).toHaveBeenCalledTimes(1);
      expect(g.session.getScore() - before).toBe(5000);
    }
  });

  it("main.ts attaches the multiball to the feedback, once and after it has composed the game", () => {
    const code = mainSrc.replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
    const attached = code.indexOf("cueFeedback.attachMultiball(multiball);");
    expect(attached).toBeGreaterThan(code.indexOf("composeGame(world"));
    expect(code.split("attachMultiball(")).toHaveLength(2);
    // And before the first frame.
    expect(attached).toBeLessThan(code.indexOf("new FixedStepLoop("));
  });
});

describe("lock, start and relight of Double Dawn on the real table (11-15, 11-UI-SPEC, Rules)", () => {
  it("one of two pushes no new sound, the second fallen target lockLit beside its clack, and a sweep gives way to it", () => {
    expect(dawnGame().lightLock()).toEqual([["target"], ["target", "lockLit"]]);

    const g = dawnGame();
    const shot = (id: number, y: number): CueKind[] => {
      // A sweep belongs to the ball that makes both hits.
      g.world.hit("target", id, y, g.first);
      return g.step();
    };
    expect(shot(720, 2.28)).toEqual(["target"]);
    expect(shot(721, 2.51)).toEqual(["target", "lockLit"]);
    expect(g.targets.getSweepAge()).toBe(0);
  });

  it("a catch that locks is ballLocked beside saucerCatch, and the start is one doubleDawn, on the step the second ball is clear of the chute", () => {
    const g = dawnGame();
    g.lightLock();
    expect(g.catchBall(g.first)).toEqual(["saucerCatch", "ballLocked"]);
    // The player's own full plunge.
    g.until(() => g.session.isBallOnPlunger(), 60, "second ball");
    g.step({ plunger: { press: true }, plungerHeld: true });
    for (let i = 0; i < 100; i++) g.step({ plungerHeld: true });
    expect(g.step({ plunger: { release: true } })).toEqual(["launch"]);
    g.until(() => g.multiball.getStartCount() === 1, 120, "Double Dawn");
    expect(g.latest().at(-1)).toMatchObject({ kind: "doubleDawn", elementId: -1, strength: 1 });
    expect(g.multiball.getStartAge()).toBe(0);
    g.steps(300);
    expect(g.heard.filter(([, kind]) => kind === "doubleDawn")).toHaveLength(1);
  });

  it("an orbit that relights the jackpot is jackpotLit and no orbit, also over a fanfare; the next one hums again", () => {
    const g = dawnGame();
    const second = g.dawn();
    for (const wait of [0, 170]) {
      g.catchBall(g.first);
      g.steps(wait);
      expect(g.orbit(second)).toEqual(["jackpotLit"]);
      expect(g.targets.getOrbitAge()).toBe(0);
      g.takeOut(g.first);
    }
    g.steps(170);
    expect(g.orbit(second)).toEqual(["orbit"]);
  });

  it("two orbits on the step of a relight lose both hums", () => {
    const g = dawnGame();
    const second = g.dawn();
    g.catchBall(g.first);
    g.takeOut(g.first);
    g.steps(170);
    const paid = g.targets.getOrbitCount();
    for (const [id, x] of [
      [g.first, 0.35],
      [second, 2.55],
    ] as const) {
      g.park(id, { x, y: 1.81 });
    }
    g.step();
    for (const id of [g.first, second]) {
      g.world.releaseBall(id, 0, -5);
      g.world.hit("flipper", 0, 1, id);
    }
    let kinds: CueKind[] = [];
    for (let i = 0; g.targets.getOrbitCount() === paid && i < 5; i++) kinds = g.step();
    expect(g.targets.getOrbitCount() - paid).toBe(2);
    expect(kinds).toEqual(["jackpotLit"]);
  });

  it("a later lock: the first bank is a bankClear, and the second one lockLit in its place", () => {
    const g = dawnGame();
    const second = g.dawn();
    while (g.multiball.getStartAge() < 1440) g.step();
    g.world.hit("drain", 600, 6, second);
    g.step();
    /** The bank goes down target by target. Returns the cues of the last one. */
    const clearBank = (): CueKind[] => {
      let kinds: CueKind[] = [];
      for (const [id, y] of [
        [720, 2.28],
        [721, 2.51],
        [722, 2.74],
      ] as const) {
        if (!g.targets.isTargetUp(id)) continue;
        g.steps(70);
        g.world.hit("target", id, y);
        kinds = g.step();
      }
      g.until(() => g.targets.isTargetUp(720), 400, "the bank rises");
      return kinds;
    };
    expect(clearBank()).toEqual(["target", "bankClear"]);
    expect(clearBank()).toEqual(["target", "lockLit"]);
    // With the lock lit a bank is a bank again.
    expect(clearBank()).toEqual(["target", "bankClear"]);
  });

  it("the end of the save, of its grace and of the last chance are silent", () => {
    const g = dawnGame();
    const second = g.dawn();
    const from = g.stepCount();
    while (g.multiball.getStartAge() < 1500) g.step();
    g.world.hit("drain", 600, 6, second);
    g.step();
    const lost = g.stepCount();
    g.steps(500);
    expect(g.multiball.isLastChance()).toBe(false);
    expect(g.heard.filter(([at]) => at > from)).toEqual([[lost, "multiballEnd"]]);
  });

  it("acceptance 25: a mission locked with 4 s left ticks no more, not at the jump to 10 s either, and goes on ticking from 5 when Double Dawn is over", () => {
    const g = dawnGame();
    g.catchBall(g.first);
    g.takeOut(g.first);
    const { missions, multiball } = g;
    const ticks = (from: number): number[] =>
      g.heard.flatMap(([at, kind]) => (kind === "missionTick" && at > from ? [at] : []));
    g.until(() => missions.getSecondsLeft() === 4, 5000, "4 s left");
    expect(ticks(0)).toHaveLength(2);
    g.lightLock();
    g.catchBall(g.first);
    const locked = g.stepCount();
    expect(missions.getSecondsLeft()).toBe(10);
    g.steps(700);
    const second = g.launch();
    g.takeOut(g.first);
    while (multiball.getStartAge() < 1500) g.step();
    expect([missions.getSecondsLeft(), ticks(locked)]).toEqual([10, []]);
    g.world.hit("drain", 600, 6, second);
    g.step();
    const over = g.stepCount();
    g.steps(1600);
    expect(ticks(locked).map((at) => at - over)).toEqual([600, 720, 840, 960, 1080]);
    expect(g.heard.at(-1)?.[1]).toBe("missionFail");
  });
});

describe("what a drain sounds and looks like (11-15, D-22, 11-UI-SPEC, When a ball drains, acceptance 23)", () => {
  const drain = (g: Dawn, ...ids: BallId[]): void => {
    for (const id of ids) g.world.hit("drain", 600, 6, id);
  };
  const toAge = (g: Dawn, age: number): void => {
    while (g.multiball.getStartAge() < age) g.step();
  };
  const tilt = (g: Dawn): void => {
    g.until(
      () => {
        if (g.session.getState() !== "tilted") g.step({ game: { nudgeUp: true } });
        return g.session.getState() === "tilted";
      },
      200,
      "tilt",
    );
  };
  /** In Double Dawn, `age` steps after its start, or a little later. */
  const inDawn = (age: number): [Dawn, BallId] => {
    const g = dawnGame();
    const second = g.dawn();
    toAge(g, age);
    return [g, second];
  };

  /**
   * The rows of the contract, each played up to the step before it. `flash` is that of the drain
   * line, `shakes` the number of shakes. "Today" is what a game with one ball does since Phase 6.
   */
  const ROWS: readonly {
    readonly row: string;
    readonly play: () => Dawn;
    readonly sounds: readonly CueKind[];
    readonly flash: number;
    readonly shakes: number;
  }[] = [
    {
      row: "saved in multiball, one",
      play: () => {
        const [g, second] = inDawn(300);
        drain(g, second);
        return g;
      },
      sounds: ["ballSave"],
      flash: 0.4,
      shakes: 0,
    },
    {
      row: "saved in multiball, both in a step",
      play: () => {
        const [g, second] = inDawn(300);
        drain(g, g.first, second);
        return g;
      },
      sounds: ["ballSave"],
      flash: 0.4,
      shakes: 0,
    },
    {
      row: "saved in the hidden grace",
      play: () => {
        const [g, second] = inDawn(1300);
        drain(g, second);
        return g;
      },
      sounds: ["ballSave"],
      flash: 0.4,
      shakes: 0,
    },
    {
      row: "one of two is lost",
      play: () => {
        const [g, second] = inDawn(1440);
        drain(g, second);
        return g;
      },
      sounds: ["multiballEnd"],
      flash: 0.4,
      shakes: 0,
    },
    {
      row: "the last one, in the last chance",
      play: () => {
        const [g, second] = inDawn(1440);
        drain(g, second);
        g.steps(100);
        drain(g, g.first);
        return g;
      },
      sounds: ["drain"],
      flash: 1,
      shakes: 1,
    },
    {
      row: "both lost in one step",
      play: () => {
        const [g, second] = inDawn(1440);
        drain(g, g.first, second);
        return g;
      },
      sounds: ["drain"],
      flash: 1,
      shakes: 1,
    },
    {
      row: "after a tilt, not the last ball",
      play: () => {
        const [g, second] = inDawn(300);
        tilt(g);
        g.steps(10);
        drain(g, second);
        return g;
      },
      sounds: [],
      flash: 0.4,
      shakes: 0,
    },
    {
      row: "after a tilt, the last ball",
      play: () => {
        const [g, second] = inDawn(300);
        tilt(g);
        g.steps(10);
        drain(g, second);
        g.steps(10);
        drain(g, g.first);
        return g;
      },
      sounds: ["drain"],
      flash: 1,
      shakes: 1,
    },
    {
      row: "after a tilt, both in one step",
      play: () => {
        const [g, second] = inDawn(300);
        tilt(g);
        g.steps(10);
        drain(g, g.first, second);
        return g;
      },
      sounds: ["drain"],
      flash: 1,
      shakes: 1,
    },
    {
      row: "today: the ball save brings the only ball back",
      play: () => {
        const g = dawnGame();
        g.steps(20);
        drain(g, g.first);
        return g;
      },
      sounds: ["drain", "ballSave"],
      flash: 1,
      shakes: 1,
    },
    {
      row: "today: the only ball is lost",
      play: () => {
        const g = dawnGame();
        g.steps(1500);
        drain(g, g.first);
        return g;
      },
      sounds: ["drain"],
      flash: 1,
      shakes: 1,
    },
    {
      row: "today: the only ball after a tilt",
      play: () => {
        const g = dawnGame();
        tilt(g);
        g.steps(10);
        drain(g, g.first);
        return g;
      },
      sounds: ["drain"],
      flash: 1,
      shakes: 1,
    },
  ];

  it.each(ROWS)("$row", ({ play, sounds, flash, shakes }) => {
    const g = play();
    const trauma = vi.spyOn(g.effects.shake, "addTrauma");
    g.flash.records.length = 0;
    // The first row of the tally ticks on the step of the drain, as it always did.
    expect(g.step().filter((kind) => kind !== "bonusTick")).toEqual(sounds);
    expect(g.flash.records).toEqual([{ elementId: 600, strength: flash }]);
    expect(trauma).toHaveBeenCalledTimes(shakes);
    // And it is over with that step.
    const more = Array.from({ length: 10 }, () => g.step()).flat();
    expect(more.filter((kind) => kind !== "bankReset")).toEqual([]);
    expect(g.flash.records).toHaveLength(1);
    expect(trauma).toHaveBeenCalledTimes(shakes);
  });

  /** The three nudges before the one that tilts, up to the step on which that one counts. */
  const almostTilt = (g: Dawn): void => {
    for (let i = 0; i < 3; i++) {
      g.step({ game: { nudgeUp: true } });
      g.steps(NUDGE_COOLDOWN_STEPS);
    }
    expect(g.session.getState()).toBe("playing");
  };

  /**
   * Tilt on the next step, which has to end the turn. Returns the cues of that step, every tilt
   * heard after it, and how often the tilt and everything together shook the table.
   */
  const tiltAndEnd = (g: Dawn): { sounds: CueKind[]; later: CueKind[]; shakes: number[] } => {
    const trauma = vi.spyOn(g.effects.shake, "addTrauma");
    const onTilt = vi.spyOn(g.effects, "onTilt");
    const sounds = g.step({ game: { nudgeUp: true } });
    expect([g.session.getState(), g.session.isBonusForfeit()]).toEqual(["bonus", true]);
    const shakes = [onTilt.mock.calls.length, trauma.mock.calls.length];
    // Over the forfeit, the next serve and a little more.
    const later = Array.from({ length: 200 }, () => g.step()).flat();
    expect(g.session.getState()).toBe("playing");
    expect([onTilt.mock.calls.length, trauma.mock.calls.length]).toEqual(shakes);
    return { sounds, later: later.filter((kind) => kind === "tilt"), shakes };
  };

  it.each([1, 6, 12])(
    "a tilt that ends the turn on its own step has its buzzer and its shake: both balls saved together, tilt %i steps later (R1-WR-01)",
    (wait) => {
      const [g, second] = inDawn(300);
      almostTilt(g);
      drain(g, g.first, second);
      expect(g.step()).toEqual(["ballSave"]);
      g.steps(wait - 1);
      // One lies on the plunger, the other one is owed.
      expect([g.session.getBallCount(), g.session.getState()]).toEqual([1, "playing"]);
      expect(tiltAndEnd(g)).toEqual({
        sounds: ["nudge", "tilt", "ballLost"],
        later: [],
        shakes: [1, 1],
      });
    },
  );

  it("a ball that drains on the very step of the tilt: buzzer and growl, with one ball and with two (R1-WR-01)", () => {
    const one = dawnGame();
    one.steps(1500);
    almostTilt(one);
    drain(one, one.first);
    const both = inDawn(300);
    almostTilt(both[0]);
    drain(both[0], both[0].first, both[1]);
    for (const g of [one, both[0]]) {
      expect(tiltAndEnd(g)).toEqual({
        sounds: ["nudge", "tilt", "drain"],
        later: [],
        shakes: [1, 2],
      });
    }
  });

  /** The last hit of the mission that runs, on the next step. The lap of light begins with it. */
  const completeOnNextStep = (g: Dawn): void => {
    const mission = MISSIONS[g.missions.getMission()];
    if (mission?.counts !== "bumper") throw new Error("not the mission with the bumpers");
    for (let i = g.missions.getProgress(); i < mission.goal - 1; i++) {
      g.session.onSwitch("bumper", 200);
    }
    g.world.hit("bumper", 200, 1, g.first);
  };
  /** The game with a mission that began at its first catch. The first ball is out of the cup. */
  const missionStarted = (): Dawn => {
    const g = dawnGame();
    expect(g.catchBall(g.first)).toContain("missionStart");
    g.takeOut(g.first);
    return g;
  };
  /** The levels of the lamps of the lap, in its order. */
  const lapLevels = (g: Dawn): number[] => LAMP_SWEEP_ORDER.map((lamp) => g.lamps.level(lamp, 1));

  it.each<[string, () => Dawn]>([
    [
      "both balls saved together, tilt 1 step later",
      () => {
        const g = missionStarted();
        const second = g.dawn();
        toAge(g, 300);
        almostTilt(g);
        completeOnNextStep(g);
        expect(g.step()).toContain("rankUp");
        drain(g, g.first, second);
        expect(g.step()).toContain("ballSave");
        expect(g.session.getBallCount()).toBe(1);
        return g;
      },
    ],
    [
      "the only ball, drained on the very step of the tilt",
      () => {
        const g = missionStarted();
        g.steps(1500);
        almostTilt(g);
        completeOnNextStep(g);
        expect(g.step()).toContain("rankUp");
        g.step();
        drain(g, g.first);
        return g;
      },
    ],
  ])(
    "a tilt that ends the turn on its own step ends the lap of light too: %s (12 D-27, 11-REVIEW WR-01)",
    (_, play) => {
      const g = play();
      expect(g.missions.getCompletionCount()).toBe(1);
      expect([lapLevels(g)[0], g.session.getState()]).toEqual([0.5, "playing"]);
      let before = lapLevels(g);
      g.step({ game: { nudgeUp: true } });
      expect([g.session.getState(), g.session.isBonusForfeit()]).toEqual(["bonus", true]);
      // No lamp of the lap has a target from that step on: none gets brighter, and all go out.
      const brighter: string[] = [];
      for (let n = 1; n <= 120 && g.session.getState() === "bonus"; n++) {
        const now = lapLevels(g);
        now.forEach((level, k) => {
          const dark = n >= 15 && level > 0;
          if (level > (before[k] ?? 0) || dark) {
            brighter.push(`lamp ${LAMP_SWEEP_ORDER[k] ?? -1}, step ${n}: ${level}`);
          }
        });
        before = now;
        g.step();
      }
      expect(brighter).toEqual([]);
    },
  );

  it("a saved ball that starts by itself is one launch at full strength, one for each ball", () => {
    const [g, second] = inDawn(300);
    drain(g, g.first, second);
    g.step();
    const from = g.stepCount();
    const launches: number[] = [];
    for (let i = 0; i < 300; i++) {
      g.step();
      for (const { kind, elementId, strength } of g.latest()) {
        if (kind !== "launch") continue;
        expect([elementId, strength]).toEqual([-1, 1]);
        launches.push(g.stepCount() - from);
      }
    }
    expect(launches).toHaveLength(2);
    expect(launches[0]).toBeLessThan(30);
  });
});

describe("two balls that meet, in the game (11-15, D-30, 11-UI-SPEC acceptance 24)", () => {
  /** The second ball flies at the first one, which hangs still in the free space below the cup. */
  const throwAtFirst = (g: Dawn, second: BallId): CueKind[] => {
    g.park(second, { x: CUP.x + 0.5, y: 5.1 });
    // Around the cup, which would catch it on a straight way.
    for (const [x, y] of [
      [0.8, 3.5],
      [0.8, 5.1],
      [CUP.x, 5.1],
    ] as const) {
      g.park(g.first, { x, y });
      g.step();
    }
    expect(g.targets.isHolding()).toBe(false);
    g.world.releaseBall(second, -4, 0);
    // It bounces off, and reaches nothing else by then.
    return Array.from({ length: 12 }, () => g.step()).flat();
  };

  it("one click, and no spark, no flash and no shake", () => {
    const g = dawnGame();
    const second = g.dawn();
    new ContactFlash(g.game.router, g.flash);
    g.steps(60);
    const alive = g.effects.particles.aliveCount();
    const trauma = vi.spyOn(g.effects.shake, "addTrauma");
    g.flash.records.length = 0;
    expect(throwAtFirst(g, second)).toEqual(["ballClack"]);
    expect(g.effects.particles.aliveCount()).toBeLessThanOrEqual(alive);
    expect(trauma).not.toHaveBeenCalled();
    expect(g.flash.records).toEqual([]);
  });

  it("a hit on the ball in the cup clicks too, and there is no second saucerCatch", () => {
    const g = dawnGame();
    g.lightLock();
    g.catchBall(g.first);
    const second = g.launch();
    g.park(second, { x: CUP.x + 0.02, y: 4.1 });
    g.step();
    expect(g.targets.isHolding()).toBe(true);
    const catches = g.targets.getCatchCount();
    g.world.releaseBall(second, 0, 3);
    const kinds = Array.from({ length: 12 }, () => g.step()).flat();
    expect(kinds.filter((kind) => kind !== "saucerWarn")).toEqual(["ballClack"]);
    expect(g.targets.getCatchCount()).toBe(catches);
  });

  it("on a tilted table two balls still click: it is a contact and no score", () => {
    const g = dawnGame();
    const second = g.dawn();
    for (let i = 0; g.session.getState() !== "tilted"; i++) {
      if (i > 4 * NUDGE_COOLDOWN_STEPS) throw new Error("no tilt");
      g.step({ game: { nudgeUp: true } });
    }
    const score = g.session.getScore();
    expect(throwAtFirst(g, second)).toEqual(["ballClack"]);
    expect(g.session.getScore()).toBe(score);
  });

  it("main.ts builds it once, on the router and the cues of the game, and ticks it once in the step", () => {
    const code = mainSrc.replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
    expect(code.split("new BallClack(")).toHaveLength(2);
    expect(code).toContain("const ballClack = new BallClack(router, cues);");
    const post = code.slice(code.indexOf("function onPostStep()"));
    const body = post.slice(0, post.indexOf("\n  }"));
    expect(body.split("ballClack.tick();")).toHaveLength(2);
    expect(body.indexOf("ballClack.tick();")).toBeGreaterThan(body.indexOf("afterStep();"));
  });
});

/**
 * The game at Dawnwarden with the rules of the finale: First Light is lit. `before` plays with the
 * game before that.
 */
function finaleGame(before: (g: Dawn) => void = () => {}) {
  const g = dawnGame({ finaleRules: true });
  before(g);
  promoteToTop(g.game.ranks);
  expect(g.multiball.getSaucerUse()).toBe("firstLight");
  const { firstLight } = g.multiball;
  /** First Light runs, and both balls hang still in play. Returns the second one. */
  const start = (): BallId => {
    g.catchBall(g.first);
    const second = g.launch();
    g.takeOut(g.first);
    expect(firstLight.isRunning()).toBe(true);
    return second;
  };
  const lights = vi.spyOn(g.effects, "onJackpot");
  /** What the jackpots of the latest step sounded and lit: the strength of each cue, and each shot. */
  const paidNow = (): [number[], number[]] => {
    const strengths = g.latest().flatMap((c) => (c.kind === "jackpot" ? [c.strength] : []));
    const shots = lights.mock.calls.map(([id]) => id);
    lights.mockClear();
    return [strengths, shots];
  };
  /** Up to the step on which First Light has ended on time. */
  const toEnd = (): void => {
    const ends = firstLight.getEndCount();
    g.until(() => firstLight.getEndCount() > ends, 6000, "end of First Light");
  };
  return { ...g, firstLight, start, paidNow, toEnd };
}
type Finale = ReturnType<typeof finaleGame>;

/** One step on which these targets fall. Returns its cues. */
const hitTargets = (g: Dawn, ...ids: (720 | 721 | 722)[]): CueKind[] => {
  for (const id of ids) g.world.hit("target", id, { 720: 2.28, 721: 2.51, 722: 2.74 }[id]);
  return g.step();
};

describe("start and end of First Light, to their last sample (12-10, FINAL-01, 12 D-24)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("tracer: the catch is saucerCatch and ballLocked, and the step on which the second ball is clear of the chute one firstLight", () => {
    const g = finaleGame();
    expect(g.catchBall(g.first).join(" ")).toBe("saucerCatch ballLocked");
    g.until(() => g.session.isBallOnPlunger(), 60, "second ball");
    g.step({ plunger: { press: true }, plungerHeld: true });
    for (let i = 0; i < 100; i++) g.step({ plungerHeld: true });
    expect(g.step({ plunger: { release: true } })).toEqual(["launch"]);
    g.until(() => g.firstLight.getStartCount() === 1, 120, "First Light");
    const started = g.stepCount();
    expect(g.firstLight.getStartAge()).toBe(0);
    expect(g.latest()).toContainEqual({ kind: "firstLight", elementId: -1, strength: 1 });
    // Its lowest wave is a source that sounds: no other recipe has 98 Hz.
    const [hum, ...more] = g.fake
      .sources()
      .filter(
        (o): o is FakeOscillator =>
          o instanceof FakeOscillator && o.frequency.events[0]?.value === 98,
      );
    if (!hum || more.length > 0) throw new Error("not one hum");
    expect(g.fake.reachesDestination(hum)).toBe(true);
    expect((hum.startTime ?? NaN) - g.fake.currentTime).toBeCloseTo(0, 1);
    g.steps(300);
    const of = (kind: CueKind) => g.heard.flatMap(([at, k]) => (k === kind ? [at] : []));
    expect(of("firstLight")).toEqual([started]);
    expect(of("ballLocked")).toHaveLength(1);
    expect(of("doubleDawn")).toEqual([]);
  });

  it("acceptance 29: with bumpers on every step and a full pool, every node of it stops at its own end and none earlier", () => {
    const g = finaleGame();
    const admitted = vi.spyOn(VoicePool.prototype, "add");
    g.catchBall(g.first);
    makeNoise(g);
    g.steps(40);
    g.launch();
    expect(g.audio.activeVoices()).toBe(MAX_VOICES);
    const [voice, ...more] = voicesOf(admitted, "firstLight");
    if (!voice || more.length > 0) throw new Error("not one voice");
    while (g.fake.currentTime < voice.endsAt) g.step();
    expect(cutOf(voice)).toEqual(uncut("firstLight"));
  });

  it("acceptance 29: the same for the end", () => {
    const g = finaleGame();
    const admitted = vi.spyOn(VoicePool.prototype, "add");
    g.start();
    while (g.firstLight.getStartAge() < 5600) g.step();
    makeNoise(g);
    g.toEnd();
    expect(g.audio.activeVoices()).toBe(MAX_VOICES);
    const [voice, ...more] = voicesOf(admitted, "firstLightEnd");
    if (!voice || more.length > 0) throw new Error("not one voice");
    while (g.fake.currentTime < voice.endsAt) g.step();
    expect(cutOf(voice)).toEqual(uncut("firstLightEnd"));
  });
});

describe("the jackpots of First Light, each at its shot (12-10, FINAL-01, 12 D-24, D-29)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Where the jackpot rings of the latest step begin (m), the sparks of a jackpot beside them. */
  const newRings = (g: Finale): { rings: [number, number][]; sparks: number } => {
    const { kind, age, x, y, capacity } = g.effects.particles;
    const rings: [number, number][] = [];
    let sparks = 0;
    for (let i = 0; i < capacity; i++) {
      if ((age[i] ?? 1) > 1.5 * FIXED_DT) continue;
      if (kind[i] === RING_JACKPOT) rings.push([x[i] ?? NaN, y[i] ?? NaN]);
      if (kind[i] === SPARK_JACKPOT) sparks++;
    }
    return { rings, sparks };
  };
  /** The pitch of the first note of the jackpot of the latest step (Hz). */
  const pitchNow = (g: Finale): number => {
    const note = g.fake.sources().find(
      (o): o is FakeOscillator =>
        o instanceof FakeOscillator &&
        o.type === "sawtooth" &&
        // Not the chord of the start, whose sources wait for the rays.
        Math.abs((o.startTime ?? 0) - g.fake.currentTime) < 0.01,
    );
    return note?.frequency.events[0]?.value ?? NaN;
  };

  it("tracer: a target is one jackpot two semitones up, beside its clack, with one ring at the target", () => {
    const g = finaleGame();
    g.start();
    expect(hitTargets(g, 721).join(" ")).toBe("target jackpot");
    expect(g.paidNow().join(" ")).toBe("0.4 721");
    expect(pitchNow(g)).toBeCloseTo(523 * semitoneRatio(2), 6);
    const { rings, sparks } = newRings(g);
    expect([rings.length, sparks]).toEqual([1, 12]);
    const [[x, y] = [NaN, NaN]] = rings;
    expect([x, y].map((v) => v.toFixed(1))).toEqual(["0.2", "2.5"]);
  });

  it("acceptance 14 and 28: each of the six main shots has its pitch and its own place, and nothing else sounds beside it", () => {
    const g = finaleGame();
    const second = g.start();
    const places = new Set<string>();
    const shots: readonly (readonly [number, readonly CueKind[], number, () => CueKind[]])[] = [
      [720, ["target", "jackpot"], 2, () => hitTargets(g, 720)],
      [740, ["jackpot"], 4, () => g.orbit(second)],
      // The second one of a sweep, and the third one clears the bank: neither has a sound here.
      [721, ["target", "jackpot"], 2, () => hitTargets(g, 721)],
      [741, ["jackpot"], 5, () => g.orbit(second, 741)],
      [722, ["target", "jackpot"], 2, () => hitTargets(g, 722)],
      [750, ["saucerCatch", "jackpot"], 0, () => g.catchBall(g.first)],
    ];
    const clears = g.targets.getClearCount();
    for (const [id, cues, semitones, shoot] of shots) {
      g.steps(30);
      const kinds = shoot();
      expect(kinds, `shot ${id}`).toEqual(cues);
      expect(g.paidNow()).toEqual([[semitones / 5], [id]]);
      expect(pitchNow(g)).toBeCloseTo(523 * semitoneRatio(semitones), 6);
      const at = newRings(g).rings.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`);
      expect(at).toHaveLength(1);
      places.add(at.join());
    }
    expect(places.size).toBe(6);
    expect(g.targets.getClearCount()).toBe(clears + 1);
  });

  it("a target and the right orbit on one step: one jackpot at the higher pitch, and two rings at two places", () => {
    const g = finaleGame();
    const second = g.start();
    const kinds = g.orbit(second, 741, () => g.world.hit("target", 720, 2.28));
    expect(kinds).toEqual(["target", "jackpot"]);
    expect(g.paidNow()).toEqual([[1], [720, 741]]);
    const { rings, sparks } = newRings(g);
    expect([rings.length, sparks]).toEqual([2, 24]);
    expect(Math.abs((rings[0]?.[0] ?? 0) - (rings[1]?.[0] ?? 0))).toBeGreaterThan(1);
    expect(g.firstLight.getTotal()).toBe(150_000);
  });

  it("no jackpot of it promotes, also not after one of Double Dawn that did, and Double Dawn climbs from 0 before and after it, at the saucer", () => {
    /** Three jackpots of a Double Dawn at the saucer. */
    const three = (g: Dawn, second: BallId): [number, CueKind][] =>
      [0, 1, 2].map((i) => {
        if (i > 0 || !g.multiball.isJackpotLit()) expect(g.orbit(second)).toEqual(["jackpotLit"]);
        expect(g.catchBall(g.first)[0]).toBe("saucerCatch");
        const [, paid] = g.latest();
        g.takeOut(g.first);
        return [paid?.strength ?? NaN, paid?.kind ?? "bank"];
      });
    const lights = vi.spyOn(EffectsTracker.prototype, "onJackpot");
    const g = finaleGame((before) => {
      const second = before.dawn();
      expect(three(before, second)).toEqual([
        [0, "jackpotUp"],
        [0.2, "jackpot"],
        [0.4, "jackpot"],
      ]);
      while (before.multiball.getStartAge() < 1440) before.step();
      before.world.hit("drain", 600, 6, second);
      expect(before.step()).toEqual(["multiballEnd"]);
    });
    expect(lights.mock.calls).toEqual([[750], [750], [750]]);
    const from = g.stepCount();
    const second = g.start();
    // The two that lit the lock are still down.
    hitTargets(g, 722);
    g.orbit(second);
    g.orbit(second, 741);
    g.catchBall(g.first);
    expect(g.firstLight.getJackpots()).toBe(4);
    g.takeOut(g.first);
    g.toEnd();
    const cues = g.heard.flatMap(([at, kind]) => (at > from ? [kind] : []));
    expect(cues.filter((kind) => kind === "jackpot")).toHaveLength(4);
    expect(cues.filter((kind) => kind === "jackpotUp" || kind === "rankUp")).toEqual([]);

    lights.mockClear();
    expect(three(g, second)).toEqual([
      [0, "jackpot"],
      [0.2, "jackpot"],
      [0.4, "jackpot"],
    ]);
    expect(lights.mock.calls).toEqual([[750], [750], [750]]);
  });

  it("beside the jackpots the bank, the sweep, the lock and the orbits are quiet, and what happens to the ball is heard", () => {
    const g = finaleGame();
    const second = g.start();
    const from = g.stepCount();
    for (const id of [720, 721, 722] as const) {
      g.world.hit("target", id, { 720: 2.28, 721: 2.51, 722: 2.74 }[id], g.first);
      g.step();
    }
    expect(g.targets.getSweepAge()).toBe(0);
    g.orbit(second);
    g.orbit(second, 741);
    g.world.hit("bumper", 201);
    g.steps(5);
    g.catchBall(g.first);
    g.world.hit("drain", 600, 6, second);
    g.steps(2);
    const heard = new Set(g.heard.flatMap(([at, kind]) => (at > from ? [kind] : [])));
    for (const kind of ["bankClear", "lockLit", "sweep", "orbit", "skillShot"] as const) {
      expect(heard, kind).not.toContain(kind);
    }
    for (const kind of ["target", "bumper", "saucerCatch", "ballSave"] as const) {
      expect(heard, kind).toContain(kind);
    }
  });

  it("the quiet time goes on over the end: an orbit 160 steps after the last jackpot has no hum, one a step later has", () => {
    for (const age of [160, 161]) {
      const g = finaleGame();
      const second = g.start();
      while (g.firstLight.getStartAge() < 5600) g.step();
      hitTargets(g, 720);
      g.toEnd();
      expect(g.orbit(second)).toEqual(["jackpotLit"]);
      // It is paid on the third step from here.
      while (g.multiball.getJackpotAge() < age - 3) g.step();
      expect(g.orbit(second)).toEqual(age > 160 ? ["orbit"] : []);
      expect(g.multiball.getJackpotAge()).toBe(age);
    }
  });

  it("acceptance 29: of two jackpots 60 steps apart the new one cuts the old one off within 5 ms, and nothing else does", () => {
    const g = finaleGame();
    const admitted = vi.spyOn(VoicePool.prototype, "add");
    g.start();
    makeNoise(g);
    g.steps(40);
    hitTargets(g, 720);
    g.steps(59);
    const [first] = voicesOf(admitted, "jackpot");
    if (!first) throw new Error("no voice");
    // Up to here it rings on, over both balls in the bumpers.
    expect(g.audio.activeVoices()).toBe(MAX_VOICES);
    expect(cutOf(first)).toEqual(uncut("jackpot"));

    hitTargets(g, 721);
    const nodes = cutOf(first);
    const later = nodes.slice(3);
    expect(later).toEqual(later.map(() => ({ early: true, faded: true })));
    const [, next, ...more] = voicesOf(admitted, "jackpot");
    if (!next || more.length > 0) throw new Error("not two voices");
    // Silent 5 ms after the new one begins, and stopped right behind that.
    for (const source of first.sources) {
      const { stopTime } = source as FakeSource;
      expect((stopTime ?? NaN) - next.startedAt).toBeLessThan(STEAL_FADE_S + 0.001);
    }
    while (g.fake.currentTime < next.endsAt) g.step();
    expect(cutOf(next)).toEqual(uncut("jackpot"));
  });
});

describe("the last seconds, the end, and what is silent in First Light (12-10, FINAL-01, 12 D-04, D-13, D-15)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** The steps of `kind` since `from`, as steps after it. */
  const stepsOf = (g: Finale, kind: CueKind, from: number): number[] =>
    g.heard.flatMap(([at, k]) => (k === kind && at > from ? [at - from] : []));

  it("tracer: it ends with one firstLightEnd, on the step of the end", () => {
    const g = finaleGame();
    g.start();
    g.toEnd();
    expect(
      g
        .latest()
        .map(({ kind }) => kind)
        .join(" "),
    ).toBe("firstLightEnd");
    expect(g.latest()[0]).toEqual({ kind: "firstLightEnd", elementId: -1, strength: 1 });
  });

  it("acceptance 27 and 30: from a catch with a running mission to 1,000 steps after the end, every cue on its step and none besides", () => {
    // A mission runs, and a jackpot or a completion elsewhere brings the rank.
    const g = finaleGame((before) => {
      expect(before.catchBall(before.first)).toEqual(["saucerCatch", "missionStart"]);
      before.takeOut(before.first);
    });
    expect(g.missions.getMission()).toBeGreaterThanOrEqual(0);
    g.steps(170);
    const caught = g.stepCount();
    expect(g.catchBall(g.first)).toEqual(["saucerCatch", "ballLocked"]);
    expect([g.missions.getMission(), g.missions.getTimeOutCount()]).toEqual([-1, 0]);
    // The clock stands: a minute without a tick.
    g.steps(7200);
    g.launch();
    const start = g.stepCount();
    g.takeOut(g.first);
    g.toEnd();
    g.steps(1000);
    const cues = g.heard.flatMap(([at, kind]) => (at > caught + 5 ? [[at - start, kind]] : []));
    expect(cues).toEqual([
      [0, "saucerWarn"],
      [0, "firstLight"],
      [60, "saucerEject"],
      // The shown second becomes 5, 4, 3, 2 and 1. Its 0 is step 5,400, and the grace has none.
      [4800, "missionTick"],
      [4920, "missionTick"],
      [5040, "missionTick"],
      [5160, "missionTick"],
      [5280, "missionTick"],
      [5640, "firstLightEnd"],
    ]);
  });

  it("with both balls drained and 3 s left there is no tick until the clock goes on, and each second still has one", () => {
    const g = finaleGame();
    const second = g.start();
    const { firstLight } = g;
    while (firstLight.getStepsLeft() > 245) g.step();
    const from = g.stepCount();
    for (const id of [g.first, second]) g.world.hit("drain", 600, 6, id);
    g.step();
    expect(firstLight.getSecondsLeft()).toBe(3);
    /** Whether the clock ran on each step with a tick, and the second it showed. */
    const ticks: [number, boolean][] = [];
    let stood = 0;
    g.until(
      () => {
        if (g.latest().some(({ kind }) => kind === "missionTick")) {
          ticks.push([firstLight.getSecondsLeft(), firstLight.isClockRunning()]);
        }
        if (firstLight.isRunning() && !firstLight.isClockRunning()) stood++;
        return firstLight.getEndCount() === 1;
      },
      6000,
      "end",
    );
    expect(stood).toBeGreaterThan(20);
    expect(ticks).toEqual([
      [2, true],
      [1, true],
    ]);
    // As they would have come, and as much later as the clock stood.
    expect(stepsOf(g, "missionTick", from)[0]).toBeGreaterThan(5 + 20);
  });

  it.each([
    ["one", 300, 1],
    ["both on one step", 300, 2],
    ["one in the grace", 5500, 1],
  ])(
    "a ball saved in it, %s: one ballSave, the drain line at 0.4, no shake, then one launch at full strength for each",
    (_, age, count) => {
      const g = finaleGame();
      const second = g.start();
      while (g.firstLight.getStartAge() < age) g.step();
      const trauma = vi.spyOn(g.effects.shake, "addTrauma");
      g.flash.records.length = 0;
      const lost = count === 2 ? [g.first, second] : [second];
      for (const id of lost) g.world.hit("drain", 600, 6, id);
      expect(g.step()).toEqual(["ballSave"]);
      expect(g.flash.records).toEqual([{ elementId: 600, strength: 0.4 }]);
      const launches: number[] = [];
      // The balls that come back hang still as soon as they are out of the chute.
      for (let i = 0; i < 130; i++) {
        g.step();
        for (const { kind, strength } of g.latest()) if (kind === "launch") launches.push(strength);
        for (const { id } of g.world.getBalls()) {
          if (g.session.getBallRole(id) === "inPlay") g.park(id, id % 2 === 0 ? OVER_CUP : ASIDE);
        }
      }
      expect(launches).toEqual(lost.map(() => 1));
      expect(trauma).not.toHaveBeenCalled();
      expect(stepsOf(g, "ballSave", 0)).toHaveLength(1);
    },
  );

  it.each<[string, (g: Finale) => void]>([
    ["with a ball held for it", (g) => void g.catchBall(g.first)],
    ["while it runs", (g) => void g.start()],
    [
      "in its last seconds",
      (g) => {
        g.start();
        g.until(() => g.firstLight.getSecondsLeft() === 3, 6000, "3 s left");
      },
    ],
    [
      "in its grace",
      (g) => {
        g.start();
        g.until(() => g.firstLight.isInGrace(), 6000, "grace");
      },
    ],
  ])("a tilt %s has its buzzer, and nothing sounds as an end or a tick after it", (_, play) => {
    const g = finaleGame();
    play(g);
    for (let i = 0; g.session.getState() !== "tilted"; i++) {
      if (i > 4 * NUDGE_COOLDOWN_STEPS) throw new Error("no tilt");
      g.step({ game: { nudgeUp: true } });
    }
    expect(g.latest().map(({ kind }) => kind)).toContain("tilt");
    const from = g.stepCount();
    g.steps(1000);
    const after = g.heard.flatMap(([at, kind]) => (at > from ? [kind] : []));
    for (const kind of ["tilt", "firstLightEnd", "missionTick", "missionFail", "doubleDawn"]) {
      expect(after, kind).not.toContain(kind);
    }
    expect(stepsOf(g, "firstLightEnd", 0)).toEqual([]);
  });
});

/** FNV-1a hash of these lines as one text. */
function hashOf(log: readonly string[]): string {
  let hash = 0x811c9dc5;
  for (const c of `${log.join("\n")}\n`) {
    hash = Math.imul(hash ^ c.charCodeAt(0), 0x01000193) >>> 0;
  }
  return hash.toString(16);
}

describe("a game without First Light sounds as before (11-15, D-33; 12-10, 12 D-31)", () => {
  /**
   * A whole game, by default with the rules of the lock off: every ball is plunged, the bats go up
   * and down at random, and now and then the ball in play hits a target or a bumper that it did not.
   * Every cue, every flash, every shake of a drain and every light of a jackpot, each with its step,
   * as one text.
   */
  function wholeGame(seed: number, rules: ComposeOptions = { lockRules: false }) {
    const g = presentedGame(rules);
    const { session, world, game } = g;
    const log: string[] = [];
    new ContactFlash(game.router, g.flash);
    const shaken = vi.spyOn(g.effects, "onDrain");
    const lit = vi.spyOn(g.effects, "onJackpot");
    const rng = mulberry32(seed);
    let n = 0;
    let held = 0;
    let left = false;
    let right = false;
    const step = (): void => {
      n++;
      let press = false;
      let release = false;
      if (held === 0 && session.isBallOnPlunger()) {
        press = true;
        held = 1;
      } else if (held > 0 && ++held > 100) {
        release = true;
        held = 0;
      }
      const l = rng() < 0.03 ? !left : left;
      const r = rng() < 0.03 ? !right : right;
      const id = session.activeBallId;
      if (n % 97 === 0 && session.isBallInPlay() && session.getState() === "playing") {
        const which = Math.floor(rng() * 5);
        const y = [2.28, 2.51, 2.74][which];
        if (y !== undefined) world.hits.push(madeUpHit("target", 720 + which, { x: 0.07, y }, id));
        else if (which === 3) world.hits.push(madeUpHit("bumper", 200, { x: 1, y: 2 }, id));
      }
      const storm = session.getBall() === 2 && n % 40 === 0 && rng() < 0.12;
      g.flash.records.length = 0;
      g.step({
        flippers: {
          leftPress: l && !left,
          leftRelease: !l && left,
          rightPress: r && !right,
          rightRelease: !r && right,
        },
        plunger: { press, release },
        plungerHeld: held > 0,
        game: { start: n === 1, nudgeUp: storm },
      });
      left = l;
      right = r;
      for (const f of g.flash.records)
        log.push(`${n} flash ${f.elementId} ${f.strength.toFixed(6)}`);
      for (const c of g.latest()) {
        log.push(`${n} ${c.kind} ${c.elementId} ${c.strength.toFixed(6)}`);
      }
      if (shaken.mock.calls.length > 0) log.push(`${n} shake`);
      shaken.mockClear();
      for (const [id] of lit.mock.calls) log.push(`${n} light ${id}`);
      lit.mockClear();
    };
    do step();
    while (session.getState() !== "game-over" && n < 60_000);
    for (let i = 0; i < 10; i++) step();
    return {
      taken: [n, log.length, hashOf(log)],
      kinds: new Set(g.heard.map(([, kind]) => kind)),
      rank: g.missions.getRank(),
    };
  }

  it("three whole games push the same cues on the same steps as on 679a45f, and nothing of Double Dawn", () => {
    // Steps, lines and FNV-1a hash of the text, taken on 679a45f, before the first sound of 11-15.
    const games = [9, 45, 61].map((seed) => wholeGame(seed));
    expect(games.map(({ taken }) => taken)).toEqual([
      [7174, 805, "10f77362"],
      [5974, 736, "1f0911bd"],
      [9655, 1084, "79f6a16f"],
    ]);
    const heard = CUE_KINDS.filter((kind) => games.some(({ kinds }) => kinds.has(kind)));
    expect(heard.length).toBeGreaterThanOrEqual(28);
    expect(heard.filter((kind) => CUE_KINDS.indexOf(kind) >= 33)).toEqual([]);
  });

  /**
   * What the observer tells of a whole game of the aiming player, from its second step on. Here
   * missions run out and are completed. The hits of the feedback are not in it.
   */
  function aimedGame(seed: number, finaleRules: boolean) {
    const cues = new CueQueue();
    const log: string[] = [];
    const kinds = new Set<CueKind>();
    let observer: PresentationObserver | null = null;
    let n = 0;
    const { rank } = playMissionGame("aiming", seed, {
      finaleRules,
      onStep: (game) => {
        n++;
        observer ??= new PresentationObserver(
          cues,
          { record: (id, strength) => log.push(`${n} flash ${id} ${strength.toFixed(6)}`) },
          game.session,
          game.plunger,
          600,
          game.controller,
          [game.leftFlipperId, game.rightFlipperId],
          null,
          game.targets,
          game.missions,
          game.multiball,
        );
        observer.observe();
        for (let i = 0; i < cues.size; i++) {
          const c = cues.at(i) as Cue;
          kinds.add(c.kind);
          log.push(`${n} ${c.kind} ${c.elementId} ${c.strength.toFixed(6)}`);
        }
        cues.clear();
      },
    });
    return { taken: [n, log.length, hashOf(log)], kinds, rank };
  }

  it.each([false, true])(
    "with Double Dawn, below Dawnwarden, finaleRules %s: the same cues on the same steps as on f6b0318",
    (finaleRules) => {
      // Taken on f6b0318, before the first sound of First Light.
      const played = wholeGame(138, { finaleRules });
      expect(played.taken).toEqual([14334, 1785, "845f0196"]);
      const aimed = aimedGame(27, finaleRules);
      expect(aimed.taken).toEqual([19177, 236, "e138cb97"]);
      expect(Math.max(played.rank, aimed.rank)).toBeLessThan(5);
      // Not vacuous: everything that the finale could have changed is in them.
      const heard = new Set([...played.kinds, ...aimed.kinds]);
      for (const kind of [
        "missionTick",
        "missionFail",
        "rankUp",
        "lockLit",
        "ballLocked",
        "doubleDawn",
        "jackpot",
        "jackpotUp",
        "jackpotLit",
        "multiballEnd",
        "ballSave",
        "orbit",
      ] as const) {
        expect(heard, kind).toContain(kind);
      }
      expect([...heard].filter((kind) => CUE_KINDS.indexOf(kind) >= 41)).toEqual([]);
    },
  );
});
