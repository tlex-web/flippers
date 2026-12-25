---
phase: 10-missions-ranks
round: 1
reviewed: 2026-12-25T20:20:53Z
depth: deep
diff_base: 823fa0b
reviewed_commit: 73409d5
groups_done: rules, harness
files_reviewed: 58
files_reviewed_list:
  - scripts/check.mjs
  - src/game/bonus.test.ts
  - src/game/bonus.ts
  - src/game/game-session.test.ts
  - src/game/game-session.ts
  - src/game/high-score.ts
  - src/game/missions.table.test.ts
  - src/game/missions.test.ts
  - src/game/missions.ts
  - src/game/ranks.test.ts
  - src/game/ranks.ts
  - src/game/saucer.table.test.ts
  - src/game/saucer.test.ts
  - src/game/saucer.ts
  - src/game/table-targets.test.ts
  - src/game/table-targets.ts
  - src/game/tuning.ts
  - src/harness/aimed-flip.ts
  - src/harness/compose-game.test.ts
  - src/harness/compose-game.ts
  - src/harness/full-table-game.test.ts
  - src/harness/full-table-game.ts
  - src/harness/mission-judge.ts
  - src/harness/mission-players-aiming-a.gate.test.ts
  - src/harness/mission-players-aiming-b.gate.test.ts
  - src/harness/mission-players-aiming-c.gate.test.ts
  - src/harness/mission-players-aiming-d.gate.test.ts
  - src/harness/mission-players-aiming-e.gate.test.ts
  - src/harness/mission-players-bumpers-a.gate.test.ts
  - src/harness/mission-players-bumpers-b.gate.test.ts
  - src/harness/mission-players-bumpers-c.gate.test.ts
  - src/harness/mission-players-bumpers-d.gate.test.ts
  - src/harness/mission-players-bumpers-e.gate.test.ts
  - src/harness/mission-players-gate.ts
  - src/harness/mission-players-idle-a.gate.test.ts
  - src/harness/mission-players-idle-b.gate.test.ts
  - src/harness/mission-players-saucer-a.gate.test.ts
  - src/harness/mission-players-saucer-b.gate.test.ts
  - src/harness/mission-players-saucer-c.gate.test.ts
  - src/harness/mission-players-saucer-d.gate.test.ts
  - src/harness/mission-players-saucer-e.gate.test.ts
  - src/harness/mission-players-saucer-f.gate.test.ts
  - src/harness/mission-players-saucer-g.gate.test.ts
  - src/harness/mission-players-saucer-h.gate.test.ts
  - src/harness/mission-players-saucer-i.gate.test.ts
  - src/harness/mission-players-saucer-j.gate.test.ts
  - src/harness/mission-players.test.ts
  - src/harness/mission-players.ts
  - src/harness/mission-scores.test.ts
  - src/harness/mission-scores.ts
  - src/harness/mission-shots.test.ts
  - src/harness/orbit-shots.test.ts
  - src/harness/replay-record.test.ts
  - src/harness/replay-record.ts
  - src/harness/replay-scenarios.test.ts
  - src/harness/replay-scenarios.ts
  - src/harness/replays.record.ts
  - src/harness/scripted-game.ts
findings:
  critical: 0
  warning: 2
  info: 4
  total: 6
  necessity: 0
status: in_progress
---

# Phase 10: Code Review, Round 1

The code of plans 10-01 to 10-12, `git diff 823fa0b..73409d5`, read by one agent that had not written it. New files were read in full, changed files as their diff with the code around it. "Proven" means that a small run showed it; the runs were in a scratch copy of the repo and are not kept. "Read" means that nobody ran it.

This is round 1 of two. What became of each finding is in `10-REVIEW-LEDGER.md`.

## The way of one mission

1. **Catch.** `TableTargets.serviceSaucer()` (`src/game/table-targets.ts`) takes the ball in, pays 2,500 and calls `GameSession.onSwitch("saucer")` (`game-session.ts`), which passes it to the targets, then to `Missions.onSwitch()` (`compose-game.ts`, `targetsThenMissions`).
2. **Start.** `saucerUse()` says "mission", `start()` takes the head of the queue and sets 5,040 counted steps (`missions.ts`). `serviceSaucer()` asks `getHoldSteps()` in the same step and gets 180.
3. **Clock.** `beforeStep()` calls `missions.tick(session.isMissionClockRunning())`. The ledger answers: a ball in play and none held.
4. **Hits.** Bumpers come from the bus through `ReactiveElements`, targets, turns and orbits from `TableTargets.service()`. All reach `Missions.onSwitch()` behind the points, so there is one definition of a hit.
5. **Completion, award, promotion.** `complete()` takes it out of the queue, calls `gate.award()`, then `Ranks.promote()`, which offers the rank to `BestRank.submit()` (`ranks.ts`). All of it before `session.service()` looks at a drain.
6. **Cue.** `PresentationObserver.observe()` sees the counter and pushes one `rankUp` or `missionDone`; `CueFeedback.onOrbit()` and the observer keep the other headlines quiet for 160 steps.
7. **Lamps.** `LampTracker.update()` starts the lap in `sweepAge()` and holds the saucer's goal back in `goalOf()`; `TableRenderer.drawLamps()` draws lenses, glows, hot-spots.
8. **HUD.** `HudView.update()` writes `MISSION DONE n`, then `RANK UP X`, and the rank line; it reads ages in step ends, never step numbers.
9. **Tally.** `endTurn()` asks `getBonusMultiplier()` before `onBallLost()`, `BonusTally.snapshot()` multiplies, `BonusView` shows the rank row, `endBonus()` credits the same total once.
10. **Next ball.** `serveBall()` tells the missions, which do nothing: queue, rank and the age of the completion go on, start and time-out ended with the ball.

## Rules

Nothing wrong was found in how a mission starts, counts, ends or pays. The one finding is about what is stored.

### R1-WR-02: A second open tab overwrites a better best rank with a worse one

**File:** `src/game/ranks.ts:71-82` (`BestRank.submit`)
**Severity:** WARNING. **Proven.**
**Issue:** the stored rank is read once, when the page loads, and later only compared with the copy in memory. Two tabs of the game, both opened with nothing stored: the first one climbs to rank 5 and stores `5`. The second one completes its first mission, compares 2 with its own 0, and stores `2`. The next page reads 2.
**Why it matters:** the best rank is the one thing that this phase keeps for the player (RANK-03), and Dawnwarden is lost to a single Wickhand. A stale tab does this with its first promotion, so more easily than with a high score.
**Fix:** read the stored rank again in `submit()`, in a try of its own, and write only when it is lower. That is one more read on the step of a promotion, never per step. Key and format stay. The high score has the same gap since Phase 6 (`src/game/high-score.ts:82-93`); that code is approved and older than this phase, so it goes to the backlog.

### R1-IN-01: Each place that assumes one ball

**File:** the table below
**Severity:** information. **Proven** for the first two rows, the others read.
**Issue:** all are right today, because the rules feed one ball at a time. Phase 11 brings a second one.

| Place | What it assumes |
|---|---|
| `GameSession.isMissionClockRunning()`, `game-session.ts` | With two balls in play and none held it says that the clock runs. Phase 11 wants a frozen timer during multiball, so the question needs one more condition. A ball on the plunger beside one in play does not stop it either |
| `Missions.onBallLost()` | Is called with the last ball. Losing one of two keeps the mission, which is what Phase 11 asks for; its comment "lives for a ball" then means "for a turn" |
| `Missions.onSwitch()`, the literal `saucerUse(false, ...)` | No lock is ever lit, and in multiball a catch would start a mission |
| `Missions.getHoldSteps()` | A catch in the step of a start is the catch that started it. One saucer makes that true. A locked ball has no fixed hold at all |
| `HudView`, the start message for 180 steps "for the whole hold" | The hold has a fixed length |
| `PresentationObserver.observe()`, `getOrbitAge() === 0` with `withdraw("orbit")` | At most one orbit is paid in a step. With two, one hum stays |
| `LampTracker.updateOrbits()` and `updateWarning()`, `lamps.ts` | A held ball, or one on the plunger, ends the award of an arrow, also when the other ball paid it |
| `goalOf()`, `lamps.ts` | One goal at a time: the saucer or the mission. Multiball has goals of its own |
| `playMissionGame()`, `playFullTable()` | `getBalls()[0]` is the ball. `checkLedger()` allows one ball |

The places Phase 9 listed (R1-IN-02 there) are still as they were.
**Fix:** none now. The list goes to Phase 11.

### R1-IN-02: Comment lines that ran out of their width when text was added

**File:** `src/game/game-session.ts:236`, `src/game/high-score.ts:8`, `src/game/table-targets.ts:55` and `460`, `src/harness/compose-game.ts:4`, `src/sandbox/presentation-observer.ts:84` and `197`, `src/ui/hud.ts:228`, `src/sandbox/presentation.determinism.test.ts:78`
**Severity:** information. **Read.**
**Issue:** 112 to 163 characters in files that wrap at 100. Prettier leaves comments alone. In `src/ui/hud.ts:386` a comment still says "the first update writes all three"; it writes up to eight cells and three attributes now.
**Fix:** wrap them, and say "all of them".

## Harness

### R1-WR-01: The recording of the approved game would not notice a broken mission clock, queue or count

**File:** `src/harness/full-table-game.ts:74-93` (`V11_MISSIONS_PARTS`) and `402-420` (the row)
**Severity:** WARNING. **Proven.**
**Issue:** the only thing `mission-game` stores about the missions is how many were started, completed and failed. Which mission runs, its hits, its time and the rank are in no column. `mission-game` was played against five versions of the engine, each broken in one place, and compared cell by cell:

| Broken on purpose | Rows that differ |
|---|---|
| The clock runs always, also in the saucer and on the plunger | none |
| No grace (4,800 counted steps for 5,040) | none |
| 2,400 and 1,200 counted steps | none |
| A failed mission stays at the head of the queue | none |
| 600 counted steps | from row 7037 on |

**Why it matters:** 10-14 records this game once and closes the set. Then Phases 11 and 12 show with it that a game with one ball has not changed (D-36), and Phase 11 changes just these places: the frozen clock and `saucerUse()`. After the set is closed no column can be added. The other tests of the clock do cover today's rules, but a Phase 11 that changes a rule changes those tests with it.
**Fix:** give the scenario columns of its own behind the parts: number of the mission, hits, steps left, whether it is in its grace, and the rank. `v1.1-targets` keeps its columns. A test plays the broken versions and wants a difference for each.

### R1-IN-03: A test still turns the plate 20 times

**File:** `src/game/ranks.test.ts:238`
**Severity:** information. **Read.**
**Issue:** `playTo3()` finishes Crank the Dynamo with 20 spins, the goal before play session 1, and Stoke the Coils with a written-out 10. It passes, because turns beyond the goal count for nothing.
**Why it matters:** with a higher count the test would fail in a place that says nothing about storage.
**Fix:** take the goals from `MISSIONS`.

### R1-IN-04: A test class exists four times

**File:** `src/game/missions.table.test.ts:69`, `src/game/saucer.table.test.ts:61`, `src/sandbox/cue-pipeline.test.ts:514`, `src/sandbox/game-e2e.test.ts:709`
**Severity:** information. **Read.**
**Issue:** `TableWithHits`, the real table that also reports hits no ball made, is written out in four files, three of them new in this phase. Each has its own way of building a `CollisionEvent`.
**Why it matters:** Phase 11 has to play every state against every event with two balls (criterion 4), and would write the fifth.
**Fix:** one file under `src/harness/`, used by all four.

### What was checked and holds

- **One definition of a hit.** `onSwitch` is called behind each award and nowhere else; the missions read no contact.
- **Endings.** `fail()` and `complete()` are the only ways out, and both end in `stop()`. Time-out, drain, tilt, give-up, a catch in the grace and a new game were followed by hand; none fires twice.
- **What outlives its ball or its game.** Each field names its lifetime, and the names are true. After a new game only the page's counters go on.
- **Ages.** No step number of one clock is compared with another one.
- **The switch.** `missionRules` reaches `countParts`, the tick, the listener and the best rank. All scenarios of the closed sets are built with it off, and a test looks at the option itself.
- **Allocation.** None per step in `Missions`, `Ranks`, `Saucer`, `TableTargets`, `GameSession` or `BonusTally`. The answers for the targets (`HoldRules`) are one object, built with the game.
- **Storage.** The stored text is matched before it becomes a number. Each access has its own try.
- **Limits of the players, floors of the shots.** Each one names its measured number, and the numbers are those of 10-MEASUREMENTS.md.
- **`check.mjs`** asks for every activity line that the new gates and probes print.
- **36 more whole games** of the aiming, saucer and bumpers players (seeds 201 to 212, 493,107 steps) with the real lamps attached: on each step no mission outside play, starts equal completions plus failures plus the running one, a hold of 180 just when a mission starts, the clock never faster than one per step, and no goal lamp in attract. 0 exceptions, 89 missions started, 35 completed, 4 out of time.
- **Hits without a ball in play.** Over 25 games the turning plate added a spin to Crank the Dynamo twice while the ball lay in the cup, one spin each. The clock stands then. That is the rule of D-07 (what scores counts) and a gift of one spin in 15.
