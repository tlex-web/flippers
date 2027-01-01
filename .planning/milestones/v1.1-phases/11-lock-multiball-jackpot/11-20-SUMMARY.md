---
phase: 11-lock-multiball-jackpot
plan: 20
subsystem: testing
tags: [code-review, controls, multiball, presentation]

requires:
  - phase: 11-lock-multiball-jackpot (11-01 to 11-19)
    provides: "The code of the phase at abcd523, its controls, and nine open points"
provides:
  - "11-REVIEW-ROUND1.md: 1 warning and 8 notes over 106 files, each with file, proof and proposal"
  - "11-REVIEW-ROUND1.md: an end for each of the nine points of earlier plans, and a row for each control"
  - "11-REVIEW.md: the start point of the automatic review, which is round 2 and the last one"
affects: [11-22, 11-21]

# chars/4 over the diff that was read, contract, context and plan, the diff that was made and the
# results of the controls. The source around the diff is not counted, so there is no `basis`.
actuals:
  tokens: 284000
  tasks: 2
  commits: 5
plan_head_before: abcd52371b9f84658a24a92695f66b9973bb4604
plan_head_after: c70cfc212f03c1111d78f63efe3dfd29034177f5

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - .planning/phases/11-lock-multiball-jackpot/11-REVIEW-ROUND1.md
    - .planning/phases/11-lock-multiball-jackpot/11-REVIEW.md
  modified: []

key-decisions:
  - "Review round 1 changes no source: its 1 warning and 8 notes wait for 11-22"
  - "The missing buzzer (R1-WR-01) is a warning although it is rare, because it hides why the turn is lost"

requirements-completed: []

coverage:
  - id: D1
    description: "Every changed file of the phase was read once, and what is wrong is written down with its proof"
    verification:
      - kind: other
        ref: "Verify command of task 2 in 11-20-PLAN.md: every changed file is in files_reviewed_list, no source changed"
        status: pass
    human_judgment: true
    rationale: "The command shows that each file is listed. Whether the reading was good no command can show"
  - id: D2
    description: "Every deliberately failing control of the phase fails again for the reason it names"
    verification:
      - kind: other
        ref: "11-REVIEW-ROUND1.md, Controls: 11 runs with one thing changed by hand, and vitest run -t control over 10 files with 36 tests passed"
        status: pass
    human_judgment: false
  - id: D3
    description: "The start point for the automatic review is there"
    verification:
      - kind: other
        ref: "grep '^status: clean' .planning/phases/11-lock-multiball-jackpot/11-REVIEW.md"
        status: pass
    human_judgment: false

duration: 50min
completed: 2026-12-28
status: complete
---

# Phase 11 Plan 20: Code Review Round 1 Summary

**All 106 changed files of the phase read once: no critical fault, one warning (a tilt that ends the turn on its own step has no buzzer and no shake) and eight notes, and every control failed once more for the reason it names**

## Performance

- **Duration:** about 50 min, between the last commit of 11-19 and this page. The start was not written down.
- **Completed:** 2026-12-28
- **Tasks:** 2 of 2
- **Files:** 2 created, no source file changed

## Accomplishments

- **Round 1 of the review** is in `11-REVIEW-ROUND1.md`: the way of two balls from the first target to the HUD, the findings, a comparison of the new cues, lamps and texts with their rows in the UI contract.
- **The nine points** that earlier plans had left open have an end each.
- **The controls** of plans 11-01 to 11-18 ran once more, with a row each.
- **The start point** for the automatic review is `11-REVIEW.md`.

## Findings

| Id | Severity | In short | Shown by |
|----|----------|----------|----------|
| R1-WR-01 | warning | A tilt with one ball on the plunger and one owed ends the turn on its own step. No buzzer, no shake | a run in the real Double Dawn |
| R1-IN-01 | note | The last chance is almost over before a ball that was saved late can be shot | a run |
| R1-IN-02 | note | Seven comments that were not wrapped, one that does not name the new set | reading |
| R1-IN-03 | note | The soak does not judge two balls against each other. A throwaway test found no crossing | a run |
| R1-IN-04 | note | Node and Chrome have other last bits in `sin`, `cos`, `tan`, `atan2`, `exp`. That can hit the recordings at an update of Node | a run, the effect on games read |
| R1-IN-05 | note | `check.mjs` does not ask for `ball-search/tilt-with-two` | reading |
| R1-IN-06 | note | Two balls given up on one step show both rings at one place | a run |
| R1-IN-07 | note | Mission, sunrise and jackpot within a second: an arrow comes on four times | a run on the lamps |
| R1-IN-08 | note | Three sounds on which the contract is silent or contradicts itself | reading |

R1-IN-01 is what D-23 says to the letter. To change it is a question for the user.

## Task Commits

1. **Task 1: The way of two balls, rules, harness** - `75dbb96` and `e014731` (docs)
2. **Task 2: Presentation and controls** - `e3b673e` (files read so far) and `e8d4940` (docs)
3. **Start point for the automatic review** - `c70cfc2` (docs)

## Files Created/Modified

- `11-REVIEW-ROUND1.md` - findings, leads, controls, list of the files read
- `11-REVIEW.md` - start point, overwritten by the automatic review

## Decisions Made

- No source was changed. What becomes of each finding is decided in 11-22.
- R1-WR-01 is a warning and not a note: it is rare, but it hides why the turn is lost.

## Deviations from Plan

None in the work itself. Two things about how it was read:

- **Not every file was read by one agent in one go.** Its room ran out once in the middle of the presentation, and it went on from its own notes. The tests of that group were read after that.
- **Necessity was not judged one by one.** `necessity: 0` means that nothing superfluous was noticed, not that it was looked for in each file.

## What was not shown

- The pages were not opened. Looks and sizes were compared in the code and in the tests only.
- The control of 11-13 over the real pages was not repeated; the same text of 30 characters fails in `hud.test.ts` and `hud-layout.test.ts`.
- The 2.4 kB per step of 11-14 were not measured again. Reading found nothing in the new code that makes an object in a step or a frame.
- The "Worker exited unexpectedly" of 11-18 did not come back. Its cause is likely, not proven.
- That the limit of 6.9 ms for 144 Hz is kept is still not shown. It was accepted like that on 2026-12-27, and no text in `src` claims it.
- No full `npm run check` was run. The plan does not ask for it, and no source has changed.

## Issues Encountered

- My first control with the extra rollover stood in the frozen list instead of `TABLE_SPEC`, and 14 tests failed. Put into the right list all 29 pass, as in 11-01. Both rows are in the table.
- My first run of two balls taken off the plunger gave them up on two different steps. With a longer rest before the tilt they go on one step, and that is what R1-IN-06 says.

## User Setup Required

None.

## Next Phase Readiness

- 11-22 is next and has nine findings to end. It runs before 11-21, although its number is higher.
- R1-WR-01 can hardly be met in play session 2 (11-21): only by a tilt within a tenth of a second after two balls were saved together.
- `requirements-completed` is empty: every requirement stays open until 11-21.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-28*

## Self-Check: PASSED

Both review files are there, the five commits are in the history, the verify commands of both tasks pass, and the coverage block is read without an error.
