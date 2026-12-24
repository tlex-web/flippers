---
phase: 09-new-targets
round: 1
reviewed: 2026-12-24T21:00:00Z
depth: deep
diff_base: 8e5cced
reviewed_commit: 8c70267
groups_done: rules, presentation, harness
files_reviewed: 117
files_reviewed_list:
  - scripts/check.mjs
  - src/app/cue-queue.test.ts
  - src/app/cue-queue.ts
  - src/audio/audio-engine.test.ts
  - src/audio/audio-engine.ts
  - src/audio/recipes.test.ts
  - src/audio/recipes.ts
  - src/audio/voice-pool.test.ts
  - src/audio/voice-pool.ts
  - src/game/ball-ledger.test.ts
  - src/game/ball-ledger.ts
  - src/game/ball-paths.test.ts
  - src/game/ball-paths.ts
  - src/game/ball-search.table.test.ts
  - src/game/bonus.test.ts
  - src/game/bonus.ts
  - src/game/drop-bank.table.test.ts
  - src/game/drop-bank.test.ts
  - src/game/drop-bank.ts
  - src/game/game-session.test.ts
  - src/game/game-session.ts
  - src/game/orbits.test.ts
  - src/game/orbits.ts
  - src/game/reactive-elements.test.ts
  - src/game/reactive-elements.ts
  - src/game/saucer.table.test.ts
  - src/game/saucer.test.ts
  - src/game/saucer.ts
  - src/game/skill-shot.test.ts
  - src/game/skill-shot.ts
  - src/game/spinner.test.ts
  - src/game/spinner.ts
  - src/game/table-targets.test.ts
  - src/game/table-targets.ts
  - src/game/tuning.ts
  - src/harness/aimed-flip.ts
  - src/harness/approved-table.test.ts
  - src/harness/bank-down-a.gate.test.ts
  - src/harness/bank-down-b.gate.test.ts
  - src/harness/compose-game.test.ts
  - src/harness/compose-game.ts
  - src/harness/drain-bot.test.ts
  - src/harness/drain-bot.ts
  - src/harness/full-table-game.test.ts
  - src/harness/full-table-game.ts
  - src/harness/orbit-shots.test.ts
  - src/harness/pads.test.ts
  - src/harness/plunge-guide.test.ts
  - src/harness/reactive-soak.test.ts
  - src/harness/reactive-table-soak.gate.test.ts
  - src/harness/reactive-world.ts
  - src/harness/replay-drive.ts
  - src/harness/replay-record.test.ts
  - src/harness/replay-record.ts
  - src/harness/replay-scenarios.test.ts
  - src/harness/replay-scenarios.ts
  - src/harness/replay-v11.test.ts
  - src/harness/replays.record.ts
  - src/harness/root-shot-v1.test.ts
  - src/harness/root-shot.test.ts
  - src/harness/saucer-a.gate.test.ts
  - src/harness/saucer-b.gate.test.ts
  - src/harness/saucer-bot.test.ts
  - src/harness/saucer-bot.ts
  - src/harness/saucer.test.ts
  - src/harness/scripted-game.ts
  - src/harness/sling-pinch.test.ts
  - src/harness/soak.ts
  - src/harness/table-gaps.test.ts
  - src/harness/table-gaps.ts
  - src/harness/table-soak.gate.test.ts
  - src/harness/table-variants.test.ts
  - src/harness/table-variants.ts
  - src/harness/trap-sweep.test.ts
  - src/physics/element-switch.test.ts
  - src/physics/fixture-free.test.ts
  - src/physics/hold-release.test.ts
  - src/physics/planck-world.ts
  - src/physics/types.ts
  - src/render/effects.ts
  - src/render/flash.test.ts
  - src/render/flash.ts
  - src/render/lamps.test.ts
  - src/render/lamps.ts
  - src/render/moving-parts.test.ts
  - src/render/moving-parts.ts
  - src/render/palette.test.ts
  - src/render/palette.ts
  - src/render/particles.test.ts
  - src/render/particles.ts
  - src/render/save-post.test.ts
  - src/render/shake.test.ts
  - src/render/shake.ts
  - src/render/static-layer.test.ts
  - src/render/static-layer.ts
  - src/render/table-renderer.test.ts
  - src/render/table-renderer.ts
  - src/render/test/contrast.ts
  - src/sandbox/ball-size.test.ts
  - src/sandbox/debug-draw.test.ts
  - src/sandbox/debug-draw.ts
  - src/sandbox/game-e2e.test.ts
  - src/sandbox/game.determinism.test.ts
  - src/sandbox/launch-and-route.test.ts
  - src/sandbox/main.ts
  - src/sandbox/presentation-observer.test.ts
  - src/sandbox/presentation-observer.ts
  - src/sandbox/presentation.determinism.test.ts
  - src/sandbox/skill-shot-e2e.test.ts
  - src/sim/loop.flippers.test.ts
  - src/table/resolve.test.ts
  - src/table/resolve.ts
  - src/table/spec.ts
  - src/table/table-world.test.ts
  - src/ui/hud-layout.test.ts
  - src/ui/hud.test.ts
  - src/ui/hud.ts
findings:
  critical: 0
  warning: 1
  info: 16
  total: 17
  necessity: 2
status: issues_found
---

# Phase 9: Code Review, Round 1

The change is `git diff 8e5cced..8c70267` with the paths of plan 09-23. The reviewer wrote none of it and changed no source file. New files and changed game code were read in full, changed tests as a diff. Ids are `R1-`; what becomes of them goes into `09-REVIEW-LEDGER.md` (09-24).

"Proven" means that a throwaway test showed it on commit `8c70267`. It was run with `npx vitest run --reporter=default src/zz-r1.test.ts` and deleted. "Read only" means that nothing was run.

Two agents read it, one after the other: the first the rules, the presentation and five files of the harness, and it ran the ten controls; the second the other 35 files of the harness. "Proven" in the harness findings means a throwaway test or a trial run on the same code, deleted afterwards.

## The way of one ball

1. Serve: `GameSession.serveBall()` feeds the ball, then `TableTargets.onServe()` resets orbits and shot and raises the bank.
2. Launch: `TableTargets.followLaunch()` keeps the turns of the plate until the whole ball is left of the chute wall; `SkillShot.resolve()` ignores spinner and orbit.
3. Bumper: `ReactiveElements.onEvent()` pays, and through `GameSession.onSwitch()` `Orbits.onKick()` takes the bat touch back, in contact order.
4. Bat: `TableTargets.onEvent()` calls `Orbits.onBat()` and `DropBank.newShot()`.
5. Target: `recordHit()` only notes the hit; `serviceBank()` switches the fixture off, pays target, clear and sweep, then hook and feedback (`CueFeedback.onTarget()`: cue, flash, sparks).
6. Clear: `DropBank.drop()` starts the 90 steps, `tick()` raises the bank once `isBankClear()`; `PresentationObserver.observeBank()` sounds it, `HudView` writes `BANK CLEARED 12,000`.
7. Catch: `serviceSaucer()` tests the way of the step, `PlanckWorld.holdBall()`, role `held`, points; `LampTracker.updateWarning()` and `TableRenderer.drawBalls()` show it.
8. Tilt while held: `GameSession.onNudge()` skips the held ball, `onTilt()` darkens the bolt; the countdown runs on.
9. Eject: `releaseBall()`, role `inPlay`; no new catch before `hasLeft()`.
10. Drain: the ledger notes it on the bus, `GameSession.service()` ends the turn, `onBallLost()`, the tally, and the next serve.

No call to the world comes from a listener. Ages and not step numbers go from the targets to HUD and lamps, so the two clocks are never compared.

## Warnings

### R1-WR-01: Turns of the plate from a lost ball pay for the next ball when the tally is skipped

**File:** `src/game/table-targets.ts:291-295` and `492-494`
**Severity:** WARNING. **Proven.**
**Issue:** `onServe()` leaves a turning plate and `turnsAre: "paid"` alone. The plate turns for up to 2.1 s. Turns during the tally pay nothing, because the game is not live. If the player skips the tally with a bat key, the next ball is served at once and the rest of the turns pay and tick for a ball that nobody has launched. `followLaunch()` drops only turns that are `"kept"`. In the proof a ball crossed at 13 m/s, the served ball drained 33 steps later with 400 points, and 30 steps after the skip ball 2 had 700. It needs a drain within 2 s of a spin, so it is rare and worth a few hundred points.
**Why it matters:** the score depends on when a key was pressed in the tally, and a tick is heard on an untouched table. Phase 10 counts spins for missions, and one could then be made by a ball that is gone.
**Fix:** in `onServe()` set `turnsAre = "lost"` and `keptTurns = 0` for every spinner; the next crossing sets it anew. Test: spin, drain, skip, no points before a crossing.

## Info

### R1-IN-01: Rule hooks that forget `onHold` compile, and the session then treats a held ball as one in play

**File:** `src/game/reactive-elements.ts:143-148`, `src/harness/compose-game.ts:66-69`
**Severity:** information. **Proven.**
**Issue:** `onHold` and `onRelease` are optional in `RuleHooks`. A wrapper that passes on only `onSwitch` and `trySave` gets no error. In the proof the ball search of a tilted table then spent a kick on the ball in the cup (1 kick, against 0 with the two calls passed on). The save's clock would run on too (read only). The game itself passes the session, so no player sees it. Nine test and harness files build such hooks.
**Why it matters:** Phases 10 and 11 will wrap the hooks for missions and lock.
**Fix:** make both required in `RuleHooks`, or let `composeGame` hand holds to the session directly instead of through the hooks.

### R1-IN-02: Two more places assume one ball: the bat touch and the number of the shot

**File:** `src/game/orbits.ts:20-33`, `src/game/table-targets.ts:261-266` and `330-331`
**Severity:** information for Phase 11. **Read only.**
**Issue:** `onEvent` ignores `e.ballId`. One flag says for the whole table whether an orbit pays, and one number says which shot a hit belongs to. With two balls a bumper hit of one takes the orbit of the other away, a bat touch of one lets the other score an orbit off a bumper, and it cuts a sweep of the other in two. The known list names `followLaunch()`, `checkLedger()` and the lit time, not these.
**Fix:** none now. Add both to the row for Phase 11.

### R1-IN-03: `BallLedger.clear()` and `BallPaths.forget()` are used by tests only

**File:** `src/game/ball-ledger.ts:78-81`, `src/game/ball-paths.ts:93-97`
**Severity:** information. **Category:** necessity. **Proven** (a search for calls outside tests finds none).
**Issue:** a serve empties the ledger ball by ball, and `serviceSaucer()` updates the paths after a catch, so neither is needed. The header of `ball-paths.ts` still offers `forget(id)` for a ball that the rules moved.
**Fix:** remove both with their tests, or name the phase that will call them.

### R1-IN-04: The comment on the saucer's place still calls it open

**File:** `src/table/spec.ts:573-574`
**Severity:** information. **Read only.**
**Issue:** "The first play session of Phase 9 can still change it". That session is over and the user chose A (09-MEASUREMENTS.md, "Session 1").
**Fix:** say that the user confirmed the place in play session 1.

### R1-IN-05: Comments that broke when text was added

**File:** `src/game/table-targets.ts:424`, `src/game/skill-shot.ts:21`
**Severity:** information. **Proven** (lines over 120 characters).
**Issue:** single lines run far past the width of the block around them. Prettier does not wrap comments.
**Fix:** wrap them again, together with R1-IN-08.

## Presentation, compared with the UI contract

Read against 09-UI-SPEC.md, row by row. "Same" means that code and row agree, by reading.

| Part of the contract | Compared | Result |
|---|---|---|
| Sound Contract | ten new recipes: shape, length, peak, cap, priority; the ranks of all 28 kinds; +0, +2, +4 and the lit +5 | same |
| Lamp Contract | bolt, two arrows, ring: off, blink, steady, the 60-step hold, the levels of a hold, the attract lap | same but for the bolt on the plunger after a save, R1-IN-07 |
| Motion Contract | drop 8, rise 12, settle 30, outline 15, ball 6, warning 60, reduced motion | same |
| Colors | twelve new constants, `SAVE_UNLIT`, debug view | same |
| Status line | ranks 5 to 10, texts, 180 steps | same |
| UI-01 to UI-05 | drawing code | same; UI-01 has a dark base under the body that the row does not name, with its reason in the code |
| Draw order | lamps, flashes, targets, plate, post, bats, plunger, shadows, balls, particles | same |

The first frame after a catch, a hit, a rise and an eject was followed by hand through `LampTracker`, `MovingParts` and `TableRenderer.draw()`: none shows a wrong pose. Each cue is pushed from one place, by a counter that only grows, or from the feedback of the rules.

### R1-IN-06: A hard hit on a target that does not count is neither seen nor heard

**File:** `src/render/contact-flash.ts:36-38` (not changed in this phase), `src/game/table-targets.ts:270-273`
**Severity:** information. **Proven.**
**Issue:** `ContactFlash` lets only walls, chute and bats flash. A target flashes through its feedback alone, and that comes only for a hit that drops it. After a tilt, or on the upper edge, a standing target is a wall, but a silent and dark one. In the proof, on a tilted table, a ball at 8 m/s against the cabinet flashed element 100 at 0.35, and the same ball against target 721 flashed nothing.
**Why it matters:** the ball bounces off something that does not react. The contract has no row for it.
**Fix:** let `"target"` through in `ContactFlash` while the feedback did not flash it, or write into the contract that it stays dark. A question of look, so for session 2.

### R1-IN-07: The bolt is lit on the plunger after a ball save, which the contract excludes

**File:** `src/game/table-targets.ts:297-305`, `src/render/lamps.test.ts` (row "the same ball, back after a save")
**Severity:** information. **Read only.**
**Issue:** the lit time runs on through a re-serve, because it is the same ball. D-10 says that a drain ends it, and the Lamp Contract says "Arrows and bolt are dark during a launch". The test names it as the one exception; decision and contract do not.
**Fix:** write the exception into both, or put the spinner out in `onReServe()`. Which of the two is for the user, because it changes points.

### R1-IN-08: Comments of the presentation that are behind the code

**File:** `src/sandbox/main.ts:61-66`, `src/render/moving-parts.ts:20`, `src/ui/hud.ts:28` and `186`, `src/sandbox/ball-size.test.ts:4`
**Severity:** information. **Proven** for the long lines, read only for the order.
**Issue:** the header of `main.ts` lists the order after a step as contacts, kicks, session. `targets.service()` between the last two is missing, and that order is what keeps a drained ball from being judged. The other lines run past 120 characters.
**Fix:** add the targets to the list and wrap the lines.

## Harness

### R1-IN-09: The aimed launches of the soaks follow the shortest wall, and that is the guide now

**File:** `src/harness/soak.ts:466-483` and `676` (not changed there in this phase), `src/table/spec.ts` (guide 160)
**Severity:** information. **Proven.**
**Issue:** a third of a soak's launches aim at the middle of the shortest boundary segment. On the approved table that is an arc chord at the top left, (0.031, 0.757), 0.098 m long. Since 09-11 it is the slope of the guide, (0.035, 2.150), 0.070 m long, with the targets up and down. 107 of 300 compared launches differ from those on the approved table for that reason. The CCD-off controls aim there too: one of their four escapes is now at (0.11, 2.14). No SUMMARY mentions it.
**Why it matters:** what a gate stresses changes with a new part and nobody is told. Nothing is hidden today: 630 s on the shipped table with the old aim gave 0 escapes, and in the gate as it is the ball is near the old place on 171 steps, against 103 on the approved table.
**Fix:** print the aim point in the activity line, or give the table gates a fixed list of aim points with the old one and the guide.

### R1-IN-10: The row for control 6 in 09-VALIDATION.md is not true of the game

**File:** `.planning/phases/09-new-targets/09-VALIDATION.md:78`, `src/harness/orbit-shots.test.ts:29-31`
**Severity:** information. **Proven.**
**Issue:** the row says that without the bumper condition "a launch with hold 58 or 63 scores". With `Orbits.onKick()` switched off in the whole game, the holds 57, 58, 59 and 62 to 66 pay 0 orbits, because no bat has touched the ball. The control passes because `paidAfterABat()` adds a bat touch. The title of the test says so ("pay after a bat touch"); the "Teeth" paragraph of its header and the row do not.
The condition is guarded, but by another test: with `onKick()` off the near lanes pay 3 and 8 instead of 0 and 0, and "each bat scores on the far lane" fails.
**Fix:** write into the row "a launch with hold 58 or 63 scores once a bat touch is assumed; the near lanes pay 3 and 8". Add the bat touch to the header.

### R1-IN-11: Numbers in `orbit-shots.test.ts` are from before the saucer

**File:** `src/harness/orbit-shots.test.ts:58-60` and `184-185`
**Severity:** information. **Proven.**
**Issue:** "Measured here at 0.10 m: 21 and 15" and "it is 4 for the left bat and 9 for the right one". The test plays with the cup and prints 19 and 12 today, and 3 and 8 without the bumper condition. The limits of 15 and 9 are not touched by this. The real room is 4 and 3 shots, not 6 and 6.
**Fix:** put today's numbers there and say that the cup takes 2 and 3 shots (D-13).

### R1-IN-12: `npm run check` does not ask for the activity of the drop bank

**File:** `scripts/check.mjs:126-146`, `src/game/drop-bank.table.test.ts:171` and `541`
**Severity:** information. **Proven** (the names printed in `src` compared with the lists).
**Issue:** `drop-bank/flips` and `drop-bank/random` are printed, but `drop-bank` is in no list. Every other name outside `activity.test.ts` is. The header of `check.mjs` says that the test check fails when a probe printed no line. For this one it does not, and control 8 stands in the same file.
**Also:** only the name before the slash is asked for. A missing half (`bank-down/b-...`, `saucer-bot/b`) or a missing case (`reactive-soak/saucer`, `reactive-soak/bank`) is not noticed. Each test still fails on its own zero counts.
**Fix:** add `"drop-bank"`. For the gates in two halves, let the list hold full labels.

### R1-IN-13: A recording that was broken off is kept, and the next run is green

**File:** `src/harness/replays.record.ts:115-118`, `139`, `148-151`
**Severity:** information, but to be settled before the recording in 09-25. **Proven.**
**Issue:** a file is written straight to its final name, and an existing one is kept without being read. In the proof a `nudge.txt` of 36 bytes, cut off in its header, lay in a trial folder. The recorder printed "kept nudge", wrote the other seven files and ended with exit 0. In the same way a run that stops between two scenarios can be finished after a change of the code, and the set then holds two states. No header names the commit.
**Why it matters:** the set is recorded once and closed with that commit. A replay test would find both faults, but only if it runs before the set is closed.
**Fix:** decode each kept file, compare it with a fresh run and fail when it differs. Or refuse to start when the folder holds only part of the set.
**The approved set is safe:** `REPLAY_SET=v1.1` ends with exit 1 before anything is written, also with a trial folder. An existing file is never opened for writing (`wx`). The one way left is a trial folder outside the repo that is a link into it: the check compares path texts and not real paths. It could only add a file, never change one (read only, not tried).

### R1-IN-14: Two counts that would show a fault are printed and not judged

**File:** `src/harness/saucer-a.gate.test.ts:46-67`, `src/harness/saucer-b.gate.test.ts:39-60`, `src/harness/bank-down-a.gate.test.ts:24-35`, `src/harness/bank-down-b.gate.test.ts:24-35`
**Severity:** information. **Read only**, the numbers from a run of `saucer-a`.
**Issue:** D-17 says of the eject that none may go straight down the drain. The saucer gates count `straightDrains` and `trapped`, and neither can fail them. `trapped` is not even in their activity line, and `npm run check` does not show the `[saucer-bot]` line that has it. The bank-down gates print `trapped` and do not judge it. The gates are the only long runs with the eject among moving bats and kicks. In `saucer-a` no ball drained straight in 290 catches with the bank up and 296 with it down, and none of the 800 balls was trapped.
**Fix:** `expect(straightDrains).toBe(0)` and `expect(r.trapped).toEqual([])` in the four gates.

### R1-IN-15: The cross-shot cap was measured with the bank down, but no test does it

**File:** `src/harness/root-shot.test.ts:96`
**Severity:** information. **Read only.**
**Issue:** D-29 asks for the cap to be measured again with the bank. 09-13 did that by hand, 17 contacts and 0 knocked down in both states. The test plays only the standing bank. In the table of gate files in 09-13-SUMMARY.md every other probe of D-29 has its run with the targets down: both soaks, bot, save post, gaps, traps.
**Fix:** one more run with `withTargetsDown(ALL_DOWN)` under the same cap, or a sentence in the header that this was measured once.

### R1-IN-16: `pads.test.ts` plays the same 150 balls as `trap-sweep.test.ts`

**File:** `src/harness/pads.test.ts:325-346`, `src/harness/trap-sweep.test.ts:58-66`
**Severity:** information. **Category:** necessity. **Proven.**
**Issue:** before 09-11 this sweep had a stand-in bank of its own. It now plays `TABLE_SPEC` with seed 1 over the whole playfield, which is the case "whole, seed 1" to the letter. Both print 150 drops, 150 drained, 0 stuck. It costs about 3 s of the unit suite, which is close to its time limits.
**Fix:** take the sweep out of `pads.test.ts` and keep its gaps and resting spots.

### What was checked and holds

| Question | Answer | How |
|---|---|---|
| Seed 287 of `full-table-game.ts` | Honest. Among 1 to 1,080 the same 8 seeds with all twelve parts (51, 287, 339, 347, 429, 513, 887, 1039), 287 the shortest with 8,206 steps. 13 games did not end within 20,000 steps; played on, all end after 20,074 to 30,969, and in none did a ball stay in one place for longer than the hold in the cup | run |
| Can `requireEveryPart` pass without the part? | No way found. Each count comes from the rules or their feedback. The one that is worked out, `raises`, is right in seed 287: clear on step 6,541, rise on 6,631, 90 steps later on the same ball. A serve counts the ball up in its step, and a re-serve raises nothing | run, and read |
| Three rates and rows with NaN | Covered. `Object.is` takes NaN as equal only to NaN, and the other columns of those 535 rows are compared too | read |
| Would the ledger check notice a lost ball? | Yes: it compares the balls of the world with the number the state demands, not only with the session. A ball that leaves the table and stays in the world ends in the step limit | read; 1,080 games without a mismatch |
| Seeds 1025, 1264, 1265 and three flips in `saucer-bot.test.ts` | Honest: 4.7, 3.6 and 5.9 s without the hold, caught once, never and once. They test how is counted, not how the cup plays; 800 balls per bank state do that in the gates | run |
| Ball 1084 for 1001 in `drain-bot.test.ts` | Honest: 3.8 s against 40.5 s. Ball 1001 is among the seeds of `drain-bot-a`, and on the approved table among the 20 balls of the same file | run |
| Eight chosen launches in `reactive-soak.test.ts` | Honest: 2,000 launches with seed 105 give 0 escapes, 831 drops, 757 rises, and 21 false escapes with the walls frozen, as the comment says | run |
| Moved limits | Each has its reason beside it: saucer clearance 0.8 to 0.5 m (D-13), gaps at new parts judged only for the ball that ships (09-11). No other limit in the diff of these 35 files became weaker | read |

## Controls

All ten of 09-VALIDATION.md, run on 2026-12-24 on the code of `8c70267`: `npx vitest run --reporter=verbose --maxWorkers=1 <file>`, eight files side by side, every one with exit 0 and no skipped test.

| # | Control | File | Number of this run | Fails for the reason it names |
|---|---|---|---|---|
| 1 | Guide with slope 0.40 | `src/harness/plunge-guide.test.ts` | 6 of 6 holds (76 to 81) drain after 2.47 to 2.63 s, no bat among the contacts | yes |
| 2 | No guide | same | 6 of 6 holds hit target 720 first, at 4.24 m/s or more (limit 4) | yes |
| 3 | `setSensor(true)` instead of the filter | `src/physics/element-switch.test.ts` | 200 steps in the air, height unchanged | yes |
| 4 | Test at the end of the step | `src/harness/saucer.test.ts` | 9 of 562 on-line shots missed | yes |
| 5 | Eject at 1.0 m/s from (1.45, 4.35) | same | 4 of 121 drain without a bat, 117 reach the left one | yes |
| 6 | Orbit rule without the bumper condition | `src/harness/orbit-shots.test.ts:320` | 4 launches go up over a line (58, 59, 63, 65), and all 4 pay | yes, but only with a bat touch that the test adds. A launch has none, so the condition on the bat alone already keeps it from paying. The row in 09-VALIDATION.md does not say that |
| 7 | Countdown gated by `isLive()` | `src/game/saucer.table.test.ts` | still tilted and held after 5,000 steps | yes |
| 8 | Bank raised without the clear test | `src/game/drop-bank.table.test.ts` | 0.070 m in one step at each of the three targets | yes |
| 9 | Soak with the walls of fallen targets | `src/harness/reactive-soak.test.ts` | 8 escapes that are none, x 0.097 to 0.116 | yes |
| 10 | Replay table with one approved element left out | `src/harness/approved-table.test.ts:84-93` | names "element 200 is missing" and "element 1 is missing" | yes |

## Known before

All 17 findings compared with the SUMMARY files of 09-01 to 09-22. The other findings were not reported there.

| Finding | Reported in | What was said |
|---|---|---|
| R1-IN-01 | 09-16, decision and deviation 4 | `onHold` and `onRelease` are optional because most implementers are test stand-ins; "a `hooksFor` wrapper has to pass them on". What happens otherwise was not said |
| R1-IN-02 | 09-16, "Next Phase Readiness", in part | "A catch clears the orbit flag for all balls", for Phase 11. Bumper, bat touch and the number of the shot were not named. 09-07 named `followLaunch()` |
| R1-IN-03 | 09-12, deviation 4, in part | `BallLedger.clear()` has no caller, because the list is empty at every tally and game over. For `forget()`, 09-16 only says that the path is updated instead |
| R1-IN-07 | 09-06, deviation 1; 09-08, finding 1 | The spinner stays lit on the plunger after a save, as the one exception, because a dark bolt would say that there is nothing to gain. It was passed on to a table test, not to decision or contract |
| R1-IN-10 | 09-07, "Failing controls", in part | "Bat touch assumed at the serve", holds 58, 59 and 63. That the row in 09-VALIDATION.md leaves it out was not said |
| R1-IN-11 | 09-18, "The numbers", in part | 19 and 12 with the shipped cup. The comment in the test was not changed |
| R1-IN-12 | 09-17, deviation 5, in part | The check would not notice a missing `reactive-soak/saucer`. `drop-bank` was not named |
| R1-IN-14 | 09-18, "Decisions Made", in part | A straight drain is printed and no limit, because the plan limits only direct share and returns. `trapped` was not named |
| R1-IN-15 | 09-13, "Bot, save post, cross shots" | 17 and 0, up and down. That the second is no test was not said |

Limits that the SUMMARY files already name, and that are therefore no findings here: the two open gaps at 0.12 m (09-11, 09-13), 19 of 8,465 plunges that miss the left bat (09-11), the falling targets of the long gate that no ball ever comes back to (09-13), and the 90% of the catch probe that a judgement at the end of a step would still pass, while its control fails (09-18).

---

_Reviewer: Claude, by the rules of gsd-code-reviewer. Depth: deep._
