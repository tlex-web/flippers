---
phase: 09-new-targets
round: 1
reviewed: 2026-12-24T21:00:00Z
depth: deep
diff_base: 8e5cced
reviewed_commit: 8c70267
groups_done: rules, presentation
files_reviewed: 82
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
  - src/harness/compose-game.test.ts
  - src/harness/compose-game.ts
  - src/harness/drain-bot.ts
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
  info: 8
  total: 9
  necessity: 1
status: in_progress
---

# Phase 9: Code Review, Round 1

The change is `git diff 8e5cced..8c70267` with the paths of plan 09-23. The reviewer wrote none of it and changed no source file. New files and changed game code were read in full, changed tests as a diff. Ids are `R1-`; what becomes of them goes into `09-REVIEW-LEDGER.md` (09-24).

"Proven" means that a throwaway test showed it on commit `8c70267`. It was run with `npx vitest run --reporter=default src/zz-r1.test.ts` and deleted. "Read only" means that nothing was run.

**Not finished.** The group "harness" is open; its ten controls have run. The next agent goes on there.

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

## Controls

All ten of 09-VALIDATION.md, run on 2026-12-24 on the code of `8c70267`: `npx vitest run --reporter=verbose --maxWorkers=1 <file>`, eight files side by side, every one with exit 0 and no skipped test.

| # | Control | File | Number of this run | Fails for the reason it names |
|---|---|---|---|---|
| 1 | Guide with slope 0.40 | `src/harness/plunge-guide.test.ts` | 6 of 6 holds (76 to 81) drain after 2.47 to 2.63 s, no bat among the contacts | yes |
| 2 | No guide | same | 6 of 6 holds hit the bank. The test passed; its speed was not printed in the lines looked at | yes |
| 3 | `setSensor(true)` instead of the filter | `src/physics/element-switch.test.ts` | 200 steps in the air, height unchanged | yes |
| 4 | Test at the end of the step | `src/harness/saucer.test.ts` | 9 of 562 on-line shots missed | yes |
| 5 | Eject at 1.0 m/s from (1.45, 4.35) | same | 4 of 121 drain without a bat, 117 reach the left one | yes |
| 6 | Orbit rule without the bumper condition | `src/harness/orbit-shots.test.ts:320` | 4 launches go up over a line (58, 59, 63, 65), and all 4 pay | yes, but only with a bat touch that the test adds. A launch has none, so the condition on the bat alone already keeps it from paying. The row in 09-VALIDATION.md does not say that |
| 7 | Countdown gated by `isLive()` | `src/game/saucer.table.test.ts` | still tilted and held after 5,000 steps | yes |
| 8 | Bank raised without the clear test | `src/game/drop-bank.table.test.ts` | 0.070 m in one step at each of the three targets | yes |
| 9 | Soak with the walls of fallen targets | `src/harness/reactive-soak.test.ts` | 8 escapes that are none, x 0.097 to 0.116 | yes |
| 10 | Replay table with one approved element left out | `src/harness/approved-table.test.ts:84-93` | names "element 200 is missing" and "element 1 is missing" | yes |

## Open: the group "harness"

Only five of its files were read and are in the list above. Not read, and so not in the list: the other changed files in `src/harness`, among them `full-table-game.ts`, of which only the first two thirds were seen. This command names them all:

`git diff --name-only 8e5cced..8c70267 -- src scripts ':!src/harness/recordings' | while read -r p; do grep -qxF -- "  - $p" 09-REVIEW-ROUND1.md || echo "$p"; done`

---

_Reviewer: Claude, by the rules of gsd-code-reviewer. Depth: deep._
