---
phase: 08-smaller-ball-table-refit
plan: 02
subsystem: rendering
tags: [canvas, ball, palette, contrast, shadow]

requires:
  - phase: 07-07
    provides: VITE_BALL_RADIUS_M, which sets BALL_RADIUS_M for a build or a test run
provides:
  - BALL_RIM and BALL_OUTLINE, drawn on every ball
  - BALL_RIM_SHARE, BALL_RIM_MIN_PX, BALL_OUTLINE_SHARE and BALL_OUTLINE_MIN_PX
  - A ball shadow whose offset follows the ball radius
affects: [08-11 session 1, 08-18 final approval]

actuals:
  tokens: 4161
  tasks: 2
  commits: 2
plan_head_before: 3a66477b5993c532e36cbb60f84d2336e92b4359
plan_head_after: 94b2514f66c33e85e4af2e731ee2123b02434188

tech-stack:
  added: []
  patterns:
    - "A line that must stay visible is a share of its shape with a floor in device pixels, computed in resize()"

key-files:
  created: []
  modified:
    - src/render/palette.ts
    - src/render/table-renderer.ts
    - src/render/table-renderer.test.ts
    - src/render/sprites.ts
    - src/render/static-layer.test.ts

key-decisions:
  - "The ball has two strokes, a bright rim inside its radius and a dark line outside it, because no single color shows on both the playfield and a bat"
  - "The rim is never wider than the ball radius, because arc() throws on a negative radius when the canvas is a few pixels high"

patterns-established:
  - "The bright rim ends exactly at the collision radius; only the dark line lies outside it"

# Copied from the plan's requirements field. BALL-06 itself stays open: the user judges it by eye (08-11, 08-18).
requirements-completed: [BALL-06]

coverage:
  - id: D1
    description: "Every ball is drawn as body, bright rim, dark line and glint, in that order"
    requirement: "BALL-06"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#paints one body fill, the rim, the outline and one glint fill per ball, in that order"
        status: pass
    human_judgment: false
  - id: D2
    description: "Rim and line follow the ball radius and keep a minimum width in device pixels"
    requirement: "BALL-06"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#takes both widths from the ball radius where the share is the wider one"
        status: pass
      - kind: unit
        ref: "src/render/table-renderer.test.ts#holds both widths at their pixel floor on a small display"
        status: pass
    human_judgment: false
  - id: D3
    description: "The bright rim stays inside the ball radius, so the ball does not look bigger than what the table collides with"
    requirement: "BALL-06"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#keeps the rim inside the ball radius and the dark line outside it, touching at the radius"
        status: pass
    human_judgment: false
  - id: D4
    description: "The shadow sits 0.3 and 0.45 ball radii from the ball at every size, as in v1.0"
    requirement: "BALL-06"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#sits 0.3 radii right of and 0.45 radii below the ball at every ball size, as in v1.0"
        status: pass
    human_judgment: false
  - id: D5
    description: "On every tested surface at least one of the two strokes reaches 3:1"
    requirement: "BALL-06"
    verification:
      - kind: unit
        ref: "src/render/static-layer.test.ts#at least one of the two strokes clears 3:1 on every surface"
        status: pass
    human_judgment: false
  - id: D6
    description: "The ball is easy to follow against the dark playfield"
    requirement: "BALL-06"
    verification: []
    human_judgment: true
    rationale: "The contrast numbers show that the outline exists, not that a player can follow the ball. The user judges it in session 1 (08-11)."

duration: 4min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 02: Ball Outline Summary

**Every ball now has a bright rim inside its radius and a dark line outside it, and its shadow keeps its v1.0 distance in ball radii at every size**

**BALL-06 stays open until the user has looked at the builds (08-11).** The tests show that the outline is there. They do not show that a player can follow the ball, and nobody has looked at it on a screen yet.

## Performance

- **Duration:** 4 min
- **Started:** 2026-12-23T14:43:19Z
- **Completed:** 2026-12-23T14:46:41Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments
- The ball is drawn as body, bright rim, dark line and glint. The rim ends exactly at the radius the table collides with.
- Both widths are a share of the radius with a floor in device pixels, computed once in `resize()`. `draw()` creates no object, gradient or color string for them, and uses no blur.
- The shadow offset is 0.3 and 0.45 ball radii instead of a fixed 0.06 and 0.09 m.
- A new contrast suite fails when a color change hides the outline.

## Widths on real screens

Computed from `computeView` (window size, device pixel ratio). All values are device pixels.

| Window | Ball radius | Ball width | Rim | Dark line |
|---|---|---|---|---|
| 1440 x 900, 1x | 0.20 m | 51.0 | 2.30 | 1.79 |
| 1440 x 900, 1x | 0.12 m | 30.6 | 1.50 | 1.07 |
| 1440 x 900, 1x | 0.10 m | 25.5 | 1.50 | 1.00 |
| 1440 x 900, 1x | 0.09 m | 23.0 | 1.50 | 1.00 |
| 390 x 844, 3x | 0.09 m | 53.5 | 2.41 | 1.87 |
| 800 x 500, 1x | 0.09 m | 12.8 | 1.50 | 1.00 |

On a 900 px high window the rim is at its floor for all three smaller sizes, and the dark line for 0.10 and 0.09 m. If the user finds the outline too thin or too heavy in session 1, `BALL_RIM_MIN_PX` and `BALL_OUTLINE_MIN_PX` are the values to change there.

## Verification

| Check | Result |
|---|---|
| Render tests, type check, lint and format | 326 tests pass, all four exit 0 |
| The two renderer test files at 0.12, 0.10 and 0.09 m | 80 of 80 pass at each size |
| Presentation determinism | passes |
| Rim moved outside the radius | 2 tests fail, as they should |
| Rim width without its upper limit | 1 test fails, as it should |
| Shadow offset fixed at 0.06 and 0.09 m, tested at 0.10 m | 1 test fails, as it should |
| Dull rim and light outline colors | 2 tests fail, as they should |

Every changed line was put back after its mutation. The full `npm run check` was not run here; the plan leaves it to 08-06.

## Task Commits

1. **Task 1: Tracer, the outline from the palette to every drawn ball** - `d6bfc8c` (feat)
2. **Task 2: The shadow follows the ball, and tests guard the contrast** - `94b2514` (feat)

## Files Modified
- `src/render/palette.ts` - the two colors and their four width values
- `src/render/table-renderer.ts` - widths in `resize()`, both strokes in `drawBalls`
- `src/render/table-renderer.test.ts` - order, widths, edges, scaling and shadow distance
- `src/render/sprites.ts` - shadow offset in ball radii
- `src/render/static-layer.test.ts` - the contrast suite and its control

## Decisions Made
None beyond the plan's own choices of colors and widths. Those stay open to the user's comments in session 1.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The rim width has an upper limit**
- **Found during:** Task 1
- **Issue:** With the plan's formula, the 1.5 px floor exceeds the whole ball on a canvas a few pixels high. The arc radius would then be negative, and `arc()` throws on that, which would stop the drawing.
- **Fix:** The rim is never wider than the ball radius.
- **Files modified:** src/render/table-renderer.ts, src/render/table-renderer.test.ts
- **Verification:** A test at such a scale fails without the limit.
- **Committed in:** `d6bfc8c`

The "at least one stroke" test also covers the sling rubber and the bumper ring, which the plan measured but did not list for the test.

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** None at normal window sizes.

## Issues Encountered
None.

## User Setup Required
None.

## Next Phase Readiness
- The session 1 builds will show the finished ball at every size.
- Open: BALL-06, for the user's eye in 08-11 and again in 08-18.

## Self-Check: PASSED

All five modified files exist, both task commits are in the history of `master`, and every acceptance criterion was run and passes.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*
