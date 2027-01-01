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

**The user keeps all seven looks** ("looks and feels ok", session 2 on 2026-12-25, 10 D-33). They were shown in pairs beside the game, on `look.html` of the play session. The answers under "Questions of the UI contract" are those of the executor of 10-12, who opened every picture, and not the user's.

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
| Bonus panel (`edb6c3c`), added in 10-14 | `bonus-six-rows` at 900x700 and 320x568 | 35 px left of the table's middle, and 4 px over the bar in the smallest window | In the middle of the table, and 8 px below the bar |

Notes on the pairs:

- The bonus panel is not one of the six changes of D-29 to D-32. Its "before" is not `823fa0b`, which has no tally with six rows, but `50780cb`, the commit before the panel was moved. The user never played that state. Made with `hud-widths.mjs --ref 50780cb --tag after --shots <folder outside the repo>` and copied under the name `before-`.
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
| Bonus panel | `index.html`, the rules `#sandbox[data-hud="bar"] .hud-bonus` and `#sandbox[data-hud="column"] .hud-bonus`; `src/sandbox/main.ts`, `applyView`, the three `setProperty` calls | No rule for the bar, and `left: min(0px, 100% - 288px - 16px)` in the column (`git show 50780cb:index.html`) | Moved clear of the bar, and centered on the table by `--table-width`, `--table-height` and `--bar-height` | `hud-layout.test.ts`, "moves down in a low window with a bar ..." and "is centered on the table in the column layout ..."; `apply-view.test.ts`, "tells the CSS of the bonus panel ..."; `hud-widths.mjs` |

## What a frame costs (UI contract, acceptance 26)

Measured on 2026-12-25 in headless Chrome 159.0.8154.113 on this computer: Intel Core i7-1260P, Intel Iris Xe Graphics (driver 32.0.101.7026), 32 GB, Windows 11 Pro, plugged in, power plan "Balanced". The limit is 0.5 ms (10 D-38).

```
node .planning/phases/10-missions-ranks/look/shots.mjs --ref WORK --pairs together,together-goals
node .planning/phases/10-missions-ranks/look/shots.mjs --ref WORK --pairs together,together-sweep
node .planning/phases/10-missions-ranks/look/shots.mjs --ref WORK --pairs together,together-every-lamp
node .planning/phases/10-missions-ranks/look/shots.mjs --ref WORK --pairs together,together
node .planning/phases/10-missions-ranks/look/shots.mjs --ref WORK --bench together
```

`together` is the busy moment of Phase 9: a cleared bank, the plate turning, the cup warning, a bumper hit, two bats, the save ring and a nudge. `together-goals` has both orbit goals lit besides. `together-sweep` has four lamps of the lap: chevrons 401 and 402, rollover 402 and the spinner's goal, all at full light. In the lap at most two are at full light at a time. The window is 1440 x 900.

median of the paired differences: 0.17 / 0.33 ms (goals, ratio 1 / 2), 0.34 / 0.42 ms (sweep, ratio 1 / 2)

The final code was measured twice with a load of 41 to 61 %, and this is the higher of the two. The other one gave 0.10 / 0.14 and 0.32 / 0.38. A third run of the sweep, with 88 % load, gave 0.61 / 0.43: see "What was too dear".

**The computer was not quiet.** An Android emulator and browser tests of another project ran on it for the whole afternoon. The runs waited for a moment with less load. The load during each comparison is given below. Under more load every number grows, the differences too, so these are upper bounds of what a quiet computer would show.

### All runs

Ten pairs for each comparison and pixel ratio. A run has 160 frames, each number is the median of a run in ms. The two runs of a pair take turns, 10 frames each.

**Goals, second measurement** (load 37 to 96 %, mean 61 %)

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together` | 7.52 | 7.52 | 7.54 | 7.41 | 7.88 | 9.68 | 8.68 | 8.90 | 7.73 | 6.80 | |
| 1 | `together-goals` | 7.84 | 7.66 | 7.54 | 7.24 | 8.38 | 9.86 | 8.83 | 9.14 | 7.97 | 6.84 | |
| 1 | difference | 0.31 | 0.14 | -0.00 | -0.18 | 0.50 | 0.19 | 0.15 | 0.25 | 0.24 | 0.04 | **0.17** |
| 2 | `together` | 11.50 | 7.85 | 12.59 | 11.07 | 9.59 | 8.29 | 8.31 | 7.22 | 8.70 | 8.02 | |
| 2 | `together-goals` | 12.02 | 8.27 | 13.18 | 11.61 | 9.54 | 8.37 | 8.61 | 7.58 | 8.59 | 8.20 | |
| 2 | difference | 0.52 | 0.42 | 0.59 | 0.53 | -0.05 | 0.07 | 0.30 | 0.36 | -0.11 | 0.18 | **0.33** |

**Sweep, second measurement** (load 32 to 73 %, mean 48 %)

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together` | 6.61 | 6.26 | 5.75 | 7.86 | 6.61 | 7.33 | 7.08 | 6.89 | 6.20 | 7.35 | |
| 1 | `together-sweep` | 6.77 | 6.35 | 6.09 | 8.10 | 7.06 | 7.80 | 7.50 | 7.26 | 6.55 | 7.49 | |
| 1 | difference | 0.16 | 0.09 | 0.33 | 0.24 | 0.44 | 0.47 | 0.42 | 0.37 | 0.35 | 0.14 | **0.34** |
| 2 | `together` | 8.15 | 8.50 | 8.41 | 10.10 | 11.16 | 8.20 | 8.29 | 8.27 | 8.09 | 8.06 | |
| 2 | `together-sweep` | 8.72 | 8.85 | 8.80 | 10.19 | 11.87 | 8.58 | 8.73 | 9.03 | 8.44 | 8.71 | |
| 2 | difference | 0.57 | 0.36 | 0.39 | 0.09 | 0.71 | 0.38 | 0.44 | 0.76 | 0.35 | 0.65 | **0.42** |

**Goals, first measurement** (load 36 to 81 %, mean 54 %)

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together` | 7.27 | 6.89 | 7.75 | 9.16 | 10.30 | 9.17 | 8.37 | 7.39 | 7.28 | 6.99 | |
| 1 | `together-goals` | 7.42 | 7.17 | 7.70 | 9.08 | 10.34 | 8.84 | 8.65 | 7.63 | 7.19 | 7.39 | |
| 1 | difference | 0.15 | 0.28 | -0.05 | -0.07 | 0.05 | -0.33 | 0.28 | 0.24 | -0.09 | 0.40 | **0.10** |
| 2 | `together` | 7.27 | 8.72 | 11.36 | 10.76 | 8.73 | 8.26 | 8.66 | 8.29 | 7.97 | 7.76 | |
| 2 | `together-goals` | 7.29 | 9.16 | 11.78 | 11.02 | 8.54 | 8.30 | 8.78 | 8.21 | 8.12 | 8.17 | |
| 2 | difference | 0.02 | 0.44 | 0.43 | 0.26 | -0.19 | 0.05 | 0.13 | -0.07 | 0.15 | 0.42 | **0.14** |

**Sweep, first measurement** (load 24 to 72 %, mean 41 %)

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together` | 6.03 | 5.56 | 5.48 | 5.59 | 5.76 | 5.73 | 5.50 | 5.71 | 4.11 | 5.95 | |
| 1 | `together-sweep` | 6.44 | 5.76 | 5.65 | 5.86 | 6.18 | 6.05 | 5.83 | 5.72 | 4.43 | 6.31 | |
| 1 | difference | 0.41 | 0.20 | 0.16 | 0.27 | 0.41 | 0.32 | 0.32 | 0.01 | 0.32 | 0.36 | **0.32** |
| 2 | `together` | 5.90 | 5.77 | 5.75 | 7.30 | 6.31 | 8.39 | 9.81 | 9.19 | 9.32 | 9.28 | |
| 2 | `together-sweep` | 6.03 | 6.03 | 6.20 | 7.27 | 6.52 | 9.20 | 10.12 | 9.88 | 9.79 | 9.84 | |
| 2 | difference | 0.13 | 0.26 | 0.45 | -0.03 | 0.21 | 0.81 | 0.31 | 0.69 | 0.47 | 0.56 | **0.38** |

### Two controls

| Comparison | Ratio 1 | Ratio 2 | Load, mean | What it says |
|---|---|---|---|---|
| `together` with itself | -0.05 | -0.06 | 50 % | Nothing is found where there is nothing |
| `together` with all 14 lamps that are dark in it | 0.84 | 0.70 | 37 % | A cost is found where there is one, about 0.06 ms for a lamp |

### What was too dear, and what was done

The first measurements were over the limit for the sweep. Two things were changed, and the pictures stay the same: with every lamp lit they are the same byte for byte at all three sizes, and in the middle of a fade a color differs by at most 2 of 255.

1. **The diamond of a goal lamp is baked on resize** (`fca7205`). A closed stroke was the dearest mark of a lamp. In a test page with 40 of each at once, on the loaded computer, one took 160 millionths of a second, a baked picture 32.
2. **All lenses are drawn first, then all glows, then all hot-spots** (`ab238cb`). Before, each lamp changed the compositing twice. In the same test page this saved about a quarter of lens and glow.

| Code | Sweep, ratio 1 / 2 | `together` alone, ratio 1 / 2 | Load, mean |
|---|---|---|---|
| Before | 0.61 / 0.62 | 8.2 / 12.2 | 92 % |
| Before | 0.59 / not usable: the graphics card kept every run at 11.8 | 6.6 / 11.8 | 46 % |
| Before | 0.39 / 0.78 | 8.4 / 9.9 | 58 % |
| Diamond baked | 0.39 / 0.43 | 5.4 / 6.4 | 35 % |
| Diamond baked | 0.73 / 0.48 | 9.3 / 10.3 | 75 % |
| Diamond baked | 0.62 / 0.48 | 7.1 / 10.6 | 65 % |
| Both | 0.61 / 0.43 | 12.7 / 15.4 | 88 % |
| **Both** | **0.32 / 0.38** | **5.7 / 7.8** | **40 %** |
| **Both** | **0.34 / 0.42** | **6.7 / 8.3** | **48 %** |

These are all sweep comparisons made with the present method. With 88 % load, where a frame takes more than twice as long, ratio 1 is still over the limit. The goals were never over it: 0.01 to 0.31 at ratio 1 and 0.11 to 0.40 at ratio 2 in the five measurements before the final code.

The first method ran the two scenes one after the other, as the plan describes. It could not answer: the medians of `together` alone jumped between 4 and 12 ms from run to run.

### The four numbers for Phase 11: only the medians can be used

600 frames of `together`, with the one pixel that is read back, as in Phase 9. Six runs with the final code, sorted by load:

| Load, mean | Ratio 1, median / 99th percentile | Ratio 2, median / 99th percentile | The reading alone, 99th percentile, ratio 1 / 2 |
|---|---|---|---|
| **27 %** | **3.98 / 11.29** | **4.42 / 11.62** | 9.89 / 10.00 |
| 31 % | 5.33 / 16.28 | 5.40 / 16.40 | 14.64 / 3.41 |
| 32 % | 4.55 / 14.98 | 5.70 / 16.44 | 12.55 / 16.80 |
| 49 % | 6.77 / 21.46 | 9.38 / 18.46 | 18.18 / 16.85 |
| 55 % | 8.45 / 21.76 | 9.51 / 20.76 | 12.65 / 12.44 |
| 60 % | 7.53 / 14.50 | 9.48 / 16.72 | 8.33 / 11.31 |

On a quiet computer Phase 9 had 3.82 / 6.37 and 5.09 / 8.04. The medians of the first row are close to that. **The 99th percentiles say nothing about the game here:** reading one pixel without drawing anything already took 3 to 18 ms at that share, and 3.3 in Phase 9. So whether a frame stays under 6.9 ms is not answered. Phase 11 should run `--bench together` again on a quiet computer before it changes anything. The pairs above do not have this problem, because both scenes meet the same load.
