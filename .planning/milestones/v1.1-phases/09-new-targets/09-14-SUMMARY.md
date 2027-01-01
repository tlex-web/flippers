---
phase: 09-new-targets
plan: 14
subsystem: ui
tags: [drop-bank, canvas, animation, web-audio, particles, reduced-motion, palette, debug-view]

requires:
  - phase: 09-new-targets (09-08)
    provides: "MovingParts, TargetsView, palette.test.ts with NEW and LIT"
  - phase: 09-new-targets (09-09)
    provides: "DropBank, isTargetUp(), impulse and contact point kept with each hit"
  - phase: 09-new-targets (09-10)
    provides: "EffectsTracker with explicit branches, 20 cue kinds, scenes.js"
  - phase: 09-new-targets (09-11)
    provides: "The bank and the guide 160 on the shipped table"
provides:
  - "TargetFeedback.onTarget(id, impulse, x, y), optional, called after the points and the rule hook"
  - "Cue kind and recipe `target` (21 kinds), FxSink.onTarget, SPARK_TARGET 13, TRAUMA_TARGET"
  - "TARGET_FACE, TARGET_BODY, TARGET_SLOT, TARGET_SLOT_RIM, FLASH_TARGET in palette.ts"
  - "targetDropPose(), targetRisePose(), TARGET_DROP_STEPS 8, TARGET_RISE_STEPS 12, MovingParts.targetOut(id, alpha), BankView"
  - "MovingParts takes the resolved elements as second argument"
  - "The baked slot of each target, and the filled guide wall"
  - "Debug view: a fallen target is dashed (fifth argument of DebugRenderer.draw)"
  - "Ten bank scenes in look/scenes.js, built with bank()"
affects: [09-15 clear, sweep and reset, 09-19 saucer look, 09-20 look answers, 09-21 play session 1, 09-25 last play session]

# chars/4 over the diff of the four commits
actuals:
  tokens: 23758
  tasks: 2
  commits: 4
plan_head_before: 439c6616be507669a28edee9331d26e4276129a5
plan_head_after: 57cd8cfbec52572b34372298b95c10690141ece6

tech-stack:
  added: []
  patterns:
    - "A moving part that changes its state in mid-motion starts from the place it was last drawn at"
    - "A part that slides is drawn by scaling the canvas towards its wall, so that its line width shrinks too"

key-files:
  created:
    - src/sandbox/debug-draw.test.ts
  modified:
    - src/game/table-targets.ts
    - src/app/cue-queue.ts
    - src/audio/recipes.ts
    - src/render/palette.ts
    - src/render/effects.ts
    - src/render/particles.ts
    - src/render/shake.ts
    - src/render/moving-parts.ts
    - src/render/static-layer.ts
    - src/render/table-renderer.ts
    - src/sandbox/debug-draw.ts
    - src/sandbox/main.ts
    - .planning/phases/09-new-targets/look/scenes.js

key-decisions:
  - "onTarget is optional in TargetFeedback, because two test files in src/harness build a feedback without it and this plan may not edit that folder"
  - "The rim of a slot lies inside the target's outline, so that nothing is drawn beyond x 0.07"
  - "A target hit while it still rises slides back from where it is drawn, not from its full depth"

patterns-established:
  - "marksOf() in table-renderer.test.ts gives every fill and stroke in one color in world meters, scale and shift worked in"

# The plan's requirements (TARG-01, TARG-02) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "One real hit is one clack, one flash, one burst of 5 to 8 sparks and one small shake; a brush is none of them"
    verification:
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#one hit is one cue, one flash, one burst of sparks and one push, and a brush is none"
        status: pass
    human_judgment: true
    rationale: "Nobody has listened to the clack; its numbers are starting points to tune by ear"
  - id: D2
    description: "A hit target is in the wall 8 steps later, and out again 12 steps after it is solid again (acceptance 14)"
    verification:
      - kind: unit
        ref: "src/render/moving-parts.test.ts#the front is at the wall 8 steps after the hit, and out again 12 steps after the rise began"
        status: pass
      - kind: integration
        ref: "src/render/moving-parts.test.ts#in a real game: from the step a hit is paid, and from the step the targets are solid again"
        status: pass
    human_judgment: false
  - id: D3
    description: "All eight up and down states are drawn from the same slot and target shapes, none beyond x 0.07"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#TableRenderer drop targets (09-14, TARG-01, 09 D-21, D-22), src/render/static-layer.test.ts#bakes the slot of each target"
        status: pass
    human_judgment: false
  - id: D4
    description: "Up and down can be told apart without color, also at 345 x 375"
    verification:
      - kind: automated_ui
        ref: "shots.mjs, scenes bank-up, bank-one-down and bank-empty at 1440x900, 345x700 and 345x375, also as gray pictures"
        status: pass
    human_judgment: true
    rationale: "Looked at by the executor; the user judges the look at the play sessions"
  - id: D5
    description: "With reduced motion a target is there or gone on the next frame"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#with reduced motion a target is there or gone on the next frame, whatever its pose"
        status: pass
      - kind: automated_ui
        ref: "the page in headless Chrome with prefers-reduced-motion: one drop, one rise, no frame with a sliding target"
        status: pass
    human_judgment: false
  - id: D6
    description: "The presentation changes nothing in the game, with targets that drop"
    verification:
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#a target that drops, with its flash, sparks, clack and shake attached"
        status: pass
    human_judgment: false
  - id: D7
    description: "The debug view draws a standing target solid and a fallen one dashed"
    verification:
      - kind: unit
        ref: "src/sandbox/debug-draw.test.ts"
        status: pass
    human_judgment: false

duration: 27min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 14: Look, Hit and Movement of the Drop Targets Summary

**The three targets are orange shutters with a bright front. A hit one flashes, clacks, throws sparks and slides into the wall in 8 steps, and a black slot with a rim stays behind until the bank slides out again in 12.**

Nobody has listened to the clack, and the user has not judged the look.

## Performance

- **Duration:** 27 min
- **Started:** 2026-12-24T09:50Z
- **Completed:** 2026-12-24T10:17Z
- **Tasks:** 2
- **Files:** 24 (1 new)

## Task Commits

1. **Task 1: tracer, one hit is heard, flashes, throws sparks and shakes** - `74d1ea2` (feat)
2. **Task 2: standing, sliding, gone** - `c03c1a2` (feat)
3. Scenes for the look tool - `f9e3cbb` (docs), repaired in `57cd8cf` (fix)

## Verification Results

| Check | Result |
|---|---|
| Task 1, new tests before the change | 14 failed, and `recipes.test.ts` did not load |
| Task 1 verify command, run again after the commit (tracer gate) | tests exit 0, tsc exit 0, 800 tests, both times |
| Task 2, new tests before the change | 26 failed |
| Task 2 verify command | exit 0, 455 tests |
| `npm run check` on the tree of c03c1a2 | exit 0: typecheck, lint, format, soak (96 s) and test (80 s) all exit 0 |
| `npm run check -- --only build,dev-server` | exit 0 for both |
| `git diff --stat` of src/harness, src/physics, src/table, package.json, package-lock.json | empty |
| Presented against bare, with two dropped targets, at 144 and 60 Hz and with reduced motion | same end state, 2 target cues in each |

Bumper and sling tests pass without an edit to them.

**The real page** (headless Chrome, 1440 x 900, random flips; no error on the page in any run):

| Run | Seen |
|---|---|
| Normal, 60 s | 1 drop and 1 rise, 10 frames with a sliding target in 9 different poses, 18 frames with the flash |
| Reduced motion, 60 s | No target was hit |
| Reduced motion, 170 s | 1 drop and 1 rise, no sliding frame, 17 frames with the flash |
| `?debug=1`, 60 s | No target was hit |
| `?debug=1`, 170 s | Fallen targets dashed in 1,240 of 10,044 frames, in four different states, the empty bank among them |

**Pictures** at 1440 x 900, 345 x 700 and 345 x 375, looked at in full and enlarged: standing, one down, top one down, empty, hit, sliding, late flash, rising, reduced motion, and a ball in an empty place. In the smallest window a target is four pixels deep: two dark and two bright ones when it stands, a black gap with a dim rim when it is down. In gray they are as easy to tell apart. The guide has the cabinet's line and a faint fill, with no gap and no orange. The pictures are not in the repo, because 09-15 takes the final ones for look questions 1 to 3.

### Failing controls

Each change was made for real and taken back.

| Change | Tests that fail |
|---|---|
| Target sparks in the sling's kind / into the wall | 1 / 1 |
| Feedback before the rule hook / a feedback that awards a point | 1 / 2 |
| Flash under "lighter" / not recorded / hidden with the target | 2 / 2 / 3 |
| Same pitch for all three | 3 |
| Drop in 7 steps / rise in 13 / age one step late | 4 / 3 / 3 |
| A change starts from the full pose | 1 |
| Reduced motion still slides | 1 |
| Scale not taken back after a target | 2 |
| No bright front | 9 |
| Every wall filled / rim not clipped | 1 / 1 |
| Debug: a fallen target solid | 1 |

## Decisions Made

- **The slot's rim is inside the outline.** Drawn on the outline, 0.007 m of it would lie beyond the front. Now nothing passes x 0.07, and the line still shows 0.014 m.
- **A target hit while it rises** slides back from the place it is drawn at. The planned formula alone would make it jump out to its full depth first. For every other drop the formula is unchanged.
- **The front line is squeezed together with the target.** At its full width it would hang out over the cabinet wall near the end of the slide.
- **The sine of the clack is 6 dB below the noise.** The contract gives no levels for the two. The band-pass lets only a small part of the noise through, so an equal sine would cover it.
- **The flash is never weaker than 0.5,** as for bumpers and slings, so that a soft hit is seen too.

## Findings

1. **The first one or two frames of the sparks look yellow to white** where they start, because all sparks are drawn under "lighter" and lie on the flash there. Away from the target they are orange. That follows the contract, and it is one spot of a few pixels.
2. **The wall's line is half as wide beside each target,** because target and slot begin at x 0, the middle of that line. It reads as an opening in the wall.

## Deviations from Plan

**1. [Rule 3 - Blocking] `onTarget` is optional in `TargetFeedback`**
- **Issue:** test files in `src/harness` build a feedback without it. Required, it would break `tsc`, and this plan forbids edits there.
- **Solution:** `onTarget?`. `CueFeedback` has it, and a test through `composeGame` shows that a real hit reaches it.
- **Commit:** `74d1ea2`

**2. [Rule 1 - Bug, my own] The look tool could not draw the approved build any more**
- **Issue:** the new scenes import `moving-parts.ts`, which `3d5e29a` does not have. Vite resolves a quoted path at once, also in a scene that is not asked for. Found by drawing an old picture after the commit.
- **Fix:** the path stands behind a name. All 11 `before` pictures come out byte for byte as they are in the repo.
- **Commit:** `57cd8cf`

**3. `look/scenes.js` is not in the plan's file list.** Ten bank scenes, and every scene now shows a standing bank and a plate at rest. Without that, all older scenes would show three empty slots. **Commit:** `f9e3cbb`

**4. No separate failing-test commits.** The plan gives one commit per task. The tests of both tasks were written and run first, and they failed.

**5. `main.ts` changed only in Task 2.** `CueFeedback` was the feedback of the targets already.

**Commits on `master`**, as the brief for this phase says. No setting was changed and nothing was pushed.

## Issues Encountered

None open.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- **09-15:** clear, sweep and reset still have no sound, message or glint. `CUE_KINDS` and its test say 21. `EffectsTracker.isTarget` knows the targets; the glint in front of each slot needs a place of its own. `targetOut()` needs no change for the reset.
- **09-15:** the scenes `bank-one-down` and `bank-up` answer look questions 1 to 3. They are drawn at all three sizes, and nothing is written into LOOK.md yet.
- **scenes.js:** a scene that needs a module newer than `3d5e29a` must import it through a name, with `/* @vite-ignore */`.
- **09-20:** the stored `after-ui-*` pictures are older than plate and bank. Drawn again, they show both.
- **Play sessions:** this computer reports reduced motion to browsers (09-08), so targets do not slide here until "Animation effects" is switched on in Windows.

## Self-Check: PASSED

- Found: `src/sandbox/debug-draw.test.ts`, `TARGET_DROP_STEPS` in `moving-parts.ts`, `TARGET_SLOT` in `static-layer.ts`, `isTargetUp` in `debug-draw.test.ts`
- Found in history: `74d1ea2`, `c03c1a2`, `f9e3cbb`, `57cd8cf`
