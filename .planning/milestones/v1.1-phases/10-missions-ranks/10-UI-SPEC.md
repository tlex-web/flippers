---
phase: "10"
slug: "missions-ranks"
status: approved
reviewed_at: 2026-12-25
shadcn_initialized: false
preset: none
created: "2026-12-25"
---

# Phase 10 — UI Design Contract

> Look, motion, sound and text of missions, ranks and the multiplied bonus, plus the inherited fixes 06.4 IN-01 and WR-01 and UI-06 to UI-09. Written by gsd-ui-researcher, verified by gsd-ui-checker on 2026-12-25.
>
> **Extends `06-UI-SPEC.md` and `09-UI-SPEC.md`; replaces only what is named here.** Tokens live in `src/render/palette.ts` (canvas) and `:root` in `index.html` (HUD).
>
> **Tags.** **[CTX D-nn]**: decision in `10-CONTEXT.md`. **[RES]**: measured in `10-RESEARCH.md`. **[CODE]**: exists today. **[SPEC]**: Claude's default. A value with no tag is [SPEC]. The run was automatic, so the user has confirmed nothing here. They judge it at the two play sessions [CTX D-40]. Session 1 (2026-12-25) changed two things here: 15 spins, and goal lamps that are off are not drawn.
>
> **How the look was checked.** The new HUD, lamps and fixes were built in a scratch copy with the real renderer and run in headless Chrome. A script measured 308 pages: 11 windows x 14 states x 2 fonts (Consolas and Courier New), each with an 8-digit score, `DAWNWARDEN` and `MUTED`. In none of them did a text leave its panel or touch another, a HUD panel lie on the canvas, or panel or canvas move between states. About 45 pictures were looked at by eye, among them every state at 345 x 700 and the lamps with Chrome's simulated color blindness and at pixel ratio 2. The states were set by script, not reached by playing.
>
> **Not tried:** motion, blinking, the sweep in real time, reduced motion as a setting of the system, other browsers, Apple fonts. The sounds were only rendered and measured (peak and length). Nobody has heard them.
>
> **Frame rules, unchanged [CODE].** In `draw()`: no `shadowBlur`, no `filter`, no gradient, closure, string or allocation; index loops only. Sprites are baked on resize. The canvas paints no text. No image, font or sound file. All times are fixed steps at 120 Hz.

## Design System

| Property | Value |
|----------|-------|
| Tool | none (vanilla TypeScript, Canvas 2D; the shadcn gate does not apply) |
| Preset | not applicable |
| Component library | none. New lamps are rows in `buildLampShapes`; the HUD is plain DOM |
| Icon library | none. No new glyph |
| Font | `--mono: ui-monospace, Menlo, Consolas, monospace` [CODE] |

The Component Inventory section is omitted because Tool is none.

## Spacing Scale

| Token | Value | Usage in this phase |
|-------|-------|---------------------|
| xs | 4px | Row gap in all HUD layouts; margin above the Windows note |
| sm | 8px | Bar padding top and bottom, gap between bar and table |
| md | 16px | Panel inset, gap between panel or column and table, bonus padding in bar and column |
| lg | 24px | Bonus padding in the side layout [CODE] |
| xl, 2xl, 3xl | 32px, 48px, 64px | Not used |

Exceptions: 12px column gap and 12px bar padding left and right [CODE], also used between mission name, count and time. 6px above the controls list: with the 4px row gap it is the 10px of today. `288px` is the bonus panel's width in bar and column.

**Playfield (meters).** At 1440 x 900 one meter is 128 CSS px, and the ball is 26 px across.

## Typography

| Role | Size | Weight | Line Height | Used in this phase |
|------|------|--------|-------------|--------------------|
| Label | 12px | 400 | 1.5 | `SCORE`, controls, hint, no change [CODE] |
| Body | 16px | 400 | 1.25 on the rank and mission lines, 1.5 in the bonus | Rank, ball, best rank, mission, high score |
| Status | 16px | 700, letter-spacing 0.12em, `--status` | 1.2 | Status line; also the time in the last 5 s, without the letter-spacing |
| Score in the bar | 28px | 700 | 1.2 | **New.** Only in the bar: at 32px it does not fit beside `MUTED` at 320 px |
| Display | 32px | 700 | 1.2 | Score in panel and column, bonus TOTAL [CODE] |

Four sizes (12, 16, 28, 32) and two weights (400, 700). Sizes stay in px, no `clamp()` or `vw` [CODE].

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `#05061a` to `#0b0420` | Space background [CODE] |
| Secondary (30%) | `#4cc9f0` (`WALL`, `--frame`) | Cabinet, HUD frames [CODE] |
| Accent (10%) | `#fff1d6` (`GOAL_LIT`, `--goal`) and the part families of Phase 9 | Only what the list below names |
| Destructive | `#ff4d6d` (`DRAIN`) | The drain only [CODE] |

**The new accent, lantern white, is reserved for:** the six goal lamps, the mission name in the HUD, `SHOOT THE SAUCER`, and the rank row of the bonus. So one color says "this is your mission" on the table and in the HUD. No other lamp, spark or text uses it.

### New constants (`src/render/palette.ts`)

| Constant | Hex | Meaning | Contrast on `#151f43` |
|---|---|---|---|
| `GOAL_LIT` | `#fff1d6` | Shoot this now | 14.4 |
| `SAUCER_WAVE` | `#8fb8ff` | The ring of a catch (UI-08) | 8.0 |

**There is no color for a goal lamp that is off** (changed 2026-12-25, plan 10-09): it is not drawn. Until play session 1 it was `GOAL_UNLIT` `#5c5546`, contrast 2.2. The user on the six dark diamonds: "they crowd the table a bit indeed".

CSS: `--goal: #fff1d6` in `:root`, 17.5 on the panel. The time in the last 5 s uses `--status`, 5.2 on the panel.

### Why not orchid

Phase 9 kept orchid (hue near 300) free. It fails under color blindness: `#ff66ff` is 9 from the violet of the ball save, and only 1 with protanopia. A search over the whole color cube left one bright region that is far from all six lit colors: near white. Real tables use white inserts for the same purpose. Distances are ΔE2000.

- Nearest lit lamp: amber 18 with normal vision, teal 16 (protanopia), amber 17 (deuteranopia), amber 14 (tritanopia).
- For comparison: today's own pairs go down to 4 (green and teal, tritanopia) and 5 (green and amber, protanopia).
- **The ball is the closest thing on the table**, at 11, 11, 12 and 8 in the same order. Shape keeps them apart: the lamp is a hollow diamond that stands still and blinks, the ball a filled disc with a dark outline. They could be told apart at 812 x 375, where both are about 11 to 15 px. The full charge meter (10) is outside the cabinet.
- With red-green color blindness the glow makes the lit teal arrows and bolt look nearly white as well. Shape separates them there.

## HUD Contract

**What the eye should find first.** During play the ball comes first, the blinking goal second, the HUD third. The ball is the only bright thing that moves, and the goal the only white thing that blinks. Inside the HUD: the score (largest, bold, with a glow), then the mission line (lantern white, the color of the blinking goal), then the status line (bold magenta, but empty most of the time, so a message is noticed for its 1.5 s), then the rank line (plain 16px, it changes only at a promotion).

### The lines, the same three in every layout

| Line | Left | Right |
|---|---|---|
| **Rank line** | Rank (`--text`) | Ball number, or after a game the best rank (both `--text-soft`) |
| **Mission line** | Mission name (`--goal`) | Count, then time (`--text`). Or the high score alone, left (`--text-soft`) |
| **Status line** | Status message, or the control hint in bar and column | |

- Rank line: both cells lie in one grid cell over the full width, left and right aligned. They must **not** share the columns of score and Mute, or the best rank is pushed out at 320 px (seen).
- Mission line: columns `1fr auto auto`, gap 12px, `tabular-nums`. High score and mission share the cell; one of them is always empty.
- Every line has a fixed height, empty or not: rank and mission 20px (`min-height: 1.25em`), status 19.2px. All are `nowrap`.

### What each state shows

| State | Rank line left | Rank line right | Mission line | Status line |
|---|---|---|---|---|
| Before the first game | empty | `BEST SKYKEEPER`, if above Stowaway | `HIGH SCORE 48,250`, if above 0 | `PRESS ENTER TO START` |
| On the plunger | `RANK STOWAWAY` | `BALL 1 / 3` | `SHOOT THE SAUCER` | hint (bar, column) |
| Play, no mission | same | same | `SHOOT THE SAUCER` | messages |
| Mission starts, ball held 1.5 s; also a catch in the grace | same | same | `CLEAR THE SHUTTERS` `0/2` `40s`, time stands | `DROP 2 TARGETS`, for the whole hold |
| Mission runs | same | same | name, count, time | messages |
| Last 5 s | same | same | time bold in `--status`, `5s` to `1s` | messages |
| Grace, 2 s | same | same | the same with `0s` | messages |
| Mission, ball held, on the plunger, or in the chute at a launch or after a ball save | same | same | time stands, nothing else changes | messages |
| Tilt | same | same | **empty** | `TILT`, then `TILT · NO BONUS` |
| Tally | same, already the new rank after a promotion | same | **empty** | what is left of `MISSION DONE n` and `RANK UP X`, then `BONUS n` |
| Game over | `WICKHAND` | `BEST SKYKEEPER` | `HIGH SCORE 48,250` | `NEW HIGH SCORE`, then `GAME OVER · PRESS ENTER` |

- **`RANK` stands before the name only during a game.** With it, the line after a game would have 30 characters and not fit at 320 px. The word is needed in play, because "Stowaway" alone explains nothing.
- After a game both ranks show even when they are equal. The best rank is left out only when it is Stowaway or none.
- The mission line is empty in a tilt and in the tally, because the saucer starts nothing then. D-17 asks for a text "in play", which is the `playing` state.
- Rank, name, count and time are written on change only. Time is `ceil(steps left / 120)` and an `s`. The `s` tells it from the count; `1/2 0:40` was tried and looked like a date.
- A ball in play that drops back into the open chute keeps the clock running until it rests, about 1.1 s [CTX D-10].
- The time gets `data-low="true"` at 5 s and below. It does not blink or grow.

### Side panel (from top to bottom)

`SCORE` label, score, rank line, mission line, status line, controls list, Windows note. Measured 280.5 x 373.1 px (Consolas) and 299.0 x 373.1 (Courier New), today 280.5 x 338.8 and 299 x 337.8. The width is unchanged, because the status line stays the widest [CTX D-20]. Ball number and rank share a line, so it is 9 px lower than D-20 expected. The panel ends at y 389.

### Bar

Four rows, one more than today [CTX D-20]: rank line; score at 28px with Mute at the right; mission line; status line or hint. 122.8 px high in every state and font, today about 102.

- The `SCORE` label is hidden from view, but stays readable for assistive tech. Rank takes its place.
- **Mute** shows `Mute [M]` while sound is on and `[M] MUTED` while it is off. The word is dropped by `#sandbox:is([data-hud="bar"], [data-hud="column"]) .hud-controls:has(.hud-mute:not(:empty)) > dt`. Without the first part it would hide every key label of the side panel; there all six labels stay while muted (seen). The cell is a flex row, or an empty grid column pushes `MUTED` off the edge.
- The bar fits at 320 px for any monospace font up to 0.63 em per character (computed; Consolas 0.55, Courier New 0.60).

### Column, for short landscape windows [CTX D-30]

`data-hud="column"`. It shows exactly what the bar shows, one below the other. 159.6 px high, as wide as the side panel, at the same place (16px from the top left) and with the same padding, 12px 16px. Five rows: `SCORE` label with Mute at the right; score at 32px; rank line; mission line; status line or hint. **Left out:** controls list, Windows note, FPS readout. The hint names the keys that matter.

- `#sandbox` is a grid: `minmax(max-content, 1fr) auto minmax(0, 1fr)`. The table is centered in the window when there is room, otherwise it stands 16px beside the column.

### Which layout

A pure function in `view-transform.ts`, tested with numbers. Input: window size, table bounds, the panel's right and bottom edge in the side form, the bar's height.

1. **Side panel** if the centered table clears it by 16px, as today, **and** panel bottom + 16 <= window height (405 px with today's numbers).
2. Otherwise compute the table twice: under the bar (window height less bar and 8px), and beside the column (full height, and at most `w` = window width - panel's right edge - 32px wide). **The larger `scale` wins**, on a tie the bar. There is no room for the column when `w <= 0`; then it is the bar without a comparison. `computeView()` gets `w / VIEW_FILL` as its width, so that the table may use all of `w`.

The column has the width of the side panel, so its edge needs no extra measurement. `applyView()` keeps two layout reads: one rectangle in the side form, one bar height.

| Window | Layout | Canvas | Ball | Today |
|---|---|---|---|---|
| 1440 x 900 | side | 459 x 866 | 25.5 px | same |
| 1024 x 768 | side (Consolas), column (Courier New) | 392 x 739 | 21.8 | side, bar |
| 768 x 1024 | bar | 455 x 860 | 25.3 | bar |
| 812 x 375 | **column** | 192 x 362 | **10.6** | bar, canvas 134 x 254, ball 7.5 |
| 375 x 812 | bar | 348 x 656 | 19.3 | bar, about 18 px higher canvas |
| 345 x 700 | bar | 291 x 548 | 16.1 | bar |
| 320 x 568 | bar | 224 x 422 | 12.4 | bar |

A window like 900 x 700 also changes from bar to column, because its table grows. The user should see one such window at the last session.

### Bonus panel [CTX D-26, D-27, D-28]

| Row | Label | Value | Shown when |
|---|---|---|---|
| 1 | `ROLLOVERS × 3` | count x 1,000 [CODE] | count >= 1 |
| 2 | `INLANES × 2` | count x 2,000 [CODE] | count >= 1 |
| 3 | `LANE SETS × 1` | count x 5,000 [CODE] | count >= 1 |
| 4 | `TARGETS × 3` | count x 1,000 | count >= 1 |
| 5 | `SPINS × 24` | count x 100 | count >= 1 |
| 6 | `ORBITS × 2` | count x 2,000 | count >= 1 |
| Rank | `SKYKEEPER` | `× 4` | rank at the drain is Wickhand or higher, and there is at least one row above |
| Total | `TOTAL` | (sum of the rows) x multiplier | always |

- **`LANE SETS` replaces `BANKS`**: one set is all three top lanes lit. "Bank" now means the drop targets.
- The first three rows keep their order. The new ones follow, from the smallest part to the longest shot.
- Rank row: weight 700 in `--goal`. Label and value appear together, nothing counts up.
- **Reveal:** row i at step 48 i, counting up over 48 steps [CODE]. The rank row at 48 n, TOTAL at 48 (n + 1). Without a rank row TOTAL comes at 48 n as today. Then 120 steps of hold. Longest 48 x 7 + 120 = 456 steps.
- One `bonusTick` per row, the rank row included, none for TOTAL. All rows are laid out from the first step, so nothing moves [CODE].
- TOTAL gets a line of its own (`display: flex`, space between, gap 12px) and no longer shares columns with the rows. Otherwise the panel is up to 381 px wide (measured).
- **Place and size.** Side layout: as today, centered in the window, at least 240px wide, padding 16px 24px. Bar and column: 288px wide with its border, padding 16px. In all three layouts the middle of the panel is at half the window's height. In a low window with a bar it moves down just far enough to stay 8px clear of the bar (320 x 568 with all rows). In the column layout it is centered on the table; on a table narrower than the panel it starts at the table's left edge, and if the window is too narrow, it moves left over the column, never out of the window (changed 2026-12-25, plan 10-12: until then it always started at the table's left edge and could lie over the lower edge of the bar). All rows together are 315.4 px high, so it fits from 320 px on.

## Lamp Contract

Six new lamps, so `LAMP_COUNT` goes from 13 to 19. Existing lamps keep their meaning, color and shape [CTX D-15].

### Goal lamps

**Shape:** a hollow diamond, upright. A closed line through (0, -0.12), (0.10, 0), (0, 0.12), (-0.10, 0) m around its center, 0.045 m wide, round corners. Outside it is 0.245 x 0.285 m: 31 x 36 px at 1440 x 900, 13 x 15 px at 812 x 375. All six are the same. Glow radius 0.17. A closed stroke has no hot-spot [CODE]. It is also the dearest mark of a lamp to draw, so since 10-12 the renderer bakes it on resize, with the same pixels. A filled diamond was tried and was closer to a ball at small sizes.

**Lit or not there** (play session 1: "they crowd the table a bit indeed"): a goal lamp has no dark lens and no rim, so nothing of it is in the static layer. What shows is only its lit look at its level of that step. In the dark half of its blink, after its fade, and whenever it is off, its place is empty table. All other lamps keep their dark lens.

| Lamp | Center (m) | Placed from |
|---|---|---|
| Bumpers, one for all three | (1.45, 2.80) | Middle of the three bumper centers |
| Spinner | (2.55, 1.30) | 0.30 above the spinner's line, 0.025 left of its middle, like the bolt |
| Drop bank | (0.24, 2.51) | Middle target: 0.17 in front of its face |
| Left orbit | (0.35, 1.60) | 0.15 above orbit line 740, in the lane |
| Right orbit | (2.55, 2.50) | 0.75 below orbit line 741, under its arrow |
| Saucer | (1.45, 4.15) | 0.45 above the cup's center |

- **The two orbits are not mirrored, on purpose.** Below its arrow the left one would lie almost on the bank's lamp (seen). Now they are 0.92 m apart. The right one cannot go up, because the spinner's lamp is there.
- Two places differ from [RES]: the bumper lamp moved down to the middle of the triangle, so it belongs to all three. The saucer's went up 0.17 m: `save-post.test.ts` wants every other lens more than 0.30 m from the cup's center, the reach of the cup's largest glow. At 4.15 the diamond ends 0.3075 m from it (computed; the pictures show 4.20).
- Every lamp is placed from its resolved element, never from a copied number [CODE]. Without the element there is no lamp. Without a saucer there are no goal lamps at all, because nothing can start a mission: the table of v1.1 stays as it is.
- **Clearances (computed, m).** Saucer diamond to the cup's ring 0.14, its glow 0.11. Bank diamond to the target fronts 0.05, its glow ends at them. Right orbit diamond to its arrow 0.07. Spinner diamond to the plate 0.09. Bumper diamond to the lower bumper 0.12.
- Free for the lock lamp of Phase 11, beside the diamond and its glow: x 1.05 to 1.28 and 1.62 to 1.85, y 3.87 to 4.30.

### When they blink [CTX D-16]

Blink: 60 steps, half on, half off (2 Hz), starting with "on" at the step the goal begins, with the usual fades [CODE].

"Not drawn" means that nothing of the lamp can be seen, not even a dark lens.

| Game | Blinking | Goal lamps that do not blink |
|---|---|---|
| Playing, no mission, also on the plunger and at launch | Saucer. After a completion only from step 108 of the sweep | not drawn, but for their turn in the sweep |
| Stoke the Coils runs | Bumpers | not drawn |
| Crank the Dynamo runs | Spinner | not drawn |
| Clear the Shutters runs, also while the bank is down | Drop bank | not drawn |
| Trace the Cable runs | Both orbits, in step | not drawn |
| Mission with a held ball, on the plunger after a save, or in the grace | As while it runs | not drawn |
| Tally, with a sweep still running | none | not drawn, but for their turn in the sweep, the saucer's included |
| Any other tally, tilted, game over; attract, whose lap stays as it is | none | not drawn |

- A mission starts at the catch, so its lamps already blink during the 1.5 s hold. A catch in the grace stops the old goal and starts the new one on that step, also when it is the same mission again.
- The blink never gets faster near the end. The HUD and the tick tell the time.
- The saucer's ring stays steady blue: a catch always pays. The white diamond above it says that it also starts a mission.
- On the plunger and at launch the saucer's diamond now blinks beside the skill-shot chevron. This replaces the Phase 9 line that the chevron is the only blinking lamp then. D-02 allows a mission from the skill shot on.
- **Reduced motion:** goal lamps blink as always. It is a change of light, not movement, and too important to leave out. In the rows about the sweep read step 120 for step 108, and for "their turn in the sweep" the finished mission's goals, steady for those 120 steps. The saucer goal is not there until then.

### Payoff: the lamp sweep [CTX D-22, D-23]

It starts on the step of the completion, once around the table, and ends at the saucer:

inlane 500, bank goal, left orbit arrow, left orbit goal, rollover 400, chevron 400, rollover 401, chevron 401, chevron 402, rollover 402, spinner goal, bolt, right orbit arrow, right orbit goal, inlane 501, save ring, bumper goal, saucer ring, saucer goal.

- The next lamp comes every 6 steps. Each is on for 12 steps and then fades over the usual 15, so two or three are bright at a time. The whole lap takes 120 steps (1.0 s).
- The goal lamps have their turn like every other lamp: they light up white and fade to nothing.
- The sweep only adds light. A lamp shows the brighter of sweep and its own state, so a lit lamp never goes dark for it. While the bolt has its turn, the plate shows its teal outline too, for 0.1 s.
- **When the saucer goal blinks again.** Only the `playing` state has a blink. After a completion it begins on the first step that is both playing and at step 108 of the sweep or later, with "on" on that step. The rule itself lights the saucer at once.
  - Still playing at step 108: the last lamp of the sweep is the first blink.
  - Ball lost: the lap goes on into the tally. The saucer goal has its 12 steps and its fade like any other lamp, then is gone. The blink begins with the next serve.
  - Next serve before step 108, because a bat press skipped the tally: the lap goes on in play, and the blink begins at step 108, not at the serve.
- A new mission, a tilt or game over ends the sweep on that step; its lamps go out with the usual fade. After a new mission its own goal blinks, after a tilt the saucer goal with the next serve, after game over the attract lap runs.
- **Reduced motion:** no lap. The goal lamps of the finished mission stay on, without a blink, for 120 steps, also into the tally and past a serve, then fade and are gone. The saucer goal is not there until then. Its blink begins on the first step that is both playing and at step 120 or later: at once, or with the next serve. The same events end the 120 steps early. The lamps need to know the setting; the rules never do.
- No new sparks, glints, shake or flash for a mission.
- Failure: the goal lamps go out with the normal fade, to nothing. The saucer goal blinks at once after a time-out, and with the next serve after a lost ball or a tilt. Nothing else.

## Motion Contract

| Motion | Steps | Normal | Reduced motion |
|---|---|---|---|
| Goal blink | 60 | Half on, half off | Same |
| Lamp sweep | 120 | One lap | Goals of the finished mission steady |
| Bonus rows | 48 each | Count up | Final value at once [CODE] |
| Ring of a catch (UI-08) | 24 | 0.18 to 0.36 m | Same [CODE] |

Mission line, rank and the time in the last 5 s change at once, without a transition. Points, times and sounds are the same with reduced motion. Everything stops with the simulation on a hidden tab.

## Sound Contract

Five new cues, 33 in all. Each is a new row in `RECIPES`. The numbers are starting points to tune by ear. Level classes as in Phase 9: A award, B hit, C quiet.

| Cue | When | Recipe direction | Length | Peak | Cap | Priority |
|---|---|---|---|---|---|---|
| `missionStart` | A catch starts a mission | Two triangle notes, 392 Hz at 0.08 s and 587 Hz at 0.22 s, the second one ringing, over a soft sine from 98 to 196 Hz (-12 dB). A relay closes and a lamp comes on | 0.66 s | A 0.35 | 1 | middle |
| `missionTick` | The shown time changes to 5, 4, 3, 2 and 1 | One dry triangle note, 523 Hz, attack 1 ms, hold 20 ms, decay 60 ms. More than an octave below the spinner's tick | 0.08 s | C 0.35 | 1 | middle |
| `missionDone` | A mission is completed, no promotion | Sawtooth through a 2400 Hz low-pass, as in `highScore`: 392, 523, 659, 784 Hz, 0.11 s apart, the last one ringing over a soft 392 Hz | 1.0 s | A 0.50 | 1 | **high** |
| `rankUp` | A mission is completed with a promotion | The same four notes, then 1047 Hz at 0.48 s ringing over a soft 523 Hz | 1.33 s | A 0.50 | 1 | **high** |
| `missionFail` | The grace runs out | Two low triangle notes, 196 then 147 Hz, 0.16 s apart | 0.46 s | C 0.35 | 1 | middle |

Envelopes (attack, hold, decay in s): short fanfare notes 0.004, 0.05, 0.12; last note of `missionDone` 0.004, 0.22, 0.45 at -4 dB (its low note -12 dB); of `rankUp` 0.004, 0.30, 0.55 at -3 dB (low note -8 dB); start notes 0.004, 0.03, 0.12 and 0.004, 0.08, 0.36; start sine 0.02, 0.20, 0.30; fail notes 0.005, 0.04, 0.14 and 0.005, 0.06, 0.24. No pitch jitter. Rendered peaks: 0.43, 0.35, 0.43, 0.43 and 0.35. `bankClear` has 0.44.

**Rules**
- **One completion, one fanfare.** The step pushes `rankUp` or `missionDone`, never both [CTX D-22].
- **Skipped on the same step and for the next 160 steps:** `bankClear`, `sweep`, `orbit` and `skillShot`. Their points, lamps and texts stay. So no other headline sound of play starts before the fanfare ends. A `bankClear` that began up to 0.6 s earlier rings out and is not cut.
- **Always heard, also over a fanfare:** the hit itself (`bumper`, `target`, `spin`), `missionStart`, and what happens to the ball or the game: `drain`, `tilt`, `gameOver`, `highScore`. `highScore` is the one headline sound that may overlap a fanfare [CTX D-22]. That happens when a mission is completed just before the last ball is lost and the tally is short or skipped (a tally without rows lasts 60 steps). A tilt or a lost ball does not cut the fanfare.
- **Start:** `saucerCatch` sounds on the same step. The first note comes 0.08 s later, so the clonk stays clear. The cue ends 0.34 s before `saucerWarn`.
- **A catch in the grace** plays `missionStart` only, no `missionFail` [RES].
- **Silent endings:** a lost ball has its `drain`, a tilt its `tilt`. No `missionFail` [CTX D-23].
- **Tick:** none at 0 and none in the grace. A held ball stops the clock, so it stops the ticks.
- **Priorities.** High gets `missionDone` and `rankUp`. All high caps together are 8 of 16 voices, so no fanfare can be pushed out.

## Copywriting Contract

All fixed texts. Numbers go through `formatScore`, text through `textContent` [CODE].

| Element | Copy | Length |
|---------|------|---|
| Primary CTA | `PRESS ENTER TO START`, `GAME OVER · PRESS ENTER`, no change [CODE] | 20, 23 |
| Empty state | Mission line without a mission: `SHOOT THE SAUCER`. Before the first game with nothing stored: rank and high score stay empty | 16 |
| Error state | None shown. Blocked storage means that no best rank shows; the game goes on [CTX D-25] | |
| Destructive confirmation | None. No destructive player action | |
| Mission names | `STOKE THE COILS`, `CRANK THE DYNAMO`, `CLEAR THE SHUTTERS`, `TRACE THE CABLE` | up to 18 |
| Count and time | `7/10` `40s` | up to 5 and 3 |
| Rank in a game | `RANK STOWAWAY`, `RANK WICKHAND`, `RANK LAMPWRIGHT`, `RANK SKYKEEPER`, `RANK DAWNWARDEN` | up to 15 |
| Rank after a game | `STOWAWAY`, `WICKHAND`, `LAMPWRIGHT`, `SKYKEEPER`, `DAWNWARDEN` | up to 10 |
| Best rank | `BEST WICKHAND` to `BEST DAWNWARDEN` | up to 15 |
| Status: start | `HIT 10 BUMPERS`, `MAKE 15 SPINS`, `DROP 2 TARGETS`, `SHOOT 3 ORBITS`, the number from `tuning.ts` | up to 14 |
| Status: completion | `MISSION DONE 125,000` | 20 |
| Status: rank-up | `RANK UP DAWNWARDEN` | 18 |
| Status: failure | `TIME UP` | 7 |
| Bonus | `LANE SETS × 1`, `TARGETS × 3`, `SPINS × 24`, `ORBITS × 2`, `SKYKEEPER` with `× 4` | |

**The start message is the instruction, not the name**, and only a tilt can cover it: it is the one text the player needs at that moment. The name stands in the mission line right above it, and D-17 keeps it out of the status line. "Coils" or "shutters" alone do not tell a new player what to hit.

### Status line, highest first (replaces the table of Phase 9)

| Rank | Message | How long |
|---|---|---|
| 1 | `TILT`, then `TILT · NO BONUS` | [CODE] |
| 2 | `NEW HIGH SCORE` | 360 steps after the game [CODE] |
| 3 | **Start message** | 180 steps, the whole hold |
| 4 | **`MISSION DONE n`** | 180 steps from the completion |
| 5 | **`RANK UP X`** | The 180 steps after that, only with a promotion |
| 6 | `BONUS n` | The tally [CODE] |
| 7 | `BALL SAVED` / `SKILL SHOT n`, the newer one | 180 steps [CODE] |
| 8 | **`TIME UP`** | 180 steps |
| 9 | `BANK CLEARED n`, then `SWEEP n`, then `ORBIT n` | 180 steps [CODE] |
| 10 | Attract and game-over prompts | [CODE] |
| 11 | `WARNING` | [CODE] |
| 12 | empty, and then the hint when the ball is on the plunger | [CODE] |

- **Completion and rank-up go on into the tally** and hide `BONUS n` for what is left of their time. Many completions come just before the ball is lost, and the promotion would never be read. The total is in the bonus panel anyway. They end at a tilt and at game over, and carry on into the next ball. A new mission covers them for its 180 steps, but their ages run on, and they show again for what is left.
- Start message and `TIME UP` end at a tilt and with the ball. A catch in the grace shows the start message and no `TIME UP`.
- No queue for anything else: a covered message shows for what is left of its time, or not at all.

### Screen readers [CTX D-18]

- The status line stays the only live region besides the mute announcer. It gets start, completion, rank-up and `TIME UP`.
- Rank line and mission line have no `aria-live` and no role. They can be read, but never speak up, so count and clock are never announced. The bonus panel stays `aria-hidden` [CODE].

## Inherited Fixes [CTX D-29 to D-33]

Before pictures come from the last commit before the change, after pictures from the final build. Show each pair at the last play session [CTX D-33].

| Id | Before | After | How to show it |
|---|---|---|---|
| 06.4 IN-01 | `MUTED` ends beyond the bar's edge: up to 43 px in play at 320, up to 128 px after a game at 320, and 40 to 73 px at 375 [RES] | Nothing passes the edge in any state | Page after a game at 320 x 568 and 375 x 812, score 99,999,999, muted |
| Bar hint | Fits at 320 and 345 [RES] | No change of its text or size | Only a test |
| 06.4 WR-01 | The boot-call test also passes without the boot call | It asks for `applyView();` right before the resize listener, and has the mutation "boot call removed" | Only a test |
| UI-06 | 812 x 375: bar on top, canvas 134 x 254, ball 7.5 px | Column beside the table, canvas 192 x 362, ball 10.6 px | Page at 812 x 375 with a mission running |
| UI-07 | `FPS … KE` at the lower left of every page with a side panel | Only with `?debug=1`. `#hud-diag` has `hidden` in the markup, and debug mode removes it | Page at 1440 x 900, with and without `?debug=1` |
| UI-08 | Ring of a catch from 0.13 to 0.26 m in `SAUCER_LIT`, hidden by the cup's own ring | From 0.18 to 0.36 m (`1.8 * BALL_RADIUS_M`) in `SAUCER_WAVE`. Same 24 steps, width and fade. The sparks of the eject keep `SAUCER_LIT` | Table at 1440 x 900 and 345 x 700, 3, 8 and 14 steps after a catch |
| UI-09 | With reduced motion a lit plate looks the same at rest and turning | `edge = spinning`, without `(1 - lit)`. The outline's path is `0.02 * lit` m larger on every side, so on a lit plate it stands outside the teal one. An unlit plate that turns looks as before | Four pictures: rest, turning, lit at rest, lit and turning, at 1440 x 900 and 345 x 700 |

- UI-08: the ring ends 0.28 m from the raised bats [RES]. It passes over the lower tip of the saucer's goal lamp while it fades, which is fine for a particle. UI-09: rest and turning on a lit plate could be told apart at both sizes.

## Acceptance

Each line is yes or no. **P** = picture, **T** = test, **F** = frame measurement. "All windows" are 1440x900, 1024x768, 768x1024, 812x375, 375x812, 345x700 and 320x568. "Worst case" is score 99,999,999, `DAWNWARDEN` and `MUTED`.

**HUD**
1. **T** (browser script) In all windows, every state of the state table, worst case, Consolas and Courier New: no text passes its panel's inner edge or touches another, and the page does not scroll.
2. **T** (same script) Panel and canvas have the same place and size in every state of one window, and no HUD panel overlaps the canvas. The bonus panel is inside the window.
3. **T** Layout function: side at 1440x900; bar at 768x1024, 375x812, 345x700 and 320x568; column at 812x375; never the side panel below 405 px of height.
4. **T** The bar has exactly the four rows named here. The status line is the widest line of the side panel for characters of 0.5, 0.6 and 0.7 em.
5. **P** 812x375: the ball is at least 10 px across, and the column stands beside the table, not above it.
6. **T** Each state writes the exact texts of the state table. The mission line is never empty while playing.
7. **T** The shown time is 40 at the start, 1 in the last 120 steps, 0 in the grace, and stands still while the ball is held, on the plunger, or in the chute at a launch or after a ball save. It runs on for a ball in play that drops back into the open chute, until that ball rests.
8. **T** `data-low` is set exactly from 5 s down. Count and time never reach a live region.
9. **T** All status texts have at most 23 characters, and each pair follows the ranking. `RANK UP` follows `MISSION DONE` after 180 steps, also in the tally and on the next ball. The start message covers both, `BALL SAVED` and `SKILL SHOT`, and afterwards each shows for what is left of its own time.

**Bonus**
10. **T** Rows, order, words and reveal steps as in the table, for 0 to 6 rows and ranks 1 to 5. No rank row at Stowaway or without rows. At most 456 steps.
11. **P** Six rows, `DAWNWARDEN × 5` and TOTAL 1,234,000 fit at 320x568 and 812x375.

**Lamps**
12. **T** 19 lamps. In every state of the lamp table exactly the named goal lamps blink, at 2 Hz, first half on. One goal at a time: the two orbits count as one goal and blink together. No goal lamp blinks outside `playing`.
13. **T** `GOAL_LIT` equals no other palette value and is used by goal lamps only. There is no color for a dark one: the static layer is the same with and without the six goal lamps, and at level 0 a goal lamp draws nothing.
14. **P** At 812x375 and 1440x900 a lit goal lamp cannot be mistaken for the ball beside it, and at 345x700 the left orbit's and the bank's lamp can be told apart.
15. **P** In simulated protanopia, deuteranopia and tritanopia a lit goal lamp differs from every other lit lamp by its shape.
16. **P** With all goal lamps lit, no glow reaches another lamp's lens, a bat or a sling.
17. **T** The sweep lights each of the 19 lamps once, in the order given. 135 steps after it began all are back to their own state. The saucer goal blinks from step 108 when playing then; after a lost ball it has its 12 steps and fade, is gone, and blinks from the next serve; after a serve before step 108 it blinks from step 108. A tilt, a new mission and game over end the sweep.
18. **T** With reduced motion there is no lap. The finished mission's goals are steady for 120 steps, also into the tally and past a serve, then gone, and the saucer goal blinks from step 120 or from the next serve, whichever is later. Score, cues and times are identical.

**Sound**
19. **T** 33 cue kinds, 33 recipes, all different; each has a priority. All high caps together stay below 16.
20. **T** A completion that also clears the bank, pays a sweep and promotes pushes one `rankUp` and none of `missionDone`, `bankClear`, `sweep`, `orbit`, `skillShot`. The same holds for the next 160 steps. `highScore` is never left out. The fanfare of a completion on the step of a drain is heard together with `drain`.
21. **T** Exactly five ticks in a mission that runs out, then one `missionFail`. A lost ball, a tilt and a catch in the grace push no `missionFail`, and no further tick of the ended mission.
22. **T** With a full pool, `rankUp` plays to its end while bumpers and other new sounds arrive.

**Fixes and frame**
23. **P** Every pair of the fixes table shows its "after".
24. **T** No page without `?debug=1` shows the readout. WR-01's mutation fails the test.
25. **T** The live frame with goals and sweep creates no gradient, sets no `shadowBlur` or `filter`, and ends at alpha 1 and "source-over".
26. **F** The scene `together`, once with both orbit goals and once with four lamps of the sweep, against the same scene without them, on one machine at pixel ratio 1 and 2: in 10 alternating pairs of runs each, the median of the paired differences is at most 0.5 ms [CTX D-38]. Single runs in the scratch copy scattered from 5.4 to 8.6 ms, so one pair proves nothing.

**Only the user can judge** (play sessions, own words [CTX D-40])
- Whether it is clear what to shoot, on the table alone and with the HUD.
- Whether six more dark diamonds make the table look crowded. Answered at session 1: "they crowd the table a bit indeed", so a goal lamp that is off is not drawn. For session 2: whether the table is calmer now, and whether the goal is still found at once.
- Whether the blinking saucer is pleasant for a whole ball without a mission.
- Whether the five sounds fit, above all the tick and the longer fanfare.
- Whether completion and rank-up may cover `BONUS n`.
- Before and after of UI-06 to UI-09.

## UI Considerations

Applicable state considerations resolved: 10 covered, 4 backstop, 0 unresolved. The probe was run on 2026-12-25 over six surfaces (mission line, rank line, status line, bonus panel, goal lamps, layout) and named 23 applicable points. Each falls under a row below.

| Category | Element(s) | Status | Resolution / Reason |
|----------|------------|--------|---------------------|
| empty | Mission line, best rank, high score | ✅ covered | While playing the mission line reads `SHOOT THE SAUCER`. With nothing stored the other cells stay empty and keep their height |
| empty, partial, zero-one-many | Bonus panel | ✅ covered | 0 to 6 rows. Rows without a count are left out, `× 1` keeps the plural word, no rows means TOTAL 0 and no rank row |
| loading | Rank, mission, bonus | ✅ covered | Nothing loads: every line has its final height on the first frame |
| error | Best rank | ✅ covered | Blocked or broken storage counts as no best rank and shows nothing |
| populated | Mission line | ✅ covered | Name left, count and time right, in all three layouts |
| zero-one-many | Goal lamps | ✅ covered | None, one, or the two orbits blink; nothing else is possible |
| overflow | Rank line, mission line, score | ✅ covered | All fit at 320 px up to 0.63 em per character, with 8 digits and `MUTED` |
| overflow, overlap | Bonus panel | ✅ covered | 288px wide in bar and column. It covers the column only when the window is too narrow |
| long-text | Status line | ✅ covered | The longest new text has 20 characters, 23 are reserved |
| missing element, rules off | Goal lamps, HUD, sounds | ✅ covered | Without the element there is no lamp. With the switch of D-34 off no goal blinks and no new cue sounds |
| state map | Goal lamps | 🧪 backstop | { statement: "The goal lamps follow the blink table in every game state and after every ending of a mission", verification: backstop } |
| reduced motion | Sweep, spinner | 🧪 backstop | { statement: "With reduced motion the sweep does not travel and a lit spinner that turns can be told from one at rest", verification: backstop } |
| fonts | HUD | 🧪 backstop | { statement: "On a device with Menlo or SF Mono nothing clips at 320 to 375 px", verification: backstop } |
| blink load | Goal lamp, chevron, save ring, bolt | 🧪 backstop | { statement: "Several lamps that blink at 2 Hz at the same time do not feel restless", verification: backstop } |

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| none | none | not applicable: Tool is none and no dependency is added |

## Sources

| Source | Used for |
|--------|----------|
| `10-CONTEXT.md` | D-02, D-05, D-12, D-13, D-15 to D-20, D-22 to D-33, D-38, D-40 |
| `10-RESEARCH.md` | Text widths, bar and panel today, free places, closed lists, step order |
| `09-UI-REVIEW.md`, `08-UI-REVIEW.md`, `06.4-REVIEW.md` | UI-06 to UI-09, IN-01, WR-01 |
| `09-UI-SPEC.md`, `06-UI-SPEC.md` and today's code | Lens look, blink, status chain, recipes, bonus schedule |
| Scratch copy, 2026-12-25 | All sizes marked as measured, colors, pictures, sound peaks |
| User input | Play session 1, 2026-12-25: 15 spins instead of 20, no dark goal lamps |

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: FLAG, accepted (6px)
- [x] Dimension 6 Registry Safety: PASS
- [x] Dimension 7 Inventory Provenance: PASS

**Approval:** checker approved 2026-12-25 (6px spacing exception kept on purpose). The user has not judged it yet; the two play sessions do that.
