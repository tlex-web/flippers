---
phase: 12-first-light-finale
plan: 17
subsystem: ui
tags: [frame-time, first-light, multiball, browser-measurement, user-decision]

requires:
  - phase: 12-first-light-finale (12-14)
    provides: "shots.mjs --wait, the three bench scenes, and the paired costs of light and payoff"
  - phase: 12-first-light-finale (12-16)
    provides: "12-REVIEW-LEDGER.md with the row 'players and frame'"
provides:
  - "Section 'The busiest moments (12-17, D-38)' of look/LOOK.md: the runs, their loads, the verdict and the user's decision"
  - "The row 'players and frame' of the ledger is closed by the user's acceptance, not by a kept limit"
affects: [12-18, 12-19, play session, frame time]

# chars/4 over the diff, the documents that were read and the output of the runs. An estimate and not
# counted file by file, so there is no `basis`.
actuals:
  tokens: 40000
  tasks: 2
  commits: 2
plan_head_before: e4d9f5b3de8c352df9568db9463be40ea18fb1c7
plan_head_after: 71d1fe220cbe3a9218f53babe114c323b229aac5

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - .planning/phases/12-first-light-finale/look/LOOK.md
    - .planning/phases/12-first-light-finale/12-REVIEW-LEDGER.md

key-decisions:
  - "The user accepted on 2026-12-31 that neither 16.7 ms nor 6.9 ms was shown to be kept in the busiest moments (D-38): \"Accept it as it is (Recommended)\""

patterns-established: []

requirements-completed: []

coverage:
  - id: D1
    description: "The busiest moments of First Light and of Double Dawn were measured at pixel ratio 1 and 2 with their loads, and the verdict follows from the numbers"
    requirement: "FINAL-01"
    verification:
      - kind: other
        ref: "verify command of task 1 in 12-17-PLAN.md on look/LOOK.md, with controls on copies"
        status: pass
    human_judgment: false
  - id: D2
    description: "The user decided about the frame time, and the ledger says that no limit was shown to be kept"
    requirement: "FINAL-01"
    verification:
      - kind: other
        ref: "verify command of task 2 in 12-17-PLAN.md on look/LOOK.md"
        status: pass
    human_judgment: true
    rationale: "Whether the game stutters in such a moment was not measured on a quiet computer. The user sees it at the play session of 12-18"

duration: 78min
completed: 2026-12-31
status: complete
---

# Phase 12 Plan 17: Frame Time of the Busiest Moments Summary

**Neither 16.7 ms nor 6.9 ms was shown to be kept: no quiet moment came within an hour, the times taken under 55 to 91 % load say little, and the user accepted it as it is**

Nothing in `src` changed.

## Performance

- **Duration:** 78 min, 64 of them the waiting and the runs
- **Completed:** 2026-12-31
- **Tasks:** 2
- **Files:** 2 changed

## Accomplishments

- The three scenes of D-38 were measured with their loads, and a command works the verdict out of the numbers.
- The user has decided, and the ledger says what was accepted.

## The numbers

Run 1 (`--wait 60`, 12:57 to 13:57) looked at the load 718 times: 15.3 % at the lowest, 43.5 % in the median. It measured nothing, exit 3.

Run 2 (no waiting, 13:57 to 14:01), 99th percentile of 600 frames:

| Scene | Ratio 1 / 2 | Load before / during / after |
|---|---|---|
| `first-light-busiest`, an upper bound | 34.70 / 32.71 ms | 90.6 / 76.7 / 66.9 % |
| `multiball-busiest`, an upper bound | 32.29 / 37.07 ms | 63.3 / 70.6 / 62.7 % |
| `first-light-played`, the fullest step found in 20 scripted games | 30.59 / 34.94 ms | 65.8 / 75.4 / 55.4 % |

`Frame limit: not measured on a quiet computer, for the user to decide`

The times are rather too high than too low, and nobody knows by how much. What loaded the computer was only looked at after the runs: an Android emulator that another session of the user had started 56 seconds after run 1 began, with builds and tests beside it, and a phone service of Windows.

## The user's decision

Asked by the orchestrator in a question dialog with three options, the first one marked as recommended. The answer, word for word: "Accept it as it is (Recommended)". It accepts that no limit was shown to be kept. It does not say that one is.

## Task Commits

1. **Task 1: wait, measure, verdict (tracer)** - `010a98b` (docs)
2. **Task 2: the user's decision** - `71d1fe2` (docs)

## Decisions Made

The user's, in the frontmatter.

## Deviations from Plan

None - plan executed exactly as written. The load of single programs was added to `LOOK.md`, which the plan did not ask for.

## Issues Encountered

A load below 10 % is hard to get on this computer: after the runs `CrossDeviceService` alone took 7 to 10 %. Whoever measures again has to stop it as well as the emulator.

## Verification

- Task 1: the verdict in the file is the one that follows from the numbers, exit 0.
- Controls on copies with loads of 5 %: `kept` passes with a time of 6.90 and fails with 7.00 ("by the numbers: missed, for the user to decide", exit 1). With the real numbers `kept` fails too.
- Task 2: exit 0. On the file from before the decision: "no decision of the user", exit 1.
- **Not run:** the full check, because only documents changed since `1b610bf`, where it passed.

## Known Stubs

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **12-18:** the user plays at 60 and 144 Hz and sees whether it stutters in the busiest moments. That is what the acceptance rests on, so it deserves a question.
- **12-19:** no document may say that a frame limit is kept.
- FINAL-01 stays open. Nothing was pushed.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-31*

## Self-Check: PASSED

Both commits are in the history, both changed files and this one exist, the verify commands of both tasks pass, and the coverage block has no error (2 parts: 1 covered by a passing check, 1 for the user to see at the play session).
