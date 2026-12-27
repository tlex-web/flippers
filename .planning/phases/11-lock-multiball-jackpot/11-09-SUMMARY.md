---
phase: 11-lock-multiball-jackpot
plan: 09
subsystem: rules
tags: [multiball, ball-save, ball-queue, plunger, lamp-phase]

requires:
  - phase: 11-lock-multiball-jackpot (11-05)
    provides: "The queue of owed balls, the start without a key, isDrainSaved() and onBallsLeft()"
  - phase: 11-lock-multiball-jackpot (11-07)
    provides: "Multiball with the phases none, locked and running, and getStartAge()"
provides:
  - "MULTIBALL_SAVE_STEPS = 1200 and MULTIBALL_SAVE_GRACE_STEPS = 240 in tuning.ts"
  - "Multiball.isDrainSaved() for the whole of Double Dawn, and getSaveLampPhase()"
  - "Multiball.onBallsLeft(1) ends Double Dawn; getEndCount() and getEndAge()"
  - "GameSession: a ball saved while another one is locked is owed to the player, not started by itself"
affects: [11-10, 11-11, 11-12, 11-14, 11-15, 11-18, Phase 12]

# chars/4 over the diff of the three commits (54,212 characters).
actuals:
  tokens: 13553
  tasks: 3
  commits: 3
plan_head_before: 3e186e02a7ca5d28eafe26e8fc11e67e16389e4e
plan_head_after: 93a6d540e13756007738785b50505dd0409e47de

tech-stack:
  added: []
  patterns:
    - "The age of an event is the clock of everything that follows from it, so nothing can start it afresh"
    - "That something costs nothing is shown by the same turn with and without it, compared step by step"

key-files:
  created: []
  modified:
    - src/game/multiball.ts
    - src/game/multiball.test.ts
    - src/game/multiball.table.test.ts
    - src/game/tuning.ts
    - src/game/game-session.ts
    - src/game/game-session.test.ts

key-decisions:
  - "The age of the end of Double Dawn is gone after the turn, a tilt or a new game; its count only goes up and leaves out a tilt and the last ball"
  - "Who starts a saved ball is decided on the step of its drain and does not change while it waits"

patterns-established:
  - "doubleDawn(g) in multiball.table.test.ts gives a multiball with both balls still; drainAt(age, ...ids) lets balls drain on one certain step of it"

# MBALL-02 and MBALL-03 stay open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "A ball lost 300 and again 900 steps after the start comes back, starts by itself after 12 steps of rest and takes the approved way to the left bat"
    requirement: MBALL-03
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#tracer: it is fed, starts by itself, takes the approved way, and comes back again"
        status: pass
    human_judgment: false
  - id: D2
    description: "A drain at step 1,439 is saved and one at 1,440 is not, also for two balls at once, a busy chute and balls that came back before"
    requirement: MBALL-03
    verification:
      - kind: unit
        ref: "src/game/multiball.test.ts#a drain 1,439 steps after the start is saved, and one after 1,440 is not"
        status: pass
      - kind: integration
        ref: "src/game/multiball.table.test.ts#the limits of the save (MBALL-03, 11 D-12, D-13, D-16, D-17, D-24)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The phase of the save lamp is steady to step 959, blinking to 1,199 and off from 1,200 on, and off after a tilt"
    requirement: MBALL-03
    verification:
      - kind: unit
        ref: "src/game/multiball.test.ts#the lamp is steady to step 959, blinks to 1,199 and is dark from 1,200 on"
        status: pass
      - kind: integration
        ref: "src/game/multiball.table.test.ts#the lamp says so at every step, from the lock on"
        status: pass
    human_judgment: false
  - id: D4
    description: "The center post kicks no ball in multiball"
    requirement: MBALL-03
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#the center post kicks no ball: one over it drains, and is back in the chute"
        status: pass
    human_judgment: false
  - id: D5
    description: "A ball that falls back into the chute starts by itself, costs nothing and uses no save"
    requirement: MBALL-03
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#a ball in play that falls back into the chute (11 D-16, D-43)"
        status: pass
    human_judgment: false
  - id: D6
    description: "A ball saved while the other one is locked waits for the player"
    requirement: MBALL-03
    verification:
      - kind: unit
        ref: "src/game/game-session.test.ts#one saved while another ball is locked is the player's: fed without a mark (11 D-08)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Losing one of two balls ends multiball and changes no other value of the turn, wherever the other ball is; the last ball ends the turn once"
    requirement: MBALL-02
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#losing one of two balls costs nothing (MBALL-02, 11 D-22, D-24)"
        status: pass
    human_judgment: false
  - id: D8
    description: "All three closed recording sets are equal bit for bit"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts (32 replays, 42,110 rows), replay-targets.test.ts (17, 43,237), replay-missions.test.ts (3, 23,283)"
        status: pass
    human_judgment: false

duration: 45 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 09: Ball Save and End of Double Dawn Summary

**In Double Dawn every drained ball comes back for 10 seconds and 2 more that nobody sees, and starts by itself. After that, losing one of two balls ends the multiball and nothing else**

## Performance

- **Duration:** 45 min, about 12 of them waiting for a quiet computer and 21 for the two full checks
- **Started:** 2026-12-27T02:37:04Z
- **Completed:** 2026-12-27T03:22Z
- **Tasks:** 3
- **Files modified:** 6

## Accomplishments

- A lost ball is back on the plunger on the step of its drain when the chute is free, and starts after 12 steps of rest on the way approved in Phase 9.
- The save counts from the one start, so returned balls cannot make it longer.
- A turn that loses a ball and the same turn without the loss have the same values on each of the next 200 steps: score, counters, inlanes, tilt, rank, mission, lock, bank and lamp.
- The ball that is left plays on from every place: owed, on the plunger, in the cup or in the field.
- With nobody at the bats, real drains bring balls back in time, then one is lost, then the turn ends.

## Task Commits

1. **Task 1: Tracer. A ball drains, comes back, starts by itself and plays on** - `6b31d94` (feat)
2. **Task 2: The limits of the save, the queue, and a ball that falls back into the chute** - `32157b8` (feat)
3. **Task 3: Losing one of two costs nothing, and the turn ends with the last ball** - `93a6d54` (feat)

The tracer's command was run again on `6b31d94` before task 2 began: 2 files, 91 tests passed.

## Red runs and controls

Checker verdict for all three records: `RED_EVIDENCE_OK`. Missing methods stood there as stubs, so that the tests failed on their assertions.

| Task | Target test | Expected | Before the change |
|------|-------------|----------|-------------------|
| 1 | A ball lost at step 300 comes back | 1 save | 0 (2 of 22 tests failed) |
| 2 | A ball saved while the other one is locked | nobody starts it (-1) | it starts by itself (11 of 298 failed) |
| 3 | Multiball ends on the step of the loss | phase `none`, 1 end | `running`, 0 ends (12 of 147 failed) |

- **Meaning of the red runs:** the rules brought no ball back, the session marked every saved ball, and the rules ignored that one ball was left. Those are the planned reasons.
- One failure in each of the red runs of tasks 2 and 3 was also a mistake in the new test itself: it picked the wrong one of two balls, and it put a third ball on the table too early. Both were put right before the change was judged.

**Control that the plan asks for:** a save that starts afresh with each returned ball fails 6 tests, among them the one of the limits:

```
two balls that came back make the save no longer, and the ball that is left has none
a drain 1,439 steps after the start is saved, and one after 1,440 is not:
expected [ [ +0, true ] ] to deeply equal [ [ +0, true ], [ 1440, false ] ]
```

**Control in the suite:** rules that end the turn with the first lost ball fail the comparison of the two turns.

**One rule broken at a time**, by hand and not committed:

| Broken rule | Tests that fail |
|-------------|-----------------|
| The save lasts one step longer | 6 |
| No grace | 6 |
| The lamp blinks a step late | 2 |
| Every saved ball starts by itself | 1 |
| A ball that falls back waits for the player | 7 |
| An owed ball is forgotten when the save runs out | 3 |
| Two balls left end it too | 3 |
| One ball left ends it while a ball is locked | 4 |
| The end of the turn counts as an end | 4 |
| The age of the end outlives the turn | 3 |
| An owed ball is not counted as left | 1 |
| The end takes the marks of waiting balls | 3 |
| A lost ball resets the bonus counters | 2 |
| A lost ball fails the mission | 4 |
| A bank cleared in Double Dawn counts for the lock | 4 |

## Results of the checks

| Check | Result |
|-------|--------|
| `npm run check` on `3e186e0`, before any change | exit 0 (soak 454 s, test 156 s) |
| Command of task 1 | 2 files, 91 tests passed |
| Command of task 2, with `compose-game.test.ts` | 4 files, 367 tests passed |
| First command of task 3 | 39 files, 1,663 tests passed |
| `npm run check` on the code of `93a6d54` | exit 0: typecheck, lint, format, soak (445 s), test (152 s) |
| Closed sets | equal: 32 replays (42,110 rows), 17 (43,237), 3 (23,283) |
| Recordings | `changed: none, edited in history: none` |

Both full checks ran with 6 workers after a wait for a quiet computer. The second one ran just before the commit of task 3, on the same code.

## Files Created/Modified

- `src/game/multiball.ts` - the save, its lamp phase and the end of Double Dawn
- `src/game/tuning.ts` - the two times of the save
- `src/game/game-session.ts` - `oweSaved()`: who starts a saved ball
- the three test files beside them

## Decisions Made

- **`getEndAge()` is -1 again after the turn, a tilt or a new game**, like the other ages. `getEndCount()` leaves out a tilt and the last ball, because the plan ends the phase there without them.
- **Who starts a saved ball is settled on the step of its drain.** It keeps its mark when multiball ends while it waits.

## Deviations from Plan

None in what was built. Details of the process:

- **`src/harness/compose-game.test.ts` did not change**, although the plan lists it. The rows of task 3 need a lock and a running multiball, and the rig for that is in `multiball.table.test.ts`.
- **`src/game/multiball.test.ts` changed in task 1 already:** one row there said that Double Dawn saves no ball.
- **The full check ran before the commit of task 3, not after it**, so that a broken test elsewhere would have been found first.
- **One test more than the rows of the plan:** Double Dawn with nobody at the bats, with real drains.
- **"Lost while a third report comes"** needs a busy chute with one ball still owed. Two balls cannot do that, so the test puts a third one there.
- **One commit per task**, on `master`, with none for a red run. Nothing was pushed.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## Issues Encountered

None.

## Known Stubs

None from this plan. `Multiball.getSaucerUse()` still hands `false` to `saucerUse()` for the jackpot, until 11-10.

## Next Phase Readiness

- **For 11-10:** `onBallsLeft()` is the step on which a lit jackpot gets its last chance, and `getEndAge()` counts from there. That age does not stand still while a ball is held, but D-23 asks for that, so the last chance needs a count of its own.
- **For 11-11:** the clock of a mission still runs in Double Dawn as soon as no ball is held.
- **For 11-14:** nobody reads `getSaveLampPhase()` of the multiball yet. The session's own lamp phase is off from the lock on, so the ring stays dark in Double Dawn until then.
- **For presentation:** a saved ball raises `getSaveCount()` and `getReserveCount()` and sets `getLastSaveStep()`, as a save with one ball does. The start without a key still makes no sound.
- **Test rig:** `doubleDawn(g)`, `drainAt(age, ...ids)`, `fallBack(id)`, `untilOwnStart(cap)` and `followToBat(id)` in `multiball.table.test.ts`.

## Self-Check: PASSED

All 6 files are there, and the commits `6b31d94`, `32157b8` and `93a6d54` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
