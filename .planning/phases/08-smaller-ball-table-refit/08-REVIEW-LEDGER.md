# Phase 8: What became of the review findings

This file holds the two planned review rounds, 08-16 and 08-17. Their findings are in `08-REVIEW-ROUND1.md` and `08-REVIEW-ROUND2.md`, with ids that start with `R1-` and `R2-`.
`08-REVIEW-DISPOSITION.md` belongs to the automatic review after the last plan alone. The rounds never write to it, and that review never writes here.

## Round 1

Reviewed on `845bb8f`, closed on `68c0773`. 14 findings: 11 fixed, 1 rejected, 2 given to Phase 9. On the same day the user had those 2 fixed as well, in refit round 2 of 2, so 13 are fixed and none is left for Phase 9.

| Id | Severity | Disposition | Commit, reason or phase |
|---|---|---|---|
| R1-WR-01 | warning | fixed | `0a2431b`. The setting refuses anything below 0.09 m. `ball-radius.test.ts` failed before (14 of 19 cases) |
| R1-WR-02 | warning | fixed | `83157e7`. The four gates that drive a bat require 12 flips per simulated second; today it is 22 to 27. With the driver's tolerance at 0.02 the proof-box gate passed before and now fails: 305 flips, 7,560 needed |
| R1-WR-03 | warning | rejected | The place stays, because the drop rule is frozen. The 12 flips clear from the nearest place with room as well, so the share would be the same. `e687af5` writes this into the header of `root-shot.ts` |
| R1-WR-04 | warning | fixed | `3a63008`, as the user chose: a wide bar that kicks through the gap between the bats. 90% of the early drains meet it (55% before, 89% on v1.0) and 77% come back above the bats (43% before, 84% on v1.0). The two `save-post` gates failed on the round post |
| R1-WR-05 | warning | fixed | `addb947`, on the user's decision. A sling answers only a ball whose center is in front of its kick face. That ends 22% of the sling kicks: the 8% on the inlane face and the hits on the tip from behind |
| R1-IN-01 | info | fixed | `e687af5`. Starts without room are left out. Every count of a reached place is the same as before |
| R1-IN-02 | info | fixed | `5234b53`. At a bumper's center the old test let a 0.10 m ball through, the new one does not. Today's seeds never drew such a point, so no test failed before |
| R1-IN-03 | info | fixed | `ddab18a`. 135 of 150 balls must drain; today it is at least 148 |
| R1-IN-04 | info | fixed | `9cf28b1`. New `replay-scenarios.test.ts` plays all nine scenarios in every test run; 8 of its 9 cases failed before. The recorder writes `playedBalls` |
| R1-IN-05 | info | fixed | `b07f16e`, comments only |
| R1-IN-06 | info | fixed | `9d5d3fe` and `e51aed2`, comments only |
| R1-IN-07 | info | fixed | `e4a6654` |
| R1-IN-08 | info | fixed | `68c0773` |
| R1-IN-09 | info | fixed | `de81a61`. Both suites ran on `e51aed2`: 1,717 passed, 1 skipped, at 0.12 and at 0.09 m |

Up to `68c0773` nothing in the game changed. An unminified build before and after differs, apart from comments, only in the smallest ball radius the setting accepts.

## Round 2

Reviewed on `14f33df`: the fixes of round 1 and the two changes made after it. 7 findings, all about text and records: 6 fixed, 1 fixed as far as the text goes (R2-IN-03). None is open, and none goes to a later phase. No code changed: without its comments every file is the same as before.

| Id | Severity | Disposition | Commit, reason or phase |
|---|---|---|---|
| R2-IN-01 | info | fixed | `3dbbc9a`. The comment on the event's center says when it is read |
| R2-IN-02 | info | fixed | `3dbbc9a` in `spec.ts`, and in 08-MEASUREMENTS.md. 22% belongs to a kick away from the bar's center; straight away from the bar it is 45%. With the aim it is 77%, so the choice stands |
| R2-IN-03 | info | fixed | `3dbbc9a`, the text only. The limit of 6 balls stays: `save-post.test.ts` guards the height of the bar and was seen failing on a bar 0.1 m higher |
| R2-IN-04 | info | fixed | `3dbbc9a`, comment only |
| R2-IN-05 | info | fixed | `3dbbc9a`, comments only |
| R2-IN-06 | info | fixed | 08-MEASUREMENTS.md. The cause of the 20 of 800 balls at 0.12 m is proven in all 20 |
| R2-IN-07 | info | fixed | The question for session 2 in 08-18-PLAN.md now says "about a quarter fewer". Measured: from 10.1 to 7.5 sling kicks a minute |

Both rounds are spent. There is no third one.

Rounds closed on 033b087

Everything was measured again on that commit, see "Final" in 08-MEASUREMENTS.md. From here on nothing in src, scripts or index.html changes until the user has played the build.

## Points the earlier plans had left undecided

| From | Point | Answer |
|---|---|---|
| 08-01 | The table gates pass with the driver's tolerance at 0.02 | Fixed as R1-WR-02. On today's table it is the proof-box gate that passed on a stopped bat; the two table gates still made about 12,000 flips |
| 08-03 | A sling kicks on its inlane face | R1-WR-05, measured (8% of the sling kicks, one every 75 s of play) and fixed in `addb947` |
| 08-04 | PROJECT.md's row about sub-stepping | Fixed as R1-IN-08. The turning-hit floor of the gate at 0.2 m (87, needs 73.5) has enough room, because the runs are seeded |
| 08-06 | Two balls that touch, or touch the same bat, move each other; a smaller second ball raises the sub-step count for both | No defect. Real balls do the same, and both balls of the game have one size. It matters for the replays of Phase 11, so it is in that phase's planning notes |
| 08-07, 08-09 | The old-sling control has little room at 0.09 m | No finding. 1.31 against 1.1, seeded, at a size that does not ship |
| 08-09 | The right orbit is entered 4 of 144 times at 0.12 m, exactly the minimum | No finding. That size does not ship. 0.10 m gives 11 |
| 08-15 | The FLIP-04 gate no longer runs at 0.12 and 0.09 m | No finding. Neither ships, `flipper-tunnel.test.ts` runs both, and the gate's run at both was repeated by hand in this review: no failure |
| 08-15 | Recordings name the wrong ball; no test plays the scenarios | Fixed as R1-IN-04 |
| 06.3, 07 | Older ledgers still list items that are fixed in code | Task 3 of 08-18 names each one: 06.3 IN-02 to IN-07; 07 WR-01, WR-03, IN-02, IN-13, RS-01 to RS-04; the four open entries of 07's deferred-items.md. The one entry in this phase's own deferred-items.md is not in that plan. It is R1-WR-05, fixed in `addb947` |
