import { describe, expect, it } from "vitest";

import { BALL_RADIUS_M, ballMass, FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { CollisionEvent, CollisionPartnerKind } from "../physics/types";
import { PLUNGER_REST, RESERVED_SPACE } from "../table/spec";
import { BallClack } from "./ball-clack";
import { CollisionRouter } from "./collision-router";
import { CueQueue, impulseStrength, type Cue } from "./cue-queue";

/**
 * The click of two balls (11-15, D-30, 11-UI-SPEC "Rules" and acceptance 24): by itself with
 * made-up hits, and with two balls on the real table.
 */

const M = ballMass(BALL_RADIUS_M);
const CUP = RESERVED_SPACE.saucer.center;

/** A hit that changes the speed of a ball by `speed` m/s. */
function hit(speed: number, elementKind: CollisionPartnerKind = "ball"): CollisionEvent {
  return {
    type: elementKind === "ball" ? "ball-ball" : "ball-wall",
    ballId: 1,
    elementKind,
    elementId: 2,
    point: { x: 1, y: 1 },
    center: { x: 1, y: 1 },
    normalImpulse: speed * M,
  };
}

/** The listener alone. `step()` returns the cues of one fixed step with these hits. */
function rig() {
  let batch: CollisionEvent[] = [];
  const router = new CollisionRouter({ drainEvents: () => batch });
  const cues = new CueQueue();
  const clack = new BallClack(router, cues);
  const step = (...hits: CollisionEvent[]): Cue[] => {
    cues.clear();
    batch = hits;
    router.dispatch();
    clack.tick();
    return Array.from({ length: cues.size }, (_, i) => ({ ...(cues.at(i) as Cue) }));
  };
  return { step };
}

describe("BallClack: which hits click", () => {
  it("a hit of 1 m/s or more is one ballClack on no element, as strong as a bumper hit of that size", () => {
    for (const speed of [1, 1.5, 4, 8, 20]) {
      const strength = impulseStrength(speed * M, M);
      expect(rig().step(hit(speed)), `${speed} m/s`).toEqual([
        { kind: "ballClack", elementId: -1, strength },
      ]);
    }
    expect(rig().step(hit(4))[0]?.strength).toBeCloseTo(0.5, 12);
  });

  it("below 1 m/s, and for a hit that is no number, there is nothing, and the next hard one is heard", () => {
    for (const speed of [0.999, 0.2, 0, -5, NaN]) {
      const { step } = rig();
      expect(step(hit(speed)), `${speed} m/s`).toEqual([]);
      expect(step(hit(3)), `after ${speed} m/s`).toHaveLength(1);
    }
  });

  it("nothing but two balls clicks", () => {
    const { step } = rig();
    const others = ["wall", "chute", "flipper", "bumper", "slingshot", "target", "drain"] as const;
    expect(step(...others.map((kind) => hit(8, kind)))).toEqual([]);
  });
});

describe("BallClack: at most one click in 12 steps", () => {
  it("a second hit up to 11 steps later pushes nothing, and one 12 steps later does", () => {
    for (let later = 0; later <= 13; later++) {
      const { step } = rig();
      const first = later === 0 ? step(hit(3), hit(3)) : step(hit(3));
      expect(first).toHaveLength(1);
      if (later === 0) continue;
      for (let i = 1; i < later; i++) expect(step()).toEqual([]);
      expect(step(hit(3)), `${later} steps later`).toHaveLength(later >= 12 ? 1 : 0);
    }
  });

  it("hits on every step click every 12 steps: a silent one does not make the wait longer", () => {
    const { step } = rig();
    const heard: number[] = [];
    for (let n = 0; n < 60; n++) if (step(hit(3)).length > 0) heard.push(n);
    expect(heard).toEqual([0, 12, 24, 36, 48]);
  });
});

describe("BallClack on the real table", () => {
  /** Two balls on the table, stepped `steps` times. Returns the steps with a click, and the hits. */
  function play(steps: number, place: (world: PlanckWorld) => void) {
    const world = new PlanckWorld();
    const router = new CollisionRouter(world);
    let hits = 0;
    router.register((e) => {
      if (e.elementKind === "ball") hits++;
    });
    const cues = new CueQueue();
    const clack = new BallClack(router, cues);
    place(world);
    const clicks: number[] = [];
    for (let n = 0; n < steps; n++) {
      world.step(FIXED_DT);
      router.dispatch();
      if (cues.size > 0) clicks.push(n);
      for (let i = 0; i < cues.size; i++) expect(cues.at(i)?.kind).toBe("ballClack");
      cues.clear();
      clack.tick();
    }
    return { clicks, hits, world };
  }

  it("acceptance: two balls that lie together for 600 steps click at most once, for their first hit", () => {
    // One falls on the other in the chute and stays there.
    const { clicks, hits, world } = play(1200, (w) => {
      w.addBall({ x: PLUNGER_REST.x, y: PLUNGER_REST.y });
      w.addBall({ x: PLUNGER_REST.x, y: PLUNGER_REST.y - 0.6 });
    });
    const apart = (w: PlanckWorld): number => {
      const [a, b] = w.getBalls();
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : NaN;
    };
    console.log(`[clack] ${hits} hits, clicks on steps ${clicks.join(", ")}, ${apart(world)} m`);
    expect(apart(world)).toBeLessThan(2 * BALL_RADIUS_M + 0.01);
    expect(hits).toBeGreaterThan(20);
    expect(clicks).toHaveLength(1);
    // Put together softly they do not even click once.
    const soft = play(600, (w) => {
      w.addBall({ x: PLUNGER_REST.x, y: PLUNGER_REST.y });
      w.addBall({ x: PLUNGER_REST.x, y: PLUNGER_REST.y - 2 * BALL_RADIUS_M - 0.001 });
    });
    console.log(`[clack] put together: ${soft.hits} hits, ${apart(soft.world)} m`);
    expect(apart(soft.world)).toBeLessThan(2 * BALL_RADIUS_M + 0.01);
    expect(soft.hits).toBeGreaterThan(20);
    expect(soft.clicks).toEqual([]);
  });

  it("two balls that meet in the field click", () => {
    const { clicks } = play(30, (w) => {
      w.addBall({ x: 1.2, y: 5.1, vx: 3 });
      w.addBall({ x: 1.8, y: 5.1, vx: -3 });
    });
    expect(clicks).toHaveLength(1);
  });

  it("a hit on the ball in the cup clicks, and one on an empty cup does not", () => {
    const onto = (held: boolean) =>
      play(40, (w) => {
        if (held) w.holdBall(w.addBall({ x: CUP.x, y: CUP.y }), CUP.x, CUP.y);
        w.addBall({ x: CUP.x + 0.02, y: 4.2, vy: 3 });
      }).clicks;
    expect(onto(true)).toHaveLength(1);
    expect(onto(false)).toEqual([]);
  });
});
