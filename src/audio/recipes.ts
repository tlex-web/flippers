/**
 * Per-cue synthesis recipes (Phase 5, AUD-01, research recipe sketch).
 *
 * The audio twin of `src/game/tuning.ts`: every voice is plain data here, so a
 * by-ear pass is "change a number, hear it" under Vite HMR. Each cue kind gets
 * one original oscillator/noise/filter recipe, synthesized at runtime; nothing
 * imitates a commercial machine's sounds or callouts, and no audio file exists.
 * All values are research starting points (assumption A2), tuned by ear at UAT.
 *
 * `RECIPES` is a Record over `CueKind`, which has no wall or chute kind, so a
 * wall recipe cannot exist (D-03: walls flash but stay silent).
 *
 * How the engine reads a recipe (`AudioEngine.flush`):
 * - each layer is one source (an oscillator, or a buffer source over the shared
 *   noise buffer at a random offset), an optional biquad filter and its own
 *   envelope gain into the master bus, starting at t0 + `offset`;
 * - layer peak = `peak` * dB(`gainDb`) * (`levelFromStrength` ?
 *   strengthToGain(strength) : 1); the decay grows by `decayPerStrength` *
 *   strength when given;
 * - oscillator pitch = `f0` -> `f1` (exponential over `sweep` s; no ramp when
 *   `sweep` is 0) times semitoneRatio(idSemitones[elementId] +
 *   playbackSemitones(strength, rng, `maxSemitones`, `jitterCents`)). Noise
 *   layers ignore `f0`/`f1` (they are 0); their colour is the filter;
 * - a filter with `f1` ramps exponentially from `f0` to `f1` + `f1PerStrength`
 *   * strength over the layer's whole envelope;
 * - `cap` is the most voices of this kind that may sound at once (voice pool);
 * - `priority` decides which voice stops first when all 16 are in use (D-25).
 */

import { LIT_SPIN_CUE_ID, type CueKind } from "../app/cue-queue";
import type { EnvelopeSpec } from "./envelope";
import type { VoicePriority } from "./voice-pool";

/** A biquad stage between a layer's source and its envelope gain. */
export interface FilterSpec {
  readonly type: BiquadFilterType;
  /** Start cutoff/centre frequency (Hz). */
  readonly f0: number;
  /** Optional end frequency (Hz), reached at the layer's envelope end. */
  readonly f1?: number;
  readonly q: number;
  /** Extra end frequency per unit strength (Hz). */
  readonly f1PerStrength?: number;
}

/** One sounding layer of a voice. */
export interface LayerSpec {
  readonly source: "osc" | "noise";
  /** Oscillator wave; absent for noise. */
  readonly wave?: OscillatorType;
  /** Start and end frequency (Hz); 0 for noise. */
  readonly f0: number;
  readonly f1: number;
  /** Pitch sweep duration (s); 0 holds f0. */
  readonly sweep: number;
  readonly filter?: FilterSpec;
  /** Layer level relative to the recipe peak (dB). */
  readonly gainDb: number;
  /** Start delay after the voice's t0 (s). */
  readonly offset: number;
  readonly envelope: EnvelopeSpec;
  /** Extra decay per unit strength (s). */
  readonly decayPerStrength?: number;
}

/** A whole cue voice. */
export interface CueRecipe {
  /** Linear peak gain at full level, before the master bus. */
  readonly peak: number;
  readonly layers: readonly LayerSpec[];
  /** Pitch rise at strength 1 (semitones). */
  readonly maxSemitones: number;
  /** Random detune bound, plus or minus (cents). */
  readonly jitterCents: number;
  /** Most voices of this kind sounding at once. */
  readonly cap: number;
  /**
   * Rank in a full voice pool (phase 9, D-25). High: the ball or game state
   * changed, or a rare award. Low: the frequent hits. Middle: everything else.
   */
  readonly priority: VoicePriority;
  /** Whether strength scales the level (strengthToGain). */
  readonly levelFromStrength: boolean;
  /** Base pitch offset per element id (semitones). */
  readonly idSemitones?: Readonly<Record<number, number>>;
}

/** Inharmonic bell partial ratio for the rollover and lane chimes. */
const BELL_PARTIAL = 2.76;

/**
 * Left (id 0) and right (id 1) flippers sit one semitone apart. Keyed by
 * TABLE_SPEC id, like the bumper map: recipes.test.ts fails if a bumper or
 * flipper id lacks a distinct entry.
 */
const FLIPPER_ID_SEMITONES: Readonly<Record<number, number>> = Object.freeze({ 0: 0, 1: 1 });

/** A plain sine/triangle note with no sweep (chimes and figures). */
function note(
  wave: OscillatorType,
  freq: number,
  offset: number,
  envelope: EnvelopeSpec,
  gainDb = 0,
): LayerSpec {
  return { source: "osc", wave, f0: freq, f1: freq, sweep: 0, gainDb, offset, envelope };
}

const CHIME_ENV: EnvelopeSpec = { attack: 0.002, hold: 0, decay: 0.32 };
const FIGURE_ENV: EnvelopeSpec = { attack: 0.004, hold: 0, decay: 0.18 };
const GAME_OVER_ENV: EnvelopeSpec = { attack: 0.004, hold: 0, decay: 0.35 };
const TILT_ENV: EnvelopeSpec = { attack: 0.005, hold: 0.5, decay: 0.15 };
/** 80 ms beep: 2 ms attack, 60 ms hold, 18 ms decay. */
const BEEP_ENV: EnvelopeSpec = { attack: 0.002, hold: 0.06, decay: 0.018 };
/** Phase-6 stings (D-25). The skill-shot top note rings a little longer than a figure note. */
const STING_ENV: EnvelopeSpec = { attack: 0.003, hold: 0.03, decay: 0.3 };
/** Fanfare notes: a short hold so the three notes read as brass-like stabs. */
const FANFARE_ENV: EnvelopeSpec = { attack: 0.004, hold: 0.05, decay: 0.24 };
/** Cabinet thump: about 0.12 s end to end. */
const THUMP_ENV: EnvelopeSpec = { attack: 0.002, hold: 0, decay: 0.12 };
/** Bonus tick: 30 ms. */
const TICK_ENV: EnvelopeSpec = { attack: 0.001, hold: 0, decay: 0.03 };
/** Orbit hum: 0.45 s, with a soft start and end. */
const HUM_ENV: EnvelopeSpec = { attack: 0.03, hold: 0.2, decay: 0.22 };

/** A short note of the bank's fanfare: just over 0.1 s, so it dies away in the next one. */
const BANK_NOTE_ENV: EnvelopeSpec = { attack: 0.003, hold: 0.04, decay: 0.06 };
/** The fanfare's last note: it rings until 0.6 s after the cue. */
const BANK_RING_ENV: EnvelopeSpec = { attack: 0.003, hold: 0.06, decay: 0.327 };
/** The last note of a sweep: it ends 0.25 s after the cue. */
const SWEEP_END_ENV: EnvelopeSpec = { attack: 0.003, hold: 0.04, decay: 0.137 };

/**
 * Note `n` of the bank's fanfare: a square wave through a 1600 Hz low-pass, 70 ms apart. The
 * low-pass overshoots at each edge of the square, by about 3 dB (computed), so the notes are
 * 3 dB down. The sounds then peak at the recipe's own level.
 */
function bankNote(freq: number, n: number, envelope: EnvelopeSpec): LayerSpec {
  return {
    ...note("square", freq, 0.07 * n, envelope, -3),
    filter: { type: "lowpass", f0: 1600, q: 0.7 },
  };
}

/** One of the dull clicks of a rising bank. */
function resetClick(offset: number): LayerSpec {
  return {
    source: "noise",
    f0: 0,
    f1: 0,
    sweep: 0,
    filter: { type: "lowpass", f0: 700, q: 0.7 },
    gainDb: 0,
    offset,
    envelope: { attack: 0.001, hold: 0, decay: 0.028 },
  };
}

/** A short note of a mission's fanfare: 0.17 s, so it dies away in the one after the next. */
const MISSION_NOTE_ENV: EnvelopeSpec = { attack: 0.004, hold: 0.05, decay: 0.12 };
/** The last note of a completed mission: it rings until 1.0 s after the cue. */
const MISSION_RING_ENV: EnvelopeSpec = { attack: 0.004, hold: 0.22, decay: 0.45 };
/** The last note of a promotion: it rings until 1.33 s after the cue. */
const RANK_RING_ENV: EnvelopeSpec = { attack: 0.004, hold: 0.3, decay: 0.55 };
/** The first note of a mission's start: 0.15 s. */
const START_NOTE_ENV: EnvelopeSpec = { attack: 0.004, hold: 0.03, decay: 0.12 };
/** Its second note: it rings until 0.66 s after the cue. */
const START_RING_ENV: EnvelopeSpec = { attack: 0.004, hold: 0.08, decay: 0.36 };
/** The low sine under both: 0.52 s, with a soft start and end. */
const START_SWELL_ENV: EnvelopeSpec = { attack: 0.02, hold: 0.2, decay: 0.3 };
/** One tick of a mission's last seconds: 0.08 s, dry. */
const CLOCK_TICK_ENV: EnvelopeSpec = { attack: 0.001, hold: 0.02, decay: 0.06 };
/** The first note of a time-out: just under 0.19 s. */
const FAIL_NOTE_ENV: EnvelopeSpec = { attack: 0.005, hold: 0.04, decay: 0.14 };
/** Its second note: it ends 0.46 s after the cue. */
const FAIL_END_ENV: EnvelopeSpec = { attack: 0.005, hold: 0.06, decay: 0.24 };

/** A short note of a jackpot (phase 11): 0.13 s, quicker than those of a mission. */
const JACKPOT_NOTE_ENV: EnvelopeSpec = { attack: 0.004, hold: 0.04, decay: 0.09 };
/** The last note of a jackpot: it rings until 1.09 s after the cue. */
const JACKPOT_RING_ENV: EnvelopeSpec = { attack: 0.004, hold: 0.25, decay: 0.6 };
/** The low note under it. */
const JACKPOT_LOW_ENV: EnvelopeSpec = { attack: 0.004, hold: 0.2, decay: 0.5 };
/** The bell over it. */
const JACKPOT_BELL_ENV: EnvelopeSpec = { attack: 0.002, hold: 0, decay: 0.7 };
/** The fourth note of a jackpot that promotes: longer than the three before it. */
const JACKPOT_STEP_ENV: EnvelopeSpec = { attack: 0.004, hold: 0.12, decay: 0.14 };
/** The fifth, which rings until 1.33 s after the cue. */
const JACKPOT_UP_RING_ENV: EnvelopeSpec = { attack: 0.004, hold: 0.3, decay: 0.55 };
/** The first sun of Double Dawn: 0.95 s, with a slow start. */
const DAWN_FIRST_ENV: EnvelopeSpec = { attack: 0.2, hold: 0.25, decay: 0.5 };
/** The second sun: 1.3 s, so that both are over after 1.7 s. */
const DAWN_SECOND_ENV: EnvelopeSpec = { attack: 0.2, hold: 0.45, decay: 0.65 };

/** The hum under the start of First Light (phase 12): 1.45 s, awake when the last note comes on. */
const RELAY_HUM_ENV: EnvelopeSpec = { attack: 0.3, hold: 0.55, decay: 0.6 };
/** Its chord, with the rays: 1.16 s, so that all is over after 2.03 s. */
const RELAY_CHORD_ENV: EnvelopeSpec = { attack: 0.01, hold: 0.35, decay: 0.8 };
/** The bell over the chord. */
const RELAY_BELL_ENV: EnvelopeSpec = { attack: 0.002, hold: 0, decay: 0.9 };
/** The swell under the end of First Light: 1.18 s. */
const RELAY_OUT_ENV: EnvelopeSpec = { attack: 0.03, hold: 0.35, decay: 0.8 };
/** The last of its four bells: it rings until 1.48 s after the cue. */
const RELAY_LAST_ENV: EnvelopeSpec = { attack: 0.002, hold: 0.1, decay: 0.9 };

/**
 * One wave of a swell, a sawtooth behind a low-pass. It wakes up from 300 to 2400 Hz, as in Double
 * Dawn, or with `"shut"` it goes to sleep the other way round.
 */
function dawnWave(
  freq: number,
  offset: number,
  envelope: EnvelopeSpec,
  gainDb: number,
  lowPass: "open" | "shut" = "open",
): LayerSpec {
  const [f0, f1] = lowPass === "open" ? [300, 2400] : [2400, 300];
  return {
    ...note("sawtooth", freq, offset, envelope, gainDb),
    filter: { type: "lowpass", f0, f1, q: 0.8 },
  };
}

/**
 * A note of the start of First Light: it comes on at `offset` and stays until the last one is
 * there, at 0.8 s, as the lamps do. Then all of them die away together.
 */
function relayNote(freq: number, offset: number, hold: number): LayerSpec {
  return note("triangle", freq, offset, { attack: 0.004, hold, decay: 0.3 }, -13);
}

/**
 * A sawtooth note through a fixed lowpass: the brass of the fanfares. The defaults are the
 * envelope and the level of the high score's notes, which the user has approved.
 */
function brassNote(
  freq: number,
  offset: number,
  envelope: EnvelopeSpec = FANFARE_ENV,
  gainDb = -2,
): LayerSpec {
  return {
    source: "osc",
    wave: "sawtooth",
    f0: freq,
    f1: freq,
    sweep: 0,
    filter: { type: "lowpass", f0: 2400, q: 0.9 },
    gainDb,
    offset,
    envelope,
  };
}

/** One of the two waves of the orbit's hum, `ratio` times 220 -> 330 Hz. */
function humWave(ratio: number, offset: number): LayerSpec {
  return {
    source: "osc",
    wave: "sawtooth",
    f0: 220 * ratio,
    f1: 330 * ratio,
    sweep: 0.45,
    filter: { type: "lowpass", f0: 400, f1: 2600, q: 0.8 },
    gainDb: -4,
    offset,
    envelope: HUM_ENV,
  };
}

export const RECIPES: Readonly<Record<CueKind, CueRecipe>> = Object.freeze({
  /** Pop: triangle 620 -> 300 Hz over 60 ms plus a 2.2 kHz band-passed noise click. */
  bumper: {
    peak: 0.8,
    layers: [
      {
        source: "osc",
        wave: "triangle",
        f0: 620,
        f1: 300,
        sweep: 0.06,
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.002, hold: 0, decay: 0.14 },
      },
      {
        source: "noise",
        f0: 0,
        f1: 0,
        sweep: 0,
        filter: { type: "bandpass", f0: 2200, q: 1.2 },
        gainDb: -6,
        offset: 0,
        envelope: { attack: 0.001, hold: 0, decay: 0.024 },
      },
    ],
    maxSemitones: 3,
    jitterCents: 25,
    cap: 4,
    priority: "low",
    levelFromStrength: true,
    idSemitones: Object.freeze({ 200: 0, 201: 2, 202: -3 }),
  },

  /** Snap: lowpassed square 190 -> 140 Hz plus a high-passed 15 ms noise click. */
  slingshot: {
    peak: 0.7,
    layers: [
      {
        source: "osc",
        wave: "square",
        f0: 190,
        f1: 140,
        sweep: 0.045,
        filter: { type: "lowpass", f0: 1800, q: 0.7 },
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.001, hold: 0, decay: 0.07 },
      },
      {
        source: "noise",
        f0: 0,
        f1: 0,
        sweep: 0,
        filter: { type: "highpass", f0: 3000, q: 0.7 },
        gainDb: -8,
        offset: 0,
        envelope: { attack: 0.001, hold: 0, decay: 0.014 },
      },
    ],
    maxSemitones: 0,
    jitterCents: 30,
    cap: 2,
    priority: "low",
    levelFromStrength: true,
  },

  /** Rollover chime: sine bell at 1320 Hz plus a 2.76x partial at -9 dB. */
  rollover: {
    peak: 0.55,
    layers: [note("sine", 1320, 0, CHIME_ENV), note("sine", 1320 * BELL_PARTIAL, 0, CHIME_ENV, -9)],
    maxSemitones: 0,
    jitterCents: 15,
    cap: 2,
    priority: "middle",
    levelFromStrength: true,
  },

  /** Lane chime: the rollover bell a fourth lower, at 990 Hz. */
  lane: {
    peak: 0.55,
    layers: [note("sine", 990, 0, CHIME_ENV), note("sine", 990 * BELL_PARTIAL, 0, CHIME_ENV, -9)],
    maxSemitones: 0,
    jitterCents: 15,
    cap: 2,
    priority: "middle",
    levelFromStrength: true,
  },

  /** Bank complete: rising three-note triangle figure 1047, 1319, 1568 Hz. */
  bank: {
    peak: 0.5,
    layers: [
      note("triangle", 1047, 0, FIGURE_ENV),
      note("triangle", 1319, 0.1, FIGURE_ENV),
      note("triangle", 1568, 0.2, FIGURE_ENV),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /** Coil thunk: sine 95 -> 55 Hz plus 350 Hz lowpassed noise. */
  flipperUp: {
    peak: 0.7,
    layers: [
      {
        source: "osc",
        wave: "sine",
        f0: 95,
        f1: 55,
        sweep: 0.07,
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.001, hold: 0, decay: 0.09 },
      },
      {
        source: "noise",
        f0: 0,
        f1: 0,
        sweep: 0,
        filter: { type: "lowpass", f0: 350, q: 0.7 },
        gainDb: -4,
        offset: 0,
        envelope: { attack: 0.001, hold: 0, decay: 0.034 },
      },
    ],
    maxSemitones: 0,
    jitterCents: 40,
    cap: 4,
    priority: "middle",
    levelFromStrength: true,
    idSemitones: FLIPPER_ID_SEMITONES,
  },

  /** Release: a quieter sine 70 -> 50 Hz. */
  flipperDown: {
    peak: 0.7,
    layers: [
      {
        source: "osc",
        wave: "sine",
        f0: 70,
        f1: 50,
        sweep: 0.06,
        gainDb: -8,
        offset: 0,
        envelope: { attack: 0.002, hold: 0, decay: 0.06 },
      },
    ],
    maxSemitones: 0,
    jitterCents: 40,
    cap: 4,
    priority: "middle",
    levelFromStrength: true,
    idSemitones: FLIPPER_ID_SEMITONES,
  },

  /**
   * Plunger: band-passed noise swept 400 -> 1200 Hz (+1800 Hz per unit charge)
   * plus a triangle twang 320 -> 150 Hz; a harder pull rings longer.
   */
  launch: {
    peak: 0.75,
    layers: [
      {
        source: "noise",
        f0: 0,
        f1: 0,
        sweep: 0,
        filter: { type: "bandpass", f0: 400, f1: 1200, q: 2, f1PerStrength: 1800 },
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.003, hold: 0, decay: 0.15 },
        decayPerStrength: 0.25,
      },
      {
        source: "osc",
        wave: "triangle",
        f0: 320,
        f1: 150,
        sweep: 0.12,
        gainDb: -6,
        offset: 0,
        envelope: { attack: 0.003, hold: 0, decay: 0.15 },
      },
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: true,
  },

  /** Drain: sawtooth 220 -> 70 Hz through a closing lowpass, plus a low thud. */
  drain: {
    peak: 0.7,
    layers: [
      {
        source: "osc",
        wave: "sawtooth",
        f0: 220,
        f1: 70,
        sweep: 0.65,
        filter: { type: "lowpass", f0: 900, f1: 150, q: 0.8 },
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.005, hold: 0, decay: 0.7 },
      },
      {
        source: "osc",
        wave: "sine",
        f0: 60,
        f1: 40,
        sweep: 0.15,
        gainDb: -3,
        offset: 0,
        envelope: { attack: 0.005, hold: 0, decay: 0.25 },
      },
    ],
    maxSemitones: 0,
    jitterCents: 20,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },

  /** Tilt buzzer: two beating squares at 110 and 116.5 Hz, held 500 ms. */
  tilt: {
    peak: 0.5,
    layers: [
      {
        source: "osc",
        wave: "square",
        f0: 110,
        f1: 110,
        sweep: 0,
        filter: { type: "lowpass", f0: 1200, q: 0.7 },
        gainDb: -3,
        offset: 0,
        envelope: TILT_ENV,
      },
      {
        source: "osc",
        wave: "square",
        f0: 116.5,
        f1: 116.5,
        sweep: 0,
        filter: { type: "lowpass", f0: 1200, q: 0.7 },
        gainDb: -3,
        offset: 0,
        envelope: TILT_ENV,
      },
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },

  /** Tilt warning: two 80 ms square beeps at 880 Hz, 70 ms apart. */
  warning: {
    peak: 0.45,
    layers: [note("square", 880, 0, BEEP_ENV), note("square", 880, 0.15, BEEP_ENV)],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /** Game start: rising three-note triangle figure 523, 659, 784 Hz. */
  start: {
    peak: 0.5,
    layers: [
      note("triangle", 523, 0, FIGURE_ENV),
      note("triangle", 659, 0.1, FIGURE_ENV),
      note("triangle", 784, 0.2, FIGURE_ENV),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /** Game over: falling three-note triangle figure 659, 523, 392 Hz, slower. */
  gameOver: {
    peak: 0.5,
    layers: [
      note("triangle", 659, 0, GAME_OVER_ENV),
      note("triangle", 523, 0.14, GAME_OVER_ENV),
      note("triangle", 392, 0.28, GAME_OVER_ENV),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },

  /**
   * Nudge (Phase 6, D-25): a low cabinet thump, a 220 Hz lowpassed noise burst
   * over a sine 65 -> 45 Hz. The elementId carries the direction (left 0,
   * right 1, up 2); the voice is the same for all three.
   */
  nudge: {
    peak: 0.7,
    layers: [
      {
        source: "noise",
        f0: 0,
        f1: 0,
        sweep: 0,
        filter: { type: "lowpass", f0: 220, q: 0.8 },
        gainDb: -2,
        offset: 0,
        envelope: THUMP_ENV,
      },
      {
        source: "osc",
        wave: "sine",
        f0: 65,
        f1: 45,
        sweep: 0.1,
        gainDb: 0,
        offset: 0,
        envelope: THUMP_ENV,
      },
    ],
    maxSemitones: 0,
    jitterCents: 20,
    cap: 2,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * Skill shot (Phase 6, D-25): a bright rising two-note triangle sting, 880
   * then 1319 Hz (a fifth up), led by the launch voice's band-passed noise
   * swish so it reads as the launch family paying off.
   */
  skillShot: {
    peak: 0.55,
    layers: [
      {
        source: "noise",
        f0: 0,
        f1: 0,
        sweep: 0,
        filter: { type: "bandpass", f0: 1200, f1: 3200, q: 2 },
        gainDb: -10,
        offset: 0,
        envelope: { attack: 0.003, hold: 0, decay: 0.1 },
      },
      note("triangle", 880, 0, FIGURE_ENV),
      note("triangle", 1319, 0.09, STING_ENV),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },

  /**
   * Ball save (Phase 6, D-25): a short upward triangle sweep 440 -> 1320 Hz,
   * then a high metallic ping, a 2093 Hz sine bell with its 2.76x partial.
   */
  ballSave: {
    peak: 0.55,
    layers: [
      {
        source: "osc",
        wave: "triangle",
        f0: 440,
        f1: 1320,
        sweep: 0.12,
        gainDb: -3,
        offset: 0,
        envelope: { attack: 0.003, hold: 0.06, decay: 0.08 },
      },
      note("sine", 2093, 0.1, CHIME_ENV),
      note("sine", 2093 * BELL_PARTIAL, 0.1, CHIME_ENV, -9),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * High score (Phase 6, D-25): a three-note ascending fanfare, lowpassed
   * sawtooth stabs at 587, 740 and 880 Hz (D major), unlike start's triangle
   * C major figure.
   */
  highScore: {
    peak: 0.45,
    layers: [brassNote(587, 0), brassNote(740, 0.12), brassNote(880, 0.24)],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },

  /** Bonus tick (Phase 6, D-25): a quiet 30 ms sine tick at 2400 Hz, one per tally row. */
  bonusTick: {
    peak: 0.35,
    layers: [note("sine", 2400, 0, TICK_ENV, -6)],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 2,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * One turn of the spinner (phase 9, D-25): a dry triangle tick 1180 -> 1040 Hz with a
   * high-passed click. Strength is the turning rate, so pitch and level fall as the plate
   * runs down. A lit turn comes with an id of its own and is 5 semitones higher.
   */
  spin: {
    peak: 0.4,
    layers: [
      {
        source: "osc",
        wave: "triangle",
        f0: 1180,
        f1: 1040,
        sweep: 0.025,
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.001, hold: 0, decay: 0.024 },
      },
      {
        source: "noise",
        f0: 0,
        f1: 0,
        sweep: 0,
        filter: { type: "highpass", f0: 3000, q: 0.7 },
        gainDb: -8,
        offset: 0,
        envelope: { attack: 0.001, hold: 0, decay: 0.005 },
      },
    ],
    maxSemitones: 7,
    jitterCents: 20,
    cap: 2,
    priority: "low",
    levelFromStrength: true,
    idSemitones: Object.freeze({ [LIT_SPIN_CUE_ID]: 5 }),
  },

  /**
   * A paid orbit (phase 9, D-25): a hum that wakes up, the reverse of the drain. Two
   * sawtooths 1% apart rise from 220 to 330 Hz while their low-pass opens. The second one
   * starts half a period later. Started together they would cancel out after 0.2 s, and the
   * hum would fall instead of swell (computed: the level rises up to 0.24 s).
   */
  orbit: {
    peak: 0.45,
    layers: [humWave(1, 0), humWave(1.01, 1 / 440)],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * A dropped target (phase 9, D-25): a metal clack, 50 ms of noise through a 1300 Hz
   * band-pass over a sine that falls from 240 to 120 Hz. The band-pass lets only a small
   * part of the noise through, so the sine is 6 dB down, or it would cover the clack. Two
   * semitones higher from each target to the next one down.
   */
  target: {
    peak: 0.6,
    layers: [
      {
        source: "noise",
        f0: 0,
        f1: 0,
        sweep: 0,
        filter: { type: "bandpass", f0: 1300, q: 2.5 },
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.001, hold: 0, decay: 0.049 },
      },
      {
        source: "osc",
        wave: "sine",
        f0: 240,
        f1: 120,
        sweep: 0.1,
        gainDb: -6,
        offset: 0,
        envelope: { attack: 0.001, hold: 0, decay: 0.099 },
      },
    ],
    maxSemitones: 0,
    jitterCents: 20,
    cap: 3,
    priority: "middle",
    levelFromStrength: true,
    idSemitones: Object.freeze({ 720: 0, 721: 2, 722: 4 }),
  },

  /** Two targets with one shot (phase 9, D-06): the first two notes of the bank's fanfare. */
  sweep: {
    peak: 0.45,
    layers: [bankNote(440, 0, BANK_NOTE_ENV), bankNote(587, 1, SWEEP_END_ENV)],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * The bank is cleared (phase 9, D-25): four rising square notes, 440, 587, 784 and
   * 1175 Hz, the last one ringing. High, because the bumpers are hit all the time and this
   * is the biggest award of the new targets.
   */
  bankClear: {
    peak: 0.5,
    layers: [
      bankNote(440, 0, BANK_NOTE_ENV),
      bankNote(587, 1, BANK_NOTE_ENV),
      bankNote(784, 2, BANK_NOTE_ENV),
      bankNote(1175, 3, BANK_RING_ENV),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },

  /** Fallen targets rise (phase 9, D-05): three dull clicks over a sine from 90 to 160 Hz. */
  bankReset: {
    peak: 0.35,
    layers: [
      {
        source: "osc",
        wave: "sine",
        f0: 90,
        f1: 160,
        sweep: 0.15,
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.005, hold: 0.06, decay: 0.085 },
      },
      resetClick(0),
      resetClick(0.03),
      resetClick(0.06),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * Ball search gave a ball up (phase 9, D-33): one soft sine that falls from 330 to 220 Hz,
   * the quietest cue of all. The ball did not drain, so it does not growl like the drain.
   */
  ballLost: {
    peak: 0.2,
    layers: [
      {
        source: "osc",
        wave: "sine",
        f0: 330,
        f1: 220,
        sweep: 0.3,
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.03, hold: 0.07, decay: 0.2 },
      },
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * The saucer catches a ball (phase 9, SCOOP-01): a hollow clonk, a sine from 392 to 262 Hz
   * under a short one at 587 Hz. No noise, so that it is not mistaken for a bat. It is heard
   * about once per ball, so it is short, has no melody, and varies a little.
   */
  saucerCatch: {
    peak: 0.5,
    layers: [
      {
        source: "osc",
        wave: "sine",
        f0: 392,
        f1: 262,
        sweep: 0.12,
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.002, hold: 0, decay: 0.248 },
      },
      note("sine", 587, 0, { attack: 0.002, hold: 0, decay: 0.1 }, -8),
    ],
    maxSemitones: 0,
    jitterCents: 20,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * The ball leaves the saucer in 60 steps (phase 9, D-16): one soft sine that rises an octave
   * from 262 to 523 Hz and stops with the pop of the eject, 0.5 s later. The attack is a
   * straight line in dB up from 68 dB below the peak: with 0.12 s the tone is 11 dB down after
   * 0.1 s, with the 0.25 s of the first version it was 41 dB down and not heard (09-20).
   */
  saucerWarn: {
    peak: 0.25,
    layers: [
      {
        source: "osc",
        wave: "sine",
        f0: 262,
        f1: 523,
        sweep: 0.5,
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.12, hold: 0.33, decay: 0.05 },
      },
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * The saucer sends its ball off (phase 9, D-17): a pop, a sine from 180 to 360 Hz over 50 ms
   * with a puff of noise. The band-pass leaves about a third of the noise (computed), so it is as
   * strong as the sine and still only colors it.
   */
  saucerEject: {
    peak: 0.55,
    layers: [
      {
        source: "osc",
        wave: "sine",
        f0: 180,
        f1: 360,
        sweep: 0.05,
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.002, hold: 0.01, decay: 0.108 },
      },
      {
        source: "noise",
        f0: 0,
        f1: 0,
        sweep: 0,
        filter: { type: "bandpass", f0: 900, q: 1.2 },
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.001, hold: 0, decay: 0.049 },
      },
    ],
    maxSemitones: 0,
    jitterCents: 20,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * A catch starts a mission (phase 10, 10-UI-SPEC): a relay closes and a lamp comes on. Two
   * triangle notes, 392 then 587 Hz, over a soft sine from 98 to 196 Hz. The first note waits
   * 0.08 s, so that the clonk of the catch on the same step stays clear, and all is over before
   * the saucer warns of its eject.
   */
  missionStart: {
    peak: 0.35,
    layers: [
      {
        source: "osc",
        wave: "sine",
        f0: 98,
        f1: 196,
        sweep: 0.52,
        gainDb: -12,
        offset: 0,
        envelope: START_SWELL_ENV,
      },
      note("triangle", 392, 0.08, START_NOTE_ENV),
      note("triangle", 587, 0.22, START_RING_ENV),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * One of the last 5 seconds of a mission (phase 10, D-12): a dry triangle knock at 523 Hz.
   * More than an octave below the spinner's tick, so a turning plate does not hide it. Quiet,
   * because it asks for a shot and is none.
   */
  missionTick: {
    peak: 0.35,
    layers: [note("triangle", 523, 0, CLOCK_TICK_ENV)],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * A mission is completed (phase 10, D-22): a rising fanfare in the brass of the high score,
   * 392, 523, 659 and 784 Hz, the last note ringing over a soft one an octave lower. It is a
   * fourth lower than the high score's, one note longer, and quicker.
   */
  missionDone: {
    peak: 0.5,
    layers: [
      brassNote(392, 0, MISSION_NOTE_ENV),
      brassNote(523, 0.11, MISSION_NOTE_ENV),
      brassNote(659, 0.22, MISSION_NOTE_ENV),
      brassNote(784, 0.33, MISSION_RING_ENV, -4),
      brassNote(392, 0.33, MISSION_RING_ENV, -12),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },

  /**
   * A mission is completed and the rank goes up (phase 10, D-22): the same four notes as a run
   * up to 1047 Hz, which rings the longest of all cues over a soft 523 Hz. So a promotion is
   * heard as the same payoff that goes one step further.
   */
  rankUp: {
    peak: 0.5,
    layers: [
      brassNote(392, 0, MISSION_NOTE_ENV),
      brassNote(523, 0.11, MISSION_NOTE_ENV),
      brassNote(659, 0.22, MISSION_NOTE_ENV),
      brassNote(784, 0.33, MISSION_NOTE_ENV),
      brassNote(1047, 0.48, RANK_RING_ENV, -3),
      brassNote(523, 0.48, RANK_RING_ENV, -8),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },

  /**
   * The time of a mission is out (phase 10, D-23): two low triangle notes that fall, 196 then
   * 147 Hz, as quiet as a tick. The ball is still in play, so this is a shrug and no loss.
   */
  missionFail: {
    peak: 0.35,
    layers: [note("triangle", 196, 0, FAIL_NOTE_ENV), note("triangle", 147, 0.16, FAIL_END_ENV)],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * The lock lights (phase 11, LOCK-01): the four notes of a cleared bank, whose place it takes,
   * and two soft sines that stay open, 294 and 587 Hz. The saucer waits.
   */
  lockLit: {
    peak: 0.5,
    layers: [
      bankNote(440, 0, BANK_NOTE_ENV),
      bankNote(587, 1, BANK_NOTE_ENV),
      bankNote(784, 2, BANK_NOTE_ENV),
      bankNote(1175, 3, BANK_RING_ENV),
      note("sine", 294, 0.3, { attack: 0.12, hold: 0.25, decay: 0.4 }, -7),
      note("sine", 587, 0.5, { attack: 0.12, hold: 0.15, decay: 0.4 }, -9),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },

  /**
   * A catch locks its ball (phase 11, D-08): two triangle notes that settle, 294 then 220 Hz,
   * over a soft 110 Hz. It sounds with the clonk of the catch, so the first note waits 0.08 s.
   */
  ballLocked: {
    peak: 0.28,
    layers: [
      note("sine", 110, 0, { attack: 0.02, hold: 0.35, decay: 0.4 }, -8),
      note("triangle", 294, 0.08, { attack: 0.004, hold: 0.04, decay: 0.12 }),
      note("triangle", 220, 0.22, { attack: 0.004, hold: 0.12, decay: 0.4 }),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * Double Dawn begins (phase 11, D-11): two suns rise, and nothing alarms. Two swells of
   * sawtooths whose low-pass opens from 300 to 2400 Hz, 196 and 294 Hz, then from 0.4 s on 294,
   * 392 and 587 Hz, when the second sun of the lamps comes up.
   */
  doubleDawn: {
    peak: 0.5,
    layers: [
      dawnWave(196, 0, DAWN_FIRST_ENV, -8),
      dawnWave(294, 0, DAWN_FIRST_ENV, -10),
      dawnWave(294, 0.4, DAWN_SECOND_ENV, -8),
      dawnWave(392, 0.4, DAWN_SECOND_ENV, -8),
      dawnWave(587, 0.4, DAWN_SECOND_ENV, -10),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },

  /**
   * A jackpot (phase 11, D-18): the brass of the fanfares, quick, 523, 659 and 784 Hz, then
   * 1047 Hz ringing over 523 Hz with a bell above. The strength says which jackpot of its Double
   * Dawn it is: each one is a semitone higher, up to five, and none is louder. In First Light it
   * says which shot paid: 0, 2, 4 or 5 semitones (phase 12, D-24).
   */
  jackpot: {
    peak: 0.6,
    layers: [
      brassNote(523, 0, JACKPOT_NOTE_ENV),
      brassNote(659, 0.08, JACKPOT_NOTE_ENV),
      brassNote(784, 0.16, JACKPOT_NOTE_ENV),
      brassNote(1047, 0.24, JACKPOT_RING_ENV, -3),
      brassNote(523, 0.24, JACKPOT_LOW_ENV, -10),
      note("sine", 2093, 0.24, JACKPOT_BELL_ENV, -10),
    ],
    maxSemitones: 5,
    jitterCents: 0,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },

  /**
   * The jackpot that promotes, the first one of a game (phase 11, D-21): the same four notes as a
   * run up to 1319 Hz, which rings over 659 Hz. As with a mission, a promotion is the same payoff
   * that goes one step further.
   */
  jackpotUp: {
    peak: 0.48,
    layers: [
      brassNote(523, 0, JACKPOT_NOTE_ENV),
      brassNote(659, 0.08, JACKPOT_NOTE_ENV),
      brassNote(784, 0.16, JACKPOT_NOTE_ENV),
      brassNote(1047, 0.24, JACKPOT_STEP_ENV),
      brassNote(1319, 0.48, JACKPOT_UP_RING_ENV, -3),
      brassNote(659, 0.48, JACKPOT_LOW_ENV, -9),
      note("sine", 2637, 0.48, JACKPOT_BELL_ENV, -12),
    ],
    maxSemitones: 5,
    jitterCents: 0,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },

  /**
   * An orbit lights the jackpot again (phase 11, D-18): two triangle notes a fifth apart, 784 and
   * 1175 Hz, over a soft 392 Hz. It takes the place of the orbit's hum.
   */
  jackpotLit: {
    peak: 0.34,
    layers: [
      note("sine", 392, 0, { attack: 0.02, hold: 0.15, decay: 0.3 }, -10),
      note("triangle", 784, 0, { attack: 0.004, hold: 0.03, decay: 0.12 }),
      note("triangle", 1175, 0.1, { attack: 0.004, hold: 0.06, decay: 0.34 }),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * One of two balls is lost (phase 11, D-22): two soft sines that sink, 392 then 294 Hz. It
   * costs nothing, so it has neither the growl nor the thud of the drain.
   */
  multiballEnd: {
    peak: 0.3,
    layers: [
      note("sine", 392, 0, { attack: 0.02, hold: 0.08, decay: 0.25 }),
      note("sine", 294, 0.2, { attack: 0.02, hold: 0.12, decay: 0.4 }),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  },

  /**
   * Two balls hit each other (phase 11, D-30): steel on steel, a dry click of 31 ms, a sine from
   * 2100 to 1700 Hz with a shorter one at 3400 Hz. Harder hits are louder, and each one is a
   * little different.
   */
  ballClack: {
    peak: 0.35,
    layers: [
      {
        source: "osc",
        wave: "sine",
        f0: 2100,
        f1: 1700,
        sweep: 0.03,
        gainDb: 0,
        offset: 0,
        envelope: { attack: 0.001, hold: 0, decay: 0.03 },
      },
      note("sine", 3400, 0, { attack: 0.001, hold: 0, decay: 0.015 }, -8),
    ],
    maxSemitones: 0,
    jitterCents: 20,
    cap: 2,
    priority: "low",
    levelFromStrength: true,
  },

  /**
   * First Light begins (phase 12, D-24): the dark station wakes up. A hum of 98 and 196 Hz opens,
   * four notes, 392, 523, 659 and 784 Hz, come on one after the other and stay, as the lamps do,
   * and at 0.867 s, when the rays light, a wide chord on 523 Hz with a bell over it. Its two lower
   * notes come 1.65 ms later, which nobody hears: together the peaks of the three waves fell on each
   * other at 44.1 kHz, and the chord was louder there than at 48 kHz.
   */
  firstLight: {
    peak: 0.5,
    layers: [
      dawnWave(98, 0, RELAY_HUM_ENV, -10),
      dawnWave(196, 0, RELAY_HUM_ENV, -12),
      relayNote(392, 0, 0.8),
      relayNote(523, 0.2, 0.6),
      relayNote(659, 0.4, 0.4),
      relayNote(784, 0.6, 0.2),
      brassNote(523, 0.86865, RELAY_CHORD_ENV, -7),
      brassNote(784, 0.86865, RELAY_CHORD_ENV, -9),
      brassNote(1047, 0.867, RELAY_CHORD_ENV, -9),
      note("sine", 2093, 0.867, RELAY_BELL_ENV, -12),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },

  /**
   * First Light is over (phase 12, D-24): four bells sink with the lamps, 1568, 1319, 1047 and
   * 784 Hz, under a swell of 196 and 294 Hz that closes. Nothing is lost, so nothing growls.
   */
  firstLightEnd: {
    peak: 0.45,
    layers: [
      dawnWave(196, 0, RELAY_OUT_ENV, -10, "shut"),
      dawnWave(294, 0, RELAY_OUT_ENV, -12, "shut"),
      note("sine", 1568, 0, CHIME_ENV, -5),
      note("sine", 1319, 0.16, CHIME_ENV, -5),
      note("sine", 1047, 0.32, CHIME_ENV, -5),
      note("sine", 784, 0.48, RELAY_LAST_ENV, -5),
    ],
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    priority: "high",
    levelFromStrength: false,
  },
});
