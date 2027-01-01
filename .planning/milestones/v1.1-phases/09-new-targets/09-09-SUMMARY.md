---
phase: 09-new-targets
plan: 09
subsystem: gameplay
tags: [drop-bank, sweep, collision-filter, planck, rules, table-spec]

requires:
  - phase: 09-new-targets (09-05)
    provides: "TableTargets, kind target in the closed kind lists"
  - phase: 09-new-targets (09-06)
    provides: "SessionTargets: onServe, onReServe, onBallLost, onGameOver in the step they happen"
provides:
  - "PhysicsWorld.setElementEnabled(), which switches a drop target by collision filter, and a live getBoundarySegments()"
  - "DROP_BANK_ELEMENTS (160, 720, 721, 722) with TARGET_DEPTH_M, TARGET_HEIGHT_M, TARGET_GAP_M, TARGET_BEVEL_M, GUIDE_SLOPE, not on the shipped table"
  - "DropBank: hit rule, clear, reset timer, sweep chain"
  - "TableTargets getters isTargetUp, getDropCount, getClearCount, getClearAge, getRaiseCount, getSweepCount, getLastSweepValue, getSweepAge"
affects: [09-11 bank on the table, 09-14 look of the targets, 09-15 bank sounds and messages, 09-21 play session builds]

# chars/4 over the diff of the three code commits
actuals:
  tokens: 21548
  tasks: 3
  commits: 3
plan_head_before: 7139c49d7fbc3fcaefe1a08119555ab4a498b171
plan_head_after: af61709793f452d5283b3f9a1b120da7f001d220

tech-stack:
  added: []
  patterns:
    - "The rules keep the state of the bank; one function brings the engine in line with it"
    - "A hit keeps the number of its shot, so contact order survives handling in id order"

key-files:
  created:
    - src/game/drop-bank.ts
    - src/game/drop-bank.test.ts
    - src/physics/element-switch.test.ts
  modified:
    - src/physics/types.ts
    - src/physics/planck-world.ts
    - src/table/spec.ts
    - src/game/tuning.ts
    - src/game/table-targets.ts
    - src/game/table-targets.test.ts
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts
    - src/harness/replay-scenarios.ts
    - src/harness/reactive-world.ts
    - src/sim/loop.flippers.test.ts

key-decisions:
  - "Drop targets are switched by collision filter; a sensor switch leaves a sleeping ball in the air for 200 steps, and a later filter switch does not wake it either"
  - "A sweep of three is worth 10,000 in all: the second drop pays 5,000, the third the other 5,000"
  - "Each hit keeps the number of its shot, so a bat touch between two hits of one step parts them although drops run in ascending id"
  - "TARGET_MIN_SPEED is the velocity change of the contact, rebound included, as the research measured it"

patterns-established:
  - "drop() hands out target, clear and sweep points apart; the caller awards them in this order"

# The plan's requirements (TARG-01, TARG-02, COMBO-02) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "A target that is switched off lets a sleeping ball fall; on again it stops a ball at 20 m/s; other ids change nothing"
    verification:
      - kind: unit
        ref: "src/physics/element-switch.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A real hit on the front drops a target at once for 1,500; rolling down the fronts or falling on the upper edge does not"
    verification:
      - kind: unit
        ref: "src/game/drop-bank.test.ts#isRealHit (D-02)"
        status: pass
      - kind: integration
        ref: "src/game/table-targets.test.ts#the drop bank in a real game (09-09, TARG-01)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The clear pays 12,000 every time and the three targets rise together 90 step ends later, at once on a serve or game over, never into a ball"
    verification:
      - kind: unit
        ref: "src/game/table-targets.test.ts#TableTargets: clearing the bank (09-09, TARG-02, D-04, D-05)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Two targets with one shot pay 5,000 more and three 10,000 more, 60 steps from drop to drop at most"
    verification:
      - kind: unit
        ref: "src/game/table-targets.test.ts#TableTargets: a sweep (09-09, COMBO-02, D-06)"
        status: pass
    human_judgment: true
    rationale: "The plan flags its reading of 'one shot' (bat touch and 60 steps, not the ball's path) for a review by hand"
  - id: D5
    description: "All replays are bit-identical in both blocks and the shipped table is unchanged"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts, src/harness/approved-table.test.ts"
        status: pass
    human_judgment: false

duration: 21min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 09: The Rules of the Drop Bank Summary

**A real hit drops a target for 1,500, clearing the bank pays 12,000 and brings all three back 90 steps later, and two or three targets with one shot pay 5,000 or 10,000 more. All of it runs on a table variant. The shipped table and all replays are unchanged.**

## Performance

- **Duration:** 21 min
- **Started:** 2026-12-24T06:28Z
- **Completed:** 2026-12-24T06:50Z
- **Tasks:** 3
- **Files:** 14 (3 new)

## Accomplishments

- `setElementEnabled()` switches a target between steps. `getBoundarySegments()` is one live array that loses and regains exactly that target's segments.
- `DropBank` holds the rules without a world. `TableTargets` records hits in the bus listener and does everything else in `service()`.
- The bank rises after a clear, on a serve and at game over, always through the same clear test.
- `targetRules: false` covers the bank too: no listener, no service, no session calls.

## Task Commits

1. **Task 1: tracer, a real hit drops a target** - `32ec7dc` (feat)
2. **Task 2: the clear, and the targets come back** - `bff82dc` (feat)
3. **Task 3: the sweep** - `af61709` (feat)

## Verification Results

| Check | Result |
|---|---|
| New rule tests before each change | 27, 33 and 18 failed (tasks 1, 2, 3) |
| Task 1 verify command, run again on 32ec7dc (tracer gate) | exit 0, 627 tests, tsc exit 0, `replay-v11: replays=32 rows=42110` |
| Task 2 verify command | exit 0, 527 tests, `replays=32 rows=42110`, `approved-table: elements=24 values=41` |
| Task 3, the two rule test files | exit 0, 137 tests |
| `npm run check` on the tree of af61709 | exit 0: typecheck, lint, format, soak (83 s) and test (52 s) all exit 0 |
| `npm run check -- --only build,dev-server,size-0.12,size-0.09` | exit 0 for all four |
| Recordings, package.json, package-lock.json | checksums unchanged |
| `src/table/spec.ts` | lines added only; `TARGET_ELEMENTS` and `TABLE_SPEC` as before |

**The control of 09-VALIDATION.md (number 3) fails as it must:** with `setSensor(true)` the sleeping ball has the same height after 200 steps and is still asleep.

**Failing controls.** Each change was made for real, run against the three test files (151 tests) and taken back:

| Change | Tests that fail |
|---|---|
| Adapter uses `setSensor()` instead of the filter | 1 |
| Boundary list not rewritten | 2 |
| Hit rule without the upward limit / without the speed limit | 3 / 3 |
| Target switched off in the listener | 9 |
| Reset after 89 / 91 steps | 5 / 5 |
| No clear test / only the first ball tested | 7 / 1 |
| No rise on a serve / at game over | 3 / 2 |
| A re-serve raises the bank | 2 |
| Timer runs only while live | 1 |
| Raising a standing bank counts | 7 |
| Sweep limit 59 / 61 steps | 5 / 3 |
| A bat touch / a serve does not end the chain | 2 / 1 |
| Shot number read at the drop instead of at the hit | 1 |
| Targets not sorted by id | 1 |
| Hits not gated by `isLive()` | 1 |

**Real flips** (a probe that was not kept: 865 flips of the right bat with bank and guide on the table): 119 dropped a target, 720, 721 and 722 fell 31, 32 and 66 times, 7 flips made a sweep, none cleared the bank.

## Findings

1. **"A ball that touches two targets in the same step drops both" holds only when both contacts are real hits.** Between two targets the ball meets the upper corner of the lower one. When its center is high enough, that normal points up by more than 0.3, and only the upper target falls. For level shots aimed at the gap this is common: 113 of 177 double touches at 5 m/s, 66 of 142 at 8 m/s and 57 of 149 at 12 m/s dropped one target. For real flips it did not occur: all 4 double touches dropped both. The limit stays at 0.3, as planned.
2. **The limit of 0.3 turned away 7 of 136 hard contacts** of the real flips. Their normals pointed up by 0.34 to 0.67.
3. **1.5 m/s is the velocity change, not the approach speed.** The impulse includes the rebound, so a ball that arrives at about 1.1 m/s can already reach it (computed from the restitution of 0.35). The research measured contacts the same way.
4. **A fixture that was a sensor keeps its ball in the air for good.** Switching the filter off afterwards does not wake the ball either. Never mix the two ways.

## Decisions Made

- `getSweepAge()` starts again when a sweep grows from two to three, because that is a new award.
- After a serve with a ball in the way, the bank waits with its timer spent. If the last target falls in that time, the 90 steps start anew.
- A ball-save re-serve does not end a sweep chain. The plan names only the bat and the serve.

## Deviations from Plan

**1. [Rule 3 - Blocking] `compose-game.test.ts` is not in the plan's file list**
- **Issue:** its stand-in for `RulesWorld` lacked the new method, and tsc failed.
- **Fix:** one forwarding line.
- **Commit:** 32ec7dc

**2. `setElementEnabled` is optional in `TargetsWorld`**
- **Issue:** `src/render/lamps.test.ts` (09-08) builds `TableTargets` over a stand-in without the method, and this plan forbids edits in `src/render` besides `contact-flash.test.ts`.
- **Solution:** the method may be missing while the table has no target. With one, the constructor throws. `RulesWorld` requires it, so the game always has it.
- **Commit:** 32ec7dc

**3. Two files of the list did not change:** `reactive-table.test.ts` and `contact-flash.test.ts`. Their stand-ins implement `ReactiveWorld`, which did not grow, because the bank lives in `TableTargets`.

**4. The listener does not keep the ball's center.** It checks the rule at once and keeps impulse and contact point, which 09-14 needs for `onTarget`.

**5. `TARGET_BEVEL_M` (0.02) is a named constant too.** The plan names four; the bevel was the only bare number left.

**6. No separate failing-test commits.** The plan gives one commit per task. The tests of each task were written and run first, and they failed.

## Issues Encountered

None.

## Known Stubs

None. `impulse`, `x` and `y` of a recorded hit have no reader before 09-14.

## User Setup Required

None.

## Next Phase Readiness

- **09-11:** put `DROP_BANK_ELEMENTS` first into `TARGET_ELEMENTS`. From then on `lamps.test.ts` throws ("its world cannot switch them"), because its stand-in plays on `TABLE_SPEC`. It needs `setElementEnabled: () => {}`, and then the method can be required in `TargetsWorld`. That file is not in the list of 09-11.
- The tests of this plan add the bank only when it is missing, so they go on working when `TABLE_SPEC` holds it.
- The soak reads the boundary once per case. That list is live now, so a case follows the targets without a change.
- **09-15:** the sweep count does not rise when a sweep grows to three. Compare `getLastSweepValue()` or the age as well.

## Self-Check: PASSED

- Found: `src/game/drop-bank.ts`, `src/game/drop-bank.test.ts`, `src/physics/element-switch.test.ts`
- Found in history: `32ec7dc`, `bff82dc`, `af61709`
