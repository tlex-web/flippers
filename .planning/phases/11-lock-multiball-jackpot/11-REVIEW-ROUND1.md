---
phase: 11-lock-multiball-jackpot
round: 1
reviewed: 2026-12-27T22:45:00Z
depth: deep
diff_base: 2b13376
reviewed_commit: abcd523
groups_done: rules
files_reviewed: 35
files_reviewed_list:
  - src/control/plunger-controller.test.ts
  - src/control/plunger-controller.ts
  - src/game/ball-ledger.test.ts
  - src/game/ball-ledger.ts
  - src/game/ball-search.table.test.ts
  - src/game/drop-bank.table.test.ts
  - src/game/drop-bank.test.ts
  - src/game/drop-bank.ts
  - src/game/game-session.test.ts
  - src/game/game-session.ts
  - src/game/missions.table.test.ts
  - src/game/missions.test.ts
  - src/game/missions.ts
  - src/game/multiball.table.test.ts
  - src/game/multiball.test.ts
  - src/game/multiball.ts
  - src/game/orbits.test.ts
  - src/game/orbits.ts
  - src/game/per-ball.test.ts
  - src/game/per-ball.ts
  - src/game/ranks.ts
  - src/game/reactive-elements.test.ts
  - src/game/reactive-elements.ts
  - src/game/saucer.table.test.ts
  - src/game/saucer.test.ts
  - src/game/saucer.ts
  - src/game/spinner.test.ts
  - src/game/spinner.ts
  - src/game/table-targets.test.ts
  - src/game/table-targets.ts
  - src/game/tuning.ts
  - src/physics/hold-release.test.ts
  - src/physics/planck-world.ts
  - src/physics/types.ts
  - src/table/spec.ts
findings:
  critical: 0
  warning: 0
  info: 2
  total: 2
  necessity: 0
status: in_progress
---

# Phase 11: Code Review, Round 1

The code of plans 11-01 to 11-19, `git diff 2b13376..abcd523 -- src scripts index.html`, read by agents that had not written it. New files were read in full, changed files as their diff with the code around it. "Proven" means that a small run showed it; the runs were in a scratch copy of the repo and are not kept. "Read" means that nobody ran it.

This is round 1 of two. What becomes of each finding is in `11-REVIEW-LEDGER.md` (11-22).

## The way of two balls

1. **Target.** The bus reaches `TableTargets.recordHit()`; `serviceBank()` drops the target, pays, and calls `GameSession.onSwitch("target")` (`table-targets.ts`). `inOrder()` passes it to targets, multiball, missions (`compose-game.ts`).
2. **Lock lit.** `Multiball.countTarget()` compares the bank's clears with `clearsSeen`. The second target of the first lock, or the second bank, sets `lockLit` (`multiball.ts`).
3. **Catch.** `TableTargets.serviceSaucer()` holds the ball, pays 2,500 and sends `"saucer"`. `Multiball.catchBall()` asks `saucerUse()` (`missions.ts`) and locks: `Missions.freezeForLock()`, then `GameSession.lockBall()`. `isHoldOpen()` keeps the cup shut.
4. **Feed.** `GameSession.feedOwed()` puts the second ball on the plunger in the same step, once `isChuteFree()`; `PlanckWorld.refreshHeld()` makes the locked one solid.
5. **Launch.** `PlungerController.onReleaseEdge(getHandBallId())`. A weak plunge falls back and changes nothing.
6. **Start.** `updateRoles()` says `inPlay` once the ball is left of the chute, `Multiball.tick()` starts Double Dawn in the same step, and `Saucer.releaseSoon()` warns and ejects 60 steps later.
7. **Save.** `service()` takes the drains in ascending id, `isDrainSaved()` answers to step 1,439, `oweSaved()` counts, `feedOwed()` feeds and marks the ball.
8. **Relaunch.** After 12 ticks of rest `getSelfStartBallId()` names it, `launchFull()` sends it off.
9. **Jackpot.** A catch goes to `payJackpot()`: `award()`, `Ranks.onJackpot()`, unlit.
10. **Relight.** `passOrbit()` sends `"orbit"`, and `relight()` lights it.
11. **End and last chance.** `onBallsLeft(1)` stops it. A lit jackpot gets 360 steps, counted by `tickLastChance()` while no ball is held.
12. **Cue.** `PresentationObserver.observe()` compares the counters: `lockLit`, `ballLocked`, `doubleDawn`, `jackpotLit`, `jackpot` or `jackpotUp`, `multiballEnd`.
13. **Lamp.** `LampTracker.updateMultiball()` drives suns, rays and arrows, `addSunrise()` the start, `updateSave()` the save (`lamps.ts`).
14. **HUD.** `HudView.update()` picks one status: `ballLocked`, `lastChance`, `jackpot`, `doubleDawn`, `jackpotLit`, `lock`, `oneBall`.

## Rules

Nothing wrong was found in how a ball is locked, fed, saved, launched, paid or lost. Asked in particular, and in order: state per ball (bat touch, sweep, kicks, sensor cooldowns, launches, still steps, search kicks, own start) is kept by id and freed with its ball; drains go by ascending id; `clearOwed()` runs at a tilt, at the end of the turn and at a new game; an open hold ends with the phase; there is one `saucerUse()` and one orbit; every rule of the phase asks `lockRules`; `holdBall()`, `releaseBall()` and `applyImpulse()` refuse numbers that are not finite. With at most two balls the world's list is always in the order of the ids, because a removal leaves one ball and a new one comes behind it, so the loops over `getBalls()` in `serviceSaucer()` and at the spinner do not depend on more than the ids.

### R1-IN-01: The last chance is almost over before the ball that is left can be shot, when that ball still waits for its own start

**File:** `src/game/multiball.ts:164-167` (`tickLastChance`), `:343-349` (`onBallsLeft`)
**Severity:** INFO. **Proven.**
**Issue:** the 360 steps of the last chance stand still only while the ball is held. When the ball that is left was saved in the last moment and lies on the plunger, they run through its 12 steps of rest and its whole way to the left bat. Measured with the rig of `multiball.table.test.ts`: first ball saved at step 1,430, 1,436 or 1,439 of Double Dawn, the other one lost at 1,440, jackpot lit. At the first touch of a bat 46, 40 and 37 of the 360 steps are left. So the rays blink and `lastChance` is shown for about 2.7 s in which nobody can do anything. It is what D-23 says to the letter ("stand still while the ball that is left is held"), so this is no broken rule. It is rare: the loss has to come within about a second and a half after the end of the save.
**Fix:** none, or let the time stand while no ball is in play: pass `ballInPlay` on to `tickLastChance()` and count only then. With one ball in the cup that is the same as today. It changes a rule of the user's decision D-23, so it has to be asked or left.

### R1-IN-02: Two comments run past the width of the file

**File:** `src/game/game-session.ts:654`, `src/harness/compose-game.ts:313`
**Severity:** INFO. **Read.**
**Issue:** 133 and 111 characters where the text around them ends at 100: a sentence was put in later and not wrapped. Prettier does not wrap comments, so no check says so.
**Fix:** wrap both.
