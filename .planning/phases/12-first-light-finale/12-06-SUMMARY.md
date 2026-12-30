---
phase: 12-first-light-finale
plan: 06
subsystem: game-rules
tags: [multiball, first-light, jackpot, ball-save, tilt, step-clock]

requires:
  - phase: 12-first-light-finale (12-05)
    provides: "saucerUse() with First Light, the module FirstLight, Missions.endForFirstLight() and startAfresh(), promoteToTop()"
  - phase: 12-first-light-finale (12-04)
    provides: "The switch finaleRules, off by default, and ComposedGame.ranks"
  - phase: 12-first-light-finale (12-03)
    provides: "The counter and the ring of eight element ids of paid jackpots"
provides:
  - "First Light in the composed game with finaleRules: true: caught, launched, paid, saved, ended on time or lost to a tilt"
  - "Fifth argument finaleRules of Multiball, default false, and the readonly Multiball.firstLight (FirstLightView)"
  - "Helpers of multiball.table.test.ts: atTheTop(), firstLight(), toItsEnd(), completeNext(), earnAgain(), and the option finaleRules of makeGame()"
affects: [12-07, 12-08, 12-09, 12-10, 12-11, 12-12, 12-13, lamps, HUD, observer, scripted players, watchdog]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 120000
  tasks: 3
  commits: 3
plan_head_before: 73beafc869cded8fccdca4a37b163f82081029da
plan_head_after: 1e4cba1dd3427610537409d414932be2ae2e1df6

tech-stack:
  added: []
  patterns:
    - "Two kinds of multiball share one object and its phases, and firstLight.isOn() tells them apart"

key-files:
  created: []
  modified:
    - src/game/multiball.ts
    - src/game/multiball.test.ts
    - src/game/multiball.table.test.ts
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts

key-decisions:
  - "A First Light that is on is lost in endTurn(), so every end of a turn takes it along and not only a tilt; the ages of its end are ended by a tilt and game over alone"
  - "getJackpotValue() says 75,000 from the catch on, not only from the start"

patterns-established:
  - "Tests of the finale begin with atTheTop(), which asks for finaleRules: true by name and promotes after the start step"

requirements-completed: []

coverage:
  - id: D1
    description: "At Dawnwarden the player catches First Light at the saucer, launches the second ball by hand, and after 5,640 steps with a ball in play two balls play on as a Double Dawn without a save"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#First Light, from the catch to the two balls after it (FINAL-01, 12 D-02, D-03, D-14, D-15)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every main shot pays 75,000 on top of its points, several on one step each, and promotes nobody; all other parts pay as usual"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#what First Light pays (FINAL-01, 12 D-09 to D-12)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every drained ball comes back from the catch to the last step, both at once too, and the clock stands while none is in play"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#no ball is lost in First Light (FINAL-01, 12 D-06 to D-08)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Lock, bank, running mission, ball number, skill shot and ball save are treated as decided, and there are never more than two balls"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#what First Light leaves alone (FINAL-01, 12 D-02 to D-04, D-12)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The missions start afresh at the end and after a tilt, First Light can be earned again, and a new game is clean"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#the end of First Light, and what comes after it (FINAL-01, 12 D-05, D-14 to D-19)"
        status: pass
      - kind: integration
        ref: "src/game/multiball.table.test.ts#First Light is lost with its balls (FINAL-01, 12 D-18)"
        status: pass
    human_judgment: false
  - id: D6
    description: "With the switch off, which is the default, the game is as before"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts, replay-targets.test.ts, replay-missions.test.ts, replay-multiball.test.ts"
        status: pass
    human_judgment: false

duration: 62min
completed: 2026-12-30
status: complete
---

# Phase 12 Plan 06: First Light Is Played Summary

**First Light runs on the real table as a mode of the multiball: caught at Dawnwarden, 47 s in which every main shot pays 75,000 and every ball comes back, then two balls play on and the missions start afresh**

It is behind the switch `finaleRules`, which stays off by default until 12-12. A player of the shipped game sees no change.

## Performance

- **Duration:** 62 min, about 34 of them for the full check
- **Started:** 2026-12-30T22:53:49Z
- **Completed:** 2026-12-30T23:55:21Z
- **Tasks:** 3
- **Files:** 5 modified

## Accomplishments

- A catch at Dawnwarden pays 2,500, keeps its ball without a limit and gives the player a second one to launch. First Light starts when that one is clear of the chute.
- Both orbits, each target that falls and a catch pay 75,000 more, always. Three on one step paid 225,000.
- For 5,640 counted steps no ball is lost. When both drain on the last step, the clock waits for the first one to leave the chute.
- A lit lock stays lit through it, and there are never more than two balls.
- At the end and after a tilt the missions start afresh and pay 100,000 to 250,000. All four of them light the next First Light; three and a jackpot do not.
- With the switch off, all four closed sets replay bit for bit, and no recording changed.

## From a tilt to the next serve

The limit is 1,200 steps. The longest of the rows with First Light took 535.

| Where the balls are at the tilt | Steps |
|---|---|
| One held, the second one at rest on the plunger | 366 |
| One held, the second one on its way up the chute | 535 |
| One held, the second one falling back in the chute | 412 |
| One held, the second one still owed | 366 |
| One held, the second one in play, 30 steps after the start | 376 |
| Both in play, 100 steps after the start | 505 |
| One held for a jackpot, the other one in play | 504 |
| Both drained, one waits for the chute | 526 |
| Both in play, in the grace | 505 |
| Both in play, on the step on which the time would be out | 505 |

## Task Commits

1. **Task 1: One First Light on the real table (tracer)** - `b93b31d` (feat)
2. **Task 2: What pays, what comes back, what counts for nothing** - `8dcb829` (feat)
3. **Task 3: The end, a tilt, a new game, a second one** - `1e4cba1` (feat)

The plan names one commit per task, so the failing tests are in the same commit as the change. They were run first, and the check of GSD said `RED_EVIDENCE_OK` each time:

- **Task 1:** 6 of 409 tests failed, the named one with `expected [ true, 'mission' ] to deeply equal [ true, 'firstLight' ]`. The constructor already had its fifth argument, so that the test failed on its assertion and not on a missing name. Assessment: nobody asks First Light at the saucer, the planned gap.
- **Task 2:** 13 of 437 failed, the named one because the next jackpot was shown with 40,000 and not 75,000. Assessment: the planned gap. Two of the 13 (the whole bank, the parts that pay no jackpot) failed through mistakes of the test itself, see Issues.
- **Task 3:** 16 of 458 failed, the named one with `expected [ true, true, false ] to deeply equal [ false, false, false ]`. Assessment: a tilt does not reach First Light, the planned gap.

## Controls: one rule changed by hand

Each time the file was put back and compared byte for byte.

| Changed in `multiball.ts` | What fails |
|---|---|
| `startAge` -1 at the handover | 4 tests. The tracer: `expected [ 'running', +0, -1 ] to deeply equal [ 'running', +0, 1440 ]`. Balls that drain 5,640, 5,641 and 7,640 steps after the start: `expected 1 to be +0`, they are saved for good |
| The line `this.promoted = false` left out | 1 test, "the jackpot that promoted in an earlier Double Dawn does not make these promote (trap)": `expected [ +0, true ] to deeply equal [ +0, false ]` |
| No sum over a step | 3 tests |
| A target that pays does not bring `clearsSeen` up to date | 1 test: the first target after it lights a lock |
| The clock runs after the look for a start | 43 tests |
| No `startAfresh()` after a tilt | 16 tests |
| A tilt does not reach First Light | 20 tests |
| One ball left ends it | 1 test |

## Decisions Made

- The two in the frontmatter. The other choices are those of the plan.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing safety] Any end of a turn loses a First Light that is on**
- **Found during:** Task 3
- **Issue:** The action puts `lose()` and `startAfresh()` into `onTilt()` alone. A turn cannot end in another way while First Light is on, because every ball is saved. But if it ever did, the mode would stay on and save balls for good (T-12-13: "outlives a tilt or the end of a turn").
- **Fix:** Both calls stand in `endTurn()`, which a tilt, the lost last ball, game over and a new game go through. `onTilt()` and `onGameOver()` end the ages besides. For a tilt the order and the result are those of the plan.
- **Verification:** two rows in `multiball.test.ts` for the lost last ball and game over
- **Committed in:** 1e4cba1

**2. One case of the plan cannot be played: both balls drain at clock step 0**
- **Issue:** On the start step one ball lies in the cup, so it cannot drain.
- **Fix:** The table test lets the second one drain there. That every ball is saved on that step and each one after it is tested on the rules alone, for all 5,640 steps.
- **Committed in:** 8dcb829

**3. Small changes to the tests around it**
- `doubleDawn()` shares its last part with `firstLight()` as `withBothInPlay()`. The helper for a ball over the post and the place below the spinner moved to the top level of the file.

---

**Total deviations:** 1 auto-fixed (missing safety), 2 notes on tests
**Impact on plan:** None on the rules of the game. No scope creep.

## Issues Encountered

- My first tests of Task 2 had mistakes, all found by running them: the bank was hit with three shots, so no sweep was due; a made-up hit missed the kick face of the sling; an inlane had lit the spinner; a target was still down. The expectations were corrected against the rules, not against the result.
- After a tilt in the first First Light of a game `didRaise()` stays false for the rest of it: the tilt itself raised the values. So `MISSIONS PAY DOUBLE` can never show in such a game. That follows D-17 and D-18. 12-09 should know it.

## Verification

- Task 1: `types 0, tests 0`, 650 tests in 4 files. Run again after the commit as the tracer gate: passed.
- Task 2: `types 0, tests 0`, 598 tests in 2 files.
- Task 3: `types 0, tests 0`, 2,283 tests in 32 files. The replays compared 42,110, 43,237, 23,283 and 38,118 rows.
- **Full check on `1e4cba1`, after the last change of code: `ALL PASSED`.** It ran in parts with `gate.mjs`, which does everything of `npm run check -- --build` and judges the joined result by the rules of `scripts/check.mjs`:
  - 123 test files with 4,949 tests, 44 soak files with 45 tests, types, lint, format and build. No part had to be repeated.
  - It was not one run: after 15 of the 21 parts the system stopped it, because memory ran low. No process of it was left. Started again on the same commit, it did the missing 6.
- `changed: none, edited in history: none, table, packages or session: none`.
- `GameState` has no new value, and `multiball.ts` has no list of ids that says what a main shot is.
- **Not checked:** no whole game was played by a scripted player with the switch on, and nobody looked at First Light in a browser. 12-07 plays every state and whole games. Lamps, text and sound of First Light do not exist yet, so with the switch on the HUD still says things like `BALL LOCKED` at the catch.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- `Multiball.firstLight` is the only way to read First Light. Its states are `isLit()`, `isOn()` with phase `"locked"`, `isRunning()`, `isInGrace()`.
- In First Light `getStartAge()` is -1 and `getJackpotNumber()` 0. The Double Dawn after it starts at an age of 1,440 without a count in `getStartCount()`, and its end counts in `getEndCount()`.
- `getJackpotCount()` counts both kinds. `getJackpotAge()` goes on over the end, so what hangs on a jackpot that was just paid also shows after it.
- A First Light that was lost to a tilt keeps `getJackpots()` and `getTotal()` until the next catch or game, but its end age is -1.
- `atTheTop()`, `firstLight()` and `toItsEnd()` in `multiball.table.test.ts` bring a game to each of the five states of 12-07. `firstLight()` hands over at clock step 61.
- FINAL-01 stays open.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-30*

## Self-Check: PASSED

The three commits are in the history, the five files and this file exist, and the coverage block has no error (6 of 6 covered by passing tests).
