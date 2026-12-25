# Phase 10: Missions & Ranks - Context

**Gathered:** 2026-12-25
**Status:** Ready for planning
**Mode:** `--auto`. Claude picked the recommended option for every question. The user has not confirmed any decision below that does not name an earlier source.
**Decided by the user:** 2026-12-25, after this file was written, in the words "Keep the key and the session": the high-score key stays (D-41) and so do the play sessions (D-40).
**Adjusted after research:** 2026-12-25, by Claude, from the measurements in `10-RESEARCH.md`: D-08, D-10, D-11, D-20, D-26, D-29 and D-37. D-22 got its exception with the UI contract. Where the research file quotes an older wording, this file wins.

<domain>
## Phase Boundary

The player always has a goal. A shot into the saucer starts one of four timed missions, the table and the HUD show what to shoot, and completed missions raise the player through five ranks that multiply the end-of-ball bonus. The best rank is kept in the browser.

Requirements: MISS-01 to MISS-06, RANK-01 to RANK-03, BONUS-01.

Not in this phase: lighting the lock, second ball, jackpot (Phase 11); the finale (Phase 12). The jackpot's promotion exists here only as a tested input.

</domain>

<decisions>
## Implementation Decisions

Points, times and counts are starting values in `src/game/tuning.ts`, to be tuned by playing. Times are fixed steps at 120 Hz, never wall clock.

### Starting a mission
- **D-01:** What a catch does is decided in one function, in a fixed order: lock, then mission, then a plain catch. The lock is never lit in this phase. Every catch still pays its 2,500.
- **D-02:** The saucer is lit from the first ball. A catch while it is lit starts the next mission at once, also when that catch ends the skill shot. There is no selection and no qualifying step.
- **D-03:** The queue starts as Stoke the Coils, Crank the Dynamo, Clear the Shutters, Trace the Cable. A completed mission leaves it, and a failed one goes to the back. The order survives a drain and starts afresh with a new game.
- **D-04:** When all four are done, the queue fills again in the first order, so there is still a goal. Repeats pay points but no promotion.
- **D-05:** The ball is held for about 1.5 s when a mission starts, so that its name can be read. Every other catch keeps the 1 s the user approved: `SAUCER_HOLD_STEPS` stays 120 and the longer hold is a value of its own. The warning before the eject stays 0.5 s. Check the longer hold against the 1,200 steps that may pass between a tilt with a held ball and the next serve (425 are used today).
- **D-06:** A catch while a mission runs is a plain catch. It stops the clock for the hold and changes nothing else.

### What counts
- **D-07:** Only what scores counts, through the same switch report the score uses: a bumper hit, a paid turn of the spinner, a target that falls, a paid orbit. There is no second definition of a hit. One shot can count several times (three targets are three).
- **D-08:** Goals start at 10 bumper hits, 20 spins, **2 targets** and 3 orbits. MISS-02 says about 5 targets, but only 1 of 707 measured starts reached 5; 12 to 31% reach 2. The user was told this number on 2026-12-25 and has not answered. The first play session asks about it, and MISS-02 is reworded only after that answer. 20 spins stay, though a player who does not aim finishes them in 8% of starts; 15 is the fallback if the first play session finds them too hard. The bank stays as it stands when Clear the Shutters starts.
- **D-09:** Research measures how often each mission can be finished by aimed play, before the counts are fixed. There is reason to doubt some of them: of 144 starts per bat, 19 pay the right orbit and 12 the left; 11% of right-bat flips drop a target; and the bot's ball lasts about 12 s against a 40 s timer. A count may be lowered to make a mission possible. Report each change to the user with its number.

### Timer and endings
- **D-10:** Each mission has 40 s. The clock starts when the saucer sends the ball off. It stands still while the ball is held, on the plunger, or in the chute after a ball save, and runs again when the ball clears the chute, the same test that starts the ball save. A ball in play that drops back into the open chute keeps its role until it rests, so the clock runs on for about 1.1 s there. That is accepted.
- **D-11:** "Held" is read from the ball's role in the ledger, not from the saucer. There are two questions to the ledger. "Is a ball held" stops the spinner's lit time, which settles that row of the Phase 9 ledger. "Does the mission clock run" (a ball is in play and none is held) also stops on the plunger and in the chute; the spinner's light runs on there, as Phase 9 decided. Phase 11 can then freeze the mission clock with the same input.
- **D-12:** One tick per second sounds in the last 5 s. At zero a hidden grace of 2 s follows: the display shows 0, and shots still count and can complete the mission. A catch during the grace ends the old mission as failed and starts the next one.
- **D-13:** Time-out, a lost ball, a tilt and a ball given up by ball search all end the mission as failed. It costs the progress and nothing else, and the saucer is lit again at once. A ball save, by kickback or re-serve, keeps the mission, its progress and its time. A completion on the same step as the drain counts.
- **D-14:** Every mission is driven to each ending in a test: completion, time-out, drain, tilt, give-up, game over. The state must be idle afterwards, and a second game must start clean. Each piece of new state names its lifetime: ball, game or stored.

### Showing what to shoot
- **D-15:** The table comes first and text only names the goal. Each mission shot gets an insert of its own next to it (bumpers, spinner, bank, both orbits, saucer), all in one new color and one shape that mean "shoot this". They blink at the existing 2 Hz. The lamps from Phase 9 keep their meaning and are not reused, because the spinner bolt already blinks when its light runs out.
- **D-16:** At most one goal blinks at a time: the saucer's insert when a mission can be started, or the shots of the running mission. Trace the Cable blinks both orbits.
- **D-17:** Mission name, count and time left get a row of their own with a fixed height, never the status line. In play the row is never empty: without a mission it reads `SHOOT THE SAUCER`. Time is shown in whole seconds, rounded up.
- **D-18:** The status line and screen readers get only the start, completion, rank-up and failure of a mission, never the count or the clock. Texts stay within 23 characters. `MISSION DONE 125,000` fits, `MISSION COMPLETE 125,000` does not.
- **D-19:** The rank is always visible during play. After a game the HUD shows the rank reached and the best rank. Before the first game it shows the best rank, if there is one above Stowaway.
- **D-20:** The new lines must not widen the side panel, because its width decides between side and bar layout. They make it higher (about 382 px), so the choice of layout looks at the height as well. The bar grows by one row at most and keeps its height in every state. Nothing clips or covers the table at 320, 345 and 375 px, tested with the longest mission, rank `DAWNWARDEN`, an 8-digit score and `MUTED` showing.

### Payoff, points and ranks
- **D-21:** A mission pays 50,000 plus 25,000 for each different mission already completed in this game, so 50,000 to 125,000. A repeat pays 50,000.
- **D-22:** Points, fanfare, lamp sweep and rank-up start on the same step. The rank text follows the completion text in the status line. The fanfare ranks highest in the voice pool, and only one headline sound plays at a time. One exception: the high-score sound after the last ball always plays, because the user has approved it, even if a fanfare is still ringing.
- **D-23:** The lamp sweep goes once around the table in about 1 s, each lamp once and without strobing. Failure is quiet: a short low sound and `TIME UP`, or nothing extra when the ball is lost.
- **D-24:** Ranks are Stowaway, Wickhand, Lampwright, Skykeeper, Dawnwarden. The first completion of each mission promotes by one, and so does the first jackpot of a game. The ladder stops at Dawnwarden and never goes down within a game.
- **D-25:** The best rank gets its own key, `flippers.bestrank.v1`, read and written with the same guards as the high score. Anything but a known rank counts as none. It is saved at the promotion and not at game over, so closing the tab does not lose it. — **Reversibility:** costly — renaming the key or its format later drops every saved rank unless code reads the old one.

### End-of-ball bonus
- **D-26:** The total is multiplied by the rank at the drain, 1x to 5x. The multiplier has its own row above TOTAL from 2x on, so there is no multiplier row at Stowaway. A tally there still gets longer when the ball earned one of the rows of D-27: at most 456 steps with every row and the multiplier, against 264 today. A bat press skips it as before. A tilt still forfeits everything.
- **D-27:** Targets, spins and orbits join the bonus as rows of their own, shown only when the ball had any: 1,000 per target, 100 per spin, 2,000 per orbit.
- **D-28:** The row `BANKS` means the three top lanes and is renamed, because the table now has a drop bank. The UI contract picks the word.

### Inherited look findings
- **D-29:** Bar layout: 06.4 IN-01 (score and Mute overflow below about 345 px, and after a game with an 8-digit score at 345 and 375 px too, because the high score shares Mute's column), the bar hint at 320 and 345 px (measured: it fits, so only a test is needed), and 06.4 WR-01 (the boot-call test that proves nothing) are settled with the new HUD rows.
- **D-30:** UI-06: a short landscape window gets a narrow HUD column beside the table, not a bar above it, so the table can use the full height.
- **D-31:** UI-07: the FPS readout shows only with `?debug=1`.
- **D-32:** UI-08: the ring of a saucer catch runs from 0.18 to 0.36 m in a lighter blue, with the distance to the raised bats checked again. UI-09: with reduced motion, a lit spinner that turns gets an outline just outside its teal one.
- **D-33:** The user approved the look that D-30 to D-32 change. Show each before and after at the last play session.

### Proving that approved play still holds
- **D-34:** The rules of this phase, the new bonus rows and the longer hold included, sit behind one switch in `composeGame()`, like `targetRules`. With it off, both closed sets of recordings stay bit-identical. No recording, stored table or approved value is written over. — **Reversibility:** costly — Phases 11 and 12 prove their changes the same way.
- **D-35:** Inserts are lamps, not table elements, so `TABLE_SPEC` does not change here. The task of giving the set `v1.1-targets` its own element list goes on to Phase 11, as the Phase 9 ledger allows. If a plan does add an element, that task comes first.
- **D-36:** After the user's approval a new set is recorded once: a whole game with a mission completed, one failed, a rank-up and a multiplied bonus. Phases 11 and 12 need it to show that a one-ball game has not changed.
- **D-37:** Scripted players check the points: one that does nothing, one that repeats a single shot and one that aims at the lit shot. The aiming one must score clearly more per game than the idle one and the one that only shoots bumpers, and the idle one must hardly ever complete a mission. A player who only shoots the saucer scores more per game (606,000 against 367,000), because the ball comes back under control and lasts longer; it does so today as well. Against that player the check compares points per minute in play, where the two are about equal. The rules do not change for it in this phase. Name it to the user at the first play session, and look at it again in Phase 11, when the jackpot comes to the saucer.
- **D-38:** Frame cost is measured again with all inserts blinking. At pixel ratio 2 it is already over the 144 Hz limit (8.04 ms against 6.9 ms), and Phase 11 owns that. This phase must not add noticeably to it.

### Process
- **D-39 [informational]:** The UI contract (`/gsd-ui-phase 10`) comes before planning, as the roadmap asks.
- **D-40 [informational]:** *Confirmed by the user, 2026-12-25.* The user plays twice: once when missions, HUD and ranks work, to judge counts, timers and whether it is clear what to shoot, and once at the end with everything in, at 60 and 144 Hz. Neither answer may be filled in automatically. An automatic chain stops there and waits for the user's own words.
- **D-41 [informational]:** *User decision, 2026-12-25:* the high score keeps its key, `flippers.hiscore.v1`. It is not asked again at a play session. An old record is simply beaten, and jackpots will move the scale again in Phase 11.
- **D-42 [informational]:** Review rounds are capped when planning. Every finding is fixed, rejected with a reason or handed to a named phase before the phase closes.

### Claude's Discretion
- Insert shape, color and exact places, the layout of the new HUD rows, and message wording within 23 characters. The UI contract settles them within D-15 to D-20.
- Sound recipes for start, tick, completion, rank-up and time-out, within the 16-voice pool.
- What the lamp sweep looks like with reduced motion.
- How the mission engine is split into modules, as long as it stays out of `GameSession` and has no world, clock or random source.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope and requirements
- `.planning/ROADMAP.md`, "Phase 10: Missions & Ranks" — goal, success criteria, planning notes; also the phase-close rule and the Phase 11 and 12 notes, which build on this phase
- `.planning/REQUIREMENTS.md` — MISS-01 to 06, RANK-01 to 03, BONUS-01, Out of Scope and Open Decisions

### Research for v1.1
- `.planning/research/FEATURES.md`, "Missions", "Lamp language", "Rank ladder" and "Stacking rules" — conventions and starting values
- `.planning/research/PITFALLS.md`, Pitfalls 12, 18, 19 and 20 — missions that never end, farming, sound masking, HUD overload
- `.planning/research/ARCHITECTURE.md`, Part 4 — pure engine with missions as data, best-rank storage. Written on v1.0 code, so check names and line numbers

### What Phase 9 left
- `.planning/phases/09-new-targets/09-REVIEW-LEDGER.md`, "Handed on to later phases" — every row owned by Phase 10
- `.planning/phases/09-new-targets/09-CONTEXT.md` — D-10, D-11, D-16, D-19, D-21, D-23 to D-25 and D-27 still hold
- `.planning/phases/09-new-targets/09-UI-SPEC.md` — lamp, sound and copy contracts the new parts have to fit
- `.planning/phases/09-new-targets/09-UI-REVIEW.md` — V-1 (UI-08) and E-1 (UI-09) with proposed fixes
- `.planning/phases/09-new-targets/09-MEASUREMENTS.md` — orbit, target and saucer rates, ball times

### Older open rows
- `.planning/phases/08-smaller-ball-table-refit/08-UI-REVIEW.md` — UI-06 and UI-07
- `.planning/milestones/v1.0-phases/06.4-address-tech-debt-narrow-viewport-hud-sling-face-rim-d-13-wo/06.4-REVIEW.md` — WR-01 and IN-01
- `.planning/milestones/v1.0-phases/06.4.1.1-address-tech-debt-ready-only-bar-hint-11px-type-06-4-1-re-ve/` — UI review, bar hint at 320 and 345 px

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `RuleHooks.onSwitch` and `SessionTargets` in `src/game/game-session.ts`: the switch stream and the calls for serve, re-serve, lost ball, tilt and game over. A mission engine needs no new event path
- `src/game/saucer.ts`: takes its hold length in the constructor. It has to become a choice per catch
- `src/game/high-score.ts`: the guarded storage pattern for the best rank
- `src/game/bonus.ts`: counters, tally and closed-form schedule, built for at most three rows; `index.html` has three row slots
- `src/render/lamps.ts`: a lamp is one more row (`LAMP_COUNT` is 13). The attract chase is a model for the sweep
- `HudView` in `src/ui/hud.ts`: write-on-change lines and the status priority list

### Established Patterns
- Listeners record, `service()` writes to the world, presentation only reads getters
- Ages in step ends, never step numbers, are passed between modules with their own clocks
- No random source, nothing allocated per step or frame, text only through `textContent`
- The voice pool has three ranks; the lowest and then the oldest is dropped first

### Integration Points
- `composeGame()` in `src/harness/compose-game.ts` is the only place where rules are wired. Step order is contacts, reactive elements, targets, session
- `CueKind` is a closed list that has to reach the recipes, the observer and the tests
- `applyView()` in `src/sandbox/main.ts` measures the HUD at boot and on resize only, so every new line needs its final size from the start
- `approved-table.test.ts` compares every existing value in `tuning.ts`. New ones may be added

</code_context>

<specifics>
## Specific Ideas

- The theme is a dark relay station whose lights come back on. Completing a mission should feel like that: lamps coming on, one after the other.
- The feel rule from v1.0 stands: "heavy, not floaty". Nothing here may change how the ball, bats or saucer move, apart from the longer hold at a mission start.

</specifics>

<deferred>
## Deferred Ideas

- A column of rank lamps, or one lamp per finished mission, on the playfield. A nice fit for the theme, but no requirement asks for it and it adds to the frame cost.
- Lock before mission at the saucer, and the first-jackpot promotion: connected in Phase 11, where RANK-01 is checked again.
- Its own element list for the set `v1.1-targets`: Phase 11 (D-35).
- Higher mission values after the finale: Phase 12.

</deferred>

---

*Phase: 10-Missions & Ranks*
*Context gathered: 2026-12-25*
