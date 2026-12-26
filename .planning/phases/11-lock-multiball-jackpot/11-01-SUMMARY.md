---
phase: 11-lock-multiball-jackpot
plan: 01
subsystem: testing
tags: [replays, frozen-table, switch, multiball, interpolation, rendering]

requires:
  - phase: 10-missions-ranks (10-14)
    provides: "Three closed recording sets, the switch missionRules, and the check expectMissionsOff()"
provides:
  - "V11_FULL_TABLE_SPEC: the frozen table of Phases 9 and 10, played by v1.1-targets, v1.1-missions and the scenarios full-table and mission-game"
  - "TABLE_SPEC as an array of its own, with a place for new parts before the two flipper mounts"
  - "ComposeOptions.lockRules and ComposedGame.lockRules: off by default, off without the mission rules or a saucer"
  - "playScriptedGame(..., lockRules = false) as last parameter; playFullTable() always plays with lockRules false"
  - "expectLockOff() in replay-scenarios.test.ts, over all three lists of scenarios"
  - "interpolateBalls() matches balls by id"
affects: [11-02, 11-03, 11-12, 11-18, Phase 12]

# chars/4 over the diff of the three task commits (27,259 characters).
actuals:
  tokens: 6815
  tasks: 3
  commits: 3
plan_head_before: 0d12812c52a2572baf2bfdde39e9231ec049c6f0
plan_head_after: 62a15ccef5108f476b76576721083dcb0d4bd928

tech-stack:
  added: []
  patterns:
    - "Before the first new element of a phase, the closed sets get a frozen list and TABLE_SPEC becomes a new array built from it"
    - "Two snapshots of the balls are matched by id with a nested loop, never by place in the list"

key-files:
  created: []
  modified:
    - src/table/spec.ts
    - src/harness/replay-record.ts
    - src/harness/replay-record.test.ts
    - src/harness/replay-scenarios.ts
    - src/harness/replay-scenarios.test.ts
    - src/harness/replay-targets.test.ts
    - src/harness/replay-missions.test.ts
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts
    - src/harness/scripted-game.ts
    - src/harness/full-table-game.ts
    - src/render/interpolate.ts
    - src/render/interpolate.test.ts

key-decisions:
  - "Both younger recording sets share one frozen list, V11_FULL_TABLE_SPEC, because they have the same 32 elements; a new part goes only into TABLE_SPEC"
  - "lockRules hangs on missionRules, which already asks for the target rules and a saucer; it is off by default until 11-12"

patterns-established:
  - "A new part goes between the two lines of TABLE_SPEC, never into V11_TABLE_SPEC, TARGET_ELEMENTS or V11_FULL_TABLE_SPEC"

# MBALL-05 stays open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "An element added to the shipped table changes neither v1.1-targets nor v1.1-missions"
    verification:
      - kind: unit
        ref: "src/harness/replay-record.test.ts#no set names the table that ships, which has the same elements in the same order today (11 D-34)"
        status: pass
      - kind: manual_procedural
        ref: "Control with rollover 499 in TABLE_SPEC alone: 15 of 29 tests failed before the change, 0 of 29 after it"
        status: pass
    human_judgment: false
  - id: D2
    description: "The switch lockRules resolves as D-33 says"
    verification:
      - kind: unit
        ref: "src/harness/compose-game.test.ts#composeGame: the switch of the lock rules (11 D-33)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every game that a recorded scenario builds is given lockRules: false"
    verification:
      - kind: unit
        ref: "src/harness/replay-scenarios.test.ts#$name plays without the rules of the lock (11 D-33)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The ball that is left after a drain is drawn between its own two places (UI acceptance 12)"
    requirement: MBALL-05
    verification:
      - kind: unit
        ref: "src/render/interpolate.test.ts#draws the ball that is left after a drain between its own two places"
        status: pass
    human_judgment: false
  - id: D5
    description: "All three closed sets are equal bit for bit"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts (32 replays, 42,110 rows), replay-targets.test.ts (17 replays, 43,237 rows), replay-missions.test.ts (3 replays, 23,283 rows)"
        status: pass
    human_judgment: false

duration: 18min
completed: 2026-12-26
status: complete
---

# Phase 11 Plan 01: Groundwork for Lock and Multiball Summary

**The two younger recording sets play a frozen table of their own, every recorded game turns the coming lock rules off by name, and balls are drawn by their id instead of their place in the list**

## Performance

- **Duration:** 18 min
- **Started:** 2026-12-26T19:08:35Z
- **Completed:** 2026-12-26T19:26:30Z
- **Tasks:** 3
- **Files modified:** 13

## Accomplishments

- `V11_FULL_TABLE_SPEC` holds the 32 elements of Phases 9 and 10. `TABLE_SPEC` is a new array with the same elements in the same order, so a later part cannot reach a closed replay.
- `composeGame()` has the switch `lockRules`. It is off by default, and no rule stands behind it yet.
- With two balls on the table, the ball that stays no longer stands still for a frame when the other one drains.
- Nothing the player sees with one ball has changed: all 52 closed replays (108,630 rows) are equal bit for bit.

## Task Commits

1. **Task 1: The frozen table, from the spec through both sets to the replay of a whole game** - `1965bd9` (refactor)
2. **Task 2: One switch for the rules of this phase, off by name in every recorded game** - `512c375` (feat)
3. **Task 3: A ball is drawn between its own two places** - `62a15cc` (fix)

## Controls and red runs

**Task 1, an extra rollover (id 499) in `TABLE_SPEC` alone**, run on `replay-targets.test.ts` and `replay-missions.test.ts`, not committed:

- Before the change: 15 of 29 tests failed. "the replays play just the approved elements, in the stored order" failed in both files with `+ "element 499"`, and `mission-game at 60 Hz differs from its recording at row 673 (recorded step, counted from 0): score: recorded 7000, now 8000`.
- After the change: `Test Files 2 passed (2)`, `Tests 29 passed (29)`.

**Task 2, red run:** 12 new tests failed before the code was there. The target "on when asked for" failed with `expected undefined to be true`: `composeGame()` had no `lockRules`, which is the reason that was planned. Checker verdict on the run of `compose-game.test.ts`: `RED_EVIDENCE_OK`.

**Task 2, control with the option taken out of `makeRules()`:** 2 of 53 tests failed, and each names its scenario:

- `nudge: the option lockRules: expected undefined to be false`
- `ball-search: the option lockRules: expected undefined to be false`

**Task 3, red run:** the drain test failed at all five values of `alpha`, for example `expected 2.5 to be close to 2.25` at 0.5: the ball that is left was drawn at its place of now. The test with the changed order failed too. Verdict for the drain test: `RED_EVIDENCE_OK`. The test about new objects passed on the old code as well; it guards the new loop.

## Results of the checks

| Check | Result |
|-------|--------|
| Task 1, and again on the commit as the tracer gate | 6 files, 177 tests passed, both times |
| Task 2 | 6 files, 168 tests passed |
| Task 3 | 2 files, 40 tests passed |
| Closed sets, recording sets and approved table on `62a15cc` | 5 files, 127 tests passed |
| Composition, scenarios, drawing and `src/table` on `62a15cc` | 7 files, 331 tests passed |
| `tsc --noEmit`, `eslint .` | no errors |
| Recordings | `changed: none, edited in history: none` |

`npm run check` was not run. The plan puts it at the start of 11-03, on the joined tree of this wave.

## Files Created/Modified

- `src/table/spec.ts` - `V11_FULL_TABLE_SPEC`, and `TABLE_SPEC` built from it
- `src/harness/replay-record.ts` - both younger sets name the frozen list
- `src/harness/replay-scenarios.ts` - the frozen list as default table of two scenarios, and the switch off in `makeRules()` and `game`
- `src/harness/compose-game.ts` - the option and its resolved value
- `src/harness/scripted-game.ts` - last parameter `lockRules = false`
- `src/harness/full-table-game.ts` - always plays with `lockRules: false`
- `src/render/interpolate.ts` - the earlier state of a ball is looked up by id
- `src/harness/replay-targets.test.ts`, `src/harness/replay-missions.test.ts` - comments only
- the four test files beside the changed code

## Decisions Made

- `lockRules` is resolved from `missionRules`, which already asks for the rules of the targets and for a saucer. There is no second check for the saucer.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Comments that had become wrong in two files outside the plan's list**
- **Found during:** Task 1
- **Issue:** The headers of `replay-targets.test.ts` and `replay-missions.test.ts` said that the set names the table that ships and that a new part changes its replays. The comment of `V11_TABLE_SPEC` sent new parts to `TARGET_ELEMENTS`, which is closed now.
- **Fix:** All three name the frozen list, or `TABLE_SPEC` as the place for new parts. No test code in the two files changed.
- **Files modified:** src/harness/replay-targets.test.ts, src/harness/replay-missions.test.ts, src/table/spec.ts
- **Verification:** both replay files pass
- **Committed in:** 1965bd9

---

**Total deviations:** 1 auto-fixed (1 bug, comments only)
**Impact on plan:** none on behavior.

Details of the process:

- **Commits on `master`.** The executor's own guard counts `master` as protected. The brief for this phase puts the work there, as in Phases 9 and 10. No setting was changed and nothing was pushed.
- **One commit per task**, as the brief asks. The failing tests of Tasks 2 and 3 have no commit of their own.
- **Order in Task 2.** The checker refused the first record of the red run, because its reader cannot take the multi-line value of another failing test. By then the new code was already written. The four source files were set back to the old code, the red run was repeated on `compose-game.test.ts` alone and accepted, and the new code was put back.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## Issues Encountered

None.

## Known Stubs

`lockRules` switches nothing yet. That is planned: the rules come in the later plans of this phase, and 11-12 turns the default on.

## Next Phase Readiness

- Ready for 11-02. New elements go between the two lines of `TABLE_SPEC`.
- For 11-12: the scenario `game` gets its `false` through `playScriptedGame()`, whose own default is `false` too. The test therefore does not see it if the argument is dropped in `replay-scenarios.ts` alone. It would as soon as that default becomes `true`.
- For 11-12: "off by default" in `compose-game.test.ts` and "only when told to" in `replay-scenarios.test.ts` describe today's defaults and change with them.

## Self-Check: PASSED

All 13 files are there, and the commits `1965bd9`, `512c375` and `62a15cc` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-26*
