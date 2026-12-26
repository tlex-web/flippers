---
status: complete
phase: 10-missions-ranks
source: [10-VERIFICATION.md]
started: 2026-12-26T00:24:59Z
updated: 2026-12-26T08:50:43Z
---

## Current Test

[testing complete]

## Tests

### 1. The score bar with the fonts of a Mac or an iPhone
expected: On a device with Menlo or SF Mono no text of the score bar is cut off or passes its edge at 320 to 375 px, and the table is not covered. Or the user accepts it without such a device
result: pass
note: Accepted by the user without such a device, not tested on one. The user was asked "Can I close Phase 10 with the Apple fonts untested on a real device and those points covered only by your overall approval?" and answered "Yes". Look at it on a real phone once the game is online. Measured after the verification, with a stand-in, because this computer has neither font. Courier New was stretched to 0.602, 0.618 and 0.63 em per character in the real page in Chrome, in eight windows from 320x568 to 1440x900 and 17 states: 408 pages measured, 0 problems. The control with 0.68 em has 86 problems. Menlo is taken to be 0.602 em and SF Mono about 0.62 em wide. Both numbers are from memory; a web search on 2026-12-26 found no source for them. The shapes of the letters, Safari and a real phone stay unseen.

### 2. The points that were never judged one by one
expected: The user accepts that these rest on the approval of the whole game: a finished mission, a new rank and the multiplied bonus as a reward, the five sounds, the 15 spins, `BONUS n` covered for up to three seconds, the white flashes in the lap of light
result: pass
note: Asked in the same question as item 1, with the five points listed above it, and answered with the same "Yes". None of them was commented by name.

## Summary

total: 2
passed: 2
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps
