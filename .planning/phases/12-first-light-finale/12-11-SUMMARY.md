---
phase: 12-first-light-finale
plan: 11
subsystem: testing
tags: [first-light, scripted-players, soak, probe, measurement, resume]

requires:
  - phase: 12-first-light-finale (12-07)
    provides: "MissionGameOptions.finaleRules and all balls as third argument of onStep"
  - phase: 12-first-light-finale (12-06)
    provides: "Multiball.firstLight with its own counters of starts, ends and jackpots"
  - phase: 12-first-light-finale (12-05)
    provides: "promoteToTop() for tests and tools"
provides:
  - "MissionGame.firstLights, firstLightEnds, firstLightJackpots, firstLightPoints, firstLightSaved, apart from the numbers of Double Dawn"
  - "MissionGameOptions.fromDawnwarden and stopWhen"
  - "GamesSummary.perFirstLight: jackpots and points of one First Light with their errors"
  - "The probe first-light-probe/a and /b in the soak, with FIRST_LIGHT_REFERENCE and playFromDawnwarden()"
  - "limitsOf(reference, games, errors), with the values of the players as defaults"
  - "measure-players.mjs of Phase 12: --finale-rules, --from-dawnwarden, --out written game by game, --resume"
affects: [12-12, 12-13, 12-19, soak, scripted players]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 105000
  tasks: 3
  commits: 4
plan_head_before: 4d131b47f6cb0a31cf57bf54ea4817c84e261866
plan_head_after: 504b786890e9650704a87e90c2ba8358968768ee

tech-stack:
  added: []
  patterns:
    - "A long measurement writes each game at once behind a line with its rules and a hash of the source, and the same command goes on after a stop"

key-files:
  created:
    - src/harness/first-light-probe.ts
    - src/harness/first-light-probe.test.ts
    - src/harness/first-light-probe-a.gate.test.ts
    - src/harness/first-light-probe-b.gate.test.ts
    - .planning/phases/12-first-light-finale/measure-players.mjs
  modified:
    - src/harness/mission-players.ts
    - src/harness/mission-players.test.ts
    - src/harness/mission-scores.ts
    - src/harness/mission-scores.test.ts
    - scripts/check.mjs

key-decisions:
  - "Balls saved in First Light are counted apart as well, so savedInMultiball means the same as before"
  - "The probe also fails when fewer than three quarters of its games come to a First Light, because its limits widen with fewer of them"
  - "The measuring script goes by a hash of the source without its tests, not by the commit: a commit of documents does not end a measurement, and a change that is not committed does"

patterns-established:
  - "Games from Dawnwarden go through playFromDawnwarden(), in the soak and in the script, so their numbers can be compared"

requirements-completed: []

coverage:
  - id: D1
    description: "A game of a scripted player can start at Dawnwarden, and its First Light is counted apart from Double Dawn in starts, ends, jackpots, points and saved balls"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/harness/mission-players.test.ts#a game from Dawnwarden through one First Light (12 D-35)"
        status: pass
      - kind: unit
        ref: "src/harness/mission-scores.test.ts#sums up First Lights, and what one of them brings, by hand-checked numbers"
        status: pass
    human_judgment: false
  - id: D2
    description: "The scripted players play their old games with every number of before"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/harness/mission-players.test.ts#with the lock rules off the players play their old games (11 D-33)"
        status: pass
      - kind: integration
        ref: "src/harness/mission-players.test.ts#finaleRules: games that never reach Dawnwarden are the same with them (12 D-31, D-32)"
        status: pass
    human_judgment: false
  - id: D3
    description: "40 games from Dawnwarden in every soak run judge how many jackpots one First Light brings, and a broken one fails"
    requirement: "FINAL-01"
    verification:
      - kind: other
        ref: "src/harness/first-light-probe-a.gate.test.ts and first-light-probe-b.gate.test.ts (npm run soak)"
        status: pass
      - kind: integration
        ref: "src/harness/first-light-probe.test.ts#the probe of First Light (12 D-35, D-36)"
        status: pass
    human_judgment: false
  - id: D4
    description: "One command measures the four players with the finale, and goes on after a stop with the same tables as in one piece"
    requirement: "FINAL-01"
    verification:
      - kind: other
        ref: "node .planning/phases/12-first-light-finale/measure-players.mjs --players aiming --games 10 --jobs 2 --from-dawnwarden --finale-rules on"
        status: pass
      - kind: manual_procedural
        ref: "A run ended by force after 4 of 10 games and resumed: file and tables equal byte for byte those of a run in one piece"
        status: pass
    human_judgment: false

duration: 52min
completed: 2026-12-31
status: complete
---

# Phase 12 Plan 11: Instruments for First Light Summary

**A probe in the soak that starts at Dawnwarden and judges the 13.35 jackpots of one First Light, counters that keep it apart from Double Dawn, and a measuring script for the 1,600 games that goes on after a stop**

No rule of the game changed. `finaleRules` stays off by default, and no recording, no reference and no limit of the players was moved.

**12-12 has to know before it starts:** with the numbers of the research one test of `mission-scores.test.ts` will fail. See "Next Phase Readiness".

## Performance

- **Duration:** 52 min
- **Started:** 2026-12-31T03:53:05Z
- **Completed:** 2026-12-31T04:45:00Z
- **Tasks:** 3
- **Files:** 5 created, 5 modified

## Accomplishments

- `playMissionGame()` can start at Dawnwarden and be left where `stopWhen` says so. What its First Light brings is counted by itself.
- Every soak run now plays 40 games from Dawnwarden and fails when one First Light does not end, or pays too little or too much.
- 12-12 needs one command for its 1,600 games, and gives the same one again after a stop.

## What one First Light brings

40 games of the aiming player, seeds 1 to 40, played with the finished rules:

| | First Lights | Jackpots each | Left orbit | Right orbit | Targets | Saucer | Points each | Balls saved each | Length in s |
|---|---|---|---|---|---|---|---|---|---|
| Now | 40 | 13.35 ± 0.37 | 0.93 | 3.23 | 1.95 | 7.25 | 1,169,775 ± 28,494 | 4.08 ± 0.27 | 47.98 ± 0.13 |
| Research (prototype) | 197 | 13.45 ± 0.18 | 0.97 | 2.85 | 1.84 | 7.79 | 1,166,364 ± 13,943 | 4.30 ± 0.13 | 48.14 ± 0.06 |

Jackpots, points, saved balls and length agree within two errors. That is 7.3 times the 1.83 jackpots of a Double Dawn. 12-12 measures it with 100 games.

The lines of the soak:

```
[activity] first-light-probe/a ball=0.1 seed=1: games=20 steps=191413 firstLights=20 ends=20 jackpots=267 jackpotsEach=13.35 jackpotsError=0.52 floor=11.67 ceiling=15.23 points=23473600 pointsEach=1173680 saved=84
[activity] first-light-probe/b ball=0.1 seed=21: games=20 steps=186660 firstLights=20 ends=20 jackpots=267 jackpotsEach=13.35 jackpotsError=0.52 floor=11.67 ceiling=15.23 points=23317400 pointsEach=1165870 saved=79
```

Both parts have 267 jackpots by chance. Their games are different ones, and the script gives the same sums for both.

**Time:** 84 s for `a` and 82 s for `b`, with two workers side by side. The slowest file of the players took 128 s in the last full check (`bumpers`, part `d`).

## How long the 1,600 games of 12-12 will take

They are about 23 million steps: 22.3 million by the lines of the soak, times four, and up to a million for the First Lights. How fast they go depends on what else the computer does:

| Measured here | Processes | Steps a second | 1,600 games |
|---|---|---|---|
| Quietest moment | 5 | 14,100 | about 30 min |
| Later | 7 | 11,600 | about 35 min |
| 40 games of all four players | 5 | 4,350 | about 90 min |
| The same earlier, computer at 70% | 5 | 3,250 | about 2 h |
| Beside a lint run of mine | 5 | 2,450 | about 2 h 40 min |

So plan for **half an hour at best and two hours on the busy computer**, not for the 25 minutes of 12-12. A process needs 170 MB, and five of them with their parent about 950 MB. With seven it was no faster than with five.

```
node .planning/phases/12-first-light-finale/measure-players.mjs --games 400 --finale-rules on --jobs 5 --out <file outside the repo> --resume
```

The same line goes on after a stop. Lost are only the games that were just being played. The 100 games from Dawnwarden take 1 to 7 minutes.

## Task Commits

1. **Task 1: The aiming player from Dawnwarden through one First Light (tracer)** - `9bc79bf` (test)
2. **Task 2: The probe in the soak** - `6813c74` (test)
3. **Task 3: The script for the long measurement** - `9314ed1` (docs), and `504b786` (docs) with a column that says which limit is kept

Failing tests first, in the same commit as the change, because the plan names one commit per task. The check of GSD said `RED_EVIDENCE_OK` for both:

- **Task 1:** `expected undefined to be 1` for the First Lights of a game. Assessment: no option starts at Dawnwarden and nothing counts First Light, the planned gap. The first report could not be read by the check, because Vitest breaks its lines. The change was written by then. So the old source was put back for a second run of the same test, which gave this report.
- **Task 2:** `expected '' to contain '6.00 jackpots in 20 First Lights is below its floor...'`. Assessment: the judge finds nothing yet, the planned gap.

## Controls

All in `first-light-probe.test.ts`, run each time:

| Broken | What the judge says |
|---|---|
| The real rules with a third of the time | 5.33 jackpots in 3 First Lights, below the floor of 9.04 and below three times a Double Dawn |
| A made-up mean of 6 or 20 | below its floor, above its ceiling, each with the number. 13 passes |
| A made-up mean of 5 | also fewer than 3 times the 1.83 of a Double Dawn |
| One First Light without an end | `1 of 20 First Lights did not end on time: seed 7` |
| First Lights in 14 of 20 games alone | too few to judge |

## The script, tried

- **Broken off and resumed:** `--players aiming --games 10 --finale-rules on`, ended by force after 4 games, with half a line added to the file by hand. Resumed with another number of processes, the file and the tables were equal byte for byte those of a run in one piece. The 40 games from Dawnwarden were stopped by a time limit after 25 and resumed too, with the sums of the soak.
- **On and off:** 40 aiming games. 39 never reach Dawnwarden, and one does without a First Light. All 40 are the same in every number with both settings.
- **Against the code before this plan:** 40 games, ten of each player, are the same in every field as on 4d131b4.
- A file of other rules is refused, and so is one of other code. A file that is there is not written over without `--resume`.
- Whole games with a First Light: one in six games of the saucer player, 16 jackpots, in the right columns.

## Deviations from Plan

**1. [Rule 2 - Missing check] A probe with few First Lights would have passed with any mean**
- **Issue:** The limits follow the number of First Lights. With one or two of them they are so wide that every mean lies inside.
- **Fix:** Fewer than three quarters of the games with a First Light fail. The research had 98%, and here it was all 42.
- **Committed in:** 6813c74

**2. Balls saved are apart too**
- The plan splits the jackpots alone. `savedInMultiball` would then have grown by the four balls of each First Light.
- **Committed in:** 9bc79bf

**3. "Or with a tilt" is not judged**
- No scripted player nudges, so none can tilt, and nothing in `MissionGame` would say so. The probe asks that every First Light ends on time. Tilts are the work of the watchdog's part `c`.

**4. Small ones**
- `limitsOf()` takes the number of games and of errors, so that the probe computes its limits with the same formula. A test holds that the players' limits did not move.
- The players' own soak lines also say `firstLights` and `firstLightJackpots`.
- The script hands out one game at a time instead of five, writes each at once, and limits its processes by free memory when `--jobs` is not given.

---

**Total deviations:** 1 auto-fixed (missing check), 3 notes
**Impact on plan:** None on the goal. No scope creep.

## Issues Encountered

- The jackpots of the Double Dawn that follows a First Light count as those of Double Dawn, and that one has no start. So "jackpots per Double Dawn" goes up a little in games with the finale: about 0.4 for each First Light by the research. The script says so below its table.
- Other programs used 20 to 70% of the computer, and 1.3 to 5.5 GB were free. No test failed by its time limit. The nearest was 22 of 30 s, in a control that is older than this plan.

## Verification

- Task 1: `types 0, tests 0`, 63 tests in 2 files. Run again after the commit as the tracer gate, with the same result. `BEFORE` has no change, and no new line of `mission-players.ts` asks the random source.
- Task 2: `unit 0, gates 0`, 8 tests and 2 gate files.
- Task 3: `verify 0`, with the row `| aiming | 10 (1 to 10) |`.
- On `9314ed1`: types 0, ESLint and Prettier over the whole project 0, 25 tests of the two short files passed. The commit after it changes the script alone, which was linted and run again.
- Recordings, table and packages: no change.
- **Not run:** the whole soak and the full check. The new labels in `check.mjs` are printed by the gates, as the lines above show, but the runner itself has not seen them yet.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **A test that will probably fail in 12-12:** "the saucer pays at most 1.15 times what aiming pays per minute, also at their limits" in `mission-scores.test.ts`. The numbers of the research give 0.983 ± 0.040 for the means, which keeps 11 D-32. At the limits of the gate they give **1.272**, because one First Light scatters so much (1.041 today). 12-12 says that these tests stay as they are, so that has to be decided there and not by a number moved to let it pass. More games in the gate make its limits narrower. The other ratio at the limits, aiming against idle, stays far above 4 (11.9).
- `FIRST_LIGHT_REFERENCE` holds the research's 13.45 ± 0.18 from 197. The script prints the line that replaces it, and the sentence that 12-18 quotes.
- A change in `src`, the new references too, makes an unfinished file of the script useless for `--resume`. So finish the measurement first.
- FINAL-01 stays open.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-31*

## Self-Check: PASSED

The four commits are in the history, the ten files and this file exist, and the coverage block has no error (4 of 4 covered by passing checks).
