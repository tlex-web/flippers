---
phase: 08-smaller-ball-table-refit
plan: 06
subsystem: physics
tags: [planck, addball, ccd, sub-stepping, determinism, sling-pinch, tests]

requires:
  - phase: 08-04
    provides: Bat gates that sweep and see a ball come out on the other side
  - phase: 08-05
    provides: A green check at the end of wave 2
provides:
  - addBall without the hidden world step, in every world but the v1.0 replays
  - PlanckWorldOptions.primeStep and a primeStep option on playScriptedGame (temporary, deleted in 08-14)
  - A RangeError from addBall on a radius that is not a finite number above zero
  - A sub-step limit and cap that follow the smallest live ball
  - A no-sling control in sling-pinch and root-shot that keeps the slings as sensors
affects: [08-07 root-shot baseline, 08-09 refit, 08-13 replay retirement, 08-14 primeStep removal, phase 11 multiball]

actuals:
  tokens: 7086
  tasks: 3
  commits: 5
plan_head_before: edef40792e61aa99e61daf3f6280411bd7d23d48
plan_head_after: a84204e0733d81848bafa4436a5ccbab06feae73

tech-stack:
  added: []
  patterns:
    - "A control table keeps every element and turns the unwanted ones into sensors, so contacts are solved in the same order"
    - "A bit-exact path test throws when the two balls touch each other or a bat, because then the paths may differ for a real reason"

key-files:
  created: []
  modified:
    - src/physics/planck-world.ts
    - src/physics/substep.test.ts
    - src/physics/collision-event.test.ts
    - src/harness/sling-pinch.test.ts
    - src/harness/root-shot.test.ts
    - src/harness/replay-scenarios.ts
    - src/harness/scripted-game.ts
    - src/sandbox/main.ts

key-decisions:
  - "The hidden step is gone in every world but the replays; the fallback (skip it only while another ball is live) was not needed"
  - "Two balls that touch the same bat do change each other's path, because a bat is a moving body; that is real contact and not an effect of addBall"

patterns-established:
  - "An option kept only for the v1.0 recordings is marked TEMPORARY and has a control test that is deleted with it"

# Copied from the plan's requirements field. BALL-05 itself stays open: later plans of this phase declare it too.
requirements-completed: [BALL-05]

coverage:
  - id: D1
    description: "Adding a ball does not change another ball's path by a single bit"
    requirement: "BALL-05"
    verification:
      - kind: unit
        ref: "src/physics/collision-event.test.ts#another ball's path is the same to the last bit whether or not a second one is added"
        status: pass
      - kind: other
        ref: "Mutation: the same test fails on step 1 with primeStep on"
        status: pass
    human_judgment: false
  - id: D2
    description: "A fast ball does not pass a thin wall in the first steps after it is added, at 0.2, 0.12, 0.10 and 0.09 m"
    requirement: "BALL-05"
    verification:
      - kind: unit
        ref: "src/physics/collision-event.test.ts#no $radius m ball at 12 to 105 m/s passes the wall"
        status: pass
      - kind: other
        ref: "Mutation: with CCD off all four cases fail"
        status: pass
    human_judgment: false
  - id: D3
    description: "addBall refuses 0, -1, NaN and Infinity before an id is used or a body exists"
    requirement: "BALL-05"
    verification:
      - kind: unit
        ref: "src/physics/substep.test.ts#addBall refuses a radius of %s before anything is added"
        status: pass
    human_judgment: false
  - id: D4
    description: "Sub-steps are sized for the smallest live ball and go back when it is removed"
    requirement: "BALL-05"
    verification:
      - kind: unit
        ref: "src/physics/substep.test.ts#the count goes back when the small ball is removed"
        status: pass
    human_judgment: false
  - id: D5
    description: "sling-pinch compares two balls on the same path: worst ratio 1.000 on both bats, old sling still fails"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "src/harness/sling-pinch.test.ts (6 tests)"
        status: pass
    human_judgment: false
  - id: D6
    description: "The nine v1.0 recordings match bit for bit and none was edited"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "src/harness/replay-v1.test.ts (24 tests, 0 skipped)"
        status: pass
      - kind: other
        ref: "git log --diff-filter=MDR -- src/harness/recordings is empty"
        status: pass
    human_judgment: false
  - id: D7
    description: "The hidden step stays off outside the replay worlds"
    requirement: "BALL-05"
    verification: []
    human_judgment: true
    rationale: "The plan marks this prohibition as a judgment check. grep finds primeStep: true only in replay-scenarios.ts and in the control in collision-event.test.ts"

duration: 9min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 06: Hidden World Step Removed Summary

**Adding a ball no longer steps the whole world: another ball's path now stays the same to the last bit, and fast balls still stop at a thin wall on their first steps**

## Performance

- **Duration:** 9 min
- **Started:** 2026-12-23T15:17:21Z
- **Completed:** 2026-12-23T15:26Z
- **Tasks:** 3
- **Files modified:** 8

## Accomplishments
- `addBall` runs no hidden step in any game or test world. Only the v1.0 replays ask for it, through `primeStep`, plus one control test that shows what it did.
- `addBall` refuses a bad radius, and sub-steps follow the smallest live ball (07 IN-02).
- The no-sling control now compares the same shot. Its worst ratio is 1.000 on both bats, before and after the step went.
- `npm run check -- --build` was green before the first edit, so waves 1 and 2 hold together. It was green again on the code of the last commit.

## Measurements

Worst speed ratio against the no-sling control, limit 1.1:

| | Left bat | Right bat |
|---|---|---|
| Real table, with and without the hidden step | 1.000 | 1.000 |
| Old sling, with the hidden step | 2.433 | 2.642 |
| Old sling, without it | 2.433 | 2.212 |

The pre-trim sling in `root-shot` still fails: 61 own-sling failures with the step, 62 without.

The path test with `primeStep` on fails on the first step:

```
AssertionError: x, step 1 after addBall: expected 0.529825128256872 to be 0.5218727718949556 // Object.is equality
```

Fast balls at the proof box's thin wall, 30 per radius at 12, 40 and 105 m/s, 6 steps:

| Radius | Through, CCD on | Through, CCD off |
|---|---|---|
| 0.2 m | 0 | 9 |
| 0.12 m | 0 | 12 |
| 0.10 m | 0 | 13 |
| 0.09 m | 0 | 14 |

With the step off in the replays as well, `game`, `ball-search`, `proof-box-loop` and `proof-box-flippers` fail and the other five match. Those are the four the plan names.

The gates swept a bat in all 210 of 210 cases, in all seven soak entries. In the 0.2 m FLIP-04 entry, which 08-04 left close to its floor, first hits on a turning bat went from 76 to 87 (floor 73.5).

## When two balls do move each other

My first layout put the second ball 1 m above the first, and the path differed at step 105 without any hidden step. I checked seven layouts. In each one the path stays the same until the second ball touches the first one, or the bat the first one is touching. A bat is a moving body, so it passes the push on. The test now adds the second ball 1 m to the side, and throws if the two could move each other.

One more case, from reading the code and not measured: a ball smaller than those in play raises the sub-step count while a bat moves, and that can change the last bits of every path. All balls in the game have the same size.

## Task Commits

1. **Task 1: Tracer, the slings stay as sensors** - `34f31e3` (test)
2. **Task 2: addBall checks the radius, sub-steps follow the smallest ball** - `205c1bd` (test, RED), `f4765f0` (test, repaired RED), `32dc017` (fix, GREEN)
3. **Task 3: The hidden step is gone** - `a84204e` (fix)

## TDD evidence for Task 2

- **RED:** six cases failed on their planned assertion: `addBall` did not throw for the four bad radii, and the count was 2 instead of 3. The classifier accepted the refusal cases (`RED_EVIDENCE_OK`). It could not read the report of the whole file, because array diffs span several lines. I checked the two count cases by reading their output.
- **GREEN:** 100 of 100 tests in `src/physics` and `replay-v1` passed.
- **REFACTOR:** none.

## Files Created/Modified
- `src/physics/planck-world.ts` - radius check, `sizeSubSteps`, `primeStep`
- `src/physics/substep.test.ts` - seven new cases
- `src/physics/collision-event.test.ts` - the path test, its control, and the first-step wall test, in place of the priming case
- `src/harness/sling-pinch.test.ts`, `src/harness/root-shot.test.ts` - the sensor control
- `src/harness/replay-scenarios.ts`, `src/harness/scripted-game.ts` - `primeStep` for the replays
- `src/sandbox/main.ts` - one comment

## Decisions Made
The plan's own choices. The fallback for the hidden step was not needed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A new test expected a count on a rounding edge**
- **Found during:** Task 2
- **Issue:** I expected 5 sub-steps for a 0.05 m ball. The formula gives exactly 5 at 30 rad/s, and the live joint speed is slightly higher, so the engine uses 6.
- **Fix:** The test compares with a whole 0.05 m world instead. It still fails on the old code.
- **Files modified:** src/physics/substep.test.ts
- **Committed in:** f4765f0

**2. [Rule 1 - Bug] A comment in `main.ts` still described the priming step**
- **Found during:** Task 3
- **Fix:** Reworded. No code changed. The file was not in the plan's list.
- **Committed in:** a84204e

---

**Total deviations:** 2 auto-fixed (2 bugs)
**Impact on plan:** None on scope. There are five commits instead of three, because Task 2 follows RED and GREEN and its test was repaired once. The last one still holds only the removal of the step.

## Issues Encountered
None beyond the layout described above.

## User Setup Required
None.

## Next Phase Readiness
- 08-07 can write its baselines: the hidden step no longer mixes with the refit.
- 08-14 deletes `primeStep`, `primeBallCcd`, the `priming` flag, the option on `playScriptedGame`, and the control test named "with the hidden step of v1.0".
- The replays' soak worlds are built by `runSoak`, which has no `primeStep`. They match without it.

## Self-Check: PASSED

All eight files exist, all five commits are in the history of `master`, and every acceptance criterion was run and passes.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*
