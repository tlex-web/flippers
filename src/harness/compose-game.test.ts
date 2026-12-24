import { describe, expect, it, vi } from "vitest";

import { ROLLOVER_POINTS, SPINNER_POINTS } from "../game/tuning";
import type { FlipperSide } from "../input/flipper-input";
import { BALL_RADIUS_M, FIXED_DT, ballMass } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { CollisionEvent, PhysicsWorld } from "../physics/types";
import { PLUNGER_REST } from "../table/spec";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
  type ComposedGame,
  type RulesWorld,
} from "./compose-game";

/**
 * The shared composition (09 D-34): the order of one fixed step, the held-key
 * re-press, who hears a contact first, and what each part gets as its world. That
 * the whole game plays as before is for the replays (replay-v11.test.ts).
 */

/** Every call the two step functions make, in order, as `part.method(args)`. */
function recordCalls(game: ComposedGame): string[] {
  const calls: string[] = [];
  type Methods = Record<string, (...args: unknown[]) => unknown>;
  const watch = <T extends object>(
    name: string,
    part: T,
    methods: readonly (keyof T & string)[],
  ): void => {
    const target = part as unknown as Methods;
    for (const method of methods) {
      const original = target[method];
      if (!original) throw new Error(`${name} has no ${method}`);
      target[method] = (...args) => {
        calls.push(`${name}.${method}(${args.join(",")})`);
        return original.apply(part, args);
      };
    }
  };
  watch("controller", game.controller, ["onPressEdge", "onReleaseEdge", "update"]);
  watch("plunger", game.plunger, ["applyEdges", "update"]);
  watch("session", game.session, ["onFlipperPress", "onStart", "onNudge", "tick", "service"]);
  watch("reactive", game.reactive, ["resetLights", "service"]);
  watch("targets", game.targets, ["service"]);
  watch("router", game.router, ["dispatch"]);
  return calls;
}

/** One step with nothing pressed but the start key. */
function start(game: ComposedGame): void {
  game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, start: true });
}

describe("composeGame: the order of one fixed step", () => {
  it("runs flippers, plunger, start, nudges and the clock, then contacts, kicks, targets and the drain", () => {
    const game = composeGame(new PlanckWorld());
    const { leftFlipperId: left, rightFlipperId: right } = game;
    const calls = recordCalls(game);

    game.beforeStep(
      { leftPress: true, leftRelease: true, rightPress: true, rightRelease: true },
      { press: true, release: true, cancel: true },
      true,
      { start: true, nudgeLeft: true, nudgeRight: true, nudgeUp: true, mute: true },
    );
    // The start serves a ball, and the gate re-presses nothing: no key is held.
    expect(calls).toEqual([
      `controller.onPressEdge(${left})`,
      `controller.onReleaseEdge(${left})`,
      `controller.onPressEdge(${right})`,
      `controller.onReleaseEdge(${right})`,
      "session.onFlipperPress()",
      "controller.update()",
      "plunger.applyEdges(true,true,true,true,-1)",
      "plunger.update()",
      "session.onStart()",
      "reactive.resetLights()",
      "session.onNudge(left)",
      "session.onNudge(right)",
      "session.onNudge(up)",
      "session.tick()",
    ]);

    calls.length = 0;
    game.afterStep();
    expect(calls).toEqual([
      "router.dispatch()",
      "reactive.service()",
      "targets.service()",
      "session.service()",
    ]);
  });

  it("leaves the rules of the targets out with targetRules: false, and nothing else", () => {
    const game = composeGame(new PlanckWorld(), { targetRules: false });
    const calls = recordCalls(game);
    game.afterStep();
    expect(calls).toEqual(["router.dispatch()", "reactive.service()", "session.service()"]);
  });

  it("does only the unconditional work when nothing is pressed", () => {
    const game = composeGame(new PlanckWorld());
    const calls = recordCalls(game);
    game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
    expect(calls).toEqual([
      "controller.update()",
      "plunger.applyEdges(false,false,false,false,-1)",
      "plunger.update()",
      "session.tick()",
    ]);
  });

  it("clears the rollover lights only when the start key started a game", () => {
    const game = composeGame(new PlanckWorld());
    start(game);
    const calls = recordCalls(game);
    start(game); // mid-game: the session refuses it
    expect(calls).toContain("session.onStart()");
    expect(calls).not.toContain("reactive.resetLights()");
  });
});

describe("composeGame: the flipper gate", () => {
  for (const side of ["left", "right"] as const) {
    it(`presses the ${side} bat again when the flippers come on with its key held`, () => {
      let held: FlipperSide | null = null;
      const game = composeGame(new PlanckWorld(), { isHeld: (s) => s === held });
      const bat = side === "left" ? game.leftFlipperId : game.rightFlipperId;
      const other = side === "left" ? game.rightFlipperId : game.leftFlipperId;
      held = side;
      expect(game.controller.isEnabled()).toBe(false); // attract
      expect(game.controller.getPhase(bat)).toBe("resting");

      start(game);
      expect(game.controller.isEnabled()).toBe(true);
      expect(game.controller.getPhase(bat)).toBe("flipping-up");
      expect(game.controller.getPhase(other)).toBe("resting");
    });
  }

  it("presses nothing by default", () => {
    const game = composeGame(new PlanckWorld());
    start(game);
    expect(game.controller.isEnabled()).toBe(true);
    expect(game.controller.getPhase(game.leftFlipperId)).toBe("resting");
    expect(game.controller.getPhase(game.rightFlipperId)).toBe("resting");
  });

  it("needs two bats", () => {
    for (const bats of [0, 1]) {
      const world = new PlanckWorld();
      const flippers = world.getFlippers().slice(0, bats);
      vi.spyOn(world, "getFlippers").mockReturnValue(flippers);
      expect(() => composeGame(world), `${bats} bats`).toThrow("two flippers");
    }
  });
});

describe("composeGame: the bus and the world", () => {
  it("runs a listener added on the returned router after the rules", () => {
    const world = new PlanckWorld();
    const game = composeGame(world);
    const scoreSeen: number[] = [];
    game.router.register(() => scoreSeen.push(game.session.getScore()));
    start(game);
    game.afterStep();

    const pass: CollisionEvent = {
      type: "ball-wall",
      ballId: game.session.activeBallId,
      elementKind: "rollover",
      elementId: 401,
      point: { x: 0, y: 0 },
      center: { x: 0, y: 0 },
      normalImpulse: 0,
    };
    vi.spyOn(world, "drainEvents").mockReturnValue([pass]);
    scoreSeen.length = 0;
    game.afterStep();
    // 0 here would mean the listener heard the contact before it was scored.
    expect(scoreSeen).toHaveLength(1);
    expect(scoreSeen[0]).toBeGreaterThanOrEqual(ROLLOVER_POINTS);
  });

  it("gives plunger, session and rules the rulesWorld, and serves at the given spawn", () => {
    const world: PhysicsWorld = new PlanckWorld();
    const calls: string[] = [];
    const rulesWorld: RulesWorld = {
      addBall(spec) {
        calls.push(`addBall ${spec.x},${spec.y}`);
        return world.addBall(spec);
      },
      removeBall: (id) => world.removeBall(id),
      getBalls: () => world.getBalls(),
      getElements() {
        calls.push("getElements");
        return world.getElements();
      },
      applyImpulse(id, ix, iy) {
        calls.push("applyImpulse");
        world.applyImpulse(id, ix, iy);
      },
    };
    const spawn = { x: PLUNGER_REST.x, y: PLUNGER_REST.y - 0.01 };
    const game = composeGame(world, { rulesWorld, spawn });
    expect(calls).toContain("getElements"); // the rules read the table
    calls.length = 0;

    start(game);
    expect(calls).toEqual([`addBall ${spawn.x},${spawn.y}`]);
    calls.length = 0;
    // A tap on the plunger launches the resting ball through the same world.
    const tap = { press: true, release: true, cancel: false };
    game.beforeStep(NO_FLIPPER_EDGES, tap, false, NO_GAME_EDGES);
    expect(calls).toEqual(["applyImpulse"]);
  });

  it("merges the session options over the plunger", () => {
    const game = composeGame(new PlanckWorld(), { session: { ballSaveSteps: 0 } });
    start(game);
    game.beforeStep(NO_FLIPPER_EDGES, { ...NO_PLUNGER_EDGES, press: true }, true, NO_GAME_EDGES);
    // The session sees the charge, so it still has the plunger.
    expect(game.session.getSkillPhase()).toBe("frozen");
  });
});

describe("composeGame: the targets", () => {
  it("pays the turns of a ball that crosses the spinner, then tells the hooks and the feedback", () => {
    const world = new PlanckWorld();
    const heard: string[] = [];
    const game = composeGame(world, {
      spawn: { x: 2.55, y: 1.4 }, // in the right orbit lane, above the spinner's line
      hooksFor: (session) => ({
        onSwitch(kind, id, bank) {
          heard.push(`${kind} ${id} at ${session.getScore()}`);
          session.onSwitch(kind, id, bank);
        },
        trySave: (ballId) => session.trySave(ballId),
      }),
      targetFeedback: { onSpin: (id, _rate, lit) => heard.push(`spin ${id} lit ${lit}`) },
    });
    start(game);
    game.afterStep();
    world.applyImpulse(game.session.activeBallId, 0, 3 * ballMass(BALL_RADIUS_M));
    for (let i = 0; i < 60; i++) {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
      world.step(FIXED_DT);
      game.afterStep();
    }
    expect(game.targets.getSpinCount()).toBeGreaterThan(0);
    expect(heard.slice(0, 2)).toEqual([`spinner 730 at ${SPINNER_POINTS}`, "spin 730 lit false"]);
  });
});
