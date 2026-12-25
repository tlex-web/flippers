---
phase: "9"
slug: "new-targets"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-24"
---

# Phase 9 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `09-RESEARCH.md`, "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.12, node environment |
| **Config file** | `vitest.config.ts` (unit), `vitest.gate.config.ts` (soak), `vitest.record.config.ts` (recorder) |
| **Quick run command** | `npx vitest run src/harness/replay-v11.test.ts src/harness/approved-table.test.ts src/game` |
| **Full suite command** | `npm run check` (per wave), `npm run check -- --build --sizes` (phase gate) |
| **Estimated runtime** | quick 9 s, `npm run check` 117 s, both timed on 2026-12-24 before any Phase 9 code. The phase gate was not timed |

---

## Sampling Rate

- **After every task commit:** the quick run, plus the test file of the part being built
- **After any change of guide, bank or saucer numbers:** `npx vitest run src/harness/plunge-guide.test.ts src/harness/pads.test.ts src/harness/table-gaps.test.ts src/harness/trap-sweep.test.ts src/harness/root-shot-v1.test.ts` (each file from the moment it exists)
- **After every plan wave:** `npm run check`
- **Before `/gsd-verify-work`:** `npm run check -- --build --sizes` green and all failing controls failing
- **Max feedback latency:** 30 seconds per task, 120 seconds per wave

---

## Per-Task Verification Map

Task IDs (phase-plan-task), plans and waves come from the PLAN.md files. Commands, files and texts as of the audit of 2026-12-25.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 09-04-01, 09-04-02 | 04 | 4 | D-27: replays bit-identical on `V11_TABLE_SPEC` (60, 120 and 144 Hz) and on the full table without guide and bank (60 Hz; the two 120 Hz scenarios at 120); replay table holds exactly the approved ids | T-09-06, T-09-07 | N/A | integration | `npx vitest run src/harness/replay-v11.test.ts src/harness/approved-table.test.ts` | ✅ | ✅ green |
| 09-09-01, 09-11-02 | 09, 11 | 9, 11 | TARG-01: each target falls to aimed flips, pays 1,500, stays down | T-09-12, T-09-19 | `setElementEnabled` rejects unknown ids | unit, real table | `npx vitest run src/game/drop-bank.test.ts src/game/drop-bank.table.test.ts src/game/table-targets.test.ts src/physics/element-switch.test.ts` | ✅ | ✅ green |
| 09-14-01, 09-14-02 | 14 | 14 | TARG-01: a target is seen, heard and felt | — | N/A | unit | `npx vitest run src/render/moving-parts.test.ts src/render/table-renderer.test.ts src/audio/recipes.test.ts src/app/cue-queue.test.ts src/render/particles.test.ts src/render/shake.test.ts` | ✅ | ✅ green |
| 09-11-01 | 11 | 11 | TARG-01, D-03: holds 76 to 81 touch no target and reach the left bat first, with the bats at rest or flipped at 8 moments each (not at every step, see 09-MEASUREMENTS.md) | T-09-14 | N/A | integration | `npx vitest run src/harness/plunge-guide.test.ts` | ✅ | ✅ green |
| 09-09-02, 09-11-02 | 09, 11 | 9, 11 | TARG-02: 12,000, rise after 90 steps, new ball and game over, not on a re-serve | T-09-18, T-09-19 | The waiting reset never pushes a ball and always ends once the space is clear | unit, real table | `npx vitest run src/game/drop-bank.test.ts src/game/drop-bank.table.test.ts src/game/table-targets.test.ts` | ✅ | ✅ green |
| 09-09-03 | 09 | 9 | COMBO-02: two or three with one shot; a bat touch ends the chain | — | N/A | unit, real bus | `npx vitest run src/game/drop-bank.test.ts src/game/table-targets.test.ts` | ✅ | ✅ green |
| 09-05-01, 09-07-02 | 05, 07 | 5, 7 | SPIN-01: turns follow the speed, each turn pays, the ball is not slowed | T-09-09 | At most 12 turns per crossing | unit, integration | `npx vitest run src/game/spinner.test.ts src/game/table-targets.test.ts src/harness/compose-game.test.ts src/harness/drain-bot.test.ts` | ✅ | ✅ green |
| 09-08-01, 09-08-02 | 08 | 8 | SPIN-01: the plate turns, each turn ticks, pitch follows the speed | — | N/A | unit | `npx vitest run src/render/moving-parts.test.ts src/render/table-renderer.test.ts src/audio/recipes.test.ts src/audio/voice-pool.test.ts` | ✅ | ✅ green |
| 09-06-01, 09-17-01 | 06, 17 | 6, 17 | COMBO-01: either inlane lights it for 720 steps, 1,000 per turn, a drain or tilt ends it, a held ball stops the time | T-09-47 | N/A | unit, integration | `npx vitest run src/game/spinner.test.ts src/game/table-targets.test.ts src/harness/compose-game.test.ts` | ✅ | ✅ green |
| 09-05-02, 09-07-02 | 05, 07 | 5, 7 | SPIN-02: 82 holds decided by the same switch with spinner and orbit lines (on the approved table plus those two, not on the shipped one) | — | N/A | integration | `npx vitest run src/sandbox/skill-shot-e2e.test.ts src/game/skill-shot.test.ts` | ✅ | ✅ green |
| 09-06-02, 09-07-01 | 06, 07 | 6, 7 | ORB-01: up only, both sides, after a bat, no launch pays | T-09-11, T-09-48 | One award per bat touch | unit, integration | `npx vitest run src/game/orbits.test.ts src/game/table-targets.test.ts src/harness/orbit-shots.test.ts src/harness/compose-game.test.ts src/harness/pads.test.ts` | ✅ | ✅ green |
| 09-16-01, 09-18-01 | 16, 18 | 16, 18 | SCOOP-01: capture, and eject to the left bat over 121 speeds and angles | T-09-28, T-09-30 | `holdBall` and `releaseBall` reject non-finite values | integration | `npx vitest run src/harness/saucer.test.ts src/game/saucer.test.ts src/physics/hold-release.test.ts` | ✅ | ✅ green |
| 09-17-01, 09-17-02 | 17 | 17 | SCOOP-01: held ball × tilt, nudge, start key, bats, save timer, grace, rising bank; ball search | T-09-27, T-09-53 | Every hold ends within a fixed number of steps | unit, integration | `npx vitest run src/game/saucer.test.ts src/game/saucer.table.test.ts src/game/game-session.test.ts src/sandbox/game-e2e.test.ts` | ✅ | ✅ green |
| 09-19-01, 09-19-02 | 19 | 19 | SCOOP-01: warns with light and sound | — | N/A | unit | `npx vitest run src/render/lamps.test.ts src/audio/recipes.test.ts src/sandbox/presentation-observer.test.ts src/render/table-renderer.test.ts` | ✅ | ✅ green |
| 09-12-01 | 12 | 12 | D-20: ledger size equals balls on the table on every step | T-09-20, T-09-21 | Fixed-size drain list | unit, integration | `npx vitest run src/game/ball-ledger.test.ts src/sandbox/game.determinism.test.ts src/game/ball-search.table.test.ts src/harness/full-table-game.test.ts` | ✅ | ✅ green |
| 09-13-02 | 13 | 13 | Criterion 5: gaps, resting spots, traps in all 8 target states | T-09-23 | N/A | integration | `npx vitest run src/harness/table-gaps.test.ts src/harness/trap-sweep.test.ts` | ✅ | ✅ green |
| 09-13-01, 09-13-03, 09-18-02 | 13, 18 | 13, 18 | Criterion 5: soaks up and down, and switching in the reactive soaks and saucer bots; drain bot up and down; save post up and down; direct share with the saucer. The drain rate and ball time are printed and have no limit | T-09-24, T-09-31 | N/A | gate | `npm run soak` | ✅ | ✅ green (record) |
| 09-02-01 | 02 | 2 | D-25 | T-09-03 | N/A | unit | `npx vitest run src/audio/voice-pool.test.ts src/audio/recipes.test.ts src/audio/audio-engine.test.ts` | ✅ | ✅ green |
| 09-10-02, 09-15-01 | 10, 15 | 10, 15 | D-24 | T-09-17, T-09-25 | `textContent` only | unit | `npx vitest run src/ui/hud.test.ts` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

**What was run (audit of 2026-12-25, on `e58bdf9`; `src` and `scripts` equal `823fa0b`):** 20 test files with 510 tests and 35 files with 1,295 tests, at most 6 workers, both exit 0, no test failed. The gate row was not run again: it rests on the full check on `823fa0b`, exit 0.

### Success criteria

| Criterion | Rows that check it | Not automated |
|-----------|--------------------|---------------|
| 1, drop bank and sweep | TARG-01, TARG-02, COMBO-02 | — |
| 2, spinner, lit spinner, orbits | SPIN-01, COMBO-01, ORB-01 | — |
| 3, launch past spinner and orbit sensors | SPIN-02 | — |
| 4, saucer | SCOOP-01 (three rows) | — |
| 5, whole table, approved feel, review rows | table-gaps, trap-sweep, gate row | "The approved feel still holds": session 2. "No review finding without an owner": 09-REVIEW-LEDGER.md and 09-REVIEW-DISPOSITION.md (documents) |

### Decisions

| Decision | Checked by |
|----------|------------|
| D-01 | drop-bank.test, drop-bank.table.test, plunge-guide.test |
| D-02 | drop-bank.test (`isRealHit`), drop-bank.table.test |
| D-03 | plunge-guide.test; the changed full plunge: manual, session 1 |
| D-04 | drop-bank.test, table-targets.test |
| D-05 | drop-bank.test, drop-bank.table.test, table-targets.test |
| D-06 | drop-bank.test, table-targets.test |
| D-07 | drain-bot.test (same 20 balls), replay-v11.test (no body) |
| D-08 | spinner.test; one tick per turn: cue-queue.test, recipes.test |
| D-09 | table-targets.test |
| D-10 | spinner.test, table-targets.test, compose-game.test |
| D-11 | orbits.test, table-targets.test, orbit-shots.test |
| D-12 | skill-shot.test, skill-shot-e2e.test, table-targets.test |
| D-13 | table-world.test, resolve.test, pads.test; the choice of place: manual, session 1 |
| D-14 | saucer.test (harness) |
| D-15 | saucer gates (direct share only); drain rate and ball time: document only (09-MEASUREMENTS.md) |
| D-16 | saucer.test (game), lamps.test, recipes.test |
| D-17 | saucer.test (harness), saucer gates |
| D-18 | table-targets.test, saucer.table.test |
| D-19 | game-session.test, saucer.table.test, table-targets.test, lamps.test |
| D-20 | ball-ledger.test, game.determinism.test, replay-v11.test |
| D-21 | palette.test, lamps.test |
| D-22 | moving-parts.test, table-renderer.test |
| D-23 | lamps.test; how it reads: manual, session 2 (not commented) |
| D-24 | hud.test, presentation-observer.test |
| D-25 | voice-pool.test, recipes.test, audio-engine.test |
| D-26 | UI-01 and UI-04 table-renderer.test, UI-02 and UI-05 static-layer.test, UI-03 save-post.test; look: manual, session 2 |
| D-27 | replay-v11.test, approved-table.test |
| D-28 | replay-targets.test; approval first: manual, session 2 |
| D-29 | table-gaps.test, trap-sweep.test, root-shot-down.test, gates |
| D-30 [informational] | document only |
| D-31 [informational] | manual: sessions 1 and 2 |
| D-32 [informational] | document only |
| D-33 | presentation-observer.test, ball-search.table.test |
| D-34 | compose-game.test; that the named files use it: document only |

---

## Deliberately Failing Controls

A guard counts only when its control fails. All ten are in the tests, and all passed in this audit, which means that each broken variant still goes wrong.

| Control | Must go wrong | Where |
|---------|---------------|-------|
| Guide with slope 0.40 | Holds 76 to 81 drain without a bat | `src/harness/plunge-guide.test.ts`, "RED control: with slope 0.40 ..." |
| No guide | Holds 76 to 81 hit the top target with more than 4 m/s | same, "RED control: without a guide ..." |
| `setSensor(true)` instead of the collision filter | A sleeping ball stays in the air for 200 steps | `src/physics/element-switch.test.ts`, "control: with setSensor(true) instead ..." |
| End-of-step test instead of the swept test, radius 0.08 | Misses on-line shots (the count of misses must be above 0 at the shipped ball) | `src/harness/saucer.test.ts`, "control: judged by the place at the end of each step ..." |
| Eject from y 4.35 at 0.8 to 1.2 m/s, 10 degrees either way (not only (-1.0, 0)) | Some variations never touch a bat (shipped ball only) | same, "control: from y 4.35 at 1 m/s ..." |
| Orbit rule without the bumper condition | A launch with hold 58, 59, 63 or 65 scores once a bat touch is assumed at the serve. A real launch has none, so in the game it pays nothing either way. There the near lanes show it: they pay 3 and 8 instead of 0 and 0 (the second half is a comment and the assertion of 0 and 0, not a run without the condition) | `src/harness/orbit-shots.test.ts`, "RED control: without the bumper and sling hits ..." |
| Saucer countdown gated by `isLive()` | A tilt with a held ball never ends | `src/game/saucer.table.test.ts`, "control: with the targets serviced only while the game is live ..." |
| Bank raised without the clear test | A ball at x 0.105 jumps more than 0.05 m in one step (measured 0.07) | `src/game/drop-bank.table.test.ts`, "RED control: raised without the clear test ..." |
| Soak that keeps the walls of fallen targets | Reports an escape that is none | `src/harness/reactive-soak.test.ts`, "(5) control: with the walls the world began with ..." |
| Replay table with one approved element left out | The id test names it | `src/harness/approved-table.test.ts`, "the check names an element that is missing, extra or misplaced" |

---

## Wave 0 Requirements

- [x] `V11_TABLE_SPEC` in `src/table/spec.ts`, a table parameter for `playScriptedGame`, and the id test — D-27
- [x] `src/harness/compose-game.ts` — D-34
- [x] Optional hook in `playBall` for extra rules, off by default, with a test that the bot plays the same balls as before (`drain-bot.test.ts`, 20 balls)
- [x] `src/harness/plunge-guide.test.ts` — TARG-01, D-03
- [x] `src/harness/saucer.test.ts` — SCOOP-01
- [x] New names in the activity lists of `scripts/check.mjs`, so a silent probe cannot pass
- [x] Framework install: none

The new unit test files (`drop-bank`, `drop-bank.table`, `spinner`, `orbits`, `saucer`, `ball-ledger`) exist.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Saucer place, catch and eject; how often a catch interrupts play; the changed full plunge; look of the guide wall | SCOOP-01, D-03, D-13, D-31 | Feel cannot be computed | Play session 1, with a build at (1.45, 4.60) and one at (1.45, 4.35). The answer is the user's own words, never filled in automatically |
| Everything together at 60 and 144 Hz; before and after of UI-01 to UI-05 | all, D-26, D-31 | Feel and look | Play session 2, same rule. Only after approval are new recordings made (D-28) |

Both sessions have been played. Quoted from 09-MEASUREMENTS.md.

**Session 1**, the user's reply, word for word:

> A, plunge ok, wall ok

| Point | Answer |
|-------|--------|
| Place of the saucer | "A" |
| Changed full plunge | "plunge ok" |
| Wall above the targets | "wall ok" |
| Catch; balls that roll over the hole; hold and eject; three sounds of the cup; loudness of the fanfare; shake | not commented |

**Session 2**, the user's reply, word for word (the message ended with a stray quotation mark):

> approved 60 and 144, look ok

| Point | Answer |
|-------|--------|
| Table at 60 Hz and at 144 Hz | "approved 60 and 144" |
| Five look corrections | "look ok" |
| Bats, plunger and drains | not commented on its own |
| Targets; spinner at 60 Hz; green arrows and blue ring; cup and rolling over; hold and eject; ticks, cup sounds, warning, fanfare; spinner lit after a ball save; orange targets after a tilt; lamps before a game; stuck balls or stutter | not commented |

"Not commented" is not an approval of that point. 144 Hz was played on the user's 240 Hz screen set to 144.

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [ ] Feedback latency < 30s per task (not met for every part: quick run 17 s, with `saucer.test.ts` 28 s, with `trap-sweep.test.ts` 47 s, at 6 workers on a computer in shared use)
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated by audit on 2026-12-25. Every requirement has a green automated test. The manual rows are answered above; the points marked "not commented" stay open as approvals.

## Validation Audit 2026-12-25

| Metric | Count |
|---|---|
| Gaps found (behavior without a test) | 0 |
| Resolved | 0 |
| Escalated | 0 |

No test file changed. Two rules that the map did not name were broken on trial in `src/game/table-targets.ts` and put back: without `bank.newShot()` on a bat touch 2 tests of `table-targets.test.ts` fail, and with an orbit paid on any crossing 3 tests of it fail.

## Validation Audit 2026-12-25

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
