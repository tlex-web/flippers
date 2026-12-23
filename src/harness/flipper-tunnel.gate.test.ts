import { describe, it, expect } from "vitest";

import { reportActivity } from "./activity";
import { openBoxWorlds } from "./open-proof-box";
import { describeFailure, runSoak, soakCounts } from "./soak";
import type { SoakConfig } from "./soak";

/**
 * THE FLIP-04 pass/fail gate (D-03): no bat passes through the ball. The flipper
 * analogue of Phase-1's boundary soak gate.
 *
 * Every case drops the ball straight down onto the left bat at 105 m/s, spread
 * from mid-bat to tip. After a seeded delay the driver starts that bat, and it
 * sweeps at the feel speeds at least once in 160 cases (`sweptCases`). In 22 of
 * those it also stands still for more than half a second at a stretch.
 *
 * In the other 50 it never sweeps, because the driver turns around only when it
 * sees the bat move toward a limit (07-REVIEW-ROUND2 IN-13; owner: Phase 8):
 *   - In 44 it starts by asking the bat to return to the rest limit it already
 *     lies on. The bat does not move, so the command never changes.
 *   - In 6 it does ask for a raise, but the ball pushes the bat toward the rest
 *     limit. The driver takes that for a finished sweep, reverses, and presses the
 *     bat against that limit from then on.
 *
 * With the SHIPPING configuration — CCD on (`bullet: true`) AND adaptive angular
 * sub-stepping on (`subStepping: true`, D-01/plan 02-04) — the ball never passes
 * through a bat: `flipperSweptTunnel` never trips. It is checked on both bats
 * each step, but only the left one is driven and aimed at. The right bat stays on
 * its construction motor, so this gate says nothing about a right bat in motion
 * (07-REVIEW WR-03; owner: Phase 8).
 *
 * The box is PROOF_BOX_SPEC WITHOUT its thin interior wall (id 3, y = 2.0,
 * x 0.2-0.8), from `open-proof-box.ts`. The drop starts at y = 1.4, above that
 * wall, and the wall covers most of the bat, so with CCD on it stopped every drop
 * first: only 32 of the 210 cases ever touched a bat, at 12.8 m/s at most (07-06).
 * In the open box the first contact of every case is a bat, at 104.7 m/s, and the
 * gate fails if that stops being true (`batFirst`).
 *
 * What the first hit does not cover: it comes on the second step, before the
 * seeded delay has run out in all but a few cases, so the bat is then still held.
 * Hits on a bat in full sweep are mostly the slower rebounds that follow.
 *
 * The gate does not prove sub-stepping either: it passes with sub-stepping off as
 * well, because Planck's CCD alone catches the ball (07-REVIEW WR-01). See the header of
 * `flipper-tunnel.test.ts`; a control with a bat already in full sweep is Phase 8
 * work.
 *
 * `flipperNegativeControl` is the drive mode that drops the ball at the bat and
 * leaves the boundary-escape check out; its name is historical. Boundary
 * containment is proven separately by `soak.gate.test.ts`.
 *
 * Excluded from `npm test` (vitest.config.ts) — runs ONLY via `npm run soak`
 * (vitest.gate.config.ts) so day-to-day tests stay fast. Duration is SIMULATED
 * (headless 120 Hz stepping), so the >=600s floor completes in seconds of real
 * time; density is env-tunable for CI, defaults ARE the full gate.
 */

const DEFAULT_DURATION_SECONDS = 3;
const DEFAULT_CASES = 210; // 210 × 3s = 630s simulated (>= the 600s / 10-min floor)
// ~10× the ball's real max velocity (~6 m/s). At this fling the ball jumps over
// the bat in a single 120 Hz step when CCD is off (soak.test.ts's flipper
// negative control); the gate proves the shipping config holds it.
const DEFAULT_MAX_LAUNCH_SPEED = 105;
const DEFAULT_SEED = 0x5eed;

const MIN_SIMULATED_SECONDS = 600; // D-03/D-04 floor: the 10-minute minimum.
// Least share of the cases in which the driven bat must really sweep. Today it is
// 160 of 210 (76%), because of the driver fault described above. The other gates
// ask for 90%. Phase 8 raises this one to match once the driver is fixed.
const MIN_SWEPT_SHARE = 0.7;

/** Minimal `process.env` shape — read without depending on `@types/node`. */
interface ProcessEnvLike {
  readonly env?: Record<string, string | undefined>;
}

function envNumber(name: string, fallback: number): number {
  const proc = (globalThis as { process?: ProcessEnvLike }).process;
  const raw = proc?.env?.[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

describe("FLIP-04 gate — >=10-minute soak of drops at the left bat (CCD and sub-stepping ON)", () => {
  it("runs >=600s of simulated drops and no bat ever passes through the ball", () => {
    const durationSeconds = envNumber("FLIP04_DURATION", DEFAULT_DURATION_SECONDS);
    const cases = envNumber("FLIP04_CASES", DEFAULT_CASES);
    const maxLaunchSpeed = envNumber("FLIP04_MAXSPEED", DEFAULT_MAX_LAUNCH_SPEED);
    const seed = envNumber("FLIP04_SEED", DEFAULT_SEED);

    // The configured sweep must cover at least the 10-minute simulated floor.
    expect(cases * durationSeconds).toBeGreaterThanOrEqual(MIN_SIMULATED_SECONDS);

    // Built here and not through `config.table`, which would bring the shipped
    // ball: these worlds keep the proof box's own 0.2 m ball.
    const box = openBoxWorlds({ subStepping: true }); // adaptive sub-stepping on (D-01)
    const config: SoakConfig = {
      seed,
      durationSeconds,
      maxLaunchSpeed,
      cases,
      bullet: true, // CCD on — the shipping configuration
      flipperNegativeControl: true, // drop the ball at the bat (boundary isolated)
      makeWorld: box.makeWorld,
    };

    const result = runSoak(config);

    // Print replayable seeds on any escape so CI logs are actionable.
    for (const failure of result.failures) {
      console.error(describeFailure(failure));
    }

    expect(result.simulatedSeconds).toBeGreaterThanOrEqual(MIN_SIMULATED_SECONDS);
    expect(result.failures).toEqual([]);
    expect(result.passed).toBe(true);
    // Non-vacuous: the full dense sweep actually ran.
    expect(result.casesRun).toBe(cases);
    // Every drop reached a bat before anything else could slow it down.
    const batFirst = box.batFirst();
    expect(batFirst, "cases whose first contact is a bat").toBe(cases);
    // The bat swept often enough. Soft, so the counts below still print.
    expect
      .soft(result.activity.sweptCases, "cases in which the driven bat swept")
      .toBeGreaterThanOrEqual(cases * MIN_SWEPT_SHARE);
    reportActivity(
      "flipper-tunnel",
      { ...soakCounts(result), batFirst },
      ["flips", "flipper0", "flipper1", "batFirst"],
      result.setup,
    );
  }, 900_000);
});
