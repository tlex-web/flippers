---
phase: "11"
slug: "lock-multiball-jackpot"
status: approved
reviewed_at: 2026-12-26
shadcn_initialized: false
preset: none
created: "2026-12-26"
---

# Phase 11 — UI Design Contract

> Look, motion, sound and text of the lock, the multiball Double Dawn and the jackpot, and the new place of the tilt `WARNING`. Written by gsd-ui-researcher, verified by gsd-ui-checker on 2026-12-26.
>
> **Extends `10-UI-SPEC.md`, and through it `09-UI-SPEC.md` and `06-UI-SPEC.md`.** What is not named here stays as it is. Tokens live in `src/render/palette.ts` (canvas) and `:root` in `index.html` (HUD).
>
> **Amended on 2026-12-26 after the research**, for two answers of the user: the first lock of a game lights with the second fallen target (D-01), and a ball that falls back into the chute during multiball starts by itself (D-43). The changed lines name D-01 or D-43. The new text and the sound on a target hit are [SPEC] and were not rendered.
>
> **Amended on 2026-12-27 after play session 1:** a ball that starts by itself shows the plunger ("Around it", "Motion Contract", acceptance 18).
>
> **Tags.** **[USER D-nn]**: decision in `11-CONTEXT.md` that the user made. **[USER]** without a number: chosen by the user on 2026-12-26 when asked about this contract. **[CTX D-nn]**: other decision there, a default of Claude. **[MEAS]**: measured or seen on 2026-12-26 in a scratch copy. **[CODE]**: exists today, checked in `src/`. **[SPEC]**: default of this contract. A value with no tag is [SPEC]. The user was asked four questions about this contract and judges the rest at the two play sessions [CTX D-41].
>
> **How it was checked.** Lamps, particles, HUD texts and sounds were built in a scratch copy with the real renderer, `HudView` and recipe format, and run in headless Chrome.
> - HUD: 432 pages, the 8 windows of `hud-widths.mjs` x 27 states x 2 fonts, with an 8-digit score, `DAWNWARDEN` and `MUTED`. No text left its panel or touched another, and no panel or canvas moved.
> - Table: pictures at 1440 x 900, 812 x 375 and 345 x 700, some with simulated color blindness. About 60 cut-outs were looked at by eye.
> - Distances were computed from the resolved table, frame cost was compared in pairs, and each sound was rendered alone for peak and length.
>
> **Not tried:** the rules (every state was set by script), motion and blinking in real time, how the sounds sound and how they mix, reduced motion as a system setting, two balls in a real game, other browsers, Apple fonts, a quiet computer for the 99th percentile.
>
> **Frame rules, unchanged [CODE].** In `draw()`: no `shadowBlur`, `filter`, gradient, closure, string or allocation. Sprites are baked on resize. The canvas paints no text. Times are fixed steps at 120 Hz.

## Design System

| Property | Value |
|----------|-------|
| Tool | none (vanilla TypeScript, Canvas 2D; the shadcn gate does not apply) |
| Preset | not applicable |
| Component library | none. New lamps are rows in `buildLampShapes`; the HUD is plain DOM |
| Icon library | none |
| Font | `--mono: ui-monospace, Menlo, Consolas, monospace` [CODE] |

The Component Inventory section is omitted because Tool is none.

## Spacing Scale

No new spacing. The HUD keeps its lines, sizes and layouts in every new state [MEAS].

| Token | Value | Usage in this phase |
|-------|-------|---------------------|
| xs | 4px | Row gap in all HUD layouts [CODE] |
| sm | 8px | Bar padding top and bottom [CODE] |
| md | 16px | Panel inset, gap to the table [CODE] |
| lg | 24px | Bonus padding in the side layout [CODE] |
| xl, 2xl, 3xl | 32px, 48px, 64px | Not used |

Exceptions: the 12px and 6px of `10-UI-SPEC.md` [CODE], nothing new.

## Typography

No new size or weight.

| Role | Size | Weight | Line Height | New use |
|------|------|--------|-------------|---------|
| Label | 12px | 400 | 1.5 | none |
| Body | 16px | 400 | 1.25 on the mission line | `SHOOT AN ORBIT`, `LAUNCH THE BALL`, the frozen time |
| Status | 16px | 700, letter-spacing 0.12em | 1.2 | All new messages |
| Score in the bar | 28px | 700 | 1.2 | none |
| Display | 32px | 700 | 1.2 | none |

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `#05061a` to `#0b0420` | Space background [CODE] |
| Secondary (30%) | `#4cc9f0` | Cabinet, HUD frames [CODE] |
| Accent (10%) | `#ff6699` (`DAWN_LIT`), beside the accents of Phases 9 and 10 | Only what the list below names |
| Destructive | `#ff4d6d` (`DRAIN`) | The drain only [CODE] |

**The new accent, dawn rose, is reserved for:** the two suns of the lock, the rays of the jackpot, and the ring and sparks of a paid jackpot. It means "the two-ball game". No HUD text uses it.

**One color, two shapes** [USER]. D-40 asks for a color and a shape of their own. Lock and jackpot share the color, because they are the two ends of one thing and never wait at the saucer at the same time. Their shapes have nothing in common.

**Why rose.** A search over the color cube [MEAS] left three regions that are far from all seven lit lamp colors: this rose, a dull olive, and a dark green that reads as the orbits' own. Only the rose is bright. Coral, the more obvious dawn, fails: with deuteranopia `#ff8c69` is 1 from the green of the orbits. Distances are ΔE2000; the four numbers are normal vision, protanopia, deuteranopia, tritanopia.

- Nearest lit lamp: 23, 18, 15, 20. Contrast on `#151f43`: 5.8.
- Nearest table part: 9, 6, 7, 5 (bumper cap and drain line, ball edge, bumper cap, target front). Shape and place separate these: bumpers are large discs, the drain is a thin line, targets are on the wall.
- With red-green blindness the rays look nearly white and the suns gray-blue. They were still told from the ball, the diamond and the arrows by shape, at 1440 x 900 and 812 x 375 [MEAS].

`DAWN_LIT` is the only new palette constant. There is no unlit color: see "Lit or not there".

## Lamp Contract

Three new lamps, so `LAMP_COUNT` goes from 19 to 22: left sun, right sun, jackpot rays. Everything else is a new use of a lamp that exists. No table element is added.

### Shapes

Placed from the resolved saucer, whose center is (1.45, 4.60) m [CODE]. Without a saucer there are none.

| Lamp | Shape | Place (m) | Size at 1440 x 900 / 812 x 375 |
|---|---|---|---|
| Lock: two suns, left and right | A half disc, flat side down, radius 0.09. Under it two bars, 0.16 and 0.10 wide, 0.022 high, with gaps of 0.020: a sun over water | Centers 0.285 left and right of the cup's center and 0.62 above it: (1.165, 3.98), (1.735, 3.98). The flat side lies 0.004 below that center | 23 x 22 px / 10 x 10 px |
| Jackpot: six rays around the cup | Round-capped lines from 0.33 to 0.45 from the cup's center, 0.05 wide, at 30, 90, 150, 210, 270 and 330 degrees from straight up. A white core 0.018 wide at alpha 0.8 | Around the cup | 122 px across / 54 px across |

- **Glow.** Suns: the usual halo, radius 0.15. Rays: no halo sprite, because one large enough would lie over the ring, the diamond and the hole. Instead two wider strokes are baked under them: 0.15 wide at alpha 0.14, 0.10 wide at 0.22.
- **No hot-spot** on either. A white dot on a round shape looks like the glint of a ball.
- **Baked.** Both are pictures made on resize, like the goal diamonds. A lamp of several pieces needs a mark where each piece begins. `toLens()` in `save-post.test.ts` has to respect it: today it measures along lines that are not there and fails by 0.006 m [MEAS].
- **Lit or not there.** Like the goal lamps, a dark sun or ray is not drawn at all, not even a lens. The user said of six dark diamonds: "they crowd the table a bit indeed".
- **Clearances (computed, m).** Suns: to the rays 0.12, to the diamond more; their halo ends 0.06 before any other lens, 0.06 before the flash of the lower bumper. Rays: to the diamond 0.09, and their glow ends 0.04 before it; to the largest glow of the cup's ring 0.005; to a raised bat 0.20. Nothing solid within 0.43.

Two shapes were tried and dropped [MEAS]: a half disc on one wide bar looked like an alarm light, and rays without the white core were as red as the drain.

### What shows at the saucer

**One invitation at a time: locked ball, lock, jackpot, then mission.** Lock before mission, and no mission during multiball, come from D-07; the place of the jackpot is [SPEC]. The white diamond blinks only when the next catch would start a mission. The lamps of a running mission's goal elsewhere on the table are not touched by any of this.

"Steady" is level 1. A blink is 60 steps, half on, half off (2 Hz), starting with "on" [CODE].

| Situation | Cup ring (blue) | White diamond | Suns | Rays | Orbit arrows (green) |
|---|---|---|---|---|---|
| No lock progress | steady [CODE] | blinks if a mission can start [CODE] | none | none | as today |
| **One of two done** [USER D-01, D-02]: one fallen target for the first lock of a game, one bank for a later one | steady | as above | left steady, right at 0.25, no blink | none | as today |
| **Lock lit**, mission running or not [CTX D-07] | steady | none | both blink together | none | as today |
| **Ball locked**, second ball waits or flies up the chute | 0.3, no climb and no warning | none | both steady | none | as today |
| **Double Dawn begins**, first ball still in the cup for 60 steps | climbs from 0.3 to 1 [CODE] | none | their turn in the sunrise, then gone | steady from this step on | their turn in the sunrise |
| **Multiball, jackpot lit** | steady | none | none | steady | as today |
| **Jackpot paid**, ball held 120 steps | 0.3, then climbs [CODE] | none | none | steady for 60 more steps, then fade, unless the other ball relights them | blink from this step on until an orbit relights the jackpot |
| **Multiball, jackpot unlit** | steady, because a catch still pays | none | none | none | **both blink** |
| **Last chance** [USER D-23] | steady, or as for any held ball | none | as the lock's progress says | blink | as today |
| Last chance paid or over | as for any catch | blinks again if a mission can start; after a paid one only when the rays have faded, 75 steps later | as progress | as "paid", or fade at once | as today |
| Tilt [USER D-27] | only while a ball is held [CODE] | none | progress and an unused lit lock stay, steady; a **used** lock fades out | fade out | dark [CODE] |
| Tally | dark [CODE] | none, but for a lap that still runs [CODE] | progress and lit lock, steady | none | dark [CODE] |
| Attract | the lap of today, without the new lamps | none | none | none | the lap |

- **Lock lit blinks, jackpot lit is steady.** A blinking sun means "shoot this", as with every goal. A blinking ray means "running out", as with the save ring and the bolt, because D-23 gives the blink to the last chance.
- **Relighting has no lamp of its own.** Both green arrows blink: an orbit pays now, and it brings the jackpot back. They blink whether or not a bat has touched the ball, and in the dark half they are dark even if one has. While a mission's goal blinks, they use its blink clock, so that arrow and diamond in one lane never flash in turn. If its lit half has begun already, they wait for the next one, half a second at most (R1-IN-07). The arrow of the lane that was just paid stays on for 60 steps [CODE].
- The lit lock shows from the first step of the next ball, "on" first.
- The skill chevrons stay dark for the second ball and for a saved ball [CTX D-09], but for their turn in the sunrise. Today only `serveBall()` arms the skill shot and `reServe()` disarms it [CODE]; the new feed path must not arm it.
- "One of two" needs no second meaning: one sun is up, the other is a shadow. For the first lock of a game the two suns stand for two fallen targets, for a later one for two banks [USER D-01].
- During the 3 s of the last chance the blink goes on while the ball is held, although the time stands still [USER D-23].

### Save lamp [CTX D-10, D-12], [USER D-13]

| When | Violet ring |
|---|---|
| From the lock until the second ball leaves the chute | Steady. That is what it does today for a ball that waits in the chute |
| Steps 0 to 959 after it left | Steady |
| Steps 960 to 1199 (the last 2 s, `BALL_SAVE_BLINK_STEPS` [CODE]) | Blinks |
| From step 1200 (10 s) | Dark, although a drain is still saved up to step 1439. Nothing shows this grace: no lamp, no text, no sound |
| Tilt | Dark at once |

The post never rises in multiball [USER D-14], so there is no post flourish and there are no save sparks.

### The sunrise: start of Double Dawn

It begins on the step on which the second ball leaves the chute. **Two suns rise, one after the other**: light climbs the left side of the table, then the right side, and both meet over the middle top lane. It is slower and softer than a flash. No shake, no flash, no particles.

| Step | Left | Right |
|---|---|---|
| 0, 10, 20, 30, 40 | inlane 500, left sun, orbit arrow 740, chevron 400, rollover 400 | |
| 48, 58, 68, 78, 88 | | inlane 501, right sun, orbit arrow 741, chevron 402, rollover 402 |
| 98 | chevron 401 and rollover 401 | |

- Each lamp is on for 18 steps and then fades in the usual 15. All is dark by step 131 (1.1 s). At most three are at full light at a time.
- Like the lap of Phase 10 it only adds light: a lamp shows the brighter of the two.
- The second sun rises with the second swell of the sound, 0.4 s in.
- A tilt or game over ends it on that step, with the usual fade. A lap after a completed mission runs beside it. The two orbit arrows have no turn in a lap that comes to them in the first 188 steps of Double Dawn, up to a second after 741's turn in the sunrise. With the climb and the blink of an unlit jackpot they would come on four times in a second (R1-IN-07).
- The lap of Phase 10 keeps its 19 lamps and 120 steps, but for the arrows as said above. The new lamps have no turn in it. Its last lamp is the white diamond, also in multiball; the blink that follows comes only if a mission can start.
- **Reduced motion:** no climb. Both suns are steady for 120 steps, then fade.

### Payoff of a jackpot

- The rays stay lit for 60 steps and fade.
- One ring in `DAWN_LIT` around the cup, from 0.30 to 0.60 m in 24 steps, with the width and alpha of every ring [CODE]. It comes with the blue ring of the catch.
- 12 sparks in `DAWN_LIT`, two from the outer end of each ray (0.47 m from the center) straight outward, within 20 degrees, with speed and life of the sling's sparks (1.2 to 2.4 m/s, 0.20 to 0.32 s).
- No shake beyond the small one of every catch [CODE]. No flash.
- Every jackpot looks the same. That each is worth more is said by the text, and by the sound, which rises.

### Two balls, and nothing that looks like one

- The two balls look alike. Which is which does not matter to the player.
- Only balls are smooth white discs with a dark outline. The new lamps are striped half discs and short lines, the new particles a ring and streaks. All lamps lie under the balls.
- No spark of a jackpot starts over the cup, or it would cover the held ball (seen in the first version) [MEAS].
- When one ball drains, the one that stays must not jump or stand still for a frame. This needs the drawing by ball id [CTX D-31].
- A ball that meets an occupied cup is not caught [CTX D-30]: no ring, no catch sound, only the click of two balls.

## Motion Contract

| Motion | Steps | Normal | Reduced motion |
|---|---|---|---|
| Blink of suns, arrows, rays | 60 | Half on, half off | Same: a change of light, not movement |
| Sunrise | 131 | Two climbs | Both suns steady for 120 |
| Rays after a jackpot | 60, then fade | Steady | Same |
| Ring and sparks of a jackpot | 24, up to 38 | Grow and fly | Same [CODE] |
| Climb of the cup's ring | 60 | [CODE] | [CODE] |
| Plunger of a ball that starts by itself | 12, then 24 | Pull, snap, settling | Same, like the player's own pull [CODE] |

Points, times, messages and sounds are the same with reduced motion. Everything stops with the simulation on a hidden tab. No blink is faster than 2 Hz, and lap, sunrise and blinks together turn no lamp on more than three times in a second (WCAG 2.3.1, R1-IN-07). The light of a bat touch on the orbit arrows is not in that count: with it an arrow can come on four times, seen in 2 of 211 seeded games (11-REVIEW IN-01, Phase 12).

## HUD Contract

### Mission line

The first cell always says what to shoot, in lantern white, and is never empty while playing.

| Situation | Without a mission | With a mission |
|---|---|---|
| Before the lock, lock lit, last chance | `SHOOT THE SAUCER` | name, count, time [CODE] |
| Ball locked | `LAUNCH THE BALL` | name, count, **frozen time** |
| Multiball, jackpot lit | `SHOOT THE SAUCER` | the same, frozen time |
| Multiball, jackpot unlit | `SHOOT AN ORBIT` | the same, frozen time |
| Tilt, tally | empty [CODE] | empty [CODE] |

**The frozen time** [CTX D-25], [USER D-26]:
- From the step of the lock until multiball is over, the time is drawn in `--text-muted` (`#8892b0`, contrast 6.3 on the panel) at weight 400, through `data-frozen="true"` on `#hud-mission-time`. `data-low` is not set then: a clock that stands is not urgent.
- **It jumps up at the lock, not at the end** [USER]. With less than 10 s left, or in the grace, it reads `10s` from the step of the lock on. This is the time the mission will go on with. Otherwise a `0s` would stand there for the whole multiball.
- When multiball is over it is bright again and runs, also during the last chance. Its last 5 s tick as always. No tick while it is frozen and none at the jump.
- Count and completion work as in play. Hits still count.

### Around it

- **Rank line:** no change. The ball number stays the same with two balls [CTX D-08].
- **Hint in bar and column:** not shown from the lock until multiball is over, and never for a ball that starts by itself. A saved ball lies on the plunger for a moment and starts by itself [USER D-15], so `Hold Space to launch` would be wrong. Today's rule would show it after 12 steps of rest. The same goes for a ball in play that falls back into the chute during multiball [USER D-43]: no hint, no text, no charge meter, and `launch` at strength 1 when it starts. The plunger does move (next line).
- **Plunger of a ball that starts by itself** [USER, play session 1]: it pulls back, snaps forward, and the ball leaves with the snap. The user had seen that "if two balls get stuck on top of each other in the start sling, the first shoots out first before the sling is released", and chose "Show the plunger". It holds for every such ball. When a ball starts does not change (12 steps of rest, the upper one of two first).
  - From the 4th step of rest it comes all the way back in 5 steps and waits there. On the step of the start it is at its place, goes up to 0.12 m into the chute behind the ball, and settles by step 24. It never passes the ball and never enters one that still lies there.
  - If the rest is broken off, or a tilt takes the ball, it goes back in 8 steps without a snap.
  - A pull that the player holds meanwhile does not keep it back: it snaps, and shows the player's pull again while it settles.
- **Charge meter:** the relaunch does not draw it. Only the player's own pull does. The plunger is drawn apart from it.
- **Bonus panel:** never with a ball in play [CTX D-29]. No new row.
- Layouts, panel sizes and the reserve of 23 characters stay.

### What the player sees after a tilt with a locked ball [USER D-27], [CTX D-28]

1. On the step of the tilt: `TILT`, buzzer and shake as today, also when no ball is left on that step and `TILT · NO BONUS` comes at once. The suns fade out. The mission line is empty.
2. The cup warns from this step on, as always: ring and rising tone for 60 steps, then the pop. No points and no text for it.
3. `TILT` stays until every ball is gone. No ball is fed.
4. A ball that is taken off the table where it lies shows the ring and the soft tone of a ball given up [CODE].
5. Then `TILT · NO BONUS` as today. On the next ball the suns show the progress that was there before. The lost lock needs two banks again.

## Sound Contract

Eight new cues, 41 in all. Numbers are starting points to tune by ear. Peak is the value in the recipe; "rendered" is the highest sample of the cue alone [MEAS]. For comparison: `rankUp` 0.43, `bumper` 0.78, `drain` 1.03.

| Cue | When | Recipe direction | Length | Peak (rendered) | Cap | Priority |
|---|---|---|---|---|---|---|
| `lockLit` | The lock lights. From a cleared bank it takes the place of `bankClear` on that step. From the second fallen target of a game [USER D-01] it sounds together with the target's own hit. When both targets fell to one shot, it takes the place of `sweep` too; the points and the count of the sweep stay | The four notes of `bankClear`, then two soft sines, 294 Hz at 0.30 s and 587 Hz at 0.50 s | 1.17 s | 0.50 (0.44) | 1 | **high** |
| `ballLocked` | The catch that locks, with `saucerCatch` | Two triangle notes that settle, 294 Hz at 0.08 s and 220 Hz at 0.22 s, over a soft 110 Hz sine | 0.77 s | 0.28 (0.39) | 1 | middle |
| `doubleDawn` | The second ball leaves the chute | Two swells, not a fanfare. Sawtooths behind a low-pass that opens from 300 to 2400 Hz: 196 and 294 Hz, then from 0.40 s on 294, 392 and 587 Hz | 1.70 s | 0.50 (0.39) | 1 | **high** |
| `jackpot` | A jackpot is paid | Brass of the fanfares, quick: 523, 659, 784 Hz, 0.08 s apart, then 1047 Hz ringing over 523 Hz with a bell at 2093 Hz | 1.09 s | 0.60 (0.50) | 1 | **high** |
| `jackpotUp` | The same, with the promotion [CTX D-21] | The same four notes, then 1319 Hz at 0.48 s ringing over 659 Hz | 1.33 s | 0.48 (0.40) | 1 | **high** |
| `jackpotLit` | An orbit relights the jackpot. Takes the place of `orbit` on that step | Two triangle notes, 784 and 1175 Hz, 0.10 s apart, over a soft 392 Hz | 0.50 s | 0.34 (0.44) | 1 | middle |
| `multiballEnd` | One of two balls is lost after the grace | Two soft sines that sink, 392 then 294 Hz. No growl, no noise | 0.74 s | 0.30 (0.31) | 1 | middle |
| `ballClack` | The two balls hit each other | A dry click: sine 2100 to 1700 Hz with a little 3400 Hz | 0.03 s | 0.35 (0.40), by strength | 2 | low |

Envelopes (attack, hold, decay in s; level in dB):
- `lockLit` sines: 0.12, 0.25, 0.40 at -7 and 0.12, 0.15, 0.40 at -9.
- `ballLocked`: 0.004, 0.04, 0.12; 0.004, 0.12, 0.40; sine 0.02, 0.35, 0.40 at -8.
- `doubleDawn`: first swell 0.20, 0.25, 0.50 at -8 and -10; second 0.20, 0.45, 0.65 at -8, -8, -10.
- `jackpot`: short notes 0.004, 0.04, 0.09 at -2; ringing 0.004, 0.25, 0.60 at -3; low note 0.004, 0.20, 0.50 at -10; bell 0.002, 0, 0.70 at -10.
- `jackpotUp`: short notes the same, 1047 Hz 0.004, 0.12, 0.14 at -2; ringing 0.004, 0.30, 0.55 at -3; low note the same at -9; bell at 2637 Hz, -12.
- `jackpotLit`: 0.004, 0.03, 0.12; 0.004, 0.06, 0.34; sine 0.02, 0.15, 0.30 at -10.
- `multiballEnd`: 0.02, 0.08, 0.25; 0.02, 0.12, 0.40 at 0.20 s.
- `ballClack`: 0.001, 0, 0.03; 0.001, 0, 0.015 at -8.

**Rules**
- **Each jackpot of a multiball sounds higher.** The nth one has strength (n - 1) / 5, up to 1, and `maxSemitones` 5: one semitone more each time, up to five. The level stays the same. A new multiball starts low again.
- **One jackpot, one fanfare.** The step pushes `jackpot` or `jackpotUp`, never both. A promotion is heard once: a mission that is completed on the step of a jackpot that promotes is `missionDone`, never `rankUp`. Beside a later jackpot, which promotes nobody, a mission that promotes keeps its `rankUp`.
- **Never cut off by bumpers** [CTX D-37]. The pool stops the least important voice first [CODE]. Of its 16 voices all high caps together take 12 (8 today, 4 new), so there is always a lower one to give way. Two jackpots are at least 1 s apart, because the first ball is held that long: at worst a new one cuts the last tenth of the old one.
- **The quiet time of a fanfare** (`FANFARE_QUIET_STEPS`, 160 [CODE]) also follows a jackpot. In it `bankClear`, `lockLit`, `sweep`, `orbit` and `skillShot` are left out; their points, lamps and texts stay.
- **Always heard, also in it:** `jackpot`, `jackpotUp`, `jackpotLit`, `doubleDawn`, `ballLocked`, `missionDone`, `rankUp`, `multiballEnd`, and all that Phase 10 names. When both balls earn a fanfare at once, both are heard. The first jackpot of a multiball shares the notes 523, 659 and 784 Hz with them.
- **`ballClack`** [USER] only for a hit that changes a ball's speed by at least 1 m/s, and at most once in 12 steps, or two balls that lie together would rattle. Strength as for a bumper. A hit on the ball in the cup clicks too. No spark, flash or shake.
- Lighting progress "one of two" keeps `bankClear`, or for the first lock the sound of the target. The end of the last chance and the end of the save are silent.
- **The kick that frees two wedged balls is silent** (11-11), and so nothing tells why a ball jumps. It comes once and rarely, when nobody touches the keys for 2 s. The user was asked in session 2 and did not comment, so it stays.

### When a ball drains

| Event | Sound | Flash of the drain line | Shake | Text |
|---|---|---|---|---|
| Saved in multiball, one or both in a step | `ballSave`, once per step. No `drain` | 0.4 | none | `BALL SAVED` |
| The saved ball starts | `launch` at strength 1 | | | |
| One of two is lost [CTX D-22] | `multiballEnd` | 0.4 | none | `JACKPOT · LAST CHANCE` or `BACK TO ONE BALL` |
| The last ball, or both in one step | `drain`, once | 1 | as today, once | the tally |
| After a tilt, not the last ball | none | 0.4 | none | `TILT` |
| After a tilt, the last ball | `drain` | 1 | as today | `TILT · NO BONUS` |
| On the very step of the tilt, the last ball or both (R1-WR-01) | the buzzer, then `drain` | 1 | that of the tilt and that of the drain | `TILT · NO BONUS` |

## Copywriting Contract

All fixed texts. Numbers go through `formatScore`, text through `textContent` [CODE].

| Element | Copy | Length |
|---------|------|---|
| Primary CTA | `BALL LOCKED · LAUNCH`. The start prompts stay [CODE] | 20 |
| Empty state | A mission line without a mission: `SHOOT THE SAUCER`, `SHOOT AN ORBIT`, `LAUNCH THE BALL` | 16, 14, 15 |
| Error state | None new. Nothing loads and nothing is stored in this phase | |
| Destructive confirmation | None. No destructive player action | |
| Lock progress, a later lock | `LOCK NEEDS 1 MORE BANK` | 22 |
| Lock progress, the first lock [USER D-01] | `LOCK: 1 MORE TARGET` | 19 |
| Lock lit | `LOCK LIT AT THE SAUCER` | 22 |
| Multiball | `DOUBLE DAWN MULTIBALL` | 21 |
| Jackpot paid | `JACKPOT 40,000`, up to `JACKPOT 1,000,000` | 14 to 17 |
| Jackpot lit | `JACKPOT LIT 60,000`, up to `JACKPOT LIT 1,000,000`. The number is what the next one pays | 18 to 21 |
| Last chance | `JACKPOT · LAST CHANCE` | 21 |
| Multiball over | `BACK TO ONE BALL` | 16 |

- `DOUBLE DAWN` alone explains nothing to a new player, so `MULTIBALL` stands beside it.
- `BACK TO ONE BALL` and not "lost" or "over": it costs nothing [CTX D-22].
- The jackpot message names only the jackpot, not the 2,500 of the catch [USER D-20].

### Status line, highest first (replaces the table of Phase 10)

New texts are bold. "Turn" is the ball of the game, until its last ball on the table is gone.

| Rank | Message | How long | Phase 10 |
|---|---|---|---|
| 1 | `TILT`, then `TILT · NO BONUS` | [CODE] | 1 |
| 2 | `NEW HIGH SCORE` | 360 steps after the game [CODE] | 2 |
| 3 | `WARNING` [USER D-38] | 120 steps [CODE] | 11 |
| 4 | **`BALL LOCKED · LAUNCH`** | From the step of the lock until the second ball has left the chute, however long that takes, also after a weak plunge | |
| 5 | Start message of a mission | 180 steps [CODE] | 3 |
| 6 | **`JACKPOT · LAST CHANCE`** | The whole last chance: 360 steps, longer while the ball is held | |
| 7 | **`JACKPOT n`** | 180 steps from the catch | |
| 8 | **`DOUBLE DAWN MULTIBALL`** | 180 steps from the start | |
| 9 | `MISSION DONE n` | 180 steps [CODE] | 4 |
| 10 | `RANK UP X` | The 180 steps after `MISSION DONE n` or after `JACKPOT n`, whichever promoted last | 5 |
| 11 | `BONUS n` | The tally [CODE] | 6 |
| 12 | `BALL SAVED` / `SKILL SHOT n`, the newer one | 180 steps [CODE] | 7 |
| 13 | **`JACKPOT LIT n`** | While it is lit: 180 steps after an orbit relit it, and the 180 steps after `DOUBLE DAWN MULTIBALL` | |
| 14 | **`LOCK LIT AT THE SAUCER`** / **`LOCK: 1 MORE TARGET`** / **`LOCK NEEDS 1 MORE BANK`** | 360 steps from the target or bank that counted, or until the lock is used | |
| 15 | `TIME UP` | 180 steps [CODE] | 8 |
| 16 | `BANK CLEARED n`, then `SWEEP n`, then `ORBIT n` | 180 steps [CODE] | 9 |
| 17 | **`BACK TO ONE BALL`** | 180 steps | |
| 18 | Attract and game-over prompts | [CODE] | 10 |
| 19 | empty, and then the hint | [CODE], with the change above | 12 |

- **The rule behind the order:** what stops the game, what the player must do now (3 to 6), what just began or happened (7 to 12), what comes next (13 and 14), the rest. A paid jackpot stands over the start text and a saved ball over `JACKPOT LIT`, so that both can be read in the first seconds of multiball.
- **Rank 4 is readable for as long as the ball waits** [CTX D-39]. Only a tilt ends it, and a warning covers it for 1 s. Then the mission line still says `LAUNCH THE BALL`, unless a mission runs.
- **Covered messages:** as before, a message shows again for what is left of its time, or not at all. No queue [USER D-38].
- **What this costs** [USER]. `BANK CLEARED 12,000` now shows only when the bank does nothing for the lock (in multiball, or with the lock already lit, and then only once the lock's text is over): the lock's text is about the same moment and tells more. A `MISSION DONE` or `RANK UP` from just before the lock can run out behind `BALL LOCKED`. The rank line and the fanfare have told it.
- The lock's text lasts 360 steps, so that it still shows 180 steps when the same hit completes Clear the Shutters. If that also promotes, it never shows; the suns and `lockLit` or the fanfare are left.
- **Ends.** 4, 6, 8, 13, 14 and 17 end with the turn and at a tilt. `JACKPOT n` and its `RANK UP` go on into the tally and the next ball like `MISSION DONE`, and end at a tilt and at game over.
- **Screen readers:** the status line stays the only live region besides the mute announcer. It gets all new messages. The mission line, with its frozen time, is never announced.

## Frame Cost

Pixel ratio 2 is already over the limit for 144 Hz: 99th percentile 8.04 ms against 6.9 ms [CTX D-36]. So this phase first saves, then spends.

Measured with `shots.mjs --pairs` in the scratch copy [MEAS]: 1440 x 900, ten pairs of runs, median of the paired differences against `together`, the busiest scene of Phase 9. The computer was not quiet (load 15 to 83 % at the start of a comparison), as in Phase 10. The two net rows are runs of their own, not sums of the rows above. The sums are less good: -0.38 and -0.26 ms for the paid jackpot, -0.10 and +0.01 ms for the sunrise. So acceptance 28 can be tight for the sunrise at ratio 2.

| Change | Ratio 1 | Ratio 2 |
|---|---|---|
| Control: `together` with itself | -0.01 ms | 0.02 ms |
| **Saving: bake the save ring and the ring of the cup** | **-0.49** (two more runs: -0.42, -0.59) | **-0.59** (-0.70, -0.53) |
| Jackpot rays | +0.06 | +0.16 |
| Rays, ring and 12 sparks of a paid jackpot, freshly thrown | +0.11 | +0.33 |
| Two suns | +0.04 | +0.09 |
| Sunrise at its fullest: rays and three more lamps | +0.39 | +0.60 |
| **Net: paid jackpot, with the two rings baked** | **-0.27** | **-0.20** |
| **Net: sunrise at its fullest, with the two rings baked** | **-0.16** | **-0.31** |

- **The saving is part of this contract.** With it a frame of multiball costs less than a comparable one today. Without it the sunrise alone would pass the 0.5 ms that Phase 10 allowed at ratio 2. Both rings are closed strokes of 48 points, the dearest mark of a lamp (`10 look/LOOK.md`). Baked like the diamonds, all 22 lamps lit give the same picture byte for byte at all three sizes [MEAS].
- **Cheap by design:** the rays are one picture and no halo; the suns are one picture and one small halo each; the suns, the rays and the diamond are hardly ever lit together; arrows, chevrons and rollovers of the sunrise exist already. A jackpot throws 12 sparks and one ring, about one bumper hit. The second ball costs one gradient disc with two outlines and a shadow; `together` already holds two balls. `ballClack` draws nothing.
- **Not bought:** no trail behind the balls, no glow on them, no full-table flash, no larger particle pool. When the 160 slots are full, the oldest particle goes [CODE].
- The 99th percentile has to be measured again on a quiet computer. If it stays over 6.9 ms, the user decides [CTX D-36].

## Acceptance

Each line is yes or no. **P** = picture, **T** = test, **F** = frame measurement. Windows, fonts and "worst case" as in `10-UI-SPEC.md`.

**Lamps**
1. **T** 22 lamps. In every row of "What shows at the saucer" exactly the named lamps have the named state. The diamond never blinks with a lit lock, a locked ball, in multiball or in the last chance.
2. **T** Every blink has 2 Hz and starts with "on". The one exception: with a mission running the arrows blink in step with its goal lamps, from the next lit half on.
3. **T** One of two, a fallen target for the first lock of a game and a bank for a later one: left sun 1, right sun 0.25, also after a drain, in the tally and on the next ball. A new game shows none.
4. **T** The save ring is steady from the lock to step 959 after the start, blinks to 1199, and is dark from 1200 on, while a drain at 1439 is still saved.
5. **T** The sunrise lights its 12 lamps in the order and on the steps given, and is dark by step 131. A tilt ends it. With reduced motion only the suns are on, for 120 steps. The lap of Phase 10 is unchanged, but for the arrows in the first 188 steps.
6. **T** Rays stay for 60 steps after a jackpot. In the last chance they blink for 360 steps not counting a hold, then go out.
7. **T** No glow of a new lamp reaches another lens, a bat, a sling or a bumper's flash. At level 0 a new lamp draws nothing, and the static layer is the same with and without them.
8. **T** `DAWN_LIT` equals no other palette value, has a contrast of at least 5 on `#151f43`, and is used by the three lamps and the two jackpot particles only.
9. **P** At 1440x900, 812x375 and 345x700: suns and rays cannot be mistaken for a ball beside them, and "one of two" can be told from "lit".
10. **P** The same in simulated protanopia, deuteranopia and tritanopia, by shape.
11. **P** A paid jackpot does not cover the ball in the cup.
12. **T** After one of two balls drains, the ball that is left is drawn between its own last two places in every frame.

**HUD**
13. **T** (browser script) All windows, every new state, worst case, Consolas and Courier New: no text passes its panel, touches another or moves panel or canvas.
14. **T** Each pair of messages follows the ranking. All have at most 23 characters. The comment at `StatusCode`, this table and the test of the order agree.
15. **T** `WARNING` shows over every message but `TILT` and `NEW HIGH SCORE`, for 120 steps, and the covered one comes back for the rest of its time.
16. **T** `BALL LOCKED · LAUNCH` shows on every step from the lock to the start but under `WARNING`, also for a ball that waits 60 s and after a weak plunge.
17. **T** The mission line has the texts of its table. `data-frozen` is set exactly from the lock to the end of multiball, never together with `data-low`. A mission locked at 3 s, or in the grace, reads `10s` from the lock on and goes on from 10 s.
18. **T** The hint is not shown from the lock to the end of multiball, and never for a saved ball at rest on the plunger, also when multiball ended while that ball waited. The plunger is all the way back in the last frame before such a ball starts, and at its place or beyond in the frame in which the ball leaves. The meter stays empty.
19. **T** After a tilt with a locked ball: `TILT` until the last ball is gone, then `TILT · NO BONUS`. Nothing else shows.

**Sound**
20. **T** 41 cue kinds, 41 recipes, all different, each with a priority. All high caps together are 12.
21. **T** With both balls in the bumpers and a full pool, `jackpot` and `jackpotUp` play to their end.
22. **T** A jackpot that promotes pushes one `jackpotUp` and none of `jackpot`, `rankUp`. In the next 160 steps no `bankClear`, `lockLit`, `sweep`, `orbit` or `skillShot`. An orbit that relights pushes `jackpotLit` and no `orbit`.
23. **T** Every row of "When a ball drains" pushes exactly its sounds, flash and shake. Two balls drained in one step push one `ballSave` or one `drain`.
24. **T** `ballClack` comes at most once in 12 steps and not below 1 m/s.
25. **T** No `missionTick` while the time is frozen or when it jumps to 10.

**Frame**
26. **T** The live frame with rays, suns, sunrise and a paid jackpot creates no gradient, sets no `shadowBlur` or `filter`, allocates nothing and ends at alpha 1 and "source-over".
27. **T** Baking the two rings changes no pixel with all lamps lit.
28. **F** In one page, `together` as today, with both rings stroked, against (a) `together` with the paid jackpot and (b) with the sunrise at its fullest, both with baked rings: the median of ten paired differences is at most 0 ms at pixel ratio 1 and 2. The busiest moment itself is measured as D-36 says.

**Only the user can judge** (play sessions, own words [CTX D-41])
- Whether Double Dawn feels like two sunrises and not like an alarm, by eye and ear.
- Whether it is clear without explanation that the targets light the lock, that the second ball has to be launched, and that an orbit brings the jackpot back.
- Whether losing one of two balls feels light enough.
- Whether the eight sounds fit, above all the click of two balls and the rising jackpots.
- Whether both balls can be followed among the lamps.

## UI Considerations

Applicable state considerations resolved: 10 covered, 5 backstop, 0 unresolved. The probe was run on 2026-12-26 over eight surfaces (status line, mission line, suns, rays, save ring, launch prompt, sunrise, balls). Its word cues did not recognize the lamps and the prompt, so those four were sorted by hand. Each applicable point falls under a row below.

| Category | Element(s) | Status | Resolution / Reason |
|----------|------------|--------|---------------------|
| empty | Mission line | ✅ covered | While playing it always names a shot or the launch |
| empty, partial | Lock lamp | ✅ covered | No progress draws nothing. One of two shows one sun and a shadow |
| zero-one-many | Balls on the table | ✅ covered | One ball: as in Phase 10. Two: jackpot texts. None: tally. The last of two decides the turn |
| error, partial | Launch prompt | ✅ covered | After a weak plunge it stays and the ball can be launched again. `WARNING` covers it for 1 s, only a tilt ends it |
| loading | Suns, rays, HUD | ✅ covered | Nothing loads. Pictures are baked on resize, lines have their final height |
| error | Blocked storage | ✅ covered | Nothing new is stored. The rank of a first jackpot follows Phase 10 |
| populated | Status line | ✅ covered | One message at a time by the ranking |
| overflow, long-text | Status line, mission line | ✅ covered | 432 pages without a problem. The longest new text has 22 characters, 23 are reserved |
| overflow | Jackpot value | ✅ covered | `JACKPOT LIT 1,000,000` fits. The 49th jackpot of one multiball would pay that |
| missing element, rules off | Lamps, texts, sounds | ✅ covered | Without a saucer, or with the switch of D-33 off, nothing of this phase shows or sounds |
| state map | Lamps at the saucer | 🧪 backstop | { statement: "The lamps at the saucer follow the table for every combination of mission, lock, multiball, jackpot, tilt and tally", verification: backstop } |
| reduced motion | Sunrise | 🧪 backstop | { statement: "With reduced motion no light travels at the start of Double Dawn, and points and times are the same", verification: backstop } |
| blink load | Rays, arrows, goal lamps, save ring | 🧪 backstop | { statement: "Lamps that blink at the same time in multiball do not feel restless", verification: backstop } |
| two moving objects | Balls, lamps, particles | 🧪 backstop | { statement: "Both balls can be followed at speed with all lamps of multiball lit", verification: backstop } |
| sound mix | Jackpot over bumpers | 🧪 backstop | { statement: "A jackpot is heard clearly while both balls are in the bumpers", verification: backstop } |

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| none | none | not applicable: Tool is none and no dependency is added |

## Notes for Others

- **Rules this contract assumes and 11-CONTEXT.md does not state.** The planner should confirm them:
  1. A catch that collects the last-chance jackpot starts no mission. The message names only the jackpot and the hold is 1 s, but a mission start needs its own text and 1.5 s.
  2. A bank cleared while the lock is already lit pays its points and counts for nothing.
  3. A saved ball that waits for the chute counts as a ball of the multiball. It is over only when one ball is left in all.
  4. After a tilt the warning of a locked ball begins on the step of the tilt.
- **Phase 10 UI review.** E-1 is closed by the new ranking. V-1 (the mission line stands out little from the rank line) and V-2 (table parts show through the bonus panel) are both still open in `index.html`. The review calls them minor, and this contract leaves them alone.
- **Tests that change on purpose:** the order of the status line, the count of lamps, the order of the lap (19 of 22 lamps), `toLens()`, the count of cues and the sum of high caps.
- **Phase 12.** Rays, suns, `jackpot` and the frozen time can serve First Light. The rays stand at the saucer only; jackpots on other shots need a mark of their own.

## Sources

| Source | Used for |
|--------|----------|
| `11-CONTEXT.md` | D-02, D-03, D-07 to D-16, D-18 to D-33, D-35 to D-41 |
| `10-UI-SPEC.md`, `10-UI-REVIEW.md`, `10 look/LOOK.md`, `10-REVIEW-ROUND1.md` | The contract extended here, E-1, V-1, V-2, how frames are measured, places that assume one ball |
| `src/` at `fbcd1d5` | Lamp shapes, levels, blink, status chain, observer, recipes, voice pool, effects, geometry |
| Scratch copy, 2026-12-26 | All values marked [MEAS], colors, pictures, clearances, frame cost, peaks |
| User input | 2026-12-26: one color for lock and jackpot, the lock's text in place of `BANK CLEARED`, the click of two balls, `10s` from the lock on. All other decisions of the user are those of `11-CONTEXT.md` |

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: FLAG, accepted (12px and 6px, unchanged from Phase 10)
- [x] Dimension 6 Registry Safety: PASS
- [x] Dimension 7 Inventory Provenance: PASS

**Approval:** checker approved 2026-12-26. Changed afterwards, without a second check: ranks 7 and 8 and ranks 12 and 13 of the status line swapped, the line about the skill chevrons, the note on the net rows, one row under UI Considerations, and the tags of the four answers.
