---
phase: 08-smaller-ball-table-refit
plan: 01
subsystem: testing
tags: [soak, flip-04, flippers, gates, determinism]

requires:
  - phase: 07-06
    provides: "[activity] lines, swept cases and the 90% floors of three gates"
  - phase: 07-08
    provides: The FLIP-04 gate in the open proof box, with batFirst
provides:
  - SoakConfig.driveBothBats, an opt-in driver that turns the bat around from its position
  - DRIVER_LIMIT_TOLERANCE (0.06 rad)
  - SoakActivity.sweptByBat, printed as sweptBat0 and sweptBat1
  - Four soak gates that sweep both bats, each with a 90% floor on swept cases
affects: [08-04 bat in full sweep, 08-06 hidden world step, 08 ball sizes]

actuals:
  tokens: 7703
  tasks: 2
  commits: 3
plan_head_before: 53cefa46063acd2e31a5cbc5ef0204bdc5929886
plan_head_after: e61c3b9ae10e50cd33c9dd7cf5a6a199a6d08032

tech-stack:
  added: []
  patterns:
    - "A soak option that changes motor commands or launches is opt-in, because the soak-cases recording runs through runSoak"
    - "A case picks its bat from the lowest bit of its seed, so no random draw moves"

key-files:
  created: []
  modified:
    - src/harness/soak.ts
    - src/harness/soak.test.ts
    - src/harness/activity.test.ts
    - src/harness/table-soak.gate.test.ts
    - src/harness/soak.gate.test.ts
    - src/harness/reactive-table-soak.gate.test.ts
    - src/harness/flipper-tunnel.gate.test.ts
    - src/harness/containment.ts
    - src/control/plunger-controller.ts

key-decisions:
  - "All four soak gates drive and aim at both bats through the opt-in SoakConfig.driveBothBats; a soak without it plays exactly as before"
  - "The soak driver turns a bat around within 0.06 rad of a limit, because a bat pressed on its rest limit settles 0.035 rad short of it"
  - "The FLIP-04 gate requires swept cases in 90% of its cases, like the other three"

patterns-established:
  - "Drive a bat from its position, not from the motion it was last seen making"

# Copied from the plan's requirements field. BALL-05 itself stays open until its other plans finish.
requirements-completed: [BALL-05]

coverage:
  - id: D1
    description: "In all four soak gates the driven bat sweeps in at least 90% of the cases (measured: 210 of 210 in each)"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "npm run soak (sweptCases floor of 189 in each gate)"
        status: pass
      - kind: other
        ref: "Mutation DRIVER_LIMIT_TOLERANCE = 0.02: two gates and two unit tests fail"
        status: pass
    human_judgment: false
  - id: D2
    description: "Both bats are driven and aimed at, and a gate fails when one of them never sweeps"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "npm run soak (sweptBat0 and sweptBat1 required by reportActivity)"
        status: pass
      - kind: unit
        ref: "src/harness/soak.test.ts#sweeps the driven bat in every case, and both bats take a turn"
        status: pass
    human_judgment: false
  - id: D3
    description: "A bat whose first command is a return to the rest limit it is already at still sweeps"
    requirement: "BALL-05"
    verification:
      - kind: unit
        ref: "src/harness/soak.test.ts#sweeps a bat whose first command is a return to the rest limit it is already at"
        status: pass
    human_judgment: false
  - id: D4
    description: "A soak that does not ask for the new driver plays as before"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "src/harness/replay-v1.test.ts (24 tests, soak-cases included, 0 skipped)"
        status: pass
    human_judgment: false

duration: 12min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 01: Soak Gates Drive Both Bats Summary

**An opt-in soak driver reads the bat's position and picks the bat from the case seed. All four gates now sweep a bat in 210 of 210 cases, about half of them the right bat, and no ball escapes.**

## Performance

- **Duration:** 12 min
- **Started:** 2026-12-23T14:32:49Z
- **Completed:** 2026-12-23T14:45:00Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- FLIP-04 went from 160 to 210 swept cases of 210, and its floor from 70% to 90%.
- The right bat is driven and aimed at in about half the cases of every gate. Before, no gate ever drove it.
- All nine v1.0 recordings still match bit for bit, because the new driver is opt-in.

## Measurements

`npm run soak` at 0.2 m, on the last code commit:

```
[activity] soak ball=0.2 speed=60 seed=24301 cases=210: flips=13766 sweptCases=210 sweptBat0=112 sweptBat1=98 wall=38251 flipper=25036 flipper1=19213 flipper0=5823
[activity] flipper-tunnel ball=0.2 speed=105 seed=24301 cases=210: flips=13666 sweptCases=210 sweptBat0=112 sweptBat1=98 flipper=21561 flipper0=11034 wall=58002 flipper1=10527 batFirst=210
[activity] table-soak ball=0.2 speed=60 seed=24301 cases=210: flips=14019 sweptCases=210 sweptBat0=112 sweptBat1=98 wall=27699 chute=3749 rollover=47 slingshot=1921 flipper=3474 flipper0=1790 post=145 drain=120 flipper1=1684 bumper=2131 lane=213
[activity] reactive-table-soak ball=0.2 speed=60 seed=6221060 cases=210: flips=13977 sweptCases=210 sweptBat0=103 sweptBat1=107 bumper=994 wall=18064 lane=256 slingshot=1406 flipper=5198 flipper0=2860 flipper1=2338 post=134 drain=30 chute=2852 rollover=62 kicks=849 bumperKicks=515 slingKicks=214 postKicks=123
```

The flips and swept cases equal the planner's numbers in all four gates.

| Gate | Before (53cefa4): flips, swept | After: flips, swept | With tolerance 0.02: flips, swept | Gate at 0.02 |
|---|---|---|---|---|
| soak | 14,725, 207 | 13,766, 210 | 278, 140 | fails |
| flipper-tunnel | 10,465, 160 | 13,666, 210 | 219, 107 | fails |
| table-soak | 14,795, 210 | 14,019, 210 | 396, 197 | **passes** |
| reactive-table-soak | 14,775, 210 | 13,977, 210 | 397, 191 | **passes** |

The line task 1 asks for, table gate with `DRIVER_LIMIT_TOLERANCE` at 0.02 (undone):

```
[activity] table-soak ball=0.2 speed=60 seed=24301 cases=210: flips=396 sweptCases=197 sweptBat0=106 sweptBat1=91 wall=27734 chute=2380 rollover=46 slingshot=1087 flipper=4503 flipper0=2060 post=168 drain=152 flipper1=2443 bumper=1839 lane=134
```

Other numbers measured here:

- The FLIP-04 gate still passes with sub-stepping off when both bats are driven, so its header still holds. 08-04 owns that control.
- The first FLIP-04 hit comes on step 2 in 203 cases and on step 1 in 7, all on the right bat. The construction motor lifts the right bat and lowers the left one during the first step.
- Blending speeds instead of impulses rounds differently on 32 of the 81 charge steps, as handed over.

## Task Commits

1. **Task 1: One gate drives both bats all the way** - `8fd9ddf` (test)
2. **Task 2: The other three gates, the 90% floor** - `609f343` (test)
3. **Task 2: The two outdated comments** - `e61c3b9` (docs)

## Files Created/Modified

- `src/harness/soak.ts` - `driveBothBats`, the position driver, the bat choice, swept cases per bat
- `src/harness/soak.test.ts` - two tests for the new driver
- `src/harness/activity.test.ts` - the empty run's expected activity has the new field
- `src/harness/*.gate.test.ts` (4) - the option, the two required counts, corrected headers
- `src/harness/containment.ts`, `src/control/plunger-controller.ts` - comments only

## Decisions Made

None beyond the plan.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `activity.test.ts` compares the whole activity object**
- **Found during:** Task 1
- **Issue:** The test expects an empty run's `activity` to equal three fields exactly, so the new per-bat field breaks it. The file was not in the plan's list.
- **Fix:** Added `sweptByBat: [0, 0]` to the expected object.
- **Files modified:** src/harness/activity.test.ts
- **Verification:** 12 tests pass
- **Committed in:** 8fd9ddf

**2. [Rule 1 - Bug] Two comments would have become wrong with the right bat driven**
- **Found during:** Task 2
- **Issue:** The FLIP-04 header said that the first hit always comes on the second step, and that the thin wall covers most of "the bat". It covers the left one, and 7 right-bat cases hit on step 1.
- **Fix:** Corrected both, and the matching line in the docs of `flipperNegativeControl`.
- **Files modified:** src/harness/flipper-tunnel.gate.test.ts, src/harness/soak.ts
- **Committed in:** 609f343

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug)
**Impact on plan:** Small. No behavior outside the plan changed.

## Issues Encountered

- **The 90% floor does not notice a bat that stops after one sweep on the real table.** With the tolerance at 0.02, both table gates pass at 197 and 191 swept cases, although flips fall from about 14,000 to about 400. The mutation is still caught, by `soak` and `flipper-tunnel` and by both new tests in `soak.test.ts`. A floor on flips per case would close it in the table gates too. The plan did not ask for one, so none was added.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 08-06 can remove the hidden world step without falling below a swept-case floor, by the planner's measurement (209 of 210 or better). That was not measured again here.
- 08-04 still owns the bat in full sweep at the first hit.
- The driver and comment entries in 07 `deferred-items.md` are fixed but still say `status: open`. 08-18 closes that ledger.
- The full `npm run check` was not run. The plan leaves it to 08-06.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*

## Self-Check: PASSED
