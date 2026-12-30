import { describe, expect, it, vi } from "vitest";

import { isRestingInZone } from "../control/plunger-controller";
import { NO_BALL } from "../game/ball-ledger";
import { BallPaths } from "../game/ball-paths";
import { GameSession, type MultiballRules, type SessionTargets } from "../game/game-session";
import { BestRank, BESTRANK_KEY, MAX_RANK } from "../game/ranks";
import { deriveKickFace, type SwitchKind } from "../game/reactive-elements";
import {
  BUMPER_POINTS,
  NUDGE_COOLDOWN_STEPS,
  ORBIT_POINTS,
  ROLLOVER_POINTS,
  SAUCER_POINTS,
  SELF_START_REST_STEPS,
  SPINNER_POINTS,
} from "../game/tuning";
import type { FlipperSide } from "../input/flipper-input";
import { BALL_RADIUS_M, FIXED_DT, ballMass } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, CollisionEvent, PhysicsWorld, Vec2 } from "../physics/types";
import {
  CHUTE_X,
  PLUNGER_REST,
  PLUNGER_ZONE,
  RESERVED_SPACE,
  SAUCER_RADIUS_M,
  V11_TABLE_SPEC,
} from "../table/spec";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
  type ComposedGame,
  type ComposeOptions,
  type RulesWorld,
} from "./compose-game";
import { madeUpHit, TableWithHits } from "./table-with-hits";
import { promoteToTop } from "./top-rank";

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
  watch("missions", game.missions, ["tick"]);
  watch("multiball", game.multiball, ["tick"]);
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
      "multiball.tick(false,false)",
      "missions.tick(false)",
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
      "multiball.tick(false,false)",
      "missions.tick(false)",
    ]);
  });

  it("leaves the missions out with missionRules: false, and nothing else", () => {
    const game = composeGame(new PlanckWorld(), { missionRules: false });
    const calls = recordCalls(game);
    game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
    expect(calls).toEqual([
      "controller.update()",
      "plunger.applyEdges(false,false,false,false,-1)",
      "plunger.update()",
      "session.tick()",
    ]);
  });

  it("leaves the clock of the multiball out with lockRules: false, and nothing else", () => {
    const game = composeGame(new PlanckWorld(), { lockRules: false });
    const calls = recordCalls(game);
    game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
    expect(calls).toEqual([
      "controller.update()",
      "plunger.applyEdges(false,false,false,false,-1)",
      "plunger.update()",
      "session.tick()",
      "missions.tick(false)",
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

describe("composeGame: the switch of the mission rules (10 D-34)", () => {
  it.each([
    ["on by default", {}, true],
    ["off when told to", { missionRules: false }, false],
    ["off without the rules of the targets", { targetRules: false }, false],
    [
      "off without the rules of the targets, even when asked for",
      { targetRules: false, missionRules: true },
      false,
    ],
  ])("%s", (_, options: ComposeOptions, on) => {
    expect(composeGame(new PlanckWorld(), options).missionRules).toBe(on);
  });

  it("off on a table without a saucer, even when asked for", () => {
    const v11 = (): PlanckWorld => new PlanckWorld({ table: V11_TABLE_SPEC });
    expect(composeGame(v11()).missionRules).toBe(false);
    expect(composeGame(v11(), { missionRules: true }).missionRules).toBe(false);
  });
});

describe("composeGame: the switch of the lock rules (11 D-33)", () => {
  it.each([
    ["on by default", {}, true],
    ["on when asked for", { lockRules: true }, true],
    ["off when told to", { lockRules: false }, false],
    [
      "off without the mission rules, even when asked for",
      { missionRules: false, lockRules: true },
      false,
    ],
    [
      "off without the rules of the targets, even when asked for",
      { targetRules: false, lockRules: true },
      false,
    ],
  ])("%s", (_, options: ComposeOptions, on) => {
    expect(composeGame(new PlanckWorld(), options).lockRules).toBe(on);
  });

  it("off on a table without a saucer, even when asked for", () => {
    const world = new PlanckWorld({ table: V11_TABLE_SPEC });
    expect(composeGame(world, { missionRules: true, lockRules: true }).lockRules).toBe(false);
  });

  it("the session asks the rules of the multiball only with the switch on", () => {
    const attach = vi.spyOn(GameSession.prototype, "attachMultiball");
    try {
      composeGame(new PlanckWorld(), { lockRules: false });
      expect(attach).not.toHaveBeenCalled();
      const { multiball } = composeGame(new PlanckWorld());
      expect(attach.mock.calls).toEqual([[multiball]]);
    } finally {
      attach.mockRestore();
    }
  });
});

describe("composeGame: the switch of the rules of the finale (12 D-31)", () => {
  it.each([
    ["off by default", {}, false],
    ["on when asked for", { finaleRules: true }, true],
    ["off when told to", { finaleRules: false }, false],
    [
      "off without the rules of the lock, even when asked for",
      { lockRules: false, finaleRules: true },
      false,
    ],
    [
      "off without the mission rules, even when asked for",
      { missionRules: false, finaleRules: true },
      false,
    ],
    [
      "off without the rules of the targets, even when asked for",
      { targetRules: false, finaleRules: true },
      false,
    ],
  ])("%s", (_, options: ComposeOptions, on) => {
    expect(composeGame(new PlanckWorld(), options).finaleRules).toBe(on);
  });

  it("off on a table without a saucer, even when asked for", () => {
    const world = new PlanckWorld({ table: V11_TABLE_SPEC });
    const asked = { missionRules: true, lockRules: true, finaleRules: true };
    expect(composeGame(world, asked).finaleRules).toBe(false);
  });

  it.each([
    ["with the switch on", { finaleRules: true }, "firstLight"],
    ["never with the switch off", { finaleRules: false }, "mission"],
    ["never without the rules of the lock", { lockRules: false, finaleRules: true }, "mission"],
  ])("Dawnwarden lights First Light %s (12-06)", (_, options: ComposeOptions, use) => {
    const game = composeGame(new PlanckWorld(), options);
    start(game);
    const { firstLight } = game.multiball;
    expect(firstLight.isLit(), "at rank 1").toBe(false);
    promoteToTop(game.ranks);
    expect(firstLight.isLit()).toBe(use === "firstLight");
    expect(game.multiball.getSaucerUse()).toBe(use);
  });

  it("the session asks one object, the rules of the multiball, with the switch on too", () => {
    const attach = vi.spyOn(GameSession.prototype, "attachMultiball");
    try {
      const { multiball } = composeGame(new PlanckWorld(), { finaleRules: true });
      expect(attach.mock.calls).toEqual([[multiball]]);
    } finally {
      attach.mockRestore();
    }
  });
});

describe("composeGame: the ranks of the game (12-04)", () => {
  it("are the one ladder that the missions show and the first jackpot climbs", () => {
    const { ranks, missions, multiball } = composeGame(new PlanckWorld());
    missions.onGameStart();
    expect([ranks.getRank(), missions.getRank()]).toEqual([1, 1]);
    expect(ranks.promote()).toBe(true);
    expect(missions.getRank()).toBe(2);
    expect((multiball as unknown as { ranks: unknown }).ranks).toBe(ranks);
  });

  it("bring a harness to the top rank after the start step, which sets them back", () => {
    const game = composeGame(new PlanckWorld());
    start(game);
    for (let i = 0; i < 4; i++) expect(game.ranks.promote()).toBe(true);
    expect(game.missions.getRank()).toBe(MAX_RANK);
    expect(game.ranks.promote()).toBe(false);
  });
});

describe("composeGame: the session tells the targets first, then the missions (10 D-07)", () => {
  /** What the session of a game is told to call. */
  function attached(options: ComposeOptions) {
    const attach = vi.spyOn(GameSession.prototype, "attachTargets");
    try {
      const game = composeGame(new PlanckWorld(), options);
      const [heard] = attach.mock.calls[0] ?? [];
      if (!heard) throw new Error("nothing attached");
      return { game, heard };
    } finally {
      attach.mockRestore();
    }
  }

  it.each([
    // The multiball decides what a catch is used for, so it hears of it before them (11 D-07).
    ["all three", {}, ["targets", "multiball", "missions"]],
    ["all three with finaleRules", { finaleRules: true }, ["targets", "multiball", "missions"]],
    ["the two without lockRules", { lockRules: false }, ["targets", "missions"]],
  ] as const)("passes every call on to %s, in this order", (_, options, parts) => {
    const { game, heard } = attached(options);
    // Every call of the interface, with its arguments: a new one fails tsc until it is here.
    // The multiplier is a question and has one answer (below).
    type Told = Exclude<keyof SessionTargets, "getBonusMultiplier">;
    const calls: { [K in Told]: Parameters<SessionTargets[K]> } = {
      onGameStart: [],
      onServe: [],
      onReServe: [],
      onBallLost: [],
      onTilt: [],
      onGameOver: [],
      onSwitch: ["bumper", 200, 7],
    };
    for (const name of Object.keys(calls) as Told[]) {
      const order: string[] = [];
      for (const part of ["missions", "multiball", "targets"] as const) {
        const listener: SessionTargets = game[part];
        vi.spyOn(listener, name).mockImplementation((...args: unknown[]) => {
          order.push(`${part}(${args.join()})`);
        });
      }
      (heard[name] as (...args: unknown[]) => void)(...calls[name]);
      const args = calls[name].join();
      expect(order, name).toEqual(parts.map((part) => `${part}(${args})`));
    }
  });

  it.each([
    ["", {}],
    [" without lockRules too", { lockRules: false }],
  ])("answers with the multiplier of the missions%s: the rank, 1 before a game", (_, options) => {
    const { game, heard } = attached(options);
    expect(game.targets.getBonusMultiplier()).toBe(1);
    expect([game.missions.getRank(), heard.getBonusMultiplier()]).toEqual([0, 1]);
    for (const rank of [1, 2, 3, 4, 5]) {
      vi.spyOn(game.missions, "getRank").mockReturnValue(rank);
      expect(heard.getBonusMultiplier()).toBe(rank);
    }
  });

  it("attaches the targets alone without the mission rules", () => {
    const { game, heard } = attached({ missionRules: false });
    expect(heard).toBe(game.targets);
  });

  it("reads the best rank from the option, and has none by default", () => {
    const bestRank = new BestRank(null);
    bestRank.submit(4);
    expect(composeGame(new PlanckWorld(), { bestRank }).missions.getBestRank()).toBe(4);
    expect(composeGame(new PlanckWorld()).missions.getBestRank()).toBe(0);
  });

  it.each([
    ["stores the rank of a completed mission", {}, 10, [[BESTRANK_KEY, "2"]]],
    ["stores nothing for a game that stays at rank 1", {}, 9, []],
    ["stores nothing without the mission rules", { missionRules: false }, 10, []],
  ])("%s", (_, options: ComposeOptions, bumpers, stored) => {
    const writes: string[][] = [];
    const bestRank = new BestRank({
      getItem: () => null,
      setItem: (key, value) => void writes.push([key, value]),
    });
    const { session } = composeGame(new PlanckWorld(), { bestRank, ...options });
    session.onStart();
    session.onSwitch("saucer", 750);
    for (let i = 0; i < bumpers; i++) session.onSwitch("bumper", 200);
    expect(writes).toEqual(stored);
  });
});

describe("composeGame: the bonus of a ball (BONUS-01, 10 D-26, D-27, D-34)", () => {
  /** The tally of a ball that completed Stoke the Coils and hit one part of each kind. */
  function tallyOf(options: ComposeOptions) {
    const { session } = composeGame(new PlanckWorld(), options);
    session.onStart();
    session.onSwitch("saucer", 750);
    for (let i = 0; i < 10; i++) session.onSwitch("bumper", 200);
    session.onSwitch("lane", 500);
    session.onSwitch("target", 720);
    session.onSwitch("spinner", 730);
    session.onSwitch("orbit", 740);
    (session as unknown as { endTurn(): void }).endTurn();
    const { rows, places, multiplier, total, kinds } = session.getBonusTally();
    return { rows, places, multiplier, total, kinds: kinds.slice(0, rows) };
  }

  it("counts the parts and multiplies by the rank", () => {
    expect(tallyOf({})).toEqual({
      rows: 4,
      places: 5,
      multiplier: 2,
      total: 2 * (2000 + 1000 + 100 + 2000),
      kinds: ["inlanes", "targets", "spins", "orbits"],
    });
  });

  it.each([
    ["the mission rules", { missionRules: false }],
    ["the rules of the targets", { targetRules: false }],
  ])("is the bonus of Phase 9 without %s", (_, options: ComposeOptions) => {
    expect(tallyOf(options)).toEqual({
      rows: 1,
      places: 1,
      multiplier: 1,
      total: 2000,
      kinds: ["inlanes"],
    });
  });

  it("takes the switch from the mission rules alone, not from the session options", () => {
    const session = { countParts: true } as NonNullable<ComposeOptions["session"]>;
    expect(tallyOf({ missionRules: false, session }).rows).toBe(1);
  });
});

describe("composeGame: the session says when the clock of a mission runs (10 D-10, MISS-04)", () => {
  const { center } = RESERVED_SPACE.saucer;
  /** 1 cm outside the capture radius, right above the cup: the ball falls in by itself. */
  const ABOVE_CUP = { x: center.x, y: center.y - SAUCER_RADIUS_M - 0.01 };

  function serveAt(spawn: Vec2, options: ComposeOptions = {}) {
    const world = new PlanckWorld();
    const game = composeGame(world, { spawn, ...options });
    const step = (): void => {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
      world.step(FIXED_DT);
      game.afterStep();
    };
    const until = (done: () => boolean, cap: number): void => {
      for (let i = 0; !done(); i++) {
        if (i >= cap) throw new Error(`not done after ${cap} steps`);
        step();
      }
    };
    start(game);
    return { game, step, until };
  }

  it("the clock stands for the whole hold, and the first step after the eject takes one", () => {
    const { game, step, until } = serveAt(ABOVE_CUP);
    const { missions, session } = game;
    until(() => session.isBallHeld(), 60);
    let held = 0;
    for (; session.isBallHeld(); held++) {
      if (held > 1200) throw new Error("the ball never left the cup");
      expect([missions.getStepsLeft(), missions.getSecondsLeft()]).toEqual([4800, 40]);
      step();
    }
    expect(held).toBeGreaterThanOrEqual(120);
    // The step of the eject counted nothing yet.
    expect(missions.getStepsLeft()).toBe(4800);
    step();
    expect(missions.getStepsLeft()).toBe(4799);
  });

  it.each([
    [true, true, false],
    [true, false, true],
    [false, true, false],
    [false, false, false],
  ])(
    "with lockRules: one ball says %s, multiball active %s, so the clock runs: %s (11 D-25)",
    (oneBall, active, runs) => {
      const { missions, multiball, session, beforeStep } = composeGame(new PlanckWorld(), {
        lockRules: true,
      });
      vi.spyOn(session, "isMissionClockRunning").mockReturnValue(oneBall);
      vi.spyOn(multiball, "isActive").mockReturnValue(active);
      const tick = vi.spyOn(missions, "tick");
      beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
      expect(tick.mock.calls).toEqual([[runs]]);
    },
  );

  it("control: a clock that always runs has lost the hold by then", () => {
    const { game, step, until } = serveAt(ABOVE_CUP);
    const { missions, session } = game;
    const tick = missions.tick.bind(missions);
    missions.tick = () => tick(true);
    until(() => session.isBallHeld(), 60);
    for (let i = 0; i < 100; i++) step();
    expect(session.isBallHeld()).toBe(true);
    expect(missions.getStepsLeft()).toBe(4700);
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
      setElementEnabled: (id, enabled) => world.setElementEnabled(id, enabled),
      holdBall: (id, x, y) => world.holdBall(id, x, y),
      releaseBall: (id, vx, vy) => world.releaseBall(id, vx, vy),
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

/**
 * R1-IN-01: hooks around the session that forget a held ball do not compile. With them the
 * session took the ball in the cup for one in play, and the ball search kicked it. Without
 * `onRelease` it would hold the ball for good.
 *
 * `tsc` fails at the line of a hook that became optional. Each has a line of its own
 * (R2-IN-02) and is asked for by name, so another required hook changes nothing here
 * (09-REVIEW IN-03).
 */
type Hooks = ReturnType<NonNullable<ComposeOptions["hooksFor"]>>;
type IsRequired<K extends keyof Hooks> = object extends Pick<Hooks, K> ? false : true;
const holdIsRequired: IsRequired<"onHold"> = true;
const releaseIsRequired: IsRequired<"onRelease"> = true;
void [holdIsRequired, releaseIsRequired];

describe("composeGame: the targets", () => {
  it("pays the turns of a ball that crosses the spinner, then tells the hooks and the feedback", () => {
    const world = new PlanckWorld();
    const heard: string[] = [];
    const game = composeGame(world, {
      spawn: { x: 2.55, y: 1.4 }, // in the right orbit lane, above the spinner's line
      hooksFor: (session) => ({
        onSwitch(kind, id, bank, ballId) {
          heard.push(`${kind} ${id} at ${session.getScore()}`);
          session.onSwitch(kind, id, bank, ballId);
        },
        trySave: (ballId) => session.trySave(ballId),
        onHold: (ballId) => session.onHold(ballId),
        onRelease: (ballId) => session.onRelease(ballId),
      }),
      targetFeedback: {
        onSpin: (id, _rate, lit) => heard.push(`spin ${id} lit ${lit}`),
        onOrbit: (id) => heard.push(`orbit ${id}`),
      },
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

describe("composeGame: an inlane lights the spinner (COMBO-01, 09 D-10)", () => {
  /** In the left inlane, above its sensor at y 4.6. */
  const ABOVE_INLANE = { x: 0.3, y: 4.3 };
  /** 20 s, far more than a ball needs from there to the drain. */
  const CAP_STEPS = 2400;

  /** Drop ball 1 through the left inlane and stop at the end of the step that scores it. */
  function throughInlane(options: ComposeOptions = {}) {
    const world = new PlanckWorld();
    const game = composeGame(world, { spawn: ABOVE_INLANE, ...options });
    const step = (nudgeLeft = false): void => {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, nudgeLeft });
      world.step(FIXED_DT);
      game.afterStep();
    };
    /** Step until `done`, and hand each step's end to `each` before that. */
    const until = (done: () => boolean, each: () => void = () => {}): void => {
      for (let i = 0; !done(); i++) {
        if (i >= CAP_STEPS) throw new Error(`not done after ${CAP_STEPS} steps`);
        each();
        step();
      }
    };
    start(game);
    until(() => game.session.isInlaneScored(500));
    return { game, step, until, lamp: () => game.targets.getSpinnerLampPhase() };
  }

  it("a ball through the left inlane lights it in the step that scores the inlane", () => {
    const world = new PlanckWorld();
    const game = composeGame(world, { spawn: ABOVE_INLANE });
    start(game);
    let dark = 0;
    while (!game.session.isInlaneScored(500) && dark < CAP_STEPS) {
      expect(game.targets.getSpinnerLampPhase()).toBe("off");
      dark++;
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
      world.step(FIXED_DT);
      game.afterStep();
    }
    expect(dark).toBeGreaterThan(1);
    expect(dark).toBeLessThan(CAP_STEPS);
    expect(game.targets.getSpinnerLampPhase()).toBe("steady");
  });

  it("a tilt puts it out in the same step", () => {
    const { game, step, lamp } = throughInlane();
    for (let nudge = 1; nudge < 4; nudge++) {
      step(true);
      for (let i = 1; i < NUDGE_COOLDOWN_STEPS; i++) step();
    }
    expect(game.session.getState()).toBe("playing");
    expect(lamp()).toBe("steady");
    step(true);
    expect(game.session.getState()).toBe("tilted");
    expect(lamp()).toBe("off");
  });

  it("a lost ball puts it out in the same step", () => {
    const { game, until, lamp } = throughInlane({ session: { ballSaveSteps: 0 } });
    until(
      () => game.session.getState() === "bonus",
      () => expect(lamp()).not.toBe("off"),
    );
    expect(lamp()).toBe("off");
  });

  it("a ball that the save brings back keeps it lit", () => {
    const { game, until, lamp } = throughInlane();
    until(() => game.session.getReserveCount() === 1);
    expect(lamp()).not.toBe("off");
  });

  it("does nothing with targetRules: false", () => {
    const { step, lamp } = throughInlane({ targetRules: false });
    expect(lamp()).toBe("off");
    step();
    expect(lamp()).toBe("off");
  });
});

describe("composeGame: orbit shots (ORB-01, 09 D-11)", () => {
  /** Just above the left bat at rest. */
  const ABOVE_BAT = { x: 1.0, y: 5.2 };
  const CAP_STEPS = 2400;

  function serveAt(spawn: Vec2, options: ComposeOptions = {}) {
    const world = new PlanckWorld();
    const game = composeGame(world, { spawn, ...options });
    const step = (): void => {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
      world.step(FIXED_DT);
      game.afterStep();
    };
    start(game);
    return { world, game, step };
  }

  it("a real bat contact lights the orbits, and the ball save's re-serve ends that", () => {
    const { game, step } = serveAt(ABOVE_BAT);
    expect(game.targets.isOrbitLit()).toBe(false);
    let litSteps = 0;
    for (let i = 0; game.session.getReserveCount() === 0; i++) {
      if (i >= CAP_STEPS) throw new Error("the ball never drained");
      step();
      if (game.targets.isOrbitLit()) litSteps++;
    }
    expect(litSteps).toBeGreaterThan(1);
    // The step of the re-serve itself: the ball is back at the spawn, untouched.
    expect(game.targets.isOrbitLit()).toBe(false);
  });

  it("hears no bat with targetRules: false", () => {
    const { game, step } = serveAt(ABOVE_BAT, { targetRules: false });
    let touched = false;
    game.router.register((e) => {
      if (e.elementKind === "flipper") touched = true;
    });
    for (let i = 0; i < 120; i++) {
      step();
      expect(game.targets.isOrbitLit()).toBe(false);
    }
    expect(touched).toBe(true);
  });

  it("a ball sent up the left lane after a bat contact pays, then tells hooks and feedback", () => {
    const heard: string[] = [];
    const { world, game, step } = serveAt(
      { x: 0.35, y: 1.9 },
      {
        hooksFor: (session) => ({
          onSwitch(kind, id, bank, ballId) {
            heard.push(`${kind} ${id} at ${session.getScore()}`);
            session.onSwitch(kind, id, bank, ballId);
          },
          trySave: (ballId) => session.trySave(ballId),
          onHold: (ballId) => session.onHold(ballId),
          onRelease: (ballId) => session.onRelease(ballId),
        }),
        targetFeedback: { onSpin: () => {}, onOrbit: (id) => heard.push(`orbit ${id}`) },
      },
    );
    const bat: CollisionEvent = {
      type: "ball-flipper",
      ballId: game.session.activeBallId,
      elementKind: "flipper",
      elementId: game.rightFlipperId,
      point: { x: 0, y: 0 },
      center: { x: 0, y: 0 },
      normalImpulse: 1,
    };
    vi.spyOn(world, "drainEvents").mockReturnValueOnce([bat]);
    step();
    expect(game.targets.isOrbitLit()).toBe(true);
    world.applyImpulse(game.session.activeBallId, 0, -4 * ballMass(BALL_RADIUS_M));
    for (let i = 0; i < 20; i++) step();
    expect(heard).toEqual([`orbit 740 at ${ORBIT_POINTS}`, "orbit 740"]);
    expect(game.session.getSkillPhase()).toBe("rotating"); // the skill shot did not see it
  });
});

/** The ball the launches below were measured with (m). Another size takes other ways. */
const LAUNCH_BALL_RADIUS_M = 0.1;

describe.skipIf(BALL_RADIUS_M !== LAUNCH_BALL_RADIUS_M)(
  "composeGame: a launch past the spinner (SPIN-02, 09 D-12)",
  () => {
    /** Steps the ball rests on the plunger before the key goes down (1 s). */
    const SETTLE_STEPS = 120;
    /** 10 s, far more than any of these launches needs. */
    const CAP_STEPS = 1200;

    interface Launch {
      /** Score and skill-shot phase right after each spinner turn. */
      readonly spins: readonly { readonly score: number; readonly skillPhase: string }[];
      /** What ended the watch: the first other switch, or the ball back on the plunger. */
      readonly then: string;
      /** The skill-shot phase after that. */
      readonly endPhase: string;
    }

    /** Launch ball 1 with a charge of `hold` steps. */
    function launch(hold: number): Launch {
      const world = new PlanckWorld();
      const spins: { score: number; skillPhase: string }[] = [];
      let then = "";
      const game = composeGame(world, {
        hooksFor: (session) => ({
          onSwitch(kind, id, bank, ballId) {
            const score = session.getScore();
            session.onSwitch(kind, id, bank, ballId);
            if (kind === "spinner") spins.push({ score, skillPhase: session.getSkillPhase() });
            else if (then === "") then = kind;
          },
          trySave: (ballId) => session.trySave(ballId),
          onHold: (ballId) => session.onHold(ballId),
          onRelease: (ballId) => session.onRelease(ballId),
        }),
      });
      const release = SETTLE_STEPS + hold;
      for (let i = 0; then === ""; i++) {
        if (i > CAP_STEPS) throw new Error(`hold ${hold}: neither a switch nor back at rest`);
        game.beforeStep(
          NO_FLIPPER_EDGES,
          { press: i === SETTLE_STEPS, release: i === release, cancel: false },
          i >= SETTLE_STEPS && i < release,
          { ...NO_GAME_EDGES, start: i === 0 },
        );
        world.step(FIXED_DT);
        game.afterStep();
        if (i > release + SETTLE_STEPS && game.session.isBallOnPlunger()) then = "plunger";
      }
      return { spins, then, endPhase: game.session.getSkillPhase() };
    }

    // The launches that reach the line before any switch (09-RESEARCH, "1. Launches"). Hold
    // 51 meets it at x 2.948 and drops back into the chute from there, so its turns do not
    // pay (09-07).
    it("hold 51: back to the plunger without a point, and the shot opens again", () => {
      expect(launch(51)).toEqual({ spins: [], then: "plunger", endPhase: "rotating" });
    });

    it.each([
      [52, "lane", "off"],
      [53, "lane", "off"],
      [54, "slingshot", "off"],
      [55, "slingshot", "off"],
      [56, "slingshot", "off"],
    ])("hold %i: the turns pay and leave the shot frozen, then %s", (hold, then, endPhase) => {
      const run = launch(hold);
      expect(run.spins.length).toBeGreaterThan(0);
      expect(run.spins).toEqual(
        run.spins.map((_, n) => ({ score: SPINNER_POINTS * (n + 1), skillPhase: "frozen" })),
      );
      // The first real switch still ends the shot.
      expect(run.then).toBe(then);
      expect(run.endPhase).toBe(endPhase);
    });
  },
);

describe("composeGame: a bat touch belongs to a ball (MBALL-05, 11 D-31)", () => {
  const { center } = RESERVED_SPACE.saucer;
  /** 1 cm outside the capture radius, right above the cup: a ball falls in by itself. */
  const ABOVE_CUP = { x: center.x, y: center.y - SAUCER_RADIUS_M - 0.01 };
  /** In an orbit lane, 0.1 m below its line. */
  const IN_LEFT_LANE = { x: 0.35, y: 1.85 };
  const IN_RIGHT_LANE = { x: 2.55, y: 1.85 };

  /** Ball A of the game, parked in the left orbit lane, and ball B at `at`. A bat touches both. */
  function twoBalls(at: Vec2, options: ComposeOptions = {}) {
    const world = new TableWithHits();
    const game = composeGame(world, { spawn: IN_LEFT_LANE, ...options });
    const { session, targets } = game;
    const steps = (n: number): void => {
      for (let i = 0; i < n; i++) {
        game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, NO_GAME_EDGES);
        world.step(FIXED_DT);
        game.afterStep();
      }
    };
    /** Send a ball up its lane at 4 m/s: over the orbit line, and not yet at the spinner's. */
    const shoot = (id: BallId): void => {
      const paths = new BallPaths();
      const line = { y: 1.75, minX: 0, maxX: 2.95 };
      let up = 0;
      world.releaseBall(id, 0, -4);
      for (let i = 0; i < 6; i++) {
        paths.update(world.getBalls());
        steps(1);
        const ball = world.getBalls().find((b) => b.id === id);
        if (ball && paths.crossed(ball, line) === "up") up++;
      }
      expect(up, "crossings of the orbit line").toBe(1);
    };

    start(game);
    const a = session.activeBallId;
    world.holdBall(a, IN_LEFT_LANE.x, IN_LEFT_LANE.y); // outside the rules: it stays in play
    const b = world.addBall({ ...at, vx: 0, vy: 0 });
    const bat = game.leftFlipperId;
    world.hits.push(
      madeUpHit("flipper", bat, undefined, a),
      madeUpHit("flipper", bat, undefined, b),
    );
    return { world, game, session, targets, a, b, steps, shoot };
  }

  it("ball A keeps its orbit shot while ball B is caught in the saucer", () => {
    const { session, targets, a, b, steps, shoot } = twoBalls(ABOVE_CUP);
    for (let i = 0; targets.getHeldBallId() !== b; i++) {
      if (i >= 60) throw new Error("ball B never fell into the cup");
      steps(1);
    }
    expect(session.getScore()).toBe(SAUCER_POINTS);
    shoot(a);
    expect(session.getScore()).toBe(SAUCER_POINTS + ORBIT_POINTS);
    // The touch of B went with its catch.
    expect(targets.isOrbitLit()).toBe(false);
  });

  it("ball A keeps its orbit shot while ball B is in the launch chute", () => {
    const { session, targets, a, steps, shoot } = twoBalls(PLUNGER_REST);
    steps(10);
    expect(session.getScore()).toBe(0);
    shoot(a);
    expect(session.getScore()).toBe(ORBIT_POINTS);
    expect(targets.isOrbitLit()).toBe(false);
  });

  /** Ball B in the right lane hits a bumper, then A and B go up through their lanes. */
  function bumperThenOrbits(options: ComposeOptions = {}) {
    const { world, session, a, b, steps, shoot } = twoBalls(IN_RIGHT_LANE, options);
    world.holdBall(b, IN_RIGHT_LANE.x, IN_RIGHT_LANE.y);
    steps(1);
    world.hits.push(madeUpHit("bumper", 200, undefined, b));
    steps(1);
    expect(session.getScore()).toBe(BUMPER_POINTS);
    /** What the shot of a ball pays. */
    const pays = (id: BallId): number => {
      const before = session.getScore();
      shoot(id);
      return session.getScore() - before;
    };
    return { ofA: pays(a), ofB: pays(b) };
  }

  it("a bumper that ball B hits ends the shot of B and leaves ball A its own", () => {
    const { ofA, ofB } = bumperThenOrbits();
    expect(ofA).toBe(ORBIT_POINTS);
    expect(ofB).toBe(0);
  });

  it("control: hooks that drop the ball take the shot of ball A away too", () => {
    const dropTheBall: ComposeOptions["hooksFor"] = (session) => ({
      onSwitch: (kind, id, bank) => session.onSwitch(kind, id, bank, NO_BALL),
      trySave: (ballId) => session.trySave(ballId),
      onHold: (ballId) => session.onHold(ballId),
      onRelease: (ballId) => session.onRelease(ballId),
    });
    const { ofA, ofB } = bumperThenOrbits({ hooksFor: dropTheBall });
    expect(ofA).toBe(0);
    expect(ofB).toBe(0);
  });

  it("every switch names its ball, and a turn of the spinner names none", () => {
    const { world, targets, a, b, steps, shoot } = twoBalls(ABOVE_CUP);
    const heard: Partial<Record<SwitchKind, BallId[]>> = {};
    const hear = targets.onSwitch.bind(targets);
    vi.spyOn(targets, "onSwitch").mockImplementation((kind, elementId, ballId) => {
      (heard[kind] ??= []).push(ballId);
      hear(kind, elementId, ballId);
    });
    const sling = world.getElements().find((el) => el.id === 300);
    const face = sling && deriveKickFace(sling);
    if (!face) throw new Error("the table has no left sling");
    const onFace = { x: (face.ax + face.bx) / 2, y: (face.ay + face.by) / 2 };
    world.hits.push(
      madeUpHit("bumper", 200, undefined, a),
      madeUpHit("slingshot", 300, onFace, a),
      madeUpHit("rollover", 401, undefined, a),
      madeUpHit("lane", 500, undefined, a),
      madeUpHit("target", 720, { x: 0.07, y: 2.28 }, a),
    );
    for (let i = 0; targets.getHeldBallId() !== b; i++) {
      if (i >= 60) throw new Error("ball B never fell into the cup");
      steps(1);
    }
    world.hits.push(madeUpHit("flipper", 0, undefined, a));
    steps(1);
    shoot(a);
    // Down through the right lane, over the spinner alone.
    world.holdBall(a, IN_RIGHT_LANE.x, 1.5);
    steps(1);
    world.releaseBall(a, 0, 7);
    steps(20);

    expect(heard.spinner?.length).toBeGreaterThan(0);
    expect(new Set(heard.spinner)).toEqual(new Set([NO_BALL]));
    expect({ ...heard, spinner: [] }).toEqual({
      bumper: [a],
      slingshot: [a],
      rollover: [a],
      lane: [a],
      target: [a],
      saucer: [b],
      orbit: [a],
      spinner: [],
    });
  });
});

/** Rules of a multiball that a test sets by hand, and what they were told. */
class HandRules implements MultiballRules {
  running = true;
  saved = true;
  readonly left: number[] = [];

  isRunning(): boolean {
    return this.running;
  }
  isDrainSaved(): boolean {
    return this.saved;
  }
  onBallsLeft(left: number): void {
    this.left.push(left);
  }
}

describe("composeGame: a saved ball waits in a queue and starts by itself (11 D-15, D-16)", () => {
  /**
   * A started game on the real table with `rules`, its first ball at rest on the plunger. `rules`
   * stand in for those of the lock, which are off.
   */
  function withRules(rules: HandRules, options: ComposeOptions = {}) {
    const world = new TableWithHits();
    const game = composeGame(world, {
      session: { ballSaveSteps: 0 },
      lockRules: false,
      ...options,
    });
    game.session.attachMultiball(rules);
    /** The top of a step alone, with the launch key as given. */
    const top = (key: { press?: boolean; release?: boolean } = {}, held = false): void =>
      game.beforeStep(NO_FLIPPER_EDGES, { ...NO_PLUNGER_EDGES, ...key }, held, NO_GAME_EDGES);
    const bottom = (): void => {
      world.step(FIXED_DT);
      game.afterStep();
    };
    const steps = (n: number): void => {
      for (let i = 0; i < n; i++) {
        top();
        bottom();
      }
    };
    const drain = (id: BallId): void =>
      void world.hits.push(madeUpHit("drain", 600, undefined, id));
    start(game);
    bottom();
    return { world, game, session: game.session, plunger: game.plunger, top, bottom, steps, drain };
  }

  it("tracer: the only ball drains, is fed on that step and starts after 12 ticks of rest", () => {
    const { session, plunger, top, bottom, steps, drain } = withRules(new HandRules());
    steps(200); // the first ball has started by itself and is on its way
    const first = session.activeBallId;
    expect(session.getBallRole(first)).toBe("inPlay");
    const launches = plunger.getSelfLaunchCount();
    drain(first);
    steps(1);
    expect(session.getState()).toBe("playing");
    expect(session.getBall()).toBe(1);
    expect(session.getBallCount()).toBe(1);
    expect(session.getOwedBalls()).toBe(0);
    const second = session.activeBallId;
    expect(second).not.toBe(first);
    expect(session.getBallRole(second)).toBe("plunger");
    expect(session.getDrainCount()).toBe(1);
    expect(session.getSaveCount()).toBe(1);
    expect(session.getReserveCount()).toBe(1);
    expect(session.getLastSaveKind()).toBe("backstop");
    expect(session.getLastSaveStep()).toBe(session.getStep());

    for (let i = 1; i <= SELF_START_REST_STEPS; i++) {
      expect(plunger.getSelfLaunchCount(), `before tick ${i}`).toBe(launches);
      top();
      if (i < SELF_START_REST_STEPS) bottom();
    }
    expect(plunger.getSelfLaunchCount()).toBe(launches + 1);
    expect(plunger.getReleaseCount()).toBe(0);
    bottom();
    steps(200);
    expect(session.getBallRole(second)).toBe("inPlay");
    expect(plunger.getSelfLaunchCount()).toBe(launches + 1);
  });

  it("shows no hint for a ball that starts by itself", () => {
    const { session, plunger, steps, drain } = withRules(new HandRules());
    steps(200);
    drain(session.activeBallId);
    const launches = plunger.getSelfLaunchCount();
    for (let i = 0; plunger.getSelfLaunchCount() === launches; i++) {
      if (i > 60) throw new Error("the ball did not start");
      steps(1);
      expect(session.isBallOnPlunger()).toBe(false);
    }
  });

  /** The balls of the chute, the upper one first. */
  const inChute = (world: PhysicsWorld) =>
    world
      .getBalls()
      .filter((b) => b.x + b.radius >= CHUTE_X)
      .sort((p, q) => p.y - q.y);

  /** Two balls that lie in the chute, one on the other, and every start as it comes. */
  function twoInChute(fall: boolean) {
    const rig = withRules(new HandRules());
    const { world, session, plunger, steps } = rig;
    const feed = (session as unknown as { feedBall(): BallId }).feedBall.bind(session);
    if (fall) {
      // The second one falls in from the open top while the first one waits.
      const id = feed();
      world.holdBall(id, PLUNGER_REST.x, 2.5);
      world.releaseBall(id, 0, 0);
    } else feed();
    const starts: { id: BallId; upper: BallId; rest: number; others: number }[] = [];
    let rest = 0;
    const launchFull = plunger.launchFull.bind(plunger);
    vi.spyOn(plunger, "launchFull").mockImplementation((id) => {
      const chute = inChute(world);
      const launched = launchFull(id);
      if (launched) {
        starts.push({ id, upper: chute[0]?.id ?? NO_BALL, rest, others: chute.length - 1 });
      }
      return launched;
    });
    /** Steps, with the ticks in a row on which every ball of the chute lay still. */
    const watch = (n: number): void => {
      for (let i = 0; i < n; i++) {
        const chute = inChute(world);
        const still = chute.length > 0 && chute.every((b) => isRestingInZone(b, PLUNGER_ZONE));
        rest = still ? rest + 1 : 0;
        steps(1);
      }
    };
    return { ...rig, starts, watch };
  }

  it.each([
    ["one fed onto the other", false],
    ["one that falls in onto the other", true],
  ])("two balls in the chute, %s: the upper one starts, then the lower one", (_, fall) => {
    const { world, session, starts, watch } = twoInChute(fall);
    for (let i = 0; starts.length < 2; i++) {
      if (i > 1200) throw new Error(`${starts.length} of 2 balls started`);
      watch(1);
    }
    expect(starts.map(({ id, upper }) => id === upper)).toEqual([true, true]);
    expect(starts.map(({ others }) => others)).toEqual([1, 0]);
    expect(starts.map(({ rest }) => rest)).toEqual([SELF_START_REST_STEPS, SELF_START_REST_STEPS]);
    expect(new Set(starts.map(({ id }) => id)).size).toBe(2);
    watch(90);
    expect(inChute(world)).toEqual([]);
    expect(starts.map(({ id }) => session.getBallRole(id))).toEqual(["inPlay", "inPlay"]);
  });

  it("RED control: with the lower one first neither leaves the chute within 600 steps", () => {
    const { world, session, plunger, starts, watch } = twoInChute(false);
    const choose = session.getSelfStartBallId.bind(session);
    vi.spyOn(session, "getSelfStartBallId").mockImplementation(() =>
      choose() === NO_BALL ? NO_BALL : (inChute(world).at(-1)?.id ?? NO_BALL),
    );
    for (let i = 0; i < 600; i++) {
      watch(1);
      expect(inChute(world), `step ${i}`).toHaveLength(2);
    }
    expect(starts.length).toBeGreaterThan(0);
    expect(starts.some(({ id, upper }) => id === upper)).toBe(false);
    expect(plunger.getSelfLaunchCount()).toBe(starts.length);
  });

  it.each([
    ["while the multiball runs", true],
    ["after it has ended", false],
  ])("the launch key does nothing to a saved ball %s", (_, running) => {
    const rules = new HandRules();
    const { world, session, plunger, top, bottom, steps, drain } = withRules(rules);
    steps(200);
    drain(session.activeBallId);
    steps(1);
    rules.running = running;
    const y = world.getBalls()[0]?.y ?? NaN;
    const launches = plunger.getSelfLaunchCount();
    top({ press: true }, true);
    bottom();
    for (let i = 0; i < 5; i++) {
      top({}, true);
      bottom();
    }
    top({ release: true });
    bottom();
    expect(plunger.getReleaseCount()).toBe(1);
    expect(world.getBalls()[0]?.vy).toBe(0);
    expect(world.getBalls()[0]?.y).toBeCloseTo(y, 1);
    // It starts by itself all the same, at full strength.
    for (let i = 0; plunger.getSelfLaunchCount() === launches; i++) {
      if (i > SELF_START_REST_STEPS) throw new Error("the ball did not start");
      steps(1);
    }
  });

  it("rules that always say no change nothing: one game with and without them, step by step", () => {
    const rules = new HandRules();
    rules.running = false;
    rules.saved = false;
    const [alone, asked] = [false, true].map((attach) => {
      const world = new PlanckWorld();
      const game = composeGame(world, { lockRules: false });
      if (attach) game.session.attachMultiball(rules);
      /** Everything the two games are compared by, written over on each step. */
      const now: (string | number | boolean)[] = [];
      const step = (i: number, press: boolean, release: boolean, held: boolean): void => {
        const flip = i % 150;
        game.beforeStep(
          {
            leftPress: flip === 0,
            rightPress: flip === 0,
            leftRelease: flip === 20,
            rightRelease: flip === 20,
          },
          { press, release, cancel: false },
          held,
          { ...NO_GAME_EDGES, start: i === 0, nudgeLeft: i % 400 === 0, nudgeUp: i % 700 === 0 },
        );
        world.step(FIXED_DT);
        game.afterStep();
        const { session, plunger } = game;
        now.length = 0;
        now.push(session.getState(), session.getScore(), session.getBall());
        now.push(session.activeBallId, session.isBallOnPlunger(), session.isBallInPlay());
        now.push(session.getSaveLampPhase(), session.getSkillPhase(), plunger.getCharge());
        for (const b of world.getBalls()) now.push(b.id, b.x, b.y, b.vx, b.vy, b.angle);
        for (const f of world.getFlippers()) now.push(f.angle);
      };
      return { game, now, step };
    });
    if (!alone || !asked) throw new Error("two games are needed");
    const { session, plunger } = alone.game;
    let charged = -1;
    let differs = -1;
    for (let i = 0; i < 40_000 && (i === 0 || session.getState() !== "game-over"); i++) {
      const press = charged < 0 && session.isBallOnPlunger();
      if (press) charged = 0;
      const release = charged >= 60 + 10 * session.getBall();
      const held = charged >= 0 && !release;
      alone.step(i, press, release, held);
      asked.step(i, press, release, held);
      if (release) charged = -1;
      else if (held) charged++;
      if (alone.now.length !== asked.now.length || alone.now.some((v, k) => v !== asked.now[k])) {
        differs = i;
        break;
      }
    }
    expect(differs, "the first step that differs").toBe(-1);
    expect(session.getState()).toBe("game-over");
    expect(session.getDrainCount()).toBeGreaterThanOrEqual(3);
    expect(plunger.getReleaseCount()).toBeGreaterThanOrEqual(3);
    expect(asked.game.plunger.getSelfLaunchCount()).toBe(0);
    expect(rules.left).toEqual([]);
  }, 30_000); // a whole game, twice

  it("the lit time of the spinner stands only while a ball is held and none is in play", () => {
    const { game, session, steps } = withRules(new HandRules());
    const holds = (game.targets as unknown as { holds: { isBallHeld(): boolean } }).holds;
    steps(200);
    const first = session.activeBallId;
    expect([session.isBallInPlay(), holds.isBallHeld()]).toEqual([true, false]);
    session.onHold(first);
    expect([session.isBallInPlay(), holds.isBallHeld()]).toEqual([false, true]);
    (session as unknown as { feedBall(): void }).feedBall();
    expect(holds.isBallHeld(), "the second one lies on the plunger").toBe(true);
    session.onRelease(session.activeBallId); // as if it were in play
    expect(session.isBallInPlay()).toBe(true);
    expect(holds.isBallHeld()).toBe(false);
  });
});
