---
phase: 08-smaller-ball-table-refit
plan: 05
subsystem: testing
tags: [geometry, traps, gap-table, table-spec, fixtures, tests]

requires:
  - phase: 08-03
    provides: SlingshotSpec, and a resolver that checks it
provides:
  - gapTable, which lists the smallest gap between any two solids for a table, bat pose and ball radius
  - restPoints, which lists every spot where a ball could stay on two solids, with the degrees it is held by
  - isAllowedRest, the two named kinds of spot where a ball may rest
  - segToSegDist and distToSegment, shared with table-world.test.ts
  - withV1LowerTable and withV1Slings, the v1.0 lower table and slings as data
  - The activity label table-gaps, required by npm run check
affects: [08-07 root-shot baseline, 08-08 trap sweep, 08-09 refit, 08-10 ball-search fixture, 08-15 guard removal]

actuals:
  tokens: 8978
  tasks: 2
  commits: 2
plan_head_before: e74d05650cfc444c4984142aff4662cf42fa7173
plan_head_after: fdd44771ba7f15e07ff99a548f98ca2e770d4c9c

tech-stack:
  added: []
  patterns:
    - "A geometry check takes the ball radius as an argument, so one test process judges every candidate size"
    - "A failing control is judged only on the elements its fixture freezes, so later tuning elsewhere cannot break it"

key-files:
  created:
    - src/harness/table-gaps.ts
    - src/harness/table-gaps.test.ts
    - src/harness/v1-layout.ts
  modified:
    - src/table/table-world.test.ts
    - scripts/check.mjs

key-decisions:
  - "A resting spot counts when a ball would roll off it by less than 12 degrees; it is allowed only below the drain line or between a raised bat and its funnel wall (0-120, 1-121)"
  - "v1-layout.ts replaces whole elements, and throws when the table lacks one, so a control cannot silently test the wrong table"

patterns-established:
  - "Whole-table geometry checks read resolve(table), the source of the colliders"

# Copied from the plan's requirements field. BALL-05 itself stays open: later plans of this phase declare it too.
requirements-completed: [BALL-05]

coverage:
  - id: D1
    description: "One test measures every gap between two solids with the bats at rest, raised and overshooting, and lists every spot on two solids where a ball could stay"
    requirement: "BALL-05"
    verification:
      - kind: unit
        ref: "src/harness/table-gaps.test.ts#has no gap a ball can wedge in, and no place where a ball stays"
        status: pass
    human_judgment: false
  - id: D2
    description: "The v1.0 hinge pockets are reported at 0.12, 0.10 and 0.09 m, and the funnel-to-trough gap at 0.12 m only"
    requirement: "BALL-05"
    verification:
      - kind: unit
        ref: "src/harness/table-gaps.test.ts#fails with a $radius m ball"
        status: pass
    human_judgment: false
  - id: D3
    description: "Exactly one ball width is forbidden, one ball width plus 0.05 m is open; equal gaps go by id; no pairs fails"
    requirement: "BALL-05"
    verification:
      - kind: unit
        ref: "src/harness/table-gaps.test.ts#gapTable"
        status: pass
    human_judgment: false
  - id: D4
    description: "The frozen lower table and slings equal the v1.0 table"
    requirement: "BALL-05"
    verification:
      - kind: unit
        ref: "src/harness/table-gaps.test.ts#is the v1.0 table, as long as the build still has it"
        status: pass
    human_judgment: false
  - id: D5
    description: "The tip gap is measured between the round tips and equals the gap table's value"
    requirement: "BALL-05"
    verification:
      - kind: unit
        ref: "src/table/table-world.test.ts#(b) rests the flippers at construction as a symmetric inverted-V wider than the ball"
        status: pass
    human_judgment: false
  - id: D6
    description: "Rest points are allowed by named kind, never by their coordinates"
    requirement: "BALL-05"
    verification: []
    human_judgment: true
    rationale: "The plan marks this prohibition as a judgment check: read isAllowedRest in src/harness/table-gaps.ts"

duration: 7min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 05: Gap Table and Resting Spots Summary

**A test now finds every gap and every resting spot on the table from the collider geometry, and it reports the v1.0 hinge pocket at 0.12, 0.10 and 0.09 m**

## Performance

- **Duration:** 7 min
- **Started:** 2026-12-23T15:08:18Z
- **Completed:** 2026-12-23T15:15Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments
- `gapTable` and `restPoints` judge any table at any ball radius, with the bats at rest, raised and overshooting. The test file runs in about 1 s.
- The v1.0 lower table is the failing control. Its hinge pockets are found within 0.001 m of the planned positions.
- `VITE_BALL_RADIUS_M=0.10` fails on today's table, as intended, until 08-09 refits it.
- The tip gap is 0.585 m. The old test counted the round tips twice and got 0.456 m.

## What the control prints

Bats at rest, the lines for the hinge pockets:

```
v1.0 hinge, ball 0.12, bats rest
  rest (0.695, 5.296) on 0-120, held by 18.3 deg
  rest (2.205, 5.296) on 1-121, held by 18.3 deg
v1.0 hinge, ball 0.1, bats rest
  rest (0.687, 5.321) on 0-120, held by 23.4 deg
  rest (2.213, 5.321) on 1-121, held by 23.4 deg
v1.0 hinge, ball 0.09, bats rest
  rest (0.682, 5.334) on 0-120, held by 26.8 deg
  rest (2.218, 5.334) on 1-121, held by 26.8 deg
```

At 0.12 m it also prints `120-130=0.251 forbidden, 121-131=0.251 forbidden`. At 0.2 m the table has the two known pockets, (0.731, 5.208) and its mirror, held by 5.0 degrees.

```
[activity] table-gaps/table ball=0.2: pairs=408 rests=30 forbidden=0 unexpected=2
[activity] table-gaps/v1-0.12 ball=0.12: rests=2 forbidden=6
[activity] table-gaps/v1-0.1 ball=0.1: rests=6 forbidden=0
[activity] table-gaps/v1-0.09 ball=0.09: rests=8 forbidden=0
```

## A second pocket the plan did not list

On the v1.0 table a small ball also fits through the gap between funnel and trough, and can lie behind the bat on the trough wall (elements 0 and 130, near (0.62, 5.52)):

| Ball | Bats at rest | Raised | Overshooting |
|---|---|---|---|
| 0.10 m | no | rolls off by only 2.9° | rolls off by only 2.4° |
| 0.09 m | rolls off by only 10.1° | held by 10.9° | held by 12.2° |

The control prints it and does not require it. The wall that 08-09 draws behind the hinge closes it.

## Verification

| Check | Result |
|---|---|
| `src/table` and `table-gaps.test.ts`, type check, lint, format | 63 of 63 tests pass, all exit 0 |
| `table-gaps.test.ts` at 0.10 m on today's table | fails with the two hinge pockets, as required |
| `ROLL_OFF_MARGIN_DEG` at -30 | all three control cases fail; put back |
| Tip gap in case (b) | equal to the gap table's 0.585 m to 1e-9 |
| The 08-09 formulas in a scratch file, 0.12, 0.10 and 0.09 m | no forbidden gap; above the drain line only the two cradles (22.5°, overshooting 25.3°) |
| The same with the funnel end at hinge + (-0.01, -0.105) | reported at all three sizes; at 0.10 m the ball rolls off by 6.1° |

The full `npm run check` was not run. The plan leaves it to 08-06.

## Task Commits

1. **Task 1: Tracer, the finder reports the v1.0 hinge pocket at every candidate size** - `17e50d5` (test)
2. **Task 2: One way to measure a gap, and the right tip gap** - `fdd4477` (test)

## Files Created/Modified
- `src/harness/table-gaps.ts` - gaps, resting spots, the allowed kinds, segment distances
- `src/harness/table-gaps.test.ts` - the whole-table test, the control, the edge cases
- `src/harness/v1-layout.ts` - the v1.0 hinges, funnel, troughs and slings
- `src/table/table-world.test.ts` - case (b) corrected, local distance helpers removed
- `scripts/check.mjs` - `table-gaps` in the unit suite's activity list

## Decisions Made
The plan's own choices, plus one: `v1-layout.ts` replaces whole elements and throws when an id is missing.

## Deviations from Plan

None on scope; no deviation rule was needed. Four details differ from the plan's text:
- Limits are compared with a tolerance of 1e-9 m. Without it, "exactly one ball width" can read as closed because of rounding, depending on where the walls are.
- The control requires only the hinge pockets and the gaps between elements the fixture freezes, so moved slings or bumpers cannot break it.
- `isAllowedRest`, `distToSegment` and `BAT_POSES` are exported as well.
- The mirrored v1.0 coordinates are computed as 2.9 minus x, with 2.9 written in the fixture.

## Issues Encountered
None.

## Known limits
- `restPoints` needs two supports. A ball in the middle of a single level or nearly level wall is not found. Today the only level wall where a ball can lie is the floor. The file's header says so.
- `playArea` throws if a table has more than one closed wall, because it could not tell which one is the cabinet.

## User Setup Required
None.

## Next Phase Readiness
- 08-07, 08-08 and 08-10 can use `v1-layout.ts`; 08-09 can use the gap test to judge its geometry.
- 08-15 removes the branch in the whole-table test that expects the two pockets at 0.2 m.
- `spec.ts` still says the tip gap is about 0.46 m. 08-09 rewrites that comment.

## Self-Check: PASSED

All five files exist, both task commits are in the history of `master`, and every acceptance criterion was run and passes.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*
