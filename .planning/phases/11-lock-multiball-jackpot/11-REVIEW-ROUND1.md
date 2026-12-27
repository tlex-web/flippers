---
phase: 11-lock-multiball-jackpot
round: 1
reviewed: 2026-12-27T22:45:00Z
depth: deep
diff_base: 2b13376
reviewed_commit: abcd523
groups_done: rules, harness
files_reviewed: 99
files_reviewed_list:
  - index.html
  - scripts/check.mjs
  - src/app/ball-clack.test.ts
  - src/app/ball-clack.ts
  - src/app/cue-queue.test.ts
  - src/app/cue-queue.ts
  - src/audio/audio-engine.test.ts
  - src/audio/recipes.test.ts
  - src/audio/recipes.ts
  - src/audio/voice-pool.test.ts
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
  - src/harness/compose-game.test.ts
  - src/harness/compose-game.ts
  - src/harness/drain-bot.test.ts
  - src/harness/drain-bot.ts
  - src/harness/full-table-game.ts
  - src/harness/mission-players-gate.ts
  - src/harness/mission-players.test.ts
  - src/harness/mission-players.ts
  - src/harness/mission-scores.test.ts
  - src/harness/mission-scores.ts
  - src/harness/mission-shots.test.ts
  - src/harness/multiball-game.test.ts
  - src/harness/multiball-game.ts
  - src/harness/multiball-watchdog-a.gate.test.ts
  - src/harness/multiball-watchdog-b.gate.test.ts
  - src/harness/multiball-watchdog.test.ts
  - src/harness/multiball-watchdog.ts
  - src/harness/orbit-shots.test.ts
  - src/harness/plunge-guide.test.ts
  - src/harness/replay-missions.test.ts
  - src/harness/replay-record.test.ts
  - src/harness/replay-record.ts
  - src/harness/replay-scenarios.test.ts
  - src/harness/replay-scenarios.ts
  - src/harness/replay-targets.test.ts
  - src/harness/replays.record.ts
  - src/harness/saucer-bot.ts
  - src/harness/scripted-game.ts
  - src/harness/two-balls-a.gate.test.ts
  - src/harness/two-balls-b.gate.test.ts
  - src/harness/two-balls.test.ts
  - src/harness/two-balls.ts
  - src/physics/hold-release.test.ts
  - src/physics/planck-world.ts
  - src/physics/types.ts
  - src/render/effects.ts
  - src/render/interpolate.test.ts
  - src/render/interpolate.ts
  - src/render/lamps.ts
  - src/render/moving-parts.test.ts
  - src/render/moving-parts.ts
  - src/render/palette.test.ts
  - src/render/palette.ts
  - src/render/particles.test.ts
  - src/render/particles.ts
  - src/render/plunger-motion.test.ts
  - src/render/plunger-motion.ts
  - src/render/save-post.test.ts
  - src/render/static-layer.test.ts
  - src/render/table-renderer.ts
  - src/sandbox/ball-size.test.ts
  - src/sandbox/main-boot.test.ts
  - src/sandbox/main.ts
  - src/sandbox/presentation-observer.ts
  - src/sandbox/skill-shot-e2e.test.ts
  - src/table/spec.ts
  - src/ui/hud-layout.test.ts
  - src/ui/hud.ts
findings:
  critical: 0
  warning: 0
  info: 5
  total: 5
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

### R1-IN-02: Texts that were not finished or lag behind

**File:** `src/game/game-session.ts:654`, `src/harness/compose-game.ts:313`, `src/harness/multiball-game.ts:19`, `src/table/spec.ts:825-831`
**Severity:** INFO. **Read.**
**Issue:** in the first three a sentence was put in later and the lines not wrapped (133, 111 and 159 characters, the text around them ends at 100). Prettier does not wrap comments, so no check says so. The fourth, at `V11_FULL_TABLE_SPEC`, says that the sets `v1.1-targets` and `v1.1-missions` play on that list. Since 11-18 `v1.1-multiball` does too, and it is the one that is still to be recorded.
**Fix:** wrap the three, and name the third set.

## Harness

The switch is asked for by name in every game of the closed sets (`makeRules()`, the `game` scenario, `playFullTable()`), and `expectLockOff()` checks the option itself. The hooks of all bots and tests pass the ball on. The limits in `mission-scores.test.ts` follow from the stored numbers: 15.8% and 14.2% of the means, and 513,192 against 589,981 points at worst, which is the 0.87 of the text. The gates name what they have to have done, and `scripts/check.mjs` asks for `two-balls/a`, `/b`, `/unit`, `multiball-watchdog/a`, `/b`, `/unit` and `multiball-game`. `measure-players.mjs` and `search-multiball-seed.mjs`, which comments name, are there.

### R1-IN-03: Nobody checks that two balls in play do not pass through each other

**File:** `src/harness/two-balls.ts:219-244`
**Severity:** INFO. The gap is **read**, that nothing is wrong today is **proven**.
**Issue:** the soak judges each ball against walls, targets, bumpers, bats and the ball in the cup, but not the two balls in play against each other. D-30 says that they collide everywhere. The header lists what is judged and claims no more, but MBALL-05 rests on this soak. A throwaway test threw two balls at each other head on (1,202 cases, 36 to 60 m/s, 432,720 steps) and looked for steps in which their straight ways come nearer than 0.17 m without a contact of the two. After the first step of a case there is none; the 23 on a first step are balls that my test had put into a bumper. With `bullet: false` 459 cases have 421. So the engine does what D-30 asks for.
**Fix:** add the check to `playTwoBallCase()`: `through: "other ball"` when the relative way of the two swaps sides nearer than `2 * radius - 0.03` and `contacts.ball` did not grow in that step. The control without continuous collision then has a case for it as well.

### R1-IN-04: Why Node and Chrome play the same seed differently, and what else follows from it

**File:** `src/harness/multiball-game.ts:22-23`, `src/harness/replay-record.ts:59-86`
**Severity:** INFO. That the functions differ is **proven**, that this alone makes the games differ is **read**.
**Issue:** 11-16 left the cause open. Bit by bit over 200,000 arguments, Node 26.15.1 (V8 14.6) and Chrome 159 give different results for `Math.sin`, `Math.cos`, `Math.tan`, `Math.atan2` and `Math.exp`, and the same for `Math.sqrt`, `Math.hypot` and `Math.pow`. The engine turns every body with `sin` and `cos`, and `src/table/resolve.ts` and `src/physics/constants.ts` use them for edges and for the slope. One last bit is enough for another game after a few bounces. Nothing is wrong with the rules, and a player notices nothing. But the same can happen between two versions of Node: an update that brings another V8 can make all closed recordings differ without any change of the code. Each stored file names its Node in the header, but no text says what the version decides, and a reader would look for the fault in the game.
**Fix:** say it once, where the sets are described (`RECORDING_SETS`): when every set differs at once, compare `process.version` with the `node=` of the files first.

### R1-IN-05: The check does not ask for the new proof of the ball search

**File:** `scripts/check.mjs:198`, `src/game/ball-search.table.test.ts:415`
**Severity:** INFO. **Read.**
**Issue:** `ball-search/tilt-with-two` reports its activity, but the list has only `ball-search`, and any older line with that beginning satisfies it (`activityProblems()`). When the new block is skipped or lost, the check stays green. It is the proof of D-28 for the ball on the plunger.
**Fix:** add `"ball-search/tilt-with-two"` to the list of `test`.
