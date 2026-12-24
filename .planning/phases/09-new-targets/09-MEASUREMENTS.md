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
