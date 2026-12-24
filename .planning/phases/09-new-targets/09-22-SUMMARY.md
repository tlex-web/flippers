---
phase: 09-new-targets
plan: 22
subsystem: testing
tags: [determinism, replay, recorder, full-table, play-session]

requires:
  - phase: 09-new-targets (09-21)
    provides: "The six decision lines of session 1"
  - phase: 09-new-targets (09-17)
    provides: "The hold with its role held, and a tilt with a held ball that always ends"
  - phase: 09-new-targets (09-04)
    provides: "V11_TABLE_SPEC, and scenarios that take a table"
provides:
  - "Section After session 1 in 09-MEASUREMENTS.md: nothing to change"
  - "playFullTable(frameMs, seed): one whole game on the shipped table with every new part, the same at 60, 120 and 144 Hz"
  - "Scenario full-table in TARGET_SCENARIOS, and the activity name full-table in the check"
  - "RECORDING_SETS and REPLAY_SET: v1.1 is closed, v1.1-targets is open"
affects: [09-24 review ledger, 09-25 last play session, Phase 10, Phase 11, Phase 12]

# chars/4 over the changed lines of the three commits
actuals:
  tokens: 8003
  tasks: 3
  commits: 3
plan_head_before: ba6da4e814b626bf0a3468435f0f825bc1117868
plan_head_after: 381511f60b6150d3c6e8b4a286a59fb3cfc0a5c7

tech-stack:
  added: []
  patterns:
    - "A proof that needs rare events counts them and throws with the names of the missing ones"
    - "A set of recordings is data with a closed flag; the recorder refuses a closed one by name"

key-files:
  created:
    - src/harness/full-table-game.ts
    - src/harness/full-table-game.test.ts
    - src/harness/replay-drive.ts
  modified:
    - src/harness/replay-scenarios.ts
    - src/harness/replay-scenarios.test.ts
    - src/harness/replay-record.ts
    - src/harness/replay-record.test.ts
    - src/harness/replays.record.ts
    - src/harness/drain-bot.ts
    - scripts/check.mjs
    - .planning/phases/09-new-targets/09-MEASUREMENTS.md

key-decisions:
  - "The game of the full table is seed 287: the shortest of the 8 games with all twelve parts among the seeds 1 to 1080"
  - "The set v1.1 is closed in code. The set v1.1-targets plays TABLE_SPEC and stays open until the user has approved the full table"

patterns-established:
  - "After a change to table, ball or rules a seeded proof may need another seed; its error names what is missing"

# The plan's requirements stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "Session 1 changed nothing on the table, and every check passes on it"
    verification:
      - kind: other
        ref: "npm run check -- --build --sizes on ba6da4e (exit 0, ten checks)"
        status: pass
    human_judgment: false
  - id: D2
    description: "One whole game with every new part is bit-identical at 60, 120 and 144 Hz"
    verification:
      - kind: integration
        ref: "src/harness/full-table-game.test.ts#is the same game at 120 Hz as at 60 Hz, on every step"
        status: pass
      - kind: integration
        ref: "src/harness/full-table-game.test.ts#is the same game at 144 Hz as at 60 Hz, on every step"
        status: pass
    human_judgment: false
  - id: D3
    description: "The proof fails and names what is missing when a part never happened"
    verification:
      - kind: integration
        ref: "src/harness/full-table-game.test.ts#control: a game that never clears the bank fails, and the message says so"
        status: pass
    human_judgment: false
  - id: D4
    description: "The recorder writes the new set into a folder outside the repo and refuses v1.1"
    verification:
      - kind: unit
        ref: "src/harness/replay-record.test.ts#the recording sets"
        status: pass
      - kind: other
        ref: "the plan's trial command: trial exit 0, files 8, closed set exit 1, repo unchanged"
        status: pass
    human_judgment: false

duration: 22min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 22: After Session 1 Summary

**One seeded game on the shipped table drops, clears and raises the bank, turns the spinner lit and unlit, pays both orbits and a sweep, and catches, ejects and tilts with a held ball, bit for bit the same at 60, 120 and 144 Hz. The recorder now writes named sets and refuses v1.1.**

## Performance

- **Duration:** 22 min
- **Started:** 2026-12-24T20:29Z
- **Completed:** 2026-12-24T20:51Z
- **Tasks:** 3
- **Files:** 11 (3 new)

## Task Commits

1. **Task 1: after session 1** - `28fca12` (docs)
2. **Task 2: a whole game with every new part** - `2b66e03` (test)
3. **Task 3: named sets, v1.1 closed** - `381511f` (feat)

## The table

Session 1 asks for no change: "A, plunge ok, wall ok". No source file changed because of it. The cup stays at (1.45, 4.60) with radius 0.08 m and an eject of 0.85 m/s.

## The game

`[activity] full-table ball=0.1 seed=287: drops=4 clears=1 raises=1 sweeps=1 turnsUnlit=7 turnsLit=8 orbitsLeft=3 orbitsRight=1 catches=3 ejects=3 saves=2 tiltsWithHeldBall=1`

8,206 steps (68 s), three balls, from the start key to game over. One row of 28 columns per step.

- **The search.** 1,080 seeds in 12 processes. 8 games have all twelve parts. Clears and sweeps are the rare ones: 949 and 961 of the 1,067 games that ended within the limit have none.
- **No defect found.** In every game the session's balls were the balls on the table after every step, and in the 1,067 that ended every catch was followed by its eject.
- **13 of the 1,080 did not end within the limit of 20,000 steps.** Played on, each ends by itself after 20,074 to 30,969 steps, and no ball lay still for more than 2 steps. They are long games.
- **Controls.** Seed 519 has everything but a cleared bank and fails with "no clears, raises, so the game proves nothing". A session that counts one ball too many fails on step 0.

## The recorder

| `REPLAY_SET` | Result |
|---|---|
| missing | exit 1, "REPLAY_SET is missing. Open sets: v1.1-targets" |
| `v1.2` | exit 1, "there is no set "v1.2"" |
| `v1.1` | exit 1, "the set "v1.1" is closed" |
| `v1.1-targets` into a trial folder | exit 0, seven recordings and `approved-table.jsonl` |
| the same again | exit 0, all eight kept, same checksums |

None of the three refused runs made its folder. In the trial `full-table.txt` names `playedBalls=0.1` and 8,206 rows (955 KB), and `approved-table.jsonl` has 32 elements, the 8 new ones among them, and 65 values. The trials are deleted. **Nothing was recorded in the repo.**

## Verification Results

| Check | Result |
|---|---|
| Task 1: `npm run check -- --build --sizes` on `ba6da4e` | exit 0, all ten checks |
| Task 1: section "After session 1" | exit 0 |
| Task 2: the four named test files | exit 0, 61 tests, with the line above |
| Task 3: the plan's trial command | exit 0: "trial exit 0, files 8, closed set exit 1, repo unchanged" |
| `npm run check` on `381511f`, the last commit that touches source | exit 0: typecheck, lint, format, soak, test |
| 19 files in `src/harness/recordings` against their checksums from before the plan | the same |

The counts of the drain bot and the saucer bot are the same as in the check of task 1, so exporting the bot's flip decision changed nothing there.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

**1. New file `src/harness/replay-drive.ts`, which is not in the plan's list.** `drive()` and `stateIndex()` moved there unchanged from `replay-scenarios.ts`. The new game needs both, and importing them from there would have been a circle. **Commit:** `2b66e03`

**2. `src/harness/drain-bot.ts` changed by one word:** `wantsFlip` is exported, as the plan allows. **Commit:** `2b66e03`

**3. The control seed lacks two counts, not one.** A bank that was never cleared cannot rise after a clear, so the message names `clears` and `raises`.

**4. The search ran 277 s, not about a minute.** I gave each of the 12 processes too many seeds: side by side a game took about 3 s, alone 0.6 s.

**5. No separate failing-test commits.** The controls above show that the tests can fail.

**Commits on `master`**, as the brief for this phase says. Nothing was pushed.

## Issues Encountered

None.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- **09-24:** a fix that changes the ball's way, the table or a rule can leave seed 287 without one of the twelve parts. The test then names it, and `FULL_TABLE_SEED` needs another seed: play a row of seeds with `playFullTable` and keep those that `requireEveryPart` accepts. About 1 in 135 did. That is a new seed for a changed game, not a weaker test. If the rates differ from each other, it is a defect.
- **09-25:** record with `REPLAY_SET=v1.1-targets npm run record:replays`. The set names seven scenarios, found in `REPLAY_SCENARIOS` and `TARGET_SCENARIOS`; `RECORDING_SETS` gives table and names for `replay-targets.test.ts`. A scenario plays the approved table unless `set.table` is passed to `run`.
- **09-25, closing the set:** set `closed: true` for `v1.1-targets`. The test "only an open set can be picked" uses its own sets and stays as it is. A line that expects `openRecordingSet("v1.1-targets")` to throw has to be added.
- **Phases 10 and 11:** `FULL_TABLE_PARTS` is the place for further parts. The columns are stored in a recording, so a new part belongs in a new set.

## Self-Check: PASSED

- Found: `full-table-game.ts` with `playFullTable`, `full-table-game.test.ts`, `replay-drive.ts`, `RECORDING_SETS` in `replay-record.ts`, `REPLAY_SET` in `replays.record.ts`, the section "After session 1"
- Found in history: `28fca12`, `2b66e03`, `381511f`
