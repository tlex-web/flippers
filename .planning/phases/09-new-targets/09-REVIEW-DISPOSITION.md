---
phase: 09
review: 09-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "The closed recording depends on a seed and a list that later phases are told to change"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "The way to record a new set makes the unit suite red until the set is closed"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "A set that was recorded again passes, because no test says which commit it has to name"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "The header claims more than the replays play, and does not say what a pass leaves open"
  - id: IN-03
    severity: info
    disposition: fixed
    title: "The two pins of the hold hooks stop working when a third required hook is added"
  - id: IN-04
    severity: info
    disposition: fixed
    title: "The recorder calls a set of two commits whole, and the test of the set refuses it"
open: 0
total: 6
recorded: 2026-12-25T00:06:02.986Z
---

# Phase 09: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | fixed | 09-REVIEW-FIX.md |
| WR-02 | warning | fixed | 09-REVIEW-FIX.md |
| IN-01 | info | fixed | 09-REVIEW-FIX.md |
| IN-02 | info | fixed | 09-REVIEW-FIX.md |
| IN-03 | info | fixed | 09-REVIEW-FIX.md |
| IN-04 | info | fixed | 09-REVIEW-FIX.md |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
