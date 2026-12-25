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

Task IDs, plans and waves are filled in from the PLAN.md files. Until then the rows are per requirement.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| TBD | TBD | TBD | D-34: `missionRules` off leaves both closed recording sets bit-identical, and every existing scenario passes the switch | — | N/A | integration | quick run, `npx vitest run src/harness/replay-scenarios.test.ts` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | MISS-01: lit from ball 1, a catch starts one mission, a second catch during it is plain, order of D-01 | — | N/A | unit, composed game | `npx vitest run src/game/missions.test.ts src/harness/compose-game.test.ts` | ❌ W0, ✅ | ⬜ pending |
| TBD | TBD | TBD | MISS-02: each mission completes at its count through the real switch stream; every shot can be made from a bat | — | N/A | unit, integration | `npx vitest run src/game/missions.test.ts src/harness/mission-shots.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | MISS-03: one goal blinks at 2 Hz; row texts for every mission and state; widths | — | `textContent` only | unit | presentation run | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | MISS-03: nothing clips at 320, 345 and 375 px and at 812 × 375 | — | N/A | browser script | width script over the built page in headless Chrome, both fonts | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | MISS-04: the clock stops when held, on the plunger and in the chute; 5 ticks; grace; both sides of the last step | — | Every timer counts down in fixed steps | unit, composed game | `npx vitest run src/game/missions.test.ts src/game/missions.table.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | MISS-05: every mission × every ending; queue order; a save keeps it, a drain ends it; completion on the step of the drain counts | — | No state leaves a mission running for good | composed game | `npx vitest run src/game/missions.table.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | MISS-06: points, cue, sweep and rank on one step; one headline cue only | — | N/A | unit | `npx vitest run src/sandbox/presentation-observer.test.ts src/render/lamps.test.ts src/audio` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | RANK-01: one promotion per first completion and for the jackpot input, stops at 5 | — | N/A | unit | `npx vitest run src/game/ranks.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | RANK-02: rank survives a drain, resets at the next start, shown in every state | — | N/A | unit | `npx vitest run src/game/ranks.test.ts src/ui/hud.test.ts` | ❌ W0, ✅ | ⬜ pending |
| TBD | TBD | TBD | RANK-03: a reload keeps it; throwing getter, read and write; bad values count as none | — | Accept only `^[1-5]$` from storage, never use it as an index before the check | unit | `npx vitest run src/game/ranks.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | BONUS-01: total = rows × rank at the drain; a tilt forfeits; lengths for 0 to 6 rows | — | The tally always ends | unit | `npx vitest run src/game/bonus.test.ts src/game/game-session.test.ts` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | D-05: hold 180 only at a mission start; tilt to next serve below 1,200 steps | — | Every hold ends within a fixed number of steps | integration | `npx vitest run src/game/saucer.table.test.ts` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | D-29, D-30: layout choice by width and height; column in short landscape; boot call tested | — | N/A | unit | `npx vitest run src/render/view-transform.test.ts src/sandbox/apply-view.test.ts src/ui/hud-layout.test.ts` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | D-37: scripted players in the order the decision names | — | N/A | gate | `npm run soak` | ❌ W0 | ⬜ pending |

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
