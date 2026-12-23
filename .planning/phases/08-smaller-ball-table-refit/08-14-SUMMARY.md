---
phase: 08-smaller-ball-table-refit
plan: 14
subsystem: physics
tags: [clean-up, table-spec, ball-size, hidden-step, fingerprint]

requires:
  - phase: 08-13
    provides: the 0.10 m default, and the end of the v1.0 comparison
  - phase: 08-06
    provides: the list of what goes with the hidden step
  - phase: 08-09
    provides: refitLowerTable, now the only lower table
provides:
  - "One lower table in src/table/spec.ts, from refitLowerTable"
  - "BALL_RADIUS_MAX_M = 0.12: a larger ball stops the dev server and the build"
  - "One way to add a ball: PlanckWorld and playScriptedGame have no hidden-step option"
affects: [08-15 v1.0-only cases, 08-18 v1.1 recordings, phase 9]

# chars/4 over the diff of the two task commits
actuals:
  tokens: 6411
  tasks: 2
  commits: 2
plan_head_before: a1d30dedd0fd0c5c75377817e914359f261a3965
plan_head_after: 6c4434660c9914a4100e389bd53c979309ee92bb

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - src/table/spec.ts
    - src/table/resolve.ts
    - src/table/table-world.test.ts
    - src/physics/ball-radius.ts
    - src/physics/ball-radius.test.ts
    - src/physics/planck-world.ts
    - src/physics/collision-event.test.ts
    - src/harness/scripted-game.ts
    - src/harness/replay-scenarios.ts

key-decisions:
  - "The size setting stops at 0.12 m, the largest ball the refitted table was checked for; the first measured misfit is at 0.15 m, where a ball can wedge between funnel and sling"

patterns-established: []

# Copied from the plan's requirements field. Both stay open until the later plans that share them are done.
requirements-completed: [BALL-01, BALL-05]

coverage:
  - id: D1
    description: "The v1.0 table and the hidden step are gone from the game's code, and the shipped table plays the same to the last bit"
    requirement: "BALL-05"
    verification:
      - kind: other
        ref: "hashes of resolve(TABLE_SPEC) and of playScriptedGame, before the first edit and after each commit"
        status: pass
      - kind: other
        ref: "npm run check -- --build --sizes on 16938ec and on 6c44346"
        status: pass
    human_judgment: false
  - id: D2
    description: "A ball the table was not built for is refused at start-up, with the limits in the message"
    requirement: "BALL-01"
    verification:
      - kind: unit
        ref: "src/physics/ball-radius.test.ts#refuses \"%s\", naming the setting, the range and the text"
        status: pass
      - kind: other
        ref: "VITE_BALL_RADIUS_M=0.2 npx vite build (exit 1)"
        status: pass
    human_judgment: false

duration: 17min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 14: v1.0 Branch and Hidden Step Removed Summary

**The code now holds one lower table and one way to add a ball, and hashes of the table and of a 40 s game show that nothing moved**

## Performance

- **Duration:** 17 min
- **Started:** 2026-12-23T18:02Z
- **Completed:** 2026-12-23T18:19Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments
- `spec.ts` builds the lower table from `refitLowerTable` only. The branch for the 0.2 m ball and its numbers are gone. `V1_BALL_RADIUS_M` stays for the bumpers and the stored speeds.
- `VITE_BALL_RADIUS_M` accepts 0.05 to 0.12. At 0.13 and 0.2 the build stops with "must be a number from 0.05 to 0.12 (metres)".
- `primeStep`, `primeBallCcd` and the `priming` flag are gone, with every use of the option. The control test that needed it went too; the path test names commit `a84204e`, where the step made it red.

## Fingerprints

SHA-256 at the shipped size, 0.10 m. The game is `playScriptedGame` at 60 Hz without the hidden step: 4,800 steps, 36,500 points, 5 drains.

| | Resolved table | Scripted game |
|---|---|---|
| Before the first edit (`a1d30de`) | `fbcf1e356b11900ff7bc65fd21bcb2ad894b679d5f77ab399e7de88c9d3d142c` | `ca52ff7d1874e1536d2b05f92d49ed88f96b3fd01d91d830fa3d57333ad2dbb5` |
| After task 1 | same | same |
| After task 2 (`6c44346`) | same | same |

The script also hashed three things the plan does not ask for, and all of them stayed the same:
- every ball, bat and score on each of the 4,800 steps
- the other exported numbers of `spec.ts`
- all of this at 120 and 144 Hz, and at 0.12 and 0.09 m

The hashes can fail: with a plain 0.22 as the bumper radius, every one of them changes.

## Checks

| Check | Result |
|---|---|
| `npm run check -- --build --sizes`, before and on each of the two commits | 10 of 10 checks exit 0, four times |
| Root flips that clear at 0.10 m | 83 of 152, as before. No cross shot knocked down |
| Unit suite | 1,708 tests, as before: two cases left and two came |
| Mentions of the hidden-step names in `src` | 0 |
| v1.0 recordings | 9 tracked, never edited by a commit |

## Task Commits

1. **Task 1: One lower table, from the setting to the last wall** - `16938ec` (refactor)
2. **Task 2: The hidden step is gone for good** - `6c44346` (refactor)

## Files Created/Modified
- `src/table/spec.ts` - one lower table; comments without v1.0's history
- `src/table/resolve.ts` - one comment
- `src/table/table-world.test.ts` - the line for the 0.2 m ball is gone
- `src/physics/ball-radius.ts`, `src/physics/ball-radius.test.ts` - the new limit and its tests
- `src/physics/planck-world.ts` - no hidden step
- `src/physics/collision-event.test.ts` - the path test without its control
- `src/harness/scripted-game.ts`, `src/harness/replay-scenarios.ts` - no option

`constants.ts` and `tuning.ts` are untouched, because 08-12 retuned nothing.

## Decisions Made
The limit of 0.12 m is the plan's. Its reason in the code is worded differently, see the first deviation.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The plan's reason for the 0.12 m limit is not what the table shows**
- **Found during:** Task 1
- **Issue:** The plan says that the lower table does not fit a larger ball. Before the edit I ran the gap, sweep, pad and table tests at 0.13, 0.14 and 0.15 m. The shipped table passes them at 0.13 and 0.14; only the v1.0-hinge controls fail there. At 0.15 m a ball can wedge in the 0.35 m between funnel and sling.
- **Fix:** The limit is 0.12 as planned. The comment says that this is the largest ball the table was checked for, and that wedging starts at 0.15 m.
- **Files modified:** src/physics/ball-radius.ts
- **Committed in:** 16938ec

**2. [Rule 1 - Bug] A wrong comment in a file outside the plan's list**
- **Found during:** Task 1, handed over by 08-13
- **Issue:** `resolve.ts` said that 0.1 times the ball radius is 0.02 m. It is 0.01 m for the shipped ball.
- **Fix:** Corrected the comment.
- **Files modified:** src/table/resolve.ts
- **Committed in:** 16938ec

---

**Total deviations:** 2 auto-fixed (2 bugs, both comments)
**Impact on plan:** None on the code that runs.

## Issues Encountered
None.

## User Setup Required
None.

## Next Phase Readiness
- A 0.2 m build no longer starts, so every `BALL_RADIUS_M === V1_BALL_RADIUS_M` branch left in `src/harness` and `src/sandbox` can never run. 08-15 removes those in the harness. `src/sandbox/skill-shot-e2e.test.ts` line 363 has one too, and that file is **not in 08-15's task 1 list**, although its grep over `src` would find it.
- The replay scenarios now run without the hidden step. Nothing runs them until 08-15 aims them at the shipped table.
- Two comments still give "the game would stop replaying v1.0 bit for bit" as the reason to keep a stored speed as a division (`constants.ts` for the plunger, `tuning.ts` for the nudge). The rule holds, because `v1-speeds.test.ts` checks the exact values; the reason is out of date.
- Nothing is pushed.

## Self-Check: PASSED

All nine files and both commits exist, and every acceptance criterion of both tasks holds.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*
