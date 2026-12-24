# Look checks of Phase 9

Pictures are the table's canvas alone, drawn by the real renderer with `shots.mjs` from the scenes in `scenes.js`. `before` is `3d5e29a`, the build the user approved on 2026-12-24. `after` is the working tree of the plan that took the picture.

```
node .planning/phases/09-new-targets/look/shots.mjs --ref 3d5e29a --tag before --out .planning/phases/09-new-targets/look
node .planning/phases/09-new-targets/look/shots.mjs --ref WORK --tag after --out .planning/phases/09-new-targets/look
```

## Fixes from the Phase 8 look review (UI contract, acceptance 23)

Answered from the pictures by the executor of 09-03. **The user approved the old look and has not judged the new one.** That happens at the last play session (09-25).

Each name below stands for four pictures: `before-` and `after-`, at `1440x900` and `345x700`. `ui-05` also has `812x375`.

| Finding | Pictures | Question | Answer | What is seen |
|---|---|---|---|---|
| UI-01 | `ui-01` | 20 steps after a kick, is the bar's middle dark violet and clearly darker than the bats? | yes | A dark violet bar in a bright violet rim; its middle has a luminance of 0.09, the bats 0.44 (before: 0.82, brighter than the bats). |
| UI-02 | `ui-02` | Can the whole unlit outline be followed at 345 x 700, and can it not be mistaken for lit? | yes | A plain violet outline all the way round; the lit bar beside it (`ui-03`) is pink, glows and has a filled middle. |
| UI-03 | `ui-03` | Is there a dark gap between the glow and both bat tips? | yes, just at 345 x 700 | The glow stops short of both tips. The row between them has exactly the color of the unlit table: two pixels high at 1440 x 900, one pixel at 345 x 700. |
| UI-04 | `ui-04` (lit), `ui-02` (unlit) | Is there no white line on the lit or the unlit bar? | yes | The rim has one even color all the way round in both states. |
| UI-05 | `ui-05` | In a 812 x 375 window, can no star inside the cabinet be mistaken for the ball? | yes | The stars on the playfield are small gray dots and the ball is the only white disc. Outside the cabinet no pixel differs from before. |

`ui-03` and `ui-04` draw the same frame and are the same picture. They have two names because each finding has its own row at the play session.

## To take a fix back

By hand in the code of the day, not by reverting a commit: later plans changed the same files. `git show 3d5e29a:<file>` shows the old drawing.

| Finding | File and name | Old | New | Test that pins it |
|---|---|---|---|---|
| UI-01 | `src/render/table-renderer.ts`, `drawPost` and `POST_BODY_ALPHA`; `src/render/palette.ts`, `POST_BODY` | One fill of the bar with `POST_BODY = "#d0d6f9"` at the pose's alpha, then the `SAVE_LIT` rim at the same alpha | Two fills, `BG_BOTTOM` at the pose's alpha and `SAVE_LIT` at 0.35 of it, then the same rim. `POST_BODY` is gone | `table-renderer.test.ts`, "a post at age 0" and "a post at age 63", also "with no flourish"; `save-post.test.ts`, `drawnOutline` finds the bar by its fill color |
| UI-02 | `src/render/palette.ts`, `SAVE_UNLIT` | `#3c264d` | `#6b4590` | `static-layer.test.ts`, "the ball save's unlit bar can be seen" |
| UI-03 | `src/render/lamps.ts`, `SAVE_RING_HALO_M` | `0.13` | `0.08` | `lamps.test.ts`, "buildLampShapes adds one closed 48-point ..."; `save-post.test.ts`, "has a glow that ends at least 0.01 m below the tips" |
| UI-04 | `src/render/table-renderer.ts`, `drawLamps`, part 3; `src/render/static-layer.ts`, `drawUnlitLenses` and `traceStrokeRim` | Lit: a `LAMP_HOTSPOT` line 0.01 m wide at 0.8 of the level along the first quarter of the outline (`RING_HOTSPOT_SHARE = 0.25`), left tip to top middle. Unlit: a `LAMP_RIM` line 0.008 m wide over the upper left edges, the closing edge included | Neither on a closed stroke lens. This also covers the saucer's ring | `table-renderer.test.ts`, "the ring at level 1" and "with every lamp lit"; `static-layer.test.ts`, "strokes a closed ring that no element draws" |
| UI-05 | `src/render/static-layer.ts`, `drawBackground`, `STAR_INSIDE_ALPHA`, `STAR_INSIDE_BALL_SHARE` | Every star with its own alpha (0.35 to 1.0) and radius (0.5 to 1.6 device px) | Inside the cabinet alpha x 0.45 and radius at most 0.12 of the drawn ball's, never below 0.5 px | `static-layer.test.ts`, "bakeStatic stars, quiet inside the cabinet" |

## New parts (UI contract, acceptance 1 to 6)

Filled by 09-10, 09-15, 09-19 and 09-20. Answered by the executor of each plan, from the pictures. The user judges them at the last play session (09-25).

```
node .planning/phases/09-new-targets/look/shots.mjs --ref WORK --tag after --scenes spinner,lamps-orbits --out .planning/phases/09-new-targets/look
node .planning/phases/09-new-targets/look/shots.mjs --ref WORK --tag after --scenes bank-up,bank-middle-down,bank-middle-down-gray --out .planning/phases/09-new-targets/look
node .planning/phases/09-new-targets/look/shots.mjs --ref WORK --tag after --scenes saucer-empty,saucer-dark,saucer-held,saucer-warning --out .planning/phases/09-new-targets/look
```

`spinner` is the plate at rest with the bolt and the right orbit arrow lit, `lamps-orbits` has the left arrow lit too. Two more scenes are not in the folder and can be drawn the same way: `lamps-dark` (all three lamps off) and `orbit-award` (glint and motes 0.1 s after an orbit up the left lane).

`bank-up` has all three targets standing, `bank-middle-down` has 721 down between 720 and 722, with no ball near. `bank-middle-down-gray` is the same picture in grayscale. Not in the folder but drawn the same way: `bank-clear` (glints and motes 0.1 s after the bank was cleared) and `ball-lost` (the ring where ball search gave a ball up, after 0.05 s).

`saucer-empty` is the cup in play and `saucer-dark` the same with its lamp off, as after a tilt. `saucer-held` is 40 steps after a catch, with the ring at 0.3, and `saucer-warning` one step before the eject, with the glow at its largest. Of these the folder has 1440 x 900 and 345 x 700; the tool also draws 345 x 375. Not in the folder but drawn the same way: `saucer-catch` (the ring of a catch after 8 steps), `saucer-half` (the middle of the warning), `saucer-warning-calm` (with reduced motion: the glow stays small), `saucer-eject` (the sparks 6 steps after the eject), `saucer-tilted` (the ring gone dark after the eject of a tilted ball), `saucer-beside` and `saucer-above` (a ball over the edge of the hole that is not caught).

| No. | Pictures | Question | Answer | What is seen |
|---|---|---|---|---|
| 1 | `after-bank-up` at `1440x900`, `345x700` and `345x375` | Does the guide have the cabinet's color and line width and a faint fill, with no orange, lamp or gap to the wall? | yes | The cabinet's blue line runs down a slim wedge and closes at its lower end. It is as thin and as bright as the wall beside it, the fill between the two is a dim blue, and the wedge touches the wall over its whole height. The orange starts below it, with a dark row in between. |
| 2 | `after-bank-middle-down` at `1440x900`, `345x700` and `345x375` | With the middle target down, does the picture show two orange fronts and one black slot with a visible rim, also at 345 x 375? | yes | Two orange fronts and a black hole with a copper rim between them. At 345 x 375 a target is four pixels deep: the hole is two black pixels and one of rim, the fronts beside it are two bright pixels each. |
| 3 | `after-bank-middle-down-gray` at `1440x900` and `345x375` | In a grayscale version of picture 2, can the fallen target still be named? | yes | The middle one is a black gap, the other two are light. Their fronts have a gray value of 144 of 255 and their sides 72, the hole has 3. At 345 x 375 it is 137, 72 and 3. |
| 4 | `after-spinner`, `after-lamps-orbits`, each at `1440x900`, `345x700` and `345x375` | Do plate, bolt and right orbit arrow not touch each other? | yes, just at 345 x 375 | Dark playfield between plate and bolt and between bolt and arrow: three and five rows of pixels at 1440 x 900, two and three at 345 x 700. At 345 x 375 one row is left between the lit plate and the bolt, with a faint trace of the bolt's tip in it, and two between bolt and arrow. Their glows meet, their shapes do not. |
| 5 | | With all new lamps lit, does no glow reach a bat, a sling, the save bar or another lamp's lens? | | |
| 6 | `after-saucer-held`, `after-saucer-warning`, each at `1440x900` and `345x700` | Does a held ball sit centered in the cup with a dark gap all around it? | yes | A white ball in the middle of a black hole, with a black ring as wide as a third of its radius around it, then the blue lamp ring. The gap stays black when the ring is at its brightest, because the hole is drawn over the glow. At 345 x 700 and 345 x 375 it is there all the way round too. |
