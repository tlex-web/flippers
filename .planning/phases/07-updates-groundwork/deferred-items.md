## Deferred Items

- The FLIP-04 gate never flings a ball at a bat with CCD on
  status: resolved
  **Resolved by:** `53733f9` (07-08, approved by the user). The gate runs in the proof box without wall 3, and fails unless every case touches a bat first: 210 of 210, at 104.7 m/s.
  **What:** `flipper-tunnel.gate.test.ts` says it drops the ball straight through the bat at 105 m/s. The drop starts at y = 1.4 and the proof box's thin wall (y = 2.0) covers most of the bat, so with CCD on the ball bounces off that wall first.
  **Measured (07-06, at 0.2 m):** wall 3 is the first contact in all 210 cases. 32 cases touch a bat at all, as rebounds, and the fastest of them arrives at 12.8 m/s.
  **What still covers bats:** the CCD-off tests do get through to the bat, and the other three gates touch bats with the ball.
  **Why not fixed in 07-06:** a new launch changes a calibrated gate and could change the `soak-cases` recording. It needs its own decision, best before Phase 8 makes the ball smaller.

- The FLIP-04 gate's fastest hit almost always meets a bat that is held still
  status: resolved
  **Resolved by:** `8a1085b` (08-04). The gate now drops the ball onto a bat that starts its raise on the same step, at the speeds play can reach. In the final run 87 of 210 first hits at 0.2 m and 155 of 210 at 0.10 m meet a bat turning faster than 15 rad/s, and no ball goes through.
  **Owner:** Phase 8 (planning notes in ROADMAP.md).
  **What:** the ball reaches the bat on step 2, but `runCase` in `soak.ts` holds the bat for a seeded delay of up to 59 steps. A 105 m/s fling into a bat in full sweep is barely tested.
  **Measured (07-08, seed 0x5eed):** at the first hit the bat turns under 2 rad/s in 205 of 210 cases. Over the whole run, 2,602 hits meet a bat turning faster than 15 rad/s, 508 of them with the ball above 20 m/s and 16 above 40 m/s. No ball went through a bat.
  **Why not fixed in 07-08:** it needs a change to the launch or the delay in `soak.ts`, which the user's approval did not cover and which could change the `soak-cases` recording.

- The FLIP-04 tunnel check misses a ball that sinks through a bat over several steps
  status: resolved
  **Resolved by:** `5d707f3` (08-04), and `8a1085b` for the gate. A ball that comes out on the other side of a bat now counts, over any number of steps, and the speed is 16 m/s at 0.2 m and 20 m/s at 0.10 m instead of 105. No ball changes sides.
  **Owner:** Phase 8 (planning notes in ROADMAP.md).
  **What:** `flipperSweptTunnel` in `containment.ts` counts a pass-through only when the ball is clear of the bat both before and after one step. A very fast ball can stop inside the bat and slide out the other side a few steps later, and no gate sees that.
  **Measured (07 close, by the orchestrator, outside the repo):** open proof box, bat already sweeping when the ball arrives, CCD and sub-stepping on, 30 steps per case. "Sinks through" means the ball's center changes sides of the bat's center line, between pivot and tip.

  | Ball speed | Radius | Cases | Gate's check | Sinks through | Status |
  |---|---|---|---|---|---|
  | 3 to 12 m/s | 0.2 m | 10,000 | 0 | 0 | resolved |
  | 3 to 12 m/s | 0.12, 0.10, 0.09 m | 5,000 each | 0 | 0 | resolved |
  | 12 to 16 m/s | 0.2 m | 5,000 | 0 | 0 | resolved |
  | 12 to 20 m/s | 0.12, 0.10, 0.09 m | 5,000 each | 0 | 0 | resolved |
  | 16 to 20 m/s | 0.2 m | 5,000 | 0 | 2 | resolved |
  | 12 to 40 m/s | 0.2 m | 5,000 | 0 | 52 | resolved |
  | 40 to 105 m/s | 0.2 m | 5,000 | 0 | 629 | resolved |
  | 40 to 105 m/s | 0.09 m | 5,000 | 0 | 10 | resolved |

  With CCD and sub-stepping both off, the gate's check does fire: 870 of 6,000 cases at 0.2 m and 2,766 of 6,000 at 0.09 m (40 to 105 m/s).
  **What it means:** a full plunge is 11.9 m/s, so play is covered with a margin at every size. The gate's claim that no ball passes a bat at 105 m/s does not hold. No physics code changed in how a bat meets a 0.2 m ball in this phase (all v1.0 recordings match), so v1.0 behaves the same.
  **A fix:** add the side-of-bat check to the gate, and set its speed from what play can reach.

- The soak driver leaves its bat at rest for whole cases
  status: resolved
  **Resolved by:** `8fd9ddf` and `609f343` (08-01). The driver takes the direction from the bat's position, in every soak gate and on both bats. All four gates sweep in 210 of 210 cases, and all floors are at 90%. Since `83157e7` (08-16) they also require 12 flips per simulated second.
  **Owner:** Phase 8 (planning notes in ROADMAP.md).
  **What:** the driver in `soak.ts` turns the bat around only when it sees the bat move. Two causes:
  - 44 of the 50 cases below: the driver asks the bat to return to the rest limit it already lies on. It never moves, so the command never changes.
  - The other 6: a raise is commanded, but the ball pushes the bat toward its rest limit. The driver takes that for a finished sweep and reverses the command.
  **Measured (review round 1 fixes, default seeds):** in 50 of 210 FLIP-04 gate cases and 3 of 210 proof-box soak cases the driven bat never sweeps. The gates stay valid because the other cases sweep 10,465 and 14,725 times. The activity lines print `sweptCases`, and since 0b281cc each gate requires a share of swept cases: 90%, and 70% for FLIP-04. In 22 of FLIP-04's 160 swept cases the bat still stands still for more than half a second at a stretch.
  **A fix:** take the direction from the bat's position: at the rest limit ask for a raise, at the raised limit ask for a return. A better starting direction alone leaves the 6 cases. Then raise the FLIP-04 floor to 90%.
  **Why not fixed in Phase 7:** the fix changes motor commands, and the `soak-cases` recording runs through them.

- Two comments give outdated numbers
  status: resolved
  **Resolved by:** `e61c3b9` (08-01). The comments say about 14 degrees and 32 of the 81 charge steps.
  **Owner:** Phase 8, which changes these files.
  **What:** `soak.ts:681` and `containment.ts:167` say a bat turns about 19 degrees per step. At today's 30 rad/s it is about 14. `plunger-controller.ts:129` says "about a third of the 81 charge steps"; measured, it is 32 of 81.
