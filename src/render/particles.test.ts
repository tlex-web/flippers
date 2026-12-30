import { describe, it, expect, vi } from "vitest";

import { deriveKickFace } from "../game/reactive-elements";
import { BALL_RADIUS_M, FIXED_DT } from "../physics/constants";
import { resolve, type ResolvedElement } from "../table/resolve";
import { TABLE_SPEC, type Bar } from "../table/spec";
import {
  BUMPER_SPARK_LIFE_MAX,
  BUMPER_SPARK_LIFE_MIN,
  BUMPER_SPARK_SPEED_MAX,
  BUMPER_SPARK_SPEED_MIN,
  EffectsTracker,
  SLING_SPARK_LIFE_MAX,
  SLING_SPARK_LIFE_MIN,
  SLING_SPARK_SPEED_MAX,
  SLING_SPARK_SPEED_MIN,
} from "./effects";
import { orbitGlowCenter } from "./lamps";
import {
  GLINT_INLANE,
  GLINT_LIFE_STEPS,
  GLINT_ORBIT,
  GLINT_ROLLOVER,
  GLINT_SKILL,
  GLINT_TARGET,
  MOTE_INLANE,
  MOTE_ORBIT,
  MOTE_RADIUS_M,
  MOTE_ROLLOVER,
  MOTE_SKILL,
  MOTE_SPEED_MAX,
  MOTE_SPEED_MIN,
  MOTE_TARGET,
  PARTICLE_CAPACITY,
  PARTICLE_DRAG_PER_S,
  PARTICLE_GRAVITY,
  ParticlePool,
  RING,
  RING_BALL,
  RING_JACKPOT,
  RING_SAUCER,
  SPARK_BUMPER,
  SPARK_SAVE,
  SPARK_SLING,
  SPARK_JACKPOT,
  SPARK_SAUCER,
  SPARK_TARGET,
} from "./particles";

// Heavy suite: the 5 s default timeout is too tight under load (07-01, laptop on battery).
vi.setConfig({ testTimeout: 30_000 });

/**
 * PLSH-02 / D-19 (plan 06-12 Task 2): the impact particle pool, the bumper and
 * slingshot emitters and the photosensitivity footprint (T-6-25..27).
 *
 * Plan 06-13 Task 2 adds the reward half: sensor and skill-shot glints with
 * their motes, and the kickback save sparks off the post.
 *
 * The pool is a fixed 160-slot struct of typed arrays on the fixed-step clock
 * with its own seeded stream; the emitters live in the EffectsTracker and are
 * driven here over the resolved TABLE_SPEC so the geometry is the real table's.
 */

/** Float32 storage tolerance for values written from doubles. */
const F32 = 1e-5;
const DEG = Math.PI / 180;

const ELEMENTS: readonly ResolvedElement[] = resolve(TABLE_SPEC);

function bumper(id: number): { cx: number; cy: number; r: number } {
  const c = ELEMENTS.find((el) => el.id === id)?.circle;
  if (!c) throw new Error(`bumper ${id} missing`);
  return { cx: c.center.x, cy: c.center.y, r: c.radius };
}

function slingFace(id: number): { nx: number; ny: number } {
  const el = ELEMENTS.find((e) => e.id === id);
  const face = el ? deriveKickFace(el) : null;
  if (!face) throw new Error(`sling ${id} has no kick face`);
  return { nx: face.nx, ny: face.ny };
}

/** Point at half the arc length of element `id`'s path (computed here, independently). */
function sensorMid(id: number): { x: number; y: number } {
  const v = ELEMENTS.find((e) => e.id === id)?.vertices ?? [];
  const pts = v.map((p) => ({ x: p.x, y: p.y }));
  if (pts.length < 2) throw new Error(`sensor ${id} has no path`);
  const lens: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as { x: number; y: number };
    const b = pts[i] as { x: number; y: number };
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    lens.push(l);
    total += l;
  }
  let left = total / 2;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as { x: number; y: number };
    const b = pts[i] as { x: number; y: number };
    const l = lens[i - 1] ?? 0;
    if (l > 0 && left <= l) {
      const t = left / l;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    left -= l;
  }
  throw new Error(`sensor ${id}: midpoint not found`);
}

/** The ball-save post's bar (element 610, kind "post"). */
function postBar(): Bar {
  const bar = ELEMENTS.find((el) => el.kind === "post")?.bar;
  if (!bar) throw new Error("post missing");
  return bar;
}

/** Live slots of `kind`, by index. */
function liveOf(p: ParticlePool, kind: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < p.capacity; i++) {
    if (p.kind[i] === kind && (p.age[i] ?? 0) < (p.life[i] ?? 0)) out.push(i);
  }
  return out;
}

/** Angle in radians between (ax, ay) and (bx, by). */
function angleBetween(ax: number, ay: number, bx: number, by: number): number {
  const c = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by));
  return Math.acos(Math.max(-1, Math.min(1, c)));
}

/** A fixed-direction spark: spread 0, speed and life pinned. */
function emitFixed(p: ParticlePool, x: number, y: number, vx: number, vy: number, life: number) {
  const speed = Math.hypot(vx, vy);
  p.emitSpark(SPARK_BUMPER, x, y, vx / speed, vy / speed, 0, speed, speed, life, life);
}

describe("ParticlePool storage (T-6-27)", () => {
  it("after 10,000 emits every field array still has length 160 and aliveCount() <= 160", () => {
    const p = new ParticlePool();
    for (let i = 0; i < 10_000; i++) {
      if (i % 7 === 0) p.emitRing(RING, i * 0.001, 1, 0.1, 0.2);
      else p.emitSpark(SPARK_BUMPER, 0, 0, 0, -1, 1, 1.5, 3, 0.3, 0.45);
      if (i % 3 === 0) p.tick();
    }
    expect(p.capacity).toBe(PARTICLE_CAPACITY);
    for (const a of [p.x, p.y, p.px, p.py, p.vx, p.vy, p.age, p.life, p.size, p.kind]) {
      expect(a.length).toBe(160);
    }
    expect(p.aliveCount()).toBeLessThanOrEqual(160);
  });

  it("the 161st emit overwrites the oldest slot (slot 0)", () => {
    const p = new ParticlePool();
    for (let i = 0; i < 160; i++) p.emitSpark(SPARK_SLING, 0, 0, 1, 0, 0, 1, 1, 1, 1);
    expect(p.kind[0]).toBe(SPARK_SLING);
    p.emitRing(RING, 4.25, -3.5, 0.2, 0.3);
    expect(p.kind[0]).toBe(RING);
    expect(p.x[0]).toBeCloseTo(4.25, 5);
    expect(p.y[0]).toBeCloseTo(-3.5, 5);
    expect(p.kind[1]).toBe(SPARK_SLING);
    expect(p.aliveCount()).toBe(160);
  });

  it("two pools with the same seed fed the same emit/tick sequence hold identical arrays", () => {
    const run = (): ParticlePool => {
      const p = new ParticlePool(PARTICLE_CAPACITY, 0x1234);
      for (let i = 0; i < 400; i++) {
        p.emitSpark(
          i % 2 ? SPARK_BUMPER : SPARK_SLING,
          i * 0.01,
          2,
          0.6,
          -0.8,
          1.2,
          1.5,
          3,
          0.3,
          0.45,
        );
        if (i % 5 === 0) p.emitRing(RING, 1, 1, 0.15, 0.2);
        p.tick();
      }
      return p;
    };
    const a = run();
    const b = run();
    for (const k of ["x", "y", "px", "py", "vx", "vy", "age", "life", "size", "kind"] as const) {
      expect(Array.from(a[k])).toEqual(Array.from(b[k]));
    }
  });
});

describe("ParticlePool tick (step clock)", () => {
  it("a spark with v = (2, 0) has v = (2 * (1 - 4/120), 2/120) after one tick and px/py equal its previous x/y", () => {
    expect(FIXED_DT).toBe(1 / 120);
    expect(PARTICLE_DRAG_PER_S).toBe(4);
    expect(PARTICLE_GRAVITY).toBe(2);
    const p = new ParticlePool();
    emitFixed(p, 0.5, 1.5, 2, 0, 0.4);
    expect(p.px[0]).toBe(p.x[0]);
    expect(p.py[0]).toBe(p.y[0]);
    const x0 = p.x[0];
    const y0 = p.y[0];
    p.tick();
    expect(p.vx[0]).toBeCloseTo(2 * (1 - 4 / 120), 5);
    expect(p.vy[0]).toBeCloseTo(2 / 120, 6);
    expect(p.px[0]).toBe(x0);
    expect(p.py[0]).toBe(y0);
    expect(p.x[0]).toBeCloseTo(0.5 + 2 * (1 - 4 / 120) * FIXED_DT, 5);
    expect(p.y[0]).toBeCloseTo(1.5 + (2 / 120) * FIXED_DT, 6);
  });

  it("a slot is dead once age >= life, and a dead slot no longer moves", () => {
    const p = new ParticlePool();
    emitFixed(p, 0, 0, 1, 0, 5 * FIXED_DT);
    let ticks = 0;
    while (p.aliveCount() > 0 && ticks < 100) {
      p.tick();
      ticks++;
    }
    expect(ticks).toBeGreaterThanOrEqual(5);
    expect(ticks).toBeLessThanOrEqual(6);
    expect(p.age[0]).toBeGreaterThanOrEqual(p.life[0] ?? Infinity);
    const x = p.x[0];
    const age = p.age[0];
    p.tick();
    expect(p.x[0]).toBe(x);
    expect(p.age[0]).toBe(age);
  });

  it("a ring never moves; it only ages", () => {
    const p = new ParticlePool();
    p.emitRing(RING, 1.25, 2.5, 0.2, 24 * FIXED_DT);
    for (let i = 0; i < 10; i++) p.tick();
    expect(p.x[0]).toBeCloseTo(1.25, 6);
    expect(p.y[0]).toBeCloseTo(2.5, 6);
    expect(p.px[0]).toBe(p.x[0]);
    expect(p.py[0]).toBe(p.y[0]);
    expect(p.vx[0]).toBe(0);
    expect(p.vy[0]).toBe(0);
    expect(p.size[0]).toBeCloseTo(0.2, 6);
    expect(p.age[0]).toBeCloseTo(10 * FIXED_DT, 5);
  });
});

describe("EffectsTracker emitters (PLSH-02, D-19)", () => {
  it("a bumper hit emits round(12 + 4s) sparks (12 at s = 0, 16 at s = 1) and exactly one ring at the center with radius R", () => {
    const b = bumper(202);
    for (const [s, n] of [
      [0, 12],
      [1, 16],
    ] as const) {
      const fx = new EffectsTracker(ELEMENTS);
      fx.onKick("bumper", 202, s, b.cx + b.r, b.cy);
      expect(liveOf(fx.particles, SPARK_BUMPER)).toHaveLength(n);
      const rings = liveOf(fx.particles, RING);
      expect(rings).toHaveLength(1);
      const i = rings[0] ?? -1;
      expect(fx.particles.x[i]).toBeCloseTo(b.cx, 5);
      expect(fx.particles.y[i]).toBeCloseTo(b.cy, 5);
      expect(fx.particles.size[i]).toBeCloseTo(b.r, 5);
      expect(fx.particles.life[i]).toBeCloseTo(24 * FIXED_DT, 5);
    }
  });

  it("a slingshot kick emits round(6 + 4s) sparks (6 at s = 0, 10 at s = 1) and no ring", () => {
    for (const [s, n] of [
      [0, 6],
      [1, 10],
    ] as const) {
      const fx = new EffectsTracker(ELEMENTS);
      fx.onKick("slingshot", 300, s, 1, 6);
      expect(liveOf(fx.particles, SPARK_SLING)).toHaveLength(n);
      expect(liveOf(fx.particles, RING)).toHaveLength(0);
    }
  });

  it("every bumper spark spawns on the rim facing the contact, flies within 80 degrees of the outward normal, with speed and life in range", () => {
    const b = bumper(202);
    const fx = new EffectsTracker(ELEMENTS);
    const p = fx.particles;
    for (let k = 0; k < 9; k++) {
      const th = (k / 9) * 2 * Math.PI;
      const nx = Math.cos(th);
      const ny = Math.sin(th);
      fx.onKick("bumper", 202, 1, b.cx + b.r * nx, b.cy + b.r * ny);
      const sparks = liveOf(p, SPARK_BUMPER).filter((i) => p.age[i] === 0);
      expect(sparks).toHaveLength(16);
      for (const i of sparks) {
        expect(p.x[i]).toBeCloseTo(b.cx + b.r * nx, 5);
        expect(p.y[i]).toBeCloseTo(b.cy + b.r * ny, 5);
        const vx = p.vx[i] ?? 0;
        const vy = p.vy[i] ?? 0;
        expect(angleBetween(vx, vy, nx, ny)).toBeLessThanOrEqual(80 * DEG + F32);
        const speed = Math.hypot(vx, vy);
        expect(speed).toBeGreaterThanOrEqual(BUMPER_SPARK_SPEED_MIN - F32);
        expect(speed).toBeLessThanOrEqual(BUMPER_SPARK_SPEED_MAX + F32);
        expect(p.life[i]).toBeGreaterThanOrEqual(BUMPER_SPARK_LIFE_MIN - F32);
        expect(p.life[i]).toBeLessThanOrEqual(BUMPER_SPARK_LIFE_MAX + F32);
      }
      for (let t = 0; t < 60; t++) fx.tick();
    }
  });

  it("every sling spark spawns at the contact point and flies within 35 degrees of the face normal, with speed and life in range", () => {
    for (const id of [300, 301]) {
      const n = slingFace(id);
      const fx = new EffectsTracker(ELEMENTS);
      const p = fx.particles;
      for (let k = 0; k < 20; k++) fx.onKick("slingshot", id, k / 19, 1.5, 6.25);
      const sparks = liveOf(p, SPARK_SLING);
      expect(sparks.length).toBeGreaterThan(100);
      for (const i of sparks) {
        expect(p.x[i]).toBeCloseTo(1.5, 5);
        expect(p.y[i]).toBeCloseTo(6.25, 5);
        const vx = p.vx[i] ?? 0;
        const vy = p.vy[i] ?? 0;
        expect(angleBetween(vx, vy, n.nx, n.ny)).toBeLessThanOrEqual(35 * DEG + F32);
        const speed = Math.hypot(vx, vy);
        expect(speed).toBeGreaterThanOrEqual(SLING_SPARK_SPEED_MIN - F32);
        expect(speed).toBeLessThanOrEqual(SLING_SPARK_SPEED_MAX + F32);
        expect(p.life[i]).toBeGreaterThanOrEqual(SLING_SPARK_LIFE_MIN - F32);
        expect(p.life[i]).toBeLessThanOrEqual(SLING_SPARK_LIFE_MAX + F32);
      }
    }
  });

  it("a dropped target throws round(5 + 3s) sparks of its own kind from the contact point, within 35 degrees of straight right (09-14)", () => {
    for (const [s, n] of [
      [0, 5],
      [0.5, 7],
      [1, 8],
    ] as const) {
      const fx = new EffectsTracker(ELEMENTS);
      const p = fx.particles;
      fx.onTarget(721, s, 0.07, 2.5);
      const sparks = liveOf(p, SPARK_TARGET);
      expect(sparks).toHaveLength(n);
      expect(p.aliveCount()).toBe(n); // no sling sparks, no ring
      for (const i of sparks) {
        expect(p.x[i]).toBeCloseTo(0.07, 5);
        expect(p.y[i]).toBeCloseTo(2.5, 5);
        const vx = p.vx[i] ?? 0;
        const vy = p.vy[i] ?? 0;
        expect(angleBetween(vx, vy, 1, 0)).toBeLessThanOrEqual(35 * DEG + F32);
        const speed = Math.hypot(vx, vy);
        expect(speed).toBeGreaterThanOrEqual(SLING_SPARK_SPEED_MIN - F32);
        expect(speed).toBeLessThanOrEqual(SLING_SPARK_SPEED_MAX + F32);
        expect(p.life[i]).toBeGreaterThanOrEqual(SLING_SPARK_LIFE_MIN - F32);
        expect(p.life[i]).toBeLessThanOrEqual(SLING_SPARK_LIFE_MAX + F32);
      }
      // They fly like every other spark: drag and gravity, not a mote's straight line.
      const i = sparks[0] ?? -1;
      const vx0 = p.vx[i] ?? NaN;
      fx.tick();
      expect(p.vx[i]).toBeCloseTo(vx0 * (1 - PARTICLE_DRAG_PER_S * FIXED_DT), 5);
      expect(p.x[i]).toBeGreaterThan(0.07);
    }
  });

  it("onTarget with any other id or a contact point that is no number emits nothing (09-14)", () => {
    const fx = new EffectsTracker(ELEMENTS);
    const trauma = vi.spyOn(fx.shake, "addTrauma");
    for (const id of [-1, 1.5, 160, 300, 730, 99_999, NaN]) fx.onTarget(id, 1, 0.07, 2.5);
    expect(trauma).not.toHaveBeenCalled();
    fx.onTarget(721, 1, NaN, 2.5);
    expect(fx.particles.aliveCount()).toBe(0);
    // And a sling's burst never comes from a target.
    fx.onKick("slingshot", 721, 1, 0.07, 2.5);
    expect(fx.particles.aliveCount()).toBe(0);
  });

  it("an unknown id or a non-bumper id emits nothing (the shake still takes the trauma)", () => {
    const fx = new EffectsTracker(ELEMENTS);
    fx.onKick("bumper", 99_999, 1, 0, 0);
    fx.onKick("bumper", -1, 1, 0, 0);
    fx.onKick("bumper", 300, 1, 0, 0);
    fx.onKick("slingshot", 202, 1, 0, 0);
    expect(fx.particles.aliveCount()).toBe(0);
  });
});

describe("particle footprint (T-6-25, photosensitive safety)", () => {
  it("across 1,000 seeded bumper bursts no spark travels farther than 0.63 m from its spawn and no ring radius exceeds 2.0R", () => {
    const b = bumper(202);
    const fx = new EffectsTracker(ELEMENTS);
    const p = fx.particles;
    const sx = new Float64Array(p.capacity);
    const sy = new Float64Array(p.capacity);
    let maxTravel = 0;
    let maxRing = 0;
    let sparks = 0;
    for (let k = 0; k < 1000; k++) {
      const th = (k / 1000) * 2 * Math.PI;
      fx.onKick("bumper", 202, 1, b.cx + b.r * Math.cos(th), b.cy + b.r * Math.sin(th));
      for (let i = 0; i < p.capacity; i++) {
        if (p.kind[i] === SPARK_BUMPER && p.age[i] === 0 && (p.life[i] ?? 0) > 0) {
          sx[i] = p.x[i] ?? 0;
          sy[i] = p.y[i] ?? 0;
          sparks++;
        }
      }
      for (let t = 0; t < 200 && p.aliveCount() > 0; t++) {
        for (let i = 0; i < p.capacity; i++) {
          const age = p.age[i] ?? 0;
          const life = p.life[i] ?? 0;
          if (!(age < life)) continue;
          if (p.kind[i] === RING) {
            maxRing = Math.max(maxRing, (p.size[i] ?? 0) * (1 + age / life));
          } else {
            maxTravel = Math.max(
              maxTravel,
              Math.hypot((p.x[i] ?? 0) - (sx[i] ?? 0), (p.y[i] ?? 0) - (sy[i] ?? 0)),
            );
          }
        }
        fx.tick();
        // The position a slot reaches on its last live tick counts too.
        for (let i = 0; i < p.capacity; i++) {
          if (p.kind[i] !== SPARK_BUMPER || (p.life[i] ?? 0) <= 0) continue;
          maxTravel = Math.max(
            maxTravel,
            Math.hypot((p.x[i] ?? 0) - (sx[i] ?? 0), (p.y[i] ?? 0) - (sy[i] ?? 0)),
          );
        }
      }
      expect(p.aliveCount()).toBe(0);
    }
    expect(sparks).toBe(16_000);
    expect(maxTravel).toBeLessThanOrEqual(0.63);
    expect(maxRing).toBeLessThanOrEqual(2 * b.r);
  });
});

describe("EffectsTracker reward and save emitters (06-13, D-19)", () => {
  /** Assert one glint of `glint` and 3 or 4 motes of `mote` at (x, y), and nothing else live. */
  function expectReward(p: ParticlePool, glint: number, mote: number, x: number, y: number): void {
    const glints = liveOf(p, glint);
    expect(glints).toHaveLength(1);
    const motes = liveOf(p, mote);
    expect(motes.length).toBeGreaterThanOrEqual(3);
    expect(motes.length).toBeLessThanOrEqual(4);
    expect(p.aliveCount()).toBe(1 + motes.length);
    for (const i of [...glints, ...motes]) {
      expect(p.x[i]).toBeCloseTo(x, 5);
      expect(p.y[i]).toBeCloseTo(y, 5);
    }
  }

  it("onSensor(rollover, 401) emits exactly one GLINT_ROLLOVER at rollover 401's midpoint and 3 or 4 MOTE_ROLLOVER there", () => {
    const fx = new EffectsTracker(ELEMENTS);
    fx.onSensor("rollover", 401);
    const m = sensorMid(401);
    expectReward(fx.particles, GLINT_ROLLOVER, MOTE_ROLLOVER, m.x, m.y);
  });

  it("onSensor(lane, 500) emits one GLINT_INLANE and 3 or 4 MOTE_INLANE at inlane 500's midpoint", () => {
    const fx = new EffectsTracker(ELEMENTS);
    fx.onSensor("lane", 500);
    const m = sensorMid(500);
    expectReward(fx.particles, GLINT_INLANE, MOTE_INLANE, m.x, m.y);
  });

  it.each([740, 741])(
    "onOrbit(%i) emits one GLINT_ORBIT and 3 or 4 MOTE_ORBIT in the glow of that lane's arrow, and no shake (09-10)",
    (id) => {
      const fx = new EffectsTracker(ELEMENTS);
      const trauma = vi.spyOn(fx.shake, "addTrauma");
      const kick = vi.spyOn(fx.shake, "kick");
      fx.onOrbit(id);
      const el = ELEMENTS.find((e) => e.id === id);
      const at = el && orbitGlowCenter(el);
      if (!at) throw new Error(`no arrow for ${id}`);
      expectReward(fx.particles, GLINT_ORBIT, MOTE_ORBIT, at.x, at.y);
      expect(trauma).not.toHaveBeenCalled();
      expect(kick).not.toHaveBeenCalled();
      const p = fx.particles;
      const motes = liveOf(p, MOTE_ORBIT);
      const y0 = motes.map((i) => p.y[i] ?? NaN);
      fx.tick();
      motes.forEach((i, k) => expect(p.y[i]).toBeLessThan(y0[k] ?? NaN));
    },
  );

  it("a cleared bank emits one GLINT_TARGET and 3 MOTE_TARGET at x 0.12 in front of each slot, and no shake (09-15)", () => {
    const fx = new EffectsTracker(ELEMENTS);
    const trauma = vi.spyOn(fx.shake, "addTrauma");
    const kick = vi.spyOn(fx.shake, "kick");
    fx.onBankClear();
    const p = fx.particles;
    const glints = liveOf(p, GLINT_TARGET);
    const motes = liveOf(p, MOTE_TARGET);
    expect([glints.length, motes.length, p.aliveCount()]).toEqual([3, 9, 12]);
    for (const i of [...glints, ...motes]) expect(p.x[i]).toBeCloseTo(0.12, 5);
    // The middles of the three slots: 0.2 m tall, 0.23 m apart, the first one from y 2.18.
    const middles = [2.28, 2.51, 2.74];
    glints.forEach((i, k) => expect(p.y[i]).toBeCloseTo(middles[k] ?? NaN, 5));
    // The motes of a slot stand one above the other, clear of each other, within its height.
    motes.forEach((i, k) => {
      const y = (middles[Math.floor(k / 3)] ?? NaN) + ((k % 3) - 1) * 0.07;
      expect(p.y[i]).toBeCloseTo(y, 5);
    });
    expect(0.07).toBeGreaterThan(2 * MOTE_RADIUS_M);
    expect(trauma).not.toHaveBeenCalled();
    expect(kick).not.toHaveBeenCalled();
    const y0 = motes.map((i) => p.y[i] ?? NaN);
    fx.tick();
    motes.forEach((i, k) => expect(p.y[i]).toBeLessThan(y0[k] ?? NaN));
  });

  it("a table without a bank has nothing to light when it is told of a clear (09-15)", () => {
    const fx = new EffectsTracker(ELEMENTS.filter((el) => el.kind !== "target"));
    fx.onBankClear();
    expect(fx.particles.aliveCount()).toBe(0);
  });

  it("a ball given up leaves one ring of its own kind where it was, from the ball's radius for 24 steps, and no shake (09-15, D-33)", () => {
    const fx = new EffectsTracker(ELEMENTS);
    const trauma = vi.spyOn(fx.shake, "addTrauma");
    const kick = vi.spyOn(fx.shake, "kick");
    fx.onGiveUp(1.45, 4.2);
    const p = fx.particles;
    const [i = -1] = liveOf(p, RING_BALL);
    expect(p.aliveCount()).toBe(1);
    expect(p.x[i]).toBeCloseTo(1.45, 5);
    expect(p.y[i]).toBeCloseTo(4.2, 5);
    expect(p.size[i]).toBeCloseTo(BALL_RADIUS_M, 6);
    for (let t = 0; t < 23; t++) fx.tick();
    expect(p.aliveCount()).toBe(1);
    expect(p.x[i]).toBeCloseTo(1.45, 5);
    fx.tick();
    expect(p.aliveCount()).toBe(0);
    expect(trauma).not.toHaveBeenCalled();
    expect(kick).not.toHaveBeenCalled();
  });

  it("a ball given up at a place that is no number leaves no ring (09-15)", () => {
    const fx = new EffectsTracker(ELEMENTS);
    fx.onGiveUp(NaN, 4.2);
    fx.onGiveUp(1.45, Infinity);
    expect(fx.particles.aliveCount()).toBe(0);
  });

  /** The saucer's cup, as resolved. */
  const CUP = ELEMENTS.find((el) => el.kind === "saucer")?.circle?.center ?? { x: NaN, y: NaN };

  it("a catch in the saucer leaves one ring around the cup, from 0.18 m for 24 steps, and nothing else (09-19, 10 D-32)", () => {
    const fx = new EffectsTracker(ELEMENTS);
    fx.onSaucerCatch();
    const p = fx.particles;
    const [i = -1] = liveOf(p, RING_SAUCER);
    expect(p.aliveCount()).toBe(1);
    expect(p.x[i]).toBeCloseTo(CUP.x, 5);
    expect(p.y[i]).toBeCloseTo(CUP.y, 5);
    expect(p.size[i]).toBeCloseTo(1.8 * BALL_RADIUS_M, 6);
    for (let t = 0; t < 23; t++) fx.tick();
    expect(p.aliveCount()).toBe(1);
    fx.tick();
    expect(p.aliveCount()).toBe(0);
  });

  it("an eject throws 6 sparks of its own kind off the left edge of the hole, within 35 degrees of straight left (09-19)", () => {
    const fx = new EffectsTracker(ELEMENTS);
    fx.onSaucerEject();
    const p = fx.particles;
    const sparks = liveOf(p, SPARK_SAUCER);
    expect([sparks.length, p.aliveCount()]).toEqual([6, 6]);
    for (const i of sparks) {
      expect(p.x[i]).toBeCloseTo(CUP.x - 1.25 * BALL_RADIUS_M, 5);
      expect(p.y[i]).toBeCloseTo(CUP.y, 5);
      const off = Math.atan2(p.vy[i] ?? NaN, -(p.vx[i] ?? NaN));
      expect(Math.abs(off)).toBeLessThanOrEqual((35 * Math.PI) / 180 + 1e-6);
    }
    // They fly: a kind that `tick()` does not know would stand still.
    fx.tick();
    for (const i of sparks) expect(p.x[i]).toBeLessThan(CUP.x - 1.25 * BALL_RADIUS_M);
  });

  it("the ring and the sparks go with the cup, and a table without one shows nothing (09-19)", () => {
    const moved = resolve(
      TABLE_SPEC.map((el) => (el.kind === "saucer" ? { ...el, center: { x: 1.2, y: 4.35 } } : el)),
    );
    const there = new EffectsTracker(moved);
    there.onSaucerCatch();
    there.onSaucerEject();
    there.onJackpot(750);
    for (const i of [
      ...liveOf(there.particles, RING_SAUCER),
      ...liveOf(there.particles, SPARK_SAUCER),
      ...liveOf(there.particles, RING_JACKPOT),
    ])
      expect(there.particles.y[i]).toBeCloseTo(4.35, 5);
    for (const i of liveOf(there.particles, SPARK_JACKPOT)) {
      const { x, y } = there.particles;
      expect(Math.hypot((x[i] ?? NaN) - 1.2, (y[i] ?? NaN) - 4.35)).toBeCloseTo(0.4, 5);
    }
    const none = new EffectsTracker(ELEMENTS.filter((el) => el.kind !== "saucer"));
    const trauma = vi.spyOn(none.shake, "addTrauma");
    none.onSaucerCatch();
    none.onSaucerEject();
    none.onJackpot(750);
    expect(none.particles.aliveCount()).toBe(0);
    expect(trauma).not.toHaveBeenCalled();
  });

  /** The middle of the arrow's glow of orbit line `id`. */
  const arrow = (id: number): { x: number; y: number } => {
    const el = ELEMENTS.find((e) => e.id === id);
    return (el && orbitGlowCenter(el)) ?? { x: NaN, y: NaN };
  };
  const EVERY_60 = [0, 60, 120, 180, 240, 300];
  const INTO_THE_TABLE = [15, 45, 75, 105, 135, 165];

  it.each([
    // The numbers of 12-UI-SPEC, "Payoff of a Jackpot". The slots as in the test of a cleared bank.
    ["the saucer", 750, CUP, 0.3, 0.4, EVERY_60],
    ["the left orbit", 740, arrow(740), 0.18, 0.22, EVERY_60],
    ["the right orbit", 741, arrow(741), 0.18, 0.22, EVERY_60],
    ["the upper target", 720, { x: 0.2, y: 2.28 }, 0.18, 0.1, INTO_THE_TABLE],
    ["the middle target", 721, { x: 0.2, y: 2.51 }, 0.18, 0.1, INTO_THE_TABLE],
    ["the lower target", 722, { x: 0.2, y: 2.74 }, 0.18, 0.1, INTO_THE_TABLE],
  ])(
    "a jackpot at %s throws one ring there for 48 steps and two sparks in each of six directions, and no shake (12-03, 12 D-29)",
    (_, id, at, ringM, fromM, degrees) => {
      const fx = new EffectsTracker(ELEMENTS);
      const trauma = vi.spyOn(fx.shake, "addTrauma");
      const kick = vi.spyOn(fx.shake, "kick");
      const speeds: number[] = [];
      // Many, so that the draws reach the ends of their ranges.
      for (let n = 0; n < 200; n++) {
        const p = fx.particles;
        fx.onJackpot(id);
        const [ring = -1, ...rings] = liveOf(p, RING_JACKPOT);
        const sparks = liveOf(p, SPARK_JACKPOT);
        expect([rings.length, sparks.length, p.aliveCount()]).toEqual([0, 12, 13]);
        expect([p.x[ring], p.y[ring], p.size[ring]]).toEqual([
          expect.closeTo(at.x, 5),
          expect.closeTo(at.y, 5),
          expect.closeTo(ringM, 6),
        ]);
        const seen: number[] = [];
        for (const i of sparks) {
          const [ox, oy] = [(p.x[i] ?? NaN) - at.x, (p.y[i] ?? NaN) - at.y];
          expect(Math.hypot(ox, oy)).toBeCloseTo(fromM, 5);
          // From straight up, clockwise.
          seen.push(Math.round((Math.atan2(ox, -oy) * 180) / Math.PI + 360) % 360);
          const [vx, vy] = [p.vx[i] ?? NaN, p.vy[i] ?? NaN];
          expect(angleBetween(vx, vy, ox, oy)).toBeLessThanOrEqual(20 * DEG + 1e-4);
          speeds.push(Math.hypot(vx, vy));
          expect(p.life[i]).toBeGreaterThanOrEqual(0.3 - 1e-6);
          expect(p.life[i]).toBeLessThanOrEqual(0.45 + 1e-6);
          // None starts over the cup.
          const fromCup = Math.hypot((p.x[i] ?? NaN) - CUP.x, (p.y[i] ?? NaN) - CUP.y);
          expect(fromCup).toBeGreaterThan(1.25 * BALL_RADIUS_M);
        }
        expect(seen.sort((a, b) => a - b)).toEqual(degrees.flatMap((d) => [d, d]));
        for (let k = 0; k < 47; k++) fx.tick();
        expect(liveOf(p, RING_JACKPOT)).toEqual([ring]);
        fx.tick();
        expect(liveOf(p, RING_JACKPOT)).toEqual([]);
        // The longest spark lives 54 steps.
        for (let k = 48; k < 55; k++) fx.tick();
        expect(p.aliveCount()).toBe(0);
      }
      expect(Math.min(...speeds)).toBeGreaterThanOrEqual(1.5 - 1e-5);
      expect(Math.min(...speeds)).toBeLessThan(1.6);
      expect(Math.max(...speeds)).toBeLessThanOrEqual(3 + 1e-5);
      expect(Math.max(...speeds)).toBeGreaterThan(2.9);
      expect(trauma).not.toHaveBeenCalled();
      expect(kick).not.toHaveBeenCalled();
    },
  );

  it("the sparks of a jackpot fly away from its shot", () => {
    const fx = new EffectsTracker(ELEMENTS);
    fx.onJackpot(750);
    const p = fx.particles;
    fx.tick();
    for (const i of liveOf(p, SPARK_JACKPOT)) {
      const out = Math.hypot((p.x[i] ?? NaN) - CUP.x, (p.y[i] ?? NaN) - CUP.y);
      expect(out).toBeGreaterThan(0.405);
    }
  });

  it("two jackpots on one step throw two rings at two places and 24 sparks, and all six fit the pool (12-03)", () => {
    const fx = new EffectsTracker(ELEMENTS);
    fx.onJackpot(741);
    fx.onJackpot(722);
    const p = fx.particles;
    const places = () => liveOf(p, RING_JACKPOT).map((i) => [p.x[i], p.y[i]]);
    expect(places()).toEqual([
      [expect.closeTo(arrow(741).x, 5), expect.closeTo(arrow(741).y, 5)],
      [expect.closeTo(0.2, 5), expect.closeTo(2.74, 5)],
    ]);
    expect(liveOf(p, SPARK_JACKPOT)).toHaveLength(24);
    for (const id of [740, 720, 721, 750]) fx.onJackpot(id);
    expect([places().length, liveOf(p, SPARK_JACKPOT).length]).toEqual([6, 72]);
  });

  it("the payoff goes with its part, and an id that is no main shot throws nothing (12-03, T-12-05)", () => {
    const moved = new EffectsTracker(
      ELEMENTS.map((el) =>
        el.kind === "target"
          ? { ...el, vertices: el.vertices.map(({ x, y }) => ({ x: x + 0.5, y: y + 1 })) }
          : el,
      ),
    );
    moved.onJackpot(720);
    const [ring = -1] = liveOf(moved.particles, RING_JACKPOT);
    expect(moved.particles.x[ring]).toBeCloseTo(0.7, 5);
    expect(moved.particles.y[ring]).toBeCloseTo(3.28, 5);

    const fx = new EffectsTracker(ELEMENTS);
    // A bumper, a sling, a rollover, an inlane, the spinner, and what is no id at all.
    for (const id of [200, 300, 400, 500, 730, 99_999, -1, 750.5, NaN, Infinity]) fx.onJackpot(id);
    expect(fx.particles.aliveCount()).toBe(0);
    for (const id of [750, 740, 741, 720, 721, 722]) {
      const without = new EffectsTracker(ELEMENTS.filter((el) => el.id !== id));
      without.onJackpot(id);
      expect(without.particles.aliveCount(), `without ${id}`).toBe(0);
    }
  });

  it("every ring of another kind keeps its 24 steps (12-03)", () => {
    const fx = new EffectsTracker(ELEMENTS);
    fx.onKick("bumper", 200, 1, bumper(200).cx, 0);
    fx.onGiveUp(1.45, 4.2);
    fx.onSaucerCatch();
    const rings = [RING, RING_BALL, RING_SAUCER].flatMap((kind) => liveOf(fx.particles, kind));
    expect(rings.map((i) => fx.particles.life[i])).toEqual(
      [24, 24, 24].map((steps) => expect.closeTo(steps * FIXED_DT, 6)),
    );
  });

  it("each reward has its own kind: no kind falls back to a rollover's (09-10)", () => {
    const fx = new EffectsTracker(ELEMENTS);
    fx.onOrbit(401); // a rollover, no orbit line
    fx.onSensor("rollover", 740); // an orbit line, no rollover
    fx.onSensor("lane", 401);
    fx.onSensor("spinner" as "lane", 401);
    fx.onSkillShot(740);
    for (const id of [-1, 1.5, 730, 99_999, NaN]) fx.onOrbit(id);
    expect(fx.particles.aliveCount()).toBe(0);
  });

  it("motes move up-table (vy < 0) at 0.15 to 0.30 m/s and keep that speed tick to tick", () => {
    const fx = new EffectsTracker(ELEMENTS);
    const p = fx.particles;
    for (let k = 0; k < 10; k++) {
      fx.onSensor("rollover", 400 + (k % 3));
      fx.onSensor("lane", 500 + (k % 2));
    }
    const motes = [...liveOf(p, MOTE_ROLLOVER), ...liveOf(p, MOTE_INLANE)];
    expect(motes.length).toBeGreaterThanOrEqual(60);
    const speed0 = motes.map((i) => Math.hypot(p.vx[i] ?? 0, p.vy[i] ?? 0));
    for (const s of speed0) {
      expect(s).toBeGreaterThanOrEqual(MOTE_SPEED_MIN - F32);
      expect(s).toBeLessThanOrEqual(MOTE_SPEED_MAX + F32);
    }
    for (let t = 0; t < 30; t++) {
      const y0 = motes.map((i) => p.y[i] ?? 0);
      fx.tick();
      motes.forEach((i, k) => {
        expect(p.vy[i] ?? 0).toBeLessThan(0);
        expect(Math.hypot(p.vx[i] ?? 0, p.vy[i] ?? 0)).toBeCloseTo(speed0[k] ?? 0, 6);
        expect(p.y[i] ?? 0).toBeLessThan(y0[k] ?? 0);
      });
    }
  });

  it("a glint never moves and dies after 42 steps", () => {
    expect(GLINT_LIFE_STEPS).toBe(42);
    const fx = new EffectsTracker(ELEMENTS);
    const p = fx.particles;
    fx.onSensor("rollover", 400);
    const i = liveOf(p, GLINT_ROLLOVER)[0] ?? -1;
    const x = p.x[i];
    const y = p.y[i];
    for (let t = 0; t < 41; t++) {
      fx.tick();
      expect(p.x[i]).toBe(x);
      expect(p.y[i]).toBe(y);
      expect(p.vx[i]).toBe(0);
      expect(p.vy[i]).toBe(0);
    }
    expect(liveOf(p, GLINT_ROLLOVER)).toHaveLength(1);
    fx.tick();
    expect(liveOf(p, GLINT_ROLLOVER)).toHaveLength(0);
  });

  it("onSkillShot(402) emits one GLINT_SKILL and 3 or 4 MOTE_SKILL at rollover 402's midpoint; an unknown or non-sensor lane emits nothing", () => {
    const fx = new EffectsTracker(ELEMENTS);
    fx.onSkillShot(402);
    const m = sensorMid(402);
    expectReward(fx.particles, GLINT_SKILL, MOTE_SKILL, m.x, m.y);

    const none = new EffectsTracker(ELEMENTS);
    none.onSkillShot(-1);
    none.onSkillShot(99_999);
    none.onSkillShot(202);
    expect(none.particles.aliveCount()).toBe(0);
  });

  it("onSave(kickback) emits exactly 10 SPARK_SAVE sparks spread evenly along the post's top edge, each within 80 degrees of straight up, with the impact speed and life", () => {
    const post = postBar();
    const fx = new EffectsTracker(ELEMENTS);
    const p = fx.particles;
    for (let k = 0; k < 12; k++) {
      fx.onSave("kickback");
      const sparks = liveOf(p, SPARK_SAVE).filter((i) => p.age[i] === 0);
      expect(sparks).toHaveLength(10);
      expect(p.aliveCount()).toBe(10);
      for (const [k, i] of sparks.entries()) {
        // From one end of the bar's flat top to the other.
        const along = (2 * k) / 9 - 1;
        expect(p.x[i]).toBeCloseTo(post.center.x + along * post.halfSpan, 5);
        expect(p.y[i]).toBeCloseTo(post.center.y - post.radius, 5);
        const vx = p.vx[i] ?? 0;
        const vy = p.vy[i] ?? 0;
        expect(angleBetween(vx, vy, 0, -1)).toBeLessThanOrEqual(80 * DEG + F32);
        const speed = Math.hypot(vx, vy);
        expect(speed).toBeGreaterThanOrEqual(BUMPER_SPARK_SPEED_MIN - F32);
        expect(speed).toBeLessThanOrEqual(BUMPER_SPARK_SPEED_MAX + F32);
        expect(p.life[i]).toBeGreaterThanOrEqual(BUMPER_SPARK_LIFE_MIN - F32);
        expect(p.life[i]).toBeLessThanOrEqual(BUMPER_SPARK_LIFE_MAX + F32);
      }
      for (let t = 0; t < 120; t++) fx.tick();
      expect(p.aliveCount()).toBe(0);
    }
  });

  it("onSave(backstop) and onSave(none) emit nothing", () => {
    const fx = new EffectsTracker(ELEMENTS);
    fx.onSave("backstop");
    fx.onSave("none");
    expect(fx.particles.aliveCount()).toBe(0);
  });
});
