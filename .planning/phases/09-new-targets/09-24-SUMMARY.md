---
phase: 09-new-targets
plan: 24
subsystem: testing
tags: [code-review, ledger, spinner, recorder, soak, check]

requires:
  - phase: 09-new-targets (09-23)
    provides: "17 findings of review round 1, each with file, line, reason and proposed fix"
  - phase: 09-new-targets (09-22)
    provides: "The full-table game of seed 287 and the open recording set v1.1-targets"
provides:
  - "09-REVIEW-LEDGER.md: 17 rows for round 1, the points left open, the items other phases handed over, and what goes on to Phases 10 and 11"
  - "Section Changes since session 1 in 09-MEASUREMENTS.md: one change, for the message of session 2"
  - "A recorder that compares every file it keeps with a fresh run, and follows links before it accepts a trial folder"
  - "Slow gates in 18 files side by side, each part asked for by its full label"
affects: [09-25 last play session and recording, Phase 10, Phase 11]

# chars/4 over the changed lines of the twelve commits
actuals:
  tokens: 22782
  tasks: 2
  commits: 12
plan_head_before: 7a29d078bdc5d0433506311812db653523f55f26
plan_head_after: d3af90f25eb2a787c893038000f386e5b629238e

tech-stack:
  added: []
  patterns:
    - "A gate that is played in parts has one body in a *-gate.ts file and one small gate file per part"
    - "check.mjs takes a full label (name/part) as well as a name"

key-files:
  created:
    - .planning/phases/09-new-targets/09-REVIEW-LEDGER.md
    - src/harness/saucer-gate.ts
    - src/harness/table-soak-gate.ts
    - src/harness/reactive-table-soak-gate.ts
    - src/harness/root-shot-controls.test.ts
    - src/harness/root-shot-down.test.ts
  modified:
    - .planning/phases/09-new-targets/09-MEASUREMENTS.md
    - .planning/phases/09-new-targets/09-CONTEXT.md
    - .planning/phases/09-new-targets/09-UI-SPEC.md
    - .planning/phases/09-new-targets/09-VALIDATION.md
    - src/game/table-targets.ts
    - src/game/reactive-elements.ts
    - src/game/ball-ledger.ts
    - src/game/ball-paths.ts
    - src/harness/replays.record.ts
    - src/harness/replay-record.ts
    - src/harness/approved-table.ts
    - src/harness/soak.ts
    - src/harness/activity.ts
    - scripts/check.mjs
    - vitest.gate.config.ts

key-decisions:
  - "A serve ends the pay of a plate that still turns; the next crossing pays again (R1-WR-01)"
  - "The recorder replays every scenario and fails on a kept file that is cut off, unreadable or different (R1-IN-13)"
  - "The soak runs on three quarters of the cores, 12 of 16, and its slowest gates are split by table and by kind of run, not by fewer balls per judgement"
  - "R1-IN-06 and R1-IN-07 stay as they are in the code until the user answers at session 2"

patterns-established:
  - "A split is kept only if a timed run gets faster with it"

# The plan's requirements stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "Turns left from a lost ball pay nothing to the next one"
    verification:
      - kind: integration
        ref: "src/game/table-targets.test.ts#in a real game: spin, drain, tally skipped, and ball 2 starts without points"
        status: pass
      - kind: integration
        ref: "src/harness/full-table-game.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every finding and every handed-over item has a row"
    verification:
      - kind: other
        ref: "second verify command of task 2: findings 17, without a row: none, exit 0"
        status: pass
    human_judgment: false
  - id: D3
    description: "A damaged or outdated recording cannot be kept, and no trial can write into the repo through a link"
    verification:
      - kind: unit
        ref: "src/harness/replay-record.test.ts#a file that is there already (R1-IN-13)"
        status: pass
      - kind: other
        ref: "nine trial runs of the recorder, table below"
        status: pass
    human_judgment: false
  - id: D4
    description: "The split gates check what they checked before"
    verification:
      - kind: other
        ref: "all 19 activity lines of the soak identical before and after the split"
        status: pass
    human_judgment: false
  - id: D5
    description: "The build for session 2 passes every check"
    verification:
      - kind: other
        ref: "npm run check -- --build --sizes on 6e9b56c (exit 0, ten checks)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Whether the light after a save and the dark target after a tilt stay"
    verification: []
    human_judgment: true
    rationale: "One changes points, the other the look. The user is asked at session 2"

duration: 60min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 24: What Became of Review Round 1 Summary

**Of 17 findings 14 are fixed, 1 goes to Phase 11 and 2 wait for the user at session 2. One fix changes play: the last turns of a lost ball's spin no longer pay the next ball. The soak takes 134 s instead of 190 s with the same balls.**

## Performance

- **Duration:** 60 min, a good part of it timed soak runs
- **Started:** 2026-12-24T21:30Z
- **Completed:** 2026-12-24T22:30Z
- **Tasks:** 2, and the split of the gates

## Task Commits

**Task 1**
1. `6e7ff40` (fix) R1-WR-01
2. `cbeed21` (fix) R1-IN-13, taken first because 09-25 records once
3. `39d53bc` (test) the slow gates run in parts side by side

**Task 2**
4. `3dc4edf` (fix) R1-IN-12, R1-IN-14
5. `78c4304` (fix) R1-IN-01
6. `4f5ff6c` (fix) R1-IN-03
7. `24dbc9d` (fix) R1-IN-09
8. `05f035e` (fix) R1-IN-16
9. `e2cdffd` (test) R1-IN-15
10. `8866caf` (fix) R1-IN-04, 05, 08, 10, 11
11. `6e9b56c` (test) the ball sizes that do not ship. **The last commit that touches source**
12. `d3af90f` (docs) what became of round 1

## What the user could notice since session 1

One thing, in a rare case: a ball drains within about two seconds of turning the spinner, and you skip the bonus count. The spinner is then still turning when the next ball is served. Its last turns used to pay 100 points each, with a tick. Now they pay nothing and make no sound.

There is nothing else. Table, speeds, look and sounds are those of session 1.

## Verification Results

| Check | Result |
|---|---|
| `npm run check` after task 1, on `39d53bc` | exit 0, 259 s |
| `npm run check -- --build --sizes` on `6e9b56c` | exit 0, 326 s, all ten checks exit 0 |
| Verify command for the rows | `findings: 17, without a row: none`, exit 0 |
| Seed 287 with and without the fix, and five more seeds | the same on every step, points included |
| Recordings of v1.0 and v1.1, `approved-table.jsonl`, both package files | checksums unchanged |

### What failed before each fix

| Finding | Seen failing |
|---|---|
| R1-WR-01 | Three tests in `table-targets.test.ts`; in the real game 1,200 points instead of 500 |
| R1-IN-13 | The old recorder kept a `nudge.txt` of 36 bytes and ended with exit 0 |
| R1-IN-12 | The old lists found nothing when `drop-bank/flips` or `reactive-soak/saucer` was taken out of an output |
| R1-IN-14 | Control: with the cup at y 4.35 and an eject of 1.0 m/s all four saucer gates fail on 1 to 4 straight drains. A wall pocket put on the table makes both bots report trapped balls |
| R1-IN-01 | With the old interface `tsc` fails on the `@ts-expect-error` in `compose-game.test.ts` |

### The recorder, in trial folders outside the repo

| Case | Exit |
|---|---|
| Empty folder: 8 files written | 0 |
| Second run: 8 files kept, each compared | 0 |
| `nudge.txt` cut off, a digit changed in `game.txt`, `approved-table.jsonl` cut off (three runs) | 1 each |
| Folder that is a link into the repo, one below such a link, one in the repo, a link to nothing | 1 each, nothing written |
| `REPLAY_SET=v1.1` | 1, nothing written |

## The gates in parts

| | Before | After |
|---|---|---|
| Gate files, workers | 12, 12 | 18, 12 (set to 75% of the cores) |
| `npm run soak` alone | 190 s | **134 s**; 151 s when Vitest does not know the durations yet |
| Longest file | saucer, 183 s | saucer, 129 s |
| Soak inside the last full check | | 148 s |

| Sum over the 19 activity lines | Before | After |
|---|---|---|
| Balls of the bots | 4,800 | 4,800 |
| Soak launches (3 s each, 4,410 s in all) | 1,470 | 1,470 |
| Targets dropped | 39 | 39 |
| Catches | 1,128 | 1,128 |
| Bat hits, flips | 17,183, 123,539 | 17,183, 123,539 |

Each line is the same as before, not only the sums. Seeds, assertions and controls are the same.

- **Split:** saucer (part and table), bank-down (bot and ball save), both table soaks (bank up and down).
- **Tried and taken back:** the drain bot in quarters, 152 s against 151 s, and `trap-sweep.test.ts` in two files, 90 to 95 s for the unit suite against 88 s. The computer has no more to give there.
- **`root-shot.test.ts`:** its two failing controls have a file of their own, and no test runs two probes any more. The slowest one takes 17 s instead of 31 s of its 60 s.
- **`lamps.test.ts` stays as it is.** Its two seeded games are separate tests of 15 and 17 s with 60 s each, and a split needs the game rig of that file in another one.

## Findings

1. **The unit suite fails at the sizes that do not ship.** It had 8 failures at 0.09 m and 11 at 0.12 m, and the note of the size checks said that it passes there. Two presentation tests are now left out at another ball, with a printed line. One failure was a defect of the harness: the scripted game counted a ball in the cup as unknown. The other 6 and 10 play seeds and places of the 0.10 m ball; they are named and rejected in the ledger, and the note is corrected. The size checks themselves pass at all three sizes.
2. **R1-WR-01 matters for Phase 11.** When a second ball is fed while the first is in play, a turning plate has to go on paying. It is in the ledger under "Handed on".

## Deviations from Plan

**1. R1-IN-13 and the split came before the other notes**, as the orchestrator asked. The split is not in the plan.

**2. Files outside `files_modified`:** the harness, `check.mjs` and `vitest.gate.config.ts`. The findings name most of them.

**3. ROADMAP.md does not have the items for Phases 10 and 11 in its planning notes**, because plans of this phase may write there only through the handlers. They are in the ledger.

**Commits on `master`**, as the brief for this phase says. Nothing was pushed, no package was added.

## Issues Encountered

- My first version of one new test put the ball where a launch no longer counts as one, and failed with the fix as well. It moved to the tests of the launch chute.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- **09-25, build:** src, scripts and index.html have not changed since `6e9b56c`.
- **09-25, message of session 2:** the list above fills "What changed since you last played". The questions for R1-IN-06, R1-IN-07, the shake and the balls over the hole are in its text already.
- **09-25, recorder:** the second run has to print `kept <name>, the same as a fresh run` for seven recordings and `kept approved-table`. It plays every scenario again, so it takes as long as the first.
- **09-25, `check.mjs`:** add `replay-targets` to `test.activity` as planned.
- **Phases 10 and 11:** "Handed on to later phases" in the ledger. It is worth copying into the planning notes of ROADMAP.md.

## Self-Check: PASSED

- Found: `09-REVIEW-LEDGER.md`, `saucer-gate.ts`, `table-soak-gate.ts`, `reactive-table-soak-gate.ts`, `root-shot-controls.test.ts`, `root-shot-down.test.ts`
- Found in history: all twelve commits
