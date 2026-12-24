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
};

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
      targets: { getSpinnerAngle: () => turns, getPreviousSpinnerAngle: () => turns },
      movingParts: { spinnerOutline: () => outline ?? 0 },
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
 * One scene: the windows it is drawn for (CSS px), where the balls lie, which lamps are
 * lit, and the age of the save's kick in fixed steps (-1 for none).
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
    alpha: 0,
    ...(await scene.frame?.(world)),
  });
  return new Promise((done) => canvas.toBlob(done, "image/png"));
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
