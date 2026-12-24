---
phase: 09-new-targets
plan: 15
subsystem: ui
tags: [drop-bank, sweep, web-audio, hud, particles, ball-search, look]

requires:
  - phase: 09-new-targets (09-02)
    provides: "Ranks in the voice pool and the bumper-storm test"
  - phase: 09-new-targets (09-09)
    provides: "Counters and ages of clear, sweep and raise in TableTargets"
  - phase: 09-new-targets (09-10)
    provides: "HudTargets, and awards with their own FxSink call and particle kind"
  - phase: 09-new-targets (09-12)
    provides: "getGiveUpCount(), getLastGiveUpX(), getLastGiveUpY()"
  - phase: 09-new-targets (09-14)
    provides: "Look, clack and movement of the targets, bank scenes for the look tool"
provides:
  - "Cue kinds sweep, bankClear (high), bankReset and ballLost: 25 kinds"
  - "ObserverTargets, the optional last argument of PresentationObserver"
  - "ObserverFx.onBankClear() and ObserverFx.onGiveUp(x, y)"
  - "Particle kinds GLINT_TARGET 14, MOTE_TARGET 15 and RING_BALL 16; emitRing() takes the kind first"
  - "Status codes bankCleared and sweep; HudTargets has four getters"
  - "Look questions 1 to 3 answered; scenes bank-middle-down, bank-middle-down-gray, bank-clear, ball-lost"
affects: [09-16 saucer, 09-18 saucer sounds, 09-19 saucer look, 09-20 look answers, 09-21 play session 1, 09-24 review ledger, 09-25 last play session]

# chars/4 over the text diff of the two commits; the 8 PNG files are not counted
actuals:
  tokens: 23407
  tasks: 2
  commits: 2
plan_head_before: 152e5acdaebc322f77f4378850606fc55039286a
plan_head_after: dd00ce449e7fddf9ce84017133f5095f9e8edb3a

tech-stack:
  added: []
  patterns:
    - "Awards of a part that has counters are found by the observer; one drop gives at most one award sound"
    - "Every pair of status messages is tested from one ranked list (RANKS in hud.test.ts)"
    - "A scene with gray: true is drawn in grayscale"

key-files:
  created:
    - .planning/phases/09-new-targets/look/after-bank-up-1440x900.png
    - .planning/phases/09-new-targets/look/after-bank-middle-down-1440x900.png
    - .planning/phases/09-new-targets/look/after-bank-middle-down-gray-1440x900.png
  modified:
    - src/app/cue-queue.ts
    - src/audio/recipes.ts
    - src/render/particles.ts
    - src/render/effects.ts
    - src/render/table-renderer.ts
    - src/ui/hud.ts
    - src/sandbox/presentation-observer.ts
    - src/sandbox/main.ts
    - .planning/phases/09-new-targets/look/scenes.js
    - .planning/phases/09-new-targets/look/LOOK.md

key-decisions:
  - "A sweep is heard when its count or its value rises, and never on a step on which the bank was cleared"
  - "The fanfare's notes are 3 dB down, because a square wave overshoots in the low-pass; the sound then peaks at the level the contract names"
  - "The three motes in front of a slot start 0.07 m apart: in one place they add up to a yellow spot"

patterns-established:
  - "RANKS in hud.test.ts: a new status message is one more row there"

# The plan's requirements (TARG-02, COMBO-02) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "The drop that clears the bank plays one target and one bankClear and never a sweep; an earlier drop of the same shot plays its sweep (acceptance 21, first half)"
    verification:
      - kind: unit
        ref: "src/sandbox/presentation-observer.test.ts#PresentationObserver: the drop bank (09-15, TARG-02, COMBO-02)"
        status: pass
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#a bank that is swept, cleared and raised, with its sounds, glints and texts attached"
        status: pass
    human_judgment: false
  - id: D2
    description: "The fanfare plays to its last source through a full pool and a bumper storm (acceptance 19)"
    verification:
      - kind: integration
        ref: "src/audio/audio-engine.test.ts#bankClear plays to its last source while every kind and a bumper storm want its place"
        status: pass
    human_judgment: true
    rationale: "Nobody has listened to the four sounds; their numbers are starting points to tune by ear"
  - id: D3
    description: "BANK CLEARED 12,000, SWEEP 5,000 and ORBIT 5,000 show for 180 steps each, in this rank, tested for all 55 pairs of messages (acceptance 22)"
    verification:
      - kind: unit
        ref: "src/ui/hud.test.ts#HudView BANK CLEARED and SWEEP rows (09-15, D-24, 09-UI-SPEC status line ranks 6 and 7)"
        status: pass
      - kind: automated_ui
        ref: "the page in headless Chrome: SWEEP 5,000, then BANK CLEARED 12,000 for 1.5 s"
        status: pass
    human_judgment: false
  - id: D4
    description: "A ball given up plays one ballLost, no drain, no flash and no shake, and leaves one ring where it was (acceptance 21, second half)"
    verification:
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#a tilted ball that ball search gives up, with its own sound and ring attached"
        status: pass
    human_judgment: false
  - id: D5
    description: "The guide reads as cabinet, and up and down can be told apart in color and in grayscale (acceptance 1 to 3)"
    verification:
      - kind: automated_ui
        ref: ".planning/phases/09-new-targets/look/LOOK.md, questions 1 to 3"
        status: pass
    human_judgment: true
    rationale: "Answered by the executor from the pictures; the user judges the look at the play sessions"
  - id: D6
    description: "The presentation changes nothing in the game, with a cleared bank and with a ball given up"
    verification:
      - kind: integration
        ref: "src/sandbox/presentation.determinism.test.ts#changes nothing in the game"
        status: pass
    human_judgment: false

duration: 25min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 15: Sounds and Messages of the Bank, and a Cue for a Lost Ball Summary

**Clearing the bank is a four-note fanfare that bumpers cannot cut off, a glint in front of each slot and BANK CLEARED 12,000. A sweep and the reset have their own sounds. A ball that ball search gives up leaves a quiet falling tone and a gray ring instead of nothing.**

Nobody has listened to the four sounds, and the user has not judged the look.

## Performance

- **Duration:** 25 min
- **Started:** 2026-12-24T10:23Z
- **Completed:** 2026-12-24T10:48Z
- **Tasks:** 2
- **Files:** 19, and 8 pictures

## Task Commits

1. **Task 1: tracer, clear, sweep and reset** - `c6f3eca` (feat)
2. **Task 2: the lost ball's cue, and the pictures of the bank** - `dd00ce4` (feat)

## Review row settled (D-33, for the ledger of 09-24)

06.2 WR-01 is closed: 09-12 took the drain away from a ball given up, and `dd00ce4` gives it a cue and a ring.

## Verification Results

| Check | Result |
|---|---|
| Task 1, new tests before the change | 27 failed, and `hud-layout.test.ts` did not load |
| Task 1 verify command, run again after the commit (tracer gate) | exit 0, 986 tests in 26 files, both times |
| Task 2, new tests before the change | 10 failed, and `recipes.test.ts` did not load |
| Task 2, the same tests after it | exit 0, 997 tests |
| `npm run check` on the tree of dd00ce4 | exit 0: typecheck, lint, format, soak (103 s) and test (68 s) all exit 0 |
| `npm run check -- --only build,dev-server` | exit 0 for both |
| Pictures and the word "grayscale" in LOOK.md (Task 2 verify) | exit 0 |
| `git status` of src/harness, src/game, src/physics, src/table, package.json, package-lock.json | unchanged |
| The 11 `before` pictures drawn again from 3d5e29a | byte for byte the same |

**The real page** (headless Chrome, 1440 x 900; the served copy of `main.ts` handed out its world, so that balls could be thrown at the targets). Three hits 280 to 300 ms apart gave, in this order: clack, clack with the two sweep notes and SWEEP 5,000, clack with the four fanfare notes and BANK CLEARED 12,000 for 1.5 s, and the reset 0.75 s after the clear. The score was 26,500. A forced give-up played one 330 Hz sine, with a drain count of 0. No error on the page.

**Levels** (computed from the recipes, not heard):

| Sound | Peak | Loudest 50 ms (rms) |
|---|---|---|
| sweep | 0.45 | 0.30 |
| bankClear | 0.52 | 0.39 |
| bankReset | 0.39 | 0.24 |
| ballLost | 0.20 | 0.14 |
| for comparison: highScore | 0.44 | 0.21 |
| orbit | 0.59 | 0.28 |
| drain | 1.15 | 0.36 |

The fanfare has about the loudness of the drain and is almost twice as strong as the high-score fanfare, because a square wave is full. That is the first thing to check by ear.

**Pictures**, looked at in full and enlarged: questions 1, 2 and 3 are answered with yes. In grayscale a front has a gray value of 144, a side 72 and the hole 3 (137, 72 and 3 at 345 x 375). The ring of a lost ball is a thin blue-gray circle, and the glints of a cleared bank stay clear of the orbit arrow.

### Failing controls

Each change was made for real and taken back.

| Change | Tests that fail |
|---|---|
| A sweep sounds beside the fanfare / is found by its count only | 3 / 1 |
| Counters not remembered at construction | 1 |
| Clear without its glints / with a shake | 1 / 1 |
| `bankClear` middle / low | 3 / 4 |
| SWEEP above BANK CLEARED / ORBIT above SWEEP / BANK CLEARED above SKILL SHOT | 5 / 1 / 2 |
| Texts one step longer / outside play | 6 / 2 |
| Motes stand still / start in one place / star in the orbit's color | 1 / 1 / 1 |
| Give-up heard as a drain / with the drain's flash / with a shake | 2 / 2 / 2 |
| Give-up repeated on every step | 2 |
| Its ring in the bumper's kind / not drawn / at a place that is no number | 2 / 1 / 1 |
| Bumper rings in another color | 2 |
| `ballLost` as loud as an orbit | 1 |

## Decisions Made

- **A sweep is heard when its count or its value rises.** The count stays the same when a sweep grows to three. With three targets that growth always clears the bank, so today only the fanfare is heard then.
- **The notes of the fanfare are 3 dB down.** A square wave overshoots in the low-pass by about 3 dB (computed). The contract's peaks of 0.50 and 0.45 are now what comes out.
- **The motes of a slot start 0.07 m apart.** The contract gives only x 0.12. In one place, three orange motes under "lighter" were a yellow spot 0.1 s after the clear, seen in the picture. Now they are orange by then.

## Deviations from Plan

**1. `emitRing()` takes the kind as its first argument**, like the other emitters. Its test calls changed with it. **Commit:** `dd00ce4`

**2. The scene `bank-one-down` of 09-14 is now `bank-middle-down`**, the name the plan asks for. It showed the same thing. **Commit:** `dd00ce4`

**3. More pictures and scenes than asked.** `bank-up` and `bank-middle-down` also exist at 345 x 700. `bank-clear` and `ball-lost` can be drawn, but their pictures are not in the folder.

**4. `hud-layout.test.ts` is not in the plan's file list.** It needs the worst text of every status code. **Commit:** `c6f3eca`

**5. No separate failing-test commits.** The plan gives one commit per task. The tests of both tasks were written and run first, and they failed.

**Commits on `master`**, as the brief for this phase says. No setting was changed and nothing was pushed.

## Issues Encountered

None.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- **New cues:** `CUE_KINDS` and its test say 25. The caps of all high kinds together are 6 and must stay below 16, which `recipes.test.ts` now checks.
- **Saucer (09-18, 09-19):** its ring in `SAUCER_LIT` is one more kind for `emitRing(kind, ...)` and one more `drawRings` call. `saucerWarn` has a peak of 0.25, so `ballLost` stays the quietest cue, which a test asks for.
- **The give-up order:** `ballLost` comes on the step the ball is taken away, before the bonus of that turn.
- **Play sessions:** listen to the fanfare against the bumpers first, then to the reset, which is also heard when a new ball or the end of the game raises fallen targets.

## Self-Check: PASSED

- Found: the pictures `after-bank-up`, `after-bank-middle-down` and `after-bank-middle-down-gray`, `bankClear` in `presentation-observer.ts`, `BANK CLEARED` in `hud.ts`, `getGiveUpCount` in `presentation-observer.ts`
- Found in history: `c6f3eca`, `dd00ce4`
