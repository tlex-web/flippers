---
phase: 11-lock-multiball-jackpot
plan: 06
subsystem: testing
tags: [multiball, soak, containment, ccd, ball-ledger, check-runner]

requires:
  - phase: 11-lock-multiball-jackpot (11-02)
    provides: "A held ball that is solid while another ball is on the table"
  - phase: 11-lock-multiball-jackpot (11-03, 11-04)
    provides: "Kicks, cooldowns, launches and sweeps per ball"
  - phase: 11-lock-multiball-jackpot (11-05)
    provides: "GameSession.getOwedBalls() and lockBall()"
provides:
  - "playTwoBallCase(seed, { bullet, prepare }), seedsFrom(), sumTwoBallCases(), describeCrossing() and twoBallGate(part) in src/harness/two-balls.ts"
  - "Activity labels two-balls/a, two-balls/b and two-balls/unit, asked for by scripts/check.mjs"
  - "The ledger check of playScriptedGame() allows two balls, or none while one is owed, with lockRules on"
affects: [11-07, 11-11, 11-12, 11-20, Phase 12]

# chars/4 over the diff of the two commits (23,882 characters).
actuals:
  tokens: 5970
  tasks: 2
  commits: 2
plan_head_before: c59efd7fbbad1e5b8b760c952c26bc9a641ef85e
plan_head_after: 44425d6f4a1d0ae3a4580e913ef7fc0cab3cd970

tech-stack:
  added: []
  patterns:
    - "A soak that judges several balls keeps the earlier place of each by its id, and its test counts the judged ball steps"
    - "Control for a judge: a wall that is in the list but not on the table has to be reported for each ball"

key-files:
  created:
    - src/harness/two-balls.ts
    - src/harness/two-balls.test.ts
    - src/harness/two-balls-a.gate.test.ts
    - src/harness/two-balls-b.gate.test.ts
  modified:
    - src/harness/scripted-game.ts
    - scripts/check.mjs

key-decisions:
  - "The soak with two balls also fails when a ball changes sides of a bat over several steps, or passes through the held ball"
  - "ballHits and heldHits are apart, and balls that stay in touch count as one hit"

patterns-established:
  - "A seed divisible by 4 plays with a held ball, so a seed alone brings a case back"

# MBALL-05 stays open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "Over 630 simulated seconds neither of two balls crosses a wall, a bumper, a bat or the held ball"
    requirement: MBALL-05
    verification:
      - kind: integration
        ref: "src/harness/two-balls-a.gate.test.ts and two-balls-b.gate.test.ts, in npm run check"
        status: pass
    human_judgment: false
  - id: D2
    description: "Both balls are judged on every step"
    requirement: MBALL-05
    verification:
      - kind: integration
        ref: "src/harness/two-balls.test.ts#every ball is judged on every step, and in every fourth case one is held"
        status: pass
      - kind: integration
        ref: "src/harness/two-balls.test.ts#control: a wall that is only in the list is reported for each ball"
        status: pass
    human_judgment: false
  - id: D3
    description: "Without continuous collision the same launches cross"
    requirement: MBALL-05
    verification:
      - kind: integration
        ref: "src/harness/two-balls.test.ts#control: without continuous collision the same launches cross what is solid"
        status: pass
    human_judgment: false
  - id: D4
    description: "npm run check fails when a part of this soak did not run"
    verification:
      - kind: other
        ref: "activityProblems() of scripts/check.mjs on the stored output, with each label taken out in turn"
        status: pass
    human_judgment: false
  - id: D5
    description: "The ledger check of the scripted game knows of two balls, and one-ball games are checked as before"
    verification:
      - kind: integration
        ref: "src/sandbox/game.determinism.test.ts and src/harness/replay-scenarios.test.ts (one ball); the branch for two balls only by hand, see Results"
        status: pass
    human_judgment: false

duration: 78 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 06: Soak With Two Balls Summary

**Two balls at up to 60 m/s play 630 simulated seconds without a crossing, both judged on every step, and `npm run check` now asks for that soak by name. The groundwork of the phase closes with a green full check**

## Performance

- **Duration:** 78 min, most of it full checks and waiting for a quiet computer
- **Started:** 2026-12-26T23:05Z
- **Completed:** 2026-12-27T00:23Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- 210 cases, 0 crossings. A trial of 600 cases (1,800 s, seeds 1 to 600) found none either, and the two centers never came closer than 0.184 m (touching is 0.2 m).
- The soak can fail: without continuous collision the 60 test cases cross walls, bumpers, the held ball and a bat, for either ball. Each crossing is named with seed, step, ball and place.
- The scripted game accepts two balls as soon as the rules of the lock run. With them off it still wants exactly one.

## Task Commits

1. **Task 1: Tracer. One case with two balls, from the seed to the verdict** - `8d7bd07` (test)
2. **Task 2: The whole soak in the full check, and a scripted game that may have two balls** - `44425d6` (test)

The tracer's command was run again on `8d7bd07` before task 2 began, and passed.

## The full check before any change

The first step was `npm run check` on `c59efd7`. It exited 1, for a time limit only:

| Check | Result |
|-------|--------|
| typecheck, lint, format | exit 0 |
| soak | exit 0, 502.3 s |
| test | exit 1: `Hook timed out in 30000ms` in `hold-release.test.ts`, so 6 of its tests were skipped. The other 113 files passed |
| test, repeated on the same tree | exit 0, 276.6 s |

- No assertion failed. A Java program of another project was using about 10 cores from 00:18 on, and the hook ran after that.
- `hold-release.test.ts` alone, still under that load, hit the same limit once (50 s for a file that took 7 s in 11-02). It passed in the repeat and in the final check.
- So nothing was found against 11-04 or 11-05, and there was nothing to repair. No limit was changed.

## Red run and controls

The first version judged only the first ball, as `soak.ts` does. Checker verdict: `RED_EVIDENCE_OK`. 3 of 5 tests failed, each because ball 1 was not judged:

```
judged ball steps of case 1001: expected 360 to be 720
balls found in case 1001: expected [ +0 ] to deeply equal [ +0, 1 ]
ball 1: expected 0 to be greater than 0
```

Control by hand, not committed: one wall taken out of the copied list for one ball only.

| Without the wall for | Result |
|----------------------|--------|
| ball 1 | `times that ball 1 was found: expected 0 to be greater than or equal to 5` |
| ball 0 | `case 1001: expected [ 1 ] to deeply equal ArrayContaining [0]` |

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1 | 2 files, 13 tests passed |
| First command of task 2, with `game.determinism` added | 3 files, 59 tests passed |
| `npm run check` on `44425d6` | exit 0: typecheck 46.7 s, lint 59.1 s, format 63.9 s, soak 335.4 s, test 217.7 s |
| Closed sets | equal: 32 replays (42,110 rows), 17 (43,237), 3 (23,283) |
| Recordings | `changed: none, edited in history: none` |

What the three parts did, the same in every run:

| Label | Cases | Judged ball steps | ballHits | heldHits | flipper0 / flipper1 | Kicks | Targets dropped |
|-------|-------|-------------------|----------|----------|---------------------|-------|-----------------|
| `two-balls/a` | 105 | 66,240 | 85 | 26 | 539 / 434 | 419 | 65 |
| `two-balls/b` | 105 | 66,240 | 81 | 15 | 525 / 548 | 465 | 41 |
| `two-balls/unit` | 30 | 19,080 | 18 | 7 | 148 / 114 | 138 | 12 |

- **Time of the gate files:** 65.0 s (a) and 66.3 s (b) in a full soak, against 195.0 s for the slowest, `saucer-a-down`. Alone they take 33 s each.
- **Missing label:** with one of the three taken out of the stored output, the runner's own function answers `no [activity] line from two-balls/a` (or `/b`, `/unit`). With the full output it answers nothing.
- **Ledger with two balls, by hand:** a scripted game that gets a second ball through `lockBall()` has 0 mismatches in 4,800 checks with `lockRules` on, and 153 with it off.

The assumed edges of MBALL-05 all occur in the 210 cases of the gates (counted once by hand):

| Edge | Seen |
|------|------|
| Both balls at one wall in one step | 1,200 steps |
| Both balls at one bat in one step | 11 steps, in 3 of them also touching each other |
| A target rises with a ball near the bank | 9 of 96 rises |
| Hardest hit of two balls | 2.40 kg·m/s, a change of 76 m/s for one ball |
| A ball against the held one | 41 hits |

No further edge turned up, so no seed was added.

## Files Created/Modified

- `src/harness/two-balls.ts` - one case, its verdict, the sums, and the gate
- `src/harness/two-balls.test.ts` - the short form with both controls
- `src/harness/two-balls-a.gate.test.ts`, `src/harness/two-balls-b.gate.test.ts` - 105 cases each
- `src/harness/scripted-game.ts` - how many balls each state may have
- `scripts/check.mjs` - the three labels

## Decisions Made

- **Two checks more than planned.** A ball that the other one presses into a bat could take several steps to come out behind it, which `flipperSweptTunnel` cannot see. So `batSideChanged` is always on. The held ball counts as solid too. Neither found anything in 600 cases.
- **`ballHits` leaves out the hits on the held ball**, and balls that lie on each other count once. The engine reports such a contact on every step.
- **The two balls are often thrown at the same place**: at each other, at one wall, one bat or the bank. With free directions alone they would seldom meet there.
- **The scripted game asks `composeGame()` whether the rules of the lock run**, not its own parameter, because they are also off without the missions.

## Deviations from Plan

None in what was built, apart from the two additional checks above. Details of the process:

- **The control for "both balls are judged" uses a wall that is only in the list.** With a wall of the table a green run could not tell whether it was missed.
- **The gates also ask for a floor of bat sweeps** (12 per second for each bat), as the other soaks do, so that a jammed bat is noticed.
- **After the full check the soak ran once more on its own**, because the runner prints no time per file.
- **Both commits are `test(...)`**, as the plan names them, with none for the red run. They are on `master`, and nothing was pushed.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## Issues Encountered

Only the time limit in the first full check, described above.

## Known Stubs

None.

## Next Phase Readiness

- Ready for 11-07: wave 4 ends with a green full check on `44425d6`.
- For 11-11: the watchdog can use `seedsFrom()` and `describeCrossing()`. `playTwoBallCase()` plays without session and rules, so whole games need a driver of their own.
- For 11-07 and later: `playScriptedGame(..., lockRules = true)` accepts one or two balls in a turn. No test in the suite puts two balls into it yet; it was tried by hand only.
- After 3 s many balls are still in the upper half of the table. Whoever wants to test the drain with two balls needs longer cases or other launches.
- `hold-release.test.ts` has the least room for a loaded computer: its hook takes most of 30 s when another program uses 10 cores.

## Self-Check: PASSED

All 6 files are there, and the commits `8d7bd07` and `44425d6` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
