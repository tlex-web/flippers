## Deferred Items

- The FLIP-04 gate never flings a ball at a bat with CCD on
  status: resolved
  **Resolved by:** `53733f9` (07-08, approved by the user). The gate runs in the proof box without wall 3, and fails unless every case touches a bat first: 210 of 210, at 104.7 m/s.
  **What:** `flipper-tunnel.gate.test.ts` says it drops the ball straight through the bat at 105 m/s. The drop starts at y = 1.4 and the proof box's thin wall (y = 2.0) covers most of the bat, so with CCD on the ball bounces off that wall first.
  **Measured (07-06, at 0.2 m):** wall 3 is the first contact in all 210 cases. 32 cases touch a bat at all, as rebounds, and the fastest of them arrives at 12.8 m/s.
  **What still covers bats:** the CCD-off tests do get through to the bat, and the other three gates touch bats with the ball.
  **Why not fixed in 07-06:** a new launch changes a calibrated gate and could change the `soak-cases` recording. It needs its own decision, best before Phase 8 makes the ball smaller.

- The FLIP-04 gate's fastest hit almost always meets a bat that is held still
  status: open
  **What:** the ball reaches the bat on step 2, but `runCase` in `soak.ts` holds the bat for a seeded delay of up to 59 steps. A 105 m/s fling into a bat in full sweep is barely tested.
  **Measured (07-08, seed 0x5eed):** at the first hit the bat turns under 2 rad/s in 205 of 210 cases. Over the whole run, 2,602 hits meet a bat turning faster than 15 rad/s, 508 of them with the ball above 20 m/s and 16 above 40 m/s. No ball went through a bat.
  **Why not fixed in 07-08:** it needs a change to the launch or the delay in `soak.ts`, which the user's approval did not cover and which could change the `soak-cases` recording.
