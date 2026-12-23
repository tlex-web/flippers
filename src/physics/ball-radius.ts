/**
 * Reads the build setting `VITE_BALL_RADIUS_M`, the radius (meters) of the ball
 * the table is played with.
 *
 * This file has no imports and no `import.meta`, because vite.config.ts loads it
 * in Node to stop a bad value before the dev server or a build starts.
 */

/**
 * The radius without the setting: the ball that ships. The user picked it by
 * playing builds at 0.12, 0.10 and 0.09 m in Phase 8, and the lower table and the
 * chute are built around it (`src/table/spec.ts`). It is not v1.0's radius or the
 * proof box's.
 */
export const DEFAULT_BALL_RADIUS_M = 0.1;

/**
 * The smallest radius the setting accepts, and the smallest one the table was
 * checked for. At 0.08 m two balls in the chute already lean too far, and at 0.05 m
 * the table traps balls (08-REVIEW-ROUND1 R1-WR-01).
 */
export const BALL_RADIUS_MIN_M = 0.09;

/**
 * The largest radius the setting accepts. It is the largest one the table was
 * built and checked for: the lower table does not fit a much larger ball. From
 * 0.15 m on a ball can wedge between the funnel wall and the slingshot.
 */
export const BALL_RADIUS_MAX_M = 0.12;

/**
 * The radius for the raw text of the setting. Only `undefined` means "unset". A
 * blank text throws like any other bad value: `Number("")` is 0, and a blank
 * setting is usually a typo in a script.
 */
export function parseBallRadius(raw: string | undefined): number {
  if (raw === undefined) return DEFAULT_BALL_RADIUS_M;
  const radius = raw.trim() === "" ? NaN : Number(raw);
  // Written so that NaN fails it too.
  if (!(radius >= BALL_RADIUS_MIN_M && radius <= BALL_RADIUS_MAX_M)) {
    throw new Error(
      `VITE_BALL_RADIUS_M must be a number from ${BALL_RADIUS_MIN_M} to ${BALL_RADIUS_MAX_M} (metres), got "${raw}".`,
    );
  }
  return radius;
}
