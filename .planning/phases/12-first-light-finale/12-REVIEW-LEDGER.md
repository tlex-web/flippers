# Phase 12: What became of the review findings

This file holds round 1 of the review, plans 12-15 (reading) and 12-16 (repair). Its findings are in `12-REVIEW-ROUND1.md`, with ids that start with `R1-`.
`12-REVIEW-DISPOSITION.md` belongs to the automatic review alone. This plan never writes there, and that review never writes here. It is the second round, and there is no third one (D-41).

## Round 1

Reviewed on `8396421`. 6 findings: none critical, no warning, 6 notes.

| Id | Severity | Disposition | Commit, reason or owner |
|---|---|---|---|
| R1-IN-01 | info | fixed | `fix(12-16): R1-IN-01`, comments only. The three places in `first-light.ts` say now that the age of the end goes on over a lost ball, into the tally and the next ball, and what ends it: a tilt, game over, a new game and the next catch. That is what "its age goes on over lost balls, the tally and the next ball" in `multiball.table.test.ts` has shown since 12-06 |
