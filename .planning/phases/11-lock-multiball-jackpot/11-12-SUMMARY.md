---
phase: 11-lock-multiball-jackpot
plan: 12
subsystem: testing
tags: [scripted-players, measurement, multiball, reference, switch]

requires:
  - phase: 11-lock-multiball-jackpot (11-01)
    provides: "The switch lockRules, off by name in every recorded scenario"
  - phase: 11-lock-multiball-jackpot (11-05)
    provides: "GameSession.getHandBallId(): the ball that the player launches by hand"
  - phase: 11-lock-multiball-jackpot (11-10)
    provides: "isJackpotLit(), getJackpotCount() and the values of the jackpot"
  - phase: 11-lock-multiball-jackpot (11-11)
    provides: "The search in play, so that no game hangs with two wedged balls"
provides:
  - "lockRules on by default in composeGame() and playScriptedGame(): the page, the players and the scripted game have lock, multiball and jackpot"
  - "MissionGameOptions.lockRules, shotOf(player, game), and MissionGame.locks, multiballs, jackpots, savedInMultiball"
  - "REFERENCE with 400 games for each of the four players on the new rules"
  - "measure-players.mjs, and 11-MEASUREMENTS.md with \"Scripted players\""
affects: [11-13, 11-14, 11-15, 11-16, 11-17, 11-18, 11-20, 11-22, Phase 12]

# chars/4 over the diff of the three commits (60896 characters).
actuals:
  tokens: 15224
  tasks: 3
  commits: 3
plan_head_before: d3b39f18ba7cdd6782cd42c44f8baba05251374a
plan_head_after: 0c0e8a38e751e91cb037b3e3d9200d82517a78d1

tech-stack:
  added: []
  patterns:
    - "A long measurement is a script beside its numbers. It proves itself first by giving the gate's numbers with the switch off"
    - "A test about one ball says lockRules: false and why; all others play the game that ships"

key-files:
  created:
    - .planning/phases/11-lock-multiball-jackpot/measure-players.mjs
    - .planning/phases/11-lock-multiball-jackpot/11-MEASUREMENTS.md
  modified:
    - src/harness/mission-players.ts
    - src/harness/mission-players.test.ts
    - src/harness/mission-players-gate.ts
    - src/harness/mission-scores.ts
    - src/harness/mission-scores.test.ts
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts
    - src/harness/replay-scenarios.test.ts
    - src/harness/scripted-game.ts
    - src/harness/plunge-guide.test.ts
    - src/game/saucer.table.test.ts
    - src/render/lamps.test.ts
    - src/sandbox/cue-pipeline.test.ts
    - src/sandbox/presentation.determinism.test.ts

key-decisions:
  - "The rules of lock, multiball and jackpot are on by default since 0c0e8a3. No value of D-01 or D-19 was changed, because all three ratios of D-32 are kept"
  - "Aiming pays 1.18 +- 0.06 times what the bumpers pay, down from 1.29 and close to the limit of 1.15: a value that favours the bumpers after the play session can break D-32"
  - "The caught ball is followed by its id, so a player lets go of the bat when that ball is gone, even if the ball save brings another one"

patterns-established:
  - "node .planning/phases/11-lock-multiball-jackpot/measure-players.mjs measures all four players in about 10 minutes and prints the tables and the numbers of REFERENCE. --root plays another checkout, for changed values"

# LOCK-01 and JACK-01 stay open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "All four scripted players play whole games with two balls; the aiming one locks a ball, launches the second one and collects a jackpot"
    requirement: LOCK-01
    verification:
      - kind: integration
        ref: "src/harness/mission-players.test.ts#the players play with two balls (11 D-05, D-32)"
        status: pass
    human_judgment: false
  - id: D2
    description: "With the switch off the players play the games of before this plan"
    verification:
      - kind: integration
        ref: "src/harness/mission-players.test.ts#with the lock rules off the players play their old games (11 D-33)"
        status: pass
    human_judgment: false
  - id: D3
    description: "D-32 on 400 games for each player: aiming pays 1.18 times the bumpers and 14.1 times idling per game, the saucer 0.90 times aiming per minute"
    requirement: JACK-01
    verification:
      - kind: unit
        ref: "src/harness/mission-scores.test.ts#the reference of the scripted players keeps D-37"
        status: pass
      - kind: integration
        ref: "npm run check, soak: the [activity] lines of mission-players"
        status: pass
    human_judgment: false
  - id: D4
    description: "How often the aiming player locks a ball is written down for the user: 263 of 400 games, 65.8%"
    requirement: LOCK-01
    verification: []
    human_judgment: true
    rationale: "Whether multiball comes often enough is the user's to say, in play session 1 (11-16)"
  - id: D5
    description: "The rules are on by default, and all three closed recording sets are equal bit for bit"
    verification:
      - kind: unit
        ref: "src/harness/compose-game.test.ts#composeGame: the switch of the lock rules (11 D-33)"
        status: pass
      - kind: integration
        ref: "src/harness/replay-v11.test.ts (32 replays, 42,110 rows), replay-targets.test.ts (17, 43,237), replay-missions.test.ts (3, 23,283)"
        status: pass
    human_judgment: false

duration: 57 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 12: The Players Measured, and the Rules On Summary

**Lock, multiball and jackpot are on by default. 400 games for each scripted player keep all three ratios of D-32 with the values as planned, but the lead of aiming over the bumpers fell from 29% to 18%, close to the 15% asked for**

## Performance

- **Duration:** 57 min, about 30 of them for measurements and the full check
- **Started:** 2026-12-27T05:20:35Z
- **Completed:** 2026-12-27T06:17Z
- **Tasks:** 3
- **Files:** 2 created, 14 modified

## What the measurement says

1,600 games on `22ee806`, seeds 1 to 400. The script compares rules and does not say how often a person gets there. All numbers are in `11-MEASUREMENTS.md`.

| D-32 | Asked | Measured | Phase 10 |
|------|-------|----------|----------|
| Aiming against bumpers, per game | at least 1.15 | 1.18 ± 0.06 | 1.29 |
| Aiming against idle, per game | at least 4 | 14.1 | 9.3 |
| Saucer against aiming, per minute | at most 1.15 | 0.90 ± 0.02 | 0.96 |

- **The first one is close.** 400 other games would come out below 1.15 in about one of three cases. The player who only shoots the bumpers locks as many balls as the aiming one (68.5% of his games) and only collects fewer jackpots in each multiball (1.32 against 1.83).
- **D-05:** the aiming player locks a ball in 263 of 400 games, 65.8% ± 2.4. The research had the same number.
- **The gate sees less than before.** At worst it passes when aiming pays 0.87 times what the bumpers pay, 0.96 in Phase 10. Its form is the one the user chose then.

## Accomplishments

- The scripted players handle two balls: each bat looks at every ball in play, the caught ball is followed by its id, and the plunger is only for a ball launched by hand.
- One command measures all four in 10 minutes and gives the gate's numbers to the last digit with the switch off.
- The game has its rules. Every recorded game still turns them off by name, and all 52 replays are equal bit for bit.

## Task Commits

1. **Task 1: Tracer. The aiming player locks a ball, launches the second one, collects a jackpot, and the game ends** - `22ee806` (test)
2. **Task 2: 400 games for each player** - `7ef0df6` (docs)
3. **Task 3: The new reference, and the rules on for everybody** - `0c0e8a3` (feat)

The tracer's command was run again on `22ee806` before task 2 began: 2 files, 46 tests passed.

## Red run and controls

The 20 numbers of before (seeds 1 to 5) were taken on `d3b39f1`. In the red run they passed on the old player.

| Target test | Expected | Before the change |
|-------------|----------|-------------------|
| The aiming player locks a ball, launches the second one, collects a jackpot and gets to the end | the game ends | no end after 200,000 steps (6 of 32 tests failed) |

- **Checker verdict:** `RED_EVIDENCE_OK`. The old player never launched the second ball, which is the planned reason.
- **Old games:** 400 games, 100 for each player, are equal to those of `d3b39f1` in score, steps, time, rank, missions, catches and flips.
- **The one place where old and new could differ** is a caught ball that the ball save replaces. It never came up in 1,200 more games with the switch off.
- **Control for the recorded game:** without its `false` the scenario `game` now fails with `game: the option lockRules: expected true to be false`. Before this plan nothing would have noticed.
- **The script, stopped the hard way,** leaves no child process behind.

## Tests that changed with the default

24 tests in 6 files failed when the rules came on. No expected value changed but the order of a step.

| File | Change | Reason |
|------|--------|--------|
| `compose-game.test.ts` | The order of a step has `multiball.tick()` before `missions.tick()`; the listeners are three; the rows about the default turned round | It describes the default game |
| `compose-game.test.ts`, the queue tests | `lockRules: false` | They attach rules of their own, and a session takes only one set |
| `plunge-guide.test.ts` | `lockRules: false` | The same, in one test |
| `saucer.table.test.ts` | `lockRules: false` | Its falling bank lights the lock, and the catch then keeps the ball instead of starting a mission |
| `lamps.test.ts` | `lockRules: false` | The lamps of Phases 6 to 10 are about one ball: its arrows, and a saucer that starts missions |
| `cue-pipeline.test.ts` | `lockRules: false` | The targets of Clear the Shutters light the lock, so the next catch starts no mission |
| `presentation.determinism.test.ts` | `lockRules: false` in the game of the completed mission | Three targets fall in it, and it then ended at rank 3 instead of 2 |
| `replay-scenarios.test.ts` | "only when told to" is "unless told otherwise" now | The default |

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1 | 2 files, 46 tests passed |
| Command of task 2 | four rows with 400 games |
| First command of task 3, on the committed code | 6 files, 205 tests passed |
| `npm run check` | exit 0: typecheck, lint, format, soak (348 s), test (183 s) |
| Closed sets | equal: 32 replays (42,110 rows), 17 (43,237), 3 (23,283) |
| Recordings | `changed: none, edited in history: none` |

The gate gave 615,577 points for the aiming player and 513,214 for the bumpers, the numbers of seeds 1 to 100 of the long measurement.

## Decisions Made

- **What to shoot at is a function of its own**, `shotOf()`, so that it can be tested without a game.
- **`bumpers` and `saucer` may play without a lock**; only the aiming player has to have locks and jackpots.
- **Locks and jackpots are required twice**, in each part of the gate and over all 100 games.

## Deviations from Plan

None in what was built. Details of the process:

- **The idle player never lit a lock in 1,200 games.** His test lights it by hand and lets the ball fall into the cup by chance.
- **The full check ran just before the commit of task 3, not after it.** Two comments in test files were rewrapped in between. Format, lint, types and the first command of task 3 ran again on the committed code.
- **The commit of task 3 was amended once**, for its message only, before anything followed it.
- **Five test files beside the plan's list changed**, as the plan expects.
- **The measurement ran with 9 processes**, the free cores of that moment less two.
- **The commits are on `master`.** Nothing was pushed.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## Issues Encountered

None.

## Known Stubs

None. The page plays with the rules from this commit on, still without lamps, texts and sounds of its own. Those come with 11-13 to 11-15.

## Next Phase Readiness

- **For 11-14:** `makeGame()` in `lamps.test.ts` has the rules of the lock off. A test of the new lamps passes `lockRules: true`. With two balls `isOrbitLit()` is true when any of them could be paid, so the test of seeded games, which follows one ball, does not hold there.
- **For 11-15:** `missionGame()` in `cue-pipeline.test.ts` has them off too, and takes no option for it yet.
- **For 11-16:** the share for the message to the user is 65.8%, and the jackpot values are still those of D-19.
- **For 11-17:** any change of D-01 or D-19 needs the measurement again. Watch aiming against bumpers first. Values can be tried in another checkout with `--root`.
- **For 11-18:** seeds 13 (5 jackpots in 1 lock) and 26 (3) of the aiming player are games with many jackpots.

## Self-Check: PASSED

All 16 files are there, and the commits `22ee806`, `7ef0df6` and `0c0e8a3` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
