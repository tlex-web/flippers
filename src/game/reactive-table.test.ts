import { describe, it, expect, vi } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import { FlipperController } from "../control/flipper-controller";
import { mulberry32 } from "../harness/prng";
import { BALL_RADIUS_M, FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, CollisionPartnerKind } from "../physics/types";
import { FixedStepLoop } from "../sim/loop";
import { BUMPER_RADIUS_M, OPEN_FIELD_REGION, type Bar } from "../table/spec";
import {
  deriveKickFace,
  ReactiveElements,
  type KickFace,
  type ReactiveConfig,
  type ReactiveWorld,
  type RuleHooks,
  type RulesGate,
} from "./reactive-elements";
import {
  BUMPER_KICK_SPEED,
  BUMPER_POINTS,
  KICKBACK_SPEED,
  KICKER_REARM_STEPS,
  ROLLOVER_POINTS,
  SLING_KICK_SPEED,
  SLING_MIN_IMPULSE,
  SLING_POINTS,
} from "./tuning";

// Heavy simulation suite: the 5 s default timeout is too tight under load, so
// this file alone gets 30 s (05-REVIEW IN-07; the fast suites keep the default).
vi.setConfig({ testTimeout: 30_000 });

/**
 * Phase-4 tracer (plan 04-01 Task 1) on the REAL table: a bumper contact travels
 * solver -> pooled events -> CollisionRouter -> ReactiveElements (record) ->
 * service() -> applyImpulse, and the rules gate scores exactly once per touch.
 * Composition mirrors main.ts: controllers before the first ball, the rules
 * listener before any other, service() right after dispatch() in onPostStep.
 */

/** A copied-out bus record (the pooled one is mutated next step). */
interface Seen {
  readonly step: number;
  readonly elementKind: CollisionPartnerKind;
  readonly elementId: number;
  readonly normalImpulse: number;
}

/** One award, tagged with the index of the bus event being dispatched. */
interface Award {
  readonly eventIndex: number;
  readonly points: number;
}

/**
 * Always-live test gate that sums what it is awarded. The rules listener is
 * registered before the recording listener, so at award time `cursor()` (the
 * recorded-event count) is the index the triggering event is about to take:
 * every award is attributable to the element that caused it.
 */
class SumGate implements RulesGate {
  score = 0;
  readonly awards: Award[] = [];
  constructor(private readonly cursor: () => number) {}
  isLive(): boolean {
    return true;
  }
  award(points: number): void {
    this.score += points;
    this.awards.push({ eventIndex: this.cursor(), points });
  }
}

interface Rig {
  readonly world: PlanckWorld;
  readonly gate: SumGate;
  readonly reactive: ReactiveElements | null;
  readonly seen: Seen[];
  run(n: number): void;
  steps(): number;
}

function makeRig(withRules: boolean): Rig {
  const world = new PlanckWorld();
  // Both bats brake-held at motor 0 before the first ball (main.ts order).
  new FlipperController(world);
  const router = new CollisionRouter(world);
  const seen: Seen[] = [];
  const gate = new SumGate(() => seen.length);
  const reactive = withRules ? new ReactiveElements(world, router, gate) : null;
  let step = 0;
  router.register((e) => {
    seen.push({
      step,
      elementKind: e.elementKind,
      elementId: e.elementId,
      normalImpulse: e.normalImpulse,
    });
  });
  const loop = new FixedStepLoop(world);
  const onPostStep = (): void => {
    router.dispatch();
    if (reactive) reactive.service();
    step++;
  };
  const run = (n: number): void => {
    for (let i = 0; i < n; i++) loop.advance(FIXED_DT * 1000, undefined, onPostStep);
  };
  return { world, gate, reactive, seen, run, steps: () => step };
}

const TWO_SECONDS = Math.round(2 / FIXED_DT);
const FOUR_SECONDS = Math.round(4 / FIXED_DT);

function bumperCenter(world: PlanckWorld, id: number): { x: number; y: number } {
  const c = world.getElements().find((el) => el.id === id)?.circle;
  if (!c) throw new Error(`bumper ${id} missing`);
  return c.center;
}

/** Drop a ball onto bumper 202 from 1 m above, `offset` meters right of center. */
function dropOnLowerBumper(rig: Rig, offset = 0.05): BallId {
  const c = bumperCenter(rig.world, 202);
  return rig.world.addBall({ x: c.x + offset, y: c.y - 1.0 });
}

/** Ball velocity along normalize(ball - bumper center). */
function outwardSpeed(rig: Rig, ballId: BallId, bumperId: number): number {
  const b = rig.world.getBalls().find((x) => x.id === ballId);
  if (!b) throw new Error("ball missing");
  const c = bumperCenter(rig.world, bumperId);
  const dx = b.x - c.x;
  const dy = b.y - c.y;
  const len = Math.hypot(dx, dy);
  return (b.vx * dx + b.vy * dy) / len;
}

const isTouch202 = (e: Seen): boolean =>
  e.elementKind === "bumper" && e.elementId === 202 && e.normalImpulse > 0;

/** Step until the first bumper-202 touch is delivered; returns false on timeout. */
function runToFirstTouch(rig: Rig): boolean {
  for (let i = 0; i < TWO_SECONDS; i++) {
    rig.run(1);
    if (rig.seen.some(isTouch202)) return true;
  }
  return false;
}

describe("bumper rule on the real table (ELEM-01 tracer)", () => {
  // For some hits the solver sends a second event one step later, with zero impulse.
  // Whether it does depends on where exactly the ball lands and on its size, so one
  // drop alone may not show it: 0.05 m off center it comes at 0.2, 0.12 and 0.10 m,
  // but not at 0.09 m (08-10). So this drops at 0.03 to 0.10 m, as far as the ball
  // falls past the upper bumpers without touching one: 0.07 m for the 0.2 m ball.
  it("the first touch on bumper 202 scores BUMPER_POINTS exactly once, despite the duplicate event", () => {
    const withDuplicate: string[] = [];
    let drops = 0;
    for (let cm = 3; cm <= 10; cm++) {
      const offset = cm / 100;
      const rig = makeRig(true);
      const toUpper = bumperCenter(rig.world, 201).x - bumperCenter(rig.world, 202).x;
      if (toUpper - offset < BUMPER_RADIUS_M + BALL_RADIUS_M + 0.005) break;
      drops++;
      dropOnLowerBumper(rig, offset);
      expect(runToFirstTouch(rig), `${offset} m off center`).toBe(true);
      // At the end of the trigger step: exactly one award.
      expect(rig.gate.score, `${offset} m off center`).toBe(BUMPER_POINTS);
      const triggerStep = rig.seen.find(isTouch202)?.step ?? -1;
      rig.run(1);
      expect(rig.gate.score, `${offset} m off center, a step later`).toBe(BUMPER_POINTS);
      const duplicate = rig.seen.some(
        (e) => e.elementId === 202 && e.step === triggerStep + 1 && e.normalImpulse === 0,
      );
      if (duplicate) withDuplicate.push(offset.toFixed(2));
    }
    console.log(
      `[bumper] ball=${BALL_RADIUS_M}: second event at offsets ${withDuplicate.join(", ")}`,
    );
    expect(drops).toBeGreaterThanOrEqual(5);
    // Not vacuous: the event that must score nothing did arrive.
    expect(withDuplicate.length).toBeGreaterThan(0);
  });

  it("one step after the trigger the ball leaves along the outward normal at the kick speed", () => {
    const rig = makeRig(true);
    const ballId = dropOnLowerBumper(rig);
    expect(runToFirstTouch(rig)).toBe(true);
    rig.run(1);
    expect(outwardSpeed(rig, ballId, 202)).toBeGreaterThanOrEqual(BUMPER_KICK_SPEED - 0.25);
  });

  it("control: without the rules, restitution alone is a weak bounce", () => {
    const rig = makeRig(false);
    const ballId = dropOnLowerBumper(rig);
    expect(runToFirstTouch(rig)).toBe(true);
    rig.run(1);
    expect(outwardSpeed(rig, ballId, 202)).toBeLessThan(BUMPER_KICK_SPEED / 2);
    expect(rig.gate.score).toBe(0);
  });

  it("over 4 s the bumper score equals BUMPER_POINTS times the cooldown-predicted trigger count", () => {
    const rig = makeRig(true);
    dropOnLowerBumper(rig);
    rig.run(FOUR_SECONDS);
    expect(rig.steps()).toBe(FOUR_SECONDS);

    // Replay the recorded bumper events through the KICKER_REARM_STEPS rule.
    const armedAt = new Map<number, number>();
    let triggers = 0;
    for (const e of rig.seen) {
      if (e.elementKind !== "bumper" || !(e.normalImpulse > 0)) continue;
      const armed = armedAt.get(e.elementId) ?? 0;
      if (e.step < armed) continue;
      armedAt.set(e.elementId, e.step + KICKER_REARM_STEPS);
      triggers++;
    }
    // The ball also reaches slings and lanes (04-03), so attribute each award
    // to the element whose event triggered it and count the bumper ones.
    let bumperScore = 0;
    for (const a of rig.gate.awards) {
      if (rig.seen[a.eventIndex]?.elementKind === "bumper") bumperScore += a.points;
    }
    expect(triggers).toBeGreaterThan(0);
    expect(bumperScore).toBe(BUMPER_POINTS * triggers);
  });
});

/** A slingshot's kick face, read through the one resolve. */
function slingFace(world: PlanckWorld, id: number): KickFace {
  const el = world.getElements().find((x) => x.id === id);
  const face = el ? deriveKickFace(el) : null;
  if (!face) throw new Error(`slingshot ${id} has no kick face`);
  return face;
}

const ONE_SECOND = Math.round(1 / FIXED_DT);

/** Distance out from the face midpoint the strike starts at (m). */
const SLING_STRIKE_OFFSET = 0.35;
/** Strike speed straight at the face (m/s). */
const SLING_STRIKE_SPEED = 2;

interface SlingStrike {
  readonly rig: Rig;
  readonly ballId: BallId;
  readonly face: KickFace;
}

/**
 * Throw a ball straight at sling `id`'s rubber face from SLING_STRIKE_OFFSET out
 * along its normal, and step until the first qualifying sling event arrives.
 */
function strikeSling(id: number): SlingStrike {
  const rig = makeRig(true);
  const face = slingFace(rig.world, id);
  const mx = (face.ax + face.bx) / 2;
  const my = (face.ay + face.by) / 2;
  const ballId = rig.world.addBall({
    x: mx + SLING_STRIKE_OFFSET * face.nx,
    y: my + SLING_STRIKE_OFFSET * face.ny,
    vx: -SLING_STRIKE_SPEED * face.nx,
    vy: -SLING_STRIKE_SPEED * face.ny,
  });
  const isHit = (e: Seen): boolean =>
    e.elementKind === "slingshot" && e.elementId === id && e.normalImpulse >= SLING_MIN_IMPULSE;
  for (let i = 0; i < ONE_SECOND; i++) {
    rig.run(1);
    if (rig.seen.some(isHit)) return { rig, ballId, face };
  }
  throw new Error(`no qualifying slingshot-${id} event within 1 s`);
}

/** Ball velocity along the face normal, plus its raw components. */
function slingExit(s: SlingStrike): { vn: number; vx: number; vy: number } {
  const b = s.rig.world.getBalls().find((x) => x.id === s.ballId);
  if (!b) throw new Error("ball missing");
  return { vn: b.vx * s.face.nx + b.vy * s.face.ny, vx: b.vx, vy: b.vy };
}

describe("slingshot rule on the real table (ELEM-02 tracer)", () => {
  it("the left sling (300) face normal points out to the field and up-table", () => {
    const rig = makeRig(true);
    const f = slingFace(rig.world, 300);
    expect(f.nx).toBeCloseTo(0.9487, 3);
    expect(f.ny).toBeCloseTo(-0.3162, 3);
  });

  it("a strike on sling 300 scores SLING_POINTS and kicks out along the face normal", () => {
    const s = strikeSling(300);
    expect(s.rig.gate.score).toBe(SLING_POINTS);
    s.rig.run(1);
    const out = slingExit(s);
    expect(out.vn).toBeGreaterThanOrEqual(SLING_KICK_SPEED - 0.25);
    expect(out.vx).toBeGreaterThan(0);
    expect(out.vy).toBeLessThan(0);
  });

  it("a strike on sling 301 (the mirror) scores SLING_POINTS and kicks out to the left", () => {
    const s = strikeSling(301);
    expect(s.rig.gate.score).toBe(SLING_POINTS);
    s.rig.run(1);
    const out = slingExit(s);
    expect(out.vn).toBeGreaterThanOrEqual(SLING_KICK_SPEED - 0.25);
    expect(out.vx).toBeLessThan(0);
    expect(out.vy).toBeLessThan(0);
  });
});

/**
 * Throw a ball level at the vertical inlane face of sling `id`, `below` meters
 * under its top vertex, and play it for a quarter of a second.
 */
function strikeInlaneFace(id: number, below: number): { rig: Rig; hits: number; vx: number } {
  const rig = makeRig(true);
  const el = rig.world.getElements().find((x) => x.id === id);
  if (!el) throw new Error(`no element ${id}`);
  const top = el.vertices.reduce((a, b) => (b.y < a.y ? b : a));
  const inward = Math.sign(slingFace(rig.world, id).nx);
  const ballId = rig.world.addBall({
    x: top.x - inward * (BALL_RADIUS_M + 0.05),
    y: top.y + below,
    vx: inward * SLING_STRIKE_SPEED,
    vy: 0,
  });
  rig.run(Math.round(0.25 / FIXED_DT));
  const hits = rig.seen.filter(
    (e) => e.elementId === id && e.normalImpulse >= SLING_MIN_IMPULSE,
  ).length;
  const ball = rig.world.getBalls().find((x) => x.id === ballId);
  if (!ball) throw new Error("ball missing");
  return { rig, hits, vx: inward * ball.vx };
}

describe("a sling's inlane face on the real table (R1-WR-05, the user's decision of 2026-12-23)", () => {
  it.each([
    [300, 0.03],
    [300, 0.1],
    [301, 0.03],
    [301, 0.1],
  ])("sling %i, %s m below the top: the ball bounces off, with no score and no kick", (id, d) => {
    const { rig, hits, vx } = strikeInlaneFace(id, d);
    expect(hits).toBeGreaterThan(0);
    expect(rig.gate.score).toBe(0);
    // Away from the sling, and no faster than it came.
    expect(vx).toBeLessThan(0);
    expect(vx).toBeGreaterThan(-SLING_STRIKE_SPEED);
  });
});

describe("rollover rule on the real table (ELEM-03)", () => {
  it("a ball falling through rollover 401 scores ROLLOVER_POINTS on the delivering step and lights it", () => {
    const rig = makeRig(true);
    rig.world.addBall({ x: 1.45, y: 0.55 });
    const isPass = (e: Seen): boolean => e.elementKind === "rollover" && e.elementId === 401;
    let before = 0;
    let found = false;
    for (let i = 0; i < TWO_SECONDS && !found; i++) {
      before = rig.gate.score;
      rig.run(1);
      found = rig.seen.some(isPass);
    }
    expect(found).toBe(true);
    expect(rig.gate.score - before).toBe(ROLLOVER_POINTS);
    expect(rig.reactive?.isLit(401)).toBe(true);
  });
});

/** Seed of the energy-bound drop stream (phase 04, plan 03). */
const ENERGY_SEED = 0x0403;
const ENERGY_DROPS = 12;
const ENERGY_MAX_DRAWS = 64;
/** Origin clearance beyond the ball radius (m). */
const ENERGY_CLEARANCE = BALL_RADIUS_M + 0.05;
const SIXTY_SECONDS = Math.round(60 / FIXED_DT);
/** Speed bound (m/s): well above the probed 7.47 m/s peak, far below a runaway. */
const ENERGY_MAX_SPEED = 15;

function pointSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

interface Region {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/**
 * Draw ENERGY_DROPS seeded origins from OPEN_FIELD_REGION, rejecting any within
 * ENERGY_CLEARANCE of a solid segment or a bumper rim (the 03-03 soak idea).
 */
function energyOrigins(): { x: number; y: number }[] {
  return seededOrigins(OPEN_FIELD_REGION);
}

/** The energyOrigins draw over any region (same seed, count and clearance). */
function seededOrigins(r: Region): { x: number; y: number }[] {
  const probe = new PlanckWorld();
  const segments = probe.getBoundarySegments();
  const circles = probe
    .getElements()
    .map((el) => el.circle)
    .filter((c): c is NonNullable<typeof c> => c !== null);
  const rand = mulberry32(ENERGY_SEED);
  const out: { x: number; y: number }[] = [];
  for (let draw = 0; draw < ENERGY_MAX_DRAWS && out.length < ENERGY_DROPS; draw++) {
    const x = r.minX + rand() * (r.maxX - r.minX);
    const y = r.minY + rand() * (r.maxY - r.minY);
    const nearWall = segments.some(
      (sg) => pointSegmentDistance(x, y, sg.a.x, sg.a.y, sg.b.x, sg.b.y) < ENERGY_CLEARANCE,
    );
    const nearBumper = circles.some(
      (c) => Math.hypot(x - c.center.x, y - c.center.y) < c.radius + ENERGY_CLEARANCE,
    );
    if (!nearWall && !nearBumper) out.push({ x, y });
  }
  if (out.length < ENERGY_DROPS) {
    throw new Error(
      `seed 0x${ENERGY_SEED.toString(16)}: only ${out.length} clear origins in ${ENERGY_MAX_DRAWS} draws`,
    );
  }
  return out;
}

interface DropResult {
  readonly drained: boolean;
  readonly maxSpeed: number;
  readonly kicks: number;
}

/** One dead-flipper drop with every kick live: run to the drain or 60 s. */
function dropToDrain(origin: { x: number; y: number }): DropResult {
  const world = new PlanckWorld();
  // Dead, drooped bats: motor 0 from construction, never driven.
  new FlipperController(world);
  const router = new CollisionRouter(world);
  let kicks = 0;
  const counted: ReactiveWorld = {
    getElements: () => world.getElements(),
    getBalls: () => world.getBalls(),
    applyImpulse: (ballId, ix, iy) => {
      kicks++;
      world.applyImpulse(ballId, ix, iy);
    },
  };
  const reactive = new ReactiveElements(counted, router, new SumGate(() => 0));
  let drained = false;
  router.register((e) => {
    if (e.elementKind === "drain" && e.elementId === 600) drained = true;
  });
  const loop = new FixedStepLoop(world);
  const onPostStep = (): void => {
    router.dispatch();
    reactive.service();
  };
  world.addBall(origin);
  let maxSpeed = 0;
  for (let i = 0; i < SIXTY_SECONDS && !drained; i++) {
    loop.advance(FIXED_DT * 1000, undefined, onPostStep);
    for (const b of world.getBalls()) maxSpeed = Math.max(maxSpeed, Math.hypot(b.vx, b.vy));
  }
  return { drained, maxSpeed, kicks };
}

describe("energy bound with every kick live (ELEM-01/02)", () => {
  it("12 seeded dead-flipper drops all drain within 60 s, never exceed 15 m/s, and kicks fire", () => {
    const results = energyOrigins().map(dropToDrain);
    const drained = results.filter((r) => r.drained).length;
    const maxSpeed = Math.max(...results.map((r) => r.maxSpeed));
    const kicks = results.reduce((sum, r) => sum + r.kicks, 0);
    expect(drained).toBe(ENERGY_DROPS);
    expect(maxSpeed).toBeLessThanOrEqual(ENERGY_MAX_SPEED);
    expect(kicks).toBeGreaterThan(0);
  });
});

/* ------------------------------------------------------------------------- *
 * Center-post kickback (PLSH-07, plan 06-08): the virtual post (element 610)
 * kicks an armed center drain back up the table, toward the middle between the hinges.
 * ------------------------------------------------------------------------- */

/** The virtual center post's id and bar, read through the one resolve. */
const POST_ID = 610;

function postBar(world: PlanckWorld): Bar {
  const bar = world.getElements().find((el) => el.id === POST_ID)?.bar;
  if (!bar) throw new Error("post 610 missing");
  return bar;
}

/**
 * Center drop region (research Pattern 4): the open field's x span, low in it
 * (y 3.6 to 4.0), so a dead-flipper ball rolls off a drooped tip into the
 * center drain and over the post.
 */
const CENTER_DROP_REGION: Region = { ...OPEN_FIELD_REGION, minY: 3.6, maxY: 4.0 };

/** A post overlap delivered by the bus, copied out. */
interface PostSeen {
  readonly step: number;
  readonly ballId: BallId;
  readonly y: number;
}

/** One applied impulse, tagged with the step whose service() applied it. */
interface KickSeen {
  readonly step: number;
  readonly ballId: BallId;
  readonly ix: number;
  readonly iy: number;
}

interface ArmedRig {
  readonly world: PlanckWorld;
  readonly posts: PostSeen[];
  readonly kicks: KickSeen[];
  /** Steps on which trySave granted a save (the post kick is applied that step). */
  readonly grants: number[];
  /** Kicks applied on a granted step: the post kicks. */
  postKicks(): KickSeen[];
  drained(): boolean;
  run(n: number): void;
  steps(): number;
}

/**
 * A real-table rig with dead, drooped bats whose rule hooks grant up to
 * `saves` kickbacks (main.ts order: rules first, service() after dispatch()).
 */
function makeArmedRig(saves: number, config: ReactiveConfig = {}): ArmedRig {
  const world = new PlanckWorld();
  new FlipperController(world);
  const router = new CollisionRouter(world);
  let step = 0;
  let left = saves;
  const grants: number[] = [];
  const kicks: KickSeen[] = [];
  const posts: PostSeen[] = [];
  const hooks: RuleHooks = {
    onSwitch(): void {},
    trySave(): boolean {
      if (left <= 0) return false;
      left--;
      grants.push(step);
      return true;
    },
    onHold(): void {},
    onRelease(): void {},
  };
  const counted: ReactiveWorld = {
    getElements: () => world.getElements(),
    getBalls: () => world.getBalls(),
    applyImpulse: (ballId, ix, iy) => {
      kicks.push({ step, ballId, ix, iy });
      world.applyImpulse(ballId, ix, iy);
    },
  };
  const reactive = new ReactiveElements(
    counted,
    router,
    new SumGate(() => 0),
    undefined,
    hooks,
    config,
  );
  let drained = false;
  router.register((e) => {
    if (e.elementKind === "post") posts.push({ step, ballId: e.ballId, y: e.point.y });
    if (e.elementKind === "drain" && e.elementId === 600) drained = true;
  });
  const loop = new FixedStepLoop(world);
  const onPostStep = (): void => {
    router.dispatch();
    reactive.service();
    step++;
  };
  const run = (n: number): void => {
    for (let i = 0; i < n; i++) loop.advance(FIXED_DT * 1000, undefined, onPostStep);
  };
  return {
    world,
    posts,
    kicks,
    grants,
    postKicks: () => kicks.filter((k) => grants.includes(k.step)),
    drained: () => drained,
    run,
    steps: () => step,
  };
}

/** Ball velocity toward the point the post kicks to, plus vy. */
function postExit(rig: ArmedRig, ballId: BallId): { vn: number; vy: number } {
  const b = rig.world.getBalls().find((x) => x.id === ballId);
  if (!b) throw new Error("ball missing");
  const { aim } = postBar(rig.world);
  const dx = aim.x - b.x;
  const dy = aim.y - b.y;
  const len = Math.hypot(dx, dy);
  return { vn: (b.vx * dx + b.vy * dy) / len, vy: b.vy };
}

describe("center-post kickback (PLSH-07)", () => {
  it("tracer: an armed center drain on the real table is kicked back up off the virtual post", () => {
    const origin = seededOrigins(CENTER_DROP_REGION)[0];
    if (!origin) throw new Error("no center origin");
    const rig = makeArmedRig(1);
    const ballId = rig.world.addBall(origin);
    for (let i = 0; i < SIXTY_SECONDS && rig.postKicks().length === 0 && !rig.drained(); i++) {
      rig.run(1);
    }
    // The bus delivered a post overlap for this ball, above the post center.
    expect(rig.posts.some((p) => p.ballId === ballId)).toBe(true);
    // Exactly one post kick, through the counted world slice.
    expect(rig.postKicks()).toHaveLength(1);
    expect(rig.postKicks()[0]?.ballId).toBe(ballId);
    // One step after it the ball heads up-table at the kickback speed.
    rig.run(1);
    const out = postExit(rig, ballId);
    expect(out.vy).toBeLessThan(0);
    expect(out.vn).toBeGreaterThanOrEqual(KICKBACK_SPEED - 0.25);
  });

  it("aims at the middle between the hinges", () => {
    const world = new PlanckWorld();
    const [left, right] = world.getFlippers();
    if (!left || !right) throw new Error("missing bats");
    const { aim } = postBar(world);
    expect(aim.x).toBeCloseTo((left.pivotX + right.pivotX) / 2, 12);
    expect(aim.y).toBeCloseTo((left.pivotY + right.pivotY) / 2, 12);
  });

  // From the left end over the middle to the right end. A kick away from the bar would
  // send the outer balls outward, up against the underside of a bat.
  it.each([-1, -0.5, 0, 0.5, 1])(
    "at %f of its half length the kick points up and at the gap between the bats",
    (along) => {
      const rig = makeArmedRig(1);
      const { center, halfSpan, aim } = postBar(rig.world);
      const bat = rig.world.getFlippers()[0];
      if (!bat) throw new Error("no bat");
      // Just below the resting bat tips, and in the bar's upper half.
      const tip = bat.length - bat.tipRadius;
      const tipX = bat.pivotX + tip * Math.cos(bat.restLimitAngle);
      const tipY = bat.pivotY + tip * Math.sin(bat.restLimitAngle);
      const x = center.x + along * halfSpan;
      const dx = Math.min(Math.abs(x - tipX), Math.abs(2 * center.x - x - tipX));
      const clear = bat.tipRadius + BALL_RADIUS_M + 0.003;
      const y = Math.max(
        center.y - BALL_RADIUS_M,
        tipY + Math.sqrt(Math.max(0, clear ** 2 - dx ** 2)),
      );
      expect(y).toBeLessThan(center.y);

      rig.world.addBall({ x, y, vx: 0, vy: 1 });
      rig.run(1);
      expect(rig.postKicks()).toHaveLength(1);
      expect(rig.kicks).toHaveLength(1);
      const kick = rig.kicks[0];
      const ball = rig.world.getBalls()[0];
      if (!kick || !ball) throw new Error("no kick");
      const j = Math.hypot(kick.ix, kick.iy);
      const toAim = Math.hypot(aim.x - ball.x, aim.y - ball.y);
      expect(kick.ix / j).toBeCloseTo((aim.x - ball.x) / toAim, 6);
      expect(kick.iy / j).toBeCloseTo((aim.y - ball.y) / toAim, 6);
      expect(kick.iy).toBeLessThan(0);
      if (along === 0) expect(Math.abs(kick.ix / j)).toBeLessThan(1e-6);
      else expect(kick.ix * Math.sign(along)).toBeLessThan(0);
    },
  );
});

interface ArmedDropResult {
  readonly drained: boolean;
  readonly maxSpeed: number;
  readonly postKicks: number;
}

/**
 * The armed variant of dropToDrain (D-10): one dead-flipper drop whose rule
 * hooks grant one save, run to the drain or 60 s, tracking the peak speed.
 */
function armedDropToDrain(
  origin: { x: number; y: number },
  config: ReactiveConfig = {},
): ArmedDropResult {
  const rig = makeArmedRig(1, config);
  rig.world.addBall(origin);
  let maxSpeed = 0;
  for (let i = 0; i < SIXTY_SECONDS && !rig.drained(); i++) {
    rig.run(1);
    for (const b of rig.world.getBalls()) maxSpeed = Math.max(maxSpeed, Math.hypot(b.vx, b.vy));
  }
  return { drained: rig.drained(), maxSpeed, postKicks: rig.postKicks().length };
}

describe("energy bound with the save armed (PLSH-07, D-10)", () => {
  it("12 seeded dead-flipper drops with one save each all drain within 60 s, never exceed 15 m/s, and post kicks fire", () => {
    const results = energyOrigins().map((o) => armedDropToDrain(o));
    const drained = results.filter((r) => r.drained).length;
    const maxSpeed = Math.max(...results.map((r) => r.maxSpeed));
    const postKicks = results.reduce((sum, r) => sum + r.postKicks, 0);
    expect(results).toHaveLength(ENERGY_DROPS);
    expect(drained).toBe(ENERGY_DROPS);
    expect(maxSpeed).toBeLessThanOrEqual(ENERGY_MAX_SPEED);
    expect(postKicks).toBeGreaterThan(0);
  });

  it("RED control: the same drops with { kickbackSpeed: 20 } break the 15 m/s bound", () => {
    const results = energyOrigins().map((o) => armedDropToDrain(o, { kickbackSpeed: 20 }));
    const maxSpeed = Math.max(...results.map((r) => r.maxSpeed));
    expect(results.reduce((sum, r) => sum + r.postKicks, 0)).toBeGreaterThan(0);
    expect(maxSpeed).toBeGreaterThan(ENERGY_MAX_SPEED);
  });
});

/** Seed of the trough-release stream (phase 06, plan 08). */
const TROUGH_SEED = 0x0608;
/** Releases per trough wall (each side). */
const TROUGH_RELEASES = 6;
/**
 * Release window along the long trough segment, in metres from its top end: the
 * drooped bat covers the wall above about 0.47 m, so a ball released higher
 * would start inside the bat (measured, 06-08 Task 2). The segment has the same
 * length, slope and place below the hinge at every ball size (08-09).
 */
const TROUGH_T_MIN = 0.47;
const TROUGH_T_MAX = 0.62;
/** Release depth inside the wall line, ball center to wall (m): just off the wall. */
const TROUGH_OFFSET_MIN = BALL_RADIUS_M + 0.02;
const TROUGH_OFFSET_MAX = BALL_RADIUS_M + 0.08;
/** Push down the wall at release (m/s). */
const TROUGH_PUSH_MAX = 1.0;

/**
 * Seeded releases just inside trough wall `wallId` (130 left, 131 right): a
 * point TROUGH_T along the wall from its top, pushed TROUGH_OFFSET toward the
 * playfield center, moving down the wall. Geometry is read from the resolve; the
 * last segment is the long one down to the floor. On a refitted table shorter ones
 * behind the hinge come before it.
 */
function troughReleases(
  wallId: number,
  rand: () => number,
): { x: number; y: number; vx: number; vy: number }[] {
  const probe = new PlanckWorld();
  const seg = probe
    .getElements()
    .find((el) => el.id === wallId)
    ?.segments.at(-1);
  if (!seg) throw new Error(`trough wall ${wallId} missing`);
  // Top end first (smaller y).
  const top = seg.a.y < seg.b.y ? seg.a : seg.b;
  const bottom = seg.a.y < seg.b.y ? seg.b : seg.a;
  const len = Math.hypot(bottom.x - top.x, bottom.y - top.y);
  const dx = (bottom.x - top.x) / len;
  const dy = (bottom.y - top.y) / len;
  // Wall normal toward the post side of the wall.
  const post = postBar(probe).center;
  let nx = -dy;
  let ny = dx;
  if (nx * (post.x - top.x) + ny * (post.y - top.y) < 0) {
    nx = -nx;
    ny = -ny;
  }
  const out: { x: number; y: number; vx: number; vy: number }[] = [];
  for (let i = 0; i < TROUGH_RELEASES; i++) {
    const t = TROUGH_T_MIN + rand() * (TROUGH_T_MAX - TROUGH_T_MIN);
    const off = TROUGH_OFFSET_MIN + rand() * (TROUGH_OFFSET_MAX - TROUGH_OFFSET_MIN);
    const push = rand() * TROUGH_PUSH_MAX;
    out.push({
      x: top.x + t * dx + off * nx,
      y: top.y + t * dy + off * ny,
      vx: push * dx,
      vy: push * dy,
    });
  }
  return out;
}

describe("trough exclusion: the post never kicks the outlane trough runners (PLSH-07, research A1)", () => {
  // With a 0.12 m ball some releases start against the lower half of the bar's round end,
  // which is wider than the old post. The rules ignore a ball below the bar's center line.
  it("seeded balls released inside either trough wall roll to the drain, never meet the post from above and spend no save", () => {
    const rand = mulberry32(TROUGH_SEED);
    const releases = [...troughReleases(130, rand), ...troughReleases(131, rand)];
    expect(releases).toHaveLength(2 * TROUGH_RELEASES);
    for (const r of releases) {
      const rig = makeArmedRig(1);
      rig.world.addBall(r);
      // A fixed 2 s, past the drain event, so a late roll toward the post counts.
      rig.run(TWO_SECONDS);
      expect(rig.drained()).toBe(true);
      const { center } = postBar(rig.world);
      expect(rig.posts.filter((p) => p.y < center.y)).toEqual([]);
      expect(rig.grants).toEqual([]);
      expect(rig.kicks).toEqual([]);
    }
  });

  it("control: a ball dropped on the mirror axis above the post does produce a post event", () => {
    const rig = makeArmedRig(0);
    const c = postBar(rig.world).center;
    rig.world.addBall({ x: c.x, y: c.y - 0.45 });
    rig.run(TWO_SECONDS);
    expect(rig.posts.length).toBeGreaterThan(0);
  });
});
