# Phase 8: Measurements

What each refit round measured. The v1.0 column is the 0.2 m ball on the v1.0 table. The other columns are complete tables, each built around its own ball by the same formulas.

## Round 1

Refit round 1 of 2, plan 08-09, 2026-12-23, commits `52dfaae`, `2db5444` and `f81be1a`.

| | v1.0 (0.2 m) | 0.12 m | 0.10 m | 0.09 m |
|---|---|---|---|---|
| **Geometry** | | | | |
| Hinge x (left bat) | 0.6900 | 0.7787 | 0.8127 | 0.8297 |
| Tip gap at rest | 0.585 m = 1.46 balls | 0.408 m = 1.70 balls | 0.340 m = 1.70 balls | 0.306 m = 1.70 balls |
| Chute width | 0.50 m | 0.34 m | 0.30 m | 0.28 m |
| Cabinet width | 3.40 m | 3.24 m | 3.20 m | 3.18 m |
| Two balls in the chute, lean from vertical | 11.7° | 20.2° | 24.7° | 26.9° |
| Smallest open gap | 0.461 m, between bumpers | 0.334 m, funnel to sling | 0.300 m, the chute | 0.280 m, the chute |
| Forbidden gaps, unexpected resting spots | 0, 2 (the hinge pockets) | 0, 0 | 0, 0 | 0, 0 |
| **Shots** | | | | |
| Root flips that clear, as defined (goal 50%) | 10 of 142 = 7% | 82 of 148 = 55% | 83 of 152 = 55% | 82 of 152 = 54% |
| The same, only flips with the ball already on the bat | 6 of 103 = 6% | 78 of 78 = 100% | 78 of 78 = 100% | 76 of 76 = 100% |
| Ceiling: root share with no slings at all | 121 of 142 = 85% | 86 of 148 = 58% | 87 of 152 = 57% | 84 of 152 = 55% |
| Own-sling failures, mid-bat to tip | 0 | 0 | 0 | 0 |
| Cross shots that meet the other sling, knocked down (limit 30, 2) | 29, 0 | 16, 0 | 17, 0 | 18, 0 |
| **Traps** (limit 6 of 150 per seed) | | | | |
| Stuck after 40 s, open field, seeds 1, 2, 3 | 7, 8, 8 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| Stuck after 40 s, whole playfield, seeds 1, 2, 3 | 3, 2, 1 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| **Drain bot, 800 balls** | | | | |
| Mean ball time, with its error | 15.81 s ± 0.49 | 15.20 s ± 0.50 | 13.37 s ± 0.45 | 13.57 s ± 0.45 |
| Compared with v1.0 | | 4% sooner | 15% sooner | 14% sooner |
| Median ball time | 11.1 s | 11.1 s | 9.1 s | 10.1 s |
| Balls that end within 5 s | 20.0% | 22.1% | 31.4% | 29.0% |
| **Drained without touching a bat** | **0.6%** (5) | **3.3%** (26) | **14.0%** (112) | **13.5%** (108) |
| Trapped for 5 s | 22 balls | 0 | 0 | 0 |
| **Space for Phase 9**, of 144 flips per bat | | | | |
| Drop bank, from the right bat (at least 4) | 0 | 7 | 7 | 8 |
| Saucer, from the left and the right bat (at least 15 each) | 36, 35 | 40, 40 | 38, 39 | 38, 38 |
| Right orbit, from the left bat (at least 4) | 0 | **4** | 11 | 10 |
| Left orbit, from the right bat (at least 1) | 0 | 4 | 8 | 10 |
| Right orbit, still untouched at the spinner's height | 0 | **3** | 7 | 9 |
| Left orbit, still untouched at the spinner's height | 0 | 1 | 5 | 7 |
| Drops stuck with a solid bank standing, of 150 | 5 | 0 | 0 | 0 |

The bot's seconds only compare tables. They do not say how long a person's ball lasts.

All soak gates pass at 0.12, 0.10 and 0.09 m, and no ball escaped.

### What stands out

- **Fewer balls get a flip.** At 0.10 and 0.09 m about one ball in seven drains without touching a bat. On v1.0 it is one in 160, at 0.12 m one in 31. The tip gap has the same width in balls at all three sizes.
- **0.12 m has the fewest shots into the orbits.** Its right orbit gets 4 of 144 flips at the mouth of the lane, exactly the minimum, and 3 at the spinner. How an orbit is counted was settled after the first run, in which I had counted at the spinner and the limit of 4 failed. The plan counts a flight that reaches the reserved space before it hits anything, and that space starts at the mouth. The planner's own probe gives the same numbers for both ways of counting, so its note "7 to 9 times" does not hold for 0.12 m.
- **Root flips cannot get much better.** The slings cost 1 to 3 points of the root share. The rest of the misses are flips fired before the ball has reached the bat.

### Defaults the user has not confirmed

They are asked in session 1 (08-11).

1. The tip gap at rest is 1.7 ball widths.
2. The slings are small: a kick face of 0.27 m, with the inlane face at x = 0.56.
3. The saucer goes into the open center, at (1.45, 4.35).
4. The cabinet is 0.16, 0.20 or 0.22 m narrower than v1.0's, because the chute shrinks and the playfield stays.

### Tries in this round

One of at most three. The plan's formulas met every limit at all three sizes the first time, so nothing was changed and no missed goal is on record.

While testing the check itself I moved the slings for a moment. With the inlane face at x = 0.66 or 0.70, 51 to 56% of the root flips still clear, but the slings then stand closer than 0.8 m to the place for the saucer.

### Where the numbers come from

- Shots, traps and reach: the `[activity]`, `[target]` and `[pads]` lines of `npm run check -- --build --sizes` and of `pads.test.ts` at each size.
- Geometry and gaps: `table-gaps.ts` and `spec.ts` at each size. Lean: the `[table]` line of `table-world.test.ts`.
- Bot: both parts of the soak gate at each size (0.12 m: 13.64 and 16.77 s; 0.10 m: 13.45 and 13.30 s; 0.09 m: 13.79 and 13.35 s). The gate prints each part by itself, so I played the same 800 balls again and pooled them. The means of the parts are the same. For v1.0 this gives the values of 08-08.
- The bumper radius in the game is `1.1 * 0.2`, which is 0.22000000000000003. The planner's prototype used exactly 0.22, which is enough to change single balls, so its numbers differ a little from these.
