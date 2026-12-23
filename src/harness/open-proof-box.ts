/**
 * The proof box without its thin interior wall (id 3, y = 2.0, x 0.2-0.8), and
 * worlds in it that remember what their ball touched first.
 *
 * That wall sits just above the left bat. It stops a ball dropped at the bat, so
 * a fling at the bat tested the wall instead (07-06), and it is in the way of a
 * ball the bat launches (04-09). PROOF_BOX_SPEC itself stays as it is.
 */

import { PlanckWorld } from "../physics/planck-world";
import type { CollisionEvent } from "../physics/types";
import { PROOF_BOX_SPEC, PROOF_BOX_WORLD } from "../table/spec";
import type { TableSpec } from "../table/spec";
import type { SoakConfig } from "./soak";

export const OPEN_PROOF_BOX: TableSpec = PROOF_BOX_SPEC.filter((el) => el.id !== 3);

/** A world that remembers what its ball touched first. */
class FirstContactWorld extends PlanckWorld {
  firstContact: CollisionEvent["elementKind"] | null = null;

  override drainEvents(): readonly CollisionEvent[] {
    const events = super.drainEvents();
    this.firstContact ??= events[0]?.elementKind ?? null;
    return events;
  }
}

/**
 * Soak worlds in the open box, with the box's own 0.2 m ball unless `ballRadius`
 * asks for another. `batFirst` counts
 * the cases whose first contact was a bat. A test that flings the ball at a bat
 * must see that in every case, or something else slowed the ball down first.
 */
export function openBoxWorlds(options: {
  readonly subStepping: boolean;
  readonly ballRadius?: number;
}): {
  readonly makeWorld: NonNullable<SoakConfig["makeWorld"]>;
  batFirst(): number;
} {
  const worlds: FirstContactWorld[] = []; // one per case
  return {
    makeWorld: ({ bullet }) => {
      const world = new FirstContactWorld({
        ...PROOF_BOX_WORLD,
        table: OPEN_PROOF_BOX,
        ballRadius: options.ballRadius ?? PROOF_BOX_WORLD.ballRadius,
        bullet,
        subStepping: options.subStepping,
      });
      worlds.push(world);
      return world;
    },
    batFirst: () => worlds.filter((world) => world.firstContact === "flipper").length,
  };
}
