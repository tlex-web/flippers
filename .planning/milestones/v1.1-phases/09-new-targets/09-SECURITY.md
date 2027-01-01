---
phase: "09"
slug: "new-targets"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-25"
---

# Phase 09 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail. Register authored at plan time (`<threat_model>` blocks in 09-01 to 09-25), checked by the security auditor.

**Phase:** 09, new-targets. **Closed:** 56/57. **Open:** 1, T-09-32, medium, below the threshold. **ASVS level:** 1, block on high. **Audited at:** `269e412`

The 25 plans have 81 register rows. T-09-SC stands in all of them and is one row here, which leaves 57 threats: 19 high, 25 medium, 13 low.

"Read" = I looked at that place in this audit. "Run" = I ran a command in this audit: git, grep or a port list. "Record" = the evidence is a planning record. **I ran no test, gate or build**, because other work was changing the harness at the time. That the tests pass is Record: `npm run check -- --build --sizes` on `61ce9a1`, exit 0, all ten checks (09-25-SUMMARY).

Line numbers are those of `269e412`. Files that the review fixes were changing during the audit are cited by function or test name. I read the first four fixes, `e991883`, `6e2c63a`, `b818a5d` and `2571406`, as diffs: they touch the harness only and weaken no mitigation below. The orchestrator read the rest, `4120169` and `823fa0b`, the same way: tests and the recorder only. `npm run check` on `823fa0b` ended with exit 0.

### Trust boundaries

| Boundary | Data crossing |
|---|---|
| Refactor, look fix or review fix to approved play | order of world calls, geometry, rule values |
| Table spec to engine and rules | element specs |
| Rules to engine | targets switched off and on, a ball held and released |
| Session to rules | serve, re-serve, lost ball, tilt, scored switches |
| Rules to score | points, only through `gate.award` |
| Rules to presentation | getters, cues, one formatted number in the page text |
| Player input to a paused ball | keys during a hold |
| Gates, probes and bot numbers to the reader or the deciding user | exit codes, `[activity]` lines, 09-MEASUREMENTS.md |
| User decision to shipped table and approved commit | place of the cup, plunge, wall, session 2 approval |
| Recorder to stored references | replay files, `approved-table.jsonl` |
| Review findings to fixes | ledger rows |
| Local servers to the network | local builds and pictures |

### Threat verification

| ID | Category | Component | Severity | Disposition | Status | Evidence |
|---|---|---|---|---|---|---|
| T-09-01 | Tampering | `composeGame()` changes the order of world calls | high | mitigate | closed | Record: nine replays equal after each task (09-01-SUMMARY). Run: no recording has changed since. By the same record the replays miss three of four trial changes to the composition. The tests in `compose-game.test.ts` find all four, "the order of one fixed step" among them (Read), so they must stay |
| T-09-02 | Denial of Service | allocation 120 times a second in the step hooks | medium | mitigate | closed | Read: no object, array or function literal in `compose-game.ts:228-281`, frozen views at `:108-129`, pooled view at `flipper-input.ts:277,389`. Never profiled |
| T-09-03 | Denial of Service | `VoicePool` grows past 16 voices | medium | mitigate | closed | Read: `voice-pool.ts:123-141`; `audio-engine.ts:498` asks before a node exists. Tests `voice-pool.test.ts:81` (all kinds), `audio-engine.test.ts:104` (no node) |
| T-09-04 | Tampering | a look fix that changes play | medium | mitigate | closed | Run: `git diff a15e9ef 9d25894` names files in `src/render` only. Read: `replay-v11` is demanded at `check.mjs:173` |
| T-09-05 | Information Disclosure | the picture tool's servers | low | mitigate | closed | Read: `look/shots.mjs:111,150` bind to 127.0.0.1, `:208-217` stop Chrome and both servers and delete the folder |
| T-09-06 | Tampering | `V11_TABLE_SPEC` edited so that a replay passes | high | mitigate | closed | Read: ids in stored order, `approved-table.test.ts:79`, control `:84`, values `:47`. Run: the list is identical to the approved one in `8e5cced` |
| T-09-07 | Tampering | a recording written over | high | mitigate | closed | Run: `git log --diff-filter=MDRT` on the recordings is empty, and `git status` names no changed one. v1.0 and v1.1 equal `8e5cced` |
| T-09-08 | Tampering | malformed spinner, orbit, target or saucer | medium | mitigate | closed | Read: `resolve.ts:226-247,339-348`. Tests per kind, `resolve.test.ts:439-463` |
| T-09-09 | Denial of Service | a plate that never stops | medium | mitigate | closed | Read: `spinner.ts:61-67,83-88`, `tuning.ts:379,382`. At most 12 turns and 256 steps, `spinner.test.ts:69` |
| T-09-10 | Tampering | points past the limits of `award()` | low | mitigate | closed | Run: grep finds only `gate.award` with constants, `table-targets.ts:394-396,451,518,526`. Read: integer check and saturation, `game-session.ts:1164-1184` |
| T-09-11 | Tampering | endless orbit points | medium | mitigate | closed | Read: `orbits.ts:41-47` clears the touch, `ball-paths.ts:53-54` knows no earlier place of a new id. Tests `table-targets.test.ts:448,522`, `orbit-shots.test.ts:165,316` |
| T-09-12 | Tampering | `setElementEnabled()` with an id that is no target | medium | mitigate | closed | Read: `planck-world.ts:958-966`. Seven other ids change nothing, `element-switch.test.ts:186-200` |
| T-09-13 | Denial of Service | a ball wedges or rests on guide or bank | high | mitigate | closed | Read: `table-gaps.test.ts:96`, `trap-sweep.test.ts:68-89`, in all three size checks (`check.mjs:50-59`). Record: 0 with the ball that ships. At 0.12 m two gaps at the bank are printed and not judged (`table-gaps.ts:214`); that ball does not ship |
| T-09-14 | Tampering | a later change of the guide loses full plunges | high | mitigate | closed | Read: `plunge-guide.test.ts:195` (six holds, eight moments), controls `:249` and `:263`, demanded at `check.mjs:171`. Record: at single other moments 19 of 8,465 plunges miss the left bat. The user was told the number and said "plunge ok" |
| T-09-15 | Denial of Service | flicker from ticks (photosensitive players) | medium | mitigate | closed | Read: `cue-queue.ts:291-293` has no flash, blink of 60 steps at `lamps.ts:142,917-928`. Tests `cue-queue.test.ts:167`, `lamps.test.ts:1133,1635` |
| T-09-16 | Denial of Service | cue flood while the plate spins fast | low | mitigate | closed | Read: one cue per paid turn, `table-targets.ts:503`; cap 2, `recipes.ts:641`; full ring drops, `cue-queue.ts:213-217`. Tests `voice-pool.test.ts:440`, `cue-queue.test.ts:50` |
| T-09-17 | Tampering | HUD status text, orbit | low | mitigate | closed | Read: `hud.ts:192-215,405`. Run: no `innerHTML` or the like in `src` or `index.html` |
| T-09-18 | Denial of Service | a bank that stays down for good | medium | mitigate | closed | Read: `table-targets.ts:387` runs in every state, serve and game over at `:302,330`, `drop-bank.ts:154-179`. Tests `table-targets.test.ts:977,995`; seeded bound `drop-bank.table.test.ts:473-549` |
| T-09-19 | Tampering | a target rises into a ball and throws it | high | mitigate | closed | Read: both ways to raise pass `isBankClear()` (`table-targets.ts:387,404,418-428`) and `riseIfDue()` (`drop-bank.ts:173`). Run: no other code of the game switches a target. Tests `drop-bank.table.test.ts:281,549`, control `:303` |
| T-09-20 | Denial of Service | a ball missing from the ledger, so the turn never ends | high | mitigate | closed | Read: `checkLedger()` in `scripted-game.ts` on every step, asserted at three rates in `game.determinism.test.ts:93`. That game catches no ball; `checkLedger()` in `full-table-game.ts` covers a held one and has a control |
| T-09-21 | Denial of Service | a drain list that grows | low | mitigate | closed | Read: `ball-ledger.ts:34,57-59,107-109`. Tests `ball-ledger.test.ts:76,105` |
| T-09-22 | Tampering | a refactor step that changes play | high | mitigate | closed | Record: replays and seeded games equal at each of the seven commits (09-12-SUMMARY). Run: the seven commits exist and touch no recording |
| T-09-23 | Denial of Service | a trap that exists only with some targets down | high | mitigate | closed | Read: eight states, `table-variants.ts:48-57`, in `table-gaps.test.ts:94-113` and `trap-sweep.test.ts:63-66`. Record: 0 in every state |
| T-09-24 | Repudiation | a gate without a falling target, or never behind the bank | medium | mitigate | closed | Read: required counts at `table-soak-gate.ts:132`, `reactive-table-soak-gate.ts:131`, `reactive-soak.test.ts:241`; zero throws, `activity.ts:84-91`. Names at `check.mjs:91-110,154-158` |
| T-09-25 | Tampering | HUD status text, bank and sweep | low | mitigate | closed | Read: `hud.ts:206-209,405` |
| T-09-26 | Denial of Service | new sounds crowd out important ones | medium | mitigate | closed | Read: rank and cap in each row, `recipes.ts:707,727,752,777`. Storm test with `bankClear`, `audio-engine.test.ts:217-239`; high caps stay below 16, `recipes.test.ts:193` |
| T-09-27 | Denial of Service | a held ball that is never released | high | mitigate | closed | Read: the countdown never asks for a live game, `saucer.ts:69-81`, `table-targets.ts:438,509`. 45 cases, `saucer.table.test.ts:297,301`; control that hangs, `:356` |
| T-09-28 | Tampering | `holdBall()` or `releaseBall()` with bad arguments | medium | mitigate | closed | Read: `planck-world.ts:922,942`. Each argument, `hold-release.test.ts:155-206` |
| T-09-29 | Tampering | the same ball caught again and again | medium | mitigate | closed | Read: `saucer.ts:56,84`, `table-targets.ts:455,459-467`. Tests `game/saucer.test.ts:93`, `table-targets.test.ts:1482`. Returns must be 0, `saucer-gate.ts:75` and `harness/saucer.test.ts:380` |
| T-09-30 | Repudiation | a probe that caught nothing and stays green | medium | mitigate | closed | Read: `harness/saucer.test.ts:258-268,379`, controls `:274,384`, names at `check.mjs:106-109,172` |
| T-09-31 | Tampering | a shell setting changes what a gate measures | low | mitigate | closed | Read: all five names at `check.mjs:199`, dropped at `:207-211`. `npm run soak` by itself still obeys them |
| T-09-32 | Denial of Service | a frame too slow for 60 or 144 Hz | medium | mitigate | **open, below high (non-blocking)** | Read: the recorder test is there, `table-renderer.test.ts:2824`. **The limit of 6.9 ms is missed at pixel ratio 2**: 8.04 ms at the 99th percentile (Record, LOOK.md). See below |
| T-09-33 | Denial of Service | flashing light during the warning | medium | mitigate | closed | Read: `lamps.ts:829-842`. Never falls, `lamps.test.ts:1499,1932`; no lamp above 2 Hz, `:1575-1647` |
| T-09-34 | Information Disclosure | servers, session 1 | low | mitigate | closed | Read: no host in `play-session.mjs:760-767`, start page on `localhost` at `:779`. Record: stopped after the answer, no process id noted. Run: ports 5179 to 5183 are free now |
| T-09-35 | Spoofing | a place or an approval the user did not give | high | mitigate | closed | Read: `blocking-human` stop, reply quoted word for word, "A, plunge ok, wall ok", the rest "not commented". Run: the plan's check of the six decision lines, exit 0 |
| T-09-36 | Tampering | the comparison ends up in the shipped game | high | mitigate | closed | Read: numbers change in the exported copy only, `exportBuild()` in `play-session.mjs`; `spec.ts:560` is 4.6. Run: no commit of 09-21 touches `src`. Record: build A equals a plain build byte for byte |
| T-09-37 | Denial of Service | a trap brought in by a wish from session 1 | high | mitigate | closed | Read: session 1 asks for no change. Run: no source change between `d58091f` and `ba6da4e`. Record: all ten checks exit 0 there |
| T-09-38 | Tampering | v1.1 recordings written over by the recorder | high | mitigate | closed | Read: both sets `closed: true` in `RECORDING_SETS`, `openRecordingSet()` throws, `writeNew()` uses flag `wx`. Run: see T-09-07 |
| T-09-39 | Repudiation | a determinism proof without a new part | medium | mitigate | closed | Read: twelve parts in `requireEveryPart()`; `full-table-game.test.ts` compares three rates and has the control seed 519. Name at `check.mjs:176` |
| T-09-40 | Repudiation | a finding that is raised and then lost | medium | mitigate | closed | Run: I compared the ids, all 17 of round 1 and all 6 of round 2 have a ledger row |
| T-09-41 | Tampering | a fix quietly changes play after session 1 | high | mitigate | closed | Read: "Changes since session 1" names the one change, R1-WR-01. Run: last source commit before the session is `6e9b56c`, 23:21; session 2 was recorded 23:53. Record: the probes ran again |
| T-09-42 | Tampering | a table changed after the approval | high | mitigate | closed | Run: from `6e9b56c` to `61ce9a1` no file of the game changed; in `src` only tests, recordings, the recorder and `saucer-gate.ts`. Read: `replay-targets.test.ts` compares bit for bit |
| T-09-43 | Spoofing | an approval or a rate the user did not give | high | mitigate | closed | Read: `blocking-human` stop, `hz.html` in `play-session.mjs`, reply quoted: "approved 60 and 144, look ok". Run: the plan's verdict check, exit 0. The reply names both rates; no measured rate is on record |
| T-09-44 | Tampering | v1.1 written over while recording the new set | high | mitigate | closed | Run: `61ce9a1` only adds eight recordings, v1.1 equals `8e5cced`. Read: the set is closed in code |
| T-09-45 | Repudiation | a finding of the automatic review that nobody owns | medium | mitigate | closed | Read: owner and three allowed ends in the ledger and in 09-25-SUMMARY. All six rows of 09-REVIEW-DISPOSITION.md say `fixed` since `568b879` |
| T-09-46 | Information Disclosure | servers, session 2 | low | mitigate | closed | Read: as T-09-34. Run: ports are free now, and no folder of the tool is left. The orchestrator stopped the tool on 2026-12-24 at 23:54, right after the answer, checked the three ports and deleted the folder |
| T-09-47 | Denial of Service | a lit time that never ends | low | mitigate | closed | Read: `spinner.ts:76,107-113`, ended at `table-targets.ts:316-325`. Tests `spinner.test.ts:202`, `table-targets.test.ts:401,427` |
| T-09-48 | Repudiation | a probe green without an orbit or a spin | medium | mitigate | closed | Read: floors per bat, `orbit-shots.test.ts:66-68,188-194`; `check.mjs:170`; spins above 0, `drain-bot.test.ts:103`. The control at `orbit-shots.test.ts:328` pays only with a bat touch that the test adds |
| T-09-49 | Tampering | a hook that changes the bot's balls | medium | mitigate | closed | Read: twenty seeds, `drain-bot.test.ts:83-97`, on the approved table with spinner and orbit lines |
| T-09-50 | Denial of Service | arrows that go on and off fast | low | mitigate | closed | Read: fades of 4 and 15 steps, `lamps.ts:138-140`; only a bat lights them, `orbits.ts:26`. Tests `lamps.test.ts:195,206,1327` |
| T-09-51 | Tampering | a feedback call that changes a rule | medium | mitigate | closed | Read: feedback comes last, `table-targets.ts:392-398`. Same end state with and without presentation, `presentation.determinism.test.ts:917` |
| T-09-52 | Denial of Service | a flash too bright | medium | mitigate | closed | Read: hold 2, decay 8, `flash.ts:42`, color `palette.ts:138`, both as in the UI contract. A fallen target takes no hit, `table-targets.ts:273`, so three per bank |
| T-09-53 | Tampering | a hold stretches or loses the ball save | medium | mitigate | closed | Read: `game-session.ts:733-735`. Both sides of 300 and 200 steps, `game-session.test.ts:2167,2181` |
| T-09-54 | Spoofing | a ball drawn where it is not | low | mitigate | closed | Read: `table-renderer.ts:674`. Real catch with a second ball beside it, `table-renderer.test.ts:1958-1982` |
| T-09-55 | Repudiation | a review that names files nobody read | medium | mitigate | closed | Run: 117 of 117 files of the diff are on the list, and all 17 findings name file and line. Three groups: `f422d85`, `25ee0bf`, `3ad2eca`. A list does not prove the reading |
| T-09-56 | Tampering | a review that quietly repairs what it finds | low | mitigate | closed | Run: `git diff 8c70267 3ad2eca` on `src` and `scripts` is empty |
| T-09-SC | Tampering | npm installs, all 25 plans | high | mitigate | closed | Run: `package.json` and `package-lock.json` have no commit since `8e5cced`, the last one is `f6dd378` (Phase 7). No plan lists them in `files_modified` |

### Open, below the threshold

**T-09-32, medium.** The plan's mitigation has two parts. The test for costly calls is there. The limit is not kept: 6.9 ms at the 99th percentile, one frame at 144 Hz.

| Pixel ratio | This phase | Approved build of Phase 8 | Limit of 6.9 ms |
|---|---|---|---|
| 1 | 6.37 ms | 5.54 ms | kept |
| 2 | 8.04 ms | 7.92 ms | missed |

- The dearest pass was fixed (`1c16a9c`), and the rest was reported and not tuned away. One frame at 60 Hz has 16.7 ms, so these numbers fit 60 Hz at both ratios.
- Each number includes reading one pixel back, which costs 3.3 ms at the 99th percentile by itself. A game never does that.
- The user approved both rates and did not comment on the question about stutter. That is no decision about this limit.
- Nothing in `npm run check` measures it. It was measured by hand in plan 20. Run: since then the shipped drawing code has changed in one comment only.

To close it, the user accepts the risk at pixel ratio 2, or a later phase lowers the cost. **Owner: Phase 11.** Its fifth criterion asks for a frame rate measured in the browser at the busiest moment, and a second ball adds to the cost. The row is in 09-REVIEW-LEDGER.md, "Handed on to later phases".

**Accepted risks:** none. No threat has the disposition accept or transfer.
**Unregistered flags:** none. No SUMMARY has a "Threat Flags" section.

**Weaker evidence, closed all the same:** T-09-43 (144 Hz rests on the user's word), T-09-34 (how the servers of session 1 were stopped), T-09-01 and T-09-22 (the runs after each step are Record only).
T-09-38 and T-09-44 stop a mistake, not intent. At `269e412` a set reopened by hand and recorded again would pass every test (09-REVIEW.md, IN-01). `b818a5d` pins the commit of the seven new recordings. A part changed in the code and in `approved-table.jsonl` alike is still seen by `git log` only.

**threats_open:** 0

## Security Audit 2026-12-25

| Metric | Count |
|---|---|
| Threats found | 57 |
| Closed | 56 |
| Open | 1 (0 at or above high) |
