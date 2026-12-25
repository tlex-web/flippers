---
phase: 10-missions-ranks
plan: 09
subsystem: testing
tags: [missions, tuning, scripted-players, soak-gate, goal-lamps, probes]

requires:
  - phase: 10-missions-ranks (10-08)
    provides: "The user's answers of play session 1, as decision lines in 10-MEASUREMENTS.md"
provides:
  - "The rules as the user asked for them: 15 spins, and a goal lamp that is not lit is not drawn"
  - "Probe mission-shots: every shot a mission asks for can be made from both bats"
  - "playMissionGame(player, seed): whole games of four scripted players with the keys of a player"
  - "Gate mission-players: 100 games for each player in every soak run, judged against REFERENCE in mission-scores.ts"
affects: [10-10, 10-13, 10-14, Phase 11, Phase 12]

# chars/4 over the changed lines of the eight commits.
actuals:
  tokens: 19609
  tasks: 3
  commits: 8
plan_head_before: b8b9fd06ba4f24c487f6ae589626fdfbae2fc2e0
plan_head_after: 76e6436acd3055db4b04fab0b7f1608d10f569de

tech-stack:
  added: []
  patterns:
    - "Games of one gate that are played in several files travel in task.meta and are judged together by a global setup when the run is over"
    - "A ratio is proven once on a long measurement; the soak gate only checks that the game still gives those means"

key-files:
  created:
    - src/harness/mission-shots.test.ts
    - src/harness/mission-players.ts
    - src/harness/mission-players.test.ts
    - src/harness/mission-players-gate.ts
    - src/harness/mission-judge.ts
    - src/harness/mission-scores.ts
    - src/harness/mission-scores.test.ts
    - "src/harness/mission-players-{idle,bumpers,aiming,saucer}-?.gate.test.ts (22 files)"
  modified:
    - src/game/tuning.ts
    - src/render/lamps.ts
    - src/render/palette.ts
    - src/render/static-layer.ts
    - src/render/table-renderer.ts
    - src/harness/aimed-flip.ts
    - src/harness/orbit-shots.test.ts
    - scripts/check.mjs
    - vitest.gate.config.ts
    - .planning/REQUIREMENTS.md
    - .planning/phases/10-missions-ranks/10-UI-SPEC.md
    - .planning/phases/10-missions-ranks/10-MEASUREMENTS.md

key-decisions:
  - "User decision A, 2026-12-25: the 15% lead of aiming over bumpers is checked once on the means of 400 games; every soak run plays 100 games for each player and fails when a mean has moved two errors from them. A shift of around 15% can be missed"
  - "The judge of the scripted players is a global setup and not a reporter, because --reporter in check.mjs replaces the reporters of the config"
  - "The lap of light after a mission still lights up the goal lamps, which fade to nothing; the orchestrator decided it, the user has not been asked"

patterns-established:
  - "When a mean of the gate falls outside after a change of the rules: measure REFERENCE again with 400 games and look at the ratios, never move a limit"

# The plan's requirements stay open until 10-14.
requirements-completed: []

coverage:
  - id: D1
    description: "Crank the Dynamo takes 15 spins, and MISS-02 names 2 drop targets"
    requirement: MISS-02
    verification:
      - kind: unit
        ref: "src/game/missions.test.ts"
        status: pass
      - kind: other
        ref: "The comparison of decision line, constant and wording in task 1"
        status: pass
    human_judgment: true
    rationale: "Whether 15 spins feel right is asked in session 2"
  - id: D2
    description: "A goal lamp that is not lit is not drawn"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts, static-layer.test.ts, lamps.test.ts"
        status: pass
    human_judgment: true
    rationale: "Whether the table is calmer and the goal still found at once can only be judged by playing; nobody has watched it in motion"
  - id: D3
    description: "Every shot a mission asks for can be made from both bats"
    requirement: MISS-02
    verification:
      - kind: integration
        ref: "src/harness/mission-shots.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Aiming at the lit shot pays more than idling and than shooting only bumpers, and idling completes no mission"
    verification:
      - kind: unit
        ref: "src/harness/mission-scores.test.ts#the reference of the scripted players keeps D-37"
        status: pass
      - kind: integration
        ref: "npm run soak, the four lines [activity] mission-players/"
        status: pass
    human_judgment: false

duration: "about 2h 35min over two agents, the wait for the user included"
completed: 2026-12-25
status: complete
---

# Phase 10 Plan 09: What Session 1 Decided, and the Proof That Aiming Pays Summary

**The Dynamo takes 15 spins and unlit goal lamps are gone from the table. Seeded flips make every mission shot from both bats, and four scripted players show that aiming at the lit shot pays 1.29 times what the bumpers pay and 9.3 times what idling pays.**

## Performance

- **Duration:** about 2 h 35 min over two agents, the wait for the user's decision included
- **Completed:** 2026-12-25
- **Tasks:** 3 of 3
- **Commits:** 8

## Task Commits

1. **Task 1: From the user's words to the tuned rules**
   - `9dc2437` (feat) Crank the Dynamo takes 15 spins
   - `35bffed` (docs) MISS-02 says "2 drop targets"
   - `91b452d` (feat) a goal lamp that is not lit is not drawn, with the rows of 10-UI-SPEC.md
   - `ac5f2c3` (test) the lap's "only adds light" test no longer runs into its time limit
   - `8ec51b6` (docs) "After session 1"
2. **Task 2: Every shot of a mission can be made** - `74bc040` (test)
3. **Task 3: Four scripted players**
   - `3d0cceb` (test) the players, and what they score
   - `76e6436` (test) the reference, the gate and its judge

Tasks 1, 2 and the first commit of task 3 are the work of a first agent, which stopped at the decision below. A second one did the rest and wrote this file.

## The decision

Limits two errors away from the mean of 100 games cannot also be 1.15 apart: the floor for aiming was 331,500 and 1.15 times the bumpers' ceiling 408,600. The user chose between two forms, word for word "A": the lead is checked once on the 400 games already played, and every full check plays 100 games for each player and fails if they move far from those means. **It can miss a shift of around 15%.** The whole question stands in 10-MEASUREMENTS.md, "Scripted players".

| Player | Judged | Reference | Floor | Ceiling | D-37 breaks beyond | Now |
|---|---|---|---|---|---|---|
| Idle | Points per game | 43,507 ± 1,467 (100 games) | 39,358 | 47,656 | The ceiling | 43,507 |
| Bumpers | Points per game | 313,296 ± 9,627 (400) | 270,243 | 356,349 | The ceiling | 314,280 |
| Aiming | Points per game | 402,712 ± 13,714 (400) | 341,381 | 464,043 | The floor | 380,350 |
| Aiming | Points per 60 s | 276,486 ± 4,571 (400) | 256,044 | 296,928 | The floor | 269,390 |
| Saucer | Points per 60 s | 265,766 ± 6,526 (100) | 247,308 | 284,224 | The ceiling | 265,766 |

Limits: `reference ± 2 * error * sqrt(games / 100 + 1)`, because both the 100 games of the gate and the reference are uncertain. Idle completed 0 missions in 100 games (at most 1). Aiming started 290, completed 103 and failed 187. At worst a run would pass in which aiming pays 0.96 times what the bumpers pay. Idle and the saucer keep their ratios at the limits too.

## Controls, each seen to fail

**Mission points 0 and multiplier 1**, the five aiming files, exit 1 although all five tests pass:

```
[mission-players] FAILED aiming: score 245421 is beyond its floor of 341381, the side on which aiming no longer pays as D-37 asks
[mission-players] FAILED aiming: perMinute 173824 is beyond its floor of 256044, the side on which aiming no longer pays as D-37 asks
```

**One part under a wrong label**, `npm run check -- --only soak`, exit 1:

```
soak exit 0 292.4s FAILED: no [activity] line from mission-players/aiming/c
```

**One file taken away**, the aiming files without part c, exit 1:

```
[mission-players] FAILED aiming: 80 games instead of 100, missing seeds 41 42 ... 60: not judged
```

**The activity line of `mission-shots` removed** (first agent), `npm run check -- --only test`:

```
test exit 0 163.1s FAILED: no [activity] line from mission-shots
```

## Verification

| Check | Result |
|---|---|
| `npm run soak`, alone | exit 0, 298 s, 41 tests. A run before it took 328 s |
| `npm run check`, alone, on the content of `76e6436` | exit 0, 546 s: typecheck 36, lint 43, format 46, soak 365, test 179 |
| `npm run check -- --only size-0.12,size-0.10,size-0.09` on `76e6436` | exit 0, 86, 91 and 87 s. Needed because `pads.test.ts` uses the changed `aimed-flip.ts` |
| Count, user's line and wording of MISS-02 | exit 0, `Shutters count: 2, "yes"`, tuning 2, MISS-02 new |
| Closed recordings | none changed, none edited in history |
| `package.json`, `package-lock.json` | unchanged |

**Soak time.** Before: 337 s alone, 197 to 314 s inside the check. Now: 298 and 328 s alone, 365 s inside the check. The load on the computer changes these more than the new files do. In the run of 298 s the new files took 1,441 of 3,227 s of test time, which on 12 workers is about 2 minutes. The slowest new file took 94 s, the slowest old one 158 s.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The judge did not run inside `npm run check`**
- **Found during:** Task 3, by the control with the wrong label
- **Issue:** It was a reporter in `vitest.gate.config.ts`. `check.mjs` passes `--reporter=default`, which replaces the reporters of the config. `npm run soak` judged, the full check would not have; the missing labels of the four players showed it
- **Fix:** The judge is a global setup that judges when the run is over. All three controls were run again, with the flags of `check.mjs`
- **Committed in:** `76e6436`; the faulty form was never committed

**2. [Rule 1 - Bug] A test of the lap of light ran into its time limit**
- **Found during:** Task 1. It failed the full suite twice on a busy computer
- **Fix:** It collects the lamps that are darker and expects none, 54 ms instead of 1,241, and still fails when the lap puts lamps out
- **Committed in:** `ac5f2c3`

### Other differences

- **The form of the limits:** the user's decision "A", see above.
- **22 gate files instead of 3.** One file for a player would have been the slowest of all. No part is judged by itself, because 10 to 50 games scatter too much.
- **The constants stand in `mission-scores.ts`,** not in `mission-players.ts`, together with `summarizeGames()`, because the main process of Vitest loads them without the game.
- **Aiming has a second limit, points per minute.** The saucer is compared with it, and so that ratio holds at the limits as well.
- **More files:** `mission-players.test.ts` and `mission-scores.test.ts` (fast tests), `mission-players-gate.ts`, `mission-judge.ts`, `vitest.gate.config.ts`. For the lamps `palette.ts`, `static-layer.ts` and `table-renderer.ts` had to change as well. `hud.ts` and `recipes.ts` did not.
- **The floors of the orbits** moved from `orbit-shots.test.ts` to `aimed-flip.ts`, so that both probes share them. The numbers are the same.
- **The lap of light:** the plan does not say what happens to the goal lamps in it. The orchestrator decided that they light up and fade to nothing.

## What was not checked

- Nobody has watched the blink or the lap of light in motion. There are single pictures only.
- No picture was made with reduced motion.
- `mission-shots` was not run at 0.09 and 0.12 m.
- `npm run check -- --build` and `--sizes` in one piece were not run. The three size checks were, by name.
- The limits say nothing about a person: the players are scripts.

## Known Stubs

None.

## Issues Encountered

The score of a single game scatters by about 274,000 points for the aiming player. A change that only shuffles the games puts each mean outside its limits in about 1 of 20 cases. Then the reference has to be measured again. The same code always gives the same result.

## User Setup Required

None.

## Next Phase Readiness

Ready for 10-10, whose seed search can use the tuned rules. For session 2 (10-14): the five mission sounds, 15 spins, the table without the dark diamonds, and the lap of light. Phase 11 changes the points and has to measure `REFERENCE` again.

## Self-Check: PASSED

All seven new source files and 22 gate files exist, `check.mjs` names 22 parts, the eight commits are in the history, the three sections stand in 10-MEASUREMENTS.md, and `src`, `scripts` and the gate config are the ones that the full check ran on.
