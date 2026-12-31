import { afterEach, describe, expect, it, vi } from "vitest";

import { GameSession } from "../game/game-session";
import { MAX_RANK } from "../game/ranks";
import { FIRST_LIGHT_JACKPOT_POINTS, FIRST_LIGHT_STEPS } from "../game/tuning";
import { BALL_RADIUS_M } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { PhysicsWorld } from "../physics/types";
import { V11_FULL_TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import {
  FIRST_LIGHT_STEP_CAP,
  V11_FIRST_LIGHT_COLUMNS,
  V11_FIRST_LIGHT_PARTS,
  V11_FIRST_LIGHT_SEED,
  playFirstLightGame,
  requireEveryPart,
  type FirstLightGame,
} from "./first-light-game";
import { drive } from "./replay-drive";
import { V11_META, compareRecording, describeDifference } from "./replay-record";

// Heavy simulation suite: the 5 s default timeout is too tight under load.
vi.setConfig({ testTimeout: 60_000 });

/**
 * One whole game that reaches Dawnwarden by its own play and plays First Light from its start to
 * its end on time, bit for bit the same at 60, 120 and 144 Hz (12-13, 12 D-37, FINAL-01, T-12-28).
 *
 * The controls are games of other seeds: one that never gets to the top rank, one with too few of
 * the main shots, and one that starts no mission after First Light. Each has to fail and name what
 * is missing. So does the chosen game with the rules of the finale off.
 *
 * `playFirstLightGame` throws by itself when the session's balls are not the balls on the table
 * after any step.
 */

/** It gets to the rank below the top. */
const SEED_WITHOUT_TOP_RANK = 359;
const SEED_WITH_FEW_SHOTS = 133;
/** Nothing else is missing in it. */
const SEED_WITHOUT_MISSION_AFTER = 662;

/** What D-37 asks of the game. These parts can never be left out of the list. */
const ASKED_FOR = [
  "topRanks",
  "firstLights",
  "mainShots",
  "savedStarts",
  "endsOnTime",
  "missionsAfter",
];

const otherRadius = BALL_RADIUS_M !== Number(V11_META.ballRadius);
if (otherRadius) {
  console.log(`first light game skipped: the seeds hold for the ball of ${V11_META.ballRadius} m`);
}

afterEach(() => {
  vi.restoreAllMocks();
});

const at = (column: string): number => {
  const i = V11_FIRST_LIGHT_COLUMNS.indexOf(column);
  if (i < 0) throw new Error(`no column ${column}`);
  return i;
};

describe("the limit of drive()", () => {
  /** A world in which nothing happens. */
  const nothing = {
    step() {},
    getBalls: () => [],
    getFlippers: () => [],
  } as unknown as PhysicsWorld;
  /** Fixed steps that `drive()` plays when nobody ends it, and what it says then. */
  function stepsUntilGivenUp(cap?: number): { steps: number; message: string } {
    let steps = 0;
    const count = (): boolean => ++steps > 0;
    const run = (): void =>
      cap === undefined
        ? drive(nothing, 1000 / 120, () => {}, count)
        : drive(nothing, 1000 / 120, () => {}, count, cap);
    try {
      run();
    } catch (error) {
      return { steps, message: (error as Error).message };
    }
    throw new Error("drive() ended by itself");
  }

  it("is 20,000 steps unless the caller asks for another one", () => {
    const { steps, message } = stepsUntilGivenUp();
    expect(message).toBe("replay did not finish within 20000 fixed steps");
    expect(steps).toBeGreaterThanOrEqual(20_000);
    expect(steps).toBeLessThan(20_010);
  });

  it.each([100, FIRST_LIGHT_STEP_CAP])("can be %d steps", (cap) => {
    const { steps, message } = stepsUntilGivenUp(cap);
    expect(message).toBe(`replay did not finish within ${cap} fixed steps`);
    expect(steps).toBeGreaterThanOrEqual(cap);
    expect(steps).toBeLessThan(cap + 10);
  });

  it("stops a replay at once when the limit is no number", () => {
    expect(stepsUntilGivenUp(NaN).steps).toBe(0);
  });
});

describe.skipIf(otherRadius)(
  `a whole game with First Light (skipped unless the ball radius is ${V11_META.ballRadius} m)`,
  () => {
    /** The game at 60 Hz, which the other rates are compared with. Played once. */
    let first: FirstLightGame | undefined;
    const at60 = (): FirstLightGame => (first ??= playFirstLightGame(1000 / 60));

    it("has every part: Dawnwarden, the start, jackpots, a saved ball, the end and a mission after it", () => {
      const played = at60();
      expect(played.seed).toBe(V11_FIRST_LIGHT_SEED);
      expect(() => requireEveryPart(played)).not.toThrow();
      reportActivity("first-light-game", played.counts, V11_FIRST_LIGHT_PARTS, {
        ballRadius: BALL_RADIUS_M,
        seed: V11_FIRST_LIGHT_SEED,
      });
      expect(V11_FIRST_LIGHT_PARTS).toEqual(expect.arrayContaining(ASKED_FOR));
      expect(played.counts.mainShots).toBeGreaterThanOrEqual(3);
      expect(played.rows.length).toBeLessThan(FIRST_LIGHT_STEP_CAP);
      // State 1 is "playing", 0 is "game-over" (`stateIndex`).
      const [start, end] = [played.rows[0], played.rows.at(-1)];
      expect([start?.[at("state")], start?.[at("ballNumber")], start?.[at("balls")]]).toEqual([
        1, 1, 1,
      ]);
      expect([end?.[at("state")], end?.[at("ballNumber")], end?.[at("balls")]]).toEqual([0, 3, 0]);
    });

    it.each([120, 144])("is the same game at %d Hz as at 60 Hz, on every step", (hz) => {
      const columns = V11_FIRST_LIGHT_COLUMNS;
      const played = playFirstLightGame(1000 / hz);
      const diff = compareRecording({ columns, rows: at60().rows }, { columns, rows: played.rows });
      if (diff) expect.fail(describeDifference("first-light-game", hz, diff));
      expect(played.counts).toEqual(at60().counts);
    });

    it("gets to Dawnwarden by its own play: each promotion is earned on its step", () => {
      const [rank, done, jackpots] = [at("rank"), at("missionsDone"), at("jackpotNumber")];
      const { rows } = at60();
      const earned: number[] = [];
      for (const [i, row] of rows.entries()) {
        const before = rows[i - 1];
        if (!before || row[rank] === before[rank]) continue;
        expect(row[rank], `step ${i}`).toBe((before[rank] ?? NaN) + 1);
        const byMission = row[done] === (before[done] ?? NaN) + 1;
        const byJackpot = row[jackpots] === (before[jackpots] ?? NaN) + 1;
        expect(byMission || byJackpot, `step ${i}: nothing was earned`).toBe(true);
        earned.push(row[rank] ?? NaN);
      }
      expect(rows[0]?.[rank]).toBe(1);
      expect(earned).toEqual([2, 3, 4, MAX_RANK]);
    });

    it.each([
      {
        what: "gets to Dawnwarden",
        seed: SEED_WITHOUT_TOP_RANK,
        missing: V11_FIRST_LIGHT_PARTS.filter((p) => p !== "gamesOver").map((p) =>
          p === "mainShots" ? "mainShots (0 of 4, not 3)" : p,
        ),
      },
      {
        what: "has three of the main shots",
        seed: SEED_WITH_FEW_SHOTS,
        missing: ["leftOrbitJackpots", "targetJackpots", "mainShots (2 of 4, not 3)"],
      },
      {
        what: "starts a mission after First Light",
        seed: SEED_WITHOUT_MISSION_AFTER,
        missing: ["missionsAfter"],
      },
    ])("control: a game that never $what fails, and the message says so", ({ seed, missing }) => {
      const played = playFirstLightGame(1000 / 60, seed);
      expect(() => requireEveryPart(played)).toThrow(
        `first-light-game seed ${seed}: no ${missing.join(", ")}, so the game proves nothing`,
      );
    });

    it("control: without the rules of the finale the same seed has no First Light", () => {
      const played = playFirstLightGame(1000 / 60, V11_FIRST_LIGHT_SEED, { finaleRules: false });
      expect(played.counts.topRanks).toBe(1);
      expect(() => requireEveryPart(played)).toThrow(
        `first-light-game seed ${V11_FIRST_LIGHT_SEED}: no handLaunches, firstLights, `,
      );
    });

    it("control: a session that counts a ball too many is found on its first step", () => {
      vi.spyOn(GameSession.prototype, "getBallCount").mockReturnValue(2);
      expect(() => playFirstLightGame(1000 / 60)).toThrow(
        `first-light-game seed ${V11_FIRST_LIGHT_SEED}, step 0: 1 balls on the table, 2 in the session`,
      );
    });

    it("plays the frozen table unless it is given another one", () => {
      let reads = 0;
      const table = new Proxy(V11_FULL_TABLE_SPEC, {
        get(target, key, receiver): unknown {
          reads++;
          return Reflect.get(target, key, receiver);
        },
      });
      const stop = new Error("enough");
      const rowsUntil = 300;
      const seen: number[] = [];
      const onStep = (step: number): void => {
        seen.push(step);
        if (step === rowsUntil) throw stop;
      };
      expect(() => playFirstLightGame(1000 / 60, V11_FIRST_LIGHT_SEED, { table, onStep })).toThrow(
        stop,
      );
      expect(reads).toBeGreaterThan(0);
      expect(seen).toHaveLength(rowsUntil + 1);
    });

    describe("its rows", () => {
      it("have one cell per column, and the number of each step", () => {
        expect(new Set(V11_FIRST_LIGHT_COLUMNS).size).toBe(V11_FIRST_LIGHT_COLUMNS.length);
        for (const [i, row] of at60().rows.entries()) {
          if (row.length !== V11_FIRST_LIGHT_COLUMNS.length) expect.fail(`row ${i}: ${row.length}`);
          if (row[0] !== i) expect.fail(`row ${i} has the step ${row[0]}`);
        }
      });

      it("have at most two balls, in the order of their ids, and -1 and zeros at an empty place", () => {
        const empty = "-1,0,0,0,0,0";
        const roles = new Set<string>();
        for (const row of at60().rows) {
          const [one, two] = [
            row.slice(at("id0"), at("role0") + 1),
            row.slice(at("id1"), at("role1") + 1),
          ];
          const balls = row[at("balls")] ?? NaN;
          if (!(balls <= 2)) expect.fail(`step ${row[0]}: ${balls} balls`);
          if (balls === 2) {
            roles.add(`${one.at(-1)} ${two.at(-1)}`);
            if (!((one[0] ?? NaN) >= 0 && (one[0] ?? NaN) < (two[0] ?? NaN))) {
              expect.fail(`step ${row[0]}: the ids are ${one[0]} and ${two[0]}`);
            }
          } else if (String(two) !== empty || (String(one) === empty) !== (balls === 0)) {
            expect.fail(`step ${row[0]}: ${balls} balls, in the row ${one} and ${two}`);
          }
        }
        // The first ball in the cup with the second one on the plunger, then in play.
        expect([...roles]).toEqual(expect.arrayContaining(["3 1", "3 2", "2 2"]));
      });

      it("do not depend on the order in which the world lists its balls", () => {
        const getBalls = PlanckWorld.prototype.getBalls;
        let turned = 0;
        vi.spyOn(PlanckWorld.prototype, "getBalls").mockImplementation(function (
          this: PlanckWorld,
        ) {
          const balls = getBalls.call(this);
          if (balls.length < 2) return balls;
          turned++;
          return [...balls].reverse();
        });
        const { rows } = playFirstLightGame(1000 / 60);
        expect(turned).toBeGreaterThan(0);
        const columns = V11_FIRST_LIGHT_COLUMNS;
        expect(compareRecording({ columns, rows: at60().rows }, { columns, rows })).toBeNull();
      });

      it("show First Light: lit, its whole time, each jackpot, the end, and what it changes", () => {
        const { rows, counts } = at60();
        const cell = (row: readonly number[] | undefined, column: string): number =>
          row?.[at(column)] ?? NaN;
        const lit = rows.findIndex((row) => cell(row, "firstLightLit") === 1);
        const caught = rows.findIndex((row) => cell(row, "firstLightStepsLeft") > 0);
        const raised = rows.findIndex((row) => cell(row, "valuesRaised") === 1);
        expect(lit).toBeGreaterThan(0);
        expect(caught).toBeGreaterThan(lit);
        expect(raised).toBeGreaterThan(caught + FIRST_LIGHT_STEPS);
        expect(cell(rows[lit], "rank")).toBe(MAX_RANK);
        expect(cell(rows[caught], "firstLightStepsLeft")).toBe(FIRST_LIGHT_STEPS);
        expect(cell(rows[caught], "firstLightLit")).toBe(0);
        expect(cell(rows[raised - 1], "jackpotLit")).toBe(1);
        expect(cell(rows[raised], "jackpotLit")).toBe(0);
        expect(cell(rows[raised], "missionsDone")).toBe(0);
        const jackpots =
          counts.leftOrbitJackpots +
          counts.rightOrbitJackpots +
          counts.targetJackpots +
          counts.saucerJackpots;
        expect(cell(rows[raised], "firstLightNumber")).toBe(jackpots);
        expect(cell(rows[raised], "firstLightTotal")).toBe(jackpots * FIRST_LIGHT_JACKPOT_POINTS);
      });
    });
  },
);
