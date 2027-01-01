---
phase: 10-missions-ranks
plan: 02
subsystem: game-rules
tags: [missions, ranks, saucer, hud, storage, queue]

requires:
  - phase: 10-missions-ranks (10-01)
    provides: "The switch missionRules, SessionTargets.onGameStart(), and both closed recording sets playing without the mission rules"
provides:
  - "Missions: four missions as data, their queue, progress, completion and the saucer's priority"
  - "Ranks: a ladder from 1 to 5 with the jackpot's promotion as a tested input"
  - "BestRank: one digit under flippers.bestrank.v1, written at the promotion"
  - "composeGame(): option bestRank and result field missions; the session tells the targets first, then the missions"
  - "HUD lines #hud-rank and #hud-mission in the side panel"
affects: [10-03, 10-04, 10-05, Phase 11, Phase 12]

# chars/4 over the changed lines of the three task commits.
actuals:
  tokens: 15479
  tasks: 3
  commits: 3
plan_head_before: 09c77626d092fb55d7470066194482c3f218070c
plan_head_after: 3ae1a8fb8edf0a18b5abb256543dd55a684d7879

tech-stack:
  added: []
  patterns:
    - "A rule that follows the score hears RuleHooks.onSwitch through the session and finishes inside that call"
    - "Each field names how long it lives: ball, game or page"
    - "A second game is compared with the first by a trace of everything a reader can ask"

key-files:
  created:
    - src/game/missions.ts
    - src/game/missions.test.ts
    - src/game/ranks.ts
    - src/game/ranks.test.ts
  modified:
    - src/game/tuning.ts
    - src/game/high-score.ts
    - src/harness/compose-game.ts
    - src/harness/compose-game.test.ts
    - src/harness/replay-scenarios.test.ts
    - src/ui/hud.ts
    - src/ui/hud.test.ts
    - src/ui/hud-layout.test.ts
    - src/sandbox/main.ts
    - src/sandbox/game-e2e.test.ts
    - index.html

key-decisions:
  - "The running mission is the head of the queue until it ends, so queue and running mission cannot disagree"
  - "The last completion, its award and the ages live for a game: a new game sets them back, only the counters go on"
  - "The promotion count lives in Ranks, so that a jackpot's promotion is in it too"
  - "Rank 0 stands for no mission rules or no game yet, and both HUD lines are empty then"

patterns-established:
  - "HudView reads missions through a Pick<> of getters in one optional last parameter with its text sinks"

# The plan's requirements stay open until 10-14.
requirements-completed: []

coverage:
  - id: D1
    description: "A catch starts Stoke the Coils, ten bumper hits complete it, 50,000 points and Wickhand follow on that step, and the HUD shows it"
    requirement: MISS-01
    verification:
      - kind: e2e
        ref: "src/sandbox/game-e2e.test.ts#Stoke the Coils from the cup to the HUD (MISS-01, RANK-01, 10 D-02, D-07)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each of the four missions completes at its count and at no other, and other switches count for nothing"
    requirement: MISS-02
    verification:
      - kind: unit
        ref: "src/game/missions.test.ts#Missions: what counts (10 D-07, D-08)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Queue, repeats, awards and rank 5 in all 24 orders"
    requirement: RANK-01
    verification:
      - kind: unit
        ref: "src/game/missions.test.ts#Missions: points and ranks (10 D-21, D-24)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A second game starts like the first one"
    requirement: RANK-02
    verification:
      - kind: unit
        ref: "src/game/missions.test.ts#Missions: a second game (10 D-14)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The best rank is written at the promotion, hostile values count as none, and failing storage stops nothing"
    requirement: RANK-03
    verification:
      - kind: unit
        ref: "src/game/ranks.test.ts"
        status: pass
      - kind: manual_procedural
        ref: "The page in headless Chrome with a localStorage getter that throws: a game started, no error"
        status: pass
    human_judgment: false
  - id: D6
    description: "Approved play is unchanged: both closed sets match bit for bit and hear nothing of the missions"
    verification:
      - kind: integration
        ref: "src/harness/replay-v11.test.ts, src/harness/replay-targets.test.ts, src/harness/replay-scenarios.test.ts"
        status: pass
      - kind: other
        ref: "npm run check on 3ae1a8f (exit 0)"
        status: pass
    human_judgment: false

duration: 14min
completed: 2026-12-25
status: complete
---

# Phase 10 Plan 02: Four Missions, Five Ranks Summary

**A catch in the saucer starts one of four missions, its last hit pays 50,000 to 125,000 and raises the rank on the same step, the side panel shows both, and the best rank stays in the browser under `flippers.bestrank.v1`. The missions have no time limit yet.**

## Performance

- **Duration:** about 14 min
- **Started:** 2026-12-25T03:30Z
- **Completed:** 2026-12-25T03:44Z
- **Tasks:** 3
- **Files:** 4 created, 11 modified

## Accomplishments

- `Missions` hears the same switch call as the score, behind the targets, and completes inside it. `saucerUse()` alone decides what a catch does: lock, then mission, then plain.
- The queue moves in place. A failed mission goes to the back, a completed one leaves, and the queue fills again when all four are done.
- `Ranks` goes up by one per first completion and for the first jackpot of a game, never above 5. Nothing calls the jackpot's method before Phase 11.
- `BestRank` accepts exactly one digit from 1 to 5. 21 hostile values count as none.
- The side panel has a rank line and a mission line, each 20 px high also when empty.

## Task Commits

1. **Task 1: Tracer, from the cup to the HUD** - `48d4581` (feat)
2. **Task 2: Four missions, queue, repeats, endings** - `8316f42` (feat)
3. **Task 3: The best rank in the browser** - `3ae1a8f` (feat)

## Verification

| Command | Result |
|---|---|
| Task 1: `vitest run` on the named files and `src/ui` | exit 0, 8 files, 348 tests; run again before the commit as the tracer gate, same result |
| Task 1: `npx tsc --noEmit` | exit 0 |
| Task 2: `vitest run` on the replays, `approved-table` and `src/game` | exit 0, 24 files, 769 tests; replays 32 and 17 |
| Task 3: `vitest run` on ranks, missions and compose-game | exit 0, 3 files, 115 tests |
| Task 3: `npm run check` on `3ae1a8f` | exit 0; typecheck, lint, format, soak and test each exit 0 |
| Task 3: recordings changed or edited in history | exit 0, `changed: none, edited in history: none` |

`src/table`, `package.json` and `package-lock.json` have no difference to the start of the plan.

### The page in headless Chrome

| Case | Seen |
|---|---|
| 1440 x 900, best rank `3` stored | After Enter: `RANK STOWAWAY`, `SHOOT THE SAUCER`. Panel 280.5 px wide, as before the plan, and 386.8 px high in play |
| 375 x 812, best rank `Wickhand` stored | Bar 102.2 px high, both lines hidden |
| 1440 x 900, `localStorage` getter throws | Same as the first case |

No error and no warning on the console in any of them.

### Controls, each seen to fail

The tests of tasks 2 and 3 ran before the code: 24 of 33 and 34 of 115 failed. Those of task 1 were not run before the code. The first five rows below are their controls.

| Change, taken back afterwards | What failed |
|---|---|
| The missions are not attached to the session | The end-to-end test, and "passes every call on to both, in this order" |
| `missions.tick()` runs without the switch | The four whole-game scenarios: `expected "tick" to not be called at all` |
| `full-table` plays with the mission rules | Its switch test, and its recording at all three rates from row 4741 on |
| The mission line ignores rank 0 | `expected [ '', 'SHOOT THE SAUCER' ] to deeply equal [ '', '' ]` |
| The mission line is written every frame | "writes each line only when its own numbers or the state change" |
| **The reset taken out of `onGameStart()`** | `starts like the first one, whatever the game before it left behind`: `AssertionError: expected false to be true`. Queue, flags, count of missions done, rank, age and jackpot flag were also taken out one at a time, and the same test failed each time |
| `fail()` without the check for a running mission | "onBallLost fails a running mission once", "onTilt ...", and the tilt followed by a lost ball |
| A repeat paid like a first completion | `coils: expected 150000 to be 50000` |
| The stored text judged by its number instead of the pattern | 8 of the hostile values, `"3\n"` and `" 3"` among them |
| An equal rank written again | "writes nothing for rank 3 over a stored 3" |

The third row differs from 10-01, where the recording still matched without the switch. Now it catches the loss by itself.

## Decisions Made

- The running mission stays at the head of the queue until it ends.
- Last completion, last award, `wasPromoted()` and the ages are set back by a new game. The counters go on, as the plan asks. 10-03 also ends the ages at a tilt and at game over.
- `rankText()` already leaves out `RANK` after a game, as the UI contract says.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The comment in `high-score.ts` had become wrong**
- **Found during:** Task 3
- **Issue:** It said that nothing but the high score is ever stored.
- **Fix:** It now names the best rank too. The code and the key `flippers.hiscore.v1` are unchanged.
- **Files modified:** `src/game/high-score.ts`, which the plan does not list
- **Commit:** `3ae1a8f`

**2. [Rule 3 - Blocking] `BestRank` exists from Task 1 on, in memory only**
- **Issue:** The option `bestRank` and `Ranks(best)` of Task 1 need it. Task 3 gave it the storage.
- **Commit:** `48d4581`

**3. The test for the two new elements stands in `src/ui/hud-layout.test.ts`,** where the other checks of `index.html` are. The plan names only `hud.test.ts`.

**Process:** the commits are on `master`, as the brief for this phase says. Nothing was pushed. `requirements-completed` is empty because every requirement stays open until 10-14.

## Issues Encountered

The first version of `fail()` put a failed mission one place too far back, because the index was read before the queue got shorter. The tests of the same task showed it before the commit.

## Known Stubs

Nothing pretends to work. Three things are open on purpose:

- A mission ends only by completion, a lost ball or a tilt. The clock comes with 10-03.
- The best rank is stored but shown nowhere, and the bar hides both new lines. 10-05 does both.
- In play the side panel is 386.8 px high, and 10-05 brings it to about 373. The choice of layout does not look at the height before 10-11, so in a wide window lower than about 405 px the panel is cut off at the bottom.

## Not Checked

- No mission was started or completed in a browser. The page was only started and looked at. The end-to-end test plays the real game, but its bumper hits are reports on the bus that no ball made.
- `npm run check` ran without `--build` and `--sizes`.
- Whether the counts are fun. That is for the first play session.

## Next Phase Readiness

Ready for 10-03. `Missions.tick()` is called after `session.tick()` and takes no argument yet, and `fail()` is the one way to fail a mission.

## Self-Check: PASSED

All 15 files and the three commits exist, and `3ae1a8f` is the commit that `npm run check` ran on.
