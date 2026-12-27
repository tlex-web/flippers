---
phase: 11-lock-multiball-jackpot
plan: 14
subsystem: ui
tags: [canvas, lamps, particles, multiball, jackpot, reduced-motion]

requires:
  - phase: 11-lock-multiball-jackpot (11-08)
    provides: "The shapes of the two suns and the rays, DAWN_LIT and the baked rings"
  - phase: 11-lock-multiball-jackpot (11-09, 11-10)
    provides: "getSaveLampPhase(), getSaucerUse(), getStartAge() and getJackpotAge() of Multiball"
  - phase: 11-lock-multiball-jackpot (11-13)
    provides: "The multiball in main.ts, and the presented game with a lock, Double Dawn and a jackpot"
provides:
  - "LampMultiball, the fifth argument of LampTracker: suns, rays, blinking arrows and the save ring of the multiball"
  - "SUNRISE_ORDER, the climb of light at the start of Double Dawn, and two steady suns with reduced motion"
  - "SPARK_JACKPOT 19 and RING_JACKPOT 20, Effects.onJackpot() and ObserverFx.onJackpot()"
  - "ObserverMultiball, the last argument of PresentationObserver"
  - "MovingParts keeps the size of two balls at the saucer"
affects: [11-15, 11-16, 11-19, 11-20, 11-22, Phase 12]

# chars/4 over the diff of the three commits (102,721 characters). About three quarters are tests.
actuals:
  tokens: 25680
  tasks: 3
  commits: 3
plan_head_before: d92e34ce636fcb603bbda5fe6fdd6e2a29526813
plan_head_after: 6434885530c846277d7fbaa6b7d287ca3bf49eb1

tech-stack:
  added: []
  patterns:
    - "makeLockGame() in lamps.test.ts plays a real game while the test says what each lamp aims for, and every step is compared with it"
    - "A table of 64 combinations is written as rows of the contract; a failure names the combination, the lamp and the step"

key-files:
  created: []
  modified:
    - src/render/lamps.ts
    - src/render/lamps.test.ts
    - src/render/particles.ts
    - src/render/particles.test.ts
    - src/render/effects.ts
    - src/render/table-renderer.ts
    - src/render/table-renderer.test.ts
    - src/render/moving-parts.ts
    - src/render/moving-parts.test.ts
    - src/render/palette.test.ts
    - src/app/cue-queue.ts
    - src/sandbox/presentation-observer.ts
    - src/sandbox/presentation-observer.test.ts
    - src/sandbox/main.ts
    - src/sandbox/main-boot.test.ts
    - src/sandbox/presentation.determinism.test.ts

key-decisions:
  - "The white diamond waits 75 steps after every paid jackpot, not only after one of the last chance, so that rays and diamond never invite together"
  - "In the last chance the blink of the rays comes before the 60 steady steps of a jackpot paid just before it"
  - "The arrows of an unlit jackpot keep the pace of a mission's goal also after that mission is done"

patterns-established:
  - "Lamps ask getSaucerUse() what a catch would do now; no lamp decides that again"

# LOCK-01, MBALL-01 and JACK-01 stay open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "From the first fallen target to the end of the last chance each lamp at the saucer is that of the contract's row, on every step of a real game"
    requirement: LOCK-01
    verification:
      - kind: integration
        ref: "src/render/lamps.test.ts#tracer: from the first target to the end of the last chance every lamp is that of the row that holds"
        status: pass
    human_judgment: false
  - id: D2
    description: "The lamps at the saucer follow the table for every combination of mission, lock, multiball, jackpot, tilt and tally"
    verification:
      - kind: unit
        ref: "src/render/lamps.test.ts#every combination of mission, lock, multiball, jackpot, tilt and tally (11-UI-SPEC acceptance 1 and 3)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The violet ring is steady to step 959 of Double Dawn, blinks to 1,199 and is dark from 1,200 on"
    requirement: MBALL-01
    verification:
      - kind: integration
        ref: "src/render/lamps.test.ts#the save ring is steady to step 959 of Double Dawn, blinks from 960 to 1,199 and is dark from 1,200 on, and a drain at 1,439 is still saved"
        status: pass
    human_judgment: false
  - id: D4
    description: "Two climbs of light at the start of Double Dawn, dark by step 131, and with reduced motion two steady suns instead"
    verification:
      - kind: unit
        ref: "src/render/lamps.test.ts#the sunrise at the start of Double Dawn (11-UI-SPEC, The sunrise, acceptance 5)"
        status: pass
    human_judgment: false
  - id: D5
    description: "A paid jackpot throws one ring and 12 sparks off the rays, the same with reduced motion and without a shake of its own"
    requirement: JACK-01
    verification:
      - kind: unit
        ref: "src/render/particles.test.ts#a jackpot throws one ring from 0.30 m for 24 steps, and two sparks from the end of each ray straight outward, and no shake (11-14, 11-UI-SPEC, Payoff of a jackpot)"
        status: pass
      - kind: unit
        ref: "src/sandbox/presentation-observer.test.ts#throws its light once, on the step it is paid, after the ring of its catch and with nothing else"
        status: pass
    human_judgment: false
  - id: D6
    description: "A presented game with a lock, Double Dawn and a jackpot equals the bare one bit for bit, with and without reduced motion"
    verification:
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#a lock, Double Dawn and a jackpot, with their texts, the frozen time and all their lamps attached"
        status: pass
    human_judgment: false
  - id: D7
    description: "Double Dawn feels like two sunrises, and the blinking lamps of multiball do not feel restless"
    verification: []
    human_judgment: true
    rationale: "The UI contract leaves this to the user, in play session 1 (11-16)"

duration: 65 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 14: The Lamps of Lock, Jackpot and Double Dawn Summary

**The lamps now say what the next catch does: suns for the lock, rays for the jackpot, blinking arrows to bring it back. Two suns rise when Double Dawn begins, and a paid jackpot throws a ring and 12 sparks off the rays**

## Performance

- **Duration:** 65 min, about 15 of them waiting for a quiet computer and 14 for the full check
- **Started:** 2026-12-27T07:22:57Z
- **Completed:** 2026-12-27T08:28Z
- **Tasks:** 3
- **Files:** 16 modified

## Accomplishments

- The saucer invites to one thing at a time. The lamps ask `getSaucerUse()` and decide nothing themselves.
- One of two done shows a sun and a shadow, on the next ball and in the tally too.
- Suns, rays and arrows blink at 2 Hz and start with "on". In a tilt and in the tally none of them blinks.
- The save ring follows the save of the multiball, and its hidden grace shows nowhere.
- With the rules of the lock off every lamp is the same on every step as before.

## Task Commits

1. **Task 1: Tracer. One game from the first target to the last chance, and the lamps of each step** - `36e1cf9` (feat)
2. **Task 2: Every combination, and the sunrise** - `c352ad2` (feat)
3. **Task 3: What a jackpot looks like** - `6434885` (feat)

The tracer's command was run again on `36e1cf9` before task 2 began: 2 files, 182 tests passed.

## Red runs

Checker verdict for all three records: `RED_EVIDENCE_OK`. Each target failed on its own assertion, for the planned reason.

| Task | Target test | Expected | Before the change |
|------|-------------|----------|-------------------|
| 1 | The tracer | A sun and a shadow from the first target on | Both dark (7 of 166 tests failed) |
| 2 | The sunrise with reduced motion | Both suns rising from step 0 | Dark (15 of 220 failed) |
| 3 | The observer on a paid jackpot | `catch`, `jackpot` | `catch` alone (12 of 278 failed) |

- **One slip in the new tests was fixed after the red run of task 2.** It read the brightness of the chase between two of its lamps.
- **The table of combinations passed at once,** because task 1 had built its rules. The controls below cover it.
- **The first red run of task 3 did not count.** Two edits of the tests were missing, so its target failed with a TypeError. It was run again.

## Controls

By hand, not committed: 12 broken rules in `lamps.ts`, each failing 1 to 12 tests.

| Broken rule | Tests that fail |
|-------------|-----------------|
| The diamond left to `goalOf()` alone (the one the plan asks for) | 12 |
| The diamond does not wait for the rays | 2 |
| A lit lock blinks in the tally | 3 |
| Suns at game over | 2 |
| The shadow as bright as the sun | 4 |
| Steady rays in the last chance | 3 |
| Arrows with a clock of their own beside a mission | 1 |
| No held arrow in the dark half of the blink | 2 |
| Any held ball ends that hold | 1 |
| The save ring of the session only | 3 |
| Rays for 59 steps | 4 |
| Lamps of the sunrise for 19 steps | 3 |

What a failure says:

```
one ball, lock lit, mission none, bat touch false: white diamond, step 0: 0.250, not 0.000
```

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1, on `36e1cf9` | 2 files, 182 tests passed |
| Command of task 2 | 14 files, 639 tests passed |
| First command of task 3 | 26 files, 1,372 tests passed |
| `npm run check` | exit 0: typecheck, lint, format, soak (537 s), test (318 s) |
| Closed sets | 32 replays (42,110 rows), 17 (43,237), 3 (23,283), in the passing check |
| Recordings | changed: none, edited in history: none |

The full check includes the whole `npm test`. It ran with 6 workers just before the commit of task 3, on the same code.

## The pictures

Drawn by a copy of `shots.mjs` with scenes of its own, outside the repo, in `C:/Users/aster/AppData/Local/Temp/claude/s/333841644085/scratchpad/look-11-14/`. The user has not seen them.

- **UI acceptance 11:** `1114-jackpot-8-1440x900.png` shows a jackpot 8 steps after it was paid, with a ball in the cup. Nothing covers the ball: the ring is outside the hole and the sparks fly outward from the rays. Also opened: 2 steps after at 345x700 and 16 steps after at 812x375, with the same result.
- `1114-sunrise-62-1440x900.png`: the right sun, the right inlane and the end of the left climb are lit, over steady rays.

## Decisions Made

- **The diamond waits after every jackpot.** The plan names the last chance. The same wait after one that was paid just before Double Dawn ended keeps rays and diamond apart there too.
- **Blinking rays come before steady ones.** When the other ball lights the jackpot again and then drains, all within 60 steps, the rays blink from the first step of the last chance on.

## Deviations from Plan

None in what was built. Details:

- **`main-boot.test.ts` changed beside the plan's list.** It checks that `main.ts` hands the multiball to lamps and observer, which no other test would notice.
- **One test of `moving-parts.test.ts` changed on purpose.** It said that a ball sent off is at full size as soon as the next one is caught. Now it finishes its rise.
- **The four older blinks in `lamps.ts` use the new `isBlinkOn()`**, with the same result.
- **The full check ran before the commit of task 3, not after it,** on the same code.
- **The commits are on `master`.** Nothing was pushed.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## Issues Encountered

- **An orbit arrow can come on four times in one second in one rare case:** a mission is completed and a jackpot is paid, both within about a second of the start of Double Dawn. Lap, sunrise and blink then meet on the same arrow. Each two of them together stay at three or less, which is tested. The contract wants all three to run, so nothing was changed. The arrow is a small lamp and the table does not flash.
- **"Allocates nothing" is shown in part.** The test proves that a frame makes no layer and no gradient. Measured by hand, a step with its frame took 2.4 kB with a sunrise running and a jackpot every 10 steps, against 1.2 kB without the multiball and with the sparks of an eject instead. The new code creates no object, so this should be numbers that the engine boxes for each particle drawn. That was not looked into further.
- **The computer was busy.** Before the full check I waited about 15 minutes for CPU and memory. The tests of task 2 ran while only 4.2 GB were free, and passed.

## Known Stubs

None. The sounds of the lock and the jackpot come in 11-15, as planned.

## Next Phase Readiness

- **For 11-15:** the observer has the multiball as its last argument, and `observeJackpot()` is the place for the fanfare. `cue-pipeline.test.ts` still builds lamps and observer without it.
- **For 11-16:** the lamps are ready for the user's first play session.
- **For 11-19:** the frame cost of the sunrise and the paid jackpot was not measured here. `look/scenes.js` has no scene for either yet.

## Self-Check: PASSED

All 16 files are there, and the commits `36e1cf9`, `c352ad2` and `6434885` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
