---
phase: 10-missions-ranks
reviewed: 2026-12-25T23:34:43Z
depth: standard
round: 2
diff_base: 669810f56b462fa281763e1aa0f9bca51a3e554f
reviewed_commit: 185c74a
files_reviewed: 22
files_reviewed_list:
  - scripts/check.mjs
  - src/game/game-session.ts
  - src/game/high-score.ts
  - src/game/missions.table.test.ts
  - src/game/ranks.test.ts
  - src/game/ranks.ts
  - src/game/saucer.table.test.ts
  - src/game/table-targets.ts
  - src/harness/compose-game.ts
  - src/harness/full-table-game.ts
  - src/harness/replay-missions.test.ts
  - src/harness/replay-record.test.ts
  - src/harness/replay-record.ts
  - src/harness/replay-scenarios.test.ts
  - src/harness/replay-scenarios.ts
  - src/harness/table-with-hits.ts
  - src/render/lamps.test.ts
  - src/sandbox/cue-pipeline.test.ts
  - src/sandbox/game-e2e.test.ts
  - src/sandbox/presentation-observer.ts
  - src/sandbox/presentation.determinism.test.ts
  - src/ui/hud.ts
findings:
  critical: 0
  warning: 0
  info: 3
  total: 3
  necessity: 0
status: issues_found
---

# Phase 10: Code Review Report, Round 2

**Reviewed:** 2026-12-25T23:34:43Z
**Depth:** standard
**Files Reviewed:** 22
**Status:** issues_found (three notes, no critical finding, no warning)

## Summary

Read: the fixes of round 1 (`50fc776`, `00108d2`, `4d5dde0`, `27b68e2`, `6710b5c`, `4aaec88`) and the recording of the approved game (`1c48ed1`), as their diff with the code around it. The changed files that only had comments rewrapped were read as their diff.

The fixes are right, and no fault in the game was found. The three notes are about comments that became false when the set `v1.1-missions` was closed, and about two limits of the recorded game that nothing states or guards.

"Proven" means that a run in a scratch copy of `185c74a` outside the repo showed it. "Read" means that nobody ran it.

## Narrative Findings (AI reviewer)

## Info

### IN-01: Comments still say that every closed set plays without the missions

**Files and lines:** the table below
**Classification:** information. **Read.**
**Issue:** these were true while `v1.1-missions` was open. `1c48ed1` closed it, and `mission-game` plays with the mission rules on.

| Place | What it says | What is true |
|---|---|---|
| `src/harness/replay-scenarios.ts:903` | "The scenarios with the mission rules. Neither closed set has one of them." | There are three closed sets, and `v1.1-missions` has the one scenario of this list |
| `src/harness/compose-game.ts:74-75` | `missionRules` is "Off in every replay of a closed recording set" | On in the replay of `v1.1-missions` |
| `src/harness/full-table-game.ts:236` | "The closed recording plays with `missionRules` false" | One of two does |
| `src/harness/full-table-game.ts:143-144` | A new column "would have to be a part, or one of `MISSION_STATE_COLUMNS`" | Line 125 says of the same list: closed, never add one |
| `src/game/bonus.ts:14-15` (not in the list of files) | "the closed recordings play without them" | The same as the second row |
| `src/render/lamps.test.ts:2338` | A step "in which the world also reports `events`" | `mockReturnValueOnce` replaces the batch. The real contacts of that step come one step later. `TableWithHits` adds to the batch |

**Why it matters:** Phase 11 changes the clock and `saucerUse()` and adds columns or parts. These comments are where it looks up what a closed recording depends on. Following line 143 fails the replay of `mission-game` with a differing column list, so nothing breaks in silence.
**Fix:** comments only, for example:

```ts
// replay-scenarios.ts:903
/** The scenarios with the mission rules: those of the closed set `v1.1-missions`. */

// compose-game.ts:74
 * Whether the missions, the ranks and what they bring run (10 D-34). Default: true. Off in
 * every replay of the sets `v1.1` and `v1.1-targets`, and on in that of `v1.1-missions`.

// full-table-game.ts:143
 * The columns before those of the parts. Both closed recordings have them too, so a new
 * column can only be a part of `FULL_TABLE_PARTS`.

// full-table-game.ts:236
 * The recording of `v1.1-targets` plays with `missionRules` false (10 D-34).
```

Also `src/game/ranks.ts:19`, new in `00108d2`, is 119 characters wide, the fault that `6710b5c` removed elsewhere.

### IN-02: The recorded game does not show what happens to a failed mission, and the list of gaps does not say so

**File:** `src/harness/replay-missions.test.ts:38-44`
**Classification:** information. **Proven.**
**Issue:** the game starts four missions, each of the four once. So no failed mission is ever offered again. With `fail()` changed so that a failed mission is dropped from the queue instead of going to its back (D-04), all 16 tests of `replay-missions.test.ts` and `full-table-game.test.ts` still pass. The header names what the game does not cover, and this is not in it. "a failed mission stays first in the queue" in `replay-scenarios.test.ts:265` makes it look covered, but shows only that the head moves on.
**Why it matters:** the list is what Phase 11 reads to know what an equal replay proves. The rule itself is well guarded: the same change fails 55 of 233 tests in `missions.test.ts` and `missions.table.test.ts`.
**Fix:** one more line in the header, and in the row "What the recorded game does not show" of the ledger: "Each mission is offered once, so no failed mission comes back from the end of the queue." The recording stays as it is.

### IN-03: Nothing notices when a replay stops being played at one of its render rates

**File:** `src/harness/replay-missions.test.ts:133`, `src/harness/replay-scenarios.ts:87`
**Classification:** information. **Proven.**
**Issue:** the rates come from `RENDER_RATES`, and no test names them. With that list cut to `[60]`, all six files that play recordings or the full table pass (133 tests). `reportActivity` asks for more than zero replays, and `check.mjs` for the line alone: `replays=1` was as good as `replays=3`. The same holds for the two older sets.
**Why it matters:** "the same at 60, 120 and 144 Hz" is what the set is there to show, and the only part of it that is not pinned. Its commit, its count of parts, its files and its balls are. Today the seed of `full-table-game.test.ts` is the same as the recorded one, and that file writes 120 and 144 out, so the game is still compared across rates. That ends when `FULL_TABLE_SEED` changes, which it may.
**Fix:** one line in the first test of `replay-missions.test.ts`:

```ts
expect(SCENARIOS.map((s) => s.cadences)).toEqual([[60, 120, 144]]);
```

## What was checked and holds

**1. `BestRank`**

- With storage that throws on read, on write, with none, with a value that is no rank, and with a better, equal or worse rank from another tab, the result is right. An equal or better stored rank is taken over and not written.
- The read is in a try of its own. `Ranks.promote()` ignores the answer of `submit()`, so storage cannot change rank, points or bonus.
- It costs one more `getItem` on the step of a promotion that beats the value in memory, at most four in a page's life. No other step touches the storage.
- Broken on purpose: without the second comparison 1 of 51 tests fails, and without the try around the read 2 fail. `Math.max` can be left out without a failing test, and rightly: the rank is above the value in memory by then, so the result is the same.

**2. The recorded game**

- Ten rules of `missions.ts` and `ranks.ts` were broken one at a time, and the replay at 60 Hz ran. Eight fail it: no grace, a wrong award, no multiplier, no promotion, a hold of 120 steps, two hits for one, a catch that starts nothing, a wrong first rank. The two that pass are a repeat that promotes, which the header names (no mission is completed twice), and the queue of IN-02.
- One cell was changed in each of the 39 columns in turn. Each was found, by row and column.
- It cannot pass on nothing: an empty, cut or foreign file throws, zero rows throw, a row of another length or another column list is a difference, and no scenario or no replay fails in `reportActivity`. `check.mjs` asks for both new lines and fails on a skipped test.
- The numbers in the header of the test are those of the file: 1 mission completed, 3 failed, 2 multiplied bonuses, rank 2 at the end, no grace, at most 715 of 4,800 steps used.
- The recorder refuses all three sets and a run without a name, before it touches a file, also with `REPLAY_TRIAL_FOLDER`. The folders were unchanged after five tries.

**3. `lamps.test.ts`**

- The new condition is the old one: the same limit of 5e-6, and NaN is wrong in every branch. Only `-0` counted as wrong before and does not now, and that is no light either way.
- Five faults in `lamps.ts`, other than those of the ledger, fail the same number of tests with the old and the new file: 28, 27, 51, 23 and 3. The last one is wrong only from step 4,900 of a blink on, so the long test still sees its end.

**4. `table-with-hits.ts`**

- All four users pass (with `lamps.test.ts` 507 tests). What changed for them is the id of the made-up ball in `saucer.table.test.ts` and `game-e2e.test.ts`, 999 for 0, and the strength of a hit in the latter. The targets do not read the id. A bumper no longer pushes the real ball 0, which was never meant. Drains and saves name the real ball as before.

**5. Comments:** IN-01 and IN-02. The others that were changed say what the code does.

## Not checked

- `npm run check`, the soak gates, the build and the type check were not run.
- Nobody looked at the page or listened to it in this round. No browser was used, so the two tabs were played with a fake storage only.
- That seed 1402 is the shortest of 18 games among 2,000 was not counted again.
- `replays.record.ts`, `approved-table.ts`, `activity.ts` and `missions.ts` are not in the list of files. They were read where the listed ones lean on them.

---

_Reviewed: 2026-12-25T23:34:43Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
