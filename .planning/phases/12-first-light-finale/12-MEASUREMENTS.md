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
