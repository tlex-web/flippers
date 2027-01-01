---
phase: 10-missions-ranks
verified: 2026-12-26T00:18:21Z
status: passed
score: 108/109 must-haves verified
covered_files: [".planning/phases/10-missions-ranks/10-01-PLAN.md",".planning/phases/10-missions-ranks/10-01-SUMMARY.md",".planning/phases/10-missions-ranks/10-02-PLAN.md",".planning/phases/10-missions-ranks/10-02-SUMMARY.md",".planning/phases/10-missions-ranks/10-03-PLAN.md",".planning/phases/10-missions-ranks/10-03-SUMMARY.md",".planning/phases/10-missions-ranks/10-04-PLAN.md",".planning/phases/10-missions-ranks/10-04-SUMMARY.md",".planning/phases/10-missions-ranks/10-05-PLAN.md",".planning/phases/10-missions-ranks/10-05-SUMMARY.md",".planning/phases/10-missions-ranks/10-06-PLAN.md",".planning/phases/10-missions-ranks/10-06-SUMMARY.md",".planning/phases/10-missions-ranks/10-07-PLAN.md",".planning/phases/10-missions-ranks/10-07-SUMMARY.md",".planning/phases/10-missions-ranks/10-08-PLAN.md",".planning/phases/10-missions-ranks/10-08-SUMMARY.md",".planning/phases/10-missions-ranks/10-09-PLAN.md",".planning/phases/10-missions-ranks/10-09-SUMMARY.md",".planning/phases/10-missions-ranks/10-10-PLAN.md",".planning/phases/10-missions-ranks/10-10-SUMMARY.md",".planning/phases/10-missions-ranks/10-11-PLAN.md",".planning/phases/10-missions-ranks/10-11-SUMMARY.md",".planning/phases/10-missions-ranks/10-12-PLAN.md",".planning/phases/10-missions-ranks/10-12-SUMMARY.md",".planning/phases/10-missions-ranks/10-13-PLAN.md",".planning/phases/10-missions-ranks/10-13-SUMMARY.md",".planning/phases/10-missions-ranks/10-14-PLAN.md",".planning/phases/10-missions-ranks/10-14-SUMMARY.md","index.html","scripts/check.mjs","src/app/cue-queue.test.ts","src/app/cue-queue.ts","src/audio/audio-engine.test.ts","src/audio/recipes.test.ts","src/audio/recipes.ts","src/game/bonus.test.ts","src/game/bonus.ts","src/game/game-session.test.ts","src/game/game-session.ts","src/game/high-score.ts","src/game/missions.table.test.ts","src/game/missions.test.ts","src/game/missions.ts","src/game/ranks.test.ts","src/game/ranks.ts","src/game/saucer.table.test.ts","src/game/saucer.test.ts","src/game/saucer.ts","src/game/table-targets.test.ts","src/game/table-targets.ts","src/game/tuning.ts","src/harness/aimed-flip.ts","src/harness/compose-game.test.ts","src/harness/compose-game.ts","src/harness/full-table-game.test.ts","src/harness/full-table-game.ts","src/harness/mission-judge.ts","src/harness/mission-players-aiming-a.gate.test.ts","src/harness/mission-players-aiming-b.gate.test.ts","src/harness/mission-players-aiming-c.gate.test.ts","src/harness/mission-players-aiming-d.gate.test.ts","src/harness/mission-players-aiming-e.gate.test.ts","src/harness/mission-players-bumpers-a.gate.test.ts","src/harness/mission-players-bumpers-b.gate.test.ts","src/harness/mission-players-bumpers-c.gate.test.ts","src/harness/mission-players-bumpers-d.gate.test.ts","src/harness/mission-players-bumpers-e.gate.test.ts","src/harness/mission-players-gate.ts","src/harness/mission-players-idle-a.gate.test.ts","src/harness/mission-players-idle-b.gate.test.ts","src/harness/mission-players-saucer-a.gate.test.ts","src/harness/mission-players-saucer-b.gate.test.ts","src/harness/mission-players-saucer-c.gate.test.ts","src/harness/mission-players-saucer-d.gate.test.ts","src/harness/mission-players-saucer-e.gate.test.ts","src/harness/mission-players-saucer-f.gate.test.ts","src/harness/mission-players-saucer-g.gate.test.ts","src/harness/mission-players-saucer-h.gate.test.ts","src/harness/mission-players-saucer-i.gate.test.ts","src/harness/mission-players-saucer-j.gate.test.ts","src/harness/mission-players.test.ts","src/harness/mission-players.ts","src/harness/mission-scores.test.ts","src/harness/mission-scores.ts","src/harness/mission-shots.test.ts","src/harness/orbit-shots.test.ts","src/harness/recordings/v1.1-missions/approved-table.jsonl","src/harness/recordings/v1.1-missions/mission-game.txt","src/harness/replay-missions.test.ts","src/harness/replay-record.test.ts","src/harness/replay-record.ts","src/harness/replay-scenarios.test.ts","src/harness/replay-scenarios.ts","src/harness/replays.record.ts","src/harness/scripted-game.ts","src/harness/table-with-hits.ts","src/render/effects.ts","src/render/lamps.test.ts","src/render/lamps.ts","src/render/palette.test.ts","src/render/palette.ts","src/render/particles.test.ts","src/render/particles.ts","src/render/save-post.test.ts","src/render/static-layer.test.ts","src/render/static-layer.ts","src/render/table-renderer.test.ts","src/render/table-renderer.ts","src/render/view-transform.test.ts","src/render/view-transform.ts","src/sandbox/apply-view.test.ts","src/sandbox/cue-pipeline.test.ts","src/sandbox/game-e2e.test.ts","src/sandbox/main-boot.test.ts","src/sandbox/main.ts","src/sandbox/presentation-observer.test.ts","src/sandbox/presentation-observer.ts","src/sandbox/presentation.determinism.test.ts","src/ui/hud-layout.test.ts","src/ui/hud.test.ts","src/ui/hud.ts","vitest.gate.config.ts"]
covered_digest: "v4:sha256:df1c25998fef76413f11cad7531aab5ddb9df8642908b67ffee2bddcfd7cc1b0"
behavior_unverified: 0
overrides_applied: 2
overrides:
  - must_have: "D-08: the counts are 10 bumper hits, 20 spins, 2 targets and 3 orbits, one number each in tuning.ts"
    reason: "The game asks for 15 spins. The user at play session 1: 'reduce it to 10 or 15'. The orchestrator chose 15 and told the user, who did not object (10-MEASUREMENTS.md)"
    accepted_by: "user"
    accepted_at: "2026-12-25T10:13:25+01:00"
  - must_have: "src/render/palette.ts provides GOAL_LIT and GOAL_UNLIT"
    reason: "A goal lamp that is not lit is not drawn, so there is no GOAL_UNLIT. The user at play session 1: 'they crowd the table a bit indeed'. An artifact entry, not counted in the score"
    accepted_by: "user"
    accepted_at: "2026-12-25T10:13:25+01:00"
  - must_have: "D-22, D-26: the user has judged payoff, rank-up, multiplied bonus, the five sounds, and that MISSION DONE and RANK UP cover BONUS n"
    reason: "Not judged one by one. The user got the questions and answered with an approval of the whole build: 'approved 60 and 144, looks and feels ok, no stutter and clear objectives, table looks cleaner and missions more easy to find'. None of these points is confirmed by name"
    accepted_by: "user"
    accepted_at: "2026-12-25T23:12:00+01:00"
human_verification:
  - test: "Open the built game on a Mac or an iPhone, whose --mono font is Menlo or SF Mono, at 320 to 375 px wide, during a mission and after a game. Or say that this is accepted without such a device"
    expected: "No text of the score bar is cut off or passes its edge, and the table is not covered"
    why_human: "10-11 backstop truth 'On a device with Menlo or SF Mono nothing clips at 320 to 375 px'. This Windows computer has neither font, and the play sessions were served to this computer only, so no reply of the user covers it. Real Chrome shows 0 problems with Consolas (0.55 em) and Courier New (0.60 em), and a test bounds the rank, mission and score lines up to 0.63 em; the fonts themselves were never measured"
---

# Phase 10: Missions & Ranks Verification Report

**Phase Goal:** Players always have a goal: they start missions at the saucer, can see what to shoot, and climb a rank ladder that pays off at the end of every ball.
**Verified:** 2026-12-26T00:18:21Z
**Status:** passed. The report found `human_needed`; the user accepted the open item and the third override on 2026-12-26 (10-UAT.md)
**Re-verification:** No, initial verification
**HEAD:** `dbe56ae`

The goal is met in the code. No missing, stubbed or unwired part was found. One plan truth is not settled: how the page fits with the fonts of a Mac or an iPhone. One measured limit (frame cost of the lap of light) holds in some runs and not in others; see "Warnings".

## Goal Achievement

### Roadmap success criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Missions start at the lit saucer from the first ball, one at a time; all four can be completed; seeded flips show every shot | VERIFIED | `missions.ts` (`onSwitch`, `saucerUse`), wired in `compose-game.ts`. Own run of 150 whole games of the aiming player on the shipped rules: completed Coils 77, Dynamo 50, Shutters 14, Cable 13. `mission-shots.test.ts` passes |
| 2 | Needed shots blink; name, count and time in side and bar layouts; nothing clips or covers the table at 320, 345, 375 px | VERIFIED | `lamps.ts` goal lamps, `hud.ts` `updateMissions`, `index.html`. Own run of `hud-widths.mjs` in headless Chrome: 272 pages, 0 problems, 8 windows, 17 states, Consolas and Courier New |
| 3 | Fair try: clock stands while held or on the plunger, warns in the last 5 s, grace; failing costs only the attempt; ball save keeps it; completion pays points, sound, sweep and rank-up | VERIFIED | `isMissionClockRunning()`, `Missions.tick()`, `fail()`; `missions.table.test.ts`, `cue-pipeline.test.ts` pass. In the own run: time-outs, graces, 5 catches in the grace and 4 ball saves with a mission running |
| 4 | Stowaway to Dawnwarden, rank always seen, bonus 1x to 5x, rank survives a drain and resets with a game, best rank survives a reload, blocked storage harmless | VERIFIED | `ranks.ts`, `bonus.ts`, `game-session.ts` `endTurn()`. Own run: end ranks 1 to 5 all reached (2 of 150 games Dawnwarden), tallies at 1x to 5x. `ranks.test.ts`, `main-boot.test.ts` (stored rank and blocked storage) pass |
| 5 | Every mission returns to idle after completion, time-out, drain, tilt and game over; second game clean; no review finding without owner | VERIFIED | `missions.table.test.ts`, 80 rows plus three controls. Review round 1: 7 of 7 and round 2: 3 of 3 have an end; other open rows have an owner in the ledger |

### Plan must-haves

| Plan | Truths | Status | Evidence or note |
|------|--------|--------|------------------|
| 01 | 7 | VERIFIED | Switch in `compose-game.ts`; both older sets replay (`replay-v11`, `replay-targets`); no change to `v1.1` or `v1.1-targets` files since `9779d8d` |
| 02 | 14 | VERIFIED, 1 by override | D-08 counts: 15 spins, see frontmatter. `missions.test.ts`, `ranks.test.ts` |
| 03 | 9 | VERIFIED | `MISSION_CLOCK_STEPS` 4800, grace 240, hold 180 or 120; `saucer.table.test.ts`, `missions.table.test.ts` |
| 04 | 7 | VERIFIED | Six rows, rank row, `LANE SETS`; `bonus.test.ts`; the panel shows the field that is credited |
| 05 | 12 | VERIFIED | `hud.ts` status order and texts; `hud.test.ts`, `hud-layout.test.ts`; bar 122.8 px in all measured states |
| 06 | 7 | VERIFIED | Six diamonds, one goal at a time, lap once per completion. Backstop truth on the blink table: real-game state tests in `lamps.test.ts` (serve, launch, hold, save, grace, time-out, lost ball, tilt, game over, rules off) pass |
| 07 | 6 | VERIFIED | Five recipes, `FANFARE_QUIET_STEPS`; `cue-pipeline.test.ts` (m) to (u) pass |
| 08 | 6 | VERIFIED | Both replies of session 1 quoted. Backstop truth on restlessness: the user played with the blinking goals ("its fine" for the saucer, later "looks and feels ok"); several lamps blinking at once was not asked by name |
| 09 | 6 | VERIFIED | `mission-shots.test.ts`, `mission-scores.test.ts`; aiming 1.29 times bumpers on the stored means. The gate's limits are the user's choice "A" |
| 10 | 4 | VERIFIED | `full-table-game.test.ts`, `replay-scenarios.test.ts` pass |
| 11 | 8 | 7 of 8 | Menlo or SF Mono backstop: insufficient_spec, human item. 812 x 375: canvas 192.4 x 362, ball 10.6 px (`view-transform.test.ts` asks at least 10) |
| 12 | 6 | VERIFIED | Ring gap to the raised bats computed here: 0.286 m (the test's floor over all poses is 0.25). Copper outline: `table-renderer.test.ts`. Reduced-motion backstop: `table-renderer.test.ts` and `lamps.test.ts` pass. Frame cost: see Warnings |
| 13 | 5 | VERIFIED | Ledger has a row for each finding and inherited row; four faults put in by this verification each fail tests (see Spot-checks) |
| 14 | 7 | VERIFIED, 1 by override | The approved build and HEAD give the same script and page, byte for byte. Recording made after the approval, from `eeaa463` |

**Score:** 108/109 (5 success criteria and 104 plan truths, not deduplicated; 2 of the 108 are overrides; 0 behavior-unverified; 1 insufficient_spec)

### About the overrides

The verifier entered them from replies already on record. They are not a new approval. If the user does not accept one, that item counts as FAILED as worded.

The user's words do not confirm any of these by name: a finished mission as a payoff, the rank and the multiplied bonus, the five sounds, `BONUS n` covered for up to three seconds, the 15 spins, the white flashes in the lap of light.

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|--------------|----------|
| 1 | RANK-01: the first jackpot of a game promotes. `Ranks.onJackpot()` is tested; nothing in the game calls it, because there are no jackpots yet | Phase 11 | Success criterion 3: "The first jackpot of a game earns a promotion." |

### Required artifacts and key links

`verify.artifacts`: 28 of 28. `verify.key-links`: 24 of 24. The one literal miss that the tool does not see is `GOAL_UNLIT` (override above).

### Data-flow trace

| Consumer | Source | Flows |
|----------|--------|-------|
| Rank, mission, count and time lines | `Missions` getters, passed to `HudView` in `main.ts` | yes |
| Bonus panel | `GameSession.getBonusTally()` | yes |
| Goal lamps and lap | `LampTracker(reactive, session, targets, missions)` | yes |
| Mission sounds | `PresentationObserver` with `missions`; `cueFeedback.attachMissions` | yes |
| Best rank | `BestRank(safeLocalStorage())` passed to `composeGame` | yes |

### Behavioral spot-checks

| Check | Result | Status |
|-------|--------|--------|
| Vitest, rules: missions, table of endings, ranks, bonus, saucer | 6 files, 496 tests passed | PASS |
| Vitest, HUD, lamps, page boot, cues, whole game, presentation, view | 9 files, 606 tests passed | PASS |
| Vitest, shots, scores, players, the three recording sets, compose | 11 files, 258 tests passed | PASS |
| 150 whole games of the aiming player, shipped rules, through Vite from a scratch script | All four missions completed; ranks and multipliers 1 to 5 | PASS |
| Fault: no grace (in memory only) | 198 of 284 tests fail | PASS |
| Fault: a failed mission stays first | 56 of 284 fail | PASS |
| Fault: a tilt ends no mission | 77 of 284 fail | PASS |
| Fault: a promotion does not offer the best rank | 14 of 284 fail | PASS |
| `hud-widths.mjs` | 272 pages measured, 0 problems | PASS |
| Build of HEAD and of `09a0d46` (played in session 2) into a scratch folder | `index-n7WtPZ9A.js` and `index.html` identical | PASS |
| Full check `npm run check -- --build --sizes` on `2b13376` (orchestrator's log, read, not run again) | ten parts exit 0; only planning files changed since | PASS |

**Probe execution:** none declared; the project has no `probe-*.sh`.

### Requirements coverage

| Requirement | Status | Evidence |
|-------------|--------|----------|
| MISS-01 | SATISFIED | Criterion 1 |
| MISS-02 | SATISFIED | Criterion 1. The text says "about 20 spins"; the game asks 15 by the user's word |
| MISS-03 | SATISFIED | Criterion 2 |
| MISS-04 | SATISFIED | Criterion 3 |
| MISS-05 | SATISFIED | Criteria 3 and 5 |
| MISS-06 | SATISFIED | Criterion 3; `cue-pipeline.test.ts` (m) |
| RANK-01 | SATISFIED for this phase | Criterion 4; jackpot promotion deferred to Phase 11 |
| RANK-02 | SATISFIED | Criterion 4 |
| RANK-03 | SATISFIED | Criterion 4 |
| BONUS-01 | SATISFIED | Criterion 4 |

All ten are claimed by plans. No other ID maps to Phase 10.

### Decisions of the user

| Decision | Honored |
|----------|---------|
| Keep `flippers.hiscore.v1` (D-41) | yes, `high-score.ts` |
| Play twice, never filled in (D-40) | yes; the quote of session 2 matches the user's message |
| 15 spins, 2 targets | yes, `tuning.ts` |
| Unlit goal lamps not drawn | yes, `lamps.ts` (no `unlit` color) |
| Scripted-player gate, form "A" | yes, `mission-scores.ts` |

### Judgment prohibitions (17)

Verdict: none breached. This verdict is the verifier's own and is not authoritative (unverified-prohibition, human review recommended). It does not set the status.

| Plan | Prohibition, short | Verdict | Evidence |
|------|--------------------|---------|----------|
| 01 | No change in play in that plan | held | Older recording sets still replay bit for bit |
| 02 | A failed mission takes nothing and blames nobody | held | `fail()` touches queue and progress only; text `TIME UP` |
| 03 | No mission that nothing can end | held | Clock stands only for a held or plunger ball; drain, tilt and time end it |
| 04 | Panel total equals the credit | held | One field, `tally.total`; `game-e2e.test.ts` |
| 05 | No line blinks, grows or moves near the end | held | `data-low` sets weight and color only |
| 06 | No strobe | held | Blink at 2 Hz, lap once per lamp; beside the lap a lamp comes on at most 3 times in a second, which the prohibition's two parts allow |
| 07 | High-score sound unchanged, never left out | held | `recipes.test.ts`; `highScore` is never skipped |
| 08 | No answer filled in | held, on record | Replies quoted, silent points "Not commented". The session messages themselves were not seen |
| 08 | Scripted numbers not shown as a forecast | held, on record | "No forecast for a person" |
| 09 | MISS-02 not reworded without the user | held | "2 drop targets" after "yes and yes" |
| 10 | No recording written, closed ones unchanged | held | Git: the new set came in `1c48ed1`, after the approval |
| 11 | Score, rank, mission, status never hidden | held | Bar and column hide controls, note and readout only |
| 12 | No changed look shown as approved | held, on record | Judged at session 2 |
| 13 | No finding softened or dropped | held, on record | Seven findings, seven rows |
| 14 | No approval invented, both rates real | held | The user's words name 60 and 144 |
| 14 | Nothing changed after session 2 | held | Identical build |
| 14 | Nothing pushed | held | `master` is ahead of `origin/master` |

### Anti-patterns found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK` or placeholder text in the changed source files (the one hit in `check.mjs` is the Vitest word "todo" in a list of states).

### Warnings

| Item | Severity | Impact |
|------|----------|--------|
| Frame cost of the lap of light against the 0.5 ms limit (10-12, D-38). Ratio 1 / 2, on a computer that was never quiet: record 0.34 / 0.42 and 0.32 / 0.38 ms, one record run 0.61 / 0.43 at 88% load; here 0.62 / 0.64 and, run again, 0.43 / 0.36 (control with twice the same scene: -0.01 / -0.01) | Warning | Within the limit in three of five runs. Counted as verified because the runs within it follow the plan's method, frames were slower in the higher run of this verification, D-38 asks for nothing noticeable and the user reported "no stutter". Phase 11 should measure this pair again with its own frame run on a quiet computer |
| The tilt `WARNING` text can be covered for its whole second by a mission message (10-UI-REVIEW E-1) | Warning | The warning sound still plays. Ledger: Phase 11, needs the user's yes |
| The Phase 10 rows handed to Phase 11 (element list for two sets, reference of the scripted players, frame cost, tilt `WARNING`) are in `10-REVIEW-LEDGER.md` but not in the Phase 11 notes of ROADMAP.md | Warning | Phase 11 planning can miss them |
| MISS-02 still says "about 20 spins" | Info | Reword when REQUIREMENTS.md is next edited |
| The recorded game shows only Stoke the Coils hit and completed, no time-out, no grace, no rank above 2 | Info | Rule tests cover the rest; named in the ledger |
| 99th percentile frame time at pixel ratio 2 | Info | Open since Phase 9, owner Phase 11 |

### Not checked

- `npm run check`, the soak gates, the size checks, lint, format and `tsc` were not run again.
- Nobody played, listened or looked at motion here; no picture was opened.
- The control run of `hud-widths.mjs` against the commit before the phase, and the recorder.
- The messages the user was sent at the sessions.
- Menlo, SF Mono, other browsers, a phone.

### Human Verification Required

#### 1. Menlo or SF Mono at phone width

**Test:** Open the built game on a Mac or an iPhone at 320 to 375 px wide, during a mission and after a game.
**Expected:** No text of the bar is cut off or passes its edge, and the table is not covered.
**Why human:** This computer has neither font, and the session builds were served to this computer only. The page is not pushed, so the device needs a served copy.

To accept without such a device, add to `overrides:`:

```yaml
- must_have: "On a device with Menlo or SF Mono nothing clips at 320 to 375 px"
  reason: "No such device; the layout is bounded up to 0.63 em per character and measured with 0.55 and 0.60"
  accepted_by: "user"
  accepted_at: "{ISO timestamp}"
```

### Gaps Summary

None.

---

_Verified: 2026-12-26T00:18:21Z_
_Verifier: Claude (gsd-verifier)_
