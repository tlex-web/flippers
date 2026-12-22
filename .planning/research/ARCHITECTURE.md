# Architecture Research

**Domain:** v1.1 "Rescale & Progression": integration with the shipped v1.0 pinball codebase
**Researched:** 2026-12-22
**Confidence:** HIGH for what the code does today, MEDIUM for the proposed designs (mechanisms probed, designs not built)

Evidence tags: **[code]** read in the source, **[measured]** run in a scratch copy, **[estimate]** hand calculation, **[proposal]** a design recommendation. No web sources were used. Paths are relative to `src/`; line numbers are for commit `2b217ec`.

## Decisions in brief

1. **Hold the ball's mass constant while shrinking it.** All launch, nudge and kick-threshold constants are absolute impulses. At constant density a 0.125 m ball plunges at 30.6 m/s instead of 11.9.
2. **Make the radius one build-time knob**, and pin the proof box to its own 0.2 m radius.
3. **Shrinking the ball does not by itself open up root shots.** The slings must move in the same phase.
4. **New elements stay in the table spec.** Two need new `PhysicsWorld` methods (drop targets, saucer); the spinner needs none.
5. **Fix `addBall` before multiball.** Today it steps the whole world once, so adding a ball moves every other ball twice.
6. **Missions are a pure step-clock module inside `GameSession`**, like `SkillShot`. Multiball is a ball count, not a new `GameState`.

## System Overview

```
 keys -> input latches -> onFixedStep (main.ts:283-324)
                          flippers, plunger, start, nudge, session.tick()
                                   |
                                   v
                    PhysicsWorld.step()  (planck-world.ts, only Planck importer)
                    + setElementEnabled   NEW   drop targets
                    + holdBall/releaseBall NEW  saucer
                                   |
                                   v
   onPostStep (main.ts:332-345), fixed order:
   1 router.dispatch()      listeners record and award, never touch the world
   2 reactive.service()     kicks + NEW bank, saucer, spinner world writes
   3 session.service()      drains, serves + NEW ball set, missions, multiball
   4 observer.observe()     diffs getters -> audio/effect cues
   5 lamps.update()  6 effects.tick()  7 flash.tick()
                                   |
                                   v
              renderer / HUD (read-only, interpolated)
```

The rule to preserve: **listeners record, `service()` writes the world, presentation only reads.** Every new element fits it.

### Component Responsibilities

| Component | Status | v1.1 responsibility |
|---|---|---|
| `physics/constants.ts` | modified | Radius knob, constant-mass density |
| `physics/planck-world.ts`, `physics/types.ts` | modified | Per-world radius, fixture lookup by element id, enable/disable, hold/release, safe `addBall` |
| `table/spec.ts`, `table/resolve.ts` | modified | New kinds and positions, derived plunger rest, sling/lane refit |
| `game/drop-target-bank.ts`, `game/saucer.ts`, `game/spinner.ts` | **new** | Pure state per element, no world handle |
| `game/reactive-elements.ts` | modified | Owns those three, applies their world writes in `service()` |
| `game/mission-engine.ts`, `game/missions.ts` | **new** | Pure engine; missions and ranks as data |
| `game/multiball.ts` | **new** | Lock, start, jackpot and end rules |
| `game/game-session.ts` | modified, largest change | Ball set instead of one active ball |
| `game/best-rank.ts` | **new** | Saved best rank, separate key |
| `game/skill-shot.ts`, `game/ball-save.ts`, `game/bonus.ts`, `game/tuning.ts` | modified | Ball-aware inputs, new switch kinds, new values |
| `sandbox/compose.ts` | **new** | One shared composition for `main.ts` and the end-to-end tests |
| `render/*`, `ui/hud.ts`, `audio/*`, `app/cue-queue.ts` | modified | New kinds, cues, lamps, status lines |
| `harness/soak.ts` | modified | Radius-relative slop, multi-ball drive and checks |

## Part 1: the rescale

### What adapts automatically [code]

These import `BALL_RADIUS_M`, so they follow a change of radius:

- Sub-step travel limit and cap (`physics/planck-world.ts:93,105`), default ball radius (`:607`).
- Arc tessellation (`table/resolve.ts:28,93`). Vertex counts change, so traces change too.
- Chute-exit test for the ball save (`game/ball-save.ts:69`).
- Kick strength: `ballMass(b.radius) * dv` (`game/reactive-elements.ts:413`), so kick **speeds** hold.
- Ball drawing, contact-flash and kinetic-energy scaling, soak clearances (`harness/soak.ts:323,425`).
- Bumper radius, `1.1 * BALL_RADIUS_M` (`table/spec.ts:231`). **Probably unwanted**: bumpers would shrink with the ball. Recommend fixing it at 0.22 m.

### What needs recalibration: code

| Item | Where | Why |
|---|---|---|
| Plunger impulses 0.4 / 1.5 | `physics/constants.ts:245,253` | Absolute kg m/s; speed goes as 1/mass |
| Nudge and ball-search impulse 0.15 | `game/tuning.ts:111,196` | Same |
| Sling strike threshold 0.02 | `game/tuning.ts:57` | Same; also the contact-flash threshold |
| `PLUNGER_REST.y = 6.2` | `table/spec.ts:216` | Equals `HEIGHT_M - 0.2`; a smaller ball spawns in the air. Derive it. |
| Chute 0.5 m, rollover lanes 0.5 m, orbits, inlanes | `table/spec.ts:200-350` | Absolute widths sized for a 0.4 m ball |
| Slings, funnel, trough, hinges | `table/spec.ts:297-355` | Root-shot and trap geometry |
| Bat length 0.5, half-width and tip 0.07, capsule parts | `physics/constants.ts:114`, `physics/planck-world.ts:80-83` | Bat stays; its thickness relative to the ball changes cradle feel |
| `FLIPPER_MAX_ANGULAR_SPEED = 96` | `physics/constants.ts:209` | Chosen so the sub-step cap is 4 at r = 0.2; the cap becomes 6 at 0.15 and 7 at 0.125 [estimate] |
| `CONTACT_SLOP = 0.05` | `harness/soak.ts:207` | A quarter of 0.2; make it `0.25 * r` |

**Use constant mass because it separates geometry from launch feel.** Measured at each radius, 0.1257 kg being today's mass:

| r (m) | bat/ball | Full plunge, constant density | Nudge, constant density | Full plunge / nudge, constant mass |
|---|---|---|---|---|
| 0.20 (today) | 2.5 | 11.9 m/s | 1.19 m/s | 11.9 / 1.19 |
| 0.15 | 3.3 | 21.2 | 2.12 | 11.9 / 1.19 |
| 0.125 | 4.0 | 30.6 | 3.06 | 11.9 / 1.19 |
| 0.10 | 5.0 | 47.7 | 4.77 | 11.9 / 1.19 |
| 0.09 | 5.6 | 58.9 | 5.89 | 11.9 / 1.19 |

Write the density as `(0.2 / BALL_RADIUS_M) ** 2`, which is exactly 1 at r = 0.2. The form `0.04 / (r * r)` evaluates to 0.9999999999999998 there, and that alone changed a seeded drop result [measured].

### What needs recalibration: tests

Default suite, 1,523 tests, run in the scratch copy [measured]. Counts exclude one particle test that timed out under full-suite load and passes when run alone.

| Change | r = 0.15 | r = 0.125 | r = 0.09 |
|---|---|---|---|
| Radius only | 27 fail | 30 fail | 39 fail |
| Radius + constant mass + derived plunger rest | 17 fail | 22 fail | not run |

With constant mass, `game.determinism` and the skill-shot anchor (62-step hold reaches rollover 401) **pass unchanged** at 0.15 and 0.125. `sandbox/plunger-e2e.test.ts` passes at 0.15 but has 3 failures at 0.125.

What still fails and why:

- **Literal radius or derived numbers:** `app/collision-router.test.ts`, `game/ball-save.test.ts`, `physics/substep.test.ts`, the hint-timing test in `sandbox/skill-shot-e2e.test.ts` (the ball now settles for 16 to 25 steps after a serve).
- **Calibrated geometry:** `harness/root-shot.test.ts`, `harness/sling-pinch.test.ts`, `harness/flipper-feel.test.ts`, `game/ball-search.table.test.ts` (hinge pocket), `game/reactive-table.test.ts` (seeded drops).
- **Cause not investigated:** the `sandbox/plunger-e2e.test.ts` failures above, some of `sandbox/game-e2e.test.ts`, and one test in `physics/sensor-event.test.ts` at 0.125.
- **Proof-box calibration:** `physics/planck-world.smoke.test.ts`, and `harness/flipper-tunnel.test.ts` at r <= 0.10.

The tunnelling failure at r <= 0.10 is **not** a shipping regression. Only the control with CCD off goes red, because its 92 m/s window was tuned for a 0.2 m ball. The shipping configuration (CCD and sub-stepping on) stays green at 0.10 and 0.09 [measured].

Not covered: the four `*.gate.test.ts` soaks were not run, and `sandbox/presentation.determinism.test.ts` never got past its setup in the full-suite runs (it passes alone at r = 0.2). Both need a run at the chosen radius.

Tests that hard-code the radius or duplicate the mass formula: `game/reactive-elements.test.ts:45`, `harness/flipper-feel.test.ts:58-62`, `harness/stability.test.ts:42-46`, `control/plunger-controller.test.ts:34`, `game/game-session.test.ts:168`, `game/skill-shot.test.ts:30`, `sandbox/presentation-observer.test.ts:921`.

### Geometry facts for the refit [measured]

**Root strip** (flips from the inner bat that clear, `root-shot.test.ts` metric):

| r (m), constant mass | Clear today | Clear with slings removed |
|---|---|---|
| 0.20 | 10/139 (7%) | 118/139 (85%) |
| 0.15 | 6/168 (4%) | 131/168 (78%) |
| 0.125 | 46/198 (23%) | 151/198 (76%) |
| 0.10 | 63/198 (32%) | 146/198 (74%) |
| 0.09 | 29/168 (17%) | 117/168 (70%) |

At 0.15 the shot is no better than today, and the gain is not steady as the ball shrinks. The slings are the blocker. The test's sampling window is in absolute metres, so compare shares, not counts.

**Gaps:**

| Gap | Size | Meaning |
|---|---|---|
| Between bat tips | 0.585 m resting, 0.597 raised | Stays fixed while the ball shrinks: 1.5 ball widths today, 3.3 at r = 0.09. The comment at `spec.ts:358` says about 0.46 m and is out of date. |
| Funnel end to trough top | 0.251 m | A ball of r <= 0.125 fits through it |
| Raised bat to trough | 0.170 m | A ball under r = 0.085 could get behind the trough. **Treat 0.09 as the floor.** |
| Funnel to bat | 0.118 resting, 0.092 raised | Closed to every candidate |
| Bumper to bumper | 0.461 and 0.560 m | Grows if bumpers shrink with the ball |

The clearance and wedge rules (`spec.ts:150-157,364-366`) are written against `2r`, so gaps that were safely "too small to enter" can become enterable. Re-check every pair under 0.45 m.

**Trapped balls:** with dead flippers, 3 of 120 seeded drops stuck at r = 0.2 and 9 of 120 at r = 0.09, all in the hinge pockets near (0.70, 5.3). A player can flip these free; a tilted ball relies on ball search.

### Playing candidate sizes without a fork [proposal]

**Use one build-time constant because about ten constants are derived from the radius at module load**, so a runtime `?ball=` parameter would leave them stale.

```typescript
// vite.config.ts and vitest.config.ts
define: { __BALL_RADIUS_M__: JSON.stringify(Number(process.env.BALL_R ?? 0.2)) }

// physics/constants.ts
declare const __BALL_RADIUS_M__: number;
export const BALL_RADIUS_M = __BALL_RADIUS_M__;
export const BALL_DENSITY = (0.2 / BALL_RADIUS_M) ** 2; // constant 0.1257 kg
```

- `BALL_R=0.125 npm run dev` plays one size; separate ports or output folders compare several side by side.
- The same variable runs the test suite at that size.
- Remove the knob once the size is chosen.
- Not yet built or tested in this repo.

**Compare in two rounds.** Round one plays 0.125, 0.11 and 0.09 on the current layout to choose a range. Round two refits the slings and lanes for the leading size, then checks one step either side. Judging sizes only on the unrefitted table would judge the slings, not the ball.

**Pin the proof box.** `PROOF_BOX_SPEC` can stay byte-identical and still change behaviour, because its worlds take the global radius and the global sub-step limit. Add `ballRadius` to the `PlanckWorld` options, make the sub-step limit an instance field derived from it, and have proof-box tests pass 0.2. Keep separate table-level tests at the shipped radius, or the shipped ball loses its tunnelling proof.

## Part 2: new table elements

All three are entries in `TABLE_SPEC`, resolved once by `resolve()` like everything else. Adding an `ElementKind` (`table/spec.ts:30-31`) also requires:

- `render/flash.ts:47`, `sandbox/debug-draw.ts:91`, `render/static-layer.ts:441-488` (exhaustive switch), `render/table-renderer.ts:359-388`
- `SwitchKind` (`game/reactive-elements.ts:117`) and the bonus counters (`game/bonus.ts`)
- cues (`app/cue-queue.ts:29-69`), sound recipes, effects, HUD status codes
- lamps: a fixed table with `LAMP_COUNT = 9` (`render/lamps.ts:99`)

### Drop targets: a collider that comes and goes

- **Spec:** one solid element per target, always present in the resolved table.
- **Physics:** new `setElementEnabled(id, enabled)`. `buildTable` (`physics/planck-world.ts:431-475`) must keep fixtures by element id; today it discards them.
- **Mechanism:** use the fixture's collision filter (`setFilterData`). In a probe, a ball resting on the fixture woke and fell when it was disabled, and re-enabling caught a ball at 20 m/s [measured]. `setSensor(true)` left a resting ball asleep in mid-air, so avoid it.
- **Rules:** the listener records the hit and awards points; `service()` disables the collider.
- **Reset:** wait until no ball overlaps any target. Enabling a target under a ball pushed it out the far side [measured].
- **Containment:** `getBoundarySegments()` is a cached static list. The soak must skip segments of disabled targets, so expose the live state.
- **Drawing:** in the live pass, because the static layer is baked once per resize.

### Saucer: hold and eject

- **Spec:** a sensor circle.
- **Capture:** begin-contact fires once and carries no velocity. Record a candidate in the listener, then test centre distance and speed each step in `service()`, so fast balls roll over.
- **Physics:** new `holdBall(id, x, y)` and `releaseBall(id, vx, vy)`, called only between steps.
- **Mechanism:** move the body to the centre, zero its velocity, `setActive(false)`. A held ball stayed exactly in place for 240 steps and left cleanly on reactivation [measured]. Other balls pass through it.
- **Trap:** reactivating re-fires begin-contact on the saucer sensor [measured]. Ignore the ejected ball until it has left the saucer.
- **Exemptions:** a held ball must be skipped by nudge, ball search and resting tests.
- **Tilt:** a ball held for a mission must still be ejected when the game tilts, even though scoring is off (`isLive()` is false). A ball locked for multiball stays locked.

Do not hold a ball with repeated impulses (it jitters) or by removing and re-adding it (new id, plus the `addBall` problem in Part 3).

### Spinner: no physics body

- **Spec:** a sensor segment across an orbit lane.
- **Rules:** on contact, read the ball's speed from `getBalls()` in `service()` and set the spin rate. The rate decays on the step clock and scores once per half turn.
- **Drawing:** expose previous and current angle, and interpolate like the bats.
- **Decision needed:** a full plunge falls down the left orbit, and `SkillShot.resolve` treats **any** first switch as ending the skill shot (`game/skill-shot.ts:96`). Recommend the right orbit, after checking that weaker plunges do not fall through it; otherwise exempt the spinner from the skill shot.

## Part 3: what assumes one ball

### Rules

| Assumption | Where [code] | Change |
|---|---|---|
| One `active` ball id | `game/game-session.ts:254` | A small ball set with a role each: live, held, locked |
| One drain slot per step | `:257`, `:1024-1026` | Per-step drain list; two drains in one step lose one today |
| Drains of other balls are ignored | `:1025` | That ball would never be removed |
| Any drain ends the ball | `:451-479` | End the ball only when no live or held ball remains |
| Backstop save and kickback grace track one ball | `:458,492-520,734-744` | Per ball, or a multiball-wide save. Recommend a timed save for all balls at multiball start |
| Plunger launches `activeBallId` | `:928`, `sandbox/main.ts:302-308` | Launch whichever live ball rests in the plunger zone |
| Resting, hint and save tests read one ball | `:600-618,679-698,918` | Read the ball in the plunger lane |
| Tilted ball search tracks one ball | `:635-676` | Count still steps per ball |
| Serving resets skill shot, counters and save | `:989-1001` | A serve after a lock is the same ball number, so it needs its own path |
| Nudge loops over all balls | `:574-578` | Already works; skip held balls |
| Skill shot resolves on any ball's switch | `game/reactive-elements.ts:128` | Pass `ballId` through `onSwitch` |
| One queued ball per kicker | `game/reactive-elements.ts:250` | Two balls on one bumper in a step: the second is dropped |
| Cooldowns shared by all balls | `:427`, `:492` | A second ball within 0.25 s does not score a rollover. Key by element and ball |

### Physics, presentation and tests

| Assumption | Where [code] | Change |
|---|---|---|
| **`addBall` steps the whole world once** | `physics/planck-world.ts:676-709` | See below |
| Interpolation pairs by index, and removal swaps the last ball in | `render/interpolate.ts:58-59`, `physics/planck-world.ts:645-666` | The surviving ball is uninterpolated for one step. Pair by id |
| Soak adds and tracks one ball | `harness/soak.ts:529,603` | Two-ball drive, per-ball previous position, ball-to-ball overlap check |
| Determinism trace samples one ball | `sandbox/game.determinism.test.ts:272,321` | Sample all balls, sorted by id |
| HUD shows one status and "BALL n / 3" | `ui/hud.ts` | Add mission, rank and multiball lines |
| Shake is event-driven, trauma capped at 1 | `render/shake.ts` | Works; tune by eye for two balls |
| Camera | none exists (`render/view-transform.ts` fits the whole table) | Nothing to change |
| Ball and shadow drawing loop over all balls | `render/table-renderer.ts:836-850,982-1003` | Nothing to change |

### The `addBall` hazard [measured]

To arm collision detection for a new ball, `addBall` runs a hidden full-length world step. With another ball in play, that ball moved 0.041 m in one step instead of 0.021, and a rising bat turned 0.515 rad instead of 0.255. The other ball's collision events in that step are discarded, and the bats move without sub-stepping.

Today no other ball ever exists at that moment. In v1.1 a save re-serve during multiball would hit it.

**Recommended fix:** prime only when no other ball exists. This keeps every single-ball replay bit-identical. The case priming guards against (Planck issue #167) did not reproduce in the installed Planck 1.5.0: 0 of 1,600 unprimed balls tunnelled a static edge on their first steps, at 10 to 120 m/s and r = 0.2 and 0.1. That probe covered a static edge only, so add a permanent test against the real table and moving bats.

## Part 4: missions, ranks and multiball

### Pattern: pure engine, missions as data [proposal]

**What:** a step-clock module with no world handle, clock or random source, composed by `GameSession` like `SkillShot`, `BallSave` and `TiltMeter`.
**Why:** the switch stream already reaches `GameSession.onSwitch` (`game/game-session.ts:707`) after cooldowns, thresholds and the `isLive()` gate, so the engine needs no new event path and inherits determinism.
**Trade-off:** missions are limited to the goal types the engine knows. That is the right limit for a handful of missions.

```typescript
type Goal =
  | { kind: "hits"; switch: SwitchKind; count: number }
  | { kind: "bank"; count: number }
  | { kind: "spins"; count: number };

interface MissionDef {
  readonly id: string;
  readonly goals: readonly Goal[];      // completed in order
  readonly timeoutSteps: number | null; // fixed steps, never milliseconds
  readonly points: number;
  readonly rankProgress: number;
}

interface MissionState { // plain and serialisable
  active: number; goal: number; progress: number;
  stepsLeft: number; rank: number; rankProgress: number;
}
```

- **Inputs:** `onSwitch(kind, id, ballId)`, bank complete, saucer captured, spinner half turn, `tick()`, ball ended, game started.
- **Outputs:** points through the existing `award()`, and read-only getters for lit shots, progress and rank.
- **Saucer:** the engine or multiball module decides what a capture means. `Saucer` only holds and ejects after a set number of steps.
- **Tests:** feed a list of events and compare the final state; no physics world needed. Add an end-to-end replay at 60, 120 and 144 Hz.
- **Presentation:** lamps, HUD and observer compare getters each step, as they do now. No callbacks from the engine into rendering.

### Rank

- Current rank lives in `MissionState` and resets in the new-game path.
- Best rank gets its own key, for example `flippers.bestrank.v1`, with the same guarded read and write as `game/high-score.ts`. Do not extend `flippers.hiscore.v1` (`:36`); saved scores would need migrating.

### Multiball

- **Do not add a `GameState`.** `state === "playing"` gates scoring, lamps, HUD and saves. Expose `isMultiball()`, meaning two or more live balls.
- **Flow:** saucer captures ball A and locks it; ball B is served to the plunger; B enters the saucer; A is ejected at once and B after a short delay. A is held still during the serve, but use the `addBall` fix anyway.
- **End:** when one live ball remains, jackpot turns off and play continues on the same ball number.
- **Rule to settle in requirements:** what happens to a locked ball when B drains. Recommend that it stays locked for the next ball, and is removed at game over and new game.

## Data flow changes

1. **Drop target:** contact, listener awards and records, `reactive.service()` disables the collider, bank completion reaches the mission engine, reset is queued until clear.
2. **Saucer:** contact, candidate, speed test in `service()`, `holdBall`, session chooses mission or lock, delay in steps, `releaseBall`.
3. **Spinner:** contact, speed read in `service()`, per-step decay, half turns score and feed missions.
4. **Drain:** contact, append to the drain list, `session.service()` removes each ball, then checks whether any ball remains.

## Suggested build order

| # | Phase | Contents | Why here |
|---|---|---|---|
| 1 | Neutral groundwork | Radius knob, constant-mass density, derived plunger rest, per-world radius with the proof box pinned at 0.2, radius-relative slop, tests import the radius, shared composition function | All changes leave r = 0.2 bit-identical, so existing replays prove the refactor before anything moves |
| 2 | Rescale and refit | Play candidates, choose the size, fix bumper size, refit slings, lanes, drain gap and hinge pockets, **reserve space for the bank, saucer and spinner**, recalibrate suites, run all four soaks | Every later shot depends on this geometry; placing elements now avoids a second refit |
| 3 | New elements | Spinner, then drop targets, then saucer | Rising physics risk: no new method, then enable/disable, then hold/release |
| 4 | Missions and ranks | Engine, mission data, lamps, HUD, best rank | Needs all three elements as goals; the saucer starts missions |
| 5 | Ball-set refactor | Ball roles, drain list, `addBall` fix, per-ball cooldowns, interpolation by id, two-ball soak | No player-visible change, so single-ball replays can prove it |
| 6 | Lock, multiball, jackpot | Lock flow, multiball save, jackpot, tilt and game-over cases | Needs the saucer (3), mission hooks (4) and ball set (5) |

This follows the agreed milestone order; phases 1 and 5 are preparation steps added to it. If the roadmap needs fewer phases, merge 5 into 6, but keep 1 separate from 2: mixing refactoring with retuning would leave no way to tell a bug from a deliberate change.

**Needs deeper research when planned:** phase 2 (sling geometry and drain rate) and phase 6 (save and lock rules). Phases 1, 3 and 4 follow patterns already in the code.

## Anti-Patterns

| Mistake | Why it is wrong here | Instead |
|---|---|---|
| Changing the radius without touching mass | Launches up to five times faster; feel and geometry change together | Constant mass first |
| Trusting "proof box unchanged" because its data is | It uses the global radius and sub-step limit | Pin its radius |
| Re-baselining failing tests in bulk | Some fail on literals, others flag real traps or blocked shots | Sort by cause using the lists above |
| Toggling colliders inside a collision listener | Breaks record-then-service and can alter a step in progress | Write only in `service()` |
| Multiball as a `GameState` | Turns off everything gated on `"playing"` | A derived ball count |
| Mission timers in milliseconds | Breaks replays across refresh rates | Fixed steps |

## Performance

A smaller ball raises the sub-step count: at normal bat speed from 2 to 3 at r = 0.09, with the cap rising from 4 to 9 [estimate]. A second ball adds little by comparison. Frame time was not measured; check it in phase 2 at the chosen size.

## Internal Boundaries

| Boundary | Communication | Notes |
|---|---|---|
| Rules and physics | `PhysicsWorld` only | Three new methods; Planck stays in one file |
| `ReactiveElements` and `GameSession` | `RuleHooks`, `ScoreGate` | Add `ballId` to `onSwitch`; add bank, saucer and spinner hooks |
| `GameSession` and `MissionEngine` | Direct calls, one way | Engine never calls back |
| Rules and presentation | Read-only getters compared each step | Unchanged |
| Browser storage | Guarded read and write | One new key |

## Confidence and gaps

| Area | Level | Reason |
|---|---|---|
| Radius dependencies, single-ball list | HIGH | Read in code, cross-checked by test runs |
| Constant mass | HIGH for launch and nudge speeds, MEDIUM overall | Measured; how it feels is untested |
| Fixture toggle, hold/release | MEDIUM | Probed in small Planck worlds, not in the adapter |
| `addBall` fix | MEDIUM | Problem measured; fix not built |
| Mission design, build order | MEDIUM | Follows existing patterns; not prototyped |

**Open:**
- No candidate has been played. Size, bat thickness and gravity feel need a human.
- Drain rate at small radii is unmeasured; the drops above used dead flippers.
- The four soaks and presentation determinism have no result at small radii.
- Two-ball collisions with fast bats are untested.
- `render/particles.ts` and the audio recipes were not reviewed in detail.

## Sources

- The repository source at commit `2b217ec`, and Planck 1.5.0 as installed.
- Scratch-copy runs on 2026-12-22: the default test suite at four radii, constant-mass runs at three, `root-shot` at five radii with both mass rules, and targeted probes of `addBall`, fixture filters, `setActive` and table gaps. The project source was not modified.

---
*Architecture research for: v1.1 Rescale & Progression*
*Researched: 2026-12-22*
