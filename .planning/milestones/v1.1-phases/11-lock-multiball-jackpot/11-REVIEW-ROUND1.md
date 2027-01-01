---
phase: 11-lock-multiball-jackpot
round: 1
reviewed: 2026-12-27T23:19:24Z
depth: deep
diff_base: 2b13376
reviewed_commit: abcd523
groups_done: rules, harness, presentation
files_reviewed: 106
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
  - src/render/lamps.test.ts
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
  - src/render/table-renderer.test.ts
  - src/render/table-renderer.ts
  - src/sandbox/ball-size.test.ts
  - src/sandbox/cue-pipeline.test.ts
  - src/sandbox/game-e2e.test.ts
  - src/sandbox/main-boot.test.ts
  - src/sandbox/main.ts
  - src/sandbox/presentation-observer.test.ts
  - src/sandbox/presentation-observer.ts
  - src/sandbox/presentation.determinism.test.ts
  - src/sandbox/skill-shot-e2e.test.ts
  - src/table/spec.ts
  - src/ui/hud-layout.test.ts
  - src/ui/hud.test.ts
  - src/ui/hud.ts
findings:
  critical: 0
  warning: 1
  info: 8
  total: 9
  necessity: 0
status: issues_found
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

**File:** `src/game/game-session.ts:654`, `src/harness/compose-game.ts:313`, `src/harness/multiball-game.ts:19`, `src/table/spec.ts:825-831`, `src/sandbox/main.ts:69`, `src/sandbox/presentation.determinism.test.ts:92`, `src/game/multiball.table.test.ts:2488`, `src/game/multiball.test.ts:18`
**Severity:** INFO. **Read.**
**Issue:** in the first three a sentence was put in later and the lines not wrapped (133, 111 and 159 characters, the text around them ends at 100). Prettier does not wrap comments, so no check says so. The last four are the same (149, 142, 114 and 114). The fourth, at `V11_FULL_TABLE_SPEC`, says that the sets `v1.1-targets` and `v1.1-missions` play on that list. Since 11-18 `v1.1-multiball` does too, and it is the one that is still to be recorded.
**Fix:** wrap the seven, and name the third set.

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

## Presentation

Every new cue, lamp and text was compared with its row in `11-UI-SPEC.md`, from the source and not from the summaries. The one place where the game does not do what a row says is R1-WR-01. Where the contract is silent or contradicts itself, R1-IN-08 says so.

| Part | Compared with | Result |
|------|---------------|--------|
| 8 new cues: `lockLit`, `ballLocked`, `doubleDawn`, `jackpot`, `jackpotUp`, `jackpotLit`, `multiballEnd`, `ballClack` | Sound Contract: notes, length, peak, voices, rank, pitch steps | as written, 41 kinds in all |
| Click of two balls | from 1 m/s, once in 12 steps, also on the ball in the cup | as written |
| Suns, rays, cup ring, diamond, arrows, save ring | "What shows at the saucer" and "Save lamp", row by row | as written, but for the rare fourth flash (R1-IN-07) |
| Sunrise | order, 18 steps each, dark by step 131, two steady suns with reduced motion | as written |
| Payoff of a jackpot | ring 0.30 to 0.60 m in 24 steps, 12 sparks from 0.47 m within 20 degrees, no shake, no flash | as written |
| Drains | the rows of "When a ball drains" | as written |
| Tilt with two balls | the five steps of "Tilt" | not when both are gone at once: R1-WR-01, R1-IN-06 |
| Status line | ranks 1 to 19, their texts and times | same order in `hud.ts`; no text over 23 characters |
| Mission line, frozen time, hint to launch | "Mission line", `data-frozen`, acceptance 17 and 18 | as written |
| Ball after a drain, plunger of a ball that starts by itself | drawn by id; pull, snap, settling | as written |
| Sizes and reduced motion | the rows of the Motion Contract; `hud-layout.test.ts` holds the widths | as written, read only. The pages were not opened again; 11-13 and 11-19 looked at them |

No text in `src` says that the 6.9 ms for 144 Hz are kept, and `look/LOOK.md` says that they were not shown to be. `src/sandbox/main.ts:13` says that motion "stays smooth at 60, 120 and 144 Hz". That is older than this phase and is about drawing between two steps.

### R1-WR-01: A tilt that ends the turn on its own step has no buzzer and no shake

**File:** `src/sandbox/presentation-observer.ts:359-362` (`observe`), `src/game/game-session.ts:973-991` (`ballSearch`)
**Severity:** WARNING. **Proven.**
**Issue:** the observer sounds the tilt when it sees the state change to `"tilted"`. After a tilt with two balls, one at rest on the plunger is given up at once and an owed one is cleared. When that leaves none, the session goes from `"playing"` to `"bonus"` within one step and the observer never sees `"tilted"`. Shown in the real Double Dawn: both balls drain on one step in the save, and the fourth nudge comes 1 to 12 steps later, while the first saved ball lies on the plunger. The step then has `nudge` and `ballLost`, no `tilt`, and `onTilt()` is not called. The turn is a forfeit. One step later than that the ball has left, and `nudge` and `tilt` are there. The contract asks for "`TILT`, buzzer and shake as today" on the step of the tilt. The player loses the turn and hears two harmless tones; only `TILT · NO BONUS` tells what happened. It is rare, about a tenth of a second after two balls were saved together, but it hides the reason for the loss of a ball.
**Fix:** let the observer also take a change from `"playing"` to `"bonus"` with `isBonusForfeit()` for a tilt (`ObserverSession` has to ask for it). A ball that drains on the very step of a tilt then buzzes too, also with one ball. Add this case to the tilt rows of `cue-pipeline.test.ts`.

### R1-IN-06: Two balls given up on one step show both rings at the place of one

**File:** `src/game/game-session.ts:711-714`, `src/sandbox/presentation-observer.ts` (loop over `getGiveUpCount()`)
**Severity:** INFO. **Proven**, with a second ball that the test fed.
**Issue:** the session keeps the place of the last ball only, and the observer draws one ring per ball there. With two balls on each other in the chute at (3.01, 6.10) and (3.01, 6.30), a tilt gives both up, and both rings are at (3.02, 6.30). The upper ball vanishes without one, and `ballLost` starts twice on the step. The contract wants the ring where the ball lies. In the chute the two places are 0.2 m apart, so little is seen. Two balls stuck elsewhere since the same step would show it over any distance; that was not run.
**Fix:** none, or keep the last two places and ask for them by number.

### R1-IN-07: With a mission, the sunrise and a jackpot at once an orbit arrow comes on four times in a second

**File:** `src/render/lamps.ts` (`updateMultiball`, `addSweep`, `addSunrise`)
**Severity:** INFO. **Proven** on the lamps with made-up rules.
**Issue:** 11-14 named the case and tested each two of the three lights together. All three were counted here with `mostRises()` of `lamps.test.ts`: 15,120 pairs, the lap beginning 120 steps before to 130 after the start of Double Dawn, the jackpot paid 61 to 299 steps after it, each every second step. The most is four times in 120 steps, in 605 pairs, with the lap from step -44 to 114 and the jackpot from step 61 to 127. The Motion Contract says "No lamp changes faster than 2 Hz", and the tests hold three as the limit of WCAG 2.3.1. In a game it needs a completed mission and a catch within about half a second after the first ball left the cup. The arrow is small, so the rule about flashing areas is not touched.
**Fix:** none, or let the arrows skip their turn in the lap while `getStartAge()` is below 131. The contract should name the exception either way.

### R1-IN-08: Three sounds on which the contract is silent or says two things

**File:** `src/sandbox/presentation-observer.ts` (`observe`, `observeBank`), `11-UI-SPEC.md:266, 269, 393`
**Severity:** INFO. **Read.**
**Issue:**
- **Mission and jackpot on one step.** Line 266 says "never `rankUp` beside it". Line 269 says that both fanfares are heard. The code plays `missionDone` beside a jackpot that promotes, and keeps `rankUp` for a mission that promotes beside a later jackpot. That is the sensible reading, and acceptance 22 asks for no more, but line 266 forbids it to the letter.
- **`lockLit` in place of `sweep`.** Two targets with one shot often light the first lock of a game, and then the sweep has no sound. The contract names only `bankClear`. The points and the count of the sweep stay.
- **The kick that frees two wedged balls** makes no sound (`getBallSearchCount()`: "there is no cue this phase"). A player who does not touch the keys sees a ball jump without a reason, once and rarely.
**Fix:** no code. Put the three into the contract as they are.

## Leads of earlier plans

| From | Lead | End |
|------|------|-----|
| 11-14 | An arrow can flash four times in a second | true, R1-IN-07 |
| 11-14 | A step with its frame allocates 2.4 kB with sunrise and jackpots, 1.2 kB without | not measured again. Read: none of the new code that runs in a step or a frame makes an object, an array or a text, but for a HUD text when it changes. So boxed numbers stay the likely cause, not proven. No fault |
| 11-15 | `rankUp` or `missionDone` beside a jackpot | R1-IN-08 |
| 11-15 | `lockLit` replaces `sweep` | R1-IN-08 |
| 11-15 | The kick that frees wedged balls is silent | R1-IN-08 |
| 11-16 | Node and Chrome play one seed differently | R1-IN-04 |
| 11-18 | `replay-scenarios.test.ts` once ended with "Worker exited unexpectedly" | not seen again: the file passed four times alone, took part in one more run, and needs at most 245 MB. In 11-18 a time limit stood on the command and a search ran beside it. Likely the cause, not proven |
| 11-17 | With `?debug=1` the plunger is drawn at its charge | true (`main.ts:558`). It is the diagnosis view, and the contract does not speak of it. No fault |
| 11-13 | `WARNING` can be read on 119 steps, not 120 | true. The step of the nudge counts as the first. So since Phase 4, held by a test of the session, 8 ms. No fault |

## Controls

Each ran once on `abcd523` in the scratch copy. "Broken" means that one rule was changed there and set back. "Suite" means that the control is a test of its own, which passes when the broken variant fails.

| Plan | Control | Command (`npx --no-install vitest run ...`) | Result of this run | Fails for the reason it names |
|------|---------|---------|--------------------|-------------------------------|
| 11-01 | Rollover 499 in `TABLE_SPEC` alone, against the closed replays | broken; `replay-targets` `replay-missions` | 29 of 29 pass, as they should: the sets do not play on the table that ships | - |
| 11-01 | The same in the frozen list | broken; the two and `replay-scenarios` | 14 of 86 fail: "the replays play just the approved elements", `score: recorded 104600, now 105600` | yes |
| 11-01 | Scenario without the switch | broken; `replay-scenarios` | 2 of 57 fail: `nudge: the option lockRules: expected undefined to be false`, the same for `ball-search` | yes |
| 11-02 | Held ball without `refreshHeld()` | suite; `hold-release -t control` | 4 pass, 2 of them this one: no shot hits, shots go through the middle | yes |
| 11-03 | Hooks that drop the ball | suite; `compose-game -t control` | passes: the shot of A is gone too | yes |
| 11-04 | Pass over the spinner that is too slow | broken; `table-targets` `spinner` `compose-game` | 1 of 272 fails: "a pass too slow to turn the plate does not bring the pay back" | yes |
| 11-05 | Launch after 2 steps of rest | suite; `plunge-guide -t control` | passes: another way, two hits on the left sling | yes |
| 11-05 | Lower ball first | suite; `compose-game -t control` | passes: neither leaves the chute in 600 steps | yes |
| 11-05 | Ball on the plunger after a tilt | suite; `ball-search.table -t control` | passes: not gone on after 20,000 steps | yes |
| 11-06 | Two balls without continuous collision, and a wall only in the list | suite; `two-balls -t control` | 2 pass | yes |
| 11-07 | Clears seen only outside of multiball | broken; `multiball` `multiball.table` | 9 of 547 fail: "a bank cleared while Double Dawn runs counts for nothing, then or later", `progress: 1` for `0` | yes |
| 11-09 | A save that starts afresh with each saved ball | broken; the same two | 70 of 547 fail: "two balls that came back make the save no longer", and turns that never end | yes |
| 11-10 | Mission clock without `!multiball.isActive()` | broken; `multiball.table` `compose-game` | 7 of 475 fail: "two balls in play and none held, step 0", `left: 2398` for `2400` | yes |
| 11-11 | The wirings of the state table, and no search in play | suite; `multiball.table -t control` | 10 pass, 7 of them these | yes |
| 11-11 | Watchdog without the plunger rule, without the search, with an unknown ball | suite; `multiball-watchdog -t control` | 3 pass | yes |
| 11-13 | `ballLocked` below the start of a mission | broken; `hud` | 1 of 245 fails: `BALL LOCKED · LAUNCH at 0 over DROP 2 TARGETS at 179` | yes |
| 11-13 | A text of 30 characters | broken; `hud` `hud-layout` | 7 of 303 fail: `expected 30 to be 23`. The run over the real pages was not repeated | yes |
| 11-14 | Diamond left to the old rule | broken; `lamps` | 12 of 180 fail, the tracer of the lamps first | yes |
| 11-15 | Jackpot of middle rank | broken; `recipes` `voice-pool` `cue-pipeline`. Also in the suite | 4 of 178 fail: "a jackpot stays while every other kind starts", "every node of both fanfares stops at its own end" | yes |
| 11-18 | A game without a lock, a hit of two balls, a jackpot, or the lock rules | suite; `multiball-game -t control` | 5 pass | yes |

The controls of the suite ran as one command with `-t control`: 36 tests in 10 files passed.
