---
phase: 08-smaller-ball-table-refit
plan: 12
subsystem: planning
tags: [refit-round, ship-verdict, ball-size, verification]

requires:
  - phase: 08-11
    provides: the user's reply in session 1, 0.10 m and ship, with every decision line
  - phase: 08-10
    provides: the refitted tables with a green suite at each size
provides:
  - "Section Round 2 in 08-MEASUREMENTS.md: not needed, see session 1"
  - "The ship verdict for 08-13 stays the one of session 1: yes, 0.10 m"
affects: [08-13 size switch]

# chars/4 over the diff of the task commit
actuals:
  tokens: 168
  tasks: 1
  commits: 1
plan_head_before: b18bc74c2418e9ab7b815771a6bfa5ea2efedbeb
plan_head_after: e957ea0e2191272078d2ab5e48422ad94ffdfaf9

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - .planning/phases/08-smaller-ball-table-refit/08-MEASUREMENTS.md

key-decisions:
  - "Refit round 2 was not needed, because session 1 said yes to 0.10 m as played: one of the two allowed rounds was used, and there was no session 1b"

patterns-established: []

# Copied from the plan's requirements field. All five stay open until the later plans that share them are done.
requirements-completed: [BALL-01, BALL-02, BALL-04, BALL-05, BALL-06]

coverage:
  - id: D1
    description: "08-MEASUREMENTS.md says that round 2 was not needed, and no code changed since session 1"
    verification:
      - kind: other
        ref: "git diff --stat b18bc74..e957ea0 (only 08-MEASUREMENTS.md, 4 lines)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The table that ships is still the one the user said yes to, and it meets both goals at 0.10 m"
    requirement: "BALL-02"
    verification:
      - kind: other
        ref: "node .planning/phases/08-smaller-ball-table-refit/ship-check.mjs (exit 0)"
        status: pass
      - kind: integration
        ref: "VITE_BALL_RADIUS_M=0.10 npx vitest run on target-records, root-shot, table-gaps and trap-sweep (42 of 42)"
        status: pass
      - kind: integration
        ref: "npm run check -- --build --sizes (10 of 10 checks exit 0)"
        status: pass
    human_judgment: false

duration: 3min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 12: Refit Round 2 Summary

**No second refit round: session 1 already said yes to the 0.10 m table as it was played, so nothing in the game, the table or the probes changed**

## Performance

- **Duration:** 3 min
- **Started:** 2026-12-23T17:43Z
- **Completed:** 2026-12-23T17:47Z
- **Tasks:** 1 done, 2 not needed
- **Files modified:** 1

## Accomplishments
- The decision lines in 08-MEASUREMENTS.md were read again before anything else: 0.10 m, round 2 not needed, no other changes, ship verdict yes.
- "Round 2" in 08-MEASUREMENTS.md says "not needed, see session 1".
- The checks of task 1 ran on the unchanged code, and all pass.

## Checks

| Check | Result |
|---|---|
| `npm run check -- --build --sizes` | 10 of 10 checks exit 0, in 2 min 10 s |
| Frozen v1.0 baseline (`root-shot-v1.test.ts`) | 10 of 142 |
| Baseline file, recordings and `v1-speeds.test.ts` against `b18bc74` | unchanged |
| Changed since session 1 | only 08-MEASUREMENTS.md |
| `ship-check.mjs` | exit 0 |
| The four table test files at 0.10 m | 42 of 42 pass, no goal missed |

At 0.10 m, 83 of 152 root flips clear, 55% against the goal of 50%. No cross shot is knocked down.

Task 2's soak gates and full unit suites at the three sizes did not run here, because the plan drops that task after a yes. They last passed in 08-10, and no code has changed since then.

## Task Commits

1. **Task 1: The user's requests** - `e957ea0` (docs). There were none, so this is the note.
2. **Task 2: Measure round 2, build and serve it** - not needed
3. **Task 3: Session 1b** - not needed, nothing was asked

The note's commit is named `docs(08)`, because the plan keeps its own scope for the commit with this summary.

## Files Created/Modified
- `.planning/phases/08-smaller-ball-table-refit/08-MEASUREMENTS.md` - section "Round 2"

## Decisions Made
None new. The user's decisions are in 08-11-SUMMARY.md.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None.

## Next Phase Readiness
- 08-13 can switch the default size to 0.10 m and retire the v1.0 replay comparison.
- No missed goal was accepted, so REQUIREMENTS.md needs no new number from this plan.
- Still open for session 2 (08-18), as 08-11 recorded: feel, drains and following the ball.

## Self-Check: PASSED

The section and commit `e957ea0` exist, and every acceptance criterion of task 1 holds.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*
