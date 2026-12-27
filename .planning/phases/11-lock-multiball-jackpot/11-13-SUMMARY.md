---
phase: 11-lock-multiball-jackpot
plan: 13
subsystem: ui
tags: [hud, status-line, multiball, jackpot, headless-chrome]

requires:
  - phase: 11-lock-multiball-jackpot (11-12)
    provides: "The rules of lock, multiball and jackpot on by default"
  - phase: 11-lock-multiball-jackpot (11-10)
    provides: "The getters and ages of Multiball, and the mission time that stands at 10 s or more"
  - phase: 11-lock-multiball-jackpot (11-05)
    provides: "isBallOnPlunger() is false for a ball that starts by itself"
provides:
  - "HudMultiball, the last argument of HudView, and seven new codes of StatusCode: ballLocked, lastChance, jackpot, doubleDawn, jackpotLit, lock, oneBall"
  - "The 19 ranks of the status line as in the UI contract, with WARNING on rank 3 (D-38)"
  - "FROZEN_TIME_ATTR (data-frozen) on the time of a mission, and its style"
  - "look/hud-widths.mjs: 36 states in 8 windows and 2 fonts, measured in the real page"
affects: [11-14, 11-15, 11-16, 11-18, 11-20, 11-22, Phase 12]

# chars/4 over the diff of the four commits (137929 bytes, 1013 lines of them the copied script).
actuals:
  tokens: 34482
  tasks: 3
  commits: 4
plan_head_before: f468da73ec4aaa3bfbc68132a8cc05a4563640c7
plan_head_after: 6dc618060dec689bb30ed8fd7220699abab41f34

tech-stack:
  added: []
  patterns:
    - "A message of the status line is a row with rank, text, length and what brings it up. All pairs, and the return of the covered one, follow from the rows"
    - "walk() in game-e2e.test.ts writes down every text with its step, so a test compares a whole game with a list of texts and lengths"

key-files:
  created:
    - .planning/phases/11-lock-multiball-jackpot/look/hud-widths.mjs
  modified:
    - src/ui/hud.ts
    - src/ui/hud.test.ts
    - src/ui/hud-layout.test.ts
    - index.html
    - src/sandbox/main.ts
    - src/sandbox/main-boot.test.ts
    - src/sandbox/game-e2e.test.ts
    - src/sandbox/presentation.determinism.test.ts

key-decisions:
  - "data-frozen is set from the lock to the end of multiball whether or not a mission runs, so it says exactly when that is; without a mission its cell is empty"
  - "JACKPOT LIT asks isJackpotLit() besides both of its clocks, so it never names a jackpot that was just collected"
  - "RANK UP counts from the younger of the last completion and the last jackpot, each only when it promoted"

patterns-established:
  - "node .planning/phases/11-lock-multiball-jackpot/look/hud-widths.mjs [--texts] [--shots <folder>] measures the HUD in about 20 s"

# LOCK-01, MBALL-01, MBALL-02 and JACK-01 stay open: no requirement of this phase is marked complete before 11-21.
requirements-completed: []

coverage:
  - id: D1
    description: "From the first fallen target to the last ball both lines of the HUD say what to do: launch, shoot the saucer, shoot an orbit, last chance"
    requirement: MBALL-01
    verification:
      - kind: integration
        ref: "src/sandbox/game-e2e.test.ts#tracer: from the first target to one ball, both lines say what to do"
        status: pass
      - kind: integration
        ref: "src/sandbox/main-boot.test.ts#both lines read the rules of the game that main.ts plays"
        status: pass
    human_judgment: false
  - id: D2
    description: "WARNING stands over every message but TILT and NEW HIGH SCORE, and every pair of messages follows the 19 ranks, with the lower one back for the rest of its time"
    verification:
      - kind: unit
        ref: "src/ui/hud.test.ts#UI acceptance 14: of every two messages the higher one shows, whichever is newer"
        status: pass
      - kind: unit
        ref: "src/ui/hud.test.ts#UI acceptance 15: the lower one of two comes back for the rest of its time, and for no more"
        status: pass
    human_judgment: false
  - id: D3
    description: "BALL LOCKED · LAUNCH stands on every step of a wait of a minute and through a weak plunge, but for a warning"
    requirement: LOCK-01
    verification:
      - kind: integration
        ref: "src/sandbox/game-e2e.test.ts#UI acceptance 16: BALL LOCKED · LAUNCH stands for the minute that a ball waits, but for a warning"
        status: pass
    human_judgment: false
  - id: D4
    description: "The hint to launch stays away from the lock to the end of multiball and for every ball that starts by itself, and is back for the next ball"
    requirement: MBALL-02
    verification:
      - kind: integration
        ref: "src/sandbox/game-e2e.test.ts#the hint to launch comes for each ball of the game, and for no ball in between (UI acceptance 18)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The time of a mission stands muted from the lock to the end of multiball, and reads 10s when less was left"
    requirement: JACK-01
    verification:
      - kind: integration
        ref: "src/sandbox/game-e2e.test.ts#UI acceptance 17: a mission locked 3 s before its end reads 10s until multiball is over"
        status: pass
    human_judgment: false
  - id: D6
    description: "No text of any new state passes its panel, touches another one or moves panel or canvas, in 8 windows and 2 fonts"
    verification:
      - kind: automated_ui
        ref: "node .planning/phases/11-lock-multiball-jackpot/look/hud-widths.mjs: 576 pages measured, 0 problems"
        status: pass
    human_judgment: false
  - id: D7
    description: "A presented game with a lock, Double Dawn and a jackpot equals the bare one bit for bit"
    verification:
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#a lock, Double Dawn and a jackpot, with their texts and the frozen time attached"
        status: pass
    human_judgment: false
  - id: D8
    description: "A player understands without explanation that targets light the lock, that the second ball has to be launched and that an orbit brings the jackpot back"
    verification: []
    human_judgment: true
    rationale: "The UI contract leaves this to the user, in play session 1 (11-16)"

duration: 46 min
completed: 2026-12-27
status: complete
---

# Phase 11 Plan 13: The HUD With Two Balls Summary

**The status line and the mission line now lead a player through lock, launch, Double Dawn, jackpot and last chance. The tilt warning is third in rank, and the time of a mission stands muted during multiball**

## Performance

- **Duration:** 46 min, about 10 of them for the full check
- **Started:** 2026-12-27T06:25:47Z
- **Completed:** 2026-12-27T07:11Z
- **Tasks:** 3
- **Files:** 1 created, 8 modified

## Accomplishments

- Nine new texts, word for word those of the contract. A locked ball says `BALL LOCKED · LAUNCH` for as long as it waits.
- The mission line reads `LAUNCH THE BALL` or `SHOOT AN ORBIT` when that comes next.
- `WARNING` is covered by nothing but `TILT` and `NEW HIGH SCORE`. That answers E-1 of the Phase 10 UI review; the ledger itself is written in 11-22.
- Contract, comment at `StatusCode` and test were compared by a script: the same 19 ranks in the same order.

## Task Commits

1. **Task 1: Tracer. From the lock to the end of multiball the HUD tells the player what to do**
   - The warning, on its own as the plan asks - `208bc8a` (fix)
   - The texts and the wiring - `7e3edc6` (feat)
2. **Task 2: The order in every pair, the hint, and what a tilt leaves** - `c5a5c6a` (test)
3. **Task 3: The frozen time, and every new state in the real page** - `6dc6180` (feat)

The tracer's command was run again on `7e3edc6` before task 2 began: 5 files, 348 tests passed.

## `LOCK: 1 MORE TARGET` measured

It was never rendered before. It fits everywhere, with more room than the other two texts of the lock.

| Window | Width, Consolas / Courier New | Room left |
|--------|-------------------------------|-----------|
| 1440x900, 1024x768, 900x700, 812x375 | 203.6 / 218.9 px | 42.9 / 46.1 px |
| 768x1024 | the same | 522.4 / 507.1 px |
| 375x812 | the same | 129.4 / 114.1 px |
| 345x700 | the same | 99.4 / 84.1 px |
| 320x568 | the same | 74.4 / 59.1 px |

The other two (22 characters) keep at least 10.7 px. The widest text of all is still `GAME OVER · PRESS ENTER`, which fills the reserved width exactly.

## The real page

- **576 pages measured, 0 problems:** 36 states (17 of Phase 10, 19 new), 8 windows, 2 fonts.
- **Panels and canvas have the places and sizes of Phase 10** in all 16 pairs of window and font. The script of Phase 10 on `fbcd1d5` prints the same numbers.
- **Control:** with a text of 30 characters it exits 1 with 56 problems, among them:

```
hud-widths: 320x568 Consolas, lock-one-more-target: "LOCK: 1 MORE TARGET TO BE SHOT" ends 45.5 px beyond the right edge of the HUD
hud-widths: 1440x900 Consolas, lock-one-more-target: the hud moved: 280.5x373.1 to 355.5x354.0
```

- **Seen in three of the pictures:** the frozen `40s` is clearly grayer than the count beside it, at 1440x900 and 812x375, and the lock's text sits well at 320x568.

## Red runs and controls

Checker verdict for all four records: `RED_EVIDENCE_OK`. Each failed for the planned reason.

| Task | Target test | Expected | Before the change |
|------|-------------|----------|-------------------|
| 1, warning | A warning on the step of a mission start | `WARNING` | `HIT 10 BUMPERS` (5 of 211 tests failed) |
| 1, texts | The tracer | `LOCK: 1 MORE TARGET` | empty (2 of 32 failed, one by a slip in the new test) |
| 2 | The hint in Double Dawn | not set | set (1 of 244 failed) |
| 3 | A mission locked 3 s before its end | frozen | not frozen (16 of 401 failed) |

The other rows of task 2 passed at once, because task 1 had built the whole order. They are covered by broken rules, by hand and not committed:

- **Order:** each of the 21 neighbors in the chain was swapped. 17 swaps fail, the one the plan asks for (`ballLocked` below the mission start) among them. The other 4 are texts of different game states, which cannot meet.
- **Rules:** 13 broken rules of texts and hint fail 1 to 9 tests each, and 6 of the frozen time and the wiring 1 to 3 each. Without the multiball in `main.ts` the new boot test fails.

## Results of the checks

| Check | Result |
|-------|--------|
| Command of task 1 | 5 files, 348 tests passed |
| Command of task 2 | 2 files, 288 tests passed |
| First command of task 3, with the other HUD tests, on `6dc6180` | 6 files, 404 tests passed |
| `hud-widths.mjs` on `6dc6180` | 576 pages measured, 0 problems |
| `npm run check` | exit 0: typecheck, lint, format, soak (369 s), test (147 s) |
| Closed sets | 32 replays (42,110 rows), 17 (43,237), 3 (23,283), in the passing check |

The full check includes the whole `npm test`. It ran with 6 workers just before the commit of task 3, on the same code.

## Decisions Made

- **`data-frozen` does not ask for a mission.** The contract wants it exactly from the lock to the end of multiball.
- **The hint asks for the phase of the multiball itself.** The session already says no for every ball that starts by itself, so in play this is a second guard.

## Deviations from Plan

None in what was built. Details:

- **Two test files beside the plan's list changed.** `hud-layout.test.ts` has to name every code, and pins the new style. `main-boot.test.ts` checks that `main.ts` hands over the multiball, which no other test would notice.
- **Task 2 also changed `hud.ts`**, for the hint.
- **`hud-widths.mjs` is a copy without the parts for the pictures of Phase 10** (`--tag`) and for pages from before the rank line. `--texts` is new.
- **The full check ran before the commit of task 3, not after it.**
- **The commits are on `master`.** Nothing was pushed.
- **`requirements-completed` is empty.** The brief keeps every requirement open until 11-21.

## Issues Encountered

**`WARNING` can be read on 119 steps, not 120.** The rules count the step of the nudge as the first one, and it is over before anything is drawn. That is so since Phase 4 and pinned by a test of the session. It is 8 ms, so nothing was changed.

## Known Stubs

None.

## Next Phase Readiness

- **For 11-14 and 11-15:** `dawn()`, `launch()`, `takeOut()`, `shootOrbit()` and `nudge()` in `game-e2e.test.ts` play a whole multiball. The new game in `presentation.determinism.test.ts` has one lock, one start and one jackpot, so new lamps and sounds can be attached there.
- **For both:** `composeGame()` gives `multiball` to `main.ts` now. Lamps and observer do not get it yet.
- **For 11-16:** the texts are ready for the user's first play session.
- **For 11-22:** the row about the tilt warning in the ledger of Phase 10 is answered by `208bc8a`.

## Self-Check: PASSED

All 9 files are there, and the commits `208bc8a`, `7e3edc6`, `c5a5c6a` and `6dc6180` are on `master`.

---
*Phase: 11-lock-multiball-jackpot*
*Completed: 2026-12-27*
