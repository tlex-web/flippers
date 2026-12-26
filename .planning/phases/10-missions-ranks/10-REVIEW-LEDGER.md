# Phase 10: What became of the review findings

This file holds round 1 of the review, plan 10-13. Its findings are in `10-REVIEW-ROUND1.md`, with ids that start with `R1-`.
`10-REVIEW-DISPOSITION.md` belongs to the automatic review after the last plan alone. This plan never writes there, and that review never writes here. It is the second round, and there is no third one (10 D-42).

## Round 1

Reviewed on `73409d5`. 7 findings: none critical, 2 warnings, 5 notes.

| Id | Severity | Disposition | Commit, reason or phase |
|---|---|---|---|
| R1-WR-01 | warning | fixed | `50fc776`. The scenario `mission-game` has five more columns: number of the mission, hits, steps left, in the grace or not, and rank. Four tests in `replay-scenarios.test.ts`, "a mission engine that is broken in one place plays another game", failed before: a clock that always runs, no grace, and a failed mission that stays first changed no cell at all, and a mission that starts with a hit showed only by its result. The set `v1.1-missions` is still open, and nothing was recorded. The columns of the two closed sets are unchanged |
| R1-WR-02 | warning | fixed | `00108d2`. `BestRank.submit()` reads the stored rank again before it writes, and never puts a worse one over it. "a second page never puts a worse rank over the one this browser has by now" in `ranks.test.ts` failed before: `expected '2' to be '4'`. Key and format are the same. The high score has the same gap since Phase 6 and goes to the backlog, see the last table |
| R1-IN-01 | info | deferred to Phase 11 | Right with one ball. The list is in 10-REVIEW-ROUND1.md, and a row below hands it on |
| R1-IN-02 | info | fixed | `6710b5c`, comments only |
| R1-IN-03 | info | fixed | `27b68e2`. `playTo3()` takes what to hit and how often from `MISSIONS` |
| R1-IN-04 | info | fixed | `4d5dde0`. `src/harness/table-with-hits.ts` has the table and the made-up hit, and all four files use them. The same 354 tests pass as before |
| R1-IN-05 | info | fixed | `4aaec88`. `follow()` collects what is wrong and expects once: 0.08 to 0.09 s alone instead of 0.30 to 0.37 s. It checks the same lamps on the same steps. Five faults put into `lamps.ts` one at a time (a blink of 61 steps, no new blink for a new start, the saucer blinking beside a mission, goals in every state, one orbit instead of two) fail the same tests as before: 28, 1, 6, 11 and 6 |

No fix changed how the game plays, sounds or scores. One thing can look different, and only with the game open in two tabs: at a promotion a tab now also takes over the better best rank that the other one stored. Apart from comments, one class of the shipped code is different: `BestRank`, which reads the storage again before it writes.

The last full check, `npm run check -- --build --sizes` on `4aaec88`, the last commit that touches source, ended with exit 0, soak included.

**The fixes had no second reader in round 1.** The automatic review after 10-14 read them, because `10-REVIEW.md` was committed before the first one: see the last section.

## Items other phases handed over

Every row that an earlier phase gave to Phase 10. The first ten stand in `09-REVIEW-LEDGER.md`, "Handed on to later phases". "All looks stay" is the user's word at session 2, 2026-12-25: "looks and feels ok", for the seven pairs of `look/LOOK.md` (10-MEASUREMENTS.md, "Session 2").

| Id | What it was | Disposition | Commit |
|---|---|---|---|
| 09, hold length | The saucer always held a ball for 120 steps, and a mission start needs longer | fixed (D-05) | `2e3a869`. `Saucer.extendHold()`, 180 steps for a catch that starts a mission, 120 for any other |
| 09, 1,200 steps | A longer hold counts toward the 1,200 steps that may pass from a tilt with a held ball to the next serve | settled | `2e3a869`. 485 at most with the long hold, 425 with the old one. `saucer.table.test.ts` has the limit |
| 09, spinner's pause | The lit time of the spinner paused only for the saucer | fixed (D-11) | `4deadf8`. It asks the session whether any ball is held |
| 09, space for inserts | Places around the cup and beside the bank | settled (D-15) | `cbe5c24`. Six goal lamps, each placed from its element. `save-post.test.ts` measures the distances |
| 09, `BANKS` | The word meant the top lanes, and the table has a drop bank now | fixed (D-28). The user approved the game with it and said nothing about the word | `1ef4eac`. `LANE SETS`, with rows for targets, spins and orbits |
| UI-08 | The ring of a saucer catch could hardly be seen | fixed (D-32), all looks stay | `e4b3e21`. 0.18 to 0.36 m in a lighter blue, 0.25 m or more from the bats |
| UI-09 | With reduced motion a lit spinner that turns looked like one at rest | fixed (D-32), all looks stay | `e4b3e21`. A copper outline just outside the teal one |
| 09, switch for new rules | Rules that pay points would change the closed recordings | settled (D-34) | `a3b7174`. `missionRules` in `composeGame()`, off in every scenario of both closed sets. Both are still the same bit for bit |
| 09, set with a whole game | A recording of a whole game on the table that ships | fixed (D-36), recorded once after the approval, on `eeaa463` | `1c48ed1`. Prepared in `3c6c085`, and `50fc776` for its columns (R1-WR-01) |
| 09, element list | The set `v1.1-targets` needs a list of its own before the first new element | handed on to Phase 11 (D-35), because this phase added no element | The row is in the next table |
| 08 UI-06 | A very small table in short landscape windows | fixed (D-30), all looks stay | `f5c495b`. A column beside the table. At 812 x 375 the canvas is 192 x 362 px, it was 134 x 254 |
| 08 UI-07 | The FPS readout showed on the public page | fixed (D-31), all looks stay | `01fdf3f`. Only with `?debug=1` |
| 06.4 WR-01 | The boot-call test passed without the boot call | fixed (D-29) | `f5c495b`. Tried again in round 1: with the call removed it fails with `no boot call` |
| 06.4 IN-01 | Score, high score and `MUTED` ran out of the bar below about 345 px | fixed (D-29), all looks stay | `58f4500` and `01fdf3f`. `hud-widths.mjs`: 272 pages, 0 problems |
| 06.4.1.1, bar hint | Whether the hint fits at 320 and 345 px | settled: it fits, only a test was needed (D-29) | `01fdf3f`. Measured in all windows by `hud-widths.mjs` |

## Handed on to later phases

| Owner | Item |
|---|---|
| Phase 11 | **Before the first new element** (D-35): give the sets `v1.1-targets` and `v1.1-missions` a list of their own, as 09-04 did with `V11_TABLE_SPEC`. Both name the table that ships today. "The replays play just the approved elements" in `replay-targets.test.ts` fails until that is done, and so does the one in `replay-missions.test.ts` |
| Phase 11 | **The first jackpot promotes** (D-24, RANK-01). `Ranks.onJackpot()` is there and tested, but nothing in the game calls it. RANK-01 is checked again there. It is also what makes rank 5 reachable without all four missions |
| Phase 11 | **Lock before mission in `saucerUse()`** (D-01). The order is there and tested, but `Missions.onSwitch()` passes `false` for the lock. In multiball a catch must start no mission |
| Phase 11 | **The player who only shoots the saucer** scores more per game (589,000 against 380,000 for the one who aims at the goal, over 100 games each) and the same per minute. Look at it again when the jackpot comes to the cup (D-37) |
| Phase 11 | **The reference of the scripted players** (`REFERENCE` in `mission-scores.ts`). Jackpots change the points, so it has to be measured again with 400 games, and then the ratios looked at. Until then: a change that only shuffles the games puts each judged mean outside its limits in about 1 of 20 cases, five means are judged, and none of these is a fault of the game. Do not move a limit by hand. The user chose this form of the check ("A", 10-MEASUREMENTS.md) |
| Phase 11 | **What a frame costs at pixel ratio 2** (T-09-32, D-38). Phase 9: 99th percentile 8.04 ms, the limit for 144 Hz is 6.9. The lamps of this phase add 0.17 ms at ratio 1 and 0.33 at ratio 2 for the goals, and 0.34 and 0.42 for the lap (medians, the limit was 0.5). The 99th percentile could not be measured, because the computer was busy: of the whole frame only the medians count, 3.98 and 4.42 ms. On a quiet computer run `node .planning/phases/10-missions-ranks/look/shots.mjs --ref WORK --bench together` three times, then lower the cost or ask the user to accept it. Measure `--pairs together,together-sweep` again there too: the lap of light kept the 0.5 ms in the runs above, but one run of the verification gave 0.62 and 0.64, and its repeat 0.43 and 0.36. All numbers are in `look/LOOK.md`, "What a frame costs" |
| Phase 11 | **Each place that assumes one ball.** The table in `10-REVIEW-ROUND1.md`, R1-IN-01, for the missions, and R1-IN-02 of Phase 9 for the targets. The one that is easy to miss: with two balls in play and none held `isMissionClockRunning()` says yes, but the timer has to be frozen in multiball |
| Phase 11 | The start message stands for the whole hold only because the hold is 180 steps long, and the climb of the saucer's ring can meet the lap of light only with two balls (10-05, 10-06) |
| Phase 11 | **What the recorded game does not show.** In `mission-game` only Stoke the Coils gets hits, and no mission runs for more than 6 of its 40 s: no last second, no grace, no time-out, no rank above 2. Each mission is offered once, so no failed one comes back from the end of the queue (10-REVIEW IN-02). So the equal replay does not prove that a change to these parts left the one-ball game alone. `missions.test.ts` and `missions.table.test.ts` do that. The list is in the header of `replay-missions.test.ts` |
| Phase 11 | Still open from Phase 9: whose turns a turning plate pays (R2-IN-01 there, with its failing test and the fix). It decides now also who gets the spins of Crank the Dynamo |
| Phase 11 | **The tilt `WARNING` is the last text of the status line** (10-UI-REVIEW E-1, read in the code, `hud.ts:563`). It stands for 120 steps, and a mission's start message, `MISSION DONE` and `RANK UP` can cover it for all of them. The warning sound is heard all the same. The order is the one of the UI contract, so a change needs the user's yes. Multiball brings more texts to that line: settle its place there. Proposed: right behind the new high score |
| Phase 12 | **The entry of First Light in `saucerUse()`** (D-01), at a place in that order |
| Phase 12 | **Higher mission values after the finale**: `MISSION_POINTS` and `MISSION_STEP_POINTS` in `tuning.ts`, and what a repeat pays (D-21) |
| Backlog | `trap-sweep.test.ts`, "holds more than 6 of 150 balls for every seed", ran out of its 60 s once on a very busy computer (3.4 s alone). If it happens again, split it by seed |
| Backlog | `loop.tabblur.test.ts`, "recovers: normal frames after the spike resume clean, bounded stepping", ran out of its 5 s once in the full check of 10-14, while the browser tests of another project used the same cores (0.29 s alone). The next full check on a quiet computer passed. If it happens again, give the file the longer limit that the heavy suites have |
| Backlog | **The high score has the gap of R1-WR-02.** `HighScore.submit()` compares with what the page read when it was opened. A second tab can store a lower high score over a higher one. The code is from Phase 6 and approved, no decision of this phase names it, and it needs a game over in each tab. The fix is the one of `BestRank.submit()`: read again before the write |
| Backlog | Parts of the table show through the bonus panel, which is taller now (10-UI-REVIEW V-2). Every row can be read. A less transparent background on `.hud-bonus` alone would do it |
| Backlog | The mission line looks much like the rank line above it (10-UI-REVIEW V-1). The user found the missions easily. Option: weight 700 on `.hud-mission` |

From the first play session nothing was handed on: 10-MEASUREMENTS.md, "Handed on", says that the user asked for nothing that was too big for 10-09.

## The automatic review after this phase

**Owner of what the automatic review finds: the session that runs `/gsd-execute-phase 10`.** It is the second and last round. Before that session marks the phase complete, it gives every row in 10-REVIEW-DISPOSITION.md one of three ends: `fixed`, `skipped` with a reason, or `deferred` to Phase 11 or 12 by number. It may fix tests and tools. A finding against a rule, a value, the look, a sound or a recording is not fixed at that point: it goes to a later phase, or to the user at a `blocking-human` stop if it hurts play today. Fixes are not reviewed in a third round.

**What became of it (2026-12-26).** Round 2 read the fixes of round 1 and the recording at `185c74a`: no critical finding, no warning, three notes, all fixed (`dd8fd31`, `2b13376`; 10-REVIEW-DISPOSITION.md). The three audits beside it found one more gap, which is closed: no test had booted `main.ts`, so a best rank without storage passed them all (`7a8824e`, `main-boot.test.ts`). The rows above with 10-UI-REVIEW come from the look audit.
