---
phase: 09-new-targets
plan: 06
subsystem: gameplay
tags: [spinner, orbits, session, rules, table-spec, replays]

requires:
  - phase: 09-new-targets (09-01)
    provides: "composeGame(), the one place where rules are wired"
  - phase: 09-new-targets (09-05)
    provides: "BallPaths, Spinner, TableTargets and the closed kind lists with orbit in them"
provides:
  - "SessionTargets and GameSession.attachTargets(): the way from the session to the rules of the new parts"
  - "A spinner that either inlane lights for 720 steps, 1,000 points per turn while lit"
  - "Orbit lines 740 and 741 at y 1.75 and the module Orbits: 5,000 per bat shot up a lane"
  - "Getters for lamps and HUD: getSpinnerLampPhase, isOrbitLit, getOrbitCount, getLastOrbitId, getOrbitAge"
  - "A bus listener in TableTargets, silent with targetRules: false"
affects: [09-07 real shots, 09-08 spinner look and sound, 09-09 drop bank, 09-10 orbit lamps, 09-13 soak, 09-16 saucer, 09-17 held ball]

# chars/4 over the diff of the two code commits
actuals:
  tokens: 16135
  tasks: 2
  commits: 2
plan_head_before: 0180f7b16a6a47935f520c49ffa4667a21118b6d
plan_head_after: c388be0f58681cdf5456f66dd5f21f7d12c4ff5c

tech-stack:
  added: []
  patterns:
    - "Rules that need session state implement SessionTargets and are called directly, after the session's own work"
    - "Presentation gets ages in step ends, never step numbers of another clock"

key-files:
  created:
    - src/game/orbits.ts
    - src/game/orbits.test.ts
  modified:
    - src/game/game-session.ts
    - src/game/spinner.ts
    - src/game/table-targets.ts
    - src/game/tuning.ts
    - src/table/spec.ts
    - src/harness/compose-game.ts

key-decisions:
  - "The session calls one attached SessionTargets directly, in the same step, after its own work for the event"
  - "SessionTargets has a sixth call, onReServe: the ball save's re-serve keeps the spinner lit and clears the bat touch of the orbits"
  - "With targetRules: false TableTargets gets no router and the session no collaborator, so it hears nothing"

patterns-established:
  - "isOrbitLit() is the test the rule itself makes; a lamp reads it and nothing else"

# The plan's requirements (COMBO-01, ORB-01, SPIN-02) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "Either inlane lights the spinner for exactly 720 step ends, 480 steady and 240 blinking, and a turn then pays 1,000"
    verification:
      - kind: unit
        ref: "src/game/spinner.test.ts#Spinner lit time, src/game/table-targets.test.ts#an inlane lights the spinner"
        status: pass
      - kind: integration
        ref: "src/harness/compose-game.test.ts#an inlane lights the spinner"
        status: pass
    human_judgment: false
  - id: D2
    description: "A tilt or a lost ball ends the lit time in the same step, a ball-save re-serve does not"
    verification:
      - kind: integration
        ref: "src/harness/compose-game.test.ts#an inlane lights the spinner"
        status: pass
    human_judgment: false
  - id: D3
    description: "The session tells its collaborator each event once, in order, and does the same to the world with and without one"
    verification:
      - kind: unit
        ref: "src/game/game-session.test.ts#GameSession tells the rules of the targets"
        status: pass
    human_judgment: false
  - id: D4
    description: "A bat shot up either orbit lane pays 5,000 once; coming down, after a bumper or sling, or not live it pays nothing"
    verification:
      - kind: unit
        ref: "src/game/orbits.test.ts, src/game/table-targets.test.ts#orbit shots"
        status: pass
      - kind: integration
        ref: "src/harness/compose-game.test.ts#orbit shots"
        status: pass
    human_judgment: false
  - id: D5
    description: "No recorded ball takes another way with lines 740 and 741 on the table"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts#the shipped table without its new solid parts"
        status: pass
    human_judgment: false

duration: 20min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 06: The Lit Spinner and the Orbit Shots Summary

**Either inlane now lights the spinner for 6 s at 1,000 points a turn, and a bat shot up either orbit lane pays 5,000 once. The session tells the new rules about serve, lost ball, tilt and switches in the step they happen. All replays stay bit-identical in both blocks.**

## Performance

- **Duration:** 20 min
- **Started:** 2026-12-24T05:07Z
- **Completed:** 2026-12-24T05:27Z
- **Tasks:** 2
- **Files:** 16 (2 new)

## Accomplishments

- `GameSession.attachTargets()` takes one optional `SessionTargets`. Each call comes after the session's own work, so the getters already show the new state.
- `Spinner` counts its lit time in `step()`. The step of the inlane pass is step 1, step 720 is the last lit one.
- `Orbits` holds one flag for both lanes. `TableTargets` sets it from bat contacts on the bus and clears it on bumper and sling hits from the session.
- Nothing of this has a lamp, a sound or a HUD text yet. In the browser only the score shows it.

## Task Commits

1. **Task 1: tracer, an inlane lights the spinner and the session tells the rules** - `bc6c24f` (feat)
2. **Task 2: a bat shot up the lane pays 5,000 once** - `c388be0` (feat)

## Verification Results

| Check | Result |
|---|---|
| Task 1, new tests before the change | 34 failed, on the missing methods and constants |
| Task 1 verify command, run again on bc6c24f (tracer gate) | exit 0, 444 tests in 16 files, `replays=32 rows=42110` |
| Task 2, new tests before the change | 32 failed |
| Task 2 verify command | exit 0, 555 tests in 19 files, `replays=32 rows=42110`, `approved-table: elements=24 values=41` |
| `npm run check` on c388be0 | exit 0: typecheck, lint, format, soak (81 s) and test (44 s) all exit 0 |
| `npm run check -- --only build,dev-server,size-0.12,size-0.09` | exit 0 for all four |
| The three changed rule test files at a ball of 0.12 and 0.09 m | 173 passed at each, 6 skipped (the launches of 09-05, measured at 0.10 m) |
| Recordings, package.json, package-lock.json | checksums unchanged |
| Session tests from before this plan | pass without an edit; the diff of that file only adds lines |

**Failing controls.** Each change was made for real and taken back:

| Change | Result |
|---|---|
| Lit time one step shorter | 5 tests fail |
| A second inlane pass adds its time | 2 tests fail |
| No `onBallLost` call / no `onTilt` call | 4 / 2 tests fail |
| Collaborator attached with `targetRules: false` | 4 tests fail |
| Coming down pays too | 3 tests fail |
| The flag stays after an award | 5 tests fail |
| Bumpers and slings ignored | 7 tests fail |
| `isOrbitLit()` without the live check | 3 tests fail |
| Bus listener with `targetRules: false` | 1 test fails |
| Right line up to x 3.1, into the chute | 3 tests fail |
| No `onReServe` call | 2 tests fail |
| **Target rules on in the second replay block** | **passes, see the first finding** |

## Findings

1. **No recorded ball pays an orbit or a lit turn.** With the rules on, the second replay block still passes. As in 09-05, the recordings say nothing about these rules, only that the lines move no ball. The unit and composition tests carry them.
2. **No real flip has been played against the orbit rule here.** The composition tests use a real inlane pass, a real bat contact and a ball sent up the left lane by an impulse. Shots from the bats are 09-07's proof.
3. **The orbit flag can be on while the ball rests on the plunger.** That needs a bat shot that drifts over the chute wall without passing an orbit line. The rule would then pay, so the lamp would be right about the rule, but 09-UI-SPEC says "off on the plunger". How often it happens was not measured. For 09-10.
4. **The launch held 51 steps** (09-05, finding 2) pays no orbit, because no bat has touched the ball. It still pays its 200 spinner points. Both lines end at `RIGHT_LANE_LINE_END_X`, so 09-07 can shorten them in one place.

## Decisions Made

- `getOrbitAge()` is 0 at the end of the award's own step. It goes on over a re-serve and a tilt, and is -1 once the ball is lost.
- Orbits are paid before the spinner in `service()`, which is the order a shot up the right lane meets them.
- `TableTargets.onGameOver()` is empty for now: the last ball was lost before. 09-09 needs it for the bank.

## Deviations from Plan

**1. [Rule 2 - Missing behavior] A sixth call, `onReServe()`**
- **Found during:** Task 2
- **Issue:** The plan clears the orbit flag on a serve and calls `onServe` never in `reServe()`. A ball that a bat had touched before a saved drain would then come back to the plunger with the flag on. 09-UI-SPEC wants the arrows dark on the plunger and before the first bat touch.
- **Fix:** `reServe()` calls `onReServe()` as its last line, and `TableTargets` resets only the orbit flag there. The lit spinner stays, as planned. D-11 is unchanged. The planner's list of what clears the flag gains the re-serve.
- **Effect on later plans:** every `SessionTargets` in a test needs this method. For the bank (D-05) it does nothing.
- **Commit:** c388be0

**2. [Rule 2 - Missing check] `targetRules: false` also covers the new ways in**
- **Fix:** the router parameter of `TableTargets` may be null, and `composeGame` gives null and attaches nothing when the rules are off. `replay-scenarios.test.ts`, which is not in the plan's file list, checks that no scenario attaches anything then.
- **Commits:** bc6c24f, c388be0

**3. No separate failing-test commits.** The plan gives one commit per task. The tests of both tasks were written and run first, and they failed.

## Issues Encountered

None.

## Known Stubs

None. `onGameOver()` is empty on purpose, see above.

## User Setup Required

None.

## Next Phase Readiness

- 09-07 can count orbits through `getOrbitCount()` and `TargetFeedback.onOrbit`.
- 09-09: contacts of the targets go into `TableTargets.onEvent`, which today reads only bats. The bank rises in `onServe`, not in `onReServe`.
- 09-16: a catch has to clear the flag too, with `orbits.reset()`.
- 09-17: the lit time counts at the top of `Spinner.step()`, which can take "stands still" as an argument.

## Self-Check: PASSED

- Found: `src/game/orbits.ts`, `src/game/orbits.test.ts`
- Found in history: `bc6c24f`, `c388be0`
