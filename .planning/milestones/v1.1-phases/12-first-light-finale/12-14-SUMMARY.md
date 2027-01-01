---
phase: 12-first-light-finale
plan: 14
subsystem: ui
tags: [first-light, lamps, color-blindness, frame-time, browser-measurement, look-tools]

requires:
  - phase: 12-first-light-finale (12-09)
    provides: "The four stars, start and end of First Light, LAMP_WAIT_LEVEL"
  - phase: 12-first-light-finale (12-03)
    provides: "shots.mjs and scenes.js of this phase, and the bigger payoff"
  - phase: 12-first-light-finale (12-12)
    provides: "First Light on by default"
  - phase: 12-first-light-finale (12-11)
    provides: "Scripted games that begin at Dawnwarden"
provides:
  - "18 moments of First Light through the real rules in look/scenes.js, judged in LOOK.md for UI acceptance 12 and 13"
  - "Pictures for the play session, with the status line of Double Dawn before and after"
  - "Paired costs of the light and of the payoff at pixel ratio 1 and 2"
  - "Scenes first-light-busiest, first-light-played, first-light-played-plain and together-jackpot-before"
  - "shots.mjs --wait <minutes>, and several scenes for --bench"
affects: [12-15, 12-17, 12-18, play session, frame time]

# chars/4 over the diff, the documents and the parts of the source that were read, and the output of
# the checks. An estimate and not counted file by file, so there is no `basis`.
actuals:
  tokens: 105000
  tasks: 2
  commits: 2
plan_head_before: 60f8177a54c70188bbd8336b15ca6eef1cb06d8f
plan_head_after: 1d89df0d513c1d71e54f50c8359faf992dde23aa

tech-stack:
  added: []
  patterns:
    - "A payoff of an older commit is rebuilt inside the page and proven by equal pixels, so that both can be timed in one browser"
    - "A scene that needs a moment of a game looks for it in the browser, because the same seed gives another game in Node"

key-files:
  created:
    - .planning/phases/12-first-light-finale/look/new-first-light-*.png (8)
    - .planning/phases/12-first-light-finale/look/before-status-line-mission.png
    - .planning/phases/12-first-light-finale/look/after-status-line-mission-jackpot-lit.png
    - .planning/phases/12-first-light-finale/look/after-status-line-mission-jackpot-unlit.png
  modified:
    - .planning/phases/12-first-light-finale/look/scenes.js
    - .planning/phases/12-first-light-finale/look/shots.mjs
    - .planning/phases/12-first-light-finale/look/LOOK.md

key-decisions:
  - "The star that waits stays at 0.4: at 812x375 it does what the contract asks, and it is weak there. Whether a player understands it is left to the play session"
  - "multiball-busiest lights only the 22 lamps of Phase 11, so that it is the scene that was measured then"
  - "No cheaper picture of the light was looked for, because it costs about 1 ms and not 3"

patterns-established:
  - "--wait asks the page for its scenes before it waits, so a wrong name shows at once"

requirements-completed: []

coverage:
  - id: D1
    description: "At 1440x900, 812x375 and 345x700 a star is told from ball, diamond, sun and ray, and 0.4 is told from lit"
    requirement: "FINAL-01"
    verification:
      - kind: automated_ui
        ref: "look/shots.mjs --ref HEAD --scenes first-light-..., judged in look/LOOK.md: 17 rows with a yes, 0 with a no"
        status: pass
    human_judgment: true
    rationale: "One executor looked at stills. The blink and the travelling light were not seen, and whether a player understands a dim star is for the user at the play session"
  - id: D2
    description: "The same by shape in simulated protanopia, deuteranopia and tritanopia at 812x375"
    requirement: "FINAL-01"
    verification:
      - kind: automated_ui
        ref: "look/shots.mjs --vision protanopia,deuteranopia,tritanopia, judged in look/LOOK.md: 5 rows with a yes, 0 with a no"
        status: pass
    human_judgment: true
    rationale: "A simulation in Chrome, looked at by one executor and not by a person with a color deficiency"
  - id: D3
    description: "What the light of D-21 and the bigger payoff cost is known as paired differences"
    requirement: "FINAL-01"
    verification:
      - kind: other
        ref: "look/shots.mjs --pairs, each comparison twice, in look/LOOK.md: What the light of First Light costs"
        status: pass
    human_judgment: false
  - id: D4
    description: "The three scenes of D-38 run, and one command waits for a quiet moment and measures them all"
    requirement: "FINAL-01"
    verification:
      - kind: other
        ref: "look/shots.mjs --bench first-light-busiest,multiball-busiest,first-light-played (exit 0) and --wait 0 on a busy computer (exit 3)"
        status: pass
    human_judgment: false

duration: 40min
completed: 2026-12-31
status: complete
---

# Phase 12 Plan 14: Looks and Costs of First Light Summary

**The stars of First Light are told from ball, diamond, sun and ray at three sizes and with three kinds of color blindness; the lit table costs about 1 ms a frame; and one command waits for a quiet moment to measure the rest**

Nothing in `src` changed.

## Performance

- **Duration:** 40 min with the reading, from the last commit of 12-13 to the last commit of this plan
- **Completed:** 2026-12-31T10:46:07+01:00
- **Tasks:** 2
- **Files:** 11 created, 3 modified, all in the look folder

## Accomplishments

- UI acceptance 12 and 13 hold: 17 and 5 rows in `LOOK.md`, each with its pictures and what was seen, no "no".
- The costs that were guesses are measured as pairs, each twice.
- 12-17 needs one command and a quiet hour.

## What was seen

- **Clear everywhere:** the lit star, also with everything else lit, and with a ball right beside it. It is more yellow than gold.
- **Weak, and still a yes:** the star that waits, at 812x375. It keeps its five points, stands out from the table by 5.0 to 1, and the lit one is three times as bright. But it is a small brown mark between six brighter rays, and easy to miss for somebody who does not look for it. With tritanopia it is dull red beside red rays, the closest case of all.
- **Weak as well:** the two suns at 0.4 at 812x375, hardly more than two spots.
- **Close to mistaken for each other for a moment:** 8 steps after the end the fading stars look like stars that wait. They are gone by step 24.
- **A paid jackpot on the lit table** keeps its ring at 812x375 after 24 steps: 1.4 px and a contrast of 4.3 at a target and 4.2 at the left orbit.

Not seen: anything in motion. Of the pictures with simulated color blindness only those at 812x375 were opened.

## What it costs

| Pair, median of ten differences | Ratio 1 / 2 | Load | Again | Load |
|---|---|---|---|---|
| The light of First Light in a moment of a real game | 0.96 / 1.09 ms | 43 % | 0.87 / 0.97 ms | 59 % |
| The payoff of today against that of `9fde6bc` | 0.16 / 0.17 ms | 32 % | 0.35 / 0.17 ms | 38 % |

Other programs were running, so only these differences count. **No single time was judged, and nothing here says that a frame limit is kept.** The second half of the new ring's life, in which the old payoff was already gone, was not measured.

## `--wait` on a busy computer

```
$ shots.mjs --ref HEAD --wait 0 --bench first-light-busiest,multiball-busiest,first-light-played
no quiet moment in 0 minutes
1 looks of 5 s: lowest load 32.8 %, median 32.8 %
exit 3
```

No quiet moment came, so the way through one was tried in a copy outside of the repo that takes any load for quiet: it waited for six looks, measured `together` and ended with exit 0. A scene name that does not exist ends the run before the waiting, with exit 1.

## Task Commits

1. **Task 1: First Light from the real rules to pictures (tracer)** - `677e2dc` (docs)
2. **Task 2: Costs, and a bench that waits** - `1d89df0` (docs)

## Decisions Made

The three in the frontmatter.

## Deviations from Plan

**1. [Rule 3 - Blocking] The game of `first-light-played` is looked for in the browser**
- **Issue:** Game 9 has a step with 106 particles in Node. The page played another game from the same seed. Chrome 159 and Node 26 give other last digits for `sin`, `cos`, `atan2`, `log`, `exp` and `tan`, checked with 20,000 values each.
- **Fix:** The scene plays the first 20 games in the page and takes the fullest step: game 3, step 3799, 91 particles, both balls within 0.5 m of a bumper. It prints what it found.
- **Committed in:** 1d89df0

**2. [Rule 1 - Bug] The oldest commit could not be drawn since 12-03**
- **Issue:** `scenes.js` imported `RING_JACKPOT` by name, which `823fa0b` does not have. The run without `--scenes` ended after four minutes without a picture.
- **Fix:** The module is imported as a whole. The 823fa0b pictures are drawn again.
- **Committed in:** 677e2dc

**3. `multiball-busiest` had grown**
- At this HEAD it lit all 26 lamps, with stars on top of diamonds. It has the 22 of Phase 11 again.
- **Committed in:** 1d89df0

**4. Small ones**
- `lamps-all` is two scenes now, one with the diamonds and one with the stars. The second is also judged for color blindness, because no scene of the plan has star and diamond together.
- The status lines are the HUD panel out of the page and not the whole page, because the table behind it shows the attract mode.
- The new pictures were packed again without loss, to about half their size.

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug), notes on scenes and pictures
**Impact on plan:** None on the game. No scope creep.

## Issues Encountered

- A seed gives another game in Chrome than in Node. This concerns no gate: recordings and soak run in Node only. But nobody should expect a recorded game to play out the same way in a browser.

## Verification

- Task 1: `acceptance 12: 17 yes, 0 no`, `acceptance 13: 5 yes, 0 no`.
- Task 2: both lines about the cost are found, no scene is missing. `types 0, tests 0`, 771 tests in 15 files.
- 15 older scenes at up to three sizes draw the same 41 pictures as before the change of `realGame()`, byte for byte, and the same measured rings.
- `together-jackpot-before` has the pixels of `together-jackpot` drawn from `9fde6bc`.
- `src`, `package.json`, `package-lock.json` and the recordings: no change since `60f8177`.
- **Not run:** the full check. It is the first step of 12-15.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **12-17:** `node .planning/phases/12-first-light-finale/look/shots.mjs --ref HEAD --wait 60 --bench first-light-busiest,multiball-busiest,first-light-played`. The three scenes take about three minutes after the quiet moment. Whether it stayed quiet has to be read from the three loads of each scene.
- **12-18:** the pictures stand in `LOOK.md` under "Pictures for the play session", those of a paid jackpot in the section of 12-03. The dim star at 812x375 deserves a question.
- FINAL-01 stays open until 12-19. Nothing was pushed.

---
*Phase: 12-first-light-finale*
*Completed: 2026-12-31*

## Self-Check: PASSED

Both commits are in the history, the 11 pictures and this file exist, and the coverage block has no error (4 parts: 2 covered by passing checks, 2 for the user to judge).
