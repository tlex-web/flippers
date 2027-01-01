---
status: complete
phase: 11-lock-multiball-jackpot
source: [11-VERIFICATION.md]
started: 2026-12-28T16:33:08Z
updated: 2026-12-28T17:30:10Z
---

## Current Test

[testing complete]

## Tests

### 1. The time of a frame at 60 Hz
expected: 99th percentile under 16.7 ms at pixel ratio 1 and 2 on a quiet computer, or the user accepts the 60 fps clause without that measurement
result: pass
note: Accepted by the user on 2026-12-28 without a quiet measurement. Asked "How did it run when you played?", with the numbers of both days and the limit of 16.7 ms in the question, the user chose "No stutter, accept it". Its description: "You saw no stutter when playing at 60 and 144 Hz. Phase 11 closes without a quiet measurement, and Phase 12 stays responsible for measuring it." So the 99th percentile was not shown to be under 16.7 ms, and nobody may write that it was. Tried again after the verification, on 2026-12-28 from 17:19 to 17:23, three runs of `shots.mjs --ref WORK --bench multiball-busiest`. The load was 11 % when they were started and 43 to 58 % while they ran, because browser tests of another project began. Median / 99th percentile in ms at ratio 1: 14.27 / 40.07, 26.18 / 39.06, 10.38 / 29.31. At ratio 2: 27.84 / 42.25, 28.29 / 41.56, 10.41 / 22.94. Reading one pixel alone took a median of about 5 ms in the first two runs, more than twice as long as in the third, so the graphics chip was busy too. These runs do not count, and they are worse than those of 2026-12-27. Then a script waited 8 minutes for a load below 8 %. It never came.

### 2. Is the jackpot heard while both balls are in the bumpers?
expected: The jackpot is heard clearly
result: pass
note: One question for tests 2 to 4, on 2026-12-28. The user chose "All fine": "The jackpot is easy to hear over the bumpers, the blinking is calm enough, and both balls can be followed at full speed."

### 3. Do the lamps that blink together in multiball feel restless?
expected: They do not
result: pass
note: "All fine", see test 2

### 4. Can both balls be followed at speed with all lamps lit?
expected: They can
result: pass
note: "All fine", see test 2

### 5. An orbit arrow can come on four times in a second
expected: The user accepts the one known exception (2 of 211 seeded games, with the light of a bat touch), or wants it fixed in Phase 12
result: pass
note: The user chose "Fix in Phase 12 (Recommended)" on 2026-12-28. The approved and recorded game stays as it is. The row stands in `11-REVIEW-LEDGER.md`, "Handed on to later phases"

## Summary

total: 5
passed: 5
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps
