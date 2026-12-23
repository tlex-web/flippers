---
phase: 08-smaller-ball-table-refit
plan: 11
subsystem: planning
tags: [play-session, ball-size, user-decision, ship-verdict, preview-servers]

requires:
  - phase: 08-02
    provides: the ball's bright rim and dark outline, in all three builds
  - phase: 08-07
    provides: target-records.ts and ship-check.mjs
  - phase: 08-10
    provides: the refitted tables at 0.12, 0.10 and 0.09 m with a green suite at each size
provides:
  - "The user's pick: 0.10 m, with the ship verdict yes, quoted word for word"
  - "Section Session 1 in 08-MEASUREMENTS.md with every decision line that 08-12 to 08-18 read"
  - "Replay comparison: retire, for 08-13"
  - What session 2 has to ask and which screen it needs
affects: [08-12 round 2, 08-13 size switch, 08-14 v1.0 branch removal, 08-15 probes, 08-18 session 2]

# chars/4 over the diff of the task commit
actuals:
  tokens: 865
  tasks: 3
  commits: 1
plan_head_before: 0ebd40d62fb756bdd06bc68a5a78acea3bae6409
plan_head_after: 1784bd89f702289af08cc2b671739fbcad835926

tech-stack:
  added: []
  patterns:
    - "Several vite preview servers of one project: each runs in its own empty folder and gets its build through --outDir"

key-files:
  created: []
  modified:
    - .planning/phases/08-smaller-ball-table-refit/08-MEASUREMENTS.md

key-decisions:
  - "User decision, session 1: the ball is 0.10 m and the round 1 table ships as it is; there is no second refit round"
  - "User decision, session 1: a root share of 54 to 55% counts as meeting the 50% goal, and the v1.0 replay comparison is retired when the size ships"
  - "The defaults A (tip gap), B (small slings), D (saucer place) and E (narrower cabinet) were not commented on; they are kept, not approved"

patterns-established:
  - "What the user does not mention is recorded as not commented, never as approved"

# Copied from the plan's requirements field. All four stay open: later plans of this phase declare them too.
requirements-completed: [BALL-01, BALL-02, BALL-04, BALL-06]

coverage:
  - id: D1
    description: "Four builds, v1.0 and the three refits, each at its own address on this machine"
    requirement: "BALL-01"
    verification:
      - kind: manual_procedural
        ref: "the verify command of task 1: each of the four ports answered with its own title"
        status: pass
    human_judgment: false
  - id: D2
    description: "The user named the size, 0.10 m, and said that it ships"
    requirement: "BALL-01"
    verification:
      - kind: other
        ref: "node .planning/phases/08-smaller-ball-table-refit/ship-check.mjs (exit 0)"
        status: pass
    human_judgment: true
    rationale: "The check proves that a quoted yes is on record, not that the quote is read correctly. The plan marks that as a judgment check: compare the reply with the decision lines in 08-MEASUREMENTS.md"
  - id: D3
    description: "Every decision line exists, and what the user did not mention is recorded as not commented"
    verification:
      - kind: other
        ref: "the first verify command of task 3 (exit 0)"
        status: pass
    human_judgment: true
    rationale: "The command finds the lines; whether the reply backs each of them is a judgment check in the plan"
  - id: D4
    description: "First verdict by eye on feel, drains and following the ball"
    requirement: "BALL-06"
    verification: []
    human_judgment: true
    rationale: "The user said ship but nothing about these three, so session 2 (08-18) has to ask"

duration: 22min
completed: 2026-12-23
status: complete
---

# Phase 8 Plan 11: Play Session 1 Summary

**The user picked the 0.10 m ball and the table ships as it was played, with no second refit round; feel, drains and following the ball still need the user's words in session 2**

## Performance

- **Duration:** 22 min, with the wait for the user's answer
- **Started:** 2026-12-23T17:19Z
- **Completed:** 2026-12-23T17:41Z
- **Tasks:** 3
- **Files modified:** 1

## The answer

> 0.10, ship, c and f ok, 144 yes can test later on a different screen with 240Hz

| Line in 08-MEASUREMENTS.md | Value |
|---|---|
| Picked size | 0.10 m |
| Round 2 | not needed |
| Other changes | none |
| Replay comparison | retire |
| Refit cap | 2 |
| Ship verdict | yes, 0.10 m, session 1 |

C and F are answered with "ok". A, B, D and E are "not commented, default kept". The reply also has no word on feel, drains, how easy the ball is to follow, or the narrow window.

`target-records.ts` is unchanged. At 0.10 m 83 of 152 root flips clear, 55%, so there is no missed goal to accept.

## Accomplishments
- Four production builds ran side by side while the user played, all from commit `0ebd40d` except v1.0, which came from its tag.
- `npm run check -- --build --sizes` passed on that commit: all 10 checks, exit 0.
- `ship-check.mjs` passes for the first time, so 08-13 may ship 0.10 m.
- The four servers were stopped by process id, each after its command line was compared. Nothing listens on ports 5180 to 5183 any more.

## Task Commits

1. **Task 1: Tracer, four builds at four addresses** - no commit, nothing in the repo changed
2. **Task 2: Session 1** - no commit, the user's answer
3. **Task 3: Write the answers down** - `1784bd8` (docs)

## Files Created/Modified
- `.planning/phases/08-smaller-ball-table-refit/08-MEASUREMENTS.md` - section "Session 1" with the reply, a table of answers and the decision lines

## Decisions Made
All by the user, see "The answer".

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] One folder per preview server**
- **Found during:** Task 1
- **Issue:** Vite 8.4.5 refuses a second `vite preview` of one project. The plan starts all four from the repo.
- **Fix:** Each server ran in its own empty folder outside the repo, with the repo's Vite and the build passed by `--outDir`. `--bypass-lock` was not used.
- **Files modified:** none in the repo
- **Verification:** All four ports answered with their own title.
- **Committed in:** no commit

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** None on the result. 08-18 serves two builds at the same time and needs the same way.

## Issues Encountered
None.

## Open points for session 2 (08-18)
- **Following the ball (BALL-06), feel and drains (BALL-04):** the user has not said anything about them. "Ship" does not answer them.
- **The display:** the one used today runs at 60 Hz at most. The user's 240 Hz screen has to be set to 60 Hz for one game and to 144 Hz for another.
- **Drains:** the bot loses 14.0% of the 0.10 m balls without touching a bat, 0.6% on v1.0. The message said so before the user chose.

## User Setup Required
None.

## Next Phase Readiness
- 08-12 has nothing to build or ask: it records that round 2 is not needed.
- 08-13 can then switch the default size to 0.10 m and retire the v1.0 replay comparison.

## Self-Check: PASSED

The section and the commit exist, all three verify commands of task 3 exit 0 (9 of 9 tests pass), and the acceptance criteria hold.

---
*Phase: 08-smaller-ball-table-refit*
*Completed: 2026-12-23*
