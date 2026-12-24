/**
 * Tables made from another one by leaving elements out (09 D-27). Pure. The replays
 * and the controls play on them.
 */

import { TABLE_SPEC, V11_TABLE_SPEC, type ElementSpec, type TableSpec } from "../table/spec";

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
