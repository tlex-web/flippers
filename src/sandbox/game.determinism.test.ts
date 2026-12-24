import { describe, it, expect, vi } from "vitest";

import { ANCHOR_CHARGE, EXPECTED_STEPS, playScriptedGame as play } from "../harness/scripted-game";

// Heavy simulation suite: the 5 s default timeout is too tight under load, so
// this file alone gets 30 s (05-REVIEW IN-07; the fast suites keep the default).
vi.setConfig({ testTimeout: 30_000 });

/**
 * Replay determinism of the finished game (plan 04-08 Task 3, GAME-01..03,
 * threat T-04-18; extended to the Phase-6 rules by plan 06-14, D-23): the whole
 * rules stack, not just the physics, is a pure function of the fixed-step input
 * timeline. The render cadence changes nothing.
 *
 * Three fresh games, each the exact `main.ts` composition (GameSession with
 * `{ plunger }`, the production ball-save window and the default in-memory high
 * score; the session as ReactiveElements' rule hooks; the flipper-press bonus
 * skip latch in the step body), are driven for the same real time at 60, 120
 * and 144 Hz render cadences. Keys are injected by a wrapper that runs BEFORE
 * the composition's `onFixedStep`, keyed by the fixed-step index, so each key
 * lands on the same step whatever the frame chunking.
 *
 * The script is two fixed keys plus reactions to session state observed at the
 * top of a fixed step (pure functions of the fixed-step timeline, so they stay
 * cadence-independent; a divergence would itself be the failure this gate
 * catches):
 * - Enter on step 0, then the D-05 anchor on ball 1: Space held for exactly 61
 *   charging steps after the 120-step settle, with lane 401 lit (06-01), so
 *   the first switch is rollover 401 and a skill shot is awarded.
 * - The first non-forfeit bonus tally is ended 10 steps in by a left flipper
 *   press (D-12, the skip latch).
 * - A ball resting on the plunger with the plunger idle (every serve and
 *   backstop re-serve after the anchor) is launched with a full plunge.
 * - Ball 2 is tilted with four nudges 32 steps apart (just past
 *   NUDGE_COOLDOWN_STEPS), 240 steps after its launch, so its tally is a
 *   forfeit (D-13).
 * - The save window (840 steps) lets the center post kick a center drain back
 *   (06-08) or a drain be re-served (06-07).
 * - Ball 3 drains, its tally ends, the game ends and the final score is
 *   submitted to the session's in-memory high score as a new best (PLSH-08).
 *
 * Asserted bit-identical across the three: the step counts, the score, the ball
 * number, the state, `hasPlayed()`, the skill-shot count, the save count and
 * kind, the drain count, the best, `isNewBest()`, a periodic in-play trace of
 * (step, score, active ball x, y), every ball's (id, x, y, vx, vy, angle) and
 * both flipper angles. Non-vacuous in every run: the anchor skill shot landed at
 * the anchor charge, at least one save fired, a tally was skipped, a tilted ball
 * forfeited, and the game reached game-over on a new best.
 *
 * In every run the session's list of balls (`getBallCount()`) also equals the balls on the
 * table after each of the 4,800 steps, with none in the tally or in game over (09 D-20).
 *
 * TOTAL_MS is parked in the middle of a fixed step, as in
 * `src/sim/loop.determinism.test.ts`, so float summation across cadences
 * cannot move the executed step count. If the tuning changes, move script
 * steps, never assertions.
 */

const FRAME_60_HZ = 1000 / 60;
const FRAME_120_HZ = 1000 / 120;
const FRAME_144_HZ = 1000 / 144;

describe("game replay determinism across render cadences (GAME-01..03, D-23)", () => {
  it("the same key timeline gives the same Phase-6 game at 60, 120 and 144 Hz", () => {
    const a = play(FRAME_60_HZ);
    const b = play(FRAME_120_HZ);
    const c = play(FRAME_144_HZ);

    for (const run of [a, b, c]) {
      expect(run.steps).toBe(EXPECTED_STEPS);
      expect(run.totalSteps).toBe(EXPECTED_STEPS);
      // Not vacuous: every run started a game and exercised every Phase-6 rule.
      expect(run.hasPlayed).toBe(true);
      expect(run.sawTilt).toBe(true);
      // The D-05 anchor skill shot on ball 1, at the anchor's exact charge.
      expect(run.anchorCharge).toBe(ANCHOR_CHARGE);
      expect(run.skillShotCount).toBeGreaterThanOrEqual(1);
      // At least one ball save (kickback or backstop).
      expect(run.saveCount).toBeGreaterThanOrEqual(1);
      expect(run.lastSaveKind).not.toBe("none");
      // A tally skipped by a flipper press, and a tilted ball's forfeit.
      expect(run.sawSkip).toBe(true);
      expect(run.sawForfeit).toBe(true);
      // Three balls drained and the game ended on a new in-memory best.
      expect(run.drainCount).toBeGreaterThanOrEqual(3);
      expect(run.ball).toBe(3);
      expect(run.state).toBe("game-over");
      expect(run.isNewBest).toBe(true);
      expect(run.best).toBe(run.score);
      expect(run.score).toBeGreaterThan(0);
      // The session tracks exactly the balls on the table, on every step (09 D-20).
      expect(run.countChecks).toBe(EXPECTED_STEPS);
      expect(run.countMismatches).toBe(0);
      expect(run.sawPlungerBall).toBe(true);
      expect(run.sawBallInPlay).toBe(true);
    }

    // Exact equality: identical step inputs and no hidden time or random source.
    for (const run of [b, c]) {
      expect(run.score).toBe(a.score);
      expect(run.ball).toBe(a.ball);
      expect(run.state).toBe(a.state);
      expect(run.hasPlayed).toBe(a.hasPlayed);
      expect(run.skillShotCount).toBe(a.skillShotCount);
      expect(run.saveCount).toBe(a.saveCount);
      expect(run.lastSaveKind).toBe(a.lastSaveKind);
      expect(run.drainCount).toBe(a.drainCount);
      expect(run.best).toBe(a.best);
      expect(run.isNewBest).toBe(a.isNewBest);
      expect(run.trace).toEqual(a.trace);
      expect(run.balls).toEqual(a.balls);
      expect(run.flippers).toEqual(a.flippers);
    }
  });
});
