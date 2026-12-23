---
phase: "07"
slug: "updates-groundwork"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-23"
---

# Phase 07 — Validation Strategy

> Per-phase validation contract. Reconstructed from the plans, the summaries and the code after execution (no VALIDATION.md was seeded).

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.12, node environment |
| **Config files** | `vitest.config.ts` (unit), `vitest.gate.config.ts` (four soak gates), `vitest.record.config.ts` (recorder, never part of a test run) |
| **Quick run command** | `npx vitest run src/harness/replay-v1.test.ts` |
| **Full suite command** | `npm run check -- --build --sizes` |
| **Estimated runtime** | about 90 seconds for the full command: nine checks side by side, then the unit suite alone |

---

## Sampling Rate

- **After every task commit:** the plan's own `<automated>` checks, which start with the replays
- **After every plan wave:** the full check, by the executor and again by the orchestrator
- **After each review fix round:** the full check with `--build --sizes`
- **Max feedback latency:** about 90 seconds

---

## Per-Task Verification Map

Each row's command is the task's `<automated>` block. `[rec]` is the check that all nine recordings are tracked and that none was ever modified, deleted or renamed.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 07-01-T1 | 01 | 1 | MAINT-01, MAINT-02 | T-07-01, T-07-02 | A changed double, or a missing, empty or short recording fails | replay + unit | `npx vitest run src/harness/replay-v1.test.ts src/harness/replay-record.test.ts` | ✅ | ✅ green |
| 07-01-T2 | 01 | 1 | MAINT-02 | T-07-01 | Recordings are written once | replay + `[rec]` | `npx vitest run src/harness/replay-v1.test.ts` | ✅ | ✅ green |
| 07-01-T3 | 01 | 1 | MAINT-01 | T-07-03, T-07-04, T-07-21 | A failing check or a skipped comparison fails the run | red controls | `npm run check -- --only format --with-failing-check` and `--only lint --with-skipped-tests`, both must exit 1 | ✅ | ✅ green |
| 07-02-T1 | 02 | 2 | MAINT-01 | T-07-05 | Vite with the advisories fixed | gate + build | `npm run check -- --build`; `npm ls vite --depth=0` | ✅ | ✅ green |
| 07-02-T2 | 02 | 2 | MAINT-01 | T-07-05, T-07-07 | No high or critical advisory; signatures verified | audit | `npm audit --audit-level=high && npm audit signatures` | n/a | ✅ green |
| 07-02-T3 | 02 | 2 | MAINT-01 | T-07-06 | Same play on Planck 1.5.1 | replay + `[rec]` | `npx vitest run src/harness/replay-v1.test.ts src/physics/flipper-response.test.ts` | ✅ | ✅ green, see note 1 |
| 07-03-T1 | 03 | 3 | MAINT-02 | T-07-09, T-07-10 | Same launch, nudge and sling values | unit + replay + grep | plan 07-03, task 1 | ✅ | ✅ green |
| 07-03-T2 | 03 | 3 | MAINT-02 | T-07-09 | Same rest height at 0.2 m | unit + replay + grep | plan 07-03, task 2 | ✅ | ✅ green |
| 07-04-T1 | 04 | 4 | MAINT-02 | T-07-11, T-07-13 | Each world has its own limit; a bad radius throws | unit + replay + grep | plan 07-04, task 1 | ✅ | ✅ green |
| 07-05-T1 | 05 | 5 | MAINT-02 | T-07-12 | Tolerances follow the radius and stay the same at 0.2 m | unit + replay + grep | plan 07-05, task 1 | ✅ | ✅ green |
| 07-06-T1 | 06 | 6 | MAINT-01, MAINT-02 | T-07-15, T-07-16 | Every gate and probe reports its counts and fails at zero | unit + gate | plan 07-06, task 1; `npm run soak` | ✅ | ✅ green |
| 07-07-T1 | 07 | 7 | MAINT-02 | T-07-14, T-07-22 | Bad sizes stop the build; the suite runs at the small sizes | build + unit | plan 07-07, task 1 | ✅ | ✅ green |
| 07-08-T1 | 08 | 8 | MAINT-02 | T-07-20 | Serve, plunge, flips and the first drain at each size | headless game | `npm run check -- --sizes` | ✅ `src/sandbox/ball-size.test.ts` | ✅ green |
| 07-08-T2 | 08 | 8 | MAINT-02 | T-07-18, T-07-19 | N/A | browser | see Manual-Only | n/a | ✅ done |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

**Rerun at 51fbe7a, after both review fix rounds:** the full check with `--build --sizes` (ten lines, all 0) and 16 of the plans' other acceptance checks. 14 pass. Two fail as written, both because of their search text (notes 1 and 2). The plan's search for tracked env files was not rerun, because a guard refuses commands that name them. At 0.12, 0.10 and 0.09 m the full unit suite has 12, 23 and 15 failures, all in the nine files plan 07-07 lists as built for a 0.2 m ball; the counts are the same as in 07-07.

**Note 1.** One search in plan 07-02 task 3 fails as written: it wants no `1.5.0` in any `.ts` file. The five hits name the package the v1.0 recordings were made on. Documented as a deviation in 07-02-SUMMARY.

**Note 2.** The third check of plan 07-07 runs the soak gates and the proof-box tests at each small size. All 72 tests pass at every size, but the check then looks for `ball=<size>:` in every `[activity]` line. Since the review fixes, the launch speed follows the size, and the proof-box gates name the 0.2 m ball they really use (IN-06). Before that they printed the requested size without using it. The two gates on the real table name the requested size.

---

## Wave 0 Requirements

Existing infrastructure covers all phase requirements. Plan 07-01 added the recordings, the replay tests and `scripts/check.mjs` before any other change.

---

## Known Limits of the Gates

These do not leave a Phase 7 requirement untested. All are owned by Phase 8 and listed in `07-REVIEW-DISPOSITION.md` and `deferred-items.md`.

- With CCD on, no gate goes red when sub-stepping is off for a sweeping bat (WR-01).
- The soaks drive only the left bat (WR-03), and in 50 of 210 FLIP-04 cases not even that one (IN-13).
- The FLIP-04 check misses a ball that sinks through a bat over several steps. The first ones were measured at 16 to 20 m/s; a full plunge is 11.9 m/s.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| The game runs in a browser at 0.2, 0.12, 0.10 and 0.09 m | MAINT-02 | Rendering and frame pace need a real browser | Done 2026-12-23 with scripted play in Chromium, about 8 s per size: median frame 16.6 to 16.7 ms, no console messages. Game over was not reached in the browser, and `ball-size.test.ts` stops at the first drain. The verifier played 40 scripted three-ball games per size to game over, in a copy; no committed test does. In these builds the bumpers are 1.1 times the ball (0.11 m at 0.10 m), not 0.22 m |
| `npm run check` refuses a ball size set in a real env file | MAINT-02 | A guard keeps Claude away from env files. The rule is proven with a stubbed loader only | Put `VITE_BALL_RADIUS_M=0.1` in a local env file in the project folder, run `npm run check -- --only test`. It must stop at once and name the setting. Delete the file. **Not run yet** |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies (07-08-T2 is the browser check above)
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency about 90 s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-12-23
