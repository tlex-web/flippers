## Deferred Items

- A slingshot also kicks on its inlane face, within about 0.13 m of the top vertex
  status: resolved
  **Fixed in:** `addb947` (review finding R1-WR-05, `08-REVIEW-LEDGER.md`), on the user's decision of 2026-12-23. A sling now scores and kicks only when the ball's center is in front of its kick face. With the hits on the tip from behind, that ends 22% of the sling kicks.
  **What:** `SLING_FACE_TOL` is measured to the nearest point of the kick face, and the two sides meet at the top at 18 degrees. A contact on the vertical inlane face scores and kicks until about 0.13 m below the vertex. The kick follows the kick face's normal, so it pushes the ball toward the sling it just hit, not away from it.
  **Found in:** 08-03, while checking the `SLING_FACE_TOL` comment. It has been so since v1.0.
  **Measured in 08-16:** the bot's 800 balls at 0.10 m. 142 of 1,762 sling kicks come from the inlane face, 8%, one every 75 s of play. On v1.0 it was 115 of 2,828, 4%. The ball then leaves the sling at 1.7 m/s (median).
  **Why deferred:** 08-03 may not change which hits kick. The zone's length depends on the angle at the top vertex, so look at it again if the refit changes the sling's shape and not only its place.
  **Looked at again in 08-09:** the refit moved the slings 0.3 m outward and kept their shape, so the zone was as long as before.
