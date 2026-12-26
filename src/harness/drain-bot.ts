/**
 * DRAIN BOT (08-08, BALL-04): a scripted player that plays the same seeded balls
 * on any table, so that two tables can be compared by how soon a ball drains.
 *
 * It only ranks tables. Its seconds say nothing about how long a person's ball
 * lasts: it does not aim at anything, does not cradle and has no nudge. Never
 * assert on them. How the drain feels is for the user to judge.
 *
 * The bot launches at a random useful speed and flips a bat when the ball is on
 * it or about to land on it. It has a random aim point along the bat, a random
 * timing error, and misses some flips altogether. The ball save's post does not kick
 * unless `ballSave` asks for it. Everything random comes from the ball's seed.
 *
 * Do not change its decisions: the v1.0 numbers in 08-08-SUMMARY.md hold only
 * for the bot as it is.
 */

import { CollisionRouter } from "../app/collision-router";
import { BallSave } from "../game/ball-save";
import {
  ReactiveElements,
  type RuleHooks,
  type RulesGate,
  type SwitchKind,
} from "../game/reactive-elements";
import {
  BALL_RADIUS_M,
  FIXED_DT,
  FLIPPER_HALF_WIDTH_M,
  FLIPPER_LENGTH_M,
  ballMass,
} from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, BallState, FlipperState, Vec2 } from "../physics/types";
import { CHUTE_X, HEIGHT_M, PLUNGER_REST } from "../table/spec";
import type { TableSpec } from "../table/spec";
import { mulberry32 } from "./prng";

/** Launch speeds (m/s): from just out of the chute to a full plunge. */
const LAUNCH_MIN = 8.8;
const LAUNCH_RANGE = 3.1;

/** A ball that lies still this long is trapped (steps, 5 s). */
const TRAPPED_STEPS = 600;
/** Speed (m/s) under which a ball lies still. */
const STILL_SPEED = 0.03;
/** The bot gives up on a ball after this much play (seconds). */
const MAX_PLAY_S = 240;
/** A ball that has not left the chute by then never will (steps, 480 s). */
const MAX_STEPS = 57_600;

/** The bot looks this far ahead of the ball (steps). */
const LOOK_AHEAD_STEPS = 4;
/** After a missed flip the bot leaves that bat alone for this long (steps). */
const MISS_STEPS = 40;
/** A new contact with an element counts after this long without one (steps). */
const CONTACT_GAP_STEPS = 6;

/** Rules that play along with the ball, beside the kicks. */
export interface ExtraRules {
  /** Once per step, right after the kicks. */
  service(): void;
  /** Each registered switch of the approved parts, as the game session would pass it on. */
  onSwitch?(kind: SwitchKind, elementId: number, ballId: BallId): void;
}

/** What to play, and how well. */
export interface BotBallSetup {
  readonly table: TableSpec;
  readonly seed: number;
  /** Standard deviation of the bot's timing (steps). */
  readonly noise: number;
  /** Share of the flips the bot misses, 0 to 1. */
  readonly miss: number;
  /**
   * Whether the ball save's post kicks the ball back, once, while the save runs. Off
   * when left out: the bot then notes the meeting and the ball plays on as before.
   */
  readonly ballSave?: boolean;
  /**
   * Builds further rules on the ball's world, after the kicks' own (09-07). None when left
   * out. They get nothing of the bot's random stream, so the ball stays the same unless
   * they push it.
   */
  readonly rules?: (world: PlanckWorld, router: CollisionRouter) => ExtraRules;
  /** Stop after this much play (seconds); 240 when left out. */
  readonly maxSeconds?: number;
}

/** The first time a ball met the ball save's post from above while the save ran. */
export interface PostMeeting {
  /** Since the ball left the chute (seconds). */
  readonly seconds: number;
  /** The highest the ball's center got afterwards (y in meters, up is smaller). */
  readonly highest: number;
}

/** One played ball. */
export interface BotBall {
  /** From the step the whole ball is out of the chute to its end (seconds). */
  readonly seconds: number;
  /** Why the ball ended: drained, lying still for 5 s, or after 240 s of play. */
  readonly end: "drained" | "trapped" | "gave-up";
  /** Where the ball was then (meters). */
  readonly at: Vec2;
  readonly flips: number;
  readonly batHits: number;
  /** Fastest the ball went after it left the chute (m/s). */
  readonly maxSpeed: number;
  /** Null when the ball did not meet the post while the save ran. */
  readonly post: PostMeeting | null;
}

/** What the bot is doing with one bat. */
interface Hand {
  /** How far along the bat (meters) the ball may roll before the bot flips. */
  aim: number;
  /** The step of the next flip, or of the end of a miss. -1 when neither is due. */
  actAt: number;
  misses: boolean;
  up: boolean;
  releaseAt: number;
}

/** Rules always live, awards ignored: the kicks fire, the score is not under test. */
const LIVE: RulesGate = { isLive: () => true, award: () => undefined };

/** Whether the bot wants to flip `bat` now, for a ball that is on it or about to be. */
export function wantsFlip(ball: BallState, bat: FlipperState, aim: number): boolean {
  // `u` runs along the resting bat from the hinge, `n` points up from it.
  const ux = Math.cos(bat.restLimitAngle);
  const uy = Math.sin(bat.restLimitAngle);
  const side = ux > 0 ? 1 : -1;
  const nx = side * uy;
  const ny = -side * ux;
  const dx = ball.x + ball.vx * LOOK_AHEAD_STEPS * FIXED_DT - bat.pivotX;
  const dy = ball.y + ball.vy * LOOK_AHEAD_STEPS * FIXED_DT - bat.pivotY;
  const along = dx * ux + dy * uy;
  const height = dx * nx + dy * ny;
  if (height <= -0.05 || height >= ball.radius + FLIPPER_HALF_WIDTH_M + 0.06) return false;
  if (along >= FLIPPER_LENGTH_M + ball.radius * 0.6) return false;

  const falling = ball.vx * nx + ball.vy * ny < -1.2;
  if (falling) return along > 0.02;
  const lyingOnBat =
    along > 0.02 && ball.vx * ux + ball.vy * uy < 0.05 && Math.hypot(ball.vx, ball.vy) < 0.3;
  return along >= aim || lyingOnBat;
}

/** Play one ball from the plunger to its end. The same setup always gives the same ball. */
export function playBall({
  table,
  seed,
  noise,
  miss,
  ballSave = false,
  rules,
  maxSeconds = MAX_PLAY_S,
}: BotBallSetup): BotBall {
  const rng = mulberry32(seed);
  const gauss = (): number => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const launchSpeed = (): number => LAUNCH_MIN + rng() * LAUNCH_RANGE;

  const world = new PlanckWorld({ table });
  const router = new CollisionRouter(world);
  // Rules first, listener second, as in main.ts.
  const save = new BallSave();
  save.arm();
  let metAt = -1;
  let highest = Infinity;
  const hooks: RuleHooks = {
    onSwitch: (kind, elementId, _bank, ballId) => extra?.onSwitch?.(kind, elementId, ballId),
    trySave: () => {
      if (!save.canSave() || metAt >= 0) return false;
      metAt = step;
      return ballSave && save.consume();
    },
    // Only the saucer calls these two, and `rules` brings it with hooks of its own.
    onHold: () => undefined,
    onRelease: () => undefined,
  };
  const reactive = new ReactiveElements(world, router, LIVE, undefined, hooks);
  const extra = rules?.(world, router);

  let step = 0;
  let drained = false;
  let batHits = 0;
  const lastContact = new Map<number, number>();
  router.register((e) => {
    if (e.elementKind === "drain") drained = true;
    if (e.elementKind !== "flipper") return;
    if (step - (lastContact.get(e.elementId) ?? -99) > CONTACT_GAP_STEPS) batHits++;
    lastContact.set(e.elementId, step);
  });

  const bats = world.getFlippers();
  for (const bat of bats) world.setFlipperMotor(bat.id, 0);
  world.addBall({ x: PLUNGER_REST.x, y: PLUNGER_REST.y, vx: 0, vy: -launchSpeed() });
  // A snapshot the world updates in place.
  const ball = world.getBalls()[0];
  if (!ball) throw new Error("drain-bot: no ball was added");
  const hands = bats.map((): Hand => ({
    aim: 0.2 + 0.25 * rng(),
    actAt: -1,
    misses: false,
    up: false,
    releaseAt: -1,
  }));

  let flips = 0;
  const useBat = (bat: FlipperState, hand: Hand): void => {
    if (!hand.up && hand.actAt < 0 && wantsFlip(ball, bat, hand.aim)) {
      hand.misses = rng() < miss;
      hand.actAt =
        step + (hand.misses ? MISS_STEPS : Math.max(0, Math.round(1.5 + noise * gauss())));
    }
    if (hand.actAt >= 0 && step >= hand.actAt) {
      hand.actAt = -1;
      if (!hand.misses) {
        world.setFlipperMotor(bat.id, 1);
        hand.up = true;
        hand.releaseAt = step + 18 + Math.floor(rng() * 10);
        flips++;
      }
    }
    if (hand.up && step >= hand.releaseAt) {
      world.setFlipperMotor(bat.id, -1);
      hand.up = false;
      hand.aim = 0.1 + 0.35 * rng();
    }
  };

  let entered = -1;
  let still = 0;
  let maxSpeed = 0;
  const finish = (end: BotBall["end"]): BotBall => ({
    seconds: end === "gave-up" ? maxSeconds : (step - entered) * FIXED_DT,
    end,
    at: { x: ball.x, y: ball.y },
    flips,
    batHits,
    maxSpeed,
    post: metAt < 0 ? null : { seconds: (metAt - entered) * FIXED_DT, highest },
  });
  for (step = 0; step < MAX_STEPS; step++) {
    bats.forEach((bat, i) => useBat(bat, hands[i] as Hand));
    world.step(FIXED_DT);
    router.dispatch();
    reactive.service();
    extra?.service();
    // After the rules, as the game session does.
    save.update(ball.x);

    const speed = Math.hypot(ball.vx, ball.vy);
    if (entered >= 0) maxSpeed = Math.max(maxSpeed, speed);
    if (metAt >= 0) highest = Math.min(highest, ball.y);
    if (entered < 0 && ball.x + ball.radius < CHUTE_X) entered = step;
    // It did not get out of the chute, or fell back into it: launch it again.
    else if (ball.x > CHUTE_X && ball.y > HEIGHT_M - ball.radius - 0.02 && speed < 0.05) {
      world.applyImpulse(ball.id, 0, -launchSpeed() * ballMass(ball.radius));
    }
    if (drained) return finish("drained");
    still = speed < STILL_SPEED && ball.x < CHUTE_X ? still + 1 : 0;
    if (still > TRAPPED_STEPS) return finish("trapped");
    if (entered >= 0 && (step - entered) * FIXED_DT > maxSeconds) return finish("gave-up");
  }
  throw new Error(`drain-bot: seed ${seed}: the ball never left the chute`);
}

/** A row of balls with consecutive seeds. */
export interface DrainBotSetup {
  readonly table: TableSpec;
  readonly firstSeed: number;
  readonly balls: number;
}

export interface DrainBotResult {
  /** Balls really played. */
  readonly balls: number;
  /** Mean time of a ball, its standard error, and the median (seconds). */
  readonly mean: number;
  readonly standardError: number;
  readonly median: number;
  /** Share of balls that ended within 5 s, and that never touched a bat. */
  readonly shareUnder5s: number;
  readonly shareUntouched: number;
  readonly batHits: number;
  readonly flips: number;
  /** Balls that lay still for 5 s, with the seed to replay them and the place. */
  readonly trapped: readonly { readonly seed: number; readonly at: Vec2 }[];
  /** Balls still in play after 240 s. */
  readonly gaveUp: number;
  /** Fastest ball of the row (m/s). */
  readonly maxSpeed: number;
}

/** The skill every row is played with. Another one gives numbers that do not compare. */
const NOISE_STEPS = 4;
const MISS_SHARE = 0.1;

/** One ball of a row, with the seed to replay it. */
export interface SeededBall extends BotBall {
  readonly seed: number;
}

/** Play ball `seed` as every row does. `rules` run beside the kicks, see `BotBallSetup`. */
export function playRowBall(
  table: TableSpec,
  seed: number,
  rules?: BotBallSetup["rules"],
): SeededBall {
  const setup = { table, seed, noise: NOISE_STEPS, miss: MISS_SHARE };
  return { seed, ...playBall(rules ? { ...setup, rules } : setup) };
}

/** Play the seeds `firstSeed` to `firstSeed + balls - 1` on `table`. */
export function runDrainBot({ table, firstSeed, balls }: DrainBotSetup): DrainBotResult {
  return summarize(Array.from({ length: balls }, (_, i) => playRowBall(table, firstSeed + i)));
}

/** The numbers of a row of played balls. */
export function summarize(played: readonly SeededBall[]): DrainBotResult {
  const n = played.length;
  const sum = (of: (b: BotBall) => number): number => played.reduce((s, b) => s + of(b), 0);
  const share = (is: (b: BotBall) => boolean): number => sum((b) => (is(b) ? 1 : 0)) / n;
  const mean = sum((b) => b.seconds) / n;
  const times = played.map((b) => b.seconds).sort((a, b) => a - b);
  return {
    balls: n,
    mean,
    standardError: Math.sqrt(sum((b) => (b.seconds - mean) ** 2)) / n,
    median: times[Math.floor((n - 1) / 2)] ?? NaN,
    shareUnder5s: share((b) => b.seconds < 5),
    shareUntouched: share((b) => b.batHits === 0),
    batHits: sum((b) => b.batHits),
    flips: sum((b) => b.flips),
    trapped: played.filter((b) => b.end === "trapped").map(({ seed, at }) => ({ seed, at })),
    gaveUp: played.filter((b) => b.end === "gave-up").length,
    maxSpeed: Math.max(0, ...played.map((b) => b.maxSpeed)),
  };
}

/** One line for people, starting with `[drain-bot]`. */
export function describeDrainBot(part: string, r: DrainBotResult): string {
  const percent = (share: number): string => `${(100 * share).toFixed(1)}%`;
  const trapped = r.trapped.map(
    (t) => ` seed ${t.seed} (${t.at.x.toFixed(2)}, ${t.at.y.toFixed(2)})`,
  );
  return (
    `[drain-bot] ${part}: ${r.balls} balls of ${BALL_RADIUS_M} m, only for comparing tables: ` +
    `mean ${r.mean.toFixed(2)} s (error ${r.standardError.toFixed(2)}), median ${r.median.toFixed(1)} s, ` +
    `${percent(r.shareUnder5s)} under 5 s, ${percent(r.shareUntouched)} untouched by a bat, ` +
    `fastest ${r.maxSpeed.toFixed(1)} m/s, trapped ${r.trapped.length}${trapped.join(",")}, gave up ${r.gaveUp}`
  );
}
