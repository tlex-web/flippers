/**
 * FOUR SCRIPTED PLAYERS (10-09, D-37): whole games with every shipped rule, to see whether the
 * score pays for what the game asks for.
 *
 * | Player | What it does |
 * |---|---|
 * | `idle` | launches each ball and never flips |
 * | `bumpers` | shoots the bumpers, whatever the mission asks for |
 * | `aiming` | shoots what blinks: the saucer, or the goal of the running mission |
 * | `saucer` | always shoots the saucer |
 *
 * The last three play alike but for the shot they choose. They flip when the drain bot would
 * (`wantsFlip`), 0 to 5 steps late and without aiming. Only a ball that the saucer sends off
 * is aimed: the player catches it on the raised left bat, waits until it lies still, drops the
 * bat and flips after a fixed time that belongs to the shot (`FLIP_STEPS`). Their hand is
 * unsteady: every one of these times has a normal error of `NOISE_STEPS`, drawn from the seed.
 * It is the "trapper" of 10-RESEARCH.md, "How it was measured", now with the real missions.
 *
 * A player uses the keys, and decides at the top of a fixed step from what is on the table
 * then. The same player and seed always give the same game.
 *
 * NO FORECAST FOR A PERSON: the numbers only compare the four with each other.
 */

import { isRestingInZone } from "../control/plunger-controller";
import { MISSIONS } from "../game/missions";
import type { SwitchKind } from "../game/reactive-elements";
import { FlipperInput, type KeyEventLike } from "../input/flipper-input";
import { GameInput } from "../input/game-input";
import { PlungerInput } from "../input/plunger-input";
import { FIXED_DT } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallState, FlipperState } from "../physics/types";
import { PLUNGER_ZONE } from "../table/spec";
import { composeGame, type ComposedGame } from "./compose-game";
import { wantsFlip } from "./drain-bot";
import { mulberry32 } from "./prng";

export type Player = "idle" | "bumpers" | "aiming" | "saucer";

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

export interface MissionGame {
  readonly seed: number;
  readonly score: number;
  /** Seconds with a ball in play, without the time in the saucer and on the plunger. */
  readonly seconds: number;
  /** Fixed steps of the whole game. */
  readonly steps: number;
  /** The rank at its end, 1 to 5. */
  readonly rank: number;
  readonly started: number;
  readonly completed: number;
  readonly failed: number;
  readonly catches: number;
  /** Balls from the saucer that came to lie on the left bat, and were then shot with aim. */
  readonly aimed: number;
  readonly flips: number;
}

export interface MissionGameOptions {
  /** Called after each step, for a test that compares two games. */
  readonly onStep?: (game: ComposedGame, ball: BallState | undefined) => void;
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

/** Play the game of `seed` from the start key to its end. */
export function playMissionGame(
  player: Player,
  seed: number,
  { onStep, cap = GAME_STEP_CAP }: MissionGameOptions = {},
): MissionGame {
  const rng = mulberry32(seed);
  const noise = (): number =>
    Math.round(NOISE_STEPS * Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng()));
  const world = new PlanckWorld();
  const batKeys = new FlipperInput();
  const plungerKey = new PlungerInput();
  const gameKeys = new GameInput();
  const game = composeGame(world, { isHeld: (side) => batKeys.isHeld(side) });
  const { session, targets, missions, plunger } = game;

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

  /** A flip without aim: a ball on the bat, or about to be. */
  function useBat(f: Finger, step: number, ball: BallState | undefined): void {
    if (step === f.releaseAt) {
      release(f);
      f.releaseAt = -1;
      f.aim = 0.1 + 0.35 * rng();
    }
    if (f.releaseAt >= 0) return;
    if (f.pressAt < 0 && ball && wantsFlip(ball, f.bat, f.aim)) {
      f.pressAt = step + Math.floor(DELAY_STEPS * rng());
    }
    if (step !== f.pressAt) return;
    press(f);
    f.pressAt = -1;
    f.releaseAt = step + UP_STEPS + Math.floor(UP_STEPS_RANGE * rng());
  }

  /** What the player wants to hit now. */
  function shot(): Shot {
    if (player === "saucer") return "saucer";
    if (player === "bumpers") return "bumper";
    return (MISSIONS[missions.getMission()]?.counts as Shot | undefined) ?? "saucer";
  }

  /** The aimed shot: raise the left bat, wait for the ball to lie still, drop it, flip. */
  let trap: "none" | "raise" | "wait" | "flip" = "none";
  let trapAt = 0;
  let still = 0;
  let wasHeld = false;
  let aimed = 0;
  function useTrap(step: number, ball: BallState | undefined): void {
    const held = targets.isHolding();
    if (ball && wasHeld && !held) {
      trap = "raise";
      trapAt = step + CATCH_STEPS + Math.max(0, noise());
    }
    wasHeld = held;
    if (trap === "none") return;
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
      const steps = lies ? FLIP_STEPS[shot()] : FLIP_STEPS_UNSTEADY;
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
  function usePlunger(step: number, ball: BallState | undefined): void {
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
  for (let step = 0; step < cap; step++) {
    // Nothing to do without a ball that counts: attract, tally, tilt.
    const ball = session.isLive() ? world.getBalls()[0] : undefined;
    if (step === 0) gameKeys.handleKeyDown(key("Enter"));
    if (step === 1) gameKeys.handleKeyUp(key("Enter"));
    if (player !== "idle") {
      useTrap(step, ball);
      if (trap === "none") useBat(left, step, ball);
      useBat(right, step, ball);
    }
    usePlunger(step, ball);

    const batEdges = batKeys.drainEdges();
    const plungerEdges = plungerKey.drainEdges();
    game.beforeStep(batEdges, plungerEdges, plungerKey.isHeld(), gameKeys.drainEdges());
    world.step(FIXED_DT);
    game.afterStep();

    const now = world.getBalls()[0];
    if (now && session.getBallRole(now.id) === "inPlay") inPlay++;
    onStep?.(game, now);
    if (session.getState() !== "game-over") continue;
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
    };
  }
  throw new Error(`mission-players: ${player}, seed ${seed}: no end after ${cap} steps`);
}

/** A number with its standard error. */
export interface Measured {
  readonly mean: number;
  readonly error: number;
}

export interface GamesSummary {
  readonly games: number;
  readonly score: Measured;
  /** Points of all games over the time in play of all games (points in 60 s). */
  readonly perMinute: Measured;
  /** Mean seconds in play of a game. */
  readonly seconds: number;
  /** How many games ended at each rank, from rank 1 on. */
  readonly ranks: readonly number[];
  readonly started: number;
  readonly completed: number;
  readonly failed: number;
  readonly catches: number;
  readonly aimed: number;
  readonly flips: number;
  readonly longestSteps: number;
}

/** The numbers of a row of games. */
export function summarizeGames(played: readonly MissionGame[]): GamesSummary {
  const n = played.length;
  const sum = (of: (g: MissionGame) => number): number => played.reduce((s, g) => s + of(g), 0);
  const mean = sum((g) => g.score) / n;
  const seconds = sum((g) => g.seconds) / n;
  const perSecond = mean / seconds;
  return {
    games: n,
    score: { mean, error: Math.sqrt(sum((g) => (g.score - mean) ** 2)) / n },
    perMinute: {
      mean: 60 * perSecond,
      error: (60 * Math.sqrt(sum((g) => (g.score - perSecond * g.seconds) ** 2))) / (n * seconds),
    },
    seconds,
    ranks: [1, 2, 3, 4, 5].map((rank) => played.filter((g) => g.rank === rank).length),
    started: sum((g) => g.started),
    completed: sum((g) => g.completed),
    failed: sum((g) => g.failed),
    catches: sum((g) => g.catches),
    aimed: sum((g) => g.aimed),
    flips: sum((g) => g.flips),
    longestSteps: Math.max(0, ...played.map((g) => g.steps)),
  };
}
