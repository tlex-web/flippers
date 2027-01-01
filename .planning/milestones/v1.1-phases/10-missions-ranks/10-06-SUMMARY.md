---
phase: 10-missions-ranks
plan: 06
subsystem: presentation
tags: [lamps, missions, blink, sweep, reduced-motion, accessibility]

requires:
  - phase: 10-missions-ranks (10-02)
    provides: "Missions with getMission(), getStartCount(), getCompletionCount(), getLastCompleted() and getRank()"
  - phase: 10-missions-ranks (10-03)
    provides: "The grace, the hold of 180 steps and every ending of a mission"
provides:
  - "Six goal lamps, LAMP_GOAL_BUMPERS to LAMP_GOAL_SAUCER (13 to 18), LAMP_COUNT 19"
  - "GOAL_LIT and GOAL_UNLIT in palette.ts"
  - "LampMissions, the optional last parameter of LampTracker"
  - "The lap of light after a completion: LAMP_SWEEP_ORDER, LAMP_SWEEP_STEP_STEPS, LAMP_SWEEP_ON_STEPS, LAMP_SWEEP_STEPS"
  - "LampTracker.update(reducedMotion)"
affects: [10-08, 10-11, 10-12, 10-14, Phase 11, Phase 12]

# chars/4 over the changed lines of the two commits.
actuals:
  tokens: 14110
  tasks: 2
  commits: 2
plan_head_before: 0df97fa32031f902df9d563418f360aae6321bd3
plan_head_after: f9e906c539f747d34a696f76aa81db64f671b192

tech-stack:
  added: []
  patterns:
    - "What blinks is one function of state, rank, mission and whether the saucer's goal waits"
    - "The sweep is written behind all other targets and only ever sets a lamp to 1"
    - "The page is stepped by script to an exact step of the sweep and then photographed"

key-files:
  created: []
  modified:
    - src/render/lamps.ts
    - src/render/lamps.test.ts
    - src/render/palette.ts
    - src/render/palette.test.ts
    - src/render/save-post.test.ts
    - src/render/static-layer.test.ts
    - src/render/table-renderer.test.ts
    - src/sandbox/main.ts
    - src/sandbox/presentation.determinism.test.ts

key-decisions:
  - "A blink starts with a new goal or a new start: the same mission caught again in its grace has the same lamps, so the goal alone does not show it"
  - "In the climb before an eject the saucer's ring shows the brighter of climb and sweep"

patterns-established:
  - "Lamp tests compare every step with a written-out level of blink and sweep, not only the target"

# The plan's requirements stay open until 10-14.
requirements-completed: []

coverage:
  - id: D1
    description: "19 lamps; in every state exactly the named goal lamps blink at 2 Hz, first half on"
    requirement: MISS-03
    verification:
      - kind: integration
        ref: "src/render/lamps.test.ts#the goal lamps in every state of a real game (10-UI-SPEC acceptance 12, 10 D-16)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The goal colors equal no other and belong to the goal lamps only"
    requirement: MISS-03
    verification:
      - kind: unit
        ref: "src/render/palette.test.ts#10-UI-SPEC acceptance 13"
        status: pass
    human_judgment: false
  - id: D3
    description: "One lap over all 19 lamps after a completion, with the three cases of the saucer's goal and the three events that end it"
    requirement: MISS-06
    verification:
      - kind: integration
        ref: "src/render/lamps.test.ts#the saucer's goal after a completion, in a real game (10-UI-SPEC acceptance 17)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Reduced motion has steady goals in place of the lap, and the game is the same on every step"
    requirement: MISS-06
    verification:
      - kind: integration
        ref: "src/render/lamps.test.ts#the same with reduced motion (10-UI-SPEC acceptance 18)"
        status: pass
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#a completed mission, with its goal lamps and its lap of light attached"
        status: pass
    human_judgment: false
  - id: D5
    description: "The live frame with both orbit goals and four lamps of the sweep makes no gradient, blur or filter"
    verification:
      - kind: unit
        ref: "src/render/table-renderer.test.ts#10-UI-SPEC acceptance 25"
        status: pass
    human_judgment: false
  - id: D6
    description: "Whether it is clear what to shoot, whether six dark diamonds crowd the table, and whether the saucer's blink is pleasant for a whole ball"
    verification: []
    human_judgment: true
    rationale: "A matter of looking at it while playing, for the first play session"

duration: 30min
completed: 2026-12-25
status: complete
---

# Phase 10 Plan 06: Goal Lamps and the Lap of Light Summary

**A white, hollow diamond now blinks at what to shoot: at the saucer when a mission can be started, otherwise at the shots of the running mission. A completed mission sends one lap of light over all 19 lamps in 1 s. With reduced motion the goals of the finished mission stand still for that second instead.**

## Performance

- **Duration:** about 30 min, the full check included
- **Started:** 2026-12-25T05:13Z
- **Completed:** 2026-12-25T05:42Z
- **Tasks:** 2
- **Files:** 9 modified

## Accomplishments

- Six lamps in one new color and one shape. Each is placed from its element, none exists without a saucer, and no lamp of Phase 9 has changed.
- The blink starts with its lit half on the step on which the goal changes, a catch in the grace included, and never gets faster.
- The lap only adds light. The saucer's goal is its last lamp, and that turn is the first blink of the next goal.
- A tilt, a new mission and game over end the lap on their step. A lost ball does not.
- `table-renderer.ts` and `static-layer.ts` are unchanged.

## Task Commits

1. **Task 1: Tracer, the goal lamps and their blink** - `cbe5c24` (feat)
2. **Task 2: The sweep and its form for reduced motion** - `f9e906c` (feat)

## Verification

| Command | Result |
|---|---|
| Task 1: `vitest run src/render` | exit 0, 13 files, 539 tests |
| Task 1: `vitest run` on `presentation.determinism` and `game-e2e` | exit 0, 2 files, 48 tests |
| Task 2: `vitest run` on `lamps`, `table-renderer`, `presentation.determinism` | exit 0, 3 files, 272 tests |
| Task 2: `npm run check` on `f9e906c` | exit 0 |
| Task 2: recordings changed or edited in history | exit 0, `changed: none, edited in history: none` |

Task 1's two commands ran twice, before and after a small rewrite of the placing, as the tracer gate. `src/table`, `package.json` and `package-lock.json` have no difference to the start of the plan.

### The page in headless Chrome

The real page and its real game, moved by a script and stepped to exact steps, at 1440 x 900, 345 x 700 and 812 x 375. The ball was put above the cup and the hits were given to the rules; nobody played it with the keys. No error on the console.

- Looked at: each goal lit, all six lit, all 19 lit, 10 moments of the lap at 1440 and some at the other two sizes, and the steady goals under reduced motion.
- All six lit is a picture only: the rules never do it.
- At 1440 and 345 the diamond is clearly hollow. **At 812 x 375 it is about 13 px high and its glow fills most of the hole,** so there its pointed shape and its blink tell it from the ball. The table gets larger there with the column of 10-11.
- **Lit, the lamp looks pure white.** Its own glow lies over its line, as with every lamp, and takes the warm tint out. The tint shows only while it fades.
- The left orbit's and the bank's lamp can be told apart at 345 x 700.

### Clearances with every goal lit (computed)

The nearest lens to the glow of a goal lamp is 0.047 m away (right orbit to its arrow). The saucer's diamond ends 0.3075 m from the middle of the cup, 0.0075 m past the cup's largest glow.

### Controls, each seen to fail

The tests ran before the code: 38 failed for Task 1 and 15 for Task 2.

| Change, taken back afterwards | Failed tests |
|---|---|
| A new start of the same mission is no new goal | 1 |
| The blink starts only from off to on | 9 |
| Goals in every state / with rank 0 | 4 / 2 |
| One orbit only / the saucer beside a mission | 4 / 10 |
| Goals without a saucer / a copied coordinate | 3 / 1 |
| The saucer's lamp at y 4.20 | 5 |
| The lap puts lamps out | 2 |
| The saucer's goal does not wait / waits for step 120 always | 9 / 2 |
| A tilt / game over / a new mission keeps the lap | 2 / 1 / 5 |
| A lost ball ends it | 6 |
| The lap under reduced motion too | 8 |
| No snapshot of the completions / one step late / another order | 1 / 11 / 3 |
| The climb before an eject hides the lap | none at first, 1 after a test for it was added |

## Decisions Made

- The start of a goal needs two fields, not the one the plan names. If the last open mission is caught again in its grace, its lamps are the same, and only the count of starts shows that a new blink begins.
- In the last 60 steps of a hold the ring's climb sets its level directly. It now takes the brighter of climb and lap. With one ball the two cannot meet; with the multiball of Phase 11 they can.

## Deviations from Plan

**1. No comment said that the chevron is the only blinking lamp on the plunger.** The line stands only in the UI contract of Phase 9, and that of Phase 10 replaces it. The header of `lamps.ts` now says that both blink there.

**2. The bumpers' lamp is in the middle of all bumpers there are.** With one of the three taken off the table it would move, not vanish.

**Process:** the commits are on `master`, as the brief for this phase says. Nothing was pushed. `requirements-completed` is empty because every requirement stays open until 10-14.

## Issues Encountered

**Three rises in one second are possible.** A lamp that blinks by its own rule, such as the ball save in its last 2 s, gets one more rise from the lap. That follows from "the brighter of the two". A test plays every phase of the blink and finds 3 in a second at most, which is the limit of WCAG 2.3.1. A blink alone and the lap alone keep to the plan's rule.

## Known Stubs

None. A completion, a start and a time-out still have no sound; those come in a later plan.

## Not Checked

- Acceptance 15 (pictures for color blindness) and 26 (frame time with the new lamps) are not part of this plan and were not looked at.
- No mission was started or completed with keys and flippers in a browser, and the lap was seen as single pictures, not as motion.
- Other browsers, and pixel ratios other than 1.
- `npm run check` ran without `--build` and `--sizes`.

## Next Phase Readiness

Ready for 10-07. For the lock lamp of Phase 11 the places beside the saucer's diamond, x 1.05 to 1.28 and 1.62 to 1.85, are still free.

## Self-Check: PASSED

All 9 files and both commits exist, and `f9e906c` is the commit that `npm run check` ran on.
