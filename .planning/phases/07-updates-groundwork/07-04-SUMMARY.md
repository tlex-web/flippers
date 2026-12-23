---
phase: 07-updates-groundwork
plan: 04
subsystem: physics
tags: [ball-radius, sub-stepping, proof-box, soak, planck, replay]

requires:
  - phase: 07-01
    provides: Nine bit-exact v1.0 recordings with their comparison test, and npm run check
  - phase: 07-03
    provides: Hits stored as speeds and a plunger rest height that follows the ball radius
provides:
  - PlanckWorldOptions.ballRadius and PhysicsWorld.ballRadius, with a sub-step limit and cap per world
  - PROOF_BOX_BALL_RADIUS_M and PROOF_BOX_WORLD, which keep the proof box at a 0.2 m ball
  - A soak runner that reads the ball radius from the world it tests
affects: [07-05, 07-06, 07-07, 07-08, phase 8 ball rescale]

actuals:
  tokens: 9304
  tasks: 1
  commits: 1
plan_head_before: 1ebb3e8815e553e3a368d2c719ebdbf5dcdc64ad
plan_head_after: 2ef91878afcbc79b6657d7f91a91187ac645c01b

tech-stack:
  added: []
  patterns:
    - "A proof-box world is built from PROOF_BOX_WORLD, spread when another option is needed"
    - "Harness code reads the radius from world.ballRadius, never from the shipped constant"

key-files:
  created: []
  modified:
    - src/physics/types.ts
    - src/physics/planck-world.ts
    - src/physics/constants.ts
    - src/table/spec.ts
    - src/harness/soak.ts
    - src/harness/reactive-world.ts
    - src/harness/replay-scenarios.ts
    - src/physics/substep.test.ts
    - src/physics/planck-world.smoke.test.ts
    - src/physics/flipper-response.test.ts
    - src/harness/flipper-feel.test.ts
    - src/harness/stability.test.ts
    - src/app/collision-router.test.ts
    - src/sim/loop.determinism.test.ts
    - src/sim/loop.tabblur.test.ts
    - src/sim/loop.flippers.test.ts

key-decisions:
  - "Each PlanckWorld has its own ball radius, and its sub-step limit and cap follow it; the cap of 4 holds at 0.2 m and rises for a smaller ball"
  - "The proof box keeps a 0.2 m ball through PROOF_BOX_WORLD, whatever radius the table ships with, including in the soak runner"

patterns-established:
  - "Proof-box tests pin 0.2 m; table tests follow the shipped radius"

# Copied from the plan's requirements field. Later plans in this phase share the ID,
# so REQUIREMENTS.md keeps it pending until those plans finish.
requirements-completed: [MAINT-02]

coverage:
  - id: D1
    description: "Two worlds with different ball radii work side by side, each with its own sub-step limit and cap"
    requirement: "MAINT-02"
    verification:
      - kind: unit
        ref: "src/physics/substep.test.ts#a 0.1 m world needs more sub-steps than a 0.2 m world alive at the same time"
        status: pass
      - kind: unit
        ref: "src/physics/substep.test.ts#the cap follows the radius too: a 0.05 m world may go past the 0.2 m world's cap"
        status: pass
      - kind: unit
        ref: "src/physics/substep.test.ts#addBall without a radius gives a ball of the world's radius, and an explicit one still wins"
        status: pass
    human_judgment: false
  - id: D2
    description: "A ball radius of 0, -1, NaN or Infinity is refused with a RangeError that names it"
    requirement: "MAINT-02"
    verification:
      - kind: unit
        ref: "src/physics/substep.test.ts#refuses a ball radius of %s"
        status: pass
    human_judgment: false
  - id: D3
    description: "The proof box keeps its 0.2 m ball when the table's ball changes, including in the soak runner"
    requirement: "MAINT-02"
    verification:
      - kind: other
        ref: "The 11 proof-box and loop test files, run in a copy with the shipped radius at 0.12 and at 0.09 m (75 of 75 tests each)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Play at 0.2 m is unchanged"
    requirement: "MAINT-02"
    verification:
      - kind: integration
        ref: "src/harness/replay-v1.test.ts (23 comparisons)"
        status: pass
      - kind: other
        ref: "npm run check"
        status: pass
    human_judgment: false

duration: 5min
completed: 2026-12-23
status: complete
---

# Phase 7 Plan 04: A Ball Radius per Physics World Summary

**Each physics world has its own ball radius, sub-step limit and cap, the proof box keeps its 0.2 m ball, and all nine v1.0 recordings still match bit for bit**

## Performance

- **Duration:** 5 min to the task commit
- **Started:** 2026-12-23T01:00:32Z
- **Completed:** 2026-12-23T01:04:58Z
- **Tasks:** 1 of 1
- **Files:** 16 modified, none created
- **Size:** 9,304 tokens of diff (chars/4). The estimate was 50,000.

## Accomplishments

- The table's ball can now change size without moving the proof box. Before, both read one constant.
- A world with a smaller ball takes more sub-steps for the same fast bat: 3 at 0.1 m against 2 at 0.2 m.
- The soak runner takes launch clearance, spawned ball, swept radius and flipper check from the world it tests.
- Nothing changed at 0.2 m.

## Task Commits

1. **Task 1: Each world has its own ball radius and sub-step limit (step 6)** - `2ef9187` (refactor)

## Check Results

`npm run check` ran alone on the committed code, exit 0:

| Check | Result |
|---|---|
| typecheck | exit 0, 10.1 s |
| lint | exit 0, 12.1 s |
| format | exit 0, 11.2 s |
| soak | exit 0, 12.8 s |
| test | exit 0, 21.3 s |

- The targeted run passed 113 tests in 14 files with none skipped. All 23 replay comparisons were among them.
- No recording changed.
- The three grep criteria are at 0: proof-box worlds without a radius, module-level sub-step constants, and mentions of the shipped radius in `soak.ts`.

## Red Controls

Each mutation ran in a copy outside the repo. The copy without a mutation passed 13 of 13.

| Mutation in `planck-world.ts` | Failure |
|---|---|
| Limit made shared again, and the cap with it | expected [ 2, 2 ] to deeply equal [ 2, 3 ]; the cap test also failed (expected 2 to be greater than 4) |
| Only the cap shared | expected 4 to be greater than 4 |
| `addBall` defaults to the shipped radius | expected [ 0.2, 0.15 ] to deeply equal [ 0.1, 0.15 ] |

The same copy then ran the 11 proof-box and loop test files with the shipped radius set to 0.12 m and to 0.09 m. All 75 tests passed both times. The plan leaves the full version of this run, with the soak gates, to 07-07.

## Files Created/Modified

- `src/physics/planck-world.ts` - the `ballRadius` option, its RangeError, and the limit and cap per world
- `src/physics/types.ts` - `ballRadius` on `PhysicsWorld`
- `src/table/spec.ts` - `PROOF_BOX_BALL_RADIUS_M` and `PROOF_BOX_WORLD`; `PROOF_BOX_SPEC` is unchanged
- `src/harness/soak.ts` - reads `world.ballRadius`; the default factory uses `PROOF_BOX_WORLD` for the proof box
- `src/harness/reactive-world.ts` - passes on the inner world's radius
- `src/harness/replay-scenarios.ts` - builds its two proof-box worlds from `PROOF_BOX_WORLD`
- `src/physics/constants.ts` - one comment
- `src/physics/substep.test.ts` - seven new test cases
- Eight other test files - proof-box worlds and hand-sized balls use the pinned radius; the SpyWorld in `loop.flippers.test.ts` has the shipped one

## Decisions Made

None beyond the plan's own.

## Deviations from Plan

**1. [Rule 1 - Stale comment] `constants.ts` was edited too**
- **Found during:** Task 1
- **Issue:** The `FLIPPER_MAX_ANGULAR_SPEED` comment said N is at most about 4 at any speed. That now holds only for a 0.2 m ball.
- **Fix:** The comment says so. No value changed.
- **Committed in:** `2ef9187`

**2. One test more than planned**
- **Detail:** At 0.1 m the bat needs 3 sub-steps, which is below the old cap of 4, so the two-worlds test cannot notice a shared cap. A 0.05 m case does.

**3. The mutations ran in an isolated copy**, not in the working tree as the plan said.

**Impact on plan:** None.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 07-05 can start. `CONTACT_SLOP` in `soak.ts` is still a fixed 0.05 m, as planned.
- A smaller ball costs more physics work in fast flips, because each step is split further. At 0.09 m the cap works out at about 9 sub-steps instead of 4. Frame time at that size was not measured.
- Nothing was pushed.

---
*Phase: 07-updates-groundwork*
*Completed: 2026-12-23*

## Self-Check: PASSED

All 16 modified files exist and the commit is an ancestor of HEAD.
