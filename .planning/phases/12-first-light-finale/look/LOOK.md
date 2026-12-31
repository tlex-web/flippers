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
