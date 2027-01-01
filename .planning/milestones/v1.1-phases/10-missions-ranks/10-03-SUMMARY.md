---
phase: 10-missions-ranks
plan: 03
subsystem: game-rules
tags: [missions, clock, grace, saucer, hold, endings, table-test]

requires:
  - phase: 10-missions-ranks (10-01)
    provides: "GameSession.isMissionClockRunning() and isBallHeld(), HoldRules, the switch missionRules"
  - phase: 10-missions-ranks (10-02)
    provides: "Missions with queue, progress and completion; fail() as the one way to fail a mission"
provides:
  - "The clock of a mission: 4,800 counted steps, then 240 of hidden grace, then failed"
  - "Missions: tick(clockRuns), getStepsLeft(), getSecondsLeft(), isInGrace(), getTimeOutCount(), getTimeOutAge(), getHoldSteps()"
  - "Saucer.extendHold() and HoldRules.getHoldSteps(): 180 steps for a catch that starts a mission, 120 for any other"
  - "A table of 80 rows in the real game: every mission to every ending, with three controls"
affects: [10-04, 10-05, 10-06, Phase 11, Phase 12]

# chars/4 over the changed lines of the three task commits.
actuals:
  tokens: 17253
  tasks: 3
  commits: 3
plan_head_before: c06ea4d083a3ec2784733e01df537f296d9556d4
plan_head_after: 7b6d012502815fb053644ed69558f52ad3fc384e

tech-stack:
  added: []
  patterns:
    - "Clock and grace are one countdown; what is shown is derived from it"
    - "Every ending goes through one function that does nothing without a running mission"
    - "The step of a completing hit is found by playing the game once, then another ending is put on it"

key-files:
  created:
    - src/game/missions.table.test.ts
  modified:
    - src/game/missions.ts
    - src/game/missions.test.ts
    - src/game/tuning.ts
    - src/game/saucer.ts
    - src/game/saucer.test.ts
    - src/game/saucer.table.test.ts
    - src/game/table-targets.ts
    - src/game/table-targets.test.ts
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts
    - src/harness/full-table-game.test.ts
    - src/render/lamps.test.ts
    - src/sandbox/presentation.determinism.test.ts

key-decisions:
  - "The step on which the clock reaches 0 is the first of the 240 grace steps, so a mission has 5,039 counted steps in which a hit counts"
  - "Start and time-out ages end with the ball, the completion's age goes on into the next ball, and a tilt or game over ends all three"
  - "FULL_TABLE_SEED and SEED_WITHOUT_CLEAR stay: both games still do what their tests ask with the longer hold"

patterns-established:
  - "In a table test, spinner turns and orbits are made by a second ball outside the game, because no event on the bus names them"

# The plan's requirements stay open until 10-14.
requirements-completed: []

coverage:
  - id: D1
    description: "40 s from the eject, 2 s of grace, both sides of the last counted step, seconds rounded up in one function"
    requirement: MISS-04
    verification:
      - kind: unit
        ref: "src/game/missions.test.ts#Missions: the clock and the grace (10 D-10, D-12, MISS-04)"
        status: pass
      - kind: integration
        ref: "src/harness/compose-game.test.ts#composeGame: the session says when the clock of a mission runs (10 D-10, MISS-04)"
        status: pass
    human_judgment: false
  - id: D2
    description: "180 steps of hold for a mission start and 120 for every other catch; at most 485 steps from a tilt to the next serve"
    requirement: MISS-01
    verification:
      - kind: integration
        ref: "src/game/saucer.table.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every mission to every ending in the real game, two endings on one step, saves, and a clean second game"
    requirement: MISS-05
    verification:
      - kind: integration
        ref: "src/game/missions.table.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Approved play is unchanged, and the closed full-table recording needs the mission rules off"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts, src/harness/replay-targets.test.ts, src/harness/full-table-game.test.ts"
        status: pass
      - kind: other
        ref: "npm run check on 7b6d012 (exit 0)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Whether 1.5 s is long enough to read a mission's name, and 40 s fair"
    verification: []
    human_judgment: true
    rationale: "A matter of feel, for the first play session"

duration: 25min
completed: 2026-12-25
status: complete
---

# Phase 10 Plan 03: Clock, Hold and Every Ending Summary

**A mission now has 40 s from the eject and 2 s of hidden grace, the ball is held 1.5 s when one starts, and 80 rows in the real game show that every mission ends in every case and leaves nothing behind. The time is not shown yet; that is 10-05.**

## Performance

- **Duration:** about 25 min
- **Started:** 2026-12-25T03:48Z
- **Completed:** 2026-12-25T04:13Z
- **Tasks:** 3
- **Files:** 1 created, 13 modified

## Accomplishments

- The clock counts only the steps on which the session says it runs. It stands during the hold, on the plunger, and in the chute at a launch or after a save.
- A catch in the grace fails the old mission without counting a time-out, and starts the next one.
- `Saucer.extendHold()` changes one catch. A catch while a mission runs, a catch while tilted and any catch with the switch off still take 120 steps.
- From a tilt with a held ball to the next serve it takes at most 485 steps with the long hold and 425 with the old one. The limit is 1,200.
- The order of a step stands in the header of `missions.ts`.

## Task Commits

1. **Task 1: Tracer, forty seconds and the grace** - `ec49d82` (feat)
2. **Task 2: A hold of 180 steps when a mission starts** - `2e3a869` (feat)
3. **Task 3: Every mission to every ending** - `7b6d012` (test)

## Verification

| Command | Result |
|---|---|
| Task 1: `vitest run` on the four named files | exit 0, 143 tests; run again before the commit as the tracer gate, same result |
| Task 1: `npx tsc --noEmit` | exit 0 |
| Task 2: `vitest run` on the replays, `approved-table` and `src/game` | 24 files, 909 tests, none failed; replays 32 and 17 |
| Task 2: `vitest run` on `full-table-game`, `lamps`, `moving-parts` and `src/sandbox` | 15 files, 353 tests, none failed; the `[activity] full-table` line is there |
| Task 3: `vitest run` on the two missions files | exit 0, 233 tests, 80 table rows |
| Task 3: `npm run check` on `7b6d012` | exit 0; typecheck, lint, format, soak and test each exit 0 |
| Task 3: recordings changed or edited in history | exit 0, `changed: none, edited in history: none` |

The runs of Tasks 1 and 2 went through a filter that hides Vitest's own exit code. Their results are read from its summary lines. The full check on the last commit covers the same tests with its own exit code.

`src/table`, `package.json` and `package-lock.json` have no difference to the start of the plan.

### The 80 rows

| Ending | Places of the ball | Rows |
|---|---|---|
| Completion | held, play, grace | 12 |
| Time-out | grace | 4 |
| Drain | play, grace | 8 |
| Tilt | held, plunger, chute, play, grace | 20 |
| Give-up | held, chute, play, grace | 16 |
| Game over | held, plunger, chute, play, grace | 20 |

Each row is played twice: once with a catch after it, which starts the right mission, and once with a second game after it. The other places cannot happen, for example a drain of a held ball. Game over with the ball held, on the plunger or in the chute comes by a tilt on ball 3.

Beside the rows, for each mission: time-out and drain on one step, completion and drain on one step, completion and tilt on one step, and a save by the post and by the plunger.

### Seeds

| Test | Old | New | Seeds tried | Why |
|---|---|---|---|---|
| `lamps.test.ts`, the arrows in seeded games | 1 and 2 | 2 and 3 | 1 to 12 | With the longer hold game 1 has one unpaid pass, and the test asks for more than one. 3 is the first free seed that has everything; all games have 24,000 steps |
| `full-table-game.test.ts`, `FULL_TABLE_SEED` | 287 | 287 | none | The game is another one now, but every part still happens |
| the same, `SEED_WITHOUT_CLEAR` | 519 | 519 | none | Still no cleared bank |

`V11_TARGETS_SEED` and `V11_TARGETS_PARTS` are unchanged. The only `missionRules: false` added is for the old rows of the saucer table.

### Controls, each seen to fail

The tests of Tasks 1 and 2 ran before their code: 25 and 79 failed. The table of Task 3 was written after the rules it tests, so its proof is the second half of this list.

| Change, taken back afterwards | What failed |
|---|---|
| The time-out one step late | 11 tests, "the step after the grace" among them |
| The grace one step late | 4 tests |
| The clock ignores its argument | 3 tests, the hold in the real game among them |
| A catch in the grace is a plain one | 2 tests |
| The clock follows `isLive()` | 2 tests; in the table 76 |
| A lost ball does not fail the mission | 34 of 184 in the table |
| A tilt does not fail it | 76 |
| `fail()` without the check for a running mission | 183 |
| The countdown is kept after the end | 117 |
| A new game keeps the queue / the completed missions | 77 / 63 |
| Game over keeps the ages | 27 |

These stay in the test files:

- Missions that hear a step's switches only after `session.service()` lose a completion on the step of the drain.
- A clock that does not ask the session loses 100 steps in a hold of 100.
- Missions that end on a re-serve lose 9 hits to a ball save.
- The closed `full-table` recording against the same game with the mission rules on: `holdLeft: recorded 120, now 180` at row 1958, the step of the first catch.

No fault in the rules was found by the table.

## Decisions Made

- Clock and grace are one countdown of 5,040. On the step where the clock reaches 0 the grace has 240 steps, that step included.
- The missions are built before the targets in `composeGame()`, because the targets ask them for the hold. Who hears a switch first has not changed.

## Deviations from Plan

### Small changes to what the plan describes

**1. [Rule 3 - Blocking] Hits on the spinner and the orbits come from a second ball, not from the event list**
- **Found during:** Task 3
- **Issue:** The plan asks for hits put into the event list of the world. The spinner and the orbit lines have no body, so no event names them.
- **Fix:** A ball that is not part of the game crosses the line for two steps and is removed.
- **Commit:** `7b6d012`

**2. The table serves on the real plunger, not above the cup.** The saves have to bring the ball back to the plunger, and there is one serve point. The test lifts the ball above the cup.

**3. Missions before the one of a row are completed by the rule hook,** so that each mission can be the one that runs. The ending itself always comes through the table or the clock.

**4. `src/harness/full-table-game.ts` is unchanged,** because its seed still holds.

**5. Tests that relied on 120 steps:** `table-targets.test.ts` (4 tests) and `presentation.determinism.test.ts` (1 test) now expect 180 for the first catch of a game. In the ball-save rows of the saucer table the test holds the ball from step 125 after the eject on, because the center post would spend the save there. The old rows end before that.

**Process:** the commits are on `master`, as the brief for this phase says. Nothing was pushed. `requirements-completed` is empty because every requirement stays open until 10-14.

## Issues Encountered

A first run of the full check printed the exit code of `tail` and not its own. It was run again on the last commit with its own code, which is 0.

## Known Stubs

None. Two things are open on purpose:

- Nothing shows or sounds the time, the grace or a time-out. HUD and sounds come in later plans, and until then a mission that runs out vanishes from the side panel without a word.
- `MISSION_LAST_SECONDS` is read only by a test so far.

## Not Checked

- Nothing was played in a browser. How 1.5 s and 40 s feel is for the first play session.
- `npm run check` ran without `--build` and `--sizes`.
- In the table the test holds the ball still and makes the hits itself. No mission was completed by a ball that was really aimed; the shots are for the probe of a later plan.

## Next Phase Readiness

Ready for 10-04. All rules but the bonus are there. The bonus can read the rank before `onBallLost()`, as the research says.

## Self-Check: PASSED

All 14 files and the three commits exist, and `7b6d012` is the commit that the last `npm run check` ran on.
