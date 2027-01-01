---
phase: "11"
slug: "lock-multiball-jackpot"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-26"
---

# Phase 11 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `11-RESEARCH.md`, "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4, node environment, jsdom for the page checks |
| **Config file** | `vitest.config.ts` (unit), `vitest.gate.config.ts` (gates), `vitest.record.config.ts` (recorder, never run before the user's approval) |
| **Quick run command** | `npx vitest run src/harness/replay-v11.test.ts src/harness/replay-targets.test.ts src/harness/replay-missions.test.ts src/harness/approved-table.test.ts src/harness/compose-game.test.ts src/game src/physics --reporter=default` |
| **Presentation run** | `npx vitest run src/ui src/app src/audio src/render src/sandbox/presentation-observer.test.ts src/sandbox/cue-pipeline.test.ts --reporter=default` |
| **Types** | `npx tsc --noEmit` |
| **Full suite command** | `npm run check` (per wave), `npm run check -- --build --sizes` (phase gate) |
| **Estimated runtime** | quick 19 s, presentation 23 s, types 22 s (the last two side by side), timed on 2026-12-26 before any Phase 11 code. The whole unit suite took 373 s with five workers on a busy computer. The short runs of the map below that exist today took 8 to 58 s, timed on the same day on a computer in use |

---

## Sampling Rate

- **After every task commit:** the quick run, types, and the test file of the part being built. Presentation tasks run the presentation run instead of `src/game` and `src/physics`, but always the three replay tests. These runs do not depend on each other and can run side by side
- **After every plan wave:** `npm run check`
- **Before `/gsd-verify-work`:** `npm run check -- --build --sizes` green and all failing controls failing
- **Every wave:** `git status --porcelain -- src/harness/recordings` empty until the recording at the end
- **First answer:** within 60 seconds for every task that writes code, from the short run named first in its `<verify>`
- **Second answer:** `npm run check`, up to 10 minutes, at the end of a plan. Start it together with the short run and do not wait for it before reading that one's result. It never replaces the short run, and the short run never replaces it
- **Without a 60-second limit:** tasks whose work is a measurement (11-12-02, 11-19-02), pictures (11-19-01), reading (11-20-01, 11-20-02), a script around the build (11-16-01, 11-21-01) or an answer of the user (11-16-02, 11-16-03, 11-19-03, 11-21-02). Their own command takes seconds, but there is nothing for it to read before the work is done
- **Side by side:** runs that do not depend on each other. Never two full checks at once, and never a full check beside the measurement of the players, because both use all cores

---

## Per-Task Verification Map

One row per task. "quick run" and "presentation run" are the commands above. Every plan that touches `src/game`, `src/physics` or `src/harness` also checks that no file in `src/harness/recordings` changed. 11-01 and 11-02, 11-04 and 11-05, 11-07 and 11-08 share a wave and run only their short checks; the next plan starts with `npm run check` on the joined tree. 11-22 was split off from 11-20 and runs before 11-21, the last plan.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 11-01-01 | 11-01 | 1 | D-34: both younger sets play a frozen table of their own | T-11-02 | Closed recordings are never written | integration | `npx vitest run src/harness/replay-record.test.ts src/harness/replay-targets.test.ts src/harness/replay-missions.test.ts` | ✅ extend | ✅ green |
| 11-01-02 | 11-01 | 1 | D-33: one switch, off by name in every recorded game, asked for by a test | T-11-01 | N/A | integration | `npx vitest run src/harness/compose-game.test.ts src/harness/replay-scenarios.test.ts` and the three replay tests | ✅ extend | ✅ green |
| 11-01-03 | 11-01 | 1 | D-31, MBALL-05: drawn between its own two places on every frame after a drain | T-11-01 | N/A | unit | `npx vitest run src/render/interpolate.test.ts` | ✅ extend | ✅ green |
| 11-02-01 | 11-02 | 1 | D-30: a held ball is solid with a second ball and untouched without one; control: today's hold lets it through | T-11-03, T-11-04, T-11-05 | Only finite places and speeds reach the solver | unit, integration | quick run (`hold-release.test.ts`) | ✅ change one test | ✅ green |
| 11-02-02 | 11-02 | 1 | D-30: 288 hits from 72 directions, a catch beside another ball, the eject bit-equal | T-11-05 | N/A | unit | `npx vitest run src/physics` | ✅ extend | ✅ green |
| 11-03-01 | 11-03 | 2 | D-31: the bat touch of an orbit belongs to a ball; a catch or a launch of the other one leaves it alone | T-11-07 | Places are freed on every step | unit, composed game | quick run (`per-ball.test.ts`, `orbits.test.ts`, `compose-game.test.ts`) | ❌ W0, ✅ | ✅ green |
| 11-03-02 | 11-03 | 2 | D-31: every switch names its ball, and a bumper ends only the shot of the ball that hit it | T-11-06 | No wrapper drops the ball, counted by command | composed game | quick run (`compose-game.test.ts`), types, the count of wrappers | ✅ extend | ✅ green |
| 11-03-03 | 11-03 | 2 | D-31: kicks and cooldowns per ball | T-11-07 | N/A | unit | `npx vitest run src/game/reactive-elements.test.ts`, `npm run check` | ✅ extend | ✅ green |
| 11-04-01 | 11-04 | 3 | D-31, R2-IN-01: launch, kept turns and the slow pass per ball | T-11-08, T-11-09 | N/A | unit, integration | quick run (`table-targets.test.ts`, `spinner.test.ts`) | ✅ extend | ✅ green |
| 11-04-02 | 11-04 | 3 | D-31: a sweep belongs to a ball | T-11-08 | N/A | unit | `npx vitest run src/game/drop-bank.test.ts src/game/drop-bank.table.test.ts src/game/table-targets.test.ts` | ✅ extend | ✅ green |
| 11-05-01 | 11-05 | 3 | MBALL-03, D-15: a saved ball waits, is fed and starts by itself after 12 steps on the approved way; control with 2 | T-11-10, T-11-12 | One formula for the launch, only for a ball at rest | composed game | `npx vitest run src/harness/compose-game.test.ts src/harness/plunge-guide.test.ts src/control` | ✅ extend | ✅ green |
| 11-05-02 | 11-05 | 3 | D-16, D-43: queue, free chute, two balls in the chute, upper one first | T-11-10 | No ball waits for ever | unit, composed game | `npx vitest run src/game/game-session.test.ts src/game/ball-ledger.test.ts src/harness/compose-game.test.ts` | ✅ extend | ✅ green |
| 11-05-03 | 11-05 | 3 | MBALL-04, D-28: search per ball, a ball on the plunger after a tilt with two; control hangs | T-11-11 | Every way out ends within a fixed number of steps | composed game | quick run (`ball-search.table.test.ts`) | ✅ extend | ✅ green |
| 11-06-01 | 11-06 | 4 | MBALL-05: one case with two balls, both judged; control without continuous collision finds crossings | T-11-13 | N/A | unit | `npx vitest run src/harness/two-balls.test.ts` | ❌ W0 | ✅ green |
| 11-06-02 | 11-06 | 4 | MBALL-05: at least 600 simulated seconds without a crossing, ball-to-ball hits above 0 | T-11-13, T-11-14 | N/A | gate | `npx vitest run src/harness/two-balls.test.ts src/harness/replay-scenarios.test.ts`, `npm run check` (labels `two-balls/a`, `two-balls/b`) | ❌ W0 | ✅ green |
| 11-07-01 | 11-07 | 5 | MBALL-01: lock, feed, start on the step the second ball clears the chute, warning at once | T-11-15, T-11-17 | One place decides about a catch | composed game | `npx vitest run src/game/multiball.table.test.ts` | ❌ W0 | ✅ green |
| 11-07-02 | 11-07 | 5 | LOCK-01: second fallen target of the game for the first lock, two banks for each later one; kept over a drain, a tilt and into the next ball; a new game starts empty. D-07: what the next catch would do, and what the catch of this step does, asked apart | T-11-16, T-11-17 | N/A | unit | `npx vitest run src/game/multiball.test.ts` | ❌ W0 | ✅ green |
| 11-07-03 | 11-07 | 5 | MBALL-01, D-07: lock before mission, weak plunges, a wait of a minute, nothing reset | T-11-15 | An open hold always has an end | composed game | quick run, `npx vitest run src/harness/replay-scenarios.test.ts` | ❌ W0 | ✅ green |
| 11-08-01 | 11-08 | 5 | D-36, UI acceptance 27: both rings baked, the same picture byte for byte | T-11-18, T-11-19 | N/A | unit, script | `npx vitest run src/render`, three lines in `look/LOOK.md` | ✅ extend | ✅ green |
| 11-08-02 | 11-08 | 5 | UI acceptance 7, 8: suns and rays, nothing drawn when dark | T-11-18 | N/A | unit | presentation run | ✅ extend | ✅ green |
| 11-09-01 | 11-09 | 6 | MBALL-03: a real multiball in which a ball comes back and plays on | T-11-20 | Armed once per multiball | composed game | `npx vitest run src/game/multiball.table.test.ts` | ❌ W0 | ✅ green |
| 11-09-02 | 11-09 | 6 | MBALL-03, D-43: saved at step 1,439, lost at 1,440; a ball that falls into the chute costs nothing and uses no save. D-08: drained while the other one is locked, it is owed by hand | T-11-20, T-11-21 | N/A | unit, composed game | `npx vitest run src/game/multiball.test.ts src/game/multiball.table.test.ts src/game/game-session.test.ts` | ❌ W0 | ✅ green |
| 11-09-03 | 11-09 | 6 | MBALL-02, D-24: one of two costs nothing; both in one step end the turn once | T-11-21 | N/A | composed game | quick run, `npm run check` | ❌ W0 | ✅ green |
| 11-10-01 | 11-10 | 7 | JACK-01, RANK-01: two jackpots with an orbit between them; the first of a game promotes | T-11-22, T-11-23 | Points through one gate | composed game | `npx vitest run src/game/multiball.table.test.ts src/game/ranks.test.ts` | ❌ W0, ✅ | ✅ green |
| 11-10-02 | 11-10 | 7 | JACK-01, D-19, D-23: 40,000 and 20,000 more each, starts low again; last chance of 360 steps not counting a hold | T-11-23 | N/A | unit, composed game | `npx vitest run src/game/multiball.test.ts src/game/multiball.table.test.ts` | ❌ W0 | ✅ green |
| 11-10-03 | 11-10 | 7 | MBALL-04, D-25, D-26: mission frozen, at least 10 s left | T-11-24 | N/A | unit, composed game | quick run (`missions.test.ts`, `missions.table.test.ts`), `npm run check` | ✅ extend | ✅ green |
| 11-11-01 | 11-11 | 8 | MBALL-04, D-27, D-28: tilt with a locked ball; from a tilt to the next serve at most 1,200 steps | T-11-25, T-11-26 | Every way out ends within a fixed number of steps | composed game | `npx vitest run src/game/multiball.table.test.ts src/game/saucer.table.test.ts` | ❌ W0, ✅ | ✅ green |
| 11-11-02 | 11-11 | 8 | MBALL-04, D-29: every state × every event × 0, 1, 2 balls; three controls | T-11-25 | No state from which nothing leads on | composed game | `npx vitest run src/game/multiball.table.test.ts` | ❌ W0 | ✅ green |
| 11-11-03 | 11-11 | 8 | MBALL-04: watchdog. With only the launcher acting every game ends; world and ledger agree on every step; no tally with a ball in play | T-11-25 | No hang | gate | `npx vitest run src/harness/multiball-watchdog.test.ts`, `npm run check` (labels `multiball-watchdog/a`, `/b`) | ❌ W0 | ✅ green |
| 11-12-01 | 11-12 | 9 | D-32: the players can play with two balls, and play as before with the switch off | T-11-29 | Every game has a cap | integration | `npx vitest run src/harness/mission-players.test.ts` | ✅ extend | ✅ green |
| 11-12-02 | 11-12 | 9 | D-05, D-32: 400 games for each player, share of games with a lock | T-11-27 | N/A | measurement | four rows in `11-MEASUREMENTS.md` | ❌ new | ✅ four rows in `11-MEASUREMENTS.md`, read, not measured again (note 2) |
| 11-12-03 | 11-12 | 9 | D-32, D-33: new reference, ratios kept, rules on by default | T-11-27, T-11-28 | N/A | gate | `npx vitest run src/harness/mission-scores.test.ts src/harness/compose-game.test.ts src/harness/replay-scenarios.test.ts` and the three replay tests, `npm run check` (players) | ✅ measure again | ✅ green |
| 11-13-01 | 11-13 | 10 | D-39: the HUD through a whole multiball | T-11-30, T-11-31 | `textContent` only | composed game | `npx vitest run src/ui src/sandbox/game-e2e.test.ts src/sandbox/main-boot.test.ts` | ✅ extend | ✅ green |
| 11-13-02 | 11-13 | 10 | D-38, UI acceptance 14 to 16, 18, 19: order of every pair, hint, tilt | T-11-31 | N/A | unit, composed game | `npx vitest run src/ui/hud.test.ts src/sandbox/game-e2e.test.ts` | ✅ extend | ✅ green |
| 11-13-03 | 11-13 | 10 | UI acceptance 13, 17: frozen time; every new state in the real page | T-11-32 | No live region for the clock | unit, browser script | `npx vitest run src/ui/hud.test.ts src/sandbox/presentation.determinism.test.ts`, `node .planning/phases/11-lock-multiball-jackpot/look/hud-widths.mjs`, `npm run check` | ❌ new, ✅ | ✅ green |
| 11-14-01 | 11-14 | 11 | UI acceptance 1, 2, 4, 6: lamps on each step from the first target to the last chance | T-11-33, T-11-34 | At most 2 Hz | composed game | `npx vitest run src/render/lamps.test.ts src/render/save-post.test.ts` | ✅ extend | ✅ green |
| 11-14-02 | 11-14 | 11 | UI acceptance 1, 3, 5: every combination; the sunrise, also with reduced motion | T-11-33, T-11-34 | Presentation never changes the game | unit, composed game | `npx vitest run src/render src/sandbox/presentation.determinism.test.ts` | ✅ extend | ✅ green |
| 11-14-03 | 11-14 | 11 | UI acceptance 8, 11, 26: ring and sparks of a jackpot | T-11-34 | No flash of the table | unit | presentation run, `npm run check` | ✅ extend | ✅ green |
| 11-15-01 | 11-15 | 12 | D-37, UI acceptance 20 to 22: a jackpot plays to its end with both balls in the bumpers | T-11-35 | N/A | unit, composed game | `npx vitest run src/audio src/app src/sandbox/presentation-observer.test.ts src/sandbox/cue-pipeline.test.ts` | ✅ extend | ✅ green |
| 11-15-02 | 11-15 | 12 | D-22, UI acceptance 22, 23, 25: lock, start, relight and four ways to lose a ball | T-11-35 | N/A | unit, composed game | presentation run | ✅ extend | ✅ green |
| 11-15-03 | 11-15 | 12 | UI acceptance 24: two balls click at most once in 12 steps | T-11-36 | NaN is refused | unit | `npx vitest run src/app src/audio src/sandbox/cue-pipeline.test.ts`, `npm run check -- --build --sizes` | ❌ W0 | ✅ green |
| 11-16-01 | 11-16 | 13 | D-41: one command serves the build and one with a quick lock | T-11-38, T-11-39 | Local only; quick numbers in a copy | script | titles of ports 5180 and 5181, 200 from 5179, `src` unchanged | ❌ new | ✅ done once, not repeated (note 2) |
| 11-16-02 | 11-16 | 13 | D-05, D-41: play session 1 | T-11-37 | Never answered automatically | user | manual, blocking-human | — | ✅ answered, `11-MEASUREMENTS.md` "Session 1" |
| 11-16-03 | 11-16 | 13 | D-41: the answers word for word, with decision lines | T-11-37 | N/A | script | the nine decision lines in `11-MEASUREMENTS.md` | ❌ new | ✅ record read (note 2) |
| 11-17-01 | 11-17 | 14 | D-41: every answer carried out or handed on | T-11-40 | N/A | integration | quick run, three sections in `11-MEASUREMENTS.md` | ✅ extend | ✅ green |
| 11-17-02 | 11-17 | 14 | D-32: measured again when a value moved | T-11-41 | N/A | gate | `npx vitest run src/harness/mission-scores.test.ts`, `npm run check -- --build --sizes` | ✅ extend | ✅ green |
| 11-18-01 | 11-18 | 15 | MBALL-05, D-35: the recorded game has a lock, a ball-to-ball hit and a jackpot, says so when one is missing, equal at 60, 120 and 144 Hz | T-11-43 | N/A | integration | `npx vitest run src/harness/multiball-game.test.ts` | ❌ W0 | ✅ green |
| 11-18-02 | 11-18 | 15 | D-35: open, empty set; the recorder tried outside the repo | T-11-42 | Closed sets are refused | integration | `npx vitest run src/harness/multiball-game.test.ts src/harness/replay-scenarios.test.ts src/harness/replay-record.test.ts`, `npm run check`, no file in `recordings/v1.1-multiball` | ✅ extend | ✅ green |
| 11-19-01 | 11-19 | 16 | UI acceptance 9 to 11: pictures at three sizes and with color blindness | T-11-44 | N/A | picture | a yes per line in `look/LOOK.md` | ❌ new | ✅ a yes per line in `look/LOOK.md`, read, pictures not taken again (note 2) |
| 11-19-02 | 11-19 | 16 | D-36, UI acceptance 28: frame cost in pairs, then the 99th percentile | T-11-44, T-11-45 | N/A | measurement | `node .planning/phases/11-lock-multiball-jackpot/look/shots.mjs` with `--pairs` and `--bench`, three lines in `look/LOOK.md`, the verdict worked out from the numbers | ✅ extend scenes | ⚠️ pairs below 0 ms, but the limit of 6.9 ms not shown to be kept (note 3) |
| 11-19-03 | 11-19 | 16 | D-36, UI acceptance 28: the user decides when a paired median is above 0, a 99th percentile is over 6.9 ms at either ratio, or no quiet moment was found | T-11-45, T-11-46 | Never answered automatically | user | manual, blocking-human, only when needed | — | ✅ the user accepted it, `look/LOOK.md` "The user's decision" (note 3) |
| 11-20-01 | 11-20 | 17 | D-42: review round 1, rules and harness | T-11-47 | N/A | review | groups in `11-REVIEW-ROUND1.md`, no source changed | ❌ new | ✅ record read, review not repeated (note 2) |
| 11-20-02 | 11-20 | 17 | D-42: review round 1, presentation; every control fails again | T-11-47 | N/A | review | every changed file in the list of files read | ❌ new | ✅ record read, review not repeated (note 2) |
| 11-22-01 | 11-22 | 18 | D-42: an end for every finding of round 1 | T-11-48, T-11-53 | N/A | integration | a row per id of a finding, quick run, presentation run | ❌ new | ✅ green |
| 11-22-02 | 11-22 | 18 | D-42: an end for every inherited row, and the build for session 2 | T-11-48, T-11-53 | N/A | integration | a row per inherited id, `npm run check -- --build --sizes` | ❌ new | ✅ green |
| 11-21-01 | 11-21 | 19 | D-41: finished build, quick lock, build before, rate meter, pictures | T-11-52 | Local only | script | six pages answer, `src` unchanged | ❌ new | ✅ done once, not repeated (note 2) |
| 11-21-02 | 11-21 | 19 | D-35, D-41: play session 2 at 60 and 144 Hz | T-11-49 | Never answered automatically | user | manual, blocking-human; then the line `Final verdict:` | — | ✅ approved, `11-MEASUREMENTS.md` "Session 2" |
| 11-21-03 | 11-21 | 19 | D-35, MBALL-05: the approved game is recorded once and compared bit for bit | T-11-50, T-11-51 | Older sets unchanged | integration | `npx vitest run src/harness/replay-multiball.test.ts src/harness/replay-record.test.ts`, `npm run check -- --build --sizes`, file counts 10, 8, 2 and 2 | ❌ new | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky, or not fully shown*

1. **What "green" rests on:** `npm test` on `a306f91` (2026-12-28, 122 files, 4,743 tests, all passed), and for the gates (`two-balls/a`, `/b`, `multiball-watchdog/a`, `/b`, the players) `npm run check -- --build --sizes`, exit 0, on the source files of `9304cfb`, the last commit that touches them. "File Exists" is the state at planning time; every test file that this page names is there now.
2. The work of these rows is a measurement, a picture, a review or a session. The record was read in this audit, the work was not repeated.
3. **The time of a frame is the one part of MBALL-05 that no test holds.** The busiest moment took 17.43 ms at pixel ratio 1 and 15.99 ms at ratio 2 (99th percentile) on a computer that was 53 % busy. That is above 6.9 ms, and at ratio 1 above the 16.7 ms of 60 Hz too, and it says little about a quiet computer. The user accepted it on 2026-12-27 ("Accept it as it is") and approved the game at 60 and 144 Hz by playing it on 2026-12-28. See "Manual-Only Verifications".
4. "First answer within 60 seconds" was timed in the planning stage and not again. Under load single files took longer.

### Requirement to test

| Requirement | Tests that hold it | State |
|---|---|---|
| LOCK-01 | `multiball.test.ts` ("what lights the first lock of a game", "what lights each later lock", "a lit lock"), `multiball.table.test.ts` ("from two fallen targets to Double Dawn", "a catch locks only with a lit lock") | COVERED |
| MBALL-01 | `multiball.table.test.ts` ("a full plunge starts it on the step on which the second ball is clear of the chute", "the second ball waits for the player", "two balls at the cup") | COVERED |
| MBALL-02 | `multiball.table.test.ts` ("losing one of two balls costs nothing", with a control), `multiball.test.ts` ("it is over when one ball is left in all") | COVERED |
| MBALL-03 | `multiball.test.ts` ("the ball save of Double Dawn"), `multiball.table.test.ts` ("a ball lost in Double Dawn comes back", "the limits of the save") | COVERED |
| MBALL-04 | `multiball.table.test.ts` ("every state against every event", "a tilt sends every ball off", "a mission waits while multiball lasts"), `multiball-watchdog.test.ts` and its two gates, each with controls that hang | COVERED |
| MBALL-05 | `two-balls.test.ts` and its two gates (no crossing), `multiball-game.test.ts` and `replay-multiball.test.ts` (equal at 60, 120 and 144 Hz) | COVERED, but for the time of a frame (note 3) |
| JACK-01 | `multiball.test.ts` ("what a jackpot pays, and whom it promotes", "the last chance"), `multiball.table.test.ts` ("the jackpot of Double Dawn", "what the jackpots of a multiball are worth") | COVERED |

---

## Wave 0 Requirements

- [x] `src/game/multiball.test.ts`: LOCK-01, MBALL-02, MBALL-03, JACK-01, in 11-07
- [x] `src/game/multiball.table.test.ts`: MBALL-01, MBALL-04, D-43, on `table-with-hits.ts`, in 11-07
- [x] `src/game/per-ball.test.ts`: the places per ball (D-31), in 11-03
- [x] `src/harness/two-balls.ts` with its test, two gate files and `[activity]` lines named in `scripts/check.mjs`: MBALL-05, in 11-06
- [x] `src/harness/multiball-watchdog.ts` with its test and two gate files: MBALL-04, in 11-11
- [x] `src/harness/multiball-game.ts` with its test: MBALL-05, in 11-18
- [x] Framework install: none

---

## Manual-Only Verifications

The answers are the user's own words and are never filled in automatically.

| Behavior | Requirement | Why Manual | Test Instructions | The user's words |
|----------|-------------|------------|-------------------|--------|
| Feel, frequency and values of lock, multiball and jackpot | LOCK-01, MBALL-01 to MBALL-03, JACK-01, D-05, D-41 | Only a person can judge how two balls feel and whether multiball comes often enough | Play session 1 (11-16), once lock, multiball and jackpot work | Session 1: "1 out of 3, ok, balls feel good, click ok", and the plunger that shows itself, built in 11-17. The jackpot values: not commented in either session |
| Double Dawn feels like two sunrises, both balls can be followed, sounds fit, losing one of two feels light | MBALL-02, JACK-01, UI contract "Only the user can judge" | Eye and ear | Play session 2 (11-21) with everything in, at 60 and 144 Hz. The approval before the recording (D-35) is given there | Session 2: "approved 60 and 144, looks good". No single point commented |
| Accepting a frame time over the 144 Hz limit, or a frame that costs more than before this phase | MBALL-05, D-36, UI acceptance 28 | The user decides on a measured number | 11-19, only if the 99th percentile stays over 6.9 ms at pixel ratio 1 or 2, a paired median is above 0 ms, or no quiet moment was found | 2026-12-27: "Accept it as it is" |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies (counted in the plan files: only 11-16-02, play session 1, has none)
- [x] Sampling continuity: no 3 consecutive tasks without automated verify. From 11-19-01 to 11-20-02 the commands read records (pictures, times, reviews) and run no code of the game
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [ ] First answer within 60 s for every task that writes code, with the exceptions named under "Sampling Rate" (not timed again, note 4)
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-28: each of the seven requirements has a green automated test. The time of a frame has none and rests on the user's word

## Validation Audit 2026-12-28

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
