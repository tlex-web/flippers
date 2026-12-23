---
phase: 08-smaller-ball-table-refit
plan: 15
subsystem: testing
tags: [clean-up, harness, replays, recorder, failing-controls]

requires:
  - phase: 08-14
    provides: one lower table, and a size limit of 0.12 m that makes every 0.2 m branch dead
  - phase: 08-10
    provides: the 61-step launch, and ball search on the frozen v1.0 lower table
provides:
  - "Probes with no special case for a 0.2 m table; the trap limit of 6 of 150 holds at every size"
  - "Nine replay scenarios that fit the shipped table"
  - "V11_META, and a recorder that writes only to src/harness/recordings/v1.1"
affects: [08-16 review round, 08-18 v1.1 recordings]

# chars/4 over the diff of the three task commits
actuals:
  tokens: 10067
  tasks: 2
  commits: 3
plan_head_before: b33ba566e97ca860ec793ea98266bf763382b36a
plan_head_after: 23f7246548c95a83c27d0bdb5c6f771abc85e2f5

tech-stack:
  added: []
  patterns:
    - "A trial run of the recorder goes to REPLAY_TRIAL_FOLDER, which must lie outside the repo"

key-files:
  created: []
  modified:
    - src/harness/table-gaps.test.ts
    - src/harness/trap-sweep.test.ts
    - src/harness/pads.test.ts
    - src/harness/root-shot.test.ts
    - src/harness/flipper-tunnel.gate.test.ts
    - src/harness/replay-scenarios.ts
    - src/harness/scripted-game.ts
    - src/harness/replay-record.ts
    - src/harness/replays.record.ts
    - src/sandbox/skill-shot-e2e.test.ts
    - src/sandbox/game.determinism.test.ts
    - src/sandbox/presentation.determinism.test.ts
    - src/game/ball-search.table.test.ts
    - src/game/tuning.ts
    - src/physics/constants.ts

key-decisions:
  - "The trap sweep has no exception left: at most 6 of 150 balls per run may stay in play at every size the file runs at"
  - "The FLIP-04 gate runs two balls, the proof box's 0.2 m and the one that ships; 0.12 and 0.09 m are no longer soaked against the bats"
  - "The scripted game holds its first launch for 61 steps, so its fingerprint is new; with 62 steps it is still the one of 08-14"
  - "The recorder accepts a trial folder only outside the whole repo, not just outside src"

patterns-established: []

# Copied from the plan's requirements field. Both stay open until the later plans that share them are done.
requirements-completed: [BALL-03, BALL-05]

coverage:
  - id: D1
    description: "The probes judge the shipped table and the other two sizes with no 0.2 m case, and every failing control still fails with the numbers of 08-13"
    requirement: "BALL-05"
    verification:
      - kind: other
        ref: "npm run check -- --build --sizes on 534195e"
        status: pass
      - kind: unit
        ref: "src/harness/root-shot-v1.test.ts#v1.0's lower table, slings, ball and feel clear exactly 10 of 142 root flips, with no own-sling failure"
        status: pass
      - kind: unit
        ref: "src/harness/trap-sweep.test.ts#holds more than 6 of 150 balls for every seed, beside the hinges"
        status: pass
    human_judgment: false
  - id: D2
    description: "All nine replay scenarios run on today's code, give the same rows at all their render rates, and show what they are named for"
    verification:
      - kind: other
        ref: "REPLAY_TRIAL_FOLDER=<folder outside the repo> npm run record:replays"
        status: pass
    human_judgment: false
  - id: D3
    description: "The recorder writes a v1.1 set, keeps what exists, and refuses another ball size or a folder in the repo"
    verification:
      - kind: other
        ref: "two trial recordings and seven refused ones, see Recorder trial"
        status: pass
    human_judgment: false

duration: 17min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 15: Harness on the Shipped Table Summary

**The probes and all nine replay scenarios now describe the 0.10 m table, and the recorder for the v1.1 set has been tried outside the repo**

## Performance

- **Duration:** 17 min
- **Started:** 2026-12-23T18:23Z
- **Completed:** 2026-12-23T18:40Z
- **Tasks:** 2
- **Files modified:** 15

## Accomplishments
- No test compares `BALL_RADIUS_M` with `V1_BALL_RADIUS_M` any more. The known hinge pockets, the unjudged counts and the separate liveness floor of 17 are gone.
- `ball-search` plays v1.0's lower table with a 0.2 m ball. Before, it stopped with "no ball searches".
- `sling-threshold` strikes the middle of the face it finds on the table. It fails unless one hit scores and one does not.
- `npm run record:replays` writes the v1.1 set. Nothing is recorded in the repo yet; that is 08-18's step, after the user's approval.

## Failing controls

At 0.10 m, against the column "shipped" in 08-MEASUREMENTS.md:

| Control | Expected | Now |
|---|---|---|
| Pre-trim sling (`root-shot`) | 12 | 12 |
| Walled-off inlane (`root-shot`), kept flips per bat | 0, 0 | 0, 0 |
| v1.0 hinge (`table-gaps`), pocket held by | 23.4° | 23.4° (18.3° and 26.8° at 0.12 and 0.09 m, as before) |
| v1.0 hinge (`trap-sweep`), stuck of 150 | 40, 31, 26 | 40, 31, 26 |
| Frozen v1.0 baseline (`root-shot-v1`) | 10 of 142 | 10 of 142 |

Sorted, the `[activity]` lines of the full check equal those of 08-14 except for two things. The two FLIP-04 lines at 0.12 and 0.09 m are gone, and the four `ball-search` lines now say `ball=0.2`.

## Replay scenarios

All nine give the same rows at every rate they run at.

| Scenario | Shows |
|---|---|
| game | 4,800 steps, all four game states, 24,000 points |
| ball-search | tilt, one search and the next serve, on both sides |
| sling-threshold | just below 0.005: no points; at 0.005 and just above: 500 points and a kick |
| soak-cases | the three red controls fail in 3 of 4, 32 of 32 and 4 of 4 cases |
| the other five | the same rows as before this plan |

With the strike point set back to (0.911, 3.973), `sling-threshold` stops with "no hit that scores". I swapped it in memory only, so there was nothing to undo.

The impulses are now taken from `SLING_MIN_IMPULSE`. The old 0.02 is four times the threshold of a 0.10 m ball, so with it every hit would have scored.

## Recorder trial

| Run | Result |
|---|---|
| Into an empty folder outside the repo | 9 files, exit 0 |
| The same again | all 9 kept, checksums unchanged |
| Into `recordings/v1.1`, `recordings/v1.0`, `dist`, a blank value, an upper-case path into `src`, a path with `..` into `src` | refused, exit 1, each time |
| With a 0.12 m ball | "refusing to record v1.1 play: ballRadius is 0.12, v1.1 has 0.1" |

`src/harness/recordings/v1.1` does not exist. The nine v1.0 files are tracked and no commit ever changed one.

## Fingerprints

Hashed with the script of 08-14.

| | 08-14 | Now |
|---|---|---|
| Resolved table | `fbcf1e35...` | `fbcf1e35...` |
| Scripted game, first launch held for 62 steps | `ca52ff7d...` | `ca52ff7d...` |
| Scripted game as it is now, 61 steps | - | `10f95a03...` |

The 62-step hashes also match at 120 and 144 Hz, and at 0.12 and 0.09 m. So the game plays as before, and only the script changed.

## Checks

| Check | Result |
|---|---|
| `npm run check -- --build --sizes`: before commit 1, on commit 1, and on the tree of commit 3 | 10 of 10 checks exit 0, three times |
| `src/harness` and `game.determinism.test.ts` | 160 passed, none skipped |
| Unit suite | 1,708 tests, as before |

## Task Commits

1. **Task 1: The probes lose their 0.2 m cases** - `534195e` (test)
2. **Task 2: The scenarios fit the shipped table** - `85babef` (test)
3. **Task 2: The recorder for v1.1** - `23f7246` (test)

## Files Created/Modified
- `src/harness/table-gaps.test.ts`, `trap-sweep.test.ts`, `pads.test.ts`, `root-shot.test.ts` - no 0.2 m case
- `src/harness/flipper-tunnel.gate.test.ts` - two balls instead of four
- `src/harness/replay-scenarios.ts`, `scripted-game.ts` - scenarios for the shipped table
- `src/harness/replay-record.ts`, `replays.record.ts` - `V11_META` and the recorder
- `src/game/ball-search.table.test.ts` - reports the ball it plays
- `src/sandbox/skill-shot-e2e.test.ts` - the lane order is judged at every size
- `src/sandbox/game.determinism.test.ts`, `presentation.determinism.test.ts`, `src/game/tuning.ts`, `src/physics/constants.ts` - comments only

`src/game/v1-speeds.test.ts` is on the plan's list and did not change. 08-12 retuned no speed, so it has no case to remove.

## Decisions Made
- A trial folder is refused anywhere in the repo. The plan asked only for `src`.
- FLIP-04 at two balls is the plan's choice. It means that a build at 0.12 or 0.09 m has no soak of its own against the bats. `flipper-tunnel.test.ts` still covers those sizes in the unit suite.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A dead 0.2 m branch in a file the plan does not list**
- **Found during:** Task 1, handed over by 08-14
- **Issue:** `skill-shot-e2e.test.ts` returned early for the 0.2 m ball, which can no longer be built.
- **Fix:** Removed the branch and corrected its comment.
- **Committed in:** 534195e

**2. [Rule 1 - Bug] `ball-search` reported the wrong ball**
- **Found during:** Task 1, handed over
- **Issue:** Its `[activity]` lines said `ball=0.1`, but the cases play a 0.2 m ball.
- **Fix:** World and report now take the radius from one constant.
- **Files modified:** src/game/ball-search.table.test.ts
- **Committed in:** 534195e

**3. [Rule 1 - Bug] Two comments with a reason that no longer holds**
- **Found during:** Task 1, handed over
- **Issue:** `constants.ts` and `tuning.ts` said that a rounded speed would stop the game replaying v1.0.
- **Fix:** They now name `v1-speeds.test.ts`, which checks the exact values. No value changed.
- **Committed in:** 534195e

**4. [Rule 1 - Bug] The planned strike point alone would not have proved the threshold**
- **Found during:** Task 2
- **Issue:** The three stored impulses sit at 0.02, the threshold of the 0.2 m ball. For the 0.10 m ball it is 0.005, so all three would score and the new check would fail.
- **Fix:** The impulses are `SLING_MIN_IMPULSE` and the doubles next to it.
- **Files modified:** src/harness/replay-scenarios.ts
- **Committed in:** 85babef

**5. [Rule 1 - Bug] Two comments still named the 62-step hold**
- **Found during:** Task 2
- **Fix:** `game.determinism.test.ts` says 61, and `presentation.determinism.test.ts` no longer says that the two scripts differ.
- **Committed in:** 85babef

---

**Total deviations:** 5 auto-fixed (5 bugs, 3 of them handed over)
**Impact on plan:** Six files outside the plan's list. No game code changed except two comments.

## Issues Encountered
One of my refusal tests had one `..` too many, so its path pointed to `C:/Users/projects-source`, outside the repo. Windows refused to create it and nothing was written. With the right path the recorder refuses it.

## User Setup Required
None.

## Next Phase Readiness
- 08-18 can record with `npm run record:replays` after the user's approval. It still has to write `replay-v11.test.ts`; until then no ordinary test run plays the nine scenarios.
- The recorder cannot see a change to the game. It has to run on a clean checkout of the approved table.
- The header of every recording says `ballRadius=0.1`, the ball of the table. `ball-search` and the proof-box runs play a 0.2 m ball all the same.
- Nothing is pushed.

## Self-Check: PASSED

All 15 files and the three commits exist, and every acceptance criterion of both tasks holds.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*
