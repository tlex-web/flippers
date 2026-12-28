---
status: testing
phase: 11-lock-multiball-jackpot
source: [11-VERIFICATION.md]
started: 2026-12-28T16:33:08Z
updated: 2026-12-28T16:33:08Z
---

## Current Test

number: 1
name: The time of a frame at 60 Hz
expected: |
  99th percentile under 16.7 ms at pixel ratio 1 and 2 on a quiet computer, or the user accepts the 60 fps clause without that measurement
awaiting: user response

## Tests

### 1. The time of a frame at 60 Hz
expected: 99th percentile under 16.7 ms at pixel ratio 1 and 2 on a quiet computer, or the user accepts the 60 fps clause without that measurement
result: [pending]
note: Tried again after the verification, on 2026-12-28 from 17:19 to 17:23, three runs of `shots.mjs --ref WORK --bench multiball-busiest`. The load was 11 % when they were started and 43 to 58 % while they ran, because browser tests of another project began. Median / 99th percentile in ms at ratio 1: 14.27 / 40.07, 26.18 / 39.06, 10.38 / 29.31. At ratio 2: 27.84 / 42.25, 28.29 / 41.56, 10.41 / 22.94. Reading one pixel alone took a median of about 5 ms in the first two runs, more than twice as long as in the third, so the graphics chip was busy too. These runs do not count, and they are worse than those of 2026-12-27. Then a script waited 8 minutes for a load below 8 %. It never came.

### 2. Is the jackpot heard while both balls are in the bumpers?
expected: The jackpot is heard clearly
result: [pending]

### 3. Do the lamps that blink together in multiball feel restless?
expected: They do not
result: [pending]

### 4. Can both balls be followed at speed with all lamps lit?
expected: They can
result: [pending]

### 5. An orbit arrow can come on four times in a second
expected: The user accepts the one known exception (2 of 211 seeded games, with the light of a bat touch), or wants it fixed in Phase 12
result: [pending]

## Summary

total: 5
passed: 0
issues: 0
pending: 5
skipped: 0
blocked: 0

## Gaps
