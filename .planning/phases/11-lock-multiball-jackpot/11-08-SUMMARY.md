---
phase: 11-lock-multiball-jackpot
plan: 08
subsystem: ui
tags: [canvas, lamps, frame-time, baked-sprites, palette]

requires:
  - phase: 10-missions-ranks
    provides: "Baked lens of the goal lamps, the three passes of drawLamps(), and the look tools shots.mjs and scenes.js"
  - phase: 11-lock-multiball-jackpot (11-06)
    provides: "The green full check that ends wave 4"
provides:
  - "LAMP_LOCK_LEFT 19, LAMP_LOCK_RIGHT 20, LAMP_JACKPOT 21 and LAMP_COUNT 22 in src/render/lamps.ts, shapes only"
  - "DAWN_LIT #ff6699 in src/render/palette.ts"
  - "LampShape.pieceStarts, strokes and noHotSpot, and a halo radius of 0 for a lamp without a halo"
  - "The ring of the ball save and the ring of the cup as pictures made on resize"
  - "look/shots.mjs, scenes.js and LOOK.md of Phase 11, with the frame times from before the phase"
affects: [11-09, 11-14, 11-19]

# chars/4 over the diff of the two commits (111,084 characters). About a third is the copy of the two look tools.
actuals:
  tokens: 27771
  tasks: 2
  commits: 2
plan_head_before: 32c5fd7d771b302fa0a8d979933b3244e0dfc9a5
plan_head_after: 7af75563b0d7a70e26e4e64d2bfe2dd2cda4f9e6

tech-stack:
  added: []
  patterns:
    - "Two ways to draw the same thing are compared in one page: the scene's prepare() takes the pictures out of the renderer"
    - "A glow without a halo sprite is a wider stroke in the baked picture of the lens"

key-files:
  created:
    - .planning/phases/11-lock-multiball-jackpot/look/shots.mjs
    - .planning/phases/11-lock-multiball-jackpot/look/scenes.js
    - .planning/phases/11-lock-multiball-jackpot/look/LOOK.md
  modified:
    - src/render/lamps.ts
    - src/render/table-renderer.ts
    - src/render/palette.ts
    - src/render/lamps.test.ts
    - src/render/table-renderer.test.ts
    - src/render/palette.test.ts
    - src/render/save-post.test.ts
    - src/render/static-layer.test.ts
    - src/sandbox/presentation.determinism.test.ts

key-decisions:
  - "A lens of several pieces marks where each begins (pieceStarts); suns and rays are baked pictures without a hot-spot and without an unlit color"
  - "The saving of the baked rings is counted as about 0.2 / 0.4 ms at pixel ratio 1 / 2, not as the 0.49 / 0.59 of the UI contract, because it grows with the load"

patterns-established:
  - "New lamps stand at the end of buildLampShapes(), and the laps of light keep their own lists"

# LOCK-01 and JACK-01 stay open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "The rings of the ball save and the cup are pictures, and with every lamp lit no pixel changes at 1440x900, 812x375 and 345x700"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#with every lamp lit the live frame strokes no closed path of a lamp: both rings and the six goals are pictures (11 D-36)"
        status: pass
      - kind: automated_ui
        ref: "look/shots.mjs --scenes lamps-all from 32c5fd7 and from the working tree, compared with cmp"
        status: pass
    human_judgment: false
  - id: D2
    description: "A frame costs less than before: the median of the paired differences is negative at both pixel ratios in three measurements"
    verification:
      - kind: other
        ref: "look/shots.mjs --ref WORK --pairs together-rings-stroked,together"
        status: pass
    human_judgment: false
  - id: D3
    description: "Two suns and six rays stand around the saucer, and none of them without a saucer"
    requirement: LOCK-01
    verification:
      - kind: unit
        ref: "src/render/lamps.test.ts#the suns of the lock and the rays of the jackpot (11-08, 11-UI-SPEC, Lamp Contract, Shapes)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Dark, the new lamps draw nothing and leave no mark in the static layer; lit, their glow reaches no other lens, bat, sling or bumper flash"
    requirement: JACK-01
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#11-UI-SPEC acceptance 7: the suns and the rays at level 0 draw nothing, and nothing of them is baked into the table"
        status: pass
      - kind: unit
        ref: "src/render/save-post.test.ts#the suns and the rays (11-08, 11-UI-SPEC, Clearances and acceptance 7)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Suns and rays cannot be mistaken for a ball or for another lamp"
    verification: []
    human_judgment: true
    rationale: "The executor's view of the pictures is in LOOK.md. The user judges the look at play session 1, in the running game"

duration: 60 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 08: Baked Rings and the Lamps of Lock and Jackpot Summary

**The save ring and the cup's ring are now pictures made on resize, which saves frame time without changing a pixel at full light. Two suns and six rays in dawn rose wait around the saucer for the rules of 11-14**

## Performance

- **Duration:** 60 min, 20 of them waiting for a quiet computer
- **Started:** 2026-12-27T00:55Z
- **Completed:** 2026-12-27T01:55Z
- **Tasks:** 2
- **Files modified:** 12

## Accomplishments

- With every lamp lit the frame is byte for byte the one of `32c5fd7` at all three sizes.
- Baking the rings saved time in all three paired measurements, at both pixel ratios.
- The three new lamps match the contract in shape, place, color and distances. Dark, they change no byte of the picture.

## Task Commits

1. **Task 1: Tracer. Measure, bake the two rings, prove the same picture, measure again** - `fd1107c` (perf)
2. **Task 2: Two suns and six rays, there only when they are lit** - `7af7556` (feat)

The tracer's command was run again on `fd1107c` before task 2 began, and passed.

## Frame times

All runs, with the load beside each, are in `look/LOOK.md`. **The computer was not quiet:** the 20 minutes of waiting ended at 68 % load, because browser tests of another project had begun.

Before the phase, `--bench together`, median / 99th percentile in ms:

| Run | Load during | Ratio 1 | Ratio 2 |
|-----|-------------|---------|---------|
| 1 | 58 % | 7.64 / 12.42 | 8.42 / 15.76 |
| 2 | 48 % | 6.47 / 12.74 | 7.94 / 14.06 |
| 3 | 38 % | 6.18 / 12.59 | 6.52 / 12.18 |

`--pairs together,together-sweep`: 0.22 / 0.24 ms (load 38 %).

What the two baked rings save, median of ten paired differences in ms:

| Measurement | Load during | Ratio 1 | Ratio 2 |
|-------------|-------------|---------|---------|
| 1 | 23 % | -0.18 | -0.40 |
| 2 | 31 % | -0.26 | -0.36 |
| 3 | 57 % | -0.63 | -0.89 |
| UI contract | not quiet | -0.49 | -0.59 |

The 99th percentiles are all over 6.9 ms, but under this load they say nothing about a quiet computer. 11-19 judges the limit.

## Red run

Task 1: 6 of 257 tests failed before the change, because the two rings were stroked.

Task 2: 24 of 352 failed, all for the missing lamps. Checker verdict: `RED_EVIDENCE_OK`. The target failed on its own assertion:

```
are lamps 19 to 21, the last ones, and the only ones in the color of the dawn
expected [ undefined, undefined, undefined ] to deeply equal [ 19, 20, 21 ]
```

The checker first refused the TAP report, because Vitest writes arrays over several lines there. The same tests were run again with the JUnit reporter.

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1, on the commit | 13 files, 578 tests passed |
| Second command of task 1 | `equal` for all three sizes |
| Command of task 2 | 26 files, 1,304 tests passed |
| `npm test` | 117 files, 3,830 tests passed |
| tsc, eslint, prettier | clean |

After `npm test` only comments in `lamps.ts` and `table-renderer.ts` changed. All tests of `src/render` and `presentation.determinism.test.ts` ran again on the final code: 612 passed.

Computed distances of the new lamps (m), against the contract:

| From | To | Computed | Contract |
|------|-----|----------|----------|
| Halo of a sun | the nearest other lens | 0.063 | 0.06 |
| Halo of a sun | flash of the lower bumper | 0.059 | 0.06 |
| Glow of the rays | the diamond | 0.041 | 0.04 |
| Largest glow of the cup's ring | the rays | 0.005 | 0.005 |

## What was seen in the pictures

Opened at 1440x900 and 812x375, normal and with three kinds of color blindness, and at 345x700. LOOK.md has the details. The user has not seen them.

- Suns, rays, diamond and ball differ in shape at every size.
- **Closest case:** a sun beside a ball at 812x375 with deuteranopia. They are the same size and nearly as light. The dark lines across the sun and the ball's dark outline tell them apart.
- The glow of the rays has two visible steps when enlarged, where the other lamps fade softly.

## Decisions Made

- **The place in the lens is marked by `pieceStarts`**, with 0 for the first piece. The static layer does not know of pieces, so such a lens has no unlit color. The field's comment says so.
- **The pictures are not in the repo.** The plan does not list them, and the command to draw them is in LOOK.md.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A test outside the plan's list counted all lamps in the lap**
- **Found during:** Task 2
- **Issue:** `presentation.determinism.test.ts` expects the lap to light `LAMP_COUNT` lamps. With 22 lamps it lights 19.
- **Fix:** It expects `LAMP_COUNT - 3`, with the reason in the comment.
- **Files modified:** src/sandbox/presentation.determinism.test.ts
- **Verification:** The file passes, and so does `npm test`
- **Committed in:** `7af7556`

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** None on what was built.

More than planned, all in `look/`:

- Two more measurements of the rings and three more of the old commit. The first saving differed from the contract, and the further ones showed that it depends on the load.
- `rings-dim`: at levels below 1 a baked ring differs from a stroked one by at most 1 of 255. The byte for byte proof holds for full light.
- `lamps-all-rings-stroked` compares both ways in the same code, also with all 22 lamps.

## Issues Encountered

- The load never fell below 15 % during the waiting time. The plan provides for that, and the load is written beside each number.

## Known Stubs

None. The three lamps are dark on purpose until 11-14 lights them.

## Next Phase Readiness

- **For 11-09:** the full check on the joined tree has not run yet. `npm test` is green on this code, the soak was not started.
- **For 11-14:** the names and numbers are as agreed. Three tests say that no lap has the new lamps: two in `lamps.test.ts` and the one in `presentation.determinism.test.ts`.
- **For the particles of a jackpot:** `palette.test.ts` allows `DAWN_LIT` in `lamps.ts` and `palette.ts` only. The renderer has to be added there.
- **For 11-19:** on a quiet computer the rings save about 0.2 / 0.4 ms, less than the contract counts on. UI acceptance 28 can be tight, above all for the sunrise. `together-rings-stroked` is the scene to compare with, and `together+21` lights the rays in `together`.

## Self-Check: PASSED

All created files are there, and the commits `fd1107c` and `7af7556` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
