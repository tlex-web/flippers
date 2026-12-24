/**
 * The approved table as data: every resolved element and every rule value, as text
 * and in an exact comparison (08-REVIEW WR-02). Pure: this file never touches the disk.
 *
 * The recordings hold only what a ball touched. A part that no recorded ball meets
 * could move without changing them, so its place is stored here.
 */

import * as TUNING from "../game/tuning";
import { resolve } from "../table/resolve";
import { TABLE_SPEC, type TableSpec } from "../table/spec";

/**
 * Parts by name: `element <id>` for a resolved element of the table, and
 * `value <NAME>` for an export of `src/game/tuning.ts`.
 */
export type TableParts = ReadonlyMap<string, unknown>;

/** The stored table: the parts, and the ball radius (meters) they were resolved for. */
export interface ApprovedTable {
  readonly ballRadius: number;
  readonly parts: TableParts;
}

/** The parts of a table and its rule values. By default those the game plays with. */
export function tableParts(
  spec: TableSpec = TABLE_SPEC,
  values: Readonly<Record<string, unknown>> = TUNING,
): TableParts {
  return new Map<string, unknown>([
    ...resolve(spec).map((el) => [`element ${el.id}`, el] as const),
    ...Object.entries(values).map(([name, value]) => [`value ${name}`, value] as const),
  ]);
}

/**
 * One JSON line with the ball radius and the number of parts, then one line per part.
 * Throws when a part would not read back exactly: JSON has no -0, NaN or Infinity.
 */
export function encodeApprovedTable(table: ApprovedTable): string {
  const lines: unknown[] = [
    { ballRadius: table.ballRadius, parts: table.parts.size },
    ...table.parts,
  ];
  const text = `${lines.map((line) => JSON.stringify(line)).join("\n")}\n`;
  const lost = comparePart("table", [...table.parts], [...decodeApprovedTable(text).parts]);
  if (lost.length > 0) throw new Error(`approved table: cannot be stored exactly: ${lost[0]}`);
  return text;
}

/** Read the stored table back. Throws on anything that is not the whole file. */
export function decodeApprovedTable(text: string): ApprovedTable {
  const [head, ...lines] = text.trimEnd().split("\n");
  if (!head) throw new Error("approved table: the text is empty");
  const { ballRadius, parts: count } = JSON.parse(head) as { ballRadius: number; parts: number };
  const parts = new Map(lines.map((line) => JSON.parse(line) as [string, unknown]));
  if (count === 0 || parts.size !== count || lines.length !== count) {
    throw new Error(`approved table: ${lines.length} parts, but the first line says ${count}`);
  }
  return { ballRadius, parts };
}

/**
 * What became different, one line per part, each starting with the part's name. Empty
 * when every approved part is still there and holds the same doubles. A part that is
 * new is no difference.
 */
export function changedParts(approved: TableParts, now: TableParts): string[] {
  return [...approved].flatMap(([name, was]) => {
    if (!now.has(name)) return [`${name} is missing`];
    const found = comparePart("", was, now.get(name));
    const more = found.length > SHOWN ? `, and ${found.length - SHOWN} more` : "";
    return found.length > 0 ? [`${name} changed: ${found.slice(0, SHOWN).join(", ")}${more}`] : [];
  });
}

/**
 * Throw unless `text`, a stored table that is there already, is whole and is just the text
 * of `now` (R1-IN-13). Stricter than `changedParts`: a part that is new counts too.
 */
export function requireSameTable(text: string, now: ApprovedTable): void {
  const kept = decodeApprovedTable(text);
  if (text.replace(/\r\n/g, "\n") === encodeApprovedTable(now)) return;
  const found = changedParts(kept.parts, now.parts);
  for (const name of now.parts.keys()) if (!kept.parts.has(name)) found.push(`${name} is new`);
  if (kept.ballRadius !== now.ballRadius) found.push(`the ball radius was ${kept.ballRadius}`);
  throw new Error(
    `approved table: the kept file differs from today's table: ${found.join("; ") || "its text"}`,
  );
}

/** How many differences of one part are spelled out. */
const SHOWN = 4;

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

/**
 * Every difference between two values, by path. `Object.is` decides, so one
 * representable double away counts.
 *
 * A field that is new counts only when it says something: `resolve()` gives every
 * element every field, so a field for a new kind of target appears as null or false on
 * all the approved elements too.
 */
function comparePart(path: string, was: unknown, now: unknown): string[] {
  if (!isObject(was) || !isObject(now) || Array.isArray(was) !== Array.isArray(now)) {
    if (Object.is(was, now)) return [];
    return [`${path && `${path} `}was ${show(was)}, now ${show(now)}`];
  }
  const at = (key: string): string => (path ? `${path}.${key}` : key);
  const found = Object.entries(was).flatMap(([key, value]) =>
    comparePart(at(key), value, now[key]),
  );
  for (const [key, value] of Object.entries(now)) {
    if (key in was || value === undefined || value === null || value === false) continue;
    found.push(`${at(key)} is new: ${show(value)}`);
  }
  return found;
}

function show(value: unknown): string {
  return Object.is(value, -0) ? "-0" : (JSON.stringify(value) ?? String(value));
}
