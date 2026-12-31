---
phase: 12-first-light-finale
plan: 18
subsystem: ui
tags: [play-session, user-approval, status-line, web-audio, first-light]

requires:
  - phase: 12-first-light-finale (12-16)
    provides: "Two prepared changes for the user's word, and the build to play"
  - phase: 12-first-light-finale (12-17)
    provides: "The user's decision about the frame time"
provides:
  - "The user's approval at 60 and 144 Hz, word for word, in 12-MEASUREMENTS.md, section 'Play session'"
  - "Approved build: 655a04c, the one that 12-19 records"
  - "The chord of firstLight peaks at 0.49 at 44.1 and at 48 kHz"
  - "MISSIONS PAY DOUBLE waits for a free line and stands for 180 steps on end once"
  - "play-session.mjs: one command that serves the games of the session"
affects: [12-19, recording set v1.1-first-light]

# chars/4 over the diff, the documents and sources that were read and the output of the runs. An
# estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 150000
  tasks: 2
  commits: 5
plan_head_before: 4ff81f5d1bfe5b0a0177002690058f0af9d4ffc9
plan_head_after: 3626b3308bb4b985a33cc0eb502d04ffbf5b3b4b

tech-stack:
  added: []
  patterns:
    - "One text of the status line may wait: the view keeps when it came on the line and whether it was up for its whole time"

key-files:
  created:
    - .planning/phases/12-first-light-finale/play-session.mjs
  modified:
    - src/audio/recipes.ts
    - src/audio/recipes.test.ts
    - src/ui/hud.ts
    - src/ui/hud.test.ts
    - .planning/phases/12-first-light-finale/12-MEASUREMENTS.md
    - .planning/phases/12-first-light-finale/12-REVIEW-LEDGER.md
    - .planning/phases/12-first-light-finale/12-UI-SPEC.md

key-decisions:
  - "The user approved the game at 60 and 144 Hz on 2026-12-31: \"defaults approved, look ok\". 12-19 may record 655a04c"
  - "The softer chord and the waiting MISSIONS PAY DOUBLE are in: \"Both from game 3 (Recommended)\". 75,000 a shot and the self-start plunger stay"

patterns-established: []

requirements-completed: []

coverage:
  - id: D1
    description: "The user has played First Light at 60 and 144 Hz and approved the game, and every answer is recorded word for word or as not commented"
    requirement: "FINAL-01"
    verification:
      - kind: other
        ref: "verify command of task 2 in 12-18-PLAN.md on 12-MEASUREMENTS.md"
        status: pass
    human_judgment: true
    rationale: "Story, payoff, sound and look are judged by the user. The approval is recorded; the points the user did not comment on are listed as such"
  - id: D2
    description: "The chord at the end of the start of First Light is 2 dB softer, with two notes 1.65 ms later"
    verification:
      - kind: unit
        ref: "src/audio/recipes.test.ts#the start is a hum that wakes up, four notes that stay, and a wide chord with a bell when the rays light"
        status: pass
    human_judgment: false
  - id: D3
    description: "MISSIONS PAY DOUBLE waits for a free line until it has stood for its whole time once, and a tilt, game over and the next catch end it"
    verification:
      - kind: integration
        ref: "src/ui/hud.test.ts#both balls lost 191 steps after the end: the tally covers MISSIONS PAY DOUBLE, and the next ball has it for its whole time (12-18, R1-IN-05)"
        status: pass
      - kind: integration
        ref: "src/ui/hud.test.ts#game over while it waits ends it, a new game right after does not say it, and its own First Light does"
        status: pass
      - kind: integration
        ref: "src/ui/hud.test.ts#a tilt while it waits ends it: neither this ball nor the next one says it"
        status: pass
    human_judgment: false
  - id: D4
    description: "The approved build is the one that was served as game 3, and it passes the full check with build and sizes"
    verification:
      - kind: other
        ref: "cmp of the built scripts, 655a04c with the start at Dawnwarden against index-nEaVO-H1.js"
        status: pass
      - kind: other
        ref: "gate.mjs --sizes on 655a04c"
        status: pass
    human_judgment: false

duration: 132min
completed: 2026-12-31
status: complete
---

# Phase 12 Plan 18: Play Session Summary

**The user approved First Light at 60 and 144 Hz and chose the softer start chord and a `MISSIONS PAY DOUBLE` that waits for a free line. Both are in, and `655a04c` may be recorded**

## Performance

- **Duration:** 132min for what came after the user's answer, most of it the full check, with about 80 minutes in which the computer was in standby. Task 1 and the session itself are not in it
- **Completed:** 2026-12-31
- **Tasks:** 2
- **Files:** 1 created, 7 changed

## Accomplishments

- The session is on record: reply, picked options, and for every question the answer or "not commented".
- The start chord of First Light peaks at 0.49 at 44.1 and at 48 kHz, where it was 0.86 and 0.53. The numbers are those of 12-16, measured with the same three lines.
- `MISSIONS PAY DOUBLE` can be read for 1.5 s on end in every game in which no tilt, game over or new catch comes first.

## The user's answers

- Reply: "defaults approved, look ok"
- Picked: "60 and 144 Hz", "No stutter", "Both from game 3 (Recommended)", "No second look needed (Recommended)"

**Not commented:** end of the story or another multiball, whether the star explains itself in play, following two balls, the jackpot effect in play, the new sounds but for the chord, the ending but for the text, the status line of Double Dawn in play. Whether motion was reduced was not said.

"No stutter" is an impression. No frame limit was shown to be kept.

## Task Commits

1. **Task 1: three builds and the pictures (tracer)** - `04c0990` (docs)
2. **Task 2: the play session** - `3e2202d` (docs), `69e76e1` (fix, R1-IN-04), `655a04c` (fix, R1-IN-05), and the final lines in `3626b33` (docs)

## Decisions Made

The user's, in the frontmatter.

## Deviations from Plan

**1. Two changes went in without a second session**
- The plan allows that when the user says so. The user picked "No second look needed (Recommended)". `655a04c` with the start at Dawnwarden builds the very script that was served as game 3, byte for byte.

**2. The two fixes share one session with the approval**
- The plan would have a fresh agent start again at task 1 after a change. With the second look waived there was nothing to serve again, so the final lines came in the same run.

**3. More tests than the ledger named**
- It named one new test. Added besides: covered at six places and three times in a row, behind a lit jackpot, a tilt, game over with a new game right after it, and a second First Light. They found no fault in the prepared change. The tests for a tilt, game over and a second First Light passed on the old code too: they guard what must not come with the change.

**4. The full check ran in parts**
- `gate.mjs --sizes` stands for `npm run check -- --build --sizes`.

**5. Two sentences of the UI contract were corrected**
- As committed with the fixes they said that the user heard and played both versions. Nobody knows that. They say now that both were served.

**Total deviations:** 5
**Impact on plan:** None on scope.

## Issues Encountered

**The first pass of the full check failed.** Three of its 25 parts did, all by time limits: `size-0.09` (6 tests), `test-1of8` (one setup) and `test-2of8` (6 tests and one setup). No assertion failed. Windows had logged standby between 16:06 and 17:26, in the middle of the first of them, which took 87 minutes. The other two ran after it, and what slowed them was not looked into. The same command ran the three parts again, with the same limits, and they passed in 66, 56 and 65 seconds.

## Verification

- Verify command of task 2: exit 0, the verdict is "approved at 60 and 144 Hz" in the user's words.
- Seen to fail first: the recipe row (1 of 104), and 9 tests in `hud.test.ts` on the old code, on what they are about. Then `src/audio` and `cue-pipeline.test.ts` 386 of 386, and `src/ui`, `game-e2e.test.ts` and `presentation.determinism.test.ts` 468 of 468.
- `hud-widths.mjs` on `655a04c`: 864 pages measured, 0 problems.
- **Full check with build and sizes on `655a04c`:** `655a04c (code 736a7e034e): ALL PASSED (sizes too)`, 125 test files with 5,407 tests and 47 soak files with 48 tests, types, lint, format, build, development server and both other ball sizes. It took two passes, see "Issues Encountered".
- Recordings, players and seed: nothing under `src/harness`, `src/game`, `src/physics`, `src/table`, `src/input` or `src/sandbox` differs from `1b610bf`, and `src/harness` reaches neither changed file through its imports.
- The frame time of 12-17 was not taken again: `src/render` and `src/sandbox/main.ts` are those of `1b610bf`.

## Known Stubs

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **12-19** records `655a04c`. Nothing in `src`, `scripts` or `index.html` may change before that. It also owns the comment at `V11_FULL_TABLE_SPEC` in `src/table/spec.ts` and the ledger row "recording set".
- `play-session.mjs` builds HEAD and puts the two changes into a copy. They are in HEAD now, so it stops with a message until its list is changed. Nobody needs it any more for this phase.
- The pitch of `jackpot` at 44.1 kHz is in the backlog of v1.1.
- FINAL-01 stays open. Nothing was pushed.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-31*

## Self-Check: PASSED

This file and every file it names exist, the five commits are in the history, the verify command of task 2 exits 0, and the coverage block has no error (4 parts: 3 covered by passing checks, 1 is the user's judgment).
