import { describe, it, expect, vi } from "vitest";

import { FIXED_DT } from "../physics/constants";
import { reportActivity } from "./activity";
import { openBoxWorlds } from "./open-proof-box";
import { runSoak, soakCounts } from "./soak";
import type { SoakConfig, SoakFailure, SoakResult } from "./soak";

// Heavy simulation suite: the 5 s default timeout is too tight under load, so
// this file alone gets 30 s (05-REVIEW IN-07; the fast suites keep the default).
vi.setConfig({ testTimeout: 30_000 });

/**
 * FLIP-04 honesty tests, the short counterparts of the full `npm run soak` FLIP-04
 * gate. They DO run in the default `npm test`.
 *
 * ── The proof: a bat that is already sweeping ──
 *
 * The last describe drops the ball onto a bat in mid-raise, at speeds play can reach
 * and at the candidate ball sizes. With sub-stepping no ball changes sides of the bat;
 * without it at least 4 in 100 do. Only `subStepping` differs, so this is the control
 * that fails when the guard against a sweeping bat breaks.
 *
 * ── The older fling at 92 to 105 m/s: a sampling control on a still bat ──
 *
 *   1. Bounded GREEN: with CCD and sub-stepping on, a 105 m/s fling at the left bat
 *      never passes it within one step.
 *   2. SAMPLING CONTROL: with CCD off, a 92 m/s fling jumps over the bat when
 *      sub-stepping is off and does not when it is on.
 *   3. Deterministic REPLAY: re-running the logged seed reproduces the identical
 *      failure (same step, byte-identical ball + flipper state).
 *
 * What it can see: a clean pass within one step (`flipperSweptTunnel`), and that a
 * second sample on the ball's path prevents it.
 *
 * What it cannot see:
 *   - Anything about a sweeping bat. In all 32 cases of the control the ball arrives on
 *     step 2, before the driver starts the bat. Sub-stepping picks N = 2 only because
 *     the RIGHT bat, which is not driven here, still runs on its construction motor.
 *     With that motor stopped, the sub-stepping-on arm tunnels in 32 of 32 cases too
 *     (07-REVIEW WR-01).
 *   - A ball that sinks into the bat and slides out steps later. At 40 to 105 m/s a
 *     0.2 m ball does that to a sweeping bat in 629 of 5,000 cases with every
 *     protection on. Play does not reach such speeds; the gate's header names the limit.
 *
 * CCD is off in both arms because with it on the one-step check never trips,
 * sub-stepping or not (210 of 210 cases green at 92, 105 and 130 m/s in the open proof
 * box): Planck's translational CCD catches the ball.
 *
 * The launch speed (92 m/s) sits in the window (89-95 m/s) where a whole step
 * carries the ball past the bat and half a step does not.
 */

const TEETH_SEED = 0xf11;
const TEETH_SPEED = 92; // in the window: half a step meets the bat, a whole one jumps it
const TEETH_CASES = 32; // pinned: OFF yields 32/32 flipper tunnels, ON yields 0

/**
 * The shared base of the sampling control: drop the ball straight at the left bat, which
 * is still held when the ball arrives, with the boundary check suppressed and CCD
 * OFF. Only `subStepping` differs between the two arms.
 */
const TEETH_BASE: SoakConfig = {
  seed: TEETH_SEED,
  durationSeconds: 1,
  maxLaunchSpeed: TEETH_SPEED,
  cases: TEETH_CASES,
  bullet: false, // CCD off in BOTH arms → sub-stepping is the sole differentiator
  flipperNegativeControl: true, // drop the ball at the bat, ignore the boundary
};

const SUBSTEP_ON: SoakConfig = { ...TEETH_BASE, subStepping: true };
const SUBSTEP_OFF: SoakConfig = { ...TEETH_BASE, subStepping: false };

function flipperFailures(failures: readonly SoakFailure[]): SoakFailure[] {
  return failures.filter((f) => f.kind === "flipper");
}

function batContacts(result: SoakResult): number {
  return result.activity.contacts.flipper ?? 0;
}

function firstFlipperFailure(failures: readonly SoakFailure[]): SoakFailure {
  const f = failures.find((x) => x.kind === "flipper");
  if (!f) throw new Error("expected at least one flipper escape record");
  return f;
}

describe("FLIP-04 bounded green — no fling passes the bat within one step", () => {
  it("CCD + sub-stepping ON: no bat ever passes through the ball (short sweep)", () => {
    const box = openBoxWorlds({ subStepping: true });
    const result = runSoak({
      seed: 0xb0a7,
      durationSeconds: 3, // as in the gate
      maxLaunchSpeed: 105, // far past play; the gate runs at play speeds
      cases: 12,
      bullet: true,
      flipperNegativeControl: true,
      makeWorld: box.makeWorld,
    });

    expect(result.bullet).toBe(true);
    expect(result.passed).toBe(true);
    expect(flipperFailures(result.failures)).toEqual([]);
    // Non-vacuous: the sweep actually ran.
    expect(result.casesRun).toBe(12);
    expect(result.simulatedSeconds).toBeGreaterThan(0);
    // Every drop reached a bat before anything else could slow it down.
    const batFirst = box.batFirst();
    expect(batFirst, "cases whose first contact is a bat").toBe(12);
    reportActivity(
      "flipper-tunnel/green",
      { ...soakCounts(result), batFirst },
      ["flips", "flipper", "batFirst"],
      result.setup,
    );
  });
});

describe("FLIP-04 sampling control — the extra sample stops the ball at a still bat, RED when forced OFF", () => {
  it("sub-stepping ON (CCD off): no case tunnels", () => {
    const result = runSoak(SUBSTEP_ON);

    // N = 2, from the right bat's speed, halves the ball's step (see the header).
    expect(result.passed).toBe(true);
    expect(flipperFailures(result.failures)).toEqual([]);
    expect(result.casesRun).toBe(TEETH_CASES);
    // The bat is held here: the ball spins it, the motor does not.
    expect(result.activity.turningHits).toBe(0);
    reportActivity(
      "flipper-tunnel/substep-on",
      soakCounts(result),
      ["flips", "flipper"],
      result.setup,
    );
  });

  it("sub-stepping OFF (CCD off) tunnels the bat with a replayable seed + full state (gate goes RED)", () => {
    const result = runSoak(SUBSTEP_OFF);

    expect(result.bullet).toBe(false);
    expect(result.passed).toBe(false);
    // At least one case tunnelled a FLIPPER specifically (not a wall — the
    // boundary check is suppressed in this flipper-primary drive).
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
    // It really passed THROUGH the bat fast, and was not left lying behind it.
    expect(Math.hypot(b.vx, b.vy)).toBeGreaterThan(10);

    // Full flipper state captured — the bat the ball tunnelled.
    expect(failure.flipperState).not.toBeNull();
    expect(Number.isFinite(failure.flipperState?.angle ?? NaN)).toBe(true);
    for (const value of [
      failure.flipperState?.pivotX ?? NaN,
      failure.flipperState?.pivotY ?? NaN,
      failure.flipperState?.length ?? NaN,
      failure.flipperState?.halfWidth ?? NaN,
    ]) {
      expect(Number.isFinite(value)).toBe(true);
    }
    const tunnels = flipperFailures(result.failures).length;
    // Flips and bat contacts are printed, not required: both are 0, because every
    // case ends on step 2, before the driver starts the bat.
    reportActivity(
      "flipper-tunnel/substep-off",
      { failures: tunnels, flips: result.activity.flips, flipper: batContacts(result) },
      ["failures"],
      result.setup,
    );
  });

  it("isolation: only sub-stepping flips the outcome — CCD is off in BOTH arms, and with CCD ON the same fling stays green", () => {
    // The two arms differ ONLY in `subStepping` (CCD off in both), yet ON holds
    // and OFF tunnels: the extra sample on the ball's path makes the difference.
    const on = runSoak(SUBSTEP_ON);
    const off = runSoak(SUBSTEP_OFF);
    expect(on.passed).toBe(true);
    expect(off.passed).toBe(false);
    expect(flipperFailures(off.failures).length).toBeGreaterThan(
      flipperFailures(on.failures).length,
    );

    // And the reason the control must turn CCD OFF to see this: with CCD ON,
    // Planck's translational CCD catches the fling regardless of sub-stepping, so
    // even sub-stepping OFF stays green (a bullet:true control could never go red).
    // In the open box: in the full one the thin wall above the bat catches it.
    const box = openBoxWorlds({ subStepping: false });
    const ccdOnSubstepOff = runSoak({ ...TEETH_BASE, bullet: true, makeWorld: box.makeWorld });
    expect(ccdOnSubstepOff.passed).toBe(true);
    expect(flipperFailures(ccdOnSubstepOff.failures)).toEqual([]);
    const ccdOnBatFirst = box.batFirst();
    expect(ccdOnBatFirst, "cases whose first contact is a bat").toBe(TEETH_CASES);
    reportActivity(
      "flipper-tunnel/isolation",
      {
        failures: flipperFailures(off.failures).length,
        offFlips: off.activity.flips,
        offFlipper: batContacts(off),
        onFlips: on.activity.flips,
        onFlipper: batContacts(on),
        ccdOnFlips: ccdOnSubstepOff.activity.flips,
        ccdOnFlipper: batContacts(ccdOnSubstepOff),
        ccdOnBatFirst,
      },
      ["failures", "onFlips", "onFlipper", "ccdOnFlips", "ccdOnFlipper", "ccdOnBatFirst"],
      on.setup,
    );
  });

  it("deterministic replay: re-running the logged flipper seed reproduces the identical tunnel", () => {
    const original = firstFlipperFailure(runSoak(SUBSTEP_OFF).failures);

    // Replay the exact failing case by feeding its logged seed back in.
    const replayed = runSoak({ ...SUBSTEP_OFF, seeds: [original.seed] });

    expect(replayed.passed).toBe(false);
    const again = firstFlipperFailure(replayed.failures);

    expect(again.seed).toBe(original.seed);
    expect(again.step).toBe(original.step);
    expect(again.kind).toBe("flipper");
    // Byte-identical ball + flipper state at the escape (deterministic loop/PRNG).
    expect(again.ballState).toEqual(original.ballState);
    expect(again.flipperState).toEqual(original.flipperState);
    reportActivity(
      "flipper-tunnel/substep-off-replay",
      { failures: replayed.failures.length },
      ["failures"],
      replayed.setup,
    );
  });
});

/**
 * The proof that sub-stepping keeps a sweeping bat from passing through the ball. The
 * raise and the fall start together, so in most cases the ball meets the bat in
 * mid-sweep (`turningHits`). The two arms differ only in `subStepping`; CCD is off in
 * both, and the other bat's motor is stopped, so it cannot add a sub-step.
 *
 * It runs at the candidate ball sizes and at speeds play can reach. The proof box's
 * 0.2 m ball shows the effect only above 20 m/s, so it is left out.
 */
describe("FLIP-04 sub-stepping control — a bat that is already sweeping", () => {
  const CASES = 1000;

  it("refuses a drop without the driver that does the sweep", () => {
    expect(() =>
      runSoak({
        seed: 1,
        durationSeconds: 1,
        maxLaunchSpeed: 20,
        cases: 1,
        dropOntoSweepingBat: true,
      }),
    ).toThrow(/needs driveBothBats/);
  });

  it.each([0.12, 0.1, 0.09])(
    "a %s m ball never changes sides with sub-stepping, and does without it",
    (ballRadius) => {
      const arm = (subStepping: boolean) =>
        runSoak({
          seed: 0x5eed,
          durationSeconds: 30 * FIXED_DT,
          maxLaunchSpeed: 20, // cases fall at 12 to 20 m/s
          cases: CASES,
          bullet: false,
          driveBothBats: true,
          dropOntoSweepingBat: true,
          checkBatSides: true,
          makeWorld: openBoxWorlds({ ballRadius, subStepping }).makeWorld,
        });
      const on = arm(true);
      const off = arm(false);
      const through = off.failures.filter((f) => f.kind === "flipper-side").length;

      expect(on.casesRun).toBe(CASES);
      expect(off.casesRun).toBe(CASES);
      expect(on.failures).toEqual([]);
      // Soft, so the counts below still print.
      expect.soft(through, "side changes without sub-stepping").toBeGreaterThanOrEqual(40);
      expect
        .soft(on.activity.turningHits, "cases whose first hit meets a turning bat")
        .toBeGreaterThanOrEqual(CASES / 2);
      reportActivity(
        `flipper-tunnel/turning-${ballRadius.toFixed(2)}`,
        {
          offFailures: through,
          onFailures: on.failures.length,
          turningHits: on.activity.turningHits,
          offTurningHits: off.activity.turningHits,
        },
        ["offFailures", "turningHits"],
        on.setup,
      );
    },
  );
});
