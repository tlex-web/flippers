import { describe, it, expect } from "vitest";

import { PlanckWorld } from "../physics/planck-world";
import { OPEN_FIELD_REGION, TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { MIN_FLIPS_PER_SECOND, describeFailure, runSoak, soakCounts } from "./soak";
import type { SoakConfig } from "./soak";
import { ALL_DOWN, isBehindBank, withTargetsDown } from "./table-variants";

/**
 * The REAL-TABLE tunnel-proof gate (D-01, T-03-07): the same seeded
 * swept-containment soak as `soak.gate.test.ts`, run on TABLE_SPEC's seams,
 * arcs and pockets with origins drawn from OPEN_FIELD_REGION. With CCD on the
 * ball must never escape a wall, enter a bumper, or pass through a bat over >= 600
 * SIMULATED seconds at 2 to 3 times its real max speed. Each case drives and aims at one
 * bat, about half of them the right one (`driveBothBats`). Excluded from
 * `npm test`; runs under `npm run soak` (vitest.gate.config.ts). Env vars override density for
 * CI tuning; the defaults ARE the full gate.
 *
 * It runs twice with the same launches (09-13, D-29): on the shipped table with its three
 * drop targets standing, and with all of them down. In the second run the ball must really
 * have been where the targets stood, and in the first run never. Each run has a gate file
 * of its own, so that they play side by side (09-24).
 *
 * A red run means the spec has a seam gap, a narrow wedge or a coarse arc
 * chord: fix the geometry, never the invariant, contactSlop or the speeds.
 */

const DEFAULT_DURATION_SECONDS = 3;
const DEFAULT_CASES = 210; // 210 x 3s = 630s simulated (>= the 600s floor)
const DEFAULT_MAX_LAUNCH_SPEED = 60; // about 3x the fastest ball of the play bot (18.4 m/s)
const DEFAULT_SEED = 0x5eed;

const MIN_SIMULATED_SECONDS = 600;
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

/** Steps of a run in which the ball was where a standing target would be in its way. */
interface Tally {
  behindBank: number;
}

/** The plain world of the soak, which also counts those steps. */
class CountingWorld extends PlanckWorld {
  constructor(
    options: ConstructorParameters<typeof PlanckWorld>[0],
    private readonly tally: Tally,
  ) {
    super(options);
  }

  override step(dtSeconds: number): void {
    super.step(dtSeconds);
    if (isBehindBank(this.getBalls())) this.tally.behindBank++;
  }
}

const RUNS = [
  { name: "table-soak", table: TABLE_SPEC, bank: "up" },
  { name: "table-soak-down", table: withTargetsDown(ALL_DOWN), bank: "down" },
] as const;

/** Define the one test of a gate file: the run called `name`. */
export function tableSoakGate(name: (typeof RUNS)[number]["name"]): void {
  const run = RUNS.find((r) => r.name === name);
  if (!run) throw new Error(`there is no run ${name}`);
  describe("table soak gate — >=10-minute tunnel-proof soak on TABLE_SPEC (CCD on)", () => {
    it(`${name}: >=600s of simulated sweep, targets ${run.bank}, and the ball never escapes`, () => {
      const durationSeconds = envNumber("TABLE_SOAK_DURATION", DEFAULT_DURATION_SECONDS);
      const cases = envNumber("TABLE_SOAK_CASES", DEFAULT_CASES);
      const maxLaunchSpeed = envNumber("TABLE_SOAK_MAXSPEED", DEFAULT_MAX_LAUNCH_SPEED);
      const seed = envNumber("TABLE_SOAK_SEED", DEFAULT_SEED);

      expect(cases * durationSeconds).toBeGreaterThanOrEqual(MIN_SIMULATED_SECONDS);

      const { table, bank } = run;
      const tally: Tally = { behindBank: 0 };
      const config: SoakConfig = {
        makeWorld: ({ bullet }) => new CountingWorld({ table, bullet }, tally),
        originRegion: OPEN_FIELD_REGION,
        seed,
        durationSeconds,
        maxLaunchSpeed,
        cases,
        bullet: true,
        driveBothBats: true,
      };

      const result = runSoak(config);

      for (const failure of result.failures) {
        console.error(describeFailure(failure));
      }

      expect(result.simulatedSeconds).toBeGreaterThanOrEqual(MIN_SIMULATED_SECONDS);
      expect(result.failures).toEqual([]);
      expect(result.passed).toBe(true);
      expect(result.casesRun).toBe(cases);
      // Nearly every case must sweep the bat, and keep sweeping it. Soft, so the counts
      // below still print.
      expect
        .soft(result.activity.sweptCases, "cases in which the driven bat swept")
        .toBeGreaterThanOrEqual(cases * MIN_SWEPT_SHARE);
      expect
        .soft(result.activity.flips, "flips of the driven bat")
        .toBeGreaterThanOrEqual(result.simulatedSeconds * MIN_FLIPS_PER_SECOND);
      reportActivity(
        name,
        { ...soakCounts(result), ...tally },
        [
          "flips",
          "sweptBat0",
          "sweptBat1",
          "wall",
          "flipper0",
          "flipper1",
          "bumper",
          "slingshot",
          bank === "up" ? "target" : "behindBank",
        ],
        result.setup,
      );
      if (bank === "up") expect(tally.behindBank, "steps behind a standing bank").toBe(0);
    }, 900_000);
  });
}
