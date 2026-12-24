# Phase 9: What became of the review findings

This file holds the planned review round, 09-23. Its findings are in `09-REVIEW-ROUND1.md`, with ids that start with `R1-`.
`09-REVIEW-DISPOSITION.md` belongs to the automatic review after the last plan alone. The round never writes to it, and that review never writes here.

## Round 1

Reviewed on `8c70267`. 17 findings: none critical, 1 warning, 16 notes. 14 are fixed, 1 belongs to Phase 11, and 2 are questions of look and points that only the user can answer, at session 2 (09-25).

| Id | Severity | Disposition | Commit, reason or phase |
|---|---|---|---|
| R1-WR-01 | warning | fixed | `6e7ff40`. `onServe()` drops the turns that are left from the ball before; the next crossing pays again. Three tests in `table-targets.test.ts` failed before, one of them a real game (1,200 instead of 500 points). The game of seed 287 is the same on every step, points included |
| R1-IN-01 | info | fixed | `78c4304`. `onHold` and `onRelease` are required. Every wrapper around the session in the tests passes them on. A `@ts-expect-error` in `compose-game.test.ts` pins it: with the old interface `tsc` fails there |
| R1-IN-02 | info | deferred to Phase 11 | Bat touch and number of the shot are kept once for the whole table. With one ball that is right. The row under "Handed on to later phases" lists them with the other places that assume one ball |
| R1-IN-03 | info | fixed | `4f5ff6c`. Both are gone with their tests. The notes for Phase 11 in ROADMAP.md need neither: a lock and a second ball enter and leave the ledger one by one, and a moved ball is stored by `update()` |
| R1-IN-04 | info | fixed | `8866caf`, comment only: the user confirmed the place in play session 1 |
| R1-IN-05 | info | fixed | `8866caf` wraps `skill-shot.ts`, and `6e7ff40` had wrapped `table-targets.ts` |
| R1-IN-06 | info | asked, open until the user answers at session 2 | No code changed. Today a target that does not count (tilted table, or a hit on the upper edge) stays dark and silent when it is hit, like bumpers and slings on a tilted table. The UI contract says so now ("2. Drop targets"). The proposal is to keep it. The question is in the text of 09-25 |
| R1-IN-07 | info | asked, open until the user answers at session 2 | No code changed. Today the light of the spinner runs on through a ball save, because it is the same ball: it can be lit on the plunger, and turns pay 1,000 until the time is over. D-10 and the Lamp Contract say so now, and that the user has not confirmed it. The proposal is to keep it. The question is in the text of 09-25 |
| R1-IN-08 | info | fixed | `8866caf`, comments only. The header of `main.ts` names `targets.service()` between the kicks and the session |
| R1-IN-09 | info | fixed | `24dbc9d`. Every soak prints its aim point, `aim=0.035,2.150` on the table. The launches of a seed are the same, and so is the recorded `soak-cases` |
| R1-IN-10 | info | fixed | `8866caf`. The row in 09-VALIDATION.md and the "Teeth" of the test say that the control assumes a bat touch, and that the near lanes show the condition in play |
| R1-IN-11 | info | fixed | `8866caf`. 19 and 12, room for 4 and 3 shots, and 3 and 8 without the condition. The limits of 15 and 9 are the same |
| R1-IN-12 | info | fixed | `3dc4edf`. `npm run check` asks for `drop-bank/flips` and `drop-bank/random`, and for the cases `green`, `bank` and `saucer` of `reactive-soak`. The gates in parts name every part since `39d53bc`. With one of these lines taken out of a stored output the runner names it; the old lists found nothing |
| R1-IN-13 | info | fixed | `cbeed21`. The recorder plays every scenario again, reads each kept file and compares it, the stored table included. Trial folders, 8 files each: a second run keeps all 8 (exit 0). A `nudge.txt` cut to 36 bytes, a changed digit in `game.txt` and a cut-off `approved-table.jsonl` each end with exit 1; the old code kept the cut file and ended with exit 0. Links are followed before the folder is judged: a link into the repo and a folder below that link are refused before anything is written |
| R1-IN-14 | info | fixed | `3dc4edf`. The four gates fail on a trapped ball, and the saucer gates on an eject that drains before a bat. All are 0: 800 balls with 565 catches with the bank up, 800 with 563 with it down. Control, the cup at y 4.35 with an eject of 1.0 m/s: 1, 3, 1 and 4 straight drains, and all four files fail |
| R1-IN-15 | info | fixed | `e2cdffd`. New `root-shot-down.test.ts` plays the probe with all three targets down under the same cap: 17 contacts, 0 knocked down, as with the bank standing. `npm run check` asks for `root-shot/down` |
| R1-IN-16 | info | fixed | `05f035e`. The sweep stays and plays seed 4, which no other test plays: 150 new balls in the same time, 0 stuck at 0.10, 0.12 and 0.09 m |

Only R1-WR-01 changed how the game plays. Without comments, everything else in the shipped code is two functions that nobody called, and two hooks that are required instead of optional.

## Points the earlier plans had left undecided

| From | Point | Answer |
|---|---|---|
| 09-20 | The shake of a target hit or a catch can never be seen: a push of 0.06 moves the picture by at most 0.03 px, and the offset is rounded to whole pixels | Asked, open until the user answers at session 2. The code follows the UI contract; a push shows from about 0.25 on |
| 09-20 | The flash of the cabinet was the dearest mark of a frame, 1.6 to 2.4 ms at pixel ratio 2 | Fixed in `1c16a9c`: baked at resize, 0.3 ms |
| 09-20 | The 99th percentile of a frame at pixel ratio 2 is 8.04 ms, the limit is 6.9 ms | Measured, the limit was not changed. The approved build has 7.92 ms. The user judges 60 and 144 Hz at session 2 |
| 09-21 | About one in three of the balls that cross the drawn hole of the cup rolls on without a catch | Asked, open until the user answers at session 2 |
| 09-05, 09-19 | Two presentation tests fail at the 0.09 m ball, which does not ship | Fixed in `6e9b56c`, by the way other tests of this project go: left out at a ball that does not ship, with a printed line. They are `save-post.test.ts`, "has a glow that ends at least 0.01 m below the tips" (0.0012 m), and `lamps.test.ts`, "the same ball, back after a save" (the light blinks by then) |
| 09-24 | The unit suite at 0.09 m had 6 more failures, and 11 at 0.12 m | One was a defect of the harness: the scripted game counted a ball in the cup as unknown. Fixed in `6e9b56c`. The others are rejected, see the list below. No check runs the unit suite at these sizes; the size checks do judge the table there and pass. The runner's note said that the suite passes at both, and is corrected |

**The failures at other sizes that stay.** Each test plays a seed, a place or a time that was chosen with the 0.10 m ball, and with another ball something else happens in it. None of them reports an escape or a difference between two render rates.

| Test | 0.09 m | 0.12 m |
|---|---|---|
| `saucer-bot.test.ts`, the shot off a bumper and three tests of seed 1025 | 4 fail | 4 fail |
| `drop-bank.table.test.ts` | the ball beside the guide at x 0.17 misses it | the control's ball at x 0.105 does not fit there |
| `reactive-soak.test.ts` | (1): no kick of the save's post in these 8 cases | (2) to (5): the launches meet other places |
| `table-soak.test.ts` | | (2): the control's 4 launches do not leave the table |

## Items other phases handed over

| Id | What it was | Disposition | Commit |
|---|---|---|---|
| 07 IN-10 | The composition of `main.ts` was copied into seven tests and harness files | fixed (D-34) | `84d5c8b`, `e1734eb`, `801c301`. `composeGame()` builds the game for the browser and for all of them |
| 06.2 WR-01 | A ball that ball search gives up played the drain sound and flash at the drain | fixed (D-33) | `121439a`, no drain any more; `dd00ce4`, a quiet cue and a ring where the ball was |
| 06.2 WR-03 | Two resets of the search could never do anything | fixed (D-33) | `121439a`, both are gone. The one at the serve stays, with its reason |
| 06.2 IN-02 | The give-up was tested on a stand-in only, without `service()` between the ticks | fixed (D-33) | `121439a`, played on the shipped table |
| UI-01 | The save's kick looked like a bat | fixed, the user judges it at session 2 (D-26) | `86bb995` |
| UI-02 | The unlit bar could not be seen | fixed, the user judges it at session 2 | `d27b8d6` |
| UI-03 | The bar's glow reached the bats | fixed, the user judges it at session 2 | `68aa472` |
| UI-04 | A white streak on closed ring lenses | fixed, the user judges it at session 2 | `1a63159` |
| UI-05 | Stars inside the cabinet looked like balls | fixed, the user judges it at session 2 | `494de72` |
| Phase 8, saucer | The final place of the saucer | decided by the user | `6139a01`: (1.45, 4.60), radius 0.08 m, chosen from the numbers (checkpoint of 09-16) and confirmed at session 1 against a build with y 4.35: "A, plunge ok, wall ok" |
| Phase 8, cross shots | The cap of 30 contacts and 2 knocked down, if the drop bank changes it | stays (D-29) | 17 and 0, with the bank standing and down. Both are tests: `root-shot.test.ts`, and since `e2cdffd` `root-shot-down.test.ts` |
| Phase 8, replays | How a difference of a replay is explained (D-27) | settled | `554da3d`, `f361d5e`. The recordings play the approved list without the new parts, and the shipped table without the new solid parts. There a difference is a defect of the change. What the new parts do is guarded by the full-table game (09-22), and by the set `v1.1-targets` once 09-25 has recorded it. No v1.1 file was written |

## Handed on to later phases

| Owner | Item |
|---|---|
| Phase 10 | The length of the hold as a parameter for a mission start. `Saucer` takes it in its constructor, but the rules always give `SAUCER_HOLD_STEPS` (120). The clocks, the ring and the warning need no change for a longer one (09-17, 09-19) |
| Phase 10 | A longer hold counts toward the 1,200 steps that may pass between a tilt with a held ball and the next serve. 425 are used with 120 |
| Phase 10 | The lit time of the spinner pauses only through `TableTargets.isHolding()`. A ball held by something other than the saucer pauses the ball save and its grace, but not the light |
| Phase 10 | Space for inserts around the cup (its ring ends at y 4.43) and beside the bank |
| Phase 10 | "BANKS" in the bonus means the rollover lanes. With a drop bank on the table the word needs another look, together with bonus rows for targets, spins and orbits |
| Phase 11 | **Places that assume one ball.** R1-IN-02: `Orbits` keeps one bat touch and `DropBank` one number of the shot for the whole table, so a bumper, a bat or a catch of one ball changes what the other one scores. A catch clears the orbit flag for all balls (09-16). `followLaunch()` and the `launching` flag follow one launch (09-07). The lit time stands still for any held ball, also with a second one in play (09-17). `MovingParts` draws one ball at the size of a held one (09-19). A second saucer element throws. In the harness, `checkLedger()` in `scripted-game.ts` and `full-table-game.ts` expects one ball while a turn runs |
| Phase 11 | Since R1-WR-01 a serve ends the pay of a plate that still turns. When a second ball is fed while the first one is in play, that must not happen |

ROADMAP.md is not changed here, because this plan may write there only through its handlers. The session that plans Phase 10 or 11 reads this table.
