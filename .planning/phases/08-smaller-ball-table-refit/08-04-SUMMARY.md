---
phase: 08-smaller-ball-table-refit
plan: 04
subsystem: testing
tags: [soak, flip-04, flippers, sub-stepping, ccd, gates]

requires:
  - phase: 08-01
    provides: SoakConfig.driveBothBats, the driver that keeps a bat sweeping
  - phase: 07-08
    provides: The open proof box and batFirst
provides:
  - batSide and batSideChanged in containment.ts, which see a ball that comes out on the other side of a bat after any number of steps
  - SoakConfig.checkBatSides and the failure kind "flipper-side"
  - SoakConfig.dropOntoSweepingBat, a launch that meets a bat in mid-raise
  - SoakActivity.turningHits, printed by every soak
  - openBoxWorlds({ ballRadius })
  - A two-arm sub-stepping control on a turning bat at 0.12, 0.10 and 0.09 m
  - The FLIP-04 gate at play speeds for 0.2, 0.12, 0.10 and 0.09 m
affects: [08-06 hidden world step, 08-15 gate sizes after the pick, 08-18 deferred-items ledger]

actuals:
  tokens: 12100
  tasks: 2
  commits: 2
plan_head_before: 3b836cc66efcc0297934e01ec9cddddf04e6897f
plan_head_after: 8a1085b45a047086b003b992928d7b3bf660121b

tech-stack:
  added: []
  patterns:
    - "A new soak launch draws from a second random stream (case seed ^ 0x9e3779b9), so no existing case moves"
    - "A count of moving bats only counts motion the motor asked for, because a hard hit can spin a held bat"

key-files:
  created: []
  modified:
    - src/harness/containment.ts
    - src/harness/containment.test.ts
    - src/harness/soak.ts
    - src/harness/open-proof-box.ts
    - src/harness/flipper-tunnel.test.ts
    - src/harness/flipper-tunnel.gate.test.ts
    - src/harness/activity.test.ts
    - src/physics/substep.test.ts
    - src/physics/planck-world.ts

key-decisions:
  - "turningHits counts a first hit only when the bat turns the way its motor asks; bat speed alone also counted a held bat that the ball knocked away"
  - "A ball center exactly on a bat's line counts as side +1, so a stop on the line cannot hide a crossing"

patterns-established:
  - "The proof of sub-stepping is the CCD-off control on a sweeping bat, not the FLIP-04 gate, where CCD covers for it"

# Copied from the plan's requirements field. BALL-05 itself stays open until its other plans finish.
requirements-completed: [BALL-05]

coverage:
  - id: D1
    description: "A ball that ends up on the other side of a bat is caught, also when it sinks through over several steps"
    requirement: "BALL-05"
    verification:
      - kind: unit
        ref: "src/harness/containment.test.ts#batSide — a ball that comes out on the other side of a bat (7 tests)"
        status: pass
      - kind: other
        ref: "Mutation: the old check alone finds 0 failures in the control's off arm at every size, the side check 75, 140 and 185"
        status: pass
    human_judgment: false
  - id: D2
    description: "Sub-stepping protects the ball from a bat that is already turning: 0 of 1,000 get through with it, 75 to 185 without it"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "src/harness/flipper-tunnel.test.ts#FLIP-04 sub-stepping control — a bat that is already sweeping"
        status: pass
      - kind: other
        ref: "Mutation: sub-stepping on in both arms makes all three tests fail"
        status: pass
    human_judgment: false
  - id: D3
    description: "FLIP-04 drops the ball onto a sweeping bat at play speeds at four ball sizes; no ball changes sides and every first contact is a bat"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "npm run soak (four flipper-tunnel entries, 210 cases of 3 s each)"
        status: pass
      - kind: other
        ref: "Mutation: CCD and sub-stepping off gives 13, 36 and 50 side changes at 0.12, 0.10 and 0.09 m"
        status: pass
    human_judgment: false
  - id: D4
    description: "Existing soaks and the nine v1.0 recordings play as before"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "src/harness/replay-v1.test.ts (24 tests, 0 skipped)"
        status: pass
    human_judgment: false

duration: 10min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 04: Bats That Really Sweep Summary

**The bat gates now drop the ball onto a bat in mid-raise and see a ball that comes out on the other side. With sub-stepping no ball gets through in 1,000 cases per size; without it 75 to 185 do.**

## Performance

- **Duration:** 10 min
- **Started:** 2026-12-23T14:57:37Z
- **Completed:** 2026-12-23T15:06:59Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- Sub-stepping has a control that fails without it, on a bat that is really turning (07 WR-01).
- FLIP-04 runs at the speeds play can reach, at the proof box's 0.2 m and all three candidate sizes. No ball changes sides, and a bat is the first contact in all 840 cases.
- A slow sink through a bat is now a failure of kind `flipper-side`. The old check found none of the control's failures.
- The nine v1.0 recordings match. The other three soak gates give the same flips and contacts as in 08-01.

## Measurements

The control, CCD off in both arms, 1,000 cases of 30 steps, 12 to 20 m/s:

```
[activity] flipper-tunnel/turning-0.12 ball=0.12 speed=20 seed=24301 cases=1000: offFailures=75 onFailures=0 turningHits=732 offTurningHits=587
[activity] flipper-tunnel/turning-0.10 ball=0.1 speed=20 seed=24301 cases=1000: offFailures=140 onFailures=0 turningHits=759 offTurningHits=824
[activity] flipper-tunnel/turning-0.09 ball=0.09 speed=20 seed=24301 cases=1000: offFailures=185 onFailures=0 turningHits=778 offTurningHits=798
```

The gate (`npm run soak`), both protections on:

```
[activity] flipper-tunnel/0.20 ball=0.2 speed=16 seed=24301 cases=210: flips=14861 sweptCases=210 sweptBat0=112 sweptBat1=98 turningHits=76 flipper=23936 flipper0=12405 wall=27746 flipper1=11531 batFirst=210
[activity] flipper-tunnel/0.12 ball=0.12 speed=20 seed=24301 cases=210: flips=15947 sweptCases=210 sweptBat0=112 sweptBat1=98 turningHits=139 flipper=6759 flipper0=3486 wall=57888 flipper1=3273 batFirst=210
[activity] flipper-tunnel/0.10 ball=0.1 speed=20 seed=24301 cases=210: flips=16690 sweptCases=210 sweptBat0=112 sweptBat1=98 turningHits=155 flipper=7387 flipper0=2334 wall=60085 flipper1=5053 batFirst=210
[activity] flipper-tunnel/0.09 ball=0.09 speed=20 seed=24301 cases=210: flips=16735 sweptCases=210 sweptBat0=112 sweptBat1=98 turningHits=157 flipper=5701 flipper0=2000 wall=62238 flipper1=3701 batFirst=210
```

The gate file takes 10 s alone and 18 s beside the other gates. The three control tests take 4 to 5 s together.

Mutations, all undone:

| Change | 0.2 m | 0.12 m | 0.10 m | 0.09 m |
|---|---|---|---|---|
| Control, sub-stepping on in both arms | not run | 0, test fails | 0, test fails | 0, test fails |
| Control off arm, old check only | not run | 0 of 75 found | 0 of 140 | 0 of 185 |
| Gate, CCD and sub-stepping off | 0 through | 13 through | 36 through | 50 through |
| Gate, only sub-stepping off | 1 through | 0 through | 0 through | 0 through |

**What the gate does not show.** With CCD on, it hardly notices a broken sub-stepping guard: one ball gets through at 0.2 m and none at the small sizes. The entries at 0.2, 0.12 and 0.10 m also failed in that run, but the last two only because fewer first hits met a turning bat. At 0.2 m nothing gets through even with both protections off, because 16 m/s is too slow to show it. The proof of sub-stepping is the control, and the gate's header says so.

## Task Commits

1. **Task 1: Tracer, a turning bat and a check that sees the ball come out** - `5d707f3` (test)
2. **Task 2: FLIP-04 at play speeds, at four ball sizes** - `8a1085b` (test)

## Files Modified

- `src/harness/containment.ts` - `batSide`, `batSideChanged`
- `src/harness/soak.ts` - the new launch, check, failure kind and count
- `src/harness/open-proof-box.ts` - an optional ball radius
- `src/harness/flipper-tunnel.test.ts` - the new control; the header separates it from the old still-bat fling
- `src/harness/flipper-tunnel.gate.test.ts` - four sizes, new asserts, rewritten header
- `src/harness/containment.test.ts`, `src/harness/activity.test.ts` - unit cases, the new field
- `src/physics/substep.test.ts`, `src/physics/planck-world.ts` - comments only

## Decisions Made

- `turningHits` is stricter than the plan's wording; see deviation 1.
- A ball exactly on a bat's line counts as side +1. With a 0 there, a ball that stops on the line and then leaves on the far side would go unseen.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The turning count also counted bats the ball had knocked away**
- **Found during:** Task 1
- **Issue:** As worded in the plan, any bat faster than 15 rad/s during the hit counts. The old control, whose bat is held still, then reported 32 turning hits in 32 cases.
- **Fix:** Only motion the way the motor asks counts. The held-bat control now gives 0, which a test asserts. The control's numbers did not change. The gate's 0.2 m entry went from 85 to 76.
- **Files modified:** src/harness/soak.ts, src/harness/flipper-tunnel.test.ts
- **Committed in:** 5d707f3

**2. [Rule 3 - Blocking] `activity.test.ts` compares the whole activity object**
- **Found during:** Task 1
- **Fix:** Added `turningHits: 0` to the expected object. The file was not in the plan's list.
- **Committed in:** 5d707f3

**3. [Rule 2 - Missing critical] Two invalid setups stop with an error**
- **Found during:** Task 1
- **Issue:** `dropOntoSweepingBat` without `driveBothBats`, or at a speed for which the box is too low, would run a meaningless case.
- **Fix:** Both throw. The first has a test; the second has none.
- **Committed in:** 5d707f3

**4. [Rule 1 - Bug] A comment in `planck-world.ts` said the rotational guarantee is not shown yet**
- **Found during:** Task 2
- **Fix:** The comment now points to the controls. No code changed.
- **Committed in:** 8a1085b

---

**Total deviations:** 4 auto-fixed (2 bugs, 1 missing critical, 1 blocking)
**Impact on plan:** Small. Every floor the plan names is unchanged.

## Issues Encountered

- **The 0.2 m entry passes its 35% floor narrowly:** 76 turning hits, floor 73.5. The run is seeded, so it does not vary by itself. Six other seeds gave 77 to 94. A physics change can move it: with the hidden world step taken out of `addBall` it gave 87, and all four entries still passed.
- **My control numbers differ a little from the planner's** (75, 140, 185 against 85, 148, 177), because the cases are drawn from other random streams.

## User Setup Required

None.

## Next Phase Readiness

- 08-06 can take out the hidden step without failing this gate, by the trial above.
- 08-15 cuts the gate to 0.2 m and the shipped radius: one line each in `SIZES`.
- The sub-stepping row in PROJECT.md still says that nothing shows the protection. The held-bat and sink-through entries in 07 `deferred-items.md` are fixed but still say `status: open`; 08-18 closes that ledger.
- The full `npm run check` was not run. The plan leaves it to 08-06.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*

## Self-Check: PASSED
