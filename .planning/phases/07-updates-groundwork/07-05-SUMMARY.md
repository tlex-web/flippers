---
phase: 07-updates-groundwork
plan: 05
subsystem: testing
tags: [ball-radius, soak, containment, contact-slop, ball-mass, replay]

requires:
  - phase: 07-01
    provides: Nine bit-exact v1.0 recordings with their comparison test, and npm run check
  - phase: 07-03
    provides: V1_BALL_RADIUS_M and a sling threshold that follows the ball's mass
  - phase: 07-04
    provides: PROOF_BOX_BALL_RADIUS_M and a soak runner that reads world.ballRadius
provides:
  - contactSlop(radius), one soak and containment tolerance that is a quarter of the ball radius
  - Table-level tests whose ball radius, ball mass and chute-line positions follow BALL_RADIUS_M
affects: [07-06, 07-07, 07-08, phase 8 ball rescale]

actuals:
  tokens: 5250
  tasks: 1
  commits: 1
plan_head_before: d40b44baa0025d6613d04b2ada7a2d7d44ce0236
plan_head_after: 706359cd0530bbea7f60281b15ebb37f7ebb4e4e

tech-stack:
  added: []
  patterns:
    - "A swept check uses radius - contactSlop(radius), never a fixed slop"
    - "An impulse measured on the v1.0 ball is written as value / ballMass(V1_BALL_RADIUS_M) * ballMass(BALL_RADIUS_M)"

key-files:
  created: []
  modified:
    - src/harness/containment.ts
    - src/harness/containment.test.ts
    - src/harness/soak.ts
    - src/harness/flipper-feel.test.ts
    - src/harness/stability.test.ts
    - src/harness/table-soak.gate.test.ts
    - src/game/reactive-elements.test.ts
    - src/game/game-session.test.ts
    - src/game/skill-shot.test.ts
    - src/game/ball-save.test.ts
    - src/control/plunger-controller.test.ts
    - src/render/contact-flash.test.ts
    - src/sandbox/presentation-observer.test.ts
    - src/sandbox/plunger-e2e.test.ts
    - src/table/table-world.test.ts

key-decisions:
  - "Soak and containment slop is contactSlop(radius), a quarter of the ball radius and exactly 0.05 m at 0.2 m"
  - "Table tests take radius and mass from BALL_RADIUS_M and ballMass; containment.test.ts uses the proof box's 0.2 m ball"

patterns-established:
  - "One source for ball radius, ball mass and contact slop, in tests as in code"

# Copied from the plan's requirements field. Later plans in this phase share the ID,
# so REQUIREMENTS.md keeps it pending until those plans finish.
requirements-completed: [MAINT-02]

coverage:
  - id: D1
    description: "Contact slop is a quarter of the ball radius, exactly 0.05 m at 0.2 m, and the soak runner and swept-escape tests use it"
    requirement: "MAINT-02"
    verification:
      - kind: unit
        ref: "src/harness/containment.test.ts#is exactly 0.05 m for a 0.2 m ball"
        status: pass
      - kind: unit
        ref: "src/harness/containment.test.ts#a %s m ball gets a quarter of its radius, %s m"
        status: pass
    human_judgment: false
  - id: D2
    description: "The listed tests no longer repeat the table ball's radius, positions worked out from it, or the ball-mass formula"
    requirement: "MAINT-02"
    verification:
      - kind: other
        ref: "The plan's two grep checks, exit 0"
        status: pass
      - kind: other
        ref: "11 test files run in copies with the shipped radius at 0.12, 0.1 and 0.09 m (297 of 297 tests each)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The ball-save tests still check the strict chute line at 0.2, 0.12, 0.10 and 0.09 m"
    requirement: "MAINT-02"
    verification:
      - kind: unit
        ref: "src/game/ball-save.test.ts#BallSave chute-exit start (D-09, research Pitfall 3)"
        status: pass
      - kind: other
        ref: "Red control: with < changed to <=, the exact-line test fails at all four radii"
        status: pass
    human_judgment: false
  - id: D4
    description: "Play at 0.2 m is unchanged"
    requirement: "MAINT-02"
    verification:
      - kind: integration
        ref: "src/harness/replay-v1.test.ts (24 tests)"
        status: pass
      - kind: other
        ref: "npm run check"
        status: pass
    human_judgment: false

duration: 3min
completed: 2026-12-23
status: complete
---

# Phase 7 Plan 05: Tests and Soak Tolerances Follow the Radius Summary

**Contact slop is a quarter of the ball radius, table tests read the ball's radius and mass from the constants module, and all nine v1.0 recordings still match bit for bit**

## Performance

- **Duration:** 3 min to the task commit
- **Started:** 2026-12-23T01:08:18Z
- **Completed:** 2026-12-23T01:11:33Z
- **Tasks:** 1 of 1
- **Files:** 15 modified, none created
- **Size:** 5,250 tokens of diff (chars/4). The estimate was 45,000.

## Accomplishments

- `contactSlop(radius)` replaces the fixed 0.05 m in the soak runner and in three swept-escape checks.
- Seven hard-coded radii and two copied mass formulas are gone from the tests.
- The ball-save tests compute their two chute-line positions from `CHUTE_X` and `BALL_RADIUS_M`.
- Every tolerance and expected value is the same as before at 0.2 m.

## Task Commits

1. **Task 1: Tests and soak tolerances follow the radius (step 7)** - `706359c` (test)

## Check Results

`npm run check` ran alone on the code that was then committed, exit 0:

| Check | Result |
|---|---|
| typecheck | exit 0, 10.4 s |
| lint | exit 0, 12.7 s |
| format | exit 0, 11.3 s |
| soak | exit 0, 13.8 s |
| test | exit 0, 23.8 s |

- The targeted run passed 491 tests in 22 files, none skipped. The 24 replay tests were among them.
- `vitest list` counts 1,587 tests before and 1,591 after. The four new ones are the `contactSlop` cases.
- Both grep checks pass, and no recording changed.

## Red Controls and Other Radii

These ran in copies outside the repo, since deleted.

| Change in the copy | Result |
|---|---|
| Shipped radius 0.12, 0.1 or 0.09 m, 11 test files | 297 of 297 pass at each |
| `<` to `<=` in `ball-save.ts`, at 0.2, 0.12, 0.1 and 0.09 m | The exact-line test fails at each |
| `CONTACT_SLOP_RATIO` 0.3 | All four `contactSlop` cases fail |

The 11 files are the ten test files in the plan that do not play on the real table, plus `soak.test.ts`. `table-world.test.ts` and `plunger-e2e.test.ts` were not run at other radii; 07-07 does the full run.

## Files Created/Modified

- `src/harness/containment.ts` - `CONTACT_SLOP_RATIO` and `contactSlop`, with the explanation moved from `soak.ts`
- `src/harness/soak.ts` - sweeps `ballRadius - contactSlop(ballRadius)`; its constant is gone
- `src/harness/containment.test.ts` - the proof box's radius, and four new cases
- `src/harness/flipper-feel.test.ts`, `src/harness/stability.test.ts` - import `ballMass`
- `src/game/ball-save.test.ts` - derived positions; two titles say them in words
- `src/render/contact-flash.test.ts`, `src/game/reactive-elements.test.ts` - rolling and resting impulses scale with the ball's mass
- `src/sandbox/plunger-e2e.test.ts`, `src/table/table-world.test.ts` - `contactSlop` in the swept checks
- `src/game/game-session.test.ts`, `src/game/skill-shot.test.ts`, `src/control/plunger-controller.test.ts`, `src/sandbox/presentation-observer.test.ts` - `BALL_RADIUS_M`
- `src/harness/table-soak.gate.test.ts` - one comment

## Decisions Made

None beyond the plan's own.

## Deviations from Plan

**1. [Rule 1 - Stale comment] `table-soak.gate.test.ts` was edited too**
- **Found during:** Task 1
- **Issue:** Its header names `CONTACT_SLOP`, which no longer exists.
- **Fix:** It says `contactSlop`.
- **Committed in:** `706359c`

**2. Three more small wording changes**
- **Detail:** Two titles, in the contact-flash and reactive-elements tests, now say their impulses are for the v1.0 ball. A comment in the exact-line ball-save test quoted 2.70 + 0.2 and now names `ON_LINE_X`; the test itself is unchanged.

**Impact on plan:** None.

## Issues Encountered

None.

## Known Leftover

The bumper cases in `reactive-elements.test.ts` still pass 0.0048 as the impulse, which is what a resting 0.2 m ball gives. The plan did not list them. A bumper kicks on any contact, so the number decides nothing there, and the file passes at all three smaller radii.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 07-06 can start.
- Nothing was pushed.

---
*Phase: 07-updates-groundwork*
*Completed: 2026-12-23*

## Self-Check: PASSED

All 15 modified files exist and the commit is an ancestor of HEAD.
