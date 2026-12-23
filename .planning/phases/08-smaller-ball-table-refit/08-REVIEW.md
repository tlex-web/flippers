---
phase: 08-smaller-ball-table-refit
reviewed: 2026-12-23T23:56:25Z
depth: standard
diff_base: 3d5e29a
reviewed_commit: 266d84a
files_reviewed: 10
files_reviewed_list:
  - src/harness/recordings/v1.1/ball-search.txt
  - src/harness/recordings/v1.1/flipper-loop.txt
  - src/harness/recordings/v1.1/game.txt
  - src/harness/recordings/v1.1/nudge.txt
  - src/harness/recordings/v1.1/plunger-steps.txt
  - src/harness/recordings/v1.1/proof-box-flippers.txt
  - src/harness/recordings/v1.1/proof-box-loop.txt
  - src/harness/recordings/v1.1/sling-threshold.txt
  - src/harness/recordings/v1.1/soak-cases.txt
  - src/harness/replay-v11.test.ts
findings:
  critical: 0
  warning: 2
  info: 1
  total: 3
  necessity: 0
status: issues_found
---

# Phase 8: Code Review Report

**Reviewed:** 2026-12-23T23:56:25Z
**Range:** `3d5e29a..266d84a`, limited to `src`, `scripts` and `index.html`
**Depth:** standard
**Files Reviewed:** 10
**Status:** issues_found

Everything before `3d5e29a` was reviewed in two earlier rounds, `08-REVIEW-ROUND1.md` and `08-REVIEW-ROUND2.md`; `08-REVIEW-LEDGER.md` says what became of their findings.

## Summary

The range adds nine recordings and the test that compares play with them. The recordings are sound. The test compares every row and value and fails on every damaged file tried. It has two defects: it fails instead of skipping at another ball size, and it promises more than it checks.

All experiments ran in a copy outside the repo. The full unit suite and `npm run check` were not run.

**The recordings**

- Complete: one file per scenario, nine in all, and each row count matches its header.
- True: the recorder, run again on this commit, wrote the same nine files byte for byte. That covers the package versions, the Node version, the ball radius and `playedBalls`. `replay-scenarios.test.ts` checks the balls each scenario really plays.
- The `node` header is not checked by the test, and that does no harm: all 24 tests also pass on Node 22.24.0 and 24.24.0.

**The test on damaged files** (24 tests; 0 fail when nothing is changed)

| Damage | Tests that fail |
|---|---|
| A file missing | 2 |
| A file empty | 4 |
| Header only, `rows=0` | 3 |
| Cut to 92 of 120 rows | 4 |
| Cut to 92 rows, header changed to match | 3 |
| Last characters cut off | 3 |
| One file too many | 1 |
| Wrong `ballRadius` in the header | 1 |
| One scenario's file under another's name | 4 |

**Skipping:** `npm run check` removes a ball size set in the shell and refuses one set in an env file. If the default radius in the code changed, 23 tests would skip, and the check then fails with "23 skipped tests" (tried with a default of 0.12 m).

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: At any other ball size the suite fails instead of skipping

**Classification:** WARNING
**File:** `src/harness/replay-v11.test.ts:42-45`
**Issue:** The first test runs at every ball size. It expects `playedBalls` from `scenario.balls`, and those follow `BALL_RADIUS_M`. With `VITE_BALL_RADIUS_M=0.12` it expects "0.12", finds "0.1" and fails: 1 failed, 23 skipped. The plan asked for a skip at another radius, and the retired v1.0 test passed there. The command that `scripts/check.mjs:47` prints for a full run at another size, `VITE_BALL_RADIUS_M=0.12 npx vitest run`, therefore always fails now, although nothing is wrong with the table. `npm run check` does not show this, because its size checks do not include this file.
**Fix:** Compare with the ball the recordings were made with:

```ts
playedBalls:
  balls.map((r) => (r === BALL_RADIUS_M ? RECORDED_RADIUS_M : r)).join(" ") || "none",
```

Tried in the copy: 1 passed and 23 skipped at 0.12 and at 0.09 m, 24 passed at 0.10 m.

### WR-02: The approved table can change without any test noticing

**Classification:** WARNING
**File:** `src/harness/replay-v11.test.ts:10-20`
**Issue:** The header calls the recordings "the table the user approved, bit for bit". They hold only what a ball touched. In the scripted game no ball meets the upper-left bumper (200), the outer top lanes (400 and 402), the right orbit guide (151), or walls 130, 142 and 150. These changes passed all 24 tests:

| Change | Replay test | Other suites tried |
|---|---|---|
| Upper-left bumper moved by 5 cm | passes | pass (589 tests with the replay test) |
| Right orbit guide moved by 3 cm | passes | pass (589 tests with the replay test) |
| Upper-left bumper removed | passes | 3 tests fail |
| Rollover bank bonus and skill-shot maximum doubled | passes | not run |

The other suites were `src/table`, `src/game`, `src/sandbox` and the table-gaps, trap-sweep, root-shot and pads tests.

This matters in Phase 9. ROADMAP.md and the ledger say that the test "fails as soon as" play changes, also through a new target. A target in a place that no recorded ball reaches would leave it green, and so would an approved part moved to make room.
**Fix:** Leave the recordings alone. Store the approved elements and scoring values once, and compare them exactly. New elements may be added; the approved ones may not move:

```ts
// approved-table.json: resolve(TABLE_SPEC) at 0.10 m and the values of tuning.ts, written once
it("every element of the approved table is still there, unchanged", () => {
  const now = new Map(resolve(TABLE_SPEC).map((el) => [`${el.kind}:${el.id}`, el]));
  for (const el of APPROVED.elements) expect(now.get(`${el.kind}:${el.id}`)).toEqual(el);
});
```

Skip it at another radius, like the replays. At the least, correct the header here and the Phase 9 note in ROADMAP.md: a pass proves only that the recorded paths are unchanged.

## Info

### IN-01: `npm run check` would not notice that the replay suite is gone

**Classification:** INFO
**File:** `scripts/check.mjs:121-135`, `src/harness/replay-v11.test.ts:50-54`
**Issue:** The `test` check names the suites that must print an `[activity]` line, so that a suite that disappears is noticed. The replay suite prints none and is not in the list. If the file were deleted, renamed or excluded, the check would still pass. This comes from reading the code; it was not run. Skipped tests are noticed, and a deletion shows in git, so the risk is small.
**Fix:** Call `reportActivity` from `activity.ts` with the number of replays and rows compared, and add `replay-v11` to the `activity` list of the `test` check.

---

_Reviewed: 2026-12-23T23:56:25Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
