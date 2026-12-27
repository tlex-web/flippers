# Phase 11: What became of the review findings

This file holds round 1 of the review, plans 11-20 (reading) and 11-22 (repair). Its findings are in `11-REVIEW-ROUND1.md`, with ids that start with `R1-`.
`11-REVIEW-DISPOSITION.md` belongs to the automatic review after the last plan alone. This plan never writes there, and that review never writes here. It is the second round, and there is no third one (11 D-42).

## Round 1

Reviewed on `abcd523`. 9 findings: none critical, 1 warning, 8 notes.

| Id | Severity | Disposition | Commit, reason or phase |
|---|---|---|---|
| R1-WR-01 | warning | fixed | this commit. `PresentationObserver` also takes the change from playing straight to a forfeit for a tilt. In the real Double Dawn, "a tilt that ends the turn on its own step has its buzzer and its shake" in `cue-pipeline.test.ts` failed before, for a tilt 1, 6 and 12 steps after both balls were saved: `nudge`, `ballLost` and no `tilt`, `onTilt()` not called. The side effect is meant: a ball that drains on the very step of the tilt has buzzer and growl, with one ball as with two. "a ball that drains on the very step of the tilt" holds it and failed before too. Both tests play on over the next serve and hear no second buzzer |
| R1-IN-07 | info | fixed | this commit, in `lamps.ts` alone. It was wider than the finding: when the jackpot is paid in the middle of a flash of a running mission's lamp, the arrows joined the rest of that flash, and sunrise and blink alone made four, a lap on top five. Two changes: the lap leaves the arrows out in the first 188 steps of Double Dawn (131, the length of the sunrise, is too short: a turn at step 131 still falls into the second after 741's turn on step 68), and the arrows join the blink of a mission with its next lit half. Four tests in `lamps.test.ts` with R1-IN-07 in their names failed before: `expected 4 to be 3` twice, `expected 5 to be 3`, and an arrow that is lit on the step on which it joins. A finer run that is not kept, 112,930 pairs and triples of lap, jackpot and mission, finds no lamp that comes on four times. Contract: "The sunrise", "What shows at the saucer", the Motion Contract and acceptance 2 and 5 |
