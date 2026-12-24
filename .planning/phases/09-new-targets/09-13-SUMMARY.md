---
phase: 09-new-targets
plan: 13
subsystem: testing
tags: [soak, drop-bank, table-gaps, trap-sweep, drain-bot, save-post, measurements]

requires:
  - phase: 09-new-targets (09-09)
    provides: "setElementEnabled(), the live getBoundarySegments(), TableTargets with the drop bank"
  - phase: 09-new-targets (09-11)
    provides: "The bank on the shipped table, isJudgedGap(), 09-MEASUREMENTS.md"
  - phase: 09-new-targets (09-12)
    provides: "Nothing used; it had to be finished on the same tree"
provides:
  - "TARGET_STATES (8), ALL_DOWN, stateName(), withTargetsDown(), isBehindBank() in table-variants.ts"
  - "runCase judges each step by the walls that stood during it"
  - "ReactiveSoakWorld plays the drop bank: option table, KickCounts.targetDrops and bankRaises, stepsBehindBank"
  - "Gates table-soak-down, reactive-table-soak-down, bank-down-a and bank-down-b, demanded by check.mjs"
  - "09-MEASUREMENTS.md, section \"Bank up and down\""
  - "Long launch, flip and bot tests in slices"
affects: [09-14 look of the targets, 09-18 saucer gates up and down, 09-22 changes after the play session]

# chars/4 over the diff of the six commits
actuals:
  tokens: 15460
  tasks: 3
  commits: 6
plan_head_before: 7d533d43cc39c5b7d86a02e03b27eb0b020a57af
plan_head_after: b795e69c4c8706014ccd7f9e82dad39c9f6cc8b5

tech-stack:
  added: []
  patterns:
    - "A long probe test plays its launches in slices, one case each, and a last case judges the sum"
    - "A run on a changed table counts that the ball was at the changed place"

key-files:
  created:
    - src/harness/bank-down-a.gate.test.ts
    - src/harness/bank-down-b.gate.test.ts
  modified:
    - src/harness/soak.ts
    - src/harness/reactive-world.ts
    - src/harness/reactive-soak.test.ts
    - src/harness/table-soak.gate.test.ts
    - src/harness/reactive-table-soak.gate.test.ts
    - src/harness/table-variants.ts
    - src/harness/table-variants.test.ts
    - src/harness/table-gaps.test.ts
    - src/harness/trap-sweep.test.ts
    - src/harness/drain-bot.test.ts
    - src/harness/orbit-shots.test.ts
    - src/sandbox/skill-shot-e2e.test.ts
    - scripts/check.mjs
    - .planning/phases/09-new-targets/09-MEASUREMENTS.md

key-decisions:
  - "The soak copies the wall list before each step and not after it: read afterwards, a target that rises right behind a fast ball counts as an escape"
  - "The cross-shot cap stays at 30 contacts and 2 knocked down: 17 and 0 before the bank, with it up and with it down"
  - "bank-down-b plays the seeds 5000 to 5399 of drain-bot-b and save-post-b, not 1400 to 1799, so that up and down compare the same balls"

patterns-established:
  - "withTargetsDown(ids) is the table for a probe without rules; the rules-live soak covers the switching"

# The plan's requirements (TARG-01, TARG-02) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "Targets fall and rise in a soak and the ball never passes a wall that stands"
    verification:
      - kind: integration
        ref: "src/harness/reactive-soak.test.ts#(4), src/harness/reactive-table-soak.gate.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A soak that keeps the walls of fallen targets reports escapes that are none"
    verification:
      - kind: integration
        ref: "src/harness/reactive-soak.test.ts#(5)"
        status: pass
    human_judgment: false
  - id: D3
    description: "No forbidden gap, no unexpected resting spot and no stuck ball in any of the eight states"
    verification:
      - kind: integration
        ref: "src/harness/table-gaps.test.ts, src/harness/trap-sweep.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Both table soaks run 630 simulated seconds with the bank up and again with it down, and in the second the ball is where the targets stood"
    verification:
      - kind: integration
        ref: "src/harness/table-soak.gate.test.ts, src/harness/reactive-table-soak.gate.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "Drain bot and save post pass with all targets down"
    verification:
      - kind: integration
        ref: "src/harness/bank-down-a.gate.test.ts, src/harness/bank-down-b.gate.test.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "Cross shots stay within 30 contacts and 2 knocked down with the bank in place"
    verification:
      - kind: integration
        ref: "src/harness/root-shot.test.ts"
        status: pass
    human_judgment: false

duration: 50min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 13: The Whole Table with the Bank Up, Down and Switching Summary

**The table holds with the drop bank up, down and switching: no gap or trap in any of its eight states, no escape in four soaks of 630 seconds, and no limit had to change. The slow launch and bot tests are cut into slices.**

## Performance

- **Duration:** 50 min
- **Started:** 2026-12-24T08:54Z
- **Completed:** 2026-12-24T09:44Z
- **Tasks:** 3, and the test split of the execution note
- **Files:** 16 (2 new)

## Task Commits

0. **Slow tests in smaller cases** - `02fa27a` (test)
1. **Task 1: tracer, the soak judges the walls that are up right now** - `ad590af` (test)
2. **Task 2: eight states** - `df95937` (test)
3. **Task 3: soaks, bot and save post with the bank down** - `80d1761` (test), `c6d19fd` (test), `b795e69` (docs)

## Verification Results

| Check | Result |
|---|---|
| `npm run check -- --build --sizes` on `c6d19fd`, first run | **exit 0**, all ten checks exit 0: typecheck, lint, format, soak (149 s), build, dev-server, the three sizes, test (75 s) |
| Task 1 verify command, before and again after the commit (tracer gate) | exit 0 both times, 54 tests and the gate; `replay-v11: replays=32 rows=42110` |
| Task 2 verify command | exit 0, 67 tests, eight `table-gaps/table-` lines |
| Task 3 grep on 09-MEASUREMENTS.md | exit 0 |
| Recordings, package files, `src/game`, `src/table`, `src/physics` | no difference |

### The four soaks

| Run | Simulated | Escapes | Steps behind the bank |
|---|---|---|---|
| `table-soak`, up | 630 s | 0 | 0 |
| `table-soak-down` | 630 s | 0 | 100 |
| `reactive-table-soak`, 39 drops and 36 rises | 630 s | 0 | 0 |
| `reactive-table-soak-down` | 630 s | 0 | 99 |

### Bot, save post, cross shots

| | Before the phase | Up | Down | Limit |
|---|---|---|---|---|
| Mean ball time, 800 balls | 13.00 s ± 0.45 | 12.29 s ± 0.42 | 12.43 s ± 0.42 | none |
| Early drains sent back, a and b | 77.4, 76.1% | 78.1, 78.6% | 78.3, 77.2% | 67% |
| Taken, a and b | 1, 3 | 3, 0 | 3, 0 | 6 |
| Cross shots, knocked down | 17, 0 | 17, 0 | 17, 0 | 30, 2 |

All of it is in 09-MEASUREMENTS.md, "Bank up and down".

### Failing controls

| Control | Result |
|---|---|
| 9. Soak that keeps the walls of fallen targets | 8 of 8 launches report an escape that is none, two of them at x 0.097 and 0.098 |
| Walls read after the step, as the plan says | the new test (6) fails: a target that rises right behind a fast ball is called an escape |
| Guide ending at y 2.17, target 720 down | 160 to 721 = 0.240 m, forbidden in all three bat poses |
| `table-soak-down` played with the bank up | fails: `"behindBank" is 0` |
| `reactive-table-soak-down` left out, `bank-down` renamed | `npm run check` exit 1, "no [activity] line" for each |

The last three rows were one changed run of the soak check, taken back afterwards.

### The slow tests

Every printed count is the same before and after: 82 holds (R 57-59, M 60-62, L 63-67), 30 of 82 decided, 484 launches with 304 back, 264 flights with 21 and 15 paid orbits, 20 bot balls with 109 spins, 15 orbits and 348 switches. No limit was raised.

| Test | Limit | Before, cases and longest | After, cases and longest | After, in a full unit run |
|---|---|---|---|---|
| 82 holds, top lanes | 30 s | 1, 2.6 s | 4 and a sum, 0.7 s | under 4.3 s |
| 82 holds on two tables | 30 s | 1, 2.4 s | 4 and a sum, 0.5 s | under 4.3 s |
| 484 strengths | 30 s | 1, 6.9 s | 8 and a sum, 0.8 s | 4.3 s |
| 288 flips | 60 s | 1, 10.9 s | 8 and a sum, 1.8 s | 9.6 s |
| 20 bot balls, three times | 60 s | 1, 8.7 s | 5 and a sum, 2.3 s | 12.7 s |
| Single bot balls | 5 s | 3, 1.4 s | 8, 1.0 s | **3.4 s** |

`table-gaps.test.ts` takes 0.5 s (0.4 before) and `trap-sweep.test.ts` 27 s (22 before). Its longest case took 14 s of its 60 in the full run, so it was not split.

## Findings

1. **In the gate with falling targets no ball ever came back to the place of a fallen one**, although 39 fell. About 1 in 100 launches aimed at the bank does. Without the runs with the bank down, and the 8 chosen launches in `reactive-soak.test.ts` (18 steps behind the bank), that gate would prove little about the bank.
2. **At 0.12 m, which does not ship, two gaps of 0.260 m are open holes once the target between them is down:** guide to 721 with 720 down, and 720 to 722 with 721 down. They are not judged (rule of 09-11). No ball was stuck there.
3. **The bot's balls are 0.70 s ± 0.44 shorter with the bank than on the approved table**, ball by ball. That is 1.6 errors, so it may be chance.
4. **Bot ball 1001 is one ball and cannot be split.** It took 3.4 s of its 5 s in a full unit run. The case that held it before played two balls. If it times out again, only another ball or a limit of its own helps.

## Decisions Made

- The names of the eight states are `up`, `720-down` and so on. They stand in the test titles and the activity lines.
- `withTargetsDown()` refuses an id that is no drop target.

## Deviations from Plan

**1. [Rule 1 - Bug] The soak reads the walls before each step, not after it**
- **Issue:** targets switch at the end of a step. Read after the step, a target that rises behind a ball that has just left its place counts as an escape. The rule allows such a rise, and a constructed case showed the false alarm. It also hides a wall that fell in the step in which the ball met it.
- **Fix:** `runCase` copies the list before each step. Fixed walls give the same result, and `soak-cases` stays bit-identical.
- **Commit:** `ad590af`

**2. `bank-down-b` plays seeds 5000 to 5399.** The plan says 1400 to 1799 "as their models use them", but the models use 5000. The same balls make up and down comparable.

**3. The unit control uses 8 chosen launches**, because the event is rare. They are 8 of the 21 found among 2,000.

**4. The activity lines are `bank-down/a-drain-bot` and `bank-down/a-save-post`**, not `bank-down/a`, because each file has two tests. The name before the slash is the planned one.

**5. The measurements have a commit of their own.** The new tests of tasks 1 and 2 are in the commit of their task, as the plan asks. Those of `table-variants` were run first and failed.

**Commits on `master`**, as the brief for this phase says. No setting was changed.

## Issues Encountered

None in the code. Three one-off searches ran longer than the 2 minutes of a foreground command and were finished in the background.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- **09-18:** `withTargetsDown(ALL_DOWN)` is the second table for the saucer gates. Add their names to `soak.activity`.
- **Later plans that change the table:** the 8 launches of `reactive-soak.test.ts` were found on this table. If a new solid moves them, test (4) fails with `"behindBank" is 0`. Then search again with seed 105 at 65 m/s; do not drop the requirement.
- **Unit suite:** the longest cases in a full unit run are now `root-shot.test.ts` (32 of 60 s) and the arrow test in `lamps.test.ts` (28 of 60 s).

## Self-Check: PASSED

- Found: `src/harness/bank-down-a.gate.test.ts`, `src/harness/bank-down-b.gate.test.ts`, the section in `09-MEASUREMENTS.md`
- Found in history: `02fa27a`, `ad590af`, `df95937`, `80d1761`, `c6d19fd`, `b795e69`
