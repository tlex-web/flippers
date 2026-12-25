---
phase: 10-missions-ranks
plan: 14
subsystem: testing
tags: [play-session, approval, replay, recording, missions, ranks]

requires:
  - phase: 10-missions-ranks (10-01 to 10-13)
    provides: "The finished game with missions, ranks and the multiplied bonus, and the open set v1.1-missions"
provides:
  - "The user's approval at 60 and 144 Hz, word for word, in 10-MEASUREMENTS.md"
  - "The closed recording set v1.1-missions: one whole game with the mission rules, 32 elements and 78 values"
  - "replay-missions.test.ts, which compares that game bit for bit at 60, 120 and 144 Hz"
  - "A ledger in which every row has an end or an owner, and the owner of the automatic review"
affects: [Phase 11, Phase 12]

# chars/4 over the changed lines of the 4 commits. About 242,200 of it are the two recorded files.
actuals:
  tokens: 252309
  tasks: 3
  commits: 4
plan_head_before: 54b624acbdc2cb54688d6f45531f9b43d9caea06
plan_head_after: 468294377457f48ad4d50af6f0a9e726c204410b

tech-stack:
  added: []
  patterns:
    - "The test of a recording also plays one engine that is broken on purpose, and names the row and the column it is found in"

key-files:
  created:
    - src/harness/replay-missions.test.ts
    - src/harness/recordings/v1.1-missions/mission-game.txt
    - src/harness/recordings/v1.1-missions/approved-table.jsonl
  modified:
    - src/harness/replay-record.ts
    - src/harness/replay-record.test.ts
    - src/harness/full-table-game.ts
    - src/harness/replay-scenarios.test.ts
    - scripts/check.mjs
    - .planning/REQUIREMENTS.md
    - .planning/phases/10-missions-ranks/play-session.mjs
    - .planning/phases/10-missions-ranks/10-MEASUREMENTS.md
    - .planning/phases/10-missions-ranks/10-REVIEW-LEDGER.md
    - .planning/phases/10-missions-ranks/look/LOOK.md

key-decisions:
  - "The user approved the game with missions at 60 and 144 Hz on 2026-12-25, and all seven changed looks stay"
  - "The set v1.1-missions is recorded and closed; no recording set is open any more"

patterns-established:
  - "A recording is compared with the approved commit, the number of stored parts and the stored order of the elements"

requirements-completed: [MISS-01, MISS-02, MISS-03, MISS-04, MISS-05, MISS-06, RANK-01, RANK-02, RANK-03, BONUS-01]

coverage:
  - id: D1
    description: "The finished game is approved at 60 and at 144 Hz, and the changed looks stay"
    verification:
      - kind: manual_procedural
        ref: "10-MEASUREMENTS.md, Session 2, Final verdict"
        status: pass
    human_judgment: true
    rationale: "Only the user can judge feel and look. Payoff, new rank, sounds, covered BONUS n, 15 spins and the flashes of the lap were not commented one by one"
  - id: D2
    description: "The approved game with missions is compared bit for bit at 60, 120 and 144 Hz, and a changed digit or a broken mission clock is named"
    verification:
      - kind: integration
        ref: "src/harness/replay-missions.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The recorder refuses all three sets, and no older recording was changed"
    verification:
      - kind: unit
        ref: "src/harness/replay-record.test.ts#all three are refused, and none is open"
        status: pass
      - kind: other
        ref: "the second verify command of task 3 in 10-14-PLAN.md"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every check passes on the last commit that touches source"
    verification:
      - kind: other
        ref: "npm run check -- --build --sizes"
        status: pass
    human_judgment: false

duration: 2h 40min
completed: 2026-12-26
status: complete
---

# Phase 10 Plan 14: Last Play Session, Recording and Close Summary

**The user approved the game with missions, ranks and the multiplied bonus at 60 and 144 Hz. One whole game of it is recorded and closed, and every later change is compared with it bit for bit.**

## The approval

Played commit `09a0d46`, whose source is that of `4aaec88`. The reply, word for word:

> approved 60 and 144, looks and feels ok, no stutter and clear objectives, table looks cleaner and missions more easy to find

| Question | Answer |
|---|---|
| Changed looks | All seven stay |
| Table without the dark diamonds, goal found at once | "clear objectives, table looks cleaner and missions more easy to find" |
| Bats, plunger and ball, stutter | "feels ok, no stutter" |
| Payoff of a mission; new rank and bonus; the five sounds; `MISSION DONE` and `RANK UP` over `BONUS n`; 15 spins; the white flashes of the lap | **Not commented.** The game as a whole was approved with them in it, and that is all that can be said. The sounds were not commented in session 1 either |

The user did not say how many games were played, or whether motion was reduced. It was read as on when the servers were started. The number of targets was settled in session 1.

## The recording

Recorded once on `eeaa463`, from a tree without changes, with the seed 1402.

| File in `src/harness/recordings/v1.1-missions` | Size | Content |
|---|---|---|
| `mission-game.txt` | 944,426 bytes | 7,761 rows, 39 columns, the last five of them mission, hits, steps left, grace and rank |
| `approved-table.jsonl` | 16,371 bytes | 32 elements and 78 values. The elements and the 65 older values are the same lines as in `v1.1-targets`; 13 values are new |

All 18 parts of `V11_MISSIONS_PARTS` happen. A second run of the recorder kept both files byte for byte (same SHA-256). Since the set is closed, a third one ends with `the set "v1.1-missions" is closed, nothing is written there any more. Open sets: none`.

**What this game does not show.** All four missions start, but only Stoke the Coils gets hits and is completed. No mission runs for more than 6 of its 40 s, so the recording has no last second, no grace and no time-out: the column for the grace is 0 on every row. The rank ends at 2. An equal replay proves nothing about these. The rule tests cover them (`missions.test.ts`, `missions.table.test.ts`), the header of the new test says so, and the ledger hands it to Phase 11.

## Task commits

1. **Task 1:** `09a0d46` (docs) the last play session, with before and after
2. **Task 2:** `eeaa463` (docs) record play session 2. **The recording was made on this commit**
3. **Task 3:** `1c48ed1` (test) record the approved game with missions, **the last commit that touches source**; `4682943` (docs) close every open item of the phase

## Checks

| Check | Result |
|---|---|
| `npm run check -- --build --sizes` on `4682943`, second run | exit 0, all ten parts, with both `replay-missions` lines (3 replays, 23,283 rows; 32 elements, 78 values) |
| The same, first run | **exit 1.** Nine parts passed. In the unit suite 1 of 3,496 tests failed, see "Issues" |
| Files of the three sets | 10, 8 and 2, none changed, none ever edited in history |
| Control: one digit changed in a copy | Fails at all three rates, message below. The copy is deleted, and the real file has the same checksum |
| Control: a mission clock that never stands still | Found at row 802, `missionStepsLeft`: recorded 4800, now 4799. It stays as a test |
| Control: `MISSION_DYNAMO_SPINS` 16 in a copy of the table | `value MISSION_DYNAMO_SPINS changed: was 16, now 15` |

```
mission-game at 60 Hz differs from its recording at row 2079 (recorded step, counted from 0):
  x: recorded 2.97230068478036, now 2.97230068478031
```

## Deviations from Plan

None that needed a rule. To know:

- **The new test reports two names**, `replay-missions/replays` and `replay-missions/table`, and `check.mjs` asks for both. With one name a missing half would not be noticed. `replay-targets` does the same.
- **Comments in `full-table-game.ts` and `replay-scenarios.test.ts`** said that the set is still to be recorded. They changed in the commit that closes it.
- **MISS-02 keeps "about 20 spins".** The game asks for 15, as decided in 10-09.
- **The bonus panel is a seventh pair** on the page of the looks, beside the six of the plan (`09a0d46`).

## Issues

**The first full check failed.** `src/sim/loop.tabblur.test.ts`, "recovers: normal frames after the spike resume clean, bounded stepping", ran out of its 5 s while the browser tests of another project used the same cores: the processor was at 100%. Alone the test takes 0.29 s, and this plan does not touch it or the loop. Nothing was changed for it. The whole check was run again on the same commit once the computer was quiet, and passed. The ledger has it in the backlog.

## Servers

The play session ended with its process 32508, after its command line had been compared. Its parent 38852 ended by itself. The ports 5179 to 5182 are free. The temporary folder held only the three builds and the record of the tool, and no links. It is deleted.

## After this plan: the automatic review

It is the second and last round.

**Owner of what the automatic review finds: the session that runs `/gsd-execute-phase 10`.** It is the second and last round. Before that session marks the phase complete, it gives every row in 10-REVIEW-DISPOSITION.md one of three ends: `fixed`, `skipped` with a reason, or `deferred` to Phase 11 or 12 by number. It may fix tests and tools. A finding against a rule, a value, the look, a sound or a recording is not fixed at that point: it goes to a later phase, or to the user at a `blocking-human` stop if it hurts play today. Fixes are not reviewed in a third round.

It starts at `73409d5` (`10-REVIEW.md`), so it also reads the fixes of round 1, which have had no second reader yet.

## Next

- The automatic review and the verification of the phase. The phase is not marked complete here, and nothing is pushed.
- **Phase 11, before its first new element:** give `v1.1-targets` and `v1.1-missions` a list of their own (D-35). Until then "the replays play just the approved elements" fails in both tests.

## Self-Check: PASSED

The files named under "created" exist, and all four commits are in the history of `master`.
