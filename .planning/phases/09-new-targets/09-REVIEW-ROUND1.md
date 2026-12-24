---
phase: 09-new-targets
round: 1
reviewed: 2026-12-24T21:00:00Z
depth: deep
diff_base: 8e5cced
reviewed_commit: 8c70267
groups_done: rules
files_reviewed: 36
files_reviewed_list:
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
  - src/physics/element-switch.test.ts
  - src/physics/fixture-free.test.ts
  - src/physics/hold-release.test.ts
  - src/physics/planck-world.ts
  - src/physics/types.ts
  - src/sim/loop.flippers.test.ts
  - src/table/resolve.test.ts
  - src/table/resolve.ts
  - src/table/spec.ts
  - src/table/table-world.test.ts
findings:
  critical: 0
  warning: 1
  info: 5
  total: 6
  necessity: 1
status: in_progress
---

# Phase 9: Code Review, Round 1

The change is `git diff 8e5cced..8c70267` with the paths of plan 09-23. The reviewer wrote none of it and changed no source file. New files and changed game code were read in full, changed tests as a diff. Ids are `R1-`; what becomes of them goes into `09-REVIEW-LEDGER.md` (09-24).

"Proven" means that a throwaway test showed it on commit `8c70267`. It was run with `npx vitest run --reporter=default src/zz-r1.test.ts` and deleted. "Read only" means that nothing was run.

**Not finished.** The group "harness" and the ten controls are open. The next agent goes on there.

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

---

_Reviewer: Claude, by the rules of gsd-code-reviewer. Depth: deep._
