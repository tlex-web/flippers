---
phase: 12-first-light-finale
plan: 09
subsystem: presentation
tags: [lamps, first-light, wcag, flash-limit, reduced-motion, canvas]

requires:
  - phase: 12-first-light-finale (12-01)
    provides: "LampTracker.limited(), the limit of three rises for every lamp, and the made-up game madeUpRises()"
  - phase: 12-first-light-finale (12-06)
    provides: "Multiball.firstLight (FirstLightView) with the ages of start and end, isLockLit(), getSaucerUse() with First Light"
  - phase: 12-first-light-finale (12-07)
    provides: "finaleRules and onStep of playMissionGame(), promoteToTop()"
provides:
  - "Four stars, lamps 22 to 25: LAMP_FIRST_ORBIT_740, LAMP_FIRST_ORBIT_741, LAMP_FIRST_BANK, LAMP_FIRST_SAUCER; LAMP_COUNT is 26"
  - "FIRST_LIT (#ffb21f), used by the stars alone"
  - "Two looks for lit at the saucer: blink for what the next catch does, LAMP_WAIT_LEVEL (0.4) for what has to wait"
  - "FIRST_LIGHT_ORDER and FIRST_LIGHT_OUT: the start whose light stays, and the way back"
  - "LampFirstLight, what the lamps read from First Light; LampMultiball with isLockLit and firstLight"
affects: [12-11, 12-12, 12-14, 12-15, 12-17, 12-19, look tools, play session]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 150000
  tasks: 3
  commits: 3
plan_head_before: 2ced97e5bb3f1d0afa6cb907bfa3ee87637f6b23
plan_head_after: d5191af971c3d9886400311bb8bd3ddaff9e0ced

tech-stack:
  added: []
  patterns:
    - "A blink that joins the goal of a mission is one small class, JoiningBlink, for arrows and star"
    - "Pictures that must not change are pinned by a hash of all lamp levels over a played game, taken with the old lamps.ts"
    - "The contract's tables stand in the test as tables, and a missing row fails by its count"

key-files:
  created: []
  modified:
    - src/render/lamps.ts
    - src/render/lamps.test.ts
    - src/render/palette.ts
    - src/render/palette.test.ts
    - src/render/save-post.test.ts
    - src/render/table-renderer.test.ts
    - src/sandbox/presentation.determinism.test.ts

key-decisions:
  - "The catch for First Light ends the lap of light of the mission before it, as a new mission does. Otherwise a diamond of the lap and a star could be wanted at the same place"
  - "The rays of a jackpot that was paid keep their 60 steps while First Light is only lit, beside the blinking star; the end of First Light takes them only from its own jackpots"
  - "Reduced motion that is set or taken back in the middle of start or end never takes a light away that is on, and never brings one back"

patterns-established:
  - "Whatever has to be dark in First Light is held back at its own source (goalOf, sweepAge, updateRays); addFirstLight() only adds light"

requirements-completed: []

coverage:
  - id: D1
    description: "While First Light is lit a star stands at the saucer in place of the diamond: it blinks while a catch starts it and glows at 0.4 while it has to wait"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/render/lamps.test.ts#the star at the saucer while First Light is lit, in a real game (12-09, FINAL-01, 12 D-01, D-02, D-20)"
        status: pass
      - kind: unit
        ref: "src/render/lamps.test.ts#two looks for lit: every row of the table of 12-UI-SPEC (12-09, acceptance 1 to 3)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Star, suns, rays and diamond at the saucer follow the table for every combination of First Light, lock, jackpot, mission, tilt and tally, and a star and a diamond are never wanted at one place"
    requirement: "FINAL-01"
    verification:
      - kind: unit
        ref: "src/render/lamps.test.ts#Star, suns, rays and diamond at the saucer follow the table for every combination of First Light, lock, jackpot, mission, tilt and tally: while playing"
        status: pass
    human_judgment: false
  - id: D3
    description: "From the catch to the end each of the 26 lamps does what the contract says, and bolt, save ring, suns and the ring of the cup go on telling the truth"
    requirement: "FINAL-01"
    verification:
      - kind: unit
        ref: "src/render/lamps.test.ts#what each of the 26 lamps does in First Light (12-09, 12 D-21, 12-UI-SPEC acceptance 1)"
        status: pass
      - kind: integration
        ref: "src/render/lamps.test.ts#the save ring and the suns of a First Light that is played (12-09, 12 D-07, D-08, 12-UI-SPEC acceptance 9)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The start lights 14 lamps one after the other and they stay; the end puts out stars and rays at once and eight in turn; a tilt puts out everything at once; reduced motion does both together"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/render/lamps.test.ts#the start of First Light and its end (12-09, FINAL-01, 12 D-14, D-15, D-18, D-21, 12-UI-SPEC acceptance 4 to 7)"
        status: pass
    human_judgment: false
  - id: D5
    description: "No lamp of the 26 comes on more than three times in a second, in games from Dawnwarden too"
    requirement: "FINAL-01"
    verification:
      - kind: unit
        ref: "src/render/lamps.test.ts#100,000 steps of a made-up game that switches every light on and off: none of the 26 lamps does"
        status: pass
      - kind: integration
        ref: "src/render/lamps.test.ts#no lamp comes on more than three times in a second in games from Dawnwarden (12-09, 12 D-26, 12-UI-SPEC acceptance 8)"
        status: pass
    human_judgment: false
  - id: D6
    description: "With the switch off, and below Dawnwarden with it on, every lamp has the level it had before"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/render/lamps.test.ts#without First Light every lamp is on every step as it was before it (12-09, 12 D-31)"
        status: pass
      - kind: unit
        ref: "src/render/table-renderer.test.ts#the static layer is the same with and without the four stars (12-UI-SPEC acceptance 10)"
        status: pass
    human_judgment: false
  - id: D7
    description: "The star is told from ball, diamond, sun and ray, 0.4 from lit, and the lit table reads as the end of the story"
    requirement: "FINAL-01"
    verification: []
    human_judgment: true
    rationale: "Stills were looked at by the executor alone. Nobody has seen the blink, the start or the end in motion, and whether it is understood is for the user at the play session"

duration: 43min
completed: 2026-12-31
status: complete
---

# Phase 12 Plan 09: The Light of First Light Summary

**A star at the saucer blinks when a catch starts First Light and glows at 0.4 when it has to wait; then 14 lamps come on one after the other and stay, four stars mark the shots that pay, and the end puts them out in turn**

`finaleRules` stays off by default, so a player of the shipped game sees no change yet.

## Performance

- **Duration:** 43 min with the reading, from the last commit of 12-08 to the last commit of code
- **Completed:** 2026-12-31T04:02:01+01:00 (last commit of code)
- **Tasks:** 3
- **Files:** 7 modified

## Accomplishments

- All nine rows of "Two looks for lit" and all 26 x 4 cells of "What each lamp does" are tables in the test. A missing row fails by its count.
- The rays go out with the end, also when a jackpot was paid 1, 30 or 59 steps before it.
- 60 games of the aiming player from Dawnwarden, 1,379,935 steps: with the limit no lamp comes on four times in 120 steps, without it three do. A star and a diamond were never wanted at the same place.
- Without First Light nothing moved: the levels of the 22 older lamps have the same hash as with the old `lamps.ts`, over three played games of 26,553 steps in all, every other 1,000 of them with reduced motion.

## Task Commits

1. **Task 1: The star at the saucer (tracer)** - `b2dea07` (feat)
2. **Task 2: What each of the 26 lamps does** - `675ec24` (feat)
3. **Task 3: Start, end, tilt and the limit** - `d5191af` (feat)

The plan names one commit per task, so the failing tests are in the same commit as the change. They were run against the code before it, and GSD's check said `RED_EVIDENCE_OK` for each named one:

- **Task 1:** 29 tests failed. Named: the star joins the goal of a running mission, `step 60: expected +0 to be 0.25`. Assessment: there is no star, the planned gap. This record was made with the old file put back. The tracer itself failed before the change with `"star, step 51: 0.000, not 0.250"`, but the check cannot read a list of several lines.
- **Task 2:** 16 failed. Named: row 2, `lamp 19, step 0: expected +0 to be close to 0.25`. Assessment: a lit lock beside a lit First Light went dark, because the catch no longer locks.
- **Task 3:** 15 failed. **The test of the rays, before the change:** `step 0 of the end: expected 1 to be close to 0.9333333333333333`. The 60 steps of the paid jackpot held them at full light. It failed for 1, 30 and 59 steps alike, so trap 3 of 12-PATTERNS was right.

## Controls: one rule of `lamps.ts` changed by hand

The file was put back and compared each time.

| Changed | Tests that fail |
|---|---|
| The end of the turn does not break off the way back | 1: a ball served within the 64 steps lights them again |
| The lap of light goes on after the catch | 2 |
| The ball kept for First Light shows as a locked one | 8 |
| A lit lock is read from `getSaucerUse()` alone | 12 |
| The star does not ask for the state of the game | 4 |
| The goals do not wait | 1 |
| The lap keeps its last turn, the diamond, beside the star | 1 |
| Taking back reduced motion takes the light of the start back | 1 |
| The rays follow the rule in First Light | 2 |
| A jackpot after the end loses its rays too | 2 |

In the repo, run each time: without the limit the made-up game has 281 fourth rises on 10 lamps, seed 12 has one of the bolt (18827, 18887, 18923, 18940) and seed 27 one of arrow 740 (10734, 10762, 10801, 10836).

## Clearances of the stars (m)

| To | Computed from the shapes | Contract |
|---|---|---|
| The front of a target | 0.0369 | 0.037 |
| A ray, and its glow | 0.0721, 0.0221 | 0.07, 0.02 |
| A sun, and its halo | 0.1081, 0.0478 | 0.11, 0.05 |
| A bat, a sling | 0.94, 0.66 | clear |

## What can be seen

30 stills of real games with the rules on, in three sizes, drawn by a temporary copy of `look/shots.mjs`; eight were looked at, the others not. The copy and its scenes are not in the repo. 12-14 needs scenes of its own.

- **Stands out:** the four stars, at 1440x900 and at 812x375 too, also with everything else lit. They read as yellow rather than gold, as the contract says. The chevrons are paler and only at the top.
- **0.4 against lit:** clear at 1440x900. At 812x375 the waiting star is a small brown mark: it can be told from the lit one, but it is easy to miss beside the rays.
- **Hard to tell at 812x375:** the two suns at 0.4 are faint, hardly more than spots, above the bright star and rays. At 1440x900 they read as dim suns.
- **Close together:** star and arrow at the left orbit, and the star of the bank right below, form a column of three marks. Each keeps its shape.
- A ball beside a star was told from it in every picture looked at.
- At step 60 of the start (345x700) the left side is lit and the right one dark. At step 24 of the end stars and rays are gone, and rollover 402 is fading.

Not seen: anything in motion, color blindness, pixel ratio 2.

## Decisions Made

- The three in the frontmatter.
- **The rays in the row "a catch starts it now".** The table says none. A jackpot of a last chance can bring the rank, and "the 60 steps of the rays stay as in 11-UI". So the star blinks beside those rays for up to 60 steps.
- **An orbit paid just before the end keeps its arrow for its 60 steps,** also through the dark half of the blink. That is the rule of 11-UI for the lane that paid.

## Deviations from Plan

**1. The two games are played to their end, and not only to the end of the Double Dawn after First Light**
- **Issue:** Up to there neither game has a fourth rise, so the control would have shown nothing. The cases of the research come later: seed 27 in the next Double Dawn, seed 12 near the end.
- **Fix:** Whole games of 29,035 and 24,863 steps. The steps are those of the research less one, because the test counts from 0.
- **Committed in:** d5191af

**2. [Rule 2 - Missing] The lap of light ends with the catch for First Light**
- **Issue:** The plan does not say what a lap does that still runs at the catch. Its diamonds would light during "held, all diamonds dark" and at the place of a star.
- **Fix:** One condition in `sweepAge()`, with a test for both forms of the lap.
- **Committed in:** 675ec24

**3. Small ones**
- The blink of the arrows moved into the class `JoiningBlink`, which the star shares. The hash above shows that the arrows did not change.
- The test for the suns' distance to other lenses leaves out the star at the saucer, which is larger than the diamond there and has distances of its own in the contract.

---

**Total deviations:** 1 auto-fixed (missing), 1 control in another form, notes on tests
**Impact on plan:** None on what a player sees. No scope creep.

## Issues Encountered

- None that is open. Two of my first tests had mistakes: a ball that was not taken out played on by itself and lit an inlane, and the made-up game came to First Light too rarely to say anything about the stars.

## What the two backstop tests do not show

- **The table at the saucer** is checked on 152 made-up combinations and on two real games. It does not show that a player understands a dim star.
- **Reduced motion:** score, times, jackpots and state were compared on every step of a First Light played both ways. The texts were not: the HUD never gets the setting. Nobody looked at it with the setting of a real system.

## Verification

- Task 1: `types 0, tests 0`, 726 tests in 15 files. Run again after the commit as the tracer gate: the same.
- Task 2: `types 0, tests 0`, 264 tests in 2 files.
- Task 3: `types 0, tests 0`, 771 tests in 15 files, and `changed: none, edited in history: none, table or packages: none`.
- Beyond the plan: all of `src/sandbox` on the last commit, 357 tests in 13 files, pass. ESLint and Prettier pass on `src/render` and `src/sandbox`.
- **Not run:** the full check, the soak and the build. The orchestrator runs them after this wave. Nobody has played First Light in a browser.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- `main.ts` needs no change: the lamps get the `Multiball` already.
- For 12-14: `EVERY_LAMP` follows `LAMP_COUNT`, so `lamps-all` now draws stars and diamonds at the same places, which no game does. `realGame()` of `scenes.js` needs `finaleRules: true` until 12-12, and `composeGame().ranks` promotes after the start step.
- For 12-15: the rows for seeds 12 and 27 are in the test named "in games from Dawnwarden". It plays whole games.
- `madeUpRises()` now plays First Light too, so its exact steps have changed.
- FINAL-01 stays open.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-31*

## Self-Check: PASSED

The three commits are in the history, the seven files and this file exist, and the coverage block has no error (6 of 7 covered by passing tests, 1 left to the user).
