---
phase: "9"
slug: "new-targets"
status: approved
reviewed_at: 2026-12-24
shadcn_initialized: false
preset: none
created: "2026-12-24"
---

# Phase 9 — UI Design Contract

> Look, motion, sound and text of the drop bank, spinner, orbits and saucer, plus the fixes UI-01 to UI-05. Written by gsd-ui-researcher, verified by gsd-ui-checker on 2026-12-24.
>
> **Extends `06-UI-SPEC.md`; replaces only what is named here.** Tokens live in `src/render/palette.ts` (canvas) and `:root` in `index.html` (HUD).
>
> **Tags.** **[CTX D-nn]**: decision in `09-CONTEXT.md`. **[RES]**: measured in `09-RESEARCH.md`. **[CODE]**: exists today. **[SPEC]**: Claude's default, not confirmed by the user. The run was automatic, so the user has confirmed nothing here. They judge the look at the second play session [CTX D-31]. A value with no tag is [SPEC].
>
> **How the look was checked.** Colors, shapes and places were drawn over the real renderer in a scratch copy and looked at in still pictures: canvas space of 900 x 1600, 500 x 900, 345 x 700, 345 x 375 and 812 x 375 CSS px, at pixel ratio 1. Contrast uses the background as rendered at 1440 x 900. Motion, sound, reduced motion and high-density screens were **not** tried.
>
> **Frame rules, unchanged [CODE].** In `draw()`: no `shadowBlur`, no `filter`, no gradient, closure, string or allocation; index loops only. Sprites are baked on resize. The canvas paints no text. No image, font or sound file. All times are fixed steps at 120 Hz, drawn at `alpha`.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (vanilla TypeScript, Canvas 2D; the shadcn gate does not apply) |
| Preset | not applicable |
| Component library | none. New lamps are rows in `buildLampShapes`; new moving parts are live passes in `TableRenderer` |
| Icon library | none. No new glyph |
| Font | `--mono: ui-monospace, Menlo, Consolas, monospace` [CODE] |

The Component Inventory section is omitted because Tool is none.

---

## Spacing Scale

**HUD (CSS px).** This phase adds no HUD element, margin or padding. The scale stays:

| Token | Value | Usage in this phase |
|-------|-------|---------------------|
| xs | 4px | Existing HUD lines only |
| sm | 8px | Existing bar gap only |
| md | 16px | Existing panel inset only |
| lg | 24px | Existing bonus overlay only |
| xl | 32px | Not used |
| 2xl | 48px | Not used |
| 3xl | 64px | Not used |

Exceptions: none new. The older 10px and 6px values stay where they are and are not reused.

**Playfield (meters).** At 1440 x 900 one meter is 128 CSS px. The ball (radius 0.10 m) is about 26 px across.

### Where everything stands

| Part | Id | Place and size (m) |
|---|---|---|
| Guide wall | 160 | Path (0, 1.8167), (0.07, 2.15), (0, 2.15) [CTX D-01] |
| Targets | 720, 721, 722 | `(0,a), (0.07,a+0.02), (0.07,a+0.18), (0,a+0.20)`, a = 2.18, 2.41, 2.64 [RES] |
| Spinner plate | 730 | Center (2.575, 1.60), 0.57 wide, 0.14 tall when flat to the player. Axle from x 2.22 to 2.93 at y 1.60 |
| Spinner lamp | lamp of 730 | Bolt, center (2.55, 1.83), 0.14 x 0.24, so y 1.71 to 1.95 |
| Orbit lines | 740, 741 | y 1.75 [RES]. **Not drawn** in the game, only in the debug view: nothing solid is there, and the lamps would lie on it |
| Orbit lamps | lamps of 740, 741 | Hooked arrows, centers (0.35, 2.17) and (2.55, 2.17), y 2.00 to 2.29 |
| Saucer | 750 | Center (1.45, 4.60), capture radius 0.08 [CTX D-13]. Hole 0.125, lamp ring from 0.14 to 0.17 |

The ids are the proposals of [RES]. Every drawing is placed from its resolved element, never from a copied number [CODE], so the saucer's look follows if play session 1 moves it.

### Clearances (computed)

Corrected in 09-20 from the values the tests compute out of the resolved table (`save-post.test.ts`). Four of the older numbers belonged to a cup at y 4.65, and the one for the slings was measured to a corner.

| Between | Distance (m) |
|---|---|
| Saucer glow at its largest (radius 0.30) and the bats, in any pose | 0.33 |
| Same glow and the save bar's glow below | 0.80 |
| Same glow and the lower bumper's flash above | 0.47 |
| Same glow and the slings, nearest side | 0.58 |
| Same glow and the inlane arrows' glow | 0.70 |
| Plate and bolt; bolt and right orbit arrow | 0.04; 0.05 |
| The bolt's glow and the right orbit arrow; that arrow's glow and the bolt | 0.013; 0.0025 |

- **Status and bonus.** The status line is in the HUD panel, never on the canvas. At 1440 x 900 the bonus overlay reaches down to about y 4.2, above the cup. In a very low window it can cover the cup, but it shows only while no ball is on the table.
- **Kept free for Phases 10 and 11.** Nothing is drawn in x 1.05 to 1.85, y 3.87 to 4.33 (inserts above the saucer) or x 0.14 to 0.24, y 2.24 to 2.80 (inserts in front of the bank). This keeps lenses and baked art out. Glows, sparks and glints may pass over it.

---

## Typography

No new text style, size or weight. Status messages use the existing status role.

| Role | Size | Weight | Line Height | Used in this phase |
|------|------|--------|-------------|--------------------|
| Label | 12px | 400 | 1.5 | No change [CODE] |
| Body | 16px | 400 | 1.5 | No change [CODE] |
| Status | 16px | 700, letter-spacing 0.12em, `--status` | 1.2 | The three new messages |
| Display | 32px | 700 | 1.2 | Score, no change [CODE] |

Three sizes (12, 16, 32) and two weights (400, 700).

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `#05061a` to `#0b0420` | Space background [CODE] |
| Secondary (30%) | `#4cc9f0` (`WALL`) | Cabinet and guide walls, **now including guide 160** |
| Accent (10%) | The part families below | Only what the list below names |
| Destructive | `#ff4d6d` (`DRAIN`) | The drain only. No new part, spark, lamp or message uses red [CTX D-21] |

Accent reserved for: standing target faces and their hit marks; the spinner plate and its axle; lit lamps and their glow, the lit saucer ring included; the ring of a catch; particles; the HUD status line. Slots, unlit lenses, the hole of the cup and the guide wall never use a lit color.

### New constants (`src/render/palette.ts`)

Contrast is against the background beside the part. "Nearest" is the closest color already on the table outside the part's own family, as a ΔE2000 distance.

| Constant | Hex | Meaning | Contrast | Nearest |
|---|---|---|---|---|
| `TARGET_FACE` | `#ff7a1f` | Target up: hit it. Also its sparks and glints | 7.1 | `SLING_RUBBER` 22 |
| `TARGET_BODY` | `#8a3a12` | Side of a standing target | 2.4 | `SKILL_UNLIT` 20 |
| `TARGET_SLOT` | `#02020a` | Dark slot | dark on purpose | |
| `TARGET_SLOT_RIM` | `#8a4a22` | Edge of the slot, always visible | 2.7 | `SKILL_UNLIT` 18 |
| `FLASH_TARGET` | `#ffd0b0` | Hit flash on the face | fleeting | |
| `SPINNER_PLATE` | `#b98563` | Copper plate and axle | 5.9 | `SLING_RUBBER` 24 |
| `SPINNER_COIL` | `#4a2f22` | Winding lines on the plate | 3.8 on the plate | `SKILL_UNLIT` 13 |
| `ORBIT_LIT` | `#35d05a` | An orbit pays now | 8.9 | `ROLLOVER_LIT` 18 |
| `ORBIT_UNLIT` | `#1c5a2a` | Unlit orbit arrow | 2.2 | `ROLLOVER_UNLIT` 8 |
| `SAUCER_LIT` | `#1f6bff` | Saucer: a catch pays, or the eject is coming | 3.5 | `CHUTE` 13 |
| `SAUCER_UNLIT` | `#203f8c` | Unlit saucer ring | 1.6 | `BUMPER_BODY` 14 |
| `SAUCER_HOLE` | `#02030c` | The hole | dark on purpose | |

- The spinner lamp uses the existing `INLANE_UNLIT` `#0e3b37` and `INLANE_LIT` `#2ec4b6`, the one shared meaning [CTX D-21].
- Two pairs are closer than the rest: unlit orbit and unlit rollover, saucer blue and chute lavender. Shape and place separate them (hooked arrow and bar, round cup and long wall).
- The five colors `#ff7a1f`, `#b98563`, `#35d05a`, `#1f6bff` and `#2ec4b6` are at least 15 apart from each other. Orchid (hue near 300 degrees) stays free for Phase 10 or 11.
- Changed: `SAVE_UNLIT` (UI-02). Removed: `POST_BODY` (UI-01).

**Debug view** (`debug-draw.ts`, stroke / fill): target `#ff6b1a` / `#6b2a0a`; spinner `#c08b6b` / `#c08b6b`; orbit `#52d17c` / `#52d17c`; saucer `#4f7dff` / `#16224f`. Spinner, orbit lines and saucer are dashed like sensors. A fallen target is dashed, a standing one solid.

---

## Canvas Visual Contract

**What the eye should find first:** the ball, then lit lamps and standing targets, then everything else.

**Live draw order:** lamps, flashes, **targets**, **spinner plate**, save flourish, bats, plunger, ball shadows, balls, particles. The ball is always above the new parts. Guide, slots, axle, cup and unlit lenses are baked into the static layer.

### 1. Guide wall

- Drawn as the cabinet: same `WALL` line, glow, shadow and contact flash as every wall. No own color, lamp or sound.
- The wedge between it and the cabinet is filled with `WALL_GLOW` `rgba(76, 201, 240, 0.18)`, baked. That makes it read as a thick piece of wall. Only element 160 gets this fill.

### 2. Drop targets ("shutters")

| State | Look |
|---|---|
| Slot (always there, baked) | The target's own outline filled with `TARGET_SLOT`, with a `TARGET_SLOT_RIM` line 0.014 wide |
| Standing | The outline filled with `TARGET_BODY`. On the front a round-capped `TARGET_FACE` line 0.03 wide, from (0.055, a+0.035) to (0.055, a+0.165) |
| Hit | The face line in `FLASH_TARGET` at the flash level (hold 2 steps, decay 8), at its place over the slot while the target leaves. Drawn **source-over**, not "lighter", because orange added to orange turns yellow. Sparks: round(5 + 3 x strength) in `TARGET_FACE` from the contact point, within 35 degrees of straight right, at sling spark speed and life. Shake 0.06 x strength |
| Dropping, 8 steps (67 ms) | The target slides back toward the wall: every x is multiplied by `1 - (age/8)^2`. The dark slot is uncovered from the front |
| Down | Only the slot |
| Rising, 12 steps (100 ms) | All fallen targets together: x multiplied by `1 - (1 - age/12)^2`. Starts on the step the targets become solid again. No overshoot |
| Bank cleared | One star glint and 3 motes in `TARGET_FACE` at x 0.12 in front of each slot. No extra shake |
| Reset waiting for a ball | Slots stay dark, nothing blinks |
| Hit that does not count (tilted, or on the upper edge) | The target stays dark and silent, like bumpers and slings on a tilted table (R1-IN-06; asked at session 2, no comment, and the table that has it is approved) |

- "Down into the slot" [CTX D-22] is drawn as a slide into the wall. A view from above has no down, and this way the front travels the full 9 px.
- Up or down never depends on color: a standing target is filled and has a bright front, a fallen one is a black gap.
- No target lamps in this phase: the target is its own lamp.
- A new ball or new game raises fallen targets with the same motion. If all three stand, nothing moves and nothing sounds.

### 3. Spinner ("dynamo") and its lamp

| State | Look |
|---|---|
| Axle (baked) | `SPINNER_PLATE` at alpha 0.5, line 0.012, with a dot of radius 0.018 at each end. No bracket or post, because balls cross the open side at the chute |
| Rest | Plate flat to the player: 0.57 x 0.14, corner radius 0.02, `SPINNER_PLATE`, with five upright `SPINNER_COIL` lines 0.014 wide. The lines hint at a coil |
| Turning | Half height = `max(0.012, 0.07 x abs(cos(2 pi t)))`, t = the rules' angle in turns, between the previous and the current step. The coil lines show only on the front (`cos < 0`). Rest is t = 0.5, and a whole number is where a turn counts |
| Stopping | When the rules stop it, the plate eases to k + 0.5 of the turn it is in, over 30 steps. That never passes a counting point, so no turn is seen that did not score. A pass during the settle starts again from 0.5 |
| Lit | The plate also gets an `INLANE_LIT` outline 0.016 wide at the lamp's level |

- **No flash per tick.** The motion is the mark. Ticks can come 17 times a second and a flash on each would strobe. The plate covers about 1,300 CSS px² at 1440 x 900, against the 21,824 px² that WCAG 2.3.1 allows for flashing.
- **Top speed on a 60 Hz screen.** The height goes up and down twice per turn, so above 15 turns/s a 60 Hz screen can no longer show it cleanly. Only passes above about 11 m/s get there, and the decay ends it after about 0.1 s (computed). The drawn rate is **not** capped, because the plate turns with the rules' angle [CTX D-22]. Look at it in play session 2 at 60 Hz.
- **Lamp:** a bolt, filled. Points around its center: (0.03, -0.12), (-0.07, 0.02), (-0.01, 0.02), (-0.03, 0.12), (0.07, -0.02), (0.01, -0.02). Glow radius 0.16.

### 4. Orbit lanes ("cable") and their lamps

- **Lamp:** a hooked arrow that goes up and bends toward the middle, the way the ball travels around the top. Left arrow, around its center: stem 0.044 wide at x -0.075 from y 0.12 up to -0.02; quarter bend of radius 0.09 around (0.015, -0.02); head from x 0.03 to the tip (0.115, -0.11), 0.12 tall. The right one is its mirror. Glow radius 0.18, centered 0.04 above the lens center.
- **Award:** one glint and 3 or 4 motes in `ORBIT_LIT` at that lane's arrow. No shake.

### 5. Saucer

| State | Look |
|---|---|
| Cup (baked) | Hole of radius 0.125 in `SAUCER_HOLE`, ring at radius 0.155, 0.03 wide, in `SAUCER_UNLIT` |
| Empty, lamp on | Ring in `SAUCER_LIT`, glow radius 0.22 |
| Catch | Ball at the cup's center from the first frame on, drawn from the saucer's state and not from the snapshot, or it jumps up to 0.12 m past the cup for one step [RES]. One shockwave ring in `SAUCER_LIT` from radius 0.13 to 0.26 over 24 steps. Shake 0.06 |
| Holding | Ball at 0.94 of its size, reached over 6 steps, without its drop shadow, so it sits in the hole. The dark gap between ball and ring stays visible |
| Warning, last 60 steps | The ring's level climbs in a straight line from 0.3 to 1.0 while its glow grows from 0.22 to 0.30. One swell, no blink [CTX D-16] |
| Eject | Ball back to full size over 6 steps, shadow back at once. 6 sparks in `SAUCER_LIT` within 35 degrees of straight left. No shake |

### 6. A ball that ball search gives up [CTX D-33]

One shockwave ring in `BALL_EDGE` `#8d99ae`, from the ball's radius to twice that over 24 steps, where the ball was. No drain flash, no shake.

---

## Lamp Contract

Four new lamps, so `LAMP_COUNT` goes from 9 to 13. All use the existing lens look, fades (4 steps in, 15 out) and blink: 60 steps, half on, half off, which is 2 Hz [CODE].

| Lamp | Off: nothing to gain | Blinking: about to end | Steady: on | Besides color |
|---|---|---|---|---|
| Spinner bolt | Spinner not lit, tilted, no ball in play | Last 240 of the 720 lit steps | Lit with more than 240 steps left | Bolt shape, outline on the plate, higher tick |
| Orbit arrow, left and right | An orbit would not pay: on the plunger, before the first bat touch, after a bumper or sling hit, while the saucer holds the ball, tilted, bonus, game over | Not used in this phase | An orbit would pay 5,000 now, by the same flag the rule uses. Both arrows agree, except during the 60-step award hold | Hooked shape, brightness |
| Saucer ring | Empty and tilted, game over, bonus | Not used in this phase | Empty while playing: a catch pays 2,500. A held ball has its own levels, tilted or not, see below | Round cup, the ball in it, growing glow, rising tone |

- **Steady for orbits and saucer.** Both always pay something, so "off" would be a lie [CTX D-23]. Blinking stays free for Phase 10, where it means "shoot this now".
- **After an orbit pays**, that lane's arrow holds steady for 60 steps, like the skill-shot chevron, then follows the flag. A lost ball, a tilt or a catch ends the hold at once.
- **While the saucer holds a ball**, its ring falls from its level (1.0, or 0 after a tilt) to 0.3 at the normal fade speed, stays there, then swells as above. A tilt during the hold changes nothing about the ring, because the eject still comes [CTX D-19]. After the eject of a tilted ball it goes dark.
- **Held ball and lit spinner.** The lit time stands still [CTX D-10]. A steady bolt stays steady, a blinking one keeps blinking.
- **Lit again while blinking:** steady at once for the new time.
- **Skill shot.** The new lamps do not touch the chevrons. Arrows and bolt are dark during a launch, so the chevron is the only blinking lamp then. *One exception (R1-IN-07):* the light of the bolt runs on through a ball save, because it is the same ball, so the bolt can be lit on the plunger and during that launch. The user was asked about this by name at session 2, did not comment on it, and approved the table that has it.
- **Existing exception.** The skill-shot chevron stays steady while it rotates and blinks when frozen [CODE]. D-23 covers new lamps only.

**Attract mode.** The chase becomes one lap around the table, so the station's lights come on in turn: inlane 500, left orbit, 400, 401, 402, spinner, right orbit, inlane 501, saucer, and again. 18 steps each as today, so each lamp lights once in 162 steps (1.35 s). Chevrons and save bar stay dark. Targets stand, the plate rests. This replaces today's back-and-forth order.

---

## Motion Contract

| Motion | Steps | Normal | Reduced motion |
|---|---|---|---|
| Target drop | 8 | Slides into the wall | Gone on the next frame |
| Bank rise | 12 | Slides out | There on the next frame |
| Spinner | At most 256 (2.1 s) [RES], then 30 to settle | Turns with the rules' angle | Plate stays flat. While it spins, a steady outline 0.016 wide in `SPINNER_PLATE` under "lighter" makes its edge brighter; it fades out over 15 steps |
| Ball into the cup and out | 6 | 1.0 to 0.94 and back | Same |
| Saucer warning | 60 | Level and glow size grow | Level grows, glow size stays 0.22 |
| Lamp fades and blinks, flashes, particles | as listed | | Unchanged, as in Phase 6 [CODE] |
| Shake from target and catch | | Through the existing tracker and its limits | Exactly 0 [CODE] |

- Reduced motion changes drawing only. Points, times and sounds stay the same.
- A lit and spinning plate under reduced motion shows the teal outline instead.
- All of it freezes with the simulation on a hidden tab.

---

## Sound Contract

Ten new cues, 28 in all. Every one is a new row in `RECIPES`. The numbers are starting points to tune by ear.

**Level classes** (recipe peak): A award 0.45 to 0.55, B hit 0.5 to 0.65, C quiet 0.2 to 0.4.

| Cue | When | Recipe direction | Length | Level | Cap | Priority |
|---|---|---|---|---|---|---|
| `target` | A target drops | Metal clack: noise through a 1300 Hz band-pass (q 2.5, 50 ms) plus sine 240 to 120 Hz. +0, +2, +4 semitones from top to bottom target. Level follows the hit | 0.10 s | B 0.60 | 3 | middle |
| `sweep` | The second target of a sweep drops and that does not clear the bank | Square through a 1600 Hz low-pass, 440 then 587 Hz, 70 ms apart: the opening of the clear fanfare | 0.25 s | A 0.45 | 1 | middle |
| `bankClear` | Bank cleared, with or without a sweep | Same voice, four notes 440, 587, 784, 1175 Hz, 70 ms apart, last one ringing | 0.60 s | A 0.50 | 1 | **high** |
| `bankReset` | Fallen targets rise | Three dull noise clicks (700 Hz low-pass) 30 ms apart over sine 90 to 160 Hz | 0.15 s | C 0.35 | 1 | middle |
| `spin` | Each full turn | Dry tick: triangle 1180 to 1040 Hz, 25 ms, with a 6 ms high-passed click at -8 dB | 0.03 s | C 0.40, falls with speed | **2** | **low** |
| `orbit` | An orbit pays | Two sawtooths 220 to 330 Hz, 1% apart, through a low-pass that opens from 400 to 2600 Hz: a hum waking up, the reverse of the drain | 0.45 s | A 0.45 | 1 | middle |
| `saucerCatch` | Ball caught | Hollow clonk: sine 392 to 262 Hz plus sine 587 Hz at -8 dB. No noise, so it is not mistaken for a bat | 0.25 s | B 0.50 | 1 | middle |
| `saucerWarn` | First step of the last 60 | One soft sine rising from 262 to 523 Hz, attack 0.12 s, ending with the eject. It was 0.25 s until 09-20: our attacks rise evenly in dB, so that tone was still 41 dB below its peak after 0.1 s and only its last 0.3 s could be heard, while D-16 asks for 0.5 s | 0.50 s | C 0.25 | 1 | middle |
| `saucerEject` | Eject | Pop: sine 180 to 360 Hz over 50 ms plus noise at 900 Hz | 0.12 s | B 0.55 | 1 | middle |
| `ballLost` | Ball search gives a ball up | One soft falling sine, 330 to 220 Hz | 0.30 s | C 0.20 | 1 | middle |

**Rules**
- **Spin.** Strength is the turning rate divided by 17.55 turns/s, its largest value. Pitch rises up to 7 semitones with it and the level falls away as the plate slows. A lit spin is 5 semitones higher, so it is heard as lit without looking. Lit and unlit spins are the same cue kind, so together they hold at most 2 voices. The cue carries no "lit" field: a lit spin is pushed with the reserved element id 731, which no table element uses, and the recipe's `idSemitones` gives that id +5. The targets' +0, +2, +4 use the same map with 720 to 722.
- **Priorities** [CTX D-25]. High: `tilt`, `drain`, `gameOver`, `highScore`, `skillShot`, `bankClear`. Low: `bumper`, `slingshot`, `spin`. Middle: everything else. When the pool is full, the lowest priority goes first, then the oldest. A new sound that ranks below every sounding one is not started.
- **One event, one award sound.** The drop that clears the bank plays `bankClear` and never `sweep`, sweep or not. If the second target of a shot played `sweep` and the third then clears the bank, both are heard, each at its own drop. Every drop also plays its `target` clack.
- **Not to tire the ear.** The saucer is heard about once per ball (0.9 with the bot [RES]) and spins often, so both use short or quiet sounds without a melody. `target`, `spin`, `saucerCatch` and `saucerEject` vary by up to 20 cents each time.
- **After a tilt.** Warning and eject still sound, because the ball still moves. No `spin`, `target`, `orbit` or `sweep`.
- Lighting the spinner has no sound of its own; the inlane chime is already there.

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Primary CTA | No change: `PRESS ENTER TO START`, `GAME OVER · PRESS ENTER` [CODE] |
| Empty state | No change: the status line is empty in plain play [CODE] |
| Error state | None. Nothing here loads, saves or can fail in front of the player |
| Destructive confirmation | None. No destructive player action |
| Bank cleared | `BANK CLEARED 12,000` (19 characters) |
| Sweep | `SWEEP 5,000` (11); `SWEEP 10,000` (12), see below |
| Orbit | `ORBIT 5,000` (11) |

**No text** for single targets, spins, a lit spinner, catches, ejects or a ball given up [CTX D-24]. The limit is 23 characters. Numbers go through `formatScore`, text through `textContent` [CODE].

### Status line, highest first

| Rank | Message | How long |
|---|---|---|
| 1 | `TILT` | While tilted [CODE] |
| 2 | `TILT · NO BONUS` | Forfeit hold [CODE] |
| 3 | `BONUS n` | Whole tally [CODE] |
| 4 | `NEW HIGH SCORE` | 360 steps [CODE] |
| 5 | `BALL SAVED` / `SKILL SHOT n`, the newer one | 180 steps [CODE] |
| 6 | **`BANK CLEARED 12,000`** | 180 steps |
| 7 | **`SWEEP n`** | 180 steps |
| 8 | **`ORBIT 5,000`** | 180 steps |
| 9 | Attract and game-over prompts | Steady [CODE] |
| 10 | `WARNING` | Existing window [CODE] |
| 11 | empty | |

- The new messages show only in the `playing` state and are cleared when the ball is lost, as `SKILL SHOT` is.
- No queue. A covered message shows for what is left of its own 180 steps, or not at all.
- The value shown is the amount of that award alone.
- **`SWEEP 10,000` can never appear with three targets.** Three targets in one shot always clear the bank, and then the bank message wins [CTX D-24]. Both awards are paid. No extra work: the text is built from the value.

---

## Fixes from the Phase 8 look review [CTX D-26]

Drawing code only. Make a before and an after picture of each at 1440 x 900 and 345 x 700, UI-05 also at 812 x 375, and show them at the last play session.

| Id | Today | New | Yes or no in a picture |
|---|---|---|---|
| UI-01 | The save's kick fills the bar with `POST_BODY` `#d0d6f9`, the bats' color | Fill `SAVE_LIT` `#c77dff` at 0.35 of the pose's alpha; the `SAVE_LIT` rim stays at full pose alpha. Remove `POST_BODY` | 20 steps after a kick the bar's middle is dark violet, clearly darker than the bats |
| UI-02 | `SAVE_UNLIT` `#3c264d`, contrast 1.4 | `#6b4590`, contrast 2.5. The review said "about `#5a3a75`", which gives 2.0; one step lighter shows better on small screens. The lit bar is still 2.7 times as bright | The whole unlit outline can be followed at 345 x 700, and it cannot be mistaken for lit |
| UI-03 | `SAVE_RING_HALO_M` 0.13: the glow ends at y 5.650 and covers the lowest 0.035 m of the resting bat tips | 0.08: it ends at y 5.700, 0.015 m below the tips. It also applies to the flash of the kick | A dark gap between the glow and both tips |
| UI-04 | A white line over the upper left quarter of the lit ring, and a faint one on the unlit ring | Neither on closed ring lenses. This covers the save bar and the new saucer ring; all other lenses keep theirs | No white line on the lit or unlit bar |
| UI-05 | 220 stars, alpha 0.35 to 1.0, radius 0.5 to 1.6 device px everywhere | Inside the cabinet box (x 0 to 3.2, y 0 to 6.4): alpha x 0.45, so 0.16 to 0.45, and radius at most 0.12 of the drawn ball radius, never below 0.5 px. Outside: unchanged. Same count, places and random order | In a 812 x 375 window no star inside the cabinet can be mistaken for the ball. The sky is the same sky, only quieter |

---

## Acceptance

Each line is yes or no. **P** = picture, **T** = test (recorder or unit), **F** = frame measurement.

**Look**
1. **P** The guide has the cabinet's color and line width and a faint fill, with no orange, lamp or gap to the wall.
2. **P** With the middle target down, the picture shows two orange fronts and one black slot with a visible rim, also at 345 x 375.
3. **P** In a grayscale version of picture 2 the fallen target can still be named.
4. **P** Plate, bolt and right orbit arrow do not touch each other.
5. **P** With all new lamps lit, no glow reaches a bat, a sling, the save bar or another lamp's lens.
6. **P** A held ball sits centered in the cup with a dark gap all around it.
7. **T** No new constant equals an existing palette value. `DRAIN` and `FLASH_DRAIN` are used by the drain only. The spinner lamp uses `INLANE_LIT`.
8. **T** Lit colors have at least 3:1 contrast against `#151f43`, the lightest background measured beside a new part.

**Lamps and motion**

9. **T** Each lamp is off, steady or blinking as in the Lamp Contract, for attract, plunger, launch, play, after a bat, after a bumper, held, tilted and bonus.
10. **T** The orbit arrows are lit exactly when an upward pass would pay, apart from the 60-step hold.
11. **T** The bolt is steady for 480 steps and then blinks for 240, with 4 lit phases. A held ball adds its hold time.
12. **T** Every lamp's switch-on edges in blink or chase are at least 60 steps apart.
13. **T** The warning level never falls during its 60 steps and is 1.0 on the eject step, also after a tilt.
14. **T** A target's front is at the wall 8 steps after the hit, and back at x 0.07 12 steps after the rise begins.
15. **T** The drawn plate angle is the rules' angle, and settling passes no whole turn.
16. **T** The first frame after a catch draws the ball at the cup's center, for alpha 0, 0.5 and 1.
17. **T** With reduced motion: shake 0, targets switch in one frame, plate height constant, glow size constant, score and cues identical.

**Sound and text**

18. **T** 28 cue kinds, 28 recipes, all different; each has a priority.
19. **T** Full pool of 16: bumper, sling and other kinds up to their real caps, one of them `bankClear`. Then more bumpers and other new sounds arrive: `bankClear` plays to its end, and the first voice to go is one of the lowest priority.
20. **T** Never more than 2 `spin` voices, also when lit and unlit spins mix.
21. **T** The drop that clears the bank plays one `bankClear` and no `sweep`. A ball given up plays `ballLost` and no `drain`.
22. **T** The new texts read exactly as above, have at most 23 characters, last 180 steps and follow the ranking for every pair of messages.

**Fixes and frame**

23. **P** UI-01 to UI-05: all five answers in the table are yes.
24. **T** The live frame with all new parts moving creates no gradient, sets no `shadowBlur` or `filter`, and ends at alpha 1 and "source-over".
25. **F** 60 fps on a 60 Hz screen and 144 on a 144 Hz screen while the bank is cleared, the spinner turns and the saucer warns.

**Only the user can judge** (play sessions, own words [CTX D-31])
- Whether the guide belongs to the table they approved.
- Whether the always-lit saucer ring is calm enough.
- Whether orbit arrows that go on and off during play help or distract.
- Whether the spin ticks and the saucer's three sounds stay pleasant over several games.
- The new attract order, and before and after of UI-01 to UI-05.

---

## UI Considerations

Applicable state considerations resolved: 20 raised by the probe, all covered. Added by hand: 2 covered, 3 backstop. 0 unresolved.

| Category | Element(s) | Status | Resolution / Reason |
|----------|------------|--------|---------------------|
| overflow | Status line | ✅ covered | The longest new text has 19 characters and the panel reserves 23, so it never widens or wraps |
| long-text | Status line | ✅ covered | Texts are fixed words plus one formatted number from `tuning.ts`; nothing is written by a user |
| empty | Drop bank | ✅ covered | With all three targets down, three dark slots with a visible rim are drawn |
| populated | Drop bank | ✅ covered | With all three standing, three filled targets with a bright front are drawn |
| partial | Drop bank | ✅ covered | Fallen targets stay dark slots until all three rise together, also while a ball delays the reset |
| zero-one-many | Drop bank | ✅ covered | All 8 up and down states are drawn from the same slot and target shapes |
| overflow | Drop bank | ✅ covered | The bank always has three targets, and none is drawn beyond x 0.07 |
| empty | Saucer | ✅ covered | An empty cup shows the lit ring in play and the unlit ring in tilt, game over and bonus |
| populated | Saucer | ✅ covered | A held ball sits centered in the cup with a dark gap around it |
| loading | Drop bank, spinner, orbit lamps, saucer | ✅ covered | Nothing loads: every part is drawn on the first frame after the page builds the table |
| error | Drop bank, spinner, orbit lamps, saucer | ✅ covered | A malformed element fails in `resolve()` when the table is built, never during play |
| long-text | Spinner, orbit lamps, saucer | ✅ covered | The canvas paints no text |
| overlap | Lamps, glows, overlay | ✅ covered | The clearance table holds at the saucer place (1.45, 4.60) |
| missing element | All new parts | ✅ covered | On a table without the new elements nothing new is drawn, lit or played, and nothing throws |
| state map | New lamps | 🧪 backstop | { statement: "Every new lamp shows the state of the Lamp Contract in every game state", verification: backstop } |
| reduced motion | Targets, spinner, saucer | 🧪 backstop | { statement: "With reduced motion the new parts follow the Motion Contract while rules and sounds stay identical", verification: backstop } |
| top speed | Spinner plate | 🧪 backstop | { statement: "On a 60 Hz screen the fastest spin still reads as turning and does not look like flicker", verification: backstop } |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| none | none | not applicable: Tool is none and no dependency is added |

---

## Sources

| Source | Used for |
|--------|----------|
| `09-CONTEXT.md` | D-01, D-05, D-06, D-10, D-11, D-13, D-16, D-18, D-19, D-21 to D-26, D-31, D-33 |
| `09-RESEARCH.md` | Geometry, spin model, catch rate, closed lists, Pitfall 6 |
| `08-UI-REVIEW.md` | UI-01 to UI-05 |
| `06-UI-SPEC.md` and today's code | Lens look, fades, blink, particles, status chain, draw order |
| User input | None |

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS
- [x] Dimension 7 Inventory Provenance: PASS

**Approval:** approved 2026-12-24 by the checker (not by the user). Of its 9 non-blocking notes, 8 are written in above; the ninth, a cap on the drawn spinner speed, was declined with its reason in section 3.
