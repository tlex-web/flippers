/**
 * TableTargets: the rules of the parts Phase 9 adds to the table (plan 09-05). So far the
 * spinner in the right orbit lane (SPIN-01), the orbit shots (ORB-01), the drop bank
 * (TARG-01) and the saucer (SCOOP-01).
 *
 * It stands beside `ReactiveElements`. Build it once at the composition root
 * (`composeGame`), and call `service()` once per fixed step, after the rules' and before
 * the session's. It builds one record per element, so a table without the element builds
 * nothing and scores nothing.
 *
 * Spinner: a ball whose center crosses the line, in either direction, turns the plate
 * (`Spinner`). Each full turn pays its points (D-09), then reaches
 * `RuleHooks.onSwitch`, then the feedback. The line has no body: this class reads the
 * balls and never pushes one (D-07). A crossing counts only while the game is live. A
 * plate that still turns when the table tilts goes on turning, but without points, switch
 * or feedback.
 *
 * Launches (plan 09-07): the right lane is open above the chute wall, so a launch just too
 * weak for the field crosses the spinner's line and falls back onto the plunger. Its turns
 * wait until the whole ball is left of the chute wall, the test that starts the ball save,
 * and are then paid at once. A ball that falls back into the chute gets none of them. Launch
 * and kept turns belong to a ball (11 D-31): a crossing of another ball, one in play, is paid
 * at once and leaves the kept turns alone.
 *
 * Lit spinner (plan 09-06, COMBO-01, D-10): either inlane lights it for
 * `SPINNER_LIT_STEPS`, and a turn then pays `SPINNER_LIT_POINTS`. A lost ball or a tilt
 * ends that at once. A ball that the ball save brings back is the same ball and keeps it.
 * While a ball is held the lit time stands still, but a plate that turns goes on turning and
 * paying (plan 09-17, D-19). Whether one is held is the session's to say (`HoldRules`).
 *
 * Orbits (plan 09-06, ORB-01, D-11): a ball that goes up over the line of either orbit
 * lane pays `ORBIT_POINTS`, in the same order as a turn, if `Orbits` says so: after a bat
 * touch with no bumper or sling hit since, once per touch. The bats come from the
 * collision bus, the hits from the session. Each ball has a bat touch of its own (11 D-31),
 * and one in the chute has none any more (plan 09-07). `isOrbitLit()` asks the same flags as
 * the rule: it is true while any ball could be paid, so a lamp that reads it never lies.
 *
 * Drop bank (plan 09-09, TARG-01, D-01, D-02): a real hit on the front of a standing target
 * drops it. The bus listener only records the hit. `service()` then handles the hits of the
 * step in ascending element id: it switches the target off in the engine, pays its points
 * and tells the rule hook, then the feedback (09-14). The rules themselves are `DropBank`'s.
 *
 * The bank rises (TARG-02, D-05) 90 steps after its last target fell, for each new ball and
 * at the end of the game, so the attract mode shows it standing. Never into a ball: any
 * ball nearer than its radius plus `BANK_CLEARANCE_M` holds it back, whatever the reason to
 * rise. The timer runs in every state, tilted or not. It is mechanics and pays nothing.
 *
 * Sweep (COMBO-02, D-06): two or three targets with one shot of one ball pay more (11 D-31).
 * Each hit keeps its ball and the number of its shot, because a bat touch and hits of one step
 * come in contact order, but the hits are handled in ascending id. One drop pays its target,
 * the clear and the sweep, in this order.
 *
 * Saucer (plan 09-16, SCOOP-01): a ball whose center passes within the cup's radius is
 * caught, at any speed and from any side. Aim alone decides (D-14). The test is the distance
 * of its way in this step, because a shot can jump over the cup within one step. The ball
 * lies in the cup for `SAUCER_HOLD_STEPS`, or longer when the catch started a mission
 * (`HoldRules`, 10 D-05), or without a time limit when the catch locked the ball (11 D-08), and
 * then goes off to the left bat, the same every time (D-17). It is not caught again until it has
 * left. All of this is mechanics, so it runs in every state of the game: a ball held at a tilt
 * comes out as usual (D-19). A catch pays `SAUCER_POINTS` and
 * is a switch only while the game is live (D-18). It always takes back the bat touch of the
 * ball it caught, and of no other (11 D-31), so no orbit is lit for a ball in the cup.
 *
 * What the session knows reaches this class as `SessionTargets`: `composeGame` attaches
 * it, and the session calls it in the step it happens.
 *
 * Presentation reads the getters. They answer for the first spinner of the table, and
 * with a plate at rest when there is none.
 *
 * Engine-agnostic: the world is a type-only `PhysicsWorld` slice. Its writes switch a drop
 * target, in `service()` and in the calls of the session, and hold or release a ball, in
 * `service()` alone. The listener never writes.
 * Steady state allocates nothing (fixed records, index loops).
 */

import type { CollisionRouter } from "../app/collision-router";
import type { BallId, BallState, CollisionEvent, PhysicsWorld, Vec2 } from "../physics/types";
import type { ResolvedElement } from "../table/resolve";
import { CHUTE_TOP_Y, CHUTE_X } from "../table/spec";
import { NO_BALL } from "./ball-ledger";
import { BallPaths, type LevelLine } from "./ball-paths";
import type { SaveLampPhase } from "./ball-save";
import { DropBank, isRealHit } from "./drop-bank";
import type { SessionTargets } from "./game-session";
import { Orbits } from "./orbits";
import { PerBall } from "./per-ball";
import type { RuleHooks, RulesGate, SwitchKind } from "./reactive-elements";
import { Saucer } from "./saucer";
import { Spinner } from "./spinner";
import {
  BANK_CLEARANCE_M,
  ORBIT_POINTS,
  SAUCER_EJECT_SPEED,
  SAUCER_HOLD_STEPS,
  SAUCER_POINTS,
  SAUCER_WARN_STEPS,
  SPINNER_LIT_POINTS,
  SPINNER_POINTS,
} from "./tuning";

/** The world slice these rules need. */
export type TargetsWorld = Pick<
  PhysicsWorld,
  "getElements" | "getBalls" | "setElementEnabled" | "holdBall" | "releaseBall"
>;

/**
 * Where scored hits of the new parts are reported for presentation, after the award and
 * the rule hook. Implementations must not allocate per call and must not touch the world
 * or the rules.
 */
export interface TargetFeedback {
  /**
   * One full turn of spinner `elementId` that scored. `rate` is how fast it turned in
   * that step (turns per second, at most 17.55), `lit` whether it was lit.
   */
  onSpin(elementId: number, rate: number, lit: boolean): void;
  /** A paid shot up the orbit lane with line `elementId`. */
  onOrbit(elementId: number): void;
  /**
   * Drop target `elementId` was hit and fell (09-14): the normal impulse of that hit
   * (kg·m/s) and the contact point (m). Optional, because the probes in `src/harness` only
   * count spins and orbits. Clears, sweeps and resets have no call: their counters say it.
   */
  onTarget?(elementId: number, normalImpulse: number, px: number, py: number): void;
}

/** Default feedback: does nothing. Module-level and frozen, shared by all. */
const NO_TARGET_FEEDBACK: TargetFeedback = Object.freeze({
  onSpin(): void {},
  onOrbit(): void {},
});

/** What these rules ask about a held ball. `composeGame` answers for the whole game. */
export interface HoldRules {
  /** Whether a ball is held: the session's answer, which keeps the list of balls (10 D-11). */
  isBallHeld(): boolean;
  /**
   * How many steps the saucer holds the ball it caught in this step: the missions' answer
   * (10 D-05). Asked right after `RuleHooks.onSwitch("saucer")`, so only for a catch that pays.
   */
  getHoldSteps(): number;
  /**
   * Whether the saucer keeps its ball without a time limit (11 D-08). Asked right after
   * `getHoldSteps()`, and on each later step before the saucer counts. A hold that was open warns
   * on the very step on which this says no.
   */
  isHoldOpen(): boolean;
}

/**
 * What happens to the turns of a plate: paid as they come, kept until the launched ball that
 * made them is in the field, or lost because that ball fell back into the chute or the next
 * ball of the game was served.
 */
type TurnsAre = "paid" | "kept" | "lost";

/** One spinner of the table: its line, its plate, and whether its turns pay. */
interface SpinnerRule {
  readonly id: number;
  readonly line: LevelLine;
  readonly plate: Spinner;
  /**
   * Set by the latest crossing that was fast enough to turn the plate, and by where that ball
   * goes then. It holds for all turns still to come: after a fast second pass the old and the
   * new ones are one motion and cannot be told apart.
   */
  turnsAre: TurnsAre;
  /**
   * The ball whose launch the kept turns wait for, or `NO_BALL`. A second launch over the line
   * takes the place of the first. If the ball leaves the table they are never paid, because its
   * id never comes back.
   */
  keptBy: BallId;
  /** Turns kept so far, and the rate of the latest one (turns per second). */
  keptTurns: number;
  keptRate: number;
}

/** One orbit lane of the table: the line a shot has to pass going up. */
interface OrbitRule {
  readonly id: number;
  readonly line: LevelLine;
}

/** One drop target of the table. Its place in the list is its index in the `DropBank`. */
interface TargetRule {
  readonly id: number;
  /** Whether the engine has it switched on. */
  solid: boolean;
  /** Whether a real hit of this step waits for `service()`, and what it was. */
  hit: boolean;
  /** The ball that made that hit. */
  ball: BallId;
  /** Number of the shot of that ball. */
  shot: number;
  /** Normal impulse of that hit (kg·m/s), and where it was (m). */
  impulse: number;
  x: number;
  y: number;
}

/** The saucer of the table: its id, its center (m) and its capture radius (m). */
interface Cup {
  readonly id: number;
  readonly center: Vec2;
  readonly radius: number;
}

/** Rounding (m) of a distance, so that a ball exactly at the capture radius is caught. */
const ROUNDING_M = 1e-9;

/** Whether the ball is in the launch chute: right of its wall and below the wall's top. */
function isInChute(ball: BallState): boolean {
  return ball.x > CHUTE_X && ball.y > CHUTE_TOP_Y;
}

/** The level line of a spinner or orbit element. `resolve()` made sure that it is one. */
function lineOf(el: ResolvedElement): LevelLine {
  const [a, b] = el.vertices;
  if (!a || !b) throw new Error(`${el.kind} ${el.id} has no line`);
  return { y: a.y, minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x) };
}

export class TableTargets implements SessionTargets {
  private readonly world: TargetsWorld;
  private readonly gate: RulesGate;
  private readonly hooks: RuleHooks;
  private readonly feedback: TargetFeedback;
  private readonly holds: HoldRules;
  private readonly paths = new BallPaths();
  private readonly spinners: SpinnerRule[] = [];
  /** The plate the getters answer for: the first spinner's, or one that never turns. */
  private readonly shownPlate: Spinner;
  private readonly orbitLanes: OrbitRule[] = [];
  private readonly orbits = new Orbits();
  /** The drop targets in ascending element id, the order in which a step's hits count. */
  private readonly targets: TargetRule[] = [];
  private readonly bank: DropBank;
  /** The box around all drop targets (m), empty without one. */
  private readonly bankBox = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  /** The table's saucer, or null without one, and whom it holds. */
  private cup: Cup | null = null;
  private readonly saucer = new Saucer(SAUCER_HOLD_STEPS, SAUCER_WARN_STEPS);
  /** 1 for each ball that was in the chute and is not yet clear of it. */
  private readonly launching = new PerBall();
  /** Step ends since the latest orbit award of the ball in play, or -1. */
  private orbitAge = -1;

  /**
   * `router`: the bus that names the bat contacts, or null to hear none. `composeGame`
   * gives null when these rules are switched off.
   * `holds`: who says whether a ball is held, and for how long. Default: the own saucer and
   * `SAUCER_HOLD_STEPS`, for a caller without a session.
   */
  constructor(
    world: TargetsWorld,
    router: CollisionRouter | null,
    gate: RulesGate,
    hooks: RuleHooks,
    feedback: TargetFeedback = NO_TARGET_FEEDBACK,
    holds?: HoldRules,
  ) {
    this.world = world;
    this.gate = gate;
    this.hooks = hooks;
    this.feedback = feedback;
    this.holds = holds ?? {
      isBallHeld: () => this.isHolding(),
      getHoldSteps: () => SAUCER_HOLD_STEPS,
      isHoldOpen: () => false,
    };
    for (const el of world.getElements()) {
      if (el.kind === "spinner") {
        this.spinners.push({
          id: el.id,
          line: lineOf(el),
          plate: new Spinner(),
          turnsAre: "paid",
          keptBy: NO_BALL,
          keptTurns: 0,
          keptRate: 0,
        });
      } else if (el.kind === "orbit") {
        this.orbitLanes.push({ id: el.id, line: lineOf(el) });
      } else if (el.kind === "target") {
        this.targets.push({
          id: el.id,
          solid: true,
          hit: false,
          ball: NO_BALL,
          shot: 0,
          impulse: 0,
          x: 0,
          y: 0,
        });
        for (const v of el.vertices) {
          this.bankBox.minX = Math.min(this.bankBox.minX, v.x);
          this.bankBox.maxX = Math.max(this.bankBox.maxX, v.x);
          this.bankBox.minY = Math.min(this.bankBox.minY, v.y);
          this.bankBox.maxY = Math.max(this.bankBox.maxY, v.y);
        }
      } else if (el.kind === "saucer") {
        if (this.cup) throw new Error(`saucer ${el.id}: the rules know one saucer, not two`);
        if (!el.circle) throw new Error(`saucer ${el.id} has no circle`);
        this.cup = { id: el.id, ...el.circle };
      }
    }
    this.targets.sort((a, b) => a.id - b.id);
    this.bank = new DropBank(this.targets.length);
    this.shownPlate = this.spinners[0]?.plate ?? new Spinner();
    router?.register(this.onEvent);
  }

  /** Bus listener, bound once: only records a bat contact (D-06, D-11) or a hit on a target. */
  private readonly onEvent = (e: CollisionEvent): void => {
    if (e.elementKind === "flipper") {
      this.orbits.onBat(e.ballId);
      this.bank.newShot(e.ballId);
    } else if (e.elementKind === "target") this.recordHit(e);
  };

  /** Keep a real hit on a standing target for `service()`: the first one of the step. */
  private recordHit(e: CollisionEvent): void {
    if (!this.gate.isLive()) return;
    const index = this.indexOf(e.elementId);
    const target = this.targets[index];
    if (!target || target.hit || !this.bank.isUp(index) || !isRealHit(e)) return;
    target.hit = true;
    target.ball = e.ballId;
    target.shot = this.bank.getShot(e.ballId);
    target.impulse = e.normalImpulse;
    target.x = e.point.x;
    target.y = e.point.y;
  }

  /** Index of target `id` in the bank, or -1. */
  private indexOf(id: number): number {
    for (let i = 0; i < this.targets.length; i++) if (this.targets[i]?.id === id) return i;
    return -1;
  }

  /** Nothing to do: these rules start afresh at every serve, the first one included. */
  onGameStart(): void {}

  /**
   * A new ball, which no bat has touched. The lit time ended with the ball before it. It
   * finds all targets standing (D-05), and its drops are no part of an earlier sweep. A
   * plate that still turns goes on, but its turns belong to the ball before and pay nothing
   * (R1-WR-01). The next crossing makes it pay again.
   */
  onServe(): void {
    this.orbits.resetAll();
    for (let i = 0; i < this.spinners.length; i++) {
      const rule = this.spinners[i];
      if (!rule) continue;
      rule.turnsAre = "lost";
      rule.keptBy = NO_BALL;
      rule.keptTurns = 0;
    }
    this.bank.forgetShots();
    this.raiseBank();
  }

  /**
   * The ball save put the ball back on the plunger. The spinner stays lit, because it is
   * the same ball. But a bat touch from before the drain is no shot any more, and the
   * orbit lamps are dark on the plunger (09-UI-SPEC, "Lamp Contract"). Fallen targets stay
   * down (D-05).
   */
  onReServe(): void {
    this.orbits.resetAll();
  }

  /** The ball in play is lost, tilted or not: the spinner goes dark (D-10). */
  onBallLost(): void {
    this.unlightSpinners();
    this.orbitAge = -1;
    this.bank.endAges();
  }

  /** The table alone multiplies nothing. */
  getBonusMultiplier(): number {
    return 1;
  }

  /** The table tilted: the spinner goes dark (D-10), and no orbit pays (D-11). */
  onTilt(): void {
    this.unlightSpinners();
    this.orbits.resetAll();
  }

  /** The game is over: the attract mode shows three standing targets (09-UI-SPEC). */
  onGameOver(): void {
    this.raiseBank();
  }

  /**
   * A scored switch, passed on by the session. Hits score only while the game is live, so
   * this needs no check of its own. Either inlane lights the spinner (COMBO-01), and a
   * bumper or a sling takes back the bat touch of the ball that hit it (D-11, 11 D-31).
   */
  onSwitch(kind: SwitchKind, _elementId: number, ballId: BallId): void {
    if (kind === "bumper" || kind === "slingshot") this.orbits.onKick(ballId);
    if (kind !== "lane") return;
    for (let i = 0; i < this.spinners.length; i++) this.spinners[i]?.plate.light();
  }

  private unlightSpinners(): void {
    for (let i = 0; i < this.spinners.length; i++) this.spinners[i]?.plate.unlight();
  }

  /**
   * Where the launch of each ball stands (plan 09-07, 11 D-31). In the chute its bat touch is
   * forgotten and its kept turns are lost. Once the whole ball is left of the chute wall, its
   * kept turns are paid. Between the two, over the open top of the chute, nothing changes.
   */
  private followLaunch(balls: readonly BallState[]): void {
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b) continue;
      if (isInChute(b)) {
        this.launching.set(b.id, 1);
        this.orbits.reset(b.id);
        this.settleKeptTurns("lost", b.id);
      } else if (this.launching.get(b.id) === 1 && b.x + b.radius < CHUTE_X) {
        this.launching.set(b.id, 0);
        this.settleKeptTurns("paid", b.id);
      }
    }
  }

  /**
   * Pay or drop the turns kept for ball `ballId`, on every plate. Those still to come go the
   * same way, unless another ball has crossed the line since.
   */
  private settleKeptTurns(as: "paid" | "lost", ballId: BallId): void {
    for (let i = 0; i < this.spinners.length; i++) {
      const rule = this.spinners[i];
      if (rule?.keptBy !== ballId) continue;
      const kept = as === "paid" ? rule.keptTurns : 0;
      if (rule.turnsAre === "kept") rule.turnsAre = as;
      rule.keptBy = NO_BALL;
      rule.keptTurns = 0;
      for (let t = 0; t < kept; t++) this.paySpin(rule.id, rule.keptRate, rule.plate.isLit());
    }
  }

  /** Ball `ballId` just turned the plate of `rule`: say whose the turns from now on are. */
  private claimTurns(rule: SpinnerRule, ballId: BallId): void {
    if (this.launching.get(ballId) !== 1) {
      rule.turnsAre = "paid";
      return;
    }
    rule.turnsAre = "kept";
    if (rule.keptBy === ballId) return;
    rule.keptBy = ballId;
    rule.keptTurns = 0;
  }

  /**
   * Raise the bank when it is due and no ball is in the way, then drop the targets that were
   * hit in this step, in ascending element id: target, then clear, then sweep points, then
   * the rule hook and the feedback.
   */
  private serviceBank(balls: readonly BallState[]): void {
    if (this.bank.tick(this.isBankClear(balls))) this.switchTargets();
    for (let i = 0; i < this.targets.length; i++) {
      const target = this.targets[i];
      if (!target?.hit) continue;
      target.hit = false;
      const points = this.bank.drop(i, target.ball, target.shot);
      this.switchTargets();
      this.gate.award(points.target);
      if (points.clear > 0) this.gate.award(points.clear);
      if (points.sweep > 0) this.gate.award(points.sweep);
      this.hooks.onSwitch("target", target.id, false, target.ball);
      this.feedback.onTarget?.(target.id, target.impulse, target.x, target.y);
    }
  }

  /** Raise every fallen target at once, or as soon as no ball is in the way (D-05). */
  private raiseBank(): void {
    if (this.bank.raise(this.isBankClear(this.world.getBalls()))) this.switchTargets();
  }

  /** Bring the engine in line with the bank, in ascending element id. */
  private switchTargets(): void {
    for (let i = 0; i < this.targets.length; i++) {
      const target = this.targets[i];
      if (!target || target.solid === this.bank.isUp(i)) continue;
      target.solid = !target.solid;
      this.world.setElementEnabled(target.id, target.solid);
    }
  }

  /** Whether every ball is far enough from the bank for it to rise. A NaN place is not. */
  private isBankClear(balls: readonly BallState[]): boolean {
    const { minX, maxX, minY, maxY } = this.bankBox;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b) continue;
      const dx = Math.max(minX - b.x, 0, b.x - maxX);
      const dy = Math.max(minY - b.y, 0, b.y - maxY);
      if (!(Math.hypot(dx, dy) > b.radius + BANK_CLEARANCE_M)) return false;
    }
    return true;
  }

  /**
   * One step of the saucer: count down and send the held ball off, or catch one that passed
   * over the cup: the world, then the list of balls, then points and the rule hook, and last
   * the length of the hold, which the hook may have changed. Comes after everything else that
   * looks at the balls' ways, because it puts a ball somewhere else.
   */
  private serviceSaucer(cup: Cup, balls: readonly BallState[]): void {
    const held = this.saucer.getHeldBallId();
    if (!this.holds.isHoldOpen()) this.saucer.releaseSoon();
    if (this.saucer.tick() === "eject") {
      this.world.releaseBall(held, -SAUCER_EJECT_SPEED, 0);
      this.hooks.onRelease(held);
    }
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b || !this.saucer.canCatch(b.id)) continue;
      if (!(this.paths.distanceTo(b, cup.center) <= cup.radius + ROUNDING_M)) continue;
      this.saucer.catch(b.id);
      this.world.holdBall(b.id, cup.center.x, cup.center.y);
      this.orbits.reset(b.id);
      this.hooks.onHold(b.id);
      if (!this.gate.isLive()) continue;
      this.gate.award(SAUCER_POINTS);
      this.hooks.onSwitch("saucer", cup.id, false, b.id);
      // The countdown of this step is over, so this length counts from the end of the step.
      const steps = this.holds.getHoldSteps();
      if (steps !== SAUCER_HOLD_STEPS) this.saucer.extendHold(steps);
      if (this.holds.isHoldOpen()) this.saucer.holdOpen();
    }
    // After the catches: the step in which a ball leaves is still part of its eject.
    if (this.hasLeft(cup, balls)) this.saucer.left();
  }

  /** Whether the ball sent off last is wholly outside the cup, or off the table. */
  private hasLeft(cup: Cup, balls: readonly BallState[]): boolean {
    const id = this.saucer.getAwaitedBallId();
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b?.id !== id) continue;
      return Math.hypot(b.x - cup.center.x, b.y - cup.center.y) > cup.radius + b.radius;
    }
    return true;
  }

  /**
   * One fixed step: forget the balls that are gone, see where the launches stand, raise or drop
   * targets, find the crossings, pay the orbits, turn the plates, pay the turns, then the saucer.
   */
  service(): void {
    const balls = this.world.getBalls();
    this.orbits.keep(balls);
    this.launching.keep(balls);
    this.bank.keep(balls);
    this.followLaunch(balls);
    this.serviceBank(balls);
    if (this.orbitAge >= 0) this.orbitAge++;
    for (let i = 0; i < this.orbitLanes.length; i++) {
      const lane = this.orbitLanes[i];
      if (!lane) continue;
      for (let j = 0; j < balls.length; j++) {
        const b = balls[j];
        if (b && this.paths.crossed(b, lane.line) === "up") this.passOrbit(lane.id, b.id);
      }
    }
    for (let i = 0; i < this.spinners.length; i++) {
      const rule = this.spinners[i];
      if (!rule) continue;
      if (this.gate.isLive()) {
        for (let j = 0; j < balls.length; j++) {
          const b = balls[j];
          if (!b || this.paths.crossed(b, rule.line) === "none") continue;
          if (rule.plate.cross(Math.hypot(b.vx, b.vy))) this.claimTurns(rule, b.id);
        }
      }
      // Read before the step: the plate may stop in the same step as its last turn.
      const rate = rule.plate.getRate();
      // The eject comes later in this service, so the lit time stands still for the whole hold.
      const turns = rule.plate.step(this.holds.isBallHeld());
      if (rule.turnsAre === "paid") {
        const lit = rule.plate.isLit();
        for (let t = 0; t < turns; t++) this.paySpin(rule.id, rate, lit);
      } else if (rule.turnsAre === "kept" && turns > 0) {
        rule.keptTurns += turns;
        rule.keptRate = rate;
      }
    }
    if (this.cup) this.serviceSaucer(this.cup, balls);
    // A ball just caught is stored at the cup, so its way there is no way over a line.
    this.paths.update(balls);
  }

  /** Ball `ballId` went up over the line of lane `id`: points, then rule hook, then feedback. */
  private passOrbit(id: number, ballId: BallId): void {
    if (!this.gate.isLive() || !this.orbits.pass(id, ballId)) return;
    this.orbitAge = 0;
    this.gate.award(ORBIT_POINTS);
    this.hooks.onSwitch("orbit", id, false, ballId);
    this.feedback.onOrbit(id);
  }

  /**
   * One full turn: points, then the rule hook, then the feedback. Nothing while not live. The
   * plate turns by itself after a pass, so its turns name no ball.
   */
  private paySpin(id: number, rate: number, lit: boolean): void {
    if (!this.gate.isLive()) return;
    this.gate.award(lit ? SPINNER_LIT_POINTS : SPINNER_POINTS);
    this.hooks.onSwitch("spinner", id, false, NO_BALL);
    this.feedback.onSpin(id, rate, lit);
  }

  /** The spinner plate's angle after the last step, in turns. At rest some k + 0.5. */
  getSpinnerAngle(): number {
    return this.shownPlate.getAngle();
  }

  /** The plate's angle before the last step, in turns, to draw between the two. */
  getPreviousSpinnerAngle(): number {
    return this.shownPlate.getPreviousAngle();
  }

  /** Whether the plate is turning or coming to rest. */
  isSpinnerMoving(): boolean {
    return this.shownPlate.isMoving();
  }

  /** The plate's turns per second; 0 when stopped. */
  getSpinnerRate(): number {
    return this.shownPlate.getRate();
  }

  /** The spinner's lamp: off, steady, or blink for the end of the lit time (D-10). */
  getSpinnerLampPhase(): SaveLampPhase {
    return this.shownPlate.lampPhase();
  }

  /** Full turns of the plate so far, those that did not pay included. */
  getSpinCount(): number {
    return this.shownPlate.getTurns();
  }

  /** Whether drop target `id` stands. False for an id that is no drop target of the table. */
  isTargetUp(id: number): boolean {
    return this.bank.isUp(this.indexOf(id));
  }

  /** Targets dropped since construction. */
  getDropCount(): number {
    return this.bank.getDropCount();
  }

  /** Times the whole bank was cleared since construction. */
  getClearCount(): number {
    return this.bank.getClearCount();
  }

  /**
   * Step ends since the latest clear of the ball in play, as `getOrbitAge()` counts: 0 at the
   * end of its own step, -1 before any and once that ball is lost.
   */
  getClearAge(): number {
    return this.bank.getClearAge();
  }

  /** Times fallen targets rose since construction, whatever the reason. */
  getRaiseCount(): number {
    return this.bank.getRaiseCount();
  }

  /** Sweeps since construction. One that grows from two to three targets stays one. */
  getSweepCount(): number {
    return this.bank.getSweepCount();
  }

  /** What the latest sweep is worth in all: 5000 or 10000, 0 before any. */
  getLastSweepValue(): number {
    return this.bank.getLastSweepValue();
  }

  /** Step ends since the latest sweep award of the ball in play, counted as the clear's. */
  getSweepAge(): number {
    return this.bank.getSweepAge();
  }

  /** Whether a ball lies in the saucer. From the end of the catch's step to the eject's. */
  isHolding(): boolean {
    return this.saucer.isHolding();
  }

  /** The ball in the saucer, or -1. */
  getHeldBallId(): BallId {
    return this.saucer.getHeldBallId();
  }

  /**
   * Fixed steps until the saucer sends its ball off: the whole hold at the end of the catch's
   * step, which is 120, or 180 when the catch started a mission; 0 when empty. While a ball is
   * locked it stays at 120.
   */
  getHoldLeft(): number {
    return this.saucer.getHoldLeft();
  }

  /** Balls the saucer caught since construction, those that did not pay included. */
  getCatchCount(): number {
    return this.saucer.getCatchCount();
  }

  /** Warnings before an eject since construction. */
  getWarnCount(): number {
    return this.saucer.getWarnCount();
  }

  /** Balls the saucer sent off since construction. */
  getEjectCount(): number {
    return this.saucer.getEjectCount();
  }

  /** Whether some ball that goes up through an orbit lane now would pay (D-11, 11 D-31). */
  isOrbitLit(): boolean {
    return this.gate.isLive() && this.orbits.isLit();
  }

  /** Paid orbits since construction. */
  getOrbitCount(): number {
    return this.orbits.getCount();
  }

  /** Element id of the lane that paid last, or -1 before any. */
  getLastOrbitId(): number {
    return this.orbits.getLastId();
  }

  /**
   * Step ends since the latest orbit award of the ball in play: 0 at the end of the
   * award's own step, -1 before any and once that ball is lost. An age and not a step
   * number, because the session counts its own steps and the two must not be compared.
   */
  getOrbitAge(): number {
    return this.orbitAge;
  }
}
