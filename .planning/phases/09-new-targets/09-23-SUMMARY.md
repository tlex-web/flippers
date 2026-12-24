---
phase: 09-new-targets
plan: 23
subsystem: testing
tags: [code-review, controls, soak, recorder, spinner]

requires:
  - phase: 09-new-targets (09-22)
    provides: "The finished code of the phase, commit 8c70267, and the list of ten controls run before"
provides:
  - "09-REVIEW-ROUND1.md: 117 files read, 17 findings with ids R1-, each with file, line, reason and proposed fix"
  - "Section Controls: all ten failing controls run again, all fail for the reason they name"
  - "Section Known before: which findings the SUMMARY files of 09-01 to 09-22 already told"
affects: [09-24 review ledger and fixes, 09-25 recording and last play session, Phase 10, Phase 11]

# chars/4 over the changed lines of the five commits
actuals:
  tokens: 6875
  tasks: 3
  commits: 5
plan_head_before: 8c7026705ea76431de583a4c8b114f96ab0f9c65
plan_head_after: 3ad2ecac566de63523823e79a6275b0bdbb41292

tech-stack:
  added: []
  patterns:
    - "A review checks a chosen seed by playing the whole range it was chosen from"

key-files:
  created:
    - .planning/phases/09-new-targets/09-REVIEW-ROUND1.md
  modified: []

key-decisions:
  - "Round 1 has no critical finding, one warning and 16 notes; three of them are for the user, because they change points or look"

patterns-established: []

# The requirements of the phase stay open until its last plan.
requirements-completed: []

coverage:
  - id: D1
    description: "Every changed file of the phase is named as read"
    verification:
      - kind: other
        ref: "the last verify command of the plan: exit 0, no line \"not read\""
        status: pass
    human_judgment: false
  - id: D2
    description: "The ten failing controls fail again, each for the reason it names"
    verification:
      - kind: integration
        ref: "09-REVIEW-ROUND1.md, section Controls"
        status: pass
    human_judgment: false
  - id: D3
    description: "The review changed no source file"
    verification:
      - kind: other
        ref: "git status --porcelain -- src scripts: empty; git diff 8c70267..HEAD touches only .planning"
        status: pass
    human_judgment: false
  - id: D4
    description: "Bolt on the plunger after a save, and a hit that does not count: how both shall be"
    verification: []
    human_judgment: true
    rationale: "One changes points, the other the look. The user decides"

duration: 26min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 23: Code Review, Round 1 Summary

**117 files read in three groups by agents that wrote none of them: no critical finding, one warning (turns of a lost ball's spin can pay for the next ball), 16 notes. All ten failing controls still fail, and no source file changed.**

## Performance

- **Duration:** 26 min, over two agents
- **Started:** 2026-12-24T20:56Z
- **Completed:** 2026-12-24T21:22Z
- **Tasks:** 3
- **Files:** 1 document

## Task Commits

1. **Task 1: one ball through every new part, then the rules** - `f422d85` (docs)
2. **Task 2: the presentation** - `25ee0bf` (docs)
3. **Task 3: harness and controls** - `c2d4e6e` (docs, the ten controls), `5e88205` (docs, one number), `3ad2eca` (docs, the harness)

The first agent read the rules, the presentation and five files of the harness, and ran the controls. The second read the other 35 files of the harness.

## Findings

| Id | In one sentence | Proof |
|---|---|---|
| **R1-WR-01** | When a tally is skipped, a plate that still turns from the lost ball pays points to the next one | proven |
| R1-IN-01 | Rule hooks without `onHold` compile, and the ball search then kicks a held ball | proven |
| R1-IN-02 | Bat touch and number of the shot are kept once for the whole table, for Phase 11 | read only |
| R1-IN-03 | `BallLedger.clear()` and `BallPaths.forget()` are used by tests only | proven |
| R1-IN-04 | A comment still calls the saucer's place open | read only |
| R1-IN-05 | Comment lines in the rules run past the block around them | proven |
| R1-IN-06 | A hard hit on a target that does not count is neither seen nor heard | proven |
| R1-IN-07 | The bolt stays lit on the plunger after a ball save, which the lamp contract excludes | read only |
| R1-IN-08 | Comments of the presentation are behind the code | proven in part |
| R1-IN-09 | The aimed launches of the soaks moved from the top arc to the new guide, and nobody was told | proven |
| R1-IN-10 | The row for control 6 in 09-VALIDATION.md is not true of the game | proven |
| R1-IN-11 | Numbers in `orbit-shots.test.ts` are from before the saucer: 21 and 15, today 19 and 12 | proven |
| R1-IN-12 | `npm run check` does not ask for the activity of the drop bank | proven |
| R1-IN-13 | A recording that was broken off is kept, and the next run of the recorder is green | proven |
| R1-IN-14 | Straight drains after an eject and trapped balls are printed by the gates, but not judged | read only |
| R1-IN-15 | The cross-shot cap was measured once by hand with the bank down; no test does it | read only |
| R1-IN-16 | `pads.test.ts` plays the same 150 balls as `trap-sweep.test.ts` | proven |

**For the user, because points or look change:** R1-WR-01 (fewer points in a rare case), R1-IN-07 (if the light goes out, the lit turns after a save pay less) and R1-IN-06 (a flash or a sound more).

## Verification Results

| Check | Result |
|---|---|
| Last verify command of the plan | exit 0, no line "not read" |
| Ten controls | eight files, each exit 0, ten rows with the number of this run |
| Chosen seeds of the full-table game, 1 to 1,080 | the same 8 games with every part, 287 the shortest with 8,206 steps |
| 2,000 launches at the bank, seed 105 | 0 escapes, 831 drops, 757 rises, as the comment says |
| 630 s of soak with the aim of the approved table | 0 escapes |
| Recorder into a trial folder, `REPLAY_SET=v1.1` | exit 1 before any file; the repo unchanged |
| `git status --porcelain -- src scripts` | empty |

`npm run check` was not run: no source file changed since 09-22.

## Deviations from Plan

**1. Task 3 has three commits and two agents.** The first one stopped after the controls with `status: in_progress` and named what was open, as the plan allows.

**2. A section "Known before"** compares all findings with the SUMMARY files of 09-01 to 09-22. The plan does not name it; the orchestrator asked for it.

**3. Control 6 fails for the reason it names only with a bat touch that the test adds.** The first agent noted it in the table. It is a finding now (R1-IN-10).

**Commits on `master`**, as the brief for this phase says. Nothing was pushed.

## Issues Encountered

- A first run of the seeds took about four minutes instead of one, because eight processes and a soak shared the computer.
- In one throwaway run the game of seed 287 paid 4 left orbits instead of 3. The run had switched the bumper condition off just before. The test itself gives 3.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- **09-24:** every id above needs a row in `09-REVIEW-LEDGER.md`. A fix of R1-WR-01 can change the points of seed 287, but not its way; run `full-table-game.test.ts` after it.
- **09-24, before 09-25:** R1-IN-13 should be settled before the set `v1.1-targets` is recorded, because it is recorded once.
- **09-25:** R1-IN-06 and R1-IN-07 belong in the message of session 2, unless the user decides earlier.
- **Phase 11:** R1-IN-02 names two more places that assume one ball.

## Self-Check: PASSED

- Found: `.planning/phases/09-new-targets/09-REVIEW-ROUND1.md`
- Found in history: `f422d85`, `25ee0bf`, `c2d4e6e`, `5e88205`, `3ad2eca`
