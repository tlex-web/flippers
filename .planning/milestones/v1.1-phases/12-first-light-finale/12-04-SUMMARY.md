---
phase: 12-first-light-finale
plan: 04
subsystem: testing
tags: [composition, feature-switch, replay, closed-recordings, ranks]

requires:
  - phase: 12-first-light-finale (12-01, 12-02, 12-03)
    provides: "The inherited fixes, which had to pass the full check together before anything of the finale is added"
  - phase: 11-lock-multiball-jackpot
    provides: "The switch lockRules and the closed set v1.1-multiball"
provides:
  - "ComposeOptions.finaleRules, off by default, and ComposedGame.finaleRules, its value after the conditions"
  - "ComposedGame.ranks, the one ladder of missions and multiball, for a harness that starts at Dawnwarden"
  - "finaleRules: false by name in every game of the four closed lists, asked for by a test"
  - "Last parameter finaleRules of playScriptedGame(), default false"
affects: [12-05, 12-06, 12-12, 12-19, First Light rules, scripted players, recordings]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 75000
  tasks: 2
  commits: 2
plan_head_before: 19720c2243bebc4da9af4bdb3248ad20e5537818
plan_head_after: ebd576766ba2cbefc34bd60371ea06fefeeb2bce

tech-stack:
  added: []
  patterns:
    - "A test of the finale asks for finaleRules: true by name, so the default can change later without changing the test"

key-files:
  created: []
  modified:
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts
    - src/harness/replay-scenarios.ts
    - src/harness/replay-scenarios.test.ts
    - src/harness/scripted-game.ts
    - src/harness/full-table-game.ts
    - src/harness/multiball-game.ts

key-decisions:
  - "finaleRules is off by default and needs lockRules; the default changes in 12-12, after the scripted players are measured"
  - "The option finaleRules is checked by one helper on the games that the older checks already play, so no recorded game is played once more for it"

patterns-established:
  - "expectFinaleOff(scenario) in replay-scenarios.test.ts reads the options of every game that was built, and names the scenario when one is missing"

requirements-completed: []

coverage:
  - id: D1
    description: "composeGame() has one switch for the rules of the finale. It is off by default, on when asked for, and off without the lock, the missions, the targets or a saucer"
    verification:
      - kind: unit
        ref: "src/harness/compose-game.test.ts#composeGame: the switch of the rules of the finale (12 D-31)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The composed game shows its ladder of ranks, and four promotions after the start step bring a harness to the top rank"
    verification:
      - kind: unit
        ref: "src/harness/compose-game.test.ts#composeGame: the ranks of the game (12-04)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every game of the four closed lists is built with finaleRules: false by name"
    verification:
      - kind: integration
        ref: "src/harness/replay-scenarios.test.ts#$name plays without the rules of the lock (11 D-33) and of the finale (12 D-31)"
        status: pass
      - kind: integration
        ref: "src/harness/replay-scenarios.test.ts#$name plays with the rules of the lock and of the missions and without the finale, all by name"
        status: pass
    human_judgment: false
  - id: D4
    description: "The closed sets v1.1, v1.1-targets, v1.1-missions and v1.1-multiball replay bit for bit, and no recording changed"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts, replay-targets.test.ts, replay-missions.test.ts, replay-multiball.test.ts"
        status: pass
    human_judgment: false

duration: 12min
completed: 2026-12-30
status: complete
---

# Phase 12 Plan 04: Switch for the Finale Summary

**`composeGame()` has the switch `finaleRules`, off by default and dependent on `lockRules`, and every recorded game turns it off by name**

## Performance

- **Duration:** about 12 min with the reading
- **Started:** 2026-12-30T20:30Z
- **Completed:** 2026-12-30T20:41:23Z (last task commit)
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments

- D-31: one place turns First Light on and off. No rule stands behind the switch yet, so nothing in the game changes.
- All six recorded scenarios that build a game with `composeGame()` say `finaleRules: false` themselves. A test reads the option and does not rely on the default.
- All four closed sets are equal bit for bit. No recording, table or package changed (D-33).

## The full check on the joined tree of wave 1

It was run on **`19720c2`**, before any change of this plan, by the orchestrator and not by this plan. **There was no single green run of `npm run check` on that commit.** It ran in parts, with five workers, because memory was short:

| Part | Result |
|---|---|
| typecheck, lint, format, build | exit 0 each |
| soak | exit 0, 2,419 s |
| test | **exit 1**: 111 of 122 files and 4,764 tests passed, 10 tests and 2 hooks ran into their own time limits (5, 30 and 60 s), and 12 tests were skipped behind those hooks |
| the 11 files of these, again alone, with the same limits | 819 tests, 0 failed, 157 s |

This plan read the logs: all twelve errors are `timed out`, and none is a failed assertion. So every test has passed on that commit, over two runs. No fix of wave 1 was needed.

## Task Commits

1. **Task 1: The switch from the option to the resolved value (tracer)** - `250f389` (feat)
2. **Task 2: Off by name in every recorded game** - `ebd5767` (test)

The plan names one commit per task, so the failing tests are in the same commit as the change. They were run first.

**RED, Task 1:** 9 of 84 tests failed, the named one ("on when asked for") with `expected undefined to be true`. The check of GSD says `RED_EVIDENCE_OK`. Assessment: `composeGame()` knew no such switch, which is the planned gap.
**RED, Task 2:** 7 of 58 tests failed, the named one with `multiball-game: the option finaleRules: expected undefined to be false`. `RED_EVIDENCE_OK`, from the JUnit report, because the check could not read the TAP report of this file. Assessment: no recorded game named the switch, the planned gap.

## Controls: the option taken out by hand

- Out of `makeRules()`, 2 tests fail:
  - `nudge: the option finaleRules: expected undefined to be false`
  - `ball-search: the option finaleRules: expected undefined to be false`
- Out of `playMultiballGame()`, 1 test fails:
  - `multiball-game: the option finaleRules: expected undefined to be false`

Both files were put back and compared byte for byte.

## Files Created/Modified

- `src/harness/compose-game.ts` - the option, the resolved value and `ranks`
- `src/harness/compose-game.test.ts` - the cases of the switch, the ladder, and the order of the listeners with the switch on
- `src/harness/replay-scenarios.ts` - `finaleRules: false` in `makeRules()` and in the scenario `game`
- `src/harness/replay-scenarios.test.ts` - `expectFinaleOff()` over all four lists, and the last parameter of `playScriptedGame()`
- `src/harness/scripted-game.ts` - the last parameter `finaleRules = false`
- `src/harness/full-table-game.ts` - `finaleRules: false`, no parameter
- `src/harness/multiball-game.ts` - the one line, and why it is allowed in a closed file

## Decisions Made

Both are in the frontmatter. The other choices are those of the plan.

## Deviations from Plan

None in the code. The full check of Task 1 was not one green run, see above.

## Issues Encountered

- The scenario `game` passes `false`, and the default of `playScriptedGame()` is `false` too. So the test cannot tell today whether the scenario still names it. If that default ever becomes true, the test shows it.

## Verification

- Task 1: `types 0, tests 0`, 84 tests. Run again after the commit as the tracer gate: passed.
- Task 2: `types 0, tests 0`, 229 tests in 8 files. The replays compared 42,110, 43,237, 23,283 and 38,118 rows.
- `changed: none, edited in history: none, table or packages: none`.
- Beyond the plan: `full-table-game.test.ts` and `multiball-game.test.ts` pass. ESLint and Prettier pass on the changed files.
- `src/sandbox/main.ts`, the four replay tests and `approved-table.test.ts` have no change.
- **Not run:** `npm run check`, the whole test suite, the soak gate and the build after the changes of this plan. The orchestrator runs them next.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Every test of the finale has to ask for `finaleRules: true` by name.
- `game.ranks.promote()` counts only after the start step: before it the rank is 0 and nothing is promoted, and each start sets the rank back to 1. Four promotions lead to Dawnwarden.
- `playMissionGame()` and the watchdog do not know the new option yet.
- FINAL-01 stays open.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-30*

## Self-Check: PASSED

Both commits are in the history, the seven files and this file exist, and the coverage block has no error (4 of 4 covered by passing tests).
