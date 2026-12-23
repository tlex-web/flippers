# Phase 8: Smaller Ball & Table Refit - Pattern Map

**Mapped:** 2026-12-23
**Files analyzed:** 36 (9 new, 27 modified or retired)
**Analogs found:** 35 / 36 (the rest-point finder has none)

File list source: `08-RESEARCH.md`, `ROADMAP.md` Phase 8 and `08-VALIDATION.md` (no CONTEXT.md). New file names are proposals; the research names no paths for them. All analogs are git-tracked source. `08-PROBES.md` holds prototypes, not project code: they appear only as "Prototype" beside the module they would become.

## Read first: conflicts found while mapping

These come from reading the code against the research. The planner has to settle them.

1. **The refit breaks the v1.0 recordings even at 0.2 m.** The hinge formula gives `0.9827 - 1.7 * 0.2 = 0.6427`, not `0.69`, and the sling move does not depend on the radius. Seven recordings use `TABLE_SPEC`. So they go red in the commit that adds the refitted spec, not only in the one that changes the default radius. Either retire the comparison in the refit commit, or select the old layout at 0.2 m until the size ships.
2. **`BUMPER_RADIUS_M = 0.22` is not bit-identical.** `1.1 * 0.2` is `0.22000000000000003` (checked in Node). While the recordings are green, write `1.1 * V1_BALL_RADIUS_M`. The chute formulas are safe at 0.2 m: `2.9 + (2 * 0.2 + 0.1)`, `(2.9 + 3.4) / 2` and `3.4 - 1` give exactly `3.4`, `3.15` and `2.4`.
3. **`check.mjs` also depends on `replay-v1.test.ts`.** `FILE_SET_TEST` and `RED_SKIP` (lines 33-34, 105-110) run that file for `--with-skipped-tests`. Retiring it needs a new target for that control in the same commit.
4. **The hidden-step option has several entry points for the replays.** `replay-scenarios.ts` builds worlds itself (lines 146, 251, 307, 353, 567), `playScriptedGame` builds its own (`scripted-game.ts:144`, also used by `game.determinism.test.ts`), and `soak-cases` goes through `runSoak`'s default factory (`soak.ts:782-792`).
5. **A sling turned into a sensor must lose `kickFace`.** `resolve()` throws "kickFace is only valid on a slingshot" (`resolve.ts:239-240`), so `{ ...e, kind: "lane" }` fails. Build the descriptor from named fields.
6. **Two harness helpers fix the ball or the table.** `openBoxWorlds` always uses the 0.2 m ball (`open-proof-box.ts:41-46`); the sub-stepping control and the FLIP-04 run at the shipped radius need a `ballRadius` option. `ReactiveSoakWorld` always uses `TABLE_SPEC` (`reactive-world.ts:110`); a trap sweep over a control table needs a `table` option or its own wiring.

## File Classification

### New files

| New file (proposed) | Role | Data flow | Closest analog | Match | Prototype |
|---|---|---|---|---|---|
| `src/harness/table-gaps.ts` (gap table, rest points) | utility | transform | `src/table/table-world.test.ts` (e), `src/table/resolve.ts` | partial | `probe/gaps.ts`, `gapmain.ts`, `pocket.ts` |
| `src/harness/table-gaps.test.ts` | test | transform | `src/table/table-world.test.ts` (e) | role-match | `probe/gapmain.ts` |
| `src/harness/trap-sweep.ts` + `.test.ts` (or `.gate.test.ts`) | utility, test | batch | `src/table/table-world.test.ts` (d) | exact | `probe/trap.ts` |
| `src/harness/drain-bot.ts` + `.test.ts` | utility, test | event-driven, batch | `src/harness/reactive-world.ts`, `src/sandbox/ball-size.test.ts` | role-match | `probe/bot.ts` |
| `src/harness/pads.test.ts` (reserved space) | test | batch | `src/harness/root-shot.test.ts` | role-match | `probe/pads.ts`, `reach.ts` |
| `src/game/v1-speeds.test.ts` (BALL-03 table) | test | transform | `src/game/game-session.test.ts:462-471` | exact | none |
| `src/harness/v1-layout.ts` (old hinge, funnel, trough, sling as a fixture) | config | transform | `PRE_TRIM_SPEC` in `root-shot.test.ts:54-66` | exact | `V1` in `probe/lib.ts` |
| `src/harness/recordings/v1.1/*.txt` | fixture | file-I/O | `recordings/v1.0/` | exact | none |
| `src/harness/replay-v11.test.ts` | test | file-I/O | `src/harness/replay-v1.test.ts` | exact | none |

A shared `v1-layout.ts` is worth having because the gap test, trap sweep and `ball-search.table` all need the v1.0 hinge. Mark it "do not edit", like `PROOF_BOX_SPEC` (`spec.ts:111-121`).

### Modified files

| File | Role | Data flow | Pattern to follow | Match |
|---|---|---|---|---|
| `src/table/spec.ts` | config | transform | itself: `leftFunnelXAt`, `mirrorX` | exact |
| `src/table/resolve.ts` | utility | transform | probably no change; comments at 21-28 | exact |
| `src/table/table-world.test.ts` | test | batch | itself; add "drain sensor spans the troughs" after case (f) | exact |
| `src/physics/planck-world.ts` | service | event-driven | its own constructor check and options | exact |
| `src/physics/ball-radius.ts`, `constants.ts`, `ball-radius.test.ts` | config, test | transform | itself; the default changes when the size ships | exact |
| `src/physics/substep.test.ts`, `collision-event.test.ts` | test | event-driven | `substep.test.ts:191-223` | exact |
| `src/harness/soak.ts` | service | batch | its own optional `SoakConfig` fields | exact |
| `src/harness/containment.ts` | utility | transform | `flipperSweptTunnel` (194-226) | exact |
| `src/harness/open-proof-box.ts` | utility | batch | itself | exact |
| `src/harness/flipper-tunnel.test.ts`, `.gate.test.ts` | test | batch | themselves, `table-soak.gate.test.ts` | exact |
| `src/harness/root-shot.test.ts`, `sling-pinch.test.ts` | test | batch | themselves | exact |
| `src/harness/replay-v1.test.ts`, `replays.record.ts`, `replay-record.ts`, `replay-scenarios.ts`, `scripted-game.ts` | test, utility | file-I/O | themselves | exact |
| `src/render/palette.ts`, `table-renderer.ts`, `sprites.ts` | config, component | transform | `SLING_RIM`, `drawBalls` | exact |
| `src/render/view-transform.ts` and its test | utility | transform | probably only the 375 x 812 case (154-159) | exact |
| `scripts/check.mjs` | config | batch | `activity` lists (57, 90-100) | exact |

Tests to sort one by one (see Test Triage in the research): `game/ball-search.table`, `game/reactive-elements`, `game/reactive-table`, `render/lamps`, `sandbox/game-e2e`, `sandbox/skill-shot-e2e`, `sandbox/presentation.determinism`.

## Shared Patterns

### 1. How a probe or gate is built and labelled

**Source:** `src/harness/activity.ts:64-86`. **Apply to:** every new harness test.

```typescript
export function reportActivity(
  label: string,
  counts: Readonly<Record<string, number>>,
  required: readonly string[],
  setup: RunSetup = TABLE_RUN,
): void {
```

- Prints `[activity] <label> ball=<radius>: key=count ...`, then throws unless every key in `required` is finite and above zero. An empty `required` throws too.
- `label` is `name` or `name/case`, no spaces. `check.mjs` reads up to the first `/` or space.
- The default `setup` claims the shipped ball. A run with any other ball, and every proof-box run, must pass its own: `result.setup` from a soak, or `{ ballRadius }`.
- Call it last, after the asserts.
- It enforces only "above zero". A real floor is a separate assert, soft so that the counts still print (`table-soak.gate.test.ts:28-29, 73-82`):

```typescript
// Least share of the cases in which the driven bat must really sweep.
const MIN_SWEPT_SHARE = 0.9;
// ...
expect
  .soft(result.activity.sweptCases, "cases in which the driven bat swept")
  .toBeGreaterThanOrEqual(cases * MIN_SWEPT_SHARE);
reportActivity(
  "table-soak",
  soakCounts(result),
  ["flips", "wall", "flipper0", "flipper1", "bumper", "slingshot"],
  result.setup,
);
```

**Counts that are good at zero** must not be in `required`:

| Probe | Print | Require |
|---|---|---|
| Trap sweep | `stuck`, `drained`, `drops` | `drained` (control: `stuck`) |
| Gap table | `forbidden`, `rests`, `pairs` | `pairs` (control: `rests`) |
| Drain bot | mean and median seconds, `noBat` | `balls`, `batHits`, `flips` |
| Pads | hits per pad and bat | one key per pad, from the bat that should reach it |

**Registering the label** (`scripts/check.mjs:52-58, 85-101`): add the bare name to `soak.activity` for a `*.gate.test.ts`, to `test.activity` for a `*.test.ts`, to both if both exist (as `soak` and `table-soak` do). A label that is not listed is never missed when it goes quiet.

```javascript
  test: {
    stage: 2,
    vitest: true,
    mode: "test",
    args: VITEST,
    activity: ["soak", "table-soak", "reactive-soak", "flipper-tunnel", "stability", "root-shot", "sling-pinch", "ball-search", "ball-size"],
  },
```

(Array joined here; it is one entry per line in the file.) If a gate reads env settings, extend `DROPPED` (118-119), which clears them for a full check.

**Unit or gate:** `vitest.config.ts` excludes `**/*.gate.test.ts`; `vitest.gate.config.ts` includes only those. Heavy unit files raise their own limit with `vi.setConfig({ testTimeout: 30_000 })` (60 s in `root-shot` and `sling-pinch`). Gates pass `900_000` to `it`.

**Header comment:** say what is proven, what is not, and what the teeth are (`root-shot.test.ts:17-48`).

### 2. A deliberately failing control with its own fixture

**Source:** `src/harness/root-shot.test.ts:50-66`. **Apply to:** gap test, trap sweep, `ball-search.table`, `sling-pinch`, `root-shot`.

```typescript
/**
 * HEAD 96ef60c's left sling, before the 06.3 trim, kept so the RED control
 * never loses its teeth.
 */
const PRE_TRIM_LEFT_SLING: readonly Vec2[] = [
  { x: 0.86, y: 3.85 },
  { x: 0.86, y: 4.6 },
  { x: 1.16, y: 4.75 },
];

/** TABLE_SPEC with slings 300/301 put back on the pre-trim geometry (kickFace 2 inherited). */
const PRE_TRIM_SPEC: TableSpec = TABLE_SPEC.map((e) => {
  if (!("path" in e)) return e;
  if (e.id === 300) return { ...e, path: PRE_TRIM_LEFT_SLING };
  if (e.id === 301) return { ...e, path: mirrorPath(PRE_TRIM_LEFT_SLING) };
  return e;
});
```

- Literal coordinates, a named source commit, `TABLE_SPEC.map` so ids and order stay the same.
- The control runs the **same** function as its passing partner and asserts the opposite (375-380):

```typescript
it("RED control: the pre-trim sling (corner (1.16, 4.75)) fails the own-sling gate", () => {
  const r = evaluate(PRE_TRIM_SPEC, { rest: true });
  console.info(`[root-shot] PRE_TRIM_SPEC ${r.summary}`);
  expect(r.own, r.summary).toBeGreaterThan(0);
  reportActivity("root-shot/pre-trim", { ...keptCounts(r), failures: r.own }, ["failures"]);
});
```

- To swap in the v1.0 hinge, also replace the mounts: they have `pivot`, not `path`, so the early return above skips them. Swap 120, 121, 130, 131, 0 and 1 together.
- `BLIND_SPEC` (`root-shot.test.ts:77-87`) is the second kind of control: it blinds the probe and must fail the liveness floor. Its wall ends at the literal x = 0.86, the old sling face.

### 3. The "no sling" table as sensors

**Replaces:** `TABLE_SPEC.filter(...)` in `root-shot.test.ts:69` and `sling-pinch.test.ts:58`. Same `map` form as pattern 2, with named fields:

```typescript
const NO_SLING_SPEC: TableSpec = TABLE_SPEC.map((e) =>
  "path" in e && (e.id === 300 || e.id === 301)
    ? { id: e.id, kind: "lane", path: e.path, loop: true, sensor: true }
    : e,
);
```

Do not spread `e` (conflict 5). `root-shot`'s recorder filters on `elementKind !== "slingshot"` (178), so the ghost slings are not counted. `getBoundarySegments()` leaves sensors out, so the spawn check ignores them.

### 4. How tests take the ball radius

| World | Radius from | Example |
|---|---|---|
| Real table | `BALL_RADIUS_M` (follows `VITE_BALL_RADIUS_M`) | `root-shot.test.ts:212-230` |
| Proof box | `PROOF_BOX_WORLD`, `PROOF_BOX_BALL_RADIUS_M` (always 0.2) | `substep.test.ts:91, 167` |
| Any world handed in | `world.ballRadius` | `soak.ts:547, 581` |
| Another size in one test | `{ ...PROOF_BOX_WORLD, ballRadius: 0.1 }` | `substep.test.ts:195` |
| v1.0 facts | `V1_BALL_RADIUS_M` | `game-session.test.ts:464` |

A `TABLE_SPEC` world with another `ballRadius` is not a refit at that size: the spec and the rules read `BALL_RADIUS_M` once, at load. One size needs one process: `VITE_BALL_RADIUS_M=0.10 npx vitest run <file>`.

Escape checks subtract the slop: `BALL_RADIUS_M - contactSlop(BALL_RADIUS_M)` (`table-world.test.ts:90`). A value true only for the v1.0 ball is guarded: `if (BALL_RADIUS_M === V1_BALL_RADIUS_M)` (101).

### 5. Seeded randomness

`mulberry32(seed)` from `src/harness/prng.ts:21`. One stream per run, fixed draw order, the seed named in every failure message.

### 6. The game's step order in a test

**Source:** `root-shot.test.ts:169-191`. **Apply to:** trap sweep, drain bot, pads.

```typescript
const world = new PlanckWorld({ table });
const router = new CollisionRouter(world);
// Rules first, recorder second (main.ts order): the rules see each event first.
const reactive = new ReactiveElements(world, router, LIVE);
router.register((e) => { /* copy numbers; records are pooled */ });
const loop = new FixedStepLoop(world);
const post = (): void => {
  router.dispatch();
  reactive.service();
};
const step = (drive: () => void): void => {
  loop.advance(FIXED_DT * 1000, drive, post);
};
```

`LIVE` is `{ isLive: () => true, award: () => undefined }` (125). Never call `world.drainEvents()` beside a router.

## Pattern Assignments: new files

### `src/harness/table-gaps.ts` and its test

**Analog:** `src/table/table-world.test.ts`, case (e), lines 418-476. It already treats a bat as a capsule and measures against resolved segments:

```typescript
// Capsule axis: hinge-circle center to tip-circle center, radius halfWidth.
const c = Math.cos(f.angle);
const s = Math.sin(f.angle);
const axis: Segment = {
  a: { x: f.pivotX + f.tipRadius * c, y: f.pivotY + f.tipRadius * s },
  b: {
    x: f.pivotX + (f.length - f.tipRadius) * c,
    y: f.pivotY + (f.length - f.tipRadius) * s,
  },
};
for (const seg of slingSegments) {
  minNew = Math.min(minNew, segToSegDist(axis, seg) - f.halfWidth);
}
```

- `segToSegDist` (up to line 310) is local to that test file and has its own test (502-513). Move it to a module rather than copying it again: `distToSegment` already exists in `root-shot`, `sling-pinch`, `table-world`, and as `pointSegmentDistance` in `soak.ts:282`.
- Geometry from `resolve(TABLE_SPEC)`: `segments`, `circle`, `mount`, `sensor` (`resolve.ts:43-70`). Skip `sensor`.
- Case (e) runs 40 raise steps to include the overshoot of about 2.76 degrees. Use that for "funnel to raised bat at least 0.025 m"; a static raised pose misses it.
- Messages name the ids and the gap: `` `lane ${id} wall-side end ${d.toFixed(4)} m from wall ${wallId}` `` (496).
- **Teeth:** the v1.0 funnel and hinge at the shipped radius must report the hinge pocket.
- **Prototype:** `probe/gaps.ts` (`caps`, `rests`, `gapTable`). Its rest pose uses fixed angles and allows 4.1 degrees; the research asks for 5.

### `src/harness/trap-sweep.ts` and its test

**Analog:** `src/table/table-world.test.ts`, case (d), lines 515-570. Copy the draw and the reporting:

```typescript
const clearance = BALL_RADIUS_M + 0.05;
const tooClose = (p: Vec2): boolean =>
  walls.some((s) => distToSegment(p, s) < clearance) ||
  circles.some(
    (c) => Math.abs(Math.hypot(p.x - c.center.x, p.y - c.center.y) - c.radius) < clearance,
  );
// ...
if (!drop) throw new Error(`seed ${SEED} ball ${k}: no admissible drop point`);
const where = `seed ${SEED} ball ${k}, drop (${drop.x.toFixed(4)}, ${drop.y.toFixed(4)})`;
```

Differences to make:

- Case (d) steps the world directly, so nothing kicks. Use shared pattern 6 with both bats at motor 0 (`makeTableWorld`, 51-57).
- Its circle test measures distance to the rim, so a point deep inside a 0.22 m bumper passes once the ball is small (0.22 is more than 0.09 + 0.05). Use `< c.radius + clearance`, as `soak.ts:364-368` does.
- End a drop on the `drain` event, not `y > DRAIN_Y`.
- Collect stuck positions instead of throwing on the first. Leave out x > `CHUTE_X`, and reject spawns behind the troughs and inside a sling.
- Fix seed and count (150, 40 s); assert `stuck <= 6` per seed.
- **Teeth:** the v1.0 hinge at the shipped radius must exceed 6.
- **Prototype:** `probe/trap.ts`.

### `src/harness/drain-bot.ts` and its test

**Analogs:** `src/harness/reactive-world.ts` for the world and contact counts, `src/sandbox/ball-size.test.ts:173-215` for playing one ball to the drain under a step cap.

```typescript
const DRAIN_CAP_STEPS = 7200;
// ...
if (g.drained.has(ballId)) {
  drainStep = step;
  break;
}
const b = g.ball(ballId);
if (exitStep === 0 && b.x + b.radius < CHUTE_X) exitStep = step;
```

- Ball time runs from `exitStep` to `drainStep`, which is the research's definition.
- The bot flips with `world.setFlipperMotor(id, ±1)`. The full key-driven composition (`ball-size.test.ts:48-136`) is only needed for sessions and saves. No ball save, post kick or nudge.
- One seed per ball (1000 + index), so tables are compared on the same balls.
- Print with `console.info("[drain-bot] ...")` as `root-shot` does. Never assert on seconds.
- **Prototype:** `probe/bot.ts`.

### `src/harness/pads.test.ts` (reserved space)

**Analogs:** `root-shot.test.ts:168-255` for flips from a grid on both bats; `table-world.test.ts:478-500` for the static check. The placement code to copy (199-219):

```typescript
const ux = Math.cos(bat.angle);
const uy = Math.sin(bat.angle);
let nx = uy;
let ny = -ux;
if (ny > 0) {
  nx = -nx;
  ny = -ny;
}
const off = FLIPPER_HALF_WIDTH_M + BALL_RADIUS_M + 0.002;
```

- Pads are exported constants in `spec.ts`, shaped like `PLUNGER_ZONE` or `OPEN_FIELD_REGION` (237-242, 335-340), not `TABLE_SPEC` elements.
- Teeth: a local spec with a wall through one pad must fail the "no solids" check.
- **Prototype:** `probe/pads.ts`, `probe/reach.ts`.

### `src/game/v1-speeds.test.ts` (BALL-03)

**Analog:** `src/game/game-session.test.ts:462-471`:

```typescript
describe("stored speeds convert back to the v1.0 impulses", () => {
  it("on the v1.0 ball the five impulses are exactly 0.4, 1.5, 0.15, 0.15 and 0.02", () => {
    const m = ballMass(V1_BALL_RADIUS_M);
    expect(PLUNGER_MIN_SPEED * m).toBe(0.4);
    expect(PLUNGER_MAX_SPEED * m).toBe(1.5);
```

That checks the constants. BALL-03 needs the speed the shipped ball really gets. The size-independent form is at line 498: `expect((r.impulses[0]?.ix ?? NaN) / ballMass(0.1)).toBeCloseTo(NUDGE_SPEED, 12)`; `plunger-controller.test.ts:148-149` does the same for launches.

| Speed | Constant | v1.0 value (m/s) |
|---|---|---|
| Launch, tap and full | `PLUNGER_MIN_SPEED`, `PLUNGER_MAX_SPEED` | `0.4 / m`, `1.5 / m` (about 3.18, 11.94) |
| Nudge | `NUDGE_SPEED` | `0.15 / m` (about 1.19) |
| Bumper | `BUMPER_KICK_SPEED` | 5.5 |
| Slingshot | `SLING_KICK_SPEED` | 4.5 |
| Kickback | `KICKBACK_SPEED` | 5.5 |

`m` is `ballMass(V1_BALL_RADIUS_M)`. Write the v1.0 numbers as literals, or the table compares constants with themselves.

### `recordings/v1.1/` and `replay-v11.test.ts`

See "The nine v1.0 recordings" below.

## Pattern Assignments: modified files

### `src/table/spec.ts`

Derive from a neighbour with a small function and say why (351-366):

```typescript
/** x of the left funnel wall at height y (linear on its one segment). */
function leftFunnelXAt(y: number): number {
  const a = LEFT_FUNNEL[0] as Vec2;
  const b = LEFT_FUNNEL[1] as Vec2;
  return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
}
```

- Only left-hand values are written; right-hand ones come from `mirrorX` / `mirrorPath`.
- If the funnel gets the bend behind the hinge, `leftFunnelXAt` still reads its first segment, but `table-world.test.ts:492` expects element 120 to have exactly one segment.
- Declaration order matters: the hinge (343) is declared before the funnel (346), but the drain sensor is inside `TABLE_SPEC` and the plunger rest is at 234.
- Literals that must follow: 0.84 (365), 0.86 and 2.04 (467-468), 3.15 (234), 2.4 (396).
- 3.15 is also a literal in `ball-save.test.ts:15` and `game-session.test.ts:1268`. The 2.9 in `lamps.test.ts:593` is the mirror width, which does not change.
- The build setting covers size builds. `resolve()` rejects vertices closer than 0.01 m and self-crossing chains, so a bad bend fails at start-up.

### `src/physics/planck-world.ts`

**Radius check to copy into `addBall`** (363-369; the unchecked line is 633):

```typescript
const ballRadius = options?.ballRadius ?? BALL_RADIUS_M;
if (!Number.isFinite(ballRadius) || ballRadius <= 0) {
  throw new RangeError(`ballRadius must be a finite number above 0, got ${ballRadius}`);
}
this.ballRadius = ballRadius;
this.subStepTravelLimit = 0.5 * ballRadius;
this.subStepMax = subStepsFor(FLIPPER_MAX_ANGULAR_SPEED, this.subStepTravelLimit);
```

- Check before `this.nextId++` and before any body exists. Test shape: the `it.each([0, -1, NaN, Infinity])` at `substep.test.ts:219-223`.
- "Smallest live ball": both limit fields are `readonly` today. Recompute them in `addBall` and `removeBall`, not in `step()`, which allocates nothing. Test shape: `peakSubStepsSideBySide` (`substep.test.ts:64-80, 191-209`).

**The temporary hidden-step option:** follow `subStepping` (234-246, 374): a documented optional boolean, resolved once with `??`. Its default is the new behaviour (no step). `addBall` tests it beside `bulletEnabled` (662). Delete it with `primeBallCcd` and `priming` when the recordings retire.

**Replace** `collision-event.test.ts:167-184` with "another ball's path is unchanged by an `addBall`": two worlds, the same first ball, `addBall` in one of them far away, then `toBe` on x, y, vx, vy each step. Prove it fails with the hidden step on while the option still exists.

### `src/harness/soak.ts`

**Opt-in field, default is old behaviour** (config 68-76, use 786-791):

```typescript
config.subStepping === undefined
  ? { ...tableOptions, bullet: options.bullet }
  : { ...tableOptions, bullet: options.bullet, subStepping: config.subStepping },
```

- `exactOptionalPropertyTypes` is on: leave a key out, do not pass `undefined`.
- `makeCaseParams` has a fixed draw order (445-508). A new draw goes **last**, or comes from the case seed without the stream, or the `soak-cases` recording changes.
- The driver to replace under the option is 623-638. Its turn-around needs a moving bat (`angleDelta > 0 && nearUpper`), which is why it stalls. The new one reads the position against `restLimitAngle`, as `movedByMotor` does (336-342).
- Bat 0 is hard-coded in `flipperTarget` (402), `flipperThroughLaunch` (420), the driver (597-599, 622) and the flip counter (662). Pass one chosen index through all of them.
- `FLIPPER_UPPER_ANGLE` / `FLIPPER_LOWER_ANGLE` at 629-630 are world angles for bat 0 only. The mirrored bat needs its own rest limit.
- Fix the "~19°/step" comments at 681 and in `containment.ts:167`.

### `src/harness/flipper-tunnel.test.ts` and `.gate.test.ts`

Keep the two-arm shape, one difference between the arms (58-68):

```typescript
const SUBSTEP_ON: SoakConfig = { ...TEETH_BASE, subStepping: true };
const SUBSTEP_OFF: SoakConfig = { ...TEETH_BASE, subStepping: false };
```

- The new control needs a rising bat, a stopped right motor and a side-of-bat check. The two-arm layout fits; the launch does not. Prototype: `probe/sink.ts`.
- Speeds from the research: 12 to 20 m/s at the small sizes, 20 to 40 m/s at 0.2 m, CCD off in both arms. Assert the share of cases in which the bat is turning at the first hit.
- The side-of-bat check belongs in `containment.ts` beside `flipperSweptTunnel` (interface scalars only, no Planck), with unit cases in `containment.test.ts`.
- Gate: raise `MIN_SWEPT_SHARE` from 0.7 to 0.9 (67-70) after the driver fix and **before** the hidden step goes. Keep the `batFirst` assert (121-122).
- Rewrite both headers. They describe the present gap and name Phase 8 as owner; so do `substep.test.ts:14-18` and `soak.ts:69-75`.

### `src/harness/root-shot.test.ts` and `sling-pinch.test.ts`

- **Drop rule:** `DROP_X = 0.6` (92; 97 in `sling-pinch`) becomes `Math.min(0.6, slingFaceX - BALL_RADIUS_M - 0.06)`, with `slingFaceX` read from the spec. Commit it with the v1.0 baseline, apart from any `spec.ts` change. The spawn check that throws (221-229) stays.
- **50% assert:** `rootClear` and `rootTotal` are already counted (310-313) and printed (341), never asserted.
- **On-bat share:** split `root()` by `r.along >= 0` for the second number.
- **IN-02:** rest flips are sorted by the placed `d` (320-322) although `flip` returns the real `along` (237).
- **Floors to re-measure from a no-sling run:** `MIN_KEPT_INLANE = 17` (123), `MAX_OPP_CONTACTS`, `MAX_OPP_DOWN` (116-117).
- `sling-pinch`'s `controlCache` (167) is keyed by bat and step only. A second control table needs its own key.
- `OLD_LEFT_SLING` in `sling-pinch` must be re-aimed; `table-world` (e) has its own copy of it, which still passes.

### `src/render/palette.ts`, `table-renderer.ts`, `sprites.ts`

**Analog for the look:** `SLING_RIM` and `SLING_RIM_LINE_M` (`palette.ts:41-42, 127-128`).
**Place to add the strokes:** `drawBalls` (`table-renderer.ts:982-1003`), after the body fill:

```typescript
ctx.translate(b.x, b.y);
const k = b.radius / r;
if (k !== 1 && Number.isFinite(k) && k > 0) ctx.scale(k, k);
ctx.fillStyle = grad;
ctx.beginPath();
ctx.arc(0, 0, r, 0, TAU);
ctx.fill();
```

- No allocation, gradient, `shadowBlur`, `save` or `restore` in `draw()` (enforced in `table-renderer.test.ts`). Compute rim widths in `resize()`, where `view.scale` (device px per meter) is known, next to the ball gradient (418-423): `Math.max(share * r, minPx / view.scale)`.
- Shadow offsets: `0.3 * BALL_RADIUS_M` and `0.45 * BALL_RADIUS_M` give today's 0.06 and 0.09 at 0.2 m. `SHADOW_RADIUS_M` (`sprites.ts:23`) is the model.
- The stamp-order test (`table-renderer.test.ts:365-404`) finds the first ball `fill` after the translate, so keep the body as the first fill.

**Contrast test analog:** `static-layer.test.ts:636-684`:

```typescript
it("clears 3:1 against both background gradient stops", () => {
  expect(contrast(SLING_RIM, BG_TOP)).toBeGreaterThanOrEqual(3);
  expect(contrast(SLING_RIM, BG_BOTTOM)).toBeGreaterThanOrEqual(3);
});
```

- Copy its control (an edge known to be under 3:1) and its "no other palette export uses this color" case. A white rim would fail that last one: `BALL_CORE`, `FLASH_FLIPPER` and `LAMP_HOTSPOT` are already `#ffffff`.
- `contrast` is local to that file and accepts only `#rrggbb`. Share it if the ball test lives elsewhere.
- No single color clears 3:1 on both dark background and light bat. Assert the bright rim against the background and the dark line against `FLIPPER_BODY` and `WALL`.

### `src/render/view-transform.ts`

`tableBounds` (92-113) reads the cabinet width from the resolved elements, so a slimmer cabinet needs no code change here. Only the "width-bound" case in the test (154-159) changes. Decide after looking at the bar layout.

### `src/physics/ball-radius.ts`, `constants.ts` (shipping the size)

Changing `DEFAULT_BALL_RADIUS_M` (10) is the switch. In the same commit: `ball-radius.test.ts` lines 7-9 and 31-36 (two asserts of 0.2), the comment at `constants.ts:45-51`, `SIZE_NOTE` in `check.mjs:38-39`, and the retirement below. `PROOF_BOX_BALL_RADIUS_M` and `V1_BALL_RADIUS_M` never change.

## The nine v1.0 recordings

**Compared by** `src/harness/replay-v1.test.ts`: `import.meta.glob` loads the text files, each scenario runs at its cadences, and every double must match with `Object.is`:

```typescript
const diff = compareRecording(decodeRecording(text), {
  columns: scenario.columns,
  rows: scenario.run(1000 / hz),
});
if (diff) expect.fail(describeDifference(scenario.name, hz, diff));
```

- 7 scenarios at three rates plus 2 run once: 23 comparisons. The block is skipped when `BALL_RADIUS_M` is not 0.2 (30, 53), and `vitestProblems` in `check.mjs:158-168` fails on any skip.
- The file-set test (35-44) needs exactly one file per entry of `REPLAY_SCENARIOS`, with `V1_META`. A new scenario cannot join that list without a v1.0 recording.
- **Written by** `replays.record.ts`: refuses other packages or radius (50-64), never overwrites (`existsSync`, then `flag: "wx"`), writes only if every cadence agrees (76-85). `V1_META` is in `replay-record.ts:37`.

**For v1.1:** a second meta constant and folder with the same guards; `V1_META` and `recordings/v1.0/` stay untouched. `encodeRecording`, `decodeRecording` and `compareRecording` work as they are. Several scenarios hold v1.0 positions (`POCKET_SPAWN` in `ball-search`, a 0.2 m ball at (1.15, 4.07) in `sling-threshold`, line 621), and `requireActivity` throws when one goes quiet, so v1.1 needs its own list or changed spawns. The scenario code cannot serve both sets once it is edited; the old files replay on `ec3f8e2`.

**Quick check while the ball is 0.2 m:** `npx vitest run src/harness/replay-v1.test.ts`.

## No Analog Found

| File | Role | Data flow | Reason |
|---|---|---|---|
| `src/harness/table-gaps.ts`, rest-point part | utility | transform | Nothing intersects offset outlines or tests support directions. Use "Rest-point finder" in `08-RESEARCH.md`; prototype `probe/gaps.ts` |

Partly new: the bot's flip decision (when to press, timing error, misses). Its world, counts and step cap have analogs, the decision does not. Prototype `probe/bot.ts`.

## Metadata

**Analog search scope:** `src/harness`, `src/table`, `src/physics`, `src/game`, `src/render`, `src/sandbox`, `scripts`, Vitest configs
**Method:** main analogs read in full; long test files read in the cited ranges. No test was run; the exact-value claims in conflict 2 were computed in Node.
**Pattern extraction date:** 2026-12-23
