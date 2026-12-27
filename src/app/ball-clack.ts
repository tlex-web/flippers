/**
 * BallClack (plan 11-15, D-30, 11-UI-SPEC "Rules"): two balls that hit each other are heard.
 *
 * No rule knows of such a hit, so the click comes straight off the collision bus, in the form of
 * `ContactFlash`: a contact of kind `"ball"` that changes the speed of a ball by at least
 * `CLACK_MIN_SPEED` pushes one `"ballClack"`, with the strength of a bumper hit of that size. After
 * a click there is none for `CLACK_WAIT_STEPS` steps, because two balls that lie together or run
 * down a lane side by side would rattle. A hit on the ball in the cup is one of them.
 *
 * It asks for no game state: on a tilted table the balls still meet. It has nothing but the cues,
 * so there is no spark, no flash and no shake.
 *
 * Bus contract: construct it once at the composition root; the constructor registers the listener.
 * The listener copies scalars out of the pooled record, never retains it, never allocates and
 * never touches the world. Call `tick()` once per fixed step, after the dispatch.
 */

import { BALL_RADIUS_M, ballMass } from "../physics/constants";
import type { CollisionEvent } from "../physics/types";
import type { CollisionRouter } from "./collision-router";
import { impulseStrength, type CueQueue } from "./cue-queue";

/** The smallest change of a ball's speed that clicks (m/s). */
export const CLACK_MIN_SPEED = 1;

/** Fixed steps from one click to the next at the earliest (0.1 s). */
export const CLACK_WAIT_STEPS = 12;

const BALL_MASS = ballMass(BALL_RADIUS_M);

/** Element id of a cue that belongs to no table element. */
const NO_ELEMENT = -1;

export class BallClack {
  private readonly cues: Pick<CueQueue, "push">;
  /** Steps until the next click may come, 0 when it may. */
  private wait = 0;

  constructor(router: Pick<CollisionRouter, "register">, cues: Pick<CueQueue, "push">) {
    this.cues = cues;
    router.register(this.onEvent);
  }

  /** One fixed step is over. */
  tick(): void {
    if (this.wait > 0) this.wait--;
  }

  private readonly onEvent = (e: CollisionEvent): void => {
    if (e.elementKind !== "ball" || this.wait > 0) return;
    const impulse = e.normalImpulse;
    // NaN fails this comparison, so a corrupt impulse is silent.
    if (!(impulse >= CLACK_MIN_SPEED * BALL_MASS)) return;
    this.wait = CLACK_WAIT_STEPS;
    this.cues.push("ballClack", NO_ELEMENT, impulseStrength(impulse, BALL_MASS));
  };
}
