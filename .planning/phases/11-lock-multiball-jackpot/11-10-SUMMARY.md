---
phase: 11-lock-multiball-jackpot
plan: 10
subsystem: rules
tags: [multiball, jackpot, ranks, missions, saucer, orbit]

requires:
  - phase: 11-lock-multiball-jackpot (11-07)
    provides: "saucerUse() with a jackpot, getSaucerUse() and getCatchUse(), Ranks as a constant of its own in composeGame()"
  - phase: 11-lock-multiball-jackpot (11-09)
    provides: "onBallsLeft(1), the step on which Double Dawn ends"
provides:
  - "JACKPOT_POINTS = 40,000, JACKPOT_STEP_POINTS = 20,000, LAST_CHANCE_STEPS = 360 and MISSION_RESUME_STEPS = 1200 in tuning.ts"
  - "Multiball: isJackpotLit(), isLastChance(), getLastChanceLeft(), getJackpotValue(), getLastJackpot(), getJackpotNumber(), getJackpotCount(), getJackpotAge(), getRelitCount(), getRelitAge(), didJackpotPromote()"
  - "new Multiball(table, bank, missions, ranks), with the one Ranks object of the missions"
  - "Missions.freezeForLock(), and a mission clock that stands from the lock to the end of multiball"
affects: [11-11, 11-12, 11-14, 11-15, 11-18, Phase 12]

# chars/4 over the diff of the three commits (83,741 characters).
actuals:
  tokens: 20935
  tasks: 3
  commits: 3
plan_head_before: 4dccba8adc6dcbcfab4c3277b4c090b086b4036b
plan_head_after: 307c5255278ce9026cc24c76c374c37dff822961

tech-stack:
  added: []
  patterns:
    - "A countdown whose last step still counts: the light goes out at the top of the next step, and readers at a step end already see that no time is left"

key-files:
  created: []
  modified:
    - src/game/multiball.ts
    - src/game/multiball.test.ts
    - src/game/multiball.table.test.ts
    - src/game/missions.ts
    - src/game/missions.test.ts
    - src/game/missions.table.test.ts
    - src/game/tuning.ts
    - src/game/ranks.ts
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts

key-decisions:
  - "getJackpotNumber() keeps the count of a multiball until the next lock or game, so that the sound of a jackpot from the last chance still knows its number; getJackpotValue() is 40,000 again as soon as nothing can be collected"
  - "The age of a relight ends with the turn, a tilt and the next Double Dawn, not when the jackpot is collected; a reader asks isJackpotLit() too"

patterns-established:
  - "catchOf(g, id), sitOut(g, id), shootOrbit(id, side, offBat) and lockLit(id) in multiball.table.test.ts play a catch, its hold, an orbit and a lock of one certain ball"
  - "missions.table.test.ts runs its rows with the rules of the lock off and on (SWITCH)"

# JACK-01 and MBALL-04 stay open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "The jackpot is lit from the first step of Double Dawn, a catch collects it on top of its 2,500, and a paid orbit on either side lights it again; no other shot does"
    requirement: JACK-01
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#the jackpot of Double Dawn (JACK-01, 11 D-18 to D-21)"
        status: pass
    human_judgment: false
  - id: D2
    description: "40,000 to 140,000 for six in a row, 40,000 again in the next multiball, one promotion per game, none at rank 5"
    requirement: JACK-01
    verification:
      - kind: unit
        ref: "src/game/multiball.test.ts#what a jackpot pays, and whom it promotes (JACK-01, 11 D-18 to D-21)"
        status: pass
      - kind: integration
        ref: "src/game/multiball.table.test.ts#what the jackpots of a multiball are worth (JACK-01, 11 D-19, D-21)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A jackpot lit at the end of multiball can be collected for 360 steps in play; the catch on step 360 pays and the one on step 361 starts a mission"
    requirement: JACK-01
    verification:
      - kind: unit
        ref: "src/game/multiball.test.ts#the last chance for a lit jackpot (JACK-01, 11 D-23)"
        status: pass
      - kind: integration
        ref: "src/game/multiball.table.test.ts#the last chance for a lit jackpot (JACK-01, 11 D-23)"
        status: pass
    human_judgment: false
  - id: D4
    description: "An orbit and a catch on one step count in that order"
    requirement: JACK-01
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#an orbit and a catch on one step, by two balls (JACK-01, ordering)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The time of a mission stands from the lock to the end of multiball, with at least 10 s left, and each mission can be completed meanwhile by either ball"
    requirement: MBALL-04
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#a mission waits while multiball lasts (JACK-01, MBALL-04, 11 D-25, D-26)"
        status: pass
      - kind: unit
        ref: "src/game/missions.test.ts#the time that a lock leaves (11 D-26)"
        status: pass
    human_judgment: false
  - id: D6
    description: "For one ball nothing changed: the 80 rows of the missions pass with the switch off and on, and all three closed recording sets are equal bit for bit"
    verification:
      - kind: integration
        ref: "src/game/missions.table.test.ts#every mission to every ending (10 D-13, D-14, MISS-05)"
        status: pass
      - kind: integration
        ref: "src/harness/replay-v11.test.ts (32 replays, 42,110 rows), replay-targets.test.ts (17, 43,237), replay-missions.test.ts (3, 23,283)"
        status: pass
    human_judgment: false

duration: 38 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 10: Jackpot, Last Chance and Waiting Missions Summary

**Double Dawn has a jackpot at the saucer that starts at 40,000, grows by 20,000 and comes back with an orbit. If it is lit when a ball is lost, it can be collected for 3 more seconds. The time of a mission stands still from the lock to the end of multiball**

## Performance

- **Duration:** 38 min, 13 of them for the full check
- **Started:** 2026-12-27T03:29:02Z
- **Completed:** 2026-12-27T04:07Z
- **Tasks:** 3
- **Files modified:** 10

## Accomplishments

- Two balls have something to do: one collects at the saucer, the other brings the jackpot back through an orbit lane.
- The first jackpot of a game promotes, over the same ladder as the missions. Two games in one test show that it promotes once in each.
- The last chance counts 360 steps in play. A hold does not use it up, an orbit does not change it, and a tilt, the last ball, a new game or a used lock ends it at once.
- Multiball costs no mission its time. One with 3 s left, or in its hidden grace, has 10 s from the step of the lock on.

## Task Commits

1. **Task 1: Tracer. Two jackpots in one multiball, with an orbit between them** - `734b0e7` (feat)
2. **Task 2: Value, last chance and the rows on the edge** - `04ab511` (feat)
3. **Task 3: A mission waits while two balls are on the table** - `307c525` (feat)

The tracer's command was run again on `734b0e7` before task 2 began: 3 files, 169 tests passed.

## Red runs and controls

Checker verdict for all three records: `RED_EVIDENCE_OK`. Missing methods stood there as stubs, so that the tests failed on their assertions.

| Task | Target test | Expected | Before the change |
|------|-------------|----------|-------------------|
| 1 | Lit from the start, collected, brought back | next jackpot 40,000 | 0 (3 of 49 tests failed) |
| 2 | The last chance is over after 360 steps | lit, 359 left after a step | not lit, 0 left (18 of 201 failed) |
| 3 | Locked with 20 s left | 2,400 steps with two balls in play | 2,398 (16 of 734 failed) |

- **Meaning of the red runs:** no jackpot was known, it went out with the multiball, and the clock ran as soon as no ball was held. Those are the planned reasons.
- **Values and promotions of task 2** passed at once, because task 1 had built them. They are covered by the broken rules below.

**Control that the plan asks for:** without the further condition in `composeGame()` the clock runs with two balls in play, and the first row fails:

```
locked with 20 s left, its time stands from that step to the end, then it runs
two balls in play and none held, step 0:
expected { left: 2398, seconds: 20, …(1) } to deeply equal { left: 2400, seconds: 20, …(1) }
```

**One rule broken at a time**, by hand and not committed:

| Broken rule | Tests that fail |
|-------------|-----------------|
| The jackpot is dark at the start | 38 |
| Every orbit counts as a relight | 5 |
| An orbit lights it in the last chance too | 6 |
| Each jackpot pays the same | 10 |
| The number goes on into the next multiball | 3 |
| Every jackpot counts as a promotion | 7 |
| A paid jackpot stays lit | 27 |
| No last chance | 18 |
| A last chance without a lit jackpot | 5 |
| The last chance is one step longer | 14 |
| Its last step does not pay | 6 |
| Its time runs during a hold | 4 |
| It survives a tilt, the turn and the game | 3 |
| It survives a lock | 1 |
| The age of a jackpot ends with the ball | 1 |
| Mission before jackpot | 15 |
| Two rank ladders | 3 |
| The clock asks the session alone | 7 |
| It stands only while a ball is locked | 7 |
| It stands in the last chance too | 6 |
| No time added at the lock | 6 |
| 10 s with the grace included | 11 |
| Always 10 s | 7 |
| Time without a mission | 1 |

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1 | 3 files, 169 tests passed |
| Command of task 2 | 2 files, 201 tests passed |
| First command of task 3 | 39 files, 1,929 tests passed |
| `npm run check` on the code of `307c525` | exit 0: typecheck, lint, format, soak (465 s), test (203 s) |
| Closed sets | equal: 32 replays (42,110 rows), 17 (43,237), 3 (23,283) |
| Recordings | `changed: none, edited in history: none` |

The full check ran with 6 workers after a wait for a quiet computer, just before the commit of task 3 and on the same code. It includes the whole `npm test`.

## Files Created/Modified

- `src/game/multiball.ts` - the jackpot, its last chance and its value
- `src/game/missions.ts` - `freezeForLock()`
- `src/game/tuning.ts` - four values
- `src/game/ranks.ts` - the comment that said nobody calls `onJackpot()`
- `src/harness/compose-game.ts` - one ladder for both, and the further condition of the clock
- the five test files beside them

## Decisions Made

- **`getJackpotNumber()` stands until the next lock or game.** The sound of 11-15 rises with it, also for a jackpot from the last chance. `getJackpotValue()` is 40,000 again as soon as nothing can be collected.
- **`getRelitAge()` does not end when the jackpot is collected.** Whoever shows `JACKPOT LIT` asks `isJackpotLit()` too.

## Deviations from Plan

None in what was built. The values of D-19 are those of the plan. Details of the process:

- **The mission rows with the switch on start behind the first lock of the game.** Clear the Shutters takes two targets, and those light the first lock, so the next catch would lock its ball instead of starting a mission. The test therefore sets the private field `firstLock` to false after each start. Later locks take two whole banks, which no row clears.
- **All of the main describes of `missions.table.test.ts` run with both switches**, not only the 80 rows. The three controls run with it off.
- **Four tests of earlier plans changed, because the rules did:** a catch in Double Dawn is a jackpot now, a lock ends the grace of a mission, the time of a mission stands in Double Dawn (the comparison of 11-09 with and without a lost ball), and after the loss of one ball the next catch is the last chance first.
- **`src/game/multiball.test.ts` changed in task 1 and `src/game/tuning.ts` in task 2 already**, although the plan lists them for the other one. The first needed the new constructor, the second the length of the last chance.
- **The full check ran before the commit of task 3, not after it**, as in 11-09.
- **One commit per task**, on `master`, with none for a red run. Nothing was pushed.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## Issues Encountered

One new test failed for a reason of its own: it put a ball aside in a straight line over the cup, and the rules rightly caught it. The test now takes another way.

## Known Stubs

None.

## Next Phase Readiness

- **For 11-11:** a tilt ends jackpot, last chance and all ages on its step. The clock of a mission now stands in Double Dawn, so nothing is left to do there.
- **For 11-12:** the players can read `isJackpotLit()`. The jackpot has no upper limit (D-19).
- **For 11-14:** on the last step of the last chance a catch still pays, but at its end `isJackpotLit()` is already false and `getLastChanceLeft()` is 0. Rays and message end there. `getSaucerUse()` says `"jackpot"` for the whole last chance and `"lock"` if a lock is lit meanwhile.
- **For 11-14, the frozen time:** `Multiball.isActive()` says when it stands. `getSecondsLeft()` already gives the time the mission goes on with.
- **For 11-15:** count with `getJackpotCount()`, promotion with `didJackpotPromote()`, pitch with `getJackpotNumber()` (1 for the first), relight with `getRelitCount()`. The start of Double Dawn lights the jackpot too and is no relight.

## Self-Check: PASSED

All 10 files are there, and the commits `734b0e7`, `04ab511` and `307c525` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
