/**
 * How much a gate or probe really checked (plan 07-06). A soak in which the ball
 * never touches anything finds no escape and would pass, so every gate and probe
 * reports its counts here and fails when one it depends on is zero.
 */

import { BALL_RADIUS_M } from "../physics/constants";
import type { CollisionPartnerKind } from "../physics/types";

/** Ball contacts per element kind. A kind that was never touched is absent. */
export type ContactCounts = Readonly<Partial<Record<CollisionPartnerKind, number>>>;

/** Add `n` contacts of `kind` to `counts` in place. */
export function countContacts(
  counts: Partial<Record<CollisionPartnerKind, number>>,
  kind: CollisionPartnerKind,
  n = 1,
): void {
  counts[kind] = (counts[kind] ?? 0) + n;
}

/**
 * Print `[activity] <label> ball=<radius>: <key>=<count> ...` on one line, then
 * throw unless every key in `required` was counted above zero.
 *
 * `label` is the gate or probe name with an optional `/case`, and no spaces:
 * `scripts/check.mjs` reads the name up to the first `/` or space and fails when
 * a gate or probe printed nothing. `<radius>` is the table ball this run was
 * built with; a proof-box world still uses its own 0.2 m ball.
 */
export function reportActivity(
  label: string,
  counts: Readonly<Record<string, number>>,
  required: readonly string[],
): void {
  const list = Object.entries(counts).map(([key, count]) => `${key}=${count}`);
  console.log(`[activity] ${label} ball=${BALL_RADIUS_M}: ${list.join(" ")}`);

  if (required.length === 0) throw new Error(`${label}: no required activity was named`);
  for (const key of required) {
    const count = counts[key];
    if (count === undefined) throw new Error(`${label}: "${key}" was never counted`);
    if (!Number.isFinite(count) || count <= 0) {
      throw new Error(`${label}: "${key}" is ${count}, so this run proves nothing`);
    }
  }
}
