---
phase: 11-lock-multiball-jackpot
plan: 17
subsystem: ui
tags: [canvas, plunger, multiball, play-session, fixed-step]

requires:
  - phase: 11-lock-multiball-jackpot (11-16)
    provides: "The user's answers of play session 1 and the cause of the one change"
  - phase: 11-lock-multiball-jackpot (11-05)
    provides: "The 12 steps of rest before a ball starts by itself, and getSelfLaunchCount()"
provides:
  - "PlungerMotion in src/render/plunger-motion.ts: pull, snap and settling of the plunger for a ball that starts by itself"
  - "GameSession.getSelfStartRest(): how long that ball has waited, for drawing only"
  - "RenderFrame.plungerPull: the plunger is drawn apart from the charge meter"
  - "After session 1, Open for session 2 and Changes since session 1 in 11-MEASUREMENTS.md"
affects: [11-18, 11-19, 11-20, 11-21, 11-22]

# chars/4 over the diff of the task commits (46,884 characters)
actuals:
  tokens: 11721
  tasks: 2
  commits: 3
plan_head_before: 21b12f3b21c7f385a11d78bf02d3651a90100948
plan_head_after: 81b00608ec97f9fc23fa36467f6f44f32485d474

tech-stack:
  added: []
  patterns:
    - "On the step of a start the motion begins at the place of contact and not at the last drawn place, so no frame shows the ball ahead of the plunger"

key-files:
  created:
    - src/render/plunger-motion.ts
    - src/render/plunger-motion.test.ts
  modified:
    - src/render/table-renderer.ts
    - src/render/table-renderer.test.ts
    - src/sandbox/main.ts
    - src/sandbox/main-boot.test.ts
    - src/sandbox/presentation.determinism.test.ts
    - src/game/game-session.ts
    - .planning/phases/11-lock-multiball-jackpot/11-UI-SPEC.md
    - .planning/phases/11-lock-multiball-jackpot/11-MEASUREMENTS.md

key-decisions:
  - "The plunger of a ball that starts by itself moves inside the 12 steps of rest that were there already, so no start moves; whether the short pull is enough is asked in session 2"
  - "The plunger waits 3 steps before it pulls, because a bouncing ball counts as still for up to 3 steps at the top of a bounce"
  - "With reduced motion the plunger moves in the same way, like the player's own pull"

patterns-established:
  - "What is drawn in place of a cause (a launch without a key) follows counters of the rules and never sets when they act"

# LOCK-01, MBALL-03 and JACK-01 stay open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "For every ball that starts by itself the plunger pulls back, snaps, and the ball leaves in the frame of the snap, at any place of a 60 Hz frame between two steps"
    requirement: MBALL-03
    verification:
      - kind: integration
        ref: "src/render/plunger-motion.test.ts#at 60 Hz it is pulled back in three frames or more, and in front when the ball leaves"
        status: pass
      - kind: integration
        ref: "src/render/plunger-motion.test.ts#two balls on each other: a pull and a snap for the upper one, then the same for the lower one"
        status: pass
      - kind: integration
        ref: "src/sandbox/main-boot.test.ts#draws the plunger of a ball that starts by itself, at the render point of the frame (11-17)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The plunger goes back without a snap when the rest is broken off or a tilt takes the ball, and it snaps under a held launch key"
    verification:
      - kind: integration
        ref: "src/render/plunger-motion.test.ts#goes back without a snap when the rest is broken off"
        status: pass
      - kind: integration
        ref: "src/render/plunger-motion.test.ts#snaps under a held launch key too, and then shows the player's own pull again"
        status: pass
    human_judgment: false
  - id: D3
    description: "The charge meter shows the player's charge alone, and with the player's own launch the plunger is where it always was"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#the plunger and the charge meter (11-17, 11-UI-SPEC, Around it)"
        status: pass
      - kind: integration
        ref: "src/render/plunger-motion.test.ts#is the player's charge to the last bit while no ball starts by itself"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every decision line of session 1 has its row, and session 2 has its list"
    verification:
      - kind: manual_procedural
        ref: "11-MEASUREMENTS.md, After session 1, Open for session 2, Changes since session 1: found by the plan's command"
        status: pass
    human_judgment: false
  - id: D5
    description: "The pull and the snap can be seen by a person in motion, above all with two balls on each other"
    verification: []
    human_judgment: true
    rationale: "Checked on still frames only. The pull lasts about 60 ms, and only the user can say whether that is enough. It is the first point for session 2"

duration: 77 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 17: Session 1 Carried Out Summary

**A ball that starts by itself no longer shoots out of a plunger that stands still: the plunger pulls back in the 100 ms the ball already waited, and the ball leaves in the frame of the snap. It is drawing only, so every start, replay and measured number stays**

## Performance

- **Duration:** 77 min, much of it checks
- **Tasks:** 2
- **Files:** 2 created, 8 modified

## Accomplishments

- The plunger pulls back and snaps for every ball that starts by itself, once for each of two balls on each other.
- It snaps too while the player holds Space, and then shows the held pull again.
- The charge meter still shows the player's charge alone.
- Every answer of session 1 has its row, and session 2 has a list of 11 points.

## Task Commits

1. **Task 1: Tracer. From the user's words to the tuned game**
   - The plunger - `7dd8568` (feat)
   - What became of each answer - `8016975` (docs)
2. **Task 2: Measure again what has moved** - `81b0060` (docs)

## Red runs

| Tests | Against | Result |
|-------|---------|--------|
| `plunger-motion.test.ts`, 15 at that time | The new class with the old behavior in it: the plunger is drawn at the charge | 13 failed, for the planned reasons. The other two say what may not change |
| The new tests of renderer and page | Renderer and `main.ts` as they were | 4 failed |

`plunger-motion.ts` was written before its tests ran for the first time. The first red run was therefore made afterwards, with the old behavior put back.

**Controls by hand, not committed:** 10 broken rules, each failing at least one test.

| Broken rule | Tests that fail |
|-------------|-----------------|
| The snap begins at the full pull, so the ball is ahead of it | 9 |
| The pull goes on after the start | 8 |
| No wait for the bounces | 3 |
| No follow-through | 3 |
| A held key keeps the plunger back | 2 |
| The meter shows the pull | 2 |
| Jumps back when the rest is broken off | 1 |
| Goes into the ball that still lies there | 1 |
| A pull for the player's ball too | 1 |
| `main.ts` forgets the step | 1 |

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1, with all of `src/render` and `src/sandbox` | 66 files, 3,258 tests passed |
| Command of task 2, `mission-scores.test.ts` | 16 tests passed |
| `npm run check -- --build --sizes`, first run | exit 1: 8 time limits of 60 s in the three size checks, no failed assertion. Typecheck, lint, format, soak, build, dev-server and test passed |
| The same again, with 4 workers instead of 6 | exit 0: typecheck, lint, format, soak (1,072 s), build, dev-server, sizes 0.12, 0.10 and 0.09, test (340 s) |
| Closed sets | equal: 32 replays (42,110 rows), 17 (43,237), 3 (23,283) |
| Recordings | changed: none, edited in history: none |

## The pictures

Film strips at 60 Hz from the real page in headless Chrome, before (`21b12f3-`) and after (`work-`), in `C:/Users/aster/AppData/Local/Temp/claude/s/333841644085/scratchpad/1117/shots/`. The rules of the multiball were set by hand there. The user has not seen them. Before and after, every ball starts in the same frame.

- The plunger is seen drawn back in 3 to 4 frames, the last 2 of them all the way or nearly. The full way is about 20 pixels at 1440x900 and 8 at 812x375.
- Behind a ball that leaves an empty chute it goes on for about 16 pixels and settles over about 10 frames. **With two balls on each other it does not:** the lower ball lies there, so for the upper one there is only pull and snap.

## Decisions Made

- **No longer wait.** Pull and snap can be seen in the frames, but the pull is short. A longer one needs a later start, which would move the games with two balls and ask for a new measurement. That is for the user to decide, after session 2.
- **Three steps of patience.** At the top of a bounce in the chute a ball counts as still for up to 3 steps, measured from five heights. Without the wait the plunger twitched under it by up to a third of its way.
- **The plunger never enters a ball.** The renderer stops it at the lowest ball of the chute.
- **Reduced motion changes nothing here,** as with the player's own pull.

## Deviations from Plan

None in what was built. Details:

- **Other files than the plan's list.** That list was a guess at the likely wishes. The one wish that came concerns the drawing of the plunger. `tuning.ts`, `REQUIREMENTS.md` and `mission-scores.ts` did not change.
- **`GameSession` got one getter.** It reads and changes nothing, and no rule asks for it.
- **Three commits for two tasks.** The record names the commit of the change, so it came after it.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.
- **The commits are on `master`.** Nothing was pushed.

## Issues Encountered

- **The computer was busy.** Other programs loaded it during both full checks, so the first one ran into time limits. No limit was changed.
- **The view `?debug=1` still draws the plunger at the charge.** It is the diagnosis view, which players do not see.
- **The presented game of `presentation.determinism.test.ts` has no ball that starts by itself,** because its balls are fed above the cup. That the drawing changes nothing in such a game is tested in `plunger-motion.test.ts`.

## Known Stubs

None.

## Next Phase Readiness

- **For 11-18:** the rules stand as they were measured in 11-12. `REFERENCE` was not touched.
- **For 11-19:** a frame draws the same shapes as before. Its cost was not measured.
- **For 11-21:** "Open for session 2" begins with the plunger: can it be seen, and is the pull long enough?

## Self-Check: PASSED

All 10 files are there, the commits `7dd8568`, `8016975` and `81b0060` are on `master`, and the coverage block is read without an error.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
