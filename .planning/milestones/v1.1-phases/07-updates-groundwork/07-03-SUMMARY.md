---
phase: 07-updates-groundwork
plan: 03
subsystem: physics
tags: [constants, impulse, speed, plunger, nudge, slingshot, replay, ball-radius]

requires:
  - phase: 07-01
    provides: Nine bit-exact v1.0 recordings with their comparison test, and npm run check
  - phase: 07-02
    provides: Vite 8.4.5 and Planck 1.5.1, on which the recordings still match
provides:
  - Plunger minimum and maximum, nudge, ball-search kick and sling threshold stored as speeds
  - V1_BALL_RADIUS_M, the fixed 0.2 m reference that converted values refer to
  - PLUNGER_REST height derived from the table height and the ball radius
affects: [07-04, 07-05, 07-06, 07-07, 07-08, phase 8 ball rescale]

actuals:
  tokens: 9942
  tasks: 2
  commits: 2
plan_head_before: a526e33573b21ab7d2def9fd7381ec9093bb097a
plan_head_after: 51928ceead5bf98827797c7c315784135d23d689

tech-stack:
  added: []
  patterns:
    - "A hit is stored as a speed (old impulse / ballMass(V1_BALL_RADIUS_M)) and multiplied by the mass of the ball it acts on"
    - "The division stays in the source, because a rounded decimal does not convert back exactly"

key-files:
  created: []
  modified:
    - src/physics/constants.ts
    - src/game/tuning.ts
    - src/control/plunger-controller.ts
    - src/control/plunger-controller.test.ts
    - src/game/game-session.ts
    - src/game/game-session.test.ts
    - src/sandbox/game-e2e.test.ts
    - src/table/spec.ts
    - src/table/table-world.test.ts
    - src/sandbox/presentation-observer.test.ts
    - src/physics/collision-event.test.ts
    - src/game/high-score.test.ts

key-decisions:
  - "Launch, nudge, ball-search and sling-threshold values are stored as speeds, so a ball of any size leaves at the same speed; each stays written as the v1.0 impulse over the v1.0 ball's mass"
  - "The plunger still blends between two impulses, because blending speeds would not replay v1.0 bit for bit"
  - "SLING_MIN_IMPULSE stays as a derived export at the shipped ball's mass, because collision events report impulses"

patterns-established:
  - "V1_BALL_RADIUS_M is a historical fact and never follows BALL_RADIUS_M"

# Copied from the plan's requirements field. Later plans in this phase share the ID,
# so REQUIREMENTS.md keeps it pending until those plans finish.
requirements-completed: [MAINT-02]

coverage:
  - id: D1
    description: "Launch, nudge, ball search and the sling threshold are stored as speeds, and a 0.1 m ball gets the same launch, nudge and search speed as a 0.2 m ball"
    requirement: "MAINT-02"
    verification:
      - kind: unit
        ref: "src/control/plunger-controller.test.ts#a 0.1 m ball leaves at the same speed as a 0.2 m ball, at charge 0 and at full charge"
        status: pass
      - kind: unit
        ref: "src/game/game-session.test.ts#a 0.1 m ball gets the same velocity change from a nudge as a 0.2 m ball"
        status: pass
      - kind: unit
        ref: "src/game/game-session.test.ts#a 0.1 m ball gets the same velocity change from a search kick as a 0.2 m ball"
        status: pass
      - kind: unit
        ref: "src/game/game-session.test.ts#on the v1.0 ball the five impulses are exactly 0.4, 1.5, 0.15, 0.15 and 0.02"
        status: pass
    human_judgment: false
  - id: D2
    description: "The plunger rest height is the table height minus the ball radius, exactly 6.2 at 0.2 m"
    requirement: "MAINT-02"
    verification:
      - kind: unit
        ref: "src/table/table-world.test.ts#PLUNGER_REST is one ball radius above the chute floor, exactly 6.2 for the v1.0 ball"
        status: pass
    human_judgment: false
  - id: D3
    description: "Play at 0.2 m is unchanged after each of the two commits"
    requirement: "MAINT-02"
    verification:
      - kind: integration
        ref: "src/harness/replay-v1.test.ts (23 comparisons)"
        status: pass
      - kind: other
        ref: "npm run check"
        status: pass
    human_judgment: false

duration: 6min
completed: 2026-12-23
status: complete
---

# Phase 7 Plan 03: Hits as Speeds and Derived Rest Height Summary

**Plunger, nudge, ball-search and sling-threshold values are stored as speeds and the plunger rest height follows the ball radius, with all nine v1.0 recordings still matching bit for bit**

## Performance

- **Duration:** 6 min to the last task commit and its checks
- **Started:** 2026-12-23T00:52:25Z
- **Completed:** 2026-12-23T00:58:09Z
- **Tasks:** 2 of 2
- **Files:** 12 modified, none created
- **Size:** 9,942 tokens of diff (chars/4). The estimate was 65,000.

## Accomplishments

- A 0.1 m ball now leaves the plunger, a nudge and a search kick at the same speed as a 0.2 m ball. With the old impulses it would have left four times as fast.
- The rest height is `HEIGHT_M - BALL_RADIUS_M`. Four tests that repeated it as numbers now read `PLUNGER_REST`.
- Nothing changed at 0.2 m: every recording matched after each commit.

## Task Commits

1. **Task 1: Hits become speeds (step 4)** - `219e7fa` (refactor)
2. **Task 2: The rest height follows the ball radius (step 5)** - `51928ce` (refactor)

## Stored Speeds

| Constant | Written as | m/s |
|---|---|---|
| `PLUNGER_MIN_SPEED` | 0.4 / v1.0 mass | 3.183 |
| `PLUNGER_MAX_SPEED` | 1.5 / v1.0 mass | 11.937 |
| `NUDGE_SPEED` | 0.15 / v1.0 mass | 1.194 |
| `BALL_SEARCH_KICK_SPEED` | `NUDGE_SPEED` | 1.194 |
| `SLING_MIN_SPEED` | 0.02 / v1.0 mass | 0.159 |

## Check Results

`npm run check` ran alone before each commit. The recordings folder was unchanged both times.

| Check | Task 1 | Task 2 |
|---|---|---|
| typecheck | exit 0, 9.7 s | exit 0, 11.0 s |
| lint | exit 0, 12.1 s | exit 0, 14.8 s |
| format | exit 0, 10.6 s | exit 0, 12.3 s |
| soak | exit 0, 13.3 s | exit 0, 15.2 s |
| test | exit 0, 30.3 s | exit 0, 23.4 s |

The targeted runs passed 224 tests in 6 files (task 1) and 253 in 7 files (task 2), with none skipped.

## Red Controls

Each mass was replaced by the 0.2 m mass, one at a time, and undone. Each time exactly one test failed, the new 0.1 m case:

| Mutation | Failure |
|---|---|
| Plunger | expected 12.732395447351626 to be close to 3.1830988618379066 |
| Nudge | expected 4.77464829275686 to be close to 1.193662073189215 |
| Ball search | expected 4.77464829275686 to be close to 1.193662073189215 |

## Files Created/Modified

- `src/physics/constants.ts` - `V1_BALL_RADIUS_M`, the two plunger speeds, and the mass block moved above them
- `src/game/tuning.ts` - nudge, ball-search and sling speeds; `SLING_MIN_IMPULSE` is derived
- `src/control/plunger-controller.ts` - blends between two impulses made from the ball's own mass
- `src/game/game-session.ts` - nudge and ball search use each ball's own mass
- `src/table/spec.ts` - `PLUNGER_REST` is derived
- Seven test files - new names, the 0.1 m cases, the exact-value case and the rest-height case

## Decisions Made

None beyond the plan's own.

## Deviations from Plan

**1. Two listed files needed no edit**
- **Found during:** Task 1
- **Detail:** `reactive-elements.ts` and `contact-flash.ts` still compare with `SLING_MIN_IMPULSE`, and no comment in them quotes the threshold as a stored number.

**2. The speed-blend count is 32, not 31**
- **Found during:** Task 1
- **Detail:** The plan says blending speeds changes 31 of the 81 charge steps. A quick script counted 32 (40%), and 0 for the blend in the code. The code comment says "about a third", which is a little low. The conclusion is the same.

**Impact on plan:** None.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 07-04 can start.
- `SLING_MIN_IMPULSE` uses the shipped ball's mass. A world with another ball radius would still compare against the shipped ball's threshold.
- Nothing was pushed.

---
*Phase: 07-updates-groundwork*
*Completed: 2026-12-23*

## Self-Check: PASSED

All 12 modified files exist and both commits are ancestors of HEAD.
