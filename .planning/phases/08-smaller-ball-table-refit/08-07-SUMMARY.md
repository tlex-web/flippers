---
phase: 08-smaller-ball-table-refit
plan: 07
subsystem: testing
tags: [root-shot, sling-pinch, baseline, target-records, ship-check, speeds, tests]

requires:
  - phase: 08-05
    provides: withV1LowerTable and withV1Slings, the v1.0 lower table and slings as data
  - phase: 08-06
    provides: addBall without the hidden step, and the no-sling control with sensor slings
provides:
  - root-shot.ts, the frozen probe with table and ball radius as arguments, and dropX, which follows the sling
  - A frozen v1.0 baseline of exactly 10 of 142 that holds at every build size and after a change of feel
  - MIN_ROOT_SHARE, the 50% goal, judged at every ball size but the v1.0 one
  - TARGET_RECORDS, judgeTarget and recordsProblem, the rule for missed goals
  - ship-check.mjs, which says whether a size may ship
  - The BALL-03 speed table
affects: [08-08, 08-09 refit, 08-10, 08-11 session 1, 08-12, 08-13, 08-15, 08-18]

actuals:
  tokens: 18712
  tasks: 3
  commits: 4
plan_head_before: c164e8cea256f9143ae7508be35f6aba274fc2a2
plan_head_after: 16525d22eca76c789095c8f27f947f9420b75002

tech-stack:
  added: []
  patterns:
    - "A frozen baseline replaces the constants it depends on with vi.mock, so a retune cannot move it"
    - "A missed goal prints a [target] line and passes only on record"
    - "Expected speeds are written out as numbers, never read from the constants under test"

key-files:
  created:
    - src/harness/root-shot.ts
    - src/harness/root-shot-v1.test.ts
    - src/harness/target-records.ts
    - src/harness/target-records.test.ts
    - src/game/v1-speeds.test.ts
    - .planning/phases/08-smaller-ball-table-refit/ship-check.mjs
  modified:
    - src/harness/root-shot.test.ts
    - src/harness/sling-pinch.test.ts
    - src/game/game-session.test.ts

key-decisions:
  - "The probe builds each world with the ball size it measures; without that the v1.0 baseline changed with the build size"
  - "sling-pinch compares the old sling with a control that has the same drop point, which lowers the old sling's ratios on the refit table"
  - "An accepted miss prints ACCEPTED and never MISSED, because 08-12 reads MISSED at the shipped size as a failure"

patterns-established:
  - "Root share, cross shots, own-sling failures and liveness are separate assertions, and only the first two can be excused by a record"

# Copied from the plan's requirements field. Both stay open: later plans of this phase declare them too.
requirements-completed: [BALL-02, BALL-03]

coverage:
  - id: D1
    description: "The drop rule is fixed, and v1.0's table gives exactly 10 of 142 root flips at every build size"
    requirement: "BALL-02"
    verification:
      - kind: integration
        ref: "src/harness/root-shot-v1.test.ts#v1.0's lower table, slings, ball and feel clear exactly 10 of 142 root flips, with no own-sling failure"
        status: pass
      - kind: other
        ref: "Mutation: with the drop point 0.1 m further out it gives 10 of 171 and fails, at 0.2 and 0.10 m"
        status: pass
    human_judgment: false
  - id: D2
    description: "Below 0.2 m the probe fails when fewer than half of the root flips clear"
    requirement: "BALL-02"
    verification:
      - kind: other
        ref: "VITE_BALL_RADIUS_M=0.10 npx vitest run src/harness/root-shot.test.ts exits 1 with 60 of 198"
        status: pass
    human_judgment: false
  - id: D3
    description: "A missed goal passes only on record, reads MISSED, and is refused at the size that ships"
    requirement: "BALL-02"
    verification:
      - kind: unit
        ref: "src/harness/target-records.test.ts (9 tests, one per rule)"
        status: pass
    human_judgment: false
  - id: D4
    description: "ship-check.mjs passes only on a quoted yes, an answer to the replay question and no undecided miss"
    requirement: "BALL-02"
    verification:
      - kind: other
        ref: "17 cases on a scratch copy of the phase folder and the records"
        status: pass
    human_judgment: false
  - id: D5
    description: "Launch, nudge, bumper, slingshot and kickback match v1.0 at 0.2, 0.12, 0.10 and 0.09 m"
    requirement: "BALL-03"
    verification:
      - kind: integration
        ref: "src/game/v1-speeds.test.ts (12 tests, run at four sizes)"
        status: pass
    human_judgment: false
  - id: D6
    description: "The drop rule, bands, flip steps and the 50% stay as they are after this plan; no accepted record without the user's words; no spec.ts change here"
    verification: []
    human_judgment: true
    rationale: "The plan marks these prohibitions as judgment checks. Today: TARGET_RECORDS is empty, and spec.ts is in none of the four commits"

duration: 23min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 07: Frozen Root-Shot Probe and v1.0 Speeds Summary

**The root-shot measurement is fixed with its v1.0 result of 10 of 142, asks for 50% at every smaller ball, and lets a miss pass only on record; the five hit speeds are now compared with v1.0's written-out numbers**

## Performance

- **Duration:** 23 min
- **Started:** 2026-12-23T15:29:37Z
- **Completed:** 2026-12-23T15:52Z
- **Tasks:** 3
- **Files modified:** 9

## Accomplishments
- The drop point follows the sling of the table under test, and the rule was committed before any geometry changed.
- A miss of the 50% goal, or of the cross-shot cap, prints a `[target]` line. It passes only with an open record at a size that does not ship, or with a record the user accepted in words.
- `ship-check.mjs` answers whether a size may ship. Today it exits 1, because no session has taken place.
- All six speeds match v1.0 at all four ball sizes.
- 06.3 IN-02 is closed: rest flips stay sorted by where they were placed, because the v1.0 count and the 50% goal were both made that way. The header of `root-shot.ts` says so, and the probe prints how many would change group (14 of 108 at 0.2 m).

## The v1.0 baseline

```
[root-shot] TABLE_SPEC root flips (d < 0.25) clear 10/142 = 7%, on the bat 6/103 = 6%, ceiling with no slings 121/142 = 85%; gated 95, own-sling failures 0 (knocked down 0), opposite-sling contacts 29 (knocked down 0), timeouts 0, kept inlane 17/18, off-tip 10/11, rest flips outside their group 14/108
[root-shot-v1] root flips (d < 0.25) clear 10/142 = 7%, on the bat 6/103 = 6%; gated 95, own-sling failures 0 (knocked down 0), opposite-sling contacts 29 (knocked down 0), timeouts 0, kept inlane 17/18, off-tip 10/11, rest flips outside their group 14/108
```

At 0.10 m on today's table the probe fails as it should:

```
[target] root-share ball=0.1: MISSED 60 of 198 clear, goal at least 50%, not on record; root flips (d < 0.25) clear 60/198 = 30%, on the bat 25/93 = 27%, ceiling with no slings 114/198 = 58%
```

## The frozen probe on the refit formulas

Before the first commit I ran the probe once with 08-09's hinge, funnel, trough, sling and inlane formulas in `spec.ts`, and undid the change. All 13 tests passed at each size.

| Ball | Root share | On the bat | No slings | Kept inlane | Cross shots, down | Own-sling failures | v1.0 baseline |
|---|---|---|---|---|---|---|---|
| 0.12 m | 82 of 148 = 55% | 78 of 78 | 86 of 148 = 58% | 11 / 11 | 16, 0 | 0 | 10 of 142 |
| 0.10 m | 83 of 152 = 55% | 78 of 78 | 87 of 152 = 57% | 11 / 11 | 17, 0 | 0 | 10 of 142 |
| 0.09 m | 82 of 152 = 54% | 76 of 76 | 84 of 152 = 55% | 12 / 12 | 18, 0 | 0 | 10 of 142 |

These are the shares the planner measured.

## Speeds (BALL-03)

Measured at each size, in m/s:

| | v1.0 | 0.2 m | 0.12 m | 0.10 m | 0.09 m |
|---|---|---|---|---|---|
| Launch, tap | 3.183 | 3.183 | 3.183 | 3.183 | 3.183 |
| Launch, full charge | 11.937 | 11.937 | 11.937 | 11.937 | 11.937 |
| Nudge | 1.194 | 1.194 | 1.194 | 1.194 | 1.194 |
| Bumper | 5.5 | 5.443 | 5.443 | 5.443 | 5.443 |
| Slingshot, both sides | 4.5 | 4.473 | 4.473 | 4.473 | 4.473 |
| Kickback | 5.5 | 5.443 | 5.443 | 5.443 | 5.443 |

The three kicks are read one step after the hit, so gravity and damping have already taken a little. A kick may differ by 0.25 m/s in either direction, so a faster kick fails too.

## Checks that the tests can fail

| Change, undone afterwards | Result |
|---|---|
| Drop point 0.1 m further out | baseline 10 of 171, fails at 0.2 and 0.10 m |
| Baseline without the pinned numbers | still 10 of 142, so they are v1.0's |
| `FLIPPER_UP_SPEED` 34 | baseline still 10 of 142; the table probe prints 6 of 142 |
| Open record at 0.09 m (42 of 180) | all 6 tests pass, the line says MISSED |
| The same with 0.09 m as the size that ships | fails |
| `SLING_KICK_SPEED` 4.0 | both slingshot rows fail |
| `NUDGE_SPEED` times 0.9 | nudge rows fail, and the ball-search kick, which is the same number |
| Bumper 6, kickback 5; tap 0.41, full 1.49 | each row fails |

`ship-check.mjs`, on a scratch copy:
- **Passes:** quoted yes with F retire; the same with keep and Windows line ends; a no followed by a later yes; an accepted record whose words are in the file; an open record at another size.
- **Fails:** no 08-MEASUREMENTS.md; no verdict line; a later no; a yes without quotes; a yes with blank quotes; a yes to 0.2 m; no answer to F; F open; an open record at that size; accepted words that are not in the file; blank words; no session.

## Task Commits

1. **Task 1: Tracer, the frozen probe** - `5a639da` (test)
2. **Task 2: A missed goal passes only on record** - `8fb6f4c` (test, RED), `90e5fc6` (feat, GREEN)
3. **Task 3: The v1.0 speeds** - `16525d2` (test)

## TDD evidence

- **Task 2 RED:** all nine cases failed on their first assertion about the printed line, against a judge that returned an empty one. The classifier said `RED_EVIDENCE_OK`. None failed on an import or a type.
- **Task 2 GREEN:** 9 of 9 pass. No refactor commit.
- **Task 3:** there is no RED commit. The speeds have been right since phase 7, so the new tests passed at once. The changed constants in the table above show that each row can fail.

## Files Created/Modified
- `src/harness/root-shot.ts` - the probe: drop rule, placing, flipping, bands, sweep, controls
- `src/harness/root-shot.test.ts` - the asserts, the 50% goal, the `[target]` lines
- `src/harness/root-shot-v1.test.ts` - the frozen baseline with v1.0's feel
- `src/harness/sling-pinch.test.ts` - shares the drop point and the controls with the probe
- `src/harness/target-records.ts`, `src/harness/target-records.test.ts` - the records and their rule
- `src/game/v1-speeds.test.ts` - the speed table
- `src/game/game-session.test.ts` - the exact v1.0 impulses moved to the speed table
- `.planning/phases/08-smaller-ball-table-refit/ship-check.mjs` - may this size ship

## Decisions Made
- `judgeTarget` also takes the goal in words ("at least 50%"), so the printed line names it and the number stays in the probe only.
- A bad record (two for one goal and size, or accepted without words or session) fails every goal at every size, so it is seen before its size ships.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The v1.0 baseline changed with the build size**
- **Found during:** Task 1
- **Issue:** The baseline gave 9, 13 and 14 of 142 in builds with a 0.12, 0.10 and 0.09 m ball. The world sizes the bat's sub-steps by the smaller of its own ball size and the balls in it, and the probe had not told the world its ball size.
- **Fix:** The probe passes the ball radius to the world. The baseline is 10 of 142 at all three sizes.
- **Files modified:** src/harness/root-shot.ts
- **Committed in:** 5a639da

**2. [Rule 1 - Bug] The drop formula as written misses 0.6 by one bit**
- **Found during:** Task 1
- **Issue:** `0.86 - 0.2 - 0.06` is 0.5999999999999999 in floating point, and the plan asks for exactly 0.6.
- **Fix:** The two lengths are added first: `0.86 - (0.2 + 0.06)` is 0.6. The rule is the same.
- **Files modified:** src/harness/root-shot.ts
- **Committed in:** 5a639da

### Differences from the plan's text

- **One acceptance criterion cannot be met at 0.10 m.** The plan wants the whole probe to pass there on the old layout with an open record. That layout keeps 0 inlane flips per bat at 0.10 m (the plan's own table says so), and the plan also says that no record can excuse the liveness floor. With the record, the 50% test itself passes at 0.10 m and prints MISSED, and two liveness tests still fail. At 0.09 m, where 9 flips per bat are kept, the whole file passes with a record and fails when 0.09 m is the size that ships.
- **The old-sling control in sling-pinch has lower ratios than the plan names.** The plan let me add the table to the control's key. I also gave the old sling its own control with the same drop point, because on a refit table the two drops would differ by up to 0.2 m, and part of the ratio would come from that. On the refit formulas the control still fails at every size:

| Ball | Plan's ratio | Ratio with an equal drop, left / right | Pinched flips, left / right |
|---|---|---|---|
| 0.12 m | 2.53 | 1.890 / 1.890 | 9 / 9 |
| 0.10 m | 3.56 / 3.40 | 1.893 / 1.426 | 3 / 7 |
| 0.09 m | 3.46 | 1.311 / 1.311 | 6 / 6 |

- Task 2's second commit is `feat`, not `test`, because of the RED and GREEN order.

---

**Total deviations:** 2 auto-fixed (2 bugs), 1 criterion shown at another size
**Impact on plan:** None on scope. `spec.ts`, `scripts/check.mjs` and the packages are untouched.

## Issues Encountered
- On today's table the old-sling control does not fail at 0.10 m (ratio 1.000). The research says the same. It fails again on the refit formulas.

## User Setup Required
None.

## Next Phase Readiness
- 08-09 can refit the table. If a size stays under 50%, it adds an open record to `target-records.ts` and leaves `root-shot.ts` alone.
- The old-sling control has the least room at 0.09 m: 1.311 against a limit of 1.1. If a changed refit pushes it below, look at the control and not at the limit.
- `root-shot-v1` is not in the activity list of `scripts/check.mjs`, because this plan does not change that file. Until it is, a deleted baseline file would not turn the check red. 08-08 and 08-09 both edit the list.
- The full `npm run check` was not run. The plan leaves it to the start of 08-09.
- Still open for the user, asked in session 1: whether BALL-02 counts by the share as defined (about 55%), although about half of those flips are fired before the ball has reached the bat.

## Self-Check: PASSED

All nine files exist, all four commits are in the history of `master`, and the verify commands of the three tasks were run and gave the required exit codes. Every acceptance criterion passes except the one named above, which was shown at 0.09 m.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*
