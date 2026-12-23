import { describe, it, expect } from "vitest";

import { PlanckWorld } from "../physics/planck-world";
import type { CollisionEvent } from "../physics/types";
import { PROOF_BOX_SPEC, PROOF_BOX_WORLD } from "../table/spec";
import type { TableSpec } from "../table/spec";
import { reportActivity } from "./activity";
import { describeFailure, runSoak, soakCounts } from "./soak";
import type { SoakConfig } from "./soak";

/**
 * THE FLIP-04 rotational-anti-tunnel pass/fail gate (D-03) — the phase's headline
 * proof, the flipper analogue of Phase-1's boundary soak gate.
 *
 * Every case drops the ball straight down onto the left bat at 105 m/s, spread
 * from mid-bat to tip, while that bat sweeps back and forth at the feel speeds
 * after a seeded delay. With the SHIPPING configuration — CCD on (`bullet: true`)
 * AND adaptive angular sub-stepping on (`subStepping: true`, D-01/plan 02-04) —
 * the ball never passes through a bat: `flipperSweptTunnel` never trips. It is
 * checked on both bats each step, but only the left one is driven and aimed at.
 * The right bat stays on its construction motor, so this gate says nothing about
 * a right bat in motion (07-REVIEW WR-03; owner: Phase 8).
 *
 * The box is PROOF_BOX_SPEC WITHOUT its thin interior wall (id 3, y = 2.0,
 * x 0.2-0.8). The drop starts at y = 1.4, above that wall, and the wall covers
 * most of the bat, so with CCD on it stopped every drop first: only 32 of the 210
 * cases ever touched a bat, at 12.8 m/s at most (07-06). In the open box the first
 * contact of every case is a bat, at 104.7 m/s, and the gate fails if that stops
 * being true (`batFirst`).
 *
 * What the first hit does not cover: it comes on the second step, before the
 * seeded delay has run out in all but a few cases, so the bat is then still held.
 * Hits on a bat in full sweep are mostly the slower rebounds that follow.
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

/** The proof box without its thin interior wall (id 3), which covers the bat. */
const OPEN_PROOF_BOX: TableSpec = PROOF_BOX_SPEC.filter((el) => el.id !== 3);

/** A world that remembers what its ball touched first. */
class FirstContactWorld extends PlanckWorld {
  firstContact: CollisionEvent["elementKind"] | null = null;

  override drainEvents(): readonly CollisionEvent[] {
    const events = super.drainEvents();
    this.firstContact ??= events[0]?.elementKind ?? null;
    return events;
  }
}

const DEFAULT_DURATION_SECONDS = 3;
const DEFAULT_CASES = 210; // 210 × 3s = 630s simulated (>= the 600s / 10-min floor)
// ~10× the ball's real max velocity (~6 m/s). At this fling the ball would punch
// straight through the bat in a single 120 Hz step WITHOUT the mechanisms
// (see flipper-tunnel.test.ts's sub-stepping teeth control); the gate proves the
// shipping config holds it anyway.
const DEFAULT_MAX_LAUNCH_SPEED = 105;
const DEFAULT_SEED = 0x5eed;

const MIN_SIMULATED_SECONDS = 600; // D-03/D-04 floor: the 10-minute minimum.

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

describe("FLIP-04 gate — >=10-minute flipper-primary peak-ω soak (sub-stepping ON)", () => {
  it("runs >=600s of simulated peak-ω sweep and the fast bat never passes through the ball", () => {
    const durationSeconds = envNumber("FLIP04_DURATION", DEFAULT_DURATION_SECONDS);
    const cases = envNumber("FLIP04_CASES", DEFAULT_CASES);
    const maxLaunchSpeed = envNumber("FLIP04_MAXSPEED", DEFAULT_MAX_LAUNCH_SPEED);
    const seed = envNumber("FLIP04_SEED", DEFAULT_SEED);

    // The configured sweep must cover at least the 10-minute simulated floor.
    expect(cases * durationSeconds).toBeGreaterThanOrEqual(MIN_SIMULATED_SECONDS);

    const worlds: FirstContactWorld[] = []; // one per case
    const config: SoakConfig = {
      seed,
      durationSeconds,
      maxLaunchSpeed,
      cases,
      bullet: true, // CCD on — the shipping configuration
      flipperNegativeControl: true, // flipper-primary drive at peak ω (boundary isolated)
      // Built here and not through `config.table`, which would bring the shipped
      // ball: PROOF_BOX_WORLD keeps this gate's own 0.2 m ball.
      makeWorld: ({ bullet }) => {
        const world = new FirstContactWorld({
          ...PROOF_BOX_WORLD,
          table: OPEN_PROOF_BOX,
          bullet,
          subStepping: true, // adaptive angular sub-stepping on (D-01)
        });
        worlds.push(world);
        return world;
      },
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
    const batFirst = worlds.filter((world) => world.firstContact === "flipper").length;
    expect(batFirst, "cases whose first contact is a bat").toBe(cases);
    reportActivity(
      "flipper-tunnel",
      { ...soakCounts(result), batFirst },
      ["flips", "flipper0", "flipper1", "batFirst"],
      result.setup,
    );
  }, 900_000);
});
