import { describe, expect, it, vi } from "vitest";

import { BallPaths, type LevelLine } from "../game/ball-paths";
import { Orbits } from "../game/orbits";
import { ReactiveElements, type RuleHooks, type RulesGate } from "../game/reactive-elements";
import { TableTargets } from "../game/table-targets";
import type { PlungerEdges } from "../input/plunger-input";
import { BALL_RADIUS_M, FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import { resolve } from "../table/resolve";
import { TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { aimedFlip, FLIP_PLACES, FLIP_ROLLS } from "./aimed-flip";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
  type ComposedGame,
} from "./compose-game";

// 288 flights with kicks, and 82 launches of a whole game.
vi.setConfig({ testTimeout: 60_000 });

/**
 * ORBIT SHOTS (09-07, ORB-01, D-11): on the shipped table each bat must score on the far
 * orbit lane, no flip may pay twice, and no launch may pay before a bat touches the ball.
 *
 * Teeth: launches held 58, 59, 63 and 65 steps go up through a lane off a bumper. The same
 * launches with the bumper and sling hits kept from the rule must pay once a bat touch is
 * assumed at the serve. In the game a launch has none, so there it pays nothing either way;
 * what shows the condition in play is the near lanes of the bat shots, which would pay
 * (R1-IN-10). An empty run fails, because every count that a limit rests on is named as
 * required activity.
 */

/** The measured numbers below hold for the ball that ships (m). Another size takes other ways. */
const IS_SHIPPED_BALL = BALL_RADIUS_M === 0.1;

const LEFT_ORBIT = 740;
const RIGHT_ORBIT = 741;

/** The two lines a shot has to pass, by element id. */
const ORBIT_LINES: readonly { readonly id: number; readonly line: LevelLine }[] = resolve(
  TABLE_SPEC,
)
  .filter((el) => el.kind === "orbit")
  .map(({ id, vertices: [a, b] }) => {
    if (!a || !b) throw new Error(`orbit ${id} has no line`);
    return { id, line: { y: a.y, minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x) } };
  });

/* ------------------------------------------------------------------------- *
 * Shots from the bats
 * ------------------------------------------------------------------------- */

const FLIPS = FLIP_PLACES.length * FLIP_ROLLS.length;
/**
 * Least number of paid shots of the 144 starts. The research paid 109 of 549 up the right
 * lane and 64 of 549 up the left one (09-RESEARCH, "4. Orbits"), and half of that share is
 * 14.3 and 8.4. Measured here at 0.10 m: 19 and 12, so the room is 4 and 3 shots. Before
 * the cup it was 21 and 15: it catches 2 and 3 of these shots (D-13). Without guide and cup
 * the 0.12 m ball gives 13 and 11, the 0.09 m ball 19 and 19, and those need half of 13 and
 * 11. With both they give 12 and 10, and 15 and 14 (09-16).
 */
const LEAST_PAID = IS_SHIPPED_BALL
  ? { rightFromLeftBat: 15, leftFromRightBat: 9 }
  : { rightFromLeftBat: 6, leftFromRightBat: 5 };

/** The bat is held this long (steps, 0.2 s), as a player does. */
const HOLD_BAT_STEPS = 24;
/** Longest flight (steps, 10 s). A flight ends before that at the next bat touch or the drain. */
const FLIGHT_STEPS = 1200;

/** Always live, points ignored: which passes pay is counted, not how much. */
const LIVE: RulesGate = { isLive: () => true, award: () => undefined };

interface Shots {
  flights: number;
  /** Paid orbits by lane. */
  left: number;
  right: number;
  /** Most paid orbits of one flip. */
  mostPerFlip: number;
}

/** Flip `bat` once with each roll from each of `places`, with the kicks and the orbit rule live. */
function shotsFrom(bat: 0 | 1, places: readonly number[]): Shots {
  const shots: Shots = { flights: 0, left: 0, right: 0, mostPerFlip: 0 };
  for (const place of places) {
    for (const roll of FLIP_ROLLS) {
      let over = false;
      const paid: number[] = [];
      const flight = aimedFlip({
        table: TABLE_SPEC,
        bat,
        place,
        roll,
        maxSteps: FLIGHT_STEPS,
        releaseAfter: HOLD_BAT_STEPS,
        rules: (world, router) => {
          // The session passes each registered switch on to the targets. There is none here.
          const hooks: RuleHooks = {
            onSwitch: (kind) => targets.onSwitch(kind),
            trySave: () => false,
            onHold: () => undefined,
            onRelease: () => undefined,
          };
          const reactive = new ReactiveElements(world, router, LIVE, undefined, hooks);
          const targets = new TableTargets(world, router, LIVE, hooks, {
            onSpin: () => undefined,
            onOrbit: (id) => void paid.push(id),
          });
          return {
            service: () => {
              reactive.service();
              targets.service();
            },
          };
        },
        onEvent: (e, { away }) => {
          if ((away && e.elementKind === "flipper") || e.elementKind === "drain") over = true;
        },
        onStep: () => over,
      });
      if (flight?.away) shots.flights++;
      shots.left += paid.filter((id) => id === LEFT_ORBIT).length;
      shots.right += paid.filter((id) => id === RIGHT_ORBIT).length;
      shots.mostPerFlip = Math.max(shots.mostPerFlip, paid.length);
    }
  }
  return shots;
}

/** The flips in slices of `SLICE_PLACES` places per bat, one test each (09-13). */
const SLICE_PLACES = 12;
const SLICES = ([0, 1] as const).flatMap((bat) =>
  Array.from({ length: Math.ceil(FLIP_PLACES.length / SLICE_PLACES) }, (_, n) => ({
    bat,
    name: `${bat === 0 ? "left" : "right"} bat, places ${n * SLICE_PLACES} to ${(n + 1) * SLICE_PLACES - 1}`,
    places: FLIP_PLACES.slice(n * SLICE_PLACES, (n + 1) * SLICE_PLACES),
  })),
);
const flown = new Map<(typeof SLICES)[number], Shots>();
/** The shots of one slice, flown once. */
function shotsOfSlice(slice: (typeof SLICES)[number]): Shots {
  let shots = flown.get(slice);
  if (!shots) flown.set(slice, (shots = shotsFrom(slice.bat, slice.places)));
  return shots;
}

/** The shots of `bat` from all 144 starts. */
function shotsOf(bat: 0 | 1): Shots {
  const parts = SLICES.filter((slice) => slice.bat === bat).map(shotsOfSlice);
  const sum = (of: (s: Shots) => number): number => parts.reduce((n, s) => n + of(s), 0);
  return {
    flights: sum((s) => s.flights),
    left: sum((s) => s.left),
    right: sum((s) => s.right),
    mostPerFlip: Math.max(...parts.map((s) => s.mostPerFlip)),
  };
}

describe("orbit shots from the bats", () => {
  it.each(SLICES)("$name: no flip pays twice", (slice) => {
    expect(shotsOfSlice(slice).mostPerFlip).toBeLessThanOrEqual(1);
  });

  it(`each bat scores on the far lane, from ${FLIPS} starts, and no flip pays twice`, () => {
    expect(FLIPS).toBe(144);
    const left = shotsOf(0);
    const right = shotsOf(1);
    for (const [name, s] of Object.entries({ left, right })) {
      console.info(
        `[orbit-shots] ${name} bat, ${s.flights} flights of ${FLIPS} starts: ` +
          `${s.left} paid on the left, ${s.right} on the right, at most ${s.mostPerFlip} per flip`,
      );
    }
    reportActivity(
      "orbit-shots/flips",
      {
        flights: left.flights + right.flights,
        rightFromLeftBat: left.right,
        leftFromRightBat: right.left,
      },
      ["flights", "rightFromLeftBat", "leftFromRightBat"],
    );
    expect(left.right).toBeGreaterThanOrEqual(LEAST_PAID.rightFromLeftBat);
    expect(right.left).toBeGreaterThanOrEqual(LEAST_PAID.leftFromRightBat);
    // The near lane is reached off a bumper or a sling only, so it pays nothing. Without
    // that condition in the rule it is 3 for the left bat and 8 for the right one.
    expect([left.left, right.right]).toEqual([0, 0]);
    expect(left.mostPerFlip).toBe(1);
    expect(right.mostPerFlip).toBe(1);
  });

  it("fails when nothing was shot", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      expect(() => reportActivity("orbit-shots/empty", { flights: 0 }, ["flights"])).toThrow(
        /"flights" is 0/,
      );
    } finally {
      log.mockRestore();
    }
  });
});

/* ------------------------------------------------------------------------- *
 * Launches
 * ------------------------------------------------------------------------- */

/** The longest hold tried (steps): one past the full charge, which takes 80. */
const LONGEST_HOLD = 81;
/** Steps from the serve to the press, so that the ball lies still. */
const SETTLE_STEPS = 120;
/** Longest launch (steps, 10 s). It ends before that at the first bat touch or the drain. */
const LAUNCH_STEPS = 1200;
/**
 * The holds that go up over an orbit line off a bumper, the four of 09 D-11. Until the
 * guide stood in the left lane (09-11), the ball of hold 65 turned just below its line.
 */
const UP_OFF_A_BUMPER = [58, 59, 63, 65];

/** What the orbit rule hears of a launch, in order. */
type Heard = { readonly up: number } | "kick";

interface Launch {
  readonly hold: number;
  readonly heard: readonly Heard[];
  /** Orbits the game paid. */
  readonly paid: number;
}

const upsOf = ({ heard }: Launch): number => heard.filter((h) => h !== "kick").length;

/** One fixed step of `game` on `world`. */
function stepGame(
  world: PlanckWorld,
  game: ComposedGame,
  edge: Partial<PlungerEdges & { start: boolean }> = {},
  held = false,
): void {
  const { start = false, ...plunger } = edge;
  game.beforeStep(NO_FLIPPER_EDGES, { ...NO_PLUNGER_EDGES, ...plunger }, held, {
    ...NO_GAME_EDGES,
    start,
  });
  world.step(FIXED_DT);
  game.afterStep();
}

/** Launch the first ball of a new game after `hold` charging steps; no bat ever flips. */
function launch(hold: number): Launch {
  const world = new PlanckWorld();
  const heard: Heard[] = [];
  let over = false;
  const game = composeGame(world, {
    hooksFor: (session) => ({
      onSwitch: (kind, id, bank) => {
        if (kind === "bumper" || kind === "slingshot") heard.push("kick");
        session.onSwitch(kind, id, bank);
      },
      trySave: (via) => session.trySave(via),
      onHold: (ballId) => session.onHold(ballId),
      onRelease: (ballId) => session.onRelease(ballId),
    }),
  });
  game.router.register((e) => {
    if (e.elementKind === "flipper" || e.elementKind === "drain") over = true;
  });
  stepGame(world, game, { start: true });
  for (let i = 0; i < SETTLE_STEPS; i++) stepGame(world, game);
  if (hold > 0) stepGame(world, game, { press: true }, true);
  for (let i = 1; i < hold; i++) stepGame(world, game, {}, true);
  stepGame(world, game, { press: hold === 0, release: true });

  const paths = new BallPaths();
  for (let i = 0; i < LAUNCH_STEPS && !over; i++) {
    stepGame(world, game);
    const balls = world.getBalls();
    for (const ball of balls) {
      for (const { id, line } of ORBIT_LINES) {
        if (paths.crossed(ball, line) === "up") heard.push({ up: id });
      }
    }
    paths.update(balls);
  }
  return { hold, heard, paid: game.targets.getOrbitCount() };
}

/**
 * How many orbits `Orbits` alone pays for a launch when a bat touch is assumed at the
 * serve. `kicks` says whether the bumper and sling hits reach it.
 */
function paidAfterABat({ heard }: Launch, kicks: boolean): number {
  const orbits = new Orbits();
  orbits.onBat();
  for (const h of heard) {
    if (h !== "kick") orbits.pass(h.up);
    else if (kicks) orbits.onKick();
  }
  return orbits.getCount();
}

describe("launches", () => {
  let played: Launch[] | undefined;
  /** Every hold length, launched once for all tests. */
  const launches = (): Launch[] =>
    (played ??= Array.from({ length: LONGEST_HOLD + 1 }, (_, hold) => launch(hold)));
  const holdsThat = (is: (l: Launch) => boolean): number[] =>
    launches()
      .filter(is)
      .map(({ hold }) => hold);

  it("no hold from 0 to 81 pays an orbit before a bat touches the ball", () => {
    const up = holdsThat((l) => upsOf(l) > 0);
    console.info(`[orbit-shots] launches that go up through an orbit line: ${up.join(", ")}`);
    reportActivity("orbit-shots/launches", { launches: launches().length, goingUp: up.length }, [
      "launches",
      "goingUp",
    ]);
    expect(launches()).toHaveLength(82);
    if (IS_SHIPPED_BALL) expect(up).toEqual(UP_OFF_A_BUMPER);
    expect(holdsThat((l) => l.paid > 0)).toEqual([]);
  });

  it("RED control: without the bumper and sling hits those launches pay after a bat touch", () => {
    const up = holdsThat((l) => upsOf(l) > 0);
    expect(up.length).toBeGreaterThan(0);
    expect(holdsThat((l) => paidAfterABat(l, false) > 0)).toEqual(up);
    // With the 0.12 m ball hold 56 goes up over the line without a hit before it. It pays
    // nothing in the game either, because no bat has touched that ball.
    if (IS_SHIPPED_BALL) expect(holdsThat((l) => paidAfterABat(l, true) > 0)).toEqual([]);
  });
});
