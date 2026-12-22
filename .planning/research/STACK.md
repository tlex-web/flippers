# Stack Research

**Domain:** v1.1 "Rescale & Progression" for a shipped browser pinball game (ball rescale, drop targets, saucer, spinner, missions/ranks, ball lock, 2-ball multiball, jackpot)
**Researched:** 2026-12-22
**Confidence:** HIGH for physics APIs, settings and versions (source read plus executed probes); MEDIUM where marked

**How claims are marked**
- **[V-src]** read in the installed `node_modules/planck/src` (1.5.0) or in this repo
- **[V-run]** measured by a throwaway probe against the installed package or a scratch copy of this repo (nothing in the repo was changed)
- **[V-doc]** official docs, npm registry or GitHub
- **[A]** assumed or a judgement call; confirm in the phase

## Verdict

**Add no dependencies.** Every new element is covered by Planck 1.5 calls that fit behind the existing `PhysicsWorld` interface, and missions, ranks and multiball are plain TypeScript.

| Question | Answer |
|---|---|
| New runtime dependency? | No |
| Two-ball contact | Works today. Both balls are bullets, and Planck does bullet-vs-bullet CCD |
| Drop target | One fixture per target, toggled with `fixture.setFilterMaskBits(0 / 0xffff)` between steps |
| Saucer | Sensor to capture, `body.setStatic()` to hold, `body.setDynamic()` + `applyLinearImpulse` to eject |
| Spinner | Sensor plus simulated spin. Not a jointed body |
| Smallest ball the engine allows | Far below anything playable (clean at r = 0.03 m). The real limits are mass-based tuning, sensor misses and sub-step count |
| Missions / FSM / tuning library | None |
| TypeScript 5.9.3 pin | TS 7 is still blocked by typescript-eslint. 6.0.3 is allowed but gives one compile error here. Stay on 5.9.3 |

**Three things in the current code must change or be decided before multiball or the rescale:**
1. `addBall()` steps the whole world once to "prime" CCD, so serving ball 2 makes ball 1 jump two steps' worth of travel. The priming is based on a misread issue (see below).
2. Launch, nudge and sling thresholds are absolute impulses. Shrinking the ball at constant density multiplies the resulting speeds (4x at half the radius).
3. Sensors get no CCD, so a smaller, faster ball can skip a thin sensor line.

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Recommendation |
|------------|---------|---------|----------------|
| Planck.js | 1.5.0 installed; **1.5.1** latest (2026-10-12) | Physics | Bump to exactly `1.5.1` as the first, separate commit of the rescale phase. Optional: no v1.1 feature needs it |
| TypeScript | 5.9.3 (latest 7.1.2) | Language | Keep the pin |
| Vite | 8.1.4 installed (latest 8.4.5) | Dev server, build | Bump to exactly `8.1.7`: `npm audit` reports critical dev-server advisories for 8.0.0–8.1.6 |
| Vitest | 4.1.10 (latest 5.1.2) | Tests | Keep. A major bump gives this milestone nothing |
| ESLint / Prettier / jsdom | 9.39.5 / 3.9.5 / 31.0.1 | Tooling | Keep |
| Canvas 2D, Web Audio | native | Rendering, sound | Unchanged. New elements are more draw calls and voice recipes |

**Why 1.5.1 is worth taking early [V-doc, V-run].** It stops `World.step()` throwing from the TOI solver when a body goes non-finite, and fixes duplicate contact ids in edge/chain-vs-polygon manifolds (#315). Its changelog warns that such contacts may not replay bit-identically. In a scratch copy, 1.5.1 gave the same results as 1.5.0: 1,519 tests passed, plus the 4 presentation-determinism tests (run separately with a longer hook timeout) and all 4 soak gates. The rescale recalibrates the gates anyway, so this is the cheapest moment. The adapter comments and `flipper-response.test.ts` name `planck@1.5.0` and need the new version.

### Supporting Libraries

None. See "What NOT to Use".

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| Vite env variable | Ball-size builds to play side by side | `BALL_RADIUS_M = Number(import.meta.env.VITE_BALL_RADIUS_M ?? <default>)`, then one `vite build --outDir dist/rNNN` per size. Type-checks and builds distinct bundles in a scratch copy [V-run]. Remove the hook once the size is picked |
| Vite HMR constants | Feel tuning | The existing `constants.ts` / `tuning.ts` pattern is enough |

## Planck APIs per Element

All of these belong inside `src/physics/planck-world.ts`, the only file allowed to import `planck`. The interface names below are suggestions [A].

### 1. Ball-to-ball contact (multiball)

**No new API is needed.** `addBall` already sets `bullet: true`, and `normalizeContact` already emits `"ball-ball"` events.

**What bullet-vs-bullet CCD does**
- `Solver.solveWorldTOI` skips a contact only when *both* bodies are non-bullet dynamics. Two bullets, or one bullet and one plain body, both get a time-of-impact solve [V-src].
- The Planck docs and Box2D 2.4 docs agree: "Bullets will perform CCD with both static and dynamic bodies" [V-doc].
- **Do not apply Box2D v3 docs here.** The current box2d.org body reference says bullets do *not* do CCD against other bullets. That is v3; Planck is a 2.4 port [V-doc].

Head-on passes with no contact, out of 400 [V-run]:

| Radius, speed of each ball | bullet/bullet | bullet/plain | plain/plain |
|---|---|---|---|
| 0.2 m, ±60 m/s | 0 | 0 | 126 |
| 0.1 m, ±30 m/s | 0 | 0 | 66 |
| 0.0885 m, ±30 m/s | 0 | 0 | 106 |

**Behaviour to expect**
- Ball-ball restitution is the max of the pair (0.35). Below 1 m/s closing speed there is no bounce at all: 0.9 m/s in gives 0 out, 2 m/s gives 0.7 [V-run].
- Two balls settled in a V go to sleep with zero residual speed, and a two-ball run replays identically [V-run].
- TOI work is capped at 8 sub-steps per contact (`maxSubSteps`) [V-src].
- Cost is not a concern: two balls with both bats flapping took under 0.5 ms per fixed step on a loaded machine [V-run].

**Fix `primeBallCcd` first**
- It calls `world.step(FIXED_DT)` on the *whole* world. With ball 1 in play, adding ball 2 moved ball 1 by 0.0300 m in that fixed step instead of 0.0151 m [V-run]. Flippers advance too. Single-ball play hides this.
- The cited reason, planck.js issue #167, was closed after the reporter traced it to their own spawn-sensor filtering, not to CCD [V-doc].
- Unprimed fresh balls did not tunnel: 0 of 400 in every case, r from 0.03 to 0.2 m, speeds up to 150 m/s, against a thin static edge [V-run].
- With priming disabled in the scratch copy, one test failed: `sling-pinch.test.ts` (right bat worst ratio 1.977 against a 1.1 limit). So some calibration depends on the extra step.
- **Recommendation:** remove priming during the rescale, when the gates are recalibrated anyway. Investigate that sling-pinch failure rather than only re-baselining it. Fallback: skip priming whenever another ball is live.

### 2. Drop-target bank

**Use:** one solid fixture per target on the existing static table body, toggled by filter.

```typescript
fixture.setFilterMaskBits(0);      // dropped: balls pass, contacts are destroyed
fixture.setFilterMaskBits(0xffff); // raised (Planck's default mask)
```

| Option | Wakes a ball asleep on it? | Verdict |
|---|---|---|
| `fixture.setFilterMaskBits(0)` | Yes [V-run] | **Use.** Per fixture, refilters itself, keeps body and fixture order |
| `body.setActive(false)` | Yes [V-run] | Works, but acts on a whole body, so each target needs its own. It also lacks a lock guard: called mid-step it runs anyway [V-src] |
| `fixture.setSensor(true)` | **No. The ball hangs in mid-air** [V-run] | Avoid. It also keeps emitting begin-contact events |
| `body.destroyFixture()` | Yes [V-run] | Avoid. Recreating changes fixture order, which the determinism proofs rely on |

**Integration**
- The adapter does not keep fixture references today. `buildTable` must store them by element id for targets.
- Add an element kind such as `"target"` to `ElementKind`, and an interface method such as `setElementEnabled(id, enabled)`.
- Toggle in the `service()` step, never in a bus listener. That is the project's existing rule, and it lets the ball bounce off before the target drops: one post-solve, rebound -4.2 m/s from a 12 m/s hit, next ball passes [V-run].
- `getBoundarySegments()` feeds the containment harness and is static. A dropped target must not count as a solid boundary, or the soak reports false escapes.
- **Raising onto a ball** is gentle: the solver pushes it out with no added speed [V-run]. That push is a position correction, so still delay the reset until no ball overlaps the bank, as real tables effectively do [A].

### 3. Capture saucer (mission start, ball lock)

**Use:** a circle sensor for detection, then change the body type to hold.

```typescript
// capture, between steps
body.setTransform(Vec2(cx, cy), 0);
body.setStatic();                 // zeroes velocity, ignores gravity and impulses
// eject, between steps
body.setDynamic();                // mass and bullet flag survive
body.applyLinearImpulse(Vec2(m * vx, m * vy), body.getWorldCenter(), true);
```

| Hold method | Second ball hits it | Verdict |
|---|---|---|
| `setStatic()` | Bounces off, held ball moves 0 m [V-run] | **Use** |
| `setActive(false)` | Passes straight through [V-run] | Use only if the rules want an occupied saucer to be transparent |
| `setGravityScale(0)` | Knocks it 3.8 m away [V-run] | Avoid |
| Weld or mouse joint | not tested | Unnecessary; adds solver state |

**Integration**
- **Ejecting re-fires the sensor.** Changing type destroys contacts, so the overlap begins again and would recapture the ball [V-run]. The saucer needs a re-arm rule: ignore it until the ball has left, or a step-counted cooldown.
- `setStatic()` inside a contact callback is silently ignored because the world is locked [V-run]. Do it in `service()`. `world.queueUpdate()` exists, but the service step already covers this.
- `applyImpulse` on a static body is a no-op, so a nudge cannot dislodge a held ball [V-src].
- Gate capture on ball speed so fast shots skim over [A].
- A held static ball is a solid obstacle. Check that a second ball cannot rest wedged between it and a wall.
- Keep a locked ball in the world rather than using `removeBall` + `addBall`: it keeps its id and avoids the priming step.
- Suggested interface: `holdBall(id, x, y)` and `releaseBall(id, vx, vy)`.

### 4. Orbit spinner

**Use:** a sensor across the lane plus a simulated angle in the rules layer.

- A real spinner turns about an axis lying *in* the playfield, and the ball passes under it. A top-down 2D body can only turn about the axis *out of* the playfield, so it acts as a turnstile.
- A pivoted bar (`RevoluteJoint`) confirmed this: a 6 m/s centred ball came back at -1.6 m/s, and off-centre hits were deflected sideways by up to 1.8 m/s [V-run]. That ruins an orbit shot.
- Simulated: on begin-contact set spin rate from the ball's speed along the lane, decay it per fixed step, award points per half turn, and draw it as a foreshortened plate. This is a few lines of deterministic arithmetic.
- Sensor events carry `normalImpulse: 0`. Read speed from `getBalls()` by `ballId`.

### 5. Sensors and speed (rollovers, inlanes, spinner, saucer)

**Sensors are skipped by the TOI solver** [V-src]. They register only if a step ends with the ball overlapping. A thin line is reliably seen up to about `(2r + 0.02) / FIXED_DT`:

| Radius | Predicted safe speed | Misses at 30 m/s, of 1,000 [V-run] |
|---|---|---|
| 0.20 m | 50 m/s | 0 |
| 0.12 m | 31 m/s | 0 |
| 0.10 m | 26 m/s | 119 |
| 0.0885 m | 24 m/s | 211 |

The bat tip moves at 15 m/s, so a flipped ball can leave at roughly 20–24 m/s (tip speed plus 0.35 x closing speed) [A, arithmetic]. That is right at the limit for a real-proportion ball.

**Recommendation:** give fast-lane sensors depth. A `Box` sensor 0.10 m deep had no misses up to 32 m/s at r = 0.0885 [V-run]. The spec currently builds sensors as edges, chains or circles, so either use a closed loop with care (a chain is hollow) or add a box/polygon element. A saucer circle of R = 0.06 m was fine to 28 m/s.

## Settings and the Smallest Ball

`Settings` is exported from `planck` with static, mutable fields. Values were read at runtime from 1.5.0 [V-run]:

| Setting | Value | Effect on a smaller ball |
|---|---|---|
| `linearSlop` | 0.005 m | Allowed overlap. Fixed size, so relatively larger on a small ball |
| `polygonRadius` | 0.01 m (getter, 2 x `linearSlop`) | Skin on edges, chains and boxes. A resting ball sits 0.005–0.010 m off the line at any radius: 5% of r at 0.2 m, 6–7% at 0.09–0.10 m. Watch for a visible gap |
| `velocityThreshold` | 1.0 m/s | Below this, no bounce. Depends on speed, not size |
| `maxTranslation` | 2.0 m per step | Caps speed at 240 m/s at 120 Hz. Never reached |
| `maxRotation` | π/2 per step | Not relevant |
| `aabbExtension` | 0.1 m | Slightly more broad-phase pairs. Negligible |
| `maxLinearCorrection` | 0.2 m | Not relevant |
| `linearSleepTolerance` / `timeToSleep` | 0.01 m/s / 0.5 s | Unchanged |
| `maxSubSteps` / `maxTOIContacts` | 8 / 32 | Unchanged |
| `lengthUnitsPerMeter` | 1 | Leave at 1. In 1.5.0 `polygonRadius` ignores it, so scaling is inconsistent [V-src] |

**How they are configured:** `Settings.velocityThreshold = 0.5` before creating a world. They are process-wide, so a change affects every world and test in that process. **Recommendation: change none of them.**

**Engine floor:** balls of r = 0.03 m did not tunnel, and balls down to r = 0.015 m rested with zero jitter [V-run]. The comment in `constants.ts` saying to keep the ball near 0.3–0.5 m of scale is not a hard limit.

### What actually constrains the size

Matching the real 5.6 bat-to-ball ratio with the 0.5 m bat gives r of about **0.089 m**. Computed from the current constants and formulas [V-run]:

| r (m) | Ball mass (kg) | Full plunge (m/s) | Nudge Δv (m/s) | Sling minimum (m/s) | Sub-steps at flip | Sub-step cap |
|---|---|---|---|---|---|---|
| 0.20 (today) | 0.1257 | 11.9 | 1.19 | 0.16 | 2 | 4 |
| 0.14 | 0.0616 | 24.4 | 2.44 | 0.32 | 2 | 6 |
| 0.12 | 0.0452 | 33.2 | 3.32 | 0.44 | 3 | 7 |
| 0.10 | 0.0314 | 47.7 | 4.77 | 0.64 | 3 | 8 |
| 0.0885 | 0.0246 | 61.0 | 6.10 | 0.81 | 3 | 10 |

- **Convert impulses to speeds.** `PLUNGER_MIN/MAX_IMPULSE`, `NUDGE_IMPULSE`, `BALL_SEARCH_IMPULSE` and `SLING_MIN_IMPULSE` should be a target Δv times `ballMass(BALL_RADIUS_M)`. Bumper, sling and kickback kicks are already speeds. Do this first, at r = 0.2, and prove replays unchanged.
- Alternative: set `BALL_DENSITY` so mass stays 0.1257 kg. Fewer edits, but it hides the coupling. Prefer the conversion.
- **The sub-step cap scales automatically** but exceeds the "N ≤ 4" in the comments and any test that asserts it. N = 3 at a normal flip is affordable.
- **Mass ratio:** Planck's docs warn above 10:1. The bat is about 0.081 kg, so r = 0.0885 is about 3:1. Fine.
- `BUMPER_RADIUS_M`, arc tessellation and the wedge/clearance rules derive from the ball radius. Fixed gaps (chute 0.5 m, drain, lanes) do not, and need the layout refit.

## Missions, Ranks, State and Tuning

**Plain TypeScript.** [A, design judgement]
- Missions: a typed `readonly` data table (id, lit shots, goal count, award) plus one small engine class fed by the existing `RuleHooks.onSwitch`. This matches `SkillShot`, `BallSave` and `BonusCounters`.
- State: discriminated unions with `switch`. `noFallthroughCasesInSwitch` is on; add a `never` check for exhaustiveness.
- Timers: counted in fixed steps, never wall-clock, so replays stay bit-identical. This is the strongest argument against a library with its own scheduler.
- Best rank: a second `localStorage` key following the guarded `flippers.hiscore.v1` pattern.
- **Main integration cost:** `GameSession` tracks a single `active` ball and its drain listener ignores every other id. Multiball needs a set of live balls, with "ball over" only when the last one drains. `PhysicsWorld` itself is already N-ball.

## TypeScript Pin

- typescript-eslint 8.77.0 (latest) and its canary declare `typescript: >=4.8.4 <6.1.0` [V-doc]. **TS 7.x is still excluded.**
- TS 7.1 support exists only as an experimental project-service backend; tracking issue #10940 is open [V-doc].
- The exact 5.9.3 pin is therefore a choice. **6.0.3** is in range, but reports one error in this repo: `src/sandbox/main.ts(470,5)`, `HTMLElement.hidden` is now `string | boolean` and does not fit `Revealable` [V-run].
- **Recommendation:** stay on 5.9.3 for v1.1. Update the PROJECT.md note to "TS 7 blocked; 6.0.3 possible with a one-line type fix".

## Installation

```bash
# No new packages. Optional patch bumps, each in its own commit with full gates:
npm install --save-exact planck@1.5.1
npm install --save-dev --save-exact vite@8.1.7
```

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Filter-mask toggle | One static body per target with `setActive` | If targets ever need to move or animate physically |
| `setStatic()` hold | `setActive(false)` | If an occupied saucer should let the other ball through |
| Simulated spinner | `RevoluteJoint` bar | Only for a deliberate turnstile obstacle |
| Box-depth sensors | Swept segment test in the adapter from previous to current position | If lanes cannot spare 0.1 m of depth |
| Planck 1.5.1 | Stay on 1.5.0 | If the milestone wants zero engine change; nothing here depends on 1.5.1 |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| XState (5.33.5) | A handful of states; own scheduler and actor model fight the fixed-step clock | Discriminated unions + `switch` |
| Tweakpane (4.0.5) / lil-gui (0.21.0) | Live sliders on module constants need a refactor, since many values derive at load | HMR constants and per-size builds |
| ECS, event-emitter or rules-engine packages | The typed collision bus and `RuleHooks` already do this | Existing bus |
| `fixture.setSensor()` for drop targets | Leaves a sleeping ball floating | `setFilterMaskBits` |
| World changes in contact callbacks | Ignored or unsafe while the world is locked | The per-step `service()` |
| Editing `Settings` | Process-wide, and invalidates every gate | Tune constants |
| Box2D v3 docs as a reference | Different bullet rules | Planck docs or Box2D 2.4 docs |
| TypeScript 7.x | Outside the typescript-eslint range | 5.9.3 |

## Stack Patterns by Variant

**If the ball ends up at r ≥ 0.12 m:**
- Existing thin sensor lines are safe to about 31 m/s and can stay
- Because the overlap window is still longer than one step of travel

**If the ball ends up near r = 0.09–0.10 m:**
- Give orbit, spinner and rollover sensors depth, and add a sensor-miss check to the soak
- Because the safe speed (24–26 m/s) is about the fastest flipped shot

**If two balls are locked physically rather than one:**
- Add a second hold position; do not stack two static balls in one saucer
- Because overlapping static bodies do not separate until released, then push apart [A]

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| `planck@1.5.1` | This repo's tests and soak gates | All pass in a scratch copy [V-run] |
| `@typescript-eslint/*@8.77.0` | `typescript >=4.8.4 <6.1.0`, `eslint ^8.57 \|\| ^9 \|\| ^10` | Excludes TS 7 [V-doc] |
| `typescript@6.0.3` | This repo | One type error to fix [V-run] |
| `vite@8.1.7` | `vitest@4.1.10` | Patch bump; not run here [A] |

## Limits of This Research

- Probes used simple scenes. Layout, feel and traps at each radius still need the table soak and hand play.
- Vite 8.1.7 was not installed or tested. That it clears the advisories is inferred from the audit range.
- Two tests timed out at default limits in the scratch run under load, on both Planck versions, and passed with longer limits.

## Sources

- `node_modules/planck` 1.5.0: `src/Settings.ts`, `dynamics/Solver.ts`, `World.ts`, `Body.ts`, `Fixture.ts`, `Contact.ts`; `docs/pages/body.md`, `limitations.md` — HIGH
- planck 1.5.1 tarball: changelog and full source diff against 1.5.0 — HIGH
- [planck.js issue #167](https://github.com/piqnt/planck.js/issues/167) — cause was app-side filtering — HIGH
- [Box2D 2.4 dynamics docs](https://box2d.org/doc_version_2_4/md__e_1_2github_2box2d__24_2docs_2dynamics.html) — bullets vs static and dynamic — HIGH
- [Box2D v3 body reference](https://box2d.org/documentation/group__body.html) — v3 bullets skip other bullets — HIGH
- [typescript-eslint dependency versions](https://typescript-eslint.io/users/dependency-versions/) and [issue #10940](https://github.com/typescript-eslint/typescript-eslint/issues/10940) — HIGH
- npm registry (`npm view`, `npm audit`), 2026-12-22 — HIGH
- Executed probes and scratch-copy test runs, 2026-12-22 — HIGH for the scenes tested

---
*Stack research for: v1.1 Rescale & Progression*
*Researched: 2026-12-22*
