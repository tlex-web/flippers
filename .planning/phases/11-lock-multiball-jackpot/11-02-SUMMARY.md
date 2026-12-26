---
phase: 11-lock-multiball-jackpot
plan: 02
subsystem: physics
tags: [planck, static-body, held-ball, multiball, saucer, determinism]

requires:
  - phase: 09-new-targets (09-16)
    provides: "holdBall() and releaseBall(), which take a held ball out of the simulation"
provides:
  - "A held ball is a static body while another ball is on the table, and out of the simulation while it is alone"
  - "PlanckWorld.refreshHeld() and takeOut() (private), and the list of held balls with their places"
  - "releaseBall() asks the list of held balls, no longer isActive()"
  - "The new contract of holdBall() in types.ts: other balls bounce off it, and it does not move"
affects: [11-03, 11-05, 11-06, 11-07, 11-12, Phase 12]

# chars/4 over the diff of the two task commits.
actuals:
  tokens: 5807
  tasks: 2
  commits: 2
plan_head_before: f13efa802821d8c177fb1a7abd5b62bf3179ee48
plan_head_after: c3ea1a64d2d8798c3237600c9259ee7111b2a290

tech-stack:
  added: []
  patterns:
    - "What is held is asked of a list that hold, release and remove write, never of the state of the engine's body"
    - "A body that was static for a while goes back to its exact place before it is dynamic again"

key-files:
  created: []
  modified:
    - src/physics/planck-world.ts
    - src/physics/types.ts
    - src/physics/hold-release.test.ts

key-decisions:
  - "A held ball is put back on its exact place whenever it stops being solid, not only at the release: the other ball can be gone before the release"
  - "A test shot at the held ball ends when the thrown ball is back at the distance it came from, before it can move a bat"

patterns-established:
  - "The old hold as a control: replace refreshHeld() of one world by a function that does nothing"

# MBALL-05 stays open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "While a second ball is on the table, a ball that meets the held one bounces off and never comes nearer than 0.18 m"
    requirement: MBALL-05
    verification:
      - kind: unit
        ref: "src/physics/hold-release.test.ts#no shot comes nearer than 0.18 m, center to center"
        status: pass
      - kind: unit
        ref: "src/physics/hold-release.test.ts#control: with the old hold no shot hits, and shots pass through the middle"
        status: pass
    human_judgment: false
  - id: D2
    description: "A game with one ball is equal bit for bit"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts, replay-targets.test.ts, replay-missions.test.ts"
        status: pass
      - kind: unit
        ref: "src/physics/hold-release.test.ts#a held ball is solid only while another one is on the table"
        status: pass
    human_judgment: false
  - id: D3
    description: "The way of a ball after its release is the same whether or not it was hit while it was held"
    requirement: MBALL-05
    verification:
      - kind: unit
        ref: "src/physics/hold-release.test.ts#after any hit the held ball is sent off on the way of one that was never hit"
        status: pass
      - kind: unit
        ref: "src/physics/hold-release.test.ts#also when the other ball is still on the table, clear of that way"
        status: pass
    human_judgment: false
  - id: D4
    description: "A hit on the held ball gives the other one no speed it did not have, and a catch beside another ball does not fling it"
    requirement: MBALL-05
    verification:
      - kind: unit
        ref: "src/physics/hold-release.test.ts#no hit makes the other ball more than 0.05 m/s faster"
        status: pass
      - kind: unit
        ref: "src/physics/hold-release.test.ts#a catch with a ball 0.12 m beside the cup, at $degrees degrees, parts the two without a fling"
        status: pass
    human_judgment: false

duration: 14min
completed: 2026-12-26
status: complete
---

# Phase 11 Plan 02: The Held Ball Is Solid Summary

**A ball in the cup is a static body while another ball is on the table, so the other one bounces off it. Alone it stays out of the simulation, and all three closed recording sets are equal bit for bit**

## Performance

- **Duration:** about 14 min
- **Started:** 2026-12-26T19:31Z
- **Completed:** 2026-12-26T19:45Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- A second ball no longer rolls through the held one. Of 288 shots from 72 directions 243 hit, none came nearer than 0.187 m (limit 0.18), and none was more than 0.034 m/s faster after a hit (limit 0.05).
- The held ball is sent off on the same way, bit for bit, whether it was hit or not.
- A game with one ball never reaches the new branch.

## Task Commits

1. **Task 1: Tracer. A ball falls on the held one and bounces off** - `b09d3d1` (feat)
2. **Task 2: Hits from all sides, a catch beside another ball, and an eject that never differs** - `c3ea1a6` (test)

## Red runs and controls

**Task 1, red run:** 3 new tests failed before the code was there. The target test failed on its first planned assertion: `it gets past the held ball: expected 5.651978847657908 to be less than 4.6`. Checker verdict: `RED_EVIDENCE_OK`. The falling ball went through because a held ball was not in the simulation, which is the reason that was planned.

**Task 1, control in the suite:** with the old hold the bounce check fails with "it gets past the held ball", no hit of two balls is reported, and the way is that past an empty cup, bit for bit. This is the old test, turned around.

**Task 2** needed no change in `planck-world.ts`, so its tests passed on the code of Task 1. Two runs show that they can fail; neither is committed:

- With `planck-world.ts` from before this plan, 14 of 50 tests in the file fail, among them the shots (0 hits, 239 shots nearer than 0.18 m).
- Without the line that puts the ball back on its exact place, the two tests of the eject fail, for example `180 degrees at 5 m/s: step 0`.

## Results of the checks

| Check | Result |
|-------|--------|
| Task 1's command, and again on the commit as the tracer gate | 36 files, 1,344 tests passed, both times |
| `src/physics` after Task 2 | 9 files, 154 tests passed |
| `hold-release.test.ts` alone | 50 tests, 6.7 s for the whole run (limit 10 s) |
| `tsc --noEmit`, and eslint and prettier on `src/physics` | no errors |

`npm run check` was not run. The plan puts it at the start of 11-03.

## Files Created/Modified

- `src/physics/planck-world.ts` - the list of held balls, `refreshHeld()`, `takeOut()`, and the new question in `releaseBall()`
- `src/physics/types.ts` - the contract of `holdBall()`
- `src/physics/hold-release.test.ts` - the new tests and the controls

## Decisions Made

- **The exact place comes back in both cases.** The plan puts the ball back on it when a solid ball is released. When the other ball is removed first, the held one stops being solid before the release, and the tiny drift would have stayed. One private function, `takeOut()`, now does it for both.
- **"Part" means touching or further apart.** Planck leaves two bodies that lie on each other about 5 mm inside one another. A ball caught under another one ends at 0.195 m, so the test asks for more than 0.194 m after 30 steps, not for 0.2 m. The fastest was 1.09 m/s (limit 1.5).

## Deviations from Plan

None in what was built. Three details of the tests:

- **A shot ends when the thrown ball is back at 0.45 m from the cup.** At first each shot ran for a fixed 60 steps, and 29 ejects differed, all at step 70. In exactly those 29 shots the thrown ball had moved the left bat (by up to 0.035 rad), which the ejected ball reaches at that step. That is no effect of the hold (11-RESEARCH, Pitfall 6), so the shot now ends before a bat can be reached.
- **Two tests more than planned:** the eject while the other ball is still on the table (72 shots at 10 m/s), and a catch while another ball is there.
- **One commit per task**, as the brief asks. The failing tests of Task 1 have no commit of their own. The commits are on `master`, and nothing was pushed.

`requirements-completed` is empty, because the brief keeps every requirement open until 11-21.

## Issues Encountered

None.

## Known Stubs

None.

## Next Phase Readiness

- Ready for 11-03, which starts with the full check on 11-01 and 11-02.
- With two balls the held one now reports hits on the bus: kind `"ball"`, the smaller id as `ballId`. The research found that all rule listeners ignore this kind.
- While it is solid, the held ball is shown within 1e-12 m of the cup, not exactly on it. Compare its place with a tolerance, or after the release.
- A ball can come to rest on the held one if it lies on the exact middle. It falls as soon as the held one goes. Until then it is a ball in play that lies still.

## Self-Check: PASSED

All three files are there, and the commits `b09d3d1` and `c3ea1a6` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-26*
