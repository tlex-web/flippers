/**
 * A harness decorator that brings the Phase-4 rules into the soak engine. They
 * join only through `SoakConfig.makeWorld`: soak.ts and containment.ts know
 * nothing about the rules.
 *
 * It wraps a real `PlanckWorld`, built on TABLE_SPEC or the `table` it is given, with the
 * same wiring the game uses: a `CollisionRouter` over the inner world and a `ReactiveElements`
 * that records on the bus and kicks in `service()`. `step()` runs the inner
 * step, then `router.dispatch()`, then `rules.service()`, so every kick lands
 * BETWEEN fixed steps, exactly as `onPostStep` does in the game.
 *
 * The rules gate is always live (no session, no FSM): every bumper and
 * slingshot contact kicks. Each `applyImpulse` the rules issue is counted by the
 * kind of element that kicked (`kickCounts`), so a soak can assert that bumpers
 * and slings each really kicked. The post cannot stand in for them.
 *
 * The ball save joins the soak (plan 06-14, D-10): with `saveArmed` (the
 * default) the rules get always-armed `RuleHooks` whose `trySave` returns true
 * and counts a post kick, so every live above-center overlap of the center
 * post kicks the ball back up the table (the 06-08 kickback). That is a
 * stronger stress than the game's one save per ball: containment must hold
 * under as many kickbacks as the soak's launches can provoke. `postKicks`
 * counts them, so the gate can assert the save really ran (postKicks > 0).
 * `onSwitch` does nothing (the soak scores nothing). `saveArmed: false` gives
 * the Phase-4 wrapper back (no save hooks).
 *
 * The drop bank plays along (plan 09-13, D-29): `TableTargets` stands behind the same
 * gate and is serviced after the rules, so a real hit drops a target. A clear of all
 * three within a case is rare, so every `RAISE_EVERY_STEPS` steps the world asks for the
 * bank as a serve does. It rises as soon as no ball is in the way. `kickCounts` tells how
 * many targets fell and how often the bank rose, and `getBoundarySegments()` is the live
 * list, without the walls of fallen targets.
 *
 * The saucer stays out unless it is asked for with `saucer: true` (plan 09-16). It would
 * hold most fast balls for a second and send them off slowly, and the soak would lose its
 * stress. With it, `TableTargets` catches and ejects as in the game.
 *
 * The soak counts contacts, but this world's events are already consumed by its
 * router, so a second listener on that router counts them (`contactCounts`).
 *
 * The `bullet` option passes straight through, so the CCD-off RED control
 * still works on this wrapper. No engine import: constructing `PlanckWorld` is
 * allowed here, as in soak.ts.
 */

import { CollisionRouter } from "../app/collision-router";
import { ReactiveElements } from "../game/reactive-elements";
import type {
  ReactiveFeedback,
  ReactiveWorld,
  RuleHooks,
  RulesGate,
} from "../game/reactive-elements";
import { TableTargets } from "../game/table-targets";
import { PlanckWorld } from "../physics/planck-world";
import type {
  BallId,
  BallSpec,
  BallState,
  CollisionEvent,
  FlipperState,
  Segment,
  Vec2,
} from "../physics/types";
import type { ResolvedElement } from "../table/resolve";
import { TABLE_SPEC } from "../table/spec";
import type { TableSpec } from "../table/spec";
import { countContact } from "./activity";
import type { ContactCounts, ContactTally } from "./activity";
import type { SelfCountingWorld } from "./soak";
import { isBehindBank } from "./table-variants";

/** A rules gate that is always live and discards points (the soak scores nothing). */
const ALWAYS_LIVE: RulesGate = {
  isLive: () => true,
  award: () => undefined,
};

/** The targets' own hooks: their switches score nothing, and they never ask for a save. */
const NO_HOOKS: RuleHooks = {
  onSwitch: () => undefined,
  trySave: () => false,
  onHold: () => undefined,
  onRelease: () => undefined,
};

/** Steps (0.375 s) from one call for the bank to the next. */
const RAISE_EVERY_STEPS = 45;

/**
 * What `drainEvents()` hands an outside caller: always empty, because the rules
 * consume the inner world's events internally through the router.
 */
const NO_EVENTS: readonly CollisionEvent[] = [];

/** Impulses the rules applied, by the element that kicked, plus the saves granted. */
export type KickCounts = {
  /** Every kick, whatever kind it was. */
  readonly kicks: number;
  readonly bumperKicks: number;
  readonly slingKicks: number;
  /**
   * Center-post saves granted. A save applies no impulse when the ball already
   * moves away fast enough, so this can exceed the post's share of `kicks`.
   */
  readonly postKicks: number;
  /** Drop targets that fell, and how often fallen ones rose again. */
  readonly targetDrops: number;
  readonly bankRaises: number;
};

/** The counts of a world that has done nothing yet. */
const noKicks = () => ({
  kicks: 0,
  bumperKicks: 0,
  slingKicks: 0,
  postKicks: 0,
  targetDrops: 0,
  bankRaises: 0,
});

/** The kick counts of several worlds added up. */
export function sumKicks(worlds: readonly ReactiveSoakWorld[]): KickCounts {
  const sum = noKicks();
  for (const { kickCounts } of worlds) {
    sum.kicks += kickCounts.kicks;
    sum.bumperKicks += kickCounts.bumperKicks;
    sum.slingKicks += kickCounts.slingKicks;
    sum.postKicks += kickCounts.postKicks;
    sum.targetDrops += kickCounts.targetDrops;
    sum.bankRaises += kickCounts.bankRaises;
  }
  return sum;
}

export class ReactiveSoakWorld implements SelfCountingWorld {
  private readonly inner: PlanckWorld;
  private readonly router: CollisionRouter;
  private readonly rules: ReactiveElements;
  private readonly targets: TableTargets;
  private readonly kicked = noKicks();
  /** Steps since the last call for the bank. */
  private sinceRaise = 0;
  /** Steps at whose end the ball was where a standing target would be (`isBehindBank`). */
  private behindSteps = 0;
  /** Kinds queued to kick in this step's `service()`. */
  private readonly queued = new Set<"bumper" | "slingshot" | "post">();
  private readonly contacts: ContactTally = {};

  /**
   * `bullet` passes through to the inner world (the CCD-off RED control);
   * `saveArmed` (default true) arms the ball save on every post overlap; `table` is the
   * shipped one when left out; `saucer` (default false) leaves the saucer on it.
   */
  constructor(options: {
    readonly bullet: boolean;
    readonly saveArmed?: boolean;
    readonly table?: TableSpec;
    readonly saucer?: boolean;
  }) {
    const table = options.table ?? TABLE_SPEC;
    const inner = new PlanckWorld({
      bullet: options.bullet,
      table: options.saucer === true ? table : table.filter((el) => el.kind !== "saucer"),
    });
    this.inner = inner;
    this.router = new CollisionRouter(inner);
    // The rules' world slice, built once: reads delegate, kicks are counted.
    const slice: ReactiveWorld = {
      getElements: () => inner.getElements(),
      getBalls: () => inner.getBalls(),
      applyImpulse: (ballId, ix, iy) => {
        this.countKick();
        inner.applyImpulse(ballId, ix, iy);
      },
    };
    // Listens only: tells which kind of element the next impulse comes from.
    const feedback: ReactiveFeedback = {
      onKick: (kind) => void this.queued.add(kind),
      onSensor: () => undefined,
    };
    // Always-armed save (D-10): every consulted post overlap spends a save and
    // kicks. Built once; the hooks allocate nothing per call.
    const hooks: RuleHooks | undefined =
      options.saveArmed === false
        ? undefined
        : {
            onSwitch: () => undefined,
            trySave: () => {
              this.kicked.postKicks++;
              this.queued.add("post");
              return true;
            },
            onHold: () => undefined,
            onRelease: () => undefined,
          };
    this.rules = new ReactiveElements(slice, this.router, ALWAYS_LIVE, feedback, hooks);
    this.targets = new TableTargets(inner, this.router, ALWAYS_LIVE, NO_HOOKS);
    // Registered after the rules, so they see every event first, as in the game.
    this.router.register((e) => countContact(this.contacts, e));
  }

  get ballRadius(): number {
    return this.inner.ballRadius;
  }

  /** What the rules have done to the ball and the bank since construction, by kind. */
  get kickCounts(): KickCounts {
    return this.kicked;
  }

  /** Steps in which the ball was where a standing target would be in its way. */
  get stepsBehindBank(): number {
    return this.behindSteps;
  }

  /** Balls the saucer caught and sent off since construction: 0 unless `saucer` was asked for. */
  get catches(): number {
    return this.targets.getCatchCount();
  }

  get ejects(): number {
    return this.targets.getEjectCount();
  }

  /**
   * Count one applied impulse. When two kinds are queued in the same step the
   * impulse cannot be told apart, so it counts in `kicks` only: neither kind is
   * ever credited with a kick that may not be its own.
   */
  private countKick(): void {
    this.kicked.kicks++;
    if (this.queued.size !== 1) return;
    if (this.queued.has("bumper")) this.kicked.bumperKicks++;
    if (this.queued.has("slingshot")) this.kicked.slingKicks++;
  }

  /** Ball contacts per element kind and per bat since construction. */
  get contactCounts(): ContactCounts {
    return this.contacts;
  }

  step(dtSeconds: number): void {
    this.inner.step(dtSeconds);
    if (isBehindBank(this.inner.getBalls())) this.behindSteps++;
    this.router.dispatch();
    this.rules.service();
    this.queued.clear();
    this.targets.service();
    if (++this.sinceRaise === RAISE_EVERY_STEPS) {
      this.sinceRaise = 0;
      this.targets.onServe();
    }
    this.kicked.targetDrops = this.targets.getDropCount();
    this.kicked.bankRaises = this.targets.getRaiseCount();
  }

  addBall(spec: BallSpec): BallId {
    return this.inner.addBall(spec);
  }

  removeBall(id: BallId): void {
    this.inner.removeBall(id);
  }

  getBalls(): readonly BallState[] {
    return this.inner.getBalls();
  }

  getFlippers(): readonly FlipperState[] {
    return this.inner.getFlippers();
  }

  setFlipperMotor(id: number, direction: number): void {
    this.inner.setFlipperMotor(id, direction);
  }

  applyImpulse(ballId: BallId, ix: number, iy: number): void {
    this.inner.applyImpulse(ballId, ix, iy);
  }

  setElementEnabled(elementId: number, enabled: boolean): void {
    this.inner.setElementEnabled(elementId, enabled);
  }

  holdBall(ballId: BallId, x: number, y: number): void {
    this.inner.holdBall(ballId, x, y);
  }

  releaseBall(ballId: BallId, vx: number, vy: number): void {
    this.inner.releaseBall(ballId, vx, vy);
  }

  getElements(): readonly ResolvedElement[] {
    return this.inner.getElements();
  }

  getBoundarySegments(): readonly Segment[] {
    return this.inner.getBoundarySegments();
  }

  drainEvents(): readonly CollisionEvent[] {
    return NO_EVENTS;
  }

  getContactPoints(): readonly Vec2[] {
    return this.inner.getContactPoints();
  }
}
