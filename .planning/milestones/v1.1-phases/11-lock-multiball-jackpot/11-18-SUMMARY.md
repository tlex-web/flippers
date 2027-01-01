---
phase: 11-lock-multiball-jackpot
plan: 18
subsystem: testing
tags: [replay, determinism, multiball, scripted-game, seed-search, recorder]

requires:
  - phase: 11-lock-multiball-jackpot (11-12)
    provides: "The rules on by default and measured, and a scripted hand for two balls to learn from"
  - phase: 11-lock-multiball-jackpot (11-17)
    provides: "The changes after play session 1, which moved no start and no rule"
provides:
  - "playMultiballGame(), V11_MULTIBALL_SEED, V11_MULTIBALL_PARTS, V11_MULTIBALL_COLUMNS and requireEveryPart() in src/harness/multiball-game.ts"
  - "MULTIBALL_SCENARIOS with the scenario multiball-game"
  - "The open, empty recording set v1.1-multiball on V11_FULL_TABLE_SPEC"
  - "search-multiball-seed.mjs: one command that looks for the seed again"
  - "Activity label multiball-game, asked for by scripts/check.mjs"
affects: [11-20, 11-21, 11-22, Phase 12]

# chars/4 over the diff of the task commits (51,418 characters)
actuals:
  tokens: 12854
  tasks: 2
  commits: 2
plan_head_before: 3ead02fd6bb4519da4a67a7254553e91f202e51f
plan_head_after: 072645228702e76b83567122a9ee42a281482e81

tech-stack:
  added: []
  patterns:
    - "A game that will be recorded has its own hand, seed, parts and columns, frozen by name before the set is closed"
    - "onStep of a scripted game may throw, so that a search gives a game up as soon as it cannot have every part"

key-files:
  created:
    - src/harness/multiball-game.ts
    - src/harness/multiball-game.test.ts
    - .planning/phases/11-lock-multiball-jackpot/search-multiball-seed.mjs
  modified:
    - src/harness/replay-scenarios.ts
    - src/harness/replay-scenarios.test.ts
    - src/harness/replay-record.ts
    - src/harness/replay-record.test.ts
    - src/harness/replays.record.ts
    - scripts/check.mjs

key-decisions:
  - "The game to be recorded is seed 1710 with 12,706 steps, not seed 3, the shortest with 12,288: four saved balls, one of them waiting for a free launch lane, and four jackpots notice two broken rules that seed 3 does not"
  - "A hit of two balls counts when it changes their speed by 1 m/s or more and neither lies in the launch lane"

patterns-established:
  - "node .planning/phases/11-lock-multiball-jackpot/search-multiball-seed.mjs finds the seed again after a change of rules, values or table while the set is open"

# MBALL-05 stays open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "One scripted game has a lock, a hit of two balls and a jackpot, with 12 more parts, and is equal bit for bit at 60, 120 and 144 Hz"
    requirement: MBALL-05
    verification:
      - kind: integration
        ref: "src/harness/multiball-game.test.ts#has every part, a lock, a hit of two balls and a jackpot among them"
        status: pass
      - kind: integration
        ref: "src/harness/multiball-game.test.ts#is the same game at 120 Hz and at 144 Hz as at 60 Hz, on every step"
        status: pass
    human_judgment: false
  - id: D2
    description: "A game that lacks a part throws and names it: no lock, no hit of two balls, no jackpot, and no rules of the lock"
    requirement: MBALL-05
    verification:
      - kind: integration
        ref: "src/harness/multiball-game.test.ts#the four controls"
        status: pass
    human_judgment: false
  - id: D3
    description: "The set v1.1-multiball is open and empty on a frozen table and seed, and the three older sets are refused by name"
    verification:
      - kind: unit
        ref: "src/harness/replay-record.test.ts#the recording sets"
        status: pass
      - kind: other
        ref: "git ls-files src/harness/recordings/v1.1-multiball: none"
        status: pass
    human_judgment: false
  - id: D4
    description: "The recorder writes the two files of the set and keeps them on a second run, tried in a copy outside the repo"
    verification:
      - kind: manual_procedural
        ref: "REPLAY_SET=v1.1-multiball npm run record:replays, twice in a clone: wrote 2, then kept 2 with the same checksums"
        status: pass
    human_judgment: false
  - id: D5
    description: "The seed can be searched again with one command"
    verification:
      - kind: manual_procedural
        ref: "search-multiball-seed.mjs over 2,000 seeds: 21 games with every part"
        status: pass
    human_judgment: false

duration: 120 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 18: The Game With Two Balls Summary

**The game that will be recorded after the approval is there: seed 1710 locks a ball, lets the two hit each other and pays four jackpots, the same bit for bit at 60, 120 and 144 Hz. Its recording set is open and empty**

## Performance

- **Duration:** 120 min, most of it waiting for the seed search and the full check on a busy computer
- **Tasks:** 2
- **Files:** 3 created, 6 modified

## The game

`playMultiballGame()` plays 12,706 steps (106 s). The hand flips for every ball in play, launches only the player's ball and does not aim.

| Part | Times | Part | Times |
|------|-------|------|-------|
| First lock lit by targets | 1 | Jackpots | 4 |
| Balls locked | 1 | Promotion with a jackpot | 1 |
| Second ball launched by key | 1 | Orbits that relit it | 3 |
| Starts of Double Dawn | 1 | Jackpots after the first | 3 |
| Saved balls that started by themselves | 4 | Double Dawn ended with one ball left | 1 |
| Hits of two balls in play | 1 | Missions frozen by it | 1 |
| Hits on the ball in the cup | 2 | Balls lost after it | 1 |
| | | Game over | 1 |

Every part of the plan's list is in it, the optional ones too.

## Search for the seed

`node .planning/phases/11-lock-multiball-jackpot/search-multiball-seed.mjs`, with `--max-steps 14000` by default.

- **21 of 2,000 seeds have every part** within the limit of 20,000 steps for a replay. 5 of them end within 14,000 steps and none within 12,000.
- The rarest parts are a mission frozen by the start (224 games) and a hit on the ball in the cup (272). 340 games were given up, because they could no longer have everything in time.
- **It took longer than the few minutes asked for:** 18 min for 2,000 games up to 12,000 steps with 9 processes, then 28 min to play the 1,347 unfinished ones up to 20,000 steps with 8. The computer was busy with other work. A run with the default limit over all 2,000 seeds was not timed.
- `--resume` goes on after a run that broke off, or with a higher limit.

**Why not the shortest game.** One rule was broken at a time, and the rows were compared:

| Broken rule | Seed 3 (12,288 steps) | Seed 1710 (12,706) |
|-------------|-----------------------|--------------------|
| The first lock needs one target | seen | seen |
| The save lasts 4 or 6 s, not 12 | **not seen** | seen |
| Balls are fed onto each other | **not seen** | seen |
| A ball starts by itself one step later | seen | seen |
| The second jackpot pays as much as the first | seen | seen |
| The jackpot stays lit, does not promote, or no orbit relights it | seen | seen |
| The clock of the mission runs on | seen | seen |
| The save is one step shorter, the last chance is one step shorter, or an orbit lengthens it | not seen | not seen |
| Of two balls on each other the lower one starts first | not seen | not seen |

The last two rows need cases that this game does not have. It also has no second lock by two banks, no tilt with a locked ball and no lit jackpot at the end of Double Dawn. `multiball.test.ts` and `multiball.table.test.ts` test those rules.

## Task Commits

1. **Task 1: Tracer. One seeded game with every part, equal at three frame rates** - `46c69bf` (test)
2. **Task 2: The scenario, the open set, and the recorder tried elsewhere** - `0726452` (test)

The tracer's command was run again on `46c69bf` before task 2 was finished: 13 tests passed.

## Red runs

| Task | Target test | What failed |
|------|-------------|-------------|
| 1 | "has every part, a lock, a hit of two balls and a jackpot among them" | Nothing was counted yet, so `requireEveryPart()` threw from `firstLocksLit` on |
| 2 | "the three older ones are refused by name, and the message lists the new one as open", and two more about the set | There was no set `v1.1-multiball` |
| 2 | "stands alone in a fourth list, under a name of its own" | The list was empty |

The checker said `RED_EVIDENCE_OK` for all three runs. In the first one the three controls passed although nothing was counted, because they asked for one missing name only. They now ask for the whole message.

## The trial of the recorder

In a clone in the scratchpad, with its own copy of `node_modules` and one commit with the changes of task 2. `REPLAY_SET=v1.1-multiball npm run record:replays`:

```
run 1: wrote src/harness/recordings/v1.1-multiball/multiball-game.txt
       wrote src/harness/recordings/v1.1-multiball/approved-table.jsonl
run 2: kept multiball-game, the same as a fresh run
       kept approved-table, the same as today's
```

- **Sizes:** `multiball-game.txt` 1,379,570 bytes (548 kB with gzip), `approved-table.jsonl` 16,672 bytes. `mission-game.txt` has 944,426. The checksums were the same after both runs.
- With the two files there and the set still open, `replay-record.test.ts` fails and names both, as it should.
- `REPLAY_SET=v1.1-missions` is refused: `the set "v1.1-missions" is closed, nothing is written there any more. Open sets: v1.1-multiball`.
- The clone is deleted. It held no link, and `node_modules` of the repo has its 5,235 files.

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1 | 13 tests passed, `[activity] multiball-game` printed |
| First command of task 2 | 3 files, 122 tests passed |
| `npm run check` | exit 0: typecheck, lint, format, soak (884 s), test (376 s), with 6 workers. Closed sets equal: 32 replays (42,110 rows), 17 (43,237), 3 (23,283) |
| Files of the new set, changed, edited in history | none, none, none |

## Decisions Made

- **Seed 1710 instead of the shortest game**, for the reason above. It costs 418 steps.
- **What counts as a hit:** a change of speed of at least 1 m/s, as for the click. Two balls that lie on each other in the launch lane do not count.
- **The rows have the plan's columns and no counts of the parts.** The counts of the older sets are columns. Here lock, jackpot and rank show themselves, and a hit shows in the speeds.
- **`onStep`** is new in the options, for the search and one test.

## Deviations from Plan

None in what was built. Details of the process:

- **One file more than the plan's list,** the search script, because the seed may have to be searched again.
- **Task 2 was written while the search for task 1 still ran.** The commits are separate.
- **The full check ran just before the commit of task 2, on the same code.**
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.
- **The commits are on `master`.** Nothing was pushed.

## Issues Encountered

- **The computer was busy and short of memory for much of the time.** The first search was stopped by hand at 0.7 GB of free memory and started again later.
- **One run of `replay-scenarios.test.ts` ended with "Worker exited unexpectedly"** while the search ran beside it and a time limit of 175 s was set on the command. All 122 tests passed in the next run. The cause was not looked into.
- **The seed holds for Node.** Chrome plays another game from it (11-16). Nothing showed the cause. The file says so at the top.

## Known Stubs

None.

## Next Phase Readiness

- **For 11-21:** record with `REPLAY_SET=v1.1-multiball npm run record:replays` from a clean commit. Closing the set changes three tests in `replay-record.test.ts`: the one that says it is open, the one about the table of an open set, and the one that lists the open sets.
- **If the user wants a longer rest before a ball starts by itself,** or any other rule or value changes before the recording, this game changes. A start one step later is seen at step 1,879. Run the search, set `V11_MULTIBALL_SEED`, look at the three seeds of the controls.
- **For Phase 12:** what this recording cannot show is listed under the table of broken rules.

## Self-Check: PASSED

All 9 files are there, the commits `46c69bf` and `0726452` are on `master`, and the coverage block is read without an error.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
