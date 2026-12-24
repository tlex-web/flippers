---
phase: 09-new-targets
plan: 03
subsystem: ui
tags: [canvas, rendering, look, screenshots, palette, lamps, starfield]

requires:
  - phase: 08-smaller-ball-table-refit
    provides: "The look findings UI-01 to UI-05 and the build the user approved (3d5e29a)"
provides:
  - "look/shots.mjs: pictures of named scenes from any commit or the working tree, through the real renderer"
  - "look/scenes.js: the scene list that later look plans extend"
  - "look/LOOK.md: the answers for UI-01 to UI-05, how to take each fix back, and the empty table for the new parts"
  - "Closed stroke lenses have no white line, live or baked, so the saucer ring gets none either"
affects: [09-10 orbit and spinner look, 09-15 bank look, 09-20 saucer look, 09-25 last play session]

# chars/4 over the text diff of the seven task commits; the 22 PNG files are not counted
actuals:
  tokens: 13978
  tasks: 3
  commits: 7
plan_head_before: a15e9ef7ddb28667145b6154cac102f6df9a319d
plan_head_after: 9d25894fe4e9088b0710059244200d8b442a255e

tech-stack:
  added: []
  patterns:
    - "A look question is answered from a picture of the real renderer, and the answer stands in LOOK.md"
    - "A scene that needs a name newer than 3d5e29a sets `later: true` and imports it inside its own `frame`"

key-files:
  created:
    - .planning/phases/09-new-targets/look/shots.mjs
    - .planning/phases/09-new-targets/look/scenes.js
    - .planning/phases/09-new-targets/look/LOOK.md
  modified:
    - src/render/palette.ts
    - src/render/lamps.ts
    - src/render/static-layer.ts
    - src/render/table-renderer.ts
    - src/render/lamps.test.ts
    - src/render/static-layer.test.ts
    - src/render/table-renderer.test.ts
    - src/render/save-post.test.ts

key-decisions:
  - "The kick's body gets a dark base (BG_BOTTOM) under SAVE_LIT at 0.35: the save lamp stays lit through a kick's grace, and its glow alone kept the body as bright as the bats (UI-01, D-26)"
  - "The cabinet box for the stars is tableBounds without its margins for meter and plunger, so the stars beside the cabinet stay as they were (UI-05)"

patterns-established:
  - "Pictures: node .planning/phases/09-new-targets/look/shots.mjs --ref <commit|WORK> --tag <tag> --scenes <names> --out <folder>"

# SCOOP-01 stays open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "20 steps after a kick the bar's middle is dark violet and clearly darker than the bats"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#a post at age 0 (rise start, flash 1)"
        status: pass
      - kind: automated_ui
        ref: ".planning/phases/09-new-targets/look/after-ui-01-1440x900.png"
        status: pass
    human_judgment: true
    rationale: "The user approved the old look and judges the new one at the last play session (09-25)"
  - id: D2
    description: "The unlit bar can be followed all the way round and is not mistaken for lit"
    verification:
      - kind: unit
        ref: "src/render/static-layer.test.ts#the ball save's unlit bar can be seen (phase 9, D-26, UI-02)"
        status: pass
      - kind: automated_ui
        ref: ".planning/phases/09-new-targets/look/after-ui-02-345x700.png"
        status: pass
    human_judgment: true
    rationale: "The user judges the new look at 09-25"
  - id: D3
    description: "A dark gap separates the lit bar's glow from both resting bat tips"
    verification:
      - kind: unit
        ref: "src/render/save-post.test.ts#has a glow that ends at least 0.01 m below the tips of the resting bats (phase 9, D-26, UI-03)"
        status: pass
      - kind: automated_ui
        ref: ".planning/phases/09-new-targets/look/after-ui-03-1440x900.png"
        status: pass
    human_judgment: true
    rationale: "The user judges the new look at 09-25"
  - id: D4
    description: "No white streak on a closed ring lens, lit or unlit; every other lens keeps its hot spot"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#with every lamp lit, every lens but the closed ring has its hot-spot (phase 9, UI-04)"
        status: pass
      - kind: automated_ui
        ref: ".planning/phases/09-new-targets/look/after-ui-04-1440x900.png"
        status: pass
    human_judgment: true
    rationale: "The user judges the new look at 09-25"
  - id: D5
    description: "No star inside the cabinet can be mistaken for the ball, and the sky outside is as before"
    verification:
      - kind: unit
        ref: "src/render/static-layer.test.ts#bakeStatic stars, quiet inside the cabinet (phase 9, D-26, UI-05)"
        status: pass
      - kind: automated_ui
        ref: ".planning/phases/09-new-targets/look/after-ui-05-812x375.png"
        status: pass
    human_judgment: true
    rationale: "The user judges the new look at 09-25"
  - id: D6
    description: "Pictures of named scenes from any commit, through the real renderer"
    verification:
      - kind: other
        ref: "node .planning/phases/09-new-targets/look/shots.mjs --ref 3d5e29a --tag before --out .planning/phases/09-new-targets/look"
        status: pass
    human_judgment: false

duration: 14min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 03: Look Fixes UI-01 to UI-05 Summary

**The five look findings of Phase 8 are fixed in drawing code alone, and a tool draws any commit's table through the real renderer, so each fix has a picture before and after.**

The user has not judged the new look. The five "yes" answers are the executor's, read from the pictures.

## Performance

- **Duration:** 14 min
- **Started:** 2026-12-24T04:10:34Z
- **Completed:** 2026-12-24T04:24:00Z
- **Tasks:** 3
- **Files:** 11 and 22 pictures

## Accomplishments

- UI-01: the kick's bar is dark violet inside a bright rim.
- UI-02: the unlit bar is a violet outline that can be followed all the way round.
- UI-03: the glow, and the flash of the kick, end 0.015 m below the resting bats' tips.
- UI-04: closed ring lenses have no white line.
- UI-05: the stars on the playfield are quieter and smaller; those outside are unchanged.

## Task Commits

1. **Task 1: tracer, the picture tool and UI-01** - `b4c5a92` (docs), `86bb995` (fix)
2. **Task 2: UI-02 to UI-05** - `d27b8d6`, `68aa472`, `1a63159`, `494de72` (fix)
3. **Task 3: pictures and answers** - `9d25894` (docs)

## Verification Results

| Check | Result |
|---|---|
| Task 1: `npx vitest run src/render --reporter=default` | exit 0, 331 tests. Run again after the commit (tracer gate): 331 passed |
| Task 1: the two `shots.mjs` calls and four `test -s` | exit 0, before and after the commit |
| `grep -rc "POST_BODY" src/render/palette.ts` | 0 |
| Task 2: render and determinism tests, tsc, eslint, prettier | 344 passed; all four exit 0 |
| Task 3: all 22 pictures exist | exit 0, no "missing" line |
| `npm run check` on 9d25894 | exit 0: typecheck, lint, format, soak and test all exit 0 |
| `git diff --stat a15e9ef HEAD -- src/harness src/physics src/game src/table package.json package-lock.json` | empty |
| After the tool: temporary folders, Chrome processes on its profile | none left |

**Red before each fix**

| Finding | Test that failed | On the old look |
|---|---|---|
| UI-01 | `table-renderer.test.ts`, posts at age 0 and 63; `save-post.test.ts`, "is drawn exactly where its sensor is" | no fill in `SAVE_LIT` |
| UI-01, dark base | the same two posts | no second fill under the body |
| UI-02 | `static-layer.test.ts`, "stands out from the lightest background by at least 2.1:1" | 1.20 |
| UI-03 | `save-post.test.ts`, "has a glow that ends at least 0.01 m below the tips"; `lamps.test.ts`, the ring's size | the glow reached 0.035 m above the tips' lowest point |
| UI-04 | `table-renderer.test.ts`, "the ring at level 1" and "with every lamp lit"; `static-layer.test.ts`, "strokes a closed ring" | one white line too many in each |
| UI-05 | `static-layer.test.ts`, the four windows of "bakeStatic stars" | alpha 0.62 where 0.28 is wanted |

"`SAVE_LIT` at least 2.5 against `SAVE_UNLIT`" already held for the old color (4.95). It guards against an unlit color that is too light.

**Measured**

| | Before | After |
|---|---|---|
| UI-01: luminance of the bar's middle, bats 0.44 | 0.82 | 0.09 |
| UI-02: contrast against `#151f43` | 1.20 | 2.20 |
| UI-02: lit against unlit | 4.95 | 2.71 |
| UI-03: rows between tip and glow in the unlit table's exact color, 1440 x 900 and 345 x 700 | 0 and 0 | 2 and 1 |
| UI-05: largest change of a pixel outside the cabinet, three windows | | 0 |

**Pictures.** Every picture was looked at in full size, most also enlarged around the bar or the ball. Only just a yes: **UI-03 at 345 x 700**, where the dark gap is one pixel high. The glow around it is faint, so the bar and the bats still read as apart.

## Decisions Made

- The dark base of UI-01 uses `BG_BOTTOM`, so no new color was added.
- `shots.mjs` runs Vite in its own process with its cache in the temporary folder. The default cache would have gone through the linked `node_modules` into the repo's.

## Deviations from Plan

**1. [Rule 1 - Bug] UI-01 needed more than the UI contract gives.**
- **Found during:** Task 1, in the first after picture.
- **Issue:** with `SAVE_LIT` at 0.35 alone the answer was no. The middle was bright violet, luminance 0.39 to the bats' 0.44. The contract assumes a dark background, but the save lamp stays lit through a kick's grace (`getSaveLampPhase`), and its glow fills the inside of the bar.
- **Fix:** a `BG_BOTTOM` fill at the pose's alpha under the body. The contract's values (0.35, full rim, no `POST_BODY`) are as written.
- **Commit:** `86bb995`

**2. The box for the stars.** The plan takes the cabinet box from `tableBounds(elements)`, which also contains the margins for meter and plunger. Those are subtracted, which gives the contract's box (x 0 to 3.2, y 0 to 6.4). Otherwise nearly every star would count as inside. **Commit:** `494de72`

**3. A wrong number in a commit message.** `d27b8d6` says 2.16 for the contrast of UI-02. The measured value is 2.20. The message stays, because history is not rewritten.

**4. `package.json` is copied too** with `--ref WORK`, beside the four parts the plan names, so that both kinds of copy hold the same parts.

**5. LOOK.md avoids one word on purpose.** Question 3 says "without color", because the check of 09-15 searches LOOK.md for "grayscale" and would pass before its picture exists.

**Commits on `master`.** The executor's own guard counts `master` as protected. The brief for this phase puts the work there. No setting was changed and nothing was pushed.

## Issues Encountered

The tool's first run failed with "Failed to fetch": the browser asks for permission before it sends `image/png` to another port. The collector now answers that. The failed run ended with exit 1 and left nothing behind.

## Next Phase Readiness

- 09-10, 09-15 and 09-20 add scenes to `scenes.js` and fill the table "New parts" in LOOK.md. Without `--scenes` the tool draws every scene not marked `later`.
- The lamp levels of a scene are 0 or 1 (`lit`). A scene can replace any field of the frame through its `frame` function.
- `ui-03` and `ui-04` are the same picture under two names. The page for 09-25 may show it once.
- For 09-25: the dark base of UI-01 is part of what the user judges, and LOOK.md names it in "To take a fix back".

## Self-Check: PASSED
