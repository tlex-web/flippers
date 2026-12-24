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
| 06.3, 07 | Older ledgers still list items that are fixed in code | Each one has a row under "Items other phases handed over" below. The one entry in this phase's own deferred-items.md is R1-WR-05, fixed in `addb947` |

## Items other phases handed over

Written in 08-18, after the user approved the table. Each commit was looked up and its result checked in today's code. All 18 are closed. The ledgers of 06.3 and 07 keep their old text; this table is the later word on these rows.

| Id | What it was | Disposition | Commit |
|---|---|---|---|
| 06.3 IN-02 | Rest flips are sorted by where the ball was placed, not by where it is at the flip | closed, documented | `5a639da`. The sorting stays, because the v1.0 count and the 50% goal were made with it. The header of `root-shot.ts` says so, and the probe prints how many flips would change group |
| 06.3 IN-03 | A hit just past the sling's right corner kicks, and the comment denied it | fixed | `f7d3611`. Tests at 0.03, 0.048, 0.051 and 0.1 m from the corner, and a true comment. Since `addb947` the inlane face no longer kicks at all |
| 06.3 IN-04 | Sling tests placed the ball for the old sling | fixed | `f7d3611`. The positions follow the table |
| 06.3 IN-05 | The sling's corners had outdated names | fixed | `52dfaae`. Right corner, inner face, and a note about the 9.6 degree spike |
| 06.3 IN-06 | `kickFace` was checked only at runtime, and an arc would shift it | fixed | `c5a9a09`. A type of its own with a required `kickFace`; the resolver refuses arcs |
| 06.3 IN-07 | A sling without a kick face was skipped silently | fixed | `c5a9a09`. The constructor throws |
| 07 WR-01 | The sub-stepping control worked through the wrong bat | fixed | `5d707f3`. A control with a bat that is already sweeping: at 0.10 m, 140 of 1,000 balls get through without sub-stepping and none with it (CCD off) |
| 07 WR-03 | No soak gate drove the right bat | fixed | `8fd9ddf`, `609f343`. All four gates drive and aim at both |
| 07 IN-02 | `addBall` took any radius, and a small ball got too few sub-steps | fixed | `32dc017`. A bad radius throws, and sub-steps follow the smallest live ball |
| 07 IN-13 | The soak driver stalled for a second reason | fixed | `8fd9ddf`, `609f343`. The bat turns around by its position; 210 of 210 cases sweep |
| 07 RS-01 | Resting spot beside the left hinge, 0.10 m | fixed | `52dfaae`. The pocket is gone. `table-gaps.test.ts` (`17e50d5`) finds it again on the v1.0 hinge |
| 07 RS-02 | Resting spot beside the right hinge, 0.12 m | fixed | the same |
| 07 RS-03 | Resting spot beside the right hinge, 0.10 m | fixed | the same |
| 07 RS-04 | Resting spot beside the right hinge, 0.09 m | fixed | the same |
| 07 deferred-items | FLIP-04's fast hit met a bat that was held still | fixed | `8a1085b` |
| 07 deferred-items | FLIP-04 missed a ball that sinks through a bat | fixed | `5d707f3`, `8a1085b` |
| 07 deferred-items | The soak driver left its bat at rest | fixed | `8fd9ddf`, `609f343` |
| 07 deferred-items | Two comments with outdated numbers | fixed | `e61c3b9` |

The pending todo `2026-11-24-rescale-bat-to-ball-for-root-shots` is answered by BALL-02: 83 of 152 root flips clear the sling (55%), against 10 of 142 on v1.0, and no flip from mid-bat to the tip fails on its own sling. `/gsd-execute-phase` closes it by itself.

## Handed on to later phases

| Owner | Item |
|---|---|
| Phase 9 | 07 IN-10: move the copied composition of `main.ts` into one shared harness function before the wiring changes |
| Phase 9 | The final place of the saucer. The space at (1.45, 4.35) is a default that the user did not comment on, and nobody has tested capture or eject there |
| Phase 9 | The cross-shot cap (at most 30 contacts, 2 knocked down), if the drop bank changes it. Today it is 17 and 0 |
| Phase 9 | `replay-v11.test.ts` fails when the path of a recorded ball differs from the approved table, also when a new target causes it. It does not see a change in a place that no recorded ball reaches. `approved-table.test.ts` covers that for the approved elements and rule values: new ones are allowed, changed or missing ones fail. A difference has to be explained, and the stored files are never written over |
| Phase 11 | A second ball needs a reset of the ball save |
| Phase 11 | The chute stacks two balls, one above the other, so nothing may launch while a second one waits there |

All six are in the planning notes of their phase in ROADMAP.md.

## The automatic review after this phase

It writes to `08-REVIEW.md` and `08-REVIEW-DISPOSITION.md`, never to this file. The session that runs `/gsd-execute-phase 8` owns what it finds. Before that session marks the phase complete, every finding ends as `fixed`, as `skipped` with a reason, or as `deferred` to Phase 9 by name. It is one pass with no review after it, so the cap of 2 rounds holds. The full rule is in `08-18-SUMMARY.md`.
