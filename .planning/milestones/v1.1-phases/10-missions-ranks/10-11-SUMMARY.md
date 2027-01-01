---
phase: 10-missions-ranks
plan: 11
subsystem: ui
tags: [hud, layout, responsive, bonus, measuring, headless-chrome]

requires:
  - phase: 10-missions-ranks (10-04)
    provides: "The bonus panel with up to six rows, the rank row and a TOTAL line of its own"
  - phase: 10-missions-ranks (10-05)
    provides: "Rank line and mission line as one grid each, the bar of four rows, 122.8 px high"
provides:
  - "HudLayout, sideHudFits(), columnWidth() and barOrColumn() in view-transform.ts"
  - "data-hud=\"column\": the HUD beside the table in short landscape windows"
  - "look/hud-widths.mjs: 238 pages of the real index.html measured in headless Chrome"
  - "The FPS readout only with ?debug=1"
affects: [10-12, 10-13, 10-14, Phase 11, Phase 12]

# chars/4 over the changed lines of the three commits.
actuals:
  tokens: 18551
  tasks: 3
  commits: 3
plan_head_before: a467cb3b87e29d68f0401bfa30144b06f650436e
plan_head_after: d09696351fb954acc2098c174425b5224a186ac9

tech-stack:
  added: []
  patterns:
    - "The layout is chosen by pure functions; main.ts only measures, with two layout reads"
    - "The real page is measured over Chrome's DevTools protocol with Node's own WebSocket"

key-files:
  created:
    - .planning/phases/10-missions-ranks/look/hud-widths.mjs
  modified:
    - src/render/view-transform.ts
    - src/render/view-transform.test.ts
    - src/sandbox/main.ts
    - src/sandbox/apply-view.test.ts
    - src/ui/hud-layout.test.ts
    - index.html

key-decisions:
  - "barOrColumn() returns the layout together with its table, so the table that was compared is the table that is drawn"
  - "The bonus panel finds the table's left edge as the second grid track of #sandbox, without a layout read"
  - "In a column window too narrow for it, the bonus panel ends 16 px before the window's right edge"

patterns-established:
  - "A script that measures the page also checks that each state shows its texts, in the font asked for, so an empty page cannot pass"

# The plan's requirement stays open until 10-14.
requirements-completed: []

coverage:
  - id: D1
    description: "In a short landscape window the HUD stands beside the table: 812 x 375 gives a canvas of 192 x 362 px and a ball of 10.6 px"
    requirement: MISS-03
    verification:
      - kind: unit
        ref: "src/render/view-transform.test.ts#UI-06: at 812x375 the canvas is about 192 x 362 px and the ball at least 10 px across"
        status: pass
      - kind: automated_ui
        ref: "node .planning/phases/10-missions-ranks/look/hud-widths.mjs"
        status: pass
    human_judgment: false
  - id: D2
    description: "The choice looks at width and height, and the side panel is never cut off"
    verification:
      - kind: unit
        ref: "src/render/view-transform.test.ts#UI acceptance 3"
        status: pass
    human_judgment: false
  - id: D3
    description: "No text passes an edge or touches another in 7 windows, 17 states and 2 fonts, with an 8-digit score, DAWNWARDEN and MUTED"
    requirement: MISS-03
    verification:
      - kind: automated_ui
        ref: "node .planning/phases/10-missions-ranks/look/hud-widths.mjs"
        status: pass
    human_judgment: false
  - id: D4
    description: "The FPS readout shows only with ?debug=1"
    verification:
      - kind: unit
        ref: "src/sandbox/apply-view.test.ts#UI acceptance 24"
        status: pass
    human_judgment: false
  - id: D5
    description: "The boot-call test fails when the boot call is gone (06.4 WR-01)"
    verification:
      - kind: unit
        ref: "src/sandbox/apply-view.test.ts#boot call removed, with the call in the handler of the pixel ratio still there (06.4 WR-01)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Whether column and bonus panel look right, above all in a window like 900 x 700, which had a bar before"
    verification: []
    human_judgment: true
    rationale: "Before and after are shown at the last play session (10 D-33)"

duration: 80min
completed: 2026-12-25
status: complete
---

# Phase 10 Plan 11: The HUD Fits Every Window Summary

**In short landscape windows the HUD is now a column beside the table, chosen by which layout leaves the larger table. `MUTED` stays inside the bar at 320, 345 and 375 px, and the FPS readout shows only with `?debug=1`. A script measured 238 pages of the real `index.html` with 0 problems.**

## Performance

- **Duration:** about 80 min, 45 of them for two full checks and the wait between them
- **Started:** 2026-12-25T12:29Z
- **Completed:** 2026-12-25T13:45Z
- **Tasks:** 3
- **Files:** 1 created, 6 modified

## What the player sees

| Window | Before this plan | Now |
|---|---|---|
| 812 x 375 | Bar on top, small table | Column beside the table, table at full height, ball 10.6 px |
| 900 x 700, 1080 x 1080 and others that are too narrow for the side panel | Bar | Column, because the table gets larger |
| 1024 x 768 | Side panel (Consolas), bar (Courier New) | Side panel (Consolas), column (Courier New) |
| Wide, but lower than about 405 px | Side panel cut off below | Column |
| 768 x 1024, 375 x 812, 345 x 700, 320 x 568 | Bar | Same bar. While muted it reads `[M] MUTED` without the word `Mute` |
| 1440 x 900 | FPS readout at the lower left | No readout without `?debug=1` |
| Bonus panel in bar and column | 290 px wide in Consolas, 24 px padding | 288 px, 16 px padding. In the column it starts at the table's left edge |

## Task Commits

1. **Task 1: Tracer, the column and the choice** - `f5c495b` (feat)
2. **Task 2: Bar, bonus panel and readout** - `01fdf3f` (fix)
3. **Task 3: The real page measured** - `d096963` (test)

## Verification

| Command | Result |
|---|---|
| Task 1: `vitest run` on `view-transform`, `apply-view`, `hud-layout` | exit 0, 3 files, 96 tests; run again before the commit as the tracer gate, same result |
| Task 1: `npx tsc --noEmit` | exit 0 |
| Task 2: `vitest run` on `src/ui` and the named files | exit 0, 15 files, 887 tests |
| Task 3: `hud-widths.mjs` | exit 0, `238 pages measured, 0 problems`, 24 to 32 s; 129 s with `--shots` |
| Task 3: `hud-widths.mjs --ref 823fa0b --only 320x568` | exit 1, `34 pages measured, 141 problems`, "the control fails, as it should" |
| Task 3: `npm run check -- --build` on `d096963` | first run exit 1, second run exit 0, see "Issues Encountered". Second run: typecheck, lint, format, soak, build, dev-server and test each exit 0 |

238 pages are 7 windows x 17 states x 2 fonts.

### What the script measured

| Window | Layout | HUD | Canvas | Bonus panel |
|---|---|---|---|---|
| 1440 x 900 | side | 280.5 x 373.1 | 458.9 x 866.0 | 290.0 x 315.4 |
| 1024 x 768 | side, column in Courier New | 280.5 x 373.1, 299.0 x 159.6 | 391.9 x 739.3 | 290.0 and 288.0 x 315.4 |
| 768 x 1024 | bar | 752 x 122.8 | 455.4 x 859.5 | 288.0 x 315.4 |
| 812 x 375 | column | 280.5 x 159.6, 299.0 in Courier New | 192.4 x 362.0 | 288.0 x 315.4 |
| 375 x 812 | bar | 359 x 122.8 | 347.8 x 656.0 | 288.0 x 315.4 |
| 345 x 700 | bar | 329 x 122.8 | 291.0 x 548.4 | 288.0 x 315.4 |
| 320 x 568 | bar | 304 x 122.8 | 224.0 x 421.7 | 288.0 x 315.4 |

These are the sizes of the UI contract. A copy of the script with nine more windows (480 x 320, 560 x 640, 568 x 320, 667 x 375, 844 x 390, 900 x 700, 1080 x 1080, 1440 x 380, 1920 x 1080) gave `306 pages measured, 0 problems`.

### The control: `--ref 823fa0b`, the last commit of Phase 9

Exit 1, last line `238 pages measured, 279 problems`. It names `MUTED` in all three narrow windows (one state of each kind quoted, the numbers are the same in the other states):

```
hud-widths: 320x568 Consolas, plunger: "MUTED" ends 7.9 px beyond the right edge of the HUD
hud-widths: 320x568 Consolas, game-over: "MUTED" ends 96.7 px beyond the right edge of the HUD
hud-widths: 320x568 Courier New, plunger: "MUTED" ends 44.5 px beyond the right edge of the HUD
hud-widths: 320x568 Courier New, game-over: "MUTED" ends 129.7 px beyond the right edge of the HUD
hud-widths: 345x700 Consolas, game-over: "MUTED" ends 71.7 px beyond the right edge of the HUD
hud-widths: 345x700 Courier New, plunger: "MUTED" ends 4.5 px beyond the right edge of the HUD
hud-widths: 345x700 Courier New, game-over: "MUTED" ends 104.7 px beyond the right edge of the HUD
hud-widths: 375x812 Consolas, game-over: "MUTED" ends 41.7 px beyond the right edge of the HUD
hud-widths: 375x812 Courier New, game-over: "MUTED" ends 74.7 px beyond the right edge of the HUD
```

### Controls, each seen to fail

The tests ran before the code: 29 failed for Task 1 and 8 for Task 2. Every guard of `apply-view.test.ts` has a mutation in the file that it catches.

The script, on a scratch copy with one change each:

| Change | Result |
|---|---|
| The word `Mute` stays | 33 problems |
| Score at 32 px in the bar | 33 |
| The empty status line loses its height | 15, the HUD moved |
| The best rank at the left | 210, texts touch |
| Bonus panel 40 px beside the table's edge, or placed by the old rule | 9 each |
| Bonus panel 340 px wide | 6, out of the window |
| The column not in the flow | 51, the HUD lies on the canvas |
| The table not made smaller for the bar | 387, the page scrolls |
| The hint at 16 px | 66 |
| The Mute cell a grid | **0: the script does not see it.** 12 px are lost and it still fits at 0.60 em. A source test holds the flex row |
| The side panel chosen without its height | **0: none of the seven windows is wide and lower than 405 px.** The unit tests hold the rule, and 1440 x 380 was measured as a column |

Without Chrome, or with a page that was not measured, the script exits 1 as well.

### Looked at by eye

About 25 pictures: a mission in all seven windows with the longest texts, the column at 812 x 375, 900 x 700, 480 x 320 and 1440 x 380, the bonus panel in all three layouts, and 1440 x 900 with `?debug=1` and with `?debug=0`. The states are written by script. Nobody played to them.

## Decisions Made

- `barOrColumn()` gives back layout and table together.
- The bonus panel is placed in the grid of `#sandbox`, from the second track on. In a window too narrow for it, it keeps 16 px to the right edge, the panel inset of the contract.
- The script resizes each tab through three other windows and back, and the page must look the same then. The plan did not ask for it.

## Deviations from Plan

**1. `src/ui/hud-layout.test.ts` changed in Task 1 too.** The plan lists it for Task 2, but the column's rules are read by its helpers.

**2. A mutation for the readout is stricter than asked.** Besides the two of the plan there are two more: any value of `?debug`, and a CSS `display` that would beat `hidden`.

**3. Nothing in `index.html` changed in Task 3.** The script found no problem to fix there.

**Process:** the commits are on `master`, as the brief for this phase says. Nothing was pushed. No requirement is marked complete before 10-14.

## Issues Encountered

**The first full check failed on two time limits.** All 16 cores were in use by a Java program of another project. `trap-sweep.test.ts` ("holds more than 6 of 150 balls for every seed, beside the hinges") passed its limit of 60 s and `lamps.test.ts` ("the blink keeps its pace to the end of the grace...") its limit of 5 s; the other 3470 tests passed. Neither file was touched by this plan. Both passed by themselves (170 tests, 39.1 s and 3.1 s for the two), and the full check passed on the same commit once the cores were free. The limits were not changed.

The script first expected 25,000 for a cleared bank, where the rules pay 12,000, and reported 14 problems. The expected text was wrong, not the page.

## Open, not covered by the contract

- **320 x 568, all six bonus rows:** the panel's upper edge lies 4 px over the lower edge of the bar. No text is covered. The contract puts the middle of the panel at half the window's height, so it was left.
- **Column windows narrower than about 617 px** (568 x 320, 480 x 320): the bonus panel lies over the right part of the column, as the contract allows, and score and status line shine through it. The bonus can be read, but it looks crowded.
- **Column:** the bonus panel starts at the table's left edge, so it is not centered on the table: about 35 px left of its middle at 900 x 700, and at 812 x 375 it reaches 95 px beyond the table's right edge.

## Known Stubs

None.

## Not Checked

- Menlo and SF Mono, and any browser but Chrome. The bar is computed to fit up to 0.63 em per character.
- A real phone. The windows are desktop Chrome with that size at pixel ratio 1.
- `npm run check` ran without `--sizes`.

## Next Phase Readiness

Ready for 10-12. `hud-widths.mjs --shots <folder>` writes the pictures for acceptance 5 and 11, and `--ref` takes the commit for the "before" side.

## Self-Check: PASSED

All 7 files and the three commits exist, `d096963` is the commit that the last `npm run check -- --build` ran on, the ledger counts 3 commits, and no Chrome or server of the tool is left.
