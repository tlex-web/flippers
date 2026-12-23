---
phase: 07-updates-groundwork
plan: 01
subsystem: testing
tags: [replay, determinism, planck, vitest, vite, tooling, golden-recording]

requires:
  - phase: v1.0 (shipped 2026-11-25)
    provides: The game at Planck 1.5.0 and Vite 8.1.4, its determinism tests and soak gates (source identical to 3602164)
provides:
  - Nine recordings of v1.0 play as exact doubles in src/harness/recordings/v1.0
  - A comparison test that replays them in every ordinary test run, seven scenarios at 60, 120 and 144 Hz and two once
  - npm run record:replays, which writes missing recordings and never overwrites one
  - npm run check, one command with one exit code for typecheck, lint, format, soak and tests (--build adds the build and a dev-server probe)
affects: [07-02, 07-03, 07-04, 07-05, 07-06, 07-07, 07-08, phase 8 ball rescale]

actuals:
  tokens: 203989
  tasks: 3
  commits: 4
plan_head_before: f72bafcba883df736c513f9e4228ce8aff13e068
plan_head_after: 85d31956d9d9a0b9830d42ebc651c43aaa58007a

tech-stack:
  added: []
  patterns:
    - "Golden recordings are plain text read through Vite ?raw and compared with Object.is, not Vitest snapshots"
    - "A Vitest run counts as failed when it has no passed test or any skipped test"

key-files:
  created:
    - src/harness/replay-record.ts
    - src/harness/replay-record.test.ts
    - src/harness/scripted-game.ts
    - src/harness/replay-scenarios.ts
    - src/harness/replay-v1.test.ts
    - src/harness/replays.record.ts
    - src/harness/recordings/v1.0/game.txt
    - src/harness/recordings/v1.0/proof-box-loop.txt
    - src/harness/recordings/v1.0/flipper-loop.txt
    - src/harness/recordings/v1.0/plunger-steps.txt
    - src/harness/recordings/v1.0/nudge.txt
    - src/harness/recordings/v1.0/ball-search.txt
    - src/harness/recordings/v1.0/sling-threshold.txt
    - src/harness/recordings/v1.0/proof-box-flippers.txt
    - src/harness/recordings/v1.0/soak-cases.txt
    - vitest.record.config.ts
    - scripts/check.mjs
  modified:
    - src/sandbox/game.determinism.test.ts
    - src/sandbox/presentation.determinism.test.ts
    - src/render/particles.test.ts
    - src/harness/root-shot.test.ts
    - src/harness/sling-pinch.test.ts
    - package.json
    - tsconfig.json

key-decisions:
  - "v1.0 play is pinned by plain-text recordings compared bit for bit; they are never regenerated to make a check pass"
  - "root-shot, sling-pinch and presentation.determinism have a 60 s limit of their own (user decision at the 07-01 checkpoint); global limits are unchanged, and any other file that times out is reported, not raised"
  - "npm run check runs the unit suite alone after the other checks, and fails on a skipped test"

patterns-established:
  - "Prove a commit with npm run check, one run at a time"
  - "Every check runner or comparison ships with a red control that shows it can fail"

# Copied from the plan's requirements field. Later plans in this phase share both IDs,
# so REQUIREMENTS.md keeps them pending until those plans finish.
requirements-completed: [MAINT-01, MAINT-02]

coverage:
  - id: D1
    description: "v1.0 play is stored as exact doubles in nine recordings, made on Planck 1.5.0 and Vite 8.1.4 before any game source or package changed"
    requirement: "MAINT-02"
    verification:
      - kind: unit
        ref: "src/harness/replay-v1.test.ts#there is exactly one recording per scenario, made on the v1.0 packages"
        status: pass
      - kind: other
        ref: "git diff --exit-code 3602164 -- package-lock.json src ':!src/harness' ':!src/sandbox/*.determinism.test.ts' ':!src/render/particles.test.ts'"
        status: pass
    human_judgment: false
  - id: D2
    description: "An ordinary npm test replays every scenario and compares each row with its recording, bit for bit"
    requirement: "MAINT-02"
    verification:
      - kind: integration
        ref: "src/harness/replay-v1.test.ts (23 comparisons)"
        status: pass
      - kind: unit
        ref: "src/harness/replay-record.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "npm run check runs every check behind one exit code and fails on a failed check or a skipped test"
    requirement: "MAINT-01"
    verification:
      - kind: other
        ref: "npm run check && npm run check -- --build"
        status: pass
      - kind: other
        ref: "node scripts/check.mjs --only typecheck --with-failing-check (exits 1)"
        status: pass
      - kind: other
        ref: "node scripts/check.mjs --only typecheck --with-skipped-tests (exits 1)"
        status: pass
    human_judgment: false

duration: 33min
completed: 2026-12-23
status: complete
---

# Phase 7 Plan 01: v1.0 Recordings and Check Command Summary

**Nine bit-exact recordings of v1.0 play, replayed by every ordinary test run, and `npm run check`, one command that fails on any failed check or skipped test**

## Performance

- **Duration:** 33 min from start to last task commit, including the wait at the checkpoint
- **Started:** 2026-12-23T00:02:42Z
- **Completed:** 2026-12-23T00:35:03Z
- **Tasks:** 3 of 3
- **Files:** 24 changed (17 created, 7 modified)
- **Size:** 203,989 tokens of diff (chars/4), of which 21,363 are code and the rest recordings. The estimate was 90,000.

## Accomplishments

- v1.0 play is stored as exact doubles: the scripted game (4800 steps), both loop replays, all 81 plunger charge steps, three nudges, a tilted ball search on each side, the sling threshold, proof-box bats and failing soak cases.
- `npm test` compares all of it with `Object.is`: seven scenarios at 60, 120 and 144 Hz and two single runs, 23 comparisons.
- Each constant the later plans touch was changed by a tiny amount, and at least one recording noticed every time.
- `npm run check` prints every exit code. Two red controls show that a failed check and a skipped comparison both reach the exit code.

## Task Commits

1. **Task 1: Scripted v1.0 game recorded and compared** - `886c696` (test)
2. **Task 2: The other eight recordings** - `ec3f8e2` (test)
3. **Checkpoint decision: 60 s limit for three test files** - `29ad21e` (test)
4. **Task 3: One check command** - `85d3195` (chore)

## Check Results

Both runs were made one after the other on battery (71% falling to 69%), after the 60 s limits were in.

| Check | `npm run check` | `npm run check -- --build` |
|---|---|---|
| typecheck | exit 0, 21.0 s | exit 0, 22.0 s |
| lint | exit 0, 20.9 s | exit 0, 21.8 s |
| format | exit 0, 20.6 s | exit 0, 21.4 s |
| soak | exit 0, 23.7 s | exit 0, 25.1 s |
| build | not run | exit 0, 1.8 s |
| dev-server | not run | exit 0, 9.0 s |
| test | exit 0, 58.7 s | exit 0, 42.9 s |
| **Command** | **exit 0, 85 s** | **exit 0, 71 s** |

The unit suite had 1575 tests and no skips when it was counted after task 2. No test was added or removed since.

Red controls, each with command exit 1:

```
red-control exit 3 0.2s
red-skip exit 0 3.7s FAILED: 23 skipped tests
```

- `--only nosuchcheck` exits 1 with `check: unknown check "nosuchcheck". Known: typecheck, lint, format, soak, build, dev-server, test`.
- `npm run check -- --only dev-server` passed twice in a row (5.1 s, 4.2 s), so no server is left running.
- `scripts/check.mjs` imports only `node:` modules and `vite`. Dependencies and `package-lock.json` are unchanged.

## Evidence That the Recordings Are v1.0

- Game source and `package-lock.json` were identical to `3602164` when the recordings were made, and still are.
- The ball-search recording tilts at session step 391 and drains 386 and 423 steps later, the same numbers as in the v1.0 test comments.
- No recording has been modified since it was committed.
- A second `npm run record:replays` printed `kept` for every file and changed nothing.

Changing one digit in `game.txt` (undone afterwards) failed the comparison at all three rates:

```
AssertionError: game at 60 Hz differs from its recording at row 1999 (recorded step, counted from 0):
  vx: recorded -1.2831143681575208, now -1.2831143681575201
```

## Sensitivity Ledger

Each mutation ran in its own copy outside the repo. The copy without a mutation passed 24 of 24.

| Mutation | Caught by | First difference (row, field: recorded → now) |
|---|---|---|
| Plunger minimum 0.4 → 0.4000001 | game, plunger-steps | plunger-steps 0, iy: -0.4 → -0.4000001 |
| Plunger maximum 1.5 → 1.5000001 | game, plunger-steps | plunger-steps 12, iy: -0.41375 → -0.41375000125 |
| Nudge 0.15 → 0.1500001 | game, nudge, ball-search | nudge 0, servedIx: 0.15 → 0.1500001 |
| Ball search alone, same factor | ball-search | 686, ix: 0.15 → 0.1500001 |
| Sling threshold 0.02 → next double | sling-threshold | 1, points: 500 → 0 (also ix, iy, flashes) |
| PLUNGER_REST y 6.2 → 6.1999999 | game, plunger-steps, nudge | game 0, y: 6.199 → 6.19899992 |
| Sub-step factor 0.5 → 0.4 | game, flipper-loop, proof-box-flippers | flipper-loop 42, left_angle: 0.06968163180278296 → 0.06743669389981259 |
| LAUNCH_MARGIN 0.05 → 0.06 | soak-cases | 0, originX: 1.7464332319796085 → 1.736480788886547 |
| CONTACT_SLOP 0.05 → 0.15 (extra) | soak-cases | 0, simulatedSeconds: 4.075 → 12.025 |

CONTACT_SLOP does move a recorded case, so 07-05's own unit test is a second guard, not the only one.

## Files Created/Modified

- `src/harness/replay-record.ts` and its test - encode, decode, compare and describe a recording
- `src/harness/scripted-game.ts` - the scripted game, moved out of the determinism test so both drive the same one
- `src/harness/replay-scenarios.ts` - the nine scenarios
- `src/harness/replay-v1.test.ts` - the comparison
- `src/harness/replays.record.ts`, `vitest.record.config.ts` - the opt-in recorder
- `src/harness/recordings/v1.0/*.txt` - nine recordings
- `scripts/check.mjs` - the check runner
- `package.json`, `tsconfig.json` - the scripts `record:replays` and `check`, and the record config in the type check
- `src/sandbox/game.determinism.test.ts` - imports the shared scripted game
- `src/sandbox/presentation.determinism.test.ts`, `src/render/particles.test.ts`, `src/harness/root-shot.test.ts`, `src/harness/sling-pinch.test.ts` - time limits only

## Decisions Made

- **60 s limits for three files (user, at the checkpoint).** `root-shot`, `sling-pinch` and `presentation.determinism` have their own 60 s limit. The global limits are unchanged. The approval covers these three files only: another file that times out is reported, not raised.
- The planner's choice of plain-text recordings over Vitest snapshots was followed.

## Deviations from Plan

1. **`playScriptedGame` has an optional third argument, `onSetup`** (task 1, `886c696`). Without it, listeners would miss the events of step 0.
2. **`sling-threshold` puts a wall contact with the same impulse in the batch** (task 2, `ec3f8e2`), because `ContactFlash` ignores slings.
3. **The two CCD-off soak configs run every case** instead of stopping at the first failure (task 2, `ec3f8e2`). That records more cases.
4. **The file-set test also checks each header** for planck 1.5.0, vite 8.1.4 and radius 0.2.
5. **The mutations ran in isolated copies**, not in the working tree as the plan said.
6. **Three files got a 60 s limit** (`29ad21e`). The plan said to stop and report a further timeout; the previous agent did, and the user chose the limits. This plan therefore has four task commits, not three.

**Impact on plan:** No game code changed and no scope was added. Deviation 6 is the only one that needed a decision.

## Issues Encountered

- **A test timed out in one of two full check runs before the checkpoint.** `root-shot.test.ts` went past its 30 s limit on the throttled laptop on battery: 1 failed, 1574 passed, 35.1 s for that file in a 62.9 s suite. No wrong result was reported. In the same run `sling-pinch` had one test at 25.7 s and `presentation.determinism` took 24.5 s. The suite alone then passed three times: 49.0 s, 46.5 s without the `replay-*.test.ts` files, and 45.9 s with them. With the 60 s limits both full runs passed, still on battery.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 07-02 can update the packages: any change in play will show as a named step, field and pair of values.
- Run `npm run check` alone. The unit suite uses every core.
- When Phase 8 changes the ball radius, the comparisons skip and the check fails on purpose until that phase decides what replaces these recordings.
- Nothing was pushed.

---
*Phase: 07-updates-groundwork*
*Completed: 2026-12-23*

## Self-Check: PASSED

All listed files exist and all four commits are ancestors of HEAD.
