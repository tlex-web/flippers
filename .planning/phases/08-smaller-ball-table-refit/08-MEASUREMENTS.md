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

## Sorted tests

Plan 08-10, 2026-12-23. The full unit suite on the round 1 tables, at 0.12, 0.10 and 0.09 m. Before: 11, 10 and 10 of 1,729 tests failed. After: none of 1,732, with 24 skipped at each size (23 comparisons with the v1.0 recordings, and the case for an unset ball size).

No failure was a regression of the game, and none was obsolete. No code in `src` outside the tests changed.

| Test | Failed at | Cause | Verdict and fix | Commit |
|---|---|---|---|---|
| `ball-search.table.test.ts`, all 4 cases | all | The hinge pocket in which these cases put a ball is gone, so nothing got stuck | Recalibrated: the frozen v1.0 lower table with the 0.2 m ball, at every build size. Ball search is still proven on a ball that is really stuck | `44f5811` |
| `reactive-table.test.ts`, trough exclusion | all | The test took the trough's first segment, now a short joint behind the hinge, and started the ball 0.22 to 0.28 m from the wall | Recalibrated: the last segment, and a start at the ball radius plus 0.02 to 0.08 m | `766314d` |
| `reactive-table.test.ts`, bumper 202 | 0.09 m | The test waited for a second event with zero impulse, which the solver sends for some hits only. A drop 0.05 m off center causes it at 0.2, 0.12 and 0.10 m, not at 0.09 m | Recalibrated, no regression: the bumper scores exactly once in every drop. Offsets 0.03 to 0.10 m instead of one. The event comes at 1 of 5 offsets at 0.2 m, and at 4, 5 and 4 of 8 on the refits | `766314d` |
| `game-e2e.test.ts`, three-ball game | 0.12 m | A hold of 62 steps is the last one that reaches the middle top lane, and this launch missed it | Recalibrated: 61 steps, the middle of the band | `b32ebaa` |
| `game-e2e.test.ts`, bonus tally | all | The ball drains inside the ball-save window and comes back, so no tally starts. At 0.12 m the 62-step launch missed the lane too | Recalibrated: 61 steps, and the save off. With the save on it still fails at all three sizes. The save has its own cases, which pass | `b32ebaa` |
| `lamps.test.ts`, inlane arrows | all | The arrow's x was the v1.0 inlane written out as a number | Recalibrated: the middle of lane sensors 500 and 501. The drawing was right already | `94b56b9` |
| `view-transform.test.ts`, 375 x 812 | 0.10, 0.09 m | The slimmer cabinet is limited by the height under the bar: 356 and 354 px wide instead of 360 | Recalibrated: the test works out the limiting side, and covers both cases on fixed bounds. To look at in session 1 | `996f831` |
| `collision-event.test.ts`, `addBall`, 2 cases | all | Not in the plan's list. The second ball falls between the bats, and 63 to 67 steps later the first one rolls into it. The test itself refuses two balls that touch | Recalibrated: the second ball falls in the chute, where they cannot meet at any size. The path of the first is still the same to the last bit | `1a6d9b5` |
| `drain-bot.test.ts`, seeds one after the other | 0.12 m | Not in the plan's list. Over the 5 s limit in both full runs (5.3 and 7.2 s, about 1 s when run alone): ball 1002 lasts 59 s there and is played twice | Recalibrated: seeds 1060 to 1062, together at most 16 s of play. Same checks and as many balls. The limit was not raised | `c20757c` |

Two files passed and were changed with the others, because they used the same launch: `skill-shot-e2e.test.ts` (`1f712a9`) and `presentation.determinism.test.ts` (`35b73bd`), 62 to 61 steps. The script behind the v1.0 recording keeps 62.

### First top lane by hold

A new case in `skill-shot-e2e.test.ts` tries every hold from 0 to 81 steps. On the refits a stronger launch moves the ball from right to middle to left and never back.

| Ball | Right | Middle | Left |
|---|---|---|---|
| 0.2 m (v1.0, printed only) | 57 to 59 | 61 to 64, 71 | 60, 68 to 70, 72 |
| 0.12 m | 57 to 59 | 60 to 62 | 63 to 68 |
| 0.10 m | 57 to 59 | 60 to 62 | 63 to 67 |
| 0.09 m | 57 to 59 | 60 to 62 | 63 to 67 |

One step is 8.3 ms, so the middle lane is open for three steps, 25 ms, on the refits and for four on v1.0.

## Failing controls

Every control must fail, or its partner proves nothing. All of them still fail on the refitted tables, so none had to be aimed again. Numbers from the full suites above; the top speeds of the last row were printed by a temporary copy of the test.

| Control | What must go wrong | 0.12 m | 0.10 m | 0.09 m | shipped |
|---|---|---|---|---|---|
| Pre-trim sling (`root-shot`) | own-sling failures, more than 0 | 26 | 12 | 12 | 12 |
| Old sling (`sling-pinch`), left and right bat | speed ratio above 1.1 | 1.890, 1.890 | 1.893, 1.426 | **1.311, 1.311** | 1.893, 1.426 |
| the same | flips past the limit, of 75 | 9, 9 | 3, 7 | 6, 6 | 3, 7 |
| Walled-off inlane (`root-shot`) | kept flips under 6 per bat | 0, 0 | 0, 0 | 0, 0 | 0, 0 |
| Walled-off inlane (`sling-pinch`), left and right bat | live flips at most 60 of 75 | 0, 0 | 0, 0 | 0, 0 | 0, 0 |
| CCD off on the table (`table-soak`) | cases through a wall, of 4 | 2 | 2 | 2 | 2 |
| CCD off at bumper 202 (`table-soak`) | cases through the bumper, of 6 | 5 | 4 | 4 | 4 |
| CCD off with the kicks live (`reactive-soak`) | failures in 4 cases | 2 | 2 | 2 | 2 |
| v1.0 hinge (`table-gaps`) | pocket beside the hinge, held by | 18.3° | 23.4° | 26.8° | 23.4° |
| v1.0 hinge (`trap-sweep`), seeds 1, 2, 3 | more than 6 of 150 stuck | 16, 22, 19 | 40, 31, 26 | 42, 35, 30 | 40, 31, 26 |
| Sub-stepping off (`flipper-tunnel`, sweeping bat) | balls through the bat, of 1,000 | 75 | 140 | 185 | 140 |
| Ball search off (`ball-search`), left and right pocket | steps stuck, of 3,000 | 3,000, 3,000 | 3,000, 3,000 | 3,000, 3,000 | 3,000, 3,000 |
| `kickbackSpeed: 20` (`reactive-table`) | top speed above 15 m/s | 20.0 | 20.1 | 20.0 | 20.1 |

- The old sling at 0.09 m has the least room, as in 08-07 and 08-09. Its number did not move.
- Ball search runs with the 0.2 m ball on the v1.0 hinge in every build, so its three columns are the same run.
- With the normal kickback speed the top speed in the last test is 8.5, 7.2 and 6.9 m/s.
- "shipped" is a run of its own in plan 08-13, on `0be3140`: a build with no setting, so the 0.10 m ball comes from the default. Every number was read from that run's output, and each equals the 0.10 m column. The suite prints no top speed for the last row; it comes from a copy of the test outside the repo that prints it (20.07 m/s, and 7.24 m/s with the normal kickback).

## Session 1

2026-12-23, plan 08-11. Played commit: `0ebd40d`. Four production builds side by side: v1.0 (tag `v1.0`), 0.12, 0.10 and 0.09 m.

The question: "Which size do you want (0.12, 0.10, 0.09 or none yet), and does it ship as it is or what should change first? Please also say whether C and F are okay."

The user's reply, word for word:

> 0.10, ship, c and f ok, 144 yes can test later on a different screen with 240Hz

The message before the reply showed, for each size, the root share, the bot's ball times, the balls lost untouched, the right-orbit counts, the things to look at and the six defaults. The reply does not say how long each build was played.

| Question | Answer | What follows |
|---|---|---|
| Size | "0.10" | 0.10 m |
| Does it ship as it is? | "ship" | Yes, with no change |
| C. 54 to 55% counts as meeting the 50% goal | "c and f ok" | No second refit round. At 0.10 m, 83 of 152 = 55% clear, so no goal is missed and no record is needed |
| F. The comparison with the v1.0 replays stops when the size ships | "c and f ok" | 08-13 retires it |
| A. Difficulty, tip gap of 1.7 ball widths | Not commented | Default kept |
| B. Small slings, face of 0.27 m | Not commented | Default kept |
| D. The saucer goes into the open center | Not commented | Default kept |
| E. The cabinet is narrower, 0.20 m at this size | Not commented | Default kept |
| Feel: heavy, not floaty? | Not commented | Asked again in session 2 |
| Drains: too often, fine, too rarely? | Not commented | Asked again in session 2. The message had said that the bot loses 14.0% of the 0.10 m balls untouched, against 0.6% on v1.0 |
| The ball: easy to follow, also when fast? | Not commented | BALL-06 has no words of the user yet, so session 2 has to ask |
| Narrow window: does the score bar look right? | Not commented | Nothing changes |
| 144 Hz | "144 yes can test later on a different screen with 240Hz" | Session 2 is played on that screen, see below |

"Not commented" is not an approval. "Ship" covers the table as it was played. It is not the approval that BALL-04 asks for, which is session 2 (08-18).

**For session 2.** The display used in session 1 runs at 60 Hz at most (1920 x 1200, modes at 24, 30, 48 and 60 Hz). The user's other screen has 240 Hz. For the approval it has to be set to 60 Hz for one game and to 144 Hz for another; a game at 240 Hz replaces neither.

### Decisions

Picked size: 0.10 m

Round 2: not needed, the user picked a size that meets the 50% goal and asked for no change

Other changes: none

Replay comparison: retire

Refit cap: 2

Ship verdict: yes, 0.10 m, session 1, "0.10, ship, c and f ok, 144 yes can test later on a different screen with 240Hz"

## Round 2

Not needed, see session 1. The user said yes to the 0.10 m table as it was played, so plan 08-12 changed nothing, built nothing for play and held no session 1b.

## Changes after session 1

None that a player can notice. Review round 1 (08-16) moved no wall, sensor or bat and changed no speed. An unminified build before and after differs, apart from comments, only in the smallest ball radius that the setting accepts (0.09 m instead of 0.05 m). The shipped page sets no radius.

The root shares, cross shots and reached places are the same as in Round 1 at all three sizes. The reach probe now leaves out the starts that lie inside the funnel wall, so it counts 132 flips per bat (129 at 0.12 m) instead of 144.

Two findings about play are given to Phase 9 and not changed here, because the user decides them. The numbers come from the bot's 800 balls, and v1.0 was measured at `915f609`.

| | v1.0 | 0.10 m |
|---|---|---|
| Drained balls that touch the center post from above | 722 of 780 = 93% | 464 of 800 = 58% |
| The same, balls that drain within 7 s | 219 of 246 = 89% | 180 of 327 = 55% |
| Sling kicks from the inlane face | 115 of 2,828 = 4% | 142 of 1,762 = 8% |

Since then the user decided to have both fixed before session 2. See "Round 2, after review round 1".

## Round 2, after review round 1

2026-12-23, commits `addb947` (slings) and `3a63008` (ball save). Session 1 had asked for no change, so round 2 was not needed at that time (see above). Review round 1 then found two things that change play, and the user wanted both fixed before session 2. This is refit round 2 of 2: both rounds are now spent, and only the user can allow another one.

### What the user decided

1. R1-WR-05, asked with "A sling also fires when the ball hits its outer side near the top: 8% of sling kicks, 500 points each, pushing the ball toward the sling. Fix it before your final play session?" Chosen: "Fix now (Recommended)".
2. R1-WR-04, asked with "The ball save's center post now kicks back 55% of early drains, against 89% on v1.0; missed balls are served again instead. Fix it before your final play session?" Chosen: "Fix now (Recommended)".
3. How to fix it, asked with "Which center post should the ball save get? Today's round post sends 47% of early drains back up; v1.0 sent back 85%." Chosen: "A: wide bar (Recommended)", described as "A flat bar below the bats, almost 3 ball widths across, that kicks the ball up through the gap between them. Sends back 79% and leaves playable balls alone. Looks clearly different from today."

**D-07 of Phase 6 is replaced by the third decision**, as far as it asks for a circular sensor and a kick straight away from the post's center. The rest of D-07 stays: one spec value for the sensor and the drawing, the kick through `ReactiveElements.service()`, and no kick for a ball that runs down the trough walls.

The user has not played either change yet. Session 2 is where they judge them.

### What changed

| | Before | Now |
|---|---|---|
| Sling | Scored and kicked for any hit within 0.05 m of the kick face | Only when the ball's center lies in front of the face's line |
| Sling kicks from behind that line, 800 balls | 380 of 1,762 = 22%: 142 on the inlane face, 238 on the tip | 0 |
| Front kicks a minute | 7.8 | 7.3 |
| Center post | Round, 0.18 m across, center at y = 5.8 | Flat bar with round ends, 0.57 x 0.09 m, center at y = 5.825 |
| Direction of its kick | Away from the post's center | At the middle between the hinges |
| Kick speed, time window, one save per ball | 5.5 m/s, 7 s | The same |

The user was first told 8% of the sling kicks. That counted the inlane face alone; the hits on the tip from behind bring it to 22%, and the user has been told so.

The bar follows the ball like the rest of the lower table. Its top lies just under the lowest ball a bat can still play, and its round ends lie under the tips of the resting bats.

| | 0.12 m | 0.10 m | 0.09 m |
|---|---|---|---|
| Length, in ball widths | 0.638 m, 2.7 | 0.570 m, 2.9 | 0.536 m, 3.0 |
| Center (y) | 5.852 | 5.825 | 5.811 |
| From its ring to the nearest bat, in any pose | 68 mm | 40 mm | 26 mm |

At 1440 x 900 the bar with its ring is 87 x 26 px.

### Early drains with the ball save

The drain bot's 800 balls. An early drain is one that would end while the save runs. "Sent back" means that the ball gets above the raised bats after the kick.

| | v1.0 | 0.12 m before | 0.12 m now | 0.10 m before | **0.10 m now** | 0.09 m before | 0.09 m now |
|---|---|---|---|---|---|---|---|
| Early drains | 247 | 274 | 271 | 340 | **340** | 316 | 316 |
| They meet the post | 220 = 89% | 209 = 76% | 261 = 96% | 187 = 55% | **307 = 90%** | 157 = 50% | 283 = 90% |
| **Sent back** | 208 = 84% | 161 = 59% | 229 = 85% | 147 = 43% | **261 = 77%** | 111 = 35% | 246 = 78% |
| Balls it met although still in play | 8 | 4 | 2 | 4 | **4** | 2 | 3 |

- The question to the user said 47%, 79% and 85%. Those numbers came from a trial outside the game, which kicked one step sooner than the real rules do, and from the table before the sling fix. Measured with the game's own rules they are 43%, 77% and 84%.
- The same trial on the table with the sling fix gives 77% too (262 of 339), so the sling fix accounts for most of the 2 points.
- The aim matters more than the width. The same bar with a kick away from its center, as the round post had it, sends back 75 of 340, 22%. With a kick straight away from the nearest point of the bar, or straight up, it is 152 of 340, 45%.
- `save-post-a` and `save-post-b` check this in every soak run. A part of 400 balls must send back at least 67% (three standard errors under the measured 77%) and may take at most 6 balls still in play (the most v1.0 took in one part). The round post failed both parts, with 42% and 44%.

### The whole table again

| | 0.12 m | 0.10 m | 0.09 m |
|---|---|---|---|
| Root flips that clear, Round 1 and now | 82 of 148 = 55%, same | 83 of 152 = 55%, same | 82 of 152 = 54%, same |
| Cross shots knocked down, own-sling failures | 0, 0 | 0, 0 | 0, 0 |
| Forbidden gaps, unexpected resting spots | 0, 0 | 0, 0 | 0, 0 |
| Stuck after 40 s, all six rows of 150 | 0 | 0 | 0 |
| Sling pinch, live flips of 75, left and right bat | 75, 75 | 75, 75 | 75, 75 |
| Drop bank; saucer from left and right; right and left orbit | 7; 40, 40; 4, 4 | 7; 38, 39; 11, 8 | 8; 38, 38; 10, 10 |
| Bot's mean ball time without the save: Round 1 | 15.20 s ± 0.50 | 13.37 s ± 0.45 | 13.57 s ± 0.45 |
| after the sling fix | 14.86 s | 13.00 s | 13.49 s |
| now | 14.78 s ± 0.48 | **13.00 s ± 0.45** | 13.49 s ± 0.44 |
| Drained without touching a bat, without the save | 24 = 3.0% | 112 = 14.0% | 105 = 13.1% |
| Bot's mean ball time when the save kicks once | 18.86 s ± 0.48 | **17.53 s ± 0.45** | 17.98 s ± 0.46 |
| Balls that end within 5 s, without and with that kick | 22.6%, 4.8% | 32.3%, 8.5% | 29.4%, 9.0% |
| Soak gates, trapped balls | pass, 0 | pass, 0 | pass, 0 |
| Full unit suite | 1,739 passed, 1 skipped | 1,740 passed | 1,739 passed, 1 skipped |

- With one kick per ball v1.0 gives 17.29 s, and the round post gave 15.38 s at 0.10 m. A served ball after a miss is not counted in any of these times.
- The slings account for the change from Round 1 to the middle line: fewer kicks into the ball's path. Each difference is within the error.
- The bar changes nothing for a ball it does not kick. At 0.10 and 0.09 m all 800 balls take the same time and end in the same place as before it. At 0.12 m 20 of 800 differ. All 20 were traced in 08-17: ball and bats are the same to the last bit until the ball reaches the right bat, and there the engine works through the shapes of the bat in another order. The size of the new sensor changes that order, not the ball's path itself. It moves the mean by 0.08 s.
- The probe and its drop rule, the v1.0 baseline (10 of 142) and the nine recordings are unchanged.

## Final

Plan 08-17, 2026-12-23, measured on commit `033b087`, after both review rounds. This is the table for session 2. In the game it is the same as `3a63008`: since then only comments changed in src, and the code without its comments is identical.

`npm run check -- --build --sizes` exits 0 after 160 s, with 0 on every line. "Suite" below is its unit run, "sizes" its three size checks and "soak" its gates.

| Requirement or criterion | Result at 0.10 m | Command | Exit |
|---|---|---|---|
| **BALL-02, criterion 2**: at least 50% of the root flips clear | 83 of 152 = 55% | sizes, `root-shot.test.ts` | 0 |
| The same, ball already on the bat | 78 of 78 = 100% | same | 0 |
| Ceiling with no slings at all | 87 of 152 = 57% | same | 0 |
| Own-sling failures, mid-bat to tip | 0 | same | 0 |
| Cross shots knocked down (limit 2 of 30) | 0 of 17 contacts | same | 0 |
| **BALL-03**: launch, tap and full charge (v1.0) | 3.183 and 11.937 m/s (3.183, 11.937) | suite, `v1-speeds.test.ts` | 0 |
| Nudge (v1.0) | 1.194 m/s (1.194) | same | 0 |
| Bumper (v1.0) | 5.443 m/s (5.500) | same | 0 |
| Slingshot, both sides (v1.0) | 4.473 m/s (4.500) | same | 0 |
| Kickback (v1.0) | 5.443 m/s (5.500) | same | 0 |
| Top lane by hold: right, middle, left | 57 to 59, 60 to 62, 63 to 67 steps | suite, `skill-shot-e2e.test.ts` | 0 |
| **BALL-05, criterion 4**: forbidden gaps, unexpected resting spots | 0, 0 | sizes, `table-gaps.test.ts` | 0 |
| Smallest open gaps | the chute 0.300 m, funnel to sling 0.325 m, between bumpers 0.461 m | `gapTable` | 0 |
| Stuck after 40 s (limit 6 of 150), open field, seeds 1, 2, 3 | 0, 0, 0 | sizes, `trap-sweep.test.ts` | 0 |
| The same, whole playfield | 0, 0, 0 | same | 0 |
| Escapes in the four soak gates and `flipper-tunnel` | 0 | soak | 0 |
| Early drains sent back, balls taken | 261 of 340 = 77%, 4 | soak, `save-post` | 0 |
| Every failing control still fails | see below | suite | 0 |
| **Criterion 5**: drop bank, from the right bat (at least 4) | 7 | sizes, `pads.test.ts` | 0 |
| Saucer, from the left and the right bat (at least 15 each) | 38, 39 | same | 0 |
| Right orbit from the left bat (at least 4), left orbit from the right bat (at least 1) | 11, 8 | same | 0 |
| Solids inside the reserved places; balls stuck with a solid bank standing | 0; 0 of 150 | same | 0 |
| No review finding without an owner | 21 findings in two rounds, all with a row, none open | ledger | 0 |

The two goals of the shipped size, as printed:

```
[target] cross-shots ball=0.1: met 0 knocked down of 17 contacts, goal at most 2 of 30
[target] root-share ball=0.1: met 83 of 152 clear, goal at least 50%; root flips (d < 0.25) clear 83/152 = 55%, on the bat 78/78 = 100%, ceiling with no slings 87/152 = 57%
```

The check finds 28 resting spots over all bat poses, and all are allowed: on the floor below the drain line, or between a bat that is held up and its funnel wall.

BALL-01 was settled in session 1. BALL-04 and BALL-06 need the user, so they wait for session 2.

### What the gates did

```
[activity] soak ball=0.2 speed=60 seed=24301 cases=210: flips=13882 sweptCases=210 sweptBat0=112 sweptBat1=98 turningHits=36 wall=39861 flipper=23409 flipper1=18310 flipper0=5099
[activity] table-soak ball=0.1 speed=60 seed=24301 cases=210: flips=15480 sweptCases=210 sweptBat0=112 sweptBat1=98 turningHits=51 bumper=1206 chute=6514 slingshot=937 lane=106 wall=47304 flipper=2246 flipper1=761 flipper0=1485 post=156 drain=218 rollover=84
[activity] reactive-table-soak ball=0.1 speed=60 seed=6221060 cases=210: flips=15588 sweptCases=210 sweptBat0=103 sweptBat1=107 turningHits=62 wall=28625 lane=134 slingshot=1012 flipper=3110 flipper1=1654 chute=4925 flipper0=1456 rollover=123 bumper=616 post=124 drain=42 kicks=474 bumperKicks=316 slingKicks=50 postKicks=108
[activity] flipper-tunnel/0.20 ball=0.2 speed=16 seed=24301 cases=210: flips=14863 sweptCases=210 sweptBat0=112 sweptBat1=98 turningHits=87 flipper=22979 flipper0=12870 wall=28236 flipper1=10109 batFirst=210
[activity] flipper-tunnel/0.10 ball=0.1 speed=20 seed=24301 cases=210: flips=16697 sweptCases=210 sweptBat0=112 sweptBat1=98 turningHits=155 flipper=7655 flipper0=2876 wall=59664 flipper1=4779 batFirst=210
[activity] save-post/a ball=0.1: balls=400 early=177 touched=162 sentBack=137 taken=1
[activity] save-post/b ball=0.1: balls=400 early=163 touched=145 sentBack=124 taken=3
[activity] drain-bot/a ball=0.1: balls=400 batHits=2225 flips=2076 trapped=0
[activity] drain-bot/b ball=0.1: balls=400 batHits=2188 flips=2036 trapped=0
```

### The controls that must fail

From full suites at each size on the same commit. The last row comes from a copy of the test that prints the speed.

| Control | What must go wrong | 0.12 m | **0.10 m** | 0.09 m |
|---|---|---|---|---|
| Pre-trim sling | own-sling failures | 26 | **12** | 12 |
| Old sling, left and right bat | speed ratio above 1.1 | 1.890, 1.890 | **1.893, 1.426** | 1.311, 1.311 |
| the same | flips past the limit, of 75 | 9, 9 | **3, 7** | 6, 6 |
| Walled-off inlane (`root-shot`) | kept flips under 6 per bat | 0, 0 | **0, 0** | 0, 0 |
| Walled-off inlane (`sling-pinch`) | live flips at most 60 of 75 | 0, 0 | **0, 0** | 0, 0 |
| CCD off on the table | cases through a wall, of 4 | 2 | **2** | 2 |
| CCD off at bumper 202 | cases through the bumper, of 6 | 5 | **4** | 4 |
| CCD off with the kicks live | failures in 4 cases | 2 | **2** | 2 |
| v1.0 hinge, pocket held by | an unexpected resting spot | 18.3° | **23.4°** | 26.8° |
| v1.0 hinge, seeds 1, 2, 3 | more than 6 of 150 stuck | 16, 22, 19 | **40, 31, 26** | 42, 35, 30 |
| Sub-stepping off | balls through the bat, of 1,000 | 75 | **140** | 185 |
| Ball search off, left and right | steps stuck, of 3,000 | 3,000, 3,000 | **3,000, 3,000** | 3,000, 3,000 |
| `kickbackSpeed: 20` | top speed above 15 m/s | 19.9 | **19.9** | 19.9 |

### The three sizes, and v1.0

| | v1.0 | 0.12 m | **0.10 m, ships** | 0.09 m |
|---|---|---|---|---|
| Root flips that clear | 10 of 142 = 7% | 82 of 148 = 55% | **83 of 152 = 55%** | 82 of 152 = 54% |
| Stuck, all six rows of 150 | 7, 8, 8 in the field; 3, 2, 1 on the whole playfield | 0 | **0** | 0 |
| Bot's mean ball time without the save | 15.81 s ± 0.49 | 14.78 s ± 0.48 | **13.00 s ± 0.45** | 13.49 s ± 0.44 |
| Bot's mean ball time when the save kicks once | 17.29 s | 18.86 s ± 0.48 | **17.53 s ± 0.45** | 17.98 s ± 0.46 |
| Median ball time without the save | 11.1 s | 11.2 s | **8.8 s** | 9.7 s |
| Balls that end within 5 s, without the save | 20.0% | 22.6% | **32.3%** | 29.4% |
| Drained without touching a bat, without the save | 5 = 0.6% | 24 = 3.0% | **112 = 14.0%** | 105 = 13.1% |
| Trapped balls | 22 | 0 | **0** | 0 |
| Early drains sent back above the bats | 208 of 247 = 84% | 229 of 271 = 85% | **261 of 340 = 77%** | 246 of 316 = 78% |
| Fastest ball of the bot | | 16.2 m/s | **16.3 m/s** | 18.3 m/s |
| Full unit suite | | 1,739 passed, 1 skipped | **1,740 passed** | 1,739 passed, 1 skipped |

The v1.0 column was measured earlier (08-08 and round 2) and not again. The skipped test asks for the size of a build without a setting, so it cannot run at another size.

The built script is 312,558 bytes, 78,806 with gzip.

### Numbers that differ from earlier sections

- **Top speed of the `kickbackSpeed: 20` control:** 19.9 m/s at all sizes, 20.0 to 20.1 before. With the normal kickback it is 7.0, 6.6 and 7.1 m/s at 0.12, 0.10 and 0.09 m; before it was 8.5, 7.2 and 6.9. Measured on the code before and after each change: the sling fix (`addb947`) brings it to 7.1, 6.6 and 6.9, and the bar (`3a63008`) does the rest.
- **Flips of the reach probe:** 132 per bat, 129 at 0.12 m, instead of 144. Starts inside the funnel wall are left out (`e687af5`). Every count of a reached place is as in Round 1.
- **Bot:** as in "Round 2, after review round 1". The changes from Round 1 are explained there.
- Everything else equals the earlier sections.

## Session 2

2026-12-24, plan 08-18. Played build: made at `3d5e29a` without a ball setting, so the 0.10 m ball comes from the default. Its src, scripts and index.html are those of `033b087`, the commit measured under "Final". v1.0 was served beside it for comparison.

The message to the user showed what changed since session 1 (the bar with its kick, slings that fire only on their front face) and what to play: one full game at 60 Hz, and one with the 240 Hz screen set to 144 Hz. It listed eight things to look at and the bot's numbers, and it said what follows from each answer. It ended with this question:

"Is this table approved at 60 and at 144 Hz: how the bats feel, how often it drains, and how easy the ball is to follow?"

The user's reply, word for word:

> yes

| Asked in the question | Answer | What follows |
|---|---|---|
| The table at 60 Hz and at 144 Hz | "yes" | Approved at both rates. Nothing is waived |
| How the bats feel | "yes" | BALL-04 |
| How often it drains | "yes" | BALL-04 |
| How easy the ball is to follow | "yes" | BALL-06 |

These were in the message but not in the question, so the "yes" does not settle them by itself:

| In the message | Reply |
|---|---|
| The ball save's bar and its kick | No separate comment |
| Slings that fire only on their front | No separate comment |
| A ball that stops or passes through something | No separate comment |
| The score bar in a narrow window | No separate comment |

The reply does not say how long each game was, or which rate `hz.html` showed.

Final verdict: approved at 60 and 144 Hz, "yes"
