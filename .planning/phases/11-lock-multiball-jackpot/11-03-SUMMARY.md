---
phase: 11-lock-multiball-jackpot
plan: 03
subsystem: rules
tags: [multiball, per-ball-state, orbits, bumpers, cooldown, rule-hooks]

requires:
  - phase: 11-lock-multiball-jackpot (11-01, 11-02)
    provides: "Closed sets on a frozen table with the lock rules off by name, and a held ball that stays solid beside another ball"
provides:
  - "PerBall (src/game/per-ball.ts): a number for each ball in four fixed places, with get, set, keep, clear and any"
  - "NO_BALL, exported from ball-ledger.ts"
  - "RuleHooks.onSwitch(kind, elementId, bank, ballId) and SessionTargets.onSwitch(kind, elementId, ballId); GameSession.onSwitch() has NO_BALL as default"
  - "Orbits with a bat touch per ball: onBat, onKick, reset and pass take the ball; resetAll() and keep()"
  - "Bumpers, slings, rollovers and inlanes with a cooldown per ball, and a list of balls to kick per element"
affects: [11-04, 11-05, 11-06, 11-07, 11-12, Phase 12]

# chars/4 over the diff of the four commits (85,757 characters).
actuals:
  tokens: 21439
  tasks: 3
  commits: 4
plan_head_before: c5aa42b8dcb9f272ebbf928dddd78c4aed5f66d4
plan_head_after: 76000a725516c06de288413609cf50ac4196b06a

tech-stack:
  added: []
  patterns:
    - "State of a ball lives in a PerBall, and the owner calls keep(balls) once per step"
    - "A wrapper around rule hooks passes all four values of onSwitch() on; a control names NO_BALL on purpose"
    - "A hit made by hand counts only for the ball whose id it carries"

key-files:
  created:
    - src/game/per-ball.ts
    - src/game/per-ball.test.ts
  modified:
    - src/game/ball-ledger.ts
    - src/game/orbits.ts
    - src/game/table-targets.ts
    - src/game/reactive-elements.ts
    - src/game/game-session.ts
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts
    - src/game/reactive-elements.test.ts

key-decisions:
  - "The ball id is required in TableTargets.onSwitch() too, so tsc names a wrapper that hands it too few values; only GameSession.onSwitch() has the default NO_BALL"
  - "One ball is queued for one kick per element and step, however often it is asked for, as before; a full list is an error"

patterns-established:
  - "PerBall for everything a ball earns or waits for, never one flag for the table"

# MBALL-05 stays open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "A catch or a launch of ball B leaves the orbit shot of ball A alone, from the bus to the score"
    requirement: MBALL-05
    verification:
      - kind: integration
        ref: "src/harness/compose-game.test.ts#ball A keeps its orbit shot while ball B is caught in the saucer"
        status: pass
      - kind: integration
        ref: "src/harness/compose-game.test.ts#ball A keeps its orbit shot while ball B is in the launch chute"
        status: pass
    human_judgment: false
  - id: D2
    description: "A bumper ends only the shot of the ball that hit it"
    requirement: MBALL-05
    verification:
      - kind: integration
        ref: "src/harness/compose-game.test.ts#a bumper that ball B hits ends the shot of B and leaves ball A its own"
        status: pass
      - kind: integration
        ref: "src/harness/compose-game.test.ts#control: hooks that drop the ball take the shot of ball A away too"
        status: pass
    human_judgment: false
  - id: D3
    description: "Each of the eight kinds of switch names its ball, and a turn of the spinner names none"
    requirement: MBALL-05
    verification:
      - kind: integration
        ref: "src/harness/compose-game.test.ts#every switch names its ball, and a turn of the spinner names none"
        status: pass
    human_judgment: false
  - id: D4
    description: "Two balls that hit one bumper or sling within its cooldown are both kicked and both score"
    requirement: MBALL-05
    verification:
      - kind: unit
        ref: "src/game/reactive-elements.test.ts#both hit one bumper on one step: two kicks, each away from the center"
        status: pass
      - kind: unit
        ref: "src/game/reactive-elements.test.ts#both through inlane 500 within 30 steps score twice, one ball twice only once"
        status: pass
      - kind: unit
        ref: "src/game/reactive-elements.test.ts#balls 1 to 500, one after the other, never fill the places (T-11-07)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Games with one ball are equal bit for bit in all three closed sets"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts (32 replays, 42,110 rows), replay-targets.test.ts (17, 43,237), replay-missions.test.ts (3, 23,283)"
        status: pass
    human_judgment: false

duration: 1h 33m
completed: 2026-12-26
status: complete
---

# Phase 11 Plan 03: Kicks, Cooldowns and Orbit Shots per Ball Summary

**Every scored switch carries the id of its ball, and the bat touch of the orbits, the cooldowns and the kicks belong to that ball. With one ball nothing changes: all three closed recording sets are equal bit for bit**

## Performance

- **Duration:** 1h 33m, a good part of it waiting for a quiet computer (see Issues Encountered)
- **Started:** 2026-12-26T19:49:03Z
- **Completed:** 2026-12-26T21:21:57Z
- **Tasks:** 3
- **Files modified:** 23 (2 new)

## Accomplishments

- With two balls on the table a catch, a launch or a bumper hit of one ball no longer takes the orbit shot of the other one. The orbit lamps are lit while any ball has a shot.
- Two balls that hit one bumper or sling on the same step, or up to 5 steps apart, are both kicked and both score. The same holds for the inlanes and rollovers within their 30 steps.
- No wrapper of the rule hooks drops the ball any more: the count of the plan went from 18 to 0.
- Rows R1 to R4 of 11-RESEARCH.md, question 3, are settled.

## Task Commits

1. **Task 1: Tracer. Ball A keeps its orbit shot while ball B is caught or launched** - `635688c` (refactor)
   - Repair of two sound tests that this commit broke - `1d4fbf3` (test)
2. **Task 2: Every switch names its ball, and a bumper ends only the shot of the ball that hit it** - `b83acda` (refactor)
3. **Task 3: Kicks and cooldowns for each ball** - `76000a7` (refactor)

## Red runs and controls

All three target tests failed on the code of before, on the planned assertion. Checker verdict each time: `RED_EVIDENCE_OK`.

| Task | Test | Expected | On the old code |
|------|------|----------|-----------------|
| 1 | B is caught in the saucer, A goes up a lane | 7,500 | 2,500 |
| 1 | B is in the launch chute, A goes up a lane | 5,000 | 0 |
| 2 | B hits a bumper, A goes up a lane | 5,000 for the shot of A | 0 |
| 3 | A and B hit bumper 200 on one step | 2 kicks | 1 |

- **Meaning of the red runs:** in each of them the one flag, or the one place for a kick, was taken by the other ball. That is the reason that was planned.
- **Task 2, control in the suite:** hooks that name `NO_BALL` instead of the ball take the shot of A away as well.
- **Task 3:** 17 of 77 tests of the file failed before the change.

## Results of the checks

| Check | Result |
|-------|--------|
| `npm run check` before the first change (c5aa42b) | exit 0: typecheck, lint, format, soak, test |
| Command of tasks 1 and 2, on the code of task 2 | 37 files, 1,386 tests passed |
| The same command on the code of task 3 | 37 files, 1,403 tests passed |
| `npm run check` on 76000a7 | typecheck, lint, format and soak exit 0. The unit stage failed on 10 time limits and on no assertion |
| `npm run check -- --only test` on 76000a7, computer quiet | exit 0 in 178.8 s |
| Wrappers that drop the ball | 0 |
| Recordings | `changed: none, edited in history: none` |

There is no single run of `npm run check` with exit 0 on the last commit. All five of its checks passed on that commit, in two runs. The 400 games of the scripted players gave the same scores to the last digit as before this plan.

## Files Created/Modified

- `src/game/per-ball.ts` - `PerBall`; a fifth ball throws
- `src/game/ball-ledger.ts` - exports `NO_BALL`
- `src/game/orbits.ts` - one touch per ball
- `src/game/table-targets.ts` - passes the ball on, `TargetRule.ball`, forgets balls that are gone
- `src/game/reactive-elements.ts` - `armedAt` and the list of balls to kick
- `src/game/game-session.ts` - the new parameter, and `NO_BALL` from the ledger instead of a private copy
- `src/harness/compose-game.ts`, `drain-bot.ts`, `saucer-bot.ts` - pass the ball on
- the test files beside them, the wrappers named in the plan, and the two files under Deviations

## Decisions Made

- **The id is required in `TableTargets.onSwitch()` as well.** The plan asks for it in the two interfaces. With it in the class, `tsc` found five of the wrappers by itself, because they called it with too few values.
- **One ball is queued once per element and step.** The bumpers get this from their cooldown. The center post has none, so without the check two reports of one overlap could have been two kicks.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Two sound tests gave the bat touch to a ball that is not there**
- **Found during:** Task 2, in the first run of the whole unit suite
- **Issue:** `cue-pipeline.test.ts` (t) and (u) push a bat hit of ball 999 and expect the orbit of another ball to pay. The plan names this case but not this file. They were red from `635688c` on, because the command of task 1 does not run them.
- **Fix:** the hit carries the id of the ball that goes up the lane.
- **Files modified:** src/sandbox/cue-pipeline.test.ts
- **Verification:** the file passes, and so does the whole suite
- **Committed in:** 1d4fbf3

**2. [Rule 3 - Blocking] Direct calls with too few values**
- **Found during:** Tasks 1 and 2
- **Issue:** `orbit-shots.test.ts` calls `Orbits` itself and had to change with task 1 already. `lamps.test.ts` (not in the plan's list) calls `targets.onSwitch("lane")` three times.
- **Fix:** the calls name their ball, or `NO_BALL`.
- **Files modified:** src/harness/orbit-shots.test.ts, src/render/lamps.test.ts
- **Verification:** `tsc --noEmit` without an error
- **Committed in:** 635688c, b83acda

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking), both in tests alone
**Impact on plan:** two more test files and one more commit. No change in what was built.

Details of the process:

- **Task 1 was committed without a green run of its command.** 36 of its 37 files passed. In the last one, `hold-release.test.ts`, which this plan does not touch, a `beforeAll` hit its limit of 30 s while another project used 14 of 16 cores. A copy outside the repo with a longer limit passed all 50 tests. A second try on exactly that commit also met only time limits. The command then passed on the code of task 2, which holds all of task 1.
- **Two test rigs changed with the rule.** `orbit()` in `table-targets.test.ts` took its ball off the table for one step, which now ends the bat touch; it moves the ball instead. Two cooldown tests in `reactive-elements.test.ts` had no ball on the table and have one now.
- **A fifth ball is no crash.** `PerBall` throws, and the collision bus catches and reports the errors of its listeners. The other four balls are kicked as usual, and a test shows it.
- **One commit per task**, as the brief asks: the failing tests have none of their own. The commits are on `master`, and nothing was pushed.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## Issues Encountered

A Java test run of another project loaded the computer several times (from 21:05 local time on). Every run that failed then failed on time limits, apart from the two sound tests above. That process was left alone, and the checks were repeated when the computer was quiet.

## Known Stubs

None.

## Next Phase Readiness

- Ready for the next plan. State of a ball goes into a `PerBall`, whose owner calls `keep(balls)` on every step.
- Still one for the whole table, as planned for later: the number of the shot and the sweep (R5), and `launching` with the kept spinner turns (R6). A second ball in the chute marks the spinner crossings of both balls.
- `madeUpHit()` without an id comes from ball 999. It scores and takes no touch from a ball of the game, and a bat touch of it counts for nobody.
- `GameSession.onSwitch()` called without a ball passes `NO_BALL` on, and a bumper then ends the shot of every ball.

## Self-Check: PASSED

All 23 files are there, and the commits `635688c`, `1d4fbf3`, `b83acda` and `76000a7` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-26*
