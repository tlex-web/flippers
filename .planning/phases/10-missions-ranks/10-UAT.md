---
status: testing
phase: 10-missions-ranks
source: [10-VERIFICATION.md]
started: 2026-12-26T00:24:59Z
updated: 2026-12-26T00:24:59Z
---

## Current Test

number: 1
name: The score bar with the fonts of a Mac or an iPhone
expected: |
  No text of the score bar is cut off or passes its edge at 320 to 375 px, and the table is not covered
awaiting: user response

## Tests

### 1. The score bar with the fonts of a Mac or an iPhone
expected: On a device with Menlo or SF Mono no text of the score bar is cut off or passes its edge at 320 to 375 px, and the table is not covered. Or the user accepts it without such a device
result: [pending]
note: Measured after the verification, with a stand-in, because this computer has neither font. Courier New was stretched to 0.602, 0.618 and 0.63 em per character in the real page in Chrome, in eight windows from 320x568 to 1440x900 and 17 states: 408 pages measured, 0 problems. The control with 0.68 em has 86 problems. Menlo is taken to be 0.602 em and SF Mono about 0.62 em wide. Both numbers are from memory; a web search on 2026-12-26 found no source for them. The shapes of the letters, Safari and a real phone stay unseen.

## Summary

total: 1
passed: 0
issues: 0
pending: 1
skipped: 0
blocked: 0

## Gaps
