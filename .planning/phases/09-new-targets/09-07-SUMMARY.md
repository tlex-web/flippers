---
phase: 09-new-targets
plan: 07
subsystem: testing
tags: [orbits, spinner, skill-shot, drain-bot, probes, rules]

requires:
  - phase: 09-new-targets (09-05)
    provides: "The spinner, BallPaths and TableTargets"
  - phase: 09-new-targets (09-06)
    provides: "The orbit lines, Orbits and the way from the session to TableTargets"
provides:
  - "aimedFlip(): one aimed flip from a bat, with callbacks per step and contact and room for rules"
  - "orbit-shots probe: paid shots from both bats, 82 launches that pay none, a failing control"
  - "approvedPlus(kinds): the approved table plus the new parts of the named kinds"
  - "BotBallSetup.rules: extra rules in the drain bot, with onSwitch, off when left out"
  - "Turns of a launched ball pay only once the ball is clear of the chute"
  - "isOrbitLit() is false with the ball in the chute"
affects: [09-08 spinner look and sound, 09-10 orbit lamps, 09-13 soak, 09-16 saucer, 09-18 saucer probe]

# chars/4 over the diff of the three code commits
actuals:
  tokens: 13586
  tasks: 3
  commits: 3
plan_head_before: 9f21e12abf6ee2a0c5481292826d20f5633250a8
plan_head_after: d0d8f76567669b694b61715fdc846fa9f2e60d4d

tech-stack:
  added: []
  patterns:
    - "A probe of one new part plays on approvedPlus(), so later parts do not change its balls"
    - "A launch is over when the whole ball is left of the chute wall, the test that starts the ball save"

key-files:
  created:
    - src/harness/aimed-flip.ts
    - src/harness/orbit-shots.test.ts
  modified:
    - src/game/table-targets.ts
    - src/game/orbits.ts
    - src/table/spec.ts
    - src/harness/drain-bot.ts
    - src/harness/table-variants.ts
    - src/harness/pads.test.ts
    - src/sandbox/skill-shot-e2e.test.ts
    - scripts/check.mjs

key-decisions:
  - "The spinner line keeps its end at x 2.95: no shorter end stops the free spins without losing spins of completing shots"
  - "Turns of a launched ball are kept until it is clear of the chute, then paid at once, or lost when it falls back"
  - "A ball in the chute (right of its wall and below the wall's top) forgets its bat touch"

patterns-established:
  - "Probe limits that were measured at 0.10 m say so, and other ball sizes get their own"

# The plan's requirements (ORB-01, SPIN-01, SPIN-02) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "Aimed shots from each bat score on the far orbit lane, never twice per flip"
    verification:
      - kind: integration
        ref: "src/harness/orbit-shots.test.ts#orbit shots from the bats"
        status: pass
    human_judgment: false
  - id: D2
    description: "No launch held 0 to 81 steps pays an orbit before a bat touches the ball"
    verification:
      - kind: integration
        ref: "src/harness/orbit-shots.test.ts#launches"
        status: pass
    human_judgment: false
  - id: D3
    description: "The same switch with the same award decides the skill shot for all 82 holds, with and without spinner and orbit lines"
    verification:
      - kind: e2e
        ref: "src/sandbox/skill-shot-e2e.test.ts#the skill shot does not see the spinner and the orbit lines"
        status: pass
    human_judgment: false
  - id: D4
    description: "20 bot balls are identical to the last bit without the lines, with them, and with their rules"
    verification:
      - kind: integration
        ref: "src/harness/drain-bot.test.ts#plays the same 20 balls"
        status: pass
    human_judgment: false
  - id: D5
    description: "A launch that falls back onto the plunger earns nothing, and one into the field earns every turn"
    verification:
      - kind: e2e
        ref: "src/sandbox/skill-shot-e2e.test.ts#a launch earns spinner points only in the field"
        status: pass
      - kind: unit
        ref: "src/game/table-targets.test.ts#the launch chute"
        status: pass
    human_judgment: false
  - id: D6
    description: "With a ball in the chute no orbit would pay"
    verification:
      - kind: unit
        ref: "src/game/table-targets.test.ts#the launch chute"
        status: pass
    human_judgment: false

duration: 28min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 07: Spinner and Orbits on the Real Table Summary

**Both bats score orbits with real flips (21 of 144 starts on the right, 17 on the left) and no launch does. Launches that fall back onto the plunger no longer earn spinner points, and a ball in the chute has no orbit to win. All replays stay bit-identical in both blocks.**

## Performance

- **Duration:** 28 min
- **Started:** 2026-12-24T05:30Z
- **Completed:** 2026-12-24T05:58Z
- **Tasks:** 3
- **Files:** 15 (2 new)

## Task Commits

1. **Task 1: tracer, orbit shots from both bats and none from a launch** - `7b8fc22` (test)
2. **Task 2: launches and bot balls are the same** - `72cdd48` (test)
3. **Task 3: no free spins, no orbit light in the chute** - `d0d8f76` (fix)

## Verification Results

| Check | Result |
|---|---|
| Task 1 verify command | exit 0, 11 tests, `orbit-shots/flips: flights=264 rightFromLeftBat=21 leftFromRightBat=17`, `orbit-shots/launches: launches=82 goingUp=3` |
| Reach counts of `pads.test.ts`, before and after the move | the same at 0.10, 0.12 and 0.09 m |
| Task 2 verify command | exit 0, 28 tests. No existing expectation of `drain-bot.test.ts` changed |
| `npm run check` on the tree of 72cdd48 | exit 0, all five checks exit 0 |
| Task 3, new tests before the change | 5 failed, on both findings |
| Task 3 verify command | exit 0, 558 tests, `replay-v11: replays=32 rows=42110` |
| `npm run check` on the tree of d0d8f76 | exit 0: typecheck, lint, format, soak and test all exit 0 |
| `npm run check -- --only build,dev-server,size-0.12,size-0.09` | exit 0 for all four |
| Recordings, package.json, package-lock.json | no difference |

### Shots and launches

- **Paid shots of 144 starts per bat (132 have room for the ball):** left bat 21 on the right and 0 on the left, right bat 17 on the left and 0 on the right. Never more than one per flip. Limits: 15 and 9.
- **Before and after task 3** these numbers are the same, 21 and 17. In a finer grid (880 and 870 flips) they are 143 and 114 both times.
- **Skill shot:** 30 of 82 holds are decided by a switch, the same one with the same award on both tables. Holds 52 to 56 turn the spinner on the way and its points are paid.
- **Bot:** 20 balls with 109 turns and 15 orbits, identical to the approved table's.

### The two measurements of task 3

**A) Where balls cross the spinner's line (y 1.6), by x:**

| Ball | x |
|---|---|
| Launch that falls back without having left the chute | 2.9172 and up (3,201 strengths from 0.55 to 1) |
| Launch into the field | up to 2.9075 |
| Aimed shot that completes the orbit | up to 2.9295 (2.9046 in the 144 starts) |
| The same shots at the orbit line (y 1.75) | up to 2.8587 |

An end that stops every returning launch has to lie at 2.917 or below, and then completing shots at 2.921 and 2.930 lose their spins. So no such end exists, and `RIGHT_LANE_LINE_END_X` stays at 2.95. As the plan says for this case, a launch's turns now pay only once the ball has left the chute for good.

Of 1,601 strengths around the edge of the chute wall, 49 launches turned the plate and fell back: none is paid. 1,421 turned it and reached the field: all their turns are paid. In 43 of 1,417 such launches a turn came before the ball was clear of the chute, so these turns are kept and paid then, not dropped.

**B) How often the orbit flag is on when a ball enters the chute from the field:** 0 of 313 entries in 1,600 bot balls (seeds 1000 to 2599), and 0 of 115 aimed flips that ended in the chute. The case is real by the rule but was never seen. It is closed anyway.

### Failing controls

Each change was made for real and taken back.

| Change | Result |
|---|---|
| Bumper and sling hits kept from `Orbits`, bat touch assumed at the serve | holds 58, 59 and 63 pay. With the hits none pays |
| The same condition taken out of `TableTargets` | the bats score 4 and 9 on their near lanes, where 0 is expected |
| No early return in `SkillShot.resolve()` | holds 51 to 56 fail, each by itself |
| Launch turns paid at once, as before | 4 tests fail |
| Kept turns dropped | 2 tests fail |
| Bat touch cleared by the ball save's test read the other way round, without a height | 5 tests fail, and the right lane falls from 21 paid shots to 15 |

## Findings

1. **Hold 65 does not cross an orbit line.** D-11 and the research name 58, 59, 63 and 65. The ball of hold 65 goes up the left lane but turns between y 1.85 and 1.75, so it misses the line. The rule of D-11 is not affected. The comment in `orbits.ts` now names three holds.
2. **The ball save's test alone is the wrong one for the chute.** It is true from x 2.8 on, where many right orbit shots pass. The chute test is now "right of the wall and below its top".
3. **A few launches come back to the plunger with paid spins**, 5 of 3,201 strengths and none of the 82 holds. They played bumpers or lanes first and fell into the chute later. The plan's action exempts them ("without having touched anything that scores"); its acceptance line, read word for word, does not.
4. **The plate still turns for a launch that falls back**, without points, tick or feedback, like a plate after a tilt. For 09-08.

## Decisions Made

- Kept turns pay what a turn pays in the step in which they are paid, so the lamp stays right about them. They can be up to 50 steps old.
- A shot from the field keeps its turns when the ball then falls into the chute.
- The hold of the arrow after an award (09-UI-SPEC, 60 steps) is not part of `isOrbitLit()`. A ball could reach the chute within it. For 09-10.

## Deviations from Plan

**1. [Rule 2 - Missing functionality] `BotBallSetup.rules` may also have `onSwitch`**
- **Issue:** with `service()` alone the orbit rule in the bot never hears a bumper or a sling and pays too much.
- **Fix:** the bot passes each registered switch on. Nothing of its decisions changed.
- **Commit:** 72cdd48

**2. [Rule 1 - Changed behavior] `compose-game.test.ts` is not in the plan's file list**
- **Issue:** its case for hold 51 expected the 200 points that task 3 takes away.
- **Fix:** it now expects no points, the ball back on the plunger and the skill shot open again.
- **Commit:** d0d8f76

**3. The limits of the flips are 15 and 9, not half of 21 and 17.** The plan asks for half of what is measured and also for half of the research's share, which is 14.3 and 8.4. The stricter one holds.

**4. [Rule 1 - Bug] `orbit-shots.test.ts` at other ball sizes**
- **Issue:** its limits were measured at 0.10 m and failed at 0.12 and 0.09 m. No check runs it there.
- **Fix:** the list of holds is asserted for the shipped ball only, and other sizes get lower limits (0.12 m gives 13 and 11 shots, 0.09 m 19 and 19).
- **Commit:** d0d8f76

**5.** `table-world.test.ts` is in the plan's list and did not change, because the line did not.

## Issues Encountered

None.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- 09-18: `aimedFlip({ table, bat, place, roll, maxSteps, rules, onEvent, onStep })` returns null for a start without room. `FLIP_PLACES` and `FLIP_ROLLS` are the 144 starts.
- 09-16: a caught ball is not in the chute, so the catch still has to call `orbits.reset()`. If an eject should count as a launch or not is open; today its turns pay at once.
- `followLaunch()` is written for one ball in play. More balls need the launch state per ball.

## Self-Check: PASSED

- Found: `src/harness/aimed-flip.ts`, `src/harness/orbit-shots.test.ts`
- Found in history: `7b8fc22`, `72cdd48`, `d0d8f76`
