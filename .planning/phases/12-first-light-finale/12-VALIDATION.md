---
phase: "12"
slug: "first-light-finale"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-30"
---

# Phase 12 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `12-RESEARCH.md`, "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.12, node environment, jsdom for the page checks |
| **Config file** | `vitest.config.ts` (unit), `vitest.gate.config.ts` (gates), `vitest.record.config.ts` (recorder, never run before the user's approval) |
| **Quick run command** | `npx vitest run src/harness/replay-v11.test.ts src/harness/replay-targets.test.ts src/harness/replay-missions.test.ts src/harness/replay-multiball.test.ts src/harness/approved-table.test.ts src/harness/compose-game.test.ts src/game --reporter=default` |
| **Presentation run** | `npx vitest run src/ui src/app src/audio src/render src/sandbox/presentation-observer.test.ts src/sandbox/cue-pipeline.test.ts --reporter=default` |
| **Types** | `npx tsc --noEmit` |
| **Full suite command** | `npm run check` (per wave), `npm run check -- --build --sizes` (phase gate) |
| **Estimated runtime** | Not timed for Phase 12: the computer was at 55 to 80% load during research. Phase 11 measured 19 s (quick), 23 s (presentation), 22 s (types) before its code, and 373 s for the whole unit suite |

---

## Sampling Rate

- **After every task commit:** the quick run, types, and the test file of the part being built. Presentation tasks run the presentation run instead of `src/game`, but always the four replay tests. These runs do not depend on each other and can run side by side
- **After every plan wave:** `npm run check`
- **Before `/gsd-verify-work`:** `npm run check -- --build --sizes` green and all failing controls failing
- **Every wave:** `git status --porcelain -- src/harness/recordings` empty until the recording at the end
- **Max feedback latency:** 60 seconds per task

---

## Per-Task Verification Map

Rows by behavior. A task is written as plan and number, so `12-06-2` is task 2 of 12-06-PLAN.md. Its `<verify>` has the exact command; "quick run" and "presentation run" are the commands above. `T-12-SC` (no package is installed) stands in every plan.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 12-01-1, 12-09-3 | 01, 09 | 1, 6 | D-26: no lamp comes on four times in a second, all 22 lamps and then all 26; control without the limit fails | T-12-01, T-12-19 | At most three flashes in a second | property, integration | `npx vitest run src/render/lamps.test.ts` | ✅ extend | ✅ green |
| 12-01-2 | 01 | 1 | D-27: the lap ends with a tilt that ends the turn on its own step | — | N/A | integration | `npx vitest run src/render/lamps.test.ts src/sandbox/cue-pipeline.test.ts` | ✅ extend | ✅ green |
| 12-02-1, 12-08-1, 12-08-2 | 02, 08 | 1, 6 | D-28, D-20, D-22, D-23: ranks of all messages, 23 characters at most, lasting texts below every event | T-12-03, T-12-17, T-12-18 | `textContent` only | unit | `npx vitest run src/ui/hud.test.ts` | ✅ extend | ✅ green (note 2) |
| 12-03-1, 12-03-2, 12-10-2 | 03, 10 | 1, 6 | D-29: the payoff is at the shot that paid, for each main shot and for two on one step | T-12-05, T-12-06 | N/A | unit | `npx vitest run src/sandbox/presentation-observer.test.ts src/render/particles.test.ts` | ✅ extend | ✅ green |
| 12-05-3, 12-06-3 | 05, 06 | 3, 4 | FINAL-01: lit on the step of the promotion, through drain and tilt, gone in a new game (D-01, D-19); earned again after four missions (D-05) | T-12-11 | N/A | unit | `npx vitest run src/game/first-light.test.ts` | ✅ | ✅ green |
| 12-05-1 | 05 | 3 | FINAL-01: what a catch does, all 32 cases, with lock, last chance and First Light lit at once (D-02) | T-12-09 | Never a third ball | unit | `npx vitest run src/game/missions.test.ts` | ✅ change | ✅ green |
| 12-06-1, 12-06-2 | 06 | 4 | FINAL-01: hold, hand launch, start, eject; the running mission ends silently (D-03, D-04) | T-12-13 | N/A | composed game | `npx vitest run src/game/multiball.table.test.ts -t "First Light"` | ✅ extend | ✅ green |
| 12-05-3, 12-06-1, 12-06-2 | 05, 06 | 3, 4 | FINAL-01: the clock stands without a ball in play; 5,640 steps save and pay, step 5,641 does neither (D-06 to D-08, D-14) | T-12-12 | The save always ends | unit, composed game | `npx vitest run src/game/first-light.test.ts src/game/multiball.table.test.ts` | ✅, ✅ extend | ✅ green |
| 12-06-2 | 06 | 4 | FINAL-01: each of the four main shots pays 75,000 and its usual points; bumper, sling, lane and spin do not; two on one step both do (D-09, D-10) | T-12-14 | N/A | composed game | `npx vitest run src/game/multiball.table.test.ts -t "First Light"` | ✅ extend | ✅ green |
| 12-06-1, 12-06-2 | 06 | 4 | FINAL-01: no promotion, the first Double Dawn jackpot afterwards is 40,000, no lock is counted (D-11, D-12, D-15) | T-12-14 | N/A | unit | `npx vitest run src/game/multiball.test.ts src/game/multiball.table.test.ts` | ✅ extend | ✅ green (command widened, see "Changed rows") |
| 12-05-2, 12-06-3 | 05, 06 | 3, 4 | FINAL-01: missions afresh, 100,000 to 250,000, no second raise, repeat in the module only (D-16, D-17) | T-12-10 | N/A | unit | `npx vitest run src/game/missions.test.ts` | ✅ extend | ✅ green |
| 12-07-1, 12-06-3 | 07, 06 | 5, 4 | FINAL-01: every new state against every event on ball 1 and 3, no hang, from a tilt to the next serve at most 1,200 steps (D-18, D-34) | T-12-13, T-12-15 | Every way out ends within a fixed number of steps | composed game | `npx vitest run src/game/multiball.table.test.ts` | ✅ extend | ✅ green |
| 12-07-1 | 07 | 5 | FINAL-01: the eight cases of "Order of events in one step" | T-12-15 | N/A | composed game | `npx vitest run src/game/multiball.table.test.ts -t "one step"` | ✅ extend | ✅ green |
| 12-07-2 | 07 | 5 | D-34: whole games from Dawnwarden end, one or two balls always; control: the old order at the saucer makes three | T-12-09, T-12-15, T-12-16 | No hang, no third ball | gate | `npm run soak` | ✅ extend | ✅ green (control changed) |
| 12-07-3 | 07 | 5 | D-32: same step for step with the switch on and off for games below Dawnwarden; control: a game that reaches it differs | T-12-16 | N/A | integration | `npx vitest run src/harness/mission-players.test.ts -t "finaleRules"` | ✅ extend | ✅ green |
| 12-04-1, 12-04-2, 12-12-3 | 04, 12 | 2, 7 | D-31: four closed sets bit-identical, each names the switch | T-12-07, T-12-08, T-12-26 | No recording written over | replay | quick run, `npx vitest run src/harness/replay-scenarios.test.ts` | ✅ extend | ✅ green |
| 12-10-1, 12-10-2, 12-10-3 | 10 | 6 | D-24, D-13: high voices below 16, a jackpot plays to its end over bumpers, five ticks and none while the clock stands | T-12-21, T-12-22 | N/A | unit | `npx vitest run src/audio src/sandbox/presentation-observer.test.ts` | ✅ extend | ✅ green |
| 12-09-1, 12-09-2, 12-09-3 | 09 | 6 | D-21: each of the 26 lamps as the UI contract rules, lamp by lamp at the start, back to the truth at the end | T-12-19, T-12-20 | At most three flashes in a second | unit | `npx vitest run src/render/lamps.test.ts` | ✅ extend | ✅ green |
| 12-11-1, 12-11-2, 12-12-1, 12-12-2, 12-12-3 | 11, 12 | 6, 7 | D-35, D-36: limits of 11 D-32 with 400 games each, jackpots per First Light against Double Dawn | T-12-23, T-12-25 | N/A | gate, measurement | `npm run soak`, `npx vitest run src/harness/mission-scores.test.ts` | ✅ | ✅ green (promise changed) |
| 12-14-2, 12-17-1, 12-17-2 | 14, 17 | 8, 11 | D-38: frame cost in pairs, then the 99th percentile of three scenes | T-12-29, T-12-35, T-12-36, T-12-37 | No frame that takes too long | script | `node .planning/phases/12-first-light-finale/look/shots.mjs` with `--pairs` and `--bench` | ✅ | ⚠️ measured, no limit shown to be kept (note 3) |
| 12-13-1, 12-13-2, 12-19-1 | 13, 19 | 8, 13 | D-37: the new set at 60, 120 and 144 Hz with all its parts; control: one changed value is found by row and column | T-12-27, T-12-28, T-12-41, T-12-42 | Recorded once, after the approval | replay | `npx vitest run src/harness/replay-first-light.test.ts` | ✅ made after the approval | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky, or not fully shown*

1. **What "green" rests on:** the full check of the present code at `55a59a4`, passed on 2027-01-01: 126 unit files with 5,416 tests, 47 soak files with 48 tests, types, lint, format, build and both size checks. The audit found the tests by their titles and did not run them again. "File Exists" is the state at this audit.
2. D-22 and D-23 changed during the phase in one text, see "Changed rows".
3. **No limit of the frame time was shown to be kept (D-38).** On a computer at 91% and 64% load the 99th percentile was 34.70 / 32.71 ms (First Light) and 32.29 / 37.07 ms (Double Dawn) at pixel ratio 1 / 2, over 16.7 ms (60 Hz) and 6.9 ms (144 Hz). This says neither that the limits are kept nor that they are missed on a quiet computer. The user accepted that ("Accept it as it is (Recommended)").

### Tests that prove each row

| Task ID | Tests, by title |
|---|---|
| 12-01-1, 12-09-3 | `lamps.test.ts`: "100,000 steps of a made-up game ... none of the 26 lamps does", "control: without the limit the same made-up game breaks it", "nor in the game of seed %i with the real rules, and without the limit it does" (109, 127), "seed %i with the real rules, and without the limit lamp %i does" (12, 27) |
| 12-01-2 | `cue-pipeline.test.ts`: "a tilt that ends the turn on its own step ends the lap of light too: %s (12 D-27, 11-REVIEW WR-01)" |
| 12-02-1, 12-08-1, 12-08-2 | `hud.test.ts`: "UI acceptance 18: has the 23 ranks of the contract, and no text is longer than 23 characters", "UI acceptance 14: of every two messages the higher one shows, whichever is newer", "UI acceptance 21: every message with a clock covers the lasting text ..." |
| 12-03-1, 12-03-2, 12-10-2 | `particles.test.ts`: "two jackpots on one step throw two rings at two places and 24 sparks ..."; `presentation-observer.test.ts`: "several paid on one step throw their light each at its own shot ..." |
| 12-05-3, 12-06-3 | `first-light.test.ts`: "is lit on the very call that brings the top rank ...", "stays lit through any time, a lost ball and a tilt, and a new game puts it out", "with the real missions: afresh at the end, and lit again by the fourth one" |
| 12-05-1 | `missions.test.ts`: "saucerUse: what a catch does" (the table of 32 cases); `multiball.table.test.ts`: "a lit lock stays lit to the end, and no catch in between locks: never a third ball" |
| 12-06-1, 12-06-2 | `multiball.table.test.ts`: "tracer: caught at Dawnwarden, launched by hand ...", "a weak plunge falls back and changes nothing ...", "a mission that runs at the catch is over: no points and no time-out ..." |
| 12-05-3, 12-06-1, 12-06-2 | `first-light.test.ts`: "the catch shows the full time, and it stands until the start ...", "the time is out on step 5,640 and on none before ..."; `multiball.table.test.ts`: "both drain %i steps after the start ...", "the clock runs while one ball is held ..." |
| 12-06-2 | `multiball.table.test.ts`: "what First Light pays" (six shots, "bumper, sling, inlane, rollover and spinner pay their usual points and no jackpot", "two and three main shots on one step by two balls each pay ...") |
| 12-06-1, 12-06-2 | `multiball.table.test.ts`: "the jackpot that promoted in an earlier Double Dawn does not make these promote (trap)" (40,000 afterwards); `multiball.test.ts`: "a bank cleared in it counts for no lock ..." |
| 12-05-2, 12-06-3 | `missions.test.ts`: "starts afresh: ...", "pays 100,000 to 250,000 for four different ones, and a second time not more", "a repeat pays 100,000" |
| 12-07-1, 12-06-3 | `multiball.table.test.ts`: "every state against every event, with no, one and two balls" (ball 1 and 3), "a tilt sends every ball off and costs the lock" with "First Light is lost with its balls" |
| 12-07-1 | `multiball.table.test.ts`: "First Light: the order of events in one step", cases (1) to (8) |
| 12-07-2 | `multiball-watchdog.test.ts`: "four games with First Lights that end on time or tilt reach their end", "control: with the old order at the saucer a lit lock makes a third ball"; gate `multiball-watchdog-c.gate.test.ts` |
| 12-07-3 | `mission-players.test.ts`: "finaleRules: games that never reach Dawnwarden are the same with them", "control: a game that reaches Dawnwarden is the same up to there and differs later" |
| 12-04-1, 12-04-2, 12-12-3 | `replay-scenarios.test.ts`: every scenario of the four older sets is checked for `finaleRules: false` by name; "the scripted game has the rules of the finale unless told otherwise"; the four replay tests |
| 12-10-1, 12-10-2, 12-10-3 | `recipes.test.ts`: "... the high ones take 14 of 16 voices"; `cue-pipeline.test.ts`: "acceptance 29: of two jackpots 60 steps apart ..."; `presentation-observer.test.ts`: "acceptance 30: its clock ticks ... not while it stands" |
| 12-09-1, 12-09-2, 12-09-3 | `lamps.test.ts`: "what each of the 26 lamps does in First Light", "two looks for lit: every row of the table of 12-UI-SPEC" |
| 12-11-1, 12-11-2, 12-12-1, 12-12-2, 12-12-3 | `first-light-probe.test.ts` (with controls) and its two gates; `mission-scores.test.ts`: "takes First Light out of points and time ...", "%s: what First Light pays is printed and not judged"; the 400 games are a record in `12-MEASUREMENTS.md` |
| 12-14-2, 12-17-1, 12-17-2 | `look/shots.mjs` `--pairs`, `--bench`; `look/LOOK.md`, "The busiest moments". No test judges a frame time |
| 12-13-1, 12-13-2, 12-19-1 | `replay-first-light.test.ts`: "%s at %i Hz", "the approved game has the parts that D-37 asks for ...", "control: one jackpot of First Light with another value is found, by row and column" |

### Changed rows

What was built differs from what the row or its plan promised.

| Row | What is different, and why |
|---|---|
| 12-02-1, 12-08 (D-22, D-23) | `MISSIONS PAY DOUBLE` now waits for a free line and starts again when covered, until it has stood its whole time (R1-IN-05, `655a04c`, 12-18-SUMMARY). It never shows in the tally (12-08-SUMMARY) |
| 12-06-1, 12-06-2 (D-11) | The 40,000 of the next Double Dawn jackpot is proved in `multiball.table.test.ts`, so the command names both files |
| 12-07-2 | "The old order at the saucer", taken literally, made no third ball. The control breaks First Light first with a lock that asks for no multiball. A second control was changed too: without the drop at the cup the gate asks for First Lights caught with a dark lock (12-07-SUMMARY) |
| 12-11, 12-12 (D-35, D-36) | By the user's decision of 2026-12-31 the gate judges points and time **without** First Light. It no longer sees what First Light pays the saucer or bumper player, or how often a whole game reaches it. The three ratios of 11 D-32 hold on whole games in the 400-game record, not in a gate (12-12-SUMMARY, 12-MEASUREMENTS.md) |
| 12-14-2, 12-17 (D-38) | "No frame that takes too long" is not shown (note 3). The payoff and light costs were measured under load (0.16 / 0.17 and 0.96 / 1.09 ms at ratio 1 / 2) |

### Proposed tests, not written

None is needed for `nyquist_compliant`. Lines 18 and 31 stay PARTIAL: a test that parses a source comment, or that counts heap allocations in node, would be brittle.

### The 32 acceptance lines of `12-UI-SPEC.md`

| Line | Task | Proved by | State |
|---|---|---|---|
| 1 | 12-09-2 | `lamps.test.ts` "has all nine rows of it", "row $row, $name", "what each of the 26 lamps does in First Light" | COVERED |
| 2 | 12-09-1 | `lamps.test.ts` "it waits at 0.4 while Double Dawn runs ...", "steady at 0.4 in a tilt and in the tally ...", "Star, suns, rays and diamond at the saucer follow the table for every combination ..." | COVERED |
| 3 | 12-09-1 | `lamps.test.ts` `bothAtOnePlace()` in the combination tests and in the games of seeds 12 and 27 | COVERED |
| 4 | 12-09-3 | `lamps.test.ts` "has the 14 turns of the start ...", "lights its 14 lamps in their turns ... and no sunrise follows" | COVERED |
| 5 | 12-09-3 | same test as 4 (end in turn, arrows blink), and "has the 14 turns of the start and the 13 of the end ..." | COVERED |
| 6 | 12-09-3 | `lamps.test.ts` "a tilt on any step from the catch over the start to the end of the way back does the same", "%s ends it on that step, with the usual fade" | COVERED |
| 7 | 12-09-3 | `lamps.test.ts` "With reduced motion the lamps of First Light come on and go out together, and points and times are the same" | COVERED |
| 8 | 12-01-1 for the 22 lamps of today and the two games of IN-01, 12-09-3 for all 26 and for games from Dawnwarden | `lamps.test.ts` made-up game, seeds 109, 127, 12, 27, each with its control | COVERED |
| 9 | 12-09-2 | `lamps.test.ts` "steady from the catch to clock step 5,159, blinking to 5,399 and dark from 5,400 on, while a drain at 5,639 is saved ..." | COVERED |
| 10 | 12-09-1 | `save-post.test.ts` "keep the distances of the contract ...", "their glow ends where ..."; `table-renderer.test.ts` "a star at level %f ... dark it makes no draw call (12-UI-SPEC acceptance 10)", "the static layer is the same with and without the four stars" | COVERED |
| 11 | 12-09-1 | `palette.test.ts` "12-UI-SPEC acceptance 11: the first gold has a contrast of at least 5, and only the four stars use it" | COVERED |
| 12 | 12-14-1 (pictures) | Picture line: `look/LOOK.md`, rows `| 12 |`, all yes. The waiting star at 812x375 is noted as weak | COVERED |
| 13 | 12-14-1 (pictures) | Picture line: `look/LOOK.md`, rows `| 13 |`, all yes | COVERED |
| 14 | 12-03-1 for Double Dawn and the six places, 12-10-2 for First Light | `particles.test.ts` "a jackpot at %s throws one ring there for 48 steps ...", "two jackpots on one step ..."; `cue-pipeline.test.ts` "acceptance 14 and 28: each of the six main shots has its pitch and its own place ..." | COVERED |
| 15 | 12-03-2 | `table-renderer.test.ts` "12-UI-SPEC acceptance 15: a jackpot's ring is 0.050 to 0.020 m wide ..."; `particles.test.ts` "every ring of another kind keeps its 24 steps", "the sparks of a jackpot fly away from its shot" | COVERED |
| 16 | 12-03-3 (pictures) | Picture line: `look/LOOK.md`, six rows `| 16 |`, all yes. On 12% of the ring at the cup the contrast is below 3 (12-03-SUMMARY) | COVERED |
| 17 | 12-02-2, 12-08-3 (browser script) | Script line: `look/hud-widths.mjs`, 864 pages, 0 problems on `655a04c` (12-18-SUMMARY). Not in `npm run check` | COVERED |
| 18 | 12-08-1 | `hud.test.ts` "UI acceptance 18 ...", "UI acceptance 14: of every two messages ..." (630 pairs) | PARTIAL (reason: the third part, that the comment at `StatusCode` agrees, is text and was read, not tested) |
| 19 | 12-08-1 | `hud.test.ts` "tracer: from the promotion to the start ... (UI acceptance 19, 22)" (wait of 60 s, weak plunge, `WARNING`) | COVERED |
| 20 | 12-08-2 | `hud.test.ts` "First Light in the mission line (UI acceptance 20)", "a whole First Light: count and time of every step ..." | COVERED |
| 21 | 12-02-1 | `hud.test.ts` "UI acceptance 21: every message with a clock covers the lasting text ..."; `game-e2e.test.ts` "UI acceptance 21: with a mission running, Double Dawn says what to shoot ..." | COVERED |
| 22 | 12-08-1 | `hud.test.ts` two "UI acceptance 22" tests, "while a catch starts First Light LOCK LIT gives way ..." | COVERED |
| 23 | 12-08-2 | `hud.test.ts` "a whole First Light ... (UI acceptance 20, 23, 25)": `JACKPOT 150,000`, count 1, 3, 6, 7 | COVERED |
| 24 | 12-08-2 | `hud.test.ts` "after the end its sum stands for 360 steps ...", "both balls lost right after the end ... (UI acceptance 24)", "behind a lit jackpot it waits, and then stands for its whole time" | COVERED |
| 25 | 12-08-2 | `hud.test.ts` "a whole First Light ..." (no hint on any step of it), "without a jackpot it is over with these words ..." | COVERED |
| 26 | 12-10-1 | `recipes.test.ts` "12-UI-SPEC acceptance 26 ...", "the 41 recipes of before First Light have not changed by a number" | COVERED |
| 27 | 12-10-1, 12-10-3 | `cue-pipeline.test.ts` "acceptance 27 and 30: from a catch with a running mission to 1,000 steps after the end, every cue on its step and none besides" | COVERED |
| 28 | 12-10-2 | `presentation-observer.test.ts` "acceptance 28: a jackpot has the strength of its shot ...", "a jackpot of Double Dawn after it goes by its number again" | COVERED |
| 29 | 12-10-1, 12-10-3 | `cue-pipeline.test.ts` "acceptance 29: with bumpers on every step ...", "acceptance 29: the same for the end", "acceptance 29: of two jackpots 60 steps apart ..." | COVERED |
| 30 | 12-10-1, 12-10-3 | `presentation-observer.test.ts` "acceptance 30: its clock ticks ..."; `cue-pipeline.test.ts` "with both balls drained and 3 s left there is no tick ..." | COVERED |
| 31 | 12-09-3 | `table-renderer.test.ts` "12-UI-SPEC acceptance 31: everything of First Light lit ..."; "the payoffs of six jackpots at once set each color once, and nothing is made" | PARTIAL (reason: "allocates nothing" has no heap measurement; the tests hold it through no new layer, no gradient and a bounded set of styles) |
| 32 | 12-17-1, 12-17-2 (frame measurement) | Frame line: `look/LOOK.md`, "The busiest moments" and "The user's decision". Measured with its load, then decided by the user, as the line asks | COVERED |

30 COVERED (12, 13, 16 by pictures, 17 by a browser script, 32 by a measurement and a decision), 2 PARTIAL (lines 18 and 31). 0 MISSING.

---

## Wave 0 Requirements

- [x] `src/game/first-light.test.ts`: FINAL-01 (12-05, task 3)
- [x] A way to start at Dawnwarden in the helper of `multiball.table.test.ts`, in `mission-players.ts` and in the watchdog (`ranks` of the composed game): D-34, D-36 (12-04 task 1, `promoteToTop()` in 12-05 task 3, used by 12-06, 12-07 and 12-11; it is in `src/harness/top-rank.ts`)
- [x] A probe with its own `[activity]` line for games from Dawnwarden, named in `scripts/check.mjs`: D-36 (12-11, task 2)
- [x] Copies of the look tools in the Phase 12 folder: D-38 (12-02 task 2, 12-03 task 3; the bench scenes in 12-14 task 2)
- [x] Framework install: none

---

## Manual-Only Verifications

The answers are the user's own (`12-MEASUREMENTS.md`, "Play session"), never filled in. The one typed reply was "defaults approved, look ok"; the rest are picked options of a question dialog.

| Behavior | Requirement | Why Manual | Test Instructions | What the user answered |
|----------|-------------|------------|-------------------|------------------------|
| First Light feels like the reward of the game | FINAL-01, D-40 | Only a person can judge it | 12-18, task 2, build that starts at Dawnwarden | Played at "60 and 144 Hz". End of the story or another multiball: not commented |
| What starts First Light, and what a dim star means | FINAL-01 | the same | the same | Not commented for the play. The pictures: "look ok" |
| Following both balls, seeing where to shoot | FINAL-01 | the same | the same | Not commented for the play. The picture of the lit table: "look ok" |
| Size of the jackpot effect, line under the mission | FINAL-01, D-29 | the same | the same | Not commented for the play. The pictures: "look ok" |
| Sounds | D-24 | Ear | the same | Start chord: "Both from game 3 (Recommended)". Other sounds and the pitch per shot: not commented |
| The end is understood | FINAL-01, D-17 | the same | the same | Not commented, but for the text: "Both from game 3 (Recommended)" |
| Self-start plunger | D-30 | Eye | the same | "defaults approved": stays |
| The value of one First Light | D-10, D-36 | A matter of taste | 12-18, with the numbers of 12-12 | "defaults approved": 75,000 stays |
| Stutter | D-38 | No quiet measurement | 12-18 | "No stutter". An impression, not a measurement |
| Reduced motion in the user's browser | UI line 7 | Setting of the browser | 12-18 | Not commented |
| Approval before the recording | D-37 | The user gives it | 12-18 | "defaults approved, look ok", "No second look needed (Recommended)"; approved build `655a04c` |
| Accepting a measurement that could not be made on a quiet computer | D-38 | The user decides on a measured number | 12-17, task 2 | "Accept it as it is (Recommended)". No limit was shown to be kept |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies (all 48 tasks of the 19 plans have one)
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [ ] Feedback latency < 60 s (not true for every task: `multiball.table.test.ts` alone took 135 s, 12-07-SUMMARY)
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2027-01-01. No row and no acceptance line is MISSING. No limit of the frame time was shown to be kept; that rests on the user's acceptance

## Validation Audit 2027-01-01

| Metric | Count |
|---|---|
| Gaps found | 3 |
| Resolved | 0 |
| Escalated | 3 |

The three are only partly covered and stay so, each with its reason: the frame time (D-38, accepted by the user), the comment at `StatusCode` (acceptance 18, a test of a comment would break on every rewording) and "allocates nothing" (acceptance 31, a heap measurement in Node is not reliable). No test was added. The orchestrator checked that every test title quoted here stands in the code.
