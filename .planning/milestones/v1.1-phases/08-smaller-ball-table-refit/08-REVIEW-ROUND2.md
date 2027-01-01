---
phase: 08-smaller-ball-table-refit
round: 2
reviewed: 2026-12-23T22:05:00Z
depth: deep
diff_base: a1792e5
reviewed_commit: 14f33df
files_reviewed: 53
files_reviewed_list:
  - scripts/check.mjs
  - src/app/collision-router.test.ts
  - src/control/plunger-controller.ts
  - src/game/game-session.test.ts
  - src/game/game-session.ts
  - src/game/high-score.test.ts
  - src/game/reactive-elements.test.ts
  - src/game/reactive-elements.ts
  - src/game/reactive-table.test.ts
  - src/game/tuning.ts
  - src/game/v1-speeds.test.ts
  - src/harness/drain-bot.ts
  - src/harness/flipper-tunnel.gate.test.ts
  - src/harness/flipper-tunnel.test.ts
  - src/harness/pads.test.ts
  - src/harness/reactive-table-soak.gate.test.ts
  - src/harness/replay-record.ts
  - src/harness/replay-scenarios.test.ts
  - src/harness/replay-scenarios.ts
  - src/harness/replays.record.ts
  - src/harness/root-shot.ts
  - src/harness/save-post-a.gate.test.ts
  - src/harness/save-post-b.gate.test.ts
  - src/harness/save-post.ts
  - src/harness/soak.gate.test.ts
  - src/harness/soak.test.ts
  - src/harness/soak.ts
  - src/harness/table-soak.gate.test.ts
  - src/harness/trap-sweep.test.ts
  - src/physics/ball-radius.test.ts
  - src/physics/ball-radius.ts
  - src/physics/collision-event.test.ts
  - src/physics/constants.ts
  - src/physics/planck-world.ts
  - src/physics/types.ts
  - src/render/contact-flash.test.ts
  - src/render/effects.ts
  - src/render/lamps.test.ts
  - src/render/lamps.ts
  - src/render/palette.ts
  - src/render/particles.test.ts
  - src/render/save-post.test.ts
  - src/render/sprites.ts
  - src/render/static-layer.test.ts
  - src/render/table-renderer.test.ts
  - src/render/table-renderer.ts
  - src/render/view-transform.ts
  - src/sandbox/debug-draw.ts
  - src/sandbox/presentation-observer.test.ts
  - src/table/resolve.test.ts
  - src/table/resolve.ts
  - src/table/spec.ts
  - src/table/table-world.test.ts
findings:
  critical: 0
  warning: 0
  info: 7
  total: 7
  necessity: 0
status: issues_found
---

# Phase 8: Code Review, Round 2 of 2

**Reviewed:** 2026-12-23T22:05:00Z
**Depth:** deep
**Files Reviewed:** 53 (`git diff a1792e5..14f33df` in src, scripts and index.html)
**Status:** issues_found

## Summary

This round covers the fixes of round 1 and the two changes the user decided on afterwards: a sling fires only on its front (`addb947`), and the ball save has a wide bar with an aimed kick (`3a63008`). The reviewer wrote none of this code.

No defect was found in how the game plays. Nothing here asks for a change of geometry, speed or feel. The seven findings are about text and records that say something inexact; two of them concern numbers the user reads or that a later phase could build on.

"Proven" means a run on a copy of the repo outside the working tree. "Read" means it follows from the code.

## Were the fixes of round 1 real?

Each fix was taken out in a copy, and its test was run there.

| Id | Its test without the fix | Verdict |
|---|---|---|
| R1-WR-01 | Seen failing: 14 of 19 cases in `ball-radius.test.ts` with the lower limit at 0.05 | Holds |
| R1-WR-02 | Seen failing: with the driver's tolerance at 0.02 the proof-box gate stops at 305 flips of 7,560. With the flip floor at 0 the same run passes | Holds |
| R1-WR-03 (rejected) | Not a fix. With the place moved from 0.05 to 0.06 m, where there is room, the root share is 83 of 152 again | The reason holds |
| R1-WR-04 | Seen failing: the round post brings back 42.4% and 44.2%, and both `save-post` gates need 67% | Holds |
| R1-WR-05 | Seen failing: 6 cases in `reactive-elements.test.ts` and `reactive-table.test.ts` without the line that checks the side | Holds |
| R1-IN-01 | No test can fail: the fix is in a test and changes what it flips. Without it 144 flips per bat instead of 132, and the same number of hits on every reserved place | Holds |
| R1-IN-02 | No test failed before either. The old rule accepts a drop at a bumper's center, the new one refuses it (worked out by hand) | Holds |
| R1-IN-03 | Seen failing: with half of the drops placed over the chute, 70 to 78 of 150 balls drain and all three sweeps fail. Without the new floor the same sweeps pass | Holds |
| R1-IN-04 | Seen failing: 4 of 9 scenarios when every one names the table's ball | Holds |
| R1-IN-05, R1-IN-06 | Comments only, read against the code and the measurements | Hold, but see R2-IN-04 |
| R1-IN-07 | Dead code. Nothing refers to `V1_META`, and typecheck and lint pass | Holds |
| R1-IN-08 | Text in PROJECT.md. 140 of 1,000 is what `flipper-tunnel.test.ts` prints | Holds |
| R1-IN-09 | Text. The suites at the other two sizes run once more in the final measurement | Holds |

No row of round 1 is left with a later phase. The point that Phase 11 must know about (two balls move each other) is in its section of ROADMAP.md, and 08-18 names every item of the older ledgers.

## What was looked at closely

**The ball's center in a collision event** (`planck-world.ts:432-436`, `reactive-elements.ts:497`)

- One consumer reads it: the sling rule. It costs two assignments per event into a pooled record and allocates nothing.
- It cannot be stale. It is written for every event, before anything can read it. Over 800 balls and 212,583 events it never lay off the ball's path in that step, and in solid hits it was 0.091 to 0.124 m from the contact point (radius 0.10 m).
- No hit on the face is refused by mistake. In 1,313 hits from the front and 366 from behind, none of the refused ones had the ball beside the face.

**The bar's kick** (12,000 balls thrown at the bar from above, from the side, from below and at random, at up to 19 m/s, with the bats at rest and raised)

- Every kick points exactly at the aim point and always upward. No ball got two kicks, and none was kicked with the save off, while the rules were not live, or when it met the bar from below its center line. No ball crossed the bar unseen, and none escaped.
- A second touch never kicks (2,781 cases).
- From the side the kick rarely helps: of 1,546 such balls 10 came back above the bats, because a bat is in the way. They lose nothing, since the grace serves them again. In the bot's play this is part of the known gap between 90% met and 77% sent back.

**Drawn against sensed:** `save-post.test.ts` checks 48 points of the drawn outline to 1 mm. In screenshots of the built page at 1440 x 900 the lit ring and its glow are even, with no seam where the three parts of the glow meet, and the bar lies clear of bats, walls and drain line.

**The two new gates:** the floor of 67% fails for the round post (42 and 44%) and for the bar without the aim (44 and 46%). The other limit is weak, see R2-IN-03.

**The trough test that asks for less:** the stricter old form still passes at 0.10 and 0.09 m and fails at 0.12 m only. What it no longer asks for is a touch that the rules ignore, so nothing is lost at the size that ships.

**The 20 of 800 balls at 0.12 m:** the cause is now proven, see R2-IN-06.

## Info

### R2-IN-01: The event's center is not the one at the moment of the hit

**File:** `src/physics/types.ts:141`
**Evidence:** Proven.
**Issue:** The comment says "the ball's center at the contact". The engine reports a solid contact after it has moved the ball for that step. At the tip of a sling this decides the outcome: in 29 of 1,679 hits the ball changed sides of the face's line within the step.
Judging by the later position is right, because the kick is also applied there. Only the comment is wrong.
**Fix:** Say that for a solid contact it is the center after the engine has solved the hit.

### R2-IN-02: "22% came back" is the number for a different kick than the text names

**File:** `src/table/spec.ts:400-403`; `08-MEASUREMENTS.md`, "Round 2"
**Evidence:** Proven, 800 balls.
**Issue:** The text says a kick "straight away from the bar" brings back 22%. That is the number for a kick away from the bar's center, the law the round post had. Straight away from the bar is something else and does better:

| Kick | Sent back, of 340 |
|---|---|
| Toward the aim point, as built | 261 = 77% |
| Straight away from the nearest point of the bar, or straight up | 152 = 45% |
| Away from the bar's center | 75 = 22% |

The choice of the aim stands.
**Fix:** Name the kick correctly and add the second number.

### R2-IN-03: The gates' limit on balls taken out of play does not notice a bar that is too high

**File:** `src/harness/save-post-a.gate.test.ts:26`, `src/harness/save-post-b.gate.test.ts:26`
**Evidence:** Proven.
**Issue:** With the bar 0.1 m higher, a full ball radius, the gates count 2 and 5 balls taken, and 6 are allowed. Both pass, and the share sent back even rises to 85 and 88%.
**Fix:** None in the gate. `save-post.test.ts` fails twice on that bar: it pins the height to the lowest ball a bat can play, to less than a billionth of a meter. Say so beside the limit, so that nobody relies on the gate for it.

### R2-IN-04: "At least twofold" is just short of two

**File:** `src/harness/soak.ts:68-69`
**Evidence:** Read. The slowest launch is 0.6 x 60 = 36 m/s, and 36 / 18.4 = 1.96.
**Fix:** "about twofold or more".

### R2-IN-05: Four comments run past the line width

**File:** `src/game/reactive-elements.ts:24`, `:56`; `src/physics/planck-world.ts:446`; `src/render/sprites.ts:73`
**Evidence:** Read. Text was added without wrapping the lines again. Prettier leaves comments alone.
**Fix:** Wrap them.

### R2-IN-06: The cause of the 20 balls that play differently at 0.12 m was only assumed

**File:** `08-MEASUREMENTS.md`, "Round 2"
**Evidence:** Proven. All 20 were played on the round post and on the bar, and compared after every step.
**Issue:** Ball and bats are the same to the last bit until the ball reaches the right bat. In all 20 the engine at that point lists the bat's shapes (core, hinge end, tip) in another order, and it works through contacts in that order. The new sensor has another size, which changes the order in which the engine finds pairs. The bar itself does nothing to these balls.
So the assumption was right. It does not concern the size that ships: there all 800 balls are the same.
**Fix:** Record it as proven.

### R2-IN-07: The user is about to be told a wrong number about the slings

**File:** `08-18-PLAN.md:167`; `STATE.md:252`
**Evidence:** Proven, the bot's 800 balls with and without the fix.
**Issue:** The text says "22% fewer sling kicks". 22% is the share of the old kicks that came from behind the face. The number of kicks fell by more, because the balls also run differently since: from 10.1 to 7.5 a minute, which is 25% fewer.
**Fix:** Say "about a quarter fewer".

---

_Reviewed: 2026-12-23T22:05:00Z_
_Reviewer: Claude (executor of 08-17, by the rules of gsd-code-reviewer)_
_Depth: deep_
