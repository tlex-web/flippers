import { describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M } from "../physics/constants";
import type { Vec2 } from "../physics/types";
import { CHUTE_X, OPEN_FIELD_REGION, TABLE_SPEC } from "../table/spec";
import { reportActivity } from "./activity";
import { trapSweep } from "./trap-sweep";
import type { TrapSweepResult, TrapSweepSetup } from "./trap-sweep";
import { stateName, TARGET_STATES, withTargetsDown } from "./table-variants";
import { withV1LowerTable } from "./v1-layout";

// 2,400 balls, most of them followed for a few seconds and some for 40 s.
vi.setConfig({ testTimeout: 60_000 });

/**
 * NO TRAPS (08-08, BALL-05): balls dropped on idle bats all over the table must
 * drain. At most 6 of 150 may still be in play after 40 s, for each seed. Any
 * change of the geometry has to pass this again. With targets of the drop bank down one
 * seed over the whole playfield is swept for each of the seven states (09-13, D-29).
 *
 * Teeth: the v1.0 hinge with the same ball must fail for every seed, with the
 * balls lying beside the hinges. Its kicks are off, because a sling can kick a
 * ball free and that makes the control weak at 0.12 m.
 *
 * To look at one ball again, pass the same setup with `only` set to its number.
 */

const SEEDS = [1, 2, 3];
const DROPS = 150;
const SECONDS = 40;
/** Most balls of one sweep that may still be in play. */
const MAX_STUCK = 6;
/**
 * Least balls of one sweep that must drain. Balls that fall back into the chute are
 * no trap, but a sweep in which most of them do has not tested much. Today it is 2
 * at most.
 */
const MIN_DRAINED = 0.9 * DROPS;

/** The playfield down to just above the hinges, without the chute. */
const WHOLE_PLAYFIELD = { minX: 0, maxX: CHUTE_X, minY: 0, maxY: 5.4 };

const at = (p: Vec2): string => `(${p.x.toFixed(3)}, ${p.y.toFixed(3)})`;

function describeStuck(seed: number, { stuck }: TrapSweepResult): string {
  return stuck
    .map((b) => `  seed ${seed} drop ${b.index}, dropped at ${at(b.from)}, lies at ${at(b.at)}`)
    .join("\n");
}

const countsOf = (r: TrapSweepResult) => ({
  drops: r.drops,
  drained: r.drained,
  stuck: r.stuck.length,
  plunger: r.onPlunger.length,
});

describe("the shipped table", () => {
  const cases = [
    { name: "field", region: OPEN_FIELD_REGION },
    { name: "whole", region: WHOLE_PLAYFIELD },
  ].flatMap((area) => SEEDS.map((seed) => ({ ...area, seed, down: [] as readonly number[] })));
  for (const down of TARGET_STATES) {
    if (down.length === 0) continue;
    cases.push({ name: stateName(down), region: WHOLE_PLAYFIELD, seed: 1, down });
  }

  it.each(cases)("$name, seed $seed: at most 6 of 150 balls stay in play", (run) => {
    const { name, region, seed, down } = run;
    const r = trapSweep({
      table: withTargetsDown(down),
      ballRadius: BALL_RADIUS_M,
      seed,
      drops: DROPS,
      seconds: SECONDS,
      region,
    });
    const list = describeStuck(seed, r);
    if (list) console.info(`[trap-sweep] ${name}, stuck balls\n${list}`);
    reportActivity(`trap-sweep/${name}-${seed}`, countsOf(r), ["drops", "drained"], {
      ballRadius: BALL_RADIUS_M,
      seed,
    });
    expect(r.drops).toBe(DROPS);
    expect(r.stuck.length, `stuck balls:\n${list}`).toBeLessThanOrEqual(MAX_STUCK);
    expect(r.drained, `${r.onPlunger.length} fell into the chute`).toBeGreaterThanOrEqual(
      MIN_DRAINED,
    );
  });
});

describe("the v1.0 hinge", () => {
  const control = (seed: number): TrapSweepSetup => ({
    table: withV1LowerTable(TABLE_SPEC),
    ballRadius: BALL_RADIUS_M,
    seed,
    drops: DROPS,
    seconds: SECONDS,
    region: OPEN_FIELD_REGION,
    kicks: false,
  });
  let finished: { seed: number; r: TrapSweepResult }[] | undefined;
  /** The sweep of every seed, run once for both tests. */
  const controlRuns = () =>
    (finished ??= SEEDS.map((seed) => ({ seed, r: trapSweep(control(seed)) })));

  /** Where a small ball lies beside each hinge. The fixture never moves them. */
  const POCKETS: readonly Vec2[] = [
    { x: 0.7, y: 5.32 },
    { x: 2.2, y: 5.32 },
  ];
  const isInPocket = (p: Vec2): boolean =>
    POCKETS.some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= 0.03);

  it("holds more than 6 of 150 balls for every seed, beside the hinges", () => {
    const runs = controlRuns();
    const all = runs.flatMap(({ r }) => r.stuck);
    const total = (count: (r: TrapSweepResult) => number): number =>
      runs.reduce((sum, { r }) => sum + count(r), 0);
    reportActivity(
      "trap-sweep/v1-hinge",
      {
        drops: total((r) => r.drops),
        drained: total((r) => r.drained),
        stuck: all.length,
        plunger: total((r) => r.onPlunger.length),
      },
      ["drops", "drained", "stuck"],
      { ballRadius: BALL_RADIUS_M },
    );
    const list = runs.map(({ seed, r }) => describeStuck(seed, r)).join("\n");
    const perSeed = runs.map(({ r }) => r.stuck.length);
    console.info(`[trap-sweep] v1.0 hinge: ${perSeed.join(", ")} of ${DROPS} stuck`);
    for (const n of perSeed) expect(n, list).toBeGreaterThan(MAX_STUCK);
    const inPocket = all.filter((b) => isInPocket(b.at)).length;
    expect(inPocket / all.length, list).toBeGreaterThanOrEqual(0.9);
  });

  it("lists stuck balls in drop order, and one of them alone ends in the same place", () => {
    for (const { seed, r } of controlRuns()) {
      const numbers = r.stuck.map((b) => b.index);
      expect(numbers).toEqual([...numbers].sort((a, b) => a - b));

      const last = r.stuck[r.stuck.length - 1];
      if (!last) throw new Error(`seed ${seed}: no stuck ball`);
      const alone = trapSweep({ ...control(seed), only: last.index });
      expect(alone.drops).toBe(1);
      const [again] = alone.stuck;
      if (!again) throw new Error(`seed ${seed} drop ${last.index} drained this time`);
      expect(again.index).toBe(last.index);
      expect(Math.hypot(again.at.x - last.at.x, again.at.y - last.at.y)).toBeLessThanOrEqual(1e-9);
    }
  });
});

describe("a sweep that proves nothing", () => {
  it.each([
    ["no ball was dropped", { drops: 0, seconds: SECONDS }, /"drops" is 0/],
    ["no ball drained", { drops: 3, seconds: 0.1 }, /"drained" is 0/],
  ])("fails when %s", (_name, size, message) => {
    const r = trapSweep({
      table: TABLE_SPEC,
      ballRadius: BALL_RADIUS_M,
      seed: 1,
      region: OPEN_FIELD_REGION,
      ...size,
    });
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      expect(() => reportActivity("trap-sweep/empty", countsOf(r), ["drops", "drained"])).toThrow(
        message,
      );
    } finally {
      log.mockRestore();
    }
  });
});
