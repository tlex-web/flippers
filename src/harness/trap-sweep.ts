/**
 * TRAP SWEEP (08-08, BALL-05): drops seeded balls on idle bats, follows each one
 * for a while and says which never drained and where they lie. No asserts here:
 * they are in trap-sweep.test.ts.
 *
 * Every drop gets its own world. The bats hang at rest with motor 0, and the
 * slings and bumpers kick as in play, unless a control turns them off.
 *
 * The draw keeps clear of every wall, sling and bumper, but not of the bats: a
 * ball low above a bat may start inside it, and the solver pushes it out. Such a
 * ball starts above the bat's axis, so it leaves upward, where a ball can be.
 */

import { CollisionRouter } from "../app/collision-router";
import { ReactiveElements, type RulesGate } from "../game/reactive-elements";
import { FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { Segment, Vec2 } from "../physics/types";
import { resolve } from "../table/resolve";
import { CHUTE_X, PLAYFIELD_CENTER_X } from "../table/spec";
import type { TableSpec } from "../table/spec";
import { distToSegment, playArea } from "./table-gaps";
import { mulberry32 } from "./prng";

/** What to drop, on which table, and for how long to watch it. */
export interface TrapSweepSetup {
  readonly table: TableSpec;
  /** Ball radius (meters). */
  readonly ballRadius: number;
  readonly seed: number;
  /** Number of balls, each dropped in its own world. */
  readonly drops: number;
  /** Simulated time each ball gets to drain (seconds). */
  readonly seconds: number;
  /** Where the balls start (meters). */
  readonly region: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
  };
  /** Slings and bumpers kick. Defaults to true; false is for a control. */
  readonly kicks?: boolean;
  /** Run this one drop of the sweep and no other, to look at it again. */
  readonly only?: number;
}

/** A ball that did not drain. */
export interface LeftBall {
  /** Its number in the sweep, from 0. */
  readonly index: number;
  /** Where it was dropped, and where it was at the end (meters). */
  readonly from: Vec2;
  readonly at: Vec2;
}

export interface TrapSweepResult {
  /** Balls really dropped. */
  readonly drops: number;
  readonly drained: number;
  /** Balls still in play at the end, in drop order. */
  readonly stuck: readonly LeftBall[];
  /** Balls that fell back into the chute. A plunge frees them, so they are no trap. */
  readonly onPlunger: readonly LeftBall[];
}

/** Room between a dropped ball and every solid (meters). */
const DROP_CLEARANCE_M = 0.05;

/** Draws per ball before the region is taken to have no room for it. */
const MAX_DRAWS = 10_000;

/** The funnel wall and the trough wall below it, on the left and on the right. */
const GUIDE_WALLS: readonly (readonly [number, number])[] = [
  [120, 130],
  [121, 131],
];

/** Rules always live, awards ignored: the kicks fire, the score is not under test. */
const LIVE: RulesGate = { isLive: () => true, award: () => undefined };

/**
 * The funnel and trough of each side as one line each. Where v1.0 leaves a gap
 * between the two, the line goes straight across it.
 */
function guideLines(table: TableSpec): Segment[] {
  const elements = resolve(table);
  return GUIDE_WALLS.flatMap((ids) => {
    const line = ids.flatMap((id) => {
      const el = elements.find((e) => e.id === id);
      if (!el) throw new Error(`trap-sweep: the table has no element ${id}`);
      return el.vertices;
    });
    return line.slice(1).map((b, i) => ({ a: line[i] as Vec2, b }));
  });
}

/** Whether `s` lies between `p` and the playfield's middle line, at the height of `p`. */
function isBehind(p: Vec2, { a, b }: Segment): boolean {
  if (p.y < Math.min(a.y, b.y) || p.y > Math.max(a.y, b.y) || a.y === b.y) return false;
  const x = a.x + ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y);
  return x > Math.min(p.x, PLAYFIELD_CENTER_X) && x < Math.max(p.x, PLAYFIELD_CENTER_X);
}

/** Tells whether a ball can be dropped at a point. Everything is read from `table`. */
function dropTest(table: TableSpec, ballRadius: number): (p: Vec2) => boolean {
  const solids = resolve(table).filter((el) => !el.sensor);
  const walls = solids.flatMap((el) => el.segments);
  const circles = solids.flatMap((el) => (el.circle ? [el.circle] : []));
  const guides = guideLines(table);
  const canHoldBall = playArea(table);
  const clearance = ballRadius + DROP_CLEARANCE_M;
  return (p) =>
    walls.every((s) => distToSegment(p, s) >= clearance) &&
    // From the center, not the rim: a small ball fits inside a bumper.
    circles.every((c) => Math.hypot(p.x - c.center.x, p.y - c.center.y) > c.radius + clearance) &&
    canHoldBall(p) &&
    !guides.some((s) => isBehind(p, s));
}

/** Drop one ball and follow it. Returns null when it drained, else where it ended. */
function follow(setup: TrapSweepSetup, from: Vec2): Vec2 | null {
  const { table, ballRadius, seconds, kicks = true } = setup;
  const world = new PlanckWorld({ table, ballRadius });
  const router = new CollisionRouter(world);
  // Rules first, listener second, as in main.ts.
  const reactive = kicks ? new ReactiveElements(world, router, LIVE) : null;
  let drained = false;
  router.register((e) => {
    if (e.elementKind === "drain") drained = true;
  });
  for (const bat of world.getFlippers()) world.setFlipperMotor(bat.id, 0);
  world.addBall({ x: from.x, y: from.y });

  // A snapshot the world updates in place.
  const ball = world.getBalls()[0];
  if (!ball) throw new Error("trap-sweep: no ball was added");
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) {
    world.step(FIXED_DT);
    router.dispatch();
    reactive?.service();
    if (drained) return null;
  }
  return { x: ball.x, y: ball.y };
}

/** Drop the balls of `setup` one after the other and report those that never drained. */
export function trapSweep(setup: TrapSweepSetup): TrapSweepResult {
  const { table, ballRadius, seed, region, only } = setup;
  const isFree = dropTest(table, ballRadius);
  const rng = mulberry32(seed);
  const draw = (index: number): Vec2 => {
    for (let i = 0; i < MAX_DRAWS; i++) {
      const x = region.minX + rng() * (region.maxX - region.minX);
      const y = region.minY + rng() * (region.maxY - region.minY);
      if (isFree({ x, y })) return { x, y };
    }
    throw new Error(`trap-sweep: seed ${seed} drop ${index}: no room for the ball`);
  };

  let drops = 0;
  let drained = 0;
  const stuck: LeftBall[] = [];
  const onPlunger: LeftBall[] = [];
  for (let index = 0; index < setup.drops; index++) {
    const from = draw(index);
    if (only !== undefined && only !== index) continue;
    drops++;
    const at = follow(setup, from);
    if (at === null) drained++;
    else (at.x > CHUTE_X ? onPlunger : stuck).push({ index, from, at });
  }
  return { drops, drained, stuck, onPlunger };
}
