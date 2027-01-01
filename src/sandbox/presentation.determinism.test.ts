import { beforeAll, describe, it, expect, vi } from "vitest";

import { BallClack } from "../app/ball-clack";
import { CueFeedback, CueQueue, CUE_KINDS, type CueKind } from "../app/cue-queue";
import { AudioEngine } from "../audio/audio-engine";
import { FakeAudioContext } from "../audio/test/fake-audio-context";
import { isRestingInZone } from "../control/plunger-controller";
import { BONUS_MAX_ROWS, bonusDurationSteps } from "../game/bonus";
import type { GameState, SaveKind } from "../game/game-session";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
} from "../harness/compose-game";
import { mulberry32 } from "../harness/prng";
import { tableWithCup } from "../harness/saucer-bot";
import { promoteToTop } from "../harness/top-rank";
import { FlipperInput, type KeyEventLike } from "../input/flipper-input";
import { GameInput } from "../input/game-input";
import { PlungerInput } from "../input/plunger-input";
import {
  BALL_RADIUS_M,
  FIXED_DT,
  PLUNGER_CHARGE_RATE,
  PLUNGER_MAX_CHARGE,
} from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallState, Vec2 } from "../physics/types";
import { ContactFlash } from "../render/contact-flash";
import { EffectsTracker, type EffectsReader } from "../render/effects";
import { FlashTracker, maxElementId } from "../render/flash";
import { interpolateAngles, interpolateBalls, type MutableBall } from "../render/interpolate";
import {
  LAMP_COUNT,
  LAMP_FIRST_BANK,
  LAMP_FIRST_ORBIT_740,
  LAMP_FIRST_ORBIT_741,
  LAMP_FIRST_SAUCER,
  LAMP_GOAL_BANK,
  LAMP_GOAL_BUMPERS,
  LAMP_GOAL_ORBIT_740,
  LAMP_GOAL_SAUCER,
  LAMP_JACKPOT,
  LAMP_LOCK_LEFT,
  LAMP_LOCK_RIGHT,
  LampTracker,
  SUNRISE_ORDER,
  type LampReader,
} from "../render/lamps";
import { MovingParts, type MovingPartsReader } from "../render/moving-parts";
import { PlungerMotion } from "../render/plunger-motion";
import { DAWN_LIT, TARGET_BODY } from "../render/palette";
import { RING_BALL, RING_SAUCER } from "../render/particles";
import {
  TableRenderer,
  type CanvasTarget,
  type FlashReader,
  type TargetsView,
} from "../render/table-renderer";
import {
  createRecordingContext,
  RecordingLayerFactory,
  type Recorder,
} from "../render/test/recording-context";
import { computeView, tableBounds } from "../render/view-transform";
import { FixedStepLoop } from "../sim/loop";
import { PLUNGER_ZONE, TABLE_SPEC, V11_TABLE_SPEC, type TableSpec } from "../table/spec";
import {
  BonusView,
  FROZEN_TIME_ATTR,
  HINT_READY_ATTR,
  HudView,
  type AttrSink,
  type TextSink,
} from "../ui/hud";
import { PresentationObserver } from "./presentation-observer";

// Heavy simulation suite: the 5 s default timeout is too tight under load, so
// this file alone gets 60 s: it took 24 s, mostly beforeAll, on a throttled laptop (07-01).
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

/**
 * The presentation layer is read-only (plan 05-06 Task 2, RND-02 integrity,
 * threat T-05-18, research Finding 4; extended to every Phase-6 module by plan
 * 06-14, D-23): attaching the whole presentation stack to the scripted Phase-6
 * game changes nothing in the simulation, with reduced motion on or off.
 *
 * The script (fixed keys plus reactions to session state observed at the top of a
 * fixed step) is copied from `scripted-game.ts`, plus one KeyM press at step 2000
 * (every run gets it; the bare run drains and ignores the mute edge). `play(frameMs,
 * presented, reducedMotion)` builds the game of `main.ts` with the same `composeGame`
 * (09 D-34); with `presented` it also builds, in `main.ts` order, the CueQueue, the
 * FlashTracker, the EffectsTracker, CueFeedback (with the effects) as the feedback of the
 * composition, ContactFlash, the PresentationObserver (with the effects as its
 * fx), the LampTracker over the reactive elements, the session, the targets and the
 * missions and the multiball (11-14), the MovingParts, the PlungerMotion (11-17), an
 * AudioEngine over a FakeAudioContext (unlocked before the first frame), a TableRenderer over a
 * recording context, and HudView (score, ball, status, best, best attribute, hint attribute)
 * and BonusView over counting text and attribute sinks.
 * HudView also reads the targets, for the text of an orbit (09-10), the missions, for the
 * rank line and the mission line (10-05), and the multiball, for what to do with two balls (11-13).
 * `onPostStep` runs main.ts's order (the game's `afterStep`, observer.observe,
 * lamps.update, movingParts.update, plungerMotion.update, effects.tick, flash.tick).
 * Every frame then tallies the queued cue kinds, flushes them to audio,
 * interpolates balls and bats, draws a frame carrying the lamps, effects and
 * reducedMotion, and updates the HUD (dt = steps * FIXED_DT) and the bonus
 * overlay.
 *
 * Asserted bit-identical: bare at 144 Hz, presented at 144 Hz, presented at
 * 60 Hz and presented at 144 Hz with reducedMotion true agree on every field
 * of game.determinism's Outcome. Non-vacuous: the presented runs heard start,
 * launch, warning, tilt, drain, both flipper coils, and the Phase-6 skillShot,
 * ballSave, bonusTick, nudge and highScore cues, started voices, emitted
 * particles, lit a lamp above level 0.5, sampled a nonzero shake offset in some
 * frame, drew the static layer once per frame, wrote the HUD and the bonus
 * overlay, set and cleared the bar hint, dropped no cue and ended muted; the
 * reduced-motion run blitted the static layer only at offset (0, 0).
 *
 * Since 09-20 a run also writes down every step: score, clock of First Light (12-16), balls and
 * bats (`path`) and the cues of that step (`heard`). So "the same game" means the same on each
 * step, not only at the end.
 */

const STEP_MS = FIXED_DT * 1000;

const FRAME_60_HZ = 1000 / 60;
const FRAME_144_HZ = 1000 / 144;

/** 40 simulated seconds. A run ends half a step later (see game.determinism.test.ts). */
const EXPECTED_STEPS = 4800;

/**
 * game.determinism.test.ts's script constants (D-05 anchor, skip, tilt). The anchor
 * hold of 61 steps reaches the middle lane at every ball size: its band is 61 to 64
 * steps with the 0.2 m ball and 60 to 62 on the refits (08-10).
 */
const ANCHOR_HOLD_STEPS = 61;
const ANCHOR_PRESS_STEP = 121;
const ANCHOR_RELEASE_STEP = ANCHOR_PRESS_STEP + ANCHOR_HOLD_STEPS;
const ANCHOR_CHARGE = ANCHOR_HOLD_STEPS * PLUNGER_CHARGE_RATE * FIXED_DT;
const FULL_HOLD_STEPS = Math.ceil(PLUNGER_MAX_CHARGE / (PLUNGER_CHARGE_RATE * FIXED_DT)) + 10;
const SKIP_AFTER_STEPS = 10;
const TILT_AFTER_LAUNCH_STEPS = 240;
const NUDGE_SPACING_STEPS = 32;
const TRACE_EVERY_STEPS = 120;

type Device = "flipper" | "plunger" | "game";

interface ScriptedKey {
  readonly step: number;
  readonly device: Device;
  readonly code: string;
  readonly down: boolean;
}

function press(device: Device, code: string, downAt: number, upAt: number): ScriptedKey[] {
  return [
    { step: downAt, device, code, down: true },
    { step: upAt, device, code, down: false },
  ];
}

/** game.determinism.test.ts's fixed timeline plus M at step 2000. */
const SCRIPT: readonly ScriptedKey[] = [
  ...press("game", "Enter", 0, 2),
  ...press("flipper", "KeyZ", 20, 40),
  ...press("flipper", "Slash", 50, 70),
  ...press("plunger", "Space", ANCHOR_PRESS_STEP, ANCHOR_RELEASE_STEP),
  ...press("game", "KeyM", 2000, 2002),
].sort((a, b) => a.step - b.step);

function key(code: string): KeyEventLike {
  return { code, repeat: false, preventDefault: () => {} };
}

/** Fake text node whose setter counts every write. */
class CountingSink implements TextSink {
  writes = 0;
  private text: string | null = null;
  get textContent(): string | null {
    return this.text;
  }
  set textContent(value: string | null) {
    this.writes++;
    this.text = value;
  }
}

/** A fake element that is both a text and an attribute sink, counting writes. */
class CountingElement extends CountingSink implements AttrSink {
  attrWrites = 0;
  /** The names of all attributes that were ever set. */
  readonly attrNames = new Set<string>();
  setAttribute(name: string): void {
    this.attrWrites++;
    this.attrNames.add(name);
  }
  removeAttribute(): void {
    this.attrWrites++;
  }
}

/**
 * The #hud-hint stand-in: keeps every attribute write in order, `name=value`
 * for a set and `-name` for a removal (06.4.1.1 WR-02).
 */
class RecordingAttrSink implements AttrSink {
  readonly writes: string[] = [];
  setAttribute(name: string, value: string): void {
    this.writes.push(`${name}=${value}`);
  }
  removeAttribute(name: string): void {
    this.writes.push(`-${name}`);
  }
}

interface FlipperSample {
  readonly id: number;
  readonly angle: number;
}

/** What the presented run saw (null for the bare run). */
interface PresentationTally {
  readonly cues: Readonly<Record<CueKind, number>>;
  readonly sourcesStarted: number;
  readonly frames: number;
  readonly staticBlits: number;
  /** Frames whose static blit sat at a nonzero offset (the shake). */
  readonly shakenFrames: number;
  /** Frames with at least one live particle. */
  readonly particleFrames: number;
  /** The highest lamp level sampled at a frame. */
  readonly maxLamp: number;
  /** Every lamp that a frame showed at more than 0.7. */
  readonly litLamps: ReadonlySet<number>;
  /** HUD text writes, and best-line attribute writes. */
  readonly hudWrites: number;
  readonly bestAttrWrites: number;
  /** Writes to the rank and to the mission line, the hidden first ones included. */
  readonly lineWrites: number;
  /** Every text of the status line, and every attribute that the time of a mission got. */
  readonly statusTexts: ReadonlySet<string>;
  readonly timeAttrs: ReadonlySet<string>;
  /** Bonus overlay attribute and text writes. */
  readonly bonusWrites: number;
  /** The bar hint's attribute writes in order, through main.ts's #hud-hint sink (06.4.1.1 WR-02). */
  readonly hint: readonly string[];
  readonly dropped: number;
  readonly mutedAtEnd: boolean;
  /** Every cue in order: the step it came on, its kind, its element and its strength. */
  readonly heard: readonly string[];
  readonly drawn: DrawnParts;
}

/** What the frames of a run showed of the new targets, read from the canvas calls (09-20). */
interface DrawnParts {
  /** Frames with a drop target part of the way into the wall. */
  slidingFrames: number;
  /** Frames that drew another number of targets than stand for the rules. */
  unlikeRules: number;
  /** Every half height of the spinner's plate, and every radius of the saucer's glow (m). */
  readonly plateHalfHeights: Set<number>;
  readonly glowRadii: Set<number>;
  /** Frames with the ring or the sparks of a jackpot (11-14). */
  jackpotFrames: number;
  /** Middles (x,y in mm) of the rings of a jackpot (12-03). */
  jackpotRings: Set<string>;
  /** Frames in which the plunger was drawn elsewhere than at the charge (11-17). */
  ownPlungerFrames: number;
}

/** game.determinism.test.ts's Outcome, plus the presentation tally. */
interface Outcome {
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
  /** Missions started and completed, and the rank (10-06). */
  readonly missions: readonly number[];
  /** Balls locked, starts of Double Dawn and jackpots (11-13). */
  readonly multiball: readonly number[];
  /** Catches for First Light, its starts, jackpots and ends on time (12-16). */
  readonly firstLight: readonly number[];
  readonly best: number;
  readonly isNewBest: boolean;
  readonly sawTilt: boolean;
  readonly sawForfeit: boolean;
  readonly sawSkip: boolean;
  readonly anchorCharge: number;
  readonly trace: readonly number[];
  /**
   * Per step: the score, the time left of First Light and the age of its end, the place and speed of
   * every ball, and the angle of both bats.
   */
  readonly path: readonly number[];
  readonly balls: readonly BallState[];
  readonly flippers: readonly FlipperSample[];
  readonly presentation: PresentationTally | null;
}

/** Six digits: a size worked back from the corners of a picture is off in the last ones. */
const rounded = (v: number): number => Math.round(v * 1e6) / 1e6;

function emptyTally(): Record<CueKind, number> {
  const t = {} as Record<CueKind, number>;
  for (const k of CUE_KINDS) t[k] = 0;
  return t;
}

/** A ball put on the table at `step` beside the served one, and taken off again at `until`. */
interface Throw {
  readonly step: number;
  readonly until: number;
  readonly ball: Vec2 & { readonly vx?: number; readonly vy?: number };
  /**
   * The ball of the entry before is thrown once more, in place of a new one. It is not taken
   * off then, but held at its next place until `step`. A sweep needs one ball (11 D-31).
   */
  readonly again?: boolean;
}

/** What a run may change about the scripted game. */
interface PlaySetup {
  /** The place of every serve, in place of the plunger. */
  readonly spawn?: Vec2;
  /** The table, in place of the one that ships. */
  readonly table?: TableSpec;
  /** The switch of Phase 11, in place of the game's default. */
  readonly lockRules?: boolean;
  /** Start at the top rank, so that First Light is lit from the first step on. */
  readonly fromDawnwarden?: boolean;
  readonly throws?: readonly Throw[];
  /** Keys beside those of the script. */
  readonly keys?: readonly ScriptedKey[];
  /** Fixed steps to play, in place of EXPECTED_STEPS. */
  readonly steps?: number;
}

/** Build the game of `main.ts` (`composeGame`), play the script at `frameMs`, sample the end. */
function play(
  frameMs: number,
  presented: boolean,
  reducedMotion = false,
  {
    spawn,
    table = TABLE_SPEC,
    lockRules,
    fromDawnwarden = false,
    throws = [],
    keys = [],
    steps: playSteps = EXPECTED_STEPS,
  }: PlaySetup = {},
): Outcome {
  const world = new PlanckWorld({ table });

  const input = new FlipperInput();
  const plungerInput = new PlungerInput();
  const gameInput = new GameInput();

  // Presentation (main.ts order): cues, flash, effects and CueFeedback, which the
  // rules report to, then the game, then ContactFlash and BallClack on the bus, the observer, the
  // lamps, audio, the renderer, the HUD and the bonus overlay.
  const cues = presented ? new CueQueue() : null;
  const flash = presented ? new FlashTracker(maxElementId(world.getElements())) : null;
  const effects = presented ? new EffectsTracker(world.getElements()) : null;
  const cueFeedback = cues && flash && effects ? new CueFeedback(cues, flash, effects) : undefined;
  const {
    controller,
    plunger,
    router,
    session,
    reactive,
    targets,
    missions,
    ranks,
    multiball,
    leftFlipperId,
    rightFlipperId,
    beforeStep,
    afterStep,
  } = composeGame(world, {
    isHeld: (side) => input.isHeld(side),
    ...(spawn && { spawn }),
    ...(cueFeedback && { feedback: cueFeedback, targetFeedback: cueFeedback }),
    ...(lockRules !== undefined && { lockRules }),
  });
  cueFeedback?.attachMissions(missions);
  cueFeedback?.attachMultiball(multiball);
  if (flash) new ContactFlash(router, flash);
  const ballClack = cues ? new BallClack(router, cues) : null;
  const drainId = world.getElements().find((e) => e.kind === "drain")?.id ?? -1;
  const observer =
    cues && flash && effects
      ? new PresentationObserver(
          cues,
          flash,
          session,
          plunger,
          drainId,
          controller,
          [leftFlipperId, rightFlipperId],
          effects,
          targets,
          missions,
          multiball,
        )
      : null;
  const lamps = presented ? new LampTracker(reactive, session, targets, missions, multiball) : null;
  const movingParts = presented ? new MovingParts(targets, world.getElements()) : null;
  const plungerMotion = presented ? new PlungerMotion(session, plunger) : null;
  const fake = presented ? new FakeAudioContext() : null;
  const audio = fake ? new AudioEngine(() => fake, mulberry32(0x0506)) : null;
  // The first trusted gesture, before the first frame.
  audio?.unlock();

  const rec = presented ? createRecordingContext() : null;
  const layers = presented ? new RecordingLayerFactory() : null;
  let renderer: TableRenderer | null = null;
  if (rec && layers) {
    const canvas: CanvasTarget = { width: 0, height: 0, style: { width: "", height: "" } };
    renderer = new TableRenderer(canvas, rec.ctx, layers, world);
    renderer.resize(computeView(tableBounds(world.getElements()), 1280, 684, 1.5));
    rec.clear();
  }

  const hudScore = new CountingSink();
  const hudBall = new CountingSink();
  const hudStatus = new CountingSink();
  const hudBest = new CountingElement();
  const hudHint = new RecordingAttrSink();
  const hudTime = new CountingElement();
  const hudCells = {
    rank: new CountingSink(),
    bestRank: new CountingSink(),
    mission: new CountingSink(),
    count: new CountingSink(),
    time: hudTime,
  };
  const hudView = presented
    ? new HudView(
        hudScore,
        hudBall,
        hudStatus,
        hudBest,
        hudBest,
        hudHint,
        targets,
        { missions, ...hudCells, timeAttr: hudTime },
        multiball,
      )
    : null;
  const statusTexts = new Set<string>();
  const bonusOverlay = new CountingElement();
  const slots = (): CountingElement[] =>
    Array.from({ length: BONUS_MAX_ROWS }, () => new CountingElement());
  const bonusRows = slots();
  const bonusLabels = slots();
  const bonusValues = slots();
  const bonusRank = {
    row: new CountingElement(),
    name: new CountingElement(),
    multiplier: new CountingElement(),
  };
  const bonusTotalRow = new CountingElement();
  const bonusTotal = new CountingElement();
  const bonusView = presented
    ? new BonusView(
        bonusOverlay,
        bonusRows,
        bonusLabels,
        bonusValues,
        bonusTotalRow,
        bonusTotal,
        bonusRank,
      )
    : null;

  const loop = new FixedStepLoop(world);

  function onFixedStep(): void {
    const edges = input.drainEdges();
    const pe = plungerInput.drainEdges();
    const held = plungerInput.isHeld();
    const ge = gameInput.drainEdges();
    beforeStep(edges, pe, held, ge);
    // The bare run drains the mute edge and ignores it.
    if (ge.mute && audio) audio.toggleMute();
  }
  function onPostStep(): void {
    afterStep();
    // The start of a game sets the rank back.
    if (fromDawnwarden && stepIndex === 1) promoteToTop(ranks);
    if (observer) observer.observe();
    if (lamps) lamps.update(reducedMotion);
    if (movingParts) movingParts.update();
    if (plungerMotion) plungerMotion.update();
    ballClack?.tick();
    if (effects) effects.tick();
    if (flash) flash.tick();
    writeDown();
  }

  // Every step, for a comparison that a difference in the middle of a game cannot escape.
  const path: number[] = [];
  const heard: string[] = [];
  /** Cues of this frame that are written down already: `flush` empties the queue. */
  let written = 0;
  function writeDown(): void {
    const { firstLight } = multiball;
    path.push(session.getScore(), firstLight.getStepsLeft(), firstLight.getEndAge());
    for (const b of world.getBalls()) path.push(b.id, b.x, b.y, b.vx, b.vy);
    for (const f of world.getFlippers()) path.push(f.angle);
    if (!cues) return;
    for (; written < cues.size; written++) {
      const c = cues.at(written);
      if (c) heard.push(`${stepIndex} ${c.kind} ${c.elementId} ${c.strength}`);
    }
  }

  // The script (copied from game.determinism.test.ts): fixed keys plus
  // reactions to session state observed at the top of a fixed step.
  let stepIndex = 0;
  let next = 0;
  const pending: ScriptedKey[] = [...keys];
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
      sawSkip = true;
    }

    if (stepIndex === ANCHOR_RELEASE_STEP + 1) anchorCharge = plunger.getLastReleaseCharge();

    if (state === "playing" && stepIndex > ANCHOR_RELEASE_STEP && stepIndex >= launchBusyUntil) {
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

  const thrown = throws.map((t) => ({ ...t, id: -1 }));
  function throwBalls(): void {
    for (const [i, t] of thrown.entries()) {
      if (t.step === stepIndex) {
        const { vx = 0, vy = 0 } = t.ball;
        if (t.again) {
          t.id = thrown[i - 1]?.id ?? -1;
          world.releaseBall(t.id, vx, vy);
        } else t.id = world.addBall(t.ball);
      }
      if (t.until !== stepIndex) continue;
      const next = thrown[i + 1];
      if (next?.again) world.holdBall(t.id, next.ball.x, next.ball.y);
      else world.removeBall(t.id);
    }
  }

  function scriptedStep(): void {
    react();
    throwBalls();
    while (next < SCRIPT.length) {
      const k = SCRIPT[next];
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

  // The render frame (main.ts frame() minus the diagnosis and the mute view).
  const tally = emptyTally();
  const interpolated: MutableBall[] = [];
  const flipperAngles: number[] = [];
  const renderFrame: {
    balls: readonly BallState[];
    flipperAngles: readonly number[];
    plungerCharge: number;
    plungerPull: number;
    lamps: LampReader | null;
    flash: FlashReader | null;
    alpha: number;
    effects: EffectsReader | null;
    targets: TargetsView | null;
    movingParts: MovingPartsReader | null;
    reducedMotion: boolean;
  } = {
    balls: interpolated,
    flipperAngles,
    plungerCharge: 0,
    plungerPull: 0,
    lamps,
    flash,
    alpha: 0,
    effects,
    targets,
    movingParts,
    reducedMotion,
  };
  let frames = 0;
  let staticBlits = 0;
  let shakenFrames = 0;
  let particleFrames = 0;
  let maxLamp = 0;
  const litLamps = new Set<number>();

  const drawn: DrawnParts = {
    slidingFrames: 0,
    unlikeRules: 0,
    plateHalfHeights: new Set(),
    glowRadii: new Set(),
    jackpotFrames: 0,
    jackpotRings: new Set(),
    ownPlungerFrames: 0,
  };
  const targetIds = world.getElements().flatMap((el) => (el.kind === "target" ? [el.id] : []));
  const axleY = world.getElements().find((el) => el.kind === "spinner")?.vertices[0]?.y ?? NaN;
  const cup = world.getElements().find((el) => el.kind === "saucer")?.circle?.center;
  function lookAt(r: Recorder): void {
    // Only a sliding target is scaled in x alone.
    if (r.calls("scale").some(({ args: [x, y] }) => x !== y)) drawn.slidingFrames++;
    const standing = targetIds.filter((id) => targets.isTargetUp(id)).length;
    const shown = r.sets("fillStyle").filter((e) => e.value === TARGET_BODY).length;
    if (shown !== standing) drawn.unlikeRules++;
    // The plate is the only rounded rectangle; its first corner is on its upper edge.
    const corner = r.calls("arcTo")[0]?.args[1] as number | undefined;
    if (corner !== undefined) drawn.plateHalfHeights.add(rounded(axleY - corner));
    // Suns and rays are pictures, so nothing else is stroked in this color.
    let color: unknown;
    let dawn = false;
    let arc: number[] | null = null;
    for (const e of r.log) {
      if (e.kind === "set" && e.name === "strokeStyle") color = e.value;
      if (e.kind !== "call") continue;
      if (e.name === "beginPath") arc = null;
      else if (e.name === "arc") arc = e.args as number[];
      else if (e.name === "stroke" && color === DAWN_LIT) {
        dawn = true;
        if (arc)
          drawn.jackpotRings.add(
            arc
              .slice(0, 2)
              .map((v) => Math.round(v * 1000))
              .join(),
          );
      }
    }
    if (dawn) drawn.jackpotFrames++;
    // Nothing but the glow of the saucer's ring is a picture around the middle of the cup.
    for (const { args } of r.calls("drawImage")) {
      const [, x = NaN, y = NaN, w = NaN] = args as number[];
      if (!cup || args.length !== 5) continue;
      if (Math.hypot(x + w / 2 - cup.x, y + w / 2 - cup.y) < 1e-9)
        drawn.glowRadii.add(rounded(w / 2));
    }
  }

  function advance(ms: number): number {
    const n = loop.advance(ms, scriptedStep, onPostStep);
    if (!cues || !audio || !renderer || !rec || !layers || !lamps || !effects) return n;
    if (!hudView || !bonusView) return n;
    for (let i = 0; i < cues.size; i++) {
      const c = cues.at(i);
      if (c) tally[c.kind]++;
    }
    audio.flush(cues);
    written = 0;
    interpolateBalls(loop.previous, loop.current, loop.alpha, interpolated);
    interpolateAngles(
      loop.previousFlipperAngles,
      loop.currentFlipperAngles,
      loop.alpha,
      flipperAngles,
    );
    renderFrame.plungerCharge = plunger.getCharge();
    renderFrame.plungerPull = plungerMotion?.pullAt(plunger.getCharge(), loop.alpha) ?? 0;
    if (renderFrame.plungerPull !== renderFrame.plungerCharge) drawn.ownPlungerFrames++;
    renderFrame.alpha = loop.alpha;
    renderer.draw(renderFrame);
    frames++;
    const staticCanvas = layers.layers[0]?.canvas;
    for (const call of rec.calls("drawImage")) {
      if (call.args[0] !== staticCanvas) continue;
      staticBlits++;
      if (call.args[1] !== 0 || call.args[2] !== 0) shakenFrames++;
    }
    lookAt(rec);
    rec.clear();
    if (effects.particles.aliveCount() > 0) particleFrames++;
    for (let i = 0; i < LAMP_COUNT; i++) {
      const level = lamps.level(i, loop.alpha);
      if (level > maxLamp) maxLamp = level;
      if (level > 0.7) litLamps.add(i);
    }
    hudView.update(session, n * FIXED_DT, reducedMotion);
    bonusView.update(session, reducedMotion);
    statusTexts.add(hudStatus.textContent ?? "");
    return n;
  }

  const totalMs = (playSteps + 0.5) * STEP_MS;
  const fullFrames = Math.floor(totalMs / frameMs);
  let steps = 0;
  for (let i = 0; i < fullFrames; i++) steps += advance(frameMs);
  const remainder = totalMs - fullFrames * frameMs;
  if (remainder > 0) steps += advance(remainder);

  let sourcesStarted = 0;
  if (fake) {
    for (const s of fake.sources()) if (s.startTime !== null) sourcesStarted++;
  }

  let bonusWrites = bonusOverlay.attrWrites + bonusTotalRow.attrWrites + bonusTotal.writes;
  for (const sinks of [bonusRows, bonusLabels, bonusValues, Object.values(bonusRank)]) {
    for (const s of sinks) bonusWrites += s.attrWrites + s.writes;
  }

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
    missions: [missions.getStartCount(), missions.getCompletionCount(), missions.getRank()],
    multiball: [multiball.getLockCount(), multiball.getStartCount(), multiball.getJackpotCount()],
    firstLight: [
      multiball.firstLight.getCatchCount(),
      multiball.firstLight.getStartCount(),
      multiball.firstLight.getJackpotCount(),
      multiball.firstLight.getEndCount(),
    ],
    best: session.getBest(),
    isNewBest: session.isNewBest(),
    sawTilt,
    sawForfeit,
    sawSkip,
    anchorCharge,
    trace,
    path,
    balls: world.getBalls().map((b) => ({ ...b })),
    flippers: world.getFlippers().map((f) => ({ id: f.id, angle: f.angle })),
    presentation:
      cues && audio
        ? {
            cues: tally,
            sourcesStarted,
            frames,
            staticBlits,
            shakenFrames,
            particleFrames,
            maxLamp,
            litLamps,
            lineWrites:
              hudTime.attrWrites + Object.values(hudCells).reduce((n, c) => n + c.writes, 0),
            statusTexts,
            timeAttrs: hudTime.attrNames,
            hudWrites: hudScore.writes + hudBall.writes + hudStatus.writes + hudBest.writes,
            bestAttrWrites: hudBest.attrWrites,
            bonusWrites,
            hint: hudHint.writes,
            dropped: cues.dropped,
            mutedAtEnd: audio.isMuted(),
            heard,
            drawn,
          }
        : null,
  };
}

describe("the presentation layer is read-only (RND-02, T-05-18, D-23)", () => {
  let bare: Outcome;
  let presented144: Outcome;
  let presented60: Outcome;
  let reduced144: Outcome;
  beforeAll(() => {
    bare = play(FRAME_144_HZ, false);
    presented144 = play(FRAME_144_HZ, true);
    presented60 = play(FRAME_60_HZ, true);
    reduced144 = play(FRAME_144_HZ, true, true);
  });

  it("the scripted game is bit-identical with every Phase-6 module attached, at 144 and 60 Hz and under reduced motion", () => {
    for (const run of [bare, presented144, presented60, reduced144]) {
      expect(run.steps).toBe(EXPECTED_STEPS);
      expect(run.totalSteps).toBe(EXPECTED_STEPS);
      expect(run.hasPlayed).toBe(true);
      expect(run.sawTilt).toBe(true);
      expect(run.anchorCharge).toBe(ANCHOR_CHARGE);
      expect(run.skillShotCount).toBeGreaterThanOrEqual(1);
      expect(run.saveCount).toBeGreaterThanOrEqual(1);
      expect(run.sawSkip).toBe(true);
      expect(run.sawForfeit).toBe(true);
      expect(run.state).toBe("game-over");
      expect(run.isNewBest).toBe(true);
    }
    expect(bare.presentation).toBeNull();

    for (const run of [presented144, presented60, reduced144]) {
      expect(run.score).toBe(bare.score);
      expect(run.ball).toBe(bare.ball);
      expect(run.state).toBe(bare.state);
      expect(run.hasPlayed).toBe(bare.hasPlayed);
      expect(run.skillShotCount).toBe(bare.skillShotCount);
      expect(run.saveCount).toBe(bare.saveCount);
      expect(run.lastSaveKind).toBe(bare.lastSaveKind);
      expect(run.drainCount).toBe(bare.drainCount);
      expect(run.best).toBe(bare.best);
      expect(run.isNewBest).toBe(bare.isNewBest);
      expect(run.sawTilt).toBe(bare.sawTilt);
      expect(run.sawForfeit).toBe(bare.sawForfeit);
      expect(run.sawSkip).toBe(bare.sawSkip);
      expect(run.anchorCharge).toBe(bare.anchorCharge);
      expect(run.trace).toEqual(bare.trace);
      expect(run.path).toEqual(bare.path);
      expect(run.balls).toEqual(bare.balls);
      expect(run.flippers).toEqual(bare.flippers);
    }
  });

  it("the presented runs are not vacuous: every game event was heard, drawn and flushed", () => {
    for (const run of [presented144, presented60, reduced144]) {
      const p = run.presentation;
      expect(p).not.toBeNull();
      if (!p) return;
      expect(p.cues.start).toBeGreaterThanOrEqual(1);
      expect(p.cues.launch).toBeGreaterThanOrEqual(1);
      expect(p.cues.warning).toBeGreaterThanOrEqual(1);
      expect(p.cues.tilt).toBeGreaterThanOrEqual(1);
      expect(p.cues.drain).toBeGreaterThanOrEqual(1);
      expect(p.cues.flipperUp).toBeGreaterThanOrEqual(2);
      expect(p.cues.flipperDown).toBeGreaterThanOrEqual(2);
      expect(p.sourcesStarted).toBeGreaterThanOrEqual(1);
      expect(p.frames).toBeGreaterThan(0);
      expect(p.staticBlits).toBe(p.frames);
      expect(p.dropped).toBe(0);
      expect(p.mutedAtEnd).toBe(true);
      // The bar hint was set and cleared through main.ts's sink, written only
      // on change (06.4.1.1 WR-02).
      expect(p.hint).toContain(`${HINT_READY_ATTR}=true`);
      expect(p.hint).toContain(`-${HINT_READY_ATTR}`);
      for (let i = 1; i < p.hint.length; i++) expect(p.hint[i]).not.toBe(p.hint[i - 1]);
    }
  });

  it("every Phase-6 presentation module ran in the presented 144 Hz run", () => {
    const p = presented144.presentation;
    expect(p).not.toBeNull();
    if (!p) return;
    expect(p.cues.skillShot).toBeGreaterThan(0);
    expect(p.cues.ballSave).toBeGreaterThan(0);
    expect(p.cues.bonusTick).toBeGreaterThan(0);
    expect(p.cues.nudge).toBeGreaterThan(0);
    expect(p.cues.highScore).toBeGreaterThan(0);
    expect(p.particleFrames).toBeGreaterThan(0);
    expect(p.maxLamp).toBeGreaterThan(0.5);
    expect(p.shakenFrames).toBeGreaterThan(0);
    expect(p.hudWrites).toBeGreaterThan(0);
    expect(p.bestAttrWrites).toBeGreaterThan(0);
    // Each of the six sinks once at the first frame, and more when the game starts.
    expect(p.lineWrites).toBeGreaterThan(6);
    expect(p.bonusWrites).toBeGreaterThan(0);
  });

  it("reduced motion blits the static layer only at offset 0 and changes nothing else", () => {
    const p = reduced144.presentation;
    const q = presented144.presentation;
    expect(p).not.toBeNull();
    expect(q).not.toBeNull();
    if (!p || !q) return;
    expect(p.frames).toBe(q.frames);
    expect(p.staticBlits).toBe(p.frames);
    expect(p.shakenFrames).toBe(0);
    expect(p.cues).toEqual(q.cues);
    expect(p.heard).toEqual(q.heard);
    expect(p.hint).toEqual(q.hint);
  });
});

/**
 * No ball of the script above meets the spinner. Here every ball is served in the right
 * orbit lane and falls through it (09-08, SPIN-01).
 */
describe("a spinner that turns, with its picture and its ticks attached", () => {
  const ABOVE_SPINNER: Vec2 = { x: 2.55, y: 0.9 };

  it("changes nothing in the game, at 144 and 60 Hz and under reduced motion", () => {
    expect(playedAlike({ spawn: ABOVE_SPINNER }, "spin").spin).toBeGreaterThan(3);
  });
});

/** Here the first flip of the right bat sends the ball up an orbit lane (09-10, ORB-01). */
describe("an orbit that pays, with its arrows, hum, glint and text attached", () => {
  const ABOVE_RIGHT_BAT: Vec2 = { x: 1.8, y: 4.8 };

  it("changes nothing in the game, at 144 and 60 Hz and under reduced motion", () => {
    const orbits = playedAlike({ spawn: ABOVE_RIGHT_BAT }, "orbit").orbit;
    // Another ball size takes another way off the bat.
    if (BALL_RADIUS_M === 0.1) expect(orbits).toBe(1);
  });
});

/** Here every ball is served above the saucer and falls into it (09-19, SCOOP-01). */
describe("a ball in the saucer, with its place in the cup, ring, sparks and three sounds attached", () => {
  const ABOVE_CUP: Vec2 = { x: 1.45, y: 4.3 };

  it("changes nothing in the game, at 144 and 60 Hz and under reduced motion", () => {
    const { saucerCatch, saucerWarn, saucerEject } = playedAlike(
      { spawn: ABOVE_CUP },
      "saucerCatch",
    );
    expect(saucerCatch).toBeGreaterThan(2);
    // The script may end while a ball lies in the cup.
    expect(saucerCatch - saucerEject).toBeLessThanOrEqual(1);
    expect(saucerWarn - saucerEject).toBeLessThanOrEqual(1);
  });

  /** One catch, with a tilt on hold step `tiltAt` if given: what is heard and shown, and when. */
  function hold(tiltAt: number | null) {
    const world = new PlanckWorld();
    const cues = new CueQueue();
    const flash = new FlashTracker(maxElementId(world.getElements()));
    const effects = new EffectsTracker(world.getElements());
    const feedback = new CueFeedback(cues, flash, effects);
    const above = { x: 1.45, y: 4.5 };
    const game = composeGame(world, { spawn: above, feedback, targetFeedback: feedback });
    feedback.attachMissions(game.missions);
    const { session, targets } = game;
    const observer = new PresentationObserver(
      cues,
      flash,
      session,
      game.plunger,
      -1,
      game.controller,
      [game.leftFlipperId, game.rightFlipperId],
      effects,
      targets,
      game.missions,
    );
    const heard: [number, CueKind][] = [];
    let n = -Infinity;
    const step = (edges: Partial<typeof NO_GAME_EDGES> = {}, before = (): void => {}): void => {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, ...edges });
      before();
      world.step(FIXED_DT);
      game.afterStep();
      n = targets.getCatchCount() === 0 ? -1 : n + 1;
      observer.observe();
      effects.tick();
      flash.tick();
      for (let i = 0; i < cues.size; i++) heard.push([n, cues.at(i)?.kind ?? "bumper"]);
      cues.clear();
    };
    // The ball waits above the cup until three nudges are spent. The fourth one tilts.
    step({ start: true }, () => world.holdBall(session.activeBallId, above.x, above.y));
    for (let k = 0; k < 3; k++) {
      step({ nudgeLeft: true });
      for (let i = 1; i < NUDGE_SPACING_STEPS; i++) step();
    }
    heard.length = 0;
    const trauma = vi.spyOn(effects.shake, "addTrauma");
    const rings = vi.spyOn(effects.particles, "emitRing");
    const sparks = vi.spyOn(effects.particles, "emitSpark");
    step({}, () => world.releaseBall(session.activeBallId, 0, 2));
    for (let i = 0; targets.getCatchCount() === 0; i++) {
      if (i > 5) throw new Error("not caught");
      step();
    }
    for (let k = 1; k <= 181; k++) step(k === tiltAt ? { nudgeLeft: true } : {});
    return {
      state: session.getState(),
      heard: heard.filter(([, kind]) => /^saucer|^mission|^tilt$/.test(kind)),
      trauma: trauma.mock.calls.flat(),
      rings: rings.mock.calls.map(([kind]) => kind),
      sparks: sparks.mock.calls.length,
    };
  }

  it("catch, warning and eject are heard once each on their steps of a mission start, also after a tilt (D-19, 10 D-05)", () => {
    expect(hold(null)).toEqual({
      state: "playing",
      heard: [
        [0, "saucerCatch"],
        [0, "missionStart"],
        [120, "saucerWarn"],
        [180, "saucerEject"],
      ],
      trauma: [0.06],
      rings: [RING_SAUCER],
      sparks: 6,
    });
    expect(hold(10)).toEqual({
      state: "tilted",
      heard: [
        [0, "saucerCatch"],
        [0, "missionStart"],
        [10, "tilt"],
        [120, "saucerWarn"],
        [180, "saucerEject"],
      ],
      trauma: [0.06, 0.7],
      rings: [RING_SAUCER],
      sparks: 6,
    });
  });
});

/**
 * Here the first ball falls into the cup, which starts the first mission, and balls thrown at the
 * lower bumper complete it (10-06, 10 D-22, D-23, T-10-17). Then three more clear the bank while
 * its fanfare rings (10-07). The game is the one of Phase 10, with one ball: three fallen targets
 * would light the lock, and the ball would then be locked and earn a jackpot.
 */
describe("a completed mission, with its goal lamps and its lap of light attached", () => {
  const DROPS = 14;
  const setup: PlaySetup = {
    spawn: { x: 1.45, y: 4.3 },
    lockRules: false,
    steps: 900,
    throws: [
      ...Array.from({ length: DROPS }, (_, i) => ({
        step: 45 + 20 * i,
        until: 70 + 20 * i,
        ball: { x: 1.45, y: 2.75, vy: 6 },
      })),
      ...[2.28, 2.51, 2.74].map((y, i) => ({
        step: 240 + 40 * i,
        until: 250 + 40 * i,
        ball: { x: 0.4, y, vx: -8 },
      })),
    ],
  };

  it("changes nothing in the game, at 144 and 60 Hz and under reduced motion", () => {
    const bare = play(FRAME_144_HZ, false, false, setup);
    const runs = [
      play(FRAME_144_HZ, true, false, setup),
      play(FRAME_60_HZ, true, false, setup),
      play(FRAME_144_HZ, true, true, setup),
    ];
    expect(bare.path.length).toBeGreaterThan(900 * 8);
    for (const run of runs) {
      expect({ ...run, presentation: null }).toEqual(bare);
      expect(run.presentation?.heard).toEqual(runs[0]?.presentation?.heard);
    }
    // Another ball size takes other ways off the bumper.
    if (BALL_RADIUS_M !== 0.1) return;
    expect(bare.missions).toEqual([expect.any(Number), 1, 2]);
    // The one completion is the promotion's fanfare, and every start has its sound.
    const [starts = NaN] = bare.missions;
    for (const run of runs) {
      expect(run.presentation?.cues).toMatchObject({
        rankUp: 1,
        missionDone: 0,
        missionStart: starts,
        missionFail: 0,
        // The bank was swept and cleared while the fanfare rang: its clacks alone are heard.
        target: 3,
        sweep: 0,
        bankClear: 0,
        bankReset: 1,
      });
      expect(run.presentation?.dropped).toBe(0);
    }
    // With motion the lap went over every lamp but the suns, the rays and the stars. Without it the
    // goals of a mission that never ran stay dark.
    const [normal, , reduced] = runs.map((run) => run.presentation?.litLamps ?? new Set());
    expect(normal?.size).toBe(LAMP_COUNT - 7);
    expect([LAMP_GOAL_BUMPERS, LAMP_GOAL_SAUCER].map((lamp) => reduced?.has(lamp))).toEqual([
      true,
      true,
    ]);
    expect([LAMP_GOAL_BANK, LAMP_GOAL_ORBIT_740].map((lamp) => reduced?.has(lamp))).toEqual([
      false,
      false,
    ]);
  });
});

/**
 * Here two thrown balls light the lock while the first ball of the game falls into the cup, which
 * locks it (11-13). Every ball is fed above the cup, so the second one starts Double Dawn at once,
 * and the balls that come back in its save fall into the cup and collect the jackpot.
 */
describe("a lock, Double Dawn and a jackpot, with their texts, the frozen time and all their lamps attached", () => {
  const setup: PlaySetup = {
    spawn: { x: 1.45, y: 4.3 },
    steps: 2400,
    throws: [2.28, 2.51].map((y, i) => ({
      step: 1 + 2 * i,
      until: 60 + 2 * i,
      ball: { x: 0.4, y, vx: -8 },
    })),
  };

  it("changes nothing in the game, at 144 and 60 Hz and under reduced motion", () => {
    const bare = play(FRAME_144_HZ, false, false, setup);
    const runs = [
      play(FRAME_144_HZ, true, false, setup),
      play(FRAME_60_HZ, true, false, setup),
      play(FRAME_144_HZ, true, true, setup),
    ];
    for (const run of runs) {
      expect({ ...run, presentation: null }).toEqual(bare);
      expect(run.presentation?.heard).toEqual(runs[0]?.presentation?.heard);
    }
    // Another ball size takes other ways.
    if (BALL_RADIUS_M !== 0.1) return;
    expect(bare.multiball).toEqual([1, 1, 1]);
    for (const { presentation } of runs) {
      expect(presentation?.dropped).toBe(0);
      // And their sounds, each once (11-15).
      expect(presentation?.cues).toMatchObject({
        lockLit: 1,
        ballLocked: 1,
        doubleDawn: 1,
        jackpotUp: 1,
        jackpot: 0,
      });
      expect([...(presentation?.statusTexts ?? [])]).toEqual(
        expect.arrayContaining([
          "LOCK LIT AT THE SAUCER",
          "DOUBLE DAWN MULTIBALL",
          "JACKPOT 40,000",
        ]),
      );
      expect([...(presentation?.timeAttrs ?? [])]).toContain(FROZEN_TIME_ATTR);
    }
    // The lamps of lock and jackpot. Light climbs both sides of the table, and with reduced motion
    // it does not (11-UI-SPEC, "The sunrise").
    const [normal, , reduced] = runs.map((run) => run.presentation?.litLamps ?? new Set());
    for (const lamp of [LAMP_LOCK_LEFT, LAMP_LOCK_RIGHT, LAMP_JACKPOT]) {
      expect([normal?.has(lamp), reduced?.has(lamp)], `lamp ${lamp}`).toEqual([true, true]);
    }
    const climbs = (lit?: ReadonlySet<unknown>) =>
      SUNRISE_ORDER.filter(([, lamp]) => !lit?.has(lamp)).length;
    expect(climbs(normal)).toBe(0);
    expect(climbs(reduced)).toBeGreaterThan(0);
    // The light of the jackpot, the same with reduced motion.
    const [thrown = 0, , still] = runs.map((run) => run.presentation?.drawn.jackpotFrames);
    expect(thrown).toBeGreaterThan(48);
    expect(still).toBe(thrown);
    // Its ring stands around the cup, the shot that paid (12-UI-SPEC acceptance 14).
    for (const { presentation } of runs) {
      expect([...(presentation?.drawn.jackpotRings ?? [])]).toEqual(["1450,4600"]);
    }
    // No ball of this game is fed onto the plunger, so it never moves by itself. It does in
    // plunger-motion.test.ts.
    for (const run of runs) expect(run.presentation?.drawn.ownPlungerFrames).toBe(0);
  });
});

/**
 * Here the game begins at Dawnwarden, and the first ball falls into the cup, which starts First
 * Light (12-16, R1-IN-06). It runs to its end on time and into the Double Dawn behind it. Its balls
 * collect at the cup again and again, and thrown ones at the three targets. Two presented runs are
 * enough: they differ in the frame rate and in reduced motion.
 */
describe("a whole First Light, with its lamps, sounds, texts and payoffs attached", () => {
  const setup: PlaySetup = {
    spawn: { x: 1.45, y: 4.3 },
    fromDawnwarden: true,
    steps: 6600,
    throws: [2.28, 2.51].map((y, i) => ({
      step: 1500 + 300 * i,
      until: 1560 + 300 * i,
      ball: { x: 0.4, y, vx: -8 },
    })),
  };

  it("changes nothing in the game, at 144 Hz and at 60 Hz under reduced motion", () => {
    const bare = play(FRAME_144_HZ, false, false, setup);
    const runs = [play(FRAME_144_HZ, true, false, setup), play(FRAME_60_HZ, true, true, setup)];
    for (const run of runs) {
      expect({ ...run, presentation: null }).toEqual(bare);
      expect(run.presentation?.heard).toEqual(runs[0]?.presentation?.heard);
    }
    // Another ball size takes other ways.
    if (BALL_RADIUS_M !== 0.1) return;
    const [, , jackpots = NaN] = bare.firstLight;
    expect(bare.firstLight).toEqual([1, 1, jackpots, 1]);
    expect(jackpots).toBeGreaterThan(20);
    for (const { presentation } of runs) {
      expect(presentation?.dropped).toBe(0);
      expect(presentation?.cues).toMatchObject({
        ballLocked: 1,
        firstLight: 1,
        jackpot: jackpots,
        missionTick: 5,
        firstLightEnd: 1,
        doubleDawn: 0,
      });
      expect([...(presentation?.statusTexts ?? [])]).toEqual(
        expect.arrayContaining([
          "FIRST LIGHT AT SAUCER",
          "FIRST LIGHT · LAUNCH",
          "ALL JACKPOTS LIT",
          "JACKPOT 75,000",
          "MISSIONS PAY DOUBLE",
        ]),
      );
      // Every payoff at its shot: the cup and the three targets.
      expect([...(presentation?.drawn.jackpotRings ?? [])].sort()).toEqual([
        "1450,4600",
        "200,2280",
        "200,2510",
        "200,2740",
      ]);
      expect([...(presentation?.litLamps ?? [])]).toEqual(
        expect.arrayContaining([
          LAMP_FIRST_ORBIT_740,
          LAMP_FIRST_ORBIT_741,
          LAMP_FIRST_BANK,
          LAMP_FIRST_SAUCER,
          LAMP_JACKPOT,
        ]),
      );
    }
  });
});

/** Here a flip drives the ball against the drop bank (09-14, TARG-01). */
describe("a target that drops, with its flash, sparks, clack and shake attached", () => {
  const ABOVE_RIGHT_BAT: Vec2 = { x: 1.57, y: 4.9 };

  it("changes nothing in the game, at 144 and 60 Hz and under reduced motion", () => {
    const hits = playedAlike({ spawn: ABOVE_RIGHT_BAT }, "target").target;
    // Another ball size takes another way off the bat.
    if (BALL_RADIUS_M === 0.1) expect(hits).toBeGreaterThan(0);
  });

  it("one hit is one cue, one flash, one burst of sparks and one push, and a brush is none", () => {
    const world = new PlanckWorld();
    const cues = new CueQueue();
    const flash = new FlashTracker(maxElementId(world.getElements()));
    const effects = new EffectsTracker(world.getElements());
    const flashes = vi.spyOn(flash, "record");
    const trauma = vi.spyOn(effects.shake, "addTrauma");
    const feedback = new CueFeedback(cues, flash, effects);
    const game = composeGame(world, {
      spawn: { x: 0.5, y: 2.51 },
      feedback,
      targetFeedback: feedback,
    });
    new ContactFlash(game.router, flash);
    const touched: number[] = [];
    game.router.register((e) => {
      if (e.elementKind === "target") touched.push(e.elementId);
    });
    const step = (start = false): void => {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, start });
      world.step(FIXED_DT);
      game.afterStep();
    };
    step(true);
    // A brush first: the ball leans on the front of 721 and rolls down it.
    world.removeBall(game.session.activeBallId);
    const slow = world.addBall({ x: 0.07 + BALL_RADIUS_M + 0.003, y: 2.45, vx: -0.3 });
    for (let i = 0; i < 12; i++) step();
    expect(touched).toContain(721);
    expect([cues.size, flashes.mock.calls.length, trauma.mock.calls.length]).toEqual([0, 0, 0]);
    expect(effects.particles.aliveCount()).toBe(0);
    world.removeBall(slow);

    world.addBall({ x: 0.5, y: 2.51, vx: -8 });
    for (let i = 0; i < 12; i++) step();
    expect(game.targets.isTargetUp(721)).toBe(false);
    expect(cues.size).toBe(1);
    const { kind, elementId, strength = NaN } = cues.at(0) ?? {};
    expect([kind, elementId]).toEqual(["target", 721]);
    expect(strength).toBeGreaterThan(0.5);
    expect(flashes.mock.calls).toEqual([[721, strength]]);
    expect(trauma.mock.calls).toEqual([[0.06 * strength]]);
    expect(effects.particles.aliveCount()).toBe(Math.round(5 + 3 * strength));
  });
});

/**
 * No ball of the script clears the bank. Here balls are thrown at the three targets, with
 * the served one at rest on the plunger (09-15, TARG-02, COMBO-02).
 */
describe("a bank that is swept, cleared and raised, with its sounds, glints and texts attached", () => {
  /** Middle of the front of each target (m). */
  const FRONTS = new Map([
    [720, 2.28],
    [721, 2.51],
    [722, 2.74],
  ]);

  /**
   * Throw one ball at each target of `shots`, given with the steps until the next throw, then
   * wait for the bank to rise. It is the same ball each time, because a sweep belongs to a ball
   * (11 D-31); between two throws it is held at its next place. `heard` is every cue with the
   * step it came on.
   */
  function shoot(presented: boolean, shots: readonly (readonly [number, number])[]) {
    const world = new PlanckWorld();
    const cues = new CueQueue();
    const flash = new FlashTracker(maxElementId(world.getElements()));
    const effects = new EffectsTracker(world.getElements());
    const feedback = new CueFeedback(cues, flash, effects);
    const game = composeGame(world, presented ? { feedback, targetFeedback: feedback } : {});
    feedback.attachMissions(game.missions);
    const observer = new PresentationObserver(
      cues,
      flash,
      game.session,
      game.plunger,
      -1,
      game.controller,
      [game.leftFlipperId, game.rightFlipperId],
      effects,
      game.targets,
      game.missions,
    );
    const status = new CountingSink();
    const sink = new CountingSink();
    const hud = new HudView(sink, sink, status, null, null, null, game.targets);
    const heard: [number, CueKind][] = [];
    const texts: string[] = [];
    let n = 0;
    const step = (start = false): void => {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, start });
      world.step(FIXED_DT);
      game.afterStep();
      n++;
      if (!presented) return;
      observer.observe();
      effects.tick();
      flash.tick();
      for (let i = 0; i < cues.size; i++) heard.push([n, cues.at(i)?.kind ?? "bumper"]);
      cues.clear();
      hud.update(game.session);
      const text = status.textContent ?? "";
      if (text !== texts.at(-1)) texts.push(text);
    };
    step(true);
    const yOf = (i: number): number => FRONTS.get(shots[i]?.[0] ?? -1) ?? NaN;
    const ball = world.addBall({ x: 0.4, y: yOf(0), vx: -8 });
    for (const [k, [id, gap]] of shots.entries()) {
      if (k > 0) world.releaseBall(ball, -8, 0);
      for (let i = 0; i < 10; i++) step();
      expect(game.targets.isTargetUp(id), `target ${id}`).toBe(false);
      if (k + 1 < shots.length) world.holdBall(ball, 0.4, yOf(k + 1));
      else world.removeBall(ball);
      for (let i = 10; i < gap; i++) step();
    }
    for (let i = 0; i < 300; i++) step();
    const { session, targets } = game;
    return {
      end: {
        score: session.getScore(),
        balls: world.getBalls().map((b) => ({ ...b })),
        clears: targets.getClearCount(),
        sweeps: targets.getSweepCount(),
        raises: targets.getRaiseCount(),
        up: [...FRONTS.keys()].map((id) => targets.isTargetUp(id)),
      },
      heard: heard.filter(([, kind]) => kind !== "start"),
      texts,
    };
  }

  const ONE_SHOT = [
    [720, 40],
    [721, 40],
    [722, 40],
  ] as const;

  it("three with one shot: a sweep on the second drop, the bank on the third, each once", () => {
    const { end, heard, texts } = shoot(true, ONE_SHOT);
    expect(heard.map(([, kind]) => kind)).toEqual([
      "target",
      "target",
      "sweep",
      "target",
      "bankClear",
      "bankReset",
    ]);
    const at = heard.map(([step]) => step);
    expect(at[2], "sweep with its clack").toBe(at[1]);
    expect(at[4], "clear with its clack").toBe(at[3]);
    expect((at[5] ?? NaN) - (at[4] ?? NaN), "reset").toBe(90);
    expect(texts).toEqual(["", "SWEEP 5,000", "BANK CLEARED 12,000", ""]);
    // The third target of the sweep paid its other 5,000, although nothing says so.
    expect(end.score).toBe(3 * 1500 + 10_000 + 12_000);
    expect(end).toMatchObject({ clears: 1, sweeps: 1, raises: 1, up: [true, true, true] });
  });

  it("a drop that ends a sweep of two and clears the bank plays the bank only, and both pay", () => {
    // The first target falls long before the other two.
    const { end, heard, texts } = shoot(true, [
      [720, 100],
      [721, 40],
      [722, 40],
    ]);
    expect(heard.map(([, kind]) => kind)).toEqual([
      "target",
      "target",
      "target",
      "bankClear",
      "bankReset",
    ]);
    expect(texts).toEqual(["", "BANK CLEARED 12,000", ""]);
    expect(end.score).toBe(3 * 1500 + 5000 + 12_000);
    expect(end).toMatchObject({ clears: 1, sweeps: 1, raises: 1 });
  });

  it("changes nothing in the game", () => {
    expect(shoot(true, ONE_SHOT).end).toEqual(shoot(false, ONE_SHOT).end);
  });
});

/**
 * No ball of the script is ever stuck. Here the ball lies in a wall cup in the open center,
 * as in `ball-search.table.test.ts`, and the kicks of the ball search are kept from it
 * (09-15, D-33, 06.2 WR-01).
 */
describe("a tilted ball that ball search gives up, with its own sound and ring attached", () => {
  const CUP: readonly Vec2[] = [
    { x: 1.2, y: 4.0 },
    { x: 1.45, y: 4.6 },
    { x: 1.7, y: 4.0 },
  ];

  function giveUp(presented: boolean) {
    const world = new PlanckWorld({ table: [...TABLE_SPEC, { id: 990, kind: "wall", path: CUP }] });
    const cues = new CueQueue();
    const flash = new FlashTracker(maxElementId(world.getElements()));
    const effects = new EffectsTracker(world.getElements());
    const flashes = vi.spyOn(flash, "record");
    const trauma = vi.spyOn(effects.shake, "addTrauma");
    const rings = vi.spyOn(effects.particles, "emitRing");
    const feedback = new CueFeedback(cues, flash, effects);
    const drainId = world.getElements().find((e) => e.kind === "drain")?.id ?? -1;
    const game = composeGame(world, {
      spawn: { x: 1.45, y: 4.2 },
      ...(presented && { feedback, targetFeedback: feedback }),
      rulesWorld: {
        addBall: (spec) => world.addBall(spec),
        removeBall: (id) => world.removeBall(id),
        getBalls: () => world.getBalls(),
        getElements: () => world.getElements(),
        setElementEnabled: (id, enabled) => world.setElementEnabled(id, enabled),
        holdBall: (id, x, y) => world.holdBall(id, x, y),
        releaseBall: (id, vx, vy) => world.releaseBall(id, vx, vy),
        applyImpulse: (id, ix, iy) => {
          if (game.session.getState() !== "tilted") world.applyImpulse(id, ix, iy);
        },
      },
    });
    const { session } = game;
    const observer = new PresentationObserver(
      cues,
      flash,
      session,
      game.plunger,
      drainId,
      game.controller,
      [game.leftFlipperId, game.rightFlipperId],
      effects,
      game.targets,
      game.missions,
    );
    const heard: CueKind[] = [];
    let steps = 0;
    const step = (edges: Partial<typeof NO_GAME_EDGES> = {}): void => {
      game.beforeStep(NO_FLIPPER_EDGES, NO_PLUNGER_EDGES, false, { ...NO_GAME_EDGES, ...edges });
      world.step(FIXED_DT);
      game.afterStep();
      steps++;
      if (!presented) return;
      observer.observe();
      effects.tick();
      flash.tick();
      for (let i = 0; i < cues.size; i++) heard.push(cues.at(i)?.kind ?? "bumper");
      cues.clear();
    };
    step({ start: true });
    for (let n = 0; session.getState() !== "tilted"; n++) {
      if (n > 20) throw new Error("no tilt");
      for (let i = 0; i < 60; i++) step();
      step(n % 2 === 0 ? { nudgeLeft: true } : { nudgeRight: true });
    }
    heard.length = 0;
    for (const spy of [flashes, trauma, rings]) spy.mockClear();
    while (session.getState() === "tilted") {
      if (steps > 20_000) throw new Error("the ball was not given up");
      step();
    }
    const place = [session.getLastGiveUpX(), session.getLastGiveUpY()];
    const calls = {
      flashes: flashes.mock.calls.length,
      trauma: trauma.mock.calls.length,
      rings: rings.mock.calls.slice(),
    };
    const atLoss = heard.splice(0);
    for (let n = 0; session.getState() !== "playing"; n++) {
      if (n > 2000) throw new Error("no next ball");
      step();
    }
    const end = {
      steps,
      place,
      drains: session.getDrainCount(),
      ball: session.getBall(),
      balls: world.getBalls().map((b) => ({ ...b })),
    };
    return { end, atLoss, after: heard, calls };
  }

  it("plays ballLost once and no drain, without flash or shake, and draws one ring where the ball was", () => {
    const { end, atLoss, after, calls } = giveUp(true);
    expect(atLoss).toEqual(["ballLost"]);
    expect(after).toEqual([]);
    expect(end.drains).toBe(0);
    expect(end.ball).toBe(2);
    const [x = NaN, y = NaN] = end.place;
    expect(x > 1.2 && x < 1.7 && y > 4 && y < 4.6, `${x}, ${y} in the cup`).toBe(true);
    expect(calls).toEqual({
      flashes: 0,
      trauma: 0,
      rings: [[RING_BALL, x, y, BALL_RADIUS_M, 24 * FIXED_DT]],
    });
  });

  it("changes nothing in the game", () => {
    expect(giveUp(true).end).toEqual(giveUp(false).end);
  });
});

/** The cue kinds that came with Phase 9. `ballLost` is not among them: any table can lose a ball. */
const NEW_CUES: readonly CueKind[] = [
  "target",
  "sweep",
  "bankClear",
  "bankReset",
  "spin",
  "orbit",
  "saucerCatch",
  "saucerWarn",
  "saucerEject",
];

/** All new parts of Phase 9 in one game, for every player and on every table (09-20). */
describe("the whole new presentation at once", () => {
  /** A ball thrown at the target whose front is around `y`, as in the bank's tests above. */
  const atTarget = (step: number, y: number, again = false): Throw => ({
    step,
    until: step + 10,
    ball: { x: 0.4, y, vx: -8 },
    again,
  });
  /**
   * A cleared bank that rises again, a ball in the cup from its catch to past its eject, and
   * one that turns the spinner while the cup warns. Meanwhile the script launches the served
   * ball. The nudge is there for the shake: the push of a target or a catch (0.06) alone stays
   * far below one pixel.
   */
  const EVERYTHING: PlaySetup = {
    steps: 600,
    keys: press("game", "KeyX", 300, 302),
    throws: [
      atTarget(5, 2.28),
      atTarget(45, 2.51, true),
      atTarget(85, 2.74, true),
      { step: 10, until: 160, ball: { x: 1.45, y: 4.45, vy: 2 } },
      { step: 90, until: 130, ball: { x: 2.55, y: 1.2, vy: 8 } },
    ],
  };

  it("acceptance 17: with reduced motion nothing shakes, slides, turns or swells, and score, ball path and cues are the same on every step", () => {
    const bare = play(FRAME_144_HZ, false, false, EVERYTHING);
    const normal = play(FRAME_144_HZ, true, false, EVERYTHING);
    const reduced = play(FRAME_144_HZ, true, true, EVERYTHING);
    const [n, r] = [normal.presentation, reduced.presentation];
    if (!n || !r) throw new Error("nothing was presented");

    expect(normal.path.length).toBeGreaterThan(600 * 8);
    expect(reduced.path).toEqual(normal.path);
    expect(r.heard).toEqual(n.heard);
    for (const run of [normal, reduced]) expect({ ...run, presentation: null }).toEqual(bare);
    // The second of two targets lights the first lock of a game, and that sound takes the place
    // of the sweep's (11-15).
    for (const kind of [...NEW_CUES, "lockLit"] as const) {
      if (kind === "sweep") expect(n.cues[kind], kind).toBe(0);
      else if (kind !== "orbit") expect(n.cues[kind], kind).toBeGreaterThan(0);
    }

    expect(r.shakenFrames).toBe(0);
    expect(r.drawn).toEqual({
      slidingFrames: 0,
      unlikeRules: 0,
      jackpotFrames: 0,
      jackpotRings: new Set(),
      ownPlungerFrames: 0,
      plateHalfHeights: new Set([0.07]),
      glowRadii: new Set([rounded(2.2 * BALL_RADIUS_M)]),
    });
    // The same game with motion does all four, so each of them could have been seen.
    expect(n.shakenFrames).toBeGreaterThan(0);
    expect(n.drawn.slidingFrames).toBeGreaterThan(20);
    expect(n.drawn.unlikeRules).toBeGreaterThan(5);
    expect(n.drawn.plateHalfHeights.size).toBeGreaterThan(50);
    expect(Math.max(...n.drawn.glowRadii)).toBeGreaterThan(2.9 * BALL_RADIUS_M);
  });

  it("on the table of v1.1, which has none of the new parts, nothing new is drawn or heard and nothing throws", () => {
    const setup: PlaySetup = { table: V11_TABLE_SPEC };
    const cues = playedAlike(setup, "bumper");
    expect(NEW_CUES.filter((kind) => cues[kind] > 0)).toEqual([]);
    const { drawn } = play(FRAME_144_HZ, true, false, setup).presentation ?? {};
    expect(drawn).toEqual({
      slidingFrames: 0,
      unlikeRules: 0,
      jackpotFrames: 0,
      jackpotRings: new Set(),
      ownPlungerFrames: 0,
      plateHalfHeights: new Set(),
      glowRadii: new Set(),
    });
  });

  it("with the cup at y 4.35, the other place of play session 1, its glow and its sounds go with it", () => {
    const setup: PlaySetup = { table: tableWithCup({ y: 4.35 }), spawn: { x: 1.45, y: 4.05 } };
    const { saucerCatch, saucerEject } = playedAlike(setup, "saucerCatch");
    expect(saucerCatch).toBeGreaterThan(2);
    expect(saucerCatch - saucerEject).toBeLessThanOrEqual(1);
    // `glowRadii` counts only what is drawn around the middle of the cup, wherever that is.
    const { drawn } = play(FRAME_144_HZ, true, false, setup).presentation ?? {};
    expect(Math.max(...(drawn?.glowRadii ?? []))).toBeGreaterThan(2.9 * BALL_RADIUS_M);
  });
});

/**
 * Play the script with `setup`, bare and presented in three ways, and expect the same game and
 * the same cues on every step. Prints how often the presented runs heard `cue`, and returns how
 * often they heard each kind.
 */
function playedAlike(setup: PlaySetup, cue: CueKind): Readonly<Record<CueKind, number>> {
  const bare = play(FRAME_144_HZ, false, false, setup);
  expect(bare.drainCount).toBeGreaterThan(0);
  const runs = [
    play(FRAME_144_HZ, true, false, setup),
    play(FRAME_60_HZ, true, false, setup),
    play(FRAME_144_HZ, true, true, setup),
  ];
  const heard = runs.map((run) => run.presentation?.cues[cue] ?? NaN);
  console.log(`[presentation] ${cue} cues heard: ${heard.join(", ")}`);
  for (const run of runs) expect({ ...run, presentation: null }).toEqual(bare);
  const cues = runs.map((run) => run.presentation?.cues);
  const [first] = cues;
  if (!first) throw new Error("nothing was presented");
  const [heardFirst] = runs.map((run) => run.presentation?.heard);
  for (const run of runs) expect(run.presentation?.heard).toEqual(heardFirst);
  expect(cues).toEqual([first, first, first]);
  return first;
}
