# Phase 11: Lock, Multiball & Jackpot - Pattern Map

**Mapped:** 2026-12-26, on `e578f88` (all line numbers belong to this commit)
**Files analyzed:** 48 (11 new, 37 modified; test files that only grow are grouped)
**Analogs found:** 48 / 48. Seven parts inside them have no analog, see "No Analog Found"

Where `11-RESEARCH.md` still describes the old lock rule (full bank, or D-06), `11-CONTEXT.md` wins: the first lock lights with the second fallen target of the game (D-01), later ones with the second cleared bank, and TARG-02 and the bank stay as shipped. RESEARCH "Pattern 5" ends with "D-06 is behind it": that sentence is void.

**Tags.** Unmarked statements were read in the code. **[inference]** marks a conclusion of this map that no test has shown.

## File Classification

### New files

| New File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `src/game/multiball.ts` | service (pure rule module) | event-driven | `src/game/missions.ts`; the save window from `src/game/ball-save.ts` | exact |
| `src/game/multiball.test.ts` | test (unit) | event-driven | `src/game/missions.test.ts` | exact |
| `src/game/multiball.table.test.ts` | test (state table, composed game) | event-driven | `src/game/missions.table.test.ts`, `src/game/saucer.table.test.ts` | exact |
| `src/harness/two-balls.ts` | utility (soak and watchdog) | batch | `src/harness/reactive-table-soak-gate.ts`, `src/harness/reactive-world.ts`, `runCase` in `src/harness/soak.ts` | role-match |
| `src/harness/two-balls*.gate.test.ts` | test (gate) | batch | `src/harness/reactive-table-soak.gate.test.ts` (4 lines) | exact |
| `src/harness/multiball-game.ts` | utility (scripted game to record) | batch | `src/harness/full-table-game.ts` | exact |
| `src/harness/multiball-game.test.ts` | test | batch | `src/harness/full-table-game.test.ts` | exact |
| `src/harness/replay-multiball.test.ts` (name open) | test (closed set) | file-I/O | `src/harness/replay-missions.test.ts` | exact |
| `src/harness/recordings/<new set>/*` | recorded data | file-I/O | `recordings/v1.1-missions/`, written only by `replays.record.ts` after the user's approval | exact |
| Listener for `ballClack` (own file, or a part of `CueFeedback`) | utility (bus listener) | event-driven | `src/render/contact-flash.ts` | role-match |
| Phase 11 look scripts and scenes | utility (browser script) | batch | `.planning/phases/10-missions-ranks/look/{shots.mjs,scenes.js,hud-widths.mjs}` | exact |

### Modified files

| Modified File | Role | Data Flow | Pattern to follow | Match |
|---|---|---|---|---|
| `src/game/tuning.ts` | config | - | Its own missions block, 492-535 | exact |
| `src/game/missions.ts` | service | event-driven | `saucerUse()` 96-99, `onSwitch()` 202-213, `getHoldSteps()` 327-329 | exact |
| `src/game/ranks.ts` | service | event-driven | `onJackpot()` 127-131 exists; only its comment ("Nothing calls this before Phase 11") changes | exact |
| `src/game/saucer.ts` | service | event-driven | `extendHold()` 81-84, `tick()` 87-99 | exact |
| `src/game/table-targets.ts` | service | event-driven | `serviceSaucer()` 464-487, `followLaunch()` 382-395, `HoldRules` 130-138 | exact |
| `src/game/orbits.ts` | service | event-driven | Fixed places of `BallLedger` | role-match |
| `src/game/drop-bank.ts` | service | event-driven | `extendChain()` 134-148, plus the places of `BallLedger` | role-match |
| `src/game/spinner.ts` | service | transform | `cross()` 60-68, returns a boolean from now on | exact |
| `src/game/reactive-elements.ts` | service | event-driven | `pendingBall` and `armedAtStep` 266-281, 401-410, 444-446, 500-515 | exact |
| `src/game/ball-ledger.ts` | store | CRUD | Itself; likely only a lookup for "upper resting ball" | exact |
| `src/game/game-session.ts` | service (FSM) | event-driven | `service()` 533-549, `feedBall()` 1264-1267, `ballSearch()` 799-834 | exact |
| `src/control/plunger-controller.ts` | controller | event-driven | `onReleaseEdge()` 122-138 | exact |
| `src/physics/planck-world.ts`, `types.ts` | service (engine adapter) | transform | `holdBall()`/`releaseBall()` 920-956 | exact |
| `src/table/spec.ts` | config | - | `V11_TABLE_SPEC` 597-603, `TABLE_SPEC` 840-844 | exact |
| `src/harness/compose-game.ts` | provider (composition root) | event-driven | `missionRules` 73-81, 214-217; `targetsThenMissions()` 175-207 | exact |
| `src/render/interpolate.ts` | utility | transform | `interpolateBalls()` 44-68 | exact |
| `src/render/lamps.ts` | component | event-driven | `goalShape()` 747-767, `addSweep()` 1155-1170, `updateSpinner()` 1126-1137 | exact |
| `src/render/table-renderer.ts` | component | transform | `bakeLampLens()` 658-680, `drawLamps()` 748, `drawParticles()` 1261-1292 | exact |
| `src/render/palette.ts` | config | - | `GOAL_LIT` 148-149 | exact |
| `src/render/particles.ts` | store | transform | `RING_SAUCER`/`SPARK_SAUCER` 74-76, 275-281 | exact |
| `src/render/effects.ts` | service | event-driven | `onSaucerCatch()` 366-371, `burstFrom()` 290-307 | exact |
| `src/render/moving-parts.ts` | component | transform | `updateCupBall()` 138-146 (P10, only if cheap) | exact |
| `src/app/cue-queue.ts` | utility | event-driven | `CUE_KINDS`, `fanfareRings()` 149-153, `withdraw()` 268-280, `ObserverFx` 204-220 | exact |
| `src/audio/recipes.ts` | config | - | `brassNote()` 182-199, `missionDone`, `rankUp` 948-984 | exact |
| `src/sandbox/presentation-observer.ts` | service | event-driven | `observeMissions()` 413-430, drain block 328-349 | exact |
| `src/ui/hud.ts` | component | request-response | `StatusCode` 187-224, chain 521-567, `updateMissions()` 599-637 | exact |
| `index.html` | config (markup, CSS) | - | `.hud-mission-time[data-low="true"]` 278-281 | exact |
| `src/sandbox/main.ts` | provider | event-driven | Wiring of `missions` 184-235, 369-386 | exact |
| `src/harness/replay-record.ts`, `replay-scenarios.ts`, `replays.record.ts` | config, utility | file-I/O | `v1.1-missions` entry 111-117, `missionGame` 889-904, `SCENARIOS` 209 | exact |
| `src/harness/scripted-game.ts`, `full-table-game.ts` | utility | batch | Their `missionRules` parameter; `checkLedger()` 204-217 / 385-398 | exact |
| `src/harness/mission-players.ts`, `mission-scores.ts` | utility | batch | `REFERENCE` 92-110; `getBalls()[0]` at 227, 243 | exact |
| `scripts/check.mjs` | config | - | `activity` lists 91-137, 178-208 | exact |

---

## Pattern Assignments

### `src/game/multiball.ts` (pure rule module, event-driven)

**Analog:** `src/game/missions.ts` (whole file, 391 lines). Copy its shape: a header that states the rules and the order of a step, `implements SessionTargets`, a gate slice in the constructor, one `tick()`, counters that only go up, ages in step ends.

**Imports and constructor** (45-60, 101-103, 143-146):
```ts
import type { SessionTargets } from "./game-session";
import type { Ranks } from "./ranks";
import type { RulesGate, SwitchKind } from "./reactive-elements";

export class Missions implements SessionTargets {
  private readonly gate: Pick<RulesGate, "award">;
  private readonly ranks: Ranks;
  constructor(gate: Pick<RulesGate, "award">, ranks: Ranks) {
    this.gate = gate;
    this.ranks = ranks;
  }
```

**Each field names its lifetime** (105-141). For this phase: progress, lit lock and number of locks live for a game; phase, save, jackpot and last chance for a turn; counters as long as the page.
```ts
  /** Lives for a ball: whether a mission runs. It is the one at the head of the queue. */
  private running = false;
  /** Lives for a game, but not past a tilt: step ends since the latest completion, or -1. */
  private completionAge = -1;
  /** Live as long as the page. */
  private starts = 0;
```

**Clock with a condition** (152-162): ages always go on, the countdown only when told. The last chance needs the same split, because it stands still during a hold (D-23).
```ts
  tick(clockRuns: boolean): void {
    if (this.startAge >= 0) this.startAge++;
    ...
    if (!clockRuns || !this.running) return;
    this.countdown--;
    if (this.countdown > 0) return;
```

**Endings** (182-196): `onBallLost()`, `onTilt()` and `onGameOver()` each clear only what their lifetime says. Differs here: a tilt must leave progress and a lit, unused lock alone (D-27).

**Save window.** Analog `src/game/ball-save.ts` 66-77 and 95-99. The starting call does not count down, so a window of N steps saves on exactly N updates. That gives the limits asked for: saved at 1439, lost at 1440, lamp dark from 1200 (`steps` 1200 plus a hidden grace of 240, D-12, D-13). Unlike `consume()` (88-92), a multiball save must not disarm.
```ts
  lampPhase(): SaveLampPhase {
    if (!this.armed) return "off";
    if (!this.started || this.remaining > BALL_SAVE_BLINK_STEPS) return "steady";
    return "blink";
  }
```

**How it hears of a target and a clear.** `TableTargets.serviceBank()` (420-426) calls `bank.drop()` first and the hook `onSwitch("target", ...)` last, once per fallen target. So in `onSwitch("target")` the count of clears is already up to date, and no new hook is needed: count the call for the first lock, compare `getClearCount()` for later ones. **[inference]** The compared value has to be remembered in every phase, also in multiball and with a lit lock, or a clear that counts for nothing (D-03, D-04) is counted afterwards.

---

### `src/game/missions.ts` (modified)

**One decision at the saucer** (90-99, 209-212). Today:
```ts
export type SaucerUse = "lock" | "mission" | "plain";
export function saucerUse(lockLit: boolean, missionReady: boolean): SaucerUse {
  if (lockLit) return "lock";
  return missionReady ? "mission" : "plain";
}
    // Nothing lights the lock before Phase 11.
    if (saucerUse(false, !this.running || this.isInGrace()) !== "mission") return;
```
Extend this function (locked by a lit lock, jackpot, mission, plain; never "mission" during multiball, D-07). Do not add a second place that decides. `missions.test.ts` 86-99 tests it.

**Hold length** (327-329): `startAge === 0` means "this catch started one". The lock's open hold needs an answer of its own (R14).

**Timer at the lock** (D-26): `countdown` holds clock and grace in one number (219, 295, 305), so RESEARCH's `freezeForLock()` with `Math.max` is one line. The clock then stands through a further condition at `missions.tick(...)`, `compose-game.ts` 353.

**Ranks.** `composeGame()` builds `new Ranks(...)` inside the call of `new Missions(...)` (279). Take it out into a constant, so that `Multiball` calls `onJackpot()` on the same object. `Missions.onGameStart()` (174) is the one that resets it; do not reset it twice.

---

### `src/game/saucer.ts` (modified)

**Analog:** `extendHold()` and `tick()` in the same file (36-39, 81-99).
```ts
  extendHold(steps: number): void {
    if (!this.isHolding()) return;
    this.holdLeft = checkedHold(steps, this.warnSteps);
  }
  tick(): SaucerEvent {
    if (!this.isHolding()) return "none";
    this.holdLeft--;
    if (this.holdLeft === 0) { ... return "eject"; }
    if (this.holdLeft !== this.warnSteps) return "none";
    this.warns++;
    return "warn";
  }
```
- `holdOpen()`: `tick()` returns `"none"` without counting. `getHoldLeft()` must stay above `SAUCER_WARN_STEPS`, because `LampTracker.updateWarning()` (`lamps.ts` 1038-1043) reads it.
- `releaseSoon()`: **[inference]** both callers, the tilt and the start of multiball, come from `beforeStep()`, and `saucer.tick()` runs in `afterStep()` of the same step. With `holdLeft = warnSteps + 1` that tick itself reports `"warn"` on the step of the event and ejects 60 steps later, on the existing path. Prove it with a test on exact steps.
- Only an open hold may be cut short by a tilt. A normal hold after a tilt has to run on as today, or `tiltsWithHeldBall` in the closed sets changes.

---

### `src/game/table-targets.ts` (modified)

**Catch** (470-484). Order: world, list of balls, points, hook, then the length of the hold:
```ts
      this.saucer.catch(b.id);
      this.world.holdBall(b.id, cup.center.x, cup.center.y);
      this.orbits.reset();
      this.hooks.onHold(b.id);
      if (!this.gate.isLive()) continue;
      this.gate.award(SAUCER_POINTS);
      this.hooks.onSwitch("saucer", cup.id, false);
      const steps = this.holds.getHoldSteps();
      if (steps !== SAUCER_HOLD_STEPS) this.saucer.extendHold(steps);
```
The open hold belongs behind `getHoldSteps()`. `HoldRules` (130-138) is the slice through which `composeGame()` answers for the game; add there, not a reference to `Multiball`. An occupied cup already catches nothing: `Saucer.canCatch()` asks `isHolding()`.

**Per ball** (D-31):

| Place | Today | Becomes |
|---|---|---|
| 281-286 `onEvent` | `orbits.onBat()`, `bank.newShot()` | with `e.ballId` |
| 289-299 `recordHit` | `target.shot = this.bank.getShot()` | also keeps `e.ballId` in the `TargetRule` |
| 366-367 `onSwitch` | `orbits.onKick()` | for the ball of the switch |
| 382-395 `followLaunch` | one `launching` | one per ball |
| 476 | `orbits.reset()` on a catch | for the caught ball |
| 514, 546-552 `passOrbit(id)` | no ball | `passOrbit(id, b.id)` |
| 525 | `this.launching ? "kept" : "paid"` | by the launch of `b.id`, and only when `cross()` returned true (R2-IN-01) |
| 670 `isOrbitLit()` | the one flag | any ball has it |

`onServe()` (316-326) and `onReServe()` (334-336) keep their one-ball meaning. The extra ball calls neither (R7).

---

### `src/game/orbits.ts`, `drop-bank.ts`, `reactive-elements.ts` (per-ball state)

**Analog for per-ball places without allocation:** `BallLedger` 39-49, 124-127 (`BallPaths` keeps 4 places too):
```ts
  private readonly ids: BallId[] = new Array<BallId>(LEDGER_PLACES).fill(NO_BALL);
  private readonly roles: BallRole[] = new Array<BallRole>(LEDGER_PLACES).fill("inPlay");
  private placeOf(id: BallId): number {
    for (let i = 0; i < this.count; i++) if (this.ids[i] === id) return i;
    return -1;
  }
```
Arrays built once, index loops, no `Map` or `Set` per step. State of a ball that left the table has to go with it: ids rise and are never used again, so places would run out.

**`reactive-elements.ts`, kicks** (401-410, 500-519):
```ts
      if (!k || k.pendingBall < 0) continue;
      this.kick(k);
      k.pendingBall = -1;
  ...
    if (this.step < k.armedAtStep) return;
  ...
    k.armedAtStep = this.step + KICKER_REARM_STEPS;
    k.pendingBall = e.ballId;
```
Same change for the sensors (444-446). The post keeps `onPost()` (477-484): it stays down because the lock ends the save, and `trySave()` (`game-session.ts` 922-925) then returns false by itself.

**`RuleHooks.onSwitch` gets the ball id** (134). RESEARCH R3 says `tsc` then names every wrapper. That holds only if the new parameter is required where the call arrives: TypeScript accepts a function with fewer parameters, so `onSwitch: (kind) => targets.onSwitch(kind)` still compiles as a hook, and `GameSession.onSwitch(kind, elementId, bank = false)` (884) has a default already. Wrappers that pass calls on:
- tests: `missions.table.test.ts` 93, `compose-game.test.ts` 478, 635, 692, `skill-shot-e2e.test.ts` 140, 385, 459, `game-e2e.test.ts` 1557, `orbit-shots.test.ts` 94, 250, `mission-shots.test.ts` 100, `drain-bot.test.ts` 75, `drop-bank.table.test.ts` 140, 333
- harness: `saucer-bot.ts` 144, `drain-bot.ts` 172, `compose-game.ts` 201

A wrapper that drops the id would silently take the per-ball rule away. About 50 direct calls such as `session.onSwitch("saucer", 750)` exist in tests, so weigh a required parameter against editing them. A paid turn of the spinner has no ball of its own (`paySpin`, 555-560): name a fixed "no ball" value for it.

**`drop-bank.ts` chain** (134-148): line 136 (`shot < this.chainShot`) is the reason for a chain per ball (R5).

---

### `src/game/game-session.ts` (modified)

**Drains and end of turn** (539-548). Keep the ascending loop; the queue joins the two conditions:
```ts
    if (this.ledger.size === 0) return; // game over: no turn to end
    for (let id = this.ledger.takeDrain(); id !== NO_BALL; id = this.ledger.takeDrain()) {
      this.drainCount++;
      this.dropBall(id);
      if (this.state === "playing" && (this.save.canSave() || this.isGraceFor(id))) {
        this.backstop(id);
      }
    }
    if (this.searchGaveUp) this.removeGivenUp();
    if (this.ledger.size === 0) this.endTurn();
```
**[inference]** The early return on line 539 has to ask for the queue too. When both balls drain on one step inside the save, the ledger is empty at the start of a later step while balls are still owed.

**Feed path of its own** (1260-1267). `feedBall()` is already free of resets:
```ts
  private feedBall(): void {
    this.restSteps = 0;
    this.ledger.add(this.world.addBall(this.spawn), "plunger");
  }
```
Never go through `serveBall()` (1233-1245) or `reServe()` (1254-1258): they reset counters, arm or disarm the skill shot, and tell the targets. The one-ball save keeps `backstop()` and `reServe()` untouched.

**"Left the chute"** (766): `b.x + BALL_RADIUS_M < CHUTE_X` gives the role `inPlay`. This is the start of multiball (D-11). For "the chute is free", ask the balls of the ledger and not `world.getBalls()`: the `nudge` replay adds a ball that is not in the ledger (RESEARCH, Pitfall 5; its own code example loops over the world).

**Which ball the plunger launches** (1139-1144): `activeBallId` takes the oldest ball with role `plunger`. Needed: the upper one of two (S9), and never a ball that starts by itself, or a key release would launch it at another strength than D-15 asks.

**Ball search** (799-834): one `stillSteps` and one `searchKicks` for all balls. Per ball after RESEARCH, question 4. `removeGivenUp()` (562-579) shows how to walk the ledger while removing: `i++` only when nothing was removed. It records place and count for the ring and the soft tone, so the ball on the plunger after a tilt should leave through it.

**Mission clock** (1168-1174): D-25's further condition.

**Listener for the session.** `attachTargets()` takes one object once (477-480); `Multiball` goes into the chain in `composeGame()`.

---

### `src/control/plunger-controller.ts` (modified)

**Analog:** `onReleaseEdge()` (126-136):
```ts
    const ball = this.restingBallInZone(ballId);
    if (ball) {
      // Blend between two impulses, not two speeds: ...
      const m = ballMass(ball.radius);
      const min = PLUNGER_MIN_SPEED * m;
      const max = PLUNGER_MAX_SPEED * m;
      const mag = min + (max - min) * this.getCharge();
      this.world.applyImpulse(ballId, PLUNGER_AXIS.x * mag, PLUNGER_AXIS.y * mag);
    }
    this.reset();
```
`launchFull(ballId)` shares the formula with charge 1. It must not call `reset()`, touch `phase`, or raise `releaseCount`: the player's own pull goes on. It needs its own counter for the sound (P4). Keep the blend of two impulses to the letter; blended speeds round differently.

---

### `src/physics/planck-world.ts`, `types.ts`, `hold-release.test.ts` (D-30)

`holdBall()` stays (920-939). `releaseBall()` asks `body.isActive()` today:
```ts
      if (body.isActive()) return; // nobody holds it
      body.setActive(true);
      body.setLinearVelocity(Vec2(vx, vy));
      body.setAwake(true);
```
This check has to ask the new set of held ids, or a solid held ball is never released. Take `refreshHeld()` from RESEARCH, question 2, and call it at the end of `holdBall()`, `addBall()` (682-718) and `removeBall()` (720-742). `removeBall()` returns from inside its loop and must also forget the id. The guards against non-finite numbers stay the first line of each function. Text to change: `types.ts` 211-216 ("other balls pass through it"). Test to change on purpose: `hold-release.test.ts` 43-68; its helper `fall(held)` is the pattern for the control, and 70 ff. shows "a ball that is not held is pushed away".

---

### `src/harness/compose-game.ts` (the switch, D-33)

**Analog:** `missionRules` in the same file.
```ts
  const missionRules =
    targetRules &&
    (options.missionRules ?? true) &&
    world.getElements().some((el) => el.kind === "saucer");
```
Do the same for `lockRules`: an option with a doc comment that says what "off" means (73-81), a resolved value on `ComposedGame` (112-113), off without `missionRules`. The object is always built and stays idle when off, as `missions` does (110-111, 276-279).

**The chain** (175-207): one frozen listener that passes each call on in a fixed order. Targets, then multiball, then missions, because multiball decides whether a catch is a mission's. The multiplier stays that of the missions.

**Step hooks** (352-353, 363-368):
```ts
      session.tick();
      if (missionRules) missions.tick(session.isMissionClockRunning());
    ...
      router.dispatch();
      reactive.service();
      if (targetRules) targets.service();
      session.service();
```
Multiball's tick goes between the two lines of `beforeStep`, the launch by itself right behind it. The launch must come after `plunger.applyEdges()` (332-338). The comments "at most one ball ever exists" (165-166) and the header of `afterStep` need an update.

---

### `src/table/spec.ts`, `replay-record.ts`, `replay-scenarios.ts` (D-34, then D-35)

**Freeze as `V11_TABLE_SPEC` was** (597-603: "Never edited ... A new part goes into TARGET_ELEMENTS, never in here"). Today's list (840-844):
```ts
export const TABLE_SPEC: TableSpec = [
  ...V11_TABLE_SPEC.filter((el) => el.kind !== "flipper"),
  ...TARGET_ELEMENTS,
  ...V11_TABLE_SPEC.filter((el) => el.kind === "flipper"),
];
```
Order matters: the world makes its fixtures in it. Use `V11_FULL_TABLE_SPEC` in `replay-record.ts` 100 and 115 and in `replay-scenarios.ts` 870 and 894. `replay-record.test.ts` 285 and 301 use `toBe(TABLE_SPEC)`, an identity check, and change with it.

**Off in every closed scenario:** `replay-scenarios.ts` 156, 236, 871, 895. `mission-game` plays with `missionRules` true, so it is the one that needs `lockRules: false` by name. Pattern for the check: `expectMissionsOff()` in `replay-scenarios.test.ts` 72-83 asks for the option itself and for silence of `tick` and `onSwitch`.

**New set:** entry like 111-117 with `closed: false`, scenario like 889-904 in a list of its own, that list added to `SCENARIOS` in `replays.record.ts` 209 and to `replay-record.test.ts` 360. `replay-record.test.ts` 306-313 says "none is open" and changes twice. Closed with the commit that stores it.

---

### `src/harness/multiball-game.ts` and its test

**Analog:** `src/harness/full-table-game.ts`.
- **Parts list and refusal** (104-118, 451-459): `requireEveryPart()` throws `no ${missing.join(", ")}, so the game proves nothing`. Parts here: a lock, a ball-to-ball hit, a jackpot.
- **State columns** (128-137): `MISSION_STATE` as name to getter. The recording has to show what the engine does on each step, not only counts. Rows need both balls, which `getBalls()[0]` (408, 424) does not give. Write them in id order: after a removal `getBalls()` has another order (`removeBall()` swaps the last one in).
- **Closed lists:** never extend `V11_TARGETS_PARTS`, `V11_MISSIONS_PARTS`, `FIXED_COLUMNS` or `MISSION_STATE`.
- **Test:** `full-table-game.test.ts` 70-106: every part at 60 Hz, equal at 120 and 144 Hz, and control seeds that lack a part and are named in the message.

### `src/harness/two-balls.ts` and gate files

**Analog:** `reactive-table-soak-gate.ts` 58-137. The gate file is only:
```ts
import { reactiveTableSoakGate } from "./reactive-table-soak-gate";
reactiveTableSoakGate("reactive-table-soak");
```
- Floor of 600 simulated seconds, `failures` equal to `[]`, then `reportActivity(name, counts, required, setup)` (`activity.ts` 72-92). It throws when a required count is 0; ball-to-ball hits belong there.
- Each label goes into `scripts/check.mjs` 91-137 (gates) or 178-208 (unit), or a silent gate is not noticed.
- Checks per ball and step: `soak.ts` 850-912 (`sweptEscaped`, `circleSweptEscaped`, `flipperSweptTunnel`) with a `prev` per ball. `standing` (819-821) is copied once per step, before `world.step()`.
- Failing control with CCD off: `ReactiveSoakWorld({ bullet: false })`, `reactive-world.ts` 155-165.
- Leave `soak.ts` and its closed `soak-cases` alone.

**Ledger check:** `full-table-game.ts` 385-398 and `scripted-game.ts` 204-217 have `expected = ... ? 0 : 1`. With the rules on: balls in the world equal balls in the ledger, and none in `bonus` or `game-over`. While owed balls wait, 0 is possible for a moment.

### `src/harness/mission-players.ts`, `mission-scores.ts`

`playMissionGame()` calls `composeGame(world, { isHeld })` (120), so new rules are on by default. The gate of the players then fails until `REFERENCE` (100-110) is measured again; its comment (97-98) says how, and "Never move a number here by hand to let a gate pass". The player looks at `world.getBalls()[0]` (227, 243): it needs any ball about to reach a bat, and the id of the ball it traps. With one ball its games must stay the same.

---

### `src/game/multiball.table.test.ts` and `multiball.test.ts`

**Rig:** `missions.table.test.ts` 85-171. `TableWithHits` and `madeUpHit()` (`table-with-hits.ts`) for certain hits on certain steps:
```ts
  const drain = (): void => {
    world.hits.push(madeUpHit("drain", 600, undefined, session.activeBallId));
  };
  const until = (done: () => boolean, cap: number, what: string, each = step): void => { ... };
```
- Give `drain()` the id of the ball. "The ball" of this rig is `session.activeBallId`.
- `madeUpHit("target", id)` and `madeUpHit("flipper", 0)` come from ball 999 by default. **[inference]** With per-ball state a bat touch of 999 lights no orbit for the game's ball and starts no new shot for it, so tests that rely on the default may need the real id.
- `visit()` (164-171) adds a second ball that is not in the ledger. It turns the held ball solid from now on.
- Times are written out as numbers (39-51), so that a changed value of `tuning.ts` shows.
- Controls that break one rule and get the wrong result are part of the file (header, 34-35).
- Unit rig: `missions.test.ts` 31-84 (`makeRig`, `makeGame`), with a list of all `SwitchKind`s that `tsc` keeps complete (16-25).

---

### `src/render/interpolate.ts` (P1)

Lines 58-59 pair by place:
```ts
    const pv = prev[i];
    const p = pv && pv.id === c.id ? pv : c;
```
Replace by a nested loop over `prev` for the id, no `Map`. A ball without an earlier state is still copied as it is.

### `src/render/lamps.ts`, `palette.ts`, `table-renderer.ts`

**Index and count** (157-164): three new constants, `LAMP_COUNT = 22`.
**A lamp that is not there when dark, and is baked** (747-767):
```ts
    style: "stroke", ... closed: true, lineWidth: GOAL_LINE_M,
    baked: true,
    elementDrawn: false,
    lit: GOAL_LIT,          // no `unlit`: a dark lamp is not drawn at all
    haloRadius: GOAL_HALO_M,
```
Placed from the resolved cup, none without a saucer (`goalShapes()` 773-795, `y - GOAL_SAUCER_RISE_M`). Appended at the end of `buildLampShapes()` (843-845).

**Baked rings, first task of the presentation** (saving of the UI contract): set `baked: true` in `ringShape()` (691-709) and `saucerShape()` (721-740). `bakeLampLens()` (658-680) strokes any lens, and `drawLamps()` takes the picture when there is one (764-768). Halo, swell and hole are separate passes and stay.

**Limits of that way for the new shapes:** `bakeLampLens()` only strokes one path in one color and makes the picture `lineWidth / 2` larger than the points. Suns are filled pieces; rays have a white core and two wider strokes below (0.15 m, more than the ray's own 0.05). Both need a mark where a piece begins, and room for the widest stroke. `toLens()` in `save-post.test.ts` 315-322 joins all points and has to respect the mark. No hot-spot on either: today only closed strokes are left out (805).

**Lights over time:**
- Sunrise: `addSweep()` 1155-1170 (list of lamps, step per place, `target[...] = 1` only adds light; with reduced motion another form). `LAMP_SWEEP_ORDER` and `CHASE_ORDER` keep their lamps.
- Blink with its own origin: `updateSpinner()` 1126-1137, `wasSpinnerBlink` and `spinnerBlinkStart`. The arrows without a jackpot use `goalBlinkStart` while a mission's goal blinks.
- One goal: `goalOf()` 443-452 is the place for "one invitation at a time".
- Award hold of an arrow: `updateOrbits()` 1212-1216 ends it when any ball is held (P6).
- An event is seen by comparing a counter with the last value, snapshot at construction (959-963).

**Color:** `palette.ts` 148-149, one constant with a comment that says what it means. `DAWN_LIT` is the only new one.

### `src/render/particles.ts`, `effects.ts`

New kinds follow 74-76 (`RING_SAUCER = 17`, `SPARK_SAUCER = 18`). A spark kind also has to join the list in `tick()` (275-281), or it stands still. Drawing: one `strokeStyle` and one call per kind in `drawParticles()` (1276-1279). Emitter (`effects.ts` 366-377):
```ts
  onSaucerCatch(): void {
    const at = this.cupAt;
    if (!at) return;
    this.shake.addTrauma(TRAUMA_SAUCER);
    this.particles.emitRing(RING_SAUCER, at.x, at.y, SAUCER_CATCH_RING_M, RING_LIFE_S);
  }
```
The jackpot adds no shake of its own. `burstFrom()` has the sling's speed and life but a spread of 35 degrees; the contract asks for 20.

### `src/app/cue-queue.ts`, `src/audio/recipes.ts`

- A new cue: the `CueKind` union, `CUE_KINDS` and its comment ("All 33"), one entry in `RECIPES`, the lists `HIGH`/`LOW` and the numbers in `recipes.test.ts` 186-221 (33 to 41 kinds, 8 to 12 high voices).
- Fanfare recipe (`recipes.ts` 969-984):
```ts
  rankUp: {
    peak: 0.5,
    layers: [ brassNote(392, 0, MISSION_NOTE_ENV), ..., brassNote(1047, 0.48, RANK_RING_ENV, -3) ],
    maxSemitones: 0, jitterCents: 0, cap: 1, priority: "high", levelFromStrength: false,
  },
```
  Soft notes: `note(wave, freq, offset, envelope, gainDb)` 99-107. Two swells behind an opening low-pass: `humWave()` 202-214. The rise from jackpot to jackpot is `maxSemitones: 5` with `levelFromStrength: false`.
- Quiet time: `fanfareRings()` 149-153 reads one age, `getCompletionAge()`, through `FanfareClock`. A jackpot has to start it too, in the feedback (`onOrbit`, 366-369) and in the observer (268).
- `withdraw("orbit")` (268-280) takes a sound back that the rest of the step replaced: `jackpotLit` instead of `orbit`.

### Listener for `ballClack`

**Analog:** `contact-flash.ts` 28-45. Registers in the constructor, copies numbers out of the pooled event, never touches the world; `if (!(impulse >= LIMIT)) return;` also refuses NaN. Strength through `impulseStrength()` (`cue-queue.ts` 165-171). Pushes a cue only: no flash, no particles. The pause of 12 steps needs a step count of its own.

### `src/sandbox/presentation-observer.ts`

**Analog for a new source:** `observeMissions()` and `rememberMissions()` 413-430, the slice type `ObserverMissions` 142-150, the optional constructor argument, the snapshot at construction (242).

Places that change:
- 286-290: `launch` from the release counter only. A second counter with strength 1 (P4).
- 308-311: completion withdraws one `orbit`. All of the step from now on (P2). `rankUp` must not sound beside `jackpotUp`.
- 328-332: `drain`, flash 1 and shake for each drained ball. The table "When a ball drains" of the UI contract replaces it in multiball; the one-ball case stays.
- 339-349: `ballSave` per save, once per step in multiball.
- 372-374: `bankClear`, replaced by `lockLit` when that clear lit the lock.

### `src/ui/hud.ts`, `index.html`

Change these together (D-38): the comment at `StatusCode` (186-206), the union (207-224), `statusText()` (247-284), the comment at 488-492, the chain (521-567), and the test of the order in `hud.test.ts`. `WARNING` moves from 563-564 to right behind `newHighScore` (527-532).
```ts
    } else if (missions !== undefined && isFresh(doneAge)) {
      code = "missionDone";
      value = missions.getLastAward();
    } else if (missions?.wasPromoted() && isFresh(doneAge - STATUS_TRANSIENT_STEPS)) {
      code = "rankUp";
```
- Covered messages need no queue: each one is a function of its age (`isFresh()`, 368-370). The lock's text lasts 360 steps, and `ballLocked` and `lastChance` as long as their state, so they do not use `isFresh()` as it is.
- `RANK UP` reads the promotion of the missions only. A jackpot that promoted needs the same path.
- Text resolves to a pair (code, value) first and is written only on change (568-570).
- Mission line: `missionText()` 348-351 holds the one `SHOOT THE SAUCER`.
- `data-frozen`: copy `LOW_TIME_ATTR` (147-151, 624-628), its CSS rule (`index.html` 277-281) and its test (`hud-layout.test.ts` 419-421). Not together with `data-low`.
- Hint: line 577, `ready` also asks that no ball is locked, no multiball runs and the ball does not start by itself. `isBallOnPlunger()` itself is read by the lamps too (`lamps.ts` 1213).

### `src/sandbox/main.ts`

`missions` shows every place of the wiring: taken from `composeGame()` (184-202), `cueFeedback.attachMissions()` (205), observer (216-227), lamps (233), HUD (369-386). Order in `onPostStep()` (269-282): `afterStep()`, observer, lamps, moving parts, effects, flash. No replay runs this file, so check the wiring in the browser.

### Frame cost and pictures (D-36, UI 9 to 13, 28)

Copy the way of `.planning/phases/10-missions-ranks/look/`: `shots.mjs` (`--pairs`, `--bench`, `--ref WORK`), `scenes.js`, `hud-widths.mjs`; how to read the numbers stands in `LOOK.md`, "What a frame costs".

---

## Shared Patterns

### Listeners record, `service()` writes to the world
**Source:** `reactive-elements.ts` 486-519, `game-session.ts` 1275-1278
**Apply to:** all rules
```ts
  private readonly onEvent = (e: CollisionEvent): void => {
    if (e.elementKind === "drain") this.ledger.recordDrain(e.ballId);
  };
```
Bound once, no allocation, the pooled event is never kept.

### One-ball games stay bit-identical
**Apply to:** every task of the groundwork, and every later one with `lockRules` off
- The groundwork is not behind the switch and has to be equal by itself.
- Run: `replay-v11`, `replay-targets`, `replay-missions`, `approved-table`, `compose-game`, `src/game`, `src/physics`.
- `mission-game` shows no last second, no grace, no time-out and no rank above 2 (header of `replay-missions.test.ts`, 38-45). So the mission tests belong to each such run.
- `git status --porcelain -- src/harness/recordings` stays empty until the recording at the end.

### Values
**Source:** `tuning.ts` 492-535. One doc comment each: unit, seconds at 120 Hz, decision. Only new names: an existing value that changes fails `approved-table.test.ts` and both younger sets.

### Presentation only reads
**Source:** `Pick<>` slices (`LampTargets`, `HudMissions`, `ObserverMissions`), counters that only go up, ages in step ends (0 at the end of the own step, -1 for none). The last argument of each constructor is optional and `null` by default, so that older rigs compile.

### Invalid input
**Source:** `planck-world.ts` 909, 922, 942 (`Number.isFinite`), `saucer.ts` 36-39 (`RangeError`), `game-session.ts` 1200-1204 (`award()` refuses all but whole numbers from 0 on and saturates). Points go through `award()`, so nothing is paid after a tilt.

### A failing control beside each proof
**Source:** `replay-missions.test.ts` 146-161, `full-table-game.test.ts` 94-106, 135-140. A spy breaks one rule, and the test states the row, the column or the message.

---

## No Analog Found

Parts of the files above without a model in the code. Use `11-RESEARCH.md` and `11-UI-SPEC.md`.

| Part | In | Reason | Use |
|---|---|---|---|
| Queue of owed balls, fed when the chute is free | `game-session.ts` | A saved ball is fed at once today | RESEARCH, Pattern 3 and "The chute is free" |
| Launch by itself after 12 steps of rest, upper ball first | `compose-game.ts`, `plunger-controller.ts` | Only the player launches | RESEARCH, question 5; D-15, D-16, D-43 |
| Static body while a second ball is there | `planck-world.ts` | No body changes its type today | RESEARCH, question 2 (`refreshHeld()`) |
| Hold without an end | `saucer.ts` | Each hold has a length | RESEARCH, Pattern 4 |
| Ball at rest on the plunger given up after a tilt | `game-session.ts` | `isStuck()` leaves the zone out on purpose | RESEARCH, question 4, rule 2 |
| Lamp of several pieces, with strokes of several widths | `lamps.ts`, `table-renderer.ts` | Each lens is one path | UI-SPEC, "Shapes" |
| Watchdog "a game ends when only the launcher acts" | `two-balls.ts` | The `idle` player comes closest, `mission-players.ts` 230 | RESEARCH, validation row MBALL-04 |

## Metadata

**Analog search scope:** `src/` (all folders), `scripts/`, `index.html`, `.planning/phases/10-missions-ranks/look/`
**Files scanned:** 292 tracked files listed, about 50 read in full or in the parts quoted
**Tracked sources:** analogs were chosen from the list of `git ls-files`; none is an ignored copy
**Pattern extraction date:** 2026-12-26
