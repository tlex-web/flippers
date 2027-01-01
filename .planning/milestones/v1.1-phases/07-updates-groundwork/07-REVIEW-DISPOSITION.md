---
phase: 07
review: 07-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: deferred
    title: "The sub-stepping red control works through the wrong bat"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "`flips` counts motor commands, so a bat that never moves still passes every gate"
  - id: WR-03
    severity: warning
    disposition: deferred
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
    disposition: deferred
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
    disposition: deferred
    title: "The `main.ts` composition is copied once more"
  - id: IN-11
    severity: info
    disposition: fixed
    title: "Constants documented as multiples of a radius that can now change"
  - id: WR-07
    severity: warning
    disposition: fixed
    title: "The recorder sends the next person to a `v1.0` tag that is not v1.0"
  - id: IN-12
    severity: info
    disposition: fixed
    title: "One real sweep in 210 cases is enough to pass"
  - id: IN-13
    severity: info
    disposition: deferred
    title: "The driver fault has a second cause, and it also stalls cases that count as swept"
  - id: IN-14
    severity: info
    disposition: fixed
    title: "The claim that WR-01 corrected is still made in other places"
  - id: IN-15
    severity: info
    disposition: fixed
    title: "The env-file stop gives the size checks a reason that is not true"
  - id: RS-01
    severity: info
    disposition: deferred
    title: "Resting spot beside the left hinge at (0.695, 5.317), 0.10 m ball"
  - id: RS-02
    severity: info
    disposition: deferred
    title: "Resting spot beside the right hinge near (2.20, 5.30), 0.12 m ball"
  - id: RS-03
    severity: info
    disposition: deferred
    title: "Resting spot beside the right hinge near (2.20, 5.32), 0.10 m ball"
  - id: RS-04
    severity: info
    disposition: deferred
    title: "Resting spot beside the right hinge near (2.21, 5.33), 0.09 m ball"
open: 0
total: 26
recorded: 2026-12-23T09:48:20.652Z
---

# Phase 07: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | deferred | Phase 8: a sub-stepping control in which the bat is already sweeping. The wording is fixed in ec1a189 and f4afe90 |
| WR-02 | warning | fixed | aebc311, 07-REVIEW-FIX.md |
| WR-03 | warning | deferred | Phase 8: drive and aim at both bats, opt-in in soak.ts. The activity line names each bat since f8f1473 |
| WR-04 | warning | fixed | a4645b8, 07-REVIEW-FIX.md |
| WR-05 | warning | fixed | 0eb947e, 07-REVIEW-FIX.md |
| WR-06 | warning | fixed | 42b6152, 07-REVIEW-FIX.md |
| IN-01 | info | fixed | e7ab08b, 07-REVIEW-FIX.md |
| IN-02 | info | deferred | Phase 8: it changes addBall anyway when it removes the hidden world step |
| IN-03 | info | fixed | 1ac8319, 07-REVIEW-FIX.md |
| IN-04 | info | fixed | c200903, 07-REVIEW-FIX.md |
| IN-05 | info | fixed | 8835fd3, 07-REVIEW-FIX.md |
| IN-06 | info | fixed | dab8be4, 07-REVIEW-FIX.md |
| IN-07 | info | fixed | f674e42, 07-REVIEW-FIX.md |
| IN-08 | info | fixed | 01b900f, 07-REVIEW-FIX.md |
| IN-09 | info | fixed | 6fb2b95, 07-REVIEW-FIX.md |
| IN-10 | info | deferred | Phase 9: before it changes the wiring in main.ts |
| IN-11 | info | fixed | 138e980, 07-REVIEW-FIX.md |
| WR-07 | warning | fixed | Round 2. 299c606; the tag was moved to be2a2e4 with the user's approval |
| IN-12 | info | fixed | Round 2. 0b281cc |
| IN-13 | info | deferred | Round 2. Phase 8: fix the driver. The gate's header is corrected in a23f0a0 |
| IN-14 | info | fixed | Round 2. f4afe90 |
| IN-15 | info | fixed | Round 2. b23abce |
| RS-01 | info | deferred | 07-08, not a review finding. Phase 8: the refit has to clear it |
| RS-02 | info | deferred | 07-08, not a review finding. Phase 8: the refit has to clear it |
| RS-03 | info | deferred | 07-08, not a review finding. Phase 8: the refit has to clear it |
| RS-04 | info | deferred | 07-08, not a review finding. Phase 8: the refit has to clear it |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
