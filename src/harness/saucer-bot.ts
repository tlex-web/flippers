/**
 * SAUCER BOT (09-18, SCOOP-01, D-15): the drain bot with every rule of the new parts live,
 * so that the cup catches its balls and sends them off. It counts how many catches come
 * straight from a bat, and what the cup does to the length of a ball.
 *
 * The bot's decisions are those of `drain-bot.ts`, unchanged. IT DOES NOT AIM. Its seconds
 * only compare tables, and a person's share of direct catches will be another one. Never
 * assert on a time.
 *
 * "Direct" means that the ball hit nothing solid between its last bat contact and the cup.
 *
 * The time in the cup is taken out of a ball's seconds, so that rows with and without a cup
 * compare. The game's eject is the same every time, and the bot answers it with nearly the
 * same shot: 0.05 m/s more or less moved its mean by up to 17 points (09-16). `ejectJitter`
 * varies each eject for that reason. It exists only here; the game never varies one (D-17).
 */

import type { CollisionRouter } from "../app/collision-router";
import type { RuleHooks, RulesGate } from "../game/reactive-elements";
import { TableTargets, type TargetsWorld } from "../game/table-targets";
import { SAUCER_EJECT_SPEED } from "../game/tuning";
import { BALL_RADIUS_M, FIXED_DT } from "../physics/constants";
import type { PlanckWorld } from "../physics/planck-world";
import type { CollisionPartnerKind } from "../physics/types";
import { TABLE_SPEC, type TableSpec } from "../table/spec";
import {
  playRowBall,
  summarize,
  type DrainBotResult,
  type DrainBotSetup,
  type ExtraRules,
  type SeededBall,
} from "./drain-bot";
import { mulberry32 } from "./prng";

/** Rules always live, awards ignored: the score is not under test. */
const LIVE: RulesGate = { isLive: () => true, award: () => undefined };

/** What makes a shot indirect. Sensors, the lines and the cup have no body. */
const SOLID: ReadonlySet<CollisionPartnerKind> = new Set<CollisionPartnerKind>([
  "wall",
  "chute",
  "bumper",
  "slingshot",
  "target",
  "post",
]);

/** Added to a ball's seed for the stream that varies its ejects, so the bot's stays its own. */
const JITTER_SEED = 7_000_000;
/** The most an eject is varied: this share of its speed, and this angle (degrees). */
const JITTER_SPEED = 0.1;
const JITTER_DEGREES = 5;

/** How the cup sends balls off, when not as the game does. */
export interface EjectSetup {
  /** Speed (m/s) in place of the shipped one, level and to the left. */
  readonly ejectSpeed?: number | undefined;
  /** Vary each eject by up to 10% in speed and 5 degrees, seeded per ball. Off when left out. */
  readonly ejectJitter?: boolean | undefined;
}

/** What the cup did, of one ball or of a row. */
export interface CupCounts {
  catches: number;
  /** Catches straight from the left bat, and from the right one. */
  directLeft: number;
  directRight: number;
  /** Balls that came back into the cup before they touched a bat. */
  returns: number;
  /** Balls that drained after an eject without touching a bat. */
  straightDrains: number;
  /** Steps that a ball lay in the cup. */
  heldSteps: number;
}

export const noCounts = (): CupCounts => ({
  catches: 0,
  directLeft: 0,
  directRight: 0,
  returns: 0,
  straightDrains: 0,
  heldSteps: 0,
});

/** `world` for the rules, with the ejects of `setup`. The shipped eject passes unchanged. */
function ejecting(world: PlanckWorld, seed: number, setup: EjectSetup): TargetsWorld {
  const { ejectSpeed, ejectJitter = false } = setup;
  const rng = mulberry32(seed + JITTER_SEED);
  return {
    getElements: () => world.getElements(),
    getBalls: () => world.getBalls(),
    setElementEnabled: (id, on) => world.setElementEnabled(id, on),
    holdBall: (id, x, y) => world.holdBall(id, x, y),
    releaseBall: (id, vx, vy) => {
      if (ejectSpeed === undefined && !ejectJitter) return world.releaseBall(id, vx, vy);
      const planned = ejectSpeed ?? Math.hypot(vx, vy);
      if (!ejectJitter) return world.releaseBall(id, -planned, 0);
      const speed = planned * (1 - JITTER_SPEED + 2 * JITTER_SPEED * rng());
      const angle = ((2 * rng() - 1) * JITTER_DEGREES * Math.PI) / 180;
      world.releaseBall(id, -speed * Math.cos(angle), speed * Math.sin(angle));
    },
  };
}

/** The rules of the new parts for ball `seed`, counting into `counts`. */
export function cupRules(
  world: PlanckWorld,
  router: CollisionRouter,
  counts: CupCounts,
  seed = 0,
  setup: EjectSetup = {},
): ExtraRules {
  /** The bat of a shot that has met nothing solid since, or -1. */
  let straightFrom = -1;
  let sentOff = false;
  router.register(({ elementKind: kind, elementId }) => {
    if (kind === "flipper") {
      straightFrom = elementId;
      sentOff = false;
    } else if (SOLID.has(kind)) straightFrom = -1;
    else if (kind === "drain" && sentOff) counts.straightDrains++;
  });
  const hooks: RuleHooks = {
    onSwitch: () => undefined,
    trySave: () => false,
    onHold: () => {
      counts.catches++;
      if (sentOff) counts.returns++;
      if (straightFrom === 0) counts.directLeft++;
      if (straightFrom === 1) counts.directRight++;
      straightFrom = -1;
    },
    onRelease: () => {
      sentOff = true;
    },
  };
  const targets = new TableTargets(ejecting(world, seed, setup), router, LIVE, hooks);
  return {
    service: () => {
      targets.service();
      if (targets.isHolding()) counts.heldSteps++;
    },
    onSwitch: (kind, elementId, ballId) => targets.onSwitch(kind, elementId, ballId),
  };
}

export interface SaucerBotSetup extends DrainBotSetup, EjectSetup {}

/** A row of balls. All its seconds are without the time in the cup. */
export interface SaucerBotResult extends DrainBotResult, Readonly<CupCounts> {
  /** Catches straight from a bat, and their share of all catches (NaN without a catch). */
  readonly direct: number;
  readonly shareDirect: number;
}

/** Play the seeds `firstSeed` to `firstSeed + balls - 1` on `table` with every rule live. */
export function runSaucerBot(setup: SaucerBotSetup): SaucerBotResult {
  const { table, firstSeed, balls } = setup;
  const sum = noCounts();
  const played = Array.from({ length: balls }, (_, i): SeededBall => {
    const seed = firstSeed + i;
    const counts = noCounts();
    const ball = playRowBall(table, seed, (world, router) =>
      cupRules(world, router, counts, seed, setup),
    );
    for (const key of Object.keys(sum) as (keyof CupCounts)[]) sum[key] += counts[key];
    return { ...ball, seconds: ball.seconds - counts.heldSteps * FIXED_DT };
  });
  const direct = sum.directLeft + sum.directRight;
  return { ...summarize(played), ...sum, direct, shareDirect: direct / sum.catches };
}

/** The shipped table with its cup at another height (y, m) or radius (m), or without it. */
export function tableWithCup(cup: { y?: number; radius?: number } | "none"): TableSpec {
  if (cup === "none") return TABLE_SPEC.filter((el) => el.kind !== "saucer");
  return TABLE_SPEC.map((el) =>
    el.kind !== "saucer"
      ? el
      : {
          ...el,
          center: { ...el.center, y: cup.y ?? el.center.y },
          radius: cup.radius ?? el.radius,
        },
  );
}

/** The cup of `table` and its eject, as numbers for an activity line. Empty without a cup. */
export function cupNumbers(table: TableSpec, setup: EjectSetup): Record<string, number> {
  const cup = table.find((el) => el.kind === "saucer");
  if (!cup) return {};
  const eject = setup.ejectSpeed ?? SAUCER_EJECT_SPEED;
  return { cupY: cup.center.y, cupRadius: cup.radius, eject, varied: setup.ejectJitter ? 1 : 0 };
}

/** One line for people, starting with `[saucer-bot]`. */
export function describeSaucerBot(
  part: string,
  { table, ...setup }: SaucerBotSetup,
  r: SaucerBotResult,
): string {
  const percent = (share: number): string => `${(100 * share).toFixed(1)}%`;
  const { cupY, cupRadius, eject } = cupNumbers(table, setup);
  const cup =
    cupY === undefined
      ? "no cup"
      : `cup at y ${cupY.toFixed(2)}, radius ${cupRadius?.toFixed(2)} m, ` +
        `eject ${eject?.toFixed(2)} m/s${setup.ejectJitter ? " varied" : ""}`;
  const catches =
    r.catches === 0
      ? "no catch"
      : `${(r.catches / r.balls).toFixed(2)} catches per ball, ${percent(r.shareDirect)} direct ` +
        `(${r.directLeft} left bat, ${r.directRight} right bat, of ${r.catches}), ` +
        `${r.returns} returned, ${r.straightDrains} drained straight after the eject`;
  return (
    `[saucer-bot] ${part}, ${cup}: ${r.balls} balls of ${BALL_RADIUS_M} m from seed ` +
    `${setup.firstSeed}, only for comparing tables, without the time in the cup: ` +
    `mean ${r.mean.toFixed(2)} s (error ${r.standardError.toFixed(2)}), ` +
    `${percent(r.shareUntouched)} untouched by a bat, ${catches}, ` +
    `trapped ${r.trapped.length}, gave up ${r.gaveUp}`
  );
}

/** What the two saucer gates play. */
export interface SaucerGateSettings extends EjectSetup {
  readonly balls: number;
  readonly table: TableSpec;
}

/** Balls of one gate file. */
const GATE_BALLS = 400;

/**
 * The settings of a gate from the shell, for a run by hand: `SAUCER_BOT_BALLS`,
 * `SAUCER_BOT_Y` (m, or `none` for no cup), `SAUCER_BOT_RADIUS` (m), `SAUCER_BOT_EJECT` (m/s)
 * and `SAUCER_BOT_JITTER` (1 varies the ejects). The shipped cup when nothing is set.
 * `scripts/check.mjs` drops all five. Throws on a value it cannot read, because a run by hand
 * must not quietly measure the shipped cup instead.
 */
export function saucerGateSettings(
  env: Readonly<Record<string, string | undefined>>,
): SaucerGateSettings {
  const read = (name: string): number | undefined => {
    const raw = env[name];
    if (raw === undefined || raw === "") return undefined;
    const value = Number(raw);
    if (!(Number.isFinite(value) && value > 0)) throw new Error(`${name}=${raw} is no number > 0`);
    return value;
  };
  const jitter = env.SAUCER_BOT_JITTER ?? "";
  if (!["", "0", "1"].includes(jitter))
    throw new Error(`SAUCER_BOT_JITTER=${jitter} is not 0 or 1`);
  const balls = read("SAUCER_BOT_BALLS") ?? GATE_BALLS;
  if (!Number.isInteger(balls)) throw new Error(`SAUCER_BOT_BALLS=${balls} is no whole number`);
  const radius = read("SAUCER_BOT_RADIUS");
  const y = env.SAUCER_BOT_Y === "none" ? undefined : read("SAUCER_BOT_Y");
  const table =
    env.SAUCER_BOT_Y === "none"
      ? tableWithCup("none")
      : tableWithCup({ ...(y !== undefined && { y }), ...(radius !== undefined && { radius }) });
  return { balls, table, ejectSpeed: read("SAUCER_BOT_EJECT"), ejectJitter: jitter === "1" };
}
