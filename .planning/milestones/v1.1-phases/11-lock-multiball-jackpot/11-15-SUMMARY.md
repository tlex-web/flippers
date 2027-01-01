---
phase: 11-lock-multiball-jackpot
plan: 15
subsystem: audio
tags: [web-audio, cues, voice-pool, multiball, jackpot, collision-bus]

requires:
  - phase: 11-lock-multiball-jackpot (11-14)
    provides: "ObserverMultiball, the last argument of PresentationObserver, and the light of a paid jackpot"
  - phase: 11-lock-multiball-jackpot (11-09, 11-10)
    provides: "The counters of lock, start, end, relight and jackpot, getJackpotAge() and getJackpotNumber()"
  - phase: 11-lock-multiball-jackpot (11-02, 11-05)
    provides: "Hits of two balls on the bus as kind \"ball\", and getSelfLaunchCount()"
provides:
  - "Eight cue kinds with their recipes, 41 in all: lockLit, ballLocked, doubleDawn, jackpot, jackpotUp, jackpotLit, multiballEnd, ballClack"
  - "CueFeedback.attachMultiball(), and fanfareRings() with a second argument for the age of a jackpot"
  - "observeDrain(): a drain sounds, flashes and shakes by its result"
  - "BallClack in src/app/ball-clack.ts, the click of two balls"
  - "presentedGame() and dawnGame() in cue-pipeline.test.ts: the game of main.ts with cues and audio, with and without Double Dawn"
affects: [11-16, 11-19, 11-20, 11-22, Phase 12]

# chars/4 over the diff of the four commits (115,274 characters). Most of it is tests.
actuals:
  tokens: 28818
  tasks: 3
  commits: 4
plan_head_before: 679a45ffd2beb4e03ebe3601815442aa54770cfb
plan_head_after: 35f5f956fd1451fe1224a1463ac146a59b106459

tech-stack:
  added: []
  patterns:
    - "A test takes the voices from a spy on VoicePool.add and checks that each node stops at its own end"
    - "Whole games are compared with an earlier commit by step count, line count and a hash of every cue, flash and shake"

key-files:
  created:
    - src/app/ball-clack.ts
    - src/app/ball-clack.test.ts
  modified:
    - src/app/cue-queue.ts
    - src/app/cue-queue.test.ts
    - src/audio/recipes.ts
    - src/audio/recipes.test.ts
    - src/audio/voice-pool.test.ts
    - src/audio/audio-engine.test.ts
    - src/render/effects.ts
    - src/sandbox/presentation-observer.ts
    - src/sandbox/presentation-observer.test.ts
    - src/sandbox/cue-pipeline.test.ts
    - src/sandbox/presentation.determinism.test.ts
    - src/sandbox/ball-size.test.ts
    - src/sandbox/main.ts

key-decisions:
  - "When a mission and a promoting jackpot fall on one step, the mission sounds as missionDone and jackpotUp tells the rank; beside a jackpot that does not promote, a mission's own promotion keeps rankUp"
  - "lockLit takes the place of a sweep's sound too, because it begins with the same two notes"

patterns-established:
  - "A sound for a hit that no rule knows is a listener of its own on the bus, with a tick() for its wait"

# MBALL-02, MBALL-05 and JACK-01 stay open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "With bumper cues on every step and a full pool, every node of jackpot and jackpotUp stops at its own end"
    requirement: JACK-01
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#tracer: with bumpers on every step and a full pool, every node of both fanfares stops at its own end and none earlier"
        status: pass
    human_judgment: false
  - id: D2
    description: "The first jackpot of a game is one jackpotUp, and each later one of a multiball is a semitone higher, up to five"
    requirement: JACK-01
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#acceptance 22: the first one of a game is one jackpotUp, and each one after it a semitone higher"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every row of \"When a ball drains\" has its sound, flash and shake, and losing one of two balls has two soft notes, 0.4 and no shake"
    requirement: MBALL-05
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#what a drain sounds and looks like (11-15, D-22, 11-UI-SPEC, When a ball drains, acceptance 23)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Lock, locked ball, start and relight can be heard, and a saved ball that starts by itself is a launch"
    requirement: MBALL-02
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#lock, start and relight of Double Dawn on the real table (11-15, 11-UI-SPEC, Rules)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Two balls that hit each other click, at most once in 12 steps and not below 1 m/s, also on the ball in the cup and on a tilted table"
    verification:
      - kind: unit
        ref: "src/app/ball-clack.test.ts"
        status: pass
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#two balls that meet, in the game (11-15, D-30, 11-UI-SPEC acceptance 24)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Three whole games with one ball push the same cues, flashes and drain shakes on the same steps as before this plan"
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#three whole games push the same cues on the same steps as on 679a45f, and nothing of Double Dawn"
        status: pass
    human_judgment: false
  - id: D7
    description: "A jackpot is heard clearly while both balls are in the bumpers, and the eight sounds fit"
    verification: []
    human_judgment: true
    rationale: "Nobody has listened to the sounds yet. The UI contract leaves this to the user, in play session 1 (11-16)"

duration: 60 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 15: Double Dawn Can Be Heard Summary

**Eight synthesized sounds for lock, start, jackpots that rise by a semitone, a ball lost lightly and the click of two balls. On the audio graph no other sound can cut a jackpot off, and one-ball games sound exactly as before**

## Performance

- **Duration:** 60 min
- **Started:** 2026-12-27T08:55:22Z
- **Completed:** 2026-12-27T09:55Z
- **Tasks:** 3
- **Files:** 2 created, 13 modified

## Accomplishments

- A jackpot rings to its last sample while bumpers sound on every step and all 16 voices are in use.
- What a drain sounds like depends on what it costs: a save, one ball left, or the end of the turn. Two balls in one step make one sound.
- No tick of a mission is heard while its time stands or when it jumps to 10 s.
- Two balls that meet click, in the field, on the ball in the cup and after a tilt.
- The 33 older recipes have not changed by a number.

## Task Commits

1. **Task 1: Tracer. A jackpot from the catch to the last sample, with both balls in the bumpers** - `010178e` (feat)
2. **Task 2: Lock, start, relight, and four ways to lose a ball** - `5047bb6` (feat)
3. **Task 3: Two balls click**
   - The played ball of the size checks launches the second one - `7c13457` (test)
   - The click - `35f5f95` (feat)

The tracer's command was run again on `010178e` before task 2 began: 10 files, 439 tests passed.

## Red runs

Checker verdict for all three records: `RED_EVIDENCE_OK`. Each target failed on its own assertion, for the planned reason.

| Task | Target test | Expected | Before the change |
|------|-------------|----------|-------------------|
| 1 | The tracer | `jackpotUp` on the step of the catch | No fanfare (6 of 31 tests failed) |
| 2 | One of two is lost | `multiballEnd` | `drain` (14 of 52 failed) |
| 3 | A hit of 1 m/s or more | One `ballClack` | Nothing (7 of 8 failed) |

- **The verdict for task 2 came late.** The red run was made before the change, but my record of it named the test wrongly. I corrected the record and ran the checker only after the code was written.
- **Seven new tests of task 2 passed at once,** because nothing had to change for them: the three rows of a one-ball drain, the two rows of a single last ball, the ticks of acceptance 25, and the comparison of whole games.

## Controls

**In the suite:** with the rank of a middle sound, both fanfares are cut off in the same game.

**By hand, not committed:** 17 broken rules, each failing at least one test.

| Broken rule | Tests that fail |
|-------------|-----------------|
| A light drain flashes in full | 7 |
| A saved ball of a multiball growls | 4 |
| After a tilt every drain growls | 2 |
| No sound for the lost one of two | 3 |
| Two saves in a step sound twice | 5 |
| `lockLit` sounds over a fanfare | 2 |
| Only one hum is taken back | 2 |
| `rankUp` beside a jackpot that promotes | 2 |
| Each jackpot one place too high | 2 |
| No launch for a ball that starts by itself | 2 |
| A relight keeps the hum | 3 |
| A jackpot has no quiet time in the observer | 1 |
| Nor in the feedback | 2 |
| The jump to 10 s ticks | 4 |
| The click waits 11 steps | 2 |
| Soft hits click | 2 |
| A silent hit starts the wait again | 1 |

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1, on `010178e` | 10 files, 439 tests passed |
| Command of task 2 | 26 files, 1,430 tests passed |
| First command of task 3, with all of `src/sandbox` | 22 files, 680 tests passed |
| `npm run check -- --build --sizes`, first run | exit 1: the size check at 0.09 m failed, as it does on `679a45f` (see Deviations) |
| The same after the repair | exit 0: typecheck, lint, format, soak (421 s), build, dev-server, sizes 0.12, 0.10 and 0.09, test (167 s) |
| Closed sets | equal: 32 replays (42,110 rows), 17 (43,237), 3 (23,283) |
| Recordings | changed: none, edited in history: none |

The full check ran with 6 workers just before the commit of task 3, on the same code. It includes the whole `npm test`.

**One-ball games:** three seeded games (22,803 steps, 2,625 lines of cues, flashes and shakes, at least 28 of the 33 older kinds) were taken on `679a45f` and give the same hash now. `missionDone`, `missionFail`, `skillShot` and `ballLost` do not occur in them. Their own tests cover those.

**Peaks:** computed once by hand from the recipes. The sines and triangles match the contract (0.39, 0.44, 0.31, 0.40). The sounds with sawtooths or squares come out 1.17 to 1.21 times as high as the contract says, and so does `rankUp`, which has not changed. So the difference lies in my computation and not in the new recipes.

## Decisions Made

- **A rank is told once.** If a mission is completed on the step of the jackpot that promotes, it sounds as `missionDone` beside `jackpotUp`. The contract says "never `rankUp` beside it". Beside a later jackpot, which promotes nobody, a mission's own promotion keeps `rankUp`, or nothing would tell it.
- **`lockLit` replaces a sweep too.** The contract names only `bankClear`. Two targets with one shot often light the first lock, and `sweep` is the first two notes of `lockLit`: together they would only be louder. The points of the sweep stay.
- **Values the contract leaves open:** the low-pass of `doubleDawn` has the q of the orbit's hum (0.8), and `ballClack` varies by 20 cents like a target's clack.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The size check at 0.09 m failed, and had done so before this plan**
- **Found during:** Task 3, in the first full check
- **Issue:** `ball-size.test.ts` plays one ball and waits for its drain. Since 11-12 the rules of the lock are on. At 0.09 m, a size that does not ship, the ball lights the lock and is caught. It then waits in the cup for the second ball, which nobody launched. The same test fails on `679a45f`, and passes there with the rules of the lock off. No earlier plan of this phase names a run with `--sizes`.
- **Fix:** the test launches the waiting ball, as a player would. No limit changed.
- **Files modified:** src/sandbox/ball-size.test.ts
- **Verification:** the ball drains at step 3,275 with one relaunch. At 0.10 and 0.12 m the reported numbers are the same as before (drain at steps 852 and 1,643)
- **Committed in:** 7c13457

---

**Total deviations:** 1 auto-fixed (1 blocking), in a test alone
**Impact on plan:** one more commit. Nothing that ships changed by it.

Details:

- **Two test files changed beside the plan's list.** `audio-engine.test.ts` counts how many kinds a full pool refuses, and `ballClack` is one more. `presentation.determinism.test.ts` now also attaches the multiball and `BallClack`, so the proof that presentation changes nothing covers them. One of its tests expected a sweep where the lock lights now.
- **`particles.test.ts` did not change,** and `effects.ts` only in a comment: `onDrain()` stays as it was and is called less often.
- **The observer also reads `getBallCount()`** of the session, to know whether another ball is left after a tilt.
- **The full check ran before the commit of task 3, not after it,** on the same code.
- **The commits are on `master`,** one per task and none for a red run. Nothing was pushed.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## Issues Encountered

- **"Two balls that lie together for 600 steps" fall asleep in the engine** after about 60 reported hits. The test drops one onto the other in the chute: one click, for the first hit. Balls that lie together and stay awake are covered by made-up hits on every step, which click every 12 steps when they are hard and never when they are soft.
- **"Allocates nothing" was read and not measured.** The new code in `observe()` and in the listener creates no object.

## For the User

- **The kick that frees two wedged balls has no sound.** The observer does not read `getBallSearchCount()`, so the kicks after a tilt have been silent since Phase 6 as well. The contract says nothing about it, so nothing was added.

## Known Stubs

None.

## Next Phase Readiness

- **For 11-16:** the game is ready for play session 1. Nobody has heard the new sounds yet. To listen for: the two swells of Double Dawn, whether a jackpot stands out among the bumpers and rises from one to the next, whether losing one of two balls is light enough, and whether the click of two balls fits and is not too frequent.
- **For 11-19:** a click draws nothing, and the new sounds add no work to a frame but the nodes of their voices.
- **For Phase 12:** a further fanfare needs a voice of high rank. 12 of 16 are taken.

## Self-Check: PASSED

All 15 files are there, and the commits `010178e`, `5047bb6`, `7c13457` and `35f5f95` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
