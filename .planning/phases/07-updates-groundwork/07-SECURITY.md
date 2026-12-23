---
phase: "07"
slug: "updates-groundwork"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-23"
---

# Phase 07 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

Register authored at plan time (`<threat_model>` blocks in 07-01 to 07-08). No SUMMARY raised a threat flag. ASVS level 1, block on high.
Evidence is L1: grep and command results at 51fbe7a, after both rounds of review fixes.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| npm registry to the developer machine and the deployed bundle | downloaded code runs at install and build time, and Planck ships to players | packages |
| browser to the local dev server | the fixed Vite advisories are about this boundary | local source files |
| environment variable to build | text from the shell or an env file becomes a physics constant in the bundle | one number, not secret |
| recording files to test verdict | the verdict on every later change rests on these files being the real v1.0 values | nine text files |
| check runner and gate output to the reader | a pass is trusted as evidence that something was checked | exit codes and `[activity]` lines |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-07-01 | Tampering | `src/harness/recordings/v1.0` | high | mitigate | `replays.record.ts` keeps existing files and writes with flag `wx`. Nine recordings tracked; `git log --diff-filter=MDR` on the folder is empty | closed |
| T-07-02 | Spoofing | `replay-v1.test.ts` | high | mitigate | Tests: one recording per scenario; a missing, empty or short file throws; a change of one double is rejected | closed |
| T-07-03 | Repudiation | `scripts/check.mjs` | medium | mitigate | One line per check with its exit code. `--with-failing-check` rerun: exit 1 | closed |
| T-07-04 | Denial of Service | dev-server probe | low | mitigate | `check.mjs:240` binds 127.0.0.1; `:266` closes in `finally` | closed |
| T-07-05 | Information Disclosure | Vite dev server before 8.4.5 | critical | mitigate | `vite` pinned to 8.4.5; `npm audit --audit-level=high` finds 0 vulnerabilities | closed |
| T-07-06 | Tampering | physics after the Planck bump | high | mitigate | All nine recordings match on Planck 1.5.1, in every full check since f6dd378 | closed |
| T-07-07 | Tampering | packages moved by the audit fix | medium | mitigate | New name traced in 07-02-SUMMARY; 187 packages have verified registry signatures | closed |
| T-07-08 | Elevation of Privilege | an accidental deploy | medium | mitigate | `origin/master` is still a1af52d. On 2026-12-23 the `v1.0` tag alone was pushed, with the user's approval; the workflow runs on `master` only, and no run started | closed |
| T-07-09 | Tampering | launch, nudge, search and sling values | high | mitigate | Divisions kept in the source, exact-value tests, recordings match | closed |
| T-07-10 | Denial of Service | `constants.ts` load order | medium | mitigate | `ballMass` (line 251) stands above the plunger speeds (294, 305); every test imports the module | closed |
| T-07-11 | Tampering | sub-step limit per world | high | mitigate | `substep.test.ts:192`: two sizes side by side in both build orders. `subSteps` is a column in the flipper recordings | closed |
| T-07-12 | Spoofing | soak and containment tolerances | high | mitigate | `containment.test.ts:35` pins `contactSlop(0.2)` to 0.05. The CCD-off and sub-step-off controls still fail as they should, and `soak-cases` records it. What the sub-step control does not show is 07 WR-01, owned by Phase 8 | closed |
| T-07-13 | Denial of Service | a zero or non-finite ball radius | low | mitigate | `planck-world.ts:364` throws a RangeError. `addBall`'s own radius is 07 IN-02, owned by Phase 8 | closed |
| T-07-14 | Tampering | `VITE_BALL_RADIUS_M` | medium | mitigate | `parseBallRadius` runs in `vite.config.ts:12` and `constants.ts:52`; bad inputs tested. `check.mjs` also refuses a size set in an env file | closed |
| T-07-15 | Spoofing | gates that pass without checking anything | high | mitigate | `reportActivity` throws on zero, uncounted or unnamed activity; `check.mjs` requires a line from every gate and probe. Strengthened by WR-02, WR-04 and IN-12 | closed |
| T-07-16 | Tampering | event counting in the soak loop | medium | mitigate | The `soak-cases` recording still matches | closed |
| T-07-17 | Information Disclosure | `VITE_` values in the bundle | low | accept | See the accepted risk below | closed |
| T-07-18 | Information Disclosure | servers during the checkpoint | low | mitigate | Replaced by static builds served on this machine only (07-08-SUMMARY); stopped, ports 5180 to 5183 free | closed |
| T-07-19 | Repudiation | a small-size problem noticed and then lost | medium | mitigate | Four resting spots are RS-01 to RS-04 in the disposition ledger, owned by Phase 8 | closed |
| T-07-20 | Spoofing | a size check that runs at 0.2 m | medium | mitigate | `sizeProblems` in `check.mjs:184` compares the size in each line with the one asked for; mutation in 07-08-SUMMARY | closed |
| T-07-21 | Spoofing | a skipped comparison read as a match | high | mitigate | `--with-skipped-tests` rerun: "FAILED: 23 skipped tests", exit 1. The runner drops the size setting from its children | closed |
| T-07-22 | Spoofing | a small-size proof that ran at 0.2 m | medium | mitigate | Rerun at 0.12, 0.10 and 0.09 m: the two gates on the real table name the requested size. The proof-box gates name 0.2 m, which is the ball they are built for (IN-06). `check.mjs` compares the size for the size checks | closed |
| T-07-SC | Tampering | npm installs | high | mitigate | `package-lock.json` changed in three commits only (3439de0, 6801f09, f6dd378), all in 07-02. No new top-level package | closed |

*Status: open · closed · open — below high threshold (non-blocking)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-07-01 | T-07-17 | The ball radius is not secret, and no other `VITE_` value exists | plan 07-07 | 2026-12-23 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-23 | 23 | 23 | 0 | orchestrator (L1, no auditor needed: register written at plan time, none open) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-23
