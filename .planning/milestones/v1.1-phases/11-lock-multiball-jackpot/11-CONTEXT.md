# Phase 11: Lock, Multiball & Jackpot - Context

**Gathered:** 2026-12-26
**Status:** Ready for planning
**Mode:** Interactive. Decisions marked *User* were chosen by the user on 2026-12-26, those marked *User, after the research* on the same day in answer to its open questions. The others are Claude's defaults, carried over from requirements, earlier phases or the v1.1 research. The user has seen some of them as text but has not confirmed them one by one.

<domain>
## Phase Boundary

The player clears the drop bank to light the lock, locks a ball in the saucer and launches a second one. That starts Double Dawn, a multiball with two balls, a ball save and a jackpot at the saucer that an orbit shot relights. Nothing the player does with a held or second ball may hang the game or break a replay.

Requirements: LOCK-01, MBALL-01 to MBALL-05, JACK-01. RANK-01 is checked again here, because the first jackpot of a game promotes.

Not in this phase: the finale First Light (Phase 12), a super jackpot (JACK-02), three or more balls, extra balls.

</domain>

<decisions>
## Implementation Decisions

Points, times and counts are starting values in `src/game/tuning.ts`, to be tuned by playing. Times are fixed steps at 120 Hz, never wall clock.

### Lighting the lock
- **D-01:** *User, after the research:* the first lock of a game lights with the second fallen target, each later one with the second cleared bank (LOCK-01, reworded). Fallen targets are counted over the whole game, not per ball, and the same target counts again after the bank has risen: that is the rule that was measured. A lit lock carries over to the next ball. A new game starts with no lock, no progress and the first lock ahead.
- **D-02:** *User:* the first of two banks is kept after a drain. The same holds for the first of the two fallen targets of the first lock. Lock progress lives for the whole game, and the lock lamp shows that one of two is done.
- **D-03:** *User:* a bank cleared during multiball pays its points and nothing else. Counting for the next lock starts at zero when multiball is over.
- **D-04:** One hit or bank clear can count for several things at once: its points, the mission Clear the Shutters and the lock. While the lock is lit, further targets and banks count for nothing but their points and the mission.
- **D-05:** *User:* a player who aims should reach multiball in about every second game. Research measures this with the scripted aiming player before any number is fixed. Measured in `11-RESEARCH.md`, question 1, 400 games per rule: a ball is locked in 17.8% of games with the full bank, in 31.0% with D-06, and in 65.8% with D-01 as it stands now. The user knows these numbers and chose the last.
- **D-06 [informational]:** Not used. It would have kept fallen targets down until the first lock is lit. It reached only 31.0%, so the user was asked again and chose the new D-01 instead. TARG-02 and the bank stay as shipped: the bank still rises for each new ball.

### Locking a ball and the second launch
- **D-07:** At the saucer the order is lock, then mission, then a plain catch (Phase 10 D-01). With a lit lock the catch locks the ball, also when a mission could be started or is running. During multiball a catch never starts a mission.
- **D-08:** The locked ball stays in the cup with no time limit, and a second ball is fed to the plunger. The player launches it by hand. The ball number does not change, and the bonus counters, inlane flags and tilt meter are not reset.
- **D-09:** The second ball gets no skill shot. It stays one per ball of the game.
- **D-10:** A ball save that is still running ends with the lock. The multiball save takes its place.
- **D-11:** Multiball starts when the second ball has left the chute. The saucer then sends off the first one with its usual warning and eject. A weak plunge that falls back changes nothing: the ball can be launched again and the first one stays held.

### Multiball save and relaunch
- **D-12:** The save runs for 10 s from the moment the second ball leaves the chute. It is armed once per multiball and never again by a returned ball. Within that time it saves any number of balls.
- **D-13:** *User:* a hidden grace of 2 s follows. The lamp goes out at 10 s, but a drain in the next 2 s is still saved.
- **D-14:** *User:* the center post stays down during multiball. Every saved ball drains and comes back through the chute; there is no kickback.
- **D-15:** *User:* a saved ball is launched automatically with a full plunge. That is the route approved in Phase 9: left orbit, left inlane, left bat after about 2.6 s. It is the same every time, with no random part.
- **D-16:** Never feed or launch while another ball is in the chute. Saved balls wait in a queue and come one at a time. A ball that was saved in time is owed to the player, even if the save runs out while it waits. One exception, for launching only: when two balls both lie still in the chute, the upper one goes first, because the lower one cannot get out (`11-RESEARCH.md`, question 5). Feeding keeps the rule without exception.
- **D-17:** Once the save and its grace are over, there is no further save for this ball of the game.
- **D-43:** *User, after the research:* a ball in play that falls back into the chute during multiball starts by itself with a full plunge, like a saved ball. It costs nothing and does not use the save. The second ball before the start of multiball is still launched by hand (D-08, D-11).

### Jackpot
- **D-18:** The jackpot is lit as soon as multiball starts. It is scored by a catch in the saucer, and a paid orbit on either side relights it. The orbit rule is the one from Phase 9 (D-11 there); there is no second definition.
- **D-19:** *User:* it pays 40,000 and grows by 20,000 with each jackpot of the same multiball. Each new multiball starts at 40,000 again. There is no upper limit, unless the scripted players show that one is needed (D-32).
- **D-20:** *User:* a ball that scores a jackpot is held for the usual 1 s, with the usual warning. A catch with an unlit jackpot is a plain catch with the same hold. Every catch still pays its 2,500 on top, and the message names only the jackpot.
- **D-21:** The first jackpot of a game promotes by one rank through `Ranks.onJackpot()`. RANK-01 is checked again with it.

### End of multiball
- **D-22:** Draining one of two balls after the save costs nothing: no bonus, no ball number, no loss of the mission. It sounds and looks lighter than losing the ball. Multiball then ends, and play goes on with the ball that is left. The turn ends with the last ball.
- **D-23:** *User:* a jackpot that is lit at that moment blinks for about 3 more seconds and can still be collected. An orbit no longer relights it. These 3 s stand still while the ball that is left is held.
- **D-24:** Two balls that drain on the same step are both handled, in ascending id order. During the save both come back; after it the turn ends once.

### Missions during multiball
- **D-25:** A running mission goes on: its shots count, and it can be completed and promote. Its timer is frozen from the lock until multiball is over. `isMissionClockRunning()` says yes today with two balls in play and none held, so it needs a further condition.
- **D-26:** *User:* afterwards the timer continues with what was left, but at least 10 s. This also holds for a mission that was in its hidden grace when the ball was locked.

### Tilt, game over and restart
- **D-27:** *User:* a tilt while a ball is locked costs the lock, like the bonus and the mission. The locked ball is ejected without points and drains. The next lock needs two banks. Lock progress and a lit but unused lock are not touched by a tilt.
- **D-28:** After a tilt the turn ends when all balls are gone, by the drain or by ball search. That includes a ball that waits on the plunger or in the queue: nothing is fed any more after a tilt. Every way out has to stay within the limit of 1,200 steps from a tilt with a held ball to the next serve, or the limit is changed with a reason.
- **D-29:** A table test plays every state (playing, tilted, bonus, game over) against every event (catch, drain, both drains, tilt, start) with no, one and two balls, held ones included. A watchdog in the soak proves that a game always reaches its end when nobody but the launcher acts. Two rules hold on every step: the balls in the world are the balls in the ledger, and the bonus never shows with a ball in play.

### Two balls on one table
- **D-30:** The two balls collide with each other everywhere, and a ball in play bounces off a ball in the cup. Today a held ball is taken out of the simulation (`holdBall()` calls `setActive(false)`), so a second ball would roll straight through it. Research finds a way that leaves games with one ball bit-identical. A ball that meets an occupied cup is not caught and scores nothing.
- **D-31:** The first wave is groundwork that nobody can see: kicks and sensor cooldowns per ball, orbit flag and target sweep per ball, a feed path of its own for an extra ball, drawing matched by ball id, and a soak with two balls. Games with one ball stay bit-identical before the first rule of multiball lands. The places are listed in the ledgers of Phases 9 and 10. The row "whose turns a turning plate pays" is settled here with its failing test. — **Reversibility:** costly — every rule of this phase and the finale read the per-ball state afterwards.

### Proving it
- **D-32:** The scripted players are measured again with 400 games each, and `REFERENCE` gets the new numbers. Aimed play has to beat doing nothing and repeating one shot. Look above all at the player who only shoots the saucer (589,000 against 380,000 per game in Phase 10). If a value has to change for this, tell the user the number.
- **D-33:** The rules of this phase sit behind one switch in `composeGame()`, like `missionRules`. With it off, the closed sets `v1.1`, `v1.1-targets` and `v1.1-missions` stay bit-identical. No recording and no approved value is written over. — **Reversibility:** costly — Phase 12 proves its changes the same way.
- **D-34:** `v1.1-targets` and `v1.1-missions` get an element list of their own in the groundwork wave, before any new element. Do it even if this phase adds none, so that it is not handed on a third time.
- **D-35:** After the user's approval one new set is recorded. It has to contain a lock, a ball-to-ball hit and a jackpot, assert that it does, and be bit-identical at 60, 120 and 144 Hz.
- **D-36:** Frame cost is measured in the browser at the busiest moment: both balls in the bumpers, a jackpot, all lamps, at pixel ratio 1 and 2. At pixel ratio 2 it is already over the 144 Hz limit (99th percentile 8.04 ms against 6.9 ms). First look for savings. If it stays over the limit, the user decides whether to accept it.
- **D-37:** A jackpot sound is never cut off by bumpers, tested with both balls in the bumpers.

### Status line
- **D-38:** *User:* the tilt `WARNING` moves up, right behind `NEW HIGH SCORE`. Only `TILT` and `NEW HIGH SCORE` stand above it. A covered message shows again for what is left of its time. The order at `StatusCode`, the table in the UI contract and the tests of the order change together. This closes E-1 of the Phase 10 UI review.
- **D-39:** New messages (ball locked, multiball, jackpot with its value, jackpot lit) stay within 23 characters. The UI contract gives them their places below `WARNING`. The message that tells the player to launch the second ball must be readable for as long as that ball waits.

### Process
- **D-40 [informational]:** `/gsd-ui-phase 11` comes before planning: lock and jackpot lamps with their own color and shape, the look and sound of Double Dawn, new messages.
- **D-41 [informational]:** The user plays twice, as in Phases 9 and 10: once when lock, multiball and jackpot work, to judge feel, frequency and values, and once at the end with everything in, at 60 and 144 Hz. Neither answer may be filled in automatically.
- **D-42 [informational]:** Review rounds are capped when planning. Every finding is fixed, rejected with a reason or handed to a named phase before the phase closes.

### Claude's Discretion
- How the held ball becomes solid (D-30), as long as games with one ball stay bit-identical.
- What happens to the lit time of the spinner while one ball is held and the other is in play. Suggested: it stands still only when no ball is in play.
- Whether lock, multiball and jackpot are one module or several. They stay out of `GameSession` as far as possible, like the missions, and multiball is a count of balls, not a new `GameState`.
- Sounds, lamps, particles and shake within the voice pool, the 2 Hz blink limit and reduced motion. The UI contract settles them.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope and requirements
- `.planning/ROADMAP.md`, "Phase 11: Lock, Multiball & Jackpot" — goal, success criteria, planning notes; also the Phase 12 notes, because the finale reuses multiball and jackpots
- `.planning/REQUIREMENTS.md` — LOCK-01, MBALL-01 to 05, JACK-01, RANK-01, TARG-02 (D-06) and Out of Scope

### Handed over by earlier phases
- `.planning/phases/10-missions-ranks/10-REVIEW-LEDGER.md`, "Handed on to later phases" — every row owned by Phase 11
- `.planning/phases/10-missions-ranks/10-REVIEW-ROUND1.md`, R1-IN-01 — each place in missions, lamps and HUD that assumes one ball
- `.planning/phases/09-new-targets/09-REVIEW-LEDGER.md`, "Handed on to later phases" — places in the targets that assume one ball, and R2-IN-01 in full with its failing test and fix
- `.planning/phases/08-smaller-ball-table-refit/08-REVIEW-LEDGER.md` — a second ball needs a reset of the ball save, the chute stacks two balls, balls that touch move each other
- `.planning/phases/10-missions-ranks/10-CONTEXT.md` — D-01, D-07, D-10, D-11, D-13, D-18, D-20, D-22, D-24, D-34 and D-37 still hold
- `.planning/phases/09-new-targets/09-CONTEXT.md` — D-05, D-10, D-11, D-13, D-16, D-17, D-19, D-20, D-23 and D-25 still hold

### Look and sound
- `.planning/phases/10-missions-ranks/10-UI-SPEC.md` — lamp, sound and copy contracts, and the status order that D-38 changes
- `.planning/phases/10-missions-ranks/10-UI-REVIEW.md` — E-1, the `WARNING` finding
- `.planning/phases/10-missions-ranks/look/LOOK.md`, "What a frame costs" — how to measure for D-36, with all numbers so far

### Measurements
- `.planning/phases/10-missions-ranks/10-MEASUREMENTS.md` — the scripted players and the form of their check that the user chose
- `.planning/phases/09-new-targets/09-MEASUREMENTS.md` — rates for targets, orbits and the saucer

### Research for v1.1
- `.planning/research/FEATURES.md`, "Lock, multiball and jackpot" and "Stacking rules" — conventions. Where it differs from this file (0.5 s jackpot hold, third jackpot pays double), this file wins
- `.planning/research/PITFALLS.md`, Pitfalls 6, 7, 11, 13, 14 and 17 to 19 — one-ball assumptions, held ball at the end of a turn, two balls in the chute, shared kicker slot, insertion order, multiball save, farming, voices. Its advice to keep a lock after a tilt and to cap the returns is overruled by D-27 and D-12
- `.planning/research/ARCHITECTURE.md`, Part 3 and "Multiball" in Part 4 — written on v1.0 code, so check names and line numbers. Its flow, in which the second ball also enters the saucer, is not the one of this phase

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/game/ball-ledger.ts`: four places, the roles `plunger`, `inPlay` and `held`, and drain reports per ball taken in ascending id. The drain list the roadmap asks for is largely there
- `saucerUse(lockLit, missionReady)` in `src/game/missions.ts`: the order is built and tested, but `onSwitch()` passes `false` for the lock
- `Ranks.onJackpot()` in `src/game/ranks.ts`: built and tested, not called by anything yet
- `src/game/saucer.ts`: one ball at a time, with a choice of hold length per catch. It has no hold without an end yet, and the hold must be longer than the warning
- `src/game/ball-save.ts`: a pure module with one save per arm. The multiball save is a second mode or a module of its own
- `src/harness/mission-players.ts` and `mission-scores.ts`: the scripted players for D-05 and D-32

### Established Patterns
- Listeners record, `service()` writes to the world, presentation only reads getters
- Pure rule modules on the step clock; each piece of state names its lifetime: ball, game or stored
- No random source, nothing allocated per step or frame, text only through `textContent`
- Two balls added in the other order play a different game, so the order of feeding has to be fixed

### Integration Points
- `GameSession`: `feedBall()` is separate from `serveBall()` already. `service()` sends every saved ball through `backstop()` and `reServe()`, `tick()` runs the save on `activeBallId` alone, and there is one `kickedBall`
- `src/game/reactive-elements.ts`: one `pendingBall` and one `armedAtStep` per element, shared by all balls
- `src/game/table-targets.ts`: `launching` and `followLaunch()` follow one launch
- `src/render/interpolate.ts`: pairs balls by place and checks the id, so the ball that is left after a drain is drawn without interpolation for one frame
- `src/render/lamps.ts`: `LAMP_COUNT` is 19; `goalOf()` allows one goal at a time
- Harness: `soak.ts`, `full-table-game.ts`, `mission-players.ts` and others read `getBalls()[0]`, and `checkLedger()` allows one ball
- `composeGame()` in `src/harness/compose-game.ts`: the place for the new switch (D-33)

</code_context>

<specifics>
## Specific Ideas

- The multiball is called Double Dawn. The theme is a dark relay station whose lights come back on, so its start should feel like two sunrises rather than an alarm.
- The feel rule from v1.0 stands: "heavy, not floaty". That goes for two balls that hit each other as well.

</specifics>

<deferred>
## Deferred Ideas

None came up in the discussion. Already placed elsewhere: super jackpot (JACK-02) and extra ball (XBALL-01) under Future Requirements, First Light and higher mission values in Phase 12.

</deferred>

---

*Phase: 11-Lock, Multiball & Jackpot*
*Context gathered: 2026-12-26*
