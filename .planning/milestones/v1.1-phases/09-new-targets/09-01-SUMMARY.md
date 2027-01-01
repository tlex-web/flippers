---
phase: 09-new-targets
plan: 01
subsystem: testing
tags: [composition, harness, refactor, replays, game-loop]

requires:
  - phase: 08-smaller-ball-table-refit
    provides: the approved table and its nine recordings in src/harness/recordings/v1.1
provides:
  - "composeGame(): the browser and every whole-game test build the game with one function"
  - "RulesWorld, ComposeOptions, ComposedGame and three frozen 'nothing pressed' edge views"
  - "A test for the order of one fixed step, the held-key re-press and the listener order"
affects: [09-05 table targets and spinner, 09-06 session collaborator, 09-09 drop bank, 09-16 scoop]

# chars/4 over the diff of the three task commits
actuals:
  tokens: 17991
  tasks: 3
  commits: 3
plan_head_before: 280f6a0f9f049663b2695c109f6fe98f1c61e85f
plan_head_after: 801c3017fc5a917ee2100379161ade74222d237c

tech-stack:
  added: []
  patterns:
    - "New rules are wired in composeGame() only; a caller drains its inputs, calls beforeStep() and afterStep(), and adds listeners on the returned router"

key-files:
  created:
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts
  modified:
    - src/harness/scripted-game.ts
    - src/harness/replay-scenarios.ts
    - src/sandbox/main.ts
    - src/sandbox/ball-size.test.ts
    - src/sandbox/game-e2e.test.ts
    - src/sandbox/skill-shot-e2e.test.ts
    - src/sandbox/presentation.determinism.test.ts
    - src/game/ball-search.table.test.ts

key-decisions:
  - "The game is composed in src/harness/compose-game.ts and nowhere else (D-34); main.ts keeps the devices, the mute key and the presentation"
  - "A world with fewer than two bats is an error in composeGame(); main.ts used to fall back to id 0"
  - "A flipper press reaches the session in every whole-game test, with no option to switch it off"

patterns-established:
  - "One composition: a whole-game test never builds GameSession or ReactiveElements by hand"

# The plan's requirements (TARG-01, SPIN-01, ORB-01, SCOOP-01) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "The browser, the scripted game, the replays, the ball-size run and four more test files build the game with composeGame()"
    verification:
      - kind: other
        ref: "grep -rln 'new GameSession(' src names compose-game.ts and four spy-world tests"
        status: pass
      - kind: other
        ref: "npm run check on 801c301"
        status: pass
    human_judgment: false
  - id: D2
    description: "Play did not change: the replays equal the recordings bit for bit at 60, 120 and 144 Hz"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts"
        status: pass
      - kind: integration
        ref: "src/sandbox/game.determinism.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The order of one fixed step, the re-press of a held key, the listener order and the need for two bats are tested"
    verification:
      - kind: unit
        ref: "src/harness/compose-game.test.ts"
        status: pass
    human_judgment: false

duration: 10min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 01: One Shared Composition Summary

**`composeGame()` in `src/harness/compose-game.ts` now builds the game for the browser and for all seven former copies, and the replays are bit-identical at every rate.**

## Performance

- **Duration:** 10 min
- **Started:** 2026-12-24T03:47:13Z
- **Completed:** 2026-12-24T03:57:00Z
- **Tasks:** 3
- **Files:** 10 (2 new)

## Accomplishments

- `composeGame()` holds the construction order, the flipper gate and the bodies of the two fixed-step hooks. `main.ts` keeps the devices, the mute key and the presentation.
- `scripted-game`, `replay-scenarios`, `ball-size`, `game-e2e`, `skill-shot-e2e`, `presentation.determinism` and `ball-search.table` use it.
- `compose-game.test.ts` has 10 cases: step order, held keys, listener order, two bats, the watched world and the session options.

## Task Commits

1. **Task 1: tracer, one function for the browser and the scripted game** - `84d5c8b` (refactor)
2. **Task 2: the replay rig and the ball-size run** - `e1734eb` (refactor)
3. **Task 3: the four remaining copies** - `801c301` (test)

## Verification Results

| Check | Result |
|---|---|
| Task 1: compose-game, replay-v11, game.determinism | exit 0, `[activity] replay-v11 ball=0.1: replays=23 rows=31561`. Run again after the commit (tracer gate): exit 0, 35 tests |
| Task 1: `npx tsc --noEmit` | exit 0, no error line |
| Task 2: replay-v11, replay-scenarios, ball-size | exit 0, 34 tests. ball-size `restSteps=120 exitStep=81 drainStep=376 contacts=179 flips=8`, the same line as the old file prints |
| Task 3: src/sandbox and ball-search.table | exit 0, 184 tests before and after; all `[activity]` and `[lanes]` lines identical |
| `npm run check` on 801c301 | exit 0 in 95 s: typecheck, lint, format, soak and test all exit 0 |
| `npm run check -- --only build,dev-server` | exit 0 |
| `git diff --stat 8e5cced -- src/harness/recordings` | empty |

The built page was also played once in headless Chrome, which the plan does not ask for: start prompt, Enter to `BALL 1 / 3`, M to `MUTED`, a launch with flips to 4,000 points, 60 FPS, 120 Hz, no error in the console.

**Failing controls.** Each of these changes to `compose-game.ts` was tried and taken back. All four fail:

| Change | compose-game.test | replay-v11 |
|---|---|---|
| No re-press of the left bat | fails | fails (`game`, 3 rates) |
| `session.service()` before `reactive.service()` | fails | **passes** |
| `session.tick()` before the nudges | fails | **passes** |
| Plunger on the raw world instead of `rulesWorld` | fails | **passes** |

So the replays alone do not guard the step order. The unit test does, and it must stay.

**No allocation per step.** `beforeStep` and `afterStep` hold no object, array or function literal (read, not measured with a profiler).

## Where `new GameSession(` still stands

`src/harness/compose-game.ts`, and four tests with a spy or stub world: `src/game/game-session.test.ts`, `src/game/high-score.test.ts`, `src/game/v1-speeds.test.ts` (nudge speed per ball size, `StubWorld`) and `src/sandbox/presentation-observer.test.ts`.

## Decisions Made

- `composeGame()` throws when the world has fewer than two bats. `main.ts`, `scripted-game.ts` and three tests used to fall back to id 0.
- `main.ts` drains all three inputs before the first call into the game. Nothing ran between the drains that reads an input, so play is the same.
- The mute key is handled after the step's game part instead of just before `session.tick()`. It touches only the audio gain.

## Deviations from Plan

None - plan executed as written. No expectation changed: with a temporary print in `onFlipperPress()`, no case of `game-e2e` or `skill-shot-e2e` presses a flipper during a tally. The header of `game-e2e` says so.

## Issues Encountered

None.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- 09-05 can wire the new rules in `composeGame()`: build them after `ReactiveElements`, service them in `afterStep()`.
- Four harnesses play the real table with `ReactiveElements` but without a session, so they do not get new parts from `composeGame()`: `drain-bot.ts`, `trap-sweep.ts`, `root-shot.ts` and `reactive-world.ts` (plus the element tests `reactive-table` and `cue-pipeline`). They judge the ball, not a whole game. Plan 09-07 extends `drain-bot.ts` and plan 09-09 `reactive-world.ts`.

## Self-Check: PASSED

- Found: `src/harness/compose-game.ts`, `src/harness/compose-game.test.ts`
- Found in history: `84d5c8b`, `e1734eb`, `801c301`
