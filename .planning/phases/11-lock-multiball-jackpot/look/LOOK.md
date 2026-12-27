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
