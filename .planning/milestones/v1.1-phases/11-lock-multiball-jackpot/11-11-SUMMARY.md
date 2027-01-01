---
phase: 11-lock-multiball-jackpot
plan: 11
subsystem: rules
tags: [multiball, tilt, ball-search, watchdog, soak, table-test]

requires:
  - phase: 11-lock-multiball-jackpot (11-05)
    provides: "The queue, the self-start, the ball search per ball and the give-up on the plunger after a tilt"
  - phase: 11-lock-multiball-jackpot (11-06)
    provides: "seedsFrom() and the way to add a soak in parts with labels"
  - phase: 11-lock-multiball-jackpot (11-10)
    provides: "All rules of lock, multiball and jackpot, with their end at a tilt"
provides:
  - "GameSession looks for a still ball in play when two are on the table and both bats rest (unjam())"
  - "FlipperGate.areAtRest(), BallLedger.getSearchKicks() and resetSearch()"
  - "ROWS in src/game/multiball.table.test.ts: 9 states x 20 places x 6 events, 150 of them played"
  - "watchGame(seed, { prepare, onStep }), sumWatchedGames() and watchdogGate(part) in src/harness/multiball-watchdog.ts"
  - "Activity labels multiball-watchdog/a, multiball-watchdog/b and multiball-watchdog/unit, asked for by scripts/check.mjs"
affects: [11-12, 11-15, 11-18, 11-20, Phase 12]

# chars/4 over the diff of the four commits (76,589 characters).
actuals:
  tokens: 19147
  tasks: 3
  commits: 4
plan_head_before: 17905ba57ba4c49a34eb6a919a5546cbbcc3b6c3
plan_head_after: f565ace7f246b58a50fe7ab9d41c1bd119e69caa

tech-stack:
  added: []
  patterns:
    - "A table of states and events is the product of its lists, and each row that is left out carries its reason"
    - "A watchdog that also moves the balls has to leave them alone afterwards, or it frees what it should find"

key-files:
  created:
    - src/harness/multiball-watchdog.ts
    - src/harness/multiball-watchdog.test.ts
    - src/harness/multiball-watchdog-a.gate.test.ts
    - src/harness/multiball-watchdog-b.gate.test.ts
  modified:
    - src/game/game-session.ts
    - src/game/game-session.test.ts
    - src/game/ball-ledger.ts
    - src/game/ball-ledger.test.ts
    - src/game/multiball.table.test.ts
    - src/harness/compose-game.ts
    - scripts/check.mjs

key-decisions:
  - "With two balls on the table the ball search also looks in play: after 240 still steps with both bats at rest one ball gets its kick, in turns, and none is given up"
  - "After a tilt with two balls the launcher of the watchdog and of the table keeps its hands off, because that turn has to end without the player"
  - "The limit of 1,200 steps stays. A tilt with one ball that lies on the plunger is not measured against it: that time is the player's"

patterns-established:
  - "tiltIn(g, steps, keys, nudge) in multiball.table.test.ts tilts on one certain step, by four nudges as key edges"
  - "playRow(row, ball, wire) plays one row of the table, and `wire` breaks a rule for a control"

# MBALL-04 stays open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "A tilt with a locked ball costs that lock: the cup warns on the step of the tilt, the ball leaves 60 steps later without points, and the next lock needs two banks"
    requirement: MBALL-04
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#a tilt sends every ball off and costs the lock (MBALL-04, 11 D-27, D-28)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A lit, unused lock and the first of two targets or banks survive a tilt"
    requirement: MBALL-04
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#what a tilt does not cost"
        status: pass
    human_judgment: false
  - id: D3
    description: "From a tilt with two balls to the next serve it takes at most 1,200 steps; the longest case took 1,076"
    requirement: MBALL-04
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#the locked ball gets stuck right above the drain: the longest way"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every state against every event, with no, one and two balls, held and owed ones included, has a tested result or a reason why it cannot occur"
    requirement: MBALL-04
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#every state against every event, with no, one and two balls (MBALL-04, 11 D-29)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Two balls that wedge each other between the resting bats are freed, and never while the player holds a bat up"
    requirement: MBALL-04
    verification:
      - kind: integration
        ref: "src/game/multiball.table.test.ts#two balls that wedge each other between the resting bats (MBALL-04, 11 D-29)"
        status: pass
      - kind: unit
        ref: "src/game/game-session.test.ts#GameSession looks for a still ball in play when there are two (11 D-29)"
        status: pass
    human_judgment: false
  - id: D6
    description: "120 whole games with nobody at the bats reach their end, with the balls of the world equal to those of the ledger on every step"
    requirement: MBALL-04
    verification:
      - kind: integration
        ref: "src/harness/multiball-watchdog-a.gate.test.ts and multiball-watchdog-b.gate.test.ts, in npm run check"
        status: pass
    human_judgment: false
  - id: D7
    description: "The watchdog fails when the rule for a ball on the plunger after a tilt is taken out"
    requirement: MBALL-04
    verification:
      - kind: integration
        ref: "src/harness/multiball-watchdog.test.ts#control: without the rule for a ball on the plunger after a tilt a game does not end"
        status: pass
    human_judgment: false
  - id: D8
    description: "All three closed recording sets are equal bit for bit"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts (32 replays, 42,110 rows), replay-targets.test.ts (17, 43,237), replay-missions.test.ts (3, 23,283)"
        status: pass
    human_judgment: false

duration: 60 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 11: Tilt With Two Balls, All States and a Watchdog Summary

**The table of states and events found a real hang: two balls can wedge each other between the resting bats and lie there for good. The ball search now frees them. A tilt with a locked ball already ended as it should, and 120 games without anybody at the bats all reach their end**

## Performance

- **Duration:** 60 min
- **Started:** 2026-12-27T04:16:04Z
- **Completed:** 2026-12-27T05:16Z
- **Tasks:** 3
- **Files:** 4 created, 7 modified

## The hang

Two balls that come down both bats at the same moment meet between the tips, at (1.35, 5.53) and (1.55, 5.53). Each one holds the other up, and both lie still. A flip frees them. With nobody at the bats the turn never ended.

| How often | Result |
|-----------|--------|
| Two balls thrown onto the bats at about the same time | 7 of 3,000 wedged |
| Whole games by the watchdog, without help towards it | 0 in 120 games with 321 multiballs |
| One kick for one of the two balls | freed 381 of 381 wedged pairs |

**The new rule, in `GameSession.unjam()`:** with two balls on the table and both bats at rest, a ball that lies still for 240 steps (2 s) gets the usual kick of the ball search. Only one ball gets it, because two kicks toward the center would press them together. The two take turns, and none is given up in play.

- While a bat is up nothing counts, so a ball that the player holds on a bat is left alone.
- With one ball on the table nothing changes, and all recordings are equal bit for bit.
- The kick makes no sound and shows no text yet.

## Accomplishments

- Tilt with a locked ball: warning on that step, off after 60 steps, no points, and two banks for the next lock. It holds for the first lock of the game and for a later one.
- 150 of 1,080 rows can occur. Each is played on the first and on the last ball of a game, up to the next serve or game over. The other 930 stand there with 14 reasons.
- The watchdog plays 120 games (1.46 million steps) in the full check: 312 locks, 312 multiballs, 1,163 saved balls, 92 kicks for wedged balls, 83 tilts, 120 ends.

## Task Commits

1. **Task 1: Tracer. A tilt with a locked ball, from the nudge to the next serve** - `71ce3ca` (test)
2. **Task 2: Every state against every event**
   - The repair of the hang, with its unit tests - `bfeb851` (fix)
   - The table - `0d066bb` (test)
3. **Task 3: The watchdog in the soak** - `f565ace` (test)

The tracer's command was run again on `71ce3ca` before task 2 began: 4 files, 528 tests passed.

## From a tilt to the next serve

The limit stays at 1,200 steps. The tally of a tilt always takes 120 of them.

| Case | Steps |
|------|-------|
| **The locked ball gets stuck right above the drain** | **1,076** |
| Second ball on its way up the chute | 535 |
| One ball waits for the chute | 526 |
| Two balls in play | 505 |
| One held for a jackpot | 504 |
| Second ball falling back in the chute | 412 |
| Second ball at rest on the plunger, or still owed | 366 |
| One ball in the last chance | 316 |
| Longest of the rows of task 2 | 932 |
| Longest of the 120 games of the watchdog | 768 |

One tilt in 990 extra games took 2,178 steps. That was a tilt with one ball that fell back onto the plunger, where the player launches it as ever. The limit does not cover that time, so the watchdog leaves it out.

## Red runs and controls

| Task | Red run |
|------|---------|
| 1 | None. Every row held as soon as it was written: 11-05, 11-07 and 11-10 had built the rules. The broken rules below show that the rows can fail |
| 2 | 4 of 354 tests failed, all with two balls in play: `neither the next ball nor game over within 10000 steps (playing)`. Checker verdict `RED_EVIDENCE_OK`. The reason was the hang |
| 3 | The control without the search in play failed at first: no game hung, because the watchdog itself moved the wedged balls away. It now leaves them alone until one drains |

**Controls in the suite:**

| Control | Result |
|---------|--------|
| Rules that hear the tilt after the targets | 2 rows fail |
| An open hold that ignores the tilt | the row fails, and there is no serve within 1,200 steps |
| An owed ball that is fed after a tilt | 2 rows fail |
| No search in play | the two balls lie there after 10,000 steps, and seed 3 of the watchdog hangs |
| No rule for the plunger after a tilt | seed 52 of the watchdog hangs: `tilted, ball 3: plunger at (3.050, 6.292)` |
| A ball that the ledger does not know | reported on its step |

**One rule broken at a time**, by hand and not committed:

| Broken rule | Tests that fail |
|-------------|-----------------|
| Task 1, 18 tests | |
| A tilt leaves the lock | 16 |
| It also takes a lit lock and the progress | 3 |
| The lost lock is given back | 7 |
| The next one is a first lock again | 7 |
| Owed balls survive the tilt | 2 |
| A ball on the plunger is not given up | 9 |
| The cup warns only while the game is live | 11 |
| It warns a step late | 13 |
| One kick more before a ball is given up | 1 |
| The jackpot survives the tilt | 2 |
| Task 2, 549 tests | |
| The search looks at raised bats too | 3 |
| Only one bat has to rest | 1 |
| It kicks both balls | 4 |
| Always the same ball | 1 |
| It searches one ball too | 1 |
| Its kicks count after a tilt | 1 |
| The other ball keeps its count | 2 |
| A ball is fed into a busy chute | 37 |
| A drain is saved after a tilt | 1 |
| The turn ends though a ball is owed | 233 |
| A new game keeps the lit lock | 10 |
| It does not start with the first lock | 102 |
| It keeps the last jackpot | 26 |
| The last chance survives a tilt | 2 |
| A ball stuck in the chute is not searched | 6 |
| A held ball is given up | 315 |
| Task 3, 5 tests | |
| Two balls owed at a lock | 4 |
| A ball is owed after the turn | 4 |
| Nothing starts by itself | 3 |
| The cup stays shut after the start | 4 |
| A lost ball stays on the table | 4 |

The runs for task 2 came before its last 18 rows were added. The table had 366 tests then.

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1 | 4 files, 528 tests passed |
| Command of task 2 | 402 tests in about 20 s |
| `npm test` before the commits of task 2 | exit 0, 118 files, 4,489 tests passed |
| `npm run check` on the code of `f565ace` | exit 0: typecheck, lint, format, soak (348 s), test (160 s) |
| The two gate files alone, side by side | 33 s each. The slowest gate took 195 s in 11-06 |
| Closed sets | equal: 32 replays (42,110 rows), 17 (43,237), 3 (23,283) |
| Recordings | `changed: none, edited in history: none` |

Once by hand: 990 more games (11.9 million steps) all ended. At each step end their state and places were compared with the table. One pair was missing, a second ball that has just left the chute before Double Dawn starts, which lasts one step. It is a row now, and so is a ball that has just come to rest on the plunger after a tilt with two.

## Decisions Made

- **The kick in play is the one of the ball search**, with its 240 steps. No new value in `tuning.ts`.
- **A tilt sets the kicks of each ball back to 0**, so that kicks in play take none from the two after a tilt.
- **A ninth state, "lock lit".** A catch there locks the ball, so without it that step would be missing in the table.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Two balls wedge each other between the bats for good**
- **Found during:** Task 2, by the rows with two balls in play
- **Issue:** see "The hang". The plan asks to mend such a case in the rules, with a row in the table
- **Fix:** the search in play described above
- **Files modified:** src/game/game-session.ts, src/game/ball-ledger.ts, src/harness/compose-game.ts, and the tests beside the first two. `ball-ledger.ts` and `compose-game.ts` are not in the plan's list
- **Verification:** 8 wedged positions, in the save and after it, end after one kick; a control without the rule hangs
- **Committed in:** bfeb851

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** one commit more, and one new rule in play that the user has not seen. It acts only when two balls lie still for 2 s with both bats down.

Details of the process:

- **Task 1 is a `test(...)` commit, not `feat(...)`**, because no rule had to change. `multiball.ts`, `multiball.test.ts` and `table-targets.ts` are untouched.
- **The watchdog also drops both balls over the gap of the bats** in one of six drops. The case is too rare to come by itself, and the full check should keep looking for it. `freed` is a required count.
- **"A ball is still owed at a lock" needs a third ball in the chute**, which the test puts there, as in 11-07.
- **The full check ran before the commit of task 3, not after it**, on the same code.
- **The commits are on `master`.** Nothing was pushed.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## Issues Encountered

None besides the hang.

## Known Stubs

None.

## Next Phase Readiness

- **For 11-12:** the scripted players can hold a ball on a raised bat as long as they like. With both bats down and two balls, a still ball gets a kick after 2 s.
- **For 11-15:** `getBallSearchCount()` now also goes up in play. Nothing listens to it. Whoever wants a sound for that kick finds it there.
- **For the user's play session:** the kick is worth a look if two balls ever lie still between the bats.
- **For Phase 12:** a new state or event goes into `STATES` or `EVENTS`. The test of the row count then fails until it is settled.

## Self-Check: PASSED

All 11 files are there, and the commits `71ce3ca`, `bfeb851`, `0d066bb` and `f565ace` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
