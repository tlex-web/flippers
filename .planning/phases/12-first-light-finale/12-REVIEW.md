---
phase: 12-first-light-finale
reviewed: 2027-01-01T13:21:00Z
depth: standard
diff_base: 749a966a38799ee3dfc87cb142a5a5c650a73da5
reviewed_commit: 55a59a4
files_reviewed: 19
files_reviewed_list:
  - scripts/check.mjs
  - src/audio/recipes.test.ts
  - src/audio/recipes.ts
  - src/game/first-light.ts
  - src/harness/first-light-game.ts
  - src/harness/first-light-probe.ts
  - src/harness/mission-scores.test.ts
  - src/harness/mission-scores.ts
  - src/harness/recordings/v1.1-first-light/approved-table.jsonl
  - src/harness/recordings/v1.1-first-light/first-light-game.txt
  - src/harness/replay-first-light.test.ts
  - src/harness/replay-record.test.ts
  - src/harness/replay-record.ts
  - src/render/lamps.ts
  - src/render/table-renderer.ts
  - src/sandbox/presentation.determinism.test.ts
  - src/table/spec.ts
  - src/ui/hud.test.ts
  - src/ui/hud.ts
findings:
  critical: 0
  warning: 0
  info: 3
  total: 3
  necessity: 0
status: issues_found
---

# Phase 12: Code Review Report, Round 2

**Reviewed:** 2027-01-01T13:21:00Z
**Depth:** standard
**Files Reviewed:** 19
**Status:** issues_found

## Summary

This is the second and last round. It read what changed in `749a966..55a59a4`: the repairs of round 1, the two changes of the play session, and the recording with its test. For large files with small changes (`lamps.ts`, `table-renderer.ts`, `spec.ts`, `recipes.ts` and the large test files) it read the changed parts and what they touch, not every line. Of the two data files it checked form, header and events by script.

No fault was found in the game. The three notes are one gap in a test and two comments. **A player can notice none of them today**, and all three can be fixed under the owner rule (tests, tools and comments only).

## What was tried

All of it in a copy outside the repo.

| Question | Tried | Result |
|---|---|---|
| Does `MISSIONS PAY DOUBLE` end, wait and restart as described? | `HudView` against an independent model: 2,000 random runs of 1,500 frames with 1 to 3 steps each, with warnings, jackpots, lost balls, tilts, new catches, game over and a new game up to one frame later | No difference in any frame |
| Would the tests in `hud.test.ts` notice a fault? | Three faults put in: no restart, `didRaise()` ignored, `doubleRead` never reset | 4 and 7 tests failed. The third passed all 310: IN-01 |
| Does the comparison fail when the game changes? | First Light one step shorter | All three rates and the D-37 test failed, at row 21636 |
| Can it pass without comparing? | The set without a scenario; the scenario at 60 Hz alone | Both failed. The first with `"replays" is 0, so this run proves nothing`, the second in `replay-scenarios.test.ts` |
| Is the closed set refused? | The recorder started for `v1.1-first-light`, with a trial folder; the set opened again in the code | Refused before a file was written. 3 tests failed on the open set |
| Do both new report labels have to come? | The functions of `check.mjs` on output with both lines, with one, with the bare name, and with neither | Each missing label is named, and the bare name does not count |
| Would the new presentation test notice a fault? | The HUD takes one step off the clock of First Light once; `MISSIONS PAY DOUBLE` never shows | The test failed on both |
| Is the text of the recording test true? | The stored rows read by script | It holds: saved balls lost 2,410 and 4,151 steps after the start, the 16th jackpot in the grace, no last chance, no mission out of time, 32 elements and 92 values |

**Not tried:** the chord was not rendered again. The three recipe lines are the ones that the ledger measured and the play session served, and the recipe test and the UI contract have the same numbers.

## Narrative Findings (AI reviewer)

## Info

### IN-01: No test notices when `MISSIONS PAY DOUBLE` is missing in every later game

**Classification:** INFO (gap in a test, no fault in the game)
**File:** `src/ui/hud.test.ts:2517` and `:3894`. The code is `src/ui/hud.ts:732`
**Issue:** The view lives as long as the page, so `doubleRead` has to be set back before the next First Light that raises the values. The code does that. With the reset taken out, a player who has read the text once would never see it again until the page is loaded anew, and all 310 tests of the file still pass. Both tests that come close miss it: in the one at 2517 the second First Light raises nothing, so it has no text anyway, and in the one at 3894 the first game ends before the text was read.
**Can a player notice it today?** No.
**Fix:** One more test beside the one at line 2517. It was tried in the copy: it passes on the code as it is and fails without the reset.

```ts
  it("MISSIONS PAY DOUBLE that was read in one game comes again in the next one", () => {
    const view = endOf(true);
    const { firstLight } = view.m.multiball;
    const want = [SUM, DOUBLE, ["", 60]];
    expect(fromTheEnd(600, () => {}, view)).toEqual(want);
    // What game over and the next start do (`first-light.test.ts`), and then its own First Light.
    Object.assign(firstLight, { endAge: -1, total: 0, raised: false });
    expect(view.read()).toBe("");
    Object.assign(firstLight, { total: 975_000, raised: true });
    expect(fromTheEnd(600, () => {}, view)).toEqual(want);
  });
```

### IN-02: The comment of the drop bank test stands above the test of First Light

**Classification:** INFO (comment)
**File:** `src/sandbox/presentation.determinism.test.ts:1229`
**Issue:** `1b610bf` put the new test between the comment "Here a flip drives the ball against the drop bank (09-14, TARG-01)." and the test it belongs to, "a target that drops, with its flash, sparks, clack and shake attached" (line 1299). It now seems to describe the whole First Light, and the drop bank test has no comment. The same commit also made line 121 of the file's header about 120 characters long, the kind of line that R1-IN-03 wrapped elsewhere.
**Can a player notice it today?** No.
**Fix:** Move line 1229 to directly above line 1299, and wrap line 121.

### IN-03: The status table promises `MISSIONS PAY DOUBLE` after a First Light that does not bring it

**Classification:** INFO (comment)
**File:** `src/ui/hud.ts:259`
**Issue:** The comment says "after the first `firstLightEnd` of a game". When a tilt ends the first First Light, that tilt has already raised the values. The next one that ends on time is then the first `firstLightEnd` of the game, but `didRaise()` is false and no text comes. `multiball.table.test.ts:3053` shows that, and 12-UI-SPEC line 304 wants it so ("no text says so"). The code is right and the comment is not.
**Can a player notice it today?** No, this is about the comment. That the text is missing after a tilt is the agreed rule.
**Fix:** "15. `missionsDouble`, after a `firstLightEnd` that raised the values of the missions (12 D-17): the first of a game, unless a tilt has raised them before."

---

_Reviewed: 2027-01-01T13:21:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
