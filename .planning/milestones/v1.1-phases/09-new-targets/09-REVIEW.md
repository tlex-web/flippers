---
phase: 09-new-targets
reviewed: 2026-12-24T23:43:16Z
depth: standard
diff_base: 087f5a8779e187c8648c8ae6632edea32b0a2186
reviewed_commit: 3241e26
files_reviewed: 13
files_reviewed_list:
  - scripts/check.mjs
  - src/harness/bank-down-bot-a.gate.test.ts
  - src/harness/bank-down-bot-b.gate.test.ts
  - src/harness/compose-game.test.ts
  - src/harness/drain-bot-a.gate.test.ts
  - src/harness/drain-bot-b.gate.test.ts
  - src/harness/replay-record.test.ts
  - src/harness/replay-record.ts
  - src/harness/replay-targets.test.ts
  - src/harness/replays.record.ts
  - src/harness/saucer-gate.ts
  - src/render/lamps.test.ts
  - src/render/save-post.test.ts
findings:
  critical: 0
  warning: 2
  info: 4
  total: 6
  necessity: 0
status: issues_found
---

# Phase 9: Code Review Report

**Reviewed:** 2026-12-24T23:43:16Z
**Depth:** standard
**Files Reviewed:** 13
**Status:** issues_found

## Summary

Read: the changes from `087f5a8` to `3241e26` in `src` and `scripts`, the eight files in `src/harness/recordings/v1.1-targets/`, and the code the replays play. No test, gate, soak or build was run, because a full run was going on. The numbers below come from the stored files.

No file of the game itself changed in this range, so no finding is something a player can notice today.

**Can `replay-targets.test.ts` be green although something changed?** Not for an approved element or a value of `tuning.ts`: every one that is stored is compared exactly. For the way a ball rolls and for rule logic it sees only what the recorded games do. IN-02 lists what they do not do.

**Can it be red for a reason that is no change?** Yes, and Phase 10 is likely to meet it. The closed recording takes its seed and its columns from constants that the notes tell later phases to change (WR-01). A second test is red for as long as a new set is open (WR-02).

**Do the files hold what the header says?** Yes, apart from the wording in IN-02. All seven name commit `2f7602f`, one ball and one set of packages. From the played build (`6e9b56c`) to that commit only tests and the recorder differ. The table file holds 32 elements and 65 values, and `tuning.ts` has 65 exports. The full-table game ends after ball 3 with all twelve counts above zero.

**Is the closed set really closed?** For the recorder, yes: it throws before it touches a file, also for a trial. Nothing notices a set that was reopened, recorded again and closed (IN-01).

No defect was found in `check.mjs` (both new labels match what is printed), the eight bot gates, `lamps.test.ts` and `save-post.test.ts`.

## Warnings

### WR-01: The closed recording depends on a seed and a list that later phases are told to change

**Classification:** WARNING
**File:** `src/harness/full-table-game.ts:32,76,85-90,318`, `src/harness/replay-scenarios.ts:855-858`, used by `src/harness/replay-targets.test.ts:103-113`
**Can a player notice it:** no. But the guard of the approved table goes red without a change of the table.

**Issue:** `full-table.txt` was recorded with `FULL_TABLE_SEED` (287) and the columns `...FULL_TABLE_PARTS`. The scenario of the closed set still reads both constants. `full-table-game.test.ts` reads the same two, on the table that ships.

- **Seed.** Phase 10 adds an element and gives the set a list of its own, as planned. On the new shipped table game 287 can then lack one of the twelve parts, and `full-table-game.test.ts` fails. The comment at the constant says "After a change to one of them another seed may be needed", and 09-22-SUMMARY.md says that `FULL_TABLE_SEED` then needs another seed. With another seed `full-table` in `replay-targets` differs from its recording at all three rates, although the approved table is unchanged.
- **Parts.** 09-22-SUMMARY.md calls `FULL_TABLE_PARTS` "the place for further parts" for Phases 10 and 11 and says that a new part belongs in a new set. But both sets would share the list. A thirteenth part changes the column list of the closed set, and `requireEveryPart` throws on the approved table, which cannot have that part.

Neither constant says that a closed recording depends on it. The likely way out is to record again or to weaken the test, which the set exists to prevent.

`ANCHOR_HOLD_STEPS` in `scripted-game.ts:40` has the same double use: `game.determinism.test.ts` plays it on the shipped table, and two closed sets are recorded with it. The sentence there says only that v1.0 used another number.

**Fix:** give the closed recording a seed and a list of its own, before Phase 10 changes either:

```ts
// full-table-game.ts
/** The twelve parts of `recordings/v1.1-targets/full-table.txt`. Stored: never change it. */
export const V11_TARGETS_PARTS = ["drops", "clears", /* ... */ "tiltsWithHeldBall"] as const;
/** The seed of that recording. Stored: never change it. */
export const V11_TARGETS_SEED = 287;

/** The seed of the game on the table that ships. May change with the table. */
export const FULL_TABLE_SEED = 287;
```

The `full-table` scenario then plays `V11_TARGETS_SEED` and builds its rows and its `requireEveryPart` check from `V11_TARGETS_PARTS`. If that is too much now, the least is a comment at both constants and at `ANCHOR_HOLD_STEPS` that a closed recording depends on them, and a row for Phase 10.

### WR-02: The way to record a new set makes the unit suite red until the set is closed

**Classification:** WARNING
**File:** `src/harness/replay-record.test.ts:273-276`, against `src/harness/replays.record.ts:115-137` and `src/harness/replay-record.ts:62-64`
**Can a player notice it:** no.

**Issue:** two changes of this plan contradict each other. The recorder refuses to write while something in `src` is not committed. A set is opened in `src/harness/replay-record.ts`, so the open set has to be committed first. The new test "none is open" fails on just that commit, twice: `RECORDING_SETS.filter((s) => !s.closed)` is not empty, and the error no longer says `Open sets: none`.

Concrete case: Phase 10 adds its set open, as the comment in `replay-record.ts` asks. From then on `npm run check` fails on every commit, the build that the user plays included, until the recordings are stored. In Phase 9 the set was open from plan 22 to plan 25.

**Fix:** test what is meant, that nothing is stored without approval. This also finds a file in a closed set that does not belong there, which today only the recorder does. Not run:

```ts
const STORED = Object.keys(import.meta.glob("./recordings/*/*"));

it("a closed set has all its files and no other, an open one has none", () => {
  for (const { folder, closed, scenarios } of RECORDING_SETS) {
    const prefix = `${folder.replace("src/harness", ".")}/`;
    const files = STORED.filter((p) => p.startsWith(prefix)).map((p) => p.slice(prefix.length));
    const whole = [...scenarios.map((name) => `${name}.txt`), "approved-table.jsonl"];
    expect(files.sort(), folder).toEqual(closed ? whole.sort() : []);
  }
});
```

The message `Open sets: none` is already tested with sets of its own in "only an open set can be picked".

## Info

### IN-01: A set that was recorded again passes, because no test says which commit it has to name

**Classification:** WARNING (information tier)
**File:** `src/harness/replay-targets.test.ts:86-90`
**Can a player notice it:** only through what it hides, a changed table that passes as the approved one.

**Issue:** the test wants any 40 hex digits, the same ones in all seven files. The approved recordings name `2f7602fd601cb9ec9c9514957d1b4b17cd676328`, and that is written in no test. Case: somebody sets `closed: false`, deletes the files, records a changed table and closes the set again. Every test is green, and only `git log` shows it.

`approved-table.jsonl` names no commit at all, so nothing ties it to the seven others. Case: `SWEEP_TWO_POINTS` changes from 5000 to 4000, and so does its line in the file. No recorded game has a sweep of two, so `replay-targets` stays green as a whole. `drop-bank.test.ts` would still find this one, because it names the number.

This takes an edit by hand, so it is a second lock and no open door.

**Fix:** pin the commit in place of the pattern, and the size of the table file beside it:

```ts
/** The commit of the approved recordings. Another one here means they were made again. */
const RECORDED_AT = "2f7602fd601cb9ec9c9514957d1b4b17cd676328";
// ...
expect(recording.meta.commit, name).toBe(RECORDED_AT);
// ...
expect(APPROVED.parts.size).toBe(97);
```

### IN-02: The header claims more than the replays play, and does not say what a pass leaves open

**Classification:** WARNING (information tier)
**File:** `src/harness/replay-targets.test.ts:20-39`
**Can a player notice it:** only if a later phase relies on the claim.

**Issue:** `replay-v11.test.ts` and `approved-table.test.ts` each say what they do not cover. This file guards the next three phases and does not. Read from the stored files:

- "Seven replays play it": `sling-threshold` steps no world, it feeds one made-up hit to the rules. In `soak-cases` 36 of the 40 rows are the proof box, and only 4 are this table. `flipper-loop` has no ball, and its rows are the same as in v1.1.
- "every part of Phase 9 happens": the twelve counted parts do. A sweep of two targets does not (`sweepValue` is only ever 0 or 10000), and both saves are kicks by the post, so no ball comes back to the plunger with the spinner lit.
- Numbers outside `tuning.ts` are not stored, for example `MAX_FRAME_MS` in `physics/constants.ts`. Neither is what `main.ts` passes to `composeGame()`: with `ballSaveSteps: 0` at `main.ts:190` the shipped game has no ball save, and this suite is green.

**Fix:** comment only. Add a paragraph like the one in `approved-table.test.ts`:

```ts
 * Not covered: a sweep of two targets, a save that puts the ball back on the plunger with
 * the spinner lit, the numbers in `src/physics/constants.ts` that no recorded ball meets,
 * and what `main.ts` passes to `composeGame()`. `sling-threshold` and most of `soak-cases`
 * do not play this table.
```

### IN-03: The two pins of the hold hooks stop working when a third required hook is added

**Classification:** WARNING (information tier)
**File:** `src/harness/compose-game.test.ts:245-257`
**Can a player notice it:** no.

**Issue:** `@ts-expect-error` accepts any error on its line. Case: Phase 10 or 11 adds a required hook to `RuleHooks`. Both objects lack it, so both lines have an error for that reason alone. `onHold` or `onRelease` can then become optional again without a word from `tsc`, which is what R1-IN-01 and R2-IN-02 were about. Checked with a copy of the pattern outside the repo: with `onHold` optional and a new required hook, `tsc` reports nothing.

**Fix:** ask for the property itself. In the same copy this fails when `onHold` is optional and passes when another hook is added:

```ts
type IsRequired<K extends keyof RuleHooks> = object extends Pick<RuleHooks, K> ? false : true;
const holdIsRequired: IsRequired<"onHold"> = true;
const releaseIsRequired: IsRequired<"onRelease"> = true;
void [holdIsRequired, releaseIsRequired];
```

### IN-04: The recorder calls a set of two commits whole, and the test of the set refuses it

**Classification:** WARNING (information tier)
**File:** `src/harness/replays.record.ts:35-36,211-212`, `src/harness/replay-record.ts:288-292`, against `src/harness/replay-targets.test.ts:90`
**Can a player notice it:** no. The stored set is not affected, all its files name one commit.

**Issue:** case for the next set: a run breaks off after four files, a commit that touches only documents follows, and a second run adds the rest. It keeps the four, because `commit` is not in `KEPT_META`, ends with exit 0, and by its header the set is now "whole and of one state". A test made like `replay-targets.test.ts` then fails at `expect(commits.size).toBe(1)`. The recorder never overwrites, so the files have to be deleted and recorded again.

**Fix:** let the `afterAll` of the recorder, which already looks at the folder, also read the `commit` of each recording and fail when there are two, naming the files to delete. Or say in the header that a set that broke off has to be recorded again from the start when a commit came in between.

---

_Reviewed: 2026-12-24T23:43:16Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
