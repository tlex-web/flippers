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
