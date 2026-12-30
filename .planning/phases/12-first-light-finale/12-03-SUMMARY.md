---
phase: 12-first-light-finale
plan: 03
subsystem: ui
tags: [canvas, particles, jackpot, multiball, presentation, browser-measurement]

requires:
  - phase: 11-lock-multiball-jackpot (11-14, 11-19)
    provides: "The ring and sparks of a paid jackpot, and the picture tools of the look folder"
provides:
  - "Multiball.getJackpotShot(back): the element that paid each of the latest eight jackpots"
  - "ObserverFx.onJackpot(elementId), called once for each paid shot, the earlier one first"
  - "One payoff at each of six places: saucer, both orbits, each drop target"
  - "A jackpot ring of 48 steps, 0.050 to 0.020 m wide, with a white core"
  - "look/shots.mjs and scenes.js of this phase, which measure the ring in the picture"
affects: [12-06, 12-10, 12-14, 12-17, First Light rules, frame time]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 95000
  tasks: 3
  commits: 3
plan_head_before: d273ad540ac3e8116e9679d700596ab16f8a5891
plan_head_after: 0995792ef4693590d2b6add7a7e04cd7fe8233be

tech-stack:
  added: []
  patterns:
    - "A map from element id to payoff, filled from the resolved elements: an id without an entry draws nothing"
    - "A look is measured in the pixels of the picture and not only opened"

key-files:
  created:
    - .planning/phases/12-first-light-finale/look/shots.mjs
    - .planning/phases/12-first-light-finale/look/scenes.js
    - .planning/phases/12-first-light-finale/look/LOOK.md
  modified:
    - src/game/multiball.ts
    - src/app/cue-queue.ts
    - src/sandbox/presentation-observer.ts
    - src/render/effects.ts
    - src/render/table-renderer.ts

key-decisions:
  - "The places of the payoff are one map by element id in EffectsTracker, so an unknown id, NaN and a missing part all end the same way"
  - "JACKPOT_RING_LIFE_S is a ten-thousandth of a step below 48 steps, because the 32-bit ages of the pool fall short of 0.4 s and the ring was drawn a 49th time"

patterns-established:
  - "Scenes marked with `measure` print width and contrast of the ring for each picture"

requirements-completed: []

coverage:
  - id: D1
    description: "The game knows which shot paid each jackpot, and the payoff is thrown once for each at that shot"
    verification:
      - kind: unit
        ref: "src/game/multiball.test.ts#names the shots that paid the latest eight, the newest first, and -1 for any other (12-03, 12 D-29)"
        status: pass
      - kind: unit
        ref: "src/sandbox/presentation-observer.test.ts#several paid on one step throw their light each at its own shot, the earlier one first, with one sound (12-03, 12 D-29)"
        status: pass
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#a lock, Double Dawn and a jackpot, with their texts, the frozen time and all their lamps attached"
        status: pass
    human_judgment: false
  - id: D2
    description: "Ring and 12 sparks stand at the place, size and directions of the contract for the saucer, both orbits and each target"
    verification:
      - kind: unit
        ref: "src/render/particles.test.ts#a jackpot at %s throws one ring there for 48 steps and two sparks in each of six directions, and no shake (12-03, 12 D-29)"
        status: pass
      - kind: unit
        ref: "src/render/particles.test.ts#the payoff goes with its part, and an id that is no main shot throws nothing (12-03, T-12-05)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The ring lives 48 steps, is 0.050 to 0.020 m wide, fades with its age and has a white core; every other ring is as before"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#12-UI-SPEC acceptance 15"
        status: pass
      - kind: unit
        ref: "src/render/table-renderer.test.ts#the payoffs of six jackpots at once set each color once, and nothing is made (12-03, T-12-06)"
        status: pass
    human_judgment: false
  - id: D4
    description: "At 812x375, 24 steps after the payoff, the ring is seen at all six places, and the ball in the cup is not covered"
    verification:
      - kind: automated_ui
        ref: "node .planning/phases/12-first-light-finale/look/shots.mjs --ref 596724a --scenes payoff-saucer,payoff-left-orbit,payoff-right-orbit,payoff-target-720,payoff-target-721,payoff-target-722"
        status: pass
    human_judgment: true
    rationale: "Width and contrast are measured, but whether the payoff is big enough is for the user to say at the play session, with the pictures of before and after"

duration: 27min
completed: 2026-12-30
status: complete
---

# Phase 12 Plan 03: Payoff of a Jackpot Summary

**A paid jackpot throws a wide ring with a white core for 0.4 s and 12 sparks at the shot that paid it, seen and measured at six places in the smallest window**

## Performance

- **Duration:** about 27 min with the reading, counted from the last commit of 12-02
- **Started:** 2026-12-30T18:54:28Z (first change; the reading came before)
- **Completed:** 2026-12-30T19:16:03Z
- **Tasks:** 3
- **Files modified:** 12 in `src`, 15 new in the look folder

## Accomplishments

- D-29: in Double Dawn the ring stands around the cup for 48 steps instead of 24, starts 0.050 m wide instead of 0.020 m, and fades more slowly. The sparks start between the rays and no longer on them.
- At 812x375, 24 steps after the payoff, the ring is 1.3 to 1.5 px wide with a contrast of 4.6 to 4.8 at all six places. Before, no ring was left at that step.
- The payoff uses no rule of the finale and stays if it is cut (D-25). Double Dawn calls it at the cup alone; the other five places have tests and pictures but no caller yet.

## Task Commits

1. **Task 1: One paid jackpot, from the switch of its shot to ring and sparks (tracer)** - `45a343a` (feat)
2. **Task 2: The ring: longer, wider, with a white core** - `596724a` (feat)
3. **Task 3: Seen at 812x375 at all six places, and the pictures** - `0995792` (docs)

The plan names one commit per task, so the failing tests are in the same commit as the change.

**RED, Task 1:** the new `particles.test.ts` on the source of `d273ad5` in a copy: 9 of 41 tests failed, the named one with the ring at the cup where the arrow of orbit 740 was wanted. GSD says `RED_EVIDENCE_OK`. Assessment: the payoff stood at the cup whatever shot paid, which is the planned gap.
**RED, Task 2:** before the change of the renderer the test of acceptance 15 failed with a width of 0.02 m and no core. `RED_EVIDENCE_OK`. Assessment: the ring was drawn like every other one, the planned gap.

## Files Created/Modified

- `src/game/multiball.ts` - the shots of the latest eight jackpots and `getJackpotShot(back)`
- `src/app/cue-queue.ts`, `src/sandbox/presentation-observer.ts` - `onJackpot(elementId)`, once for each paid shot
- `src/render/effects.ts` - the six places, `JACKPOT_RING_LIFE_S`, and sparks with a bumper's speed and life
- `src/render/table-renderer.ts` - widths, fade and white core of the jackpot's ring
- `src/render/particles.ts` - one comment
- Tests of the same parts, and `presentation.determinism.test.ts`
- `.planning/phases/12-first-light-finale/look/` - `shots.mjs`, `scenes.js`, `LOOK.md` and 12 pictures

## Decisions Made

Both are in the frontmatter. The plan proposed the arrays that the class already has for the places. One map by element id replaces them: it needs no check of its own for a wrong id, and the drawing allocates nothing either way.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The ring was drawn a 49th time**
- **Found during:** Task 1, by the test that counts its steps
- **Issue:** The pool adds up ages in 32-bit numbers. 48 steps add up to a hair less than 0.4 s, so with `48 * FIXED_DT` the ring lived one step longer.
- **Fix:** `JACKPOT_RING_LIFE_S = (48 - 1e-4) * FIXED_DT`, with the reason beside it. Widths and alpha change by less than the tests can see.
- **Files modified:** src/render/effects.ts
- **Committed in:** 45a343a

**2. [Rule 3 - Blocking] Files that the plan does not name for Task 1**
- **Issue:** `table-renderer.test.ts` calls `onJackpot()` without an id and expects 24 steps, so types and tests failed. The plan names it in Task 2 only.
- **Fix:** It moved along in Task 1. `presentation.determinism.test.ts` now also checks that the ring of a real Double Dawn stands around the cup, which is an acceptance criterion of Task 1. A comment in `particles.ts` no longer says that the sparks leave the rays.
- **Committed in:** 45a343a

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking)
**Impact on plan:** None on the look or the rules.

## Issues Encountered

- The contrast at the cup is 4.6 and not the 6.0 of the contract. The contract's number comes from a trial before the build. The step of the payoff itself counts in the game, so the ring is at age 25, and the way of measuring may differ. Both are over 3.
- On 12 % of the ring at the cup the contrast is below 3: where it crosses the six rays and touches the other ball. At the other places it is at most 5 %. `LOOK.md` says where.
- Before First Light no rule pays at an orbit or a target, so the scenes tell the effects of it themselves.

## Verification

- Task 1: `types 0, tests 0`, 292 tests in 4 files, with the closed game with two balls equal at 60, 120 and 144 Hz. Run again after the commit as the tracer gate: passed.
- Task 2: `types 0, tests 0`, 736 tests in 18 files.
- Task 3: all six places `seen`, all 12 pictures there. `changed: none, edited in history: none, table or packages: none`.
- Beyond the plan, on `0995792`: `src/render`, `src/sandbox`, `src/app`, `src/audio`, `src/game` and two files of `src/harness`, 3,411 tests in 63 files, pass. ESLint and Prettier pass on the changed source.
- **Not run:** `npm run check`, the rest of `src/harness`, the build and the gates. The full check is the first step of 12-04. The frame time of the new payoff was not measured; 12-14 does that. The user has not seen the pictures.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- First Light can throw the payoff at any of the ids 740, 741, 720, 721, 722 and 750. Its jackpots have to go through the counter and the ring of ids in `payJackpot()`, or the observer does not see them. Eight ids are kept, and up to six fall on one step.
- Six payoffs at once are 78 of the 160 particles.
- 12-14 finds `realGame()`, `played()` and `MOMENTS` in the new `scenes.js`, and `payoff()` for scenes whose ring is measured.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-30*

## Self-Check: PASSED

The three commits are in the history, the new files exist, and the coverage block has no error: three of four parts are covered by passing tests, and the fourth goes to the user at the play session.
