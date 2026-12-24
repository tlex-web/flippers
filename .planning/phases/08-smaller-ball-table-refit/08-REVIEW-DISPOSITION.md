---
phase: 08
review: 08-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "At any other ball size the suite fails instead of skipping"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "The approved table can change without any test noticing"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "`npm run check` would not notice that the replay suite is gone"
open: 0
total: 3
recorded: 2026-12-24T00:08:22.000Z
---

# Phase 08: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | fixed | `4558edd`. At 0.12 and 0.09 m the file gives 1 passed, 23 skipped (before: 1 failed); at 0.10 m all 24 pass |
| WR-02 | warning | fixed | `6e0b66e`. `approved-table.test.ts` compares all 24 elements and the 41 values of `tuning.ts`. In a copy outside the repo it failed for the upper-left bumper moved by 5 cm, the right orbit guide moved by 3 cm and a doubled bank bonus, and named each one |
| IN-01 | info | fixed | `b9ff0f7`. The suite reports its replays and rows, and the `test` check requires that line. With the file renamed in a copy, the check failed: "no [activity] line from replay-v11" |
| UI-01 | warning | deferred | To Phase 9, in its planning notes in ROADMAP.md, because the user had approved the look. From `08-UI-REVIEW.md`: The kick fills the bar with the bats' color and looks like a third bat. New in Phase 8 (older fill, new shape) |
| UI-02 | not rated | deferred | To Phase 9, in its planning notes in ROADMAP.md, because the user had approved the look. From `08-UI-REVIEW.md`: The unlit bar is barely visible. Older than Phase 8 (the color) |
| UI-03 | minor | deferred | To Phase 9, in its planning notes in ROADMAP.md, because the user had approved the look. From `08-UI-REVIEW.md`: The lit bar's glow reaches the tips of the bats. New in Phase 8 |
| UI-04 | minor | deferred | To Phase 9, in its planning notes in ROADMAP.md, because the user had approved the look. From `08-UI-REVIEW.md`: A white streak on the lit bar's top edge. New in Phase 8 (older code, new shape) |
| UI-05 | warning | deferred | To Phase 9, in its planning notes in ROADMAP.md, because the user had approved the look. From `08-UI-REVIEW.md`: The stars compete with the smaller ball. Older than Phase 8, made worse by the smaller ball |
| UI-06 | warning | deferred | To Phase 10, in its planning notes in ROADMAP.md, because the user had approved the look. From `08-UI-REVIEW.md`: Short landscape windows leave a very small table. Older than Phase 8, matters more with the smaller ball |
| UI-07 | not rated | deferred | To Phase 10, in its planning notes in ROADMAP.md, because the user had approved the look. From `08-UI-REVIEW.md`: The developer readout (FPS, PHYS, KE) shows on the production page. Older than Phase 8 |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
