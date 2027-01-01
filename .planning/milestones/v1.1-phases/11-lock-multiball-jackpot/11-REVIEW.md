---
phase: 11-lock-multiball-jackpot
round: 2
reviewed: 2026-12-28T14:48:47Z
depth: standard
diff_base: c70cfc212f03c1111d78f63efe3dfd29034177f5
reviewed_commit: a306f91d76cc3765eb829af262c9da16882cdefc
files_reviewed: 21
files_reviewed_list:
  - scripts/check.mjs
  - src/game/game-session.test.ts
  - src/game/game-session.ts
  - src/game/missions.ts
  - src/game/multiball.table.test.ts
  - src/game/multiball.test.ts
  - src/harness/compose-game.ts
  - src/harness/multiball-game.ts
  - src/harness/replay-multiball.test.ts
  - src/harness/replay-record.test.ts
  - src/harness/replay-record.ts
  - src/harness/two-balls.test.ts
  - src/harness/two-balls.ts
  - src/render/lamps.test.ts
  - src/render/lamps.ts
  - src/sandbox/cue-pipeline.test.ts
  - src/sandbox/main.ts
  - src/sandbox/presentation-observer.test.ts
  - src/sandbox/presentation-observer.ts
  - src/sandbox/presentation.determinism.test.ts
  - src/table/spec.ts
findings:
  critical: 0
  warning: 1
  info: 4
  total: 5
  necessity: 0
status: issues_found
---

# Phase 11: Code Review Report, Round 2

**Reviewed:** 2026-12-28T14:48:47Z
**Depth:** standard
**Files Reviewed:** 21, as the diff `c70cfc2..a306f91` with the code around it
**Status:** issues_found

## Summary

This is the second and last round (11 D-42). It covers the fixes of 11-22 and the recording test of 11-21, not the whole phase.

The fixes do what they were made for. One of them stops short: the observer now hears a tilt that ends the turn on its own step, but the lamps miss the same tilt (WR-01). The four notes are a flash limit that a further light can still break, two texts that say more than their test shows, and a getter without a stated bound.

"Proven" means that a small run showed it. The runs were in a scratch copy at `a306f91` and are not kept. "Read" means that nobody ran it.

**Asked in particular**

| Question | Answer |
|---|---|
| Can the arrows stay dark for good? | No (read). `arrowsWait` is set anew on every join and cleared in every dark half, which comes within 30 steps. A tilt, a new game and the end of multiball end the blink, and the next join sets the flag again. Reduced motion does not touch it |
| Can they come on more than three times in a second? | Yes, rarely, through the light of a bat touch: IN-01 (proven) |
| Can the tilt sound twice, or without a tilt? | No (read). `endTurn()` marks a forfeit only in the state `"tilted"`, and the new condition needs `"playing"` on the step before |
| Ring of the last places | Right for every call there is: at most 4 balls go on one step, and there are 4 places. Outside of that: IN-04 |
| Does the judge of two balls find a crossing? | Yes (proven). Without continuous collision it flags 37 of 150 cases. A looser check of my own found 3 more, all grazes at 0.183 to 0.193 m between the centers, where touching is 0.2 m and the judge's limit 0.175 m. With continuous collision 200 new seeds, 150 of them with both balls in play, have no crossing at all, so no false alarm either |
| Does the replay test fail when it should? | Yes (proven). One changed cell fails at row 9000, a missing last row at row 12705, each at all three rates. A missing element of the stored table fails two tests, a changed value of `tuning.ts` one |
| Is its header right? | Its list of what is not covered agrees with the stored file: three missions, one completed, at least 3,448 steps left on any clock, rank 3, no last chance. One sentence is wrong: IN-02 |
| Does a text claim that 6.9 ms are kept? | None in the 21 files |

## Warnings

### WR-01: The lap of a completed mission plays on over a tilt that ends the turn on its own step

**File:** `src/render/lamps.ts:1364-1373` (`sweepAge`)
**Severity:** WARNING. **Proven.**
**Issue:** this is the cause of R1-WR-01 in a second place. `sweepAge()` ends the lap when it sees the state `"tilted"`. A tilt that leaves no ball goes from `"playing"` to `"bonus"` within one step, so the lamps never see it. The lap then goes on into the tally, which is meant for a turn that ended without a tilt. The header says "A new mission, a tilt and game over end it on their step" (lines 58-59).

Shown with the real rules in Double Dawn: a mission is completed, both balls drain on the next step and are saved, and the fourth nudge comes one step later. The state is `bonus` with a forfeit, and the lamps go through the whole lap for about 110 steps while the HUD says `TILT · NO BONUS`. The same game without the drains goes to `tilted`, and every lamp is dark on all sampled steps.

**In play today:** a second of celebration over a tilt. No points, rule or sound is wrong. It is rare: a mission has to be completed in the 120 steps before, and the tilt has to fall within about 12 steps of a double save, or on the very step of the last drain. The second way exists with one ball too, so it is older than this phase.
**Fix:** ask the missions and not the state. Their `onTilt()` sets the age of the completion to -1 on the step of the tilt, also when the turn ends with it:
```ts
// LampMissions also picks "getCompletionAge"
if (
  missions.getMission() !== NO_MISSION ||
  missions.getCompletionAge() < 0 ||
  state === "tilted" ||
  state === "game-over"
) {
  this.sweepStart = -1;
}
```
`FakeMissions` in `lamps.test.ts` needs that age. A test belongs beside "a tilt that ends the turn on its own step" in `cue-pipeline.test.ts`. It changes a look, so it goes to Phase 12.

## Info

### IN-01: A bat touch is a fourth light on the orbit arrows, and with it they still come on four times in a second

**File:** `src/render/lamps.ts:78-80`, `:1453-1456` (`updateOrbits`), `src/render/lamps.test.ts:4228-4263`
**Severity:** INFO, as R1-IN-07, whose fix this is about. **Proven.**
**Issue:** the header names three lights of the arrows (climb, lap, blink) and says that they "never come on more than three times in a second". There is a further one: `isOrbitLit()` lights both arrows from a bat touch until a bumper, an orbit or the saucer takes it back. The new tests all play with `orbitLit = false`, so they cannot see it, though their names say "no lamp".

- On the lamps with made-up rules: touched from step 40 to 43 of Double Dawn, jackpot paid on step 61, mission begun 48 steps before the start. Arrow 740 comes on at steps 20, 40, 72 and 132.
- In real games of the seeded hand (`playMultiballGame`, 211 seeds from 1 on, 2.7 million steps): it happened twice, both long after the sunrise. Seed 109 has arrow 740 coming on at 2423, 2452, 2487 and 2532 in Double Dawn. Seed 127 has both arrows at 13451, 13511, 13546 and 13553 with a mission and no multiball. No other lamp came on more than three times.

**In play today:** two small lamps flash once too often, about once in 100 games. The lamps are small, so the rule of WCAG about flashing areas is not touched, as round 1 said. `11-UI-SPEC.md:197` speaks of "lap, sunrise and blinks" only and is not wrong, but the ledger hands the rule on to Phase 12 as "whatever comes together".
**Fix:** now, say in the header and in the test names that the light of a bat touch is not counted. In Phase 12, either accept that, or limit the arrows in one place, where the level is set, instead of by pairs of lights.

### IN-02: The replay test names the wrong test for a change of the frozen list

**File:** `src/harness/replay-multiball.test.ts:35-36`, `:123-126`
**Severity:** INFO. **Proven.**
**Issue:** the header says that "the replay plays just the approved elements" fails when the frozen list changes. That test compares only the ids. With rollover 402 moved by 2 mm in `V11_FULL_TABLE_SPEC`, it passes, and so do the replays at all three rates. What fails is "every approved element and rule value is still there, unchanged". That one reads `TABLE_SPEC`, and sees the change only because the table that ships is built from the frozen list today. `replay-targets.test.ts:34` and `replay-missions.test.ts:36` have the same sentence.
**Fix:** let the test hold what the sentence says, by comparing the parts of the frozen list too:
```ts
const elements = new Map([...APPROVED.parts].filter(([name]) => name.startsWith("element ")));
expect(changedParts(elements, tableParts(SET.table))).toEqual([]);
```
Or name the other test in the header.

### IN-03: "The first step already takes one through the other" holds for 8 of 13 cases

**File:** `src/harness/two-balls.test.ts:96-101`
**Severity:** INFO. **Proven.**
**Issue:** the comment in the new control explains why the balls go through each other. Of the 13 cases it finds, 8 cross on step 1 and the others on steps 2, 2, 3, 4 and 10. The test does not look at the step. `toHaveLength(1)` in its loop can never fail either, because `passedThrough` allows one entry and the filter above asks for at least one.
**Fix:** write "most of them on the first step", and put `x.step` into the assertion or drop the length check.

### IN-04: The place of a ball given up is wrong, not NaN, when a caller asks too far back

**File:** `src/game/game-session.ts:1264-1275` (`getLastGiveUpX`, `getLastGiveUpY`)
**Severity:** INFO. **Read.**
**Issue:** the text promises the place of "the one `back` balls before it" and names no limit. With `back` of 4 the index comes round to the latest ball again. After one ball, `back = 2` gives `-2 % 4 = -2` and so NaN, but `back = 4` gives `-4 % 4 = -0`, which reads place 0, the latest ball. The only caller, the observer, asks for at most the balls of one step, so nothing is wrong today.
**Fix:** say "`back` below `LEDGER_PLACES`" in the comment.

## What was run

All in the scratch copy, single files, at most two processes at a time.

- `lamps`, `cue-pipeline`, `presentation-observer` and `game-session`: 525 tests pass. `replay-multiball`, `two-balls` and `replay-record`: 66 pass.
- `replay-multiball.test.ts` five more times, each with one thing broken: a cell, the last row, a stored element, a value of `tuning.ts`, a part of the frozen list.
- Five throwaway tests: flashes of the arrows with a bat touch, flashes of all lamps in 211 seeded games, the lap after a tilt, the steps of the crossings, and the looser check of two balls.

## What was not checked

- The rest of the phase, which round 1 read, and the recordings beyond their events and heads.
- The two gate files of the soak with two balls, `npm test`, `npm run check`, the build, and the changed list in `scripts/check.mjs` in a run. It was read only.
- The game in a browser: nothing was looked at or listened to, and no frame time was measured.
- That the new tests of 11-22 fail without their fixes. The ledger says so; it was not repeated.

---

_Reviewed: 2026-12-28T14:48:47Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
