# Project Research Summary

**Project:** Flippers, Browser Pinball (milestone v1.1, "Rescale & Progression")
**Domain:** Original space-themed browser pinball: ball rescale, then targets, missions, ranks and 2-ball multiball on a shipped table
**Researched:** 2026-12-22
**Confidence:** MEDIUM overall (HIGH for what the code does today; MEDIUM for proposed designs; point values, timers and feel are untested)

## Executive Summary

v1.1 adds standard pinball progression to a shipped, hand-calibrated table. No new dependency is needed: every new element fits behind the existing `PhysicsWorld` interface, and missions, ranks and multiball are plain TypeScript on the fixed-step clock. Planck 1.5 already handles ball-to-ball contact with CCD. The work is in two places: retuning a table whose geometry, impulses and tests all assume a 0.2 m ball radius, and removing the one-ball assumption from `GameSession`.

The order is decided: rescale first, then progression. Start the rescale with changes that leave r = 0.2 bit-identical, so the existing replays prove the refactor. Then shrink the ball, refit the slings, lanes, drain and hinge pockets together, and reserve space for the drop bank, saucer and spinner in that same layout pass. After that: elements, missions and ranks, then lock, multiball and jackpot.

The main risks are a table that passes its gates while being unplayable (all four soak gates passed at r = 0.1 with no refit while 42 other tests failed), a rescale that does not deliver root shots because the slings were left alone, and a second ball the session never tracks. Each has a specific guard below.

## Key Findings

### Recommended Stack

Add nothing. See `STACK.md`.

**Core technologies:**
- Planck.js 1.5.0: keep. An optional patch bump to 1.5.1 passed this repo's tests and soak gates in a scratch copy; take it as its own first commit or not at all.
- Vite 8.1.4: a patch bump to 8.1.7 is recommended for critical dev-server advisories on 8.0.0 to 8.1.6. 8.1.7 was not installed or tested.
- TypeScript 5.9.3: keep. typescript-eslint still excludes TS 7.
- Canvas 2D, Web Audio, Vitest 4.1.10: unchanged.

Not to use: `fixture.setSensor()` for drop targets, a jointed spinner, Planck `Settings` edits, XState or rules-engine packages, Box2D v3 docs.

### Expected Features

See `FEATURES.md`.

**Must have (table stakes):**
- Smaller ball, refit and retune, with feel re-approved by hand; bright rim and highlight so it stays readable
- Three-target drop bank that never rises into a ball
- Capture saucer with a warned, safe, repeatable eject
- Spinner plus a completion sensor on each orbit (the orbits have no switches today)
- One mission at a time from data, lit from the first ball, with lamp guidance, status text and a step-clock timer
- Five ranks, HUD rank line, saved best rank
- Lock, 2-ball multiball with a ball save and auto-launch, relighting jackpot

**Should have (competitive):**
- "First Light" finale at the top rank; rank-driven bonus multiplier
- Inlane-lit spinner, bank sweep bonus, escalating jackpot effects, short speed trail

**Proposed original content:** missions Stoke the Coils, Crank the Dynamo, Clear the Shutters, Trace the Cable; ranks Stowaway, Wickhand, Lampwright, Skykeeper, Dawnwarden; multiball "Double Dawn". The originality check was web search only (LOW).

**Defer:** extra ball, super jackpot, combos, more missions, three or more balls, mission select.

### Architecture Approach

Keep the existing rule: bus listeners record and award, `service()` writes the world, presentation only reads. See `ARCHITECTURE.md`.

**Major components:**
1. `PhysicsWorld` / `planck-world.ts`: per-world ball radius, fixtures kept by element id, enable/disable, hold/release, safe `addBall`
2. `drop-target-bank.ts`, `saucer.ts`, `spinner.ts`: pure element state, driven by `ReactiveElements`
3. `mission-engine.ts` + `missions.ts`: pure step-clock engine, missions and ranks as data
4. `multiball.ts` and a ball ledger in `GameSession`: multiball is a ball count, not a new `GameState`
5. `best-rank.ts`: separate versioned `localStorage` key, guarded like the high score

### Critical Pitfalls

See `PITFALLS.md` for all 20.

1. **Gates green for the wrong reason.** `CONTACT_SLOP` is a fixed 0.05 m, several RED controls stop being red at r = 0.1, and some fixtures hardcode 0.2. Make tolerances radius-relative, re-prove each RED control at the new radius before trusting its green, triage failures one by one, and add a playability gate with non-vacuity counts.
2. **Smaller ball alone does not fix root shots.** Refit the slings in the same change and set the acceptance number as a share of the no-sling ceiling.
3. **Raw impulses scale with 1/r².** Plunger, nudge, ball search and sling threshold must be converted or compensated before the radius moves (see disagreement 1).
4. **`GameSession` assumes one ball in about ten places.** Today a second ball that reaches the bottom is never drained.
5. **`addBall()` steps the whole world.** With a live ball, it jumps forward and can lose a bumper hit (see disagreement 2).
6. **`setSensor()` leaves a sleeping ball hanging in mid-air.** Toggle drop targets with the filter mask.

## Where the Research Disagrees

### 1. Ball mass: constant-mass density or impulses as speeds

| File | Says | Why |
|---|---|---|
| ARCHITECTURE | `BALL_DENSITY = (0.2 / r) ** 2`, mass stays 0.1257 kg | Separates geometry from launch feel. With it, `game.determinism` and the skill-shot anchor passed unchanged at 0.15 and 0.125 (measured) |
| STACK | Store speeds, multiply by `ballMass(r)`; density is the fallback | Density is fewer edits but hides the coupling |
| PITFALLS | Store speeds; compensating density "never" | Hides mass from every later calculation |

**They can be combined.** Conversion changes how a constant is expressed; density changes what the mass is. With both, speeds times mass reproduce today's impulses at every radius.

- **Flipper feel:** both give the same plunge, nudge and threshold speeds, and kicks already scale with mass. The only difference is ball-to-bat mass ratio: about 1.55:1 ball-to-bat today and with constant mass, about 1:3 at r = 0.089 with density 1. The motor has about 1700 times the torque it needs, so the difference should be small (inferred; not compared head to head). PITFALLS' measured exit speeds are at density 1; no constant-mass exit speeds were measured.
- **Replays at r = 0.2:** `(0.2 / r) ** 2` is exactly 1, so it is bit-identical (measured; `0.04 / (r * r)` is not and changed a seeded drop). For conversion, define each speed as the expression `impulse / ballMass(0.2)`, not a rounded literal. The four values 0.4, 1.5, 0.15 and 0.02 round-trip exactly (checked in Node during synthesis); the replays still have to confirm it.

**Recommendation:** convert to speeds and leave density at 1. It removes the coupling instead of cancelling it, two of three files agree, and the 3:1 mass ratio is well inside Planck's guidance. Keep constant-mass density as a one-line experiment if the bats feel wrong in play. ARCHITECTURE's test counts at small radii assume constant mass, so expect to re-measure them.

### 2. The hidden world step in `addBall`

| File | Says | Why |
|---|---|---|
| STACK | Remove during the rescale; fallback: skip while another ball is live | 0 of 400 unprimed balls tunnelled. Disabling it failed `sling-pinch.test.ts` (1.977 against a 1.1 limit) |
| PITFALLS | Remove in the Rescale phase | FLIP-04 calibration depends on the post-prime bat angle, so pay the recalibration once |
| ARCHITECTURE | Prime only when no other ball exists | Keeps every single-ball replay bit-identical; its probe covered a static edge only |

All three trace the step to planck.js issue #167, which did not reproduce (STACK and PITFALLS note the reporter traced it to their own filtering).

**Recommendation:** remove it, as its own commit in the refit phase, after the bit-identical groundwork. The rescale already re-baselines seeded results, and one code path means a ball served in multiball behaves like any other. Investigate the sling-pinch failure first; if it shows a real pinch that cannot be fixed by geometry, fall back to ARCHITECTURE's conditional. Add a permanent test against the real table with moving bats; no probe covered that.

### 3. Ball lock

| File | Says | Why |
|---|---|---|
| FEATURES | One lock: hold, serve a second ball, release the first when it leaves the chute | The saucer also starts missions; a ball held through play would block them |
| ARCHITECTURE | Ball A is captured and stays physically locked, even if ball B drains; multiball when B enters the saucer | Conventional lock; a ball count covers it |
| PITFALLS | A lock that survives a turn is remembered as a count, not a body | Nothing to nudge, hit, search or leak |

**Recommendation:** FEATURES' one-lock start. The saucer is shared, and this removes cross-ball lock state entirely. PITFALLS' "remember a flag, not a body" still applies to the lit lock, which carries across balls. Tilt during the serve ejects the held ball.

### 4. Candidate radii

| File | Says | Why |
|---|---|---|
| FEATURES | Play 0.15, 0.12, 0.10; start at 0.12 | Proportion and readability |
| ARCHITECTURE | 0.09 is the floor; round one 0.125, 0.11, 0.09 on the current layout | Under 0.085 a ball could get behind the trough |
| PITFALLS | Only 0.09 to 0.12 | 0.14 and up gains nothing on root shots |
| STACK | Real ratio is 0.089; engine is clean down to 0.03 | The limits are tuning, sensors and sub-steps |

**FEATURES' tip-gap figure is wrong.** It uses 0.46 m from a comment in `spec.ts`. ARCHITECTURE measured 0.585 m resting, and recomputing from `LEFT_PIVOT`, the rest angle and the tip circle gives 0.585 m. So at r = 0.12 the gap is 2.4 ball diameters, not 1.9 (the real-table figure), and today it is 1.5, not 1.15. Its reason for starting at 0.12 does not hold, and the refit will need the hinges or drain gap reviewed.

**Recommendation:** play 0.12, 0.10 and 0.09. Drop 0.15: it measured no better than today on root shots, on the unrefitted table. A first round on the current layout is fine to get a sense of size, but pick nothing until the slings are refitted (PITFALLS), then check one step either side of the leader. Build variants with STACK's `VITE_BALL_RADIUS_M` hook (built in a scratch copy) rather than ARCHITECTURE's `define` (not built).

### 5. When the one-ball refactor of `GameSession` lands

| File | Says | Why |
|---|---|---|
| PITFALLS | With the saucer | "Held" first becomes a real state there; multiball then only adds a count |
| ARCHITECTURE | Just before multiball | No player-visible change, so single-ball replays can prove it |

**Recommendation:** with the saucer. Both orders can be proven with one-ball replays, but doing it later means writing held-ball exemptions (nudge, ball search, resting tests, tilt) as special cases and then rewriting them. Land the ledger (`plunger` / `inPlay` / `held`) as a one-ball refactor before the saucer. The multiball-only pieces (drain list, per-ball kick queue and cooldowns, interpolation by id, `feedBall`, two-ball soak) stay just before multiball.

### Other differences found

| Topic | Positions | Recommendation |
|---|---|---|
| Saucer hold | STACK: `setStatic()`, the other ball bounces off. ARCHITECTURE: `setActive(false)`, the other ball passes through | `setStatic()`: an occupied saucer should be solid, and passing through risks an overlap on release. Check that no ball can wedge against the held one |
| Multiball save | FEATURES: 10 s, unlimited returns. PITFALLS: short window with a fixed number of returns | 10 s, unlimited, armed once per multiball and never by a re-feed. The time limit bounds it |
| Sensor speed margin | STACK: flipped shots about 20 to 24 m/s (arithmetic), at the limit for a small ball. PITFALLS: play peaks near 16 m/s, so there is margin | Give orbit, spinner and rollover sensors 0.10 m of depth (STACK measured no misses to 32 m/s at r = 0.0885) and measure peak speed |
| Spinner placement | FEATURES: open. ARCHITECTURE: right orbit. PITFALLS: other orbit, or ignore until the skill shot resolves | Right orbit, and the spinner never resolves the skill shot: weak plunges can fall back on the right |
| Soak coverage at small radius | ARCHITECTURE: the four soaks were not run. PITFALLS: 4/4 green at r = 0.1 | No conflict: PITFALLS ran them on the unrefitted table. They still prove containment only |

## Root Shots: What Was Measured

A smaller ball does not by itself open up root shots; the slings must be refitted too. Both files ran the root-shot probe on the current table. ARCHITECTURE held mass constant; PITFALLS changed the radius only. The probe's window is in absolute metres, so denominators differ: compare shares.

| r (m) | ARCHITECTURE, clear | PITFALLS, clear | ARCHITECTURE, slings removed | PITFALLS, slings removed |
|---|---|---|---|---|
| 0.20 | 7% (10/139) | 7% (10/139) | 85% | 85% |
| 0.16 | not run | 2% | not run | 79% |
| 0.15 | 4% (6/168) | not run | 78% | not run |
| 0.14 | not run | 2% | not run | 77% |
| 0.125 / 0.12 | 23% at 0.125 | 22% at 0.12 | 76% | 78% |
| 0.10 | 32% (63/198) | 30% (60/198) | 74% | 63% |
| 0.09 | 17% (29/168) | 22% (40/180) | 70% | 72% |

The files agree on the trend: no gain at 0.14 and above, best near 0.10, and the slings block most shots at every size. The gap at 0.10 with slings removed (74% against 63%) is unexplained; mass rule and sample set both differ.

## Implications for Roadmap

Six phases, in the decided order.

### Phase 1: Rescale groundwork (no behaviour change)
**Rationale:** Everything here is bit-identical at r = 0.2, so existing replays prove it.
**Delivers:** radius build hook; impulses stored as speeds; derived `PLUNGER_REST.y`; per-world radius with the proof box pinned at 0.2; radius-relative tolerances; tests import the radius; shared composition for `main.ts` and end-to-end tests; optional dependency bumps as separate commits.
**Avoids:** vacuous gates, raw-impulse scaling.

### Phase 2: Rescale and refit
**Rationale:** Every later shot depends on this geometry.
**Delivers:** `addBall` priming removed; chosen ball size; refitted slings, lanes, drain gap, hinge pockets and chute width; fixed bumper radius (0.22 m); gap-table test and trap sweep; space reserved for bank, saucer, spinner and orbit sensors; all gates and RED controls re-proven; hand approval at 60 and 144 Hz.
**Addresses:** smaller ball, readability.
**Avoids:** root shot not fixed, lost "heavy" feel, new traps.

### Phase 3: New elements
**Rationale:** Missions need them as goals. Build order by rising physics risk: spinner, drop bank, ball ledger, saucer.
**Delivers:** spinner and orbit sensors, three-target bank, one-ball ledger refactor, saucer with hold/release and swept eject, cue priority in the voice pool.
**Avoids:** `setSensor` trap, raise onto a ball, saucer recapture, spinner disarming the skill shot.

### Phase 4: Missions and ranks
**Rationale:** Needs all three elements; the saucer starts missions.
**Delivers:** engine, four missions, five ranks, lamps, HUD, best rank, declared state lifetimes, reachability test per mission shot. Write the full saucer priority rule here, before locks exist. Do a UI contract first.
**Avoids:** unfinishable or leaking mission state, HUD overflow at 320 to 345 px.

### Phase 5: Multi-ball groundwork
**Rationale:** No player-visible change, so replays prove it before multiball rules arrive.
**Delivers:** drain list, per-ball kick queue and cooldowns, interpolation by id, `feedBall` split from `serveBall`, two-ball soak and invariants.
**Avoids:** lost drains, dead second ball on a live bumper.

### Phase 6: Lock, multiball, jackpot
**Rationale:** Needs the saucer, mission hooks and ball ledger. The finale goes last if included.
**Delivers:** one-lock start, multiball save with auto-launch, relighting jackpot, stacking matrix under test, state-by-event table (tilt, drain, game over, restart), liveness watchdog, determinism script that asserts it contained a lock, a ball-to-ball hit and a jackpot.
**Avoids:** soft locks, endless saves, farming, jackpot cut off by bumper cues.

### Phase Ordering Rationale

- Refactor and retune stay in separate phases; mixing them hides bugs inside deliberate changes.
- Phase 5 can merge into 6 if fewer phases are wanted. Phase 1 should not merge into 2.
- v1.0 grew six inserted phases from spot-fixing geometry, HUD layout and open review rows. Gate geometry with a generated gap table and close review rows in the phase that raised them.

### Research Flags

Likely to need deeper research when planned:
- **Phase 2:** sling and hinge refit geometry, drain rate (not explored by any file)
- **Phase 3:** saucer capture speed, rim and eject line (no usable numbers; prototype)
- **Phase 6:** save, lock and tilt rules (mostly design policy)

Standard patterns (skip research):
- **Phases 1 and 5:** internal refactors with replay proof
- **Phase 4:** follows existing module patterns; needs design discussion, not research

## Decisions for You

| # | Decision | Recommendation |
|---|---|---|
| 1 | Ball size (by playing builds) | Play 0.12, 0.10, 0.09 |
| 2 | Lock style (disagreement 3) | One lock starts multiball; first lock needs one bank clear, later ones two |
| 3 | Root-shot acceptance number | Set it before tuning, as a share of the no-sling ceiling |
| 4 | Bonus multiplier from rank, not the drop bank (changes `BONUS-01`) | Yes |
| 5 | Extra ball (`XBALL-01`) | Leave out of v1.1 |
| 6 | "First Light" finale in v1.1 (not in your listed scope) | Include as the last item, cut first if needed |
| 7 | Spinner side | Right orbit |
| 8 | Names and theme (relay station, missions, ranks, Double Dawn) | Approve or replace |
| 9 | Stacking and tilt rules (FEATURES matrix) | Approve: running mission continues in multiball with timer frozen; none starts |
| 10 | High-score key if score scale changes | Decide after mission points are set; start `v2` if old records become meaningless |
| 11 | Ball search during live play (today tilted only, a logged decision) | Only if the trap sweep cannot reach zero |
| 12 | Skill-shot lamp is steady while rotating, unlike the new lamp language | Keep, as an explicit exception |
| 13 | Bumps: planck 1.5.1, vite 8.1.7 | Take both, separate commits |

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Source read, probes, scratch test runs; Vite bump untested |
| Features | MEDIUM | Several rulesheets and framework docs; counts, timers and points are design; tip-gap figure corrected above |
| Architecture | MEDIUM | HIGH on current code; proposed mechanisms probed in small worlds, not built |
| Pitfalls | MEDIUM | HIGH on rescale and two-ball findings; element design MEDIUM; rules and HUD advice mostly inferred |

**Overall confidence:** MEDIUM

**Measured** (scratch copies and probes, current or simple geometry): root-shot shares; plunge and nudge speeds; bat exit speeds (density 1); `addBall` lurch; second ball never draining; sensor miss speeds; sleeping ball on `setSensor`; trap counts (about 3 to 4 times more at r = 0.09, hinge pockets); soak results; physics step cost (about 0.06 ms).

**Inferred or untested:** how any size feels; constant-mass versus converted flipper response; flipped-ball peak speed; drain rate with live bats; whether 8.1.7 clears the advisories; all mission, rank, scoring and save rules; exploit and HUD guidance.

### Gaps to Address

- No candidate size has been played: human test in Phase 2
- Refit geometry unexplored: all measurements use the current table
- Gates at the chosen radius: ARCHITECTURE could not complete `presentation.determinism` at small radii; run it and all soaks after the refit
- Unexplained failures at small radii (`plunger-e2e` at 0.125, parts of `game-e2e`, one `sensor-event` test): triage in Phase 2
- Frame rate, audio and layout not checked in a browser; measure worst case in Phase 6
- Hold/release not built in the adapter; two balls on one raised bat not usefully tested
- Median ball time unmeasured; mission count and timers depend on it

## Sources

### Primary (HIGH confidence)
- Repository source at `2b217ec` and installed Planck 1.5.0 source
- Probes and scratch-copy test runs, 2026-12-22
- npm registry, `npm audit`, planck 1.5.1 changelog and diff
- [planck.js issue #167](https://github.com/piqnt/planck.js/issues/167), [Box2D 2.4 dynamics docs](https://box2d.org/doc_version_2_4/md__e_1_2github_2box2d__24_2docs_2dynamics.html), [typescript-eslint versions](https://typescript-eslint.io/users/dependency-versions/)

### Secondary (MEDIUM confidence)
- [Pinball Primer glossary](https://pinballprimer.org/glossary.html), [Mission Pinball Framework](https://missionpinball.org/latest/config/multiballs/), public rulesheets (listed in `FEATURES.md`)

### Tertiary (LOW confidence)
- Forum posts on ball size and visibility, a homebrew guide for real tip gap, web-search originality check

---
*Research completed: 2026-12-22*
*Ready for roadmap: yes*
