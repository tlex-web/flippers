# Project Retrospective

*A living document updated after each milestone. Lessons feed forward into future planning.*

## Milestone: v1.1 — Rescale & Progression

**Shipped:** 2027-01-01
**Phases:** 6 (none inserted) | **Plans:** 106 | **Sessions:** not tracked

### What Was Built

- A 0.10 m ball on a lower table that is computed from the ball radius. 83 of 152 flips from the root of the bat clear their own slingshot, against 10 of 142 in v1.0.
- Drop targets, spinner, orbits and a saucer, then four missions and five ranks that use them.
- 2-ball multiball with a relighting jackpot, and the finale First Light with two balls for 45 s.
- A measuring side that grew with the game: one place that composes it, five closed sets of recordings, scripted players, a gap table and a trap sweep over the whole table, and one command that checks it all.

### What Worked

- **The order.** Groundwork that must not change play came first (Phase 7), then the geometry, then the rules. No phase had to be inserted; v1.0 needed six.
- **Recordings compared bit for bit.** They turned "this refactor changes nothing" from a claim into a test, for package updates as well as for the move from one ball to several.
- **Switches for new rules.** Each phase built its rules behind a switch that stays off until they are measured and played. Older recorded games turn it off by name, so old proofs stayed valid while the game grew.
- **The phase-close rule.** Every review finding ends as fixed, rejected with a reason, or owned by a named phase, and review has at most two rounds. All six phases closed with 0 open findings.
- **Play sessions with few, concrete questions.** The user picked the ball size from three builds, moved the saucer, cut the Dynamo to 15 spins and had dark marks removed. None of that came out of a measurement.
- **A table of all states and events.** It found a hang that nobody had thought of: two balls that wedge each other between the resting bats.

### What Was Inefficient

- **Stale verification reports, again.** 5 of 6 are stale at the close, and it took an override, although lesson 3 of v1.0 names exactly this.
- **Frame time was put off three times.** It was missed at pixel ratio 2 in Phase 9 and never measured on a quiet computer in Phases 11 and 12. Waiting an hour for a quiet moment on the computer that runs everything else did not work.
- **Time limits on a busy computer.** The unit stage failed on time alone in Phase 10, Phase 12 and the audit, and had to be repeated each time.
- **Papers.** 426 of 759 commits are `docs` (56%; v1.0: 57%), and STATE.md had grown to 577 lines by the close.
- **Questions without an answer.** Many points were asked in play sessions and not commented, and several were asked twice.

### Patterns Established

- A recording set is made once, after the approval, and closed. The approved table gets a frozen element list of its own.
- A gate reports what it checked and fails at zero. A skipped test fails the whole check.
- A missed goal passes only on record, with the user's words.
- Limits are never moved. After a change of points the reference is measured again.
- What a phase leaves open stands in its ledger, one row with one owner.

### Key Lessons

1. Put the groundwork and the geometry before the rules, and prove the groundwork with recordings. This is what removed the inserted phases.
2. Plan one verification at the end of a milestone, or let the audit take that place openly. Reports from early phases cannot stay fresh while later phases build on the same files.
3. Measure frame time early and on a computer that does nothing else. Later it turns into an acceptance instead of a result.
4. Give heavy test files room before the computer is busy: split them by seed, as was done for the slow launch and bot tests in Phase 9.
5. Ask the user few things per session, each with a clear default. What stays uncommented is a default, not an approval.

### Cost Observations

- Model mix: 751 of 752 commits with a model line name Opus 5.6, one names Sonnet 5.6
- Sessions: not tracked
- Commits: 759 before the audit commit (docs 426, test 122, feat 95, fix 84, refactor 21, other 11)
- Notable: 475 of the commits fall on three days, 2026-12-23 to 12-25, in which Phases 7 to 9 were built and Phase 10 begun

---

## Milestone: v1.0 — MVP

**Shipped:** 2026-11-25
**Phases:** 12 (6 planned + 6 inserted) | **Plans:** 84 | **Sessions:** not tracked

### What Was Built

- Tunnel-proof fixed-step physics: Planck.js CCD at 120 Hz, a seeded 630 s swept-containment soak with a proven-red CCD-off control, and bit-identical state at 60/120/144 Hz.
- Weighty keyboard flippers on motorized revolute joints, with a cradle FSM, sub-frame input and adaptive angular sub-stepping. Windows Shift quirks are healed.
- An original space-themed table from one parametric `table/spec`, a hold-to-charge plunger, a typed collision bus, and a full 3-ball ruleset with nudge/tilt, skill shot, bonus, ball save with kickback, and a local high score.
- A procedural Canvas 2D look and 13 runtime-synthesized Web Audio voices, with zero assets enforced by a test gate.
- Juice: shake, particles, lamps, lighting and count-up score, all honoring reduced motion. Then six tech-debt phases hardened slings, HUD layout and the favicon gate.

### What Worked

- **Risk-first ordering.** Physics (Phase 1) and flipper feel (Phase 2) were proven in isolation before any table existed, so the Core Value was never at risk late.
- **RED-control gates.** Every safety proof (CCD soak, sub-stepping, pinch sweep, own-sling gate, ball search) shipped with a negative control that goes red. That made "green" trustworthy.
- **Determinism replays.** Bit-identical replays at 60/120/144 Hz, with and without presentation attached, caught presentation code that leaked into the sim, and made render-only claims checkable ("byte-identical to <sha>").
- **One spec for colliders and drawing.** No hit/draw drift bugs appeared after Phase 3.
- **By-hand feel checkpoints** (D-09, D-12, the UAT rounds) as blocking gates for anything feel-related. Numbers alone would have approved the pre-06.3 sling.
- **Throughput after the re-scope.** Phases 3 through 06.4.1.1 (71 plans) ran in 7 days (2026-11-19 → 11-25) on the established gate pattern.

### What Was Inefficient

- **Six inserted tech-debt phases (06.1–06.4.1.1) after the planned scope finished**, each spawned partly by the review and re-review of the one before. Review-disposition ledgers kept re-opening (re-reviews reused ids, so fixed rows were dropped). The milestone closed with ~30 info-level rows still open.
- **Slingshot geometry against flipper shots** took three phases (06.1 pinch, 06.3 trim, 06.4 rim) and still leaves the root-strip limit. The real cause is the bat-to-ball scale (2.5 ball radii vs ~5.6 on a real table), which was set in Phase 2 and never revisited against table geometry.
- **Windows Shift handling** took 5 of Phase 4's 15 plans (04-11..04-15) and two debug sessions. Platform keyboard quirks were not considered at input-design time.
- **Stale verifications.** Later tech-debt phases touched covered files, so 8 of 12 VERIFICATION reports went stale and the milestone needed an override close.
- **Planning overhead.** 452 of 788 commits are `docs`. The ratio of planning artifacts to code was high for the small-fix phases.

### Patterns Established

- Every safety or containment proof ships with a permanent RED control and a replayable seed.
- Render/DOM-only changes state their boundary as byte-identical files against a named sha and prove it with both determinism replays.
- The world write path is single and ordered: bus listeners only record and award, and `service()` applies impulses.
- Read-only getters for presentation (`isBallOnPlunger`, `getBallSearchCount`) that the sim never reads.
- Measured layout decisions (`sideHudClears`, `heightUnderBar`) instead of breakpoints.
- `.prettierignore` keeps tooling out of `.planning/`, so review ledgers are never reformatted.

### Key Lessons

1. Fix proportions before geometry. Check physical ratios (bat length vs ball radius) against the real-world reference when they are first set. Tuning table geometry around a wrong scale costs several phases and still leaves residuals.
2. Cap review loops. Decide up front how many re-review rounds a fix phase gets (06.4.1.1 D-09 did this), and disposition info-level rows in the same phase instead of carrying them forward.
3. Re-verify once, at the end. When tech-debt phases touch earlier phases' files, plan a single end-of-milestone re-verification instead of letting reports go stale one by one.
4. Treat target-platform input quirks (Windows VK_SHIFT merge, Sticky Keys) as design inputs for keyboard games, not UAT discoveries.

### Cost Observations

- Model mix: not tracked (config `model_profile: quality`)
- Sessions: not tracked
- Commits: 788 total (feat 100, fix 91, test 134, docs 452, other 11)
- Notable: two bursts. Phases 1–2 took 2 days (2026-07-15/16). After a four-month pause and the 2026-11-19 re-scope to an original table, everything else took 7 days at 47–151 commits a day.

---

## Cross-Milestone Trends

### Process Evolution

| Milestone | Sessions | Phases | Key Change |
|-----------|----------|--------|------------|
| v1.0 | — | 12 (6 inserted) | Risk-first phases, RED-control gates, determinism replays as the render-only boundary proof |
| v1.1 | — | 6 (none inserted) | Phase-close rule with capped reviews, closed recording sets, new rules behind switches, play sessions as the gate |

### Cumulative Quality

| Milestone | Tests | Coverage | Zero-Dep Additions |
|-----------|-------|----------|-------------------|
| v1.0 | 1,523 (+ soak 4/4) | not measured | 1 runtime dep (planck); jsdom dev-only |
| v1.1 | 5,417 (+ soak, all gates) | not measured | none added |

### Top Lessons (Verified Across Milestones)

1. Fix proportions and geometry first. v1.0 tuned around a wrong ball size for three phases; v1.1 changed it once, before anything was built on it, and inserted no phase.
2. Cap review rounds and give every finding an end in its own phase. v1.0 closed with about 30 open rows, v1.1 with none.
3. A proof needs a control that fails. In both milestones gates were green for the wrong reason until they had to show what they had checked.
4. Verification reports of early phases go stale in every milestone that builds on the same files (8 of 12, then 5 of 6).
