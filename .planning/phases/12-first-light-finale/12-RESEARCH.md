# Phase 12: First Light Finale - Research

**Researched:** 2026-12-30, code at `6c4c235`
**Domain:** rules, lamps, HUD, sound and test harness of this codebase; no outside technology
**Confidence:** HIGH for rules, points and bit identity (prototyped and played), MEDIUM for frame time (no quiet computer)

How to read the numbers: **[M]** was measured on 2026-12-30 in a scratch copy with a prototype of the rules, ± is the standard error. **[R]** was read in the code or in a document that is named. **[A]** is assumed. The scripted players compare rules with each other. They do not say how often a person gets there.

<user_constraints>
## User Constraints (from CONTEXT.md)

Copied from `12-CONTEXT.md`. Only D-26 is the user's own decision. The others were picked by Claude in `--auto` and are treated as locked.

### Locked Decisions

Points, times and counts are starting values in `src/game/tuning.ts`, to be tuned by playing. Times are fixed steps at 120 Hz, never wall clock.

#### Reaching and starting First Light
- **D-01:** First Light is lit on the step on which the player reaches Dawnwarden, and stays lit until it is started. A lost ball and a tilt do not put it out. A new game starts without it.
- **D-02:** At the saucer First Light comes before lock, jackpot, mission and plain catch. It is offered only while no ball is locked, no multiball runs and no last chance is open. Until then it waits, and the order of 11 D-07 holds. So a jackpot in its last chance can still be collected, and a lit lock stays lit for later.
- **D-03:** It starts like a multiball (11 D-08 to D-11). The catch pays its 2,500 and keeps the ball in the cup with no time limit. A second ball goes to the plunger, and the player launches it by hand. First Light starts when that ball has left the chute, and then the saucer sends off the first one. The ball number stays, there is no skill shot, a running ball save ends, and a weak plunge that falls back changes nothing.
- **D-04:** A mission that still runs at that catch ends with it: no points, no `TIME UP`, no sound of failure. This can happen only when a jackpot brought the last promotion while a mission was running.
- **D-05:** After First Light the player can earn it again by completing all four missions once more, at their higher values. Jackpots do not count for that.

#### The 45 seconds
- **D-06:** First Light lasts 45 s (5,400 steps) from the step on which the second ball leaves the chute. The clock runs while any ball is in play, also when the other one is held. It stands while none is in play, so waiting for returned balls costs no time.
- **D-07:** The ball save covers the whole time, for any number of balls. Saved balls come back through the chute and start by themselves, and the center post stays down (11 D-14 to D-16, D-43).
- **D-08:** A hidden grace of 2 s follows the zero on the display. Balls are still saved in it, and main shots still pay. It uses the same clock as D-06.
- **D-09:** The main shots are the left orbit, the right orbit, each drop target that falls, and a catch in the saucer. They are the scored switches that exist already (10 D-07), with no second definition. Bumpers, slings, lanes and spinner turns pay their usual points and no jackpot.
- **D-10:** Each main shot pays a jackpot of 75,000 on top of its usual points. All of them are lit the whole time and nothing has to be lit again. The value does not rise. Two main shots on one step both pay.
- **D-11:** These jackpots promote nobody and do not move the value of Double Dawn's jackpot (11 D-19).
- **D-12:** No mission can start, and targets and banks count for no lock. The bank stays as it stands at the start and rises after a clear as always. A catch holds the ball for the usual 1 s with the usual warning.
- **D-13:** One tick per second sounds in the last 5 s, as in a mission.

#### The end
- **D-14:** First Light ends on time, when the grace of D-08 is over. The bats stay alive and both balls stay in play. The player sees what all its jackpots paid together.
- **D-15:** Two balls that are left play on as an ordinary Double Dawn without a save. The jackpot is unlit, an orbit lights it, and the first one is worth 40,000. It ends at one ball, with the last chance of 11 D-22 and D-23. The start of Double Dawn is not shown or sounded again. This way no new state with two balls is needed.
- **D-16:** On the step of the end the missions start afresh: none is completed, and the queue is in its first order. The rank stays at Dawnwarden.
- **D-17:** From then on missions pay double for the rest of the game: 100,000, plus 50,000 for each different one completed since, so up to 250,000. A repeat pays 100,000. A second First Light does not raise them again.
- **D-18:** A tilt between the catch and the end costs First Light, as it costs a lock (11 D-27). All balls drain, a held one is ejected without points, and the missions start afresh as in D-16 and D-17. It has to be earned again by D-05. The limit of 1,200 steps from a tilt to the next serve holds.
- **D-19:** A new game after any of this starts clean: no First Light, first mission values, first lock ahead.

#### Seeing and hearing it
- **D-20:** While First Light is lit, the table and the text both say so for as long as it is lit. The saucer has a sign for it in place of the mission's goal lamp.
- **D-21:** During First Light the whole table is lit. The four main shots stand out with a mark of their own, because the rays exist only at the saucer. Lamps that promise something (spinner bolt, save ring, suns, rays) go on telling the truth. The start lights the table lamp by lamp, and the end puts it out again.
- **D-22:** The mission line shows the name, the number of jackpots so far and the time left in whole seconds. While the player has to launch the second ball, a message says so for as long as that ball waits, and the time stands (11 D-39).
- **D-23:** New messages stay within 23 characters and get their places in the status order of 11 D-38. `TILT`, `NEW HIGH SCORE` and `WARNING` stay on top.
- **D-24:** Start and end have a sound of their own. The jackpot keeps its sound and is never cut off by bumpers. 12 of the 16 voices are of high rank already, so the new sounds have to fit into what is left.

#### Inherited from Phase 11
- **D-25:** The inherited fixes (D-26 to D-29) come in plans of their own, before the finale. If the finale is cut, they stay.
- **D-26:** *User, 2026-12-28, "Fix in Phase 12":* no orbit arrow comes on more than three times in a second, whatever comes together, the light of a bat touch included. The limit is set in one place, where the level of the arrow is set. The lights of First Light keep the same limit.
- **D-27:** The lap of light after a completed mission ends with a tilt that ends the turn on its own step. The fix is written down in `11-REVIEW.md`, WR-01.
- **D-28:** What to shoot in Double Dawn stays readable while a mission runs (UI-01): the status line keeps `JACKPOT LIT n` while the jackpot is lit and `SHOOT AN ORBIT` while it is not, below every message about an event.
- **D-29:** The payoff of a jackpot gets bigger (UI-02), in Double Dawn too, and it shows at the shot that paid. It must still be seen at 812x375.
- **D-30:** The plunger of a ball that starts by itself stays as it is (UI-08, UI-09). A longer pull needs a longer rest before the start, and that would change every game with two balls, against success criterion 3. The user hears this at the play session. If they want it longer, First Light alone can get a longer rest.

#### Proving it
- **D-31:** The rules sit behind one switch in `composeGame()` that also needs `lockRules`. It is off by name in the four closed sets `v1.1`, `v1.1-targets`, `v1.1-missions` and `v1.1-multiball`, and those stay bit-identical. No recording and no approved value is written over. — **Reversibility:** costly — the recordings and the scripted players of all later work name this switch.
- **D-32:** Seeded games that never reach Dawnwarden are the same step for step with the switch on and off (success criterion 3).
- **D-33:** No part is added to the table: `TABLE_SPEC`, ball, bats and kicks do not change.
- **D-34:** The table of states and events in `multiball.table.test.ts` gets the new states: First Light lit, ball held for it, running, in its grace, and the two balls after it. Each is played against catch, drain, both drains, tilt, start and give-up. The watchdog proves that such a game reaches its end.
- **D-35:** The scripted players are measured again with 400 games each, and the three limits of 11 D-32 still hold. Games that begin at Dawnwarden show how many jackpots and points one First Light brings.
- **D-36:** An aiming player should take clearly more from First Light than from a Double Dawn, which brought 1.83 jackpots on average. If not, the value of D-10 changes, and the user is told the number. The way to the top rank is not made easier: 33 of 400 aiming games end at Dawnwarden today.
- **D-37:** After the user's approval one new set is recorded, from a game that reaches Dawnwarden by its own play. It contains the start, jackpots from at least three of the four main shots, a saved ball, the end on time and a mission started afterwards. It asserts that it does, and it is bit-identical at 60, 120 and 144 Hz.
- **D-38:** Frame time is measured on a quiet computer at pixel ratio 1 and 2: the busiest moment of First Light and the one still owed from Phase 11 (`multiball-busiest`). The light of D-21 uses the cheapest picture that looks right. If the time is over 16.7 ms (60 Hz) or 6.9 ms (144 Hz), or no quiet moment comes, the user decides, and no document says that a limit is kept.

#### Process
- **D-39 [informational]:** The UI contract (`/gsd-ui-phase 12`) comes before planning: marks, light, messages and sounds of First Light, and the looks of D-28 and D-29.
- **D-40 [informational]:** The user plays once everything is in, at 60 and 144 Hz, and sees each changed look before and after. A second, short session follows only if they ask for changes. A separate build starts at Dawnwarden with First Light lit. The play-session tool makes it from a temporary copy, so nothing of it gets into the game. No answer may be filled in automatically: an automatic chain stops there and waits for the user's own words.
- **D-41 [informational]:** Code review has at most two rounds. Every finding is fixed, rejected with a reason or handed to a named owner before the phase closes. This is the last phase of v1.1, so what stays open goes to the backlog by name.

### Claude's Discretion
- Whether First Light is a module of its own or a mode of the multiball, as long as it stays out of `GameSession` as far as possible and is no new `GameState`.
- Shape and color of the marks, the order in which the lamps come on, wording, sound recipes, and what reduced motion shows. The UI contract settles them within 2 Hz and D-26.
- How two jackpots on one step are shown and sounded.

### Deferred Ideas (OUT OF SCOPE)
- The final check that the names (First Light, Double Dawn, missions and ranks) are not used by another pinball game. `PROJECT.md` asks for it before release, so it belongs to the close of v1.1.
- Already placed elsewhere: super jackpot (JACK-02), extra ball (XBALL-01) and more missions (MISS-07) under Future Requirements; the small looks UI-03 to UI-07 and the rare last chance (UI-10) in the backlog of the Phase 11 ledger.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| FINAL-01 | Player who reaches Dawnwarden can start the finale, First Light, at the saucer: about 45 s with two balls and a full ball save, where every main shot scores a jackpot. Afterwards missions reset with higher values. Built last; first to cut | "The shape", "Order of events in one step", "What one First Light pays", "Bit identity", "Validation Architecture" |
</phase_requirements>

## Summary

**Build First Light as a mode of the multiball, with its clock and numbers in a small module that the multiball owns** (`src/game/first-light.ts`). A prototype of that shape changes about 80 lines of `multiball.ts` and 35 of `missions.ts`, and nothing in `GameSession` [M]. It played 590 First Lights in games that began at Dawnwarden, 97 in whole games that got there by themselves, and 160 in games of the watchdog, 40 of them tilted. Every watchdog game ended, always with one or two balls, and the longest way from a tilt to the next serve was 661 steps.

**The value of D-10 can stay.** One First Light brings the aiming player 13.45 ± 0.18 jackpots and 1,166,000 ± 14,000 points in 48.1 s, against 1.83 jackpots in a Double Dawn. All three limits of 11 D-32 hold with 75,000. But that is about twice what a whole game of that player pays today (609,616), so the high score is decided by who gets there.

**One trap decides whether the phase works:** D-02 lets a lit lock stay lit through First Light. Today's `saucerUse()` asks for the lock before anything else, because no lock could be lit with two balls in play. With the finale it can be, and the next catch then locks a ball and feeds a third one. That happened in 3 of the first 8 prototype games. The lock has to ask for "no multiball" as well.

**Primary recommendation:** plan the inherited fixes first (D-25), then the rules with the switch off by default, then light, text and sound, then measure, set the new references and turn the switch on in one commit, then bench, play session, review and recording.

### Decisions of CONTEXT.md that the evidence touches

None is impossible. Five need care in the plans:

| Decision | What was found | What to do |
|---|---|---|
| D-02 | A lit lock during First Light makes a third ball with today's order (see above) | `saucerUse()`: lock only without a multiball. Four rows of `missions.test.ts` change on purpose |
| D-17 | "A repeat pays 100,000" can never happen in a game with the switch on: a repeat needs all four missions done, and then First Light is lit and takes the catch. 0 repeats in 116 games [M] | Keep the rule in the module and test it there. Look for it in no game, no recording part and no play question |
| D-20 with D-02 | 12 of 33 aiming games and 20 of 75 saucer games reach Dawnwarden during a Double Dawn [M]. First Light is lit then, but a catch still pays the jackpot | The UI contract needs two looks: "a catch starts it now" and "lit, but it waits". The sign at the saucer follows `getSaucerUse()`, the text may stand for the whole time |
| D-21 | The list of lamps that promise something leaves out the diamonds at bumpers and spinner, the skill chevrons and the rollovers, which show the progress of the lane set | The UI contract says for each of the 22 lamps whether it lights. Recommendation: the diamonds at bumpers and spinner stay dark, or they stand beside the main shots as equals |
| D-35 | The gate of the scripted players will fail with today's references: the aiming mean becomes about 717,000 and its ceiling is 706,040 | New `REFERENCE` in the same commit that turns the switch on, as in 11-12 |

## Project Constraints (from CLAUDE.md)

- No new dependency, no asset files, sound synthesized at run time. Planck 1.5.1, Canvas 2D, Web Audio, Vite 8.4.5, TypeScript 5.9.3.
- Fixed step at 120 Hz, rendering interpolates between two steps, no allocation per step or frame.
- Stable 60 fps is "non-negotiable for feel". D-38 says what happens when that cannot be shown.
- Changes go through a GSD command. Vite does not check types, so `tsc --noEmit` has to run.
- User directives: verify that a fix holds, one clear recommendation, treat visual defects as bugs, confirm before adding a dependency.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| When it is lit, its clock, count and total | Rules: `first-light.ts` | `ranks.ts`, `missions.ts` (getters) | Pure state on the step clock |
| Hold, second ball, save, handover to Double Dawn | Rules: `multiball.ts` | `game-session.ts` (unchanged) | The session already asks one `MultiballRules` for all of it |
| What a catch does | Rules: `saucerUse()` in `missions.ts` | `multiball.ts` calls it | 10 D-01, 11 D-07: one place |
| Mission reset and higher values | Rules: `missions.ts` | - | Owns queue, completed missions and awards |
| The switch | Composition: `compose-game.ts` | every recorded game names it | D-31 |
| Light, limit of three | Presentation: `lamps.ts` | `table-renderer.ts` for a new mark | Reads getters only |
| Text | Presentation: `hud.ts` | `index.html` only if a new attribute is needed | Reads getters only |
| Sound and payoff | Presentation: `presentation-observer.ts`, `recipes.ts`, `effects.ts` | `cue-queue.ts` | Counters and ages |

Everything runs in the browser. There is no server tier.

## The shape

### Why a mode and not a listener of its own

| | Mode of the multiball (recommended) | Module beside it |
|---|---|---|
| Session | Unchanged: one `MultiballRules` | Takes only one (`attachMultiball()` throws on a second), so both need a wrapper for `isRunning`, `isDrainSaved`, `onBallsLeft` |
| Readers that ask "are there two balls" | Right without a change: mission clock, bar hint, light drain, save ring, orbit hold, watchdog and players. All ask `isActive()` or `getPhase()` | Each of them has to learn a second question, and one that is forgotten fails silently, e.g. a full drain growl for a saved ball |
| Handover (D-15) | Mode off, two fields set, on the same step | A new entry `takeOver()` into the other module |
| Tests of the wiring | `compose-game.test.ts` stays: "all three, in this order" and `attach.mock.calls` equal `[[multiball]]` | Both change |
| Against it | Three places need a "which one" where today there is one kind, and `multiball.ts` grows past 600 lines with its comments | Keeps `multiball.ts` as it is |

Putting clock, count, total, ages and the rule when it is lit into `first-light.ts` answers the last point. That class hears no events and holds no reference to the session, so it is tested alone.

### Seams, file by file

| File | Change |
|---|---|
| `src/game/first-light.ts` (new) | `isEarned()`: before the first one of a game `rank === MAX_RANK`, afterwards `missions.getDoneCount() === MISSIONS.length` (D-01, D-05). Both are asked, not told, so nothing has to be announced and a tilt or a lost ball cannot put it out. `onCatch()`, `start()`, `tick(ballInPlay)` that returns true on the step on which the time is out, `pay(elementId)`, `stop()`. Getters: steps and seconds left, number, total, ages of start and end, counters of catches, starts and ends |
| `src/game/missions.ts` | `SaucerUse` gets `"firstLight"`, and `saucerUse()` a fifth argument. New: `endForFirstLight()` (the running mission ends without `timeOuts` going up), `startAfresh()` (queue, done, `doneCount`, raised values; not the ranks and not the last award), `getDoneCount()`. `complete()` picks its two values by the raised flag |
| `src/game/multiball.ts` | A field for the mode. `catchBall()`: a branch for `"firstLight"` and one for a jackpot in the mode. `onSwitch()` uses the element id it is already given (`SessionTargets.onSwitch(kind, elementId, ballId)`) and pays orbits and targets in the mode. `start()`, `stop()`, `isDrainSaved()`, `getSaveLampPhase()`, `getJackpotValue()` ask for the mode. `tick()` ends it. `onTilt()` in the mode calls `missions.startAfresh()` |
| `src/game/tuning.ts` | Five new values: 5,400 steps, 240 steps of grace, 75,000, 100,000 and 50,000. `approved-table.test.ts` allows new ones |
| `src/harness/compose-game.ts` | `finaleRules` in `ComposeOptions` and `ComposedGame`: `lockRules && (options.finaleRules ?? default)`. Also hand out `ranks`: the harness then starts a game at Dawnwarden with four calls of `ranks.promote()` after the start step, without a special case in the game |
| `src/game/game-session.ts`, `saucer.ts`, `table-targets.ts` | None. `lockBall()`, the queue, the self-start and the open hold serve both |

### The decision at the saucer

```ts
// Prototype, played in about 1,300 games. The order of the lines is the rule.
if (firstLightLit && !inMultiball && !jackpotLit) return "firstLight";
if (lockLit && !inMultiball) return "lock"; // new: without it a third ball comes
if (jackpotLit) return "jackpot";
return missionReady && !inMultiball ? "mission" : "plain";
```

- **No cycle in the code, but one in the wishes.** First Light beats the lock, the lock beats a jackpot, and a jackpot in its last chance beats First Light. All three lit at once is possible, since targets count for the lock again during the last chance. The function gives `lock` then, which is what D-02 says ("the order of 11 D-07 holds"). First Light waits through that Double Dawn too. Write this case into the test table, or somebody will "repair" it.
- `jackpotLit` has to stay the raw flag of `catchBall()`, not `isJackpotLit()`. On the last step of the last chance the flag is true and no time is left, and the catch still collects (`multiball.ts`, comment of `jackpotLit`).
- In the mode the jackpot counts as lit all the time. Then `getSaucerUse()` says `"jackpot"`, the rays are on and tell the truth (D-21), the orbit arrows do not blink for a relight, and `getJackpotValue()` must say 75,000.

### The clock

Copy the clock of a mission: one countdown of 5,640 (5,400 and 240), set on the start step, one less for each `tick()` with a ball in play. The step on which it reaches 0 is the end. So 5,640 steps are saved and pay, the start step included, and the display shows 0 for the last 240.

- `session.isBallInPlay()` is the right question. It is false for a held ball, for one on the plunger and for one in the chute.
- The save asks for the mode and not for a number: while it runs, every ball comes back. That cannot end between two balls of one step.
- **Trap:** the save of Double Dawn is `startAge < 1440`. A handover that leaves `startAge` at -1 would save balls for good. The handover sets it to 1,440: no save, lamp off, no sunrise, no `DOUBLE DAWN` text and no relight text, all by the rules that exist. The comment of `getStartAge()` has to say so.
- `getStartCount()` must not go up at the handover, because the observer sounds `doubleDawn` on it (D-15).

## Order of events in one step

The order in the code [R: `compose-game.ts:368-412`]: flippers and plunger, start key, nudges (a tilt happens here and tells every rule at once), `session.tick()` (roles, ball search), `multiball.tick()`, self-start, `missions.tick()`; then the world; then contacts, bumpers and lanes, targets, orbits, turns of the spinner, the saucer, and last the drains and the feed.

Each case below was played in the prototype on the real table [M], with made-up hits on certain steps, but for the two that say otherwise.

| Case | What happens |
|---|---|
| The mission that brings Dawnwarden is completed on the step of a catch (a bumper hit or a turn of the spinner, then the ball falls into the cup) | Completion and promotion come first. The catch of the same step already starts First Light, and `getCatchUse()` says so. This is why the rank must be asked at the catch and not remembered from the last `tick()` |
| A jackpot brings Dawnwarden | The catch was used for the jackpot. First Light is lit from the end of that step and waits for the end of Double Dawn and of the last chance |
| A main shot on the last step (countdown 1) | Pays: 1,500 and 75,000 for a target |
| A main shot on the step of the end | Pays its usual points only. An orbit on that step lights the jackpot of the Double Dawn that has just begun ([R], played three steps later), a target counts for no lock |
| A tilt on the step on which the time would run out | The tilt wins, because it comes before the `tick()`. No end is counted, the missions start afresh through the tilt, and the next ball came 839 steps later (limit 1,200) |
| Both balls drain on the last saved step | Both are saved. No ball is in play, so the clock stands at 1. The first ball starts by itself, leaves the chute after 94 steps, and on that step First Light ends. The second one starts by itself in the Double Dawn that follows and is in play 93 steps later |
| Both balls drain on the step of the end | The turn ends as usual, state `bonus` |
| Tilt while the ball is held and the second one waits | As after a lock (11 D-27), then missions afresh. Not played on a chosen step, but in the watchdog games, whose tilts come after a lock in two of three cases |

First Light cannot end the turn in any other way: every drain is saved, so only a tilt takes both balls.

## What one First Light pays

**Players and method.** `playMissionGame()` with its players and hands unchanged. The rank was raised by four promotions after the start step, then the game was played up to the end of the Double Dawn that follows. 600 games, 590 of which came to a First Light. "Aiming" shoots a caught ball at the saucer, because a jackpot is lit there. The other three rows only change that one shot.

| Player | First Lights | Jackpots each | Left orbit | Right orbit | Targets | Saucer | Points | Balls saved | Length in s |
|---|---|---|---|---|---|---|---|---|---|
| aiming, at the saucer | 197 | **13.45 ± 0.18** | 0.97 | 2.85 | 1.84 | 7.79 | **1,166,364 ± 13,943** | 4.30 ± 0.13 | 48.14 ± 0.06 |
| aiming, at orbits | 97 | 12.00 ± 0.27 | 1.03 | 3.46 | 2.10 | 5.40 | 1,072,736 ± 21,191 | 4.68 ± 0.22 | 47.99 ± 0.10 |
| aiming, at targets | 100 | 10.56 ± 0.25 | 1.10 | 1.75 | 2.56 | 5.15 | 954,683 ± 18,619 | 3.76 ± 0.17 | 47.34 ± 0.05 |
| aiming, in turns | 98 | 11.64 ± 0.21 | 0.73 | 2.53 | 2.14 | 6.23 | 1,033,334 ± 16,468 | 4.11 ± 0.17 | 47.74 ± 0.08 |
| bumpers | 98 | 10.64 ± 0.26 | 0.86 | 1.62 | 2.68 | 5.48 | 962,034 ± 19,817 | 3.48 ± 0.17 | 47.29 ± 0.04 |

- 90% of the aiming player's First Lights bring 10 to 18 jackpots. About 158,000 of the points are not jackpots.
- The clock is 47 s, grace included. The longest took 51.4 s, because it stands while both balls come back.
- The launch of the second ball takes the script 1.5 s.
- The Double Dawn afterwards is short: half of them are over within 6 s, and they bring 0.4 jackpots.
- A lock was lit at the start of 28 of the 197. So the trap above is no rare case.
- **What the player should know:** shooting anything pays. The saucer alone gives the most, and even the player who never aims for a main shot gets 80% of it.

### D-36: enough?

13.45 jackpots against 1.83, seven times as many. The value need not go up.

### Whole games with the switch on

Only games that reach Dawnwarden can differ. The 1,200 games of three players with seeds 1 to 400 were played with today's code. They give the reference of `mission-scores.ts` to the last digit [M]. The 116 of them that reach Dawnwarden were played again with First Light. The other 1,084 are taken as they are: the rules of the finale never start in them, and 105 of them were checked step for step (see "Bit identity"). So this table stands for 400 games per player, but D-35 still asks for the run of the finished code. `idle` never gets there and keeps 43,352 ± 702.

| Player | Reach Dawnwarden | Of these start it | Points per game before | With First Light | Per 60 s before | With First Light |
|---|---|---|---|---|---|---|
| bumpers | 8 | 6 | 516,540 ± 16,422 | 540,951 ± 22,329 | 319,012 | not judged |
| aiming | 33 | 26 | 609,616 ± 21,561 | 716,643 ± 36,856 | 364,118 | 412,716 ± 12,760 |
| saucer | 75 | 65 | 861,889 ± 31,215 | 1,116,818 ± 55,575 | 329,226 | 405,525 ± 10,455 |

| Value of D-10 | Aiming against bumpers (at least 1.15) | Aiming against idle (at least 4) | Saucer against aiming, per minute (at most 1.15) |
|---|---|---|---|
| today, without First Light | 1.180 ± 0.056 | 14.06 | 0.904 ± 0.020 |
| 40,000 | 1.281 ± 0.077 | 15.8 | 0.958 ± 0.032 |
| **75,000** | **1.325 ± 0.087** | **16.5** | **0.983 ± 0.040** |
| 100,000 | 1.356 ± 0.095 | 17.0 | 0.999 ± 0.045 |

**All three limits hold for every value tried, so 75,000 stays.** It even widens the thin lead of aiming over the bumpers. If the user finds it too much at the play session, 40,000 gives about 700,000 points for one First Light and also keeps the limits. Points change no ball, so another value needs no new games to judge, only new references.

- No game had a second First Light. After the first one the aiming games completed 17 missions at the higher values.
- A running mission was dropped (D-04) 3 times, always by the saucer player.
- 7 of the 33 aiming games reached Dawnwarden on their last ball and lost it before they caught one.
- The longest game had 103,611 steps, half of `GAME_STEP_CAP`.
- One aiming game now scatters by about 737,000 points (431,000 before), so the gate gets wider: its limits lie 23% from the mean, 16% before. That is the price of a rare event with a large payout. Say it in the measurement document.

## Bit identity (D-31, D-32)

**What never reaches Dawnwarden:** all four closed sets. `v1.1` and `v1.1-targets` play without missions. The highest rank in `mission-game` is 2 and in `multiball-game` 3 [M, read from the files]. Of the scripted games with seeds 1 to 400: every `idle` game, 392 of the bumpers, 367 of the aiming and 325 of the saucer player.

**How to compare.** One hash per game over id, place and speed of every ball, the score and the number of balls, on every step. The order of the balls counts too. Results [M]:

| Games | Steps | Different |
|---|---|---|
| 105 that never reach Dawnwarden (35 each of aiming, bumpers, saucer, with 65 Double Dawns), prototype against today's code, to the end | 1,603,671 | 0 |
| 116 that do, up to the step of the promotion | 2,888,186 | 0 |
| 19 of these that never started it, to the end | - | 0 |

For the plan: the same hash in `mission-players.test.ts`, about 10 seeds with the switch on and off, among them one with a lock and a Double Dawn. Two controls: a game that reaches Dawnwarden has to differ, and `finaleRules: false` has to give the numbers that stand in the test today.

**What could break it by accident:**

1. The new condition on the lock in `saucerUse()`. It is safe, because `lockLit` is never true with a multiball on while the switch is off: `lockBall()` clears it and `countTarget()` returns early.
2. A new draw from the seeded random source in a player's hand. Every branch for First Light in `mission-players.ts` must draw nothing outside of it, or all games shift.
3. `clearsSeen`. In First Light a fallen target has to bring it up to date too, or the first target after it counts a bank that was cleared before.
4. An own hold length or an own order of listeners. Neither is needed.
5. Anything that needs a longer rest before a self-start (D-30).
6. `finaleRules` left at its default in an older recorded game. The replay would still match, because none gets there. So ask for the option by name, as `replay-scenarios.test.ts` does for `lockRules` ("asked for, and not only what came of it").

**Places that name the switch as off:** `full-table-game.ts:286`, `replay-scenarios.ts:169` and `:250`, `scripted-game.ts:195`, and `multiball-game.ts:182-186`, which today names `missionRules` and `lockRules` only. The last file says "never change anything here". One line `finaleRules: false` is the one exception, and its header should say so.

**The game to record (D-37).** 17 of the 33 aiming games that reach Dawnwarden have all parts of D-37: three of four main shots, a saved ball, the end on time and a mission afterwards. That is about 4% of all seeds. The shortest three are seed 379 (22,218 steps), 370 (23,477, with all four main shots) and 354 (24,191, and a mission completed at the higher value) [M]. A search over 2,000 seeds should find something near 18,000 steps [A].

- The hand must aim. The unaimed hand of `multiball-game.ts` gets there too seldom: the bumpers player does in 2% of its games.
- Such a recording has about 2.4 MB (1.38 MB for 12,706 steps) and takes 5 s per replay on a free core.
- Give up a seed that is not at Dawnwarden after about 16,000 steps. Otherwise the search plays about 25 million steps.
- It gets its own file with its own hand, seed, parts and columns, as each set before. It runs in Node 26.15.1 only.
- Parts to ask for beyond D-37 if a seed has them: a lit lock during First Light, a mission completed at 100,000, two jackpots on one step.

## Inherited fixes (D-26 to D-29)

### D-26: the limit of three, in one place

**Where:** the loop at the end of `LampTracker.update()` (`lamps.ts:1248`), which moves every level toward its target. Every light of an arrow has been added by then: climb, lap, blink, bat touch, award.

**How:** keep for each lamp the steps of its last three rises in a preallocated `Int32Array`. A target that goes from dark to lit is refused while the oldest of the three is less than 120 steps old. The lamp then stays dark and comes on as soon as the second is over.

```ts
// Prototype. Called once per lamp and step, right before the fade.
private limited(lamp: number, target: number): number {
  if (target > 0 && this.on[lamp] === 0) {
    const place = 3 * lamp + (this.next[lamp] ?? 0);
    if (this.lampStep - (this.cameOn[place] ?? 0) < 120) return 0;
    this.cameOn[place] = this.lampStep;
    this.next[lamp] = ((this.next[lamp] ?? 0) + 1) % 3;
  }
  this.on[lamp] = target > 0 ? 1 : 0;
  return target;
}
```

Use it for all lamps, not for the arrows alone: then the lights of First Light keep the limit without a rule of their own. The saucer's climb before an eject sets its level after the loop and is one rise per hold, so it needs no limit. Keep `arrowsWait` and `ARROW_REST_STEPS`: they decide how the approved light looks, and the limit only catches what is left.

**What it did in played games** [M], with the counting of `11-REVIEW.md` (a level that begins to rise, four times within 120 steps):

| Games | Steps | Without the limit | With it |
|---|---|---|---|
| 211 of the seeded hand of `multiball-game.ts`, seeds 1 to 211 | 2,727,754 | seeds 109 and 127 come on four times. The review found these two among the same 211; both were played again here, on the same steps | none, and 47 lamp steps held back in all |
| 60 of the aiming player from Dawnwarden, with a fully lit table in First Light | 1,379,935 | **2**: seed 27, arrow 740 in Double Dawn, and seed 12, **the spinner's bolt** (steps 18,828, 18,888, 18,924, 18,941) | none, 48 lamp steps held back |

So the bolt can break the limit too. Traced step by step [M]: its blink at the end of the lit time gave two rises, the lap of a completed mission the third, and a pass through an inlane, which makes it steady again, the fourth, 113 steps after the first. The review saw that in none of its games. It is one more reason to limit every lamp. No case came from the light of First Light itself.

**How to test it:**
1. A property test on `LampTracker` with fakes: a seeded random source switches bat touch, jackpot, mission, lap and phase on and off for some 100,000 steps. No lamp may come on four times within 120 steps. The same run without the limit must fail. `lamps.test.ts:2920` ("only adds light: on every step a lamp is at least as bright as without the lap") already has such a source, with a change every 20 steps. **It fails with the limit** [M], because a lap can use up the third rise that a later blink wanted. Its sentence becomes "but for a light that the limit holds back", for the arrows alone as well as for all lamps.
2. The two games of `11-REVIEW.md`, IN-01, with the real rules: `playMultiballGame` seeds 109 and 127. Without the limit they show the fourth rise, with it they do not.
3. Games that start at Dawnwarden, for the light of the finale.

### D-27: the lap over a tilt that ends the turn

The fix of `11-REVIEW.md`, WR-01, is right and complete: `sweepAge()` (`lamps.ts:1366`) also ends the lap when `missions.getCompletionAge() < 0`. `LampMissions` picks that getter, `FakeMissions` in `lamps.test.ts` needs it, and a case goes beside "a tilt that ends the turn on its own step" in `cue-pipeline.test.ts`. The age is never negative on the step of a completion, so no lap is lost.

### D-28: what to shoot stays readable

One branch in the chain of `HudView.update()`, behind `oneBall` and before `attract` (`hud.ts:719`): in play, multiball running, not First Light. Lit: the code `jackpotLit` with its value. Unlit: a new code `shootOrbit` with the text `SHOOT AN ORBIT` (14 characters).

- The event message `jackpotLit` at its high rank stays as it is, so the text covers `BANK CLEARED` or `ORBIT` for 1.5 s as today, and the lasting one covers nothing.
- Without a mission the mission line says `SHOOT AN ORBIT` already. Recommendation: `JACKPOT LIT n` always, because it names the value, and `SHOOT AN ORBIT` in the status line only while a mission runs.
- The bar hint asks for `code === "none"` and for no multiball, so nothing changes for it.
- `#hud-status` is a live region (`index.html:549`). A lasting text is announced each time it comes back after an event. Leave that to the UI contract.
- First Light needs the same place for "lit" (D-20), below every event. A mission can still run then, so the mission line cannot carry it alone.

### D-29: a bigger payoff at the shot that paid

- **Where the place comes from:** the element id, which `Multiball.onSwitch()` gets today and ignores. Up to six main shots can pay on one step (three targets, two orbits, one catch), so keep the last eight ids in a ring, read with a `back` index like `getLastGiveUpX(back)`. `ObserverFx.onJackpot()` gets the id.
- **What the effects know already:** the cup (`cupAt`), the glow of each orbit arrow (`rewardX/Y` for 740 and 741) and the middle of each target's slot (`slotY` at `BANK_CLEAR_X_M`). No new geometry is needed.
- **What makes it small today:** the ring lives 24 steps, fades with the square of its age and is `RING_WIDTH_START_M` wide like every ring; the sparks lie along the rays. The cheap way is a longer life and a wider line for `RING_JACKPOT` alone, or a second ring, both in `drawRings()`.
- The pool holds 160 particles. The fullest step of a Double Dawn had 111 [R: LOOK.md], so 12 to 24 more fit.
- The effects draw from a random source of their own. It moves no ball.

## Light, sound and frame (D-21, D-24, D-38)

### Light

- **All 22 lamps at full light cost 1.27 / 2.17 ms** at pixel ratio 1 / 2, measured in Phase 11 at 80% load [R: LOOK.md, "Savings that were tried"]. That is the ceiling for D-21 with today's pictures. A part of it is drawn in play anyway. The scene `together-every-lamp` of Phase 11 lights all of them over a busy moment. Paired with `together` it cost **1.16 / 1.36 ms more** today (median of ten paired differences, load 55%, 31 to 95%) [M]. That is what D-21 adds to a busy frame before any new mark, and a baked picture of the lit table is not worth its trouble unless the bench says otherwise.
- Goals, rings, suns and rays are baked pictures, one `drawImage` each. Rollovers, chevrons, inlane arrows, orbit arrows and the bolt are still paths with a halo sprite and a hot-spot. If the finale turns out too slow, those ten are what to bake.
- **Marks for the four main shots:** four baked diamonds stand at exactly these places, `LAMP_GOAL_ORBIT_740`, `LAMP_GOAL_ORBIT_741`, `LAMP_GOAL_BANK` and `LAMP_GOAL_SAUCER`, with room that was checked in Phase 10. A mark of its own at the same places can reuse place and `baked` and needs only a shape and a color. New lamps go behind number 21.
- **Lamp by lamp:** `LAMP_SWEEP_ORDER` with 19 lamps every 6 steps lights the table within 108 steps. In the prototype that light, added on top like the sunrise, was used for the count of rises above.
- On the end the targets fall back to the truth on their own, with the usual fade of 15 steps.

### Sound

- 12 kinds are of rank high, each with one voice: `drain`, `tilt`, `gameOver`, `skillShot`, `highScore`, `bankClear`, `missionDone`, `rankUp`, `lockLit`, `doubleDawn`, `jackpot`, `jackpotUp`. `recipes.test.ts:219` wants their sum below 16, so **up to three more high sounds with one voice each fit**. Start and end need two.
- New kinds go to the end of `CUE_KINDS`: a hash pins the first 33 recipes.
- `missionTick` can serve D-13. Its trigger reads the seconds of the mission, so the observer needs a second one for First Light. Never on a step on which the clock stands.
- Each paid jackpot keeps other headline sounds quiet for 160 steps (`fanfareRings`). In First Light a jackpot comes every 3.6 s on average, so that is more than a third of the time. `jackpot` has one voice and rings for 1.09 s, and 134 of 905 jackpots (15%) came sooner than that after the one before [M]. The new one then cuts off the old one. That is no bumper, so D-24 is kept, but listen to it. Two on one step are rare: 2 of 974. One sound and one text with the sum (`JACKPOT 150,000`) is enough.
- `jackpot` rises by its place in the multiball up to the sixth. In First Light the value does not rise. The UI contract decides whether the pitch does.
- The catch that starts it raises neither `getLockCount()` nor `getStartCount()`, so `ballLocked` and `doubleDawn` stay silent and the new sounds need counters of their own.

### Frame

- **No quiet moment today either.** The computer was at 55 to 80% load during this research, and an Android emulator that belongs to something else took four to eight cores of it. So D-38 is still owed. Plan the measurement as a task that waits for a load below 10% for 30 s, for one hour at most, and then asks the user, as 11-19 did.
- **Bench scenes:** copy `look/scenes.js` and `look/shots.mjs` into the Phase 12 folder, as Phase 11 did.
  - `first-light-busiest`, the upper bound: `BUSIEST` with every lamp and mark at 1, a full particle pool, and two jackpots just paid at two different shots, because their rings are the new cost.
  - `first-light-played`, a moment that exists: `realGame()` with four promotions, played to the step of First Light with the most live particles, both balls near bumpers. It says how far the bound is from play.
  - `multiball-busiest` again, which is owed.
  - Pairs of `first-light-played` with and without the light of D-21. Paired differences can be used under load, single times cannot.

## Common Pitfalls

### Pitfall 1: a third ball
**What goes wrong:** a catch during First Light or the Double Dawn after it locks a ball while two are in play. **Why:** the lock may stay lit (D-02), and `saucerUse()` asks for it first. **How to avoid:** lock only without a multiball. **Warning sign:** `getBallCount() + getOwedBalls()` is 3. The watchdog and `checkLedger()` see it.

### Pitfall 2: a save without an end
**What goes wrong:** after First Light no ball is ever lost. **Why:** `startAge` is -1 and so below 1,440. **How to avoid:** the handover sets 1,440. Test that a drain on the step of the end is lost.

### Pitfall 3: lit is asked too early or too late
**What goes wrong:** the catch on the very step of the promotion starts nothing, or First Light looks lit in the attract mode. **Why:** a flag that is set in `tick()` is one step late, and the rank of the last game stays until the next start. **How to avoid:** ask rank and missions at the catch, and let every reader ask for `"playing"` first, as for the lock.

### Pitfall 4: texts and lights of Double Dawn in First Light
**What goes wrong:** `BALL LOCKED`, `DOUBLE DAWN MULTIBALL`, suns or a frozen time show up in the finale. **Why:** readers ask for the phase. **How to avoid:** go through this list once: `hud.ts` `nextShot()` and `ballLocked` (phase locked), `data-frozen` (must be off while the clock of First Light runs), `updateSuns()` (steady while locked), `updateRays()`, `updateRelight()`, `addSunrise()` (reads `getStartAge()`, which stays -1), `observeMultiball()`.

### Pitfall 5: the switch is on before the references are new
**What goes wrong:** the soak gate is red for a correct game. **How to avoid:** the default stays off until the 1,600 games are measured. Then default and `REFERENCE` change in one commit. Never move a limit by hand.

### Pitfall 6: a mission that is counted as failed out loud
**What goes wrong:** `missionFail` sounds at the start of First Light. **Why:** the sound hangs on `timeOuts`. **How to avoid:** end the mission through `fail()` and leave `timeOuts` alone. `getFailCount()` goes up, which is right for the counts of the players.

### Pitfall 7: judging a rare event by few games
**What goes wrong:** 100 gate games of the aiming player have six or seven First Lights, so a broken one hardly moves the mean. **How to avoid:** a probe of its own with games that start at Dawnwarden. 40 games give the number of jackpots within ± 0.4.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Holding, feeding, starting the second ball | A second queue or a new session state | `GameSession.lockBall()`, `isHoldOpen()`, `MultiballRules` | Proven by the watchdog and 150 rows of the table |
| Two balls after the end | A "finale is over" state | Double Dawn with an age of 1,440 | D-15, no new state |
| The clock | A wall clock or an age | The countdown of `missions.ts` with a grace | It has to stand while no ball is in play |
| Main shots | New sensors or a list of ids | The switches `orbit`, `target`, `saucer` | D-09 |
| Flash limits per pair of lights | More rules like `ARROW_REST_STEPS` | One limit before the fade | Three pairs were right and four lights together were not |
| Start at Dawnwarden | A debug option in the game | `ranks.promote()` from the harness, a changed copy for the play session | T-11-38: nothing of it may ship |

## Standard Stack, packages, environment

Nothing is installed in this phase, so there is no package to audit.

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | tests, players, recording | yes | 26.15.1, the version of the closed sets | none: another version may play other games |
| Vitest | tests | yes | 4.1.12 | - |
| Planck | physics | yes | 1.5.1 | - |
| Chrome | bench and pictures | yes | at `C:/Program Files/Google/Chrome/Application/` | - |
| A quiet computer | D-38 | **no**, 55 to 80% load on 2026-12-30 | - | Paired differences under load, then the user decides |

## Existing tests that will fail on purpose

Thirteen test files were run against the prototype with the switch on, the limit on all lamps and the finale's light, but without new texts, sounds or marks [M]. Of about 1,400 tests only the first two rows of the table failed. Some more ran into their own time limit on the busy computer and passed with more time. The rows below them follow from reading [R].

| Test | Why |
|---|---|
| `missions.test.ts`, "saucerUse: what a catch does": the 4 rows with lock lit in multiball; "names each case once" (16) | New order, fifth argument, 32 cases |
| `lamps.test.ts:2920`, "only adds light" | The limit of D-26 can hold back a light that a lap has used up. Follows from D-26 also when only the arrows are limited |
| `multiball.table.test.ts:2839-2840`: `9 * 20 * 6` rows, 150 of them played, and the list of reasons | Five new states give 14 * 20 * 6 = 1,680. The number of played rows is settled by the test itself |
| `lamps.test.ts:826` ("lamp 8 of 22"), the lap ("19 of the 22"), `Array(20)` in the sunrise, "lamps 19 to 21, the last ones"; `save-post.test.ts` (`toLens()`) | Only if marks become new lamps |
| `lamps.test.ts`, `mostRises()` | Its comment leaves the bat touch out. It has to be in now |
| `cue-queue.test.ts:368` and `recipes.test.ts:224` (41 kinds, 12 high voices) | New sounds |
| `hud.test.ts`, the table `MESSAGES` with its ranks | New codes, and the lasting texts of D-28 |
| `particles.test.ts:589-616`, `presentation-observer.test.ts:326`, renderer tests that call `onJackpot()` | The payoff gets a place and a size |
| `compose-game.test.ts`, the switches | A third switch with the same cases |
| `replay-scenarios.test.ts:100-105, 203, 375` | Asks each closed set for the new option by name |
| `mission-players.test.ts`, `shotOf()` cases | Only if First Light gets a case of its own |
| `REFERENCE` in `mission-scores.ts`, its test and the soak gate | New means |

`approved-table.test.ts` allows new values. The four replay tests must stay green without a change.

## Suggested order of plans

1. **Inherited, no finale in it:** (a) `lamps.ts`: D-26 and D-27. (b) `hud.ts` and `effects.ts`: D-28 and D-29 for Double Dawn, with the place of the shot. Different files, can run side by side.
2. **Rules, switch off by default:** the switch and its off by name; `first-light.ts`, `missions.ts`, `multiball.ts`; then the table of states, the watchdog and the identity test.
3. **What is seen and heard:** text, light and marks, sound and payoff. Different files, can run side by side after 2.
4. **Measure and turn on:** 1,600 games and the probe at Dawnwarden, `REFERENCE`, default on. With seven busy cores on the loaded computer about 25 minutes [A].
5. **Bench** when the computer is quiet. **Play session** (blocking for the user). **Review**, at most two rounds.
6. **Recording** after the approval: search again if any rule or value changed, record once, close the set.

If the finale is cut, step 1 stays complete.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.12, node environment, jsdom for page checks |
| Config file | `vitest.config.ts` (unit), `vitest.gate.config.ts` (gates), `vitest.record.config.ts` (recorder, never before the user's approval) |
| Quick run command | `npx vitest run src/harness/replay-v11.test.ts src/harness/replay-targets.test.ts src/harness/replay-missions.test.ts src/harness/replay-multiball.test.ts src/harness/approved-table.test.ts src/harness/compose-game.test.ts src/game --reporter=default` |
| Presentation run | `npx vitest run src/ui src/app src/audio src/render src/sandbox/presentation-observer.test.ts src/sandbox/cue-pipeline.test.ts --reporter=default` |
| Types | `npx tsc --noEmit` |
| Full suite command | `npm run check`, at the phase gate `npm run check -- --build --sizes` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FINAL-01 | Lit on the step of the promotion, through drain and tilt, gone in a new game (D-01, D-19) | unit | `npx vitest run src/game/first-light.test.ts` | ❌ Wave 0 |
| FINAL-01 | What a catch does, all 32 cases, with lock, last chance and First Light at once (D-02) | unit | `npx vitest run src/game/missions.test.ts` | ✅ change |
| FINAL-01 | Hold, hand launch, start, eject; the mission ends silently (D-03, D-04) | integration | `npx vitest run src/game/multiball.table.test.ts -t "First Light"` | ✅ extend |
| FINAL-01 | The clock stands without a ball in play; 5,640 steps save and pay, step 5,641 does neither (D-06 to D-08) | unit, integration | `first-light.test.ts`, `multiball.table.test.ts` | ❌ Wave 0, ✅ extend |
| FINAL-01 | Each of the four main shots pays 75,000 and its usual points, bumper, sling, lane and spin do not, two on one step both do (D-09, D-10) | integration | `multiball.table.test.ts -t "First Light"` | ✅ extend |
| FINAL-01 | No promotion, Double Dawn's first jackpot afterwards is 40,000, no lock is counted (D-11, D-12, D-15) | unit | `npx vitest run src/game/multiball.test.ts` | ✅ extend |
| FINAL-01 | Missions afresh, 100,000 to 250,000, no second raise, repeat in the module (D-16, D-17) | unit | `npx vitest run src/game/missions.test.ts` | ✅ extend |
| FINAL-01 | Five new states against six events on ball 1 and 3, no hang, tilt within 1,200 steps (D-18, D-34) | integration | `npx vitest run src/game/multiball.table.test.ts` | ✅ extend |
| FINAL-01 | The eight cases of "Order of events in one step" | integration | `multiball.table.test.ts -t "one step"` | ✅ extend |
| FINAL-01 | Whole games with a First Light end, one or two balls always; control: the old order at the saucer makes three | gate | `npm run soak`, watchdog with games from Dawnwarden | ✅ extend |
| FINAL-01 | Same step for step with the switch on and off, for games below Dawnwarden; control: a game that reaches it differs (D-32) | integration | `npx vitest run src/harness/mission-players.test.ts -t "finaleRules"` | ✅ extend |
| FINAL-01 | Four closed sets bit-identical, each names the switch (D-31) | replay | quick run, `replay-scenarios.test.ts` | ✅ extend |
| FINAL-01 | New set at 60, 120 and 144 Hz with all parts of D-37; control: one changed value is found by row and column | replay | `npx vitest run src/harness/replay-first-light.test.ts` | ❌ after the approval |
| D-26 | No lamp comes on four times in a second; control without the limit fails | property, integration | `npx vitest run src/render/lamps.test.ts -t "three times"` | ✅ extend |
| D-27 | The lap ends with a tilt that ends the turn on its step | integration | `npx vitest run src/render/lamps.test.ts src/sandbox/cue-pipeline.test.ts` | ✅ extend |
| D-28, D-20, D-22, D-23 | Ranks of all messages, 23 characters at most, lasting texts below every event | unit | `npx vitest run src/ui/hud.test.ts` | ✅ extend |
| D-29 | The payoff is at the shot that paid, for each main shot and for two on one step | unit | `npx vitest run src/sandbox/presentation-observer.test.ts src/render/particles.test.ts` | ✅ extend |
| D-24, D-13 | High voices below 16, the jackpot plays to its end over bumpers, five ticks and none while the clock stands | unit | `npx vitest run src/audio src/sandbox/presentation-observer.test.ts` | ✅ extend |
| D-35, D-36 | Limits of 11 D-32 with 400 games each, jackpots per First Light | gate, measurement | `npm run soak`, `measure-players.mjs` | ✅ new references, ❌ probe at Dawnwarden |
| D-38 | Frame time of three scenes | manual | `look/shots.mjs --ref WORK --bench first-light-busiest`; needs a quiet computer | ❌ Wave 0 |
| D-40 | Feel, light and sound at 60 and 144 Hz | manual | play session, the user's own words | ❌ |

### Sampling Rate
- **Per task commit:** the quick run or the presentation run, types, and the test file of the part being built
- **Per wave merge:** `npm run check`, and `git status --porcelain -- src/harness/recordings` empty until the recording
- **Phase gate:** `npm run check -- --build --sizes` green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `src/game/first-light.test.ts`
- [ ] A way to start at Dawnwarden in the helper of `multiball.table.test.ts`, in `mission-players.ts` and in the watchdog (`ranks` of the composed game)
- [ ] A probe with its own `[activity]` line for games from Dawnwarden, named in `scripts/check.mjs`
- [ ] Copies of the look tools in the Phase 12 folder

No framework has to be installed.

## Security Domain

A static page without a server, login or user text. The phase adds no input and no stored value.

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication, V3 Session Management, V4 Access Control | no | - |
| V5 Input Validation | yes, unchanged | Best rank and high score are read back strictly (`parseBestRank()`), texts only through `textContent` from fixed strings and `formatScore()` |
| V6 Cryptography | no | - |

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A state that never ends, or a third ball | Denial of Service | Table of states, watchdog, `checkLedger()` |
| A frame that takes too long (T-09-32, T-11-44) | Denial of Service | Baked pictures, D-38, the user's decision |
| Flashing light (WCAG 2.3.1) | Harm to the player | The limit of D-26 on every lamp |
| Test values in the shipped game | Tampering | The Dawnwarden build comes from a temporary copy (as T-11-38) |
| A recording written over | Tampering, Repudiation | Closed sets, the recorder refuses, the commit stands in the header |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | A search over 2,000 seeds finds a game near 18,000 steps with all parts of D-37 | Bit identity | None for the plan: seed 379 with 22,218 steps already has them. It must be searched again anyway if a rule changes |
| A2 | The measurement of 1,600 games takes about 25 minutes on the loaded computer | Suggested order | Only the time |
| A3 | A bigger ring and 12 to 24 more particles stay within the pool | D-29 | The oldest particles are lost earlier. A test on the live count shows it |

## Open Questions

None. What is left to choose lies in Claude's Discretion or with the UI contract, with a recommendation above. The frame time (D-38) and the play session (D-40) have a procedure that asks the user.

## Sources

### Primary (HIGH confidence)
- Source at `6c4c235`, read in full: `multiball.ts`, `missions.ts`, `ranks.ts`, `saucer.ts`, `game-session.ts`, `compose-game.ts`, `mission-players.ts`, `mission-scores.ts`, `multiball-watchdog.ts`, `multiball-game.ts`, `presentation-observer.ts`, `effects.ts`, `voice-pool.ts`; in part: `lamps.ts`, `hud.ts`, `recipes.ts`, `table-targets.ts`, `table-renderer.ts` and the tests named above
- Prototype and measurements of 2026-12-30, Node 26.15.1, in a temporary folder that is not kept. The rules it played are the snippets and the table of seams above

### Secondary (MEDIUM confidence)
- `11-REVIEW.md`, `11-REVIEW-LEDGER.md`, `11-MEASUREMENTS.md`, `11-UI-SPEC.md`, `11-UI-REVIEW.md`, `11-SECURITY.md`, `look/LOOK.md`, `.planning/research/FEATURES.md` and `PITFALLS.md`

No web source was used, as asked.

## Metadata

**Confidence breakdown:**
- Shape and order of events: HIGH, prototyped on the real table
- Points and limits: HIGH for the scripted players, no statement about people
- Bit identity: HIGH, compared step for step
- Light and sound: MEDIUM, the UI contract is not written yet
- Frame time: LOW, no quiet computer

**Research date:** 2026-12-30
**Valid until:** the first change of a rule, a value or the table. The seeds and numbers hold for this code only.
