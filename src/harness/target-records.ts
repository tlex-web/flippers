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
  readonly line: string;
}

export function judgeTarget(
  result: TargetResult,
  records: readonly TargetRecord[] = TARGET_RECORDS,
): Judgement {
  void [result, records];
  return { ok: false, line: "" };
}
