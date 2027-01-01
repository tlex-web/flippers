# Phase 12: measurements

## What one First Light brings

2026-12-31, commit `2040ab2`, the finished rules of the finale on, a jackpot of 75,000 for each main shot (D-10). 100 games of the aiming player that begin at Dawnwarden, seeds 1 to 100. In 98 of them First Light was started; seeds 69 and 83 lost their three balls before a catch.

One First Light, aiming player: 13.50 ± 0.25 jackpots, 1,169,540 ± 19,389 points, 98 First Lights

| | First Lights | Ended on time | Jackpots each | Left orbit | Right orbit | Targets | Saucer | Points each | Balls saved each | Length in s |
|---|---|---|---|---|---|---|---|---|---|---|
| Finished rules | 98 | 98 | **13.50 ± 0.25** | 0.97 | 2.79 | 1.81 | 7.94 | **1,169,540 ± 19,389** | 4.34 ± 0.19 | 48.19 ± 0.10 |
| Research (prototype) | 197 | not counted | 13.45 ± 0.18 | 0.97 | 2.85 | 1.84 | 7.79 | 1,166,364 ± 13,943 | 4.30 ± 0.13 | 48.14 ± 0.06 |

± is the standard error. Jackpots, points, saved balls and length differ from the research by less than one error, so there was nothing to explain before the long run.

**Against a Double Dawn:** 13.50 jackpots are **7.4 times** the 1.83 of a Double Dawn of the same player (11-MEASUREMENTS.md). D-36 asks for clearly more, and the plan for at least three times as many. So 75,000 stays.

- The fewest were 8 jackpots, the most 20. In 92% of the First Lights it was 10 to 18.
- 157,000 of the points are no jackpots: the usual points of everything that was hit.
- The clock is 47 s with its grace. The longest First Light took 51.4 s, because the clock stands while both balls come back.
- The Double Dawn that follows it brings 0.34 jackpots more. They are not in the 13.50.
- More than half of the jackpots come from the saucer. The script shoots a caught ball at it again, because it pays there.

The script compares rules with each other. It does not say how many jackpots a person will get.

```bash
node .planning/phases/12-first-light-finale/measure-players.mjs --players aiming --games 100 --from-dawnwarden --finale-rules on --jobs 5
```

It took 96 s with 5 processes.

## Scripted players

2026-12-31, commit `2040ab2`, all rules on, those of the finale too, seeds 1 to 400 for each player: 1,600 whole games with the finished code. A main shot in First Light pays 75,000 (D-10).

**No forecast for a person:** the script compares rules and players with each other and does not say how often a person gets there.

| Player | Games (seeds) | Points per game | Points per 60 s in play | In play per game | Missions started, done, failed | Rank at the end, 1 to 5 | Longest game |
|---|---|---|---|---|---|---|---|
| idle | 400 (1 to 400) | 43,352 ± 702 | 100,960 ± 1,455 | 25.8 s | 329, 0, 329 | 400, 0, 0, 0, 0 | 6,070 steps |
| bumpers | 400 (1 to 400) | 540,951 ± 22,329 | 330,090 ± 7,529 | 98.3 s | 1,003, 328, 675 | 84, 114, 141, 53, 8 | 59,725 steps |
| aiming | 400 (1 to 400) | 716,643 ± 36,856 | 412,716 ± 12,760 | 104.2 s | 1,059, 442, 617 | 72, 100, 133, 62, 33 | 42,275 steps |
| saucer | 400 (1 to 400) | 1,116,818 ± 55,575 | 405,525 ± 10,455 | 165.2 s | 1,463, 663, 800 | 54, 91, 93, 87, 75 | 103,611 steps |

± is the standard error. The players are those of Phase 11: `idle` never flips, `bumpers` and `saucer` always shoot at the same thing, `aiming` shoots at what blinks. Every game came to its end. The longest needed half of the 200,000 steps at which a game is given up.

**The way to Dawnwarden did not change.** For every player each of the five ranks has as many games as in Phase 11, and `idle` has the same numbers to the last digit.

| Player | Balls locked | Games with a lock | Double Dawns | Jackpots | Jackpots per Double Dawn | Balls saved | Points of one game scatter by |
|---|---|---|---|---|---|---|---|
| idle | 0 | 0 (0.0%) | 0 | 0 | none | 0 | 14,034 |
| bumpers | 283 | 274 (68.5% ± 2.3) | 283 | 377 | 1.33 | 222 | 446,575 |
| aiming | 269 | 263 (65.8% ± 2.4) | 269 | 508 | 1.89 | 317 | 737,120 |
| saucer | 239 | 232 (58.0% ± 2.5) | 239 | 470 | 1.97 | 267 | 1,111,500 |

The jackpots in this table are those of Double Dawn, also of the one that follows a First Light. That one has no start of its own and is not among the Double Dawns, so the jackpots per Double Dawn are a little higher than in Phase 11. What First Light itself brought is apart:

| Player | Games that end at Dawnwarden | Games with a First Light | First Lights | Ended on time | Their jackpots | Jackpots per First Light | Points per First Light | Their balls saved |
|---|---|---|---|---|---|---|---|---|
| idle | 0 | 0 | 0 | 0 | 0 | none | none | 0 |
| bumpers | 8 | 6 | 6 | 6 | 65 | 10.83 ± 1.19 | 984,583 ± 90,779 | 13 |
| aiming | 33 | 26 | 26 | 26 | 357 | 13.73 ± 0.49 | 1,191,462 ± 36,911 | 109 |
| saucer | 75 | 65 | 65 | 65 | 865 | 13.31 ± 0.31 | 1,160,205 ± 23,530 | 299 |

No game had a second First Light. The points per game with their errors, and the number of First Lights, are those of the research to the last digit. It had played the 116 games that reach Dawnwarden on a prototype.

### Does the score still pay for what the game asks for (D-35)?

| 11 D-32 | Asked | Phase 11 | Measured now | |
|---|---|---|---|---|
| Aiming against bumpers, per game | at least 1.15 | 1.180 ± 0.056 | **1.325** ± 0.087 | kept |
| Aiming against idle, per game | at least 4 | 14.06 ± 0.55 | **16.53** ± 0.89 | kept |
| Saucer against aiming, per minute | at most 1.15 | 0.904 ± 0.020 | **0.983** ± 0.040 | kept |

Saucer against aiming per game is 1.56 ± 0.11 and is not judged (1.41 in Phase 11).

All three hold for the means, so no other value was tried. Aiming leads the bumpers by more than before, because it gets to First Light four times as often. The saucer comes closer to aiming per minute, because it gets there more often still.

### If the gate judged whole games

Every full check plays 100 games of each player and compares their means with a reference. With the numbers above as the reference, its limits would be these, two errors of the difference away. **They are not used:** see the next section.

| Player | Judged | Reference (400 games) | Floor | Ceiling | Distance | Phase 11 | Seeds 1 to 100 of this run |
|---|---|---|---|---|---|---|---|
| idle | Points per game | 43,352 ± 702 | 40,213 | 46,491 | 7% | 7% | 43,507 |
| bumpers | Points per game | 540,951 ± 22,329 | 441,093 | 640,809 | 18% | 14% | 539,419 |
| aiming | Points per game | 716,643 ± 36,856 | 551,818 | 881,468 | 23% | 16% | 664,664 |
| aiming | Points per 60 s | 412,716 ± 12,760 | 355,652 | 469,780 | 14% | 8% | 393,427 |
| saucer | Points per 60 s | 405,525 ± 10,455 | 358,769 | 452,281 | 12% | 6% | 379,271 |

The limits would be up to twice as wide, because First Light is a rare event with a large payout. The aiming player has one in 26 of 400 games, and it alone pays 1.2 million, where a game without it pays 549,000. So one game scatters by 737,000 points, 431,000 before. In the 100 games of the gate there are 3 First Lights of the aiming player and 11 of the saucer player. One more or one less moves the mean by 12,000 points.

**At the limits of the gate:**

- Aiming against idle is at least 11.87, so the 4 hold there too.
- Aiming against bumpers was never asked there. At worst a run passes in which aiming pays 0.86 times what the bumpers pay (0.87 in Phase 11).
- **Saucer against aiming per minute is 1.272 there, above 1.15** (1.041 in Phase 11). `mission-scores.test.ts` asks for this one also at the limits, so it failed with this reference. The rule of 11 D-32 itself holds, with 0.983. But 100 whole games can no longer show it at every place where they pass.
- The control "aiming passes on its reference and fails far from it on both sides" failed too: it moves the points by 20%, and the limits of points per game are 23% away.

### What the gate judges: points and time without First Light

*User, 2026-12-31, asked by the orchestrator after plan 12-12 had stopped:* **count First Light separately.** What the user was told about it, word for word: "The check judges points and time without First Light, and First Light keeps its own check, which already exists. Worst case 1.11, no limit moves, and the check takes no longer. It would no longer notice if First Light were reached more often, or paid the saucer or bumper player more." The other two ways were 450 games in the gate for two of the players, or to drop the question at the limits.

The three ratios above stay on whole games. The gate compares its 100 games with these means of the same 1,600:

| Player | Without First Light | Reference (400 games) | Floor | Ceiling | Distance | Seeds 1 to 100 of this run |
|---|---|---|---|---|---|---|
| idle | Points per game | 43,352 ± 702 | 40,213 | 46,491 | 7% | 43,507 |
| bumpers | Points per game | 526,182 ± 18,576 | 443,108 | 609,256 | 16% | 520,640 |
| aiming | Points per game | 639,198 ± 25,136 | 526,786 | 751,610 | 18% | 630,936 |
| aiming | Points per 60 s | 379,233 ± 7,973 | 343,577 | 414,889 | 9% | 378,730 |
| saucer | Points per 60 s | 353,398 ± 6,341 | 325,040 | 381,756 | 8% | 337,433 |

Points per game of the saucer are not judged: 928,285 ± 37,249 without First Light. These numbers are **not** what a whole game pays. That stands in the first table.

**How they were worked out.** From each game with a First Light, everything it scored from the start of First Light to its end is taken off its points, and the seconds in play of the same steps off its time. The mission values that are double afterwards and the Double Dawn that follows stay in. A First Light has 46.99 s in play. The counter of these seconds, `firstLightInPlay`, came after the 1,600 games. So all 97 games with a First Light were played again with it, and the games 1 to 50 of each player besides, 290 in all: every other number is the same, and the seconds are those that a separate count had given. In the other games they are 0. Error, floor and ceiling follow the formulas of before (`summarizeGames()`, `limitsOf()`), with 100 games and two errors as before.

**At the limits of the gate:**

| 11 D-32 | Asked | At the limits | Means without First Light | |
|---|---|---|---|---|
| Saucer against aiming, per minute | at most 1.15 | **1.111** (1.041 in Phase 11) | 0.932 ± 0.026 | holds there |
| Aiming against idle, per game | at least 4 | **11.33** (11.04) | 14.74 ± 0.63 | holds there |
| Aiming against bumpers, per game | not asked there | 0.86 (0.87) | 1.215 ± 0.064 | |

**What this gate does not see, and what does:**

| | Seen by |
|---|---|
| What one First Light pays the aiming player | The probe, 40 games from Dawnwarden in every soak run. It judges the jackpots, with limits three errors away |
| What one First Light pays the saucer or the bumper player | Nothing. It is printed as part of `wholeScore` and not judged |
| How often a whole game comes to a First Light | Nothing. `firstLights` is printed and not judged |

How far that would have to go: if all else stays, whole games pass the 1.15 only when First Light pays the saucer player more than twice as much as now, or when that player comes to it about 2.5 times as often. If it paid the aiming player nothing at all, the ratio would be 1.10.

### For the user

- An average whole game of the aiming player pays 717,000 points, 610,000 before the finale. Without a First Light it is 549,000, and with one 3.1 million.
- One First Light pays 1.17 million, about twice such a game without it.
- With 40,000 instead of 75,000 for each main shot, one First Light would pay about 700,000. The three ratios would be 1.281 ± 0.077, 15.8 and 0.958 ± 0.032, so that value keeps them too. *Measured on a prototype by the research, not here.*

### How it was measured

```bash
node .planning/phases/12-first-light-finale/measure-players.mjs --games 400 --finale-rules on --jobs 5 --out <file outside the repo> --resume
```

It took 36 minutes with 5 processes, in one piece. The script checks that every seed came once for each player, and sums up with `summarizeGames()`, as the gate does.

## Changes since the review

None that a player can notice. Plan 12-16 changed comments, the title of a test and one test (`66766c0`, `be42125`, `1b610bf`). No point, time, count, lamp, text or sound is another one, so the players and the seed of the game to record were not measured or searched again.

*Before the play session.* Two changes are ready and need the user's word in 12-18. They are built in since then, see "Play session". They stand in `12-REVIEW-LEDGER.md` under "Prepared for 12-18". Neither moves a ball or a point.

- **R1-IN-04:** is the chord at the end of the start of First Light too loud? On a device with 44.1 kHz it is 1.8 dB louder than elsewhere. With the change it is equally loud on both, and 2 to 3 dB softer.
- **R1-IN-05:** was it understood after First Light that the missions pay double? In 13 of 42 played ones the text was covered for a part of its 1.5 s, or all of it. With the change it waits for a free line and could be read for its whole time in all 42.

## Play session

2026-12-31, plan 12-18. Played commit: `04c0990`, whose game code is that of `1b610bf`. Four production builds side by side, served by `play-session.mjs`: "game 1", Dawnwarden from the first ball (port 5181), "game 2", the finished game as it is (5180), "game 3", game 1 with the two changes that `12-REVIEW-LEDGER.md` has under "Prepared for 12-18" (5183), and the last code before this phase (5182). The start page showed whether the browser reports reduced motion, one page the rate of the screen, and one the pictures of `look/LOOK.md`.

Rates: 60 and 144 Hz, by the user's own words. What the rate page showed was not said.

Motion: not said. So nobody knows whether motion was reduced in the user's browser, and with it whether the lamps came on one after the other at the start of First Light.

Shortly before the session the computer was about half busy with other programs.

The orchestrator sent the link and the questions after 14:41. The message named 1.17 million for one First Light of the scripted player, 717,000 for its average whole game, 26 of its 400 games with one, and "Your games may go differently". It also said that after a tilt missions still pay double and that no text says so, on purpose. About the changes: "If you choose anything from game 3, I'll build it in and check it. You've already played it there, so you can skip a second session by saying 'no second look needed'." It ended with: "Do you approve the game, so that I can record it once as the reference for all later work?" The reply, word for word and complete:

> defaults approved, look ok

That left four things open. The orchestrator asked them in a question dialog. Question and picked option, word for word:

| Question | Answer |
|---|---|
| "At which refresh rates did you play First Light?" | "60 and 144 Hz" |
| "Did the game ever stutter while you played?" | "No stutter" |
| "Which version of the start chord and the text MISSIONS PAY DOUBLE goes into the game?" | "Both from game 3 (Recommended)" |
| "If I build in something from game 3, do you want to play again before I record the game?" | "No second look needed (Recommended)" |

"defaults" covers what had a named default or a recommendation. "look ok" is the answer that the page with the pictures asks for ("looks ok"), and covers its seven rows. What the message put under "Only mention these if something's off" and the user did not name is "not commented" and not approved one by one.

| Asked | Answer | What follows |
|---|---|---|
| A. Did it stutter, and at which rate? | "No stutter" | The user's impression, and no measurement. See below |
| B. The start chord: "as in game 1, or softer as in game 3?" The message recommended neither, the option in the dialog was marked as recommended | "Both from game 3 (Recommended)" | R1-IN-04 is built in |
| C. `MISSIONS PAY DOUBLE`: "as in game 1, or as in game 3, where it waits for a free line? I recommend game 3." | "Both from game 3 (Recommended)" | R1-IN-05 is built in |
| D. The value: "keep 75,000 per shot, or take 40,000? I recommend 75,000" | "defaults approved" | 75,000 stays |
| E. The plunger of a ball that starts by itself: "should it pull longer in First Light? It still pulls for about 60 ms, because a longer pull needs a longer pause before the launch." | "defaults approved" | It stays as it is (D-30) |
| The end of the story, or another multiball? | Not commented | Stays |
| What starts First Light, and what a dim star means | Not commented for the play. The pictures of both stars: "look ok" | Stays |
| Following both balls, and seeing where to shoot | Not commented for the play. The picture of the whole table lit: "look ok" | Stays |
| The size of the jackpot effect | Not commented for the play. Its three rows of pictures: "look ok" | Stays |
| The new sounds | Not commented, but for the chord in B | Stay |
| Did the ending make sense? | Not commented, but for the text in C | Stays |
| The line under the mission in Double Dawn | Not commented for the play. Its row of pictures: "look ok" | Stays |
| The pictures, seven rows | "look ok" | Stay |
| Is motion reduced? | Not said | Not known |

**The time of a frame.** "No stutter" is what the user saw. That a frame keeps 16.7 ms at 60 Hz or 6.9 ms at 144 Hz was not shown, and this session does not show it either. The decision about it is in `look/LOOK.md`, "The busiest moments".

The decision lines before the changes were in:

First Light value: fine
Self-start plunger: fine
Look and sound: change, the start chord and `MISSIONS PAY DOUBLE` as in game 3, "Both from game 3 (Recommended)"
Final verdict: open, the two changes of game 3 are not in the game yet, "defaults approved, look ok"

### The two changes are in

| Change | Commit |
|---|---|
| R1-IN-04, the chord | `69e76e1` |
| R1-IN-05, `MISSIONS PAY DOUBLE` | `655a04c` |

- **It is the build that was served as game 3.** `655a04c` with the start at Dawnwarden in a copy builds the very script of game 3, byte for byte (`index-nEaVO-H1.js`, SHA-256 `aae349b5bf25a7a9...`). The page around it has not changed since `04c0990`. So the waiver of the second look covers this build. The game itself, without that start, is `index-BUf_P49v.js`.
- **Nothing measured has to be measured again.** The two commits change `src/audio/recipes.ts`, `src/ui/hud.ts` and their tests, and nothing under `src/game`, `src/physics`, `src/table`, `src/harness`, `src/input`, `src/render` or `src/sandbox`. None of the 162 files that `src/harness` with its tests imports, directly or through others, is the HUD or the recipes, so no recording, no number of a player and not the seed of the game to record can move. The frame time of 12-17 belongs to this build too.
- **HUD in all windows** (`look/hud-widths.mjs`): 864 pages measured, 0 problems.
- **Full check with build and sizes on `655a04c`:** `gate.mjs --sizes`, the same checks in 25 parts: `655a04c (code 736a7e034e): ALL PASSED (sizes too)`, 125 test files with 5,407 tests and 47 soak files with 48 tests. In the first pass three parts failed, each only by time limits. The computer had gone to standby between 16:06 and 17:26. The three parts were run again and passed, and no limit was moved.

First Light value: fine
Self-start plunger: fine
Look and sound: fine
Final verdict: approved at 60 and 144 Hz, "defaults approved, look ok"
Approved build: 655a04c, "No second look needed (Recommended)"

The words behind the verdict are the reply and the picked options "60 and 144 Hz", "No stutter", "Both from game 3 (Recommended)" and "No second look needed (Recommended)". The game may be recorded once (12-19).

### Recorded

2026-12-31, plan 12-19, `1b7367f`. The recorder ran on `7d881a8`. Between `655a04c` and that commit only documents changed. The set `v1.1-first-light` is closed, like the four older ones, and `replay-first-light.test.ts` compares the game bit for bit at 60, 120 and 144 Hz.

- Seed 370, 23,507 rows, Node v26.15.1, final score 2,958,000.
- One First Light: 16 jackpots (left orbit 1, right orbit 2, targets 3, saucer 10), 1,200,000 points for them, two saved balls that started by themselves, the end on time, and one mission started after it.
- It has no two jackpots on one step, no mission completed at its raised value, no lock lit during First Light, no last chance, no tilt and no second First Light.
