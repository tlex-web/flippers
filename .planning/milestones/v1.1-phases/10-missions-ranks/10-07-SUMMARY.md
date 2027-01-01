---
phase: 10-missions-ranks
plan: 07
subsystem: audio
tags: [cues, web-audio, missions, fanfare, voice-pool]

requires:
  - phase: 10-missions-ranks (10-02)
    provides: "Missions with getStartCount(), getCompletionCount() and wasPromoted()"
  - phase: 10-missions-ranks (10-03)
    provides: "getSecondsLeft(), getTimeOutCount(), getCompletionAge() and the hold of 180 steps"
  - phase: 10-missions-ranks (10-06)
    provides: "LAMP_SWEEP_ORDER, whose first lamp comes on in the step of the completion"
provides:
  - "Cue kinds missionStart, missionTick, missionDone, rankUp and missionFail with their recipes, 33 in all"
  - "FANFARE_QUIET_STEPS (160), fanfareRings() and the type FanfareClock in cue-queue.ts"
  - "CueFeedback.attachMissions(), once, after composeGame()"
  - "CueQueue.withdraw(kind)"
  - "ObserverMissions, the optional last parameter of PresentationObserver"
affects: [10-08, 10-14, Phase 11, Phase 12]

# chars/4 over the changed lines of the two commits.
actuals:
  tokens: 14377
  tasks: 2
  commits: 2
plan_head_before: 08208c000608de53780d579546940232ebfac469
plan_head_after: d396e263b2c5ff285809ee421af044482ebcbac4

tech-stack:
  added: []
  patterns:
    - "Whether a headline sound stays silent is read from the age of the completion, in one function"
    - "A silent cue keeps its effect: only the push is behind the question"
    - "Recipes are measured in Chrome with an OfflineAudioContext through the real AudioEngine"

key-files:
  created: []
  modified:
    - src/app/cue-queue.ts
    - src/app/cue-queue.test.ts
    - src/audio/recipes.ts
    - src/audio/recipes.test.ts
    - src/audio/audio-engine.test.ts
    - src/sandbox/presentation-observer.ts
    - src/sandbox/presentation-observer.test.ts
    - src/sandbox/cue-pipeline.test.ts
    - src/sandbox/main.ts
    - src/sandbox/presentation.determinism.test.ts

key-decisions:
  - "An orbit paid in the step of a completion, but before it, is taken back by the observer: the rules pay the orbit before the turn of the spinner"
  - "The sine under the start rises over its whole length of 0.52 s; the UI contract gives no time for it"

patterns-established:
  - "missionGame() in cue-pipeline.test.ts plays the game of main.ts with cues, effects, lamps and audio, and returns the cues of each step"

# The plan's requirements stay open until 10-14.
requirements-completed: []

coverage:
  - id: D1
    description: "Points, promotion, first lamp of the lap and fanfare are there at the end of one step, and the fanfare is a started source"
    requirement: MISS-06
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#(m) MISS-06"
        status: pass
    human_judgment: false
  - id: D2
    description: "One tick per second in the last 5 s, none at 0 and none while the clock stands; a time-out has one sound, every other ending none"
    requirement: MISS-04
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#(n) to (q), 10-UI-SPEC acceptance 21"
        status: pass
    human_judgment: false
  - id: D3
    description: "One fanfare per completion, and no other headline sound for 160 steps; the high score always plays"
    requirement: MISS-06
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#(s) to (w), 10-UI-SPEC acceptance 20"
        status: pass
      - kind: unit
        ref: "src/sandbox/presentation-observer.test.ts#acceptance 20"
        status: pass
    human_judgment: false
  - id: D4
    description: "33 kinds, 33 recipes, all different; the high ones take 8 of 16 voices; rankUp plays to its end in a full pool"
    verification:
      - kind: unit
        ref: "src/audio/recipes.test.ts#10-UI-SPEC acceptance 19"
        status: pass
      - kind: unit
        ref: "src/audio/audio-engine.test.ts#acceptance 22"
        status: pass
    human_judgment: false
  - id: D5
    description: "The approved high-score sound is unchanged"
    verification:
      - kind: unit
        ref: "src/audio/recipes.test.ts#T-10-19"
        status: pass
    human_judgment: false
  - id: D6
    description: "Whether the five sounds fit, above all the tick and the longer fanfare"
    verification: []
    human_judgment: true
    rationale: "A matter of hearing them while playing, for the first play session"

duration: 27min
completed: 2026-12-25
status: complete
---

# Phase 10 Plan 07: The Sounds of the Missions Summary

**A mission is now heard: two notes when it starts, a knock in each of its last 5 seconds, two low notes when the time is out, and one brass fanfare when it is done, with a fifth note on top for a promotion. While that fanfare rings, the orbit, the bank, the sweep and the skill shot stay silent, and keep their points, lights and texts.**

## Performance

- **Duration:** about 27 min, the full check included
- **Started:** 2026-12-25T05:44Z
- **Completed:** 2026-12-25T06:11Z
- **Tasks:** 2
- **Files:** 10 modified

## Accomplishments

- Five recipes with the numbers of the UI contract. No sound file, no package.
- The high-score sound has the same numbers as before, and so do the other 27 old recipes. It always plays, also over a fanfare.
- The rules are untouched: the observer compares counters once per step.
- With the mission rules off none of the five sounds is heard.

## Task Commits

1. **Task 1: Tracer, five sounds for the missions** - `ea13da5` (feat)
2. **Task 2: One headline sound at a time** - `d396e26` (feat)

## Verification

| Command | Result |
|---|---|
| Task 1: `vitest run` on `src/audio`, `src/app`, observer, cue pipeline, determinism | exit 0, 11 files, 409 tests; run again before the commit as the tracer gate, same result |
| Task 1: `npx tsc --noEmit` | exit 0 |
| Task 2: `vitest run` on `src/ui`, `src/app`, `src/audio` and the named files | exit 0, 15 files, 858 tests |
| Task 2: `npm run check` on `d396e26` | exit 0; typecheck, lint, format, soak and test each exit 0 |
| Task 2: recordings changed or edited in history | exit 0, `changed: none, edited in history: none` |

`src/game`, `src/table`, `package.json` and `package-lock.json` have no difference to the start of the plan.

### Rendered in Chrome

The real `AudioEngine` with Chrome's own Web Audio. "Peak" is before the master bus, as in the UI contract. "Heard to" is the last sample above 0.001.

| Cue | Peak | Contract | Heard to | Built length |
|---|---|---|---|---|
| `missionStart` | 0.433 | 0.43 | 0.57 s | 0.66 s |
| `missionTick` | 0.346 | 0.35 | 0.07 s | 0.08 s |
| `missionDone` | 0.431 | 0.43 | 0.91 s | 1.00 s |
| `rankUp` | 0.431 | 0.43 | 1.22 s | 1.33 s |
| `missionFail` | 0.349 | 0.35 | 0.40 s | 0.47 s |

- `rankUp`, `highScore` and `gameOver` at once peak at 0.72 behind the compressor, so nothing clips.
- The old and the new high-score recipe render to the same three results in turn. Chrome adds overlapping notes in a changing order, which moves the last digits; the numbers of the recipe are equal.

### The real page in headless Chrome

The page ran with its real game and a running `AudioContext`, moved by a script. The tones that were started: the start's on the catch, 523 Hz at 5, 4, 3, 2 and 1 s and none at 0, 196 and 147 Hz with `TIME UP`, and the six of `rankUp` with `MISSION DONE 50,000`. No error on the console. Nobody listened to it.

### Controls, each seen to fail

The tests ran before the code: 20 failed for Task 1 and 23 for Task 2.

| Change, taken back afterwards | Failed tests |
|---|---|
| Always `missionDone` | 4 |
| Every failure sounds, not only a time-out | 2 |
| A tick at 0 / every second / every step | 7 / 6 / 5 |
| No snapshot of the counters | 1 |
| The start before the catch | 3 |
| The high score 1 dB lower / with the short envelope | 3 / 1 |
| The mission rules on where the test wants them off | 1 |
| Quiet for 159 steps / not on step 160 / not on the step itself | 4 / 3 / 6 |
| The hum over the fanfare / its glint left out too | 2 / 2 |
| The hum of the same step stays / that of an earlier step goes too | 3 / 1 |
| Skill shot / bank / sweep over the fanfare | 2 / 3 / 2 |
| High score / drain left out | 1 / 3 |
| `rankUp` of middle rank | 3 |
| Attached twice / not attached in `main.ts` | 1 / 1 |

## Decisions Made

- The quiet time ends with a tilt and with game over, because the age of the completion does. The four sounds cannot come then: nothing is paid before the next ball is launched.
- The sine under the start rises over all of its 0.52 s.

## Deviations from Plan

**1. [Rule 1 - Bug] An orbit could sound together with the fanfare.** The plan lets the feedback ask whether a fanfare rings when an orbit is paid. In one step the rules pay the orbit first and the turns of the spinner after it. If that turn completes Spin the Dynamo, the hum is in the queue before there is a completion. The observer now takes it back (`CueQueue.withdraw()`), but only if the orbit was paid in that same step. A test plays this with a ball at the spinner and one in the orbit lane.

**2. The control with the feedback that has no missions moved.** Because of the first point the completing orbit is silent without `attachMissions()` too. That a feedback without the missions pushes `orbit` during a fanfare is shown for the feedback alone, and in the real game for the next orbit 158 steps later.

**3. `audio-engine.test.ts` and `recipes.test.ts`** also got a test each beyond the plan: both fanfares in the old bumper storm, and the quiet time compared with the length of `rankUp`.

**Process:** the commits are on `master`, as the brief for this phase says. Nothing was pushed. `requirements-completed` is empty because every requirement stays open until 10-14.

## Issues Encountered

None that lasted.

## Known Stubs

None.

## Not Checked

- Nobody has heard the sounds. Peaks and tones are measured, whether they please is for 10-08.
- Other browsers than Chrome.
- `npm run check` ran without `--build` and `--sizes`.

## Next Phase Readiness

Ready for 10-08. Worth asking there: whether the tick is too loud or too dull, whether the fanfare is too long, and whether anything is missed while it rings. A promotion by a jackpot (Phase 12) has no fanfare: `rankUp` comes with a completed mission only.

## Self-Check: PASSED

All 10 files and both commits exist, and `d396e26` is the commit that `npm run check` ran on.
