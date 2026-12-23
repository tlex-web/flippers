---
phase: 07-updates-groundwork
plan: 06
subsystem: testing
tags: [soak, activity, gates, probes, vitest, check, replay]

requires:
  - phase: 07-01
    provides: Nine bit-exact v1.0 recordings with their comparison test, and npm run check
  - phase: 07-04
    provides: A soak runner that reads world.ballRadius
  - phase: 07-05
    provides: contactSlop(radius) in the soak runner
provides:
  - reportActivity(label, counts, required), which prints one [activity] line and throws at zero
  - SoakResult.activity and soakCounts(result), the flips and contacts of a soak run
  - ReactiveSoakWorld.contactCounts, contacts counted on the world's own router
  - An npm run check that fails unless four gates and eight probes each printed a line
affects: [07-07, 07-08, phase 8 ball rescale]

actuals:
  tokens: 11955
  tasks: 1
  commits: 1
plan_head_before: 0f7d8e1dbd0d59de3a7e9d4346fb87655fb01dde
plan_head_after: ca505e0c117f3a5e316280705628ac223556e6fa

tech-stack:
  added: []
  patterns:
    - "Every gate and probe ends with reportActivity, naming the counts it depends on"
    - "A RED control reports its failures, not its contacts"
    - "A world that routes its own events exposes contactCounts; the soak reads it and never drains it"

key-files:
  created:
    - src/harness/activity.ts
    - src/harness/activity.test.ts
  modified:
    - src/harness/soak.ts
    - src/harness/reactive-world.ts
    - src/harness/soak.gate.test.ts
    - src/harness/table-soak.gate.test.ts
    - src/harness/flipper-tunnel.gate.test.ts
    - src/harness/reactive-table-soak.gate.test.ts
    - src/harness/soak.test.ts
    - src/harness/table-soak.test.ts
    - src/harness/reactive-soak.test.ts
    - src/harness/flipper-tunnel.test.ts
    - src/harness/stability.test.ts
    - src/harness/root-shot.test.ts
    - src/harness/sling-pinch.test.ts
    - src/game/ball-search.table.test.ts
    - vitest.gate.config.ts
    - scripts/check.mjs

key-decisions:
  - "Every gate and probe reports its activity through reportActivity and fails at zero; npm run check also fails when one of the twelve printed no line"
  - "The short FLIP-04 green runs 3 s instead of 1 s, because in 1 s no case ever reached a bat; the FLIP-04 gate's own launch is unchanged and logged in deferred-items.md"

patterns-established:
  - "A green result is evidence only with a count above zero beside it"

# Copied from the plan's requirements field. Later plans in this phase share the IDs,
# so REQUIREMENTS.md keeps them pending until those plans finish.
requirements-completed: [MAINT-01, MAINT-02]

coverage:
  - id: D1
    description: "Each soak gate prints its flips, contacts and (with the rules live) kicks, and fails when one it depends on is zero"
    requirement: "MAINT-01"
    verification:
      - kind: integration
        ref: "npm run soak (4 of 4 pass, each with an [activity] line)"
        status: pass
      - kind: other
        ref: "Bat driver off, and contact counting off, in copies: npm run soak exits 1 with all four gates failing"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each of the eight probes prints its own count and fails at zero"
    requirement: "MAINT-01"
    verification:
      - kind: unit
        ref: "src/harness/activity.test.ts"
        status: pass
      - kind: integration
        ref: "npx vitest run src/harness src/game/ball-search.table.test.ts (121 of 121, 35 probe lines)"
        status: pass
    human_judgment: false
  - id: D3
    description: "npm run check fails when a gate or probe is silent, even if every test passes"
    requirement: "MAINT-01"
    verification:
      - kind: other
        ref: "sling-pinch without its reportActivity calls, in a copy: npm run check -- --only test exits 1 with 1600 tests passed"
        status: pass
    human_judgment: false
  - id: D4
    description: "Counting changes no play: the nine v1.0 recordings still match bit for bit"
    requirement: "MAINT-02"
    verification:
      - kind: integration
        ref: "src/harness/replay-v1.test.ts (soak-cases included)"
        status: pass
    human_judgment: false

duration: 9min
completed: 2026-12-23
status: complete
---

# Phase 7 Plan 06: Gates and Probes That Report What They Checked Summary

**All four soak gates and eight probes print an `[activity]` line with their counts and the ball radius, fail when a count they depend on is zero, and are required by `npm run check`**

## Performance

- **Duration:** 9 min
- **Started:** 2026-12-23T01:13:43Z
- **Completed:** 2026-12-23T01:22:39Z
- **Tasks:** 1 of 1
- **Files:** 18 changed (2 created, 16 modified)

## Accomplishments

- A gate that checks nothing can no longer pass. `runSoak` with no cases still says `passed: true`, and `reportActivity` rejects it.
- The new counts found such a test at once: the short FLIP-04 green never touched a bat (see Deviations).
- Counting changed no play. All nine recordings match, and the contact counts equal the ones in the plan's scratch version.

## Task Commits

1. **Task 1: Every gate and probe prints what it checked and fails at zero** - `ca505e0` (test)

## Check Results

`npm run check` on the committed code: exit 0.

| Check | Result |
|---|---|
| typecheck | exit 0, 13.0 s |
| lint | exit 0, 15.6 s |
| format | exit 0, 13.9 s |
| soak | exit 0, 16.3 s |
| test | exit 0, 35.0 s |

The four gates:

```
[activity] soak ball=0.2: flips=14940 wall=37668 flipper=36032
[activity] flipper-tunnel ball=0.2: flips=15167 wall=23063 flipper=4658
[activity] table-soak ball=0.2: flips=15078 wall=28918 chute=2965 slingshot=2076 flipper=3902 post=135 drain=108 bumper=2281 lane=239 rollover=45
[activity] reactive-table-soak ball=0.2: flips=15064 bumper=967 wall=19140 lane=289 slingshot=1494 flipper=4583 rollover=64 chute=2526 post=146 drain=34 kicks=832 postKicks=129
```

One line from each probe, of 35:

```
[activity] soak/green ball=0.2: flips=787 wall=2374 flipper=2861
[activity] table-soak/green ball=0.2: flips=785 bumper=96 wall=1862 lane=8 flipper=53 post=5 drain=3 chute=872 slingshot=173 rollover=3
[activity] reactive-soak/green ball=0.2: flips=785 bumper=54 wall=1013 rollover=6 slingshot=81 flipper=138 lane=5 post=12 drain=2 chute=7 kicks=56 postKicks=11
[activity] flipper-tunnel/green ball=0.2: flips=884 wall=1219 flipper=181
[activity] stability/dropped ball=0.2: contacts=166 restSteps=360
[activity] root-shot/table ball=0.2: keptLeft=17 keptRight=17
[activity] sling-pinch/left ball=0.2: flips=75 live=75
[activity] ball-search/left ball=0.2: nudges=4 searchKicks=1 drains=1
```

## Mutations

Each ran in a copy outside the repo, since deleted.

| Mutation | Result |
|---|---|
| Bat driver off in `runCase` | `npm run soak` exits 1, 4 of 4 gates fail |
| Contact counting off | `npm run soak` exits 1, 4 of 4 gates fail |
| No `reportActivity` in `sling-pinch.test.ts` | `npm run check -- --only test` exits 1, although all 1600 tests pass |

```
Error: soak: "flips" is 0, so this run proves nothing
Error: table-soak: "flips" is 0, so this run proves nothing
Error: flipper-tunnel: "flips" is 0, so this run proves nothing
Error: reactive-table-soak: "flips" is 0, so this run proves nothing
```

```
Error: soak: "wall" was never counted
Error: table-soak: "wall" was never counted
Error: flipper-tunnel: "flipper" was never counted
Error: reactive-table-soak: "wall" was never counted
```

```
test exit 0 33.7s FAILED: no [activity] line from sling-pinch
```

`flipper-tunnel` fails on `flipper` because the plan gives it no `wall` requirement. The two red controls from 07-01 still exit 1 (`red-control exit 3`, and `red-skip` with 23 skipped tests).

## Decisions Made

- `soakCounts(result)` is a small helper beyond the plan, so gates and probes do not each flatten the result.
- Tests that only call a function report nothing: the energy detector's teeth test, the circle check and the empty spawn region.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The short FLIP-04 green never touched a bat**
- **Found during:** Task 1, on the first run of the new counts
- **Issue:** `flipper-tunnel.test.ts` claims the fast bat never passes through the ball, but its 12 cases of 1 s had 139 wall contacts and none with a bat. With CCD on, the ball bounces off the thin wall above the bat.
- **Fix:** 3 s per case, the same as the gate. It now has 181 bat contacts. Seed, cases and speed are unchanged.
- **Limit of the fix:** those contacts come from 1 of the 12 cases, and the ball arrives at 3.0 m/s. The test is no longer empty, but it is weak.
- **Files modified:** `src/harness/flipper-tunnel.test.ts`
- **Committed in:** `ca505e0`

**2. The mutations ran in copies**, not in the working tree.

**Total deviations:** 1 auto-fixed bug, 1 change of method. **Impact:** no scope added, no game code changed.

## Issues Encountered

**The full FLIP-04 gate has the same weakness, and it is not fixed.** It says it flings the ball through the bat at 105 m/s. In all 210 cases the ball hits the thin wall first. Only 32 cases ever touch a bat, at 12.8 m/s at most. Its count is above zero (4658), so it passes the new rule. Changing its launch would change a calibrated gate, so it is in `deferred-items.md` for a decision, best before Phase 8 changes the ball.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 07-07 can start. Every line already names the ball radius, which is what its small-size runs read.
- Nothing was pushed.

---
*Phase: 07-updates-groundwork*
*Completed: 2026-12-23*

## Self-Check: PASSED

All 18 files exist and the commit is an ancestor of HEAD.
