---
phase: 10-missions-ranks
plan: 01
subsystem: game-rules
tags: [missions, switch, replays, ledger, session, spinner]

requires:
  - phase: 09-new-targets (09-25)
    provides: "Two closed recording sets, the switch targetRules, and the ledger of balls with the role held"
provides:
  - "ComposeOptions.missionRules and ComposedGame.missionRules: on by default, off without the target rules or without a saucer"
  - "Every scenario of both closed sets plays with missionRules: false, and a test names one that loses it"
  - "GameSession.isBallHeld() and isMissionClockRunning(), answered from the ledger"
  - "SessionTargets.onGameStart(), called before the first serve of a game"
  - "Type HoldRules: TableTargets asks the session whether a ball is held"
affects: [10-02, 10-03, 10-04, Phase 11, Phase 12]

# chars/4 over the changed lines of the two task commits.
actuals:
  tokens: 3856
  tasks: 2
  commits: 2
plan_head_before: b66e77035650577eeaa951cca2a737b1f1b731c8
plan_head_after: 4deadf818f7358461536fd332f16c2113a0fa13a

tech-stack:
  added: []
  patterns:
    - "A switch comes before the rules behind it, and a test asks each recorded scenario for the option itself, not for equal rows"
    - "A module mock that calls the real composeGame() and writes down options and result"

key-files:
  created: []
  modified:
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts
    - src/harness/scripted-game.ts
    - src/harness/full-table-game.ts
    - src/harness/replay-scenarios.ts
    - src/harness/replay-scenarios.test.ts
    - src/game/game-session.ts
    - src/game/game-session.test.ts
    - src/game/table-targets.ts
    - src/game/table-targets.test.ts

key-decisions:
  - "missionRules is off on a table without a saucer, even when asked for, because only a catch starts a mission"
  - "The spinner's lit time asks the session whether a ball is held; TableTargets built without a session asks its own saucer"
  - "onGameStart() comes while the state is still game-over, with score 0 and ball 1 already set"

patterns-established:
  - "Rules that need to know about a held ball or a running clock ask GameSession, never the saucer"

# The plan's requirements (MISS-01, MISS-04) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "The switch missionRules resolves as D-34 says, on the shipped table and on the table of v1.1"
    verification:
      - kind: unit
        ref: "src/harness/compose-game.test.ts#composeGame: the switch of the mission rules (10 D-34)"
        status: pass
    human_judgment: false
  - id: D2
    description: "All ten recorded scenarios play with the switch off"
    verification:
      - kind: unit
        ref: "src/harness/replay-scenarios.test.ts#$name plays without the mission rules (10 D-34)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The session says whether a ball is held and whether the mission clock runs, at every place of the ball"
    requirement: MISS-04
    verification:
      - kind: unit
        ref: "src/game/game-session.test.ts#GameSession: is a ball held, and does the mission clock run (10 D-10, D-11)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The lit time of the spinner stands still for any ball the session holds, and runs on after a re-serve"
    verification:
      - kind: unit
        ref: "src/game/table-targets.test.ts#TableTargets: the spinner while a ball is held (09-17, D-10, D-19)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The rules hear of a new game before its first serve"
    requirement: MISS-01
    verification:
      - kind: unit
        ref: "src/game/game-session.test.ts#GameSession tells the rules of the targets (09-06)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Approved play is unchanged: both closed sets match bit for bit at 60, 120 and 144 Hz"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts (32 replays, 42,110 rows) and src/harness/replay-targets.test.ts (17 replays, 43,237 rows)"
        status: pass
      - kind: other
        ref: "npm run check on 4deadf8 (exit 0)"
        status: pass
    human_judgment: false

duration: 10min
completed: 2026-12-25
status: complete
---

# Phase 10 Plan 01: The Switch and the Three Seams Summary

**`composeGame()` has the switch `missionRules`, off in all ten recorded scenarios, and the session answers from its ledger whether a ball is held, whether the mission clock runs, and when a new game starts. No mission rule exists yet, and both closed recording sets still match bit for bit.**

## Performance

- **Duration:** about 10 min
- **Started:** 2026-12-25T03:16Z
- **Completed:** 2026-12-25T03:26Z
- **Tasks:** 2
- **Files modified:** 10

## Accomplishments

- `missionRules` is on by default. It is off when told so, off without `targetRules`, and off on a table without a saucer. The last two hold even when a caller asks for it.
- `game`, `nudge`, `ball-search` and `full-table` build their games with `missionRules: false`, written out in the scenario. `run()` keeps its three parameters.
- `isBallHeld()` and `isMissionClockRunning()` ask the ledger. The clock test goes through game over, tally, plunger, chute, field, the fall back into the open chute, re-serve, hold and tilt.
- `onGameStart()` comes before the first serve of a game and not before later balls. A start that is refused in mid-game tells nobody.

## Task Commits

1. **Task 1: The switch goes from the option to every place that plays a whole game** - `a3b7174` (feat)
2. **Task 2: Two questions to the ledger, and the call for a new game** - `4deadf8` (feat)

## Verification

| Command | Result |
|---|---|
| Task 1: `vitest run` on the five named files | exit 0, 5 files, 120 tests |
| Task 1: `npx tsc --noEmit` | exit 0 |
| Task 2: `vitest run` on the replays, `approved-table` and `src/game` | exit 0, 22 files, 736 tests |
| Task 2: `npm run check` on `4deadf8` | exit 0; typecheck, lint, format, soak and test each exit 0 |
| Task 2: recordings changed or edited in history | exit 0, `changed: none, edited in history: none` |

`src/table/spec.ts`, `package.json` and `package-lock.json` have no difference to the start of the plan.

### Controls, each seen to fail

The new tests were run before the code and failed, with these exceptions. Six scenarios build no game, so their rows of the switch test passed from the start. "The lit time runs on after a re-serve" guards today's behavior; the third row shows it fail. The output of that first run was cut off before the two `full-table` tests; the first row shows one of them fail.

| Change, taken back afterwards | What failed |
|---|---|
| `missionRules: false` taken out of `fullTable` | `'full-table' plays without the mission rules (10 D-34)`: `AssertionError: full-table: the option missionRules: expected true to be false // Object.is equality` |
| `composeGame()` leaves `TableTargets` at its default | `the lit time stands still for a ball that the session holds without the saucer (10 D-11)`: `expected [ 'off', 'off' ] to deeply equal [ 'blink', 'off' ]` |
| The spinner's light follows the clock question instead of the held one | the test above and `the lit time runs on after a re-serve, while the ball waits on the plunger (10 D-11)` |

In the first row `replay-targets.test.ts` stayed green. So the recording alone would not have shown today that a scenario had lost the switch.

The control for the default parameter also stands in the test file: a second `TableTargets` built without a session goes dark while the game's own stays lit.

## Files Created/Modified

- `src/harness/compose-game.ts` - option, resolved value, and the session handed to the targets as `HoldRules`
- `src/harness/scripted-game.ts`, `src/harness/full-table-game.ts` - the last parameter `missionRules = true`
- `src/harness/replay-scenarios.ts` - the switch off in all three places that build a game
- `src/game/game-session.ts` - the two questions and the call `onGameStart()`
- `src/game/table-targets.ts` - `HoldRules`, its default, and an empty `onGameStart()`
- the four test files beside them

## Decisions Made

- `onGameStart()` comes before `serveBall()`, so the state still reads `game-over` in it. Score and ball number are already those of the new game. The comment on the interface names this as the exception to "the getters already show the new state".

## Deviations from Plan

None in the code. Two details of the process:

- **Commits on `master`.** The executor's own guard counts `master` as protected. The brief for this phase puts the work there, as in Phase 9. No setting was changed and nothing was pushed.
- **`requirements-completed` is empty.** The template asks for the plan's IDs, but the brief keeps every requirement open until 10-14.

## Issues Encountered

None.

## Known Stubs

None that a player can meet. Two things are empty until later plans:

- `missionRules` has nothing behind it yet. 10-02 attaches the missions, 10-03 the length of the hold, 10-04 the multiplier.
- `TableTargets.onGameStart()` is empty on purpose: its rules start afresh at every serve.

## Not Checked

- Nothing was played in a browser. The plan changes nothing that can be seen or heard.
- `npm run check` ran without `--build` and `--sizes`.

## Next Phase Readiness

Ready for 10-02. The missions can be attached behind `missionRules`, reset in `onGameStart()`, and driven by `isMissionClockRunning()` after `session.tick()`.

## Self-Check: PASSED

All ten files and both commits exist, and `4deadf8` is the commit that `npm run check` ran on.
