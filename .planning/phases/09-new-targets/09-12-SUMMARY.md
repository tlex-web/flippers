---
phase: 09-new-targets
plan: 12
subsystem: gameplay
tags: [ball-ledger, session, refactor, ball-search, replays]

requires:
  - phase: 09-new-targets (09-01)
    provides: "composeGame() with rulesWorld, and playScriptedGame() on it"
  - phase: 09-new-targets (09-06)
    provides: "SessionTargets, called by the session after its own work"
  - phase: 09-new-targets (09-11)
    provides: "The drop bank on the shipped table"
provides:
  - "BallLedger: ids, roles (plunger, inPlay) and drain reports of up to four balls"
  - "GameSession.getBallCount(), getBallRole(id); activeBallId now comes from the ledger"
  - "GameSession.getGiveUpCount(), getLastGiveUpX(), getLastGiveUpY(): a ball given up is no drain"
  - "feedBall(), the only way a ball of the game gets on the table"
  - "The scripted game compares the ledger with the table after every step"
affects: [09-15 cue for a ball given up, 09-16 saucer and the role held, 09-17 held ball, 09-24 review ledger, Phase 11 second ball]

# chars/4 over the diff of the seven commits
actuals:
  tokens: 15681
  tasks: 3
  commits: 7
plan_head_before: c3aa41c03300a0346e0a4127985598fb537efc82
plan_head_after: ab08e5a143361fb68896d56b00da59e761c780d5

tech-stack:
  added: []
  patterns:
    - "Every question about which balls there are goes to the ledger; findBall(id) reads one ball from the world"
    - "A drain is a mark on the ball's place in the ledger, taken in ascending id"

key-files:
  created:
    - src/game/ball-ledger.ts
    - src/game/ball-ledger.test.ts
  modified:
    - src/game/game-session.ts
    - src/game/game-session.test.ts
    - src/game/ball-search.table.test.ts
    - src/harness/scripted-game.ts
    - src/sandbox/game.determinism.test.ts

key-decisions:
  - "The turn ends when the ledger is empty; a drain or a give-up only takes a ball off the list"
  - "The ball search waits until every tracked ball is stuck, then kicks or gives up all of them, with one count for the turn"
  - "The kickback grace belongs to the ball that was kicked"
  - "A ball given up raises its own counter with its last place; the drain counter, and with it the drain sound, flash and shake, stays"

patterns-established:
  - "The check that the ledger equals the table stands in the scripted game, never in the session: the nudge replay adds a ball of its own"

# The plan's requirement (SCOOP-01) stays open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "Serving, draining, ball save, ball search and the plunger read one ledger; the old fields are gone"
    verification:
      - kind: unit
        ref: "src/game/ball-ledger.test.ts, src/game/game-session.test.ts#GameSession ball list (09-12, D-20)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Play did not change: 32 replays of the nine recordings after each of the seven commits, and ten seeded games bit for bit"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The ledger equals the table on all 4,800 steps at 60, 120 and 144 Hz"
    verification:
      - kind: integration
        ref: "src/sandbox/game.determinism.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The turn ends with the last ball, and two drains in one step are handled in ascending id"
    verification:
      - kind: unit
        ref: "src/game/game-session.test.ts#GameSession with a second ball in the list (09-12, D-20)"
        status: pass
    human_judgment: false
  - id: D5
    description: "On the shipped table a tilted ball that no kick frees is given up without a drain, and the next ball is served"
    verification:
      - kind: integration
        ref: "src/game/ball-search.table.test.ts#a tilted ball that no kick frees, on the shipped table (06.2 IN-02, WR-01)"
        status: pass
    human_judgment: false

duration: 44min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 12: The Ball Ledger Summary

**The session now keeps its balls in one list with roles instead of in two fields, and play is bit-identical. A ball that the ball search gives up no longer counts, sounds or flashes as a drain.**

## Performance

- **Duration:** 44 min
- **Started:** 2026-12-24T08:09Z
- **Completed:** 2026-12-24T08:53Z
- **Tasks:** 3
- **Files:** 7 (2 new)

## Task Commits

1. **Task 1: the ledger from the serve to the end of the turn** - `bdc18f9`, `d504320` (refactor)
2. **Task 2: ball save, grace, plunger and hint** - `37ee3df`, `6b7d285` (refactor)
3. **Task 3: search, nudge, serve and the review rows** - `65c5fbc` (refactor), `121439a` (fix), `ab08e5a` (refactor)

## Review rows settled (D-33, for the ledger of 09-24)

| Row | What was done | Commit |
|---|---|---|
| 06.2 WR-01 | A ball given up raises `getGiveUpCount()` and leaves its last place. `getDrainCount()` stays, so there is no drain sound, flash or shake. The cue at the ball's place comes with 09-15 | `121439a` |
| 06.2 WR-03 | The search resets at the tilt entry and at the re-serve are gone. The one at the serve stays, with the reason in its comment | `121439a` |
| 06.2 IN-02 | The give-up is played on the shipped table with a cup in the open center, `service()` after every tick. Before the fix the new test failed on a drain count of 1 | `121439a` |

## Verification Results

Before each commit: the replays, `src/game`, the determinism test and `compose-game.test.ts`, plus tsc, eslint, prettier, the checksums of the recordings and package files, and the seeded games.

| Tree of | Tests | Replays | Seeded games |
|---|---|---|---|
| `bdc18f9` | exit 0, 602 | 32, 42,110 rows | same |
| `d504320` | exit 0, 602; the task's verify command again after the commit: exit 0, 576 | 32 | same |
| `37ee3df` | exit 0, 635, with the skill-shot, game and ball-size runs | 32 | same |
| `6b7d285` | exit 0, 635 | 32 | same |
| `65c5fbc` | exit 0, 786, with all of `src/sandbox` | 32 | same |
| `121439a` | exit 0, 790 | 32 | same |
| `ab08e5a` | exit 0, 795 | 32 | same |

| Check on `ab08e5a` | Result |
|---|---|
| `npm run check -- --build --sizes` | **exit 1**: nine of ten checks exit 0; `test` had one timeout, see Issues |
| `npm run check -- --only test`, run again alone | exit 0, 60 s |
| Reads of the old fields (`grep`) | 0, exit 0 |
| Ledger, session, ball-search and determinism tests at 0.12 and 0.09 m | exit 0, 131 at each |
| Recordings, package.json, package-lock.json | checksums unchanged |

**The seeded games.** A probe outside the repo played ten games of `composeGame()` with random keys from fixed seeds: 408,000 steps on the shipped table and 48,000 on the v1.0 lower table. It hashed, per step, every ball, both bats, every call the rules make to the world in order, and what the getters of the session and the targets show. The hashes from before the first commit and after each of the seven are equal. The games had 54 tilts, 37 saves, 9 re-serves, 2 skill shots, 72 dropped targets, 2 clears, 3 sweeps, 87 orbits and 38 balls given up on the v1.0 table. For a given-up ball the probe adds the two counters, because that is the one intended change.

**Failing controls.** Each change was made for real and taken back. All fail among the 165 tests of ledger, session, ball search, determinism and replays:

| Change | Tests that fail |
|---|---|
| A drained ball stays in the ledger | 66 |
| A fed ball is not entered | 103 |
| Drains in descending id | 2 |
| The role never returns to `plunger` / never becomes `inPlay` | 2 / 4 |
| The nudge pushes tracked balls only | 6 |
| A give-up counted as a drain | 3 |
| The place read after the removal | 3 |
| The grace for any ball | 1 |
| No search reset at a serve | 1 |
| The decision to give up is kept | 1 |
| `trySave()` takes any id | 1 |
| The turn ends at every drain | 33 |
| No guard for id -1 in `findBall()` (session tests only) | 1 |

## Decisions Made

- **Ball search with several balls.** The plan leaves this open. The search counts steps on which all tracked balls are stuck, then kicks each, and at the end gives all up. One ball that still moves, or rests on the plunger, holds the search back. With one ball nothing changes.
- **A real drain wins.** If the ball reaches the drain on the step the search gives it up, it counts as a drain and not as given up.
- **A drain report is a mark on the ball's place**, not a second list. It cannot grow and goes with the ball.

## Deviations from Plan

**1. `activeBallId` moved to the ledger one commit early** (`37ee3df`, not `6b7d285`), because the save timer follows that ball.

**2. The grace remembers the kicked ball.** The plan says that it works on a ledger entry. With one ball this is always the same ball.

**3. Two-ball tests call the private `feedBall()`.** "Two drains in one step" cannot happen in the game with one ball. No rule feeds a second ball.

**4. `BallLedger.clear()` has no caller.** The plan lists it. The session never needs it, because the list is empty at every tally and game over. A call would be a reset like those WR-03 removed.

**5. Existing tests that changed.** B3 of the ball search expected a drain for a given-up ball (WR-01), and now runs `service()` after each tick (IN-02). One comment named a helper that is gone. No test of the save, the grace, the skill shot or the hint changed otherwise.

**6. Three copies of the lookup loop became `findBall()`, not four.** The fourth is in `reactive-elements.ts`, which is not in this plan.

**7. No separate failing-test commits.** The plan names the seven commits. The new tests of `bdc18f9` and `121439a` were run first and failed.

**Commits on `master`**, as the brief for this phase says. No setting was changed.

## Issues Encountered

- **One timeout in the full check:** the launches in `skill-shot-e2e.test.ts` ran out of their 30 s, as in 09-11. Alone they take 4.0 s, and the second run of the whole suite passed. No limit was raised. The refactor is not slower: the seeded games take 27.6 and 30.9 s with it and 28.2 s with the old session.
- The first version of a control made the give-up loop endless, and its test process was stopped by id. The loop ends only because `dropBall()` takes the ball off the list.

## Known Stubs

None. Nothing in the browser shows a ball given up until 09-15: it vanishes in silence.

## User Setup Required

None.

## Next Phase Readiness

- **09-15:** read `getGiveUpCount()`, `getLastGiveUpX()` and `getLastGiveUpY()` after `service()`.
- **09-16, 09-17, the role `held`:** three places need it. `ballSearch()` must skip a held ball, or a ball at rest in the saucer is kicked and given up with the others. `activeBallId` falls back to the first ball of the list, which may be the held one. `updateRoles()` sets `inPlay` for every ball clear of the chute, so it must leave a held ball alone. `onNudge()` pushes every ball in `getBalls()`.
- **Phase 11:** `checkLedger()` in `scripted-game.ts` expects exactly one ball while a turn runs.

## Self-Check: PASSED

- Found: `src/game/ball-ledger.ts`, `src/game/ball-ledger.test.ts`
- Found in history: `bdc18f9`, `d504320`, `37ee3df`, `6b7d285`, `65c5fbc`, `121439a`, `ab08e5a`
