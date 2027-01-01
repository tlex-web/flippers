---
phase: 12-first-light-finale
plan: 16
subsystem: testing
tags: [code-review, ledger, backlog, determinism, first-light]

requires:
  - phase: 12-first-light-finale (12-15)
    provides: "12-REVIEW-ROUND1.md with six findings"
  - phase: 11-lock-multiball-jackpot
    provides: "11-REVIEW-LEDGER.md, the rows handed to Phase 12 and to the backlog"
provides:
  - "12-REVIEW-LEDGER.md: an end or a named owner for each of 6 findings and 14 inherited rows, and the backlog of v1.1"
  - "A whole First Light in presentation.determinism.test.ts, with and without the presentation"
  - "Two changes that are ready for the user's word: the chord at 44.1 kHz and MISSIONS PAY DOUBLE"
  - "The build for the play session: 1b610bf, the same script as the reviewed code"
affects: [12-17, 12-18, 12-19]

# chars/4 over the diff, the documents and sources that were read and the output of the runs. An
# estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 190000
  tasks: 2
  commits: 4
plan_head_before: 1b55acc063c2642eedae43c4a30adab0d4e62a07
plan_head_after: 50ee45f988d98c8f02304eeb34b916cc3194fe72

tech-stack:
  added: []
  patterns:
    - "Every step of a presented run also writes down the clock of First Light and the age of its end, because score and balls alone do not show a fault in them"

key-files:
  created:
    - .planning/phases/12-first-light-finale/12-REVIEW-LEDGER.md
  modified:
    - .planning/phases/12-first-light-finale/12-MEASUREMENTS.md
    - src/sandbox/presentation.determinism.test.ts
    - src/game/first-light.ts
    - src/harness/first-light-probe.ts
    - src/harness/first-light-game.ts
    - src/harness/mission-scores.ts
    - src/harness/mission-scores.test.ts
    - src/render/lamps.ts
    - src/render/table-renderer.ts

key-decisions:
  - "The chord of firstLight and the short MISSIONS PAY DOUBLE stay as they are until the user has spoken in 12-18; each has a change that is tried and written down"
  - "The comment at V11_FULL_TABLE_SPEC is left to 12-19, which adds the test it has to name"

patterns-established: []

requirements-completed: []

coverage:
  - id: D1
    description: "Each of the six findings of round 1 has an end or a named owner"
    verification:
      - kind: other
        ref: "verify command of task 1 in 12-16-PLAN.md: findings: 6, no 'no row for'"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each of the 14 rows that Phase 11 handed over has a commit or a named later plan, and the backlog of v1.1 stands in the ledger"
    verification:
      - kind: other
        ref: "verify command of task 2 in 12-16-PLAN.md: rows checked, exit 0"
        status: pass
    human_judgment: false
  - id: D3
    description: "A whole First Light is the same game with and without lamps, sounds, texts, effects and renderer"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#changes nothing in the game, at 144 Hz and at 60 Hz under reduced motion"
        status: pass
    human_judgment: false
  - id: D4
    description: "The build for the play session passes the full check with build and sizes, and a game can be started on its page"
    verification:
      - kind: other
        ref: "gate.mjs --sizes on 1b610bf"
        status: pass
      - kind: automated_ui
        ref: "npm run build and vite preview in headless Chrome: a game started and played, nothing in the console"
        status: pass
    human_judgment: false

duration: 77min
completed: 2026-12-31
status: complete
---

# Phase 12 Plan 16: What Became of Round 1 Summary

**Four of six findings mended without touching the game, two prepared for the user, an end for all 14 rows of Phase 11, and the backlog of v1.1 by name**

## Performance

- **Duration:** 77min, most of it waiting for checks on a busy computer
- **Completed:** 2026-12-31
- **Tasks:** 2
- **Files:** 1 created, 9 changed

## Accomplishments

- A test now plays a whole First Light with and without the presentation, at 144 Hz and at 60 Hz with reduced motion.
- Every row that Phase 11 handed over names its commit, or the plan in which it is settled.
- The build for the play session stands. Its script is the same file as that of the reviewed code (`index-bYGZHbbt.js`), so nothing that was measured, seen or heard before has changed.

## The findings

| Id | End |
|---|---|
| R1-IN-01 | Fixed, `66766c0`: three comments on the age of First Light's end |
| R1-IN-02 | Fixed, `be42125`: what the probe judges, and where the seed search gave up |
| R1-IN-03 | Fixed, `be42125`: six long comments and a test title. The comment in `src/table/spec.ts` belongs to **12-19** |
| R1-IN-04 | Not changed. The user decides in **12-18** |
| R1-IN-05 | Not changed. The user decides in **12-18** |
| R1-IN-06 | Fixed, `1b610bf`: the new test |

## Task Commits

1. **Task 1: every finding to its end** - `66766c0` (fix), `be42125` (fix), `1b610bf` (test)
2. **Task 2: the inherited rows and the backlog** - `50ee45f` (docs)

## What is ready for the user

Both stand in the ledger under "Prepared for 12-18", with the exact lines, and as questions in 12-MEASUREMENTS.md, "Changes since the review", from where 12-18 takes them.

- **The chord (R1-IN-04).** Less volume alone does not bring 44.1 and 48 kHz together. Two of the three notes 1.65 ms later and all of them 2 dB softer do: 0.49 at both, which is the number of the contract. Today it is 0.86 and 0.53. One row of one test goes with it.
- **`MISSIONS PAY DOUBLE` (R1-IN-05).** The review proposed a higher rank. In its own 42 games that brings the text to its full time in 36, because a jackpot can still cover it. If it waits for a free line instead, it is read in all 42, the last one 13.9 s after the end. One older test and two lines of the contract go with it.

## Decisions Made

Those in the frontmatter. Nothing was answered for the user.

## Deviations from Plan

**1. Five rows name a later plan, not two**
- The plan expects the frame time (12-17) and the plunger (12-18). `recording set` also names 12-19, which records it. The comment of R1-IN-03 in `src/table/spec.ts` names 12-19, because a check of this plan forbids a change there and the test it has to name does not exist yet. R1-IN-04 and R1-IN-05 name 12-18, because they change what the user hears or reads.

**2. [Rule 2 - Missing] The first version of the new test did not see a fault**
- **Found during:** Task 1, the control in a copy
- **Issue:** a `LampTracker` that took one step off the clock of First Light passed, because score and balls of the game stayed the same
- **Fix:** every run also writes down the time left and the age of the end. Then the same fault fails
- **Committed in:** `1b610bf`

**3. A sixth long comment was wrapped**
- In `presentation.determinism.test.ts`, of the same kind as the five of R1-IN-03.

**4. The full check ran in parts**
- `gate.mjs --sizes` stands for `npm run check -- --build --sizes`: the same checks one after another, judged by the rules of `scripts/check.mjs`.

**5. The checks of task 1 ran with fewer workers and one after the other**
- An emulator and other programs left about 1 GB. With three workers 4,181 of 4,184 tests passed, and three ran out of their time limit. Both files passed when they ran again with two workers and a limit of 60 s: 380 of 380. No limit in the repo was moved.

**Total deviations:** 5, one of them an own mistake that was found and mended
**Impact on plan:** None on the game.

## Issues Encountered

The memory of the computer was short for most of the plan, so everything took two to four times as long.

## Verification

- Findings: 6, each with a row. Inherited rows: 14, each with a row, and the table "Backlog of v1.1" is there.
- Closed replays, approved table, game, page, sound and look: types 0, tests as in deviation 5.
- **Full check with build and sizes on `1b610bf`, the last commit that changed `src`:** `1b610bf (code d4eb01b378): ALL PASSED (sizes too)`, 125 test files with 5,393 tests and 47 soak files with 48 tests, types, lint, format, build, development server and both other ball sizes. In the first pass one of its 25 parts failed: "without a cup nothing is caught, and the gate's activity would fail" in `saucer-bot.test.ts` ran out of its 5 s, a file that this plan did not touch. The part was run again with more memory free, and passed.
- **The page of the production build** (`npm run build`, `vite preview`, headless Chrome): it loads, Enter starts a game, a held Space launches the ball, 6,500 points and a saved ball after 8 s, 60 frames a second, nothing in the console.
- Recordings, table and packages: `changed: none, edited in history: none, table or packages: none`.
- `hud-widths.mjs` was not needed: no HUD file changed.

## Known Stubs

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **12-17:** the row "players and frame" waits for the verdict. The picture of the game is unchanged.
- **12-18:** `src`, `scripts` and `index.html` have to be those of `1b610bf`. Point 10 of the message has two questions. The rows "self-start plunger", R1-IN-04 and R1-IN-05 get the answers. If the user wants the text changed, `hud-widths.mjs` runs again.
- **12-19:** the comment at `V11_FULL_TABLE_SPEC` names `v1.1-first-light` and its replay test, and the row "recording set" gets its commit.
- FINAL-01 stays open. Nothing was pushed.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-31*

## Self-Check: PASSED

The ledger and this file exist, the four commits are in the history, and the coverage block has no error (4 of 4 covered by passing checks).
