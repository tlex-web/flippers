# Phase 11: measurements

## Scripted players

2026-12-27, commit `22ee806`, the rules of lock, multiball and jackpot on, seeds 1 to 400 for each player: 1,600 whole games with everything that is built so far. The values of the rules are those of the plan: first lock with two fallen targets, each later one with two cleared banks (D-01), jackpots of 40,000 and 20,000 more each (D-19).

**No forecast for a person:** the script compares rules and players with each other and does not say how often a person gets there.

| Player | Games (seeds) | Points per game | Points per 60 s in play | In play per game | Missions started, done, failed | Rank at the end, 1 to 5 | Longest game |
|---|---|---|---|---|---|---|---|
| idle | 400 (1 to 400) | 43,352 ± 702 | 100,960 ± 1,455 | 25.8 s | 329, 0, 329 | 400, 0, 0, 0, 0 | 6,070 steps |
| bumpers | 400 (1 to 400) | 516,540 ± 16,422 | 319,012 ± 4,629 | 97.2 s | 1,006, 326, 680 | 84, 114, 141, 53, 8 | 36,361 steps |
| aiming | 400 (1 to 400) | 609,616 ± 21,561 | 364,118 ± 6,183 | 100.5 s | 1,067, 437, 630 | 72, 100, 133, 62, 33 | 37,003 steps |
| saucer | 400 (1 to 400) | 861,889 ± 31,215 | 329,226 ± 4,701 | 157.1 s | 1,477, 651, 826 | 54, 91, 93, 87, 75 | 80,330 steps |

± is the standard error. `idle` never flips, `bumpers` and `saucer` always shoot at the same thing, `aiming` shoots at what blinks (`src/harness/mission-players.ts`). Time with two balls in play counts once. Every game came to its end, far below the limit of 200,000 steps.

| Player | Balls locked | Games with a lock | Double Dawns | Jackpots | Jackpots per Double Dawn | Balls saved | Points of one game scatter by |
|---|---|---|---|---|---|---|---|
| idle | 0 | 0 (0.0%) | 0 | 0 | none | 0 | 14,034 |
| bumpers | 282 | 274 (68.5% ± 2.3) | 282 | 373 | 1.32 | 222 | 328,444 |
| aiming | 269 | 263 (65.8% ± 2.4) | 269 | 493 | 1.83 | 317 | 431,223 |
| saucer | 242 | 232 (58.0% ± 2.5) | 242 | 437 | 1.81 | 267 | 624,299 |

"Balls saved" are those that came back while a ball was locked or Double Dawn ran.

### How often a ball is locked (D-05)

The aiming player locks a ball in **263 of 400 games, 65.8% ± 2.4**. The research had 65.8% ± 2.4 with a rough form of the same rule, also 263 of 400. The goal of the user was about every second game for a player who aims.

- The player who only shoots the bumpers gets there just as often, 68.5%. The first lock needs two fallen targets and a catch, and both also come without aiming at them.
- More than one lock in a game is rare: 6 of the 400 games of the aiming player.
- The most jackpots in a single game were 7.

### Does the score pay for what the game asks for (D-32)?

| D-32 | Asked | Measured | At the limits of the gate | Phase 10 |
|---|---|---|---|---|
| Aiming against bumpers, per game | at least 1.15 | **1.180** ± 0.056 | not asked | 1.29 ± 0.06 |
| Aiming against idle, per game | at least 4 | **14.06** ± 0.55 | 11.04, at least 4 | 9.3 |
| Saucer against aiming, per minute | at most 1.15 | **0.904** ± 0.020 | 1.041, at most 1.15 | 0.96 |
| Saucer against aiming, per game | not judged | 1.41 ± 0.07 | | 1.55 |

All three are kept, so no value was changed and no other value was tried.

**The first one is close.** The lead of aiming over the bumpers shrank from 29% to 18%. The error of that number is 6%, so 400 other games would come out below 15% in about one of three cases. The rules of the lock pay both of them: the bumpers player locks as many balls, starts as many Double Dawns, and only collects fewer jackpots in each (1.32 against 1.83). The user should know this before a value of D-01 or D-19 is changed after the play session.

The player who only shoots the saucer fell behind per minute. The game still gives him the most points, because he plays longer.

### What the gate can miss now

Every full check plays 100 games for each player and compares their means with the ones above (user decision A of Phase 10). The limits lie two errors of the difference away:

| Player | Judged | Reference (400 games) | Floor | Ceiling | Seeds 1 to 100 of this run |
|---|---|---|---|---|---|
| idle | Points per game | 43,352 ± 702 | 40,213 | 46,491 | 43,507 |
| bumpers | Points per game | 516,540 ± 16,422 | 443,099 | 589,981 | 513,214 |
| aiming | Points per game | 609,616 ± 21,561 | 513,192 | 706,040 | 615,577 |
| aiming | Points per 60 s | 364,118 ± 6,183 | 336,467 | 391,769 | 371,389 |
| saucer | Points per 60 s | 329,226 ± 4,701 | 308,202 | 350,250 | 325,325 |

One game scatters more than in Phase 10 (431,000 points for the aiming player, 274,000 then), but relative to the mean about as much as before. The limits lie 16% from the mean of the aiming player and 14% from the one of the bumpers. At worst a run passes in which aiming pays 0.87 times what the bumpers pay (0.96 in Phase 10).

### How it was measured

```bash
node .planning/phases/11-lock-multiball-jackpot/measure-players.mjs                             # 400 games each, 10 minutes with 9 processes
node .planning/phases/11-lock-multiball-jackpot/measure-players.mjs --games 100 --lock-rules off  # the proof below
```

The script plays the games in child processes with `playMissionGame()`, checks that every seed came once, and sums up with `summarizeGames()`, as the gate does. It installs nothing. Never run it beside `npm run check`.

**Proof with the switch off.** 100 games of each player, on `22ee806`, beside the `[activity]` lines of the full check on `f565ace`, the last code before this plan:

| Player | Script, points per game | Gate, points per game | Script, per 60 s | Gate, per 60 s |
|---|---|---|---|---|
| idle | 43,507 ± 1,467 | 43,507 ± 1,467 | 101,717 ± 3,153 | 101,717 ± 3,153 |
| bumpers | 314,280 ± 20,504 | 314,280 ± 20,504 | 238,503 ± 6,790 | 238,503 ± 6,790 |
| aiming | 380,350 ± 24,433 | 380,350 ± 24,433 | 269,390 ± 8,308 | 269,390 ± 8,308 |
| saucer | 589,209 ± 42,583 | 589,209 ± 42,583 | 265,766 ± 6,526 | 265,766 ± 6,526 |

Beyond the means, each of these 400 games was compared by itself with the same game on `d3b39f1`, before the players learned to play with two balls: score, steps, time, rank, missions, catches and flips are equal in all of them. The 400 games of `bumpers` and `aiming` with the switch off also give the old reference of Phase 10 again, 313,296 ± 9,627 and 402,712 ± 13,714.

## Session 1

2026-12-27, plan 11-16. Played commit: `11b2cb3` (`11b2cb3eadc2d430149bf9da5dfdad93a92439bb`). Two production builds side by side, served by `play-session.mjs 1`: "Flippers", the commit as it is, and "Flippers, quick lock", in which one fallen target lights the first lock and one bank each later one. How often multiball comes was to be judged on the first build only.

Motion: not reported. The start page showed whether the browser reports reduced motion, and the message asked the user to check it. The user said nothing about it, so nobody knows whether the light climbed the table at the start of Double Dawn.

The user got the eight questions of plan 11-16, task 2, with the measured 65.8% of 400 games of the scripted aiming player and the note that it does not predict the user's games. The message also described the silent kick after 2 s of rest (11-11) as a rule the user had not seen, with "Tell me if it ever looks wrong". The reply, word for word:

> 1 out of 3, ok, balls feel good, click ok, if two balls get stuck on top of each other in the start sling, the first shoots out first before the sling is released

The user was then asked one question about the last part: "In multiball, balls in the launch lane start by themselves, and with two on top of each other the upper one goes first. The plunger isn't drawn moving, so the ball shoots out before the plunger is released, as you saw. What should happen instead?" The options, word for word:

- "Show the plunger (Recommended)": "Balls still start by themselves, but the plunger visibly pulls back and snaps forward, and the ball leaves exactly with the snap. This applies to every ball that starts by itself."
- "I launch them": "With two balls in the lane, nothing moves until you release Space. A single ball that rolls back still starts by itself."
- "Leave it as it is"

The answer, word for word:

> Show the plunger (Recommended)

The user said nothing else, neither how many games were played on which build nor a "go on".

| Question | Answer | What follows |
|---|---|---|
| 1. In how many of three games did you get multiball, and is that often enough? | "1 out of 3, ok" | The rules of D-01 stay |
| 2. Is it clear what lights the lock, that the second ball waits, and that an orbit brings the jackpot back? | Not commented | Open for session 2 |
| 3. How do two balls feel, at each other, at the ball in the cup, at the bats? | "balls feel good" | Stays |
| 4. The save of 10 seconds and 2 hidden ones, and balls that start by themselves: right length, right feel? | On the start: "if two balls get stuck on top of each other in the start sling, the first shoots out first before the sling is released", then "Show the plunger (Recommended)". On the length: not commented | 11-17 shows the plunger for every ball that starts by itself. The length stays and is open for session 2 |
| 5. The jackpot of 40,000 and 20,000 more each time: worth it? | Not commented | The values stay. Open for session 2 |
| 6. Losing one of two balls: light enough? | Not commented | Open for session 2 |
| 7. Look and sound: the suns, both balls among the lamps, the blinking, the click of two balls | On the click: "click ok". On the rest: not commented | The click stays. The suns, following both balls and the blinking are open for session 2 |
| 8. A tilt with a ball in the cup costs the lock: fair? | Not commented | D-27 stays. Open for session 2 |
| Beside the questions: the silent kick after 2 s of rest | Not commented | Stays. Open for session 2 |

**For 11-17: why the ball leaves before the plunger.** Read in the code of the played commit, not watched in the game. During multiball `GameSession.getSelfStartBallId()` names the upper ball in the chute after `SELF_START_REST_STEPS` (12 steps, 100 ms) of rest, and `composeGame()` calls `plunger.launchFull()` for it. That raises no charge. `drawPlunger(frame.plungerCharge)` in `table-renderer.ts` therefore draws a plunger that stands still, or one that the player's own pull holds back while the ball flies off.

- 11-UI-SPEC.md asks for exactly that today: "no charge meter" under "Hint in bar and column", and "the relaunch does not draw it" under "Charge meter". Both rows change, with the user's words above as the reason.
- What stays: the upper ball goes first (D-16), and balls start by themselves (D-15, D-43). The user was told both and chose the option that keeps them.
- `drawPlunger()` draws the plunger and the charge meter from the same number. The user was asked about the plunger only.

### Decisions of session 1

Multiball often enough: yes, "1 out of 3, ok"

Clear what to do: not commented

Feel of two balls: fine, "balls feel good"

Save and relaunch: change, every ball that starts by itself shows the plunger: it visibly pulls back and snaps forward, and the ball leaves exactly with the snap. "if two balls get stuck on top of each other in the start sling, the first shoots out first before the sling is released", then "Show the plunger (Recommended)". The length of the save: not commented

Jackpot values: not commented

Losing one of two: not commented

Look and sound: fine, for the click of two balls only, "click ok". The suns, following both balls and the blinking: not commented

Other changes: none

Session 1 verdict: go on, "1 out of 3, ok, balls feel good"

The user did not say "go on". The verdict follows from the rule of plan 11-16: both required answers are there, how often multiball comes and how two balls feel, and the user named nothing that has to be met first.
