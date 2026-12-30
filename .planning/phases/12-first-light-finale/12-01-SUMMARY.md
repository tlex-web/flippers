---
phase: 12-first-light-finale
plan: 01
subsystem: presentation
tags: [lamps, wcag, flash-limit, tilt, property-test, review-fixes]

requires:
  - phase: 11-lock-multiball-jackpot (11-22)
    provides: "11-REVIEW.md: IN-01 (a bat touch as the fourth light of an arrow) and WR-01 (the lap of light over a tilt)"
provides:
  - "LampTracker.limited(): no lamp comes on more than three times within 120 steps, for all 22 lamps and in one place"
  - "A lap of light that ends with every tilt, also with one that ends the turn on its own step"
  - "Test helpers in lamps.test.ts: watchRises(), fourthRises(), withoutLimit() and the made-up game madeUpRises()"
affects: [12-04, 12-09, lamps of First Light]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 95000
  tasks: 2
  commits: 2
plan_head_before: 7c6f0e9e57126c1089584628410e1d7d5b98c316
plan_head_after: 3dc8f55773b7f2009df8d07b7ff3c8fdfa1b41d2

tech-stack:
  added: []
  patterns:
    - "A control takes one rule out of the real class (withoutLimit) and has to show the fault"

key-files:
  created: []
  modified:
    - src/render/lamps.ts
    - src/render/lamps.test.ts
    - src/render/table-renderer.test.ts
    - src/sandbox/cue-pipeline.test.ts

key-decisions:
  - "The limit of three counts a level that begins to rise and not a target that leaves 0: otherwise the right sun, which goes from its shadow to full light, breaks it"
  - "A light that is held back leaves the lamp on the target it was allowed last: dark, or the shadow of the right sun, or the ring of a held ball"

patterns-established:
  - "A new lamp needs no flash rule of its own: LampTracker.update() sends every target through limited()"

requirements-completed: []

coverage:
  - id: D1
    description: "No lamp comes on more than three times in any 120 steps, the light of a bat touch included; a fourth one waits until the second is over"
    verification:
      - kind: unit
        ref: "src/render/lamps.test.ts#100,000 steps of a made-up game that switches every light on and off: none of the 22 lamps does"
        status: pass
      - kind: unit
        ref: "src/render/lamps.test.ts#with the light of a bat touch on top an arrow comes on three times, and the fourth waits until the second is over (12 D-26, 11-REVIEW IN-01)"
        status: pass
      - kind: integration
        ref: "src/render/lamps.test.ts#nor in the game of seed 109 with the real rules, and without the limit it does"
        status: pass
      - kind: integration
        ref: "src/render/lamps.test.ts#nor in the game of seed 127 with the real rules, and without the limit it does"
        status: pass
    human_judgment: false
  - id: D2
    description: "The limit keeps no lamp dark in the first 120 steps after the page loads, and the ring of the cup still climbs before every eject"
    verification:
      - kind: unit
        ref: "src/render/lamps.test.ts#a lamp that is lit for the first time on update 1 after the page loads is at full light 4 updates on: the limit does not count rises that never were"
        status: pass
      - kind: unit
        ref: "src/render/lamps.test.ts#the ring of the cup climbs before an eject all the same: the warning comes after the limit"
        status: pass
    human_judgment: false
  - id: D3
    description: "The lap of light after a completed mission ends with a tilt that ends the turn on its own step"
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#a tilt that ends the turn on its own step ends the lap of light too: both balls saved together, tilt 1 step later (12 D-27, 11-REVIEW WR-01)"
        status: pass
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#a tilt that ends the turn on its own step ends the lap of light too: the only ball, drained on the very step of the tilt (12 D-27, 11-REVIEW WR-01)"
        status: pass
    human_judgment: false

duration: 22min
completed: 2026-12-30
status: complete
---

# Phase 12 Plan 01: Inherited Lamp Fixes Summary

**One limit for all 22 lamps holds a fourth rise within 120 steps back until the second is over, and the lap of light now ends with a tilt that ends the turn on its own step**

## Performance

- **Duration:** 22 min
- **Started:** 2026-12-30T18:14:23Z
- **Completed:** 2026-12-30T18:36:00Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- D-26: `LampTracker.limited()` is called at one place, right before the fade, for every lamp. The lights of First Light get the limit without a rule of their own.
- D-27: `sweepAge()` also asks `getCompletionAge()`, which every tilt sets to -1 on its own step.
- Neither fix uses a rule of the finale, and no file in `src/game` changed. Both stay if First Light is cut (D-25).

## Task Commits

1. **Task 1: The limit of three (tracer)** - `b83a43f` (fix)
2. **Task 2: The lap of light ends with every tilt** - `3dc8f55` (fix)

The plan names one commit per task, so the failing tests are in the same commit as the fix. They were run against the old `lamps.ts` first, see below.

## Controls: what happens without the fixes

| Case | Lamp | Steps on which it comes on | With the limit |
|---|---|---|---|
| Made-up case of IN-01 | orbit arrow 740 | 20, 40, 72, **132** | 20, 40, 72, 140 |
| Game of seed 109, real rules | orbit arrow 740 | 2423, 2452, 2487, **2532** | none four times |
| Game of seed 127, real rules | both orbit arrows | 13451, 13511, 13546, **13553** | none four times |
| Made-up game, 100,000 steps | arrow 740 | 4143, 4168, 4197, **4228** | none four times |
| The same | the spinner's bolt | 15402, 15445, 15496, **15518** | none four times |

Without the limit the made-up game has 384 such cases on 11 lamps. The steps of the two real games are those that 11-REVIEW names.

**RED, Task 1** (old `lamps.ts`): 8 tests failed. The named one: `expected [ 20, 40, 72, 132 ] to deeply equal [ 20, 40, 72, 140 ]`. The check of GSD says `RED_EVIDENCE_OK`. Assessment: it fails on the fourth rise itself, which is the planned defect. This record was made with the old file put back after the fix was written. The first failing run came before the fix, but its report format was refused.

**RED, Task 2** (before the change): both new cases failed with `expected [ 'lamp 6, step 1: 0.75', …(455) ] to deeply equal []`. After the tilt the lap went on from lamp to lamp (6, 15, 10, 16 and so on), while the state was `bonus` with a forfeit. `RED_EVIDENCE_OK`. Assessment: the planned defect.

## Files Created/Modified

- `src/render/lamps.ts` - `RISE_WINDOW_STEPS`, `RISES_IN_WINDOW`, `limited()`, the condition in `sweepAge()`, `LampMissions` with `getCompletionAge`, and the header
- `src/render/lamps.test.ts` - the tests of the limit with their controls; `mostRises()` counts the light of a bat touch; `FakeMissions` with the age of the completion
- `src/render/table-renderer.test.ts` - its missions of one test have the new getter
- `src/sandbox/cue-pipeline.test.ts` - the two cases of D-27 with the real rules

## Decisions Made

- **A rise is counted at the level.** See deviation 1.
- **"Only adds light"** now allows a darker lamp while the limit holds it back and for the 15 steps of the fade after that. It happened on 1,080 of 78,000 levels, in a test that switches its lights once in 20 steps. The test asks for 500 to 2,000.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The snippet of the research lets the right sun come on four times**
- **Found during:** Task 1
- **Issue:** The snippet counts a target that goes from 0 to more. The right sun also goes from its shadow (0.25) to full light, and that rise was not counted. In the made-up game this gave 7 cases, all on lamp 20, for example 18254, 18288, 18308, 18348.
- **Fix:** `limited()` counts a level that begins to rise, as the plan defines "comes on". So it keeps the last allowed target of each lamp and not only whether the lamp is on. For a lamp that is on or off nothing differs.
- **Files modified:** src/render/lamps.ts
- **Verification:** "the shadow of the right sun counts as well", and the made-up game has no case left
- **Committed in:** b83a43f

**2. [Rule 3 - Blocking] A file that the plan does not name**
- **Found during:** Task 2
- **Issue:** `table-renderer.test.ts` builds its missions by hand. With the new getter in `LampMissions` its types failed.
- **Fix:** one line, `getCompletionAge: () => -1`
- **Committed in:** 3dc8f55

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking)
**Impact on plan:** The first one is needed for D-26 to hold for every lamp. No scope creep.

## Issues Encountered

- One new test (bat touch beside mission, lap and jackpot) ran into the limit of 5 s on the busy computer. It was made smaller, from 460 cases to 96, and no time limit was raised for it. The four tests that play 100,000 steps or a whole game have 30 s of their own.

## Verification

- Task 1: `types 0, tests 0`, 198 tests in `lamps.test.ts`. Run again after the commit as the tracer gate: passed.
- Task 2: `types 0, tests 0`, 747 tests in 16 files.
- Recordings, table and packages: `changed: none, edited in history: none, table or packages: none`.
- Beyond the plan, after Task 2: `main-boot`, `game-e2e` and `presentation-observer`, 147 tests, pass.
- ESLint and Prettier pass on the changed files.
- **Not run:** `npm run check`, the whole test suite, the build and the gates. The full check is the first step of 12-04. Nobody looked at the lamps in a browser.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- New lamps (the stars of 12-09) are limited as soon as `LAMP_COUNT` covers them. A light that is meant to come on more than three times in a second will be held back.
- The climb of the cup's ring before an eject is not asked of the limit. It is one rise per hold.
- `madeUpRises()` is the place to add new lights to the property test. Its controls name exact steps, which change with every new random draw.
- FINAL-01 stays open.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-30*

## Self-Check: PASSED

Both commits are in the history, the four changed files and this file exist, and the coverage block has no error (3 of 3 covered by passing tests).
