import { describe, it, expect, vi } from "vitest";

import { V1_BALL_RADIUS_M } from "../physics/constants";
import { V11_TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { probeRootShots, rootShares } from "./root-shot";
import { withV1LowerTable, withV1Slings } from "./v1-layout";

// About 220 short seeded runs, as in root-shot.test.ts.
vi.setConfig({ testTimeout: 60_000 });

/**
 * The frozen v1.0 baseline of the root-shot probe (08-07): v1.0's lower table and
 * slings with v1.0's ball must clear exactly 10 of 142 root flips, whatever ball
 * the build is made with. It fails as soon as the drop point, a band or a flip
 * step moves, so nobody can improve the BALL-02 share by moving the probe. Never
 * edit the two counts to make it pass. It starts from the approved table, because a
 * part of Phase 9 on the shipped one could catch a root flip (09 D-27).
 *
 * The count also follows the feel of the game: with the bat at 34 rad/s it is
 * another number. The user may change the feel, so the seven numbers it depends
 * on are pinned here to what v1.0 shipped with. The five hit speeds (launch,
 * nudge, bumper, sling, kickback) are not pinned, because they cannot matter: a
 * root flip counts only when no sling touched the ball, and nothing else on that
 * path kicks it.
 *
 * REQUIREMENTS.md says 10 of 139. That count was made while `addBall` still ran a
 * hidden world step (removed in 08-06); without it the same table gives 10 of 142.
 */
vi.mock("../physics/constants", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../physics/constants")>()),
  IN_PLANE_GRAVITY: Math.sin((28 * Math.PI) / 180) * 9.81,
  BALL_RESTITUTION: 0.35,
  BALL_FRICTION: 0.05,
  BALL_LINEAR_DAMPING: 0.4,
  FLIPPER_UP_SPEED: 30,
  FLIPPER_RETURN_SPEED: 20,
  FLIPPER_MAX_MOTOR_TORQUE: 500,
}));

describe("the frozen v1.0 baseline (BALL-02)", () => {
  it("v1.0's lower table, slings, ball and feel clear exactly 10 of 142 root flips, with no own-sling failure", () => {
    const table = withV1Slings(withV1LowerTable(V11_TABLE_SPEC));
    const r = probeRootShots(table, V1_BALL_RADIUS_M);
    console.info(`[root-shot-v1] ${rootShares(r)}; ${r.summary}`);
    expect(`${r.rootClear} of ${r.rootTotal}`, r.summary).toBe("10 of 142");
    expect(r.own, `${r.summary}\n${r.failures.join("\n")}`).toBe(0);
    reportActivity(
      "root-shot-v1/baseline",
      { rootFlips: r.rootTotal, rootClear: r.rootClear, keptLeft: r.kept[0], keptRight: r.kept[1] },
      ["rootFlips", "rootClear", "keptLeft", "keptRight"],
      { ballRadius: V1_BALL_RADIUS_M },
    );
  });
});
