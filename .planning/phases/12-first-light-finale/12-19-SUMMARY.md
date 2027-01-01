---
phase: 12-first-light-finale
plan: 19
subsystem: testing
tags: [first-light, replay, recording-set, approval, ledger, backlog]

requires:
  - phase: 12-first-light-finale (12-13)
    provides: "The game of seed 370, and the open set v1.1-first-light"
  - phase: 12-first-light-finale (12-18)
    provides: "The user's approval, and the approved build 655a04c"
provides:
  - "The closed recording set v1.1-first-light: one whole game with First Light, 32 elements and 92 values"
  - "replay-first-light.test.ts, which compares that game bit for bit at 60, 120 and 144 Hz"
  - "A ledger without an open row, the backlog of v1.1 by name, and the owner of the automatic review"
affects: [close of v1.1, every later change of rules, table or physics]

# chars/4 over the diff, the documents and sources that were read and the output of the runs. An
# estimate and not counted file by file, so there is no `basis`. 758,900 of it are the two recorded
# files.
actuals:
  tokens: 850000
  tasks: 2
  commits: 2
plan_head_before: 7d881a8efa8eb27e355c4738746d5702227a549c
plan_head_after: 49855db8468231cf250896e56af45918719dc772

tech-stack:
  added: []
  patterns:
    - "Counts that the rows of a recording do not hold are asked of a game that is first compared with the recording"

key-files:
  created:
    - src/harness/replay-first-light.test.ts
    - src/harness/recordings/v1.1-first-light/first-light-game.txt
    - src/harness/recordings/v1.1-first-light/approved-table.jsonl
  modified:
    - src/harness/replay-record.ts
    - src/harness/replay-record.test.ts
    - src/table/spec.ts
    - scripts/check.mjs
    - .planning/phases/12-first-light-finale/12-REVIEW-LEDGER.md
    - .planning/phases/12-first-light-finale/12-MEASUREMENTS.md
    - .planning/REQUIREMENTS.md

key-decisions:
  - "The set v1.1-first-light is recorded and closed; no recording set is open any more"

patterns-established: []

requirements-completed: [FINAL-01]

coverage:
  - id: D1
    description: "The approved game with First Light is compared bit for bit at 60, 120 and 144 Hz, and a changed digit or a jackpot with another value is named by row and column"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/harness/replay-first-light.test.ts#first-light-game at 60 Hz, at 120 Hz and at 144 Hz"
        status: pass
      - kind: integration
        ref: "src/harness/replay-first-light.test.ts#control: one jackpot of First Light with another value is found, by row and column"
        status: pass
    human_judgment: false
  - id: D2
    description: "The recorded game has the start, jackpots of all four main shots, two saved balls, the end on time and a mission started afterwards"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/harness/replay-first-light.test.ts#the approved game has the parts that D-37 asks for: the start, jackpots, a saved ball, the end on time and a mission after it"
        status: pass
    human_judgment: false
  - id: D3
    description: "All five sets are refused by the recorder, and no older recording was changed"
    verification:
      - kind: unit
        ref: "src/harness/replay-record.test.ts#all five are refused by name, and none is open"
        status: pass
      - kind: other
        ref: "third command of task 1 in 12-19-PLAN.md"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every row of the ledger is fixed, decided by the user, or stands in the backlog of v1.1 by name, and the automatic review has an owner"
    verification:
      - kind: other
        ref: "second command of task 2 in 12-19-PLAN.md"
        status: pass
    human_judgment: true
    rationale: "The command finds a row that says open. Whether each end is right needs a reader"

duration: 150min
completed: 2027-01-01
status: complete
---

# Phase 12 Plan 19: The Recording of First Light Summary

**The approved game with First Light was recorded once (seed 370, 23,507 rows, 16 jackpots at all four main shots). A test compares it bit for bit at three frame rates, and nothing of the phase is open without a name**

## Performance

- **Duration:** about 150 min, most of it the full check and waiting for a calmer computer. A gap of about 17 hours between two of its passes is not in it
- **Started:** 2026-12-31T17:07:56Z
- **Completed:** 2027-01-01T12:55Z
- **Tasks:** 2
- **Files:** 3 created, 7 modified

## Accomplishments

- The game that the user approved is guarded. Any later change of a rule, a value, the table or the physics that reaches this game fails and names step and column.
- All five recording sets are closed. The files of the four older ones have the same checksums as before.
- FINAL-01 is complete.

## The approval behind it

`Final verdict: approved at 60 and 144 Hz, "defaults approved, look ok"`
`Approved build: 655a04c, "No second look needed (Recommended)"`

Checked by command before the recorder ran. The files outside of `.planning` were the same in `655a04c` and in `7d881a8`, the commit that was recorded.

The user also said "No stutter". That is an impression. No frame limit was shown to be kept, and the recording says nothing about it.

## The recording

Made once with `REPLAY_SET=v1.1-first-light npm run record:replays` on Node v26.15.1, the version of the older sets.

| Part | Count | Part | Count |
|---|---|---|---|
| Dawnwarden reached by its own play | 1 | Saved balls that started by themselves | 2 |
| Second ball launched by the key | 1 | First Lights that ended on time | 1 |
| First Lights | 1 | Missions started after it | 1 |
| Jackpots, left orbit | 1 | Games over | 1 |
| Jackpots, right orbit | 2 | Two jackpots on one step | 0 |
| Jackpots, targets | 3 | Missions completed at the raised value | 0 |
| Jackpots, saucer | 10 | Lock lit during First Light | 0 |

- 23,507 rows, equal at 60, 120 and 144 Hz. Final score 2,958,000, of which 1,200,000 are the 16 jackpots.
- The counts are those that 12-13 had found, and both files have the size of its trial: 3,018,563 and 16,868 bytes.
- `approved-table.jsonl` has 32 elements and 92 values. Beside those of `v1.1-multiball` it has the five new values of the finale, and no older part differs.
- The second run said `kept first-light-game, the same as a fresh run` and `kept approved-table, the same as today's`, and the checksums stayed. Now that the set is closed the recorder refuses it: `the set "v1.1-first-light" is closed, nothing is written there any more. Open sets: none`.

**Control with one changed digit.** In a copy, `vx0` in row 18000 was changed from `-6.378270214825532` to `-6.378270214825531`. A copy of the test failed at all three rates:

```
first-light-game at 60 Hz differs from its recording at row 18000 (recorded step, counted from 0):
  vx0: recorded -6.378270214825531, now -6.378270214825532
```

Both copies are deleted, and the recorded files have the same checksums as before.

**A second control stays in the test.** When the last of the 16 jackpots pays 40,000, the comparison names row 21481 and `score`, 2,204,500 against 2,169,500.

**What the recording cannot show** stands at the top of the test: the three zeros of the table, a tilt, a second First Light, a last chance, a mission that runs out of time, a save that ends a little too early, what `main.ts` passes on, and what is drawn and heard.

## Task Commits

1. **Task 1: The approved game (tracer)** - `1b7367f` (test)
2. **Task 2: What was open** - `49855db` (docs)

**Tracer gate:** the second verify command of task 1 was run again after the commit and passed, before task 2 began.

## Decisions Made

None beyond the plan.

## Deviations from Plan

**1. `src/table/spec.ts` is changed, and the plan does not list it**
- One comment, handed to this plan by the ledger (R1-IN-03). It went in with the commit of the recording, after the recorder had run.

**2. The full check ran in parts**
- `gate.mjs --sizes` stands for `npm run check -- --build --sizes`. It ran on `1b7367f`, the last commit with code. The commits after it change documents only.

**3. The row "Phase 10 rows" of the backlog is five rows now**
- The plan asks for a name and one sentence for each. The row only pointed to the ledger of Phase 10.

**Total deviations:** 3
**Impact on plan:** None on scope.

## Issues Encountered

**The full check needed three passes.** In the first, `test-2of8` to `test-5of8` failed (8 tests, 1 test and one setup, 8 tests, 1 test), in the second the same four (5 tests, one setup, 2 tests, 1 test). The errors that Vitest printed were all time limits, and no assertion failed. One of the tests was the new control in `replay-first-light.test.ts`: 143 s instead of about 5 s, with a limit of 60 s. An Android build and an emulator of another session used most of the processor and the memory at that time. Claude Code stopped the first pass because memory was short, and my own guard stopped the second at 0.9 GB. The third pass, on 2027-01-01 with the build gone, ran those four parts in 103, 17, 27 and 27 s and then all that was missing. No limit was moved and no code was changed between the passes.

## Verification

- Verdict line: exit 0. Types and tests: `types 0, tests 0`, 124 tests in 3 files, before the commit and after it.
- The five sets: `v1.1/ 10 files, v1.1-targets/ 8 files, v1.1-missions/ 2 files, v1.1-multiball/ 2 files, v1.1-first-light/ 2 files, changed none, edited in history none`, exit 0. The four older replay tests have no change.
- **Full check with build and sizes:** `1b7367f (code 08629a3e20): ALL PASSED (sizes too)`, 126 test files with 5,416 tests and 47 soak files with 48 tests, types, lint, format, build, development server and the three ball sizes. It took three passes, see "Issues Encountered".
- **The new reports were asked for and came.** They are in the list `test` of `check.mjs`, by whose rules the result was judged: `[activity] replay-first-light/replays ball=0.1: replays=3 rows=70521` and `[activity] replay-first-light/table ball=0.1: elements=32 values=92`. With these two lines taken out, the same rules say `no [activity] line from replay-first-light/replays` and `no [activity] line from replay-first-light/table`.
- The older sets in that check: 42,110, 43,237, 23,283 and 38,118 rows, equal.
- The built script is `index-BUf_P49v.js`, the name that the approved build has in 12-MEASUREMENTS.md. Vite makes the name from the content.
- Second command of task 2: exit 0, `ledger checked`.
- `git status -sb`: ahead of `origin/master`. Nothing was pushed.

## Known Stubs

None.

## After this plan: the automatic review

It is the second and last round.

**Owner of what the automatic review finds: the session that runs `/gsd-execute-phase 12`.** Before that session marks the phase complete, it gives every row in 12-REVIEW-DISPOSITION.md one of three ends: `fixed`, `skipped` with a reason, or `deferred` to the backlog of v1.1 by name. It may fix tests, tools and comments. A finding against a rule, a value, the look, a sound or a recording is not fixed at that point, because the approved game is recorded: it goes to the backlog, or to the user at a `blocking-human` stop if it hurts play today. Fixes are not reviewed in a third round.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **It belongs to the close of v1.1 and not to this phase:** the final check that the names of table, modes, missions and ranks are not used by another pinball game. It is in the backlog as "Names before release".
- The backlog of v1.1 in `12-REVIEW-LEDGER.md` has 14 rows. None has a later phase in v1.1.
- `play-session.mjs` puts two changes into a copy that are in `src` since 12-18, so it should stop on this HEAD. It was not run and not repaired, because the play session is over.
- The recordings hold for Node 26.15.1. When all sets differ at once after an update of Node, read the note at `RECORDING_SETS` first.

---
*Phase: 12-first-light-finale*
*Completed: 2027-01-01*

## Self-Check: PASSED

The files and both commits exist, all verify commands of both tasks exit 0, and the coverage block has no error (4 parts: 3 covered by passing checks, 1 needs a reader).
