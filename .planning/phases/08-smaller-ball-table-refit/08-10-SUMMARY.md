---
phase: 08-smaller-ball-table-refit
plan: 10
subsystem: testing
tags: [test-triage, refit, skill-shot, ball-search, failing-controls, view-transform]

requires:
  - phase: 08-03
    provides: sling tests that follow the table
  - phase: 08-05
    provides: withV1LowerTable, the v1.0 hinge kept as data
  - phase: 08-09
    provides: the refitted tables at 0.12, 0.10 and 0.09 m
provides:
  - A unit suite that passes at 0.12, 0.10 and 0.09 m, with 24 skipped tests at each
  - A verdict with its cause for each test that failed on the refit
  - The number of every failing control at each size
  - A test that a stronger launch moves the ball from the right to the middle to the left top lane
affects: [08-11 session 1, 08-12 round 2, 08-14 v1.0 branch removal, 08-15 size switch]

actuals:
  tokens: 8519
  tasks: 2
  commits: 11
plan_head_before: 732a2d5b7334b92cac60cdd13364de832ef6b746
plan_head_after: 3854d0567cf96fb3c3b9af1ea38629f94f29da30

tech-stack:
  added: []
  patterns:
    - "Tests take positions from the resolved table; a v1.0 literal stays only on a frozen v1.0 fixture"
    - "A solver detail is looked for over several offsets, and the rule is asserted at each of them"

key-files:
  created: []
  modified:
    - src/game/ball-search.table.test.ts
    - src/game/reactive-table.test.ts
    - src/sandbox/game-e2e.test.ts
    - src/sandbox/skill-shot-e2e.test.ts
    - src/sandbox/presentation.determinism.test.ts
    - src/render/lamps.test.ts
    - src/render/view-transform.test.ts
    - src/physics/collision-event.test.ts
    - src/harness/drain-bot.test.ts
    - scripts/check.mjs
    - .planning/phases/08-smaller-ball-table-refit/08-MEASUREMENTS.md

key-decisions:
  - "All nine failing tests were recalibrated, each for its own cause; none was a regression of the game, and no game code changed"
  - "The bumper 202 failure at 0.09 m is a solver detail: the second, zero-impulse event does not come for that one drop, and the bumper scores exactly once at every offset"
  - "The drain bot test that ran over 5 s at 0.12 m replays shorter balls; its time limit was not raised"

patterns-established:
  - "Test launches hold the plunger for 61 steps, which reaches the middle top lane at every ball size"

# Copied from the plan's requirements field. All three stay open: later plans of this phase declare them too.
requirements-completed: [BALL-02, BALL-03, BALL-05]

coverage:
  - id: D1
    description: "The whole unit suite passes at 0.12, 0.10 and 0.09 m; only the 23 v1.0 comparisons and the case for an unset ball size are skipped"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "VITE_BALL_RADIUS_M=0.12, 0.10 and 0.09 npx vitest run: 1708 passed, 24 skipped, exit 0 each"
        status: pass
      - kind: integration
        ref: "npm run check -- --build --sizes (exit 0, no skipped test at 0.2 m)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The bumper scores exactly once per hit, also when the solver sends a second event"
    requirement: "BALL-03"
    verification:
      - kind: integration
        ref: "src/game/reactive-table.test.ts#the first touch on bumper 202 scores BUMPER_POINTS exactly once, despite the duplicate event"
        status: pass
    human_judgment: false
  - id: D3
    description: "Ball search frees a ball that is really stuck, on the v1.0 hinge"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "src/game/ball-search.table.test.ts (4 cases, two of them with the search off)"
        status: pass
    human_judgment: false
  - id: D4
    description: "On each refitted table a stronger launch moves the ball from the right to the middle to the left top lane"
    verification:
      - kind: integration
        ref: "src/sandbox/skill-shot-e2e.test.ts#a stronger launch moves the ball from the right to the middle to the left lane, and never back"
        status: pass
    human_judgment: false
  - id: D5
    description: "Every failing control still fails at each size"
    requirement: "BALL-02"
    verification:
      - kind: integration
        ref: "the controls in root-shot, sling-pinch, table-soak, reactive-soak, table-gaps, trap-sweep, flipper-tunnel, ball-search and reactive-table, run at each size"
        status: pass
    human_judgment: false
  - id: D6
    description: "On a 375x812 phone the table is a little smaller under the bar with a 0.10 or 0.09 m ball"
    verification: []
    human_judgment: true
    rationale: "The test proves the fit, not the look; the plan sends the bar layout to session 1 (08-11)"
  - id: D7
    description: "No expected value was changed in bulk, and no control was deleted or made to pass"
    verification: []
    human_judgment: true
    rationale: "The plan marks these prohibitions as judgment checks: read Sorted tests in 08-MEASUREMENTS.md and the one commit per file"

duration: 23min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 10: Test Triage Summary

**The full unit suite now passes at 0.12, 0.10 and 0.09 m: nine tests had relied on the v1.0 table, none of the failures was a regression, and all failing controls still fail**

## Performance

- **Duration:** 23 min
- **Started:** 2026-12-23T16:53Z
- **Completed:** 2026-12-23T17:16Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments
- Before the plan 11, 10 and 10 tests failed at 0.12, 0.10 and 0.09 m. Now 1,708 pass and 24 are skipped at each size: 23 comparisons with the v1.0 recordings, and the case for an unset ball size.
- Bumper 202 is explained. The solver sends a second event with zero impulse only for some hits. The bumper scores exactly once at all eight offsets tried.
- Ball search is still tested on a ball that is really stuck, on the v1.0 hinge with the 0.2 m ball.
- `npm run check -- --build --sizes` exits 0, with no skipped test at 0.2 m. All nine v1.0 recordings match.
- No game code changed.

## Lane bands (holds in steps)

| Ball | Right | Middle | Left |
|---|---|---|---|
| 0.2 m (v1.0, printed only) | 57 to 59 | 61 to 64, 71 | 60, 68 to 70, 72 |
| 0.12 m | 57 to 59 | 60 to 62 | 63 to 68 |
| 0.10 m | 57 to 59 | 60 to 62 | 63 to 67 |
| 0.09 m | 57 to 59 | 60 to 62 | 63 to 67 |

The verdict for each test and the number of every control at each size are in 08-MEASUREMENTS.md, "Sorted tests" and "Failing controls".

## Checks that the tests can fail

Each change was undone afterwards.

| Change | Result |
|---|---|
| `KICKER_REARM_STEPS` at 0 and the zero-impulse filter removed | the bumper test fails at all four sizes: 2,000 points instead of 1,000 |
| Bonus tally with the ball save on, 61 steps | fails at all three refits, passes at 0.2 m |

## Task Commits

1. **Task 1: Tracer, the game's own tests on the refitted table**
   - `b32ebaa` game-e2e, `1f712a9` skill-shot-e2e, `35b73bd` presentation.determinism, `766314d` reactive-table, `44f5811` ball-search.table (test)
2. **Task 2: Drawing tests, every size green, the record**
   - `94b56b9` lamps, `996f831` view-transform, `1a6d9b5` collision-event, `c20757c` drain-bot (test)
   - `80b30da` the note in check.mjs (chore), `3854d05` the record (docs)

The tracer's verify commands were run once before the commits and covered again by the full suites in task 2.

## Decisions Made
None beyond the plan's own.

## Deviations from Plan

### Two failures the plan did not list

Both were sorted the same way as the others, as task 2 asks, but their files are not in the plan's list.

**1. `src/physics/collision-event.test.ts`, 2 cases, all three sizes**
- **Issue:** The test for `addBall` needs two balls that never touch. It dropped the second one between the bats, where the first one rolls into it half a second later when the balls are small.
- **Fix:** The second ball falls in the chute. The first ball's path is the same to the last bit, as before.
- **Committed in:** `1a6d9b5`

**2. `src/harness/drain-bot.test.ts`, 1 case, 0.12 m**
- **Issue:** It ran over the 5 s limit in both full runs at 0.12 m (5.3 and 7.2 s). Seed 1002 plays a 59 s ball there, twice.
- **Fix:** Other seeds, whose three balls last 16 s at most at every size. The checks and the number of balls are the same. The limit was not raised, because the decision from 07-01 leaves that to the user.
- **Committed in:** `c20757c`

### Differences from the plan's text

- **Bumper offsets at 0.2 m.** The plan's range of 0.03 to 0.10 m does not work there: from 0.08 m on, the 0.2 m ball meets the upper bumper first or grazes it. The test stops at the last offset that falls free, 0.07 m. The refits use all eight.
- **At 0.2 m only one of the five offsets shows the second event**, the 0.05 m of the old test.

---

**Total deviations:** 2 failures outside the plan's list, both recalibrated
**Impact on plan:** None on the game. The root-shot probe, sling-pinch, the recordings, scripted-game.ts and the packages are untouched.

## Issues Encountered
None that stopped the work.

## Open points
- **For session 1:** on a 375 x 812 phone the table is 356 px wide at 0.10 m and 354 px at 0.09 m, instead of 360. The plan asks to look at the bar layout there.
- **The old-sling control at 0.09 m** still has the least room: 1.311 against 1.1. It did not move.

## User Setup Required
None.

## Next Phase Readiness
- 08-11 can start: all three builds pass everything that v1.0 passed, apart from the comparisons with v1.0's own recordings.
- 08-15 can switch the size with few test changes. scripted-game.ts still holds 62 steps until then.

## Self-Check: PASSED

All eleven files exist, all eleven commits are in the history of `master`, and every acceptance criterion was run and passes.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*
