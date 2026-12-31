# Phase 12: What became of the review findings

This file holds round 1 of the review, plans 12-15 (reading) and 12-16 (repair). Its findings are in `12-REVIEW-ROUND1.md`, with ids that start with `R1-`.
`12-REVIEW-DISPOSITION.md` belongs to the automatic review alone. This plan never writes there, and that review never writes here. It is the second round, and there is no third one (D-41).

## Round 1

Reviewed on `8396421`. 6 findings: none critical, no warning, 6 notes.

| Id | Severity | Disposition | Commit, reason or owner |
|---|---|---|---|
| R1-IN-01 | info | fixed | `fix(12-16): R1-IN-01`, comments only. The three places in `first-light.ts` say now that the age of the end goes on over a lost ball, into the tally and the next ball, and what ends it: a tilt, game over, a new game and the next catch. That is what "its age goes on over lost balls, the tally and the next ball" in `multiball.table.test.ts` has shown since 12-06 |
| R1-IN-02 | info | fixed | `fix(12-16): R1-IN-02, R1-IN-03`, comments only. `first-light-probe.ts` and `mission-scores.ts` say now that the probe judges how many jackpots a First Light brings and prints its points, and that nothing judges the points. The note at the seed of `first-light-game.ts` says at which length the search gave a game up. No judge was added for the points: unit tests hold the 75,000 of a jackpot, the other 157,000 come from parts with tests of their own, and "What this gate does not see, and what does" in 12-MEASUREMENTS.md says already that the probe judges the jackpots |
| R1-IN-03 | info | fixed but for one part, which has the owner **12-19** | The same commit. Wrapped: the five comments that the review names, and a sixth of the same kind in `presentation.determinism.test.ts`. The title of the test prints "a shift of 20 percent is found". **Open, owner 12-19:** the comment at `V11_FULL_TABLE_SPEC` in `src/table/spec.ts` has to name `v1.1-first-light` and its replay test. That test is added in 12-19, and the check of this plan asks for a `src/table` that does not differ from `9fde6bc` |
