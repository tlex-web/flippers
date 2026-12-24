---
phase: 09-new-targets
plan: 20
subsystem: ui
tags: [acceptance, reduced-motion, frame-cost, look, web-audio, canvas]

requires:
  - phase: 09-new-targets (09-19)
    provides: "The saucer's look, lamp and sounds; saucer(119) in scenes.js"
  - phase: 09-new-targets (09-15)
    provides: "Bank sounds, glints and texts; the give-up ring"
  - phase: 09-new-targets (09-14)
    provides: "Drop targets that slide; scenes for the look tool"
  - phase: 09-new-targets (09-10)
    provides: "Orbit arrows, scene lamps-orbits"
provides:
  - "Tests named after acceptance 5, 6, 17 and 24, and tests for tables without the new parts"
  - "play() in presentation.determinism.test.ts writes down every step (path, heard) and takes a table, thrown balls and keys"
  - "shots.mjs --bench <scene>, with the scenes together and busiest"
  - "LOOK.md: all six picture answers and the frame cost of both builds"
  - "The warning tone of the saucer with an attack of 0.12 s"
  - "The cabinet's flash as a baked picture (TableRenderer.pathFlashes)"
affects: [09-21 play session 1, 09-24 review ledger, 09-25 last play session, Phase 10, Phase 11]

# chars/4 over the changed lines of the four commits; the 17 PNG files are not counted
actuals:
  tokens: 13458
  tasks: 2
  commits: 4
plan_head_before: 6ca120906f0e52b3d8e8026ff167e56420c1fe08
plan_head_after: 31b10192df91bd2f53d91d1f2907e7737e9bd1ec

tech-stack:
  added: []
  patterns:
    - "A bent line around a large area is baked, not stroked in a frame"
    - "A presented run is compared with the bare game on every step, not only at its end"

key-files:
  created:
    - .planning/phases/09-new-targets/look/after-lamps-all-1440x900.png
    - .planning/phases/09-new-targets/look/after-lamps-all-345x700.png
    - .planning/phases/09-new-targets/look/after-lamps-all-345x375.png
    - .planning/phases/09-new-targets/look/after-held-ball-1440x900.png
    - .planning/phases/09-new-targets/look/after-held-ball-345x700.png
    - .planning/phases/09-new-targets/look/after-held-ball-345x375.png
  modified:
    - src/sandbox/presentation.determinism.test.ts
    - src/render/table-renderer.test.ts
    - src/render/save-post.test.ts
    - src/render/table-renderer.ts
    - src/audio/recipes.ts
    - src/audio/recipes.test.ts
    - .planning/phases/09-new-targets/09-UI-SPEC.md
    - .planning/phases/09-new-targets/look/shots.mjs
    - .planning/phases/09-new-targets/look/scenes.js
    - .planning/phases/09-new-targets/look/LOOK.md

key-decisions:
  - "The cabinet's flash is baked at resize and no longer stroked in the frame: it was the dearest mark of a frame"
  - "The saucer's warning has an attack of 0.12 s, so it is at most 12 dB below its peak from 0.1 s on"
  - "The 6.9 ms limit is missed at pixel ratio 2 by this build and by the approved one; the limit was not changed"

patterns-established:
  - "Frame cost is compared build against build in turn, on a computer where no other browser runs"

# The plan's requirements (SCOOP-01, SPIN-01, ORB-01) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "With reduced motion the new parts stand still, and score, ball path and cues are the same on every step"
    verification:
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#acceptance 17"
        status: pass
    human_judgment: false
  - id: D2
    description: "One frame with every new part moving makes no gradient, blur, filter, text or layer, and ends clean"
    verification:
      - kind: integration
        ref: "src/render/table-renderer.test.ts#acceptance 24"
        status: pass
    human_judgment: false
  - id: D3
    description: "On a table without the new parts, or without one of them, nothing of them is drawn, lit or heard, and nothing throws"
    verification:
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#on the table of v1.1, src/render/table-renderer.test.ts#on the table of v1.1"
        status: pass
    human_judgment: false
  - id: D4
    description: "With all new lamps lit no glow reaches a bat, a sling, the save bar or another lamp's lens"
    verification:
      - kind: unit
        ref: "src/render/save-post.test.ts#acceptance 5"
        status: pass
      - kind: automated_ui
        ref: ".planning/phases/09-new-targets/look/after-lamps-all-345x375.png"
        status: pass
    human_judgment: true
    rationale: "The user judges the look at the play sessions"
  - id: D5
    description: "The saucer's warning tone is heard from 0.1 s after its start"
    verification:
      - kind: unit
        ref: "src/audio/recipes.test.ts#the warning is heard from 0.1 s on"
        status: pass
    human_judgment: true
    rationale: "Computed from the envelope; nobody has listened to it"
  - id: D6
    description: "A frame costs at most 6.9 ms at the 99th percentile"
    verification:
      - kind: other
        ref: "node .planning/phases/09-new-targets/look/shots.mjs --ref WORK --bench together"
        status: fail
    human_judgment: true
    rationale: "Met at pixel ratio 1, missed at 2, by the approved build as well. The user judges 60 and 144 Hz in 09-25"

duration: 95min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 20: The Whole New Look at Once, and What a Frame Costs Summary

**All new parts work together, with reduced motion and on tables that lack them. The dearest mark of a frame, the cabinet's flash, is now baked. At pixel ratio 2 a frame still misses the 6.9 ms limit, as it does in the approved build.**

Nobody has listened to the changed tone, and the user has not judged the look or the smoothness.

## Performance

- **Duration:** about 95 min, much of it measuring
- **Started:** 2026-12-24T15:04Z
- **Tasks:** 2, and one addition
- **Files:** 6 in `src`, 3 of the look tool, the UI contract, 17 pictures

## Task Commits

1. **Task 1: tracer, all new parts in one frame** - `ad4710d` (test)
2. **Addition: the warning tone** - `1690225` (fix)
3. **Correction found by task 2: the cabinet's flash** - `1c16a9c` (fix)
4. **Task 2: pictures and frame cost** - `31b1019` (docs)

## Frame cost

Headless Chrome 159, Intel Core i7-1260P, Intel Iris Xe, Windows 11 Pro, plugged in. 1440 x 900, 600 frames of the scene `together`, each finished by reading one pixel back. Middle one of three runs. The reading alone is in every number: 2.0 ms in the median, 3.3 ms at the 99th percentile.

| Build | Pixel ratio | Median (ms) | 99th percentile (ms) | Under 6.9 |
|---|---|---|---|---|
| Working tree | 1 | 3.82 | 6.37 | yes |
| `3d5e29a` | 1 | 3.58 | 5.54 | yes |
| Working tree | 2 | 5.09 | 8.04 | **no** |
| `3d5e29a` | 2 | 5.30 | 7.92 | **no** |

- **Found and fixed.** The flash of the cabinet was one stroke around the whole table: 1.6 to 2.4 ms at pixel ratio 2, 0.5 to 0.7 at 1, since Phase 5. Baked, it takes 0.3 and 0.1 ms. No pixel differs by more than 1 of 255, at three window sizes and two pixel ratios.
- **What is left is no single pass.** The dearest are all particles together (0.56 ms), two balls (0.52) and the static layer (0.45), all at pixel ratio 2.
- **The numbers move with the computer.** Later runs with more going on gave 7.4 to 8.9 ms at pixel ratio 1 and 7.6 to 9.4 at 2; the approved build gave 7.1 to 12.6 and 10.9 to 11.6 in the same runs.

## The 25 acceptance statements

| No. | Answered by | Result |
|---|---|---|
| 1 | Picture `after-bank-up` (09-15) | yes |
| 2 | Picture `after-bank-middle-down` (09-15) | yes |
| 3 | Picture `after-bank-middle-down-gray` (09-15) | yes |
| 4 | Pictures `after-spinner`, `after-lamps-orbits` (09-10) | yes, just at 345 x 375 |
| 5 | Picture `after-lamps-all`; test "acceptance 5" in `save-post.test.ts` | yes, just between bolt and right arrow |
| 6 | Pictures `after-held-ball`, `after-saucer-warning`; test "acceptance 6" in `table-renderer.test.ts` | yes |
| 7 | `palette.test.ts`; the bolt's color in `lamps.test.ts` | pass |
| 8 | `palette.test.ts`, "has a contrast of at least 3" | pass |
| 9 | `lamps.test.ts`, "in every state of a real game" | pass |
| 10 | `lamps.test.ts`, "lit exactly when an upward pass pays" | pass |
| 11 | `lamps.test.ts`, "the spinner's bolt: its light" | pass |
| 12 | `lamps.test.ts`, "no lamp comes on more than twice a second" | pass |
| 13 | `lamps.test.ts`, "a real hold: 1.0 on the eject step" | pass |
| 14 | `moving-parts.test.ts`; `table-renderer.test.ts`, "slides into the wall in 8 steps and out in 12" | pass |
| 15 | `moving-parts.test.ts`; `table-renderer.test.ts`, "turning: the height follows the rules' angle" | pass |
| 16 | `table-renderer.test.ts`, "the first frame after a catch" | pass |
| 17 | `presentation.determinism.test.ts`, "acceptance 17" | pass |
| 18 | `cue-queue.test.ts`, 28 kinds; `recipes.test.ts`, "pairwise distinct" | pass |
| 19 | `audio-engine.test.ts`, "a high sound survives a bumper storm" | pass |
| 20 | `voice-pool.test.ts`, "never more than 2 spinner ticks sound" | pass |
| 21 | `presentation.determinism.test.ts`, the bank and the ball that ball search gives up | pass |
| 22 | `hud.test.ts`, "of every two messages the higher one shows" (55 pairs) and its neighbors | pass |
| 23 | Pictures `ui-01` to `ui-05`, taken again and checked again | yes, all five |
| 24 | `table-renderer.test.ts`, "acceptance 24" | pass |
| 25 | Frame cost above. 60 and 144 frames a second on a real screen: **user** | open until 09-25 |

## Verification Results

| Check | Result |
|---|---|
| Task 1 verify command, run again after the commit (tracer gate) | exit 0, 518 tests, both times |
| Warning tone, new test before the change | failed at 100 ms: 40.8 dB below the peak |
| Baked flash, new test before the change | failed, with 6 tests that count layers |
| `npm run check -- --build` on `31b1019`, exit code taken directly | **exit 0**, all seven checks exit 0 (soak 146 s, test 78 s) |
| Replays, both blocks | exit 0, `replays=32 rows=42110`, 34 tests |
| Checksums of the recordings and both package files | unchanged |
| Diff of src/harness, src/game, src/physics, src/table, main.ts | empty |
| The 11 `before` pictures drawn again from 3d5e29a | byte for byte the same |

The new cases of task 1 take 0.1 to 2.1 s each.

**Clearances** (m, from the edge of the glow): bolt to right arrow 0.0126, right arrow to bolt 0.0025, everything else at least 0.33. With the cup at y 4.35, the other place of play session 1, its glow keeps 0.57 to the bats and 0.52 to the slings. The table in the UI contract now has the computed values.

**The warning tone, below its peak** (computed from the envelope code):

| After | 0.05 s | 0.1 s | 0.12 s | 0.15 s | 0.2 s | 0.25 s |
|---|---|---|---|---|---|---|
| Attack 0.25 s, before | 54 dB | 41 | 35 | 27 | 14 | 0 |
| Attack 0.12 s, now | 40 dB | 11 | 0 | 0 | 0 | 0 |

After 10 ms it is still 62 dB down, so it does not click.

### Failing controls

Each change was made for real and taken back. All 24 fail.

| Change | Tests that fail |
|---|---|
| Reduced motion: shake / sliding targets / turning plate / swelling glow | 2 / 1 / 1 / 1 |
| Reduced run pushes the ball by 1e-9 on one step / plays one cue more | 6 / 5 |
| A gradient while a target slides / a filter in the hole | 3 / 3 |
| Held ball, ring, or ring of a catch at a fixed place | 3 / 3 / 1 |
| A catch shakes a table without a cup | 1 |
| Glow of arrow 0.01 m, of bolt 0.02 m larger, of saucer 6.5 radii | 1 / 1 / 2 |
| Ring close around the held ball / ball drawn from the snapshot | 2 / 7 |
| Tone without an attack / attack 0.13 s | 1 / 1 |
| Baked flash without the shake / view not set back / open outline | 1 / 1 / 1 |
| Flash stroked again / every wall baked | 5 / 6 |

## Findings

1. **A hit target or a catch never shakes the picture.** Their push of 0.06 moves it by at most 0.03 px, and the offset is rounded to whole pixels. The code follows the UI contract; the contract's number is too small to be seen. A single bumper hit (0.12, at most 0.12 px) does not show either. A push shows from about 0.25 on at pixel ratio 1. Nothing was changed.
2. **The older pictures `after-bank-*`, `after-spinner` and `after-lamps-orbits` were taken before the saucer existed.** Their answers are about other parts of the table and still hold.

## Deviations from Plan

**1. [Rule 1 - Performance] The cabinet's flash is baked.** The plan asks for it when the limit is missed. A first try, 36 short strokes, left bright dots at the joints and was dropped. One more layer as large as the canvas is made per resize. **Commit:** `1c16a9c`

**2. The limit of 6.9 ms is not met at pixel ratio 2.** Reported and not tuned away. See "Frame cost".

**3. Acceptance 5 is in `src/render/save-post.test.ts`,** which is not in the plan's list. The bats' poses and distances are there. **Commit:** `ad4710d`

**4. Two scenes for `--bench` and not one.** `busiest` lights and flashes everything at once, which no game reaches. `together` is the moment acceptance 25 names, with more around it than one ball can do. The table is for `together`; both are in LOOK.md. I added `together` after `busiest` had missed the limit.

**5. No separate failing-test commits.** Task 1 needed no change to the parts: its tests passed on them, and the controls above show that they can fail.

**Commits on `master`**, as the brief for this phase says. Nothing was pushed.

## Issues Encountered

- **Measuring was disturbed** by the browser tests of another project, which about doubled the times. The table comes from runs without them.
- Two other ways to time a frame were tried and dropped, because the browser skips frames that nobody sees.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- **09-21:** the warning tone changed; ask whether it is heard as rising from its start and is still soft. The cup at 4.35 is tested with the full presentation: glow, ball and sounds go with it. If the shake of a target or a catch is missed, finding 1 is why.
- **09-24:** two rows for the ledger: finding 1, and the cabinet's flash (fixed in `1c16a9c`).
- **09-25:** the `after` pictures of UI-01 to UI-05 show the finished table. The verdict on 60 and 144 Hz is open, and this computer's screen has 60 Hz. Close other browsers before measuring or playing.
- **Phases 10 and 11:** `play()` in `presentation.determinism.test.ts` takes `table`, `throws`, `keys` and `steps`. A flash around a large area belongs in a baked layer.

## Self-Check: PASSED

- Found: the pictures `after-lamps-all` and `after-held-ball` in three sizes, `--bench` in `shots.mjs`, `99th` in LOOK.md, `V11_TABLE_SPEC` in `presentation.determinism.test.ts`, 25 rows in the acceptance table
- Found in history: `ad4710d`, `1690225`, `1c16a9c`, `31b1019`
