---
phase: 07
review: 07-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: skipped
    title: "The sub-stepping red control works through the wrong bat"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "`flips` counts motor commands, so a bat that never moves still passes every gate"
  - id: WR-03
    severity: warning
    disposition: skipped
    title: "The right bat is never driven in any soak gate, and most bat contacts are on it"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "The rules-live gate passes with every bumper and sling kick missing"
  - id: WR-05
    severity: warning
    disposition: fixed
    title: "Gate settings left in the shell can empty the soak check, and nothing shows it"
  - id: WR-06
    severity: warning
    disposition: fixed
    title: "The short FLIP-04 green test still flings the ball at a wall"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "Hit thresholds and cue strength still assume the shipped ball"
  - id: IN-02
    severity: info
    disposition: skipped
    title: "`addBall` accepts any radius, and a smaller one gets too few sub-steps"
  - id: IN-03
    severity: info
    disposition: fixed
    title: "The `.env.local` case is still unproven, and a build would not show it"
  - id: IN-04
    severity: info
    disposition: fixed
    title: "`--only` silently ignores `--build` and `--sizes`"
  - id: IN-05
    severity: info
    disposition: fixed
    title: "Comments that this phase made untrue"
  - id: IN-06
    severity: info
    disposition: fixed
    title: "Two gates print a ball size they did not use"
  - id: IN-07
    severity: info
    disposition: fixed
    title: "Some required counts can never be zero"
  - id: IN-08
    severity: info
    disposition: fixed
    title: "`scripts/check.mjs` is neither linted nor type-checked"
  - id: IN-09
    severity: info
    disposition: fixed
    title: "The recorder would store today's play as v1.0"
  - id: IN-10
    severity: info
    disposition: skipped
    title: "The `main.ts` composition is copied once more"
  - id: IN-11
    severity: info
    disposition: fixed
    title: "Constants documented as multiples of a radius that can now change"
open: 0
total: 17
recorded: 2026-12-23T09:48:20.652Z
---

# Phase 07: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | skipped | 07-REVIEW-FIX.md |
| WR-02 | warning | fixed | 07-REVIEW-FIX.md |
| WR-03 | warning | skipped | 07-REVIEW-FIX.md |
| WR-04 | warning | fixed | 07-REVIEW-FIX.md |
| WR-05 | warning | fixed | 07-REVIEW-FIX.md |
| WR-06 | warning | fixed | 07-REVIEW-FIX.md |
| IN-01 | info | fixed | 07-REVIEW-FIX.md |
| IN-02 | info | skipped | 07-REVIEW-FIX.md |
| IN-03 | info | fixed | 07-REVIEW-FIX.md |
| IN-04 | info | fixed | 07-REVIEW-FIX.md |
| IN-05 | info | fixed | 07-REVIEW-FIX.md |
| IN-06 | info | fixed | 07-REVIEW-FIX.md |
| IN-07 | info | fixed | 07-REVIEW-FIX.md |
| IN-08 | info | fixed | 07-REVIEW-FIX.md |
| IN-09 | info | fixed | 07-REVIEW-FIX.md |
| IN-10 | info | skipped | 07-REVIEW-FIX.md |
| IN-11 | info | fixed | 07-REVIEW-FIX.md |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
