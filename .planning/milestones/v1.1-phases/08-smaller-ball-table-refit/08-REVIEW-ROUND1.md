---
phase: 08-smaller-ball-table-refit
round: 1
reviewed: 2026-12-23T19:00:00Z
depth: deep
diff_base: 915f609
reviewed_commit: 845bb8f
files_reviewed: 65
files_reviewed_list:
  - scripts/check.mjs
  - src/control/plunger-controller.ts
  - src/game/ball-search.table.test.ts
  - src/game/game-session.test.ts
  - src/game/reactive-elements.test.ts
  - src/game/reactive-elements.ts
  - src/game/reactive-table.test.ts
  - src/game/tuning.ts
  - src/game/v1-speeds.test.ts
  - src/harness/activity.test.ts
  - src/harness/containment.test.ts
  - src/harness/containment.ts
  - src/harness/drain-bot-a.gate.test.ts
  - src/harness/drain-bot-b.gate.test.ts
  - src/harness/drain-bot.test.ts
  - src/harness/drain-bot.ts
  - src/harness/flipper-tunnel.gate.test.ts
  - src/harness/flipper-tunnel.test.ts
  - src/harness/open-proof-box.ts
  - src/harness/pads.test.ts
  - src/harness/reactive-table-soak.gate.test.ts
  - src/harness/replay-record.ts
  - src/harness/replay-scenarios.ts
  - src/harness/replay-v1.test.ts
  - src/harness/replays.record.ts
  - src/harness/root-shot-v1.test.ts
  - src/harness/root-shot.test.ts
  - src/harness/root-shot.ts
  - src/harness/scripted-game.ts
  - src/harness/sling-pinch.test.ts
  - src/harness/soak.gate.test.ts
  - src/harness/soak.test.ts
  - src/harness/soak.ts
  - src/harness/table-gaps.test.ts
  - src/harness/table-gaps.ts
  - src/harness/table-soak.gate.test.ts
  - src/harness/target-records.test.ts
  - src/harness/target-records.ts
  - src/harness/trap-sweep.test.ts
  - src/harness/trap-sweep.ts
  - src/harness/v1-layout.ts
  - src/physics/ball-radius.test.ts
  - src/physics/ball-radius.ts
  - src/physics/collision-event.test.ts
  - src/physics/constants.ts
  - src/physics/planck-world.ts
  - src/physics/substep.test.ts
  - src/render/lamps.test.ts
  - src/render/palette.ts
  - src/render/sprites.ts
  - src/render/static-layer.test.ts
  - src/render/table-renderer.test.ts
  - src/render/table-renderer.ts
  - src/render/view-transform.test.ts
  - src/sandbox/ball-size.test.ts
  - src/sandbox/game-e2e.test.ts
  - src/sandbox/game.determinism.test.ts
  - src/sandbox/main.ts
  - src/sandbox/presentation.determinism.test.ts
  - src/sandbox/skill-shot-e2e.test.ts
  - src/table/resolve.test.ts
  - src/table/resolve.ts
  - src/table/spec.ts
  - src/table/table-world.test.ts
  - src/vite-env.d.ts
findings:
  critical: 0
  warning: 5
  info: 9
  total: 14
  necessity: 0
status: issues_found
---

# Phase 8: Code Review, Round 1 of 2

**Reviewed:** 2026-12-23T19:00:00Z
**Depth:** deep
**Files Reviewed:** 65 (`git diff 915f609..845bb8f`; `replay-v1.test.ts` is deleted, so only its removal was read)
**Status:** issues_found

## Summary

No defect was found that stops the 0.10 m table from shipping. The radius runs through one path from the build setting to the colliders, the drawing and the checks. Left and right mirror each other, probes and bot keep the game's step order, and neither `step()` nor `draw()` allocates anything new. No goal is missed, and `target-records.ts` is empty.

Two findings are about play on the shipped table: the center post now meets far fewer drains than in v1.0 (R1-WR-04), and a sling also fires at balls on its inlane side (R1-WR-05). The rest is about checks that accept more than they say, and about old text.

"Proven" means a run outside the repo or a run of the project's own tests. "Read" means it follows from the code alone.

These numbers were checked again and hold:

- The FLIP-04 gate's header: with CCD and sub-stepping off, 13, 36, 50 and 0 of 210 cases fail at 0.12, 0.10, 0.09 and 0.2 m. With only sub-stepping off, 1 fails at 0.2 m and none at the other sizes.
- 900 balls on dead bats with the kicks off (as after a tilt) left none stuck. The longest pause of a ball that later drained was 54 steps; the ball search waits 240.
- The full unit suite passes at 0.12 and at 0.09 m (1,707 passed, 1 skipped each).

## Warnings

### R1-WR-01: The ball setting accepts sizes the table does not work at

**Classification:** WARNING
**File:** `src/physics/ball-radius.ts:18`
**Evidence:** Proven, by running the whole-table checks at smaller sizes.
**Issue:** `BALL_RADIUS_MAX_M` is the largest size the table was built and checked for. The lower limit was left at 0.05 m, from the time before the refit, and no check ever ran below 0.09 m.

| Radius | What fails |
|---|---|
| 0.05 m | Resting spots on the table, more than 6 of 150 balls stuck, 44% of root flips clear, 4 cross shots knocked down, two balls in the chute lean 58° |
| 0.07 m | A spot beside each hinge that a ball leaves by only 10° (limit 12°), two balls in the chute lean 36° (limit 30°) |
| 0.08 m | Two balls in the chute lean 32° |

So a build at 0.05 m starts without a word and traps balls. The shipped page never sets this.
**Fix:** `BALL_RADIUS_MIN_M = 0.09`, with the same reason as the upper limit.

### R1-WR-02: The proof-box soak passes with a bat that stands still almost all the time

**Classification:** WARNING
**File:** `src/harness/soak.gate.test.ts:31`, `:74-76`; the same floor in `table-soak.gate.test.ts:29`, `reactive-table-soak.gate.test.ts:38`, `flipper-tunnel.gate.test.ts:70`
**Evidence:** Proven, with a copy of `soak.ts` in which `DRIVER_LIMIT_TOLERANCE` is 0.02, the value its own comment warns about.
**Issue:** `sweptCases` counts a case as soon as the bat swept once. A bat that stops after its first sweep therefore still counts.

| Gate | Flips, driver as it is | Flips at 0.02 | Swept cases at 0.02 (189 needed) | Result at 0.02 |
|---|---|---|---|---|
| Proof box | 13,882 | 305 | 192 | passes |
| Table | 15,480 | 12,162 | 193 | passes |
| Table with kicks | 15,600 | 12,175 | 199 | passes |

In the proof box that is 1.5 flips per case instead of 66. `soak.test.ts` would notice this cause, but not the gate, which is the proof.
**Fix:** Require a mean number of flips per case in all four gates. 40 is well under the lowest one today (66) and far above 1.5.

### R1-WR-03: 12 of the 152 root flips start with the ball inside the funnel wall

**Classification:** WARNING
**File:** `src/harness/root-shot.ts:152`, `:240-248`
**Evidence:** Proven, by measuring the room at each place and flipping from the places beside it.
**Issue:** The rest grid puts a ball 0.05 m along the bat. On the v1.0 table there is room for it. On the refit the funnel ends above the hinge, and the ball overlaps it by 5.9 mm at 0.10 m, 13.2 mm at 0.12 m and 1.2 mm at 0.09 m. The solver pushes it out before the flip. For its inlane drop the same file throws in this case, because it "would fake a launch".

It does not flatter the result. All 12 flips count as clear, and so do all 12 from the nearest place that has room (0.06 m, and 0.07 m at 0.12 m).

| | 0.12 m | 0.10 m | 0.09 m |
|---|---|---|---|
| Root share as reported | 82 of 148 = 55% | 83 of 152 = 55% | 82 of 152 = 54% |
| Without the 12 flips | 70 of 136 = 51% | 71 of 140 = 51% | 70 of 140 = 50% |

**Fix:** The drop rule is frozen, so it must not move. Say in the header of `root-shot.ts` that the place overlaps and what was measured.

### R1-WR-04: The center post meets 58% of the drains instead of 93%

**Classification:** WARNING
**File:** `src/table/spec.ts:573`
**Evidence:** Proven, with the bot's 800 balls on each table (v1.0 from `915f609`).
**Issue:** The post is a 0.09 m sensor at y = 5.8. It reaches a ball whose center passes within 0.09 m plus the ball's radius: 0.29 m in v1.0, 0.19 m now. The space between the troughs did not shrink with the ball.

| | v1.0 | 0.10 m |
|---|---|---|
| Drained balls that touched the post from above | 722 of 780 = 93% | 464 of 800 = 58% |
| Of those that drained within 7 s | 219 of 246 = 89% | 180 of 327 = 55% |

While the ball save runs, no ball is lost: one that misses the post is served again. But the kick back up the table, which is what the player sees of the save, now comes in about half of the cases.
**Fix:** A wider sensor (0.19 m restores the reach) or another height. Both change the table and the drawn post, so this is for the user to decide, not for this round.

### R1-WR-05: A sling also fires at balls on its inlane side, toward itself

**Classification:** WARNING
**File:** `src/game/reactive-elements.ts:488`; `src/game/tuning.ts:82`
**Evidence:** Proven, with the bot's 800 balls on each table.
**Issue:** This is the open item in `deferred-items.md`; how often it happens was unknown. A hit is accepted within 0.05 m of the kick face, its ends included. Near the sharp top vertex that takes in 0.13 m of the vertical inlane face. The kick follows the kick face's normal, so it drives the ball into the sling, scores 500 points and lights the face.

| | v1.0 | 0.10 m |
|---|---|---|
| Sling kicks | 2,828 | 1,762 |
| From the inlane face | 115 = 4% | 142 = 8% |
| One every | 109 s of play | 75 s of play |

Six steps later the ball moves away from the sling at 1.7 m/s (median), so it looks like a bounce. Nothing gets stuck or passes through.
**Fix:** Accept a sling hit only when the ball's center lies in front of the kick face's line. This changes which hits score and kick on the table the user has played, and tests pin today's behavior on purpose.

## Info

### R1-IN-01: The reach probe starts 12 of 144 flights per bat inside the funnel wall

**File:** `src/harness/pads.test.ts:169`, `:217`
**Evidence:** Proven.
**Issue:** The same overlap as R1-WR-03, for places from 0.02 to 0.05 m, up to 28 mm deep. At 0.12 m it is 15 flights. None of them reaches a reserved place: without them every count of the bank, the saucer and both orbits stays the same at all three sizes.
**Fix:** Skip a place without room, and print how many flights were made.

### R1-IN-02: A seeded drop may start inside a bumper

**File:** `src/table/table-world.test.ts:541`
**Evidence:** Read. A point at a bumper's center has `abs(0 - 0.22) = 0.22`, which is not below the clearance of 0.15.
**Issue:** The test measures the distance to the bumper's rim. With the 0.2 m ball the clearance (0.25 m) covered the whole bumper. With a 0.10 m ball the inner 0.07 m counts as free. Today's seed does not draw such a point. `trap-sweep.ts` measures from the center for this reason.
**Fix:** Compare the distance to the center with the bumper's radius plus the clearance.

### R1-IN-03: The trap sweep does not mind balls that end in the chute

**File:** `src/harness/trap-sweep.test.ts:73`
**Evidence:** Read.
**Issue:** Balls that fall back into the chute count neither as stuck nor as drained, and only one drained ball is required. A change that sends most drops into the chute would leave little to check and still pass. Today it is 0 to 2 of 150.
**Fix:** Require that at least 90% of the balls drain.

### R1-IN-04: The recordings name the wrong ball, and no ordinary test plays the scenarios

**File:** `src/harness/replays.record.ts:81`; `src/harness/replay-scenarios.ts:38`
**Evidence:** Read; both were reported by 08-15.
**Issue:** Every v1.1 recording will say `ballRadius=0.1`. Three scenarios play a 0.2 m ball and `soak-cases` plays both. The recordings are never written again after 08-18, so the header has to be right the first time. Until then no test in `npm test` runs the nine scenarios, and a broken one would show only when recording.
**Fix:** Let each scenario name the balls it plays and write them to the header. Add a test that runs all nine and compares the balls that were really added.

### R1-IN-05: The soaks say 60 m/s is ten times what play reaches

**File:** `src/harness/soak.ts:66`, `src/harness/soak.gate.test.ts:26`, `src/harness/table-soak.gate.test.ts:13`, `:24`, `src/harness/reactive-table-soak.gate.test.ts:16`, `:33`, `src/harness/soak.test.ts:32`, `:52`, `src/harness/flipper-tunnel.test.ts:159`
**Evidence:** Proven. The bot's fastest ball reached 16.7 m/s, and 18.4 m/s in 08-04.
**Issue:** The text gives the ball's real maximum as about 6 m/s. A flip alone is faster than that. The soaks launch at 36 to 60 m/s, so they still lie above play, but by a factor of 2 to 3.
**Fix:** Give the measured number.

### R1-IN-06: Comments that describe v1.0's table as today's

**File:** see the list
**Evidence:** Read.
**Issue:**
- `src/table/spec.ts:189`: the cabinet is 2 : 1 now, not 1.9 : 1.
- `src/table/spec.ts:517-518`: the bumpers are called inert, "no kick and no score this phase". They have kicked since Phase 4.
- `src/physics/constants.ts:268`, `:298`: the chute is 4.4 m from the plunger to its top, not 4.3 m.
- `src/physics/planck-world.ts:304-306`: two sub-steps at full bat speed. With the 0.10 m ball it is three.
- `src/game/tuning.ts:189-192`, `:213-216` and `src/game/game-session.ts:66`: a hinge pocket holds a ball. The refit has none.
- `src/control/plunger-controller.ts:128-130`: the reason is that v1.0 "would not replay bit for bit". That comparison was retired in 08-13.

**Fix:** Correct the text.

### R1-IN-07: One dead export and one stray doc comment

**File:** `src/harness/replay-record.ts:37`; `src/render/palette.ts:134`
**Evidence:** Proven by search.
**Issue:** Nothing uses `V1_META` since the v1.0 comparison is gone; the nine v1.0 files carry their own headers. In `palette.ts` two doc comments follow each other, so the first belongs to nothing.
**Fix:** Remove the constant. Make the first comment an ordinary one.

### R1-IN-08: PROJECT.md says nothing shows that sub-stepping works

**File:** `.planning/PROJECT.md:115`
**Evidence:** Read.
**Issue:** 08-04 added the control that shows it: without sub-stepping 140 of 1,000 balls change sides of a sweeping bat at 0.10 m, with it none do. The row still asks for a second look in Phase 8, and gives N ≤ 4, which holds for the 0.2 m ball only.
**Fix:** Correct the row.

### R1-IN-09: The size note of `npm run check` is out of date

**File:** `scripts/check.mjs:47`
**Evidence:** Proven, by running the suite at both sizes.
**Issue:** The note says the full suite last passed at 0.12 and 0.09 m in 08-10. 08-13 to 08-15 changed many tests since. It does pass today.
**Fix:** Name this plan, after a last run on the fixed code.

---

_Reviewed: 2026-12-23T19:00:00Z_
_Reviewer: Claude (executor of 08-16, by the rules of gsd-code-reviewer)_
_Depth: deep_
