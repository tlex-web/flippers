## Deferred Items

- The FLIP-04 gate never flings a ball at a bat with CCD on
  status: open
  **What:** `flipper-tunnel.gate.test.ts` says it drops the ball straight through the bat at 105 m/s. The drop starts at y = 1.4 and the proof box's thin wall (y = 2.0) covers most of the bat, so with CCD on the ball bounces off that wall first.
  **Measured (07-06, at 0.2 m):** wall 3 is the first contact in all 210 cases. 32 cases touch a bat at all, as rebounds, and the fastest of them arrives at 12.8 m/s.
  **What still covers bats:** the CCD-off tests do get through to the bat, and the other three gates touch bats with the ball.
  **Why not fixed in 07-06:** a new launch changes a calibrated gate and could change the `soak-cases` recording. It needs its own decision, best before Phase 8 makes the ball smaller.
