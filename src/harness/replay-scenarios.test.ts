import { afterEach, describe, expect, it, vi } from "vitest";

import { GameSession } from "../game/game-session";
import { Missions } from "../game/missions";
import { Multiball } from "../game/multiball";
import { TableTargets } from "../game/table-targets";
import { MISSION_GRACE_STEPS } from "../game/tuning";
import { BALL_RADIUS_M } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import { V11_FULL_TABLE_SPEC, V11_TABLE_SPEC } from "../table/spec";
import type { ComposedGame, ComposeOptions } from "./compose-game";
import {
  V11_FIRST_LIGHT_COLUMNS,
  V11_FIRST_LIGHT_SEED,
  playFirstLightGame,
} from "./first-light-game";
import { FULL_TABLE_SEED, playFullTable } from "./full-table-game";
import { V11_MULTIBALL_COLUMNS, V11_MULTIBALL_SEED, playMultiballGame } from "./multiball-game";
import { V11_META, compareRecording } from "./replay-record";
import {
  FIRST_LIGHT_SCENARIOS,
  MISSION_SCENARIOS,
  MULTIBALL_SCENARIOS,
  REPLAY_SCENARIOS,
  TARGET_SCENARIOS,
  type ReplayScenario,
} from "./replay-scenarios";
import { playScriptedGame } from "./scripted-game";

/** What each `composeGame()` call of a test was asked for, and what it built. */
const built = vi.hoisted((): { options: ComposeOptions; game: ComposedGame }[] => []);

// The real composition, written down on the way: every test here plays the real game.
vi.mock("./compose-game", async (importOriginal) => {
  const original = await importOriginal<typeof import("./compose-game")>();
  return {
    ...original,
    composeGame: ((world, options = {}) => {
      const game = original.composeGame(world, options);
      built.push({ options, game });
      return game;
    }) satisfies typeof original.composeGame,
  };
});

// Nine replays, the longest of them 40 simulated seconds.
vi.setConfig({ testTimeout: 30_000 });

/**
 * Plays each replay scenario once, so that one that broke shows here and not only
 * when it is recorded: each throws when nothing happened in it. Also checks the
 * balls it names, because the recordings carry them in their header for good
 * (08-REVIEW-ROUND1 R1-IN-04), and that it plays the table it is given: one that
 * kept to a table of its own would pass `replay-v11.test.ts` on every table (09-04).
 * Rows are not compared here.
 */

afterEach(() => {
  vi.restoreAllMocks();
  built.length = 0;
});

/** The one scenario without a world: it hands its ball straight to the rules. */
const NO_WORLD = "sling-threshold";

/** The scenarios in the proof box, which ignore the table. */
const PROOF_BOX_ONLY: readonly string[] = ["proof-box-loop", "proof-box-flippers"];

/** The scenarios that never touch the render loop, so no render rate matters. */
const WITHOUT_RENDER_LOOP: readonly string[] = ["sling-threshold", "soak-cases"];

/** The scenarios that play a whole game, so the only ones with the rules of the new targets. */
const WHOLE_GAME: readonly string[] = ["game", "nudge", "ball-search"];

/**
 * Play `scenario` and look at every game it built. A scenario that lost `missionRules: false`
 * could still match its recording by luck: no mission starts without a catch, and nothing
 * stood behind the switch when it came (10 D-34). So the option itself is asked for, and
 * the missions must hear neither a step nor a switch.
 */
function expectMissionsOff(scenario: ReplayScenario, buildsGames: boolean): void {
  const tick = vi.spyOn(Missions.prototype, "tick");
  const onSwitch = vi.spyOn(Missions.prototype, "onSwitch");
  scenario.run(1000 / 60);
  expect(tick).not.toHaveBeenCalled();
  expect(onSwitch).not.toHaveBeenCalled();
  expect(built.length > 0).toBe(buildsGames);
  for (const { options, game } of built) {
    expect(options.missionRules, `${scenario.name}: the option missionRules`).toBe(false);
    expect(game.missionRules).toBe(false);
  }
}

/**
 * Every game that `scenario` just built was told `finaleRules: false` (12 D-31). The option itself
 * is asked for: a scenario that lost it could still match its recording by luck, because no
 * recorded game reaches Dawnwarden.
 */
function expectFinaleOff(scenario: ReplayScenario): void {
  for (const { options, game } of built) {
    expect(options.finaleRules, `${scenario.name}: the option finaleRules`).toBe(false);
    expect(game.finaleRules).toBe(false);
  }
}

/**
 * Play `scenario` and look at every game it built. The option `lockRules: false` itself is asked
 * for, and not only what came of it: the switch is on by default, but on the table of `v1.1`,
 * which has no saucer, it is off without being told (11 D-33). And the rules themselves must hear
 * neither a step nor a switch. The rules of the finale are asked for along the way.
 */
function expectLockOff(scenario: ReplayScenario, buildsGames: boolean): void {
  const tick = vi.spyOn(Multiball.prototype, "tick");
  const onSwitch = vi.spyOn(Multiball.prototype, "onSwitch");
  scenario.run(1000 / 60);
  expect(tick).not.toHaveBeenCalled();
  expect(onSwitch).not.toHaveBeenCalled();
  expect(built.length > 0).toBe(buildsGames);
  for (const { options, game } of built) {
    expect(options.lockRules, `${scenario.name}: the option lockRules`).toBe(false);
    expect(game.lockRules).toBe(false);
  }
  expectFinaleOff(scenario);
}

describe("the replay scenarios", () => {
  it.each(REPLAY_SCENARIOS)(
    "$name plays, with the balls it names, on the table it is given",
    (scenario) => {
      const added = new Set<number>();
      const addBall = PlanckWorld.prototype.addBall;
      vi.spyOn(PlanckWorld.prototype, "addBall").mockImplementation(function (
        this: PlanckWorld,
        spec,
      ) {
        added.add(spec.radius ?? this.ballRadius);
        return addBall.call(this, spec);
      });

      const [hz] = scenario.cadences;
      if (hz === undefined) throw new Error(`${scenario.name} has no cadence`);
      let reads = 0;
      const table = new Proxy(V11_TABLE_SPEC, {
        get(target, key, receiver): unknown {
          reads++;
          return Reflect.get(target, key, receiver);
        },
      });
      const rows = scenario.run(1000 / hz, table);
      expect(reads > 0).toBe(!PROOF_BOX_ONLY.includes(scenario.name));

      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) expect(row).toHaveLength(scenario.columns.length);
      if (scenario.name === NO_WORLD) expect(added.size).toBe(0);
      else expect([...added].sort()).toEqual([...scenario.balls].sort());
    },
  );

  // No recorded ball turns the spinner, so a scenario that lost `targetRules` on the way
  // would still pass replay-v11.test.ts (09-05).
  it.each(REPLAY_SCENARIOS)(
    "$name runs the rules of the new targets only when told to",
    (scenario) => {
      const service = vi.spyOn(TableTargets.prototype, "service");
      const attach = vi.spyOn(GameSession.prototype, "attachTargets");
      scenario.run(1000 / 60, V11_TABLE_SPEC, false);
      expect(service).not.toHaveBeenCalled();
      expect(attach).not.toHaveBeenCalled();
      scenario.run(1000 / 60, V11_TABLE_SPEC);
      expect(service.mock.calls.length > 0).toBe(WHOLE_GAME.includes(scenario.name));
      expect(attach.mock.calls.length > 0).toBe(WHOLE_GAME.includes(scenario.name));
    },
  );

  it.each(REPLAY_SCENARIOS)("$name plays without the mission rules (10 D-34)", (scenario) => {
    expectMissionsOff(scenario, WHOLE_GAME.includes(scenario.name));
  });

  it.each(REPLAY_SCENARIOS)(
    "$name plays without the rules of the lock (11 D-33) and of the finale (12 D-31)",
    (scenario) => {
      expectLockOff(scenario, WHOLE_GAME.includes(scenario.name));
    },
  );

  // The replay tests play whatever rates a scenario names. With 60 Hz alone in the list all of
  // them still passed (10-REVIEW, IN-03), so the rates of every set are named here.
  it("every recorded scenario is replayed at 60, 120 and 144 Hz, or once without the render loop", () => {
    const recorded = [
      ...REPLAY_SCENARIOS,
      ...TARGET_SCENARIOS,
      ...MISSION_SCENARIOS,
      ...MULTIBALL_SCENARIOS,
      ...FIRST_LIGHT_SCENARIOS,
    ];
    for (const { name, cadences } of recorded) {
      expect(cadences, name).toEqual(WITHOUT_RENDER_LOOP.includes(name) ? [120] : [60, 120, 144]);
    }
  });

  it("the scripted game has the mission rules unless told otherwise", () => {
    const tick = vi.spyOn(Missions.prototype, "tick");
    const onSwitch = vi.spyOn(Missions.prototype, "onSwitch");
    playScriptedGame(1000 / 60);
    expect(tick).toHaveBeenCalled();
    expect(onSwitch).toHaveBeenCalled();
    expect(built.map(({ game }) => game.missionRules)).toEqual([true]);
  });

  it("the scripted game has the rules of the lock unless told otherwise", () => {
    const tick = vi.spyOn(Multiball.prototype, "tick");
    const onSwitch = vi.spyOn(Multiball.prototype, "onSwitch");
    playScriptedGame(
      1000 / 60,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      false,
    );
    expect(tick).not.toHaveBeenCalled();
    expect(onSwitch).not.toHaveBeenCalled();
    playScriptedGame(1000 / 60);
    expect(built.map(({ game }) => game.lockRules)).toEqual([false, true]);
    expect(tick).toHaveBeenCalled();
    expect(onSwitch).toHaveBeenCalled();
  });

  it("the scripted game has the rules of the finale unless told otherwise (12 D-31)", () => {
    playScriptedGame(
      1000 / 60,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      false,
    );
    playScriptedGame(1000 / 60);
    expect(built.map(({ options }) => options.finaleRules)).toEqual([false, true]);
    expect(built.map(({ game }) => game.finaleRules)).toEqual([false, true]);
  });
});

// A seed holds for one ball radius only, so another ball need not do all twelve things.
describe.skipIf(BALL_RADIUS_M !== Number(V11_META.ballRadius))(
  "the scenarios of the full table (09-22)",
  () => {
    it("have names of their own, so that no v1.1 recording is expected for them", () => {
      const v11 = REPLAY_SCENARIOS.map((s) => s.name);
      expect(TARGET_SCENARIOS.map((s) => s.name)).toEqual(["full-table"]);
      expect(v11).not.toContain("full-table");
    });

    it.each(TARGET_SCENARIOS)("$name plays, with one cell per column", (scenario) => {
      const rows = scenario.run(1000 / 60);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) expect(row).toHaveLength(scenario.columns.length);
      expect(scenario.balls).toEqual([BALL_RADIUS_M]);
    });

    it.each(TARGET_SCENARIOS)("$name plays without the mission rules (10 D-34)", (scenario) => {
      expectMissionsOff(scenario, true);
    });

    it.each([...TARGET_SCENARIOS, ...MISSION_SCENARIOS])(
      "$name plays without the rules of the lock (11 D-33) and of the finale (12 D-31)",
      (scenario) => {
        expectLockOff(scenario, true);
        const missionRules = MISSION_SCENARIOS.includes(scenario);
        expect(built.map(({ options }) => options.missionRules)).toEqual([missionRules]);
      },
    );

    it("the same game has the mission rules unless told otherwise", () => {
      playFullTable(1000 / 60, FULL_TABLE_SEED);
      expect(built.map(({ game }) => game.missionRules)).toEqual([true]);
    });

    it.each(TARGET_SCENARIOS)("$name throws on a table without the new parts", (scenario) => {
      expect(() => scenario.run(1000 / 60, V11_TABLE_SPEC)).toThrow(
        /no drops, clears, raises, .*catches, ejects, .*so the game proves nothing/,
      );
    });

    describe("the game with the mission rules (10 D-36)", () => {
      it("stands alone in a third list, under a name of its own", () => {
        expect(MISSION_SCENARIOS.map((s) => s.name)).toEqual(["mission-game"]);
        const others = [...REPLAY_SCENARIOS, ...TARGET_SCENARIOS].map((s) => s.name);
        expect(others).not.toContain("mission-game");
      });

      it.each(MISSION_SCENARIOS)(
        "$name plays with the mission rules, and with one cell per column",
        (scenario) => {
          const tick = vi.spyOn(Missions.prototype, "tick");
          const rows = scenario.run(1000 / 60);
          expect(built.map(({ options }) => options.missionRules)).toEqual([true]);
          expect(built.map(({ game }) => game.missionRules)).toEqual([true]);
          expect(tick).toHaveBeenCalledTimes(rows.length);
          expect(rows.length).toBeGreaterThan(0);
          for (const row of rows) expect(row).toHaveLength(scenario.columns.length);
          expect(scenario.balls).toEqual([BALL_RADIUS_M]);
        },
      );

      /**
       * The recording of this game is the proof that a game with one ball has not changed
       * (10 D-36). So it has to show what the engine of the missions does on each step, and not
       * only how many missions there were (10-REVIEW-ROUND1, R1-WR-01).
       */
      describe("a mission engine that is broken in one place plays another game", () => {
        /** What the breaks reach into. */
        interface Engine {
          running: boolean;
          progress: number;
          countdown: number;
          fails: number;
          tick(clockRuns: boolean): void;
          start(): void;
          fail(): void;
          stop(): void;
        }
        const engine = Missions.prototype as unknown as Engine;
        const [{ columns, run } = missing()] = MISSION_SCENARIOS;
        function missing(): never {
          throw new Error("no scenario with the mission rules");
        }
        /** The columns that differ in the first row that does, or none. */
        function changedColumns(before: readonly number[][], now: readonly number[][]): string[] {
          expect(now.length).toBeGreaterThan(0);
          const row = before.findIndex((cells, i) =>
            cells.some((c, k) => !Object.is(c, now[i]?.[k])),
          );
          return row < 0
            ? []
            : columns.filter((_, k) => !Object.is(before[row]?.[k], now[row]?.[k]));
        }

        it.each<[string, string, () => void]>([
          [
            "its clock runs always, also in the saucer and on the plunger",
            "missionStepsLeft",
            () => {
              const tick = engine.tick;
              vi.spyOn(engine, "tick").mockImplementation(function (this: Engine) {
                tick.call(this, true);
              });
            },
          ],
          [
            "it has no grace",
            "missionStepsLeft",
            () => {
              const start = engine.start;
              vi.spyOn(engine, "start").mockImplementation(function (this: Engine) {
                start.call(this);
                this.countdown -= MISSION_GRACE_STEPS;
              });
            },
          ],
          [
            "a mission starts with a hit",
            "missionHits",
            () => {
              const start = engine.start;
              vi.spyOn(engine, "start").mockImplementation(function (this: Engine) {
                start.call(this);
                this.progress = 1;
              });
            },
          ],
          [
            "a failed mission stays first in the queue",
            "mission",
            () => {
              vi.spyOn(engine, "fail").mockImplementation(function (this: Engine) {
                if (!this.running) return;
                this.stop();
                this.fails++;
              });
            },
          ],
        ])("%s", (_, column, breakIt) => {
          const before = run(1000 / 60);
          breakIt();
          expect(changedColumns(before, run(1000 / 60))).toContain(column);
        });
      });

      it.each(MISSION_SCENARIOS)("$name throws on a table without the parts", (scenario) => {
        expect(() => scenario.run(1000 / 60, V11_TABLE_SPEC)).toThrow(
          /no drops, .*catches, .*missionsStarted, missionsCompleted, missionsFailed, .*rankUps, multipliedTallies, .*so the game proves nothing/,
        );
      });
    });

    describe("the game with two balls (11 D-35)", () => {
      it("stands alone in a fourth list, under a name of its own", () => {
        expect(MULTIBALL_SCENARIOS.map((s) => s.name)).toEqual(["multiball-game"]);
        const others = [...REPLAY_SCENARIOS, ...TARGET_SCENARIOS, ...MISSION_SCENARIOS];
        expect(others.map((s) => s.name)).not.toContain("multiball-game");
      });

      // All three switches are on by default today (12 D-31).
      // The recorded game must not hang on that.
      it.each(MULTIBALL_SCENARIOS)(
        "$name plays with the rules of the lock and of the missions and without the finale, all by name",
        (scenario) => {
          const tick = vi.spyOn(Multiball.prototype, "tick");
          const rows = scenario.run(1000 / 60);
          expect(built.map(({ options }) => [options.lockRules, options.missionRules])).toEqual([
            [true, true],
          ]);
          expect(built.map(({ game }) => [game.lockRules, game.missionRules])).toEqual([
            [true, true],
          ]);
          expectFinaleOff(scenario);
          expect(tick).toHaveBeenCalledTimes(rows.length);
          expect(scenario.balls).toEqual([BALL_RADIUS_M]);
        },
      );

      it.each(MULTIBALL_SCENARIOS)("$name plays the game of its seed, on the frozen table", (s) => {
        const { rows } = playMultiballGame(1000 / 60, V11_MULTIBALL_SEED, {
          table: V11_FULL_TABLE_SPEC,
        });
        expect(s.columns).toEqual(V11_MULTIBALL_COLUMNS);
        const [columns, recorded] = [s.columns, s.run(1000 / 60)];
        expect(compareRecording({ columns, rows }, { columns, rows: recorded })).toBeNull();
      });

      it.each(MULTIBALL_SCENARIOS)("$name throws on a table without the parts", (scenario) => {
        expect(() => scenario.run(1000 / 60, V11_TABLE_SPEC)).toThrow(
          /no firstLocksLit, locks, .*ballHits, .*jackpots, .*so the game proves nothing/,
        );
      });
    });

    describe("the game with First Light (12 D-37)", () => {
      it("stands alone in a fifth list, under a name of its own", () => {
        expect(FIRST_LIGHT_SCENARIOS.map((s) => s.name)).toEqual(["first-light-game"]);
        const others = [
          ...REPLAY_SCENARIOS,
          ...TARGET_SCENARIOS,
          ...MISSION_SCENARIOS,
          ...MULTIBALL_SCENARIOS,
        ];
        expect(others.map((s) => s.name)).not.toContain("first-light-game");
      });

      // The three switches are asked for by name, so that a changed default cannot change the game.
      it.each(FIRST_LIGHT_SCENARIOS)(
        "$name plays the game of its seed on the frozen table, with all three switches on by name",
        (scenario) => {
          const recorded = scenario.run(1000 / 60);
          expect(
            built.map(({ options: o }) => [o.missionRules, o.lockRules, o.finaleRules]),
          ).toEqual([[true, true, true]]);
          expect(built.map(({ game }) => game.finaleRules)).toEqual([true]);
          expect(scenario.balls).toEqual([BALL_RADIUS_M]);
          expect(scenario.columns).toEqual(V11_FIRST_LIGHT_COLUMNS);
          const { rows } = playFirstLightGame(1000 / 60, V11_FIRST_LIGHT_SEED, {
            table: V11_FULL_TABLE_SPEC,
          });
          const { columns } = scenario;
          expect(compareRecording({ columns, rows }, { columns, rows: recorded })).toBeNull();
        },
        // It plays the longest game of all twice.
        60_000,
      );

      it.each(FIRST_LIGHT_SCENARIOS)("$name throws on a table without the parts", (scenario) => {
        expect(() => scenario.run(1000 / 60, V11_TABLE_SPEC)).toThrow(
          /no topRanks, .*firstLights, .*mainShots \(0 of 4, not 3\), .*endsOnTime, .*so the game proves nothing/,
        );
      });
    });
  },
);
