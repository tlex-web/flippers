---
phase: 08-smaller-ball-table-refit
plan: 03
subsystem: gameplay
tags: [slingshot, table-spec, types, resolver, tests]

requires:
  - phase: 07
    provides: The nine v1.0 recordings and VITE_BALL_RADIUS_M for test runs
provides:
  - SlingshotSpec, with straight sides, a closed path and a required kickFace
  - A resolver error for an arc in a slingshot path
  - A constructor error for a slingshot without a kick face
  - Sling tests whose positions follow sling 300 of TABLE_SPEC
  - Tests and a comment for both corner zones of SLING_FACE_TOL
affects: [08-07 and later plans that move the slings, 08-09 sling documentation, 08-18 review ledger]

actuals:
  tokens: 6922
  tasks: 2
  commits: 2
plan_head_before: a8f284347ee38ee13e35be33ede20c953f761590
plan_head_after: f7d361125039f2e9f75ceb25dadc48a08db4700a

tech-stack:
  added: []
  patterns:
    - "A spec the types refuse is written once with @ts-expect-error and passed to the runtime check, so tsc and the test guard the same rule"

key-files:
  created:
    - .planning/phases/08-smaller-ball-table-refit/deferred-items.md
  modified:
    - src/table/spec.ts
    - src/table/resolve.ts
    - src/table/resolve.test.ts
    - src/game/reactive-elements.ts
    - src/game/reactive-elements.test.ts
    - src/game/tuning.ts

key-decisions:
  - "A slingshot is its own spec type with a required kickFace and no arcs; the resolver keeps its runtime checks, because a cast gets past the types"
  - "Hits near the kick face's two ends still kick, as in v1.0: about 0.049 m down the inner face and about 0.13 m down the inlane face; both are tested and documented, not changed"

patterns-established:
  - "Sling test positions come from deriveKickFace and the resolved corners, never from literals"

# Copied from the plan's requirements field. BALL-03 itself stays open: 08-07, 08-10, 08-12, 08-15, 08-17 and 08-18 declare it too.
requirements-completed: [BALL-03]

coverage:
  - id: D1
    description: "A slingshot without a kick face, with a curved side or as a circle does not compile"
    requirement: "BALL-03"
    verification:
      - kind: other
        ref: "npx tsc --noEmit (four @ts-expect-error cases in src/table/resolve.test.ts)"
        status: pass
    human_judgment: false
  - id: D2
    description: "An arc in a slingshot path stops the resolver with a message that names the element and the reason"
    requirement: "BALL-03"
    verification:
      - kind: unit
        ref: "src/table/resolve.test.ts#says why a slingshot path takes no arc: it would move the kick face index"
        status: pass
    human_judgment: false
  - id: D3
    description: "A slingshot without a kick face stops the game at start-up instead of never kicking"
    requirement: "BALL-03"
    verification:
      - kind: unit
        ref: "src/game/reactive-elements.test.ts#a slingshot without a kick face stops at construction, naming its id (06.3-REVIEW IN-07)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The sling rule tests follow the table: they pass with both slings moved 0.3 m outward"
    requirement: "BALL-03"
    verification:
      - kind: unit
        ref: "src/game/reactive-elements.test.ts#the face of sling 300 joins its top vertex and its right corner, normal out to the field and up-table"
        status: pass
    human_judgment: false
  - id: D5
    description: "Tests show where a hit near a corner of the kick face kicks and where it does not"
    requirement: "BALL-03"
    verification:
      - kind: unit
        ref: "src/game/reactive-elements.test.ts#corner zone: a hit on the inner face 0.03 m below the corner kicks along the kick face's normal"
        status: pass
      - kind: unit
        ref: "src/game/reactive-elements.test.ts#below the corner zone: a hit on the inner face 0.1 m below the corner never kicks or scores"
        status: pass
      - kind: unit
        ref: "src/game/reactive-elements.test.ts#corner zone at the top vertex: the inlane face kicks for as long as it is within SLING_FACE_TOL of the kick face"
        status: pass
    human_judgment: false
  - id: D6
    description: "Play is unchanged"
    requirement: "BALL-03"
    verification:
      - kind: integration
        ref: "src/harness/replay-v1.test.ts (all nine recordings, 24 tests)"
        status: pass
    human_judgment: false

duration: 5min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 03: Sling Type and Sling Tests Summary

**A slingshot without a usable kick face now fails in the type check and at start-up, and the sling rule tests take their positions from the table, so the slings can move**

## Performance

- **Duration:** 5 min
- **Started:** 2026-12-23T14:49:31Z
- **Completed:** 2026-12-23T14:54:38Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- `SlingshotSpec` requires a `kickFace`, a closed path and straight sides. No other element type accepts the kind "slingshot".
- The resolver refuses an arc in a slingshot path, and `ReactiveElements` throws where it used to skip a slingshot without a kick face.
- The strike points, ball positions and face ends in the sling tests come from the corners of sling 300. The ball now lies on the face it strikes.
- The corner zone is tested on both sides of its limit, and the `SLING_FACE_TOL` comment describes it. The value is still 0.05 m.

## Review rows closed

| Row (06.3 review) | What closed it | Commit |
|---|---|---|
| IN-03: the corner is a kick zone, and the comment is stale | Corner-zone tests and a new comment; the behavior is unchanged | `f7d3611` |
| IN-04: stale ball position in the sling tests | Positions derived from the table | `f7d3611` |
| IN-06: `kickFace` only checked at runtime, arcs shift its index | `SlingshotSpec`, and the resolver refuses arcs | `c5a9a09` |
| IN-07: a slingshot without a face is skipped silently | The constructor throws `slingshot <id> has no kick face` | `c5a9a09` |

The 06.3 disposition ledger was not edited here.

## Verification

| Check | Result |
|---|---|
| `src/table` and `reactive-elements.test.ts`, type check, lint, format | pass, all exit 0 |
| All nine v1.0 recordings | match bit for bit |
| `reactive-elements.test.ts` at 0.12, 0.10 and 0.09 m | 58 of 58 pass at each size |
| New resolver cases (2) and constructor case (1) on the old code | all 3 fail, because nothing throws |
| `kickFace` removed from element 300 | `tsc` exits 2 and names `src/table/spec.ts` |
| Slings moved 0.3 m outward, old tests | 4 fail, the four the plan names |
| Slings moved 0.3 m outward, new tests | 58 of 58 pass |
| `SLING_FACE_TOL` at 0.01 | both corner-zone cases on the inner face fail |
| `SLING_FACE_TOL` at 0.06 | the case at 0.051 m fails |

The 0.06 run was made before the last test (the top vertex) was added. Every changed line was put back after its mutation. The full `npm run check` was not run; the plan leaves it to 08-06.

## Task Commits

1. **Task 1: Tracer, a sling is its own type from the spec to the kick rule** - `c5a9a09` (refactor)
2. **Task 2: Sling tests follow the table, corner zone tested and described** - `f7d3611` (test)

## Files Modified
- `src/table/spec.ts` - `SlingshotSpec`; `mirrorPath` keeps the type of a path without arcs
- `src/table/resolve.ts` - the arc check; the other checks work without trusting the types
- `src/table/resolve.test.ts` - the arc case, and the refused specs as type checks
- `src/game/reactive-elements.ts` - the throw
- `src/game/reactive-elements.test.ts` - derived fixtures, corner zones, the constructor case
- `src/game/tuning.ts` - the `SLING_FACE_TOL` comment
- `.planning/phases/08-smaller-ball-table-refit/deferred-items.md` - new, one entry

## Decisions Made
None beyond the plan's own.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The planned comment would have left out a second corner zone**
- **Found during:** Task 2
- **Issue:** The plan and the review name only the zone at the right corner. The inlane face meets the kick face at the top vertex at 18 degrees, so hits there kick too, down to about 0.13 m below the vertex.
- **Fix:** The comment names both zones, and one more test pins the end of the second one. The behavior is unchanged and logged in `deferred-items.md`.
- **Files modified:** src/game/tuning.ts, src/game/reactive-elements.test.ts
- **Committed in:** `f7d3611`

**2. [Rule 3 - Blocking] `mirrorPath` got a second signature**
- **Found during:** Task 1
- **Issue:** It returned a path that may hold arcs, which the new type refuses for sling 301.
- **Fix:** A path without arcs now keeps its type. The function's code is unchanged.
- **Files modified:** src/table/spec.ts
- **Committed in:** `c5a9a09`

Two smaller differences: the refused specs use `@ts-expect-error` instead of a cast, so `tsc` fails if the type ever accepts them again. The zone on the inner face is also tested at 0.048 and 0.051 m, because the comment gives 0.049 m.

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking)
**Impact on plan:** None on play.

## TDD Gate Compliance

Task 2 is marked `tdd="true"`, but it has one `test` commit and no `feat` or `fix` commit. It describes behavior that already existed, and the plan forbids changing it. The new cases therefore passed on the unchanged code. Their ability to fail was shown with the mutations above, not with a RED commit, and the RED evidence classifier was not run.

## Issues Encountered
None.

## User Setup Required
None.

## Next Phase Readiness
- The slings can move without breaking `reactive-elements.test.ts`.
- Open: the inlane-face zone in `deferred-items.md`. How often a ball hits it in play is not measured.

## Self-Check: PASSED

All modified files exist, both task commits are in the history of `master`, and every acceptance criterion was run and passes.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*
