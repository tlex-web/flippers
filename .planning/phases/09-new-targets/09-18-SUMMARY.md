---
phase: 09-new-targets
plan: 18
subsystem: testing
tags: [saucer, drain-bot, soak, measurements, aimed-flip]

requires:
  - phase: 09-new-targets (09-07)
    provides: "playBall() with the rules hook, aimedFlip()"
  - phase: 09-new-targets (09-13)
    provides: "withTargetsDown(ALL_DOWN)"
  - phase: 09-new-targets (09-16)
    provides: "The saucer at (1.45, 4.60) with radius 0.08 m, and the measurements to compare with"
provides:
  - "saucer.test.ts: catch share off both bats and from above, 121 ejects, two controls"
  - "runSaucerBot(), cupRules(), tableWithCup(), saucerGateSettings() in saucer-bot.ts"
  - "Gates saucer-bot and saucer-bot-down: at least half of the catches direct, no returns"
  - "Settings SAUCER_BOT_BALLS, _Y, _RADIUS, _EJECT, _JITTER for a gate run by hand"
  - "09-MEASUREMENTS.md, section Saucer"
affects: [09-19 saucer look and sounds, 09-20 look answers, 09-21 play session 1, 09-22 changes after it, Phase 10, Phase 11]

# chars/4 over the changed lines in src and scripts
actuals:
  tokens: 11913
  tasks: 3
  commits: 6
plan_head_before: 4877c1b25a35e3696233ac04c293ac38017b00c6
plan_head_after: de7951640fe02c547166f543a3e7a4ad4d4e1932

tech-stack:
  added: []
  patterns:
    - "A catch probe lets the ball fly on after the catch, so that on line does not depend on caught"
    - "A gate names the cup it played in its activity line, so a setting from the shell would show"

key-files:
  created:
    - src/harness/saucer.test.ts
    - src/harness/saucer-bot.ts
    - src/harness/saucer-bot.test.ts
    - src/harness/saucer-a.gate.test.ts
    - src/harness/saucer-b.gate.test.ts
  modified:
    - src/harness/drain-bot.ts
    - src/harness/drain-bot.test.ts
    - src/game/table-targets.test.ts
    - scripts/check.mjs
    - .planning/phases/09-new-targets/09-MEASUREMENTS.md

key-decisions:
  - "The shipped cup keeps all limits of D-15: 62.6% direct, +12.5% mean ball with a varied eject, untouched share moved by 0.2 points"
  - "A cup at y 4.35 breaks all three limits, at radius 0.08 and at 0.10"
  - "Weak flips (motor up for 2 steps) belong to the catch probe: a full flip only gives 12 to 15 m/s at the cup"

patterns-established:
  - "A gate setting that cannot be read throws, so a run by hand never quietly measures the shipped table"

# The plan's requirement (SCOOP-01) stays open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "All 502 on-line shots of both bats at 4.5 to 14.7 m/s and all 60 on-line balls from above are caught"
    verification:
      - kind: integration
        ref: "src/harness/saucer.test.ts#what the cup catches (D-14)"
        status: pass
    human_judgment: false
  - id: D2
    description: "121 of 121 varied ejects meet the left bat first, and with dead bats all drain within 1.69 s"
    verification:
      - kind: integration
        ref: "src/harness/saucer.test.ts#where the eject goes (D-17)"
        status: pass
    human_judgment: false
  - id: D3
    description: "At least half of the bot's catches are direct and no eject comes back, with the bank up and down"
    verification:
      - kind: integration
        ref: "src/harness/saucer-a.gate.test.ts, src/harness/saucer-b.gate.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The bot is reproducible, counts direct catches as defined, and leaves the holds out of its seconds"
    verification:
      - kind: unit
        ref: "src/harness/saucer-bot.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "The numbers for both places stand beside the limits, 3,200 balls per row"
    verification:
      - kind: other
        ref: "09-MEASUREMENTS.md, section Saucer"
        status: pass
    human_judgment: false
  - id: D6
    description: "Which place feels right"
    verification: []
    human_judgment: true
    rationale: "The bot does not aim. The user decides in play session 1 (09-21)"

duration: 1h 02min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 18: What the Saucer Catches Summary

**The saucer at (1.45, 4.60) keeps every limit of D-15, and a cup at y 4.35 breaks all three, whatever its radius. Every on-line shot is caught, and all 121 varied ejects come to the left bat first.**

## Performance

- **Duration:** 1 h 02 min, about 15 of it for the five measurement rows
- **Started:** 2026-12-24T13:12Z
- **Completed:** 2026-12-24T14:14Z
- **Tasks:** 3
- **Files:** 9 in `src` and `scripts` (5 new), 1 document

## Task Commits

1. **Task 1: tracer, from a flip to the cup and back to the bat** - `010947b` (test), `54a9cd4` (test, smaller cases)
2. **Task 2: the bot plays with every new rule live** - `c3dbb62` (test), `de79516` (test, a timeout)
3. **Task 3: the numbers** - `d9b648c` (docs), `160982c` (docs, one sentence)

## The numbers

3,200 bot balls per row (seeds 1000 to 4199), seconds without the time in the cup, from `c3dbb62`:

| Cup y, radius | Eject | Mean ball | Against no cup | Untouched | Direct, bank up and down |
|---|---|---|---|---|---|
| none | | 12.18 s ± 0.21 | | 15.0% | |
| **4.60, 0.08 (shipped)** | 0.85 varied | 13.71 ± 0.24 | +12.5% | 14.8% | 62.6%, 63.4% |
| 4.60, 0.08 | 0.85 as in the game | 12.20 ± 0.20 | +0.2% | 14.8% | 63.3%, 62.9% |
| 4.35, 0.08 | 0.70 varied | 15.09 ± 0.25 | **+23.9%** | **10.9%** | **48.3%**, 46.8% |
| 4.35, 0.10 | 0.70 varied | 15.66 ± 0.27 | **+28.6%** | **10.5%** | **48.7%**, 47.5% |

Bold numbers are beyond a limit (15%, 2.5 points, 50%). No eject came back or drained before a bat in any row. Where 09-16 measured the same row, the numbers are the same.

**Paid orbit shots of 144 starts, left and right bat:** no cup 21 and 15, shipped 19 and 12, y 4.35 with radius 0.08 or 0.10 21 and 15.

## Verification Results

| Check | Result |
|---|---|
| Task 1 verify command, before and again after the commit (tracer gate) | exit 0, both activity lines |
| Task 2 verify command | `tests exit 0, gates exit 0` |
| Task 3 grep | exit 0 |
| `npm run check -- --build --sizes` on `d9b648c` | **exit 0**, all ten checks |
| The same on `160982c` | **exit 1**: ball 1001 of `drain-bot.test.ts` took 6.1 s of its 5 s. See Deviations, 4 |
| The same on `de79516`, the final code | **exit 0**, all ten checks, 4 min 54 s |
| Replays, both blocks | `replays=32 rows=42110` |
| Recordings and both package files | unchanged |
| `SAUCER_BOT_Y=4.35`, `_BALLS=3` and `_JITTER=1` set for `npm run check -- --only soak` | the gates still report `cupY=4.6`, `balls=400`, `varied=0` |
| `saucer.test.ts` and `drain-bot.test.ts` at 0.12 and 0.09 m | exit 0 |

### Time

| | Without | With |
|---|---|---|
| Soak alone, right after each other | 79 s | 117 s |
| Unit suite | | `saucer.test.ts` takes 57 s of a worker, `saucer-bot.test.ts` 4 s. The suite is as long as `trap-sweep.test.ts` (67 s), so it does not get longer by it, but busier |

The PC's speed differs by almost a factor of two from run to run: the soak check took 119, 150, 182 and 219 s with the same gates.

### Failing controls

| Control | Result |
|---|---|
| 4. The same flights judged at the end of each step | miss 9 of 562 on-line balls |
| 5. Eject at 1 m/s from y 4.35 | 4 of 121 drain without a bat |
| The rule itself judges at the end of a step | fails, only in that control: 98% are still caught, so the 90% alone would not notice |
| A hidden speed limit of 13 m/s | 5 tests fail |
| Eject to the right | 12 tests fail |
| Eject at 1.6 m/s | **does not fail**: from y 4.60 all 121 still meet the left bat first |
| The gates with a cup at y 4.35, 0.08 or 0.10 m | all 8 runs fail, on the direct share |
| Bot: bumper not solid / hold left in / returns not counted / bat does not end the eject / same jitter for every ball / bats mixed up | 2 / 1 / 1 / 2 / 1 / 3 tests fail |

## Decisions Made

- **The ball flies on after a catch in the catch probe.** The rules decide, but the hold is left out, so whether a shot was on line does not depend on the catch.
- **A straight drain after an eject is counted and printed, not a limit in the gates.** The plan limits only the direct share and the returns. It was 0 in every run.

## Deviations from Plan

**1. Weak flips added to the catch probe.** With a full flip every on-line shot is between 12.4 and 14.7 m/s. The plan asks for the whole measured range, so the same starts are also flipped with the motor up for 2 steps. **Commit:** `010947b`

**2. `src/harness/drain-bot.ts` changed, which is not in the plan's list.** The summary of a row and one ball at the row's skill are functions of their own now. The bot's decisions are untouched, and the row without a cup gives the 12.18 s of 09-16. **Commit:** `c3dbb62`

**3. The flips past the cup are cut into 16 cases.** One case took 14 s of its 30 in a full run. Same flips, same counts. **Commit:** `54a9cd4`

**4. [Rule 3 - Blocking] Ball 1001 replaced by ball 1084 in `drain-bot.test.ts`.** It lasts 40 s and cannot be split; 09-13 had warned of it. In a slow phase of the PC, with more tests beside it, it ran out of its 5 s. The gate `drain-bot-a` still plays it on the shipped table. **Commit:** `de79516`

**5. The cup's place, radius and eject stand in the activity line,** because `npm run check` prints those lines and not the `[saucer-bot]` ones.

**6. The control at the end of a step needs a miss only at 0.10 m.** At 0.09 m none of these flights is missed.

**7. No separate failing-test commits.** This plan adds tests to finished rules. The controls above show that they can fail.

**Commits on `master`**, as the brief for this phase says. Nothing was pushed.

## Issues Encountered

- A run of one row needs about 13 minutes with all five side by side.

## Known Stubs

None new. The saucer still draws nothing until 09-19.

## User Setup Required

None.

## Next Phase Readiness

- **09-19:** nothing here touches the drawing or the sounds. In bot play a ball is caught 0.7 times per ball, so the catch sound is no rare one.
- **09-20:** if element 750 is moved for a picture, use `tableWithCup({ y: 4.35 })`.
- **09-21:** the numbers for both builds are the table above; build B is the row 4.35 with 0.08. A build C is measured with `SAUCER_BOT_Y`, `_RADIUS`, `_EJECT` and `_JITTER=1` on both gates, `SAUCER_BOT_BALLS=1600` for 3,200 balls. `saucer.test.ts` and `orbit-shots.test.ts` read the shipped table, so for another cup they need a copy of the tree.
- **09-22:** if the place changes, `LEAST_DIRECT` stands in both gate files. `saucer-bot.test.ts` names the eject 0.85, three aimed flips and the seeds 1025, 1264 and 1265, which were chosen for this cup. The y 4.35 of the control in `saucer.test.ts` is no shipped place and stays.
- **Whoever adds a heavy unit test:** the suite is close to its limits when the PC is slow. After ball 1001 the next long ones are in `lamps.test.ts` and `root-shot.test.ts`, about 41 of 60 s in that run.

## Self-Check: PASSED

- Found: `src/harness/saucer.test.ts`, `src/harness/saucer-bot.ts`, `src/harness/saucer-bot.test.ts`, `src/harness/saucer-a.gate.test.ts`, `src/harness/saucer-b.gate.test.ts`, the section in `09-MEASUREMENTS.md`
- Found in history: `010947b`, `c3dbb62`, `d9b648c`, `54a9cd4`, `160982c`, `de79516`
