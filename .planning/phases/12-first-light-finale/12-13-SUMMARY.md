---
phase: 12-first-light-finale
plan: 13
subsystem: testing
tags: [first-light, replay, recording-set, seed-search, determinism]

requires:
  - phase: 12-first-light-finale (12-12)
    provides: "First Light on by default, and the aiming player whose hand is copied"
  - phase: 12-first-light-finale (12-04)
    provides: "finaleRules: false by name in the four closed sets"
provides:
  - "src/harness/first-light-game.ts: one whole seeded game with First Light, its parts and its columns"
  - "FIRST_LIGHT_SCENARIOS and the open, empty set v1.1-first-light"
  - "drive() with an optional limit of steps"
  - "search-first-light-seed.mjs, with a time limit"
affects: [12-15, 12-16, 12-18, 12-19, recordings]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 100000
  tasks: 3
  commits: 3
plan_head_before: 18c95b5245c58aee2a9ad1b07f464a4ee1a81d5f
plan_head_after: ee46d882c22fb370c94db94173d5ed61ebaf7154

tech-stack:
  added: []
  patterns:
    - "A recorded hand is a copy with constants of its own, proven once against its origin and then left alone"
    - "A seed search with a time limit, which can go on where it ended"

key-files:
  created:
    - src/harness/first-light-game.ts
    - src/harness/first-light-game.test.ts
    - .planning/phases/12-first-light-finale/search-first-light-seed.mjs
  modified:
    - src/harness/replay-drive.ts
    - src/harness/replay-scenarios.ts
    - src/harness/replay-scenarios.test.ts
    - src/harness/replay-record.ts
    - src/harness/replay-record.test.ts
    - src/harness/replays.record.ts
    - scripts/check.mjs

key-decisions:
  - "The game to record is that of seed 370: 6% longer than the shortest one, 379, but all four main shots pay a jackpot in it"
  - "Hand launches and saved starts count only in First Light, because the game stands for that and not for Double Dawn"

patterns-established:
  - "V11_FIRST_LIGHT_OTHER_COUNTS holds what is counted and not asked for, so the activity line shows what the seed lacks"

requirements-completed: []

coverage:
  - id: D1
    description: "One whole game reaches Dawnwarden by its own play and has every part that D-37 asks for; without one of them it throws and names it"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/harness/first-light-game.test.ts#has every part: Dawnwarden, the start, jackpots, a saved ball, the end and a mission after it"
        status: pass
      - kind: integration
        ref: "src/harness/first-light-game.test.ts#gets to Dawnwarden by its own play: each promotion is earned on its step"
        status: pass
    human_judgment: false
  - id: D2
    description: "The game is equal bit for bit at 60, 120 and 144 Hz"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/harness/first-light-game.test.ts#is the same game at 120 and 144 Hz as at 60 Hz, on every step"
        status: pass
    human_judgment: false
  - id: D3
    description: "The set v1.1-first-light is open and empty, the four older sets are refused, and the recorder was tried outside of the repo"
    requirement: "FINAL-01"
    verification:
      - kind: unit
        ref: "src/harness/replay-record.test.ts#the recording sets"
        status: pass
      - kind: other
        ref: "REPLAY_SET=v1.1-first-light REPLAY_TRIAL_FOLDER=<outside> npm run record:replays, twice"
        status: pass
    human_judgment: false
  - id: D4
    description: "A replay may be longer than 20,000 steps when its game asks for it, and the closed sets replay as before"
    verification:
      - kind: unit
        ref: "src/harness/first-light-game.test.ts#the limit of drive()"
        status: pass
      - kind: integration
        ref: "src/harness/replay-v11.test.ts, replay-targets.test.ts, replay-missions.test.ts, replay-multiball.test.ts"
        status: pass
    human_judgment: false

duration: 28min
completed: 2026-12-31
status: complete
---

# Phase 12 Plan 13: The Game to Record Summary

**A whole seeded game with First Light in it (seed 370, 23,477 steps, all four main shots), equal at three frame rates, and an open, empty set that one command can record after the approval**

## Performance

- **Duration:** 28 min, ten of them for the search
- **Started:** 2026-12-31T08:35Z
- **Completed:** 2026-12-31T09:03Z (last check)
- **Tasks:** 3
- **Files:** 3 created, 7 modified

## Accomplishments

- The game for the recording of 12-19 exists. It earns its four promotions itself and throws when a part of D-37 is missing.
- The set `v1.1-first-light` is open and empty. The recorder was tried with it, outside of the repo.
- Nothing in `src/harness/recordings/` changed.

## The game

Seed 370, 60 Hz. The other two rates give the same 23,507 rows and the same counts.

| Part | Count | Part | Count |
|---|---|---|---|
| `topRanks` | 1 | `savedStarts` | 2 |
| `handLaunches` | 1 | `endsOnTime` | 1 |
| `firstLights` | 1 | `missionsAfter` | 1 |
| `leftOrbitJackpots` | 1 | `gamesOver` | 1 |
| `rightOrbitJackpots` | 2 | `doubleJackpots` | 0, not asked for |
| `targetJackpots` | 3 | `raisedCompletions` | 0, not asked for |
| `saucerJackpots` | 10 | `litLocks` | 0, not asked for |
| `mainShots` | 4 of 4 | | |

**Left out of the list**, because this game has none: two jackpots on one step, a mission completed at 100,000, and a lock that is lit during First Light. Rule tests cover them, this recording will not. All parts of D-37 are in the list.

### Proof of the copy

Done once by hand with 60 Hz, against `playMissionGame("aiming", seed)`. On every step the score, the rank, the number of balls, and id, place and speed of every ball were compared with `Object.is`.

| Seed | Steps compared | Cells | Different | Score |
|---|---|---|---|---|
| 379 | 22,218 | 217,364 | 0 | 2,645,500 |
| 370 | 23,477 | 237,641 | 0 | 2,958,000 |
| 354 | 24,191 | 225,748 | 0 | 2,502,400 |

### The search

`--minutes 10 --jobs 5`, seeds from 401 on, at most 22,500 steps, Dawnwarden by step 16,000. It ran for 604 s.

- 1,307 seeds were played, 401 to 1707 without a gap. 818 games ended in time and 489 were given up.
- **None had every part of D-37.** One had a First Light, seed 662 with 22,094 rows, and it starts no mission afterwards. It is now a control.
- So the choice was between the known ones. 379 is the shortest (22,218 steps) and its left orbit pays nothing. 370 is 6% longer and has all four main shots, so it was taken.
- A game between 22,500 and 23,477 steps would have been given up, so the search does not show that 370 is the shortest one with all four.

## The trial of the recorder

On `ee46d88`, with the final seed, into a folder outside of the repo. It is deleted.

```
== run 1
wrote C:\...\e13\trial/first-light-game.txt
wrote C:\...\e13\trial/approved-table.jsonl
      Tests  2 passed (2)
== run 2
kept first-light-game, the same as a fresh run
kept approved-table, the same as today's
      Tests  2 passed (2)
```

`first-light-game.txt` has 3,018,563 bytes, `approved-table.jsonl` 16,868. One run takes about 16 s. The same trial passed on `a3d00cd` with seed 379 (2,773,671 bytes).

## Controls

| Control | What it says |
|---|---|
| Seed 359, which gets to rank 4 | all parts but `gamesOver` are named, `mainShots (0 of 4, not 3)` among them |
| Seed 133 | `no leftOrbitJackpots, targetJackpots, mainShots (2 of 4, not 3)` |
| Seed 662 | `no missionsAfter` |
| Seed 370 with `finaleRules: false` | Dawnwarden is reached, then `no handLaunches, firstLights, ...` |
| A session that counts a ball too many | stops on step 0 |
| `drive()` without the argument, with 100, 30,000 and NaN | gives up after 20,000, 100, 30,000 and 0 steps |

No known game with a First Light has no saved start, so there is no control for that part alone. The plan asks for that one or for one with fewer than three main shots.

## Task Commits

1. **Task 1: The game, from the start key to game over (tracer)** - `d646b70` (test)
2. **Task 2: The fifth list and the open set** - `a3d00cd` (test)
3. **Task 3: The seed** - `ee46d88` (test)

The plan names one commit per task, so the failing tests are in the commit of the change. They were run first.

**RED, Task 1:** 4 tests failed, the named one with `expected "... 30000 fixed steps", received "... 20000 fixed steps"`. `RED_EVIDENCE_OK`. Assessment: `drive()` had no limit of its own yet, the planned gap, and the game could not end.
**RED, Task 2:** 3 tests of `replay-record.test.ts` failed, the named one because there were four sets and not five. `RED_EVIDENCE_OK` from the JUnit report; the TAP report of this file cannot be read by the check. Assessment: the planned gap.

**Tracer gate:** the verify command of Task 1 was run again after the commit and passed, before Task 2 began.

## Decisions Made

- Seed 370 instead of 379, see "The search".
- A second ball launched by the key and a saved ball that starts by itself count only in First Light. In a Double Dawn they would say nothing about the finale.
- `valuesRaised` reads `firstLight.didRaise()`. The missions show their own flag to nobody. In a second First Light it would go back to 0. The game has one.
- No column and no part for hits of two balls: `v1.1-multiball` has them.

## Deviations from Plan

None in what was asked. Notes:

- `drive()` stops at once for a limit that is no number. Without that, `NaN` would never end.
- The new test in `replay-scenarios.test.ts` that plays the game twice has a limit of 60 s, because 30 s could be short on a busy computer. No existing limit changed.
- The comment at `V11_FULL_TABLE_SPEC` in `src/table/spec.ts` names three sets that play on it. The file is not in this plan. 12-19 can add the fifth when it closes the set.

## Issues Encountered

None.

## Verification

- Task 1: `types 0, tests 0`, 39 tests in 3 files. Task 2: `types 0, tests 0`, 115 tests. Task 3: `types 0, tests 0`, 79 tests.
- `files of the new set: none, changed: none, edited in history: none`.
- The closed sets, on `ee46d88`: 42,110, 43,237, 23,283 and 38,118 rows, equal. Their tests have no change, and neither have `multiball-game.ts`, `mission-players.ts` and the packages.
- ESLint passes on `src/harness` and `scripts`, Prettier on the changed files.
- **Not run:** the full check, the soak gates and the build. The orchestrator runs them after this wave.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **12-19:** after the approval `REPLAY_SET=v1.1-first-light npm run record:replays` writes the two files. It needs a committed tree. The set has to be closed with the commit that stores them, and two tests of `replay-record.test.ts` say today that it is open.
- **12-16 and 12-18:** another value of the jackpot changes no ball, and the game keeps its seed. A change of a rule that moves a ball needs the test of the game first, and the search again when it fails. `--resume` with the old file counts only on the same code.
- FINAL-01 stays open until 12-19. Nothing was pushed.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-31*

## Self-Check: PASSED

The three commits are in the history, the ten files and this one exist, and the coverage block has no error (4 of 4 covered by passing checks).
