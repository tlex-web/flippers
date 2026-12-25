# Phase 10 — UI Review

**Audited:** 2026-12-26
**Baseline:** `10-UI-SPEC.md`
**Screenshots:** captured. 272 fresh pages of the real `index.html` from the working tree (`look/hud-widths.mjs --shots`, 8 windows x 17 states x 2 fonts, `272 pages measured, 0 problems`), of which about 10 were opened. Of the pictures in `look/`, about 8 were opened. States are written by script; nobody played to them.
**Interaction captures:** off

No blockers. The user approved the build ("approved 60 and 144, looks and feels ok, no stutter and clear objectives, table looks cleaner and missions more easy to find"). Approved looks are not marked down.

Each finding says how it is known: **picture**, **measured** or **code**.

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 4/4 | The strings in `hud.ts` match the contract |
| 2. Visuals | 3/4 | The mission line reads much like the rank line; table parts show through the bonus panel |
| 3. Color | 4/4 | Lantern white is used only where the contract lists it |
| 4. Typography | 4/4 | 12, 16, 28, 32 px and 400, 700, as declared |
| 5. Spacing | 4/4 | Sizes measured equal to the contract |
| 6. Experience Design | 3/4 | The tilt `WARNING` text can be hidden for its whole life by the new mission messages |

**Overall: 22/24**

## Top Priority Fixes

1. **WARNING: the tilt `WARNING` is the lowest status.** See E-1. Hurts play today only for a player who does not hear the warning cue (muted), in the 1.5 to 3 s after a mission starts or is completed.
2. **Minor: table parts show through the bonus panel.** See V-2. Does not hurt play: every row is readable.
3. **Minor, optional: the mission line stands out little from the rank line.** See V-1. Does not hurt play; the user found the missions.

## Detailed Findings

### Pillar 1: Copywriting (4/4)

No defect (code). Mission names, start orders, `MISSION DONE n`, `RANK UP X`, `TIME UP`, `LANE SETS`, `SHOOT THE SAUCER`, rank and best-rank forms agree with the Copywriting Contract (`src/ui/hud.ts:247-283`, `:302-319`, `:657`). In pictures the longest ones (`CLEAR THE SHUTTERS`, `RANK DAWNWARDEN`, `BEST DAWNWARDEN`, `GAME OVER · PRESS ENTER`) fit at 320 px.

### Pillar 2: Visuals (3/4)

**V-1 (minor; picture and measured).** The contract wants the eye to find the score, then the mission line, then the status line. In the pictures the mission line and the rank line have the same size and weight and differ only by a warm against a cool near-white (`#fff1d6` and `#e8f7ff`, ΔE2000 17). The bold, glowing magenta status line is clearly stronger than the mission line when it shows. The colors and sizes are exactly the declared ones, so this is the contract's own styles falling short of its stated order, not a build error. The user approved the look.
- Where: `index.html:274-276`.
- Option, if ever wanted: `font-weight: 700` on `.hud-mission`. It stays within two weights but changes the contract and needs `hud-widths.mjs` again.

**V-2 (minor, panel background older than this phase; picture).** The bumpers show clearly through `ROLLOVERS × 99` and `TARGETS × 18` at 1440 x 900, and rails and arcs through the rows at 812 x 375. The panel now has up to eight lines, so more of the table lies behind it.
- Where: `index.html:423` with `--panel-bg: rgba(8, 10, 32, 0.78)` (`index.html:20`).
- Fix: a more opaque background on `.hud-bonus` alone.

Checked and as contracted (pictures): the hollow diamond differs in shape from every other lamp, also in simulated protanopia at 812 x 375; the column at 812 x 375 and 900 x 700 stands beside the table. The goal lamp and the ball are close in size and lightness at 812 x 375. The contract names this and the user approved it.

### Pillar 3: Color (4/4)

No defect (code). `GOAL_LIT` is used only by the goal lamps (`src/render/lamps.ts:757`), `--goal` only by the mission name and the bonus rank row (`index.html:275`, `:500`), `SAUCER_WAVE` only by the ring of a catch (`src/render/table-renderer.ts:1276`). Seen in a picture, not counted: in the last 5 s at 812 x 375 with sound off, `MUTED`, the time and the status line are all magenta. The contract declares each of them.

### Pillar 4: Typography (4/4)

No defect (code and pictures). Label 12, rank, mission and status 16, bar score 28, score and TOTAL 32; weights 400 and 700. Rank and mission lines keep their fixed height when empty.

### Pillar 5: Spacing (4/4)

No defect in this phase (measured). Side panel 280.5 x 373.1 (Consolas) and 299.0 x 373.1 (Courier New), column 159.6 high, bar 122.8 high, bonus 288 or 290 x 315.4, canvas sizes as in the contract's layout table. No state of a window moved panel or table. The one off-scale value seen, `6px 10px` on the debug readout (`index.html:403`), is older and shows only with `?debug=1`.

Known by the contract and not marked down: at 568 x 320 and 480 x 320 the bonus panel covers part of the column (not re-measured here). At 812 x 375 it reaches past the narrow table over empty space (picture).

### Pillar 6: Experience Design (3/4)

**E-1 (WARNING; code).** `WARNING` is shown only when no other status applies (`src/ui/hud.ts:563-564`) and lives 120 steps, 1 s (`WARNING_FLASH_STEPS`, `src/game/tuning.ts:184`). This phase puts the start message (180 steps), `MISSION DONE` and `RANK UP` (180 steps each) above it (`src/ui/hud.ts:533-542`). A nudge that earns a warning in those windows writes no text at all, and the next nudge may tilt. The order matches the contract's table (rank 11), and `BALL SAVED` or `SKILL SHOT` could already cover the warning before this phase. The warning cue still plays. Not reproduced in play.
- Fix: move the `isWarning()` branch up, directly after `newHighScore`, and change the order in the contract's status table and at `StatusCode` (`src/ui/hud.ts:207`). The tests that play every pair of the order change with it. The covered message shows again for what is left of its time.
- This is a contract change, so it needs the user's yes.

Passes (code and pictures): every state of the state table has its texts; rank and mission line are not live regions; blocked storage and a second tab are handled; a new game starts clean. `MISSION DONE` and `RANK UP` covering `BONUS n` is decided by the contract, and the total stands in the panel. The user did not comment on it, on the five sounds or on the 15 spins.

## Not Checked

- Motion: blink, lamp sweep, ring, turning spinner and count-up were seen only as single pictures.
- Sound, a real game, 144 Hz, frame cost, reduced motion as a system setting.
- Other browsers, Menlo and SF Mono, a real phone.
- 568 x 320 and 480 x 320.
- Most of the 272 and of the `look/` pictures were not opened; the rest rests on the script's measurements.

## Registry Safety

Not applicable: no `components.json` and no third-party registry.

## Files Audited

- `index.html`, `src/ui/hud.ts`; searched: `src/render/`, `src/game/game-session.ts`, `src/game/tuning.ts`, `src/sandbox/main.ts`, `src/sandbox/presentation-observer.ts`
- `10-UI-SPEC.md`, `10-CONTEXT.md`, `10-MEASUREMENTS.md`, `look/LOOK.md`, summaries 10-01, 10-02, 10-11, 10-12 (of 10-05 only the head), `09-UI-REVIEW.md`. The other summaries and the PLAN files were not read.
