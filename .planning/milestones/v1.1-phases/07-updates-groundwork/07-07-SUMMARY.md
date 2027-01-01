---
phase: 07-updates-groundwork
plan: 07
subsystem: physics
tags: [ball-radius, build-setting, vite, env, validation, replay]

requires:
  - phase: 07-01
    provides: Nine bit-exact v1.0 recordings with their comparison test, and npm run check
  - phase: 07-04
    provides: A proof box that keeps its own 0.2 m ball
  - phase: 07-05
    provides: Table tests that follow BALL_RADIUS_M
  - phase: 07-06
    provides: "[activity] lines that name the ball radius a run used"
provides:
  - VITE_BALL_RADIUS_M, the one build setting for the table ball's radius
  - parseBallRadius(raw), with its default (0.2 m) and limits (0.05 to 0.2 m)
  - A start-up check in vite.config.ts that stops the dev server and the build on a bad value
  - A baseline of the failing table tests at 0.12, 0.10 and 0.09 m, for Phase 8
affects: [07-08, phase 8 ball rescale]

actuals:
  tokens: 1588
  tasks: 1
  commits: 1
plan_head_before: 3aa7d6fd79130c764bba476b0027c3f3d2837f61
plan_head_after: 0826da425e63c7e74e11ad36428cc3fbf0db6185

tech-stack:
  added: []
  patterns:
    - "A VITE_ setting is parsed by one import-free function, called by vite.config.ts at start-up and by the module that uses it"

key-files:
  created:
    - src/physics/ball-radius.ts
    - src/physics/ball-radius.test.ts
    - src/vite-env.d.ts
  modified:
    - src/physics/constants.ts
    - vite.config.ts
    - tsconfig.json

key-decisions:
  - "VITE_BALL_RADIUS_M chooses the table ball's radius: unset is exactly 0.2 m, and a blank, non-numeric or out-of-range value (0.05 to 0.2) stops the dev server and the build"
  - "tsconfig.json allows .ts import extensions, so vite.config.ts can import ball-radius.ts without a warning from Vite's config loader"

patterns-established:
  - "Settings fail loudly at start-up; only an absent setting means the default"

# Copied from the plan's requirements field. 07-08 may share the IDs, so
# REQUIREMENTS.md keeps them pending until the last declaring plan finishes.
requirements-completed: [MAINT-01, MAINT-02]

coverage:
  - id: D1
    description: "VITE_BALL_RADIUS_M sets the ball radius for tests and builds, and unset it is exactly 0.2 m"
    requirement: "MAINT-02"
    verification:
      - kind: unit
        ref: "src/physics/ball-radius.test.ts (17 tests)"
        status: pass
      - kind: other
        ref: "Production builds at 0.12, 0.10, 0.09, 0.05 and 0.2, and [activity] lines that name 0.12, 0.1 and 0.09"
        status: pass
    human_judgment: false
  - id: D2
    description: "A bad value stops the dev server and the build with an error naming the setting, the range and the value"
    requirement: "MAINT-02"
    verification:
      - kind: other
        ref: "Six bad values, each rejected by vite build; VITE_BALL_RADIUS_M=0.3 npm run dev exits 1"
        status: pass
    human_judgment: false
  - id: D3
    description: "The proof-box tests and all four soak gates pass at 0.12, 0.10 and 0.09 m"
    requirement: "MAINT-01"
    verification:
      - kind: integration
        ref: "68 of 68 tests in 10 files and 4 of 4 gates at each size, every [activity] line at the requested size"
        status: pass
    human_judgment: false
  - id: D4
    description: "At the three small sizes only the nine real-table test files fail"
    requirement: "MAINT-02"
    verification:
      - kind: integration
        ref: "Full unit suite at 0.12, 0.10 and 0.09 m (12, 23 and 15 failures, none outside the nine files)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Play at 0.2 m is unchanged"
    requirement: "MAINT-01"
    verification:
      - kind: integration
        ref: "src/harness/replay-v1.test.ts (24 tests, none skipped)"
        status: pass
      - kind: other
        ref: "npm run check -- --build"
        status: pass
    human_judgment: false
  - id: D6
    description: "A radius set in a git-ignored .env.local makes npm run check fail"
    requirement: "MAINT-01"
    verification:
      - kind: manual_procedural
        ref: "The .env.local acceptance criterion of 07-07-PLAN.md"
        status: unknown
    human_judgment: true
    rationale: "Not run: this session's secret-file guard refused the command"

duration: 8min
completed: 2026-12-23
status: complete
---

# Phase 7 Plan 07: One Build Setting for the Ball Size Summary

**`VITE_BALL_RADIUS_M` chooses the ball radius from 0.05 to 0.2 m, a bad value stops the dev server and the build at once, and without the setting all nine v1.0 recordings still match bit for bit**

One acceptance check did not run: the `.env.local` one (see Issues Encountered).

## Performance

- **Duration:** 8 min to the task commit
- **Started:** 2026-12-23T01:27:21Z
- **Completed:** 2026-12-23T01:35:35Z
- **Tasks:** 1 of 1
- **Files:** 6 changed (3 created, 3 modified)
- **Size:** 1,588 tokens of diff (chars/4). The estimate was 45,000.

## Accomplishments

- A size can be tried without editing code: `VITE_BALL_RADIUS_M=0.12 npm run dev` in Git Bash.
- The proof-box tests and the four gates pass at 0.12, 0.10 and 0.09 m, with the same proof-box counts as at 0.2 m.
- No test outside the nine real-table files still assumes a 0.2 m ball.

## Task Commits

1. **Task 1: The build setting VITE_BALL_RADIUS_M (step 9)** - `0826da4` (feat)

## Check Results

`npm run check -- --build` on the code that was then committed, setting unset: exit 0, nothing skipped, 39 `[activity]` lines.

| Check | Result |
|---|---|
| typecheck | exit 0, 12.8 s |
| lint | exit 0, 15.3 s |
| format | exit 0, 13.7 s |
| soak | exit 0, 16.2 s |
| build | exit 0, 1.1 s |
| dev-server | exit 0, 5.9 s |
| test | exit 0, 29.8 s |

| Other check | Result |
|---|---|
| Replay and ball-radius tests, setting unset | 41 of 41 |
| Build with `abc`, `0.3`, `0.04`, blank, two spaces, `NaN` | 6 of 6 rejected with the setting's own error |
| Build with 0.12, 0.10, 0.09, 0.05, 0.2 | 5 of 5 built |
| Proof-box tests at 0.12, 0.10, 0.09 m | 68 of 68 each; 13 of 13 activity lines at the requested size |
| Soak gates at 0.12, 0.10, 0.09 m | 4 of 4 each; 4 of 4 activity lines at the requested size |
| `replay-v1.test.ts` at 0.12 m | 23 comparisons skipped, reason printed |
| Setting in `deploy.yml`, tracked `.env*` files, changed recordings | none |
| `.env.local` with 0.12 makes `npm run check` fail | **not run** |

The dev server with a bad value, `VITE_BALL_RADIUS_M=0.3 npm run dev`, exits 1:

```
failed to load config from C:\Users\aster\projects-source\flippers\vite.config.ts
error when starting dev server:
  Error: VITE_BALL_RADIUS_M must be a number from 0.05 to 0.2 (metres), got "0.3".
```

The skip message at 0.12 m:

```
v1.0 replays skipped: the ball radius is 0.12 m, recorded at 0.2 m
```

## Failing Tests per Size, for Phase 8

Full unit suite, one run per size, limits raised to 60 s on the command line as the plan says. The totals equal the plan's scratch measurement.

| Test file | 0.12 m | 0.10 m | 0.09 m |
|---|---|---|---|
| `src/game/ball-search.table.test.ts` | 4 | 4 | 4 |
| `src/game/reactive-table.test.ts` | 2 | 4 | 3 |
| `src/harness/root-shot.test.ts` | 2 | 2 | 2 |
| `src/harness/sling-pinch.test.ts` | 0 | 2 | 0 |
| `src/sandbox/game-e2e.test.ts` | 3 | 6 | 2 |
| `src/sandbox/game.determinism.test.ts` | 0 | 1 | 1 |
| `src/sandbox/presentation.determinism.test.ts` | 0 | 2 | 2 |
| `src/sandbox/skill-shot-e2e.test.ts` | 0 | 1 | 0 |
| `src/table/table-world.test.ts` | 1 | 1 | 1 |
| **Total** | **12** | **23** | **15** |

- The determinism failures are not differences between frame rates. The scripted game is still playing when the script ends, so the "game over" and high-score assertions fail. These tests neither prove nor disprove determinism at those sizes.
- `table-world` at 0.09 m: a dropped ball is still in play after 30 s, at (2.209, 5.334). The refitted table must not trap a ball there.

## Files Created/Modified

- `src/physics/ball-radius.ts` - `parseBallRadius`, its default and its limits
- `src/physics/ball-radius.test.ts` - 17 tests; the last is skipped when the setting is present
- `src/vite-env.d.ts` - the setting's type
- `src/physics/constants.ts` - `BALL_RADIUS_M` reads the setting; new comment
- `vite.config.ts` - checks the setting at start-up; the returned config is unchanged
- `tsconfig.json` - `allowImportingTsExtensions`

## Decisions Made

None beyond the plan's own and the `tsconfig.json` option below.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The new import made Vite print a warning on every start**
- **Found during:** Task 1
- **Issue:** Vite 8.4.5 warns that `./src/physics/ball-radius` without an extension will not load with its native config loader, a future default.
- **Fix:** The import names `ball-radius.ts`, and `tsconfig.json`, which the plan did not list, allows that. The project never emits from `tsc`, so the option only affects type checking.
- **Files modified:** `vite.config.ts`, `tsconfig.json`
- **Verification:** The warning is gone; typecheck, lint and build pass.
- **Committed in:** `0826da4`

**Total deviations:** 1 auto-fixed. **Impact:** one extra config line.

## Issues Encountered

- **The `.env.local` check did not run.** This session's guard for secret files refused the command before it started, so no file was written. Still unproven here: that a radius in `.env.local` makes `npm run check` fail. The plan measured that such a value reaches Vitest, and a 0.12 m ball was seen here to skip 23 comparisons. To close it, put `VITE_BALL_RADIUS_M=0.12` in a new `.env.local`, run `npm run check -- --only test`, expect exit 1 with skipped tests, and delete the file.
- **Builds cannot overlap.** Vite 8.4.5 allows one build per project at a time, even with separate output folders. The first attempt ran them side by side and most stopped on that lock; the plan's sequential command then passed.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 07-08 can start.
- Below 0.2 m the table is only for trying out: `npm test` is expected to fail there until Phase 8.
- Nothing was pushed.

---
*Phase: 07-updates-groundwork*
*Completed: 2026-12-23*

## Self-Check: PASSED

All 6 files exist and the commit is an ancestor of HEAD. The one acceptance check that did not run is listed above.
