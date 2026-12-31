import { describe, it, expect } from "vitest";

import { BALL_RADIUS_M, ballMass } from "../physics/constants";
import { MISSIONS, Missions } from "../game/missions";
import { BestRank, Ranks } from "../game/ranks";
import { TABLE_SPEC } from "../table/spec";
import {
  CUE_KINDS,
  CUE_QUEUE_CAPACITY,
  CueFeedback,
  CueQueue,
  FANFARE_QUIET_STEPS,
  fanfareRings,
  KICK_FLASH_FLOOR,
  KICK_REF_SPEED,
  LIT_SPIN_CUE_ID,
  impulseStrength,
  type FlashSink,
} from "./cue-queue";

/**
 * Contract cases for the cue ring and the rules-to-cue adapter (plan 05-07,
 * T-05-01): the ring is a fixed FIFO of preallocated records that never grows,
 * every strength is clamped, and CueFeedback maps registered hits to cues and
 * floored flashes. D-03: there is no wall or chute cue kind.
 */

const M = ballMass(BALL_RADIUS_M);
/** The impulse that saturates impulseStrength for the game ball. */
const FULL = M * KICK_REF_SPEED;

class SpyFlash implements FlashSink {
  readonly records: [number, number][] = [];
  record(elementId: number, strength: number): void {
    this.records.push([elementId, strength]);
  }
}

describe("CueQueue ring (T-05-01)", () => {
  it("push, size and at are first-in first-out", () => {
    const q = new CueQueue();
    expect(q.size).toBe(0);
    expect(q.push("bumper", 200, 0.1)).toBe(true);
    expect(q.push("slingshot", 300, 0.2)).toBe(true);
    expect(q.push("drain", 600, 0.3)).toBe(true);
    expect(q.size).toBe(3);
    expect(q.at(0)).toEqual({ kind: "bumper", elementId: 200, strength: 0.1 });
    expect(q.at(1)).toEqual({ kind: "slingshot", elementId: 300, strength: 0.2 });
    expect(q.at(2)).toEqual({ kind: "drain", elementId: 600, strength: 0.3 });
    expect(q.at(3)).toBeUndefined();
    expect(q.at(-1)).toBeUndefined();
  });

  it("the 65th push into a default queue returns false, counts a drop and keeps size at 64", () => {
    const q = new CueQueue();
    expect(CUE_QUEUE_CAPACITY).toBe(64);
    for (let i = 0; i < CUE_QUEUE_CAPACITY; i++) expect(q.push("bumper", i, 1)).toBe(true);
    expect(q.dropped).toBe(0);
    expect(q.push("bumper", 64, 1)).toBe(false);
    expect(q.dropped).toBe(1);
    expect(q.size).toBe(64);
    expect(q.at(64)).toBeUndefined();
    // Drop-newest: the oldest 64 are intact.
    expect(q.at(0)?.elementId).toBe(0);
    expect(q.at(63)?.elementId).toBe(63);
  });

  it("clear() resets size but not dropped", () => {
    const q = new CueQueue();
    for (let i = 0; i <= CUE_QUEUE_CAPACITY; i++) q.push("bumper", i, 1);
    expect(q.dropped).toBe(1);
    q.clear();
    expect(q.size).toBe(0);
    expect(q.at(0)).toBeUndefined();
    expect(q.dropped).toBe(1);
  });

  it("records are reused across push/clear cycles (no allocation per push)", () => {
    const q = new CueQueue();
    for (let i = 0; i < CUE_QUEUE_CAPACITY; i++) q.push("bumper", i, 1);
    const first: unknown[] = [];
    for (let i = 0; i < CUE_QUEUE_CAPACITY; i++) first.push(q.at(i));
    for (let cycle = 0; cycle < 3; cycle++) {
      q.clear();
      for (let i = 0; i < CUE_QUEUE_CAPACITY; i++) q.push("lane", 500 + i, 0.5);
      for (let i = 0; i < CUE_QUEUE_CAPACITY; i++) expect(q.at(i)).toBe(first[i]);
    }
    q.clear();
    q.push("tilt", 0, 1);
    expect(q.at(0)).toBe(first[0]);
    expect(q.at(0)?.kind).toBe("tilt");
  });

  it("every stored strength is clamped to [0, 1], NaN as 0", () => {
    const q = new CueQueue();
    q.push("bumper", 1, Number.NaN);
    q.push("bumper", 2, -1);
    q.push("bumper", 3, 2);
    q.push("bumper", 4, 0.4);
    expect(q.at(0)?.strength).toBe(0);
    expect(q.at(1)?.strength).toBe(0);
    expect(q.at(2)?.strength).toBe(1);
    expect(q.at(3)?.strength).toBe(0.4);
  });
});

describe("CueQueue.withdraw (10-07, 10 D-22)", () => {
  const kinds = (q: CueQueue): string[] =>
    Array.from({ length: q.size }, (_, i) => `${q.at(i)?.kind} ${q.at(i)?.elementId}`);

  it("takes the newest cue of a kind back and leaves all others in their order", () => {
    const q = new CueQueue();
    q.push("orbit", 740, 1);
    q.push("spin", 730, 0.5);
    q.push("orbit", 741, 1);
    q.push("target", 720, 0.4);
    expect(q.withdraw("orbit")).toBe(true);
    expect(kinds(q)).toEqual(["orbit 740", "spin 730", "target 720"]);
    expect(q.at(2)?.strength).toBe(0.4);
    expect(q.withdraw("sweep")).toBe(false);
    expect(q.size).toBe(3);
    // It was no cue lost to a full ring.
    expect(q.dropped).toBe(0);
  });

  it("works on a full ring and keeps its records, so nothing is allocated", () => {
    const q = new CueQueue(3);
    q.push("orbit", 1, 1);
    q.push("bumper", 2, 1);
    q.push("bumper", 3, 1);
    const before = new Set([q.at(0), q.at(1), q.at(2)]);
    expect(q.withdraw("orbit")).toBe(true);
    expect(q.push("lane", 4, 1)).toBe(true);
    expect(q.push("lane", 5, 1)).toBe(false);
    expect(kinds(q)).toEqual(["bumper 2", "bumper 3", "lane 4"]);
    expect(new Set([q.at(0), q.at(1), q.at(2)])).toEqual(before);
    for (const record of [q.at(0), q.at(1), q.at(2)]) expect(before.has(record)).toBe(true);
  });
});

describe("the quiet time around a fanfare (10-07, 10 D-22, 10-UI-SPEC acceptance 20)", () => {
  /** Real missions with one completed on this step. `later(n)` lets n steps pass. */
  function completed() {
    const missions = new Missions({ award: () => {} }, new Ranks(new BestRank(null)));
    missions.onGameStart();
    const before = fanfareRings(missions);
    missions.onSwitch("saucer");
    const mission = MISSIONS[missions.getMission()];
    for (let i = 0; i < (mission?.goal ?? 0); i++) missions.onSwitch(mission?.counts ?? "bumper");
    expect(missions.getCompletionCount()).toBe(1);
    const later = (n: number): void => {
      for (let i = 0; i < n; i++) missions.tick(false);
    };
    return { missions, before, later };
  }

  it("lasts from the step of the completion to 160 steps after it, and there is none before", () => {
    const { missions, before, later } = completed();
    expect(FANFARE_QUIET_STEPS).toBe(160);
    expect(before).toBe(false);
    expect(fanfareRings(missions)).toBe(true);
    later(160);
    expect(fanfareRings(missions)).toBe(true);
    later(1);
    expect(fanfareRings(missions)).toBe(false);
    expect(fanfareRings(null)).toBe(false);
  });

  it("a paid orbit keeps its glint and has no hum in that time, and has both again on step 161", () => {
    const { missions, later } = completed();
    const q = new CueQueue();
    const glints: number[] = [];
    const fb = new CueFeedback(q, null, {
      onKick: () => {},
      onSensor: () => {},
      onOrbit: (id) => glints.push(id),
      onTarget: () => {},
    });
    // Control: not attached, the hum sounds beside the fanfare.
    fb.onOrbit(740);
    expect([q.at(0)?.kind, q.size]).toEqual(["orbit", 1]);
    q.clear();

    fb.attachMissions(missions);
    fb.onOrbit(741);
    later(160);
    fb.onOrbit(740);
    expect(q.size).toBe(0);
    later(1);
    fb.onOrbit(741);
    expect(q.size).toBe(1);
    expect(q.at(0)).toEqual({ kind: "orbit", elementId: 741, strength: 1 });
    expect(glints).toEqual([740, 741, 740, 741]);
  });

  it("every hit is still heard during a fanfare", () => {
    const { missions } = completed();
    const q = new CueQueue();
    const fb = new CueFeedback(q);
    fb.attachMissions(missions);
    fb.onKick("bumper", 200, FULL, 0, 0);
    fb.onSensor("rollover", 402, true);
    fb.onSpin(730, 5, false);
    fb.onTarget(720, FULL, 0, 0);
    expect([0, 1, 2, 3].map((i) => q.at(i)?.kind)).toEqual(["bumper", "bank", "spin", "target"]);
  });

  it("the missions are attached once, and so is the multiball", () => {
    const { missions } = completed();
    const fb = new CueFeedback(new CueQueue());
    fb.attachMissions(missions);
    expect(() => fb.attachMissions(missions)).toThrow(/already/);
    fb.attachMultiball({ getJackpotAge: () => -1 });
    expect(() => fb.attachMultiball({ getJackpotAge: () => -1 })).toThrow(/already/);
  });

  it("a jackpot has the same quiet time, whatever the missions say (11-15)", () => {
    const { missions, later } = completed();
    later(161);
    for (const [age, rings] of [
      [-1, false],
      [0, true],
      [160, true],
      [161, false],
    ] as const) {
      const jackpot = { getJackpotAge: () => age };
      expect(fanfareRings(null, jackpot), `age ${age}, no missions`).toBe(rings);
      expect(fanfareRings(missions, jackpot), `age ${age}, long after a mission`).toBe(rings);
      const q = new CueQueue();
      const fb = new CueFeedback(q);
      fb.attachMultiball(jackpot);
      fb.onOrbit(740);
      expect(q.size, `age ${age}`).toBe(rings ? 0 : 1);
    }
    // A mission that rings goes on ringing beside a jackpot that does not.
    expect(fanfareRings(completed().missions, { getJackpotAge: () => 161 })).toBe(true);
  });
});

describe("impulseStrength", () => {
  it("0 maps to 0", () => {
    expect(impulseStrength(0, M)).toBe(0);
  });
  it("m * KICK_REF_SPEED saturates at 1", () => {
    expect(impulseStrength(FULL, M)).toBe(1);
  });
  it("half of the saturating impulse maps to 0.5", () => {
    expect(impulseStrength(FULL / 2, M)).toBeCloseTo(0.5, 12);
  });
  it("negative and NaN map to 0", () => {
    expect(impulseStrength(-FULL, M)).toBe(0);
    expect(impulseStrength(Number.NaN, M)).toBe(0);
  });
  it("a value past saturation maps to 1", () => {
    expect(impulseStrength(FULL * 3, M)).toBe(1);
  });
});

describe("CueFeedback (AUD-01/RND-03)", () => {
  it("onKick pushes the kind, id and impulseStrength and flashes at that strength above the floor", () => {
    const q = new CueQueue();
    const flash = new SpyFlash();
    const fb = new CueFeedback(q, flash);
    fb.onKick("bumper", 202, FULL * 0.8, 0, 0);
    expect(q.size).toBe(1);
    expect(q.at(0)?.kind).toBe("bumper");
    expect(q.at(0)?.elementId).toBe(202);
    expect(q.at(0)?.strength).toBeCloseTo(0.8, 12);
    expect(flash.records).toHaveLength(1);
    expect(flash.records[0]?.[0]).toBe(202);
    expect(flash.records[0]?.[1]).toBeCloseTo(0.8, 12);
  });

  it("a weak kick flashes at exactly KICK_FLASH_FLOOR while its cue keeps the true strength", () => {
    const q = new CueQueue();
    const flash = new SpyFlash();
    const fb = new CueFeedback(q, flash);
    fb.onKick("slingshot", 300, FULL * 0.1, 0, 0);
    expect(q.at(0)?.kind).toBe("slingshot");
    expect(q.at(0)?.strength).toBeCloseTo(0.1, 12);
    expect(flash.records).toEqual([[300, KICK_FLASH_FLOOR]]);
  });

  it("onSensor pushes its kind for a plain pass and bank for the bank pass", () => {
    const q = new CueQueue();
    const fb = new CueFeedback(q, new SpyFlash());
    fb.onSensor("lane", 500, false);
    fb.onSensor("rollover", 400, false);
    fb.onSensor("rollover", 401, true);
    expect([q.at(0)?.kind, q.at(1)?.kind, q.at(2)?.kind]).toEqual(["lane", "rollover", "bank"]);
    expect(q.at(2)?.elementId).toBe(401);
  });

  it("with no flash sink nothing throws and cues are still pushed", () => {
    const q = new CueQueue();
    const fb = new CueFeedback(q);
    expect(() => {
      fb.onKick("bumper", 200, FULL, 0, 0);
      fb.onSensor("rollover", 402, true);
    }).not.toThrow();
    expect(q.size).toBe(2);
  });

  it("onSpin pushes one spin cue whose strength is the share of the fastest rate, and no flash (09 D-24, D-25)", () => {
    const q = new CueQueue();
    const flash = new SpyFlash();
    const fb = new CueFeedback(q, flash);
    fb.onSpin(730, 17.55, false);
    fb.onSpin(730, 17.55 / 2, true);
    expect(q.size).toBe(2);
    expect(q.at(0)?.kind).toBe("spin");
    expect(q.at(0)?.elementId).toBe(730);
    expect(q.at(0)?.strength).toBeCloseTo(1, 12);
    // A lit turn has an id of its own, which the recipe turns into a higher tick.
    expect(q.at(1)?.kind).toBe("spin");
    expect(q.at(1)?.elementId).toBe(LIT_SPIN_CUE_ID);
    expect(q.at(1)?.strength).toBeCloseTo(0.5, 12);
    expect(flash.records).toEqual([]);
  });

  it("onOrbit pushes one full orbit cue, tells the effects once, and flashes nothing (09-10, D-24, D-25)", () => {
    const q = new CueQueue();
    const flash = new SpyFlash();
    const told: string[] = [];
    const fb = new CueFeedback(q, flash, {
      onKick: () => told.push("kick"),
      onSensor: () => told.push("sensor"),
      onOrbit: (id) => told.push(`orbit ${id}`),
      onTarget: () => told.push("target"),
    });
    fb.onOrbit(741);
    expect(q.size).toBe(1);
    expect(q.at(0)).toEqual({ kind: "orbit", elementId: 741, strength: 1 });
    expect(told).toEqual(["orbit 741"]);
    expect(flash.records).toEqual([]);
    expect(() => new CueFeedback(q).onOrbit(740)).not.toThrow();
  });

  it("onTarget pushes one target cue as strong as the hit, one flash and one call to the effects (09-14, D-24)", () => {
    const q = new CueQueue();
    const flash = new SpyFlash();
    const told: (readonly unknown[])[] = [];
    const fx = {
      onKick: () => void told.push(["kick"]),
      onSensor: () => void told.push(["sensor"]),
      onOrbit: () => void told.push(["orbit"]),
      onTarget: (...args: readonly unknown[]) => void told.push(args),
    };
    const fb = new CueFeedback(q, flash, fx);
    fb.onTarget(721, FULL / 2, 0.07, 2.5);
    expect(q.size).toBe(1);
    expect(q.at(0)).toEqual({ kind: "target", elementId: 721, strength: 0.5 });
    expect(flash.records).toEqual([[721, 0.5]]);
    expect(told).toEqual([[721, 0.5, 0.07, 2.5]]);
    // The softest hit that drops a target is still seen, and heard as soft as it was.
    fb.onTarget(720, FULL * 0.1, 0.07, 2.2);
    expect(q.at(1)?.strength).toBeCloseTo(0.1, 12);
    expect(flash.records[1]).toEqual([720, KICK_FLASH_FLOOR]);
    expect(() => new CueFeedback(q).onTarget(722, FULL, 0, 0)).not.toThrow();
  });

  it("the id of a lit turn is 731, and no table element has it", () => {
    expect(LIT_SPIN_CUE_ID).toBe(731);
    expect(TABLE_SPEC.map((el) => el.id)).not.toContain(LIT_SPIN_CUE_ID);
  });

  it("CUE_KINDS holds 43 distinct kinds, those of First Light last, and none is wall or chute (D-03)", () => {
    expect(CUE_KINDS).toHaveLength(43);
    expect(new Set(CUE_KINDS).size).toBe(43);
    expect(CUE_KINDS.slice(28)).toEqual([
      "missionStart",
      "missionTick",
      "missionDone",
      "rankUp",
      "missionFail",
      "lockLit",
      "ballLocked",
      "doubleDawn",
      "jackpot",
      "jackpotUp",
      "jackpotLit",
      "multiballEnd",
      "ballClack",
      "firstLight",
      "firstLightEnd",
    ]);
    const kinds: readonly string[] = CUE_KINDS;
    expect(kinds).not.toContain("wall");
    expect(kinds).not.toContain("chute");
  });
});
