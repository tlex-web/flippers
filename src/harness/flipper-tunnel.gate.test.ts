import { describe, it, expect } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import { reportActivity } from "./activity";
import { openBoxWorlds } from "./open-proof-box";
import { MIN_FLIPS_PER_SECOND, describeFailure, runSoak, soakCounts } from "./soak";
import type { SoakConfig } from "./soak";

/**
 * THE FLIP-04 pass/fail gate (D-03): no bat passes through the ball. The flipper
 * analogue of Phase-1's boundary soak gate.
 *
 * What it drops: every case presses one bat to its rest limit, then drops the ball
 * straight down onto it, 0.12 to 0.45 m from the hinge, and starts the raise in the
 * same step (`dropOntoSweepingBat`). The ball arrives 0 to 5 steps later and a raise
 * takes about 3, so much of the time the first hit meets a bat in mid-sweep; the gate
 * requires a share of such cases (`turningHits`). About half the cases use the right
 * bat (`driveBothBats`), and the driver keeps the bat sweeping for the rest of the
 * case, so slower rebounds meet it too.
 *
 * How fast, and why: the ball falls at 60 to 100% of the top speed in `SIZES`. A full
 * plunge is 11.9 m/s, and the fastest ball the play bot produced was 18.4 m/s. The
 * ball that ships runs up to 20 m/s, which is above both.
 *
 * What counts as a failure, on both bats and after every step: the ball passes a bat
 * within one step (`flipperSweptTunnel`), or its center comes out on the other side
 * of the bat between hinge and tip, however many steps that takes (`checkBatSides`).
 * The boundary is not checked here; `soak.gate.test.ts` proves that.
 *
 * KNOWN LIMIT: the 0.2 m ball runs only up to 16 m/s. At 16 to 20 m/s it sank through
 * a sweeping bat in 2 of 5,000 cases with every protection on (none in 5,000 at 12 to
 * 16 m/s), and faster balls do so more often: 52 of 5,000 at 12 to 40 m/s. So this
 * gate says nothing about speeds above the ones it runs. Being a sample, it does not
 * rule out a rarer sink below them either.
 *
 * The configuration is the shipping one: CCD on (`bullet: true`) and adaptive angular
 * sub-stepping on (D-01). With both off, 36 of the 210 cases fail at 0.10 m (13 and 50
 * at 0.12 and 0.09 m), and none at 0.2 m, where these speeds are too low to show it. With
 * only sub-stepping off, one ball gets through at 0.2 m and none at the other sizes,
 * because CCD catches the rest. So this gate is no proof of sub-stepping; the control
 * in `flipper-tunnel.test.ts` is.
 *
 * The box is PROOF_BOX_SPEC WITHOUT its thin interior wall (id 3), from
 * `open-proof-box.ts`. That wall covers most of the left bat and used to stop the
 * drops before they reached it (07-06). The gate fails unless the first contact of
 * every case is a bat (`batFirst`).
 *
 * Excluded from `npm test` (vitest.config.ts) — runs ONLY via `npm run soak`
 * (vitest.gate.config.ts) so day-to-day tests stay fast. Duration is SIMULATED
 * (headless 120 Hz stepping), so the >=600s floor completes in seconds of real
 * time; density is env-tunable for CI, defaults ARE the full gate.
 */

const DEFAULT_DURATION_SECONDS = 3;
const DEFAULT_CASES = 210; // 210 × 3s = 630s simulated (>= the 600s / 10-min floor)
const DEFAULT_SEED = 0x5eed;

/**
 * The proof box's own ball and the ball that ships, each with its top launch speed
 * (m/s; FLIP04_MAXSPEED overrides both) and the least share of its cases whose first
 * hit must meet a turning bat. The slower 0.2 m ball needs a lower share.
 */
const SIZES = [
  { ballRadius: 0.2, maxLaunchSpeed: 16, minTurningShare: 0.35 },
  { ballRadius: BALL_RADIUS_M, maxLaunchSpeed: 20, minTurningShare: 0.55 },
] as const;

const MIN_SIMULATED_SECONDS = 600; // D-03/D-04 floor: the 10-minute minimum.
// Least share of the cases in which the driven bat must really sweep.
const MIN_SWEPT_SHARE = 0.9;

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

describe("FLIP-04 gate — >=10-minute soaks of drops onto a sweeping bat (CCD and sub-stepping ON)", () => {
  it.each(SIZES)(
    "runs >=600s of drops of a $ballRadius m ball and it never gets through a bat",
    ({ ballRadius, maxLaunchSpeed, minTurningShare }) => {
      const durationSeconds = envNumber("FLIP04_DURATION", DEFAULT_DURATION_SECONDS);
      const cases = envNumber("FLIP04_CASES", DEFAULT_CASES);

      // The configured sweep must cover at least the 10-minute simulated floor.
      expect(cases * durationSeconds).toBeGreaterThanOrEqual(MIN_SIMULATED_SECONDS);

      // Built here and not through `config.table`, which would bring the shipped ball.
      const box = openBoxWorlds({ ballRadius, subStepping: true });
      const config: SoakConfig = {
        seed: envNumber("FLIP04_SEED", DEFAULT_SEED),
        durationSeconds,
        maxLaunchSpeed: envNumber("FLIP04_MAXSPEED", maxLaunchSpeed),
        cases,
        bullet: true, // CCD on — the shipping configuration
        driveBothBats: true,
        dropOntoSweepingBat: true,
        checkBatSides: true,
        makeWorld: box.makeWorld,
      };

      const result = runSoak(config);

      // Print replayable seeds on any escape so CI logs are actionable.
      for (const failure of result.failures) {
        console.error(describeFailure(failure));
      }

      expect(result.failures).toEqual([]);
      expect(result.passed).toBe(true);
      expect(result.simulatedSeconds).toBeGreaterThanOrEqual(MIN_SIMULATED_SECONDS);
      // Non-vacuous: the full dense sweep actually ran.
      expect(result.casesRun).toBe(cases);
      // Every drop reached a bat before anything else could slow it down.
      const batFirst = box.batFirst();
      expect(batFirst, "cases whose first contact is a bat").toBe(cases);
      // The bat swept often enough, and was sweeping at the first hit often enough.
      // Soft, so the counts below still print.
      expect
        .soft(result.activity.sweptCases, "cases in which the driven bat swept")
        .toBeGreaterThanOrEqual(cases * MIN_SWEPT_SHARE);
      expect
        .soft(result.activity.flips, "flips of the driven bat")
        .toBeGreaterThanOrEqual(result.simulatedSeconds * MIN_FLIPS_PER_SECOND);
      expect
        .soft(result.activity.turningHits, "cases whose first hit meets a turning bat")
        .toBeGreaterThanOrEqual(cases * minTurningShare);
      reportActivity(
        `flipper-tunnel/${ballRadius.toFixed(2)}`,
        { ...soakCounts(result), batFirst },
        ["flips", "flipper0", "flipper1", "batFirst", "turningHits"],
        result.setup,
      );
    },
    900_000,
  );
});
