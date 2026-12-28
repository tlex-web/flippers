---
phase: 11-lock-multiball-jackpot
plan: 22
subsystem: presentation
tags: [review-fixes, tilt, lamps, wcag, soak, ledger, multiball]

requires:
  - phase: 11-lock-multiball-jackpot (11-20)
    provides: "11-REVIEW-ROUND1.md: 1 warning and 8 notes, and 11-REVIEW.md as the start point of round 2"
provides:
  - "11-REVIEW-LEDGER.md: an end for each of the 9 findings and for the 15 rows that Phases 8, 9 and 10 handed over, and a table for Phase 12"
  - "Buzzer and shake for a tilt that ends the turn on its own step"
  - "No orbit arrow that comes on more than three times in a second"
  - "The soak with two balls judges the two against each other"
  - "The build for play session 2, on 5ffe267"
affects: [11-21, Phase 12]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 120000
  tasks: 2
  commits: 11
plan_head_before: 36fb8398a5f33bc8cadd4fe7661fcf6c393bcc3a
plan_head_after: 693166d6b56f9cf615e38ab6015e26cf1ee92515

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - .planning/phases/11-lock-multiball-jackpot/11-REVIEW-LEDGER.md
  modified:
    - src/sandbox/presentation-observer.ts
    - src/render/lamps.ts
    - src/game/game-session.ts
    - src/harness/two-balls.ts
    - src/harness/replay-record.ts
    - scripts/check.mjs
    - .planning/phases/11-lock-multiball-jackpot/11-UI-SPEC.md
    - .planning/phases/11-lock-multiball-jackpot/11-MEASUREMENTS.md

key-decisions:
  - "A turn that goes from playing straight to a forfeit is a tilt for ear and eye, so a ball that drains on the very step of the tilt has buzzer and growl, with one ball as with two"
  - "In the first 188 steps of Double Dawn the lap of light leaves the orbit arrows out, and arrows join the blink of a running mission with its next lit half: no lamp comes on more than three times in a second"
  - "The last chance runs on while the saved ball still lies on the plunger, as D-23 says; the user is asked in session 2, with the recommendation to leave it"

patterns-established:
  - "Lights that are right two by two can be too many together: count all of them at once"

# Every requirement stays open: none of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "A tilt that ends the turn on its own step is heard and shakes the table, once"
    requirement: MBALL-04
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#a tilt that ends the turn on its own step has its buzzer and its shake"
        status: pass
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#a ball that drains on the very step of the tilt: buzzer and growl, with one ball and with two (R1-WR-01)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Lap, sunrise, unlit jackpot and running mission together turn no lamp on more than three times in a second"
    requirement: JACK-01
    verification:
      - kind: unit
        ref: "src/render/lamps.test.ts, the four tests with R1-IN-07 in their names"
        status: pass
    human_judgment: true
    rationale: "The counts are proven, but nobody has looked at the arrows in a browser since the change"
  - id: D3
    description: "Two balls that a tilt takes off the table on one step have a ring each at their own place"
    verification:
      - kind: unit
        ref: "src/game/game-session.test.ts#two balls given up on one step each keep their place, the lower id first (R1-IN-06)"
        status: pass
      - kind: unit
        ref: "src/sandbox/presentation-observer.test.ts#two on one step have a ring each at their own place (R1-IN-06)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The soak notices two balls that go through each other, and the check asks for the proof of the ball search with two balls"
    requirement: MBALL-05
    verification:
      - kind: unit
        ref: "src/harness/two-balls.test.ts#control: without continuous collision two balls in play go through each other (R1-IN-03)"
        status: pass
      - kind: other
        ref: "npm run check -- --build --sizes on 5ffe267, exit 0, with two-balls/a, two-balls/b and ball-search/tilt-with-two among its activity lines"
        status: pass
    human_judgment: false
  - id: D5
    description: "Every finding of round 1 and every inherited row has an end, and Phase 12 has its table"
    verification:
      - kind: other
        ref: "The row checks of both tasks in 11-22-PLAN.md: 9 findings, 15 inherited rows, the table for later phases"
        status: pass
    human_judgment: true
    rationale: "The command shows that each row is there. Whether each end is right needs a reader"

duration: 40min
completed: 2026-12-28
status: complete
---

# Phase 11 Plan 22: What Became of Review Round 1 Summary

**A tilt that takes the turn on its own step has its buzzer again, no orbit arrow flashes four times in a second, and each of the 9 findings and 15 inherited rows has an end in the ledger**

## Performance

- **Duration:** about 40 min, 12 of them the full check
- **Started:** 2026-12-27T23:37Z
- **Completed:** 2026-12-28T00:16Z
- **Tasks:** 2 of 2
- **Files:** 1 created, 21 modified

## Accomplishments

- **Nine findings, nine ends:** seven fixed, one written into the contract without code, one left as the user decided it.
- **A finding that was bigger than written down.** R1-IN-07 named mission lap, sunrise and jackpot together. Sunrise and blink alone made four as well, when the jackpot was paid in the middle of a flash of a running mission's lamp, and a lap on top made five.
- **Fifteen inherited rows** of Phases 8, 9 and 10 are settled with their commits. All were done by earlier plans, but for five comments in `missions.ts`.
- **For Phase 12** the ledger has nine rows.
- **For session 2** there are two more questions, numbers 12 and 13 in `11-MEASUREMENTS.md`.

## The findings

| Id | End | Commit | Failed before the fix |
|----|-----|--------|-----------------------|
| R1-WR-01 | fixed | `3836e28` | 5 tests: no `tilt`, `onTilt()` not called |
| R1-IN-01 | not changed (D-23), asked in session 2 | `9051bdc` | - |
| R1-IN-02 | fixed, comments | `977845d` | - |
| R1-IN-03 | fixed | `4094de8` | the new control: `expected 0 to be greater than or equal to 5` |
| R1-IN-04 | fixed, a comment | `5e80697` | - |
| R1-IN-05 | fixed | `537ee00` | without the case the old list ended with exit 0, the new one with exit 1 |
| R1-IN-06 | fixed | `f597961` | 2 tests: both rings at the place of the second ball |
| R1-IN-07 | fixed | `e00d20f` | 4 tests: `expected 4 to be 3` twice, `expected 5 to be 3`, an arrow lit too early |
| R1-IN-08 | written into the contract | `bf06cdc` | - |

## Results of the checks

| Check | Result |
|-------|--------|
| Rows of the findings | `findings: 9`, exit 0 |
| Second command of task 1, with `multiball-game.test.ts` added | 40 files, 2,279 tests passed |
| Third command of task 1 | 28 files, 1,478 tests passed |
| Rows of the inherited items, table for later phases | exit 0 |
| `npm run check -- --build --sizes` on `5ffe267` | exit 0 in 12 min: typecheck, lint, format, soak (447 s), build, dev-server, sizes 0.12, 0.10 and 0.09, test (171 s), with 4 workers |
| Recordings | `changed: none, edited in history: none` |
| Closed sets | equal: 32 replays (42,110 rows), 17 (43,237), 3 (23,283) |
| Game of seed 1710 | 12,706 rows, the same checksum over every cell on `abcd523` and on the fixed code |

`5ffe267` is the last commit that touches `src`, `scripts` or `index.html`. `hud-widths.mjs` was not run, because no HUD file changed.

## Task Commits

1. **Task 1: The findings** - `3836e28`, `e00d20f`, `4094de8`, `537ee00`, `5e80697`, `977845d`, `f597961`, `bf06cdc`, `9051bdc`
2. **Task 2: Inherited rows, Phase 12, the build** - `5ffe267` (comments) and `693166d` (ledger)

## Decisions Made

- **188 steps without the arrows in the lap, not the 131 of the sunrise.** A turn at step 131 still falls into the second that begins with the right arrow's turn on step 68.
- **Arrows wait for the next lit half of a mission's blink.** The contract had them join "whatever half those are in". That made the fourth flash. It is half a second later at most, and the rays still shine then.
- **The soak judges two balls without an exception for contacts,** which the review had proposed. In 240 cases nothing came near enough to need it.
- **Two balls given up at once keep two soft tones,** one for each ball.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Four flashes without a lap as well**
- **Found during:** Task 1 (R1-IN-07)
- **Issue:** with a running mission the arrows joined its blink in the middle of a flash
- **Fix:** they join with the next lit half
- **Files modified:** src/render/lamps.ts, src/render/lamps.test.ts, 11-UI-SPEC.md
- **Verification:** 112,930 pairs and triples in a run that is not kept, none with four
- **Committed in:** e00d20f

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** a few lines more in a file that the fix changed anyway. Only lamps.

Details:

- **One commit for each finding, tests with their fix.** Red runs have no commit of their own.
- **Files outside the plan's list** were changed where a finding named them: `spec.ts`, `check.mjs`, the soak, `replay-record.ts`, `multiball-game.ts` and tests.
- **The ledgers of earlier phases were not edited.** The plan does not ask for it.
- **The commits are on `master`.** Nothing was pushed.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## What was not shown

- **No page was opened.** That the arrows look right in a browser was not checked. The drawing code did not change, only when they are lit.
- **That a frame fits a 144 Hz screen is still not shown.** The user accepted that on 2026-12-27.
- The fixes had no second reader. Round 2 after 11-21 is that reader.

## Issues Encountered

- One of the new lamp tests ran out of its 5 s on the busy computer. It was split and takes fewer steps now, and still failed on the old code. No limit was raised.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- **For 11-21:** the build of session 2 is `5ffe267`. What the user can notice since session 1 is under "Changes since session 1", and 13 questions are under "Open for session 2".
- **Question 12 is the only one with a cost.** If the user wants the last chance to wait for the ball, that is a new rule: measure the players again and look for a new seed before the recording.
- `11-REVIEW.md` is still the start point of round 2, and `11-REVIEW-DISPOSITION.md` does not exist yet.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-28*

## Self-Check: PASSED

The ledger is there, all 11 commits are in the history, the commands of both tasks pass, and the coverage block is read without an error.
