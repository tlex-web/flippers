import { describe, it, expect } from "vitest";

import {
  BALL_RADIUS_M,
  FIXED_DT,
  PLUNGER_AXIS,
  PLUNGER_CHARGE_RATE,
  PLUNGER_MAX_CHARGE,
  PLUNGER_MAX_SPEED,
  PLUNGER_MIN_SPEED,
  ballMass,
} from "../physics/constants";
import type { BallId, BallState } from "../physics/types";
import { PLUNGER_REST } from "../table/spec";
import { PlungerController, type PlungerWorld } from "./plunger-controller";

/**
 * Unit proof for the engine-agnostic plunger (plan 03-05, D-07/D-08/D-10). It
 * drives the controller against a SPY world that implements only the
 * `PlungerWorld` slice: it records every `applyImpulse` call and serves a
 * scripted `getBalls()` snapshot. No engine.
 */

interface ImpulseCall {
  readonly ballId: BallId;
  readonly ix: number;
  readonly iy: number;
}

/** Radius of the scripted ball, and the impulses its two launch speeds come to. */
const RADIUS = BALL_RADIUS_M;
const MIN_IMPULSE = PLUNGER_MIN_SPEED * ballMass(RADIUS);
const MAX_IMPULSE = PLUNGER_MAX_SPEED * ballMass(RADIUS);

class SpyWorld implements PlungerWorld {
  readonly calls: ImpulseCall[] = [];
  readonly balls: BallState[] = [];

  /** Script one ball at (x, y) moving at (vx, vy); by default at rest and of the configured size. */
  putBall(id: BallId, x: number, y: number, vx = 0, vy = 0, radius = RADIUS): void {
    this.balls.push({ id, x, y, vx, vy, radius, angle: 0 });
  }

  getBalls(): readonly BallState[] {
    return this.balls;
  }
  applyImpulse(ballId: BallId, ix: number, iy: number): void {
    this.calls.push({ ballId, ix, iy });
  }
}

const BALL = 7;
const STEP = (PLUNGER_CHARGE_RATE * FIXED_DT) / PLUNGER_MAX_CHARGE;
const STEPS_TO_CAP = Math.ceil(PLUNGER_MAX_CHARGE / (PLUNGER_CHARGE_RATE * FIXED_DT));

function rig(radius = RADIUS): { world: SpyWorld; plunger: PlungerController } {
  const world = new SpyWorld();
  world.putBall(BALL, PLUNGER_REST.x, PLUNGER_REST.y, 0, 0, radius);
  return { world, plunger: new PlungerController(world) };
}

/** Press, run `k` updates, release `BALL`; returns the impulse magnitude applied. */
function chargeAndRelease(
  k: number,
  radius = RADIUS,
): { mag: number; chargeBefore: number; world: SpyWorld } {
  const { world, plunger } = rig(radius);
  plunger.onPressEdge();
  for (let i = 0; i < k; i++) plunger.update();
  const chargeBefore = plunger.getCharge();
  plunger.onReleaseEdge(BALL);
  const call = world.calls[0];
  if (!call || world.calls.length !== 1) {
    throw new Error(`expected exactly one impulse, got ${world.calls.length}`);
  }
  return { mag: Math.hypot(call.ix, call.iy), chargeBefore, world };
}

describe("PlungerController: charge accumulation (D-08)", () => {
  it("reads 0 and idle before any press", () => {
    const { plunger } = rig();
    expect(plunger.getCharge()).toBe(0);
    expect(plunger.getPhase()).toBe("idle");
    plunger.update();
    expect(plunger.getCharge()).toBe(0);
  });

  it("rises by PLUNGER_CHARGE_RATE * FIXED_DT / PLUNGER_MAX_CHARGE per update while charging", () => {
    const { plunger } = rig();
    plunger.onPressEdge();
    expect(plunger.getPhase()).toBe("charging");
    let prev = plunger.getCharge();
    for (let i = 0; i < STEPS_TO_CAP - 1; i++) {
      plunger.update();
      const c = plunger.getCharge();
      expect(c - prev).toBeCloseTo(STEP, 12);
      prev = c;
    }
  });

  it("reaches exactly 1 at the cap and never exceeds it", () => {
    const { plunger } = rig();
    plunger.onPressEdge();
    for (let i = 0; i < STEPS_TO_CAP; i++) plunger.update();
    expect(plunger.getCharge()).toBe(1);
    for (let i = 0; i < 500; i++) {
      plunger.update();
      expect(plunger.getCharge()).toBeLessThanOrEqual(1);
    }
    expect(plunger.getCharge()).toBe(1);
  });

  it("a second press while charging does not restart the charge", () => {
    const { plunger } = rig();
    plunger.onPressEdge();
    for (let i = 0; i < 10; i++) plunger.update();
    const c = plunger.getCharge();
    plunger.onPressEdge();
    expect(plunger.getCharge()).toBe(c);
  });
});

describe("PlungerController: release impulse (D-07/D-09)", () => {
  it("an in-zone release applies exactly one impulse along PLUNGER_AXIS to the named ball", () => {
    const { world, plunger } = rig();
    plunger.onPressEdge();
    for (let i = 0; i < 20; i++) plunger.update();
    const c = plunger.getCharge();
    plunger.onReleaseEdge(BALL);
    const mag = MIN_IMPULSE + (MAX_IMPULSE - MIN_IMPULSE) * c;
    expect(world.calls).toEqual([
      { ballId: BALL, ix: PLUNGER_AXIS.x * mag, iy: PLUNGER_AXIS.y * mag },
    ]);
  });

  it("the magnitude strictly increases across k = 0, 10, 20 and the cap; k = 0 is exactly PLUNGER_MIN_SPEED times the ball's mass", () => {
    const ks = [0, 10, 20, STEPS_TO_CAP];
    const mags = ks.map((k) => chargeAndRelease(k).mag);
    expect(mags[0]).toBe(MIN_IMPULSE);
    for (let i = 1; i < mags.length; i++) {
      expect(mags[i]).toBeGreaterThan(mags[i - 1] ?? Infinity);
    }
    expect(mags[mags.length - 1]).toBeCloseTo(MAX_IMPULSE, 12);
  });

  it("a 0.1 m ball leaves at the same speed as a 0.2 m ball, at charge 0 and at full charge", () => {
    const m = ballMass(0.1);
    expect(chargeAndRelease(0, 0.1).mag / m).toBeCloseTo(PLUNGER_MIN_SPEED, 12);
    expect(chargeAndRelease(STEPS_TO_CAP, 0.1).mag / m).toBeCloseTo(PLUNGER_MAX_SPEED, 12);
  });

  it("only the in-zone charging release calls applyImpulse; every path leaves the charge at 0", () => {
    // In-zone charging release: one call, charge reset.
    {
      const { world, plunger } = rig();
      plunger.onPressEdge();
      for (let i = 0; i < 30; i++) plunger.update();
      plunger.onReleaseEdge(BALL);
      expect(world.calls.length).toBe(1);
      expect(plunger.getCharge()).toBe(0);
      expect(plunger.getPhase()).toBe("idle");
    }
    // Cancel: no call, charge reset.
    {
      const { world, plunger } = rig();
      plunger.onPressEdge();
      for (let i = 0; i < 30; i++) plunger.update();
      plunger.onCancelEdge();
      expect(world.calls.length).toBe(0);
      expect(plunger.getCharge()).toBe(0);
      expect(plunger.getPhase()).toBe("idle");
      // The key-up after a cancel is an idle release: still nothing.
      plunger.onReleaseEdge(BALL);
      expect(world.calls.length).toBe(0);
    }
    // Out-of-zone ball (in play on the field): no call, charge reset.
    {
      const world = new SpyWorld();
      world.putBall(BALL, 1.45, 3.0);
      const plunger = new PlungerController(world);
      plunger.onPressEdge();
      for (let i = 0; i < 30; i++) plunger.update();
      plunger.onReleaseEdge(BALL);
      expect(world.calls.length).toBe(0);
      expect(plunger.getCharge()).toBe(0);
    }
    // Unknown / removed ball id: no call, charge reset.
    {
      const { world, plunger } = rig();
      plunger.onPressEdge();
      for (let i = 0; i < 30; i++) plunger.update();
      plunger.onReleaseEdge(BALL + 1);
      expect(world.calls.length).toBe(0);
      expect(plunger.getCharge()).toBe(0);
    }
    // Idle release (no press): no call, charge stays 0.
    {
      const { world, plunger } = rig();
      plunger.onReleaseEdge(BALL);
      expect(world.calls.length).toBe(0);
      expect(plunger.getCharge()).toBe(0);
    }
  });

  it("honors a custom zone", () => {
    const world = new SpyWorld();
    world.putBall(BALL, 0.5, 0.5);
    const plunger = new PlungerController(world, { minX: 0, maxX: 1, minY: 0, maxY: 1 });
    plunger.onPressEdge();
    plunger.onReleaseEdge(BALL);
    expect(world.calls.length).toBe(1);
  });
});

describe("PlungerController: rest gate (IN-01)", () => {
  /** An in-zone ball at PLUNGER_REST moving at (vx, vy): charge 20 steps, release. */
  function releaseMoving(vx: number, vy: number): { world: SpyWorld; plunger: PlungerController } {
    const world = new SpyWorld();
    world.putBall(BALL, PLUNGER_REST.x, PLUNGER_REST.y, vx, vy);
    const plunger = new PlungerController(world);
    plunger.onPressEdge();
    for (let i = 0; i < 20; i++) plunger.update();
    plunger.onReleaseEdge(BALL);
    return { world, plunger };
  }

  it("an in-zone ball moving at (0, 2) gets no impulse, and the controller ends idle with charge 0", () => {
    const { world, plunger } = releaseMoving(0, 2);
    expect(world.calls.length).toBe(0);
    expect(plunger.getPhase()).toBe("idle");
    expect(plunger.getCharge()).toBe(0);
  });

  it("an in-zone ball at 0.049 m/s is resting and launches", () => {
    const { world } = releaseMoving(0, 0.049);
    expect(world.calls.length).toBe(1);
  });

  it("an in-zone ball at exactly 0.05 m/s is not resting (strict less-than)", () => {
    const { world, plunger } = releaseMoving(0.03, 0.04); // hypot = 0.05 exactly
    expect(Math.hypot(0.03, 0.04)).toBe(0.05);
    expect(world.calls.length).toBe(0);
    expect(plunger.getCharge()).toBe(0);
  });
});

describe("PlungerController: applyEdges orders same-window edges by held state (IN-02)", () => {
  /** A rig already charging for `k` steps. */
  function charging(k = 10): { world: SpyWorld; plunger: PlungerController } {
    const r = rig();
    r.plunger.onPressEdge();
    for (let i = 0; i < k; i++) r.plunger.update();
    return r;
  }

  it("charging, then release and re-press in one window (held at drain): launches once and starts a new charge", () => {
    const { world, plunger } = charging();
    plunger.applyEdges(true, true, false, true, BALL);
    expect(world.calls.length).toBe(1);
    expect(plunger.getPhase()).toBe("charging");
    expect(plunger.getCharge()).toBe(0);
    for (let i = 0; i < 7; i++) plunger.update();
    expect(plunger.getCharge()).toBeCloseTo(7 * STEP, 12);
  });

  it("idle, then a tap shorter than one window (not held at drain): one PLUNGER_MIN_SPEED launch, ending idle", () => {
    const { world, plunger } = rig();
    plunger.applyEdges(true, true, false, false, BALL);
    expect(world.calls.length).toBe(1);
    const call = world.calls[0];
    expect(call && Math.hypot(call.ix, call.iy)).toBe(MIN_IMPULSE);
    expect(plunger.getPhase()).toBe("idle");
    expect(plunger.getCharge()).toBe(0);
  });

  it("charging, then cancel and re-press in one window (held at drain): no impulse, a fresh charge", () => {
    const { world, plunger } = charging();
    plunger.applyEdges(true, false, true, true, BALL);
    expect(world.calls.length).toBe(0);
    expect(plunger.getPhase()).toBe("charging");
    expect(plunger.getCharge()).toBe(0);
  });

  it("idle, then press and cancel in one window (not held at drain): no impulse, ending idle", () => {
    const { world, plunger } = rig();
    plunger.applyEdges(true, false, true, false, BALL);
    expect(world.calls.length).toBe(0);
    expect(plunger.getPhase()).toBe("idle");
    expect(plunger.getCharge()).toBe(0);
  });

  it("each single edge alone matches the direct onPressEdge / onReleaseEdge / onCancelEdge call", () => {
    type Edge = "press" | "release" | "cancel";
    const direct = (p: PlungerController, e: Edge): void => {
      if (e === "press") p.onPressEdge();
      else if (e === "release") p.onReleaseEdge(BALL);
      else p.onCancelEdge();
    };
    for (const e of ["press", "release", "cancel"] as const) {
      for (const start of [0, -1, 10]) {
        for (const heldNow of [true, false]) {
          // start: 0 = idle, -1 = charging with no updates, k > 0 = charging k steps.
          const via = start === 0 ? rig() : charging(Math.max(start, 0));
          const ref = start === 0 ? rig() : charging(Math.max(start, 0));
          via.plunger.applyEdges(e === "press", e === "release", e === "cancel", heldNow, BALL);
          direct(ref.plunger, e);
          const label = `${e} from ${start} held=${String(heldNow)}`;
          expect(via.world.calls, label).toEqual(ref.world.calls);
          expect(via.plunger.getPhase(), label).toBe(ref.plunger.getPhase());
          expect(via.plunger.getCharge(), label).toBe(ref.plunger.getCharge());
        }
      }
    }
  });

  it("no edges is a no-op", () => {
    const { world, plunger } = charging(5);
    const c = plunger.getCharge();
    plunger.applyEdges(false, false, false, true, BALL);
    expect(world.calls.length).toBe(0);
    expect(plunger.getPhase()).toBe("charging");
    expect(plunger.getCharge()).toBe(c);
  });
});

describe("PlungerController: release counter for the presentation layer (05-05)", () => {
  it("starts at count 0 and last charge 0", () => {
    const { plunger } = rig();
    expect(plunger.getReleaseCount()).toBe(0);
    expect(plunger.getLastReleaseCharge()).toBe(0);
  });

  it("press, 40 updates, release: count 1 and the last charge equals the charge read just before release", () => {
    const { plunger } = rig();
    plunger.onPressEdge();
    for (let i = 0; i < 40; i++) plunger.update();
    const before = plunger.getCharge();
    expect(before).toBeGreaterThan(0);
    plunger.onReleaseEdge(BALL);
    expect(plunger.getReleaseCount()).toBe(1);
    expect(plunger.getLastReleaseCharge()).toBe(before);
  });

  it("an idle release and a cancel leave the count unchanged", () => {
    const { plunger } = rig();
    plunger.onReleaseEdge(BALL);
    expect(plunger.getReleaseCount()).toBe(0);
    plunger.onPressEdge();
    for (let i = 0; i < 10; i++) plunger.update();
    plunger.onCancelEdge();
    expect(plunger.getReleaseCount()).toBe(0);
    plunger.onReleaseEdge(BALL); // key-up after the cancel: idle release
    expect(plunger.getReleaseCount()).toBe(0);
    expect(plunger.getLastReleaseCharge()).toBe(0);
  });

  it("a charging release counts even when no ball rests in the zone (the spring still fires)", () => {
    const world = new SpyWorld();
    world.putBall(BALL, 1.45, 3.0); // out of the zone
    const plunger = new PlungerController(world);
    plunger.onPressEdge();
    for (let i = 0; i < 20; i++) plunger.update();
    plunger.onReleaseEdge(BALL);
    expect(world.calls.length).toBe(0);
    expect(plunger.getReleaseCount()).toBe(1);
    expect(plunger.getLastReleaseCharge()).toBeCloseTo(20 * STEP, 12);
  });

  it("a sub-window tap from idle (applyEdges press+release, not held) counts once at charge 0", () => {
    const { plunger } = rig();
    plunger.applyEdges(true, true, false, false, BALL);
    expect(plunger.getReleaseCount()).toBe(1);
    expect(plunger.getLastReleaseCharge()).toBe(0);
  });

  it("a release and re-press inside one window while charging counts once and ends charging", () => {
    const { plunger } = rig();
    plunger.onPressEdge();
    for (let i = 0; i < 10; i++) plunger.update();
    const before = plunger.getCharge();
    plunger.applyEdges(true, true, false, true, BALL);
    expect(plunger.getReleaseCount()).toBe(1);
    expect(plunger.getLastReleaseCharge()).toBe(before);
    expect(plunger.getPhase()).toBe("charging");
  });
});

describe("PlungerController: determinism and meter honesty (T-03-11, D-10)", () => {
  it("two fresh controllers fed the same edge script produce identical impulse calls", () => {
    const script = (plunger: PlungerController): void => {
      plunger.onPressEdge();
      for (let i = 0; i < 37; i++) plunger.update();
      plunger.onReleaseEdge(BALL);
      plunger.onPressEdge();
      for (let i = 0; i < 5; i++) plunger.update();
      plunger.onCancelEdge();
      plunger.onPressEdge();
      for (let i = 0; i < STEPS_TO_CAP + 40; i++) plunger.update();
      plunger.onReleaseEdge(BALL);
      plunger.onPressEdge();
      plunger.onReleaseEdge(BALL);
    };
    const a = rig();
    const b = rig();
    script(a.plunger);
    script(b.plunger);
    expect(a.world.calls.length).toBe(3);
    expect(b.world.calls).toEqual(a.world.calls);
  });

  it("the charge read just before release is exactly the normalized power the impulse used", () => {
    for (const k of [0, 1, 13, 40, 79, STEPS_TO_CAP, STEPS_TO_CAP + 25]) {
      const { mag, chargeBefore } = chargeAndRelease(k);
      const used = (mag - MIN_IMPULSE) / (MAX_IMPULSE - MIN_IMPULSE);
      expect(Math.abs(chargeBefore - used)).toBeLessThan(1e-12);
    }
  });
});

describe("PlungerController: a full plunge without the player (11 D-15)", () => {
  it.each([0.1, 0.2])("gives a ball of %f m the impulse of a release at charge 1", (radius) => {
    const { world, plunger } = rig(radius);
    expect(plunger.launchFull(BALL)).toBe(true);
    expect(world.calls).toEqual(chargeAndRelease(STEPS_TO_CAP, radius).world.calls);
    expect(plunger.getSelfLaunchCount()).toBe(1);
    // No release: that count has a meter and a sound of its own.
    expect(plunger.getReleaseCount()).toBe(0);
    expect(plunger.getLastReleaseCharge()).toBe(0);
  });

  it.each<[string, (world: SpyWorld) => void]>([
    ["moves", (w) => w.putBall(BALL, PLUNGER_REST.x, PLUNGER_REST.y, 0, 0.05)],
    ["is not in the zone", (w) => w.putBall(BALL, 1.5, 3)],
    ["is another one", (w) => w.putBall(BALL + 1, PLUNGER_REST.x, PLUNGER_REST.y)],
    ["is not there", () => {}],
  ])("does nothing when the ball %s", (_, put) => {
    const world = new SpyWorld();
    put(world);
    const plunger = new PlungerController(world);
    expect(plunger.launchFull(BALL)).toBe(false);
    expect(world.calls).toEqual([]);
    expect(plunger.getSelfLaunchCount()).toBe(0);
  });

  it("leaves a charge that the player has begun as it is", () => {
    const { world, plunger } = rig();
    const twin = rig();
    for (const p of [plunger, twin.plunger]) {
      p.onPressEdge();
      for (let i = 0; i < 30; i++) p.update();
    }
    const charge = plunger.getCharge();
    expect(plunger.launchFull(BALL)).toBe(true);
    expect(plunger.getPhase()).toBe("charging");
    expect(plunger.getCharge()).toBe(charge);
    for (const p of [plunger, twin.plunger]) {
      p.update();
      p.onReleaseEdge(BALL);
    }
    expect(world.calls.slice(1)).toEqual(twin.world.calls);
    expect(plunger.getLastReleaseCharge()).toBe(twin.plunger.getLastReleaseCharge());
  });
});
