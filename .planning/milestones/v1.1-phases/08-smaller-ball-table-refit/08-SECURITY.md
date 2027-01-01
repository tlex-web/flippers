---
phase: "08"
slug: "smaller-ball-table-refit"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-24"
---

# Phase 08 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail. Register authored at plan time (`<threat_model>` blocks in 08-01 to 08-18), checked by the security auditor.

**Phase:** 08, smaller-ball-table-refit. **Closed:** 41/41. **ASVS level:** 1, block on high. **Audited at:** `266d84a`

"Run" = I ran it in this audit: 11 single test files, 178 tests passed, and `ship-check.mjs`, exit 0. "Record" = the evidence is a planning record, because the mitigation is a procedure and not code. I only read the soak gates, trap sweep, drain bot and size checks; their pass comes from your `99bcab8` run.

### Trust boundaries

| Boundary | Data crossing |
|---|---|
| Gates, probes and measurements to the reader or the deciding user | exit codes, `[activity]` and `[target]` lines, 08-MEASUREMENTS.md |
| Build setting, table data and `addBall` callers to the physics world | ball radius, element specs |
| User decision to shipped default and approved commit | size, ship verdict, session 2 approval |
| Recorder to the repo | replay files |
| Review findings to the table | late fixes |
| Preview servers to the network | local builds |

### Threat verification

| ID | Category | Component | Severity | Disposition | Status | Evidence |
|---|---|---|---|---|---|---|
| T-08-01 | Spoofing | gate passes while its bat stands still | high | mitigate | closed | 90% floor in all four: `soak.gate.test.ts:79`, `table-soak.gate.test.ts:78`, `reactive-table-soak.gate.test.ts:96`, `flipper-tunnel.gate.test.ts:128`. Counts per bat required. The floor alone missed a bat that stops after one sweep; `MIN_FLIPS_PER_SECOND` (`83157e7`) closes that |
| T-08-02 | Tampering | v1.0 soak recording | medium | mitigate | closed | `driveBothBats?` is opt-in, `soak.ts:117`. v1.0 folder has no diff since Phase 7 |
| T-08-03 | Denial of Service | per-frame work in `drawBalls` | low | mitigate | closed | Widths set in `resize()`, `table-renderer.ts:448`. No-gradient and no-blur tests, `table-renderer.test.ts:227-245` |
| T-08-04 | Tampering | sling without a kick face | medium | mitigate | closed | `spec.ts:87`, `resolve.ts:271-279`, throw at `reactive-elements.ts:337`. Tests `resolve.test.ts:351-366` (run), `reactive-elements.test.ts:455` |
| T-08-05 | Spoofing | sub-stepping proof that works through something else | high | mitigate | closed | `flipper-tunnel.test.ts:254-307`, other bat stopped at `soak.ts:698,775`. Run: 75, 140, 185 of 1,000 get through without it, 0 with it. Both-arms mutation: 08-04-SUMMARY |
| T-08-06 | Repudiation | a sink through the bat that no gate reports | high | mitigate | closed | Both bats each step, `soak.ts:870-882`. Unit cases `containment.test.ts:161-220` (run) |
| T-08-07 | Denial of Service | resting spot stalls a game | high | mitigate | closed | `table-gaps.test.ts` (run): 0 forbidden, 0 unexpected; the v1.0 hinge fails at 0.12, 0.10 and 0.09 m |
| T-08-08 | Tampering | frozen fixture drifts | medium | mitigate | closed | `v1-layout.ts:2` "DO NOT EDIT", literals only, one commit ever (`17e50d5`), which had the deep-equal check |
| T-08-09 | Denial of Service | bad radius in `addBall` | medium | mitigate | closed | `planck-world.ts:651` checks before the body exists, RangeError at `:164`. `substep.test.ts:234` (run) |
| T-08-10 | Denial of Service | tiny ball drives up sub-steps | low | mitigate | closed | Cap follows the smallest ball, `planck-world.ts:641-646`. Setting refuses below 0.09 m, stricter than planned (`ball-radius.ts:25`) |
| T-08-11 | Tampering | one ball's arrival changes another's path | high | mitigate | closed | Hidden step removed (`a84204e`, `6c44346`). Bit-exact test `collision-event.test.ts:230` (run) |
| T-08-12 | Tampering | share improved by moving the probe | high | mitigate | closed | `root-shot-v1.test.ts` (run): 10 of 142, v1.0 feel pinned. `5a639da` has no `spec.ts` change; since then `root-shot.ts` changed in its header comment only |
| T-08-13 | Repudiation | target read as something easier | medium | mitigate | closed | `root-shot.test.ts:119,230` prints share, on-bat share and ceiling together |
| T-08-14 | Denial of Service | ball that never drains | high | mitigate | closed | `trap-sweep.test.ts`: 6 runs of 150, at most 6 stuck; v1.0 hinge must exceed 6 |
| T-08-15 | Spoofing | bot seconds taken as a person's | medium | mitigate | closed | `drain-bot.ts:5-8` and the gate header; the gates assert only the ball count and activity |
| T-08-16 | Denial of Service | wall or sensor does not follow the hinge | high | mitigate | closed | `table-world.test.ts:496` (drain), `:508` (inlanes). Trap sweep is in the size checks, `check.mjs` `SIZE_FILES` |
| T-08-17 | Tampering | v1.0 table changed while it still shipped | high | mitigate | closed | `52dfaae` `spec.ts:429` branches at v1.0's radius. `replay-v1.test.ts` lived until the switch (`0be3140`), retired on the user's "c and f ok" |
| T-08-18 | Denial of Service | radius gives a broken table | low | mitigate | closed | `resolve.ts:167` (crossing), `:211` (spacing), upper limit 0.12 at `ball-radius.ts:32` |
| T-08-19 | Repudiation | regression hidden by a new expected value | high | mitigate | closed | Record: "Sorted tests" gives cause and verdict per failure. Nine commits, one file each (`b32ebaa` to `c20757c`) |
| T-08-20 | Spoofing | control stops failing | high | mitigate | closed | Record: "Failing controls", 13 rows at each size, repeated under "Final" |
| T-08-21 | Information Disclosure | servers, session 1 | low | mitigate | closed | No `--host` in the plan's command or the config. Record: stopped by process id. Ports 5180 to 5183 are free now |
| T-08-22 | Spoofing | size or permission the user did not give | high | mitigate | closed | Reply quoted word for word, pick and verdict on separate lines, `ship-check.mjs` (run) |
| T-08-23 | Denial of Service | trap brought back by the last change | high | mitigate | closed | 08-12 changed nothing. After refit round 2, record "The whole table again": 0 gaps, 0 spots, 0 stuck at three sizes |
| T-08-24 | Repudiation | missed target shipped undecided | high | mitigate | closed | `TARGET_RECORDS` is empty, 83 of 152 meets 50%, `ship-check.mjs` (run) |
| T-08-25 | Information Disclosure | servers, 08-12 | low | mitigate | closed | Not needed: that session never took place |
| T-08-26 | Tampering | shipped size is not the user's | high | mitigate | closed | `ball-radius.ts:18` is 0.1, the last verdict says 0.10 m |
| T-08-27 | Repudiation | clean-up quietly changes play | medium | mitigate | closed | Record: 08-14-SUMMARY, equal SHA-256 of table and 40 s game; a changed bumper changes them |
| T-08-28 | Tampering | v1.0 recordings overwritten | high | mitigate | closed | `replays.record.ts:54` fixed v1.1 folder, `:125` flag `wx`. No commit ever modified, deleted or renamed a v1.0 file |
| T-08-29 | Repudiation | finding raised, then lost | medium | mitigate | closed | I compared the ids: all 21 have a ledger row |
| T-08-30 | Tampering | fix quietly moves the table | high | mitigate | closed | Record: "Changes after session 1" and "Round 2, after review round 1", both before session 2 |
| T-08-31 | Tampering | source change after the last review | medium | mitigate | closed | `git diff 033b087 3d5e29a` on src, scripts and `index.html` is empty |
| T-08-32 | Spoofing | old numbers shown as final | medium | mitigate | closed | Record: "Final" names `033b087` and lists the numbers that differ |
| T-08-33 | Tampering | table changed after approval | high | mitigate | closed | Since `3d5e29a` only the nine recordings and `replay-v11.test.ts` were added. That test (run): 24 of 24 |
| T-08-34 | Spoofing | approval at one rate recorded as both | medium | mitigate | closed | Record: `hz.html` was served, the question named 60 and 144 Hz, the answer was "yes". The record says that the reply names no measured rate |
| T-08-35 | Information Disclosure | servers, session 2 | low | mitigate | closed | Record: stopped. Ports are free now |
| T-08-36 | Repudiation | missed goal passes quietly | high | mitigate | closed | `target-records.ts:114-149`, `target-records.test.ts` 9 tests (run) |
| T-08-37 | Spoofing | a pick or old line taken as permission | high | mitigate | closed | `ship-check.mjs` takes the last verdict line only, and only a quoted yes. Record: exit 0 before the first edit of 08-13 |
| T-08-38 | Spoofing | clean-up takes a control's teeth out | high | mitigate | closed | Record: 08-15-SUMMARY compares with the "shipped" column. 10 of 142 (run) |
| T-08-39 | Tampering | automatic review replaces the rounds' rows | medium | mitigate | closed | Own ledger with `R1-` and `R2-` ids. `08-REVIEW.md` has one commit, `3d5e29a`, after both rounds |
| T-08-40 | Repudiation | automatic review finding without an owner | medium | mitigate | closed | Owner and three allowed ends, in 08-REVIEW-LEDGER.md and 08-18-SUMMARY |
| T-08-SC | Tampering | npm installs | high | mitigate | closed | `package.json` and `package-lock.json` have no commit since Phase 7 ended (`6ddb732`) |

**Accepted risks:** none. No threat has the disposition accept or transfer.
**Unregistered flags:** none. No SUMMARY raises a threat flag.

**Refit round 2** (`addb947`, `3a63008`) has no plan and no register. It weakened no registered mitigation: no floor, limit or probe rule changed. It added two `save-post` gates that `check.mjs` requires, and more checks in `resolve()`.
It did loosen one unregistered test. The trough case in `reactive-table.test.ts` asked for no post event at all; now it asks for none from above, no save spent and no kick. The commit gives the reason (the 0.12 m ball).
T-08-40 covers the rule only. `08-REVIEW.md` is still the start page, so the automatic review has yet to report there.

**threats_open:** 0

## Security Audit 2026-12-23

| Metric | Count |
|---|---|
| Threats found | 41 |
| Closed | 41 |
| Open | 0 |
