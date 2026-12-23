---
phase: 08-smaller-ball-table-refit
plan: 17
subsystem: testing
tags: [code-review, measurements, ball-save, slingshot, harness]

requires:
  - phase: 08-16
    provides: review round 1, its ledger and the fixes of its findings
provides:
  - "Review round 2 of 2: 7 findings about text and records, none about play, all closed"
  - "The Final section of 08-MEASUREMENTS.md: every number of the shipping table on one commit"
  - "The closing commit 033b087, after which src, scripts and index.html stand still"
affects: [08-18 session 2 and recordings, phase 9]

# chars/4 over the diff of the plan's commits
actuals:
  tokens: 8580
  tasks: 2
  commits: 4
plan_head_before: 14f33df67423a5f97385e1da2c271ef8caf70bf5
plan_head_after: 6c96c694502e8ad17e537388f3b5e08b5213698c

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - .planning/phases/08-smaller-ball-table-refit/08-REVIEW-ROUND2.md
  modified:
    - .planning/phases/08-smaller-ball-table-refit/08-REVIEW-LEDGER.md
    - .planning/phases/08-smaller-ball-table-refit/08-MEASUREMENTS.md
    - src/table/spec.ts
    - src/physics/types.ts
    - src/physics/planck-world.ts
    - src/game/reactive-elements.ts
    - src/render/sprites.ts
    - src/harness/soak.ts
    - src/harness/save-post-a.gate.test.ts
    - src/harness/save-post-b.gate.test.ts

key-decisions:
  - "Review round 2 found no defect in play, so the table goes to session 2 as it is; only comments and records changed"
  - "Both review rounds are closed on 033b087; nothing in src, scripts or index.html changes until the user has played"

patterns-established: []

# Copied from the plan's requirements field.
requirements-completed: [BALL-02, BALL-03, BALL-05]

coverage:
  - id: D1
    description: "The fixes of round 1 and the two later changes (front-only slings, the ball save's bar) were reviewed by someone who wrote none of them, and all 21 findings of both rounds have a row in the ledger"
    requirement: "BALL-05"
    verification:
      - kind: other
        ref: "the ledger check of 08-17 task 1: findings: 21, without a row: none"
        status: pass
    human_judgment: false
  - id: D2
    description: "On the closing commit the root-shot goal holds, the five speeds are v1.0's, and the whole table is sound at all three sizes, with every failing control still failing"
    requirement: "BALL-02"
    verification:
      - kind: other
        ref: "npm run check -- --build --sizes on 033b087"
        status: pass
      - kind: unit
        ref: "src/game/v1-speeds.test.ts"
        status: pass
      - kind: other
        ref: "full unit suite and soak gates at 0.12 and 0.09 m on 033b087"
        status: pass
    human_judgment: false
  - id: D3
    description: "No source file changed after the closing commit"
    verification:
      - kind: other
        ref: "git diff --name-only of src, scripts and index.html since the ledger's last commit is empty"
        status: pass
    human_judgment: false
  - id: D4
    description: "The front-only slings and the ball save's bar feel right to the user"
    requirement: "BALL-04"
    verification: []
    human_judgment: true
    rationale: "Nobody has played either change yet. Feel is judged in session 2 (08-18)"

duration: 33min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 17: Review Round 2 and Final Numbers Summary

**Review round 2 found nothing wrong with how the game plays. Seven texts and records were corrected, and every number of the 0.10 m table was measured again on `033b087`**

## Performance

- **Duration:** 33 min
- **Started:** 2026-12-23T21:47Z
- **Completed:** 2026-12-23T22:20Z
- **Tasks:** 2
- **Files modified:** 8 source files (comments only), 5 planning files

## Accomplishments
- `a1792e5..14f33df` was reviewed, 53 files, with most of the time spent on `addb947` and `3a63008`. 0 critical findings, 0 warnings, 7 info.
- Each fix of round 1 was taken out in a copy of the repo. Where it has a test, the test failed there.
- The table is unchanged since `3a63008`. The eight changed files are identical without their comments.

## What the review tried on the two new changes

| Question | Result |
|---|---|
| Can the ball's center in an event be stale? | No. 212,583 events over 800 balls, none off the ball's path in that step |
| Does a sling refuse a real hit on its face? | No, in 1,679 hits near a face |
| Kick direction, from any side | Always at the aim point and always upward, in 12,000 throws at the bar |
| Two kicks, or a kick with the save off, not live, or from below | None |
| Drawn bar against its sensor | The same to 1 mm. Screenshots of the built page show an even glow |
| Do the new gates fail when they should? | The 67% floor does, for the round post (42 and 44%) and for the bar without the aim (44 and 46%). The limit on balls taken is weak (R2-IN-03); a unit test guards the height |
| The trough test that asks for less | The strict form still passes at 0.10 and 0.09 m. It fails at 0.12 m only |
| Why 20 of 800 balls differ at 0.12 m | Proven in all 20: the engine works through the right bat's shapes in another order |

A ball that meets the bar from the side is rarely saved by the kick: 10 of 1,546 came back above the bats. It is then served again, so the player loses nothing. This is part of the known gap between 90% met and 77% sent back.

## The findings

| Id | What was wrong | Covered by |
|---|---|---|
| R2-IN-01 | The comment said the event's center is the one at the moment of the hit. It is read after the engine moved the ball | Comment only |
| R2-IN-02 | "22% came back" belongs to a kick away from the bar's center. Straight away from the bar it is 45%, with the aim 77% | Measured on copies |
| R2-IN-03 | The gates' limit of 6 balls taken does not notice a bar 0.1 m too high | `save-post.test.ts`, seen failing on that bar |
| R2-IN-04 | "At least twofold" is 1.96 | Comment only |
| R2-IN-05 | Four comments ran past the line width | Comment only |
| R2-IN-06 | The cause of the 20 balls at 0.12 m was only assumed | Traced step by step |
| R2-IN-07 | The question for session 2 said "22% fewer sling kicks". It is 25%, from 10.1 to 7.5 a minute | Measured, 800 balls |

## Final numbers, 0.10 m

| | v1.0 | Now |
|---|---|---|
| Root flips that clear (goal 50%) | 10 of 142 | 83 of 152 = 55% |
| Own-sling failures, stuck balls, forbidden gaps | | 0, 0, 0 |
| Early drains sent back above the bats | 84% | 77%, 4 balls taken |
| Bot's mean ball time without the save, and with one kick | 15.81 s, 17.29 s | 13.00 s, 17.53 s |
| Drained without touching a bat, without the save | 0.6% | 14.0% |

All speeds are v1.0's. The only number that differs without being announced is the top speed in the test that kicks at 20 m/s: 19.9 instead of 20.1. It comes from the sling fix and the bar, measured on the code before and after each.

## Checks

`npm run check -- --build --sizes` on `033b087`, 160 s:

```
typecheck exit 0 20.6s
lint exit 0 24.9s
format exit 0 20.3s
soak exit 0 68.9s
build exit 0 1.3s
dev-server exit 0 9.6s
size-0.12 exit 0 45.2s
size-0.10 exit 0 46.5s
size-0.09 exit 0 45.7s
test exit 0 43.0s
```

Also on `033b087`: the full unit suite passes at 0.10 m (1,740) and at 0.12 and 0.09 m (1,739, 1 skipped each), and all soak gates pass at 0.12 and 0.09 m.

## Task Commits

1. **Task 1: Review round 2**
   - The review - `1520bf8` (docs)
   - R2-IN-01 to R2-IN-05, comments - `3dbbc9a` (docs)
   - R2-IN-06, R2-IN-07 and the ledger rows - `033b087` (docs)
2. **Task 2: The final numbers** - `6c96c69` (docs), the closing commit of the ledger

## Files Created/Modified
- `08-REVIEW-ROUND2.md` - the findings, and a line for each fix of round 1
- `08-REVIEW-LEDGER.md` - rows for round 2, and the line `Rounds closed on 033b087`
- `08-MEASUREMENTS.md` - the "Final" section, and two corrected points in "Round 2"
- Comments only: the eight source files in the list above

## Decisions Made
- The table goes to session 2 as it is.
- The gates' limit on balls taken stays at 6. A unit test already pins the bar's height, so a tighter limit would add nothing.

## Deviations from Plan

**1. Two files outside `files_modified` were corrected.** `08-18-PLAN.md` and `STATE.md` named the wrong number of sling kicks (R2-IN-07). One sentence in each changed.

**2. Fixes were taken out in copies outside the repo**, not in the working tree. So several could run at once, and nothing had to be restored.

**3. Not every fixed row of round 1 has a test that can fail.** The plan asks for a line saying so for each. R1-IN-01 and R1-IN-02 tighten tests that pass either way, and R1-IN-05 to R1-IN-09 are text or dead code. The review says for each how it was checked instead.

## Issues Encountered
None.

## Known Stubs
None.

## Next Phase Readiness
- 08-18 can start. Its build must come from the source as of `033b087`.
- Session 2 is the first time the user plays the front-only slings and the bar.
- Both refit rounds and both review rounds are spent.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*

## Self-Check: PASSED
