---
phase: 12-first-light-finale
plan: 15
subsystem: testing
tags: [code-review, first-light, controls, acceptance]

requires:
  - phase: 12-first-light-finale (12-13)
    provides: "The game to record, and the open set for it"
  - phase: 12-first-light-finale (12-14)
    provides: "Pictures and rows for UI acceptance 12 and 13"
provides:
  - "12-REVIEW-ROUND1.md: six findings with ids R1-IN-01 to R1-IN-06, 57 files read, 31 acceptance lines with their proof, 14 controls with the number of this run"
  - "12-REVIEW.md: the start point of the automatic review, which is round 2"
affects: [12-16, 12-17, 12-18, 12-19]

# chars/4 over the diff, the documents that were read and the output of the runs. An estimate and not
# counted file by file, so there is no `basis`.
actuals:
  tokens: 260000
  tasks: 2
  commits: 4
plan_head_before: 8396421b8f945c89d4364d83811fc06b766c6e15
plan_head_after: 749a966a38799ee3dfc87cb142a5a5c650a73da5

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - .planning/phases/12-first-light-finale/12-REVIEW-ROUND1.md
    - .planning/phases/12-first-light-finale/12-REVIEW.md
  modified: []

key-decisions:
  - "The louder chord at 44.1 kHz and the short MISSIONS PAY DOUBLE are INFO: both follow the numbers and the ranking of the contract, and both are for the user to judge"

patterns-established: []

requirements-completed: []

coverage:
  - id: D1
    description: "Every file that the phase changed was read, and each finding is written down with file, line, reason, proposal and whether it was proven"
    verification:
      - kind: other
        ref: "verify command of task 2 in 12-15-PLAN.md: no 'not read', no 'no row for acceptance'"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every control that the plan names was run once more and fails for the reason it names"
    verification:
      - kind: other
        ref: "12-REVIEW-ROUND1.md, section Controls"
        status: pass
    human_judgment: false
  - id: D3
    description: "The source is unchanged by this plan"
    verification:
      - kind: other
        ref: "git diff --stat 8396421..HEAD -- src scripts index.html: empty"
        status: pass
    human_judgment: false

duration: 38min
completed: 2026-12-31
status: complete
---

# Phase 12 Plan 15: Code Review Round 1 Summary

**All 57 changed files read, all named controls failing as they should, and six findings, none of which breaks a rule, a light or a gate**

## Performance

- **Duration:** about 38 min, from the last commit of 12-14 to the last commit of this plan
- **Completed:** 2026-12-31T11:28+01:00
- **Tasks:** 2
- **Files:** 2 created

## Accomplishments

- One First Light was followed from the promotion to the next mission, and every way out of it.
- 140 games from Dawnwarden with seeds that the soak never plays had lamps, sounds, effects and HUD attached and were judged on every step. Nothing was wrong.
- Each lead that earlier plans left open has an end.

## The findings

| Id | Severity | | |
|---|---|---|---|
| R1-IN-01 | INFO | proven | Three comments in `first-light.ts` say that the age of the end stops with the turn. It goes on into the next ball, as it should |
| R1-IN-02 | INFO | proven, read | Two files say that the probe judges what a First Light pays. It judges the number of jackpots. And the note on the seed search leaves out its limit |
| R1-IN-03 | INFO | read, proven | Five comment lines that were not wrapped, a list of sets without its newest member, a test title that prints "undefined" |
| R1-IN-04 | INFO | proven | The chord of `firstLight` peaks at 0.86 at 44.1 kHz and at 0.53 at 48 kHz; 0.67 and 0.57 behind the compressor |
| R1-IN-05 | INFO | proven | `MISSIONS PAY DOUBLE` was seen for less than 0.75 s in 11 of 42 First Lights, once not at all |
| R1-IN-06 | INFO | read | No test plays First Light with and without the presentation. Played here: equal |

## Task Commits

1. **Task 1: Tracer, rules and harness** - `b39f372` and `04b5dd5` (docs)
2. **Task 2: Presentation, controls and the start point** - `824681e` and `749a966` (docs)

## Decisions Made

The one in the frontmatter. No finding was made a warning to have one: the two that a player can notice do what the approved contract says.

## Deviations from Plan

**1. The full check was not started by this plan**
- The orchestrator ran it with `gate.mjs` on the same commit, and this plan read its output: `8396421 (code 0405ed4780): ALL PASSED`, 125 files with 5,392 tests and 47 soak files with 48 tests.

**2. A control ran while games were being played in the same copy**
- The first run of 80 of the extra games loaded a `lamps.ts` without the limit of three and reported a fourth rise. The same 80 games were played again on the unchanged code, and nothing was wrong. The review says so.

**Total deviations:** 2 notes
**Impact on plan:** None.

## Not done

- The rules that the summaries of 12-05 to 12-10 changed by hand, beyond those named in the plan, were not broken again.
- Of the pictures for acceptance 12 and 13 two were opened. The rest rests on the rows of 12-14.
- Nobody listened to the sounds. Acceptance 32 belongs to 12-17.

## Verification

- Task 1: `rules and harness read`.
- Task 2: no line "not read", none "no row for acceptance", exit 0.
- `hud-widths.mjs --ref HEAD`: 864 pages measured, 0 problems.
- Source, recordings and packages: no change.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **12-16:** six rows for the ledger. R1-IN-01 to 03 are texts and move no code. R1-IN-06 is one more test.
- **12-18:** R1-IN-04 and R1-IN-05 are questions for the user: is the chord too loud on a device with 44.1 kHz, and is it understood that the missions pay double?
- **12-19:** the two comments of `first-light-game.ts` and `spec.ts` should be right before the set is closed.
- FINAL-01 stays open. Nothing was pushed.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-31*

## Self-Check: PASSED

The four commits are in the history, both review files and this one exist, and the coverage block has no error (3 of 3 covered by passing checks).
