import { expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { reportActivity } from "./activity";
import {
  MAX_OPP_CONTACTS,
  MAX_OPP_DOWN,
  MIN_KEPT_INLANE,
  keptCounts,
  probeRootShots,
} from "./root-shot";
import { ALL_DOWN, withTargetsDown } from "./table-variants";

// As in root-shot.test.ts: a few hundred short seeded runs.
vi.setConfig({ testTimeout: 60_000 });

/**
 * CROSS SHOTS WITH THE BANK DOWN (09 D-29, R1-IN-15): the probe of `root-shot.test.ts` with
 * all three drop targets down, under the same cap. 09-13 measured this once by hand: 17
 * contacts and 0 knocked down, the same as with the targets standing. A file of its own, so
 * that it runs beside the other.
 */

it(`with all targets down opposite-sling first contacts stay within ${MAX_OPP_CONTACTS} (${MAX_OPP_DOWN} knocked down)`, () => {
  const r = probeRootShots(withTargetsDown(ALL_DOWN), BALL_RADIUS_M);
  console.info(`[root-shot] targets down: ${r.summary}`);
  reportActivity("root-shot/down", { ...keptCounts(r), crossShots: r.opp, down: r.oppDown }, [
    "keptLeft",
    "keptRight",
    "crossShots",
  ]);
  expect(r.kept[0], r.summary).toBeGreaterThanOrEqual(MIN_KEPT_INLANE);
  expect(r.kept[1], r.summary).toBeGreaterThanOrEqual(MIN_KEPT_INLANE);
  expect(r.opp, r.summary).toBeLessThanOrEqual(MAX_OPP_CONTACTS);
  expect(r.oppDown, r.summary).toBeLessThanOrEqual(MAX_OPP_DOWN);
});
