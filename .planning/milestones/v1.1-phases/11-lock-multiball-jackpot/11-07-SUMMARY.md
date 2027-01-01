---
phase: 11-lock-multiball-jackpot
plan: 07
subsystem: rules
tags: [multiball, lock, saucer, missions, composition]

requires:
  - phase: 11-lock-multiball-jackpot (11-01)
    provides: "The switch lockRules in composeGame()"
  - phase: 11-lock-multiball-jackpot (11-02)
    provides: "A held ball that is solid while another ball is on the table"
  - phase: 11-lock-multiball-jackpot (11-05)
    provides: "GameSession.lockBall(), attachMultiball() and the queue of owed balls"
provides:
  - "src/game/multiball.ts: Multiball, MultiballPhase, MultiballTable, with the phases none, locked and running"
  - "Multiball.getSaucerUse() for the next catch and getCatchUse() for the one of this step"
  - "saucerUse() with four inputs, SaucerUse with jackpot, Missions.isReady() and its third, optional constructor argument"
  - "Saucer.holdOpen() and releaseSoon(), HoldRules.isHoldOpen()"
  - "LOCK_FIRST_TARGETS and LOCK_BANKS in tuning.ts, multiball in the result of composeGame()"
affects: [11-09, 11-10, 11-11, 11-12, 11-14, 11-15, Phase 12]

# chars/4 over the diff of the three commits (91,412 characters).
actuals:
  tokens: 22853
  tasks: 3
  commits: 3
plan_head_before: b35caf4466fce7c1a80c342d3fe94617b6e9efe3
plan_head_after: 8788e4c154a2f74ddfd3169dbb92fae46a77de56

tech-stack:
  added: []
  patterns:
    - "A hold without an end is asked for on every step (isHoldOpen()), never commanded, so the rules cannot forget to end it"
    - "Listeners of the session are chained in pairs with inOrder(first, second); the second one gives the multiplier"

key-files:
  created:
    - src/game/multiball.ts
    - src/game/multiball.test.ts
    - src/game/multiball.table.test.ts
  modified:
    - src/game/tuning.ts
    - src/game/missions.ts
    - src/game/missions.test.ts
    - src/game/saucer.ts
    - src/game/saucer.test.ts
    - src/game/table-targets.ts
    - src/game/table-targets.test.ts
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts
    - src/harness/replay-scenarios.test.ts

key-decisions:
  - "Double Dawn starts only when a ball is in play and one is held, both as the session sees them after its tick()"
  - "getLockProgress() is 0 while the lock is lit; isLockLit() says that both are done"

patterns-established:
  - "A test on the composed game compares what a new ball would reset in one object (kept()), beside the same steps without a lock"

# LOCK-01 and MBALL-01 stay open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "In the composed game two fallen targets light the lock, a catch locks the ball and feeds a second one"
    requirement: LOCK-01
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#the second target lights the lock on its step, and a catch locks the ball"
        status: pass
    human_judgment: false
  - id: D2
    description: "A full plunge starts Double Dawn on the step on which the second ball is clear of the chute, and the first ball is sent off 60 steps later"
    requirement: MBALL-01
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#a full plunge starts it on the step on which the second ball is clear of the chute"
        status: pass
    human_judgment: false
  - id: D3
    description: "The first lock counts targets over the whole game, each later one banks, and nothing that fell meanwhile counts later"
    requirement: LOCK-01
    verification:
      - kind: unit
        ref: "src/game/multiball.test.ts (79 tests)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Weak plunges, a minute on the plunger and a chute that is not free change nothing"
    requirement: MBALL-01
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#the second ball waits for the player (MBALL-01, 11 D-08, D-11)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The second ball resets no counter, inlane light, tilt level or ball number, has no skill shot, and the running ball save ends"
    requirement: MBALL-01
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#the second ball is no new ball of the game (MBALL-01, 11 D-08 to D-10)"
        status: pass
    human_judgment: false
  - id: D6
    description: "With the switch off nothing changes: all three closed sets are equal bit for bit, and their games never call the new rules"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts (32 replays, 42,110 rows), replay-targets.test.ts (17, 43,237), replay-missions.test.ts (3, 23,283), replay-scenarios.test.ts"
        status: pass
    human_judgment: false

duration: 23 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 07: Lock, Second Ball and the Start of Double Dawn Summary

**In the composed game two fallen targets light the lock, a catch keeps the ball in the cup, the player launches a second one, and Double Dawn begins. All of it sits behind `lockRules`, which stays off, and the three closed recording sets are equal bit for bit**

## Performance

- **Duration:** 23 min
- **Started:** 2026-12-27T00:29:08Z
- **Completed:** 2026-12-27T00:52Z
- **Tasks:** 3
- **Files modified:** 13

## Accomplishments

- The whole way from a hit on a target to the first ball leaving the cup works with real hits, a falling ball and key edges.
- The first lock of a game counts fallen targets over all balls. Each later one needs two cleared banks, and what fell meanwhile is never counted afterwards.
- The saucer can hold a ball without a time limit. The hold ends by itself as soon as the rules no longer ask for it, with the usual warning and eject.
- One function decides what a catch does, `saucerUse()`. Lamps can ask it on every step, also with the switch off.

## Task Commits

1. **Task 1: Tracer. Two targets, a catch, a plunge, and the first ball is sent off** - `efa0880` (feat)
2. **Task 2: What lights the lock, and how long it lasts** - `8ac1fc9` (feat)
3. **Task 3: Lock before mission, weak plunges, and nothing that a new ball would reset** - `8788e4c` (test)

The tracer's command was run again on `efa0880` before task 2 began: 6 files, 194 tests passed.

## Red runs and controls

Checker verdict for both records: `RED_EVIDENCE_OK`. The missing methods stood there as empty stubs, so that the tests failed on their assertions.

| Task | Target test | Expected | Before the change |
|------|-------------|----------|-------------------|
| 1 | The second target lights the lock, and a catch locks the ball | progress 1 after the first target | 0 (3 of 3 tests failed) |
| 2 | A later lock: two banks | lit | not lit (19 of 79 tests failed) |

- **Meaning of the red runs:** nothing counted a target in the first, and only the first lock was known in the second. Both are the planned reasons.
- **Task 3** needed no change in the code, so its tests had no red run on the code as it was. Instead each rule was broken once by hand (below).

**Control that the plan asks for:** with the seen count of clears stored only outside of multiball, 4 tests fail, among them "a bank cleared while Double Dawn runs counts for nothing, then or later":

```
after one more target: expected { lit: false, progress: 1, …(1) } to deeply equal { lit: false, progress: +0, …(1) }
```

**One rule broken at a time**, over the three test files of task 3 (222 tests), none of it committed:

| Broken rule | Tests that fail |
|-------------|-----------------|
| A drain while a ball is locked is not saved | 1 |
| The locked ball has the usual hold | 10 |
| Double Dawn starts with the ball still on the plunger | 11 |
| Mission before lock | 14 |
| `releaseSoon()` ends any hold | 28 |
| The ball save goes on after the lock | 1 |
| The feed resets counters and skill shot | 2 |
| Fed onto a ball in the chute | 1 |
| The ball sent off first is never forgotten (R12) | 1 |

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1 | 6 files, 194 tests passed |
| Command of task 2 | 1 file, 79 tests passed |
| First command of task 3 | 39 files, 1,611 tests passed |
| `replay-scenarios.test.ts` | 53 tests passed |
| `npm test` on the code of `8788e4c` | exit 0 in 88 s, 117 files, 3,814 tests passed |
| `tsc --noEmit`, `eslint .`, `prettier --check .` | exit 0 |
| Closed sets | equal: 32 replays (42,110 rows), 17 (43,237), 3 (23,283) |
| Recordings | none changed |

`npm run check` with the soak was not run. The plan puts it at the start of 11-09.

## Files Created/Modified

- `src/game/multiball.ts` - the rules of the lock and of the start
- `src/game/multiball.test.ts` - the rules by themselves, beside real missions
- `src/game/multiball.table.test.ts` - the same in the composed game
- `src/game/missions.ts` - `saucerUse()` with four inputs, `isReady()`, and who says what a catch is used for
- `src/game/saucer.ts`, `src/game/table-targets.ts` - the hold without an end
- `src/harness/compose-game.ts` - the wiring, and `Ranks` as a constant of its own
- `src/game/tuning.ts` - `LOCK_FIRST_TARGETS = 2`, `LOCK_BANKS = 2`
- the test files beside them, and `replay-scenarios.test.ts`

## Decisions Made

- **The start needs a ball in play and a held one.** That is what D-11 says, and it uses both arguments of `tick()`.
- **Progress is 0 while the lock is lit.** The plan gives it as 0 or 1, and `isLockLit()` says that both are done.
- **The saucer is told on every step without an open hold that it may end.** `releaseSoon()` does nothing to a hold with an end, so no question about the state of the hold was needed.

## Deviations from Plan

None in what was built. Details of the process:

- **Task 1 knew only the first lock.** The rule for the later ones came with task 2, so that task 2 had a real red run. The constructor got `bank` there too.
- **`src/game/multiball.ts` did not change in task 3**, although the plan lists it.
- **Three tests more than the rows of task 3:** a target that falls on the step of the catch, a catch without a lit lock, and the first of two targets kept over a drain. The first two are edges that the plan's truths name.
- **The chute that is not free** is made up: the test feeds a ball there by hand, because a game never has one at a lock.
- **One commit per task**, on `master`, with none for a red run. Nothing was pushed.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## Issues Encountered

None.

## Known Stubs

All three are planned, and none can be reached in the shipped game while `lockRules` is off.

| Place | Today | Comes with |
|-------|-------|------------|
| `Multiball.onBallsLeft()` in `src/game/multiball.ts` | does nothing, so the phase stays `running` until the last ball is gone | 11-09 |
| `Multiball.isDrainSaved()` | false while Double Dawn runs: no ball is saved | 11-09 |
| `Multiball.getSaucerUse()` | hands `false` to `saucerUse()` for the jackpot | 11-10 |

## Next Phase Readiness

- Ready for 11-09, whose first step is `npm run check` on the joined tree.
- For 11-09: a ball that drains while the other one is locked comes back, but still with the mark that starts it by itself. That plan gives it to the player instead. The test "a ball save that still runs ends with the lock" does not look at the mark, so it holds either way.
- For 11-10: `ranks` is a constant in `composeGame()` now. The clock of a mission still runs in Double Dawn as soon as no ball is held.
- For 11-14: `getHoldLeft()` stays at 120 while a ball is locked, and `getSaucerUse()` does not look at tilt, tally or game over.
- Test rig: `makeGame()` in `multiball.table.test.ts` has `lock(id)`, `plunge(charge)`, `park(id, at)` and `hitTargets(id, ...)`, each for a certain ball.
- Still open from 11-06: no test puts two balls into `playScriptedGame()`. The game with `lockRules` on in `replay-scenarios.test.ts` only proves that the rules are called.

## Self-Check: PASSED

All 13 files are there, and the commits `efa0880`, `8ac1fc9` and `8788e4c` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
