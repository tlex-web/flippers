# Look checks of Phase 10

`before` is `823fa0b`, the last commit with code before this phase. `after` is the working tree of 10-12. Three tools take the pictures and the numbers, all with the real code in headless Chrome:

- `hud-widths.mjs --tag` takes whole pages: the real `index.html` with the HUD.
- `shots.mjs` takes the table's canvas alone, from the scenes in `scenes.js`, and times frames.
- `hud-widths.mjs` without `--tag` takes no picture. It measures 272 pages, see 10-12-SUMMARY.md.

```
node .planning/phases/10-missions-ranks/look/hud-widths.mjs --shots .planning/phases/10-missions-ranks/look --tag before --ref 823fa0b
node .planning/phases/10-missions-ranks/look/hud-widths.mjs --shots .planning/phases/10-missions-ranks/look --tag after
node .planning/phases/10-missions-ranks/look/shots.mjs --ref 823fa0b --tag before --out .planning/phases/10-missions-ranks/look
node .planning/phases/10-missions-ranks/look/shots.mjs --ref WORK --tag after --out .planning/phases/10-missions-ranks/look
node .planning/phases/10-missions-ranks/look/shots.mjs --ref WORK --tag after --scenes goals-all,goal-bumpers,goal-spinner,goal-bank,goal-left-orbit,goal-right-orbit,goal-saucer,catch-with-goal,sweep-27,sweep-39,sweep-75,sweep-99 --out .planning/phases/10-missions-ranks/look
node .planning/phases/10-missions-ranks/look/shots.mjs --ref WORK --tag after --scenes lamps-all --vision protanopia,deuteranopia,tritanopia --out .planning/phases/10-missions-ranks/look
```

**The user has not judged these pictures.** The answers below are those of the executor of 10-12, who opened every picture. The user compares the pairs at the last play session (10 D-33, plan 10-14).

## The pairs

Names are `<before|after>-<id>-<what>-<width>x<height>.png`.

| Finding | Pictures | What was wrong | What is seen now |
|---|---|---|---|
| IN-01 | `in-01-game-over` at 320x568 and 375x812 | High score and `MUTED` run out of the bar on the right, and the page scrolls | Everything stands inside the bar, `[M] MUTED` at its right edge. No scroll bars |
| UI-06 | `ui-06-mission` at 812x375 | A bar on top with a lot of empty space, and a small table under it | A column beside the table. The table has the full height, 192 x 362 px where it was 134 x 254 |
| UI-07 | `ui-07-readout` at 1440x900 | `FPS`, `PHYS` and `KE` at the lower left | The corner is empty |
| UI-08 | `ui-08-3-steps`, `ui-08-8-steps`, `ui-08-14-steps` at 1440x900 and 345x700 | After 3 and 8 steps the ring lies on the cup's own blue ring and cannot be told from it | A light blue ring outside the cup's ring, at a distance that grows. After 14 steps it is faint, because it fades |
| UI-09 | `ui-09-rest`, `ui-09-turning`, `ui-09-lit-rest`, `ui-09-lit-turning` at 1440x900 and 345x700, with reduced motion | `lit-rest` and `lit-turning` are the same picture, byte for byte | The turning one has a copper line around the teal one. The other three are unchanged, byte for byte |
| Bar becomes column | `window-900x700-mission` | A bar over the whole width | A column at the left, and a larger table |

Notes on the pairs:

- Window, moment and texts are the same in both pictures of a pair. The old page has no place for rank, best rank and mission, so there they are missing, not left out.
- The page is the real one, but its texts are written by the tool and no game runs. So the table behind the HUD shows the lap of the attract mode, not the blinking goal of the mission.
- The high score glows after a new best. That glow pulses for 2 s by the browser's clock, so `in-01` can differ a little from one run to the next. All other pictures came out the same byte for byte in two runs.

## Questions of the UI contract

`goals-all` and `lamps-all` are scenes, not states of the game. A game shows one goal at a time, and during the lap after a mission two or three. A goal lamp that is not lit is not drawn (the user's word at session 1), so there is no dark one to compare with.

| No. | Pictures | Question | Answer | What is seen |
|---|---|---|---|---|
| 5 | `after-ui-06-mission-812x375`; the ball in `after-goal-saucer-812x375` | At 812x375, is the ball at least 10 px across, and does the column stand beside the table, not above it? | yes | The column stands at the left, the table right of it over the full height. The ball is 10.6 px across (computed from the scale), before it was 7.5. |
| 11 | `after-bonus-six-rows` at 320x568, 812x375 and 900x700 | Do six rows, `DAWNWARDEN × 5` and TOTAL 1,234,000 fit? | yes | All rows, the rank row and the total stand inside the frame at all three sizes. At 320x568 the panel begins 8 px below the bar. At 900x700 it is centered on the table. At 812x375 the table is narrower than the panel, which begins at the table's left edge and ends over the empty space at the right. |
| 14 | `after-goal-bumpers`, `-spinner`, `-bank`, `-left-orbit`, `-right-orbit`, `-saucer`, each at 1440x900 and 812x375; `after-goals-all-345x700` | Can a lit goal lamp not be mistaken for the ball beside it, and at 345x700, can the left orbit's and the bank's lamp be told apart? | yes, just at 812x375 | At 1440x900 a bright white diamond frame with a gray inside, beside a smooth gray disc. At 812x375 lamp and ball are nearly the same size (13 x 15 and 11 px) and both are light: the points at top and bottom, the gray inside and the glow tell the lamp from the ball, which has a dark edge. In play the lamp also blinks and stands still. At 345x700 the green arrow stands between the two lamps on the left. |
| 15 | `after-lamps-all` with `-protanopia`, `-deuteranopia` and `-tritanopia` at 1440x900, 345x700 and 812x375 | Does a lit goal lamp differ from every other lit lamp by its shape? | yes | The hollow diamond is the only one of its shape. With protanopia and deuteranopia the arrows of the inlanes and the bolt are nearly as white as it is, but they are a filled arrow and a filled bolt. With tritanopia the top lanes and chevrons turn pale, and they are lines and chevrons. |
| 16 | `after-goals-all` and `after-lamps-all` at 1440x900, 345x700 and 812x375 | With all goal lamps lit, does no glow reach another lamp's lens, a bat or a sling? | yes | Each glow is a thin light edge around its diamond with dark playfield behind it, and the dark lenses beside the goals in `goals-all` look as they do without them. The distances are computed for every lamp by `save-post.test.ts`, "acceptance 5: with all new lamps lit no glow reaches ...": the glow of a goal ends at least 0.047 m (6 px at 1440x900) before any lens, 0.62 m before a sling and 0.89 m before a bat. |
| 23 | All pairs of the table above | Does every pair show its "after"? | yes | See the last column of that table. |

More pictures, without a question of the contract:

- `after-sweep-27`, `-39`, `-75` and `-99`: the four steps of the lap with the most light, by the sum over all lamps of level x area of the glow. Two lamps are at full light and two fade or come up, beside the ring of the saucer, which is lit in play anyway. They stand together in one part of the table, and it is clear where the lap is.
- `after-catch-with-goal`: 8 steps after a catch as in a game. The saucer's goal goes out above the ring, and the goal of the mission is already lit.

## To take a fix back

By hand in the code of the day, not by reverting a commit: later plans may have changed the same files. `git show 823fa0b:<file>` shows the old state. The column of tests says what has to change with it.

| Finding | File and name | Old | New | Test that pins it |
|---|---|---|---|---|
| IN-01 | `index.html`, the rules of the bar | Three rows, `"label aux" "score mute" "status status"`, score at 32px, and the word `Mute` always there | Four rows with rank and mission line over the full width, score at 28px, and `Mute` dropped while `MUTED` shows | `hud-layout.test.ts`, "06.4 IN-01: bar and column drop the word Mute ..." and "sets the score at 28 px in the bar ..."; `hud-widths.mjs` |
| UI-06 | `src/render/view-transform.ts`, `sideHudFits` and `barOrColumn`; `applyView` in `src/sandbox/main.ts`; `index.html`, the rules of `data-hud="column"` | Side panel by its width alone (`sideHudClears`), otherwise always the bar | Side panel by width and height, otherwise bar or column, whichever leaves the larger table. To have only the bar again, let `barOrColumn` always return it | `view-transform.test.ts`, "UI-06: at 812x375 ..." and "gives the larger table to the player ..."; `apply-view.test.ts`, "asks for the side panel by both its edges ..."; `hud-layout.test.ts`, "index.html HUD column" |
| UI-07 | `index.html`, `#hud-diag`; `src/sandbox/main.ts`, the debug branch | No `hidden` in the markup, so it shows on every page with a side panel | `hidden` in the markup, and `?debug=1` removes it | `apply-view.test.ts`, "UI acceptance 24: ..." |
| UI-08 | `src/render/effects.ts`, `SAUCER_CATCH_RING_M`; `src/render/table-renderer.ts`, `drawParticles`; `src/render/palette.ts`, `SAUCER_WAVE` | `1.3 * BALL_RADIUS_M`, drawn in `SAUCER_LIT` `#1f6bff` | `1.8 * BALL_RADIUS_M`, drawn in `SAUCER_WAVE` `#8fb8ff` | `particles.test.ts`, "a catch in the saucer leaves one ring ..."; `table-renderer.test.ts`, "the ring of a catch grows from 0.18 to 0.36 m ..."; `save-post.test.ts`, "the ring of a catch"; `palette.test.ts` |
| UI-09 | `src/render/table-renderer.ts`, `drawSpinner`, `tracePlate` and `PLATE_TURNING_GROW_M` | `edge = spinning * (1 - lit)`, both outlines on one path | `edge = spinning`, and the copper path is `0.02 * lit` m larger on every side | `table-renderer.test.ts`, "10 D-32: with reduced motion a lit plate that spins ..." |
