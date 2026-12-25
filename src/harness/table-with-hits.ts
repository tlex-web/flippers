import { BALL_RADIUS_M, ballMass } from "../physics/constants";
import { PlanckWorld } from "../physics/planck-world";
import type { BallId, CollisionEvent, Vec2 } from "../physics/types";

/**
 * The real table, which can also report hits that no ball made: what is pushed to `hits` comes
 * with the next batch of the bus, behind the real contacts. For tests that need one certain hit
 * on one certain step.
 */
export class TableWithHits extends PlanckWorld {
  readonly hits: CollisionEvent[] = [];

  override drainEvents(): readonly CollisionEvent[] {
    return [...super.drainEvents(), ...this.hits.splice(0)];
  }
}

/** The id of a ball that is on no table. */
const NOBODY: BallId = 999;

/** A hit at 5 m/s as the engine reports it, by default of a ball that is not on the table. */
export function madeUpHit(
  elementKind: CollisionEvent["elementKind"],
  elementId: number,
  point: Vec2 = { x: 1, y: 1 },
  ballId: BallId = NOBODY,
): CollisionEvent {
  return {
    type: elementKind === "flipper" ? "ball-flipper" : "ball-wall",
    ballId,
    elementKind,
    elementId,
    point,
    center: { x: point.x + BALL_RADIUS_M, y: point.y },
    normalImpulse: 5 * ballMass(BALL_RADIUS_M),
  };
}
