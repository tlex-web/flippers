import { describe, expect, it, vi } from "vitest";

import type { RuleHooks, RulesGate } from "../game/reactive-elements";
import { TableTargets } from "../game/table-targets";
import { TABLE_SPEC, V11_TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { playBall, runDrainBot, type BotBallSetup } from "./drain-bot";
import { approvedPlus } from "./table-variants";

/**
 * The drain bot can be replayed: a ball is given by its seed alone. How the bot
 * does on the shipped table is measured in the two `drain-bot-*.gate.test.ts`.
 */

const play = (seed: number) => playBall({ table: TABLE_SPEC, seed, noise: 4, miss: 0.1 });
const played = new Map<number, ReturnType<typeof play>>();
/** Ball `seed`, played once for all tests, so that no test plays more than it has to (09-13). */
function ballOf(seed: number): ReturnType<typeof play> {
  let ball = played.get(seed);
  if (!ball) played.set(seed, (ball = play(seed)));
  return ball;
}

describe("the drain bot", () => {
  // Short balls: ball 1001 lasts 40 s and once took longer than the 5 s limit in a full run
  // (09-18). It is played in `drain-bot-a.gate.test.ts`.
  it.each([1000, 1084, 1060, 1061, 1062])("plays ball %i to its end", (seed) => {
    expect(ballOf(seed).end).toBe("drained");
  });

  it("plays the same ball for the same seed, to the last bit", () => {
    expect(play(1000)).toStrictEqual(ballOf(1000));
  });

  it("plays different balls for different seeds", () => {
    const [a, b] = [ballOf(1000), ballOf(1084)];
    expect(a.seconds).not.toBe(b.seconds);
    expect(a.at).not.toEqual(b.at);
  });

  it("plays the seeds from firstSeed on, one after the other", () => {
    // Three seeds whose balls drain within 16 s of play altogether at every ball
    // size. Ball 1002 lasts 59 s at 0.12 m, and playing it twice took longer than the
    // 5 s limit when the whole suite ran (08-10).
    const row = runDrainBot({ table: TABLE_SPEC, firstSeed: 1060, balls: 3 });
    const alone = [ballOf(1060), ballOf(1061), ballOf(1062)];
    const total = (of: (b: (typeof alone)[number]) => number) =>
      alone.reduce((sum, b) => sum + of(b), 0);
    expect(row.balls).toBe(3);
    expect(row.mean).toBeCloseTo(total((b) => b.seconds) / 3, 9);
    expect(row.flips).toBeGreaterThan(0);
    expect(row.flips).toBe(total((b) => b.flips));
    expect(row.batHits).toBe(total((b) => b.batHits));
  });

  describe("the same 20 balls with the spinner and the orbit lines, their rules on or off (SPIN-01, D-07)", () => {
    const live: RulesGate = { isLive: () => true, award: () => undefined };
    const table = approvedPlus(["spinner", "orbit"]);
    let spins = 0;
    let orbits = 0;
    let switches = 0;
    const rules: BotBallSetup["rules"] = (world, router) => {
      const hooks: RuleHooks = {
        onSwitch: () => undefined,
        trySave: () => false,
        onHold: () => undefined,
        onRelease: () => undefined,
      };
      const targets = new TableTargets(world, router, live, hooks, {
        onSpin: () => void spins++,
        onOrbit: () => void orbits++,
      });
      return {
        service: () => targets.service(),
        onSwitch: (kind, elementId, ballId) => {
          switches++;
          targets.onSwitch(kind, elementId, ballId);
        },
      };
    };
    const compared = new Set<number>();
    /** Play ball `seed` three times and compare, once for all tests. */
    const compare = (seed: number): void => {
      if (compared.has(seed)) return;
      const ball = { seed, noise: 4, miss: 0.1 };
      const approved = playBall({ table: V11_TABLE_SPEC, ...ball });
      expect(playBall({ table, ...ball }), `seed ${seed}, lines`).toStrictEqual(approved);
      expect(playBall({ table, ...ball, rules }), `seed ${seed}, rules`).toStrictEqual(approved);
      compared.add(seed);
    };
    const seeds = Array.from({ length: 20 }, (_, i) => 1000 + i);

    it.each([0, 4, 8, 12, 16].map((n) => seeds.slice(n, n + 4)))(
      "balls %i, %i, %i and %i are the same",
      (...four) => four.forEach(compare),
      60_000,
    );

    it("the rules really ran, and balls really crossed the lines", () => {
      seeds.forEach(compare);
      expect(compared.size).toBe(20);
      console.info(`[drain-bot] 20 balls: ${spins} spins, ${orbits} orbits, ${switches} switches`);
      expect(spins).toBeGreaterThan(0);
      expect(orbits).toBeGreaterThan(0);
      expect(switches).toBeGreaterThan(0);
    }, 60_000);
  });

  it("fails when no ball was played", () => {
    const { balls } = runDrainBot({ table: TABLE_SPEC, firstSeed: 1000, balls: 0 });
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      expect(() => reportActivity("drain-bot/empty", { balls }, ["balls"])).toThrow(/"balls" is 0/);
    } finally {
      log.mockRestore();
    }
  });
});
