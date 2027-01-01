---
phase: 09-new-targets
plan: 17
subsystem: gameplay
tags: [saucer, ball-save, kickback-grace, spinner, tilt, soak]

requires:
  - phase: 09-new-targets (09-12)
    provides: "BallLedger with roles; the grace belongs to the ball that was kicked"
  - phase: 09-new-targets (09-16)
    provides: "The saucer, the role held, onHold() and onRelease(), ReactiveSoakWorld({ saucer })"
provides:
  - "Ball save, kickback grace and lit spinner time stand still while a ball is held"
  - "Spinner.step(litStandsStill), false when left out"
  - "saucer.table.test.ts: 45 rows of event by moment, and a control that hangs"
  - "ReactiveSoakWorld.catches and .ejects; activity line reactive-soak/saucer"
affects: [09-18 saucer probes, 09-19 saucer look and sounds, 09-21 play session 1, Phase 10 longer hold, Phase 11 lock and second ball]

# chars/4 over the changed lines in src
actuals:
  tokens: 6546
  tasks: 2
  commits: 2
plan_head_before: 46d9bb080d88c700b48679412c730f249370d6d0
plan_head_after: 9b30511e24b6e38681aae4cb83db5fabc1cb8733

tech-stack:
  added: []
  patterns:
    - "A clock is told to stand still from outside: the session goes by the ball's role, the spinner by an argument"
    - "A clock that is a step number stands still when its end moves on with the step"
    - "The test keeps the ball above the cup until a fixed step, so events before the catch have a known place too"

key-files:
  created:
    - src/game/saucer.table.test.ts
  modified:
    - src/game/game-session.ts
    - src/game/spinner.ts
    - src/game/table-targets.ts
    - src/game/game-session.test.ts
    - src/game/spinner.test.ts
    - src/game/table-targets.test.ts
    - src/harness/reactive-world.ts
    - src/harness/reactive-soak.test.ts

key-decisions:
  - "The ball save stands still only while the ball it protects (activeBallId) is held, the grace only while the kicked ball is. With another ball in play both run on"
  - "A plate that turns during a hold keeps paying, and at the lit price while the lit time stands still"

patterns-established:
  - "A wait loop in a test has a bound, so that a broken rule fails instead of hanging the suite"

# The plan's requirements (SCOOP-01, COMBO-01) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "A save with 300 steps left and a grace with 200 steps left have as many left at the eject, and the save lamp keeps its phase"
    verification:
      - kind: unit
        ref: "src/game/game-session.test.ts#GameSession: the clocks stand still while a ball is held (09-17, D-19)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A spinner with 100 lit steps left has 100 left at the eject and blinks on; a turning plate goes on turning and paying"
    verification:
      - kind: unit
        ref: "src/game/table-targets.test.ts#TableTargets: the spinner while a ball is held (09-17, D-10, D-19)"
        status: pass
      - kind: unit
        ref: "src/game/spinner.test.ts#Spinner lit time (09-06, COMBO-01, D-10)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Nine events at five moments of the hold: the ball leaves on step 120 every time, for the points of its row"
    verification:
      - kind: integration
        ref: "src/game/saucer.table.test.ts#a held ball against every event at every moment (09-17, SCOOP-01, T-09-27)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A tilt with a held ball always reaches the next serve or game over; without the countdown it never does"
    verification:
      - kind: integration
        ref: "src/game/saucer.table.test.ts#a tilt and a held ball always end (09-17, D-19)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Fast balls with the saucer on the table are caught and sent off, and none escapes"
    verification:
      - kind: integration
        ref: "src/harness/reactive-soak.test.ts#reactive soak: the saucer (09-16, SCOOP-01)"
        status: pass
    human_judgment: false

duration: 14min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 17: A Held Ball Summary

**A second in the saucer costs the player nothing: the ball save, the kickback grace and the lit spinner time stand still while the ball is held. None of the nine tested events, at any of five moments, keeps the ball in the cup.**

## Performance

- **Duration:** 14 min
- **Started:** 2026-12-24T12:53Z
- **Completed:** 2026-12-24T13:07Z
- **Tasks:** 2
- **Files:** 9 in `src` (1 new)

## Task Commits

1. **Task 1: tracer, the clocks stand still** - `6fcede2` (feat)
2. **Task 2: held ball against every event** - `9b30511` (test)

## What was built

- `GameSession.tick()` skips the ball save while `activeBallId` is held, and moves `graceEndsAt` on by one while the kicked ball is.
- `Spinner.step(litStandsStill)` leaves the lit time alone and turns the plate. `TableTargets` passes `isHolding()`.
- No clock asks the saucer. The session goes by the role `held`, so a ball held for another reason is treated the same.

**Already there from 09-16:** the nudge, the ball search, `updateRoles()` and `activeBallId`. Those tests stand in `game-session.test.ts` and `table-targets.test.ts`. New here is the nudge with an untracked ball beside the held one.

## Verification Results

| Check | Result |
|---|---|
| New tests before the change | 9 failed. One of them also had a wrong count of its own, see Issues |
| Task 1 verify command | exit 0, 651 tests, replays included |
| `npm run check -- --build` on `9b30511` | **exit 0**, all seven checks exit 0 (test 65.3 s, soak 121.6 s) |
| Replays, both blocks | `replays=32 rows=42110` |
| Checksums of the recordings and both package files | unchanged |
| The four changed test files in `src/game` at 0.12 and 0.09 m | exit 0, 359 passed at each; the one skipped is 09-16's control for the 0.10 m ball |

**The table.** 9 events by 5 moments (hold steps 1, 59, 60, 119, 120) are 45 rows. Each expects the ball at rest in the cup up to step 119 and off with exactly (-0.85, 0) m/s on step 120. A row pays 2,500, or 29,000 with the bank cleared. Three events are placed so that their clock would run out on the named step without the pause (save, grace), or does run out there (bank reset).

**From a tilt with a held ball to the next serve** (cap 1,200 steps):

| Tilt on hold step | 1 | 59 | 60 | 119 | 120 |
|---|---|---|---|---|---|
| Steps to the next serve | **425 (3.54 s)** | 367 | 366 | 307 | 306 |

The longest is 416 steps with the 0.12 m ball and 423 with the 0.09 m one.

**Control:** with `targets.service` run only while the game is live, the table is still tilted after 5,000 steps, with the ball in the cup.

**Soak:** 10 cases of 5 s at up to 60 m/s, aimed at the cup: 6 catches, 5 ejects, no escape. One ball was still held when its case ended.

### Failing controls

Each change was made for real and taken back. All ten fail:

| Change | Fails in the table | Fails in session, spinner and target tests |
|---|---|---|
| Save runs on | 5 | 5 |
| Grace runs on | 5 | 1 |
| Save / grace stands still for any held ball | 0 / 0 | 1 / 1 |
| Lit time runs on | 0 | 1 |
| Plate stands still too | 0 | 2 |
| Held ball nudged | 9 | 2 |
| Held ball searched | 0 | 2 |
| Countdown only while live | 7 | 5 |
| Hold of 119 steps | 47 | 8 |

The table has no row for the lit spinner. The search shows nothing there because a hold of 120 steps ends before the search's 240 still steps.

## Decisions Made

- **Which ball counts.** The save stands still only while the ball it protects is held. With a second ball in play it runs on. One ball never shows the difference; Phase 11 will.
- **A turning plate pays the lit price during a hold.** This follows from D-10 and D-19 together. One pass gives at most 12 turns, so it cannot be stretched.

## Deviations from Plan

**1. [Rule 3 - Blocking] `src/harness/reactive-world.ts` changed, which is not in the plan's list.** It got the getters `catches` and `ejects`. The soak case has to require both, and the targets of that world are private. **Commit:** `9b30511`

**2. [Rule 1 - Bug] A wait loop in `table-targets.test.ts` (from 09-16) had no bound.** With the countdown tied to a live game it hung the test run instead of failing. It now fails after 120 steps. **Commit:** `9b30511`

**3. `src/game/orbits.test.ts` is in the plan's list and did not change.** Nothing about the orbits depends on a hold, apart from the bat touch that 09-16 covers.

**4. No separate failing-test commits.** The new tests of task 1 ran first and 9 failed.

**5. `scripts/check.mjs` did not change.** `reactive-soak/saucer` counts under the name `reactive-soak`, which is listed. So the check would not notice if only that line were missing; the test itself fails on zero catches or ejects.

**Commits on `master`**, as the brief for this phase says. Nothing was pushed.

## Issues Encountered

- One new test expected six paid turns within the hold. The sixth comes after it, so the test now expects five. The rule was right.
- The first run of the breakages stopped at the hanging test of deviation 2. The last two were run after the fix.

## Known Stubs

None new. The saucer still draws nothing until 09-19.

## User Setup Required

None.

## Next Phase Readiness

- **09-18:** `ReactiveSoakWorld` now has `catches` and `ejects`. The bot has no session, so the clocks do not matter to it, but its ball times have to leave the holds out as before. `makeGame()` in `saucer.table.test.ts` shows how to get a catch on a known step.
- **09-19:** during a hold the save lamp and the spinner's bolt keep their phase. Both blink from the lamps' own step count, so a blinking lamp goes on blinking for longer than its 240 steps. The plate can turn and tick during the warning tone.
- **Phase 10:** a longer hold needs no change to the clocks. The plan's cap of 1,200 steps from a tilt to the next serve includes the hold; 425 are used with 120. A ball held by something other than the saucer pauses save and grace through its role, but the lit time only through `TableTargets.isHolding()`.
- **Phase 11:** with one ball locked and one in play, save and grace run on for the one in play. The lit time stands still for any ball in the saucer, also with a second one in play. That may not be wanted then.

## Self-Check: PASSED

- Found: `src/game/saucer.table.test.ts`
- Found in history: `6fcede2`, `9b30511`
