---
phase: "9"
slug: "new-targets"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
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

Task IDs (phase-plan-task), plans and waves come from the PLAN.md files.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 09-04-01, 09-04-02 | 04 | 4 | D-27: replays bit-identical on `V11_TABLE_SPEC` and on the full table without guide and bank; replay table holds exactly the approved ids | T-09-06, T-09-07 | N/A | integration | `npx vitest run src/harness/replay-v11.test.ts src/harness/approved-table.test.ts` | ✅ extend | ⬜ pending |
| 09-09-01, 09-11-02 | 09, 11 | 9, 11 | TARG-01 | T-09-12, T-09-19 | `setElementEnabled` rejects unknown ids | unit, real table | `npx vitest run src/game/drop-bank.test.ts src/game/drop-bank.table.test.ts` | ❌ W0 | ⬜ pending |
| 09-11-01 | 11 | 11 | TARG-01, D-03: holds 76 to 81 touch no target and reach the left bat first | T-09-14 | N/A | integration | `npx vitest run src/harness/plunge-guide.test.ts` | ❌ W0 | ⬜ pending |
| 09-09-02, 09-11-02 | 09, 11 | 9, 11 | TARG-02 | T-09-18, T-09-19 | The waiting reset never pushes a ball and always ends once the space is clear | unit, real table | `npx vitest run src/game/drop-bank.test.ts src/game/drop-bank.table.test.ts` | ❌ W0 | ⬜ pending |
| 09-09-03 | 09 | 9 | COMBO-02 | — | N/A | unit | `npx vitest run src/game/drop-bank.test.ts` | ❌ W0 | ⬜ pending |
| 09-05-01, 09-07-02 | 05, 07 | 5, 7 | SPIN-01 | T-09-09 | At most 12 turns per crossing | unit, integration | `npx vitest run src/game/spinner.test.ts` | ❌ W0 | ⬜ pending |
| 09-06-01, 09-17-01 | 06, 17 | 6, 17 | COMBO-01 | T-09-47 | N/A | unit | `npx vitest run src/game/spinner.test.ts` | ❌ W0 | ⬜ pending |
| 09-05-02, 09-07-02 | 05, 07 | 5, 7 | SPIN-02 | — | N/A | integration | `npx vitest run src/sandbox/skill-shot-e2e.test.ts` | ✅ extend | ⬜ pending |
| 09-06-02, 09-07-01 | 06, 07 | 6, 7 | ORB-01 | T-09-11, T-09-48 | One award per bat touch | unit, integration | `npx vitest run src/game/orbits.test.ts src/harness/orbit-shots.test.ts src/harness/pads.test.ts` | ❌ W0, ✅ extend | ⬜ pending |
| 09-16-01, 09-18-01 | 16, 18 | 16, 18 | SCOOP-01: capture and eject | T-09-28, T-09-30 | `holdBall` and `releaseBall` reject non-finite values | integration | `npx vitest run src/harness/saucer.test.ts` | ❌ W0 | ⬜ pending |
| 09-17-01, 09-17-02 | 17 | 17 | SCOOP-01: held ball × tilt, nudge, start key, bats, save timer, grace | T-09-27, T-09-53 | Every hold ends within a fixed number of steps | unit, integration | `npx vitest run src/game/saucer.test.ts src/game/saucer.table.test.ts src/sandbox/game-e2e.test.ts` | ❌ W0, ✅ extend | ⬜ pending |
| 09-12-01 | 12 | 12 | D-20: ledger size equals balls on the table on every step | T-09-20, T-09-21 | Fixed-size drain list | unit | `npx vitest run src/game/ball-ledger.test.ts src/sandbox/game.determinism.test.ts` | ❌ W0, ✅ extend | ⬜ pending |
| 09-13-02 | 13 | 13 | Criterion 5: gaps, resting spots, traps in all 8 target states | T-09-23 | N/A | integration | `npx vitest run src/harness/table-gaps.test.ts src/harness/trap-sweep.test.ts` | ✅ extend | ⬜ pending |
| 09-13-01, 09-13-03, 09-18-02 | 13, 18 | 13, 18 | Criterion 5: soaks, drain bot, save post with targets up, down and switching; drain rate and direct share with the saucer | T-09-24, T-09-31 | N/A | gate | `npm run soak` | ✅ extend | ⬜ pending |
| 09-02-01 | 02 | 2 | D-25 | T-09-03 | N/A | unit | `npx vitest run src/audio/voice-pool.test.ts` | ✅ extend | ⬜ pending |
| 09-10-02, 09-15-01 | 10, 15 | 10, 15 | D-24 | T-09-17, T-09-25 | `textContent` only | unit | `npx vitest run src/ui/hud.test.ts` | ✅ extend | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Deliberately Failing Controls

A guard counts only when its control fails.

| Control | Must go wrong |
|---------|---------------|
| Guide with slope 0.40 | Holds 76 to 80 drain without a bat |
| No guide | Holds 76 to 80 hit the top target with more than 4 m/s |
| `setSensor(true)` instead of the collision filter | A sleeping ball stays in the air for 200 steps |
| End-of-step test instead of the swept test, radius 0.08 | Misses on-line shots |
| Eject (-1.0, 0) from (1.45, 4.35) | Some variations never touch a bat |
| Orbit rule without the bumper condition | A launch with hold 58 or 63 scores once a bat touch is assumed at the serve. A real launch has none, so in the game it pays nothing either way. There the near lanes show it: they pay 3 and 8 instead of 0 and 0 |
| Saucer countdown gated by `isLive()` | A tilt with a held ball never ends |
| Bank raised without the clear test | A ball at x 0.105 jumps 0.07 m in one step |
| Soak that keeps the walls of fallen targets | Reports an escape that is none |
| Replay table with one approved element left out | The id test names it |

---

## Wave 0 Requirements

- [ ] `V11_TABLE_SPEC` in `src/table/spec.ts`, a table parameter for `playScriptedGame`, and the id test — D-27
- [ ] `src/harness/compose-game.ts` — D-34
- [ ] Optional hook in `playBall` for extra rules, off by default, with a test that the bot plays the same balls as before
- [ ] `src/harness/plunge-guide.test.ts` — TARG-01, D-03
- [ ] `src/harness/saucer.test.ts` — SCOOP-01
- [ ] New names in the activity lists of `scripts/check.mjs`, so a silent probe cannot pass
- [ ] Framework install: none

The new unit test files (`drop-bank`, `drop-bank.table`, `spinner`, `orbits`, `saucer`, `ball-ledger`) are created by the task that builds the part.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Saucer place, catch and eject; how often a catch interrupts play; the changed full plunge; look of the guide wall | SCOOP-01, D-03, D-13, D-31 | Feel cannot be computed | Play session 1, with a build at (1.45, 4.60) and one at (1.45, 4.35). The answer is the user's own words, never filled in automatically |
| Everything together at 60 and 144 Hz; before and after of UI-01 to UI-05 | all, D-26, D-31 | Feel and look | Play session 2, same rule. Only after approval are new recordings made (D-28) |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s per task
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
