---
phase: 11
review: 11-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: deferred
    title: "The lap of a completed mission plays on over a tilt that ends the turn on its own step"
  - id: IN-01
    severity: info
    disposition: deferred
    title: "A bat touch is a fourth light on the orbit arrows, and with it they still come on four times in a second"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "The replay test names the wrong test for a change of the frozen list"
  - id: IN-03
    severity: info
    disposition: fixed
    title: "\"The first step already takes one through the other\" holds for 8 of 13 cases"
  - id: IN-04
    severity: info
    disposition: fixed
    title: "The place of a ball given up is wrong, not NaN, when a caller asks too far back"
open: 0
total: 5
recorded: 2026-12-28T14:53:29.563Z
---

# Phase 11: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | deferred | Phase 12. It is a look, and the approved game is recorded (owner rule in 11-REVIEW-LEDGER.md). In play today a second of light over a rare tilt, no point, rule or sound is wrong. The review has the fix |
| IN-01 | info | deferred | Phase 12 for the light itself. The comments in `lamps.ts` and `lamps.test.ts` say since `9fde6bc` that the light of a bat touch is not counted |
| IN-02 | info | fixed | `9fde6bc`, in all three tests on the frozen list. Control: a rollover moved by 2 mm in that list alone fails in all three, and passed before |
| IN-03 | info | fixed | `9fde6bc`: the comment says "in most cases", and the length check that could not fail is gone |
| IN-04 | info | fixed | `9fde6bc`: the comment names the limit |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
