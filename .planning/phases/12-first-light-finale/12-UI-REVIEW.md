# Phase 12 — UI Review

**Audited:** 2027-01-01, HEAD `55a59a4`
**Baseline:** 12-UI-SPEC.md (approved contract)
**Screenshots:** captured with headless Chrome from HEAD, kept outside the repo. Table scenes of `look/shots.mjs` at 1440x900, 812x375 and 345x700; HUD states of `look/hud-widths.mjs` at 812x375 and 345x700 (216 pages, 0 problems). Also the stored pictures in `look/`. No dev server was audited.
**Interaction captures:** off

No BLOCKER. The user approved the game ("defaults approved, look ok") and it is recorded, so nothing of the look changes in this phase. What follows is for the backlog.

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | Strings match the contract; `FIRST LIGHT WAITS` gives no reason and no next shot |
| 2. Visuals | 3/4 | Stars and payoff read well; the waiting star and waiting suns are faint at 812x375 |
| 3. Color | 3/4 | Gold is used by the stars only; with red-green blindness the lit table is all yellow and shape alone carries it |
| 4. Typography | 4/4 | No new size or weight |
| 5. Spacing | 4/4 | No new spacing; no HUD problem in the windows run |
| 6. Experience Design | 3/4 | States covered; dim states and a standing clock are easy to miss |

**Overall: 20/24**

---

## Top 3 Priority Fixes

1. **Waiting star at 812x375** (WARNING, noticeable, backlog "Waiting star"). A player can miss that First Light is still to be had. Fix: raise `LAMP_WAIT_LEVEL` for the star, or give the waiting star a thin outline at full light.
2. **Waiting suns at 812x375** (WARNING, noticeable, new). A lit lock that waits reads as two purple spots. Fix: a higher wait level for the suns, or keep the two bars at full alpha.
3. **`FIRST LIGHT WAITS`** (WARNING, noticeable, new). It says neither why nor what to do. Fix: name the condition, for example `FIRST LIGHT AFTER MULTIBALL` where that is the cause (other causes need their own text; at most 23 characters).

Fixes 1 and 2 change the recorded look; fix 3 changes a HUD text only.

---

## Detailed Findings

Each finding says whether a player can notice it today and whether it is in the backlog.

### Pillar 1: Copywriting (3/4)
- Matching the contract: `FIRST LIGHT AT SAUCER`, `FIRST LIGHT WAITS`, `FIRST LIGHT · LAUNCH`, `ALL JACKPOTS LIT`, `FIRST LIGHT n` / `FIRST LIGHT OVER`, `MISSIONS PAY DOUBLE` (`src/ui/hud.ts:352-404`), `n JACKPOTS` (`hud.ts:542-544`).
- **WARNING, new. Noticeable: yes, while First Light waits.** `FIRST LIGHT WAITS` (`hud.ts:354`) does not say what it waits for. It stands for Double Dawn, last chance and a locked ball alike (`hud.ts:829-833`). The user did not comment on the texts of this state.
- Not a finding: in Double Dawn with a mission running, neither First Light text shows (`hud.ts:829`), and after a tilt no text says that missions pay more. The contract accepts both, and the user was told about the second.

### Pillar 2: Visuals (3/4)
- Seen as declared: four full stars, distinct from ball, diamond and ray at all three sizes; lit table; ring of a jackpot at a target around the bank star.
- **WARNING, backlog "Waiting star". Noticeable: yes, in small windows.** A small brown star between six brighter rays (`look/new-first-light-waits-812x375.png`; `LAMP_WAIT_LEVEL = 0.4`, `src/render/lamps.ts:273`).
- **WARNING, new. Noticeable: yes, in small windows, when a lock is lit beside First Light.** The two suns at 0.4 are two small purple spots; their shape is lost (`first-light-blinks-lock-lit` at 812x375). `look/LOOK.md` records it ("there the lit lock says little"), the backlog does not: UI-03 is about the shadow sun at 0.25.
- **WARNING (minor), new. Noticeable: no.** At step 8 of the end the fading stars look the same as waiting stars (`first-light-end-8`). It lasts under 15 steps (0.125 s). Recorded in `look/LOOK.md` only; no action suggested.

### Pillar 3: Color (3/4)
- `FIRST_LIT` (`src/render/palette.ts:159`) is used by the stars alone (`src/render/lamps.ts:1132`). The jackpot ring and sparks keep the rose, with a white core.
- **WARNING, accepted in `look/LOOK.md`, UI-07 covers only suns and balls. Noticeable: yes, with protanopia or deuteranopia.** On the lit table stars, arrows, chevrons and rollovers are all yellow, so shape alone tells them apart. With tritanopia the star is nearly as white as the ball. This rests on LOOK.md; I did not repeat the simulations.

### Pillar 4: Typography (4/4)
- No deviation. Mission line 16px/1.25, time 700 when low and 400 when frozen (`index.html:245-285`). The HUD script checks weight and colour of the frozen time in every state run.

### Pillar 5: Spacing (4/4)
- No deviation. 216 pages at 812x375 and 345x700 with both fonts: 0 problems, panel and canvas keep place and size. 12-18 reports 864 pages with 0 problems on `655a04c`. The 6px and 12px exceptions are unchanged.

### Pillar 6: Experience Design (3/4)
- States of the contract are present in code: lit, waits, held, runs, grace, end, tilt (`lamps.ts:1656-1685`, `hud.ts:765-833`, `hud.ts:895-930`). Reduced motion is handled (`lamps.ts:1660`).
- **WARNING, backlog UI-06. Noticeable: yes.** The standing time of First Light differs from a running one only by grey and weight 400 (`consolas-345x700-first-light-no-ball-in-play`).
- The dim states of Pillar 2 are the main cost here: the player reads "what can I get next" from lamps at 0.4.
- Backlog already, not re-scored: UI-10 (last chance while the saved ball waits). The short self-start pull (UI-08 of Phase 11) was asked again and left by the user.
- No frame time limit was shown to be kept; the user accepted that and reported no stutter, which is no measurement.

Registry audit: skipped, no shadcn.

---

## Not Checked
- Anything in motion: blink, order of the start and end, sparks, following two balls.
- Sound: nothing was heard or rendered. Only the user judged it.
- Whether reduced motion was on in the user's browser; it was not tried here.
- Screen readers, simulated color vision (taken from LOOK.md), frame time, other browsers.
- HUD at 1440x900 was not run again; only some of the 216 pages were opened.

## Files Audited
12-UI-SPEC.md, 12-CONTEXT.md, 12-MEASUREMENTS.md (play session), 12-REVIEW-LEDGER.md, look/LOOK.md, 11-UI-REVIEW.md, the SUMMARY files 12-01, 02, 03, 08, 09, 10, 14, 18, `src/ui/hud.ts`, `src/render/lamps.ts`, `effects.ts`, `table-renderer.ts` (comments), `palette.ts`, `index.html` (parts of the source files). PLAN files and `particles.ts` were not read.
