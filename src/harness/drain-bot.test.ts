import { describe, expect, it, vi } from "vitest";

import type { RulesGate } from "../game/reactive-elements";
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

describe("the drain bot", () => {
  it("plays the same ball for the same seed, to the last bit", () => {
    expect(play(1000)).toStrictEqual(play(1000));
  });

  it("plays different balls for different seeds", () => {
    const [a, b] = [play(1000), play(1001)];
    expect(a.seconds).not.toBe(b.seconds);
    expect(a.at).not.toEqual(b.at);
  });

  it("plays the seeds from firstSeed on, one after the other", () => {
    // Three seeds whose balls drain within 16 s of play altogether at every ball
    // size. Ball 1002 lasts 59 s at 0.12 m, and playing it twice took longer than the
    // 5 s limit when the whole suite ran (08-10).
    const row = runDrainBot({ table: TABLE_SPEC, firstSeed: 1060, balls: 3 });
    const alone = [play(1060), play(1061), play(1062)];
    const total = (of: (b: (typeof alone)[number]) => number) =>
      alone.reduce((sum, b) => sum + of(b), 0);
    expect(row.balls).toBe(3);
    expect(row.mean).toBeCloseTo(total((b) => b.seconds) / 3, 9);
    expect(row.flips).toBeGreaterThan(0);
    expect(row.flips).toBe(total((b) => b.flips));
    expect(row.batHits).toBe(total((b) => b.batHits));
  });

  it("plays the same 20 balls with the spinner and the orbit lines, their rules on or off (SPIN-01, D-07)", () => {
    const live: RulesGate = { isLive: () => true, award: () => undefined };
    const table = approvedPlus(["spinner", "orbit"]);
    let spins = 0;
    let orbits = 0;
    let switches = 0;
    const rules: BotBallSetup["rules"] = (world, router) => {
      const hooks = { onSwitch: () => undefined, trySave: () => false };
      const targets = new TableTargets(world, router, live, hooks, {
        onSpin: () => void spins++,
        onOrbit: () => void orbits++,
      });
      return {
        service: () => targets.service(),
        onSwitch: (kind) => {
          switches++;
          targets.onSwitch(kind);
        },
      };
    };
    for (let seed = 1000; seed < 1020; seed++) {
      const ball = { seed, noise: 4, miss: 0.1 };
      const approved = playBall({ table: V11_TABLE_SPEC, ...ball });
      expect(playBall({ table, ...ball }), `seed ${seed}, lines`).toStrictEqual(approved);
      expect(playBall({ table, ...ball, rules }), `seed ${seed}, rules`).toStrictEqual(approved);
    }
    // Not empty: the rules really ran, and balls really crossed the lines.
    console.info(`[drain-bot] 20 balls: ${spins} spins, ${orbits} orbits, ${switches} switches`);
    expect(spins).toBeGreaterThan(0);
    expect(orbits).toBeGreaterThan(0);
    expect(switches).toBeGreaterThan(0);
  }, 60_000);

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
