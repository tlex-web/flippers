---
phase: 07-updates-groundwork
fixed_at: 2026-12-23T09:44:33Z
review_path: .planning/phases/07-updates-groundwork/07-REVIEW.md
iteration: 1
findings_in_scope: 17
fixed: 13
skipped: 4
status: partial
---

# Phase 7: Code Review Fix Report

**Fixed at:** 2026-12-23T09:44:33Z
**Source review:** .planning/phases/07-updates-groundwork/07-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 17
- Fixed: 13
- Skipped: 4 (WR-01 and WR-03 got their wording and reporting part now; the rest has an owner)

No change to how the game plays. In `src/` outside tests and `src/harness/`, only comments changed (compared with comments stripped). No recording changed, no assertion was loosened except the never-zero counts of IN-07, no time limit was raised, no dependency was added.

**Verification:** on the main working tree, at `138e980`, `npm run check -- --build --sizes` exits 0 with all ten lines 0. The mutations ran in copies outside the repo.

## New finding: in 50 of 210 cases the FLIP-04 bat never sweeps

Counting honestly (WR-02) showed something the review did not name. In 50 of the 210 FLIP-04 gate cases, and in 3 of the 210 proof-box soak cases, the driven bat makes no sweep at all. The driver in `soak.ts` turns around only when it sees the bat move toward a limit. When a case starts by pressing the bat against the limit it already rests on, the bat does not move, so the driver never turns around.

No check fails: the run as a whole has 10,465 real sweeps. Fixing it changes motor commands, which was out of bounds here and could move the `soak-cases` recording. The activity line now prints `sweptCases`, and the gate's header says it. Best owner: Phase 8, with the other driver changes.

## Fixed Issues

### WR-02: `flips` counts motor commands, so a bat that never moves still passes every gate

**Files modified:** `src/harness/soak.ts`, `src/harness/activity.test.ts`
**Commit:** aebc311
**Applied fix:** A flip is now one sweep, up or down, read from the driven bat's angle. It counts only when the bat moves the way the motor asks, at the motor's own speed (within 10%), in a step where no ball touched that bat. The review's half-speed threshold was tried first: with a dead motor the ball still produced 14, 2 and 2 "flips" in three gates.
**Proof:** With the driven bat's motor held at 0, all four gates count 0 flips and fail. In the real runs the count drops slightly, for example 14,940 to 14,725 in the soak gate.

### WR-04: The rules-live gate passes with every bumper and sling kick missing

**Files modified:** `src/harness/reactive-world.ts`, `src/harness/reactive-table-soak.gate.test.ts`, `src/harness/reactive-soak.test.ts`
**Commit:** a4645b8
**Applied fix:** `ReactiveSoakWorld` counts each applied impulse by the kind of element that gave it. If two kinds are queued in the same step, the kick counts in the total only. The gate requires bumper and slingshot contacts, `bumperKicks`, `slingKicks` and `postKicks`. The short test requires the same counts: its run reaches all of them (29 bumper kicks, 17 sling kicks, 11 post saves), so there is none it has to leave out.
**Proof:** Without bumper kicks the gate and the short test fail on `bumperKicks`; without sling kicks both fail on `slingKicks`. The gate now shows 502 bumper kicks, 204 sling kicks and 129 post saves.

### WR-05: Gate settings left in the shell can empty the soak check, and nothing shows it

**Files modified:** `scripts/check.mjs`, `src/harness/activity.ts`, `src/harness/activity.test.ts`, `src/harness/soak.ts`
**Commit:** 0eb947e
**Applied fix:** `check.mjs` drops all 16 gate settings, as it does with the ball size. Every soak prints `speed=` and `seed=` on its activity line, so a gate run by hand shows them too.
**Proof:** The review's command with three low speeds gives the same four activity lines as a run without them.

### WR-06: The short FLIP-04 green test still flings the ball at a wall

**Files modified:** `src/harness/open-proof-box.ts` (new), `src/harness/flipper-tunnel.test.ts`, `src/harness/flipper-tunnel.gate.test.ts`, `src/harness/flipper-feel.test.ts`
**Commit:** 42b6152
**Applied fix:** The open proof box and its first-contact world are in one shared file. The green test and the CCD-on arm of the isolation test use them and require a bat as the first contact in every case. `flipper-feel.test.ts` uses the shared box too.
**Proof:** 12 of 12 and 32 of 32 cases hit a bat first, the second with 1,040 bat contacts, as the review measured. With wall 3 back in the box, both tests fail with 0 of 12 and 0 of 32.

### IN-01: Hit thresholds and cue strength still assume the shipped ball

**Files modified:** `src/physics/planck-world.ts`
**Commit:** e7ab08b
**Applied fix:** The `ballRadius` option says that only the physics follows it. The sling threshold, flash and sound strength and the ball-save exit test use the shipped ball. Comment only.

### IN-03: The `.env.local` case is still unproven, and a build would not show it

**Files modified:** `scripts/check.mjs`, `scripts/env-files.mjs` (new)
**Commit:** 1ac8319
**Applied fix:** Before it starts anything, `check.mjs` asks Vite's `loadEnv` for each mode it is about to run (production, development, test) and stops with a clear message when a file sets `VITE_BALL_RADIUS_M`. The shell's values are taken away first and put back afterwards, so a size in the shell is still dropped and not refused.
**Proof:** With a stubbed loader: nothing set, shell only, file only, one mode only, file and shell, and a blank value all give the right answer. In a copy whose loader reports a size for production, `--only build` exits 1 with the message and `--only size-0.10` still runs. With a size in the shell, `--only soak,build,size-0.10` exits 0. **Not run:** the case with a real file, because the secret-file guard blocks it.

### IN-04: `--only` silently ignores `--build` and `--sizes`

**Files modified:** `scripts/check.mjs`
**Commit:** c200903
**Applied fix:** `--only` together with `--build` or `--sizes` stops with a message that says to name the checks in `--only`.
**Proof:** `--only format --build` exits 1; `--only format` still exits 0.

### IN-05: Comments that this phase made untrue

**Files modified:** `src/harness/reactive-world.ts`, `src/harness/reactive-soak.test.ts`, `src/harness/reactive-table-soak.gate.test.ts`, `src/harness/soak.ts`, `src/harness/flipper-tunnel.gate.test.ts`, `src/control/plunger-controller.test.ts`
**Commit:** 8835fd3
**Applied fix:** All listed sentences are corrected. The FLIP-04 gate's header no longer says that its bat sweeps in every case.

### IN-06: Two gates print a ball size they did not use

**Files modified:** `src/harness/activity.ts`, `src/harness/activity.test.ts`, `src/harness/soak.ts`, `src/harness/stability.test.ts` and the seven soak and flipper-tunnel test files
**Commit:** dab8be4
**Applied fix:** A soak result carries the radius of the ball it simulated, and the activity line prints that. The stability probe passes the proof box's own radius.
**Proof:** With the setting at 0.09, the soak, flipper-tunnel and stability lines print `ball=0.2`, and the table lines print `ball=0.09`.

### IN-07: Some required counts can never be zero

**Files modified:** `src/harness/sling-pinch.test.ts`, `src/sandbox/ball-size.test.ts`
**Commit:** f674e42
**Applied fix:** The counts are still printed. `sling-pinch` requires `live`; `ball-size` requires `contacts` and `flips`.

### IN-08: `scripts/check.mjs` is neither linted nor type-checked

**Files modified:** `eslint.config.js`
**Commit:** 01b900f
**Applied fix:** `no-undef` and `no-unused-vars` cover `scripts/**/*.mjs`. The five Node globals are listed by hand. The scripts are still not type-checked.
**Proof:** A misspelled name in a copy of the script makes `eslint .` exit 1.

### IN-09: The recorder would store today's play as v1.0

**Files modified:** `src/harness/replays.record.ts`, `src/harness/replay-record.ts`, `src/harness/replay-v1.test.ts`
**Commit:** 6fb2b95
**Applied fix:** The recorder throws before its first write unless Planck is 1.5.0, Vite is 8.1.4 and the radius is 0.2. `replay-v1.test.ts` checks the headers against the same values.
**Proof:** In a copy with one recording removed, it refuses ("planck is 1.5.1, v1.0 had 1.5.0"), exits non-zero and writes nothing.

### IN-11: Constants documented as multiples of a radius that can now change

**Files modified:** `src/physics/constants.ts`, `src/table/spec.ts`, and re-wrapped comment lines in five harness files
**Commit:** 138e980
**Applied fix:** The comments on bat length, bat width, motor torque, sub-step count and cap, ball mass, chute, drain line and bumper radius name the v1.0 ball. Comments only.

## Skipped Issues

### WR-01: The sub-stepping red control works through the wrong bat

**File:** `src/harness/flipper-tunnel.test.ts:40-54`
**Reason:** The new control goes to Phase 8, with the two open FLIP-04 items in `deferred-items.md`.
**Done now (ec1a189):** The test, `soak.ts` and the `subStepping` option no longer claim that the control shows protection from a rotating bat. They say what it shows: N = 2, taken from the other bat's motor, halves the ball's own step past a bat that is held still. The sub-stepping-off lines print flips and bat contacts (0 and 0) without requiring them. Confirmed again: with the right bat's motor stopped, the sub-stepping-on arm tunnels too.
**Phase 8 gets:** A control in which the bat is already sweeping when the ball arrives and the other bat's motor is stopped, opt-in in `soak.ts`.
**Original issue:** In all 32 cases the tunnel happens on step 2, before the driver has started the left bat, and sub-stepping takes N = 2 from the right bat's construction motor.

### WR-03: The right bat is never driven in any soak gate, and most bat contacts are on it

**File:** `src/harness/soak.ts:584-607`
**Reason:** Driving and aiming at the right bat goes to Phase 8.
**Done now (f8f1473):** The activity line prints `flipper0` and `flipper1` beside their sum, and all four gates require both. The comments that claimed coverage of both bats now say that the right one is never driven.
**Phase 8 gets:** Driving and aiming at both bats, in a new option so the `soak-cases` recording stays as it is. The driver fault described above belongs with it.
**Original issue:** The driver commands `flippers[0]` only, and the activity line summed both bats, so the report did not show it.

### IN-02: `addBall` accepts any radius, and a smaller one gets too few sub-steps

**File:** `src/physics/planck-world.ts:629-631`
**Reason:** Assigned to Phase 8. Nothing was changed.
**Original issue:** `BallSpec.radius` is not checked, and the sub-step limit follows the world's radius only.

### IN-10: The `main.ts` composition is copied once more

**File:** `src/sandbox/ball-size.test.ts:47-141`
**Reason:** Assigned to Phase 9. Nothing was changed.
**Original issue:** This phase added two more hand-written copies of the wiring between input, flippers, plunger, router, session and rules.

---

_Fixed: 2026-12-23T09:44:33Z_
_Fixer: Claude (gsd-executor)_
_Iteration: 1_
