---
phase: 12-first-light-finale
plan: 05
subsystem: game-rules
tags: [saucer, missions, first-light, step-clock, top-rank]

requires:
  - phase: 12-first-light-finale (12-04)
    provides: "The switch finaleRules, off by default, and ComposedGame.ranks"
  - phase: 11-lock-multiball-jackpot
    provides: "saucerUse() as the one decision at the saucer (11 D-07)"
provides:
  - "saucerUse() with a fifth argument firstLightLit, and SaucerUse with \"firstLight\"; a lit lock locks only without a multiball"
  - "Missions.getDoneCount(), endForFirstLight(), startAfresh(); STEPS_PER_SECOND is exported"
  - "src/game/first-light.ts: class FirstLight and the interface FirstLightView"
  - "Five values in tuning.ts: FIRST_LIGHT_STEPS, FIRST_LIGHT_GRACE_STEPS, FIRST_LIGHT_JACKPOT_POINTS, MISSION_RAISED_POINTS, MISSION_RAISED_STEP_POINTS"
  - "src/harness/top-rank.ts: promoteToTop(), for tests and tools only"
affects: [12-06, 12-07, 12-09, 12-11, multiball, lamps, HUD, scripted players]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 90000
  tasks: 3
  commits: 3
plan_head_before: b456865543e27209c50d3700605d107bf900134d
plan_head_after: 0f0507ee6b4e77437b5e13f28312a0928a8f4c09

tech-stack:
  added: []
  patterns:
    - "A rule that depends on rank or missions asks them on each call instead of being told, so the step of the promotion counts already"

key-files:
  created:
    - src/game/first-light.ts
    - src/game/first-light.test.ts
    - src/harness/top-rank.ts
  modified:
    - src/game/missions.ts
    - src/game/missions.test.ts
    - src/game/multiball.ts
    - src/game/tuning.ts
    - src/render/lamps.test.ts

key-decisions:
  - "FirstLight.tick() answers true from the end step on until end() or lose() is called, so a missed answer cannot leave a First Light without an end"
  - "The next catch puts out the age of the last end, because the total that its text shows is set to 0 there"
  - "promoteToTop() throws when the first promotion does nothing, so a call before the start step fails out loud"

patterns-established:
  - "FirstLight is written by the multiball alone; every reader gets FirstLightView"

requirements-completed: []

coverage:
  - id: D1
    description: "What a catch does is decided in one place for all 32 cases. First Light comes first without a multiball and without a lit jackpot, and a lit lock cannot bring a third ball"
    requirement: "FINAL-01"
    verification:
      - kind: unit
        ref: "src/game/missions.test.ts#saucerUse: what a catch does (10 D-01, 11 D-07, 12 D-02)"
        status: pass
      - kind: integration
        ref: "src/harness/replay-multiball.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A running mission can end without points and without a time-out, and the missions can start afresh with values of 100,000 to 250,000, raised once in a game"
    requirement: "FINAL-01"
    verification:
      - kind: unit
        ref: "src/game/missions.test.ts#Missions: the end of one for First Light (12 D-04)"
        status: pass
      - kind: unit
        ref: "src/game/missions.test.ts#Missions: a second round with higher values (12 D-16, D-17)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The module of First Light knows when it is lit, counts 5,640 steps with a ball in play, and keeps jackpots, total and ages. A second one and a new game start clean"
    requirement: "FINAL-01"
    verification:
      - kind: unit
        ref: "src/game/first-light.test.ts#FirstLight: when it is lit (12 D-01, D-05, D-19)"
        status: pass
      - kind: unit
        ref: "src/game/first-light.test.ts#FirstLight: the clock (12 D-06, D-08)"
        status: pass
      - kind: unit
        ref: "src/game/first-light.test.ts#FirstLight: jackpots, the end and what is left (12 D-10, D-14, D-18, D-19)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Tests and tools can bring a started game to the top rank, and no file of the shipped game imports that"
    verification:
      - kind: unit
        ref: "src/game/first-light.test.ts#promoteToTop (12-05)"
        status: pass
      - kind: other
        ref: "grep -rn 'top-rank' src: only src/game/first-light.test.ts imports it"
        status: pass
    human_judgment: false

duration: 83min
completed: 2026-12-30
status: complete
---

# Phase 12 Plan 05: Rules of First Light Summary

**The order at the saucer in 32 cases, missions that start afresh and pay up to 250,000, and a pure module with the 45 s clock and the jackpots of First Light**

Nothing in the game uses the last two yet, and nobody lights First Light: `Multiball` and `Missions` pass `false` for it until 12-06. `finaleRules` stays off by default.

## Performance

- **Duration:** 83 min, about 64 of them for the full check
- **Started:** 2026-12-30T21:25:31Z
- **Completed:** 2026-12-30T22:48:32Z
- **Tasks:** 3
- **Files:** 3 created, 5 modified

## Accomplishments

- `saucerUse()` decides with First Light, and all 32 cases stand in a table. With First Light, lock and last chance all lit the lock wins, and a comment in the table says that this is meant.
- The missions know a second round. It raises the values once in a game, and a new game has the first values again.
- `FirstLight` holds everything the finale has to remember. It asks rank and missions on each call, so it is lit on the very step of the promotion.

## The four rows that changed on purpose

A lit lock during a multiball, without First Light:

| Jackpot lit | Mission ready | Before | Now |
|---|---|---|---|
| no | no | lock | plain |
| no | yes | lock | plain |
| yes | no | lock | jackpot |
| yes | yes | lock | jackpot |

No game of today can show them, because nothing lights the lock during a multiball and a lock is used up by its catch. Checked with a script on 12 whole games (10 of them with a Double Dawn, 154,787 steps): `getSaucerUse()` and `getCatchUse()` are the same on every step before and after the change, and the lock was never lit in a multiball. The script is not in the repo. Seed 6 was cut off at the limit of 20,000 steps.

## Task Commits

1. **Task 1: What a catch does (tracer)** - `6243d36` (feat)
2. **Task 2: Missions that end silently, start afresh and pay double** - `000056f` (feat)
3. **Task 3: The module of First Light** - `0f0507e` (feat)

The plan names one commit per task, so the failing tests are in the same commit as the change. They were run first, and the check of GSD said `RED_EVIDENCE_OK` each time:

- **Task 1:** 12 of 94 tests failed, the named one with `expected 'lock' to be 'plain'`. Assessment: a lit lock locks a ball in a multiball, the planned gap.
- **Task 2:** 6 of 104 failed, the named one with `expected [ 50000, 50000, 50000, 50000 ] to deeply equal [ 100000, 150000, 200000, 250000 ]`. Assessment: no second round exists, the planned gap. The first run failed because the methods were missing, so empty ones were put in and the run repeated.
- **Task 3:** 28 of 36 failed, the named one with `expected [ 5, false ] to deeply equal [ 5, true ]`, against a class whose methods do nothing. Assessment: the planned gap.

## Controls: one rule taken out by hand

| Taken out of `first-light.ts` | Tests that fail |
|---|---|
| not lit while it is on | 1 |
| the clock stands without a ball in play | 4 |
| a new game forgets that there was one | 6 |

The file was put back and compared byte for byte.

## Decisions Made

- The three in the frontmatter. The other choices are those of the plan.
- `startAfresh()` fails a mission that still runs before it fills the queue. None can run in First Light. If one ever did, it would otherwise turn into another mission, because the running one is the head of the queue.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The steps of a control in lamps.test.ts changed**
- **Found during:** Task 1
- **Issue:** The made-up game of 12-01 also lights the lock during a multiball, which no real game does today. With the new order the two arrows blink there for the relight, so "control: without the limit the same made-up game breaks it" named steps that no longer hold.
- **Fix:** The arrow's steps are now 4079, 4143, 4168, 4197, and the comment says 394 cases on 12 lamps. It was 4143, 4168, 4197, 4228 and 384 on 11. The steps of the spinner's bolt are the same. The limit itself still holds for all 22 lamps, and the two games with the real rules did not change.
- **Files modified:** src/render/lamps.test.ts
- **Committed in:** 6243d36

**2. The clock is set by the catch and not by the start**
- **Issue:** The action says that `start()` sets the countdown, and the behavior asks for 5,400 steps left from the catch on.
- **Fix:** `onCatch()` sets it, and nothing counts before `start()`.
- **Committed in:** 0f0507e

---

**Total deviations:** 2, one of them a changed expectation in a test
**Impact on plan:** None on the rules. No scope creep.

## Issues Encountered

- The full check needed a second run of four of its parts, see below. The computer was busy with programs that are not ours.
- The first version of `first-light.test.ts` needed a second for each of five tests, because it compared on every step. It now collects the steps that are wrong and compares once: 0.2 s for the file.

## Verification

- Task 1: `types 0, tests 0`, 454 tests in 5 files. Run again after the commit as the tracer gate: passed.
- Task 2: `types 0, tests 0`, 492 tests in 4 files. No value of `tuning.ts` changed, five were added.
- Task 3: `types 0, tests 0`, 36 tests.
- **Full check on `0f0507e`, after the last change of code: `ALL PASSED`.** It ran in parts with `gate.mjs`, which does everything of `npm run check -- --build` and judges the joined result by the rules of `scripts/check.mjs`. It was not one green run:
  - Types, lint, format, build and all 44 soak files (45 tests) passed at the first run, and so did four of the eight test parts.
  - The other four parts failed at the first run: 6 tests and 1 hook ran into their own time limits (5, 30 and 60 s), and 6 tests were skipped behind that hook. None was a failed assertion.
  - Those four parts were run again on the same commit with the same limits, and passed.
  - Joined: 123 test files with 4,861 tests, 44 soak files with 45 tests.
- Not checked: nobody looked at the game in a browser. Nothing in it changed that a player could see.
- `changed: none, edited in history: none, table or packages: none`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

For 12-06:
- `Multiball.useOfCatch()` passes `false` as the last argument, with a comment that names 12-06. The constructor default of `Missions` keeps its `false`: it is for missions without a multiball.
- The order at the end is `end(missions.startAfresh())`. After a tilt it is `startAfresh()` and `lose()`. Without `startAfresh()` four missions can still count as done, and First Light would be lit again at once.
- `lose()` on a First Light that is only lit changes nothing but the ages, so `onTilt()` may call it every time. `startAfresh()` may not be called every time.
- `tick(ballInPlay)` before the look for a start makes the start step the first of the 5,640, as the plan says.
- `isLit()` stays true after a game that ended at Dawnwarden, until the next start. Readers ask for `"playing"` first.
- `promoteToTop()` throws before the start step, and also when the game is at the top already.
- FINAL-01 stays open.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-30*

## Self-Check: PASSED

The three commits are in the history, the eight files and this file exist, and the coverage block has no error (4 of 4 covered by passing tests). The built bundle holds nothing of `top-rank.ts`.
