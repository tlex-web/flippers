---
phase: 11-lock-multiball-jackpot
plan: 04
subsystem: rules
tags: [multiball, per-ball-state, spinner, launch, drop-bank, sweep]

requires:
  - phase: 11-lock-multiball-jackpot (11-03)
    provides: "PerBall, NO_BALL and the ball in every hit and switch"
provides:
  - "Spinner.cross(speed): boolean, whether the pass was fast enough to turn the plate"
  - "SpinnerRule.keptBy and TableTargets.settleKeptTurns(as, ballId): kept turns wait for the launch of one ball"
  - "TableTargets.launching as a PerBall"
  - "DropBank.newShot(ballId), getShot(ballId), drop(index, ballId, shot), keep(balls) and forgetShots()"
affects: [11-05, 11-06, 11-07, 11-12, Phase 12]

# chars/4 over the diff of the three commits (53,626 characters).
actuals:
  tokens: 13406
  tasks: 2
  commits: 3
plan_head_before: d0d4b6890bce5e9c7fbe60d016453728d103c9b6
plan_head_after: be8c09e0944f2fa1220e79d530f01103d5133ae6

tech-stack:
  added: []
  patterns:
    - "A test of a sweep makes all its hits with one ball that is on the table"

key-files:
  created: []
  modified:
    - src/game/table-targets.ts
    - src/game/spinner.ts
    - src/game/drop-bank.ts
    - src/game/table-targets.test.ts
    - src/game/spinner.test.ts
    - src/game/drop-bank.test.ts
    - src/game/drop-bank.table.test.ts
    - src/sandbox/cue-pipeline.test.ts
    - src/sandbox/presentation.determinism.test.ts

key-decisions:
  - "Kept spinner turns name the ball they wait for (keptBy); a crossing of a ball in play is paid at once and leaves them alone, and a second launch over the line replaces the first"
  - "DropBank throws for a ball beyond its four records, before it changes anything, as PerBall does"

patterns-established:
  - "A hit of a ball that is not on the table is paid, but starts no chain that outlives its step"

# MBALL-05 stays open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "A pass too slow to turn the plate no longer decides who gets the turns that are left (R2-IN-01 of Phase 9)"
    requirement: MBALL-05
    verification:
      - kind: unit
        ref: "src/game/table-targets.test.ts#a pass too slow to turn the plate does not bring the pay back"
        status: pass
      - kind: unit
        ref: "src/game/spinner.test.ts#Spinner: what cross() says of a pass (R2-IN-01, 11 D-31)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Spinner turns are kept back only for the ball that is being launched, and a launch cannot touch the points of the other ball"
    requirement: MBALL-05
    verification:
      - kind: unit
        ref: "src/game/table-targets.test.ts#two balls, each with a launch of its own (11 D-31)"
        status: pass
      - kind: integration
        ref: "src/game/table-targets.test.ts#in a real game: the ball in play turns the plate while a second one lies on the plunger"
        status: pass
    human_judgment: false
  - id: D3
    description: "A sweep belongs to one ball: one target from each of two balls is none, and a bat touch ends only the sweep of its own ball"
    requirement: MBALL-05
    verification:
      - kind: unit
        ref: "src/game/table-targets.test.ts#two balls, each with a sweep of its own (11 D-31)"
        status: pass
      - kind: unit
        ref: "src/game/drop-bank.test.ts#DropBank: a sweep belongs to the ball that made it (11 D-31)"
        status: pass
      - kind: integration
        ref: "src/game/drop-bank.table.test.ts#three balls that drop a target each in the same few steps make no sweep (11 D-31)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Games with one ball are equal bit for bit in all three closed sets"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts (32 replays, 42,110 rows), replay-targets.test.ts (17, 43,237), replay-missions.test.ts (3, 23,283)"
        status: pass
    human_judgment: false

duration: 41 min
completed: 2026-12-26
status: complete
---

# Phase 11 Plan 04: Launches, Spinner Turns and Sweeps per Ball Summary

**Launch, kept spinner turns and target sweep belong to one ball each, and a pass too slow to turn the plate no longer takes the turns that are left. With one ball nothing changes: all three closed recording sets are equal bit for bit**

## Performance

- **Duration:** 41 min, about 12 of them waiting for a quiet computer
- **Started:** 2026-12-26T21:31:35Z
- **Completed:** 2026-12-26T22:13:16Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- The open row of Phase 9 (R2-IN-01) is closed, with its failing test in the suite word for word.
- While one ball is launched, the spinner turns of the other are paid at once. A ball in the chute loses its own kept turns and its own bat touch, never those of the other.
- Two or three targets are a sweep only if one ball dropped them with one shot. A bat touch of one ball leaves the sweep of the other alone.
- Rows R5, R6 and R8 of 11-RESEARCH.md, question 3, are settled.

## Task Commits

1. **Task 1: Tracer. One ball is launched over the spinner while the other one turns it**
   - `6807033` (fix): the slow pass
   - `7fb995b` (refactor): a launch belongs to a ball
2. **Task 2: A sweep belongs to the ball that made it** - `be8c09e` (refactor)

The tracer's command was run again on `7fb995b` before task 2 began, and passed.

## Red runs

Checker verdict for all three records: `RED_EVIDENCE_OK`.

The test of the ledger, before the fix:

```
a pass too slow to turn the plate does not bring the pay back
AssertionError: expected [ [ 'award', 100 ], …(23) ] to deeply equal []
```

The 24 entries are 8 turns of 100 points, each with its switch and its spin. That is the number in the ledger of Phase 9.

| Part | Test | Expected | On the old code |
|------|------|----------|-----------------|
| Launch | real game: A turns the plate beside the chute wall, B lies on the plunger | 200 points for 2 turns | 0 |
| Launch | B passes while turns of A are kept | 6 paid, 1 kept | 7 paid |
| Launch | B lies in the chute while turns of A are kept | 2 paid | 0 |
| Sweep | A, a bat touches B, A within 60 steps | 1,500 + 1,500 + 5,000 | 1,500 + 1,500 |
| Sweep | A drops one, B drops one | 1,500 + 1,500 | 5,000 too many |

- **Meaning of the red runs:** in the launch rows the one launch of the table caught both balls. In the sweep rows the one number of the shot did.
- 8 of 8 new launch tests and 6 of 6 new sweep tests at the table failed on the old code.
- The first version of the first launch test passed on the old code, because its ball was already clear of the chute wall. The test now lets the ball cross close to the wall, where the old code took its points.

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1 on the code of `6807033` | 37 files, 1,406 tests passed |
| The same on `7fb995b` | 37 files, 1,414 tests passed |
| Command of task 2 on `be8c09e`, with `replay-v11` added | 7 files, 316 tests passed |
| `npx tsc --noEmit`, `eslint .`, `prettier --check .` | exit 0 |
| `npm test` on the code of `be8c09e` | exit 0, 114 files, 3,617 tests passed |
| Recordings | `changed: none, edited in history: none` |

The plan asks for the short checks only, so `npm run check` was not run and the soak is open. It is the first step of 11-06.

## Files Created/Modified

- `src/game/spinner.ts` - `cross()` returns a boolean
- `src/game/table-targets.ts` - `launching` per ball, `keptBy`, `claimTurns()`, and the ball with each shot and drop
- `src/game/drop-bank.ts` - one record of shot and chain for each ball
- the four test files beside them
- `src/sandbox/cue-pipeline.test.ts`, `src/sandbox/presentation.determinism.test.ts` - see Deviations

## Decisions Made

- **A serve calls `forgetShots()`.** The plan says that a serve forgets all records but names no method for it.
- **A fifth ball throws in `drop()` before the target falls**, so nothing is left half done. `NO_BALL` pays its target and is part of no sweep.
- **Two sweeps at the same time are tested on a bank of four targets.** With the three of the table this cannot happen: the bank rises after 90 steps, and a chain ends after 60.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Five tests in two files made a sweep with a ball that is not on the table, or with several balls**
- **Found during:** Task 2, in a run of the whole unit suite that the plan does not ask for
- **Issue:** in `cue-pipeline.test.ts` (s) the hits came from ball 999. In `presentation.determinism.test.ts` each target was dropped by a new ball. Under the new rule neither is a sweep. The commands of the plan do not run these files.
- **Fix:** the ball in play makes the hits in the first file. In the second, one ball is thrown at all three targets and is held in between. No expected value was changed.
- **Files modified:** src/sandbox/cue-pipeline.test.ts, src/sandbox/presentation.determinism.test.ts
- **Verification:** both files pass, and so does the whole suite
- **Committed in:** be8c09e

---

**Total deviations:** 1 auto-fixed (1 bug), in tests alone
**Impact on plan:** two more test files. No change in what was built.

Details of the process:

- **The tests of a sweep in `table-targets.test.ts` have a ball on the table now.** Their rig had none, and a ball that is gone has no chain. Their expected values are the same.
- **The commit message of `be8c09e` speaks of three sound tests.** It is five tests.
- **The red evidence is in JUnit format**, because the checker cannot read the TAP report of a value with several lines.
- **One commit per change** and none for a red run, as the brief asks. The commits are on `master`, and nothing was pushed.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## Issues Encountered

Another project loaded the computer. The first run of the command of task 1 started after 8 minutes without a quiet moment, and it passed. No test hit a time limit in this plan.

## Known Stubs

None.

## Next Phase Readiness

- Ready for 11-05. The second ball must not come through `onServe()`: that still ends the pay of a turning plate, drops kept turns, forgets every shot and raises the bank.
- A sweep in a test needs one ball that is on the table for all its hits. `madeUpHit()` without an id comes from ball 999, which never makes one across two steps.
- `composeGame()` and the session did not change.

## Self-Check: PASSED

All 9 files are there, and the commits `6807033`, `7fb995b` and `be8c09e` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-26*
