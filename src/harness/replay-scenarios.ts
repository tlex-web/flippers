/**
 * Nine replays of the game that ships (MAINT-01/MAINT-02, plans 07-01 and 08-15).
 *
 * Each scenario returns its rows as plain doubles, and `replays.record.ts` writes
 * them to `recordings/v1.1/` once the user has approved the table. Every `run`
 * throws when nothing happened in it, so a scenario that went quiet can neither be
 * recorded nor compared. The proof box and `ball-search` have a 0.2 m ball of their
 * own; everything else plays the ball of the table. `balls` says which.
 *
 * The table is the approved one, not the one that ships, so a new part cannot change
 * a replay (09 D-27). A caller may name another table; the proof box has its own.
 *
 * `recordings/v1.0/` holds the same nine scenarios of v1.0: its 0.2 m ball on its
 * own table, four of them with a hidden world step in `addBall`. This file no longer
 * plays them; commits ec3f8e2 and 5f8650f do. Never edit or re-record one.
 *
 * `TARGET_SCENARIOS` holds what only a table with the parts of Phase 9 can play (09
 * D-28). It is a list of its own, because `recordings/v1.1/` has no recording for it.
 *
 * Both lists belong to closed sets, so every game in them is built with `missionRules: false`
 * (10 D-34). That is written here and not a parameter of `run()`, which a caller could forget.
 *
 * `MISSION_SCENARIOS` is the third list: the one game with the mission rules on (10 D-36).
 *
 * All three play games with one ball, so every game in them is built with `lockRules: false`
 * (11 D-33): here, and in `playFullTable()` for the two whole games of the full table.
 *
 * `MULTIBALL_SCENARIOS` is the fourth list: the one game with two balls, and with `lockRules: true`
 * (11 D-35).
 *
 * No game of these four lists knows the finale, so every one is built with `finaleRules: false`
 * (12 D-31): here, in `playFullTable()` and in `playMultiballGame()`.
 *
 * `FIRST_LIGHT_SCENARIOS` is the fifth list: the one game with First Light, and with
 * `finaleRules: true` (12 D-37).
 */

import { CollisionRouter } from "../app/collision-router";
import { FlipperController } from "../control/flipper-controller";
import { PlungerController } from "../control/plunger-controller";
import type { GameSession, GameSessionOptions } from "../game/game-session";
import { ReactiveElements, deriveKickFace } from "../game/reactive-elements";
import { NUDGE_COOLDOWN_STEPS, SLING_MIN_IMPULSE, type NudgeDir } from "../game/tuning";
import type { GameEdges } from "../input/game-input";
import { BALL_RADIUS_M, V1_BALL_RADIUS_M } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, BallState, CollisionEvent, PhysicsWorld, Vec2 } from "../physics/types";
import { ContactFlash } from "../render/contact-flash";
import { resolve } from "../table/resolve";
import {
  OPEN_FIELD_REGION,
  PLAYFIELD_CENTER_X,
  PLUNGER_REST,
  PROOF_BOX_WORLD,
  V11_FULL_TABLE_SPEC,
  V11_TABLE_SPEC,
  type TableSpec,
} from "../table/spec";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
  type RulesWorld,
} from "./compose-game";
import {
  V11_FIRST_LIGHT_COLUMNS,
  V11_FIRST_LIGHT_SEED,
  playFirstLightGame,
  requireEveryPart as requireEveryFirstLightPart,
} from "./first-light-game";
import {
  MISSION_STATE_COLUMNS,
  V11_MISSIONS_PARTS,
  V11_MISSIONS_SEED,
  V11_TARGETS_PARTS,
  V11_TARGETS_SEED,
  fullTableColumns,
  playFullTable,
  requireEveryPart,
} from "./full-table-game";
import {
  V11_MULTIBALL_COLUMNS,
  V11_MULTIBALL_SEED,
  playMultiballGame,
  requireEveryPart as requireEveryMultiballPart,
} from "./multiball-game";
import { drive, stateIndex } from "./replay-drive";
import { RECORDED_ANCHOR_HOLD_STEPS, playScriptedGame } from "./scripted-game";
import { runSoak, type EscapeKind, type LaunchMode, type SoakConfig } from "./soak";
import { withV1LowerTable } from "./v1-layout";

export interface ReplayScenario {
  readonly name: string;
  readonly columns: readonly string[];
  /** Radii (m) of the balls it plays; empty when it plays none. Written to the header. */
  readonly balls: readonly number[];
  /** Render rates (Hz) to replay at. One entry when the render loop is not used. */
  readonly cadences: readonly number[];
  /**
   * Play it with render frames of `frameMs` and return one row per recorded step.
   * `table` is V11_TABLE_SPEC unless given (V11_FULL_TABLE_SPEC in the other three lists,
   * 11 D-34), never the table that ships; a proof-box scenario ignores it.
   * `targetRules` is true unless given: whether the rules of the new targets run
   * (`ComposeOptions.targetRules`). A scenario without a whole game ignores it.
   */
  run(frameMs: number, table?: TableSpec, targetRules?: boolean): number[][];
}

/** The three render rates every loop-driven replay must match at. */
const RENDER_RATES: readonly number[] = [60, 120, 144];

/** Throw when `count` is zero: a replay in which nothing happened proves nothing. */
function requireActivity(scenario: string, what: string, count: number): void {
  if (!(count > 0)) throw new Error(`${scenario}: no ${what}, so the replay proves nothing`);
}

/** The rate named for replays that never touch the render loop. */
const RUN_ONCE: readonly number[] = [120];

/** `world`, forwarding every call and reporting each applied impulse first. */
function watchImpulses(
  world: PhysicsWorld,
  onImpulse: (ballId: BallId, ix: number, iy: number) => void,
): RulesWorld {
  return {
    addBall: (spec) => world.addBall(spec),
    removeBall: (id) => world.removeBall(id),
    getBalls: () => world.getBalls(),
    getElements: () => world.getElements(),
    setElementEnabled: (id, enabled) => world.setElementEnabled(id, enabled),
    holdBall: (id, x, y) => world.holdBall(id, x, y),
    releaseBall: (id, vx, vy) => world.releaseBall(id, vx, vy),
    applyImpulse(ballId, ix, iy) {
      onImpulse(ballId, ix, iy);
      world.applyImpulse(ballId, ix, iy);
    },
  };
}

/** Both bats' ids, left first. */
function batIds(world: PhysicsWorld): { left: number; right: number } {
  const [left, right] = [...world.getFlippers()].sort((a, b) => a.pivotX - b.pivotX);
  if (!left || !right) throw new Error("expected two flippers");
  return { left: left.id, right: right.id };
}

function ballById(world: PhysicsWorld, id: BallId): BallState | undefined {
  return world.getBalls().find((b) => b.id === id);
}

/** The shared composition (`composeGame`) without input devices, around `world`. */
interface RulesRig {
  readonly world: PlanckWorld;
  readonly session: GameSession;
  /** Top of a fixed step: flippers, an optional nudge, then the session clock. */
  before(nudge?: NudgeDir): void;
  /** Bottom of a fixed step: dispatch, kick, serve. */
  after(): void;
}

/** The game edges of a step on which just that nudge key went down. */
const NUDGE_EDGES: Readonly<Record<NudgeDir, GameEdges>> = {
  left: { ...NO_GAME_EDGES, nudgeLeft: true },
  right: { ...NO_GAME_EDGES, nudgeRight: true },
  up: { ...NO_GAME_EDGES, nudgeUp: true },
};

function makeRules(
  world: PlanckWorld,
  spawn: Vec2,
  options: GameSessionOptions,
  targetRules: boolean,
  onImpulse: (ballId: BallId, ix: number, iy: number) => void,
): RulesRig {
  const { session, beforeStep, afterStep } = composeGame(world, {
    spawn,
    session: options,
    targetRules,
    missionRules: false,
    lockRules: false,
    finaleRules: false,
    rulesWorld: watchImpulses(world, onImpulse),
  });
  return {
    world,
    session,
    before(nudge) {
      const gameEdges = nudge ? NUDGE_EDGES[nudge] : NO_GAME_EDGES;
      beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, gameEdges);
    },
    after: afterStep,
  };
}

/** The whole scripted game, one row per fixed step. */
const game: ReplayScenario = {
  name: "game",
  balls: [BALL_RADIUS_M],
  columns: [
    "ballId",
    "x",
    "y",
    "vx",
    "vy",
    "angle",
    "leftAngle",
    "rightAngle",
    "score",
    "state",
    "ballNumber",
    "events",
    "impulseSum",
    "flashes",
    "flashId",
  ],
  cadences: RENDER_RATES,
  run(frameMs, table = V11_TABLE_SPEC, targetRules = true) {
    const rows: number[][] = [];
    let events = 0;
    let impulseSum = 0;
    let flashes = 0;
    let flashId = -1;
    playScriptedGame(
      frameMs,
      ({ world, session }) => {
        const ball = world.getBalls()[0];
        const [left, right] = world.getFlippers();
        rows.push([
          ball?.id ?? -1,
          ball?.x ?? NaN,
          ball?.y ?? NaN,
          ball?.vx ?? NaN,
          ball?.vy ?? NaN,
          ball?.angle ?? NaN,
          left?.angle ?? NaN,
          right?.angle ?? NaN,
          session.getScore(),
          stateIndex(session.getState()),
          session.getBall(),
          events,
          impulseSum,
          flashes,
          flashId,
        ]);
      },
      ({ router }) => {
        router.register((e) => {
          events++;
          impulseSum += e.normalImpulse;
        });
        new ContactFlash(router, {
          record(id) {
            flashes++;
            flashId = id;
          },
        });
      },
      table,
      targetRules,
      RECORDED_ANCHOR_HOLD_STEPS,
      false, // missionRules (10 D-34)
      false, // lockRules (11 D-33)
      false, // finaleRules (12 D-31)
    );
    requireActivity("game", "collision events", events);
    requireActivity("game", "contact flashes", flashes);
    return rows;
  },
};

/** The bouncing ball of `src/sim/loop.determinism.test.ts`. */
const proofBoxLoop: ReplayScenario = {
  name: "proof-box-loop",
  balls: [PROOF_BOX_WORLD.ballRadius],
  columns: ["x", "y", "vx", "vy", "angle", "contacts"],
  cadences: RENDER_RATES,
  run(frameMs) {
    const steps = 1200;
    const world = new PlanckWorld(PROOF_BOX_WORLD);
    const id = world.addBall({ x: 1.0, y: 0.4, vx: 1.6, vy: 0.5 });
    const rows: number[][] = [];
    let contacts = 0;
    drive(
      world,
      frameMs,
      () => {},
      (step) => {
        contacts += world.drainEvents().length;
        const b = ballById(world, id);
        if (!b) throw new Error("proof-box-loop: the ball vanished");
        rows.push([b.x, b.y, b.vx, b.vy, b.angle, contacts]);
        return step + 1 < steps;
      },
    );
    requireActivity("proof-box-loop", "contacts", contacts);
    return rows;
  },
};

/** The numeric fields of a `FlipperState`, in stored order. */
const BAT_FIELDS = [
  "id",
  "pivotX",
  "pivotY",
  "angle",
  "length",
  "halfWidth",
  "tipRadius",
  "restLimitAngle",
] as const;

/** Which bats go down and up on which fixed step. */
const BAT_SCRIPT: readonly { step: number; bat: "left" | "right"; down: boolean }[] = [
  { step: 10, bat: "left", down: true },
  { step: 40, bat: "left", down: false },
  { step: 30, bat: "right", down: true },
  { step: 70, bat: "right", down: false },
  { step: 100, bat: "left", down: true },
  { step: 100, bat: "right", down: true },
  { step: 130, bat: "left", down: false },
  { step: 130, bat: "right", down: false },
];

/** Both bats pressed and released through the real flipper controller. */
const flipperLoop: ReplayScenario = {
  name: "flipper-loop",
  balls: [],
  columns: [
    ...BAT_FIELDS.map((f) => `left_${f}`),
    ...BAT_FIELDS.map((f) => `right_${f}`),
    "subSteps",
  ],
  cadences: RENDER_RATES,
  run(frameMs, table = V11_TABLE_SPEC) {
    const steps = 300;
    const world = new PlanckWorld({ table });
    const controller = new FlipperController(world);
    const ids = batIds(world);
    const rows: number[][] = [];
    let fastSteps = 0;
    drive(
      world,
      frameMs,
      (step) => {
        for (const key of BAT_SCRIPT) {
          if (key.step !== step) continue;
          if (key.down) controller.onPressEdge(ids[key.bat]);
          else controller.onReleaseEdge(ids[key.bat]);
        }
        controller.update();
      },
      (step) => {
        const flippers = world.getFlippers();
        const row: number[] = [];
        for (const id of [ids.left, ids.right]) {
          const bat = flippers.find((f) => f.id === id);
          for (const field of BAT_FIELDS) row.push(bat ? bat[field] : NaN);
        }
        rows.push([...row, world.lastSubStepCount]);
        if (world.lastSubStepCount > 1) fastSteps++;
        return step + 1 < steps;
      },
    );
    requireActivity("flipper-loop", "steps with a bat at speed", fastSteps);
    return rows;
  },
};

/** Charging steps from an instant tap to the cap (80 * 1.5 / 120 = 1). */
const MAX_CHARGE_STEPS = 80;

/** One launch per possible charge step: the impulse, then the ball's first steps. */
const plungerSteps: ReplayScenario = {
  name: "plunger-steps",
  balls: [BALL_RADIUS_M],
  columns: ["k", "step", "ix", "iy", "x", "y", "vx", "vy"],
  cadences: RENDER_RATES,
  run(frameMs, table = V11_TABLE_SPEC) {
    const settle = 120;
    const followed = 12;
    const rows: number[][] = [];
    for (let k = 0; k <= MAX_CHARGE_STEPS; k++) {
      const world = new PlanckWorld({ table });
      const id = world.addBall({ x: PLUNGER_REST.x, y: PLUNGER_REST.y });
      let impulses = 0;
      let ix = NaN;
      let iy = NaN;
      const plunger = new PlungerController(
        watchImpulses(world, (_id, x, y) => {
          impulses++;
          ix = x;
          iy = y;
        }),
      );
      const release = settle + k;
      drive(
        world,
        frameMs,
        (step) => {
          // main.ts order: this step's edges, then one charge update.
          const press = step === settle;
          const released = step === release;
          plunger.applyEdges(press, released, false, press && !released, id);
          plunger.update();
        },
        (step) => {
          if (step < release) return true;
          const b = ballById(world, id);
          if (!b) throw new Error("plunger-steps: the ball vanished");
          const n = step - release + 1;
          rows.push([k, n, ix, iy, b.x, b.y, b.vx, b.vy]);
          return n < followed;
        },
      );
      if (impulses !== 1) throw new Error(`plunger-steps: k=${k} applied ${impulses} impulses`);
    }
    return rows;
  },
};

const NUDGES: readonly NudgeDir[] = ["left", "right", "up"];

/** One nudge of a started game, seen on the served ball and on a free ball. */
const nudge: ReplayScenario = {
  name: "nudge",
  balls: [BALL_RADIUS_M],
  columns: [
    "dir",
    "step",
    "impulses",
    "servedIx",
    "servedIy",
    "freeIx",
    "freeIy",
    "servedX",
    "servedY",
    "servedVx",
    "servedVy",
    "freeX",
    "freeY",
    "freeVx",
    "freeVy",
  ],
  cadences: RENDER_RATES,
  run(frameMs, table = V11_TABLE_SPEC, targetRules = true) {
    const settle = 120;
    const followed = 40;
    const rows: number[][] = [];
    NUDGES.forEach((dir, dirIndex) => {
      let impulses = 0;
      const last = new Map<BallId, readonly [number, number]>();
      const rig = makeRules(
        new PlanckWorld({ table }),
        PLUNGER_REST,
        {},
        targetRules,
        (id, ix, iy) => {
          impulses++;
          last.set(id, [ix, iy]);
        },
      );
      if (!rig.session.onStart()) throw new Error("nudge: the game did not start");
      const served = rig.session.activeBallId;
      let free: BallId = -1;
      drive(
        rig.world,
        frameMs,
        (step) => rig.before(step === settle ? dir : undefined),
        (step) => {
          rig.after();
          if (step === settle - 1) free = rig.world.addBall({ x: 1.2, y: 3.8 });
          if (step < settle) return true;
          const s = ballById(rig.world, served);
          const f = ballById(rig.world, free);
          if (!s || !f) throw new Error("nudge: a ball vanished");
          const n = step - settle + 1;
          rows.push([
            dirIndex,
            n,
            impulses,
            ...(last.get(served) ?? [NaN, NaN]),
            ...(last.get(free) ?? [NaN, NaN]),
            s.x,
            s.y,
            s.vx,
            s.vy,
            f.x,
            f.y,
            f.vx,
            f.vy,
          ]);
          return n < followed;
        },
      );
      requireActivity("nudge", `impulses for "${dir}"`, impulses);
    });
    return rows;
  },
};

/** Spawn that settles into the left hinge pocket of v1.0 (`ball-search.table.test.ts`). */
const POCKET_SPAWN: Vec2 = { x: 0.741, y: 5.206 };

/**
 * A ball stuck in each hinge pocket of a tilted table: four nudges tilt it, the
 * ball search kicks it free, it drains, and the next ball is served. The table that
 * ships has no pocket, so this plays v1.0's lower table with v1.0's ball.
 */
const ballSearch: ReplayScenario = {
  name: "ball-search",
  balls: [V1_BALL_RADIUS_M],
  columns: [
    "side",
    "step",
    "impulses",
    "ix",
    "iy",
    "ballId",
    "x",
    "y",
    "vx",
    "vy",
    "angle",
    "state",
    "searches",
    "ballNumber",
  ],
  cadences: RENDER_RATES,
  run(frameMs, table = V11_TABLE_SPEC, targetRules = true) {
    const settle = 300;
    const nudges = 4;
    const afterServe = 30;
    const rows: number[][] = [];
    for (const side of [0, 1]) {
      const x = side === 0 ? POCKET_SPAWN.x : 2 * PLAYFIELD_CENTER_X - POCKET_SPAWN.x;
      // Away from the centre, which pins the ball into its pocket.
      const away: NudgeDir = side === 0 ? "right" : "left";
      let impulses = 0;
      let ix = NaN;
      let iy = NaN;
      const world = new PlanckWorld({
        table: withV1LowerTable(table),
        ballRadius: V1_BALL_RADIUS_M,
      });
      const spawn = { x, y: POCKET_SPAWN.y };
      const rig = makeRules(world, spawn, { ballSaveSteps: 0 }, targetRules, (_id, jx, jy) => {
        impulses++;
        ix = jx;
        iy = jy;
      });
      if (!rig.session.onStart()) throw new Error("ball-search: the game did not start");
      let sawTilt = false;
      let left = afterServe;
      drive(
        rig.world,
        frameMs,
        (step) => {
          const n = (step - settle) / NUDGE_COOLDOWN_STEPS;
          rig.before(Number.isInteger(n) && n >= 0 && n < nudges ? away : undefined);
        },
        (step) => {
          rig.after();
          const { session } = rig;
          const b = world.getBalls()[0];
          rows.push([
            side,
            step,
            impulses,
            ix,
            iy,
            b?.id ?? -1,
            b?.x ?? NaN,
            b?.y ?? NaN,
            b?.vx ?? NaN,
            b?.vy ?? NaN,
            b?.angle ?? NaN,
            stateIndex(session.getState()),
            session.getBallSearchCount(),
            session.getBall(),
          ]);
          if (session.getState() === "tilted") sawTilt = true;
          if (session.getBall() < 2) return true;
          return left-- > 0;
        },
      );
      requireActivity("ball-search", "ball searches", rig.session.getBallSearchCount());
      if (!sawTilt) throw new Error("ball-search: the table never tilted");
    }
    return rows;
  },
};

/** A ball dropped onto bats whose motors keep reversing, in the proof box. */
const proofBoxFlippers: ReplayScenario = {
  name: "proof-box-flippers",
  balls: [PROOF_BOX_WORLD.ballRadius],
  columns: [
    "x",
    "y",
    "vx",
    "vy",
    "angle",
    "leftAngle",
    "rightAngle",
    "subSteps",
    "flipperContacts",
  ],
  cadences: RENDER_RATES,
  run(frameMs) {
    const steps = 1200;
    const reverseEvery = 24;
    const world = new PlanckWorld(PROOF_BOX_WORLD);
    const ids = batIds(world);
    const id = world.addBall({ x: 1.3, y: 1.6 });
    const rows: number[][] = [];
    let contacts = 0;
    drive(
      world,
      frameMs,
      (step) => {
        const direction = Math.floor(step / reverseEvery) % 2 === 0 ? 1 : -1;
        world.setFlipperMotor(ids.left, direction);
        world.setFlipperMotor(ids.right, direction);
      },
      (step) => {
        for (const e of world.drainEvents()) if (e.elementKind === "flipper") contacts++;
        const b = ballById(world, id);
        if (!b) throw new Error("proof-box-flippers: the ball vanished");
        const angle = (bat: number): number =>
          world.getFlippers().find((f) => f.id === bat)?.angle ?? NaN;
        rows.push([
          b.x,
          b.y,
          b.vx,
          b.vy,
          b.angle,
          angle(ids.left),
          angle(ids.right),
          world.lastSubStepCount,
          contacts,
        ]);
        return step + 1 < steps;
      },
    );
    requireActivity("proof-box-flippers", "flipper contacts", contacts);
    return rows;
  },
};

/** The double next to the positive number `x`, one up (1) or one down (-1). */
function nextDouble(x: number, by: 1 | -1): number {
  const bits = new DataView(new ArrayBuffer(8));
  bits.setFloat64(0, x);
  bits.setBigInt64(0, bits.getBigInt64(0) + BigInt(by));
  return bits.getFloat64(0);
}

/** The kick threshold of the ball that ships, and the doubles next to it on either side. */
const THRESHOLD_IMPULSES: readonly number[] = [
  nextDouble(SLING_MIN_IMPULSE, -1),
  SLING_MIN_IMPULSE,
  nextDouble(SLING_MIN_IMPULSE, 1),
];

/** Planck reports a contact this far outside the side the ball touches (m, 06.3 D-14). */
const CONTACT_OFFSET_M = 0.0095;

/**
 * Slingshot 300 struck in the middle of its face at the threshold, with the same
 * impulse on a wall in the same batch: slings flash through the rules, so the wall
 * is what `ContactFlash`, which shares the threshold, can react to.
 */
const slingThreshold: ReplayScenario = {
  name: "sling-threshold",
  balls: [BALL_RADIUS_M],
  columns: ["impulse", "points", "ix", "iy", "flashes"],
  cadences: RUN_ONCE,
  run(_frameMs, table = V11_TABLE_SPEC) {
    const elements = resolve(table);
    const wall = elements.find((el) => el.kind === "wall");
    if (!wall) throw new Error("sling-threshold: no wall on the table");
    const sling = elements.find((el) => el.id === 300);
    const face = sling && deriveKickFace(sling);
    if (!face) throw new Error("sling-threshold: slingshot 300 has no kick face");
    /** The point `d` meters out from the middle of the face. */
    const outFromFace = (d: number): Vec2 => ({
      x: (face.ax + face.bx) / 2 + d * face.nx,
      y: (face.ay + face.by) / 2 + d * face.ny,
    });
    const ball: BallState = {
      id: 0,
      ...outFromFace(BALL_RADIUS_M),
      vx: 0,
      vy: 0,
      radius: BALL_RADIUS_M,
      angle: 0,
    };
    const rows = THRESHOLD_IMPULSES.map((normalImpulse) => {
      // The face strike of reactive-elements.test.ts.
      const strike: CollisionEvent = {
        type: "ball-wall",
        ballId: 0,
        elementKind: "slingshot",
        elementId: 300,
        point: outFromFace(CONTACT_OFFSET_M),
        center: outFromFace(BALL_RADIUS_M),
        normalImpulse,
      };
      const batch = [strike, { ...strike, elementKind: "wall", elementId: wall.id } as const];
      let points = 0;
      let ix = 0;
      let iy = 0;
      let flashes = 0;
      const router = new CollisionRouter({ drainEvents: () => batch });
      const reactive = new ReactiveElements(
        {
          getElements: () => elements,
          getBalls: () => [ball],
          applyImpulse(_id, jx, jy) {
            ix += jx;
            iy += jy;
          },
        },
        router,
        {
          isLive: () => true,
          award(n) {
            points += n;
          },
        },
      );
      new ContactFlash(router, {
        record() {
          flashes++;
        },
      });
      router.dispatch();
      reactive.service();
      return [normalImpulse, points, ix, iy, flashes];
    });
    requireActivity("sling-threshold", "hit that scores", rows.filter((r) => r[1] !== 0).length);
    requireActivity("sling-threshold", "hit without points", rows.filter((r) => r[1] === 0).length);
    requireActivity("sling-threshold", "flash", rows.filter((r) => r[4] === 1).length);
    return rows;
  },
};

const ESCAPE_KINDS: readonly EscapeKind[] = ["boundary", "circle", "flipper"];
const LAUNCH_MODES: readonly LaunchMode[] = ["thin-wall", "flipper", "free"];

/**
 * The red controls of the soak tests, and one green sweep, in stored order. The
 * third one plays `table`; the others play the proof box.
 */
const soakConfigs = (table: TableSpec): readonly SoakConfig[] => [
  // soak.test.ts: CCD off, straight at the proof box's thin wall. Every case runs.
  {
    seed: 0xdead,
    durationSeconds: 4,
    maxLaunchSpeed: 80,
    cases: 4,
    bullet: false,
    forceMode: "thin-wall",
  },
  // flipper-tunnel.test.ts: sub-stepping off, straight through a bat held still.
  {
    seed: 0xf11,
    durationSeconds: 1,
    maxLaunchSpeed: 92,
    cases: 32,
    bullet: false,
    flipperNegativeControl: true,
    subStepping: false,
  },
  // table-soak.test.ts: CCD off on the real table. Every case runs.
  {
    table,
    originRegion: OPEN_FIELD_REGION,
    seed: 0xdead,
    durationSeconds: 4,
    maxLaunchSpeed: 80,
    cases: 4,
    bullet: false,
    forceMode: "thin-wall",
  },
  // soak.test.ts: the bounded green sweep.
  { seed: 0xb0a7, durationSeconds: 4, maxLaunchSpeed: 60, cases: 8, bullet: true },
];

/** Every number the soak reports, one row per failure (or one row for a green sweep). */
const soakCases: ReplayScenario = {
  name: "soak-cases",
  balls: [BALL_RADIUS_M, PROOF_BOX_WORLD.ballRadius],
  columns: [
    "config",
    "casesRun",
    "simulatedSeconds",
    "failure",
    "seed",
    "kind",
    "step",
    "simTime",
    "originX",
    "originY",
    "launchAngle",
    "speed",
    "mode",
    "flipperDir",
    "flipperPhaseSteps",
    "ballId",
    "x",
    "y",
    "vx",
    "vy",
    "radius",
    "angle",
    "batId",
    "pivotX",
    "pivotY",
    "batAngle",
    "batLength",
    "batHalfWidth",
  ],
  cadences: RUN_ONCE,
  run(_frameMs, table = V11_TABLE_SPEC) {
    const rows: number[][] = [];
    let failures = 0;
    soakConfigs(table).forEach((config, c) => {
      const result = runSoak(config);
      const head = [c, result.casesRun, result.simulatedSeconds];
      if (result.failures.length === 0) {
        rows.push([...head, -1, ...new Array<number>(24).fill(NaN)]);
      }
      result.failures.forEach((f, i) => {
        failures++;
        const { params: p, ballState: b, flipperState: bat } = f;
        rows.push([
          ...head,
          i,
          f.seed,
          ESCAPE_KINDS.indexOf(f.kind),
          f.step,
          f.simTime,
          p.originX,
          p.originY,
          p.angle,
          p.speed,
          LAUNCH_MODES.indexOf(p.mode),
          p.flipperDir,
          p.flipperPhaseSteps,
          b.id,
          b.x,
          b.y,
          b.vx,
          b.vy,
          b.radius,
          b.angle,
          bat?.id ?? NaN,
          bat?.pivotX ?? NaN,
          bat?.pivotY ?? NaN,
          bat?.angle ?? NaN,
          bat?.length ?? NaN,
          bat?.halfWidth ?? NaN,
        ]);
      });
    });
    requireActivity("soak-cases", "failures", failures);
    return rows;
  },
};

export const REPLAY_SCENARIOS: readonly ReplayScenario[] = [
  game,
  proofBoxLoop,
  flipperLoop,
  plungerSteps,
  nudge,
  ballSearch,
  slingThreshold,
  proofBoxFlippers,
  soakCases,
];

/**
 * One whole game in which every part of Phase 9 happens (09-22). It plays the frozen full
 * table (V11_FULL_TABLE_SPEC) unless given another one, always with the rules of the new
 * targets, and throws on a table without them.
 *
 * It is the game of the closed set `v1.1-targets`, with the seed and the parts stored for it
 * (09-REVIEW WR-01). A later set with a whole game needs a scenario of its own.
 */
const fullTable: ReplayScenario = {
  name: "full-table",
  balls: [BALL_RADIUS_M],
  columns: fullTableColumns(V11_TARGETS_PARTS),
  cadences: RENDER_RATES,
  run(frameMs, table = V11_FULL_TABLE_SPEC) {
    const missionRules = false;
    const played = playFullTable(frameMs, V11_TARGETS_SEED, table, V11_TARGETS_PARTS, missionRules);
    requireEveryPart(played, V11_TARGETS_PARTS);
    return played.rows;
  },
};

/** The scenarios of the full table. `recordings/v1.1/` has none of them. */
export const TARGET_SCENARIOS: readonly ReplayScenario[] = [fullTable];

/**
 * One whole game with the mission rules on (10-10, 10 D-36): a mission completed, one failed, a
 * promotion and a multiplied bonus happen in it, beside the twelve parts of Phase 9. It plays
 * the frozen full table (V11_FULL_TABLE_SPEC) unless given another one, and throws on a table
 * without the parts.
 *
 * It is the game of the set `v1.1-missions`, with the seed and the parts stored for it. Behind
 * the parts each row has what the missions show: which one runs, its hits, its time and the rank.
 */
const missionGame: ReplayScenario = {
  name: "mission-game",
  balls: [BALL_RADIUS_M],
  columns: [...fullTableColumns(V11_MISSIONS_PARTS), ...MISSION_STATE_COLUMNS],
  cadences: RENDER_RATES,
  run(frameMs, table = V11_FULL_TABLE_SPEC) {
    const missionRules = true;
    const [seed, parts] = [V11_MISSIONS_SEED, V11_MISSIONS_PARTS];
    const played = playFullTable(frameMs, seed, table, parts, missionRules, true);
    requireEveryPart(played, parts);
    return played.rows;
  },
};

/** The scenarios with the mission rules: those of the closed set `v1.1-missions`. */
export const MISSION_SCENARIOS: readonly ReplayScenario[] = [missionGame];

/**
 * One whole game with two balls (11-18, 11 D-35): a ball is locked, Double Dawn starts, the two
 * balls hit each other, and jackpots are paid. It plays the frozen full table
 * (V11_FULL_TABLE_SPEC) unless given another one, always with the mission rules and those of the
 * lock, and throws when one of its parts did not happen.
 *
 * It is the game of the set `v1.1-multiball`, with a hand, a seed, parts and columns of its own
 * (multiball-game.ts).
 */
const multiballGame: ReplayScenario = {
  name: "multiball-game",
  balls: [BALL_RADIUS_M],
  columns: V11_MULTIBALL_COLUMNS,
  cadences: RENDER_RATES,
  run(frameMs, table = V11_FULL_TABLE_SPEC) {
    const played = playMultiballGame(frameMs, V11_MULTIBALL_SEED, { table, lockRules: true });
    requireEveryMultiballPart(played);
    return played.rows;
  },
};

/** The scenarios with two balls: those of the set `v1.1-multiball`. */
export const MULTIBALL_SCENARIOS: readonly ReplayScenario[] = [multiballGame];

/**
 * One whole game with First Light (12-13, 12 D-37): it reaches Dawnwarden by its own play, plays
 * First Light from its start to its end on time, with jackpots of at least three of the four main
 * shots and a ball that the save brings back, and starts a mission afterwards. It plays the frozen
 * full table (V11_FULL_TABLE_SPEC) unless given another one, always with the rules of the missions,
 * the lock and the finale, and throws when one of its parts did not happen.
 *
 * It is the game of the set `v1.1-first-light`, with a hand, a seed, parts and columns of its own
 * (first-light-game.ts). It is the only one that is longer than the limit of `drive()`.
 */
const firstLightGame: ReplayScenario = {
  name: "first-light-game",
  balls: [BALL_RADIUS_M],
  columns: V11_FIRST_LIGHT_COLUMNS,
  cadences: RENDER_RATES,
  run(frameMs, table = V11_FULL_TABLE_SPEC) {
    const played = playFirstLightGame(frameMs, V11_FIRST_LIGHT_SEED, { table, finaleRules: true });
    requireEveryFirstLightPart(played);
    return played.rows;
  },
};

/** The scenarios with First Light: those of the set `v1.1-first-light`. */
export const FIRST_LIGHT_SCENARIOS: readonly ReplayScenario[] = [firstLightGame];
