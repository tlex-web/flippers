// May a ball size ship? Reads the user's decisions in 08-MEASUREMENTS.md, beside
// this file, and the missed goals on record in src/harness/target-records.ts.
//
//   node .planning/milestones/v1.1-phases/08-smaller-ball-table-refit/ship-check.mjs
//
// Prints the ship verdict and exits 0, or prints one line per problem, each
// starting with `ship-check:`, and exits 1. Of each kind of decision line (listed
// in 08-11-PLAN.md) the last one counts. A missing file or line is a problem. If
// the records cannot be loaded, Node stops with its own error instead.

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { TARGET_RECORDS, recordsProblem } from "../../../../src/harness/target-records.ts";

const MEASUREMENTS = fileURLToPath(new URL("08-MEASUREMENTS.md", import.meta.url));

const VERDICT = /^Ship verdict: yes, (0\.12|0\.10|0\.09) m, session [^\s,][^,]*, ".*\S.*"$/;
const REPLAY = /^Replay comparison: (retire|keep)$/;

/** Text with every run of white space as one space, so a wrapped quote still matches. */
const flat = (text) => text.replace(/\s+/g, " ").trim();

const problems = [];
const text = existsSync(MEASUREMENTS) ? readFileSync(MEASUREMENTS, "utf8") : "";
if (text === "") problems.push("08-MEASUREMENTS.md is missing or empty");

/** The last line that starts with `kind`, without trailing white space. */
function lastLine(kind) {
  const line = text
    .split(/\r?\n/)
    .filter((l) => l.startsWith(kind))
    .at(-1);
  return line?.trimEnd();
}

const verdict = lastLine("Ship verdict:");
const size = VERDICT.exec(verdict ?? "")?.[1];
if (verdict === undefined) {
  problems.push('there is no "Ship verdict:" line');
} else if (size === undefined) {
  problems.push(`the last verdict is not a yes with a size, a session and a quote: ${verdict}`);
}

const replay = lastLine("Replay comparison:");
if (replay === undefined) {
  problems.push('there is no "Replay comparison:" line');
} else if (!REPLAY.test(replay)) {
  problems.push(`the replay question is not answered with retire or keep: ${replay}`);
}

const broken = recordsProblem(TARGET_RECORDS);
if (broken) problems.push(broken);
for (const record of TARGET_RECORDS) {
  const name = `${record.goal} at ${record.radius} m`;
  if (record.state === "open" && size !== undefined && record.radius === Number(size)) {
    problems.push(`${name} ships with a missed goal that the user has not decided on`);
  }
  // Blank words are already reported by recordsProblem.
  const words = record.state === "accepted" ? flat(record.words ?? "") : "";
  if (words !== "" && !flat(text).includes(words)) {
    problems.push(`the words that accept ${name} do not stand in 08-MEASUREMENTS.md: "${words}"`);
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.log(`ship-check: ${problem}`);
  process.exitCode = 1;
} else {
  console.log(verdict);
}
