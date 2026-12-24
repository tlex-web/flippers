# Phase 9: New Targets - Pattern Map

**Mapped:** 2026-12-24, on the code at `bdc91c2`
**Files analyzed:** 53 (15 new, 38 modified; test files that only need a new number are listed in "Closed lists")
**Analogs found:** 53 / 53 for the form of the file. 4 mechanisms inside them have none, see "No Analog Found"

All line numbers are from today's code. Every analog is git-tracked. "New" names are the proposals of `09-RESEARCH.md`. Blocks marked **Proposal** are not existing code.

**Read first:** "Traps" below. Those are the places where a new kind compiles and then does nothing, or does the wrong thing.

---

## File Classification

### New files

| New file | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|
| `src/harness/compose-game.ts` | factory (D-34) | event-driven | the four copies: `main.ts`, `scripted-game.ts`, `replay-scenarios.ts` `makeRules`, `ball-size.test.ts` `makeGame` | exact |
| `src/game/ball-ledger.ts` | store, pure | CRUD on a fixed list | `src/game/ball-save.ts` (form), `GameSession.active` / `drained` (content) | role-match |
| `src/game/drop-bank.ts` | rule module | event-driven, step clock | `src/game/skill-shot.ts`; listener part from `ReactiveElements.onEvent` | exact / partial |
| `src/game/spinner.ts` | rule module | step clock | `src/game/ball-save.ts` | exact for the lit time, none for the swept test |
| `src/game/orbits.ts` | rule module | event-driven | `src/game/skill-shot.ts` | role-match, none for the swept test |
| `src/game/saucer.ts` | rule module | step clock | `src/game/ball-save.ts` | role-match, none for hold and release |
| `src/game/{ball-ledger,drop-bank,spinner,orbits,saucer}.test.ts` | unit test | | `src/game/ball-save.test.ts` | exact |
| `src/game/drop-bank.table.test.ts` | real-table test | | `src/game/ball-search.table.test.ts` | exact |
| `src/harness/plunge-guide.test.ts` | probe | batch | `src/harness/trap-sweep.test.ts` (form), `src/sandbox/skill-shot-e2e.test.ts` (launch by hold steps) | exact |
| `src/harness/saucer.test.ts` | probe | batch | `src/harness/trap-sweep.test.ts` (form), `reachOf` in `src/harness/pads.test.ts:205-274` (aimed flips) | exact |
| `src/harness/saucer-*.gate.test.ts` | gate | batch | `src/harness/drain-bot-a.gate.test.ts`, `save-post-a.gate.test.ts` | exact |

### Modified files

| Modified file | Role | Closest existing row or method to copy | Match |
|---|---|---|---|
| `src/table/spec.ts` | config | sensor rows `591-625`, post row `631`, type `PostSpec` `110` | exact |
| `src/table/resolve.ts` | validation | `resolveBar` `222-241`, post branches `269`, `295`, `310` | exact |
| `src/physics/types.ts`, `planck-world.ts` | adapter | `applyImpulse` `871-885` (find by id, guards), `buildTable` `453-507` | partial |
| `src/game/tuning.ts` | config | "Ball save" block `299-342` | exact |
| `src/game/reactive-elements.ts` | rules | `onSensor` `428-456`, `onPost` `464-471`, `service` `388-397` | exact |
| `src/game/skill-shot.ts` | rules | `resolve` `96-109` | exact |
| `src/game/bonus.ts` | rules | `count` `71-84` | exact |
| `src/game/game-session.ts` | rules, store | itself; see "Ledger" | exact |
| `src/app/cue-queue.ts` | event queue | `CueKind` `29-47`, `CUE_KINDS` `50-69`, `CueFeedback` `215-244` | exact |
| `src/audio/recipes.ts` | config | per cue, see "Sounds" | exact |
| `src/audio/voice-pool.ts`, `audio-engine.ts` | service | `oldest` `158-170`, `admit` `102-110`, `play` `481-545` | exact |
| `src/render/{palette,flash,effects,particles,lamps,static-layer,table-renderer,shake}.ts` | render | see "Presentation" | exact |
| `src/sandbox/debug-draw.ts` | render | `KIND_STYLE` `91-104` | exact |
| `src/sandbox/presentation-observer.ts` | event-driven | saves counter `238-248` | exact |
| `src/sandbox/main.ts` | composition root | itself | exact |
| `src/ui/hud.ts` | component | `skillShot` in `143-198` and `318-354` | exact |
| `src/harness/scripted-game.ts`, `replay-scenarios.ts`, `src/sandbox/ball-size.test.ts` | harness | use `compose-game.ts` | exact |
| `src/harness/drain-bot.ts` | harness | optional `ballSave` field `62-66` | exact |
| `src/harness/{soak,reactive-world}.ts` | harness | `runCase` `674`, wrapper methods `171-216` | exact |
| `src/harness/{pads,table-gaps,trap-sweep,root-shot-v1,replay-v11}.test.ts` | tests | themselves | exact |
| `src/harness/replays.record.ts` | recorder | `targetFolder` `56-66` | exact |
| `scripts/check.mjs` | runner | `activity` lists `80-87`, `110`, `121-137` | exact |

---

## Traps

Each was read in today's code.

1. **`ReactiveElements.onEvent` drops unknown kinds** (`reactive-elements.ts:484`): `if (kind !== "bumper" && kind !== "slingshot") return;`. A target needs its own branch above that line.
2. **`EffectsTracker.onKick` treats everything that is not a bumper as a sling** (`effects.ts:158`, `160-161`), and `onSensor` treats everything that is not a lane as a rollover (`231-232`). Widening the kind unions compiles and gives a target sling sparks (none, because its normal is 0). Turn both into explicit branches.
3. **`TableRenderer` has `default: break`** (`table-renderer.ts:407-408`). New kinds draw no flash and no error.
4. **`BonusCounters.count` has no default** (`bonus.ts:71-84`), and the function returns `void`, so the compiler says nothing. Name the new kinds beside `case "bumper"`.
5. **All shockwave rings share one color.** `drawParticles` sets `FLASH_BUMPER` once (`table-renderer.ts:915-916`) and `drawRings(p, a)` (`984`) filters on the single kind `RING` (`3`). The saucer ring and the "ball lost" ring need own kind codes and a `kind` parameter like `drawSparks(p, a, kind)`. A ring always grows to twice its start radius: that fits `ballLost`, and the saucer's 0.13 to 0.26 m too.
6. **Lamp targets are 0 or 1.** `LampTracker.target` is a `Uint8Array` (`lamps.ts:455`), and `haloRadius` is a constant of the shape. The saucer's 0.3 level, its straight climb to 1.0 and its growing glow fit neither. They need their own path, as the post flourish has with `postAge(alpha)` (`607-613`).
7. **The voice pool cannot refuse a sound.** `admit` returns `void` (`voice-pool.ts:102`) and `play` builds the voice right after it (`audio-engine.ts:495`). "A new sound that ranks below every sounding one is not started" needs a boolean result, and `play` then returns `false` before it creates a node.
8. **`PlanckWorld.segments` is `readonly` and built once** (`planck-world.ts:342`, `385`), and `runCase` reads it once per case (`soak.ts:674`).
9. **Wrapper worlds must forward new methods.** `watchImpulses` (`replay-scenarios.ts:110-124`), `ReactiveSoakWorld` with its inner `slice` (`reactive-world.ts:114-121`, `171-216`), and the test worlds listed under "Physics adapter". A required new method on `ReactiveWorld` or `PhysicsWorld` breaks all of them at compile time.
10. **`approved-table.test.ts` compares every export of `tuning.ts`.** New exports are fine. Renaming, removing or changing an old one fails.
11. **Resolved elements may get new fields only as `null` or `false`** on old kinds (`approved-table.ts:88-90`, `102`).
12. **`KickFace` and `kickFace` are only for slingshots** (`resolve.ts:275`). Do not reuse them for a target's front.

---

## Pattern Assignments

### Rule modules: `drop-bank.ts`, `spinner.ts`, `orbits.ts`, `saucer.ts`

**Analogs:** `src/game/ball-save.ts` (110 lines, read whole) and `src/game/skill-shot.ts` (144 lines).

**Header and imports** (`ball-save.ts:1-36`). The doc block says what drives the module, lists the methods with their effect, and ends with the allocation rule. Copy that form.
```typescript
/**
 * BallSave: the timed ball save (plan 06-07, PLSH-07, D-08..D-10).
 *
 * A pure module: no world, no clock, no random source. Time is the number of
 * `update()` calls (one per fixed step), so a replay of the same ball positions
 * on the same steps gives the same save window.
 * ...
 * Allocation-free after construction.
 */
import { BALL_RADIUS_M } from "../physics/constants";
import { CHUTE_X } from "../table/spec";
import { BALL_SAVE_BLINK_STEPS, BALL_SAVE_STEPS } from "./tuning";

/** What the save lamp shows. */
export type SaveLampPhase = "off" | "steady" | "blink";
```

**Constructor with a tuning default, so a test can pass its own** (`38-47`):
```typescript
export class BallSave {
  private readonly steps: number;
  private armed = false;
  private started = false;
  private remaining = 0;

  /** `steps`: the window length once started (0 disables the save). */
  constructor(steps: number = BALL_SAVE_STEPS) {
    this.steps = steps;
  }
```
The saucer's hold length (D-16) is such a parameter.

**Countdown** (`66-77`): the call that starts it does not count down, so it lasts exactly `steps` later calls. State this for the lit time (720), reset (90) and hold (120).
```typescript
  update(ballX: number): void {
    if (!this.armed) return;
    if (!this.started) {
      if (ballX + BALL_RADIUS_M < CHUTE_X) this.started = true;
      return;
    }
    this.remaining--;
    if (this.remaining <= 0) {
      this.remaining = 0;
      this.armed = false;
    }
  }
```

**Lamp phase as a getter** (`95-99`). `spinner.ts` returns the same three words:
```typescript
  lampPhase(): SaveLampPhase {
    if (!this.armed) return "off";
    if (!this.started || this.remaining > BALL_SAVE_BLINK_STEPS) return "steady";
    return "blink";
  }
```

**Return the points, let the caller award** (`skill-shot.ts:96-109`). Modules never see the gate:
```typescript
  resolve(kind: SwitchKind, elementId: number): number {
    if (this.phase === "off") return 0;
    const lit = this.getLitLane();
    this.phase = "off";
    if (kind !== "rollover" || elementId !== lit) return 0;
    const value = Math.min(
      SKILL_SHOT_MAX_POINTS,
      SKILL_SHOT_BASE_POINTS + SKILL_SHOT_STEP_POINTS * this.count,
    );
    this.count++;
    this.lastValue = value;
    this.lastLane = elementId;
    return value;
  }
```

**Counters for presentation** (`skill-shot.ts:46-51`, `131-143`): one counter that only rises, plus the last value and id. The observer and HUD compare it with the previous step. `drop-bank` needs drops, clears, sweeps, resets; `spinner` turns; `orbits` awards; `saucer` catches, warnings, ejects.

**Two kinds of reset.** `disarm()` on tilt and lost ball, `reset()` on a new game, `arm()` on each serve (`skill-shot.ts:54-63`, `112-117`).

### How a rule module is wired today

`BallSave` and `SkillShot` are owned by `GameSession`. The path of a switch:

| Step | Code |
|---|---|
| Owned, built once | `game-session.ts:273` `private readonly skill = new SkillShot();`, `396` `this.save = new BallSave(options.ballSaveSteps ?? BALL_SAVE_STEPS);` |
| Option for tests | `GameSessionOptions` `210-235`, every field has a default |
| Clock, top of step | `tick()` `601-619`: `this.skill.update(phase, resting); this.save.update(this.activeBallX()); this.ballSearch();` |
| Switch, after `world.step()` | `ReactiveElements.onEvent` -> `gate.award` -> `hooks.onSwitch` -> `feedback` |
| Award | `onSwitch` `709-720`: `const v = this.skill.resolve(kind, elementId); if (v > 0) { this.award(v); this.lastSkillStep = this.step; this.lastSkillValue = v; }` |
| Serve | `serveBall()` `991-1003`: `this.skill.arm(); this.save.arm();` |
| Re-serve | `reServe()` `1012-1017`: does not re-arm |
| Tilt | `onNudge` `582-589` |
| Lost ball | `service()` `466-477` |
| New game | `onStart()` `411-423`, and `reactive.resetLights()` called by the composition (`main.ts:317`) |
| Presentation | getters `748-932` |

**Order inside one fixed step** (`main.ts:283-345`), which every composition keeps:
```
top:     flipper edges -> onFlipperPress -> controller.update -> plunger.applyEdges -> plunger.update
         -> onStart/resetLights -> onNudge -> session.tick
world.step()
bottom:  router.dispatch -> reactive.service -> session.service
         -> observer.observe -> lamps.update -> effects.tick -> flash.tick
```
- Kick and score come from `reactive.service()`, before the session removes a drained ball.
- The swept tests and the bank, spinner and saucer countdowns belong in `reactive.service()`: positions after the step are there, and it may write to the world.
- `reactive.service()` runs before `session.service()`, so a serve lands after the swept test of that step. The next swept test must see a new ball id and start over.
- `RulesGate.award` drops points when not live (`958-962`). A tilted saucer catch therefore pays nothing by itself. Its countdown must not sit behind `isLive()`.

**Switch report: award, hook, feedback, in this order** (`reactive-elements.ts:428-438`). Copy for orbit, spin, target and catch:
```typescript
  private onSensor(e: CollisionEvent): void {
    const rule = this.sensorById.get(e.elementId);
    if (!rule || rule.kind !== e.elementKind) return;
    if (this.step < rule.armedAtStep) return;
    if (!this.gate.isLive()) return;
    rule.armedAtStep = this.step + SENSOR_REARM_STEPS;
    if (rule.kind === "lane") {
      this.gate.award(INLANE_POINTS);
      this.hooks.onSwitch("lane", rule.id, false);
      this.feedback.onSensor("lane", rule.id, false);
      return;
    }
```

**Record in the listener, write in `service()`** (`464-471`, `388-397`). The target listener queues; `service()` calls `setElementEnabled`:
```typescript
  private onPost(e: CollisionEvent): void {
    const k = this.kickerById.get(e.elementId);
    if (!k || k.kind !== "post") return;
    if (!this.gate.isLive()) return;
    if (!(e.point.y < k.ay)) return;
    if (!this.hooks.trySave(e.ballId)) return;
    k.pendingBall = e.ballId;
  }
```
`SpyWorld.callsWhileDispatching` (`reactive-elements.test.ts:86-109`) proves that no listener touches the world. Extend it with the new methods.

**Guards written so that NaN fails** (`489`, `493`): `if (!(e.normalImpulse >= SLING_MIN_IMPULSE)) return;`. The target rule needs the speed and the upward part of the normal, both in this form.

**Speed to impulse** (`tuning.ts:60-69`): tune the speed, derive the impulse.
```typescript
export const SLING_MIN_IMPULSE = SLING_MIN_SPEED * ballMass(BALL_RADIUS_M);
```

**Built per element, found by id** (`297-361`): the constructor loops over `world.getElements()` and builds one record per element. A table without an element builds nothing. That gives "the rules stay silent when an element is missing" for free, which the replays need. Do not look elements up with a throw.

**Bat contacts.** No rule reads them today. The bus delivers them as `elementKind === "flipper"` (`ball-flipper` events), and only `ContactFlash` (`contact-flash.ts:36-44`) and the harness listen. The orbit rule and the sweep chain need a branch in `onEvent`. Order matters inside one batch: a bat event and a target event of the same step arrive in contact order.

### Rule unit tests

**Analog:** `src/game/ball-save.test.ts:1-70`. Named constants for the input, one small helper that brings the module into the state, plain `describe` per rule.
```typescript
/** Just clear of the chute: the ball's edge is 0.01 m left of the chute line. */
const CLEAR_X = CHUTE_X - BALL_RADIUS_M - 0.01;

/** A save armed and started on its first update. */
function started(): BallSave {
  const s = new BallSave();
  s.arm();
  s.update(CLEAR_X);
  return s;
}
```
Test the exact step on both sides of each limit (60 and 61 for the sweep, 480 and 481 for the blink, 90 for the reset).

For rules inside `ReactiveElements`: `makeRig` with `SpyWorld`, `SpyGate`, `ev(...)` in `reactive-elements.test.ts:81-198`. For the session: `makeRig` in `game-session.test.ts`, whose spy balls sit at x 0, so save tests need `setBallX`.

**Real table with the ball placed by hand:** `makePocketGame` in `ball-search.table.test.ts:89-140` serves into a chosen spawn, with a `step(nudge?)` function and its own drain list. `drop-bank.table.test.ts` ("reset waits for a ball at the bank") and the tilt-while-held case take this form. That file is on `withV1LowerTable(TABLE_SPEC)`; IN-02 needs one case on the shipped table.

---

### `src/harness/compose-game.ts` (factory, D-34)

**The four copies side by side.** Same construction order in all: world, controller, plunger, router, bat ids, gate, session, rules, loop.

| | `main.ts` | `scripted-game.ts` | `replay-scenarios.ts` `makeRules` | `ball-size.test.ts` `makeGame` |
|---|---|---|---|---|
| Lines | 145-261, 283-345 | 148-224 | 147-179 | 48-136 |
| World | `new PlanckWorld({ table: TABLE_SPEC })` | `new PlanckWorld()` | passed in (default world; v1 lower table with 0.2 m ball) | `new PlanckWorld({ table: TABLE_SPEC })` |
| World the rules see | the world | the world | `watchImpulses(world, ...)` for plunger, session and rules; the raw world for controller and router | the world |
| Input | three real inputs, attached | three inputs, not attached | **none** | three inputs, not attached |
| Flipper gate | re-presses a held key | re-presses a held key | only `controller.setEnabled(on)` | re-presses a held key |
| Bat ids | `flippersByX[0]?.id ?? 0` | same | not needed | throws when one is missing |
| Spawn | `{ x, y }` of `PLUNGER_REST` | same | parameter | `PLUNGER_REST` |
| Session options | `{ plunger, highScore }` | `{ plunger }` | `{ plunger, ...options }` | `{ plunger, ballSaveSteps: 0 }` |
| Feedback | `CueFeedback` with flash and effects | none | none | none |
| Hooks | session | session | session | session |
| Top of step | full, plus `toggleMute` | full | `controller.update`, optional nudge, `tick`. No plunger, start or skip | full, **without nudges** |
| Bottom of step | dispatch, rules, session, then observer, lamps, effects, flash | dispatch, rules, session, then `onStep` | dispatch, rules, session | dispatch, rules, session |
| Extra listeners | `ContactFlash` after the rules | from `onSetup`, after the rules | none | contacts and drains, after the rules |

What the differences allow:
- **No plunger call in `makeRules` is harmless:** with no edge, `applyEdges` does nothing and `update()` returns unless charging (`plunger-controller.ts:161-191`). The full step body gives the same rows.
- **No nudges in `ball-size` is harmless:** no nudge edge is ever sent.
- **No held keys in `makeRules`:** a default `isHeld` that returns `false` is the same gate.
- **The mute edge** touches audio only. `main.ts` keeps it, before or after the call.
- **Listener order is the same everywhere:** session, rules, then everybody else. Callers register extra listeners on the returned `router`.
- `CueFeedback` needs only `world.getElements()`, so `main.ts` can build it before composing.

**Proposal** (checked against the table above, not compiled):
```typescript
export interface ComposeOptions {
  /** Merged over `{ plunger }`. */
  readonly session?: GameSessionOptions;
  readonly spawn?: Vec2;                               // default PLUNGER_REST
  /** Held keys for the re-press on enable. Default: none held. */
  readonly isHeld?: (side: "left" | "right") => boolean;
  readonly feedback?: ReactiveFeedback;
  readonly hooksFor?: (session: GameSession) => RuleHooks; // game-e2e.test.ts needs it
  /** What plunger, session and rules write to. Default: `world`. */
  readonly rulesWorld?: RulesWorld;
}
export function composeGame(world: PhysicsWorld, options?: ComposeOptions): ComposedGame;
```
Return `controller`, `plunger`, `router`, `session`, `reactive`, `leftFlipperId`, `rightFlipperId`, a `beforeStep(...)` that takes the drained edges, and an `afterStep()`.

Constraints:
- Controller before the first ball (`main.ts:153-159`): its constructor commands motor 0.
- `beforeStep` and `afterStep` run 120 times a second in the browser: take the pooled edge views, build no object or closure per call.
- `drainEdges()` must be called at the top of the step, `isHeld()` at drain time.
- Importing from `src/harness` in shipped code has a precedent: `static-layer.ts:18` and `particles.ts:34` import `mulberry32` from there.

**Three more copies** are not named in D-34: `game-e2e.test.ts:124-237` (with `options` and `hooksFor`), `skill-shot-e2e.test.ts:112-216`, `presentation.determinism.test.ts:223-340`. The first two leave out `onFlipperPress` on purpose or by age (`game-e2e.test.ts:54` says so), so moving them can change a tally. `ball-search.table.test.ts:89-140` has no plunger at all. Any of them left as is must get the new wiring by hand.

**Proof of "no other change":** `npx vitest run src/harness/replay-v11.test.ts src/sandbox/game.determinism.test.ts src/sandbox/ball-size.test.ts`.

### `src/harness/scripted-game.ts` (table parameter)

`playScriptedGame(frameMs, onStep?, onSetup?)` at `143-148` starts with `new PlanckWorld()`. Callers: `replay-scenarios.ts:209` (both hooks) and `game.determinism.test.ts:3` (none, as `play`). The `game` replay passes `V11_TABLE_SPEC`; determinism plays the full table. `Outcome` (`103-127`) is compared field by field in `game.determinism.test.ts:91-105`, so new counters go into both.

---

### Ledger: `src/game/ball-ledger.ts` and `game-session.ts`

**Form:** as `ball-save.ts`. **Content today** (`game-session.ts`):
```typescript
  private active: BallId = NO_BALL;      // 255
  /** Id of the active ball seen on the drain sensor this step, or -1. */
  private drained: BallId = NO_BALL;     // 258
```
```typescript
  /** Bus listener, bound once: record the drain, never touch the world here. */
  private readonly onEvent = (e: CollisionEvent): void => {      // 1025-1028
    if (e.elementKind === "drain" && e.ballId === this.active) this.drained = e.ballId;
  };
```

**Fixed-size, reused list:** the only one in the rules is `scoredLanes` (`299`, cleared with `length = 0` at `993`). For typed arrays with a preallocated size, use `FlashTracker` (`flash.ts:101-106`).

**World calls the replays can see.** Their order must stay:

| Where | Calls |
|---|---|
| `service()` `463` | `removeBall(drained)` |
| `backstop()` `493-508` | `removeBall`, then `reServe()` -> `addBall` |
| `serveBall()` `999` | `addBall`, then `flippers.setEnabled(true)` |
| `onNudge()` `573-579` | `applyImpulse` for **every** ball in `getBalls()` order, before the tilt meter |
| `ballSearch()` `668` | `applyImpulse(active, ...)` in `tick()` |

- The `nudge` replay adds a **second, untracked ball** (`replay-scenarios.ts:445`) and stores its impulse. So the nudge must keep pushing balls that are not in the ledger, and skip only held ones.
- The same replay breaks "ledger size equals `getBalls().length`". Assert that invariant in the scripted game, not inside the session.

**The lookup loop** that is repeated four times (`643-649`, `681-689`, `692-700`, and `reactive-elements.ts:402-423`) is the house form: index loop, compare by id, no `find`.

**Review rows:**
- WR-03: `resetSearch()` at `588` (tilt entry) and `1013` (`reServe`). `serveBall()` at `996` stays.
- WR-01: the give-up path is `669-671`: `else if (this.drained === NO_BALL) { this.drained = this.active; }`. It then runs through `service()` and raises `drainCount`, which the observer turns into `drain` (`presentation-observer.ts:232-236`). A second counter with the last x and y has to be known **before** `removeBall`.
- Save timer and grace: `tick()` `617` runs `save.update(this.activeBallX())`. The grace compares step numbers (`515`, `744`), so standing still means moving `graceEndsAt` on, or counting down instead. `getSaveLampPhase()` `809-811` reads the same field.

---

### Table: `spec.ts`, `resolve.ts`

**Rows to copy.** The guide is a plain wall like `572`. A fixture-free line copies the inlane row, `sensor: true` included, because every harness reader and `buildTable` skip sensors by that flag:
```typescript
  { id: 141, kind: "wall", path: LEFT_LANE_GUIDE },                      // 572
  { id: 500, kind: "lane", path: LEFT_INLANE, sensor: true },            // 619
  { id: 610, kind: "post", bar: LOWER.saveBar, sensor: true },           // 631
  { id: 0, kind: "flipper", pivot: LEFT_PIVOT, mirror: false, restPose: true }, // 632
```
`el.sensor` is read in `planck-world.ts:460, 495`, `table-gaps.ts:125, 322`, `soak.ts:376`, `trap-sweep.ts:107`, `pads.test.ts:99`. With `sensor: true` a spinner, orbit or saucer is ignored by all of them. The fixture itself still has to be skipped by kind.

**Types.** `PolylineSpec` and `CircleSpec` exclude the kinds with their own type (`68`, `92`). A kind with rules of its own gets its own interface, as `PostSpec` has (`110`).

**Two tables.** `TABLE_SPEC` is one literal at `545-634`. The new ones are inserted before `632`. `v1-layout.ts:53-60` shows how to build one table from another by id without moving anything. The replays and `root-shot-v1.test.ts:42` take the old one.

**Validation** (`resolve.ts:222-241`): a cast gets past the types, so check again.
```typescript
function resolveBar(el: PostSpec): Bar {
  if (el.kind !== "post") fail(el, "only a post can be a bar");
  if ((el as { readonly sensor?: boolean }).sensor !== true) {
    fail(el, "a bar must be a sensor: the engine cannot collide with one");
  }
```
Copy for "a spinner, orbit or saucer must be a sensor" and "a target must be an open, solid path". Tests in `resolve.test.ts`.

**`RESERVED_SPACE`** (`513-529`) is read only by `pads.test.ts:23`. Its saucer comment names the 0.8 m limit, which lives in `pads.test.ts:41`.

---

### Physics adapter: `types.ts`, `planck-world.ts`

**Method form** (`871-885`): reject bad numbers, index loop by id, no-op for an unknown id, only between steps.
```typescript
  applyImpulse(ballId: BallId, ix: number, iy: number): void {
    if (!Number.isFinite(ix) || !Number.isFinite(iy)) return;
    for (let i = 0; i < this.balls.length; i++) {
      const entry = this.balls[i];
      if (!entry || entry.id !== ballId) continue;
      entry.body.applyLinearImpulse(Vec2(ix, iy), entry.body.getWorldCenter(), true);
      return;
    }
  }
```
`balls[i]` and `ballPool[i]` have the same index (`695-705`), so `holdBall` can write the snapshot at once. The refresh to copy is `749-762`.

**Skipping fixtures.** `buildTable` already skips mounts with `if (el.mount) continue;` (`457`). `walls.createFixture(...)` returns the fixture, which nothing keeps today. Keep it by element id for targets.

**Order.** Fixtures are made in spec order (`447-450`). A changed order changes contact order and breaks replays.

**Live wall list.** `return this.segments` (`892`) hands out one array for good. `table-world.test.ts:37-41` tests with `boundary.includes(seg)`, so the segments must stay the same objects.

**Objects that implement the interfaces** and need the new methods, or an optional one:
`harness/reactive-world.ts:96, 114`, `harness/replay-scenarios.ts:104-124`, `sim/loop.flippers.test.ts:168`, `game/reactive-elements.test.ts:81, 456`, `game/reactive-table.test.ts:453, 563`, `render/contact-flash.test.ts:151`, `game/game-session.test.ts:70, 206`, `game/high-score.test.ts:59`, `sandbox/presentation-observer.test.ts:913`.
The last three are `GameSessionWorld`: they break only when that `Pick` (`game-session.ts:192-195`) grows. Keep hold and release out of it if the rules, not the session, call them.

**Tests:** `collision-event.test.ts:180-282`. Its "no ball passes the wall" test runs the same shots with CCD off and expects a failure. The `setSensor(true)` control takes that form.

---

### Constants: `src/game/tuning.ts`

One block per feature with a header comment on the rule, then one documented constant each (`299-342`):
```typescript
// ---------------------------------------------------------------------------
// Ball save (PLSH-07)
// ---------------------------------------------------------------------------
//
// The timed ball save (D-08, D-09, D-10). ...

/** Fixed steps the save runs once started (840 steps = 7 s at 120 Hz, D-09). */
export const BALL_SAVE_STEPS = 840;
```
Name steps in seconds, name the decision, say what was measured.

---

## Closed lists

"Compiler" means that a missing kind is a type error. The tests named must be changed on purpose.

| List | File and lines | Row to copy | Compiler | Test that pins it |
|---|---|---|---|---|
| `ElementKind` | `table/spec.ts:36-37` | `"post"` | source | `table-world.test.ts:339-366` (inventory with `ofKind`); `launch-and-route.test.ts:22-31` `SPEC_KINDS` (lacks `post` already) |
| Resolver | `table/resolve.ts:269`, `295-307`, `310` | the `post` lines | no | `resolve.test.ts` |
| Fixtures | `planck-world.ts:457` | `if (el.mount) continue;` | no | none for "no fixture": new test |
| `SwitchKind` | `reactive-elements.ts:119` | `"lane"` | source | none |
| `KickerKind`, `SensorKind` | `229`, `258` | leave; targets and lines get own records | | `reactive-elements.test.ts` |
| Skill shot | `skill-shot.ts:97` | early `return 0` | no | `skill-shot.test.ts`, `skill-shot-e2e.test.ts:308-320` and `SWITCH_KINDS` `78` |
| Bonus | `bonus.ts:80-82` | `case "bumper": case "slingshot": return;` | **no** | `bonus.test.ts` |
| `ReactiveFeedback` | `reactive-elements.ts:97-116`, `NO_FEEDBACK` | `onSensor` | yes for objects of the type | implementers: `reactive-world.ts:123-126`, `CueFeedback`, test spies |
| `FxSink`, `ObserverFx` | `cue-queue.ts:117-142` | `onSkillShot`, `onSave` | yes | `particles.test.ts`, `shake.test.ts` |
| `CueKind` | `cue-queue.ts:29-47` | `"bonusTick"` | source | |
| `CUE_KINDS` | `cue-queue.ts:49-69`, comment "All 18" | same | no | `cue-queue.test.ts:165-172` (18, twice, and in the title) |
| `RECIPES` | `audio/recipes.ts:132` | see "Sounds" | **yes** | `recipes.test.ts:104-122` (one per kind, all different) |
| Pitch per id | `recipes.ts:162` `idSemitones` | bumper map | no | `recipes.test.ts:195-217` covers bumpers and bats only |
| Cue tally | `presentation.determinism.test.ts:216-220` | loops over `CUE_KINDS` | | its "heard" asserts name kinds by hand |
| `FLASH_TIMING` | `render/flash.ts:47-58` | `bumper: FLASH_BUMPER` (hold 2, decay 10; target wants 2 and 8) | **yes** | `flash.test.ts:139-140` (highest id 610) |
| `KIND_STYLE` | `sandbox/debug-draw.ts:91-104` | `post` | **yes** | |
| Static bake | `static-layer.ts:441-489` | `case "post": continue;` or `case "lane"` | **yes** (`never`) | `static-layer.test.ts` (ids drawn) |
| Live flash | `table-renderer.ts:381-409` | `case "slingshot"` | **no** | `table-renderer.test.ts` |
| Layer count | `table-renderer.ts:464-490` | one sprite per color | no | `table-renderer.test.ts:98-120`: `STAR_LAYERS = 3`, `LAYERS_PER_RESIZE`. Lamp halos count themselves |
| Particle kinds | `particles.ts:47-63`, next free code 11 | `SPARK_SAVE = 10` | no | `particles.test.ts` |
| Lamps | `lamps.ts:89-99`, `CHASE_ORDER` `209-218`, `buildLampShapes` `380-406` | `INLANE_LAMPS` | no | `lamps.test.ts:656-659` (8 of 9), `375-419` (chase order and title) |
| `LampRules`, `ObserverSession`, `HudSource` | `lamps.ts:75-86`, `presentation-observer.ts:74-90`, `hud.ts:66-94` | one getter name | yes for fakes | fakes in `lamps.test.ts`, `presentation-observer.test.ts`, `hud.test.ts:50-120` |
| `StatusCode` | `hud.ts:143-153`, `statusText` `175-198`, chain `328-354` | `skillShot` | `statusText` yes, chain **no** | `hud.test.ts:175-320` |
| Passive flash | `contact-flash.ts:38` | leave targets out; guide 160 is a `wall` and works | | `contact-flash.test.ts:124` |
| Activity | `scripts/check.mjs:80-87`, `110`, `121-137`; `SIZE_FILES` `50-58` | `"pads"` | no | none: a name that is missing here lets a silent probe pass |

---

## Presentation

### Cues and feedback

Two ways to a cue exist. Choose by who knows the event:
1. **A registered hit with a place:** `ReactiveFeedback` -> `CueFeedback` -> queue, flash, effects (`cue-queue.ts:226-243`). For target, spin, orbit.
```typescript
  onSensor(kind: "rollover" | "lane", elementId: number, bank: boolean): void {
    this.cues.push(bank ? "bank" : kind, elementId, 1);
    if (this.flash) this.flash.record(elementId, 1);
    if (this.fx) this.fx.onSensor(kind, elementId, bank);
  }
```
`bank ? "bank" : kind` is also the pattern for "one event, one award sound".

2. **A counter that rose:** `PresentationObserver.observe()` (`238-244`). For bank reset, saucer sounds and `ballLost`.
```typescript
    if (saves > this.prevSaves) {
      const kind = this.session.getLastSaveKind();
      for (let n = this.prevSaves; n < saves; n++) {
        this.cues.push("ballSave", NO_ELEMENT, 1);
        if (this.fx) this.fx.onSave(kind);
      }
    }
```
Each counter needs a field (`119-129`), a snapshot in the constructor (`150-159`) and the copy at the end (`256-265`). The strength of a cue is clamped to 0 to 1 on push (`180`), as `rate / 17.55` is.

The `spin` cue for a lit spin has the reserved id 731. `RECIPES[...].idSemitones` takes any id, but do not record a flash for it: no element has that id, and `FlashTracker` would accept it because it is below 750 (`flash.ts:113`).

### Sounds (`recipes.ts`)

| New cue | Copy |
|---|---|
| `target` | `bumper` `134-163`: osc plus band-passed noise, `levelFromStrength: true`, `idSemitones` |
| `sweep`, `bankClear` | `bank` `218-229`: `note(...)` with rising offsets, `cap: 1`. For a square through a low-pass, `brassNote` `118-130` |
| `bankReset` | noise clicks as in `slingshot` `180-189` with offsets |
| `spin` | `TICK_ENV` `115` and `bonusTick`, `maxSemitones` as in `bumper`, `cap: 2` |
| `orbit` | `launch` / `drain` `321-330`: filter with `f0` and `f1` |
| `saucerCatch`, `ballLost`, `saucerWarn` | osc layer with `f0`, `f1`, `sweep`; `note` for a fixed pitch |
| `saucerEject` | `flipperUp` `232-261`: sine sweep plus noise |

A priority per kind fits in `CueRecipe` (`65-79`) beside `cap`: the record type then forces one for each kind.

### Voice pool (`voice-pool.ts`, D-25)

`admit` (`102-110`) steals first within the kind, then overall. Only the second loop and `add` (`118-124`) change:
```typescript
    while (this.activeCount(kind) >= limit && this.steal(this.oldest(kind), now, rendering));
    while (
      this.active.length >= this.maxVoices &&
      this.steal(this.oldest(undefined), now, rendering)
    );
```
`oldest` (`158-170`) becomes "lowest priority, then earliest start, then first admitted". Keep the index loop and the tie rule, which `voice-pool.test.ts:101-114` pins. `VoiceHandle` (`39-58`) needs the priority; the test helper `handle(...)` (`voice-pool.test.ts:28-49`) builds one. The bounds test at `69-79` cycles all kinds and says "13" in its title.

### Lamps (`lamps.ts`)

**One more lamp** = index (`95-99`), id table (`203-206`), shape row (`396-401`), target rule:
```typescript
const INLANE_LAMPS: readonly (readonly [number, number])[] = [
  [500, LAMP_INLANE_500],
  [501, LAMP_INLANE_501],
];
```
```typescript
  for (const [id, lamp] of INLANE_LAMPS) {
    const el = elements.find((e) => e.id === id && e.kind === "lane");
    if (!el) continue;
    const m = pathMidpoint(el);
    out.push(arrowShape(m.x, m.y - ARROW_RISE_M, lamp));
  }
```
- Bolt and hooked arrow: `arrowShape` `294-318` (`style: "fill"`, closed polygon, lit and unlit color, halo). The mirror of an arrow must keep `traceFillRim` working (`static-layer.ts:332-357`): it handles either direction.
- Saucer ring: `ringShape` `326-369` (`style: "stroke"`, `closed: true`, multiple of 4 points).
- Blink: `updateSave` `590-600`, with its own start step so that the first half is always on.
- Award hold: `holdLamp` / `holdLeft` `561-565`, cleared outside `playing` `557-560`.
- Counter seen at construction: `483-484`, so an old award does not show.
- Baking and drawing of a new row need no edit (`static-layer.ts:388`, `table-renderer.ts:553-631`).

### Live moving parts (`table-renderer.ts`)

**Draw order** is `draw()` `524-531`. Targets and spinner go between `drawFlashes` and `drawPost`.

**Analog for a live pass:** `drawPost` `641-671` with `postPose` (`lamps.ts:426-447`): an age in steps plus `alpha`, a pure function that writes into a caller-owned object, early return when nothing shows, and an end at source-over and alpha 1. Copy it for target drop and rise, ball scale and plate.
```typescript
  private readonly postPose: PostPose = { scale: 0, alpha: 0, flash: 0, visible: false }; // 308
```
**Angle between two steps:** bats go through `loop.previousFlipperAngles` and `interpolateAngles` (`main.ts:528`). `LampTracker.level` (`619-625`) shows the other form, with `prev` and `cur` inside the tracker. For the spinner use a plain `prev + (cur - prev) * alpha` on turns. `lerpAngle` takes the shorter way and would turn a fast plate backwards.

**Held ball:** `interpolateBalls` (`interpolate.ts:44-68`) fills `interpolated` from the loop's snapshots, which are taken **before** `onPostStep` (`loop.ts:101-112`). So the renderer has to take the place from the saucer. `drawBalls` already scales by `b.radius / r` (`1049-1050`), and `drawBallShadows` (`889-903`) needs a way to skip one ball.

**Frame input:** `RenderFrame` (`186-203`) with an optional field, as `effects?` has, so old tests compile. `main.ts:568-575` fills it.

**Allocation and state checks:** `table-renderer.test.ts` with `createRecordingContext`; `styledCalls` and `callAfterSet` find one draw by its color.

### Effects

`burstSling` (`effects.ts:202-223`) for target and eject sparks (contact point, normal, spread, speed and life). `reward(glint, mote, id)` (`236-245`) for the orbit award; it needs `sensorOk` set for the new kind (`136-140`). `onSkillShot` (`252-254`) shows a second color on the same path. Each new glint color needs a baked star (`table-renderer.ts:486-490`) and one line in `drawParticles` (`922-927`). Trauma constants stand at `shake.ts:50-53`.

### HUD (`hud.ts`)

Copy `skillShot` through all five places: `HudSource` `74-77`, `StatusCode` `149`, `statusText` `185-186`, window `318-322`, chain `345-347`.
```typescript
    const skillOn =
      state === "playing" &&
      src.getSkillShotCount() > 0 &&
      skillStep >= 0 &&
      now < skillStep + STATUS_TRANSIENT_STEPS;
```
New rows stand after `skillOn` and before `state === "game-over"`. The session clears the step to -1 when the ball is lost (`468-469`), also at `onStart` (`418-420`).

### Static layer and the fixes UI-01 to UI-05

| Fix | Where | Test that finds the old look |
|---|---|---|
| UI-01 | `table-renderer.ts:659` `ctx.fillStyle = POST_BODY`; `palette.ts:104` | `save-post.test.ts:15, 52` and `table-renderer.test.ts:53, 1273-1336` look the bar up **by** `POST_BODY` |
| UI-02 | `palette.ts:96` | imports the constant |
| UI-03 | `lamps.ts:142` `SAVE_RING_HALO_M = 0.13` | `lamps.test.ts:660, 677` (0.13 as a number) |
| UI-04 | live: `table-renderer.ts:592-600`; baked: `static-layer.ts:405`, stroke at `409-411` | `table-renderer.test.ts:1255`, `lamps.test.ts:693`, `static-layer.test.ts` |
| UI-05 | `static-layer.ts:179-189` | `static-layer.test.ts` |

For UI-05 keep all four `rng()` calls per star in their order (x, y, radius, alpha), then dim by place. The cabinet box comes from `tableBounds(elements)`, as in `drawLightPool` (`205-206`); `drawBackground` gets only `view` today.

For the guide's fill and the slots: `traceElement(ctx, el)` then fill, before `neon(...)` (`442-446`). An open path fills to its closing line by itself.

---

## Harness

### A complete small probe

`src/harness/trap-sweep.test.ts` is the model: header with limit and control, named numbers, a printed activity line, a control that must fail, and a check that an empty run fails. The shortest complete example is the gate `save-post-a.gate.test.ts` (whole file, comments shortened):
```typescript
import { expect, it } from "vitest";

import { TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { describeSavePost, runSavePost } from "./save-post";

const FIRST_SEED = 1000;
const BALLS = 400;
/** ... where the number comes from, its standard error, what it still catches ... */
const MIN_SENT_BACK = 0.67;
const MAX_TAKEN = 6;

it(`brings most early drains of ${BALLS} balls from seed ${FIRST_SEED} back, and leaves balls in play alone`, () => {
  const r = runSavePost({ table: TABLE_SPEC, firstSeed: FIRST_SEED, balls: BALLS });
  console.log(describeSavePost("a", r));
  reportActivity(
    "save-post/a",
    { balls: r.balls, early: r.early, touched: r.touched, sentBack: r.sentBack, taken: r.taken },
    ["balls", "early", "touched", "sentBack"],
  );
  expect(r.sentBack / r.early).toBeGreaterThanOrEqual(MIN_SENT_BACK);
  expect(r.taken).toBeLessThanOrEqual(MAX_TAKEN);
});
```
**Failing control** (`trap-sweep.test.ts:86-131`, shortened): the same probe on a table that is known to be bad, with its own activity line and the opposite assertion.
```typescript
  it("holds more than 6 of 150 balls for every seed, beside the hinges", () => {
    const runs = controlRuns();
    ...
    reportActivity("trap-sweep/v1-hinge", { drops, drained, stuck, plunger },
      ["drops", "drained", "stuck"], { ballRadius: BALL_RADIUS_M });
    for (const n of perSeed) expect(n, list).toBeGreaterThan(MAX_STUCK);
```
**An empty run must fail** (`drain-bot.test.ts:40-48`):
```typescript
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      expect(() => reportActivity("drain-bot/empty", { balls }, ["balls"])).toThrow(/"balls" is 0/);
    } finally {
      log.mockRestore();
    }
```
**Then add the name to `scripts/check.mjs`.** The label up to the first `/` is what it looks for:
```javascript
  test: {
    stage: 3,
    vitest: true,
    mode: "test",
    args: VITEST,
    activity: [
      "soak",
      ...
      "pads",
      "replay-v11",
      "approved-table",
    ],
```
`plunge-guide` and `saucer` go into `test.activity` (`121-137`), a new gate into `soak.activity` (`80-87`). `plunge-guide` stays out of `SIZE_FILES`: the guide was measured at 0.10 m only. `check` also fails on any skipped test (`201-204`), so a test that skips itself at another ball size must not be in `SIZE_FILES`.

Heavy tests set `vi.setConfig({ testTimeout: ... })` at the top of the file.

### `plunge-guide.test.ts`

Launch by real hold steps: `launch(g, holdSteps)` (`skill-shot-e2e.test.ts:236-241`) after `ANCHOR_SETTLE_STEPS = 120`, first switch through a listener that is switched on at the release (`152-157`). Use `composeGame` instead of that file's `makeGame`. The control with slope 0.40 needs a table with one element replaced: `withElement` in `approved-table.test.ts:54-57`, or `replace` in `v1-layout.ts:53-60`, which throws on a wrong id.

### `saucer.test.ts`

Aimed flips: `reachOf` (`pads.test.ts:205-274`) settles both bats for 30 steps, places the ball along the resting bat, checks that it has room, gives it a rolling speed, flips and follows. Note the line that takes a pooled snapshot once: `const ball = world.getBalls()[0];`. The world updates it in place.

`reachOf` tests the saucer with the position at the end of each step (`259`). That is the control the research names as failing.

### Drain bot hook (`drain-bot.ts`)

"Do not change its decisions" (`14-15`). Copy the optional field `ballSave` (`62-66`): off when left out, documented, default in the destructuring (`137`). Extra rules must draw nothing from `rng`. Guard with a test like `toStrictEqual(play(1000))` (`drain-bot.test.ts:15-17`).

The bot measures time from `entered` in steps (`212-220`), so a hold counts as play; the research numbers leave the holds out.

### Existing harness files

| File | What to do |
|---|---|
| `pads.test.ts` | `intruders` (`97-112`) finds the real bank and the guide (0.018 m into `leftOrbit`) once they are on the table. `WITH_BANK` (`155-164`) adds wall 700 on top of them. `isSolid` (`246`) lists kinds by hand and lacks `"target"`. `SAUCER_CLEARANCE_M` (`41`) and the test title (`118`) change with the place. The control wall across the saucer (`141`) is at y 4.3 to 4.4 |
| `table-gaps.test.ts` | "Down" is the table without that element: filter the spec, one run per state. `playArea` (`table-gaps.ts:321-328`) throws on a second closed wall |
| `trap-sweep.test.ts` | `it.each(cases)` at `57-62`: add the state to the case list and the label |
| `soak.ts` | `runCase` `674`; `sweptEscaped(prev, next, effRadius, boundary)` `862`. Read the list after `world.step` if targets switch during a case |
| `reactive-world.ts` | `KickCounts` (`72-82`) and `queued` (`102`) name kinds; `table` is fixed to `TABLE_SPEC` (`110`), `slice` (`114-121`) needs the new methods |
| `*-a/-b.gate.test.ts` | name `TABLE_SPEC` directly; the down state is a second case or file |
| `replays.record.ts` | folder at `58`; `REPLAY_TRIAL_FOLDER` (`57-65`) must lie outside the repo, so it cannot be used for D-28. `v11Meta` (`79-93`) and the "never overwrite" rule (`99-102`, `flag: "wx"`) stay |
| `replay-v11.test.ts` | loop `78-93`: a second run on "full table without guide and bank" needs `run` to take the table. Do not touch `V11_META` or the folder |
| `approved-table.test.ts` | the id test reads `APPROVED.parts.keys()` with the prefix `element ` (`43-44`) |

---

## Shared Patterns

### Step clock
**Source:** `ball-save.ts:66`, `reactive-elements.ts:283, 396`, `game-session.ts:602`.
**Apply to:** all rule and presentation modules. No wall clock, no `Math.random`. The rules, the session and the lamps each count their own steps; never compare numbers from two of them.

### Listener records, `service()` writes, presentation reads
**Source:** `main.ts:211-216`, `reactive-elements.ts:473`, `presentation-observer.ts:60-63`.
**Apply to:** target hits, hold, release, bank reset.

### No allocation per step or frame
**Source:** pooled snapshots `planck-world.ts:749-762`, index loops, typed arrays `flash.ts:101-106`, reused output objects `table-renderer.ts:308, 330`.
**Apply to:** everything called from `onFixedStep`, `onPostStep` or `draw`. Events are pooled: copy the scalars out (`cue-queue.ts:12-13`).

### Read-only slices
**Source:** `Pick<...>` types, `lamps.ts:75-86`, `presentation-observer.ts:74-96`, `game-session.ts:207`.
**Apply to:** each new reader. It names the getters it uses, so test fakes stay small.

### Input checks
**Source:** `award()` `game-session.ts:958-962`, `applyImpulse` `planck-world.ts:876`, `resolve()` `fail(...)` `74-83`.
**Apply to:** `holdBall`, `releaseBall`, `setElementEnabled`, new points and new element types.

### Comments
Doc blocks name the decision or finding (D-nn, plan, review id), give the unit, and say where a number came from. Copy the tone of `tuning.ts` and `lamps.ts`.

---

## No Analog Found

Use the RESEARCH pattern. Do not bend one of the rows below into it.

| What | Why nothing here fits | Use |
|---|---|---|
| Swept test of the ball's path against a line or a cup without a fixture (spinner, orbits, saucer) | All rules react to bus events. `sweptEscaped` in `containment.ts` compares a path with walls, but it is a test tool, uses the ball's radius, and gives no direction | RESEARCH Pattern 1, Pattern 6. The rules must keep the last position per ball id and forget it after a serve, release or new id |
| `setElementEnabled` with `fixture.setFilterData` | The table never changes after construction, and no filter is used anywhere | RESEARCH Pattern 2, Pattern 3 |
| `holdBall` / `releaseBall` with `setActive` | No body is ever switched off. `setTransform` is used once, for a bat at construction (`planck-world.ts:619`) | RESEARCH Pattern 4, Pitfall 6 |
| Spin rate with decay | The other motions are countdowns or fades of a fixed length | RESEARCH Pattern 5, numbers in "Spinner" |

Partly new, with a form to follow: a voice pool with priorities, a lamp with a level of its own, and a shockwave ring in another color (Traps 5 to 7).

---

## Open points for the planner

1. **Who owns the new rule modules.** RESEARCH draws them under `ReactiveElements`. Tilt, serve and lost ball are known to `GameSession`, which today reaches the rules only through `isLive()` and the composition's `resetLights()` call. The bank must rise on `serveBall()` but not on `reServe()`, and D-10 and D-19 need session state. So a way from session to rules is needed, for example counters the rules compare in `service()`, or an optional collaborator in `GameSessionOptions`. With counters the order `reactive.service()` before `session.service()` delays the reaction to a serve by one step.
2. **`ReactiveElements` or a file beside it.** It has 507 lines. A separate class with its own `service()` must be called in all compositions, which is one line once `composeGame` is in use everywhere.
3. **Copies left out of D-34** (game-e2e, skill-shot-e2e, presentation.determinism): move them too, or list them as places to wire by hand.
4. **`skill-shot-e2e.test.ts:308-320`** takes any bus contact with a sling for a switch. RESEARCH reports that it fails with the bank in place. The fix belongs in the test's idea of a switch (`SWITCH_KINDS`, `78`, and `154-157`), not in the rule.

---

## Metadata

**Analog search scope:** `src/{game,app,physics,table,render,audio,ui,sim,sandbox,harness,control}`, `scripts/`, Vitest configs
**Files read or searched:** about 60
**Not run:** no test, build or typecheck was run for this document. The `composeGame` signature is a proposal and was not compiled
**Pattern extraction date:** 2026-12-24
