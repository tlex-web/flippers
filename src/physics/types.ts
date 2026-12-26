/**
 * Engine-agnostic physics contract for Flippers.
 *
 * This is THE interface the whole phase and every downstream phase (2-6) build
 * on. The physics engine (Planck.js today — D-01) is reachable ONLY through this
 * surface; nothing outside `src/physics/planck-world.ts` may import `planck`.
 * Keeping the contract engine-agnostic is what makes the engine decision
 * empirical and reversible (D-05): the same harness/proof runs unchanged against
 * Planck's `setBullet` CCD or a future custom swept solver.
 *
 * Everything is N-ball-ready (id-keyed collections, never a single hard-coded
 * ball) so deferred multiball is additive, not a rewrite (carry-forward).
 * All quantities are SI: meters, meters/second, radians.
 */

import type { ResolvedElement } from "../table/resolve";
import type { ElementKind } from "../table/spec";

/** A plain 2D value (meters). Not a Planck `Vec2`; deliberately engine-free. */
export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

/** A boundary/wall line segment (meters), for debug-draw and containment. */
export interface Segment {
  readonly a: Vec2;
  readonly b: Vec2;
}

/** Stable identity for a ball across frames (N-ball-ready). */
export type BallId = number;

/** Parameters to introduce a new ball through the interface. */
export interface BallSpec {
  /** Initial center position (meters). */
  readonly x: number;
  readonly y: number;
  /** Initial linear velocity (m/s). Defaults to 0. */
  readonly vx?: number;
  readonly vy?: number;
  /** Radius (meters). Defaults to the world's own `ballRadius`. */
  readonly radius?: number;
}

/**
 * A read-only snapshot of one ball. Instances are read out of a pooled array
 * that `step()` mutates in place — treat every field as read-only and copy out
 * anything you need to retain past the next `step()`.
 */
export interface BallState {
  readonly id: BallId;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly radius: number;
  readonly angle: number;
}

/**
 * A read-only snapshot of one flipper. The pooled snapshot holds one entry per
 * flipper mount in the active table spec (TABLE_SPEC mounts 0 and 1: the left
 * and right bats), refreshed in place by every `step()`.
 */
export interface FlipperState {
  readonly id: number;
  readonly pivotX: number;
  readonly pivotY: number;
  readonly angle: number;
  /**
   * Pivot to the tip EXTREME (meters), not to the tip circle's center: the
   * collider spans local x ∈ [0, length], with the hinge circle centred at
   * `tipRadius` and the tip circle at `length - tipRadius`.
   */
  readonly length: number;
  readonly halfWidth: number;
  /**
   * Rounded-tip radius (meters) — the D-08 addition for the Phase-2 capsule bat.
   * The bat is a "stadium": a rectangular core of half-thickness `halfWidth`
   * capped by a circle of this radius at the tip (and hinge). For the symmetric
   * capsule `tipRadius === halfWidth`; the renderer reads it to draw the rounded
   * end instead of a bare rectangle. Kept engine-agnostic so a future tapered
   * variant only has to split `halfWidth` — this field stays meaningful.
   */
  readonly tipRadius: number;
  /**
   * World-frame body angle of this bat's rest (droop) joint limit, in the same
   * frame as `angle` (left bat ≈ 0.39, mirrored right bat ≈ 2.75 on TABLE_SPEC).
   * Static geometry: never changes after construction. The engine may settle a
   * resting bat slightly past it (Planck's angular slop is ≈ 0.035 rad). The
   * flipper FSM reads it to enter `resting` only at the real rest limit (G-04-10).
   */
  readonly restLimitAngle: number;
}

/**
 * Coarse kind of contact that produced a collision event (D-12). Deliberately
 * coarse and never exploded into a per-pair enum:
 * - `"ball-wall"`: a ball against any static table element, sensors included
 *   (wall, chute, drain, bumper, slingshot, lane, rollover);
 * - `"ball-flipper"`: a ball against a flipper bat;
 * - `"ball-ball"`: two balls; `elementKind` is then `"ball"` and `elementId` is
 *   the other ball's id.
 * Consumers switch on `elementKind` + `elementId`, not on this field.
 */
export type CollisionEventType = "ball-wall" | "ball-ball" | "ball-flipper";

/**
 * What the non-ball side of a contact is: a spec `ElementKind`, or `"ball"`
 * only when `type` is `"ball-ball"`.
 */
export type CollisionPartnerKind = ElementKind | "ball";

/**
 * A one-way collision notification. Events are produced by `step()` and read out
 * via `drainEvents()` — they are drained, never pushed back into the engine.
 *
 * Normalized (D-12): `ballId` always names the ball side and
 * `elementKind`/`elementId` the element side, whichever fixture the engine
 * reported first. Element identity comes from the one table spec, so an event
 * names exactly the element that was drawn. For a ball-ball contact `ballId` is
 * the smaller id and `elementId` the larger.
 *
 * Records are POOLED and mutated in place on the next step: treat every field as
 * read-only and copy out anything retained past the next `step()`.
 */
export interface CollisionEvent {
  readonly type: CollisionEventType;
  /** The ball side of the contact. */
  readonly ballId: BallId;
  /** The element side: a spec `ElementKind`, or `"ball"` for ball-ball. */
  readonly elementKind: CollisionPartnerKind;
  /** Spec element id (or the other ball's id for ball-ball). */
  readonly elementId: number;
  /**
   * World contact point (meters). For a sensor (no manifold points) this is the
   * ball's center at the moment the overlap began.
   */
  readonly point: Vec2;
  /**
   * The ball's center (meters). For a solid contact it is read after the engine has
   * solved the hit and moved the ball for this step; for a sensor it equals `point`.
   */
  readonly center: Vec2;
  /**
   * Solver normal impulse magnitude (kg·m/s), a proxy for hit strength. Always
   * 0 for a sensor contact: sensors are never solved.
   */
  readonly normalImpulse: number;
}

/**
 * The engine-agnostic physics world. The renderer/game read state through the
 * accessors below; the fixed-step loop (`src/sim/loop.ts`) is the only thing
 * that calls `step()`.
 *
 * The accessors return references into pre-allocated pooled arrays/objects that
 * `step()` mutates — there is NO per-frame allocation on the read path. Do not
 * hold these references across a `step()`; copy out what you need.
 */
export interface PhysicsWorld {
  /** Default radius (meters) of a ball added to this world. */
  readonly ballRadius: number;
  /** Advance the simulation by exactly `dtSeconds` (a fixed step). */
  step(dtSeconds: number): void;
  /** Introduce a ball; returns its stable id (N-ball-ready). */
  addBall(spec: BallSpec): BallId;
  /**
   * Remove a ball by its id (no-op for an unknown id). Frees the engine body and
   * its pooled snapshot so a throwaway feed can recycle a single ball on drain
   * without leaking bodies (N-ball-ready: removing one leaves the rest intact).
   */
  removeBall(id: BallId): void;
  /** Pooled, id-keyed snapshot of every live ball. */
  getBalls(): readonly BallState[];
  /**
   * Pooled snapshot of every flipper the adapter built from the table spec's
   * flipper mounts, in mount order (one entry per bat).
   */
  getFlippers(): readonly FlipperState[];
  /**
   * Drive a flipper's motor (engine-agnostic hook, D-04/D-05). `direction > 0`
   * RAISES the flipper toward its up/held-up cradle limit; `direction < 0`
   * RETURNS it toward its rest/down limit; `0` holds. Only the SIGN is read: the
   * adapter maps it to the feel-tuned raise/return speeds AND applies each
   * flipper's engine-specific physical raise sign, so +1 raises BOTH the left bat
   * and the reference-angle-mirrored right bat (which counter-rotate and so need
   * opposite motor signs). No-op for an unknown id.
   */
  setFlipperMotor(id: number, direction: number): void;
  /**
   * Apply a world-space linear impulse `(ix, iy)` in kg·m/s at a ball's center of
   * mass (engine-agnostic hook, D-09). Purely linear: it changes the ball's
   * velocity by impulse / mass and adds no spin, and it wakes the ball. Call it
   * only BETWEEN fixed steps (the top-of-step hook), never inside `step()`.
   * No-op for an unknown id or a non-finite component. It is generic, not
   * plunger-specific: the plunger launch uses it today and the Phase 4 nudge
   * reuses it.
   */
  applyImpulse(ballId: BallId, ix: number, iy: number): void;
  /**
   * Switch a drop target (an element of kind `"target"`) on or off (09 D-01). Off, balls
   * pass through its place, a ball that lay on it wakes and falls, and
   * `getBoundarySegments()` lacks its sides. On again it is as solid as before, also for a
   * ball that is inside it by then: whoever switches it on makes sure that none is. Call it
   * only BETWEEN fixed steps, never while events are dispatched. No-op for any id that is
   * no target, and for a target already in that state.
   */
  setElementEnabled(elementId: number, enabled: boolean): void;
  /**
   * Put a ball at (x, y) in meters and keep it there (09 D-16): no speed, no spin, no
   * gravity. Other balls bounce off it, and it does not move (11 D-30). `getBalls()` shows
   * the place at once, before the next step. Call it only BETWEEN fixed steps. No-op for an
   * unknown id or a non-finite place. An impulse on a held ball does not move it.
   */
  holdBall(ballId: BallId, x: number, y: number): void;
  /**
   * Let a held ball go with the velocity (vx, vy) in m/s: from the next step on it rolls and
   * collides again. Nothing of its way before the hold is left, so the same place and
   * velocity give the same way. Call it only BETWEEN fixed steps. No-op for an unknown id, a
   * ball that is not held, or a non-finite velocity; a held ball then stays held.
   */
  releaseBall(ballId: BallId, vx: number, vy: number): void;
  /**
   * The id-keyed resolved table, built ONCE at construction from the table spec
   * (D-01/D-02). Returns the SAME array on every call. It is the single source
   * both the renderer and the containment harness derive from: the engine's
   * colliders were built from it, the renderer draws it, and the containment
   * boundary below is its solid subset, so what is hit and what is drawn
   * cannot drift.
   */
  getElements(): readonly ResolvedElement[];
  /**
   * Back-compat shim over `getElements()`: the solid (non-sensor) segments of
   * that same resolve, as the SAME object references (no second copy). This is
   * what the swept-containment invariant and the soak gates read.
   *
   * A LIVE list: always the same array, rewritten in place by `setElementEnabled()`. It
   * lacks the segments of every target that is switched off and has the same segment
   * objects again, in spec order, once the target is back on. Copy it to keep one state.
   */
  getBoundarySegments(): readonly Segment[];
  /**
   * Drain collision events accumulated since the last drain. The batch is a
   * reused view the adapter refills on the next drain: consumers read it and
   * never mutate it (no push, splice or reassignment), which the readonly
   * return type enforces (03-REVIEW IN-05).
   */
  drainEvents(): readonly CollisionEvent[];
  /** Pooled snapshot of active contact points this step (for debug-draw). */
  getContactPoints(): readonly Vec2[];
}
