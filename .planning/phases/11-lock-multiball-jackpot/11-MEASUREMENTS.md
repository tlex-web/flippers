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
