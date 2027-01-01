// The scenes that shots.mjs photographs. The file runs in the page of a copied commit,
// so its imports are paths in that copy.
//
// It uses only names that exist at 3d5e29a, the build the user approved on 2026-12-24.
// A scene that needs a later name says "from Phase 9 on" in a comment, sets
// `later: true` and imports the name inside its own `frame`; it is drawn only when asked for.

import { BALL_RADIUS_M } from "/src/physics/constants.ts";
import { PlanckWorld } from "/src/physics/planck-world.ts";
import { LAMP_SAVE } from "/src/render/lamps.ts";
import { TableRenderer } from "/src/render/table-renderer.ts";
import { computeView, tableBounds } from "/src/render/view-transform.ts";
import { PLUNGER_REST } from "/src/table/spec.ts";

const WIDE = [1440, 900];
const NARROW = [345, 700];
const LOW = [812, 375];
const SMALL = [345, 375];

/** Named places for a ball (m). */
const PLACES = {
  /** On the plunger, out of the way of everything else. */
  plunger: PLUNGER_REST,
  /** In the open field between the slings, with nothing but stars around it. */
  field: { x: 1.45, y: 4.45 },
  /** Against the wall in the place of the middle drop target. */
  bank: { x: 0.1, y: 2.51 },
  /** Where a fast ball was at the end of the step in which the saucer caught it. */
  past: { x: 1.525, y: 4.51 },
  /** Over the hole of the saucer, 0.1 m beside its middle, and so not caught (09-16). */
  beside: { x: 1.35, y: 4.6 },
  /** The same just outside its reach, straight above it. */
  above: { x: 1.45, y: 4.515 },
};

/**
 * What a frame reads of the new targets when nothing moves: the plate at an angle in turns
 * a bank that stands and an empty saucer. A renderer from before Phase 9 ignores it.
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
 * The plate at an angle in turns, with its bolt lit or not. With `outline` it is the picture
 * for reduced motion, with the outline of a spinning plate at that level.
 */
function plate(turns, lit = false, outline = null) {
  return {
    later: true,
    sizes: [WIDE, NARROW],
    balls: ["plunger"],
    lit: lit ? [9] : [], // LAMP_SPINNER
    frame: () => ({
      targets: resting(turns),
      movingParts: { spinnerOutline: () => outline ?? 0, targetOut: () => 1, ballScale: () => 1 },
      reducedMotion: outline !== null,
    }),
  };
}

/**
 * From Phase 9 on (09-10): the plate at rest and the lamps `lit` around it. 9 is
 * LAMP_SPINNER, 10 and 11 are LAMP_ORBIT_740 and LAMP_ORBIT_741.
 */
function lanes(lit) {
  return { ...plate(0.5), sizes: [WIDE, NARROW, SMALL], lit };
}

/**
 * From Phase 9 on (09-14): the drop bank through the game's own classes. `fallen` is hit, one
 * step apart, and the picture is taken `steps` fixed steps after the last hit. With `rise`
 * they stand again since that many steps instead. With `clear` the last hit cleared the bank
 * (09-15).
 */
function bank(
  fallen,
  { steps = 60, rise = null, calm = false, clear = false, balls = ["plunger"] } = {},
) {
  return {
    later: true,
    sizes: [WIDE, NARROW, SMALL],
    balls,
    lit: [],
    async frame(world) {
      // Vite looks for a path in quotes before it serves this file, and 3d5e29a has no such
      // module. Behind a name it is looked for only when this scene is drawn.
      const newModule = "/src/render/moving-parts.ts";
      const { MovingParts } = await import(/* @vite-ignore */ newModule);
      const { FlashTracker, maxElementId } = await import("/src/render/flash.ts");
      const { EffectsTracker } = await import("/src/render/effects.ts");
      const { CueFeedback, CueQueue } = await import("/src/app/cue-queue.ts");
      const { ballMass } = await import("/src/physics/constants.ts");
      const elements = world.getElements();
      const down = new Set();
      const targets = { ...resting(), isTargetUp: (id) => !down.has(id) };
      const flash = new FlashTracker(maxElementId(elements));
      const effects = new EffectsTracker(elements);
      const feedback = new CueFeedback(new CueQueue(), flash, effects);
      const parts = new MovingParts({ ...targets, isSpinnerMoving: () => false }, elements);
      const step = () => {
        parts.update();
        effects.tick();
        flash.tick();
      };
      for (const id of fallen) {
        down.add(id);
        feedback.onTarget(id, 6 * ballMass(BALL_RADIUS_M), 0.07, 2.28 + (id - 720) * 0.23);
        if (clear && down.size === 3) effects.onBankClear();
        step();
      }
      for (let i = 0; i < steps; i++) step();
      if (rise !== null) {
        down.clear();
        for (let i = 0; i <= rise; i++) step();
      }
      return { targets, movingParts: parts, flash, effects, reducedMotion: calm };
    },
  };
}

/**
 * From Phase 9 on (09-19): the saucer through the game's own classes, `steps` fixed steps after
 * a catch. The ball given to the renderer is the one of the snapshot, past the cup. After 120
 * steps it is sent off and rolls to the left as in the game. With `tilted` the ring is dark
 * when the ball comes.
 */
function saucer(steps, { calm = false, tilted = false } = {}) {
  return {
    ...lanes([]),
    async frame(world) {
      const newModule = "/src/render/moving-parts.ts";
      const { MovingParts } = await import(/* @vite-ignore */ newModule);
      const { LampTracker } = await import("/src/render/lamps.ts");
      const { EffectsTracker } = await import("/src/render/effects.ts");
      const elements = world.getElements();
      const cup = elements.find((el) => el.kind === "saucer").circle.center;
      let left = 0;
      const targets = {
        ...resting(),
        isHolding: () => left > 0,
        getHeldBallId: () => (left > 0 ? 7 : -1),
        getHoldLeft: () => left,
        isSpinnerMoving: () => false,
        getSpinnerLampPhase: () => "off",
        isOrbitLit: () => false,
        getOrbitCount: () => 0,
        getLastOrbitId: () => -1,
      };
      const rules = {
        getState: () => (tilted ? "tilted" : "playing"),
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
      const lamps = new LampTracker({ isLit: () => false }, rules, targets);
      const parts = new MovingParts(targets, elements);
      const effects = new EffectsTracker(elements);
      for (let i = 0; i < 30; i++) lamps.update();
      for (let n = 0; n <= steps; n++) {
        left = Math.max(0, 120 - n);
        if (n === 0) effects.onSaucerCatch();
        if (n === 120) effects.onSaucerEject();
        lamps.update();
        parts.update();
        effects.tick();
      }
      const out = Math.max(0, steps - 120) / 120;
      const at = left > 0 ? PLACES.past : { x: cup.x - 0.85 * out, y: cup.y + 1.4 * out * out };
      const ball = { id: 7, ...at, vx: 0, vy: 0, radius: BALL_RADIUS_M, angle: 0 };
      const onPlunger = { ...ball, id: 0, ...PLACES.plunger };
      return {
        balls: [onPlunger, ball],
        targets,
        movingParts: parts,
        lamps,
        effects,
        reducedMotion: calm,
      };
    },
  };
}

/**
 * More than one real frame can hold (09-20), for `--bench`: every lamp lit and every element
 * flashing at full level, the flourish of a save, two balls, a shaken view and a burst of every
 * kind of particle. From Phase 9 on also the bank half way out, the plate turning, and a held
 * ball with the glow of its warning at 0.8. A commit from before draws its own parts of it.
 */
const BUSIEST = {
  sizes: [WIDE],
  balls: ["plunger", "field"],
  lit: [],
  async frame(world) {
    const { EffectsTracker } = await import("/src/render/effects.ts");
    const elements = world.getElements();
    const effects = new EffectsTracker(elements);
    for (const { id, kind, circle } of elements) {
      if (kind === "bumper") effects.onKick(kind, id, 1, circle.center.x, circle.center.y + 0.3);
      if (kind === "slingshot") effects.onKick(kind, id, 1, 0.6, 4.1);
      if (kind === "rollover" || kind === "lane") effects.onSensor(kind, id);
      if (kind === "target") effects.onTarget(id, 1, 0.07, 2.28 + (id - 720) * 0.23);
      if (kind === "orbit") effects.onOrbit(id);
    }
    effects.onSkillShot(401);
    effects.onSave("kickback");
    effects.onBankClear?.();
    effects.onGiveUp?.(1.45, 3);
    effects.onSaucerCatch?.();
    effects.onSaucerEject?.();
    effects.shake.kick("left");
    for (let i = 0; i < 3; i++) effects.tick();
    return {
      effects,
      flash: { level: () => 1 },
      lamps: { level: () => 1, postAge: () => 1, saucerSwell: () => 0.8 },
      targets: { ...resting(0.55), isHolding: () => true, getHeldBallId: () => 1 },
      movingParts: { spinnerOutline: () => 0, targetOut: () => 0.5, ballScale: () => 0.94 },
      plungerCharge: 1,
      alpha: 0.5,
    };
  },
};

/**
 * The moment that acceptance 25 names (09-20), for `--bench`: the bank is cleared, the plate
 * turns and the cup warns. With it a bumper hit, a hit on the cabinet, both bats, the save ring
 * and the shake of a nudge. One ball cannot do all of that within half a second, so a real frame
 * holds less. A commit from before Phase 9 draws what it has of it.
 */
const TOGETHER = {
  sizes: [WIDE],
  balls: ["plunger", "field"],
  lit: [],
  async frame(world) {
    const { EffectsTracker } = await import("/src/render/effects.ts");
    const effects = new EffectsTracker(world.getElements());
    effects.onKick("bumper", 202, 1, 1.5, 3.5);
    effects.onTarget?.(722, 1, 0.07, 2.74);
    effects.onBankClear?.();
    effects.onSaucerCatch?.();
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

/** The four new lamps lit and the glow of the saucer at its largest, with the ball it holds (09-20). */
const LAMPS_ALL = {
  ...saucer(119),
  async frame(world) {
    const lamps = {
      level: (lamp) => (lamp >= 9 && lamp <= 12 ? 1 : 0),
      postAge: () => -1,
      saucerSwell: () => 1,
    };
    return { ...(await saucer(119).frame(world)), lamps };
  },
};

/**
 * One scene: the windows it is drawn for (CSS px), where the balls lie, which lamps are
 * lit, and the age of the save's kick in fixed steps (-1 for none). With `gray` the picture
 * has no color (grayscale).
 */
const SCENES = {
  "ui-01": { sizes: [WIDE, NARROW], balls: ["plunger"], lit: [LAMP_SAVE], postAge: 20 },
  "ui-02": { sizes: [WIDE, NARROW], balls: ["plunger"], lit: [] },
  "ui-03": { sizes: [WIDE, NARROW], balls: ["plunger"], lit: [LAMP_SAVE] },
  "ui-04": { sizes: [WIDE, NARROW], balls: ["plunger"], lit: [LAMP_SAVE] },
  "ui-05": { sizes: [WIDE, NARROW, LOW], balls: ["field"], lit: [] },
  // From Phase 9 on: the spinner's plate (09-08).
  "plate-rest": plate(0.5),
  "plate-half": plate(0.6),
  "plate-edge": plate(0.75),
  "plate-back": plate(1),
  "plate-lit": plate(0.5, true),
  "plate-lit-half": plate(0.6, true),
  "plate-calm": plate(0.75, false, 1),
  "plate-calm-lit": plate(0.75, true, 1),
  // From Phase 9 on: the orbit arrows beside it (09-10).
  "lamps-dark": lanes([]),
  spinner: lanes([9, 11]),
  "lamps-orbits": lanes([9, 10, 11]),
  // From Phase 9 on: the drop bank (09-14).
  "bank-up": bank([]),
  "bank-middle-down": bank([721]),
  "bank-middle-down-gray": { ...bank([721]), sizes: [WIDE, SMALL], gray: true },
  "bank-top-down": bank([720]),
  "bank-empty": bank([720, 721, 722]),
  "bank-hit": bank([721], { steps: 0 }),
  "bank-sliding": bank([721], { steps: 6 }),
  "bank-flash-late": bank([721], { steps: 12 }),
  "bank-rising": bank([720, 721, 722], { rise: 3 }),
  "bank-hit-calm": bank([721], { steps: 1, calm: true }),
  "bank-ball": bank([721], { balls: ["bank"] }),
  // From Phase 9 on: the saucer (09-19). 12 is LAMP_SAUCER.
  "saucer-empty": lanes([12]),
  "saucer-dark": lanes([]),
  "saucer-catch": saucer(8),
  "saucer-held": saucer(40),
  // The same frame under the name the plan of 09-20 gives it, for look question 6.
  "held-ball": saucer(40),
  "saucer-half": saucer(90),
  "saucer-warning": saucer(119),
  "saucer-warning-calm": saucer(119, { calm: true }),
  "saucer-eject": saucer(126),
  "saucer-tilted": saucer(135, { tilted: true }),
  "saucer-beside": { ...lanes([12]), balls: ["plunger", "beside"] },
  "saucer-above": { ...lanes([12]), balls: ["plunger", "above"] },
  // From Phase 9 on: look question 5 (09-20).
  "lamps-all": LAMPS_ALL,
  // For `--bench`. Any commit can draw them, but they are no pictures of a finding.
  together: { ...TOGETHER, later: true },
  busiest: { ...BUSIEST, later: true },
  // From Phase 9 on: the glints of a cleared bank, 0.1 s after its last hit, and the ring where
  // ball search gave a ball up, 0.05 s after it (09-15).
  "bank-clear": bank([720, 721, 722], { steps: 12, clear: true }),
  "ball-lost": {
    ...lanes([]),
    balls: [],
    async frame(world) {
      const { EffectsTracker } = await import("/src/render/effects.ts");
      const effects = new EffectsTracker(world.getElements());
      effects.onGiveUp(PLACES.field.x, PLACES.field.y);
      for (let i = 0; i < 6; i++) effects.tick();
      return { ...plate(0.5).frame(), effects };
    },
  },
  "orbit-award": {
    ...lanes([10]),
    // The glint and motes of an orbit up the left lane, 12 steps (0.1 s) after the award.
    async frame() {
      const { EffectsTracker } = await import("/src/render/effects.ts");
      const { PlanckWorld } = await import("/src/physics/planck-world.ts");
      const effects = new EffectsTracker(new PlanckWorld().getElements());
      effects.onOrbit(740);
      for (let i = 0; i < 12; i++) effects.tick();
      return { ...plate(0.5).frame(), effects };
    },
  },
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
  return new Promise((done) => (scene.gray ? grayscale(canvas) : canvas).toBlob(done, "image/png"));
}

/** A copy of the canvas without color: only the brightness of each pixel is left. */
function grayscale(canvas) {
  const copy = document.createElement("canvas");
  copy.width = canvas.width;
  copy.height = canvas.height;
  const ctx = copy.getContext("2d");
  ctx.filter = "grayscale(1)";
  ctx.drawImage(canvas, 0, 0);
  return copy;
}

const FRAMES = 600;
/** Frames before the clock runs, while the browser still compiles. */
const WARM_UP = 120;

/** Time `work` FRAMES times: the median and the 99th percentile (ms). */
async function time(work) {
  const took = [];
  for (let i = -WARM_UP; i < FRAMES; i++) {
    const start = performance.now();
    work();
    if (i >= 0) took.push(performance.now() - start);
    // The browser gets its turn after each frame, as in the game.
    await new Promise((done) => setTimeout(done));
  }
  took.sort((a, b) => a - b);
  const at = (share) => took[Math.ceil(share * FRAMES) - 1].toFixed(2);
  return `median ${at(0.5)} ms, 99th percentile ${at(0.99)} ms`;
}

/**
 * What one frame of `scene` costs. Reading one pixel back makes the browser finish the frame
 * first. A game never reads its canvas, so the number holds a wait that the game does not have;
 * the last pair of numbers says how long that is. The context is that of main.ts, told to stay
 * on the graphics card although it is read.
 */
async function bench(name, scene) {
  const gl = document.createElement("canvas").getContext("webgl");
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  const lines = [`drawn by ${info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown"}`];
  for (const dpr of [1, 2]) {
    const options = { alpha: false, willReadFrequently: false };
    const { canvas, ctx, draw } = await stage(scene, ...WIDE, dpr, options);
    const finish = () => ctx.getImageData(0, 0, 1, 1);
    const both = await time(() => (draw(), finish()));
    const alone = await time(() => (ctx.fillRect(0, 0, 1, 1), finish()));
    const where = `${name} at ${WIDE.join(" x ")}, pixel ratio ${dpr} (${canvas.width} x ${canvas.height})`;
    lines.push(`${where}: ${both}; one pixel and its reading alone: ${alone}`);
  }
  return lines;
}

const query = new URLSearchParams(location.search);
const to = query.get("to");
const asked = query.get("scenes").split(",").filter(Boolean);
const names = [];
const problems = [];
const lines = [];
const timed = query.get("bench");
if (timed) {
  try {
    if (!SCENES[timed]) throw new Error("there is no such scene");
    lines.push(...(await bench(timed, SCENES[timed])));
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
