/**
 * The soak with two balls on the shipped table (11 D-30, D-31, MBALL-05).
 *
 * "Never escape" was only ever shown for one ball. Two balls push each other into walls and
 * bats, so here both are judged on every step, by the checks of `soak.ts`: `sweptEscaped`,
 * `circleSweptEscaped` and `flipperSweptTunnel`. `batSideChanged` is always on as well: a
 * ball that the other one presses into a bat could take several steps to come out behind it.
 * Two balls in play are judged against each other too: the way of one as the other one sees it
 * may come no nearer to that one's center than to a bumper's (R1-IN-03).
 * `soak.ts` and its closed recording stay as they are.
 *
 * A case lasts 3 simulated seconds. Its seed decides everything: where the two balls start,
 * where they fly to and how fast (36 to 60 m/s). Bumpers, slings and the post kick, the drop
 * targets fall and rise (`ReactiveSoakWorld`), and both bats sweep the whole time. In every
 * fourth case one of the two is held in the cup. It is solid there (D-30), so the other one
 * may no more pass through it than through a bumper.
 *
 * The whole soak has 210 cases in two gate files (`twoBallGate()`), so that they play side by
 * side: at least 600 simulated seconds. A red run is a fault of the table, the rules or the
 * physics. Never loosen a check or a speed for it.
 *
 * To see a reported crossing again, call `playTwoBallCase()` with its seed.
 */

import { describe, expect, it } from "vitest";

import {
  BALL_RADIUS_M,
  FIXED_DT,
  FLIPPER_LOWER_ANGLE,
  FLIPPER_UPPER_ANGLE,
} from "../physics/constants";
import type { BallId, BallState, Segment, Vec2 } from "../physics/types";
import { OPEN_FIELD_REGION, RESERVED_SPACE } from "../table/spec";
import { addContacts, reportActivity } from "./activity";
import type { ContactCounts, ContactTally } from "./activity";
import {
  batSide,
  batSideChanged,
  contactSlop,
  flipperSweptTunnel,
  sweptEscaped,
} from "./containment";
import type { BatSide } from "./containment";
import { mulberry32 } from "./prng";
import { ReactiveSoakWorld } from "./reactive-world";
import type { KickCounts } from "./reactive-world";
import { circleSweptEscaped, MIN_FLIPS_PER_SECOND } from "./soak";
import type { SolidCircle } from "./soak";

/** Length of a case: 3 simulated seconds. */
const CASE_STEPS = Math.round(3 / FIXED_DT);
/** Of four seeds in a row, one plays with a held ball. */
const HELD_EVERY = 4;
/** The highest launch speed (m/s), about 3 times the fastest ball of the play bot (18.4). */
export const TWO_BALL_SPEED = 60;
/** The slowest launch, as a share of it. */
const LEAST_SPEED_SHARE = 0.6;
/** Least distance (m) between the centers of the two balls at the start. They touch at 0.2. */
const START_DISTANCE_M = 0.25;
/** Least air (m) between a ball and anything solid at the start. */
const START_MARGIN_M = 0.05;
/** Draws for one free place before the case gives up. */
const MAX_DRAWS = 64;
/** An aimed ball misses its aim by up to this angle (rad), so that no two hits are alike. */
const AIM_JITTER = 0.05;
/** A bat this close (rad) to a joint limit turns around. As `DRIVER_LIMIT_TOLERANCE` in soak.ts. */
const LIMIT_TOLERANCE = 0.06;
/** A bat's full travel (rad). */
const BAT_TRAVEL = FLIPPER_UPPER_ANGLE - FLIPPER_LOWER_ANGLE;

const CUP = RESERVED_SPACE.saucer.center;

/**
 * What the two balls are thrown at. "ball": each at the other one, so they meet head on, or
 * at the held one. "wall", "bat" and "bank": both at the same place there, so that they push
 * each other into it. "free": each in a direction of its own.
 */
const AIMS = ["free", "ball", "wall", "bat", "bank"] as const;

/** One ball on the other side of something solid. */
export interface Crossing {
  readonly seed: number;
  /** The step after which it was seen, counted from 1. */
  readonly step: number;
  readonly ball: BallId;
  /** A wall or a standing target, a bumper, a bat, the ball in the cup, or the other one in play. */
  readonly through: "wall" | "bumper" | "bat" | "held ball" | "other ball";
  /** Where the ball was after that step (m). */
  readonly x: number;
  readonly y: number;
}

/** What one case did. */
export interface TwoBallCase {
  readonly seed: number;
  readonly steps: number;
  /** How often a ball was judged: once per step for each ball that is not held. */
  readonly judged: number;
  /** Steps in which one of the balls was held. */
  readonly heldSteps: number;
  /** The first crossing of each ball, and the first of the two through each other. */
  readonly crossings: readonly Crossing[];
  /** Hits of two balls in play. Balls that stay in touch count once. */
  readonly ballHits: number;
  /** Hits on the held ball, counted apart. */
  readonly heldHits: number;
  /** How often each bat, left and right, went from one joint limit to the other. */
  readonly sweeps: readonly [number, number];
  readonly contacts: ContactCounts;
  readonly kicks: KickCounts;
  /** Both balls after the last step. */
  readonly end: readonly BallState[];
}

export interface TwoBallOptions {
  /** Continuous collision. Off only in a control. */
  readonly bullet: boolean;
  /** For controls: changes the world before anything reads it. */
  readonly prepare?: (world: ReactiveSoakWorld) => void;
}

/** Whether a ball has room at a place: inside the table and clear of everything solid. */
type IsFree = (p: Vec2) => boolean;

/** Where a ball in play was after the last step, and on which side of each bat. */
interface Earlier {
  x: number;
  y: number;
  readonly sides: BatSide[];
}

/** Draw a free place in the open field, away from `other`. */
function freePlace(rng: () => number, isFree: IsFree, seed: number, other?: Vec2): Vec2 {
  const { minX, maxX, minY, maxY } = OPEN_FIELD_REGION;
  for (let draw = 0; draw < MAX_DRAWS; draw++) {
    const p = { x: minX + rng() * (maxX - minX), y: minY + rng() * (maxY - minY) };
    if (other && Math.hypot(p.x - other.x, p.y - other.y) < START_DISTANCE_M) continue;
    if (isFree(p)) return p;
  }
  throw new Error(`two-balls: no free place for a ball in case ${seed}`);
}

/** Play one case and judge every ball that is not held on every step. */
export function playTwoBallCase(seed: number, options: TwoBallOptions): TwoBallCase {
  const world = new ReactiveSoakWorld({ bullet: options.bullet });
  options.prepare?.(world);
  const radius = world.ballRadius;
  const rng = mulberry32(seed);
  const hasHeld = seed % HELD_EVERY === 0;

  const bumpers: SolidCircle[] = [];
  for (const el of world.getElements()) if (el.circle && !el.sensor) bumpers.push(el.circle);
  const heldDisk: SolidCircle[] = hasHeld ? [{ center: CUP, radius }] : [];
  /** One of two balls in play, as itself sees it: always at the origin. */
  const ownDisk: SolidCircle[] = [{ center: { x: 0, y: 0 }, radius }];
  const walls = world.getBoundarySegments();
  const room = radius + START_MARGIN_M;
  // A way of no length that comes too near to something is a place that is too near to it.
  const isFree: IsFree = (p) =>
    !sweptEscaped(p, p, room, walls) && !circleSweptEscaped(p, p, room, bumpers);

  // The draws come in a fixed order, so that a seed always gives the same case.
  const first = hasHeld ? CUP : freePlace(rng, isFree, seed);
  const second = freePlace(rng, isFree, seed, first);
  const aim = AIMS[Math.floor(rng() * AIMS.length)] ?? "free";
  const mark = commonMark(aim, rng, world);
  const throwAt = (from: Vec2, other: Vec2): { vx: number; vy: number } => {
    const at = aim === "ball" ? other : mark;
    const angle = at
      ? Math.atan2(at.y - from.y, at.x - from.x) + (rng() * 2 - 1) * AIM_JITTER
      : rng() * Math.PI * 2;
    const speed = TWO_BALL_SPEED * (LEAST_SPEED_SHARE + rng() * (1 - LEAST_SPEED_SHARE));
    return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
  };
  const heldId = hasHeld ? world.addBall(CUP) : null;
  if (heldId !== null) world.holdBall(heldId, CUP.x, CUP.y);
  else world.addBall({ ...first, ...throwAt(first, second) });
  world.addBall({ ...second, ...throwAt(second, first) });

  // Kept for each ball by its id: the order of the list may change.
  const earlier = new Map<BallId, Earlier>();
  for (const { id, x, y } of world.getBalls()) earlier.set(id, { x, y, sides: [] });

  const contacts = world.contactCounts;
  const reach = radius - contactSlop(radius);
  const crossings: Crossing[] = [];
  const standing: Segment[] = [];
  const angles: number[] = [];
  const directions = [0, 0];
  const sweeps: [number, number] = [0, 0];
  let judged = 0;
  let heldSteps = 0;
  let hits = 0;
  let inTouch = false;
  /** The balls with a crossing of something solid, and whether they went through each other. */
  const crossed = new Set<BallId>();
  let passedThrough = false;

  for (let step = 1; step <= CASE_STEPS; step++) {
    // A bat turns around at its joint limits, whatever a ball does to it on the way.
    const bats = world.getFlippers();
    for (const [i, bat] of bats.entries()) {
      const raised = Math.abs(bat.angle - bat.restLimitAngle);
      const was = directions[i] ?? 0;
      let to = was;
      if (raised <= LIMIT_TOLERANCE) to = 1;
      else if (raised >= BAT_TRAVEL - LIMIT_TOLERANCE) to = -1;
      if (was !== 0 && to !== was) sweeps[i === 0 ? 0 : 1]++;
      directions[i] = to;
      world.setFlipperMotor(bat.id, to);
      angles[i] = bat.angle;
    }

    // The walls that stood during the step, for both balls: targets fall and rise after it.
    standing.length = 0;
    for (const wall of world.getBoundarySegments()) standing.push(wall);

    const touchesBefore = contacts.ball ?? 0;
    world.step(FIXED_DT);
    if (heldId !== null) heldSteps++;
    const touching = (contacts.ball ?? 0) > touchesBefore;
    if (touching && !inTouch) hits++;
    inTouch = touching;

    // The way of the second ball as the first one sees it. Before the loop, which moves `earlier`.
    const [one, other] = world.getBalls();
    const [oneWas, otherWas] = [one && earlier.get(one.id), other && earlier.get(other.id)];
    if (heldId === null && one && other && oneWas && otherWas && !passedThrough) {
      const from = { x: otherWas.x - oneWas.x, y: otherWas.y - oneWas.y };
      const to = { x: other.x - one.x, y: other.y - one.y };
      if (circleSweptEscaped(from, to, reach, ownDisk)) {
        passedThrough = true;
        const { id, x, y } = other;
        crossings.push({ seed, step, ball: id, through: "other ball", x, y });
      }
    }

    for (const ball of world.getBalls()) {
      if (ball.id === heldId) continue;
      const was = earlier.get(ball.id);
      if (!was) throw new Error(`two-balls: nobody put ball ${ball.id} on the table`);
      judged++;
      let through: Crossing["through"] | null = null;
      if (sweptEscaped(was, ball, reach, standing)) through = "wall";
      else if (circleSweptEscaped(was, ball, reach, bumpers)) through = "bumper";
      else if (circleSweptEscaped(was, ball, reach, heldDisk)) through = "held ball";
      for (const [i, bat] of bats.entries()) {
        const { pivotX, pivotY, length, tipRadius, angle } = bat;
        const pivot = { x: pivotX, y: pivotY };
        const before = angles[i] ?? NaN;
        const side = batSide(ball.x, ball.y, pivotX, pivotY, angle, length);
        const passed =
          batSideChanged(was.sides[i] ?? 0, side) ||
          flipperSweptTunnel(was, ball, radius, pivot, length, tipRadius, before, angle);
        was.sides[i] = side;
        if (passed) through ??= "bat";
      }
      if (through !== null && !crossed.has(ball.id)) {
        crossed.add(ball.id);
        crossings.push({ seed, step, ball: ball.id, through, x: ball.x, y: ball.y });
      }
      was.x = ball.x;
      was.y = ball.y;
    }
  }

  return {
    seed,
    steps: CASE_STEPS,
    judged,
    heldSteps,
    crossings,
    ballHits: hasHeld ? 0 : hits,
    heldHits: hasHeld ? hits : 0,
    sweeps,
    contacts,
    kicks: world.kickCounts,
    end: world.getBalls().map((b) => ({ ...b })),
  };
}

/** The place that both balls are thrown at, or null when each has an aim of its own. */
function commonMark(
  aim: (typeof AIMS)[number],
  rng: () => number,
  world: ReactiveSoakWorld,
): Vec2 | null {
  if (aim === "wall") {
    const walls = world.getBoundarySegments();
    const wall = walls[Math.floor(rng() * walls.length)];
    return wall ? { x: (wall.a.x + wall.b.x) / 2, y: (wall.a.y + wall.b.y) / 2 } : null;
  }
  if (aim === "bat") {
    const bats = world.getFlippers();
    const bat = bats[Math.floor(rng() * bats.length)];
    const along = 0.3 + 0.7 * rng();
    return bat
      ? {
          x: bat.pivotX + Math.cos(bat.angle) * bat.length * along,
          y: bat.pivotY + Math.sin(bat.angle) * bat.length * along,
        }
      : null;
  }
  if (aim === "bank") {
    const { maxX, minY, maxY } = RESERVED_SPACE.dropBank;
    return { x: maxX, y: minY + rng() * (maxY - minY) };
  }
  return null;
}

/** `count` seeds in a row, from `first` on. A quarter of them play with a held ball. */
export function seedsFrom(first: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => first + i);
}

/** Everything a list of cases did, as one flat record for `reportActivity`. */
export function sumTwoBallCases(cases: readonly TwoBallCase[]): Record<string, number> {
  const sum = (of: (c: TwoBallCase) => number): number => cases.reduce((n, c) => n + of(c), 0);
  const contacts: ContactTally = {};
  for (const c of cases) addContacts(contacts, c.contacts);
  const kicked = (key: keyof KickCounts): number => sum((c) => c.kicks[key]);
  return {
    cases: cases.length,
    steps: sum((c) => c.steps),
    judged: sum((c) => c.judged),
    heldSteps: sum((c) => c.heldSteps),
    ballHits: sum((c) => c.ballHits),
    heldHits: sum((c) => c.heldHits),
    sweeps0: sum((c) => c.sweeps[0]),
    sweeps1: sum((c) => c.sweeps[1]),
    ...contacts,
    kicks: kicked("kicks"),
    bumperKicks: kicked("bumperKicks"),
    slingKicks: kicked("slingKicks"),
    postKicks: kicked("postKicks"),
    targetDrops: kicked("targetDrops"),
    bankRaises: kicked("bankRaises"),
  };
}

/** One crossing in a line that names all that is needed to see it again. */
export function describeCrossing(c: Crossing): string {
  const place = `(${c.x.toFixed(3)}, ${c.y.toFixed(3)})`;
  return `CROSSED ${c.through}: seed=${c.seed} step=${c.step} ball=${c.ball} at ${place}`;
}

/** Cases in each gate file. Both together play 630 simulated seconds. */
const GATE_CASES = 105;
/** Least simulated time (s) of one gate file: together the 600 s of every soak gate. */
const MIN_GATE_SECONDS = 300;
/** The first seed of each gate file. */
const GATE_SEEDS = { a: 1, b: 1 + GATE_CASES } as const;

/** Define the one test of a gate file: half of the soak. */
export function twoBallGate(part: keyof typeof GATE_SEEDS): void {
  describe("soak gate with two balls: half of 10 simulated minutes, kicks live (CCD on)", () => {
    it(`two-balls/${part}: neither ball crosses a wall, a bumper, a bat, the held ball or the other one`, () => {
      const seed = GATE_SEEDS[part];
      const cases = seedsFrom(seed, GATE_CASES).map((s) => playTwoBallCase(s, { bullet: true }));
      const counts = sumTwoBallCases(cases);
      const seconds = cases.reduce((sum, c) => sum + c.steps, 0) * FIXED_DT;

      expect(cases.flatMap((c) => c.crossings).map(describeCrossing)).toEqual([]);
      expect(seconds).toBeGreaterThanOrEqual(MIN_GATE_SECONDS);
      for (const c of cases) {
        expect(c.judged, `judged ball steps of case ${c.seed}`).toBe(2 * c.steps - c.heldSteps);
        // A bat that jams would be a wall, and no longer a bat.
        for (const sweeps of c.sweeps) {
          expect
            .soft(sweeps, `sweeps of a bat in case ${c.seed}`)
            .toBeGreaterThanOrEqual(c.steps * FIXED_DT * MIN_FLIPS_PER_SECOND);
        }
      }
      reportActivity(
        `two-balls/${part}`,
        counts,
        ["ballHits", "heldHits", "flipper0", "flipper1", "kicks", "targetDrops"],
        { ballRadius: BALL_RADIUS_M, launchSpeed: TWO_BALL_SPEED, seed },
      );
    }, 900_000);
  });
}
