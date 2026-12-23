import { describe, it, expect, vi } from "vitest";

import { reportActivity } from "./activity";
import { openBoxWorlds } from "./open-proof-box";
import { runSoak, soakCounts } from "./soak";
import type { SoakConfig, SoakFailure } from "./soak";

// Heavy simulation suite: the 5 s default timeout is too tight under load, so
// this file alone gets 30 s (05-REVIEW IN-07; the fast suites keep the default).
vi.setConfig({ testTimeout: 30_000 });

/**
 * Proves the tunnel-proof gate is HONEST (D-03/D-04), not a false green. These
 * are the fast, bounded counterparts of the full `npm run soak` gate and DO run
 * in the default `npm test`:
 *
 *   1. Bounded green — with CCD on the ball never escapes a short sweep.
 *   2. Negative control — with CCD OFF (`bullet: false`) a max-velocity launch
 *      at the thin wall DOES tunnel, so `runSoak` reports `passed === false`
 *      with a failure record carrying a numeric seed + full ball/flipper state.
 *   3. Deterministic replay — re-running that logged seed reproduces the exact
 *      same failure (same step, same state), so any escape is diagnosable.
 *
 * (2) is what gives the gate teeth: it demonstrates the swept invariant fires on
 * a REAL tunnel, so a green gate means "no tunneling", not "check never runs".
 */

/** CCD-off negative control: fling past max velocity straight at the thin wall. */
const NEGATIVE_CONTROL: SoakConfig = {
  seed: 0xdead,
  durationSeconds: 4,
  maxLaunchSpeed: 80, // well past the ball's real max (18.4 m/s)
  cases: 4,
  bullet: false, // CCD OFF — the whole point of the control
  forceMode: "thin-wall", // aim every case straight at the thin wall
  stopOnFirstFailure: true, // first tunnel is enough; keep the test fast
};

/**
 * CCD-off FLIPPER negative control: drop the ball straight through the left bat at
 * max velocity. `flipperNegativeControl` isolates the flipper-swept invariant (it
 * suppresses the boundary check, which a CCD-off ball also trips). This proves the
 * flipper-swept check has TEETH: it fires on a real pass-through (D-03), and does
 * not lean on Planck's CCD. It says little about a bat in motion: all 47 tunnels
 * happen on step 2, and in 43 of them the bat turns slower than 2 rad/s. In the
 * other 4 it is sweeping (07-REVIEW-ROUND2 IN-14). The seed/cases are pinned so ≥1
 * case deterministically produces a flipper tunnel.
 */
const FLIPPER_NEGATIVE_CONTROL: SoakConfig = {
  seed: 0xcafe,
  durationSeconds: 1,
  // Well past the ball's real max (18.4 m/s). Retuned 80 -> 105 for the Phase-2
  // FEEL flipper (plan 02-01): the Phase-1 stress bat swept at ~40 rad/s, fast
  // enough that a case's bat could sweep OUT of a straight-down ball's path and
  // leave a clean intra-step tunnel at 80 m/s. The feel bat sweeps slower
  // (setFlipperMotor now maps to FLIPPER_UP_SPEED/RETURN_SPEED, D-05), so instead
  // the control relies on a launch fast enough that the ball clears the bat in a
  // SINGLE 120 Hz step with both endpoints clear of the (radius + halfWidth)
  // band — a genuine straight-through tunnel, robust to bat speed. 105 m/s sits in
  // the clean window (~100–115): slower straddles the bat at the far endpoint,
  // faster at the near one. Still isolates the flipper-swept invariant.
  maxLaunchSpeed: 105,
  cases: 48, // spread from mid-bat to tip; 47 of them tunnel the bat
  bullet: false, // CCD OFF — the whole point of the control
  flipperNegativeControl: true, // straight-through-the-bat launch; boundary isolated
};

function firstFailure(failures: readonly SoakFailure[]): SoakFailure {
  const f = failures[0];
  if (!f) throw new Error("expected at least one failure record");
  return f;
}

function firstFlipperFailure(failures: readonly SoakFailure[]): SoakFailure {
  const f = failures.find((x) => x.kind === "flipper");
  if (!f) throw new Error("expected at least one flipper escape record");
  return f;
}

describe("soak gate honesty — bounded green + CCD-off negative control", () => {
  it("bounded green: with CCD on the ball never escapes a short sweep", () => {
    const result = runSoak({
      seed: 0xb0a7,
      durationSeconds: 4,
      maxLaunchSpeed: 60,
      cases: 8,
      bullet: true,
    });

    expect(result.bullet).toBe(true);
    expect(result.failures).toEqual([]);
    expect(result.passed).toBe(true);
    // The sweep actually ran (not a vacuous pass).
    expect(result.casesRun).toBe(8);
    expect(result.simulatedSeconds).toBeGreaterThan(0);
    reportActivity("soak/green", soakCounts(result), ["flips", "wall", "flipper"], result.setup);
  });

  it("negative control: CCD off + max-velocity launch at the thin wall tunnels (gate goes RED)", () => {
    const result = runSoak(NEGATIVE_CONTROL);

    expect(result.bullet).toBe(false);
    expect(result.passed).toBe(false);
    expect(result.failures.length).toBeGreaterThan(0);

    const failure = firstFailure(result.failures);

    // A numeric, finite, replayable seed.
    expect(typeof failure.seed).toBe("number");
    expect(Number.isFinite(failure.seed)).toBe(true);

    // Full ball state captured (every field a finite number).
    const b = failure.ballState;
    for (const value of [b.id, b.x, b.y, b.vx, b.vy, b.radius, b.angle]) {
      expect(Number.isFinite(value)).toBe(true);
    }
    // It really tunnelled fast (past the ball's real max velocity).
    expect(Math.hypot(b.vx, b.vy)).toBeGreaterThan(10);

    // Full flipper state captured too (the flipper exists this phase).
    expect(failure.flipperState).not.toBeNull();
    expect(Number.isFinite(failure.flipperState?.angle ?? NaN)).toBe(true);

    // The breach was the (thin) boundary wall it was aimed at.
    expect(failure.kind).toBe("boundary");
    reportActivity(
      "soak/ccd-off",
      { failures: result.failures.length },
      ["failures"],
      result.setup,
    );
  });

  it("deterministic replay: re-running the logged seed reproduces the identical failure", () => {
    const original = firstFailure(runSoak(NEGATIVE_CONTROL).failures);

    // Replay the exact failing case by feeding its logged seed back in.
    const replayed = runSoak({ ...NEGATIVE_CONTROL, seeds: [original.seed] });

    expect(replayed.passed).toBe(false);
    const again = firstFailure(replayed.failures);

    expect(again.seed).toBe(original.seed);
    expect(again.step).toBe(original.step);
    expect(again.kind).toBe(original.kind);
    // Byte-identical ball state at the escape — the loop + PRNG are deterministic.
    expect(again.ballState).toEqual(original.ballState);
    expect(again.flipperState).toEqual(original.flipperState);
    reportActivity(
      "soak/ccd-off-replay",
      { failures: replayed.failures.length },
      ["failures"],
      replayed.setup,
    );
  });
});

/**
 * FLIPPER negative control — proves that the flipper-swept check can fail. With
 * CCD OFF a fast ball dropped straight at the bat DOES tunnel it, and the check
 * must report `passed === false` with a replayable seed + full state — the flipper
 * analogue of the wall control above. Without it a green gate could silently lean
 * on Planck's CCD (rejected by D-03).
 *
 * The bat is nearly still in 43 of the 47 tunnels (see FLIPPER_NEGATIVE_CONTROL).
 * The case the check samples the bat's path for, a ball passing where a sweeping
 * bat WAS within the step, is tested in `containment.test.ts`.
 */
describe("flipper-swept check honesty — CCD-off flipper negative control", () => {
  it("negative control: CCD off + straight-through launch tunnels the bat (the check goes RED)", () => {
    const result = runSoak(FLIPPER_NEGATIVE_CONTROL);

    expect(result.bullet).toBe(false);
    expect(result.passed).toBe(false);
    // At least one case tunnelled the BAT specifically (not a wall).
    expect(result.failures.some((f) => f.kind === "flipper")).toBe(true);

    const failure = firstFlipperFailure(result.failures);
    expect(failure.kind).toBe("flipper");

    // A numeric, finite, replayable seed.
    expect(typeof failure.seed).toBe("number");
    expect(Number.isFinite(failure.seed)).toBe(true);

    // Full ball state captured (every field a finite number).
    const b = failure.ballState;
    for (const value of [b.id, b.x, b.y, b.vx, b.vy, b.radius, b.angle]) {
      expect(Number.isFinite(value)).toBe(true);
    }
    // It really passed THROUGH the bat fast (past the ball's real max velocity).
    expect(Math.hypot(b.vx, b.vy)).toBeGreaterThan(10);

    // Full flipper state captured — the bat the ball tunnelled.
    expect(failure.flipperState).not.toBeNull();
    expect(Number.isFinite(failure.flipperState?.angle ?? NaN)).toBe(true);
    const tunnels = result.failures.filter((f) => f.kind === "flipper").length;
    reportActivity("soak/bat-ccd-off", { failures: tunnels }, ["failures"], result.setup);
  });

  it("deterministic replay: re-running the logged flipper seed reproduces the identical tunnel", () => {
    const original = firstFlipperFailure(runSoak(FLIPPER_NEGATIVE_CONTROL).failures);

    // Replay the exact failing case by feeding its logged seed back in.
    const replayed = runSoak({ ...FLIPPER_NEGATIVE_CONTROL, seeds: [original.seed] });

    expect(replayed.passed).toBe(false);
    const again = firstFailure(replayed.failures);

    expect(again.seed).toBe(original.seed);
    expect(again.step).toBe(original.step);
    expect(again.kind).toBe("flipper");
    // Byte-identical ball + flipper state at the escape (deterministic loop/PRNG).
    expect(again.ballState).toEqual(original.ballState);
    expect(again.flipperState).toEqual(original.flipperState);
    reportActivity(
      "soak/bat-ccd-off-replay",
      { failures: replayed.failures.length },
      ["failures"],
      replayed.setup,
    );
  });
});

/**
 * `driveBothBats`, the driver of the four soak gates: about half the cases use the
 * right bat, and the driven bat keeps sweeping wherever a ball leaves it.
 */
describe("driving both bats", () => {
  it("sweeps the driven bat in every case, and both bats take a turn", () => {
    const result = runSoak({
      seed: 0xb0a7,
      durationSeconds: 4,
      maxLaunchSpeed: 60,
      cases: 8,
      driveBothBats: true,
    });

    expect(result.failures).toEqual([]);
    expect(result.casesRun).toBe(8);
    expect(result.activity.sweptCases).toBe(8);
    reportActivity(
      "soak/both-bats",
      soakCounts(result),
      ["flips", "sweptBat0", "sweptBat1", "flipper0", "flipper1"],
      result.setup,
    );
  });

  it("sweeps a bat whose first command is a return to the rest limit it is already at", () => {
    // A failure record names its case's first motor direction, so the CCD-off
    // control gives the first seed that starts with a return.
    const start = runSoak(FLIPPER_NEGATIVE_CONTROL).failures.find(
      (f) => f.params.flipperDir === -1,
    );
    if (!start) throw new Error("expected a case that starts with a return");

    // With CCD on, the drop knocks the held bat down to its rest limit first.
    const drop = (extra: Partial<SoakConfig>) =>
      runSoak({
        ...FLIPPER_NEGATIVE_CONTROL,
        durationSeconds: 3,
        bullet: true,
        seeds: [start.seed],
        makeWorld: openBoxWorlds({ subStepping: true }).makeWorld,
        ...extra,
      });

    // The driver without the option keeps asking for that return, so the bat stays there.
    expect(drop({}).activity.sweptCases).toBe(0);

    const result = drop({ driveBothBats: true });
    expect(result.failures).toEqual([]);
    expect(result.activity.sweptCases).toBe(1);
    // It keeps going: a single sweep is what a too small turn-around band gives.
    expect(result.activity.flips).toBeGreaterThan(30);
    reportActivity("soak/from-rest", soakCounts(result), ["flips", "flipper"], result.setup);
  });
});
