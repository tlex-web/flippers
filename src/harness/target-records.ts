/**
 * Goals of the smaller ball that a table may miss, and who has agreed to it
 * (08-07; BALL-02 and the cap on cross shots). A missed goal fails the root-shot
 * probe unless it is on record here.
 *
 * Who may add what:
 * - A refit plan may add an "open" record, with the measured counts of its best
 *   try. It means that the user has not decided. The probe then passes and says
 *   MISSED, but never at the size that ships.
 * - Only a quoted answer of the user makes a record "accepted", with the session
 *   and the user's words exactly as 08-MEASUREMENTS.md quotes them. Never write
 *   one without them, and never write one for the user.
 *
 * The goals themselves are not here. They are constants of root-shot.test.ts, and
 * a record never changes them.
 *
 * No imports and only types that Node can strip: ship-check.mjs in the phase
 * folder loads this file with plain Node.
 */

/** What the records are about: BALL-02's root share, or the cap on cross shots. */
export type Goal = "root-share" | "cross-shots";

interface MissedGoal {
  readonly goal: Goal;
  /** Ball radius (m) of the table that missed. */
  readonly radius: number;
  /** root-share: flips that cleared, all root flips. cross-shots: knocked down, contacts. */
  readonly measured: readonly [number, number];
}

/** A miss the user has not decided on. */
export interface OpenRecord extends MissedGoal {
  readonly state: "open";
}

/** A miss the user accepted, in the user's own words. */
export interface AcceptedRecord extends MissedGoal {
  readonly state: "accepted";
  readonly session: string;
  readonly words: string;
}

export type TargetRecord = OpenRecord | AcceptedRecord;

/** Every goal that a table misses today. See the header for who may add what. */
export const TARGET_RECORDS: readonly TargetRecord[] = [];

/** One goal measured on one table. */
export interface TargetResult {
  readonly goal: Goal;
  readonly radius: number;
  /** Radius (m) of the ball that ships. */
  readonly shippedRadius: number;
  readonly measured: readonly [number, number];
  /** The goal in words, from the numbers of the probe, for example "at least 50%". */
  readonly limit: string;
  readonly met: boolean;
}

export interface Judgement {
  readonly ok: boolean;
  /** One line for the output. It starts with `[target]`, the goal and the ball size. */
  readonly line: string;
}

/**
 * What is wrong with the list itself, whatever is measured, or null. A bad record
 * fails every goal at every size, so it cannot wait unseen for its size to ship.
 */
export function recordsProblem(records: readonly TargetRecord[]): string | null {
  const seen = new Set<string>();
  for (const record of records) {
    const name = `${record.goal} at ${record.radius} m`;
    if (seen.has(name)) return `there are two records for ${name}`;
    seen.add(name);
    if (record.state === "accepted" && !(record.session?.trim() && record.words?.trim())) {
      return `the accepted record for ${name} names no session or no words`;
    }
  }
  return null;
}

/** The two counts of a goal in words. */
function counts(goal: Goal, [a, b]: readonly [number, number]): string {
  return goal === "root-share" ? `${a} of ${b} clear` : `${a} knocked down of ${b} contacts`;
}

/** Whether `now` is at least as good as `then`: a share as high, or neither count higher. */
function asGoodAs(
  goal: Goal,
  now: readonly [number, number],
  then: readonly [number, number],
): boolean {
  if (goal === "root-share") return now[0] / now[1] >= then[0] / then[1];
  return now[0] <= then[0] && now[1] <= then[1];
}

/**
 * Whether one measured goal may pass, and the line that says why. A met goal
 * passes. A missed one passes only on record, and reads MISSED or ACCEPTED: an open record must have the same
 * counts and is refused at the size that ships; an accepted one holds as long as
 * the result is not worse than what the user accepted.
 */
export function judgeTarget(
  result: TargetResult,
  records: readonly TargetRecord[] = TARGET_RECORDS,
): Judgement {
  const { goal, radius, shippedRadius, measured, limit, met } = result;
  const judge = (ok: boolean, why: string, verdict = met ? "met" : "MISSED"): Judgement => ({
    ok,
    line:
      `[target] ${goal} ball=${radius}: ${verdict} ${counts(goal, measured)}, ` +
      `goal ${limit}${why && `, ${why}`}`,
  });

  const problem = recordsProblem(records);
  if (problem) return judge(false, problem);

  const record = records.find((r) => r.goal === goal && r.radius === radius);
  if (!record) return met ? judge(true, "") : judge(false, "not on record");

  const recorded = counts(goal, record.measured);
  if (record.state === "open") {
    const same = record.measured[0] === measured[0] && record.measured[1] === measured[1];
    if (met || !same) return judge(false, `the open record of ${recorded} is out of date`);
    if (radius === shippedRadius) {
      return judge(false, "not decided by the user, and this is the size that ships");
    }
    return judge(true, "not decided by the user");
  }
  if (met) return judge(true, `the accepted record of ${recorded} is no longer needed`);
  if (!asGoodAs(goal, measured, record.measured)) {
    return judge(false, `worse than the accepted ${recorded}`);
  }
  return judge(true, `session ${record.session}: "${record.words}"`, "ACCEPTED");
}
