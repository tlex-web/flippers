---
phase: "10"
slug: "missions-ranks"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-25"
---

# Phase 10 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `10-RESEARCH.md`, "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4, node environment, jsdom for the page checks |
| **Config file** | `vitest.config.ts` (unit), `vitest.gate.config.ts` (gates), `vitest.record.config.ts` (recorder, never run before the user's approval) |
| **Quick run command** | `npx vitest run src/harness/replay-v11.test.ts src/harness/replay-targets.test.ts src/harness/approved-table.test.ts src/game --reporter=default` |
| **Presentation run** | `npx vitest run src/ui src/render/view-transform.test.ts src/sandbox/apply-view.test.ts src/app src/audio src/render/lamps.test.ts src/sandbox/presentation-observer.test.ts --reporter=default` |
| **Types** | `npx tsc --noEmit` |
| **Full suite command** | `npm run check` (per wave), `npm run check -- --build --sizes` (phase gate) |
| **Estimated runtime** | quick 25 s, presentation 23 s, types 16 s, timed on 2026-12-25 before any Phase 10 code. `npm run check` was 117 s before Phase 9 and was not timed again |

---

## Sampling Rate

- **After every task commit:** the quick run, types, and the test file of the part being built. Presentation tasks run the presentation run instead of the game folder, but always the two replay tests
- **After every plan wave:** `npm run check`
- **Before `/gsd-verify-work`:** `npm run check -- --build --sizes` green and all failing controls failing
- **Max feedback latency:** 45 seconds per task

---

## Per-Task Verification Map

One row per task. "quick run" and "presentation run" are the commands above; every plan that touches `src/game` or `src/harness` also checks that no file in `src/harness/recordings` changed. The plans run one after the other, so wave and plan number are the same.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 10-01-01 | 10-01 | 1 | D-34: `missionRules` off in every scenario of both closed sets, by default on, off without a saucer | T-10-01 | N/A | integration | `npx vitest run src/harness/compose-game.test.ts src/harness/replay-scenarios.test.ts` and both replay tests | ✅ extend | ⬜ pending |
| 10-01-02 | 10-01 | 1 | D-10, D-11, D-14: is a ball held, does the clock run, a new game is told before its serve | T-10-01, T-10-02 | One answer from the ledger | unit, integration | quick run, `npm run check` | ✅ extend | ⬜ pending |
| 10-02-01 | 10-02 | 2 | MISS-01, MISS-02, MISS-06: a catch starts Stoke the Coils, ten hits complete it, points, rank and HUD follow | T-10-05, T-10-06 | `textContent` only, points through the gate | composed game | `npx vitest run src/sandbox/game-e2e.test.ts src/harness/compose-game.test.ts src/ui` | ✅ extend | ⬜ pending |
| 10-02-02 | 10-02 | 2 | MISS-01, MISS-02, MISS-05, RANK-01, RANK-02: four counts, queue in all orders, repeats, ladder, second game | — | N/A | unit | quick run (`missions.test.ts`, `ranks.test.ts`) | ❌ W0 | ⬜ pending |
| 10-02-03 | 10-02 | 2 | RANK-03: a reload keeps it; throwing getter, read and write; bad values count as none | T-10-03, T-10-04 | Accept only `^[1-5]$` from storage, never use it as an index before the check | unit | `npx vitest run src/game/ranks.test.ts src/game/missions.test.ts src/harness/compose-game.test.ts` | ❌ W0 | ⬜ pending |
| 10-03-01 | 10-03 | 3 | MISS-04: 40 s from the eject, 5 last seconds, grace, both sides of the last step | T-10-07 | Every timer counts down in fixed steps | unit, composed game | `npx vitest run src/game/missions.test.ts src/harness/compose-game.test.ts` | ❌ W0, ✅ | ⬜ pending |
| 10-03-02 | 10-03 | 3 | D-05: hold 180 only at a mission start; tilt to next serve below 1,200 steps; new seeds; rules on differ from the closed recording | T-10-07, T-10-09 | Every hold ends within a fixed number of steps | integration | quick run, `npx vitest run src/harness/full-table-game.test.ts src/render/lamps.test.ts src/sandbox` | ✅ extend | ⬜ pending |
| 10-03-03 | 10-03 | 3 | MISS-05, D-14: every mission × every ending × place of the ball; a save keeps it; completion on the step of the drain counts; three controls | T-10-07, T-10-08 | No state leaves a mission running for good | composed game | `npx vitest run src/game/missions.table.test.ts` | ❌ W0 | ⬜ pending |
| 10-04-01 | 10-04 | 4 | BONUS-01, RANK-02: total = rows × rank at the drain; a tilt forfeits; lengths for 0 to 6 rows and ranks 1 to 5 | T-10-10, T-10-11, T-10-12 | The tally always ends, one credit | unit, composed game | quick run, `npx vitest run src/sandbox/game-e2e.test.ts` | ✅ extend | ⬜ pending |
| 10-04-02 | 10-04 | 4 | BONUS-01, D-28: six rows, rank row and TOTAL in the panel; one tick per place | T-10-12 | `textContent` only | unit | presentation run | ✅ extend | ⬜ pending |
| 10-05-01 | 10-05 | 5 | MISS-03, RANK-02: exact texts of all 11 states, time shown, `data-low` (acceptance 6 to 8) | T-10-13, T-10-14, T-10-15 | No live region for the clock | unit, composed game | `npx vitest run src/ui src/sandbox/game-e2e.test.ts src/sandbox/presentation.determinism.test.ts` | ✅ extend | ⬜ pending |
| 10-05-02 | 10-05 | 5 | MISS-03, MISS-06: order of the status line, at most 23 characters (acceptance 9) | T-10-14 | N/A | unit, composed game | `npx vitest run src/ui src/game/missions.test.ts src/sandbox/game-e2e.test.ts` | ✅ extend | ⬜ pending |
| 10-05-03 | 10-05 | 5 | MISS-03, D-20: four rows in the bar, fixed heights, the status line stays the widest (acceptance 4) | — | N/A | unit | presentation run | ✅ extend | ⬜ pending |
| 10-06-01 | 10-06 | 6 | MISS-03, D-15, D-16: 19 lamps, exactly the named goal blinks at 2 Hz (acceptance 12, 13, 25) | T-10-16 | At most 2 Hz | unit, composed game | `npx vitest run src/render` | ✅ extend | ⬜ pending |
| 10-06-02 | 10-06 | 6 | MISS-06, D-23: the sweep, each lamp once; reduced motion without a lap (acceptance 17, 18) | T-10-16, T-10-17 | Presentation never changes the game | unit, composed game | `npx vitest run src/render/lamps.test.ts src/sandbox/presentation.determinism.test.ts` | ✅ extend | ⬜ pending |
| 10-07-01 | 10-07 | 7 | MISS-04, MISS-06: five cues, five ticks, points, cue, sweep and rank on one step (acceptance 19, 21) | T-10-18, T-10-19 | N/A | unit, composed game | `npx vitest run src/audio src/app src/sandbox/presentation-observer.test.ts src/sandbox/cue-pipeline.test.ts` | ✅ extend | ⬜ pending |
| 10-07-02 | 10-07 | 7 | MISS-06, D-22: one headline for 160 steps; the fanfare survives a full pool (acceptance 20, 22) | T-10-18 | N/A | unit | presentation run | ✅ extend | ⬜ pending |
| 10-08-01 | 10-08 | 8 | D-40: one command serves the build and one with short missions | T-10-21, T-10-22 | Local only; low counts in a copy | script | titles of ports 5180 and 5181, 200 from 5179, `src` unchanged | ❌ new | ⬜ pending |
| 10-08-02 | 10-08 | 8 | D-08, D-40, MISS-02 to MISS-04: play session 1 | T-10-20 | Never answered automatically | user | manual, blocking-human | — | ⬜ pending |
| 10-08-03 | 10-08 | 8 | D-40: the answers word for word, with decision lines | T-10-20 | N/A | script | the nine decision lines in `10-MEASUREMENTS.md`, verdict `go on` | ❌ new | ⬜ pending |
| 10-09-01 | 10-09 | 9 | D-08, MISS-02: answers carried out; count, user's line and wording agree | T-10-23 | N/A | script | `npm run check` and the comparison of the three places | ✅ extend | ⬜ pending |
| 10-09-02 | 10-09 | 9 | MISS-02, D-09: every shot of a mission can be made from a bat | — | N/A | integration | `npx vitest run src/harness/mission-shots.test.ts src/harness/orbit-shots.test.ts` | ❌ W0 | ⬜ pending |
| 10-09-03 | 10-09 | 9 | D-37: scripted players in the order the decision names | T-10-24, T-10-25 | Every game has a cap | gate | `npm run soak` | ❌ W0 | ⬜ pending |
| 10-10-01 | 10-10 | 10 | D-36: a whole game with a mission completed, one failed, a rank-up and a multiplied bonus, equal at 60, 120 and 144 Hz | T-10-27 | N/A | integration | `npx vitest run src/harness/full-table-game.test.ts` and both replay tests | ✅ extend | ⬜ pending |
| 10-10-02 | 10-10 | 10 | D-36: open set `v1.1-missions`, tried outside the repo | T-10-26 | Closed sets are refused | integration | trial run of the recorder, `npm run check` | ✅ extend | ⬜ pending |
| 10-11-01 | 10-11 | 11 | D-20, D-29, D-30: layout choice by width and height; column in short landscape; boot call tested (acceptance 3) | T-10-28 | N/A | unit | `npx vitest run src/render/view-transform.test.ts src/sandbox/apply-view.test.ts src/ui/hud-layout.test.ts` | ✅ extend | ⬜ pending |
| 10-11-02 | 10-11 | 11 | D-29, D-31: `MUTED` fits, bonus panel in all layouts, readout in debug mode only (acceptance 24) | T-10-29 | No developer readout on the page | unit | presentation run | ✅ extend | ⬜ pending |
| 10-11-03 | 10-11 | 11 | MISS-03: nothing clips in 7 windows, every state, both fonts (acceptance 1, 2) | T-10-30 | N/A | browser script | `node .planning/phases/10-missions-ranks/look/hud-widths.mjs`, control with `--ref 823fa0b` | ❌ W0 | ⬜ pending |
| 10-12-01 | 10-12 | 12 | D-32: UI-08 and UI-09 | — | N/A | unit | `npx vitest run src/render` | ✅ extend | ⬜ pending |
| 10-12-02 | 10-12 | 12 | D-33, MISS-03: pictures before and after (acceptance 5, 11, 14 to 16, 23) | T-10-32 | N/A | picture | a pair per id, a yes per line in `LOOK.md` | ❌ new | ⬜ pending |
| 10-12-03 | 10-12 | 12 | D-38: goals and sweep add at most 0.5 ms (acceptance 26) | T-10-31 | N/A | measurement | four medians in `LOOK.md`, each at most 0.5 | ❌ new | ⬜ pending |
| 10-13-01 | 10-13 | 13 | D-42: review round 1, rules and harness | T-10-33 | N/A | review | groups in `10-REVIEW-ROUND1.md`, no source changed | ❌ new | ⬜ pending |
| 10-13-02 | 10-13 | 13 | D-42: review round 1, presentation; every control fails again | T-10-33 | N/A | review | every changed file in the list of files read | ❌ new | ⬜ pending |
| 10-13-03 | 10-13 | 13 | D-42, D-35: an end for every finding and every inherited row | T-10-33, T-10-34 | N/A | integration | `npm run check -- --build --sizes`, a row per id | ❌ new | ⬜ pending |
| 10-14-01 | 10-14 | 14 | D-33, D-40: finished build, short missions, build before, rate meter, picture pairs | T-10-38 | Local only | script | six pages answer, `src` unchanged | ❌ new | ⬜ pending |
| 10-14-02 | 10-14 | 14 | D-33, D-36, D-40: play session 2 at 60 and 144 Hz | T-10-35 | Never answered automatically | user | manual, blocking-human; then the line `Final verdict:` | — | ⬜ pending |
| 10-14-03 | 10-14 | 14 | D-36: the approved game is recorded once and compared bit for bit | T-10-36, T-10-37 | Older sets unchanged | integration | `npm run check -- --build --sizes`, file counts 10, 8 and 2 | ❌ new | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Deliberately Failing Controls

A guard counts only when its control fails.

| Control | Must go wrong |
|---------|---------------|
| An engine that completes after `session.service()` | A completion on the step of the drain is lost |
| A mission clock that ignores the role `held` | Time runs during a hold |
| A mission that ends on a re-serve | A ball save loses the progress |
| The `full-table` replay with the mission rules on | The rows differ from the closed recording |
| The boot call of `applyView()` removed | The boot-call test fails (06.4 WR-01) |

---

## Wave 0 Requirements

- [ ] `missionRules` in `composeGame()`, off in every existing scenario, with its own test, before any rule
- [ ] `src/game/missions.test.ts` and `src/game/missions.table.test.ts` — MISS-01, MISS-02, MISS-04, MISS-05
- [ ] `src/game/ranks.test.ts` — RANK-01, RANK-02, RANK-03
- [ ] `src/harness/mission-shots.test.ts` — MISS-02, success criterion 1
- [ ] `src/harness/mission-players.ts` and its gate file — D-37
- [ ] A width script for the real page in headless Chrome — MISS-03

---

## Manual-Only Verifications

The answers come from the user in their own words and are never filled in automatically (D-40).

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Missions are clear, fair and fun; the counts fit (2 targets instead of about 5, 20 spins) | MISS-02, MISS-03, MISS-04, D-08 | Scripted players show how hard the missions are relative to each other, not what a person manages | First play session, once missions, HUD and ranks work |
| Payoff, rank-up and multiplied bonus feel right; the changed looks of D-29 to D-33 are approved with before and after | MISS-06, RANK-01, BONUS-01 | Look, sound and feel | Second play session at the end, at 60 and 144 Hz |
| Approval before the new recording set | D-36 | The set stores the approved rules | Second play session, in the user's own words |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 45s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
