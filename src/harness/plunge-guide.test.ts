import { describe, expect, it, vi } from "vitest";

import { BALL_RADIUS_M, FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallState } from "../physics/types";
import {
  DROP_BANK_ELEMENTS,
  TABLE_SPEC,
  TARGET_DEPTH_M,
  V11_TABLE_SPEC,
  type TableSpec,
} from "../table/spec";
import { reportActivity } from "./activity";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
  type ComposedGame,
} from "./compose-game";
import { withoutElements } from "./table-variants";

// About 100 launches of a whole game, most of them followed for 3 s.
vi.setConfig({ testTimeout: 60_000 });

/**
 * THE PLUNGE GUIDE (09-11, TARG-01, D-01, D-03): every full plunge comes down the left
 * wall, right onto the drop bank. The guide above the bank must lead it past the targets
 * and onto the left bat, as on the approved table. Its window is narrow (GUIDE_SLOPE), so
 * run this after any change to the guide or to the depth of a target.
 *
 * Teeth: with a guide of slope 0.40 the full plunges drain without touching a bat, and
 * without a guide they hit the top target. Both controls must fail like that.
 *
 * The ball save is off, or its bar would send a lost ball back up and the loss would be
 * hard to see. Nothing else differs from the game: kicks and all rules are live.
 *
 * What it does not promise: a bat that moves far away can still change the last digits of
 * the ball's path. Measured once, with a press of 6, 12, 24 or 60 steps or without a
 * release, begun at every step of the holds 76 to 80: 19 of 8,465 plunges did not reach the
 * left bat first. All 19 passed the bank without a touch. 17 were of hold 79, and 6 of
 * those drained, all with both bats held up to the end. On the approved table it was 0 of
 * 7,880. Numbers and the user's sentence are in 09-MEASUREMENTS.md.
 */

/** The guide was measured with the ball that ships (m), and at another size nobody plays it. */
const IS_SHIPPED_BALL = BALL_RADIUS_M === 0.1;

const GUIDE_ID = 160;
const TOP_TARGET_ID = 720;
const LEFT_BAT = 0;
/** The parts of the bank, the guide included. */
const BANK_IDS: readonly number[] = DROP_BANK_ELEMENTS.map((el) => el.id);

/** Every hold (steps) that comes down the left wall. From 80 on the charge is full. */
const FULL_HOLDS = [76, 77, 78, 79, 80, 81];
/** The holds (steps) that leave the chute and are weaker than that. */
const WEAKER_HOLDS = Array.from({ length: 25 }, (_, i) => 51 + i);

/** Steps from the serve to the press, so that the ball lies still. */
const SETTLE_STEPS = 120;
/** Longest launch (steps, 10 s). It ends before that at the first bat touch or the drain. */
const LAUNCH_STEPS = 1200;
/** Moments per hold at which both bats flip, evenly between the release and the arrival. */
const FLIP_MOMENTS = 8;
/** Both bats are held this long (steps, 0.2 s), as in orbit-shots.test.ts. */
const HOLD_BAT_STEPS = 24;

/** One contact on the way. `speed` is the ball's just before the step of the contact (m/s). */
interface Contact {
  readonly id: number;
  readonly kind: string;
  readonly speed: number;
}

/** A launch, followed to the first bat or the drain. */
interface Launch {
  readonly hold: number;
  /** The first bat touched: 0 is the left one. Null when there was none. */
  readonly bat: number | null;
  readonly drained: boolean;
  /** Steps from the release to the bat or the drain. */
  readonly steps: number;
  /** Speed at the bat (m/s), and how far along it from the hinge the ball met it (m). */
  readonly batSpeed: number;
  readonly along: number;
  /** Every contact before the bat, in order. */
  readonly contacts: readonly Contact[];
}

/** One fixed step of `game` on `world`. */
function stepGame(
  world: PlanckWorld,
  game: ComposedGame,
  keys: { start?: boolean; press?: boolean; release?: boolean; bats?: "press" | "release" } = {},
  held = false,
): void {
  const { start = false, press = false, release = false, bats } = keys;
  game.beforeStep(
    bats === undefined
      ? NO_FLIPPER_EDGES
      : {
          leftPress: bats === "press",
          rightPress: bats === "press",
          leftRelease: bats === "release",
          rightRelease: bats === "release",
        },
    { ...NO_PLUNGER_EDGES, press, release },
    held,
    { ...NO_GAME_EDGES, start },
  );
  world.step(FIXED_DT);
  game.afterStep();
}

/** A new game on `table` with its first ball served, and what `follow()` needs to watch a launch. */
interface Watched {
  readonly world: PlanckWorld;
  readonly game: ComposedGame;
  /**
   * Follow the ball that was launched just now to the first bat or the drain. With `flipAt`
   * both bats flip that many steps later. What was met before does not count.
   */
  follow(hold: number, flipAt?: number): Launch;
}

function watchedGame(table: TableSpec): Watched {
  const world = new PlanckWorld({ table });
  // One ball, and one test brings rules of its own that start it: those of the lock are off.
  const game = composeGame(world, { session: { ballSaveSteps: 0 }, lockRules: false });
  let contacts: Contact[] = [];
  let bat: number | null = null;
  let drained = false;
  let speed = 0;
  let batSpeed = NaN;
  let along = NaN;
  game.router.register((e) => {
    if (bat !== null || drained) return;
    if (e.elementKind === "drain") drained = true;
    if (e.elementKind !== "flipper") {
      contacts.push({ id: e.elementId, kind: e.elementKind, speed });
      return;
    }
    bat = e.elementId;
    batSpeed = speed;
    const f = world.getFlippers().find(({ id }) => id === bat);
    if (!f) throw new Error(`no flipper ${bat}`);
    along =
      (e.center.x - f.pivotX) * Math.cos(f.angle) + (e.center.y - f.pivotY) * Math.sin(f.angle);
  });

  stepGame(world, game, { start: true });
  const follow = (hold: number, flipAt = -1): Launch => {
    const ball: BallState | undefined = world.getBalls()[0];
    if (!ball) throw new Error("no ball was launched");
    contacts = [];
    bat = null;
    drained = false;
    let steps = 0;
    for (; steps < LAUNCH_STEPS && bat === null && !drained; steps++) {
      speed = Math.hypot(ball.vx, ball.vy);
      if (steps === flipAt) stepGame(world, game, { bats: "press" });
      else if (flipAt >= 0 && steps === flipAt + HOLD_BAT_STEPS) {
        stepGame(world, game, { bats: "release" });
      } else stepGame(world, game);
    }
    return { hold, bat, drained, steps, batSpeed, along, contacts };
  };
  return { world, game, follow };
}

/**
 * Launch the first ball of a new game on `table` by hand, after `hold` charging steps. With
 * `flipAt` both bats flip that many steps after the release.
 */
function launch(table: TableSpec, hold: number, flipAt = -1): Launch {
  const { world, game, follow } = watchedGame(table);
  for (let i = 0; i < SETTLE_STEPS; i++) stepGame(world, game);
  stepGame(world, game, { press: true }, true);
  for (let i = 1; i < hold; i++) stepGame(world, game, {}, true);
  stepGame(world, game, { release: true });
  return follow(hold, flipAt);
}

/** `hold` of a launch that no key made. */
const NO_KEY = -1;

/**
 * Launch the first ball of a new game without a key, after `rest` steps of lying still. The step
 * that served it does not count.
 */
function launchFullAfter(rest: number): Launch {
  const { world, game, follow } = watchedGame(TABLE_SPEC);
  for (let i = 0; i < rest; i++) stepGame(world, game);
  expect(game.plunger.launchFull(game.session.activeBallId)).toBe(true);
  return follow(NO_KEY);
}

/** The route of a launch: the elements it met, each run of the same one named once. */
const routeOf = ({ contacts }: Launch): string =>
  contacts
    .map(({ id }) => id)
    .filter((id, i, all) => id !== all[i - 1])
    .join(" ");

const describeLaunch = (l: Launch): string => {
  const end = l.drained ? "drained" : l.bat === null ? "still in play" : `bat ${l.bat}`;
  const at =
    l.bat === null ? "" : ` at ${l.batSpeed.toFixed(2)} m/s, ${l.along.toFixed(2)} m along`;
  return `${end} after ${(l.steps * FIXED_DT).toFixed(2)} s${at}, by ${routeOf(l)}`;
};

/** Upper end (y, m) of a guide of this slope that ends where the shipped one does. */
const guideStartY = (slope: number, endY: number): number => endY - TARGET_DEPTH_M / slope;

/** The shipped table with a guide of another slope. */
function withGuideSlope(slope: number): TableSpec {
  const guide = TABLE_SPEC.find((el) => el.id === GUIDE_ID);
  if (!guide || !("path" in guide) || guide.kind !== "wall") {
    throw new Error(`the table has no guide ${GUIDE_ID}`);
  }
  const [, end, back] = guide.path;
  if (!end || !back || !("y" in end)) throw new Error("the guide is not the wall it was");
  const path = [{ x: 0, y: guideStartY(slope, end.y) }, end, back];
  return TABLE_SPEC.map((el) => (el.id === GUIDE_ID ? { ...guide, path } : el));
}

const touchesTarget = (l: Launch): boolean => l.contacts.some(({ kind }) => kind === "target");

describe.runIf(IS_SHIPPED_BALL)("the guide above the drop bank", () => {
  it("leads every full plunge past the targets to the left bat, with the bats at rest or flipped at 8 moments", () => {
    const flipped: Launch[] = [];
    const atRest: Launch[] = [];
    for (const hold of FULL_HOLDS) {
      const plain = launch(TABLE_SPEC, hold);
      atRest.push(plain);
      console.info(
        `[plunge-guide] hold ${hold}, approved table: ${describeLaunch(launch(V11_TABLE_SPEC, hold))}\n` +
          `[plunge-guide] hold ${hold}, shipped table:  ${describeLaunch(plain)}`,
      );
      for (let k = 1; k <= FLIP_MOMENTS; k++) {
        flipped.push(launch(TABLE_SPEC, hold, Math.round((plain.steps * k) / (FLIP_MOMENTS + 1))));
      }
    }
    const good = (l: Launch): boolean => l.bat === LEFT_BAT && !l.drained && !touchesTarget(l);
    const all = [...atRest, ...flipped];
    reportActivity(
      "plunge-guide",
      {
        launches: all.length,
        leftBatFirst: all.filter(good).length,
        onGuide: all.filter((l) => l.contacts.some(({ id }) => id === GUIDE_ID)).length,
      },
      ["launches", "leftBatFirst", "onGuide"],
    );
    expect(flipped).toHaveLength(48);
    expect(all.filter((l) => !good(l)).map((l) => `hold ${l.hold}: ${describeLaunch(l)}`)).toEqual(
      [],
    );
    // The guide did it: each of them rolled over it.
    expect(all.filter((l) => !l.contacts.some(({ id }) => id === GUIDE_ID))).toEqual([]);
  });

  /**
   * The plan and the research say that no weaker launch touches guide or bank. Hold 65
   * does touch the guide: it goes up the left lane off the bumpers, long after its lane.
   */
  it("is not on the way of a weaker launch: only hold 65 meets it, off a bumper, and none a target", () => {
    const launches = WEAKER_HOLDS.map((hold) => launch(TABLE_SPEC, hold));
    const met = launches.filter((l) => l.contacts.some(({ id }) => BANK_IDS.includes(id)));
    for (const l of met) console.info(`[plunge-guide] hold ${l.hold}: ${describeLaunch(l)}`);
    reportActivity("plunge-guide/weaker", { launches: launches.length, met: met.length }, [
      "launches",
    ]);
    expect(launches.filter(touchesTarget)).toEqual([]);
    expect(met.map(({ hold }) => hold)).toEqual([65]);
    for (const { contacts } of met) {
      const bumper = contacts.findIndex(({ kind }) => kind === "bumper");
      const guide = contacts.findIndex(({ id }) => id === GUIDE_ID);
      expect(bumper).toBeGreaterThanOrEqual(0);
      expect(bumper).toBeLessThan(guide);
    }
  });

  it("RED control: with slope 0.40 every full plunge drains without touching a bat", () => {
    const table = withGuideSlope(0.4);
    // From (0, 1.975), as the research measured it.
    expect(guideStartY(0.4, 2.15)).toBeCloseTo(1.975, 9);
    const launches = FULL_HOLDS.map((hold) => launch(table, hold));
    for (const l of launches) {
      console.info(`[plunge-guide] slope 0.40, hold ${l.hold}: ${describeLaunch(l)}`);
      expect(l.drained, `hold ${l.hold}`).toBe(true);
      expect(l.bat, `hold ${l.hold}`).toBeNull();
    }
    const drained = launches.filter((l) => l.drained).length;
    reportActivity("plunge-guide/slope-0.40", { launches: launches.length, drained }, ["drained"]);
  });

  it("RED control: without a guide every full plunge hits the top target with more than 4 m/s", () => {
    const table = withoutElements(TABLE_SPEC, [GUIDE_ID]);
    let hits = 0;
    for (const hold of FULL_HOLDS) {
      const l = launch(table, hold);
      const first = l.contacts.find(({ id }) => BANK_IDS.includes(id));
      console.info(
        `[plunge-guide] no guide, hold ${hold}: target ${first?.id} at ${first?.speed.toFixed(2)} m/s, ` +
          `then ${describeLaunch(l)}`,
      );
      expect(first?.id, `hold ${hold}`).toBe(TOP_TARGET_ID);
      expect(first?.speed, `hold ${hold}`).toBeGreaterThan(4);
      hits++;
    }
    reportActivity("plunge-guide/no-guide", { launches: FULL_HOLDS.length, hits }, ["hits"]);
  });
});

/**
 * A ball that starts by itself takes the way that was approved for a full plunge (11 D-15).
 * How long it lay still before decides that: it needs 3 steps to settle.
 */
describe.runIf(IS_SHIPPED_BALL)("a full plunge without a key (11 D-15)", () => {
  const LEFT_SLING = "300";
  /** Down the outer wall over the guide, left sling, left inlane, left funnel wall. */
  const APPROVED_WAY = "100 160 100 160 300 100 500 120";
  const byHand = launch(TABLE_SPEC, 80);

  it("the way by hand is the one that is on record, up to the left bat", () => {
    expect(routeOf(byHand)).toBe(APPROVED_WAY);
    expect(byHand.bat).toBe(LEFT_BAT);
  });

  it("a saved ball lies still, starts by itself and meets the left bat by the approved way", () => {
    const { world, game, follow } = watchedGame(TABLE_SPEC);
    const { session, plunger } = game;
    session.attachMultiball({
      isRunning: () => true,
      isDrainSaved: () => true,
      onBallsLeft: () => {},
    });
    // The first ball starts without a key as well. Let it play until it drains.
    const first = session.activeBallId;
    for (let i = 0; session.activeBallId === first; i++) {
      if (i > 20_000) throw new Error("the first ball never drained");
      stepGame(world, game);
    }
    expect(session.getState()).toBe("playing");
    expect(session.getReserveCount()).toBe(1);
    const launches = plunger.getSelfLaunchCount();
    for (let i = 0; plunger.getSelfLaunchCount() === launches; i++) {
      if (i > 60) throw new Error("the saved ball did not start");
      stepGame(world, game);
    }
    const saved = follow(NO_KEY);
    console.info(`[plunge-guide] saved ball: ${describeLaunch(saved)}`);
    expect(routeOf(saved)).toBe(routeOf(byHand));
    expect(saved.bat).toBe(LEFT_BAT);
    expect(plunger.getReleaseCount()).toBe(0);
  });

  it.each([3, 12])("after %i steps of rest it is the way of a full plunge by hand", (rest) => {
    const l = launchFullAfter(rest);
    console.info(`[plunge-guide] ${rest} steps of rest: ${describeLaunch(l)}`);
    expect(routeOf(l)).toBe(routeOf(byHand));
    expect(l.bat).toBe(LEFT_BAT);
  });

  it("RED control: after 2 steps of rest it is another way, with two hits on the left sling", () => {
    const l = launchFullAfter(2);
    console.info(`[plunge-guide] 2 steps of rest: ${describeLaunch(l)}`);
    const hits = (x: Launch): number =>
      routeOf(x)
        .split(" ")
        .filter((id) => id === LEFT_SLING).length;
    expect(routeOf(l)).not.toBe(routeOf(byHand));
    expect(hits(l)).toBe(2);
    expect(hits(byHand)).toBe(1);
  });
});
