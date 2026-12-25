/**
 * ONE AIMED FLIP: a ball rolls along a drooping bat toward its tip, and the bat flips
 * once. It is the shot of `pads.test.ts` (08-09), in a file of its own because the orbit
 * and the saucer probes need the same one (09-07).
 *
 * The caller says what to look at, through callbacks, and when to stop. Test code only:
 * it builds a new world for every flip.
 */

import { CollisionRouter } from "../app/collision-router";
import { BALL_RADIUS_M, FIXED_DT, FLIPPER_HALF_WIDTH_M } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallState, CollisionEvent, Vec2 } from "../physics/types";
import type { TableSpec } from "../table/spec";
import { distToSegment } from "./table-gaps";

/** Contact points along the bat (meters): 0.02 to 0.49. At 0.5 the bat ends. */
export const FLIP_PLACES: readonly number[] = Array.from({ length: 48 }, (_, i) => 0.02 + 0.01 * i);
/** How fast the ball rolls toward the tip when the bat flips (m/s). */
export const FLIP_ROLLS: readonly number[] = [0, 1, 2];

/** A shot of the probes of orbits and missions: the bat is held as a player does (steps, 0.2 s). */
export const SHOT_HOLD_STEPS = 24;
/** Its longest flight (steps, 10 s). It ends before that at the next bat touch or the drain. */
export const SHOT_FLIGHT_STEPS = 1200;

/**
 * Least number of paid orbit shots of the 144 starts of each bat, on the far lane. The
 * research paid 109 of 549 up the right lane and 64 of 549 up the left one (09-RESEARCH,
 * "4. Orbits"), and half of that share is 14.3 and 8.4. Measured here at 0.10 m: 19 and 12, so
 * the room is 4 and 3 shots. Before the cup it was 21 and 15: it catches 2 and 3 of these
 * shots (D-13). Without guide and cup the 0.12 m ball gives 13 and 11, the 0.09 m ball 19 and
 * 19, and those need half of 13 and 11. With both they give 12 and 10, and 15 and 14 (09-16).
 */
export const FAR_ORBIT_FLOORS =
  BALL_RADIUS_M === 0.1
    ? { rightFromLeftBat: 15, leftFromRightBat: 9 }
    : { rightFromLeftBat: 6, leftFromRightBat: 5 };

/** Steps both bats droop before the ball is placed. */
const SETTLE_STEPS = 30;
/** A flight has left the bat this far above the hinge (meters). */
const AWAY_M = 0.45;

/** The flight as the callbacks see it. The world updates `ball` in place. */
export interface Flight {
  readonly ball: BallState;
  /** Whether the ball has left the bat: it was once 0.45 m above the hinge. */
  readonly away: boolean;
}

/** Rules that live on a probe's world: serviced once per step, right after the contacts. */
export type RulesFactory = (world: PlanckWorld, router: CollisionRouter) => { service(): void };

export interface AimedFlipOptions {
  readonly table: TableSpec;
  /** The bat that flips: 0 is the left one, 1 the right one. */
  readonly bat: 0 | 1;
  /** Where the ball starts, along the bat from its hinge (meters). */
  readonly place: number;
  /** How fast it rolls toward the tip (m/s). */
  readonly roll: number;
  /** Longest flight (steps). */
  readonly maxSteps: number;
  /**
   * The bat goes down again this many steps after the flip. Left out, it stays up to the
   * end, as in the reach count.
   */
  readonly releaseAfter?: number;
  /** Rules to run. They hear each contact before `onEvent` does. Default: none, so nothing kicks. */
  readonly rules?: RulesFactory;
  /** Called for every contact, in the step it happens. */
  readonly onEvent?: (event: CollisionEvent, flight: Flight) => void;
  /** Called after every step, its contacts and its rules. Return true to end the flight. */
  readonly onStep?: (flight: Flight) => boolean | void;
}

/**
 * Play one flip. Returns the finished flight, or null when the ball would start inside a
 * wall: at the root of the bat there is no room beside the end of the funnel wall
 * (08-REVIEW-ROUND1 R1-IN-01).
 */
export function aimedFlip(options: AimedFlipOptions): Flight | null {
  const { table, bat: id, place, roll, maxSteps, releaseAfter = Infinity } = options;
  const world = new PlanckWorld({ table });
  for (let i = 0; i < SETTLE_STEPS; i++) {
    world.setFlipperMotor(0, -1);
    world.setFlipperMotor(1, -1);
    world.step(FIXED_DT);
  }
  const bat = world.getFlippers().find((f) => f.id === id);
  if (!bat) throw new Error(`no flipper ${id}`);
  // `u` runs along the bat to its tip, `n` points up from it.
  const ux = Math.cos(bat.angle);
  const uy = Math.sin(bat.angle);
  const side = ux > 0 ? 1 : -1;
  const off = FLIPPER_HALF_WIDTH_M + BALL_RADIUS_M + 0.002;
  const start: Vec2 = {
    x: bat.pivotX + place * ux + off * side * uy,
    y: bat.pivotY + place * uy - off * side * ux,
  };
  if (world.getBoundarySegments().some((s) => distToSegment(start, s) < BALL_RADIUS_M)) {
    return null;
  }
  world.addBall({ ...start, vx: roll * ux, vy: roll * uy });
  const ball = world.getBalls()[0];
  if (!ball) throw new Error("no ball was added");

  const flight = { ball, away: false };
  const router = new CollisionRouter(world);
  const rules = options.rules?.(world, router);
  router.register((e) => options.onEvent?.(e, flight));
  world.drainEvents();

  world.setFlipperMotor(id, 1);
  for (let step = 0; step < maxSteps; step++) {
    if (step === releaseAfter) world.setFlipperMotor(id, -1);
    world.step(FIXED_DT);
    if (ball.y < bat.pivotY - AWAY_M) flight.away = true;
    router.dispatch();
    rules?.service();
    if (options.onStep?.(flight)) break;
  }
  return flight;
}
