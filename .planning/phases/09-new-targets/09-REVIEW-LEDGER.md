# Phase 9: What became of the review findings

This file holds the two planned review rounds: round 1 of 09-23, and round 2, which read the fixes of 09-24. Their findings are in `09-REVIEW-ROUND1.md` and `09-REVIEW-ROUND2.md`, with ids that start with `R1-` and `R2-`.
`09-REVIEW-DISPOSITION.md` belongs to the automatic review after the last plan alone. The rounds never write to it, and that review never writes here.

## Round 1

Reviewed on `8c70267`. 17 findings: none critical, 1 warning, 16 notes. 14 are fixed, 1 belongs to Phase 11, and 2 were questions of look and points for the user. At session 2 (09-25) the user was asked both by name, commented on neither, and approved the table as it is. So nothing changed for them.

| Id | Severity | Disposition | Commit, reason or phase |
|---|---|---|---|
| R1-WR-01 | warning | fixed | `6e7ff40`. `onServe()` drops the turns that are left from the ball before; the next crossing pays again. Three tests in `table-targets.test.ts` failed before, one of them a real game (1,200 instead of 500 points). The game of seed 287 is the same on every step, points included |
| R1-IN-01 | info | fixed | `78c4304`. `onHold` and `onRelease` are required. Every wrapper around the session in the tests passes them on. A `@ts-expect-error` in `compose-game.test.ts` pins it: with the old interface `tsc` fails there |
| R1-IN-02 | info | deferred to Phase 11 | Bat touch and number of the shot are kept once for the whole table. With one ball that is right. The row under "Handed on to later phases" lists them with the other places that assume one ball |
| R1-IN-03 | info | fixed | `4f5ff6c`. Both are gone with their tests. The notes for Phase 11 in ROADMAP.md need neither: a lock and a second ball enter and leave the ledger one by one, and a moved ball is stored by `update()` |
| R1-IN-04 | info | fixed | `8866caf`, comment only: the user confirmed the place in play session 1 |
| R1-IN-05 | info | fixed | `8866caf` wraps `skill-shot.ts`, and `6e7ff40` had wrapped `table-targets.ts` |
| R1-IN-06 | info | closed, no code changed | The user was asked about it by name at session 2, did not comment on it, and approved the table that has it. The question named the tilt only; the upper edge follows the same rule. A target that does not count (tilted table, or a hit on the upper edge) stays dark and silent when it is hit, like bumpers and slings on a tilted table. The UI contract says so now ("2. Drop targets"). The proposal was to keep it |
| R1-IN-07 | info | closed, no code changed | The user was asked about it by name at session 2, did not comment on it, and approved the table that has it. The light of the spinner runs on through a ball save, because it is the same ball: it can be lit on the plunger, and turns pay 1,000 until the time is over. D-10 and the Lamp Contract say so. The proposal was to keep it. R2-IN-01 is about the same turns |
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

## Round 2

Reviewed on `6e9b56c`, by reading only, because the user was playing on the same computer. 6 findings, all notes. 5 are fixed after each was proven, and 1 goes to Phase 11. The fixes are in tests and in the recorder. No file of the game changed after session 2.

| Id | Severity | Disposition | Commit, reason or phase |
|---|---|---|---|
| R2-IN-01 | info | deferred to Phase 11 | Confirmed: the reviewer's test fails today, a pass at 0.5 m/s gives the new ball 8 turns of 100 points in the rig. It is in the shipped code and changes a rule, and no rule may change after session 2. The failing test and the fix are under "Handed on to later phases" |
| R2-IN-02 | info | fixed | `9d0b616`. One constant per hook. With `onHold` or `onRelease` alone made optional `tsc` fails at the line of that hook. The proof in the finding did not hold in full: `tsc` failed before as well, but only by chance, in `skill-shot-e2e.test.ts`, which calls the hooks itself |
| R2-IN-03 | info | fixed | `9bca801`. The drain bot gates judge `trapped`, and all eight bot gates judge and print `gaveUp`. All sixteen numbers are 0 today, over 3,200 balls. Controls: a pocket on the table gives 27 and 17 trapped balls, and 30 s in place of 240 s gives 35 to 44 balls that did not end; the gates fail |
| R2-IN-04 | info | fixed | `50b215c`. The recorder fails when a file of the set is missing or a strange one is there, also when it was filtered. The reviewer's command ended with exit 0 and one file; now it ends with exit 1 and names the seven others. A filter that matches no test runs nothing, this check included |
| R2-IN-05 | info | fixed | `5b3a8e7`. Outside a trial the recorder refuses a change that is not committed in `src` apart from the set's own folder, the package files, the Vite and Vitest configs or `tsconfig.json`. Each recording names its commit in the header (`commit=`), and that key is not compared with a kept file. Before, a changed `SLING_POINTS` went into the stored table with exit 0 |
| R2-IN-06 | info | fixed | `9676633`. Both tests fail at 0.09 m and pass at 0.12 m, so they are left out below 0.1 m only |

The reviewer's remark on the text for the user (a serve also comes before the plate rests after a tilt and with an empty bonus count) is right, and it is true for a count of one or two rows too. 09-MEASUREMENTS.md, "Changes since session 1", has a dated correction.

## Points the earlier plans had left undecided

| From | Point | Answer |
|---|---|---|
| 09-20 | The shake of a target hit or a catch can never be seen: a push of 0.06 moves the picture by at most 0.03 px, and the offset is rounded to whole pixels | Closed, no code changed. The user was asked by name whether a visible shake is missed (session 2), did not comment on it, and approved the table that has it. The code follows the UI contract; a push shows from about 0.25 on |
| 09-20 | The flash of the cabinet was the dearest mark of a frame, 1.6 to 2.4 ms at pixel ratio 2 | Fixed in `1c16a9c`: baked at resize, 0.3 ms |
| 09-20 | The 99th percentile of a frame at pixel ratio 2 is 8.04 ms, the limit is 6.9 ms | Measured, the limit was not changed. The approved build has 7.92 ms. The user played session 2 at both rates and approved both: "approved 60 and 144". The question whether the picture stuttered got no comment |
| 09-21 | About one in three of the balls that cross the drawn hole of the cup rolls on without a catch | Closed, no code changed. The user was asked about it by name at sessions 1 and 2, did not comment on it, and approved the table that has it |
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
| UI-01 | The save's kick looked like a bat | fixed (D-26); stays: the user, session 2, "look ok" | `86bb995` |
| UI-02 | The unlit bar could not be seen | fixed; stays: the user, session 2, "look ok" | `d27b8d6` |
| UI-03 | The bar's glow reached the bats | fixed; stays: the user, session 2, "look ok" | `68aa472` |
| UI-04 | A white streak on closed ring lenses | fixed; stays: the user, session 2, "look ok" | `1a63159` |
| UI-05 | Stars inside the cabinet looked like balls | fixed; stays: the user, session 2, "look ok" | `494de72` |
| Phase 8, saucer | The final place of the saucer | decided by the user | `6139a01`: (1.45, 4.60), radius 0.08 m, chosen from the numbers (checkpoint of 09-16) and confirmed at session 1 against a build with y 4.35: "A, plunge ok, wall ok". Part of the table approved at session 2: "approved 60 and 144, look ok" |
| Phase 8, cross shots | The cap of 30 contacts and 2 knocked down, if the drop bank changes it | stays (D-29) | 17 and 0, with the bank standing and down. Both are tests: `root-shot.test.ts`, and since `e2cdffd` `root-shot-down.test.ts` |
| Phase 8, replays | How a difference of a replay is explained (D-27) | settled | `554da3d`, `f361d5e`. The recordings play the approved list without the new parts, and the shipped table without the new solid parts. There a difference is a defect of the change. What the new parts do is guarded by the full-table game (09-22), and by the set `v1.1-targets`, recorded in `61ce9a1` after the approval. No v1.1 file was written |

## Handed on to later phases

| Owner | Item |
|---|---|
| Phase 10 | The length of the hold as a parameter for a mission start. `Saucer` takes it in its constructor, but the rules always give `SAUCER_HOLD_STEPS` (120). The clocks, the ring and the warning need no change for a longer one (09-17, 09-19) |
| Phase 10 | A longer hold counts toward the 1,200 steps that may pass between a tilt with a held ball and the next serve. 425 are used with 120 |
| Phase 10 | The lit time of the spinner pauses only through `TableTargets.isHolding()`. A ball held by something other than the saucer pauses the ball save and its grace, but not the light |
| Phase 10 | Space for inserts around the cup (its ring ends at y 4.43) and beside the bank |
| Phase 10 | "BANKS" in the bonus means the rollover lanes. With a drop bank on the table the word needs another look, together with bonus rows for targets, spins and orbits |
| Phase 10 | **UI-08**, new in this phase (V-1 in 09-UI-REVIEW.md): the ring of a saucer catch can hardly be seen. It runs from 0.13 to 0.26 m in the color of the cup's own lamp ring (0.14 to 0.17 m), so it lies on that ring while it is bright. The drawing follows the UI contract; its numbers are the fault. Proposal: 0.18 to 0.36 m in a lighter blue, with the distance to the raised bats checked again. Not changed after session 2, because the user had approved the look. Show it before and after |
| Phase 10 | **UI-09**, new in this phase (E-1 in 09-UI-REVIEW.md): with reduced motion a lit spinner that turns looks like one at rest, `edge = spinning * (1 - lit)` in `table-renderer.ts`. That is the turn worth 1,000 points. The UI contract has it so. Asked on 2026-12-25 when to fix it, the user chose "In Phase 10 (Recommended)", an answer that named UI-08 with it (09-UAT.md). Proposal: draw the outline of the spin 0.02 m outside the teal one. This computer had the Windows animation effects off before the play sessions, so the user can meet it. Show it before and after, together with UI-06 and UI-07 (ROADMAP.md) |
| Phase 11 | **Places that assume one ball.** R1-IN-02: `Orbits` keeps one bat touch and `DropBank` one number of the shot for the whole table, so a bumper, a bat or a catch of one ball changes what the other one scores. A catch clears the orbit flag for all balls (09-16). `followLaunch()` and the `launching` flag follow one launch (09-07). The lit time stands still for any held ball, also with a second one in play (09-17). `MovingParts` draws one ball at the size of a held one (09-19). A second saucer element throws. In the harness, `checkLedger()` in `scripted-game.ts` and `full-table-game.ts` expects one ball while a turn runs |
| Phase 11 | **Whose turns a turning plate pays** (R1-WR-01, R2-IN-01). (1) Since R1-WR-01 a serve ends the pay of a plate that still turns. When a second ball is fed while the first one is in play, that must not happen. (2) A pass below 0.59 m/s adds no turn, but still decides who gets the turns that are left. Fix and failing test are below |
| Phase 10, or Phase 11 when Phase 10 adds no element to `TABLE_SPEC` | Before the first new element: give the set `v1.1-targets` a list of its own, as 09-04 did with `V11_TABLE_SPEC`. The set names the table that ships today, and "the replays play just the approved elements" in `replay-targets.test.ts` fails until that is done |
| Phase 10 | Rules that pay points in the recorded games change the score column of `replay-v11` and `replay-targets`. Phase 9 has a switch for its own rules (`targetRules` in `composeGame()`); new rules need one too, or the difference has to be explained. No recording is written over |
| Phase 10, or Phase 11 when Phase 10 records no set | A set with a whole game on the new table (WR-01 of the automatic review). `full-table` in `replay-scenarios.ts` is now the game of the closed set `v1.1-targets`, with `V11_TARGETS_SEED` and `V11_TARGETS_PARTS`, and `game` has `RECORDED_ANCHOR_HOLD_STEPS`. These three never change. `FULL_TABLE_SEED`, `FULL_TABLE_PARTS` and `ANCHOR_HOLD_STEPS` belong to the table that ships and may change with it. A new set needs a scenario of its own in `TARGET_SCENARIOS`, with a seed and a list of parts stored for it. Two things are still shared with the closed recordings: the fixed columns and the numbers of the hand in `full-table-game.ts`, and the other numbers of the script in `scripted-game.ts` |
| Phase 11 | **What a frame costs** (T-09-32, 09-SECURITY.md). At pixel ratio 2 the 99th percentile of a frame is 8.04 ms, the limit for 144 Hz is 6.9 ms. The build approved at the end of Phase 8 has 7.92 ms, so the miss is older than this phase; at pixel ratio 1 it is 6.37 ms. A second ball adds to it. Measure again with `look/shots.mjs --bench together` (LOOK.md, "What a frame costs"), then lower the cost or ask the user to accept it |

**R2-IN-01 in full, for Phase 11.** `service()` in `table-targets.ts` sets `turnsAre` after every crossing, also when `Spinner.cross()` did nothing because the pass was too slow. Played once on 2026-12-25 and taken out again:

```ts
// in describe("TableTargets: turns left over from a lost ball (R1-WR-01)")
it("a pass too slow to turn the plate does not bring the pay back", () => {
  const rig = makeRig();
  rig.pass(13);
  rig.run(30);
  rig.session.onServe();
  rig.log.length = 0;
  rig.pass(0.5);
  rig.run(TO_REST);
  expect(rig.log).toEqual([]);
});
```

It fails today: the new ball gets 8 turns of 100 points, each with its tick. The number falls with the time since the first pass: 8 turns after 30 steps, 3 after 100, 2 after 150, 1 after 200. How soon a real ball can drain, be served and be back at the line was not measured. The second case is by reading only: a ball crosses in the field, is saved, is launched again over the line and falls back into the chute, and the turns still to come from its first pass are not paid.

The reviewer's fix: `cross()` returns whether the pass was fast enough to turn the plate (`rate >= SPINNER_MIN_RATE`, also when the plate is already faster), and the rule changes hands only then.

```ts
if (!rule.plate.cross(Math.hypot(b.vx, b.vy))) continue;
rule.turnsAre = this.launching ? "kept" : "paid";
```

That settles the first case, and the second one for a slow second pass. After a fast second pass the old and the new turns are one motion and cannot be told apart; a sentence at `turnsAre` is enough there.

ROADMAP.md is not changed here, because this plan may write there only through its handlers. The session that plans Phase 10 or 11 reads this table.

## The automatic review after this phase

It writes to `09-REVIEW.md` and `09-REVIEW-DISPOSITION.md`, never to this file. The rule for what it finds, from 09-25-PLAN.md:

**Owner of what the automatic review finds: the session that runs `/gsd-execute-phase 9`.** Before it marks the phase complete, it gives every row in `09-REVIEW-DISPOSITION.md` one of three ends: `fixed`, `skipped` with a reason, or `deferred` to Phase 10, 11 or 12 by number. It may fix `replay-targets.test.ts`. A finding against the table, a rule, a speed, the look, a sound or a recording is not fixed at that point: it goes to a later phase, or to the user at a `blocking-human` stop if it hurts play today. The rows of round 1 stay in `09-REVIEW-LEDGER.md`, which that review does not write.
