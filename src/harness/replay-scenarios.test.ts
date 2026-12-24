import { afterEach, describe, expect, it, vi } from "vitest";

import { GameSession } from "../game/game-session";
import { TableTargets } from "../game/table-targets";
import { BALL_RADIUS_M } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import { V11_TABLE_SPEC } from "../table/spec";
import { V11_META } from "./replay-record";
import { REPLAY_SCENARIOS, TARGET_SCENARIOS } from "./replay-scenarios";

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
});

/** The one scenario without a world: it hands its ball straight to the rules. */
const NO_WORLD = "sling-threshold";

/** The scenarios in the proof box, which ignore the table. */
const PROOF_BOX_ONLY: readonly string[] = ["proof-box-loop", "proof-box-flippers"];

/** The scenarios that play a whole game, so the only ones with the rules of the new targets. */
const WHOLE_GAME: readonly string[] = ["game", "nudge", "ball-search"];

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

    it.each(TARGET_SCENARIOS)("$name throws on a table without the new parts", (scenario) => {
      expect(() => scenario.run(1000 / 60, V11_TABLE_SPEC)).toThrow(
        /no drops, clears, raises, .*catches, ejects, .*so the game proves nothing/,
      );
    });
  },
);
