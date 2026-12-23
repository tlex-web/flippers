---
phase: 07-updates-groundwork
reviewed: 2026-12-23T09:55:01Z
depth: standard
round: 2
diff_range: 4b613c9..13ca323
files_reviewed: 27
files_reviewed_list:
  - eslint.config.js
  - scripts/check.mjs
  - scripts/env-files.mjs
  - src/control/plunger-controller.test.ts
  - src/harness/activity.ts
  - src/harness/activity.test.ts
  - src/harness/flipper-feel.test.ts
  - src/harness/flipper-tunnel.gate.test.ts
  - src/harness/flipper-tunnel.test.ts
  - src/harness/open-proof-box.ts
  - src/harness/reactive-soak.test.ts
  - src/harness/reactive-table-soak.gate.test.ts
  - src/harness/reactive-world.ts
  - src/harness/replay-record.ts
  - src/harness/replay-v1.test.ts
  - src/harness/replays.record.ts
  - src/harness/sling-pinch.test.ts
  - src/harness/soak.gate.test.ts
  - src/harness/soak.ts
  - src/harness/soak.test.ts
  - src/harness/stability.test.ts
  - src/harness/table-soak.gate.test.ts
  - src/harness/table-soak.test.ts
  - src/physics/constants.ts
  - src/physics/planck-world.ts
  - src/sandbox/ball-size.test.ts
  - src/table/spec.ts
findings:
  critical: 0
  warning: 1
  info: 4
  total: 5
  necessity: 0
status: issues_found
---

# Phase 7: Code Review Report, Round 2

**Reviewed:** 2026-12-23T09:55:01Z
**Depth:** standard
**Files Reviewed:** 27
**Status:** issues_found

## Summary

All 13 findings listed as fixed are closed, and the wording and reporting parts of WR-03 are done. The wording part of WR-01 is done in the three places it names, but the same claim remains elsewhere (IN-14). The fixes broke nothing I could find. They changed no game code, only comments in `src/physics` and `src/table`.

The one warning concerns the replay recorder. Its new comment sends the next person to the `v1.0` tag, and that tag is on the wrong commit, here and on GitHub.

The reported driver fault is real: 50 of 210 FLIP-04 cases never sweep. Its cause is only partly described (IN-13), which matters for the Phase 8 fix.

"Measured" results come from probes run outside the repo at the gates' default seeds. The rest is from reading the code.

## Round 1 findings

| ID | Closed? | Basis |
|---|---|---|
| WR-01 (wording only) | Partly | `flipper-tunnel.test.ts`, the `soak.ts` option and the `planck-world.ts` option now say what the control shows. Other places do not: IN-14. |
| WR-02 | Yes | Measured: with the driven bat's motor held at 0, the FLIP-04, proof-box and table soaks all count 0 flips. The "no ball touched it" test is sound, because solid contacts are reported on every solve. The threshold stays very low: IN-12. |
| WR-03 (reporting only) | Yes | All four gates print and require `flipper0` and `flipper1`. The false claim about both bats is gone. |
| WR-04 | Yes | Kicks are counted per kind and each kind is required. A step with two kinds queued credits neither, so no kind can stand in for another. Measured again: 502 bumper, 204 sling, 129 post. |
| WR-05 | Yes | The pattern covers all 16 names the gates read. Speed and seed are on every soak line. |
| WR-06 | Yes | Both tests use the open box and require a bat first: 12 of 12 and 32 of 32. |
| IN-01 | Yes | The option comment names every rule that uses the shipped ball. |
| IN-03 | Yes | Read against Vite 8.4.5's `loadEnv`: the shell's value is removed first, so only a file can trigger the stop. A real file was not tried, because the guard blocks it. One wrong message: IN-15. |
| IN-04 | Yes | Measured: `--only format --build` and `--only size-0.10 --sizes` exit 1. `--only lint,build` runs both. |
| IN-05 | Yes | All listed sentences are corrected. The new FLIP-04 header sentence is not quite right: IN-13. |
| IN-06 | Yes | Every soak and stability line carries the ball it used. The callers left on the default all run the table's ball. |
| IN-07 | Yes | The remaining required counts in both files can be zero. |
| IN-08 | Yes | ESLint resolves both rules for `scripts/check.mjs`. |
| IN-09 | Yes, as asked | The version guard works and runs before the first write. What it promises is too much: WR-07. |
| IN-11 | Yes | All listed comments name the v1.0 ball, and the numbers in them are right. |

IN-02 and IN-10 were handed on unchanged and are not judged here.

## Narrative Findings (AI reviewer)

## Warnings

### WR-07: The recorder sends the next person to a `v1.0` tag that is not v1.0, and its guard does not check the game

**Classification:** WARNING
**File:** `src/harness/replays.record.ts:15-16`, `:46-61`
**Issue:** The IN-09 fix added "To add a scenario, record it on the v1.0 tag." The tag `v1.0` points at `3ccbc71`, a planning commit of 2026-11-19 from before Phase 3 was built. It has no `src/table`, `src/game`, `src/app` or `src/render`, and no recorder. `git ls-remote` shows the same commit on GitHub. `MILESTONES.md:12` says the tag is on the final archive commit.

So the instruction cannot be followed. The likely way around it is to install Planck 1.5.0 and Vite 8.1.4 on the current source. The guard accepts that, although its comment says it "throws unless that is exactly v1.0". It checks two package versions and the radius, not the game's source. From Phase 8 on, such a run would store new play as v1.0.

**Fix:** Name the commit the recordings were made on. `ec3f8e2` has the recorder and the v1.0 packages. Compared with the shipped `be2a2e4`, only its tests, `src/harness`, `package.json` scripts, `tsconfig.json` and `vite.config.ts` differ.

```ts
 * It also refuses to record on anything but the v1.0 packages and ball. It cannot
 * see a change to the game itself. To add a scenario, record it on commit ec3f8e2,
 * the last one with v1.0's packages and game, and copy the file over.
```

Change the comment on `v1Meta` to "Throws unless the packages and the ball are v1.0's." A stronger guard would replay the existing recordings first and refuse to write if any differs.

**Outside this review's files:** the tag itself is wrong. `ROADMAP.md:118` tells Phase 8 to keep it playable for side-by-side comparison, and at that commit there is no table to play. Moving a published tag is the user's decision.

## Info

### IN-12: One real sweep in 210 cases is enough to pass

**Classification:** Info
**File:** `src/harness/soak.gate.test.ts:75`; `src/harness/table-soak.gate.test.ts:74`; `src/harness/activity.ts:53-60`
**Issue:** `flips` only has to be above zero, and a normal run has over 14,000. Measured with a left bat that can never be raised:

| Run | Flips | Swept cases | Its `flips` requirement |
|---|---|---|---|
| Proof-box soak | 6 | 6 of 210 | met |
| Table soak | 1 | 1 of 210 | met |
| FLIP-04 | 0 | 0 of 210 | fails |
| Rules-live soak | 0 | 0 of 210 | fails |

`npm run check` as a whole would still go red through the last two. The number that shows the problem, `sweptCases`, is printed but not required, and the line does not say how many cases ran.
**Fix:** Assert a floor in each gate, for example `expect(result.activity.sweptCases).toBeGreaterThan(cases * 0.9)`. Today's values are 207, 210 and 210. FLIP-04 has 160 and needs its own floor until the driver is fixed. Print `cases=` beside `speed=`.

### IN-13: The driver fault has a second cause, and it also stalls cases that count as swept

**Classification:** Info
**File:** `src/harness/flipper-tunnel.gate.test.ts:13-15`; `src/harness/soak.ts:624-629`
**Issue:** Confirmed: 50 of 210 FLIP-04 cases and 3 of 210 proof-box cases never sweep, and none in the table soak. The explanation given covers 44 of the 50. Those start with the command to return to the rest limit the bat already lies on, and it never changes.

The other 6 are asked to raise at some point, 5 of them from the start. Then the bat moves toward its rest limit against the command, most likely pushed by the ball. The driver takes that for a sweep arriving there and reverses the command. From then on the bat is pressed against its rest limit. A Phase 8 fix that only picks a better starting direction would leave these cases.

The header also says the bat "sweeps back and forth" in the other 160 cases. In 22 of them it stands still for more than half a second at a stretch while the motor is commanded.
**Fix:** Change the header to "sweeps at least once in 160 cases", and mention both causes in `deferred-items.md`. In Phase 8, derive the direction from the bat's position: at the rest limit ask for a raise, at the raised limit ask for a return.

### IN-14: The claim that WR-01 corrected is still made in other places

**Classification:** Info
**File:** `src/harness/soak.test.ts:38-47`, `:157-168`; `src/harness/flipper-tunnel.gate.test.ts:68-69`, `:87`; `src/harness/soak.ts:613-615`; `src/physics/substep.test.ts:14-16`, `:152-153`; `src/harness/replay-scenarios.ts:683`
**Issue:**
- `soak.test.ts` says its CCD-off control sends the ball through "the fast moving bat". Measured: all 47 tunnels happen on step 2, and in 43 of them the bat turns slower than 2 rad/s. In 4 it is sweeping. This is the still bat of WR-01 again.
- The gate is still named a "peak-ω" soak in which "the fast bat never passes through the ball". Its own header now says the first hit nearly always meets a held bat. It does not say that the gate also passes with sub-stepping off. That is only in `flipper-tunnel.test.ts:41-43`.
- `soak.ts` still says the FLIP-04 gate exists to prove sub-stepping. `substep.test.ts` says the full proof is that gate, red at peak speed without sub-stepping.

The last two files were not touched by the fixes. They are listed because they repeat the same sentence.
**Fix:** Correct the wording now, or hand it to Phase 8 with the new control. Test names do not affect `check.mjs`, which reads the activity label.

### IN-15: The env-file stop gives the size checks a reason that is not true

**Classification:** Info
**File:** `scripts/check.mjs:137-145`
**Issue:** The size checks also run in mode `test`, so `--only size-0.10` stops when an env file sets a ball size there. The message says "these checks would not play the shipped ball". They never do, and the file could not change them: `run` passes the size through the environment, which wins over files in `loadEnv`. Stopping is safe, but needless and misleading.
**Fix:** Leave out checks that set their own size:

```js
const modes = [
  ...new Set(checks.filter((c) => c.ballRadius === undefined).map((c) => c.mode).filter(Boolean)),
];
```

---

_Reviewed: 2026-12-23T09:55:01Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
