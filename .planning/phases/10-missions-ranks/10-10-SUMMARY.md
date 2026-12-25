---
phase: 10-missions-ranks
plan: 10
subsystem: testing
tags: [missions, replay, recording-set, determinism, seed-search]

requires:
  - phase: 10-missions-ranks (10-09)
    provides: "The tuned rules: 10 bumper hits, 15 spins, 2 targets, 3 orbits"
provides:
  - "The full-table game proves missions, ranks and the multiplied bonus too, on every step at 60, 120 and 144 Hz"
  - "MISSION_SCENARIOS with mission-game, the one scenario with the mission rules on"
  - "The open recording set v1.1-missions, tried outside the repo, not recorded"
affects: [10-13, 10-14, Phase 11, Phase 12]

# chars/4 over the changed lines of the two commits.
actuals:
  tokens: 3357
  tasks: 2
  commits: 2
plan_head_before: cada9492097021cbc6a4e4f37d2ba3e71e27a565
plan_head_after: 3c6c085116a358e0b2a5cba01eb80ab4d078f1b7

tech-stack:
  added: []
  patterns:
    - "A recording has its own constants for seed and parts from the first day, written out beside those of the live test"

key-files:
  created: []
  modified:
    - src/harness/full-table-game.ts
    - src/harness/full-table-game.test.ts
    - src/harness/replay-scenarios.ts
    - src/harness/replay-scenarios.test.ts
    - src/harness/replay-record.ts
    - src/harness/replay-record.test.ts
    - src/harness/replays.record.ts

key-decisions:
  - "timeOuts is no part of the full-table game: no seed from 1 to 2000 had a time-out beside all the others; the unit and table tests of the missions cover it"
  - "The proof game is seed 1402 with 7,761 steps, the shortest of 18 games with all 18 parts"

patterns-established:
  - "A later whole game gets a scenario in a list of its own and an open set; the closed lists stay as they are"

# The plan's requirements stay open until 10-14.
requirements-completed: []

coverage:
  - id: D1
    description: "A whole game with a mission completed, one failed, a rank-up and a multiplied bonus is the same on every step at 60, 120 and 144 Hz"
    requirement: MISS-01
    verification:
      - kind: integration
        ref: "src/harness/full-table-game.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A game without one of the parts fails and names what is missing"
    verification:
      - kind: integration
        ref: "src/harness/full-table-game.test.ts, the two controls with the seeds 519 and 1412"
        status: pass
    human_judgment: false
  - id: D3
    description: "The recorder knows the open set v1.1-missions and refuses both closed sets"
    verification:
      - kind: unit
        ref: "src/harness/replay-record.test.ts#the recording sets"
        status: pass
      - kind: other
        ref: "Trial run of npm run record:replays outside the repo"
        status: pass
    human_judgment: false
  - id: D4
    description: "Both closed sets are unchanged and still replayed bit for bit"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts, src/harness/replay-targets.test.ts"
        status: pass
    human_judgment: false

duration: 31min
completed: 2026-12-25
status: complete
---

# Phase 10 Plan 10: A Whole Game With Missions, and an Open Set for It Summary

**Seed 1402 plays a whole game with a mission completed, three failed, a rank-up and two multiplied tallies, the same on all 7,761 steps at three render rates. The recorder has an open set `v1.1-missions` for it, which was tried outside the repo and not recorded.**

## Performance

- **Duration:** about 31 min, 14 of them for the seed search
- **Completed:** 2026-12-25
- **Tasks:** 2 of 2
- **Files modified:** 7

## Task Commits

1. **Task 1: the whole game** - `39a6358` (test)
2. **Task 2: the scenario and the open set** - `3c6c085` (feat)

## The seed

All seeds from 1 to 2000 were played at 60 Hz, in ten processes side by side (827 s).

| Games | Of 2000 |
|---|---|
| All 19 parts, `timeOuts` included | 0 |
| All 18 parts without `timeOuts` | 18 (0.9%) |
| The four things of D-36 | 801 |
| Not finished within the 20,000 steps that `drive()` allows, so not counted in any row above | 30 |

- **`timeOuts` left the list**, as the plan provides for. A time-out happened in 47 games, in none of them beside all the other parts. `missions.test.ts` and `missions.table.test.ts` cover it.
- **Seed 1402, 7,761 steps**, is the shortest. The next ones are 287 (8,662) and 1589 (10,218). The 30 unfinished games are all longer than 20,000 steps, so none of them can be shorter.
- `V11_TARGETS_SEED` stays 287.

```
[activity] full-table ball=0.1 seed=1402: drops=5 clears=1 raises=1 sweeps=1 turnsUnlit=1 turnsLit=12 orbitsLeft=1 orbitsRight=1 catches=5 ejects=5 saves=1 tiltsWithHeldBall=1 missionsStarted=4 missionsCompleted=1 missionsFailed=3 rankUps=1 multipliedTallies=2 longHolds=4
```

## Controls, each seen to fail

- **Before the new seed was set**, seed 287 failed: `full-table: "timeOuts" is 0, so this run proves nothing`.
- **`SEED_WITHOUT_CLEAR`** (519) still holds, with the same message: `no clears, raises`.
- **`SEED_WITHOUT_COMPLETION`** (1412) is new: `no missionsCompleted, rankUps, multipliedTallies`.
- **`mission-game` with the mission rules off**, changed for one run: it throws and names the six mission parts.
- **`v1.1-missions` closed**, changed for one run: two tests fail, one with `missing mission-game.txt`.

## The trial run

On `3c6c085`, into a folder outside the repo:

- First run, exit 0: wrote `mission-game.txt` (7,761 rows, 900 KB) and `approved-table.jsonl`.
- Second run, exit 0: `kept mission-game, the same as a fresh run` and `kept approved-table, the same as today's`. Both files had the same checksums as before.
- The header names `playedBalls=0.1` and `commit=3c6c085116a358e0b2a5cba01eb80ab4d078f1b7`.
- `v1.1` and `v1.1-targets` were refused: `is closed, nothing is written there any more. Open sets: v1.1-missions`.

The verify command of the plan gave `trial exit 0, files 2, closed set exit 1, repo unchanged`.

## Verification

| Check | Result |
|---|---|
| The four test files of task 1 | exit 0, 64 tests, both closed sets replayed |
| `npm run check`, alone, on `3c6c085` | exit 0: typecheck, lint, format, soak (353 s), test (117 s) |
| Closed recordings | none changed, none edited in history |
| `src/harness/recordings` | `v1.0`, `v1.1`, `v1.1-targets`, as before |
| `package.json`, `package-lock.json` | unchanged |

## Deviations from Plan

No bug had to be fixed. Small differences:

- **A second control seed** (1412). The plan asks for a game without a completed mission that fails by name, and 519 has one.
- **The header paragraph on the third list of parts** came with task 2, because `V11_MISSIONS_PARTS` came with it.
- **`replay-targets.test.ts` was not edited.** It looks scenarios up in the two older lists, and its set names none of the new ones.

## What was not checked

- Which parts the 30 unfinished games have.
- The game at 0.09 and 0.12 m. The seeds hold for the ball of 0.1 m only, and the tests skip themselves at another size.
- `npm run check -- --build` and `--sizes` were not run.

## Known Stubs

None.

## Issues Encountered

None.

## User Setup Required

None.

## Next Phase Readiness

Ready for 10-11. For 10-14, after the user's approval:

- `REPLAY_SET=v1.1-missions npm run record:replays` on a committed tree records the set.
- If the rules are tuned again before that, `mission-game` may throw because a part is missing. Then both seeds, `FULL_TABLE_SEED` and `V11_MISSIONS_SEED`, have to be searched again. The search file was temporary and is deleted.
- The commit that stores the set also closes it, adds its replay test, and changes the test "v1.1-missions is the one open set" in `replay-record.test.ts`.

## Self-Check: PASSED

The seven files exist, both commits are in the history, the three seeds stand in the code, the new list and set are where the plan wants them, `recordings/v1.1-missions` and the search file do not exist, and `src` is the one that the full check ran on.
