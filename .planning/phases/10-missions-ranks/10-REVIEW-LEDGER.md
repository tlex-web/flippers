# Phase 10: What became of the review findings

This file holds round 1 of the review, plan 10-13. Its findings are in `10-REVIEW-ROUND1.md`, with ids that start with `R1-`.
`10-REVIEW-DISPOSITION.md` belongs to the automatic review after the last plan alone. This plan never writes there, and that review never writes here. It is the second round, and there is no third one (10 D-42).

## Round 1

Reviewed on `73409d5`. 7 findings: none critical, 2 warnings, 5 notes.

| Id | Severity | Disposition | Commit, reason or phase |
|---|---|---|---|
| R1-WR-01 | warning | fixed | The commit of this row. The scenario `mission-game` has five more columns: number of the mission, hits, steps left, in the grace or not, and rank. Four tests in `replay-scenarios.test.ts`, "a mission engine that is broken in one place plays another game", failed before: a clock that always runs, no grace, and a failed mission that stays first changed no cell at all, and a mission that starts with a hit showed only by its result. The set `v1.1-missions` is still open, and nothing was recorded. The columns of the two closed sets are unchanged |
| R1-WR-02 | warning | fixed | The commit of this row. `BestRank.submit()` reads the stored rank again before it writes, and never puts a worse one over it. "a second page never puts a worse rank over the one this browser has by now" in `ranks.test.ts` failed before: `expected '2' to be '4'`. Key and format are the same. The high score has the same gap since Phase 6 and goes to the backlog, see the last table |
| R1-IN-04 | info | fixed | The commit of this row. `src/harness/table-with-hits.ts` has the table and the made-up hit, and all four files use them. The same 354 tests pass as before |
| R1-IN-03 | info | fixed | The commit of this row. `playTo3()` takes what to hit and how often from `MISSIONS` |
| R1-IN-02 | info | fixed | The commit of this row, comments only |
| R1-IN-05 | info | fixed | The commit of this row. `follow()` collects what is wrong and expects once: 0.08 to 0.09 s alone instead of 0.30 to 0.37 s. It checks the same lamps on the same steps. Five faults put into `lamps.ts` one at a time (a blink of 61 steps, no new blink for a new start, the saucer blinking beside a mission, goals in every state, one orbit instead of two) fail the same tests as before: 28, 1, 6, 11 and 6 |
