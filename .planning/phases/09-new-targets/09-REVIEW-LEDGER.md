# Phase 9: What became of the review findings

This file holds the planned review round, 09-23. Its findings are in `09-REVIEW-ROUND1.md`, with ids that start with `R1-`.
`09-REVIEW-DISPOSITION.md` belongs to the automatic review after the last plan alone. The round never writes to it, and that review never writes here.

## Round 1

Reviewed on `8c70267`. 17 findings: none critical, 1 warning, 16 notes.

| Id | Severity | Disposition | Commit, reason or phase |
|---|---|---|---|
| R1-WR-01 | warning | fixed | `fix(09-24): R1-WR-01`. `onServe()` drops the turns that are left from the ball before; the next crossing pays again. Three tests in `table-targets.test.ts` failed before, one of them a real game (1,200 instead of 500 points). The game of seed 287 is the same on every step, points included |
