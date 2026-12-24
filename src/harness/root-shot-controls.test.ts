import { describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import type { Vec2 } from "../physics/types";
import { TABLE_SPEC, mirrorPath } from "../table/spec";
import type { TableSpec } from "../table/spec";
import { reportActivity } from "./activity";
import { BLIND_SPEC, MIN_KEPT_INLANE, keptCounts, probeRootShots, rootShares } from "./root-shot";

// As in root-shot.test.ts: a few hundred short seeded runs per case.
vi.setConfig({ testTimeout: 60_000 });

/**
 * The two controls of `root-shot.test.ts` that must go wrong, in a file of their own so that
 * they run beside it (09-24). What the probe proves stands there.
 */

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
  if (e.kind !== "slingshot") return e;
  if (e.id === 300) return { ...e, path: PRE_TRIM_LEFT_SLING };
  if (e.id === 301) return { ...e, path: mirrorPath(PRE_TRIM_LEFT_SLING) };
  return e;
});

describe("the root-shot probe on tables that must fail (06.3 D-04/D-13)", () => {
  it("RED control: the pre-trim sling (corner (1.16, 4.75)) fails the own-sling gate", () => {
    const r = probeRootShots(PRE_TRIM_SPEC, BALL_RADIUS_M);
    console.info(`[root-shot] PRE_TRIM_SPEC ${rootShares(r)}; ${r.summary}`);
    expect(r.own, r.summary).toBeGreaterThan(0);
    reportActivity("root-shot/pre-trim", { ...keptCounts(r), failures: r.own }, ["failures"]);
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
