/**
 * Exact replay recordings: text in and out, and the bit-for-bit comparison
 * (MAINT-01/MAINT-02, plan 07-01). Pure: this file never touches the disk.
 *
 * Format: `# key=value` header lines, then one line per row with comma-separated
 * cells. A cell is the shortest decimal that reads back as the same double, `-0`
 * for negative zero and `NaN` for NaN. A cell whose text equals the cell above it
 * is left blank, which keeps slow-moving columns small.
 *
 * Nothing here is lenient. A missing, cut-off or malformed recording throws, so
 * a comparison can never pass because there was nothing to compare.
 */

/** One stored replay: named columns of doubles, one row per recorded step. */
export interface Recording {
  readonly scenario: string;
  /** What it was recorded on; must hold every key in `REQUIRED_META`. */
  readonly meta: Readonly<Record<string, string>>;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly number[])[];
}

/** One differing field. Text when the shape differs, `undefined` for an absent cell. */
export interface FieldDifference {
  readonly column: string;
  readonly expected: number | string | undefined;
  readonly actual: number | string | undefined;
}

/** The first differing row (0-based; -1 when the column lists differ). */
export interface RecordingDifference {
  readonly row: number;
  readonly fields: readonly FieldDifference[];
}

/** What every v1.0 recording was made on. Anything else is not v1.0 play. */
export const V1_META = { planck: "1.5.0", vite: "8.1.4", ballRadius: "0.2" } as const;

/** What every v1.1 recording is made on. `ballRadius` is the ball of the table that ships. */
export const V11_META = { planck: "1.5.1", vite: "8.4.5", ballRadius: "0.1" } as const;

/** The header keys every recording must name, besides scenario, rows and columns. */
export const REQUIRED_META = ["planck", "vite", "node", "ballRadius"] as const;

/** Header keys that come from the recording itself, not from `meta`. */
const OWN_KEYS: readonly string[] = ["scenario", "rows", "columns"];

/** What a cell may look like. `Number("")` and `Number(" ")` are 0, so text is checked first. */
const CELL = /^(NaN|-?Infinity|-?\d+(\.\d+)?(e[+-]?\d+)?)$/;

function cellText(value: number): string {
  return Object.is(value, -0) ? "-0" : String(value);
}

function assertHeaderText(what: string, text: string): void {
  if (text === "" || /[\r\n]/.test(text)) {
    throw new Error(`recording: ${what} must be one non-empty line, got ${JSON.stringify(text)}`);
  }
}

/** Serialize a recording. Throws on a ragged row or a header that could not be read back. */
export function encodeRecording(rec: Recording): string {
  assertHeaderText("scenario", rec.scenario);
  for (const key of REQUIRED_META) {
    if (rec.meta[key] === undefined) throw new Error(`recording: header key "${key}" is missing`);
  }
  const lines = [`# scenario=${rec.scenario}`];
  for (const [key, value] of Object.entries(rec.meta)) {
    if (OWN_KEYS.includes(key) || !/^\w+$/.test(key)) {
      throw new Error(`recording: "${key}" is not a usable header key`);
    }
    assertHeaderText(`header value ${key}`, value);
    lines.push(`# ${key}=${value}`);
  }
  if (rec.columns.length === 0) throw new Error("recording: no columns");
  for (const column of rec.columns) {
    if (!/^\w+$/.test(column)) throw new Error(`recording: "${column}" is not a usable column`);
  }
  lines.push(`# rows=${rec.rows.length}`, `# columns=${rec.columns.join(",")}`);

  let above: string[] = [];
  rec.rows.forEach((row, r) => {
    if (row.length !== rec.columns.length) {
      throw new Error(
        `recording: row ${r} has ${row.length} cells, expected ${rec.columns.length}`,
      );
    }
    const texts = row.map(cellText);
    lines.push(texts.map((t, c) => (t === above[c] ? "" : t)).join(","));
    above = texts;
  });
  return `${lines.join("\n")}\n`;
}

/** Read a recording back. Throws on anything that is not a whole, well-formed recording. */
export function decodeRecording(text: string): Recording {
  if (text.trim() === "") throw new Error("recording: the text is empty");
  const lines = text.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");

  const header = new Map<string, string>();
  let at = 0;
  for (; at < lines.length; at++) {
    const m = /^# (\w+)=(.*)$/.exec(lines[at] ?? "");
    if (!m) break;
    const key = m[1] ?? "";
    if (header.has(key)) throw new Error(`recording: header key "${key}" appears twice`);
    header.set(key, m[2] ?? "");
  }
  const need = (key: string): string => {
    const value = header.get(key);
    if (value === undefined || value === "") {
      throw new Error(`recording: header key "${key}" is missing`);
    }
    return value;
  };
  const scenario = need("scenario");
  for (const key of REQUIRED_META) need(key);
  const columns = need("columns").split(",");
  const rowCount = need("rows");

  const meta: Record<string, string> = {};
  for (const [key, value] of header) if (!OWN_KEYS.includes(key)) meta[key] = value;

  const rows: number[][] = [];
  for (; at < lines.length; at++) {
    const r = rows.length;
    const cells = (lines[at] ?? "").split(",");
    if (cells.length !== columns.length) {
      throw new Error(
        `recording ${scenario}: row ${r} has ${cells.length} cells, expected ${columns.length}`,
      );
    }
    const above = rows[r - 1];
    rows.push(
      cells.map((cell, c) => {
        if (cell === "") {
          const value = above?.[c];
          if (value === undefined) {
            throw new Error(
              `recording ${scenario}: row ${r}, ${columns[c]}: blank with no row above`,
            );
          }
          return value;
        }
        if (!CELL.test(cell)) {
          throw new Error(
            `recording ${scenario}: row ${r}, ${columns[c]}: ${JSON.stringify(cell)} is not a number`,
          );
        }
        return Number(cell);
      }),
    );
  }
  if (String(rows.length) !== rowCount) {
    throw new Error(`recording ${scenario}: ${rows.length} rows, but the header says ${rowCount}`);
  }
  return { scenario, meta, columns, rows };
}

/**
 * The first row where `actual` differs from `expected`, with every differing
 * field in column order, or null when every double is the same one
 * (`Object.is`: one representable double away is a difference, and so is -0
 * against 0, while NaN matches NaN). A different column list or row count is a
 * difference too. An expected recording with no rows throws.
 */
export function compareRecording(
  expected: Pick<Recording, "columns" | "rows">,
  actual: Pick<Recording, "columns" | "rows">,
): RecordingDifference | null {
  if (expected.rows.length === 0) throw new Error("recording: nothing to compare (zero rows)");

  const named: FieldDifference[] = [];
  const width = Math.max(expected.columns.length, actual.columns.length);
  for (let c = 0; c < width; c++) {
    const e = expected.columns[c];
    const a = actual.columns[c];
    if (e !== a) named.push({ column: `column ${c}`, expected: e, actual: a });
  }
  if (named.length > 0) return { row: -1, fields: named };

  const shared = Math.min(expected.rows.length, actual.rows.length);
  for (let r = 0; r < shared; r++) {
    const e = expected.rows[r] ?? [];
    const a = actual.rows[r] ?? [];
    const fields: FieldDifference[] = [];
    for (let c = 0; c < Math.max(e.length, a.length); c++) {
      if (!Object.is(e[c], a[c])) {
        fields.push({
          column: expected.columns[c] ?? `column ${c}`,
          expected: e[c],
          actual: a[c],
        });
      }
    }
    if (fields.length > 0) return { row: r, fields };
  }
  if (expected.rows.length !== actual.rows.length) {
    return {
      row: shared,
      fields: [{ column: "rows", expected: expected.rows.length, actual: actual.rows.length }],
    };
  }
  return null;
}

/** A failure message: the scenario, the rate, the row, and each field with both values. */
export function describeDifference(
  name: string,
  frameHz: number,
  diff: RecordingDifference,
): string {
  const show = (v: number | string | undefined): string =>
    v === undefined ? "(absent)" : typeof v === "number" ? cellText(v) : v;
  const where =
    diff.row < 0 ? "in its column list" : `at row ${diff.row} (recorded step, counted from 0)`;
  return [
    `${name} at ${frameHz} Hz differs from its recording ${where}:`,
    ...diff.fields.map((f) => `  ${f.column}: recorded ${show(f.expected)}, now ${show(f.actual)}`),
  ].join("\n");
}
