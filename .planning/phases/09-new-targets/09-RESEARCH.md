# Phase 9: New Targets - Research

**Researched:** 2026-12-24
**Domain:** new table elements, held ball and rules on the approved 0.10 m table (Planck.js 1.5.1, TypeScript, Vitest)
**Confidence:** HIGH for geometry, mechanisms and proof method (measured on today's code). MEDIUM for how it feels, which only the user can judge.

**How to read the claims**

| Tag | Meaning |
|---|---|
| **[M]** = `[VERIFIED: measured]` | Run on 2026-12-24 on a scratch copy of the code at `8bff2fa`, Planck 1.5.1, 0.10 m ball. The setup is under "How it was measured" |
| **[C]** = `[VERIFIED: file:lines]` | Read in today's code |
| `[ASSUMED]` | Estimate or proposal, not measured |

No external source was needed: no new package, and every open question was about this table.

<user_constraints>
## User Constraints (from CONTEXT.md)

> Status: `/gsd-discuss-phase` ran with `--auto`. Claude picked every option and the user confirmed none. These are working defaults. Where a measurement contradicts one, see "Decisions the measurements contradict".

### Locked Decisions

All points, times and counts are starting values in `src/game/tuning.ts`, to be tuned by playing. Times are fixed steps at 120 Hz, never wall clock.

#### Drop-target bank
- **D-01:** Three targets stand on the left wall in the reserved space (`RESERVED_SPACE.dropBank`), shot from the right bat. They can be hit in any order. A hit drops the target at once, and it stays down.
- **D-02:** Only a real hit on the front face drops a target. A ball that brushes the top edge or trickles down the wall neither drops one nor scores.
- **D-03:** A launch must not knock a target down. A full plunge comes down the left orbit, whose mouth is right above the bank, so research must measure where launched balls meet it before the bank's shape is fixed. If the bank changes the path of a full plunge, report the change to the user.
- **D-04:** Points: 1,500 per target, 12,000 for clearing the bank. Every clear pays the same in this phase.
- **D-05:** The bank rises about 0.75 s after the clear, all three together. It also rises for each new ball and each new game, and not on a ball-save re-serve. If a ball is in the way, the reset waits until the space is clear and has no timeout.
- **D-06 (COMBO-02):** A sweep is two or more targets dropped by one shot: each drop within about 0.5 s of the one before, with no bat touched in between. It pays 5,000 for two and 10,000 for three, on top of the target and bank points.

#### Spinner, orbits and the lit spinner
- **D-07:** The spinner spans the right orbit lane at `RESERVED_SPACE.spinnerY`. It is a sensor and never pushes or slows the ball.
- **D-08:** One full turn is one spin: it scores once and ticks once. The number of turns follows the ball's crossing speed and dies away naturally. Aim for about 6 to 8 turns on a good shot, 1 or 2 on a slow roll, and never more than 12. A second pass raises the spin to the higher value and does not add to it.
- **D-09:** Points: 100 per spin, 1,000 per spin while lit.
- **D-10 (COMBO-01):** Either inlane lights the spinner for about 6 s, and the lamp blinks for the last 2 s. Another inlane pass restarts the time and does not add to it. A drain or a tilt ends it. The left inlane is the natural combo, because it feeds the left bat, which shoots the right orbit.
- **D-11 (ORB-01):** An orbit counts when the ball travels up through the lane past its sensor, on either side, for 5,000. Coming down never counts, so a shot around the top counts once and a launch never scores an orbit.
- **D-12 (SPIN-02):** The skill shot ignores the spinner and both orbit sensors completely. Spins during a launch still score their points. Every other switch, the drop targets and the saucer included, ends the skill shot as before (v1.0 D-03).

#### Saucer
- **D-13:** Prototype at the reserved place (1.45, 4.35). It stays in the center unless the measurements speak against it, because missions, lock and jackpot will all go through it and both bats reach it (38 and 39 of 144 flips).
- **D-14:** Aim decides a catch, not a hidden speed rule. A shot through the middle of the cup at normal flip speed is caught, and a ball that only clips the rim rolls on. Target: at least 90% of on-line shots across the measured range of shot speeds. Balls falling from above follow the same rule.
- **D-15:** Limits that decide the place: the drain bot's mean ball time and the share of catches that no flip aimed must be measured with and without the saucer. If more than about half of the catches are unaimed, or the drain rate the user approved clearly shifts, shrink or move the saucer. Do not add a rule for the direction of travel.
- **D-16:** The hold lasts about 1 s: the ball sits visibly in the cup, and for the last 0.5 s the lamp swells and a tone rises. The lamp does not strobe; the 2 Hz blink limit stays. The hold length is a parameter, because Phase 10 needs a longer one.
- **D-17:** The eject is the same every time, with no random part, and goes to the left bat slowly enough to be trapped or shot at once. From there the player has the spinner and the right orbit. Seeded tests vary the speed and angle around it: none may go straight down the drain or straight back into the cup.
- **D-18:** Each catch pays 2,500 in this phase.
- **D-19:** While the ball is held, the bats stay live, a nudge counts toward tilt but does not move the ball, ball search ignores the ball, and the ball-save timer stands still. After a tilt the eject comes as usual, without points, and the ball drains.
- **D-20:** The ball ledger in `GameSession` (each ball is on the plunger, in play or held) lands as its own refactor with one ball, proven by bit-identical replays, before any saucer code. — **Reversibility:** costly — serving, draining, ball save, ball search and nudge all read it afterwards, and Phase 11 builds on it.

#### Look, sound and messages
- **D-21:** Each new element has its own color. Red stays with the drain alone, and no color already in use gets a second meaning. The one exception is on purpose: the lit spinner uses the inlane teal, so cause and effect share a color.
- **D-22:** Moving parts move: a target slides down into a dark slot that stays visible, the bank rises with a short travel, the spinner plate turns with the angle the rules use, and the held ball is seen sitting in the cup.
- **D-23:** Lamp language for all new lamps: off means nothing to gain, blinking means shoot it now or it is about to end, steady means on.
- **D-24:** The status line shows only `BANK CLEARED 12,000`, `SWEEP 5,000` or `SWEEP 10,000`, and `ORBIT 5,000`. All fit the 23 characters. If a sweep also clears the bank, the bank message wins and both awards pay. Single targets, spins and catches have light and sound only.
- **D-25:** The voice pool gets priorities before any new sound. When it is full, the least important voice goes first, then the oldest. Tilt, drain, game over, high score, skill shot and bank clear rank highest; bumper, sling and spinner tick lowest. The spinner tick may hold at most 2 voices, and its pitch follows the spin speed.
- **D-26:** The five look findings of Phase 8 are fixed here, in drawing code only, along the lines of `08-UI-REVIEW.md`: the save's kick is no longer drawn in the bats' color (UI-01), the unlit bar becomes visible (UI-02), its glow ends short of the bats (UI-03), the white streak goes (UI-04), and the stars inside the cabinet are dimmed (UI-05). The user approved the old look, so show before and after at the last play session.

#### Proving that approved play still holds
- **D-27:** `replay-v11.test.ts` and `approved-table.test.ts` keep their stored files untouched. The replays run on the table without the Phase 9 elements, where they must stay bit-identical. That proves that nothing old changed, and any difference on the full table then comes from the new elements. The planner checks that this works with the way replays build their world. If it does not, each difference is explained in writing. — **Reversibility:** costly — every later phase inherits this method.
- **D-28:** The full table gets its own set of recordings in a new folder, made only after the user has approved it.
- **D-29:** The gap table, trap sweep, soaks and drain bot run with the targets up and with the targets down. The cross-shot cap (30 contacts, 2 knocked down; 17 and 0 today) is measured again with the bank and raised only with a reason.

#### Process
- **D-30 [informational]:** Build order from the roadmap: spinner and orbit sensors, drop bank, combos, ball ledger, saucer.
- **D-31 [informational]:** The user plays twice: once when the saucer prototype has numbers, to settle its place, catch and eject, and once at the end with everything in, at 60 and 144 Hz. Neither answer may be filled in automatically. An automatic chain stops there and waits for the user's own words.
- **D-32 [informational]:** Every review finding is fixed, or names the phase that takes it, before the phase closes.

#### Review rows taken along
- **D-33:** 06.2 WR-01: a ball that ball search gives up no longer plays the drain sound and apron flash at the drain. It gets its own quiet cue where the ball was. WR-03 (two resets that never do anything) and IN-02 (the give-up path tested on the real table) are settled with the ledger refactor.
- **D-34:** 07 IN-10: the composition of `main.ts` moves into one shared function before the wiring changes, and `ball-size.test.ts`, `replay-scenarios.ts` and `scripted-game.ts` use it.

### Claude's Discretion

- How bouncy a standing target is. Start with the wall material and tune by feel.
- Exact colors, shapes and animation lengths. The UI contract settles them within D-21 to D-23.
- Sound recipes, particles and shake for the new hits, within the existing limits and reduced motion.
- Rim shape and capture radius of the saucer, from the prototype.
- Exact height of the orbit sensors inside the reserved lanes.

### Deferred Ideas (OUT OF SCOPE)

- Drop targets, spins and orbits in the end-of-ball bonus: Phase 10, together with the rank multiplier. The "BANKS" row there means the rollover lanes, so the wording needs a look once a drop bank exists.
- A drop bank that lights the lock, and a jackpot at the saucer: Phase 11.
- Longer hold for a mission start: Phase 10. Only the parameter is prepared here.
- Whether the higher scores need a new high-score key: Phase 10, once the mission points are set.

</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| TARG-01 | Player can knock down each of three drop targets; a hit scores, animates and sounds, and the target stays down | Bank and guide geometry, hit rule, filter toggle (Patterns 2 and 3) |
| TARG-02 | Clearing the bank pays more, then it resets; also for each new ball, not on a re-serve, never into a ball | Reset rule (Pattern 3), trap sweep in all 8 up/down states |
| SCOOP-01 | Saucer holds the ball, warns, ejects toward a flipper; seeded ejects never drain straight | New place (1.45, 4.65), swept capture, eject (-0.85, 0) m/s (Pattern 4) |
| SPIN-01 | Spinner in the right orbit; each turn scores and ticks, faster shots spin longer, ball not slowed | Spin model with numbers (Pattern 5), no physics fixture (Pattern 1) |
| SPIN-02 | Launching past the spinner or an orbit sensor never ends or awards the skill shot | Holds 51 to 56 cross the spinner before any switch, so the exemption is needed |
| ORB-01 | Score for completing an orbit on either side | Sensor at y 1.75 on both sides plus the "no bumper since the bat" rule (Pattern 6) |
| COMBO-01 | Inlane lights the spinner for a short time | Pure step-clock module, same pattern as `BallSave` |
| COMBO-02 | Sweep bonus for two or more targets with one shot | 0.5 s chain confirmed by the measured gaps |
</phase_requirements>

## Summary

All five elements work on the approved table, and the proof method of D-27 works. Two default places or rules do not hold up, and one part is missing from the plan so far:

1. **The saucer belongs at (1.45, 4.65), not (1.45, 4.35).** At the reserved place half of the catches come from balls no flip sent there (48 to 52% direct), and the drain bot's balls last about 23% longer than today. Both limits of D-15 are broken or touched. 0.30 m further down the same axis, 62 to 67% of the catches are direct, both bats reach it more often, and the ball time stays within 3% of today's. [M]
2. **The bank needs a guide wall above it.** Every full plunge rolls down the left wall at 4.2 m/s, right onto the top of the bank. Without a guide it bounces into the bumpers. The shape of the guide decides everything: a smooth, natural-looking one sent 42 to 45% of the full plunges down the drain untouched, and a slightly steeper one sent all of them there. One slope (0.21) keeps today's result: left inlane, then the left bat at 2 to 4 m/s. [M]
3. **"Counts on the way up" is not enough for an orbit.** Bumpers throw balls up the left lane: in bot play only a third of the upward passes there were the first since a bat touch. Counting only when no bumper or sling was hit since the last bat contact makes 172 of 174 counted shots real ones, and no launch scores. [M]

**Primary recommendation:** Build spinner, orbits and saucer without any physics fixture (rules test the ball's swept path), so the approved play stays bit-identical with them on the table. Only the bank and its guide are solid. Ship the geometry in "Numbers to plan with" and let the user judge the saucer place and the changed full plunge at the first play session.

### Numbers to plan with

Starting values; all go to `spec.ts` or `src/game/tuning.ts`.

| What | Value | Why |
|---|---|---|
| Guide wall (new, solid, always up) | open path (0, 1.8167), (0.07, 2.15), (0, 2.15); slope 0.21 | Keeps the full plunge on its way to the left bat |
| Targets | three open paths from the wall: `(0,a), (0.07,a+0.02), (0.07,a+0.18), (0,a+0.20)` with a = 2.18, 2.41, 2.64 | 0.20 m tall, 0.03 m apart, 0.07 m deep, inside the reserved space |
| Hit rule | speed into the face at least 1.5 m/s, and the contact normal does not point up more than 0.3 | Real shots arrive at 4.5 to 15 m/s |
| Sweep chain | 60 steps | Covers the natural cluster of gaps, which ends at 55 |
| Bank reset | 90 steps after the clear | D-05 |
| Spinner line | y 1.6, ball center crossing 2.2 < x < 2.95 | A ball in the chute runs at x 3.05 |
| Orbit lines | y 1.75 on both sides, x below 0.7 and 2.2 < x < 2.95 | A higher right line misses shots that drift over the chute |
| Saucer | center (1.45, 4.65), capture radius 0.10 | See above |
| Hold | 120 steps, warning in the last 60 | D-16 |
| Eject | velocity (-0.85, 0) m/s | Between the two measured speeds 0.8 and 0.9: lands about 0.17 m along the left bat after 0.57 s at 2.4 m/s |

## Decisions the measurements contradict

| Decision | What was measured | Proposed change |
|---|---|---|
| **D-13**, saucer at (1.45, 4.35) | Direct catches 50%. Ball time 15.6 s against 12.7 s today (+23%), untouched drains 10.9% against 14.2% | Move to **(1.45, 4.65)**: direct 62%, 13.1 s (+3%), untouched 15.0% |
| **D-11**, "coming down never counts ... a launch never scores an orbit" | Of the 81 possible launches, holds 58, 59, 63 and 65 cross an orbit line upward before any bat touch, always after 1 to 4 bumper hits. In bot play 650 upward passes on the left contained only 211 first ones since a bat | Add: a bat must have touched the ball, no bumper or sling since then, and one award per bat touch |
| **D-01 / reserved space**, bank inside x 0 to 0.07, y 2.18 to 2.84 | The bank fits, but not without a guide above it | Add the guide wall. It reaches at most 0.018 m into the reserved left orbit lane, between y 1.817 and 1.9. The lane still takes 63 of 549 test flips cleanly over the top |
| **pads.test.ts**, nothing solid within 0.8 m of the saucer | At (1.45, 4.65) the raised bat tips are about 0.59 m away (computed, not measured) | Change the limit to 0.5 m in the same plan that moves the place, and say why |

**To report to the user under D-03.** The full plunge changes a little. Today it goes through the left inlane at 2.13 s, off the sling, and reaches the left bat after 2.62 s at 2.9 m/s, 0.31 m along. With guide and bank it brushes the sling first, goes through the same inlane at 2.23 s and reaches the left bat after 2.60 s at 3.6 m/s, 0.20 m along. Only holds of 76 steps and more change; 75 and below never touch the guide. [M]

**Confirmed as they are:** D-02, D-06, D-08, D-12, D-17 (with the new eject), D-20, D-27, D-29.

## Answers with numbers

### 1. Launches

All 81 hold lengths, bats at rest [M]:

| Hold (steps) | Path | Meets |
|---|---|---|
| 0 to 50 | Falls back onto the plunger | Nothing. Never leaves the chute, so the spinner does not see it (x 3.05) |
| 51 to 56 | Over the top right corner, down the right orbit | **Crosses the spinner downward at 2.6 to 3.1 m/s before any switch.** With finer steps in launch strength it happens in 58 of 321 launches. All downward passes: 0.8 to 3.5 m/s |
| 57 to 59 | Right top lane, bumpers | Holds 58 and 59 later cross an orbit line upward, off a bumper |
| 60 to 62 | Middle top lane | Nothing new |
| 63 to 67 | Left top lane | Holds 63 and 65 later go up the left lane, off a bumper |
| 68 to 75 | Down the left orbit, x 0.13 to 0.45 at y 1.2 | Crosses the left orbit line downward. Misses the bank |
| **76 to 80 and longer** | Down the left wall, x 0.105, 4.2 to 4.5 m/s at the bank | **Every one meets the top of the bank** |

- No launch crosses an orbit line upward before its first scoring switch (0 of 321). D-12 needs exceptions for the spinner and orbit switches only.
- Nine recorded replays with the bank standing: `game` changes from step 1351, on its second launch, a full plunge; everything before is identical. `ball-search` and `nudge` change by about 0.0001 m or less at first, and `soak-cases` in one case with CCD off, although no ball meets the bank there: extra wall fixtures change the order in which the engine solves contacts. The other five stay identical.

**What the top of the bank does to a full plunge** (300 bot balls per shape with holds 76 to 80; 238 full plunges for the S-curves) [M]:

| Top | First bat | Drained untouched | Mean ball |
|---|---|---|---|
| No bank (today) | left, 2.9 to 3.8 m/s | 0% | 14.3 s |
| No guide, bank 0.07 / 0.05 / 0.04 m deep | thrown into the bumpers with 5 to 7 m/s | 15 / 8 / 10% | 15.2 / 15.5 / 14.1 s |
| Smooth S-curve from y 1.4 or 1.7 | right | 31 to 45% | 3.7 to 6.9 s |
| Straight, slope 0.26 | mixed | up to 40% | 10.2 s |
| Straight, slope **0.38 to 0.42** | **none: straight down the drain** | 80 to 100% | 1.9 s |
| Straight, slope 0.28 to 0.36 | left bat directly, 5.7 m/s, no inlane | 0% | 12.7 to 14.0 s |
| **Straight, slope 0.21, to (0.07, 2.15)** | **left inlane, left bat, 2.1 to 3.8 m/s** | **0 of 300** | **14.0 s** |

- Slope 0.21 holds for all five real holds with bats flipped at eight different moments (40 of 40), and for 88 of 91 in-between strengths. No target was ever touched. It is a narrow window: 0.20 and 0.24 are clearly worse. Any change to depth, height or slope needs the same test again.
- **Fallback:** slope 0.32 works for every strength (91 of 91, 40 of 40) but skips the inlane and arrives faster. Then a full plunge no longer passes a switch before the left bat, so the skill shot stays armed into play.
- Standing or fallen targets do not matter to the launch, because the guide stays up.

**The bank in play** (3,200 bot balls each): mean 12.05 s ± 0.21 with bank and guide against 12.66 ± 0.22 today, untouched 15.0% against 14.2%. A small loss at the edge of the noise. [M]

### 2. Saucer

**Shots.** Direct shots cross the cup at 12.4 to 14.6 m/s from the first grid, 5 to 14.7 m/s with weaker flips. A ball moves up to 0.12 m per step, so a test of the position at the end of a step misses 9% at radius 0.08 and 4% at 0.10. A test of the whole path of the step misses none (339 of 339 at 0.10). So the rule "the ball's center passes within the capture radius" meets the 90% goal by construction, and aim alone decides. No speed rule and no solid rim is needed. [M]

**Place and radius.** 3,200 bot balls per row, 1 s hold, ball time without the holds [M]:

| Setup | Mean ball | Untouched | Catches per ball | Direct from a bat |
|---|---|---|---|---|
| Today, no new elements | 12.66 s ± 0.22 | 14.2% | | |
| Bank and guide only | 12.05 ± 0.21 | 15.0% | | |
| + saucer (1.45, 4.35), radius 0.06 | 14.6 | 11.7% | 0.63 | 52% |
| + saucer (1.45, 4.35), radius 0.08 | 15.6 | 10.9% | 0.85 | 50% |
| + saucer (1.45, 4.35), radius 0.10 * | 16.5 | 10.4% | 1.05 | 49% |
| + saucer **(1.45, 4.65)**, radius 0.06 | 12.8 | 15.0% | 0.53 | 67% |
| + saucer **(1.45, 4.65)**, radius 0.08 | 12.9 | 15.0% | 0.70 | 66% |
| **+ saucer (1.45, 4.65), radius 0.10** | **13.1** | **15.0%** | **0.90** | **62%** |

\* measured with an earlier guide (slope 0.22).

- "Direct" means nothing solid was hit between the last bat contact and the cup. The bot does not aim, so a person's share should be higher `[ASSUMED]`.
- Shrinking the cup does not help at 4.35: the direct share stays at 50%. The place decides, not the size.
- Flips that pass within 0.09 m, of 220 per bat: 41 and 45 at y 4.35, 53 and 48 at y 4.65.
- Places off the axis reach 75% direct, for example (1.15, 4.85), but one bat then has five times as many shots as the other. For missions, lock and jackpot the axis is better.
- A cup nearer to the bats is easier to hit. Whether it is too easy is for the user.

**Eject.** 121 variations of speed and angle per row, first with idle bats, then with the left bat held up [M]:

| From | Velocity | ±10%, ±5° | ±20%, ±10° | ±30%, ±15° |
|---|---|---|---|---|
| (1.45, 4.65) | (-0.8, 0) | all on the left bat, 121 trapped | all, 119 | all, 100 |
| (1.45, 4.65) | (-0.9, 0) | all, 121 | all, 121 | all, 115 |
| (1.45, 4.35) | (-0.7, 0) | all, 121 | all, 121 | all, 110 |
| (1.45, 4.35) | (-1.0, 0) | 9 of 121 never touch a bat | 3 to 4 | |

- Use (-0.85, 0) from (1.45, 4.65). Never aim at the hinge: a ball that hits the wall end beside it can hop over the bat into the drain, as the last row shows.
- None of these variations came back to the cup. In bot play 11,520 ejects gave 0 straight drains and 0 returns before a bat touch.
- With dead bats (tilt) the ball touches the bat and drains within 1.8 s, in 55 of 55 variations. So a tilt with a held ball cannot hang.
- The shot from a trapped ball to the right orbit is there but narrow: 6 of 151 flip steps in a row, a 50 ms window.

### 3. Spinner

Crossing speeds at y 1.6 [M]: clean shots 6.4 to 11.4 m/s (median about 9.7), all upward passes from the left bat 1.6 to 12.2 (median 8.5), launches 0.8 to 3.5 (median 2.8), bot play median 2.8.

Model: `rate = 1.35 * min(speed, 13)` turns per second; each step `angle += rate / 120`, `rate *= 0.988`; stop below 0.8. The angle starts half a turn on, so the first turn counts early.

| Speed (m/s) | 0.8 | 1.6 | 2.8 | 3.5 | 4.7 | 7 | 8.5 | 9.7 | 11.3 | 12.2 | 13 and more |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Turns | 0 | 1 | 2 | 3 | 4 | 6 | 7 | 9 | 10 | 11 | 12 |

The spin lasts at most 2.1 s and the closest ticks are 58 ms apart, so two voices are enough `[ASSUMED]` if a tick is as short as today's 30 ms bonus tick. A second pass sets the rate to the higher of the two.

### 4. Orbits

549 aimed flips per bat, crossing y 1.75 upward [M]:

| Lane | Upward passes | No bumper or sling since the bat | Of those over the top | With a bumper before | Of those over the top |
|---|---|---|---|---|---|
| Right, from the left bat | 157 | 109 | **109** | 48 | 16 |
| Left, from the right bat | 92 | 64 | **63** | 28 | 16 |
| Left, from the left bat | 20 | 0 | | 20 | 2 |
| Right, from the right bat | 49 | 1 | 0 | 48 | 3 |

- The height hardly matters on the left. On the right a high line loses shots, because they drift over the open top of the chute: of 138 completed shots 138 cross at y 1.85, 136 at 1.6, 107 at 1.2 and 82 at 1.0. Hence 1.75 for both.
- One award per bat touch, or a ball that bounces up again counts twice.

### 5. Sweep

793 flips from the right bat, targets not reset [M]: 271 dropped at least one target. 37 of those (14%) dropped two or more before the next bat touch, one dropped all three. Steps between the drops: 6 times 0 (a hit between two targets), 14 times 24 to 30, 5 times 46 to 55, then 67, 72, 74 and a long tail to 522. **60 steps catches 25 of 38 and ends in the gap.** D-06 describes it well. Triple sweeps will be rare.

Contacts on the face in bot play: 24 below 0.5 m/s, 3 between 0.5 and 2, 84 above 2. So 1.5 m/s separates a hit from a ball rolling down.

### 6. Proof method (D-27)

**It works.** With the new elements left out, all 36 tests of `replay-v11` and `approved-table` pass. [M] What has to change:

| File | Today [C] | Change |
|---|---|---|
| `src/table/spec.ts:545` | one `TABLE_SPEC` | `V11_TABLE_SPEC` (today's list, untouched) and `TABLE_SPEC`, which inserts the new elements before the two mounts |
| `src/harness/scripted-game.ts:148` | `new PlanckWorld()` | takes the table as a parameter. The `game` replay passes `V11_TABLE_SPEC`; `game.determinism.test.ts` plays the full table |
| `src/harness/replay-scenarios.ts:316, 363, 432, 516, 653, 748` | `TABLE_SPEC` or the default world | `V11_TABLE_SPEC`, also inside `withV1LowerTable(...)` |
| `src/harness/root-shot-v1.test.ts:42` | `withV1LowerTable(TABLE_SPEC)` | `V11_TABLE_SPEC`. With the bank it gives 10 of 139 instead of 10 of 142 |
| `src/sandbox/main.ts:145` | names `TABLE_SPEC` | nothing |
| `approved-table.test.ts` | default parts of `TABLE_SPEC` and `tuning.ts` | nothing. It passes on the full table and proves that no approved element or value was moved |

Add one test: the ids of `V11_TABLE_SPEC` are exactly the `element` names stored in `approved-table.jsonl`, in order. Without it somebody could make a replay pass by removing an element from the replay table.

**Stronger than D-27 asks.** With spinner, orbits and saucer resolved but without fixtures, the replays pass on the table that holds them. With them as ordinary Planck sensors, 12 of 150 bot balls took another path, because the extra fixtures change the solver's order. So build them without fixtures and keep a second replay run, "full table without guide and bank", as a permanent test. It also proves SPIN-01's "the ball is not slowed".

The rules must stay silent when an element is missing, since the replays run the new code on the old table.

### 7. The one-ball ledger

Places in `src/game/game-session.ts` that assume one ball [C]:

| Lines | What it reads | With the ledger |
|---|---|---|
| 255, 258 | `active`, one `drained` slot | ledger entries with a role; a fixed-size drain list, handled in ascending id |
| 1026 to 1028 | listener records only the active ball | every ball in the ledger |
| 452 to 486 | a drain ends the turn | the turn ends when no ball is left in the ledger |
| 493 to 523, 736 to 748 | backstop, grace, `trySave` | per tracked ball |
| 617, 681 to 689 | save timer follows `activeBallX()` | the ball in play; stands still while it is held |
| 609 to 615, 692 to 700, 921 | rest test, hint, skill-shot reopening | the ball with role `plunger` |
| 636 to 672 | ball search follows `active` | skips a held ball |
| 573 to 579 | nudge pushes every ball | skips a held ball |
| 930 to 932 | `activeBallId`, read by `main.ts:307` for the launch | the ball on the plunger |
| 991 to 1017 | `serveBall()` and `reServe()` both add a ball | one private `feedBall()`; only `serveBall()` resets the player's ball |
| 529 to 545 | game over clears `active` | ledger empty |

Order of steps. After each one: `npx vitest run src/harness/replay-v11.test.ts` (about 5 s) and `src/game`.

1. One shared composition function (D-34), used by `scripted-game`, `makeRules` in `replay-scenarios` and `ball-size.test.ts`. No other change.
2. Add `src/game/ball-ledger.ts` beside `active`, written but not read, with the invariant test: ledger size equals `world.getBalls().length`, `bonus` and `game-over` mean an empty ledger.
3. Drain list and end of turn read the ledger.
4. Save, grace and `trySave`.
5. Plunger, rest test and hint.
6. Search and nudge. Here WR-03 (remove the two resets that never do anything, lines 588 and 1013), IN-02 (a give-up test on a real table) and WR-01 (a counter for given-up balls, with the ball's last place) are settled.
7. `feedBall()` split; remove `active`.
8. Only then the role `held`.

Nothing may change the order of `removeBall`, `addBall` and `applyImpulse`; that is all the replays see.

Roles: `plunger` from the serve until the ball clears the chute (the same test as `BallSave.update`, `ballX + BALL_RADIUS_M < CHUTE_X`), and again when a ball rests in `PLUNGER_ZONE`; `inPlay`; `held`.

### 8. Closed lists, by file

`ElementKind` today [C: `src/table/spec.ts:36-37`]: `"wall" | "chute" | "drain" | "bumper" | "slingshot" | "lane" | "rollover" | "flipper" | "post"`. `SwitchKind` [C: `src/game/reactive-elements.ts:119`]: `"bumper" | "slingshot" | "rollover" | "lane"`.

| List | File | Does the compiler catch a missing kind? |
|---|---|---|
| Kinds | `table/spec.ts:36-37`, exclusions at 68 and 92 | source |
| Validation | `table/resolve.ts:255-360` | no |
| Fixtures | `physics/planck-world.ts:453-505` | no. Must skip the fixture-free kinds and keep each fixture by id |
| Flash times | `render/flash.ts:47` | **yes** (Record) |
| Debug colors | `sandbox/debug-draw.ts:91` | **yes** (Record) |
| Static bake | `render/static-layer.ts:441-489` | **yes** (`never`) |
| Live flash and drawing | `render/table-renderer.ts:380-409` | **no**: `default: break` drops a new kind silently |
| Particles, shake | `render/effects.ts:126-143`, `onKick`, `onSensor` | no |
| Lamps | `render/lamps.ts:99` (`LAMP_COUNT = 9`), `buildLampShapes`, attract chase | no |
| Passive flash | `render/contact-flash.ts` (walls, chute, bats only) | no; correct to leave targets out |
| Switches | `reactive-elements.ts:119`, `KickerKind` 229, `SensorKind` 258 | source |
| Bonus | `game/bonus.ts:71-84` | **no**: a `void` switch without default. Add the new kinds explicitly, they count nothing in this phase |
| Skill shot | `game/skill-shot.ts:96-100` | no. Return 0 before `this.phase = "off"` for spinner and orbit |
| Feedback interfaces | `ReactiveFeedback` (`reactive-elements.ts`), `FxSink`, `CueFeedback` (`app/cue-queue.ts`) | partly |
| Cues | `app/cue-queue.ts:29-69`: the union and a separate `CUE_KINDS` array | the array is checked by a test only (18 kinds) |
| Sounds | `audio/recipes.ts` `RECIPES` | **yes** (Record); a test wants a distinct sound per kind |
| Game events | `sandbox/presentation-observer.ts` | no |
| HUD status | `ui/hud.ts:143`, `statusText`, the priority chain, `HudSource` | partly |
| Harness | `soak.ts:674` (walls read once per case), `table-gaps.ts:321` `playArea`, `pads.test.ts:246`, `scripts/check.mjs` activity lists | no |

Tests that pin counts and must be updated on purpose: `cue-queue.test.ts:165` (18), `lamps.test.ts:657` (9), `flash.test.ts:139` (highest id 610), the layout inventory in `table-world.test.ts:339`, all of `pads.test.ts`, and `skill-shot-e2e.test.ts` "a full plunge is never a skill shot": the ball now brushes the sling without scoring first, and the test takes any sling contact for a switch. In a full unit run with the bank in place nothing else failed, except the replay comparisons and `root-shot-v1` above. [M]

## Architectural Responsibility Map

The whole game runs in the browser, so the tiers here are the layers of the code.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Places and shapes | Table spec | Resolver | One source for physics, drawing and tests |
| Element on/off, hold and release | Physics adapter (`PlanckWorld`) | | The only file that touches Planck |
| Hits, spins, orbits, combos, catch | Rules (`src/game`, pure modules on the step clock) | `ReactiveElements` calls them | Same pattern as `BallSave` and `SkillShot` |
| Which ball is where | Session (ledger) | | Serving, draining, save, search and nudge all read it |
| Sound, lamps, particles, HUD | Presentation | | Reads getters and cues, never writes rules |
| Containment, traps, drain rate | Harness | | Needs the live wall list |

## Standard Stack

Nothing new. Planck `1.5.1`, TypeScript `5.9.3`, Vite `8.4.5`, Vitest `4.1.12` as installed. Canvas 2D and Web Audio stay as they are.

| Instead of | Could Use | Why not |
|------------|-----------|----------|
| Fixture-free sensors | Planck sensors, as the rollovers | They change other balls' paths and give no crossing direction |
| Collision filter | `setSensor`, `destroyFixture` | `setSensor` leaves a sleeping ball in the air [M]; destroying changes the fixture order |
| `setActive(false)` for the hold | Remove and add the ball | New id, and the ledger loses the ball |

**Installation:** none.

## Package Legitimacy Audit

Not applicable: the phase installs no package. Removed as [SLOP]: none. Flagged [SUS]: none.

## Architecture Patterns

### System Architecture Diagram

```
 keys -> controllers -> session.tick() ----------------------------+
                                                                   |
                      world.step() (120 Hz)                        |
                           |                                       |
        solid hits         |          ball positions               |
   (targets, bumpers) <----+----> before and after the step        |
           |                               |                       |
     router.dispatch()                     |                       |
           |                               v                       |
           v                     swept path tests                  |
   "target hit?" rule       spinner / orbit / saucer               |
           |                               |                       |
           +-----------+-------------------+                       |
                       v                                           |
              rules.service()  -- points, switches --> session <---+
               |       |      \                        (score, skill shot,
     targets off/on  hold/    spinner angle,            ledger: plunger /
     (filter)      release    lit time, sweep           inPlay / held)
               |       |                                   |
               v       v                                   v
             PlanckWorld                          session.service()
                                              (drain, save, next ball)
                       \                                   |
                        +--> observer, lamps, effects, HUD, audio (read only)
```

### Component Responsibilities

| New file `[ASSUMED]` names | Holds |
|---|---|
| `src/game/ball-ledger.ts` | ids and roles, drain list |
| `src/game/drop-bank.ts` | up/down, clear, reset timer, sweep chain |
| `src/game/spinner.ts` | rate, angle (previous and current), turns, lit time |
| `src/game/orbits.ts` | bat since bumper, one award per bat touch |
| `src/game/saucer.ts` | empty, holding (steps left), ignore until left |
| `src/harness/compose-game.ts` | the shared input-free composition of `main.ts` (D-34) |

Free element ids: guide 160, targets 720 to 722, spinner 730, orbits 740 and 741, saucer 750. Avoid 190, 191, 700 and 799, which tests use for their own walls.

### Pattern 1: A line or cup without a fixture
**What:** The element is in `TABLE_SPEC` (drawn, has an id, debug view shows it), but `buildTable` creates no fixture. The rules compare the ball's position before and after the step.
**When to use:** spinner, orbits, saucer.
```typescript
// Swept test in service(), once per step and ball. px, py: position after the previous step.
const crossedUp = py >= lineY && b.y < lineY;
const x = px + ((b.x - px) * (lineY - py)) / (b.y - py);
```
Forget the previous position after a serve, a release and a change of ball id, or the jump counts as a crossing.

### Pattern 2: Switching a target
**What:** `setElementEnabled(id, on)` in `PlanckWorld`, through `fixture.setFilterData`. Off is `maskBits: 0`, on is Planck's default `{ groupIndex: 0, categoryBits: 1, maskBits: 0xffff }`.
Checked on Planck 1.5.1 [M]: a sleeping ball on the element wakes and falls; the same with `setSensor(true)` leaves it hanging for 200 steps; an element switched on again stops a ball at 20 m/s.
**Also:** `getBoundarySegments()` must return the live list. The soak reads it once per case, so either it reads it every step or a case keeps one target state.

### Pattern 3: Bank rules
1. The listener records a target when it is up, the contact normal's upward part is at most 0.3 and the speed into the face is at least 1.5 m/s. `e.point` and `e.center` give the normal, `normalImpulse / ballMass` the speed.
2. `service()` switches it off, scores, extends or starts the sweep chain. A bat contact ends the chain.
3. When the third falls: bank award, timer of 90 steps, then wait until no ball is within one radius plus 0.02 m of the bank, then switch all three on. A target switched on inside a ball pushes it 0.07 m out in one step [M].
4. `serveBall()` raises the bank at once and cancels the timer; `reServe()` does not touch it.

In 300 bot balls the reset never had to wait (6 resets), so the waiting needs a constructed test.

### Pattern 4: Hold and release
`holdBall(id, x, y)`: velocity 0, `setTransform`, `setActive(false)`. `releaseBall(id, vx, vy)`: `setActive(true)`, set the velocity. Both only from `service()`. Checked [M]: a held ball stays exactly in place for 240 steps and other balls pass through it.
- `getBalls()` still shows the old position right after the call. `holdBall` must update the pooled snapshot itself.
- An impulse still changes a held ball's stored velocity, so the nudge must skip it (it did reach 0.96 m/s in the probe).
- After release ignore the ball until its center is farther than capture radius plus ball radius.
- The saucer's countdown runs also when `isLive()` is false, or a tilt hangs. No points then.
- While held, neither `BallSave.update` nor the kickback grace (`graceEndsAt`, `game-session.ts:359`) may run on. The grace is easy to forget, because it compares step numbers.

### Pattern 5: Spinner
Rates and decay as in "Spinner" above. Use the literal `0.988`, not `Math.exp`, so no engine rounds differently. Expose previous and current angle and interpolate like the bats. The lit time (720 steps) runs on the step clock.

### Pattern 6: Orbit
Set `batSince = true` on a bat contact, `false` on a registered bumper or sling hit, on a serve, and after an award. Count an upward crossing only while it is true.

### Recommended order
Shared composition and table split (with the two replay runs) -> voice priorities -> spinner, orbits, D-12 -> bank with guide -> sweep and lit spinner -> ledger (8 steps) -> saucer -> look, sound and UI-01 to UI-05 -> play session, recordings, review.

The ledger does not depend on the bank and can run beside it, but both touch `game-session.ts` and `reactive-elements.ts`, so not in the same wave.

### Anti-Patterns to Avoid
- **A nicer curve for the guide without measuring.** Several good-looking shapes lost 31 to 100% of the full plunges.
- **Speed limits or a direction rule at the saucer.** D-14 and D-15 exclude them and the numbers do not need them.
- **Editing `V11_TABLE_SPEC`, or writing over a recording, to make a replay pass.**
- **Reading `getBalls()[0]` in new rules.** Phase 11 adds a second ball.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Seeded play | A new bot | `playBall` in `drain-bot.ts` with an added hook for extra rules | Its numbers compare with Phase 8. Do not change its decisions |
| Traps and gaps | New checks | `trapSweep`, `gapTable`, `restPoints` | They already accept any table |
| Impulse to speed | A new constant | `ballMass`, `impulseStrength` | One source of mass |
| Turning a target into a wall list | A second geometry | `resolve()` output, filtered by the live state | What is hit is what is drawn |

**Key insight:** every shape on this table has to be measured in play. The full plunge reacts to 0.01 m.

## Runtime State Inventory

The ledger is a refactor inside the page. Nothing outside the code knows about it.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `localStorage` high score. Scores rise with the new elements | None here; Phase 10 decides about a new key |
| Live service config | None (static GitHub Pages site, workflow in git) | None |
| OS-registered state | None | None |
| Secrets/env vars | `VITE_BALL_RADIUS_M`, unchanged | None |
| Build artifacts | None | None |

## Common Pitfalls

### Pitfall 1: The guide works at one strength only
**What goes wrong:** a change of 0.01 to 0.02 in slope, or another depth, sends the full plunge down the drain or into the bumpers.
**How to avoid:** a permanent test over the real holds 76 to 80 and 81, each with bats flipped at several moments: first bat is the left one, no target touched, no drain first. Failing control: slope 0.40 must fail it.

### Pitfall 2: Closed wall loops break the gap table
`playArea` in `table-gaps.ts:321-332` throws when a second closed wall exists. Use open paths that start and end on the cabinet wall, and give the targets their own kind.

### Pitfall 3: A gap of 0.24 m counts as forbidden
With the second target standing and the first one down, a guide that ends at y 2.17 leaves 0.24 m, inside the forbidden band of 0.20 to 0.25. Ending it at 2.15 clears all eight up/down states: 0 forbidden gaps, 0 resting spots, 0 stuck balls in 8 x 600 drops. [M]

### Pitfall 4: A green replay that proves nothing
The replays run without the new elements, so they say nothing about the full table. That needs its own determinism run (60, 120, 144 Hz) in which a target falls, the spinner turns, an orbit counts and the saucer catches, with `requireActivity`-style counts for each.

### Pitfall 5: New sounds cut off old ones
The caps of the 18 cues already add up to 32 in a pool of 16 [C], and `voice-pool.ts` steals the oldest voice first. Priorities come before the first new cue (D-25).

### Pitfall 6: One frame past the cup
The loop takes its snapshot before `service()` holds the ball, so for one step (8 ms) the drawn ball can lie up to 0.12 m past the cup. Draw a held ball from the saucer's state, not from the snapshot.

### Pitfall 7: The new saucer place and the lamps
The clearance check in `pads.test.ts:41` (`SAUCER_CLEARANCE_M = 0.8`) fails at y 4.65 because of the bats. Moving the place means changing `RESERVED_SPACE.saucer` and this limit in one commit.

## Code Examples

```typescript
// spec.ts, skeleton. Insert before the two flipper mounts; V11_TABLE_SPEC stays today's list.
{ id: 160, kind: "wall", path: [{ x: 0, y: 1.8167 }, { x: 0.07, y: 2.15 }, { x: 0, y: 2.15 }] },
// one target; "target" is the new kind
{ id: 720, kind: "target",
  path: [{ x: 0, y: 2.18 }, { x: 0.07, y: 2.2 }, { x: 0.07, y: 2.36 }, { x: 0, y: 2.38 }] },
```
The probe computed the guide's start as `2.15 - 0.07 / 0.21`. Rounding it to 1.8167 gives the same result (300 more balls, none lost). With 1.82 hold 77 already skips the inlane, so run the plunge test on the final number.

```typescript
// skill-shot.ts, D-12. New kinds return before anything changes.
if (this.phase === "off" || kind === "spinner" || kind === "orbit") return 0;
```

## State of the Art

What the v1.1 research files say and what is true today:

| Old statement | Today |
|---|---|
| `addBall` runs a hidden world step (ARCHITECTURE Part 3, PITFALLS 5) | Gone since 08-06; `planck-world.ts` says never to step there |
| Reactivating a held ball fires begin-contact again | Still true [M], but it does not matter without a fixture |
| Spinner scores once per half turn | D-08: once per full turn |
| Saucer: test distance and speed each step | Distance on the swept path only (D-14) |
| Line numbers in `game-session.ts`, `reactive-elements.ts` | Out of date; use the tables above |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | People send more balls to the saucer on purpose than the bot does | Saucer | The direct share is below 62%; the user would notice random catches |
| A2 | A cup 0.30 m closer to the bats is not too easy | Saucer | Radius down to 0.08 or 0.06; both measured |
| A3 | A full plunge that arrives 0.7 m/s faster feels the same | Launches | The user decides; fallback slope 0.32 |
| A4 | 1.5 m/s as hit limit feels fair | Bank | One number in `tuning.ts` |
| A5 | File names and element ids are proposals | Patterns | None |
| A6 | The lit time keeps running while the saucer holds the ball (1 of 6 s) | COMBO-01 | CONTEXT.md does not say. Pausing it is one line |

## Open Questions (RESOLVED)

None blocks planning. Each has an owner; the first three wait for the user's own words and are answered by nobody else.

1. **Does the user accept the saucer at y 4.65?** Known: the numbers above. Open: how often a catch interrupts play (about 0.9 per ball for the bot). Settle it at the first play session with a build of each place, before missions build on it. **RESOLVED for planning:** built at y 4.65 (D-13), the user decides at play session 1 (09-21).
2. **Is the changed full plunge fine?** It ends on the same bat at the same time. The user should play it, not read about it. **RESOLVED for planning:** built with slope 0.21, fallback 0.32 (D-03), the user decides at play session 1 (09-21).
3. **Does the wall above the bank look right?** It is a new visible part of the approved table. For the UI contract. **RESOLVED for planning:** drawn as cabinet wall (`09-UI-SPEC.md`, section 1), the user decides at play session 1 (09-21).
4. **Point balance.** In 400 bot balls, with the saucer at y 4.65, orbits gave 15% of all points (counted with a looser rule than the one proposed here), the lit spinner 6% and the bumpers 30%. Good enough to start; Phase 10 sets the scale. **RESOLVED:** deferred to Phase 10.

**What only the user can judge:** the place of the saucer, how a catch and the eject feel, the full plunge, whether a target hit feels solid, and the look of guide, slots and cup. At 60 and 144 Hz at the end (D-31).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js, npm | everything | ✓ | 26.15.1, 11.10.0 | — |
| Vitest | tests, soak | ✓ | 4.1.12 | — |
| Planck | physics | ✓ | 1.5.1 | — |
| Chrome | screenshots for D-26 | ✓ | installed | — |
| User with a 144 Hz screen | play session 2 | as in Phase 8 | 240 Hz screen set to 144 | none: a human checkpoint |

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.12, node environment |
| Config files | `vitest.config.ts` (unit), `vitest.gate.config.ts` (soak), `vitest.record.config.ts` (recorder) |
| Quick run command | `npx vitest run src/harness/replay-v11.test.ts src/harness/approved-table.test.ts src/game` |
| Full suite command | `npm run check -- --build --sizes` |
| One gate | `npx vitest run --config vitest.gate.config.ts --testTimeout=900000 src/harness/<file>` |

### Phase Requirements → Test Map

New files are marked (new) and belong to Wave 0 or to the task that builds the part.

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| D-27 | Nine replays bit-identical on `V11_TABLE_SPEC`, and again on the full table without guide and bank; the replay table holds exactly the approved ids | integration | `npx vitest run src/harness/replay-v11.test.ts src/harness/approved-table.test.ts` | ✅ extend |
| TARG-01 | Each target falls to a real hit and stays down; rolling and top contacts do nothing | unit, then real table | `npx vitest run src/game/drop-bank.test.ts src/game/drop-bank.table.test.ts` | ❌ (new) |
| TARG-01, D-03 | Holds 76 to 81 touch no target and reach the left bat first | integration | `npx vitest run src/harness/plunge-guide.test.ts` | ❌ (new) |
| TARG-02 | Clear pays once, reset after 90 steps, on a serve, not on a re-serve; waits for a ball placed at the bank | unit, real table | `npx vitest run src/game/drop-bank.test.ts src/game/drop-bank.table.test.ts` | ❌ (new) |
| COMBO-02 | Two and three drops within 60 steps; a bat touch and 61 steps end the chain; bank message wins, both pay | unit | `npx vitest run src/game/drop-bank.test.ts` | ❌ (new) |
| SPIN-01 | Turns per speed as in the table, at most 12, one score and one tick per turn; bot balls identical with and without the spinner | unit, integration | `npx vitest run src/game/spinner.test.ts` | ❌ (new) |
| COMBO-01 | Either inlane lights for 720 steps, restarts, ends on drain and tilt | unit | `npx vitest run src/game/spinner.test.ts` | ❌ (new) |
| SPIN-02 | All 82 holds: the skill shot is decided by the same switch as without spinner and orbits | integration | `npx vitest run src/sandbox/skill-shot-e2e.test.ts` | ✅ extend |
| ORB-01 | Seeded flips from both bats score; holds 58, 59, 63 and 65 do not; one award per bat touch | unit, integration | `npx vitest run src/game/orbits.test.ts src/harness/pads.test.ts` | ❌ (new), ✅ extend |
| SCOOP-01 | At least 90% of on-line shots caught; 121 eject variations reach the left bat, none drains straight or returns | integration | `npx vitest run src/harness/saucer.test.ts` | ❌ (new) |
| SCOOP-01 | State by event: held x (tilt, nudge, start key, flipper, save timer, grace) always reaches the next serve or game over within a fixed number of steps | unit, integration | `npx vitest run src/game/saucer.test.ts src/sandbox/game-e2e.test.ts` | ❌ (new), ✅ extend |
| D-20 | Ledger size equals balls on the table on every step of the scripted game | unit | `npx vitest run src/game/ball-ledger.test.ts src/sandbox/game.determinism.test.ts` | ❌ (new), ✅ extend |
| Criterion 5 | Gaps, resting spots, trap sweep in all 8 target states | integration | `npx vitest run src/harness/table-gaps.test.ts src/harness/trap-sweep.test.ts` | ✅ extend |
| Criterion 5 | Soaks, drain bot, save post with targets up and down, targets switching during a case | gate | `npm run soak` | ✅ extend |
| Criterion 5 | Drain rate and direct share with the saucer | gate, printed, with limits on the share only | `npm run soak` | ❌ (new) gate |
| D-25 | Full pool: least important first, then oldest; a bank fanfare survives bumper noise; at most 2 spinner voices | unit | `npx vitest run src/audio/voice-pool.test.ts` | ✅ extend |
| D-24 | Priority and length (at most 23 characters) of the new messages | unit | `npx vitest run src/ui/hud.test.ts` | ✅ extend |
| D-31 | Play sessions 1 and 2 | **manual only**: feel cannot be computed | human checkpoint, quoted words of the user | — |

### Deliberately failing controls

| Control | Must go wrong |
|---|---|
| Guide with slope 0.40 | Holds 76 to 80 drain without a bat (measured: all) |
| No guide | Holds 76 to 80 hit the top target with more than 4 m/s |
| `setSensor(true)` instead of the filter | A sleeping ball stays in the air for 200 steps |
| End-of-step test instead of the swept test, radius 0.08 | Misses on-line shots (measured: 24 of 279) |
| Eject (-1.0, 0) from (1.45, 4.35) | Some variations never touch a bat (measured: 9 of 121) |
| Orbit rule without the bumper condition | A launch with hold 58 or 63 scores |
| Saucer countdown gated by `isLive()` | A tilt with a held ball never ends |
| Bank raised without the clear test | A ball at x 0.105 jumps 0.07 m in one step |
| Soak that keeps the walls of fallen targets | Reports an escape that is none |
| A replay table with one approved element left out | The id test names it |

### Sampling Rate
- **Per task commit:** the quick run, plus the test file of the part being built.
- **After any change of guide, bank or saucer numbers:** plunge guide, pads, table-gaps, trap-sweep, root-shot.
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check -- --build --sizes` green, all controls failing, then the user's approval, then `record:replays` into a new folder (D-28). The recorder's folder is fixed to `src/harness/recordings/v1.1` today (`replays.record.ts:58`), so it needs a parameter first.

### Measured already on the guide and bank

All 9 gate tests pass with three targets up and with all three down: drain bot 12.6 and 12.1 s (up), 12.9 and 12.1 s (down); early drains sent back 77.7 and 76.2% (up), 78.5 and 75.6% (down; limit 67%). Cross shots 17 contacts, 0 knocked down, as before, so the cap of 30 and 2 stays. Root share 83 of 152, unchanged. [M] The 0.12 and 0.09 m sizes were **not** measured with the bank; `--sizes` will. The guide test should run at the shipped size only.

### Wave 0 Gaps
- [ ] `V11_TABLE_SPEC`, the table parameter of `playScriptedGame`, and the id test
- [ ] `src/harness/compose-game.ts` (D-34)
- [ ] An optional hook in `playBall` for extra rules, off by default, with a test that the bot plays the same balls as before
- [ ] `src/harness/plunge-guide.test.ts` and `src/harness/saucer.test.ts` with their controls
- [ ] New names in the activity lists of `scripts/check.mjs`, or a silent probe passes
- [ ] Framework install: none

## Security Domain

A static page without accounts, server or network calls. No new input, storage or dependency in this phase.

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication, V3 Session Management, V4 Access Control, V6 Cryptography | no | — |
| V5 Input Validation | yes, small | `resolve()` rejects malformed elements; `award()` accepts only non-negative safe integers; `applyImpulse` rejects non-finite values. `holdBall`, `releaseBall` and `setElementEnabled` need the same guards |

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A rule state that never ends (held ball, waiting bank) | Denial of service | Step-counted exits, the state-by-event test |
| Growing lists per step (drains, cues) | Denial of service | Fixed-size arrays; the cue ring drops when full |
| HUD text | Tampering | `textContent` only, as today |

## How it was measured

- A scratch copy of `src` with four additions to `PlanckWorld` (filter toggle, hold, release, fixture by id) and a prototype of the rules. With the additions unused, all replays stayed bit-identical, so the probe plays the real game. Nothing in the repository was changed.
- **Bot rows:** `playBall` from `drain-bot.ts`, noise 4, miss 0.1, seeds 1000 to 2599 and 2600 to 4199, the save's kick off, as in Phase 8. Errors are standard errors of the mean. Bank resets were live. The seconds only compare tables.
- **Aimed flips:** a ball placed on the drooping bat with a rolling speed of 0 to 2.25 m/s, one flip. Grids of 220 to 801 starts per bat.
- **Launches:** real charge steps, 120 steps after the serve, all kicks live.
- Not tried: nudges during a plunge, two balls, sizes other than 0.10 m, a solid rim.

## Sources

### Primary (HIGH confidence)
- Today's code at `8bff2fa`, files and lines as cited
- Probes on that code, 2026-12-24
- `node_modules/planck/dist/planck.mjs` 1.5.1: `setFilterData`, `refilter`, `setActive`, `applyLinearImpulse`

### Secondary (MEDIUM confidence)
- `.planning/research/ARCHITECTURE.md` and `PITFALLS.md` (v1.0 code; every mechanism used here was checked again)
- `08-MEASUREMENTS.md`, `08-REVIEW-LEDGER.md`, `08-UI-REVIEW.md`

### Tertiary (LOW confidence)
- None

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - nothing new
- Architecture: HIGH - mechanisms, replay split and ledger places checked on today's code
- Pitfalls: HIGH - each one was met while measuring, except 4 to 6, which are read from the code
- Feel: LOW - only the user can say

**Research date:** 2026-12-24
**Valid until:** the next change to `spec.ts`, `constants.ts` or the kick speeds. Any of these moves the full plunge.
