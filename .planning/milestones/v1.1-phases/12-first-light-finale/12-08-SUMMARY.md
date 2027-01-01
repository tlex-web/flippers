---
phase: 12-first-light-finale
plan: 08
subsystem: ui
tags: [hud, status-line, mission-line, first-light, browser-measurement]

requires:
  - phase: 12-first-light-finale (12-06)
    provides: "Multiball.firstLight (FirstLightView) and getSaucerUse() with First Light"
  - phase: 12-first-light-finale (12-07)
    provides: "The cases in which a ball is owed after the end or lies in the cup while First Light is lit; onStep of playMissionGame()"
  - phase: 12-first-light-finale (12-02)
    provides: "The lasting texts of Double Dawn, the status line with 20 ranks, look/hud-widths.mjs"
provides:
  - "The seven texts of First Light and the status line with 23 ranks"
  - "The mission line of First Light: name, jackpots up to 99, seconds, data-low and data-frozen"
  - "HudFirstLight, what the HUD reads from First Light, and FIRST_LIGHT_STATUS_STEPS (360)"
  - "hudOf() and the describe block First Light on the HUD of a game that is played, in hud.test.ts"
  - "look/hud-widths.mjs with 54 states"
affects: [12-12, 12-13, 12-19, screen-reader texts, play session]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 95000
  tasks: 3
  commits: 3
plan_head_before: d55cc727387b5cda735d2be1f1c3499ebb506263
plan_head_after: e5ae6bd2216133eefd24cc818954e96ea610a71f

tech-stack:
  added: []
  patterns:
    - "A HUD over the composed game is read on every step, and a rule about the texts is checked there and not only on fakes"
    - "Texts that must not change are pinned by a hash of all cells and steps of a played game"

key-files:
  created: []
  modified:
    - src/ui/hud.ts
    - src/ui/hud.test.ts
    - src/ui/hud-layout.test.ts
    - .planning/phases/12-first-light-finale/look/hud-widths.mjs

key-decisions:
  - "Lit is one status code with two values (at the saucer, waits), and the end is one code whose sum 0 reads FIRST LIGHT OVER"
  - "The count is limited to 99 before it is compared, so the hundredth jackpot writes nothing"

patterns-established:
  - "What First Light shows in the mission line stands beside the mission number (lastFinale), because it has none"

requirements-completed: []

coverage:
  - id: D1
    description: "From the promotion to the start the page says what to do next: FIRST LIGHT AT SAUCER, FIRST LIGHT WAITS or FIRST LIGHT · LAUNCH, and LOCK LIT AT THE SAUCER gives way"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/ui/hud.test.ts#tracer: from the promotion to the start, the page says what to do next (UI acceptance 19, 22)"
        status: pass
      - kind: integration
        ref: "src/ui/hud.test.ts#it waits through a Double Dawn and its last chance, and the ball that collects brings no wrong text"
        status: pass
      - kind: unit
        ref: "src/ui/hud.test.ts#UI acceptance 22: every message with a clock covers it for its own time, and then it is back"
        status: pass
    human_judgment: false
  - id: D2
    description: "The status line has 23 ranks, no text above 23 characters, and one message at a time"
    requirement: "FINAL-01"
    verification:
      - kind: unit
        ref: "src/ui/hud.test.ts#UI acceptance 14: of every two messages the higher one shows, whichever is newer"
        status: pass
      - kind: unit
        ref: "src/ui/hud.test.ts#UI acceptance 18: has the 23 ranks of the contract, and no text is longer than 23 characters (11 D-39, 12 D-23)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The mission line shows name, jackpots and seconds of First Light, and the time is muted exactly while its clock stands"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/ui/hud.test.ts#a whole First Light: count and time of every step, and no word of a lit or dark jackpot (UI acceptance 20, 23, 25)"
        status: pass
      - kind: unit
        ref: "src/ui/hud.test.ts#held, running, in its last seconds, in the grace, and while no ball is in play"
        status: pass
    human_judgment: false
  - id: D4
    description: "The end names what all jackpots paid, or that it is over, and after the first one of a game MISSIONS PAY DOUBLE follows"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/ui/hud.test.ts#both balls lost right after the end: the sum and the double pay go on over the tally into the next ball (UI acceptance 24)"
        status: pass
      - kind: unit
        ref: "src/ui/hud.test.ts#after the end its sum stands for 360 steps, and what follows the first one of a game for 180 more (UI acceptance 24)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Without the rules of the finale every cell says the same on the same steps as before this plan"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/ui/hud.test.ts#without the rules of the finale every cell says the same on the same steps as before them (12 D-31)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Every new text fits the HUD of the real page in eight windows and two fonts, and the panel does not move"
    requirement: "FINAL-01"
    verification:
      - kind: automated_ui
        ref: "node .planning/phases/12-first-light-finale/look/hud-widths.mjs --ref HEAD"
        status: pass
    human_judgment: false

duration: 23min
completed: 2026-12-31
status: complete
---

# Phase 12 Plan 08: What First Light Says Summary

**The page says when First Light is lit and whether a catch starts it, counts its jackpots and seconds, and names what it brought, in a status line of 23 ranks measured on 864 pages**

`finaleRules` stays off by default, so a player of the shipped game sees no change yet.

## Performance

- **Duration:** about 23 min with the reading, counted from the last commit of 12-07
- **Started:** 2026-12-31T01:58:57Z (first change; the reading came before)
- **Completed:** 2026-12-31T02:17:22Z
- **Tasks:** 3
- **Files:** 4 modified

## Accomplishments

- A player who reaches Dawnwarden reads `MISSION DONE n`, `RANK UP DAWNWARDEN` and then `FIRST LIGHT AT SAUCER`. While a catch would do something else, it is `FIRST LIGHT WAITS`.
- `FIRST LIGHT · LAUNCH` stood for more than 7,200 steps of waiting, over two plunges that were too weak, under one `WARNING`.
- The mission line counts `0 JACKPOTS`, `1 JACKPOT`, `13 JACKPOTS` up to 99, and `45s` to `0s` without a jump. The time is muted exactly while the clock stands.
- At the end `FIRST LIGHT 975,000` or `FIRST LIGHT OVER` for 3 s, then `MISSIONS PAY DOUBLE` for 1.5 s after the first one of a game.
- From the catch to the end the status line never says `JACKPOT LIT n` or `SHOOT AN ORBIT`.

## The new texts in the real page

`864 pages measured, 0 problems` (54 states, eight windows, two fonts, commit `e5ae6bd`). Width of each text, and the least room it leaves to the inner edge of its panel:

| Text | Consolas | Courier New |
|---|---|---|
| `FIRST LIGHT 14,100,000` | 235.8 px, 10.7 left | 253.5 px, 11.5 left |
| `FIRST LIGHT AT SAUCER` | 225.1, 21.4 | 242.0, 23.0 |
| `FIRST LIGHT · LAUNCH` | 214.3, 32.1 | 230.4, 34.5 |
| `MISSIONS PAY DOUBLE` | 203.6, 42.9 | 218.9, 46.1 |
| `FIRST LIGHT WAITS` | 182.2, 64.3 | 195.9, 69.1 |
| `ALL JACKPOTS LIT`, `FIRST LIGHT OVER` | 171.5, 75.0 | 184.4, 80.6 |
| `JACKPOT 450,000` | 160.8, 85.7 | 172.8, 92.2 |

The cells of the mission line are among the measured states; their widths were not written down. Control: on `d55cc72`, before this plan, the script finds 104 problems in the smallest window. Two pictures of that window (320x568, Courier New) were looked at: the last 5 s with 99 jackpots, and the launch.

## Task Commits

1. **Task 1: From the promotion to the launch (tracer)** - `876986d` (feat)
2. **Task 2: The mission line while it runs, and what it brought** - `de6df8f` (feat)
3. **Task 3: All new texts in the real page** - `e5ae6bd` (docs)

The plan names one commit per task, so the failing tests are in the same commit as the change. They were run against the old `hud.ts` first:

- **RED, Task 1:** 23 of 280 tests failed. Checked by GSD on "UI acceptance 22: a lit First Light stands for as long as it is lit": `RED_EVIDENCE_OK`, `expected '' to be 'FIRST LIGHT AT SAUCER'`. Assessment: the line is empty, the planned gap.
- **RED, Task 2:** 12 of 296 failed. Checked on "in First Light the line says nothing of a lit or unlit jackpot": `RED_EVIDENCE_OK`, `expected 'JACKPOT LIT 75,000' to be ''`. Assessment: the text that 12-02 built for Double Dawn shows, the planned gap.

GSD's check cannot read Vitest's TAP report when a failed list has several lines. So each record holds a run of the named test alone.

## Controls: one line of `hud.ts` changed by hand

The file was put back and compared each time.

| Changed | Tests that fail |
|---|---|
| The lasting texts of Double Dawn also show in First Light | 2, with the one that reads every step of a First Light |
| `LOCK LIT AT THE SAUCER` does not give way | 2 |
| No limit at 99 | 3 |
| The cells do not notice the change between mission and First Light | 4 |
| `data-frozen` by the phase, as in Double Dawn | 2 |
| Always `AT SAUCER` | 8 |
| The end is read in play only | 3 |

## Decisions Made

- The two in the frontmatter. The other choices are those of the plan and of the contract.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `hud-layout.test.ts` is not in the plan's list**
- **Found during:** Task 1
- **Issue:** Its table `WORST` has every status code, so its types fail without the new ones.
- **Fix:** Five rows with the longest value of each.
- **Files modified:** src/ui/hud-layout.test.ts
- **Verification:** type check, and the widest status is still 23 characters
- **Committed in:** 876986d

### Notes

- **`MISSIONS PAY DOUBLE` never shows in the tally.** The plan says "also on into the tally and the next ball". In the contract `BONUS n` (rank 11) stands above it (rank 15), and the table counts. So it shows on the next ball with what is left of its time.
- All texts and ranks of the chain came with Task 1, because its tests compare every pair. The condition that keeps Double Dawn's texts away came with Task 2, as planned.

---

**Total deviations:** 1 auto-fixed (blocking), 1 place where plan and contract differ
**Impact on plan:** None. No scope creep.

## Issues Encountered

- None in the rules. The two cases that 12-07 names read right: with the ball of a last chance still in the cup the line says `FIRST LIGHT AT SAUCER` after `RANK UP`, and with a ball still owed at the end `FIRST LIGHT OVER`, then `MISSIONS PAY DOUBLE`, over `SHOOT AN ORBIT` in the mission line. Both are tests.

## Verification

- Task 1: `types 0, tests 0`, 370 tests in 3 files. Run again after the commit as the tracer gate: passed.
- Task 2: `types 0, tests 0`, 406 tests in 4 files, `presentation.determinism.test.ts` among them.
- Task 3: `864 pages measured, 0 problems`, run again on the commit.
- Beyond the plan: `game-e2e.test.ts` and `main-boot.test.ts`, 52 tests, pass. ESLint and Prettier pass on `src/ui`.
- With the switch off, a game of 10,427 steps that begins at Dawnwarden gives the same hash over all cells but the score as `hud.ts` of `d55cc72` (77 changes).
- `src/harness`, `index.html`, `package.json` and `package-lock.json` have no change, and `finaleRules` is still off by default.
- **Not run:** the full check, the soak and the build. The orchestrator runs them after this wave. Nobody played First Light in a browser or listened with a screen reader; the page was measured over a fake game.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- `main.ts` needs no change for the texts: `HudMultiball` picks `firstLight` and `getSaucerUse` from the `Multiball` it already gets. No file of 12-09 to 12-11 was touched.
- When 12-12 turns the switch on, the tests here stay valid, because each names `finaleRules`.
- After a tilt in the first First Light of a game `MISSIONS PAY DOUBLE` does not show for the rest of it, as the contract says.
- FINAL-01 stays open.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-31*

## Self-Check: PASSED

The three commits are in the history, the four files and this file exist, and the coverage block has no error (6 of 6 covered by passing tests).
