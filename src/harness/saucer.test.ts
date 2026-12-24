import { describe, expect, it, vi } from "vitest";

import { CollisionRouter } from "../app/collision-router";
import { BallPaths } from "../game/ball-paths";
import type { RuleHooks, RulesGate } from "../game/reactive-elements";
import { TableTargets } from "../game/table-targets";
import { SAUCER_EJECT_SPEED } from "../game/tuning";
import { BALL_RADIUS_M, FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallState, Vec2 } from "../physics/types";
import { RESERVED_SPACE, SAUCER_RADIUS_M, TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { aimedFlip, FLIP_PLACES } from "./aimed-flip";
import { mulberry32 } from "./prng";

// 1,920 flips and 242 ejects, in slices.
vi.setConfig({ testTimeout: 30_000 });

/**
 * THE SAUCER ON THE REAL TABLE (09-18, SCOOP-01, D-14, D-17): what the cup catches, and
 * where it sends the ball.
 *
 * Catch: aimed flips of both bats, and balls from above. Of those that pass within 0.9 of the
 * capture radius at least 90% must be caught, at any speed. The rules decide on the catch,
 * but the ball flies on instead of being held, so whether a shot was on line does not depend
 * on whether it was caught.
 *
 * Eject: 121 variations of the shipped one all meet the left bat first.
 *
 * Teeth: the same flights judged by the place at the end of each step miss on-line shots,
 * and a faster eject from the higher place drains some balls without a bat.
 */

/** The counts of the controls hold for the ball that ships (m). */
const IS_SHIPPED_BALL = BALL_RADIUS_M === 0.1;

const CUP = RESERVED_SPACE.saucer.center;
/** A shot is on line when its way passes this near to the cup's center (m). */
const ON_LINE_M = 0.9 * SAUCER_RADIUS_M;
/** Least share of the on-line shots that must be caught (D-14). */
const LEAST_CAUGHT = 0.9;

const LIVE: RulesGate = { isLive: () => true, award: () => undefined };
/** What ends a direct shot. The lines and lanes have no body. */
const SOLID = new Set(["wall", "chute", "bumper", "slingshot", "target", "post"]);

/* ------------------------------------------------------------------------- *
 * What the cup catches
 * ------------------------------------------------------------------------- */

/** One flight past the cup. */
interface Pass {
  readonly caught: boolean;
  /** How near the ball's way came to the cup's center (m), and how fast it was then (m/s). */
  readonly nearest: number;
  readonly speed: number;
  /** How near the ball was at the end of a step (m). */
  readonly nearestStepEnd: number;
}

/** Follows the one ball of `world` with the saucer's rule live. */
class Watch {
  private readonly targets: TableTargets;
  private readonly paths = new BallPaths();
  private readonly ball: BallState;
  private caught = false;
  private nearest = Infinity;
  private speed = 0;
  private nearestStepEnd = Infinity;

  constructor(world: PlanckWorld, router: CollisionRouter) {
    const ball = world.getBalls()[0];
    if (!ball) throw new Error("no ball to watch");
    this.ball = ball;
    this.paths.update([ball]);
    const hooks: RuleHooks = {
      onSwitch: () => undefined,
      trySave: () => false,
      onHold: () => undefined,
      onRelease: () => undefined,
    };
    this.targets = new TableTargets(
      {
        getElements: () => world.getElements(),
        getBalls: () => world.getBalls(),
        setElementEnabled: (id, on) => world.setElementEnabled(id, on),
        holdBall: () => void (this.caught = true),
        releaseBall: () => undefined,
      },
      router,
      LIVE,
      hooks,
    );
  }

  /** Once per step. */
  service(): void {
    const { ball } = this;
    const distance = this.paths.distanceTo(ball, CUP);
    if (distance < this.nearest) {
      this.nearest = distance;
      this.speed = Math.hypot(ball.vx, ball.vy);
    }
    this.nearestStepEnd = Math.min(this.nearestStepEnd, Math.hypot(ball.x - CUP.x, ball.y - CUP.y));
    this.paths.update([ball]);
    this.targets.service();
  }

  pass(): Pass {
    const { caught, nearest, speed, nearestStepEnd } = this;
    return { caught, nearest, speed, nearestStepEnd };
  }
}

const isOnLine = (p: Pass): boolean => p.nearest <= ON_LINE_M;

/** Longest flight (steps, 5 s). It ends before that at the first solid, bat or drain. */
const FLIGHT_STEPS = 600;
/** Rolling speeds (m/s) of the ball when the bat flips. */
const ROLLS = Array.from({ length: 10 }, (_, i) => 0.25 * i);
/**
 * How long the bat's motor drives up (steps). The ball is gone after 3, so anything longer is
 * a full flip, 12 to 15 m/s at the cup. Two steps make a weak one, from 4.5 m/s on.
 */
const FLIPS = [
  { bat: 0, up: 24, name: "left bat, full flip" },
  { bat: 1, up: 24, name: "right bat, full flip" },
  { bat: 0, up: 2, name: "left bat, weak flip" },
  { bat: 1, up: 2, name: "right bat, weak flip" },
] as const;

/** Flip `bat` once from each start with the bat up for `up` steps. */
function flips(bat: 0 | 1, up: number, places: readonly number[]): Pass[] {
  const passes: Pass[] = [];
  for (const place of places) {
    for (const roll of ROLLS) {
      let watch: Watch | undefined;
      let over = false;
      const flight = aimedFlip({
        table: TABLE_SPEC,
        bat,
        place,
        roll,
        maxSteps: FLIGHT_STEPS,
        releaseAfter: up,
        rules: (world, router) => (watch = new Watch(world, router)),
        onEvent: ({ elementKind: kind }, { away }) => {
          if (kind === "drain" || SOLID.has(kind) || (away && kind === "flipper")) over = true;
        },
        onStep: () => over,
      });
      if (flight && watch) passes.push(watch.pass());
    }
  }
  return passes;
}

/** The flips in slices of `SLICE_PLACES` places, one test each, as in orbit-shots.test.ts. */
const SLICE_PLACES = 12;
const SLICES = FLIPS.flatMap((kind) =>
  Array.from({ length: Math.ceil(FLIP_PLACES.length / SLICE_PLACES) }, (_, n) => ({
    kind,
    name: `${kind.name}, places ${n * SLICE_PLACES} to ${(n + 1) * SLICE_PLACES - 1}`,
    places: FLIP_PLACES.slice(n * SLICE_PLACES, (n + 1) * SLICE_PLACES),
  })),
);
const flown = new Map<(typeof SLICES)[number], readonly Pass[]>();
/** The passes of one slice, flown once for all tests. */
function passesOfSlice(slice: (typeof SLICES)[number]): readonly Pass[] {
  let passes = flown.get(slice);
  if (!passes) {
    flown.set(slice, (passes = flips(slice.kind.bat, slice.kind.up, slice.places)));
  }
  return passes;
}
/** The passes of a kind of flip from all its starts. */
const passesOf = (kind: (typeof FLIPS)[number]): readonly Pass[] =>
  SLICES.filter((slice) => slice.kind === kind).flatMap(passesOfSlice);

const BALLS_FROM_ABOVE = 60;
/** Most balls thrown to get that many on line. */
const MOST_THROWS = 300;
let dropped: readonly Pass[] | undefined;

/**
 * Balls dropped or thrown from above, at 0 to 8 m/s, about at the cup: the first 60 of them
 * whose way is on line. Only their start is random.
 */
function fromAbove(): readonly Pass[] {
  if (dropped) return dropped;
  const rng = mulberry32(918);
  const between = (min: number, max: number): number => min + (max - min) * rng();
  const onLine: Pass[] = [];
  for (let n = 0; n < MOST_THROWS && onLine.length < BALLS_FROM_ABOVE; n++) {
    // Every third ball is only dropped, the others are thrown at a point beside the center.
    const speed = n % 3 === 0 ? 0 : between(0.5, 8);
    const aimX = CUP.x + between(-0.1, 0.1);
    const x = speed === 0 ? aimX : CUP.x + between(-0.3, 0.3);
    const y = CUP.y - between(0.4, 0.8);
    const length = Math.hypot(aimX - x, CUP.y - y);
    const world = new PlanckWorld({ table: TABLE_SPEC });
    world.addBall({
      x,
      y,
      vx: (speed * (aimX - x)) / length,
      vy: (speed * (CUP.y - y)) / length,
    });
    const router = new CollisionRouter(world);
    const watch = new Watch(world, router);
    let over = false;
    router.register(({ elementKind: kind }) => {
      if (kind === "drain" || kind === "flipper" || SOLID.has(kind)) over = true;
    });
    for (let i = 0; i < FLIGHT_STEPS && !over; i++) {
      world.step(FIXED_DT);
      router.dispatch();
      watch.service();
    }
    const pass = watch.pass();
    if (isOnLine(pass)) onLine.push(pass);
  }
  return (dropped = onLine);
}

/** On-line passes, how many were caught, and their slowest and fastest speed (m/s). */
function tally(passes: readonly Pass[]) {
  const onLine = passes.filter(isOnLine);
  return {
    onLine: onLine.length,
    caught: onLine.filter((p) => p.caught).length,
    slowest: Math.min(...onLine.map((p) => p.speed)),
    fastest: Math.max(...onLine.map((p) => p.speed)),
  };
}
type Tally = ReturnType<typeof tally>;

const describeTally = (name: string, t: Tally): string =>
  `[saucer] ${name}: ${t.caught} of ${t.onLine} on-line balls caught, ` +
  `${t.slowest.toFixed(1)} to ${t.fastest.toFixed(1)} m/s`;

describe("what the cup catches (D-14)", () => {
  it.each(SLICES)("$name: flown", (slice) => {
    expect(passesOfSlice(slice).length).toBeGreaterThan(0);
  });

  it.each(FLIPS)("$name: at least 90% of the on-line shots", (kind) => {
    const t = tally(passesOf(kind));
    console.info(describeTally(kind.name, t));
    expect(t.onLine).toBeGreaterThanOrEqual(40);
    expect(t.caught / t.onLine).toBeGreaterThanOrEqual(LEAST_CAUGHT);
  });

  it("at least 90% of 60 on-line balls from above, and all counts are there", () => {
    const above = tally(fromAbove());
    console.info(describeTally("from above", above));
    const left = tally(FLIPS.filter(({ bat }) => bat === 0).flatMap(passesOf));
    const right = tally(FLIPS.filter(({ bat }) => bat === 1).flatMap(passesOf));
    reportActivity(
      "saucer/catch",
      {
        onLineLeft: left.onLine,
        caughtLeft: left.caught,
        onLineRight: right.onLine,
        caughtRight: right.caught,
        onLineAbove: above.onLine,
        caughtAbove: above.caught,
      },
      ["onLineLeft", "caughtLeft", "onLineRight", "caughtRight", "onLineAbove", "caughtAbove"],
    );
    expect(above.onLine).toBe(BALLS_FROM_ABOVE);
    expect(above.caught / above.onLine).toBeGreaterThanOrEqual(LEAST_CAUGHT);
  });

  it("control: judged by the place at the end of each step, on-line shots are missed", () => {
    const onLine = [...FLIPS.flatMap(passesOf), ...fromAbove()].filter(isOnLine);
    const missed = onLine.filter((p) => p.nearestStepEnd > SAUCER_RADIUS_M);
    // At 0.09 m none of these flights is missed; which ones are is a matter of the grid.
    reportActivity(
      "saucer/control-step-end",
      { onLine: onLine.length, missed: missed.length },
      IS_SHIPPED_BALL ? ["onLine", "missed"] : ["onLine"],
    );
    // The rule itself caught every one of them.
    expect(missed.filter((p) => !p.caught)).toEqual([]);
  });
});

/* ------------------------------------------------------------------------- *
 * Where the eject goes
 * ------------------------------------------------------------------------- */

/** What an eject met first. */
type FirstMeeting = "leftBat" | "rightBat" | "drain" | "back";

/** Longest way of an eject (steps, 10 s). */
const EJECT_STEPS = 1200;

/** One eject with both bats at rest and nothing that kicks, as after a tilt. */
interface Eject {
  /** The first bat it touched, the drain, or back over the cup before either. */
  readonly met: FirstMeeting;
  /** From the eject to the drain (seconds). */
  readonly drainedAfter: number;
}

/** Send a ball from `from` at `v` m/s, `degrees` above level and to the left. */
function eject(from: Vec2, v: number, degrees: number): Eject {
  const angle = (degrees * Math.PI) / 180;
  const world = new PlanckWorld({ table: TABLE_SPEC });
  for (const { id } of world.getFlippers()) world.setFlipperMotor(id, -1);
  const id = world.addBall(from);
  world.holdBall(id, from.x, from.y);
  for (let i = 0; i < 30; i++) world.step(FIXED_DT); // the bats come to rest
  world.drainEvents();
  world.releaseBall(id, -v * Math.cos(angle), -v * Math.sin(angle));
  const ball = world.getBalls()[0];
  if (!ball) throw new Error("the ball vanished");
  const paths = new BallPaths();
  let outside = false;
  let met: FirstMeeting | null = null;
  for (let i = 1; i <= EJECT_STEPS; i++) {
    paths.update(world.getBalls());
    world.step(FIXED_DT);
    let drained = false;
    for (const e of world.drainEvents()) {
      if (e.elementKind === "drain") drained = true;
      else if (e.elementKind === "flipper") met ??= e.elementId === 0 ? "leftBat" : "rightBat";
    }
    if (outside && paths.distanceTo(ball, from) <= SAUCER_RADIUS_M) met ??= "back";
    outside ||= Math.hypot(ball.x - from.x, ball.y - from.y) > SAUCER_RADIUS_M + ball.radius;
    if (drained) return { met: met ?? "drain", drainedAfter: i * FIXED_DT };
  }
  throw new Error(`the eject at ${v} m/s and ${degrees} degrees did not drain within 10 s`);
}

/** 11 speeds, in percent of the planned one, by 11 angles: 121 (D-17). */
const SPEEDS = Array.from({ length: 11 }, (_, i) => 80 + 4 * i);
const ANGLES = Array.from({ length: 11 }, (_, i) => 2 * i - 10);

const ejected = new Map<number, readonly Eject[]>();
/** The 11 angles at `percent` of the shipped eject, played once for all tests. */
function shippedEjects(percent: number): readonly Eject[] {
  let row = ejected.get(percent);
  if (!row) {
    const v = (SAUCER_EJECT_SPEED * percent) / 100;
    ejected.set(percent, (row = ANGLES.map((degrees) => eject(CUP, v, degrees))));
  }
  return row;
}

const count = (row: readonly Eject[], met: FirstMeeting): number =>
  row.filter((e) => e.met === met).length;
const countAll = (row: readonly Eject[]) => ({
  leftBat: count(row, "leftBat"),
  rightBat: count(row, "rightBat"),
  drain: count(row, "drain"),
  back: count(row, "back"),
});

/** With dead bats a ball sent off is gone within this time (seconds), so a tilt ends. */
const DEAD_BATS_S = 3;

describe("where the eject goes (D-17)", () => {
  it.each(SPEEDS)(
    "at %d percent of the shipped eject all 11 angles meet the left bat first, and drain in 3 s",
    (percent) => {
      const row = shippedEjects(percent);
      expect(countAll(row)).toEqual({ leftBat: 11, rightBat: 0, drain: 0, back: 0 });
      expect(Math.max(...row.map((e) => e.drainedAfter))).toBeLessThanOrEqual(DEAD_BATS_S);
    },
  );

  it("all 121 meet the left bat, and none drains before a bat or comes back", () => {
    const all = SPEEDS.flatMap(shippedEjects);
    const longest = Math.max(...all.map((e) => e.drainedAfter));
    console.info(
      `[saucer] with dead bats the last of ${all.length} ejects drains after ${longest.toFixed(2)} s`,
    );
    reportActivity("saucer/eject", { ejects: all.length, ...countAll(all) }, ["ejects", "leftBat"]);
    expect(countAll(all)).toEqual({ leftBat: 121, rightBat: 0, drain: 0, back: 0 });
  });

  // Measured with the ball that ships. A 0.09 m ball meets a bat every time from there (09-16).
  it.runIf(IS_SHIPPED_BALL)(
    "control: from y 4.35 at 1 m/s some of the 121 drain without a bat",
    () => {
      const all = SPEEDS.flatMap((percent) =>
        ANGLES.map((degrees) => eject({ x: CUP.x, y: 4.35 }, percent / 100, degrees)),
      );
      reportActivity("saucer/control-eject", { ejects: all.length, ...countAll(all) }, [
        "ejects",
        "drain",
      ]);
      expect(count(all, "drain")).toBeGreaterThan(0);
    },
  );
});
