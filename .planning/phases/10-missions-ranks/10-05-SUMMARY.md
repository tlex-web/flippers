---
phase: 10-missions-ranks
plan: 05
subsystem: ui
tags: [hud, missions, ranks, status-line, layout, accessibility]

requires:
  - phase: 10-missions-ranks (10-02)
    provides: "Missions, ranks, the stored best rank, and the HUD's object of mission sinks"
  - phase: 10-missions-ranks (10-03)
    provides: "getSecondsLeft(), the grace, MISSION_LAST_SECONDS, and ages that end as the status line needs"
  - phase: 10-missions-ranks (10-04)
    provides: "The CSS color --goal and the bonus that pays by rank"
provides:
  - "Rank line and mission line in side panel and bar: rank, ball or best rank; mission, count, time or high score"
  - "Status codes missionStarted, missionDone, rankUp, missionTimeUp and the new order of the status line"
  - "data-low on the time in the last 5 s; LOW_TIME_ATTR"
  - "A bar of four rows, 122.8 px high in every state"
affects: [10-08, 10-11, 10-14, Phase 11, Phase 12]

# chars/4 over the changed lines of the four commits.
actuals:
  tokens: 18477
  tasks: 3
  commits: 4
plan_head_before: 77f0784cd19c50271be3fe414f75bb2c228e0f33
plan_head_after: 6fb889b40a17cb2df45234e7a77358ba78782863

tech-stack:
  added: []
  patterns:
    - "A number that has no text in the present state counts as unchanged, so it writes nothing"
    - "The order of the status line stands once, at StatusCode, and the tests play every pair of it"
    - "Each HUD line is a grid of its own, so a layout places lines and never cells"

key-files:
  created: []
  modified:
    - src/ui/hud.ts
    - src/ui/hud.test.ts
    - src/ui/hud-layout.test.ts
    - src/harness/compose-game.ts
    - src/sandbox/main.ts
    - src/sandbox/game-e2e.test.ts
    - src/sandbox/presentation.determinism.test.ts
    - index.html

key-decisions:
  - "The start message shows only while its mission runs: once it is over, nothing asks for its hits"
  - "With the mission rules off composeGame() knows no best rank, so the HUD needs no switch of its own"
  - "The side panel is a grid with one column too, and each line has its own line height, so its height no longer depends on the font"

patterns-established:
  - "The page is measured with its real game: a script hands the game out while Vite serves main.ts, and nothing in the repo changes"

# The plan's requirements stay open until 10-14.
requirements-completed: []

coverage:
  - id: D1
    description: "Mission, count, time, rank, ball, best rank and high score read as the UI contract says in each of its 11 states"
    requirement: MISS-03
    verification:
      - kind: unit
        ref: "src/ui/hud.test.ts#UI acceptance 6"
        status: pass
      - kind: e2e
        ref: "src/sandbox/game-e2e.test.ts#UI acceptance 6: from the prompt over a mission, a tilt and a tally to game over"
        status: pass
    human_judgment: false
  - id: D2
    description: "The time goes from 40 to 1 in 120 steps each, is 0 in the grace, stands for a ball that does not play, and is marked low from 5 s down"
    requirement: MISS-03
    verification:
      - kind: e2e
        ref: "src/sandbox/game-e2e.test.ts#UI acceptance 7 and 8"
        status: pass
      - kind: unit
        ref: "src/ui/hud.test.ts#UI acceptance 8: data-low is set exactly from 5 s down to the end of the mission"
        status: pass
    human_judgment: false
  - id: D3
    description: "The status line says what to hit, what was paid, the new rank and the time-out in the order of the contract, and never count or clock"
    requirement: MISS-06
    verification:
      - kind: unit
        ref: "src/ui/hud.test.ts#UI acceptance 9"
        status: pass
      - kind: e2e
        ref: "src/sandbox/game-e2e.test.ts#UI acceptance 9: completed just before the ball is lost, MISSION DONE and RANK UP go on over the tally and the next ball"
        status: pass
    human_judgment: false
  - id: D4
    description: "Bar with exactly four rows, panel no wider than before, one height in every state"
    requirement: RANK-02
    verification:
      - kind: unit
        ref: "src/ui/hud-layout.test.ts#UI acceptance 4"
        status: pass
      - kind: automated_ui
        ref: "Headless Chrome, 4 windows x 2 fonts x 19 moments of a scripted game: no text out of its panel or on another, panel and canvas never move"
        status: pass
    human_judgment: false
  - id: D5
    description: "Whether it is clear what to shoot, and whether completion and rank-up may cover BONUS n"
    verification: []
    human_judgment: true
    rationale: "A matter of reading it while playing, for the first play session"

duration: 32min
completed: 2026-12-25
status: complete
---

# Phase 10 Plan 05: The HUD Says What to Shoot Summary

**Side panel and bar now show the rank, the mission with its count and time, and after a game both ranks and the high score. The status line says what to hit, `MISSION DONE n`, `RANK UP X` and `TIME UP`. The bar has four rows and is 122.8 px high in every state.**

## Performance

- **Duration:** about 32 min, the second full check included
- **Started:** 2026-12-25T04:36Z
- **Completed:** 2026-12-25T05:09Z
- **Tasks:** 3
- **Files:** 8 modified

## Accomplishments

- Seven cells in two lines. Ball number and best rank share one, mission name and high score another, and of each two one is always empty.
- The time turns bold magenta from 5 s down, the grace included. It does not blink, grow or move.
- `MISSION DONE` and `RANK UP` go on into the tally and the next ball, so a promotion just before the ball is lost can be read.
- The status line is still the only live region beside the mute announcer. Count and clock never reach it.
- The side panel is as wide as before.

## Task Commits

1. **Task 1: Tracer, both lines through every state** - `0ba7197` (feat)
2. **Task 2: The status line** - `8afd842` (feat)
3. **Task 3: Side panel and bar** - `58f4500` (feat), and `6fb889b` (docs) for one word in the header of `main.ts`

## Verification

| Command | Result |
|---|---|
| Task 1: `vitest run` on `src/ui`, `game-e2e`, `presentation.determinism`, `asset-free` | exit 0, 6 files, 434 tests; run again before the commit as the tracer gate, same result |
| Task 1: `npx tsc --noEmit` | exit 0 |
| Task 2: `vitest run` on `src/ui`, both missions files, `game-e2e` | exit 0, 6 files, 546 tests |
| Task 3: `vitest run` on `src/ui` and the named files | exit 0, 15 files, 772 tests |
| Task 3: `npm run check` on `58f4500`, and again on `6fb889b` | exit 0 both times; typecheck, lint, format, soak and test each exit 0 |
| Task 3: recordings changed or edited in history | exit 0, `changed: none, edited in history: none` |

`src/table`, `package.json` and `package-lock.json` have no difference to the start of the plan.

### The page in headless Chrome

The real page and its real game, moved from state to state by a script: the ball put above the cup, hits given to the rules, the clock run forward. Nobody played it with the keys. Each run had 19 moments from the prompt to game over, with a best rank Dawnwarden, a high score of 99,999,999 and 8 digits of score.

| Window | Layout | HUD, Consolas | HUD, Courier New |
|---|---|---|---|
| 1440 x 900 | side | 280.5 x 373.1 | 299.0 x 373.1 |
| 375 x 812 | bar | 359 x 122.8 | same |
| 345 x 700 | bar | 329 x 122.8 | same |
| 320 x 568 | bar | 304 x 122.8 | same |

- With sound on, no text left its panel or touched another in any of the 152 moments. HUD and canvas had one place and one size for the whole game, and the page never scrolled. No error on the console.
- These are the sizes of the UI contract.
- Looked at by eye, among others: a mission running, its last 5 s, tally and game over at 1440 x 900 and 375 x 812, and the longest texts at 320 x 568 in Courier New.
- **Muted at 320 x 568 in Courier New, `MUTED` ends 18.5 px beyond the panel's edge and pushes the best rank out with it.** With Consolas, and from 345 px on, it fits. This is 06.4 IN-01, and 10-11 fixes it by dropping the word `Mute`.

### Controls, each seen to fail

The tests ran before the code: 39, 10 and 6 failed for the three tasks.

The control the plan asks for, the missions read only while playing: acceptance 9 fails with `MISSION DONE 50,000` shown for 10 steps in place of 180, and three more tests fail.

| Change, taken back afterwards | Failed tests |
|---|---|
| `data-low` from 4 s, or not in the grace | 2 each |
| The mission line follows the mission outside of play | 1 |
| The time written every frame | 12 |
| The clock always runs | 2 |
| The clock follows `isLive()` for a ball that is not held | 1: the time went on on the plunger |
| The best rank known with the mission rules off | 1 |
| `BEST STOWAWAY` shown | 1 |
| `aria-live` on the time | 1 |
| `BONUS` over the completion | 4 |
| `RANK UP` without a promotion | 1 |
| `TIME UP` over the start message | 1 |
| The start message outlives its mission | 1 |
| The seconds reach the status line | 1 |
| A tilt keeps the completion / a lost ball ends it / a lost ball keeps the start | 2 / 3 / 1 |
| A fifth row, a hidden line, an empty line without its height, `SCORE` gone for screen readers, a longer mission name, a spaced low time, the best rank not at the right | 1, 1, 1, 1, 1, 2, 1 |
| The score at 32 px in the bar | 2 |

## Decisions Made

- The start message ends with its mission. With one ball it cannot end sooner than after its 180 steps, because the ball is held that long. With the multiball of Phase 11 it could.
- `RANK UP` names the rank of the moment, not a stored one.
- The status line has a line height of 1.2 in the side panel too, as the UI contract's table says. In the bar it had that already.

## Deviations from Plan

**1. [Rule 2 - Missing critical] `src/harness/compose-game.ts` changed too.** With the mission rules off, the stored best rank would still have shown before the first game. `composeGame()` now gives the ranks no store in that case. The plan does not list the file.

**2. `src/game/missions.ts` and its test are unchanged.** 10-03 had already given each age the lifetime that Task 2 asks for, with comments and tests. The three controls above were run against it.

**3. `NEW HIGH SCORE` moved above `BONUS` in the order,** as the contract ranks it. The two can never show at once, so nothing looks different.

**4. A fourth commit** corrects the words "3-row bar" in the header of `main.ts`. The full check was run again on it.

**Process:** the commits are on `master`, as the brief for this phase says. Nothing was pushed. `requirements-completed` is empty because every requirement stays open until 10-14.

## Issues Encountered

None that lasted.

## Known Stubs

None. Two things are open on purpose, both for 10-11: `MUTED` at 320 px as described above, and the choice of layout, which does not look at the height yet. The side panel ends at y 389, so in a wide window lower than about 405 px its lower end is cut off.

## Not Checked

- No mission was started or completed with keys and flippers in a browser.
- No screen reader was run. The tests count the live regions and watch what the status line gets.
- Other browsers and Apple's fonts. The width is computed to fit up to 0.63 em per character at 320 px.
- `npm run check` ran without `--build` and `--sizes`.

## Next Phase Readiness

Ready for 10-06. For the column of 10-11 the two lines are one grid each, so a layout only has to place `.hud-rank-line` and `.hud-mission-line`.

## Self-Check: PASSED

All 8 files and the four commits exist, and `6fb889b` is the commit that the last `npm run check` ran on.
