---
phase: 09-new-targets
plan: 21
subsystem: planning
tags: [play-session, saucer, plunge, guide-wall, user-decision, preview-servers]

requires:
  - phase: 09-new-targets (09-18)
    provides: "The bot's numbers for both places of the saucer, and the eject speed of each"
  - phase: 09-new-targets (09-20)
    provides: "The finished look, the baked cabinet flash and the earlier warning tone"
provides:
  - "The user's decisions: saucer at A (1.45, 4.60), full plunge fine, guide wall fine, verdict go on"
  - "Section Session 1 in 09-MEASUREMENTS.md with the six decision lines that 09-22 reads"
  - "play-session.mjs: one command that exports, builds and serves the builds of a play session, with a start page"
  - "The list of seven points that session 2 (09-25) has to ask"
affects: [09-22 after session 1, 09-25 last play session, Phase 10, Phase 11]

# chars/4 over the changed lines of the two commits
actuals:
  tokens: 5729
  tasks: 3
  commits: 2
plan_head_before: 68f557210e012726cff738192f90a409ca558e9c
plan_head_after: 1ae8378635a89b69b3b14f9325d120e3d6bb61fc

tech-stack:
  added: []
  patterns:
    - "Several builds are served by one process through Vite's preview function, so no server can outlive it"
    - "A folder made by a tool carries a record of who made it, and only a folder with that proof is deleted later"

key-files:
  created:
    - .planning/phases/09-new-targets/play-session.mjs
  modified:
    - .planning/phases/09-new-targets/09-MEASUREMENTS.md

key-decisions:
  - "User decision, session 1: the saucer stays at A (1.45, 4.60), radius 0.08 m, eject 0.85 m/s"
  - "User decision, session 1: the changed full plunge is fine (D-03) and the guide wall is fine (D-01)"
  - "Not commented in session 1 and open for session 2: catch, balls that roll over the hole, hold, eject, the cup's three sounds, the fanfare's loudness, the shake that cannot be seen"

patterns-established:
  - "The start page of a play session says whether the browser reports reduced motion"

# The plan's requirements (SCOOP-01, TARG-01) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "One command serves A, B and the approved table, one address each, with a start page"
    verification:
      - kind: other
        ref: "the first verify command of task 1 (exit 0), and one ball launched per build in headless Chrome without a console error"
        status: pass
    human_judgment: false
  - id: D2
    description: "The game has no switch between the places: src is unchanged and build A equals a plain build byte for byte"
    verification:
      - kind: other
        ref: "git status --porcelain -- src index.html vite.config.ts (empty); index-CiDojwqd.js compared with npx vite build"
        status: pass
    human_judgment: false
  - id: D3
    description: "The user named the place and said that the plunge and the wall are fine"
    verification:
      - kind: other
        ref: "the first verify command of task 3 (exit 0)"
        status: pass
    human_judgment: true
    rationale: "The command finds the lines. Whether the quoted reply backs each of them is for a reader to compare"
  - id: D4
    description: "How the catch, the hold, the eject and the new sounds feel"
    verification: []
    human_judgment: true
    rationale: "The reply has no word on them, so session 2 has to ask"

duration: 40min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 21: Play Session 1 Summary

**The user keeps the saucer at A (1.45, 4.60) and finds the changed full plunge and the wall above the targets fine. The catch, the hold, the eject and the new sounds have no word of the user yet.**

## The answer

> A, plunge ok, wall ok

| Line in 09-MEASUREMENTS.md | Value |
|---|---|
| Saucer place | A (1.45, 4.60) |
| Catch and eject | not commented |
| Full plunge | fine |
| Guide wall | fine |
| Other changes | none |
| Session 1 verdict | go on |

Windows' animation effects were on, so the motion could be seen.

**Not commented, and to be asked in session 2 (09-25):**

1. The catch: too hard to hit, or too often without aiming
2. Balls that roll over the hole without a catch, about one in three of those that cross it
3. The hold of one second
4. The eject to the left bat
5. The cup's three sounds, and whether the warning is heard rising from its start
6. The loudness of the fanfare when the bank is cleared
7. The shake of a hit target or a catch, which is too small to be seen

## Performance

- **Duration:** about 40 min of work, without the wait for the answer
- **Completed:** 2026-12-24
- **Tasks:** 3
- **Files:** 2, both in `.planning`

## Task Commits

1. **Task 1: tracer, one command and three builds** - `d58091f` (docs)
2. **Task 2: session 1** - no commit, the user's answer
3. **Task 3: the answers written down** - `1ae8378` (docs)

## The tool

`node .planning/phases/09-new-targets/play-session.mjs 1 [--c y=,radius=,eject=,hold=,guide=<slope>|none]`

It serves a start page on port 5179, A, B and the approved table on 5180 to 5182, and C on 5183. The pages answered after 3.6 to 8.4 s.

- **Ending it.** Ctrl+C, Ctrl+Break and closing the window stop the servers and delete the folder. A hard kill ends the servers too and leaves only the folder; the next start says so and deletes it.
- **It never stops another program.** It names the one that holds a port and exits.

## Verification Results

| Check | Result |
|---|---|
| Task 1, titles of the three builds | exit 0 |
| Task 1, nothing changed in `src`, `index.html`, `vite.config.ts` | exit 0 |
| Task 3, the six decision lines | exit 0 |
| Task 3, port 5180 | "5180 is down", exit 0 |
| `git log d58091f..HEAD -- src scripts index.html` | empty |
| `npm run check -- --build --sizes` on the played commit `d58091f` | exit 0, all ten checks. Not run again, because only `.planning` changed since |
| Script of A against a plain build | the same, byte for byte. B differs |
| C with `guide=0.32`, with `guide=none`, and with `y=4.6,radius=0.1,eject=0.85` | each builds, loads without an error and differs from A |
| Full plunge with `guide=none` | meets target 720 at 4.24 to 4.53 m/s |

## Decisions Made

All by the user, see "The answer".

## Deviations from Plan

**1. The preview servers run inside the tool,** not as programs of their own. Vite's command line refuses a second preview of one project (08-11), and a server of its own could be left behind.

**2. A start page on port 5179.** It holds the links, the keys, a word on the sound, and whether the browser reports reduced motion.

**3. That a full plunge meets the top target without the wall was shown by running the exported copy headless.** In the browser that target stays up and pays nothing, because only a hit on its front counts.

**4. The servers did not outlive the agent that built the tool.** The orchestrator started them again for the user and stopped them after the answer.

**Commits on `master`**, as the brief for this phase says. Nothing was pushed.

## Issues Encountered

None.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- **09-22:** its precondition holds, the last verdict line is `go on`. Place, plunge, wall and other changes need no change, and "not commented" asks for none, so no source file changes because of session 1.
- **09-25:** the seven points above have to be in the message of session 2. The text in its plan asks only whether the sounds of the cup stay pleasant; the other points are not in it. Argument `2` goes into `play-session.mjs` beside `sessionOne()`; the title and the text of the start page name session 1 and need the new ones.
- **Phases 10 and 11:** the cup's place is decided by play, so missions, lock and jackpot can count on it. The approval of the whole table is session 2.

## Self-Check: PASSED

- Found: `play-session.mjs`, the section "Session 1" in `09-MEASUREMENTS.md` with its six decision lines
- Found in history: `d58091f`, `1ae8378`
