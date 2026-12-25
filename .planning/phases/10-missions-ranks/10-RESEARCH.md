# Phase 10: Missions & Ranks - Research

**Researched:** 2026-12-25
**Domain:** mission rules, ranks, bonus multiplier and HUD on the approved 0.10 m table (TypeScript, Planck.js 1.5.1, Vitest)
**Confidence:** HIGH for rates of scripted players, seams, step order and HUD widths (measured or read on today's code). MEDIUM for what a person will manage. LOW for whether it is fun, which only the play sessions can tell.

**After this research:** `10-CONTEXT.md` was adjusted on 2026-12-25 from the findings below (D-08, D-10, D-11, D-20, D-26, D-29, D-37). The decisions quoted here are the older wording; `10-CONTEXT.md` wins. Counts to build: 10, 20, 2 and 3.

**How to read the claims**

| Tag | Meaning |
|---|---|
| **[M]** = `[VERIFIED: measured]` | Run on 2026-12-25 on the code of `1723b4c`, 0.10 m ball. Setup under "How it was measured" |
| **[C]** = `[VERIFIED: file:lines]` | Read in today's code. Values are quoted under "Values quoted from the code" |
| `[ASSUMED]` | Estimate or proposal, not measured |

No outside source was needed: no new package, and every open question was about this repo.

<user_constraints>
## User Constraints (from CONTEXT.md)

> **Mode:** `--auto`. Claude picked the recommended option for every question. The user has not confirmed any decision below that does not name an earlier source.
> **Decided by the user:** 2026-12-25, after this file was written, in the words "Keep the key and the session": the high-score key stays (D-41) and so do the play sessions (D-40).

### Locked Decisions

Points, times and counts are starting values in `src/game/tuning.ts`, to be tuned by playing. Times are fixed steps at 120 Hz, never wall clock.

#### Starting a mission
- **D-01:** What a catch does is decided in one function, in a fixed order: lock, then mission, then a plain catch. The lock is never lit in this phase. Every catch still pays its 2,500.
- **D-02:** The saucer is lit from the first ball. A catch while it is lit starts the next mission at once, also when that catch ends the skill shot. There is no selection and no qualifying step.
- **D-03:** The queue starts as Stoke the Coils, Crank the Dynamo, Clear the Shutters, Trace the Cable. A completed mission leaves it, and a failed one goes to the back. The order survives a drain and starts afresh with a new game.
- **D-04:** When all four are done, the queue fills again in the first order, so there is still a goal. Repeats pay points but no promotion.
- **D-05:** The ball is held for about 1.5 s when a mission starts, so that its name can be read. Every other catch keeps the 1 s the user approved: `SAUCER_HOLD_STEPS` stays 120 and the longer hold is a value of its own. The warning before the eject stays 0.5 s. Check the longer hold against the 1,200 steps that may pass between a tilt with a held ball and the next serve (425 are used today).
- **D-06:** A catch while a mission runs is a plain catch. It stops the clock for the hold and changes nothing else.

#### What counts
- **D-07:** Only what scores counts, through the same switch report the score uses: a bumper hit, a paid turn of the spinner, a target that falls, a paid orbit. There is no second definition of a hit. One shot can count several times (three targets are three).
- **D-08:** Goals are 10 bumper hits, 20 spins, 5 targets and 3 orbits, as MISS-02 has them. The bank stays as it stands when Clear the Shutters starts.
- **D-09:** Research measures how often each mission can be finished by aimed play, before the counts are fixed. There is reason to doubt some of them: of 144 starts per bat, 19 pay the right orbit and 12 the left; 11% of right-bat flips drop a target; and the bot's ball lasts about 12 s against a 40 s timer. A count may be lowered to make a mission possible. Report each change to the user with its number.

#### Timer and endings
- **D-10:** Each mission has 40 s. The clock starts when the saucer sends the ball off. It stands still while the ball is held, on the plunger, or in the chute after a ball save, and runs again when the ball clears the chute, the same test that starts the ball save.
- **D-11:** "Held" is read from the ball's role in the ledger, not from the saucer. The lit time of the spinner uses the same signal, which settles that row of the Phase 9 ledger. Phase 11 can then freeze the mission clock with the same input.
- **D-12:** One tick per second sounds in the last 5 s. At zero a hidden grace of 2 s follows: the display shows 0, and shots still count and can complete the mission. A catch during the grace ends the old mission as failed and starts the next one.
- **D-13:** Time-out, a lost ball, a tilt and a ball given up by ball search all end the mission as failed. It costs the progress and nothing else, and the saucer is lit again at once. A ball save, by kickback or re-serve, keeps the mission, its progress and its time. A completion on the same step as the drain counts.
- **D-14:** Every mission is driven to each ending in a test: completion, time-out, drain, tilt, give-up, game over. The state must be idle afterwards, and a second game must start clean. Each piece of new state names its lifetime: ball, game or stored.

#### Showing what to shoot
- **D-15:** The table comes first and text only names the goal. Each mission shot gets an insert of its own next to it (bumpers, spinner, bank, both orbits, saucer), all in one new color and one shape that mean "shoot this". They blink at the existing 2 Hz. The lamps from Phase 9 keep their meaning and are not reused, because the spinner bolt already blinks when its light runs out.
- **D-16:** At most one goal blinks at a time: the saucer's insert when a mission can be started, or the shots of the running mission. Trace the Cable blinks both orbits.
- **D-17:** Mission name, count and time left get a row of their own with a fixed height, never the status line. In play the row is never empty: without a mission it reads `SHOOT THE SAUCER`. Time is shown in whole seconds, rounded up.
- **D-18:** The status line and screen readers get only the start, completion, rank-up and failure of a mission, never the count or the clock. Texts stay within 23 characters. `MISSION DONE 125,000` fits, `MISSION COMPLETE 125,000` does not.
- **D-19:** The rank is always visible during play. After a game the HUD shows the rank reached and the best rank. Before the first game it shows the best rank, if there is one above Stowaway.
- **D-20:** The new lines must not widen the side panel, because its width decides between side and bar layout. The bar grows by one row at most and keeps its height in every state. Nothing clips or covers the table at 320, 345 and 375 px, tested with the longest mission, rank `DAWNWARDEN`, an 8-digit score and `MUTED` showing.

#### Payoff, points and ranks
- **D-21:** A mission pays 50,000 plus 25,000 for each different mission already completed in this game, so 50,000 to 125,000. A repeat pays 50,000.
- **D-22:** Points, fanfare, lamp sweep and rank-up start on the same step. The rank text follows the completion text in the status line. The fanfare ranks highest in the voice pool, and only one headline sound plays at a time.
- **D-23:** The lamp sweep goes once around the table in about 1 s, each lamp once and without strobing. Failure is quiet: a short low sound and `TIME UP`, or nothing extra when the ball is lost.
- **D-24:** Ranks are Stowaway, Wickhand, Lampwright, Skykeeper, Dawnwarden. The first completion of each mission promotes by one, and so does the first jackpot of a game. The ladder stops at Dawnwarden and never goes down within a game.
- **D-25:** The best rank gets its own key, `flippers.bestrank.v1`, read and written with the same guards as the high score. Anything but a known rank counts as none. It is saved at the promotion and not at game over, so closing the tab does not lose it. — **Reversibility:** costly — renaming the key or its format later drops every saved rank unless code reads the old one.

#### End-of-ball bonus
- **D-26:** The total is multiplied by the rank at the drain, 1x to 5x. The multiplier has its own row above TOTAL from 2x on, so a tally at Stowaway looks and lasts as it does today. A tilt still forfeits everything.
- **D-27:** Targets, spins and orbits join the bonus as rows of their own, shown only when the ball had any: 1,000 per target, 100 per spin, 2,000 per orbit.
- **D-28:** The row `BANKS` means the three top lanes and is renamed, because the table now has a drop bank. The UI contract picks the word.

#### Inherited look findings
- **D-29:** Bar layout: 06.4 IN-01 (score and Mute overflow below about 345 px), the bar hint at 320 and 345 px, and 06.4 WR-01 (the boot-call test that proves nothing) are settled with the new HUD rows.
- **D-30:** UI-06: a short landscape window gets a narrow HUD column beside the table, not a bar above it, so the table can use the full height.
- **D-31:** UI-07: the FPS readout shows only with `?debug=1`.
- **D-32:** UI-08: the ring of a saucer catch runs from 0.18 to 0.36 m in a lighter blue, with the distance to the raised bats checked again. UI-09: with reduced motion, a lit spinner that turns gets an outline just outside its teal one.
- **D-33:** The user approved the look that D-30 to D-32 change. Show each before and after at the last play session.

#### Proving that approved play still holds
- **D-34:** The rules of this phase, the new bonus rows and the longer hold included, sit behind one switch in `composeGame()`, like `targetRules`. With it off, both closed sets of recordings stay bit-identical. No recording, stored table or approved value is written over. — **Reversibility:** costly — Phases 11 and 12 prove their changes the same way.
- **D-35:** Inserts are lamps, not table elements, so `TABLE_SPEC` does not change here. The task of giving the set `v1.1-targets` its own element list goes on to Phase 11, as the Phase 9 ledger allows. If a plan does add an element, that task comes first.
- **D-36:** After the user's approval a new set is recorded once: a whole game with a mission completed, one failed, a rank-up and a multiplied bonus. Phases 11 and 12 need it to show that a one-ball game has not changed.
- **D-37:** Scripted players check the points: one that does nothing, one that repeats a single shot and one that aims at the lit shot. The aiming one must score clearly best, and the idle one must hardly ever complete a mission.
- **D-38:** Frame cost is measured again with all inserts blinking. At pixel ratio 2 it is already over the 144 Hz limit (8.04 ms against 6.9 ms), and Phase 11 owns that. This phase must not add noticeably to it.

#### Process
- **D-39 [informational]:** The UI contract (`/gsd-ui-phase 10`) comes before planning, as the roadmap asks.
- **D-40 [informational]:** *Confirmed by the user, 2026-12-25.* The user plays twice: once when missions, HUD and ranks work, to judge counts, timers and whether it is clear what to shoot, and once at the end with everything in, at 60 and 144 Hz. Neither answer may be filled in automatically. An automatic chain stops there and waits for the user's own words.
- **D-41 [informational]:** *User decision, 2026-12-25:* the high score keeps its key, `flippers.hiscore.v1`. It is not asked again at a play session. An old record is simply beaten, and jackpots will move the scale again in Phase 11.
- **D-42 [informational]:** Review rounds are capped when planning. Every finding is fixed, rejected with a reason or handed to a named phase before the phase closes.

### Claude's Discretion

- Insert shape, color and exact places, the layout of the new HUD rows, and message wording within 23 characters. The UI contract settles them within D-15 to D-20.
- Sound recipes for start, tick, completion, rank-up and time-out, within the 16-voice pool.
- What the lamp sweep looks like with reduced motion.
- How the mission engine is split into modules, as long as it stays out of `GameSession` and has no world, clock or random source.

### Deferred Ideas (OUT OF SCOPE)

- A column of rank lamps, or one lamp per finished mission, on the playfield. A nice fit for the theme, but no requirement asks for it and it adds to the frame cost.
- Lock before mission at the saucer, and the first-jackpot promotion: connected in Phase 11, where RANK-01 is checked again.
- Its own element list for the set `v1.1-targets`: Phase 11 (D-35).
- Higher mission values after the finale: Phase 12.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|---|---|---|
| MISS-01 | Player can start a mission by shooting the lit saucer, which is lit from the first ball; one mission runs at a time | Seams: `onSwitch("saucer")`, saucer priority, `onGameStart()` |
| MISS-02 | Player can complete four original missions: Stoke the Coils (about 10 bumper hits), Crank the Dynamo (about 20 spins), Clear the Shutters (about 5 drop targets) and Trace the Cable (about 3 orbit shots) | "Mission counts": rates, completion shares, shot windows. Shutters needs a lower count |
| MISS-03 | Player can see what to shoot: the needed shots blink, and the HUD shows the mission name, progress count and time left in both side and bar layouts | "HUD fit", "Places for the inserts", Seams for lamps |
| MISS-04 | Player gets a fair timer: about 40 s, paused while the ball is held or on the plunger, with a warning sound in the last 5 s and a short grace after zero | Step order, ledger roles, both clock questions |
| MISS-05 | A failed mission costs only the attempt: no points or rank are lost, the saucer relights, and that mission moves to the back of the queue. A ball save keeps the mission running; losing the ball ends it | Step order, state table, Pitfall 2 |
| MISS-06 | Player gets a clear payoff for completing a mission: points, sound and a lamp sweep, together with any rank-up | Seams for sweep and cues, Pitfall 3 |
| RANK-01 | Player climbs five original ranks (Stowaway, Wickhand, Lampwright, Skykeeper, Dawnwarden); the first completion of each mission and the first jackpot of the game each earn one promotion | Ladder in `ranks.ts`, jackpot as an input |
| RANK-02 | Player can always see the current rank on the HUD; it survives a drain and resets with each new game | State table; reset at the start, not at game over |
| RANK-03 | Player's best rank is saved in the browser beside the high score, and blocked storage never breaks play | Copy of the `HighScore` guards, stored digit |
| BONUS-01 | Player's end-of-ball bonus is multiplied by rank, from 1x to 5x (replaces the v1.0 idea of a drop-bank multiplier) | Seams for multiplier and rows, tally length, scores before and after |
</phase_requirements>

## Decisions the measurements contradict

Take these to the user or settle them in the plan. The first two matter most.

| # | Decision | What was found | Proposal |
|---|---|---|---|
| 1 | D-08, MISS-02: Clear the Shutters needs 5 targets | **Practically impossible.** 1 of 707 starts reached 5 targets, over four scripted players [M]. Balls that lasted the whole 42 s dropped 0.5 to 1.8 targets on average | **2 targets.** 12 to 31% then finish it. With 3 it is 2 to 7%. Tell the user the number (D-09) |
| 2 | D-37: the aiming player must score clearly best | **A player who only ever shoots the saucer scores more:** 606,000 ± 35,000 against 367,000 ± 14,000 per game [M]. Its balls last 46 s instead of 29 s. Per minute of play the two are equal, 261,000 and 251,000. It is so today already: 347,000 against 245,000 | Do not write the test as "aiming beats every other player per game". Compare points per minute with the saucer player, and points per game with the idle one and the bumper player. Name it to the user at the first play session. The jackpot of Phase 11 sits at the same saucer |
| 3 | D-26 "a tally at Stowaway looks and lasts as it does today" against D-27 | Both cannot hold. With the three new rows a tally at Stowaway is longer whenever the ball had a target, a spin or an orbit. All rows: 6 kinds and the multiplier, 48 × 7 + 120 = 456 steps = 3.8 s, against 264 today (computed from `bonusDurationSteps`) | Read D-26 as "no multiplier row at Stowaway". A bat press still skips the tally |
| 4 | D-11: the lit spinner uses "the same signal" as the mission clock | Only half of it. The mission clock also stops on the plunger and in the chute. The spinner's light runs on there, by D-10 of Phase 9 and R1-IN-07 [C: 09-REVIEW-LEDGER.md:19] | Two questions to the ledger: "is a ball held" (spinner, save, grace) and "does the mission clock run" (a ball has the role `inPlay` and none is held) |
| 5 | D-29: the bar overflows below about 345 px | It also overflows **at 345 and 375 px after a game**, with an 8-digit score and `MUTED` [M]. The high score shares the narrow right column with Mute and pushes it out | Give the high score a row of full width. See "HUD fit" |
| 6 | D-13: "a ball given up by ball search" ends the mission | Ball search runs only while tilted [C: src/game/game-session.ts:783-788], so the tilt has already ended the mission | Keep the test. Expect "tilt" as the reason and nothing more at the give-up |
| 7 | D-10: the clock stands still in the chute after a ball save | A ball in play can also fall back into the open chute. It keeps the role `inPlay` until it rests, so the clock runs for about 130 steps = 1.1 s, in 338 of 900 balls [M] | Accept it. It is the test D-10 asks for, and costs 1 of 40 s. Say so in a comment |

**Not contradicted:** 10 bumper hits, 3 orbits, 40 s, 2 s grace, 23 characters, the 180-step hold, and all points.
**Worth a word to the user:** 20 spins is possible but hard for a player who does not aim (8%). 15 gives 15 to 85% depending on the player.

## Summary

The four missions differ a lot in difficulty. Ten bumper hits happen almost by themselves. Three orbits and 20 spins need aim. Five drop targets do not happen: the table gives 1.2 to 1.5 targets per 40 s of play whoever plays, and that is a property of the approved geometry. Lower that count to 2. An idle player finishes nothing in 300 games and never gets past 5 bumper hits, so lower counts are safe.

Missions mostly end because the ball is lost, not because time runs out. The hand's ball is gone 13 s after a mission starts (median). Only 11 to 20% of the starts of hand and trapper reach the end of the clock, up to half with the look-ahead player. The timer, the tick and the grace will therefore be met mainly by better players, and need tests of their own because whole games seldom reach them.

The code is ready for this. The scored switch stream, the ledger roles and the calls for serve, re-serve, lost ball, tilt and game over all exist. Within a step every award comes before the drain is worked through, so a completion on the step of the drain counts with no extra work. Four things need a new seam: the hold length per catch, a "new game" call, the rank at the moment of the tally snapshot, and the switch in `composeGame()`.

**Primary recommendation:** one pure module `missions.ts`, fed through a fan-out in `composeGame()`, behind `missionRules` (default on, off in every existing replay scenario), with counts 10, 15, 2 and 3 as starting values.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|---|---|---|---|
| Missions, queue, clock, rank | Rules (`src/game`, fixed step) | — | Must replay bit for bit at 60, 120 and 144 Hz |
| Bonus rows and multiplier | Rules (`bonus.ts`, `GameSession`) | HUD shows them | The session credits the total |
| Best rank | Browser storage behind a guarded class | Rules call it at the promotion | Same pattern as the high score |
| Goal inserts, sweep | Presentation (`src/render`, step clock) | Rules give getters | Never written by the rules |
| Cues | Presentation (observer to cue queue to audio) | — | Diffs getters once per step |
| Mission row, rank, best rank | DOM (`index.html`, `src/ui/hud.ts`) | `main.ts` measures the layout | Text is DOM only, the canvas paints none |

## Project Constraints (from CLAUDE.md)

- Browser only, 60 fps, nothing allocated per frame or step. Vanilla TypeScript 5.9.3, Vite 8.4.5, Planck 1.5.1. No UI framework, no state-machine library.
- Everything is drawn in code and all sound is synthesized. No asset files.
- Do not add a dependency without asking. None is needed.
- Vite does not type-check: `npx tsc --noEmit` has to run.
- Work goes through a GSD command.
- From the user's own profile: visual defects count as bugs, verify a fix before reporting it, keep messages short.

## How it was measured

The probes built the real game with `composeGame()` on `TABLE_SPEC` and wrapped the rule hooks (`hooksFor`), so they saw exactly the switches the score uses. A small mission engine with the rules of D-02 to D-13 ran beside it. The probes lived in the scratchpad. The repo was not changed.

| Player | What it does | Sample |
|---|---|---|
| **Idle** | Launches with a random hold of 52 to 90 steps, never flips | 300 games, seeds 1 to 300 |
| **Hand** | The hand of `full-table-game.ts`: flips when the ball is on the bat (`wantsFlip`), 0 to 5 steps late. Does not aim | 600 games, seeds 1 to 300 and 1001 to 1300 |
| **Trapper** | The hand, but it catches every ball the saucer sends off on the raised left bat, then drops the bat and flips after a fixed time that belongs to the shot asked for. Timing error 4 steps = 33 ms standard deviation | 300 games, seeds 1 to 300 |
| **Look-ahead** | Tries flip times in a copy of the world and takes the best for the shot asked for. The same timing error. "with traps" also traps on both bats | 3 to 20 games per row, because one takes a minute |

- Numbers after ± are standard errors. For shares they treat starts as independent. Starts of one game are not quite, so the true errors are a little larger.
- Tables of completion start each mission by a real catch. The mission then runs on for 40 s of clock and 2 s of grace, or until the ball is lost, without stopping at its goal. So one run gives the share for every count.
- The hold was 120 steps everywhere. The clock stands still during a hold, so 180 changes the length of a game and no count.

**What a bot can and cannot tell.** It can show that a shot exists, how wide its time window is, and how often things happen without intent. It cannot say how long a person's ball lasts, how fast a person learns a shot, or what is fun. The look-ahead player knows where a rebound goes, which no person does, but it plans only one flip ahead and never nudges. A practiced person may well be better than all four. **The result that carries over is the order of difficulty and the rate of targets, which hardly moves from one player to the next.**

## Mission counts (D-08, D-09)

### What happens per ball and per 40 s of clock [M]

| | Idle | Hand | Trapper | Look-ahead |
|---|---|---|---|---|
| Balls | 900 | 1,800 | 900 | 21 |
| Mean time in play per ball | 8.6 s ± 0.05 | 25.6 s ± 0.4 | 29.3 s ± 0.8 | 51.9 s ± 8.4 |
| Bumper hits per ball / per 40 s | 1.8 / 8.2 | 16.8 / 26.3 | 18.3 / 24.9 | 29.0 / 22.3 |
| Paid spins | 0.7 / 3.1 | 7.4 / 11.6 | 10.3 / 14.1 | 25.5 / 19.6 |
| Dropped targets | 0 / 0 | **0.90 / 1.4** | **0.98 / 1.3** | **1.5 / 1.2** |
| Paid orbits | 0 / 0 | 1.2 / 1.9 | 1.4 / 1.9 | 4.1 / 3.2 |
| Saucer catches | 0.27 / 1.3 | 1.5 / 2.3 | 1.8 / 2.5 | 6.6 / 5.1 |

Time in play leaves out the plunger, the first way up the chute and the hold. The drain bot's 12 s in Phase 9 is a different player without a ball save.

### How likely each count is [M]

Share of started missions that reach the count before the 42 s are over or the ball is lost.

| Mission | Player | Starts | Lost the ball first | Reached |
|---|---|---|---|---|
| **Coils**, bumper hits | Hand | 277 | 87% | 5: 66%, 8: 53%, **10: 44% ± 3**, 15: 33% |
| | Trapper | 292 | 86% | 5: 69%, 8: 55%, **10: 48% ± 3**, 15: 33% |
| | Look-ahead | 12 | 75% | 5: 92%, 8: 83%, **10: 83% ± 11**, 15: 75% |
| | Look-ahead with traps | 21 | 76% | 5: 76%, 8: 67%, **10: 62% ± 11**, 15: 43% |
| **Dynamo**, spins | Hand | 277 | 87% | 10: 30%, 12: 24%, 15: 15%, **20: 8% ± 2** |
| | Trapper | 318 | 81% | 10: 62%, 12: 57%, 15: 43%, **20: 32% ± 3** |
| | Look-ahead | 13 | 69% | 10: 85%, 12: 85%, 15: 85%, **20: 62% ± 13** |
| | Look-ahead with traps | 18 | 72% | 10: 83%, 12: 83%, 15: 61%, **20: 44% ± 12** |
| **Shutters**, targets | Hand | 277 | 87% | 1: 39%, 2: 14% ± 2, 3: 4% ± 1, 4: 1%, **5: 0%** |
| | Trapper | 287 | 89% | 1: 44%, 2: 17% ± 2, 3: 5% ± 1, 4: 2%, **5: 0%** |
| | Look-ahead | 83 | 53% | 1: 57%, 2: 31% ± 5, 3: 7% ± 3, 4: 4%, **5: 1% ± 1** |
| | Look-ahead with traps | 60 | 90% | 1: 48%, 2: 12% ± 4, 3: 2% ± 2, **4 and 5: 0%** |
| **Cable**, orbits | Hand | 277 | 87% | 1: 51%, 2: 28%, **3: 15% ± 2**, 4: 5% |
| | Trapper | 318 | 81% | 1: 87%, 2: 53%, **3: 32% ± 3**, 4: 14% |
| | Look-ahead | 82 | 51% | 1: 99%, 2: 91%, **3: 82% ± 4**, 4: 71% |
| | Look-ahead with traps | 22 | 73% | 1: 100%, 2: 55%, **3: 45% ± 11**, 4: 27% |

The hand does not aim, so its four rows come from the same 120 games.

**In whole games with the queue of D-03** (counts 10, 20, 5, 3): the trapper finished Coils in 155 of 295 starts, Dynamo in 70 of 264, **Shutters in 0 of 176** and Cable in 16 of 62. The idle player started 247 missions and finished none. Its best was 5 bumper hits, 5 spins and no target.

### Every shot can be made (success criterion 1) [M]

One ball lies still on the raised bat. The bat drops at step 0 and flips at step d, for every d from 2 to 110. "Window" is the longest run of steps that makes the shot. The last column is the best share with a timing error of 4 steps.

| From | Shot | Window | With an error of 2 steps | With 4 steps |
|---|---|---|---|---|
| Left bat | Saucer | d 68 to 78, 11 steps | 99% | 83% |
| | Right orbit and spinner | d 79 to 85, 7 steps | 92%, 7.7 spins on average | 62%, 5.1 spins |
| | A target, off a bumper | d 44 to 52, 9 steps | 98% | 76% |
| | Bumpers | most of d 11 to 67 | 100%, 5.4 hits | 100%, 4.4 hits |
| Right bat | Saucer | d 68 to 78, 11 steps | 99% | 83% |
| | Left orbit | d 79 to 84, 6 steps | 86% | 54% |
| | A target, directly | d 82 to 85, 4 steps | 67% | 38% |
| | Bumpers | as the left bat | 100%, 5.4 hits | 100%, 4.2 hits |

- One flip never dropped more than one target from the left bat, and two only at two single steps from the right bat. So five targets need at least five good shots in 40 s, and the ball comes back uncontrolled after each.
- The direct target shot of the right bat is the left orbit shot as well: d 82 and 84 pay both.
- The saucer sends the ball to the left bat, slowly enough to trap. So every mission starts with one shot of the player's choice, with the shares above.
- For the test of success criterion 1 use `aimed-flip.ts` and the existing floors of `orbit-shots.test.ts` (15 and 9 of 144) and `drop-bank.table.test.ts`. Only a row for "bumper" and one for "spinner" are new.

### Recommended counts

| Mission | D-08 | Start with | Why |
|---|---|---|---|
| Stoke the Coils | 10 | **10** | 44 to 83%. A good first mission, and idle play never got past 5 |
| Crank the Dynamo | 20 | **15** | 20 works too. 15 brings it to 15 to 85%, beside the Cable. Optional |
| Clear the Shutters | 5 | **2** | 5 is out of reach. 2 gives 12 to 31%, 3 only 2 to 7% |
| Trace the Cable | 3 | **3** | 15 to 82% |

If the user wants Shutters to mean the whole bank, 3 is the most that is possible at all, and it stays the hardest mission by far. Keep D-07: no second meaning of a hit to make it easier. MISS-02 says "about", so no requirement text has to change for 15. For 2 instead of "about 5" the wording of MISS-02 needs a change, together with the report to the user.

## Points (D-21, D-26, D-27, D-37)

The key stays `flippers.hiscore.v1` (user decision, D-41). These numbers are for balancing.

### Today and with this phase [M]

Same games, scored both ways. "New" adds mission points (D-21), the three rows (D-27) and the multiplier by the rank at each drain (D-26).

| Player | Score today, mean | median | New, counts 10, 20, 5, 3 | New, counts 10, 15, 2, 3 | Rank at the end (1 to 5) |
|---|---|---|---|---|---|
| Idle, 300 games | 43,300 ± 800 | 39,200 | 43,500 ± 800 | the same | 300 at rank 1 |
| Hand, 600 games | 222,400 ± 4,200 | 202,800 | 300,200 ± 7,000 | 314,000 ± 13,900 (200 games) | 306, 273, 20, 1, 0 |
| Trapper, 300 games | 245,000 ± 6,900 | 222,000 | 366,900 ± 13,600 | 400,400 ± 19,800 (200 games) | 120, 131, 37, 12, 0 |
| Look-ahead, 7 games | 476,300 ± 102,200 | 388,200 | 1,019,800 ± 204,200 | — | 0, 0, 2, 5, 0 |

- A typical game grows by a third to two fifths (medians: hand × 1.35, trapper × 1.41). Good play doubles.
- Highest score in any run: 2,588,900. So 7 digits are common for good play, and 8 digits are a safe worst case for the layout.
- Of the trapper's new score 13% are mission points and 36% are bonus. The multiplier carries more than the mission points. Its bonus per game goes from 55,000 to 130,600.
- With the proposed counts 4 of 200 trapper games reach Dawnwarden, none with the counts of D-08.

### Does farming pay? [M]

| Player, 150 games each unless said | Score today | New | New points per 60 s in play | Ball time |
|---|---|---|---|---|
| Trapper, aims at the mission (300) | 245,000 ± 6,900 | 366,900 ± 13,600 | 250,500 | 29.3 s |
| Trapper, always shoots the saucer | 346,800 ± 15,800 | **606,200 ± 34,700** | 261,100 | 46.4 s |
| Trapper, always shoots the bumpers | 205,400 ± 8,400 | 278,500 ± 13,900 | 216,300 | 25.8 s |
| Idle (300) | 43,300 ± 800 | 43,500 ± 800 | 101,600 | 8.6 s |

The saucer shot is the safest on the table, and each catch gives the ball back under control. That loop is worth it for its safety, not for its 2,500. During a mission it also costs clock. With the proposed counts the gap is the same: 639,100 ± 37,700 against 400,400 ± 19,800, and 275,000 against 277,000 per minute.

**For D-37:** a scripted aiming player costs nothing with the trapper's method: fixed flip times, no look-ahead. Times from the table above: saucer 73, bumpers 46, orbit and spinner 82, target 48. Use 100 games or more per player, in a gate file. Assert: aiming at least 4 times idle, aiming at least 1.15 times the bumper player per game, and the saucer player at most 1.15 times aiming per minute. Today's ratios are 8.4, 1.32 and 1.04. Set the limits from the final numbers.

## Standard Stack

Nothing new. The phase uses what is installed [C: package.json].

| Library | Version | Purpose |
|---|---|---|
| planck | 1.5.1 | Unchanged, no physics work here |
| typescript | 5.9.3 | Closed unions (`CueKind`, `StatusCode`, `SwitchKind`) make a missing case a compile error |
| vite | 8.4.5 | Build |
| vitest | ^4.1.10 | Tests, node environment |

**Installation:** none.

## Package Legitimacy Audit

Not applicable. This phase installs no package.

## Architecture Patterns

### How a hit becomes a mission step

```
 contact events of the step
        |
        v
 router.dispatch() --- bumper, lane, rollover ---+      (drains are only noted in the ledger)
        |                                         |
 reactive.service()  kicks                        |
        |                                         v
 targets.service()  target, orbit, spin, catch -> session.onSwitch()  <- one stream, the score's own
        |                                         |   bonus counters, skill shot
        |                                         v
        |                                  fan-out (new, in composeGame)
        |                                   |                |
        |                              TableTargets      Missions (new, pure)
        |                                                 count, complete, award(), rank-up
        |                                                      |
        |<----- hold length of this catch --- start? ----------+--> best rank store
        v
 session.service()  drain -> save? -> re-serve: mission keeps running
                          -> lost  -> tally snapshot (rank read here) -> onBallLost -> mission fails
        |
        v
 observer.observe() -> cues      lamps.update() -> inserts, sweep      frame: HudView -> mission row
```

### Step order, checked against the code

`beforeStep`: edges, nudges, then `session.tick()` [C: src/harness/compose-game.ts:228-270]. `afterStep`: `router.dispatch()`, `reactive.service()`, `targets.service()`, `session.service()` [C: 276-281].

| Question | Answer |
|---|---|
| **D-13**, completion on the step of the drain | Works as it is. Bumper hits come in `dispatch()`, all others in `targets.service()`. The drain is only a mark in the ledger until `session.service()` [C: game-session.ts:517-533, 1240-1242]. **Condition:** the engine completes and awards inside `onSwitch`, not in a service of its own at the end |
| Bonus of that same drain | `endTurn()` takes the snapshot before it tells `onBallLost()` [C: 571-586]. So the snapshot already sees the new rank, and the mission is still running then. Read the rank there |
| **D-12**, catch during the grace | The catch reaches the engine as `onSwitch("saucer")` after `award(2,500)` [C: table-targets.ts:446-452]. In the grace the engine ends the old mission as failed, puts it at the back of the queue, then starts the next one, all in one call. If only one mission is left in the queue, it starts again. Play and show the start only |
| Where the clock ticks | In `session.tick()`, after `updateRoles()`, at the top of a step [C: 714-737]. Then time-out comes before the hits of that step, and hits of the last counted step still count. Write that down as the rule and test both sides |
| Hold and clock | The catch sets the role `held` in `afterStep`, so the next tick already stands still. The eject sets `inPlay` in `afterStep`, and the next tick runs. The clock stands still for exactly the hold |
| Tilt | `onNudge()` runs before `tick()` and calls `onTilt()` [C: 678-702]. Turns of a plate that still spins pay nothing while tilted, so nothing can complete afterwards |
| Catch while tilted | `isLive()` is false, so there is no `onSwitch` [C: table-targets.ts:450]. No mission starts, and the hold is the normal 120 |
| Turns kept from a launch | They are paid at once when the ball clears the chute [C: table-targets.ts:354-379]. After a ball save with Dynamo running up to 2 count on that step. Fine under D-07 |

### Tilt with a held ball and the longer hold (D-05) [M]

| Hold | Longest from the tilt to the next serve | Limit |
|---|---|---|
| 120 steps | 425, tilt on hold step 1 | 1,200 |
| **180 steps** | **485**, tilt on hold step 1 | 1,200 |

Every hold step was tried, once on today's code and once on a scratch copy with 180. The limit is the test constant `TILT_CAP` in `saucer.table.test.ts:46`. Plenty of room.

### Seams

| What | Attach here | How |
|---|---|---|
| Mission engine | new `src/game/missions.ts` | Pure class like `SkillShot`. Input: switches, a tick with "clock runs", ball lost, tilt, game start. Output: getters. No world, no random source |
| Its events | `SessionTargets`, `game-session.ts:237-250`; `attachTargets()`, 461-465, throws on a second call | Keep one listener. In `composeGame` attach a fan-out that calls the targets first, then the missions |
| New game | `onStart()`, 473-492 | **Missing today.** `onServe()` cannot tell ball 1 of a new game from ball 2. Add `onGameStart()`, called before `serveBall()`. Reset queue, rank and first-completion flags there and not at game over, because the HUD shows the rank reached (D-19) |
| Does the clock run | `BallLedger` roles, `ball-ledger.ts:28`; `updateRoles()`, `game-session.ts:744-753` | New session getter from the roles. A re-served ball has the role `plunger` until it clears the chute, the same line as the ball save's |
| Lit spinner pause | `table-targets.ts:500`, `rule.plate.step(this.isHolding())` | Take "is a ball held" from the session. Give the constructor a default that asks its own saucer, so the probes in `src/harness` need no change. The step of the change is the same, so recordings stay equal |
| Hold length per catch | `Saucer.catch()`, `saucer.ts:61-65`; `serviceSaucer()`, `table-targets.ts:436-456` | The catch comes first and the mission decides afterwards, in `onSwitch`. `tick()` runs before the catches of a step, so changing `holdLeft` right after `onSwitch` is the same as catching with that length. Add `Saucer.extendHold(steps)` or let the policy be asked before `catch()`. The warning, ring and countdown read `getHoldLeft()` and need no change |
| Saucer priority (D-01) | one function in the mission module | Returns `"lock"`, `"mission"` or `"plain"`. The lock is an input that is always false here |
| Bonus counters and rows | `BonusCounters.count()`, `bonus.ts:71-88`: `target`, `spinner`, `orbit` add nothing today | Count them. `BONUS_MAX_ROWS` 3 to 6. The arrays of `BonusTally` have a fixed length of 3, 96-100 |
| Multiplier | `tally.snapshot()`, called in `endTurn()`, `game-session.ts:577` | Pass the rank in. Total = sum × rank. `endBonus()` credits `tally.total`, so the credit and `BONUS n` follow. Decide whether the multiplier is a row that ticks: `revealedRowCount(tally.rows, ...)` drives the ticks [C: presentation-observer.ts:373-378] |
| Tally view | `BonusView`, `hud.ts:476-595`; three slots in `index.html:428-439`; three ids each in `main.ts:356-375` | Six slots, a multiplier row above TOTAL, a word per kind in `BONUS_ROW_WORD`, 435-439 |
| Best rank | new class beside `HighScore`, `high-score.ts:58-95` | Same guards: read once, try and catch, memory wins over a failed write. Store the canonical digit `1` to `5`, accept only `^[1-5]$`. A name could be reworded later. `safeLocalStorage()` is in `main.ts:527-533` |
| Inserts | `LAMP_COUNT`, `lamps.ts:135`; `buildLampShapes()`, 636-676; one row per lamp | Six new lamps make 19. The renderer needs no edit for a new shape or color |
| Sweep | `CHASE_ORDER` and `LampTracker.update()`, `lamps.ts:324-334, 774-838` | A one-shot chase on its own clock. 19 lamps in 120 steps is 6 steps each, longer than the 4 steps of the fade-in |
| Cues | `CueKind`, `cue-queue.ts:31-59`; `RECIPES`; `observe()`, `presentation-observer.ts:219-325` | Diff counters. When a mission completes, skip `bankClear`, `sweep`, `orbit` and `skillShot` of that step: one headline sound (D-22) |
| Mission row and rank | `HudView`, `hud.ts:241-429` | New sinks with a cache per value. Status codes through `StatusCode`, 156-169 |

### State and how long it lives (D-14)

| State | Lives | Reset by |
|---|---|---|
| Running mission, progress, clock, grace | ball | lost ball, tilt, completion, time-out, new game |
| Queue order, missions done, rank, jackpot flag | game | `onGameStart()` only |
| Counters for cues and lamps | page | never, only compared |
| Best rank | stored | never, only raised |
| Bonus counters for targets, spins, orbits | ball | every serve, as the others |

### Recommended files

```
src/game/missions.ts         # engine, queue, clock, saucer priority; missions as data
src/game/ranks.ts            # ladder, multiplier, promotion inputs, best-rank storage
src/game/tuning.ts           # new counts, points and times; plain JSON values only
src/harness/compose-game.ts  # missionRules, fan-out
src/harness/mission-players.ts and *.gate.test.ts   # idle, one-shot and aiming player (D-37)
```

### Anti-patterns

- **A second switch definition** in the engine, for example reading `getDropCount()`. Those counters also run while tilted. Use `onSwitch`.
- **Completing in a service after the session's.** The state is `bonus` by then, `award()` does nothing, and D-13 breaks.
- **Ending the mission in `onReServe()`.** A ball save keeps it.
- **Asking the session for a step number inside the engine.** Pass ages, as everywhere else.
- **Functions, Maps or `Infinity` as exports of `tuning.ts`.** `approved-table.ts` stores every export as JSON and throws on what does not read back.
- **A percent or a changing number in the status line.** It is `aria-live` and would be read out.

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
|---|---|---|---|
| Counting hits | contact listeners | `RuleHooks.onSwitch` | Cooldowns, thresholds and the live gate are already applied |
| Ball in play test | own geometry | ledger roles | One answer for save, clock and Phase 11 |
| Storage guards | a new pattern | copy `HighScore` | Its odd inputs are all tested |
| Blinking | a timer | `LAMP_BLINK_PERIOD_STEPS`, counted from the edge as in `updateSpinner()` | Keeps every blink at 2 Hz |
| Aimed shots in tests | a new flipper rig | `aimed-flip.ts` | Same shot as the reach and orbit probes |
| Whole-game driving | another loop | `drive()` in `replay-drive.ts` | Same rows at every render rate |

## Proof of approved play (D-34 to D-36)

### What the switch has to cover

`missionRules?: boolean` in `ComposeOptions`, default true, and always off when `targetRules` is false. Off means **all** of this is as today:

1. no mission engine and no fan-out call,
2. every hold 120 steps,
3. `target`, `spinner` and `orbit` add nothing to the bonus counters,
4. no multiplier, and at most three rows,
5. no best-rank write.

Point 3 is the easy one to forget: it sits in `GameSession`, not in the engine. `full-table` has targets, spins, orbits, three catches and three tallies, and its rows hold the score and the state. Any of 2, 3 and 4 left on would change it.

### Which closed recordings meet it

| Set | Scenarios that play a whole game | Would change with the rules on |
|---|---|---|
| `v1.1` (`V11_TABLE_SPEC`) | `game`, `nudge`, `ball-search` | No: no new parts on that table, rank stays 1. Switch it off all the same |
| `v1.1-targets` (`TABLE_SPEC`) | `game`, `nudge`, `full-table` | Yes, `full-table` for certain |

Simplest way: the existing scenarios exist only for these closed sets, so write `missionRules: false` into them. They reach `composeGame` in three places: `makeRules()` in `replay-scenarios.ts:144`, `playScriptedGame()` in `scripted-game.ts:180` and `playFullTable()` in `full-table-game.ts:194`. The last two are also used by other tests, so they need a parameter. Add a test like "runs the rules of the new targets only when told to" (`replay-scenarios.test.ts:69-82`), because a scenario that loses the switch may stay green by luck.

### Tests with closed lists that need an entry

| Test | What it pins |
|---|---|
| `cue-queue.test.ts:230-232` | 28 kinds, exactly |
| `recipes.test.ts:118-137` | one recipe per kind, all signatures different |
| `recipes.test.ts:175-197` | the lists of high and low ranks by name; caps of all high sounds together below 16 (6 today) |
| `lamps.test.ts:720-722` | `LAMP_COUNT` is 13 |
| `lamps.test.ts:442-483, 1601` | the attract lap in order, each lamp once in 162 steps. New inserts stay dark in it, or the test changes on purpose |
| `presentation.determinism.test.ts:365, 611` | builds `HudView` with positional arguments, loops over all lamps |
| `hud-layout.test.ts:42-56` | `WORST`: every `StatusCode` with its longest value, else `tsc` fails. At most 23 characters |
| `hud-layout.test.ts:102-112` | the three bar rows as an exact string |
| `hud-layout.test.ts:326-338` | no text below 12 px, sizes in px only (so no `clamp()` or `vw`) |
| `apply-view.test.ts:50-57` | exactly two layout reads |
| `view-transform.test.ts:101-160` | panel edge 284 and bar height 102 as numbers of its own |
| `asset-free.test.ts:276-294` | allowed page elements: `div`, `p`, `span`, `dl`, `dt`, `dd`, `kbd` and the page's frame. No `section`, `output` or `ul` |
| `bonus.test.ts:24-42`, `game-session.test.ts:270, 1054`, `hud.test.ts:547, 790-817`, `game-e2e.test.ts:204` | at most 3 rows and 264 steps |
| `saucer.table.test.ts:44-46` | hold 120, written out. The spawn above the cup makes its first catch a mission start |
| `saucer-bot.test.ts:190, 265`, `lamps.test.ts:1471-1623` | build `TableTargets` or fakes themselves, so 120 stays |
| `compose-game.test.ts:75-100` | order of the calls in a step |
| `approved-table.test.ts`, `replay-targets.test.ts:141-153` | existing values of `tuning.ts` unchanged. New exports are allowed |
| `replay-record.test.ts:271-345`, `replay-scenarios.test.ts:92-95` | the sets, and that `TARGET_SCENARIOS` is just `full-table` |

For `saucer.table.test.ts`: keep the table with `missionRules: false`, and run the same rows once more with a mission start and 180.

### Recording the new set (D-36)

1. A scenario of its own with its own seed, columns and parts list, not in `REPLAY_SCENARIOS` or `TARGET_SCENARIOS`, whose contents are pinned. `replay-targets.test.ts:74`, `replays.record.ts:211` and `replay-record.test.ts:342` look scenarios up in those two lists, so each needs the third.
2. An entry in `RECORDING_SETS` with `closed: false`. While it is open no file of it may be in the repo.
3. Commit everything, get the approval in the user's own words, then `REPLAY_SET=<name> npm run record:replays`. The recorder refuses uncommitted changes in `src`, compares 60, 120 and 144 Hz, and writes the commit into each file. Try it first with `REPLAY_TRIAL_FOLDER` outside the repo.
4. Close the set in the commit that stores it, and add its own replay test, modelled on `replay-targets.test.ts`.

The set also stores every value of `tuning.ts`. After that, a changed count or point value fails the test. So record after the last tuning.

**A seed is easy to find.** The hand completes one mission and fails another in 269 of 600 games [M]. Search again on the final rules, because the longer hold changes every game after its first catch. Add parts for: started, completed, failed, rank-ups, multiplied tallies, time-outs, long holds. A whole game rarely has a completion on the step of a drain or a catch in the grace. Those need unit tests.

## HUD fit (D-17 to D-20, D-29, D-30)

### What the code assumes today [C]

- `applyView()` (`main.ts:305-320`) sets the side form, reads the panel's right edge, and keeps it when `sideHudClears()` says so. Otherwise it sets the bar and fits the table under the bar's height. It runs at boot, on resize and on a change of the pixel ratio, when most lines are still empty.
- `sideHudClears()` (`view-transform.ts:170-172`) looks at the **width only**.
- The side panel's width comes from the status line: `min-width: calc(23 * (1ch + 0.12em))`.
- The bar has three rows. Ball number and high score share the right cell of row 1. Its column is `auto`, the same one as the Mute cell in row 2.

### Measured in headless Chrome [M]

Real `index.html`, in frames of the given size. Consolas is 0.55 em wide. Courier New, 0.60 em, stands for Menlo and SF Mono on Apple devices, whose real width was not measured `[ASSUMED]`. Score `99,999,999`, `MUTED` showing.

| Text at its size today | Consolas | Courier New |
|---|---|---|
| `99,999,999`, 32 px bold | 175.9 px | 192.0 |
| the same at 28 px / 24 px | 154.0 / 132.0 | 168.0 / 144.0 |
| `GAME OVER · PRESS ENTER`, status style | 246.5 | 265.0 |
| `MISSION DONE 125,000`, status style | 214.3 | 230.4 |
| `HIGH SCORE 99,999,999`, 16 px | 184.7 | 201.6 |
| `CLEAR THE SHUTTERS 4/5 40`, 16 px | 219.9 | 240.0 |
| `CRANK THE DYNAMO 19/20 40`, 16 px | 219.9 | 240.0 |
| `DAWNWARDEN`, 16 px / 12 px | 88.0 / 66.0 | 96.0 / 72.0 |
| Bar hint, 12 px with its key caps | 234.6 | 253.3 |

Room for text in the bar: 278 px at 320, 303 at 345, 333 at 375.

**Today's bar.** The number is how far `MUTED` ends beyond the bar's inner edge.

| Window | In play | After a game |
|---|---|---|
| 320 | over by 21 (Consolas), 43 (Courier) | over by 95, 128 |
| 345 | fits, over by 18 | over by 70, 103 |
| 375 | fits, fits | **over by 40, 73** |

- The bar hint fits at 320 and 345 px, in both fonts. That row is settled: no change needed.
- Side panel today: 280.5 × 338.8 px (Consolas), 299 × 337.8 (Courier).

**One layout that fits everywhere.** A sketch for the UI contract, not a decision. Four rows, 126.2 px high in every state:

1. rank (14 px), ball number
2. score at 28 px, `[M] MUTED` without the word "Mute"
3. mission name left, count and time right. After a game the high score, at full width
4. status or hint

With the longest mission, `DAWNWARDEN`, an 8-digit score, `MUTED`, and after a game `DAWNWARDEN · BEST DAWNWARDEN`, nothing passed the inner edge at 320, 345, 375 or 812 px, in either font, in four states [M]. The tightest cell is the score at 320 px in Courier: 168 of 170 px.

**What the fourth row costs** [M]: 24 px of bar. Canvas at 375 × 812: 356 × 674 to 344 × 651 px. At 320 × 568: 232 × 439 to 220 × 416.

### Side panel and landscape

- The two new rows do **not** widen the side panel: still 280.5 and 299.0 px, because the status reserve stays the widest line [M]. They make it 382 px high, so it ends at y 398.
- **So the width test alone is no longer enough.** A window that is wide but less than about 414 px high would cut off the controls list. Let the layout choice look at the panel's bottom as well.
- UI-06 at 812 × 375: today 134 × 254 px of canvas and a ball of 7.5 px. Without a bar the canvas is **190 × 360 px and the ball 10.6 px** [M].
- The column: the side panel without controls list and Windows note, but with the Mute row, is 280.5 to 299 × 196.8 px and fits in 375 px [M]. Beside a 190 px canvas it needs about 530 px of width, if the table is no longer centered in the window but stands next to the column.
- Rule for the choice: side panel if it fits in width and height. Otherwise compute the table for the bar and for the column and take the larger one. At 768 × 1024 that keeps the bar, at 812 × 375 it gives the column (computed).
- 1024 × 768 is a side panel in Consolas and a bar in a 0.60 em font today, because the panel is 18 px wider [M]. The column would improve that.
- `apply-view.test.ts` counts the layout reads and knows two layouts. Put the choice into a pure function in `view-transform.ts`, where it can be tested with numbers.
- WR-01 of 06.4 is still open: the boot-call test also matches the call in `onDprChange`. The fix is written in `06.4-REVIEW.md`: ask for `applyView();` directly before the resize listener, and add the mutation "boot call removed".
- The bonus panel with 6 rows, multiplier and TOTAL is about 315 px high (computed from the CSS). It fits in 375 px. Measure it once it exists.

### Texts, all within 23 characters

`MISSION DONE 125,000` 20, `RANK UP DAWNWARDEN` 18, `TIME UP` 7, `SHOOT THE SAUCER` 16, `CLEAR THE SHUTTERS` 18, `CRANK THE DYNAMO` 16. `MISSION COMPLETE 125,000` is 24 and does not fit, as D-18 says.

## Places for the inserts [M]

Free radius to the nearest solid, sensor line or existing lens, on the shipped table.

| Goal | Place (m) | Free radius |
|---|---|---|
| Bumpers, one for all three | (1.45, 2.45), between them | 0.29 |
| Spinner | (2.55, 1.30), above the plate | 0.30 |
| Bank | (0.22, 2.51) | 0.15 |
| Left orbit | (0.35, 1.60), or (0.45, 2.42) below its arrow | 0.35, 0.20 |
| Right orbit | (2.55, 2.50), below its arrow | 0.22 |
| Saucer | (1.45, 4.32), above the cup | 0.11, tight. (1.75, 4.60): 0.13 |

- The orbit lanes are crowded between y 1.7 and 2.3: bolt and arrows are there. Within that stretch no place has more than about 0.12 m.
- Keep the insert of the left orbit at least a lens apart from that of the bank, or the player cannot tell which one blinks.
- Existing lit colors: lime, amber, teal, violet, green, blue. Orange means drop target, red the drain. The new color must be none of these.
- UI-08: 0.36 m stays 0.28 m clear of the raised bats, whose tips come to 0.64 m from the cup [C: src/table/spec.ts, comment of `RESERVED_SPACE.saucer`]. `SAUCER_CATCH_RING_M` is `1.3 * BALL_RADIUS_M` and the ring doubles, so 1.8 gives exactly 0.18 to 0.36. Its color is shared with the eject sparks (`table-renderer.ts:1216-1218`).
- UI-09: `edge = spinning * (1 - lit)` in `table-renderer.ts:872`.

## Common Pitfalls

### Pitfall 1: Bonus rows that leak past the switch
**What goes wrong:** the closed `full-table` recording fails, or worse, someone explains the difference away.
**Why:** counting targets, spins and orbits happens in `GameSession`, which the mission engine's switch does not reach by itself.
**How to avoid:** first task: add the switch with nothing behind it, and the test that scenarios pass it. Then the rules.
**Warning sign:** `score` differs on the first step after a tally.

### Pitfall 2: The mission clock runs on in a state nobody tried
**What goes wrong:** a mission survives a drain, or a second game starts with progress.
**Why:** five endings, and the clock depends on the ball's role.
**How to avoid:** a table test: every mission × every ending (completion, time-out, drain, tilt, give-up, game over) × (hold, plunger, chute, play). Afterwards: idle, saucer insert on, second game clean.
**Warning sign:** the mission row shows a time while the tally runs.

### Pitfall 3: Two headline sounds and three texts on one step
**What goes wrong:** the last target completes Shutters, clears the bank, ends a sweep and promotes. Four cues and four texts want the same step.
**How to avoid:** the observer plays the mission's fanfare alone. Status order: completion, then rank-up, then the older messages. The rank text needs its own age, because it starts when the completion text ends.
**Warning sign:** `BANK CLEARED` shows while the fanfare plays.

### Pitfall 4: Boot width
**What goes wrong:** a line that is empty at boot grows later and covers the table, as 06.4 WR-02 did.
**How to avoid:** fixed height for the mission row, and the status reserve stays the widest line. Test the longest mission line against `23 * (1ch + 0.12em)` for a ch of 0.5, 0.6 and 0.7 em, like the SCORE label test (`hud-layout.test.ts:374-394`).

### Pitfall 5: The longer hold changes the ball's fate after it
**What goes wrong:** a seed or a scripted game that relied on 120 steps plays differently.
**Why:** the eject is the same, but the hand's bats and any plate that turns are elsewhere 60 steps later.
**How to avoid:** expect every seed of a game with a catch to change (`FULL_TABLE_SEED`, `SEED_WITHOUT_CLEAR`, `saucer.table`, `lamps`, `presentation.determinism`). Look for new seeds. Do not turn the switch off in tests that are meant to cover the shipped game.

### Pitfall 6: Tuning after recording
**What goes wrong:** the new set stores all values of `tuning.ts`. A later change of a count looks like a broken table.
**How to avoid:** record last, after the second play session.

### Pitfall 7: Frame cost
**What goes wrong:** six more lamps with halos on a frame that already misses 6.9 ms at pixel ratio 2 (8.04 ms) [C: 09-20-SUMMARY.md].
**How to avoid:** at most one goal blinks, two lenses at most (both orbits). The worst case is the sweep over 19 lamps, with one or two lit at a time. Give the inserts one shared color: the renderer bakes one halo per color (`table-renderer.ts:446-464`). Measure with `look/shots.mjs --bench`, before and after, on the same machine.

## Code Examples

### The switch (follows `targetRules`, `compose-game.ts:148, 209-216, 276-281`)

```typescript
// Without the targets there is no saucer, so there are no missions either.
const missionRules = targetRules && (options.missionRules ?? true);
```

### The clock question (from `ball-ledger.ts:28` and `firstWithRole()`)

```typescript
/** Whether a ball is held, by the saucer or by whatever Phase 11 adds. */
isBallHeld(): boolean {
  return this.ledger.firstWithRole("held") !== NO_BALL;
}
/** Whether the mission clock runs: a ball is in play and none is held. */
isMissionClockRunning(): boolean {
  return (
    this.state === "playing" &&
    !this.isBallHeld() &&
    this.ledger.firstWithRole("inPlay") !== NO_BALL
  );
}
```

### Hold length of one catch (in `serviceSaucer()`, after `onSwitch`)

```typescript
this.gate.award(SAUCER_POINTS);
this.hooks.onSwitch("saucer", cup.id, false); // may start a mission
// tick() of this step is over, so a longer hold set now counts from this step end.
const steps = this.holdPolicy(); // 120, or the longer one if this catch started a mission
if (steps !== SAUCER_HOLD_STEPS) this.saucer.extendHold(steps);
```

The names `holdPolicy`, `extendHold`, `isBallHeld` and `isMissionClockRunning` are proposals `[ASSUMED]`.

## Values quoted from the code

| Where | Verbatim |
|---|---|
| `src/game/ball-ledger.ts:28` | `export type BallRole = "plunger" \| "inPlay" \| "held";` |
| `src/game/game-session.ts:204` | `export type GameState = "game-over" \| "playing" \| "tilted" \| "bonus";` |
| `src/game/bonus.ts:45, 48` | `export type BonusRowKind = "rollovers" \| "inlanes" \| "banks";`, `export const BONUS_MAX_ROWS = 3;` |
| `src/game/tuning.ts:462, 465` | `export const SAUCER_HOLD_STEPS = 120;`, `export const SAUCER_WARN_STEPS = 60;` |
| `src/game/high-score.ts` | `export const HISCORE_KEY = "flippers.hiscore.v1";` |
| `src/render/lamps.ts:134-144` | `export const LAMP_COUNT = 13;`, `export const LAMP_FADE_IN_STEPS = 4;`, `export const LAMP_FADE_OUT_STEPS = 15;`, `export const LAMP_BLINK_PERIOD_STEPS = 60;` |
| `src/ui/hud.ts:176` | `export const STATUS_TRANSIENT_STEPS = 180;` |
| `src/audio/voice-pool.ts:35, 44` | `export const MAX_VOICES = 16;`, `export type VoicePriority = "low" \| "middle" \| "high";` |
| `src/render/view-transform.ts:54, 57` | `export const HUD_SIDE_GAP_CSS = 16;`, `export const HUD_BAR_GAP_CSS = 8;` |
| `src/game/saucer.table.test.ts:44, 46` | `const HOLD = 120;`, `const TILT_CAP = 1200;` |
| `src/game/game-session.ts:750-751` | `if (b.x + BALL_RADIUS_M < CHUTE_X) this.ledger.setRole(id, "inPlay");` `else if (isRestingInZone(b, PLUNGER_ZONE)) this.ledger.setRole(id, "plunger");` |

## State of the Art

Not applicable: no library or practice outside the repo changes here. `.planning/research/ARCHITECTURE.md`, Part 4, was written on v1.0 code. Its idea (pure engine, missions as data) holds. Its file lines and the "spinner half turn" input do not: the rules report full turns.

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|---|---|---|
| A1 | A timing error of 33 ms stands for a person who can trap and aim | Mission counts | Counts too easy or too hard. The first play session tells |
| A2 | Counts 10, 15, 2 and 3 feel fair | Recommended counts | One number each in `tuning.ts` |
| A3 | Menlo and SF Mono are about as wide as Courier New | HUD fit | The score at 28 px has 2 px to spare at 320 px. A wider font needs 26 px |
| A4 | The limits for the scripted players (4 ×, 1.15 ×) | Points | Set them from the final numbers |
| A5 | The four-row sketch is a good layout | HUD fit | The UI contract decides |
| A6 | Best rank stored as a digit | Seams | Costly to change later (D-25). Settle it in the plan |

## Open Questions (RESOLVED)

1. **Shutters with 2 or 3 targets?**
   - Known: 5 is out of reach, 3 is reached by 2 to 7%, 2 by 12 to 31%.
   - Unclear: how good the user is at this shot.
   - **RESOLVED:** start with 2 (D-08). The user was told the number on 2026-12-25; the first play session (10-08) asks.
2. **Is it fine that a safe saucer loop scores best?**
   - Known: it does so today, and per minute it is no better than aiming.
   - **RESOLVED:** nothing changes in this phase (D-37). The first play session names it to the user, and Phase 11 looks at it again with the jackpot.

The high-score key is settled (D-41) and both play sessions are confirmed (D-40). Neither is open.

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
|---|---|---|---|---|
| Node.js | everything | yes | 26.15.1 | — |
| Chrome, headless | HUD widths, frame cost | yes | at `C:/Program Files/Google/Chrome/Application/chrome.exe` | Edge is installed too |
| 144 Hz screen | second play session | the user's own (09-MEASUREMENTS.md) | — | none, only the user can judge |

**Missing with no fallback:** none.

## Validation Architecture

### Test Framework

| Property | Value |
|---|---|
| Framework | Vitest 4, node environment, jsdom 31 for the page checks |
| Config file | `vitest.config.ts` (unit), `vitest.gate.config.ts` (gates), `vitest.record.config.ts` (recorder, never run in this phase before the approval) |
| Quick run command | `npx vitest run src/harness/replay-v11.test.ts src/harness/replay-targets.test.ts src/harness/approved-table.test.ts src/game --reporter=default` |
| Presentation run | `npx vitest run src/ui src/render/view-transform.test.ts src/sandbox/apply-view.test.ts src/app src/audio src/render/lamps.test.ts src/sandbox/presentation-observer.test.ts --reporter=default` |
| Types | `npx tsc --noEmit` |
| Full suite command | `npm run check`; phase gate `npm run check -- --build --sizes` |

Timed today: quick run 25 s with 725 tests, presentation run 23 s with 675 tests, types 16 s. All pass.

### Phase Requirements → Test Map

| Req ID | Behavior | Test type | Automated command | File exists? |
|---|---|---|---|---|
| MISS-01 | Lit from ball 1, a catch starts one mission, a second catch during it is plain, D-01 order | unit, composed game | `npx vitest run src/game/missions.test.ts src/harness/compose-game.test.ts` | ❌ Wave 0, ✅ |
| MISS-02 | Each mission completes at its count through the real switch stream; every shot can be made from a bat | unit, integration | `npx vitest run src/game/missions.test.ts src/harness/mission-shots.test.ts` | ❌ Wave 0 |
| MISS-03 | One goal blinks, at 2 Hz; row texts for every mission and state; widths | unit | presentation run | ✅ extend |
| MISS-03 | Nothing clips at 320, 345, 375 px and 812 × 375 | browser script | headless Chrome over the built page, both fonts | ❌ Wave 0, a script beside `look/shots.mjs` |
| MISS-04 | Clock stops when held, on the plunger, in the chute; 5 ticks; grace; both edges of the last step | unit, composed game | `npx vitest run src/game/missions.test.ts src/game/missions.table.test.ts` | ❌ Wave 0 |
| MISS-05 | Mission × ending table; queue order; save keeps, drain ends; completion on the drain's step | composed game | `npx vitest run src/game/missions.table.test.ts` | ❌ Wave 0 |
| MISS-06 | Points, cue, sweep and rank on one step; only one headline cue | unit | `npx vitest run src/sandbox/presentation-observer.test.ts src/render/lamps.test.ts src/audio` | ✅ extend |
| RANK-01 | One promotion per first completion and for the jackpot input, stops at 5 | unit | `npx vitest run src/game/ranks.test.ts` | ❌ Wave 0 |
| RANK-02 | Rank survives a drain, resets at the next start, shown in every state | unit | `npx vitest run src/game/ranks.test.ts src/ui/hud.test.ts` | ❌, ✅ |
| RANK-03 | Reload keeps it; throwing getter, read and write; bad values count as none | unit | `npx vitest run src/game/ranks.test.ts` | ❌ Wave 0, copy the cases of `high-score.test.ts` |
| BONUS-01 | Total = rows × rank at the drain; tilt forfeits; lengths for 0 to 6 rows | unit | `npx vitest run src/game/bonus.test.ts src/game/game-session.test.ts` | ✅ extend |
| D-05 | Hold 180 only at a mission start; tilt to next serve below 1,200 | integration | `npx vitest run src/game/saucer.table.test.ts` | ✅ extend |
| D-34 | Both closed sets bit-identical, scenarios pass the switch | integration | quick run, `npx vitest run src/harness/replay-scenarios.test.ts` | ✅ extend |
| D-37 | Scripted players in order | gate | `npm run soak` | ❌ Wave 0, `mission-players.gate.test.ts`, label in `scripts/check.mjs` |
| D-40 | Fair, clear, fun | user only | two play sessions | — |

### Sampling Rate

- **Per task commit:** the quick run, types, and the test file of the part being built.
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check -- --build --sizes` green before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `missionRules` in `composeGame()`, off in every existing scenario, with its own test, before any rule
- [ ] `src/game/missions.test.ts` and `missions.table.test.ts`: MISS-01, 02, 04, 05
- [ ] `src/game/ranks.test.ts`: RANK-01 to 03
- [ ] `src/harness/mission-shots.test.ts`: success criterion 1
- [ ] `src/harness/mission-players.ts` and its gate file: D-37. One game takes about 1 s
- [ ] A width script for the real page. Node tests cannot measure text

**Controls that must fail:** an engine that completes after `session.service()`; a clock that ignores the role `held`; a mission that ends on a re-serve; a full-table replay with the rules on.

## Security Domain

A static page with no server, login or network calls.

| ASVS category | Applies | Control |
|---|---|---|
| V2 Authentication, V3 Session Management, V4 Access Control | no | — |
| V5 Input Validation | yes | The best rank read from storage: accept only `^[1-5]$`, everything else is none |
| V6 Cryptography | no | — |

| Threat | STRIDE | Mitigation |
|---|---|---|
| Changed or broken storage value | Tampering | Strict pattern, never used as an index before the check, never put into markup |
| Storage that throws or is full | Denial of service | Try and catch around the getter, the read and the write; the value in memory stands |
| Markup from text | Tampering | `textContent` only, fixed strings and formatted integers |
| A mission or tally that never ends | Denial of service | Table test over all endings; every timer counts down in steps |

## Sources

**Primary (HIGH):** the code and tests named above, read or run on 2026-12-25; own probes as described under "How it was measured"; headless Chrome for the widths.

**From this project's own records:** 09-MEASUREMENTS.md, 09-REVIEW-LEDGER.md, 09-20-SUMMARY.md, 09-UI-REVIEW.md, 08-UI-REVIEW.md, 06.4-REVIEW.md, 06.4.1.1-UI-REVIEW.md.

**Outside sources:** none.

## Metadata

**Confidence breakdown:**
- Seams and step order: HIGH, read in the code, and the tilt times run.
- Rates and completion shares of the scripted players: HIGH for hand and trapper (hundreds of starts), MEDIUM for the look-ahead player (12 to 83 starts per row).
- What a person will manage: MEDIUM to LOW. That is what the play sessions are for.
- HUD widths: HIGH in Consolas, MEDIUM for other fonts.

**Research date:** 2026-12-25
**Valid until:** the next change to the table, the saucer or the bats. A changed eject or hold changes the seeds.
