import { describe, it, expect, vi } from "vitest";

import { BALL_RADIUS_M, FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { Vec2 } from "../physics/types";
import { FixedStepLoop } from "../sim/loop";
import { TABLE_SPEC, mirrorPath } from "../table/spec";
import type { TableSpec } from "../table/spec";
import { reportActivity } from "./activity";
import { BLIND_SPEC, dropDownInlane, withSensorSlings } from "./root-shot";

// Heavy simulation suite: about 450 short seeded runs, so this file alone gets
// 60 s: one test took 26 s on a throttled laptop on battery (07-01).
vi.setConfig({ testTimeout: 60_000 });

/**
 * BAT/SLING PINCH proof (04-REVIEW WR-03; protects FLIP-02 and ELEM-02 on the
 * real table). A ball fed down an inlane onto the resting bat, then flipped,
 * must leave no faster than the identical flip on the same table with the two
 * slingshots turned into sensors. Before 06.1 the raised bat came within 0.129 m of the
 * sling's lower corner, and a base or mid-bat flip could squeeze the ball
 * between them and fire it sideways at up to 2.6x the no-sling speed.
 *
 * Everything drives the REAL `PlanckWorld` through the production
 * `FixedStepLoop` (motor commands latched at the top of each fixed step via the
 * loop's pre-step hook, exactly like `main.ts`). No `Math.random`: every
 * scenario is a fixed inlane drop and a fixed flip step.
 *
 * The flip is fired on EVERY fixed step k in K_MIN..K_MAX. The pinch lives in
 * windows a few steps wide: sampling every 3rd step under-reports it (13.1 /
 * 17.9 m/s measured against 22.6 / 27.9 m/s on the every-step sweep).
 *
 * The control keeps both slings as sensors instead of leaving them out. Removing
 * elements changes the order in which Planck solves simultaneous contacts, and
 * the two tables then see two different shots.
 *
 * Teeth: two RED controls per bat. (1) The pre-fix sling, rebuilt locally,
 * must still pinch, so the ratio check can see a pinch at all. (2) A walled-off
 * inlane must pass the ratio check (every flip is near 0, so every ratio is
 * small) yet fail liveness, so the GREEN cases cannot pass merely because the
 * probe went blind and the drop never reached the bat (06.1-REVIEW WR-02).
 */

/**
 * HEAD 5a412cf's left sling (pre-06.1), kept here so the RED control never
 * loses its teeth. The fixed sling sits 0.35 m further up-table.
 */
const OLD_LEFT_SLING: readonly Vec2[] = [
  { x: 0.86, y: 4.2 },
  { x: 0.86, y: 4.95 },
  { x: 1.16, y: 5.1 },
];

/** TABLE_SPEC with slings 300/301 put back on the pre-fix geometry. */
const OLD_SLING_SPEC: TableSpec = TABLE_SPEC.map((e) => {
  if (e.kind !== "slingshot") return e;
  if (e.id === 300) return { ...e, path: OLD_LEFT_SLING };
  if (e.id === 301) return { ...e, path: mirrorPath(OLD_LEFT_SLING) };
  return e;
});

/** Consecutive steps a speed must hold to count (flipper-feel idiom). */
const SUSTAIN_STEPS = 3;
/** Steps recorded after the raise starts. */
const WINDOW_STEPS = 25;
/** First and last flip step after the drop (every step in between is tried). */
const K_MIN = 36;
const K_MAX = 110;
/** A flip may leave at most this multiple of the no-sling control's speed. */
const PINCH_RATIO = 1.1;
/** A flip is live when it leaves at >= this multiple of the no-sling control. */
const LIVE_SPEED_RATIO = 0.5;
/** The share of flips per bat that must be live (06.1-REVIEW WR-02's bound). */
const LIVE_FRACTION = 0.8;
/** Flips tried per bat: every step k in K_MIN..K_MAX. */
const FLIPS = K_MAX - K_MIN + 1;

/** Steps both bats droop before the ball is added. */
const SETTLE_STEPS = 30;

/**
 * Inlane drop onto bat `id`, then a flip: both bats droop (motor -1) for
 * SETTLE_STEPS, the ball is added on the inlane, both droop k more steps, then
 * bat `id` raises (+1, the other bat -1) for WINDOW_STEPS. Returns the highest
 * speed the ball held for SUSTAIN_STEPS consecutive steps in that window
 * (`sustained`), and the number of window steps with no ball (`missing`). A
 * missing ball records no speed: it is never read as a speed of 0.
 */
function inlaneFlip(
  table: TableSpec,
  id: 0 | 1,
  k: number,
): { sustained: number; missing: number } {
  const world = new PlanckWorld({ table });
  const loop = new FixedStepLoop(world);
  const step = (drive: () => void): void => {
    loop.advance(FIXED_DT * 1000, drive);
  };
  const droop = (): void => {
    world.setFlipperMotor(0, -1);
    world.setFlipperMotor(1, -1);
  };
  for (let i = 0; i < SETTLE_STEPS; i++) step(droop);

  dropDownInlane(world, table, id, BALL_RADIUS_M);
  for (let i = 0; i < k; i++) step(droop);

  const raise = (): void => {
    world.setFlipperMotor(id, 1);
    world.setFlipperMotor(1 - id, -1);
  };
  const speeds: number[] = [];
  let missing = 0;
  for (let i = 0; i < WINDOW_STEPS; i++) {
    step(raise);
    const b = world.getBalls()[0];
    if (b) speeds.push(Math.hypot(b.vx, b.vy));
    else missing++;
  }
  let sustained = 0;
  for (let i = 0; i + SUSTAIN_STEPS <= speeds.length; i++) {
    sustained = Math.max(sustained, Math.min(...speeds.slice(i, i + SUSTAIN_STEPS)));
  }
  return { sustained, missing };
}

/**
 * Speeds on the control tables, cached per table, bat and k. The table is part of
 * the key because the drop point follows the sling: the old sling needs a control
 * with the same drop, and that is not always TABLE_SPEC's.
 */
const controlCache = new Map<TableSpec, Map<string, number>>();

function controlSpeed(control: TableSpec, id: 0 | 1, k: number): number {
  let speeds = controlCache.get(control);
  if (!speeds) controlCache.set(control, (speeds = new Map()));
  const key = `${id}:${k}`;
  let v = speeds.get(key);
  if (v === undefined) speeds.set(key, (v = inlaneFlip(control, id, k).sustained));
  return v;
}

/** The no-sling controls: the table under test with its slings as sensors. */
const NO_SLING_SPEC = withSensorSlings(TABLE_SPEC);
const NO_OLD_SLING_SPEC = withSensorSlings(OLD_SLING_SPEC);

/**
 * Every flip k in K_MIN..K_MAX off bat `id` on `table`, against the no-sling
 * table `control` at the same k:
 * - `worst`: the highest sustained / max(control, 1) (the pinch ratio);
 * - `live`: the flips that left at >= LIVE_SPEED_RATIO x the control (the drop
 *   reached the bat and the bat launched it);
 * - `flips`: the flips tried;
 * - `pinched`: the flips past PINCH_RATIO;
 * - `missing`: the window steps, summed over every flip, with no ball.
 */
function sweep(
  table: TableSpec,
  control: TableSpec,
  id: 0 | 1,
): { worst: number; flips: number; live: number; pinched: number; missing: number } {
  let worst = 0;
  let flips = 0;
  let live = 0;
  let pinched = 0;
  let missing = 0;
  for (let k = K_MIN; k <= K_MAX; k++) {
    const free = controlSpeed(control, id, k);
    const flip = inlaneFlip(table, id, k);
    const ratio = flip.sustained / Math.max(free, 1);
    flips++;
    worst = Math.max(worst, ratio);
    if (ratio > PINCH_RATIO) pinched++;
    if (flip.sustained >= LIVE_SPEED_RATIO * free) live++;
    missing += flip.missing;
  }
  return { worst, flips, live, pinched, missing };
}

describe("bat/sling pinch on TABLE_SPEC (WR-03, FLIP-02, ELEM-02)", () => {
  for (const id of [0, 1] as const) {
    const side = id === 0 ? "left" : "right";

    it(`an inlane flip off the ${side} bat reaches the bat and launches the ball (more than ${LIVE_FRACTION * 100}% of flips live), and leaves no faster than ${PINCH_RATIO}x the no-sling control at every step`, () => {
      const { worst, flips, live, missing } = sweep(TABLE_SPEC, NO_SLING_SPEC, id);
      console.info(`[sling-pinch] TABLE_SPEC ${side} bat worst ratio ${worst.toFixed(3)}`);
      expect(worst, `${side} bat worst ratio ${worst.toFixed(3)}`).toBeLessThanOrEqual(PINCH_RATIO);
      expect(live / FLIPS, `${side} bat live ${live}/${FLIPS}`).toBeGreaterThan(LIVE_FRACTION);
      expect(missing, `${side} bat window steps with no ball: ${missing}`).toBe(0);
      // `flips` is the length of the sweep and cannot be zero, so it is not
      // required.
      reportActivity(`sling-pinch/${side}`, { flips, live }, ["live"]);
    });

    it(`RED control: the pre-fix sling pinches the ${side} bat past ${PINCH_RATIO}x`, () => {
      const { worst, flips, live, pinched } = sweep(OLD_SLING_SPEC, NO_OLD_SLING_SPEC, id);
      console.info(`[sling-pinch] OLD_SLING_SPEC ${side} bat worst ratio ${worst.toFixed(3)}`);
      expect(worst, `${side} bat worst ratio ${worst.toFixed(3)}`).toBeGreaterThan(PINCH_RATIO);
      reportActivity(`sling-pinch/${side}-old-sling`, { flips, live, failures: pinched }, [
        "failures",
      ]);
    });

    it(`RED control: a walled-off ${side} inlane passes the ratio check blind but fails liveness`, () => {
      // Against the open table: the wall itself must not count as the control.
      const { worst, flips, live } = sweep(BLIND_SPEC, NO_SLING_SPEC, id);
      // The vacuous pass 06.1-REVIEW WR-02 found (measured 0.200 / 0.203).
      expect(worst, `${side} blind worst ratio ${worst.toFixed(3)}`).toBeLessThanOrEqual(
        PINCH_RATIO,
      );
      // Liveness sees it (measured 0/75).
      expect(live / FLIPS, `${side} blind live ${live}/${FLIPS}`).toBeLessThanOrEqual(
        LIVE_FRACTION,
      );
      reportActivity(`sling-pinch/${side}-blind`, { flips, live, failures: flips - live }, [
        "failures",
      ]);
    });
  }
});
