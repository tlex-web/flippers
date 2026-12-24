/**
 * TableTargets: the rules of the parts Phase 9 adds to the table (plan 09-05). So far the
 * spinner in the right orbit lane (SPIN-01).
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
 * Lit spinner (plan 09-06, COMBO-01, D-10): either inlane lights it for
 * `SPINNER_LIT_STEPS`, and a turn then pays `SPINNER_LIT_POINTS`. A lost ball or a tilt
 * ends that at once. A ball that the ball save brings back is the same ball and keeps it.
 *
 * What the session knows reaches this class as `SessionTargets`: `composeGame` attaches
 * it, and the session calls it in the step it happens.
 *
 * Presentation reads the getters. They answer for the first spinner of the table, and
 * with a plate at rest when there is none.
 *
 * Engine-agnostic: the world is a type-only `PhysicsWorld` slice without a write.
 * Steady state allocates nothing (fixed records, index loops).
 */

import type { CollisionRouter } from "../app/collision-router";
import type { PhysicsWorld } from "../physics/types";
import type { ResolvedElement } from "../table/resolve";
import { BallPaths, type LevelLine } from "./ball-paths";
import type { SaveLampPhase } from "./ball-save";
import type { SessionTargets } from "./game-session";
import type { RuleHooks, RulesGate, SwitchKind } from "./reactive-elements";
import { Spinner } from "./spinner";
import { SPINNER_LIT_POINTS, SPINNER_POINTS } from "./tuning";

/** The world slice these rules need: they read it and change nothing. */
export type TargetsWorld = Pick<PhysicsWorld, "getElements" | "getBalls">;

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
}

/** Default feedback: does nothing. Module-level and frozen, shared by all. */
const NO_TARGET_FEEDBACK: TargetFeedback = Object.freeze({
  onSpin(): void {},
});

/** One spinner of the table: its line and its plate. */
interface SpinnerRule {
  readonly id: number;
  readonly line: LevelLine;
  readonly plate: Spinner;
}

/** The level line of a spinner element. `resolve()` made sure that it is one. */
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
  private readonly paths = new BallPaths();
  private readonly spinners: SpinnerRule[] = [];
  /** The plate the getters answer for: the first spinner's, or one that never turns. */
  private readonly shownPlate: Spinner;

  /** `_router` is not read yet: the spinner has no contacts. The orbits need it (09-06). */
  constructor(
    world: TargetsWorld,
    _router: CollisionRouter,
    gate: RulesGate,
    hooks: RuleHooks,
    feedback: TargetFeedback = NO_TARGET_FEEDBACK,
  ) {
    this.world = world;
    this.gate = gate;
    this.hooks = hooks;
    this.feedback = feedback;
    for (const el of world.getElements()) {
      if (el.kind === "spinner") {
        this.spinners.push({ id: el.id, line: lineOf(el), plate: new Spinner() });
      }
    }
    this.shownPlate = this.spinners[0]?.plate ?? new Spinner();
  }

  /** A new ball. Nothing to do yet: the lit time ended with the ball before it. */
  onServe(): void {}

  /** The ball in play is lost, tilted or not: the spinner goes dark (D-10). */
  onBallLost(): void {
    this.unlightSpinners();
  }

  /** The table tilted: the spinner goes dark (D-10). */
  onTilt(): void {
    this.unlightSpinners();
  }

  /** The game is over. Nothing to do yet: the last ball was lost before. */
  onGameOver(): void {}

  /**
   * A scored switch, passed on by the session. Hits score only while the game is live, so
   * this needs no check of its own. Either inlane lights the spinner (COMBO-01).
   */
  onSwitch(kind: SwitchKind): void {
    if (kind !== "lane") return;
    for (let i = 0; i < this.spinners.length; i++) this.spinners[i]?.plate.light();
  }

  private unlightSpinners(): void {
    for (let i = 0; i < this.spinners.length; i++) this.spinners[i]?.plate.unlight();
  }

  /** One fixed step: find the crossings, turn the plates, pay the turns. */
  service(): void {
    const balls = this.world.getBalls();
    for (let i = 0; i < this.spinners.length; i++) {
      const rule = this.spinners[i];
      if (!rule) continue;
      if (this.gate.isLive()) {
        for (let j = 0; j < balls.length; j++) {
          const b = balls[j];
          if (!b || this.paths.crossed(b, rule.line) === "none") continue;
          rule.plate.cross(Math.hypot(b.vx, b.vy));
        }
      }
      // Read before the step: the plate may stop in the same step as its last turn.
      const rate = rule.plate.getRate();
      const turns = rule.plate.step();
      const lit = rule.plate.isLit();
      for (let t = 0; t < turns; t++) this.paySpin(rule.id, rate, lit);
    }
    this.paths.update(balls);
  }

  /** One full turn: points, then the rule hook, then the feedback. Nothing while not live. */
  private paySpin(id: number, rate: number, lit: boolean): void {
    if (!this.gate.isLive()) return;
    this.gate.award(lit ? SPINNER_LIT_POINTS : SPINNER_POINTS);
    this.hooks.onSwitch("spinner", id, false);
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

  /** Full turns of the plate so far, those after a tilt included. */
  getSpinCount(): number {
    return this.shownPlate.getTurns();
  }
}
