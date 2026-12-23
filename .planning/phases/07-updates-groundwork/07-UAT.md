---
status: testing
phase: 07-updates-groundwork
source: [07-VERIFICATION.md]
started: 2026-12-23T10:50:47.273Z
updated: 2026-12-23T10:50:47.273Z
---

## Current Test

number: 1
name: Env-file refusal with a real file. (1) In the project folder create the file .env.local with the one line VITE_BALL_RADIUS_M=0.1. (2) Run npm run check -- --only test. (3) Run npm run check -- --only build. (4) Run npm run check -- --only size-0.12. (5) Delete .env.local.
expected: |
  Steps 2 and 3 stop at once with exit 1 and say that an env file sets VITE_BALL_RADIUS_M (Vite mode test, then production). Step 4 runs and exits 0. No ROADMAP success criterion depends on this.
awaiting: user response

## Tests

### 1. Env-file refusal with a real file. (1) In the project folder create the file .env.local with the one line VITE_BALL_RADIUS_M=0.1. (2) Run npm run check -- --only test. (3) Run npm run check -- --only build. (4) Run npm run check -- --only size-0.12. (5) Delete .env.local.
expected: Steps 2 and 3 stop at once with exit 1 and say that an env file sets VITE_BALL_RADIUS_M (Vite mode test, then production). Step 4 runs and exits 0. No ROADMAP success criterion depends on this.
result: [pending]

### 2. Sign off the 15 judgment-tier prohibitions (table 'Prohibitions' in this report). Reply 'approved' or name the one you dispute.
expected: Each is confirmed. The verifier's verdict is that all 15 hold, but it is not authoritative.
result: [pending]

## Summary

total: 2
passed: 0
issues: 0
pending: 2
skipped: 0
blocked: 0

## Gaps
