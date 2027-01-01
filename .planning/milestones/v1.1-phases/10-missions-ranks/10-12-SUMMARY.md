---
phase: 10-missions-ranks
plan: 12
subsystem: ui
tags: [canvas, look, reduced-motion, bonus, screenshots, frame-cost]

requires:
  - phase: 10-missions-ranks (10-06, 10-09)
    provides: "Six goal lamps that are drawn only while lit, and the lap of light after a mission"
  - phase: 10-missions-ranks (10-11)
    provides: "HUD as side panel, bar or column, and hud-widths.mjs"
provides:
  - "SAUCER_WAVE: the ring of a catch runs outside the cup's own ring (UI-08)"
  - "With reduced motion a lit spinner that turns has a copper outline outside its teal one (UI-09)"
  - "The bonus panel centered on the table beside the column, and 8 px clear of the bar"
  - "look/: 73 pictures, shots.mjs, scenes.js, LOOK.md"
  - "What the lamps of this phase cost in a frame, and the four frame numbers Phase 11 starts from"
affects: [10-13, 10-14, Phase 11]

# chars/4 over the changed lines, without the pictures.
actuals:
  tokens: 21269
  tasks: 3
  commits: 6
plan_head_before: 50780cb64fcafec03a088002a0318d1ebf98bc60
plan_head_after: 76b2ca6402b6dac0e0694c1f68120ec98367fd0d

tech-stack:
  added: []
  patterns:
    - "main.ts hands sizes it has already computed to the CSS as custom properties, so no layout is read again"
    - "Two scenes are compared in runs that take turns, block by block, so that both meet the same computer"

key-files:
  created:
    - .planning/phases/10-missions-ranks/look/shots.mjs
    - .planning/phases/10-missions-ranks/look/scenes.js
    - .planning/phases/10-missions-ranks/look/LOOK.md
    - .planning/phases/10-missions-ranks/look/*.png (73 pictures)
  modified:
    - index.html
    - src/sandbox/main.ts
    - src/render/effects.ts
    - src/render/lamps.ts
    - src/render/palette.ts
    - src/render/particles.ts
    - src/render/table-renderer.ts
    - src/ui/hud-layout.test.ts
    - src/sandbox/apply-view.test.ts
    - src/render/palette.test.ts
    - src/render/particles.test.ts
    - src/render/save-post.test.ts
    - src/render/table-renderer.test.ts
    - .planning/phases/10-missions-ranks/look/hud-widths.mjs
    - .planning/phases/10-missions-ranks/10-UI-SPEC.md

key-decisions:
  - "The bonus panel is placed by CSS alone, from three sizes that applyView() already has: table width, table height and bar height"
  - "Goal diamonds are baked on resize, and the lamps are drawn lens by lens, then glow by glow, then hot-spot by hot-spot; the pixels stay"
  - "The two runs of a pair take turns in blocks of 10 frames; one after the other the median of ten differences moved by 0.6 ms between measurements"

patterns-established:
  - "A comparison of frame times is run against itself first, and against a scene that must cost more"

requirements-completed: []

coverage:
  - id: D1
    description: "The ring of a catch runs from 0.18 to 0.36 m in SAUCER_WAVE and ends at least 0.25 m from both bats at every angle"
    requirement: MISS-06
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#the ring of a catch grows from 0.18 to 0.36 m in SAUCER_WAVE"
        status: pass
      - kind: unit
        ref: "src/render/save-post.test.ts#the ring of a catch"
        status: pass
    human_judgment: true
    rationale: "The user approved the old look and compares before and after at the last session (10 D-33)"
  - id: D2
    description: "With reduced motion a lit spinner that turns can be told from one at rest"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#10 D-32: with reduced motion a lit plate that spins has a copper outline outside its teal one"
        status: pass
    human_judgment: true
    rationale: "The look is judged at the last session (10 D-33)"
  - id: D3
    description: "The bonus panel is centered on the table beside the column and keeps 8 px clear of the bar"
    requirement: MISS-03
    verification:
      - kind: automated_ui
        ref: "node .planning/phases/10-missions-ranks/look/hud-widths.mjs"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every changed look has a picture before and after, and the six picture questions are answered"
    verification:
      - kind: other
        ref: ".planning/phases/10-missions-ranks/look/LOOK.md"
        status: pass
    human_judgment: true
    rationale: "The answers are the executor's, not the user's"
  - id: D5
    description: "Goals and sweep add at most 0.5 ms to a frame at pixel ratio 1 and 2"
    verification:
      - kind: other
        ref: "shots.mjs --pairs together,together-goals and --pairs together,together-sweep"
        status: pass
    human_judgment: false

duration: 6h 15min
completed: 2026-12-25
status: complete
---

# Phase 10 Plan 12: The Look, Shown and Paid For Summary

**The ring of a catch now runs outside the cup's own ring in a lighter blue. With reduced motion, a lit spinner that turns has a copper outline around its teal one. The bonus panel stands in the middle of the table and clear of the bar. 73 pictures show every look this phase changed, and the new lamps cost at most 0.33 ms (goals) and 0.42 ms (sweep) in a frame, under the limit of 0.5 ms.**

## Performance

- **Duration:** about 6 h 15 min, more than half of it waiting for the computer to have less load
- **Started:** 2026-12-25T13:50Z
- **Completed:** 2026-12-25T20:05Z
- **Tasks:** 3, and one addition before task 2
- **Files:** 15 modified, 3 text files and 73 pictures created

## What the player sees

| Where | Before | Now |
|---|---|---|
| A catch in the saucer | A blue ring that starts on the cup's blue ring and hardly shows | A light blue ring that starts outside it and grows to twice the size |
| Reduced motion, spinner lit | At rest and turning look the same | A copper line around the teal one while it turns |
| Bonus panel beside the column, for example 900 x 700 | 35 px left of the table's middle | In the middle of the table |
| Bonus panel at 320 x 568 with all rows | 4 px over the bar | 8 px below the bar |

Everything else looks as before. Without reduced motion the spinner's plate is drawn call by call as before: the old and the new renderer were compared on 36 combinations of light, spin and angle.

## Task Commits

1. **Addition: the bonus panel** - `edb6c3c` (fix)
2. **Task 1: Tracer, ring and spinner** - `e4b3e21` (fix)
3. **Task 2: Pictures** - `7e3aeef` (docs)
4. **Task 3: The new lamps made cheaper** - `fca7205`, `ab238cb` (perf)
5. **Task 3: Frame cost** - `76b2ca6` (docs)

## Verification

| Command | Result |
|---|---|
| `hud-widths.mjs`, before the fix of the panel | exit 1, `272 pages measured, 15 problems`: 9 pages with the panel 34.7 or 51.9 px left of the table's middle (900x700, and 1024x768 in Courier New), 6 pages with it 4.2 px over the bar |
| `hud-widths.mjs`, after it | exit 0, `272 pages measured, 0 problems` |
| Task 1: `npx vitest run src/render --reporter=default` | exit 0, 13 files, 567 tests; before the code 9 of them failed, each on the new value or the missing color |
| Task 1: `npx tsc --noEmit` | exit 0 |
| Task 2: the count of pairs and the six answers in LOOK.md | exit 0 |
| Task 3: the line of the paired differences | exit 0 |
| `npm run check -- --build` on `ab238cb` | exit 0: typecheck, lint, format, soak, build, dev-server and test. The run before it on the same commit had failed, see "Issues Encountered". Later commits change only `.planning/` |

272 pages are 8 windows x 17 states x 2 fonts: 900x700 is in for good.

### What a frame costs

The line of LOOK.md:

```
median of the paired differences: 0.17 / 0.33 ms (goals, ratio 1 / 2), 0.34 / 0.42 ms (sweep, ratio 1 / 2)
```

- That is the higher one of two measurements with the final code. The other gave 0.10 / 0.14 and 0.32 / 0.38.
- **The computer was never quiet:** an Android emulator and browser tests of another project ran on it. The load was 41 to 61 % in these two measurements. A third run of the sweep with 88 % load gave 0.61 / 0.43, where a frame took more than twice its time.
- **The sweep was too dear at first:** 0.39 to 0.62 at ratio 1 and up to 0.78 at ratio 2. The closed stroke of the goal diamond was the dearest mark, and each lamp changed the compositing twice. The diamond is now baked on resize, and all lenses, all glows and all hot-spots are drawn one kind after the other. With every lamp lit the pictures are the same byte for byte; in the middle of a fade a color differs by at most 2 of 255.
- Controls: `together` against itself gives -0.05 / -0.06, and against 14 more lamps 0.84 / 0.70.
- **The four numbers for Phase 11** (median / 99th percentile), from the run with the least load: 3.98 / 11.29 ms at pixel ratio 1 and 4.42 / 11.62 at 2. Phase 9 had 3.82 / 6.37 and 5.09 / 8.04 on a quiet computer. The medians can be compared. The 99th percentiles cannot: reading one pixel without drawing already reached 10 ms.

### The 26 acceptance lines of the UI contract

| No. | Answered by | Result |
|---|---|---|
| 1 | `hud-widths.mjs`, 272 pages | pass |
| 2 | `hud-widths.mjs`, the same run | pass |
| 3 | `view-transform.test.ts`, "UI acceptance 3" (two tests) | pass |
| 4 | `hud-layout.test.ts`, "UI acceptance 4" (two tests) and "06.4 WR-02" for the widest line | pass |
| 5 | Picture `after-ui-06-mission-812x375`; the number in `view-transform.test.ts`, "UI-06" | yes |
| 6 | `hud.test.ts`, "UI acceptance 6"; `game-e2e.test.ts`, "UI acceptance 6" | pass |
| 7 | `game-e2e.test.ts`, "UI acceptance 7 and 8" | pass |
| 8 | `hud.test.ts`, "UI acceptance 8"; `game-e2e.test.ts`, "UI acceptance 7 and 8" | pass |
| 9 | `hud.test.ts`, "UI acceptance 9"; `game-e2e.test.ts`, "UI acceptance 9" | pass |
| 10 | `hud.test.ts`, "UI acceptance 10" | pass |
| 11 | Pictures `after-bonus-six-rows` at 320x568, 812x375 and 900x700; `hud-widths.mjs` | yes |
| 12 | `lamps.test.ts`, "the goal lamps in every state of a real game" | pass |
| 13 | `palette.test.ts`, "10-UI-SPEC acceptance 13"; `static-layer.test.ts` for the layer without them | pass |
| 14 | Pictures `after-goal-*` at 1440x900 and 812x375, `after-goals-all-345x700` | yes, just at 812x375 |
| 15 | Pictures `after-lamps-all-protanopia`, `-deuteranopia`, `-tritanopia` | yes |
| 16 | Pictures `after-goals-all`; `save-post.test.ts`, "acceptance 5: with all new lamps lit ..." | yes |
| 17 | `lamps.test.ts`, "the saucer's goal after a completion, in a real game" | pass |
| 18 | `lamps.test.ts`, "the same with reduced motion"; `presentation.determinism.test.ts` | pass |
| 19 | `recipes.test.ts`, "10-UI-SPEC acceptance 19" | pass |
| 20 | `cue-queue.test.ts`, `presentation-observer.test.ts` and `cue-pipeline.test.ts`, "acceptance 20" | pass |
| 21 | `cue-pipeline.test.ts`, (n) to (q) | pass |
| 22 | `audio-engine.test.ts`, "acceptance 22" | pass |
| 23 | The pairs in LOOK.md | yes |
| 24 | `apply-view.test.ts`, "UI acceptance 24" and the mutation "boot call removed" | pass |
| 25 | `table-renderer.test.ts`, "10-UI-SPEC acceptance 25" | pass |
| 26 | `shots.mjs --pairs`, LOOK.md, "What a frame costs" | pass |
| Only the user can judge | Session 2, plan 10-14: what to shoot, the calmer table, the blinking saucer, the five sounds, the covered `BONUS n`, the pairs of UI-06 to UI-09 | user |

"pass" for a test means that it ran in the full check named above.

## Pictures

In `.planning/phases/10-missions-ranks/look/`, with questions and answers in `LOOK.md`. No answer was first a "no" for a part of the game, and nothing had to be fixed for one. Two scenes were changed because the picture itself was wrong: in the lap of light a second ball lay on the edge of the cup, a state no game has.

Seen, and left as it is:

- At 812 x 375 a goal lamp and the ball are nearly the same size and both light. Shape, glow and the blink tell them apart, but it is the closest call of all pictures. The contract says so too.
- At 1440 x 900 the ring of a catch is faint after 14 of its 24 steps. It fades as it always did.

## Decisions Made

- The bonus panel is placed by CSS from three custom properties. `applyView()` sets them from the numbers it has, and still reads the layout twice.
- `hud-widths.mjs --tag` gives the page a clock of its own, so both commits stand still at the same moment.

## Deviations from Plan

**1. [Named by the orchestrator] The bonus panel was fixed before task 2.** It changed `index.html`, `src/sandbox/main.ts`, two tests, the UI contract and `hud-widths.mjs`, which the plan does not list. `main.ts` was needed because CSS cannot know the width of the table, only where it starts.

**2. The distance of the ring to the bats is tested in `save-post.test.ts`,** which already computes both bats at every angle, and not in `particles.test.ts`.

**3. The bench does not run the pairs one after the other.** The first way did, and gave no usable answer: another program woke up between two runs, single differences reached 3.5 ms, and the median of ten moved from 0.09 to 0.65 ms between two measurements of the same thing. Now the two runs of a pair take turns, 10 frames each. `together` against itself gives -0.08 to 0.10 ms that way. It is still ten pairs of runs, with the median of each run and of the ten differences.

**4. [Rule 1 - Limit missed] `lamps.ts` and the lamp pass of the renderer changed in task 3.** The plan asks for a fix when the limit is missed. Commits `fca7205` and `ab238cb`, each with a test that fails without it.

**5. `scenes.js` is not a full copy.** The scenes that only Phase 9 needs stay in its folder, which still draws them.

**6. Pictures beyond the list:** the bonus at 900x700, `lamps-all`, and a catch with the goal lamp above it. The goal lamps alone have no picture at 345x700; the question for that size is about two of them together.

**Process:** the commits are on `master`, as the brief says. Nothing was pushed. No requirement is marked complete before 10-14.

## Issues Encountered

**The first full check of the final code failed under full load.** `lamps.test.ts` ("the blink keeps its pace to the end of the grace ...") passed its limit of 5 s, and the check of the dev server ended with "The server is being restarted or closed". Other programs used 88 to 100 % of all cores at that time. The same commit passed completely in 4 min 15 s when the load was lower. No limit was changed. Two earlier full checks, on `e4b3e21` and `fca7205`, passed.

**The bench waited for hours.** The load rarely went below 35 %. All measurements with the present method are in LOOK.md, the ones over the limit too.

## Open

- **The 99th percentile of a frame for Phase 11.** Run `shots.mjs --ref WORK --bench together` three times on a quiet computer. The question whether a frame stays under 6.9 ms at pixel ratio 2 is not answered here.
- With much other load on the computer the sweep still costs more than 0.5 ms at pixel ratio 1.

## Known, by the contract

At 568 x 320 and 480 x 320 the bonus panel covers part of the column. The contract allows that where the window is too narrow, and it was not to be changed.

## Known Stubs

None.

## Not Checked

- A real screen at 144 Hz, and any graphics card but the one of this computer.
- Motion: the ring, the lap and the turning spinner were seen as single pictures, not moving.
- The HUD pages show the table in its attract mode, because no game runs behind the written texts.
- Menlo and SF Mono, and any browser but Chrome.
- `npm run check` ran without `--sizes`.

## Next Phase Readiness

Ready for 10-13. The pairs for session 2 have the names that 10-14 expects.

## Self-Check: PASSED

All named files and the six commits exist, the 73 pictures are in `look/`, the ledger counts 6 commits up to `76b2ca6`, `ab238cb` is the commit that the last `npm run check -- --build` ran on, `hud-widths.mjs` ran once more on `76b2ca6` with `272 pages measured, 0 problems`, and no Chrome, server or temporary folder of the tools is left.
