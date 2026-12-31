import { describe, expect, it } from "vitest";

import { TABLE_SPEC, V11_FULL_TABLE_SPEC, V11_TABLE_SPEC } from "../table/spec";
import {
  RECORDING_SETS,
  compareRecording,
  decodeRecording,
  describeDifference,
  encodeRecording,
  filesOfOtherCommits,
  openRecordingSet,
  recordingSetFiles,
  requireSameRecording,
  type Recording,
  type RecordingSet,
} from "./replay-record";
import {
  FIRST_LIGHT_SCENARIOS,
  MISSION_SCENARIOS,
  MULTIBALL_SCENARIOS,
  REPLAY_SCENARIOS,
  TARGET_SCENARIOS,
} from "./replay-scenarios";

/**
 * Proof that the v1.0 comparison can fail (MAINT-02, plan 07-01): one double
 * away, a sign of zero, a missing or extra row, a renamed column and an empty
 * recording are each caught.
 *
 * And which sets the recorder may write (09-22, D-28, T-09-38).
 */

const META = { planck: "1.5.0", vite: "8.1.4", node: "v0", ballRadius: "0.2" };

function recording(rows: number[][], columns = ["a", "b"]): Recording {
  return { scenario: "sample", meta: META, columns, rows };
}

const BASE = recording([
  [0.02, 1],
  [0.02, NaN],
  [0, 3],
]);

describe("compareRecording", () => {
  it("accepts the same doubles, NaN included", () => {
    expect(compareRecording(BASE, recording(BASE.rows.map((r) => [...r])))).toBeNull();
  });

  it.each([0.019999999999999997, 0.020000000000000004])(
    "rejects 0.02 against its neighbour %d",
    (neighbour) => {
      const diff = compareRecording(
        BASE,
        recording([
          [0.02, 1],
          [neighbour, NaN],
          [0, 3],
        ]),
      );
      expect(diff).toEqual({
        row: 1,
        fields: [{ column: "a", expected: 0.02, actual: neighbour }],
      });
    },
  );

  it("rejects -0 against 0, in both directions", () => {
    const negative = recording([
      [0.02, 1],
      [0.02, NaN],
      [-0, 3],
    ]);
    expect(compareRecording(BASE, negative)?.row).toBe(2);
    expect(compareRecording(negative, BASE)?.row).toBe(2);
  });

  it("rejects a missing row and an extra row", () => {
    expect(
      compareRecording(BASE, recording([...BASE.rows.slice(0, 2)].map((r) => [...r]))),
    ).toEqual({
      row: 2,
      fields: [{ column: "rows", expected: 3, actual: 2 }],
    });
    expect(compareRecording(BASE, recording([...BASE.rows.map((r) => [...r]), [0, 3]]))).toEqual({
      row: 3,
      fields: [{ column: "rows", expected: 3, actual: 4 }],
    });
    expect(compareRecording(BASE, recording([]))).not.toBeNull();
  });

  it("rejects a renamed, missing, extra or reordered column", () => {
    const rows = BASE.rows.map((r) => [...r]);
    expect(compareRecording(BASE, recording(rows, ["a", "c"]))).toEqual({
      row: -1,
      fields: [{ column: "column 1", expected: "b", actual: "c" }],
    });
    expect(compareRecording(BASE, recording(rows, ["a"]))?.row).toBe(-1);
    expect(compareRecording(BASE, recording(rows, ["a", "b", "c"]))?.row).toBe(-1);
    expect(compareRecording(BASE, recording(rows, ["b", "a"]))?.fields).toHaveLength(2);
  });

  it("rejects a row that is short or long by a cell", () => {
    expect(compareRecording(BASE, recording([[0.02], [0.02, NaN], [0, 3]]))?.row).toBe(0);
    expect(
      compareRecording(
        BASE,
        recording([
          [0.02, 1, 9],
          [0.02, NaN],
          [0, 3],
        ]),
      )?.row,
    ).toBe(0);
  });

  it("reports the first differing row, with its fields in column order", () => {
    const diff = compareRecording(
      BASE,
      recording([
        [0.02, 1],
        [5, 6],
        [7, 8],
      ]),
    );
    expect(diff).toEqual({
      row: 1,
      fields: [
        { column: "a", expected: 0.02, actual: 5 },
        { column: "b", expected: NaN, actual: 6 },
      ],
    });
  });

  it("throws when there is nothing to compare with", () => {
    expect(() => compareRecording(recording([]), recording([]))).toThrow(/zero rows/);
    expect(() => compareRecording(recording([]), BASE)).toThrow(/zero rows/);
  });
});

describe("encodeRecording and decodeRecording", () => {
  it("give back the same doubles", () => {
    const values = [0.1 + 0.2, 5e-324, -0, 0, NaN, 1.7976931348623157e308, Infinity, -Infinity];
    const rows = [values, values, [...values].reverse(), values.map((v) => -v)];
    const columns = values.map((_, i) => `c${i}`);
    const back = decodeRecording(encodeRecording(recording(rows, columns)));
    expect(back.scenario).toBe("sample");
    expect(back.meta).toEqual(META);
    expect(back.columns).toEqual(columns);
    expect(back.rows).toHaveLength(4);
    rows.forEach((row, r) =>
      row.forEach((v, c) => expect(Object.is(back.rows[r]?.[c], v), `row ${r} c${c}`).toBe(true)),
    );
  });

  it("leave a cell blank only when it equals the cell above, and keep -0 apart from 0", () => {
    const text = encodeRecording(
      recording([
        [1, 0],
        [1, -0],
        [1, -0],
      ]),
    );
    expect(text.split("\n").slice(-4)).toEqual(["1,0", ",-0", ",", ""]);
  });

  const good = encodeRecording(BASE);

  it("read back what was written (the damage below is what makes it throw)", () => {
    expect(compareRecording(BASE, decodeRecording(good))).toBeNull();
    expect(compareRecording(BASE, decodeRecording(good.replace(/\n/g, "\r\n")))).toBeNull();
  });

  it.each([
    ["an empty text", "", /empty/],
    ["a blank text", " \n\n", /empty/],
    ["a header with no rows", good.split("\n").slice(0, 7).join("\n"), /0 rows/],
    ["a text with no header", "0.02,1\n", /missing/],
    ["a missing planck version", good.replace(/# planck=.*\n/, ""), /"planck" is missing/],
    ["a missing column list", good.replace(/# columns=.*\n/, ""), /"columns" is missing/],
    ["a missing row count", good.replace(/# rows=.*\n/, ""), /"rows" is missing/],
    ["a missing last row", good.replace(/\n[^\n]*\n$/, "\n"), /2 rows/],
    ["an extra row", `${good}1,2\n`, /4 rows/],
    ["a row with too few cells", good.replace("0.02,1", "0.02"), /1 cells/],
    ["a row with too many cells", good.replace("0.02,1", "0.02,1,2"), /3 cells/],
    ["a blank cell in the first row", good.replace("0.02,1", ",1"), /blank/],
    ["a cell of spaces", good.replace("0.02,1", "0.02, "), /not a number/],
    ["a cell that is not a number", good.replace("0.02,1", "0.02,abc"), /not a number/],
  ])("throw on %s", (_what, text, message) => {
    expect(text).not.toBe(good);
    expect(() => decodeRecording(text)).toThrow(message);
  });

  it("refuse to write what could not be read back", () => {
    expect(() => encodeRecording(recording([[1]]))).toThrow(/1 cells/);
    expect(() => encodeRecording(recording([[1]], ["a,b"]))).toThrow(/column/);
    expect(() => encodeRecording({ ...BASE, meta: { planck: "1.5.0" } })).toThrow(/missing/);
    expect(() => encodeRecording({ ...BASE, meta: { ...META, vite: "a\nb" } })).toThrow(/one/);
  });
});

describe("describeDifference", () => {
  it("names the scenario, the rate, the row, and each field with both values", () => {
    const diff = compareRecording(
      BASE,
      recording([
        [0.02, 1],
        [0.02, NaN],
        [-0, 4],
      ]),
    );
    if (!diff) throw new Error("expected a difference");
    const text = describeDifference("sample", 144, diff);
    expect(text).toContain("sample at 144 Hz");
    expect(text).toContain("row 2");
    expect(text).toContain("a: recorded 0, now -0");
    expect(text).toContain("b: recorded 3, now 4");
  });
});

describe("a file that is there already (R1-IN-13)", () => {
  const good = encodeRecording(BASE);
  const check = (text: string, fresh: Recording = BASE) => requireSameRecording(text, fresh, 60);

  it("is kept when it holds what a fresh run gives, whatever Node and commit made it", () => {
    expect(() => check(good)).not.toThrow();
    expect(() => check(good.replace(/\n/g, "\r\n"))).not.toThrow();
    expect(() => check(good, { ...BASE, meta: { ...META, node: "v1" } })).not.toThrow();
    const named = encodeRecording({ ...BASE, meta: { ...META, commit: "abc" } });
    expect(() => check(named, { ...BASE, meta: { ...META, commit: "def" } })).not.toThrow();
    expect(() => check(good, { ...BASE, meta: { ...META, commit: "def" } })).not.toThrow();
  });

  it.each([
    ["cut off in its header", good.slice(0, 36), /missing/],
    ["cut off in its rows", good.slice(0, -4), /2 rows, but the header says 3|cells/],
    ["empty", "", /empty/],
    ["of another state", good.replace("0.02,1", "0.03,1"), /sample at 60 Hz differs.*row 0/],
    ["of another scenario", good.replace("sample", "other"), /recording of other/],
    ["of another ball", good.replace("ballRadius=0.2", "ballRadius=0.1"), /ballRadius=0.1/],
    ["of another Planck", good.replace("planck=1.5.0", "planck=1.4.0"), /planck=1.4.0/],
  ])("throws on a file %s", (_what, text, message) => {
    expect(text).not.toBe(good);
    expect(() => check(text)).toThrow(message);
  });
});

describe("the commits of a set (09-REVIEW IN-04)", () => {
  const at = (commit?: string): string =>
    encodeRecording({ ...BASE, meta: commit === undefined ? META : { ...META, commit } });
  const files = (...commits: (string | undefined)[]): Map<string, string> =>
    new Map(commits.map((commit, i) => [`${i}.txt`, at(commit)]));

  it("are one: nothing has to go, whatever this run played", () => {
    expect(filesOfOtherCommits(files("a", "a", "a"), "a")).toEqual([]);
    expect(filesOfOtherCommits(files("a", "a"), "b")).toEqual([]);
    expect(filesOfOtherCommits(new Map(), "a")).toEqual([]);
  });

  it("are two or more: every file that this run's commit did not make is named", () => {
    expect(filesOfOtherCommits(files("a", "b", "a"), "b")).toEqual(["0.txt", "2.txt"]);
    expect(filesOfOtherCommits(files("a", "b"), "c")).toEqual(["0.txt", "1.txt"]);
    expect(filesOfOtherCommits(files("a", undefined), "a")).toEqual(["1.txt"]);
    expect(filesOfOtherCommits(files("a", "a and changes"), "a")).toEqual(["1.txt"]);
    const crlf = new Map([...files("a", "b")].map(([f, text]) => [f, text.replace(/\n/g, "\r\n")]));
    expect(filesOfOtherCommits(crlf, "a")).toEqual(["1.txt"]);
  });
});

describe("the recording sets", () => {
  const set = (name: string): RecordingSet => {
    const found = RECORDING_SETS.find((s) => s.name === name);
    if (!found) throw new Error(`no set ${name}`);
    return found;
  };

  it("v1.1 is closed and holds the nine replays of the approved table", () => {
    const { closed, folder, table, scenarios } = set("v1.1");
    expect(closed).toBe(true);
    expect(folder).toBe("src/harness/recordings/v1.1");
    expect(table).toBe(V11_TABLE_SPEC);
    expect(scenarios).toEqual(REPLAY_SCENARIOS.map((s) => s.name));
    expect(() => openRecordingSet("v1.1")).toThrow(/"v1\.1" is closed.*Open sets: /);
  });

  it("v1.1-targets is closed and holds the seven replays of the full table", () => {
    const { closed, folder, table, scenarios } = set("v1.1-targets");
    expect(closed).toBe(true);
    expect(() => openRecordingSet("v1.1-targets")).toThrow(/"v1\.1-targets" is closed/);
    expect(folder).toBe("src/harness/recordings/v1.1-targets");
    expect(table).toBe(V11_FULL_TABLE_SPEC);
    expect(scenarios).toEqual([
      "game",
      "flipper-loop",
      "plunger-steps",
      "nudge",
      "sling-threshold",
      "soak-cases",
      "full-table",
    ]);
  });

  it("v1.1-missions is closed and holds the game with the mission rules (10 D-36)", () => {
    const { closed, folder, table, scenarios } = set("v1.1-missions");
    expect(closed).toBe(true);
    expect(folder).toBe("src/harness/recordings/v1.1-missions");
    expect(table).toBe(V11_FULL_TABLE_SPEC);
    expect(scenarios).toEqual(["mission-game"]);
    expect(recordingSetFiles({ scenarios })).toEqual(["mission-game.txt", "approved-table.jsonl"]);
  });

  it("v1.1-multiball is closed and holds the game with two balls, on the frozen table (11 D-34, D-35)", () => {
    const { closed, folder, table, scenarios } = set("v1.1-multiball");
    expect(closed).toBe(true);
    expect(folder).toBe("src/harness/recordings/v1.1-multiball");
    expect(table).toBe(V11_FULL_TABLE_SPEC);
    expect(scenarios).toEqual(["multiball-game"]);
    expect(recordingSetFiles({ scenarios })).toEqual([
      "multiball-game.txt",
      "approved-table.jsonl",
    ]);
  });

  it("v1.1-first-light is open and holds the game with First Light, on the frozen table (12 D-37)", () => {
    const { closed, folder, table, scenarios } = set("v1.1-first-light");
    expect(closed).toBe(false);
    expect(openRecordingSet("v1.1-first-light")).toBe(set("v1.1-first-light"));
    expect(folder).toBe("src/harness/recordings/v1.1-first-light");
    expect(table).toBe(V11_FULL_TABLE_SPEC);
    expect(scenarios).toEqual(FIRST_LIGHT_SCENARIOS.map((s) => s.name));
    expect(recordingSetFiles({ scenarios })).toEqual([
      "first-light-game.txt",
      "approved-table.jsonl",
    ]);
  });

  // The user approves the table that ships, so an open set has to have its parts. Once it is
  // closed the shipped table may grow.
  it("the table of an open set has the parts of the one that ships, in the same order", () => {
    const check = (sets: readonly RecordingSet[]): void => {
      for (const { name, closed, table } of sets) {
        if (!closed) expect(table, name).toEqual(TABLE_SPEC);
      }
    };
    expect(() => check(RECORDING_SETS)).not.toThrow();
    // Control: the table of v1.1 has no targets.
    expect(() => check([{ ...set("v1.1"), closed: false }])).toThrow(/v1\.1/);
  });

  // A set that named the shipped table would play another game with the next new part.
  it("no set names the table that ships, which has the same elements in the same order today (11 D-34)", () => {
    for (const { name, table } of RECORDING_SETS) expect(table, name).not.toBe(TABLE_SPEC);
    expect(TABLE_SPEC).not.toBe(V11_FULL_TABLE_SPEC);
    expect(TABLE_SPEC.map((el) => el.id)).toEqual(V11_FULL_TABLE_SPEC.map((el) => el.id));
  });

  it("the four older ones are refused by name, and v1.1-first-light alone is open", () => {
    const older = ["v1.1", "v1.1-targets", "v1.1-missions", "v1.1-multiball"];
    expect(RECORDING_SETS.map((s) => s.name)).toEqual([...older, "v1.1-first-light"]);
    for (const name of older) {
      expect(() => openRecordingSet(name)).toThrow(
        `recorder: the set "${name}" is closed, nothing is written there any more. ` +
          "Open sets: v1.1-first-light",
      );
    }
  });

  // Nothing is stored without the user's approval. An open set is no fault: it has to be
  // committed before it can be recorded (09-REVIEW WR-02).
  describe("a closed set has all its files and no other, an open one has none", () => {
    /** Every stored file, as `./recordings/<folder>/<file>`. Only the names are read. */
    const STORED = Object.keys(import.meta.glob("./recordings/*/*"));

    /** What is wrong with the files of `s`, or an empty list. */
    const faults = (s: RecordingSet, stored: readonly string[] = STORED): string[] => {
      const folder = `${s.folder.replace("src/harness/", "./")}/`;
      const there = stored
        .filter((path) => path.startsWith(folder))
        .map((path) => path.slice(folder.length));
      const wanted = s.closed ? recordingSetFiles(s) : [];
      return [
        ...wanted.filter((file) => !there.includes(file)).map((file) => `missing ${file}`),
        ...there.filter((file) => !wanted.includes(file)).map((file) => `not allowed ${file}`),
      ];
    };

    it.each(RECORDING_SETS)("$name", (s) => {
      expect(faults(s)).toEqual([]);
    });

    it("control: a missing, a foreign and a too early file are each named", () => {
      const s = set("v1.1-targets");
      const at = "./recordings/v1.1-targets/";
      expect(
        faults(
          s,
          STORED.filter((path) => path !== `${at}game.txt`),
        ),
      ).toEqual(["missing game.txt"]);
      expect(faults(s, [...STORED, `${at}ball-search.txt`])).toEqual([
        "not allowed ball-search.txt",
      ]);
      const next = { ...s, name: "next", folder: "src/harness/recordings/next", closed: false };
      expect(faults(next)).toEqual([]);
      expect(faults(next, [...STORED, "./recordings/next/game.txt"])).toEqual([
        "not allowed game.txt",
      ]);
      expect(faults({ ...next, closed: true })).toHaveLength(8);
    });
  });

  it("each has a name and a folder of its own, and names only scenarios that exist", () => {
    const lists = [
      REPLAY_SCENARIOS,
      TARGET_SCENARIOS,
      MISSION_SCENARIOS,
      MULTIBALL_SCENARIOS,
      FIRST_LIGHT_SCENARIOS,
    ];
    const known = lists.flat().map((s) => s.name);
    expect(new Set(known).size).toBe(known.length);
    expect(new Set(RECORDING_SETS.map((s) => s.name)).size).toBe(RECORDING_SETS.length);
    expect(new Set(RECORDING_SETS.map((s) => s.folder)).size).toBe(RECORDING_SETS.length);
    for (const { scenarios } of RECORDING_SETS)
      expect(known).toEqual(expect.arrayContaining([...scenarios]));
  });

  it("only an open set can be picked, and the error lists the open ones", () => {
    const closed = { ...set("v1.1"), name: "old" };
    const open = { ...set("v1.1-targets"), name: "new", closed: false };
    const sets = [closed, open];
    expect(openRecordingSet("new", sets)).toBe(open);
    expect(() => openRecordingSet(undefined, sets)).toThrow(
      "recorder: REPLAY_SET is missing. Open sets: new",
    );
    expect(() => openRecordingSet("", sets)).toThrow(/REPLAY_SET is missing/);
    expect(() => openRecordingSet("New", sets)).toThrow(/no set "New". Open sets: new/);
    expect(() => openRecordingSet("old", sets)).toThrow(/"old" is closed.*Open sets: new/);
    expect(() => openRecordingSet("old", [closed])).toThrow(/Open sets: none/);
  });
});
