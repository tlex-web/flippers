## Deferred Items

- A slingshot also kicks on its inlane face, within about 0.13 m of the top vertex
  status: open
  **What:** `SLING_FACE_TOL` is measured to the nearest point of the kick face, and the two sides meet at the top at 18 degrees. A contact on the vertical inlane face scores and kicks until about 0.13 m below the vertex. The kick follows the kick face's normal, so it pushes the ball toward the sling it just hit, not away from it.
  **Found in:** 08-03, while checking the `SLING_FACE_TOL` comment. It has been so since v1.0.
  **Not measured:** how often a ball in play hits that part of the sling hard enough to score.
  **Why deferred:** 08-03 may not change which hits kick. The zone's length depends on the angle at the top vertex, so look at it again if the refit changes the sling's shape and not only its place.
  **Looked at again in 08-09:** the refit moved the slings 0.3 m outward and kept their shape, so the zone is as long as before. Still open.
