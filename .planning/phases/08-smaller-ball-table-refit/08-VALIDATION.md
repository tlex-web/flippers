---
phase: "08"
slug: "smaller-ball-table-refit"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: draft
nyquist_compliant: false
wave_0_complete: false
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

Task IDs are filled in once the plans exist. Until then each row names the behavior that some task has to verify.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| TBD | TBD | TBD | BALL-01 | — | Each candidate size serves, launches and drains | integration | `npm run check -- --sizes` | ✅ | ⬜ pending |
| TBD | TBD | TBD | BALL-02 | — | At least 50% of root flips clear, 0 own-sling failures mid-bat to tip, on-bat share printed | integration | `npx vitest run src/harness/root-shot.test.ts` | ✅ file, ❌ W0 assertion | ⬜ pending |
| TBD | TBD | TBD | BALL-02 | — | Controls fail: pre-trim sling, walled-off inlane | integration | same file | ✅, re-aim | ⬜ pending |
| TBD | TBD | TBD | BALL-03 | — | Launch, nudge, bumper, sling and kickback speeds equal v1.0 at the shipped size | unit | new speed table test | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | BALL-03 | — | The charge picks the right, middle and left lane in order | integration | `npx vitest run src/sandbox/skill-shot-e2e.test.ts` | ✅ partly | ⬜ pending |
| TBD | TBD | TBD | BALL-04 | — | Drain rate compared with v1.0 on the same seeds | probe | new drain bot probe | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | BALL-05 | — | No forbidden gap and no resting spot; the v1.0 funnel fails | unit | new gap table test | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | BALL-05 | — | At most 6 of 150 idle drops in play after 40 s; the v1.0 hinge fails | integration | new trap sweep | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | BALL-05 | — | No escape | gate | `npm run soak` | ✅, extend | ⬜ pending |
| TBD | TBD | TBD | BALL-05 | — | Sub-stepping protects the ball from a turning bat; fails without it | integration | `npx vitest run src/harness/flipper-tunnel.test.ts` | ✅ file, ❌ W0 control | ⬜ pending |
| TBD | TBD | TBD | BALL-05 | — | `addBall` refuses a bad radius and leaves another ball's path unchanged | unit | `npx vitest run src/physics` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | BALL-06 | — | Ball outline contrast on background, bat and wall | unit | `npx vitest run src/render/static-layer.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | Criterion 5 | — | Reserved space is free of solids and reached by seeded flips | unit | new pads test | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Gap table and resting-spot test, with the v1.0 funnel as its failing control
- [ ] Trap sweep: 150 drops, fixed seed, 40 s, with the v1.0 hinge as its failing control
- [ ] Drain bot, as a probe that prints and never gates on seconds
- [ ] Root-shot probe: fixed drop rule, 50% assertion, on-bat share printed
- [ ] Sensor control (slings kept as sensors) in `sling-pinch` and `root-shot`
- [ ] Sub-stepping control with a bat that is already turning
- [ ] Speed table for BALL-03
- [ ] Labels of the new gates and probes in `scripts/check.mjs`

No framework to install.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| The user picks the shipped size with the refitted slings in place | BALL-01 | It is the user's choice, made by playing | Session 1: play v1.0 and the refitted builds at 0.12, 0.10 and 0.09 m side by side |
| The ball is easy to follow on the dark playfield | BALL-06 | Judged by eye | Session 1, same builds |
| Flipper feel and how often the ball drains | BALL-04 | Feel has no automated measure | Session 2: play the shipped build at 60 Hz and at 144 Hz, after the last geometry change |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency within the limit above
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
