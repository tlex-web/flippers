---
phase: 11-lock-multiball-jackpot
plan: 05
subsystem: rules
tags: [multiball, ball-queue, plunger, self-start, ball-search, tilt]

requires:
  - phase: 11-lock-multiball-jackpot (11-03)
    provides: "NO_BALL from the ledger, and kicks, cooldowns and bat touches per ball"
  - phase: 11-lock-multiball-jackpot (11-04)
    provides: "Launch and sweep per ball, and the warning that onServe() must not be called for a second ball"
provides:
  - "MultiballRules and GameSession.attachMultiball(): isRunning(), isDrainSaved(), onBallsLeft(left)"
  - "GameSession.lockBall(), getOwedBalls(), isBallInPlay(), getSelfStartBallId(), getHandBallId()"
  - "PlungerController.launchFull(ballId) and getSelfLaunchCount()"
  - "BallLedger with one record per place: startsItself, still steps, search kicks, given up"
  - "SELF_START_REST_STEPS = 12 in tuning.ts"
affects: [11-06, 11-07, 11-09, 11-11, 11-12, 11-18, Phase 12]

# chars/4 over the diff of the four commits (100,663 characters).
actuals:
  tokens: 25166
  tasks: 3
  commits: 4
plan_head_before: 45d17833d83f8d37dad50206aa4769b3dd072c18
plan_head_after: f4268affb1f239efa8678bbcba1072be6fdd5e1f

tech-stack:
  added: []
  patterns:
    - "What the session knows of a ball stands in its record in the BallLedger, and add() sets it to its start"
    - "A ball that is not a new turn goes through the queue (feedOwed), never through serveBall() or reServe()"

key-files:
  created: []
  modified:
    - src/game/game-session.ts
    - src/game/ball-ledger.ts
    - src/game/tuning.ts
    - src/control/plunger-controller.ts
    - src/harness/compose-game.ts
    - src/game/game-session.test.ts
    - src/game/ball-ledger.test.ts
    - src/game/ball-search.table.test.ts
    - src/control/plunger-controller.test.ts
    - src/harness/compose-game.test.ts
    - src/harness/plunge-guide.test.ts

key-decisions:
  - "Of two balls on the plunger the upper one also counts for the launch key and the hint; a marked ball below a ball of the player waits until that one is gone"
  - "On a tilted table the session treats the multiball as not running, whatever the rules answer, so a single ball on the plunger can still be launched by hand"
  - "The rule that gives up a ball on the plunger after a tilt with two also holds with the ball search switched off"

patterns-established:
  - "The way of a launch is compared as the elements it meets, with each run of the same one named once"

# MBALL-01, MBALL-03 and MBALL-04 stay open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "A saved ball is owed, fed when the chute is free and starts by itself after 12 ticks of rest"
    requirement: MBALL-03
    verification:
      - kind: integration
        ref: "src/harness/compose-game.test.ts#tracer: the only ball drains, is fed on that step and starts after 12 ticks of rest"
        status: pass
      - kind: unit
        ref: "src/game/game-session.test.ts#two drains in one step, both saved: two owed, one fed at once, the other once the chute is free"
        status: pass
    human_judgment: false
  - id: D2
    description: "A ball that starts by itself takes the approved way to the left bat"
    requirement: MBALL-03
    verification:
      - kind: integration
        ref: "src/harness/plunge-guide.test.ts#a saved ball lies still, starts by itself and meets the left bat by the approved way"
        status: pass
      - kind: integration
        ref: "src/harness/plunge-guide.test.ts#RED control: after 2 steps of rest it is another way, with two hits on the left sling"
        status: pass
    human_judgment: false
  - id: D3
    description: "Two balls in the chute never block each other"
    requirement: MBALL-03
    verification:
      - kind: integration
        ref: "src/harness/compose-game.test.ts#two balls in the chute, one that falls in onto the other: the upper one starts, then the lower one"
        status: pass
      - kind: integration
        ref: "src/harness/compose-game.test.ts#RED control: with the lower one first neither leaves the chute within 600 steps"
        status: pass
    human_judgment: false
  - id: D4
    description: "lockBall() owes the player a second ball, and its feed resets nothing"
    requirement: MBALL-01
    verification:
      - kind: unit
        ref: "src/game/game-session.test.ts#the feed resets nothing and tells nobody of a serve, and the ball waits for the player"
        status: pass
    human_judgment: false
  - id: D5
    description: "A tilt with two balls always ends by itself"
    requirement: MBALL-04
    verification:
      - kind: integration
        ref: "src/game/ball-search.table.test.ts#the ball on the plunger is given up on that step, and the next one is served in time"
        status: pass
      - kind: unit
        ref: "src/game/game-session.test.ts#a stuck ball is kicked and given up on its own count while the other one rolls"
        status: pass
    human_judgment: false
  - id: D6
    description: "Games with one ball are equal bit for bit in all three closed sets"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts (32 replays, 42,110 rows), replay-targets.test.ts (17, 43,237), replay-missions.test.ts (3, 23,283)"
        status: pass
    human_judgment: false

duration: 27 min
completed: 2026-12-26
status: complete
---

# Phase 11 Plan 05: Queue, Self-Start and Tilt for Two Balls Summary

**The session can owe, feed, start and give up more than one ball: a saved ball waits for a free chute, gets a full plunge by itself after 12 steps of rest, and a tilt with two balls always ends. No rule asks for it yet, and all three closed recording sets are equal bit for bit**

## Performance

- **Duration:** 27 min
- **Started:** 2026-12-26T22:16:51Z
- **Completed:** 2026-12-26T22:43Z
- **Tasks:** 3
- **Files modified:** 11

## Accomplishments

- A saved ball comes back without a key and meets the left bat 2.6 s later, by the way of a full plunge.
- Two balls that lie on each other in the chute both get out, the upper one first.
- After a lock the player gets a second ball. Its feed changes no counter, inlane light, tilt level, ball number or skill shot.
- A stuck ball no longer waits for one that rolls: it is kicked after 240 and 480 still steps of its own and given up after 720.
- After a tilt with two balls, one at rest on the plunger is given up on that step. In the table test the next ball came 424 steps after the tilt, with a limit of 1,200.
- Rows S1 to S7, S9 and S11 of 11-RESEARCH.md, question 3, are settled on the session's side. For S3 this means that the one-ball save ends at the lock; the clock of the multiball save itself comes with the rules.

## Task Commits

1. **Task 1: Tracer. A saved ball drains, is fed, lies still and starts by itself** - `1da24f7` (feat)
   - Repair of a slow test of that commit - `99747ca` (test)
2. **Task 2: The queue, two balls in the chute, and the player's ball** - `165fe76` (feat)
3. **Task 3: After a tilt every ball finds its way out** - `f4268af` (feat)

The tracer's command failed once on `1da24f7`, on the time limit of a new test (see Deviations). It passed on `99747ca` before task 2 began.

## Red runs and controls

Checker verdict for all three records: `RED_EVIDENCE_OK`. The new methods stood there as empty stubs, so that the tests failed on their assertions and not on a missing name.

| Task | Target test | Expected | Before the change |
|------|-------------|----------|-------------------|
| 1 | The only ball drains and comes back | ball `inPlay` without a key | `plunger` |
| 2 | One ball falls onto another in the chute | the upper one starts, twice | the lower one, twice |
| 3 | Tilt with one ball on the plunger | 1 given up on that step | 0 |

- **Meaning of the red runs:** each failed for the planned reason. Nothing started a ball, the older ball was taken instead of the upper one, and the search left out the plunger zone.
- 11 of 102 tests failed in the red run of task 1, 10 of 242 in task 2, 10 of 196 in task 3.

Controls in the suite:

| Control | Result |
|---------|--------|
| Full plunge after 2 steps of rest | another way, two visits to the left sling |
| Lower ball first | neither leaves the chute in 600 steps |
| Rule for the plunger taken out | still tilted after 20,000 steps |

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1 on `99747ca` | 7 files, 194 tests passed |
| Command of task 2 | 3 files, 242 tests passed |
| Command of task 3 | 37 files, 1,478 tests passed |
| `npm test` on the code of `f4268af` | exit 0 in 2 min 1 s, 114 files, 3,676 tests passed |
| `tsc --noEmit`, `eslint .`, `prettier --check .` on `f4268af` | exit 0 |
| Recordings | `changed: none, edited in history: none` |

After `npm test` only a comment in `game-session.ts` was wrapped anew. The soak was not run: `npm run check` is the first step of 11-06.

## Files Created/Modified

- `src/game/game-session.ts` - the interface of the rules, the queue, the free chute, who starts a ball, the search per ball
- `src/game/ball-ledger.ts` - one record per place instead of three arrays
- `src/control/plunger-controller.ts` - `launchFull()`, with one formula for both launches
- `src/harness/compose-game.ts` - the start after `tick()`, the ball of the launch key, the lit time of the spinner
- `src/game/tuning.ts` - `SELF_START_REST_STEPS`
- the six test files named above

## Decisions Made

- **The upper of two balls counts for the launch key and the hint too.** The plan says `activeBallId` "as today", which is the older one and may lie below. With one ball it is the same ball. `activeBallId` itself did not change.
- **On a tilted table the multiball does not run for the session.** Otherwise rules that have not heard of the tilt would keep the player from launching the only ball, and the game would hang.
- **`lockBall()` does nothing outside play**, so that no ball is owed to a turn that cannot feed it.
- **`onBallsLeft()` also comes on a tilted table**, and for balls that were given up. The plan's wording ("lost for good") covers both.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A new test ran into its time limit**
- **Found during:** the tracer's gate after Task 1
- **Issue:** the comparison of a whole game with and without rules turned every step into text and took 6.3 s beside the other suites. The limit is 5 s.
- **Fix:** both games run side by side and their values are compared directly. It still takes about 4 s, so this one test has the 30 s that the heavy suites use.
- **Files modified:** src/harness/compose-game.test.ts
- **Verification:** the tracer's command passes, and so does the whole suite
- **Committed in:** 99747ca

---

**Total deviations:** 1 auto-fixed (1 bug), in a test alone
**Impact on plan:** one more commit. No change in what was built.

Details of the process:

- **"Steps of rest" are counted from the step after the serve.** Counted that way, 3 steps give the approved way and 2 do not, as in the research. In the game the start on the 12th tick comes after 11 world steps, well clear of that edge.
- **The way is compared with repeats named once.** The number of contacts in a row with the outer wall differs by a few from launch to launch (81 by hand, for example), while the way is the same.
- **The commits are on `master`**, one per task plus the repair, with none for a red run. Nothing was pushed.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## Issues Encountered

None.

## Known Stubs

None. The interface `MultiballRules` has no caller in the game yet. That is the plan: 11-07 attaches the rules.

## Next Phase Readiness

- Ready for 11-06, whose first step is `npm run check` on this tree.
- For 11-07: call `lockBall()` in the step of the catch, before `session.service()`; the ball is fed in that step if the chute is free. `attachMultiball()` takes its rules once.
- For 11-09: every ball saved by `isDrainSaved()` starts by itself today, also while `isRunning()` says no. That plan already wants such a ball to go to the player instead. The place is `oweSaved()`.
- For presentation: a start without a key raises `getSelfLaunchCount()` and not `getReleaseCount()`, so it makes no sound yet.
- Test rigs: `HandRules` in `game-session.test.ts` and `compose-game.test.ts` answers for the rules, and `put()` places a single spy ball.

## Self-Check: PASSED

All 11 files are there, and the commits `1da24f7`, `99747ca`, `165fe76` and `f4268af` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-26*
