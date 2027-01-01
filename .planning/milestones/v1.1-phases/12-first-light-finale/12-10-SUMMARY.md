---
phase: 12-first-light-finale
plan: 10
subsystem: audio
tags: [web-audio, synthesis, first-light, jackpot, cue-pipeline, voice-pool]

requires:
  - phase: 12-first-light-finale (12-06)
    provides: "Multiball.firstLight (FirstLightView) with counters of catch, start, end and jackpots, and the seconds left"
  - phase: 12-first-light-finale (12-03)
    provides: "getJackpotShot(back) and one onJackpot(id) for each paid shot"
  - phase: 12-first-light-finale (12-07)
    provides: "finaleRules and onStep of playMissionGame(), promoteToTop()"
provides:
  - "Cues firstLight and firstLightEnd with their recipes: 43 kinds, high voices 14 of 16"
  - "SHOT_SEMITONES in the observer: 0 for the saucer, 2 for a target, 4 and 5 for the left and right orbit"
  - "missionTick in the last five seconds of First Light"
  - "ObserverFirstLight, what the observer reads from First Light"
  - "finaleGame() in cue-pipeline.test.ts: First Light on the real table with effects, lamps and audio graph"
affects: [12-12, 12-13, 12-18, 12-19, play session]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 140000
  tasks: 3
  commits: 3
plan_head_before: f6b03187b2adb940f5b952265b56fa60af82630f
plan_head_after: affdffd3a242e96ba597daf63f5e42283cca1e4e

tech-stack:
  added: []
  patterns:
    - "Sounds that nobody can listen to are rendered by the real engine in an OfflineAudioContext of headless Chrome and measured there"
    - "Cues that must not change are pinned by a hash of every cue, flash and light of a whole game, taken before the change"

key-files:
  created: []
  modified:
    - src/app/cue-queue.ts
    - src/app/cue-queue.test.ts
    - src/audio/recipes.ts
    - src/audio/recipes.test.ts
    - src/sandbox/presentation-observer.ts
    - src/sandbox/presentation-observer.test.ts
    - src/sandbox/cue-pipeline.test.ts

key-decisions:
  - "Whether a jackpot is one of First Light is told by First Light's own jackpot counter, not by whether it runs at the end of the step"
  - "Both clocks share one rule for the tick, each with its own second of the step before"

patterns-established:
  - "finaleGame(before) plays something before the promotion, for tests of what a mission or a Double Dawn leaves behind"

requirements-completed: []

coverage:
  - id: D1
    description: "Start and end of First Light each have a sound of their own, and with a full voice pool every node of it plays to its end"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#start and end of First Light, to their last sample (12-10, FINAL-01, 12 D-24)"
        status: pass
      - kind: unit
        ref: "src/audio/recipes.test.ts#the two sounds of First Light (12-10, 12 D-24, 12-UI-SPEC \"Sound Contract\")"
        status: pass
    human_judgment: false
  - id: D2
    description: "43 kinds, no two alike, high voices 14 of 16, and the first 41 recipes have not changed"
    requirement: "FINAL-01"
    verification:
      - kind: unit
        ref: "src/audio/recipes.test.ts#12-UI-SPEC acceptance 26: 43 kinds and 43 recipes, no two alike, and the high ones take 14 of 16 voices"
        status: pass
      - kind: unit
        ref: "src/audio/recipes.test.ts#the 41 recipes of before First Light have not changed by a number (12-10, 12 D-24)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Each main shot has its own pitch and pays off at its own place; several on one step are one sound at the highest pitch and a ring for each; Double Dawn climbs as before"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#the jackpots of First Light, each at its shot (12-10, FINAL-01, 12 D-24, D-29)"
        status: pass
      - kind: unit
        ref: "src/sandbox/presentation-observer.test.ts#one, two and all six on one step are one jackpot at the highest of their pitches, and a light for each"
        status: pass
    human_judgment: false
  - id: D4
    description: "Five ticks in the last seconds, none at 0, in the grace or while the clock stands, and silence where nothing was lost"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#the last seconds, the end, and what is silent in First Light (12-10, FINAL-01, 12 D-04, D-13, D-15)"
        status: pass
    human_judgment: false
  - id: D5
    description: "With the switch off, and below Dawnwarden with it on, every cue comes on the same step as before"
    requirement: "FINAL-01"
    verification:
      - kind: integration
        ref: "src/sandbox/cue-pipeline.test.ts#a game without First Light sounds as before (11-15, D-33; 12-10, 12 D-31)"
        status: pass
    human_judgment: false
  - id: D6
    description: "The two sounds fit the light and the moment, and a pitch for each shot is heard as such"
    requirement: "FINAL-01"
    verification: []
    human_judgment: true
    rationale: "Nobody has listened to them. Peak, length and pitches are measured in the samples, but how they sound is for the user to say at the play session"

duration: 36min
completed: 2026-12-31
status: complete
---

# Phase 12 Plan 10: What First Light Sounds Like Summary

**First Light begins with a hum, four notes that stay and a chord when the rays light, gives each main shot a pitch of its own, ticks through its last five seconds and ends with four sinking bells**

**Nobody has listened to it.** I cannot hear sounds. What is below was measured in the samples or tested on the audio graph.

`finaleRules` stays off by default, so a player of the shipped game hears no change yet.

## Performance

- **Duration:** about 36 min with the reading
- **Started:** 2026-12-31T03:08:37Z (first change; the reading came before)
- **Completed:** 2026-12-31T03:41:39Z (last commit of code)
- **Tasks:** 3
- **Files:** 7 modified

## Accomplishments

- The catch plays `saucerCatch` and `ballLocked`. `firstLight` comes on the step on which the second ball leaves the chute. No `doubleDawn` sounds from there to 1,000 steps after the end.
- A jackpot is 0 semitones up at the saucer, 2 at a target, 4 at the left orbit and 5 at the right one. Target and right orbit on one step are one sound at 5 and two rings at two places.
- Both new sounds play to their end with bumpers on every step and all 16 voices in use. Only a new jackpot cuts a jackpot off.
- Ticks come 4,800, 4,920, 5,040, 5,160 and 5,280 steps after the start, and the end at 5,640. When both balls drain with 3 s left, the ticks wait with the clock.
- 18 whole games of the scripted players from Dawnwarden, beyond the plan: 18 First Lights with 214 jackpots, and on two steps two at once. Every start, end, jackpot and tick had its one cue, and no sound of a loss, a promotion or a Double Dawn came while it was on.

## Measured in the samples

Rendered by the game's own `AudioEngine` in headless Chrome at 48 kHz. "Alone" is the highest sample before the master level and the compressor, "heard" the one behind both.

| Sound | Alone | Contract | Heard | Falls below -60 dB at | Recipe ends |
|---|---|---|---|---|---|
| `firstLight` | 0.53 | 0.49 | 0.57 | 1.94 s | 2.03 s |
| `firstLightEnd` | 0.40 | 0.39 | 0.45 | 1.33 s | 1.48 s |
| `jackpot` | 0.50 | 0.50 | 0.53 | 0.98 s | 1.09 s |
| `doubleDawn` | 0.37 | 0.40 | 0.41 | 1.65 s | 1.70 s |

- **At 44.1 kHz the chord of `firstLight` is louder:** 0.86 alone, 0.68 heard. Its three sawtooths then meet in phase, and no click is in it. A bumper is heard at 0.66 there and the drain at 0.74, so it stays within what the game already does. The recipe has the numbers of the contract; the way the contract measured is not known.
- **The four notes come on in turn and stay:** 392, 523, 659 and 784 Hz each stand at -20 to -24 dB from their own start until the chord, and are at least 20 dB weaker before it. The bell of 2093 Hz comes with the chord alone.
- **The bells of the end:** 1568, 1319, 1047 and 784 Hz, each the strongest in its own window.
- **The ringing note of a jackpot:** 1047 Hz at the saucer, 1175.5 at a target, 1319 at the left orbit, 1397.5 at the right one, at 0.48 to 0.50 alone.
- **Together:** ten bumpers a second are heard at 0.70, and with start, three jackpots and the end over them at 0.76. Full scale is 1.
- **Voices:** one each. Over noise that fills the pool, 16 sounded and none of the two was touched.

## What to listen for at the play session

1. Do the four notes of the start go with the lamps, and does the chord land on the rays?
2. Is the chord too loud beside the rest, above all on a device with 44.1 kHz?
3. Is a pitch for each shot heard as such, or only as "different"?
4. Does it sound wrong when a jackpot cuts off the one before?
5. Does the end sound like lights going out, and not like a loss?
6. Is the catch clear enough? It sounds like that of a locked ball.

## Task Commits

1. **Task 1: The start, from the step the ball leaves the chute to the last sample (tracer)** - `0dc0c3e` (feat)
2. **Task 2: Each shot has its pitch and its payoff** - `887431f` (feat)
3. **Task 3: The last seconds, the end, and everything that stays silent** - `affdffd` (feat)

The plan names one commit per task, so the failing tests are in the same commit as the change. They were run before it, and GSD's check said `RED_EVIDENCE_OK` for each named one:

- **Task 1:** 9 of 504 tests failed. Named: the tracer, `expected 'saucerCatch' to be 'saucerCatch ballLocked'`. Assessment: a catch for First Light is no lock, so nothing said that the ball is held. The planned gap.
- **Task 2:** 7 of 174 failed, two of them (the one after a Double Dawn, the cut) through mistakes of the test itself. Named: `expected '0 721' to be '0.4 721'`. Assessment: every shot had the pitch of the saucer, the planned gap.
- **Task 3:** 7 failed. Named: `expected '' to be 'firstLightEnd'`. Assessment: the end was silent, the planned gap.

**Taken on f6b0318, before the first change:** the first 41 recipes as text have 23,508 characters and the hash `c697129c`. A random game with Double Dawn (seed 138) has 14,334 steps, 1,785 lines and `845f0196`; what the observer tells of a game of the aiming player (seed 27) has 19,177 steps, 236 lines and `e138cb97`. All three are the same now, the games with the switch off and on.

## Controls: one rule of the observer changed by hand

The file was put back and compared each time.

| Changed | Tests that fail |
|---|---|
| Only the latest shot of a step has a say | 1 |
| The last shot looked at wins, not the highest | 2 |
| After First Light every jackpot goes by its shot | 2 |
| A tick at 0 as well | 12 |
| First Light's second is compared with that of the mission | 3 |
| The end sounds when the shown time is 0 | 9 |

## Decisions Made

- The two in the frontmatter. The other choices are those of the plan and of the contract.

## Deviations from Plan

**1. The tick is one shared rule and not a copy**
- **Issue:** The plan says to copy the four lines of the missions. The same condition would then stand twice.
- **Fix:** `observeSecond(seconds, before)` serves both clocks. Each has its own memory, as planned.
- **Committed in:** affdffd

**2. The last drop to 5 ms**
- **Issue:** A cut jackpot is silent 5 ms after the new one begins, and the new one begins 5 ms after its step. The first form of the test counted from the step.
- **Fix:** The test counts from the start of the new sound. The voice pool did not change.
- **Committed in:** 887431f

**3. Small ones**
- The helper of the closed set in `cue-pipeline.test.ts` takes the rules as an argument and also writes down the light of each jackpot. The three older games have the same hashes as before.
- The noise and the check for cut voices moved to the top level of that file, so that all three sounds use them.

---

**Total deviations:** 1 in the form of the code, notes on tests
**Impact on plan:** None on what a player hears. No scope creep.

## Issues Encountered

- Sounds of a mission's clock are rare: of 280 random games none had a `missionTick`. So the comparison with the time before this plan has a second game, one of the aiming player.

## Verification

- Task 1: `types 0, tests 0`, 506 tests in 11 files. Run again after the commit as the tracer gate: the same.
- Task 2: `types 0, tests 0`, 174 tests in 2 files.
- Task 3: `types 0, tests 0`, 1,666 tests in 28 files.
- Beyond the plan, on `affdffd`: `src/ui`, `src/app`, `src/audio`, `src/render` and all of `src/sandbox`, 1,864 tests in 39 files, pass, and the types. ESLint and Prettier pass on the changed folders.
- `src/sandbox/main.ts` is unchanged. That the browser wires it all is checked by 12-18 on the real page.
- `src/harness`, `index.html`, `package.json` and `package-lock.json` have no change, no audio file was added, and `finaleRules` is still off by default.
- **Not run:** the full check, the soak and the build. The orchestrator runs them after this wave. The 18 games and the measuring of the samples came from temporary files that are not in the repo.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- When 12-12 turns the switch on, these tests stay valid: each test of the finale names `finaleRules`, and the two pinned games end below Dawnwarden.
- A new main shot needs a row in `SHOT_SEMITONES`. A test compares its shots with the table and fails without it.
- FINAL-01 stays open.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-31*

## Self-Check: PASSED

The three commits are in the history, the seven files and this file exist, and the coverage block has no error (5 of 6 covered by passing tests, 1 left to the user).
