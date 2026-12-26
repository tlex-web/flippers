/**
 * Pure render-interpolation helpers (RND-02, 05-08). No DOM, no engine.
 *
 * The fixed-step loop keeps a previous/current snapshot pair and an `alpha` in
 * [0, 1) (Gaffer "Fix Your Timestep"); these helpers turn that pair into the
 * state drawn this frame, so balls AND bats move on every render frame at any
 * refresh rate instead of stepping at the 120 Hz physics rate.
 *
 * Allocation rule: nothing is allocated per call except pooled growth of an
 * `out` array when the entity count grows; `out` keeps its identity.
 */

import type { BallState } from "../physics/types";

/** A writable ball state, the pooled element type of `interpolateBalls`' output. */
export type MutableBall = { -readonly [K in keyof BallState]: BallState[K] };

/** Linear interpolation: `a` at t = 0, `b` at t = 1. */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Shortest-arc angle interpolation (rad). The delta is wrapped into [-PI, PI]
 * so a pair that straddles the +/-PI seam lerps through PI, not the long way
 * round through 0.
 */
export function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a;
  if (d > Math.PI) d -= 2 * Math.PI;
  else if (d < -Math.PI) d += 2 * Math.PI;
  return a + d * t;
}

/**
 * Interpolate the balls of two snapshots into the pooled `out`.
 *
 * Each ball of `cur` is lerped in x, y, vx and vy at `alpha` from its own earlier state, found
 * in `prev` by its id. The place in the list says nothing: when a ball is removed, the world
 * moves its last one up, and the ball that is left would stand still for a frame (11 D-31). A
 * ball that `prev` lacks is copied as it is now, so no ghost streak is drawn between two
 * different balls. One that `cur` lacks is not drawn. `radius` and `angle` always come from
 * the current state. `out` has the order of `cur`, grows only when the count grows, and its
 * length ends equal to that of `cur`.
 *
 * A plain nested loop, because it runs on every frame and there are two balls at most.
 */
export function interpolateBalls(
  prev: readonly BallState[],
  cur: readonly BallState[],
  alpha: number,
  out: MutableBall[],
): void {
  while (out.length < cur.length) {
    out.push({ id: 0, x: 0, y: 0, vx: 0, vy: 0, radius: 0, angle: 0 });
  }
  out.length = cur.length;
  for (let i = 0; i < cur.length; i++) {
    const c = cur[i];
    const o = out[i];
    if (!c || !o) continue;
    let p = c;
    for (let k = 0; k < prev.length; k++) {
      const pv = prev[k];
      if (pv && pv.id === c.id) {
        p = pv;
        break;
      }
    }
    o.id = c.id;
    o.x = lerp(p.x, c.x, alpha);
    o.y = lerp(p.y, c.y, alpha);
    o.vx = lerp(p.vx, c.vx, alpha);
    o.vy = lerp(p.vy, c.vy, alpha);
    o.radius = c.radius;
    o.angle = c.angle;
  }
}

/**
 * Index-paired shortest-arc interpolation of angles into the pooled `out`.
 * Entries `prev` lacks take the current angle. `out`'s length ends equal to
 * `cur`'s and it keeps its identity.
 */
export function interpolateAngles(
  prev: readonly number[],
  cur: readonly number[],
  alpha: number,
  out: number[],
): void {
  for (let i = 0; i < cur.length; i++) {
    const c = cur[i] ?? 0;
    const p = prev[i];
    out[i] = p === undefined ? c : lerpAngle(p, c, alpha);
  }
  out.length = cur.length;
}
