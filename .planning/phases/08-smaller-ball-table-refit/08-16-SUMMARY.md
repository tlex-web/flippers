---
phase: 08-smaller-ball-table-refit
plan: 16
subsystem: testing
tags: [code-review, harness, soak-gates, ball-size, replays]

requires:
  - phase: 08-15
    provides: probes, replay scenarios and a recorder that follow the shipped table
provides:
  - "Review round 1 of 2: 14 findings, each fixed, rejected with a reason or owned by Phase 9"
  - "08-REVIEW-LEDGER.md, the one place for what became of rounds 1 and 2"
  - "Soak gates that fail when their bat stops sweeping"
  - "A test that plays all nine replay scenarios in every run"
affects: [08-17 review round 2, 08-18 session 2 and recordings, phase 9]

# chars/4 over the diff of the plan's commits
actuals:
  tokens: 15612
  tasks: 2
  commits: 14
plan_head_before: 845bb8ffec747d7fa7618c6caf8a68fc937a029c
plan_head_after: c5de9a0439edcebfedee83e2b649b97b0b5e1034

tech-stack:
  added: []
  patterns:
    - "A gate that drives a bat requires flips per simulated second, not only a sweep in most cases"

key-files:
  created:
    - .planning/phases/08-smaller-ball-table-refit/08-REVIEW-ROUND1.md
    - .planning/phases/08-smaller-ball-table-refit/08-REVIEW-LEDGER.md
    - src/harness/replay-scenarios.test.ts
  modified:
    - src/physics/ball-radius.ts
    - src/physics/ball-radius.test.ts
    - src/harness/soak.ts
    - src/harness/soak.gate.test.ts
    - src/harness/table-soak.gate.test.ts
    - src/harness/reactive-table-soak.gate.test.ts
    - src/harness/flipper-tunnel.gate.test.ts
    - src/harness/pads.test.ts
    - src/harness/root-shot.ts
    - src/harness/trap-sweep.test.ts
    - src/harness/replay-scenarios.ts
    - src/harness/replays.record.ts
    - src/table/table-world.test.ts
    - scripts/check.mjs

key-decisions:
  - "VITE_BALL_RADIUS_M accepts 0.09 to 0.12 m, the sizes the table was checked for"
  - "The frozen root-shot place that overlaps the funnel wall stays; its header names the overlap"
  - "The center post's reach and the sling's inlane kicks change play, so both go to Phase 9 for the user to decide"

patterns-established: []

# Copied from the plan's requirements field. It stays open until the later plans that share it are done.
requirements-completed: [BALL-05]

coverage:
  - id: D1
    description: "All 65 files of the phase's diff were reviewed by someone who wrote none of them, and every finding has a row in the ledger"
    requirement: "BALL-05"
    verification:
      - kind: other
        ref: "the ledger check of 08-16 task 2: findings: 14, without a row: none"
        status: pass
    human_judgment: false
  - id: D2
    description: "The checks still pass after the fixes, at all three sizes, and every failing control fails with the same numbers as before"
    requirement: "BALL-05"
    verification:
      - kind: other
        ref: "npm run check -- --build --sizes on 68c0773"
        status: pass
      - kind: unit
        ref: "src/harness/root-shot-v1.test.ts#v1.0's lower table, slings, ball and feel clear exactly 10 of 142 root flips, with no own-sling failure"
        status: pass
    human_judgment: false
  - id: D3
    description: "The game the user played is unchanged, except for the smallest ball size the setting accepts"
    verification:
      - kind: other
        ref: "diff of two unminified builds, 845bb8f and e51aed2, without comments"
        status: pass
    human_judgment: false

duration: 31min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 16: Review Round 1 Summary

**Review round 1 found nothing that stops the 0.10 m table: 14 findings, 11 fixed, 1 rejected, and 2 about play that wait for the user in Phase 9**

## Performance

- **Duration:** 31 min
- **Started:** 2026-12-23T18:43Z
- **Completed:** 2026-12-23T19:14Z
- **Tasks:** 2
- **Files modified:** 21 source files, 1 of them new

## Accomplishments
- All 65 files of `git diff 915f609..845bb8f` were read. 0 critical findings, 5 warnings, 9 info.
- The game is unchanged. Two unminified builds differ, apart from comments, only in the smallest ball radius the setting accepts.
- No wall, sensor, bat or speed changed, so session 2 has nothing new to look at.

## Two findings the user should know before session 2

Both change play on the table the user has approved, so nothing was changed. They are in the planning notes of Phase 9. The numbers come from the bot's 800 balls.

| Finding | v1.0 | 0.10 m |
|---|---|---|
| R1-WR-04: drained balls that meet the center post of the ball save | 93% | 58% |
| The same, balls that drain within 7 s | 89% | 55% |
| R1-WR-05: sling kicks that come from the inlane face and push the ball toward the sling | 4% | 8%, one every 75 s |

The save still loses no ball: one that misses the post is served again. But the player sees the kick back up the table less often.

If either is changed after session 2, the approval and the v1.1 recordings no longer describe the table. Deciding earlier would be cheaper.

## Warnings fixed or rejected

- **R1-WR-01, fixed.** `VITE_BALL_RADIUS_M` accepted 0.05 to 0.09 m, where no check ever ran. At 0.05 m the table traps balls.
- **R1-WR-02, fixed.** The proof-box soak passed with a bat that made 305 flips instead of 13,882. All four gates now need 12 flips per simulated second.
- **R1-WR-03, rejected.** 12 of the 152 root flips start with the ball 6 mm inside the funnel wall. The place is frozen and stays. The 12 flips clear from the nearest free place as well, so 83 of 152 = 55% holds.

## Tests that failed before the fix

| Finding | Test | Before |
|---|---|---|
| R1-WR-01 | `ball-radius.test.ts` | 14 of 19 failed |
| R1-WR-02 | `soak.gate.test.ts` with the driver's tolerance set to 0.02 for the run | passed without the new floor; now 305 flips, 7,560 needed |
| R1-IN-04 | `replay-scenarios.test.ts`, new | 8 of 9 failed |

R1-IN-01 to R1-IN-03 tighten tests that today's table passes, so none of them could fail first.

## Checks

| Check | Result |
|---|---|
| `npm run check -- --build --sizes` on `68c0773` | 10 of 10 exit 0, 2 min 21 s. Only planning files changed after it |
| Root share at 0.12, 0.10, 0.09 m | 82 of 148, 83 of 152, 82 of 152, as in Round 1 |
| Frozen v1.0 baseline | 10 of 142 |
| Failing controls at 0.10 m | the same numbers as in 08-MEASUREMENTS.md, for each one that prints them in the check |
| Full unit suite at 0.12 and 0.09 m, on `e51aed2` | 1,717 passed, 1 skipped, at each |

## Task Commits

1. **Task 1: The review** - `a1792e5` (docs)
2. **Task 2: The fixes**
   - R1-WR-01 - `0a2431b` (fix)
   - R1-WR-02 - `83157e7` (fix)
   - R1-WR-03 and R1-IN-01 - `e687af5` (fix)
   - R1-IN-02 - `5234b53` (fix)
   - R1-IN-03 - `ddab18a` (fix)
   - R1-IN-04 - `9cf28b1` (fix)
   - R1-IN-05 - `b07f16e` (fix)
   - R1-IN-06 - `9d5d3fe`, `e51aed2` (fix)
   - R1-IN-07 - `e4a6654` (fix)
   - R1-IN-09 - `de81a61` (fix)
   - R1-IN-08 - `68c0773` (docs)
   - Ledger, owners and measurements - `c5de9a0` (docs)

## Files Created/Modified
- `08-REVIEW-ROUND1.md`, `08-REVIEW-LEDGER.md` - the findings, and what became of them
- `src/harness/replay-scenarios.test.ts` - plays all nine scenarios, about 1.3 s
- `src/harness/replays.record.ts`, `replay-scenarios.ts` - recordings name the balls they play (`playedBalls`)
- `src/harness/replay-record.ts`, `src/render/palette.ts` - a dead constant and a stray doc comment
- Comments only: `src/table/spec.ts`, `src/physics/constants.ts`, `src/physics/planck-world.ts`, `src/game/tuning.ts`, `src/game/game-session.ts`, `src/control/plunger-controller.ts`, `src/harness/soak.test.ts`, `src/harness/flipper-tunnel.test.ts`, `src/harness/root-shot.ts`
- `.planning/PROJECT.md`, `.planning/ROADMAP.md`, `08-MEASUREMENTS.md`, `deferred-items.md` - the sub-stepping row, the two items for Phase 9 and a note for Phase 11

## Decisions Made
- The new flip floor is 12 per simulated second in every gate. The review had proposed 40 per case. Per second it also holds when a gate is run by hand with other case lengths.
- The nine open points from earlier plans have their answers in the ledger, below the findings.

## Deviations from Plan

None in what was done. The fixes touched more files than `files_modified` names, which the plan allows, and three planning files got an owner or a corrected row.

## Issues Encountered
- My first run of all gates left out the longer time limit that `npm run soak` sets, so both drain-bot parts stopped at 5 s. With the project's own command they pass.

## User Setup Required
None.

## Next Phase Readiness
- 08-17 can review the 11 fix commits (`git log --grep='(08-16)'`).
- 08-18's task 3 names every item that older ledgers still list as open. The entry in this phase's own `deferred-items.md` is not in that plan; it is R1-WR-05 and Phase 9 owns it.
- `08-REVIEW.md` and `08-REVIEW-DISPOSITION.md` do not exist, as planned. Nothing is pushed.

## Self-Check: PASSED

The created files and all 14 commits exist, every finding has a row, and each acceptance criterion of both tasks holds.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*
