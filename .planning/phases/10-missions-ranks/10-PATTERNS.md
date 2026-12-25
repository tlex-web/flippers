# Phase 10: Missions & Ranks - Pattern Map

**Mapped:** 2026-12-25. Source code is that of `823fa0b`; everything after it, `1723b4c` included, changed documents only. All excerpts were read in today's files.
**Files analyzed:** 37 (14 new, 23 modified; test files that only need a new number are under "Closed lists")
**Analogs found:** 37 / 37 for the form of the file. 5 mechanisms inside them have none, see "No Analog Found"

Every analog is git-tracked. Blocks marked **Proposal** are not existing code, and new names in them are suggestions. Exact looks, texts and numbers come from `10-UI-SPEC.md`, which was still being revised while this was written: where the two differ, the UI contract wins.

**Read "Traps" first.** Several of them contradict a seam described in `10-RESEARCH.md`.

---

## File Classification

### New files

| New file | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|
| `src/game/missions.ts` | rule module | event-driven, step clock | `src/game/skill-shot.ts` (form, `resolve`, `reset`); countdown and ages from `saucer.ts`, `table-targets.ts:477` | exact form, new content |
| `src/game/ranks.ts` | rule module + store | event-driven, browser storage | `src/game/high-score.ts` | exact for the best rank |
| `src/game/missions.test.ts` | unit test | | `src/game/saucer.test.ts`, `bonus.test.ts` | exact |
| `src/game/missions.table.test.ts` | composed-game test | table of events x moments | `src/game/saucer.table.test.ts` | exact |
| `src/game/ranks.test.ts` | unit test | | `src/game/high-score.test.ts` | exact |
| `src/harness/mission-shots.test.ts` | probe | batch | `src/harness/orbit-shots.test.ts:75-195` | exact |
| `src/harness/mission-players.ts` | harness (scripted player) | batch, seeded | `src/harness/full-table-game.ts` (hand), `drain-bot.ts:270-355` (summary) | role-match, none for aiming |
| `src/harness/mission-players*.gate.test.ts` | gate | batch | `saucer-gate.ts` + `saucer-a-up.gate.test.ts` (split), `drain-bot-a.gate.test.ts` (single) | exact |
| `src/harness/mission-game.ts` (or a parameter set of `full-table-game.ts`) | harness | one whole game, seeded | `src/harness/full-table-game.ts` | exact |
| `src/harness/replay-missions.test.ts` | replay test | batch | `src/harness/replay-targets.test.ts` | exact |
| `src/harness/recordings/<new set>/*` | recorded data | file I/O | `recordings/v1.1-targets/`, written by `replays.record.ts` only | exact |
| `.planning/phases/10-missions-ranks/look/hud-widths.mjs` | browser script | headless Chrome | `.planning/phases/09-new-targets/look/shots.mjs` | role-match, none for the measuring |
| `.planning/phases/10-missions-ranks/look/{shots.mjs,scenes.js}` | browser script | headless Chrome | the two files of Phase 9 | exact |
| `.planning/phases/10-missions-ranks/play-session.mjs` | tool | file I/O, HTTP | `.planning/phases/09-new-targets/play-session.mjs` | exact |

### Modified files

| Modified file | Role | Closest existing row or method to copy | Match |
|---|---|---|---|
| `src/game/tuning.ts` | config | "Saucer" block `451-473`, "Bonus" block `259-297` | exact |
| `src/game/game-session.ts` | rules, store | `SessionTargets` `237-250`, `onStart` `473-492`, `endTurn` `571-586`, `isHeld` `755-758` | exact |
| `src/game/bonus.ts` | rules | `count` `71-88`, `snapshot` and `addRow` `110-135` | exact |
| `src/game/table-targets.ts` | rules | `serviceSaucer` `436-456`, spinner step `498-500` | exact |
| `src/game/saucer.ts` | rules | `catch` `61-66` | exact |
| `src/harness/compose-game.ts` | factory | `targetRules` `59-64`, `148`, `209-216`, `276-281` | exact |
| `src/harness/scripted-game.ts` | harness | parameter `targetRules` `162-183` | exact |
| `src/harness/full-table-game.ts` | harness | parameter `parts` `160-165` | exact |
| `src/harness/replay-scenarios.ts` | harness | `makeRules` `137-149`, `fullTable` `847-868` | exact |
| `src/harness/replay-record.ts`, `replays.record.ts` | recorder | `RECORDING_SETS` `91-105`; lookup `replays.record.ts:211` | exact |
| `src/render/lamps.ts` | render, step clock | `saucerShape` `595-623`, `CHASE_ORDER` `324-334`, `updateSpinner` `916-928` | exact |
| `src/render/palette.ts` | config | `SAUCER_LIT` `139-142` | exact |
| `src/render/effects.ts` | render | `SAUCER_CATCH_RING_M` `124-129` | exact |
| `src/render/table-renderer.ts` | render | `drawSpinner` `852-889`, `drawParticles` `1216-1218` | exact |
| `src/render/view-transform.ts` | utility, pure | `sideHudClears`, `heightUnderBar` `165-180` | exact |
| `src/app/cue-queue.ts` | event queue | `CueKind` `31-59`, `CUE_KINDS` `61-91`, `CueFeedback.onOrbit` `296-299` | exact |
| `src/audio/recipes.ts` | config | `highScore` `589-597`, `brassNote` `160-172`, `note` `99-107` | exact |
| `src/sandbox/presentation-observer.ts` | event-driven | `ObserverTargets` `116-126`, `observeBank` `328-347` | exact |
| `src/ui/hud.ts` | component | `HudTargets` `99-106`, `isFresh` `237-239`, `BonusView` `476-595` | exact |
| `src/sandbox/main.ts` | composition root | itself: `154-157`, `305-322`, `344-375`, `527-533` | exact |
| `index.html` | page | bar block `59-142`, bonus rows `426-444` | exact |
| `scripts/check.mjs` | runner | `activity` lists `91-110`, `151-178` | exact |
| `src/render/{moving-parts,particles,static-layer}.ts`, `src/audio/voice-pool.ts` | | **no edit expected**, listed so that nobody looks for one | |

The last row is not counted. `spinner.ts` needs no edit either: `step(litStandsStill)` (`74`) already takes the answer.

---

## Traps

Each was read in today's code.

**Settled in the UI contract after this map was written:** trap 10 (no goal lamps without a saucer) and trap 11 (the saucer lamp stands at y 4.15, 0.3075 m from the cup).

1. **The observer cannot skip the `orbit` cue.** `orbit` is pushed on the step path by `CueFeedback.onOrbit` (`cue-queue.ts:296-299`), before `observe()` runs. Only `bankClear`, `sweep` and `skillShot` come from the observer. So the rule "no other headline sound for 160 steps" (D-22) needs a second check inside `CueFeedback`. The order helps: `passOrbit()` calls the hook first and the feedback after it (`table-targets.ts:518-520`), so the mission is already complete when `onOrbit` is called.
2. **`CueFeedback` is built before the game** (`main.ts:169`, passed in at `192-193`), so it cannot take the missions in its constructor. It needs a late link, set once after `composeGame()`, and the same in `presentation.determinism.test.ts:309`.
3. **Skipping a cue must not skip its effect.** In the observer `fx.onBankClear()` and `fx.onSkillShot()` stand right beside the push (`331`, `276`), in the feedback `fx.onOrbit()` (`298`). Points, lamps, glints and texts stay.
4. **`BonusView` drops rows without a word.** It loops over its own sinks (`hud.ts:539`), so with three slots a tally of six rows shows three and still counts the full TOTAL. Slots must reach `index.html`, `main.ts:356-375`, `hud.test.ts:801-804` and `presentation.determinism.test.ts:368-370`.
5. **The rank row is no item row, but takes a place in the schedule.** Four spots count rows and each needs the same "+ 1": `bonusDurationSteps` (`game-session.ts:580`), `revealedRowCount` (`presentation-observer.ts:377`), TOTAL's reveal (`hud.ts:577`) and the clamp `clampRows()` (`bonus.ts:139-142`), which cuts everything above `BONUS_MAX_ROWS`. With `BONUS_MAX_ROWS = 6` a seventh place is lost: no tick, and 408 steps instead of 456.
6. **`BonusCounters.count()` sits in `GameSession`**, which the engine's switch does not reach (Research, Pitfall 1). The session needs to be told by the same `missionRules`.
7. **The status line reads the targets only while `playing`** (`hud.ts:364`). `MISSION DONE` and `RANK UP` go on into the tally, so they must not hang on that `targets` variable.
8. **`SessionTargets` has two implementers and one attach point.** `attachTargets()` throws on a second call (`game-session.ts:461-465`). A new required method breaks `TableTargets` and the literal in `game-session.test.ts:2330` at compile time, which is wanted.
9. **"Is a ball held" is not the same as `saucer.isHolding()` for a ball the session does not track.** `onHold()` ignores such a ball (`game-session.ts:882-885`). The `nudge` replay and `drop-bank.table.test.ts:81-86` add balls of their own. For the one ball of the game both answers change in the same step. The closed replays decide whether the swap is safe.
10. **`lamps` on the table of v1.1.** `table-renderer.test.ts:2895` expects no shape with `lamp >= LAMP_SPINNER` there. The bumpers exist on that table, so a goal lamp placed from them appears and the test fails, and so would "nothing new is baked" (`2896`) if the new unlit color joins that list. Decide on purpose: no goal lamps without a saucer, or change the test.
11. **The saucer's goal lamp against the saucer's glow.** `save-post.test.ts:277-282` asks that no lens comes nearer to the cup than the glow at its largest, 0.30 m. A diamond at (1.45, 4.20) with its tip at y 4.32 and a line of 0.045 m ends 0.2575 m from the cup's center (computed). As specified it fails that test. Either the place, or the limit with a reason.
12. **`apply-view.test.ts` reads source text.** It wants two literal `setAttribute("data-hud", "...")` calls and the exact call shapes `sideHudClears(...getBoundingClientRect().right` and `heightUnderBar(vh, hud.getBoundingClientRect().height)` (`65-69`). A value passed in a variable (`setAttribute("data-hud", layout)`) is not seen, and then every CSS value counts as "never set" (`74-80`).
13. **`hud-layout.test.ts` finds bar rules by the text `#sandbox[data-hud="bar"] <selector>`** (`26-34`). A rule shared with the column as `:is([data-hud="bar"], [data-hud="column"])` is invisible to `barRule()` and to `attributeViolations()`. Extend the two helpers, or write both selectors out with the bar first.
14. **`hidden` loses against `display`.** Any new row with `display: flex` or `grid` needs a `[hidden]` rule beside it, as `index.html:343-346` has. `.hud-diag` sets no `display`, so there the attribute alone works.
15. **`brassNote()` has a fixed envelope and level** (`recipes.ts:160-172`). Give it parameters with today's values as defaults, or `highScore`, which the user approved, changes.
16. **`drive()` stops after 20,000 steps** (`replay-drive.ts:21, 39`), 167 s. Good players of D-37 can play longer games than that. The gate needs a loop of its own with a cap of its own, or `STEP_CAP` as a parameter. Do not raise it for the closed replays without need.
17. **`FakeSource`, `FakeSession`, `FakeRules` and `FakeTargets` implement whole interfaces** (`hud.test.ts:53`, `presentation-observer.test.ts:34`, `lamps.test.ts:84, 128`). Do not add mission getters to `HudSource`, `ObserverSession` or `LampRules`. Give missions a `Pick<>` of their own as an optional last parameter, as `HudTargets` and `ObserverTargets` did.
18. **`scenario.run()` has the fixed form `(frameMs, table?, targetRules?)`** and the tests call it so (`replay-scenarios.test.ts:76, 79`). Write `missionRules: false` inside the old scenarios, not as a fourth argument that a caller could forget.

---

## Pattern Assignments

### `src/game/missions.ts` (rule module, event-driven)

**Analog:** `src/game/skill-shot.ts` (146 lines, read whole).

**Header and imports** (`1-37`): what the module does, that it is pure, its phases, the rule for resolution with decision numbers, and the allocation line. Types are `import type`, tuning values come by name.
```typescript
/**
 * SkillShot: the rotating lit-lane skill shot (plan 06-01, PLSH-05, D-01..D-05).
 *
 * A pure module: no world, no clock, no random source. Time is the number of
 * `update()` calls (one per fixed step), so a replay of the same plunger phases
 * on the same steps gives the same lit lane and the same award.
 * ...
 * Allocation-free after construction.
 */
import type { SwitchKind } from "./reactive-elements";
```

**A switch comes in, a decision goes out** (`98-111`). The engine's `onSwitch` has the same shape: an early return for what does not matter, state changed first, value computed from a count, getters for presentation.
```typescript
  resolve(kind: SwitchKind, elementId: number): number {
    if (this.phase === "off" || kind === "spinner" || kind === "orbit") return 0;
    const lit = this.getLitLane();
    this.phase = "off";
    if (kind !== "rollover" || elementId !== lit) return 0;
    const value = Math.min(
      SKILL_SHOT_MAX_POINTS,
      SKILL_SHOT_BASE_POINTS + SKILL_SHOT_STEP_POINTS * this.count,
    );
    this.count++;
```

**Two lifetimes, two calls** (`55-60`, `113-119`): `arm()` for a ball, `reset()` for a game, each with a comment on what it leaves alone. Missions need the same split (D-14): ball lost, tilt and time-out on one side, `onGameStart()` alone on the other.

**The points gate** is `RulesGate.award()` from `reactive-elements.ts`, as in `table-targets.ts:451`. Complete and award inside `onSwitch`: on the step of the drain the session is still `playing` until `session.service()`, and `award()` does nothing afterwards (`game-session.ts:1164-1168`).

**Countdown with an event** (`saucer.ts:68-81`): the model for the tick in the last 5 s, for time zero and for the end of the grace. The call that starts it does not count, so it lasts exactly as many ticks as it was given.
```typescript
  tick(): SaucerEvent {
    if (!this.isHolding()) return "none";
    this.holdLeft--;
    if (this.holdLeft === 0) { ... return "eject"; }
    if (this.holdLeft !== this.warnSteps) return "none";
    this.warns++;
    return "warn";
  }
```

**Counters that only go up, for cues and lamps** (`saucer.ts:108-121`), and **ages in step ends** (`table-targets.ts:649-656`, `477`): 0 at the end of the award's own step, -1 before any. Never hand out a step number.
```typescript
    if (this.orbitAge >= 0) this.orbitAge++;
```
Ages count in `targets.service()`, after `onEvent` and before new awards of that service. If the missions count theirs in `tick()`, before the hits of the step, the age is also 0 at the end of the award's step.

**Missions as data:** no table of rule objects exists yet. The nearest is a `readonly` array of tuples or records at module level, such as `ORBIT_LAMPS` (`lamps.ts:318-321`). It holds kind, goal and index; no functions, no text for people. Names belong to `hud.ts`.

**Saucer priority (D-01):** one exported pure function that returns a word, in the style of `Saucer.canCatch()`. The lock is an argument that is always false in this phase, with a test for each of the three answers.

---

### `src/game/ranks.ts` (rule module and best-rank store)

**Analog:** `src/game/high-score.ts` (98 lines, read whole). Copy the storage contract in the header (`1-27`), the pattern before the parse, the two try/catch blocks and the narrow sink type.

```typescript
/** A canonical decimal integer string: "0", or digits with no leading zero. */
const DECIMAL_INTEGER = /^(0|[1-9]\d*)$/;

export function parseBest(raw: string | null): number {
  if (raw === null || !DECIMAL_INTEGER.test(raw)) return 0;
```
```typescript
  constructor(storage: StorageLike | null) {
    this.storage = storage;
    let raw: string | null = null;
    try {
      raw = storage === null ? null : storage.getItem(HISCORE_KEY);
    } catch {
      raw = null; // SecurityError and the like: no stored best (silent, D-16)
    }
    this.best = parseBest(raw);
  }

  submit(score: number): boolean {
    if (!Number.isSafeInteger(score) || score < 0 || score <= this.best) return false;
    this.best = score;
    if (this.storage !== null) {
      try {
        this.storage.setItem(HISCORE_KEY, String(score));
      } catch {
        // QuotaExceededError and the like: silent per D-16; the in-memory best stands.
      }
    }
    return true;
  }

export type HighScoreSink = Pick<HighScore, "getBest" | "submit">;
```
- Import `StorageLike` from `high-score.ts`, do not declare it again.
- Pattern for the stored digit: `^[1-5]$`. `$` without the `m` flag also refuses `"3\n"`, which the high-score test checks (`high-score.test.ts:201`).
- **Difference:** the high score is offered at game over, the best rank at the promotion (D-25). Copy the test "nothing is submitted during play" (`143-151`) with the opposite expectation, and add "a tilt or a closed tab afterwards does not take it back".
- Default when nobody passes a store: an instance over `null`, as `options.highScore ?? new HighScore(null)` (`game-session.ts:456`).

**Ladder and promotions:** as `SkillShot`'s count with a cap. The first jackpot is a method that nothing in the game calls yet (D-24). Say so in its comment and test it.

---

### `src/game/tuning.ts` (config)

**Analog:** the "Saucer" block (`451-473`). A banner, a paragraph on the idea, then one `export const` per number with unit, seconds at 120 Hz and decision number:
```typescript
/** Points for each catch while the game is live (D-18). */
export const SAUCER_POINTS = 2500;

/** Fixed steps from the catch to the eject (120 = 1 s at 120 Hz, D-16). */
export const SAUCER_HOLD_STEPS = 120;
```
- Plain JSON values only. `encodeApprovedTable()` stores every export and throws on what does not read back (`approved-table.ts:40-49`). Arrays of numbers are fine (`SKILL_SHOT_LANES`), functions, Maps and `Infinity` are not.
- Change no existing value. The longer hold is a value of its own (D-05).
- The bonus comment says "No multiplier (BONUS-01 stays v2)" (`269-270`), and `bonus.ts:13` says the same. Both become wrong.
- Not here: ladder names, texts, colors, lamp and sound times.

---

### `src/game/game-session.ts` (rules, store)

**New call, new game** (`473-486`). `onGameStart()` goes before `serveBall()`, so that the queue and the rank are fresh when `onServe()` arrives:
```typescript
        this.skill.reset();
        this.lastSkillStep = -1;
        this.lastSkillValue = 0;
        this.serveBall();
        return true;
```
Document it in the interface as the others are (`237-250`), one line per method that says when it comes. At game over nothing is reset, because the HUD shows the rank reached.

**Rank at the drain** (`571-586`). The snapshot is taken before `onBallLost()`, so it sees the rank of a completion on the same step:
```typescript
    if (this.state === "tilted") this.tally.markForfeit();
    else this.tally.snapshot(this.bonusCounters);
    this.restSteps = 0;
    this.bonusStartStep = this.step;
    this.bonusEndsAt = this.step + bonusDurationSteps(this.tally.rows, this.tally.forfeit);
    ...
    this.targets?.onBallLost();
```
`endBonus()` credits `tally.total` (`640`) and the HUD reads the same number, so the multiplied total must be `total`.

**Where the rank comes from: proposal.** The session is built before the missions (`compose-game.ts:200-216`), so a constructor option cannot hold them. The attached collaborator can: a getter such as `getBonusMultiplier()` on `SessionTargets`, 1 when nobody is attached. The same object can say whether targets, spins and orbits count, which settles trap 6.

**Getters** follow `isHeld()` and `restsOnPlunger()` (`755-758`, `855-858`): one question to the ledger each. The two that D-11 asks for are written out in `10-RESEARCH.md`, "The clock question". `firstWithRole()` (`ball-ledger.ts:101-104`) already does the search.

**Switch stream** (`868-880`), the order inside one hit: scored lanes, bonus counters, skill shot, then the attached targets. So a target that completes Clear the Shutters is already in the bonus, and a catch that ends the skill shot also starts the mission (D-02).

**Mission clock:** call it from `composeGame()` after `session.tick()`, see there. No new `SessionTargets` method is needed for it.

---

### `src/game/bonus.ts` (rules)

**Counting** (`80-87`): move the three kinds out of the group that returns nothing. The switch has no default on purpose.
```typescript
      case "bumper":
      case "slingshot":
      case "target":
      case "spinner":
      case "orbit":
      case "saucer":
        return;
```
**Rows** (`110-117`, `126-135`): one more `addRow()` line per kind, in the order of the UI contract. `addRow` drops a zero count by itself.
```typescript
    this.addRow("banks", c.banks, BONUS_BANK_UNIT);
```
- The arrays are built with a fixed length (`96-100`) and must stay the same objects (`bonus.test.ts:166-169`). Build all six places.
- A multiplier belongs in the tally as a field beside `forfeit` (`104`), set in `snapshot()` and put back to 1 by `markForfeit()`. No multiplier with zero rows.
- `snapshot(c)` is called in three test files with one argument. Give the multiplier the default 1.
- See trap 5 for the schedule. A field such as `places` (rows plus the rank row) that all four readers use removes the risk.
- `BonusRowKind` can keep `"banks"`: only the word in `hud.ts:438` is renamed.

---

### `src/game/saucer.ts` and `src/game/table-targets.ts` (rules)

**Hold length per catch.** `serviceSaucer()` (`442-453`): `tick()` of the step is over before the catch, so a length set right after the hook counts from this step's end.
```typescript
      this.saucer.catch(b.id);
      this.world.holdBall(b.id, cup.center.x, cup.center.y);
      this.orbits.reset();
      this.hooks.onHold(b.id);
      if (!this.gate.isLive()) continue;
      this.gate.award(SAUCER_POINTS);
      this.hooks.onSwitch("saucer", cup.id, false);
```
The new method in `Saucer` copies the checks of the constructor (`46-50`: whole number, longer than the warning, else a `RangeError`) and of `catch()` (`62`: ignored when it does not apply). `getHoldLeft()` then says 180, and warning, ring and countdown follow without an edit. A tilted catch never reaches the hook and stays at 120.

**Held ball from the session** (`499-500`):
```typescript
      // The eject comes later in this service, so the lit time stands still for the whole hold.
      const turns = rule.plate.step(this.isHolding());
```
The constructor already ends in an optional parameter (`217-223`). Eight files besides `compose-game.ts` build a `TableTargets` themselves (`reactive-world.ts`, `saucer-bot.ts` and the tests `table-targets`, `drop-bank.table`, `orbit-shots`, `drain-bot`, `saucer`, `lamps`), so add one optional last parameter whose default is today's behavior: own saucer, always 120.

---

### `src/harness/compose-game.ts` (factory)

**Analog:** its own `targetRules`. Copy all four parts: the documented option (`59-64`), the default (`148`), the wiring (`209-216`) and the step (`279`).
```typescript
  /**
   * Whether the rules of the new targets run. Default: true. Off only in the second
   * replay run (`replay-v11.test.ts`): a turning spinner or an orbit shot would change the
   * stored score.
   */
  readonly targetRules?: boolean;
```
```typescript
  if (targetRules) session.attachTargets(targets);
```
```typescript
    afterStep(): void {
      router.dispatch();
      reactive.service();
      if (targetRules) targets.service();
      session.service();
    },
```

**Proposal**, built once, no closure per step:
```typescript
  // Without the targets there is no saucer, so there are no missions either.
  const missionRules = targetRules && (options.missionRules ?? true);
  // ... session, hooks, reactive; then the missions, which score through the session; then the
  // targets, which ask the missions for the hold length of a catch.
  if (targetRules) session.attachTargets(missionRules ? both(targets, missions) : targets);
```
```typescript
      session.tick();
      if (missionRules) missions.tick(session.isMissionClockRunning());
```
- **Fan-out:** one object with a method per call of `SessionTargets`, targets first, then missions. A frozen object of closures built once, like `flipperGate` (`180-187`).
- **Clock:** `tick()` has already brought the roles up to date (`game-session.ts:717`), and a nudge that tilts came before it (`compose-game.ts:263-266`). So time-out comes before the hits of the same step. Write this down as the rule and test both sides.
- The best rank is an option of `ComposeOptions`, passed on to the missions, default in memory. With the switch off nobody writes to it.
- Return `missions` in `ComposedGame` with a comment on what it does when switched off, as `targets` has (`85-86`). Presentation reads its getters, so an idle instance is easier than `null`.

**Tests:** `compose-game.test.ts:53` lists what is watched. Add `missions.tick` there, extend the expected order (`76-91`) and copy the test for `targetRules: false` (`103-108`).

---

### `scripted-game.ts`, `full-table-game.ts`, `replay-scenarios.ts` (old scenarios, D-34)

| Place | Today | Change |
|---|---|---|
| `scripted-game.ts:162-183` | six positional parameters, `targetRules = true` | a seventh, `missionRules = true`; `game` passes false (`replay-scenarios.ts:189-227`) |
| `full-table-game.ts:160-165, 193-204` | `(frameMs, seed, table, parts)`; `composeGame` without rule options | a fifth, `missionRules = true`; `fullTable` passes false (`861`) |
| `replay-scenarios.ts:144-149` | `makeRules()`, used by `nudge` and `ball-search` only | `missionRules: false` written out |

**Test for the switch** (`replay-scenarios.test.ts:69-83`), with its comment on why it exists. Copy it, spying on a method of the engine that every step calls:
```typescript
  // No recorded ball turns the spinner, so a scenario that lost `targetRules` on the way
  // would still pass replay-v11.test.ts (09-05).
  it.each(REPLAY_SCENARIOS)("$name runs the rules of the new targets only when told to", (scenario) => {
      const service = vi.spyOn(TableTargets.prototype, "service");
      const attach = vi.spyOn(GameSession.prototype, "attachTargets");
      scenario.run(1000 / 60, V11_TABLE_SPEC, false);
      expect(service).not.toHaveBeenCalled();
```
Here the engine must never be called, by any scenario of both lists. Control: `playFullTable` with the rules on gives other rows than the closed recording.

`FULL_TABLE_SEED` (`121`) and `FULL_TABLE_PARTS` (`68`) belong to the shipped game and may change. `V11_TARGETS_SEED`, `V11_TARGETS_PARTS`, `FIXED_COLUMNS` and the draws of the hand never do (`17-22`).

---

### The new recording: scenario, set, replay test (D-36)

**Scenario** (`replay-scenarios.ts:847-868`): a constant of its own with name, balls, columns, cadences and `run`, in a **third list**, because the contents of the first two are pinned.
```typescript
const fullTable: ReplayScenario = {
  name: "full-table",
  balls: [BALL_RADIUS_M],
  columns: fullTableColumns(V11_TARGETS_PARTS),
  cadences: RENDER_RATES,
  run(frameMs, table = TABLE_SPEC) {
    const played = playFullTable(frameMs, V11_TARGETS_SEED, table, V11_TARGETS_PARTS);
    requireEveryPart(played, V11_TARGETS_PARTS);
    return played.rows;
  },
};
```
Two lessons from 09-REVIEW WR-01 are in that file: the seed and the parts of a recording are constants of their own from the first day, and what the game counts is a list `as const` with a comment per part (`43-62`). `requireEveryPart()` (`350-357`) throws and names what never happened.

**Three lookups by name** need the third list: `replay-targets.test.ts:74`, `replays.record.ts:211`, `replay-record.test.ts:342`.

**Set** (`replay-record.ts:91-105`): one more entry, `closed: false`. Commit it before recording. While it is open no file of it may be in the repo (`replay-record.test.ts:297-318`). Close it in the commit that stores it.

**Replay test:** `replay-targets.test.ts` whole. Keep the glob import (`53-57`), the constants `RECORDED_AT` and `APPROVED_PARTS` (`66-67`), "exactly one recording per scenario" (`95-107`), one test per rate (`125-136`), the unchanged values (`144-154`) and the "Not covered" list in the header (`36-45`).

**Order:** record after the last tuning. `requireSameTable()` (`approved-table.ts:81-90`) refuses even a value that is only new. No plan runs the recorder before the user's own words (D-40).

---

### Rule tests

**`missions.table.test.ts`** from `saucer.table.test.ts`:
- a row type with `name`, `keys(k, m)`, `after(g, k, m)` and `check(g, k, m)` (`138-150`), a list of moments (`248`), and `it.each` over the product with a least number of rows (`295-301`);
- the game is the real one: `composeGame(world, { spawn: ABOVE, session: { ballSaveSteps: 0, ...options } })` (`85`), and the ball waits above the cup until `drop()` (`118-130`);
- `until(done, cap, what)` throws with the state in its message (`109-116`). No open loop;
- a class that adds hits which no ball made (`55-61`), for a completion on an exact step, above all that of the drain;
- the control right beside the guard (`356-372`): it breaks the rule on purpose and shows the wrong result;
- the second game starts clean (`374-400`).

**`saucer.table.test.ts` itself:** `HOLD = 120` is written out (`44`) and the first catch now starts a mission. Keep the table with `missionRules: false` and run the same rows once more with 180 (Research, "Tests with closed lists"). `MOMENTS` (`248`) then needs 1, 119, 120, 179 and 180. `TILT_CAP` stays 1200.

**`missions.test.ts`, `ranks.test.ts`:** as `bonus.test.ts` and `high-score.test.ts`. Reuse the `FakeStorage`, `ThrowingReadStorage` and `QuotaStorage` classes (`high-score.test.ts:19-31`, `155-179`) and the table of hostile values (`182-207`).

---

### `src/harness/mission-shots.test.ts` (probe, success criterion 1)

**Analog:** `orbit-shots.test.ts:75-195`. Only a row for bumpers and one for the spinner are new, the other shots have their floors already.
```typescript
        rules: (world, router) => {
          // The session passes each registered switch on to the targets. There is none here.
          const hooks: RuleHooks = {
            onSwitch: (kind) => targets.onSwitch(kind),
            trySave: () => false,
            onHold: () => undefined,
            onRelease: () => undefined,
          };
          const reactive = new ReactiveElements(world, router, LIVE, undefined, hooks);
          const targets = new TableTargets(world, router, LIVE, hooks, {
            onSpin: () => undefined,
            onOrbit: (id) => void paid.push(id),
          });
          return { service: () => { reactive.service(); targets.service(); } };
        },
        onEvent: (e, { away }) => {
          if ((away && e.elementKind === "flipper") || e.elementKind === "drain") over = true;
        },
```
- Count what `onSwitch` reports, as `drop-bank.table.test.ts:139-148` does: that is the stream of the missions (D-07).
- The 144 starts are cut into slices with one test each (`135-150`), the limits stand in a comment with the measured numbers (`58-68`), and an empty run fails (`197`).
- `reportActivity("mission-shots/...")`, and the name in `scripts/check.mjs`, list `test` (`151-178`).

---

### `src/harness/mission-players.ts` and its gate (D-37)

**Hand:** `full-table-game.ts:137-259`. The keys of a player through the real inputs, a decision at the top of the step from the state alone, everything random from `mulberry32(seed)`:
```typescript
    if (hand.pressAt < 0 && ball && session.isLive() && wantsFlip(ball, hand.bat, hand.aim)) {
      hand.pressAt = step + Math.floor(DELAY_STEPS * rng());
    }
```
Leave out the scripted tilt on the third catch (`250-259`). Do not edit `wantsFlip` (`drain-bot.ts:129`) or the hand of `full-table-game.ts`: the closed recording depends on both.

**Summary and line for people:** `summarize()` and `describeDrainBot()` (`drain-bot.ts:322-355`), with mean and standard error.

**Gate:** `saucer-gate.ts:40-78` defines the test, and each gate file has two lines (`saucer-a-up.gate.test.ts`). Split when one file would be the slowest of the soak run. The part of the file that matters:
```typescript
    reportActivity(`${name}/${part}`, { ...counts }, ["balls", "batHits", "flips", ...]);
    expect(r.balls).toBe(balls);
```
- A comparison of players needs all of them in one file, or each file compares with a fixed number.
- A header says what is judged and where the limits come from (`13-29`). The limits come from the final numbers.
- Env settings of a gate have to be added to `DROPPED` in `check.mjs:198-199`. Without settings there is nothing to add.
- See trap 16 for the step cap.

---

### `src/render/lamps.ts` (render, step clock)

**Constants** (`120-135`): six more indices behind `LAMP_SAUCER = 12`, `LAMP_COUNT = 19`. `scenes.js` of Phase 9 uses 9 to 12 as numbers, so never renumber.

**Shape:** a closed stroke, as `saucerShape()` (`595-623`), without the swell. One function for all six, called with a center and a lamp:
```typescript
    lamp: LAMP_SAUCER,
    style: "stroke",
    xs,
    ys,
    closed: true,
    lineWidth: SAUCER_RING_WIDTH_M,
    elementDrawn: false,
    lit: SAUCER_LIT,
    unlit: SAUCER_UNLIT,
```
A closed stroke gets no hot-spot (`table-renderer.ts:742`) and no rim (`static-layer.ts:505`), and both files draw a new row without an edit. All six share one lit color and so one halo sprite (`table-renderer.ts:453-462`).

**Placing:** from the resolved element in `buildLampShapes()` (`661-672`), with the offset as a named constant (`194-199`). The right lane's middle is `RIGHT_LANE_LEFT_M` left of its lines (`192`). See traps 10 and 11.
```typescript
  const spinner = elements.find((e) => e.kind === "spinner");
  if (spinner) {
    const m = pathMidpoint(spinner);
    out.push(boltShape(m.x - RIGHT_LANE_LEFT_M, m.y + BOLT_DROP_M));
  }
```

**Blink from its edge** (`917-928`):
```typescript
    const blink = phase === "blink";
    if (blink && !this.wasSpinnerBlink) this.spinnerBlinkStart = this.lampStep;
    this.wasSpinnerBlink = blink;
    ...
      const t = (this.lampStep - this.spinnerBlinkStart) % LAMP_BLINK_PERIOD_STEPS;
      if (t < LAMP_BLINK_PERIOD_STEPS / 2) target[LAMP_SPINNER] = 1;
```
For goals the edge is "another goal than in the last step", not only off to on: a catch in the grace goes from one goal to the next. One field with the goal shown last is enough, because only one goal blinks at a time.

**Sweep:** the chase (`783-789`) gives the order and the step from a start; the award hold (`856-878`) gives the start from a counter that went up. The new part is that it only adds light, so write it after all other targets as the larger of the two values, and before the fade loop (`810`).

**Reading the missions:** a `Pick<>` type beside `LampTargets` (`109-118`) and an optional last constructor parameter, snapshot of the counters in the constructor (`764-771`).

**Reduced motion:** nothing in this file knows it today, because `drawLamps` handles it for the swell (`table-renderer.ts:730`). The sweep needs it on the step path. In `main.ts` the flag is declared at `380`, after the tracker (`220`), and changes at run time. So a setter or an argument of `update()`, never a constructor value.

---

### `palette.ts`, `effects.ts`, `table-renderer.ts` (UI-08, UI-09)

**Palette** (`139-142`): one doc line that gives the one meaning of the color. Add the names to the list `NEW` in `palette.test.ts:15-28` ("a value no other palette constant has"), and the lit ones to `LIT` (`31`).

**UI-08:** the start radius is `effects.ts:129`, the ring grows to twice that by itself. The color is set once for ring and sparks (`table-renderer.ts:1216-1218`), so split it as the two lines above it do:
```typescript
    ctx.strokeStyle = SAUCER_LIT;
    this.drawRings(particles, a, RING_SAUCER);
    this.drawSparks(particles, a, SPARK_SAUCER);
```
Tests that name the old values: `particles.test.ts:548-556`, `table-renderer.test.ts:2457-2473`.

**UI-09** (`872-882`):
```typescript
    const edge = spinning * (1 - lit);
    if (!(lit > FLASH_EPS) && !(edge > FLASH_EPS)) return;
    this.tracePlate(at, half);
    ctx.lineWidth = PLATE_OUTLINE_M;
```
Today one path serves both strokes. The outer line needs a path of its own, and the teal one must be traced again after it. `tracePlate(at, half)` (`892-906`) has a fixed width, so it gets a second number with a default. `table-renderer.test.ts:1514-1536` pins the old rule and changes on purpose; `1462-1489` must stay green.

---

### `src/render/view-transform.ts` (layout choice, D-20, D-30)

**Analog:** the two pure functions at the end (`165-180`): numbers in, a number or boolean out, and a comment on what NaN does.
```typescript
export function sideHudClears(view: ViewTransform, viewportW: number, panelRight: number): boolean {
  return (viewportW - view.cssW) / 2 >= panelRight + HUD_SIDE_GAP_CSS;
}
```
The choice becomes one more function here that uses `computeView()` for the bar and for the column. But the bar's height is known only after `data-hud="bar"` was set and measured. Two calls solve that and keep two layout reads: first "side or not" from the rectangle, then "bar or column" from the bar's height.

**`computeView()` keeps 4% free** (`VIEW_FILL`, `48`, `150`). The UI contract passes `w / VIEW_FILL` for the column. A width of 0 or less becomes 1 inside (`121-123`), so test for it before the call.

**Tests** (`view-transform.test.ts:109-155`): `layoutAt()` with the panel's edge as a number of its own, then the grid over all window sizes in which nothing may overlap. Extend the grid by the column and the panel's bottom. `PANEL_RIGHT = 284` and `BAR_H = 102` are old measurements.

---

### `src/app/cue-queue.ts` and `src/audio/recipes.ts`

**A new kind has four places:** the union (`31-59`), the list `CUE_KINDS` with its number in the comment (`61-91`), the row in `RECIPES` (a `Record`, so `tsc` finds a missing one) and the tests.

**Recipe rows to copy:**

| Cue | Copy |
|---|---|
| `missionDone`, `rankUp` | `highScore` (`584-597`): `layers: [brassNote(587, 0), brassNote(740, 0.12), ...]`, `priority: "high"`, `cap: 1`. See trap 15 |
| `missionStart`, `missionFail` | `skillShot` (`534-555`) or `gameOver` (`479-491`): `note("triangle", freq, offset, envelope, gainDb)`, plus a sweeping sine as in `saucerWarn` (`815-834`) |
| `missionTick` | `bonusTick` (`599-608`), with `cap: 1` |

Envelopes are named constants with a comment on their length (`109-131`). The comment on a row says what it sounds like and why. The signatures compared by `recipes.test.ts:124-137` hold wave, pitch and filter, but not offsets, envelopes or level: two cues that differ only in those count as equal.

**No other headline sound during a fanfare** (traps 1 to 3). `onOrbit` today:
```typescript
  onOrbit(elementId: number): void {
    this.cues.push("orbit", elementId, 1);
    if (this.fx) this.fx.onOrbit(elementId);
  }
```
Let both places ask the same question, for example a small exported function over the age of the last completion. The length of the quiet time is presentation and stays out of `tuning.ts`.

---

### `src/sandbox/presentation-observer.ts`

**Analog:** the drop bank (`327-347`): a `Pick<>` type (`116-126`), an optional last constructor parameter, a snapshot in the constructor (`203-206`), one method that compares and pushes, one that remembers. At most one award per step is already the form here:
```typescript
    if (targets.getClearCount() > this.prevClears) {
      this.cues.push("bankClear", NO_ELEMENT, 1);
      if (this.fx) this.fx.onBankClear();
    } else if (
      targets.getSweepCount() > this.prevSweeps || ...
    ) {
      this.cues.push("sweep", NO_ELEMENT, 1);
    }
```
- `rankUp` or `missionDone` is the same `if / else`.
- Counters that a new game sets back push nothing, because only "greater" counts (`271`).
- `missionTick` is a change of the shown second. Compare it with the last one and only for 5 to 1. Let the rules count ticks instead if the HUD's rounding would otherwise be written twice.
- The header lists every cue in the order of its push (`9-58`). Add the new ones there, and say where they stand among `skillShot` and the bank.
- The rank row's tick: `revealedRows()` (`373-378`), trap 5.

---

### `src/ui/hud.ts` and `index.html`

**A line of its own** (`320-322`, `327-340`): a pure text function per line, a cached copy of its inputs, a write only on change.
```typescript
export function bestText(state: GameState, best: number): string {
  return state === "game-over" && best > 0 ? `HIGH SCORE ${formatScore(best)}` : "";
}
```
```typescript
    if (first || state !== this.lastState || ball !== this.lastBall) {
      this.ball.textContent = ballText(state, ball);
    }
```
Compare the numbers and not the finished string, or a string is built per frame. `data-low` follows the hint's attribute (`412-417`) and `data-new` (`336-339`).

**Status codes** (`156-169`, `192-221`, `404-406`): a code and one number. For the start message and the rank the number is an index into a fixed list of texts, so `code !== lastCode || value !== lastValue` still says when to write. `WORST` in `hud-layout.test.ts:42-56` is a `Record`, so `tsc` asks for each new code; for an index take the longest text, not the largest number.

**Order:** a chain of `if / else` from the highest rank down (`370-403`), with the table in the comments at `148-155` and `342-347`. Freshness by age: `isFresh()` (`237-239`). `RANK UP` is fresh from 180 to 359 of the same completion age.

**Constructor:** seven positional parameters today, four of them optional (`272-280`). New sinks go to the end, in one object, because `game-e2e.test.ts:598` and `presentation.determinism.test.ts:365, 1005` build it by position.

**Bonus panel:** `BONUS_ROW_WORD` (`435-439`) is a `Record` over `BonusRowKind`. The rank row and TOTAL follow TOTAL's own path (`577-585`), not the row loop.

**Markup** (`index.html:426-444`): copy one row block per slot, `hidden data-revealed="false"`, ids `-3` to `-5`. Allowed elements are listed in `asset-free.test.ts:276-294`. No `aria-live` on the new lines: exactly two exist (`394`, `415`).

**CSS:** the bar block (`59-142`) explains in one comment what each row holds and why the height never changes. Keep that style. Line height and `min-height` together fix the height of an empty line (`93-100`). Font sizes only in px and at least 12 (`hud-layout.test.ts:325-338`). New colors as a variable in `:root` (`17-32`).

---

### `src/sandbox/main.ts` (composition root)

**Storage** (`157`, `527-533`): a second class over the same guarded getter.
```typescript
  const highScore = new HighScore(safeLocalStorage());
```
**Boot call and layout** (`305-322`). WR-01: the test takes any `applyView();` (`apply-view.test.ts:89`), also the one in `onDprChange` (`327`). The ready fix is in `06.4-REVIEW.md:56-69`:
```typescript
if (!/applyView\(\);\s*window\.addEventListener\("resize", applyView\)/.test(code)) out.push("no boot call");
```
with the mutation "boot call removed". Every other guard in that file has a mutation too (`117-167`); a third layout value needs one as well.

**UI-07:** `debug` is an exact compare (`273`). `hidden` in the markup, removed in the debug branch (`276-280`). `diagView` may go on writing.

**Order of a step** (`256-268`): `afterStep()`, `observer.observe()`, `lamps.update()`, the rest. `presentation.determinism.test.ts:388-396` repeats it by hand and has to follow, as do its sinks (`359-375`).

**Not covered by any replay:** what this file passes to `composeGame()` (`replay-targets.test.ts:41`). Do not pass `missionRules` here.

---

### `scripts/check.mjs` (runner)

One name per gate or probe that must report: list `soak` (`91-110`) for `mission-players/...`, list `test` (`151-178`) for `mission-shots` and the new replays. A name with `/` is a full label (`72-81`). A name in the wrong list fails with "no [activity] line from ...".

---

### Browser scripts

**`hud-widths.mjs` from `shots.mjs`** (219 lines, read whole). Take over:
- a copy of the commit or of the working tree in a temporary folder, with `node_modules` as a junction (`77-89`, `127-136`). Nothing is written into the repo but results;
- Vite's server and a collector on `127.0.0.1` with free ports (`92-113`, `143-162`), Chrome started with a profile of its own (`168-180`);
- the time limit and the `finally` block that stops only its own processes and removes the junction first (`181-217`);
- exit 1 with one line per problem (`218-219`).

New: it opens the real `index.html` in frames of the asked sizes, sets the states and measures with `getBoundingClientRect()`. The states can be written through `HudView` and `BonusView` with fake sources, imported in the page as `scenes.js` imports the renderer. A run that measured no page must fail, as "no scene was drawn" does (`191`).

`REPO` is four folders up from `look/` (`42`). ESLint covers `scripts/**/*.mjs` only and Prettier leaves `.planning/` alone, so nothing checks these files.

**Pictures and bench:** copy both files into this phase. Scenes that need a later name set `later: true` and import it inside `frame` (`scenes.js:4-6`). Lamps are given as numbers in `lit`. For D-38 add the goals to a copy of `TOGETHER`.

**`play-session.mjs`:** builds each commit in a temporary folder and serves it next to a start page. Its header (`1-29`) lists what stands at which address; `PARTS`, `APPROVED` and `REPO` (three folders up) are at the top.

---

## Shared Patterns

### Listeners record, `service()` writes, presentation reads
**Source:** `table-targets.ts:66-69`, `compose-game.ts:269-281`. **Applies to:** missions, ranks, HUD, lamps, observer.
The engine gets no world. It awards through the gate and answers through getters.

### Optional collaborator with a safe default
**Source:** `HudTargets`, `ObserverTargets`, `LampTargets`, `NO_TARGET_FEEDBACK` (`table-targets.ts:122-126`). **Applies to:** everything that reads the missions.
A `Pick<Missions, ...>`, an optional last parameter, `null` or a frozen object as the default. With `missionRules: false` no goal blinks and no cue sounds.

### Edges from counters
**Source:** `presentation-observer.ts:342-347`, `lamps.ts:735-751`. **Applies to:** cues, sweep.
Counters only go up, readers keep the last value, taken once in the constructor. No callbacks and no events.

### Guarded storage
**Source:** `high-score.ts:60-94`, `main.ts:527-533`. **Applies to:** best rank.
Three guards: the getter of `window.localStorage`, the read, the write. Silent each time.

### A run that did nothing fails
**Source:** `activity.ts:69-92`, `requireEveryPart()`, `requireActivity()` (`replay-scenarios.ts:81-84`). **Applies to:** every new probe, gate and replay.

### Comments
Header block per module with plan, decision and what is not covered; numbers in a comment say where they were measured. No history of the change, no plan text.

---

## Closed lists

Beside the table "Tests with closed lists" in `10-RESEARCH.md`, which was checked and holds:

| Test | What it pins |
|---|---|
| `table-renderer.test.ts:2892-2896` | no new lamp on the table of v1.1 (trap 10) |
| `save-post.test.ts:277-289` | no lens nearer to the cup than its largest glow; the place above it is free from y 3.87 to 4.33 (trap 11) |
| `table-renderer.test.ts:1514-1536` | the copper outline gives way to the teal one (UI-09 changes it) |
| `table-renderer.test.ts:2457-2473`, `particles.test.ts:548-556` | size and color of the catch ring (UI-08) |
| `palette.test.ts:15-31` | each new color once, contrast of the lit ones |
| `game-session.test.ts:2321-2360` | the calls of a whole game, in order |
| `bonus.test.ts:129-143, 153-170` | targets, spins and orbits "never count"; arrays of length 3 |
| `compose-game.test.ts:49-54` | the methods that are watched |
| `full-table-game.test.ts:33, 75-80` | `SEED_WITHOUT_CLEAR` and its exact message |

---

## No Analog Found

| Mechanism | In | Why, and what to use |
|---|---|---|
| Queue of missions that moves a failed one to the back and fills again | `missions.ts` | No queue in the rules. A fixed array of indices moved in place, as `BallLedger.remove()` does (`ball-ledger.ts:67-76`) |
| Clock that stops on an input and has a hidden grace | `missions.ts` | `Spinner.step(litStandsStill)` stops one countdown (`spinner.ts:74-76`); two parts in a row are new. Research, "Step order" |
| A player that traps the ball and aims at the lit shot | `mission-players.ts` | Every bot so far takes what comes. Method and flip times: Research, "How it was measured" and "Every shot can be made" |
| Column layout beside the table | `index.html`, `view-transform.ts` | Only side and bar exist. `10-UI-SPEC.md`, "Column" |
| Measuring text in the real page | `hud-widths.mjs` | Tests run in Node and cannot measure. Only the frame around it has an analog |

---

## Metadata

**Analog search scope:** `src/{game,harness,render,app,audio,sandbox,ui}`, `scripts`, `index.html`, `.planning/phases/09-new-targets`
**Files read:** about 60, whole or in the parts that matter
**Not run:** no test, no build, no recorder. Trap 11 is computed from the UI contract's numbers; traps 10 and 12 are read from the tests, not tried.
**Pattern extraction date:** 2026-12-25
