---
phase: 09-new-targets
plan: 25
subsystem: testing
tags: [play-session, approval, replays, recordings, recorder, review-ledger]

requires:
  - phase: 09-new-targets (09-24)
    provides: "The build for session 2 on 6e9b56c, and the ledger of review round 1"
  - phase: 09-new-targets (09-22)
    provides: "The full-table game of seed 287 and the recording set v1.1-targets"
provides:
  - "The user's approval of the full table at 60 and at 144 Hz"
  - "Seven recordings and approved-table.jsonl of the full table in src/harness/recordings/v1.1-targets, closed"
  - "replay-targets.test.ts, which compares play with them bit for bit in every unit run"
  - "A ledger in which every item is fixed, rejected with a reason, decided by the user, or has a phase"
affects: [automatic review of phase 9, Phase 10, Phase 11, Phase 12]

# chars/4 over the changed lines of the 13 commits. 355,468 of it are the eight recorded files.
actuals:
  tokens: 375132
  tasks: 3
  commits: 13
plan_head_before: c7d6e8e8361bbbc112954378fe2dff42336b955e
plan_head_after: 6dc6b67ea2d8632a02e93cb548a8cf36ffc24aa8

tech-stack:
  added: []
  patterns:
    - "A recording names the commit it was made on, and the recorder refuses a tree with changes that decide it"
    - "A set of recordings names its table; a phase that adds a part first gives the set a list of its own"

key-files:
  created:
    - src/harness/replay-targets.test.ts
    - src/harness/recordings/v1.1-targets/game.txt
    - src/harness/recordings/v1.1-targets/flipper-loop.txt
    - src/harness/recordings/v1.1-targets/plunger-steps.txt
    - src/harness/recordings/v1.1-targets/nudge.txt
    - src/harness/recordings/v1.1-targets/sling-threshold.txt
    - src/harness/recordings/v1.1-targets/soak-cases.txt
    - src/harness/recordings/v1.1-targets/full-table.txt
    - src/harness/recordings/v1.1-targets/approved-table.jsonl
    - .planning/phases/09-new-targets/09-REVIEW.md
    - .planning/phases/09-new-targets/09-REVIEW-ROUND2.md
  modified:
    - src/harness/replays.record.ts
    - src/harness/replay-record.ts
    - src/harness/replay-record.test.ts
    - src/harness/compose-game.test.ts
    - src/harness/drain-bot-a.gate.test.ts
    - src/harness/drain-bot-b.gate.test.ts
    - src/harness/bank-down-bot-a.gate.test.ts
    - src/harness/bank-down-bot-b.gate.test.ts
    - src/harness/saucer-gate.ts
    - src/render/save-post.test.ts
    - src/render/lamps.test.ts
    - scripts/check.mjs
    - .planning/phases/09-new-targets/play-session.mjs
    - .planning/phases/09-new-targets/09-MEASUREMENTS.md
    - .planning/phases/09-new-targets/09-REVIEW-LEDGER.md
    - .planning/phases/09-new-targets/09-CONTEXT.md
    - .planning/phases/09-new-targets/09-UI-SPEC.md
    - .planning/phases/09-new-targets/look/LOOK.md

key-decisions:
  - "User decision, session 2, 2026-12-24: the full table is approved at 60 and at 144 Hz, and the five look fixes stay (approved 60 and 144, look ok)"
  - "The approved full table is on record in recordings/v1.1-targets; a later difference is explained, never recorded over, and no set is open any more"
  - "R2-IN-01, a slow pass that decides who gets the turns that are left, goes to Phase 11, because no rule may change after session 2"

patterns-established:
  - "Before a new element goes into TABLE_SPEC, the set v1.1-targets needs a frozen list, as V11_TABLE_SPEC is for v1.1"

# Copied from the plan's requirements field.
requirements-completed: [TARG-01, TARG-02, SCOOP-01, SPIN-01, SPIN-02, ORB-01, COMBO-01, COMBO-02]

coverage:
  - id: D1
    description: "The user has played the closing build at 60 and 144 Hz and approved it, look fixes included"
    verification:
      - kind: manual_procedural
        ref: "09-MEASUREMENTS.md, Session 2: Final verdict: approved at 60 and 144 Hz, \"approved 60 and 144, look ok\""
        status: pass
    human_judgment: true
    rationale: "Feel, sound and look are judged by playing. The user did so in this plan"
  - id: D2
    description: "The approved full table is recorded, and every later change is compared with it"
    verification:
      - kind: integration
        ref: "src/harness/replay-targets.test.ts (20 tests, 17 replays, 43,237 rows, 32 elements, 65 values)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The v1.1 recordings are the files of before the phase, and both sets are closed"
    verification:
      - kind: unit
        ref: "src/harness/replay-record.test.ts#none is open: what is stored was approved by the user"
        status: pass
      - kind: other
        ref: "checksums of the ten files against 8e5cced: the same"
        status: pass
    human_judgment: false
  - id: D4
    description: "The recorder cannot leave part of a set or record a changed tree"
    verification:
      - kind: other
        ref: "recorder runs before and after, tables below"
        status: pass
    human_judgment: false
  - id: D5
    description: "Every check passes on the last commit that touches source"
    verification:
      - kind: other
        ref: "npm run check -- --build --sizes on 61ce9a1 (exit 0, ten checks)"
        status: pass
    human_judgment: false

duration: 55min
completed: 2026-12-25
status: complete
---

# Phase 9 Plan 25: Approved and on Record Summary

**The user approved the full table at 60 and 144 Hz: "approved 60 and 144, look ok". It is on record in seven replays with the table's data, a test compares every later change with them bit for bit, and no review finding is without an owner.**

## Performance

- **Duration:** about 55 min from the first commit on, the time the user played included
- **Started:** 2026-12-24T22:38Z (first commit)
- **Completed:** 2026-12-24T23:33Z
- **Tasks:** 3, and the six notes of review round 2

## Task Commits

**Task 1**
1. `087f5a8` (docs) start point for the automatic review
2. `8912fea` (docs) the last play session, with before and after
3. `d969553` (docs) 144 Hz is played on the user's 240 Hz screen

**Task 2**
4. `da4cfd0` (docs) record play session 2

**Review round 2**
5. `9b07350` (docs) the review itself
6. `50b215c` (fix) R2-IN-04
7. `5b3a8e7` (fix) R2-IN-05
8. `9d0b616` (test) R2-IN-02
9. `9bca801` (test) R2-IN-03
10. `9676633` (test) R2-IN-06
11. `2f7602f` (docs) correction in 09-MEASUREMENTS.md. **The recordings were made on this commit**

**Task 3**
12. `61ce9a1` (test) record the approved full table. **The last commit that touches source**
13. `6dc6b67` (docs) close every open item of the phase

## Session 2

Played commit `d969553`, whose game is that of `6e9b56c`. Both rates are named in the reply, all five look fixes stay, and nothing is waived. The user was asked twelve things. What the user did not mention is recorded as "not commented", not as an answer.

The game has not changed since: `src/game`, `src/render`, `src/table`, `src/ui`, `src/audio`, `src/physics` and `src/sandbox` differ from `6e9b56c` in test files only, and the build of the last check has the same script name as the played one, `index-BvVotPyO.js`.

## What became of round 2

| Id | Result | Proof before | Proof after |
|---|---|---|---|
| R2-IN-01 | Deferred to Phase 11 | The reviewer's test fails today: a pass at 0.5 m/s gives the new ball 8 turns of 100 points 30 steps after the first pass, 2 after 150, 1 after 200. Test taken out again | |
| R2-IN-02 | Fixed | With `onRelease` alone optional `compose-game.test.ts` says nothing. `tsc` failed all the same, by chance, in `skill-shot-e2e.test.ts` | Each hook made optional alone fails `tsc` at its own line |
| R2-IN-03 | Fixed | All sixteen numbers (`trapped`, `gaveUp`, eight gates, 3,200 balls) are 0 | A pocket on the table: 27 and 17 trapped, both drain bot gates fail. 30 s in place of 240 s: 35 to 44 balls that did not end, all eight gates fail |
| R2-IN-04 | Fixed | The reviewer's command: exit 0, one file | Exit 1, names the seven others. A strange file fails too |
| R2-IN-05 | Fixed | With `SLING_POINTS` at 11 the recorder wrote that value and ended with exit 0 | Exit 1 for a real edit in `tuning.ts`, for `package.json`, `tsconfig.json`, `vitest.record.config.ts` and a new file in `src`. A changed `.planning/config.json` does not matter |
| R2-IN-06 | Fixed | Without the condition both tests fail at 0.09 m, and all 111 pass at 0.12 m | 111 of 111 at 0.12 m; at 0.09 m the two are left out |

The header takes the new key `commit=` without a change to the v1.1 set or its test, and a kept file may name another commit.

The reviewer's remark on the text for the user is right. A serve comes before the plate rests not only after a skipped bonus count, but also after a tilt (120 steps), with an empty count (60) and with a count of one or two rows (168 and 216); the plate turns for up to 256. 09-MEASUREMENTS.md has a dated correction.

## What is on record

Made once on `2f7602f`, unfiltered, after two trial runs outside the repo. The second real run kept all eight. The files are the same as those of the trial.

| File | Rows | Against v1.1 |
|---|---|---|
| `game` | 4,800 | the same up to row 1,351, where the ball meets the new guide (160) |
| `flipper-loop` | 300 | the same |
| `plunger-steps` | 972 | the same |
| `nudge` | 120 | from row 5 on, by less than 0.000001 m at first: the targets change the order in which the engine solves contacts (09-RESEARCH.md) |
| `sling-threshold` | 3 | the same |
| `soak-cases` | 40 | differs in the cases without CCD on the table, from row 35 on |
| `full-table` | 8,206 | new |
| `approved-table.jsonl` | 32 elements, 65 values | the 24 and 41 of v1.1, unchanged, and 160, 720, 721, 722, 730, 740, 741, 750 |

`full-table` holds 4 drops, 1 clear, 1 raise, 1 sweep, 7 unlit and 8 lit turns, 3 left and 1 right orbit, 3 catches, 3 ejects, 2 saves and 1 tilt with a held ball, over three balls to the end of the game.

## Verification Results

| Check | Result |
|---|---|
| `npm run check -- --build --sizes` on `61ce9a1`, nothing beside it | exit 0, all ten checks, with `replay-targets/replays` (17 replays, 43,237 rows) and `replay-targets/table` (32, 65) |
| Second verify command of task 3 | `v1.1 10 files, v1.1-targets 8 files, changed none, edited in history none`, exit 0 |
| The ten files of v1.1 against commit `8e5cced` | the same checksums |
| `REPLAY_SET` = `v1.1`, `v1.1-targets`, empty | exit 1 each, "Open sets: none" |

**The comparison can fail.** In copies: the last digit of one cell gives "full-table at 60 Hz differs from its recording at row 5000", "y: recorded 1.383297985640952, now 1.383297985640951", and the same at 120 and 144 Hz. A changed rule value, a missing file, and `scenario.run` without the set's table fail as well.

**What the new test costs.** 5 s of work alone, 24 s spread over the workers under load. The unit suite took 90.3 and 83.3 s without it and 89.3 and 85.2 s with it, so nothing that can be told from the noise. The slowest case takes 1.0 s alone and 3.3 s in the full suite; its limit is 30 s.

## After this plan: the automatic review

The rule from 09-25-PLAN.md, word for word:

> **Owner of what the automatic review finds: the session that runs `/gsd-execute-phase 9`.** Before it marks the phase complete, it gives every row in `09-REVIEW-DISPOSITION.md` one of three ends: `fixed`, `skipped` with a reason, or `deferred` to Phase 10, 11 or 12 by number. It may fix `replay-targets.test.ts`. A finding against the table, a rule, a speed, the look, a sound or a recording is not fixed at that point: it goes to a later phase, or to the user at a `blocking-human` stop if it hurts play today. The rows of round 1 stay in `09-REVIEW-LEDGER.md`, which that review does not write.

It starts at `087f5a8`, the last commit of `09-REVIEW.md`. That page was left as it was, because a new commit of it would move the start point past the fixes of round 2. So it still says that two questions wait for session 2; the ledger has the answer.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

**1. Review round 2 was settled before the recording**, as the orchestrator asked. It is not in the plan, and its files (`compose-game.test.ts`, the bot gates, `replays.record.ts`) are not in `files_modified`.

**2. The activity name is `replay-targets/replays` and `replay-targets/table`** instead of `replay-targets` alone, so that the check notices when one of the two is missing.

**3. One test more than planned:** "the replays play just the approved elements, in the stored order". Without it a new part in `TABLE_SPEC` would change the replays with no hint why.

**4. `09-CONTEXT.md` (D-10) and `09-UI-SPEC.md` (two places)** said that the user is asked at session 2. They now say what happened there.

**5. ROADMAP.md does not have the items for Phases 10 and 11 in its planning notes**, because plans of this phase may write there only through the handlers. They are in the ledger.

**Commits on `master`**, as the brief for this phase says. Nothing was pushed, no package was added.

## Issues Encountered

- My first pocket for the control of R2-IN-03 caught no ball, and both gates passed. A flatter and wider one further down did, and then they failed.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- **The orchestrator:** the automatic review, then the verification of the phase goal. This plan did not mark the phase complete.
- **Phase 10:** before the first new element in `TABLE_SPEC`, give `v1.1-targets` a list of its own. Rules that pay points change the score column of both replay tests; they need a switch as `targetRules` is one, or an explained difference.
- **Phase 11:** the ledger row "Whose turns a turning plate pays", with the failing test and the fix.
- **A next set of recordings:** add it open to `RECORDING_SETS`, record from a tree without changes, and close it in the commit that stores it.

## Self-Check: PASSED

- Found: all 29 files of `key-files`
- Found in history: every commit named here
