---
phase: 09-new-targets
plan: 11
subsystem: gameplay
tags: [drop-bank, guide-wall, plunge, table-spec, probes, measurements]

requires:
  - phase: 09-new-targets (09-07)
    provides: "aimedFlip(), the orbit-shots probe"
  - phase: 09-new-targets (09-09)
    provides: "DROP_BANK_ELEMENTS, DropBank, setElementEnabled(), the bank rules in TableTargets"
  - phase: 09-new-targets (09-10)
    provides: "The orbit lamps, whose tests build TableTargets on the shipped table"
provides:
  - "TARGET_ELEMENTS starts with the guide 160 and the drop targets 720 to 722: the bank is on the shipped table"
  - "plunge-guide probe: 54 full plunges, 25 weaker launches, two failing controls, in test.activity"
  - "drop-bank.table.test.ts: real shots, a real ball in the way, every order of events, random runs"
  - "isJudgedGap(): gaps at the parts of Phase 9 are judged with the ball that ships"
  - "09-MEASUREMENTS.md with \"Full plunge\" and \"Bank\""
affects: [09-13 bank in the soaks, 09-14 look of the targets, 09-15 bank sounds, 09-21 play session 1, 09-22 changes after it]

# chars/4 over the diff of the five commits
actuals:
  tokens: 17722
  tasks: 3
  commits: 5
plan_head_before: 7872afb47a6f7364abe21b875f01d51d943d6b07
plan_head_after: 01ff0d33f17ca5ece73586daa533bf7b92a787a9

tech-stack:
  added: []
  patterns:
    - "A test of the skill shot counts what reaches onSwitch, not every contact on the bus"
    - "An extra ball placed beside the served one tests the bank in a whole game"

key-files:
  created:
    - src/harness/plunge-guide.test.ts
    - src/game/drop-bank.table.test.ts
    - .planning/phases/09-new-targets/09-MEASUREMENTS.md
  modified:
    - src/table/spec.ts
    - src/table/table-world.test.ts
    - src/harness/pads.test.ts
    - src/harness/table-gaps.ts
    - src/harness/table-gaps.test.ts
    - src/harness/orbit-shots.test.ts
    - src/sandbox/skill-shot-e2e.test.ts
    - src/sandbox/ball-size.test.ts
    - src/render/lamps.test.ts
    - src/game/table-targets.ts
    - src/game/table-targets.test.ts
    - src/game/orbits.ts
    - scripts/check.mjs

key-decisions:
  - "The guide keeps the planned shape although 19 of 8,465 plunges with a flip at any step miss the left bat (0 of 7,880 on the approved table)"
  - "The plunge test plays with the ball save off, because its bar would send a lost ball back up and hide the loss"
  - "Forbidden gaps at the guide or a target count only at 0.10 m; at 0.12 m there are two of 0.260 m"

patterns-established:
  - "After any change to the guide or the depth of a target, run plunge-guide.test.ts"

# The plan's requirements (TARG-01, TARG-02) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "Three targets stand on the left wall of the shipped table, solid and open, below the guide 160"
    verification:
      - kind: unit
        ref: "src/table/table-world.test.ts#(a) has the standard element inventory"
        status: pass
      - kind: integration
        ref: "src/harness/pads.test.ts#the reserved space holds what it was kept for"
        status: pass
    human_judgment: false
  - id: D2
    description: "Holds 76 to 81, bats at rest and flipped at 8 moments, touch no target and reach the left bat first"
    verification:
      - kind: integration
        ref: "src/harness/plunge-guide.test.ts"
        status: pass
    human_judgment: true
    rationale: "The changed plunge is reported to the user at play session 1 (D-03). A flip at 19 of 8,465 moments leads elsewhere"
  - id: D3
    description: "Real shots drop each of the three targets; a ball that rolls past or falls on the guide drops none"
    verification:
      - kind: integration
        ref: "src/game/drop-bank.table.test.ts#real shots at the bank (TARG-01)"
        status: pass
    human_judgment: false
  - id: D4
    description: "TARG-02 adjacency: the bank rises only when every ball is farther than its radius plus 0.02 m, and does not move it"
    verification:
      - kind: integration
        ref: "src/game/drop-bank.table.test.ts#a ball in the way of the bank (TARG-02, D-05)"
        status: pass
    human_judgment: false
  - id: D5
    description: "TARG-02 concurrency: serve, re-serve, tilt, drain and game over during the wait"
    verification:
      - kind: integration
        ref: "src/game/drop-bank.table.test.ts#the bank comes back in every order of events (TARG-02, D-05)"
        status: pass
    human_judgment: false
  - id: D6
    description: "The approved play is unchanged: 32 replays and the approved-table test, no recording touched"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts, src/harness/approved-table.test.ts"
        status: pass
    human_judgment: false

duration: 39min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 11: The Drop Bank on the Shipped Table Summary

**The three drop targets and their guide wall stand on the shipped table. All 54 tested full plunges pass them and reach the left bat first, but a flip at certain single moments can still send the ball elsewhere: 19 of 8,465 plunges, against 0 of 7,880 before.**

## Performance

- **Duration:** 39 min
- **Started:** 2026-12-24T07:23Z
- **Completed:** 2026-12-24T08:02Z
- **Tasks:** 3
- **Files:** 16 (3 new)

## Task Commits

1. **Task 1: tracer, bank and guide on the table** - `b6a82d0` (feat)
2. **Task 2: real shots, and a real ball in the way** - `1d9bf69` (test)
3. **Task 3: sizes and numbers** - `81a214d` (fix), `15bff24` (test), `01ff0d3` (docs)

## Verification Results

| Check | Result |
|---|---|
| Task 1 verify command, run again after the commit (tracer gate) | exit 0, 175 tests both times; on `01ff0d3` 179 tests |
| Task 2 verify command | exit 0, 133 tests |
| `npm run check -- --build --sizes`, first run, on `1d9bf69` | **exit 1**: only size-0.12, on the gaps of finding 2 |
| Second run, on `81a214d` | **exit 1**: three tests timed out in `test`, see Issues |
| Third run, on `15bff24` | exit 0 for all ten: typecheck, lint, format, soak, build, dev-server, the three sizes, test |
| Task 3 grep on 09-MEASUREMENTS.md | exit 0 |
| Recordings (checksums), package.json, package-lock.json, game-session.ts, both replay tests | unchanged |

### The numbers of the research came out again

| | Research | Here |
|---|---|---|
| Bot balls lost untouched, holds 76 to 80 | 0 of 300 | 0 of 300 |
| Bot balls that touch a target before the first bat | 0 | 0 of 300 |
| First bat | left | left, 300 of 300 |
| Real holds with a flip at 8 moments | 40 of 40 | 48 of 48, with hold 81 |
| Full charge, before | 2.62 s, 2.9 m/s | 2.62 s, 2.93 m/s |
| Full charge, after | 2.60 s, 3.6 m/s | 2.60 s, 3.60 m/s |
| Cross shots | 17 contacts, 0 knocked down | the same |

### Failing controls

| Control | Result |
|---|---|
| 1. Guide with slope 0.40 | all six holds drain after 2.47 to 2.63 s without a bat |
| 2. No guide | all six holds hit target 720 first, at 4.24 to 4.53 m/s |
| 8. Bank raised without the clear test, engine called directly | the ball at x 0.105 jumps 0.070 m in one step, at each target |
| The clear test taken out of `TableTargets` | 11 tests fail |
| Clear distance without the 0.02 m | 6 tests fail |
| A re-serve raises / a serve does not / game over does not | 1 / 2 / 1 tests fail |
| A serve keeps the old timer | 1 test fails |
| Timer only while the game is live | 4 tests fail |
| Hit rule without the speed limit | 1 test fails |
| Targets 0.18 m tall, which makes forbidden gaps at 0.10 m | the gap test fails |

The changes to the rules and to the spec were made for real and taken back.

## What a player sees at this commit

Looked at in pictures at 1440 x 900 and 345 x 700. The guide and the three targets are drawn as thin cyan lines on the left wall, like the cabinet, so they are not invisible. But a target that is down is still drawn, and the ball rolls through it. A hit pays, with no sound, message or movement of the target. 09-14 and 09-15 change that. Nothing was pushed.

## Findings

1. **"With the bats flipped at any moment" is not quite true.** At 8 moments per hold it holds. A one-off probe with a press begun at every step, in five lengths, found 19 of 8,465 plunges that did not reach the left bat first: 17 of hold 79, 2 of hold 77. 13 came to the right bat, and 6 drained, all with both bats held up to the end. None touched a target. The bats never touch those balls; they change the last digits of the path, and the guide magnifies them. The shape was not changed. For play session 1.
2. **At 0.12 m, a size that does not ship, two gaps are forbidden**, 0.260 m each: guide 160 to target 721, and target 720 to 722. A standing target fills each, and no ball was stuck there. At 0.09 m there are none.
3. **Hold 65 touches the guide**, off a bumper and long after its lane. The plan and the research say no hold below 76 does. It now also goes up over the left orbit line and pays nothing. That makes the four holds that D-11 names.
4. **Hold 76 changes most:** the left bat after 3.38 s at 2.14 m/s, before 2.66 s at 3.44 m/s.
5. **Orbit shots:** the guide costs the right bat 2 of its 17 paid shots (15, limit 9). The left bat keeps its 21.
6. **A slow ball never touches all three fronts.** The corner of the next target turns it off the wall after two. So that test starts balls beside each target.

## Decisions Made

- The plunge test plays with the ball save off. With it on, the bar sends most lost balls of control 1 back up to a bat.
- The presses last 24 steps, as in `orbit-shots.test.ts`, and the 8 moments are spread evenly from release to arrival.

## Deviations from Plan

**1. [Rule 3 - Blocking] Files that are not in the plan's list**
- `lamps.test.ts`: its stand-in got `setElementEnabled`. The method is now required in `TargetsWorld`, so the check in the constructor and its test are gone (`table-targets.ts`, `table-targets.test.ts`).
- `orbit-shots.test.ts` and the comment in `orbits.ts`: hold 65, finding 3.
- `ball-size.test.ts`: its ball now falls back onto the plunger and lay there to the end. The test launches it again, as a player would.
- `table-gaps.ts` and its test: the rule for sizes that do not ship.
- **Commits:** `b6a82d0`, `81a214d`

**2. `table-targets.ts` changed in Task 1, not in Task 2.** No case of Task 2 showed a gap in the rules.

**3. Task 3 has two more commits before its own.** The size check and the slow run needed changes in tests.

**4. No separate failing-test commits.** The plan gives one commit per task.

**Commits on `master`**, as the brief for this phase says. No setting was changed.

## Issues Encountered

**The unit suite comes close to its time limits on a busy machine.** In the second full check it took 111 s instead of 55 to 61, and three tests ran out of time: the launches in `skill-shot-e2e.test.ts` (limit 30 s, 2.3 s alone), the flips in `orbit-shots.test.ts` (60 s, 6.9 s alone) and one in `drain-bot.test.ts` (5 s, 0.7 s alone). None failed an expectation. In normal full runs the first one takes 25 to 27 s, and it took 12 and 24 s on the commit before this plan. No limit was raised. My own new test took 47 s in that run, so it now follows each shot for 2.5 s instead of 10. Later plans add more tests, so this will come back.

## Known Stubs

Fallen targets are still drawn (`src/render/static-layer.ts`, case `target`). The plan declares this state, and 09-14 ends it.

## User Setup Required

None.

## Next Phase Readiness

- **Before 09-14 nobody should play this state**, and nothing may be pushed.
- 09-13: the soaks pass with the bank up (escapes 0, early drains sent back 143 of 183 and 132 of 168). `isJudgedGap()` is the rule for its eight target states at other sizes.
- 09-21: "Full plunge" in 09-MEASUREMENTS.md has the sentence for the user. Finding 1 belongs beside it.
- 09-22: a guide of another slope needs `GUIDE_SLOPE`, the vertices in `table-world.test.ts` and `drop-bank.test.ts`, and a new run of `plunge-guide.test.ts`.
- 09-12 may edit `game-session.ts`; this plan did not.

## Self-Check: PASSED

- Found: `src/harness/plunge-guide.test.ts`, `src/game/drop-bank.table.test.ts`, `09-MEASUREMENTS.md`
- Found in history: `b6a82d0`, `1d9bf69`, `81a214d`, `15bff24`, `01ff0d3`
