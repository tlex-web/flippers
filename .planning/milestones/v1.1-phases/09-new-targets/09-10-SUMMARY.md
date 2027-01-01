---
phase: 09-new-targets
plan: 10
subsystem: ui
tags: [orbits, lamps, attract, web-audio, hud, particles, palette]

requires:
  - phase: 09-new-targets (09-02)
    provides: "Priorities in RECIPES and in the voice pool"
  - phase: 09-new-targets (09-03)
    provides: "look/shots.mjs, scenes.js and LOOK.md"
  - phase: 09-new-targets (09-06)
    provides: "isOrbitLit(), getOrbitCount(), getLastOrbitId() and getOrbitAge()"
  - phase: 09-new-targets (09-08)
    provides: "LampTargets, the bolt, CueFeedback as TargetFeedback with an empty onOrbit"
provides:
  - "LAMP_ORBIT_740 (10) and LAMP_ORBIT_741 (11), LAMP_COUNT 12, and a 60-step hold on the lane that paid"
  - "The attract chase as one lap: 500, left arrow, 400, 401, 402, bolt, right arrow, 501"
  - "LampShape.haloCy, spotCx and spotCy: a lens may have its glow and its hot-spot off its center"
  - "orbitGlowCenter(el): where an orbit's award shows"
  - "Cue kind `orbit` (20 kinds), FxSink.onOrbit, GLINT_ORBIT 11 and MOTE_ORBIT 12"
  - "EffectsTracker with one award code per element, no fallback to a rollover"
  - "Status code `orbit` and HudTargets, the optional last argument of HudView"
affects: [09-14 target look, 09-15 bank look, 09-19 saucer look, 09-20 look answers, 09-25 last play session]

# chars/4 over the text diff of the two commits; the 6 PNG files are not counted
actuals:
  tokens: 26636
  tasks: 2
  commits: 2
plan_head_before: 2354c9b92b3079cb000b06ab24895c7a1fb0b6f6
plan_head_after: 4b9472fd2cc159165ff803c7d72191fc101cb967

tech-stack:
  added: []
  patterns:
    - "A new award gives EffectsTracker its own code in rewardAt and its own FxSink call"
    - "HUD messages of the targets compare an age from the rules with STATUS_TRANSIENT_STEPS"

key-files:
  created:
    - .planning/phases/09-new-targets/look/after-spinner-1440x900.png
    - .planning/phases/09-new-targets/look/after-lamps-orbits-1440x900.png
  modified:
    - src/render/lamps.ts
    - src/render/effects.ts
    - src/render/table-renderer.ts
    - src/render/palette.ts
    - src/audio/recipes.ts
    - src/app/cue-queue.ts
    - src/ui/hud.ts
    - src/sandbox/main.ts
    - .planning/phases/09-new-targets/look/scenes.js
    - .planning/phases/09-new-targets/look/LOOK.md

key-decisions:
  - "The hold of an orbit arrow also ends when the ball rests on the plunger, so the arrows are always dark there"
  - "The hot-spot of an orbit arrow is on its head and its award glint in the middle of its glow, because the middle of the hook is empty"
  - "The hum's second wave starts half a period late, so the sound swells instead of falling"

patterns-established:
  - "Lamp tests for a whole game: makeGame() and the table of states in lamps.test.ts"

# The plan's requirement (ORB-01) stays open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "Both arrows are lit exactly when an upward pass pays, apart from the 60 steps after an award"
    verification:
      - kind: integration
        ref: "src/render/lamps.test.ts#the arrows are lit exactly when an upward pass pays (09-UI-SPEC acceptance 10)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Bolt and arrows are right in attract, plunger, launch, play, after a bat, after a bumper, tilted and bonus"
    verification:
      - kind: integration
        ref: "src/render/lamps.test.ts#bolt and arrows in every state of a real game (09-UI-SPEC acceptance 9)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The attract lamps light once each in one lap, and no lamp comes on more than twice a second"
    verification:
      - kind: unit
        ref: "src/render/lamps.test.ts#LampTracker attract chase, src/render/lamps.test.ts#no lamp comes on more than twice a second"
        status: pass
    human_judgment: true
    rationale: "The user judges the new attract order at the last play session"
  - id: D4
    description: "An orbit shows ORBIT 5,000 for 180 steps, below SKILL SHOT and BALL SAVED, above the prompts and WARNING"
    verification:
      - kind: unit
        ref: "src/ui/hud.test.ts#HudView ORBIT row"
        status: pass
      - kind: automated_ui
        ref: "the page in headless Chrome: ORBIT 5,000 for 1500 ms after a real orbit, no error on the page"
        status: pass
    human_judgment: false
  - id: D5
    description: "An orbit plays a rising hum and lights a glint with 3 or 4 motes at its arrow, without shake"
    verification:
      - kind: unit
        ref: "src/audio/recipes.test.ts#the hum of a paid orbit, src/render/particles.test.ts#onOrbit"
        status: pass
    human_judgment: true
    rationale: "Nobody has listened to the hum; its numbers are starting points to tune by ear"
  - id: D6
    description: "Plate, bolt and right orbit arrow do not touch each other"
    verification:
      - kind: automated_ui
        ref: ".planning/phases/09-new-targets/look/after-lamps-orbits-345x375.png"
        status: pass
    human_judgment: true
    rationale: "At 345 x 375 only one row of pixels is left between plate and bolt; the user judges the look"
  - id: D7
    description: "The presentation changes nothing in the game, with an orbit that pays"
    verification:
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#an orbit that pays"
        status: pass
    human_judgment: false

duration: 21min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 10: Look, Sound and Message of the Orbit Shots Summary

**Two green hooked arrows are lit exactly when an orbit pays. A paid orbit is a swelling hum, a glint at its arrow and ORBIT 5,000 in the status line, and the attract lamps now run one lap around the table.**

Nobody has listened to the hum, and the user has not judged the look.

## Performance

- **Duration:** 21 min
- **Started:** 2026-12-24T06:57Z
- **Completed:** 2026-12-24T07:18Z
- **Tasks:** 2
- **Files:** 22, and 6 pictures

## Task Commits

1. **Task 1: tracer, arrows and the attract lap** - `32f99e2` (feat)
2. **Task 2: hum, glint, ORBIT 5,000 and the pictures** - `4b9472f` (feat)

## Verification Results

| Check | Result |
|---|---|
| Task 1, new tests before the change | 25 failed |
| Task 1 verify command, run again after the commit (tracer gate) | exit 0, 410 tests, both times |
| Task 2, new tests before the change | 16 failed, and `recipes.test.ts` did not load |
| Task 2 verify command | 856 passed in 25 files |
| `npm run check` on the tree of 4b9472f | exit 0 in 117 s: typecheck, lint, format, soak and test all exit 0 |
| `npm run check -- --only build,dev-server` | exit 0 for both |
| `git diff --stat` of src/harness, src/game, src/physics, src/table, package.json, package-lock.json | empty |
| Presented against bare, with a paid orbit, at 144 and 60 Hz and with reduced motion | same end state, 1 orbit cue in each |

**Acceptance 10, measured.** Two seeded games of 24,000 steps each: 13,568 steps with an orbit to win, 915 steps of award hold, 16 paid and 14 unpaid upward passes, 10 tilts. The test finds the passes from the ball's own path. Each one paid exactly when the arrows were lit before it.

**The hold and the plunger (09-07).** In 576 aimed flips 86 orbits were paid. The soonest ball was in the chute after 95 steps and at rest on the plunger after 234, so the 60 steps were always over. The hold still ends on the plunger, for the case nobody has seen.

**The real page** (headless Chrome, 1440 x 900, random flips). A ball up the left lane showed ORBIT 5,000 for 1500 ms, with the left arrow held, its glint, and the right arrow fading. No error on the page.

**Pictures.** Looked at in full and enlarged at 1440 x 900, 345 x 700 and 345 x 375, lit and dark. Dark rows of pixels between the lit shapes:

| Window | Plate and bolt | Bolt and right arrow |
|---|---|---|
| 1440 x 900 | 3 | 5 |
| 345 x 700 | 2 | 3 |
| 345 x 375 | 1, with a faint trace of the bolt's tip in it | 2 |

So look question 4 is "yes, just at 345 x 375".

### Failing controls

Each change was made for real and taken back.

| Change | Result |
|---|---|
| No award hold / always on the left arrow | 8 / 4 tests fail |
| Arrows lit during all play | 21 tests fail |
| Hold goes on after a lost ball or tilt / on the plunger | 3 / 1 tests fail |
| Glow on the lens center / hot-spot in the middle of the hook | 4 / 2 tests fail |
| Bolt and right arrow swapped in the chase | 1 test fails |
| Text one step longer / outside play | 3 / 1 tests fail |
| Text below WARNING / above BALL SAVED | 1 / 1 test fails |
| Awards of another kind accepted | 1 test fails |
| Orbit motes do not move / are not drawn | 2 / 1 tests fail |
| Both waves of the hum start together | 1 test fails |
| Effects not told of the orbit | 1 test fails |

A first try at the WARNING control changed a branch that cannot be reached and passed. The one in the table replaced it.

## Decisions Made

- **The hum starts half a period apart.** The contract asks for two sawtooths 1% apart. Started together they cancel after about 0.2 s: the computed level falls from 0.27 to 0.14 while the sound should wake up. With the second wave 1/440 s later it rises from 0.06 to 0.28 up to 0.24 s. The contract's numbers are unchanged. Each wave is at -4 dB, which gives a computed peak of 0.50.
- **Glow and hot-spot off the center.** A lens now says where they are. For every older lens that is its center, so nothing else changed.
- The glint is in the middle of the glow and not on the arrowhead. Tried both: on the head the star's green rays vanish in the green arrow.

## Deviations from Plan

**1. [Rule 2 - Missing behavior] The hold also ends on the plunger**
- **Issue:** the plan names a lost ball and a tilt. The UI contract wants the arrows dark on the plunger, and a ball can fall back there.
- **Fix:** `LampRules` also reads `isBallOnPlunger()`.
- **Commit:** `32f99e2`

**2. [Rule 1 - Bug] The common hot-spot would have floated beside the arrow**
- **Issue:** the renderer puts it at the lens center, and there the hook is empty.
- **Fix:** the new fields of `LampShape` above, with a test that the whole disc lies on the arrow.
- **Commit:** `32f99e2`

**3. Test files that are not in the plan's list.** `hud-layout.test.ts` needs the worst text of every status code. In `audio-engine.test.ts` only a comment changed. **Commit:** `4b9472f`

**4. Two more scenes and one more size.** `lamps-dark` and `orbit-award` can be drawn, but their pictures are not in the folder. The two asked for also exist at 345 x 700. **Commit:** `4b9472f`

**5. `main.ts` and the determinism test changed only in Task 2.** `LampTracker` already had the targets there.

**6. No separate failing-test commits.** The plan gives one commit per task. The tests of both tasks were written and run first, and they failed.

**Commits on `master`**, as the brief for this phase says. No setting was changed and nothing was pushed.

## Issues Encountered

None.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- 09-14 and 09-15: an award needs its own `FxSink` call and code in `EffectsTracker`. `HudTargets` takes `getClearAge()`, `getSweepAge()` and `getLastSweepValue()`; their two rows go above `orbitOn` in `HudView.update()`.
- 09-15: `CUE_KINDS` and the tests say 20.
- 09-19: the saucer goes at the end of `CHASE_ORDER` and of `CHASE` in `lamps.test.ts`. A catch has to end the orbit hold in `updateOrbits()`. `lamps.test.ts` has the table of states, which still lacks "held".
- 09-20: `lamps-orbits` has every new lamp but the saucer lit, for look question 5.
- 09-25: the hum is to be judged by ear.

## Self-Check: PASSED

- Found: the pictures `after-spinner` and `after-lamps-orbits`, `LAMP_ORBIT_740` in `lamps.ts`, `ORBIT_POINTS` in `hud.ts`
- Found in history: `32f99e2`, `4b9472f`
