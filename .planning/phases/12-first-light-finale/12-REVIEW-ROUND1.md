---
phase: 12-first-light-finale
round: 1
reviewed: 2026-12-31
depth: deep
diff_base: 9fde6bc
reviewed_commit: 8396421
groups_done: rules, harness, presentation
files_reviewed: 57
files_reviewed_list:
  - scripts/check.mjs
  - src/app/cue-queue.test.ts
  - src/app/cue-queue.ts
  - src/audio/recipes.test.ts
  - src/audio/recipes.ts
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
  - src/render/effects.ts
  - src/render/lamps.test.ts
  - src/render/lamps.ts
  - src/render/palette.test.ts
  - src/render/palette.ts
  - src/render/particles.test.ts
  - src/render/particles.ts
  - src/render/save-post.test.ts
  - src/render/table-renderer.test.ts
  - src/render/table-renderer.ts
  - src/sandbox/cue-pipeline.test.ts
  - src/sandbox/game-e2e.test.ts
  - src/sandbox/presentation-observer.test.ts
  - src/sandbox/presentation-observer.ts
  - src/sandbox/presentation.determinism.test.ts
  - src/ui/hud-layout.test.ts
  - src/ui/hud.test.ts
  - src/ui/hud.ts
findings:
  critical: 0
  warning: 0
  info: 6
  total: 6
  necessity: 0
status: issues_found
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

## Presentation

Lamps, effects, renderer, HUD, observer and recipes were compared with their rows of the contract. `index.html`, `src/sandbox/main.ts` and the voice pool have no change in this phase. A light that outlives its reason was looked for at the end, a tilt, the tally, the next ball, game over and a new game: `addFirstLight()` forgets its light as soon as the turn ends, and `sinceAward()` takes the rays from jackpots paid before the end. Nothing is made per step: 200,000 calls each cost 0.14 bytes for `lamps.update()`, 0.29 for `observe()`, 0.10 for `Multiball.tick()`, 3.75 for a step with a paid jackpot, and 16 for `HudView.update()`, which is one number a frame.

### R1-IN-04: The chord of `firstLight` is louder on a device with 44.1 kHz

**File:** `src/audio/recipes.ts:1236-1238`
**Severity:** INFO. **Proven** in headless Chrome 159 with the game's own `AudioEngine`.
**Issue:** highest sample alone, and behind master level and compressor:

| Rate | `firstLight` | Average level of the chord (0.9 to 1.2 s) | For comparison, behind the compressor |
|---|---|---|---|
| 48 and 96 kHz | 0.53, 0.57 | 0.192 | `tilt` 0.67, `ballSave` 0.65, `orbit` 0.59, `jackpot` 0.50 |
| 44.1 kHz | 0.86, 0.67 | 0.237 | `tilt` 0.67, `ballSave` 0.65, `orbit` 0.58, `jackpot` 0.58 |
| Contract | 0.49 | | |

It is the same at each of eight moments of the start, so it is the rate and not chance. The chord is 1.8 dB louder there, and its peak 1.4 dB behind the compressor. It stays below full scale and as loud as `tilt`, so nothing breaks. Other sounds hang on the rate too: `jackpot` in the same way since Phase 11 (0.56 against 0.48 alone), `flipperUp`, `flipperDown` and `nudge` the other way round, but those are quiet behind the compressor at every rate.
**Answer to the question of 12-10:** no, a cue should not hang on the rate this much, but what is heard is a small step.
**Fix:** none before the user has heard it. If the chord is too loud at the play session, take 2 dB off its three sawtooths (`:1236-1238` and the contract's row): 0.65 behind the compressor at 44.1 kHz and 0.51 at 48. Four other ways were tried, three with single waves that start up to 1.2 ms later and one with 1049 Hz for 1047: they bring the rates closer only by making 48 kHz louder.

### R1-IN-05: `MISSIONS PAY DOUBLE` is on the page for less than 0.75 s in a quarter of the First Lights

**File:** `src/ui/hud.ts:800-801`, `12-UI-SPEC.md:304`, `:327`, `:338`
**Severity:** INFO. **Proven.** The code does what the ranking of the contract says.
**Issue:** the text has its own 180 steps, from 360 to 539 after the end, on rank 15 of 23. In these steps a Double Dawn is played, and every relight, jackpot, saved or lost turn covers it. In 42 games of the aiming player from Dawnwarden (seeds 1 to 42) it was seen for all 180 steps in 29, for 90 to 179 in 2, for 13 to 84 in 10 and never in 1. That one lost both balls 191 steps after the end: the sum stood over the tally, and then `BONUS n` (rank 11) had the line. Line 338 says that the text "goes on into the tally", line 327 puts it below the tally, and 304 calls it the only sign of the higher values before a mission is done. The test for acceptance 24 plays a turn that is lost 30 steps after the end, where the tally is over in time.
**Fix:** a question for the user at the play session, not a repair: either accept it and let line 338 say "it goes on under the tally", or give the text rank 11 in front of `BONUS n`, whose total stands in the panel as well. That needs one branch moved in `hud.ts`, the table at `StatusCode` and the contract. It changes no rule.

### R1-IN-06: No test plays First Light with the presentation and without it

**File:** `src/sandbox/presentation.determinism.test.ts`
**Severity:** INFO. The gap is **read**, that nothing is wrong today is **proven**.
**Issue:** the file shows for missions, lock, Double Dawn and jackpot that a game with lamps, effects, sounds and HUD is the same as one without. Its games never get to First Light. This review played the game to record (seed 370) both ways: 23,507 rows, equal, with 393 cues. The readers have types that only allow getters, so a fault would need a cast.
**Fix:** one more case with `playFirstLightGame()` and its `onStep`, compared with the plain rows. About 10 s in the suite. Or leave it: 12-19 records the game without a presentation.

## Leads of earlier plans

| From | Lead | End |
|---|---|---|
| 12-10 | The chord peaks at 0.53 and 0.86 | R1-IN-04 |
| 12-08 | `MISSIONS PAY DOUBLE` under `BONUS n` | R1-IN-05 |
| 12-06, 12-08 | After a First Light lost to a tilt the values double and no text ever says so | Nothing. 12-UI-SPEC line 304 says so in these words. `MISSION DONE 100,000` shows it at the first mission |
| 12-09 | After a jackpot in the last chance the rays keep their 60 steps beside the blinking star | Nothing. The table says "none" for the state, line 228 says that the 60 steps of a paid jackpot stay, and the more special one holds. They say that something was paid, and the star next to them blinks |
| 12-12 | Nothing in the soak judges how often a First Light is reached, or what it pays two of the players | Nothing. The user's decision of 2026-12-31, written down in `12-MEASUREMENTS.md`. The full check printed 3, 2 and 11 First Lights for aiming, bumpers and saucer |
| 12-13 | The comment at `V11_FULL_TABLE_SPEC` | R1-IN-03 |
| 12-14 | A seed gives another game in Chrome than in Node | Nothing. `first-light-game.ts`, `multiball-game.ts` and `RECORDING_SETS` say that the seeds hold for Node. "Bit-identical" in PROJECT.md and REQUIREMENTS.md is about frame rates. No page or text for players promises a repeated game |
| 12-14 | The waiting star is weak at 812x375 | For the user in 12-18. Looked at here too: it is a small brown star between bright rays, and as the contract wants it |
| 12-07 | A ball can still be owed after the end | Nothing. The table of states plays it ("after first light", with a ball owed) against each event, and `multiball.table.test.ts` case (6) lets the second ball start by itself in the Double Dawn. It did not happen once in the 140 games above |

## Acceptance

The 32 lines of `12-UI-SPEC.md`. Tests are those of the full check on `8396421`, all passed. Pictures are those of 12-03 and 12-14; `src` has not changed since.

| Line | Shown by |
|---|---|
| 1 | `lamps.test.ts`: "two looks for lit", 9 rows in 16 cases, and "what each of the 26 lamps does", 26 rows with 104 cells |
| 2 | `lamps.test.ts`: "the star at the saucer while First Light is lit, in a real game" |
| 3 | `lamps.test.ts`: `bothAtOnePlace()` on each step of every combination, of seeds 12 and 27, and in the 140 games of this review |
| 4 | `lamps.test.ts`: "lights its 14 lamps in their turns, and all stay on to the end", no sunrise after it |
| 5 | The same test, with the arrows |
| 6 | `lamps.test.ts`: a tilt on five steps of a real game, and on every third step from the catch to the end of the way back |
| 7 | `lamps.test.ts`: "With reduced motion the lamps of First Light come on and go out together" |
| 8 | `lamps.test.ts`: made-up game of 100,000 steps, seeds 109, 127, 12 and 27, each with its control |
| 9 | `lamps.test.ts`: "steady from the catch to clock step 5,159", with a ball saved at 5,639 |
| 10 | `save-post.test.ts`: distances 0.037, 0.072 and 0.108 m. `table-renderer.test.ts`: two draws when lit, none when dark, the static layer equal |
| 11 | `palette.test.ts`: contrast 8.9, one user |
| 12 | `LOOK.md`, 17 rows, all yes. Two of the pictures were opened here |
| 13 | `LOOK.md`, 5 rows, all yes. Not opened again |
| 14 | `particles.test.ts`: six places. `cue-pipeline.test.ts`: each shot in a game, and two on one step |
| 15 | `table-renderer.test.ts` "acceptance 15", and "None starts over the cup" in `particles.test.ts` |
| 16 | `LOOK.md`: 1.3 to 1.5 px, contrast 4.6 to 4.8 at the six places, and 4.2 to 4.3 on the lit table. One picture was opened here: the ball in the cup is free |
| 17 | `hud-widths.mjs --ref HEAD`, run by this review: 864 pages measured, 0 problems |
| 18 | `hud.test.ts`: 23 ranks, 630 pairs, 23 characters at most. The comment at `StatusCode` and the table of the contract were compared by reading and agree |
| 19 | `hud.test.ts`: more than 7,200 steps of waiting, two weak plunges, under one `WARNING` |
| 20 | `hud.test.ts`: every step of a whole First Light, `45s` to `0s` without a jump |
| 21 | `game-e2e.test.ts` with the real rules, `hud.test.ts` for each message |
| 22 | `hud.test.ts`: 20 messages over it, and `LOCK LIT` that gives way |
| 23 | `hud.test.ts`: `JACKPOT 150,000` and `225,000`, the count from 1 to 3 to 6 |
| 24 | `hud.test.ts`: sum, 360 steps, then the double pay after the first one alone. How long that is seen: R1-IN-05 |
| 25 | `hud.test.ts`: no hint on any step from the catch to the two balls after the end |
| 26 | `recipes.test.ts`: 43, all different, 14 of 16. The hash of the first 41 is unchanged |
| 27 | `cue-pipeline.test.ts` "acceptance 27 and 30", and the 140 games of this review |
| 28 | `presentation-observer.test.ts` and `cue-pipeline.test.ts`: 0, 0.4, 0.8 and 1, the highest of several. Double Dawn 0, 0.2, 0.4 |
| 29 | `cue-pipeline.test.ts`, three tests with a full pool |
| 30 | `cue-pipeline.test.ts`: ticks 4,800 to 5,280 steps after the start, none at 0, and none while both balls are away |
| 31 | `table-renderer.test.ts` "acceptance 31". It counts gradients, layers and styles. That nothing is allocated is read in the renderer and measured for lamps, observer and HUD, see above |
| 32 | Open. Belongs to 12-17 |

## Controls

Each ran once on `8396421` in the scratch copy. "Broken" means that one rule was changed there and set back. "Suite" means a test of its own, which passes when the broken variant fails. The command is `npx --no-install vitest run ...`.

| Plan | Control | Command | Result of this run | Fails for the reason it names |
|---|---|---|---|---|
| 12-01, 12-09 | The limit of three taken out | broken; `lamps` | 11 of 264 fail. Arrow at 20, 40, 72, **132** for 140; made-up game 281 fourth rises; seed 109: 2423, 2452, 2487, 2532; seeds 127, 12 and 27 besides | yes |
| 12-01, 12-09 | The same, beside the lamps with it | suite; `lamps -t "without the limit"` | pass for the made-up game (281 on 10 lamps) and for seeds 109, 127 (both arrows, 13451 to 13553), 12 (bolt, 18827 to 18940) and 27 (arrow 740, 10734 to 10836) | yes |
| 12-01 | The lap that does not ask for the tilt | broken; `cue-pipeline -t "ends the lap of light"` | 2 of 2 fail: `lamp 6, step 1: 0.75` and 455 more | yes |
| 12-04 | The switch taken out of a recorded game | broken, four times; `replay-scenarios -t finale` | `nudge` and `ball-search`; `full-table` and `mission-game`; `multiball-game`: `the option finaleRules: expected undefined to be false`. `game`: `expected true to be false`, which 12-04 could not show yet | yes |
| 12-06 | A handover with an age of -1 | broken; `multiball` `multiball.table -t "First Light"` | 17 of 98 fail: `[ 'running', 0, -1 ]` for 1440, and balls that drain 5,640, 5,641 and 7,640 steps after the start are saved | yes |
| 12-06 | An old promotion | broken; the same | 1 of 98 fails, the trap: `[ 0, true ]` for `[ 0, false ]` | yes |
| 12-06 | A tilt that does not reach First Light | broken; `multiball -t "First Light"` | 7 of 29 fail: still on after the tilt | yes |
| 12-07 | A hold that outlives a tilt, and a First Light that does | suite; `multiball.table -t control` | both pass: the row throws "right after the step" | yes |
| 12-07 | The old order at the saucer | suite; `multiball-watchdog -t control` | passes: `seed=1001 step=1787: 3 balls while playing` | yes |
| 12-07 | The watchdog without its case for the cup | suite; the same | passes: `finaleCatchesUnlocked=0`, "so this run proves nothing" | yes |
| 12-07 | A game that reaches Dawnwarden, switch on and off | suite; `mission-players -t finaleRules` | passes: 84,676 steps of 10 games below it are equal. Seed 379 is at the top on step 7581 and differs on step 10365: 1 ball without, 2 with | yes |
| 12-09 | Rays that stay after the end | broken; `lamps -t "the rays go out"` | 3 of 3 fail: `step 0 of the end: expected 1 to be close to 0.933` | yes |
| 12-11 | First Light cut to a third | suite; `first-light-probe -t control` | passes: 5.33 jackpots, below the floor of 9.15 and below three Double Dawns. The five made-up ones pass too | yes |
| 12-13 | Seeds that lack a part | suite; `first-light-game -t control` | pass: 359 (rank 4), 133 (2 of 4 shots), 662 (no mission after it), 370 with the switch off, a ball too many on step 0 | yes |

The other rules that the summaries of 12-05 to 12-10 list as changed by hand were not broken again.
