---
phase: 09-new-targets
plan: 05
subsystem: gameplay
tags: [spinner, skill-shot, table-spec, rules, replays, fixture-free]

requires:
  - phase: 09-new-targets (09-01)
    provides: "composeGame(), the one place where rules are wired"
  - phase: 09-new-targets (09-04)
    provides: "TARGET_ELEMENTS and the second replay block on the shipped table"
provides:
  - "Element 730, a spinner across the right orbit lane without a fixture, which pays 100 points per full turn"
  - "BallPaths, Spinner and TableTargets, the pattern for the orbit lines and the saucer"
  - "Kinds target, spinner, orbit and saucer in the closed kind lists, each checked by resolve()"
  - "Compose options targetFeedback and targetRules, result field targets"
  - "A skill shot that ignores spinner and orbit switches"
affects: [09-06 lit spinner and orbits, 09-07 real shots, 09-08 spinner look and sound, 09-09 drop bank, 09-16 saucer]

# chars/4 over the diff of the three code commits
actuals:
  tokens: 23236
  tasks: 2
  commits: 3
plan_head_before: b50c1298287468f1522bfea9722868b64d04e329
plan_head_after: 559ba4b4805f3b7585d83dc9afc2bf5d1eb070a2

tech-stack:
  added: []
  patterns:
    - "A part without a body: sensor in the spec, skipped by buildTable(), found by BallPaths.crossed()"
    - "New rules live in TableTargets, serviced between ReactiveElements and the session"

key-files:
  created:
    - src/game/ball-paths.ts
    - src/game/ball-paths.test.ts
    - src/game/spinner.ts
    - src/game/spinner.test.ts
    - src/game/table-targets.ts
    - src/game/table-targets.test.ts
    - src/physics/fixture-free.test.ts
  modified:
    - src/table/spec.ts
    - src/table/resolve.ts
    - src/physics/planck-world.ts
    - src/game/tuning.ts
    - src/game/reactive-elements.ts
    - src/game/bonus.ts
    - src/game/skill-shot.ts
    - src/harness/compose-game.ts
    - src/harness/scripted-game.ts
    - src/harness/replay-scenarios.ts
    - src/render/flash.ts
    - src/render/static-layer.ts
    - src/sandbox/debug-draw.ts

key-decisions:
  - "Spinner, orbit and saucer elements get no Planck fixture; the rules compare the ball's place before and after the step (D-07)"
  - "The rules of the new parts live in TableTargets beside ReactiveElements, built and serviced only by composeGame()"
  - "The skill shot returns before any change for spinner and orbit switches; a target or a saucer ends it (D-12)"

patterns-established:
  - "onSpin gets the rate the plate had in the step of the turn, never 0"
  - "The closed kind lists already know target, spinner, orbit and saucer; later plans only change their look"

# The plan's requirements (SPIN-01, SPIN-02) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "A ball that crosses the right orbit at y 1.6 turns the spinner by its speed, at most 12 times, and each turn pays 100 once"
    verification:
      - kind: unit
        ref: "src/game/spinner.test.ts, src/game/table-targets.test.ts"
        status: pass
      - kind: integration
        ref: "src/harness/compose-game.test.ts#composeGame: the targets"
        status: pass
    human_judgment: false
  - id: D2
    description: "The spinner moves no ball and is named by no contact"
    verification:
      - kind: integration
        ref: "src/physics/fixture-free.test.ts"
        status: pass
      - kind: integration
        ref: "src/harness/replay-v11.test.ts#the shipped table without its new solid parts"
        status: pass
    human_judgment: false
  - id: D3
    description: "A launch past the spinner neither ends nor awards the skill shot, and its spins pay"
    verification:
      - kind: unit
        ref: "src/game/skill-shot.test.ts#the parts of Phase 9"
        status: pass
      - kind: integration
        ref: "src/harness/compose-game.test.ts#a launch past the spinner"
        status: pass
    human_judgment: false
  - id: D4
    description: "A malformed spinner, orbit, target or saucer throws in resolve() and names its id"
    verification:
      - kind: unit
        ref: "src/table/resolve.test.ts"
        status: pass
    human_judgment: false

duration: 22min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 05: The Spinner from the Table to the Score Summary

**A ball that crosses the right orbit lane now turns a spinner without a body: 100 points per full turn, at most 12 turns per pass. The skill shot does not see it, and all replays stay bit-identical in both blocks.**

## Performance

- **Duration:** 22 min
- **Started:** 2026-12-24T04:42:15Z
- **Completed:** 2026-12-24T05:04Z
- **Tasks:** 2
- **Files:** 33 (7 new)

## Accomplishments

- `BallPaths` keeps the last place of up to 4 balls and says which way a ball crossed a level line. A point on the line belongs to the lower side.
- `Spinner` holds rate, angle, turns and settling. `TableTargets` pays each turn: points, then rule hook, then feedback, and nothing while the game is not live.
- `target`, `spinner`, `orbit` and `saucer` are in every closed list the plan names. `resolve()` rejects each malformed one.
- The plate has no look, lamp or sound yet. In the browser only the score shows it.

## Task Commits

1. **Task 1: tracer, a ball crosses a line and the score goes up once per turn** - `1b09577` (feat)
2. **Task 2: the skill shot does not see it** - `7a9c334` (feat)
3. **Follow-up: an em dash in a new test title** - `559ba4b` (style)

## Verification Results

| Check | Result |
|---|---|
| Task 1 verify command | exit 0, 923 tests in 37 files, tsc exit 0. `replay-v11: replays=32 rows=42110`, `approved-table: elements=24 values=41` |
| Task 2, new tests before the change | 10 failed. The skill-shot cases failed on the phase, for example `expected 'off' to be 'frozen'` |
| Task 2 verify command | exit 0, 90 tests. `[lanes] R 57-59, M 60-62, L 63-67`, as in 09-RESEARCH |
| `npm run check` on the tree of 7a9c334 | exit 0: typecheck, lint, format, soak and test all exit 0 |
| `npm run check -- --only build,dev-server,size-0.12,size-0.09` | exit 0 for all four |
| Quick run of 09-VALIDATION.md after 559ba4b | 402 tests, 9.0 s |
| Recordings, package.json, package-lock.json since 8e5cced | no difference |

**Turns by crossing speed:** all 12 speeds of the plan's table are a parametrized test and match. Between 0 and 40 m/s in steps of 0.05 no pass gives more than 12 turns or turns for more than 256 steps.

**Failing controls.** Each change was made for real and taken back:

| Change | Result |
|---|---|
| Fixtures for the kinds without a body | 4 cases of `fixture-free` fail (730 is named by an event), and `game` in the second replay block |
| Spinner made an orbit line | 10 tests fail |
| Id 730 changed to 731 | the second block's "holds the new parts" fails |
| No cap on the speed | 20 m/s gives 18 turns, 3 tests fail |
| Rates add up | the second-pass test fails |
| A point on the line counted as above it | 2 tests fail: one ball counts twice |
| Points while not live | the tilt test fails |
| `playScriptedGame` ignores `targetRules` | `replay-scenarios.test.ts` fails |
| **Target rules on in the second replay block** | **passes, see the first finding** |

## Findings

1. **No recorded ball turns the spinner.** With the rules on, the second block passes too, and the spin count is 0 in all three scenarios that play a whole game. The plan expected the score column to change. `targetRules: false` stays, but the recordings do not guard it, so a new test does. The replays also say nothing about a turning spinner on the full table. `game.determinism.test.ts` plays the same script, so that needs its own run (09-RESEARCH, Pitfall 4).
2. **A launch held 51 steps turns the spinner and falls back onto the plunger.** It meets the line at x 2.948, 2 mm inside the end at 2.95, pays 200 points, and the skill shot opens again. 09-RESEARCH counts hold 51 among the launches that come down the right orbit. A player who hits that one step (8 ms) can repeat it for 200 points each time. The line stays as planned. A shorter one would end this, but the same end is planned for orbit 741, where wide shots need it. For the first play session or 09-07.
3. **What ends the shot after the spins:** holds 52 and 53 the right inlane, 54 to 56 the right sling. None hits a bumper first.
4. **Settling.** "Within 30 steps after the last turn" cannot be meant from the last whole turn, because the plate may still turn for part of a turn. As in the UI contract, the 30 steps run from the moment the rate falls below 0.8.

## Decisions Made

- `onSpin` reports the rate before the step's decay, because the plate can stop in the step of its last turn and would then report 0. The first tick of the fastest pass is 17.55 or just below.
- A pass too slow for 0.8 turns per second does not move the plate at all.
- `targets` always exists on the composed game. With `targetRules: false` it is never serviced.

## Deviations from Plan

**1. [Rule 2 - Missing check] `targetRules` reaches every scenario**
- **Found during:** Task 1, through finding 1
- **Fix:** `replay-scenarios.test.ts` checks that the rules run in the three whole-game scenarios by default and in none when switched off.
- **Commit:** 1b09577

**2. [Rule 2 - Missing check] Only a flipper can be a mount**
- **Found during:** Task 1
- **Issue:** A cast element of another kind without a shape got past the kind checks of `resolve()`.
- **Fix:** `resolve()` rejects it by name.
- **Commit:** 1b09577

**3. [Rule 3 - Blocking] Three tests that swap a sling's path**
- **Issue:** `root-shot`, `sling-pinch` and `reactive-elements` tests looked for "has a path", which no longer type-checks because a spinner takes exactly two points.
- **Fix:** They look for the kind `slingshot`. No expectation changed.
- **Commit:** 1b09577

**4. No separate failing-test commit.** The plan gives one commit per task. Task 2's tests were run and failed before the change. Task 1's tests were written after its code, and the controls above stand in for that run.

Existing assertions that changed: the highest flash id (610 to 730), the step order in `compose-game.test.ts` (it gained `targets.service()`), and the list of baked elements in `static-layer.test.ts`.

## Issues Encountered

- One control hung because a loop in a new test had no limit. All such loops now have one. I stopped my own test processes by id.
- At a ball of 0.09 m `save-post.test.ts` "has a glow that ends at least 0.01 m below the tips" fails (0.0012 m). It fails in the same way on b50c129, before this plan, so it comes from the look fixes of this phase. The size checks do not run that file. Not changed here.
- The launch test runs only at the 0.10 m ball, because other balls take other ways.

## Known Stubs

| Where | What | Settled in |
|---|---|---|
| `src/game/table-targets.ts`, `paySpin` | `lit` is always false | 09-06 |
| `src/game/table-targets.ts`, constructor | `_router` is not read yet | 09-06 |
| `src/render/static-layer.ts` | a target has the wall's line, spinner and saucer draw nothing | 09-08, 09-14, 09-19 |

## User Setup Required

None.

## Next Phase Readiness

- 09-06: add 740 and 741 to `TARGET_ELEMENTS`, ask `BallPaths.crossed(ball, line) === "up"`, and call it before `paths.update()`. `service()` updates the paths once, at its end.
- With `targetRules: false` nothing of the targets may run. When 09-06 attaches the collaborator and a bus listener, both need the same switch.
- `ReactiveElements.onEvent` did not grow. The target's contacts (09-09) can go through a listener of `TableTargets`.

## Self-Check: PASSED

- Found: `src/game/ball-paths.ts`, `src/game/spinner.ts`, `src/game/table-targets.ts`, `src/physics/fixture-free.test.ts` and the three test files beside the modules
- Found in history: `1b09577`, `7a9c334`, `559ba4b`
