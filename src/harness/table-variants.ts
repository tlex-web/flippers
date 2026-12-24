/**
 * Tables made from another one by leaving elements out (09 D-27). Pure. The replays
 * and the controls play on them.
 */

import type { Vec2 } from "../physics/types";
import {
  RESERVED_SPACE,
  TABLE_SPEC,
  V11_TABLE_SPEC,
  type ElementSpec,
  type TableSpec,
} from "../table/spec";

/**
 * `table` without the elements with these ids, in the same order. Throws when an id
 * is not on the table, because a variant that left nothing out would test the wrong
 * table.
 */
export function withoutElements(table: TableSpec, ids: readonly number[]): TableSpec {
  for (const id of ids) {
    if (!table.some((el) => el.id === id)) {
      throw new Error(`table-variants: the table has no element ${id} to leave out`);
    }
  }
  return table.filter((el) => !ids.includes(el.id));
}

/**
 * The shipped table reduced to the approved elements plus every element of the named
 * `kinds`, in the shipped order (09-07). A probe of one new part plays on it, so that the
 * parts of later plans do not change its balls. Throws on a kind that adds nothing.
 */
export function approvedPlus(kinds: readonly ElementSpec["kind"][]): TableSpec {
  const approved = new Set(V11_TABLE_SPEC.map((el) => el.id));
  for (const kind of kinds) {
    if (!TABLE_SPEC.some((el) => el.kind === kind && !approved.has(el.id))) {
      throw new Error(`table-variants: the table has no new ${kind}`);
    }
  }
  return TABLE_SPEC.filter((el) => approved.has(el.id) || kinds.includes(el.kind));
}

/**
 * The eight states of the drop bank, each as the ids of the targets that are down, from all
 * standing to all down (09-13, D-29).
 */
export const TARGET_STATES: readonly (readonly number[])[] = [
  [],
  [720],
  [721],
  [720, 721],
  [722],
  [720, 722],
  [721, 722],
  [720, 721, 722],
];

/** The name of a state in test titles and activity lines: `up`, `720-722-down`. */
export function stateName(down: readonly number[]): string {
  return down.length === 0 ? "up" : `${down.join("-")}-down`;
}

/**
 * `table` with these drop targets down. A probe that builds its own world has no rules to
 * drop one, and a fallen target is no obstacle, so it is left out. Throws on any other id.
 */
export function withTargetsDown(ids: readonly number[], table: TableSpec = TABLE_SPEC): TableSpec {
  for (const id of ids) {
    if (!table.some((el) => el.id === id && el.kind === "target")) {
      throw new Error(`table-variants: ${id} is no drop target of the table`);
    }
  }
  return withoutElements(table, ids);
}

/** Every drop target down. */
export const ALL_DOWN: readonly number[] = [720, 721, 722];

/**
 * How near the wall (x, m) a ball's center only comes where a target is down. A standing
 * one keeps the 0.10 m ball at 0.17 m, or 0.168 m at the bevels.
 */
const BEHIND_X_M = 0.15;

/**
 * Whether one of `balls` is where a standing target would be in its way (09-13). A soak with
 * the bank down counts these steps, to prove that its ball was ever there.
 */
export function isBehindBank(balls: readonly Readonly<Vec2>[]): boolean {
  const { minY, maxY } = RESERVED_SPACE.dropBank;
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (b && b.x < BEHIND_X_M && b.y > minY && b.y < maxY) return true;
  }
  return false;
}

/** Whether a ball bounces off it. A mount is no wall: its bat is built apart from it. */
const isSolid = (el: ElementSpec): boolean =>
  el.kind !== "flipper" && !("sensor" in el && el.sensor === true);

/**
 * `table` without its new solid parts: every solid whose id the approved table does
 * not have. What stays is the approved table plus the new sensors, and those may not
 * change the path of any ball.
 */
export function withoutNewSolids(table: TableSpec = TABLE_SPEC): TableSpec {
  const approved = new Set(V11_TABLE_SPEC.map((el) => el.id));
  return withoutElements(
    table,
    table.filter((el) => isSolid(el) && !approved.has(el.id)).map((el) => el.id),
  );
}
