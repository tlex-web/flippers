# Phase 12: First Light Finale - Pattern Map

**Mapped:** 2026-12-30, on `e519094` (all line numbers belong to this commit)
**Files analyzed:** 62 (17 new, 45 modified, 19 of them test files)
**Analogs found:** 62 / 62. Six parts inside them have no analog, see "No Analog Found"

Where the documents differ: `12-CONTEXT.md` wins over `12-RESEARCH.md`. For look, text and sound `12-UI-SPEC.md` is the newer one, for example the lasting texts of D-28 (its ranks 19 to 21).

**Tags.** Unmarked statements were read in the code. **[inference]** marks a conclusion of this map that no test has shown.

## Read This First

Six traps that the code shows and that the research does not name, or names only in passing:

1. **No replay may be longer than 20,000 steps today.** `drive()` throws above that (`src/harness/replay-drive.ts` 20-21, 39). The shortest known game with every part of D-37 has 22,218 steps (seed 379). Give `drive()` an optional limit for the new game. The rows of the closed sets do not depend on it.
2. **A jackpot of First Light must set `promoted = false`.** `Multiball.promoted` lives for a game (109). HUD (646-647) and observer (510) read it together with the age of the latest jackpot. If the pay method leaves an old `true` there, every jackpot of the finale says `RANK UP` and sounds as `jackpotUp`. **[inference]**
3. **The rays do not go out at once at the end** if a jackpot was paid in the last 60 steps: `updateRays()` keeps them for `LAMP_AWARD_HOLD_STEPS` after any paid jackpot (`lamps.ts` 1538-1540). The contract says "out at once". **[inference]**
4. **The play-session tool changes numbers in `tuning.ts` alone** (`play-session.mjs` 99-101). A game that starts at Dawnwarden needs a change in `src/game/ranks.ts`, so `exportBuild()` has to learn a second kind of change.
5. **A mode with phase `"locked"` and `"running"` is seen by every reader of the phase.** The full list is under "Readers of the phase" below.
6. **`getJackpotCount()` is one counter for both modes.** The players' table then divides jackpots of First Light by Double Dawns (`measure-players.mjs` 210), and D-36 needs them apart.

## How the Phase 11 Plans Were Cut

From the front matter of `11-01` to `11-22` (22 plans, 19 waves):

| Plans | Waves | What went into one plan |
|---|---|---|
| 01, 02 | 1, side by side | The switch and its off by name in every closed scenario (`compose-game`, `replay-scenarios`, `scripted-game`, `full-table-game`); the engine alone |
| 03 to 06 | 2 to 4 | Groundwork that must be equal for one ball. 04 and 05 side by side, because they share no file |
| 07 and 08 | 5, side by side | Rules (`src/game`, `compose-game`) and lamp shapes (`src/render`, `look/`) |
| 09, 10, 11 | 6 to 8 | One after the other, because all three change `multiball.ts`, its two tests and `tuning.ts`. 11 also has the watchdog with its gate files and `check.mjs` |
| 12 | 9 | Players, the 400 games each, `REFERENCE` and the default of the switch, in one plan of three tasks |
| 13, 14, 15 | 10 to 12 | Text (`hud.ts`, `index.html`), light and effects, sound. One after the other, because all of them touch `main.ts`, and 14 and 15 both `cue-queue.ts`, `effects.ts` and `presentation-observer.ts` |
| 16, 17 | 13, 14 | Play session 1 (`autonomous: false`), then what the user asked for |
| 18, 19, 20 | 15 to 17 | The game to record with an open, empty set; pictures and frame time (`autonomous: false`); review |
| 22, 21 | 18, 19 | Every finding closed, then the last session with approval and recording (`autonomous: false`) |

For Phase 12:
- Every stop for the user was a `checkpoint:human-verify` with `gate="blocking-human"`, which no mode can answer (11-16, 11-19, 11-21). Use the same for D-38 and D-40.
- The first task of nearly every plan was a thin way through all layers ("Tracer").
- The inherited fixes split well by file: D-26 and D-27 in `lamps.ts`, D-28 in `hud.ts`, D-29 in `effects.ts`, `particles.ts`, `table-renderer.ts`, `cue-queue.ts` and `presentation-observer.ts`. No file is shared, so all three can run side by side.
- The finale's text needs only `hud.ts`, `hud.test.ts` and `hud-widths.mjs`; its light `lamps.ts`, `palette.ts` and their tests. The finale's sound shares the observer and `cue-queue.ts` with D-29, so it comes after that. `main.ts` may need no change at all: see its section.
- Changes to `multiball.ts` have to follow each other, as in 09 to 11.

## File Classification

### New files

| New File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `src/game/first-light.ts` | service (pure rule module) | event-driven | The clock of `src/game/missions.ts`; the counters and ages of `src/game/multiball.ts` | exact |
| `src/game/first-light.test.ts` | test (unit) | event-driven | `src/game/missions.test.ts` | exact |
| `src/harness/first-light-probe.ts` (name open) and its unit test | utility (probe from Dawnwarden) | batch | `src/harness/mission-players-gate.ts`, `watchLocks()` in `mission-players.test.ts` 133-167 | role-match |
| `src/harness/first-light-probe*.gate.test.ts` | test (gate) | batch | `src/harness/mission-players-aiming-a.gate.test.ts` (4 lines) | exact |
| `src/harness/first-light-game.ts` | utility (scripted game to record) | batch | `src/harness/multiball-game.ts`; the aiming hand from `mission-players.ts` 205-248 | exact |
| `src/harness/first-light-game.test.ts` | test | batch | `src/harness/multiball-game.test.ts` | exact |
| `src/harness/replay-first-light.test.ts` | test (closed set) | file-I/O | `src/harness/replay-multiball.test.ts` | exact |
| `src/harness/recordings/v1.1-first-light/*` (name open) | recorded data | file-I/O | `recordings/v1.1-multiball/`, written only by `replays.record.ts` after the user's approval | exact |
| `12-first-light-finale/measure-players.mjs` | utility (measurement) | batch | `11-lock-multiball-jackpot/measure-players.mjs` | exact |
| `12-first-light-finale/search-first-light-seed.mjs` | utility (search) | batch | `11-lock-multiball-jackpot/search-multiball-seed.mjs` | exact |
| `12-first-light-finale/play-session.mjs` | utility (builds for the user) | request-response | `11-lock-multiball-jackpot/play-session.mjs` | exact |
| `12-first-light-finale/look/{shots.mjs,scenes.js,hud-widths.mjs}` | utility (browser script) | batch | The same three files of Phase 11 | exact |
| `12-first-light-finale/look/LOOK.md`, `12-MEASUREMENTS.md` | documentation | - | `11 look/LOOK.md`, `11-MEASUREMENTS.md` | exact |

### Modified files

| Modified File | Role | Data Flow | Pattern to follow | Match |
|---|---|---|---|---|
| `src/game/multiball.ts` | service | event-driven | `catchBall()` 235-264, `start()` and `stop()` 280-292, `tick()` 152-162 | exact |
| `src/game/missions.ts` | service | event-driven | `saucerUse()` 96-110, `complete()` 252-268, `fail()` 271-278, `onGameStart()` 193-203 | exact |
| `src/game/tuning.ts` | config | - | Its own block for lock and jackpot, 566-612 | exact |
| `src/harness/compose-game.ts` | provider (composition root) | event-driven | `lockRules` 84-92, 130-131, 237-238 | exact |
| `src/harness/replay-scenarios.ts`, `scripted-game.ts`, `full-table-game.ts`, `multiball-game.ts` | utility | batch | `lockRules: false` at 169 and 250, 172 and 195, 286; for the last one 182-186 | exact |
| `src/harness/replay-drive.ts` | utility | batch | `STEP_CAP` 20-39 | exact |
| `src/harness/replay-record.ts`, `replays.record.ts` | config, utility | file-I/O | The `v1.1-multiball` entry 133-139; `SCENARIOS` 214-219 | exact |
| `src/harness/mission-players.ts`, `mission-scores.ts`, `mission-players-gate.ts` | utility | batch | `lockRules` option 92-99 and 148-151; `REFERENCE` 113-132 | exact |
| `src/harness/multiball-watchdog.ts` | utility (gate) | batch | `WatchOptions` 98-102, `REQUIRED` 281-289, `watchdogGate()` 296-308 | exact |
| `src/render/lamps.ts` | component | event-driven | Rows below | exact |
| `src/render/palette.ts` | config | - | `DAWN_LIT` 151-152 | exact |
| `src/render/table-renderer.ts` | component | transform | `drawRings()` 1394-1414, `drawParticles()` 1325-1327 | exact |
| `src/render/effects.ts`, `particles.ts` | service, store | event-driven | `onJackpot()` 405-423, `reward()` 429-438, `burstFrom()` 307-332 | exact |
| `src/ui/hud.ts` | component | request-response | `StatusCode` 218-277, the chain 657-727, `updateMissions()` 762-810 | exact |
| `src/app/cue-queue.ts` | utility | event-driven | `CUE_KINDS` 80-123, `ObserverFx` 233-252 | exact |
| `src/audio/recipes.ts` | config | - | `dawnWave()` 196-201, `doubleDawn` 1069-1083 | exact |
| `src/sandbox/presentation-observer.ts` | service | event-driven | `observeMultiball()` 500-523, the tick 547-550 | exact |
| `src/sandbox/main.ts` | provider | event-driven | 187-243, 402 | exact |
| `scripts/check.mjs` | config | - | `activity` lists 91-141 and 182-218 | exact |
| `vitest.gate.config.ts`, `vitest.record.config.ts`, `vitest.config.ts` | config | - | **No change.** They match by name: `*.gate.test.ts`, `*.record.ts`, `*.test.ts` | exact |

Test files that change on purpose have a table of their own, below.

---

## Pattern Assignments

### `src/game/first-light.ts` (pure rule module, event-driven)

**Analog:** `src/game/missions.ts`. Copy its header (rules, order of a step, "Each field names how long it lives"), counters that only go up, ages in step ends with -1 for none.

**The clock** (`missions.ts` 169-179, 321-333): one countdown with the grace in it, one less for each step on which it runs.
```ts
    if (!clockRuns || !this.running) return;
    this.countdown--;
    if (this.countdown > 0) return;
  ...
  getStepsLeft(): number {
    return Math.max(0, this.countdown - MISSION_GRACE_STEPS);
  }
  getSecondsLeft(): number {
    return Math.ceil(this.getStepsLeft() / STEPS_PER_SECOND);
  }
```
`STEPS_PER_SECOND` (91) is private to `missions.ts`: export it, so that seconds are rounded one way.

**When it is lit** asks `ranks.getRank() === MAX_RANK` (`ranks.ts` 33) before the first one of a game, and the number of missions done afterwards. `Missions.doneCount` (134) has no getter yet. The rank of the last game stands until the next start (`ranks.ts` 8-10), so every reader asks for `"playing"` first, as the lamps do (1492-1501).

**Ages:** those of start and end go on into the tally for `FIRST LIGHT n` and `MISSIONS PAY DOUBLE`, and a tilt and game over end both. The analog is `completionAge` (`missions.ts` 146-147, 216-224), not `startAge` of the multiball, which ends with the turn.

**The ids of the paid shots:** a fixed ring, read with `back`. Analog: `getLastGiveUpX(back)` of the session, used in `presentation-observer.ts` 394-400:
```ts
    for (let n = this.prevGiveUps; n < giveUps; n++) {
      // Each at its own place, the earlier one first.
      const back = giveUps - 1 - n;
      if (fx) fx.onGiveUp(session.getLastGiveUpX(back), session.getLastGiveUpY(back));
```
Six jackpots on one step are possible, so four places as in the session are too few.

---

### `src/game/multiball.ts` (modified)

**Where an event arrives** (206-210). The element id is passed already and dropped here:
```ts
  onSwitch(kind: SwitchKind): void {
    if (kind === "target") this.countTarget();
    else if (kind === "orbit") this.relight();
    else if (kind === "saucer") this.catchBall();
  }
```
`SessionTargets.onSwitch(kind, elementId, ballId)` gives it, and `inOrder()` passes it on (`compose-game.ts` 220-223). The rig of `multiball.test.ts` 75-77 calls with an id too.

**The catch** (235-253). `catchUse` is set before anything changes. The branch for First Light follows `lockBall()`, with three differences: `lockLit` and `firstLock` stay, `missions.freezeForLock()` becomes the silent end of the mission, and `locks` does not go up (the observer needs a counter of its own).
```ts
  private lockBall(): void {
    this.phase = "locked";
    this.unlight();
    this.lockLit = false;
    this.firstLock = false;
    this.lockAge = -1;
    this.jackpots = 0;
    this.locks++;
    // Before the missions hear of this catch.
    this.missions.freezeForLock();
    this.table.lockBall();
  }
```
The missions hear the same catch later in that step and ask `getCatchUse()` (`missions.ts` 236-239). `"firstLight"` is not `"mission"`, so nothing starts.

**A target** (221-233): `clearsSeen` has to be brought up to date before the mode is asked, as today in front of the early return on 225.

**Paying** (256-264): points through `table.award()`, then the numbers, then `jackpotAge = 0`. In the mode: no `ranks.onJackpot()`, no `unlight()`, no change of `jackpots`, `promoted = false` (trap 2). The status text shows the sum of a step (UI-SPEC, Copywriting), and `getLastJackpot()` is what it reads (`hud.ts` 678-680).

**Start, stop, save** (280-292, 322-336). `isDrainSaved()` asks `startAge < 1440`. In the mode `startAge` stays -1, so ask the mode first. The handover sets `startAge` to 1,440 and not to -1, and the comment of `getStartAge()` (416-422) has to say so.

**Tilt** (192-195): `Multiball.onTilt()` runs before `Missions.onTilt()` (`inOrder`, `compose-game.ts` 212-215). After `startAfresh()` no mission runs, so the `fail()` of the missions does nothing (`missions.ts` 272).

**The constructor's slices** (78-79, 134-146) grow: `Pick<Missions, ...>` by the new calls, `Pick<Ranks, "onJackpot">` by `getRank`. `tsc` then names the rig of `multiball.test.ts`.

**Readers of the phase** (all that ask for it outside of `multiball.ts`; go through them once):

| Where | Asks | In First Light |
|---|---|---|
| `compose-game.ts` 398 | `isActive()`: the clock of a mission stands | Right |
| `mission-players.ts` 130-131, 284 | lock or jackpot lit, `isRunning()`, `isActive()` | Right when the jackpot counts as lit |
| `multiball-watchdog.ts` 146, 152, 172, 196 | `isActive()`, `isLockLit()` | Right in the mode. With First Light lit and no lock lit the watchdog drops no ball over the cup (152): add that case |
| `lamps.ts` 1341, 1460 | save ring, hold of an arrow | Right |
| `lamps.ts` 1243, 1246 | `getStartAge()`: lap and sunrise | Right with -1 and with 1,440 |
| `lamps.ts` 1496-1500 | arrows blink while the jackpot is unlit | Right |
| `lamps.ts` 1515 | suns steady while `"locked"` | **Wrong** |
| `presentation-observer.ts` 438 | light drain | Right |
| `hud.ts` 443-447, 671, 681, 739, 790 | `nextShot()`, `BALL LOCKED`, `DOUBLE DAWN`, hint, `data-frozen` | 671 and 790 **wrong**. 681 is right through the age, 739 is right |

---

### `src/game/missions.ts` (modified)

**One decision at the saucer** (93-110). Replace the last sentence of the comment ("Phase 12 adds an entry of its own"). The order that was played is in RESEARCH, "The decision at the saucer". Two callers: `Multiball.useOfCatch()` (365-367) and the default of the constructor (162).

**Reset without the ranks** (193-203): `startAfresh()` takes these lines of `onGameStart()`, and `onGameStart()` can call it:
```ts
    this.fillQueue();
    this.done.fill(false);
    this.doneCount = 0;
```
Not `ranks.reset()`, not `lastAward`, not `endAges()`: the text of a mission that was just completed goes on.

**Silent end** (271-278): `fail()` alone, without `timeOuts`. The sound hangs on `getTimeOutCount()` (`presentation-observer.ts` 544-546).

**Value** (257-259): `complete()` picks its two numbers by the raised flag.
```ts
    this.lastAward = MISSION_POINTS + (first ? MISSION_STEP_POINTS * this.doneCount : 0);
```

---

### `src/game/tuning.ts` (modified)

New block behind 612, in the form of 583-606: one doc comment each with unit, seconds at 120 Hz and decision. An existing value that changes fails `approved-table.test.ts` and all four sets; a new one is allowed (`approved-table.test.ts` 147-152). The play-session tool finds a value only as `NAME = \d+;`, without `_` (`play-session.mjs` 100): `40_000` would not match.

---

### `src/harness/compose-game.ts` (the switch, D-31)

**Analog:** `lockRules` in the same file: the option with its comment (84-92), the resolved value on `ComposedGame` (130-131, 348), and:
```ts
  // The mission rules already ask for the rules of the targets and for a saucer.
  const lockRules = missionRules && (options.lockRules ?? true);
```
- Off by default until `REFERENCE` is new: `options.finaleRules ?? false`, then `true` in the commit of the new references. 11-12 did the same in its task 3.
- The multiball is always built and stays idle when off (329). First Light belongs inside of it, so `attachMultiball` still gets one object and "all three, in this order" (`compose-game.test.ts` 252-282) stays.
- Hand out `ranks` (304) on `ComposedGame`.
- `beforeStep()` (392-398) and `afterStep()` do not change.
- `compose-game.test.ts` 201-236 is the pattern for the switch's own cases: default, on, off, off without `lockRules`, off without a saucer.

**Off by name in the closed sets:**

| File | Line | Today |
|---|---|---|
| `full-table-game.ts` | 286 | `lockRules: false,` |
| `replay-scenarios.ts` | 169, 250 | the same, and `false, // lockRules (11 D-33)` as a positional argument |
| `scripted-game.ts` | 172, 195 | parameter `lockRules = true`, passed on. The new one goes behind it |
| `multiball-game.ts` | 182-186 | `missionRules: true, lockRules,` only |

`multiball-game.ts` 17-18 says "never change anything here". The one line `finaleRules: false` is the exception, and its header says why. The proof is `replay-multiball.test.ts`, which must stay green without a change.

---

### `src/game/multiball.table.test.ts` (D-34)

**Starting at Dawnwarden exists already** (629-635):
```ts
    const { ranks } = g.missions as unknown as { ranks: Ranks };
    for (let i = 0; i < 4; i++) ranks.promote();
```
With `ranks` on `ComposedGame` the cast goes. It has to come after the start step, because `Missions.onGameStart()` resets the ranks (202).

**The rig** `makeGame()` (102-265) takes `lockRules` and passes it on: add `finaleRules`. Reuse `hitTargets`, `catchBall`, `shootOrbit`, `plunge`, `drain`, `untilOwnStart`. `doubleDawn()` (272-280) is the model for a `firstLight()`: catch, 20 steps, park the second ball, until it runs, until the eject, park the first one.

**What a new state needs:**

| Place | Line | For a new state |
|---|---|---|
| `STATES` | 2288-2298 | Five names |
| `isRunning()`, `whyNotThere()`, `isMoment()` | 2326-2358 | Which places it can have, and the one-step moments: the held ball with the second one just out of the chute |
| `expected()` | 2411-2463 | Points, phase, balls and warning, written down from `12-CONTEXT.md` and not from the code |
| `arrange()` | 2492-2581 | A `case` that brings the game there |
| `expectFreshGame()` | 2749-2773 | No First Light, first mission values (D-19) |
| The count | 2838-2860 | `9 * 20 * 6` becomes `14 * 20 * 6`; 150 and each reason's number come from the run |

- Times and points are written out as numbers (44-59), so that a changed value of `tuning.ts` shows.
- `TILT_CAP` 1200 (1930) and `tiltIn()` (1945) serve D-18.
- Rules broken on purpose: `Wire` functions at 2872 ff. For the third ball: `saucerUse()` in its old order.

**`multiball.test.ts`:** `makeRig()` 59-150 with `play("catch", "start", "step")` and `all()`. `missions.test.ts`: `CASES` 88-105 and the count 115, now five flags and 32 rows; `KINDS` 16-25 is a list that `tsc` keeps complete; `finish()` and `queue()` (49-71) serve D-05, D-16 and D-17.

---

### `src/harness/multiball-watchdog.ts` (modified)

**Order matters:** `prepare(game)` runs before the start key (112), and the start resets the ranks. So the promotions go into the loop after step 1, not into `prepare`. `watchLocks()` in `mission-players.test.ts` 152 shows the form: `if (seen.steps++ === 0) prepare?.(game);` inside `onStep`.

The invariants (223-233) name a third ball without a change: `if (all < 1 || all > 2)`. The control is the old order in `saucerUse()`; the pattern for a control that takes one rule out is `replace()` with `firstFailure()` in `multiball-watchdog.test.ts` 21-41. New counts go into `WatchedGame` (75-96), `sumWatchedGames()` (263-278) and `REQUIRED` (281-289), otherwise a run without a First Light passes.

**The draws:** each game draws from one seeded source. An additional draw in `help()` changes all 120 games of today, which is allowed here (nothing is recorded), but controls with fixed seeds may need new ones (`multiball-watchdog.test.ts` 62-84).

---

### `src/harness/mission-players.ts`, `mission-scores.ts` and the probe

**The switch** (92-99, 148-151):
```ts
    ...(lockRules === undefined ? {} : { lockRules }),
```
Add `finaleRules` the same way. `BEFORE` (`mission-players.test.ts` 83-130) is the pattern for "off gives the old numbers", `trace()` and `firstDifference()` (29-44) for D-32. RESEARCH asks for a hash over every ball, and `watch()` (22-28) looks at the first ball only.

**`shotOf()`** (118-133) needs no case: with the jackpot counted as lit it says `"saucer"`. No new draw from `rng` in any branch (RESEARCH, "What could break it", 2).

**New numbers of a game:** `MissionGame` in `mission-scores.ts` ends with `savedInMultiball`; `summarizeGames()` (78-106) sums each field. First Lights and their jackpots get fields of their own (trap 6).

**`REFERENCE`** (113-132): the comment names date, commit and how to measure. "Never move a number here by hand to let a gate pass". `mission-scores.test.ts` and the soak gate follow it.

**The probe from Dawnwarden:** RESEARCH, Pitfall 7, asks for about 40 games. Analog `missionPlayersGate()` (28-60): `reportActivity(label, counts, required)`, required counts above 0, and four-line gate files. It must not hand over `task.meta.missionPart` (34), or `mission-judge.ts` counts its games with those of the player.

---

### `src/harness/first-light-game.ts` and its test (the game to record, D-37)

**Analog:** `src/harness/multiball-game.ts`, whole file. Copy, do not extend: "a new part, column or habit of the hand needs a game of its own" (17-18).

| Part | Line | For the new game |
|---|---|---|
| Parts list | 42-74 | The parts of D-37: reached Dawnwarden, start, jackpots of each of the four main shots, a saved ball, the end on time, a mission started afterwards. "At least three of four" is no simple count: a part `mainShots` with its own test |
| Columns | 77-101 | Both balls by id, phase, and new ones: steps left, number and total of First Light, whether it is lit, missions done |
| Places as numbers | 103-108 | `ROLES`, `PHASES`: append only, because the place is stored |
| Options | 116-126 | `table`, `onStep`, the switch for a control |
| Rules by name | 182-186 | All three: `missionRules: true, lockRules: true, finaleRules: true` |
| Ledger check | 312-328 | As it is: at most two balls |
| Balls in id order | 355-356 | As it is. The world keeps no order |
| `requireEveryPart()` | 387-393 | As it is |

**The hand must aim.** Its model is `useTrap()` in `mission-players.ts` 205-248 with `FLIP_STEPS`, `noise()` (142-143) and `shotOf()`. Copy it into the new file with its own constants: a recorded hand must not change when the players do.

**The limit of `drive()`:** trap 1. `multiball-game.test.ts` 39-40, 75 has its own copy of 20,000.

**Test** (`multiball-game.test.ts`): every part at 60 Hz with `reportActivity("first-light-game", ...)`, equal at 120 and 144 Hz (84-90), control seeds that miss a part and are named in the message (92-120), the switch off (122-127), a session that counts wrongly (129-134), the frozen table (136-156), rows (158-221).

### The set: `replay-record.ts`, `replay-scenarios.ts`, `replays.record.ts`, `replay-first-light.test.ts`

1. **Open and empty** (as 11-18): an entry like 133-139 with `closed: false`, table `V11_FULL_TABLE_SPEC`; a scenario like `multiballGame` (`replay-scenarios.ts` 930-940) in a fifth list; that list added to `SCENARIOS` (`replays.record.ts` 214-219) and to three lists in tests (`replay-record.test.ts` 398, `replay-scenarios.test.ts` 166-172 and 362-400).
2. `replay-record.test.ts` 343-351 ("all four are refused by name, and none is open") changes twice: with the open set and with the closed one. While a set is open no file of it may be in the repo (353-374), and its table must equal the shipped one (325-334).
3. **Trial** before the approval, into a folder outside the repo: `REPLAY_SET=<set> REPLAY_TRIAL_FOLDER=<folder> npm run record:replays` (`replays.record.ts` 50-54).
4. **Record once** after the approval. It refuses a tree with changes that are not committed (140-147).
5. **Closed** in the commit that stores it, with the test file (11-21 did both in one). `replay-multiball.test.ts` is the whole pattern: header with "Not covered" (22-51), `RECORDED_AT` and `APPROVED_PARTS` (63-70; the new number of parts is 32 elements and every value of `tuning.ts` then), replays at all rates (136-147), one control that is found by row and column (149-165), the table (169-187). The control for this set: a jackpot of First Light with another value.

---

### `src/render/lamps.ts`, `palette.ts` (D-26, D-27, D-20, D-21)

**D-26, the limit.** The place is the loop at 1248-1258, where `t` is read. The snippet in RESEARCH ("D-26") fits in before `if (t > c)`. Arrays are built with the class, as `prev`, `cur` and `target` (1110-1112). `updateWarning()` (1259-1260) runs after the loop and stays outside. Change the comments at 78-82. Keep `ARROW_REST_STEPS` (543-544) and `arrowsWait` (1167-1168).

**[inference]** RESEARCH's snippet starts with `cameOn` at 0 while `lampStep` starts at 0 as well, so within the first 120 steps after the page loads a lamp cannot come on at all. Fill the array with a number of at least 120 below 0.

**D-27** at 1366-1375. The fix stands word for word in `11-REVIEW.md` 79-91: `missions.getCompletionAge() < 0` joins the condition. `LampMissions` (167-170) picks the getter, and `FakeMissions` in `lamps.test.ts` 197-227 needs it. Its `complete()` (222-226) has to set the age to 0. The case for the test goes beside `cue-pipeline.test.ts` 1640-1656.

**The star.** Four new numbers behind 208, `LAMP_COUNT` 26 (210). The shape is a new function beside `goalShape()` (877-897):
```ts
    closed: true,
    baked: true,
    elementDrawn: false,
    lit: GOAL_LIT,          // no `unlit`: a dark lamp is not drawn at all
    haloRadius: GOAL_HALO_M,
```
with `style: "fill"`, `lineWidth: 0`, `lit: FIRST_LIT` and `noHotSpot: true` (a filled lens has a hot-spot otherwise, `table-renderer.ts` 827). Ten points, one piece, so no `pieceStarts`. `bakeLampLens()` (669-700) fills it without a change.

**Its places:** `GOAL_PLACES` (350-355) and `GOAL_SAUCER_RISE_M` (357) are what `goalShapes()` (903-925) uses. Take both from there, never copied numbers. Three of the four are rows of `GOAL_PLACES`; the spinner's row is not one of them. Append at the end of `buildLampShapes()` (1053-1058).

**Lights over time:**

| Light | Analog | Lines |
|---|---|---|
| Star that blinks, with "on" first | `updateSuns()`: `wasSunBlink`, `sunBlinkStart` | 1504-1522 |
| Star in step with the goal of a mission, from its next lit half on | `updateRelight()`: `goalBlinkStart`, `arrowsWait` | 1549-1564 |
| The start, lamp by lamp, light that stays | `SUNRISE_ORDER` 528-541 and `addSunrise()` 1404-1416: a list of step and lamp, driven by the age of the rules. Here `age >= turn[0]` without the upper limit | |
| The end, out in turn | The same list form with the age of the end: a lamp keeps its light until its turn | |
| Reduced motion | `addSunrise()` 1406-1411 | |
| Level 0.4 for "it waits" | `LAMP_LOCK_SHADOW_LEVEL` 234-235 and 1520 | |
| No diamond at the saucer beside the star | `invitesToMission()` 1479-1485 asks for `"mission"`, so `"firstLight"` is dark already. The waiting star with a mission offer cannot meet **[inference]**: with nothing locked and no jackpot the catch would start First Light | |

- Everything that only adds light goes behind `updateMultiball()` (1240-1246). Whatever has to be dark (diamonds in First Light) must be taken out of its own source, not overwritten: `updateGoals()` gets a reason to wait.
- Skill chevrons are written by `updateSkill()` (1294-1323), the rays by `updateRays()` (1525-1541, trap 3).
- `getSaucerUse()` does not look at the state of the game, so ask `"playing"` first (1492-1501).
- **Color:** one constant behind 152 in `palette.ts` with a comment that says what it means. `palette.test.ts` has the checks for the others.

---

### `src/render/effects.ts`, `particles.ts`, `table-renderer.ts` (D-29)

**Today** (`effects.ts` 405-423): one ring and two sparks off each ray, always at the cup, with a silent return on a table without one. `onJackpot()` gets the element id.

**Places that exist already:** cup `cupAt` (187, 233-234); each orbit `rewardX/Y` behind the check `rewardAt[id] === AT_ORBIT` (221-226, 429-433); targets `isTarget` (181, 228). **`slotY` (183, 230) has no ids:** it is pushed in the order of the elements. Keep a `Float64Array` by element id, as `bumperX` (167-169). The distance 0.20 m from the wall is new; `BANK_CLEAR_X_M` is 0.12.

**Sparks:** `burstFrom()` (307-332) has the sling's speed and life fixed. The contract asks for the bumper's (91-94). Call `emitSpark()` directly, as `onSave()` does (454-475). `capSparkLife()` keeps the travel below 0.6 m without your help.

**Ring:** `RING_LIFE_S` (86) is shared by bumper, catch and given-up ball: a second constant, never a changed one. `drawRings()` (`table-renderer.ts` 1394-1414) has width and alpha for all kinds:
```ts
      ctx.globalAlpha = RING_ALPHA * f * f;
      ctx.lineWidth = RING_WIDTH_START_M + (RING_WIDTH_END_M - RING_WIDTH_START_M) * t;
```
The jackpot's ring needs other widths, alpha without the square and a second stroke in white with 0.35 of the width. Pass numbers as arguments or write a method of its own; no closure, no object per frame. It is drawn under `"lighter"` with one `strokeStyle` per kind (1325-1327). The header (62-65) describes widths and alpha for every ring and has to change.

**Callers of `onJackpot()`** to change with its argument: `cue-queue.ts` 250-251 (`ObserverFx`), `presentation-observer.ts` 511, `particles.test.ts` 589, 604, 616, `table-renderer.test.ts` 2607, 3129, 3380, `presentation-observer.test.ts` 326-328, and in the look tools `scenes.js` 664 and 720.

---

### `src/ui/hud.ts` (D-20, D-22, D-23, D-28)

**Change these together:** the table at `StatusCode` (218-252), the union (253-277), the comment and the cases of `statusText()` (310-371), the chain (657-724), and `MESSAGES` in `hud.test.ts` 1645 ff. The longest text stays the 23 characters of the game-over prompt.

**A lasting text** goes behind `oneBall` (718-719) and before `"game-over"` (720), without `isFresh()`. The value is part of the pair that decides about writing (725-727):
```ts
    if (first || code !== this.lastCode || value !== this.lastValue) {
      this.status.textContent = statusText(code, value);
    }
```
- The lasting `JACKPOT LIT n` can use the code `jackpotLit` again. Then nothing is written when the event text turns into the lasting one, and the screen reader does not say it twice.
- `multiball` is `null` outside of `"playing"` (649). For a text that goes on into the tally (`FIRST LIGHT n`, `MISSIONS PAY DOUBLE`) the pattern is `paid` (643).
- An event of 360 steps: `isFresh(age, LOCK_STATUS_STEPS)` (480-482, 651). A second text behind it: `isFresh(age - 360)`, as `rankUp` behind `missionDone` (686).
- `BALL LOCKED · LAUNCH` (671-672) and `FIRST LIGHT · LAUNCH` have one rank and one condition, the phase `"locked"`.
- `LOCK LIT AT THE SAUCER` is chosen at 700-706 and has to give way while `getSaucerUse()` says `"firstLight"`. `HudMultiball` (133-148) does not pick that getter yet.
- The hint (735-740) asks for `code === "none"` and for no multiball. It stays.

**Mission line.** `updateMissions()` (762-810) writes each cell only when its own number changed. Name, count and time come from `missionText()`, `missionCountText()` and `missionTimeText()` (454-473), all by mission number. First Light has none, so it needs a flag of its own beside `lastMission` in the conditions at 779-788, and `nextShot()` is not asked then.

**`data-frozen`** (790): today "a phase other than none". For First Light it is "its clock stands", and `low` (791) excludes it already. The CSS (`index.html` 278, 283) and the attribute names stay, so `index.html` needs no change.

**Tests:** `FakeMultiball` (210) implements the slice, so `tsc` names each new getter. "Has the 19 ranks of the contract" (1850) becomes 23.

---

### `src/app/cue-queue.ts`, `src/audio/recipes.ts` (D-24)

- **Two kinds at the end:** the union (behind 78), `CUE_KINDS` (behind 122) and its comment "All 41". `recipes.test.ts` 236-244 pins the first 33 by a hash: add one of the same form for the first 41, taken before the change.
- **`firstLight`:** `note()` (99-107) for the triangles, `dawnWave()` (196-201) for the two sawtooths (its low-pass already goes from 300 to 2400 at q 0.8), `brassNote()` (207-224) for the chord (low-pass 2400, q 0.9). Form of the entry: `doubleDawn` (1069-1083).
- **`firstLightEnd`** needs the low-pass the other way, 2400 to 300. `dawnWave()` has it fixed: spread its result and replace the filter, or write a helper beside it.
- Both `cap: 1, priority: "high", maxSemitones: 0, levelFromStrength: false`. The sum of the high voices is 12 today and 14 then (`recipes.test.ts` 219-233, `HIGH` 195-208).
- `jackpot` (1090-1105) stays as it is: `maxSemitones: 5`, and the strength says the pitch.
- The quiet time (`fanfareRings()` 174-182) follows `getJackpotAge()` by itself.

### `src/sandbox/presentation-observer.ts`

**Analog:** `observeMultiball()` (500-513) with `rememberMultiball()` (516-523), and the slice type (176-188).
```ts
    if (multiball.getJackpotCount() > this.prevJackpots) {
      this.withdrawOrbits();
      const place = (multiball.getJackpotNumber() - 1) / JACKPOT_PITCH_STEPS;
      this.cues.push(multiball.didJackpotPromote() ? "jackpotUp" : "jackpot", NO_ELEMENT, place);
      if (this.fx) this.fx.onJackpot();
    }
```
- One `jackpot` per step at the highest pitch, and one `fx.onJackpot(id)` for each paid shot: a loop over the counter like the given-up balls (394-400).
- In Double Dawn the strength climbs as today and the id is that of the cup.
- `ballLocked` (501) hangs on `getLockCount()`: the catch of First Light needs its own counter there.
- **Tick** (547-550): copy with the seconds of First Light and a `prev` of its own. A clock that stands changes no second, so it cannot tick.
- Every new counter is remembered at construction (278) and at the end of `observe()` (426).

### `src/sandbox/main.ts`

`multiball` reaches observer (235), lamps (243), HUD (402) and feedback (210) already. If First Light is read through getters of `Multiball`, `main.ts` does not change. If it is handed out as an object of its own, each of these constructors gets one more argument, optional and `null` by default, and so do `scenes.js` 443-456 and the rigs. That speaks for getters on `Multiball`. No replay runs this file, so check the wiring in the browser.

---

## Test Files That Change on Purpose

Line numbers of today. RESEARCH, "Existing tests that will fail on purpose", says why; this table adds where, and what the stars of the UI contract add.

| File | Lines | What changes |
|---|---|---|
| `missions.test.ts` | 86-117 | Fifth argument, 32 cases, four rows of "lock lit in multiball" |
| `multiball.table.test.ts` | 2288-2298, 2838-2860 | States, count of rows, reasons |
| `compose-game.test.ts` | 201-236 | A third switch with the same cases |
| `replay-scenarios.test.ts` | 94-105, 160-162, 230-236, 370-384 | `finaleRules: false` asked for by name in every closed scenario; new fifth list at 166-172 |
| `replay-record.test.ts` | 343-351, 398 | Five sets, first one open, then none |
| `mission-players.test.ts` | 79-130 | Its `BEFORE` stays; new cases beside it for the new switch |
| `mission-scores.test.ts`, `REFERENCE` | `mission-scores.ts` 113-132 | New means |
| `lamps.test.ts` | 824-827, 2319-2325, 2412-2416, 2881-2890, 3078 | 26 lamps, "the last ones", 19 of 26 |
| `lamps.test.ts` | 2920-2964 | "Only adds light": but for a light that the limit holds back |
| `lamps.test.ts` | 4174-4212 | `mostRises()` counts the bat touch too |
| `lamps.test.ts` | 197-271 | Fakes: `getCompletionAge()`, First Light, fifth argument of `saucerUse()` at 246 |
| `save-post.test.ts` | 427-437 | The glow of a star may reach the diamond at its own place, and the other way round |
| `table-renderer.test.ts` | 3087 | "22 lamps" in the frame without allocation |
| `presentation.determinism.test.ts` | 1105 | `LAMP_COUNT - 3` |
| `particles.test.ts` | 582-645 | Place, life and speed of the payoff; "none starts over the cup" stays |
| `presentation-observer.test.ts` | 326, 1414-1430, 1568-1575 | `onJackpot(id)`, more than one on a step |
| `cue-queue.test.ts` | 367-384 | 43 kinds |
| `recipes.test.ts` | 195-244 | 43 recipes, 14 high voices, hash of the first 41 |
| `hud.test.ts` | 210, 1645-1855 | 23 ranks |
| `hud-layout.test.ts` | - | No change expected: no new element, no new attribute |

The four replay tests `replay-v11`, `replay-targets`, `replay-missions`, `replay-multiball` and `approved-table.test.ts` must stay green **without** a change.

---

## Scripts Around the Code

### How they came from phase to phase

Each phase **copied** the tools into its own folder, changed the copy and left the old one alone. None was moved. The first lines name the origin: "Made from the tool of Phase 10" (`play-session.mjs` 27, `shots.mjs` 2). `measure-players.mjs` and `search-multiball-seed.mjs` were new in Phase 11. The files find the repo by their place, so a copy in `12-first-light-finale/` works without a change: `new URL("../../../", import.meta.url)` in the phase folder, `"../../../../"` in `look/`. `.planning/` is not checked by Prettier (`.prettierignore`), but ESLint sees it (`eslint.config`, 10).

### `measure-players.mjs`

| Line | Today | For Phase 12 |
|---|---|---|
| 9, 83, 98-104 | `--lock-rules on|off`, always given by name | `--finale-rules on|off` the same way |
| 57-67, 144, 265 | The child gets the switch as an argument and plays `playMissionGame(player, seed, { lockRules })` | Both switches |
| 189-213 | Two tables | First Lights and their jackpots in columns of their own (trap 6) |
| 227-234 | The three limits of 11 D-32 with their errors | As it is |
| 235-238 | Prints the numbers for `REFERENCE` | As it is |

A third use is needed for D-35: games that begin at Dawnwarden. `playMissionGame()` has `onStep`, in which the four promotions can be made after the first step. **Measure with the switch given by name**, so that the numbers do not depend on the default.

### `search-multiball-seed.mjs`

`onStep` gives a game up by throwing `"given up"` (75-81), any other error ends the search (94-98). For the new game: up at `--max-steps`, and also when it is not at rank 5 after about 16,000 steps (RESEARCH). `LEAST_AFTER_LOCK` (45-50) becomes the least number of steps from the catch to the end. `CONTROLS` (54) names what the control seeds lack. `--resume` with `--out` (200-207) saves a long run. `--max-steps` cannot go above the limit of `drive()`.

### `play-session.mjs`

- `sessionOne()` and `sessionTwo()` (577-636) list the builds: key, port, title, commit, `settings`. The builds of D-40: the game as it is, the game at Dawnwarden, and the one before the phase (`BEFORE`, 55-56: a new commit).
- `exportBuild()` (94-103) replaces numbers in `TUNING` only (99-101). `replaceOnce()` (82-91) takes any file and pattern and stops when the text does not stand there exactly once: use it for `src/game/ranks.ts`, where `this.rank = 1;` stands once (110, in `reset()`). With `this.rank = 5;` First Light is lit from the first step of each game.
- That build stores no best rank by it, because only `promote()` submits one.
- `LOOK_ROWS` (to 509) and `lookPage()` (529-564) show pictures before and after; `ratePage()` (349 ff.) counts 60 or 144 Hz.
- The repo is not written to. That is what T-11-38 asks for: nothing of the build may ship.

### `look/`: `shots.mjs`, `scenes.js`, `hud-widths.mjs`, `LOOK.md`

- `shots.mjs`: `--ref`, `--out`, `--scenes`, `--vision`, `--bench` (600 frames, pixel ratio 1 and 2) and `--pairs` (ten pairs of 160 frames). It prints the load before, during and after (331-338).
- `scenes.js` names lamps by number (27-41): add the four stars. `EVERY_LAMP` follows `LAMP_COUNT`.
- `realGame()` (416-563) plays with the real rules and gives `hit`, `drop`, `park`, `until`, `startDawn`. Its `composeGame()` call (435-439) needs `finaleRules: true` as long as the default is off. After `step({ start: true })` (520) four promotions make First Light lit.
- `BUSIEST` (695-737) is `multiball-busiest`, still owed. `first-light-busiest` is a copy with two jackpots at two shots. It throws when the pool is not full (723).
- `MOMENTS` (604-658) with `played()` (569-584) is the form for pictures of a real game.
- `saved(scene, change)` (281-285) draws one scene with something taken out, for the pairs with and without the light of D-21.
- `hud-widths.mjs`: `STATES` (108 ff.) lists each state with the texts it must show, `WINDOWS` 65-74, `FONTS` 77-80. Add the new texts there.
- `LOOK.md`, "What a frame of multiball costs" (195 ff.) shows how to write down numbers that cannot be trusted, and the user's decision word for word.

### `scripts/check.mjs`

A gate or probe that prints no `[activity]` line fails only when its label is in the list. Add to:
- `soak.activity` (91-141): the probe's gate labels, one for each part, and a new watchdog part if there is one.
- `test.activity` (182-218): `first-light-game`, the probe's unit label, and after the recording `replay-first-light/replays` and `replay-first-light/table` (compare 213-216).

Labels come from `reportActivity()` (`src/harness/activity.ts` 69-92): name, optional `/case`, no spaces. It throws when a required count is 0.

Gate files need no config: `vitest.gate.config.ts` takes `src/**/*.gate.test.ts`. `mission-judge.ts` judges by player, over all files that hand over `missionPart`.

---

## Shared Patterns

### Listeners record, `service()` writes to the world
**Source:** `multiball.ts` 202-253, `game-session.ts` 593-614
**Apply to:** all rules. First Light calls `table.award()` and `table.lockBall()` and nothing else of the session. `lockBall()` (`game-session.ts` 636-642) ends ball save, grace and skill shot by itself, as D-03 asks.

### The switch stays off until the references are new
**Source:** 11-12, tasks 2 and 3; `compose-game.ts` 90
**Apply to:** every plan between the rules and the measurement. Tests of the finale ask for `finaleRules: true` by name, so that they do not change with the default.

### Games that never reach Dawnwarden stay equal
**Apply to:** every task in `src/game` and `src/harness`
- Run: `replay-v11`, `replay-targets`, `replay-missions`, `replay-multiball`, `approved-table`, `compose-game`, `src/game`.
- `git status --porcelain -- src/harness/recordings` stays empty until the recording at the end.

### Presentation only reads
**Source:** the `Pick<>` slices `LampMultiball` (`lamps.ts` 173-182), `HudMultiball` (`hud.ts` 133-148), `ObserverMultiball` (176-188)
**Apply to:** lamps, HUD, observer, effects. Counters only go up, ages are 0 at the end of the own step and -1 for none, an event is seen by comparing a counter with the last value. No allocation per step or frame.

### Text
**Source:** `hud.ts` 310-371, 725-727
Fixed strings and `formatScore()`, only through `textContent`, written on change alone.

### Invalid input
**Source:** `Session.award()` refuses all but whole numbers and pays nothing after a tilt; `effects.ts` 430-431 refuses an id that is out of range. An unknown id of a paid shot throws no ring.

### A failing control beside each proof
**Source:** `replay-multiball.test.ts` 149-165, `multiball-watchdog.test.ts` 62-94, `multiball-game.test.ts` 92-134
For this phase: the old order at the saucer makes three balls; without the limit a lamp comes on four times; a game that reaches Dawnwarden differs with the switch on.

---

## No Analog Found

Parts of the files above without a model in the code. Use `12-RESEARCH.md` and `12-UI-SPEC.md`.

| Part | In | Reason | Use |
|---|---|---|---|
| The limit of three on every lamp | `lamps.ts` | Today each pair of lights has a rule of its own | RESEARCH, "D-26", with the note on the first 120 steps above |
| Light that goes out in turn | `lamps.ts` | Every lap and climb so far only adds light for a few steps | UI-SPEC, "The end: out again" |
| Two modes in one multiball | `multiball.ts` | There was one kind | RESEARCH, "The shape" and the table of readers above |
| A star shape | `lamps.ts` | `sunShape()` is the nearest filled lens that is not there when dark | UI-SPEC, "The star" |
| A ring with a white core | `table-renderer.ts` | Rays have one, but baked (`RAY_STROKES`, `lamps.ts` 388-393) | UI-SPEC, "Payoff of a Jackpot" |
| A recorded game above 20,000 steps | `replay-drive.ts` | The longest one has 12,706 | Trap 1 |

## Metadata

**Analog search scope:** `src/game`, `src/harness`, `src/render`, `src/ui`, `src/app`, `src/audio`, `src/sandbox`, `scripts/`, the configs, `index.html`, the folders of Phases 10 and 11
**Files scanned:** about 45 read in full or in the parts quoted
**Tracked sources:** all analogs are source files of this repo (`src/`, `scripts/`, `.planning/phases/`), none is an ignored copy
**Not run:** no test, no browser, no measurement
**Pattern extraction date:** 2026-12-30
