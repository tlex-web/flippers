---
phase: 08-smaller-ball-table-refit
plan: 18
subsystem: testing
tags: [play-session, approval, replays, recordings, review-ledger]

requires:
  - phase: 08-17
    provides: the closed review ledger and the final numbers on 033b087
  - phase: 08-15
    provides: the recorder for the v1.1 set and nine scenarios that fit the shipped table
provides:
  - "The user's approval of the 0.10 m table at 60 and at 144 Hz"
  - "Nine recordings of the approved table in src/harness/recordings/v1.1"
  - "replay-v11.test.ts, which compares play with them bit for bit in every unit run"
  - "A ledger in which every item from 06.3, Phase 7 and this phase is closed or has an owner"
affects: [phase 9, phase 10, phase 11, phase 12, automatic review of phase 8]

# chars/4 over the diff of the four commits. 179,171 of it are the nine recordings.
actuals:
  tokens: 183864
  tasks: 3
  commits: 4
plan_head_before: dae175976c2d2d87eb831b98a44fdb42ea1ad387
plan_head_after: 6eeae2e56fd46717e0d2fd206681414c3f8fdd83

tech-stack:
  added: []
  patterns:
    - "A difference from recordings/v1.1 is explained, never recorded over"

key-files:
  created:
    - src/harness/replay-v11.test.ts
    - src/harness/recordings/v1.1/ball-search.txt
    - src/harness/recordings/v1.1/flipper-loop.txt
    - src/harness/recordings/v1.1/game.txt
    - src/harness/recordings/v1.1/nudge.txt
    - src/harness/recordings/v1.1/plunger-steps.txt
    - src/harness/recordings/v1.1/proof-box-flippers.txt
    - src/harness/recordings/v1.1/proof-box-loop.txt
    - src/harness/recordings/v1.1/sling-threshold.txt
    - src/harness/recordings/v1.1/soak-cases.txt
    - .planning/phases/08-smaller-ball-table-refit/08-REVIEW.md
  modified:
    - .planning/phases/08-smaller-ball-table-refit/08-MEASUREMENTS.md
    - .planning/phases/08-smaller-ball-table-refit/08-REVIEW-LEDGER.md
    - .planning/phases/07-updates-groundwork/deferred-items.md
    - .planning/ROADMAP.md

key-decisions:
  - "User decision, session 2, 2026-12-24: the 0.10 m table is approved at 60 and at 144 Hz for how the bats feel, how often it drains and how easy the ball is to follow"
  - "The approved table is on record in recordings/v1.1; from Phase 9 on a difference has to be explained, never recorded over"

patterns-established:
  - "The recordings are made once, in a clean clone, and only then copied into the repo"

# Copied from the plan's requirements field.
requirements-completed: [BALL-01, BALL-02, BALL-03, BALL-04, BALL-05, BALL-06]

coverage:
  - id: D1
    description: "The user approved the build that ships at 60 and at 144 Hz: how the bats feel, how often it drains, and how easy the ball is to follow"
    requirement: "BALL-04"
    verification:
      - kind: manual_procedural
        ref: "08-MEASUREMENTS.md, Session 2: the question and the user's reply"
        status: pass
    human_judgment: true
    rationale: "Feel and visibility are judged by the player. The user answered yes to both rates on 2026-12-24"
  - id: D2
    description: "The approved table is on record bit for bit, and every unit run compares play with it at 60, 120 and 144 Hz"
    requirement: "BALL-05"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts (24 tests, none skipped at 0.10 m)"
        status: pass
      - kind: other
        ref: "ten changes in a copy of the repo, one to a recording and nine to the game: each made the test fail"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every item handed to this phase is closed with a commit, and what goes on has a named phase"
    verification:
      - kind: other
        ref: "08-REVIEW-LEDGER.md: 21 findings and 18 handed-over items, each with a row; no open entry in the deferred-items.md of 07 or 08"
        status: pass
    human_judgment: false
  - id: D4
    description: "The whole table is sound on the commit that holds the recordings"
    requirement: "BALL-02"
    verification:
      - kind: other
        ref: "npm run check -- --build --sizes on a61cffd"
        status: pass
    human_judgment: false

duration: "about 20 min after the user's answer; task 1 was done earlier by another agent and not timed"
completed: 2026-12-24
status: complete
---

# Phase 8 Plan 18: Approval and the v1.1 Replay Set Summary

**The user approved the 0.10 m table at 60 and at 144 Hz, and nine recordings now fail any test run in which play differs from it**

## Performance

- **Duration:** about 20 min after the user's answer. Task 1 was done earlier by another agent, and its time was not written down.
- **Completed:** 2026-12-23T23:33Z (2026-12-24 local time)
- **Tasks:** 3
- **Files:** 11 created, 4 modified

## Session 2

The question: "Is this table approved at 60 and at 144 Hz: how the bats feel, how often it drains, and how easy the ball is to follow?"

The user's reply, 2026-12-24: "yes"

That answers BALL-04 and BALL-06. The user made no separate comment on the ball save's bar, the front-only slings, stuck balls or the narrow window, which were in the message but not in the question. The reply does not say how long each game was or which rate `hz.html` showed.

## The recordings

- The build the user played and a build from a fresh clone of the repo have the same script, byte for byte (`index-BGCD6UBJ.js`, SHA-256 `9170e36f...`). So the recordings describe the table that was approved.
- `npm run record:replays` ran once in that clone and wrote nine files. Every scenario gave the same rows at each of its render rates.
- A second run, in the repo, kept all nine, with the same checksums.
- The nine v1.0 recordings are unedited.

## The test fails when play changes

Tried in the clone, one change at a time, each undone afterwards. With nothing changed, 0 of 24 tests fail.

| Change | Tests that fail, of 24 | Scenarios |
|---|---|---|
| One digit in `game.txt`, row 2000 | 3 | game |
| Bumper kick 5.5 to 5.5000001 m/s | 3 | game |
| Sling kick 4.5 to 4.5000001 m/s | 4 | game, sling-threshold |
| Bat speed 30 to 30.001 rad/s | 9 | game, flipper-loop, proof-box-flippers |
| Full charge, 0.00007% faster | 6 | game, plunger-steps |
| Nudge, 0.0007% faster | 9 | game, nudge, ball-search |
| Ball save's kick 5.5 to 5.6 m/s | 3 | game |
| Ball save for 3 s instead of 7 s | 3 | game |
| Bounciness 0.35 to 0.3500001 | 16 | six of the nine |
| One bumper moved by 0.001 mm | 3 | game |

The first one reports:

```
game at 60 Hz differs from its recording at row 2000 (recorded step, counted from 0):
  x: recorded 2.3932823955287685, now 2.3932823955286686
```

## Checks

`npm run check -- --build --sizes` on `a61cffd`:

```
typecheck exit 0 31.8s
lint exit 0 35.5s
format exit 0 35.2s
soak exit 0 106.6s
build exit 0 3.0s
dev-server exit 0 17.7s
size-0.12 exit 0 59.5s
size-0.10 exit 0 62.4s
size-0.09 exit 0 60.2s
test exit 0 55.8s
```

Only planning files changed after that commit. `ship-check.mjs` exits 0, both recording sets have nine files that no commit ever changed, and no entry in Phase 7's `deferred-items.md` is open.

## Task Commits

1. **Task 1: The build that ships, beside v1.0** - `3d5e29a` (docs)
2. **Task 2: Session 2** - `bfed335` (docs)
3. **Task 3: Freeze the table** - `a61cffd` (test)
4. **Task 3: Close what is open** - `6eeae2e` (docs)

## Files Created/Modified
- `src/harness/replay-v11.test.ts` - the comparison
- `src/harness/recordings/v1.1/` - nine recordings
- `08-MEASUREMENTS.md` - "Session 2" with the final verdict
- `08-REVIEW-LEDGER.md` - 18 items from 06.3 and Phase 7, and what goes to Phases 9 and 11
- `08-REVIEW.md` - the start point of the automatic review
- `07-updates-groundwork/deferred-items.md` - its four open entries are resolved
- `ROADMAP.md` - planning notes for Phases 9 and 11

## After this plan: the automatic review

The rule from 08-18-PLAN.md, word for word:

> **Owner of what the automatic review finds: the session that runs `/gsd-execute-phase 8`.** Before it marks the phase complete, it gives every row in `08-REVIEW-DISPOSITION.md` one of three ends: `fixed`, `skipped` with a reason, or `deferred` to Phase 9 by name. One pass, and no review after it, so the cap of 2 rounds holds. It may fix `replay-v11.test.ts`. A finding against the table, physics, speeds, the look or a recording is not fixed at that point: it goes to Phase 9, or to the user at a `blocking-human` stop if it hurts play today. Rounds 1 and 2 stay in `08-REVIEW-LEDGER.md`, which that review does not write.

### Changes to REQUIREMENTS.md that the user's answers ask for

None. No missed share was accepted (55% meets the 50% goal), no cap was raised, and no refresh rate was waived.

One line there is outdated for another reason: it still says that the 50% target of BALL-02 "has not been shown to be reachable".

## Decisions Made
- The approval is recorded as given: one "yes" to one question that named both rates. Nothing else was counted as confirmed.

## Deviations from Plan

**1. Recorded in a clean clone, not in the working tree.** 08-15 asks for a clean checkout, and the working tree has uncommitted planning files. The files were copied into the repo afterwards.

**2. ROADMAP.md got the items handed to Phases 9 and 11.** The plan asks only for ledger rows, but whoever plans those phases reads the roadmap.

**3. Each preview server ran in an empty root folder of its own (task 1).** Vite 8.4.5 refuses two previews of one project.

The older ledgers of 06.3 and 07 were not edited. `06.3-REVIEW-DISPOSITION.md` still says `open` for IN-02 to IN-07, and the table in `08-REVIEW-LEDGER.md` is the later word.

## Issues Encountered
My first try to change one digit changed the last of 17, which reads back as the same number, so the test rightly passed. A digit three places further left makes it fail.

## Known Stubs
None.

## User Setup Required
None.

## Next Phase Readiness
- Open in this phase: the automatic review, the phase verification, and the decision to publish. Nothing is pushed.
- Phase 9 has to decide when it is planned what happens to `replay-v11.test.ts` once a new target changes play. The recordings are never written over.
- Both session servers are stopped, and the session's folder is deleted.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-24*

## Self-Check: PASSED
