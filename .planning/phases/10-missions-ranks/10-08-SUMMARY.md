---
phase: 10-missions-ranks
plan: 08
subsystem: testing
tags: [play-session, missions, user-judgment, counts]

requires:
  - phase: 10-missions-ranks (10-01 to 10-07)
    provides: "Missions, clock, HUD, ranks, bonus, goal lamps, sweep and sounds to play with"
provides:
  - "play-session.mjs with the argument 1: builds and serves a commit, beside a build with low counts"
  - "10-MEASUREMENTS.md, Session 1: both replies word for word and nine decision lines"
affects: [10-09, 10-14]

# chars/4 over the diff of the two commits.
actuals:
  tokens: 5643
  tasks: 3
  commits: 2
plan_head_before: ebef30f74b34f968c4ff0fcc5e0afb1ad047ab95
plan_head_after: 9b117e5cc09e23479782d0003f9166b60b83d627

tech-stack:
  added: []
  patterns:
    - "Low counts for a play session are changed in an exported copy only, never in src"

key-files:
  created:
    - .planning/phases/10-missions-ranks/play-session.mjs
    - .planning/phases/10-missions-ranks/10-MEASUREMENTS.md
  modified: []

key-decisions:
  - "Session 1: go on. 2 targets, 10 bumper hits, 3 orbits, the time and the blinking diamond at the cup stay"
  - "Crank the Dynamo goes from 20 to 15 spins: the user said 10 or 15, the orchestrator chose 15 and told the user, who did not object"
  - "A goal lamp that is not the current goal is not drawn at all, because the dark diamonds crowd the table"
  - "The five mission sounds were not commented and are asked again in session 2"

patterns-established: []

# The plan's requirements stay open until 10-14.
requirements-completed: []

coverage:
  - id: D1
    description: "One command serves the played commit and a second build that differs only in the four counts and the title"
    verification:
      - kind: other
        ref: "diff -rq of both served copies against git archive 3f50146; script name of port 5180 against a plain vite build"
        status: pass
    human_judgment: false
  - id: D2
    description: "The user has judged clarity, counts, time, the blinking cup and the dark diamonds"
    requirement: MISS-02
    verification:
      - kind: manual_procedural
        ref: "10-MEASUREMENTS.md#Session 1"
        status: pass
    human_judgment: true
    rationale: "Whether a goal is clear and a time is fair can only be judged by playing. The user has answered; 15 spins and the table without dark diamonds are judged in session 2"
  - id: D3
    description: "The five sounds of the missions"
    verification: []
    human_judgment: true
    rationale: "Not commented in session 1, open for session 2"

duration: "not measured, the wait for the user included"
completed: 2026-12-25
status: complete
---

# Phase 10 Plan 08: Play Session 1 Summary

**The user has played the missions and says go on: it is clear what to shoot, 2 targets are right, the Dynamo goes from 20 to 15 spins, and the dark goal diamonds disappear from the table. The sounds got no comment.**

## Performance

- **Duration:** not measured. The first commit was made at 06:22Z, the last at 09:13Z, with the session between them.
- **Completed:** 2026-12-25
- **Tasks:** 3 of 3
- **Files:** 2 new, both under `.planning`

## Accomplishments

- One command builds and serves the game to play, with a start page and a second build with very short missions.
- Both replies are written down word for word, with a table of what follows and nine decision lines that 10-09 reads.
- The game's code, REQUIREMENTS.md and 10-UI-SPEC.md are unchanged by this plan.

## Task Commits

1. **Task 1: Tracer, one command, a start page and two builds** - `3f50146` (docs)
2. **Task 2: Session 1** - no commit, the user played and answered
3. **Task 3: Write the answers down** - `9b117e5` (docs)

## Verification

| Check | Result |
|---|---|
| Task 3, decision lines | exit 0, all nine there, `Session 1 verdict: go on, "yes and yes"` |
| Task 3, server is down | exit 0, `5180 is down`; no listener on 5179 or 5181 either |
| Served copy "Flippers" against `3f50146` | `src`, `index.html` and the configuration equal |
| Served copy "short missions" against `3f50146` | differs only in the four counts in `tuning.ts` and in the title |
| Script name of the served build against a plain `vite build` | equal, `index-Fno-95c_.js`; the short build has another, `index-BnBh_Asd.js` |
| `src`, `index.html`, `vite.config.ts`, REQUIREMENTS.md, 10-UI-SPEC.md against the start of the plan | no difference |

Tasks 1 and 3 were done by two different agents. The agent of task 3, who wrote this file, has not seen the output of task 1's own checks (`npm run check -- --build`, one ball launched in each build in Chrome) and did not run them again.

**Cleaned up:** the server, process 19900, was stopped after its command line had been compared. Its temporary folder held only `missions`, `short` and `session.json`, and no link into the project, and is deleted.

## Decisions Made

They are the user's, and stand in 10-MEASUREMENTS.md. One part is not: the user said "10 or 15" spins, and the orchestrator chose 15.

## Deviations from Plan

None in task 3. The plan's commit ledger file was missing, so the base of the plan was taken from the parent of its first commit.

## Issues Encountered

None

## User Setup Required

None. Windows "Animation effects" was on for the session; the user can switch it back.

## Next Phase Readiness

Ready for 10-09. For it:

- `MISSION_DYNAMO_SPINS` becomes 15, and MISS-02 is reworded for 2 targets.
- Goal lamps that are not the current goal are not drawn, with the rows of 10-UI-SPEC.md. Still to settle there: the lamp sweep after a finished mission also runs over the goal lamps, and the user was not asked about that.

For session 2 (10-14): the five sounds, 15 spins, and the table without the dark diamonds.

## Self-Check: PASSED

Both files of the plan and this summary exist, `3f50146` and `9b117e5` are in the history, both replies stand in 10-MEASUREMENTS.md as they were written, and the code and the requirements are unchanged.
