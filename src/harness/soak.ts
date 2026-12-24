/**
 * Headless swept-containment soak — the SOLE tunnel-proof pass/fail gate (D-03).
 *
 * "I flung it and it held" is explicitly rejected as proof (D-03). Instead this
 * engine drives the ball/flipper/event INTERFACE (never Planck directly, D-05)
 * at the deterministic `FIXED_DT` step (D-04, plan 01-04), over a SEEDED sweep
 * of launch angle × speed × flipper phase — with launch speeds pushed PAST the
 * ball's real max velocity — flinging the ball at the thinnest wall and the
 * max-speed test flipper. Every step it applies the swept containment invariant
 * `sweptEscaped` (plan 01-05), which catches a ball that punches out and
 * re-enters between two 120 Hz steps (a naive "center inside the box" check does
 * NOT). On any escape it records the case SEED plus the full ball/flipper state
 * so the failure replays deterministically (re-run with `{ seeds: [seed] }`).
 *
 * Because the whole thing rides the interface, the identical proof would judge a
 * custom swept solver unchanged — that is what makes the engine decision (plan
 * 01-07) empirical rather than anecdotal. The `bullet` config toggles CCD off
 * for the negative control ONLY, proving the gate goes RED on real tunneling.
 */

import {
  FIXED_DT,
  FLIPPER_LOWER_ANGLE,
  FLIPPER_RETURN_SPEED,
  FLIPPER_UPPER_ANGLE,
  FLIPPER_UP_SPEED,
} from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import { PROOF_BOX_SPEC, PROOF_BOX_WORLD } from "../table/spec";
import type { TableSpec } from "../table/spec";
import { addContacts, countContact } from "./activity";
import type { ContactCounts, ContactKey, ContactTally, RunSetup } from "./activity";
import {
  batSide,
  batSideChanged,
  contactSlop,
  flipperSweptTunnel,
  sweptEscaped,
} from "./containment";
import type { BatSide } from "./containment";
import { mulberry32 } from "./prng";
import type { FlipperState, PhysicsWorld, Segment, Vec2 } from "../physics/types";

/** An axis-aligned spawn box for launch origins (meters). */
export interface OriginRegion {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/** Which stress target a case's launch is aimed at. */
export type LaunchMode = "thin-wall" | "flipper" | "free";

/** Configuration for a soak run. */
export interface SoakConfig {
  /**
   * Master seed for the sweep (mulberry32; NEVER `Math.random`, D-04). Each
   * case draws its own 32-bit seed from this stream, so any single case replays
   * deterministically from its logged seed via `{ seeds: [seed] }`.
   */
  readonly seed: number;
  /** Simulated seconds each case runs at `FIXED_DT` (fixed 120 Hz steps). */
  readonly durationSeconds: number;
  /**
   * Peak launch speed (m/s). Set PAST the ball's real max velocity: the fastest ball
   * of the play bot reached 18.4 m/s. The sweep draws each case's speed in
   * [0.6, 1.0] × maxLaunchSpeed, so at 60 m/s every launch exceeds real gameplay
   * speed, about twofold or more.
   */
  readonly maxLaunchSpeed: number;
  /** Number of sweep cases (angle × speed × flipper-phase). */
  readonly cases: number;
  /** CCD on/off. Default TRUE; FALSE only for the negative control. */
  readonly bullet?: boolean;
  /**
   * Adaptive angular sub-stepping on/off (D-01, plan 02-04). Default TRUE (the
   * PlanckWorld default). Set FALSE **only** for the FLIP-04 controls in
   * `flipper-tunnel.test.ts`, with CCD off. The one that proves the ROTATIONAL
   * guarantee drops the ball onto a bat that is already sweeping
   * (`dropOntoSweepingBat`): with N = 1 the ball comes out on the other side of the
   * bat. `bullet` is independent of this switch. Ignored when a custom `makeWorld`
   * is supplied; that control passes it to `openBoxWorlds`.
   */
  readonly subStepping?: boolean;
  /**
   * Replay hook: run EXACTLY these case seeds instead of deriving `cases` seeds
   * from `seed`. Feeding a logged failure seed here reproduces it identically.
   */
  readonly seeds?: readonly number[];
  /** Stop the whole run at the first failing case (fast negative control). */
  readonly stopOnFirstFailure?: boolean;
  /** Force every case's aim (negative control targets the thin wall). */
  readonly forceMode?: LaunchMode;
  /**
   * The drive mode that aims at the bat. When set, every case ignores the launch
   * generator and instead drops the ball straight DOWN through the test bat's
   * horizontal reach at `maxLaunchSpeed`. At the speeds used it arrives within two
   * steps, when the driver has not started the bat in most cases, so the bat is still
   * near-horizontal and hardly moves. It also SUPPRESSES the boundary-escape
   * check, isolating the flipper-swept invariant: with CCD off the fast ball also
   * tunnels the (thin) walls, and that boundary escape would otherwise trip first
   * and mask the flipper tunnel. With CCD off it proves the flipper-swept check has
   * TEETH (fires on a real bat pass-through). A short test in
   * `flipper-tunnel.test.ts` uses the same drive with CCD on, so the name is
   * historical. For a bat in motion use `dropOntoSweepingBat`.
   */
  readonly flipperNegativeControl?: boolean;
  /**
   * Drive and aim at both bats: the lowest bit of the case seed picks the bat (0
   * left, 1 right) and the other one is held. The driver then reads the bat's
   * position, so the bat keeps sweeping even when a ball turns it. Without this
   * only the left bat is driven and aimed at, and it can rest for a whole case.
   * Every soak gate sets it. It is opt-in because the v1.0 `soak-cases` recording
   * runs through `runSoak`, and the new driver sends other motor commands.
   */
  readonly driveBothBats?: boolean;
  /**
   * Drop the ball onto a bat that is already sweeping. The driven bat is first
   * pressed to its rest limit with the other motor at 0. Then the ball falls at the
   * case's `speed` onto a point 0.12 to 0.45 m along the bat, and the raise starts in
   * the same step, without the seeded delay. The ball arrives 0 to 5 steps after that;
   * a raise takes about 3. Place and arrival come from a second random stream, so no
   * draw of the case itself moves.
   *
   * Like `flipperNegativeControl` it leaves the boundary checks out. It is opt-in, and
   * `runSoak` refuses it without `driveBothBats`.
   */
  readonly dropOntoSweepingBat?: boolean;
  /**
   * Also fail a case when the ball's center changes sides of a bat between hinge and
   * tip, however many steps that takes (`batSide`). Checked on both bats after every
   * step and reported as "flipper-side". Opt-in, so the recorded soaks stay as they are.
   */
  readonly checkBatSides?: boolean;
  /**
   * The table the DEFAULT Planck factory builds. Defaults to `PROOF_BOX_SPEC`,
   * the calibrated fixture every Phase-1/2 gate (proof-box soak, FLIP-04, the
   * negative controls) assumes; pass `TABLE_SPEC` to soak the real playfield.
   * The proof box always gets its own 0.2 m ball (`PROOF_BOX_WORLD`); any other
   * table gets the shipped one.
   * Ignored when a custom `makeWorld` is supplied.
   */
  readonly table?: TableSpec;
  /**
   * Explicit spawn box for launch origins. When absent, origins are drawn from
   * the derived upper-region AABB (inside the walls, above the thin-wall
   * target), exactly as before. Either way every drawn origin passes the
   * clearance filter (see `MAX_ORIGIN_DRAWS`).
   */
  readonly originRegion?: OriginRegion;
  /**
   * NEGATIVE CONTROLS ONLY: replaces the derived thin-wall target as the aim
   * point of "thin-wall" launches (e.g. bumper 202's center, so a CCD-off run
   * proves the circle invariant has teeth). Absent = the shortest solid
   * segment's midpoint, exactly as before.
   */
  readonly aimTarget?: Vec2;
  /**
   * Injectable world factory — defaults to the Planck adapter. Keeps the soak
   * engine-agnostic (D-05): swap in any `PhysicsWorld` and the proof is unchanged.
   */
  readonly makeWorld?: (options: { readonly bullet: boolean }) => PhysicsWorld;
}

/** A copied-out ball snapshot (safe to retain past the next step). */
export interface BallSnapshot {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly radius: number;
  readonly angle: number;
}

/** A copied-out flipper snapshot. */
export interface FlipperSnapshot {
  readonly id: number;
  readonly pivotX: number;
  readonly pivotY: number;
  readonly angle: number;
  readonly length: number;
  readonly halfWidth: number;
}

/** The seeded launch parameters of one sweep case (all replay-deterministic). */
export interface CaseParams {
  readonly seed: number;
  readonly originX: number;
  readonly originY: number;
  /** Raw sweep angle in [0, 2π): launch direction (free) or aim jitter (aimed). */
  readonly angle: number;
  readonly speed: number;
  readonly mode: LaunchMode;
  /** Initial flipper motor direction (+1 / −1). */
  readonly flipperDir: number;
  /** Fixed-step delay before the flipper starts sweeping (phase offset). */
  readonly flipperPhaseSteps: number;
}

/**
 * Which barrier the ball tunnelled through: a boundary wall segment, a solid
 * circle element (a bumper, 03-REVIEW WR-05), or a moving flipper bat. "flipper" is
 * a clean pass within one step; "flipper-side" is the ball on the other side of the
 * bat, only looked for with `checkBatSides`. A pass that is both is "flipper-side".
 */
export type EscapeKind = "boundary" | "circle" | "flipper" | "flipper-side";

/** A recorded escape: everything needed to replay and diagnose the failure. */
export interface SoakFailure {
  /** Case seed — replay with `runSoak({ ...sameConfig, seeds: [seed] })`. */
  readonly seed: number;
  /** Which barrier was breached (a boundary wall, or the moving flipper bat). */
  readonly kind: EscapeKind;
  /** Fixed-step index at which the swept invariant tripped. */
  readonly step: number;
  /** Simulated time of the escape (seconds). */
  readonly simTime: number;
  readonly params: CaseParams;
  readonly ballState: BallSnapshot;
  readonly flipperState: FlipperSnapshot | null;
}

/** What a soak run really exercised, summed over all its cases. */
export interface SoakActivity {
  /**
   * Sweeps the driven bat really made, up or down, read from its angle. A motor
   * command the bat did not follow is not a flip, and neither is a bat the ball
   * turned (see `movedByMotor`).
   */
  readonly flips: number;
  /**
   * Cases in which the driven bat made at least one such sweep. Each gate requires
   * a floor: `flips` alone would pass on a single sweep in the whole run.
   */
  readonly sweptCases: number;
  /** `sweptCases` split by the bat that was driven: left, right. */
  readonly sweptByBat: readonly [number, number];
  /**
   * Cases whose first bat contact was with the driven bat while its motor turned it
   * faster than `TURNING_SPEED`. The speed is read from the bat's angle over that step
   * and only counts the way the motor asks: a hard hit can spin a bat that is held.
   */
  readonly turningHits: number;
  readonly contacts: ContactCounts;
}

/**
 * A world that consumes its own collision events, so the soak must read its
 * counts instead of draining it (a second drain would hide events from the rules).
 */
export interface SelfCountingWorld extends PhysicsWorld {
  /** Ball contacts per element kind and per bat since construction. */
  readonly contactCounts: ContactCounts;
}

/** The outcome of a soak run. */
export interface SoakResult {
  /** TRUE iff the ball never escaped in any case. */
  readonly passed: boolean;
  readonly failures: readonly SoakFailure[];
  readonly casesRun: number;
  /** Total SIMULATED fixed-step time actually run (seconds). */
  readonly simulatedSeconds: number;
  readonly bullet: boolean;
  /** What the run was made with, for `reportActivity`. The ball is NaN if no case ran. */
  readonly setup: RunSetup;
  /** A green result means nothing unless this is above zero: see `reportActivity`. */
  readonly activity: SoakActivity;
}

// --- Sweep tuning ---------------------------------------------------------- //

/** Clearance (m) beyond the ball radius keeping a launch origin off every wall. */
const LAUNCH_MARGIN = 0.05;

/** Aim jitter half-range (rad) applied to aimed launches (±20°). */
const AIM_JITTER = (Math.PI / 180) * 20;

/** Angle band (rad) near a joint limit at which the flipper reverses its sweep. */
const FLIPPER_LIMIT_EPS = 0.02;

/**
 * How close (rad) to a joint limit the `driveBothBats` driver turns the bat around.
 * A bat pressed against its rest limit settles 0.035 rad short of it (Planck's
 * angular slop), so this must be larger. At 0.02 the driver never sees the rest
 * limit, and the bat stops after its first sweep.
 */
const DRIVER_LIMIT_TOLERANCE = 0.06;

/**
 * Least mean number of flips per simulated second that a soak gate accepts. The
 * driven bat makes 22 to 27 when it never rests. `sweptCases` alone would accept a
 * bat that stops after its first sweep: with the tolerance above at 0.02 the
 * proof-box gate counts 192 swept cases of 210, but 0.5 flips per second (R1-WR-02).
 */
export const MIN_FLIPS_PER_SECOND = 12;

/** A bat that turns faster than this (rad/s) is in mid-sweep. It raises at 30, returns at 20. */
const TURNING_SPEED = 15;

/** Steps `dropOntoSweepingBat` presses the bat to its rest limit. A full return takes 5. */
const PRESS_STEPS = 12;

/** Air gap (m) between ball and bat that `dropOntoSweepingBat` leaves at the closest start. */
const DROP_GAP = 0.01;

/** A bat's full travel (rad) between its rest limit and its raised limit. */
const FLIPPER_TRAVEL = FLIPPER_UPPER_ANGLE - FLIPPER_LOWER_ANGLE;

/** Max flipper phase-offset delay (fixed steps) before a case starts sweeping. */
const MAX_FLIPPER_PHASE_STEPS = 60;

/**
 * Max origin draws per case before the clearance filter gives up. A drawn
 * origin strictly closer than `ballRadius + LAUNCH_MARGIN` to a solid
 * boundary segment (or than `radius + ballRadius + LAUNCH_MARGIN` to a
 * circle's center) is redrawn from the SAME case stream; if every draw is
 * rejected the run THROWS naming the case seed, so a spawn region with no
 * valid origin fails loudly instead of silently skipping cases. The first
 * valid draw consumes no extra rng values, so a case whose first draw is clear
 * (every `PROOF_BOX_SPEC` case) replays byte-identically.
 */
export const MAX_ORIGIN_DRAWS = 64;

// --- Geometry helpers (interface-only; no engine coupling) ----------------- //

interface Bounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

function boundsOf(walls: readonly Segment[]): Bounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const w of walls) {
    for (const p of [w.a, w.b]) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
  }
  return { minX, maxX, minY, maxY };
}

function segLength(s: Segment): number {
  return Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
}

/** Shortest distance from (px, py) to segment s. */
function pointSegmentDistance(px: number, py: number, s: Segment): number {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - s.a.x) * dx + (py - s.a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (s.a.x + t * dx), py - (s.a.y + t * dy));
}

/** A solid circle element's disk (bumpers), read off `getElements()`. */
export interface SolidCircle {
  readonly center: Vec2;
  readonly radius: number;
}

/** Every solid (non-sensor) circle element of the world. */
function solidCircles(world: PhysicsWorld): SolidCircle[] {
  const out: SolidCircle[] = [];
  for (const el of world.getElements()) {
    if (el.circle && !el.sensor) out.push(el.circle);
  }
  return out;
}

/**
 * Swept containment against solid circles (03-REVIEW WR-05). Circle elements
 * resolve to no boundary segments, so `sweptEscaped` cannot see bumpers. The
 * circle analogue of its "swept path strictly within `radius` of a wall" rule:
 * trips iff the chord `prev -> next` comes strictly closer than
 * `c.radius + radius` to a circle's center — a ball ending inside the disk
 * (penetration) or crossing it between two clear endpoints (pass-through). A
 * legitimate bounce off a convex disk keeps both legs in the outer half-plane
 * of the tangent at contact, so its chord never enters that band.
 */
export function circleSweptEscaped(
  prev: Vec2,
  next: Vec2,
  radius: number,
  circles: readonly SolidCircle[],
): boolean {
  const chord: Segment = { a: prev, b: next };
  for (const c of circles) {
    if (pointSegmentDistance(c.center.x, c.center.y, chord) < c.radius + radius) {
      return true;
    }
  }
  return false;
}

/** How fast (rad/s) this bat rose from its rest limit over the last step; below 0 it fell. */
function raiseRate(bat: FlipperState, preAngle: number): number {
  const rest = bat.restLimitAngle;
  return (Math.abs(bat.angle - rest) - Math.abs(preAngle - rest)) / FIXED_DT;
}

/**
 * Whether the motor turned this bat over the last step: the way `direction` asks
 * (+1 raises it away from its rest limit, -1 returns it) and at the motor's own
 * speed, within 10%. A bat that a ball turns moves at some other speed.
 */
function movedByMotor(bat: FlipperState, preAngle: number, direction: number): boolean {
  if (direction === 0) return false;
  const asked = direction > 0 ? FLIPPER_UP_SPEED : FLIPPER_RETURN_SPEED;
  return Math.abs(direction * raiseRate(bat, preAngle) - asked) < 0.1 * asked;
}

/** Which bat a case drives and aims at, as an index into `getFlippers()`: 0 left, 1 right. */
type BatIndex = 0 | 1;

/** The x of the point `fraction` of the way from a level bat's pivot to its tip. */
function batReachX(fl: FlipperState, bat: BatIndex, fraction: number): number {
  // The right bat points toward -x.
  return bat === 1 ? fl.pivotX - fl.length * fraction : fl.pivotX + fl.length * fraction;
}

/** A launch-origin acceptance test (true = the ball may spawn here). */
type OriginFilter = (x: number, y: number) => boolean;

/**
 * Origin clearance filter, read off the interface alone: a spawn point is
 * clear iff it is at least `ballRadius + LAUNCH_MARGIN` from every solid
 * boundary segment and at least `radius + ballRadius + LAUNCH_MARGIN` from
 * every circle element's center (bumpers are circles, not segments, so the
 * boundary alone would let a ball spawn inside one).
 */
function originClearanceFilter(world: PhysicsWorld, boundary: readonly Segment[]): OriginFilter {
  const clearance = world.ballRadius + LAUNCH_MARGIN;
  const circles = world
    .getElements()
    .map((el) => el.circle)
    .filter((c): c is NonNullable<typeof c> => c !== null);
  return (x, y) => {
    for (const s of boundary) {
      if (pointSegmentDistance(x, y, s) < clearance) return false;
    }
    for (const c of circles) {
      if (Math.hypot(x - c.center.x, y - c.center.y) < c.radius + clearance) {
        return false;
      }
    }
    return true;
  };
}

/**
 * Midpoint of the thinnest interior wall, derived from the interface alone: the
 * outer perimeter edges span the full box, so the deliberately thin interior
 * wall (plan 01-02) is simply the SHORTEST boundary segment. A primary aim. On the real
 * table it is the slope of the guide above the drop bank since 09-11, and was a chord of the
 * arc at the top left before; the activity line prints it (R1-IN-09).
 */
function thinWallTarget(boundary: readonly Segment[]): Vec2 {
  let shortest: Segment | undefined;
  let best = Infinity;
  for (const s of boundary) {
    const len = segLength(s);
    if (len < best) {
      best = len;
      shortest = s;
    }
  }
  if (!shortest) return { x: 0, y: 0 };
  return {
    x: (shortest.a.x + shortest.b.x) / 2,
    y: (shortest.a.y + shortest.b.y) / 2,
  };
}

/**
 * Mid-reach of the max-speed test flipper's sweep zone, read straight off the
 * interface (`getFlippers`). The swinging bat crosses this point every sweep,
 * so aiming a launch here stresses the dynamic thin fast-mover — the textbook
 * "bullet-through-paper" tunneling case (PHYS-02).
 */
function flipperTarget(world: PhysicsWorld, bat: BatIndex): Vec2 {
  const fl = world.getFlippers()[bat];
  if (!fl) return { x: 1, y: 1.5 };
  return { x: batReachX(fl, bat, 0.6), y: fl.pivotY };
}

/**
 * FLIPPER negative-control launch: drop the ball straight DOWN through the bat's
 * horizontal reach at max speed. The x offset along the bat is derived from the
 * case's sweep angle (deterministic), so cases spread across the bat. The ball
 * arrives within two steps, while the bat is mostly still held near-horizontal, and
 * cleanly tunnels it with CCD off. Read off the interface (`getFlippers`), never
 * Planck.
 */
function flipperThroughLaunch(
  world: PhysicsWorld,
  bat: BatIndex,
  params: CaseParams,
  maxLaunchSpeed: number,
): { originX: number; originY: number; vx: number; vy: number } {
  const fl = world.getFlippers()[bat];
  if (!fl) {
    return { originX: 1, originY: 0.5, vx: 0, vy: maxLaunchSpeed };
  }
  // Aim between 0.4 and 1.0 of the bat's length — its mid-to-tip span, where a straight-down chord crosses the near-horizontal centerline with both
  // endpoints clear of the (corner-anchored) pivot.
  const frac = params.angle / (Math.PI * 2); // [0,1) — deterministic per case
  const originX = batReachX(fl, bat, 0.4 + 0.6 * frac);
  const originY = fl.pivotY - 1.2; // well above the bat so it arrives at full speed
  return { originX, originY, vx: 0, vy: maxLaunchSpeed };
}

/**
 * The `dropOntoSweepingBat` launch, for a bat that lies at its rest limit. The height
 * is counted from the level bat, which the raise passes halfway.
 */
function sweepingBatLaunch(
  bat: FlipperState,
  batIndex: BatIndex,
  params: CaseParams,
  ballRadius: number,
  ceilingY: number,
): { originX: number; originY: number; vx: number; vy: number } {
  const rng = mulberry32(params.seed ^ 0x9e3779b9);
  const along = 0.12 + rng() * 0.33;
  const leadSteps = Math.floor(rng() * 5);
  const jitterSteps = rng();
  const fall = params.speed * FIXED_DT * (leadSteps + jitterSteps);
  const originY = bat.pivotY - bat.halfWidth - ballRadius - DROP_GAP - fall;
  if (originY - ballRadius < ceilingY) {
    throw new Error(
      `soak: no room to drop the ball at ${params.speed.toFixed(1)} m/s ` +
        `(case seed=${params.seed}); lower maxLaunchSpeed`,
    );
  }
  return {
    originX: batReachX(bat, batIndex, along / bat.length),
    originY,
    vx: 0,
    vy: params.speed,
  };
}

// --- Seeded case generation ------------------------------------------------ //

/** Derive `count` independent 32-bit case seeds from a master seed. */
function deriveSeeds(masterSeed: number, count: number): number[] {
  const master = mulberry32(masterSeed);
  const seeds: number[] = [];
  for (let i = 0; i < count; i++) {
    seeds.push(Math.floor(master() * 0x1_0000_0000) >>> 0);
  }
  return seeds;
}

/**
 * Build one case's launch parameters from its seed. Draw order is FIXED so the
 * same seed always yields the same case → deterministic replay (D-04).
 */
function makeCaseParams(
  caseSeed: number,
  config: SoakConfig,
  target: Vec2,
  bounds: Bounds,
  ballRadius: number,
  isClear: OriginFilter,
): CaseParams {
  const rng = mulberry32(caseSeed);
  const margin = ballRadius + LAUNCH_MARGIN;

  // Origin: the explicit spawn box when configured; otherwise an interior point
  // in the upper region (above the thin wall / flipper targets) so aimed
  // launches travel DOWN the field into the stress targets.
  const region = config.originRegion;
  const loX = region ? region.minX : bounds.minX + margin;
  const hiX = region ? region.maxX : bounds.maxX - margin;
  const loY = region ? region.minY : bounds.minY + margin;
  const hiY = region ? region.maxY : target.y - margin;
  // Clearance filter: redraw (x then y, same stream) until clear. The first
  // accepted draw consumes exactly the two values it always did.
  let originX = NaN;
  let originY = NaN;
  let accepted = false;
  for (let draw = 0; draw < MAX_ORIGIN_DRAWS; draw++) {
    originX = loX + rng() * Math.max(0, hiX - loX);
    originY = loY + rng() * Math.max(0, hiY - loY);
    if (isClear(originX, originY)) {
      accepted = true;
      break;
    }
  }
  if (!accepted) {
    throw new Error(
      `soak: no clear launch origin for case seed=${caseSeed} after ` +
        `${MAX_ORIGIN_DRAWS} draws in x[${loX}, ${hiX}] y[${loY}, ${hiY}]`,
    );
  }

  const angle = rng() * Math.PI * 2;
  // Every case exceeds the ball's real max velocity (see maxLaunchSpeed docs).
  const speed = (0.6 + rng() * 0.4) * config.maxLaunchSpeed;

  const modePick = Math.floor(rng() * 3); // drawn always, to keep the stream stable
  const mode: LaunchMode =
    config.forceMode ?? (modePick === 0 ? "thin-wall" : modePick === 1 ? "flipper" : "free");

  const flipperDir = rng() < 0.5 ? 1 : -1;
  const flipperPhaseSteps = Math.floor(rng() * MAX_FLIPPER_PHASE_STEPS);

  return {
    seed: caseSeed,
    originX,
    originY,
    angle,
    speed,
    mode,
    flipperDir,
    flipperPhaseSteps,
  };
}

/** Resolve a case's launch velocity: full-circle (free) or aimed-with-jitter. */
function launchVelocity(params: CaseParams, thin: Vec2, flipper: Vec2): { vx: number; vy: number } {
  if (params.mode === "free") {
    return {
      vx: Math.cos(params.angle) * params.speed,
      vy: Math.sin(params.angle) * params.speed,
    };
  }
  const aim = params.mode === "thin-wall" ? thin : flipper;
  const base = Math.atan2(aim.y - params.originY, aim.x - params.originX);
  // Map angle ∈ [0, 2π) → jitter ∈ [−AIM_JITTER, +AIM_JITTER).
  const jitter = (params.angle / Math.PI - 1) * AIM_JITTER;
  const dir = base + jitter;
  return { vx: Math.cos(dir) * params.speed, vy: Math.sin(dir) * params.speed };
}

// --- One case -------------------------------------------------------------- //

function runCase(
  caseSeed: number,
  config: SoakConfig,
  bullet: boolean,
  makeWorld: (options: { readonly bullet: boolean }) => PhysicsWorld,
): {
  failure: SoakFailure | null;
  steps: number;
  bat: BatIndex;
  flips: number;
  turningHit: boolean;
  contacts: ContactCounts;
  ballRadius: number;
  /** Where "thin-wall" launches aim (m). */
  aim: Vec2;
} {
  const driveBothBats = config.driveBothBats === true;
  // Read from the seed itself, so it takes no draw from the case's random stream.
  const bat: BatIndex = driveBothBats && (caseSeed & 1) === 1 ? 1 : 0;
  const world = makeWorld({ bullet });
  const ownCounts = (world as Partial<SelfCountingWorld>).contactCounts;
  const drained: ContactTally = {};
  const contacts: ContactCounts = ownCounts ?? drained;
  let flips = 0;
  let sweptDir = 0; // direction of the last counted sweep
  let batTouched = false; // whether the ball has met any bat yet
  let turningHit = false;
  const ballRadius = world.ballRadius;
  const boundary = world.getBoundarySegments();
  const bounds = boundsOf(boundary);
  const thin = config.aimTarget ?? thinWallTarget(boundary);
  const flipper = flipperTarget(world, bat);
  const circles = solidCircles(world);

  const params = makeCaseParams(
    caseSeed,
    config,
    thin,
    bounds,
    ballRadius,
    originClearanceFilter(world, boundary),
  );

  // The flipper negative control isolates the flipper-swept invariant: it drops
  // the ball straight through the bat and SUPPRESSES the boundary check (a CCD-off
  // ball also tunnels the walls, which would otherwise trip first and mask the
  // flipper tunnel). Otherwise, use the seeded sweep launch.
  // `dropOntoSweepingBat` leaves the boundary out in the same way.
  const dropped = config.dropOntoSweepingBat === true ? world.getFlippers()[bat] : undefined;
  const ignoreBoundary = config.flipperNegativeControl === true || dropped !== undefined;
  if (dropped) {
    const other = world.getFlippers()[1 - bat];
    if (other) world.setFlipperMotor(other.id, 0);
    world.setFlipperMotor(dropped.id, -1);
    for (let i = 0; i < PRESS_STEPS; i++) world.step(FIXED_DT);
  }
  const launch = dropped
    ? sweepingBatLaunch(dropped, bat, params, ballRadius, bounds.minY)
    : ignoreBoundary
      ? flipperThroughLaunch(world, bat, params, config.maxLaunchSpeed)
      : {
          originX: params.originX,
          originY: params.originY,
          ...launchVelocity(params, thin, flipper),
        };
  world.addBall({
    x: launch.originX,
    y: launch.originY,
    vx: launch.vx,
    vy: launch.vy,
    radius: ballRadius,
  });

  // Swept check uses a slop-aware effective radius (see `contactSlop`).
  const effRadius = ballRadius - contactSlop(ballRadius);
  const totalSteps = Math.max(1, Math.round(config.durationSeconds / FIXED_DT));

  let prevX = launch.originX;
  let prevY = launch.originY;
  let flipperDir = params.flipperDir;
  // The drop times its ball against a raise that starts on the first step.
  const phaseSteps = dropped ? 0 : params.flipperPhaseSteps;

  // Sweep-reversal state of the driver used without `driveBothBats`, which always
  // drives the left bat (index 0). It reverses from the OBSERVED motion direction vs
  // the named world-angle limits — NOT from the motor sign — so it is independent of
  // the adapter's per-flipper raise sign (the harness must not assume `+1 == toward
  // FLIPPER_UPPER_ANGLE`; that per-flipper sign lives in the adapter now, D-05/gap
  // 01). Seeded initial dir + deterministic angles keep replay byte-identical.
  const flInit = world.getFlippers()[bat];
  const drivenBat: ContactKey = `flipper${flInit?.id ?? bat}`;
  let sweepPrevAngle = flInit ? flInit.angle : 0;

  // Reusable per-flipper pre-step angle buffer (grow-only, index-aligned with
  // getFlippers()). Filled BEFORE each world.step() so the intra-step swept
  // sector of EVERY bat is bounded by its own start angle (see the copy-out note
  // below). Declared once here — no per-step allocation in the loop body.
  const preAngles: number[] = [];

  // The side of each bat the ball was on after the last step, for `checkBatSides`.
  // It starts from the launch point, so a pass on the first step counts too.
  const checkBatSides = config.checkBatSides === true;
  const batSides: BatSide[] = world
    .getFlippers()
    .map((f) => batSide(prevX, prevY, f.pivotX, f.pivotY, f.angle, f.length));

  // The walls that stood during the step (D-29). Drop targets fall and rise between two
  // steps, so the list is copied before each one. Read after the step instead, a target
  // that rises behind a ball that has just left its place would count as an escape.
  const standing: Segment[] = [];

  for (let step = 1; step <= totalSteps; step++) {
    // Drive the flipper phase on the AIMED flipper (the bat the launch targets):
    // hold through the phase delay, then sweep back and forth across its full arc
    // at the feel speeds so the ball can also meet it mid-sweep.
    //
    // With `driveBothBats` the bat's position alone decides: at the rest limit
    // raise, at the raised limit return, in between keep going. Neither a command
    // the bat cannot follow nor a ball that turns the bat can leave it at rest.
    //
    // Without it, reverse the motor just BEFORE the bat reaches the limit it is heading toward, detected
    // from the OBSERVED motion direction (angleDelta) against the named world-angle
    // limits (valid for index 0, whose world angle equals its joint angle,
    // referenceAngle 0). Reading the observed direction — not the motor sign — keeps
    // this independent of the adapter's per-flipper raise sign (gap 01); reversing
    // BEFORE the limit keeps the bat sweeping SMOOTHLY at peak ω, avoiding the Box2D
    // limit-jam whose jam-RELEASE burst would rotate the bat a large arc in one step
    // with a stale (≈0) joint speed, from which adaptive sub-stepping would pick too
    // few sub-steps.
    let asked = 0; // what this step asks of the driven bat's motor
    const flippers = world.getFlippers();
    const flPre = flippers[bat];
    if (driveBothBats) {
      const other = flippers[1 - bat];
      if (other) world.setFlipperMotor(other.id, 0);
    }
    if (flPre) {
      if (step < phaseSteps) {
        world.setFlipperMotor(flPre.id, 0);
        sweepPrevAngle = flPre.angle;
      } else {
        if (driveBothBats) {
          const raised = Math.abs(flPre.angle - flPre.restLimitAngle);
          if (raised <= DRIVER_LIMIT_TOLERANCE) flipperDir = 1;
          else if (raised >= FLIPPER_TRAVEL - DRIVER_LIMIT_TOLERANCE) flipperDir = -1;
        } else {
          const angleDelta = flPre.angle - sweepPrevAngle;
          const nearUpper = flPre.angle >= FLIPPER_UPPER_ANGLE - FLIPPER_LIMIT_EPS;
          const nearLower = flPre.angle <= FLIPPER_LOWER_ANGLE + FLIPPER_LIMIT_EPS;
          if ((angleDelta > 0 && nearUpper) || (angleDelta < 0 && nearLower)) {
            flipperDir = -flipperDir; // approaching a limit → sweep back the other way
          }
        }
        world.setFlipperMotor(flPre.id, flipperDir);
        asked = flipperDir;
        sweepPrevAngle = flPre.angle;
      }
    }

    // Capture EVERY flipper's angle BEFORE the step. `getFlippers()` returns live
    // pooled references (the same objects it returns post-step), so their `.angle`
    // would read the POST-step value after `world.step()` — copy each out now to
    // bound that bat's intra-step swept sector for the per-flipper tunnel check.
    preAngles.length = 0;
    for (let i = 0; i < flippers.length; i++) {
      const f = flippers[i];
      preAngles.push(f ? f.angle : NaN);
    }

    const walls = world.getBoundarySegments();
    standing.length = 0;
    for (let i = 0; i < walls.length; i++) standing.push(walls[i] as Segment);

    const touchesBefore = contacts[drivenBat] ?? 0;
    world.step(FIXED_DT);
    if (ownCounts === undefined) {
      const events = world.drainEvents();
      for (let i = 0; i < events.length; i++) {
        const event = events[i];
        if (event) countContact(drained, event);
      }
    }

    // One flip per sweep, on its first step at motor speed that no ball disturbed.
    const untouched = (contacts[drivenBat] ?? 0) === touchesBefore;
    const drivenPre = preAngles[bat];
    if (flPre && drivenPre !== undefined && asked !== sweptDir && untouched) {
      if (movedByMotor(flPre, drivenPre, asked)) {
        flips++;
        sweptDir = asked;
      }
    }

    if (!batTouched && (contacts.flipper ?? 0) > 0) {
      batTouched = true;
      if (flPre && drivenPre !== undefined && !untouched) {
        turningHit = asked * raiseRate(flPre, drivenPre) > TURNING_SPEED;
      }
    }

    const ball = world.getBalls()[0];
    if (!ball) break;
    const nextX = ball.x;
    const nextY = ball.y;
    const prev: Vec2 = { x: prevX, y: prevY };
    const next: Vec2 = { x: nextX, y: nextY };

    // The per-step checks against the ball/flipper INTERFACE (D-05):
    //   1. Static boundary (incl. the thin interior wall) via the slop-aware
    //      swept containment invariant — catches tunnel-through + poke-and-return.
    //   2. EVERY flipper: each bat is a MOVING thin wall that rotates up to
    //      ~14°/step, so testing only its POST-step centerline would MISS a ball
    //      that passes through where the bat WAS mid-sweep. `flipperSweptTunnel`
    //      sub-samples each bat's INTRA-STEP swept sector (its pre-angle ->
    //      post-angle, read off getFlippers) and trips iff the ball's chord
    //      crosses the bat while BOTH endpoints are clear of the (radius +
    //      tipRadius) capsule band — a genuine pass-through. The check runs on
    //      ALL flippers, but a case drives and aims at one bat only: for the other
    //      this covers the hits it gets where it stands, not a sweep. Proves the property independently of
    //      Planck's CCD (D-03), rather than leaning on the engine.
    //   3. Solid circles (bumpers) — not in the boundary segments, so checked
    //      with the circle analogue of (1) (03-REVIEW WR-05). Suppressed with
    //      the boundary check under the flipper negative control.
    //   4. With `checkBatSides`, the side of each bat the ball is on: catches a ball
    //      that sinks through over several steps, which (2) cannot see.
    const escapedBoundary = ignoreBoundary ? false : sweptEscaped(prev, next, effRadius, standing);
    const escapedCircle =
      !ignoreBoundary && !escapedBoundary
        ? circleSweptEscaped(prev, next, effRadius, circles)
        : false;
    let flipperKind: EscapeKind | null = null;
    let trippedFlipper: FlipperState | null = null;
    const flippersPost = world.getFlippers();
    for (let i = 0; i < flippersPost.length; i++) {
      const fl = flippersPost[i];
      const preAngle = preAngles[i];
      if (!fl || preAngle === undefined || Number.isNaN(preAngle)) continue;
      if (checkBatSides) {
        const side = batSide(nextX, nextY, fl.pivotX, fl.pivotY, fl.angle, fl.length);
        if (batSideChanged(batSides[i] ?? 0, side)) {
          flipperKind = "flipper-side";
          trippedFlipper = fl;
          break;
        }
        batSides[i] = side;
      }
      if (
        flipperSweptTunnel(
          prev,
          next,
          ballRadius,
          { x: fl.pivotX, y: fl.pivotY },
          fl.length,
          fl.tipRadius,
          preAngle,
          fl.angle,
        )
      ) {
        flipperKind = "flipper";
        trippedFlipper = fl;
        break;
      }
    }

    const kind: EscapeKind | null = escapedBoundary
      ? "boundary"
      : escapedCircle
        ? "circle"
        : flipperKind;
    if (kind !== null) {
      // Record the flipper that tripped (or, for a boundary escape, the aimed
      // flipper as context) so the failure replays with full state.
      const recordFl = trippedFlipper ?? flippersPost[bat] ?? null;
      const failure: SoakFailure = {
        seed: caseSeed,
        kind,
        step,
        simTime: step * FIXED_DT,
        params,
        ballState: {
          id: ball.id,
          x: ball.x,
          y: ball.y,
          vx: ball.vx,
          vy: ball.vy,
          radius: ball.radius,
          angle: ball.angle,
        },
        flipperState: recordFl
          ? {
              id: recordFl.id,
              pivotX: recordFl.pivotX,
              pivotY: recordFl.pivotY,
              angle: recordFl.angle,
              length: recordFl.length,
              halfWidth: recordFl.halfWidth,
            }
          : null,
      };
      return {
        failure,
        steps: step,
        bat,
        flips,
        turningHit,
        contacts,
        ballRadius: ball.radius,
        aim: thin,
      };
    }

    prevX = nextX;
    prevY = nextY;
  }

  return {
    failure: null,
    steps: totalSteps,
    bat,
    flips,
    turningHit,
    contacts,
    ballRadius,
    aim: thin,
  };
}

// --- Public entry ---------------------------------------------------------- //

/**
 * Run the seeded sweep-matrix soak. Returns `{ passed, failures, ... }`; the
 * gate and negative control assert on `passed`. `passed === false` carries one
 * failure record per failing case, each with a replayable seed + full state.
 */
export function runSoak(config: SoakConfig): SoakResult {
  if (config.dropOntoSweepingBat && !config.driveBothBats) {
    throw new Error("soak: dropOntoSweepingBat needs driveBothBats");
  }
  const bullet = config.bullet ?? true;
  // Thread the sub-stepping switch into the default Planck adapter (the FLIP-04
  // sub-stepping control passes { subStepping: false }); when undefined the
  // adapter's default (true) applies. `bullet` is passed independently so the two
  // switches stay orthogonal (CCD vs the rotational sub-stepping guarantee). The
  // table is named explicitly (default PROOF_BOX_SPEC) so the calibrated gates
  // never depend on the adapter's own default, and the box brings its own ball
  // radius.
  const table = config.table ?? PROOF_BOX_SPEC;
  const tableOptions = table === PROOF_BOX_SPEC ? PROOF_BOX_WORLD : { table };
  const makeWorld =
    config.makeWorld ??
    ((options) =>
      new PlanckWorld(
        // Omit `subStepping` entirely when unset so the adapter default (true)
        // applies (exactOptionalPropertyTypes forbids passing an explicit
        // `undefined`); pass the concrete boolean only for that control.
        config.subStepping === undefined
          ? { ...tableOptions, bullet: options.bullet }
          : { ...tableOptions, bullet: options.bullet, subStepping: config.subStepping },
      ));
  const caseSeeds = config.seeds ? [...config.seeds] : deriveSeeds(config.seed, config.cases);

  const failures: SoakFailure[] = [];
  let casesRun = 0;
  let simulatedSteps = 0;
  let flips = 0;
  let turningHits = 0;
  const sweptByBat: [number, number] = [0, 0];
  let ballRadius = NaN;
  // The two drives that drop the ball onto a bat aim at no wall.
  const aims = !config.dropOntoSweepingBat && !config.flipperNegativeControl;
  let aim: Vec2 | undefined;
  const contacts: ContactTally = {};

  for (const caseSeed of caseSeeds) {
    const ran = runCase(caseSeed, config, bullet, makeWorld);
    const { failure } = ran;
    casesRun++;
    simulatedSteps += ran.steps;
    flips += ran.flips;
    ballRadius = ran.ballRadius;
    if (aims) aim = ran.aim;
    if (ran.flips > 0) sweptByBat[ran.bat]++;
    if (ran.turningHit) turningHits++;
    addContacts(contacts, ran.contacts);
    if (failure) {
      failures.push(failure);
      if (config.stopOnFirstFailure) break;
    }
  }

  return {
    passed: failures.length === 0,
    failures,
    casesRun,
    simulatedSeconds: simulatedSteps * FIXED_DT,
    bullet,
    setup: {
      ballRadius,
      launchSpeed: config.maxLaunchSpeed,
      // A replay runs the seeds it was given, not cases drawn from this one.
      ...(config.seeds ? {} : { seed: config.seed }),
      cases: casesRun,
      ...(aim ? { aim } : {}),
    },
    activity: {
      flips,
      sweptCases: sweptByBat[0] + sweptByBat[1],
      sweptByBat,
      turningHits,
      contacts,
    },
  };
}

/** A run's flips and contacts as one flat record, for `reportActivity`. */
export function soakCounts(result: SoakResult): Record<string, number> {
  const { flips, sweptCases, sweptByBat, turningHits, contacts } = result.activity;
  const [sweptBat0, sweptBat1] = sweptByBat;
  return { flips, sweptCases, sweptBat0, sweptBat1, turningHits, ...contacts };
}

/** One-line, replay-ready description of a failure (for the gate's CI log). */
export function describeFailure(f: SoakFailure): string {
  const b = f.ballState;
  return (
    `ESCAPE[${f.kind}] seed=${f.seed} step=${f.step} t=${f.simTime.toFixed(3)}s ` +
    `mode=${f.params.mode} launchSpeed=${f.params.speed.toFixed(1)}m/s ` +
    `ball=(x:${b.x.toFixed(4)}, y:${b.y.toFixed(4)}, ` +
    `vx:${b.vx.toFixed(3)}, vy:${b.vy.toFixed(3)}) ` +
    `flipperAngle=${f.flipperState ? f.flipperState.angle.toFixed(4) : "n/a"} ` +
    `— replay: runSoak({ ...config, seeds: [${f.seed}] })`
  );
}
