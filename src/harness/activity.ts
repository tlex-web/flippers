/**
 * How much a gate or probe really checked (plan 07-06). A soak in which the ball
 * never touches anything finds no escape and would pass, so every gate and probe
 * reports its counts here and fails when one it depends on is zero.
 */

import { BALL_RADIUS_M } from "../physics/constants";
import type { CollisionEvent, CollisionPartnerKind, Vec2 } from "../physics/types";

/** An element kind, or one bat by its id: `flipper0` is the left one, `flipper1` the right. */
export type ContactKey = CollisionPartnerKind | `flipper${number}`;

/** Contact counts while they are being added up. */
export type ContactTally = Partial<Record<ContactKey, number>>;

/**
 * Ball contacts per element kind, plus one count per bat. `flipper` is the sum of
 * the bats. Anything that was never touched is absent.
 */
export type ContactCounts = Readonly<ContactTally>;

/** Add one collision event to `counts` in place: its kind, and for a bat its id too. */
export function countContact(
  counts: ContactTally,
  event: Pick<CollisionEvent, "elementKind" | "elementId">,
): void {
  counts[event.elementKind] = (counts[event.elementKind] ?? 0) + 1;
  if (event.elementKind !== "flipper") return;
  const bat: ContactKey = `flipper${event.elementId}`;
  counts[bat] = (counts[bat] ?? 0) + 1;
}

/** Add every count of `more` to `counts` in place. */
export function addContacts(counts: ContactTally, more: ContactCounts): void {
  for (const [key, n] of Object.entries(more) as [ContactKey, number][]) {
    counts[key] = (counts[key] ?? 0) + n;
  }
}

/** What a run was made with. Printed before the counts, never required. */
export interface RunSetup {
  /** Radius (meters) of the ball that was really simulated. */
  readonly ballRadius: number;
  /** Soaks: the highest launch speed (m/s), and the seed every case came from. */
  readonly launchSpeed?: number;
  readonly seed?: number;
  /** Soaks: how many cases really ran, so that `sweptCases` can be read against it. */
  readonly cases?: number;
  /**
   * Soaks: the point (m) that a third of the launches aim at. It is the middle of the
   * shortest wall, so a new part of the table can move it (R1-IN-09).
   */
  readonly aim?: Vec2;
}

/** The setup of a run on the table, with the table's own ball. */
const TABLE_RUN: RunSetup = { ballRadius: BALL_RADIUS_M };

/**
 * Print `[activity] <label> ball=<radius>: <key>=<count> ...` on one line, then
 * throw unless every key in `required` was counted above zero. A soak also names
 * its `speed=`, `seed=`, `cases=` and `aim=` before the colon, so a weakened run shows.
 *
 * `label` is the gate or probe name with an optional `/case`, and no spaces:
 * `scripts/check.mjs` reads the name up to the first `/` or space and fails when
 * a gate or probe printed nothing. A run that may use another ball than the
 * table's (every soak, every proof-box world) must pass its own `setup`.
 */
export function reportActivity(
  label: string,
  counts: Readonly<Record<string, number>>,
  required: readonly string[],
  setup: RunSetup = TABLE_RUN,
): void {
  const list = Object.entries(counts).map(([key, count]) => `${key}=${count}`);
  const { ballRadius, launchSpeed, seed, cases, aim } = setup;
  let run = `ball=${ballRadius}`;
  if (launchSpeed !== undefined) run += ` speed=${launchSpeed}`;
  if (seed !== undefined) run += ` seed=${seed}`;
  if (cases !== undefined) run += ` cases=${cases}`;
  if (aim !== undefined) run += ` aim=${aim.x.toFixed(3)},${aim.y.toFixed(3)}`;
  console.log(`[activity] ${label} ${run}: ${list.join(" ")}`);

  if (required.length === 0) throw new Error(`${label}: no required activity was named`);
  for (const key of required) {
    const count = counts[key];
    if (count === undefined) throw new Error(`${label}: "${key}" was never counted`);
    if (!Number.isFinite(count) || count <= 0) {
      throw new Error(`${label}: "${key}" is ${count}, so this run proves nothing`);
    }
  }
}
