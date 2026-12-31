/**
 * Exact replay recordings: text in and out, the bit-for-bit comparison (MAINT-01/MAINT-02,
 * plan 07-01), and which sets of recordings there are (09-22). Pure: this file never
 * touches the disk.
 *
 * Format: `# key=value` header lines, then one line per row with comma-separated
 * cells. A cell is the shortest decimal that reads back as the same double, `-0`
 * for negative zero and `NaN` for NaN. A cell whose text equals the cell above it
 * is left blank, which keeps slow-moving columns small.
 *
 * Nothing here is lenient. A missing, cut-off or malformed recording throws, so
 * a comparison can never pass because there was nothing to compare.
 */

import { V11_FULL_TABLE_SPEC, V11_TABLE_SPEC, type TableSpec } from "../table/spec";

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

/** What the recordings of every set are made on. `ballRadius` is the ball of the table that ships. */
export const V11_META = { planck: "1.5.1", vite: "8.4.5", ballRadius: "0.1" } as const;

/** The header keys every recording must name, besides scenario, rows and columns. */
export const REQUIRED_META = ["planck", "vite", "node", "ballRadius"] as const;

/** A folder of recordings, and what `replays.record.ts` may write there. */
export interface RecordingSet {
  /** What `REPLAY_SET` has to say to record it. */
  readonly name: string;
  /** From the root of the repo. */
  readonly folder: string;
  /** A closed set is what the user approved: nothing is ever added to it. */
  readonly closed: boolean;
  /** The table its scenarios play and its `approved-table.jsonl` describes. */
  readonly table: TableSpec;
  /** Names in one of the five lists of replay-scenarios.ts, one recording each. */
  readonly scenarios: readonly string[];
}

/**
 * Every set the recorder knows (09 D-28).
 *
 * The first four are closed in code, so that no later run can write there by mistake (T-09-38).
 * A new set is added open, recorded once after the user has approved its table, and closed with
 * the commit that stores it. While it is open, no file of it may be in the repo
 * (`replay-record.test.ts`).
 *
 * `v1.1` is the table the user approved on 2026-12-24, before the new targets.
 *
 * `v1.1-targets` is the full table the user approved the same day (session 2 of Phase 9),
 * with every part and rule of Phase 9. It leaves out the proof box and the v1.0 pocket
 * (`ball-search`), which do not depend on them. `replay-targets.test.ts` plays it.
 *
 * `v1.1-missions` is the game with missions and ranks the user approved on 2026-12-25 (10 D-36):
 * one whole game with the mission rules, and every value of `src/game/tuning.ts`. Phases 11 and
 * 12 show with it that a game with one ball has not changed. The other scenarios would only
 * repeat `v1.1-targets`. `replay-missions.test.ts` plays it.
 *
 * `v1.1-multiball` is the game with lock, multiball and jackpot the user approved on 2026-12-28
 * (11 D-35): one whole game with two balls that hit each other. Phase 12 will show with it that
 * its finale changes nothing there. It had a frozen table and a frozen seed from the start, so
 * nothing had to be handed on (11 D-34). `replay-multiball.test.ts` plays it.
 *
 * `v1.1-first-light` is OPEN and has no recording yet (12-13). It is for the game with the finale:
 * one whole game that reaches Dawnwarden by its own play, plays First Light to its end on time and
 * goes on with a mission (12 D-37). No older set gets to the top rank. It is recorded once, after
 * the user has approved the phase (12-19), and closed with the commit that stores it. Until then
 * its seed may change, and the recorder is only tried, into a folder outside of the repo:
 *
 *   REPLAY_SET=v1.1-first-light REPLAY_TRIAL_FOLDER=<folder> npm run record:replays
 *
 * No set names the table that ships, so a new part cannot change its replays. The four
 * younger sets share one frozen list, because all of them have the same 32 elements (11 D-34).
 *
 * WHEN EVERY SET DIFFERS AT ONCE, look at Node before the game: compare `process.version` with
 * `node=` in the header of the files. Planck and the table use `sin`, `cos` and `atan2`, and
 * JavaScript leaves their last bits to the program that runs it. Node 26.15.1 and Chrome 159
 * round them differently (R1-IN-04 of Phase 11), and one last bit is another game after a few
 * bounces. An update of Node that brings another V8 can do the same. Then nothing is wrong with
 * the rules, and no recording is ever made to fit: play the sets on the Node they name.
 */
export const RECORDING_SETS: readonly RecordingSet[] = [
  {
    name: "v1.1",
    folder: "src/harness/recordings/v1.1",
    closed: true,
    table: V11_TABLE_SPEC,
    scenarios: [
      "game",
      "proof-box-loop",
      "flipper-loop",
      "plunger-steps",
      "nudge",
      "ball-search",
      "sling-threshold",
      "proof-box-flippers",
      "soak-cases",
    ],
  },
  {
    name: "v1.1-targets",
    folder: "src/harness/recordings/v1.1-targets",
    closed: true,
    table: V11_FULL_TABLE_SPEC,
    scenarios: [
      "game",
      "flipper-loop",
      "plunger-steps",
      "nudge",
      "sling-threshold",
      "soak-cases",
      "full-table",
    ],
  },
  {
    name: "v1.1-missions",
    folder: "src/harness/recordings/v1.1-missions",
    closed: true,
    table: V11_FULL_TABLE_SPEC,
    scenarios: ["mission-game"],
  },
  {
    name: "v1.1-multiball",
    folder: "src/harness/recordings/v1.1-multiball",
    closed: true,
    table: V11_FULL_TABLE_SPEC,
    scenarios: ["multiball-game"],
  },
  {
    name: "v1.1-first-light",
    folder: "src/harness/recordings/v1.1-first-light",
    closed: false,
    table: V11_FULL_TABLE_SPEC,
    scenarios: ["first-light-game"],
  },
];

/** Every file of a whole set, by name. */
export function recordingSetFiles(set: Pick<RecordingSet, "scenarios">): string[] {
  return [...set.scenarios.map((name) => `${name}.txt`), "approved-table.jsonl"];
}

/**
 * The set to record. Throws, and lists the open sets, when `name` is missing, unknown, or
 * names a closed set.
 */
export function openRecordingSet(
  name: string | undefined,
  sets: readonly RecordingSet[] = RECORDING_SETS,
): RecordingSet {
  const set = sets.find((s) => s.name === name);
  if (set && !set.closed) return set;
  const open = sets.filter((s) => !s.closed).map((s) => s.name);
  const why = set
    ? `the set "${set.name}" is closed, nothing is written there any more`
    : name
      ? `there is no set "${name}"`
      : "REPLAY_SET is missing";
  throw new Error(`recorder: ${why}. Open sets: ${open.join(", ") || "none"}`);
}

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

/**
 * Header keys a kept file must share with a fresh run. `node` and `commit` may differ: the
 * rows decide.
 */
const KEPT_META = ["planck", "vite", "ballRadius", "playedBalls"] as const;

/**
 * Throw unless `text`, a recording that is there already, is whole and holds just what
 * `fresh` holds, which was played at `frameHz` a moment ago (R1-IN-13). A run that broke off
 * leaves a cut file, and one that went on after a change of the code leaves a set made of two
 * states. Neither may be kept.
 */
export function requireSameRecording(text: string, fresh: Recording, frameHz: number): void {
  const kept = decodeRecording(text);
  if (kept.scenario !== fresh.scenario) {
    throw new Error(`${fresh.scenario}: the kept file is a recording of ${kept.scenario}`);
  }
  for (const key of KEPT_META) {
    if (kept.meta[key] === fresh.meta[key]) continue;
    throw new Error(
      `${fresh.scenario}: the kept file says ${key}=${kept.meta[key]}, now it is ${fresh.meta[key]}`,
    );
  }
  const diff = compareRecording(kept, fresh);
  if (diff) throw new Error(describeDifference(fresh.scenario, frameHz, diff));
}

/**
 * The recordings that have to be deleted and made again, by file name, or an empty list when
 * all of `texts` name one commit (09-REVIEW IN-04). `requireSameRecording` keeps a file of an
 * earlier commit, but a set names one. When there are two, only those of `played`, the commit
 * of this run, can stay. Reads the header alone; a file without a commit counts as another one.
 */
export function filesOfOtherCommits(texts: ReadonlyMap<string, string>, played: string): string[] {
  const commits = new Map(
    [...texts].map(([file, text]) => [file, /^# commit=(.*?)\r?$/m.exec(text)?.[1]]),
  );
  if (new Set(commits.values()).size < 2) return [];
  return [...commits].filter(([, commit]) => commit !== played).map(([file]) => file);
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
