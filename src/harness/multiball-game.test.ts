import { afterEach, describe, expect, it, vi } from "vitest";

import { GameSession } from "../game/game-session";
import { MULTIBALL_SAVE_GRACE_STEPS, MULTIBALL_SAVE_STEPS } from "../game/tuning";
import { BALL_RADIUS_M } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import { V11_FULL_TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import {
  V11_MULTIBALL_COLUMNS,
  V11_MULTIBALL_PARTS,
  V11_MULTIBALL_SEED,
  playMultiballGame,
  requireEveryPart,
  type MultiballGame,
} from "./multiball-game";
import { V11_META, compareRecording, describeDifference } from "./replay-record";

// Heavy simulation suite: the 5 s default timeout is too tight under load.
vi.setConfig({ testTimeout: 60_000 });

/**
 * One whole game with two balls, in which a ball is locked, two balls hit each other and a jackpot
 * is collected, bit for bit the same at 60, 120 and 144 Hz (11-18, 11 D-35, MBALL-05, T-11-43).
 *
 * The controls are games of other seeds: one without a lock, one in which the two balls never hit
 * each other and one without a jackpot. Each has to fail and name what is missing. So does the
 * chosen game with the rules of Phase 11 off, from its first part on.
 *
 * `playMultiballGame` throws by itself when the session's balls are not the balls on the table
 * after any step.
 */

/** Games of the search of 11-18 that are short and miss little else. */
const SEED_WITHOUT_LOCK = 1437;
const SEED_WITHOUT_HIT = 829;
const SEED_WITHOUT_JACKPOT = 421;

/** The limit of `drive()`: no replay may be longer. */
const STEP_CAP = 20_000;

const otherRadius = BALL_RADIUS_M !== Number(V11_META.ballRadius);
if (otherRadius) {
  console.log(`multiball game skipped: the seeds hold for the ball of ${V11_META.ballRadius} m`);
}

afterEach(() => {
  vi.restoreAllMocks();
});

const at = (column: string): number => {
  const i = V11_MULTIBALL_COLUMNS.indexOf(column);
  if (i < 0) throw new Error(`no column ${column}`);
  return i;
};

describe.skipIf(otherRadius)(
  `a whole game with two balls (skipped unless the ball radius is ${V11_META.ballRadius} m)`,
  () => {
    /** The game at 60 Hz, which the other rates are compared with. Played once. */
    let first: MultiballGame | undefined;
    const at60 = (): MultiballGame => (first ??= playMultiballGame(1000 / 60));

    it("has every part, a lock, a hit of two balls and a jackpot among them", () => {
      const played = at60();
      expect(played.seed).toBe(V11_MULTIBALL_SEED);
      expect(() => requireEveryPart(played)).not.toThrow();
      reportActivity("multiball-game", played.counts, V11_MULTIBALL_PARTS, {
        ballRadius: BALL_RADIUS_M,
        seed: V11_MULTIBALL_SEED,
      });
      expect(V11_MULTIBALL_PARTS).toEqual(
        expect.arrayContaining(["locks", "ballHits", "jackpots"]),
      );
      expect(played.rows.length).toBeLessThan(STEP_CAP);
      // State 1 is "playing", 0 is "game-over" (`stateIndex`).
      const [start, end] = [played.rows[0], played.rows.at(-1)];
      expect([start?.[at("state")], start?.[at("ballNumber")], start?.[at("balls")]]).toEqual([
        1, 1, 1,
      ]);
      expect([end?.[at("state")], end?.[at("ballNumber")], end?.[at("balls")]]).toEqual([0, 3, 0]);
    });

    it.each([120, 144])("is the same game at %d Hz as at 60 Hz, on every step", (hz) => {
      const columns = V11_MULTIBALL_COLUMNS;
      const played = playMultiballGame(1000 / hz);
      const diff = compareRecording({ columns, rows: at60().rows }, { columns, rows: played.rows });
      if (diff) expect.fail(describeDifference("multiball-game", hz, diff));
      expect(played.counts).toEqual(at60().counts);
    });

    it.each([
      {
        what: "locks a ball",
        seed: SEED_WITHOUT_LOCK,
        missing: V11_MULTIBALL_PARTS.filter((p) => p !== "firstLocksLit" && p !== "gamesOver"),
      },
      {
        what: "has a hit of two balls",
        seed: SEED_WITHOUT_HIT,
        missing: ["ballHits", "heldHits"],
      },
      {
        what: "pays a jackpot",
        seed: SEED_WITHOUT_JACKPOT,
        missing: [
          "heldHits",
          "jackpots",
          "jackpotPromotions",
          "relits",
          "laterJackpots",
          "frozenMissions",
        ],
      },
    ])("control: a game that never $what fails, and the message says so", ({ seed, missing }) => {
      const played = playMultiballGame(1000 / 60, seed);
      expect(() => requireEveryPart(played)).toThrow(
        `multiball-game seed ${seed}: no ${missing.join(", ")}, so the game proves nothing`,
      );
    });

    it("control: without the rules of the lock the same seed fails from the first part on", () => {
      const played = playMultiballGame(1000 / 60, V11_MULTIBALL_SEED, { lockRules: false });
      expect(() => requireEveryPart(played)).toThrow(
        `multiball-game seed ${V11_MULTIBALL_SEED}: no ${V11_MULTIBALL_PARTS[0]}, locks, `,
      );
    });

    it("control: a session that counts a ball too many is found on its first step", () => {
      vi.spyOn(GameSession.prototype, "getBallCount").mockReturnValue(2);
      expect(() => playMultiballGame(1000 / 60)).toThrow(
        `multiball-game seed ${V11_MULTIBALL_SEED}, step 0: 1 balls on the table, 2 in the session`,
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
      expect(() => playMultiballGame(1000 / 60, V11_MULTIBALL_SEED, { table, onStep })).toThrow(
        stop,
      );
      expect(reads).toBeGreaterThan(0);
      expect(seen).toHaveLength(rowsUntil + 1);
    });

    describe("its rows", () => {
      it("have one cell per column, and the number of each step", () => {
        expect(new Set(V11_MULTIBALL_COLUMNS).size).toBe(V11_MULTIBALL_COLUMNS.length);
        for (const [i, row] of at60().rows.entries()) {
          if (row.length !== V11_MULTIBALL_COLUMNS.length) expect.fail(`row ${i}: ${row.length}`);
          if (row[0] !== i) expect.fail(`row ${i} has the step ${row[0]}`);
        }
      });

      it("have the balls in the order of their ids, and -1 and zeros at an empty place", () => {
        const empty = "-1,0,0,0,0,0";
        const both = { rows: 0, roles: new Set<string>() };
        for (const row of at60().rows) {
          const [one, two] = [
            row.slice(at("id0"), at("role0") + 1),
            row.slice(at("id1"), at("role1") + 1),
          ];
          const balls = row[at("balls")];
          if (balls === 2) {
            both.rows++;
            both.roles.add(`${one.at(-1)} ${two.at(-1)}`);
            if (!((one[0] ?? NaN) >= 0 && (one[0] ?? NaN) < (two[0] ?? NaN))) {
              expect.fail(`step ${row[0]}: the ids are ${one[0]} and ${two[0]}`);
            }
          } else if (String(two) !== empty || (String(one) === empty) !== (balls === 0)) {
            expect.fail(`step ${row[0]}: ${balls} balls, in the row ${one} and ${two}`);
          }
        }
        expect(both.rows).toBeGreaterThan(MULTIBALL_SAVE_STEPS + MULTIBALL_SAVE_GRACE_STEPS);
        // The first ball in the cup with the second one on the plunger, then in play.
        expect([...both.roles]).toEqual(expect.arrayContaining(["3 1", "3 2", "2 2"]));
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
        const { rows } = playMultiballGame(1000 / 60);
        expect(turned).toBeGreaterThan(0);
        const columns = V11_MULTIBALL_COLUMNS;
        expect(compareRecording({ columns, rows: at60().rows }, { columns, rows })).toBeNull();
      });

      it("show the time of a mission standing still while a ball is locked or Double Dawn runs", () => {
        const [phase, mission, left] = [at("phase"), at("mission"), at("missionStepsLeft")];
        const { rows } = at60();
        let stood = 0;
        for (const [i, row] of rows.entries()) {
          const before = rows[i - 1];
          if (!before || !row[phase] || !before[phase]) continue;
          if (row[mission] === -1 || row[mission] !== before[mission]) continue;
          if (row[left] !== before[left]) expect.fail(`step ${i}: ${before[left]}, ${row[left]}`);
          stood++;
        }
        expect(stood).toBeGreaterThan(0);
      });
    });
  },
);
