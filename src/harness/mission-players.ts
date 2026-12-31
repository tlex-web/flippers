/**
 * FOUR SCRIPTED PLAYERS (10-09, D-37): whole games with every shipped rule, to see whether the
 * score pays for what the game asks for.
 *
 * | Player | What it does |
 * |---|---|
 * | `idle` | launches each ball and never flips |
 * | `bumpers` | shoots the bumpers, whatever the mission asks for |
 * | `aiming` | shoots what blinks: the saucer, or the goal of the running mission. A lit lock or a lit jackpot comes first, both at the saucer. In Double Dawn with a dark jackpot it is an orbit, which lights it again |
 * | `saucer` | always shoots the saucer |
 *
 * The last three play alike but for the shot they choose. They flip when the drain bot would
 * (`wantsFlip`), 0 to 5 steps late and without aiming. Only a ball that the saucer sends off
 * is aimed: the player catches it on the raised left bat, waits until it lies still, drops the
 * bat and flips after a fixed time that belongs to the shot (`FLIP_STEPS`). Their hand is
 * unsteady: every one of these times has a normal error of `NOISE_STEPS`, drawn from the seed.
 * It is the "trapper" of 10-RESEARCH.md, "How it was measured", now with the real missions.
 *
 * With two balls (11-12, 11 D-32) each bat takes the first ball in play that it would flip at,
 * and a player still catches only one ball at a time: the one that the saucer sent off last.
 * The plunger is for a ball that the player launches by hand. Those that start by themselves in
 * Double Dawn are left alone. All four play on through a lock, the idle one too, when a ball
 * falls into the saucer by chance.
 *
 * First Light (12-11, 12 D-35) needs no case of its own: it is a multiball with a jackpot that is
 * lit from its start to its end, so the aiming player shoots the saucer, and a lit one is started
 * by the catch at which it aims when no mission runs. No line for it asks the random source, so a
 * game is the same up to its catch.
 *
 * A player uses the keys, and decides at the top of a fixed step from what is on the table
 * then. The same player and seed always give the same game.
 *
 * NO FORECAST FOR A PERSON: the numbers only compare the four with each other. What they score,
 * and the limits of the gate, stand in mission-scores.ts.
 */

import { isRestingInZone } from "../control/plunger-controller";
import { NO_BALL } from "../game/ball-ledger";
import { MISSIONS, type Missions } from "../game/missions";
import type { Multiball } from "../game/multiball";
import type { SwitchKind } from "../game/reactive-elements";
import { FlipperInput, type KeyEventLike } from "../input/flipper-input";
import { GameInput } from "../input/game-input";
import { PlungerInput } from "../input/plunger-input";
import { FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, BallState, FlipperState } from "../physics/types";
import { PLUNGER_ZONE } from "../table/spec";
import { composeGame, type ComposedGame } from "./compose-game";
import { wantsFlip } from "./drain-bot";
import type { MissionGame, Player } from "./mission-scores";
import { mulberry32 } from "./prng";
import { promoteToTop } from "./top-rank";

/** What a caught ball can be shot at: the switch it is meant to score. */
type Shot = Extract<SwitchKind, "saucer" | "bumper" | "spinner" | "orbit" | "target">;

/**
 * Steps from the drop of the left bat to the flip, for a ball that lay still on it: the middle
 * of the window of each shot (10-RESEARCH.md, "Every shot can be made").
 */
const FLIP_STEPS: Readonly<Record<Shot, number>> = {
  saucer: 73,
  bumper: 46,
  spinner: 82,
  orbit: 82,
  target: 48,
};
/** The same for a ball that would not lie still: just away with it. */
const FLIP_STEPS_UNSTEADY = 40;
/** Standard deviation of the hand's timing (steps, 33 ms). */
const NOISE_STEPS = 4;

/** Steps from the eject to the raise of the bat that catches the ball. */
const CATCH_STEPS = 8;
/** A ball slower than this (m/s) for more than this many steps lies still. */
const STILL_SPEED = 0.05;
const STILL_STEPS = 40;
/** The player waits this long for it (steps, 4 s). */
const PATIENCE_STEPS = 480;
/** A bat stays up this long after an aimed flip (steps, 0.2 s). */
const AIMED_UP_STEPS = 24;

/** The flips without aim, as in `full-table-game.ts`: how late, and how long the bat stays up. */
const DELAY_STEPS = 6;
const UP_STEPS = 18;
const UP_STEPS_RANGE = 10;
/** Steps the plunger is held: 52 to 90. */
const PLUNGE_STEPS = 52;
const PLUNGE_STEPS_RANGE = 39;

/**
 * A game that has not ended after this many steps fails and names its seed. The longest of
 * 1,000 measured games had 76,464 (2026-12-25).
 */
export const GAME_STEP_CAP = 200_000;

export interface MissionGameOptions {
  /** The switch of Phase 11 (11 D-33). Default: that of `composeGame()`. */
  readonly lockRules?: boolean;
  /** The switch of the finale (12 D-31). Default: that of `composeGame()`. */
  readonly finaleRules?: boolean;
  /**
   * Start at the top rank (12 D-35): four promotions right after the first step, because the start
   * sets the rank back. With the rules of the finale First Light is lit from then on. Default: false.
   */
  readonly fromDawnwarden?: boolean;
  /**
   * Asked after each step, after `onStep`: whether to leave the game here. Its numbers are those up
   * to this step.
   */
  readonly stopWhen?: (game: ComposedGame) => boolean;
  /**
   * Called after each step, for a test that compares two games. `ball` is the first of `balls`,
   * which are all balls on the table, in the order of the world's list.
   */
  readonly onStep?: (
    game: ComposedGame,
    ball: BallState | undefined,
    balls: readonly BallState[],
  ) => void;
  /** Default: `GAME_STEP_CAP`. */
  readonly cap?: number;
}

function key(code: string): KeyEventLike {
  return { code, repeat: false, preventDefault: () => {} };
}

/** One bat key and the finger on it. */
interface Finger {
  readonly code: string;
  readonly bat: FlipperState;
  /** How far along the bat (m) the ball may roll before the player flips. */
  aim: number;
  down: boolean;
  /** The step of the next press or release, or -1. */
  pressAt: number;
  releaseAt: number;
}

/** What the player wants to hit now, with a caught ball. An idle player never asks. */
export function shotOf(
  player: Player,
  {
    missions,
    multiball,
  }: {
    readonly missions: Pick<Missions, "getMission">;
    readonly multiball: Pick<Multiball, "isLockLit" | "isJackpotLit" | "isRunning">;
  },
): Shot {
  if (player === "saucer") return "saucer";
  if (player === "bumpers") return "bumper";
  if (multiball.isLockLit() || multiball.isJackpotLit()) return "saucer";
  if (multiball.isRunning()) return "orbit";
  return (MISSIONS[missions.getMission()]?.counts as Shot | undefined) ?? "saucer";
}

/** Play the game of `seed` from the start key to its end, or to where `stopWhen` leaves it. */
export function playMissionGame(
  player: Player,
  seed: number,
  {
    onStep,
    stopWhen,
    cap = GAME_STEP_CAP,
    lockRules,
    finaleRules,
    fromDawnwarden = false,
  }: MissionGameOptions = {},
): MissionGame {
  const rng = mulberry32(seed);
  const noise = (): number =>
    Math.round(NOISE_STEPS * Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng()));
  const world = new PlanckWorld();
  const batKeys = new FlipperInput();
  const plungerKey = new PlungerInput();
  const gameKeys = new GameInput();
  const game = composeGame(world, {
    isHeld: (side) => batKeys.isHeld(side),
    ...(lockRules === undefined ? {} : { lockRules }),
    ...(finaleRules === undefined ? {} : { finaleRules }),
  });
  const { session, targets, missions, multiball, plunger } = game;
  const { firstLight } = multiball;

  /** Ball `id` while the balls count. Nothing to do without one: attract, tally, tilt. */
  function liveBall(id: BallId): BallState | undefined {
    return session.isLive() ? world.getBalls().find((b) => b.id === id) : undefined;
  }

  function finger(code: string, id: number): Finger {
    const bat = world.getFlippers().find((f) => f.id === id);
    if (!bat) throw new Error(`mission-players: no bat ${id}`);
    return { code, bat, aim: 0.2 + 0.25 * rng(), down: false, pressAt: -1, releaseAt: -1 };
  }
  const left = finger("KeyZ", game.leftFlipperId);
  const right = finger("Slash", game.rightFlipperId);
  let flips = 0;
  function press(f: Finger): void {
    if (f.down) return;
    f.down = true;
    flips++;
    batKeys.handleKeyDown(key(f.code));
  }
  function release(f: Finger): void {
    if (!f.down) return;
    f.down = false;
    batKeys.handleKeyUp(key(f.code));
  }

  /** Whether any ball in play is on the bat, or about to be. */
  function wantsAnyFlip(f: Finger): boolean {
    if (!session.isLive()) return false;
    for (const ball of world.getBalls()) {
      if (session.getBallRole(ball.id) === "inPlay" && wantsFlip(ball, f.bat, f.aim)) return true;
    }
    return false;
  }

  /** A flip without aim. */
  function useBat(f: Finger, step: number): void {
    if (step === f.releaseAt) {
      release(f);
      f.releaseAt = -1;
      f.aim = 0.1 + 0.35 * rng();
    }
    if (f.releaseAt >= 0) return;
    if (f.pressAt < 0 && wantsAnyFlip(f)) {
      f.pressAt = step + Math.floor(DELAY_STEPS * rng());
    }
    if (step !== f.pressAt) return;
    press(f);
    f.pressAt = -1;
    f.releaseAt = step + UP_STEPS + Math.floor(UP_STEPS_RANGE * rng());
  }

  /** The aimed shot: raise the left bat, wait for the ball to lie still, drop it, flip. */
  let trap: "none" | "raise" | "wait" | "flip" = "none";
  let trapAt = 0;
  let still = 0;
  let held: BallId = NO_BALL;
  /** The ball that the saucer sent off last. */
  let caught: BallId = NO_BALL;
  let aimed = 0;
  function useTrap(step: number): void {
    const before = held;
    held = targets.getHeldBallId();
    if (before !== NO_BALL && held !== before && liveBall(before)) {
      caught = before;
      trap = "raise";
      trapAt = step + CATCH_STEPS + Math.max(0, noise());
    }
    if (trap === "none") return;
    const ball = liveBall(caught);
    if (!ball) {
      release(left);
      trap = "none";
    } else if (trap === "raise") {
      if (step < trapAt) return;
      press(left);
      left.pressAt = -1;
      left.releaseAt = -1;
      trap = "wait";
      trapAt = step;
      still = 0;
    } else if (trap === "wait") {
      still = Math.hypot(ball.vx, ball.vy) < STILL_SPEED ? still + 1 : 0;
      const lies = still > STILL_STEPS;
      if (!lies && step <= trapAt + PATIENCE_STEPS) return;
      release(left);
      const steps = lies ? FLIP_STEPS[shotOf(player, game)] : FLIP_STEPS_UNSTEADY;
      trapAt = step + Math.max(1, steps + noise());
      trap = "flip";
      if (lies) aimed++;
    } else if (step >= trapAt) {
      press(left);
      left.releaseAt = step + AIMED_UP_STEPS;
      trap = "none";
    }
  }

  let plungeUntil = -1;
  function usePlunger(step: number): void {
    const ball = liveBall(session.getHandBallId());
    if (step === plungeUntil) {
      plungerKey.handleKeyUp(key("Space"));
      plungeUntil = -1;
    } else if (
      plungeUntil < 0 &&
      ball &&
      plunger.getPhase() === "idle" &&
      isRestingInZone(ball, PLUNGER_ZONE)
    ) {
      plungerKey.handleKeyDown(key("Space"));
      plungeUntil = step + PLUNGE_STEPS + Math.floor(PLUNGE_STEPS_RANGE * rng());
    }
  }

  let inPlay = 0;
  let savedInMultiball = 0;
  let firstLightPoints = 0;
  let firstLightInPlay = 0;
  let firstLightSaved = 0;
  for (let step = 0; step < cap; step++) {
    if (step === 0) gameKeys.handleKeyDown(key("Enter"));
    if (step === 1) gameKeys.handleKeyUp(key("Enter"));
    if (player !== "idle") {
      useTrap(step);
      if (trap === "none") useBat(left, step);
      useBat(right, step);
    }
    usePlunger(step);

    const score = session.getScore();
    const batEdges = batKeys.drainEdges();
    const plungerEdges = plungerKey.drainEdges();
    game.beforeStep(batEdges, plungerEdges, plungerKey.isHeld(), gameKeys.drainEdges());
    world.step(FIXED_DT);
    const saves = session.getSaveCount();
    const guarded = multiball.isActive();
    const inFirstLight = firstLight.isOn();
    game.afterStep();
    if (step === 0 && fromDawnwarden) promoteToTop(game.ranks);

    if (inFirstLight) firstLightSaved += session.getSaveCount() - saves;
    else if (guarded) savedInMultiball += session.getSaveCount() - saves;
    // It starts and ends at the top of a step, so the start step counts and the one of the end not.
    const inFinale = firstLight.isRunning();
    if (inFinale) firstLightPoints += session.getScore() - score;
    if (session.isBallInPlay()) {
      inPlay++;
      if (inFinale) firstLightInPlay++;
    }
    if (onStep) {
      const balls = world.getBalls();
      onStep(game, balls[0], balls);
    }
    if (session.getState() !== "game-over" && !stopWhen?.(game)) continue;
    return {
      seed,
      score: session.getScore(),
      seconds: inPlay * FIXED_DT,
      steps: step + 1,
      rank: missions.getRank(),
      started: missions.getStartCount(),
      completed: missions.getCompletionCount(),
      failed: missions.getFailCount(),
      catches: targets.getCatchCount(),
      aimed,
      flips,
      locks: multiball.getLockCount(),
      multiballs: multiball.getStartCount(),
      jackpots: multiball.getJackpotCount() - firstLight.getJackpotCount(),
      savedInMultiball,
      firstLights: firstLight.getStartCount(),
      firstLightEnds: firstLight.getEndCount(),
      firstLightJackpots: firstLight.getJackpotCount(),
      firstLightPoints,
      firstLightInPlay: firstLightInPlay * FIXED_DT,
      firstLightSaved,
    };
  }
  throw new Error(`mission-players: ${player}, seed ${seed}: no end after ${cap} steps`);
}
