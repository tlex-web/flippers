# Phase 8 — UI Review

**Audited:** 2026-12-24
**Baseline:** abstract 6-pillar standards and the project's own look (`src/render/palette.ts`, CLAUDE.md). No UI-SPEC for this phase.
**Screenshots:** captured. Supplied set (1440 x 900, 375 x 812, round-post comparison) plus own captures of a fresh build at 320 x 568, 375 x 667, 812 x 375, 768 x 1024, 1024 x 768 and ball in play at 375 x 812.
**Interaction captures:** off

No blockers. Decided by the user and not marked down: ball size, bar shape, approval of the table. Touch controls are out of scope (PROJECT.md).

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | No copy changed. A developer readout still shows on the shipped page |
| 2. Visuals | 3/4 | The save flourish draws the bar in the bat color; stars are closer to the ball's size |
| 3. Color | 3/4 | The unlit bar is barely visible on the playfield |
| 4. Typography | 4/4 | Three sizes (12, 16, 32 px), two weights, no clipping at any width tried |
| 5. Spacing | 3/4 | Short landscape windows leave a very small table; the bar sits close under the bats |
| 6. Experience Design | 3/4 | Ball and HUD states read well on phones; landscape play is marginal |

**Overall: 19/24**

## Top 3 Priority Fixes

1. **WARNING: the save flourish looks like a third bat.** `src/render/table-renderer.ts:659` fills the rising bar with `POST_BODY`, which is `#d0d6f9`, the same value as `FLIPPER_BODY` (`palette.ts:104`). The round post read as a post. A 0.57 m round-ended bar in that color, directly under the bats, reads as a solid bat that the ball should bounce off. It shows in `wide-post01/04` and `phone-post02` as a pale core inside the violet rim. Fix: fill with `SAVE_LIT` at partial alpha, or keep the violet core of the lit lens and draw only the rim and flash. **New in this phase** (the fill is older, the bat-like shape is new).
2. **WARNING: the starfield competes more with the smaller ball.** `src/render/static-layer.ts:71-75,181-188` draws 220 white stars of 1 to 3.2 device px at alpha up to 1.0, a fixed count and size at any canvas size. At 375 px wide the ball (about 19 px) is still clear. At 812 x 375 it is about 7 px, the stars are dense, and some are near half its width. Fix: cap star alpha near 0.5 inside the cabinet, or scale count and radius with the view. **Older code, made worse by this phase.**
3. **WARNING: short landscape windows give a very small table.** At 812 x 375 the top bar takes 102 px plus an 8 px gap, the canvas is 136 x 256 px and the ball about 7 px across, with about 330 px empty on each side. `src/render/view-transform.ts:170-180` only chooses between a wide side panel and a top bar. Fix: a compact side column when height is the limiting axis. **Older layout (06.4); the halved ball makes it matter more.**

## Detailed Findings

### Pillar 1: Copywriting (3/4)
- The diagnosis readout "FPS 60 | PHYS 120 Hz | KE 0.000 J" is visible in the production build at the lower left of side-panel layouts (`index.html:445`, `src/sandbox/main.ts:461`). It undercuts the portfolio finish; show it only under `?debug=1`. **Older.**
- On phone-sized windows the prompts and hint name keys ("PRESS ENTER TO START", "Hold Space to launch", `src/ui/hud.ts:190`, `index.html:395`). Consistent with keyboard-only scope; recorded, not a fix request. **Older.**

### Pillar 2: Visuals (3/4)
- Findings 1 and 2 above.
- The armed bar with its halo is the brightest and largest lit object in the lower table, and its halo reaches the bat tips. It draws the eye more than the round ring did (`old-unlit.png` against `wide-unlit.png`; lit state in `wide-lit-crop.png`). It states clearly that the save is armed, so this is minor. **New.**
- The lit-lens highlight covers the upper left part of the outline only (`table-renderer.ts:595-601`). On a ring it read as a specular arc; on the wide bar it reads as a white streak along half the top edge. Minor. **New** (same code, new shape).
- Passes: the rim and dark line keep the ball readable on the playfield, on the inlane approach and in the chute (`play2`, `play5`, `play8`). The refit leaves the two sides mirrored and the chute, plunger tip and meter aligned, with nothing clipped by the narrower cabinet at any size tried.

### Pillar 3: Color (3/4)
- The unlit bar uses `SAVE_UNLIT` `#3c264d` (`palette.ts:96`). Against the dark navy around it I estimate about 1.3:1, and on the phone pictures it is a faint smudge (`phone-unlit.png`). A player cannot easily see where the save will be, or that it has been used rather than removed. Raise the unlit outline to about `#5a3a75`. **Older color**; the larger shape makes it more noticeable than the old ring.
- The fill shared with the bats, finding 1.
- Passes: the red drain line is still the only red element, violet is still used only by the save, and the ball colors come from `palette.ts`.

### Pillar 4: Typography (4/4)
- Nothing changed in the phase. HUD sizes are 12, 16 and 32 px at weights 400 and 700 (`index.html:159-219`).
- The score bar shows no clipping, overlap or wrapping at 320, 375, 768 and 812 px wide: score, "BALL 1 / 3", "Mute M", "PRESS ENTER TO START", "BALL SAVED" and the launch hint all fit on one line each. Longer strings ("GAME OVER · PRESS ENTER", large scores) were not captured.
- Smallest text is the 12 px muted label and hint; legible in the captures. **Older.**

### Pillar 5: Spacing (3/4)
- Finding 3 above.
- The gap between the resting bats and the top of the bar is about 7 px at 1440 x 900 and about 5 px at 375 px wide (`spec.ts:394-413`). The two read as nearly touching, and the halo closes the gap when lit. The position follows the physics (lowest playable ball), so treat it as a look at the glow radius, not at the geometry. **New.**
- During play the bar's status row stays empty (`play2.png`), about 27 px of blank panel. It is deliberate, to keep the table from moving (`index.html`, comment above the `data-hud="bar"` rules). **Older.**

### Pillar 6: Experience Design (3/4)
- The save's three states are distinct: unlit, armed (lit with halo) and firing (flourish), and "BALL SAVED" appears in the bar. The unlit state is weak (Pillar 3) and the firing state looks solid (finding 1).
- Portrait phones and desktop: the ball can be followed and the status changes are visible. Landscape phones: finding 3.
- Not verified: motion, flash timing, reduced motion, 144 Hz appearance. The captures are stills from headless Chrome.

## Registry Safety

Not applicable (no `components.json`).

## Files Audited

- `src/render/palette.ts`, `table-renderer.ts`, `static-layer.ts`, `lamps.ts`, `sprites.ts`, `view-transform.ts`
- `src/table/spec.ts`, `src/ui/hud.ts`, `index.html`, `src/sandbox/main.ts` (searched)
- `08-02-SUMMARY.md`, `08-09-SUMMARY.md`, `08-MEASUREMENTS.md`, `deferred-items.md`
- Screenshots in the session scratchpad (`bar/shots`, `uiaudit/out`)
