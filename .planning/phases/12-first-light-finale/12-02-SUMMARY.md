---
phase: 12-first-light-finale
plan: 02
subsystem: ui
tags: [hud, status-line, double-dawn, jackpot, screen-reader, browser-measurement]

requires:
  - phase: 11-lock-multiball-jackpot (11-13)
    provides: "The status line with 19 ranks, HudMultiball, and look/hud-widths.mjs"
provides:
  - "Lasting texts of Double Dawn: JACKPOT LIT n while the jackpot is lit, SHOOT AN ORBIT while it is not and a mission runs"
  - "Status code shootOrbit and rank 18 for texts about a state; 20 ranks in all"
  - "look/hud-widths.mjs of this phase: 38 states in eight windows and two fonts"
affects: [12-04, 12-08, status line of First Light]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 75000
  tasks: 2
  commits: 2
plan_head_before: ed421a9998098dfdae167d262f518f9fd24cbc21
plan_head_after: 4b57784959fb29e9fba77bac57c475d5159b144f

tech-stack:
  added: []
  patterns:
    - "A text about a state stands below every text about an event and has no clock"

key-files:
  created:
    - .planning/phases/12-first-light-finale/look/hud-widths.mjs
  modified:
    - src/ui/hud.ts
    - src/ui/hud.test.ts
    - src/ui/hud-layout.test.ts
    - src/sandbox/game-e2e.test.ts

key-decisions:
  - "The lasting JACKPOT LIT n uses the code jackpotLit again, so the event text turns into it without a second write"
  - "Both lasting texts share rank 18 until 12-08 splits it into the ranks 19 and 21 of the contract"

patterns-established:
  - "A new message goes into MESSAGES of hud.test.ts with its rank. The tests of all pairs and of the lasting texts cover it from then on"

requirements-completed: []

coverage:
  - id: D1
    description: "In Double Dawn the status line says JACKPOT LIT n while the jackpot is lit, and SHOOT AN ORBIT while it is not and a mission runs"
    verification:
      - kind: unit
        ref: "src/ui/hud.test.ts#Double Dawn says what to shoot for as long as it is so: lit, a mission runs (12 D-28)"
        status: pass
      - kind: unit
        ref: "src/ui/hud.test.ts#without a mission SHOOT AN ORBIT stands in the mission line, and in no state in both"
        status: pass
      - kind: integration
        ref: "src/sandbox/game-e2e.test.ts#UI acceptance 21: with a mission running, Double Dawn says what to shoot on every step without a message (12 D-28)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Both texts stand below every message about an event, come back after it, and show in no other state of the game"
    verification:
      - kind: unit
        ref: "src/ui/hud.test.ts#UI acceptance 21: every message with a clock covers the lasting text for its own time, and then it is back"
        status: pass
      - kind: unit
        ref: "src/ui/hud.test.ts#UI acceptance 14: of every two messages the higher one shows, whichever is newer"
        status: pass
      - kind: unit
        ref: "src/ui/hud.test.ts#neither of the two lasting texts shows with a tilt (12 D-28)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The event text JACKPOT LIT n turns into the lasting one without a second write"
    verification:
      - kind: unit
        ref: "src/ui/hud.test.ts#after a relight JACKPOT LIT covers the ranks below 13 for 180 steps, and then stays without a second write (T-12-04)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The new texts fit the HUD of the real page in eight windows and two fonts"
    verification:
      - kind: automated_ui
        ref: "node .planning/phases/12-first-light-finale/look/hud-widths.mjs --ref HEAD"
        status: pass
    human_judgment: false

duration: 12min
completed: 2026-12-30
status: complete
---

# Phase 12 Plan 02: Lasting Texts of Double Dawn Summary

**In Double Dawn the status line now keeps `JACKPOT LIT n`, or `SHOOT AN ORBIT` under a running mission, below every message about an event**

## Performance

- **Duration:** about 12 min with the reading, counted from the last commit of 12-01
- **Started:** 2026-12-30T18:42:20Z (first change; the reading came before)
- **Completed:** 2026-12-30T18:50:11Z
- **Tasks:** 2
- **Files modified:** 5, one of them new

## Accomplishments

- D-28: a player with a mission in Double Dawn can read what to shoot on every step on which no message shows. Without a mission `SHOOT AN ORBIT` stays in the mission line alone.
- The texts use no rule of the finale, and no file in `src/game` changed. They stay if First Light is cut (D-25).
- The HUD of the real page was measured with both texts: `608 pages measured, 0 problems`.

## Task Commits

1. **Task 1: From a lit jackpot under a running mission to the text on the page (tracer)** - `1ace9da` (feat)
2. **Task 2: The new texts in the real page** - `4b57784` (docs)

The plan names one commit per task, so the failing tests are in the same commit as the change. They were run against the old `hud.ts` first.

**RED, Task 1:** 10 of 259 tests in `hud.test.ts` failed, the named one ("UI acceptance 21") with an empty line where `JACKPOT LIT 60,000` was wanted. The check of GSD says `RED_EVIDENCE_OK`. Assessment: with a mission in Double Dawn the line is empty, which is the planned gap.

## Files Created/Modified

- `src/ui/hud.ts` - the code `shootOrbit`, one branch for each text behind `oneBall`, and the table at `StatusCode` with 20 ranks
- `src/ui/hud.test.ts` - both texts in `MESSAGES`, and the tests of time, cover, return, number of writes and the other states
- `src/ui/hud-layout.test.ts` - the new code in its table of longest values
- `src/sandbox/game-e2e.test.ts` - acceptance 21 with the real rules, and two older tests that expected an empty line
- `.planning/phases/12-first-light-finale/look/hud-widths.mjs` - the script of Phase 11 with two more states

## Decisions Made

None beyond the plan's own choices, which are in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Two test files that the plan does not name**
- **Found during:** Task 1, by `tsc` and by running `src/sandbox` as well
- **Issue:** `hud-layout.test.ts` lists every status code, so its types failed. Two tests in `game-e2e.test.ts` expected an empty status line in Double Dawn with a lit jackpot, which D-28 changes on purpose. The plan's own check runs `src/ui` alone and does not see the second file.
- **Fix:** One line in `hud-layout.test.ts`. The walk through Double Dawn now expects the lasting text, with its length. The test of the launch hint collects the jackpot first: then the line is empty again, and the test still shows that the hint stays away without a message to cover it.
- **Files modified:** src/ui/hud-layout.test.ts, src/sandbox/game-e2e.test.ts
- **Committed in:** 1ace9da

**2. Added: acceptance 21 with the real rules**
- The plan asks for the test in `hud.test.ts` alone, over fake rules. One more test in `game-e2e.test.ts` plays a real mission into Double Dawn, with a warning, a jackpot, a cleared bank and a relight.
- **Committed in:** 1ace9da

---

**Total deviations:** 1 auto-fixed (blocking), 1 test added
**Impact on plan:** None on the behavior.

## Issues Encountered

- No older state of the width script had to change: each state of Double Dawn in it shows an event, or an unlit jackpot without a mission.

## Verification

- Task 1: `types 0, tests 0`, 349 tests in 3 files. Run again after the commit as the tracer gate: passed.
- Beyond the plan, before the commit: `src/ui` and `src/sandbox`, 705 tests in 16 files, pass. ESLint and Prettier pass on the changed files.
- Task 2, on `4b57784`: `608 pages measured, 0 problems`. The least room that `JACKPOT LIT 1,000,000` leaves to the edge of its panel is 21.4 px, and `SHOOT AN ORBIT` 96.4 px.
- Control: on `ed421a9`, before this plan, the script finds 4 problems in one window. Both texts are missing in both fonts.
- **Not run:** `npm run check`, the whole test suite, the build and the gates. The full check is the first step of 12-04. No person looked at the page or listened with a screen reader.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 12-08 splits rank 18 into the ranks 19 and 21 of the contract and puts the text of a lit First Light between them. The two branches behind `oneBall` in `HudView.update()` are the place.
- When a lasting text comes back after an event, a screen reader says it again. 12-UI-SPEC accepts that.
- FINAL-01 stays open.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-30*

## Self-Check: PASSED

Both commits are in the history, the five files and this file exist, and the coverage block has no error (4 of 4 covered by passing tests).
