---
phase: 09-new-targets
plan: 08
subsystem: ui
tags: [spinner, canvas, lamps, web-audio, reduced-motion, palette]

requires:
  - phase: 09-new-targets (09-02)
    provides: "Priorities in RECIPES and in the voice pool"
  - phase: 09-new-targets (09-03)
    provides: "look/shots.mjs and scenes.js"
  - phase: 09-new-targets (09-06)
    provides: "The lit spinner and getSpinnerLampPhase()"
  - phase: 09-new-targets (09-07)
    provides: "Turns of a launch that wait until the ball is clear of the chute"
provides:
  - "The spinner's plate, drawn at the rules' angle, and its baked axle"
  - "Cue kind `spin` (19 kinds) and the reserved cue id LIT_SPIN_CUE_ID 731"
  - "CueFeedback implements TargetFeedback; onOrbit is empty"
  - "LAMP_SPINNER 9 (LAMP_COUNT 10) and the third argument of LampTracker, LampTargets"
  - "MovingParts, RenderFrame.targets and RenderFrame.movingParts"
  - "palette.test.ts with the lists NEW and LIT"
affects: [09-10 orbit lamps, 09-14 target look, 09-19 saucer look, 09-25 last play session]

# chars/4 over the diff of the three commits
actuals:
  tokens: 21656
  tasks: 2
  commits: 3
plan_head_before: 048e0a9b50bfc07ab4277a72d5ea48555ec3e2ad
plan_head_after: 3e4178018a984ced3a95ab5726686e5f78900654

tech-stack:
  added: []
  patterns:
    - "A moving part is drawn from the rules' own getters; MovingParts holds only what the rules do not know"
    - "A new color goes into the lists NEW and LIT of palette.test.ts"

key-files:
  created:
    - src/render/moving-parts.ts
    - src/render/moving-parts.test.ts
    - src/render/palette.test.ts
    - src/render/test/contrast.ts
  modified:
    - src/app/cue-queue.ts
    - src/audio/recipes.ts
    - src/render/palette.ts
    - src/render/lamps.ts
    - src/render/static-layer.ts
    - src/render/table-renderer.ts
    - src/sandbox/main.ts
    - src/sandbox/presentation.determinism.test.ts

key-decisions:
  - "The bolt follows the rule alone, so after a ball-save re-serve it stays on while a turn still pays 1,000"
  - "Under reduced motion the copper edge of a spinning plate gives way to the teal one by the bolt's level, and shows in the dark halves of its blink"
  - "Turns paid in one step each push their own cue; the cap of 2 voices keeps them no louder than one bumper hit"

patterns-established:
  - "spinnerAngleAt(): a straight line between two step angles, never lerpAngle"

# The plan's requirements (SPIN-01, COMBO-01) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "The plate is drawn at the rules' angle, and settling passes no whole turn"
    verification:
      - kind: unit
        ref: "src/render/moving-parts.test.ts, src/render/table-renderer.test.ts#TableRenderer spinner plate"
        status: pass
      - kind: automated_ui
        ref: "the page in headless Chrome: 33 to 36 plate heights per launch over the spinner, 0.012 to 0.07 m"
        status: pass
    human_judgment: true
    rationale: "Whether the fastest spin reads as turning on a 60 Hz screen is for play session 2"
  - id: D2
    description: "One dry tick per paid turn, higher with speed and when lit, never more than 2 at once"
    verification:
      - kind: unit
        ref: "src/audio/recipes.test.ts#the spinner's tick, src/audio/voice-pool.test.ts#never more than 2 spinner ticks sound"
        status: pass
    human_judgment: true
    rationale: "Nobody has listened to it; the numbers are starting points to tune by ear"
  - id: D3
    description: "The bolt is steady for 480 steps, then blinks for 240 with four lit phases"
    verification:
      - kind: unit
        ref: "src/render/lamps.test.ts#the spinner's bolt"
        status: pass
    human_judgment: false
  - id: D4
    description: "With reduced motion the plate stays flat and a steady outline shows that it spins"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#with reduced motion"
        status: pass
      - kind: automated_ui
        ref: "the page in headless Chrome with prefers-reduced-motion: one plate height, 0.07 m, and the ticks are heard"
        status: pass
    human_judgment: false
  - id: D5
    description: "The presentation changes nothing in the game, with a plate that turns"
    verification:
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts"
        status: pass
    human_judgment: false

duration: 20min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 08: Look, Tick and Lamp of the Spinner Summary

**The spinner is a copper plate that turns with the rules' angle, ticks once per paid turn, and has a teal bolt and outline while a turn pays 1,000.**

Nobody has listened to the tick, and the user has not judged the look.

## Performance

- **Duration:** 20 min
- **Started:** 2026-12-24T06:01Z
- **Completed:** 2026-12-24T06:21Z
- **Tasks:** 2
- **Files:** 20 (4 new)

## Task Commits

1. **Task 1: tracer, one turn is seen and heard** - `190ce69` (feat)
2. **Task 2: the bolt** - `aaee67f` (feat)
3. Scenes for the look tool - `3e41780` (docs)

## Verification Results

| Check | Result |
|---|---|
| Task 1, new tests before the change | 19 failed, and 2 test files did not load without the new module |
| Task 1 verify command, run again after the commit (tracer gate; the second run without tsc) | tests exit 0, tsc exit 0, 619 tests, both times |
| Task 2, new tests before the change | 11 failed |
| Task 2 `npx vitest run src/render src/sandbox/presentation.determinism.test.ts` | 377 passed |
| `npm run check` on 3e41780 | exit 0 in 108 s: typecheck, lint, format, soak and test all exit 0 |
| `npm run check -- --only build,dev-server,size-0.12,size-0.09` | exit 0 for all four |
| `git diff --stat` of src/harness, src/game, src/physics, src/table, package.json, package-lock.json | empty |
| Presented against bare, with a plate that turns, at 144 and 60 Hz and with reduced motion | same end state, 12 ticks in each |

**The real page** (headless Chrome, eight launches of 430 to 465 ms). Every second launch crossed the spinner. Each of those gave 33 to 36 different plate heights from 0.012 to 0.07 m and two ticks at 1,224 to 1,287 Hz. With reduced motion the height stayed at 0.07 m and the ticks came all the same. No error on the page.

**Pictures** at 1440 x 900 and 345 x 700, read in full and enlarged: at rest, at 0.6, 0.75 and 1.0 turns, lit, and with reduced motion. The coil lines, the edge-on plate and the bolt can be made out at both sizes, and plate and bolt do not touch. They are not in the repo, because 09-10 takes the final ones. They can be drawn again:

```
node .planning/phases/09-new-targets/look/shots.mjs --ref WORK --tag now --scenes plate-rest,plate-half,plate-edge,plate-back,plate-lit,plate-lit-half,plate-calm,plate-calm-lit --out <folder>
```

### Turns paid together (09-07)

- **How often:** in 1,601 launches around the edge of the chute wall 56 had a waiting turn, always exactly one. No step paid more than one turn (2,418 payments).
- **How it would sound:** a test pushes 12 turns at full strength into one frame. Two voices are heard and the other ten are cut before they rise. Both peaks together are 0.8, the peak of one bumper hit. Nothing was changed for this case.

### Failing controls

Each change was made for real and taken back.

| Change | Result |
|---|---|
| Angle takes the shorter way round / current angle only | 4 / 3 tests fail |
| Front and back swapped | 3 tests fail |
| Outline fades in 16 steps | 1 test fails |
| Cap 3 / no pitch for id 731 | 3 / 1 tests fail |
| A flash per tick | 1 test fails |
| State left dirty after the outline | 1 test fails |
| Plate color equal to the drain's | 2 tests fail |
| Blink counted from the step counter / origin set only once | 3 / 2 tests fail |
| Bolt lit in attract / blink read as steady | 1 / 2 tests fail |
| Copper edge ignores the bolt / teal outline at full level | 1 / 1 test fails |
| Lit time of 719 steps / tilt leaves it lit | 3 / 1 tests fail |

## Findings

1. **"Off on the plunger" has one exception.** After a ball-save re-serve the rule keeps the spinner lit (D-10, 09-06), so the bolt stays on while the ball waits on the plunger. A dark bolt would say that there is nothing to gain (D-23). The skill shot is disarmed then, so no chevron blinks beside it. With every new ball the bolt is dark. For 09-10's table test.
2. **The 60 steps between two switch-on edges hold within the blink.** An inlane pass in a dark half of the blink lights the bolt at once, as the UI contract asks, so that single edge can come sooner. A steady time of 480 steps follows it.
3. **Under reduced motion a lit plate looks the same at rest and spinning,** as the UI contract has it ("shows the teal outline instead"). Only the ticks tell the two apart.
4. **No ball of the scripted game meets the spinner.** A second game in the determinism test serves every ball above it.

## Decisions Made

- The dots of the axle and its line do not overlap, because two dim colors would add up to a brighter spot.
- The control for the lines on the plate and the test of who imports red are part of `palette.test.ts`.

## Deviations from Plan

**1. [Rule 1 - Changed behavior] `audio-engine.test.ts` is not in the plan's file list**
- **Issue:** one case expects an exact number of started sounds. The new low kind comes last into a full pool and is refused (D-25).
- **Fix:** the numbers are 18 of 21 in the first frame and 16 of 21 after it. The limits are as before.
- **Commit:** `190ce69`

**2. `src/render/test/contrast.ts`** holds the contrast helper that stood in `static-layer.test.ts`, because `palette.test.ts` needs it too. **Commit:** `190ce69`

**3. The rim test of the unlit lenses** took the lens center for the x of the apex. The bolt's apex is beside its center, so the test now takes the apex itself. **Commit:** `aaee67f`

**4. Eight scenes in `look/scenes.js`**, not in the plan's file list, so that the pictures can be drawn again. **Commit:** `3e41780`

**5. No separate failing-test commits.** The plan gives one commit per task. The tests of both tasks were written and run first, and they failed.

**Commits on `master`**, as the brief for this phase says. No setting was changed and nothing was pushed.

## Issues Encountered

The first run of the page showed a plate that never turned. Headless Chrome had taken over this computer's setting for reduced motion. With the setting given explicitly, both cases behave as planned.

**This matters for the play sessions:** animation effects are switched off in Windows on this computer (`SPI_GETCLIENTAREAANIMATION` reads 0), so a browser here reports reduced motion. The plate then stays flat, and there is no screen shake either.

## Known Stubs

`CueFeedback.onOrbit()` is empty on purpose. 09-10 fills it.

## User Setup Required

None.

## Next Phase Readiness

- 09-10: lamp numbers go on from 10, `LampTargets` takes further getters, and the attract order is unchanged. New colors go into `NEW` and `LIT`.
- 09-10: the pictures `spinner` and `lamps-orbits` can use `plate()` in `scenes.js`.
- 09-14 and 09-19: `TargetsView` in `table-renderer.ts` is the place for further getters, `MovingParts.update()` for state per step.
- Play session 2: switch on "Animation effects" in Windows first, or the plate does not turn. Then look at the fastest spin on a 60 Hz screen.

## Self-Check: PASSED

- Found: `src/render/moving-parts.ts`, `src/render/moving-parts.test.ts`, `src/render/palette.test.ts`, `src/render/test/contrast.ts`
- Found in history: `190ce69`, `aaee67f`, `3e41780`
