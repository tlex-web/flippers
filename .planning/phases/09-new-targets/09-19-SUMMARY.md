---
phase: 09-new-targets
plan: 19
subsystem: ui
tags: [saucer, lamps, web-audio, particles, attract, look]

requires:
  - phase: 09-new-targets (09-10)
    provides: "The attract lap, LampTargets, the 60-step hold of an orbit arrow"
  - phase: 09-new-targets (09-15)
    provides: "emitRing() with a kind, ObserverTargets, 25 cue kinds"
  - phase: 09-new-targets (09-16)
    provides: "The saucer at (1.45, 4.60) with radius 0.08 m, isHolding(), getHeldBallId(), getHoldLeft() and three counters"
  - phase: 09-new-targets (09-17)
    provides: "The lit spinner time stands still during a hold"
provides:
  - "Cue kinds saucerCatch, saucerWarn and saucerEject: 28 kinds"
  - "ObserverFx.onSaucerCatch() and onSaucerEject(), RING_SAUCER 17, SPARK_SAUCER 18, TRAUMA_SAUCER"
  - "TargetsView with isHolding() and getHeldBallId(); MovingPartsReader.ballScale(id, alpha)"
  - "LAMP_SAUCER 12, LAMP_COUNT 13, LampReader.saucerSwell(alpha), LampShape.haloSwellRadius"
  - "Attract lap of nine lamps, 162 steps, the saucer last"
  - "Look question 6 answered; eleven saucer scenes, four of them as pictures"
affects: [09-20 look answers and frame time, 09-21 play session 1, 09-22 changes after it, 09-25 last play session, Phase 10, Phase 11]

# chars/4 over the changed lines of the two commits; the 8 PNG files are not counted
actuals:
  tokens: 21109
  tasks: 2
  commits: 2
plan_head_before: 94fa2729c065b49a33ad4974d36c63b78adfc3d5
plan_head_after: 6f1235f6815dab6d9e8601db1577d3480eee26b2

tech-stack:
  added: []
  patterns:
    - "A lamp with a path of its own sets its level after the fades, in `updateWarning()`"
    - "A lens may say how large its glow gets at a full swell; the halo sprite is baked at that size"

key-files:
  created:
    - .planning/phases/09-new-targets/look/after-saucer-empty-1440x900.png
    - .planning/phases/09-new-targets/look/after-saucer-dark-1440x900.png
    - .planning/phases/09-new-targets/look/after-saucer-held-1440x900.png
    - .planning/phases/09-new-targets/look/after-saucer-warning-1440x900.png
  modified:
    - src/render/lamps.ts
    - src/render/table-renderer.ts
    - src/render/moving-parts.ts
    - src/render/effects.ts
    - src/render/static-layer.ts
    - src/audio/recipes.ts
    - src/app/cue-queue.ts
    - src/sandbox/presentation-observer.ts
    - .planning/phases/09-new-targets/look/scenes.js
    - .planning/phases/09-new-targets/look/LOOK.md

key-decisions:
  - "The hole is drawn once more over the glow of its ring, or the glow would fill the dark gap around a held ball"
  - "After the eject the glow goes back from 0.30 to 0.22 m in 15 steps, like a fading lamp, and does not jump"
  - "Every size of the cup is a multiple of the ball's radius, the glow and the ring of a catch included"

patterns-established:
  - "The saucer's look is placed from element 750 alone, tested with the cup at two other places"

# The plan's requirement (SCOOP-01) stays open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "A caught ball is drawn at the cup's center from the first frame on, for alpha 0, 0.5 and 1, a little smaller and without its shadow"
    verification:
      - kind: integration
        ref: "src/render/table-renderer.test.ts#TableRenderer ball in the saucer (09-19, SCOOP-01, 09 D-22)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Catch, warning and eject are each heard once, 60 steps apart, also after a tilt"
    verification:
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#a ball in the saucer, with its place in the cup, ring, sparks and three sounds attached"
        status: pass
    human_judgment: true
    rationale: "Nobody has listened to the three sounds; their numbers are starting points to tune by ear"
  - id: D3
    description: "The ring is steady while a catch pays, 0.3 during a hold, climbs without falling to 1.0 on the eject step, and is dark while tilted, in the bonus and at game over"
    verification:
      - kind: integration
        ref: "src/render/lamps.test.ts#the saucer's ring: its light, src/render/lamps.test.ts#bolt, arrows and saucer ring in every state of a real game (09-UI-SPEC acceptance 9)"
        status: pass
    human_judgment: true
    rationale: "Whether the always-lit ring is calm enough is the user's to judge"
  - id: D4
    description: "A held ball sits centered in the cup with a dark gap all around it"
    verification:
      - kind: automated_ui
        ref: ".planning/phases/09-new-targets/look/after-saucer-warning-345x700.png"
        status: pass
    human_judgment: true
    rationale: "The user judges the look at the play sessions"
  - id: D5
    description: "The glow at its largest keeps at least 0.33 m to bats, slings, save bar, bumper flash and inlane arrows"
    verification:
      - kind: unit
        ref: "src/render/save-post.test.ts#the saucer's ring and its glow at the largest"
        status: pass
    human_judgment: false
  - id: D6
    description: "The presentation changes nothing in the game, with nine catches in the script"
    verification:
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#a ball in the saucer"
        status: pass
    human_judgment: false

duration: 40min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 19: Look, Lamp and Sounds of the Saucer Summary

**The saucer can be seen and heard: a dark hole in a blue ring, the caught ball lying in it, and in the last half second a ring that swells while a tone rises. Then a pop, and the ball rolls off to the left with six blue sparks.**

Nobody has listened to the three sounds, and the user has not judged the look.

## Performance

- **Duration:** about 40 min
- **Started:** 2026-12-24T14:23Z
- **Tasks:** 2
- **Files:** 24 in `src`, 2 of the look tool, 8 pictures

## Task Commits

1. **Task 1: tracer, the ball in the cup and the three sounds** - `9fce922` (feat)
2. **Task 2: the ring** - `6f1235f` (feat)

## A look at the smaller cup: balls that roll over the hole

The cup catches within 0.08 m of its center, and the drawn hole is 0.125 m. A ball between the two rolls over the hole and is not caught.

- **In a picture it looks wrong.** The scenes `saucer-beside` and `saucer-above` show a ball with more than half of itself over the black hole.
- **How often.** 400 bot balls (seeds 1000 to 1399): 290 catches, and 143 passes over the hole without one. So a third of the balls whose center crosses the hole go on, about one in every three balls played.
- **In play most of it is too fast to see.** Their median speed is 12.8 m/s, which crosses the hole in a fiftieth of a second. A tenth of them are slower than 3.6 m/s, and none is slower than 1 m/s. I did not see it in play; this comes from the numbers.

Nothing was changed for it. Play session 1 can ask about it. A smaller hole is no way out, because it would close the dark gap around the held ball. A capture radius of 0.10 would leave fewer of them, but costs orbit shots (09-16).

## Verification Results

| Check | Result |
|---|---|
| Task 1, new tests before the change | 27 failed |
| Task 1 verify command, run again after the commit (tracer gate) | exit 0, 831 tests, tsc exit 0, both times |
| Task 2, new tests before the change | 30 failed, and `save-post.test.ts` did not load |
| Task 2 first verify command | exit 0, 502 tests |
| `npm run check -- --build` on `6f1235f` | **exit 0**, all seven checks exit 0 (test 73.6 s, soak 142.2 s) |
| Replays, both blocks | `replays=32 rows=42110`, 34 tests pass |
| Checksums of the recordings and both package files; diff of src/harness, src/game, src/physics, src/table | unchanged; empty |
| The 11 `before` pictures drawn again from 3d5e29a | byte for byte the same |
| Presentation tests with the 0.12 m ball | exit 0, 852 tests |
| The same with the 0.09 m ball | 2 failed. Both fail on `94fa272` too: UI-03's gap, and the blink of the row "back after a save" |

**The real page** (headless Chrome, 1440 x 900, a ball thrown at the cup), once with motion and once with reduced motion, both emulated: `saucerCatch`, `saucerWarn` 60 steps later, `saucerEject` 60 after that, 2,500 points, an empty status line, no error on the page.

**Clearances at (1.45, 4.60)**, computed from the resolved table for the glow at its largest (0.30 m), limit in the test 0.25 m:

| To | Distance (m) | In the contract |
|---|---|---|
| Bats, in any pose | 0.33 | 0.29 |
| Slings, nearest side | 0.58 | 0.67, to a corner |
| Save bar's glow | 0.80 | 0.75 |
| Lower bumper's flash | 0.47 | 0.52 |
| Inlane arrows' glow | 0.70 | 0.71 |

The contract's numbers are those of y 4.65. The ring ends at y 4.43, below the place kept free for Phases 10 and 11.

**Levels** (computed from the recipes, not heard):

| Sound | Peak | Loudest 50 ms (rms) |
|---|---|---|
| saucerCatch | 0.60 | 0.19 |
| saucerWarn | 0.25 | 0.18 |
| saucerEject | 0.58 to 0.63 | 0.22 |
| for comparison: ballLost | 0.20 | 0.14 |

**The warning tone starts late.** The contract asks for an attack of 0.25 s. Our attacks are exponential, so the tone is still 27 dB down after 0.15 s and is likely heard only from about 0.2 s on. The ring swells for the whole 0.5 s. If the tone seems short, the attack is the number to change.

**Pictures**, looked at in full and enlarged at 1440 x 900, 345 x 700 and 345 x 375: the empty cup lit and unlit, a catch, a held ball, the middle and the peak of the warning, the same with reduced motion, the eject, and the cup after a tilt.

### Failing controls

Each change was made for real and taken back. All 20 fail:

| Change | Tests that fail |
|---|---|
| Held ball drawn from the snapshot / every ball in the cup / with its shadow | 3 / 1 / 3 |
| Size changes at once | 4 |
| No hole over the glow / glow grows under reduced motion | 1 / 1 |
| No climb / a dip in the climb / eject step at 0.98 | 7 / 6 / 6 |
| Ring lit while tilted / its held level only while playing | 10 / 3 |
| Arrow hold survives a catch / saucer not in the chase / ring sized by the capture radius | 1 / 3 / 3 |
| Warning not heard / eject heard twice | 2 / 3 |
| Sparks to the right / standing still / an eject that shakes | 1 / 1 / 3 |
| Warning as quiet as `ballLost` | 2 |

## Decisions Made

- **The hole is drawn again over the glow.** A glow is brightest in its middle. Without this the gap around the ball turned blue at the peak of the warning, seen in the picture.
- **The glow goes back in 15 steps after the eject.** The contract does not say how. A jump from 0.30 to 0.22 m would look like a flicker.
- **The sparks of the eject start at the left edge of the hole,** in front of the ball. The contract gives only their direction.

## Deviations from Plan

**1. Changed `scenes.js` and `LOOK.md`, which are not in the plan's list.** The orchestrator allowed it. Eleven scenes; the pictures of four are in the folder. **Commit:** `6f1235f`

**2. `src/render/save-post.test.ts` is not in the list either.** It has the bats' poses and the distances, so the clearances of the saucer are tested there. **Commit:** `6f1235f`

**3. The unlit ring moved between the tasks.** Task 1 baked it by hand, task 2 made it a lamp lens like the others. In both it looks the same.

**4. The long case of `lamps.test.ts` is split by seed.** Same two games, same steps, about 3 s each here. The limits that prove each game says something now hold per game (more than 1 paid and 1 unpaid pass) and not for both together (more than 5). The games also check the saucer's ring on every step now, with 7 and 8 catches. **Commit:** `6f1235f`

**5. No separate failing-test commits.** The plan gives one commit per task. The tests of both tasks were written and run first, and they failed.

**Commits on `master`**, as the brief for this phase says. Nothing was pushed.

## Issues Encountered

None.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- **09-20:** question 6 is answered from `saucer-held` and `saucer-warning`. The plan wants its pictures under the names `held-ball` and `lamps-all`; `saucer(119)` in `scenes.js` gives the peak of the warning through the game's own classes. A frame now has one more halo, one more small fill for the hole, and no new sprite per frame. A hand-made `LampReader` needs `saucerSwell`, a `MovingPartsReader` needs `ballScale`, and `targets` need `isHolding` and `getHeldBallId`.
- **09-21:** ask about the balls that roll over the hole, the always-lit ring, and the three sounds, the late start of the warning tone first. If the cup is moved, look and sounds follow element 750, but the clearance test has to be read again.
- **09-22:** a changed capture radius changes nothing in the drawing.
- **09-25:** the attract lap has its final order, nine lamps in 162 steps.
- **Phase 10:** a longer hold needs no change here: the ring waits at 0.3 until the last 60 steps.
- **Phase 11:** one ball has the size of a held one at a time. A second ball caught within 6 steps of an eject would let the first jump to its full size.

## Self-Check: PASSED

- Found: the pictures `after-saucer-empty`, `after-saucer-dark`, `after-saucer-held` and `after-saucer-warning`, `LAMP_SAUCER` in `lamps.ts`, `isHolding` and `getHeldBallId` in `table-renderer.ts`, `saucerWarn` in `presentation-observer.ts`
- Found in history: `9fce922`, `6f1235f`
