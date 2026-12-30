/**
 * The one composition of the game (09 D-34, 07 IN-10): flipper controller,
 * plunger, collision bus, flipper gate, session, reactive elements, the targets
 * of Phase 9, the missions of Phase 10 and the lock and multiball of Phase 11, in the
 * order the browser needs, plus the bodies of the two fixed-step hooks.
 *
 * `src/sandbox/main.ts` and every test that plays a whole game build it here, so
 * a part that is wired here is in all of them. What needs a device stays with the
 * caller: the world, the input latches, the render loop and the presentation.
 * Nothing in this file touches the DOM or the engine.
 *
 * Use it like this:
 * - build the world, then `composeGame(world, options)`, before the first ball;
 * - register further bus listeners on the returned `router`: they run after the
 *   session's and the rules' own;
 * - call `beforeStep(...)` at the top of each fixed step with the edges drained
 *   for that step, and `afterStep()` right after `world.step()`.
 *
 * Both run 120 times a second in the browser. They read the pooled edge views of
 * the inputs and create no object, array or closure (T-09-02).
 */

import { CollisionRouter } from "../app/collision-router";
import { FlipperController } from "../control/flipper-controller";
import { PlungerController } from "../control/plunger-controller";
import { NO_BALL } from "../game/ball-ledger";
import {
  GameSession,
  type FlipperGate,
  type GameSessionOptions,
  type SessionTargets,
} from "../game/game-session";
import { Missions } from "../game/missions";
import { Multiball } from "../game/multiball";
import { BestRank, Ranks, type BestRankSink } from "../game/ranks";
import { ReactiveElements, type ReactiveFeedback, type RuleHooks } from "../game/reactive-elements";
import { TableTargets, type TargetFeedback } from "../game/table-targets";
import type { FlipperSide, InputEdges } from "../input/flipper-input";
import type { GameEdges } from "../input/game-input";
import type { PlungerEdges } from "../input/plunger-input";
import type { PhysicsWorld, Vec2 } from "../physics/types";
import { PLUNGER_REST } from "../table/spec";

/** What the plunger, the session and the rules may do to the world, minus stepping it. */
export type RulesWorld = Pick<
  PhysicsWorld,
  | "addBall"
  | "removeBall"
  | "getBalls"
  | "getElements"
  | "applyImpulse"
  | "setElementEnabled"
  | "holdBall"
  | "releaseBall"
>;

/** What a caller may set; the defaults are the browser's game without its devices. */
export interface ComposeOptions {
  /** Session options, merged over `{ plunger }`. What the bonus counts follows `missionRules`. */
  readonly session?: Omit<GameSessionOptions, "countParts">;
  /** Serve point of every ball (m). Default: `PLUNGER_REST`. */
  readonly spawn?: Vec2;
  /** Whether a side's key is down right now, for the re-press on enable. Default: none held. */
  readonly isHeld?: (side: FlipperSide) => boolean;
  /** Where registered hits are reported for presentation. Default: nowhere. */
  readonly feedback?: ReactiveFeedback;
  /** Where the scored hits of the new targets are reported for presentation. Default: nowhere. */
  readonly targetFeedback?: TargetFeedback;
  /**
   * Whether the rules of the new targets run. Default: true. Off only in the second
   * replay run (`replay-v11.test.ts`): a turning spinner or an orbit shot would change the
   * stored score.
   */
  readonly targetRules?: boolean;
  /**
   * Whether the missions, the ranks and what they bring run (10 D-34). Default: true. Off in
   * every replay of the sets `v1.1` and `v1.1-targets`, on in the one of `v1.1-missions`. Off
   * means: no mission, every hold 120 steps, no targets, spins or orbits in the bonus, no
   * multiplier and no best rank written.
   * It is also off with `targetRules: false` and on a table without a saucer, because only a
   * catch starts a mission.
   */
  readonly missionRules?: boolean;
  /**
   * Whether the rules of Phase 11 run: lock, multiball and jackpot (11 D-33). Off means a game
   * with one ball, as in Phase 10. Every replay of the closed sets sets it to false by name.
   * It is also off without the mission rules (see `missionRules`) and so on a table without a
   * saucer, because the saucer locks the ball.
   *
   * Default: true, since the scripted players were measured with these rules (11-12).
   */
  readonly lockRules?: boolean;
  /**
   * Whether the rules of the finale, First Light, run (12 D-31). Off means a game as in Phase 11.
   * Every replay of the closed sets sets it to false by name.
   * It is also off without the rules of the lock (see `lockRules`), because First Light starts at
   * the saucer and plays with two balls.
   *
   * Default: false, until the scripted players have been measured with these rules (12-12). A test
   * of the finale asks for them by name.
   */
  readonly finaleRules?: boolean;
  /**
   * The best rank (RANK-03, 10 D-25). It is offered each rank on the step of the promotion.
   * Default: one that knows of no earlier rank and forgets its own with the page. With the
   * mission rules off nothing is offered to it, and `Missions.getBestRank()` stays 0.
   */
  readonly bestRank?: BestRankSink;
  /**
   * The rule hooks of the reactive elements and the targets. Default: the session itself. Hooks
   * that wrap it have to pass every call on, or the session does not know of a held ball.
   */
  readonly hooksFor?: (session: GameSession) => RuleHooks;
  /**
   * The world as the plunger, the session and the rules see it, for a caller that
   * watches their calls. Default: `world`. The flipper controller and the router
   * always get `world` itself.
   */
  readonly rulesWorld?: RulesWorld;
}

/** The composed game. The two step functions are closures: pass them on freely. */
export interface ComposedGame {
  readonly controller: FlipperController;
  readonly plunger: PlungerController;
  readonly router: CollisionRouter;
  readonly session: GameSession;
  readonly reactive: ReactiveElements;
  /** The rules of the new targets. With `targetRules: false` they never run and hear nothing. */
  readonly targets: TableTargets;
  /** The missions and the rank. Without the mission rules they stay idle: no mission, rank 0. */
  readonly missions: Missions;
  /**
   * The rules of the lock, of Double Dawn and of First Light. Without `lockRules` they stay idle
   * and hear nothing. `getSaucerUse()` answers all the same. Without `finaleRules` First Light is
   * never lit.
   */
  readonly multiball: Multiball;
  /**
   * The one ladder that missions and multiball share. For a harness that starts at the top rank:
   * four promotions after the start step, because a start sets the rank back to 1.
   */
  readonly ranks: Ranks;
  /** Whether the mission rules run: `ComposeOptions.missionRules` after its two conditions. */
  readonly missionRules: boolean;
  /** Whether the rules of the lock run: `ComposeOptions.lockRules` after its conditions. */
  readonly lockRules: boolean;
  /** Whether the rules of the finale run: `ComposeOptions.finaleRules` after its conditions. */
  readonly finaleRules: boolean;
  readonly leftFlipperId: number;
  readonly rightFlipperId: number;
  /**
   * The top of a fixed step, before `world.step()`. Drain all three inputs for
   * this step first, and read `plungerHeld` at that moment. The mute edge is not
   * handled here: it is presentation only and belongs to the caller.
   */
  beforeStep(
    flipperEdges: InputEdges,
    plungerEdges: PlungerEdges,
    plungerHeld: boolean,
    gameEdges: GameEdges,
  ): void;
  /**
   * The bottom of a fixed step, after `world.step()`: contacts, kicks, targets, drain
   * and serve.
   */
  afterStep(): void;
}

/** No flipper key pressed or released, for a caller without that input. */
export const NO_FLIPPER_EDGES: InputEdges = Object.freeze({
  leftPress: false,
  leftRelease: false,
  rightPress: false,
  rightRelease: false,
});

/** No plunger edge, for a caller without that input. */
export const NO_PLUNGER_EDGES: PlungerEdges = Object.freeze({
  press: false,
  release: false,
  cancel: false,
});

/** No start, nudge or mute edge, for a caller without that input. */
export const NO_GAME_EDGES: GameEdges = Object.freeze({
  start: false,
  nudgeLeft: false,
  nudgeRight: false,
  nudgeUp: false,
  mute: false,
});

/** Default held state: no key is down. */
const NONE_HELD = (): boolean => false;

/**
 * Serve point: the session parks every ball on the plunger at `PLUNGER_REST`
 * (from the spec), so the player launches each one up the chute with Space. The
 * next ball is served there only when the ball in play hits the drain sensor (on
 * the bus, see `GameSession`), and the drained ball is REMOVED first, so without
 * the rules of the lock at most one ball ever exists. (The rest position lies below
 * `DRAIN_Y`, so a positional check would respawn the parked ball every frame,
 * 03-REVIEW CR-01.)
 */
const BALL_SPAWN: Vec2 = { x: PLUNGER_REST.x, y: PLUNGER_REST.y };

/**
 * One listener for the session, which takes only one: it passes every call on to `first`, then
 * to `second`. The multiplier of the bonus is that of `second`.
 */
function inOrder(first: SessionTargets, second: SessionTargets): SessionTargets {
  return Object.freeze({
    onGameStart(): void {
      first.onGameStart();
      second.onGameStart();
    },
    onServe(): void {
      first.onServe();
      second.onServe();
    },
    onReServe(): void {
      first.onReServe();
      second.onReServe();
    },
    onBallLost(): void {
      first.onBallLost();
      second.onBallLost();
    },
    onTilt(): void {
      first.onTilt();
      second.onTilt();
    },
    onGameOver(): void {
      first.onGameOver();
      second.onGameOver();
    },
    onSwitch(kind, elementId, ballId): void {
      first.onSwitch(kind, elementId, ballId);
      second.onSwitch(kind, elementId, ballId);
    },
    getBonusMultiplier: () => second.getBonusMultiplier(),
  } satisfies SessionTargets);
}

/** Build the game around `world`. Throws when the world has fewer than two bats. */
export function composeGame(world: PhysicsWorld, options: ComposeOptions = {}): ComposedGame {
  const rulesWorld = options.rulesWorld ?? world;
  const isHeld = options.isHeld ?? NONE_HELD;
  const targetRules = options.targetRules ?? true;
  const missionRules =
    targetRules &&
    (options.missionRules ?? true) &&
    world.getElements().some((el) => el.kind === "saucer");
  // The mission rules already ask for the rules of the targets and for a saucer.
  const lockRules = missionRules && (options.lockRules ?? true);
  const finaleRules = lockRules && (options.finaleRules ?? false);

  // ORDER (idle-symmetry fix): build the controller, whose constructor commands
  // motor 0 on every flipper, BEFORE the first ball, so the controller's
  // resting == motor-0 invariant already holds when the first ball is added.
  // TABLE_SPEC mounts use `restPose`, so both bats are built at their droop limit
  // with motor 0: they rest DROOPED in the inverted-V, mirror-symmetric, until a
  // key press (not level; 03-REVIEW IN-03).
  const controller = new FlipperController(world);

  // Plunger (D-07/D-08): engine-agnostic charge controller. It launches only
  // through `applyImpulse`, and only a ball resting in PLUNGER_ZONE.
  const plunger = new PlungerController(rulesWorld);

  // The collision bus (D-11): one router over the world's pooled event drain,
  // dispatched once per fixed step at the loop's post-step seam. Built before
  // the session so it can listen for the drain from the start.
  const router = new CollisionRouter(world);

  // Side -> flipper-id mapping (D-09/D-10): the physically-LEFT flipper (smaller
  // pivot x) answers the left keys; the right flipper answers the right keys.
  // Computed ONCE from the world, before the session needs it for the gate.
  const [left, right] = [...world.getFlippers()].sort((a, b) => a.pivotX - b.pivotX);
  if (!left || !right) throw new Error("the table needs two flippers");
  const leftFlipperId = left.id;
  const rightFlipperId = right.id;

  // The flipper relay (R11, Open Question 1, Pitfall 5): the session turns it
  // off at boot, on a tilt and at game over, and on with every serve. Turning
  // it on re-presses any side whose key is held right now, so a key held
  // through a drain raises its bat on the next ball with no new press. Built
  // once; called only on a start, a tilt, a drain or game over.
  const flipperGate: FlipperGate = {
    setEnabled(on: boolean): void {
      controller.setEnabled(on);
      if (!on) return;
      if (isHeld("left")) controller.onPressEdge(leftFlipperId);
      if (isHeld("right")) controller.onPressEdge(rightFlipperId);
    },
    areAtRest: () =>
      controller.getPhase(leftFlipperId) === "resting" &&
      controller.getPhase(rightFlipperId) === "resting",
  };

  // Phase-4 rules (GAME-01/GAME-02/ELEM-01..03): the session is the 3-ball FSM,
  // the rules gate and the score; it boots into game-over with no ball. The
  // reactive elements score through it. The session is also the rule hooks
  // (06-01, PLSH-05): every registered scoring switch reaches session.onSwitch,
  // which resolves the skill shot, and the session reads the plunger phase to
  // freeze the lit lane. Listener registration order is not load-bearing: the
  // listeners and the hooks only record or award (record-then-service), and the
  // world is mutated only in the service() calls of the two, in the fixed order
  // of afterStep. The targets (09-05) push no ball. They switch drop targets off and on
  // (09-09), in their service() and when the session tells them of a serve, and in their
  // service() the saucer holds a ball and sends it off (09-16).
  const session = new GameSession(rulesWorld, router, options.spawn ?? BALL_SPAWN, flipperGate, {
    plunger,
    ...options.session,
    countParts: missionRules,
  });
  const hooks = options.hooksFor ? options.hooksFor(session) : session;
  const reactive = new ReactiveElements(rulesWorld, router, session, options.feedback, hooks);
  // The missions score through the session (10 D-07). Without their rules they hear nothing,
  // so every hold stays as long as it was, and no best rank is known.
  const bestRank = missionRules ? options.bestRank : undefined;
  // One ladder for missions and jackpot. The missions start it afresh with each game.
  const ranks = new Ranks(bestRank ?? new BestRank(null));
  // With the rules of the lock those decide what a catch is used for (11 D-07).
  const missions = new Missions(
    session,
    ranks,
    lockRules ? () => multiball.getCatchUse() : undefined,
  );
  // The targets hear the bats on the bus, and the session tells them of a serve, a lost
  // ball, a tilt and each switch in the same step (09-06). Without their rules they hear
  // neither. They ask the session whether a ball is held and none in play (10 D-11), and the
  // missions how long the saucer holds the ball it just caught (10 D-05).
  const targets = new TableTargets(
    rulesWorld,
    targetRules ? router : null,
    session,
    hooks,
    options.targetFeedback,
    {
      // The lit time of the spinner stands only while no ball can reach it. With one ball
      // that is whenever it is held.
      isBallHeld: () => session.isBallHeld() && !session.isBallInPlay(),
      getHoldSteps: () => missions.getHoldSteps(),
      isHoldOpen: () => multiball.isHoldOpen(),
    },
  );
  const multiball: Multiball = new Multiball(session, targets, missions, ranks, finaleRules);
  // The missions hear of a switch behind the targets, and between the two the multiball, which
  // decides whether a catch is theirs.
  if (targetRules) {
    const rules = lockRules ? inOrder(multiball, missions) : missions;
    session.attachTargets(missionRules ? inOrder(targets, rules) : targets);
  }
  if (lockRules) session.attachMultiball(multiball);

  return {
    controller,
    plunger,
    router,
    session,
    reactive,
    targets,
    missions,
    multiball,
    ranks,
    missionRules,
    lockRules,
    finaleRules,
    leftFlipperId,
    rightFlipperId,

    beforeStep(flipperEdges, plungerEdges, plungerHeld, gameEdges): void {
      // Flippers: drainEdges resolves a same-window press and release from the
      // held state at drain time, so applying press before release is always
      // correct (WR-01).
      if (flipperEdges.leftPress) controller.onPressEdge(leftFlipperId);
      if (flipperEdges.leftRelease) controller.onReleaseEdge(leftFlipperId);
      if (flipperEdges.rightPress) controller.onPressEdge(rightFlipperId);
      if (flipperEdges.rightRelease) controller.onReleaseEdge(rightFlipperId);
      // Bonus skip (D-12): a press on either side latched at the top of this step
      // ends a running tally at once (the session ignores it outside "bonus" and
      // for a tilt forfeit); the credit and the next serve land in this step's
      // session.service().
      if (flipperEdges.leftPress || flipperEdges.rightPress) session.onFlipperPress();
      controller.update();

      // Plunger: all of this window's edges go through applyEdges, which orders
      // them by the held state at drain time (IN-02): a release and re-press
      // inside one step launches, then starts a new charge. Release launches the
      // ball in play only if it rests on the plunger and does not start by itself;
      // cancel (focus loss) drops the charge with no launch. Then advance the charge.
      plunger.applyEdges(
        plungerEdges.press,
        plungerEdges.release,
        plungerEdges.cancel,
        plungerHeld,
        session.getHandBallId(),
      );
      plunger.update();

      // Game: a start edge starts a game only from game-over (Enter mid-game is
      // ignored by the session); a new game turns every rollover light off (R12).
      // Then each latched nudge (R9): the session applies it only while playing
      // and outside the cooldown, as a velocity impulse at the top of this step.
      // Then the session clock advances one fixed step, after it that of the multiball, and
      // that of the missions when the session says that it runs and no multiball is on (11 D-25):
      // before this step's hits, and after a nudge that tilts.
      if (gameEdges.start && session.onStart()) reactive.resetLights();
      if (gameEdges.nudgeLeft) session.onNudge("left");
      if (gameEdges.nudgeRight) session.onNudge("right");
      if (gameEdges.nudgeUp) session.onNudge("up");
      session.tick();
      if (lockRules) multiball.tick(session.isBallInPlay(), session.isBallHeld());
      // A ball that starts by itself (11 D-15), on the tick that says it has lain still long
      // enough.
      const ownStart = session.getSelfStartBallId();
      if (ownStart !== NO_BALL) plunger.launchFull(ownStart);
      if (missionRules) missions.tick(session.isMissionClockRunning() && !multiball.isActive());
    },

    // Every simulated step's events reach the listeners as exactly one batch, so
    // the event pool stays bounded. After the batch is delivered, at this
    // fixed-step boundary (never in the render frame), the rules apply their
    // queued kicks, the targets look at the way each ball took in this step (a ball in the
    // saucer is held or sent off here), then the
    // session removes a ball the batch reported drained and serves the next one (or
    // ends the game).
    afterStep(): void {
      router.dispatch();
      reactive.service();
      if (targetRules) targets.service();
      session.service();
    },
  };
}
