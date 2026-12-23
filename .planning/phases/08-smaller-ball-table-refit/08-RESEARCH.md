# Phase 8: Smaller Ball & Table Refit - Research

**Researched:** 2026-12-23, against `6ddb732`
**Domain:** pinball table geometry, Planck.js 1.5.1 contact behaviour, headless measurement
**Confidence:** HIGH for the geometry, trap and test findings (measured), MEDIUM for the drain rate (a scripted player, not a person), LOW for feel (nobody has played a refitted table)

**How to read the numbers.** Each one is marked:

- **[M]** measured by me in a scratch copy. The script and seed are in [Measurement Record](#measurement-record).
- **[Q]** quoted from a project document.
- **[E]** estimated by hand.

<user_constraints>
## User Constraints

**There is no CONTEXT.md.** Discussion was skipped (`--auto`). These are the constraints that ROADMAP.md, REQUIREMENTS.md and STATE.md record. Everything else in this document is a recommendation, and the choices that belong to the user are in [Open Questions](#open-questions-resolved).

### Locked (from the project documents)

- The user picks the radius by playing builds at 0.12, 0.10 and 0.09 m, with the refitted slings in place (BALL-01, criterion 1). 0.09 m is the floor.
- BALL-02: at least 50% of root flips (d < 0.25 m) clear in the 06.3 probe, and mid-bat-to-tip flips keep zero own-sling failures. If the best refit falls short, stop and give the user the measured share, the no-sling ceiling and the options. Do not lower the target quietly.
- Bat length stays 0.5 m ("Longer bats" is out of scope, decided 2026-12-22).
- Ball size, slings, hinges, hinge pockets, lanes, drain gap and chute width are one change, tuned together.
- Bumpers keep a 0.22 m radius. Fix this before anyone compares sizes by eye.
- The hidden world step in `addBall` is removed in its own commit, before the size changes. Fallback: skip it only while another ball is live.
- Before the size changes: the WR-01 sub-stepping control, the soak driver and both-bat drive (WR-03, IN-13), and the side-of-bat check. Changes to launches or bat driving in `soak.ts` are opt-in.
- Re-prove each deliberately failing control at the new size before trusting its partner. Sort failing tests one by one; never bulk-update expected values.
- v1.0 recordings are never regenerated to make a check pass.
- Phase-close rule: every review finding fixed, rejected with a reason, or given to a named later v1.1 phase. Review rounds are capped at planning time. The whole-table gap table and trap sweep are re-run after geometry changes.
- User approval by hand at 60 and 144 Hz after the last geometry change (BALL-04).

### Claude's Discretion

- The refit geometry, how it is measured, plan and wave structure, number of refit and review rounds.

### Deferred Ideas (OUT OF SCOPE)

- Building the drop bank, saucer, spinner and orbit sensors (Phase 9). Only their space is reserved here.
- One shared game composition for the harness (07 IN-10, Phase 9).
- Ball speed trail (BALL-07), live ball search, longer bats, three or more balls.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research support |
|----|-------------|------------------|
| BALL-01 | User picks the radius from 0.12, 0.10, 0.09 m builds | [Candidate layouts](#candidate-layouts-one-per-size): one refitted layout per size, so each build is judged on its own table |
| BALL-02 | At least 50% of root flips clear; zero own-sling failures mid-bat to tip | [Root shots](#root-shots-ball-02): reached at every size, 54 to 55%, with 0 own-sling failures |
| BALL-03 | Speeds match v1.0 | Already stored as speeds in Phase 7. I confirmed only the launch: the same charge reaches the same lanes at every size, see [Chute](#chute-width). The other speeds need the test listed under Wave 0 |
| BALL-04 | User approves feel and drain rate at 60 and 144 Hz | [Drain rate](#drain-rate): the tip gap that matches v1.0 is about 1.7 ball widths |
| BALL-05 | No escape, no stuck ball, controls still fail, at most 6 of 150 idle drops | [Traps](#traps-and-the-gap-table): 0 of 3,600 on each candidate layout; [Test triage](#test-triage) |
| BALL-06 | Ball easy to follow | [Visibility](#ball-visibility-ball-06) |
</phase_requirements>

## Summary

The refit works in the prototype, and the 50% target is reachable at all three sizes. Two geometry changes do almost all of it. First, move the slings about 0.3 m outward: with a smaller ball the 0.86 m inlane is far wider than it needs to be. Second, extend the funnel wall over the hinge, which removes the pocket where every known resting spot sits. On the prototype layouts 54 to 55% of root flips clear, mid-bat-to-tip flips have no own-sling failure, and 0 of 3,600 idle-bat drops get stuck **[M]**.

The 50% figure is close to its ceiling for a reason the roadmap did not know. About half of the probe's "root flips" on a refitted table are fired while the ball is still on the funnel wall and has not reached the bat. Those can never clear, slings or not. Of the flips where the ball is on the bat, 100% clear on the refit, against 6% in v1.0 **[M]**. So the margin over 50% is only 4 to 5 points, and it moves with where the probe drops its ball. Fix the probe's drop rule before the refit, and report both numbers.

The `sling-pinch` failure behind the hidden step is not a pinch. The ball never touches a sling before the flip. Taking the slings out for the control table changes the order in which Planck handles two simultaneous bat contacts, so the test compares two balls in different places. A control that keeps the slings as sensors gives a ratio of 1.000 everywhere **[M]**. The step can be removed.

**Primary recommendation:** derive the lower table from the ball radius (tip gap 1.7 ball widths, chute one ball width plus 0.1 m, slings at x = 0.56, funnel end at the hinge plus (0.02, -0.12)). Let the user play the three refitted sizes in one session, then freeze. Plan 2 refit rounds and 2 review rounds.

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
|------------|-------------|----------------|-----------|
| Table geometry and clearance rules | `src/table/spec.ts` (static data) | `src/table/resolve.ts` | One source for colliders, containment and drawing |
| Ball radius, hidden step, radius check | `src/physics/` | build setting (`ball-radius.ts`) | Only `planck-world.ts` imports Planck |
| Root-shot, trap, gap and drain measurements | `src/harness/` (Node only) | none | Must never ship in the browser bundle |
| Ball look | `src/render/` | `palette.ts` | Presentation only; the simulation never reads it |
| Table fit on narrow screens | `src/render/view-transform.ts` | `src/ui/` | Follows cabinet width, which changes with the chute |

There is no server, storage or network part to this phase.

## Standard Stack

Nothing to add. Installed and fixed by the project: Planck.js 1.5.1, TypeScript 5.9.3, Vite 8.4.5, Vitest 4.1.12 **[Q: 07-VALIDATION.md, package.json]**. No library was looked up for this phase, because it is all first-party geometry and tests.

## Package Legitimacy Audit

Not applicable: this phase installs no packages.

## Geometry Inventory

Every value below was read this session in `src/table/spec.ts` and `src/physics/constants.ts`. The right-hand side is derived with `mirrorX` / `mirrorPath`, so only left-hand values exist.

| Parameter | Today, verbatim | Where | What depends on it |
|---|---|---|---|
| Hinge | `LEFT_PIVOT: Vec2 = { x: 0.69, y: 5.45 }` | spec.ts:343 | Tip gap, funnel end, trough top, drain sensor, sling clearance, root shots |
| Funnel | `{ x: 0.0, y: 4.5 }`, `{ x: 0.6, y: 5.37 }` | spec.ts:346-349 | Hinge pocket, inlane width, inlane sensor (derived through `leftFunnelXAt`) |
| Sling | `{ x: 0.86, y: 3.85 }`, `{ x: 0.86, y: INLANE_Y }`, `{ x: 0.944, y: 4.102 }` | spec.ts:316-320 | Root shots, inlane width, kick face (`SLING_KICK_FACE = 2`, line 327) |
| Inlane sensor | right end `{ x: 0.84, y: INLANE_Y }`, `INLANE_Y = 4.6` | spec.ts:301, 363-366 | Must stay 0.02 m left of the sling face. **0.84 is a literal** |
| Trough | `{ x: 0.62, y: 5.62 }`, `{ x: 1.05, y: HEIGHT_M }` | spec.ts:369-372 | Space behind the bat, drain sensor ends |
| Drain sensor | `{ x: 0.86, y: DRAIN_Y }`, `{ x: 2.04, y: DRAIN_Y }`, `DRAIN_Y = 6.05` | spec.ts:228, 467-468 | Must follow the trough. **Literals** |
| Center post | `{ x: PLAYFIELD_CENTER_X, y: 5.8 }`, radius `0.09` | spec.ts:477 | Ball-save kickback |
| Chute | `CHUTE_X = 2.9`, `WIDTH_M = 3.4` | spec.ts:176, 217 | Lane width 0.5 m, ball-save start, cabinet arc, view fit |
| Plunger rest | `{ x: 3.15, y: HEIGHT_M - BALL_RADIUS_M }` | spec.ts:234 | **x is a literal**; it must become the middle of the chute |
| Cabinet top-right arc | center `{ x: 2.4, y: 1.0 }`, radius 1.0 | spec.ts, element 100 | **Literal**; must become `WIDTH_M - 1` |
| Bumpers | `BUMPER_RADIUS_M = 1.1 * BALL_RADIUS_M` | spec.ts:250 | Set to 0.22 |
| Bat | `FLIPPER_LENGTH_M = 0.5`, `FLIPPER_HALF_WIDTH_M = 0.07`, rest and raise angles `Math.PI / 8` and `-Math.PI / 8` | constants.ts:128, 137, 195, 205 | Unchanged |

**Must change together:** hinge, funnel end, trough and drain sensor (one group); sling and inlane sensor; chute width, `PLUNGER_REST.x`, `WIDTH_M` and the top-right arc.

**The resting tip gap** is `2 * (1.45 - pivotX - 0.43 * cos(22.5 deg)) - 0.14`, which is 0.585 m today **[M]**. The comment at spec.ts:377 still says about 0.46 m.

**Comments the refit makes wrong**, to fix in the same commits: spec.ts:313 (the "Δ 0.40 traps a dead-flipper ball" warning is about the hinge pocket, which goes away), spec.ts:377, the wedge rule text above `TABLE_SPEC`, `containment.ts:167` and `soak.ts:681` (19 degrees, really about 14), `plunger-controller.ts:129`.

## Candidate Layouts, One per Size

These are the first prototype layouts, which also went through the full suite and the gates. Same shape at each size; only three values follow the radius.

| | v1.0 | 0.12 m | 0.10 m | 0.09 m |
|---|---|---|---|---|
| Hinge x (y stays 5.45) | 0.69 | 0.78 | 0.81 | 0.825 |
| Tip gap at rest | 0.585 m = 1.46 balls | 0.405 = 1.69 | 0.345 = 1.73 | 0.315 = 1.75 |
| Chute width | 0.50 | 0.34 | 0.30 | 0.27 |
| Funnel end | hinge + (-0.09, -0.08) | hinge + (0.02, -0.12) | same | same |
| Sling, as x of face / corner | 0.86 / (0.944, 4.102) | 0.56 / (0.644, 4.102) | same | same |
| Trough | separate wall | joined to the funnel end behind the hinge, then hinge + (-0.07, 0.17), then hinge + (0.36, 0.95) | same | same |
| **Root flips that clear** | 10/139 = 7% | **81/148 = 55%** | **83/152 = 55%** | **82/153 = 54%** |
| Same with no slings (ceiling) | 85% | 58% | 57% | 56% |
| Root flips with the ball on the bat | 6/100 = 6% | 77/77 | 78/78 | 78/78 |
| Own-sling failures, mid-bat to tip | 0 | 0 | 0 | 0 |
| Opposite-sling contacts / knocked down | 30 / 2 | 17 / 0 | 17 / 0 | 17 / 0 |
| Idle drops stuck after 40 s | 6, 8, 8 of 150 | 0 of 3,600 | 0 of 3,600 | 0 of 3,600 |
| Bot ball time, mean | 14.5 ± 0.6 s | 16.5 ± 0.9 s | 14.7 ± 0.8 s | 13.5 ± 0.7 s |
| Bot ball time, median | 10.3 s | 10.2 s | 9.9 s | 9.4 s |

All **[M]**. The candidate columns include a standing drop bank, and the hidden step is off except in the two bot rows. The v1.0 column has neither change.

**As formulas.** Use these; I ran them at their exact values:

- hinge x = `0.9827 - 1.7 * r`, which keeps the gap at 1.7 ball widths
- chute width = `2 * r + 0.1`, the rule v1.0 already documents ("the v1.0 ball's diameter (0.4) + 0.1"). It gives 0.34, 0.30 and 0.28

| Formula layout, hidden step off **[M]** | 0.12 m | 0.10 m | 0.09 m | v1.0 |
|---|---|---|---|---|
| Hinge x / tip gap | 0.7787 / 0.408 | 0.8127 / 0.340 | 0.8297 / 0.306 | 0.69 / 0.585 |
| Root flips that clear (own-sling failures) | 82/148 = 55% (0) | 83/152 = 55% (0) | 82/152 = 54% (0) | 7% (0) |
| Bot ball time, mean, 400 balls | **14.3 ± 0.7 s** | **14.3 ± 0.7 s** | **14.4 ± 0.7 s** | **14.5 ± 0.6 s** |
| Idle drops stuck after 40 s | 0 of 3,600 | 0 of 3,600 | 0 of 3,600 | 6 to 8 of 150 |

A larger sling also passes: face x = 0.50 and corner (0.65, 4.225), a kick face about 0.40 m long instead of 0.27. It clears 52 to 53%, and bot balls last 13 to 22% longer because the ball meets more slings. At 0.10 and 0.09 m it knocks 5 and 6 opposite-sling shots down, above today's cap of 2 (`MAX_OPP_DOWN`) **[M]**. Start with the small one.

## Root Shots (BALL-02)

### The probe

`src/harness/root-shot.test.ts`, in the unit suite. No random numbers.

```bash
npx vitest run src/harness/root-shot.test.ts                              # shipped size
VITE_BALL_RADIUS_M=0.10 npx vitest run src/harness/root-shot.test.ts      # another size
```

One table takes 3 to 13 s; the file's four cases take about 25 s. It prints a `[root-shot]` line per table. My standalone copy reproduces it exactly on the v1.0 layout: 10/139, 43/196, 60/198 and 40/180 at 0.2, 0.12, 0.10 and 0.09 m **[M]**. These differ slightly from one row in the milestone research (63/198 at 0.10), which used constant mass.

A "root flip" is either one of 48 flips with the ball placed on the bat (d = 0.05 to 0.2), or any flip of a ball dropped down the inlane that is short of d = 0.25 at that moment.

### Two things about the metric

1. **Below 0.2 m on the old layout, the ball sat in the hinge pocket.** At 0.10 m, all 150 inlane flips counted as root flips, because the ball had not left the hinge by the last flip step. So the 17 to 32% range quoted in the roadmap mostly describes a ball stuck at the hinge, not a shot.
2. **On the refit, about half the sample has not reached the bat.** Those 71 to 75 flips are fired with the ball still on the funnel (`along` below 0). They fail with no slings too. That is why the ceiling falls from 85% to about 57% although every real shot clears.

**Keep the BALL-02 number as defined, and print the on-bat share next to it.** Excluding the early flips would change the requirement, which is the user's to decide. It is not needed to pass.

### Which direction moves the number

At 0.10 m, hinge pocket cleared with a slightly shorter funnel than the final one **[M]**:

| Slings moved outward by | 0 | 0.1 m | 0.2 m | 0.3 m | 0.36 m |
|---|---|---|---|---|---|
| Clear | 24% | 43% | 52% | 58% | 64% |

| Hinge moved inward, slings unmoved | 0 | 0.07 m | 0.14 m |
|---|---|---|---|
| Clear | 24% | 36% | 43% |

- **Slings outward** is the main lever. With the hinge moved in as well, all three sizes pass 50% from about 0.2 m on. Past 0.25 m almost every remaining loss is an early flip.
- **Hinge inward** helps too, and the drain gap needs it anyway.
- **Slings higher** (top at y = 3.60) is a dead end: 37 to 41%, with 10 to 15 cross shots knocked down.
- The final funnel shape costs 1 to 5 points against a shorter one, because the ball spends longer on the funnel. It is worth it: it is what clears the pocket.

### What must be re-aimed in the probe

- **The drop point.** (0.6, 4.5) is outside the inlane once the slings move, and the probe throws "is 0.0400 m from a wall". I used `x = min(0.6, slingFaceX - r - 0.06)`, which gives exactly 0.6 for v1.0. Dropping nearer the wall (x = 0.30 instead of 0.40 at 0.10 m) lowers the share from 55% to 51%. **Fix the rule before the refit and do not tune it afterwards.**
- **The liveness floor.** `MIN_KEPT_INLANE = 17` was measured at 0.2 m. The refits keep 11 to 13 per bat because the ball rolls through the band faster. A finer flip step or a second drop point would restore 17; otherwise set the floor from a no-sling run at the new size.
- **`CLEAR_Y = 3.85`** equals the sling top. Keep it at or above the sling top if the sling moves.
- **06.3 IN-02** belongs here: rest flips are sorted by their placement d, not by where the ball is when the flip starts.

## Traps and the Gap Table

### Why the known resting spots exist

All four are one thing: a ball lying between the funnel end and the hinge cap of the bat. A ball rests there when the direction "straight up" lies between the two contact normals. The margin, in degrees **[M]**:

| | 0.2 m | 0.12 m | 0.10 m | 0.09 m |
|---|---|---|---|---|
| v1.0 layout: held by | 5.0 | 18.3 | 23.4 | 26.8 |
| Refit: ball rolls off by | - | 22.2 | 18.6 | 16.4 |

The computed positions match the roadmap's list: (0.687, 5.321) against (0.695, 5.317) at 0.10 m, and (2.218, 5.334) against (2.21, 5.33) at 0.09 m.

**The existing rule could not catch this.** The wedge rule in `spec.ts` accepts any pair of supports that is "fully closed" (nearer than one ball width). The funnel and the bat are 0.118 m apart, so they passed. A closed gap can still hold a ball on top of it. So the test needs two parts.

### How to build it

A test over `resolve(TABLE_SPEC)`, with both bats at rest and both raised:

1. **Gap table.** Treat each solid as a capsule: a wall segment has radius 0, a bumper has length 0, a bat is a segment with radius 0.07. For each pair of elements print the smallest gap and its class: *joined* (0), *closed* (< 2r), **forbidden** (2r to 2r + 0.05) or *open*. Fail on forbidden.
2. **Rest points.** Offset every capsule by r, intersect the outlines in pairs, and keep the points that touch no other solid. Fail when "straight up" lies between the two contact normals, with 5 degrees of margin. Contact friction alone holds a ball up to about 4 degrees (`sqrt(0.05 * 0.1)`) **[E]**.

Allow by name: the chute floor, the floor behind the troughs (no ball can get there), and the cradle on a raised bat, which reads 22.5 degrees and is meant to hold a ball.

It runs in well under a second. Prove it can fail with the v1.0 funnel at the new radius, which must report the hinge pocket. The code is in [Code Examples](#rest-point-finder).

**Found by it on the v1.0 layout:** the funnel-to-trough gap is 0.251 m, which is forbidden at 0.12 m and open at 0.10 and 0.09 m. Joining the two walls behind the hinge removes it. The join must bend around the hinge through hinge + (-0.055, -0.045). A straight line between the ends touches the raised bat (clearance 0.000 m). With the bend, the smallest clearance to the raised bat is 0.024 m, overshoot included **[M]**.

### Trap sweep

No whole-table sweep exists in the repo. `table-world.test.ts` case (d) drops 8 balls for 30 s. The "6 of 150" figure came from a research script that was not kept.

My version drops 150 balls at rest from seeded points, bats at motor 0, kicks live, 40 s each. v1.0 gives **6, 8 and 8 of 150** for seeds 1, 2 and 3, which agrees with the roadmap's 6. Results at the other sizes **[M]**:

| Layout | 0.12 m | 0.10 m | 0.09 m |
|---|---|---|---|
| v1.0 layout, bumpers as they are | 17, 15, 17 | 13, 22, 25 | 21, 19, 24 |
| Refit | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |

The final layouts were also run with 300 drops for each of seeds 11, 12 and 13, from the open field and from the whole playfield, with kicks live and off: 0 of 3,600 at each size.

- **Fix the seed and the count in the test**, and state the result per seed: the baseline itself varies from 6 to 8.
- A kicked ball can fall back into the chute and lie on the plunger. That is not a trap; exclude x > 2.9.
- Reject spawn points behind the troughs, or the sweep reports balls that no play can put there. It did for me.
- Cost: 150 drops take a few seconds on the refit. Balls that get stuck cost 40 s of simulation each, so a failing table is much slower.

## Drain Rate

### How it was measured

There was no baseline: every earlier drop used dead flippers. I wrote a scripted player. It launches at a random useful power, flips either bat when a ball is on or about to land on it, aims for a random point along the bat, and has random timing error and misses. No ball save, post kick or nudge. A ball's time runs from leaving the chute to the drain.

**It is a comparison tool, not a forecast of human play.** Trust the ratios between tables. Do not turn its seconds into an acceptance number.

### Result

Mean ball time in seconds, 400 balls, default skill **[M]**. v1.0 is **14.5 ± 0.6**, with 4% of balls never touching a bat.

| Tip gap | 0.12 m | 0.10 m | 0.09 m |
|---|---|---|---|
| 0.585 m (v1.0) | 12.7 | 10.8 | 11.6 |
| 0.485 | 13.7 | 11.9 | 11.3 |
| 0.405 | **14.9** | 12.0 | 12.2 |
| 0.345 | 19.6 | **13.8** | 13.2 |
| 0.285 | 29.9 | 19.8 | **15.6** |

- **About 1.7 ball widths matches v1.0 at every size**: 0.405, 0.335 and 0.31 m.
- The response is steep below 1.6 widths. At 0.12 m, closing the gap from 0.405 to 0.285 doubles the ball time.
- A smaller ball is harder on a weak player. With poor timing, v1.0 gives 12.8 s. The matching gap gives 11.4 s at 0.12 m, 10.0 at 0.10 and 9.9 at 0.09. With good timing the refits are level with v1.0 (17.8 s) or above it.
- Balls that drain without touching a bat: 4% in v1.0, and 6%, 16% and 15% on the formula layouts at 0.12, 0.10 and 0.09 m. This is the part a player will notice most, and it favours 0.12 m.
- The fastest ball in any bot game was 18.4 m/s.

**Tuning knob for the user's verdict:** hinge x. Moving each hinge by 0.02 m changes the gap by 0.04 m. The funnel, trough and drain sensor must move with it, which the formulas do.

## Chute Width

In today's 0.5 m lane, two balls of any candidate size lie side by side. Lean from vertical when two balls settle **[M]**:

| Lane, in ball widths | 1.3 | 1.4 | 1.5 | 1.7 | 2.1 and more |
|---|---|---|---|---|---|
| Lean | 12 deg | 17 deg | 23 to 25 deg | 34 to 38 deg | 89 deg (side by side) |

`2r + 0.1` gives 1.42 to 1.56 widths.

**Narrow it by shrinking the cabinet** (`WIDTH_M = 2.9 + lane`), not by moving `CHUTE_X`. The playfield, its mirror axis and every playfield coordinate then stay put. The cost: the table gets slightly slimmer, and `view-transform.test.ts` fails at 0.10 and 0.09 m because a 375 x 812 screen becomes limited by height (356 px wide instead of 360).

**The skill shot survives.** The plunger charge still picks a lane in order right, middle, left. A narrow chute gives cleaner bands than the 0.5 m one does with a small ball. The anchor hold of 62 steps still hits the middle lane at every size, but it now sits on the last step of that band (60 to 62; it was 61 to 64). Move the anchor to 61.

## The Hidden Step in `addBall`

### The `sling-pinch` failure

**Cause established [M].** With the step off, the right-bat case fails at 1.977 against a limit of 1.1.

- The ball touches no sling before the flip, in either table.
- The two paths are identical until step 54, the first bat contact. There the ball touches two parts of the bat at once. With slings, the solver splits the impulse 0.2606 / 0.0000. Without them it is 0.1937 / 0.0620.
- Removing two elements from the table changes the order in which Planck processes those contacts. The paths are 1 mm apart at step 54 and 8.6 cm apart at step 109. The test then compares two different shots.
- The hidden step only shifted the timing enough to avoid this at 0.2 m. **The same false failure appears at 0.10 m with the step still in** (ratio 2.870).

**Fix the control, not the game:** keep the slings in the no-sling table as sensors with the same shape. The ratio is then 1.000 for both bats at 0.2, 0.12, 0.10 and 0.09 m, with and without the step. Use the same idea in `root-shot.test.ts`.

### What removing it breaks

Full suite at 0.2 m with the step off: 13 failures of 1,621 **[M]**.

| Failure | Sort |
|---|---|
| `sling-pinch`, right bat | Test artefact, fixed as above |
| Recordings `game` (from row 2260), `ball-search`, `proof-box-loop`, `proof-box-flippers` (from row 0), each at three rates | Expected. The other five recordings still match |
| `flipper-tunnel.gate`: the bat sweeps in 141 of 210 cases, below its 70% floor | **Real ordering constraint: fix the driver first** |

The other three gates pass. `collision-event.test.ts` ("addBall's CCD-priming step emits no solid events") passes but no longer tests anything; replace it with "another ball's path is unchanged by an `addBall`".

**Recommended:** put the step behind a world option that is off by default, and let only the replay scenarios turn it on. All nine recordings then keep guarding the remaining 0.2 m work. Delete the option when the recordings are retired. This is the removal the roadmap asks for in every game world.

**07 IN-02 in the same place.** `addBall` uses `spec.radius ?? this.ballRadius` with no check (planck-world.ts:633). Apply the constructor's rule (`!Number.isFinite(ballRadius) || ballRadius <= 0` throws, line 364), and size the sub-step limit from the smallest live ball.

## Flipper Gates

### A sub-stepping control that works (07 WR-01)

Setup: open proof box, left bat already rising when the ball arrives, **right bat's motor stopped**, 3,000 cases per cell. "Through" means the ball's center changes sides of the bat between hinge and tip within 30 steps **[M]**.

| CCD off, balls through | 3 to 12 m/s | 12 to 20 m/s | 20 to 40 m/s |
|---|---|---|---|
| 0.09 m, sub-stepping on | 0 | **0** | 114 |
| 0.09 m, off | 72 | **498** | 1,050 |
| 0.10 m, on / off | 0 / 39 | **0 / 406** | 93 / 967 |
| 0.12 m, on / off | 0 / 2 | **0 / 229** | 75 / 814 |
| 0.2 m, on / off | 0 / 0 | 0 / 0 | **1 / 290** |

Use 12 to 20 m/s at the small sizes and 20 to 40 m/s at 0.2 m, CCD off in both arms. This is the first evidence that sub-stepping protects the ball from a turning bat. In 63 to 73% of these cases the bat turns faster than 15 rad/s at the first hit in the "on" arm at 12 to 20 m/s, so assert that share.

With both protections on, no ball got through at 12 to 20 m/s at any size.

### FLIP-04

- **Speed:** play peaks at 18.4 m/s, so 20 m/s is a gate speed with a reason. The gate runs a 0.2 m ball in the proof box; add a run at the shipped radius.
- **Side-of-bat check:** compare the sign of the ball's height over the bat line on consecutive steps while its foot point lies between hinge and tip. Start afresh when it leaves that range.
- **Driver:** take the direction from the bat's position (raise at the rest limit, return at the raised limit) and pick the driven and aimed bat by case seed. Both as new options in `SoakConfig`.

## Space for Phase 9

Flights from 144 flips per bat, until the first solid contact **[M]**.

| Element | Reserve | Reached by | Checked with |
|---|---|---|---|
| Orbit sensors | Both orbit lanes, x 0 to 0.7 and 2.2 to 2.9, y 0.75 to 1.9, no solids | Cross shots only: right orbit from the left bat 7 to 10 of 144, left orbit from the right bat 2 to 6. **v1.0: none from either bat** | Reach count |
| Spinner | Right orbit, y about 1.6, full lane width, a sensor | Same shots | Reach count |
| Drop bank (3 targets) | Left wall, x 0 to 0.07, y 2.18 to 2.84 | Right bat, 7 to 8 of 144 | **Solid placeholder in every candidate run above**: 0 traps, smallest gap to a neighbour 0.66 m |
| Saucer | Disc of 0.15 m radius at (1.45, 4.35), nothing solid within 0.8 m | Both bats, 23 to 28 of 144 each, at about 13 m/s | Reach count only |

- **A smaller ball makes the orbits playable at all.** That matters for ORB-01 and Trace the Cable.
- Keep the bank 0.07 m deep or less. A deeper top edge could hold a 0.09 m ball against the wall.
- The saucer place is the open center between the lower bumper and the bats. The right wall is a worse choice: anything near (2.45, 2.5) sits in the right-orbit shot. The center also lies in the path of balls falling off the lower bumper, so Phase 9 must keep fast balls from being caught. I did not test capture or eject.
- Put the pads in `spec.ts` as named constants, and add a test that no solid enters them and that seeded flips reach each one.

## Test Triage

### At the new size

I put the candidate layout into a copy of `spec.ts` and ran everything **[M]**. Result: 19, 19 and 21 failures of 1,621 at 0.12, 0.10 and 0.09 m. **All four soak gates pass at all three sizes. Both determinism suites and `table-world` pass**; they failed before the refit at some sizes.

| Test file | Failures | Why | Sort |
|---|---|---|---|
| `game/ball-search.table` | 4 | The hinge pocket is gone, so no ball settles there | **Recalibrate**: keep the v1.0 hinge as a local fixture, as `root-shot` does with `PRE_TRIM_SPEC`. Ball search is still needed |
| `game/reactive-elements` | 4 | Sling face coordinates are literals | Recalibrate, from `deriveKickFace`. Also closes 06.3 IN-04 |
| `harness/root-shot` | 3 | Drop point; floor of 17 | Recalibrate (rule above) |
| `harness/sling-pinch` | 4 | Drop point | Recalibrate, with the sensor control |
| `render/lamps` | 1 | Inlane arrow position is a literal | Recalibrate |
| `game/reactive-table`, trough case | 1 | Release points assume the old trough | Recalibrate |
| `game/reactive-table`, bumper 202 | 1, at 0.09 m only | Not investigated | **Open: could be a real regression** |
| `sandbox/game-e2e`, bonus case; 3-ball game at 0.12 m | 1 to 2 | Scripted keys play a different game | Recalibrate, after checking why |
| `sandbox/skill-shot-e2e`, N = 40 / 62 | 1, at 0.09 m only | 62 is at the edge of its band | Recalibrate to 61 |
| `render/view-transform`, 375 x 812 | 1, at 0.10 and 0.09 m | The cabinet is slimmer | Recalibrate, and look at the bar layout |
| `harness/replay-v1` | 23 skipped | Radius is not 0.2 m | **Obsolete at the new size**, see below |

The old-layout list in 07-07-SUMMARY.md (12, 23 and 15 failures) is replaced by this table.

### Controls to re-prove

| Control | At the small sizes |
|---|---|
| `root-shot` pre-trim sling | Still fails as it should: 20, 12 and 12 own-sling failures |
| `sling-pinch` old sling | **Stops failing at 0.10 m on the old layout.** Re-aim: sling face x = 1.0, y 4.2 to 5.0, corner (1.25, 5.05) with a drop at x = 0.5 gives 1.49, 2.68 and 1.36 at 0.12, 0.10 and 0.09 m (worse bat). At 0.09 m only the right bat fails, so tune it further |
| `sling-pinch` and `root-shot` walled-off inlane | Drop point must move |
| `table-soak` CCD off | Still fails (2 of 4 at 0.10 m) |
| `table-world` (e) old slings, (d) | Pass |
| New: gap test, trap sweep | v1.0 funnel at the shipped radius must fail both |

### The nine v1.0 recordings

Once `BALL_RADIUS_M` is not 0.2, `replay-v1.test.ts` skips its 23 comparisons, and `npm run check` **fails on any skipped test**. So the commit that changes the default must also retire the comparison, or the project has no green check. Seven recordings use `TABLE_SPEC` (one of them for a single case), and the game modules read the shipped radius at load, so they cannot run beside a new table.

**Recommended:**

1. Keep all nine green through every step before the refit.
2. In the commit that ships the new size: remove `replay-v1.test.ts` from the suite, leave the files in place, and note that they replay on `ec3f8e2`.
3. After the final approval, record a **new set** (`recordings/v1.1/`) at the shipped size. Phase 9 needs it: its one-ball ledger must be "proven by bit-identical replays". `record:replays` refuses anything but v1.0 packages and radius, so its guard needs a second target.

This does not break the "never regenerate" rule: no old file changes.

## Ball Visibility (BALL-06)

At 900 px of table height the ball is about 28 px across at 0.10 m, against 56 px today **[E]**. The ball is a white-to-grey gradient (`BALL_CORE = "#ffffff"`, `BALL_EDGE = "#8d99ae"`) with one glint and no rim (`table-renderer.ts`, `drawBalls`).

Contrast is good against the background (20:1 center, 7:1 edge) but poor against things it touches: 1.4:1 against the bat body, 1.9:1 against the wall line, 1.3:1 from its edge to the bat edge **[M, from palette.ts]**. So the ball is easy to see in open space and easy to lose on a bat.

**Do:** add a thin bright rim and a thin dark line outside it, as part of the ball drawing, so the outline shows on both dark and light surfaces. Set widths in ball radii with a floor in device pixels. Keep the renderer's rules: no `shadowBlur`, no allocation in `draw()`, colors in `palette.ts`. `SHADOW_OFFSET_X_M = 0.06` and `SHADOW_OFFSET_Y_M = 0.09` are fixed lengths, so the shadow will sit almost a full radius away from a 0.10 m ball; make them follow the radius.

Do this **before** the size session. Otherwise the user judges a size by an unfinished ball.

## Architecture Patterns

### Flow of the phase

```
 at 0.2 m, nine recordings green
   harness repairs (driver, both bats, side check, sub-step control)
        -> addBall: radius check, then hidden step off (sensor control first)
        -> measuring tools on the v1.0 table: gap test, trap sweep, root probe, drain bot
                                   |
                     baselines written down
                                   v
 radius-derived lower table + fixed bumpers + chute + ball rim
        -> tools at 0.12, 0.10, 0.09 --- any size below 50%? --yes--> USER DECISION
                                   | no
                                   v
        USER SESSION 1: v1.0 and three builds -> size, gap, visibility
                                   |
              needs change? --yes--> refit round 2 (last) -> replay the picked build
                                   | no
                                   v
 ship the size: triage tests, re-prove controls, pads, retire v1.0 replays
        -> review rounds (max 2) -> USER SESSION 2: 60 and 144 Hz -> record v1.1 set
```

### Order that matters

| Before | After | Why |
|---|---|---|
| Soak driver fix | Hidden step off | Without the step the FLIP-04 sweep share drops to 67%, below its floor |
| Sensor control in `sling-pinch` | Hidden step off | Otherwise a false failure |
| Probe drop rule fixed | Refit | Otherwise the share can be tuned by moving the drop |
| Baselines on v1.0 | Refit | Drain rate and trap counts have no committed baseline |
| Bumper radius, ball rim | User session 1 | The user should not judge a size on temporary looks |
| Review fixes that touch geometry | User session 2 | Approval must follow the last geometry change |

### Patterns to use

- **Radius-derived spec.** Write the hinge, chute, funnel end, trough and drain as functions of `BALL_RADIUS_M` in `spec.ts`. Then `VITE_BALL_RADIUS_M=0.12 npx vite build` gives a table refitted for that size, and the three builds need no branches.
- **Local fixture for a failing control.** Rebuild the bad geometry inside the test (`PRE_TRIM_SPEC`, `OLD_SLING_SPEC`), so later tuning cannot remove it.
- **Report through `reportActivity`** in every new gate or probe, and add its label to `scripts/check.mjs`.

### Anti-patterns

- **Removing elements to build a control table.** It changes contact order. Turn them into sensors.
- **Checking only distances between solids.** The hinge pocket passed that rule.
- **Reading one bot run as a drain rate.** Compare tables with the same seeds and give the error.

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
|---|---|---|---|
| Random drops and bot timing | `Math.random` | `mulberry32` in `src/harness/prng.ts` | Runs must repeat |
| Table outlines for the gap test | A second copy of the geometry | `resolve(TABLE_SPEC)` | One source for colliders and checks |
| Kicks in the trap sweep and bot | A simplified sling | `CollisionRouter` + `ReactiveElements` | Kicks change where balls stop |
| Size builds | A branch per size | `VITE_BALL_RADIUS_M` | Exists and is checked at start-up |
| v1.0 for comparison | A rebuilt old table | The `v1.0` tag, built in its own folder | It is the shipped game |

## Common Pitfalls

### Pitfall 1: Passing BALL-02 through the probe instead of the table
**What goes wrong:** the share moves 4 points with the drop point alone, and the margin is 4 to 5.
**How to avoid:** commit the drop rule with the v1.0 baseline, then leave it. Print the on-bat share.
**Warning sign:** a commit that changes both `spec.ts` and the probe.

### Pitfall 2: A hinge pocket that comes back
**What goes wrong:** a small move of the hinge or funnel brings it back. With the funnel end at hinge + (-0.01, -0.105) and the hinge at 0.83, 0 to 3 of 150 balls of 0.10 m still stopped there, although the angle says they roll off by 6 degrees **[M]**.
**How to avoid:** aim for 12 degrees or more, and run the trap sweep after every geometry change.

### Pitfall 3: The funnel touching the raised bat
**What goes wrong:** the bat overshoots its limit by about 2.8 degrees. A funnel end that is too near then pinches it.
**How to avoid:** keep at least 0.025 m to the raised bat, overshoot included. The refit has 0.030 at the funnel and 0.024 at the bend behind the hinge, so move the bend out slightly.

### Pitfall 4: `npm run check` red for a known reason
**What goes wrong:** skipped recordings fail the check, and people learn to ignore it.
**How to avoid:** retire the comparison in the same commit as the new default.

### Pitfall 5: Literals that do not follow the hinge
**What goes wrong:** the inlane sensor end (0.84), drain sensor ends, `PLUNGER_REST.x` and the cabinet arc stay behind and fail quietly: a ball is not scored, or not drained.
**How to avoid:** derive each from its neighbour. Test that the drain sensor spans the troughs.

### Pitfall 6: Session builds that collide
**What goes wrong:** Vite 8.4.5 refuses a second dev server or a parallel build for one project **[Q: 07-07, 07-08]**.
**How to avoid:** build one after another into separate folders outside the repo and serve them on separate ports.

## Code Examples

### Rest-point finder

The core of the gap test. From my prototype, which reproduced all known resting spots.

```typescript
// A solid as a capsule: wall segment (rho 0), bumper (a = b), bat (rho 0.07).
interface Cap { a: Vec2; b: Vec2; rho: number }

// Candidate ball centers: intersections of the two outlines at distance rho + r
// (two circles and two parallel lines per capsule). Then, for each candidate c:
function heldBy(c: Vec2, A: Cap, B: Cap, all: readonly Cap[], r: number): number | null {
  const touches = (k: Cap) => Math.abs(dist(c, nearest(c, k)) - k.rho - r) < 1e-6;
  if (!touches(A) || !touches(B)) return null;
  if (all.some((k) => dist(c, nearest(c, k)) < k.rho + r - 1e-6)) return null; // blocked
  // 0 = supported from straight below; negative = pushed left, positive = pushed right.
  const angle = (p: Vec2) => (Math.atan2(c.x - p.x, -(c.y - p.y)) * 180) / Math.PI;
  const [lo, hi] = [angle(nearest(c, A)), angle(nearest(c, B))].sort((p, q) => p - q);
  if (hi - lo >= 180) return null; // hanging, not resting
  return Math.min(-lo, hi); // degrees held; a trap when above -5
}
```

Skip points inside a closed sling, which is hollow.

### Sensor control for a "no sling" table

```typescript
// Same elements, same order, same contact processing; the ball passes through.
const NO_SLING_SPEC: TableSpec = TABLE_SPEC.map((e) =>
  "path" in e && (e.id === 300 || e.id === 301)
    ? { id: e.id, kind: "lane", path: e.path, loop: true, sensor: true }
    : e,
);
```

With `ReactiveElements` running, a `lane` sensor scores but does not kick. Tests that count lane passes must leave these two ids out.

## State of the Art

| Old belief | What the measurements say |
|---|---|
| The candidate sizes clear 17 to 32% on the old layout | True, but most of those flips hit a ball stuck at the hinge |
| 50% may not be reachable | Reached at all three sizes; the ceiling is about 57% |
| The `sling-pinch` failure may be a real pinch | It is an artefact of the control table |
| A pair of solids closer than one ball is safe | Not when a ball can lie on top of the gap |
| The orbits exist, so they can be shot | In v1.0 no direct flip reached either |

## Rounds and User Sessions

### Refit rounds: 2

- **Round 1:** the layouts above, plus whatever the measured checks demand before anyone plays.
- **Round 2:** one correction after user session 1 (gap, sling size, look), then stop.
- The prototype already meets the measured criteria, so round 1 is mostly coding it properly. What is unknown is feel, and that needs one correction, not four.
- If round 2 ends below 50%, or the user still rejects the feel, stop and ask: the best measured share, the ceiling, and the options.

### Review rounds: 2

Phase 7 used two. Round 1 found 17 items, round 2 found 5, one of them a warning. That is a fair guess for a phase that edits the same harness files. Do both **before** user session 2, because a fix may move geometry. Afterwards, only fixes that change no geometry or physics.

### What needs the user's hands

| Session | When | What | About |
|---|---|---|---|
| **1** | After refit round 1 | v1.0 and the three refitted builds side by side. Picks the size; judges how often it drains; says whether the ball is easy to follow | One stop, three answers |
| 1b | Only if round 2 changes something | The changed build, same questions | Optional |
| **2** | After the last geometry change and the reviews | The shipped build at 60 Hz and at 144 Hz: feel, drain rate | One stop, final |

Ask for size, drain and visibility together in session 1. A size without its gap and its look cannot be judged. Session 2 needs a display set to 60 and then 144 Hz; ask beforehand whether the user has one.

## Open Questions (RESOLVED)

**Resolved for planning only.** Questions 1 to 6 belong to the user, who has not answered them. The plans use the default and mark it as unconfirmed, and session 1 (plan 08-11) puts all six before the user.

1. **How hard should it be?** Default: match v1.0's bot ball time (tip gap 1.7 ball widths). Tell the user in session 1 that this value can move. RESOLVED for planning: default used, unconfirmed, asked in 08-11.
2. **Small or larger slings?** Default: small (face 0.27 m). The larger one makes the lower table livelier and longer-lasting, but breaks today's cross-shot cap at 0.10 and 0.09 m. RESOLVED for planning: default used, unconfirmed, asked in 08-11.
3. **Is BALL-02 met by 54 to 55% as defined?** Default: yes, and report the on-bat share beside it. The user should know the definition counts flips that cannot succeed. RESOLVED for planning: default used, unconfirmed, asked in 08-11.
4. **Where does the saucer go?** Default: reserve the center disc. Phase 9 decides after testing capture. RESOLVED for planning: default used, unconfirmed, asked in 08-11.
5. **May the cabinet get 0.16 to 0.23 m narrower?** Default: yes. It is how the chute shrinks without moving the playfield. RESOLVED for planning: default used, unconfirmed, asked in 08-11.
6. **Retire the v1.0 replay comparison when the size ships?** Default: yes, with a new v1.1 set recorded at the end. RESOLVED for planning: default used, unconfirmed, asked in 08-11.

Technical:

- Why `reactive-table`'s bumper 202 case fails at 0.09 m. Look at it if 0.09 m is picked. RESOLVED while planning (08-10): not a regression. The solver sends a second event with zero impulse for some hits, and the bumper scores once in every case.
- Whether the bar layout still looks right on a 375 px wide screen with the slimmer table. RESOLVED by a task: 08-10 recalibrates the size test, and session 1 looks at the layout.
- The drain rate for a person. The bot only ranks tables. RESOLVED by play: only the user can answer it, in sessions 1 and 2.

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|-------|---------|---------------|
| A1 | A bot tuned to match v1.0's ball time also feels right to a person | Drain rate | Round 2 is spent on the gap |
| A2 | A bright rim with a dark outer line is enough for BALL-06 | Visibility | Another look change after session 1 |
| A3 | The center disc can work as a saucer | Space for Phase 9 | Phase 9 needs another place |
| A4 | Phase 7's review yield predicts this phase's | Rounds | Findings left at the cap need an owner |
| A5 | The user has a 144 Hz display | User sessions | BALL-04 cannot be closed as written |

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
|---|---|---|---|---|
| Node | everything | yes | 26.15.1 | - |
| Installed packages | tests, builds | yes | Planck 1.5.1, Vite 8.4.5, Vitest 4.1.12 | - |
| `v1.0` tag | side-by-side play | yes, on `be2a2e4` | - | The deployed page, if not yet redeployed |
| 144 Hz display | BALL-04 | unknown | - | Ask the user |

## Validation Architecture

### Test Framework

| Property | Value |
|---|---|
| Framework | Vitest 4.1.12, node environment |
| Config files | `vitest.config.ts` (unit), `vitest.gate.config.ts` (soak gates), `vitest.record.config.ts` (recorder) |
| Quick run | `npx vitest run src/table src/harness/root-shot.test.ts src/harness/sling-pinch.test.ts` (about 25 s) |
| Full suite | `npm run check -- --build --sizes` (about 90 s **[Q]**) |
| One size | `VITE_BALL_RADIUS_M=0.10 npx vitest run <file>` |

### Phase Requirements to Test Map

| Req | Behavior | Type | Command | Exists? |
|---|---|---|---|---|
| BALL-01 | Each candidate serves, launches and drains | integration | `npm run check -- --sizes` | yes |
| BALL-01 | The user picks a size | **manual** | Session 1 | - |
| BALL-02 | At least 50% of root flips clear; 0 own-sling failures; on-bat share printed | integration | `npx vitest run src/harness/root-shot.test.ts` | exists, **no 50% assertion** |
| BALL-02 | Controls fail: pre-trim sling, walled-off inlane | integration | same file | yes, re-aim |
| BALL-03 | Launch, nudge, kick and kickback speeds equal v1.0 at the shipped size | unit | a table of the five speeds against v1.0 values | **Wave 0** |
| BALL-03 | Charge picks right, middle, left lane in order | integration | `npx vitest run src/sandbox/skill-shot-e2e.test.ts` | partly |
| BALL-04 | Drain rate within range of v1.0 | probe | drain bot, same seeds | **Wave 0** |
| BALL-04 | Feel at 60 and 144 Hz | **manual** | Session 2 | - |
| BALL-05 | No forbidden gap and no rest point; v1.0 funnel fails | unit | gap test | **Wave 0** |
| BALL-05 | At most 6 of 150 idle drops in play after 40 s; v1.0 hinge fails | integration | trap sweep | **Wave 0** |
| BALL-05 | No escape | gate | `npm run soak` | yes, extend |
| BALL-05 | Sub-stepping protects from a turning bat; fails without it | integration | `npx vitest run src/harness/flipper-tunnel.test.ts` | **Wave 0** |
| BALL-05 | `addBall` leaves another ball's path unchanged | unit | `npx vitest run src/physics` | **Wave 0** |
| BALL-06 | Ball outline contrast on background, bat and wall | unit | as `SLING_RIM` in `static-layer.test.ts` | **Wave 0** |
| BALL-06 | Easy to follow | **manual** | Session 1 | - |
| Criterion 5 | Pads free of solids and reached by seeded flips | unit | pads test | **Wave 0** |

### Sampling Rate

- **Per task commit:** the quick run, plus the replays while the ball is 0.2 m
- **Per wave:** `npm run check -- --build --sizes`
- **After every geometry change:** gap test, trap sweep and root-shot probe
- **Phase gate:** full check green at the shipped size, every control proven to fail, then session 2

### Wave 0 Gaps

- [ ] Gap table and rest-point test, with the v1.0 funnel as its failing control
- [ ] Trap sweep: 150 drops, fixed seed, 40 s. Decide by its run time whether it joins the unit suite or the gates
- [ ] Drain bot as a probe that prints and never gates on seconds
- [ ] Root-shot drop rule, 50% assertion, on-bat share
- [ ] Sensor control in `sling-pinch` and `root-shot`
- [ ] Sub-stepping control with a turning bat
- [ ] Speed table for BALL-03
- [ ] Labels of the new gates and probes in `scripts/check.mjs`

No framework to install.

## Security Domain

The page is static: no server, accounts, network calls or new input.

| ASVS category | Applies | Control |
|---|---|---|
| V2, V3, V4 (login, session, access) | no | None exist |
| V5 Input validation | yes | `parseBallRadius` stops a bad build setting; add the same check in `addBall` (07 IN-02) |
| V6 Cryptography | no | - |

| Threat | STRIDE | Control |
|---|---|---|
| NaN or zero ball radius corrupts the world | Denial of service | Throw in `addBall` |
| A tiny ball drives the sub-step count up | Denial of service | Keep the cap; the setting refuses less than 0.05 m |
| A trial size ships by accident | Tampering | The deployed build sets no size; `npm run check` refuses one in an env file |

## Measurement Record

Everything ran in a clone of the repo, never in the repo itself:
`C:/Users/aster/AppData/Local/Temp/claude/s/347426454192/scratchpad/lab` (probes in `probe/`), and `.../scratchpad/fit` (the candidate layout inside a real `spec.ts`). The folder is temporary; copy `probe/` if a plan wants to reuse it. No git worktree was registered.

Scripts are bundled with `bash build.sh <name>` and run as
`VITE_BALL_RADIUS_M=<r> [NOPRIME=1] node probe/dist/<name>.mjs <key=value ...>`. `NOPRIME=1` turns the hidden step off.

Candidate arguments: `pivX=<hinge x> chuteW=<lane> fdx=0.02 fdy=-0.12 tfollow=1 join=true bump=0.22 bank=1 dx=-0.3`

| Measurement | Script | Seed |
|---|---|---|
| Root-shot shares | `sweep` with `none=1`; v1.0: `rs-main oldBump=true` | none, fixed grid |
| Gaps, rest points, pocket angles | `gapmain`, `pocket` | none |
| Idle drops | `trap`; final runs with `n=300` | 1, 2, 3; final 11, 12, 13 |
| Drain rate | `bot n=400`; candidates with a bank `n=300` | 1000 + ball index |
| Bot skill | default `noise=4 miss=0.1`; good `2 / 0.03`; poor `8 / 0.2` (timing error in steps, share of misses) | same |
| Chute lean, charge map | `chute` | none |
| Reach of bank, orbits, saucer | `pads`, `reach map=1` | none |
| `sling-pinch` cause | `pre`, `pinch v1=1 [ghost=1]` | none |
| Sub-stepping control | `sink <r> 3000` | 0x5eed |
| Suite and gates on the candidate | in `fit`: `npx vitest run --testTimeout=60000`, and with `--config vitest.gate.config.ts` | the tests' own |
| Suite without the hidden step | in `lab`, `NOPRIME=1`, same commands | the tests' own |

**Not measured:** feel, visibility, browser frame rate, two-ball play and saucer capture. The suite and gates ran on the first candidate table, not on the formula values, which differ by at most 0.005 m in the hinge and 0.01 m in the chute.

## Sources

### Primary (HIGH confidence)
- Repository source at `6ddb732`, and the runs above
- `07-REVIEW.md`, `07-REVIEW-ROUND2.md`, `07-REVIEW-DISPOSITION.md`, `deferred-items.md`, `07-07-SUMMARY.md`, `07-08-SUMMARY.md`
- `06.3-REVIEW.md` (IN-02 to IN-07)

### Secondary (MEDIUM confidence)
- `.planning/research/SUMMARY.md`, `ARCHITECTURE.md`, `PITFALLS.md`

### Tertiary (LOW confidence)
- None. No web source was used.

**v1.0 review rows this phase should close** (06.3): IN-02 in the probe rework, IN-03 with a test for hits near the sling corner plus the `SLING_FACE_TOL` comment, IN-04 and IN-05 when the sling moves, IN-06 and IN-07 as small type and guard fixes. The pending todo `2026-11-24-rescale-bat-to-ball-for-root-shots.md` names Phase 8 and closes with BALL-02.

## Metadata

**Confidence breakdown:**
- Root shots, traps, chute, hidden step, sub-stepping: HIGH. Measured, and the scripts reproduce the project's own numbers first
- Drain rate: MEDIUM. Consistent across three skill levels, but a bot
- Space for Phase 9: MEDIUM. The bank was tested as a solid; the saucer and spinner only as places a ball reaches
- Feel and visibility: LOW until session 1

**Research date:** 2026-12-23
**Valid until:** the first change to `spec.ts` or `planck-world.ts`
