# Phase 12: First Light Finale - Context

**Gathered:** 2026-12-30
**Status:** Ready for planning
**Mode:** `--auto`. Claude picked the recommended option for every question. Only D-26 is a decision of the user (2026-12-28, at the close of Phase 11). The user has not confirmed any other decision below that does not name an earlier source.

<domain>
## Phase Boundary

A player who reaches the top rank, Dawnwarden, can start First Light at the saucer: about 45 seconds with two balls and a full ball save, in which every main shot scores a jackpot. Afterwards the missions start afresh with higher values and play carries on. A game that never gets there plays exactly as before.

Requirement: FINAL-01. The phase also settles what `11-REVIEW-LEDGER.md` handed to it: two lamps, three looks and the frame time.

Not in this phase: a super jackpot (JACK-02), three or more balls, extra balls, an easier way to the top rank, new parts on the table.

</domain>

<decisions>
## Implementation Decisions

Points, times and counts are starting values in `src/game/tuning.ts`, to be tuned by playing. Times are fixed steps at 120 Hz, never wall clock.

### Reaching and starting First Light
- **D-01:** First Light is lit on the step on which the player reaches Dawnwarden, and stays lit until it is started. A lost ball and a tilt do not put it out. A new game starts without it.
- **D-02:** At the saucer First Light comes before lock, jackpot, mission and plain catch. It is offered only while no ball is locked, no multiball runs and no last chance is open. Until then it waits, and the order of 11 D-07 holds. So a jackpot in its last chance can still be collected, and a lit lock stays lit for later.
- **D-03:** It starts like a multiball (11 D-08 to D-11). The catch pays its 2,500 and keeps the ball in the cup with no time limit. A second ball goes to the plunger, and the player launches it by hand. First Light starts when that ball has left the chute, and then the saucer sends off the first one. The ball number stays, there is no skill shot, a running ball save ends, and a weak plunge that falls back changes nothing.
- **D-04:** A mission that still runs at that catch ends with it: no points, no `TIME UP`, no sound of failure. This can happen only when a jackpot brought the last promotion while a mission was running.
- **D-05:** After First Light the player can earn it again by completing all four missions once more, at their higher values. Jackpots do not count for that.

### The 45 seconds
- **D-06:** First Light lasts 45 s (5,400 steps) from the step on which the second ball leaves the chute. The clock runs while any ball is in play, also when the other one is held. It stands while none is in play, so waiting for returned balls costs no time.
- **D-07:** The ball save covers the whole time, for any number of balls. Saved balls come back through the chute and start by themselves, and the center post stays down (11 D-14 to D-16, D-43).
- **D-08:** A hidden grace of 2 s follows the zero on the display. Balls are still saved in it, and main shots still pay. It uses the same clock as D-06.
- **D-09:** The main shots are the left orbit, the right orbit, each drop target that falls, and a catch in the saucer. They are the scored switches that exist already (10 D-07), with no second definition. Bumpers, slings, lanes and spinner turns pay their usual points and no jackpot.
- **D-10:** Each main shot pays a jackpot of 75,000 on top of its usual points. All of them are lit the whole time and nothing has to be lit again. The value does not rise. Two main shots on one step both pay.
- **D-11:** These jackpots promote nobody and do not move the value of Double Dawn's jackpot (11 D-19).
- **D-12:** No mission can start, and targets and banks count for no lock. The bank stays as it stands at the start and rises after a clear as always. A catch holds the ball for the usual 1 s with the usual warning.
- **D-13:** One tick per second sounds in the last 5 s, as in a mission.

### The end
- **D-14:** First Light ends on time, when the grace of D-08 is over. The bats stay alive and both balls stay in play. The player sees what all its jackpots paid together.
- **D-15:** Two balls that are left play on as an ordinary Double Dawn without a save. The jackpot is unlit, an orbit lights it, and the first one is worth 40,000. It ends at one ball, with the last chance of 11 D-22 and D-23. The start of Double Dawn is not shown or sounded again. This way no new state with two balls is needed.
- **D-16:** On the step of the end the missions start afresh: none is completed, and the queue is in its first order. The rank stays at Dawnwarden.
- **D-17:** From then on missions pay double for the rest of the game: 100,000, plus 50,000 for each different one completed since, so up to 250,000. A repeat pays 100,000. A second First Light does not raise them again.
- **D-18:** A tilt between the catch and the end costs First Light, as it costs a lock (11 D-27). All balls drain, a held one is ejected without points, and the missions start afresh as in D-16 and D-17. It has to be earned again by D-05. The limit of 1,200 steps from a tilt to the next serve holds.
- **D-19:** A new game after any of this starts clean: no First Light, first mission values, first lock ahead.

### Seeing and hearing it
- **D-20:** While First Light is lit, the table and the text both say so for as long as it is lit. The saucer has a sign for it in place of the mission's goal lamp.
- **D-21:** During First Light the whole table is lit. The four main shots stand out with a mark of their own, because the rays exist only at the saucer. Lamps that promise something (spinner bolt, save ring, suns, rays) go on telling the truth. The start lights the table lamp by lamp, and the end puts it out again.
- **D-22:** The mission line shows the name, the number of jackpots so far and the time left in whole seconds. While the player has to launch the second ball, a message says so for as long as that ball waits, and the time stands (11 D-39).
- **D-23:** New messages stay within 23 characters and get their places in the status order of 11 D-38. `TILT`, `NEW HIGH SCORE` and `WARNING` stay on top.
- **D-24:** Start and end have a sound of their own. The jackpot keeps its sound and is never cut off by bumpers. 12 of the 16 voices are of high rank already, so the new sounds have to fit into what is left.

### Inherited from Phase 11
- **D-25:** The inherited fixes (D-26 to D-29) come in plans of their own, before the finale. If the finale is cut, they stay.
- **D-26:** *User, 2026-12-28, "Fix in Phase 12":* no orbit arrow comes on more than three times in a second, whatever comes together, the light of a bat touch included. The limit is set in one place, where the level of the arrow is set. The lights of First Light keep the same limit.
- **D-27:** The lap of light after a completed mission ends with a tilt that ends the turn on its own step. The fix is written down in `11-REVIEW.md`, WR-01.
- **D-28:** What to shoot in Double Dawn stays readable while a mission runs (UI-01): the status line keeps `JACKPOT LIT n` while the jackpot is lit and `SHOOT AN ORBIT` while it is not, below every message about an event.
- **D-29:** The payoff of a jackpot gets bigger (UI-02), in Double Dawn too, and it shows at the shot that paid. It must still be seen at 812x375.
- **D-30:** The plunger of a ball that starts by itself stays as it is (UI-08, UI-09). A longer pull needs a longer rest before the start, and that would change every game with two balls, against success criterion 3. The user hears this at the play session. If they want it longer, First Light alone can get a longer rest.

### Proving it
- **D-31:** The rules sit behind one switch in `composeGame()` that also needs `lockRules`. It is off by name in the four closed sets `v1.1`, `v1.1-targets`, `v1.1-missions` and `v1.1-multiball`, and those stay bit-identical. No recording and no approved value is written over. — **Reversibility:** costly — the recordings and the scripted players of all later work name this switch.
- **D-32:** Seeded games that never reach Dawnwarden are the same step for step with the switch on and off (success criterion 3).
- **D-33:** No part is added to the table: `TABLE_SPEC`, ball, bats and kicks do not change.
- **D-34:** The table of states and events in `multiball.table.test.ts` gets the new states: First Light lit, ball held for it, running, in its grace, and the two balls after it. Each is played against catch, drain, both drains, tilt, start and give-up. The watchdog proves that such a game reaches its end.
- **D-35:** The scripted players are measured again with 400 games each, and the three limits of 11 D-32 still hold. Games that begin at Dawnwarden show how many jackpots and points one First Light brings.
- **D-36:** An aiming player should take clearly more from First Light than from a Double Dawn, which brought 1.83 jackpots on average. If not, the value of D-10 changes, and the user is told the number. The way to the top rank is not made easier: 33 of 400 aiming games end at Dawnwarden today.
- **D-37:** After the user's approval one new set is recorded, from a game that reaches Dawnwarden by its own play. It contains the start, jackpots from at least three of the four main shots, a saved ball, the end on time and a mission started afterwards. It asserts that it does, and it is bit-identical at 60, 120 and 144 Hz.
- **D-38:** Frame time is measured on a quiet computer at pixel ratio 1 and 2: the busiest moment of First Light and the one still owed from Phase 11 (`multiball-busiest`). The light of D-21 uses the cheapest picture that looks right. If the time is over 16.7 ms (60 Hz) or 6.9 ms (144 Hz), or no quiet moment comes, the user decides, and no document says that a limit is kept.

### Process
- **D-39 [informational]:** The UI contract (`/gsd-ui-phase 12`) comes before planning: marks, light, messages and sounds of First Light, and the looks of D-28 and D-29.
- **D-40 [informational]:** The user plays once everything is in, at 60 and 144 Hz, and sees each changed look before and after. A second, short session follows only if they ask for changes. A separate build starts at Dawnwarden with First Light lit. The play-session tool makes it from a temporary copy, so nothing of it gets into the game. No answer may be filled in automatically: an automatic chain stops there and waits for the user's own words.
- **D-41 [informational]:** Code review has at most two rounds. Every finding is fixed, rejected with a reason or handed to a named owner before the phase closes. This is the last phase of v1.1, so what stays open goes to the backlog by name.

### Claude's Discretion
- Whether First Light is a module of its own or a mode of the multiball, as long as it stays out of `GameSession` as far as possible and is no new `GameState`.
- Shape and color of the marks, the order in which the lamps come on, wording, sound recipes, and what reduced motion shows. The UI contract settles them within 2 Hz and D-26.
- How two jackpots on one step are shown and sounded.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope and requirements
- `.planning/ROADMAP.md`, "Phase 12: First Light Finale" — goal, success criteria, planning notes; also the phase-close rule for all v1.1 phases
- `.planning/REQUIREMENTS.md` — FINAL-01, Future Requirements and Out of Scope

### Handed over by Phase 11
- `.planning/phases/11-lock-multiball-jackpot/11-REVIEW-LEDGER.md`, "Handed on to later phases" — every row owned by Phase 12
- `.planning/phases/11-lock-multiball-jackpot/11-REVIEW.md` — WR-01 with its fix (D-27) and IN-01 (D-26)
- `.planning/phases/11-lock-multiball-jackpot/11-UI-REVIEW.md` — UI-01, UI-02, UI-08 and UI-09 (D-28 to D-30)
- `.planning/phases/11-lock-multiball-jackpot/11-SECURITY.md` — AR-11-01 and AR-11-02, the frame time that still has to be measured (D-38)
- `.planning/phases/11-lock-multiball-jackpot/11-CONTEXT.md` — D-03, D-04, D-07 to D-20, D-22 to D-24, D-27 to D-30, D-33, D-37 to D-39 and D-43 still hold
- `.planning/phases/10-missions-ranks/10-CONTEXT.md` — D-01, D-03, D-04, D-07, D-12, D-15 to D-18, D-21, D-22, D-24 and D-37 still hold; D-17 of this file changes the values of its D-21 after First Light

### Look and sound
- `.planning/phases/11-lock-multiball-jackpot/11-UI-SPEC.md` — lamp, motion, sound and copy contracts, status order, and "Notes for Others" on Phase 12
- `.planning/phases/11-lock-multiball-jackpot/look/LOOK.md`, "What a frame of multiball costs" — how to measure for D-38, with all numbers so far
- `.planning/phases/10-missions-ranks/10-UI-SPEC.md` — goal lamps, mission line and lap of light

### Measurements
- `.planning/phases/11-lock-multiball-jackpot/11-MEASUREMENTS.md` — scripted players, limits of the gate, both play sessions
- `.planning/phases/10-missions-ranks/10-RESEARCH.md`, "Mission counts" — how often each shot can be made

### Research for v1.1
- `.planning/research/FEATURES.md`, "The finale: First Light" and "Stacking rules" — conventions and starting values. Where it differs from this file, this file wins
- `.planning/research/PITFALLS.md`, Pitfalls 12, 18, 19 and 20 — modes that never end, farming, sounds that cover each other, a crowded HUD

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/game/multiball.ts`: phases `none`, `locked` and `running`, the hold without an end, the save on the age of the start, `onBallsLeft()` and the last chance. The save time is a constant there and has to become a matter of the mode
- `saucerUse()` in `src/game/missions.ts`: the one place that decides about a catch. Its comment already announces an entry for this phase
- `GameSession.lockBall()` and the queue behind it: feeding, starting by itself and the upper ball first work for any two-ball mode
- `Ranks` in `src/game/ranks.ts`: `getRank()` and `MAX_RANK`. Nothing announces the top rank yet
- `Missions`: `onGameStart()` resets queue, completed missions and ranks together. First Light needs the first two without the ranks
- `src/render/lamps.ts`: 22 lamps, with the sunrise and the lap of light as models for D-21
- `src/harness/mission-players.ts`, `mission-scores.ts` and `multiball-watchdog.ts`; in the Phase 11 folder `measure-players.mjs`, `search-multiball-seed.mjs`, `play-session.mjs` and `look/shots.mjs`

### Established Patterns
- Listeners record, `service()` writes to the world, presentation only reads getters
- Pure rule modules on the step clock; each piece of state names its lifetime: step, turn, game or page
- No random source, nothing allocated per step or frame, text only through `textContent`
- Only a goal that is wanted now is drawn on the table (user, Phase 10: unlit diamonds "crowd the table a bit")
- Seeds hold for Node only. Chrome plays another game from the same seed

### Integration Points
- `composeGame()` in `src/harness/compose-game.ts`: the switch of D-31, the order of the listeners, and `tick()` with the clock of the missions
- `StatusCode`, `statusText()`, `missionText()` and `NextShot` in `src/ui/hud.ts`
- `CueKind`, its recipes and ranks in `src/audio/recipes.ts`, and `src/sandbox/presentation-observer.ts`
- `src/render/effects.ts`: ring and sparks of a paid jackpot (D-29)
- `RECORDING_SETS` in `src/harness/replay-record.ts`: the new set of D-37
- `approved-table.test.ts` compares every existing value in `tuning.ts`. New ones may be added

</code_context>

<specifics>
## Specific Ideas

- The theme is a dark relay station whose lights come back on, one after the other. First Light is the moment when all of them are on, so it should feel like the end of that story and not like another multiball.
- The feel rule from v1.0 stands: "heavy, not floaty". Nothing here changes how the balls move.

</specifics>

<deferred>
## Deferred Ideas

- The final check that the names (First Light, Double Dawn, missions and ranks) are not used by another pinball game. `PROJECT.md` asks for it before release, so it belongs to the close of v1.1.
- Already placed elsewhere: super jackpot (JACK-02), extra ball (XBALL-01) and more missions (MISS-07) under Future Requirements; the small looks UI-03 to UI-07 and the rare last chance (UI-10) in the backlog of the Phase 11 ledger.

</deferred>

---

*Phase: 12-First Light Finale*
*Context gathered: 2026-12-30*
