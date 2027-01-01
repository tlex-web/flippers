---
phase: 09-new-targets
plan: 02
subsystem: audio
tags: [web-audio, voice-pool, priorities, recipes, sound]

requires:
  - phase: 05-presentation
    provides: "VoicePool with 16 voices and a cap per kind, AudioEngine.flush and the recipe record"
provides:
  - "VoicePriority (low, middle, high), required on every CueRecipe and VoiceHandle"
  - "VoicePool.admit(kind, cap, now, rendering, priority): steals the least important voice, or returns false"
  - "A bumper-storm test through AudioEngine.flush with the protected kind as a parameter"
affects: [09-05 spinner, 09-09 drop bank, 09-15 new sounds, 09-16 scoop]

# chars/4 over the diff of the two task commits
actuals:
  tokens: 8177
  tasks: 2
  commits: 2
plan_head_before: 4e5616131046bebb1aa7ece10f1a8a2747c7bd6a
plan_head_after: 7b8a11efb18bbdbf0cb7b0eb4877274a70e499c9

tech-stack:
  added: []
  patterns:
    - "A new cue kind gives its rank in its RECIPES row; without one it does not compile"

key-files:
  created: []
  modified:
    - src/audio/voice-pool.ts
    - src/audio/recipes.ts
    - src/audio/audio-engine.ts
    - src/audio/voice-pool.test.ts
    - src/audio/recipes.test.ts
    - src/audio/audio-engine.test.ts

key-decisions:
  - "A full voice pool steals the lowest rank, then the earliest start, then the first admitted; a sound of the same rank as the lowest one still replaces it (D-25)"
  - "A sound that ranks below every sounding voice of a full pool is refused before any audio node exists (D-25)"
  - "VoicePool.add() never refuses: its voice exists already, so the least important one goes"

patterns-established:
  - "Rank lists are tested by name, so a changed rank is a visible change"

# The plan's requirements (TARG-02, SPIN-01) stay open until the last plan of the phase.
requirements-completed: []

coverage:
  - id: D1
    description: "A full pool steals the least important voice first, and among equals the oldest"
    verification:
      - kind: unit
        ref: "src/audio/voice-pool.test.ts#VoicePool ranks (phase 9, D-25)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Tilt, drain, game-over, high-score and skill-shot sounds play to their last source through a bumper storm"
    verification:
      - kind: integration
        ref: "src/audio/audio-engine.test.ts#a high sound survives a bumper storm (phase 9, D-25, UI-SPEC acceptance 19)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A refused sound creates no audio node and leaves the sounding voices alone"
    verification:
      - kind: unit
        ref: "src/audio/audio-engine.test.ts#a refused sound creates no node (phase 9, D-25)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Each of the 18 cue kinds has a rank, and a kind without one does not compile"
    verification:
      - kind: unit
        ref: "src/audio/recipes.test.ts#every cue kind has a rank for a full voice pool (phase 9, D-25)"
        status: pass
      - kind: other
        ref: "npx tsc --noEmit with one priority line removed: error TS2322"
        status: pass
    human_judgment: false

duration: 9min
completed: 2026-12-24
status: complete
---

# Phase 9 Plan 02: Priorities in the Voice Pool Summary

**The 16-voice pool now ranks its voices low, middle or high: bumpers and slings go first, the five important sounds play to their end, and a sound that ranks below everything sounding is refused before a node exists.**

## Performance

- **Duration:** 9 min
- **Started:** 2026-12-24T03:59:34Z
- **Completed:** 2026-12-24T04:07:40Z
- **Tasks:** 2
- **Files:** 6 (none new)

## Accomplishments

- `VoicePool.admit()` takes a rank and returns a boolean. `AudioEngine.play()` asks it before it creates the first node.
- Ranks of the 18 kinds. High: `tilt`, `drain`, `gameOver`, `highScore`, `skillShot`. Low: `bumper`, `slingshot`. The other 11 are middle.
- The burst test runs through `AudioEngine.flush` for each of the five high kinds.

## Task Commits

1. **Task 1: tracer, a rank from the recipe to the node that is not created** - `65f3cac` (feat)
2. **Task 2: complete ranks and the bumper storm** - `7b8a11e` (test)

## Verification Results

| Check | Result |
|---|---|
| `npx vitest run src/audio` before the plan | exit 0, 211 tests |
| Task 1: `npx vitest run src/audio --reporter=default` | exit 0, 218 tests. Run again after the commit (tracer gate): 218 passed |
| Task 1: `npx tsc --noEmit` | exit 0, no error line |
| Task 2: `npx vitest run src/audio` | 224 passed |
| `npm run check` on 7b8a11e | exit 0 in 103 s: typecheck, lint, format, soak and test all exit 0 |
| `git diff --stat 4e56161 HEAD -- src/harness package.json package-lock.json` | empty |

**Red before the change.** Seven new cases failed, among them the drain case ("a full pool steals its oldest bumper or sling, not the drain that started first") and both refusal cases (pool and engine). Five of the seven failed only because `admit` returned nothing, so control C2 below is the better proof of the choice itself.

**Failing controls.** Each edit was tried and taken back:

| Edit | Result |
|---|---|
| C1: no `priority` in the `bumper` row | `tsc`: error TS2322, "Property 'priority' is missing" |
| C2: ranks ignored when choosing the voice (the old rule) | 10 tests fail, with the drain case and all five storm cases |
| C3: `play` ignores the refusal | 7 tests fail, with the no-node case and all five storm cases |
| C4: `bumper` set to high (the plan's control) | 11 tests fail, with all five storm cases |
| C5: `skillShot` set to middle | 3 tests fail, with its storm case |

In C4 the storm cases fail on "the first voice to go is a bumper". The protected sound itself still survives there, because bumpers can never hold more than 4 places. C2 and C5 are the controls that cut the protected sound off.

**What the storm does** (temporary print, taken back). 32 voices ask for 16 places. The 16 that go are, in order: 4 bumpers, 2 slings, then 10 of the oldest middle sounds. Then bumpers and slings arrive at 120 a second:

| Protected | Started | Refused |
|---|---|---|
| skillShot | 54 | 6 |
| highScore | 61 | 6 |
| gameOver | 73 | 6 |
| tilt | 77 | 6 |
| drain | 83 | 6 |

The 6 refused cues are the first three frames (50 ms), until the first middle sounds have ended.

**No allocation in the choice.** `leastImportant()` is an index loop over the active list with three local numbers (read, not profiled).

## Decisions Made

- `add()` cannot refuse, because its voice is already built. It steals the least important voice even when the new one ranks lower. The engine never gets there: it always calls `admit()` first.
- The storm goes on after its 60 cues until the protected sound has ended, because tilt, drain and game over last longer than half a second.

## Deviations from Plan

**1. An existing expectation changed.** `audio-engine.test.ts`, "cues stop being built after the window", expected all 20 cues of a frame to start.
- **Reason:** its audio clock is frozen, so no voice ever ends and the pool fills with 16 middle and high voices. D-25 then refuses the bumpers and the sling.
- **Change:** the test now states the exact number: 18 of 20 in the first frame, 16 of 20 after it. Its limits on voices and nodes are as before and pass.
- **Commit:** `65f3cac`

**2. A second stale title.** `recipes.test.ts` also said "13" signatures while it compares all kinds. Corrected with the one the plan names. **Commit:** `7b8a11e`

**3. More protected kinds than asked.** The plan asks for `skillShot`; the storm test runs all five high kinds, because the plan's second truth names all five.

**Commits on `master`.** The executor's own guard counts `master` as protected. The brief for this phase puts the work on `master`, and the project has `branching_strategy: none`, so the commits went there. No setting was changed and nothing was pushed.

## Issues Encountered

None.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- A new cue needs `priority` in its `RECIPES` row, and its name in the `HIGH` or `LOW` list of `recipes.test.ts` if it is not middle. Per 09-UI-SPEC.md, `bankClear` is high and `spin` is low.
- 09-15 adds `"bankClear"` to the list of the storm test in `audio-engine.test.ts`.
- A high sound is only ever cut by its own kind as long as the caps of all high kinds together stay below 16. They are 5 today and 6 with `bankClear`.
- Nobody has listened to the change. The tests cover which voices play, not how the mix sounds.

## Self-Check: PASSED

- Found: all six files under `src/audio`
- Found in history: `65f3cac`, `7b8a11e`
