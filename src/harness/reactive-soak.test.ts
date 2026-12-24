import { describe, it, expect, vi } from "vitest";

import { BANK_CLEARANCE_M } from "../game/tuning";
import { FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import { OPEN_FIELD_REGION, RESERVED_SPACE, TABLE_SPEC, TARGET_DEPTH_M } from "../table/spec";
import { reportActivity } from "./activity";
import { ReactiveSoakWorld, sumKicks } from "./reactive-world";
import type { KickCounts } from "./reactive-world";
import { runSoak, soakCounts } from "./soak";
import type { SoakConfig, SoakFailure } from "./soak";

// Heavy simulation suite: the 5 s default timeout is too tight under load, so
// this file alone gets 30 s (05-REVIEW IN-07; the fast suites keep the default).
vi.setConfig({ testTimeout: 30_000 });

/**
 * The swept-containment soak on the real table with the Phase-4 rules LIVE
 * (every bumper and slingshot contact kicks). Fast, bounded counterparts of
 * the rules-live gate (`reactive-table-soak.gate.test.ts`, `npm run soak`);
 * these run in the default `npm test`:
 *
 *   1. Bounded green: with CCD on, kicks never let the ball escape a wall,
 *      enter a bumper or pass through a bat, and the run is non-vacuous
 *      (kicks > 0, and post kicks > 0 from the always-armed ball save, D-10).
 *   2. CCD-off RED control: the same rules-wrapped world, save armed, goes red
 *      on a real-table wall, so a green rules-live gate can fail.
 *   3. Deterministic replay of that failure from its logged seed, save armed.
 *   4. Launches at the drop bank (09-13, D-29): targets fall and rise, and the ball never
 *      passes a wall that stands.
 *   5. Control: the same launches judged by the walls the world began with report an
 *      escape that is none, where a fallen target stood.
 *   6. A target that rises right behind a fast ball is no escape.
 *   7. Launches at the saucer (09-17): it catches and sends off, and nothing escapes.
 *
 * The rules join the soak only through `SoakConfig.makeWorld`; soak.ts knows
 * nothing about them.
 */

/** A `makeWorld` that keeps every world it builds so a run's kicks can be summed. */
function tallyingFactory(prepare: (world: ReactiveSoakWorld) => void = () => undefined): {
  readonly makeWorld: (options: { readonly bullet: boolean }) => ReactiveSoakWorld;
  kicks(): KickCounts;
  /** Steps in which a ball was where a standing target would be in its way. */
  behindBank(): number;
} {
  const worlds: ReactiveSoakWorld[] = [];
  return {
    makeWorld: (options) => {
      const world = new ReactiveSoakWorld(options);
      prepare(world);
      worlds.push(world);
      return world;
    },
    kicks: () => sumKicks(worlds),
    behindBank: () => worlds.reduce((sum, world) => sum + world.stepsBehindBank, 0),
  };
}

/** CCD-off control: max-velocity launches at the shortest solid segment. */
const NEGATIVE_CONTROL: Omit<SoakConfig, "makeWorld"> = {
  originRegion: OPEN_FIELD_REGION,
  seed: 0xdead,
  durationSeconds: 4,
  maxLaunchSpeed: 80,
  cases: 4,
  bullet: false,
  forceMode: "thin-wall",
  stopOnFirstFailure: false,
};

function firstBoundaryFailure(failures: readonly SoakFailure[]): SoakFailure {
  const f = failures.find((x) => x.kind === "boundary");
  if (!f) throw new Error("expected at least one boundary failure record");
  return f;
}

describe("reactive soak — swept containment on TABLE_SPEC with every kick live", () => {
  it("(1) bounded green: with CCD on, kicks never break containment and do fire", () => {
    const tally = tallyingFactory();
    const result = runSoak({
      originRegion: OPEN_FIELD_REGION,
      makeWorld: tally.makeWorld,
      seed: 0x0404,
      durationSeconds: 4,
      maxLaunchSpeed: 60,
      cases: 8,
      bullet: true,
    });

    expect(result.bullet).toBe(true);
    expect(result.failures).toEqual([]);
    expect(result.passed).toBe(true);
    expect(result.casesRun).toBe(8);
    const kicks = tally.kicks();
    expect(kicks.kicks).toBeGreaterThan(0);
    // The always-armed ball save kicked off the center post too (D-10).
    expect(kicks.postKicks).toBeGreaterThan(0);
    reportActivity(
      "reactive-soak/green",
      { ...soakCounts(result), ...kicks },
      [
        "flips",
        "wall",
        "flipper",
        "bumper",
        "slingshot",
        "kicks",
        "bumperKicks",
        "slingKicks",
        "postKicks",
      ],
      result.setup,
    );
  });

  it("(2) CCD-off RED control: the rules-wrapped world tunnels a real-table wall", () => {
    const tally = tallyingFactory();
    const result = runSoak({ ...NEGATIVE_CONTROL, makeWorld: tally.makeWorld });

    expect(result.bullet).toBe(false);
    expect(result.passed).toBe(false);

    const failure = firstBoundaryFailure(result.failures);
    expect(failure.kind).toBe("boundary");
    expect(typeof failure.seed).toBe("number");
    expect(Number.isFinite(failure.seed)).toBe(true);
    const wallEscapes = result.failures.filter((f) => f.kind === "boundary").length;
    reportActivity("reactive-soak/ccd-off", { failures: wallEscapes }, ["failures"], result.setup);
  });

  it("(3) deterministic replay: the logged seed reproduces the identical failure", () => {
    const original = firstBoundaryFailure(
      runSoak({ ...NEGATIVE_CONTROL, makeWorld: tallyingFactory().makeWorld }).failures,
    );
    const replayed = runSoak({
      ...NEGATIVE_CONTROL,
      makeWorld: tallyingFactory().makeWorld,
      seeds: [original.seed],
    });

    expect(replayed.passed).toBe(false);
    const again = replayed.failures[0];
    if (!again) throw new Error("replay produced no failure");
    expect(again.seed).toBe(original.seed);
    expect(again.kind).toBe(original.kind);
    expect(again.step).toBe(original.step);
    expect(again.ballState).toEqual(original.ballState);
    reportActivity(
      "reactive-soak/ccd-off-replay",
      { failures: replayed.failures.length },
      ["failures"],
      replayed.setup,
    );
  });
});

describe("reactive soak: the saucer (09-16, SCOOP-01)", () => {
  /** Drop a ball over the cup. Returns whether it stood still there on some step end. */
  function stops(saucer?: boolean): boolean {
    const world = new ReactiveSoakWorld({ bullet: true, ...(saucer !== undefined && { saucer }) });
    world.addBall({ ...RESERVED_SPACE.saucer.center, vy: 2 });
    for (let i = 0; i < 60; i++) {
      world.step(FIXED_DT);
      const b = world.getBalls()[0];
      if (b?.vx === 0 && b.vy === 0) return true;
    }
    return false;
  }

  it("is left out of the soaks unless a run asks for it", () => {
    expect([stops(), stops(false), stops(true)]).toEqual([false, false, true]);
  });

  it("(7) catches and sends off fast balls, and none escapes (09-17, T-09-27)", () => {
    const worlds: ReactiveSoakWorld[] = [];
    const result = runSoak({
      originRegion: OPEN_FIELD_REGION,
      makeWorld: ({ bullet }) => {
        const world = new ReactiveSoakWorld({ bullet, saucer: true });
        worlds.push(world);
        return world;
      },
      seed: 0x0917,
      durationSeconds: 5,
      maxLaunchSpeed: 60,
      cases: 10,
      bullet: true,
      driveBothBats: true,
      forceMode: "thin-wall",
      aimTarget: RESERVED_SPACE.saucer.center,
    });
    expect(result.failures).toEqual([]);
    expect(result.casesRun).toBe(10);
    const catches = worlds.reduce((sum, w) => sum + w.catches, 0);
    const ejects = worlds.reduce((sum, w) => sum + w.ejects, 0);
    reportActivity(
      "reactive-soak/saucer",
      { ...soakCounts(result), catches, ejects },
      ["flips", "wall", "catches", "ejects"],
      result.setup,
    );
    // A ball that is still in the cup at the end of its case is the only one not sent off.
    for (const w of worlds) expect(w.catches - w.ejects).toBeLessThanOrEqual(1);
  });
});

/** Where the bank stands (m), and the middle of its fronts. */
const BANK = RESERVED_SPACE.dropBank;
const BANK_AIM = { x: TARGET_DEPTH_M, y: (BANK.minY + BANK.maxY) / 2 };

describe("reactive soak: targets that fall and rise (09-13, TARG-01, TARG-02, D-29)", () => {
  /**
   * Launches at the bank after which the ball comes back to the place of a fallen target.
   * That is rare: these are 8 of the 21 such cases among 2,000, found with seed 105. With
   * the walls that stand none of the 2,000 is an escape, with 831 drops and 757 rises.
   */
  const AT_THE_BANK: Omit<SoakConfig, "makeWorld"> = {
    originRegion: OPEN_FIELD_REGION,
    seed: 105,
    seeds: [
      3935375458, 435028450, 1163910171, 1087313256, 4206127826, 1685022117, 1462812718, 1018867538,
    ],
    durationSeconds: 1,
    maxLaunchSpeed: 65,
    cases: 8,
    bullet: true,
    driveBothBats: true,
    forceMode: "thin-wall",
    aimTarget: { x: 0.05, y: 2.5 },
  };

  it("(4) targets fall and rise during the run, and the ball never passes a wall that stands", () => {
    const tally = tallyingFactory();
    const result = runSoak({ ...AT_THE_BANK, makeWorld: tally.makeWorld });
    expect(result.failures).toEqual([]);
    expect(result.casesRun).toBe(8);
    reportActivity(
      "reactive-soak/bank",
      { ...soakCounts(result), ...tally.kicks(), behindBank: tally.behindBank() },
      ["target", "targetDrops", "bankRaises", "behindBank"],
      result.setup,
    );
  });

  it("(5) control: with the walls the world began with, the same launches report an escape that is none", () => {
    const tally = tallyingFactory((world) => {
      const walls = [...world.getBoundarySegments()];
      world.getBoundarySegments = () => walls;
    });
    const { failures, setup } = runSoak({ ...AT_THE_BANK, makeWorld: tally.makeWorld });
    const places = failures.map(({ ballState: b }) => `(${b.x.toFixed(3)}, ${b.y.toFixed(3)})`);
    console.info(`[reactive-soak] escapes that are none, at ${places.join(", ")}`);
    reportActivity(
      "reactive-soak/frozen-walls",
      { failures: failures.length },
      ["failures"],
      setup,
    );
    for (const { kind, ballState } of failures) {
      expect(kind).toBe("boundary");
      expect(ballState.y).toBeGreaterThan(BANK.minY - ballState.radius);
      expect(ballState.y).toBeLessThan(BANK.maxY + ballState.radius);
    }
    expect(Math.min(...failures.map((f) => f.ballState.x))).toBeLessThan(0.1);
  });

  it("(6) a target that rises right behind a fast ball is no escape", () => {
    const ids = TABLE_SPEC.filter((el) => el.kind === "target").map((el) => el.id);
    let rises = 0;
    /**
     * All targets are down until a ball leaves their place within one step. They rise at the
     * end of that step, which the rule allows: the ball is far enough away by then.
     */
    class RisingBehind extends PlanckWorld {
      private down = true;

      constructor(bullet: boolean) {
        super({ table: TABLE_SPEC, bullet });
        for (const id of ids) this.setElementEnabled(id, false);
      }

      override step(dtSeconds: number): void {
        const ball = this.getBalls()[0];
        const from = ball?.x ?? Infinity;
        super.step(dtSeconds);
        if (!this.down || !ball || from >= 0.14) return;
        if (ball.y < BANK.minY || ball.y > BANK.maxY) return;
        if (ball.x <= TARGET_DEPTH_M + ball.radius + BANK_CLEARANCE_M) return;
        this.down = false;
        rises++;
        for (const id of ids) this.setElementEnabled(id, true);
      }
    }
    const result = runSoak({
      originRegion: OPEN_FIELD_REGION,
      makeWorld: ({ bullet }) => new RisingBehind(bullet),
      seed: 0xba9c,
      durationSeconds: 0.5,
      maxLaunchSpeed: 60,
      cases: 60,
      forceMode: "thin-wall",
      aimTarget: BANK_AIM,
    });
    reportActivity("reactive-soak/rise-behind", { rises }, ["rises"], result.setup);
    expect(result.failures).toEqual([]);
  });
});
