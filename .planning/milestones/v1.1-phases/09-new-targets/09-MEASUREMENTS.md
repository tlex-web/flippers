# Phase 9: Measurements

Every number comes from a printed line of the named test, at the 0.10 m ball that ships. "Before" is the approved table (`V11_TABLE_SPEC`), "after" the shipped one with the drop bank and its guide.

## Full plunge

Plan 09-11, 2026-12-24, on the table of commit `b6a82d0`. Printed by `npx vitest run src/harness/plunge-guide.test.ts --reporter=default`, with the bats at rest and the ball save off. A hold of 80 steps or longer is a full charge, so 81 is the same launch as 80.

**For the user (D-03):** the full plunge still comes through the left inlane to the left bat after 2.6 seconds, but it brushes the left sling first and arrives at 3.6 instead of 2.9 m/s, because a wall above the new targets leads it past them.

| Hold (steps) | Before: time, speed, place on the left bat | After: time, speed, place on the left bat | What changed on the way |
|---|---|---|---|
| 76 | 2.66 s, 3.44 m/s, 0.24 m along | 3.38 s, 2.14 m/s, 0.15 m along | sling before and after the inlane, then the wall behind the hinge; 0.7 s later and slower |
| 77 | 2.66 s, 3.19 m/s, 0.28 m along | 2.85 s, 3.20 m/s, 0.17 m along | sling before the inlane instead of after it |
| 78 | 2.54 s, 3.76 m/s, 0.22 m along | 2.64 s, 3.84 m/s, 0.27 m along | the same |
| 79 | 2.62 s, 3.03 m/s, 0.29 m along | 2.60 s, 3.82 m/s, 0.25 m along | the same |
| 80 | 2.62 s, 2.93 m/s, 0.30 m along | 2.60 s, 3.60 m/s, 0.18 m along | the same |
| 81 | 2.62 s, 2.93 m/s, 0.30 m along | 2.60 s, 3.60 m/s, 0.18 m along | the same |

At full charge the brush of the sling is too soft to score. The first scoring switch is still not a top lane, so a full plunge is never a skill shot (`skill-shot-e2e.test.ts`).

| Check | Result |
|---|---|
| Holds 76 to 81, bats at rest and flipped for 24 steps at 8 moments each | 54 of 54 reach the left bat first, touch no target and do not drain |
| 300 bot balls, seeds 1000 to 1299, holds 76 to 80 in turn, save off (one-off probe on the same table, not kept) | 300 of 300 left bat first, 0 drained untouched, 0 touched a target. The same bot on the approved table: also 300, 0, 0 |
| Holds 51 to 75 | none touches a target. **Hold 65 touches the guide**, long after its top lane, off a bumper. The research and the plan say no hold below 76 does |
| Control, slope 0.40 | all six holds drain after 2.47 to 2.63 s without touching a bat |
| Control, no guide | all six holds hit target 720 first, at 4.24 to 4.53 m/s |

**The left bat is not certain at every single moment of a flip.** A bat that moves far away changes the last digits of the ball's path, and the guide magnifies them. A one-off probe began a press of both bats at every step from the release to the arrival, for the holds 76 to 80 and five lengths of the press:

| | Before | After |
|---|---|---|
| Plunges played | 7,880 | 8,465 |
| Not on the left bat first | 0 | 19 = 0.2% |
| Of those, drained | 0 | 6, all of hold 79 with both bats held up to the end |
| Touched a target | 0 | 0 |

17 of the 19 are of hold 79 (of 1,565) and 2 of hold 77 (of 1,715). The other 13 came to the right bat instead. So the plan's sentence "with the bats flipped at any moment" holds for 8 moments per hold, but not for every step. The shape was not changed for it (D-01).

### What else the guide changes

| | Before | After | Limit |
|---|---|---|---|
| Orbits paid from the right bat, of 144 starts (`orbit-shots.test.ts`) | 17 | 15 | at least 9 |
| Orbits paid from the left bat | 21 | 21 | at least 15 |
| Launches that go up over an orbit line, off a bumper, and pay nothing | holds 58, 59, 63 | holds 58, 59, 63, 65 | none may pay |
| How far the guide reaches into the left orbit lane (`pads.test.ts`) | | 0.0145 m | at most 0.02 m |

## Bank

Plan 09-11, measured on commit `15bff24`. The table is that of `b6a82d0`.

| What | Result | Printed by |
|---|---|---|
| Flips of the right bat that drop a target within 2.5 s | 15 of 132 = 11.4%; 720, 721 and 722 fell 5, 4 and 7 times | `drop-bank.table.test.ts` |
| The same on a finer grid and followed for 10 s, once (11 rolling speeds instead of 3) | 66 of 484 = 13.6%; 14, 23 and 34 times | a first version of the same test |
| Flips of the right bat that meet a target before any other solid (at least 4) | 7 of 132 | `pads.test.ts` |
| Bank raised into a ball at x 0.105 without the clear test (control) | the ball jumps 0.070 m in one step, at each target | `drop-bank.table.test.ts` |
| Bank that has to wait for a ball beside it | rises 24 to 64 steps late, with the ball 0.122 to 0.128 m away; its path is the same bit for bit | the same |

### Cross shots

As printed by `root-shot.test.ts` in the size checks of `npm run check -- --build --sizes` on `15bff24` (exit 0). The limit is 30 contacts and 2 knocked down (D-29), and it stays.

```
[target] cross-shots ball=0.12: met 0 knocked down of 16 contacts, goal at most 2 of 30
[target] cross-shots ball=0.1: met 0 knocked down of 17 contacts, goal at most 2 of 30
[target] cross-shots ball=0.09: met 0 knocked down of 18 contacts, goal at most 2 of 30
```

At 0.10 m that is the same 17 and 0 as before the bank. The root share is unchanged too, 83 of 152.

### Gaps, traps and the sizes that do not ship

| | 0.12 m | **0.10 m, ships** | 0.09 m |
|---|---|---|---|
| Forbidden gaps between approved elements | 0 | **0** | 0 |
| Forbidden gaps at the guide or a target, all targets up | 2 | **0** | 0 |
| Unexpected resting spots | 0 | **0** | 0 |
| Balls stuck, all six sweeps of 150 | 0 | **0** | 0 |

The two gaps at 0.12 m are guide 160 to target 721 and target 720 to 722, 0.260 m each. That ball needs 0.29 m to pass freely. While the target between them stands it fills the gap, and no ball was stuck. As planned, the bank does not move for a size that does not ship: the new parts are judged at 0.10 m, the approved ones at all three sizes.

## Bank up and down

Plan 09-13, 2026-12-24 (D-29). All numbers are from commit `c6d19fd`, at the 0.10 m ball. "Up" is the shipped table with the three targets standing. "Down" is the same table without them. "Before" is the approved table, played by the same code on the same commit.

**No limit had to change.** With the bank down the table is as safe as with the bank up, and the bot's balls last as long.

### Drain bot and ball save

800 balls, seeds 1000 to 1399 (part a) and 5000 to 5399 (part b). The counts for up and down are printed by the soak gates of `npm run check -- --build --sizes`. The seconds and the column "before" come from a one-off run of the same functions.

| | Before | Up | Down | Limit |
|---|---|---|---|---|
| Mean ball time, a | 13.23 s ± 0.67 | 12.37 s ± 0.63 | 12.67 s ± 0.61 | none, on purpose |
| Mean ball time, b | 12.76 s ± 0.61 | 12.21 s ± 0.55 | 12.18 s ± 0.57 | none |
| Mean ball time, both | 13.00 s ± 0.45 | 12.29 s ± 0.42 | 12.43 s ± 0.42 | none |
| Untouched by a bat, a and b | 14.8%, 13.3% | 15.5%, 14.8% | 15.3%, 14.5% | none |
| Balls trapped | 0 | 0 | 0 | none |
| Early drains sent back, a | 137 of 177 = 77.4% | 143 of 183 = 78.1% | 141 of 180 = 78.3% | at least 67% |
| Early drains sent back, b | 124 of 163 = 76.1% | 132 of 168 = 78.6% | 132 of 171 = 77.2% | at least 67% |
| Taken although still in play, a and b | 1, 3 | 3, 0 | 3, 0 | at most 6 |

"Before" is the 13.00 s ± 0.45 that 08-MEASUREMENTS.md gives for the played build. Ball by ball the new table is 0.70 s ± 0.44 shorter with the bank up and 0.57 s ± 0.41 shorter with it down. That is 1.6 and 1.4 errors, so it may be chance. Down against up is 0.14 s ± 0.31.

### The four soak runs

Printed by the same check. Each run is 210 launches of 3 seconds at up to 60 m/s. "Behind the bank" counts the steps in which the ball's center is at x below 0.15 m between y 2.18 and 2.84, where a standing target would be in its way.

| Run | Simulated | Escapes | Steps behind the bank | Targets fell, bank rose |
|---|---|---|---|---|
| `table-soak`, up | 630 s | 0 | 0 | the plain run has no rules |
| `table-soak-down` | 630 s | 0 | 100 | no targets |
| `reactive-table-soak`, falling and rising | 630 s | 0 | **0** | 39, 36 |
| `reactive-table-soak-down` | 630 s | 0 | 99 | no targets |

In the run with falling targets no ball came back to the place of one. That is rare: about 1 launch in 100 aimed at the bank does it. So `reactive-soak.test.ts` plays 8 such launches (10 drops, 9 rises, 18 steps behind the bank, 0 escapes). A one-off search with 2,000 aimed launches of 1 second, on the code of `ad590af`, had 831 drops, 757 rises and 0 escapes.

| Control | Result |
|---|---|
| Those 8 launches, judged by the walls the world began with | 8 escapes that are none, at x 0.097 to 0.116 and y 2.27 to 2.88 |
| Walls read after the step instead of before it | a target that rises right behind a fast ball counts as an escape |
| The run "down" played with the bank up | fails, 0 steps behind the bank |
| A run with the bank down left out, or `bank-down` silent | `npm run check` fails and names it |

### Gaps, resting spots and traps in all eight states

Printed by `table-gaps.test.ts` and `trap-sweep.test.ts` in the size checks.

| Down | Forbidden gaps | Unexpected resting spots | Stuck of 150 | Drained of 150 |
|---|---|---|---|---|
| none | 0 | 0 | 0 in each of six sweeps | 148 to 150 |
| 720 | 0 | 0 | 0 | 150 |
| 721 | 0 | 0 | 0 | 150 |
| 720, 721 | 0 | 0 | 0 | 150 |
| 722 | 0 | 0 | 0 | 150 |
| 720, 722 | 0 | 0 | 0 | 150 |
| 721, 722 | 0 | 0 | 0 | 150 |
| 720, 721, 722 | 0 | 0 | 0 | 150 |

Control: a guide that ends at y 2.17 instead of 2.15 leaves 0.240 m to target 721 when 720 is down, and that is reported as forbidden.

At 0.09 m the eight states have no forbidden gap either. At 0.12 m the two gaps of "Gaps, traps and the sizes that do not ship" are open holes once the target between them is down: guide 160 to 721 with 720 down, and 720 to 722 with 721 down, 0.260 m each. That ball does not ship, so they are not judged. No ball was stuck there, in any state, at 0.12 or 0.09 m.

### Cross shots with the bank

| | Before | Up | Down | Cap (D-29) |
|---|---|---|---|---|
| Cross shots that meet the other sling | 17 | 17 | 17 | 30 |
| Of those, knocked down | 0 | 0 | 0 | 2 |

**The cap of 30 and 2 stays.** The up column is printed by `root-shot.test.ts`, the other two by a one-off run of the same probe. At 0.12 and 0.09 m it is 16 and 18 contacts, 0 knocked down.

## Saucer

Plan 09-18, 2026-12-24 (D-13 to D-15, D-17, D-29). All numbers are from commit `c3dbb62`, at the 0.10 m ball. "Shipped" is the cup at (1.45, 4.60) with a capture radius of 0.08 m that sends the ball off at 0.85 m/s.

**For the first play session:** the shipped place keeps every limit of D-15. The place at y 4.35 breaks them at both radii: fewer than half of the catches come straight from a bat, clearly fewer balls drain untouched, and balls last about a quarter longer.

### What the cup does to the bot's balls

3,200 balls per row, seeds 1000 to 4199, without the time in the cup. Played with `saucer-a` and `saucer-b` by hand, 1,600 balls each (`SAUCER_BOT_BALLS=1600` and the other settings). "Varied" means that each eject differs by up to 10% in speed and 5 degrees, seeded; the game itself never varies one. All columns but the last are with the drop bank standing at the start.

| Cup y, radius, eject | Mean ball | Against no cup | Untouched | Catches per ball | Direct | Returns | Direct, bank down |
|---|---|---|---|---|---|---|---|
| no cup | 12.18 s ± 0.21 | | 15.0% | | | | |
| **4.60, 0.08 m, 0.85 m/s varied (shipped)** | 13.71 s ± 0.24 | +12.5% | 14.8% | 0.77 | 62.6% | 0 | 63.4% |
| 4.60, 0.08 m, 0.85 m/s, always the same (as in the game) | 12.20 s ± 0.20 | +0.2% | 14.8% | 0.66 | 63.3% | 0 | 62.9% |
| 4.35, 0.08 m, 0.70 m/s varied | 15.09 s ± 0.25 | +23.9% | 10.9% | 0.88 | 48.3% | 0 | 46.8% |
| 4.35, 0.10 m, 0.70 m/s varied | 15.66 s ± 0.27 | +28.6% | 10.5% | 1.10 | 48.7% | 0 | 47.5% |

- "Direct" means that the ball hit nothing solid between its last bat contact and the cup. The error of these shares is about 1 point, that of the untouched shares 0.6.
- No eject came back to the cup or drained before a bat touched the ball, in any row, with the bank up or down.
- Rows 1, 2, 3 and 5 give the same numbers as the measurements of 09-16. The row at 4.35 with 0.08 m is new.
- **The +0.2% is partly luck.** The bot answers an eject that never changes with nearly the same shot. At 0.80 m/s the same cup gave +17.5% (09-16). So the varied rows are the ones to compare.

| Limit (D-15) | 4.60, 0.08 m | 4.35, 0.08 m | 4.35, 0.10 m |
|---|---|---|---|
| At least half of the catches direct | kept, 62.6% | **broken**, 48.3% | **broken**, 48.7% |
| Mean ball at most 15% longer, eject varied | kept, +12.5% | **broken**, +23.9% | **broken**, +28.6% |
| Untouched share moves by at most 2.5 points | kept, 0.2 | **broken**, 4.1 fewer | **broken**, 4.5 fewer |

What this says about D-15: the shipped place passes and y 4.35 does not. The smaller cup shortens the balls a little there, but does not bring the place within any of the three limits. The user accepted about 12% longer balls; 15% is that number plus the error of the run, set for the shipped place.

**The bot does not aim.** Its seconds only compare tables and are not how long a person's ball lasts, and a person's share of direct catches will differ.

### What it catches

Aimed flips of 440 starts per bat with a full flip and as many with a weak one, and 60 balls from above. "On line" means that the ball's way passes within 0.9 of the capture radius. The shipped column is printed by `saucer.test.ts`, the others by a one-off run of the same code.

| On-line balls caught | 4.60, 0.08 m | 4.35, 0.08 m | 4.35, 0.10 m |
|---|---|---|---|
| Left bat, full flip | 80 of 80 | 67 of 67 | 82 of 82 |
| Right bat, full flip | 82 of 82 | 73 of 73 | 87 of 87 |
| Left bat, weak flip | 177 of 177 | 124 of 124 | 156 of 156 |
| Right bat, weak flip | 163 of 163 | 164 of 164 | 203 of 203 |
| From above | 60 of 60 | 60 of 60 | 60 of 60 |
| Share caught | 100% | 100% | 100% |
| Slowest and fastest shot | 4.5, 14.7 m/s | 3.4, 14.6 m/s | 3.1, 14.6 m/s |
| Control: missed when judged at the end of each step | 9 of 562 | 8 of 488 | 2 of 588 |

### Where the eject goes

121 variations each: 11 speeds from -20 to +20% by 11 angles from -10 to +10 degrees, with both bats at rest and no kicks.

| From y | Eject | Left bat first | Right bat first | Drained without a bat | Back to the cup | Last one drained, bats dead |
|---|---|---|---|---|---|---|
| 4.60 (shipped) | 0.85 m/s | 121 | 0 | 0 | 0 | after 1.69 s |
| 4.35 | 0.70 m/s | 121 | 0 | 0 | 0 | after 1.67 s |
| 4.35, control | 1.00 m/s | 117 | 0 | 4 | 0 | not looked at |

### What it costs the orbits

Paid orbit shots of 144 starts per bat, from a one-off run of the probe in `orbit-shots.test.ts`. Its floors of 15 and 9 hold for the shipped table only.

| Cup | Right orbit from the left bat | Left orbit from the right bat |
|---|---|---|
| no cup | 21 | 15 |
| 4.60, 0.08 m (shipped) | 19 | 12 |
| 4.35, 0.08 m | 21 | 15 |
| 4.35, 0.10 m | 21 | 15 |

## Session 1

2026-12-24, plan 09-21. Played commit: `d58091f`, whose game is that of `1c16a9c`: everything after it touches only `.planning`. Three production builds side by side: A with the cup at (1.45, 4.60), B with the cup at (1.45, 4.35) and an eject of 0.70 instead of 0.85 m/s, and the approved table, `3d5e29a`.

The question: "Does the saucer stay at the place you chose by its numbers, A, or is B better now that you can play both? And are the changed full plunge and the new wall above the targets fine?"

The user's reply, word for word:

> A, plunge ok, wall ok

Before it, when the start page had said how to switch the motion on: "animation effects are on, send me the links". The Windows setting was read right after that and was on, so the spinner, the targets and the shake could be seen moving.

The message before the reply showed, for A and B, how much longer the bot's ball lasts, the catches per ball, the share straight from a bat and the orbit shots. It said that A had been chosen from numbers alone and was still open. For the plunge it named 3.6 instead of 2.9 m/s, up to 3.4 s just below full power, and the 19 of 8,465 launches that miss the left bat, 6 of them drained. The reply does not say how long each build was played or how many balls were caught in it.

| Question | Answer | What follows |
|---|---|---|
| Place of the saucer, A or B | "A" | Stays at (1.45, 4.60) with radius 0.08 m and an eject of 0.85 m/s. Nothing changes |
| The changed full plunge (D-03) | "plunge ok" | The guide keeps its slope of 0.21 |
| The wall above the targets (D-01) | "wall ok" | Stays as it is |
| Catch: too hard to hit, or too often without aiming? | Not commented | Asked again in session 2 |
| Balls that roll over the hole without a catch, about one in three of those that cross it: does it look wrong? | Not commented | Asked again in session 2 |
| Hold of one second, and the eject to the left bat | Not commented | Asked again in session 2 |
| The three sounds of the cup: catch, warning, eject. Is the warning heard rising from its start? | Not commented | Asked again in session 2 |
| Loudness of the fanfare when the bank is cleared | Not commented | Asked again in session 2 |
| The shake of a hit target or a catch, which is too small to be seen (09-20) | Not commented. The user had been asked to say so if they miss it | Asked again in session 2 |

"Not commented" is not an approval.

**For session 2 (09-25).** Open are the catch, the balls that roll over the hole, the hold, the eject, the three sounds of the cup with the warning tone, the loudness of the fanfare, and the shake that cannot be seen.

### Decisions of session 1

Saucer place: A (1.45, 4.60)

Catch and eject: not commented

Full plunge: fine

Guide wall: fine

Other changes: none

Session 1 verdict: go on, "A, plunge ok, wall ok"

## After session 1

2026-12-24, plan 09-22. Session 1 asks for no change, so no source file changed because of it.

| Decision line | Before | After |
|---|---|---|
| Saucer place: A (1.45, 4.60) | Center (1.45, 4.60), radius 0.08 m | Nothing to change |
| Catch and eject: not commented | Hold 120 steps (1 s), eject 0.85 m/s to the left | Nothing to change. Asked again in session 2 |
| Full plunge: fine | Guide with a slope of 0.21 | Nothing to change |
| Guide wall: fine | Guide with a slope of 0.21 | Nothing to change |
| Other changes: none | | Nothing to change |
| Session 1 verdict: go on | | The table goes on to session 2 as it was played |

No limit changed either: the clearance around the cup and the share of direct catches are those the gates had in session 1.

`npm run check -- --build --sizes` on `ba6da4e`: exit 0, all ten checks. `src`, `scripts` and `index.html` are the same there as in the played commit `d58091f`.

## Changes since session 1

Everything since the build of session 1 (`d58091f`) that the user could notice, from plan 09-24 (2026-12-24).

- **Fewer points in a rare case (R1-WR-01).** If a ball drains within about two seconds of turning the spinner and you skip the bonus count, the spinner is still turning when the next ball is served. Those last turns used to pay the new ball 100 points each, with a tick. Now they pay nothing and make no sound. The spinner itself runs down as before. How a ball rolls has not changed: six whole games of the seeded player are the same on every step.

  *Correction, 2026-12-25 (review round 2), after the user had played:* skipping the bonus count is not the only way there, because a plate can turn for up to 256 steps and the next serve also comes sooner than that after a tilt (120 steps), with an empty bonus count (60) and with a count of one or two rows (168 and 216).

**There is nothing else to notice.** The table, the speeds, the look and the sounds are those of session 1. The other changes to the shipped code are comments, two functions that were never called, and a stricter type. Everything else of 09-24 is in tests, in the recorder and in the check.

Probes run again after the rule change, all in `npm run check`: plunge guide, orbit shots, soaks and bots with the bank up and down, and saucer. The soaks and bots print the same counts as right before it, and the orbit shots are still 19 and 12.

## Session 2

2026-12-24, plan 09-25. Played commit: `d969553`, script `index-BvVotPyO.js`. Its game is that of `6e9b56c`: everything after it touches only `.planning`. Beside it stood the table approved before, `3d5e29a`. Rates: 60 and 144 Hz, both named in the reply. The Windows animation effects were on when the links were sent (read True), so motion could be judged.

The question: "Do you approve this table at 60 and at 144 Hz, and do the five look corrections stay?"

The user's reply, word for word (the message ended with a stray quotation mark):

> approved 60 and 144, look ok

The message before it said that this computer's display ends at 60 Hz, that 144 Hz is played on the user's 240 Hz screen set to 144, what had changed since session 1, and that anything not mentioned is recorded as "not commented". It asked twelve things:

| Question | Answer | What follows |
|---|---|---|
| The table at 60 Hz and at 144 Hz | "approved 60 and 144" | Approved at both rates. Nothing is waived |
| The five look corrections, before and after | "look ok" | All five stay |
| Bats, plunger and drains: still the game approved before? | Not commented on its own | Stays |
| Targets: does a hit feel solid? Is a visible shake missed? | Not commented | Stays |
| Spinner at 60 Hz: turning or flickering? | Not commented | Stays |
| Green arrows and blue ring | Not commented | Stays |
| Cup: too hard to hit, or too often? Balls that roll over the hole | Not commented | Stays |
| Hold of one second, and the eject to the left bat | Not commented | Stays |
| Ticks, the three sounds of the cup, the warning from its start, loudness of the fanfare | Not commented | Stays |
| The spinner stays lit after a ball save (R1-IN-07) | Not commented. The proposal was to keep it | Stays |
| Orange targets do not react after a tilt (R1-IN-06) | Not commented. The proposal was to keep it | Stays |
| The lamps before a game run once around the table | Not commented | Stays |
| Did a ball stop or pass through something, did the picture stutter? | Not commented | No report of either |

"Not commented" is not an approval of that one point. The user approved the table that has all of them in it, after they had been named one by one, and asked for no change.

Look fixes: all stay

Final verdict: approved at 60 and 144 Hz, "approved 60 and 144, look ok"
