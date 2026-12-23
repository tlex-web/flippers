import { describe, it, expect, vi } from "vitest";

import { DEFAULT_BALL_RADIUS_M } from "../physics/ball-radius";
import { BALL_RADIUS_M, V1_BALL_RADIUS_M } from "../physics/constants";
import type { Vec2 } from "../physics/types";
import { TABLE_SPEC, mirrorPath } from "../table/spec";
import type { TableSpec } from "../table/spec";
import { reportActivity } from "./activity";
import {
  BLIND_SPEC,
  CLEAR_Y,
  D_MAX,
  D_MIN,
  WINDOW_STEPS,
  probeRootShots,
  rootShares,
  share,
  withSensorSlings,
  type RootShotReport,
} from "./root-shot";
import { judgeTarget, type Goal } from "./target-records";

// Heavy simulation suite: a few hundred short seeded runs per case, so this
// file alone gets 60 s: it went past 30 s on a throttled laptop on battery (07-01).
vi.setConfig({ testTimeout: 60_000 });

/**
 * SHOT-CLEARANCE proof (06.3; CONTEXT D-04 as amended by D-13; BALL-02; protects
 * FLIP-02, ELEM-02 and TBL-01 on the real table). A flip from mid-bat to the tip
 * must rise past its own slingshot into the upper field instead of bouncing off
 * the triangle above the bat, and at least half of the flips from the root of the
 * bat must do so too. The probe and its frozen rules are in root-shot.ts; the
 * v1.0 count it must reproduce is in root-shot-v1.test.ts.
 *
 * Gate: no kept flip, with its contact point d in [D_MIN, D_MAX] along the bat from the pivot, may
 * have its own sling (bat 0: 300, bat 1: 301) as its FIRST sling contact before its centre reaches
 * y <= CLEAR_Y going up, and a flip with no sling contact must reach that line within WINDOW_STEPS
 * steps. All flips, not a ratio. A flip whose first sling contact is the OPPOSITE sling is a cross
 * shot, even if it later strikes its own sling: those are counted, printed and capped at the
 * measured ceiling (MAX_OPP_CONTACTS contacts, MAX_OPP_DOWN knocked back down). The band is never
 * narrowed to dodge them (D-07, D-13).
 *
 * Root share (BALL-02): at least MIN_ROOT_SHARE of the root flips (d < D_MIN) must clear with no
 * sling contact. The v1.0 ball is not judged: with it v1.0's table clears 10 of 142, which is what
 * the refit is for. Printed beside the share are the share of flips with the ball already on the
 * bat, and the ceiling: the share the same table reaches with no slings at all.
 *
 * The root share and the cross-shot cap are goals: `judgeTarget` prints one `[target]` line for
 * each, and a miss fails unless target-records.ts has it on record. Nothing can excuse an own-sling
 * failure, a blind probe or a moved baseline.
 *
 * Teeth: the pre-trim sling, rebuilt locally, must fail the own-sling gate, so
 * the gate can see a deflection at all. A liveness floor (MIN_KEPT_INLANE kept
 * inlane flips per bat) stops the gate passing blind: the no-sling control must
 * clear every kept flip and meet the floor, and a walled-off inlane must fall
 * below it, so a probe whose drop never reaches the bat is seen.
 */

/** The share of root flips that must clear their slingshot (BALL-02). Exactly half passes. */
const MIN_ROOT_SHARE = 0.5;
/** The measured cross-shot ceiling at t = 0.28 (06.3-RESEARCH); exceeding it is a regression (D-13). */
const MAX_OPP_CONTACTS = 30;
const MAX_OPP_DOWN = 2;
/**
 * Kept inlane flips per bat below which the probe counts as blind. With the v1.0
 * ball it is the measured count (17 left, 18 right). A smaller ball rolls through
 * the band faster: the refit tables measured in 08-07 keep 10 to 13, depending on
 * the feel, and a walled-off inlane keeps 0. The floor only has to tell those two
 * apart. At 11 it would fail for a steeper table, not for a blind probe.
 */
const MIN_KEPT_INLANE = BALL_RADIUS_M === V1_BALL_RADIUS_M ? 17 : 6;

/**
 * HEAD 96ef60c's left sling, before the 06.3 trim, kept so the RED control
 * never loses its teeth.
 */
const PRE_TRIM_LEFT_SLING: readonly Vec2[] = [
  { x: 0.86, y: 3.85 },
  { x: 0.86, y: 4.6 },
  { x: 1.16, y: 4.75 },
];

/** TABLE_SPEC with slings 300/301 put back on the pre-trim geometry (kickFace 2 inherited). */
const PRE_TRIM_SPEC: TableSpec = TABLE_SPEC.map((e) => {
  if (!("path" in e)) return e;
  if (e.id === 300) return { ...e, path: PRE_TRIM_LEFT_SLING };
  if (e.id === 301) return { ...e, path: mirrorPath(PRE_TRIM_LEFT_SLING) };
  return e;
});

/** Run the probe on `table` with the build's ball, on the first call only. */
function once(table: TableSpec, opts?: { readonly rest: boolean }): () => RootShotReport {
  let report: RootShotReport | undefined;
  return () => (report ??= probeRootShots(table, BALL_RADIUS_M, opts));
}

const onTable = once(TABLE_SPEC);
/** The no-sling control. Its root share is the ceiling: no sling can do better than none. */
const onNoSlings = once(withSensorSlings(TABLE_SPEC));

/** The root share of TABLE_SPEC with everything needed to judge it. */
function tableShares(): string {
  const { rootClear, rootTotal } = onNoSlings();
  return `${rootShares(onTable())}, ceiling with no slings ${share(rootClear, rootTotal)}`;
}

/** Print the `[target]` line of one goal on TABLE_SPEC, and fail unless it may pass. */
function expectGoal(
  goal: Goal,
  measured: readonly [number, number],
  limit: string,
  met: boolean,
  note = "",
): void {
  const { ok, line } = judgeTarget({
    goal,
    radius: BALL_RADIUS_M,
    shippedRadius: DEFAULT_BALL_RADIUS_M,
    measured,
    limit,
    met,
  });
  console.info(line + note);
  expect(ok, line + note).toBe(true);
}

/** Kept inlane flips per bat, for `reportActivity`. */
function keptCounts(r: RootShotReport): { keptLeft: number; keptRight: number } {
  return { keptLeft: r.kept[0], keptRight: r.kept[1] };
}

describe(`mid-bat-to-tip shots (d in [${D_MIN}, ${D_MAX}]) never meet their own sling first (06.3 D-04/D-13; FLIP-02, ELEM-02, TBL-01)`, () => {
  it(`no kept flip off either bat (d in [${D_MIN}, ${D_MAX}]) has its own sling as its first sling contact, and an uncontacted flip reaches y <= ${CLEAR_Y} going up within ${WINDOW_STEPS} steps`, () => {
    const r = onTable();
    console.info(`[root-shot] TABLE_SPEC ${tableShares()}; ${r.summary}`);
    expect(r.failures, `${r.summary}\n${r.failures.join("\n")}`).toEqual([]);
    expect(r.gated).toBeGreaterThan(0);
    expect(r.kept[0], r.summary).toBeGreaterThanOrEqual(MIN_KEPT_INLANE);
    expect(r.kept[1], r.summary).toBeGreaterThanOrEqual(MIN_KEPT_INLANE);
    reportActivity("root-shot/table", keptCounts(r), ["keptLeft", "keptRight"]);
  });

  it(`opposite-sling first contacts stay within ${MAX_OPP_CONTACTS} (${MAX_OPP_DOWN} knocked down), or the miss is on record`, () => {
    const { opp, oppDown } = onTable();
    expectGoal(
      "cross-shots",
      [oppDown, opp],
      `at most ${MAX_OPP_DOWN} of ${MAX_OPP_CONTACTS}`,
      opp <= MAX_OPP_CONTACTS && oppDown <= MAX_OPP_DOWN,
    );
  });

  it("RED control: the pre-trim sling (corner (1.16, 4.75)) fails the own-sling gate", () => {
    const r = probeRootShots(PRE_TRIM_SPEC, BALL_RADIUS_M);
    console.info(`[root-shot] PRE_TRIM_SPEC ${rootShares(r)}; ${r.summary}`);
    expect(r.own, r.summary).toBeGreaterThan(0);
    reportActivity("root-shot/pre-trim", { ...keptCounts(r), failures: r.own }, ["failures"]);
  });

  it(`control: with no slings every kept flip clears and the inlane sweep keeps at least ${MIN_KEPT_INLANE} flips per bat`, () => {
    const r = onNoSlings();
    console.info(`[root-shot] NO_SLING_SPEC ${rootShares(r)}; ${r.summary}`);
    expect(r.failures, `${r.summary}\n${r.failures.join("\n")}`).toEqual([]);
    expect(r.own, r.summary).toBe(0);
    expect(r.opp, r.summary).toBe(0);
    expect(r.kept[0], r.summary).toBeGreaterThanOrEqual(MIN_KEPT_INLANE);
    expect(r.kept[1], r.summary).toBeGreaterThanOrEqual(MIN_KEPT_INLANE);
    reportActivity("root-shot/no-sling", keptCounts(r), ["keptLeft", "keptRight"]);
  });

  it(`RED control: a walled-off inlane keeps fewer than ${MIN_KEPT_INLANE} inlane flips per bat, so liveness fails`, () => {
    const r = probeRootShots(BLIND_SPEC, BALL_RADIUS_M, { rest: false });
    console.info(`[root-shot] BLIND_SPEC ${rootShares(r)}; ${r.summary}`);
    expect(r.kept[0], r.summary).toBeLessThan(MIN_KEPT_INLANE);
    expect(r.kept[1], r.summary).toBeLessThan(MIN_KEPT_INLANE);
    // Inlane flips tried that missed the band: with none tried, liveness would
    // "fail" without testing anything.
    const missed = r.offTip[0] + r.offTip[1] + r.rootTotal;
    reportActivity("root-shot/blind", { ...keptCounts(r), failures: missed }, ["failures"]);
  });
});

describe("flips from the root of the bat clear their sling (BALL-02)", () => {
  it(`at least ${MIN_ROOT_SHARE * 100}% of the root flips clear with no sling contact, or the miss is on record; the v1.0 ball is not judged`, () => {
    const { rootClear, rootTotal } = onTable();
    expect(rootTotal).toBeGreaterThan(0);
    if (BALL_RADIUS_M === V1_BALL_RADIUS_M) {
      console.info(
        `[target] root-share ball=${BALL_RADIUS_M}: not judged, v1.0 baseline; ${tableShares()}`,
      );
      return;
    }
    expectGoal(
      "root-share",
      [rootClear, rootTotal],
      `at least ${MIN_ROOT_SHARE * 100}%`,
      rootClear / rootTotal >= MIN_ROOT_SHARE,
      `; ${tableShares()}`,
    );
  });
});
