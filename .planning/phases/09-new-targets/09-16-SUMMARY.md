---
phase: 09-new-targets
plan: 16
subsystem: gameplay
tags: [saucer, hold-release, ball-ledger, orbits, planck, table-spec, user-decision]

requires:
  - phase: 09-new-targets (09-05)
    provides: "TableTargets, BallPaths, the kind saucer in the closed kind lists"
  - phase: 09-new-targets (09-07)
    provides: "aimedFlip() and the orbit floors of orbit-shots.test.ts"
  - phase: 09-new-targets (09-12)
    provides: "BallLedger with roles"
provides:
  - "PhysicsWorld.holdBall() and releaseBall()"
  - "Element 750, a saucer without a fixture at (1.45, 4.60) with a capture radius of 0.08 m"
  - "Saucer: catch, hold of 120 steps with a warning in the last 60, eject, wait until the ball has left"
  - "2,500 points and one saucer switch per catch while the game is live"
  - "Role held in the ledger; GameSession.onHold() and onRelease()"
  - "TableTargets getters isHolding, getHeldBallId, getHoldLeft, getCatchCount, getWarnCount, getEjectCount"
  - "Option saucer of ReactiveSoakWorld, off when left out"
affects: [09-17 held ball, 09-18 saucer probes, 09-19 saucer look and sounds, 09-20 look answers, 09-21 play session 1, 09-22 changes after it, Phase 10 longer hold, Phase 11 lock]

# chars/4 over the changed lines in src
actuals:
  tokens: 15992
  tasks: 2
  commits: 5
plan_head_before: 609db4fffd5b2071e6087251ad4b545c2d7a1951
plan_head_after: 39b1b85ec7ebcd524a963f268059b0619670ffa0

tech-stack:
  added: []
  patterns:
    - "A catch is the distance from the cup to the ball's way in one step, never the place at its end"
    - "A held ball is an inactive body; the adapter writes its snapshot at once"
    - "A probe that plays a fixed eject measures the bot's answer to it; vary the eject to compare places"

key-files:
  created:
    - src/game/saucer.ts
    - src/game/saucer.test.ts
    - src/physics/hold-release.test.ts
  modified:
    - src/physics/types.ts
    - src/physics/planck-world.ts
    - src/table/spec.ts
    - src/game/tuning.ts
    - src/game/ball-paths.ts
    - src/game/table-targets.ts
    - src/game/ball-ledger.ts
    - src/game/game-session.ts
    - src/game/reactive-elements.ts
    - src/harness/compose-game.ts
    - src/harness/reactive-world.ts
    - src/harness/pads.test.ts
    - .planning/phases/09-new-targets/09-CONTEXT.md

key-decisions:
  - "User decision, 2026-12-24: the saucer stands at (1.45, 4.60) with a capture radius of 0.08 m, not at 4.65 with 0.10 (D-13)"
  - "User decision, 2026-12-24: about 12% longer balls are accepted (D-15)"
  - "A held ball is skipped by nudge, ball search and role update already here; the clocks stand still from 09-17 on"
  - "onHold and onRelease are optional in RuleHooks; a hooksFor wrapper has to pass them on"

patterns-established:
  - "Tests take the saucer's place from the spec; only table-world.test.ts pins it with plain numbers"

# The plan's requirement (SCOOP-01) stays open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "A ball whose center passes within 0.08 m of the cup is caught at 1, 5 and 14 m/s and from 24 directions; 1 mm farther out it rolls on"
    verification:
      - kind: unit
        ref: "src/game/table-targets.test.ts#TableTargets: the saucer catches (09-16, SCOOP-01, D-14)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The ball lies still for 120 steps and leaves with exactly (-0.85, 0) m/s, live or tilted"
    verification:
      - kind: integration
        ref: "src/game/table-targets.test.ts#the saucer in a real game (09-16, SCOOP-01)"
        status: pass
      - kind: unit
        ref: "src/game/saucer.test.ts, src/physics/hold-release.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "All 121 ejects within 20% and 10 degrees of the shipped one meet the left bat first; none drains or returns before that"
    verification:
      - kind: integration
        ref: "src/game/table-targets.test.ts#of the shipped eject all 11 angles meet the left bat first"
        status: pass
    human_judgment: false
  - id: D4
    description: "One catch pays exactly 2,500, ends an armed skill shot without an award, and pays nothing while tilted, in the bonus or at game over"
    verification:
      - kind: integration
        ref: "src/game/table-targets.test.ts#the saucer in a real game (09-16, SCOOP-01)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The session knows the held ball; nudge and ball search leave it alone"
    verification:
      - kind: unit
        ref: "src/game/game-session.test.ts#GameSession with a held ball (09-16, D-20)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Both bats keep their orbit shots with the cup on the table: 19 and 12 of 144, floors 15 and 9 unchanged"
    verification:
      - kind: integration
        ref: "src/harness/orbit-shots.test.ts#orbit shots from the bats"
        status: pass
    human_judgment: false
  - id: D7
    description: "All replays are bit-identical in both blocks, the second with 750 on its table"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts"
        status: pass
    human_judgment: false
  - id: D8
    description: "Place, radius, hold and eject feel right"
    verification: []
    human_judgment: true
    rationale: "The user chose the place from numbers and has not played it. Play session 1 (09-21) asks"

duration: 1h 52min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 16: The Saucer Summary

**A cup in the open center catches any ball that passes within 0.08 m of it, holds it for a second, pays 2,500 and sends it to the left bat, the same every time. It stands at (1.45, 4.60) and not at the planned (1.45, 4.65), because there it caught orbit shots. The user decided that.**

**Until 09-19 nothing marks the cup for a player.** The ball stops in the open field for a second and then rolls off to the left. There is no drawing, lamp or sound, and only the score shows the 2,500. I read this from the drawing code and did not open the browser.

## Performance

- **Duration:** 1 h 52 min, about an hour of it for the measurements behind the decision
- **Started:** 2026-12-24T10:54Z
- **Completed:** 2026-12-24T12:46Z
- **Tasks:** 2, and the move of the cup
- **Files:** 31 in `src` (3 new), 3 documents

## Task Commits

1. **Task 1: tracer, a ball is caught, held and sent off** - `fb1ffbc` (feat)
2. **Task 2: the catch pays, and the session knows** - `4ca78cc` (feat)
3. **The move:** `6139a01` (fix), `c62785d` (docs), `39b1b85` (test)

## User decision: the place of the cup (D-13, D-15)

After task 2 `orbit-shots.test.ts` failed: with the cup at 4.65 and 0.10 m the left bat paid 12 of 144 orbit shots, and the floor is 15. Neither the research nor the plan had looked at this. The plan stopped with a checkpoint, and the places between 4.35 and 4.65 were measured.

The user's answer, passed on by the orchestrator on 2026-12-24: "yes, move the saucer to 4.60 with radius 0.08". The question named the cost of about 12% longer balls. The first play session can still change the place.

3,200 bot balls per row (seeds 1000 to 4199), seconds without the holds, measured on `4ca78cc`. The errors are 0.6 points for untouched and about 1 for direct.

| Cup y, radius | Eject | Mean ball | Against no cup | Untouched | Catches per ball | Direct | Orbits left, right bat | Nearest solid |
|---|---|---|---|---|---|---|---|---|
| none | | 12.18 s ± 0.21 | | 15.0% | | | 21, 15 | |
| 4.65, 0.10 (planned) | 0.85 | 13.09 ± 0.23 | +7.5% | 15.0% | 0.90 | 62% | 12, 9 | 0.594 m |
| 4.65, 0.08 | 0.85 | 12.98 ± 0.23 | +6.6% | 15.0% | 0.69 | 66% | 17, 11 | 0.594 |
| 4.60, 0.10 | 0.80 | 14.72 ± 0.25 | +20.9% | 14.1% | 1.08 | 65% | 16, 11 | 0.641 |
| 4.60, 0.10 | 0.85 | 12.05 ± 0.19 | -1.0% | 14.1% | 0.81 | 64% | 16, 11 | 0.641 |
| 4.60, 0.08 | 0.80 | 14.31 ± 0.25 | +17.5% | 14.8% | 0.82 | 65% | 19, 12 | 0.641 |
| **4.60, 0.08 (shipped)** | 0.85 | 12.20 ± 0.20 | +0.2% | 14.8% | 0.66 | 63% | 19, 12 | 0.641 |
| 4.55, 0.10 | 0.75 | 14.37 ± 0.25 | +18.0% | 12.9% | 0.93 | 61% | 19, 12 | 0.688 |
| 4.55, 0.08 | 0.75 | 13.91 ± 0.24 | +14.2% | 13.8% | 0.74 | 61% | 20, 14 | 0.688 |
| 4.50, 0.10 | 0.75 | 14.91 ± 0.26 | +22.4% | 12.1% | 1.07 | 55% | 20, 14 | 0.736 |
| 4.45, 0.10 | 0.70 | 16.69 ± 0.30 | +37.0% | 10.7% | 1.15 | 52% | 21, 14 | 0.783 |
| 4.35, 0.10 | 0.70 | 16.10 ± 0.27 | +32.2% | 10.5% | 1.02 | 51% | 21, 15 | 0.830 |

The same with each eject varied by up to 10% in speed and 5 degrees (seeded):

| Cup y | Around | Radius 0.10 | Radius 0.08 |
|---|---|---|---|
| 4.65 | 0.85 | 13.91 s, +14.2%, direct 64% | 13.73 s, +12.7%, 65% |
| **4.60** | 0.85 | 13.81 s, +13.4%, 62% | **13.71 s, +12.5%, 63%** |
| 4.55 | 0.80 | 14.36 s, +17.9%, 62% | 13.99 s, +14.9%, 61% |
| 4.50 | 0.75 | 15.25 s, +25.2%, 57% | |
| 4.35 | 0.70 | 15.66 s, +28.6%, 49% | |

- **A fixed eject measures the bot, not the place.** The bot answers the same eject with nearly the same shot every time, so 0.05 m/s moves the mean by up to 2.7 s. The +0.2% of the shipped cup is partly luck of the exact speed. With a varied eject no place stays within 10%.
- **What the smaller cup costs:** the left bat reaches it from 26 of its starts instead of 37, the right bat from 27 instead of 31.
- In none of the 23 rows with a cup did an eject return to it or drain before a bat touch.

## Verification Results

| Check | Result |
|---|---|
| Task 1 verify command | exit 0, 1,318 tests, tsc exit 0 |
| Task 2 first verify command | exit 0, 640 tests |
| `npm run check` on `4ca78cc` | **exit 1**: only `orbit-shots.test.ts`, 12 against the floor of 15. This led to the checkpoint |
| `orbit-shots.test.ts` alone, after the move | exit 0: 19 and 12, floors unchanged |
| `npm run check -- --build --sizes` on `6139a01` | **exit 0**, all ten checks exit 0, with the sizes 0.12, 0.10 and 0.09 m |
| `npm run check -- --build` on `39b1b85` | **exit 0**, all seven checks exit 0 |
| Replays, both blocks | `replays=32 rows=42110`; the second block names 750 |
| Orbit shots at 0.12 and 0.09 m (floors there 6 and 5) | 12 and 10; 15 and 14 |
| Ejects at the shipped place | 121 of 121 meet the left bat first, at 0.12, 0.10 and 0.09 m |
| Nearest solid to the cup | bat 0 at 0.641 m (limit 0.5) |
| Checksums of the nine recordings, the approved table and both package files | unchanged |
| `behindBank` in `reactive-soak.test.ts` | 18 as before, because the soak leaves the cup out |

**The clearance table of 09-UI-SPEC at y 4.60**, calculated for the glow at its largest (0.30 m):

| To | At 4.65 | At 4.60 |
|---|---|---|
| Raised bat tips | 0.29 m | 0.34 |
| Save bar's glow | 0.75 | 0.80 |
| Lower bumper's flash | 0.52 | 0.47 (the listed value less 0.05) |
| Inlane arrows' glow | 0.71 | 0.70 |
| Slings, nearest point | 0.59 | 0.58 |

Every distance stays well above 0, so the table holds. Its sling row says 0.67, which is the distance to one corner. A side of the sling is nearer, at both places. The ring ends at y 4.43, below the space kept free for Phases 10 and 11 (to 4.33). I did not change the numbers in that table.

### Failing controls

Each of 29 changes was made for real and taken back. All fail now:

| Change | Tests that fail |
|---|---|
| End of the step only / no rounding / a hidden speed limit | 4 / 3 / 2 |
| Countdown only while live / hold of 119 steps | 2 / 7 |
| Leave test before the catches / no wait for the ball to leave / saucer before the lines | 1 / 6 / 6 |
| Hold with the old snapshot / body still active / spin kept | 4 / 14 / 1 |
| Hold / release with any number / release of a free ball | 6 / 6 / 1 |
| Saucer with a fixture / soak that keeps the cup / cup at 4.35 | 7 / 1 / 16 |
| Points while not live / no switch / orbit flag kept | 1 / 2 / 1 |
| Session not told of the catch / of the eject | 4 / 3 |
| Role overwritten / held ball nudged / counted by the search / kicked / given up | 5 / 1 / 2 / 1 / 1 |
| `activeBallId` is the first ball / 750 missing in the second block | 1 / 2 |

"Spin kept" passed at first. A test with a rolling ball now catches it. The eject has a control of its own: from y 4.35 at 1 m/s, 4 of 121 drain without a bat.

## Decisions Made

- **What 09-17 would have found broken is here already:** no nudge pushes a held ball, the ball search neither counts, kicks nor gives it up, its role is not overwritten, and `activeBallId` prefers a ball in play.
- **A second saucer on a table throws**, because the getters answer for one.

## Deviations from Plan

**1. [User decision] Place 4.60 and radius 0.08 instead of 4.65 and 0.10.** See above. The plan's truth "0.10 m of the cup at (1.45, 4.65)" and its criteria `SAUCER_Y = 4.65;` and `SAUCER_RADIUS_M = 0.1;` no longer hold. The lines read `SAUCER_Y = 4.6;` and `SAUCER_RADIUS_M = 0.08;`, still once each. **Commit:** `6139a01`

**2. [Rule 3 - Blocking] Two files the plan said not to edit.** `src/render/lamps.test.ts` and `src/sandbox/presentation.determinism.test.ts` got the two new methods in a stand-in world. The plan also asks that all forwarding objects get them, and tsc fails without. **Commit:** `fb1ffbc`

**3. Files outside the list:** `ball-paths.ts` and its test (`distanceTo()`), `reactive-elements.ts`, `ball-search.table.test.ts`, `drop-bank.table.test.ts`, `compose-game.test.ts`, `reactive-soak.test.ts`, `resolve.test.ts`. The listed `reactive-table.test.ts` and `contact-flash.test.ts` needed no change.

**4. `onHold` and `onRelease` are optional in `RuleHooks`.** Most implementers are test stand-ins without a list of balls.

**5. "Forget the ball's path" is done by storing the cup as its last place.** The jump into the cup then counts as no crossing.

**6. 1e-9 m of rounding on the capture radius.** Without it a ball exactly at the radius is missed in some directions.

**7. The 121 ejects are tested here, in `table-targets.test.ts`,** as the orchestrator asked. 09-18 plans the same for `saucer.test.ts`. The control runs only with the ball that ships, because a 0.09 m ball meets a bat from all 121 (`39b1b85`).

**8. No separate failing-test commits.** Task 2's tests ran first and 14 failed. Task 1's were written alongside its code.

**Commits on `master`**, as the brief for this phase says. Nothing was pushed.

## Issues Encountered

- A timeout stopped my control script and left one of its changes (id 751) in `spec.ts`. It was found before the commit and taken back.
- `fb1ffbc` and `4ca78cc` have a red `orbit-shots.test.ts`. Both are followed by the move, so only a bisect would meet it.

## Known Stubs

| Where | What | Settled in |
|---|---|---|
| `src/render/static-layer.ts` | the saucer draws nothing | 09-19 |

## User Setup Required

None.

## Next Phase Readiness

- **09-17:** still open are the ball-save timer, the kickback grace and the lit-spinner time, which run on during a hold. `ReactiveSoakWorld({ bullet: true, saucer: true })` puts the cup in a soak.
- **09-18:** "within 0.09 m at least 90% caught" cannot be asked of a cup of 0.08 m. The mean ball time should be measured with a varied eject. The D-15 limit of 10% is not met by any place then, and the user accepted that.
- **09-19:** the plan sizes hole and ring relative to the capture radius. At 0.08 m the contract's 0.125 and 0.14 to 0.17 need other factors than at 0.10.
- **09-20 to 09-22** name 4.65 as the shipped place.
- **Phase 11:** a catch clears the orbit flag for all balls.

## Self-Check: PASSED

- Found: `src/game/saucer.ts`, `src/game/saucer.test.ts`, `src/physics/hold-release.test.ts`
- Found in history: `fb1ffbc`, `4ca78cc`, `6139a01`, `c62785d`, `39b1b85`
