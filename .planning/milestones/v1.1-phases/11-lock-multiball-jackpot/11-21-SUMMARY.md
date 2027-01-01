---
phase: 11-lock-multiball-jackpot
plan: 21
subsystem: testing
tags: [play-session, approval, replay, recording, multiball, jackpot, ledger]

requires:
  - phase: 11-lock-multiball-jackpot (11-18)
    provides: "The game with two balls, seed 1710, and the open set v1.1-multiball"
  - phase: 11-lock-multiball-jackpot (11-22)
    provides: "The build for play session 2 and the ledger of review round 1"
provides:
  - "The user's approval at 60 and 144 Hz, word for word, in 11-MEASUREMENTS.md"
  - "The closed recording set v1.1-multiball: one whole game with two balls, 32 elements and 87 values"
  - "replay-multiball.test.ts, which compares that game bit for bit at 60, 120 and 144 Hz"
  - "A ledger in which every row has an end or an owner, and the owner of the automatic review"
affects: [Phase 12]

# chars/4 over the changed lines of the plan's commits. About 349,100 of it are the two recorded files.
actuals:
  tokens: 363090
  tasks: 3
  commits: 4
plan_head_before: a287fe809fae1109830945c03e3d4f4811cca8da
plan_head_after: de47783b50598b6c63360bd3f240531323547369

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - src/harness/replay-multiball.test.ts
    - src/harness/recordings/v1.1-multiball/multiball-game.txt
    - src/harness/recordings/v1.1-multiball/approved-table.jsonl
  modified:
    - src/harness/replay-record.ts
    - src/harness/replay-record.test.ts
    - src/harness/multiball-game.ts
    - src/table/spec.ts
    - scripts/check.mjs
    - .planning/REQUIREMENTS.md
    - .planning/phases/11-lock-multiball-jackpot/play-session.mjs
    - .planning/phases/11-lock-multiball-jackpot/11-MEASUREMENTS.md
    - .planning/phases/11-lock-multiball-jackpot/11-REVIEW-LEDGER.md
    - .planning/phases/11-lock-multiball-jackpot/11-UI-SPEC.md
    - .planning/phases/11-lock-multiball-jackpot/look/LOOK.md

key-decisions:
  - "User decision, session 2, 2026-12-28: the game with lock, Double Dawn and jackpot is approved at 60 and 144 Hz (\"approved 60 and 144, looks good\"); no single question was commented, and whether motion was on was not said"
  - "The set v1.1-multiball is recorded and closed; no recording set is open any more"
  - "The last chance runs on while a saved ball still lies on the plunger (D-23, R1-IN-01): asked in session 2, not commented, so it stays"

patterns-established: []

requirements-completed: [LOCK-01, MBALL-01, MBALL-02, MBALL-03, MBALL-04, MBALL-05, JACK-01]

coverage:
  - id: D1
    description: "The finished phase is approved at 60 and at 144 Hz"
    verification:
      - kind: manual_procedural
        ref: "11-MEASUREMENTS.md, Session 2, Final verdict"
        status: pass
    human_judgment: true
    rationale: "Only the user can judge payoff, look, sound and feel. The approval is a word on the whole; no question was commented by itself"
  - id: D2
    description: "The approved game with a lock, a hit of two balls and four jackpots is compared bit for bit at 60, 120 and 144 Hz, and a changed digit or a broken jackpot is named by row and column"
    requirement: MBALL-05
    verification:
      - kind: integration
        ref: "src/harness/replay-multiball.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The recorder refuses all four sets, and no older recording was changed"
    verification:
      - kind: unit
        ref: "src/harness/replay-record.test.ts#all four are refused by name, and none is open"
        status: pass
      - kind: other
        ref: "third command of task 3 in 11-21-PLAN.md"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every row of the ledger is fixed, rejected with a reason, or names Phase 12 or the backlog, and the automatic review has an owner"
    verification:
      - kind: manual_procedural
        ref: "11-REVIEW-LEDGER.md, read row by row"
        status: pass
    human_judgment: true
    rationale: "Whether each end is right needs a reader"

duration: 35 min
completed: 2026-12-28
status: complete
---

# Phase 11 Plan 21: The Last Play Session and the Recording Summary

**The user approved Double Dawn at 60 and 144 Hz. The game with a lock, a hit of two balls and four jackpots was recorded once, and a test now compares it bit for bit at three frame rates**

## Performance

- **Duration:** 35 min for tasks 2 and 3, after the user's answer. Task 1 was done by an earlier agent and is not in it
- **Completed:** 2026-12-28
- **Tasks:** 3 of 3
- **Files:** 3 created, 11 modified

## The user's answer

> approved 60 and 144, looks good

`Final verdict: approved at 60 and 144 Hz, "approved 60 and 144, looks good"`

- It answers the last sentence of the message, which asked for the approval, for one recording and for marking the seven requirements.
- The user commented on no single question. All eight, with the points 7a to 7h, are written as "not commented", none as approved by itself.
- **Not said:** whether motion was on or reduced. So nobody knows whether the light climbed the table at the start of Double Dawn.
- **The rare last chance (7h, R1-IN-01):** not commented. The rule stays as D-23 says.

## The recording

Made once with `REPLAY_SET=v1.1-multiball npm run record:replays` on `ac02a28`, whose `src`, `scripts` and `index.html` are those of `5ffe267`, the code of the build that was played. The recorder looks only at files that decide a recording, so the changed `.planning/config.json` did not stop it, and no clone was needed.

| | |
|---|---|
| Game | seed 1710, 12,706 steps, Node v26.15.1 |
| Parts | all 15: 1 lock, 1 hit of two balls, 2 hits on the held ball, 4 saved balls that started by themselves, 4 jackpots, and the other ten |
| Files | `multiball-game.txt` 1,379,570 bytes, `approved-table.jsonl` 16,672 bytes, with 32 elements and 87 values |
| Second run | `kept multiball-game, the same as a fresh run`, `kept approved-table, the same as today's`, checksums unchanged |

**Control with one changed digit.** In a copy of the recording, `vx0` in row 4000 was changed from `-0.7562399966873429` to `-0.7562399966873421`. A copy of the test read it and failed at all three rates:

```
multiball-game at 60 Hz differs from its recording at row 4000 (recorded step, counted from 0):
  vx0: recorded -0.7562399966873421, now -0.7562399966873429
```

Both copies are deleted, and the checksums of the two recorded files are the same as before.

A second control stays in the test: when the second jackpot pays no more than the first, the comparison names row 3950 and `score`, 239,700 against 219,700.

**What the recording cannot show** stands at the top of `replay-multiball.test.ts`: a tilt in multiball, a second lock, a last chance, the last seconds of a mission, a save that is one step shorter, which of two balls on each other starts first, and what `main.ts` passes on.

## Results of the checks

| Check | Result |
|-------|--------|
| Verdict line (task 2) | exit 0 |
| `git diff 5ffe267..HEAD -- src scripts index.html` before the recording | empty |
| First command of task 3 | 2 files, 60 tests passed, `replay-multiball/replays: replays=3 rows=38118`, `replay-multiball/table: elements=32 values=87` |
| `npm run check -- --build --sizes`, with 4 workers | exit 0 in 15 min: typecheck, lint, format, soak (490 s), build, dev-server, sizes 0.12, 0.10 and 0.09, test (332 s). `replay-multiball` is among its activity lines. The older sets are equal: 32 replays (42,110 rows), 17 (43,237), 3 (23,283) |
| The four sets | `v1.1 10 files, v1.1-targets 8 files, v1.1-missions 2 files, v1.1-multiball 2 files, changed none, edited in history none`, exit 0 |

## Task Commits

1. **Task 1: The finished build beside the old one** - `da78a7d` (docs)
2. **Task 2: Session 2** - `ac02a28` (docs)
3. **Task 3: The recording** - `9304cfb` (test), and what was open - `de47783` (docs)

## Deviations from Plan

None in what was built. Details:

- **Comments in two files outside the plan's list.** `spec.ts` and `multiball-game.ts` said that the set was still open. Comments only, in the commit of the recording.
- **One line each in `11-UI-SPEC.md` and `look/LOOK.md`** now says how session 2 ended for the silent kick and the pictures.
- **The full check ran just before the commit of the recording, on the same files.**
- **The commits are on `master`.** Nothing was pushed.

## What was not shown

- **That a frame is drawn in time.** The user accepted the measured times on 2026-12-27 and has now approved the game at 144 Hz by playing it. That is no measurement. The limit of 6.9 ms for 144 Hz was not shown to be kept. The busiest moment took 17.43 ms at ratio 1 in the 99th percentile, on a computer with 53% load, which is also more than the 16.7 ms of 60 Hz. Criterion 5 and MBALL-05 ask for a stable 60 fps, so the verification of the phase has to know this.

## Issues Encountered

- The computer was busy and short of memory at first, so the full check waited for a quiet moment. No test failed or ran out of its time, and "Worker exited unexpectedly" did not come again.
- The first control written for the new test, a Double Dawn without its save, never got to the comparison: the scenario refuses a game that lacks a part. The control with the second jackpot replaced it.

## The end of the play session

The session ended with its process 44952, after its command line had been compared. Its wrapper 46020 ended by itself, and the ports 5179 to 5182 are free. The temporary folder `flippers-play-RgLB3e` held only the three builds with their sources and the record of the tool, and no links. It is deleted. `node_modules` of the repo has its 5,235 files.

## Known Stubs

None.

## After this plan: the automatic review

It is the second and last round.

**Owner of what the automatic review finds: the session that runs `/gsd-execute-phase 11`.** It is the second and last round. Before that session marks the phase complete, it gives every row in 11-REVIEW-DISPOSITION.md one of three ends: `fixed`, `skipped` with a reason, or `deferred` to Phase 12 or the backlog. It may fix tests and tools. A finding against a rule, a value, the look, a sound or a recording is not fixed at that point: it goes to Phase 12, or to the user at a `blocking-human` stop if it hurts play today. Fixes are not reviewed in a third round.

It starts at `abcd523` (`11-REVIEW.md`), so it also reads the fixes of round 1, which have had no second reader yet.

## Next Phase Readiness

- The automatic review and the verification of the phase come next. The phase is not marked complete here.
- **Phase 12:** its rows are in `11-REVIEW-LEDGER.md`, "Handed on to later phases". Its recording needs a set, a game and a seed of its own, and a switch for its rules that is off in all four closed sets.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-28*

## Self-Check: PASSED

The files named under "created" are there, all four commits are in the history of `master`, and the coverage block is read without an error.
