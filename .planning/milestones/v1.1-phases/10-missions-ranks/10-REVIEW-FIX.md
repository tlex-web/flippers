---
phase: 10-missions-ranks
fixed_at: 2026-12-25T23:39:00Z
review_path: .planning/phases/10-missions-ranks/10-REVIEW.md
iteration: 1
findings_in_scope: 3
fixed: 3
skipped: 0
status: all_fixed
---

# Phase 10: Code Review Fix Report

**Source review:** .planning/phases/10-missions-ranks/10-REVIEW.md (round 2, the last one)
**Iteration:** 1

**Summary:**
- Findings in scope: 3
- Fixed: 3
- Skipped: 0

Fixed by the session that runs the phase, as 10-REVIEW-LEDGER.md says. One new test and comments: no rule, value, look, sound or recording changed, and the built script is the same file as in the approved build (`index-n7WtPZ9A.js`).

| Finding | Severity | Result | Commit |
|---|---|---|---|
| IN-01 | info | fixed, comments only | `2b13376` |
| IN-02 | info | fixed, comment and ledger | `2b13376` |
| IN-03 | info | fixed | `dd8fd31` |

## Fixed Issues

### IN-01: Comments still say that every closed set plays without the missions

**Files modified:** `replay-scenarios.ts`, `compose-game.ts`, `full-table-game.ts`, `bonus.ts`, `lamps.test.ts`, `ranks.ts`
**Applied fix:** Each comment names the sets it means. The fixed columns are closed, and what is new becomes a part in `FULL_TABLE_PARTS`. The long line in `ranks.ts` is wrapped.

### IN-02: The recorded game does not show what happens to a failed mission, and the list of gaps does not say so

**Files modified:** `replay-missions.test.ts`, `10-REVIEW-LEDGER.md`
**Applied fix:** One more sentence in the header and in the ledger's row for Phase 11. The recording stays as it is.

### IN-03: Nothing notices when a replay stops being played at one of its render rates

**Files modified:** `replay-scenarios.test.ts`
**Applied fix:** One test names the rates of all eleven recorded scenarios, so of all three closed sets and not only of `v1.1-missions`: 60, 120 and 144 Hz, and 120 for the two that never touch the render loop.
**Proof:** With `RENDER_RATES` cut to `[60]` it fails: `game: expected [ 60 ] to deeply equal [ 60, 120, 144 ]`.
