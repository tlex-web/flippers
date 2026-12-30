/**
 * The scripted game: the `main.ts` composition driven by a fixed key timeline
 * plus reactions to session state, at any render cadence.
 *
 * The doc block of `src/sandbox/game.determinism.test.ts` describes the script.
 * It lives here so that this cadence proof and the `game` replay
 * (`replay-scenarios.ts`) drive the same game.
 */

import type { CollisionRouter } from "../app/collision-router";
import { isRestingInZone } from "../control/plunger-controller";
import { bonusDurationSteps } from "../game/bonus";
import type { GameSession, GameState, SaveKind } from "../game/game-session";
import { FlipperInput, type KeyEventLike } from "../input/flipper-input";
import { GameInput } from "../input/game-input";
import { PlungerInput } from "../input/plunger-input";
import { FIXED_DT, PLUNGER_CHARGE_RATE, PLUNGER_MAX_CHARGE } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallState } from "../physics/types";
import { FixedStepLoop } from "../sim/loop";
import { PLUNGER_ZONE, TABLE_SPEC, type TableSpec } from "../table/spec";
import { composeGame } from "./compose-game";

const STEP_MS = FIXED_DT * 1000;

/**
 * 40 simulated seconds: three balls, two tallies, a forfeit and game over fit
 * inside. (30 s until the kickback grace, 06-REVIEW CR-01: a kicked ball that
 * fell straight back is now re-served, so ball 3's tally was still running at
 * 30 s.)
 */
export const EXPECTED_STEPS = 4800;
const TOTAL_MS = (EXPECTED_STEPS + 0.5) * STEP_MS;

/**
 * The anchor hold of the `game` recordings in the closed sets `v1.1` and `v1.1-targets`, in
 * charging steps. Never change it (09-REVIEW WR-01). v1.0's recording holds for 62.
 */
export const RECORDED_ANCHOR_HOLD_STEPS = 61;

/**
 * D-05: the anchor hold on the table that ships, in charging steps (06-01). 61 is the middle
 * of the 60 to 62 that reach the middle top lane on the refits (08-10). It may change with
 * the table, because no recording reads it. The other numbers of the script decide the two
 * recordings as well.
 */
const ANCHOR_HOLD_STEPS = 61;
/**
 * The anchor press: the start lands on step 0 and the ball settles for 120
 * steps (lane 401 lit), so Space goes down on step 121 and comes up on the
 * step after the last charging update.
 */
const ANCHOR_PRESS_STEP = 121;
/** The release charge the anchor must produce (exact: an integer step count times constants). */
export const ANCHOR_CHARGE = ANCHOR_HOLD_STEPS * PLUNGER_CHARGE_RATE * FIXED_DT;

/** A full-charge hold: past the cap, so the charge is clamped at 1. */
const FULL_HOLD_STEPS = Math.ceil(PLUNGER_MAX_CHARGE / (PLUNGER_CHARGE_RATE * FIXED_DT)) + 10;

/** Steps into the first non-forfeit tally at which the flipper press skips it. */
const SKIP_AFTER_STEPS = 10;
/** Steps after ball 2's launch at which the four tilting nudges start. */
const TILT_AFTER_LAUNCH_STEPS = 240;
/** Nudge spacing: just past NUDGE_COOLDOWN_STEPS (30), so every one is accepted. */
const NUDGE_SPACING_STEPS = 32;
/** Trace sample period, in fixed steps. */
const TRACE_EVERY_STEPS = 120;

/** Which input a scripted key goes to. */
type Device = "flipper" | "plunger" | "game";

interface ScriptedKey {
  readonly step: number;
  readonly device: Device;
  readonly code: string;
  readonly down: boolean;
}

/** A down at `downAt` and an up at `upAt` on one device. */
function press(device: Device, code: string, downAt: number, upAt: number): ScriptedKey[] {
  return [
    { step: downAt, device, code, down: true },
    { step: upAt, device, code, down: false },
  ];
}

/**
 * The fixed part of the timeline (fixed-step indices, 0-based), with the anchor released on
 * step `anchorRelease`. Both bats are tapped while ball 1 settles in the shooter lane, clear
 * of the playfield, so the flipper relay and both coils run without touching the anchor.
 */
const scriptFor = (anchorRelease: number): readonly ScriptedKey[] =>
  [
    ...press("game", "Enter", 0, 2),
    ...press("flipper", "KeyZ", 20, 40),
    ...press("flipper", "Slash", 50, 70),
    ...press("plunger", "Space", ANCHOR_PRESS_STEP, anchorRelease),
  ].sort((a, b) => a.step - b.step);

function key(code: string): KeyEventLike {
  return { code, repeat: false, preventDefault: () => {} };
}

interface FlipperSample {
  readonly id: number;
  readonly angle: number;
}

export interface Outcome {
  readonly steps: number;
  readonly totalSteps: number;
  readonly score: number;
  readonly ball: number;
  readonly state: GameState;
  readonly hasPlayed: boolean;
  readonly skillShotCount: number;
  readonly saveCount: number;
  readonly lastSaveKind: SaveKind | "none";
  readonly drainCount: number;
  readonly best: number;
  readonly isNewBest: boolean;
  readonly sawTilt: boolean;
  /** A tilted ball's tally was seen as a forfeit (`isBonusForfeit()`). */
  readonly sawForfeit: boolean;
  /** A tally left "bonus" before its `bonusDurationSteps` elapsed. */
  readonly sawSkip: boolean;
  /** Fixed steps after which the session's ball count was compared with the table's. */
  readonly countChecks: number;
  /**
   * Of these, the steps where the two differed, where a ball was left in the bonus tally or in
   * game over, or where a turn had another number of balls than it may have (09 D-20): one, and
   * with the rules of the lock up to two (11 D-31). Must be 0.
   */
  readonly countMismatches: number;
  /** A tracked ball was seen on the plunger, and one in play. */
  readonly sawPlungerBall: boolean;
  readonly sawBallInPlay: boolean;
  /** `getLastReleaseCharge()` right after the anchor release. */
  readonly anchorCharge: number;
  /** (step, score, active ball x, y) every TRACE_EVERY_STEPS steps (NaN x, y with no ball). */
  readonly trace: readonly number[];
  readonly balls: readonly BallState[];
  readonly flippers: readonly FlipperSample[];
}

/** What a driven game exposes to an observer. Read-only by contract. */
export interface ScriptedGameView {
  readonly world: PlanckWorld;
  readonly session: GameSession;
  readonly router: CollisionRouter;
}

/**
 * Build the game of `main.ts` (`composeGame`), play the script at `frameMs`, sample the end.
 *
 * Both hooks are observers and must not change the game. `onStep` runs at the
 * end of every fixed step, after `session.service()`. `onSetup` runs once
 * before the first step, so a bus listener misses no event.
 *
 * It plays the table that ships, with the rules of the new targets, the missions and the lock
 * on. The `game` replay names its own table (09 D-27) and its own anchor hold, and turns the
 * missions (10 D-34), the lock (11 D-33) and the finale (12 D-31) off by name. The finale is also
 * off here unless asked for.
 */
export function playScriptedGame(
  frameMs: number,
  onStep?: (view: ScriptedGameView) => void,
  onSetup?: (view: ScriptedGameView) => void,
  table: TableSpec = TABLE_SPEC,
  targetRules = true,
  anchorHoldSteps = ANCHOR_HOLD_STEPS,
  missionRules = true,
  lockRules = true,
  finaleRules = false,
): Outcome {
  const anchorRelease = ANCHOR_PRESS_STEP + anchorHoldSteps;
  const script = scriptFor(anchorRelease);
  const world = new PlanckWorld({ table });

  const input = new FlipperInput();
  const plungerInput = new PlungerInput();
  const gameInput = new GameInput();

  // The browser's game: the production ball-save window and the default in-memory
  // high score.
  const {
    plunger,
    router,
    session,
    lockRules: twoBalls,
    beforeStep,
    afterStep,
  } = composeGame(world, {
    isHeld: (side) => input.isHeld(side),
    targetRules,
    missionRules,
    lockRules,
    finaleRules,
  });

  const loop = new FixedStepLoop(world);

  const view: ScriptedGameView = { world, session, router };
  onSetup?.(view);

  function onFixedStep(): void {
    const edges = input.drainEdges();
    const pe = plungerInput.drainEdges();
    beforeStep(edges, pe, plungerInput.isHeld(), gameInput.drainEdges());
  }
  // The session's list of balls against the table, on every step (09 D-20, T-09-20). It
  // stands here and not in the session: the `nudge` replay adds a ball of its own.
  let countChecks = 0;
  let countMismatches = 0;
  let sawPlungerBall = false;
  let sawBallInPlay = false;
  /** Whether the state of the game allows `count` balls on the table. */
  function mayHave(count: number): boolean {
    const state = session.getState();
    if (state === "bonus" || state === "game-over") return count === 0;
    if (!twoBalls) return count === 1;
    // A ball that waits for a free chute is owed, and may be the only one there is.
    return count === 1 || count === 2 || (count === 0 && session.getOwedBalls() > 0);
  }
  function checkLedger(): void {
    const balls = world.getBalls();
    countChecks++;
    if (session.getBallCount() !== balls.length || !mayHave(balls.length)) countMismatches++;
    for (const b of balls) {
      const role = session.getBallRole(b.id);
      if (role === "plunger") sawPlungerBall = true;
      else if (role === "inPlay") sawBallInPlay = true;
      // A ball in the cup is tracked too. Today's script catches none with the 0.10 m ball.
      else if (role === null) countMismatches++;
    }
  }

  function onPostStep(): void {
    afterStep();
    checkLedger();
    onStep?.(view);
  }

  // Script state: the fixed keys, the keys the reactions scheduled, and what
  // the reactions observed. Every reaction reads session state at the top of a
  // fixed step, before that step's keys, so it is keyed by the step index only.
  let stepIndex = 0;
  let next = 0;
  const pending: ScriptedKey[] = [];
  let launchBusyUntil = 0;
  let tiltScheduled = false;
  let skipScheduled = false;
  let prevState: GameState = session.getState();
  let bonusElapsed = 0;
  let bonusDuration = 0;
  let sawTilt = false;
  let sawForfeit = false;
  let sawSkip = false;
  let anchorCharge = Number.NaN;
  const trace: number[] = [];

  function schedule(keys: readonly ScriptedKey[]): void {
    for (const k of keys) pending.push(k);
  }

  function activeBall(): BallState | null {
    const id = session.activeBallId;
    for (const b of world.getBalls()) if (b.id === id) return b;
    return null;
  }

  function react(): void {
    const state = session.getState();
    if (state === "tilted") sawTilt = true;
    if (session.isBonusForfeit()) sawForfeit = true;

    // Bonus: remember how far the tally got; skip the first non-forfeit one.
    if (state === "bonus") {
      const tally = session.getBonusTally();
      bonusElapsed = session.getBonusElapsed();
      bonusDuration = bonusDurationSteps(tally.places, tally.forfeit);
      if (prevState !== "bonus" && !tally.forfeit && !skipScheduled) {
        skipScheduled = true;
        schedule(
          press("flipper", "KeyZ", stepIndex + SKIP_AFTER_STEPS, stepIndex + SKIP_AFTER_STEPS + 2),
        );
      }
    } else if (prevState === "bonus" && bonusElapsed < bonusDuration - 1) {
      // A natural end is last observed at elapsed = duration - 1.
      sawSkip = true;
    }

    if (stepIndex === anchorRelease + 1) anchorCharge = plunger.getLastReleaseCharge();

    // Launch any ball resting on the plunger after the anchor, at full charge;
    // ball 2's launch also schedules its tilt.
    if (state === "playing" && stepIndex > anchorRelease && stepIndex >= launchBusyUntil) {
      const b = activeBall();
      if (b && plunger.getPhase() === "idle" && isRestingInZone(b, PLUNGER_ZONE)) {
        const at = stepIndex + 1;
        schedule(press("plunger", "Space", at, at + FULL_HOLD_STEPS));
        launchBusyUntil = at + FULL_HOLD_STEPS + 2;
        if (session.getBall() === 2 && !tiltScheduled) {
          tiltScheduled = true;
          const t = at + FULL_HOLD_STEPS + TILT_AFTER_LAUNCH_STEPS;
          for (let i = 0; i < 4; i++) {
            const s = t + i * NUDGE_SPACING_STEPS;
            schedule(press("game", "KeyX", s, s + 2));
          }
        }
      }
    }

    if (stepIndex % TRACE_EVERY_STEPS === 0) {
      const b = activeBall();
      trace.push(stepIndex, session.getScore(), b ? b.x : Number.NaN, b ? b.y : Number.NaN);
    }
    prevState = state;
  }

  function deliver(k: ScriptedKey): void {
    const target =
      k.device === "flipper" ? input : k.device === "plunger" ? plungerInput : gameInput;
    if (k.down) target.handleKeyDown(key(k.code));
    else target.handleKeyUp(key(k.code));
  }

  // The script wrapper: observe and react, deliver this step's keys, then run
  // the composition's step body.
  function scriptedStep(): void {
    react();
    while (next < script.length) {
      const k = script[next];
      if (!k || k.step !== stepIndex) break;
      deliver(k);
      next++;
    }
    for (let i = 0; i < pending.length;) {
      const k = pending[i];
      if (k && k.step === stepIndex) {
        deliver(k);
        pending.splice(i, 1);
      } else i++;
    }
    onFixedStep();
    stepIndex++;
  }

  const fullFrames = Math.floor(TOTAL_MS / frameMs);
  let steps = 0;
  for (let i = 0; i < fullFrames; i++) steps += loop.advance(frameMs, scriptedStep, onPostStep);
  const remainder = TOTAL_MS - fullFrames * frameMs;
  if (remainder > 0) steps += loop.advance(remainder, scriptedStep, onPostStep);

  return {
    steps,
    totalSteps: loop.totalSteps,
    score: session.getScore(),
    ball: session.getBall(),
    state: session.getState(),
    hasPlayed: session.hasPlayed(),
    skillShotCount: session.getSkillShotCount(),
    saveCount: session.getSaveCount(),
    lastSaveKind: session.getLastSaveKind(),
    drainCount: session.getDrainCount(),
    best: session.getBest(),
    isNewBest: session.isNewBest(),
    sawTilt,
    sawForfeit,
    sawSkip,
    countChecks,
    countMismatches,
    sawPlungerBall,
    sawBallInPlay,
    anchorCharge,
    trace,
    balls: world.getBalls().map((b) => ({ ...b })),
    flippers: world.getFlippers().map((f) => ({ id: f.id, angle: f.angle })),
  };
}
