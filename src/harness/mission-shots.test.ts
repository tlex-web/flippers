import { describe, expect, it, vi } from "vitest";

import { MISSIONS } from "../game/missions";
import { ReactiveElements, type RuleHooks, type RulesGate } from "../game/reactive-elements";
import { TableTargets } from "../game/table-targets";
import { BALL_RADIUS_M } from "../physics/constants";
import { TABLE_SPEC, type TableSpec } from "../table/spec";
import { reportActivity } from "./activity";
import {
  aimedFlip,
  FAR_ORBIT_FLOORS,
  FLIP_PLACES,
  FLIP_ROLLS,
  SHOT_FLIGHT_STEPS,
  SHOT_HOLD_STEPS,
} from "./aimed-flip";
import { ALL_DOWN, withTargetsDown } from "./table-variants";

// 288 flights with kicks on each of two tables.
vi.setConfig({ testTimeout: 60_000 });

/**
 * EVERY SHOT OF A MISSION (10-09, MISS-02, D-09): from 144 starts on each bat, how many flips
 * score what a mission counts, or the catch that starts one. Counted is what `onSwitch`
 * reports, the stream that the missions and the score hear (D-07), so a hit that does not
 * score is none here either. The flights are those of `orbit-shots.test.ts`: the bats do not
 * aim, a flight ends at the next touch of a bat, at the drain or in the cup.
 */

/** What is counted: the switch of each mission, and the saucer. */
type Shot = "bumper" | "spinner" | "target" | "orbit" | "saucer";
const SHOTS: readonly Shot[] = ["bumper", "spinner", "target", "orbit", "saucer"];

/** Which ball is played. The measured numbers hold for the one that ships. */
const IS_SHIPPED_BALL = BALL_RADIUS_M === 0.1;

/** Least number of the 144 flips that score the shot, from the left and from the right bat. */
type Floors = Readonly<Record<Shot, readonly [left: number, right: number]>>;

/**
 * Half of what was measured at 0.10 m on the tuned rules, 2026-12-25: bumper 91 and 86,
 * spinner 20 and 10, target 10 and 9, saucer 38 and 37 flips. The floors of the orbits, 19 and
 * 12, are those of `orbit-shots.test.ts`. With another ball each shot has to be there once.
 */
const FLOORS: Floors = {
  bumper: IS_SHIPPED_BALL ? [45, 43] : [1, 1],
  spinner: IS_SHIPPED_BALL ? [10, 5] : [1, 1],
  target: IS_SHIPPED_BALL ? [5, 4] : [1, 1],
  orbit: [FAR_ORBIT_FLOORS.rightFromLeftBat, FAR_ORBIT_FLOORS.leftFromRightBat],
  saucer: IS_SHIPPED_BALL ? [19, 18] : [1, 1],
};

/** What the flips of one bat scored. */
interface BatShots {
  flights: number;
  /** Flips that scored the shot at least once, and how often they scored it together. */
  readonly flips: Record<Shot, number>;
  readonly hits: Record<Shot, number>;
}
type Shots = readonly [left: BatShots, right: BatShots];

const zero = (): Record<Shot, number> => ({
  bumper: 0,
  spinner: 0,
  target: 0,
  orbit: 0,
  saucer: 0,
});
const noShots = (): BatShots => ({ flights: 0, flips: zero(), hits: zero() });

/** Add `more` to `into` in place. */
function add(into: BatShots, more: BatShots): void {
  into.flights += more.flights;
  for (const shot of SHOTS) {
    into.flips[shot] += more.flips[shot];
    into.hits[shot] += more.hits[shot];
  }
}

/** Always live, points ignored. */
const LIVE: RulesGate = { isLive: () => true, award: () => undefined };

/** Flip `bat` once with each roll from each of `places`, with every rule of the table live. */
function shoot(table: TableSpec, bat: 0 | 1, places: readonly number[]): BatShots {
  const shots = noShots();
  for (const place of places) {
    for (const roll of FLIP_ROLLS) {
      let over = false;
      const scored = zero();
      const flight = aimedFlip({
        table,
        bat,
        place,
        roll,
        maxSteps: SHOT_FLIGHT_STEPS,
        releaseAfter: SHOT_HOLD_STEPS,
        rules: (world, router) => {
          // The session passes each registered switch on to the targets. There is none here.
          const hooks: RuleHooks = {
            onSwitch: (kind, id, _bank, ballId) => {
              if (kind in scored) scored[kind as Shot]++;
              targets.onSwitch(kind, id, ballId);
            },
            trySave: () => false,
            onHold: () => void (over = true),
            onRelease: () => undefined,
          };
          const reactive = new ReactiveElements(world, router, LIVE, undefined, hooks);
          const targets = new TableTargets(world, router, LIVE, hooks);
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
      if (!flight?.away) continue;
      shots.flights++;
      for (const shot of SHOTS) {
        shots.hits[shot] += scored[shot];
        if (scored[shot] > 0) shots.flips[shot]++;
      }
    }
  }
  return shots;
}

/** The two tables: as it ships, and the control with all three targets down. */
const TABLES = { up: TABLE_SPEC, down: withTargetsDown(ALL_DOWN) } as const;
type Bank = keyof typeof TABLES;

/** The places in slices, one test each, so that none takes long (09-13). */
const SLICE_PLACES = 12;
const SLICES = (["up", "down"] as const).flatMap((bank) =>
  ([0, 1] as const).flatMap((bat) =>
    Array.from({ length: Math.ceil(FLIP_PLACES.length / SLICE_PLACES) }, (_, n) => ({
      bank,
      bat,
      name: `bank ${bank}, ${bat === 0 ? "left" : "right"} bat, places ${n * SLICE_PLACES} to ${(n + 1) * SLICE_PLACES - 1}`,
      places: FLIP_PLACES.slice(n * SLICE_PLACES, (n + 1) * SLICE_PLACES),
    })),
  ),
);
const flown = new Map<(typeof SLICES)[number], BatShots>();
/** The shots of one slice, flown once. */
function shotsOfSlice(slice: (typeof SLICES)[number]): BatShots {
  let shots = flown.get(slice);
  if (!shots) flown.set(slice, (shots = shoot(TABLES[slice.bank], slice.bat, slice.places)));
  return shots;
}

/** The shots of both bats from all their starts. */
function shotsOn(bank: Bank): Shots {
  const shots: Shots = [noShots(), noShots()];
  for (const slice of SLICES) {
    if (slice.bank === bank) add(shots[slice.bat], shotsOfSlice(slice));
  }
  return shots;
}

/** One line for each shot that is below its floor, or that no bat makes at all. */
function missedShots([left, right]: Shots): string[] {
  return SHOTS.flatMap((shot) => {
    const [l, r] = [left.flips[shot], right.flips[shot]];
    const made = l >= FLOORS[shot][0] && r >= FLOORS[shot][1] && l + r > 0;
    return made ? [] : [`${shot}: ${l} and ${r} flips`];
  });
}

describe("every shot of a mission can be made from a bat (MISS-02, D-09)", () => {
  it.each(SLICES)("$name", (slice) => {
    expect(shotsOfSlice(slice).flights).toBeGreaterThan(0);
  });

  it("counts what the missions count, and the catch that starts one", () => {
    expect([...SHOTS]).toEqual([...MISSIONS.map(({ counts }) => counts), "saucer"]);
  });

  it("each of the five is made by at least half of the flips that made it when it was measured", () => {
    const shots = shotsOn("up");
    const [left, right] = shots;
    for (const shot of SHOTS) {
      const row = ([left, right] as const).map(
        ({ flips, hits, flights }) =>
          `${flips[shot]} of ${flights} (${((100 * flips[shot]) / flights).toFixed(0)}%, ${hits[shot]} hits)`,
      );
      console.info(`[mission-shots] ${shot}: left bat ${row[0]}, right bat ${row[1]}`);
    }
    reportActivity(
      "mission-shots/flips",
      {
        flights: left.flights + right.flights,
        ...Object.fromEntries(
          SHOTS.flatMap((shot) => [
            [`${shot}Left`, left.flips[shot]],
            [`${shot}Right`, right.flips[shot]],
          ]),
        ),
      },
      ["flights", ...SHOTS.flatMap((shot) => [`${shot}Left`, `${shot}Right`])],
    );
    expect(missedShots(shots)).toEqual([]);
  });

  it("RED control: with the bank down no flip drops a target, and its row fails", () => {
    const shots = shotsOn("down");
    expect(shots.map(({ flights }) => flights > 100)).toEqual([true, true]);
    expect(missedShots(shots)).toContain("target: 0 and 0 flips");
  });

  it("RED control: a run without flights fails", () => {
    expect(missedShots([noShots(), noShots()])).toHaveLength(SHOTS.length);
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      expect(() => reportActivity("mission-shots/empty", { flights: 0 }, ["flights"])).toThrow(
        /"flights" is 0/,
      );
    } finally {
      log.mockRestore();
    }
  });
});
