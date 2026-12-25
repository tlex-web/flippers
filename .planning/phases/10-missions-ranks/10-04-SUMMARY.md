---
phase: 10-missions-ranks
plan: 04
subsystem: game-rules
tags: [bonus, multiplier, rank, tally, hud, panel]

requires:
  - phase: 10-missions-ranks (10-01)
    provides: "The switch missionRules, and both closed recording sets playing without the mission rules"
  - phase: 10-missions-ranks (10-02)
    provides: "The rank, raised on the step of the completing hit"
  - phase: 10-missions-ranks (10-03)
    provides: "Every ending of a mission, before the bonus of the ball is taken"
provides:
  - "Bonus rows for targets, spins and orbits at 1,000, 100 and 2,000 each"
  - "BonusTally.multiplier and BonusTally.places; the total is the multiplied one"
  - "SessionTargets.getBonusMultiplier() and GameSessionOptions.countParts"
  - "Bonus panel with six slots, a rank row and TOTAL on a line of its own; CSS color --goal"
affects: [10-05, 10-08, 10-11, Phase 11, Phase 12]

# chars/4 over the changed lines of the two task commits.
actuals:
  tokens: 12978
  tasks: 2
  commits: 2
plan_head_before: 6899ca9795f48ff1391f5eae0f2c47536bad303a
plan_head_after: 1ef4eaceb01857449b51de45cdefd0bac1e74ae9

tech-stack:
  added: []
  patterns:
    - "One number, places, times the tally in the rules, the panel and the sound"
    - "A view throws when it has fewer slots than its data can have rows"

key-files:
  created: []
  modified:
    - src/game/bonus.ts
    - src/game/bonus.test.ts
    - src/game/game-session.ts
    - src/game/game-session.test.ts
    - src/game/missions.ts
    - src/game/table-targets.ts
    - src/game/tuning.ts
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts
    - src/harness/scripted-game.ts
    - src/sandbox/main.ts
    - src/sandbox/presentation-observer.ts
    - src/sandbox/presentation-observer.test.ts
    - src/sandbox/presentation.determinism.test.ts
    - src/sandbox/game-e2e.test.ts
    - src/ui/hud.ts
    - src/ui/hud.test.ts
    - src/ui/hud-layout.test.ts
    - index.html

key-decisions:
  - "places is computed from rows and multiplier, so it cannot disagree with them"
  - "composeGame() sets countParts after the caller's session options, whose type leaves it out, so only missionRules decides"
  - "The rank row reads its name from the multiplier, which is the rank at the drain"

patterns-established:
  - "BonusView takes the rank row through one optional last object, as HudView takes the mission lines"

# The plan's requirements stay open until 10-14.
requirements-completed: []

coverage:
  - id: D1
    description: "The rank at the drain multiplies the sum of the rows, the product is credited once, and a tilt forfeits it"
    requirement: BONUS-01
    verification:
      - kind: e2e
        ref: "src/sandbox/game-e2e.test.ts#a ball with two targets at Wickhand is paid double when its tally %s"
        status: pass
      - kind: unit
        ref: "src/game/game-session.test.ts#asks for the multiplier at the drain, before it tells of the lost ball, and credits the product once"
        status: pass
    human_judgment: false
  - id: D2
    description: "A promotion on the step of the drain counts for that ball's bonus"
    requirement: RANK-02
    verification:
      - kind: e2e
        ref: "src/sandbox/game-e2e.test.ts#a promotion on the step of the drain counts for that ball's bonus (RANK-02, 10 D-13)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The panel shows rows, words, rank row and TOTAL at their steps, for 0 to 6 rows and ranks 1 to 5"
    requirement: BONUS-01
    verification:
      - kind: unit
        ref: "src/ui/hud.test.ts#UI acceptance 10"
        status: pass
    human_judgment: false
  - id: D4
    description: "With the mission rules off the bonus is that of Phase 9, and both closed sets match bit for bit"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts, src/harness/replay-targets.test.ts, src/harness/compose-game.test.ts"
        status: pass
      - kind: other
        ref: "npm run check on 1ef4eac (exit 0)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Whether a tally of up to 3.8 s is too long to watch, and whether the rank row reads well"
    verification: []
    human_judgment: true
    rationale: "A matter of feel, for the first play session"

duration: 15min
completed: 2026-12-25
status: complete
---

# Phase 10 Plan 04: The Bonus Pays by Rank Summary

**The end-of-ball bonus now counts targets, spins and orbits and is multiplied by the rank, 1x to 5x. The panel shows up to six rows and the rank above TOTAL, and TOTAL is exactly what is credited.**

## Performance

- **Duration:** about 15 min
- **Started:** 2026-12-25T04:16Z
- **Completed:** 2026-12-25T04:31Z
- **Tasks:** 2
- **Files:** 19 modified

## Accomplishments

- `BonusTally.places` is the number of rows, plus one for the rank row. The length of the tally, the ticks and the reveal of TOTAL all go by it.
- The session asks for the multiplier at the drain, after the hits of that step and before anybody hears of the lost ball. A mission completed on that step counts.
- `BANKS` is now `LANE SETS`. `BANK CLEARED` in the status line is unchanged.
- The longest tally takes 456 steps, 3.8 s. A bat press skips it as before.

## Task Commits

1. **Task 1: Tracer, the rank pays** - `c60757b` (feat)
2. **Task 2: Six rows, the rank row and TOTAL** - `1ef4eac` (feat)

## Verification

| Command | Result |
|---|---|
| Task 1: `vitest run` on the replays, `approved-table` and `src/game` | exit 0, 25 files, 1146 tests; run again before the commit as the tracer gate, same result |
| Task 1: `vitest run` on `game-e2e`, `compose-game`, `full-table-game`, `game.determinism` | exit 0, 4 files, 76 tests; run again, same result |
| Task 2: `vitest run` on `src/ui` and the named files | exit 0, 15 files, 733 tests |
| Task 2: `npm run check` on `1ef4eac` | exit 0 |
| Task 2: recordings changed or edited in history | exit 0, `changed: none, edited in history: none` |

`src/table`, `package.json` and `package-lock.json` have no difference to the start of the plan. No seed had to be searched again: every test of a whole game still does what it asks.

### The page in headless Chrome

| Case | Seen |
|---|---|
| A real ball at 1440 x 900, launched and drained | `INLANES × 3` counts up to 6,000, then TOTAL 6,000. Panel 290 px wide in every sample |
| Six rows, `DAWNWARDEN × 5`, TOTAL 1,234,000, written into the page | 290 x 315.4 px at 1440 x 900, 320 x 568 and 812 x 375, inside the window each time |

No error and no warning on the console. The height is the 315.4 px of the UI contract.

### Controls, each seen to fail

The tests ran before the code: 63 failed for Task 1 and 47 for Task 2.

The control the plan asks for, `countParts` left on in `composeGame()` for a switched-off game: `full-table` fails in `replay-targets.test.ts` at all three rates, at row 5393, the first step after a tally that got longer. First column `ballId: recorded 1, now -1`; also `score: recorded 87700, now 66700` and `state: recorded 1, now 3`. Three tests in `compose-game.test.ts` fail too.

| Change, taken back afterwards | Failed tests |
|---|---|
| The lost ball is told before the multiplier is asked | 6, "asks for the multiplier at the drain" among them |
| The rank row takes no place in the schedule | 30 |
| The clamp stays at the number of rows | 7, among them `rank 5 with 6 rows: 456 steps` |
| A forfeit keeps the multiplier | 1 |
| A multiplier without rows | 5 |
| The missions multiply by 1 | 5 |
| Rank 0 goes through as 0 | 1 |
| TOTAL appears together with the rank row | 24 |
| The rank row appears with the last item row | 26 |
| No check of the slots | 1 |
| The old word `BANKS` | 22 |
| Ticks for the item rows only | 1 |
| The panel shows the sum without the rank | 26, the real game among them |
| The credit leaves the rank out | 2, both in the real game |
| TOTAL in the columns of the rows | 1 |

## Decisions Made

- `places` is a getter and not a stored field.
- The type of `ComposeOptions.session` leaves `countParts` out, and `composeGame()` sets it last. A caller cannot turn the rows on without the mission rules.
- `BonusView` shows the name of the rank that the multiplier stands for, and does not ask the missions. A rank that changed during the tally could not show a wrong name.

## Deviations from Plan

**1. [Rule 3 - Blocking] `src/harness/scripted-game.ts` changed too.** It computes the length of a tally itself and passed the number of rows. It now passes `places`. The plan does not list the file.

**2. Three words of the panel came with Task 1.** `tsc` asks for a word for each new row kind, so `TARGETS`, `SPINS` and `ORBITS` stand in `hud.ts` from `c60757b` on. In that one commit the panel still had three slots.

**3. The comparison of TOTAL with the score is in `game-e2e.test.ts`,** which the plan lists for Task 1 only.

**4. In the real-game tests the hits and the drain are reports on the bus.** The ball is held still after the eject, so that nothing else scores. Rules, table and step order are the real ones.

**Process:** the commits are on `master`, as the brief for this phase says. Nothing was pushed. `requirements-completed` is empty because every requirement stays open until 10-14.

## Issues Encountered

The first version of the real-game test looked at the score 30 steps after the tally. By then ball 2, which that test serves above the cup, had been caught and had scored 2,500. The test now checks each step up to that catch.

## Known Stubs

None. The panel keeps its 290 px and 24 px of padding in the bar until 10-11 brings the 288 px of the contract.

## Not Checked

- No tally with a rank row was reached by playing in a browser. The picture of six rows was written into the page by hand.
- `npm run check` ran without `--build` and `--sizes`.
- How long a tally of 3.8 s feels.

## Next Phase Readiness

Ready for 10-05. `--goal` is defined for the mission name and `SHOOT THE SAUCER`.

## Self-Check: PASSED

All 19 files and both commits exist, and `1ef4eac` is the commit that `npm run check` ran on.
