// The scenes that shots.mjs photographs and times. The file runs in the page of a copied
// commit, so its imports are paths in that copy. Made from
// .planning/milestones/v1.1-phases/11-lock-multiball-jackpot/look/scenes.js, whose scenes are all still here, so
// that the phases can be compared.
//
// The scenes of UI-08 and UI-09 use only names that exist at 823fa0b, the last commit with code
// before Phase 10. Every other scene needs a lamp of Phase 10 or 11, or is no picture; it sets
// `later: true` and is drawn only when asked for.

import { BALL_RADIUS_M } from "/src/physics/constants.ts";
import { PlanckWorld } from "/src/physics/planck-world.ts";
import * as effectsModule from "/src/render/effects.ts";
import { LAMP_COUNT, LAMP_SAUCER, LAMP_SAVE, LampTracker } from "/src/render/lamps.ts";
import { MovingParts } from "/src/render/moving-parts.ts";
// As a whole, because 823fa0b has no ring of a jackpot.
import * as particles from "/src/render/particles.ts";
import {
  PARTICLE_STREAK_MIN_M,
  PARTICLE_STREAK_S,
  PARTICLE_STREAK_WIDTH_M,
  TableRenderer,
} from "/src/render/table-renderer.ts";
import { computeView, tableBounds } from "/src/render/view-transform.ts";
import { PLUNGER_REST } from "/src/table/spec.ts";

const { EffectsTracker } = effectsModule;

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
/** The rays of the jackpot, in degrees from straight up and clockwise. */
const RAY_ANGLES_DEG = [30, 90, 150, 210, 270, 330];
/** The stars of First Light. */
const STARS = [22, 23, 24, 25];
/** The goal lamps at the same four places. */
const UNDER_STARS = [GOAL["left-orbit"], GOAL["right-orbit"], GOAL.bank, GOAL.saucer];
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
  /** Beside the right sun, on its other side (11-19). */
  "sun-right": { x: 1.96, y: 3.98 },
  /** At the right side, where a ball counts as out of the chute. */
  aside: { x: 2.3, y: 3.2 },
  /** In the middle of the three bumpers, and just below the line across the left orbit. */
  bumpers: { x: 1.45, y: 2.8 },
  "below-orbit": { x: 0.35, y: 1.81 },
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
  frame: (world) => busy(world),
};

/** The frame of `together`, with the lamps `more` lit besides and with `last` one more effect. */
async function busy(world, { more = [], last } = {}) {
  const effects = new EffectsTracker(world.getElements());
  effects.onKick("bumper", 202, 1, 1.5, 3.5);
  effects.onTarget(722, 1, 0.07, 2.74);
  effects.onBankClear();
  effects.onSaucerCatch();
  effects.shake.kick("left");
  last?.(effects);
  for (let i = 0; i < 3; i++) effects.tick();
  const flashing = [0, 1, 100, 202];
  const lit = [LAMP_SAVE, 9, 10, 11, 12, ...more];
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
}

/**
 * `together` with the lamps `more` lit besides (10 D-38), for `--pairs`. It lights the save ring,
 * the bolt, both orbit arrows and the ring of the saucer by itself.
 */
function togetherWith(more) {
  return {
    ...TOGETHER,
    later: true,
    frame: (world) => busy(world, { more }),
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

/** `scene` with `change` made to the renderer, to see what a saving would bring (11-19). */
const saved = (scene, ...changes) => ({
  ...scene,
  later: true,
  prepare: (renderer) => changes.forEach((change) => change(renderer)),
});

/** A canvas of `width` x `height` device pixels, drawn by `paint`. */
function picture(width, height, paint) {
  const { canvas, ctx } = layers.create(width, height);
  paint(ctx);
  return canvas;
}

/** Savings that were tried. None of them is in the game. */
const SAVINGS = {
  /** The rays are part of the picture of the cup's ring. Holds only while both have one level. */
  rays(renderer) {
    const { lampShapes: shapes, lampLenses: lenses, view } = renderer;
    const [ring, rays] = [LAMP_SAUCER, RAYS].map((lamp) =>
      shapes.findIndex((s) => s.lamp === lamp),
    );
    if (rays !== shapes.length - 1) throw new Error("the rays are not the last lamp");
    const [small, wide] = [lenses[ring], lenses[rays]];
    const px = (m) => Math.round(m * view.scale);
    const canvas = picture(px(wide.w), px(wide.h), (ctx) => {
      ctx.drawImage(small.canvas, px(small.x - wide.x), px(small.y - wide.y));
      ctx.drawImage(wide.canvas, 0, 0);
    });
    renderer.lampLenses = lenses.map((lens, i) => (i === ring ? { ...wide, canvas } : lens));
    renderer.lampShapes = shapes.slice(0, rays);
  },
  /** The glow of a sun is part of its picture, and no longer added to what lies under it. */
  suns(renderer) {
    const { lampLenses: lenses, view } = renderer;
    renderer.lampShapes = renderer.lampShapes.map((s, i) => {
      if (!SUNS.includes(s.lamp)) return s;
      const lens = lenses[i];
      const { scale } = view;
      const left = Math.floor(view.offX + scale * (s.cx - s.haloRadius)) - 1;
      const top = Math.floor(view.offY + scale * (s.haloCy - s.haloRadius)) - 1;
      const size = Math.ceil(2 * scale * s.haloRadius) + 3;
      const canvas = picture(size, size, (ctx) => {
        ctx.setTransform(scale, 0, 0, scale, view.offX - left, view.offY - top);
        ctx.drawImage(lens.canvas, lens.x, lens.y, lens.w, lens.h);
        ctx.globalCompositeOperation = "lighter";
        const r = s.haloRadius;
        const halo = renderer.lampHalos[renderer.lampHaloSlot[i]].canvas;
        ctx.drawImage(halo, s.cx - r, s.haloCy - r, 2 * r, 2 * r);
      });
      const at = { x: (left - view.offX) / scale, y: (top - view.offY) / scale };
      lenses[i] = { canvas, ...at, w: size / scale, h: size / scale };
      return { ...s, haloRadius: 0 };
    });
  },
  /** Only the first ball has a shadow. */
  shadow(renderer) {
    const { drawBallShadows } = renderer;
    renderer.drawBallShadows = (balls, held) =>
      drawBallShadows.call(renderer, balls.slice(0, 1), held);
  },
  /** A spark is a turned rectangle and not a line with round ends, which are 1 to 2 px across. */
  sparks(renderer) {
    const { ctx, view } = renderer;
    renderer.drawSparks = (p, a, kind) => {
      let turned = false;
      for (let i = 0; i < p.capacity; i++) {
        if (p.kind[i] !== kind || !(p.age[i] < p.life[i])) continue;
        const [vx, vy] = [p.vx[i], p.vy[i]];
        const speed = Math.hypot(vx, vy);
        if (!(speed > 0)) continue;
        if (!turned) ctx.fillStyle = ctx.strokeStyle;
        turned = true;
        const f = 1 - p.age[i] / p.life[i];
        const x = p.px[i] + (p.x[i] - p.px[i]) * a;
        const y = p.py[i] + (p.y[i] - p.py[i]) * a;
        const length = Math.max(PARTICLE_STREAK_MIN_M, speed * PARTICLE_STREAK_S);
        const [c, s] = [(view.scale * vx) / speed, (view.scale * vy) / speed];
        const { tx, ty } = renderer;
        ctx.setTransform(c, s, -s, c, tx + view.scale * x, ty + view.scale * y);
        ctx.globalAlpha = f * f;
        // As much area as the round ends have.
        const end = (Math.PI / 8) * PARTICLE_STREAK_WIDTH_M;
        ctx.fillRect(
          -length - end,
          -PARTICLE_STREAK_WIDTH_M / 2,
          length + 2 * end,
          PARTICLE_STREAK_WIDTH_M,
        );
      }
      if (turned) renderer.resetWorld();
    };
  },
  /** The ball is one picture, made on resize. Between two pixels it is a little softer. */
  ball(renderer) {
    const { ctx, view } = renderer;
    const half = Math.ceil(view.scale * (BALL_RADIUS_M + renderer.ballOutlineM)) + 1;
    const { drawBalls } = renderer;
    const canvas = picture(2 * half, 2 * half, (into) => {
      const { tx, ty } = renderer;
      renderer.ctx = into;
      [renderer.tx, renderer.ty] = [half, half];
      renderer.resetWorld();
      const ball = { id: 0, x: 0, y: 0, radius: BALL_RADIUS_M };
      drawBalls.call(renderer, { balls: [ball], movingParts: null, alpha: 0 }, -1);
      renderer.ctx = ctx;
      [renderer.tx, renderer.ty] = [tx, ty];
    });
    const size = (2 * half) / view.scale;
    renderer.drawBalls = ({ balls, movingParts, alpha }, held) => {
      for (const ball of balls) {
        const { x, y } = ball.id === held ? renderer.cupAt : ball;
        const side = size * (movingParts?.ballScale(ball.id, alpha) ?? 1);
        ctx.drawImage(canvas, x - side / 2, y - side / 2, side, side);
      }
    };
  },
};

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
 * Everything that a frame reads of a game besides its rules, made as main.ts makes it (11-19).
 * `feedback` goes into the game, `attach` takes the game, and its world if that is another one, and
 * gives what moves on with each step.
 * The modules are loaded here and not at the top, because 823fa0b does not have all of them.
 */
async function presentation(world) {
  const [cueQueue, observers, flashes, plungers] = await Promise.all([
    import("/src/app/cue-queue.ts"),
    import("/src/sandbox/presentation-observer.ts"),
    import("/src/render/flash.ts"),
    // Since 11-17. Written so that Vite does not look for it in an older commit.
    import(/* @vite-ignore */ new URL("/src/render/plunger-motion.ts", location.href).href).catch(
      () => null,
    ),
  ]);
  const elements = world.getElements();
  const cues = new cueQueue.CueQueue();
  const flash = new flashes.FlashTracker(flashes.maxElementId(elements));
  const effects = new EffectsTracker(elements);
  const feedback = new cueQueue.CueFeedback(cues, flash, effects);
  const attach = (composed, shownWorld = world) => {
    const { session, targets, missions, multiball, plunger, reactive, ...game } = composed;
    feedback.attachMissions(missions);
    feedback.attachMultiball?.(multiball);
    const observer = new observers.PresentationObserver(
      cues,
      flash,
      session,
      plunger,
      elements.find((e) => e.kind === "drain").id,
      game.controller,
      [game.leftFlipperId, game.rightFlipperId],
      effects,
      targets,
      missions,
      multiball,
    );
    const lamps = new LampTracker(reactive, session, targets, missions, multiball);
    const parts = new MovingParts(targets, elements);
    const motion = plungers && new plungers.PlungerMotion(session, plunger);
    return {
      effects,
      /** What the presentation does at the end of each fixed step. */
      afterStep() {
        observer.observe();
        lamps.update();
        parts.update();
        motion?.update();
        effects.tick();
        flash.tick();
        cues.clear();
      },
      /** What a frame shows now. */
      frame() {
        const charge = plunger.getCharge();
        return {
          balls: shownWorld.getBalls().map((ball) => ({ ...ball })),
          flipperAngles: shownWorld.getFlippers().map((f) => f.angle),
          plungerCharge: charge,
          plungerPull: motion?.pullAt(charge, 1) ?? charge,
          lamps,
          flash,
          effects,
          targets,
          movingParts: parts,
          alpha: 1,
        };
      },
    };
  };
  return { elements, feedback, attach };
}

/**
 * A real game, step by step as main.ts plays it: the rules, and everything that a frame reads of
 * them (11-19). `fbcd1d5`, the last code before Phase 11, can play it too, but without a lock.
 * First Light is switched on by name, because it is on by default only since 64635a9.
 */
async function realGame(world) {
  const [compose, spec, physics, { feedback, attach }] = await Promise.all([
    import("/src/harness/compose-game.ts"),
    import("/src/table/spec.ts"),
    import("/src/physics/constants.ts"),
    presentation(world),
  ]);
  // No ball save: a ball that a scene puts somewhere is never sent back.
  const game = compose.composeGame(world, {
    session: { ballSaveSteps: 0 },
    finaleRules: true,
    feedback,
    targetFeedback: feedback,
  });
  const { session, targets, multiball } = game;
  const shown = attach(game);

  const step = ({ start = false, bats = {} } = {}) => {
    game.beforeStep({ ...compose.NO_FLIPPER_EDGES, ...bats }, compose.NO_PLUNGER_EDGES, false, {
      ...compose.NO_GAME_EDGES,
      start,
    });
    world.step(physics.FIXED_DT);
    game.afterStep();
    shown.afterStep();
  };
  const steps = (n) => {
    for (let i = 0; i < n; i++) step();
  };
  const until = (done, what) => {
    for (let i = 0; !done(); i++) {
      if (i > 2400) throw new Error(`never came: ${what}`);
      step();
    }
  };
  const place = (id, { x, y }) => world.holdBall(id, x, y);
  /** Hang ball `id` there, by way of the right side: the straight way can cross the cup. */
  const park = (id, at) => {
    place(id, PLACES.aside);
    step();
    place(id, at);
  };
  /** One step in which the world reports a hard hit on element `elementId` and nothing else. */
  const hit = (elementKind, elementId, ballId = 999) => {
    world.drainEvents = () => {
      delete world.drainEvents;
      return [
        {
          type: elementKind === "flipper" ? "ball-flipper" : "ball-wall",
          ballId,
          elementKind,
          elementId,
          point: { x: 0.07, y: 2.51 },
          center: { x: 0.07 + BALL_RADIUS_M, y: 2.51 },
          normalImpulse: 5 * physics.ballMass(BALL_RADIUS_M),
        },
      ];
    };
    step();
  };
  const cup = spec.RESERVED_SPACE.saucer.center;
  /** Ball `id` falls into the cup. Ends with the step of the catch. */
  const drop = (id) => {
    place(id, { x: cup.x, y: 3.5 });
    step();
    place(id, { x: cup.x, y: cup.y - spec.SAUCER_RADIUS_M - 0.01 });
    step();
    world.releaseBall(id, 0, 2);
    until(() => targets.isHolding(), "a catch");
  };

  step({ start: true });
  const first = session.activeBallId;
  park(first, PLACES.sun);
  steps(60);
  const play = { world, game, first, step, steps, until, park, hit, drop };
  /** Lock the first ball and launch the second one, which then hangs beside a ray. */
  play.startDawn = () => {
    hit("target", 720);
    hit("target", 721);
    steps(20);
    drop(first);
    until(() => session.isBallOnPlunger(), "the second ball");
    steps(40);
    play.second = session.activeBallId;
    place(play.second, PLACES.aside);
    until(() => multiball.isRunning(), "Double Dawn");
    park(play.second, PLACES.ray);
  };
  play.untilAge = (age) =>
    until(() => multiball.getStartAge() >= age, `step ${age} of Double Dawn`);
  /** Both balls in play, the first one beside a sun, long after the sunrise. */
  play.inDawn = () => {
    play.startDawn();
    until(() => !targets.isHolding(), "the eject");
    park(first, PLACES.sun);
    play.untilAge(200);
  };
  play.frame = shown.frame;
  return play;
}

/**
 * The end of `plot`, a piece of a real game (11-19). `beside` names places where one more ball is
 * drawn for comparison. The rules do not know of it.
 */
function played(plot, { beside = [], sizes = [WIDE, NARROW, LOW] } = {}) {
  return {
    later: true,
    sizes,
    balls: [],
    lit: [],
    async frame(world) {
      const play = await realGame(world);
      plot(play);
      const frame = play.frame();
      const ball = { vx: 0, vy: 0, radius: BALL_RADIUS_M, angle: 0 };
      const more = beside.map((name, i) => ({ id: 1000 + i, ...PLACES[name], ...ball }));
      return { ...frame, balls: [...frame.balls, ...more] };
    },
  };
}

/** Both targets that light the first lock are down, and the blink is in its lit half. */
function twoTargets(play) {
  play.hit("target", 720);
  play.hit("target", 721);
  play.steps(15);
}

/**
 * A ball in the cup `steps` steps after the catch that pays the jackpot, the other one beside a
 * ray. Before Phase 11 the same catch pays no jackpot.
 */
const paid = (steps) => (play) => {
  if (play.game.multiball) play.inDawn();
  play.drop(play.first);
  play.steps(steps);
};

/** What `played()` makes of `plot`, with the ring of its jackpot measured in every picture (12-03). */
const payoff = (plot, sizes = [WIDE, LOW]) => ({ ...played(plot, { sizes }), measure: true });

/**
 * A jackpot at the shot `elementId`, 24 steps ago, in a Double Dawn whose balls lie elsewhere
 * (12-03). `shot` is what the player sees of the shot itself. No rule before First Light pays a
 * jackpot there, so the scene tells the effects of it, as the observer does.
 */
const paidAt = (elementId, shot) =>
  payoff((play) => {
    play.inDawn();
    const { effects } = play.frame();
    shot(play, effects);
    effects.onJackpot(elementId);
    // The effects move on at the end of the step that pays, too.
    play.steps(1 + 24);
  });
const orbitShot = (id) => paidAt(id, (_, effects) => effects.onOrbit(id));
const targetShot = (id) => paidAt(id, (play) => play.hit("target", id));

/** The payoff of a jackpot (12-UI-SPEC acceptance 16, and the pictures of before and after). */
const PAYOFFS = {
  "payoff-saucer": payoff(paid(24)),
  "payoff-left-orbit": orbitShot(740),
  "payoff-right-orbit": orbitShot(741),
  "payoff-target-720": targetShot(720),
  "payoff-target-721": targetShot(721),
  "payoff-target-722": targetShot(722),
  "jackpot-paid-4": payoff(paid(4)),
  "jackpot-paid-12": payoff(paid(12)),
  "jackpot-paid-24": payoff(paid(24)),
};

/** The frames of Phase 11, each with a ball beside the suns and the rays (11-19). */
const MOMENTS = {
  "lock-one-of-two": played(
    (play) => {
      play.hit("target", 720);
      play.steps(60);
    },
    { beside: ["sun-right"] },
  ),
  "lock-lit": played(twoTargets, { beside: ["sun-right"] }),
  "ball-locked": played(
    (play) => {
      twoTargets(play);
      play.drop(play.first);
      play.until(() => play.game.session.isBallOnPlunger(), "the second ball");
      play.steps(60);
    },
    { beside: ["sun"] },
  ),
  "sunrise-40": played(
    (play) => {
      play.startDawn();
      play.untilAge(40);
    },
    { beside: ["sun", "sun-right"] },
  ),
  "sunrise-88": played(
    (play) => {
      play.startDawn();
      play.until(() => !play.game.targets.isHolding(), "the eject");
      play.park(play.first, PLACES.sun);
      play.untilAge(88);
    },
    { beside: ["sun-right"] },
  ),
  "jackpot-lit": played((play) => play.inDawn()),
  "jackpot-paid-2": played(paid(2)),
  "jackpot-paid-8": played(paid(8)),
  "jackpot-paid-16": played(paid(16)),
  "jackpot-unlit": played((play) => {
    paid(0)(play);
    play.until(() => !play.game.targets.isHolding(), "the eject");
    play.park(play.first, PLACES.sun);
    // The rays are gone, and the arrows are in the lit half of their blink.
    while (play.game.multiball.getJackpotAge() < 190) play.step();
  }),
  "last-chance": played(
    (play) => {
      play.inDawn();
      play.untilAge(1445);
      play.hit("drain", 600, play.second);
      play.steps(15);
    },
    { beside: ["ray"] },
  ),
};

/**
 * To the top rank, as a mission or a jackpot does it, which lights First Light. Ends in the lit half
 * of the blink of its star.
 */
function lightFinale(play) {
  const { ranks, multiball, session } = play.game;
  // The first switch ends the skill shot, whose chevron blinks until then.
  if (session.getSkillPhase() !== "off") play.hit("bumper", 200);
  play.steps(60);
  while (ranks.promote());
  play.step();
  if (!multiball.firstLight.isLit()) throw new Error("First Light is not lit in this commit");
  play.steps(19);
}

/** The first ball is caught for First Light, and the second one lies on the plunger. */
function catchForFinale(play) {
  lightFinale(play);
  play.drop(play.first);
  play.until(() => play.game.session.isBallOnPlunger(), "the second ball");
  play.second = play.game.session.activeBallId;
  play.steps(30);
}

/** `age` steps after the start of First Light, the second ball beside the star of the right orbit. */
const finaleStarts = (age) => (play) => {
  const { multiball } = play.game;
  catchForFinale(play);
  play.world.holdBall(play.second, PLACES.aside.x, PLACES.aside.y);
  play.until(() => multiball.firstLight.isRunning(), "First Light");
  play.world.holdBall(play.second, PLACES["right-orbit"].x, PLACES["right-orbit"].y);
  play.until(() => multiball.firstLight.getStartAge() >= age, `step ${age} of First Light`);
};

/** First Light 200 steps after its start: one ball beside the star of the bank, one in the bumpers. */
function inFinale(play) {
  finaleStarts(108)(play);
  play.until(() => !play.game.targets.isHolding(), "the eject");
  // Straight there: by way of the right side it would cross the cup.
  play.world.holdBall(play.first, PLACES.bank.x, PLACES.bank.y);
  play.park(play.second, PLACES.bumpers);
  play.until(() => play.game.multiball.firstLight.getStartAge() >= 200, "step 200");
}

/** `age` steps after the end of First Light. */
const finaleEnds = (age) => (play) => {
  const { firstLight } = play.game.multiball;
  inFinale(play);
  while (firstLight.isRunning()) play.step();
  play.until(() => firstLight.getEndAge() >= age, `step ${age} after First Light`);
};

/** A shot of First Light that pays its jackpot by the rules, and `steps` steps after it. */
const finalePays = (steps, shot) => (play) => {
  const { firstLight } = play.game.multiball;
  inFinale(play);
  play.park(play.first, PLACES.saucer);
  const before = firstLight.getJackpots();
  shot(play);
  if (firstLight.getJackpots() !== before + 1) throw new Error("the shot paid no jackpot");
  play.steps(steps);
};

/** The first ball goes up through the left orbit, off a bat, and flies on. Ends on the line. */
function shootLeftOrbit(play) {
  play.park(play.first, PLACES["below-orbit"]);
  play.hit("flipper", 0, play.first);
  play.world.releaseBall(play.first, 0, -5);
  play.steps(2);
}

/** The frames of First Light, each with a ball beside a star (12-14, 12-UI-SPEC acceptance 12). */
const FINALE = {
  "first-light-blinks": played((play) => {
    play.park(play.first, PLACES.saucer);
    lightFinale(play);
  }),
  // A lit lock has to wait too: both suns glow at 0.4.
  "first-light-blinks-lock-lit": played((play) => {
    play.hit("target", 720);
    play.hit("target", 721);
    play.park(play.first, PLACES.saucer);
    lightFinale(play);
  }),
  "first-light-blinks-one-of-two": played((play) => {
    play.hit("target", 720);
    play.park(play.first, PLACES.saucer);
    lightFinale(play);
  }),
  "first-light-waits": played((play) => {
    play.inDawn();
    play.park(play.first, PLACES.saucer);
    lightFinale(play);
  }),
  "first-light-held": played(catchForFinale, { beside: ["saucer"] }),
  ...Object.fromEntries(
    [28, 60, 92, 108].map((age) => [`first-light-start-${age}`, played(finaleStarts(age))]),
  ),
  "first-light-all": played(inFinale),
  // More balls than a game has, so that each star has one beside it.
  "first-light-stars": played(inFinale, { beside: ["left-orbit", "right-orbit", "saucer"] }),
  "first-light-paid-target": payoff(
    finalePays(1 + 24, (play) => play.hit("target", 721)),
    [WIDE, LOW, NARROW],
  ),
  "first-light-paid-orbit": payoff(finalePays(1 + 24, shootLeftOrbit), [WIDE, LOW, NARROW]),
  ...Object.fromEntries(
    [8, 24, 48, 72].map((age) => [`first-light-end-${age}`, played(finaleEnds(age))]),
  ),
  // The Double Dawn that follows, in the lit half of the blink of its arrows.
  "first-light-after": played(finaleEnds(135)),
};

/** A jackpot at the cup. A commit from before 12-03 ignores the id and pays there anyway. */
const payAtCup = (effects) =>
  effects.onJackpot(effects.elements.find((e) => e.kind === "saucer").id);

/** `together` with a jackpot paid at the same moment: the rays, one ring and 12 sparks (11 D-36). */
const TOGETHER_JACKPOT = {
  ...TOGETHER,
  later: true,
  frame: (world) => busy(world, { more: [RAYS], last: payAtCup }),
};

/**
 * `together` with the sunrise at its fullest: the lamps of a real game 101 steps after the start of
 * Double Dawn, when three of its lamps are at full light, a fourth one fades and the rays are lit.
 */
const TOGETHER_SUNRISE = {
  ...TOGETHER,
  later: true,
  async frame(world) {
    const play = await realGame(new PlanckWorld());
    play.startDawn();
    play.untilAge(101);
    const { lamps } = play.frame();
    const dawn = EVERY_LAMP.map((lamp) => lamps.level(lamp, 1));
    const frame = await busy(world);
    const { level } = frame.lamps;
    return {
      ...frame,
      lamps: { ...frame.lamps, level: (lamp) => Math.max(level(lamp), dawn[lamp]) },
    };
  },
};

/**
 * The busiest moment of a multiball (11 D-36): both balls in the bumpers with fresh hits, a jackpot
 * just paid at each of `shots`, the first `lampCount` lamps at full light, both bats up and 160 live
 * particles, which is a full pool. No game holds all of that at once: suns and rays are never lit
 * together, and no star is beside a diamond. So it is an upper bound.
 */
const busiest = ({ lampCount, shots }) => ({
  later: true,
  sizes: [WIDE],
  balls: [],
  lit: [],
  async frame(world) {
    const frame = await busy(world);
    const play = await realGame(new PlanckWorld());
    play.step({ bats: { leftPress: true, rightPress: true } });
    play.steps(30);
    const { flipperAngles } = play.frame();
    const bumpers = world.getElements().filter((e) => e.kind === "bumper");
    // The balls lie at two of the bumpers, up and to the left of the one and right of the other.
    const at = ({ circle: { center, radius } }, turn) => ({
      x: center.x + (radius + BALL_RADIUS_M) * Math.cos(turn),
      y: center.y + (radius + BALL_RADIUS_M) * Math.sin(turn),
    });
    const places = [at(bumpers[0], -2.2), at(bumpers[2], 0.3)];
    const effects = new EffectsTracker(world.getElements());
    for (let i = 0; i < 9; i++) {
      const { x, y } = places[i % 2];
      effects.onKick("bumper", bumpers[i % 3].id, 1, x, y);
      for (let n = 0; n < 2; n++) effects.tick();
    }
    effects.onSaucerCatch();
    const paidBefore = countRings(effects);
    for (const id of shots) effects.onJackpot(id);
    for (let i = 0; i < 3; i++) effects.tick();
    const rings = countRings(effects) - paidBefore;
    if (rings !== shots.length) throw new Error(`${rings} jackpots show, not ${shots.length}`);
    const alive = effects.particles.aliveCount();
    if (alive !== effects.particles.capacity) throw new Error(`only ${alive} live particles`);
    const flashing = [0, 1, 100, ...bumpers.map(({ id }) => id)];
    return {
      ...frame,
      balls: places.map((place, id) => {
        return { id, ...place, vx: 0, vy: 0, radius: BALL_RADIUS_M, angle: 0 };
      }),
      flipperAngles,
      effects,
      flash: { level: (id) => (flashing.includes(id) ? 1 : 0) },
      lamps: { ...frame.lamps, level: (lamp) => (lamp < lampCount ? 1 : 0) },
      targets: resting(0.55),
    };
  },
});
/** The live rings of jackpots. */
const countRings = ({ particles: pool }) =>
  pool.kind.reduce(
    (sum, kind, i) => sum + (kind === particles.RING_JACKPOT && pool.age[i] < pool.life[i] ? 1 : 0),
    0,
  );
/** As it was measured in Phase 11, with the 22 lamps of then, and with the payoff of today. */
const BUSIEST = busiest({ lampCount: 22, shots: [750] });
/** The same for First Light (12 D-38): all lamps, and two jackpots just paid at two shots. */
const FINALE_BUSIEST = busiest({ lampCount: LAMP_COUNT, shots: [750, 740] });

/** The multiball without First Light, for a second set of lamps that knows nothing of it. */
function withoutFinale(multiball) {
  const [no, never] = [() => false, () => -1];
  const firstLight = { isLit: no, isOn: no, isRunning: no, getStartAge: never, getEndAge: never };
  return new Proxy(multiball, {
    get(target, name) {
      if (name === "firstLight") return firstLight;
      const value = target[name];
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

/** Games of the harness that `first-light-played` looks through, and how near a bumper is (m). */
const PLAYED_GAMES = 20;
const NEAR_M = 0.5;

/**
 * Plays game `seed` of the aiming player from Dawnwarden to the end of its First Light, or to step
 * `last`, with everything that a frame shows of it, and tells `look` of each step of First Light. The
 * answer is the frame at the end, and the lamps as they would be without First Light.
 */
async function playFinale(seed, look, last = Infinity) {
  const { playMissionGame } = await import("/src/harness/mission-players.ts");
  // The game makes its world by itself. This one only says what is on the table.
  const { attach, feedback } = await presentation(new PlanckWorld());
  let shown = null;
  let plain = null;
  let step = 0;
  playMissionGame("aiming", seed, {
    lockRules: true,
    finaleRules: true,
    fromDawnwarden: true,
    onStep(game, _, balls) {
      step++;
      const { reactive, session, targets, missions, multiball } = game;
      if (!shown) {
        reactive.feedback = feedback;
        targets.feedback = feedback;
        shown = attach(game, game.controller.world);
        plain = new LampTracker(reactive, session, targets, missions, withoutFinale(multiball));
      }
      shown.afterStep();
      plain.update();
      if (multiball.firstLight.isRunning()) look(step, balls, shown.effects.particles);
    },
    stopWhen: ({ multiball }) => step >= last || multiball.firstLight.getEndCount() > 0,
  });
  return { frame: shown.frame(), plain };
}

/**
 * The step of First Light with the most live particles while both balls are near a bumper, in the
 * first games of the player. They are played here and not looked up, because a browser can play
 * another game than Node does from the same seed: the last digits of its Math functions differ.
 */
async function findFullest() {
  const bumpers = new PlanckWorld().getElements().filter((e) => e.kind === "bumper");
  const isNear = (ball) =>
    bumpers.some(({ circle: { center, radius } }) => {
      const gap = Math.hypot(ball.x - center.x, ball.y - center.y) - radius - ball.radius;
      return gap <= NEAR_M;
    });
  let fullest = { alive: 0 };
  for (let seed = 1; seed <= PLAYED_GAMES; seed++) {
    await playFinale(seed, (step, balls, pool) => {
      const alive = pool.aliveCount();
      if (alive > fullest.alive && balls.length === 2 && balls.every(isNear)) {
        fullest = { alive, seed, step };
      }
    });
  }
  return fullest;
}
let fullest = null;

/**
 * A moment of First Light that exists (12 D-38): the fullest step of the first games. With
 * `light: false` the lamps are those of a Double Dawn at the same moment, without what 12 D-21 adds.
 */
const finalePlayed = ({ light }) => ({
  later: true,
  sizes: [WIDE],
  balls: [],
  lit: [],
  async frame() {
    fullest ??= findFullest();
    const { alive, seed, step } = await fullest;
    const { frame, plain } = await playFinale(seed, () => {}, step);
    if (alive === 0 || frame.effects.particles.aliveCount() !== alive) {
      throw new Error(`game ${seed} was another one the second time`);
    }
    const lamps = light ? frame.lamps : plain;
    const lit = EVERY_LAMP.filter((lamp) => lamps.level(lamp, 1) > 0).length;
    const note =
      `the fullest step of games 1 to ${PLAYED_GAMES} is step ${step} of game ${seed}, ` +
      `with ${alive} live particles; ${lit} lamps lit`;
    return { ...frame, lamps, note };
  },
});

/**
 * `together-jackpot` with the payoff of 9fde6bc: a ring at the cup of half the life, thinner and without a core,
 * and sparks off the ends of the rays with the speed of the sling's. The code of that commit, with
 * its numbers.
 */
const PAYOFF_BEFORE = {
  ...TOGETHER,
  later: true,
  async frame(world) {
    const { FIXED_DT } = await import("/src/physics/constants.ts");
    const cup = world.getElements().find((e) => e.kind === "saucer").circle.center;
    const last = ({ particles: pool }) => {
      pool.emitRing(particles.RING_JACKPOT, cup.x, cup.y, 0.3, 24 * FIXED_DT);
      for (const angle of RAY_ANGLES_DEG) {
        const turn = (angle * Math.PI) / 180;
        const [nx, ny] = [Math.sin(turn), -Math.cos(turn)];
        const at = [cup.x + 0.47 * nx, cup.y + 0.47 * ny, nx, ny, Math.PI / 9];
        const { SLING_SPARK_SPEED_MIN: slow, SLING_SPARK_SPEED_MAX: fast } = effectsModule;
        const { SLING_SPARK_LIFE_MIN: brief, SLING_SPARK_LIFE_MAX: long } = effectsModule;
        for (let k = 0; k < 2; k++) {
          pool.emitSpark(particles.SPARK_JACKPOT, ...at, slow, fast, brief, long);
        }
      }
    };
    return busy(world, { more: [RAYS], last });
  },
  prepare(renderer) {
    if (!renderer.drawJackpotRings) throw new Error("this commit has the old payoff itself");
    renderer.drawJackpotRings = (pool, alpha, share) => {
      if (share === 1) renderer.drawRings(pool, alpha, particles.RING_JACKPOT);
    };
  },
};

/**
 * One scene: the windows it is drawn for (CSS px), where the balls lie, which lamps are
 * lit, with `frame` what else the frame holds, with `prepare` what is done to the renderer, and
 * with `measure` that the ring of a jackpot is measured in it.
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
  // A star stands where a goal lamp does and is never lit beside it. So all lamps are two pictures.
  "lamps-all": lamps(EVERY_LAMP.filter((lamp) => !STARS.includes(lamp))),
  "lamps-all-stars": lamps(EVERY_LAMP.filter((lamp) => !UNDER_STARS.includes(lamp))),
  "lamps-all-rings-stroked": ringsStroked(
    lamps(EVERY_LAMP.filter((lamp) => !STARS.includes(lamp))),
  ),
  // The lamps of Phase 11, each with a ball beside it and the ring of the cup, which is always
  // lit while playing. `dawn-all` is no state of the game: suns and rays are never lit together.
  "lock-suns": lamps([...SUNS, LAMP_SAUCER], { balls: ["plunger", "sun"] }),
  "jackpot-rays": lamps([RAYS, LAMP_SAUCER], { balls: ["plunger", "ray"] }),
  "dawn-all": lamps([...SUNS, RAYS, LAMP_SAUCER, GOAL.saucer], {
    balls: ["plunger", "sun", "ray"],
  }),
  "dawn-dark": lamps([]),
  // The same lamps in a real game (11-19).
  ...MOMENTS,
  // The payoff of a jackpot (12-03).
  ...PAYOFFS,
  // First Light (12-14).
  ...FINALE,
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
  // What a frame of multiball costs (11-19, 11-UI-SPEC acceptance 28).
  "together-jackpot": TOGETHER_JACKPOT,
  "together-sunrise": TOGETHER_SUNRISE,
  // The payoff of a jackpot as it was before 12-03, against `together-jackpot`.
  "together-jackpot-before": PAYOFF_BEFORE,
  "multiball-busiest": BUSIEST,
  // What First Light costs (12-14, 12 D-38). The last two are a pair: what its light adds.
  "first-light-busiest": FINALE_BUSIEST,
  "first-light-played": finalePlayed({ light: true }),
  "first-light-played-plain": finalePlayed({ light: false }),
  // The same with a saving each, and with the first three together.
  "busiest-rays-in-ring": saved(BUSIEST, SAVINGS.rays),
  "busiest-sun-glow-in-picture": saved(BUSIEST, SAVINGS.suns),
  "busiest-one-shadow": saved(BUSIEST, SAVINGS.shadow),
  "busiest-three-savings": saved(BUSIEST, SAVINGS.rays, SAVINGS.suns, SAVINGS.shadow),
  "busiest-ball-baked": saved(BUSIEST, SAVINGS.ball),
  // What the particles and the lamps cost.
  "busiest-no-particles": saved(BUSIEST, (renderer) => {
    renderer.drawParticles = () => {};
  }),
  "busiest-no-lamps": saved(BUSIEST, (renderer) => {
    renderer.drawLamps = () => {};
  }),
  "busiest-sparks-as-rectangles": saved(BUSIEST, SAVINGS.sparks),
  "together-ball-baked": saved(TOGETHER, SAVINGS.ball),
  "ball-baked": saved(MOMENTS["jackpot-paid-8"], SAVINGS.ball),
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
  return { canvas, ctx, draw: () => renderer.draw(frame), frame, view: renderer.view };
}

/** A picture of `scene` for a window of `width` x `height`, and with `measure` a line about it. */
async function photograph(scene, width, height) {
  const { canvas, ctx, draw, frame, view } = await stage(scene, width, height, 1);
  draw();
  const line = scene.measure
    ? measureRing(canvas, ctx, frame.effects.particles, view)
    : (frame.note ?? null);
  return { body: await new Promise((done) => canvas.toBlob(done, "image/png")), line };
}

/**
 * How the ring of a jackpot stands out in the picture (12-UI-SPEC acceptance 16). It is crossed
 * along 360 radii, from 6 px inside its middle line to 6 px outside, in steps of 0.1 px between the
 * four nearest pixels. On each radius the light of the ring is the brightest place within 1 px of
 * the line, and that of the table beside it the mean of 1 to 3 px beyond both edges of the stroke
 * as it is drawn. The contrast is the WCAG ratio of the two, and the width is that of what is
 * brighter than half way between them. Radii that end outside the canvas do not count.
 */
function measureRing(canvas, ctx, pool, view) {
  const i = pool.kind.findIndex(
    (kind, n) => kind === particles.RING_JACKPOT && pool.age[n] < pool.life[n],
  );
  if (i < 0) return "no ring of a jackpot is left";
  const { width, height } = canvas;
  const { data } = ctx.getImageData(0, 0, width, height);
  const linear = (byte) => {
    const c = byte / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const pixel = (x, y) => {
    const at = 4 * (y * width + x);
    return (
      0.2126 * linear(data[at]) + 0.7152 * linear(data[at + 1]) + 0.0722 * linear(data[at + 2])
    );
  };
  /** Relative luminance at a place in device pixels, whose middles are at 0.5. */
  const light = (px, py) => {
    const [x, y] = [px - 0.5, py - 0.5];
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    if (x0 < 0 || y0 < 0 || x0 + 1 >= width || y0 + 1 >= height) return NaN;
    const [u, v] = [x - x0, y - y0];
    const upper = pixel(x0, y0) * (1 - u) + pixel(x0 + 1, y0) * u;
    return upper * (1 - v) + (pixel(x0, y0 + 1) * (1 - u) + pixel(x0 + 1, y0 + 1) * u) * v;
  };
  const t = pool.age[i] / pool.life[i];
  const [cx, cy] = [view.offX + view.scale * pool.x[i], view.offY + view.scale * pool.y[i]];
  const radius = view.scale * pool.size[i] * (1 + t);
  // The width of the stroke, before 12-03 and since.
  const isNew = pool.life[i] > 0.3;
  const half = (view.scale * (isNew ? 0.05 - 0.03 * t : 0.02 - 0.014 * t)) / 2;
  const contrasts = [];
  const widths = [];
  /** Where it does not reach 3, in degrees from straight up, clockwise. */
  const weak = [];
  for (let degrees = 0; degrees < 360; degrees++) {
    const turn = (degrees * Math.PI) / 180;
    const [dx, dy] = [Math.sin(turn), -Math.cos(turn)];
    const across = Array.from({ length: 121 }, (_, n) => {
      const off = (n - 60) / 10;
      return { off, light: light(cx + (radius + off) * dx, cy + (radius + off) * dy) };
    });
    if (across.some((p) => Number.isNaN(p.light))) continue;
    const ring = Math.max(...across.filter((p) => Math.abs(p.off) <= 1).map((p) => p.light));
    const beside = across.filter((p) => Math.abs(p.off) >= half + 1 && Math.abs(p.off) <= half + 3);
    const table = beside.reduce((sum, p) => sum + p.light, 0) / beside.length;
    const contrast = (ring + 0.05) / (table + 0.05);
    contrasts.push(contrast);
    if (contrast < 3) weak.push(degrees);
    const isRing = (n) => across[n].light > (ring + table) / 2;
    // From the brightest place on, outward to both sides.
    let from = across.findIndex((p) => Math.abs(p.off) <= 1 && p.light === ring);
    let to = from;
    while (from > 0 && isRing(from - 1)) from--;
    while (to < 120 && isRing(to + 1)) to++;
    widths.push((to - from + 1) / 10);
  }
  const share = 100 * (1 - weak.length / contrasts.length);
  const runs = weak.filter((d) => !weak.includes(d - 1));
  const where = runs.map((from) => {
    let end = from;
    while (weak.includes(end + 1)) end++;
    return end === from ? `${from}` : `${from}-${end}`;
  });
  const low = (list) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 10)];
  return [
    `ring at age ${(pool.age[i] * 120).toFixed(0)} of ${(pool.life[i] * 120).toFixed(0)}, radius ${radius.toFixed(1)} px, stroke ${(2 * half).toFixed(2)} px,`,
    `${contrasts.length} of 360 radii: width ${middle(widths).toFixed(1)} px (a tenth below ${low(widths).toFixed(1)}),`,
    `contrast ${middle(contrasts).toFixed(1)} (a tenth below ${low(contrasts).toFixed(1)}),`,
    `at least 3 on ${share.toFixed(0)} % of the ring`,
    where.length > 0 ? `and not at ${where.join(", ")} degrees` : "",
  ]
    .filter(Boolean)
    .join(" ");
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
    const { canvas, ctx, draw, frame } = await stage(scene, ...WIDE, dpr, TIMED);
    if (dpr === 1 && frame.note) lines.push(`${name}: ${frame.note}`);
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
      const { ctx, draw, frame } = await stage(sceneOf(name), ...WIDE, dpr, TIMED);
      if (dpr === 1 && frame.note) lines.push(`${name}: ${frame.note}`);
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
      ...(pairs.length > 0 ? await comparePairs(pairs) : await bench(timed, sceneOf(timed))),
    );
    names.push(timed);
  } catch (error) {
    problems.push(`${timed}: ${error.message}`);
  }
}
/** Names that will be timed later: only whether there are such scenes (12-14). */
const check = query.get("check")?.split(",").filter(Boolean) ?? [];
for (const name of check) {
  if (sceneOf(name)) names.push(name);
  else problems.push(`${name}: there is no such scene`);
}
for (const name of timed || check.length > 0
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
      const { body, line } = await photograph(scene, width, height);
      if (line) lines.push(`${picture}: ${line}`);
      await fetch(to + picture, { method: "POST", body });
    }
  } catch (error) {
    problems.push(`${name}: ${error.message}`);
  }
}
await fetch(`${to}report`, { method: "POST", body: JSON.stringify({ names, problems, lines }) });
