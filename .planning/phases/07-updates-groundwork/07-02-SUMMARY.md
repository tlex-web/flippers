---
phase: 07-updates-groundwork
plan: 02
subsystem: infra
tags: [vite, planck, npm-audit, dependencies, replay, vitest, typescript-eslint]

requires:
  - phase: 07-01
    provides: Nine bit-exact v1.0 recordings with their comparison test, and npm run check
provides:
  - Vite 8.4.5 and Planck 1.5.1 as exact pins, each in its own commit
  - A lockfile with no npm audit advisory at any level
  - Proof that all nine v1.0 recordings still match bit for bit on the new packages
affects: [07-03, 07-04, 07-05, 07-06, 07-07, 07-08, phase 8 ball rescale]

actuals:
  tokens: 15640
  tasks: 3
  commits: 3
plan_head_before: 6d61e11520deb0336705e04a78794af2eb1413d5
plan_head_after: f6dd378d14425d8d4024ca520b842d9a6049f3d4

tech-stack:
  added: []
  patterns:
    - "One package bump per commit, committed only after npm run check -- --build passes on it"
    - "New lockfile names are listed and traced to the package that requires them"

key-files:
  created: []
  modified:
    - package.json
    - package-lock.json
    - .planning/PROJECT.md
    - src/physics/planck-world.ts
    - src/physics/flipper-response.test.ts

key-decisions:
  - "Vite 8.4.5 and Planck 1.5.1 are in place with play unchanged: all nine v1.0 recordings match bit for bit on both"
  - "The replay tests keep naming Planck 1.5.0 and Vite 8.1.4, because they state what the recordings were made on"

patterns-established:
  - "npm audit --audit-level=high is the advisory gate: high fails, moderate passes, an unreachable registry fails"

# Copied from the plan's requirements field. Later plans in this phase share both IDs,
# so REQUIREMENTS.md keeps them pending until those plans finish.
requirements-completed: [MAINT-01, MAINT-02]

coverage:
  - id: D1
    description: "The game builds, its dev server serves the page, and all tests and soak gates pass on Vite 8.4.5"
    requirement: "MAINT-01"
    verification:
      - kind: other
        ref: "npm run check -- --build (at the Vite commit, and again at both later commits)"
        status: pass
    human_judgment: false
  - id: D2
    description: "npm audit reports no critical or high advisory, and every installed package has a verified registry signature"
    requirement: "MAINT-01"
    verification:
      - kind: other
        ref: "npm audit --audit-level=high"
        status: pass
      - kind: other
        ref: "npm audit signatures"
        status: pass
    human_judgment: false
  - id: D3
    description: "The game runs on Planck 1.5.1 in its own commit, with every v1.0 recording matching bit for bit"
    requirement: "MAINT-02"
    verification:
      - kind: integration
        ref: "src/harness/replay-v1.test.ts (23 comparisons)"
        status: pass
      - kind: unit
        ref: "src/physics/flipper-response.test.ts"
        status: pass
      - kind: other
        ref: "npm run check -- --build"
        status: pass
    human_judgment: false

duration: 9min
completed: 2026-12-23
status: complete
---

# Phase 7 Plan 02: Vite, Audit Fix and Planck Updates Summary

**Vite 8.4.5, `npm audit fix` (16 advisories to 0) and Planck 1.5.1 in three separate commits, with all nine v1.0 recordings still matching bit for bit**

## Performance

- **Duration:** 9 min to the last task commit and its checks
- **Started:** 2026-12-23T00:39:11Z
- **Completed:** 2026-12-23T00:48:26Z
- **Tasks:** 3 of 3
- **Files:** 5 modified, none created
- **Size:** 15,640 tokens of diff (chars/4), nearly all lockfile. The estimate was 40,000.

## Accomplishments

- Vite is pinned to exactly 8.4.5. No config key needed changing, and the build and dev server printed no deprecation warning.
- `npm audit` went from 16 advisories to 0. `package.json` was not touched by the audit fix.
- Planck is pinned to exactly 1.5.1. Its changelog warns that some simulations may not replay identically; none of the nine recordings changed.

## Task Commits

1. **Task 1: Vite 8.4.5** - `3439de0` (build)
2. **Task 2: `npm audit fix`** - `6801f09` (build)
3. **Task 3: Planck 1.5.1** - `f6dd378` (build)

## Check Results

`npm run check -- --build` ran alone before each commit, on battery (67% at the start). No test ran out of time.

| Check | Vite 8.4.5 | + audit fix | + Planck 1.5.1 |
|---|---|---|---|
| typecheck | exit 0, 16.8 s | exit 0, 15.6 s | exit 0, 19.7 s |
| lint | exit 0, 17.4 s | exit 0, 17.6 s | exit 0, 21.9 s |
| format | exit 0, 16.3 s | exit 0, 14.8 s | exit 0, 20.6 s |
| soak | exit 0, 20.0 s | exit 0, 18.6 s | exit 0, 24.2 s |
| build | exit 0, 2.7 s | exit 0, 1.5 s | exit 0, 1.8 s |
| dev-server | exit 0, 8.6 s | exit 0, 7.0 s | exit 0, 7.5 s |
| test | exit 0, 40.2 s | exit 0, 38.5 s | exit 0, 39.2 s |

The JavaScript bundle is 309.04 kB on Vite 8.4.5 and 309.44 kB with Planck 1.5.1.

## Recordings on Planck 1.5.1

`replay-v1.test.ts` passed 24 of 24 straight after the install, before any other edit, and again on the final commit.

- At 60, 120 and 144 Hz: game, proof-box-loop, flipper-loop, plunger-steps, nudge, ball-search, sling-threshold
- Once each: proof-box-flippers, soak-cases

No recording was modified, deleted or renamed. `flipper-response.test.ts` passed 20 of 20, so the hinge-reset comment in `planck-world.ts` holds for 1.5.1.

## Audit

| State | Critical | High | Moderate | Total |
|---|---|---|---|---|
| Before | 2 | 4 | 10 | 16 |
| After Vite 8.4.5 | 1 | 2 | 9 | 12 |
| After `npm audit fix` | 0 | 0 | 0 | 0 |

`npm audit signatures`: all 187 installed packages have verified registry signatures.

What the gate does was checked against a local stand-in registry: no advisory exits 0, a moderate one exits 0, a high one exits 1, an unreachable registry exits 1.

**Names new to the lockfile:**

| Package | Commit | Required by |
|---|---|---|
| `napi-windows-process-start-time` 0.1.0 | Vite | `vite` (optional, Windows only). A native addon first published in November 2026, with registry provenance |
| `@rolldown/binding-android-arm-eabi` 1.5.1 | Vite | `rolldown` (optional, not installed here) |
| `@isaacs/nonrecursive-glob-match` 1.1.10 | audit fix | `minimatch` 11, through `@typescript-eslint/typescript-estree` |

All three are development-only. Six WebAssembly helper packages left the lockfile with the Vite update: `@emnapi/core`, `@emnapi/runtime`, `@emnapi/wasi-threads`, `@napi-rs/wasm-runtime`, `@tybys/wasm-util` and `tslib`.

The audit fix changed 29 packages inside their ranges, among them vitest to 4.1.12, the @typescript-eslint packages to 8.77.0, and minimatch from 10 to 11. No new lint rule fired.

## Files Created/Modified

- `package.json` - the two exact pins
- `package-lock.json` - the resolved tree
- `.planning/PROJECT.md` - the Stack line names Planck.js 1.5.1 and Vite 8.4.5
- `src/physics/planck-world.ts` - version number in the hinge-reset comment
- `src/physics/flipper-response.test.ts` - version number in the header comment and the describe title

## Decisions Made

- The replay tests keep naming Planck 1.5.0 and Vite 8.1.4 (see the deviation below).

## Deviations from Plan

**1. One verify command of task 3 fails as written, and was run in a corrected form**
- **Found during:** Task 3
- **Issue:** The command wants no `1.5.0` in any `.ts` file. It was written before 07-01, which added four mentions: `replay-v1.test.ts` lines 15 and 43, and `replay-record.test.ts` lines 17 and 181. They describe the recordings or are test data. Line 43 asserts the header of every recording, so changing it would break the test.
- **What was done:** The mentions stay. As written, the command exits 1. With `--exclude='replay-*.test.ts'` it exits 0, so no other old mention is left.
- **Files modified:** none

**Impact on plan:** None on the result. No code was changed for it.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 07-03 can start: the recordings now guard the code on the packages it will ship with.
- `CLAUDE.md` still names Planck 1.5.0 and Vite 8.1.4 (lines 35, 38, 90, 91 and 96). An agent may not change that file on its own, so this is for the user.
- `.planning/PROJECT.md` line 27 still lists the old `npm audit` advisories as a v1.0 known issue. The plan limited edits there to the Stack line.
- Nothing was pushed, so the live site still runs the old packages.

---
*Phase: 07-updates-groundwork*
*Completed: 2026-12-23*

## Self-Check: PASSED

All five modified files exist and all three commits are ancestors of HEAD.
