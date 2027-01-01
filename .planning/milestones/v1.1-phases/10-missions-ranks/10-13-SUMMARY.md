---
phase: 10-missions-ranks
plan: 13
subsystem: testing
tags: [code-review, replay, storage, missions, ranks]

requires:
  - phase: 10-missions-ranks (10-01 to 10-12)
    provides: "The code of the phase, and the controls its plans name"
provides:
  - "10-REVIEW-ROUND1.md: 88 files read, 7 findings, 14 controls run again"
  - "10-REVIEW-LEDGER.md: what became of each finding, of the 15 items from earlier phases, and what Phases 11 and 12 get"
  - "10-REVIEW.md: the start point of the second and last review"
  - "mission-game records mission, hits, steps left, grace and rank, before its set is closed"
  - "A second tab no longer lowers the stored best rank"
affects: [10-14, Phase 11, Phase 12]

# chars/4 over the realized diff.
actuals:
  tokens: 18924
  tasks: 3
  commits: 10
plan_head_before: 73409d5f0a6e3a1f5151b166227e042683d155cf
plan_head_after: 8422122a350d397cc63af193a302fb30dd9816f5

tech-stack:
  added: []
  patterns:
    - "A recording is tried against engines that are broken on purpose before it is closed"
    - "Tests that need a certain hit on a certain step use TableWithHits and madeUpHit"

key-files:
  created:
    - .planning/phases/10-missions-ranks/10-REVIEW-ROUND1.md
    - .planning/phases/10-missions-ranks/10-REVIEW-LEDGER.md
    - .planning/phases/10-missions-ranks/10-REVIEW.md
    - src/harness/table-with-hits.ts
  modified:
    - src/game/ranks.ts
    - src/harness/full-table-game.ts
    - src/harness/replay-scenarios.ts
    - src/harness/replay-scenarios.test.ts
    - src/game/ranks.test.ts
    - src/render/lamps.test.ts
    - src/game/missions.table.test.ts
    - src/game/saucer.table.test.ts
    - src/sandbox/cue-pipeline.test.ts
    - src/sandbox/game-e2e.test.ts

key-decisions:
  - "mission-game has five columns behind its parts (mission, hits, steps left, grace, rank); no closed recording has them"
  - "BestRank reads the stored rank again right before it writes and never stores a worse one"
  - "The same gap in the high score goes to the backlog, because no decision of this phase names that code"

patterns-established:
  - "Before a recording set is closed, a test shows that a broken rule changes a named column"

# Every requirement stays open until 10-14.
requirements-completed: []

coverage:
  - id: D1
    description: "The game to be recorded for Phases 11 and 12 shows a mission clock, queue or count that is broken"
    requirement: MISS-04
    verification:
      - kind: integration
        ref: "src/harness/replay-scenarios.test.ts#a mission engine that is broken in one place plays another game"
        status: pass
    human_judgment: false
  - id: D2
    description: "A second open tab never stores a worse best rank over a better one"
    requirement: RANK-03
    verification:
      - kind: unit
        ref: "src/game/ranks.test.ts#a second page never puts a worse rank over the one this browser has by now (R1-WR-02)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every finding of round 1 has a row in the ledger, and every changed file is in the list of files read"
    verification:
      - kind: other
        ref: "the verify commands of tasks 2 and 3 in 10-13-PLAN.md"
        status: pass
    human_judgment: false

duration: 27min
completed: 2026-12-25
status: complete
---

# Phase 10 Plan 13: Code Review Round 1 Summary

**Round 1 read all 88 files of the phase and found 2 warnings and 5 notes, nothing critical. Six are fixed and one belongs to Phase 11. The recording that is made in 10-14 would not have noticed a broken mission clock; now it does.**

## The two warnings

- **R1-WR-01, fixed in `50fc776`.** The game that 10-14 records stored only how many missions were started, completed and failed. With a clock that always runs, without the grace, or with a failed mission that stays first, not one cell changed. It has five more columns now, and a test plays four broken engines against it.
- **R1-WR-02, fixed in `00108d2`.** With the game open in two tabs, the second one could store a worse best rank over a better one. The stored rank is now read again before each write.

The five notes: places that assume one ball (to Phase 11), overlong comments (`6710b5c`), old mission goals in a test (`27b68e2`), a test class that existed four times (`4d5dde0`), and a slow lamp test that ran out of time on a busy computer (`4aaec88`).

**For play session 2:** play, sounds and points are the same as before this plan. One thing can look different, and only with two tabs open: at a promotion a tab also takes over the better best rank that the other one stored.

## Task commits

1. **Task 1:** `e97c1c6` review, rules and harness
2. **Task 2:** `4ece50d` review, presentation and controls; `669810f` start point for the automatic review
3. **Task 3:** `50fc776`, `00108d2`, `4d5dde0`, `27b68e2`, `6710b5c`, `4aaec88` the fixes; `8422122` the ledger

## Checks

| Check | Result |
|---|---|
| `npm run check -- --build --sizes` on `4aaec88`, the last commit that touches source | exit 0, all seven parts, soak included |
| `hud-widths.mjs`, after the comments in `hud.ts` changed | exit 0, 272 pages, 0 problems |
| 14 controls, each rule broken in a scratch copy | All fail, for the reason they name. The table is in `10-REVIEW-ROUND1.md`, "Controls" |
| Five faults put into `lamps.ts`, old and new lamp test | The same tests fail |
| Recordings | None changed, none recorded |

## Deviations from Plan

None that needed a rule. Four things to know:

- **`10-MEASUREMENTS.md` is unchanged.** No fix changed play, so there was no line for "Changes since session 1".
- **The review file was corrected once after its commit**, in `8422122`: `trap-sweep.test.ts` could be split by seed, which the first text denied, and one control names what it left out.
- **The first form of control 1 was too coarse.** It also delayed the catch, and 175 of 184 tests failed. The form in the table delays the hits only, and just the four tests of that rule fail.
- **The rows of the ledger got their hashes in the last commit.** A commit cannot name itself.

## Open

- The fixes have had no second reader. The automatic review after 10-14 reads them.
- `trap-sweep.test.ts` was left as it is: 3.4 s alone, limit 60 s, over the limit once on a very busy computer.
- `HighScore.submit()` has the gap of R1-WR-02 since Phase 6 (backlog, in the ledger).
- The pictures of 10-12 were not opened again, nobody listened to the sounds, and frame times were not measured, as the brief asked.

## Next

Ready for 10-14. The commit that records and closes `v1.1-missions` stores the new columns, and after that none can be added.

## Self-Check: PASSED

The files named under "created" exist, and all ten commits are in the history of `master`.
