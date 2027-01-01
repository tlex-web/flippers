---
phase: 09-new-targets
fixed_at: 2026-12-25T00:01:16Z
review_path: .planning/phases/09-new-targets/09-REVIEW.md
iteration: 1
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 9: Code Review Fix Report

**Fixed at:** 2026-12-25T00:01:16Z
**Source review:** .planning/phases/09-new-targets/09-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 6
- Fixed: 6
- Skipped: 0

All changes are in tests, the harness and the recorder. No file of the shipped game and no recording changed. Everything ran in the main checkout on master, no worktree. Trial changes were undone before each commit.

| Finding | Severity | Result | Commit |
|---|---|---|---|
| WR-01 | warning | fixed | `e991883` |
| WR-02 | warning | fixed | `6e2c63a` |
| IN-01 | info | fixed | `b818a5d` |
| IN-02 | info | fixed, comment only | `2571406` |
| IN-03 | info | fixed | `4120169` |
| IN-04 | info | fixed | `823fa0b` |

## Fixed Issues

### WR-01: The closed recording depends on a seed and a list that later phases are told to change

**Files modified:** `src/harness/full-table-game.ts`, `src/harness/full-table-game.test.ts`, `src/harness/replay-scenarios.ts`, `src/harness/scripted-game.ts`, `09-REVIEW-LEDGER.md`
**Commit:** `e991883`
**Applied fix:** The closed recording has `V11_TARGETS_SEED` and `V11_TARGETS_PARTS`. `FULL_TABLE_SEED` and `FULL_TABLE_PARTS` belong to the table that ships; a later phase adds its parts behind the twelve. `ANCHOR_HOLD_STEPS` is split the same way: the `game` recordings of both closed sets have `RECORDED_ANCHOR_HOLD_STEPS`. The comments say which constant may change.
**Proof:** Trial with seed 519, a thirteenth part and an anchor hold of 62.

| | Before | After |
|---|---|---|
| Seed and part, `replay-targets` | 3 replays fail | all pass |
| Anchor hold, `replay-targets` and `replay-v11` | 7 replays fail | all pass |

In the trial after the fix `full-table-game.test.ts` fails, as it should: seed 519 has no cleared bank.
**Still shared with the closed recordings:** the fixed columns and the numbers of the hand in `full-table-game.ts`, and the other numbers of the script in `scripted-game.ts`. The comments there say so, and the ledger has a row for Phase 10: a new set with a whole game needs a scenario of its own.

### WR-02: The way to record a new set makes the unit suite red until the set is closed

**Files modified:** `src/harness/replay-record.test.ts`, `src/harness/replay-record.ts`, `src/harness/replays.record.ts`
**Commit:** `6e2c63a`
**Applied fix:** "None is open" is now "a closed set has all its files and no other, an open one has none", one test per set, with a control that stays in the suite. The recorder and the test share the list of files (`recordingSetFiles`).
**Proof:** Trials in the working copy. An open set without files passes. These fail and name the files: a closed set with a file missing, a foreign file in a closed set, an open set with stored files.

### IN-01: A set that was recorded again passes, because no test says which commit it has to name

**Files modified:** `src/harness/replay-targets.test.ts`
**Commit:** `b818a5d`
**Applied fix:** All seven recordings must name `2f7602fd601cb9ec9c9514957d1b4b17cd676328`, and the stored table must have 97 parts.
**Proof:** In copies of the test, with another commit in all seven headers and one part less, the old test passes and the new one fails twice.
**Not covered:** a value that is changed in the code and in `approved-table.jsonl` alike. The comment says so.

### IN-02: The header claims more than the replays play, and does not say what a pass leaves open

**Files modified:** `src/harness/replay-targets.test.ts`
**Commit:** `2571406`
**Applied fix:** Comment only. The header says what the seven replays do not play.
**Checked before writing:**
- `soak-cases`: 36 of 40 rows are the proof box. `flipper-loop` has the same rows as in v1.1.
- `sling-threshold` steps no world. It feeds a made-up hit at three strengths, not one.
- The only sweep takes three targets. With `SWEEP_TWO_POINTS` at 4000 every replay passes, and only the stored table fails.
- All four saves, two in `game` and two in `full-table`, are kicks by the post. So no ball comes back to the plunger at all, with the spinner lit or not.
- With `MAX_FRAME_MS` at 100 the whole file passes apart from the changed sweep value of the same trial. No test in `src/harness` runs `main.ts`.

### IN-03: The two pins of the hold hooks stop working when a third required hook is added

**Files modified:** `src/harness/compose-game.test.ts`
**Commit:** `4120169`
**Applied fix:** `IsRequired` asks for `onHold` and `onRelease` by name. It reads the type that `composeGame()` takes for its hooks, so it also sees a change there.
**Proof:** `tsc` with the interface changed as a trial.

| Change | Old pin | New pin |
|---|---|---|
| none | passes | passes |
| `onHold` optional | fails | fails |
| `onRelease` optional | fails | fails |
| a third required hook | passes | passes |
| the third hook, and `onHold` optional | passes | fails |
| the third hook, and `onRelease` optional | passes | fails |
| `onHold` removed | fails | fails |
| `composeGame()` takes `Partial<RuleHooks>` | not run | fails |

### IN-04: The recorder calls a set of two commits whole, and the test of the set refuses it

**Files modified:** `src/harness/replays.record.ts`, `src/harness/replay-record.ts`, `src/harness/replay-record.test.ts`
**Commit:** `823fa0b`
**Applied fix:** The `afterAll` of the recorder reads the commit of every recording in the folder. When there are two, it fails and names the files that this run's commit did not make.
**Proof:** Trial folder outside the repo, with the set opened in the working copy only. Four files got another commit in their header by hand, three were missing. The old recorder ended with exit 0 and two commits. The new one ends with exit 1 and names the four. With these deleted, the next run ends with exit 0. A run filtered with `-t` finds it too. Both sets are closed again, and the recorder refuses `v1.1-targets`.

## Verification

Main checkout, on `823fa0b`: `npm run check` ends with exit 0. Every stage has exit 0: typecheck, lint, format, soak (154 s) and test (91 s). 17 replays of `replay-targets` and 32 of `replay-v11` were compared.

`src/harness/recordings` has the same 27 blobs as `3241e26`. `git diff --name-only 3241e26..HEAD -- src` lists nine files, all in `src/harness`, all tests, harness or recorder.

---

_Fixed: 2026-12-25T00:01:16Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
