# Milestones

## v1.1 Rescale & Progression (Shipped: 2027-01-01)

**Delivered:** A smaller ball on a refitted table, so shots from the whole bat are usable, and an original game on top of it: drop targets, spinner, orbits and a saucer, four missions, five ranks, 2-ball multiball with a jackpot, and the finale First Light.

**Phases completed:** 6 phases (7–12, none inserted), 106 plans, 253 tasks

**Stats:**

- Timeline: 2026-12-22 → 2027-01-01 (11 days), 760 commits before the close
- Git range: `feat(quick-261222-tyz)` e788071 → `655a04c` (12-18, the last change to the game); audited at e1b8317
- Code: about 35,300 lines of non-test TypeScript and HTML in `src/` + `index.html`, about 74,400 lines of tests (173 test files, 5,417 unit tests, and a soak of 12 minutes)
- Build: 395 kB JS (104 kB gzip), zero image, font or audio assets

**Key accomplishments:**

1. **Groundwork that changed nothing (Phase 7):** Vite 8.4.5 and Planck 1.5.1, and code that no longer assumes a 0.2 m ball, with nine recordings of v1.0 play still equal bit for bit. `npm run check` is one command that fails on any failed check, skipped test or silent gate.
2. **A 0.10 m ball on a refitted table (Phase 8):** the user picked the size by playing three builds. 83 of 152 flips from the root of the bat clear their own slingshot (10 of 142 in v1.0), and no ball gets stuck.
3. **New targets (Phase 9):** a bank of three drop targets, a spinner, orbit shots on both sides, a saucer that holds the ball and sends it to the left bat, and two combo shots.
4. **Missions and ranks (Phase 10):** four missions with blinking goals, count and time in the HUD, and five ranks that multiply the end-of-ball bonus from 1x to 5x. The best rank survives a reload.
5. **Lock, multiball and jackpot (Phase 11):** "Double Dawn" with a ball save of about 10 s and a jackpot that an orbit relights. A table of states and events found and closed a real hang: two balls that wedge each other between the bats.
6. **The finale (Phase 12):** "First Light" for whoever reaches Dawnwarden: 45 s with two balls, every ball saved and every main shot a jackpot. Afterwards the missions pay double.

Each approved table is pinned by its own closed set of recordings, five sets from Phase 8 to Phase 12, compared bit for bit in every test run.

**Closeout type:** override_closeout

**Known verification overrides:** 0 newly acknowledged, 2 carried forward from a prior close (see STATE.md Deferred Items)

- 5 phase verifications are stale (7, 8, 9, 10, 11). Each passed when it was verified, and later phases changed files that it covers. The user accepted the v1.1 audit at HEAD e1b8317 in their place on 2027-01-01: integration 26/26, flows 8/8, 34 of 34 requirements working, status `tech_debt`.
- 8 open deferred items of Phase 7 were false alarms, rows of a measurement table in a resolved item. They are marked resolved, not acknowledged.
- The 2 items carried forward are the debug sessions of v1.0, whose fixes shipped in Phase 4.

**Known gaps:** none. All 34 requirements were checked off. One carries a limit: the 60 fps of the busiest moments (MBALL-05) were accepted by the user after playing and never shown on a quiet computer. What stays open stands in `ROADMAP.md`, "Backlog".

**Names:** a web search on 2027-01-01 found no pinball game that uses First Light, Double Dawn, or the names of the missions and ranks. That is the same result as on 2026-12-22, and it is absence of evidence, not proof.

**Archives:** `milestones/v1.1-ROADMAP.md`, `milestones/v1.1-REQUIREMENTS.md`, `milestones/v1.1-MILESTONE-AUDIT.md`, `milestones/v1.1-phases/`, `milestones/v1.1-quick/`

---

## v1.0 MVP (Shipped: 2026-11-25)

**Delivered:** A complete, playable original space-themed pinball table in the browser: tunnel-proof fixed-step physics, weighty keyboard flippers, a procedural Canvas 2D table, runtime-synthesized audio, a full 3-ball ruleset and portfolio-grade juice, with zero art or audio assets.

**Phases completed:** 12 phases (1–6 plus 6 inserted: 06.1, 06.2, 06.3, 06.4, 06.4.1, 06.4.1.1), 84 plans, 195 tasks

**Stats:**

- Timeline: 2026-07-15 → 2026-11-25 (133 days), 788 commits
- Git range: `feat(01-02)` 618819e → `fix(06.4.1.1-06)` 0b2c95a; audited at e6ab1a5; tag `v1.0` on the shipped commit be2a2e4 (moved there on 2026-12-23)
- Code: 122 files and about 44,600 lines in `src/` + `index.html` (about 15,750 lines of non-test TypeScript; 69 test files, 1,523 tests, soak 4/4)
- Build: about 311 kB JS (79 kB gzip), zero image, font or audio assets

**Key accomplishments:**

1. **Tunnel-proof physics (Phase 1):** Planck.js 1.5 with `setBullet` CCD on a fixed 120 Hz step. A 630 s seeded swept-containment soak stays green, with a CCD-off control that goes red, and state is bit-identical at 60/120/144 Hz.
2. **Flippers with real feel (Phase 2):** dynamic capsule bats on motorized revolute joints, a cradle FSM, sub-frame input and adaptive angular sub-stepping, so a bat can never sweep through the ball. "Heavy, not floaty" was approved by hand.
3. **Original table and game (Phases 3–4):** one parametric `table/spec` drives both colliders and drawing; a hold-to-charge plunger; a typed collision bus; bumpers, slingshots, rollovers and inlanes that score; nudge/tilt; and a 3-ball loop that replays bit-identically. Flipper input is hardened against Windows Shift quirks.
4. **Procedural look and sound (Phase 5):** a baked Canvas 2D playfield with interpolated moving parts at a stable 60 fps, and 13 Web Audio-synthesized cue voices on a 16-voice pool, guarded by an asset-free gate.
5. **Juice and rules (Phase 6):** screen shake, seeded particles, lamps and lighting, a rotating skill shot, an end-of-ball bonus tally, a 7 s ball save with a center-post kickback, and a localStorage high score with a fanfare. Reduced motion is honored throughout.
6. **Tech-debt hardening (06.1–06.4.1.1):** fixed the bat/sling pinch (2.6× → 1.00×), added a tilted-only ball search for the hinge-pocket soft-lock, trimmed the slings so mid-bat-to-tip flips clear them (61 → 0 of 94), added a measured narrow-viewport HUD bar, a procedural favicon behind a jsdom-validated gate, and an honest ready-only bar hint.

**Closeout type:** override_closeout

**Known verification overrides:** 3 newly acknowledged, 0 carried forward from a prior close (see STATE.md Deferred Items)

- 2 debug sessions (`left-shift-sticky-keys-flipper-stuck`, `shift-flipper-residual-stick`) still say `diagnosed`. Both were diagnosis-only, and their fixes shipped in gap-closure plans 04-11 to 04-14.
- 1 pending todo (`2026-11-24-rescale-bat-to-ball-for-root-shots`) is carried to the next milestone.
- 8 phase verifications are stale (3, 4, 5, 6, 06.1, 06.2, 06.3, 06.4). Their VERIFICATION.md says `passed`, but later tech-debt phases changed covered files. The user accepted the v1.0 audit at HEAD e6ab1a5 in place of re-verification: requirements 28/28, integration 36/36, flows 8/8, status `tech_debt`.

**Known gaps:** none. All 28 v1 requirements were checked off. The tech debt is listed in `milestones/v1.0-MILESTONE-AUDIT.md`.

**Archives:** `milestones/v1.0-ROADMAP.md`, `milestones/v1.0-REQUIREMENTS.md`, `milestones/v1.0-MILESTONE-AUDIT.md`, `milestones/v1.0-phases/`, `milestones/v1.0-quick/`

---
