import { describe, it, expect } from "vitest";

import {
  CUE_KINDS,
  CueQueue,
  FANFARE_QUIET_STEPS,
  LIT_SPIN_CUE_ID,
  type CueKind,
} from "../app/cue-queue";
import { MISSION_START_HOLD_STEPS, SAUCER_WARN_STEPS } from "../game/tuning";
import { FIXED_DT } from "../physics/constants";
import { TABLE_SPEC } from "../table/spec";
import { AudioEngine } from "./audio-engine";
import { ENV_FLOOR, envelopePoints, envelopeValueAt } from "./envelope";
import { semitoneRatio } from "./mapping";
import { RECIPES, type LayerSpec } from "./recipes";
import {
  FakeAudioContext,
  FakeBiquad,
  FakeGain,
  FakeOscillator,
  reaches,
  type FakeNode,
} from "./test/fake-audio-context";
import { MAX_VOICES } from "./voice-pool";

/** The element id each cue kind carries in play. */
const ELEMENT_ID: Readonly<Record<CueKind, number>> = {
  bumper: 200,
  slingshot: 300,
  rollover: 400,
  lane: 500,
  bank: -1,
  flipperUp: 0,
  flipperDown: 0,
  launch: -1,
  drain: 600,
  tilt: -1,
  warning: -1,
  start: -1,
  gameOver: -1,
  nudge: 0,
  skillShot: 401,
  ballSave: -1,
  highScore: -1,
  bonusTick: -1,
  spin: 730,
  orbit: 740,
  target: 720,
  sweep: -1,
  bankClear: -1,
  bankReset: -1,
  ballLost: -1,
  saucerCatch: -1,
  saucerWarn: -1,
  saucerEject: -1,
  missionStart: -1,
  missionTick: -1,
  missionDone: -1,
  rankUp: -1,
  missionFail: -1,
  lockLit: -1,
  ballLocked: -1,
  doubleDawn: -1,
  jackpot: -1,
  jackpotUp: -1,
  jackpotLit: -1,
  multiballEnd: -1,
  ballClack: -1,
  firstLight: -1,
  firstLightEnd: -1,
};

interface Voiced {
  readonly fake: FakeAudioContext;
  readonly chain: readonly FakeNode[];
  readonly voice: readonly FakeNode[];
  readonly started: number;
}

/** One cue through a fresh unlocked engine over a fresh fake context. */
function voice(
  kind: CueKind,
  strength: number,
  elementId: number = ELEMENT_ID[kind],
  rng: () => number = () => 0.5,
): Voiced {
  const fake = new FakeAudioContext();
  const engine = new AudioEngine(() => fake, rng);
  engine.unlock();
  const chain = fake.nodes.slice();
  const q = new CueQueue();
  q.push(kind, elementId, strength);
  const started = engine.flush(q);
  return { fake, chain, voice: fake.nodes.slice(chain.length), started };
}

function oscillators(v: Voiced): FakeOscillator[] {
  return v.voice.filter((n): n is FakeOscillator => n instanceof FakeOscillator);
}

function firstFreq(o: FakeOscillator | undefined): number {
  const e = o?.frequency.events.find((x) => x.type === "set");
  if (!e) throw new Error("oscillator has no start frequency");
  return e.value;
}

/** Latest stop time over the voice's sources. */
function voiceEnd(v: Voiced): number {
  let end = -Infinity;
  for (const s of v.fake.sources()) end = Math.max(end, s.stopTime ?? -Infinity);
  return end;
}

describe("every cue kind builds a complete voice (AUD-01, Pattern 6)", () => {
  for (const kind of CUE_KINDS) {
    it(`${kind}: starts, stops, reaches the destination through master, cleans up`, () => {
      const v = voice(kind, 0.7);
      const master = v.chain.find((n) => n.kind === "gain");
      const comp = v.chain.find((n) => n.kind === "compressor");
      if (!master || !comp) throw new Error("master chain missing");
      expect(v.started).toBe(1);
      const sources = v.fake.sources();
      expect(sources.length).toBeGreaterThanOrEqual(1);
      for (const s of sources) {
        expect(s.startTime).not.toBeNull();
        expect(s.stopTime ?? -Infinity).toBeGreaterThan(s.startTime ?? Infinity);
        expect(reaches(s, master)).toBe(true);
        expect(v.fake.reachesDestination(s)).toBe(true);
      }
      v.fake.fireAllEnded();
      for (const n of v.voice) expect(n.disconnected).toBe(true);
      expect(master.disconnected).toBe(false);
      expect(comp.disconnected).toBe(false);
    });
  }
});

describe("recipes are distinct data over exactly the cue kinds (AUD-01, D-03)", () => {
  it("has one recipe per cue kind and no wall or chute recipe", () => {
    expect(new Set(Object.keys(RECIPES))).toEqual(new Set(CUE_KINDS));
    expect(Object.keys(RECIPES)).not.toContain("wall");
    expect(Object.keys(RECIPES)).not.toContain("chute");
  });

  it("the oscillator/noise/filter signatures of all kinds are pairwise distinct", () => {
    const signatures = CUE_KINDS.map((k) =>
      JSON.stringify(
        RECIPES[k].layers.map((l) => [
          l.source,
          l.wave ?? "",
          Math.round(l.f0),
          Math.round(l.f1),
          l.filter?.type ?? "",
        ]),
      ),
    );
    expect(new Set(signatures).size).toBe(CUE_KINDS.length);
  });

  it("tilt is two beating squares at 110 and 116.5 Hz held at least 0.4 s", () => {
    const layers = RECIPES.tilt.layers;
    expect(layers.length).toBe(2);
    expect(layers.map((l) => l.wave)).toEqual(["square", "square"]);
    expect(layers.map((l) => l.f0)).toEqual([110, 116.5]);
    for (const l of layers) expect(l.envelope.hold).toBeGreaterThanOrEqual(0.4);
  });

  it("bank and start rise and gameOver falls over three layers at increasing offsets", () => {
    for (const [kind, rising] of [
      ["bank", true],
      ["start", true],
      ["gameOver", false],
    ] as const) {
      const layers = RECIPES[kind].layers;
      expect(layers.length).toBe(3);
      for (let i = 1; i < 3; i++) {
        const prev = layers[i - 1];
        const cur = layers[i];
        if (!prev || !cur) throw new Error("missing layer");
        expect(cur.offset).toBeGreaterThan(prev.offset);
        if (rising) expect(cur.f0).toBeGreaterThan(prev.f0);
        else expect(cur.f0).toBeLessThan(prev.f0);
      }
    }
  });

  it("warning is two beeps 0.15 s apart", () => {
    const layers = RECIPES.warning.layers;
    expect(layers.length).toBe(2);
    expect((layers[1]?.offset ?? 0) - (layers[0]?.offset ?? 0)).toBeCloseTo(0.15, 12);
  });
});

describe("every cue kind has a rank for a full voice pool (phase 9, D-25; 10 D-22; 11 D-37)", () => {
  /** The two lists by name, so a changed rank is a visible change. */
  const HIGH: readonly CueKind[] = [
    "tilt",
    "drain",
    "gameOver",
    "highScore",
    "skillShot",
    "bankClear",
    "missionDone",
    "rankUp",
    "lockLit",
    "doubleDawn",
    "jackpot",
    "jackpotUp",
    "firstLight",
    "firstLightEnd",
  ];
  const LOW: readonly CueKind[] = ["bumper", "slingshot", "spin", "ballClack"];

  it("the high and low ranks are exactly the lists above, and everything else is middle", () => {
    const ranks = Object.fromEntries(CUE_KINDS.map((k) => [k, RECIPES[k].priority]));
    const expected = Object.fromEntries(
      CUE_KINDS.map((k) => [k, HIGH.includes(k) ? "high" : LOW.includes(k) ? "low" : "middle"]),
    );
    expect(ranks).toEqual(expected);
  });

  it("all high sounds together never fill the pool, so none of them can push another out (09-15)", () => {
    const caps = CUE_KINDS.filter((k) => RECIPES[k].priority === "high").map((k) => RECIPES[k].cap);
    expect(caps.reduce((sum, cap) => sum + cap, 0)).toBeLessThan(MAX_VOICES);
  });

  it("12-UI-SPEC acceptance 26: 43 kinds and 43 recipes, no two alike, and the high ones take 14 of 16 voices", () => {
    expect(CUE_KINDS).toHaveLength(43);
    expect(Object.keys(RECIPES).sort()).toEqual([...CUE_KINDS].sort());
    const voices = CUE_KINDS.map((k) =>
      JSON.stringify(RECIPES[k].layers.map((l) => [l.source, l.wave, l.f0, l.f1, l.filter])),
    );
    expect(new Set(voices).size).toBe(43);
    const caps = HIGH.map((k) => RECIPES[k].cap);
    expect(caps.reduce((sum, cap) => sum + cap, 0)).toBe(14);
    expect(MAX_VOICES).toBe(16);
  });

  /** Length and FNV-1a hash of the first `count` recipes as text. */
  const taken = (count: number): [number, string] => {
    const text = JSON.stringify(CUE_KINDS.slice(0, count).map((k) => [k, RECIPES[k]]));
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
    }
    return [text.length, hash.toString(16)];
  };

  it("the 33 recipes of before Phase 11 have not changed by a number", () => {
    // Taken on 679a45f.
    expect(taken(33)).toEqual([16815, "920a0594"]);
  });

  it("the 41 recipes of before First Light have not changed by a number (12-10, 12 D-24)", () => {
    // Taken on f6b0318, before the two sounds of First Light.
    expect(taken(41)).toEqual([23508, "c697129c"]);
  });
});

describe("strength and element shape the voice", () => {
  it("launch at strength 1 ends later and sweeps its filter higher than at strength 0", () => {
    const hard = voice("launch", 1);
    const soft = voice("launch", 0);
    expect(voiceEnd(hard)).toBeGreaterThan(voiceEnd(soft));
    const sweepTop = (v: Voiced): number => {
      let top = 0;
      for (const n of v.voice) {
        if (!(n instanceof FakeBiquad)) continue;
        for (const e of n.frequency.events) if (e.type === "exp") top = Math.max(top, e.value);
      }
      return top;
    };
    expect(sweepTop(hard)).toBeGreaterThan(sweepTop(soft));
  });

  for (const kind of ["tilt", "warning", "start", "gameOver"] as const) {
    it(`${kind} ignores strength (identical logs at 0.2 and 0.9)`, () => {
      expect(voice(kind, 0.2).fake.log()).toEqual(voice(kind, 0.9).fake.log());
    });
  }

  it("bumpers 200, 201 and 202 start at different oscillator frequencies", () => {
    const freqs = [200, 201, 202].map((id) => firstFreq(oscillators(voice("bumper", 0.7, id))[0]));
    expect(new Set(freqs).size).toBe(3);
    expect((freqs[1] ?? 0) / (freqs[0] ?? 1)).toBeCloseTo(semitoneRatio(2), 9);
    expect((freqs[2] ?? 0) / (freqs[0] ?? 1)).toBeCloseTo(semitoneRatio(-3), 9);
  });

  it("flipperUp for id 0 and id 1 differ by one semitone", () => {
    const left = firstFreq(oscillators(voice("flipperUp", 0.7, 0))[0]);
    const right = firstFreq(oscillators(voice("flipperUp", 0.7, 1))[0]);
    expect(right / left).toBeCloseTo(semitoneRatio(1), 9);
  });
});

describe('the spinner\'s tick (09 D-25, 09-UI-SPEC "Sound Contract")', () => {
  it("falls from 1180 to 1040 Hz in 25 ms, with a click of 6 ms in front", () => {
    const [tone, click] = RECIPES.spin.layers;
    expect([tone?.wave, tone?.f0, tone?.f1]).toEqual(["triangle", 1180, 1040]);
    expect([click?.source, click?.filter?.type, click?.gainDb]).toEqual(["noise", "highpass", -8]);
    const length = (e = tone?.envelope): number => (e ? e.attack + e.hold + e.decay : NaN);
    expect(length()).toBeCloseTo(0.025, 12);
    expect(length(click?.envelope)).toBeCloseTo(0.006, 12);
  });

  it("rises 7 semitones from the slowest to the fastest turn, and gets louder", () => {
    const pitch = (strength: number): number => firstFreq(oscillators(voice("spin", strength))[0]);
    expect(pitch(1) / pitch(0)).toBeCloseTo(semitoneRatio(7), 9);
    expect(RECIPES.spin.levelFromStrength).toBe(true);
    expect([RECIPES.spin.peak, RECIPES.spin.cap, RECIPES.spin.jitterCents]).toEqual([0.4, 2, 20]);
  });

  it("is 5 semitones higher when the spinner is lit", () => {
    const pitch = (id: number): number => firstFreq(oscillators(voice("spin", 0.5, id))[0]);
    expect(pitch(LIT_SPIN_CUE_ID) / pitch(730)).toBeCloseTo(semitoneRatio(5), 9);
  });
});

describe('the hum of a paid orbit (09-10, 09-UI-SPEC "Sound Contract")', () => {
  const { layers, ...hum } = RECIPES.orbit;

  it("is two sawtooths 1% apart that rise from 220 to 330 Hz while their low-pass opens from 400 to 2600 Hz", () => {
    expect(layers.map((l) => [l.source, l.wave])).toEqual([
      ["osc", "sawtooth"],
      ["osc", "sawtooth"],
    ]);
    const [low, high] = layers;
    if (!low || !high) throw new Error("a layer is missing");
    expect([low.f0, low.f1]).toEqual([220, 330]);
    expect(high.f0 / low.f0).toBeCloseTo(1.01, 12);
    expect(high.f1 / low.f1).toBeCloseTo(1.01, 12);
    for (const { filter } of layers) {
      expect([filter?.type, filter?.f0, filter?.f1]).toEqual(["lowpass", 400, 2600]);
    }
  });

  it("lasts 0.45 s, at the level of an award, one at a time", () => {
    for (const { envelope: e } of layers) expect(e.attack + e.hold + e.decay).toBeCloseTo(0.45, 12);
    expect(hum).toEqual({
      peak: 0.45,
      maxSemitones: 0,
      jitterCents: 0,
      cap: 1,
      priority: "middle",
      levelFromStrength: false,
    });
  });

  it("wakes up: the two waves start half a period apart, and meet only after 0.2 s", () => {
    const [low, high] = layers;
    if (!low || !high) throw new Error("a layer is missing");
    expect(low.offset).toBe(0);
    // Whole periods the second wave lags behind the first, at time t (s) of an exponential sweep.
    const periods = (l: typeof low, t: number): number => {
      const at = Math.max(0, t - l.offset);
      const k = Math.log(l.f1 / l.f0) / l.sweep;
      return (l.f0 * (Math.exp(k * at) - 1)) / k;
    };
    const lag = (t: number): number => periods(low, t) - periods(high, t);
    expect(lag(0.01)).toBeCloseTo(0.5, 1);
    for (let t = 0.02; t < 0.25; t += 0.01) expect(lag(t)).toBeLessThan(lag(t - 0.01));
    expect(lag(0.2)).toBeGreaterThan(0);
    expect(Math.abs(lag(0.25))).toBeLessThan(0.05);
  });
});

describe('the clack of a dropped target (09-14, 09-UI-SPEC "Sound Contract")', () => {
  const { layers, ...clack } = RECIPES.target;

  it("is noise through a 1300 Hz band-pass for 50 ms over a sine that falls from 240 to 120 Hz", () => {
    const [click, body] = layers;
    expect(layers).toHaveLength(2);
    expect([click?.source, click?.filter]).toEqual([
      "noise",
      { type: "bandpass", f0: 1300, q: 2.5 },
    ]);
    expect([body?.source, body?.wave, body?.f0, body?.f1]).toEqual(["osc", "sine", 240, 120]);
    const length = (e = click?.envelope): number => (e ? e.attack + e.hold + e.decay : NaN);
    expect(length()).toBeCloseTo(0.05, 12);
    expect(length(body?.envelope)).toBeCloseTo(0.1, 12);
  });

  it("follows the strength of the hit, at the level of a hit, three at a time", () => {
    expect(clack).toEqual({
      peak: 0.6,
      maxSemitones: 0,
      jitterCents: 20,
      cap: 3,
      priority: "middle",
      levelFromStrength: true,
      idSemitones: { 720: 0, 721: 2, 722: 4 },
    });
  });

  it("gets 0, 2 and 4 semitones higher from the top target to the bottom one", () => {
    const pitch = (id: number): number => firstFreq(oscillators(voice("target", 0.7, id))[0]);
    expect(pitch(720)).toBeCloseTo(240, 9);
    expect(pitch(721) / pitch(720)).toBeCloseTo(semitoneRatio(2), 9);
    expect(pitch(722) / pitch(720)).toBeCloseTo(semitoneRatio(4), 9);
  });
});

describe('the sounds of the bank (09-15, 09-UI-SPEC "Sound Contract")', () => {
  /** When a layer ends (s after the cue). */
  const endOf = ({ offset, envelope: e }: LayerSpec): number =>
    offset + e.attack + e.hold + e.decay;
  const lengthOf = (kind: CueKind): number => Math.max(...RECIPES[kind].layers.map(endOf));
  /** Everything of a recipe but its layers. */
  const rest = (kind: CueKind) => ({ ...RECIPES[kind], layers: undefined });

  it("a cleared bank is four rising square notes 70 ms apart, the last one ringing up to 0.6 s", () => {
    const { layers } = RECIPES.bankClear;
    expect(layers.map((l) => l.f0)).toEqual([440, 587, 784, 1175]);
    layers.forEach((l, i) => {
      expect([l.source, l.wave, l.f1, l.sweep, l.gainDb]).toEqual(["osc", "square", l.f0, 0, -3]);
      expect(l.filter).toEqual({ type: "lowpass", f0: 1600, q: 0.7 });
      expect(l.offset).toBeCloseTo(0.07 * i, 12);
    });
    const last = layers[3];
    if (!last) throw new Error("the last note is missing");
    expect(endOf(last)).toBeCloseTo(0.6, 12);
    for (const l of layers.slice(0, 3)) expect(endOf(l)).toBeLessThan(endOf(last) - 0.2);
    expect(rest("bankClear")).toEqual({
      peak: 0.5,
      layers: undefined,
      maxSemitones: 0,
      jitterCents: 0,
      cap: 1,
      priority: "high",
      levelFromStrength: false,
    });
  });

  it("a sweep is the opening of that fanfare: its first two notes in the same voice, 0.25 s", () => {
    const { layers } = RECIPES.sweep;
    const voiceOf = (l: LayerSpec) => ({ ...l, envelope: undefined });
    expect(layers.map(voiceOf)).toEqual(RECIPES.bankClear.layers.slice(0, 2).map(voiceOf));
    expect(lengthOf("sweep")).toBeCloseTo(0.25, 12);
    expect(rest("sweep")).toEqual({
      peak: 0.45,
      layers: undefined,
      maxSemitones: 0,
      jitterCents: 0,
      cap: 1,
      priority: "middle",
      levelFromStrength: false,
    });
  });

  it("a rising bank is three dull clicks 30 ms apart over a sine from 90 to 160 Hz, quiet and 0.15 s long", () => {
    const { layers } = RECIPES.bankReset;
    const clicks = layers.filter((l) => l.source === "noise");
    expect(clicks.map((l) => l.offset)).toEqual([0, 0.03, 0.06]);
    for (const l of clicks) expect(l.filter).toEqual({ type: "lowpass", f0: 700, q: 0.7 });
    const [sine, ...more] = layers.filter((l) => l.source === "osc");
    expect(more).toEqual([]);
    expect([sine?.wave, sine?.f0, sine?.f1, sine?.sweep]).toEqual(["sine", 90, 160, 0.15]);
    expect(lengthOf("bankReset")).toBeCloseTo(0.15, 12);
    expect(rest("bankReset")).toEqual({
      peak: 0.35,
      layers: undefined,
      maxSemitones: 0,
      jitterCents: 0,
      cap: 1,
      priority: "middle",
      levelFromStrength: false,
    });
  });
});

describe('the sound of a ball given up (09-15, D-33, 09-UI-SPEC "Sound Contract")', () => {
  const { layers, ...lost } = RECIPES.ballLost;

  it("is one sine that falls from 330 to 220 Hz in 0.3 s, with a soft start", () => {
    const [tone, ...more] = layers;
    expect(more).toEqual([]);
    expect([tone?.source, tone?.wave, tone?.f0, tone?.f1]).toEqual(["osc", "sine", 330, 220]);
    const e = tone?.envelope ?? { attack: NaN, hold: NaN, decay: NaN };
    expect(e.attack + e.hold + e.decay).toBeCloseTo(0.3, 12);
    expect(tone?.sweep).toBeCloseTo(0.3, 12);
    expect(e.attack).toBeGreaterThanOrEqual(0.02);
  });

  it("is quieter than the drain and every other award or loss, one at a time", () => {
    expect(lost).toEqual({
      peak: 0.2,
      maxSemitones: 0,
      jitterCents: 0,
      cap: 1,
      priority: "middle",
      levelFromStrength: false,
    });
    for (const k of CUE_KINDS) {
      if (k !== "ballLost") expect(RECIPES[k].peak, k).toBeGreaterThan(lost.peak);
    }
  });
});

describe('the three sounds of the saucer (09-19, SCOOP-01, 09-UI-SPEC "Sound Contract")', () => {
  const lengthOf = ({ envelope: e }: LayerSpec): number => e.attack + e.hold + e.decay;
  /** Everything of a recipe but its layers. */
  const rest = (kind: CueKind) => ({ ...RECIPES[kind], layers: undefined });
  const common = {
    layers: undefined,
    maxSemitones: 0,
    cap: 1,
    priority: "middle",
    levelFromStrength: false,
  };

  it("a catch is a hollow clonk of two sines, 392 to 262 Hz and 587 Hz at -8 dB, without noise", () => {
    const [body, over, ...more] = RECIPES.saucerCatch.layers;
    expect(more).toEqual([]);
    expect([body?.source, body?.wave, body?.f0, body?.f1]).toEqual(["osc", "sine", 392, 262]);
    expect([over?.source, over?.wave, over?.f0, over?.f1, over?.gainDb]).toEqual([
      "osc",
      "sine",
      587,
      587,
      -8,
    ]);
    if (!body) throw new Error("no body");
    expect(lengthOf(body)).toBeCloseTo(0.25, 12);
    // Heard about once per ball, so each one is a little different.
    expect(rest("saucerCatch")).toEqual({ ...common, peak: 0.5, jitterCents: 20 });
  });

  it("the warning is one soft sine that rises from 262 to 523 Hz and ends with the eject", () => {
    const [tone, ...more] = RECIPES.saucerWarn.layers;
    expect(more).toEqual([]);
    if (!tone) throw new Error("no tone");
    expect([tone.source, tone.wave, tone.f0, tone.f1]).toEqual(["osc", "sine", 262, 523]);
    expect(tone.offset + lengthOf(tone)).toBeCloseTo(SAUCER_WARN_STEPS * FIXED_DT, 12);
    expect(tone.sweep).toBeCloseTo(0.5, 12);
    expect(rest("saucerWarn")).toEqual({ ...common, peak: 0.25, jitterCents: 0 });
  });

  it("the warning is heard from 0.1 s on, at most 12 dB below its peak until it ends, and starts without a click (D-16)", () => {
    const { peak, layers } = RECIPES.saucerWarn;
    const [tone] = layers;
    if (!tone) throw new Error("no tone");
    // The level the engine puts on the gain node: the attack is a straight line in dB, up from
    // a floor 68 dB down. That is why an attack of 0.25 s was silent for its first half.
    const points = envelopePoints(0, tone.envelope, peak);
    const down = (t: number): number => 20 * Math.log10(envelopeValueAt(points, t) / peak);
    const fall = lengthOf(tone) - tone.envelope.decay;
    for (let ms = 100; ms <= Math.round(fall * 1000); ms += 5) {
      expect(down(ms / 1000), `${ms} ms`).toBeGreaterThanOrEqual(-12);
      expect(down(ms / 1000), `${ms} ms`).toBeLessThanOrEqual(1e-9);
    }
    expect(fall).toBeCloseTo(0.45, 12);
    // No click: it comes out of the floor and is still 60 dB down after 10 ms.
    expect(envelopeValueAt(points, 0)).toBe(ENV_FLOOR);
    expect(down(0.01)).toBeLessThan(-60);
  });

  it("the eject is a pop: a sine from 180 to 360 Hz over 50 ms, with noise at 900 Hz, 0.12 s", () => {
    const [body, puff, ...more] = RECIPES.saucerEject.layers;
    expect(more).toEqual([]);
    if (!body || !puff) throw new Error("a layer is missing");
    expect([body.source, body.wave, body.f0, body.f1, body.sweep]).toEqual([
      "osc",
      "sine",
      180,
      360,
      0.05,
    ]);
    expect([puff.source, puff.filter?.type, puff.filter?.f0]).toEqual(["noise", "bandpass", 900]);
    expect(Math.max(lengthOf(body), lengthOf(puff))).toBeCloseTo(0.12, 12);
    expect(rest("saucerEject")).toEqual({ ...common, peak: 0.55, jitterCents: 20 });
  });
});

describe('the sounds of the missions (10-07, 10 D-12, D-22, D-23, 10-UI-SPEC "Sound Contract")', () => {
  /** A tone as the contract writes it: Hz, Hz, start, level in dB, attack, hold, decay. */
  const tone = ({ f0, f1, offset, gainDb, envelope: e }: LayerSpec): number[] => [
    f0,
    f1,
    offset,
    gainDb,
    e.attack,
    e.hold,
    e.decay,
  ];
  const waves = (kind: CueKind): string[] =>
    RECIPES[kind].layers.map((l) => `${l.source} ${l.wave}`);
  const lengthOf = (kind: CueKind): number =>
    Math.max(
      ...RECIPES[kind].layers.map(
        ({ offset, envelope: e }) => offset + e.attack + e.hold + e.decay,
      ),
    );
  /** Everything of a recipe but its layers. No sound of a mission varies in pitch or level. */
  const rest = (kind: CueKind) => ({ ...RECIPES[kind], layers: undefined });
  const common = {
    layers: undefined,
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    levelFromStrength: false,
  };

  it("a start is two triangle notes, the second one ringing, over a soft sine that rises an octave", () => {
    expect(waves("missionStart")).toEqual(["osc sine", "osc triangle", "osc triangle"]);
    expect(RECIPES.missionStart.layers.map(tone)).toEqual([
      [98, 196, 0, -12, 0.02, 0.2, 0.3],
      [392, 392, 0.08, 0, 0.004, 0.03, 0.12],
      [587, 587, 0.22, 0, 0.004, 0.08, 0.36],
    ]);
    expect(rest("missionStart")).toEqual({ ...common, peak: 0.35, priority: "middle" });
  });

  it("a start is over a third of a second before the warning of the saucer", () => {
    const warnAt = (MISSION_START_HOLD_STEPS - SAUCER_WARN_STEPS) * FIXED_DT;
    expect(lengthOf("missionStart")).toBeCloseTo(0.66, 2);
    expect(warnAt - lengthOf("missionStart")).toBeGreaterThan(0.33);
  });

  it("a tick is one dry triangle note of 0.08 s, more than an octave below the spinner's", () => {
    expect(waves("missionTick")).toEqual(["osc triangle"]);
    expect(RECIPES.missionTick.layers.map(tone)).toEqual([[523, 523, 0, 0, 0.001, 0.02, 0.06]]);
    const slowest = Math.min(RECIPES.spin.layers[0]?.f0 ?? NaN, RECIPES.spin.layers[0]?.f1 ?? NaN);
    // The spinner's pitch may be lower by its random detune.
    expect(slowest / semitoneRatio(0.2) / 523).toBeGreaterThan(1.9);
    expect(lengthOf("missionTick")).toBeCloseTo(0.08, 2);
    expect(rest("missionTick")).toEqual({ ...common, peak: 0.35, priority: "middle" });
  });

  it("a completion is four rising notes in the brass of the high score, 0.11 s apart, the last one ringing up to 1.0 s", () => {
    expect(RECIPES.missionDone.layers.map(tone)).toEqual([
      [392, 392, 0, -2, 0.004, 0.05, 0.12],
      [523, 523, 0.11, -2, 0.004, 0.05, 0.12],
      [659, 659, 0.22, -2, 0.004, 0.05, 0.12],
      [784, 784, 0.33, -4, 0.004, 0.22, 0.45],
      [392, 392, 0.33, -12, 0.004, 0.22, 0.45],
    ]);
    expect(lengthOf("missionDone")).toBeCloseTo(1.0, 2);
    expect(rest("missionDone")).toEqual({ ...common, peak: 0.5, priority: "high" });
  });

  it("a promotion is the same four notes and a fifth above them, ringing up to 1.33 s", () => {
    const { layers } = RECIPES.rankUp;
    expect(layers.slice(0, 3)).toEqual(RECIPES.missionDone.layers.slice(0, 3));
    expect(layers.map(tone)).toEqual([
      [392, 392, 0, -2, 0.004, 0.05, 0.12],
      [523, 523, 0.11, -2, 0.004, 0.05, 0.12],
      [659, 659, 0.22, -2, 0.004, 0.05, 0.12],
      [784, 784, 0.33, -2, 0.004, 0.05, 0.12],
      [1047, 1047, 0.48, -3, 0.004, 0.3, 0.55],
      [523, 523, 0.48, -8, 0.004, 0.3, 0.55],
    ]);
    expect(lengthOf("rankUp")).toBeCloseTo(1.33, 2);
    expect(rest("rankUp")).toEqual({ ...common, peak: 0.5, priority: "high" });
  });

  it("the quiet time of the other headlines is as long as the longer fanfare", () => {
    const nextHeadline = (FANFARE_QUIET_STEPS + 1) * FIXED_DT;
    expect(nextHeadline).toBeGreaterThan(lengthOf("rankUp"));
    expect(nextHeadline - lengthOf("rankUp")).toBeLessThan(0.05);
    expect(lengthOf("missionDone")).toBeLessThan(lengthOf("rankUp"));
  });

  it("both fanfares are sawtooths through the low-pass of the high score", () => {
    const filter = RECIPES.highScore.layers[0]?.filter;
    for (const l of [...RECIPES.missionDone.layers, ...RECIPES.rankUp.layers]) {
      expect([l.source, l.wave, l.filter]).toEqual(["osc", "sawtooth", filter]);
    }
  });

  it("a time-out is two low triangle notes that fall, quiet and 0.46 s long", () => {
    expect(waves("missionFail")).toEqual(["osc triangle", "osc triangle"]);
    expect(RECIPES.missionFail.layers.map(tone)).toEqual([
      [196, 196, 0, 0, 0.005, 0.04, 0.14],
      [147, 147, 0.16, 0, 0.005, 0.06, 0.24],
    ]);
    expect(lengthOf("missionFail")).toBeCloseTo(0.46, 1);
    expect(rest("missionFail")).toEqual({ ...common, peak: 0.35, priority: "middle" });
  });

  it("T-10-19: the approved high-score sound is what it was, to the last number", () => {
    const note = (freq: number, offset: number): LayerSpec => ({
      source: "osc",
      wave: "sawtooth",
      f0: freq,
      f1: freq,
      sweep: 0,
      filter: { type: "lowpass", f0: 2400, q: 0.9 },
      gainDb: -2,
      offset,
      envelope: { attack: 0.004, hold: 0.05, decay: 0.24 },
    });
    expect(RECIPES.highScore).toStrictEqual({
      peak: 0.45,
      layers: [note(587, 0), note(740, 0.12), note(880, 0.24)],
      maxSemitones: 0,
      jitterCents: 0,
      cap: 1,
      priority: "high",
      levelFromStrength: false,
    });
  });
});

describe('the sounds of lock, Double Dawn and jackpot (11-15, 11-UI-SPEC "Sound Contract")', () => {
  /** A tone as the contract writes it: Hz, start, level in dB, attack, hold, decay. */
  const tone = ({ f0, offset, gainDb, envelope: e }: LayerSpec): number[] => [
    f0,
    offset,
    gainDb,
    e.attack,
    e.hold,
    e.decay,
  ];
  const lengthOf = (kind: CueKind): number =>
    Math.max(
      ...RECIPES[kind].layers.map(
        ({ offset, envelope: e }) => offset + e.attack + e.hold + e.decay,
      ),
    );
  const waves = (kind: CueKind): string[] =>
    RECIPES[kind].layers.map((l) => `${l.source} ${l.wave}`);
  /** Everything of a recipe but its layers. */
  const rest = (kind: CueKind) => ({ ...RECIPES[kind], layers: undefined });
  const fixed = {
    layers: undefined,
    maxSemitones: 0,
    jitterCents: 0,
    cap: 1,
    levelFromStrength: false,
  };

  it("a jackpot is three quick notes of brass and a fourth that rings over a low one, with a bell, 1.09 s", () => {
    expect(RECIPES.jackpot.layers.map(tone)).toEqual([
      [523, 0, -2, 0.004, 0.04, 0.09],
      [659, 0.08, -2, 0.004, 0.04, 0.09],
      [784, 0.16, -2, 0.004, 0.04, 0.09],
      [1047, 0.24, -3, 0.004, 0.25, 0.6],
      [523, 0.24, -10, 0.004, 0.2, 0.5],
      [2093, 0.24, -10, 0.002, 0, 0.7],
    ]);
    expect(lengthOf("jackpot")).toBeCloseTo(1.09, 2);
  });

  it("the one with the promotion goes on to 1319 Hz and rings up to 1.33 s", () => {
    expect(RECIPES.jackpotUp.layers.slice(0, 3)).toEqual(RECIPES.jackpot.layers.slice(0, 3));
    expect(RECIPES.jackpotUp.layers.slice(3).map(tone)).toEqual([
      [1047, 0.24, -2, 0.004, 0.12, 0.14],
      [1319, 0.48, -3, 0.004, 0.3, 0.55],
      [659, 0.48, -9, 0.004, 0.2, 0.5],
      [2637, 0.48, -12, 0.002, 0, 0.7],
    ]);
    expect(lengthOf("jackpotUp")).toBeCloseTo(1.33, 2);
    // So the quiet time of the fanfares covers it as well.
    expect(lengthOf("jackpotUp")).toBeLessThan(FANFARE_QUIET_STEPS * FIXED_DT + 0.01);
  });

  it("both are the brass of the high score but for the bell, which is a sine", () => {
    const { filter } = RECIPES.highScore.layers[0] ?? {};
    for (const kind of ["jackpot", "jackpotUp"] as const) {
      const brass = RECIPES[kind].layers.slice(0, -1);
      for (const l of brass)
        expect([l.wave, l.f1, l.sweep, l.filter]).toEqual(["sawtooth", l.f0, 0, filter]);
      expect(RECIPES[kind].layers.at(-1)).toMatchObject({ source: "osc", wave: "sine", sweep: 0 });
    }
  });

  it("a lit lock is the fanfare of the bank, whose place it takes, with two soft sines behind it, 1.17 s", () => {
    const { layers } = RECIPES.lockLit;
    expect(layers.slice(0, 4)).toEqual(RECIPES.bankClear.layers);
    expect(layers.slice(4).map(tone)).toEqual([
      [294, 0.3, -7, 0.12, 0.25, 0.4],
      [587, 0.5, -9, 0.12, 0.15, 0.4],
    ]);
    expect(waves("lockLit").slice(4)).toEqual(["osc sine", "osc sine"]);
    expect(lengthOf("lockLit")).toBeCloseTo(1.17, 2);
    expect(rest("lockLit")).toEqual({ ...fixed, peak: 0.5, priority: "high" });
  });

  it("a locked ball is two triangle notes that settle over a soft 110 Hz, 0.77 s", () => {
    expect(waves("ballLocked")).toEqual(["osc sine", "osc triangle", "osc triangle"]);
    expect(RECIPES.ballLocked.layers.map(tone)).toEqual([
      [110, 0, -8, 0.02, 0.35, 0.4],
      [294, 0.08, 0, 0.004, 0.04, 0.12],
      [220, 0.22, 0, 0.004, 0.12, 0.4],
    ]);
    expect(lengthOf("ballLocked")).toBeCloseTo(0.77, 2);
    expect(rest("ballLocked")).toEqual({ ...fixed, peak: 0.28, priority: "middle" });
  });

  it("Double Dawn is two swells of sawtooths behind an opening low-pass, the second one with the second sun, 1.70 s", () => {
    const { layers } = RECIPES.doubleDawn;
    expect(layers.map(tone)).toEqual([
      [196, 0, -8, 0.2, 0.25, 0.5],
      [294, 0, -10, 0.2, 0.25, 0.5],
      [294, 0.4, -8, 0.2, 0.45, 0.65],
      [392, 0.4, -8, 0.2, 0.45, 0.65],
      [587, 0.4, -10, 0.2, 0.45, 0.65],
    ]);
    for (const l of layers) {
      expect([l.source, l.wave, l.f1, l.sweep]).toEqual(["osc", "sawtooth", l.f0, 0]);
      expect(l.filter).toMatchObject({ type: "lowpass", f0: 300, f1: 2400 });
    }
    expect(lengthOf("doubleDawn")).toBeCloseTo(1.7, 2);
    // The second climb of the lamps begins on step 48.
    expect(48 * FIXED_DT).toBeCloseTo(0.4, 12);
    expect(rest("doubleDawn")).toEqual({ ...fixed, peak: 0.5, priority: "high" });
  });

  it("a jackpot lit again is two triangle notes a fifth apart over a soft 392 Hz, 0.50 s", () => {
    expect(waves("jackpotLit")).toEqual(["osc sine", "osc triangle", "osc triangle"]);
    expect(RECIPES.jackpotLit.layers.map(tone)).toEqual([
      [392, 0, -10, 0.02, 0.15, 0.3],
      [784, 0, 0, 0.004, 0.03, 0.12],
      [1175, 0.1, 0, 0.004, 0.06, 0.34],
    ]);
    expect(lengthOf("jackpotLit")).toBeCloseTo(0.5, 2);
    expect(rest("jackpotLit")).toEqual({ ...fixed, peak: 0.34, priority: "middle" });
  });

  it("losing one of two balls is two soft sines that sink, without noise and far below the drain, 0.74 s (D-22)", () => {
    expect(waves("multiballEnd")).toEqual(["osc sine", "osc sine"]);
    expect(RECIPES.multiballEnd.layers.map(tone)).toEqual([
      [392, 0, 0, 0.02, 0.08, 0.25],
      [294, 0.2, 0, 0.02, 0.12, 0.4],
    ]);
    expect(lengthOf("multiballEnd")).toBeCloseTo(0.74, 2);
    expect(rest("multiballEnd")).toEqual({ ...fixed, peak: 0.3, priority: "middle" });
    expect(RECIPES.multiballEnd.peak).toBeLessThan(RECIPES.drain.peak / 2);
  });

  it("two balls are a dry click of 31 ms, louder for a harder hit, two at a time", () => {
    const [click, over, ...more] = RECIPES.ballClack.layers;
    if (!click || !over) throw new Error("a layer is missing");
    expect(more).toEqual([]);
    expect([click.wave, click.f0, click.f1, over.wave, over.f0, over.f1]).toEqual([
      "sine",
      2100,
      1700,
      "sine",
      3400,
      3400,
    ]);
    expect([tone(click), tone(over)]).toEqual([
      [2100, 0, 0, 0.001, 0, 0.03],
      [3400, 0, -8, 0.001, 0, 0.015],
    ]);
    expect(rest("ballClack")).toEqual({
      ...fixed,
      peak: 0.35,
      cap: 2,
      jitterCents: 20,
      priority: "low",
      levelFromStrength: true,
    });
  });

  it("each jackpot rises by a semitone per fifth of strength, up to five, at the same level", () => {
    expect(rest("jackpot")).toEqual({ ...fixed, peak: 0.6, maxSemitones: 5, priority: "high" });
    expect(rest("jackpotUp")).toEqual({ ...fixed, peak: 0.48, maxSemitones: 5, priority: "high" });
    const [low, ...higher] = [0, 0.2, 0.4, 0.6, 0.8, 1].map((s) => voice("jackpot", s, -1));
    const base = firstFreq(oscillators(low as Voiced)[0]);
    const levels = (v: Voiced) =>
      v.voice.flatMap((n) => (n instanceof FakeGain ? [n.gain.events] : []));
    higher.forEach((v, i) => {
      expect(firstFreq(oscillators(v)[0]) / base).toBeCloseTo(semitoneRatio(i + 1), 9);
      expect(levels(v)).toEqual(levels(low as Voiced));
    });
  });
});

describe('the two sounds of First Light (12-10, 12 D-24, 12-UI-SPEC "Sound Contract")', () => {
  /** A layer as the contract writes it: wave, Hz, start, attack, hold, decay, dB. */
  const row = ({ wave, f0, offset, envelope: e, gainDb }: LayerSpec) => [
    wave,
    f0,
    offset,
    e.attack,
    e.hold,
    e.decay,
    gainDb,
  ];
  /** Its filter: type, from, to, q. */
  const filterOf = ({ filter }: LayerSpec) =>
    filter && [filter.type, filter.f0, filter.f1, filter.q];
  const kinds = ["firstLight", "firstLightEnd"] as const;

  it("the start is a hum that wakes up, four notes that stay, and a wide chord with a bell when the rays light", () => {
    const { layers } = RECIPES.firstLight;
    expect(layers.map(row)).toEqual([
      ["sawtooth", 98, 0, 0.3, 0.55, 0.6, -10],
      ["sawtooth", 196, 0, 0.3, 0.55, 0.6, -12],
      ["triangle", 392, 0, 0.004, 0.8, 0.3, -13],
      ["triangle", 523, 0.2, 0.004, 0.6, 0.3, -13],
      ["triangle", 659, 0.4, 0.004, 0.4, 0.3, -13],
      ["triangle", 784, 0.6, 0.004, 0.2, 0.3, -13],
      ["sawtooth", 523, 0.86865, 0.01, 0.35, 0.8, -7],
      ["sawtooth", 784, 0.86865, 0.01, 0.35, 0.8, -9],
      ["sawtooth", 1047, 0.867, 0.01, 0.35, 0.8, -9],
      ["sine", 2093, 0.867, 0.002, 0, 0.9, -12],
    ]);
    const hum = ["lowpass", 300, 2400, 0.8];
    const chord = ["lowpass", 2400, undefined, 0.9];
    expect(layers.map(filterOf)).toEqual([
      hum,
      hum,
      ...[0, 0, 0, 0].map(() => undefined),
      chord,
      chord,
      chord,
      undefined,
    ]);
    // The four notes die away together: each stays until the last one has come on.
    for (const { offset, envelope: e } of layers.slice(2, 6)) {
      expect(offset + e.attack + e.hold).toBeCloseTo(0.804, 9);
    }
    // The rays light 104 steps after the start (12-09).
    expect(104 * FIXED_DT).toBeCloseTo(0.867, 3);
  });

  it("the end is four bells that sink under a swell that closes, without noise", () => {
    const { layers } = RECIPES.firstLightEnd;
    expect(layers.map(row)).toEqual([
      ["sawtooth", 196, 0, 0.03, 0.35, 0.8, -10],
      ["sawtooth", 294, 0, 0.03, 0.35, 0.8, -12],
      ["sine", 1568, 0, 0.002, 0, 0.32, -5],
      ["sine", 1319, 0.16, 0.002, 0, 0.32, -5],
      ["sine", 1047, 0.32, 0.002, 0, 0.32, -5],
      ["sine", 784, 0.48, 0.002, 0.1, 0.9, -5],
    ]);
    const closing = ["lowpass", 2400, 300, 0.8];
    expect(layers.map(filterOf)).toEqual([closing, closing, ...[0, 0, 0, 0].map(() => undefined)]);
  });

  it("both last as long as the contract says, at one pitch and one level, one voice each, of high rank", () => {
    const lengths = kinds.map((kind) =>
      Math.max(
        ...RECIPES[kind].layers.map(
          ({ offset, envelope: e }) => offset + e.attack + e.hold + e.decay,
        ),
      ),
    );
    expect(lengths[0]).toBeCloseTo(2.03, 2);
    expect(lengths[1]).toBeCloseTo(1.48, 2);
    for (const kind of kinds) {
      expect({ ...RECIPES[kind], layers: undefined }).toEqual({
        peak: kind === "firstLight" ? 0.5 : 0.45,
        layers: undefined,
        maxSemitones: 0,
        jitterCents: 0,
        cap: 1,
        priority: "high",
        levelFromStrength: false,
      });
      for (const l of RECIPES[kind].layers)
        expect([l.source, l.f1, l.sweep]).toEqual(["osc", l.f0, 0]);
      expect(voice(kind, 0.2).fake.log()).toEqual(voice(kind, 1).fake.log());
    }
  });

  it("each filter on the graph runs its own way: open for the start, shut for the end", () => {
    for (const [kind, from, to] of [
      ["firstLight", 300, 2400],
      ["firstLightEnd", 2400, 300],
    ] as const) {
      const swept = voice(kind, 1).voice.flatMap((n) =>
        n instanceof FakeBiquad && n.frequency.events.some((e) => e.type === "exp")
          ? [n.frequency.events.map((e) => e.value)]
          : [],
      );
      expect(swept).toEqual([
        [from, to],
        [from, to],
      ]);
    }
  });
});

describe("per-element pitch maps cover TABLE_SPEC (05-REVIEW IN-05)", () => {
  /** Every TABLE_SPEC id of one element kind. */
  const idsOf = (kind: "bumper" | "flipper" | "target"): number[] =>
    TABLE_SPEC.filter((el) => el.kind === kind).map((el) => el.id);

  it("every bumper id has its own, distinct pitch offset", () => {
    const map = RECIPES.bumper.idSemitones ?? {};
    const bumpers = idsOf("bumper");
    expect(bumpers.length).toBeGreaterThan(1);
    for (const id of bumpers) expect(map[id], `bumper ${id}`).toBeTypeOf("number");
    expect(new Set(bumpers.map((id) => map[id])).size).toBe(bumpers.length);
  });

  it("every drop target id has its own, distinct pitch offset (09-14)", () => {
    const map = RECIPES.target.idSemitones ?? {};
    const targets = idsOf("target");
    expect(targets).toHaveLength(3);
    for (const id of targets) expect(map[id], `target ${id}`).toBeTypeOf("number");
    expect(new Set(targets.map((id) => map[id])).size).toBe(3);
  });

  it("every flipper id has a distinct offset for both flipper cues", () => {
    const flippers = idsOf("flipper");
    expect(flippers.length).toBe(2);
    for (const kind of ["flipperUp", "flipperDown"] as const) {
      const map = RECIPES[kind].idSemitones ?? {};
      for (const id of flippers) expect(map[id], `${kind} ${id}`).toBeTypeOf("number");
      expect(new Set(flippers.map((id) => map[id])).size).toBe(flippers.length);
    }
  });
});
