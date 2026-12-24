# Phase 9: New Targets - Context

**Gathered:** 2026-12-24
**Status:** Ready for planning
**Mode:** `--auto`. Claude picked the recommended option for every question. The user has not confirmed any decision below that does not name an earlier source.
**Amended:** 2026-12-24, after `09-RESEARCH.md` measured the defaults. D-01, D-03, D-10, D-11, D-13 and D-19 changed; each says what and why. `09-UI-SPEC.md` then clarified D-22 and D-24. Also Claude's choice, not confirmed by the user.
**Decided by the user:** 2026-12-24, during 09-16: the saucer's place and capture radius (D-13) and what they cost (D-15).

<domain>
## Phase Boundary

New things to aim at on the approved 0.10 m table: a bank of three drop targets, a spinner in the right orbit, orbit shots on both sides, a saucer that holds and ejects the ball, and two combos (inlane lights the spinner, sweep bonus). The one-ball ledger lands here as a refactor before the saucer uses it.

Requirements: TARG-01, TARG-02, SCOOP-01, SPIN-01, SPIN-02, ORB-01, COMBO-01, COMBO-02.

Not in this phase: missions, ranks, mission HUD (Phase 10); lock, second ball, jackpot (Phase 11); finale (Phase 12).

</domain>

<decisions>
## Implementation Decisions

All points, times and counts are starting values in `src/game/tuning.ts`, to be tuned by playing. Times are fixed steps at 120 Hz, never wall clock.

### Drop-target bank
- **D-01:** Three targets stand on the left wall in the reserved space (`RESERVED_SPACE.dropBank`), shot from the right bat. They can be hit in any order. A hit drops the target at once, and it stays down. *Amended:* a solid guide wall stands above the bank and stays up when targets fall: open path (0, 1.8167), (0.07, 2.15), (0, 2.15). Without it every full plunge lands on top of the bank and bounces into the bumpers. The window is narrow (slope 0.21 works, 0.20 and 0.24 are clearly worse), so a permanent test guards it.
- **D-02:** Only a real hit on the front face drops a target. A ball that brushes the top edge or trickles down the wall neither drops one nor scores.
- **D-03:** A launch must not knock a target down. A full plunge comes down the left orbit, whose mouth is right above the bank, so research must measure where launched balls meet it before the bank's shape is fixed. If the bank changes the path of a full plunge, report the change to the user. *Measured:* with the guide no launch touches a target. A full plunge (hold 76 steps and more) still takes the left inlane to the left bat after 2.60 s (2.62 s today), but arrives at 3.6 instead of 2.9 m/s. The user judges this at the first play session. Fallback: slope 0.32, which skips the inlane.
- **D-04:** Points: 1,500 per target, 12,000 for clearing the bank. Every clear pays the same in this phase.
- **D-05:** The bank rises about 0.75 s after the clear, all three together. It also rises for each new ball and each new game, and not on a ball-save re-serve. If a ball is in the way, the reset waits until the space is clear and has no timeout.
- **D-06 (COMBO-02):** A sweep is two or more targets dropped by one shot: each drop within about 0.5 s of the one before, with no bat touched in between. It pays 5,000 for two and 10,000 for three, on top of the target and bank points.

### Spinner, orbits and the lit spinner
- **D-07:** The spinner spans the right orbit lane at `RESERVED_SPACE.spinnerY`. It is a sensor and never pushes or slows the ball.
- **D-08:** One full turn is one spin: it scores once and ticks once. The number of turns follows the ball's crossing speed and dies away naturally. Aim for about 6 to 8 turns on a good shot, 1 or 2 on a slow roll, and never more than 12. A second pass raises the spin to the higher value and does not add to it.
- **D-09:** Points: 100 per spin, 1,000 per spin while lit.
- **D-10 (COMBO-01):** Either inlane lights the spinner for about 6 s, and the lamp blinks for the last 2 s. Another inlane pass restarts the time and does not add to it. A drain or a tilt ends it. *Added:* the time stands still while the saucer holds the ball, like the ball-save timer. *What the code does (R1-IN-07, 09-24):* the light runs on through a ball save, because it is the same ball; the user was asked about this by name at session 2, did not comment on it, and approved the table that has it. The left inlane is the natural combo, because it feeds the left bat, which shoots the right orbit.
- **D-11 (ORB-01):** An orbit counts when the ball travels up through the lane past its sensor, on either side, for 5,000. Coming down never counts, so a shot around the top counts once and a launch never scores an orbit. *Amended:* the upward pass alone is not enough, because launches held 58, 59, 63 and 65 steps cross the line upward off a bumper. It counts only when a bat has touched the ball and no bumper or sling was hit since, with one award per bat touch.
- **D-12 (SPIN-02):** The skill shot ignores the spinner and both orbit sensors completely. Spins during a launch still score their points. Every other switch, the drop targets and the saucer included, ends the skill shot as before (v1.0 D-03).

### Saucer
- **D-13:** *User decision, 2026-12-24 (checkpoint of 09-16, "yes, move the saucer to 4.60 with radius 0.08"):* the saucer stands at (1.45, 4.60) with a capture radius of 0.08 m. It stays on the center axis, because missions, lock and jackpot will all go through it and both bats reach it. Why it moved: at (1.45, 4.65) with 0.10 m, the place Claude had chosen in the first amendment, the cup caught orbit shots on their way up. Of 144 starts per bat the left bat paid 12 on the right orbit (21 without a cup) and the right bat 9 on the left one (15). At 4.60 with 0.08 m they pay 19 and 12. Higher places keep a few more orbit shots, but balls last longer: with a slightly varied eject 15% at 4.55 (0.08 m) and 29% at 4.35 (0.10 m), where 10.5% drain untouched against 15.0% and half of the catches are unaimed. At 4.60 it is 14.8% and 63%. `RESERVED_SPACE.saucer` follows the place, and the clearance limit in `pads.test.ts` is 0.5 m instead of 0.8 (the raised bat tips are 0.64 m away). The eject stays (-0.85, 0) m/s. The first play session can still change the place. *Before:* the reserved place was (1.45, 4.35).
- **D-14:** Aim decides a catch, not a hidden speed rule. A shot through the middle of the cup at normal flip speed is caught, and a ball that only clips the rim rolls on. Target: at least 90% of on-line shots across the measured range of shot speeds. Balls falling from above follow the same rule.
- **D-15:** Limits that decide the place: the drain bot's mean ball time and the share of catches that no flip aimed must be measured with and without the saucer. If more than about half of the catches are unaimed, or the drain rate the user approved clearly shifts, shrink or move the saucer. Do not add a rule for the direction of travel. *User decision, 2026-12-24, with D-13:* about 12% longer balls are accepted. The bot measured +12.5% ± 1.7 at (1.45, 4.60) with 0.08 m when each eject varies by up to 10% in speed and 5 degrees. With such a varied eject no measured place stays within 10% (12.5 to 28.6%). With the one fixed eject of the game it is +0.2%, but that is partly luck of the exact speed: 0.80 instead of 0.85 m/s gives +17.5% at the same place. The untouched share does not shift (14.8% against 15.0%).
- **D-16:** The hold lasts about 1 s: the ball sits visibly in the cup, and for the last 0.5 s the lamp swells and a tone rises. The lamp does not strobe; the 2 Hz blink limit stays. The hold length is a parameter, because Phase 10 needs a longer one.
- **D-17:** The eject is the same every time, with no random part, and goes to the left bat slowly enough to be trapped or shot at once. From there the player has the spinner and the right orbit. Seeded tests vary the speed and angle around it: none may go straight down the drain or straight back into the cup.
- **D-18:** Each catch pays 2,500 in this phase.
- **D-19:** While the ball is held, the bats stay live, a nudge counts toward tilt but does not move the ball, ball search ignores the ball, and the ball-save timer, the kickback grace and the lit-spinner time stand still. After a tilt the eject comes as usual, without points, and the ball drains.
- **D-20:** The ball ledger in `GameSession` (each ball is on the plunger, in play or held) lands as its own refactor with one ball, proven by bit-identical replays, before any saucer code. — **Reversibility:** costly — serving, draining, ball save, ball search and nudge all read it afterwards, and Phase 11 builds on it.

### Look, sound and messages
- **D-21:** Each new element has its own color. Red stays with the drain alone, and no color already in use gets a second meaning. The one exception is on purpose: the lit spinner uses the inlane teal, so cause and effect share a color.
- **D-22:** Moving parts move: a target slides down into a dark slot that stays visible, the bank rises with a short travel, the spinner plate turns with the angle the rules use, and the held ball is seen sitting in the cup. *Clarified:* the table is seen from above, so "down" is drawn as a slide into the wall.
- **D-23:** Lamp language for all new lamps: off means nothing to gain, blinking means shoot it now or it is about to end, steady means on.
- **D-24:** The status line shows only `BANK CLEARED 12,000`, `SWEEP 5,000` or `SWEEP 10,000`, and `ORBIT 5,000`. All fit the 23 characters. If a sweep also clears the bank, the bank message wins and both awards pay. *Clarified:* three targets in one shot always clear a three-target bank, so `SWEEP 10,000` is paid but never shown. Single targets, spins and catches have light and sound only.
- **D-25:** The voice pool gets priorities before any new sound. When it is full, the least important voice goes first, then the oldest. Tilt, drain, game over, high score, skill shot and bank clear rank highest; bumper, sling and spinner tick lowest. The spinner tick may hold at most 2 voices, and its pitch follows the spin speed.
- **D-26:** The five look findings of Phase 8 are fixed here, in drawing code only, along the lines of `08-UI-REVIEW.md`: the save's kick is no longer drawn in the bats' color (UI-01), the unlit bar becomes visible (UI-02), its glow ends short of the bats (UI-03), the white streak goes (UI-04), and the stars inside the cabinet are dimmed (UI-05). The user approved the old look, so show before and after at the last play session.

### Proving that approved play still holds
- **D-27:** `replay-v11.test.ts` and `approved-table.test.ts` keep their stored files untouched. The replays run on the table without the Phase 9 elements, where they must stay bit-identical. That proves that nothing old changed, and any difference on the full table then comes from the new elements. The planner checks that this works with the way replays build their world. If it does not, each difference is explained in writing. — **Reversibility:** costly — every later phase inherits this method.
- **D-28:** The full table gets its own set of recordings in a new folder, made only after the user has approved it.
- **D-29:** The gap table, trap sweep, soaks and drain bot run with the targets up and with the targets down. The cross-shot cap (30 contacts, 2 knocked down; 17 and 0 today) is measured again with the bank and raised only with a reason.

### Process
- **D-30 [informational]:** Build order from the roadmap: spinner and orbit sensors, drop bank, combos, ball ledger, saucer.
- **D-31 [informational]:** The user plays twice: once when the saucer prototype has numbers, to settle its place, catch and eject, and once at the end with everything in, at 60 and 144 Hz. Neither answer may be filled in automatically. An automatic chain stops there and waits for the user's own words.
- **D-32 [informational]:** Every review finding is fixed, or names the phase that takes it, before the phase closes.

### Review rows taken along
- **D-33:** 06.2 WR-01: a ball that ball search gives up no longer plays the drain sound and apron flash at the drain. It gets its own quiet cue where the ball was. WR-03 (two resets that never do anything) and IN-02 (the give-up path tested on the real table) are settled with the ledger refactor.
- **D-34:** 07 IN-10: the composition of `main.ts` moves into one shared function before the wiring changes, and `ball-size.test.ts`, `replay-scenarios.ts` and `scripted-game.ts` use it.

### Claude's Discretion
- How bouncy a standing target is. Start with the wall material and tune by feel.
- Exact colors, shapes and animation lengths. The UI contract settles them within D-21 to D-23.
- Sound recipes, particles and shake for the new hits, within the existing limits and reduced motion.
- Rim shape and capture radius of the saucer, from the prototype.
- Exact height of the orbit sensors inside the reserved lanes.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope and requirements
- `.planning/ROADMAP.md`, "Phase 9: New Targets" — goal, success criteria and planning notes; also the Phase 10 and 11 notes, which build on the saucer and the ledger
- `.planning/REQUIREMENTS.md` — TARG-01/02, SCOOP-01, SPIN-01/02, ORB-01, COMBO-01/02 and Out of Scope

### Research for v1.1
- `.planning/research/ARCHITECTURE.md`, Part 2 and Part 3 — collider on/off, hold and release, spinner model, every place that assumes one ball. Written on v1.0 code, so check line numbers
- `.planning/research/PITFALLS.md`, Pitfalls 6 to 10, 16 and 19 — ledger, held ball, drop-target toggling, saucer capture, spinner exploits, voice pool
- `.planning/research/FEATURES.md`, "Drop targets, saucer and spinner" and "Lamp language" — conventions and starting points

### Results of Phase 8
- `.planning/phases/08-smaller-ball-table-refit/08-REVIEW-LEDGER.md`, "Handed on to later phases" — what this phase owns
- `.planning/phases/08-smaller-ball-table-refit/08-MEASUREMENTS.md` — reach counts, drain-bot baselines, cross shots
- `.planning/phases/08-smaller-ball-table-refit/08-RESEARCH.md`, lines 335 to 350 — the reserved places and the note about balls falling onto the saucer
- `.planning/phases/08-smaller-ball-table-refit/08-UI-REVIEW.md` — UI-01 to UI-05 with proposed fixes

### Earlier decisions and open rows
- `.planning/milestones/v1.0-phases/06-juice-polish/06-CONTEXT.md` — skill shot (D-01 to D-05), ball save, shake, particles, lamps
- `.planning/milestones/v1.0-phases/06.2-address-tech-debt-ball-search-soft-lock-06-1-review-triage/06.2-REVIEW.md` — WR-01, WR-03, IN-02
- `.planning/phases/07-updates-groundwork/07-REVIEW-DISPOSITION.md` — IN-10

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `RESERVED_SPACE` in `src/table/spec.ts`: places for the bank, saucer, orbit lanes and spinner, already checked by `src/harness/pads.test.ts`, which also tests a solid stand-in for the bank
- `src/game/reactive-elements.ts`: cooldowns, `RuleHooks.onSwitch` and `ReactiveFeedback`, the path every new switch follows
- `src/game/skill-shot.ts` and `src/game/ball-save.ts`: the pattern for a pure module on the step clock
- `src/render/lamps.ts`: a new lamp is one more row in the shape table (`LAMP_COUNT` is 9 today)
- Harness: `table-gaps.ts`, `trap-sweep.ts`, `drain-bot.ts`, `root-shot.ts`, `soak.ts`

### Established Patterns
- Listeners record, `service()` writes to the world, presentation only reads
- `PlanckWorld` is the only file that touches Planck. It needs new methods for switching an element on and off and for holding and releasing a ball
- Switch targets with the collision filter, never `setSensor()`, which leaves a sleeping ball hanging in the air
- Hits are stored as speeds and multiplied by the ball's mass
- No random source in the game; replays are bit-identical at 60, 120 and 144 Hz
- Nothing is allocated per step or per frame, and `shadowBlur` is not used while drawing

### Integration Points
- `SwitchKind`, `ElementKind` and `CueKind` are closed lists. A new kind has to reach flash, lamps, cues, sound, effects, debug drawing and both baking passes
- `SkillShot.resolve()` ends on any switch today, so D-12 needs an exception there
- `getBoundarySegments()` is a fixed list, so the soak has to learn which targets are down
- Targets, spinner and held ball are drawn live. The static layer is baked once per resize

</code_context>

<specifics>
## Specific Ideas

- The theme is a dark relay station whose lights come back on. Phase 10 calls the targets "Shutters", the spinner the "Dynamo" and the orbits the "Cable", so their look can already hint at that.
- The feel rule from v1.0 stands: "heavy, not floaty". No new part may make the ball feel lighter or slower.

</specifics>

<deferred>
## Deferred Ideas

- Drop targets, spins and orbits in the end-of-ball bonus: Phase 10, together with the rank multiplier. The "BANKS" row there means the rollover lanes, so the wording needs a look once a drop bank exists.
- A drop bank that lights the lock, and a jackpot at the saucer: Phase 11.
- Longer hold for a mission start: Phase 10. Only the parameter is prepared here.
- Whether the higher scores need a new high-score key: Phase 10, once the mission points are set.

</deferred>

---

*Phase: 9-New Targets*
*Context gathered: 2026-12-24*
