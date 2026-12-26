import { describe, it, expect, vi } from "vitest";

import { isRestingInZone, type PlungerController } from "../control/plunger-controller";
import type { GameSession } from "../game/game-session";
import type { ReactiveElements, RuleHooks, SwitchKind } from "../game/reactive-elements";
import type { TableTargets } from "../game/table-targets";
import {
  PLUNGER_HINT_SETTLE_STEPS,
  ROLLOVER_POINTS,
  SKILL_SHOT_BASE_POINTS,
  SKILL_SHOT_ROTATE_STEPS,
  SPINNER_POINTS,
} from "../game/tuning";
import { composeGame } from "../harness/compose-game";
import { approvedPlus } from "../harness/table-variants";
import { FlipperInput, type KeyEventLike } from "../input/flipper-input";
import { GameInput } from "../input/game-input";
import { PlungerInput } from "../input/plunger-input";
import {
  BALL_RADIUS_M,
  FIXED_DT,
  PLUNGER_AXIS,
  PLUNGER_CHARGE_RATE,
  PLUNGER_MAX_CHARGE,
  PLUNGER_MAX_SPEED,
  PLUNGER_MIN_SPEED,
  ballMass,
} from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallState } from "../physics/types";
import { FixedStepLoop } from "../sim/loop";
import { CHUTE_X, PLUNGER_ZONE, TABLE_SPEC, V11_TABLE_SPEC, type TableSpec } from "../table/spec";

// Heavy simulation suite: the 5 s default timeout is too tight under load, so
// this file alone gets 30 s (05-REVIEW IN-07; the fast suites keep the default).
vi.setConfig({ testTimeout: 30_000 });

/**
 * The skill shot on the real table (plan 06-01, PLSH-05, D-01..D-05): the game of
 * `main.ts`, from the same `composeGame` (09 D-34), driven by synthetic keys, no
 * mocks. No case presses a flipper.
 *
 * D-05 anchor: a release after exactly 61 charging steps (charge 0.7625) from a
 * settled ball on PLUNGER_REST sends the ball first to rollover 401. With 401 lit
 * that is a skill shot. Which hold reaches which lane depends on the ball size;
 * the lane-order case below prints the bands.
 */

/** Steps until a held charge reaches the cap (the clamp lands on this step). */
const STEPS_TO_CAP = Math.ceil(PLUNGER_MAX_CHARGE / (PLUNGER_CHARGE_RATE * FIXED_DT));

/**
 * D-05: the anchor hold, in charging steps. It reaches the middle lane at every
 * ball size: that lane's band is 61 to 64 steps with the 0.2 m ball and 60 to 62
 * on the refits (08-10). v1.0 used 62, the last step of the narrower band.
 */
const ANCHOR_HOLD_STEPS = 61;

/** A full-charge hold: past the cap, so the charge is clamped at 1. */
const FULL_HOLD_STEPS = STEPS_TO_CAP + 10;

/**
 * Settle after the serve, in fixed steps (the probe's settle). The serve step
 * plus 120 settle steps lands inside the 401 window (updates 72..143).
 */
const ANCHOR_SETTLE_STEPS = 120;

/**
 * Settle that lands back in a 400 window after one full rotation (updates
 * 216..287): the ball is as settled as in the probe, with 400 lit.
 */
const WRAP_400_SETTLE_STEPS = 230;

/** Cap on the wait for the first scoring switch after a release: 10 s. */
const SWITCH_CAP_STEPS = Math.round(10 / FIXED_DT);

const FRAME_60_HZ = 1000 / 60;
const FRAME_120_HZ = 1000 / 120;
const FRAME_144_HZ = 1000 / 144;

/** The switches the skill shot does not see (09 D-12). */
const UNSEEN_KINDS: ReadonlySet<SwitchKind> = new Set<SwitchKind>(["spinner", "orbit"]);

function key(code: string): KeyEventLike {
  return { code, repeat: false, preventDefault: () => {} };
}
const SPACE = key("Space");
const ENTER = key("Enter");
const KEY_X = key("KeyX");

interface SwitchHit {
  readonly kind: string;
  readonly elementId: number;
}

interface Game {
  readonly world: PlanckWorld;
  readonly session: GameSession;
  readonly reactive: ReactiveElements;
  readonly targets: TableTargets;
  readonly plunger: PlungerController;
  readonly plungerInput: PlungerInput;
  readonly gameInput: GameInput;
  /** Called at the top of every fixed step with its 0-based index, before the step body. */
  preStep: ((stepIndex: number) => void) | null;
  /**
   * First scoring switch since `watchSwitches()`, or null. A switch is what the rules call
   * `onSwitch` for, not a contact: a full plunge brushes the sling too softly to score, and
   * that decides nothing (09-11).
   */
  firstSwitch(): SwitchHit | null;
  /** Start recording the first scoring switch from now on. */
  watchSwitches(): void;
  /** One render frame of `deltaMs`; returns the fixed steps it ran. */
  frame(deltaMs: number): number;
  /** The ball in play; throws if it is not on the table. */
  ball(): BallState;
}

/** What a case may set: the table, and rule hooks that watch the session's. */
interface GameSetup {
  readonly table?: TableSpec;
  readonly hooksFor?: (session: GameSession) => RuleHooks;
}

/** The game of `main.ts` (`composeGame`), with a hook before each step and a switch watch. */
function makeGame({ table = TABLE_SPEC, hooksFor }: GameSetup = {}): Game {
  const world = new PlanckWorld({ table });
  let watching = false;
  let first: SwitchHit | null = null;

  const input = new FlipperInput();
  const plungerInput = new PlungerInput();
  const gameInput = new GameInput();
  const { plunger, session, reactive, targets, beforeStep, afterStep } = composeGame(world, {
    isHeld: (side) => input.isHeld(side),
    hooksFor: (theSession) => {
      const hooks = hooksFor?.(theSession) ?? theSession;
      return {
        onSwitch: (kind, id, bank, ballId) => {
          if (watching && first === null && !UNSEEN_KINDS.has(kind))
            first = { kind, elementId: id };
          hooks.onSwitch(kind, id, bank, ballId);
        },
        trySave: (via) => hooks.trySave(via),
        onHold: (ballId) => hooks.onHold(ballId),
        onRelease: (ballId) => hooks.onRelease(ballId),
      };
    },
  });

  const loop = new FixedStepLoop(world);

  let stepIndex = 0;
  function onFixedStep(): void {
    game.preStep?.(stepIndex);
    stepIndex++;

    const edges = input.drainEdges();
    const pe = plungerInput.drainEdges();
    beforeStep(edges, pe, plungerInput.isHeld(), gameInput.drainEdges());
  }

  const game: Game = {
    world,
    session,
    reactive,
    targets,
    plunger,
    plungerInput,
    gameInput,
    preStep: null,
    firstSwitch: () => first,
    watchSwitches: () => {
      watching = true;
      first = null;
    },
    frame: (deltaMs) => loop.advance(deltaMs, onFixedStep, afterStep),
    ball: () => {
      const id = session.activeBallId;
      const b = world.getBalls().find((x) => x.id === id);
      if (!b) throw new Error(`active ball ${id} missing`);
      return b;
    },
  };
  return game;
}

/** Run 120 Hz frames (one fixed step each) for `steps` steps. */
function runSteps(g: Game, steps: number): void {
  let done = 0;
  while (done < steps) done += g.frame(FRAME_120_HZ);
}

/** Press and release Enter, then run the one fixed step that starts the game. */
function pressEnter(g: Game): void {
  g.gameInput.handleKeyDown(ENTER);
  g.gameInput.handleKeyUp(ENTER);
  runSteps(g, 1);
}

/**
 * Hold Space for exactly `holdSteps` charging updates and release: the press
 * lands on the first step (which charges once), the release on the step after
 * the last charging one. Starts watching for the first switch at the release.
 */
function launch(g: Game, holdSteps: number): void {
  g.plungerInput.handleKeyDown(SPACE);
  runSteps(g, holdSteps);
  g.plungerInput.handleKeyUp(SPACE);
  g.watchSwitches();
}

interface FirstSwitchResult {
  readonly hit: SwitchHit;
  /** Score just before the step that delivered the first switch. */
  readonly scoreBefore: number;
  /** Score right after that step. */
  readonly scoreAfter: number;
}

/** Run 120 Hz steps until the first scoring switch after the release. */
function runToFirstSwitch(g: Game): FirstSwitchResult {
  for (let steps = 0; steps < SWITCH_CAP_STEPS;) {
    const scoreBefore = g.session.getScore();
    steps += g.frame(FRAME_120_HZ);
    const hit = g.firstSwitch();
    if (hit) return { hit, scoreBefore, scoreAfter: g.session.getScore() };
  }
  throw new Error(`no scoring switch within ${SWITCH_CAP_STEPS} steps of the release`);
}

describe("skill shot on the real table (PLSH-05, D-01..D-05)", () => {
  it("D-05 anchor: N=61 with 401 lit hits rollover 401 first and awards the skill shot", () => {
    const g = makeGame();
    pressEnter(g);
    expect(g.session.getSkillPhase()).toBe("rotating");
    expect(g.session.getSkillLitLane()).toBe(400);
    runSteps(g, ANCHOR_SETTLE_STEPS);
    expect(g.session.getSkillLitLane()).toBe(401);
    expect(Math.hypot(g.ball().vx, g.ball().vy)).toBeLessThan(0.05);

    launch(g, ANCHOR_HOLD_STEPS);
    expect(g.session.getSkillPhase()).toBe("frozen");
    expect(g.session.getSkillLitLane()).toBe(401);

    const r = runToFirstSwitch(g);
    expect(g.plunger.getLastReleaseCharge()).toBe(
      ANCHOR_HOLD_STEPS * PLUNGER_CHARGE_RATE * FIXED_DT,
    );
    expect(r.hit).toEqual({ kind: "rollover", elementId: 401 });
    expect(g.session.getSkillShotCount()).toBe(1);
    expect(g.session.getLastSkillValue()).toBe(SKILL_SHOT_BASE_POINTS);
    expect(g.session.getLastSkillLane()).toBe(401);
    expect(g.session.getLastSkillStep()).toBe(g.session.getStep());
    expect(r.scoreAfter - r.scoreBefore).toBe(ROLLOVER_POINTS + 5000);
    expect(g.session.getSkillPhase()).toBe("off");
    // The lit rollover still lights through the normal rule (D-04).
    expect(g.reactive.isLit(401)).toBe(true);
  });

  it("the same N=61 shot with 400 lit hits 401 and awards nothing", () => {
    const g = makeGame();
    pressEnter(g);
    runSteps(g, WRAP_400_SETTLE_STEPS);
    expect(g.session.getSkillLitLane()).toBe(400);

    launch(g, ANCHOR_HOLD_STEPS);
    expect(g.session.getSkillLitLane()).toBe(400);

    const r = runToFirstSwitch(g);
    expect(r.hit).toEqual({ kind: "rollover", elementId: 401 });
    expect(g.session.getSkillShotCount()).toBe(0);
    expect(g.session.getLastSkillValue()).toBe(0);
    expect(r.scoreAfter - r.scoreBefore).toBe(ROLLOVER_POINTS);
    expect(g.session.getSkillPhase()).toBe("off");
  });

  it("a full plunge is never a skill shot", () => {
    const g = makeGame();
    pressEnter(g);
    runSteps(g, ANCHOR_SETTLE_STEPS);
    launch(g, FULL_HOLD_STEPS);
    expect(g.session.getSkillPhase()).toBe("frozen");

    const r = runToFirstSwitch(g);
    expect(g.plunger.getLastReleaseCharge()).toBe(1);
    expect(r.hit.kind).not.toBe("rollover");
    expect(g.session.getSkillShotCount()).toBe(0);
    expect(g.session.getSkillPhase()).toBe("off");
  });
});

/** The longest hold tried: one step past the cap. */
const LONGEST_HOLD_STEPS = STEPS_TO_CAP + 1;

/**
 * Every hold from 0 to `LONGEST_HOLD_STEPS`, in slices of 21. Each slice is a case of its
 * own, because all 82 launches in one took up to 27 s of its 30 s limit when the whole
 * suite ran (09-13).
 */
const HOLD_SLICES = [0, 21, 42, 63].map((from) => sliceOf(from, 21, LONGEST_HOLD_STEPS));

/** `size` numbers from `from` on, none above `last`, with a name for the test. */
function sliceOf(from: number, size: number, last: number) {
  const to = Math.min(from + size - 1, last);
  return { from, to, name: `${from} to ${to}` };
}

/** The whole numbers `from` to `to`, both included. */
const range = (from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** `play`, but each number is played once and then remembered. */
function remember<T>(play: (n: number) => T): (n: number) => T {
  const played = new Map<number, T>();
  return (n) => {
    let result = played.get(n);
    if (result === undefined) played.set(n, (result = play(n)));
    return result;
  };
}

/** Steps after a release in which a ball that gets that far has met its first switch: 4 s. */
const LANE_CAP_STEPS = Math.round(4 / FIXED_DT);

/** The top lanes by rollover id: right, middle, left. */
const LANE_LETTER = new Map([
  [402, "R"],
  [401, "M"],
  [400, "L"],
]);

/** The top lane a launch after `holdSteps` enters before any other switch, or "-". */
function firstLane(holdSteps: number): string {
  const g = makeGame();
  pressEnter(g);
  runSteps(g, ANCHOR_SETTLE_STEPS);
  launch(g, holdSteps);
  for (let i = 0; i < LANE_CAP_STEPS && g.firstSwitch() === null; i++) runSteps(g, 1);
  return LANE_LETTER.get(g.firstSwitch()?.elementId ?? -1) ?? "-";
}

describe("which top lane a launch reaches (PLSH-05)", () => {
  const laneAfter = remember(firstLane);

  it.each(HOLD_SLICES)("launches the holds $name", ({ from, to }) => {
    for (const hold of range(from, to)) expect(laneAfter(hold)).toMatch(/^[RML-]$/);
  });

  /**
   * The ball flies out of the chute to the left, so a stronger launch has to carry
   * it further left. v1.0 did not quite do that: 60 steps reached the left lane,
   * between the right and the middle one, and 71 the middle one again.
   */
  it("a stronger launch moves the ball from the right to the middle to the left lane, and never back", () => {
    const lanes = range(0, LONGEST_HOLD_STEPS).map(laneAfter).join("");
    expect(lanes).toHaveLength(82);
    const bands = [...lanes.matchAll(/([RML])\1*/g)].map(
      (m) => `${m[1]} ${m.index}-${m.index + m[0].length - 1}`,
    );
    console.log(`[lanes] ball=${BALL_RADIUS_M}: ${bands.join(", ")} (holds in steps)`);

    expect(lanes[ANCHOR_HOLD_STEPS], `the anchor: ${lanes}`).toBe("M");
    // Two holds in a row at least, so a player can hit each lane on purpose.
    expect(lanes).toMatch(/^-*R{2,}-*M{2,}-*L{2,}-*$/);
  });
});

/** What a launch did to the skill shot. */
interface Decision {
  /** The switch that ended it with what it awarded, or null when none did. */
  readonly by: { readonly kind: string; readonly id: number; readonly award: number } | null;
  /** The score right after each turn of the spinner before that. */
  readonly spins: readonly number[];
}

/** Launch after `holdSteps` on `table`, until the skill shot is off or 10 s are over. */
function decide(table: TableSpec, holdSteps: number): Decision {
  let by: Decision["by"] = null;
  const spins: number[] = [];
  const g = makeGame({
    table,
    hooksFor: (session) => ({
      onSwitch: (kind, id, bank, ballId) => {
        const armed = session.getSkillPhase() !== "off";
        if (armed && kind === "spinner") spins.push(session.getScore());
        session.onSwitch(kind, id, bank, ballId);
        if (armed && session.getSkillPhase() === "off") {
          by = { kind, id, award: session.getLastSkillValue() };
        }
      },
      trySave: (via) => session.trySave(via),
      onHold: (ballId) => session.onHold(ballId),
      onRelease: (ballId) => session.onRelease(ballId),
    }),
  });
  pressEnter(g);
  runSteps(g, ANCHOR_SETTLE_STEPS);
  launch(g, holdSteps);
  runSteps(g, 2); // past the release step, which still sees the ball at rest
  for (let i = 0; i < SWITCH_CAP_STEPS && g.session.getSkillPhase() === "frozen"; i++) {
    runSteps(g, 1);
  }
  return { by, spins };
}

describe("the skill shot does not see the spinner and the orbit lines (SPIN-02, 09 D-12)", () => {
  const table = approvedPlus(["spinner", "orbit"]);
  const onApproved = remember((hold) => decide(V11_TABLE_SPEC, hold));
  const withLines = remember((hold) => decide(table, hold));

  it.each(HOLD_SLICES)(
    "the holds $name are decided by the same switch as on the approved table, and spins on the way still pay",
    ({ from, to }) => {
      for (const hold of range(from, to)) {
        const approved = onApproved(hold);
        const now = withLines(hold);
        expect(now.by, `hold ${hold}`).toEqual(approved.by);
        expect(approved.spins, `hold ${hold}, no spinner`).toEqual([]);
        expect(now.spins, `hold ${hold}, score after each turn`).toEqual(
          now.spins.map((_, i) => (i + 1) * SPINNER_POINTS),
        );
      }
    },
  );

  it("some of the 82 holds are decided, and some turn the spinner first", () => {
    const holds = range(0, LONGEST_HOLD_STEPS);
    const decided = holds.filter((hold) => withLines(hold).by).length;
    const spun = holds.filter((hold) => withLines(hold).spins.length > 0);
    console.log(
      `[lanes] ball=${BALL_RADIUS_M}: ${decided} of ${LONGEST_HOLD_STEPS + 1} holds decided, ` +
        `spinner turned by ${spun.join(", ")}`,
    );
    expect(LONGEST_HOLD_STEPS).toBe(81);
    expect(decided).toBeGreaterThan(0);
    expect(spun.length).toBeGreaterThan(0);
  });
});

/** One launch, followed until its ball is back on the plunger or meets a scoring switch. */
interface SpinRun {
  readonly charge: number;
  /** Whether the whole ball was ever left of the chute wall (the ball save's test). */
  readonly cleared: boolean;
  readonly back: boolean;
  /** Full turns of the plate, and how many of them scored. */
  readonly turns: number;
  readonly paid: number;
  readonly score: number;
}

/** Launch at `charge` (0 to 1), as the plunger would, but at any strength in between too. */
function launchAt(charge: number): SpinRun {
  let paid = 0;
  const g = makeGame({
    hooksFor: (session) => ({
      onSwitch: (kind, id, bank, ballId) => {
        if (kind === "spinner") paid++;
        session.onSwitch(kind, id, bank, ballId);
      },
      trySave: (via) => session.trySave(via),
      onHold: (ballId) => session.onHold(ballId),
      onRelease: (ballId) => session.onRelease(ballId),
    }),
  });
  pressEnter(g);
  runSteps(g, ANCHOR_SETTLE_STEPS);
  const ball = g.ball();
  const speed = PLUNGER_MIN_SPEED + (PLUNGER_MAX_SPEED - PLUNGER_MIN_SPEED) * charge;
  g.world.applyImpulse(ball.id, 0, PLUNGER_AXIS.y * speed * ballMass(ball.radius));
  g.watchSwitches();
  let cleared = false;
  let back = false;
  for (let i = 0; i < SWITCH_CAP_STEPS && !back && g.firstSwitch() === null; i++) {
    runSteps(g, 1);
    if (ball.x + ball.radius < CHUTE_X) cleared = true;
    back = isRestingInZone(ball, PLUNGER_ZONE);
  }
  const score = g.session.getScore();
  // The plate may still turn when the ball meets its first switch: 2.1 s at the most.
  for (let i = 0; i < SWITCH_CAP_STEPS && g.targets.isSpinnerMoving(); i++) runSteps(g, 1);
  return { charge, cleared, back, turns: g.targets.getSpinCount(), paid, score };
}

describe("a launch earns spinner points only in the field (09-07)", () => {
  /** Charge per step of holding the plunger. */
  const CHARGE_STEP = PLUNGER_CHARGE_RATE * FIXED_DT;
  const STRENGTHS = [
    // What a player can do: 0 to 80 steps, and longer is the same as 80.
    ...Array.from({ length: LONGEST_HOLD_STEPS + 1 }, (_, n) => Math.min(1, n * CHARGE_STEP)),
    // 321 strengths over the whole range.
    ...Array.from({ length: 321 }, (_, i) => i / 320),
    // 81 more between 50 and 52 steps, where the ball just gets over the chute wall or not.
    ...Array.from({ length: 81 }, (_, i) => (50 + i / 40) * CHARGE_STEP),
  ];

  /** The run of strength `i`. Slices of 61, so that no case plays all 484 launches (09-13). */
  const runOf = remember((i) => launchAt(STRENGTHS[i] ?? NaN));
  const SLICES = range(0, 7).map((n) => sliceOf(n * 61, 61, STRENGTHS.length - 1));

  it.each(SLICES)("launches the strengths $name", ({ from, to }) => {
    for (const i of range(from, to)) expect(runOf(i).charge).toBe(STRENGTHS[i]);
  });

  it("one that comes back to the plunger earns nothing, and one into the field every turn", () => {
    expect(STRENGTHS).toHaveLength(484);
    const runs = STRENGTHS.map((_, i) => runOf(i));
    const fellBack = runs.filter((r) => r.back && !r.cleared);
    const turnedAndFellBack = fellBack.filter((r) => r.turns > 0);
    const spunIntoField = runs.filter((r) => r.cleared && r.turns > 0);
    console.log(
      `[lanes] ball=${BALL_RADIUS_M}: ${runs.length} launches, ${fellBack.length} fell back, ` +
        `${turnedAndFellBack.length} of them turned the spinner, ` +
        `${spunIntoField.length} turned it on the way into the field`,
    );
    // Not empty: both kinds are there.
    expect(turnedAndFellBack.length).toBeGreaterThan(0);
    expect(spunIntoField.length).toBeGreaterThan(0);
    expect(fellBack.filter((r) => r.paid > 0 || r.score > 0)).toEqual([]);
    expect(spunIntoField.filter((r) => r.paid !== r.turns)).toEqual([]);
  });
});

/** A weak plunge: below the 0.637 fall-back edge (D-01), so the ball returns. */
const WEAK_HOLD_STEPS = 40;

/** Run single steps until `done()` holds; throws after `cap` steps. */
function runUntil(g: Game, done: () => boolean, cap = SWITCH_CAP_STEPS): void {
  for (let steps = 0; !done(); steps++) {
    if (steps >= cap) throw new Error(`condition not reached within ${cap} steps`);
    runSteps(g, 1);
  }
}

describe("skill shot arming on the real table (D-03)", () => {
  it("a launched ball keeps the lane frozen from the release step to its first switch", () => {
    const g = makeGame();
    pressEnter(g);
    runSteps(g, ANCHOR_SETTLE_STEPS);
    launch(g, ANCHOR_HOLD_STEPS);
    // The release step reads the pre-impulse snapshot (ball still at rest);
    // that must not reopen the rotation under a ball that is leaving.
    while (g.firstSwitch() === null) {
      runSteps(g, 1);
      if (g.firstSwitch() !== null) break;
      expect(g.session.getSkillPhase()).toBe("frozen");
      expect(g.session.getSkillLitLane()).toBe(401);
    }
    expect(g.session.getSkillShotCount()).toBe(1);
  });

  it("a N=40 weak plunge falls back and reopens the rotation; a N=61 relaunch with 401 lit awards 5000", () => {
    const g = makeGame();
    pressEnter(g);
    runSteps(g, ANCHOR_SETTLE_STEPS); // 401 lit
    launch(g, WEAK_HOLD_STEPS);
    expect(g.session.getSkillPhase()).toBe("frozen");

    runUntil(g, () => g.session.getSkillPhase() === "rotating");
    expect(g.plunger.getPhase()).toBe("idle");
    expect(isRestingInZone(g.ball(), PLUNGER_ZONE)).toBe(true);
    expect(g.firstSwitch()).toBeNull(); // it never left the lane
    expect(g.session.getSkillLitLane()).toBe(401); // resumes from the frozen lane
    expect(g.session.getScore()).toBe(0);

    // One full rotation later 401 is lit again, with the ball long settled.
    runSteps(g, 3 * SKILL_SHOT_ROTATE_STEPS);
    expect(g.session.getSkillLitLane()).toBe(401);
    launch(g, ANCHOR_HOLD_STEPS);
    const r = runToFirstSwitch(g);
    expect(r.hit).toEqual({ kind: "rollover", elementId: 401 });
    expect(g.session.getSkillShotCount()).toBe(1);
    expect(g.session.getLastSkillValue()).toBe(5000);
    expect(r.scoreAfter - r.scoreBefore).toBe(ROLLOVER_POINTS + 5000);
  });

  it("four nudges 32 steps apart after a N=61 launch tilt the ball before its first switch: no skill shot", () => {
    const g = makeGame();
    pressEnter(g);
    runSteps(g, ANCHOR_SETTLE_STEPS); // 401 lit
    launch(g, ANCHOR_HOLD_STEPS);
    runSteps(g, 1); // the release step
    for (let n = 0; n < 4; n++) {
      g.gameInput.handleKeyDown(KEY_X);
      g.gameInput.handleKeyUp(KEY_X);
      runSteps(g, n < 3 ? 32 : 1);
    }
    expect(g.session.getState()).toBe("tilted");
    expect(g.firstSwitch()).toBeNull();
    expect(g.session.getSkillPhase()).toBe("off");
    expect(g.session.getSkillLitLane()).toBe(-1);

    // Whatever the dead ball touches next scores nothing and awards no skill shot.
    runUntil(g, () => g.firstSwitch() !== null || g.session.getBall() === 2);
    expect(g.session.getSkillShotCount()).toBe(0);
    expect(g.session.getLastSkillValue()).toBe(0);
    expect(g.session.getScore()).toBe(0);
  });
});

/**
 * Cadence independence (D-23, threat T-6-01): the anchor scenario, its keys
 * keyed by fixed-step index (the game.determinism.test.ts pattern), driven at
 * 60, 120 and 144 Hz frame cadences for the same real time. TOTAL_MS is parked
 * in the middle of a fixed step so float summation cannot move the step count.
 */
describe("skill shot determinism across render cadences (D-23)", () => {
  const STEP_MS = FIXED_DT * 1000;
  const EXPECTED_STEPS = 1200;
  const TOTAL_MS = (EXPECTED_STEPS + 0.5) * STEP_MS;
  const ENTER_STEP = 10;
  const PRESS_STEP = ENTER_STEP + 1 + ANCHOR_SETTLE_STEPS;
  const RELEASE_STEP = PRESS_STEP + ANCHOR_HOLD_STEPS;

  interface Outcome {
    readonly steps: number;
    readonly score: number;
    readonly count: number;
    readonly ball: number;
    readonly balls: readonly { x: number; y: number; vx: number; vy: number }[];
  }

  function play(frameMs: number): Outcome {
    const g = makeGame();
    g.preStep = (i) => {
      if (i === ENTER_STEP) {
        g.gameInput.handleKeyDown(ENTER);
        g.gameInput.handleKeyUp(ENTER);
      } else if (i === PRESS_STEP) {
        g.plungerInput.handleKeyDown(SPACE);
      } else if (i === RELEASE_STEP) {
        g.plungerInput.handleKeyUp(SPACE);
      }
    };
    const fullFrames = Math.floor(TOTAL_MS / frameMs);
    let steps = 0;
    for (let i = 0; i < fullFrames; i++) steps += g.frame(frameMs);
    const remainder = TOTAL_MS - fullFrames * frameMs;
    if (remainder > 0) steps += g.frame(remainder);
    return {
      steps,
      score: g.session.getScore(),
      count: g.session.getSkillShotCount(),
      ball: g.session.getBall(),
      balls: g.world.getBalls().map((b) => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy })),
    };
  }

  it("the anchor gives the same score, count, ball and ball state at 60, 120 and 144 Hz", () => {
    const a = play(FRAME_60_HZ);
    const b = play(FRAME_120_HZ);
    const c = play(FRAME_144_HZ);
    for (const run of [a, b, c]) {
      expect(run.steps).toBe(EXPECTED_STEPS);
      expect(run.count).toBe(1); // not vacuous: every run made the skill shot
    }
    expect(b.score).toBe(a.score);
    expect(c.score).toBe(a.score);
    expect(b.count).toBe(a.count);
    expect(c.count).toBe(a.count);
    expect(b.ball).toBe(a.ball);
    expect(c.ball).toBe(a.ball);
    expect(b.balls).toEqual(a.balls);
    expect(c.balls).toEqual(a.balls);
  });
});

/**
 * The bar hint's ready signal on the real table (06.4.1.1 D-01, D-02, D-10):
 * the signal waits PLUNGER_HINT_SETTLE_STEPS consecutive resting steps, then
 * holds through a held charge (the plunger has no body, so charging never
 * moves the ball), drops right after a release and returns once when a weak
 * plunge falls back to rest. The fall-back check (06.4.1.1-REVIEW WR-01)
 * asserts the rest, not the first bounce apex: once ready the signal stays
 * true and the ball is still.
 */
describe("plunger hint signal on the real table (06.4.1.1 D-01, D-02)", () => {
  it("is true on every step of a held charge", () => {
    const g = makeGame();
    expect(g.session.isBallOnPlunger()).toBe(false); // attract: no ball in play
    pressEnter(g);
    runSteps(g, ANCHOR_SETTLE_STEPS);
    expect(g.session.isBallOnPlunger()).toBe(true);

    g.plungerInput.handleKeyDown(SPACE);
    for (let i = 0; i < WEAK_HOLD_STEPS; i++) {
      runSteps(g, 1);
      expect(g.plunger.getPhase(), `step ${i}`).toBe("charging");
      expect(g.session.isBallOnPlunger(), `step ${i}`).toBe(true);
    }
    g.plungerInput.handleKeyUp(SPACE);
  });

  it("a served ball shows the signal on the PLUNGER_HINT_SETTLE_STEPS-th step counting the Enter step (06.4.1.1 D-04, D-10)", () => {
    const g = makeGame();
    pressEnter(g); // the Enter step serves the ball and already counts it at rest
    expect(g.session.isBallOnPlunger()).toBe(false);
    for (let i = 0; i < PLUNGER_HINT_SETTLE_STEPS - 2; i++) {
      runSteps(g, 1);
      expect(g.session.isBallOnPlunger(), `step ${i + 2} counting the Enter step`).toBe(false);
    }
    runSteps(g, 1);
    expect(g.session.isBallOnPlunger()).toBe(true);
  });

  it.each([10, WEAK_HOLD_STEPS])(
    "drops after a weak release (hold %i) and returns once, at rest, with no apex blink (06.4.1.1 D-10, WR-01)",
    (hold) => {
      const g = makeGame();
      pressEnter(g);
      runSteps(g, ANCHOR_SETTLE_STEPS);
      expect(g.session.isBallOnPlunger()).toBe(true);

      launch(g, hold);
      runUntil(g, () => !g.session.isBallOnPlunger(), 3);

      runUntil(g, () => g.session.isBallOnPlunger());
      for (let i = 0; i < 60; i++) {
        runSteps(g, 1);
        expect(g.session.isBallOnPlunger(), `step ${i} after first ready`).toBe(true);
      }
      const b = g.ball();
      expect(Math.hypot(b.vx, b.vy)).toBe(0);
      expect(g.plunger.getPhase()).toBe("idle");
      expect(isRestingInZone(b, PLUNGER_ZONE)).toBe(true);
      expect(g.firstSwitch()).toBeNull(); // it never left the lane
    },
  );
});
