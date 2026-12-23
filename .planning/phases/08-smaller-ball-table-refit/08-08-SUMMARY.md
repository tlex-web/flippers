---
phase: 08-smaller-ball-table-refit
plan: 08
subsystem: testing
tags: [trap-sweep, drain-bot, baseline, soak, seeded, tests]

requires:
  - phase: 08-05
    provides: withV1LowerTable, distToSegment and playArea
  - phase: 08-06
    provides: addBall without the hidden step
provides:
  - trapSweep, which drops seeded balls on idle bats and lists every ball that never drains, with seed, drop number and place
  - playBall and runDrainBot, a scripted player that plays the same 800 balls on any table
  - The v1.0 baselines of both, measured on the real v1.0 table
  - The activity labels trap-sweep (test check) and drain-bot (soak check)
affects: [08-09 refit, 08-10, 08-11 session 1, 08-12, 08-13, 08-15 exception removal, 08-17]

actuals:
  tokens: 7821
  tasks: 2
  commits: 2
plan_head_before: 09b4f1349c3f3ea17d2386e8fd019ca14e5192f4
plan_head_after: 5dcbc5daa77385b1986a08002c03c66c45b059e1

tech-stack:
  added: []
  patterns:
    - "A probe that only ranks tables prints its numbers and fails only when it did not play"
    - "A ported prototype is compared ball by ball with the original before its numbers are used"

key-files:
  created:
    - src/harness/trap-sweep.ts
    - src/harness/trap-sweep.test.ts
    - src/harness/drain-bot.ts
    - src/harness/drain-bot.test.ts
    - src/harness/drain-bot-a.gate.test.ts
    - src/harness/drain-bot-b.gate.test.ts
  modified:
    - src/harness/table-gaps.ts
    - scripts/check.mjs

key-decisions:
  - "User decision, 2026-12-23: with the v1.0 ball (0.2 m) the trap sweep prints its counts as the baseline and does not judge them; at every other size at most 6 of 150 may stay in play per run. 08-15 removes the exception"
  - "The v1.0 baselines are 7, 8, 8 and 3, 2, 1 stuck balls of 150, and 15.8 s for the bot; they replace the plan's numbers, which came from a table with bumpers of exactly 0.22 m"
  - "The bot counts a ball as untouched only when it never met a bat: 0.6% on v1.0. The plan's 3% also counted the balls that got trapped"

patterns-established:
  - "One stuck ball or one bot ball can be replayed from its seed and number"

# Copied from the plan's requirements field. Both stay open: later plans of this phase declare them too.
requirements-completed: [BALL-04, BALL-05]

coverage:
  - id: D1
    description: "150 seeded balls per run are dropped on idle bats and followed for 40 s, three seeds in the open field and three on the whole playfield; more than 6 left fails at every size but 0.2 m"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "src/harness/trap-sweep.test.ts#the shipped table"
        status: pass
      - kind: other
        ref: "VITE_BALL_RADIUS_M=0.10 npx vitest run src/harness/trap-sweep.test.ts fails all six runs on today's table, as it must"
        status: pass
    human_judgment: false
  - id: D2
    description: "The v1.0 hinge holds more than 6 of 150 balls for every seed, all of them beside the hinges"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "src/harness/trap-sweep.test.ts#holds more than 6 of 150 balls for every seed, beside the hinges"
        status: pass
    human_judgment: false
  - id: D3
    description: "Stuck balls are listed in drop order, and one of them alone ends in the same place to 1e-9 m"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "src/harness/trap-sweep.test.ts#lists stuck balls in drop order, and one of them alone ends in the same place"
        status: pass
    human_judgment: false
  - id: D4
    description: "A sweep without drops, or in which no ball drained, fails"
    requirement: "BALL-05"
    verification:
      - kind: unit
        ref: "src/harness/trap-sweep.test.ts#a sweep that proves nothing"
        status: pass
    human_judgment: false
  - id: D5
    description: "The bot plays the same 800 balls on any table and prints how long they last; a run without flips fails"
    requirement: "BALL-04"
    verification:
      - kind: integration
        ref: "src/harness/drain-bot-a.gate.test.ts, src/harness/drain-bot-b.gate.test.ts"
        status: pass
      - kind: unit
        ref: "src/harness/drain-bot.test.ts#plays the same ball for the same seed, to the last bit"
        status: pass
    human_judgment: false
  - id: D6
    description: "No test asserts on the bot's seconds, and nothing presents them as how long a person's ball lasts"
    requirement: "BALL-04"
    verification: []
    human_judgment: true
    rationale: "The plan marks this prohibition as a judgment check: read the headers of drain-bot.ts and both gate files, and the printed line"

duration: 30min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 08: Trap Sweep and Drain Bot Summary

**Two seeded measurements now judge or compare any table: a sweep that lists every ball that never drains, and a scripted player that ranks tables by how soon the ball drains. Both have baselines from the real v1.0 table**

## Performance

- **Duration:** 30 min, including the stop for the user's decision
- **Started:** 2026-12-23T15:53:04Z
- **Completed:** 2026-12-23T16:23Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments
- The trap sweep runs in the unit suite: 900 drops on the shipped table and 450 on the failing control.
- The drain bot runs with the soak gates, 400 balls in each of two files.
- The v1.0 values are written down before any geometry changes.

## v1.0 baseline: trap sweep

Later plans compare the refit with these numbers.

```
[activity] trap-sweep/field-1 ball=0.2 seed=1: drops=150 drained=143 stuck=7 plunger=0
[activity] trap-sweep/field-2 ball=0.2 seed=2: drops=150 drained=142 stuck=8 plunger=0
[activity] trap-sweep/field-3 ball=0.2 seed=3: drops=150 drained=141 stuck=8 plunger=1
[activity] trap-sweep/whole-1 ball=0.2 seed=1: drops=150 drained=147 stuck=3 plunger=0
[activity] trap-sweep/whole-2 ball=0.2 seed=2: drops=150 drained=146 stuck=2 plunger=2
[activity] trap-sweep/whole-3 ball=0.2 seed=3: drops=150 drained=149 stuck=1 plunger=0
[activity] trap-sweep/v1-hinge ball=0.1: drops=450 drained=418 stuck=32 plunger=0
```

| Stuck of 150, seeds 1, 2, 3 | Plan | Real table | Which holds |
|---|---|---|---|
| v1.0, open field | 5, 5, 6 | **7, 8, 8** | Replaces the plan's |
| v1.0, whole playfield | 4, 4, 1 | **3, 2, 1** | Replaces the plan's |
| v1.0 hinge, 0.10 m ball, kicks off (control) | 9, 14, 9 | 9, 14, 9 | Same |

20 of the 29 stuck balls lie in the known pocket between bat and funnel, near (0.74, 5.21) and (2.16, 5.21). The other nine lie or bounce higher up, eight of them near the bumpers and lanes. With the kicks off, v1.0 gives 0, 0, 0 in the open field.

## v1.0 baseline: drain bot

```
[drain-bot] a: 400 balls of 0.2 m, only for comparing tables: mean 14.81 s (error 0.67), median 10.6 s, 22.3% under 5 s, 1.0% untouched by a bat, fastest 17.3 m/s, trapped 11 ..., gave up 0
[activity] drain-bot/a ball=0.2: balls=400 batHits=3097 flips=2141 trapped=11
[drain-bot] b: 400 balls of 0.2 m, only for comparing tables: mean 16.82 s (error 0.71), median 12.0 s, 17.8% under 5 s, 0.3% untouched by a bat, fastest 17.2 m/s, trapped 11 ..., gave up 0
[activity] drain-bot/b ball=0.2: balls=400 batHits=3226 flips=2281 trapped=11
```

(The seeds and places of the trapped balls are cut here.)

| 800 balls on v1.0 | Plan | Real table | Which holds |
|---|---|---|---|
| Mean, parts a and b | 14.4 and 16.4 s | **14.81 and 16.82 s** | Replaces the plan's |
| Pooled mean with error | 15.4 s, about 0.5 | **15.81 s, 0.49** | Replaces the plan's |
| Pooled median | not given | **11.1 s** | New |
| Never touched a bat | 3% | **0.6%** (5 balls) | Replaces the plan's |
| Trapped for 5 s | not given | **2.8%** (22 balls) | New |

These seconds rank tables. They do not say how long a person's ball lasts.

## Why the plan's numbers differ

- **Bumper radius.** The planner's prototype had bumpers of exactly 0.22 m. The game computes `1.1 * 0.2`, which is one rounding step more, and that is enough to change where many balls end up. On a table with 0.22 m bumpers the sweep gives the plan's six numbers exactly, and the bot gives 14.29 and 16.45 s.
- **The port is right.** The port and the planner's prototype play 1,600 of 1,600 balls the same (time, flips, bat hits and top speed to the last bit), on the prototype table and on the real one. For that I had to change one multiplication order in a copy of the prototype. As written, it differs in 11 of 800 balls on the prototype table, and gives 14.42 and 16.45 s.
- **Untouched balls.** The prototype also counted every trapped ball as never having touched a bat. Counted that way, v1.0 gives 27 of 800, the plan's 3%.

## The limit can fail where it applies

With a 0.10 m ball on today's table the same six runs fail, and the control still passes:

| Stuck of 150, seeds 1, 2, 3 | Open field | Whole playfield |
|---|---|---|
| 0.10 m on today's table | 13, 22, 25 | 17, 19, 17 |

## Verification

| Check | Result |
|---|---|
| Trap sweep, then again as the tracer check after the commit | exit 0, 10 of 10, seven activity lines both times |
| Control's stuck balls within 0.03 m of the pockets | 32 of 32 |
| Task 2's command (soak, unit test, type check, lint, format) | all exit 0 |
| `npm run check -- --only soak,lint,typecheck,format` | all exit 0, drain-bot required and found |
| Bot without flips | fails with `"flips" is 0, so this run proves nothing`; put back |
| Asserts on mean or median in the two gate files | 0 and 0 |
| Time of each bot part beside the other gates | 34 s each |

The full `npm run check` was not run. The plan leaves it to the start of 08-09.

## Task Commits

1. **Task 1: Tracer, the trap sweep and its failing control** - `10f8940` (test)
2. **Task 2: The drain bot and its v1.0 baseline** - `5dcbc5d` (test)

## Files Created/Modified
- `src/harness/trap-sweep.ts` - the seeded drops, the clearance rules and the list of balls that never drained
- `src/harness/trap-sweep.test.ts` - the six runs, the control, the replay of one ball and the empty sweeps
- `src/harness/drain-bot.ts` - the scripted player and its summary line
- `src/harness/drain-bot.test.ts` - same seed, same ball
- `src/harness/drain-bot-a.gate.test.ts`, `src/harness/drain-bot-b.gate.test.ts` - 400 balls each, from seed 1000 and 5000
- `src/harness/table-gaps.ts` - `playArea` is exported
- `scripts/check.mjs` - `trap-sweep` and `drain-bot` in the activity lists

## Decisions Made

**User decision, 2026-12-23.** The v1.0 table breaks the limit of 6 of 150 in the open field for all three seeds (7, 8, 8). The user chose `repair`: with the 0.2 m ball the sweep prints its counts as the baseline and does not judge them. At every smaller size the limit stays at 6 of 150 for each run. The runs at 0.2 m still play every ball and fail when no ball was dropped or none drained.

## Deviations from Plan

**1. [User decision] The 0.2 m table is not judged**
- **Found during:** Task 1. The plan's criterion "at 0.2 m each of the six runs has at most 6 stuck" cannot be met.
- **Consequence 1:** Until a smaller size ships, a change that makes today's 0.2 m table worse is printed but does not turn the check red.
- **Consequence 2:** 08-15 must remove the exception. Its plan says so, and the test file carries a TEMPORARY note. The test names at 0.2 m read "v1.0 baseline, not judged".
- **Committed in:** 10f8940

**2. [Rule 3 - Blocking] `playArea` in table-gaps.ts is exported**
- **Found during:** Task 1. Without it a ball could start outside the cabinet's rounded corners. The file was not in the plan's list.
- **Committed in:** 10f8940

**3. The trap sweep's run time is close to the plan's 20 s**
- Alone it took 16.0, 16.3 and 17.6 s here, and 21.8 s once while I was writing files. The previous executor measured 25 s. Nearly all of it is the physics itself. I did not split it, because one file is what the later plans run, and no drops, seeds or seconds were cut.

**4. The bot's gate files also report `trapped` and check that 400 balls were played.** Neither concerns the seconds.

---

**Total deviations:** 1 user decision, 1 auto-fixed (blocking), 2 small differences
**Impact on plan:** The limit does not cover the table that ships today. It covers every size the refit can choose.

## Issues Encountered
The three red runs at 0.2 m, which led to the user's decision above.

## User Setup Required
None.

## Next Phase Readiness
- **Compare the refit with the baselines above, not with the plan's `<measured>` table.** Measured against 15.8 s, the planner's own refit numbers read: 0.12 m about 3% sooner, 0.10 m about 16% sooner, 0.09 m about 15% sooner. 08-09 measures them again on the real refit.
- 08-11 has "about 13% sooner than on v1.0" written into the text for the 0.10 m option. That number used the old baseline. Take it from 08-MEASUREMENTS.md instead.
- The planner's "without touching a bat" shares for the refit used the old way of counting. They match the new one only where no ball was trapped.
- 08-09 can run the trap sweep at each size with `VITE_BALL_RADIUS_M`.

## Self-Check: PASSED

All eight files exist, both task commits are in the history of `master`, and every acceptance criterion was run. All pass except the one the user's decision replaced.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*
