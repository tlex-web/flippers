# Phase 11 — UI Review

**Audited:** 2026-12-28, HEAD `a306f91`
**Baseline:** 11-UI-SPEC.md (approved contract)
**Screenshots:** captured with headless Chrome from the working tree (`src` unchanged), kept outside the repo. Table scenes at 1440x900, 812x375 and 345x700 (some with simulated deuteranopia); HUD states of `hud-widths.mjs` at the same three sizes (216 pages, 0 problems).
**Interaction captures:** off

No BLOCKER. The user approved the game ("approved 60 and 144, looks good") without a word on any single point. Findings that touch the approved look need an owner (Phase 12 or backlog).

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | All strings match; with a mission running, no lasting text says what to shoot in multiball |
| 2. Visuals | 3/4 | Lamps match their rows; payoff, shadow sun and sunrise are weak beside the rays |
| 3. Color | 3/4 | Rose used only where reserved; with deuteranopia the accent is lost and shape alone carries it |
| 4. Typography | 4/4 | No new size or weight; frozen time is 400 and muted as declared |
| 5. Spacing | 4/4 | No new spacing; no text leaves its panel and nothing moves |
| 6. Experience Design | 3/4 | States covered; the self-start plunger is very short, and does not visibly drive the upper of two balls |

**Overall: 20/24**

---

## Top 3 Priority Fixes

1. **UI-01, no standing multiball instruction while a mission runs.** A player who missed the 1.5 s text has only the lamps. Fix: keep `JACKPOT LIT n` in the status line for as long as the jackpot is lit (rank 13 stays below every event).
2. **UI-08 and UI-09, the self-start plunger is hard to read.** Fix: a longer rest before the start, so that the pull lasts longer. This moves two-ball games, so it needs new measurements and a new recording.
3. **UI-02, the paid jackpot looks small.** Fix: give the jackpot ring its own longer life or wider stroke than the common ring, then measure the frame cost again.

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)
- Checked, matching: `BALL LOCKED · LAUNCH`, `JACKPOT · LAST CHANCE`, `JACKPOT n`, `DOUBLE DAWN MULTIBALL`, `JACKPOT LIT n`, `BACK TO ONE BALL`, the three lock texts (`src/ui/hud.ts:305-343`), `SHOOT THE SAUCER`, `LAUNCH THE BALL`, `SHOOT AN ORBIT` (`src/ui/hud.ts:434-438`). Longest values fit at all three sizes.
- **UI-01 WARNING.** `missionText` (`src/ui/hud.ts:464`) puts the mission name over the next shot. With a mission running, `SHOOT AN ORBIT` never shows, and `JACKPOT LIT n` lasts 180 steps only. This follows the contract; the gap is in the contract.

### Pillar 2: Visuals (3/4)
- Seen as declared: two suns over two bars, six rays with a white core, shadow sun for "one of two", ball in the cup left uncovered, both orbit arrows lit when the jackpot is unlit.
- **UI-02 WARNING.** Paid jackpot: ring and sparks are thin. The sparks lie along the lit rays and are hard to tell from them; by step 16 the ring is barely visible, and at 812x375 the payoff reads as little more than the rays. Matches the contract's "width and alpha of every ring" (`src/render/effects.ts:408-420`).
- **UI-03 WARNING (minor).** The "one of two" shadow (level 0.25, `src/render/lamps.ts:233`) is very faint at 812x375 and 345x700, so it can pass for one lone sun.
- **UI-04 WARNING (minor).** Sunrise: six large rays are steady from step 0, while the climbing lamps are small and short (18 steps, `lamps.ts:227`). In the stills the rays dominate. Motion was not watched.
- **UI-05 WARNING (minor).** The ray glow shows two hard steps beside the soft halos of other lamps (`lamps.ts:386-389`); already noted in LOOK.md.
- **UI-06 WARNING (minor).** The frozen mission time differs from a running one only by grey and weight 400 (`index.html:283-286`). At a glance it is easy to miss; a standing number is the other cue.

### Pillar 3: Color (3/4)
- `DAWN_LIT #ff6699` (`src/render/palette.ts:152`) appears only in the suns, rays and jackpot ring and sparks (`lamps.ts:387-389, 955, 990`; `table-renderer.ts:1325`). No HUD text uses it.
- **UI-07 WARNING.** With deuteranopia the suns turn grey-blue and the rays cream-white, close to the ball and the white diamond. At 812x375 a sun beside a ball is the same size and, in outline, nearly round; the two dark lines and lower brightness separate them. The contract accepts this, and stills cannot show that suns stand still.

### Pillar 4: Typography (4/4)
- No deviation. Status 16px/700/0.12em and mission line 16px/1.25 (`index.html:245-252, 315-328`); frozen time 400 (`index.html:283-286`), confirmed by the HUD script in every multiball state.

### Pillar 5: Spacing (4/4)
- No deviation. HUD panel and canvas keep place and size across 36 states, two fonts and three window sizes. The 12px column gap (`index.html:268`) is the accepted exception of the contract.

### Pillar 6: Experience Design (3/4)
- **UI-08 WARNING.** The self-start pull is about 60 ms (`src/render/plunger-motion.ts:32-37`; MEASUREMENTS "How well the pull can be seen"), about 8 px at 812x375. Question 7a of session 2 got no comment.
- **UI-09 WARNING (minor).** With two stacked balls the lower one stays, the plunger cannot go past its place, and the upper ball leaves without anything visibly pushing it (upper row of `look/after-plunger-two-812x375.png`). The user's session 1 note was about this case.
- **UI-10 WARNING (minor, code and documents).** In a rare last chance, `JACKPOT · LAST CHANCE` stands about 2.7 s while the saved ball starts by itself and nobody can act (R1-IN-01). It follows D-23.
- Not findings, decided: the hidden grace (D-13), the frame time (accepted; 6.9 ms never shown to be kept).

Registry audit: skipped, no shadcn.

---

## Not Checked
- Motion in real time: blinking, sunrise, ring and sparks, plunger (only the stored film strip).
- Sound: nothing was heard or rendered.
- Reduced motion, screen readers, tilt scenes, the lamps at tilt, tally and attract.
- Protanopia and tritanopia (LOOK.md only); deuteranopia at 1440x900 and one crop at 812x375.
- Frame time, 60/120/144 Hz, other browsers, Apple fonts, a real played game. `dist/` was not served; the look tools serve the working tree with Vite.
- HUD pictures: Consolas only was looked at, 16 of 36 states per size.

## Files Audited
11-UI-SPEC.md, 11-CONTEXT.md (decisions), look/LOOK.md, 11-MEASUREMENTS.md (sessions and changes), look/shots.mjs, look/hud-widths.mjs, look/after-plunger-two-812x375.png, `index.html`, `src/ui/hud.ts`, `src/render/lamps.ts`, `palette.ts`, `effects.ts`, `plunger-motion.ts`. SUMMARY files of 11-08, 11-13, 11-14, 11-15, 11-17, 11-19, 11-21 and 11-22. No PLAN file was needed.
