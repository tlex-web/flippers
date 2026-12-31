---
phase: 12-first-light-finale
round: 1
reviewed: 2026-12-31
depth: deep
diff_base: 9fde6bc
reviewed_commit: 8396421
groups_done: rules
files_reviewed: 9
files_reviewed_list:
  - src/game/first-light.test.ts
  - src/game/first-light.ts
  - src/game/missions.table.test.ts
  - src/game/missions.test.ts
  - src/game/missions.ts
  - src/game/multiball.table.test.ts
  - src/game/multiball.test.ts
  - src/game/multiball.ts
  - src/game/tuning.ts
findings:
  critical: 0
  warning: 0
  info: 1
  total: 1
  necessity: 0
status: in_progress
---

# Phase 12: Code Review, Round 1

The code of plans 12-01 to 12-14, `git diff 9fde6bc..8396421 -- src scripts index.html`, read by an agent that had not written it. New source files were read in full, changed files as their diff with the code around it. "Proven" means that a run of this review or a committed test shows it. "Read" means that nobody ran it. The runs were in a scratch copy of the repo and are not kept.

This is round 1 of two. What becomes of each finding is in `12-REVIEW-LEDGER.md` (12-16).

## The full check

Run by the orchestrator with `gate.mjs`, which plays all parts of `npm run check -- --build` one after another. This review read its output and started no second one. Last lines:

```
test: passed; files 125, tests 5392, 510s;
soak: passed; files 47, tests 48, 629s;
8396421 (code 0405ed4780): ALL PASSED
```

Types, lint, format and build ended with exit 0. No finding comes from it.

## The way of one First Light

1. **Promotion.** The tenth bumper hit reaches `GameSession.onSwitch()`, `inOrder()` (`compose-game.ts`) and `Missions.onSwitch()` → `complete()` → `Ranks.promote()`.
2. **Lit.** Nobody is told. `FirstLight.isLit()` asks rank and missions on each call, so the same step counts. The star blinks (`LampTracker.updateStar()`), the line says `FIRST LIGHT AT SAUCER` after the promotion (`HudView.update()`).
3. **Catch.** `TableTargets.serviceSaucer()` pays 2,500. `Multiball.catchBall()` asks `saucerUse()` (`missions.ts`), the only place that decides, and calls `keepForFirstLight()`: mission ended without a sound, `GameSession.lockBall()`, `FirstLight.onCatch()`.
4. **Hold.** `isHoldOpen()` is true in phase `locked`, so the cup never warns. The clock stands at 45 s, muted. Cue `ballLocked`.
5. **Launch.** Space, `PlungerController.applyEdges()` with `getHandBallId()`.
6. **Start.** `Multiball.tick()` sees one ball held and one in play: `start()` → `FirstLight.start()`. Cue `firstLight`, 14 lamps in `FIRST_LIGHT_ORDER`, `ALL JACKPOTS LIT`. The cup warns and sends the first ball off after 60 steps.
7. **Four main shots.** `countTarget()`, `hearOrbit()` and `catchBall()` each call `payFirstLight()`: 75,000 through `GameSession.award()`, no promotion, the shot kept in `jackpotShots`.
8. **Two on one step.** `lastJackpot` adds up while `jackpotAge` is 0. One cue at the highest pitch (`PresentationObserver.highestShot()`), one ring for each (`EffectsTracker.onJackpot()`), one text with the sum.
9. **Save.** `isDrainSaved()` is true while `isOn()`. The ball is owed, fed and starts by itself.
10. **Clock that stands.** `FirstLight.tick(ballInPlay)` counts nothing without a ball in play. `data-frozen`, no tick.
11. **Grace.** Steps 5,400 to 5,639: the display shows 0, balls are saved and shots pay.
12. **End.** `tick()` says so at 5,640, before the contacts: `endFirstLight()`. Cue `firstLightEnd`, stars and rays out, `FIRST LIGHT n`.
13. **Handover.** Phase stays `running`, `startAge` is 1,440: no save, no sunrise, no `doubleDawn`. `Missions.startAfresh()` raises the values once.
14. **Jackpot of 40,000.** An orbit goes to `relight()`, a catch to `payJackpot()`, whose count began at 0 with the end.
15. **Last chance.** `onBallsLeft(1)` ends the multiball, a lit jackpot gets 360 steps.
16. **Mission at 100,000.** `saucerUse()` says `mission`, `complete()` pays `MISSION_RAISED_POINTS`.

Every way out was followed as well. A tilt, the last drain and game over all go through `Multiball.endTurn()`, which loses a First Light that is on. A new game goes through `FirstLight.onGameStart()` and then `Missions.onGameStart()`, in this order, so values raised on the way are first values again.

## Rules

Read against the list of the plan: readers of the phase, ways out, the switch, a second place for catch or main shot, state left over from the other kind, values raised twice, a start at the top rank in the shipped game, allocation. The rules hold in all of it. One text is wrong.

### R1-IN-01: Three comments say that the age of the end stops with the turn, and it does not

**File:** `src/game/first-light.ts:61`, `:97`, `:178`
**Severity:** INFO. **Proven.**
**Issue:** `getEndAge()` is described as "-1 before any, after the turn and in the next one", its field "Lives for a turn", and `endAges()` as "The turn or the game is over". But the age goes on over a lost ball into the tally and the next ball, as the contract asks. Only a tilt, game over, a new game and the next catch end it (`multiball.ts:235-255` says so). `multiball.test.ts` ("after lost the age of its end is 0") and `multiball.table.test.ts` ("its age goes on over lost balls, the tally and the next ball") show the behavior. Who believes the comment and writes `getEndAge() >= 0` for "this turn" shows something of the last ball on the next one; `lamps.ts` has a guard of its own against exactly that.
**Fix:** `:61` "-1 before any, after a tilt and the game, and from the next catch on. It goes on into the tally and the next ball." `:97` "Lives for a game, but not past a tilt or the next catch". `:178` "The table tilted or the game is over".
