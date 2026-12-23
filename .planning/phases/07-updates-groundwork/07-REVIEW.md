---
phase: 07-updates-groundwork
reviewed: 2026-12-23T09:20:00Z
depth: standard
files_reviewed: 64
files_reviewed_list:
  - package.json
  - scripts/check.mjs
  - tsconfig.json
  - vite.config.ts
  - vitest.gate.config.ts
  - vitest.record.config.ts
  - src/vite-env.d.ts
  - src/app/collision-router.test.ts
  - src/control/plunger-controller.ts
  - src/control/plunger-controller.test.ts
  - src/game/ball-save.test.ts
  - src/game/ball-search.table.test.ts
  - src/game/game-session.ts
  - src/game/game-session.test.ts
  - src/game/high-score.test.ts
  - src/game/reactive-elements.test.ts
  - src/game/skill-shot.test.ts
  - src/game/tuning.ts
  - src/harness/activity.ts
  - src/harness/activity.test.ts
  - src/harness/containment.ts
  - src/harness/containment.test.ts
  - src/harness/flipper-feel.test.ts
  - src/harness/flipper-tunnel.gate.test.ts
  - src/harness/flipper-tunnel.test.ts
  - src/harness/reactive-soak.test.ts
  - src/harness/reactive-table-soak.gate.test.ts
  - src/harness/reactive-world.ts
  - src/harness/replay-record.ts
  - src/harness/replay-record.test.ts
  - src/harness/replay-scenarios.ts
  - src/harness/replay-v1.test.ts
  - src/harness/replays.record.ts
  - src/harness/root-shot.test.ts
  - src/harness/scripted-game.ts
  - src/harness/sling-pinch.test.ts
  - src/harness/soak.gate.test.ts
  - src/harness/soak.ts
  - src/harness/soak.test.ts
  - src/harness/stability.test.ts
  - src/harness/table-soak.gate.test.ts
  - src/harness/table-soak.test.ts
  - src/physics/ball-radius.ts
  - src/physics/ball-radius.test.ts
  - src/physics/collision-event.test.ts
  - src/physics/constants.ts
  - src/physics/flipper-response.test.ts
  - src/physics/planck-world.ts
  - src/physics/planck-world.smoke.test.ts
  - src/physics/substep.test.ts
  - src/physics/types.ts
  - src/render/contact-flash.test.ts
  - src/render/particles.test.ts
  - src/sandbox/ball-size.test.ts
  - src/sandbox/game-e2e.test.ts
  - src/sandbox/game.determinism.test.ts
  - src/sandbox/plunger-e2e.test.ts
  - src/sandbox/presentation-observer.test.ts
  - src/sandbox/presentation.determinism.test.ts
  - src/sim/loop.determinism.test.ts
  - src/sim/loop.flippers.test.ts
  - src/sim/loop.tabblur.test.ts
  - src/table/spec.ts
  - src/table/table-world.test.ts
findings:
  critical: 0
  warning: 6
  info: 11
  total: 17
  necessity: 0
status: issues_found
---

# Phase 7: Code Review Report

**Reviewed:** 2026-12-23T09:20:00Z
**Depth:** standard
**Files Reviewed:** 64
**Status:** issues_found

## Summary

No defect was found in the shipped game code. The launch, nudge, search and sling values convert back to the v1.0 impulses, the per-world radius is wired through, and a bad `VITE_BALL_RADIUS_M` stops the build.

All six warnings are about tests and gates that prove less than they say. That matters most for Phase 8, which has to trust these gates and re-prove every red control at a new ball size. The main one is WR-01: the control that shows sub-stepping has an effect passes only because an uninvolved bat happens to be spinning.

Every "measured" result below comes from a probe run outside the repo, or from `scripts/check.mjs` itself. The rest is from reading the code.

Two items in `deferred-items.md` (the held bat at the first hit, and a ball that sinks through a bat) are not repeated. WR-01, WR-02 and WR-03 go beyond them. Three findings were already listed for this review in `07-08-SUMMARY.md` and are marked as such. The four resting spots listed there already have an owner in the Phase 8 planning notes.

## Warnings

### WR-01: The sub-stepping red control works through the wrong bat

**Classification:** WARNING
**File:** `src/harness/flipper-tunnel.test.ts:40-54`, `:114-122`, `:163-196`; `src/harness/flipper-tunnel.gate.test.ts:57-62`
**Issue:** The test says that sub-stepping holds a bat "at peak ω" against the ball. In all 32 cases the tunnel happens on step 2, before the driver has started the left bat. That bat is held still (0.015 rad/s, 0.0001 rad per step).

Sub-stepping gives N = 2 on that step because of the other bat. The right bat is never driven, so it still runs on its construction motor, at 27 rad/s. The extra sample only splits the ball's own path in two. Measured with the test's own seed and speed:

| Sub-stepping | Right bat's motor | Tunnels |
|---|---|---|
| off | as built | 32 of 32 |
| on | as built | 0 of 32 |
| on | stopped | 32 of 32 |

So nothing here shows that sub-stepping protects the ball from a rotating bat. The full gate does not show it either: in the open proof box with CCD on and sub-stepping off, it passes 210 of 210 cases at 92, 105 and 130 m/s. A regression in the rotational guard would go unnoticed, apart from the count checks in `substep.test.ts`.

The control dates from v1.0. This phase added a report to it that hides the problem: `flipper-tunnel/substep-off` prints only `failures`, while the same run counts 0 flips and 0 bat contacts.

**Fix:** Build a control in which the bat the ball meets is already sweeping, with the other bat's motor stopped. Then compare sub-stepping on and off, using the side-of-bat check from `deferred-items.md`. Assert the bat's speed at first contact. If no speed within reach of play separates the two arms, say so in the header and stop claiming teeth. Make any change in `soak.ts` opt-in: the `soak-cases` recording replays the current sub-stepping-off arm through it. Best owner: Phase 8, together with the two deferred FLIP-04 items.

### WR-02: `flips` counts motor commands, so a bat that never moves still passes every gate

**Classification:** WARNING
**File:** `src/harness/soak.ts:600-606`; required at `src/harness/soak.gate.test.ts:71`, `src/harness/table-soak.gate.test.ts:70`, `src/harness/reactive-table-soak.gate.test.ts:92`, `src/harness/flipper-tunnel.gate.test.ts:128`
**Issue:** `flips++` runs when the driver changes the direction it asks for. The first command of each case always counts, whether or not the bat turns. Measured with a world that holds the driven bat's motor at 0 whatever the driver asks:

| Run | `flips` | Result |
|---|---|---|
| FLIP-04 gate, 210 cases | 1,891 | green, `batFirst` 210 |
| Proof-box soak, 60 cases | 88 | green |
| Table soak, 60 cases | 1,101 | green |

Every required count stays above zero, so the gates would stay green with a dead flipper. That is the case success criterion 5 is meant to catch. `ball-size.test.ts` already does it better: it counts "flips that happened, not keys pressed".

**Fix:** Count a flip when the bat has really swept, read from its angle:

```ts
// after world.step(FIXED_DT), for the driven bat
const speed = Math.abs(flPre.angle - preAngle) / FIXED_DT;
if (speed > FLIPPER_RETURN_SPEED / 2) {
  if (!sweeping) flips++;
  sweeping = true;
} else sweeping = false;
```

A ball can also turn a bat, so either count only steps in which the motor asks for that direction, or require a minimum number of flips per case.

### WR-03: The right bat is never driven in any soak gate, and most bat contacts are on it

**Classification:** WARNING
**File:** `src/harness/soak.ts:584-607`; `src/harness/reactive-table-soak.gate.test.ts:27-30`; `src/harness/flipper-tunnel.gate.test.ts:18-19`
**Issue:** The driver commands `flippers[0]` only. The right bat stays on its construction motor for the whole run. The activity line adds both bats into one `flipper` count, so the report does not show this. Measured:

| Run | Contacts, left (driven) | Contacts, right (never driven) |
|---|---|---|
| FLIP-04 gate, all 210 cases | 2,873 | 16,198 |
| Table soak, 60 cases | 324 | 1,536 |
| Proof-box soak, 60 cases | 331 | 9,725 |

The reactive gate excuses itself with "Rotational coverage of both bats comes from the PROOF_BOX_SPEC FLIP-04 gate". That is not true. Its second reason, that `soak.ts` "stays untouched", ended in this phase, which edited `soak.ts` several times. The underlying row (v1.0 03-REVIEW IN-04) was deferred on those two reasons and has no current owner.

**Fix:** Correct the comment now and report contacts per bat (`flipper0`, `flipper1`), requiring both. In Phase 8, drive and aim at both bats, for example by case seed, in a new option so the `soak-cases` recording stays as it is.

### WR-04: The rules-live gate passes with every bumper and sling kick missing

**Classification:** WARNING
**File:** `src/harness/reactive-table-soak.gate.test.ts:89-98`; `src/harness/reactive-soak.test.ts:83-90`
**Issue:** The gate exists to prove containment while bumpers and slings kick. It requires `kicks > 0`, but `kicks` includes the center-post kickbacks, which have their own `postKicks > 0` check. So the post alone satisfies both. Measured with the bumper and sling kicks disabled: green, with `kicks=110 postKicks=114` instead of 832 and 129. The gate also does not require bumper or slingshot contacts, which the plain table gate does.

**Fix:** Count the kinds apart and require each one:

```ts
const elementKicks = kicks - postKicks; // better: count bumper and sling kicks in the world itself
reportActivity("reactive-table-soak", { ...soakCounts(result), elementKicks, postKicks }, [
  "flips", "wall", "flipper", "bumper", "slingshot", "elementKicks", "postKicks",
]);
```

The subtraction is not exact, because a granted post save may apply no impulse (110 against 114 above). Separate counters in `ReactiveSoakWorld` avoid that.

### WR-05: Gate settings left in the shell can empty the soak check, and nothing shows it

**Classification:** WARNING
**File:** `scripts/check.mjs:95-106`; settings read at `src/harness/soak.gate.test.ts:45-48`, `table-soak.gate.test.ts:43-46`, `reactive-table-soak.gate.test.ts:55-58`, `flipper-tunnel.gate.test.ts:83-86`
**Issue:** `childEnv` drops the caller's ball size "because it would change the results". It passes on the gates' own settings, which also change them. Measured:

```
SOAK_MAXSPEED=0.5 TABLE_SOAK_MAXSPEED=0.5 FLIP04_MAXSPEED=5 node scripts/check.mjs --only soak
soak exit 0 18.7s      (batFirst=210, all four activity lines present)
```

A tunnel gate at 0.5 m/s proves nothing. The activity lines do not name the speed, so the output looks normal.

**Fix:** Drop these names in `childEnv` too, and print the launch speed and seed on each gate's activity line:

```js
const DROPPED = /^(VITE_BALL_RADIUS_M|(SOAK|TABLE_SOAK|REACTIVE_SOAK|FLIP04)_(DURATION|CASES|MAXSPEED|SEED))$/i;
for (const key of Object.keys(env)) if (DROPPED.test(key)) delete env[key];
```

### WR-06: The short FLIP-04 green test still flings the ball at a wall

**Classification:** WARNING
**File:** `src/harness/flipper-tunnel.test.ts:90-110`, `:174-196`
**Issue:** Listed for this review in `07-08-SUMMARY.md`. The gate moved to the proof box without wall 3; these two tests did not.

- The green test says it "flings the ball straight through" the bat. The thin wall stops every drop first. Its 181 bat contacts come from 1 of 12 cases, at 3.0 m/s.
- The CCD-on arm of the isolation test claims that CCD catches the fling at the bat. The wall is the first contact in 32 of 32 cases.

The CCD-on claim itself holds. In the open box the first contact is the bat in 32 of 32 cases, with 1,040 bat contacts and no tunnel.

**Fix:** Move `OPEN_PROOF_BOX` and `FirstContactWorld` into a shared harness file and use them in both tests with the `batFirst` assertion. The recordings carry their own configurations, so this can be done now.

## Info

### IN-01: Hit thresholds and cue strength still assume the shipped ball

**File:** `src/game/tuning.ts:69`; used at `src/game/reactive-elements.ts:487`, `src/render/contact-flash.ts:42`. Also `src/app/cue-queue.ts:208`, `src/game/ball-save.ts:69`
**Issue:** The kick itself uses the mass of the ball that was hit, but the threshold that allows it uses `BALL_RADIUS_M`. In a world with another `ballRadius`, slings and flashes trigger at the wrong hit speed: a 0.1 m ball in a 0.2 m build needs 4 times the speed. No game world does this today. The `ballRadius` option says that worlds with different sizes "work side by side", which holds for the physics only. `07-03-SUMMARY.md` mentions the sling part.
**Fix:** Compare `impulse / ballMass(ball.radius)` with `SLING_MIN_SPEED`, or say on the option that the rules follow the shipped ball.

### IN-02: `addBall` accepts any radius, and a smaller one gets too few sub-steps

**File:** `src/physics/planck-world.ts:629-631`, `:754`; `src/physics/types.ts:42-43`
**Issue:** The constructor refuses a bad `ballRadius`, but `BallSpec.radius` is not checked. Measured: `NaN` gives a ball whose position is NaN after stepping, and 0 and -0.1 are accepted without an error. The sub-step limit follows the world's radius only. A 0.05 m ball in a 0.2 m world gets 2 sub-steps at flipper speed where the rule asks for 5. Every current caller passes the world's own radius; the one exception is a test with a larger ball.
**Fix:** Apply the constructor's check in `addBall`, and refuse a radius below `this.ballRadius` or size the limit from the smallest live ball. Phase 11 adds a second ball, so it should be settled by then.

### IN-03: The `.env.local` case is still unproven, and a build would not show it

**File:** `scripts/check.mjs:95-106`
**Issue:** Listed for this review in `07-08-SUMMARY.md` (item 4). The comment says a size the caller set "is always dropped". That covers the shell only. A size in `.env.local`, which Git ignores, still reaches Vite and Vitest. The `test` check should then fail on skipped tests, but the `build` check has no size rule and would pass with a trial-size ball. This is from reading; the run was not attempted because the secret-file guard blocks it.
**Fix:** Run the check by hand as described in `07-07-SUMMARY.md`. Or have `check.mjs` call `loadEnv` and stop when the setting is present, and correct the comment.

### IN-04: `--only` silently ignores `--build` and `--sizes`

**File:** `scripts/check.mjs:247-249`
**Issue:** `npm run check -- --only format --build` runs `format` alone and exits 0 (measured). The option parser is otherwise strict about anything it does not know, so a reader may think the build was checked.
**Fix:** Throw when `--only` is combined with `--build` or `--sizes`, or add the optional checks to the list.

### IN-05: Comments that this phase made untrue

**File:** see list
**Issue:**
- `src/harness/reactive-world.ts:2-4`, `src/harness/reactive-soak.test.ts:26-27` and `src/harness/reactive-table-soak.gate.test.ts:14` say `soak.ts` is unchanged or byte-identical. This phase changed `soak.ts` and `containment.ts`.
- `src/harness/soak.ts:88-98` says `flipperNegativeControl` is "never used by the CCD-on gate". The FLIP-04 gate uses it with CCD on. Listed in `07-08-SUMMARY.md` (item 3).
- `src/control/plunger-controller.test.ts:39` says the ball is "v1.0-sized by default". It has the configured size.

**Fix:** Correct the sentences.

### IN-06: Two gates print a ball size they did not use

**File:** `src/harness/activity.ts:28-29`, `:37`
**Issue:** `ball=` is always `BALL_RADIUS_M`. The `soak`, `flipper-tunnel` and `stability` runs use the proof box's 0.2 m ball. With the setting at 0.09 they print `ball=0.09`, although the ball was 0.2 m. The doc comment says so, but the line in the log does not. Phase 8 will read these lines to decide which gates covered the new size.
**Fix:** Pass the radius to `reportActivity` (from `world.ballRadius` or the soak result), or print `box-ball=0.2` for proof-box runs.

### IN-07: Some required counts can never be zero

**File:** `src/harness/sling-pinch.test.ts:220`; `src/sandbox/ball-size.test.ts:203-212`
**Issue:** In `sling-pinch`, `flips` is the length of the loop, always 75. In `ball-size`, `restSteps` is always 120 once the loop ends, and `exitStep` and `drainStep` are asserted just above. Listing them as required looks like evidence but adds none. The useful counts are `live`, `contacts` and the coil-based `flips`.
**Fix:** Keep printing them, but require only the counts that can fail.

### IN-08: `scripts/check.mjs` is neither linted nor type-checked

**File:** `scripts/check.mjs`; `eslint.config.js:13`; `tsconfig.json`
**Issue:** ESLint's rules apply to `**/*.ts` only, and the resolved rule set for this file is empty. `tsc` does not include it. A misspelled name in the script that decides whether the project is green shows up only when that line runs.
**Fix:** Add a config block for `scripts/**/*.mjs` with at least `no-undef` and `no-unused-vars`.

### IN-09: The recorder would store today's play as v1.0

**File:** `src/harness/replays.record.ts:18`, `:44-75`
**Issue:** It writes any missing recording into `recordings/v1.0`, with whatever packages and ball are installed. Planck is now 1.5.1 and Vite 8.4.5, so nothing it writes can be real v1.0 play. `replay-v1.test.ts:42-46` would reject the header, but only later, after the file is there. Existing files are never touched.
**Fix:** Before writing, throw unless the installed Planck is 1.5.0, Vite is 8.1.4 and the radius is 0.2.

### IN-10: The `main.ts` composition is copied once more

**File:** `src/sandbox/ball-size.test.ts:47-141`; `src/harness/replay-scenarios.ts:140-185`; `src/harness/scripted-game.ts:139-240`
**Issue:** This phase adds two more hand-written copies of the wiring between input, flippers, plunger, router, session and rules. Other sandbox tests hold their own. A change to the order in `main.ts` has to be repeated in each, and a missed copy keeps testing the old order. Phases 9 to 11 all change this wiring.
**Fix:** Move the input-free composition into one shared harness function and use it from `ball-size`, `replay-scenarios` and `scripted-game`. The recordings prove the move changes nothing.

### IN-11: Constants documented as multiples of a radius that can now change

**File:** `src/physics/constants.ts:118-119`, `:130-131`, `:169-171`; `src/table/spec.ts:223-224`
**Issue:** `FLIPPER_LENGTH_M` is described as "2.5 × BALL_RADIUS_M", but it is a fixed 0.5. The bat width, motor torque and drain line comments also give 0.2 m results for `BALL_RADIUS_M`. At 0.10 m the bat is 5 radii long, so the text misleads exactly when someone tries a new size.
**Fix:** Name the v1.0 ball in these comments. Phase 8 can do it when it picks the size.

---

_Reviewed: 2026-12-23T09:20:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
