---
phase: 11-lock-multiball-jackpot
plan: 16
subsystem: testing
tags: [play-session, user-decision, multiball, plunger, vite-preview]

requires:
  - phase: 11-lock-multiball-jackpot (11-15)
    provides: "The finished sounds of Double Dawn, the last part of the game before it can be judged"
  - phase: 11-lock-multiball-jackpot (11-12)
    provides: "The measured share of games with a lock, 65.8% of 400 for the aiming player"
provides:
  - "play-session.mjs 1: one command that builds a commit twice and serves it with a start page"
  - "Session 1 in 11-MEASUREMENTS.md: the reply word for word, one row per question, nine decision lines"
affects: [11-17, 11-18, 11-21, 11-22]

# chars/4 over the diff of the two commits (25,916 characters)
actuals:
  tokens: 6479
  tasks: 3
  commits: 2
plan_head_before: 11b2cb3eadc2d430149bf9da5dfdad93a92439bb
plan_head_after: 96e2eabb4d8b1ca5c602508d0b72b4f465e7a6fa

tech-stack:
  added: []
  patterns:
    - "A decision line holds the user's own words, and says on the same line which part got no comment"

key-files:
  created:
    - .planning/phases/11-lock-multiball-jackpot/play-session.mjs
  modified:
    - .planning/phases/11-lock-multiball-jackpot/11-MEASUREMENTS.md

key-decisions:
  - "User, play session 1: every ball that starts by itself shows the plunger, which pulls back and snaps forward, and the ball leaves exactly with the snap. Balls still start by themselves, the upper one of two first"
  - "User, play session 1: multiball in 1 of 3 games is often enough, so the rules of D-01 stay. Two balls and their click are fine"

patterns-established:
  - "The verdict of a session follows from a rule written before it. Where the user did not say it, the record says so"

# No requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "One command serves the start page and two builds of a commit, and the numbers of the quick build never reach the repo"
    verification:
      - kind: manual_procedural
        ref: "Task 1: the three pages answered with their own titles, git status of src was empty, port 5180 was byte for byte a plain build"
        status: pass
      - kind: automated_ui
        ref: "Task 1: a whole game in headless Chrome on port 5181 locked a ball, started Double Dawn and paid two jackpots, no page error"
        status: pass
    human_judgment: false
  - id: D2
    description: "The user has played and judged how often multiball comes, how two balls feel and how their click sounds, and named one change"
    verification:
      - kind: manual_procedural
        ref: "11-MEASUREMENTS.md, Session 1: the reply word for word and nine decision lines, found by the plan's command"
        status: pass
    human_judgment: false
  - id: D3
    description: "Clarity, length of the save, jackpot values, losing one of two, the suns, the blinking, following both balls and the tilt with a locked ball are put to the user"
    requirement: JACK-01
    verification: []
    human_judgment: true
    rationale: "The user was asked and gave no comment on them. Only the user can judge them, so they come up again in session 2 (11-21)"

duration: 50 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 16: Play Session 1 Summary

**The user has played: multiball in 1 of 3 games is often enough, and two balls and their click are fine. One change follows: a ball that starts by itself must show the plunger, which stands still today**

## Performance

- **Duration:** about 50 min of work, without the time the user played (task 1 about 40 min, task 3 about 10 min)
- **Started:** 2026-12-27, after `11b2cb3` (09:54:49Z)
- **Task 3:** from 12:08:52Z to 12:16Z
- **Tasks:** 3
- **Files:** 1 created, 1 modified

## Accomplishments

- One command serves the game of a commit and a second build in which multiball comes at once.
- The user has judged frequency, the feel of two balls and their click, in the user's own words.
- 11-17 has one change to carry out, and the record says why the ball leaves before the plunger today.

## What the user said

> 1 out of 3, ok, balls feel good, click ok, if two balls get stuck on top of each other in the start sling, the first shoots out first before the sling is released

Asked what should happen instead, the user chose "Show the plunger (Recommended)".

| Decision line | Value |
|---|---|
| Multiball often enough | yes |
| Clear what to do | not commented |
| Feel of two balls | fine |
| Save and relaunch | **change:** the plunger pulls back and snaps forward for every ball that starts by itself. Length of the save not commented |
| Jackpot values | not commented |
| Losing one of two | not commented |
| Look and sound | fine for the click only, the rest not commented |
| Other changes | none |
| Session 1 verdict | go on |

The full lines with the user's words are in 11-MEASUREMENTS.md, "Session 1".

## Task Commits

1. **Task 1: Tracer. One command, a start page and two builds** - `4b151d6` (docs)
2. **Task 2: Session 1** - no commit, the user played `11b2cb3`
3. **Task 3: Write the answers down** - `96e2eab` (docs)

## Results of the checks

| Check | Result |
|-------|--------|
| `npm run check -- --build` on `11b2cb3` (task 1) | exit 0: typecheck, lint, format, soak (305 s), build, dev-server, test (181 s) |
| Port 5180 against a plain build (task 1) | byte for byte equal |
| A whole game in headless Chrome on port 5181 (task 1) | lock, Double Dawn, jackpots of 40,000 and 60,000, no page error |
| Nine decision lines (task 3) | exit 0, verdict `go on` |
| Port 5180 after the session (task 3) | down, as are 5179 and 5181 |
| `node_modules` after the session folder was deleted | 5,235 files, names and sizes as before |
| REQUIREMENTS.md and `src` | unchanged |

Task 3 changed only files in `.planning`, so no test ran again.

## Decisions Made

- **The plunger is to be seen (user).** The option the user chose keeps D-15, D-16 and D-43: balls start by themselves, the upper one of two first.
- **The verdict `go on` follows from the plan's rule.** Both required answers are there, and the user named nothing that has to be met first. The user did not say "go on", and the record says so.
- **"click ok" counts for the click alone.** Suns, blinking and following both balls stay open for session 2.

## Deviations from Plan

None in what was built and recorded. Two things went differently:

- **One question more than the plan foresaw.** The plan asks again only when a required answer is missing. Here the question was what should happen instead of what the user had seen. Question and options are in the record.
- **The session server was ended by its process id, not with Ctrl+C,** so the tool did not delete its folder. The folder held only the tool's own copies and no link, and was deleted by hand.

## Issues Encountered

- **Node and Chrome play the same seed differently (task 1).** Seed 3 on the quick build ends with 629,900 points in Node and 454,800 in Chrome, while each repeats exactly in itself. The cause was not looked into. The 65.8% and the closed recordings hold for Node.
- **Whether motion was reduced is not known.** The user did not say.
- **A listing of `node_modules` with `find` hung** and was replaced by one with Node. Nothing was changed by it.

## Known Stubs

None.

## Next Phase Readiness

- **For 11-17:** one change, on the line `Save and relaunch`. The cause stands under "For 11-17" in the record. Two rows of 11-UI-SPEC.md ask for today's behavior and change with it. All values of the rules stay.
- **To watch in 11-17:** a pull that can be seen needs time, and a ball starts after 12 steps of rest now. A longer wait would move the games with two balls, and with them the measured reference and any recording of such a game. A picture that uses the rest steps would not.
- **For session 2 (11-21):** open are clarity, the length of the save, the jackpot values, losing one of two, the suns, the blinking, following both balls, the tilt with a locked ball and the silent kick after 2 s. New to judge is the plunger. Ask again whether motion is reduced.
- **For 11-18 and the review:** the difference between Node and Chrome above.

## Self-Check: PASSED

Both files are there, the commits `4b151d6` and `96e2eab` are on `master`, and the coverage block is read without an error.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
