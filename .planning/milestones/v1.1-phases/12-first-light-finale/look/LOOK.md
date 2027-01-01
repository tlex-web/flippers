# Look checks of Phase 12

`shots.mjs` takes the table's canvas from the scenes in `scenes.js`, with the real renderer in headless Chrome. Both files come from Phase 11 and still hold its scenes. The old ones stay where they are. `hud-widths.mjs` measures the texts of the HUD (12-02).

## Payoff of a jackpot (12-03, D-29)

```
node .planning/phases/12-first-light-finale/look/shots.mjs --ref 596724a --tag after --scenes payoff-saucer,payoff-left-orbit,payoff-right-orbit,payoff-target-720,payoff-target-721,payoff-target-722 --out <folder>
node .planning/phases/12-first-light-finale/look/shots.mjs --ref 596724a --tag after --scenes jackpot-paid-4,jackpot-paid-12,jackpot-paid-24 --out <folder>
node .planning/phases/12-first-light-finale/look/shots.mjs --ref 9fde6bc --tag before --scenes jackpot-paid-4,jackpot-paid-12,jackpot-paid-24 --out <folder>
```

The six places at 812x375, 24 steps after the payoff (12-UI-SPEC acceptance 16):

| No. | Place | Ring seen, at least 1 px wide, contrast at least 3? | Width in px | Contrast | What is seen |
|---|---|---|---|---|---|
| 16 | saucer | yes | 1.4 | 4.6 | A closed, light pink ring around the cup that crosses the six rays near their outer ends. The ball in the cup lies free in its dark hole |
| 16 | left-orbit | yes | 1.5 | 4.6 | A closed ring around the arrow, which stays clear in its middle. On the left it touches the end of the guide wall |
| 16 | right-orbit | yes | 1.4 | 4.7 | A closed ring around the arrow, clear of the wall of the chute. It crosses the tip of the dark bolt above it |
| 16 | target-720 | yes | 1.4 | 4.7 | An arc from the bank into the table, cut off by the edge of the picture. It crosses the head of the left arrow, which can still be read |
| 16 | target-721 | yes | 1.4 | 4.8 | The same one slot lower. It crosses the foot of the left arrow |
| 16 | target-722 | yes | 1.3 | 4.8 | The same at the lowest slot, below the arrow and beside the motes of the cleared bank |

**The ball in the cup is not covered** at steps 4, 12 and 24, at 1440x900 and 812x375. At its smallest the ring is about three times as far from the middle as the edge of the ball, and no spark starts over the cup.

How it is measured, in the pixels of the picture (`measureRing()` in `scenes.js`): the ring is crossed along 360 directions. The contrast is the WCAG ratio of its brightest place to the table 1 to 3 px beside it, and the width is that of what is brighter than half way between the two. So the width is mostly that of the white core. The whole stroke is 1.8 px wide. The table has the median of all directions inside the canvas.

- **The contrast is below 3 where something bright lies beside the ring.** At the cup that is 12 % of the ring: at the six rays, and at the other ball, which this scene hangs at the end of one. Elsewhere it is at most 5 %: at the guide, the wall, the bank, the arrow and the bolt.
- The contract has 6.0 for the cup at this step, from a trial before the build. Here it is 4.6. The step of the payoff counts as well, so the ring is drawn at age 25 of 48, and the two ways of measuring may differ. Both are over 3.
- The sparks are nearly gone at step 24. They show at steps 4 and 12, between the rays.
- Before First Light no rule pays a jackpot at an orbit or a target. Those five scenes play a real Double Dawn and tell the effects of the payoff themselves. Targets 720 and 721 have fallen before, for the lock, so their own flash is missing. 12-14 looks at the whole table lit.

The ring of the cup in numbers, contrast / width in px of the ring at its own place, in a real Double Dawn:

| Steps after the payoff | 812x375 before | 812x375 after | 1440x900 before | 1440x900 after |
|---|---|---|---|---|
| 4 | 2.1 / 1.3 | 13.3 / 1.7 | 3.4 / 2.0 | 15.8 / 3.1 |
| 12 | 1.2 / 1.4 | 9.7 / 1.6 | 1.4 / 1.6 | 15.5 / 2.4 |
| 24 | no ring left | 4.6 / 1.4 | no ring left | 8.7 / 1.9 |

The executor of 12-03 opened all 24 pictures: the 12 of 812x375 whole, and the area of the payoff in all of them enlarged 2 to 7 times. The user has not seen them yet.

### Pictures for the play session

| Moment | Before | After |
|---|---|---|
| A jackpot 4 steps ago | `before-jackpot-paid-4-1440x900.png`, `before-jackpot-paid-4-812x375.png` | `after-jackpot-paid-4-1440x900.png`, `after-jackpot-paid-4-812x375.png` |
| 12 steps ago | `before-jackpot-paid-12-1440x900.png`, `before-jackpot-paid-12-812x375.png` | `after-jackpot-paid-12-1440x900.png`, `after-jackpot-paid-12-812x375.png` |
| 24 steps ago | `before-jackpot-paid-24-1440x900.png`, `before-jackpot-paid-24-812x375.png` | `after-jackpot-paid-24-1440x900.png`, `after-jackpot-paid-24-812x375.png` |

"Before" is `9fde6bc`, the last code before this phase.

## The looks of First Light (12-14)

```
S=.planning/phases/12-first-light-finale/look/shots.mjs
node $S --ref HEAD --tag new --out <folder> --scenes first-light-blinks,first-light-blinks-lock-lit,first-light-waits,first-light-all,lamps-all-stars --vision protanopia,deuteranopia,tritanopia
node $S --ref HEAD --tag new --out <folder> --scenes first-light-blinks-one-of-two,first-light-held,first-light-start-28,first-light-start-60,first-light-start-92,first-light-start-108,first-light-stars,first-light-paid-target,first-light-paid-orbit
node $S --ref HEAD --tag new --out <folder> --scenes first-light-end-8,first-light-end-24,first-light-end-48,first-light-end-72,first-light-after,lamps-all
```

Drawn on 2026-12-31 from `60f8177`. Each scene but the two of `lamps-all` plays a game with the real rules, lamps and effects up to the named moment. The rank comes from `ranks.promote()` and not from played missions, and the balls are hung in their places. Every jackpot in these pictures is paid by the rules.

The executor of 12-14 opened all 60 pictures without simulated vision: 20 scenes at 1440x900, 812x375 and 345x700, the small ones enlarged twice. Of those with simulated vision the 15 at 812x375 were opened, whole or with the area around the cup enlarged 5 times. The larger ones with simulated vision were not opened. The user has seen none of them.

### Questions of the UI contract

"Told apart" means: the star cannot be mistaken for the ball, a diamond, a sun or a ray.

| No. | Pictures | Question | Answer | What is seen |
|---|---|---|---|---|
| 12 | `new-first-light-blinks-1440x900` | Lit star beside a ball: told apart? | yes | A full five-pointed star, more yellow than gold, beside a round gray-white ball with a white rim |
| 12 | `new-first-light-blinks-345x700` | The same | yes | As at the large size, only smaller |
| 12 | `new-first-light-blinks-812x375` | The same | yes | 14 px wide with five clear points. It is the brightest mark of the picture |
| 12 | `new-first-light-waits-1440x900` | Star at 0.4 beside a ball and the rays: told apart, and 0.4 told from lit? | yes | A brown, see-through star with a faint glow. The rays are lines and brighter than it. Nobody would take it for lit |
| 12 | `new-first-light-waits-345x700` | The same | yes | The same as at the large size |
| 12 | `new-first-light-waits-812x375` | The same | yes | Shape and level can be told, but it is weak: a small brown star between six brighter rays, easy to miss for somebody who does not look for it. The lit one has three times its brightness |
| 12 | `new-first-light-blinks-lock-lit` at the three sizes | Lit star under two suns at 0.4: told apart? | yes | The star is clear. The suns are dim half discs with bars. At 812x375 they are hardly more than two purple spots, so there the lit lock says little |
| 12 | `new-first-light-blinks-one-of-two` at the three sizes | Lit star under one sun and its shadow: told apart? | yes | A bright sun at the left and a dark one at the right, the star between them. At 812x375 the dark one is barely there, as in Phase 11 |
| 12 | `new-first-light-held` at the three sizes | Ball in the cup, star steady above it, second ball on the plunger: told apart? | yes | The star is the only lit mark but for the save ring. The ring of the cup is dimmed |
| 12 | `new-first-light-start-28`, `-60`, `-92` and `-108` at the three sizes | Does the light come on in order, and is each star told apart while it does? | yes | At 28 four marks at the left and the star at the cup, at 60 the left half, at 92 also the top and the right star, at 108 everything with the rays. At 92 and 108 a ball lies right below the star of the right orbit |
| 12 | `new-first-light-all` at the three sizes | Whole table lit, one ball beside the star of the bank and one between the bumpers: told apart? | yes | The four stars stand out before chevrons and rollovers. Star, arrow and star at the left orbit form a column, and each keeps its shape |
| 12 | `new-first-light-stars` at the three sizes | A ball beside each of the four stars: told apart? | yes | At no place do ball and star look alike. At 812x375 they almost touch and stay two shapes |
| 12 | `new-first-light-paid-target` at the three sizes | A jackpot 24 steps ago at the middle target: does the star keep its shape under the ring? | yes | The star of the bank lies in the middle of the ring, which is thin and pink |
| 12 | `new-first-light-paid-orbit` at the three sizes | The same at the left orbit? | yes | The ring goes around the arrow and cuts the upper point of the star of the bank, which can still be read |
| 12 | `new-first-light-end-8`, `-24`, `-48` and `-72` at the three sizes | Do stars and rays go first, and the rest in turn? | yes | At 8 stars and rays are half gone. For these few steps they look like stars that wait. At 24 none is left, at 48 only the left of the top is lit, at 72 only the arrows and a last trace of the left inlane |
| 12 | `new-first-light-after` at the three sizes | Double Dawn right after it: no star, no ray, and the arrows blink? | yes | Only both green arrows are lit, and the ring of the cup |
| 12 | `new-lamps-all-stars` beside `new-lamps-all` at the three sizes | Stars and diamonds in one picture: told apart? | yes | The star is full and yellow, the diamond an open white frame with a dark middle. No game shows this many marks at once |
| 13 | `new-first-light-blinks-protanopia`, `-deuteranopia` and `-tritanopia` at 812x375 | Lit star beside a ball, by shape? | yes | Yellow in the first two. With tritanopia it is nearly as white as the ball, with a pink edge, and only the five points tell them apart. They do |
| 13 | `new-first-light-waits-protanopia`, `-deuteranopia` and `-tritanopia` at 812x375 | Star at 0.4 beside ball and rays, by shape, and told from lit? | yes | Olive in the first two, beside gray rays. With tritanopia it is dull red beside red rays, the closest case of all: shape alone tells them apart, and it is as easy to miss as with normal vision |
| 13 | `new-first-light-blinks-lock-lit-protanopia`, `-deuteranopia` and `-tritanopia` at 812x375 | Star beside suns at 0.4, by shape? | yes | The star is bright and pointed. The suns are gray or dull red, round and striped, and faintest with protanopia |
| 13 | `new-first-light-all-protanopia`, `-deuteranopia` and `-tritanopia` at 812x375 | Whole table lit, by shape? | yes | With protanopia and deuteranopia stars, arrows, chevrons and rollovers are all yellow, and only their shape says which is which. The stars are the fullest of them |
| 13 | `new-lamps-all-stars-protanopia`, `-deuteranopia` and `-tritanopia` at 812x375 | Star, diamond, sun and ray in one picture, by shape? | yes | With tritanopia star and diamond are both nearly white. The one is full and pointed, the other hollow |

**The star that waits, in numbers.** 812x375, mean relative luminance of a small disc in the middle of each mark, and WCAG ratios:

| | Star at 0.4 | Lit star | Ray | Ball | Star at 0.4 to the table | Lit star to star at 0.4 | Ray to star at 0.4 | Sun at 0.4 to the table |
|---|---|---|---|---|---|---|---|---|
| Normal vision | 0.28 | 0.93 | 0.39 | 0.72 | 5.0 | 3.0 | 1.3 | 3.1 |
| Protanopia | 0.25 | 0.86 | 0.34 | 0.72 | 4.4 | 3.0 | 1.3 | 2.6 |
| Deuteranopia | 0.30 | 0.90 | 0.43 | 0.71 | 5.4 | 2.7 | 1.4 | 3.5 |
| Tritanopia | 0.28 | 0.88 | 0.37 | 0.72 | 4.9 | 2.8 | 1.3 | 3.1 |

So it stands out from the table by more than 3, and from the lit star by nearly 3 or more. What makes it easy to miss is the six brighter rays around it. That is what the contract wants there: the jackpot comes first, and the star has to wait. **Nothing was changed in `src`.** Whether a player understands the dim star is a question for the play session.

**The ring of a jackpot on the lit table** (acceptance 16, open since 12-03), 24 steps after it, median width and contrast:

| Shot | 1440x900 | 345x700 | 812x375 | Contrast of at least 3 at 812x375 |
|---|---|---|---|---|
| target 721 | 1.9 px, 7.9 | 1.6 px, 6.5 | 1.4 px, 4.3 | on 88 % of the ring |
| left orbit | 1.8 px, 8.1 | 1.6 px, 6.8 | 1.4 px, 4.2 | on 81 % of the ring |

It falls below 3 where it crosses the lit arrow or the star of the bank and where it touches the bank and the end of the guide. It still reads as a closed ring.

A still does not show the blink, the way the light travels, or how both balls are followed at speed.

### Pictures for the play session

| Moment | Before | After |
|---|---|---|
| The star blinks: a catch starts First Light | | `new-first-light-blinks-1440x900.png`, `new-first-light-blinks-812x375.png` |
| The star waits in Double Dawn | | `new-first-light-waits-1440x900.png`, `new-first-light-waits-812x375.png` |
| The start after 28, 60 and 108 steps | | `new-first-light-start-28-1440x900.png`, `new-first-light-start-60-1440x900.png`, `new-first-light-start-108-1440x900.png` |
| The whole table lit | | `new-first-light-all-1440x900.png` |
| Status line in Double Dawn while a mission runs, jackpot lit | `before-status-line-mission.png` | `after-status-line-mission-jackpot-lit.png` |
| The same, jackpot unlit | `before-status-line-mission.png` | `after-status-line-mission-jackpot-unlit.png` |

- "Before" is `9fde6bc`: the line under the mission stays empty. Its panel is the same in both cases, pixel by pixel.
- The status lines are the HUD panel out of the pages that `hud-widths.mjs --ref <commit> --only 1440x900 --shots <folder>` writes, states `jackpot-lit-lasting-mission` and `shoot-an-orbit-mission`, with the longest texts. On `9fde6bc` that run ends with exit 1, because it misses the new texts. The table behind the panel is not in the picture: it shows the lights of the attract mode.
- All these files hold the pixels of the tool, packed again without loss to about half their size.
- The pictures of a paid jackpot, before and after, are listed under 12-03 above.

## What the light of First Light costs (12-14, 12 D-38)

Measured on 2026-12-31 from 10:30 to 10:44 in headless Chrome 159.0.8154.113 on the computer of Phases 9 to 11 (Intel Core i7-1260P, Intel Iris Xe Graphics). The window is 1440 x 900, the code that of `677e2dc`.

```
node .planning/phases/12-first-light-finale/look/shots.mjs --ref HEAD --pairs first-light-played-plain,first-light-played
node .planning/phases/12-first-light-finale/look/shots.mjs --ref HEAD --pairs together-jackpot-before,together-jackpot
node .planning/phases/12-first-light-finale/look/shots.mjs --ref HEAD --bench first-light-busiest,multiball-busiest,first-light-played
```

Paired cost of the light at ratio 1 / 2: 0.96 / 1.09 ms, load 43 %
Paired cost of the payoff at ratio 1 / 2: 0.16 / 0.17 ms, load 32 %

**Other programs were running, so only the differences count.** Both scenes of a pair meet the same load, block by block. A single time under load says nothing about a limit, and none is judged here. The quiet measurement is that of 12-17.

- **The light of First Light costs about 1 ms** in a moment of a real game: ten more lamps, of which four are the stars. At each ratio of both runs at least nine of the ten differences are above 0. It is under the 3 ms from which 12-14 had to look for a cheaper picture, so none was looked for.
- **The bigger payoff costs 0.2 to 0.4 ms** three steps after a jackpot. All four medians of the two runs are above 0. Its ring also lives 24 steps longer than the old one, so between steps 24 and 48 its whole cost is new. That part was not measured.
- **Which run stands in the lines:** of each comparison the one with the lower load. The load of a run is the highest of its three values, rounded up.

### The scenes

| Scene | What it is |
|---|---|
| `first-light-played` | The fullest step of First Light in the games 1 to 20 of the aiming player from Dawnwarden, with both balls within 0.5 m of a bumper. In this Chrome that is step 3799 of game 3: 91 live particles, two bumpers just hit, 20 lamps lit |
| `first-light-played-plain` | The same step with the lamps of a Double Dawn, without what D-21 adds: 10 lamps lit |
| `first-light-busiest` | An upper bound: both balls at the bumpers, all three just hit, two jackpots just paid at the saucer and the left orbit, all 26 lamps at full level, both bats up and 160 live particles. It throws when the pool is not full. No game lights star and diamond at one place, or suns and rays together |
| `multiball-busiest` | As in Phase 11: one jackpot at the saucer, the 22 lamps of then, 160 particles. Only the payoff is that of today |
| `together-jackpot` | The busy moment of Phase 9 with a jackpot paid at the saucer three steps ago |
| `together-jackpot-before` | The same with the payoff of `9fde6bc`. Its picture is that of `together-jackpot` drawn from `9fde6bc`, pixel by pixel |

The game of a seed is not the same in Chrome and in Node: `sin`, `cos`, `atan2`, `log`, `exp` and `tan` differ in their last digits between Chrome 159 and Node 26. So the scene looks for its step in the browser itself and prints it, and another version of Chrome can find another one.

### A bench that waits for a quiet moment

```
node .planning/phases/12-first-light-finale/look/shots.mjs --ref HEAD --wait 60 --bench first-light-busiest,multiball-busiest,first-light-played
```

It first asks the page whether it has these scenes. Then it looks at the load every 5 seconds, and when six looks in a row were below 10 % it measures all scenes at once, each in a browser of its own with its three loads. Without such a moment it ends with exit 3 and measures nothing. On this computer `--wait 0` said at 32.8 % load: `no quiet moment in 0 minutes`, exit 3.

### All runs

**Taken under load, so none of these times is a result.** They show that the three scenes work. 600 frames for each number, median / 99th percentile in ms:

| Scene | Load before / during (range) / after | Ratio 1 | Ratio 2 | Reading one pixel alone, ratio 1 | The same, ratio 2 |
|---|---|---|---|---|---|
| `first-light-busiest` | 27.6 / 27.2 % (18 to 53) / 29.1 | 11.85 / 15.73 | 14.24 / 18.51 | 2.34 / 4.79 | 2.25 / 5.18 |
| `multiball-busiest` | 33.6 / 28.0 % (14 to 54) / 18.6 | 11.76 / 16.07 | 13.69 / 18.78 | 2.50 / 9.81 | 2.43 / 5.91 |
| `first-light-played` | 18.1 / 33.7 % (13 to 60) / 19.8 | 9.07 / 13.07 | 10.00 / 32.09 | 2.21 / 4.64 | 2.21 / 5.97 |

Light, load 23.1 % before, 31.8 % during (12 to 70), 42.9 % after:

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `first-light-played-plain` | 8.43 | 8.25 | 8.29 | 8.28 | 8.23 | 7.94 | 8.04 | 7.39 | 7.12 | 8.85 | |
| 1 | `first-light-played` | 9.28 | 9.19 | 9.22 | 9.29 | 9.27 | 8.99 | 8.70 | 8.53 | 7.54 | 9.83 | |
| 1 | difference | 0.85 | 0.94 | 0.92 | 1.01 | 1.05 | 1.05 | 0.66 | 1.14 | 0.42 | 0.98 | **0.96** |
| 2 | `first-light-played-plain` | 9.46 | 9.51 | 9.68 | 9.83 | 12.46 | 17.56 | 16.12 | 9.79 | 12.52 | 9.53 | |
| 2 | `first-light-played` | 10.56 | 10.39 | 10.36 | 10.94 | 14.42 | 17.45 | 18.05 | 10.86 | 13.98 | 10.46 | |
| 2 | difference | 1.11 | 0.89 | 0.69 | 1.11 | 1.96 | -0.10 | 1.93 | 1.07 | 1.46 | 0.92 | **1.09** |

Light again, load 58.5 % before, 38.4 % during (11 to 70), 23.8 % after:

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `first-light-played-plain` | 8.55 | 8.58 | 10.10 | 8.55 | 8.92 | 8.75 | 8.58 | 7.89 | 8.67 | 8.43 | |
| 1 | `first-light-played` | 9.51 | 9.46 | 10.45 | 9.56 | 9.71 | 9.56 | 9.12 | 8.81 | 9.51 | 9.42 | |
| 1 | difference | 0.96 | 0.89 | 0.35 | 1.01 | 0.79 | 0.81 | 0.54 | 0.92 | 0.85 | 0.99 | **0.87** |
| 2 | `first-light-played-plain` | 9.94 | 9.87 | 9.89 | 9.50 | 9.97 | 14.56 | 24.77 | 11.24 | 9.28 | 9.54 | |
| 2 | `first-light-played` | 10.96 | 10.75 | 10.90 | 10.53 | 11.33 | 14.90 | 24.03 | 12.82 | 10.21 | 10.42 | |
| 2 | difference | 1.02 | 0.88 | 1.02 | 1.03 | 1.37 | 0.35 | -0.74 | 1.58 | 0.93 | 0.88 | **0.97** |

Payoff, load 37.2 % before, 36.4 % during (13 to 80), 16.8 % after:

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together-jackpot-before` | 8.78 | 7.81 | 16.05 | 8.69 | 9.42 | 9.35 | 8.82 | 8.90 | 8.64 | 8.67 | |
| 1 | `together-jackpot` | 8.66 | 7.89 | 17.54 | 9.10 | 9.98 | 9.64 | 9.88 | 9.18 | 8.78 | 9.07 | |
| 1 | difference | -0.13 | 0.08 | 1.49 | 0.40 | 0.56 | 0.29 | 1.06 | 0.28 | 0.13 | 0.40 | **0.35** |
| 2 | `together-jackpot-before` | 10.24 | 11.17 | 10.13 | 10.05 | 9.99 | 9.84 | 9.82 | 10.35 | 10.18 | 9.89 | |
| 2 | `together-jackpot` | 10.06 | 12.16 | 10.36 | 10.14 | 10.28 | 10.03 | 10.02 | 10.40 | 10.33 | 9.88 | |
| 2 | difference | -0.18 | 0.99 | 0.23 | 0.09 | 0.28 | 0.19 | 0.20 | 0.05 | 0.16 | -0.02 | **0.17** |

Payoff again, load 28.9 % before, 31.4 % during (15 to 65), 22.0 % after:

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together-jackpot-before` | 7.91 | 6.95 | 7.09 | 7.25 | 8.21 | 8.02 | 7.38 | 6.96 | 6.95 | 8.16 | |
| 1 | `together-jackpot` | 7.83 | 7.24 | 7.27 | 7.41 | 8.22 | 8.12 | 7.52 | 7.21 | 7.20 | 8.39 | |
| 1 | difference | -0.08 | 0.29 | 0.17 | 0.16 | 0.01 | 0.10 | 0.14 | 0.25 | 0.25 | 0.23 | **0.16** |
| 2 | `together-jackpot-before` | 9.69 | 9.06 | 8.78 | 8.34 | 8.60 | 9.26 | 8.54 | 9.21 | 9.90 | 9.73 | |
| 2 | `together-jackpot` | 9.83 | 9.21 | 8.95 | 8.23 | 8.77 | 9.22 | 9.04 | 9.55 | 10.07 | 10.10 | |
| 2 | difference | 0.14 | 0.15 | 0.17 | -0.11 | 0.17 | -0.04 | 0.50 | 0.34 | 0.17 | 0.38 | **0.17** |

## The busiest moments (12-17, D-38)

Measured on 2026-12-31 from 12:57 to 14:01 in headless Chrome 159.0.8154.113 on the computer of Phases 9 to 11: Intel Core i7-1260P, Intel Iris Xe Graphics, Windows 11 Pro, power plan "Balanced", plugged in. The window is 1440 x 900, the code that of `e4d9f5b`.

```
node .planning/milestones/v1.1-phases/12-first-light-finale/look/shots.mjs --ref HEAD --wait 60 --bench first-light-busiest,multiball-busiest,first-light-played
node .planning/milestones/v1.1-phases/12-first-light-finale/look/shots.mjs --ref HEAD --bench first-light-busiest,multiball-busiest,first-light-played
```

First Light, busiest moment, 99th percentile at ratio 1 / 2: 34.70 / 32.71 ms, load 91 %
Double Dawn, busiest moment, 99th percentile at ratio 1 / 2: 32.29 / 37.07 ms, load 64 %
Frame limit: not measured on a quiet computer, for the user to decide

**No quiet moment came.** Quiet means a load below 10 % in the 30 seconds before the run and in the 5 seconds after it. The first command looked at the load 718 times, every 5 seconds for 60 minutes: the lowest look had 15.3 %, the median was 43.5 %. It ended with exit 3 and measured nothing. The second command then measured without waiting, as the plan says, and met a load that was higher still.

- **So nothing here says that 16.7 ms or 6.9 ms are kept, and nothing says that they are missed on a quiet computer.** The times are rather too high than too low, and nobody knows by how much. Reading one pixel alone took up to 17.18 ms at the 99th percentile.
- **As measured, all four times are over both limits:**

| Scene | Ratio | 99th percentile | Over 16.7 ms (60 Hz) by | Over 6.9 ms (144 Hz) by |
|---|---|---|---|---|
| `first-light-busiest` | 1 | 34.70 | 18.00 | 27.80 |
| `first-light-busiest` | 2 | 32.71 | 16.01 | 25.81 |
| `multiball-busiest` | 1 | 32.29 | 15.59 | 25.39 |
| `multiball-busiest` | 2 | 37.07 | 20.37 | 30.17 |

- **What is an upper bound:** `first-light-busiest` and `multiball-busiest` hold more than a real game can have at once, see "The scenes" above.
- **What a real game shows:** `first-light-played`, the fullest step that was found in 20 scripted games, took 30.59 / 34.94 ms at the 99th percentile. That is about as long as the upper bounds, so under this load the scenes cannot be told apart. It does not decide.
- **Which load stands in the lines:** the higher one of before and after, rounded up. There was one run, so there was nothing to choose.

### The user's decision

Asked on 2026-12-31 by the orchestrator in a question dialog, after the runs below. It named the hour without a quiet moment (never below 15 %), the load of 55 to 91 %, at most 33 to 37 ms in the two busiest scenes, "which hold more than a real game can", 31 to 35 ms for the fullest moment of a real test game, both limits (16.7 and 6.9 ms), and about 1 ms for the lights. There were three options: "Accept it as it is (Recommended)", "Measure again" and "Save more". The first one was marked as recommended. The user's answer, word for word, on 2026-12-31:

> Accept it as it is (Recommended)

Frame decision: accepted, "Accept it as it is (Recommended)"

- **What was accepted:** that neither 16.7 ms for 60 Hz nor 6.9 ms for 144 Hz was shown to be kept. The option said: "Your play session comes next, and you'll see for yourself whether it stutters. The records will say that neither limit was shown to be kept. You gave the same answer for Double Dawn in Phase 11."
- **What this does not say:** that a limit is kept. No later document may write that on the strength of this answer.
- Neither the white core of the ring nor the chevrons are changed. The user did not ask for a saving.

### All runs of 12-17

600 frames for each number, median / 99th percentile in ms:

| Run | Scene | Load before / during (range) / after | Ratio 1 | Ratio 2 | Reading one pixel alone, ratio 1 | The same, ratio 2 |
|---|---|---|---|---|---|---|
| 1, 12:57 to 13:57, `--wait 60` | none | 15.3 % at the lowest, 43.5 % median | not measured | not measured | | |
| 2, 13:57 to 14:01, in the lines | `first-light-busiest` | 90.6 / 76.7 % (52 to 97) / 66.9 | 20.38 / 34.70 | 16.43 / 32.71 | 3.58 / 15.54 | 3.64 / 13.63 |
| 2, in the lines | `multiball-busiest` | 63.3 / 70.6 % (56 to 93) / 62.7 | 16.33 / 32.29 | 21.52 / 37.07 | 3.79 / 16.81 | 3.63 / 13.02 |
| 2 | `first-light-played` | 65.8 / 75.4 % (46 to 98) / 55.4 | 15.36 / 30.59 | 16.03 / 34.94 | 3.91 / 17.18 | 4.04 / 13.62 |

What loaded the computer during the runs was not recorded. Two looks after them, in % of all processors:

| Look | Android emulator | `CrossDeviceService` | `msedgewebview2` | `dllhost` | All together |
|---|---|---|---|---|---|
| About 14:02, over 20 seconds | 2.2 | 9.6 | 5.4 | 2.2 | not taken |
| 14:06, over 24 seconds, by the orchestrator | 18.9 | 7.1 | not noted | 1.9 | 59.3 |

The orchestrator followed the parents of the emulator's process: it was started at 12:57:58, 56 seconds after the first run began, by another Claude Code session of the user on this computer, which also ran Gradle builds and tests. An emulator had been running before the first run too, with about 3.7 %. `CrossDeviceService` is a phone service of Windows. None of these programs belongs to this plan, and none was stopped. The bench itself left no process behind.
