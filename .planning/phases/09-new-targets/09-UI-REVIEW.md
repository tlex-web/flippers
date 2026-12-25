# Phase 9 — UI Review

**Audited:** 2026-12-25
**Baseline:** `09-UI-SPEC.md`
**Screenshots:** captured. Fresh canvas pictures of the working tree through `look/shots.mjs` (1440 x 900, 345 x 700, 345 x 375) and the built page with its HUD at 1440 x 900, 375 x 812 and 812 x 375, both in headless Chrome. The built script is `index-BvVotPyO.js`, the one played at session 2.
**Interaction captures:** off

No blockers. The user approved the table ("approved 60 and 144, look ok"). The five look corrections, the saucer's place and the guide wall are decided by name and not marked down.

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | The new texts match the contract; the developer readout still shows (older) |
| 2. Visuals | 3/4 | The ring of a saucer catch can hardly be seen |
| 3. Color | 4/4 | Nothing found |
| 4. Typography | 4/4 | Nothing found |
| 5. Spacing | 3/4 | Short landscape windows give a very small table (older) |
| 6. Experience Design | 3/4 | With reduced motion, a lit spinner that turns looks like one at rest |

**Overall: 20/24**

## Top Priority Fixes

1. **WARNING: the catch has no visible ring.** New in Phase 9. See V-1.
2. **WARNING: a lit spin is not drawn under reduced motion.** New in Phase 9. See E-1.
3. **WARNING: small table in short landscape windows** (UI-06). Older, already handed to Phase 10. See S-1.

## Detailed Findings

### Pillar 1: Copywriting (3/4)

**C-1 (WARNING, older; UI-07).** The readout "FPS | PHYS | KE" shows at the lower left of the production page in side-panel layouts.
- Where: `index.html:445`, `src/sandbox/main.ts:386` and `:516`.
- Picture: `page-attract-1440x900.png`, `page-msg-1440x900.png`.
- Fix: show `#hud-diag` only under `?debug=1`. ROADMAP already gives this to Phase 10.

Passes: `BANK CLEARED 12,000`, `SWEEP 5,000` and `ORBIT 5,000` come from `statusText` in `src/ui/hud.ts:205-211` as the contract has them. Put into the status line by script at all three window sizes, none widened or wrapped it.

### Pillar 2: Visuals (3/4)

**V-1 (WARNING, new).** The shockwave of a catch is lost in the cup's own ring. It starts at radius 0.13 m and grows to 0.26 m in `SAUCER_LIT`, while the lamp ring (0.14 to 0.17 m) has the same color. While the wave is bright it lies on that ring and only makes it a little thicker. By the time it is clear of it, it has faded to a thin dark-blue line on navy. The catch therefore looks almost like the hold that follows it. The drawing follows the contract's numbers; the numbers are what fails.
- Where: `src/render/effects.ts:129` and `:370`, drawn at `src/render/table-renderer.ts:1216-1217` and `:1299-1302`.
- Picture: `c-ring.png` (8, 13 and 17 steps after the catch, enlarged), `audit-saucer-catch-1440x900.png`.
- Fix: start the wave outside the lamp ring (`SAUCER_CATCH_RING_M` about 1.8 ball radii, so 0.18 to 0.36 m) and stroke it in a lighter blue than the lamp. Check the clearance to the raised bats again, since the wave would reach past the glow's 0.30 m.

Passes: targets up and down can be told apart by shape at 1440 x 900; the cleared bank shows its glints and motes; plate, bolt and right orbit arrow do not touch; a held ball sits in the cup with a dark gap; the eject sparks point the way the ball goes; the guide reads as part of the cabinet.

### Pillar 3: Color (4/4)

No finding: each new part keeps its own color, red stays with the drain, and the spinner's teal is the one shared meaning, as the contract says.

### Pillar 4: Typography (4/4)

No finding: the phase adds no size or weight, and the three new messages use the status role.

### Pillar 5: Spacing (3/4)

**S-1 (WARNING, older; UI-06).** At 812 x 375 the canvas is 136 x 256 px below a full-width bar, with wide empty margins on both sides. The new parts suffer most: a drop target is about 3 px deep, and the orbit arrows and the bolt are a few pixels of dim color.
- Where: `src/render/view-transform.ts:170-180` (only a side panel or a top bar).
- Picture: `page-msg-812x375.png`, `c-small.png`.
- Fix: a compact side column when height is the limit. ROADMAP already gives this to Phase 10.

Passes: the new parts stand where the contract's table puts them, and the HUD gained no element or margin.

### Pillar 6: Experience Design (3/4)

**E-1 (WARNING, new).** Under reduced motion the plate stays flat and a `SPINNER_PLATE` outline stands for the spin. When the spinner is lit, the factor `(1 - lit)` removes that outline, so the lit plate looks exactly the same at rest and while it turns. That is the spin worth 1,000 points. With the sound muted, only the score moves. The contract words it this way ("shows the teal outline instead") and 09-08 recorded it, but the user has not decided it by name.
- Where: `src/render/table-renderer.ts:872`.
- Picture: `c-calm.png` (from left: rest, spinning unlit, lit at rest, lit spinning; the last two are the same).
- Fix: under reduced motion draw the spin outline just outside the teal one (a path about 0.02 m larger) and drop `(1 - lit)`. It fades as it does now, so nothing moves or flashes.

Passes, from stills: the saucer's lit, held, ejected and dark states differ; the orbit arrows are dark with the ball on the plunger; the ball-lost ring is quiet and gray.

Not verified here: motion, sound, timing of lamps, 144 Hz. The status messages were set by script, not earned in play.

## Notes (not scored)

- The spinner's bolt and right orbit arrow pass their clearance only just at 345 x 375 (`LOOK.md`, question 4). This is the contract's geometry.
- While this review ran, `src/game/table-targets.ts` showed as modified in the working tree. The review did not touch it.

## Registry Safety

Not applicable: no `components.json` and no third-party registry.

## Files Audited

- `src/render/table-renderer.ts`, `effects.ts`, `particles.ts`, `lamps.ts`, `palette.ts`, `view-transform.ts`
- `src/ui/hud.ts`, `index.html`, `src/sandbox/main.ts` (searched)
- `look/scenes.js`, `look/shots.mjs`, `look/LOOK.md`
- Pictures: in the session scratchpad, folder `09-ui` (not in the repository)
