/**
 * What every replay shares: the real `FixedStepLoop` driven in render frames of a given
 * length, and the number that stands for a game state in a row. Moved out of
 * `replay-scenarios.ts` in 09-22, because `full-table-game.ts` needs both.
 */

import type { GameState } from "../game/game-session";
import type { PhysicsWorld } from "../physics/types";
import { FixedStepLoop } from "../sim/loop";

/** The `state` column holds an index in this list. Append only: the order is stored. */
const GAME_STATES: readonly GameState[] = ["game-over", "playing", "tilted", "bonus"];

export function stateIndex(state: GameState): number {
  const i = GAME_STATES.indexOf(state);
  if (i < 0) throw new Error(`no recorded index for game state "${state}"`);
  return i;
}

/** Give up on a replay that has not finished after this many fixed steps, unless it may be longer. */
const STEP_CAP = 20_000;

/**
 * Drive `world` through the real `FixedStepLoop` in render frames of `frameMs`.
 * `before` and `after` get the 0-based fixed-step index; `after` returns false
 * after the last step it wants. A frame may hold more fixed steps than are left:
 * the hooks are not called for those, so the rows do not depend on the rate.
 *
 * `stepCap` is for a game that is longer than the others (12-13). It decides only when to give up,
 * so no row depends on it.
 */
export function drive(
  world: PhysicsWorld,
  frameMs: number,
  before: (step: number) => void,
  after: (step: number) => boolean,
  stepCap = STEP_CAP,
): void {
  const loop = new FixedStepLoop(world);
  let step = 0;
  let running = true;
  while (running) {
    // Turned around, so that NaN stops it too.
    if (!(step <= stepCap)) throw new Error(`replay did not finish within ${stepCap} fixed steps`);
    loop.advance(
      frameMs,
      () => {
        if (running) before(step);
      },
      () => {
        if (!running) return;
        running = after(step);
        step++;
      },
    );
  }
}
