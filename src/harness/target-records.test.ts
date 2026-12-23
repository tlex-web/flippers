import { describe, it, expect } from "vitest";

import {
  judgeTarget,
  type AcceptedRecord,
  type OpenRecord,
  type TargetResult,
} from "./target-records";

/**
 * The rule that lets a missed goal pass (08-07, BALL-02): only on record, never
 * silently, and never at the size that ships unless the user accepted it in words.
 */

/** 71 of 152 root flips clear at 0.10 m, while 0.12 m is the size that ships. */
const MISS: TargetResult = {
  goal: "root-share",
  radius: 0.1,
  shippedRadius: 0.12,
  measured: [71, 152],
  limit: "at least 50%",
  met: false,
};
const MET: TargetResult = { ...MISS, measured: [83, 152], met: true };
const SHIPPED_MISS: TargetResult = { ...MISS, shippedRadius: 0.1 };

const OPEN: OpenRecord = {
  goal: "root-share",
  radius: 0.1,
  measured: [71, 152],
  state: "open",
};
const ACCEPTED: AcceptedRecord = {
  goal: "root-share",
  radius: 0.1,
  measured: [71, 152],
  state: "accepted",
  session: "1",
  words: "47 percent is fine",
};

/** 3 cross shots knocked down of 20, over the cap of 2. */
const CROSS_MISS: TargetResult = {
  ...MISS,
  goal: "cross-shots",
  measured: [3, 20],
  limit: "at most 30 contacts, 2 knocked down",
};
const CROSS_ACCEPTED: AcceptedRecord = { ...ACCEPTED, goal: "cross-shots", measured: [3, 20] };

describe("judgeTarget: when a missed goal may pass", () => {
  it("a goal that is met needs no record", () => {
    const { ok, line } = judgeTarget(MET, []);
    expect(line).toContain("[target] root-share ball=0.1: met 83 of 152");
    expect(ok).toBe(true);
  });

  it("a miss without a record fails, also beside a record of another size or goal", () => {
    const others = [
      [],
      [{ ...OPEN, radius: 0.09 }],
      [{ ...ACCEPTED, goal: "cross-shots" as const }],
    ];
    for (const records of others) {
      const { ok, line } = judgeTarget(MISS, records);
      expect(line).toContain("[target] root-share ball=0.1: MISSED 71 of 152");
      expect(line).toContain("not on record");
      expect(ok).toBe(false);
    }
  });

  it("an open record with the same numbers passes at a size that does not ship, and says MISSED", () => {
    const { ok, line } = judgeTarget(MISS, [OPEN]);
    expect(line).toContain("[target] root-share ball=0.1: MISSED 71 of 152");
    expect(line).toContain("at least 50%");
    expect(line).toContain("not decided by the user");
    expect(ok).toBe(true);
  });

  it("an open record fails at the size that ships", () => {
    const { ok, line } = judgeTarget(SHIPPED_MISS, [OPEN]);
    expect(line).toContain("not decided by the user");
    expect(line).toContain("ships");
    expect(ok).toBe(false);
  });

  it("an open record with other numbers, or of a goal that is met, is out of date and fails", () => {
    for (const result of [
      { ...MISS, measured: [72, 152] as const },
      { ...MISS, measured: [71, 151] as const },
      MET,
    ]) {
      const { ok, line } = judgeTarget(result, [OPEN]);
      expect(line).toContain("out of date");
      expect(ok).toBe(false);
    }
  });

  it("an accepted record passes a result that is at least as good, at the size that ships too, with the user's words", () => {
    for (const result of [
      SHIPPED_MISS,
      MISS,
      { ...SHIPPED_MISS, measured: [72, 152] as const },
      { ...SHIPPED_MISS, measured: [71, 150] as const },
    ]) {
      const { ok, line } = judgeTarget(result, [ACCEPTED]);
      expect(line).toContain("[target] root-share ball=0.1: ACCEPTED");
      expect(line).not.toContain("MISSED");
      expect(line).toContain('"47 percent is fine"');
      expect(ok).toBe(true);
    }
    const fewer = { ...CROSS_MISS, measured: [3, 19] as const };
    expect(judgeTarget(fewer, [CROSS_ACCEPTED]).line).toContain("ACCEPTED");
    expect(judgeTarget(fewer, [CROSS_ACCEPTED]).ok).toBe(true);
  });

  it("an accepted record does not pass a result that is worse than the accepted one", () => {
    const worse: readonly [TargetResult, AcceptedRecord][] = [
      [{ ...MISS, measured: [70, 152] }, ACCEPTED],
      [{ ...MISS, measured: [71, 153] }, ACCEPTED],
      // More flips knocked down is worse, and so are more contacts.
      [{ ...CROSS_MISS, measured: [4, 20] }, CROSS_ACCEPTED],
      [{ ...CROSS_MISS, measured: [3, 21] }, CROSS_ACCEPTED],
    ];
    for (const [result, record] of worse) {
      const { ok, line } = judgeTarget(result, [record]);
      expect(line).toContain("worse than the accepted");
      expect(ok).toBe(false);
    }
  });

  it("an accepted record without the user's words or the session fails at every size, even when the goal is met", () => {
    for (const record of [
      { ...ACCEPTED, words: " " },
      { ...ACCEPTED, session: "" },
    ]) {
      for (const result of [MISS, SHIPPED_MISS, MET, { ...MET, radius: 0.09 }]) {
        const { ok, line } = judgeTarget(result, [record]);
        expect(line).toContain("names no session or no words");
        expect(ok).toBe(false);
      }
    }
  });

  it("two records for the same goal and size fail", () => {
    const { ok, line } = judgeTarget(MISS, [OPEN, ACCEPTED]);
    expect(line).toContain("two records");
    expect(ok).toBe(false);
  });
});
