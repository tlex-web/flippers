/**
 * GameSession: the 3-ball game state machine behind the rules gate (GAME-01,
 * GAME-02). It owns the score, the ball count and the ball in play, and it
 * serves every ball to the plunger.
 *
 * States (a hand-rolled string union, no state-machine library):
 * - `"game-over"`: attract at boot and after the last ball. No ball on the
 *   table, `activeBallId` is -1, nothing scores, and the final score is kept
 *   until the next start.
 * - `"playing"`: a ball is in play and the rules are live.
 * - `"tilted"`: the ball in play was tilted (R11). It goes dead: `isLive()` is
 *   false, so no kicks, no points and no rollover lights, and nudges are
 *   ignored. The plunger stays live (it is mechanical). The tilt costs only this
 *   ball: when it drains, the next ball is served `"playing"` with the meter
 *   and the warning cleared, the score is kept, and a tilt on the last ball ends
 *   the game.
 * - `"bonus"`: the ball in play drained and the end-of-ball bonus is being
 *   tallied (PLSH-06, D-12). No ball on the table, `activeBallId` is -1, the
 *   flippers are off and nothing scores (`isLive()` is false). The tally holds
 *   for `bonusDurationSteps(places, forfeit)` counted fixed steps; a flipper press
 *   latched on a fixed step (`onFlipperPress()`) ends it on the next
 *   `service()`, except a tilt forfeit's fixed hold. When it ends the bonus is
 *   credited (none for a forfeit) and the next ball is served, or the game
 *   ends after the last ball.
 *
 * Flipper relay (R11, GAME-03, Open Question 1): the session switches the
 * flippers through a `FlipperGate`. They are off at boot (attract), off on a
 * tilt (both bats drop and presses are ignored), off at every drain (the bonus
 * tally) and after the final ball, and on again with every serve (game start
 * and each next ball, tilted or not). The gate owner re-presses a bat whose key
 * is still held when the flippers come back on (Pitfall 5).
 *
 * End-of-ball bonus (PLSH-06, D-11..D-13): `onSwitch()` feeds per-ball
 * `BonusCounters` (rollovers, inlanes, completed banks, and with
 * `GameSessionOptions.countParts` targets, spinner turns and orbits), reset on every serve.
 * A drain snapshots them into one `BonusTally` (a tilted drain is a forfeit
 * with zero rows), multiplied by what the attached targets answer to
 * `getBonusMultiplier()` (10 D-26), and enters `"bonus"`. The credit goes through a private
 * `credit()` that keeps `award()`'s non-negative safe-integer, saturating guard
 * but not its `isLive()` gate, so it is never dropped in `"bonus"` (research
 * Pitfall 1); `award()` itself stays a no-op outside playing.
 *
 * Wiring (fixed-step seam, never the render frame), carried over from the
 * retired sandbox ball feed:
 * - construct it once, after the controllers, with the router and the
 *   flipper gate;
 * - `onStart()` from the top of a fixed step when the start key latched;
 * - `onNudge(dir)` from the top of a fixed step for each latched nudge key,
 *   then `tick()` once per fixed step (after the game edges);
 * - `onFlipperPress()` from the top of a fixed step when a flipper press edge
 *   latched (skips the bonus tally; ignored outside `"bonus"`);
 * - `service()` from `onPostStep`, right AFTER `router.dispatch()` (and after
 *   `ReactiveElements.service()`, so a queued kick lands before a drained ball
 *   is removed).
 *
 * Nudge (R9, GAME-03): an accepted nudge changes every ball's velocity by
 * `NUDGE_SPEED` along `NUDGE_DIRS[dir]` through `applyImpulse`, so it never
 * writes a position (no teleport, no tunneling). It is accepted only while
 * playing and at least `NUDGE_COOLDOWN_STEPS` fixed steps after the last
 * accepted one. Each accepted nudge also feeds the `TiltMeter`: a warning
 * opens a `WARNING_FLASH_STEPS` window read through `isWarning()`, and a tilt
 * enters `"tilted"`. Accepted nudges are counted for presentation
 * (`getNudgeCount()`, `getLastNudgeDir()`). `tick()` decays the meter. Time is the step count
 * advanced by `tick()`, never a wall clock or a random source.
 *
 * Ball search (plan 06.2-02, 6590dce IN-04, GAME-02/GAME-03): while `"tilted"`, a ball can
 * come to rest where nothing on a dead table frees it (on v1.0's table a dead bat's hinge
 * pocket or a bumper apex), and `onStart()` is refused while tilted, so the game would
 * hang. The last thing `tick()` does is `ballSearch()`: once the ball has been still
 * (speed below `BALL_SEARCH_SPEED_EPS`) outside `PLUNGER_ZONE` for `ballSearchSteps`
 * consecutive steps (default `BALL_SEARCH_STEPS`), it gets one `BALL_SEARCH_KICK_SPEED`
 * kick, horizontally toward `PLAYFIELD_CENTER_X` through `applyImpulse` (velocity only).
 * After `BALL_SEARCH_KICKS` kicks that leave it still, the next trigger gives it up, and
 * the same step's `service()` removes it and, when no other ball is left, forfeits the
 * turn (forfeit tally, next serve or game over). That is no drain (06.2 WR-01): it raises
 * `getGiveUpCount()` with the place where the ball lay, and `getDrainCount()` stays, so
 * nothing sounds or flashes at the drain. Still steps and kicks are counted for each ball
 * (11 D-28). One ball is searched on a tilted table alone: a cradled ball is a still ball in
 * play, and no live-play pocket exists (one flip frees the hinge, live bumpers kick the apex).
 * Two balls can wedge each other between the tips of the resting bats, so with two on the table
 * `unjam()` looks for a still one in play as well, while both bats rest (11 D-29). Stillness, never
 * position: the parked plunger ball lies below the drain line and the plunger stays live
 * in tilt, so the zone is excluded and the drain stays bus-only (see the CR-01 paragraph
 * below). The search is not a nudge: it never feeds the tilt meter, the nudge count or the
 * nudge direction; `getBallSearchCount()` counts its kicks for presentation.
 *
 * The drain is read from the collision bus only (the drain sensor, spec id 600),
 * never from a positional `y > DRAIN_Y` test: the plunger rest position lies
 * BELOW the drain line, so a positional check mistakes the parked ball for a
 * drained one and respawns it every frame (03-REVIEW CR-01). The bus listener
 * only reports the ball to the ledger; `service()` removes it after the batch has been
 * delivered and, once the bonus tally ends, serves the next ball
 * (remove-then-add, so without multiball rules at most one ball ever exists).
 *
 * Ball list (09 D-20): which balls are on the table and which of them is on the plunger
 * stands in one `BallLedger`. `feedBall()` puts a ball in, `service()` takes it out, and
 * `tick()` keeps the roles up to date; everything else asks the list. The turn ends when the
 * list is empty and nothing is owed. A ball that somebody else puts on the
 * table (the `nudge` replay does) is not listed: only a nudge moves it.
 *
 * Held ball (09-16, D-19, D-20): the saucer reports through `onHold()` and `onRelease()`, and
 * the ball has the role `"held"` in between. It counts as a ball of the turn, but no nudge
 * pushes it and the ball search neither kicks it nor gives it up: the saucer sends it off.
 * The ball save stands still while the ball it protects is held, and so does the kickback
 * grace of a held ball (09-17). Both go by the role and not by the saucer, so a ball held for
 * another reason is treated the same. Everything else runs on: the tilt meter, the nudge
 * cooldown and the skill shot.
 *
 * More than one ball (Phase 11): the rules of the multiball (`attachMultiball()`) say whether a
 * drained ball comes back and whether the multiball runs, and `lockBall()` asks for a second one.
 * Such a ball is owed first and fed by `feedOwed()`, one at a time and only into a free chute; that
 * path resets nothing (D-08, D-31). A ball that is saved or comes to rest on the plunger
 * while the multiball runs carries a mark: it starts by itself with a full plunge after
 * `SELF_START_REST_STEPS` ticks of rest (D-15, D-43), the upper one of two first (D-16). A tilt
 * empties the queue and takes the marks, and after a tilt with two balls one that rests on the
 * plunger is given up (D-28). Without attached rules none of this happens.
 *
 * The score is always an exact, non-negative integer: anything that is not a
 * non-negative safe integer is ignored, and the sum saturates at
 * `Number.MAX_SAFE_INTEGER` so it never loses integer precision.
 *
 * Skill shot (PLSH-05, D-01..D-05): the session composes a pure `SkillShot`.
 * Every serve (game start and each next ball) arms it; `onStart()` first
 * resets its value ladder (a new game). `tick()` feeds it the plunger phase
 * read through `GameSessionOptions.plunger` (default: always idle), so the lit
 * lane rotates on the step clock and freezes while the plunger charges. A weak
 * plunge that falls back and rests in `PLUNGER_ZONE` with the plunger idle
 * (the shared `isRestingInZone` test) reopens the rotation. The
 * session implements `RuleHooks`: `ReactiveElements` reports every registered
 * scoring switch to `onSwitch()`, and the first one after the arm decides the
 * shot (the lit rollover awards through `award()`, anything else disarms). A
 * tilt and game over disarm it. `onSwitch()` only awards and records; the
 * world is still written only in `service()`.
 *
 * Inlane flags (D-21): a "lane" switch while playing records its element id
 * for this ball, read through `isInlaneScored(id)` (the inlane arrow lamps).
 * Every serve clears them. A backstop re-serve (06-07) is the same ball and
 * does not clear them.
 *
 * Ball save (PLSH-07, D-08..D-10): the session composes a pure `BallSave`
 * (window `GameSessionOptions.ballSaveSteps`, default `BALL_SAVE_STEPS`; 0
 * disables it). Every serve arms it; `tick()` feeds it the ball's x, so
 * the timer starts on the chute exit. While it runs, a drain of a tracked ball
 * is a backstop save: the ball is removed and a new one served to the plunger
 * through the private `reServe()`, with the same ball number, state playing
 * and the flippers on. That is the same ball (research A3): the bonus
 * counters, inlane flags and tilt meter carry over and the save is not
 * re-armed, so it is one save per ball. The skill shot is disarmed: an
 * unresolved (frozen) shot would otherwise reopen under the re-served ball and
 * give it a second attempt, so it is one skill shot per ball (06-REVIEW IN-04). `trySave(ballId)` spends the save
 * as a kickback (the 06-08 center post); a drain of the kicked ball inside the
 * kickback grace is kept as a backstop re-serve that counts once (research A4,
 * 06-REVIEW CR-01: the kick does not always keep the ball in play, and it must
 * never leave the player worse off than the backstop). The grace runs from the
 * kickback's step through the later of `KICKBACK_GRACE_STEPS` after it and the
 * last step the unspent save would have backstopped, so it always covers the
 * rest of the original save window. On the kickback's own step the kick never
 * reached a live ball, so that save is reported as a backstop (WR-02). A
 * tilt, the bonus state and game over disarm it and end the grace.
 *
 * High score (PLSH-08, D-15, research Open Question 3): the session submits
 * the final score to its `HighScoreSink` (`GameSessionOptions.highScore`,
 * default an in-memory `HighScore(null)`) exactly once, when the last ball's
 * tally ends, after the credit and before entering game-over. Nothing is
 * submitted during play or the bonus state. `isNewBest()` and
 * `getNewBestCount()` record a new best, `getGameOverStep()` records when, and
 * `onStart()` clears `isNewBest()`.
 *
 * Rules of the new targets (plan 09-06): `attachTargets()` takes one optional
 * `SessionTargets`, and the session calls it for a serve, a re-serve, a lost ball, a tilt,
 * game over and every scored switch, each after its own work for that event. The calls are direct,
 * because those rules run before the session in a step and would see a changed counter one
 * step late.
 *
 * Engine-agnostic: no engine import, talks to the `PhysicsWorld` interface
 * only. Steady state allocates nothing; remove/add run only on a start or drain.
 */

import type { CollisionRouter } from "../app/collision-router";
import {
  isRestingInZone,
  type PlungerController,
  type PlungerPhase,
} from "../control/plunger-controller";
import { BALL_RADIUS_M, ballMass } from "../physics/constants";
import type { BallId, BallSpec, BallState, CollisionEvent, PhysicsWorld } from "../physics/types";
import { CHUTE_X, PLAYFIELD_CENTER_X, PLUNGER_ZONE } from "../table/spec";
import { BallLedger, LEDGER_PLACES, NO_BALL, type BallRole } from "./ball-ledger";
import { BallSave, type SaveLampPhase } from "./ball-save";
import { BonusCounters, BonusTally, bonusDurationSteps } from "./bonus";
import { HighScore, type HighScoreSink } from "./high-score";
import type { RuleHooks, RulesGate, SwitchKind } from "./reactive-elements";
import { SkillShot, type SkillPhase } from "./skill-shot";
import { TiltMeter } from "./tilt-meter";
import {
  BALL_SAVE_BLINK_STEPS,
  BALL_SAVE_STEPS,
  BALL_SEARCH_KICK_SPEED,
  BALL_SEARCH_KICKS,
  BALL_SEARCH_SPEED_EPS,
  BALL_SEARCH_STEPS,
  KICKBACK_GRACE_STEPS,
  NUDGE_COOLDOWN_STEPS,
  NUDGE_DIRS,
  NUDGE_SPEED,
  PLUNGER_HINT_SETTLE_STEPS,
  SELF_START_REST_STEPS,
  WARNING_FLASH_STEPS,
  type NudgeDir,
} from "./tuning";

/** Balls per game (GAME-02). */
export const BALLS_PER_GAME = 3;

/** Game states. */
export type GameState = "game-over" | "playing" | "tilted" | "bonus";

/**
 * How a save was spent: the center-post kickback or the drain backstop.
 * Owned by `GameSession`, which records it in `lastSaveKind` and exposes it
 * through `getLastSaveKind()`.
 */
export type SaveKind = "kickback" | "backstop";

/** The world slice the session needs. */
export type GameSessionWorld = Pick<
  PhysicsWorld,
  "addBall" | "removeBall" | "getBalls" | "applyImpulse"
>;

/**
 * The flipper relay the session switches: off outside a game and on a tilt,
 * on with every serve. `main.ts` adapts `FlipperController.setEnabled` and
 * re-presses held keys on enable.
 */
export interface FlipperGate {
  setEnabled(enabled: boolean): void;
  /**
   * Whether every bat rests at its lower end, with no key down. Only then can a still ball in
   * play not be one that the player holds on a bat. Without it nobody looks for one.
   */
  areAtRest?(): boolean;
}

/** The read-only plunger slice the session reads for the skill shot. */
export type SessionPlunger = Pick<PlungerController, "getPhase">;

/**
 * Rules that have to know what the session knows, in the step it happens (plan 09-06).
 * Each call comes when the session has done its own part, so its getters already show the
 * new state; `onGameStart()` says itself what it comes before. Implementations must not
 * allocate per call and must not call the session's step functions.
 */
export interface SessionTargets {
  /** A new game, after the reset of score and skill shot and before its first ball is served. */
  onGameStart(): void;
  /** A new ball is on the plunger: game start and every next ball, not a re-serve. */
  onServe(): void;
  /** The ball save brought the same ball back to the plunger. */
  onReServe(): void;
  /** The last ball is gone for good: drained, tilted or not, or given up. The tally runs now. */
  onBallLost(): void;
  /** The table tilted. The ball is still on it. */
  onTilt(): void;
  /** The last ball's tally has ended. */
  onGameOver(): void;
  /**
   * A scored switch, the same call the session got through `RuleHooks`. `ballId` is the ball
   * that made it, or `NO_BALL` when there is none, as for a turn of the spinner (11 D-31).
   */
  onSwitch(kind: SwitchKind, elementId: number, ballId: BallId): void;
  /**
   * What the bonus of the ball is multiplied by, a whole number from 1 on. Asked once for each
   * ball that is lost untilted, after the hits of its last step and before `onBallLost()`.
   */
  getBonusMultiplier(): number;
}

/**
 * What the session asks the rules of a multiball, and what it tells them (11 D-16, D-22,
 * D-43). The rules decide who comes back; only the session puts balls on the table and takes
 * them off. Implementations must not allocate per call.
 */
export interface MultiballRules {
  /**
   * Whether the multiball runs. While it does, every ball that comes to rest on the plunger
   * starts by itself, and the player launches none.
   */
  isRunning(): boolean;
  /**
   * Whether the ball that just drained comes back. Asked once for each ball that drains while
   * playing and that neither the ball save nor the grace of a kickback brings back.
   */
  isDrainSaved(): boolean;
  /**
   * Balls were lost for good on this step, and `left` are still on the table or owed (never
   * 0: then the turn is over). Once per `service()`, after all drains of the step.
   */
  onBallsLeft(left: number): void;
}

/** Optional collaborators; every field has a default. */
export interface GameSessionOptions {
  /**
   * The plunger whose phase freezes the skill-shot lane (default: always idle,
   * so the lane never freezes and existing compositions keep compiling).
   */
  readonly plunger?: SessionPlunger;
  /**
   * Ball-save window in fixed steps once the ball clears the chute (default
   * `BALL_SAVE_STEPS`; 0 disables the save). Legacy FSM tests whose spy balls
   * sit at x = 0 pass 0 explicitly; the live game uses the default.
   */
  readonly ballSaveSteps?: number;
  /**
   * Ball search (06.2): consecutive still steps outside `PLUNGER_ZONE` before
   * a tilted ball is kicked toward the centre (default `BALL_SEARCH_STEPS`; 0
   * or less disables the search). Spy-rig tests whose motionless balls would
   * otherwise be searched while tilted pass 0; the live game uses the default.
   */
  readonly ballSearchSteps?: number;
  /**
   * The best score (PLSH-08): submitted once when the game ends (default an
   * in-memory `HighScore(null)`, so the session stays storage-free and
   * deterministic). `main.ts` injects one over the guarded localStorage.
   */
  readonly highScore?: HighScoreSink;
  /**
   * Whether targets, spinner turns and orbits count for the bonus (10 D-27; default false).
   * `composeGame()` sets it with the mission rules.
   */
  readonly countParts?: boolean;
}

/** Default plunger: always idle. Module-level and frozen, shared by all. */
const IDLE_PLUNGER: SessionPlunger = Object.freeze({
  getPhase: () => "idle" as const,
});

export class GameSession implements RulesGate, RuleHooks {
  private readonly world: GameSessionWorld;
  private readonly spawn: BallSpec;
  private readonly flippers: FlipperGate;
  private readonly plunger: SessionPlunger;

  private state: GameState = "game-over";
  private score = 0;
  private ball = 0;
  private played = false;
  /** The balls the session has fed and not yet lost, with their roles (09 D-20). */
  private readonly ledger = new BallLedger();

  /** Fixed steps since construction, advanced only by `tick()`. */
  private step = 0;

  /** First step at which a nudge is accepted again (the cooldown). */
  private nudgeReadyAtStep = 0;

  /** The tilt bob: fed by accepted nudges, decayed by `tick()`. */
  private readonly tilt = new TiltMeter();

  /** First step at which the WARNING window is over. */
  private warningUntilStep = 0;

  /** The rotating lit-lane skill shot (PLSH-05). */
  private readonly skill = new SkillShot();

  /**
   * Step of the most recent skill-shot award, -1 before any and once that
   * ball is lost (bonus entry, new game), so the HUD's SKILL SHOT never
   * outlives it (06-REVIEW IN-01).
   */
  private lastSkillStep = -1;

  /** Value of the most recent skill-shot award, 0 before any. */
  private lastSkillValue = 0;

  /** The plunger phase `tick()` saw on the previous step. */
  private prevPlungerPhase: PlungerPhase = "idle";

  /**
   * Consecutive ticks the ball on the plunger rested in PLUNGER_ZONE, counted on the
   * step clock in `tick()` and reset on serve, re-serve and drain. Read only by
   * `isBallOnPlunger()` (06.4.1.1 D-10), never by the sim.
   */
  private restSteps = 0;

  /**
   * Lane (inlane) ids that scored on this ball, reused: cleared with
   * `length = 0` in `serveBall()`, at most one entry per inlane.
   */
  private readonly scoredLanes: number[] = [];

  /** This ball's bonus counters (D-11), reset on every serve. */
  private readonly bonusCounters: BonusCounters;

  /** The tally of the most recent drain, overwritten in place. */
  private readonly tally = new BonusTally();

  /** `step` at the drain that entered `"bonus"`. */
  private bonusStartStep = 0;

  /** First step at which the bonus tally ends. */
  private bonusEndsAt = 0;

  /** A flipper press latched during `"bonus"`: end the tally on the next service. */
  private skipRequested = false;

  /** Drains of tracked balls since construction (presentation counter). */
  private drainCount = 0;

  /** Accepted nudges since construction (presentation counter). */
  private nudgeCount = 0;

  /** Direction of the most recent accepted nudge ("left" before any). */
  private lastNudgeDir: NudgeDir = "left";

  /** The timed ball save (PLSH-07). */
  private readonly save: BallSave;

  /** Saves since construction, kickback or backstop (presentation counter). */
  private saveCount = 0;

  /**
   * Backstop re-serves since construction, on every path, including a
   * kickback's grace backstop that does not count as a second save
   * (presentation counter, 06-REVIEW WR-01).
   */
  private reserveCount = 0;

  /** How the most recent save was spent ("none" before any). */
  private lastSaveKind: SaveKind | "none" = "none";

  /**
   * `step` at the most recent save of the ball in play, -1 before any and
   * once that ball is lost (bonus entry, new game), so the HUD's BALL SAVED
   * never outlives it (06-REVIEW WR-01).
   */
  private lastSaveStep = -1;

  /**
   * `step` of a kickback spent by `trySave()` (its backstop grace runs through
   * `graceEndsAt`), -1 once used, ended or before any.
   */
  private savedAtStep = -1;

  /**
   * Last step of the kickback grace (inclusive): the later of
   * `savedAtStep + KICKBACK_GRACE_STEPS` and the last step the save would have
   * backstopped had the kick not spent it (06-REVIEW CR-01). It moves on by one for each
   * step on which the kicked ball is held (D-19). -1 with no grace.
   */
  private graceEndsAt = -1;

  /** The ball that was kicked: only its drain counts as inside the grace. -1 with no grace. */
  private kickedBall: BallId = NO_BALL;

  /** Still steps before a tilted ball is searched (0 or less: search off). */
  private readonly searchSteps: number;

  /**
   * The table tilted with two balls, on it or owed. Set by the tilt, false again with the next
   * serve. While it is true, a ball at rest on the plunger is given up (11 D-28).
   */
  private tiltWithTwo = false;

  /** Saved balls that wait for a free chute and then start by themselves. Lives for a turn. */
  private owedSelfStarts = 0;

  /** Balls that wait for a free chute and then for the player (`lockBall()`). Lives for a turn. */
  private owedByHand = 0;

  /**
   * Consecutive ticks on which every ball in the chute rested in `PLUNGER_ZONE`; 0 with none
   * there. Restarted by every feed.
   */
  private chuteRestSteps = 0;

  /** Balls given up since construction (presentation counter). */
  private giveUpCount = 0;

  /**
   * Centers (m) of the balls most recently given up, NaN before any: ball number n since
   * construction, counted from 0, is at n % LEDGER_PLACES. No step can give up more of them.
   */
  private readonly giveUpX = new Float64Array(LEDGER_PLACES).fill(Number.NaN);
  private readonly giveUpY = new Float64Array(LEDGER_PLACES).fill(Number.NaN);

  /** Search kicks since construction (presentation counter). */
  private searchCount = 0;

  /** The best score, submitted once per game at game over (PLSH-08). */
  private readonly highScore: HighScoreSink;

  /** Whether the game that just ended set a new best (cleared by `onStart()`). */
  private newBest = false;

  /** New bests since construction (presentation counter: the fanfare). */
  private newBestCount = 0;

  /** `step` at the most recent game over, -1 before any. */
  private gameOverStep = -1;

  /** The rules of the new targets (`attachTargets`), or null: then nobody is told. */
  private targets: SessionTargets | null = null;

  /** The rules of the multiball (`attachMultiball`), or null: then there is only ever one ball. */
  private multiball: MultiballRules | null = null;

  constructor(
    world: GameSessionWorld,
    router: CollisionRouter,
    spawn: BallSpec,
    flippers: FlipperGate,
    options: GameSessionOptions = {},
  ) {
    this.world = world;
    this.spawn = spawn;
    this.flippers = flippers;
    this.plunger = options.plunger ?? IDLE_PLUNGER;
    this.save = new BallSave(options.ballSaveSteps ?? BALL_SAVE_STEPS);
    this.searchSteps = options.ballSearchSteps ?? BALL_SEARCH_STEPS;
    this.highScore = options.highScore ?? new HighScore(null);
    this.bonusCounters = new BonusCounters(options.countParts ?? false);
    router.register(this.onEvent);
    this.flippers.setEnabled(false); // boot into attract: the flippers are dead
  }

  /** Tell `targets` what happens from now on. Once only: a second call throws. */
  attachTargets(targets: SessionTargets): void {
    if (this.targets) throw new Error("the session already has its targets");
    this.targets = targets;
  }

  /** Ask and tell `rules` from now on. Once only: a second call throws. */
  attachMultiball(rules: MultiballRules): void {
    if (this.multiball) throw new Error("the session already has its multiball rules");
    this.multiball = rules;
  }

  /**
   * Start a game, only from game-over: score 0, ball 1, the skill-shot ladder
   * reset, then one ball served (tilt meter and warning cleared, flippers on,
   * skill shot armed). Returns whether a game started; in any other state it
   * returns false and changes nothing.
   */
  onStart(): boolean {
    switch (this.state) {
      case "game-over":
        this.score = 0;
        this.clearOwed();
        this.ball = 1;
        this.played = true;
        this.newBest = false;
        this.endGrace();
        this.lastSaveStep = -1;
        this.skill.reset();
        this.lastSkillStep = -1;
        this.lastSkillValue = 0;
        this.targets?.onGameStart();
        this.serveBall();
        return true;
      case "playing":
      case "tilted":
      case "bonus":
        return false;
    }
  }

  /**
   * Call once per fixed step, right after `router.dispatch()`.
   *
   * It works through the drains recorded in this step's batch in ascending ball
   * id. A drain while playing with the ball save running, or within the
   * kickback grace (from the step a kickback spent the save through the later
   * of `KICKBACK_GRACE_STEPS` after it and the original save window's last
   * step), is a backstop save: the ball is removed and re-served
   * to the plunger (`reServe()`), costing no ball. Any other drain (while playing
   * or tilted) removes the ball for good. Then come the balls that the ball search
   * gave up in this step's `tick()`.
   *
   * When no tracked ball is left the turn is over (`endTurn()`), on the step of the
   * last ball, and the state is `"bonus"`.
   *
   * While in `"bonus"`, the tally ends at the first service where
   * `step >= bonusEndsAt`, or where a flipper press was latched (not for a
   * forfeit). Then the bonus is credited (none for a forfeit) and the next ball
   * is served (tilt cleared, counters reset, flippers on, skill shot armed), or,
   * after the last ball, the game ends with the flippers off.
   *
   * No-op otherwise.
   */
  service(): void {
    if (this.state === "bonus") {
      const forfeit = this.tally.forfeit;
      if (this.step >= this.bonusEndsAt || (this.skipRequested && !forfeit)) this.endBonus();
      return;
    }
    if (this.ledger.size + this.getOwedBalls() === 0) return; // game over: no turn to end
    let lost = 0;
    for (let id = this.ledger.takeDrain(); id !== NO_BALL; id = this.ledger.takeDrain()) {
      this.drainCount++;
      this.dropBall(id);
      const playing = this.state === "playing";
      if (playing && (this.save.canSave() || this.isGraceFor(id))) this.backstop(id);
      else if (playing && this.multiball?.isDrainSaved()) this.oweSaved();
      else lost++;
    }
    lost += this.removeGivenUp();
    this.feedOwed();
    const left = this.ledger.size + this.getOwedBalls();
    if (left === 0) this.endTurn();
    else if (lost > 0) this.multiball?.onBallsLeft(left);
  }

  /**
   * The rules of the multiball bring a drained ball back (11 D-12, D-16): it is owed from now
   * on, whatever becomes of their save while it waits. It starts by itself while the multiball
   * runs. Before that, with another ball locked, the player launches it by hand (11 D-11).
   */
  private oweSaved(): void {
    this.saveCount++;
    this.reserveCount++;
    this.lastSaveKind = "backstop";
    this.lastSaveStep = this.step;
    if (this.isMultiballRunning()) this.owedSelfStarts++;
    else this.owedByHand++;
  }

  /**
   * The rules locked the ball in the saucer: from now on the player is owed a second one, to be
   * launched by hand (11 D-08). A running ball save, the grace of a kickback and the skill shot
   * end here (11 D-09, D-10). Ignored outside `"playing"`. Call it before `service()`, which
   * feeds the ball as soon as the chute is free.
   */
  lockBall(): void {
    if (this.state !== "playing") return;
    this.save.disarm();
    this.endGrace();
    this.skill.disarm();
    this.owedByHand++;
  }

  /**
   * Nothing is owed any more and nothing starts by itself: the turn is over, or the table
   * tilted (11 D-28).
   */
  private clearOwed(): void {
    this.owedSelfStarts = 0;
    this.owedByHand = 0;
    for (let i = 0; i < this.ledger.size; i++) {
      this.ledger.setStartsItself(this.ledger.at(i), false);
    }
  }

  /**
   * Feed one ball that is owed, those that start by themselves first, once the chute is free:
   * never onto another one, because of two balls on top of each other the lower one cannot get
   * out (11 D-16). Nothing else happens: no counter, no light, no tilt, no ball number and no
   * skill shot is reset (11 D-08, D-31).
   */
  private feedOwed(): void {
    if (this.getOwedBalls() === 0 || this.state !== "playing" || !this.isChuteFree()) return;
    const id = this.feedBall();
    if (this.owedSelfStarts > 0) {
      this.owedSelfStarts--;
      this.ledger.setStartsItself(id, true);
    } else this.owedByHand--;
  }

  /**
   * Whether no tracked ball is in the chute. A held ball does not count, and a ball that the
   * session does not track is never asked.
   */
  private isChuteFree(): boolean {
    for (let i = 0; i < this.ledger.size; i++) {
      if (this.ballInChute(this.ledger.at(i))) return false;
    }
    return true;
  }

  /**
   * The state of ball `id` if it is in the chute, else null: not held, and not clear of the line
   * of the chute wall. That has no upper edge on purpose, because a ball over the open top may
   * still fall in.
   */
  private ballInChute(id: BallId): BallState | null {
    const b = this.isHeld(id) ? null : this.findBall(id);
    return b && !(b.x + b.radius < CHUTE_X) ? b : null;
  }

  /** Take a ball off the table and out of the ledger. */
  private dropBall(id: BallId): void {
    this.world.removeBall(id);
    this.ledger.remove(id);
  }

  /**
   * Take the balls off the table that `ballSearch()` gave up, and keep the place of
   * each. No drain is counted: the ball never reached it (06.2 WR-01). A ball whose drain
   * came in on this very step is gone already, as a drain. Returns how many went.
   */
  private removeGivenUp(): number {
    let gone = 0;
    for (let i = 0; i < this.ledger.size;) {
      const id = this.ledger.at(i);
      // One that the saucer took in since then is no longer stuck.
      if (!this.ledger.takeGivenUp(id) || this.isHeld(id)) {
        i++;
        continue;
      }
      // The next ball moves up to this place.
      const b = this.findBall(id);
      this.giveUpX[this.giveUpCount % LEDGER_PLACES] = b?.x ?? Number.NaN;
      this.giveUpY[this.giveUpCount % LEDGER_PLACES] = b?.y ?? Number.NaN;
      this.giveUpCount++;
      gone++;
      this.dropBall(id);
    }
    return gone;
  }

  /**
   * The last tracked ball is gone: enter `"bonus"`. The counters are snapshotted into the
   * tally with the multiplier of this moment (a tilted ball is a forfeit with zero rows), the
   * tally is timed to end at `step + bonusDurationSteps(...)`, the save and the skill shot are
   * disarmed and the flippers go off.
   */
  private endTurn(): void {
    this.clearOwed();
    this.save.disarm();
    this.endGrace();
    this.lastSaveStep = -1;
    this.lastSkillStep = -1;
    if (this.state === "tilted") this.tally.markForfeit();
    else this.tally.snapshot(this.bonusCounters, this.targets?.getBonusMultiplier() ?? 1);
    this.restSteps = 0;
    this.bonusStartStep = this.step;
    this.bonusEndsAt = this.step + bonusDurationSteps(this.tally.places, this.tally.forfeit);
    this.skipRequested = false;
    this.skill.disarm();
    this.state = "bonus";
    this.flippers.setEnabled(false);
    this.targets?.onBallLost();
  }

  /**
   * The backstop save (D-08): the drained ball is off the table, so re-serve the same
   * ball to the plunger. Spends the save as a backstop, unless a kickback
   * already spent it within the grace (then it counts once, as the kickback;
   * `lastSaveStep` moves to this step so the HUD's BALL SAVED explains the
   * re-serve). A drain on the very step of the kickback means the kick never
   * reached a live ball, so the save is reported as the backstop it became and
   * the presentation plays no post flourish or kick sparks (06-REVIEW WR-02).
   * Every path raises `reserveCount`, so the presentation can sound the save
   * for a grace re-serve that adds no save (06-REVIEW WR-01).
   */
  private backstop(id: BallId): void {
    this.reserveCount++;
    if (this.isGraceFor(id)) {
      if (this.savedAtStep === this.step) this.lastSaveKind = "backstop";
      this.lastSaveStep = this.step;
    } else if (this.save.consume()) {
      this.saveCount++;
      this.lastSaveKind = "backstop";
      this.lastSaveStep = this.step;
    }
    this.endGrace();
    this.reServe();
  }

  /**
   * Whether a kickback spent the save and its grace still runs: from the
   * kickback's step through `graceEndsAt` (06-REVIEW CR-01).
   */
  private inKickbackGrace(): boolean {
    return this.savedAtStep >= 0 && this.step <= this.graceEndsAt;
  }

  /** Whether a drain of ball `id` on this step is inside the grace of its own kickback. */
  private isGraceFor(id: BallId): boolean {
    return id === this.kickedBall && this.inKickbackGrace();
  }

  /** End the kickback grace (used, tilt, ball lost, new game). */
  private endGrace(): void {
    this.savedAtStep = -1;
    this.graceEndsAt = -1;
    this.kickedBall = NO_BALL;
  }

  /**
   * End the tally: credit it (unless forfeit), then serve or end the game.
   * Ending the game submits the final score to the high score exactly once,
   * after the credit and before entering game-over (research Open Question 3).
   */
  private endBonus(): void {
    this.skipRequested = false;
    if (!this.tally.forfeit) this.credit(this.tally.total);
    if (this.ball < BALLS_PER_GAME) {
      this.ball++;
      this.serveBall();
    } else {
      this.newBest = this.highScore.submit(this.score);
      if (this.newBest) this.newBestCount++;
      this.gameOverStep = this.step;
      this.state = "game-over";
      this.flippers.setEnabled(false);
      this.skill.disarm();
      this.save.disarm();
      this.targets?.onGameOver();
    }
  }

  /**
   * A flipper press latched at the top of a fixed step: during `"bonus"` it
   * ends the tally on the next `service()` (a forfeit's hold ignores it). Does
   * nothing in any other state, so a press while playing never shortens a later
   * tally.
   */
  onFlipperPress(): void {
    if (this.state === "bonus") this.skipRequested = true;
  }

  /**
   * Nudge the table: while playing and outside the cooldown, change every ball's
   * velocity by `NUDGE_SPEED` along `NUDGE_DIRS[dir]`, then feed the tilt
   * meter (a warning opens the WARNING window, a tilt enters `"tilted"`, drops
   * the flippers and disarms the skill shot).
   * Every ball on the table is pushed, in the order of `getBalls()`, also one that
   * is not in the ledger: the cabinet moves under all of them. Only a ball in the saucer
   * is not: the cup moves with the cabinet (D-19).
   * Velocity only, never a position write. Call it at the top of a fixed step
   * (between steps, as the `applyImpulse` contract requires). Ignored in any
   * other state, so a tilted or game-over table neither moves nor fills the meter.
   */
  onNudge(dir: NudgeDir): void {
    if (this.state !== "playing") return;
    if (this.step < this.nudgeReadyAtStep) return; // spam guard
    this.nudgeReadyAtStep = this.step + NUDGE_COOLDOWN_STEPS;
    this.nudgeCount++;
    this.lastNudgeDir = dir;
    const d = NUDGE_DIRS[dir];
    const balls = this.world.getBalls();
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b || this.isHeld(b.id)) continue;
      const j = NUDGE_SPEED * ballMass(b.radius);
      this.world.applyImpulse(b.id, d.x * j, d.y * j);
    }
    const outcome = this.tilt.addNudge();
    if (outcome === "warning") this.warningUntilStep = this.step + WARNING_FLASH_STEPS;
    else if (outcome === "tilt") {
      this.state = "tilted";
      this.flippers.setEnabled(false);
      this.skill.disarm();
      this.save.disarm();
      this.endGrace();
      this.tiltWithTwo = this.ledger.size + this.getOwedBalls() > 1;
      for (let i = 0; i < this.ledger.size; i++) this.ledger.resetSearch(this.ledger.at(i));
      this.clearOwed();
      this.targets?.onTilt();
    }
  }

  /**
   * Advance the session clock by one fixed step, decay the tilt meter, step
   * the skill shot with the plunger phase (read after `plunger.applyEdges`, so
   * a press on this step freezes the lane shown on this step) and step the ball
   * save with the x of `activeBallId` (the chute-exit test), then run the tilted
   * ball search (`ballSearch()`, last, so its kick lands between steps). While that ball is
   * held the save stands still, and the grace while the kicked ball is (D-19). Call
   * once per fixed step, after the game edges.
   * It also counts the ball's consecutive resting steps for `isBallOnPlunger()`.
   */
  tick(): void {
    this.step++;
    this.tilt.update();
    this.updateRoles();
    this.chuteRestSteps = this.isChuteAtRest() ? this.chuteRestSteps + 1 : 0;
    const phase = this.plunger.getPhase();
    // The ball snapshot is from the end of the previous world step, i.e. from
    // BEFORE this step's plunger edges. On the step the plunger leaves
    // "charging" (the release that may have just launched the ball) it still
    // shows the ball at rest, and counting that would reopen the rotation under
    // a ball that is leaving. So the rest test only counts once the plunger was
    // already idle on the previous step.
    const ready = this.restsOnPlunger();
    const resting = phase === "idle" && this.prevPlungerPhase === "idle" && ready;
    this.prevPlungerPhase = phase;
    // The bar hint's settle count (06.4.1.1 D-10); the skill-shot rest test above keeps its single-step test.
    this.restSteps = ready ? this.restSteps + 1 : 0;
    this.skill.update(phase, resting);
    // The chute-exit test of the save, on the ball of the turn. NaN never starts the timer.
    const active = this.activeBallId;
    if (!this.isHeld(active)) this.save.update(this.findBall(active)?.x ?? Number.NaN);
    // The grace is a step number, so it stands still when its end moves on with the clock.
    if (this.isHeld(this.kickedBall)) this.graceEndsAt++;
    this.ballSearch();
    this.unjam();
  }

  /**
   * Bring the role of each tracked ball up to date with where the ball is: in play once it
   * has cleared the launch chute (the test that starts the ball save), on the plunger again
   * once it rests there. A held ball stays held until the saucer lets it go.
   * The mark of a ball that starts by itself goes with the chute, and a ball that comes to rest
   * on the plunger while the multiball runs gets it (11 D-43).
   */
  private updateRoles(): void {
    for (let i = 0; i < this.ledger.size; i++) {
      const id = this.ledger.at(i);
      if (this.isHeld(id)) continue;
      const b = this.findBall(id);
      if (!b) continue;
      if (b.x + BALL_RADIUS_M < CHUTE_X) {
        this.ledger.setRole(id, "inPlay");
        this.ledger.setStartsItself(id, false);
      } else if (isRestingInZone(b, PLUNGER_ZONE)) {
        this.ledger.setRole(id, "plunger");
        if (this.isMultiballRunning()) this.ledger.setStartsItself(id, true);
      }
    }
  }

  /** Whether the rules of the multiball say that it runs. Never on a tilted table. */
  private isMultiballRunning(): boolean {
    return this.state === "playing" && this.multiball !== null && this.multiball.isRunning();
  }

  /** Whether there is a ball in the chute and every one there rests in `PLUNGER_ZONE`. */
  private isChuteAtRest(): boolean {
    let resting = false;
    for (let i = 0; i < this.ledger.size; i++) {
      const b = this.ballInChute(this.ledger.at(i));
      if (!b) continue;
      if (!isRestingInZone(b, PLUNGER_ZONE)) return false;
      resting = true;
    }
    return resting;
  }

  /** Whether ball `id` lies in the saucer. */
  private isHeld(id: BallId): boolean {
    return this.ledger.roleOf(id) === "held";
  }

  /** The state of ball `id`, or null when it is not on the table. No ball has the id -1. */
  private findBall(id: BallId): BallState | null {
    if (id === NO_BALL) return null;
    const balls = this.world.getBalls();
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b && b.id === id) return b;
    }
    return null;
  }

  /**
   * The tilted ball search (06.2, 6590dce IN-04). Only while `"tilted"`: count for each tracked
   * ball the consecutive steps on which it `isStuck()`. Any other step resets its count, and a
   * ball that rolls never holds up the count of another one (11 D-28). Untracked balls are never
   * read, and a held ball is left alone: the saucer sends it off. On the `searchSteps`-th still
   * step the count restarts and the ball gets one `BALL_SEARCH_KICK_SPEED` kick, horizontally
   * toward `PLAYFIELD_CENTER_X` (+x left of it, -x at or right of it), while it had fewer than
   * `BALL_SEARCH_KICKS`; after that, the trigger gives the ball up, and this step's `service()`
   * removes it (`removeGivenUp()`).
   *
   * After a tilt with two balls a ball at rest on the plunger is given up at once, also with the
   * search off: nothing on a dead table moves it, and the turn has to end without the player
   * (11 D-28). After a tilt with one ball the player launches it, as ever.
   *
   * It never touches the nudge or tilt state. Allocates nothing.
   */
  private ballSearch(): void {
    if (this.state !== "tilted") return;
    for (let i = 0; i < this.ledger.size; i++) {
      const id = this.ledger.at(i);
      const b = this.isHeld(id) ? null : this.findBall(id);
      if (b && this.isTiltWithTwo() && isRestingInZone(b, PLUNGER_ZONE)) this.ledger.giveUp(id);
      if (!b || this.searchSteps <= 0 || !this.isStuck(b)) {
        this.ledger.clearStillSteps(id);
        continue;
      }
      if (this.ledger.addStillStep(id) < this.searchSteps) continue;
      this.ledger.clearStillSteps(id);
      if (this.ledger.takeSearchKick(id, BALL_SEARCH_KICKS)) this.searchKick(b);
      else this.ledger.giveUp(id);
    }
  }

  /**
   * The ball search in play (11 D-29), only with two balls on the table. Two that come down both
   * bats at the same moment wedge each other between the tips and lie still for good: neither
   * drains, and no rule would ever end the turn. The player frees them with a flip. When nobody
   * does, a ball that `isStuck()` for `searchSteps` consecutive steps gets the kick of the search:
   * one ball alone, because two kicks toward the center would only press them together, and in turns.
   * No ball is given up in play. While a bat is up nothing counts: a still ball may lie on it.
   */
  private unjam(): void {
    if (this.state !== "playing" || this.ledger.size < 2 || this.searchSteps <= 0) return;
    const looks = this.flippers.areAtRest?.() ?? false;
    let next: BallState | null = null;
    for (let i = 0; i < this.ledger.size; i++) {
      const id = this.ledger.at(i);
      const b = this.isHeld(id) ? null : this.findBall(id);
      if (!looks || !b || !this.isStuck(b)) this.ledger.clearStillSteps(id);
      else if (this.ledger.addStillStep(id) >= this.searchSteps) {
        const kicks = this.ledger.getSearchKicks(id);
        if (!next || kicks < this.ledger.getSearchKicks(next.id)) next = b;
      }
    }
    if (!next) return;
    this.ledger.takeSearchKick(next.id, Number.POSITIVE_INFINITY);
    this.searchKick(next);
    for (let i = 0; i < this.ledger.size; i++) this.ledger.clearStillSteps(this.ledger.at(i));
  }

  /** Whether the table tilted with two balls, on it or owed, and the next one is not served yet. */
  private isTiltWithTwo(): boolean {
    return this.tiltWithTwo;
  }

  /**
   * Whether a ball is still at a place where nothing on a dead table moves it: outside
   * `PLUNGER_ZONE` (inclusive bounds) with speed below `BALL_SEARCH_SPEED_EPS` (a speed of
   * exactly the threshold counts as moving). Not `isRestingInZone`, which is the rest test
   * inside the zone.
   */
  private isStuck(b: BallState): boolean {
    const z = PLUNGER_ZONE;
    const inZone = b.x >= z.minX && b.x <= z.maxX && b.y >= z.minY && b.y <= z.maxY;
    return !inZone && Math.hypot(b.vx, b.vy) < BALL_SEARCH_SPEED_EPS;
  }

  /** One search kick, toward the centre line. */
  private searchKick(b: BallState): void {
    this.searchCount++;
    const sign = b.x < PLAYFIELD_CENTER_X ? 1 : -1;
    const j = BALL_SEARCH_KICK_SPEED * ballMass(b.radius);
    this.world.applyImpulse(b.id, sign * j, 0);
  }

  /**
   * Whether the ball with role `plunger`, of two the upper one, is resting in the plunger zone
   * (false with no such ball). A ball that comes to rest there gets the role in `updateRoles()`,
   * earlier in the same tick.
   */
  private restsOnPlunger(): boolean {
    const b = this.findBall(this.upperOnPlunger());
    return b !== null && isRestingInZone(b, PLUNGER_ZONE);
  }

  /** The highest ball on the table among those with role `plunger`, or -1. */
  private upperOnPlunger(): BallId {
    let upper: BallState | null = null;
    for (let i = 0; i < this.ledger.size; i++) {
      const id = this.ledger.at(i);
      const b = this.ledger.roleOf(id) === "plunger" ? this.findBall(id) : null;
      if (b && (!upper || b.y < upper.y)) upper = b;
    }
    return upper?.id ?? NO_BALL;
  }

  /**
   * Rule hook (`RuleHooks`): a registered scoring switch from
   * `ReactiveElements`, after its own award. The first switch after the arm
   * resolves the skill shot; the lit rollover awards its value through
   * `award()`. It also feeds this ball's bonus counters (`bank`: the rollover
   * completed the 3-lit bank), and goes on to the attached targets with the ball that made it
   * (`NO_BALL`: none). Only awards and records; never touches the world.
   */
  onSwitch(kind: SwitchKind, elementId: number, bank = false, ballId: BallId = NO_BALL): void {
    if (kind === "lane" && this.state === "playing" && !this.scoredLanes.includes(elementId)) {
      this.scoredLanes.push(elementId);
    }
    if (this.state === "playing") this.bonusCounters.count(kind, bank);
    const v = this.skill.resolve(kind, elementId);
    if (v > 0) {
      this.award(v);
      this.lastSkillStep = this.step;
      this.lastSkillValue = v;
    }
    this.targets?.onSwitch(kind, elementId, ballId);
  }

  /** Rule hook (`RuleHooks`): the saucer took a ball in. Ignored for one that is not tracked. */
  onHold(ballId: BallId): void {
    this.ledger.setRole(ballId, "held");
  }

  /** Rule hook (`RuleHooks`): the saucer sent the ball off. Ignored for one that is not tracked. */
  onRelease(ballId: BallId): void {
    this.ledger.setRole(ballId, "inPlay");
  }

  /**
   * Spend the ball save as a kickback (the 06-08 center post, through
   * `RuleHooks`). Returns true only while playing, for a tracked ball, with
   * the save timer running; otherwise returns false and changes nothing. A
   * drain of the same ball inside the grace is then kept as a backstop
   * re-serve that does not count again (research A4, 06-REVIEW CR-01).
   *
   * The grace ends at the later of `KICKBACK_GRACE_STEPS` after the kick (the
   * kicked ball that falls straight back) and the last step the unspent save
   * would have backstopped. With `remaining` steps left on this step, the next
   * `remaining - 1` ticks keep the save running and the one after times it out,
   * so the backstop would have covered drains through `step + remaining - 1`.
   * The kick therefore never leaves the player worse off than the backstop.
   */
  trySave(ballId: BallId): boolean {
    if (this.state !== "playing" || !this.ledger.has(ballId)) return false;
    const remaining = this.save.getRemaining(); // read BEFORE consume
    if (!this.save.consume()) return false;
    this.saveCount++;
    this.lastSaveKind = "kickback";
    this.lastSaveStep = this.step;
    this.savedAtStep = this.step;
    this.kickedBall = ballId;
    this.graceEndsAt = this.step + Math.max(KICKBACK_GRACE_STEPS, remaining - 1);
    return true;
  }

  // Presentation counters: read-only getters that change no behavior.

  /** The best score (stored, or the best submitted since boot). */
  getBest(): number {
    return this.highScore.getBest();
  }

  /** Whether the game that just ended set a new best (false again after `onStart()`). */
  isNewBest(): boolean {
    return this.newBest;
  }

  /** New bests since construction (one per game at most). */
  getNewBestCount(): number {
    return this.newBestCount;
  }

  /** `getStep()` at the most recent game over (-1 before any). */
  getGameOverStep(): number {
    return this.gameOverStep;
  }

  /** Saves since construction, kickback or backstop. */
  getSaveCount(): number {
    return this.saveCount;
  }

  /**
   * Backstop re-serves since construction (the ball drained and came back on
   * the plunger), counted on every path: a backstop that spends the save
   * raises `getSaveCount()` on the same step, a kickback's grace backstop does
   * not (06-REVIEW WR-01).
   */
  getReserveCount(): number {
    return this.reserveCount;
  }

  /** How the most recent save was spent ("none" before any). */
  getLastSaveKind(): SaveKind | "none" {
    return this.lastSaveKind;
  }

  /**
   * `getStep()` at the most recent save of the ball in play (-1 before any,
   * and again once that ball drains to the bonus or a new game starts).
   */
  getLastSaveStep(): number {
    return this.lastSaveStep;
  }

  /**
   * The save lamp: off in any state but playing. While playing, inside a
   * kickback's grace it stays lit for the protection the grace still gives
   * (06-REVIEW IN-02): steady while more than `BALL_SAVE_BLINK_STEPS` grace
   * steps follow this one, blink for the rest. A grace that runs to the end of
   * the original window therefore reads as the save would have (blinking one
   * step sooner), and a kick late in the window blinks through the
   * `KICKBACK_GRACE_STEPS` floor. Otherwise it is the `BallSave` phase.
   */
  getSaveLampPhase(): SaveLampPhase {
    if (this.state !== "playing") return "off";
    if (this.inKickbackGrace()) {
      return this.graceEndsAt - this.step > BALL_SAVE_BLINK_STEPS ? "steady" : "blink";
    }
    return this.save.lampPhase();
  }

  /** Fixed steps advanced by `tick()` since construction. */
  getStep(): number {
    return this.step;
  }

  /** The skill-shot phase. */
  getSkillPhase(): SkillPhase {
    return this.skill.getPhase();
  }

  /** The lit skill-shot lane's element id, or -1 when not armed. */
  getSkillLitLane(): number {
    return this.skill.getLitLane();
  }

  /** Skill shots made this game. */
  getSkillShotCount(): number {
    return this.skill.getCount();
  }

  /** Value of the most recent skill shot this game (0 before any). */
  getLastSkillValue(): number {
    return this.lastSkillValue;
  }

  /**
   * `getStep()` at the most recent skill shot of the ball in play (-1 before
   * any, and again once that ball drains to the bonus or a new game starts).
   */
  getLastSkillStep(): number {
    return this.lastSkillStep;
  }

  /** Lane of the most recent skill shot this game (-1 before any). */
  getLastSkillLane(): number {
    return this.skill.getLastLane();
  }

  /**
   * Drains of tracked balls since construction (a stray id never counts). A
   * backstop save counts too: the ball did drain (06-06 keys the drain cue on it).
   * A ball that the ball search gave up does not: see `getGiveUpCount()`.
   */
  getDrainCount(): number {
    return this.drainCount;
  }

  /** Accepted nudges since construction. */
  getNudgeCount(): number {
    return this.nudgeCount;
  }

  /** Direction of the most recent accepted nudge ("left" before any). */
  getLastNudgeDir(): NudgeDir {
    return this.lastNudgeDir;
  }

  /**
   * Ball-search kicks since construction (06.2). A future coil cue keys on it;
   * there is no cue this phase. Never counted as a nudge.
   */
  getBallSearchCount(): number {
    return this.searchCount;
  }

  /**
   * Balls that the ball search gave up since construction (06.2 WR-01): taken off the table
   * where they lay, with the turn forfeited. Never counted as a drain.
   */
  getGiveUpCount(): number {
    return this.giveUpCount;
  }

  /**
   * Center x (m) of the most recent ball given up, just before it was removed (NaN before any), or
   * of the one `back` balls before it: two can go on one step. `back` has to be below
   * `LEDGER_PLACES`, because no older place is kept.
   */
  getLastGiveUpX(back = 0): number {
    return this.giveUpX[(this.giveUpCount - 1 - back) % LEDGER_PLACES] ?? Number.NaN;
  }

  /** Center y (m) of the same ball. */
  getLastGiveUpY(back = 0): number {
    return this.giveUpY[(this.giveUpCount - 1 - back) % LEDGER_PLACES] ?? Number.NaN;
  }

  /** Fixed steps since the end of the turn that entered `"bonus"`; 0 in any other state. */
  getBonusElapsed(): number {
    return this.state === "bonus" ? this.step - this.bonusStartStep : 0;
  }

  /** The most recent drain's tally (read-only; overwritten on the next drain). */
  getBonusTally(): Readonly<BonusTally> {
    return this.tally;
  }

  /** The most recent drain's bonus total (0 for a forfeit). */
  getBonusTotal(): number {
    return this.tally.total;
  }

  /** Whether the bonus tally in progress is a tilt forfeit (false outside `"bonus"`). */
  isBonusForfeit(): boolean {
    return this.state === "bonus" && this.tally.forfeit;
  }

  /** Whether the inlane `elementId` scored on this ball (cleared on every serve). */
  isInlaneScored(elementId: number): boolean {
    return this.scoredLanes.includes(elementId);
  }

  /**
   * Whether the HUD shows WARNING: for `WARNING_FLASH_STEPS` steps after a
   * warning edge, and only while playing (a tilt or a serve ends it).
   */
  isWarning(): boolean {
    return this.state === "playing" && this.step < this.warningUntilStep;
  }

  /**
   * Whether the ball on the plunger is ready: it has rested in
   * PLUNGER_ZONE (the shared isRestingInZone test) for PLUNGER_HINT_SETTLE_STEPS
   * consecutive ticks and still rests now; false with no ball there, and for one that starts
   * by itself: it does not wait for the player. The settle rides
   * out the bounce apexes of a weak-plunge fall-back (06.4.1.1-REVIEW CR-01).
   * Read-only; the bar hint reads it, and the count is never read by the sim
   * (06.4.1.1 D-01, D-02, D-10).
   */
  isBallOnPlunger(): boolean {
    return (
      this.restSteps >= PLUNGER_HINT_SETTLE_STEPS &&
      this.restsOnPlunger() &&
      !this.ledger.startsItself(this.upperOnPlunger())
    );
  }

  /** The tilt meter level (read-only; for tests and diagnosis). */
  getTiltLevel(): number {
    return this.tilt.getLevel();
  }

  /**
   * The ball the plunger launches: the one on the plunger, else the first one in play, else
   * the one in the saucer, else -1. With one ball it is that ball, wherever it is.
   */
  get activeBallId(): BallId {
    const onPlunger = this.ledger.firstWithRole("plunger");
    if (onPlunger !== NO_BALL) return onPlunger;
    const inPlay = this.ledger.firstWithRole("inPlay");
    return inPlay !== NO_BALL ? inPlay : this.ledger.at(0);
  }

  /**
   * The ball that starts by itself on this step, or -1: a marked one, once every ball in the
   * chute has lain still for `SELF_START_REST_STEPS` ticks (11 D-15). `composeGame()` gives it a
   * full plunge right after `tick()`. Of two on top of each other it is the upper one, because
   * the lower one cannot get out (11 D-16). When that is the player's ball, a marked one below it
   * waits until it is gone.
   */
  getSelfStartBallId(): BallId {
    if (this.chuteRestSteps < SELF_START_REST_STEPS) return NO_BALL;
    const id = this.upperOnPlunger();
    return this.ledger.startsItself(id) ? id : NO_BALL;
  }

  /**
   * How long the ball that will start by itself has waited for it: ticks in a row on which
   * every ball in the chute lay still, `SELF_START_REST_STEPS` or more on the tick of the start.
   * 0 when none will, and 0 again when the rest is broken off. For the drawing of the plunger
   * (`PlungerMotion`): no rule asks for it.
   */
  getSelfStartRest(): number {
    return this.ledger.startsItself(this.upperOnPlunger()) ? this.chuteRestSteps : 0;
  }

  /**
   * The ball that a release of the plunger launches: `activeBallId`, and of two on the plunger
   * the upper one, but never one that starts by itself, and none at all while the multiball runs.
   * So a key that is let go on the very step a ball comes to rest cannot launch it at another
   * strength (11 D-15).
   */
  getHandBallId(): BallId {
    if (this.isMultiballRunning()) return NO_BALL;
    const upper = this.upperOnPlunger();
    const id = upper !== NO_BALL ? upper : this.activeBallId;
    return this.ledger.startsItself(id) ? NO_BALL : id;
  }

  /** Balls that will still be fed in this turn: they wait for a free chute (11 D-16). */
  getOwedBalls(): number {
    return this.owedSelfStarts + this.owedByHand;
  }

  /** Whether any ball is in play: clear of the chute and not held. */
  isBallInPlay(): boolean {
    return this.ledger.firstWithRole("inPlay") !== NO_BALL;
  }

  /** Number of balls the session tracks: 0 in game over and during the bonus tally. */
  getBallCount(): number {
    return this.ledger.size;
  }

  /** What ball `id` is doing, or null for a ball the session does not track. */
  getBallRole(id: BallId): BallRole | null {
    return this.ledger.roleOf(id);
  }

  /**
   * Whether a ball is held, tilted or not. With none in play it stops the spinner's lit time
   * (10 D-11).
   */
  isBallHeld(): boolean {
    return this.ledger.firstWithRole("held") !== NO_BALL;
  }

  /**
   * Whether the clock of a mission runs (10 D-10, D-11): while playing, with a ball in play
   * and none held. So it stands on the plunger, on the way up the chute and after a re-serve
   * until the ball clears the chute.
   * A ball in play that drops back into the open chute keeps its role until it rests on the
   * plunger, so the clock runs on for about 1.1 s there. That is accepted (D-10).
   */
  isMissionClockRunning(): boolean {
    return this.state === "playing" && !this.isBallHeld() && this.isBallInPlay();
  }

  /** The current ball number: 0 before the first game, then 1..BALLS_PER_GAME. */
  getBall(): number {
    return this.ball;
  }

  /** The current state. */
  getState(): GameState {
    return this.state;
  }

  /** Whether a game has ever been started (the HUD's attract line). */
  hasPlayed(): boolean {
    return this.played;
  }

  /**
   * Whether contacts score right now: only while a ball is in play and not
   * tilted, so a tilt kills every rule (kicks, points, lights) at once.
   */
  isLive(): boolean {
    return this.state === "playing";
  }

  /** Add points; ignores invalid input, no-op when not live, saturates. */
  award(points: number): void {
    if (!Number.isSafeInteger(points) || points < 0) return;
    if (!this.isLive()) return;
    this.addPoints(points);
  }

  /**
   * Credit the bonus: `award()`'s guard without the `isLive()` gate, so it is
   * never dropped in `"bonus"` (research Pitfall 1). Ignores invalid input,
   * saturates.
   */
  private credit(points: number): void {
    if (!Number.isSafeInteger(points) || points < 0) return;
    this.addPoints(points);
  }

  /** Add a validated non-negative safe integer, saturating at MAX_SAFE_INTEGER. */
  private addPoints(points: number): void {
    const headroom = Number.MAX_SAFE_INTEGER - this.score;
    this.score = points >= headroom ? Number.MAX_SAFE_INTEGER : this.score + points;
  }

  /** The running score (kept after game over until the next start). */
  getScore(): number {
    return this.score;
  }

  /**
   * Serve a ball: tilt cleared, inlane flags cleared, state playing, one ball
   * at the spawn, the flippers on, then the skill shot and the ball save armed
   * (game start and every next ball). A backstop re-serve of the same ball
   * goes through `reServe()` instead, or it would clear the inlane flags.
   */
  private serveBall(): void {
    this.clearTilt();
    this.scoredLanes.length = 0;
    this.bonusCounters.reset();
    this.skipRequested = false;
    this.tiltWithTwo = false;
    this.state = "playing";
    this.feedBall();
    this.flippers.setEnabled(true);
    this.skill.arm();
    this.save.arm();
    this.targets?.onServe();
  }

  /**
   * Re-serve the same ball after a backstop save: only a new ball at the spawn.
   * State stays playing and the flippers stay on; the counters,
   * inlane flags and tilt meter are untouched and the save is not re-armed
   * (research A3). The skill shot is disarmed, so the same ball never gets a
   * second attempt (06-REVIEW IN-04).
   */
  private reServe(): void {
    this.feedBall();
    this.skill.disarm();
    this.targets?.onReServe();
  }

  /**
   * Put one ball on the plunger and into the ledger: the only way a ball of the game gets on
   * the table. What a new turn resets is up to `serveBall()`. Returns the id of the ball.
   */
  private feedBall(): BallId {
    this.restSteps = 0;
    this.chuteRestSteps = 0;
    const id = this.world.addBall(this.spawn);
    this.ledger.add(id, "plunger");
    return id;
  }

  /** Clear the tilt meter and the WARNING window (a new ball or a new game). */
  private clearTilt(): void {
    this.tilt.reset();
    this.warningUntilStep = 0;
  }

  /** Bus listener, bound once: record the drain of a tracked ball, never touch the world here. */
  private readonly onEvent = (e: CollisionEvent): void => {
    if (e.elementKind === "drain") this.ledger.recordDrain(e.ballId);
  };
}
