---
phase: "08"
slug: "smaller-ball-table-refit"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-23"
---

# Phase 08 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Seeded from `08-RESEARCH.md`, section "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.12, node environment |
| **Config files** | `vitest.config.ts` (unit), `vitest.gate.config.ts` (soak gates), `vitest.record.config.ts` (recorder, never part of a test run) |
| **Quick run command** | `npx vitest run src/table src/harness/root-shot.test.ts src/harness/sling-pinch.test.ts` |
| **Full suite command** | `npm run check -- --build --sizes` |
| **One size** | `VITE_BALL_RADIUS_M=0.10 npx vitest run <file>` |
| **Estimated runtime** | quick about 25 seconds, full about 90 seconds before this phase adds its probes |

---

## Sampling Rate

- **After every task commit:** the quick run, plus `npx vitest run src/harness/replay-v1.test.ts` while the shipped ball is 0.2 m
- **After every plan wave:** `npm run check -- --build --sizes`
- **After every geometry change:** the gap table, the trap sweep and the root-shot probe, over the whole table
- **Before `/gsd-verify-work`:** the full check green at the shipped size, and every deliberately failing control shown to fail there
- **Max feedback latency:** about 90 seconds; a new probe that would push the full check well past this goes to the gates

---

## Per-Task Verification Map

Task IDs follow the plans as revised on 2026-12-23. The commands are the ones that show the behavior; each task's full `<automated>` block is in its plan.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 08-09 T3, 08-13 T1 | 09, 13 | 5, 9 | BALL-01 | T-08-17, T-08-26 | Each candidate size serves, launches and drains; the shipped size again after the switch | integration | `npm run check -- --build --sizes` | ✅ | ✅ green |
| 08-07 T1 and T2, 08-09 T1 | 07, 09 | 4, 5 | BALL-02 | T-08-12, T-08-13, T-08-36 | At least 50% of root flips clear, 0 own-sling failures mid-bat to tip, on-bat share printed; a miss passes only when it is on record | integration | `npx vitest run src/harness/target-records.test.ts src/harness/root-shot.test.ts src/harness/root-shot-v1.test.ts` | ✅ probe, ✅ (new) records | ✅ green |
| 08-06 T1, 08-07 T1, 08-13 T2 | 06, 07, 13 | 3, 4, 9 | BALL-02 | T-08-20 | Controls fail: pre-trim sling, walled-off inlane, slings kept as sensors | integration | `npx vitest run src/harness/sling-pinch.test.ts src/harness/root-shot.test.ts` | ✅, re-aim | ✅ green |
| 08-07 T3 | 07 | 4 | BALL-03 | — | Launch, nudge, bumper, sling and kickback speeds equal v1.0 | unit | `npx vitest run src/game/v1-speeds.test.ts` | ✅ (new) | ✅ green |
| 08-10 T1 | 10 | 6 | BALL-03 | T-08-19 | The charge picks the right, middle and left lane in order | integration | `npx vitest run src/sandbox/skill-shot-e2e.test.ts` | ✅ partly | ✅ green |
| 08-08 T2 | 08 | 4 | BALL-04 | T-08-15 | Drain rate compared with v1.0 on the same seeds | probe | `npm run soak` | ✅ (new) | ✅ green |
| 08-05 T1 | 05 | 2 | BALL-05 | T-08-07 | No forbidden gap and no resting spot; the v1.0 funnel fails | unit | `npx vitest run src/harness/table-gaps.test.ts` | ✅ (new) | ✅ green |
| 08-08 T1 | 08 | 4 | BALL-05 | T-08-14 | At most 6 of 150 idle drops in play after 40 s; the v1.0 hinge fails | integration | `npx vitest run src/harness/trap-sweep.test.ts` | ✅ (new) | ✅ green |
| 08-01 T1 and T2, 08-04 T2 | 01, 04 | 1, 2 | BALL-05 | T-08-01, T-08-06 | No escape, with both bats driven and the side-of-bat check | gate | `npm run soak` | ✅, extend | ✅ green |
| 08-04 T1 | 04 | 2 | BALL-05 | T-08-05 | Sub-stepping protects the ball from a turning bat; fails without it | integration | `npx vitest run src/harness/flipper-tunnel.test.ts` | ✅ file, ✅ (new) control | ✅ green |
| 08-06 T2 and T3 | 06 | 3 | BALL-05 | T-08-09, T-08-10, T-08-11 | `addBall` refuses a bad radius and leaves another ball's path unchanged | unit | `npx vitest run src/physics` | ✅ (new) | ✅ green |
| 08-02 T2 | 02 | 1 | BALL-06 | T-08-03 | Ball outline contrast on background, bat and wall | unit | `npx vitest run src/render/static-layer.test.ts` | ✅ (new) | ✅ green |
| 08-09 T2 | 09 | 5 | Criterion 5 | — | Reserved space is free of solids and reached by seeded flips | unit | `npx vitest run src/harness/pads.test.ts` | ✅ (new) | ✅ green |
| 08-11 T3, 08-12 T3, 08-13 T1, 08-18 T3 | 11, 12, 13, 18 | 7, 8, 9, 14 | BALL-01, BALL-02 | T-08-22, T-08-24, T-08-37 | Nothing ships without a quoted yes from the user | record check | `node .planning/phases/08-smaller-ball-table-refit/ship-check.mjs` | n/a | ✅ green |
| 08-16 T2, 08-17 T1, 08-18 T1 | 16, 17, 18 | 12, 13, 14 | Phase-close rule | T-08-29, T-08-39, T-08-40 | Review rows survive the automatic review, and each has an owner | record check | the ledger commands in those tasks | n/a | ✅ green |
| 08-18 T3 | 18 | 14 | Phase goal | T-08-02 | The approved table plays the same at 60, 120 and 144 Hz; any change fails | replay | `npx vitest run src/harness/replay-v11.test.ts` | ✅ (new) | ✅ green |
| Refit round 2 (`addb947`, `3a63008`) | after 16 | after 12 | BALL-03, BALL-04 | — | The save's bar sends early drains back and takes no playable ball; slings fire on their front only | gate + unit | `npm run soak`; `npx vitest run src/render/save-post.test.ts src/game/reactive-elements.test.ts` | ✅ (new) | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] Gap table and resting-spot test, with the v1.0 funnel as its failing control
- [x] Trap sweep: 150 drops, fixed seed, 40 s, with the v1.0 hinge as its failing control
- [x] Drain bot, as a probe that prints and never gates on seconds
- [x] Root-shot probe: fixed drop rule, 50% assertion, on-bat share printed
- [x] Sensor control (slings kept as sensors) in `sling-pinch` and `root-shot`
- [x] Sub-stepping control with a bat that is already turning
- [x] Speed table for BALL-03
- [x] Labels of the new gates and probes in `scripts/check.mjs`

No framework to install.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| The user picks the shipped size with the refitted slings in place | BALL-01 | It is the user's choice, made by playing | Session 1 (08-11): play v1.0 and the refitted builds at 0.12, 0.10 and 0.09 m side by side |
| The ball is easy to follow on the dark playfield | BALL-06 | Judged by eye | Session 1 (08-11), same builds |
| Flipper feel and how often the ball drains | BALL-04 | Feel has no automated measure | Session 2 (08-18): play the shipped build at 60 Hz and at 144 Hz, after the last geometry change |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency within the limit above
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** 2026-12-24. The user judged the manual rows: size in session 1 (0.10 m), feel, drain rate and following the ball in session 2 ("yes", asked for 60 and 144 Hz).

**Evidence:** `npm run check -- --build --sizes` on `99bcab8`: 10 of 10 checks exit 0 (the four gate files' soaks, the drain bot and the save's bar, three size checks, 1,764 unit tests). `--with-failing-check` exits 1, as it must.

## Validation Audit 2026-12-23

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
