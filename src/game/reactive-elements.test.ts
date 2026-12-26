import { describe, it, expect, vi } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import { BALL_RADIUS_M, V1_BALL_RADIUS_M, ballMass } from "../physics/constants";
import type {
  BallId,
  BallState,
  CollisionEvent,
  CollisionPartnerKind,
  Vec2,
} from "../physics/types";
import { resolve, type ResolvedElement } from "../table/resolve";
import { mirrorPath, mirrorX, TABLE_SPEC, type TableSpec } from "../table/spec";
import {
  deriveKickFace,
  ReactiveElements,
  type KickFace,
  type ReactiveConfig,
  type ReactiveFeedback,
  type ReactiveWorld,
  type RuleHooks,
  type RulesGate,
  type SwitchKind,
} from "./reactive-elements";
import {
  BUMPER_KICK_SPEED,
  BUMPER_POINTS,
  INLANE_POINTS,
  KICKBACK_SPEED,
  KICKER_REARM_STEPS,
  ROLLOVER_BANK_BONUS,
  ROLLOVER_POINTS,
  SENSOR_REARM_STEPS,
  SLING_FACE_TOL,
  SLING_KICK_SPEED,
  SLING_MIN_IMPULSE,
  SLING_POINTS,
} from "./tuning";

/**
 * Contract proof for the bumper rule (plan 04-01 Task 2) against a spy world:
 * scripted CollisionEvent batches go through a REAL CollisionRouter, and each
 * simulated step is router.dispatch() then reactive.service(), as in main.ts.
 */

const BALL_R = BALL_RADIUS_M;
const BUMPER_R = 0.22;

/** Tiny inline table: three bumpers and one wall. */
const SPEC: TableSpec = [
  { id: 200, kind: "bumper", center: { x: 1, y: 1 }, radius: BUMPER_R },
  { id: 201, kind: "bumper", center: { x: 3, y: 1 }, radius: BUMPER_R },
  { id: 202, kind: "bumper", center: { x: 1, y: 3 }, radius: BUMPER_R },
  {
    id: 100,
    kind: "wall",
    path: [
      { x: 0, y: 5 },
      { x: 4, y: 5 },
    ],
  },
];

interface Ball {
  id: BallId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
}

interface ImpulseCall {
  readonly ballId: BallId;
  readonly ix: number;
  readonly iy: number;
}

/** Spy world: scripted balls, recorded impulses, and a dispatching flag. */
class SpyWorld implements ReactiveWorld {
  readonly elements: readonly ResolvedElement[];
  readonly balls: Ball[] = [];
  readonly impulses: ImpulseCall[] = [];
  /** Set by the test around router.dispatch(). */
  dispatching = false;
  /** Any world call made while the router was dispatching. */
  readonly callsWhileDispatching: string[] = [];

  constructor(spec: TableSpec = SPEC) {
    this.elements = resolve(spec);
  }

  addBall(id: BallId, x: number, y: number, vx = 0, vy = 0): void {
    this.balls.push({ id, x, y, vx, vy, radius: BALL_R, angle: 0 });
  }

  getElements(): readonly ResolvedElement[] {
    if (this.dispatching) this.callsWhileDispatching.push("getElements");
    return this.elements;
  }
  getBalls(): readonly BallState[] {
    if (this.dispatching) this.callsWhileDispatching.push("getBalls");
    return this.balls;
  }
  applyImpulse(ballId: BallId, ix: number, iy: number): void {
    if (this.dispatching) this.callsWhileDispatching.push("applyImpulse");
    this.impulses.push({ ballId, ix, iy });
  }
}

/** One entry in the shared gate + feedback log. */
type LogEntry = readonly unknown[];

/** Test gate: switchable liveness, records every award (and logs it when given a log). */
class SpyGate implements RulesGate {
  live = true;
  readonly awards: number[] = [];
  constructor(private readonly log: LogEntry[] | null = null) {}
  isLive(): boolean {
    return this.live;
  }
  award(points: number): void {
    this.awards.push(points);
    this.log?.push(["award", points]);
  }
}

function ev(
  elementKind: CollisionPartnerKind,
  elementId: number,
  normalImpulse: number,
  ballId: BallId = 0,
  x = 0,
  y = 0,
  center: Vec2 = { x, y },
): CollisionEvent {
  return {
    type: elementKind === "ball" ? "ball-ball" : "ball-wall",
    ballId,
    elementKind,
    elementId,
    point: { x, y },
    center,
    normalImpulse,
  };
}

interface Rig {
  readonly world: SpyWorld;
  readonly gate: SpyGate;
  readonly reactive: ReactiveElements;
  /** One simulated step: dispatch this batch, then service(). */
  step(batch: CollisionEvent[]): void;
  /** Half a step: dispatch this batch only (no service()). */
  dispatch(batch: CollisionEvent[]): void;
}

function makeRig(
  spec: TableSpec = SPEC,
  feedback?: ReactiveFeedback,
  log: LogEntry[] | null = null,
  ruleHooks?: RuleHooks,
  config?: ReactiveConfig,
): Rig {
  const world = new SpyWorld(spec);
  const gate = new SpyGate(log);
  let pending: CollisionEvent[] = [];
  const router = new CollisionRouter({
    drainEvents(): CollisionEvent[] {
      const out = pending;
      pending = [];
      return out;
    },
  });
  // Without a feedback the THREE-argument constructor is used, so every
  // Phase-4 case exercises the default (no-op) feedback path.
  // With rule hooks the FIVE-argument constructor is used (06-01), with a
  // config the SIX-argument one (06-08).
  const reactive = config
    ? new ReactiveElements(world, router, gate, feedback, ruleHooks, config)
    : ruleHooks
      ? new ReactiveElements(world, router, gate, feedback, ruleHooks)
      : feedback
        ? new ReactiveElements(world, router, gate, feedback)
        : new ReactiveElements(world, router, gate);
  const dispatch = (batch: CollisionEvent[]): void => {
    pending = batch;
    world.dispatching = true;
    router.dispatch();
    world.dispatching = false;
  };
  const step = (batch: CollisionEvent[]): void => {
    dispatch(batch);
    reactive.service();
  };
  return { world, gate, reactive, step, dispatch };
}

describe("ReactiveElements bumper rule (ELEM-01)", () => {
  it("a positive event plus its zero-impulse duplicate in one batch triggers once", () => {
    const rig = makeRig();
    rig.world.addBall(0, 1, 0.5);
    rig.step([ev("bumper", 200, 0.0048), ev("bumper", 200, 0)]);
    expect(rig.gate.awards).toEqual([BUMPER_POINTS]);
    expect(rig.world.impulses).toHaveLength(1);
  });

  it("a lone zero-impulse bumper event awards nothing and kicks nothing", () => {
    const rig = makeRig();
    rig.world.addBall(0, 1, 0.5);
    rig.step([ev("bumper", 200, 0)]);
    expect(rig.gate.awards).toHaveLength(0);
    expect(rig.world.impulses).toHaveLength(0);
  });

  it("30 consecutive touching steps trigger ceil(30 / KICKER_REARM_STEPS) times", () => {
    const rig = makeRig();
    rig.world.addBall(0, 1, 0.5);
    for (let i = 0; i < 30; i++) rig.step([ev("bumper", 200, 0.0048)]);
    const expected = Math.ceil(30 / KICKER_REARM_STEPS);
    expect(rig.gate.awards).toHaveLength(expected);
    expect(rig.world.impulses).toHaveLength(expected);
  });

  it("kick law: raises the outward speed to BUMPER_KICK_SPEED and keeps the tangential velocity", () => {
    const rig = makeRig();
    // Bumper 200 at (1, 1); ball straight above it: outward normal (0, -1).
    rig.world.addBall(0, 1, 0.5, 0.3, 1.0);
    rig.step([ev("bumper", 200, 0.0048)]);
    expect(rig.world.impulses).toHaveLength(1);
    const call = rig.world.impulses[0];
    if (!call) throw new Error("no impulse");
    expect(call.ballId).toBe(0);
    // vn = v . n = -1.0, so the impulse is m * (target - vn) along n.
    expect(call.ix).toBeCloseTo(0, 12);
    expect(call.iy).toBeCloseTo(-ballMass(BALL_R) * (BUMPER_KICK_SPEED + 1.0), 12);
  });

  it("a ball already leaving faster than the target scores but is not slowed", () => {
    const rig = makeRig();
    rig.world.addBall(0, 1, 0.5, 0, -7);
    rig.step([ev("bumper", 200, 0.0048)]);
    expect(rig.gate.awards).toEqual([BUMPER_POINTS]);
    expect(rig.world.impulses).toHaveLength(0);
  });

  it("while not live: no award, no kick, and no cooldown armed", () => {
    const rig = makeRig();
    rig.world.addBall(0, 1, 0.5);
    rig.gate.live = false;
    rig.step([ev("bumper", 200, 0.0048)]);
    expect(rig.gate.awards).toHaveLength(0);
    expect(rig.world.impulses).toHaveLength(0);
    // Turned live: a contact on the very next step triggers.
    rig.gate.live = true;
    rig.step([ev("bumper", 200, 0.0048)]);
    expect(rig.gate.awards).toEqual([BUMPER_POINTS]);
    expect(rig.world.impulses).toHaveLength(1);
  });

  it("never touches the world while the router is dispatching; kicks land in service()", () => {
    const rig = makeRig();
    rig.world.addBall(0, 1, 0.5);
    rig.world.addBall(1, 1, 3.5);
    for (let i = 0; i < 20; i++) {
      rig.step([ev("bumper", 200, 0.0048, 0), ev("bumper", 202, 0.0048, 1)]);
    }
    expect(rig.world.impulses.length).toBeGreaterThan(0);
    expect(rig.world.callsWhileDispatching).toEqual([]);
  });

  it("a pending kick whose ball is gone applies nothing and does not throw", () => {
    const rig = makeRig();
    rig.world.addBall(0, 1, 0.5);
    expect(() => rig.step([ev("bumper", 200, 0.0048, 99)])).not.toThrow();
    expect(rig.world.impulses).toHaveLength(0);
  });

  it("wall, drain, flipper and ball events never award", () => {
    const rig = makeRig();
    rig.world.addBall(0, 1, 0.5);
    rig.step([
      ev("wall", 100, 0.5),
      ev("wall", 200, 0.5),
      ev("drain", 600, 0),
      ev("flipper", 0, 0.5),
      ev("ball", 1, 0.5),
    ]);
    expect(rig.gate.awards).toHaveLength(0);
    expect(rig.world.impulses).toHaveLength(0);
  });

  it("bumpers 200 and 202 hit in the same step both trigger (a cooldown per element)", () => {
    const rig = makeRig();
    rig.world.addBall(0, 1, 0.5);
    rig.world.addBall(1, 1, 3.5);
    rig.step([ev("bumper", 200, 0.0048, 0), ev("bumper", 202, 0.0048, 1)]);
    expect(rig.gate.awards).toEqual([BUMPER_POINTS, BUMPER_POINTS]);
    expect(rig.world.impulses.map((c) => c.ballId).sort()).toEqual([0, 1]);
  });
});

/** The real table's resolved elements, for the geometry-derived rules. */
const TABLE = resolve(TABLE_SPEC);

function tableElement(id: number): ResolvedElement {
  const el = TABLE.find((x) => x.id === id);
  if (!el) throw new Error(`element ${id} missing`);
  return el;
}

/** The kick face of a table slingshot. */
function kickFaceOf(id: number): KickFace {
  const f = deriveKickFace(tableElement(id));
  if (!f) throw new Error(`slingshot ${id} has no kick face`);
  return f;
}

/*
 * The left sling (300) as the table has it: everything below follows from its
 * three corners, so the slings can move without touching these tests.
 */
const FACE = kickFaceOf(300);
const SLING_CORNERS = tableElement(300).vertices;
const TOP = SLING_CORNERS.reduce((a, b) => (b.y < a.y ? b : a));
const RIGHT_CORNER = SLING_CORNERS.reduce((a, b) => (b.x > a.x ? b : a));
const LOWER_LEFT = SLING_CORNERS.reduce((a, b) => (b.y > a.y ? b : a));

/** Unit normal of the side a-b, pointing away from the sling's third corner. */
function outwardNormal(a: Vec2, b: Vec2, third: Vec2): Vec2 {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const nx = (b.y - a.y) / len;
  const ny = -(b.x - a.x) / len;
  const sign = (a.x - third.x) * nx + (a.y - third.y) * ny > 0 ? 1 : -1;
  return { x: sign * nx, y: sign * ny };
}

/** Planck reports a contact this far outside the side the ball touches (m, 06.3 D-14). */
const CONTACT_OFFSET = 0.0095;

/** Where a contact is reported, and the center of the ball that makes it. */
interface Contact {
  readonly x: number;
  readonly y: number;
  readonly ball: Vec2;
}

/** The contact of a ball lying on a side of the sling at `p`; `n` is the side's outward normal. */
function contactAt(p: Vec2, n: Vec2): Contact {
  return {
    x: p.x + CONTACT_OFFSET * n.x,
    y: p.y + CONTACT_OFFSET * n.y,
    ball: { x: p.x + BALL_R * n.x, y: p.y + BALL_R * n.y },
  };
}

/** A strike on the middle of the kick face; the impulse is one real hit's (06.3 D-14). */
const FACE_STRIKE = {
  impulse: 0.0393,
  ...contactAt(
    { x: (FACE.ax + FACE.bx) / 2, y: (FACE.ay + FACE.by) / 2 },
    { x: FACE.nx, y: FACE.ny },
  ),
};

/** A contact on the side a-b of the sling, `d` meters from `a`. */
function sideContact(a: Vec2, b: Vec2, third: Vec2, d: number): Contact {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const p = { x: a.x + (d * (b.x - a.x)) / len, y: a.y + (d * (b.y - a.y)) / len };
  return contactAt(p, outwardNormal(a, b, third));
}

/** A contact on the inner face, the side facing the bat, `d` meters below the right corner. */
function innerFaceContact(d: number): Contact {
  return sideContact(RIGHT_CORNER, LOWER_LEFT, TOP, d);
}

/** A contact on the vertical inlane face, `d` meters below the top vertex. */
function inlaneFaceContact(d: number): Contact {
  return sideContact(TOP, LOWER_LEFT, RIGHT_CORNER, d);
}

/**
 * Sling 300 as 06.3 trimmed it (commit e2dbf10), kept as a fixed shape: its
 * 0.266 m kick face is shorter than the 0.75 m inlane edge and the 0.505 m
 * inner face, so it shows that the face is the named side, not the longest one.
 */
const TRIMMED_LEFT_SLING: readonly Vec2[] = [
  { x: 0.86, y: 3.85 },
  { x: 0.86, y: 4.6 },
  { x: 0.944, y: 4.102 },
];

/** Resolve a TABLE_SPEC slingshot with its path swapped for `path`. */
function slingWithPath(id: number, path: readonly Vec2[]): ResolvedElement {
  const el = TABLE_SPEC.find((x) => x.id === id);
  if (el?.kind !== "slingshot") throw new Error(`slingshot ${id} missing`);
  const resolved = resolve([{ ...el, path }])[0];
  if (!resolved) throw new Error(`element ${id} did not resolve`);
  return resolved;
}

describe("slingshot kick face (ELEM-02 geometry)", () => {
  /** A face's two ends in a fixed order: the loop may close it either way round. */
  function endsOf(f: KickFace): Vec2[] {
    return [
      { x: f.ax, y: f.ay },
      { x: f.bx, y: f.by },
    ].sort((a, b) => a.y - b.y);
  }

  it("the face of sling 300 joins its top vertex and its right corner, normal out to the field and up-table", () => {
    expect(new Set([TOP, RIGHT_CORNER, LOWER_LEFT]).size).toBe(3);
    expect(endsOf(FACE)).toEqual([TOP, RIGHT_CORNER]);
    const n = outwardNormal(TOP, RIGHT_CORNER, LOWER_LEFT);
    expect(FACE.nx).toBeCloseTo(n.x, 12);
    expect(FACE.ny).toBeCloseTo(n.y, 12);
    expect(FACE.nx).toBeGreaterThan(0);
    expect(FACE.ny).toBeLessThan(0);
  });

  it("the face of sling 301 is the mirror image of sling 300's", () => {
    const f = kickFaceOf(301);
    expect(endsOf(f)).toEqual([mirrorX(TOP), mirrorX(RIGHT_CORNER)]);
    expect(f.nx).toBeCloseTo(-FACE.nx, 12);
    expect(f.ny).toBeCloseTo(FACE.ny, 12);
  });

  it("the kick face is the named hypotenuse even where it is not the longest segment: sling 300 nx > 0, ny < 0, never the inlane edge; sling 301 mirrors it (06.3 D-09)", () => {
    expect(tableElement(300).kickFace).toBe(2);
    expect(tableElement(301).kickFace).toBe(2);

    const left = deriveKickFace(slingWithPath(300, TRIMMED_LEFT_SLING));
    if (!left) throw new Error("no face on trimmed sling 300");
    const ends = [`${left.ax},${left.ay}`, `${left.bx},${left.by}`].sort();
    expect(ends).toEqual(["0.86,3.85", "0.944,4.102"]);
    expect(left.nx).toBeGreaterThan(0);
    expect(left.ny).toBeLessThan(0);

    const right = deriveKickFace(slingWithPath(301, mirrorPath(TRIMMED_LEFT_SLING)));
    if (!right) throw new Error("no face on trimmed sling 301");
    expect(right.nx).toBeLessThan(0);
    expect(right.ny).toBeLessThan(0);
    expect(Math.hypot(right.ax - right.bx, right.ay - right.by)).toBeCloseTo(
      0.28 * Math.hypot(0.3, 0.9),
      9,
    );
  });

  it("an element with no segment has no face", () => {
    expect(deriveKickFace(tableElement(200))).toBeNull();
  });

  it("a slingshot without a kick face stops at construction, naming its id (06.3-REVIEW IN-07)", () => {
    const world: ReactiveWorld = {
      getElements: () => TABLE.map((el) => (el.id === 300 ? { ...el, kickFace: null } : el)),
      getBalls: () => [],
      applyImpulse: () => {},
    };
    const router = new CollisionRouter({ drainEvents: () => [] });
    expect(() => new ReactiveElements(world, router, new SpyGate())).toThrow(
      "slingshot 300 has no kick face",
    );
  });
});

describe("ReactiveElements slingshot filter (ELEM-02)", () => {
  /** One contact with sling 300, made by a ball at rest. */
  function slingContact(c: Contact, impulse: number): Rig {
    const rig = makeRig(TABLE_SPEC);
    rig.world.addBall(0, c.ball.x, c.ball.y);
    rig.step([ev("slingshot", 300, impulse, 0, c.x, c.y, c.ball)]);
    return rig;
  }

  function expectNothing(rig: Rig): void {
    expect(rig.gate.awards).toHaveLength(0);
    expect(rig.world.impulses).toHaveLength(0);
  }

  function expectKickAlongFaceNormal(rig: Rig): void {
    expect(rig.gate.awards).toEqual([SLING_POINTS]);
    expect(rig.world.impulses).toHaveLength(1);
    const call = rig.world.impulses[0];
    if (!call) throw new Error("no impulse");
    // Ball at rest: vn = 0, so the impulse is m * SLING_KICK_SPEED along n.
    const j = ballMass(BALL_R) * SLING_KICK_SPEED;
    expect(call.ix).toBeCloseTo(j * FACE.nx, 12);
    expect(call.iy).toBeCloseTo(j * FACE.ny, 12);
  }

  it("a contact in the middle of the vertical inlane face never kicks or scores", () => {
    const half = Math.hypot(TOP.x - LOWER_LEFT.x, TOP.y - LOWER_LEFT.y) / 2;
    expectNothing(slingContact(inlaneFaceContact(half), 0.05));
  });

  it("a rolling contact on the face (0.0015 for the v1.0 ball) never kicks or scores", () => {
    const rolling = (0.0015 / ballMass(V1_BALL_RADIUS_M)) * ballMass(BALL_RADIUS_M);
    expectNothing(slingContact(FACE_STRIKE, rolling));
  });

  it("a face strike (0.0393) scores SLING_POINTS and kicks once along the face normal", () => {
    expectKickAlongFaceNormal(slingContact(FACE_STRIKE, FACE_STRIKE.impulse));
  });

  // The corner zones (06.3-REVIEW IN-03): SLING_FACE_TOL is measured to the
  // nearest point of the face, so it also takes in the inner face close to the
  // corner they share, about 0.049 m. Near the top vertex the ball's side decides.
  for (const d of [0.03, 0.048]) {
    it(`corner zone: a hit on the inner face ${d} m below the corner kicks along the kick face's normal`, () => {
      expectKickAlongFaceNormal(slingContact(innerFaceContact(d), FACE_STRIKE.impulse));
    });
  }

  for (const d of [0.051, 0.1]) {
    it(`below the corner zone: a hit on the inner face ${d} m below the corner never kicks or scores`, () => {
      expectNothing(slingContact(innerFaceContact(d), FACE_STRIKE.impulse));
    });
  }

  // Changed on purpose. This case pinned the opposite until phase 08: the inlane
  // face kicked for about 0.13 m below the top vertex, toward the sling. The user
  // decided on 2026-12-23 that a sling scores and kicks only on its front (R1-WR-05).
  it("near the top vertex: a hit on the inlane face never kicks or scores, although it is within SLING_FACE_TOL of the kick face", () => {
    const angle = Math.atan2(RIGHT_CORNER.x - TOP.x, RIGHT_CORNER.y - TOP.y);
    const end = (SLING_FACE_TOL - CONTACT_OFFSET * Math.cos(angle)) / Math.sin(angle);
    expect(end).toBeGreaterThan(0.12);
    for (const d of [0, 0.01, 0.05, end - 0.001, end + 0.001]) {
      expectNothing(slingContact(inlaneFaceContact(d), FACE_STRIKE.impulse));
    }
  });

  it("the kick face fires over its whole length, both ends included", () => {
    const length = Math.hypot(RIGHT_CORNER.x - TOP.x, RIGHT_CORNER.y - TOP.y);
    for (const d of [0, 0.01, length / 4, length - 0.01, length]) {
      const c = sideContact(TOP, RIGHT_CORNER, LOWER_LEFT, d);
      expectKickAlongFaceNormal(slingContact(c, FACE_STRIKE.impulse));
    }
  });

  it("on the tip of the top vertex, the side of the kick face's line that the ball's center lies on decides", () => {
    const n = { x: FACE.nx, y: FACE.ny };
    const alongUp = { x: n.y, y: -n.x }; // along the face's line, away from the sling
    const tipContact = (lean: number): Contact => {
      const u = { x: alongUp.x + lean * n.x, y: alongUp.y + lean * n.y };
      const len = Math.hypot(u.x, u.y);
      return contactAt(TOP, { x: u.x / len, y: u.y / len });
    };
    expect(alongUp.y).toBeLessThan(0);
    expectKickAlongFaceNormal(slingContact(tipContact(0.05), FACE_STRIKE.impulse));
    expectNothing(slingContact(tipContact(-0.05), FACE_STRIKE.impulse));
  });
});

describe("ReactiveElements rollovers and inlanes (ELEM-03)", () => {
  it("a rollover pass scores ROLLOVER_POINTS and lights it; re-arms after SENSOR_REARM_STEPS", () => {
    const rig = makeRig(TABLE_SPEC);
    rig.world.addBall(0, 1, 0.5); // the cooldown is the ball's (11 D-31)
    rig.step([ev("rollover", 400, 0)]); // step 0
    expect(rig.gate.awards).toEqual([ROLLOVER_POINTS]);
    expect(rig.reactive.isLit(400)).toBe(true);
    for (let i = 1; i < SENSOR_REARM_STEPS - 1; i++) rig.step([]);
    rig.step([ev("rollover", 400, 0)]); // step SENSOR_REARM_STEPS - 1: still cooling
    expect(rig.gate.awards).toEqual([ROLLOVER_POINTS]);
    rig.step([ev("rollover", 400, 0)]); // step SENSOR_REARM_STEPS: re-armed
    expect(rig.gate.awards).toEqual([ROLLOVER_POINTS, ROLLOVER_POINTS]);
    expect(rig.reactive.isLit(400)).toBe(true);
  });

  it("lighting all three rollovers (any order) pays the bank bonus and resets them", () => {
    const rig = makeRig(TABLE_SPEC);
    rig.step([ev("rollover", 402, 0)]);
    rig.step([ev("rollover", 400, 0)]);
    expect(rig.reactive.isLit(402)).toBe(true);
    expect(rig.reactive.isLit(400)).toBe(true);
    expect(rig.reactive.isLit(401)).toBe(false);
    rig.step([ev("rollover", 401, 0)]);
    const total = rig.gate.awards.reduce((a, b) => a + b, 0);
    expect(total).toBe(3 * ROLLOVER_POINTS + ROLLOVER_BANK_BONUS);
    expect(rig.reactive.isLit(400)).toBe(false);
    expect(rig.reactive.isLit(401)).toBe(false);
    expect(rig.reactive.isLit(402)).toBe(false);
  });

  it("an inlane pass scores INLANE_POINTS and lights nothing", () => {
    const rig = makeRig(TABLE_SPEC);
    rig.step([ev("lane", 500, 0)]);
    expect(rig.gate.awards).toEqual([INLANE_POINTS]);
    expect(rig.reactive.isLit(500)).toBe(false);
  });

  it("while not live, rollovers and inlanes award nothing, light nothing and arm nothing", () => {
    const rig = makeRig(TABLE_SPEC);
    rig.gate.live = false;
    rig.step([ev("rollover", 400, 0), ev("lane", 501, 0)]);
    expect(rig.gate.awards).toHaveLength(0);
    expect(rig.reactive.isLit(400)).toBe(false);
    rig.gate.live = true;
    rig.step([ev("rollover", 400, 0), ev("lane", 501, 0)]);
    expect(rig.gate.awards).toEqual([ROLLOVER_POINTS, INLANE_POINTS]);
  });

  it("resetLights() turns every lit rollover off; an unknown id is never lit", () => {
    const rig = makeRig(TABLE_SPEC);
    rig.step([ev("rollover", 400, 0), ev("rollover", 401, 0)]);
    expect(rig.reactive.isLit(400)).toBe(true);
    expect(rig.reactive.isLit(401)).toBe(true);
    rig.reactive.resetLights();
    expect(rig.reactive.isLit(400)).toBe(false);
    expect(rig.reactive.isLit(401)).toBe(false);
    expect(rig.reactive.isLit(9999)).toBe(false);
  });

  it("a drain event awards nothing", () => {
    const rig = makeRig(TABLE_SPEC);
    rig.step([ev("drain", 600, 0)]);
    expect(rig.gate.awards).toHaveLength(0);
    expect(rig.world.impulses).toHaveLength(0);
  });
});

/**
 * Spy feedback that appends to the same log as the gate, so "award, then
 * report" is one array comparison. `probe`, when set, is sampled inside every
 * call and appended to the entry (the rule state the hook observes).
 */
class SpyFeedback implements ReactiveFeedback {
  probe: (() => unknown) | null = null;
  constructor(private readonly log: LogEntry[]) {}
  onKick(kind: "bumper" | "slingshot", elementId: number, normalImpulse: number): void {
    const entry: unknown[] = ["kick", kind, elementId, normalImpulse];
    if (this.probe) entry.push(this.probe());
    this.log.push(entry);
  }
  onSensor(kind: "rollover" | "lane", elementId: number, bank: boolean): void {
    const entry: unknown[] = ["sensor", kind, elementId, bank];
    if (this.probe) entry.push(this.probe());
    this.log.push(entry);
  }
}

/** A rig whose gate and feedback share one log. */
function loggedRig(spec: TableSpec = SPEC): Rig & { log: LogEntry[]; feedback: SpyFeedback } {
  const log: LogEntry[] = [];
  const feedback = new SpyFeedback(log);
  return { ...makeRig(spec, feedback, log), log, feedback };
}

/** Feedback entries only (the gate's awards filtered out). */
function hooks(log: readonly LogEntry[]): LogEntry[] {
  return log.filter((e) => e[0] !== "award");
}

describe("ReactiveElements presentation feedback (Phase 5, AUD-01/RND-03)", () => {
  it("a registered bumper hit logs the award, then onKick with the raw normalImpulse", () => {
    const rig = loggedRig();
    rig.world.addBall(0, 1, 0.5);
    rig.step([ev("bumper", 200, 0.0048)]);
    expect(rig.log).toEqual([
      ["award", BUMPER_POINTS],
      ["kick", "bumper", 200, 0.0048],
    ]);
  });

  it("a zero-impulse bumper event produces no feedback call", () => {
    const rig = loggedRig();
    rig.world.addBall(0, 1, 0.5);
    rig.step([ev("bumper", 200, 0)]);
    expect(rig.log).toEqual([]);
  });

  it("a bumper event inside the KICKER_REARM_STEPS cooldown produces no feedback call", () => {
    const rig = loggedRig();
    rig.world.addBall(0, 1, 0.5);
    rig.step([ev("bumper", 200, 0.0048)]);
    for (let i = 1; i < KICKER_REARM_STEPS; i++) rig.step([ev("bumper", 200, 0.0048)]);
    expect(hooks(rig.log)).toEqual([["kick", "bumper", 200, 0.0048]]);
    // First step past the cooldown: registered again.
    rig.step([ev("bumper", 200, 0.0031)]);
    expect(hooks(rig.log)).toEqual([
      ["kick", "bumper", 200, 0.0048],
      ["kick", "bumper", 200, 0.0031],
    ]);
  });

  it("while not live, no bumper, slingshot or sensor event produces a feedback call", () => {
    const rig = loggedRig(TABLE_SPEC);
    rig.world.addBall(0, FACE_STRIKE.ball.x, FACE_STRIKE.ball.y);
    rig.gate.live = false;
    rig.step([
      ev("bumper", 200, 0.0048),
      ev("slingshot", 300, FACE_STRIKE.impulse, 0, FACE_STRIKE.x, FACE_STRIKE.y),
      ev("rollover", 400, 0),
      ev("lane", 500, 0),
    ]);
    expect(rig.log).toEqual([]);
  });

  it("a slingshot event below SLING_MIN_IMPULSE produces no feedback call", () => {
    const rig = loggedRig(TABLE_SPEC);
    rig.world.addBall(0, FACE_STRIKE.ball.x, FACE_STRIKE.ball.y);
    const below = SLING_MIN_IMPULSE * 0.99;
    rig.step([ev("slingshot", 300, below, 0, FACE_STRIKE.x, FACE_STRIKE.y)]);
    expect(rig.log).toEqual([]);
  });

  it("a slingshot event farther than SLING_FACE_TOL from the kick face produces no feedback call", () => {
    const rig = loggedRig(TABLE_SPEC);
    rig.world.addBall(0, FACE_STRIKE.ball.x, FACE_STRIKE.ball.y);
    // Midpoint of the face, pushed out along the normal just past the tolerance.
    const off = SLING_FACE_TOL * 1.2;
    const px = (FACE.ax + FACE.bx) / 2 + FACE.nx * off;
    const py = (FACE.ay + FACE.by) / 2 + FACE.ny * off;
    rig.step([ev("slingshot", 300, FACE_STRIKE.impulse, 0, px, py)]);
    expect(rig.log).toEqual([]);
  });

  it("a registered slingshot strike gives exactly one onKick(slingshot, id, impulse), after its award", () => {
    const rig = loggedRig(TABLE_SPEC);
    rig.world.addBall(0, FACE_STRIKE.ball.x, FACE_STRIKE.ball.y);
    rig.step([ev("slingshot", 300, FACE_STRIKE.impulse, 0, FACE_STRIKE.x, FACE_STRIKE.y)]);
    expect(rig.log).toEqual([
      ["award", SLING_POINTS],
      ["kick", "slingshot", 300, FACE_STRIKE.impulse],
    ]);
  });

  it("an inlane pass gives onSensor(lane, id, false) after its award", () => {
    const rig = loggedRig(TABLE_SPEC);
    rig.step([ev("lane", 500, 0)]);
    expect(rig.log).toEqual([
      ["award", INLANE_POINTS],
      ["sensor", "lane", 500, false],
    ]);
  });

  it("rollovers: two plain passes, then the bank pass reported after the bonus with every light cleared", () => {
    const rig = loggedRig(TABLE_SPEC);
    rig.feedback.probe = () => [400, 401, 402].map((id) => rig.reactive.isLit(id));
    rig.step([ev("rollover", 400, 0)]);
    rig.step([ev("rollover", 402, 0)]);
    rig.step([ev("rollover", 401, 0)]);
    expect(rig.log).toEqual([
      ["award", ROLLOVER_POINTS],
      ["sensor", "rollover", 400, false, [true, false, false]],
      ["award", ROLLOVER_POINTS],
      ["sensor", "rollover", 402, false, [true, false, true]],
      ["award", ROLLOVER_POINTS],
      ["award", ROLLOVER_BANK_BONUS],
      ["sensor", "rollover", 401, true, [false, false, false]],
    ]);
  });

  it("a throwing onKick, caught by the real router, still leaves the kicker armed and the kick pending", () => {
    const throwing: ReactiveFeedback = {
      onKick(): void {
        throw new Error("sink failed");
      },
      onSensor(): void {
        throw new Error("sink failed");
      },
    };
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const rig = makeRig(SPEC, throwing);
      rig.world.addBall(0, 1, 0.5);
      // dispatch() catches the throw; the same step's service() applies the kick.
      rig.step([ev("bumper", 200, 0.0048)]);
      expect(errors).toHaveBeenCalledTimes(1);
      expect(errors.mock.calls[0]?.[0]).toBe("[bus] collision listener threw");
      expect(rig.gate.awards).toEqual([BUMPER_POINTS]);
      expect(rig.world.impulses).toHaveLength(1);
      // A second contact inside the cooldown awards and kicks nothing.
      rig.step([ev("bumper", 200, 0.0048)]);
      expect(rig.gate.awards).toEqual([BUMPER_POINTS]);
      expect(rig.world.impulses).toHaveLength(1);
      expect(errors).toHaveBeenCalledTimes(1);
    } finally {
      errors.mockRestore();
    }
  });

  it("a ReactiveElements built with three arguments behaves as before: one award, one impulse per burst", () => {
    const rig = makeRig(SPEC);
    rig.world.addBall(0, 1, 0.5);
    rig.step([ev("bumper", 200, 0.0048), ev("bumper", 200, 0.0021), ev("bumper", 200, 0)]);
    expect(rig.gate.awards).toEqual([BUMPER_POINTS]);
    expect(rig.world.impulses).toHaveLength(1);
  });
});

/**
 * Spy rule hooks (plan 06-01, PLSH-05) appending to the same log as the gate
 * and the feedback, so "award, then switch, then feedback" is one comparison.
 * `trySave` (06-08, PLSH-07) logs each ask and answers `grant`.
 */
class SpyHooks implements RuleHooks {
  /** What trySave answers. */
  grant = false;
  /** Every ball trySave was asked about, in order. */
  readonly asked: BallId[] = [];
  /** The ball of every switch, in order (11 D-31). */
  readonly makers: BallId[] = [];
  constructor(private readonly log: LogEntry[]) {}
  onSwitch(kind: SwitchKind, elementId: number, bank: boolean, ballId: BallId): void {
    this.log.push(["switch", kind, elementId, bank]);
    this.makers.push(ballId);
  }
  trySave(ballId: BallId): boolean {
    this.asked.push(ballId);
    this.log.push(["trySave", ballId]);
    return this.grant;
  }
  // Only the saucer calls these two (`TableTargets`), and there is none here.
  onHold(): void {}
  onRelease(): void {}
}

/** A rig whose gate, feedback and rule hooks share one log. */
function hookedRig(spec: TableSpec = SPEC): Rig & { log: LogEntry[]; hooks: SpyHooks } {
  const log: LogEntry[] = [];
  const spy = new SpyHooks(log);
  return { ...makeRig(spec, new SpyFeedback(log), log, spy), log, hooks: spy };
}

/** Rule-hook entries only. */
function switches(log: readonly LogEntry[]): LogEntry[] {
  return log.filter((e) => e[0] === "switch");
}

describe("ReactiveElements rule hooks: the onSwitch contract (06-01, PLSH-05)", () => {
  it("a registered bumper hit calls onSwitch(bumper, id, false) once, after the award and before the feedback", () => {
    const rig = hookedRig();
    rig.world.addBall(0, 1, 0.5);
    rig.step([ev("bumper", 200, 0.0048), ev("bumper", 200, 0)]);
    expect(rig.log).toEqual([
      ["award", BUMPER_POINTS],
      ["switch", "bumper", 200, false],
      ["kick", "bumper", 200, 0.0048],
    ]);
  });

  it("a registered sling strike calls onSwitch(slingshot, id, false) after its award", () => {
    const rig = hookedRig(TABLE_SPEC);
    rig.world.addBall(0, FACE_STRIKE.ball.x, FACE_STRIKE.ball.y);
    rig.step([ev("slingshot", 300, FACE_STRIKE.impulse, 0, FACE_STRIKE.x, FACE_STRIKE.y)]);
    expect(rig.log).toEqual([
      ["award", SLING_POINTS],
      ["switch", "slingshot", 300, false],
      ["kick", "slingshot", 300, FACE_STRIKE.impulse],
    ]);
  });

  it("a sub-threshold sling impulse and an off-face strike call nothing", () => {
    const rig = hookedRig(TABLE_SPEC);
    rig.world.addBall(0, FACE_STRIKE.ball.x, FACE_STRIKE.ball.y);
    rig.step([ev("slingshot", 300, SLING_MIN_IMPULSE * 0.99, 0, FACE_STRIKE.x, FACE_STRIKE.y)]);
    const off = SLING_FACE_TOL * 1.2;
    const px = (FACE.ax + FACE.bx) / 2 + FACE.nx * off;
    const py = (FACE.ay + FACE.by) / 2 + FACE.ny * off;
    rig.step([ev("slingshot", 300, FACE_STRIKE.impulse, 0, px, py)]);
    expect(rig.log).toEqual([]);
  });

  it("a bumper contact inside its rearm window calls nothing", () => {
    const rig = hookedRig();
    rig.world.addBall(0, 1, 0.5);
    rig.step([ev("bumper", 200, 0.0048)]);
    for (let i = 1; i < KICKER_REARM_STEPS; i++) rig.step([ev("bumper", 200, 0.0048)]);
    expect(switches(rig.log)).toEqual([["switch", "bumper", 200, false]]);
  });

  it("a sensor pass inside SENSOR_REARM_STEPS calls nothing", () => {
    const rig = hookedRig(TABLE_SPEC);
    rig.world.addBall(0, 1, 0.5);
    rig.step([ev("lane", 500, 0)]);
    for (let i = 1; i < SENSOR_REARM_STEPS; i++) rig.step([ev("lane", 500, 0)]);
    expect(switches(rig.log)).toEqual([["switch", "lane", 500, false]]);
  });

  it("any contact while the gate is not live calls nothing", () => {
    const rig = hookedRig(TABLE_SPEC);
    rig.world.addBall(0, FACE_STRIKE.ball.x, FACE_STRIKE.ball.y);
    rig.gate.live = false;
    rig.step([
      ev("bumper", 200, 0.0048),
      ev("slingshot", 300, FACE_STRIKE.impulse, 0, FACE_STRIKE.x, FACE_STRIKE.y),
      ev("rollover", 400, 0),
      ev("lane", 500, 0),
    ]);
    expect(rig.log).toEqual([]);
  });

  it("inlane 500 calls onSwitch(lane, 500, false) after its award", () => {
    const rig = hookedRig(TABLE_SPEC);
    rig.step([ev("lane", 500, 0)]);
    expect(rig.log).toEqual([
      ["award", INLANE_POINTS],
      ["switch", "lane", 500, false],
      ["sensor", "lane", 500, false],
    ]);
  });

  it("the first two rollovers pass bank false; the third lit one passes bank true after the bonus", () => {
    const rig = hookedRig(TABLE_SPEC);
    rig.step([ev("rollover", 400, 0)]);
    rig.step([ev("rollover", 402, 0)]);
    rig.step([ev("rollover", 401, 0)]);
    expect(rig.log).toEqual([
      ["award", ROLLOVER_POINTS],
      ["switch", "rollover", 400, false],
      ["sensor", "rollover", 400, false],
      ["award", ROLLOVER_POINTS],
      ["switch", "rollover", 402, false],
      ["sensor", "rollover", 402, false],
      ["award", ROLLOVER_POINTS],
      ["award", ROLLOVER_BANK_BONUS],
      ["switch", "rollover", 401, true],
      ["sensor", "rollover", 401, true],
    ]);
  });

  it("a ReactiveElements built without hooks scores exactly as one built with them", () => {
    const batches = (): CollisionEvent[][] => [
      [ev("bumper", 200, 0.0048)],
      [ev("rollover", 400, 0), ev("lane", 500, 0)],
      [ev("slingshot", 300, FACE_STRIKE.impulse, 0, FACE_STRIKE.x, FACE_STRIKE.y)],
      [ev("rollover", 401, 0)],
      [ev("rollover", 402, 0)],
    ];
    const plain = makeRig(TABLE_SPEC);
    const hooked = hookedRig(TABLE_SPEC);
    for (const rig of [plain, hooked]) {
      rig.world.addBall(0, FACE_STRIKE.ball.x, FACE_STRIKE.ball.y);
      for (const b of batches()) rig.step(b);
    }
    expect(hooked.gate.awards).toEqual(plain.gate.awards);
    expect(hooked.world.impulses).toEqual(plain.world.impulses);
    expect(plain.gate.awards.length).toBeGreaterThan(0);
  });
});

/* ------------------------------------------------------------------------- *
 * Center-post kickback gating (PLSH-07, plan 06-08 Task 2) against the spy
 * world: the post is a points-free kicker that asks the rule hooks to spend
 * the save and applies its kick in service() only, toward the bar's aim point.
 * ------------------------------------------------------------------------- */

const POST_ID = 610;
const POST_C = { x: 1, y: 5 };
const POST_AIM = { x: 1, y: 4.5 };

/** Tiny table with one virtual post (a bar sensor) and a floor. */
const POST_SPEC: TableSpec = [
  {
    id: POST_ID,
    kind: "post",
    bar: { center: POST_C, halfSpan: 0.24, radius: 0.045, aim: POST_AIM },
    sensor: true,
  },
  {
    id: 100,
    kind: "wall",
    path: [
      { x: 0, y: 6 },
      { x: 2, y: 6 },
    ],
  },
];

/** A post overlap whose point is the ball center (as the engine emits it). */
function postEv(ballId: BallId, x: number, y: number): CollisionEvent {
  return ev("post", POST_ID, 0, ballId, x, y);
}

/** A post rig whose gate, feedback and spy hooks share one log. */
function postRig(
  grant: boolean,
  config?: ReactiveConfig,
): Rig & { log: LogEntry[]; hooks: SpyHooks } {
  const log: LogEntry[] = [];
  const spy = new SpyHooks(log);
  spy.grant = grant;
  return { ...makeRig(POST_SPEC, new SpyFeedback(log), log, spy, config), log, hooks: spy };
}

/** The kick expected for a ball at (x, y) moving (vx, vy): toward the aim point. */
function expectedKick(
  x: number,
  y: number,
  vx: number,
  vy: number,
  target: number,
): { ix: number; iy: number } {
  const dx = POST_AIM.x - x;
  const dy = POST_AIM.y - y;
  const len = Math.hypot(dx, dy);
  const nx = dx / len;
  const ny = dy / len;
  const j = ballMass(BALL_R) * (target - (vx * nx + vy * ny));
  return { ix: j * nx, iy: j * ny };
}

describe("ReactiveElements center-post kickback gating (06-08, PLSH-07)", () => {
  it("live, above the center and granted: trySave is asked once and service() applies one kick toward the aim point", () => {
    const rig = postRig(true);
    // Up and to the right of the post, falling onto it.
    const bx = 1.12;
    const by = 4.82;
    rig.world.addBall(3, bx, by, -0.4, 1.6);
    rig.dispatch([postEv(3, bx, by)]);
    // Recorded only: nothing reaches the world before service().
    expect(rig.world.impulses).toHaveLength(0);
    rig.reactive.service();
    expect(rig.hooks.asked).toEqual([3]);
    expect(rig.world.impulses).toHaveLength(1);
    const call = rig.world.impulses[0];
    if (!call) throw new Error("no impulse");
    const want = expectedKick(bx, by, -0.4, 1.6, KICKBACK_SPEED);
    expect(call.ballId).toBe(3);
    expect(call.ix).toBeCloseTo(want.ix, 12);
    expect(call.iy).toBeCloseTo(want.iy, 12);
    // Applying it raises the normal speed to exactly KICKBACK_SPEED.
    const len = Math.hypot(bx - POST_AIM.x, by - POST_AIM.y);
    const nx = (POST_AIM.x - bx) / len;
    const ny = (POST_AIM.y - by) / len;
    const m = ballMass(BALL_R);
    const vn = (-0.4 + call.ix / m) * nx + (1.6 + call.iy / m) * ny;
    expect(vn).toBeCloseTo(KICKBACK_SPEED, 10);
    expect(rig.world.callsWhileDispatching).toEqual([]);
  });

  it("not live: trySave is never asked and nothing is applied", () => {
    const rig = postRig(true);
    rig.world.addBall(0, 1, 4.8);
    rig.gate.live = false;
    rig.step([postEv(0, 1, 4.8)]);
    expect(rig.hooks.asked).toEqual([]);
    expect(rig.world.impulses).toHaveLength(0);
  });

  it("ball center level with the post center: trySave is never asked and nothing is applied", () => {
    const rig = postRig(true);
    rig.world.addBall(0, 1.25, POST_C.y);
    rig.step([postEv(0, 1.25, POST_C.y)]);
    expect(rig.hooks.asked).toEqual([]);
    expect(rig.world.impulses).toHaveLength(0);
  });

  it("ball center below the post center (already past the post): never asked, nothing applied", () => {
    const rig = postRig(true);
    rig.world.addBall(0, 1.05, 5.2);
    rig.step([postEv(0, 1.05, 5.2)]);
    expect(rig.hooks.asked).toEqual([]);
    expect(rig.world.impulses).toHaveLength(0);
  });

  it("trySave false: asked once, nothing applied", () => {
    const rig = postRig(false);
    rig.world.addBall(0, 1, 4.8);
    rig.step([postEv(0, 1, 4.8)]);
    expect(rig.hooks.asked).toEqual([0]);
    expect(rig.world.impulses).toHaveLength(0);
  });

  it("the default hooks never save: a live, above-center post overlap applies nothing", () => {
    const rig = makeRig(POST_SPEC);
    rig.world.addBall(0, 1, 4.8);
    rig.step([postEv(0, 1, 4.8)]);
    expect(rig.world.impulses).toHaveLength(0);
    expect(rig.gate.awards).toEqual([]);
  });

  it("a granted post kick awards nothing and calls neither onSwitch nor the feedback", () => {
    const rig = postRig(true);
    rig.world.addBall(0, 1, 4.8);
    rig.step([postEv(0, 1, 4.8)]);
    expect(rig.world.impulses).toHaveLength(1);
    expect(rig.gate.awards).toEqual([]);
    expect(rig.log).toEqual([["trySave", 0]]);
  });

  it("config { kickbackSpeed: 4 } raises the normal speed to 4 m/s", () => {
    const rig = postRig(true, { kickbackSpeed: 4 });
    // Straight above the post, at rest: the impulse is m * 4 straight up.
    rig.world.addBall(0, 1, 4.8);
    rig.step([postEv(0, 1, 4.8)]);
    expect(rig.world.impulses).toHaveLength(1);
    const call = rig.world.impulses[0];
    if (!call) throw new Error("no impulse");
    expect(call.ix).toBeCloseTo(0, 12);
    expect(call.iy).toBeCloseTo(-ballMass(BALL_R) * 4, 12);
  });

  it("a ball already leaving faster than the target gets no impulse", () => {
    const rig = postRig(true);
    rig.world.addBall(0, 1, 4.8, 0, -(KICKBACK_SPEED + 1));
    rig.step([postEv(0, 1, 4.8)]);
    expect(rig.hooks.asked).toEqual([0]);
    expect(rig.world.impulses).toHaveLength(0);
  });
});

describe("ReactiveElements with two balls: kicks and cooldowns for each ball (11 D-31)", () => {
  const A: BallId = 0;
  const B: BallId = 1;
  /** Bumper 200 is at (1, 1): A lies above it, B to its right. */
  const ABOVE: Vec2 = { x: 1, y: 0.5 };
  const BESIDE: Vec2 = { x: 1.5, y: 1 };
  /** The kick of a ball at rest (kg*m/s). */
  const BUMPER_KICK = ballMass(BALL_R) * BUMPER_KICK_SPEED;
  const bump = (ballId: BallId): CollisionEvent => ev("bumper", 200, 0.0048, ballId);
  const strike = (ballId: BallId): CollisionEvent =>
    ev("slingshot", 300, FACE_STRIKE.impulse, ballId, FACE_STRIKE.x, FACE_STRIKE.y);

  function bumperRig() {
    const rig = hookedRig();
    rig.world.addBall(A, ABOVE.x, ABOVE.y);
    rig.world.addBall(B, BESIDE.x, BESIDE.y);
    return rig;
  }
  /** Both balls where one strike on the sling's face is reported, a little apart. */
  function slingRig() {
    const rig = hookedRig(TABLE_SPEC);
    rig.world.addBall(A, FACE_STRIKE.ball.x, FACE_STRIKE.ball.y);
    rig.world.addBall(B, FACE_STRIKE.ball.x, FACE_STRIKE.ball.y - 0.2);
    return rig;
  }
  const kicked = (rig: Rig): BallId[] => rig.world.impulses.map(({ ballId }) => ballId);

  it("both hit one bumper on one step: two kicks, each away from the center", () => {
    const rig = bumperRig();
    rig.step([bump(A), bump(B)]);
    expect(rig.world.impulses.length).toBe(2);
    const [ofA, ofB] = [A, B].map((id) => rig.world.impulses.find((c) => c.ballId === id));
    expect(ofA?.ix).toBeCloseTo(0, 12);
    expect(ofA?.iy).toBeCloseTo(-BUMPER_KICK, 12);
    expect(ofB?.ix).toBeCloseTo(BUMPER_KICK, 12);
    expect(ofB?.iy).toBeCloseTo(0, 12);
    expect(rig.gate.awards).toEqual([BUMPER_POINTS, BUMPER_POINTS]);
    expect(switches(rig.log)).toHaveLength(2);
    expect(rig.hooks.makers).toEqual([A, B]);
    expect(rig.world.callsWhileDispatching).toEqual([]);
  });

  it("both strike one sling on one step: two kicks along its normal", () => {
    const rig = slingRig();
    rig.step([strike(A), strike(B)]);
    expect(kicked(rig).sort()).toEqual([A, B]);
    for (const { ix, iy } of rig.world.impulses) {
      expect(ix).toBeCloseTo(ballMass(BALL_R) * SLING_KICK_SPEED * FACE.nx, 12);
      expect(iy).toBeCloseTo(ballMass(BALL_R) * SLING_KICK_SPEED * FACE.ny, 12);
    }
    expect(rig.gate.awards).toEqual([SLING_POINTS, SLING_POINTS]);
    expect(rig.hooks.makers).toEqual([A, B]);
  });

  describe.each([
    ["bumper", bumperRig, bump],
    ["sling", slingRig, strike],
  ] as const)("a %s", (_name, makeTwo, hit) => {
    it.each([1, 2, 3, 4, 5])("kicks ball B %i steps after ball A", (later) => {
      const rig = makeTwo();
      // A touches it on every step, B on one of them.
      for (let i = 0; i < KICKER_REARM_STEPS; i++)
        rig.step(i === later ? [hit(A), hit(B)] : [hit(A)]);
      expect(KICKER_REARM_STEPS).toBe(6);
      expect(kicked(rig)).toEqual([A, B]);
      expect(rig.hooks.makers).toEqual([A, B]);
      expect(rig.gate.awards).toHaveLength(2);
      // Step 6: A again, and B not before its own six steps are over.
      rig.step([hit(A), hit(B)]);
      expect(kicked(rig)).toEqual([A, B, A]);
      for (let i = 1; i < later; i++) rig.step([hit(B)]);
      expect(kicked(rig)).toEqual([A, B, A]);
      rig.step([hit(B)]);
      expect(kicked(rig)).toEqual([A, B, A, B]);
    });
  });

  it("a ball that is gone before service() drops its own kick and not that of the other one", () => {
    for (const gone of [A, B]) {
      const rig = bumperRig();
      rig.dispatch([bump(A), bump(B)]);
      rig.world.balls.splice(gone, 1);
      rig.reactive.service();
      expect(kicked(rig)).toEqual([gone === A ? B : A]);
      rig.step([]);
      expect(rig.world.impulses).toHaveLength(1);
    }
  });

  it("the center post kicks the ball that the save was spent for, and one ball once per step", () => {
    const rig = postRig(true);
    rig.world.addBall(A, 1, 4.8);
    rig.world.addBall(B, 1.12, 4.82);
    const grants = [false, true];
    rig.hooks.trySave = () => grants.shift() ?? false;
    rig.step([postEv(A, 1, 4.8), postEv(B, 1.12, 4.82)]);
    expect(kicked(rig)).toEqual([B]);
    grants.push(true, true, true);
    rig.step([postEv(A, 1, 4.8), postEv(A, 1, 4.8), postEv(B, 1.12, 4.82)]);
    expect(kicked(rig).slice(1).sort()).toEqual([A, B]);
  });

  it("both through inlane 500 within 30 steps score twice, one ball twice only once", () => {
    const pass = (ballId: BallId): CollisionEvent => ev("lane", 500, 0, ballId);
    const paidFor = (second: BallId, later: number): number[] => {
      const rig = hookedRig(TABLE_SPEC);
      rig.world.addBall(A, 1, 0.5);
      rig.world.addBall(B, 1.5, 1);
      rig.step(later === 0 ? [pass(A), pass(second)] : [pass(A)]);
      for (let i = 1; i <= later; i++) rig.step(i === later ? [pass(second)] : []);
      return rig.gate.awards;
    };
    expect(SENSOR_REARM_STEPS).toBe(30);
    for (const later of [0, 1, 29]) {
      expect(paidFor(B, later), `B ${later} steps later`).toEqual([INLANE_POINTS, INLANE_POINTS]);
      expect(paidFor(A, later), `A ${later} steps later`).toEqual([INLANE_POINTS]);
    }
    expect(paidFor(A, 30)).toEqual([INLANE_POINTS, INLANE_POINTS]);
  });

  it("balls 1 to 500, one after the other, never fill the places (T-11-07)", () => {
    const rig = hookedRig(TABLE_SPEC);
    for (let id = 1; id <= 500; id++) {
      rig.world.balls.length = 0;
      rig.world.addBall(id, FACE_STRIKE.ball.x, FACE_STRIKE.ball.y);
      rig.step([bump(id), strike(id), ev("rollover", 400, 0, id), ev("lane", 500, 0, id)]);
    }
    expect(rig.hooks.makers).toHaveLength(4 * 500);
    expect(kicked(rig)).toHaveLength(2 * 500);
  });

  it("a fifth ball on one step is reported as an error, and the four others are kicked (T-11-07)", () => {
    const reported = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const rig = hookedRig();
      for (let id = 0; id < 5; id++) rig.world.addBall(id, ABOVE.x, ABOVE.y);
      rig.step([0, 1, 2, 3, 4].map(bump));
      expect(kicked(rig)).toEqual([0, 1, 2, 3]);
      expect(reported).toHaveBeenCalledTimes(1);
      expect(String(reported.mock.calls[0])).toContain("no place for ball 4");
    } finally {
      reported.mockRestore();
    }
  });
});
