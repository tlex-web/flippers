---
phase: 12-first-light-finale
plan: 12
subsystem: testing
tags: [first-light, scripted-players, soak, measurement, reference, default-on]

requires:
  - phase: 12-first-light-finale (12-11)
    provides: "measure-players.mjs, the counters of First Light, the probe and limitsOf()"
  - phase: 12-first-light-finale (12-04)
    provides: "The switch finaleRules in composeGame()"
provides:
  - "First Light in the game: finaleRules is on by default in composeGame() and playScriptedGame()"
  - "12-MEASUREMENTS.md: what one First Light brings, 1,600 whole games, the three limits, and what the gate judges"
  - "REFERENCE of whole games with the finale, and GATE_REFERENCE of the same games without First Light"
  - "MissionGame.firstLightInPlay and GamesSummary.withoutFirstLight"
  - "FIRST_LIGHT_REFERENCE of the finished rules"
affects: [12-13, 12-14, 12-17, 12-18, 12-19, soak, scripted players]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 120000
  tasks: 3
  commits: 5
plan_head_before: 2040ab274b8030378cfe6ba00b54702212331bac
plan_head_after: 64635a92915ce1e16ba8597c4fbac953afcd7ae6

tech-stack:
  added: []
  patterns:
    - "A rare event with a large payout is judged by a probe of its own, and left out of the gate that judges the means"

key-files:
  created:
    - .planning/phases/12-first-light-finale/12-MEASUREMENTS.md
  modified:
    - src/harness/mission-scores.ts
    - src/harness/mission-scores.test.ts
    - src/harness/mission-players.ts
    - src/harness/mission-players.test.ts
    - src/harness/first-light-probe.ts
    - src/harness/first-light-probe.test.ts
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts
    - src/harness/scripted-game.ts
    - src/harness/replay-scenarios.test.ts
    - src/game/missions.table.test.ts
    - .planning/phases/12-first-light-finale/measure-players.mjs

key-decisions:
  - "User, 2026-12-31: the gate of the players judges points and time without First Light, and First Light keeps its own check, the probe"
  - "The jackpot of First Light stays at 75,000: all three limits of 11 D-32 hold for the means of whole games"
  - "First Light is on by default from 64635a9 on"

patterns-established:
  - "REFERENCE is what whole games pay and is compared among the players. GATE_REFERENCE is what a soak run is compared with"

requirements-completed: []

coverage:
  - id: D1
    description: "The default game has First Light, and the four closed sets still play without it"
    requirement: "FINAL-01"
    verification:
      - kind: unit
        ref: "src/harness/compose-game.test.ts#composeGame: the switch of the rules of the finale (12 D-31)"
        status: pass
      - kind: integration
        ref: "src/harness/replay-scenarios.test.ts and the four replay tests"
        status: pass
    human_judgment: false
  - id: D2
    description: "Aiming still pays most with the finale: the three limits of 11 D-32 hold for 400 games of each player"
    requirement: "FINAL-01"
    verification:
      - kind: unit
        ref: "src/harness/mission-scores.test.ts#the reference of the scripted players keeps D-37"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every soak run compares the players with their means without First Light, and says so when they move by 20%"
    requirement: "FINAL-01"
    verification:
      - kind: other
        ref: "npm run soak, the lines [activity] mission-players/*"
        status: pass
      - kind: unit
        ref: "src/harness/mission-scores.test.ts#a shift of 20% is found beside First Lights, and named"
        status: pass
    human_judgment: false
  - id: D4
    description: "When only First Light pays less, the probe says so"
    requirement: "FINAL-01"
    verification:
      - kind: unit
        ref: "src/harness/first-light-probe.test.ts#control: when only First Light pays less, this judge says so and that of the players does not"
        status: pass
    human_judgment: false

duration: 82min
completed: 2026-12-31
status: complete
---

# Phase 12 Plan 12: First Light Is On Summary

**1,600 games measured with the finale, First Light on by default, and a gate that judges the players without it, because the user chose to count it separately**

The plan stopped once before task 3. Two tests failed with the measured references, and the user decided how the check goes on. See "The checkpoint".

## Performance

- **Duration:** 82 min of work, without the wait for the user's answer
- **Started:** 2026-12-31T05:26:00Z
- **Completed:** 2026-12-31T08:30:00Z
- **Tasks:** 3
- **Files:** 1 created, 12 modified

## Accomplishments

- The game has its finale: whoever reaches Dawnwarden can start First Light at the saucer.
- It is known what it pays, and that aiming still pays most.
- The soak watches over both, each with a judge that has been shown to fail.

## What was measured

All of it stands in `12-MEASUREMENTS.md`, on the code of `2040ab2`.

One First Light, aiming player: 13.50 ± 0.25 jackpots, 1,169,540 ± 19,389 points, 98 First Lights. That is 7.4 times the 1.83 jackpots of a Double Dawn.

| 11 D-32, whole games | Asked | Measured | |
|---|---|---|---|
| Aiming against bumpers, per game | at least 1.15 | 1.325 ± 0.087 | kept |
| Aiming against idle, per game | at least 4 | 16.53 ± 0.89 | kept |
| Saucer against aiming, per minute | at most 1.15 | 0.983 ± 0.040 | kept |

Each rank has as many games at the end as in Phase 11. The research had the same points per game and the same number of First Lights, to the last digit.

## The checkpoint

With these references two tests of `mission-scores.test.ts` failed:

1. "the saucer pays at most 1.15 times what aiming pays per minute, also at their limits": 1.272 at the limits.
2. "aiming passes on its reference and fails far from it on both sides": it moves the points by 20%, and the limits of points per game had come to lie 23% away.

The cause is the same: few games have a First Light, and it pays 1.2 million, so 100 games scatter too much.

**Decision of the user, 2026-12-31, asked by the orchestrator:** count First Light separately. The user was told that the worst case is 1.11, that no limit moves, that the check takes no longer, and that it no longer notices if First Light is reached more often or pays the saucer or bumper player more. The other ways were 450 games in the gate for two players, or to drop the question at the limits.

With `GATE_REFERENCE` both tests pass. The second one was not touched. The first asks for the same 1.15, now at the limits that the gate has: 1.111. Its question about the means is still asked of whole games. 1.15, `LIMIT_ERRORS` and `GATE_GAMES` are as they were.

**Nothing in the soak judges** how often a whole game comes to a First Light, or what it pays the saucer and the bumper player. Both are printed.

## The soak with the new references

The full check on `64635a9` judged the soak with them for the first time. 100 games of each player, seeds 1 to 100:

| Player | Judged, without First Light | Now | Limits | Whole games, printed | First Lights |
|---|---|---|---|---|---|
| idle | Points per game | 43,507 | 40,213 to 46,491 | 43,507 | 0 |
| bumpers | Points per game | 520,640 | 443,108 to 609,256 | 539,419 | 2 |
| aiming | Points per game | 630,936 | 526,786 to 751,610 | 664,664 | 3 |
| aiming | Points per 60 s | 378,730 | 343,577 to 414,889 | 393,427 | 3 |
| saucer | Points per 60 s | 337,433 | 325,040 to 381,756 | 379,271 | 11 |

One of the lines:

```
[activity] mission-players/aiming games=100 scoreWithoutFirstLight=630936+-50270 (526786 to 751610) perMinuteWithoutFirstLight=378730+-14685 (343577 to 414889) wholeScore=664664+-63171 wholePerMinute=393427+-20339 (not judged) secondsInPlay=101.4 started=259 completed=102 failed=157 ranks=19/22/38/17/4 locks=69 multiballs=69 jackpots=138 firstLights=3 firstLightJackpots=39 longestSteps=42275
```

Both parts of the probe have 13.35 jackpots in 20 First Lights, with limits of 11.68 and 15.32. All 40 ended on time.

## Shown to fail

| What moves | The judge of the players | The probe |
|---|---|---|
| Points without First Light, 20% less or more (made-up games of all four players, First Lights among them) | names each judged mean, "without First Light" | not asked |
| The same with the 100 real games of the aiming player: 504,749 and 757,123 points per game | below the floor of 526,786, above the ceiling of 751,610 | not asked |
| Only First Light: 10 jackpots each instead of 13 (made-up games) | silent | 10.00 is below its floor |
| Only First Light: a third of its time, real rules (from 12-11) | not asked | below its floor |
| Only First Light: nothing, or three times as much (100 real games of the aiming and of the saucer player) | silent, `wholeScore` moves | not asked |

The rows with 100 real games changed the numbers of the stored games. No other game was played for them.

## Task Commits

1. **Task 1: What one First Light brings** - `9e47b58` (docs)
2. **Task 2: 400 games for each player** - `5dfd101` (docs)
3. After the checkpoint, for task 3: `d7edfa0` (test), the seconds of First Light, and `9ad11e5` (docs), what the gate judges
4. **Task 3: New references and the finale on** - `64635a9` (feat)

## Tests that changed

| Test | Why |
|---|---|
| `missions.table.test.ts`, its `makeGame()` | Default on. 60 rows play on after all four missions, and at Dawnwarden the next catch starts First Light and no mission. They are about the missions, so they say `finaleRules: false` |
| `compose-game.test.ts`, "off by default" | Default on. Now "on by default" |
| `replay-scenarios.test.ts`, the scripted game | Default on. "Only when told to" is now "unless told otherwise". Two comments besides |
| `mission-scores.test.ts`, two questions at the limits | They ask the limits of the gate, so `GATE_REFERENCE`. Nine new cases beside them |
| `mission-players.test.ts`, `first-light-probe.test.ts` | The new counter, and one new control |

No other test needed a change. The tests of the four closed sets have none.

## Deviations from Plan

**1. [User decision] The gate judges without First Light**
- See "The checkpoint". It needed a counter that 12-11 did not have, so `mission-players.ts` changed too. 290 games were played again with it, among them all 97 with a First Light: every other number is the same, and the seconds are those of a separate count.
- **Committed in:** d7edfa0, 9ad11e5, 64635a9

**2. `npm run check` was run in parts**
- With `gate.mjs` of the orchestrator, which runs everything of `npm run check -- --build` one after another and judges it with the rules of `scripts/check.mjs`. The one for task 1 was run by the orchestrator on `2040ab2`, before this plan began.

**3. The first form of a new test was wrong**
- "What First Light pays is printed and not judged" asked for two different numbers also where First Light pays nothing. It failed in the full unit run before the commit and was mended there.

---

**Total deviations:** 1 by the user's decision, 2 notes
**Impact on plan:** The goal is met. No scope creep.

## Verification

- **Full check on `64635a9`** with `gate.mjs`: `64635a9 (code 9ab37ea2ff): ALL PASSED`. 124 unit test files with 5,369 tests, 47 soak files with 48 tests, types, lint, format and build. The soak took 528 s.
- Commit of references and default: `64635a9` has both files. Recordings: none changed, none edited in the history. Table and packages: no change since `9fde6bc`.
- **Not done:** nobody has played First Light in the browser yet.

## Files outside the repo

`C:/Users/aster/AppData/Local/Temp/claude/s/644746018923/scratchpad/e12/`: `players-400.jsonl` (1,600 games), `dawnwarden-100.jsonl`, and `same.jsonl` with the seconds of First Light. With the first one another value of the jackpot can be worked out without playing again, because points change no ball. The folder is temporary. `measure-players.mjs` makes the games again in about 36 minutes.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **12-13 (the recorded game):** `composeGame()` plays with the finale without being asked. Name the switch all the same, like the four older sets do. The aiming player's game of seed 379, which the research named as the shortest with all parts of D-37, still has 22,218 steps and a First Light with 12 jackpots.
- **12-14 (pictures and frame costs):** `realGame()` in `look/scenes.js` names no `finaleRules`. With `--ref HEAD` it has First Light now, and with a commit before `64635a9` it has not. A pair that compares the two has to name the switch.
- **After any change of a rule:** two references have to be measured again, `REFERENCE` and `GATE_REFERENCE`. `measure-players.mjs` prints both.
- **12-18:** the sentence for the user is in `12-MEASUREMENTS.md`, the line that begins with "One First Light, aiming player".
- **Another value for the jackpot** needs new numbers in `REFERENCE` only. Those without First Light stay, because they hold none of its points.
- FINAL-01 stays open until 12-19. Nothing was pushed.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-31*

## Self-Check: PASSED

The five commits are in the history, the 13 files and this one exist, and the coverage block has no error (4 of 4 covered by passing checks).
