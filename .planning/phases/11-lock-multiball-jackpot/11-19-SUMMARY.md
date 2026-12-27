---
phase: 11-lock-multiball-jackpot
plan: 19
subsystem: rendering
tags: [canvas-2d, frame-time, color-blindness, screenshots, multiball, user-decision]

requires:
  - phase: 11-lock-multiball-jackpot (11-08)
    provides: "The baked rings, the lamps of lock and jackpot, and the tools shots.mjs and scenes.js"
  - phase: 11-lock-multiball-jackpot (11-18)
    provides: "The rules, lamps and effects of multiball as they will be recorded"
provides:
  - "LOOK.md: a yes for UI acceptance 9 to 11, with the picture each was read from"
  - "LOOK.md: the frame times of multiball with the load beside them, and the user's decision about them"
  - "Scenes on the real rules: lock-one-of-two, lock-lit, ball-locked, sunrise-40, sunrise-88, jackpot-lit, jackpot-paid-2, -8 and -16, jackpot-unlit, last-chance"
  - "Scenes for the frame time: together-jackpot, together-sunrise, multiball-busiest"
  - "11 pictures for play session 2, listed in LOOK.md"
affects: [11-20, 11-21, 11-22]

# chars/4 over the diff of the task commits without the pictures (43,522 bytes)
actuals:
  tokens: 10880
  tasks: 3
  commits: 3
plan_head_before: 53e8abd4d43481b1eb2a62d48db6a782c8232d6b
plan_head_after: c150bddcd56f7775b1e6d0c4801c4a2313879b2f

tech-stack:
  added: []
  patterns:
    - "A saving is tried as a change that a scene makes to the renderer, and compared in pairs, before anything in src is touched"
    - "The verdict about a limit is worked out by command from the numbers and the load beside it"

key-files:
  created:
    - .planning/phases/11-lock-multiball-jackpot/look/after-lock-lit-1440x900.png
    - .planning/phases/11-lock-multiball-jackpot/look/after-jackpot-paid-8-1440x900.png
    - .planning/phases/11-lock-multiball-jackpot/look/after-lock-lit-deuteranopia-812x375.png
    - .planning/phases/11-lock-multiball-jackpot/look/saving-ball-as-one-picture.png
    - .planning/phases/11-lock-multiball-jackpot/look/saving-sparks-as-rectangles.png
  modified:
    - .planning/phases/11-lock-multiball-jackpot/look/LOOK.md
    - .planning/phases/11-lock-multiball-jackpot/look/scenes.js
    - .planning/phases/11-lock-multiball-jackpot/look/shots.mjs

key-decisions:
  - "User decision, 2026-12-27 (D-36): the frame time of multiball is accepted as it is (\"Accept it as it is\"). The limit of 6.9 ms for 144 Hz was not shown to be kept: 17.43 / 15.99 ms at ratio 1 / 2 with 53 % load, and no quiet moment to measure"
  - "No saving is built: the three of the plan bring next to nothing together, and the two that bring more change the picture"

patterns-established:
  - "A time measured under load is written with its load and never called kept"

# MBALL-05, LOCK-01 and JACK-01 stay open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "Suns and rays cannot be mistaken for a ball, one of two can be told from lit, also with three kinds of color blindness, and a paid jackpot does not cover the ball in the cup"
    requirement: LOCK-01
    verification:
      - kind: manual_procedural
        ref: "60 pictures opened by the executor of tasks 1 and 2, verdicts in look/LOOK.md, \"Questions of the UI contract\""
        status: pass
    human_judgment: true
    rationale: "An agent judged the pictures. The closest pair, a sun beside a ball at 812x375 with deuteranopia, was only just a yes. The user judges the look at play session 2 (11-21)"
  - id: D2
    description: "With a paid jackpot or with the sunrise a frame cost less than the same busy moment before this phase, in every paired run, all of them under load"
    requirement: JACK-01
    verification:
      - kind: manual_procedural
        ref: "shots.mjs --pairs together-rings-stroked,together-jackpot and --pairs together-rings-stroked,together-sunrise, two runs each, all eight medians below 0"
        status: pass
    human_judgment: false
  - id: D3
    description: "The frame time of the busiest moment is settled by the user's decision, not by a measurement: the limit of 6.9 ms was not shown to be kept"
    requirement: MBALL-05
    verification:
      - kind: other
        ref: "both commands of task 3 on look/LOOK.md: the verdict follows from the numbers, and the decision of the user stands there"
        status: pass
    human_judgment: false

duration: 110 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 19: The Looks and the Frame Time of Multiball Summary

**The new lamps can be told from a ball at three sizes and with three kinds of color blindness. Whether a frame of multiball fits a 144 Hz screen is not known: no quiet moment came to measure it, and the user accepted that**

## Performance

- **Duration:** about 110 min of work: 18:38 to 20:22 for tasks 1 and 2, then a few minutes from 23:25 on for task 3
- **Waiting for the user:** about 3 hours in between, not counted
- **Tasks:** 3
- **Files:** 13 pictures created, 3 files modified. Nothing in `src` changed

## Accomplishments

- **UI acceptance 9 to 11 have a yes,** each with the picture it was read from. All 60 pictures were opened.
- **A frame with a jackpot or the sunrise costs less than the same moment before this phase,** in every paired run.
- **The user decided about the frame time (D-36).**

## The pictures

11 moments of real games at 1440x900, 812x375 and 345x700, three of them with protanopia, deuteranopia and tritanopia as well.

**The closest pair** is a sun beside a ball at 812x375 with deuteranopia: yes, but just. The ball is 1.7 times as bright, and two dark lines cross the sun.

The user judges the look at play session 2.

## The frame time

```
Paired differences at ratio 1 / 2: jackpot -0.44 / -0.43 ms, sunrise -0.22 / -0.28 ms
Busiest moment, 99th percentile at ratio 1 / 2: 17.43 / 15.99 ms, load 53 %
Frame limit: not measured on a quiet computer, for the user to decide
Frame decision: accepted, "Accept it as it is"
```

- **The limit of 6.9 ms was not shown to be kept.** Every run of the busiest moment was far over it, at both ratios. Under this load nobody can tell how much of that is the game.
- **No quiet moment came** (below 15 % load) from 18:44 to 20:20: median 50 %, quietest minute 24 %.
- **The second paired runs** gave -0.16 / -0.26 ms for the jackpot and -0.41 / -0.33 ms for the sunrise. On a quiet computer the differences may be closer to 0, because the saving of the baked rings shrinks there.
- **`multiball-busiest` is heavier than play can be:** all 22 lamps and 160 particles at once. In 37 scripted games the fullest step of Double Dawn had 111 particles.
- **The 8.04 ms from before this phase** is Phase 9's number for another scene (`together`) on a quiet computer, so it is no fair comparison.

### The user's decision

Asked on 2026-12-27, with the numbers, the load and three options: measure again (recommended), accept it as it is, or save more. The answer, word for word: **"Accept it as it is"**.

The option said that a 144 Hz screen may drop a frame now and then in the busiest moments, and that how often stays unknown.

### Savings that were tried, none built

Tried in scenes only, against `multiball-busiest`:

| Saving | Ratio 1 / 2 | Second run | The picture |
|--------|-------------|------------|-------------|
| The three of the plan together: rays in the ring's picture, glow of the suns, shadow of the second ball | -0.01 / -0.05 ms | -0.10 / -0.18 ms | The last two change it |
| The ball as one picture | -0.44 / -0.52 ms | -0.56 / -0.66 ms | Softer, grayer rim |
| Sparks as rectangles (not in the plan) | -0.52 / -0.20 ms | -0.29 / -0.30 ms | Single pixels differ, no difference seen when enlarged 5 times |

## Task Commits

1. **Task 1: Tracer. Every new look in a picture, at three sizes and with other eyes** - `0c5d8d8` (docs)
2. **Task 2: What a frame of multiball costs** - `00cf1b5` (docs)
3. **Task 3: The user decides about the frame time** - `c150bdd` (docs)

Tasks 1 and 2 were done by one agent, task 3 and this summary by a second one after the user's answer.

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1 | exit 0: acceptance 9, 10 and 11 yes. Run again after task 3, the same |
| First command of task 2, the same as the first of task 3 | exit 0, `by the numbers: not measured on a quiet computer, for the user to decide` |
| Second command of task 2, the tests | 15 files, 667 tests passed, run by the first agent. Not run again, because no source file changed |
| Second command of task 3 | exit 0, `Frame decision: accepted, "Accept it as it is"` |
| `npm run check` | Not run: nothing in `src` changed |

**Control on copies of LOOK.md,** run again after the decision was in it. The copies claim `Frame limit: kept`:

| Copy | By the numbers | Exit |
|------|----------------|------|
| Load 10 %, 6.50 / 6.80 ms | `kept` | 0 |
| The same with a paired median of 0.01 | `missed, for the user to decide` | 1 |
| The same with 7.00 at ratio 1 | `missed, for the user to decide` | 1 |
| The real numbers with 53 % load | `not measured on a quiet computer, for the user to decide` | 1 |
| Without the line `Frame decision:`, second command | `no decision of the user` | 1 |

## Decisions Made

- **User decision (D-36):** the frame time stays as it is, see above.
- **No saving in `src`:** what leaves the picture the same brings next to nothing, and the user did not ask for the others.

## Deviations from Plan

No code was fixed. Details of the process:

- **The measurement ran under load,** after more than the hour of waiting that the plan allows. The plan has a verdict for that, and it was used.
- **`shots.mjs` now prints the load and the Chrome version** beside each time.
- **Which runs stand in the three lines:** those with the lowest load. The jackpot run, the sunrise run and the busiest run among them were trial runs of the first agent, with the full count of frames. All runs are in LOOK.md.
- **One saving more than the plan's list was tried,** the sparks as rectangles.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.
- **The commits are on `master`.** Nothing was pushed.

## Issues Encountered

- **The computer was busy the whole time** with tests of another project, Docker and a phone service of Windows. None of them was stopped.

## Known Stubs

None.

## Next Phase Readiness

- **For 11-20, 11-21 and 11-22:** the user accepted the frame time at 144 Hz without a measurement on a quiet computer. **No later document may write that the limit of 6.9 ms is kept.**
- **For 11-21:** the pictures for session 2 are listed in LOOK.md, "Pictures for session 2".
- **If somebody measures again:** the commands are in LOOK.md, "What a frame of multiball costs". They take about 7 minutes, and a run counts only below 15 % load.
- **If the user wants more saved:** the prototypes are `SAVINGS.ball` and `SAVINGS.sparks` in `look/scenes.js`.

## Self-Check: PASSED

All named files are there, the commits `0c5d8d8`, `00cf1b5` and `c150bdd` are on `master`, and the coverage block is read without an error.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
