---
phase: 12
review: 12-REVIEW.md
titles: json
findings:
  - id: IN-01
    severity: info
    disposition: fixed
    title: "No test notices when `MISSIONS PAY DOUBLE` is missing in every later game"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "The comment of the drop bank test stands above the test of First Light"
  - id: IN-03
    severity: info
    disposition: fixed
    title: "The status table promises `MISSIONS PAY DOUBLE` after a First Light that does not bring it"
open: 0
total: 3
recorded: 2027-01-01T13:25:02.425Z
---

# Phase 12: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| IN-01 | info | fixed | `dd7e499`: "read to its end in one game, it comes again after the First Light of the next one" in `hud.test.ts`. Control in a copy: without the reset it fails, with it all 311 tests of the file pass |
| IN-02 | info | fixed | `dd7e499`: the comment stands above its test again, and the two long lines of the header are wrapped |
| IN-03 | info | fixed | `dd7e499`: the comment at rank 15 names the case of the tilt |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
