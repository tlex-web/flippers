---
phase: 08-smaller-ball-table-refit
verified: 2026-12-24T00:24:42Z
status: human_needed
score: 98/99 must-haves verified
covered_files: [".planning/phases/08-smaller-ball-table-refit/08-01-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-01-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-02-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-02-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-03-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-03-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-04-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-04-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-05-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-05-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-06-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-06-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-07-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-07-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-08-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-08-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-09-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-09-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-10-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-10-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-11-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-11-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-12-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-12-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-13-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-13-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-14-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-14-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-15-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-15-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-16-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-16-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-17-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-17-SUMMARY.md",".planning/phases/08-smaller-ball-table-refit/08-18-PLAN.md",".planning/phases/08-smaller-ball-table-refit/08-18-SUMMARY.md","scripts/check.mjs","src/app/collision-router.test.ts","src/control/plunger-controller.ts","src/game/ball-search.table.test.ts","src/game/game-session.test.ts","src/game/game-session.ts","src/game/high-score.test.ts","src/game/reactive-elements.test.ts","src/game/reactive-elements.ts","src/game/reactive-table.test.ts","src/game/tuning.ts","src/game/v1-speeds.test.ts","src/harness/activity.test.ts","src/harness/approved-table.test.ts","src/harness/approved-table.ts","src/harness/containment.test.ts","src/harness/containment.ts","src/harness/drain-bot-a.gate.test.ts","src/harness/drain-bot-b.gate.test.ts","src/harness/drain-bot.test.ts","src/harness/drain-bot.ts","src/harness/flipper-tunnel.gate.test.ts","src/harness/flipper-tunnel.test.ts","src/harness/open-proof-box.ts","src/harness/pads.test.ts","src/harness/reactive-table-soak.gate.test.ts","src/harness/recordings/v1.1/approved-table.jsonl","src/harness/recordings/v1.1/ball-search.txt","src/harness/recordings/v1.1/flipper-loop.txt","src/harness/recordings/v1.1/game.txt","src/harness/recordings/v1.1/nudge.txt","src/harness/recordings/v1.1/plunger-steps.txt","src/harness/recordings/v1.1/proof-box-flippers.txt","src/harness/recordings/v1.1/proof-box-loop.txt","src/harness/recordings/v1.1/sling-threshold.txt","src/harness/recordings/v1.1/soak-cases.txt","src/harness/replay-record.ts","src/harness/replay-scenarios.test.ts","src/harness/replay-scenarios.ts","src/harness/replay-v11.test.ts","src/harness/replays.record.ts","src/harness/root-shot-v1.test.ts","src/harness/root-shot.test.ts","src/harness/root-shot.ts","src/harness/save-post-a.gate.test.ts","src/harness/save-post-b.gate.test.ts","src/harness/save-post.ts","src/harness/scripted-game.ts","src/harness/sling-pinch.test.ts","src/harness/soak.gate.test.ts","src/harness/soak.test.ts","src/harness/soak.ts","src/harness/table-gaps.test.ts","src/harness/table-gaps.ts","src/harness/table-soak.gate.test.ts","src/harness/target-records.test.ts","src/harness/target-records.ts","src/harness/trap-sweep.test.ts","src/harness/trap-sweep.ts","src/harness/v1-layout.ts","src/physics/ball-radius.test.ts","src/physics/ball-radius.ts","src/physics/collision-event.test.ts","src/physics/constants.ts","src/physics/planck-world.ts","src/physics/substep.test.ts","src/physics/types.ts","src/render/contact-flash.test.ts","src/render/effects.ts","src/render/lamps.test.ts","src/render/lamps.ts","src/render/palette.ts","src/render/particles.test.ts","src/render/save-post.test.ts","src/render/sprites.ts","src/render/static-layer.test.ts","src/render/table-renderer.test.ts","src/render/table-renderer.ts","src/render/view-transform.test.ts","src/render/view-transform.ts","src/sandbox/ball-size.test.ts","src/sandbox/debug-draw.ts","src/sandbox/game-e2e.test.ts","src/sandbox/game.determinism.test.ts","src/sandbox/main.ts","src/sandbox/presentation-observer.test.ts","src/sandbox/presentation.determinism.test.ts","src/sandbox/skill-shot-e2e.test.ts","src/table/resolve.test.ts","src/table/resolve.ts","src/table/spec.ts","src/table/table-world.test.ts","src/vite-env.d.ts"]
covered_digest: "v4:sha256:76808109519b78a00dd9a65cfdb94f4cac7ebc8aa2fbfeea63150c78e87bb56d"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Say keep or change for the looks and defaults A (tip gap of 1.7 ball widths), B (small slings), D (saucer place at 1.45, 4.35) and E (cabinet 0.20 m narrower)"
    expected: "An answer for each. 'keep' for all four closes the item"
    why_human: "08-11 truth 'what they think of each of the six defaults'. Only C and F are answered ('c and f ok'); A, B, D and E are on record as not commented. 'ship' covers the played table as a whole, not each default by name"
  - test: "Say whether any ball stopped or passed through something in the session 2 games"
    expected: "No ball stuck or passed through anything"
    why_human: "Part of the 08-18 human-check. The message listed it, the question did not ask it, and the record says 'no separate comment'. Gap table, trap sweep and soak gates are clean"
  - test: "Review the 42 judgment-tier prohibitions of the 18 plans (unverified-prohibition, human review recommended)"
    expected: "Agreement that none was breached"
    why_human: "All are verification: judgment. The verifier's verdict (none breached) is not authoritative"
---

# Phase 8: Smaller Ball & Table Refit Verification Report

**Phase Goal:** Players can use the whole bat: a smaller ball on a table refitted around it, still heavy rather than floaty, with room kept for every new target.
**Verified:** 2026-12-24T00:24:42Z
**Status:** human_needed
**Re-verification:** No, initial verification

The goal is met in the code. No gap was found. What is left is a few answers the user's words do not contain.

## Goal Achievement

### Roadmap success criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Size picked by playing 0.12, 0.10, 0.09; ball easy to follow | VERIFIED | Session 1 "0.10, ship, ..."; session 2 "yes"; `DEFAULT_BALL_RADIUS_M = 0.1` in `src/physics/ball-radius.ts` |
| 2 | At least 50% of root flips clear; no own-sling failure mid-bat to tip | VERIFIED | Rerun: 83/152 = 55% (ceiling with no slings 87/152); `root-shot.test.ts` passes; v1.0 baseline still 10/142; `target-records.ts` is empty, so no miss is excused; `root-shot.ts` changed only in comments since 08-07 |
| 3 | Feel and drain rate approved at 60 and 144 Hz after the last geometry change; speeds match v1.0 | VERIFIED | Session 2 "yes". `033b087..HEAD` changes only harness files and `scripts/check.mjs`. `v1-speeds.test.ts` passes (12 tests) |
| 4 | No wedging gap, at most 6 of 150 stuck, soak gates pass, failing controls fail | VERIFIED | Rerun: forbidden=0, unexpected=0; six trap-sweep rows stuck=0; 9 gate tests pass; v1-hinge holds 97 of 450; sub-step off 75/140/185 of 1,000; CCD-off, old-sling, pre-trim, blind and ball-search-off controls fail as they must |
| 5 | Reserved, ball-tested space; no review finding without an owner | VERIFIED | `RESERVED_SPACE` in `spec.ts`; `pads.test.ts`: intruders=0, bank 7, saucer 38 and 39, orbits 11 and 8. Rounds 1 and 2: 14 and 7 rows, none open. Automatic review: 3 fixed. UI-01 to UI-07 are in the Phase 9 and 10 planning notes in ROADMAP.md |

Phase-close rule: review rounds 2 of 2 and refit rounds 2 of 2 (round 2 on the user's decision); gap table and trap sweep rerun on the final table; 06.3 IN-02 to IN-07 closed.

### Plan must-haves

| Plan | Truths | Status | Evidence or note |
|------|--------|--------|------------------|
| 01 | 4 | VERIFIED | Gates: sweptCases 210/210, both bats. The v1.0 recording comparison was later retired (08-13) |
| 02 | 5 | VERIFIED | `drawBalls`: rim inside the radius, outline outside, minimum pixel widths, shadow in ball radii. The by-eye truth is session 2 "yes" |
| 03 | 4 | VERIFIED | `SlingshotSpec.kickFace` required; `reactive-elements.test.ts` passes. "Play unchanged" held then; `addb947` later stopped kicks from behind on the user's decision |
| 04 | 5 | VERIFIED | Control rerun. The FLIP-04 gate now runs at 0.2 and 0.10 only (08-15); 0.12 and 0.09 are not shipped |
| 05 | 6 | VERIFIED | `table-gaps.test.ts`, 17 tests |
| 06 | 6 | VERIFIED | `addBall` has no world step and checks the radius; `substep.test.ts`, `collision-event.test.ts` pass. `primeStep` was removed by 08-14, so the two tool checks of 08-06 that look for it fail; superseded |
| 07 | 7 | VERIFIED | `target-records`, root-shot and speed tests |
| 08 | 6 | VERIFIED | `trap-sweep.test.ts`; drain bot asserts no seconds |
| 09 | 8 | VERIFIED | One formula table per radius; bumpers 0.22 m. "No setting plays v1.0" was replaced by 08-13. 0.12 and 0.09 results rest on the "Final" record |
| 10 | 5 | VERIFIED | Sorted-tests table. Full suites at 0.12 and 0.09 are from the record (033b087), not rerun |
| 11 | 6 | 5 of 6 | The defaults truth: A, B, D, E not commented (human item 1). Follow and drains were answered in session 2 |
| 12 | 6 | VERIFIED | No change asked in session 1; round 2 changes are in the build the user approved |
| 13 | 5 | VERIFIED | Default 0.1; `recordings/v1.0` has only its two creation commits |
| 14 | 3 | VERIFIED | One `refitLowerTable`, no hidden step, radius limits enforced |
| 15 | 4 | VERIFIED | `replay-scenarios.test.ts` passes |
| 16 | 4 | VERIFIED | Ledger rows for all 14. R1-IN-02 was a fix inside test code, with no separate failing test |
| 17 | 4 | VERIFIED | Seven rows; "Final" numbers reproduced at 0.10 m |
| 18 | 6 | VERIFIED | `replay-v11.test.ts` (23 replays, 31,561 rows) and `approved-table.test.ts` pass; branch is ahead of origin, nothing pushed |

**Score:** 98/99 (5 success criteria and 94 plan truths, not deduplicated; 0 behavior-unverified)

**Looks intentional.** To accept the one unmet truth instead of answering it:

```yaml
overrides:
  - must_have: "The user has said whether the ball is easy to follow, how often it may drain, and what they think of each of the six defaults"
    reason: "Follow and drains approved in session 2; A, B, E shipped as played; D is owned by Phase 9"
    accepted_by: "{name}"
    accepted_at: "{ISO timestamp}"
```

### Required artifacts and key links

`verify.artifacts` and `verify.key-links` pass for 17 of 18 plans. The one failure (08-06, pattern `primeStep`) is the planned removal in 08-14.

### Data flow

`VITE_BALL_RADIUS_M` -> `parseBallRadius` -> `BALL_RADIUS_M` -> `refitLowerTable` -> `TABLE_SPEC`, which both the colliders and the drawing read. Flowing.

### Behavioral spot-checks

| Behavior | Run | Result |
|----------|-----|--------|
| Root shots, speeds, gaps, traps, reserved space, sling pinch | 7 test files | 59 passed |
| Controls, replays, approved table, ball search, table world | 10 test files | 121 passed |
| Sub-steps, radius, containment, scenarios, top lanes, renderer, slings | 8 test files | 201 passed |
| Soak gates | `vitest.gate.config.ts` | 9 passed |

The full unit suite and `npm run check` were not repeated. The caller reports exit 0 on `6e0b66e` (10 of 10 checks, 1,776 unit tests); only planning files changed since.

### Probe execution

Skipped: no `scripts/*/tests/probe-*.sh` in the project.

### Requirements coverage

| Requirement | Plans | Status | Evidence |
|-------------|-------|--------|----------|
| BALL-01 | 09, 11, 12, 13, 14, 18 | SATISFIED | Session 1 "0.10"; default 0.1 |
| BALL-02 | 07, 09, 10, 11, 12, 17, 18 | SATISFIED | 83/152; no own-sling failure |
| BALL-03 | 03, 07, 10, 15, 17, 18 | SATISFIED | `v1-speeds.test.ts` |
| BALL-04 | 08, 11, 12, 18 | SATISFIED | Session 2 "yes" |
| BALL-05 | 01, 04, 05, 06, 08, 09, 10, 12-18 | SATISFIED | Criterion 4 above |
| BALL-06 | 02, 11, 12, 18 | SATISFIED | Rim and outline drawn; session 2 "yes" |

No orphaned requirement: REQUIREMENTS.md maps BALL-01 to BALL-06 to Phase 8, and each is claimed by a plan.

### Anti-patterns

No `TBD`, `FIXME`, `XXX`, `TODO` or `HACK` marker in `src`, `scripts` or `index.html`.

| Note (info) | Detail |
|-------------|--------|
| Spinner height | `pads.test.ts` asserts the right orbit at the lane mouth; the count at the spinner's height is printed only |
| Bumper speed | Measured 5.443 m/s on the ball against 5.500 stored, inside the test's tolerance; the stored speed is unchanged |

### Human Verification Required

1. **Defaults A, B, D, E.** Keep or change? (08-11 truth; the only unmet must-have.)
2. **Sticking or passing through.** Did any ball do either in the session 2 games?
3. **Prohibitions (42, judgment tier).** unverified-prohibition, human review recommended. Non-authoritative verdict: none breached. Checked directly: v1.0 recordings unedited, probe code unchanged since 08-07, no change to the game after session 2, nothing pushed, no accepted record written, refit and review caps kept.

The three human-check blocks of 08-11, 08-12 and 08-18 were harvested. Their size, feel, drain and visibility parts are answered by the user's words; 08-12's change check has nothing further open, because the round 2 changes are in the approved build.

---

_Verified: 2026-12-24T00:24:42Z_
_Verifier: Claude (gsd-verifier)_
