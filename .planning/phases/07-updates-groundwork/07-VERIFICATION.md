---
phase: 07-updates-groundwork
verified: 2026-12-23T10:48:27Z
status: human_needed
score: 38/38 must-haves verified
covered_files: [".planning/phases/07-updates-groundwork/07-01-PLAN.md",".planning/phases/07-updates-groundwork/07-01-SUMMARY.md",".planning/phases/07-updates-groundwork/07-02-PLAN.md",".planning/phases/07-updates-groundwork/07-02-SUMMARY.md",".planning/phases/07-updates-groundwork/07-03-PLAN.md",".planning/phases/07-updates-groundwork/07-03-SUMMARY.md",".planning/phases/07-updates-groundwork/07-04-PLAN.md",".planning/phases/07-updates-groundwork/07-04-SUMMARY.md",".planning/phases/07-updates-groundwork/07-05-PLAN.md",".planning/phases/07-updates-groundwork/07-05-SUMMARY.md",".planning/phases/07-updates-groundwork/07-06-PLAN.md",".planning/phases/07-updates-groundwork/07-06-SUMMARY.md",".planning/phases/07-updates-groundwork/07-07-PLAN.md",".planning/phases/07-updates-groundwork/07-07-SUMMARY.md",".planning/phases/07-updates-groundwork/07-08-PLAN.md",".planning/phases/07-updates-groundwork/07-08-SUMMARY.md","eslint.config.js","package-lock.json","package.json","scripts/check.mjs","scripts/env-files.mjs","src/app/collision-router.test.ts","src/control/plunger-controller.test.ts","src/control/plunger-controller.ts","src/game/ball-save.test.ts","src/game/ball-search.table.test.ts","src/game/game-session.test.ts","src/game/game-session.ts","src/game/high-score.test.ts","src/game/reactive-elements.test.ts","src/game/skill-shot.test.ts","src/game/tuning.ts","src/harness/activity.test.ts","src/harness/activity.ts","src/harness/containment.test.ts","src/harness/containment.ts","src/harness/flipper-feel.test.ts","src/harness/flipper-tunnel.gate.test.ts","src/harness/flipper-tunnel.test.ts","src/harness/open-proof-box.ts","src/harness/reactive-soak.test.ts","src/harness/reactive-table-soak.gate.test.ts","src/harness/reactive-world.ts","src/harness/recordings/v1.0/ball-search.txt","src/harness/recordings/v1.0/flipper-loop.txt","src/harness/recordings/v1.0/game.txt","src/harness/recordings/v1.0/nudge.txt","src/harness/recordings/v1.0/plunger-steps.txt","src/harness/recordings/v1.0/proof-box-flippers.txt","src/harness/recordings/v1.0/proof-box-loop.txt","src/harness/recordings/v1.0/sling-threshold.txt","src/harness/recordings/v1.0/soak-cases.txt","src/harness/replay-record.test.ts","src/harness/replay-record.ts","src/harness/replay-scenarios.ts","src/harness/replay-v1.test.ts","src/harness/replays.record.ts","src/harness/root-shot.test.ts","src/harness/scripted-game.ts","src/harness/sling-pinch.test.ts","src/harness/soak.gate.test.ts","src/harness/soak.test.ts","src/harness/soak.ts","src/harness/stability.test.ts","src/harness/table-soak.gate.test.ts","src/harness/table-soak.test.ts","src/physics/ball-radius.test.ts","src/physics/ball-radius.ts","src/physics/collision-event.test.ts","src/physics/constants.ts","src/physics/flipper-response.test.ts","src/physics/planck-world.smoke.test.ts","src/physics/planck-world.ts","src/physics/substep.test.ts","src/physics/types.ts","src/render/contact-flash.test.ts","src/render/particles.test.ts","src/sandbox/ball-size.test.ts","src/sandbox/game-e2e.test.ts","src/sandbox/game.determinism.test.ts","src/sandbox/plunger-e2e.test.ts","src/sandbox/presentation-observer.test.ts","src/sandbox/presentation.determinism.test.ts","src/sim/loop.determinism.test.ts","src/sim/loop.flippers.test.ts","src/sim/loop.tabblur.test.ts","src/table/spec.ts","src/table/table-world.test.ts","src/vite-env.d.ts","tsconfig.json","vite.config.ts","vitest.gate.config.ts","vitest.record.config.ts"]
covered_digest: "v4:sha256:c9e300707c86222badd80b84ccdf150a973895deb50ecd20007b8e75ca5cd57f"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Env-file refusal with a real file. (1) In the project folder create the file .env.local with the one line VITE_BALL_RADIUS_M=0.1. (2) Run npm run check -- --only test. (3) Run npm run check -- --only build. (4) Run npm run check -- --only size-0.12. (5) Delete .env.local."
    expected: "Steps 2 and 3 stop at once with exit 1 and say that an env file sets VITE_BALL_RADIUS_M (Vite mode test, then production). Step 4 runs and exits 0. No ROADMAP success criterion depends on this."
    why_human: "The secret-file guard blocks agents from commands that name env files. The rule was only proven with a stubbed loader."
  - test: "Sign off the 15 judgment-tier prohibitions (table 'Prohibitions' in this report). Reply 'approved' or name the one you dispute."
    expected: "Each is confirmed. The verifier's verdict is that all 15 hold, but it is not authoritative."
    why_human: "unverified-prohibition, human review recommended: judgment-tier must-NOT items cannot be closed by the verifier alone (ADR-550 D4). No ROADMAP success criterion depends on this."
---

# Phase 7: Updates & Groundwork Verification Report

**Phase Goal:** The game runs on current packages and its code no longer assumes a 0.2 m ball, while the table plays exactly as it did in v1.0.
**Verified:** 2026-12-23T10:48:27Z, at 5dec4eb
**Status:** human_needed (complete with 15 flagged prohibitions and 1 manual check; no gaps)
**Re-verification:** No, initial verification

## Goal Achievement

### ROADMAP success criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Vite 8.4.5, audit fix, no critical or high advisory, all tests and soak gates pass | VERIFIED | `npm run check -- --build --sizes` exits 0 with all ten lines 0. `npm ls`: vite 8.4.5. `npm audit`: 0 vulnerabilities; 187 verified signatures. Audit fix is its own commit 6801f09 (lockfile only). |
| 2 | Planck 1.5.1 in its own commit, tests, gates and replays passing | VERIFIED | f6dd378 changes the pin, the lockfile and version mentions only (diff read). Installed version 1.5.1. Tests, four gates and 23 replay comparisons pass in the same check run. |
| 3 | At 0.2 m every replay is bit-identical at 60, 120 and 144 Hz | VERIFIED | 23 comparisons pass with no skips: 7 scenarios at three rates, plus `sling-threshold` and `soak-cases` once each (they do not use the render loop). Recordings were committed (886c696, ec3f8e2) before any source or package change, were never modified, and the game source at ec3f8e2 equals shipped be2a2e4. Changing NUDGE_SPEED or the sling threshold in a copy turns the comparisons red. |
| 4 | One setting starts a playable game at 0.12, 0.10, 0.09 m; without it 0.2 m | VERIFIED | Builds into a scratch folder bake `0.12`, `0.10`, `0.09`; the unset build bakes .2. `abc`, `0.3`, `0.04`, blank and `0.2x` stop the build; `0.3` stops the dev server. Headless serve, plunge and drain pass at each size. In a copy, 40 scripted three-ball games at each size all reached game over, and a ball resting beside a hinge was freed by one flip. The user's approval of the four browser builds is recorded in 07-08-SUMMARY; game source since then differs in comments only. |
| 5 | Tolerances follow the radius, gates report counts, no finding without an owner | VERIFIED | `contactSlop(radius)` = radius / 4, used by `soak.ts`, `plunger-e2e` and `table-world`. All four gates print flips and contacts, the rules-live gate also kicks by kind. With the driven bat's motor dead all four fail; with bumper kicks removed the rules-live gate fails; with a gate's line renamed `check` fails. Two review rounds (cap 2), 22 findings plus 4 resting spots, `open: 0`; each handed-over row names Phase 8 or 9 and appears in that phase's ROADMAP planning notes. |

**Score:** 38/38 (5 criteria and 33 plan truths that add detail; 0 behavior-unverified)

### Plan truths

| # | Plan | Truth | Status | Evidence |
|---|------|-------|--------|----------|
| 6 | 01 | v1.0 recorded on Planck 1.5.0 and Vite 8.1.4 before any change | VERIFIED | Recording headers; `git diff 3602164 ec3f8e2` holds only harness, tests and test config |
| 7 | 01 | Recordings for every listed scenario | VERIFIED | Nine files; 81 distinct plunger steps (0 to 80); three threshold rows |
| 8 | 01 | One double away and -0 vs 0 fail | VERIFIED | `replay-record.test.ts` passes; one-double mutation red |
| 9 | 01 | Missing or empty recording fails | VERIFIED | Unit tests; removed or renamed recording in a copy goes red |
| 10 | 01 | First difference reported in fixed order | VERIFIED | `compareRecording` walks columns then rows; unit tests |
| 11 | 01 | `npm run check` runs everything, non-zero on any failure | VERIFIED | `--with-failing-check` exits 1 |
| 12 | 01 | Skipped test fails the check | VERIFIED | `--with-skipped-tests`: "FAILED: 23 skipped tests", exit 1 |
| 13 | 01 | Slow test files have their own limit, global limits unchanged | VERIFIED | Text differs: 60 s for three files, not 30 s for two (user decision, 07-01). Battery operation not reproduced |
| 14 | 02 | High advisory fails, moderate passes | VERIFIED | Local stand-in registry: none 0, moderate 0, high 1, critical 1; `vite` pinned exactly |
| 15 | 02 | Empty audit passes, unreachable registry fails, empty test run fails | VERIFIED | Unreachable registry exits 1; `vitestProblems` requires a passed test |
| 16 | 02 | Commit order Vite, audit fix, Planck | VERIFIED | 3439de0, 6801f09, f6dd378 |
| 17 | 03 | Hits stored as speeds | VERIFIED | `constants.ts`, `tuning.ts`, `plunger-controller.ts`, `game-session.ts` |
| 18 | 03 | Another radius gets the same speeds | VERIFIED | Behavioral unit tests for 0.1 m (plunger, nudge, search kick) pass |
| 19 | 03 | All 81 charge steps give the v1.0 impulse | VERIFIED | `plunger-steps` replay |
| 20 | 03 | Rest height derived; exactly 6.2 at 0.2 m | VERIFIED | `spec.ts` `HEIGHT_M - BALL_RADIUS_M`; replays |
| 21 | 04 | Each world has its own radius and sub-step limit | VERIFIED | `planck-world.ts`; side-by-side test in `substep.test.ts` passes |
| 22 | 04 | Proof box keeps 0.2 m, also in the soak | VERIFIED | Gates at 0.12, 0.10, 0.09 print `ball=0.2` for proof-box runs with unchanged counts |
| 23 | 05 | Slop is a quarter radius, 0.05 at 0.2 | VERIFIED | `containment.ts`, `containment.test.ts` |
| 24 | 05 | No test repeats 0.2 as radius, derived position or weight impulse | VERIFIED | Grep found no mass formula or weight impulse. Two fixture values remain, see Observations |
| 25 | 05 | Ball-save tests keep the strict chute line at each size | VERIFIED | `ball-save.test.ts` derives from `BALL_RADIUS_M`; passes at all four sizes |
| 26 | 06 | Every gate prints counts and fails at zero | VERIFIED | Run output and mutations |
| 27 | 06 | Every probe prints counts and fails at zero | VERIFIED | `[activity]` lines from all nine labels; `reportActivity` throws on zero. `sling-pinch` requires `live` only (IN-07) |
| 28 | 06 | `check` fails unless each gate and probe printed | VERIFIED | Mutation: "no [activity] line from table-soak", exit 1 |
| 29 | 06 | Counting changes nothing | VERIFIED | Replays, including `soak-cases`, match |
| 30 | 06 | Every line names the ball radius | VERIFIED | Text differs: since IN-06 the line names the ball simulated, so proof-box runs say 0.2 at any setting |
| 31 | 07 | The setting reaches dev server, build and tests | VERIFIED | Builds, size runs, `vite.config.ts` |
| 32 | 07 | A bad value stops dev and build | VERIFIED | See criterion 4 |
| 33 | 07 | Proof-box tests and four gates pass at the small sizes | VERIFIED | Gates 4/4 at 0.12, 0.10, 0.09; no proof-box file among the failures |
| 34 | 07 | Only table files fail at the small sizes | VERIFIED | 12, 23 and 15 failures (of 1621 tests), all within nine real-table files; no timeouts |
| 35 | 08 | Headless serve, plunge, drain at each size | VERIFIED | `ball-size.test.ts`, passing |
| 36 | 08 | `--sizes` fails on the wrong size | VERIFIED | Mutation: "asked for 0.12 m, ran at 0.2 m" for all three, exit 1 |
| 37 | 08 | The user played all four builds | VERIFIED | Recorded checkpoint answer (07-08-SUMMARY). Not independently observable |
| 38 | 08 | Phase-close rule within 2 rounds (backstop) | VERIFIED | Directly observed in the two review reports and the ledger. Round 2 fixes had no third review, as the cap intends |

### Prohibitions (judgment tier, verifier verdict is non-authoritative)

All are flagged `unverified-prohibition, human review recommended`.

| # | Plan | Must not | Verdict | Basis |
|---|------|----------|---------|-------|
| 1 | 01 | Change game code before the recordings | holds | git history |
| 2 | 01 | Let an ordinary test run write a recording | holds | Separate record config, `wx` flag, clean tree after the full check |
| 3 | 02 | Regenerate a recording for a package bump | holds | No recording modified, deleted or renamed |
| 4 | 02 | Force, add a dependency, or push | holds | No new dependency; `origin/master` still a1af52d. Use of `--force` cannot be seen in history |
| 5 | 03 | Change how the game plays | holds | Replays |
| 6 | 03 | Touch geometry, bumper size or the hidden step in `addBall` | holds | Source diff |
| 7 | 04 | Loosen a tolerance | holds | Removed assertion lines were replaced by equal or stricter ones |
| 8 | 04 | Pin table tests to 0.2 m | holds | Only proof-box code pins 0.2 |
| 9 | 05 | Loosen a tolerance | holds | Same values at 0.2 m |
| 10 | 05 | Pin table tests to 0.2 m | holds | Grep |
| 11 | 06 | Drain events a second time | holds | `soak.ts` skips the drain for self-counting worlds |
| 12 | 07 | Fall back to 0.2 silently | holds | Bad values throw |
| 13 | 07 | Set the size in the deploy or a committed env file | holds | `deploy.yml` read; the phase adds no env file; the unset build bakes 0.2 |
| 14 | 08 | Tune anything for a small ball | holds | Source diff |
| 15 | 08 | Close with an unowned finding | holds | Ledger |

### Required artifacts and key links

`verify.artifacts` passes 20/20 and `verify.key-links` 17/17 across the eight plans. The setting's data flow was traced end to end: `VITE_BALL_RADIUS_M`, `parseBallRadius`, `BALL_RADIUS_M`, world `ballRadius`, ball in play (FLOWING, confirmed by the bundles and the size runs).

### Behavioral spot-checks

| Behavior | Command | Result |
|----------|---------|--------|
| Full check | `npm run check -- --build --sizes` | exit 0 |
| Unit suite at each small size | `vitest run` with the setting | 12, 23, 15 expected failures |
| Gates at each small size | gate config with the setting | 4/4 at each |
| Full games at each size | scratch test, 40 games | 40/40 reach game over at 0.2, 0.12, 0.10, 0.09 |
| Recorder on current packages | record config, one file removed, in a copy | refuses, writes nothing |
| Gate settings left in the shell | `check --only soak` with low speeds set | dropped, counts unchanged |

Probe scripts (`scripts/*/tests/probe-*.sh`): none exist; the project's probes are Vitest files covered above.

### Requirements coverage

| Requirement | Plans | Status | Evidence |
|-------------|-------|--------|----------|
| MAINT-01 | 01, 02, 06, 07, 08 | SATISFIED | Criterion 1 |
| MAINT-02 | 01 to 08 | SATISFIED | Criteria 2 and 3 |

REQUIREMENTS.md maps no other ID to Phase 7; none is orphaned. There is no CONTEXT.md, so the decision coverage gate does not apply.

### Test quality

No disabled tests at the shipped radius (`check` fails on any skip). The recordings are values captured from v1.0 before the changes, so the comparison is not circular. Assertions for MAINT-02 are bit equality.

### Anti-patterns

No TBD, FIXME, XXX, TODO or placeholder markers in the files this phase changed.

### Observations (not gaps)

| Severity | Finding |
|----------|---------|
| Warning | `BUMPER_RADIUS_M = 1.1 * BALL_RADIUS_M` (`src/table/spec.ts:250`, unchanged from v1.0), so bumpers shrink in the small builds (0.11 m at 0.10). Plan 07-03 calls the size fixed at 0.22 m, and the 07-08 checkpoint told the user to expect "bumpers that look large", which these builds cannot show. The user therefore approved builds with smaller bumpers. Phase 8's planning note ("Bumpers keep their 0.22 m radius") owns the change; it should land before the user compares sizes for BALL-01. |
| Warning | 07-VALIDATION.md says `ball-size.test.ts` covers game over. It stops at the first drain. Game over at each size was checked separately here (see spot-checks) but no committed test holds it. |
| Info | `reactive-table.test.ts:634` `TROUGH_OFFSET_MIN = 0.22` and `reactive-elements.test.ts:46` `BUMPER_R = 0.22` are fixture values that date from the 0.2 m ball. Both are valid at every allowed size. |
| Info | The header of `flipper-tunnel.gate.test.ts` still says no bat passes through the ball, while `deferred-items.md` records that the check misses a slow sink-through above 16 m/s. Phase 8 owns the check. |
| Info | CLAUDE.md still names Planck 1.5.0 and Vite 8.1.4. Only the user can have it changed. |
| Info | Not checked: the `v1.0` tag on GitHub (no outside contact). The local tag is be2a2e4. |

### Human Verification Required

1. **Env-file refusal with a real file.** In the project folder:
   1. Create `.env.local` with the one line `VITE_BALL_RADIUS_M=0.1`.
   2. `npm run check -- --only test`: must stop at once, exit 1, naming the setting.
   3. `npm run check -- --only build`: same.
   4. `npm run check -- --only size-0.12`: must run and exit 0.
   5. Delete `.env.local`.

   No success criterion depends on it.

2. **Sign off the 15 prohibitions** above. No success criterion depends on it.

### Gaps Summary

None.

---

_Verified: 2026-12-23T10:48:27Z_
_Verifier: Claude (gsd-verifier)_
