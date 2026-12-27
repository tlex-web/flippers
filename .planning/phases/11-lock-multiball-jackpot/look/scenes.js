// The scenes that shots.mjs photographs and times. The file runs in the page of a copied
// commit, so its imports are paths in that copy. Made from the file of Phase 10, whose own scenes
// are all still here, so that both phases can be compared.
//
// The scenes of UI-08 and UI-09 use only names that exist at 823fa0b, the last commit with code
// before Phase 10. Every other scene needs a lamp of Phase 10 or 11, or is no picture; it sets
// `later: true` and is drawn only when asked for.

import { BALL_RADIUS_M } from "/src/physics/constants.ts";
import { PlanckWorld } from "/src/physics/planck-world.ts";
import { EffectsTracker } from "/src/render/effects.ts";
import { LAMP_COUNT, LAMP_SAUCER, LAMP_SAVE, LampTracker } from "/src/render/lamps.ts";
import { MovingParts } from "/src/render/moving-parts.ts";
import { TableRenderer } from "/src/render/table-renderer.ts";
import { computeView, tableBounds } from "/src/render/view-transform.ts";
import { PLUNGER_REST } from "/src/table/spec.ts";

const WIDE = [1440, 900];
const NARROW = [345, 700];
const LOW = [812, 375];

/** The goal lamps of Phase 10. By number, because 823fa0b has no names for them. */
const GOAL = {
  bumpers: 13,
  spinner: 14,
  bank: 15,
  "left-orbit": 16,
  "right-orbit": 17,
  saucer: 18,
};
const GOALS = Object.values(GOAL);
/** The lamps of Phase 11, by number for the same reason. */
const SUNS = [19, 20];
const RAYS = 21;
/** All lamps of the commit that is drawn. */
const EVERY_LAMP = Array.from({ length: LAMP_COUNT }, (_, lamp) => lamp);

/** Named places for a ball (m). */
const PLACES = {
  /** On the plunger, out of the way of everything else. */
  plunger: PLUNGER_REST,
  /** Between the slings, where the held ball of `together` lies. */
  field: { x: 1.45, y: 4.45 },
  /** Where a fast ball was at the end of the step in which the saucer caught it. */
  past: { x: 1.525, y: 4.51 },
  /** Beside each goal lamp, close but not touching it. */
  bumpers: { x: 1.45, y: 2.5 },
  spinner: { x: 2.55, y: 1.02 },
  bank: { x: 0.51, y: 2.51 },
  "left-orbit": { x: 0.35, y: 1.31 },
  "right-orbit": { x: 2.55, y: 2.79 },
  saucer: { x: 1.72, y: 4.15 },
  /** Beside a sun and beside a ray, as close as a ball can look (11-08). */
  sun: { x: 0.94, y: 3.98 },
  ray: { x: 2.03, y: 4.6 },
};

/**
 * What a frame reads of the new targets when nothing moves: the plate at an angle in turns,
 * a bank that stands and an empty saucer.
 */
function resting(turns = 0.5) {
  return {
    getSpinnerAngle: () => turns,
    getPreviousSpinnerAngle: () => turns,
    isTargetUp: () => true,
    isHolding: () => false,
    getHeldBallId: () => -1,
  };
}

/**
 * The spinner's plate with reduced motion, where it stays flat (UI-09). `outline` is the level of
 * the edge that says it turns. 9 is LAMP_SPINNER, its bolt.
 */
function plate({ lit, outline }) {
  return {
    sizes: [WIDE, NARROW],
    balls: ["plunger"],
    lit: lit ? [9] : [],
    frame: () => ({
      targets: resting(),
      movingParts: { spinnerOutline: () => outline, targetOut: () => 1, ballScale: () => 1 },
      reducedMotion: true,
    }),
  };
}

/** The lamps `lit` at full level on a table where nothing moves. */
function lamps(lit, { sizes = [WIDE, NARROW, LOW], balls = ["plunger"] } = {}) {
  return { later: true, sizes, balls, lit };
}

/** What the lamps read of the rules in play when nothing else is going on. */
const PLAYING = {
  getState: () => "playing",
  getSkillPhase: () => "off",
  getSkillLitLane: () => -1,
  getSkillShotCount: () => 0,
  getLastSkillLane: () => -1,
  isInlaneScored: () => false,
  getSaveLampPhase: () => "off",
  getSaveCount: () => 0,
  getLastSaveKind: () => "none",
  isBallOnPlunger: () => false,
};
/** The same for the new targets, with an empty saucer. */
const QUIET = {
  ...resting(),
  getHoldLeft: () => 0,
  isSpinnerMoving: () => false,
  getSpinnerLampPhase: () => "off",
  isOrbitLit: () => false,
  getOrbitCount: () => 0,
  getLastOrbitId: () => -1,
};

/**
 * UI-08: the saucer `steps` fixed steps after a catch, through the game's own classes. The ball
 * given to the renderer is the one of the snapshot, past the cup. With `goal` the lamp of the
 * saucer's goal goes out at that moment, as in the game from Phase 10 on.
 */
function caught(steps, { goal = false } = {}) {
  return {
    later: goal,
    sizes: goal ? [WIDE] : [WIDE, NARROW],
    balls: ["plunger"],
    lit: [],
    frame(world) {
      const elements = world.getElements();
      let left = 0;
      const targets = {
        ...QUIET,
        isHolding: () => left > 0,
        getHeldBallId: () => (left > 0 ? 7 : -1),
        getHoldLeft: () => left,
      };
      const missions = {
        getRank: () => 1,
        getMission: () => (left > 0 ? 2 : -1),
        getStartCount: () => (left > 0 ? 1 : 0),
        getCompletionCount: () => 0,
        getLastCompleted: () => -1,
      };
      const tracker = new LampTracker(
        { isLit: () => false },
        PLAYING,
        targets,
        goal ? missions : null,
      );
      const parts = new MovingParts(targets, elements);
      const effects = new EffectsTracker(elements);
      for (let i = 0; i < 20; i++) tracker.update();
      effects.onSaucerCatch();
      for (let n = 0; n <= steps; n++) {
        left = 180 - n;
        tracker.update();
        parts.update();
        if (n > 0) effects.tick();
      }
      const ball = { vx: 0, vy: 0, radius: BALL_RADIUS_M, angle: 0 };
      return {
        balls: [
          { id: 0, ...PLACES.plunger, ...ball },
          { id: 7, ...PLACES.past, ...ball },
        ],
        targets,
        movingParts: parts,
        lamps: tracker,
        effects,
        alpha: 1,
      };
    },
  };
}

/** The lap of light `step` fixed steps after a mission was completed, while the game goes on. */
function sweep(step) {
  return {
    ...lamps([], { sizes: [WIDE] }),
    frame() {
      let done = 0;
      const missions = {
        getRank: () => 2,
        getMission: () => -1,
        getStartCount: () => 1,
        getCompletionCount: () => done,
        getLastCompleted: () => 0,
      };
      const tracker = new LampTracker({ isLit: () => false }, PLAYING, QUIET, missions);
      for (let i = 0; i < 60; i++) tracker.update();
      done = 1;
      for (let n = 0; n <= step; n++) tracker.update();
      return { lamps: tracker, alpha: 1 };
    },
  };
}

/**
 * The moment that acceptance 25 names (09-20), for `--bench`: the bank is cleared, the plate
 * turns and the cup warns. With it a bumper hit, a hit on the cabinet, both bats, the save ring
 * and the shake of a nudge. One ball cannot do all of that within half a second, so a real frame
 * holds less.
 */
const TOGETHER = {
  sizes: [WIDE],
  balls: ["plunger", "field"],
  lit: [],
  async frame(world) {
    const effects = new EffectsTracker(world.getElements());
    effects.onKick("bumper", 202, 1, 1.5, 3.5);
    effects.onTarget(722, 1, 0.07, 2.74);
    effects.onBankClear();
    effects.onSaucerCatch();
    effects.shake.kick("left");
    for (let i = 0; i < 3; i++) effects.tick();
    const flashing = [0, 1, 100, 202];
    const lit = [LAMP_SAVE, 9, 10, 11, 12];
    return {
      effects,
      flash: { level: (id) => (flashing.includes(id) ? 1 : 0) },
      lamps: {
        level: (lamp) => (lit.includes(lamp) ? 1 : 0),
        postAge: () => -1,
        saucerSwell: () => 0.8,
      },
      targets: { ...resting(0.55), isHolding: () => true, getHeldBallId: () => 1 },
      movingParts: { spinnerOutline: () => 0, targetOut: () => 0.5, ballScale: () => 0.94 },
      alpha: 0.5,
    };
  },
};

/**
 * `together` with the lamps `more` lit besides (10 D-38), for `--pairs`. It lights the save ring,
 * the bolt, both orbit arrows and the ring of the saucer by itself.
 */
function togetherWith(more) {
  return {
    ...TOGETHER,
    later: true,
    async frame(world) {
      const frame = await TOGETHER.frame(world);
      const { level } = frame.lamps;
      return {
        ...frame,
        lamps: { ...frame.lamps, level: (lamp) => (more.includes(lamp) ? 1 : level(lamp)) },
      };
    },
  };
}

/**
 * `scene` with the ring of the save and that of the cup drawn as before 11-08: their pictures are
 * taken out of the renderer, which then strokes both again. So both ways run in one page.
 */
function ringsStroked(scene) {
  return {
    ...scene,
    later: true,
    prepare(renderer) {
      const rings = [LAMP_SAVE, LAMP_SAUCER];
      let taken = 0;
      renderer.lampLenses = renderer.lampLenses.map((lens, i) => {
        if (!lens || !rings.includes(renderer.lampShapes[i].lamp)) return lens;
        taken++;
        return null;
      });
      if (taken !== rings.length) throw new Error("this commit does not bake the two rings");
    },
  };
}

/** Both rings in the middle of a fade, or as the cup's is while a ball lies in it. */
const RINGS_DIM = {
  ...lamps([]),
  frame: () => ({
    lamps: {
      level: (lamp) => (lamp === LAMP_SAVE ? 0.5 : lamp === LAMP_SAUCER ? 0.3 : 0),
      postAge: () => -1,
      saucerSwell: () => 0,
    },
  }),
};

/**
 * One scene: the windows it is drawn for (CSS px), where the balls lie, which lamps are
 * lit, with `frame` what else the frame holds, and with `prepare` what is done to the renderer.
 */
const SCENES = {
  "ui-08-3-steps": caught(3),
  "ui-08-8-steps": caught(8),
  "ui-08-14-steps": caught(14),
  "ui-09-rest": plate({ lit: false, outline: 0 }),
  "ui-09-turning": plate({ lit: false, outline: 1 }),
  "ui-09-lit-rest": plate({ lit: true, outline: 0 }),
  "ui-09-lit-turning": plate({ lit: true, outline: 1 }),
  // From Phase 10 on. No game shows more than two goal lamps at a time, but for the lap.
  "goals-all": lamps(GOALS),
  "lamps-all": lamps(EVERY_LAMP),
  "lamps-all-rings-stroked": ringsStroked(lamps(EVERY_LAMP)),
  // The lamps of Phase 11, each with a ball beside it and the ring of the cup, which is always
  // lit while playing. `dawn-all` is no state of the game: suns and rays are never lit together.
  "lock-suns": lamps([...SUNS, LAMP_SAUCER], { balls: ["plunger", "sun"] }),
  "jackpot-rays": lamps([RAYS, LAMP_SAUCER], { balls: ["plunger", "ray"] }),
  "dawn-all": lamps([...SUNS, RAYS, LAMP_SAUCER, GOAL.saucer], {
    balls: ["plunger", "sun", "ray"],
  }),
  "dawn-dark": lamps([]),
  "rings-dim": RINGS_DIM,
  "rings-dim-stroked": ringsStroked(RINGS_DIM),
  ...Object.fromEntries(
    Object.entries(GOAL).map(([name, lamp]) => [
      `goal-${name}`,
      lamps([lamp], { sizes: [WIDE, LOW], balls: ["plunger", name] }),
    ]),
  ),
  // The ring of a catch as it is in a game: the lamp of the goal above it goes out.
  "catch-with-goal": caught(8, { goal: true }),
  // The four steps of the lap with the most light: the sum over all lamps of level x glow area
  // has its largest peaks here.
  "sweep-27": sweep(27),
  "sweep-39": sweep(39),
  "sweep-75": sweep(75),
  "sweep-99": sweep(99),
  // For `--bench` and `--pairs`.
  together: { ...TOGETHER, later: true },
  "together-goals": togetherWith([GOAL["left-orbit"], GOAL["right-orbit"]]),
  // Four lamps of the lap that follow one another: chevrons 401 and 402, rollover 402 and the
  // spinner's goal. In the lap at most two of them are at full light, so this is an upper bound.
  "together-sweep": togetherWith([4, 5, 2, GOAL.spinner]),
  // What the two baked rings save (11 D-36).
  "together-rings-stroked": ringsStroked(TOGETHER),
  // To see that the comparison finds a cost when there is one: all lamps that are dark in it.
  "together-every-lamp": togetherWith(EVERY_LAMP),
};

const layers = {
  create(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return { canvas, ctx: canvas.getContext("2d") };
  },
};

/**
 * What draws `scene` for a window of `width` x `height` at pixel ratio `dpr`, on a canvas of
 * its own with the context `options`.
 */
async function stage(scene, width, height, dpr, options) {
  const world = new PlanckWorld();
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", options);
  const renderer = new TableRenderer(canvas, ctx, layers, world);
  renderer.resize(computeView(tableBounds(world.getElements()), width, height, dpr));
  scene.prepare?.(renderer);
  const frame = {
    balls: scene.balls.map((name, id) => {
      const place = PLACES[name];
      if (!place) throw new Error(`no place "${name}"`);
      return { id, ...place, vx: 0, vy: 0, radius: BALL_RADIUS_M, angle: 0 };
    }),
    flipperAngles: world.getFlippers().map((f) => f.angle),
    plungerCharge: 0,
    lamps: {
      level: (lamp) => (scene.lit.includes(lamp) ? 1 : 0),
      postAge: () => scene.postAge ?? -1,
      saucerSwell: () => 0,
    },
    flash: null,
    targets: resting(),
    alpha: 0,
    ...(await scene.frame?.(world)),
  };
  return { canvas, ctx, draw: () => renderer.draw(frame) };
}

/** A picture of `scene` for a window of `width` x `height`. */
async function photograph(scene, width, height) {
  const { canvas, draw } = await stage(scene, width, height, 1);
  draw();
  return new Promise((done) => canvas.toBlob(done, "image/png"));
}

const FRAMES = 600;
/** Frames before the clock runs, while the browser still compiles. */
const WARM_UP = 120;

/** Time `work` for `frames` frames: a function that gives the time that a share of them met (ms). */
async function time(work, frames = FRAMES) {
  const took = [];
  for (let i = -WARM_UP; i < frames; i++) {
    const start = performance.now();
    work();
    if (i >= 0) took.push(performance.now() - start);
    // The browser gets its turn after each frame, as in the game.
    await new Promise((done) => setTimeout(done));
  }
  took.sort((a, b) => a - b);
  return (share) => took[Math.ceil(share * frames) - 1];
}
const summary = (at) =>
  `median ${at(0.5).toFixed(2)} ms, 99th percentile ${at(0.99).toFixed(2)} ms`;

/** The graphics card that draws, as the browser names it. */
function drawnBy() {
  const gl = document.createElement("canvas").getContext("webgl");
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  return `drawn by ${info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown"}`;
}
/** The context of main.ts, told to stay on the graphics card although it is read. */
const TIMED = { alpha: false, willReadFrequently: false };

/**
 * What one frame of `scene` costs. Reading one pixel back makes the browser finish the frame
 * first. A game never reads its canvas, so the number holds a wait that the game does not have;
 * the last pair of numbers says how long that is.
 */
async function bench(name, scene) {
  const lines = [drawnBy()];
  for (const dpr of [1, 2]) {
    const { canvas, ctx, draw } = await stage(scene, ...WIDE, dpr, TIMED);
    const finish = () => ctx.getImageData(0, 0, 1, 1);
    const both = await time(() => (draw(), finish()));
    const alone = await time(() => (ctx.fillRect(0, 0, 1, 1), finish()));
    const where = `${name} at ${WIDE.join(" x ")}, pixel ratio ${dpr} (${canvas.width} x ${canvas.height})`;
    lines.push(`${where}: ${summary(both)}; one pixel and its reading alone: ${summary(alone)}`);
  }
  return lines;
}

/** A scene by its name. `together+4+5` is `together` with the lamps 4 and 5 lit besides. */
function sceneOf(name) {
  const [first, ...more] = name.split("+");
  return more.length > 0 ? togetherWith(more.map(Number)) : SCENES[first];
}

const PAIRS = 10;
/** One run of a pair is timed for BLOCKS x BLOCK_FRAMES frames. */
const BLOCKS = 16;
const BLOCK_FRAMES = 10;
const middle = (values) => {
  const sorted = values.toSorted((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

/**
 * What the second scene costs more than the first (10 D-38): PAIRS pairs of runs in this one
 * browser, and the median of the differences between their medians. The two runs of a pair take
 * turns, a block of frames each. One after the other they met a different computer whenever
 * another program woke up, and the median of ten differences then moved by 0.6 ms from one
 * measurement to the next (10-12), which is more than the limit.
 */
async function comparePairs(names) {
  const lines = [drawnBy()];
  const list = (values) => values.map((v) => v.toFixed(2)).join(" ");
  for (const dpr of [1, 2]) {
    const works = [];
    for (const name of names) {
      const { ctx, draw } = await stage(sceneOf(name), ...WIDE, dpr, TIMED);
      works.push(() => (draw(), ctx.getImageData(0, 0, 1, 1)));
    }
    for (const work of works) await time(work, 1);
    const medians = [[], []];
    for (let pair = 0; pair < PAIRS; pair++) {
      const took = [[], []];
      for (let block = 0; block < BLOCKS; block++) {
        for (const which of [0, 1]) {
          for (let i = 0; i < BLOCK_FRAMES; i++) {
            const start = performance.now();
            works[which]();
            took[which].push(performance.now() - start);
            await new Promise((done) => setTimeout(done));
          }
        }
      }
      for (const which of [0, 1]) medians[which].push(middle(took[which]));
    }
    const differences = medians[1].map((median, pair) => median - medians[0][pair]);
    lines.push(
      `pixel ratio ${dpr}, medians of ${BLOCKS * BLOCK_FRAMES} frames in ms`,
      `  ${names[0]}: ${list(medians[0])}`,
      `  ${names[1]}: ${list(medians[1])}`,
      `  differences: ${list(differences)}`,
      `  median of the paired differences: ${middle(differences).toFixed(2)} ms`,
    );
  }
  return lines;
}

const query = new URLSearchParams(location.search);
const to = query.get("to");
const asked = query.get("scenes").split(",").filter(Boolean);
const names = [];
const problems = [];
const lines = [];
const pairs = query.get("pairs").split(",").filter(Boolean);
const timed = query.get("bench") || pairs.join();
if (timed) {
  try {
    const wanted = pairs.length > 0 ? pairs : [timed];
    if (pairs.length === 1 || pairs.length > 2) throw new Error("--pairs takes two scenes");
    if (!wanted.every(sceneOf)) throw new Error("there is no such scene");
    lines.push(
      ...(pairs.length > 0 ? await comparePairs(pairs) : await bench(timed, SCENES[timed])),
    );
    names.push(timed);
  } catch (error) {
    problems.push(`${timed}: ${error.message}`);
  }
}
for (const name of timed
  ? []
  : asked.length > 0
    ? asked
    : Object.keys(SCENES).filter((n) => !SCENES[n].later)) {
  try {
    const scene = SCENES[name];
    if (!scene) throw new Error("there is no such scene");
    for (const [width, height] of scene.sizes) {
      const picture = `${name}-${width}x${height}`;
      names.push(picture);
      await fetch(to + picture, { method: "POST", body: await photograph(scene, width, height) });
    }
  } catch (error) {
    problems.push(`${name}: ${error.message}`);
  }
}
await fetch(`${to}report`, { method: "POST", body: JSON.stringify({ names, problems, lines }) });
