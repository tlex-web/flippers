---
phase: "12"
slug: "first-light-finale"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-30"
---

# Phase 12 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `12-RESEARCH.md`, "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.12, node environment, jsdom for the page checks |
| **Config file** | `vitest.config.ts` (unit), `vitest.gate.config.ts` (gates), `vitest.record.config.ts` (recorder, never run before the user's approval) |
| **Quick run command** | `npx vitest run src/harness/replay-v11.test.ts src/harness/replay-targets.test.ts src/harness/replay-missions.test.ts src/harness/replay-multiball.test.ts src/harness/approved-table.test.ts src/harness/compose-game.test.ts src/game --reporter=default` |
| **Presentation run** | `npx vitest run src/ui src/app src/audio src/render src/sandbox/presentation-observer.test.ts src/sandbox/cue-pipeline.test.ts --reporter=default` |
| **Types** | `npx tsc --noEmit` |
| **Full suite command** | `npm run check` (per wave), `npm run check -- --build --sizes` (phase gate) |
| **Estimated runtime** | Not timed for Phase 12: the computer was at 55 to 80% load during research. Phase 11 measured 19 s (quick), 23 s (presentation), 22 s (types) before its code, and 373 s for the whole unit suite |

---

## Sampling Rate

- **After every task commit:** the quick run, types, and the test file of the part being built. Presentation tasks run the presentation run instead of `src/game`, but always the four replay tests. These runs do not depend on each other and can run side by side
- **After every plan wave:** `npm run check`
- **Before `/gsd-verify-work`:** `npm run check -- --build --sizes` green and all failing controls failing
- **Every wave:** `git status --porcelain -- src/harness/recordings` empty until the recording at the end
- **Max feedback latency:** 60 seconds per task

---

## Per-Task Verification Map

Rows by behavior. A task is written as plan and number, so `12-06-2` is task 2 of 12-06-PLAN.md. Its `<verify>` has the exact command; "quick run" and "presentation run" are the commands above. `T-12-SC` (no package is installed) stands in every plan.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 12-01-1, 12-09-3 | 01, 09 | 1, 6 | D-26: no lamp comes on four times in a second, all 22 lamps and then all 26; control without the limit fails | T-12-01, T-12-19 | At most three flashes in a second | property, integration | `npx vitest run src/render/lamps.test.ts` | ✅ extend | ⬜ pending |
| 12-01-2 | 01 | 1 | D-27: the lap ends with a tilt that ends the turn on its own step | — | N/A | integration | `npx vitest run src/render/lamps.test.ts src/sandbox/cue-pipeline.test.ts` | ✅ extend | ⬜ pending |
| 12-02-1, 12-08-1, 12-08-2 | 02, 08 | 1, 6 | D-28, D-20, D-22, D-23: ranks of all messages, 23 characters at most, lasting texts below every event | T-12-03, T-12-17, T-12-18 | `textContent` only | unit | `npx vitest run src/ui/hud.test.ts` | ✅ extend | ⬜ pending |
| 12-03-1, 12-03-2, 12-10-2 | 03, 10 | 1, 6 | D-29: the payoff is at the shot that paid, for each main shot and for two on one step | T-12-05, T-12-06 | N/A | unit | `npx vitest run src/sandbox/presentation-observer.test.ts src/render/particles.test.ts` | ✅ extend | ⬜ pending |
| 12-05-3, 12-06-3 | 05, 06 | 3, 4 | FINAL-01: lit on the step of the promotion, through drain and tilt, gone in a new game (D-01, D-19); earned again after four missions (D-05) | T-12-11 | N/A | unit | `npx vitest run src/game/first-light.test.ts` | ❌ W0 | ⬜ pending |
| 12-05-1 | 05 | 3 | FINAL-01: what a catch does, all 32 cases, with lock, last chance and First Light lit at once (D-02) | T-12-09 | Never a third ball | unit | `npx vitest run src/game/missions.test.ts` | ✅ change | ⬜ pending |
| 12-06-1, 12-06-2 | 06 | 4 | FINAL-01: hold, hand launch, start, eject; the running mission ends silently (D-03, D-04) | T-12-13 | N/A | composed game | `npx vitest run src/game/multiball.table.test.ts -t "First Light"` | ✅ extend | ⬜ pending |
| 12-05-3, 12-06-1, 12-06-2 | 05, 06 | 3, 4 | FINAL-01: the clock stands without a ball in play; 5,640 steps save and pay, step 5,641 does neither (D-06 to D-08, D-14) | T-12-12 | The save always ends | unit, composed game | `npx vitest run src/game/first-light.test.ts src/game/multiball.table.test.ts` | ❌ W0, ✅ extend | ⬜ pending |
| 12-06-2 | 06 | 4 | FINAL-01: each of the four main shots pays 75,000 and its usual points; bumper, sling, lane and spin do not; two on one step both do (D-09, D-10) | T-12-14 | N/A | composed game | `npx vitest run src/game/multiball.table.test.ts -t "First Light"` | ✅ extend | ⬜ pending |
| 12-06-1, 12-06-2 | 06 | 4 | FINAL-01: no promotion, the first Double Dawn jackpot afterwards is 40,000, no lock is counted (D-11, D-12, D-15) | T-12-14 | N/A | unit | `npx vitest run src/game/multiball.test.ts` | ✅ extend | ⬜ pending |
| 12-05-2, 12-06-3 | 05, 06 | 3, 4 | FINAL-01: missions afresh, 100,000 to 250,000, no second raise, repeat in the module only (D-16, D-17) | T-12-10 | N/A | unit | `npx vitest run src/game/missions.test.ts` | ✅ extend | ⬜ pending |
| 12-07-1, 12-06-3 | 07, 06 | 5, 4 | FINAL-01: every new state against every event on ball 1 and 3, no hang, from a tilt to the next serve at most 1,200 steps (D-18, D-34) | T-12-13, T-12-15 | Every way out ends within a fixed number of steps | composed game | `npx vitest run src/game/multiball.table.test.ts` | ✅ extend | ⬜ pending |
| 12-07-1 | 07 | 5 | FINAL-01: the eight cases of "Order of events in one step" | T-12-15 | N/A | composed game | `npx vitest run src/game/multiball.table.test.ts -t "one step"` | ✅ extend | ⬜ pending |
| 12-07-2 | 07 | 5 | D-34: whole games from Dawnwarden end, one or two balls always; control: the old order at the saucer makes three | T-12-09, T-12-15, T-12-16 | No hang, no third ball | gate | `npm run soak` | ✅ extend | ⬜ pending |
| 12-07-3 | 07 | 5 | D-32: same step for step with the switch on and off for games below Dawnwarden; control: a game that reaches it differs | T-12-16 | N/A | integration | `npx vitest run src/harness/mission-players.test.ts -t "finaleRules"` | ✅ extend | ⬜ pending |
| 12-04-1, 12-04-2, 12-12-3 | 04, 12 | 2, 7 | D-31: four closed sets bit-identical, each names the switch | T-12-07, T-12-08, T-12-26 | No recording written over | replay | quick run, `npx vitest run src/harness/replay-scenarios.test.ts` | ✅ extend | ⬜ pending |
| 12-10-1, 12-10-2, 12-10-3 | 10 | 6 | D-24, D-13: high voices below 16, a jackpot plays to its end over bumpers, five ticks and none while the clock stands | T-12-21, T-12-22 | N/A | unit | `npx vitest run src/audio src/sandbox/presentation-observer.test.ts` | ✅ extend | ⬜ pending |
| 12-09-1, 12-09-2, 12-09-3 | 09 | 6 | D-21: each of the 26 lamps as the UI contract rules, lamp by lamp at the start, back to the truth at the end | T-12-19, T-12-20 | At most three flashes in a second | unit | `npx vitest run src/render/lamps.test.ts` | ✅ extend | ⬜ pending |
| 12-11-1, 12-11-2, 12-12-1, 12-12-2, 12-12-3 | 11, 12 | 6, 7 | D-35, D-36: limits of 11 D-32 with 400 games each, jackpots per First Light against Double Dawn | T-12-23, T-12-25 | N/A | gate, measurement | `npm run soak`, `npx vitest run src/harness/mission-scores.test.ts` | ✅ new references, ❌ W0 probe | ⬜ pending |
| 12-14-2, 12-17-1, 12-17-2 | 14, 17 | 8, 11 | D-38: frame cost in pairs, then the 99th percentile of three scenes | T-12-29, T-12-35, T-12-36, T-12-37 | No frame that takes too long | script | `node .planning/phases/12-first-light-finale/look/shots.mjs` with `--pairs` and `--bench` | ❌ W0 | ⬜ pending |
| 12-13-1, 12-13-2, 12-19-1 | 13, 19 | 8, 13 | D-37: the new set at 60, 120 and 144 Hz with all its parts; control: one changed value is found by row and column | T-12-27, T-12-28, T-12-41, T-12-42 | Recorded once, after the approval | replay | `npx vitest run src/harness/replay-first-light.test.ts` | ❌ after the approval | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

### The 32 acceptance lines of `12-UI-SPEC.md`

| Lines | Task |
|---|---|
| 1, 9 | 12-09-2 |
| 2, 3, 10, 11 | 12-09-1 |
| 4 to 7, 31 | 12-09-3 |
| 8 | 12-01-1 for the 22 lamps of today and the two games of IN-01, 12-09-3 for all 26 and for games from Dawnwarden |
| 12, 13 | 12-14-1 (pictures) |
| 14 | 12-03-1 for Double Dawn and the six places, 12-10-2 for First Light |
| 15 | 12-03-2 |
| 16 | 12-03-3 (pictures) |
| 17 | 12-02-2, 12-08-3 (browser script) |
| 18, 19, 22 | 12-08-1 |
| 20, 23, 24, 25 | 12-08-2 |
| 21 | 12-02-1 |
| 26 | 12-10-1 |
| 27, 29, 30 | 12-10-1, 12-10-3 |
| 28 | 12-10-2 |
| 32 | 12-17-1, 12-17-2 (frame measurement) |

---

## Wave 0 Requirements

- [ ] `src/game/first-light.test.ts`: FINAL-01 (12-05, task 3)
- [ ] A way to start at Dawnwarden in the helper of `multiball.table.test.ts`, in `mission-players.ts` and in the watchdog (`ranks` of the composed game): D-34, D-36 (12-04 task 1, `promoteToTop()` in 12-05 task 3, used by 12-06, 12-07 and 12-11)
- [ ] A probe with its own `[activity]` line for games from Dawnwarden, named in `scripts/check.mjs`: D-36 (12-11, task 2)
- [ ] Copies of the look tools in the Phase 12 folder: D-38 (12-02 task 2, 12-03 task 3; the bench scenes in 12-14 task 2)
- [ ] Framework install: none

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| First Light feels like the reward of the game, the four main shots are readable, sounds and light fit, the end is clear | FINAL-01, D-40 | Only a person can judge it | 12-18, task 2: play session with the build that starts at Dawnwarden, at 60 and 144 Hz. The user answers in their own words |
| The value of one First Light, about twice an average whole game of the scripted aiming player | D-10, D-36 | A matter of taste, the limits hold from 40,000 to 100,000 | 12-18, task 2, question 7, with the measured numbers of 12-12 |
| Accepting a frame time over the limit, or a measurement that could not be made | D-38 | The user decides on a measured number | 12-17, task 2: only if no quiet moment comes within an hour or the 99th percentile stays over a limit |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60 s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
