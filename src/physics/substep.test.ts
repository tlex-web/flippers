import { describe, it, expect } from "vitest";

import {
  FIXED_DT,
  FLIPPER_LENGTH_M,
  FLIPPER_MAX_ANGULAR_SPEED,
  FLIPPER_UP_SPEED,
} from "./constants";
import { PlanckWorld } from "./planck-world";
import { PROOF_BOX_BALL_RADIUS_M, PROOF_BOX_WORLD } from "../table/spec";

/**
 * Unit proof of the D-01 adaptive angular sub-stepping law in `PlanckWorld.step()`
 * — the FLIP-04 rotational anti-tunnel MECHANISM (plan 02-04). It checks the count
 * N, not that N keeps a sweeping bat from passing through the ball. The control with
 * a bat that is already sweeping shows that, in
 * `src/harness/flipper-tunnel.test.ts`.
 *
 * Properties pinned:
 *   1. The sub-step count follows N = ceil(ω · L · dt / (0.5 · r)): N = 1 at rest,
 *      N = 2 at the feel-tuned FLIPPER_UP_SPEED (30 rad/s).
 *   2. N is bounded by the secondary cap (D-02): it never exceeds N_MAX (≈ 4)
 *      even under a hard motor drive (threat T-02-07 — frame-budget DoS).
 *   3. `{ subStepping: false }` forces N = 1 even at full flipper speed — the
 *      switch the FLIP-04 sub-stepping controls use.
 *   4. Collision events ACCUMULATE across sub-steps: a ball in contact during a
 *      sub-stepped (N ≥ 2) step still drains ≥ 1 event — the sub-step loop does
 *      not swallow post-solve events (threat T-02-08).
 *   5. The limit and the cap belong to one world and follow the smaller of its
 *      ball radius and its smallest live ball (threats T-07-11, T-08-10). A radius
 *      that is not a positive number is refused, by the world and by `addBall`.
 *
 * `PlanckWorld` is only CONSTRUCTED here (no `planck` symbol is imported — the
 * single-import invariant, D-05). `lastSubStepCount` is a concrete-class diagnostic
 * (deliberately NOT on the `PhysicsWorld` interface), so the variable is typed as
 * the concrete adapter, not the interface.
 */

// The D-01/D-02 law recomputed independently in the test so a regression in EITHER
// the FLIPPER_MAX_ANGULAR_SPEED constant or the adapter's formula is caught here.
function subStepsFor(omega: number, ballRadius: number = PROOF_BOX_BALL_RADIUS_M): number {
  return Math.max(1, Math.ceil((omega * FLIPPER_LENGTH_M * FIXED_DT) / (0.5 * ballRadius)));
}

/** Cap-derived bound on N (D-02). With the proof box's 0.2 m ball this is 4. */
const N_MAX = subStepsFor(FLIPPER_MAX_ANGULAR_SPEED);

/** Expected N at the feel-tuned raise speed (the D-01 formula → 2). */
const N_AT_UP_SPEED = subStepsFor(FLIPPER_UP_SPEED);

const LEFT_ID = 0;

/** Settle both flippers to a motor-0 rest so the pre-drive state is quiescent. */
function settleAtRest(world: PlanckWorld): void {
  world.setFlipperMotor(0, 0);
  world.setFlipperMotor(1, 0);
  for (let i = 0; i < 40; i++) world.step(FIXED_DT);
}

/**
 * Raise the left bat of every world at FLIPPER_UP_SPEED, stepping the worlds in
 * turn, and return each one's peak sub-step count.
 */
function peakSubStepsSideBySide(worlds: readonly PlanckWorld[]): number[] {
  for (const world of worlds) {
    settleAtRest(world);
    world.setFlipperMotor(LEFT_ID, -1);
    world.step(FIXED_DT);
    world.step(FIXED_DT);
    world.setFlipperMotor(LEFT_ID, +1);
  }
  const peaks = worlds.map(() => 0);
  for (let i = 0; i < 5; i++) {
    worlds.forEach((world, w) => {
      world.step(FIXED_DT);
      peaks[w] = Math.max(peaks[w] ?? 0, world.lastSubStepCount);
    });
  }
  return peaks;
}

describe("adaptive angular sub-stepping law (D-01) + cap (D-02) + off-switch", () => {
  it("the D-01/D-02 formula gives N=2 at up-speed and N_MAX=4 (numeric sanity)", () => {
    // Pin the numbers the phase reasons about, independent of the running engine:
    // ceil(30 · 0.5 · (1/120) / (0.5 · 0.2)) = 2; the cap (96 rad/s) bounds N ≤ 4.
    expect(N_AT_UP_SPEED).toBe(2);
    expect(N_MAX).toBe(4);
  });

  it("runs N = 1 sub-step when every flipper is at rest", () => {
    const world = new PlanckWorld(PROOF_BOX_WORLD);
    settleAtRest(world);
    // One more step from the quiescent state: ω ≈ 0 → N = 1.
    world.step(FIXED_DT);
    expect(world.lastSubStepCount).toBe(1);
  });

  it("runs N = 2 sub-steps when a flipper is driven to FLIPPER_UP_SPEED", () => {
    const world = new PlanckWorld(PROOF_BOX_WORLD);
    settleAtRest(world);

    // Nudge off the rest limit into mid-arc (a bat jammed on a joint limit reads
    // ω ≈ 0), then raise at FLIPPER_UP_SPEED and capture the PEAK sub-step count.
    world.setFlipperMotor(LEFT_ID, -1);
    world.step(FIXED_DT);
    world.step(FIXED_DT);

    world.setFlipperMotor(LEFT_ID, +1);
    let peak = 0;
    for (let i = 0; i < 5; i++) {
      world.step(FIXED_DT);
      peak = Math.max(peak, world.lastSubStepCount);
    }

    // At the feel-tuned raise speed the live joint speed drives N to exactly 2 —
    // the D-01 count that keeps the fast bat's per-sub-step tip arc < half a ball
    // radius (matches the recomputed formula above).
    expect(peak).toBe(2);
    expect(peak).toBe(N_AT_UP_SPEED);
  });

  it("bounds N to the D-02 cap (≤ N_MAX) under a hard, sustained motor drive", () => {
    const world = new PlanckWorld(PROOF_BOX_WORLD);

    // Drive BOTH flippers hard, alternating so they never jam on a limit (a bat
    // pinned against a limit reads ω ≈ 0 and would understate N). Assert the
    // secondary cap holds on EVERY step.
    let peak = 0;
    for (let i = 0; i < 60; i++) {
      const dir = i % 4 < 2 ? +1 : -1;
      world.setFlipperMotor(0, dir);
      world.setFlipperMotor(1, dir);
      world.step(FIXED_DT);
      peak = Math.max(peak, world.lastSubStepCount);
      expect(world.lastSubStepCount).toBeLessThanOrEqual(N_MAX);
    }
    // The mechanism actually engaged (sub-stepped at least once) — not a vacuous
    // "always 1" pass — while staying bounded.
    expect(peak).toBeGreaterThanOrEqual(2);
    expect(peak).toBeLessThanOrEqual(N_MAX);
  });

  it("forces N = 1 with { subStepping: false } even at full flipper speed", () => {
    const world = new PlanckWorld({ ...PROOF_BOX_WORLD, subStepping: false });

    let peak = 0;
    for (let i = 0; i < 30; i++) {
      const dir = i % 4 < 2 ? +1 : -1;
      world.setFlipperMotor(0, dir);
      world.setFlipperMotor(1, dir);
      world.step(FIXED_DT);
      peak = Math.max(peak, world.lastSubStepCount);
    }
    // Sub-stepping disabled: N is pinned to 1 regardless of ω. The FLIP-04 controls
    // rely on this; there it lets a sweeping bat pass through the ball.
    expect(peak).toBe(1);
  });

  it("accumulates collision events across a sub-stepped (N ≥ 2) contacting step", () => {
    const world = new PlanckWorld(PROOF_BOX_WORLD);
    world.setFlipperMotor(0, 0);
    world.setFlipperMotor(1, 0);

    // Ball resting on the floor (bottom at y = HEIGHT_M = 3) → a ball-wall contact
    // that fires a post-solve event every step while the ball is awake. It sits at
    // x = 1.5, clear of both flippers, so the ONLY contact is ball↔floor.
    world.addBall({ x: 1.5, y: 3 - PROOF_BOX_BALL_RADIUS_M });

    let totalEvents = 0;
    let contactingSubSteppedSteps = 0;
    for (let i = 0; i < 40; i++) {
      // Keep the LEFT bat sweeping (N = 2 on moving steps) while the ball contacts
      // the floor, so a contact and a sub-stepped step genuinely coincide.
      world.setFlipperMotor(LEFT_ID, i % 6 < 3 ? +1 : -1);
      world.step(FIXED_DT);
      const events = world.drainEvents();
      totalEvents += events.length;
      if (events.length > 0 && world.lastSubStepCount >= 2) {
        contactingSubSteppedSteps++;
      }
    }

    // Events survived the sub-step loop (not swallowed between sub-steps)...
    expect(totalEvents).toBeGreaterThanOrEqual(1);
    // ...and at least one of those events was drained on a genuinely sub-stepped
    // (N ≥ 2) step — proving cross-sub-step accumulation, not a lucky single-step.
    expect(contactingSubSteppedSteps).toBeGreaterThanOrEqual(1);
  });
});

describe("each world has its own ball radius and sub-step limit", () => {
  it("a 0.1 m world needs more sub-steps than a 0.2 m world alive at the same time", () => {
    // In both build orders: neither the first world nor the last may set the limit.
    const big = (): PlanckWorld => new PlanckWorld(PROOF_BOX_WORLD);
    const small = (): PlanckWorld => new PlanckWorld({ ...PROOF_BOX_WORLD, ballRadius: 0.1 });

    expect(subStepsFor(FLIPPER_UP_SPEED, 0.1)).toBe(3);
    expect(peakSubStepsSideBySide([big(), small()])).toEqual([N_AT_UP_SPEED, 3]);
    expect(peakSubStepsSideBySide([small(), big()])).toEqual([3, N_AT_UP_SPEED]);
  });

  it("the cap follows the radius too: a 0.05 m world may go past the 0.2 m world's cap", () => {
    const [small, big] = peakSubStepsSideBySide([
      new PlanckWorld({ ...PROOF_BOX_WORLD, ballRadius: 0.05 }),
      new PlanckWorld(PROOF_BOX_WORLD),
    ]);
    expect(small).toBeGreaterThan(N_MAX);
    expect(big).toBe(N_AT_UP_SPEED);
  });

  it("addBall without a radius gives a ball of the world's radius, and an explicit one still wins", () => {
    const world = new PlanckWorld({ ...PROOF_BOX_WORLD, ballRadius: 0.1 });
    expect(world.ballRadius).toBe(0.1);
    world.addBall({ x: 0.6, y: 0.5 });
    world.addBall({ x: 1.4, y: 0.5, radius: 0.15 });
    expect(world.getBalls().map((b) => b.radius)).toEqual([0.1, 0.15]);
  });

  it.each([0, -1, NaN, Infinity])("refuses a ball radius of %s", (ballRadius) => {
    const make = (): PlanckWorld => new PlanckWorld({ ...PROOF_BOX_WORLD, ballRadius });
    expect(make).toThrow(RangeError);
    expect(make).toThrow(String(ballRadius));
  });
});

describe("sub-steps follow the smallest live ball, and addBall checks its radius (07 IN-02)", () => {
  /** A 0.2 m world with one ball per radius, side by side above the bats. */
  function worldWithBalls(...radii: number[]): PlanckWorld {
    const world = new PlanckWorld(PROOF_BOX_WORLD);
    radii.forEach((radius, i) => world.addBall({ x: 0.5 + 0.5 * i, y: 0.3, radius }));
    return world;
  }

  it.each([0, -1, NaN, Infinity])(
    "addBall refuses a radius of %s before anything is added",
    (radius) => {
      const world = new PlanckWorld(PROOF_BOX_WORLD);
      const add = (): number => world.addBall({ x: 1, y: 0.5, radius });
      expect(add).toThrow(RangeError);
      expect(add).toThrow(String(radius));
      expect(world.getBalls()).toHaveLength(0);
      expect(world.addBall({ x: 1, y: 0.5 })).toBe(0);
    },
  );

  it("a small ball in a 0.2 m world raises the count, past the 0.2 m cap if it must", () => {
    expect(peakSubStepsSideBySide([worldWithBalls(0.1), worldWithBalls(0.2, 0.05)])).toEqual([
      subStepsFor(FLIPPER_UP_SPEED, 0.1),
      subStepsFor(FLIPPER_UP_SPEED, 0.05),
    ]);
    expect(subStepsFor(FLIPPER_UP_SPEED, 0.1)).toBe(3);
    expect(subStepsFor(FLIPPER_UP_SPEED, 0.05)).toBeGreaterThan(N_MAX);
  });

  it("the count goes back when the small ball is removed", () => {
    const world = worldWithBalls(0.1, 0.2);
    expect(peakSubStepsSideBySide([world])).toEqual([3]);
    world.removeBall(0);
    expect(peakSubStepsSideBySide([world])).toEqual([N_AT_UP_SPEED]);
  });

  it("two balls of the world's size, larger balls and an empty world use the world's own limit", () => {
    const worlds = [worldWithBalls(0.2, 0.2), worldWithBalls(0.24), worldWithBalls()];
    expect(peakSubStepsSideBySide(worlds)).toEqual([N_AT_UP_SPEED, N_AT_UP_SPEED, N_AT_UP_SPEED]);
  });
});
