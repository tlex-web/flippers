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
};

/**
 * What a frame reads of the new targets when nothing moves: the plate at an angle in turns
 * and a bank that stands. A renderer from before Phase 9 ignores it.
 */
function resting(turns = 0.5) {
  return {
    getSpinnerAngle: () => turns,
    getPreviousSpinnerAngle: () => turns,
    isTargetUp: () => true,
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
      movingParts: { spinnerOutline: () => outline ?? 0, targetOut: () => 1 },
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

/** Draw one frame of `scene` for a window of `width` x `height` on a canvas of its own. */
async function draw(scene, width, height) {
  const world = new PlanckWorld();
  const canvas = document.createElement("canvas");
  const renderer = new TableRenderer(canvas, canvas.getContext("2d"), layers, world);
  renderer.resize(computeView(tableBounds(world.getElements()), width, height, 1));
  renderer.draw({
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
    },
    flash: null,
    targets: resting(),
    alpha: 0,
    ...(await scene.frame?.(world)),
  });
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

const query = new URLSearchParams(location.search);
const to = query.get("to");
const asked = query.get("scenes").split(",").filter(Boolean);
const names = [];
const problems = [];
for (const name of asked.length > 0
  ? asked
  : Object.keys(SCENES).filter((n) => !SCENES[n].later)) {
  try {
    const scene = SCENES[name];
    if (!scene) throw new Error("there is no such scene");
    for (const [width, height] of scene.sizes) {
      const picture = `${name}-${width}x${height}`;
      names.push(picture);
      await fetch(to + picture, { method: "POST", body: await draw(scene, width, height) });
    }
  } catch (error) {
    problems.push(`${name}: ${error.message}`);
  }
}
await fetch(`${to}report`, { method: "POST", body: JSON.stringify({ names, problems }) });
