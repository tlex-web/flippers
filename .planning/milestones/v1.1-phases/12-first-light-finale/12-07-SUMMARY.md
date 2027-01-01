---
phase: 12-first-light-finale
plan: 07
subsystem: testing
tags: [first-light, multiball, watchdog, state-table, bit-identity, soak]

requires:
  - phase: 12-first-light-finale (12-06)
    provides: "First Light in the composed game with finaleRules: true, and the helpers atTheTop(), firstLight(), toItsEnd(), completeNext()"
  - phase: 12-first-light-finale (12-05)
    provides: "promoteToTop() for tests, and the order at the saucer that prevents a third ball"
provides:
  - "14 states against 6 events in multiball.table.test.ts: 1,680 rows, 261 played on ball 1 and on ball 3, each other one with a reason"
  - "The block First Light: the order of events in one step, with the eight cases"
  - "WatchOptions.fromDawnwarden, seven counts of the finale in WatchedGame, REQUIRED_FINALE, and part c of the watchdog in the soak"
  - "MissionGameOptions.finaleRules, and all balls as the third argument of its onStep"
  - "The test block finaleRules: ten games compared step for step with the switch on and off"
affects: [12-08, 12-10, 12-12, 12-13, 12-19, soak, scripted players]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 130000
  tasks: 3
  commits: 4
plan_head_before: 93dcb28cc6cecd075f05a159776510f2ff707938
plan_head_after: 0a9b801d845e9807daf10d2c74f11c34d1bbe2b2

tech-stack:
  added: []
  patterns:
    - "A game is compared by one hash per step. Only when two hashes differ is that step played again, to name what differs"
    - "A control that blinds the watchdog replaces the view Multiball.firstLight and leaves the rules alone"

key-files:
  created:
    - src/harness/multiball-watchdog-c.gate.test.ts
  modified:
    - src/game/multiball.table.test.ts
    - src/harness/multiball-watchdog.ts
    - src/harness/multiball-watchdog.test.ts
    - src/harness/mission-players.ts
    - src/harness/mission-players.test.ts
    - scripts/check.mjs

key-decisions:
  - "The state first light lit means that a catch starts it now. One that waits for the end of a Double Dawn is that Double Dawn's state and is played in the block on one step"
  - "Part c also asks for a First Light that was caught with a dark lock. Without that count the watchdog could lose its own drop at the cup and nobody would notice"

patterns-established:
  - "Pinned games of the scripted players name lockRules and finaleRules, so a later default cannot change what they prove"

requirements-completed: []

coverage:
  - id: D1
    description: "Eight cases of two things on one step hold on the real table, from the promotion on the step of a catch to a tilt on the step of the end"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#First Light: the order of events in one step (FINAL-01, ordering)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each of the five states of First Light is played against each of the six events at every place the balls can have, or has a named reason, and the game goes on to the next ball"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#every state against every event, with no, one and two balls (MBALL-04, FINAL-01, 11 D-29, 12 D-34)"
        status: pass
    human_judgment: false
  - id: D3
    description: "60 whole games from Dawnwarden come to their end in every soak run, with one or two balls while playing and at most 1,200 steps from a tilt to the next serve"
    requirement: "FINAL-01"
    verification:
      - kind: other
        ref: "src/harness/multiball-watchdog-c.gate.test.ts (npm run soak)"
        status: pass
      - kind: integration
        ref: "src/harness/multiball-watchdog.test.ts#the watchdog in games from Dawnwarden (FINAL-01, 12 D-34)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Ten seeded games that never reach Dawnwarden are the same step for step with the switch on and off, and one that reaches it differs only afterwards"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/harness/mission-players.test.ts#finaleRules: games that never reach Dawnwarden are the same with them (12 D-31, D-32)"
        status: pass
    human_judgment: false

duration: 111min
completed: 2026-12-31
status: complete
---

# Phase 12 Plan 07: First Light Never Hangs Summary

**261 rows of states and events, 60 whole games from Dawnwarden in every soak run, and ten games compared step for step: no hang, no third ball, and no change below the top rank**

No fault was found in the rules, so nothing in `src/game` changed but its test. `finaleRules` stays off by default, and a player of the shipped game sees no change.

## Performance

- **Duration:** 111 min, about 35 of them for the full check
- **Started:** 2026-12-30T23:59:58Z
- **Completed:** 2026-12-31T01:51:00Z
- **Tasks:** 3
- **Files:** 1 created, 6 modified

## Accomplishments

- Every state of the finale has a way out that somebody has played. The longest way from an event to the next ball is 6,631 steps, which is a whole First Light.
- All 60 games from Dawnwarden reach their end: 45 First Lights ended on time, 15 were lost to a tilt, and the longest way from a tilt to the next serve was 627 of 1,200 steps.
- Ten games that stay below Dawnwarden are the same with and without the finale on all of their 84,676 steps.

## The table

14 states x 20 places x 6 events are 1,680 rows. 261 can occur (150 before). Each is played on ball 3, and all but the two of game over on ball 1 too.

| State | Rows | Longest way to the next ball (steps) |
|---|---|---|
| first light lit | 10 | 6,416 (caught) |
| held for first light | 8 | 6,631 |
| first light | 31 | 6,385 |
| first light, grace | 31 | 1,033 |
| after first light | 31 | 1,030 |

40 of these 111 rows are tilts. In the whole table no row with a tilt took more than 932 steps to the next ball, and the limit is 1,200. The longest tilt of the file, which prints them all, takes 1,076 steps: a locked ball that gets stuck, as before. The longest one with First Light takes 535.

Events without a row in a new state:

| Event | State | Reason |
|---|---|---|
| give-up | all five | The search gives a ball up on a tilted table alone |
| both drains | lit, held | Only two balls in play can both drain |

What the other 1,419 rows are left out for:

| Reason | Rows |
|---|---|
| only a ball kept in the cup brings a second one | 264 |
| no ball is left in the tally and after the game | 228 |
| the chute is free, so an owed ball is fed on that step | 198 |
| one ball lies in the cup and the player has a second one | 144 |
| only two balls in play can both drain | 85 |
| the search gives a ball up on a tilted table alone | 78 |
| a turn has a ball until its last step | 72 |
| the cup holds one ball | 72 |
| Double Dawn ends with one ball left | 72 |
| only a ball in play can fall into the cup | 60 |
| only a ball in play can drain | 60 |
| in First Light every ball that drains comes back | 48 |
| a tilt empties the queue | 30 |
| a catch with a lit lock locks its ball | 6 |
| the search leaves out the cup and the plunger | 2 |

Two places look impossible and are not, so they are played:

- **First Light lit while a ball lies in the cup.** The jackpot of a last chance can bring the rank, and its ball is still held.
- **A ball still owed after the end.** A ball in play that drops back into the chute counts as in play until it rests on the plunger. So the clock can run out while the other one waits for the chute.

## The watchdog

```
[activity] multiball-watchdog/a ball=0.1 seed=1: games=60 steps=731157 locks=156 multiballs=156 saved=578 selfStarts=576 freed=40 tilts=43 givenUp=2 longestTilt=768 ends=60
[activity] multiball-watchdog/b ball=0.1 seed=61: games=60 steps=724957 locks=156 multiballs=156 saved=585 selfStarts=585 freed=52 tilts=40 givenUp=0 longestTilt=545 ends=60
[activity] multiball-watchdog/c ball=0.1 seed=121: games=60 steps=942854 locks=122 multiballs=122 saved=1385 selfStarts=1383 freed=102 tilts=45 givenUp=2 longestTilt=627 ends=60 finaleCatches=60 finaleCatchesUnlocked=33 finales=60 finaleEnds=45 finaleTilts=15 finaleJackpots=964 finaleSaved=937
```

The lines of `a` and `b` now end with the seven counts of the finale, all 0, which are left out here. Their 120 games were played with the watchdog of 93dcb28 and with this one: every number of every game is the same, over 1,456,114 steps.

## Below Dawnwarden

| Player | Seeds | Steps compared |
|---|---|---|
| bumpers | 35, 8, 13 | 4,792, 7,735, 12,446 |
| aiming | 22, 8, 31, 14 | 4,909, 8,063, 10,331, 13,232 |
| saucer | 28, 24, 8 | 6,590, 6,801, 9,777 |

Six of them have a lock and a Double Dawn, and two end at rank 4. The random source is asked equally often with both settings. Their scores and lengths are pinned, and the players of 93dcb28 give the same ones.

The control, aiming with seed 379, reaches Dawnwarden on step 7,581 and is the same up to step 10,365. There it catches First Light and has two balls instead of one.

## Task Commits

1. **Task 1: The order of events in one step, then every state against every event (tracer)** - `825eb78` (test)
2. **Task 2: The watchdog plays whole games from Dawnwarden** - `04ac436` (test)
3. **Task 3: Below Dawnwarden nothing has changed** - `7ba477a` (test), and `0a9b801` (test) with a shorter control

The rules were there already, so the tests of Task 1 passed at once and had no failing run before a change. That they can fail is shown by the controls below.

## Controls

In the repo, and run each time:

| Broken | What fails |
|---|---|
| The hold for First Light stays open after a tilt | `held for first light \| held + plunger \| tilt` |
| A tilt does not reach First Light | `first light \| play + play \| tilt` |
| The old order at the saucer: a lit lock locks, whatever runs | seed 1001, step 1,787: `3 balls while playing` |
| The watchdog does not see that First Light is lit | `"finaleCatchesUnlocked" is 0, so this run proves nothing` |
| First Light is never lit | all counts of the finale are 0, and the gate fails |

By hand, on the eight cases and the rows of the five states on ball 1 (134 tests). The files were put back and compared:

| Changed in `src/game` | Tests that fail |
|---|---|
| The missions do not start afresh after a tilt | 27 |
| A tilt puts out a First Light that is only lit | 4 |
| The catch asks for the rank of the last tick | 1, case (1) |
| The jackpot stays lit at the end | 6 |
| The end comes one step early | 40 |
| No ball is saved in the grace | 14 |

## Deviations from Plan

**1. The control of the watchdog without its drop at the cup shows something else than planned**
- **Issue:** The plan expects 0 First Lights without that drop. Measured over 30 games there were 30: once a lock is lit too, the watchdog drops a ball anyway, and First Light comes first.
- **Fix:** Part `c` asks for a count of its own, First Lights caught with a dark lock. Without the drop that is 0 (17 of 30 with it), and the gate fails for that reason. A second control has a First Light that is never lit, with all counts at 0.
- **Committed in:** 04ac436

**2. "The lock before everything else" makes no third ball**
- **Issue:** Taken literally, a lit lock is used up before First Light can start, and 20 games passed. The third ball comes when First Light goes first and the lock then asks for no multiball, which is what 12-RESEARCH found.
- **Fix:** The control breaks exactly that. 11 of 20 games then have a third ball.
- **Committed in:** 04ac436

**3. Small ones**
- Two tests of 12-06 on the last step and the step of the end moved into the new block and now cover target, orbit and catch.
- `(2)` got two more tests: a catch on the last step of the last chance still collects the jackpot, one step later it starts First Light.
- `scripts/check.mjs` also asks for the line of the unit test, `multiball-watchdog/unit-finale`.
- `onStep` of the players gets all balls as a third argument, because a hash over every ball needs them.

---

**Total deviations:** 2 controls that needed another form, and additions to tests. No rule was changed.
**Impact on plan:** None. No scope creep.

## Issues Encountered

- The computer was busy with other programs. The first run of the watchdog's unit file broke its own limit of 60 s twice, once in a test that is older than this plan (105 s), without a failed assertion. The new test was shortened from six games to four, and the file passed in the next run (58 s). No limit was changed.
- `multiball.table.test.ts` takes much longer: 135 s where it took 46 s before, measured shortly after each other. Most of it is First Light played to its grace and its end.

## Verification

- Task 1: before the commit 693 tests passed, and the type check failed on a temporary file for a measurement alone. After the commit, without that file and as the tracer gate: `types 0, tests 0`.
- Task 2: `unit 0`, 10 tests, and `gates 0`, three files. They are from two runs, see Issues.
- Task 3: `types 0, tests 0`, 115 tests in 5 files. The replays compared 42,110, 43,237, 23,283 and 38,118 rows. After it only the last two tests of the block were shortened.
- The new block of Task 3 takes 37 s alone. Its first form took 62 s, which is why the control was shortened.
- `changed: none, edited in history: none, table or packages: none`.
- **Full check on `0a9b801`, the last commit with code: `ALL PASSED`.** It ran in parts with `gate.mjs`, which does everything of `npm run check -- --build` and judges the joined result by the rules of `scripts/check.mjs`: 123 test files with 5,201 tests, 45 soak files with 46 tests, types, lint, format and build. Part `c` is among the soak files. No part had to be repeated. Between parts it waited for free memory.
- `finaleRules` is still off by default in `composeGame()`.
- **Not checked:** nobody looked at First Light in a browser. No scripted player was measured with the finale, which is work of 12-12.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 12-12 can turn the switch on without touching these tests: each names `finaleRules`. The pinned games of the `finaleRules` block hold then too, because none reaches Dawnwarden.
- `playMissionGame()` takes `finaleRules`. A start at Dawnwarden for the players does not exist yet. `onStep` on the first step can call `promoteToTop(game.ranks)`, as the watchdog does.
- A new state, place or event of the finale changes the count of 1,680 and shows up in the test.
- FINAL-01 stays open.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-31*

## Self-Check: PASSED

The four commits are in the history, the seven files and this file exist, and the coverage block has no error (4 of 4 covered by passing tests).
