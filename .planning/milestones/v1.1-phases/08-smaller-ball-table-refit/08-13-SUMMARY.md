---
phase: 08-smaller-ball-table-refit
plan: 13
subsystem: physics
tags: [ball-size, default, replay, failing-controls, check-runner]

requires:
  - phase: 08-11
    provides: the user's yes to 0.10 m, and the answer that the v1.0 comparison is retired
  - phase: 08-09
    provides: the table that is built around the ball radius
  - phase: 08-12
    provides: the note that no second refit round was needed, so no number was retuned
provides:
  - "DEFAULT_BALL_RADIUS_M = 0.1: a build with no setting plays the 0.10 m ball on the refitted table"
  - "Column shipped in the table Failing controls of 08-MEASUREMENTS.md"
  - "npm run check -- --with-skipped-tests runs ball-radius.test.ts instead of the deleted v1.0 comparison"
affects: [08-14 v1.0 branch removal, 08-15 v1.0-only cases, 08-18 v1.1 recordings, phase 9]

# chars/4 over the diff of the two task commits
actuals:
  tokens: 3372
  tasks: 2
  commits: 2
plan_head_before: 5f8650f248181151bba31dbd0b6a06c67734a58b
plan_head_after: 390d4571d285f4db199ae922e9c9b39af62f8d92

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - src/physics/ball-radius.ts
    - src/physics/ball-radius.test.ts
    - src/physics/constants.ts
    - src/vite-env.d.ts
    - scripts/check.mjs
    - .planning/phases/08-smaller-ball-table-refit/08-MEASUREMENTS.md
  deleted:
    - src/harness/replay-v1.test.ts

key-decisions:
  - "The 0.10 m ball is the default from 0be3140 on, and the bit-for-bit comparison with v1.0 ended in the same commit; the nine recordings stay, unedited"
  - "The skipped-test control of npm run check runs one case of ball-radius.test.ts, which skips the other 16"

patterns-established: []

# Copied from the plan's requirements field. Both stay open until the later plans that share them are done.
requirements-completed: [BALL-01, BALL-05]

coverage:
  - id: D1
    description: "A build with no setting has the 0.10 m ball, the size of the last ship verdict"
    requirement: "BALL-01"
    verification:
      - kind: unit
        ref: "src/physics/ball-radius.test.ts#the shipped ball is exactly 0.1 m (skipped when VITE_BALL_RADIUS_M is set)"
        status: pass
      - kind: other
        ref: "the default in ball-radius.ts compared with the last Ship verdict line (exit 0), and the radius read in the built bundle (0.1)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every check passes at the shipped size, with no skipped test"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "npm run check -- --build --sizes (10 of 10 checks exit 0, before and after the commit)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every deliberately failing control fails at the shipped size, with its number on record"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "npx vitest run src/harness src/game src/table --reporter=default (486 of 486), column shipped in 08-MEASUREMENTS.md"
        status: pass
    human_judgment: false
  - id: D4
    description: "The check runner still fails a run with skipped tests"
    verification:
      - kind: other
        ref: "node scripts/check.mjs --only typecheck --with-skipped-tests (exit 1, red-skip FAILED: 16 skipped tests)"
        status: pass
    human_judgment: false
  - id: D5
    description: "All nine v1.0 recordings are in the repo, and no commit ever changed one"
    verification:
      - kind: other
        ref: "git ls-files, git status and git log --diff-filter=MDR on src/harness/recordings"
        status: pass
    human_judgment: false

duration: 7min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 13: Size Switch Summary

**The game now plays with the 0.10 m ball on the refitted table by default, and the bit-for-bit comparison with v1.0 is retired in the same commit**

## Performance

- **Duration:** 7 min
- **Started:** 2026-12-23T17:51Z
- **Completed:** 2026-12-23T17:58Z
- **Tasks:** 2
- **Files modified:** 7, one of them deleted

## Accomplishments
- `DEFAULT_BALL_RADIUS_M` is 0.1, the size in the last ship verdict. The built bundle has 0.1 for the ball and 0.2 only for the v1.0 ball that the stored speeds and bumpers refer to.
- `replay-v1.test.ts` is gone. The nine recordings are untouched. Commit `ec3f8e2` can replay them, and so can `5f8650f`, the last commit before this plan.
- The skipped-test control of `npm run check` has a new target and still exits 1.
- Every deliberately failing control fails with the new default.

## Checks

| Check | Result |
|---|---|
| `ship-check.mjs`, before the first edit and after | exit 0 |
| `npm run check -- --build --sizes`, before the commit and again on it | 10 of 10 checks exit 0 both times, with the same numbers |
| Unit suite inside it | 1,708 tests, none failed or skipped |
| `--with-skipped-tests` | exit 1, "16 skipped tests" |
| `--with-failing-check` | exit 1 |
| Default against the ship verdict | 0.1 = 0.10 |
| Task 2: harness, game and table tests | 486 of 486 pass, none skipped |
| Recordings | 9 tracked, unchanged, never edited by a commit |

At the shipped size 83 of 152 root flips clear, 55% against the goal of 50%. No cross shot is knocked down, and no ball got stuck in any of the six sweeps of 150.

The v1.0 table keeps its fixed baseline, 10 of 142, at the new default too.

## Task Commits

1. **Task 1: The size with the user's yes is what everyone gets** - `0be3140` (feat)
2. **Task 2: Every deliberately failing control still fails at the shipped size** - `390d457` (docs)

## Files Created/Modified
- `src/physics/ball-radius.ts`, `src/physics/ball-radius.test.ts` - the new default and its tests
- `src/physics/constants.ts`, `src/vite-env.d.ts` - comments only
- `scripts/check.mjs` - new target for the skipped-test control, and the notes on sizes
- `src/harness/replay-v1.test.ts` - deleted, as the plan says
- `.planning/phases/08-smaller-ball-table-refit/08-MEASUREMENTS.md` - column "shipped"

## Decisions Made
None beyond the plan. The user's decisions are in 08-11-SUMMARY.md.

## Deviations from Plan

None in the code. One number has another source than the plan asks for: the suite prints no top speed for the `kickbackSpeed: 20` control. As in 08-10, a copy of the test outside the repo printed it: 20.07 m/s. The real test passed in the run of task 2, which proves only that it was above 15 m/s.

## Issues Encountered

The switch makes three comments wrong. The plan allows nothing else in its commit, so they are left for 08-14:
- `src/table/spec.ts`, above `LOWER`: says that a build without the setting still plays v1.0. 08-14 removes this branch.
- `src/harness/replay-scenarios.ts`, header: names the deleted `replay-v1.test.ts`. 08-14 edits this file.
- `src/table/resolve.ts`, line 23: says that 0.1 times the ball radius is 0.02 m. It is 0.01 m now. **This file is not in 08-14's list.**

One older label is also wrong. The `[activity] ball-search/...` lines print the build's ball size (`ball=0.1`), but those cases always play the 0.2 m ball on the v1.0 hinge.

## User Setup Required
None.

## Next Phase Readiness
- 08-14 can remove the v1.0 table branch and the hidden step. `Replay comparison:` says retire.
- Until 08-18 records v1.1, no test compares whole games with stored play. 08-14 compares its own fingerprints before and after.
- Nothing is pushed. The site still shows v1.0's table until the user has approved the new one in session 2 (08-18).

## Self-Check: PASSED

The files and both commits exist, and every acceptance criterion of both tasks holds.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*
