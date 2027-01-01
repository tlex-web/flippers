# Flippers — Browser Pinball

## What This Is

A browser-based pinball game with an original space-themed table, built as an HTML5 game rendered entirely in code — no hand-painted or copied art, with sound synthesized at runtime. Built as a portfolio/demo piece: a polished pinball game anyone can play in their browser with no install.

It is one complete table. The core from v1.0: plunger, two flippers, a three-bumper cluster, slingshots, rollover lanes and inlanes, a 3-ball game with nudge/tilt, a skill shot, a ball save with a center-post kickback, an end-of-ball bonus and a local high score, all on tunnel-proof fixed-step physics. On top of it since v1.1: a smaller ball on a refitted table, drop targets, a spinner, orbits and a saucer, four missions, five ranks, a 2-ball multiball with a jackpot, and a finale for whoever reaches the top rank.

## Core Value

The moment-to-moment pinball loop — plunger, flippers, ball physics, and bumpers — feels satisfying, weighty, and true to real pinball. If the physics and flipper feel are wrong, nothing else matters.

(Re-checked at v1.1: still the right priority. v1.1 put the feel first, with the smaller ball and the refit before any new rule, and the user approved every phase that changed play by hand at 60 and 144 Hz.)

## Current State

**Shipped:** v1.1 Rescale & Progression on 2027-01-01 (6 phases, 106 plans, 253 tasks; 2026-12-22 → 2027-01-01). Before it: v1.0 MVP on 2026-11-25. Public at https://tlex-web.github.io/flippers/, deployed by every push to `master`.

- **Code:** about 35,300 lines of non-test TypeScript in `src/`, a good part of it the harness that plays and measures the game without a browser, plus about 74,400 lines of tests (173 test files, 5,417 unit tests, and a seeded soak of 12 minutes). `npm run check` runs everything. The production build is 395 kB (104 kB gzip), with zero image, font or audio assets.
- **Stack:** Planck.js 1.5.1, Canvas 2D, Web Audio, Vite 8.4.5, TypeScript 5.9.3 (strict), Vitest 4, ESLint 9 + Prettier, jsdom 31.0.1 (dev only).
- **Audit:** v1.1 audit at e1b8317: all 34 requirements working, integration 26/26, flows 8/8, status `tech_debt` (no gaps). The verification reports of Phases 7 to 11 are stale, and the audit stands in for them.
- **Known issues and tech debt:** `ROADMAP.md`, "Backlog". Two rows weigh most: the frame time of the busiest moments was never measured on a quiet computer, and the project has no README.

## Next Milestone Goals

Not planned yet. `/gsd-new-milestone` starts it. Candidates stand under "Active" and in the backlog.

<details>
<summary>v1.1 Rescale & Progression: goal and scope as planned (shipped 2027-01-01)</summary>

**Goal:** Fix the bat-to-ball proportions so shots from the whole bat are usable, then build an original mission, rank and multiball game on the refitted table.

**Target features (in build order), all shipped:**
- Smaller ball, with the size picked by playing builds, and the slings, lanes, drain gap and plunger refitted around it
- New targets, with space reserved during the refit: a drop-target bank, a capture saucer and an orbit spinner
- Four data-driven missions with lit-shot guidance, and an original five-rank ladder
- Ball lock, 2-ball multiball and a jackpot
- Extras: combo shots, a rank-driven bonus multiplier and a finale

</details>

## Requirements

### Validated

- ✓ Stable 2D ball physics: no tunneling at speed, frame-rate independent (fixed 120 Hz step, bit-identical at 60/120/144 Hz), with a swept-containment soak and a proven-red CCD-off control. Engine locked: Planck.js 1.5 `setBullet` + `continuousPhysics`. — v1.0 (Phase 1)
- ✓ Two keyboard flippers with real rotational momentum transfer, a jitter-free cradle FSM and adaptive angular sub-stepping, so a bat can never be swept through the ball. The "heavy, not floaty" feel was operator-accepted. — v1.0 (Phase 2)
- ✓ Variable-power plunger: hold Space to charge over about 0.67 s, launch speed linear in charge, and focus loss cancels the charge. — v1.0 (Phase 3)
- ✓ Original table built from standard pinball elements, all from one parametric `table/spec`, so colliders and drawing cannot drift. Seeded drops drain with no traps. — v1.0 (Phase 3)
- ✓ Reactive elements kick and score: bumpers 5.5 m/s (+1,000), slingshots 4.5 m/s (+500), rollovers and inlanes, with bounded kick energy. — v1.0 (Phase 4)
- ✓ Live DOM score display, nudge/tilt, and a 3-ball game loop that replays bit-identically. Flipper input is hardened against Windows Shift quirks. — v1.0 (Phase 4)
- ✓ Every element flashes and sounds on hit, from the collision bus. — v1.0 (Phase 5)
- ✓ All graphics procedural at a stable 60 fps (baked static layer plus interpolated moving parts), enforced by an asset-free test gate. — v1.0 (Phase 5)
- ✓ Sound synthesized at runtime with Web Audio (a distinct voice per element, a 16-voice pool, click-free mute), silent until the first gesture. — v1.0 (Phase 5)
- ✓ Portfolio-grade juice: screen shake, particles, lighting and lamps, skill shot, end-of-ball bonus, ball save with kickback, persisted high score; reduced motion is honored. — v1.0 (Phase 6)
- ✓ Flips from mid-bat to the tip clear their own slingshot: 61 → 0 of 94 own-sling failures. — v1.0 (Phase 6.3)
- ✓ The HUD never covers the playfield (a measured side/bar switch), and the sling passive faces are visible. — v1.0 (Phase 6.4)
- ✓ A shared link works in a narrow window and boots with a clean console (bar-mode control hint, a procedural SVG favicon). — v1.0 (Phase 6.4.1)
- ✓ The bar hint shows only while the ball has settled on the plunger, and no HUD text is below 12 px. — v1.0 (Phase 6.4.1.1)
- ✓ Current packages: Vite 8.4.5 and Planck.js 1.5.1, no `npm audit` advisories, and play bit-identical to v1.0 at 60, 120 and 144 Hz, proven by nine recordings. — v1.1 (Phase 7)
- ✓ The code no longer assumes a 0.2 m ball: `VITE_BALL_RADIUS_M` starts a playable game at 0.12, 0.10 or 0.09 m, and a build without it still uses 0.2 m. — v1.1 (Phase 7)
- ✓ A 0.10 m ball on a refitted lower table: 83 of 152 flips from the root of the bat clear their own slingshot (v1.0: 10 of 142 by the same count), feel approved by hand at 60 and 144 Hz. — v1.1 (Phase 8)
- ✓ New targets: a bank of three drop targets, a spinner in the right orbit, orbit shots on both sides and a saucer that holds the ball, warns and sends it to the left bat. Combos: an inlane lights the spinner, and two or three targets with one shot pay a sweep. Approved by hand at 60 and 144 Hz, and pinned by a second set of seven recordings. — v1.1 (Phase 9)
- ✓ Missions and ranks: four missions, started at the lit saucer one at a time (10 bumper hits, 15 spins, 2 drop targets or 3 orbits in 40 s of play), with the needed shots blinking and name, count and time in the HUD. Five ranks set the end-of-ball bonus from 1x to 5x, and the best rank survives a reload. Approved by hand at 60 and 144 Hz, and pinned by a third set of recordings. — v1.1 (Phase 10)
- ✓ Lock, multiball and jackpot: two fallen targets light the first lock of a game (two cleared banks each later one), the saucer locks the ball, and launching the second one starts "Double Dawn" with a ball save of about 10 s. The jackpot at the saucer is lit from the start (40,000 points), an orbit relights it, and each one pays 20,000 more. Losing one of two balls costs nothing, a running mission waits, and no state with a held or second ball hangs the game. Approved by hand at 60 and 144 Hz, and pinned by a fourth recording. That the busiest moment keeps 60 fps was accepted by the user, not measured on a quiet computer. — v1.1 (Phase 11)
- ✓ The finale "First Light": whoever reaches Dawnwarden can start it at the saucer. For 45 s two balls play, every lost ball comes back, and each of the four main shots pays a jackpot of 75,000. Afterwards the missions start afresh at double value, and after all four of them First Light can be earned again. It always ends, in time or by a tilt, and a third ball never comes. Played and approved by the user at 60 and 144 Hz, and pinned by a fifth recording. That the busiest moment keeps 60 fps was again accepted, not measured on a quiet computer. — v1.1 (Phase 12)

### Active

<!-- Nothing is committed. Candidates for the next milestone. -->

Every requirement of v1.1 is shipped. Put off, and candidates for the next milestone:

- [ ] (candidate) XBALL-01: an extra ball ("Shoot Again") hooked into the ball-count loop
- [ ] (candidate) JACK-02: a super jackpot
- [ ] (candidate) MISS-07: more missions beyond the first four
- [ ] (candidate) BALL-07: a short speed trail on fast balls, off under reduced motion
- [ ] (candidate) AUD-02: a ball-search coil cue through the cue queue (`getBallSearchCount()` has no consumer yet)
- [ ] (candidate) A README for the repository
- [ ] (candidate) The looks, tests and v1.0 review rows in `ROADMAP.md`, "Backlog"

### Out of Scope

<!-- Explicit boundaries. Includes reasoning to prevent re-adding. -->

- Copying any existing table's art, layout, names, or sounds — this is an original table in a clean procedural style (avoids copyright and an art pipeline)
- Extracting or redistributing any third-party game assets (art, audio) — copyright risk; the procedural approach sidesteps it
- Windows native `.exe` — browser-first for reach and simplicity; v1.0 confirmed the browser build carries the full feel
- Mobile / touch controls — desktop keyboard first. The HUD already fits phone-sized windows (06.4), but touch flipper input is its own UX problem; may revisit
- Multiplayer, online leaderboards, accounts — not core to the feel; a localStorage high score covers v1
- Level editor / multiple tables — a single original table; each table is a full physics and layout effort

- Three or more balls — decided at two in v1.1: more physics risk for little gain
- Longer bats — the ball shrank instead (Phase 8); longer bats would push the hinges outward and squeeze the inlanes
- Zoomed or ball-following camera — hides the targets the player needs to see
- Mission-select menu, several missions at once, story text — stops play, and blinking lamps would stop meaning "shoot this"
- Naval or military ranks, demotion, permanent unlocks — close to existing space tables, discouraging, and a second save system

(Re-checked at v1.1: all reasons still hold. Missions, ranks and multiball, out of scope until v1.0, shipped in v1.1.)

## Context

- **Genre:** Original space-themed pinball — a broad, well-established pinball theme; the table layout, names, and rules are our own design.
- **Rendering approach:** Everything drawn in code (procedural geometry + gradients), so there is no asset pipeline. Sound is synthesized via the Web Audio API rather than shipped as files.
- **Technical crux (retired in v1.0):** Fast, stable 2D physics with continuous collision detection. Planck.js CCD on the ball, adaptive angular sub-stepping on the flippers, and seeded swept-containment soak gates with proven-red controls keep the ball from tunneling.
- **Feel themes from UAT (v1.0):** Flipper response and Windows keyboard quirks drew the most UAT rounds (Phase 4). The slingshot geometry against flipper shots drew the most tech-debt phases (06.1, 06.3, 06.4). Feel checks were approved by eye and by hand on real 60/144 Hz displays.
- **Feel themes from play (v1.1):** The user's short remarks in the play sessions changed more than the measurements did: fewer marks on the table ("crowd the table a bit indeed"), 15 spins instead of 20, and a plunger that moves when a ball starts by itself. Many points the user was asked about got no comment. They are defaults, not approvals.
- **How play is protected:** five closed sets of recordings, one for each approved table, compared bit for bit in every test run. Every rule added later has a switch that the older recorded games turn off by name.

## Constraints

- **Platform**: Browser (HTML5) — must run in modern browsers with no install.
- **Assets**: Procedural rendering and synthesized audio only — no ripped or redistributed third-party art/sound (copyright + simplicity).
- **Fidelity**: Original table design built on standard pinball conventions; authentic-feeling physics; clean procedural visual style.
- **Performance**: Stable 60fps physics/rendering — non-negotiable for feel.
- **Quality bar**: Portfolio-grade polish — shareable and impressive.

## Key Decisions

<!-- Decisions that constrain future work. Add throughout project lifecycle. -->

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Browser (HTML5) over Windows native | Simplest to build and share; no install; portfolio-friendly | ✓ Good (v1.0: full feel at 60/144 Hz in Chrome and Firefox) |
| Planck.js 1.5 (`setBullet` + `continuousPhysics`), dynamic flippers on motorized revolute joints, fixed 120 Hz step | The only mainstream JS engine with native CCD; dynamic bats transfer momentum through the solver | ✓ Good (Phase 1 lock; soak gates green through v1.0) |
| Adaptive angular sub-stepping sized from the live flipper speed and the smallest ball (3 steps at full bat speed with the 0.10 m ball, at most 8) | Planck CCD does not cover a fast-rotating bat sweeping the ball | ✓ Good (shown in Phase 8: with CCD off, 140 of 1,000 balls of 0.10 m pass through a sweeping bat without it and none with it. With CCD on, as shipped, CCD catches nearly all of them too, so the two back each other up) |
| TypeScript pinned to 5.9.3 instead of 7.0.2 | `@typescript-eslint` 8 peer range is < 6.1.0 | ⚠️ Revisit when typescript-eslint supports TS 7 |
| Procedural runtime rendering over baked/ripped art | Near-zero assets; avoids copyright; enables an own clean style | ✓ Good (Phase 5: Canvas 2D, asset-free gate) |
| Original table design (not a recreation of any existing table) | Avoids copying another game's layout, names, or signature mechanics; standard pinball elements arranged for good ball flow | ✓ Good (decided 2026-11-19) |
| Core pinball loop first; missions/ranks/multiball deferred | De-risk the physics and feel before layering progression systems | ✓ Good (v1.0 shipped the loop; progression is the lead v1.1 candidate) |
| Synthesized audio (Web Audio) over sound files | Keeps asset load at zero; retro pinball sfx synthesize convincingly | ✓ Good (Phase 5: headphone pass in Chrome and Firefox) |
| One `table/spec` → `resolve()` drives both the colliders and the drawing | What's hit and what's drawn cannot drift (WR-03 confirmed the flipper drawing matches its collider) | ✓ Good (Phase 3) |
| Typed one-way collision bus, drained once per fixed step at the `onPostStep` seam | Scoring, rendering and audio (Phases 4–5) consume contacts without touching the world; the drain is read off the bus, not by position (CR-01) | ✓ Good (Phase 3) |
| Reactive kicks applied by one `ReactiveElements.service()` step via `applyImpulse`; bus listeners only record and award | Keeps the world write path single and ordered, so kicks stay deterministic and energy-bounded | ✓ Good (Phase 4) |
| HUD and diagnosis readout are DOM text, not canvas text | Canvas text shrank to ~3.4 px under the fit-to-viewport scale; DOM text stays legible and is screen-reader reachable | ✓ Good (Phase 4) |
| Audio unlock is a "starting episode": at most two bounded start windows until the context is seen running; a failed resume() opens nothing and is logged once | Three review rounds of per-finding flags each opened a new corner; one model with an invariant test table bounds the audio graph however resume() behaves and keeps the start figure on Shift-first unlocks (b04d725, UAT 9) | ✓ Good (Phase 5; one documented dropped-start residual) |
| Left/Right Shift stay default flipper bindings, with a Windows reliability note naming the arrow keys | Keeps Phase 2 D-09; Windows-only Shift heals cover the VK_SHIFT merge, and the OS Sticky Keys case is an accepted residual (UAT 18 decision A) | ✓ Good (Phase 4) |
| One ball save per ball; a center-post kickback spends it but keeps the kicked ball protected until the save window would have ended (at least 2 s) | A kick can only improve on the guaranteed save, never cost a ball the plain backstop would have saved; the first fix (a fixed 2 s grace) still lost balls 2–7 s after a kick and was caught on re-review (edd8db7) | ✓ Good (Phase 6) |
| One skill shot per ball; a backstop re-serve disarms it | The re-served ball is the same ball, so it gets no second attempt (40295c0, UAT 8) | ✓ Good (Phase 6) |
| High score lives only in localStorage (`flippers.hiscore.v1`, canonical decimal string), every access silently guarded | No accounts or server in v1; blocked storage must never break play | ✓ Good (Phase 6) |
| Slings and inlane sensors move together 0.35 m up-table through one shared `INLANE_Y` (WR-03); no other offset without a new decision | Base and mid-bat inlane flips were firing the ball at up to 2.64× the no-sling speed. The ratio is 1.00 after the move and the bat clears the sling by 0.45 m. At 0.40 a ball gets trapped. The look and feel were approved at D-01. The wall-side inlane gap (review WR-01) was closed in 06.2-03 by moving the inlane line to the funnel wall | ✓ Good (Phase 6.1) |
| Prettier is scoped to source by `.prettierignore` | `npm run format` was also rewriting 233 planning, agent and CLAUDE.md files; review ledgers must not be reformatted by tooling | ✓ Good (Phase 6.1) |
| The dead-flipper hinge-pocket soft-lock is backlogged, not fixed in v1.0 (D-02) | It is reachable only with dead flippers (TILT) and a ball resting in a narrow pocket, and a page reload recovers. A pending todo carries the reproduction | ✗ Superseded in Phase 6.2 by the tilted-only ball search below |
| Ball search runs only while tilted: 2 s still outside the plunger zone → a silent horizontal nudge toward centre, forfeit after 2 kicks via the tilted drain path; no cue sound in v1.0 | Fixes the hinge-pocket soft-lock without touching live play; `ballSearchSteps: 0` disables it and is the permanent RED control; `getBallSearchCount()` is the hook for a later coil sound | ✓ Good (Phase 6.2; WR-01 give-up cue mismatch open) |
| Each slingshot names its kick face in `TABLE_SPEC` (`kickFace` segment index → `resolve()` → `deriveKickFace`); `resolve()` throws on a missing or invalid index; the longest-segment rule is removed (D-09) | Trimming the sling shrinks the hypotenuse below the inlane edge, so the longest rule would have moved the kick, rubber, flash and sparks onto the inlane wall | ✓ Good (Phase 6.3) |
| Slings trimmed to t = 0.28 along the old hypotenuse, corner (0.944, 4.102), mirrored; own-sling contact is classified by the first sling touched (D-13/D-14, ruling A); the root strip stays a reported limit for a later bat-to-ball rescale (D-03) | Clears every mid-bat-to-tip flip off its own sling (61 → 0 of 94) without touching kick speed, direction, rule (1) clearance or the pinch proof; t = 0.30 still grazes once. Under a literal never-touches rule no bracketed corner passes, so the user chose first-contact at D-12 | ✓ Good (the root strip, 10/139 in v1.0, was solved by the smaller ball and refitted slings in Phase 8: 83 of 152) |
| The HUD side/bar choice is measured (`sideHudClears` on the fitted canvas vs the side panel's measured right edge, `heightUnderBar` for the fit), never a width media query; bar mode hides the controls list except Mute, the Windows note and the dev readout | A breakpoint guesses where the panel collides; measuring keeps 1024x768 on the side panel and puts 1080x1080 on the bar, and a fixed bar height means M/Enter never move the table | ✓ Good (Phase 6.4) |
| Slings get a SLING_RIM stroke on every non-kick segment, drawn between the body fill and the amber rubber | Root-strip shots bounce off the lower face, so it must be visible; the kick face stays the brightest sling edge and the change is render-only | ✓ Good (Phase 6.4) |
| The bar-mode control hint is static markup after `#hud-status`, sharing its grid cell and hidden by `visibility` whenever any status shows; it shows whenever the status is empty (A1 = A), not only before the first launch | CSS-only keeps the change render/DOM-only and the bar height constant; the UI review notes "Hold Space to launch" is stale during play, and a launch-scoped hint needs a JS change | ✗ Superseded in Phase 6.4.1.1 by the ready-only hint below |
| The side panel reserves the widest status in CSS (`min-width: calc(23 * (1ch + 0.12em))`) so `applyView` measures its final width at boot; bar mode resets it | Fixes 06.4 WR-02 without a re-measure in the frame loop; the cost is that the side/bar threshold at 900 px tall moves up to about 1109–1148 px | ✓ Good (Phase 6.4.1) |
| The favicon is one inline SVG data URI in `<head>` drawn from palette.ts colours; the RND-01 gate admits exactly that one link after validating its decoded SVG with jsdom parsers, and keeps the icon-link and data-URI patterns for everything else | No icon file and no `public/` keeps the build asset-free and scanned; a narrow carve-out is safer than loosening the gate | ✓ Good (Phase 6.4.1 + quick 261125-0es) |
| The bar hint shows only while `GameSession.isBallOnPlunger()` is true and no status shows; HudView writes a constant `data-ready` attribute on change and CSS keys `visibility` on it (D-01..D-05) | Fixes the stale "Hold Space to launch" during play with a read-only getter the sim never reads, so the change stays add-only in game-session.ts and the replays stay bit-identical | ✓ Good (Phase 6.4.1.1) |
| `isBallOnPlunger()` reports ready only after 12 consecutive resting fixed steps (`PLUNGER_HINT_SETTLE_STEPS`, 100 ms), counted in `tick()` and reset on re-serve (D-10) | A single-step rest test was true for 2–3 steps at every bounce apex, so the hint blinked on each fall-back (CR-01); an apex rests at most ~2.6 steps, well under the window | ✓ Good (Phase 6.4.1.1) |
| v1.1 rescales before it adds progression | The rescale moves the hinges, funnels and slings, so mission shots or a lock built first would have to be redone | ✓ Good (v1.1: no later phase moved the refitted lower table, and no phase had to be inserted) |
| Rescale by shrinking the ball, not lengthening the bats | It frees playfield room for the new targets; longer bats would push the hinges outward and squeeze the inlanes on a 2.9 m playfield. The final size is picked by playing builds | ✓ Good (Phase 8: 0.10 m, picked by playing 0.12, 0.10 and 0.09) |
| The slings are refitted together with the smaller ball | Measured in v1.1 research: at 0.09 to 0.125 m, 17 to 32% of root flips clear the current slings (7% today), against 63 to 78% with no slings. The ball size alone does not fix root shots | ✓ Good (Phase 8: 55% of root flips clear, 57% would with no slings) |
| One lock starts multiball: the saucer holds ball 1 until ball 2 leaves the chute | The saucer also starts missions, so a ball held through normal play would block them | ✓ Good (Phase 11: no state hangs, proven by a table of states and events and 120 watchdog games) |
| Relay-station theme: four missions (Stoke the Coils, Crank the Dynamo, Clear the Shutters, Trace the Cable) and five ranks (Stowaway, Wickhand, Lampwright, Skykeeper, Dawnwarden) | Original names; progress reads as lamps coming on. The originality check was a web search only, so recheck before release | ✓ Good (Phase 10: names and rules are in the game). Rechecked by web search on 2027-01-01, First Light and Double Dawn included: no pinball use found, which is absence of evidence and not proof |
| Update Vite to 8.4.5 and Planck to 1.5.1 before other v1.1 work | Vite 8.1.4 has a critical dev-server advisory (production dependencies audit clean). Each bump is its own commit behind the full tests, soaks and replays | ✓ Good (Phase 7) |
| v1.0 play is pinned by nine plain-text recordings compared bit for bit in every test run, and they are never regenerated to make a check pass | A refactor or package bump that must not change play needs proof stronger than tolerances; one double of difference fails | ✓ Good (Phase 7) |
| Hits are stored as speeds, and each physics world has its own ball radius; the proof box stays at 0.2 m | A smaller ball then launches, nudges and kicks at the same speed, while the physics proofs keep their calibrated ball | ✓ Good (Phase 7) |
| `VITE_BALL_RADIUS_M` picks the ball size at build time; a bad value stops the dev server and the build, and the deployed site never sets it | Sizes can be compared by playing builds, with no silent fallback to 0.2 m | ✓ Good (Phase 7; the shipped size is picked in Phase 8) |
| Every soak gate and probe reports what it checked and fails at zero; `npm run check` also fails when one is silent or a test is skipped | The FLIP-04 gate passed while its ball hit a wall instead of a bat | ✓ Good (Phase 7) |
| `composeGame()` in `src/harness/compose-game.ts` is the only place where the rules are wired; `main.ts` and every whole-game test use it | The composition had been copied into seven tests and harness files, so a test could pass on a game that did not ship | ✓ Good (Phase 9) |
| Each approved table has a frozen element list and a closed set of recordings (`V11_TABLE_SPEC` with `v1.1`; `V11_FULL_TABLE_SPEC` with `v1.1-targets`, `v1.1-missions`, `v1.1-multiball` and `v1.1-first-light`). A set is recorded once, after the user has approved its table by playing it, and never written over | New parts change what a recorded ball meets. The older table stays provable while the table that ships grows | ✓ Good (Phase 9) |
| The saucer stands at (1.45, 4.60) with a capture radius of 0.08 m and ejects to the left bat at 0.85 m/s | The user chose it from measurements and kept it after playing it against y 4.35. None of 121 varied ejects drains without a bat | ✓ Good (Phase 9) |
| What a phase leaves to later ones stands in its review ledger, one row with an owner per item | Findings without an owner were lost in v1.0 | ✓ Good (Phases 8 and 9: `09-REVIEW-LEDGER.md`, "Handed on to later phases") |
| Only the goal that is wanted now is drawn on the table; a goal lamp that is not lit is not drawn at all | The user at play session 1: unlit diamonds "crowd the table a bit indeed" | ✓ Good (Phase 10: "table looks cleaner and missions more easy to find") |
| The 15% lead of the scripted player who aims at missions is checked on the stored means of 400 games; each test run plays 100 games per player and fails beyond two errors | The user chose this ("A"). 100 games scatter too much to test the lead itself, so a shift of around 15% can be missed. After a change of points the means are measured again, and the limit is never moved | ✓ Good (Phase 10) |
| The high score keeps its key `flippers.hiscore.v1` although the points have changed; the best rank has a key of its own | The user: "Keep the key" | ✓ Good (Phase 10) |
| The first lock of a game takes two fallen targets, each later one two cleared banks | The user chose it, so that multiball is seen early. The scripted player who aims locks in 66% of 400 games | ✓ Good (Phase 11; the user in session 1: "1 out of 3, ok") |
| Balls that come back start by themselves, and the plunger shows it: it pulls back, snaps, and the ball leaves with the snap | The user at session 1: "the first shoots out first before the sling is released" | ✓ Good (Phase 11) |
| A main shot in First Light pays 75,000, so that one First Light is worth more than an average whole game | The finale has to be worth reaching: 26 of 400 games of the scripted aiming player got there, and one pays it about 1.17 million. The user: "defaults approved" | ✓ Good (Phase 12) |
| The checks that compare the scripted players count points and time without First Light, which has a check of its own | The user chose this ("A"). A rare event worth two games would hide a shift in everything else | ✓ Good (Phase 12) |
| `MISSIONS PAY DOUBLE` waits until its line is free, and the chord of First Light is equally loud at 44.1 and 48 kHz | The review found the text covered in 13 of 42 games. The user compared both versions: "Both from game 3" | ✓ Good (Phase 12) |
| The frame time of the busiest moments of multiball and First Light is accepted without a measurement on a quiet computer | The computer was never quiet, in Phase 12 not for an hour. The user: "Accept it as it is" (Phases 11 and 12), "No stutter" after playing at 60 and 144 Hz. That is an impression: neither 16.7 nor 6.9 ms was shown to be kept | — Accepted (Phase 12), in the backlog of `ROADMAP.md` |
| v1.1 is closed with an override: the audit at HEAD stands in for five stale verification reports | Each report passed, then later phases changed files that it covers. Phase 7 cannot be verified again as it was written, because its goal, play equal to v1.0, was ended on purpose | — Accepted by the user (2027-01-01), as at v1.0 |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2027-01-01 after v1.1 milestone*
