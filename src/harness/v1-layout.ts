/**
 * The v1.0 lower table and slingshots, kept as data (08-05). DO NOT EDIT.
 *
 * Copied from `src/table/spec.ts` at commit be2a2e4 (tag v1.0). The failing
 * controls are built on it: the v1.0 hinge holds a small ball, and a check that
 * cannot find that pocket proves nothing about the shipped table. That is why
 * every number here is written out, the mirror axis included, and nothing is
 * read from the table being tuned.
 */

import type { Vec2 } from "../physics/types";
import type { ElementSpec, TableSpec } from "../table/spec";

/** Twice the v1.0 mirror axis (x = 1.45): a right-hand point is this minus x. */
const MIRROR_SUM_X = 2.9;

const mirror = (p: Vec2): Vec2 => ({ x: MIRROR_SUM_X - p.x, y: p.y });

const HINGE: Vec2 = { x: 0.69, y: 5.45 };
const FUNNEL: readonly Vec2[] = [
  { x: 0, y: 4.5 },
  { x: 0.6, y: 5.37 },
];
const TROUGH: readonly Vec2[] = [
  { x: 0.62, y: 5.62 },
  { x: 1.05, y: 6.4 },
];
const SLING: readonly Vec2[] = [
  { x: 0.86, y: 3.85 },
  { x: 0.86, y: 4.6 },
  { x: 0.944, y: 4.102 },
];

const LOWER_TABLE: readonly ElementSpec[] = [
  { id: 120, kind: "wall", path: FUNNEL },
  { id: 121, kind: "wall", path: FUNNEL.map(mirror) },
  { id: 130, kind: "wall", path: TROUGH },
  { id: 131, kind: "wall", path: TROUGH.map(mirror) },
  { id: 0, kind: "flipper", pivot: HINGE, mirror: false, restPose: true },
  { id: 1, kind: "flipper", pivot: mirror(HINGE), mirror: true, restPose: true },
];

const SLINGS: readonly ElementSpec[] = [
  { id: 300, kind: "slingshot", path: SLING, loop: true, kickFace: 2 },
  { id: 301, kind: "slingshot", path: SLING.map(mirror), loop: true, kickFace: 2 },
];

/**
 * `table` with the elements of `parts` in place of its own, by id. Every id and
 * the order stay as they are. Throws when `table` lacks one of the ids, because
 * a control that replaced nothing would test the wrong table.
 */
function replace(table: TableSpec, parts: readonly ElementSpec[]): TableSpec {
  for (const part of parts) {
    if (!table.some((el) => el.id === part.id)) {
      throw new Error(`v1-layout: the table has no element ${part.id} to replace`);
    }
  }
  return table.map((el) => parts.find((part) => part.id === el.id) ?? el);
}

/** `table` with the v1.0 hinges, funnel walls and trough walls. */
export function withV1LowerTable(table: TableSpec): TableSpec {
  return replace(table, LOWER_TABLE);
}

/** `table` with the v1.0 slingshots. */
export function withV1Slings(table: TableSpec): TableSpec {
  return replace(table, SLINGS);
}
