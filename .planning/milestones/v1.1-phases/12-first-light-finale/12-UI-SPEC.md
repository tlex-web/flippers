---
phase: "12"
slug: "first-light-finale"
status: approved
reviewed_at: 2026-12-30
shadcn_initialized: false
preset: none
created: "2026-12-30"
---

# Phase 12 — UI Design Contract

> Look, motion, sound and text of the finale First Light, and the two looks inherited from Phase 11: what to shoot in Double Dawn (D-28) and the bigger payoff of a jackpot (D-29). Written by gsd-ui-researcher in `--auto`, checked by gsd-ui-checker on 2026-12-30: no blocker, four notes, three of them worked in (see the sign-off).
>
> **Extends `11-UI-SPEC.md`, and through it `10-`, `09-` and `06-UI-SPEC.md`.** What is not named here stays as it is. Tokens live in `src/render/palette.ts` (canvas) and `:root` in `index.html` (HUD).
>
> **Tags.** **[USER D-26]**: the one decision of the user in `12-CONTEXT.md`. **[CTX D-nn]**: another decision there, a default of Claude. **[RES]**: `12-RESEARCH.md`. **[11-UI]**: settled in the contract of Phase 11. **[CODE]**: exists today, checked in `src/`. **[SEEN]**: looked at in a picture on 2026-12-30. **[MEAS]**: measured on that day in a scratch copy. **[DEFAULT]**: choice of this contract. A value with no tag is [DEFAULT]. The user was asked nothing and judges at the play session [CTX D-40].
>
> **How it was checked.** Marks, light, payoff, HUD texts and sounds were built in a scratch copy with the real renderer, page and recipe format, and run in headless Chrome.
> - Table: about 260 pictures at 1440x900, 812x375 and in part 345x700, all lamp levels set by script, most of them compared side by side and enlarged. Two scenes with three kinds of color blindness, looked at at 812x375.
> - HUD: 256 pages (8 windows, 16 states, 2 fonts), 0 problems. The texts were written into the cells, not made by `HudView`.
> - Sounds: each rendered alone for peak and length. Four of Phases 10 and 11 came out within 0.01 of 11-UI, so the numbers can be compared.
>
> **Not seen or tried:** anything in motion or in a real game, the blink, how the sounds sound and how they mix, reduced motion as a system setting, a quiet computer, other browsers.
>
> **The table has one background.** It has no sky that changes and no night or dawn phase [CODE], so every picture shows the marks on the one dark table.
>
> **Frame rules, unchanged [CODE].** In `draw()`: no `shadowBlur`, `filter`, gradient, closure, string or allocation. Pictures are baked on resize. The canvas paints no text. Times are fixed steps at 120 Hz.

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

No new spacing. Panel, canvas and lines keep place and size in every new state [MEAS].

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
| Body | 16px | 400, the time in its last 5 s 700 [CODE] | 1.25 on the mission line | `FIRST LIGHT`, `13 JACKPOTS`, `45s` |
| Status | 16px | 700, letter-spacing 0.12em | 1.2 | All new messages |
| Score in the bar | 28px | 700 | 1.2 | none |
| Display | 32px | 700 | 1.2 | none |

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `#05061a` to `#0b0420` | Space background [CODE] |
| Secondary (30%) | `#4cc9f0` | Cabinet, HUD frames [CODE] |
| Accent (10%) | `#ffb21f` (`FIRST_LIT`), beside the accents of Phases 9 to 11 | Only what the list below names |
| Destructive | `#ff4d6d` (`DRAIN`) | The drain only [CODE] |

**The new accent, first gold, is reserved for the four stars of First Light.** No HUD text, particle or table part uses it. It is the only new palette constant and has no unlit color.

**A paid jackpot stays rose** (`DAWN_LIT`) with a white core, in Double Dawn and in First Light: a jackpot is the same thing in both.

**How far it is from the others.** Distances are ΔE2000 for normal vision, protanopia, deuteranopia, tritanopia [MEAS]:

| Against | Distance | What tells them apart besides |
|---|---|---|
| The rose of Double Dawn's rays | 50, 41, 24, 15 | Star against lines |
| The white of a mission's goal | 24, 25, 22, 22 | Full star against hollow diamond |
| The skill chevron, the nearest lit lamp | 10, 8, 6, 9 | Shape and place |
| The green of the orbit arrows | 42, 5, 11, 56 | Shape. With red-green blindness both are yellow |
| The rubber of the slings, a table part | 3, 1, 1, 1 | A thin line that never lights |

Contrast on `#151f43`: 8.9. The halo makes the star look a little more yellow than its value [SEEN]. A search over the color cube found no better one: what is farthest from all eight lit colors is a pale lilac or cyan, close to the ball or the walls, and even that is only 14 away. So shape has to do the work, and does.

## Lamp Contract

Four new lamps, `LAMP_COUNT` goes from 22 to 26: numbers 22 to 25 are the stars at the left orbit, the right orbit, the bank and the saucer. No table element is added [CTX D-33].

### The star

| Property | Value |
|---|---|
| Shape | A full five-pointed star, one point up. Outer radius 0.14 m, inner 0.058 m |
| Size | 34 x 32 px at 1440x900, 14 x 14 px at 812x375 |
| Places | Those of four goal diamonds, whose room was checked in Phase 10: left orbit (0.35, 1.60), right orbit (2.55, 2.50), bank (0.24, 2.51), saucer (1.45, 4.15) [CODE]. Built from the same resolved elements as the diamonds, never from copied numbers |
| Glow | The usual halo, radius 0.17, as the diamond |
| Hot-spot | None. With one the star was whiter and nearer to the ball [SEEN] |
| Drawing | One baked picture and one halo each |
| Dark | Not drawn at all, not even a lens, as goals, suns and rays |

- **One star for the bank** and not three: it means all three targets.
- **New lamps, not the diamonds in another color.** So both have a level of their own. A diamond and a star are never lit at the same place on one step: a star comes on only when the diamond there is dark or has begun its fade of 15 steps.
- **Clearances (computed, m):** 0.037 to the front of a target; 0.07 to a ray and 0.02 to its glow; 0.11 to a sun; 0.05 to the halo of a sun. The halo ends where that of the diamond ends.
- **Tried in pictures and dropped** [SEEN]: a star with four points (as thin as a glint and with the outline of the diamond), with six and eight points (a blob at 812x375), an hourglass, eight and six short rays (too near to the jackpot's rays), a cross, a striped sun (too near to the lock's suns).
- **Color blindness** [SEEN]: at 812x375 star, diamond, ray, sun, hook and ball were told apart by shape in all three simulations. With tritanopia the star is pale pink and nearest to the diamond, but full where that is hollow.

### Two looks for "lit" [CTX D-02, D-20]

**One rule for star and suns: what the next catch does blinks at full light. What is lit but has to wait glows steadily at level 0.4** (`LAMP_WAIT_LEVEL`). 0.4 was chosen out of 0.25, 0.4, 0.5 and 0.6: at 812x375 the first is easily missed, and the last two look lit [SEEN].

| Situation, while playing | Star at the saucer | Diamond at the saucer | Suns | Rays |
|---|---|---|---|---|
| **A catch starts it now:** `getSaucerUse()` says `firstLight` | **blinks**, 60 steps, "on" first | none | no progress: none. One of two: 1 and 0.25 as ever [11-UI] | none |
| The same, and a lock is lit too | blinks | none | **both steady at 0.4** | none |
| **It waits:** Double Dawn, jackpot lit | **steady at 0.4** | none | none, or both at 0.4 with a lit lock | steady |
| It waits: Double Dawn, jackpot unlit | steady at 0.4 | none | the same | none; the arrows blink |
| It waits: last chance | steady at 0.4 | none | as the lock's progress says | blink |
| It waits: last chance with a lit lock (all three lit; the lock wins, [RES]) | steady at 0.4 | none | both blink | none, because the catch would lock [CODE] |
| It waits: a ball is locked | steady at 0.4 | none | both steady at 1 [11-UI] | none |
| Tilt, tally | steady at 0.4 | none | as today, a lit lock at 1 [11-UI] | none |
| Game over, attract | none | none | none | none |

- The star is there from the step on which First Light is lit. The lap of light after the mission that brought it runs beside it, but without its last turn, the diamond at the saucer.
- The goals of a mission that still runs blink at their places as always. The star then blinks in step with them and joins with their next lit half, as the arrows do [11-UI].
- When it changes from "waits" to "now" the blink begins with "on".
- **Seen** at 1440x900 and 812x375: the star at full light and at 0.4, with rays, with suns at 0, 0.4 and 1, with one of two. The blink itself was not seen.

### What each lamp does

"Truth" means: what the rules say, exactly as today. "On" means steady at 1, whatever the rules say.

| Lamps | First Light is lit | Ball held, the second one waits | Runs (from its turn in the start on) | Grace, the last 2 s | From the end on |
|---|---|---|---|---|---|
| 0 to 2, rollovers | truth | truth | **on** | on | out in turn, then truth |
| 3 to 5, skill chevrons | truth | dark, no skill shot [CTX D-03] | **on** | on | out in turn, then truth: dark |
| 6 and 7, inlane arrows | truth | truth | **on** | on | out in turn, then truth |
| 8, save ring | truth | steady | steady; **blinks** for the last 2 s of the display | dark, as in 11-UI | dark |
| 9, spinner bolt | truth | truth | **truth** | truth | truth |
| 10 and 11, orbit arrows | truth | truth | **on** | on | **blink**, because an orbit now lights the jackpot |
| 12, ring of the cup | truth | 0.3, no climb, no warning | truth: 0.3 and climb with a ball in it, else 1. The first ball leaves 60 steps after the start | truth | truth |
| 13, diamond of the bumpers | truth | dark | **dark** | dark | dark until a mission runs |
| 14, diamond of the spinner | truth | dark | **dark** | dark | dark until a mission runs |
| 15 to 17, diamonds of bank and orbits | truth | dark | dark, stars in their places | dark | dark until a mission runs |
| 18, diamond of the saucer | dark, the star has its place | dark | dark | dark | dark while two balls play; then it blinks again |
| 19 and 20, suns | see above | lock lit: both at 0.4; one of two: as ever | the same | the same | the same |
| 21, rays | truth | dark | **on** from step 104, also with a ball in the cup | on | out at once |
| 22 to 24, stars of the orbits and the bank | dark | dark | **on** | on | **out at once** |
| 25, star of the saucer | blinks, or 0.4 | **steady at 1** | on | on | **out at once** |

- **Why rollovers, chevrons and inlane arrows light although they tell something.** Rollovers and inlane arrows show progress, which waits 47 s and comes back unharmed. Chevrons say where to aim a launch, and in First Light every ball starts by itself. So none of them sends the player to a wrong shot. The diamonds of bumpers and spinner would, so they stay dark [RES].
- **The arrows are on without a bat touch**, as they already blink without one in Double Dawn [11-UI]. A ball that no bat has touched pays no orbit [CODE], but the player is always about to touch it.
- **A lit lock** glows at 0.4 through First Light and the Double Dawn after it. The suns never show "ball locked" for the ball of First Light.
- **A mission that ends at the catch** (D-04): its diamonds fade as for any end.
- **Tilt between catch and end:** everything that First Light has lit fades at once, not in turn. Star: dark, because First Light is lost. Suns: as in 11-UI.
- The marks do not react to a paid jackpot. The ring does (see "Payoff").
- The whole table lit, with lit chevrons, was seen beside dark ones: the stars still stand out, because the chevrons are paler, smaller and only at the top [SEEN].

### The start: the lap whose light stays

The table is a dark relay station whose lamps come on again. After each mission one light runs once around it. **At First Light it runs the same way, and this time nothing goes out behind it.** So it is told apart from the two sunrises of Double Dawn, which come up left and right and go out again.

It begins on the step on which the second ball leaves the chute. On this step the star at the saucer and the save ring are on already.

| Step | 0 | 8 | 16 | 24 | 32 | 40 | 48 | 56 | 64 | 72 | 80 | 88 | 96 | 104 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Lamp | inlane 500 | **star, bank** | arrow 740 | **star, left orbit** | rollover 400 | chevron 400 | rollover 401 | chevron 401 | chevron 402 | rollover 402 | arrow 741 | **star, right orbit** | inlane 501 | **rays** |

- Usual fade in, 4 steps. All is lit after step 107 (0.9 s). A lamp that is on already stays on.
- **The rays come last**, together with the chord of the sound. They are 104 steps late against the rule, which pays from step 0. The lamp then says less than the truth, never more: the first ball lies in the cup until step 60, and a second one that fell in before step 104 would be paid all the same. In 11-UI the rays shone from step 0 and drowned the climb beside them (UI-04).
- The sunrise of Double Dawn does not run, neither here nor at the handover [CTX D-15].
- No shake, no flash, no particles.
- Seen as stills at steps 2, 28, 60, 92 and 108 at three sizes.

### The end: out again

On the step on which the grace is over:

| Step | What goes |
|---|---|
| 0 | The four stars and the rays together: nothing there pays any more. The arrows begin the blink of an unlit jackpot, and are on for its first 30 steps |
| 8, 16, 24, 32, 40, 48, 56, 64 | Inlane 501, rollover 402, chevron 402, chevron 401, rollover 401, chevron 400, rollover 400, inlane 500: the way back |

- Each fades in the usual 15 steps; dark by step 79. A lamp whose truth is "lit" stays lit.
- A tilt, the end of the turn or game over puts out the rest at once.
- Seen as stills at steps 8, 24, 48 and 72.

### The limit of three [USER D-26]

- **No lamp of the 26 comes on more than three times in any 120 steps**, whatever comes together. It is set once, right before the fade in `LampTracker.update()`. A light that would be the fourth stays dark until the second is over. All lamps and not the arrows alone, because the bolt can break it too [RES].
- **The limit goes before every other rule of this contract.** A rollover that lane changes have lit three times just before its turn in the start comes on up to a second late. That can happen to rollovers, orbit arrows, the bolt and the save ring; the stars and the rays of the start rise once and are never held back.
- The climb of the cup's ring before an eject is outside of it: one rise per hold [RES].
- No blink is faster than 2 Hz. The start is one rise per lamp, the end none.
- D-27 changes no look: a lap ends with a tilt that ends the turn on its own step.

## Payoff of a Jackpot [CTX D-29]

One payoff for Double Dawn and First Light, at the shot that paid. In Double Dawn that is always the saucer.

**The ring** (`RING_JACKPOT` alone; every other ring stays as it is):

| | Today | New |
|---|---|---|
| Life | 24 steps | **48 steps** (0.4 s) |
| Width | 0.020 to 0.006 m | **0.050 to 0.020 m**: 6.4 to 2.6 px at 1440x900, 2.7 to 1.1 px at 812x375 |
| Color | `DAWN_LIT` | `DAWN_LIT`, and over it a **white core** of 0.35 of the width, as the rays have one |
| Alpha | 0.9 x (1 - age/life)² | **0.9 x (1 - age/life)** |

**Where, and how large.** Each ring grows to twice its first radius:

| Shot | Middle | Ring | 12 sparks, two in each of six directions |
|---|---|---|---|
| Saucer | The cup | 0.30 to 0.60 m | From 0.40 m, at 0, 60, 120, 180, 240, 300 degrees: **between the rays**, not along them |
| Left orbit, right orbit | The glow of its arrow, where the orbit's own glint is [CODE] | 0.18 to 0.36 m | From 0.22 m, at the same angles |
| Each of the three targets | 0.20 m from the wall, at the middle of its own slot | 0.18 to 0.36 m | From 0.10 m, at 15, 45, 75, 105, 135, 165 degrees: into the table |

- Sparks: `DAWN_LIT`, spread 20 degrees, with the speed and life of a bumper's (1.5 to 3.0 m/s, 0.30 to 0.45 s) instead of the sling's. The number stays 12, so the pool of 160 needs no change. None starts over the cup.
- **How visible it is at 812x375** [MEAS], contrast of the ring against the table beside it, in Double Dawn: today 2.9 at step 4 and 1.3 at step 12. New 14.7, 12.2, 6.0 and 2.3 at steps 4, 12, 24 and 36. At 1440x900: 16, 17, 11 and 3.7.
- **Must be visible at 812x375:** at step 24 a closed ring (at a target the part inside the canvas), at least 1 px wide and with a contrast of at least 3.
- **Several on one step:** one ring and its sparks for each, at its own place. Up to six [RES].
- Shake, flash, and the 60 steps of the rays in Double Dawn stay as in 11-UI. The ring does not cover the ball in the cup.
- Seen as stills for the cup in both modes, the left orbit, the upper and the lower target, and for right orbit and middle target together, at steps 2, 4, 12, 24 and 36. A thicker ring without a core was tried: duller, and weaker at step 24.

## Motion Contract

| Motion | Steps | Normal | Reduced motion |
|---|---|---|---|
| Blink of the star | 60 | Half on, half off | Same: a change of light, not movement |
| Start of First Light | 108 | Lamp by lamp | All 14 lamps of the start come on together on step 0 |
| End of First Light | 79 | Out lamp by lamp | All go out together on step 0; only the arrows go on to blink |
| Ring and sparks of a jackpot | 48, up to 54 | Grow and fly | Same, as in 11-UI |
| Plunger of a ball that starts by itself | 12, then 24 | [11-UI], unchanged [CTX D-30] | Same |

Points, times, messages and sounds are the same with reduced motion. Everything stops with the simulation on a hidden tab.

## HUD Contract

### Mission line

| Situation | First cell | Count | Time |
|---|---|---|---|
| First Light is lit, no mission | `SHOOT THE SAUCER`, or `SHOOT AN ORBIT` while Double Dawn asks for one, or `LAUNCH THE BALL` while a ball is locked [CODE] | | |
| First Light is lit, a mission runs | name, count and time of the mission [CODE] | | |
| **Ball held, the second one waits** | `FIRST LIGHT` | `0 JACKPOTS` | `45s`, muted: it stands |
| **It runs** | `FIRST LIGHT` | `0 JACKPOTS`, `1 JACKPOT`, `13 JACKPOTS` | `45s` down to `1s` |
| **Grace** | `FIRST LIGHT` | goes on counting | `0s`, in the look of the last seconds |
| After the end, two balls | `SHOOT AN ORBIT` or `SHOOT THE SAUCER` [CODE] | | |
| Tilt, tally | empty [CODE] | | |

- The count is the number of jackpots, so two on one step add two. It shows 99 at most, because a third digit makes the panel 6 to 9 px wider [MEAS]; 90% of the scripted players' finales had 10 to 18 [RES].
- `data-low` for the last 5 s and the grace, as in a mission. `data-frozen` exactly while the clock of First Light stands: before the start, and whenever no ball is in play [CTX D-06]. Never both.
- The rank line does not change. The ball number stays.

### Lasting texts of Double Dawn [CTX D-28]

- **Jackpot lit:** `JACKPOT LIT n` stays in the status line, with or without a mission, for as long as it is lit.
- **Jackpot unlit:** `SHOOT AN ORBIT` stays there while a mission runs. Without one the mission line already says so, and the same text does not stand twice.
- Both stand below every event. The message `JACKPOT LIT n` after a relight keeps its high rank for its 180 steps, so nothing else moves [RES].
- If First Light is lit, its text takes the place of a lasting `JACKPOT LIT n` when no mission runs: then the mission line says what to shoot.

### Where D-20 cannot be followed to the letter

"The text says so for as long as it is lit" fails in these cases, and the star alone says it:

1. **Double Dawn, a mission runs, and First Light is lit.** Two lines, three things to say. What to shoot now comes first [CTX D-28]. It can only happen when a jackpot brought the last promotion while a mission ran.
2. **Tilt and tally.** `TILT` and `BONUS n` have the line, and nothing can be shot.
3. **Under an event**, for its 1.5 to 3 s. Two last longer, and in both First Light has to wait anyway, as the dim star says: `BALL LOCKED · LAUNCH` for as long as the ball waits, and `JACKPOT · LAST CHANCE` for the whole last chance.

**One text of the lock gives way.** `LOCK LIT AT THE SAUCER` does not show while `getSaucerUse()` says `firstLight`: that catch starts First Light and not the lock [CTX D-02], and the suns are down to 0.4 for the same reason. The line then says `FIRST LIGHT AT SAUCER`, after `BANK CLEARED n` if a bank lit the lock. The sound `lockLit` stays, and the text does not come back later. The two texts about the lock's progress stay as they are: they name no shot at the saucer.

### Hint and screen readers

- **Bar hint:** never from the catch until two balls are over [CODE]. With First Light lit and a ball on the plunger its text wins, so `Hold Space to launch` does not show. Whoever is Dawnwarden has launched before.
- **The status line stays the only live region** besides the mute announcer, and gets the lasting texts too. When one comes back after an event it is announced again. That is accepted: it is the only place where a screen reader learns what to shoot, and events last at least 1.5 s. Switching `aria-live` on and off is not reliable.
- A second `JACKPOT 75,000` within 180 steps is not announced again, because the text does not change. The count tells it to the eye.

## Copywriting Contract

Fixed texts, numbers through `formatScore`, text through `textContent` [CODE].

| Element | Copy | Length |
|---------|------|---|
| Primary CTA | `FIRST LIGHT · LAUNCH` | 20 |
| Empty state | Mission line without a mission: `SHOOT THE SAUCER`, `SHOOT AN ORBIT`, `LAUNCH THE BALL` [CODE]. First Light without a jackpot: `0 JACKPOTS`, at its end `FIRST LIGHT OVER` | 16, 14, 15, 10, 16 |
| Error state | None new. Nothing loads and nothing is stored in this phase | |
| Destructive confirmation | None. No destructive player action | |
| Lit, a catch starts it now | `FIRST LIGHT AT SAUCER` | 21 |
| Lit, but it waits | `FIRST LIGHT WAITS` | 17 |
| Start | `ALL JACKPOTS LIT` | 16 |
| Jackpot paid | `JACKPOT 75,000`. Several on one step: **one text with their sum**, `JACKPOT 150,000` to `JACKPOT 450,000` | 14, 15 |
| End, what all its jackpots paid | `FIRST LIGHT 975,000`, up to `FIRST LIGHT 14,100,000` | 19 to 22 |
| After it, the first time in a game | `MISSIONS PAY DOUBLE` | 19 |
| Double Dawn, lasting | `JACKPOT LIT 60,000`, `SHOOT AN ORBIT` | 18 to 21, 14 |

- `FIRST LIGHT AT SAUCER` and not "is lit": it says what and where, and `LIGHT IS LIT` reads badly.
- `ALL JACKPOTS LIT` uses the words that Double Dawn has taught (`JACKPOT LIT n`). The stars show which shots are meant.
- `MISSIONS PAY DOUBLE` is the only sign of D-17 before a mission is completed. After a tilt (D-18) the value goes up as well, but no text says so.
- No `TIME UP`, no `BALL LOCKED`, no `DOUBLE DAWN MULTIBALL` and no text of the lock from the catch to the end [CTX D-04, D-15].

### Status line, highest first (replaces the table of Phase 11)

New texts are bold.

| Rank | Message | How long |
|---|---|---|
| 1 | `TILT`, then `TILT · NO BONUS` | [CODE] |
| 2 | `NEW HIGH SCORE` | 360 steps after the game [CODE] |
| 3 | `WARNING` | 120 steps [CODE] |
| 4 | `BALL LOCKED · LAUNCH` or **`FIRST LIGHT · LAUNCH`** | From the catch until the second ball has left the chute, however long, also after a weak plunge |
| 5 | Start message of a mission | 180 steps [CODE] |
| 6 | `JACKPOT · LAST CHANCE` | The whole last chance [CODE] |
| 7 | `JACKPOT n` | 180 steps [CODE] |
| 8 | `DOUBLE DAWN MULTIBALL` [CODE], **`ALL JACKPOTS LIT`**, **`FIRST LIGHT n`** or **`FIRST LIGHT OVER`** | 180 steps; the three new ones 360 from the start or the end |
| 9 | `MISSION DONE n` | 180 steps [CODE] |
| 10 | `RANK UP X` | The 180 steps after 9 or 7 [CODE] |
| 11 | `BONUS n` | The tally [CODE] |
| 12 | `BALL SAVED` / `SKILL SHOT n`, the newer one | 180 steps [CODE] |
| 13 | `JACKPOT LIT n` after a relight or a start | 180 steps [CODE] |
| 14 | The three texts of the lock. `LOCK LIT AT THE SAUCER` **not while a catch starts First Light** | 360 steps or until used [CODE] |
| 15 | **`MISSIONS PAY DOUBLE`** | 180 steps on end, once. It waits for a free line from step 360 after the end on, and starts again when something covers it |
| 16 | `TIME UP` | 180 steps [CODE] |
| 17 | `BANK CLEARED n`, then `SWEEP n`, then `ORBIT n` | 180 steps [CODE] |
| 18 | `BACK TO ONE BALL` | 180 steps [CODE] |
| 19 | **`JACKPOT LIT n`** / **`SHOOT AN ORBIT`** in Double Dawn, while a mission runs | For as long as it is so |
| 20 | **`FIRST LIGHT AT SAUCER`** / **`FIRST LIGHT WAITS`** | For as long as it is lit, while playing |
| 21 | **`JACKPOT LIT n`** in Double Dawn, without a mission | For as long as it is lit |
| 22 | Attract and game-over prompts | [CODE] |
| 23 | empty, and then the hint | [CODE] |

- **The rule behind 19 to 21:** a text that stands for a state lies below every text about an event.
- **`FIRST LIGHT n` for 3 s**, so that 1.5 s are left when a jackpot of the last step covers it. It goes on into the tally and the next ball like `MISSION DONE n`, and so does `MISSIONS PAY DOUBLE` after it. A tilt and game over end both, and so does the next catch for First Light.
- **`MISSIONS PAY DOUBLE` is the one text that waits.** Every other covered message shows for what is left of its time, or not at all. *Changed on 2026-12-31 (R1-IN-05), it had steps 360 to 539 before: in 13 of 42 played First Lights it was covered for a part of them or for all. Both were served at the play session, and the user chose "Both from game 3 (Recommended)".*
- `ALL JACKPOTS LIT` ends with First Light and at a tilt.
- After the promotion the player reads `MISSION DONE n`, `RANK UP DAWNWARDEN` and then `FIRST LIGHT AT SAUCER`. The star blinks from the first step.
- **During First Light, between two jackpots, the line is empty** or says `BALL SAVED`. Nothing has to be done but shoot, and the mission line has the name, the count and the time.

## Sound Contract

Two new cues, 43 in all, at the end of `CUE_KINDS` [RES]. Numbers are starting points to tune by ear. "Rendered" is the highest sample of the cue alone [MEAS]; for comparison `doubleDawn` 0.40, `jackpot` 0.50.

| Cue | When | Recipe direction | Length | Peak (rendered) | Cap | Priority |
|---|---|---|---|---|---|---|
| `firstLight` | The second ball leaves the chute | A hum that wakes up, four notes that come on one after the other **and stay**, as the lamps do, and a wide chord when the rays light | 2.03 s | 0.50 (0.49) | 1 | **high** |
| `firstLightEnd` | The step of the end | Four bells that sink with the lamps, under a swell that closes. Soft, no growl: nothing is lost | 1.48 s | 0.45 (0.39) | 1 | **high** |

Layers (Hz at s; attack, hold, decay in s; dB):
- `firstLight`: sawtooths 98 and 196 at 0; 0.30, 0.55, 0.60; -10 and -12; low-pass 300 to 2400, q 0.8. Triangles 392 at 0, 523 at 0.20, 659 at 0.40, 784 at 0.60; attack 0.004, hold 0.80, 0.60, 0.40, 0.20, decay 0.30; -13. Chord: sawtooths 523 and 784 at 0.86865, 1047 at 0.867; 0.01, 0.35, 0.80; -7, -9, -9; low-pass 2400, q 0.9; sine 2093 at 0.867; 0.002, 0, 0.90; -12. *Changed on 2026-12-31 (R1-IN-04): 2 dB softer and two notes 1.65 ms later, so that the cue peaks at 0.49 at 44.1 and at 48 kHz, where it was 0.86 and 0.53. Both were served at the play session, and the user chose "Both from game 3 (Recommended)".*
- `firstLightEnd`: sawtooths 196 and 294 at 0; 0.03, 0.35, 0.80; -10 and -12; low-pass 2400 to 300, q 0.8. Sines 1568 at 0, 1319 at 0.16, 1047 at 0.32; 0.002, 0, 0.32; -5. Sine 784 at 0.48; 0.002, 0.10, 0.90; -5.

**Rules**
- **Voices:** all high caps together are 14 of 16 (12 today). One more would still fit and is not used [RES].
- **The catch that starts it** plays `saucerCatch` and `ballLocked`: the ball is held, launch the next one, as at a lock. It has no sound of its own.
- **When First Light is lit** nothing new sounds. `rankUp`, `jackpotUp` or `missionDone` of the same step says it.
- **The jackpot does not climb in First Light, because its value does not.** Instead **each shot has its own pitch**, in steps of a scale: saucer 0, a target 2, left orbit 4, right orbit 5 semitones (strength 0, 0.4, 0.8, 1 at `maxSemitones` 5). So the ear learns where it paid, and 13 of them are not all the same. In Double Dawn it climbs as before [11-UI].
- **Several jackpots on one step:** one `jackpot`, at the highest of their pitches.
- **Two close together:** the cap stays 1, the new one cuts the old one off within 5 ms [CODE]. 15% come sooner than 1.09 s after the last [RES]. Letting both ring would lay two chords a tone apart over each other.
- **Quiet time:** each jackpot goes on keeping `bankClear`, `lockLit`, `sweep`, `orbit` and `skillShot` quiet for 160 steps. `target`, `saucerCatch`, `ballSave`, bumpers and the tick are heard.
- `firstLight` and `firstLightEnd` are always heard, also beside a jackpot.
- **Tick** [CTX D-13]: `missionTick` when the shown second becomes 5, 4, 3, 2, 1. None at 0, none in the grace, none while the clock stands.
- **Silent:** the mission that ends at the catch (no `missionFail`), the end of the display's time, the end of the save, the handover (no `doubleDawn`).
- **Drains in First Light** are the row "Saved in multiball" of 11-UI: `ballSave` once per step, the drain line at 0.4, no shake, `BALL SAVED`. Then `launch` at strength 1 for each ball that starts.

## Frame Cost

Measured with `shots.mjs --pairs`, 1440x900, ten pairs, median of the paired differences [MEAS]. **The computer was at 60 to 97% load, so the numbers are too high and only their order can be used.** The limit is a matter of D-38.

| Change | Ratio 1 | Ratio 2 |
|---|---|---|
| The four stars, over `together` | +0.18 ms | +0.30 ms |
| **The whole table lit, with stars and rays, over `together`** | **+1.30** | **+1.25** |
| New payoff at the saucer against the old one | +0.76, again -0.07 | +0.55, again +0.47 |
| Table lit and two payoffs on one step, over `together` | +2.66 | +2.60 |
| Baking the lenses of the ten lamps that are still paths | -0.02 | +0.13 |

- **Do not bake those ten lamps:** it saves nothing that can be measured. The research named them as the thing to bake if the finale is too slow; this rules it out.
- **Cheap by design:** the stars are pictures, all other light is lamps that exist. No glow over the table, no picture of the lit table, no trail behind the balls, no larger particle pool.
- **If the user wants it cheaper after D-38,** in this order: the white core of the ring (one stroke per ring), then the three chevrons dark. Both change the look, so both need the user's word.

## Acceptance

Each line is yes or no. **P** = picture, **T** = test, **F** = frame measurement. Windows, fonts and "worst case" as in `11-UI-SPEC.md`.

**Lamps**
1. **T** 26 lamps. In every row of "Two looks" and every cell of "What each lamp does" exactly the named lamps have the named level, but for a light that the limit of three holds back (8).
2. **T** The star at the saucer blinks exactly while `getSaucerUse()` says `firstLight` and the game is playing. Otherwise it is steady at 0.4 for as long as First Light is lit, also in tilt and tally, and dark at game over and in a new game.
3. **T** No step has a star and a diamond at the same place with a target above 0.
4. **T** The start lights its 14 lamps in the order and on the steps given, all are at 1 from step 107 to the step of the end, but for a light that the limit of three holds back (8), and `addSunrise()` lights nothing from the catch to the end of the Double Dawn that follows.
5. **T** The end puts out stars and rays on step 0 and the other eight in the order given, dark by step 79. The arrows blink from step 0, "on" first.
6. **T** A tilt on any step from the catch to the end puts out everything that First Light lit within 15 steps, without an order.
7. **T** With reduced motion all lamps of the start have their target on step 0, and all of the end go on step 0.
8. **T** No lamp comes on more than three times in any 120 steps, in the property test, in the two games of `11-REVIEW.md` IN-01 and in games from Dawnwarden. Without the limit the test fails.
9. **T** The save ring is steady from the catch to 5,159 steps of the clock, blinks to 5,399 and is dark from 5,400 on, while a drain at 5,639 is still saved.
10. **T** The star lies clear of every other lens, of targets, bats and slings by the distances above. At level 0 it draws nothing, and the static layer is the same with and without it.
11. **T** `FIRST_LIT` equals no other palette value, has a contrast of at least 5 on `#151f43` and is used by the four stars only.
12. **P** At 1440x900, 812x375 and 345x700, with a ball beside a star: the star cannot be mistaken for the ball, a diamond, a sun or a ray, and 0.4 can be told from lit.
13. **P** The same in simulated protanopia, deuteranopia and tritanopia, by shape.

**Payoff**
14. **T** Each main shot throws one ring and 12 sparks at its own place, for the saucer, both orbits and each of the three targets; two on one step throw two at two places. In Double Dawn it is the saucer.
15. **T** `RING_JACKPOT` lives 48 steps with the widths and alpha given; every other ring is unchanged. No spark starts over the cup.
16. **P** At 812x375, 24 steps after the payoff, the ring is seen at each of the six places, at least 1 px wide and with a contrast of at least 3. The ball in the cup is not covered.

**HUD**
17. **T** (browser script) All windows, every new state, worst case, both fonts: no text passes its panel, touches another or moves panel or canvas.
18. **T** Each pair of messages follows the ranking. All have at most 23 characters. The comment at `StatusCode`, this table and the test agree.
19. **T** `FIRST LIGHT · LAUNCH` shows on every step from the catch to the start but under `WARNING`, also for a ball that waits 60 s and after a weak plunge.
20. **T** The mission line has the texts of its table. `data-frozen` is set exactly while the clock stands, never with `data-low`. The time never jumps.
21. **T** In Double Dawn with a mission running, `JACKPOT LIT n` or `SHOOT AN ORBIT` shows on every step on which no message of rank 1 to 18 does.
22. **T** While First Light is lit and the game is playing, its text shows on every step on which no message of rank 1 to 19 does. `LOCK LIT AT THE SAUCER` shows on no step on which `getSaucerUse()` says `firstLight`.
23. **T** Several jackpots on one step: one text with their sum, and the count goes up by their number.
24. **T** `FIRST LIGHT n` is the sum of all its jackpots, stands 360 steps and is followed by `MISSIONS PAY DOUBLE` after the first First Light of a game only.
25. **T** No hint from the catch until two balls are over.

**Sound**
26. **T** 43 kinds, 43 recipes, all different; the high caps together are 14. The first 41 have not changed.
27. **T** Start and end push their cue once. From the catch to the handover there is no `doubleDawn`, `missionFail`, `rankUp` or `jackpotUp`; the catch pushes `ballLocked`.
28. **T** Each step with jackpots pushes one `jackpot`, with the strength of the shot, or the highest of them. In Double Dawn the strength climbs as before.
29. **T** With both balls in the bumpers and a full pool, `firstLight`, `firstLightEnd` and `jackpot` play to their end; only a new `jackpot` cuts a `jackpot`.
30. **T** Five ticks, none at 0, none while the clock stands.

**Frame**
31. **T** The live frame with everything of First Light lit and two payoffs creates no gradient, sets no `shadowBlur` or `filter`, allocates nothing and ends at alpha 1 and "source-over".
32. **F** Times of `first-light-busiest`, `first-light-played` and `multiball-busiest` at pixel ratio 1 and 2, with the load beside them. If no quiet moment comes or a limit is passed, the user decides [CTX D-38].

**Only the user can judge** (play session, own words [CTX D-40])
- Whether First Light feels like the end of the story, the station with all its lamps on, and not like another multiball.
- Whether it is clear without explanation that the star at the saucer starts something, and that a dim star has to wait.
- Whether the stars say "shoot here" while two balls move, and whether both balls can be followed on the lit table.
- Whether the payoff is big enough now, in Double Dawn too, and not too much at 13 jackpots in 47 s.
- Whether the two sounds fit, whether a pitch for each shot is heard as such, and whether a jackpot that cuts off the last one sounds wrong.
- Whether the end is understood: lights out, both balls still in play, missions pay double.
- The self-start plunger (D-30).

**Pictures to show before and after:** a paid jackpot at steps 4, 12 and 24 at 1440x900 and 812x375 (UI-02); the status line of Double Dawn with a mission running (UI-01). New, without a "before": star that blinks, star that waits, start at steps 28, 60 and 108, whole table lit.

## UI Considerations

Applicable state considerations resolved: 10 covered, 5 backstop, 0 unresolved. The probe was run on 2026-12-30 over seven surfaces (star at the saucer, the three other stars, lit table, mission line, status line, payoff, sounds). Its word cues did not recognize the stars, the payoff and the sounds, so those four were sorted by hand. Each applicable point falls under a row below.

| Category | Element(s) | Status | Resolution / Reason |
|----------|------------|--------|---------------------|
| empty | Mission line, status line | ✅ covered | First Light without a jackpot says `0 JACKPOTS` and ends with `FIRST LIGHT OVER`. An empty status line between two jackpots is meant: the mission line has name, count and time |
| empty | Stars | ✅ covered | At level 0 nothing is drawn, not even a lens |
| zero-one-many | Count of jackpots | ✅ covered | `0 JACKPOTS`, `1 JACKPOT`, `13 JACKPOTS`; 99 at most |
| zero-one-many | Payoff | ✅ covered | One to six on one step: a ring for each, one text with the sum, one sound |
| partial | Star at the saucer, suns | ✅ covered | Lit but not next: steady at 0.4. "One of two" of the lock looks as in Phase 11 |
| partial | Launch of the second ball | ✅ covered | After a weak plunge `FIRST LIGHT · LAUNCH` stays, the time stands, the ball can be launched again |
| populated | Status line | ✅ covered | One message at a time by the ranking of 23 |
| overflow, long-text | Status line, mission line | ✅ covered | 256 pages without a problem. The longest new text has 22 characters, 23 are reserved |
| loading, error | Lamps, HUD, sounds | ✅ covered | Nothing loads and nothing new is stored. Pictures are baked on resize |
| missing element, rules off | Stars, texts, sounds | ✅ covered | Without a saucer, or with the switch of D-31 off, nothing of First Light shows or sounds. The looks of D-28 and D-29 do not hang on that switch |
| state map | Lamps at the saucer | 🧪 backstop | { statement: "Star, suns, rays and diamond at the saucer follow the table for every combination of First Light, lock, jackpot, mission, tilt and tally", verification: backstop } |
| reduced motion | Start and end | 🧪 backstop | { statement: "With reduced motion the lamps of First Light come on and go out together, and points and times are the same", verification: backstop } |
| blink load | Star, arrows, goal lamps, save ring | 🧪 backstop | { statement: "Lamps that blink at the same time while First Light is lit or ends do not feel restless", verification: backstop } |
| two moving objects | Balls on the lit table | 🧪 backstop | { statement: "Both balls can be followed at speed with the whole table lit and a payoff on it", verification: backstop } |
| sound mix | Jackpots close together, over bumpers | 🧪 backstop | { statement: "Each jackpot of First Light is heard clearly, also when it cuts off the one before", verification: backstop } |

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| none | none | not applicable: Tool is none and no dependency is added |

## Notes for Others

- **What this contract needs from the rules** besides the getters named in the research: the age of start and end, whether the clock stands, the number of jackpots, their sum on this step and in all, the element ids of the jackpots of this step, and whether this end was the one that raised the missions' value.
- **Readers of the phase `locked`** have to ask which kind it is (Pitfall 4 of the research): suns, status, mission line, `data-frozen`.
- **Tests that change on purpose** besides the list in the research, because the marks are new lamps: the count of lamps, "the last ones" in the sunrise test, `toLens()`, and the check that no glow reaches another lens, which has to leave out a star and a diamond at the same place.
- **The look tools** of Phase 11 need two changes for this phase's copy: the scenes with stars, and HUD states with the new texts.

## Sources

| Source | Used for |
|--------|----------|
| `12-CONTEXT.md` | D-01 to D-30, D-33, D-38, D-40 |
| `12-RESEARCH.md` | Two looks for "lit", the lamps D-21 leaves out, order of the rules, number and pace of jackpots, voices, limit of three, frame |
| `11-UI-SPEC.md`, `11-UI-REVIEW.md`, `11 look/LOOK.md` | The contract extended here, UI-01, UI-02, UI-04, how frames are measured |
| `src/` at `9ecb8a2` | Lamps, renderer, effects, particles, status chain, observer, recipes, geometry |
| Scratch copy, 2026-12-30 | All values marked [MEAS] or [SEEN] |
| User input | None for this contract. D-26 is the user's decision of 2026-12-28 |

## Checker Sign-Off

- [x] Dimension 1 Copywriting: FLAG, worked in: long messages over the lasting text, the lit-lock text that named the wrong result, `LAUNCH THE BALL` in the mission line
- [x] Dimension 2 Visuals: FLAG, worked in: acceptance 1 and 4 allow for the limit of three
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: FLAG, accepted: the 6px of Phase 10 is not a multiple of 4, unchanged since then
- [x] Dimension 6 Registry Safety: PASS
- [x] Dimension 7 Inventory Provenance: PASS

**Approval:** approved 2026-12-30 by gsd-ui-checker, no blocker. The three notes were worked in afterwards and not checked again. ΔE, contrast, clearances, sound peaks and frame times were not recomputed by the checker
