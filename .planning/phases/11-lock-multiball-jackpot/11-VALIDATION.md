---
phase: "11"
slug: "lock-multiball-jackpot"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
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
| **Estimated runtime** | quick 19 s, presentation 23 s, types 22 s (the last two side by side), timed on 2026-12-26 before any Phase 11 code. The whole unit suite took 373 s with five workers on a busy computer |

---

## Sampling Rate

- **After every task commit:** the quick run, types, and the test file of the part being built. Presentation tasks run the presentation run instead of `src/game` and `src/physics`, but always the three replay tests. These runs do not depend on each other and can run side by side
- **After every plan wave:** `npm run check`
- **Before `/gsd-verify-work`:** `npm run check -- --build --sizes` green and all failing controls failing
- **Every wave:** `git status --porcelain -- src/harness/recordings` empty until the recording at the end
- **Max feedback latency:** 60 seconds per task

---

## Per-Task Verification Map

Rows by behavior. The planner fills in task, plan, wave and threat; "quick run" and "presentation run" are the commands above.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| TBD | TBD | TBD | D-31, D-33: one-ball games equal in all three closed sets, with the switch off | — | N/A | integration | quick run | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | D-30: a held ball is solid with a second ball and untouched without one; control: today's hold lets it through | — | N/A | unit | `npx vitest run src/physics/hold-release.test.ts` | ✅ change one test | ⬜ pending |
| TBD | TBD | TBD | D-31: kicks, cooldowns, orbits, sweep and launch per ball; R2-IN-01 | — | N/A | unit | `npx vitest run src/game/reactive-elements.test.ts src/game/table-targets.test.ts src/game/orbits.test.ts src/game/drop-bank.test.ts` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | LOCK-01: the second fallen target of the game lights the first lock, two banks each later one; kept over a drain, a tilt and into the next ball; a new game starts empty | — | N/A | unit, composed game | `npx vitest run src/game/multiball.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | MBALL-01: lock, feed when free, a weak plunge changes nothing, start on the step the second ball clears the chute, warning at once | — | N/A | composed game | `npx vitest run src/game/multiball.table.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | MBALL-02: one of two costs nothing; both in one step end the turn once | — | N/A | composed game | `npx vitest run src/game/multiball.table.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | MBALL-03: saved at step 1,439, lost at 1,440; armed once; queue; launched after 12 steps of rest on the approved way, control with 2 | — | N/A | unit, composed game | `npx vitest run src/game/multiball.test.ts src/harness/plunge-guide.test.ts` | ❌ W0, ✅ | ⬜ pending |
| TBD | TBD | TBD | D-43, D-16: a ball in play that falls into the chute in multiball starts by itself, costs nothing, uses no save; of two lying there the upper one goes first | — | No ball waits for ever | composed game | `npx vitest run src/game/multiball.table.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | MBALL-04: every state × every event × 0, 1, 2 balls; from a tilt to the next serve at most 1,200 steps; control: a ball on the plunger hangs with today's search; mission frozen, at least 10 s left | — | Every way out ends within a fixed number of steps | composed game | `npx vitest run src/game/multiball.table.test.ts src/game/missions.table.test.ts` | ❌ W0, ✅ | ⬜ pending |
| TBD | TBD | TBD | MBALL-04: watchdog. With only the launcher acting every game ends; balls in the world are the balls in the ledger on every step; no tally with a ball in play | — | No hang | gate | `npm run soak` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | MBALL-05: two balls never cross a wall, a bumper or a bat in at least 600 simulated seconds; both balls judged; ball-to-ball hits above 0; control with CCD off fails | — | N/A | gate | `npm run soak` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | MBALL-05: the recorded game has a lock, a ball-to-ball hit and a jackpot, says so when one is missing, equal at 60, 120 and 144 Hz | — | N/A | integration | `npx vitest run src/harness/multiball-game.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | MBALL-05: drawn between its own two places on every frame after a drain | — | N/A | unit | `npx vitest run src/render/interpolate.test.ts` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | JACK-01, RANK-01: 40,000 and 20,000 more each, starts low again; relit by a paid orbit only; last chance of 360 steps not counting a hold; first of a game promotes | — | N/A | unit, composed game | `npx vitest run src/game/multiball.test.ts src/game/ranks.test.ts` | ❌ W0, ✅ | ⬜ pending |
| TBD | TBD | TBD | D-32: players measured with 400 games, ratios kept | — | N/A | gate | `npm run soak`, `npx vitest run src/harness/mission-scores.test.ts` | ✅ measure again | ⬜ pending |
| TBD | TBD | TBD | D-37: a jackpot plays to its end with both balls in the bumpers | — | N/A | unit | `npx vitest run src/audio/voice-pool.test.ts src/sandbox/cue-pipeline.test.ts` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | D-38, UI acceptance 1 to 27: lamps, HUD, sounds | — | `textContent` only, at most 2 Hz | unit | presentation run | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | D-36, UI acceptance 28: frame cost in pairs, then the 99th percentile | — | N/A | script | `node .planning/phases/10-missions-ranks/look/shots.mjs` with `--pairs` and `--bench` | ✅ extend scenes | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/game/multiball.test.ts`: LOCK-01, MBALL-02, MBALL-03, JACK-01
- [ ] `src/game/multiball.table.test.ts`: MBALL-01, MBALL-04, D-43, on `table-with-hits.ts`
- [ ] `src/harness/two-balls.ts` with gate files and an `[activity]` line named in `scripts/check.mjs`: MBALL-05, watchdog
- [ ] `src/harness/multiball-game.ts` with its test: MBALL-05
- [ ] Framework install: none

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Feel, frequency and values of lock, multiball and jackpot | LOCK-01, MBALL-01 to MBALL-03, JACK-01, D-05, D-41 | Only a person can judge how two balls feel and whether multiball comes often enough | Play session 1, once lock, multiball and jackpot work |
| Double Dawn feels like two sunrises, both balls can be followed, sounds fit, losing one of two feels light | MBALL-02, JACK-01, UI contract "Only the user can judge" | Eye and ear | Play session 2 with everything in, at 60 and 144 Hz |
| Accepting a frame time over the 144 Hz limit at pixel ratio 2 | MBALL-05, D-36 | The user decides on a measured number | Only if the 99th percentile stays over 6.9 ms on a quiet computer |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60 s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
