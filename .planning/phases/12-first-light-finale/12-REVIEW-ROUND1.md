---
phase: 12-first-light-finale
round: 1
reviewed: 2026-12-31
depth: deep
diff_base: 9fde6bc
reviewed_commit: 8396421
groups_done: rules, harness
files_reviewed: 35
files_reviewed_list:
  - scripts/check.mjs
  - src/game/first-light.test.ts
  - src/game/first-light.ts
  - src/game/missions.table.test.ts
  - src/game/missions.test.ts
  - src/game/missions.ts
  - src/game/multiball.table.test.ts
  - src/game/multiball.test.ts
  - src/game/multiball.ts
  - src/game/tuning.ts
  - src/harness/compose-game.test.ts
  - src/harness/compose-game.ts
  - src/harness/first-light-game.test.ts
  - src/harness/first-light-game.ts
  - src/harness/first-light-probe-a.gate.test.ts
  - src/harness/first-light-probe-b.gate.test.ts
  - src/harness/first-light-probe.test.ts
  - src/harness/first-light-probe.ts
  - src/harness/full-table-game.ts
  - src/harness/mission-players.test.ts
  - src/harness/mission-players.ts
  - src/harness/mission-scores.test.ts
  - src/harness/mission-scores.ts
  - src/harness/multiball-game.ts
  - src/harness/multiball-watchdog-c.gate.test.ts
  - src/harness/multiball-watchdog.test.ts
  - src/harness/multiball-watchdog.ts
  - src/harness/replay-drive.ts
  - src/harness/replay-record.test.ts
  - src/harness/replay-record.ts
  - src/harness/replay-scenarios.test.ts
  - src/harness/replay-scenarios.ts
  - src/harness/replays.record.ts
  - src/harness/scripted-game.ts
  - src/harness/top-rank.ts
findings:
  critical: 0
  warning: 0
  info: 3
  total: 3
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

## Harness

The four closed sets name `finaleRules: false` in every game they build, and the option is asked for and not only what came of it. No recording changed. Every activity label of the phase is asked for in `scripts/check.mjs` (`multiball-watchdog/c`, `/unit-finale`, `first-light-probe/a`, `/b`, `/unit`, `first-light-game`). All references of `mission-scores.ts` and `first-light-probe.ts` stand in `12-MEASUREMENTS.md` with the same numbers, and the limits follow from them: aiming per minute at least 343,577 and saucer at most 381,756 give 1.111, the probe 11.68 to 15.32. The game to record is equal at 60, 120 and 144 Hz and has every part.

**A start at the top rank** cannot be reached in the shipped game. Only tests and `src/harness/mission-players.ts` and `multiball-watchdog.ts` import `top-rank.ts`, `main.ts` does not read `composeGame().ranks`, and the bundle of this commit holds neither `promoteToTop` nor `fromDawnwarden`.

**Tried beyond the suite:** 140 games of the watchdog from Dawnwarden with seeds it never plays (5000 to 5059, 6000 to 6079), with observer, effects, lamps and HUD attached. Each step asked for two balls while First Light is on, its phase, no mission, the total, one cue for each start, end and catch, one ring for each jackpot, star and diamond never together, no fourth rise of a lamp, the mission line, the marks on the time, and the texts that may show. Nothing was wrong. The 80 games of the second block alone have 1,313,087 steps, 80 starts, 60 ends on time and 1,352 jackpots. That the judge can say no showed by accident: once it ran while the limit of three was taken out for a control, and it named seed 6003, step 13,092.

### R1-IN-02: Two texts promise more than the runs show

**File:** `src/harness/first-light-probe.ts:6`, `src/harness/mission-scores.ts:18-19`, `src/harness/first-light-game.ts:161`
**Severity:** INFO. The first is **proven**, the second **read**.
**Issue:**
- "Only this probe judges what one pays" and "What one First Light pays is the matter of first-light-probe.ts". The probe judges how many jackpots there are, and the points are only printed. Twenty made-up First Lights with 13 or 14 jackpots and 1 point each pass `judgeFirstLights()` without a problem. The 75,000 of a jackpot are held by unit tests, so no fault can hide there. But the 157,000 other points of a First Light are judged by nobody, and the texts say otherwise. The same page says "judges the number of jackpots" further down.
- "Ten minutes with the seeds 401 to 1707 found no shorter one." The search gave games up at 22,500 steps, and the chosen one has 23,477. So it could not have found one between the two. 12-13-SUMMARY says it, the comment does not. It will be frozen with the recording.

**Fix:** "judges how many jackpots one brings; its points are printed", in both files. At the seed: "no game under 22,500 steps with all of it". Both before 12-19.

### R1-IN-03: Lines that were not wrapped, and a list that misses its newest member

**File:** `src/table/spec.ts:826-831`, `src/render/lamps.ts:1160`, `:1581`, `:1782`, `src/render/table-renderer.ts:1309`, `src/harness/mission-scores.ts:236`, `src/harness/mission-scores.test.ts:202`
**Severity:** INFO. **Read**, the last one **proven**.
**Issue:** the comment at `V11_FULL_TABLE_SPEC` says who plays on the table and why it is never edited. It names three sets and three tests, and the game of `v1.1-first-light` plays on it since 12-13. In the next five places a sentence was put in later, and lines of 120 to 152 characters stand in text that ends at 100; Prettier leaves comments alone. The title of the last one prints as "a shift of 20% undefined is found", because `%%` is not a percent sign there.
**Fix:** name the fourth set, and its test when 12-19 adds it. Wrap the five. Write "20 percent" in the title.
