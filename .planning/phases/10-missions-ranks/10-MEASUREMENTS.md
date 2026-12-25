# Phase 10: play sessions and what follows from them

"Not commented" is not an approval.

## Session 1

2026-12-25, plan 10-08. Played commit: `3f50146`. Two production builds side by side, served by `play-session.mjs 1`: "Flippers", the commit as it is, and "Flippers, short missions", in which only the four counts are lower (3 bumper hits, 3 spins, 1 target, 1 orbit). The counts were to be judged on the first build only.

Motion: the Windows setting "Animation effects" was read as on shortly before the session. The user said nothing about it.

The user got the eight questions of plan 10-08, task 2, with the measured numbers and the note about the player who only shoots the saucer. The first reply, word for word:

> 3. reduce it to 10 or 15 7. they crowd the table a bit indeed 4 yes 5 yes 6 its fine

Questions 1, 2 and 8 were left out. The user was then told how the reply will be carried out: 15 spins, about as hard as the 3 orbits, because 10 would be the easiest mission after the bumpers; the dark diamonds disappear, so that only the diamond to shoot shows, blinking white; 10 bumper hits, 3 orbits, the time and the blinking diamond at the cup stay; the sounds count as not commented and come up again at session 2. With it went one more question: "Was it clear what to shoot (1), and is 2 targets right for Clear the Shutters (2)?"

The second reply, word for word:

> yes and yes

The replies do not say how many games were played on which build.

| Question | Answer | What follows |
|---|---|---|
| 1. Is it clear what to shoot, from the table alone and with the HUD? | The first "yes" of "yes and yes", when asked again | Nothing to change for clarity |
| 2. Clear the Shutters: are 2 targets right instead of "about 5"? | The second "yes" of "yes and yes", when asked again | The count stays 2. 10-09 rewords MISS-02 |
| 3. Crank the Dynamo: keep 20 spins? | "reduce it to 10 or 15" | 15 spins. The user left the choice between 10 and 15 open. The orchestrator chose 15 and told the user so before the second reply, which did not object. 10-09 sets it |
| 4. Do 10 bumper hits and 3 orbits fit? | "yes" | Both stay |
| 5. 40 seconds, a tick in each of the last five, then 2 seconds in which shots still count: fair? | "yes" | Stays |
| 6. The diamond at the cup blinks for the whole ball when no mission runs: pleasant, or too much? | "its fine" | Stays |
| 7. Six new dark diamonds on the table: too crowded? | "they crowd the table a bit indeed" | A goal lamp that is not the current goal is not drawn at all. The user was told this before the second reply, which did not object. 10-09 changes it, with the rows of 10-UI-SPEC.md |
| 8. The sounds start, tick, mission done, rank up and time up: which one does not fit? | Not commented | Open, asked again in session 2 |

**For session 2 (10-14).** Open are the five sounds of the missions. New to judge are 15 spins and the table without the dark diamonds.

**For 10-09.** The lamp sweep after a finished mission also runs over the goal lamps. The user was neither asked nor told what happens to them there.

### Decisions of session 1

Clear what to shoot: yes

Shutters count: 2, "yes"

Spins count: 15, "reduce it to 10 or 15"

Other counts: fine

Timer and grace: fine

Blinking saucer: fine

Look and sound: change, the dark goal diamonds crowd the table: a goal lamp that is not the current goal is not drawn at all

Other changes: none

Session 1 verdict: go on, "yes and yes"

## After session 1

2026-12-25, plan 10-09. One commit for each wish.

| Decision line | Before | After | Commit |
|---|---|---|---|
| Clear what to shoot: yes | | | Nothing to change |
| Shutters count: 2 | `MISSION_SHUTTERS_TARGETS` 2; MISS-02 "about 5 drop targets" | 2; MISS-02 "2 drop targets" | `35bffed` |
| Spins count: 15 | `MISSION_DYNAMO_SPINS` 20 | 15. MISS-02 still says "about 20 spins": 15 lies inside that "about" | `9dc2437` |
| Other counts: fine | 10 bumper hits, 3 orbits | The same | Nothing to change |
| Timer and grace: fine | 40 s, 2 s of grace | The same | Nothing to change |
| Blinking saucer: fine | Blinks for the whole ball without a mission | The same | Nothing to change |
| Look and sound: change | A goal lamp that is off showed a dark diamond | It is not drawn at all. In the dark half of its blink its place is empty table | `91b452d` |
| Other changes: none | | | Nothing to change |

The lap of light after a finished mission stays as it was. The goal lamps light up white on their turn in it and fade to nothing, and with reduced motion the goals of the finished mission are steady for their 120 steps and then gone. The orchestrator decided that; the user has not been asked.

**Seeds.** With 15 spins no test of a whole game needed a new one. `FULL_TABLE_SEED` (287), `SEED_WITHOUT_CLEAR` (519) and the games 2 and 3 of the lamp test still do what their tests ask.

### Open for session 2

- The five sounds of the missions: start, tick, mission done, rank up, time up. Not commented in session 1.
- 15 spins.
- The table without the dark diamonds: is it calmer, and is the goal still found at once although nothing marks its place between two blinks?
- The lap after a finished mission, in which white diamonds appear for a moment at places that are otherwise empty.

### Handed on

Nothing. The user asked for nothing that is too big for this plan.

## Shots

2026-12-25, `src/harness/mission-shots.test.ts`, on the tuned rules with the 0.10 m ball. A ball rolls along a bat, which flips once: 48 places times 3 speeds are 144 starts for each bat. 132 of them leave the bat; at the root there is no room for a ball. The bats do not aim. Counted is what `onSwitch` reports, which is what the missions hear. A flight ends at the next touch of a bat, in the drain or in the cup.

| Shot | For | Left bat | Right bat | Floor, left and right |
|---|---|---|---|---|
| Bumper hit | Stoke the Coils | 91 flips (69%), 155 hits | 86 (65%), 152 hits | 45 and 43 |
| Paid spin | Crank the Dynamo | 20 (15%), 161 spins | 10 (8%), 49 spins | 10 and 5 |
| Fallen target | Clear the Shutters | 10 (8%), 11 targets | 9 (7%), 10 targets | 5 and 4 |
| Paid orbit | Trace the Cable | 19 (14%), the right lane | 12 (9%), the left lane | 15 and 9, those of `orbit-shots.test.ts` |
| Catch in the saucer | Starts every mission | 38 (29%) | 37 (28%) | 19 and 18 |

Every shot can be made from both bats. A good spin from the left bat gives 8 turns on average, so 15 spins are about two of them. The rarest shot is the target: 7 to 8 of 100 flips without aim.

Control: with all three targets down no flip drops one, and the row of the target fails.

## Scripted players

2026-12-25, `src/harness/mission-players.ts` on the tuned rules (10 bumper hits, 15 spins, 2 targets, 3 orbits). Whole games with the real missions, ranks and bonus. **No forecast for a person:** the numbers only compare the four players with each other. ± is the standard error.

| Player | Games (seeds) | Points per game | Points per 60 s in play | In play per game | Missions started, done, failed | Rank at the end, 1 to 5 |
|---|---|---|---|---|---|---|
| Idle, never flips | 100 (1 to 100) | 43,500 ± 1,500 | 101,700 ± 3,200 | 25.7 s | 74, 0, 74 | 100, 0, 0, 0, 0 |
| Bumpers only | 100 (1 to 100) | 314,300 ± 20,500 | 238,500 ± 6,800 | 79.1 s | 270, 75, 195 | 41, 43, 16, 0, 0 |
| Aiming at the goal | 100 (1 to 100) | 380,400 ± 24,400 | 269,400 ± 8,300 | 84.7 s | 290, 103, 187 | 35, 37, 18, 10, 0 |
| Saucer only | 100 (1 to 100) | 589,200 ± 42,600 | 265,800 ± 6,500 | 133.0 s | 346, 146, 200 | 21, 34, 26, 18, 1 |
| Bumpers only | 400 (1 to 400) | 313,300 ± 9,600 | 232,800 ± 3,400 | 80.7 s | 1,053, 286, 767 | 171, 175, 51, 3, 0 |
| Aiming at the goal | 400 (1 to 400) | 402,700 ± 13,700 | 276,500 ± 4,600 | 87.4 s | 1,124, 438, 686 | 129, 149, 86, 29, 7 |

The 400 games contain the 100, and all 200 of those came out the same in both runs.

| D-37 | Asked | Measured |
|---|---|---|
| Idle completes hardly any mission | At most 1 in 100 games | 0 |
| Aiming against idle, per game | At least 4 | 8.7 |
| Saucer against aiming, per minute | At most 1.15 | 0.99 |
| Aiming against bumpers, per game | At least 1.15 | 1.21 ± 0.11 over 100 games, **1.29 ± 0.06 over 400** |

How often a started mission was completed (400 games):

| | Coils | Dynamo | Shutters | Cable |
|---|---|---|---|---|
| Aiming | 53% | 42% | 15% | 32% |
| Bumpers only | 54% | 10% | 17% | 4% |

Aiming pays through the missions: with the mission points at 0 and the multiplier at 1 the same 100 games give 245,400 ± 11,900 for aiming and 223,400 ± 12,100 for the bumpers, a ratio of 1.10.

### Open: the limit between aiming and bumpers

Plan 10-09 asks for three things that cannot all be had: 100 games for each player, limits two standard errors away from the mean, and a floor for aiming that is 1.15 times the ceiling for the bumpers. The score of a single game scatters by about 274,000 (aiming) and 193,000 (bumpers).

| Games for each | Aiming floor | Bumpers ceiling | Floor over ceiling |
|---|---|---|---|
| 100, as measured | 331,500 | 355,300 | 0.93 |
| 400, as measured | 375,300 | 332,500 | 1.13 |
| 600, computed from the 400 | 380,300 | 329,000 | 1.16 |

So the means keep the ratio of D-37, but the limits do not. No limit was bent and no rule was changed. The gate is not written; the four players and their test are.
