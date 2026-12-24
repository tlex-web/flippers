---
phase: 09-new-targets
plan: 04
subsystem: testing
tags: [replays, table-spec, harness, approved-table, guards]

requires:
  - phase: 08-smaller-ball-table-refit
    provides: "The approved table and its nine recordings in src/harness/recordings/v1.1"
  - phase: 09-new-targets (09-01)
    provides: "composeGame(), which builds the game for the replays and the scripted game"
provides:
  - "V11_TABLE_SPEC: the approved table as a list of its own, on which the nine recordings play"
  - "TARGET_ELEMENTS (empty) and TABLE_SPEC, which puts them in before the two flipper mounts"
  - "withoutElements() and withoutNewSolids() in src/harness/table-variants.ts"
  - "A test that the approved list holds exactly the stored elements, in stored order"
  - "A second replay block on the shipped table without its new solid parts"
affects: [09-05 table targets and spinner, 09-09 drop bank, 09-16 scoop, every later phase that changes the table]

# chars/4 over the diff of the two task commits
actuals:
  tokens: 7219
  tasks: 2
  commits: 2
plan_head_before: 9284b7cee40d3d7f391aeb222289d364e0dbae64
plan_head_after: f361d5e5c85632aa99a5d91c8167f352621a1242

tech-stack:
  added: []
  patterns:
    - "A new table part goes into TARGET_ELEMENTS; V11_TABLE_SPEC is never edited"
    - "ReplayScenario.run(frameMs, table?) plays the approved table unless another is named"

key-files:
  created:
    - src/harness/table-variants.ts
    - src/harness/table-variants.test.ts
  modified:
    - src/table/spec.ts
    - src/harness/scripted-game.ts
    - src/harness/replay-scenarios.ts
    - src/harness/replay-scenarios.test.ts
    - src/harness/replay-v11.test.ts
    - src/harness/approved-table.test.ts
    - src/harness/root-shot-v1.test.ts

key-decisions:
  - "The recordings play on V11_TABLE_SPEC, the approved list; TABLE_SPEC is that list with TARGET_ELEMENTS before the two mounts (D-27)"
  - "The replays do not notice a missing bumper 200, and when it is moved to TARGET_ELEMENTS only the id test in approved-table.test.ts does, so that test must stay"

patterns-established:
  - "Two replay blocks: the approved table at every rate, and the shipped table without its new solids at one rate"

# The plan's requirements (TARG-01, SPIN-01) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "The approved table is a list of its own and all nine recordings match on it bit for bit"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts#the approved table"
        status: pass
    human_judgment: false
  - id: D2
    description: "A missing, extra or misplaced element of the approved list is named"
    verification:
      - kind: unit
        ref: "src/harness/approved-table.test.ts#the table the replays play (D-27)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Each scenario is replayed once more on the shipped table without its new solid parts"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts#the shipped table without its new solid parts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The shipped table holds the approved element objects in their order, new parts right before the mounts"
    verification:
      - kind: unit
        ref: "src/harness/table-variants.test.ts#the shipped table"
        status: pass
    human_judgment: false

duration: 7min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 04: The Approved Table as Its Own List Summary

**The nine recordings now play on `V11_TABLE_SPEC`, the approved list, and `TABLE_SPEC` is that list plus `TARGET_ELEMENTS` (still empty). A test names any approved element that is missing, extra or misplaced.**

## Performance

- **Duration:** 7 min
- **Started:** 2026-12-24T04:28Z
- **Completed:** 2026-12-24T04:35Z
- **Tasks:** 2
- **Files:** 9 (2 new)

## Accomplishments

- `V11_TABLE_SPEC` holds the approved literal. Its 89 lines are identical to those of 8e5cced (`cmp`).
- Every replay scenario takes a table and plays the approved one by default. `playScriptedGame()` takes one too and plays the shipped one by default, so `game.determinism.test.ts` stays on the shipped table.
- The frozen root-shot baseline starts from the approved table and still gives 10 of 142.
- `replay-v11.test.ts` has a second block: 9 more replays on `withoutNewSolids()`. Both blocks use one comparing function.

## Task Commits

1. **Task 1: tracer, the approved table has its own name** - `554da3d` (refactor)
2. **Task 2: two guards, the approved ids and a second replay run** - `f361d5e` (test)

## Verification Results

| Check | Result |
|---|---|
| Task 1: the seven named test files | exit 0, 102 tests. `replay-v11: replays=23 rows=31561`, `approved-table: elements=24 values=41`, `root-shot-v1: rootFlips=142 rootClear=10`. Run again after the commit (tracer gate): the same |
| `grep -cE "[^1_]TABLE_SPEC" src/harness/replay-scenarios.ts` | 0 |
| Task 2: table-variants, replay-v11, approved-table | exit 0, 54 tests. `replay-v11: replays=32 rows=42110`, so one more per scenario |
| `npm run check` on f361d5e | exit 0: typecheck, lint, format, soak and test all exit 0 |
| Recordings unchanged in the tree and in history | `changed: none, edited in history: none`, exit 0 |
| Quick run of 09-VALIDATION.md | exit 0, 337 tests, 9.5 s (limit 30 s) |

**Failing controls.** Each change to `spec.ts` was made for real, run against replay-v11 and approved-table (A to C also table-variants), and taken back:

| Change | Result |
|---|---|
| A. Bumper 200 deleted from `V11_TABLE_SPEC` | fails, `element 200 is missing`, from the id test and from the value test. **All 32 replays pass** |
| B. New solid circle (radius 0.3 m) at (1.45, 3.2) in `TARGET_ELEMENTS` | everything passes, as intended: neither block has it on its table |
| C. New sensor line across the field at y = 3.2, kind `lane`, with a Planck fixture | the second block fails in `ball-search` (row 1425: x, y, vx, vy, angle) and in `game` (row 498: score and event count). The first block passes |
| D. Bumper 200 moved from `V11_TABLE_SPEC` to `TARGET_ELEMENTS` | only the id test fails, `element 200 is missing`. The value test and all replays pass |

A and D show that the replays do not notice a missing bumper 200. In D the id test is the only one that does, so it must stay.

## Decisions Made

None beyond the plan.

## Deviations from Plan

**1. [Rule 2 - Missing check] The scenarios are tested to play the table they are given**
- **Found during:** Task 1
- **Issue:** Both lists are equal for now, so a scenario that ignored its `table` would pass every test, and the second block would prove nothing for it.
- **Fix:** `replay-scenarios.test.ts` hands each scenario a table that counts its reads. The two proof-box scenarios must not read it, the other seven must.
- **Files modified:** src/harness/replay-scenarios.test.ts
- **Commit:** 554da3d

## Issues Encountered

None.

## Known Stubs

`TARGET_ELEMENTS` is empty (src/table/spec.ts) on purpose. Plan 09-05 puts the spinner in. Until then the second replay block plays the same table as the first and proves nothing new. Its comment says so.

## User Setup Required

None.

## Next Phase Readiness

- 09-05 adds parts to `TARGET_ELEMENTS` only, and asserts that the table of the second block holds the spinner.
- The `game` recording has an `events` column that counts every router event. A new sensor that reports events through Planck changes it even with its rules switched off (control C). The spinner has no fixture, so it does not.
- Not changed, because it is outside this plan: `src/harness/replays.record.ts` line 137 stores `tableParts()` of the shipped table when `approved-table.jsonl` is missing. Once `TARGET_ELEMENTS` is filled, a trial run (`REPLAY_TRIAL_FOLDER`) would write the new parts into its copy too. The stored file itself is never overwritten.

## Self-Check: PASSED

- Found: `src/harness/table-variants.ts`, `src/harness/table-variants.test.ts`
- Found in history: `554da3d`, `f361d5e`
