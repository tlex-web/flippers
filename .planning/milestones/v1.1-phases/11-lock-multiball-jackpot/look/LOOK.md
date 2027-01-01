# Look checks of Phase 11

`shots.mjs` takes the table's canvas from the scenes in `scenes.js` and times frames, with the real renderer in headless Chrome. Both files come from Phase 10. The old ones stay where they are, so that the pictures of that phase can be drawn again.

```
node .planning/phases/11-lock-multiball-jackpot/look/shots.mjs --ref WORK --bench together
node .planning/phases/11-lock-multiball-jackpot/look/shots.mjs --ref WORK --pairs together-rings-stroked,together
node .planning/phases/11-lock-multiball-jackpot/look/shots.mjs --ref <commit|WORK> --tag <name> --scenes lamps-all --out <folder>
```

`together` is the busy moment of Phase 9: a cleared bank, the plate turning, the cup warning, a bumper hit, two bats, the save ring and a nudge. `together-rings-stroked` is the same with the pictures of the two baked rings taken out of the renderer, so that it strokes them as before.

## What a frame costs (11 D-36)

Measured in the night of 2026-12-27 in headless Chrome 159.0.8154.113 on the computer of Phase 10: Intel Core i7-1260P, Intel Iris Xe Graphics, 32 GB, Windows 11 Pro, plugged in, power plan "Balanced". The window is 1440 x 900.

**The computer was not quiet.** The plan asks for a start below 15 % load. The load stood at 17 to 21 % at first, then browser tests of another project (`easy-audIT`) began. After the 20 minutes the plan allows, it was measured all the same. "Before" is the load over 5 s just before the start, "during" the mean of the whole run, which contains the measurement itself. So single times are no statement about the game. Only the paired differences are compared.

### Before this phase

The code of `8788e4c` (HEAD was `32c5fd7`, which adds documents only), before anything in `src` was changed. 600 frames for each number, median / 99th percentile in ms.

| Run of `--bench together` | Load before / during (range) | Ratio 1 | Ratio 2 | Reading one pixel alone, ratio 1 | The same, ratio 2 |
|---|---|---|---|---|---|
| 1 | 68 / 58 % (38 to 93) | 7.64 / 12.42 | 8.42 / 15.76 | 2.40 / 4.39 | 2.63 / 11.62 |
| 2 | 37 / 48 % (18 to 91) | 6.47 / 12.74 | 7.94 / 14.06 | 2.40 / 6.65 | 2.12 / 5.88 |
| 3 | 35 / 38 % (18 to 97) | 6.18 / 12.59 | 6.52 / 12.18 | 2.21 / 6.71 | 1.73 / 3.29 |

After the test runs of this plan the load was down to 10 % for a moment, so the same code was drawn three more times, from the commit (`--ref 32c5fd7`). The moment did not last:

| Run | Load before / during (range) | Ratio 1 | Ratio 2 | Reading one pixel alone, ratio 1 | The same, ratio 2 |
|---|---|---|---|---|---|
| 4 | 25 / 37 % (10 to 77) | 5.00 / 11.88 | 6.05 / 10.53 | 1.38 / 11.86 | 1.69 / 3.50 |
| 5 | 30 / 59 % (22 to 98) | 6.16 / 13.63 | 7.83 / 14.71 | 2.30 / 11.10 | 2.27 / 6.92 |
| 6 | 61 / 72 % (42 to 100) | 9.04 / 18.38 | 10.33 / 19.94 | 2.78 / 9.27 | 2.83 / 16.16 |

Every 99th percentile is over 6.9 ms, the limit for 144 Hz. With this load that says nothing about a quiet computer, where Phase 9 had 6.37 and 8.04. 11-19 judges the limit.

`--pairs together,together-sweep`, load 31 % before and 38 % during (19 to 81), median of a run of 160 frames in ms:

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together` | 4.64 | 4.85 | 3.95 | 7.05 | 7.39 | 6.00 | 6.60 | 4.60 | 4.44 | 5.38 | |
| 1 | `together-sweep` | 5.02 | 5.07 | 4.23 | 7.66 | 7.56 | 6.21 | 6.66 | 4.78 | 4.58 | 5.86 | |
| 1 | difference | 0.38 | 0.22 | 0.28 | 0.61 | 0.17 | 0.21 | 0.05 | 0.18 | 0.15 | 0.48 | **0.22** |
| 2 | `together` | 7.29 | 8.00 | 6.19 | 5.29 | 5.65 | 7.75 | 9.25 | 6.92 | 7.02 | 6.80 | |
| 2 | `together-sweep` | 7.48 | 8.23 | 6.37 | 5.45 | 5.96 | 8.34 | 9.54 | 7.17 | 7.15 | 7.22 | |
| 2 | difference | 0.19 | 0.24 | 0.18 | 0.16 | 0.31 | 0.60 | 0.29 | 0.24 | 0.13 | 0.41 | **0.24** |

Phase 10 had 0.34 / 0.42 for the same comparison.

### The two rings as pictures

The ring of the ball save and the ring of the cup are baked on resize, like the diamonds of the goals.

**They save time in every measurement, and clearly more when the computer is busy.** Median of the ten paired differences, in ms:

| Measurement | Load before / during | Ratio 1 | Ratio 2 |
|---|---|---|---|
| 1, right after the change | 20 / 23 % | **-0.18** | **-0.40** |
| 2 | 18 / 31 % | -0.26 | -0.36 |
| 3, with the lamps of task 2 in the code, but dark | 40 / 57 % | -0.63 | -0.89 |
| The contract (11-UI-SPEC, "Frame Cost") | 15 to 83 % before | -0.49 | -0.59 |

So on a quiet computer the saving is probably nearer to 0.2 / 0.4 than to the 0.49 / 0.59 that the contract counts on. The cost of the new marks was measured under load as well and should shrink with it. UI acceptance 28 compares both in one page, in 11-19.

First measurement, load 20 % before and 23 % during (8 to 75):

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together-rings-stroked` | 4.27 | 5.11 | 4.21 | 4.11 | 3.65 | 4.52 | 4.60 | 5.30 | 3.58 | 3.73 | |
| 1 | `together` | 4.16 | 5.02 | 3.98 | 3.85 | 3.25 | 4.30 | 5.34 | 4.67 | 3.44 | 3.64 | |
| 1 | difference | -0.11 | -0.09 | -0.22 | -0.26 | -0.40 | -0.22 | 0.74 | -0.63 | -0.14 | -0.09 | **-0.18** |
| 2 | `together-rings-stroked` | 5.12 | 5.44 | 5.64 | 5.54 | 6.05 | 4.92 | 5.31 | 10.35 | 9.96 | 8.69 | |
| 2 | `together` | 4.57 | 5.41 | 5.39 | 5.22 | 5.62 | 5.06 | 4.94 | 9.87 | 9.06 | 7.57 | |
| 2 | difference | -0.54 | -0.02 | -0.25 | -0.32 | -0.43 | 0.14 | -0.37 | -0.48 | -0.90 | -1.12 | **-0.40** |

Second measurement, load 18 % before and 31 % during (10 to 96):

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together-rings-stroked` | 4.29 | 4.56 | 4.70 | 3.55 | 4.15 | 4.23 | 4.15 | 2.96 | 3.32 | 4.70 | |
| 1 | `together` | 4.04 | 4.28 | 4.09 | 3.34 | 3.79 | 4.01 | 3.49 | 2.77 | 3.19 | 4.43 | |
| 1 | difference | -0.26 | -0.28 | -0.61 | -0.22 | -0.35 | -0.22 | -0.66 | -0.19 | -0.13 | -0.26 | **-0.26** |
| 2 | `together-rings-stroked` | 6.07 | 5.84 | 6.00 | 5.75 | 7.36 | 7.95 | 6.33 | 5.63 | 6.82 | 8.03 | |
| 2 | `together` | 5.86 | 5.56 | 5.53 | 5.32 | 7.11 | 6.98 | 6.14 | 5.32 | 6.26 | 6.67 | |
| 2 | difference | -0.22 | -0.28 | -0.47 | -0.42 | -0.25 | -0.97 | -0.19 | -0.31 | -0.56 | -1.37 | **-0.36** |

Third measurement, load 40 % before and 57 % during (16 to 100):

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together-rings-stroked` | 8.89 | 8.68 | 6.73 | 5.56 | 8.87 | 7.74 | 9.13 | 8.11 | 9.35 | 9.59 | |
| 1 | `together` | 8.24 | 7.66 | 5.85 | 5.07 | 8.75 | 7.99 | 8.53 | 7.49 | 8.37 | 8.89 | |
| 1 | difference | -0.65 | -1.02 | -0.89 | -0.49 | -0.12 | 0.25 | -0.60 | -0.62 | -0.98 | -0.70 | **-0.63** |
| 2 | `together-rings-stroked` | 8.81 | 10.56 | 10.35 | 10.90 | 9.53 | 7.92 | 9.56 | 7.93 | 10.27 | 10.57 | |
| 2 | `together` | 8.03 | 9.80 | 8.93 | 9.66 | 8.64 | 7.17 | 8.45 | 7.15 | 9.21 | 9.69 | |
| 2 | difference | -0.79 | -0.76 | -1.42 | -1.25 | -0.89 | -0.75 | -1.11 | -0.78 | -1.06 | -0.89 | **-0.89** |

One run of `--bench together` with the rings baked, load 28 % before and 47 % during (18 to 100): 4.89 / 9.09 at ratio 1 and 5.96 / 10.42 at ratio 2, the reading alone 1.83 / 3.54 and 1.93 / 3.08. It met another load than the three runs before, so it is no comparison.

### The picture stays the same

`lamps-all`, every lamp at full light, drawn from `32c5fd7` and from the working tree, the files compared with `cmp`:

rings baked, byte for byte equal at 1440x900: yes
rings baked, byte for byte equal at 812x375: yes
rings baked, byte for byte equal at 345x700: yes

`lamps-all-rings-stroked` against `lamps-all`, both ways in the same code, is equal at the three sizes too.

At full light, that is. In `rings-dim` the save ring is at level 0.5 and the ring of the cup at 0.3, as with a ball in it. There a color differs from the stroked rings by at most 1 of 255, in 103, 50 and 75 pixels at the three sizes.

## The lamps of the lock and the jackpot (11-08)

```
node .planning/phases/11-lock-multiball-jackpot/look/shots.mjs --ref WORK --tag after --scenes lock-suns,jackpot-rays,dawn-all --vision protanopia,deuteranopia,tritanopia --out <folder>
```

The pictures are not in the repo, because no rule lights these lamps yet: 11-14 does. `lock-suns` and `jackpot-rays` have a ball right beside the lamp. `dawn-all` lights suns, rays and the diamond at once, which no game does.

What the executor of 11-08 saw, in the whole pictures and in cut-outs enlarged 3 to 5 times. The user judges the look at play session 1.

| Picture | What is seen |
|---|---|
| `lock-suns` at 1440x900 | Two pink half discs, flat side down, each over a wide and a narrow bar, left and right above the cup. The gaps between the bars are dark and clear. A soft round glow, a little lighter in the middle of the disc. No white dot. The ball beside it is a smooth gray disc with a bright rim |
| `lock-suns` at 812x375 | About as large as the ball, and as a whole it looks rounder than at the large size: half disc and bars are only a pixel or two apart. The two dark lines across it can still be seen |
| `jackpot-rays` at 1440x900 | Six short pink lines with a white core around the blue ring, none straight above or below the cup. The glow has two steps with an edge that can be seen when enlarged, unlike the soft halos of the other lamps |
| `jackpot-rays` at 812x375 | Six short light pink lines. Core and line run into each other, the shape is clear |
| `dawn-all` at 1440x900 and 345x700 | The diamond stands between the two upper rays and the suns with dark table all around it. No glow reaches another lens |
| Protanopia and deuteranopia, 1440x900 and 812x375 | The suns turn blue-gray, the rays light gray with a white core. The rays are still lines. **The closest case is a sun beside a ball at 812x375 with deuteranopia:** the same size and nearly as light. The dark lines across the sun, its glow and the ball's dark outline tell them apart |
| Tritanopia, the same sizes | Suns and rays are coral red, and the drain line is a darker red of the same kind. Its shape and place separate it |

- **Dark, they are not there:** with no lamp lit the picture is byte for byte the one of `32c5fd7`, at 1440x900, 812x375 and 345x700.
- **Baked rings with all 22 lamps lit:** `lamps-all` and `lamps-all-rings-stroked` are equal byte for byte at the three sizes (UI acceptance 27).
- **Distances computed by `save-post.test.ts`** agree with the contract. The glow of a sun ends 0.063 m before a ray and 0.059 m before the flash of the lower bumper. The glow of the rays ends 0.041 m before the diamond and 0.12 m before a bat in any pose. The largest glow of the cup's ring ends 0.005 m before the rays, which is less than one pixel.

## The looks of multiball in a real game (11-19)

```
node .planning/phases/11-lock-multiball-jackpot/look/shots.mjs --ref WORK --tag after --scenes lock-one-of-two,lock-lit,ball-locked,sunrise-40,sunrise-88,jackpot-lit,jackpot-paid-2,jackpot-paid-8,jackpot-paid-16,jackpot-unlit,last-chance --out <folder>
node .planning/phases/11-lock-multiball-jackpot/look/shots.mjs --ref WORK --tag after --scenes lock-one-of-two,lock-lit,jackpot-lit --vision protanopia,deuteranopia,tritanopia --out <folder>
node .planning/phases/11-lock-multiball-jackpot/look/shots.mjs --ref fbcd1d5 --tag before --scenes lock-lit,jackpot-paid-8 --out <folder>
```

Each scene plays a game with the real rules, lamps and effects up to the named moment, and stops there. The balls are hung in their places by the scene. In some scenes one or two more balls are drawn beside a sun or a ray for comparison, which the rules do not know of, so such a picture can show more than two balls.

All 60 pictures were opened by the executor of 11-19: 11 moments at 1440x900, 812x375 and 345x700, three of them with three kinds of color blindness, and the area around the cup enlarged 3 to 9 times. The closest pair was enlarged 24 times. Of the "before" pictures the two at 1440x900 were opened. At session 2 the user said "looks good" on the whole and commented on no picture.

### Questions of the UI contract

| No. | Pictures | Question | Answer | What is seen |
|---|---|---|---|---|
| 9 | `after-lock-lit` and `after-lock-one-of-two` at 1440x900, 812x375 and 345x700 | Can a sun not be mistaken for the ball beside it? | yes | A pink half disc over two bars with a soft glow, beside a smooth white disc with a dark edge. At 812x375 both are about 10 px, and the sun is as pink as at the large sizes |
| 9 | `after-jackpot-lit` and `after-last-chance` at the three sizes | Can a ray not be mistaken for the ball beside it? | yes | Six short pink lines with a white core. None of them is round, and the ball covers the tip of the one it touches |
| 9 | `after-lock-one-of-two` beside `after-lock-lit` at the three sizes | Can one of two be told from lit? | yes | One bright sun and a dim purple shadow of it, against two bright suns. With one of two the white diamond of a mission still blinks between them |
| 10 | `after-lock-lit` with `-protanopia`, `-deuteranopia` and `-tritanopia` at the three sizes | The same for a sun beside a ball, by shape? | yes, just at 812x375 | With tritanopia the sun is coral red. With protanopia it turns blue-gray, with deuteranopia light gray, and at 812x375 its outline is then nearly round. Two dark lines cross it and its lower end is square and narrower, while the ball is unbroken, has a white rim and a dark edge, and is about twice as bright |
| 10 | `after-jackpot-lit` with the three kinds at the three sizes | The same for a ray beside a ball? | yes | The rays are light gray, light beige or coral red, and always lines |
| 10 | `after-lock-one-of-two` beside `after-lock-lit` with the three kinds at the three sizes | The same for one of two? | yes | The shadow is about as dark as the table around it, the sun is not. This differs in brightness, so no color is needed |
| 11 | `after-jackpot-paid-2`, `-8` and `-16` at the three sizes | Does a paid jackpot not cover the ball in the cup? | yes | The ball lies in the dark hole with its rim, glint and dark gap. Both rings are outside the hole, and all sparks start at the outer end of a ray and fly away from it |

**The closest pair in numbers,** `after-lock-lit-812x375` and its three simulations, mean relative luminance over a disc of 9 px, 0 to 1:

| | Ball | Sun | Ball against sun | Darkest pixel in the ball | In the sun |
|---|---|---|---|---|---|
| Normal vision | 0.74 | 0.37 | 1.9 to 1 | 0.49 | 0.11 |
| Protanopia | 0.74 | 0.32 | 2.2 to 1 | 0.50 | 0.10 |
| Deuteranopia | 0.73 | 0.40 | 1.7 to 1 | 0.49 | 0.12 |
| Tritanopia | 0.74 | 0.35 | 1.9 to 1 | 0.50 | 0.11 |

So deuteranopia is the closest case, as 11-08 saw. A still picture does not show that the suns stand still, come as a pair and blink. All three help.

Also seen:

- In `after-jackpot-paid-8` and `-16` two sparks cross the other ball, which lies right at the end of a ray there. Particles are drawn over the balls, as always. It stays clearly a ball.
- The glow of the rays has two visible steps at 1440x900 and 345x700 when enlarged, as 11-08 noted. At 812x375 they run into each other.
- `after-sunrise-40` has light on the left side only and `after-sunrise-88` on the right side only. The sun of each side is already fading then.

### Pictures for session 2

They are in this folder. The other ones can be drawn with the commands above.

| Moment | Before | After |
|---|---|---|
| Two targets are down | `before-lock-lit-1440x900.png` | `after-lock-lit-1440x900.png` |
| Only one is down | | `after-lock-one-of-two-1440x900.png` |
| Double Dawn, 0.33 s and 0.73 s after its start | | `after-sunrise-40-1440x900.png`, `after-sunrise-88-1440x900.png` |
| A catch 8 steps ago, now with a jackpot | `before-jackpot-paid-8-1440x900.png` | `after-jackpot-paid-8-1440x900.png` |
| Two balls on each other in the chute, 60 frames per second | `before-plunger-two-812x375.png` | `after-plunger-two-812x375.png` |
| The closest pair, small window, normal and with deuteranopia | | `after-lock-lit-812x375.png`, `after-lock-lit-deuteranopia-812x375.png` |

- "Before" is `fbcd1d5`, the last code before Phase 11. The same two hits light no lock there, and the catch starts a mission.
- The two film strips are from 11-17, "before" is `21b12f3`, the code of session 1. The yellow +0 marks the frame in which the ball leaves. In the upper row the upper ball starts, in the lower row the one below it. The part of the table is enlarged four times.

## What a frame of multiball costs (11 D-36, UI acceptance 28)

Measured on 2026-12-27 from 18:50 to 20:19 in headless Chrome 159.0.8154.113 on the same computer as above: Intel Core i7-1260P, Intel Iris Xe Graphics, 32 GB, Windows 11 Pro, power plan "Balanced". The window is 1440 x 900.

```
node .planning/phases/11-lock-multiball-jackpot/look/shots.mjs --ref WORK --pairs together-rings-stroked,together-jackpot
node .planning/phases/11-lock-multiball-jackpot/look/shots.mjs --ref WORK --pairs together-rings-stroked,together-sunrise
node .planning/phases/11-lock-multiball-jackpot/look/shots.mjs --ref WORK --bench multiball-busiest
node .planning/phases/11-lock-multiball-jackpot/look/shots.mjs --ref WORK --bench together
```

Paired differences at ratio 1 / 2: jackpot -0.44 / -0.43 ms, sunrise -0.22 / -0.28 ms
Busiest moment, 99th percentile at ratio 1 / 2: 17.43 / 15.99 ms, load 53 %
Frame limit: not measured on a quiet computer, for the user to decide

**No quiet moment came.** The load was looked at every 10 seconds from 18:44 to 20:20, which is more than the hour of the plan. Its median was 50 %, the quietest minute had 24 %, and single looks went down to 18 %, with the measurements of this plan in it. From 19:05 to 19:39 a run waited for 30 seconds below 10 %, which never came. After that the runs took what they could get. Tests of another project, Docker and a phone service of Windows were seen running, and none of them belongs to this plan.

- **So nothing here says that the limit of 6.9 ms is kept.** The 99th percentile of the busiest moment was far over it in every run, at both ratios. In the run of the line above it is 10.53 ms over at ratio 1 and 9.09 ms over at ratio 2. But the reading of one pixel alone took up to 12 ms at that share, so how much of it is the game cannot be told.
- **The paired differences are the part that can be used.** Both scenes of a pair meet the same load. All of them are negative: with a paid jackpot or with the sunrise a frame costs less than the same busy moment before this phase. Still, the saving of the rings shrinks on a quiet computer (see above), so on one the differences may be closer to 0.
- **Which run stands in the three lines:** of each comparison the one with the lowest load. The load of a run is the highest of its three values, before, during and after.

### The user's decision

Asked on 2026-12-27, with the numbers of the busiest moment, the load and the paired differences above. There were three options: measure again (recommended), accept it as it is, or save more with the ball as one picture. The user's answer, word for word, on 2026-12-27:

> Accept it as it is

Frame decision: accepted, "Accept it as it is"

- **What was accepted:** that the limit of 6.9 ms for 144 Hz was not shown to be kept. The option said: "No new measurement. A 144 Hz screen may drop a frame now and then in the busiest moments, and how often stays unknown."
- **What this does not say:** that the limit is kept. No later document may write that on the strength of this answer.
- None of the savings below is built. The user did not ask for one.

### The scenes

| Scene | What it is |
|---|---|
| `together-rings-stroked` | The busy moment of Phase 9 as it was drawn before this phase |
| `together-jackpot` | The same with the baked rings, the rays, and the ring and 12 sparks of a jackpot, thrown at the same moment as everything else |
| `together-sunrise` | The same with the baked rings and the lamps of a real game 101 steps after the start of Double Dawn, the step with the most light: the rays and three lamps at full level, a fourth one at 0.6 |
| `multiball-busiest` | Both balls at the bumpers, all three bumpers hit, a jackpot just paid, all 22 lamps at full level, both bats up and 160 live particles |

`multiball-busiest` is more than a game can hold. A jackpot needs a ball in the cup, and suns and rays are never lit together. **The particle pool was not that full in play either:** in 37 scripted games (seeds 1700 to 1739, three did not end in time) with 56,211 steps of Double Dawn, 99 % of the steps had at most 55 live particles, and the fullest had 111. That count has the hits and the jackpots, without the marks of saucer, orbit and skill shot.

### All runs

Busiest moment and `together`, 600 frames for each number, median / 99th percentile in ms:

| Run | Load before / during (range) / after | Ratio 1 | Ratio 2 | Reading one pixel alone, ratio 1 | The same, ratio 2 |
|---|---|---|---|---|---|
| `multiball-busiest` 1, in the lines | 43.6 / 49.8 % (35 to 94) / 39.8 | 11.34 / 17.43 | 10.71 / 15.99 | 1.97 / 4.07 | 2.46 / 4.78 |
| `multiball-busiest` 2 | 58.7 / 39.3 % (22 to 95) / 52.4 | 9.31 / 17.73 | 8.05 / 15.31 | 1.61 / 12.04 | 1.82 / 10.56 |
| `multiball-busiest` 3 | 58.2 / 47.0 % (14 to 93) / 46.7 | 6.52 / 11.79 | 10.86 / 17.31 | 1.91 / 3.34 | 2.35 / 4.96 |
| `multiball-busiest` 4 | 37.9 / 52.3 % (23 to 92) / 37.9 | 8.51 / 13.98 | 10.82 / 20.18 | 2.20 / 8.44 | 2.91 / 7.75 |
| `together` | 78.2 / 53.2 % (22 to 100) / 30.6 | 6.38 / 11.15 | 6.19 / 13.19 | 2.70 / 11.40 | 2.03 / 10.33 |

The number of before this phase on a quiet computer is that of Phase 9 for `together`: 3.82 / 6.37 and 5.09 / 8.04.

Paid jackpot, load 49.0 % before, 43.3 % during (12 to 90), 38.7 % after, in the lines:

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together-rings-stroked` | 8.62 | 7.01 | 7.79 | 7.23 | 6.31 | 5.94 | 5.84 | 5.19 | 5.26 | 5.61 |  |
| 1 | `together-jackpot` | 8.02 | 6.49 | 7.14 | 6.43 | 6.11 | 5.58 | 5.70 | 4.62 | 5.28 | 6.01 |  |
| 1 | difference | -0.60 | -0.52 | -0.65 | -0.81 | -0.20 | -0.37 | -0.14 | -0.57 | 0.02 | 0.40 | **-0.44** |
| 2 | `together-rings-stroked` | 7.91 | 7.39 | 7.73 | 8.54 | 9.46 | 9.37 | 8.50 | 9.17 | 9.33 | 8.86 |  |
| 2 | `together-jackpot` | 7.31 | 7.26 | 6.93 | 9.02 | 9.40 | 8.69 | 8.04 | 8.92 | 8.84 | 8.47 |  |
| 2 | difference | -0.60 | -0.13 | -0.80 | 0.48 | -0.06 | -0.68 | -0.47 | -0.25 | -0.48 | -0.39 | **-0.43** |

Paid jackpot again, load 44.8 % before, 50.7 % during (19 to 100), 77.9 % after:

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together-rings-stroked` | 5.13 | 6.99 | 6.74 | 6.34 | 6.45 | 6.56 | 7.45 | 5.88 | 5.14 | 5.02 |  |
| 1 | `together-jackpot` | 4.91 | 7.26 | 6.08 | 6.27 | 6.49 | 6.16 | 7.69 | 5.42 | 5.04 | 4.75 |  |
| 1 | difference | -0.22 | 0.27 | -0.66 | -0.07 | 0.03 | -0.40 | 0.24 | -0.47 | -0.10 | -0.27 | **-0.16** |
| 2 | `together-rings-stroked` | 6.32 | 6.09 | 5.61 | 5.15 | 4.67 | 6.34 | 5.91 | 5.94 | 6.45 | 6.70 |  |
| 2 | `together-jackpot` | 5.96 | 5.85 | 5.32 | 5.01 | 4.58 | 5.86 | 5.77 | 5.78 | 6.16 | 6.25 |  |
| 2 | difference | -0.36 | -0.24 | -0.29 | -0.14 | -0.09 | -0.48 | -0.14 | -0.16 | -0.29 | -0.45 | **-0.26** |

Sunrise, load 36.3 % before, 45.3 % during (18 to 81), 52.8 % after, in the lines:

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together-rings-stroked` | 6.57 | 6.38 | 6.68 | 7.32 | 8.35 | 6.76 | 6.56 | 6.45 | 7.01 | 5.42 |  |
| 1 | `together-sunrise` | 6.62 | 6.11 | 6.31 | 6.94 | 7.77 | 6.60 | 6.58 | 6.09 | 6.84 | 5.31 |  |
| 1 | difference | 0.05 | -0.27 | -0.37 | -0.37 | -0.58 | -0.16 | 0.02 | -0.36 | -0.17 | -0.11 | **-0.22** |
| 2 | `together-rings-stroked` | 7.75 | 8.16 | 9.08 | 9.05 | 10.05 | 8.26 | 5.65 | 6.07 | 7.31 | 10.50 |  |
| 2 | `together-sunrise` | 7.42 | 7.49 | 8.78 | 9.13 | 9.98 | 7.96 | 5.38 | 6.06 | 7.95 | 10.15 |  |
| 2 | difference | -0.33 | -0.67 | -0.29 | 0.08 | -0.07 | -0.30 | -0.27 | -0.00 | 0.64 | -0.35 | **-0.28** |

Sunrise again, load 49.9 % before, 68.9 % during (24 to 100), 38.7 % after:

| Ratio | Scene | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Median of the differences |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `together-rings-stroked` | 7.39 | 8.06 | 8.16 | 9.48 | 9.42 | 9.23 | 9.91 | 10.82 | 8.63 | 7.47 |  |
| 1 | `together-sunrise` | 6.96 | 8.19 | 8.04 | 9.00 | 9.04 | 8.99 | 9.65 | 10.38 | 8.19 | 6.92 |  |
| 1 | difference | -0.43 | 0.13 | -0.12 | -0.47 | -0.38 | -0.23 | -0.25 | -0.44 | -0.44 | -0.56 | **-0.41** |
| 2 | `together-rings-stroked` | 11.17 | 10.76 | 10.77 | 10.47 | 7.13 | 5.82 | 6.04 | 7.33 | 10.89 | 7.05 |  |
| 2 | `together-sunrise` | 10.54 | 10.26 | 10.25 | 9.82 | 6.96 | 5.82 | 6.05 | 7.19 | 10.76 | 6.29 |  |
| 2 | difference | -0.63 | -0.50 | -0.52 | -0.65 | -0.16 | -0.00 | 0.01 | -0.14 | -0.13 | -0.76 | **-0.33** |

### Savings that were tried

Because no time was under the limit, the savings of the plan were tried first, as changes that a scene makes to the renderer. Each was compared with `multiball-busiest`, median of ten paired differences in ms. The load is the highest of the three values.

| Saving | The picture | Ratio 1 / 2 | Load |
|---|---|---|---|
| Rays as part of the ring's picture, the glow of the suns in their picture, no shadow for the second ball, all three together | The first is the same byte for byte. The second changes up to 55 of 255 around the suns, the third takes the shadow away | -0.01 / -0.05, again -0.10 / -0.18 | 46 %, 56 % |
| Sparks as turned rectangles, not as lines with round ends (not in the plan) | Up to 73 of 255 at single pixels of the sparks. Enlarged 5 times no difference was seen | -0.52 / -0.20, again -0.29 / -0.30 | 53 %, 52 % |
| The ball as one picture | Up to 91 of 255 at the rim. Its white line is a little softer and grayer, and changes with the place between two pixels | -0.44 / -0.52, again -0.56 / -0.66 | 43 %, 66 % |

- **Nothing was changed in `src`.** The three of the plan bring next to nothing even together. The other two change the picture, so they need the user's word.
- For comparison, the whole marks: all particles together cost 0.95 / 2.00 ms (load 35 %), all lamps 1.27 / 2.17 ms (load 80 %).
- `saving-ball-as-one-picture.png` and `saving-sparks-as-rectangles.png` show today's picture at the left and the saving at the right, enlarged 8 and 4 times.
