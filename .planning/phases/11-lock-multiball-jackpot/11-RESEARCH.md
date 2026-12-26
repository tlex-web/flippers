# Phase 11: Lock, Multiball & Jackpot - Research

**Researched:** 2026-12-26, on `eb48e68` (source of `fbcd1d5`)
**Domain:** rules for two balls on a deterministic fixed-step game, on Planck 1.5.1
**Confidence:** HIGH for engine, one-ball places, lock rate and tilt; MEDIUM for jackpot values (measured on a prototype); LOW for the 99th percentile of a frame

**How to read the tags.** `[MEASURED]` is a number from a run of this session; the command or script stands with it or in "How it was measured". `[PROTO]` is measured too, but on a throwaway prototype of the rules in a scratch copy, so it is no number of the shipped game. `[VERIFIED: file:line]` was read in the code. `[COMPUTED]` follows from measured numbers. `[ASSUMED]` was not checked.

<user_constraints>
## User Constraints (from CONTEXT.md)

> Brought up to date after the user's two answers of 2026-12-26 (D-01, D-02, D-04 to D-06, D-16, D-43). The text of question 1 and the summary below still show the state before them.

### Locked Decisions
Points, times and counts are starting values in `src/game/tuning.ts`, to be tuned by playing. Times are fixed steps at 120 Hz, never wall clock.

#### Lighting the lock
- **D-01:** *User, after the research:* the first lock of a game lights with the second fallen target, each later one with the second cleared bank (LOCK-01, reworded). Fallen targets are counted over the whole game, not per ball, and the same target counts again after the bank has risen: that is the rule that was measured. A lit lock carries over to the next ball. A new game starts with no lock, no progress and the first lock ahead.
- **D-02:** *User:* the first of two banks is kept after a drain. The same holds for the first of the two fallen targets of the first lock. Lock progress lives for the whole game, and the lock lamp shows that one of two is done.
- **D-03:** *User:* a bank cleared during multiball pays its points and nothing else. Counting for the next lock starts at zero when multiball is over.
- **D-04:** One hit or bank clear can count for several things at once: its points, the mission Clear the Shutters and the lock. While the lock is lit, further targets and banks count for nothing but their points and the mission.
- **D-05:** *User:* a player who aims should reach multiball in about every second game. Research measures this with the scripted aiming player before any number is fixed. Measured in `11-RESEARCH.md`, question 1, 400 games per rule: a ball is locked in 17.8% of games with the full bank, in 31.0% with D-06, and in 65.8% with D-01 as it stands now. The user knows these numbers and chose the last.
- **D-06 [informational]:** Not used. It would have kept fallen targets down until the first lock is lit. It reached only 31.0%, so the user was asked again and chose the new D-01 instead. TARG-02 and the bank stay as shipped: the bank still rises for each new ball.

#### Locking a ball and the second launch
- **D-07:** At the saucer the order is lock, then mission, then a plain catch (Phase 10 D-01). With a lit lock the catch locks the ball, also when a mission could be started or is running. During multiball a catch never starts a mission.
- **D-08:** The locked ball stays in the cup with no time limit, and a second ball is fed to the plunger. The player launches it by hand. The ball number does not change, and the bonus counters, inlane flags and tilt meter are not reset.
- **D-09:** The second ball gets no skill shot. It stays one per ball of the game.
- **D-10:** A ball save that is still running ends with the lock. The multiball save takes its place.
- **D-11:** Multiball starts when the second ball has left the chute. The saucer then sends off the first one with its usual warning and eject. A weak plunge that falls back changes nothing: the ball can be launched again and the first one stays held.

#### Multiball save and relaunch
- **D-12:** The save runs for 10 s from the moment the second ball leaves the chute. It is armed once per multiball and never again by a returned ball. Within that time it saves any number of balls.
- **D-13:** *User:* a hidden grace of 2 s follows. The lamp goes out at 10 s, but a drain in the next 2 s is still saved.
- **D-14:** *User:* the center post stays down during multiball. Every saved ball drains and comes back through the chute; there is no kickback.
- **D-15:** *User:* a saved ball is launched automatically with a full plunge. That is the route approved in Phase 9: left orbit, left inlane, left bat after about 2.6 s. It is the same every time, with no random part.
- **D-16:** Never feed or launch while another ball is in the chute. Saved balls wait in a queue and come one at a time. A ball that was saved in time is owed to the player, even if the save runs out while it waits. One exception, for launching only: when two balls both lie still in the chute, the upper one goes first, because the lower one cannot get out (`11-RESEARCH.md`, question 5). Feeding keeps the rule without exception.
- **D-17:** Once the save and its grace are over, there is no further save for this ball of the game.
- **D-43:** *User, after the research:* a ball in play that falls back into the chute during multiball starts by itself with a full plunge, like a saved ball. It costs nothing and does not use the save. The second ball before the start of multiball is still launched by hand (D-08, D-11).

#### Jackpot
- **D-18:** The jackpot is lit as soon as multiball starts. It is scored by a catch in the saucer, and a paid orbit on either side relights it. The orbit rule is the one from Phase 9 (D-11 there); there is no second definition.
- **D-19:** *User:* it pays 40,000 and grows by 20,000 with each jackpot of the same multiball. Each new multiball starts at 40,000 again. There is no upper limit, unless the scripted players show that one is needed (D-32).
- **D-20:** *User:* a ball that scores a jackpot is held for the usual 1 s, with the usual warning. A catch with an unlit jackpot is a plain catch with the same hold. Every catch still pays its 2,500 on top, and the message names only the jackpot.
- **D-21:** The first jackpot of a game promotes by one rank through `Ranks.onJackpot()`. RANK-01 is checked again with it.

#### End of multiball
- **D-22:** Draining one of two balls after the save costs nothing: no bonus, no ball number, no loss of the mission. It sounds and looks lighter than losing the ball. Multiball then ends, and play goes on with the ball that is left. The turn ends with the last ball.
- **D-23:** *User:* a jackpot that is lit at that moment blinks for about 3 more seconds and can still be collected. An orbit no longer relights it. These 3 s stand still while the ball that is left is held.
- **D-24:** Two balls that drain on the same step are both handled, in ascending id order. During the save both come back; after it the turn ends once.

#### Missions during multiball
- **D-25:** A running mission goes on: its shots count, and it can be completed and promote. Its timer is frozen from the lock until multiball is over. `isMissionClockRunning()` says yes today with two balls in play and none held, so it needs a further condition.
- **D-26:** *User:* afterwards the timer continues with what was left, but at least 10 s. This also holds for a mission that was in its hidden grace when the ball was locked.

#### Tilt, game over and restart
- **D-27:** *User:* a tilt while a ball is locked costs the lock, like the bonus and the mission. The locked ball is ejected without points and drains. The next lock needs two banks. Lock progress and a lit but unused lock are not touched by a tilt.
- **D-28:** After a tilt the turn ends when all balls are gone, by the drain or by ball search. That includes a ball that waits on the plunger or in the queue: nothing is fed any more after a tilt. Every way out has to stay within the limit of 1,200 steps from a tilt with a held ball to the next serve, or the limit is changed with a reason.
- **D-29:** A table test plays every state (playing, tilted, bonus, game over) against every event (catch, drain, both drains, tilt, start) with no, one and two balls, held ones included. A watchdog in the soak proves that a game always reaches its end when nobody but the launcher acts. Two rules hold on every step: the balls in the world are the balls in the ledger, and the bonus never shows with a ball in play.

#### Two balls on one table
- **D-30:** The two balls collide with each other everywhere, and a ball in play bounces off a ball in the cup. Today a held ball is taken out of the simulation (`holdBall()` calls `setActive(false)`), so a second ball would roll straight through it. Research finds a way that leaves games with one ball bit-identical. A ball that meets an occupied cup is not caught and scores nothing.
- **D-31:** The first wave is groundwork that nobody can see: kicks and sensor cooldowns per ball, orbit flag and target sweep per ball, a feed path of its own for an extra ball, drawing matched by ball id, and a soak with two balls. Games with one ball stay bit-identical before the first rule of multiball lands. The places are listed in the ledgers of Phases 9 and 10. The row "whose turns a turning plate pays" is settled here with its failing test. — **Reversibility:** costly — every rule of this phase and the finale read the per-ball state afterwards.

#### Proving it
- **D-32:** The scripted players are measured again with 400 games each, and `REFERENCE` gets the new numbers. Aimed play has to beat doing nothing and repeating one shot. Look above all at the player who only shoots the saucer (589,000 against 380,000 per game in Phase 10). If a value has to change for this, tell the user the number.
- **D-33:** The rules of this phase sit behind one switch in `composeGame()`, like `missionRules`. With it off, the closed sets `v1.1`, `v1.1-targets` and `v1.1-missions` stay bit-identical. No recording and no approved value is written over. — **Reversibility:** costly — Phase 12 proves its changes the same way.
- **D-34:** `v1.1-targets` and `v1.1-missions` get an element list of their own in the groundwork wave, before any new element. Do it even if this phase adds none, so that it is not handed on a third time.
- **D-35:** After the user's approval one new set is recorded. It has to contain a lock, a ball-to-ball hit and a jackpot, assert that it does, and be bit-identical at 60, 120 and 144 Hz.
- **D-36:** Frame cost is measured in the browser at the busiest moment: both balls in the bumpers, a jackpot, all lamps, at pixel ratio 1 and 2. At pixel ratio 2 it is already over the 144 Hz limit (99th percentile 8.04 ms against 6.9 ms). First look for savings. If it stays over the limit, the user decides whether to accept it.
- **D-37:** A jackpot sound is never cut off by bumpers, tested with both balls in the bumpers.

#### Status line
- **D-38:** *User:* the tilt `WARNING` moves up, right behind `NEW HIGH SCORE`. Only `TILT` and `NEW HIGH SCORE` stand above it. A covered message shows again for what is left of its time. The order at `StatusCode`, the table in the UI contract and the tests of the order change together. This closes E-1 of the Phase 10 UI review.
- **D-39:** New messages (ball locked, multiball, jackpot with its value, jackpot lit) stay within 23 characters. The UI contract gives them their places below `WARNING`. The message that tells the player to launch the second ball must be readable for as long as that ball waits.

#### Process
- **D-40 [informational]:** `/gsd-ui-phase 11` comes before planning: lock and jackpot lamps with their own color and shape, the look and sound of Double Dawn, new messages.
- **D-41 [informational]:** The user plays twice, as in Phases 9 and 10: once when lock, multiball and jackpot work, to judge feel, frequency and values, and once at the end with everything in, at 60 and 144 Hz. Neither answer may be filled in automatically.
- **D-42 [informational]:** Review rounds are capped when planning. Every finding is fixed, rejected with a reason or handed to a named phase before the phase closes.

### Claude's Discretion
- How the held ball becomes solid (D-30), as long as games with one ball stay bit-identical.
- What happens to the lit time of the spinner while one ball is held and the other is in play. Suggested: it stands still only when no ball is in play.
- Whether lock, multiball and jackpot are one module or several. They stay out of `GameSession` as far as possible, like the missions, and multiball is a count of balls, not a new `GameState`.
- Sounds, lamps, particles and shake within the voice pool, the 2 Hz blink limit and reduced motion. The UI contract settles them.

### Deferred Ideas (OUT OF SCOPE)
None came up in the discussion. Already placed elsewhere: super jackpot (JACK-02) and extra ball (XBALL-01) under Future Requirements, First Light and higher mission values in Phase 12.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| LOCK-01 | Light the lock with two fallen targets, counted over the game (first lock), or two cleared banks (later locks), lock a ball in the saucer; a lit lock carries over | Question 1: 65.8% of aiming games get there with this rule. Open Question 1 is answered. Pattern 1 (module), Pattern 4 (hold without an end) |
| MBALL-01 | Second ball launched while the first is held; the saucer releases the first once the second leaves the chute | Question 5: `inPlay` is already the test for "left the chute". Pattern 3 (feed path) |
| MBALL-02 | Draining one of two costs nothing; the turn ends with the last ball | Pattern 3: the turn ends when ledger **and** queue are empty. Question 3, row S1 to S4 |
| MBALL-03 | Save of about 10 s, saved balls relaunch by themselves | Question 5: feed when the chute is free, launch after 12 steps of rest, never before 3 |
| MBALL-04 | Mission timer frozen, none starts; no hang on tilt, drain, game over, restart | Question 4: at most 859 of 1,200 steps over 1,281 tilts `[PROTO]`. Without a new rule the game hangs, shown by a control |
| MBALL-05 | Two balls collide believably, never escape, 60 fps, bit-identical replay | Question 2 (solid held ball, one-ball games unchanged), two-ball soak: 0 crossings in 2,700 cases, Question 7 |
| JACK-01 | Jackpot at the saucer from the start, relit by an orbit, worth more each time | Question 6: 1.8 jackpots per multiball, at most 7 `[PROTO]`; no upper limit needed |
</phase_requirements>

## Summary

The engine side is safe. A held ball becomes solid when it is a **static body, and only while another ball is on the table**. In 24 whole one-ball games every step stayed bit-identical, and the full unit suite with all three closed recording sets passed with that change; the only test that fails is the one that states "another ball passes through it". The obvious shortcut, a static body for every hold, changed all 24 games.

The rarity is the main finding for the user. An aiming player clears the bank 0.24 times per game and gets a ball locked in **17.8% of games** (71 of 400). The target is about 50%, so **D-06 is triggered**. But D-06 only lifts it to **31.0%** (124 of 400). It does not reach the target, and CONTEXT.md says that any other loosening needs a new question. That question should go to the user before the lock's numbers are planned.

Three things would hang or misplay without a rule of their own: a ball on the plunger after a tilt never leaves the table; two balls in the chute block each other when the lower one is launched; and a ball in play falls back into the chute in about every third multiball, where nobody launches it. All three have a small, tested answer below.

**Primary recommendation:** build the groundwork first (per-ball rules, feed queue, solid hold, element lists), all of it behind unchanged one-ball recordings; put the rules in one pure module `src/game/multiball.ts` behind a switch `lockRules` in `composeGame()`; and ask the user Open Question 1 before fixing how the first lock is lit.

## The seven questions, answered

### 1. How often does an aiming player reach multiball? (D-05, D-06)

**D-06 is triggered.** `[MEASURED]`, 400 games each, seeds 1 to 400, player `aiming` of `mission-players.ts`. "Locked" means: the bank was cleared, and later in the same game a live catch in the saucer followed.

| Bank rule | Clears per game | Lock lit | **Ball locked** |
|---|---|---|---|
| **As shipped** (rises for each ball) | 0.237 ± 0.023 | 89 (22.3% ± 2.1) | **71 (17.8% ± 1.9)** |
| **D-06** (fallen targets stay down until the first lock is lit) | 0.412 ± 0.029 | 149 (37.3% ± 2.4) | **124 (31.0% ± 2.3)** |

Target of the user: about 50%. Shipped 17.8%, with D-06 31.0%.

The rate does not depend on how clever the player is about it `[MEASURED]`, 400 games each:

| Variation | Shipped bank, locked | D-06, locked |
|---|---|---|
| Aims at the saucer as soon as the lock is lit | 71 (17.8%) | 124 (31.0%) |
| Aims at the targets until it is lit, then at the saucer | 63 (15.8%) | 119 (29.8%) |
| As shipped, but with half the timing error of the hand (2 steps for 4) | 61 (15.3%) | 121 (30.3%) |
| For comparison, 100 games: `bumpers` / `saucer` | 13 / 13 | not measured |

The bottleneck is the third target, not the catch: 80 to 83% of lit locks are also used. How it looks if the **first** lock needs fewer fallen targets, counted over the game `[MEASURED]`, 400 games:

| First lock lit after | Bank as shipped, locked | With D-06, locked |
|---|---|---|
| 3 different targets (the bank) | 17.8% | 31.0% |
| **2 fallen targets** | **65.8% ± 2.4** | **61.3% ± 2.4** |
| 1 fallen target | 83.0% | 82.8% |

- Nothing between 31% and 61% was found with these rules. The user's 50% lies between the two.
- "Two fallen targets" would need no change of TARG-02 at all, but it changes LOCK-01 ("by clearing the drop bank"). It is **not** covered by the advance approval. See Open Question 1.
- A second multiball in the same game (two banks) happened in **0 of 400** prototype games. The rule is fine, but a scripted player never sees it.
- D-06 does not hurt the missions: 1,117 started and 452 completed without it, 1,109 and 440 with it `[PROTO]`.
- This compares rules, it is no forecast for a person (`mission-players.ts` says so itself).

**Command.** The probe is in the Appendix. Save it as `src/harness/lock-rate.probe.test.ts`, then

```bash
SEEDS=1-400 npx vitest run src/harness/lock-rate.probe.test.ts --reporter=default            # 95 clears, 89 lit, 71 locked
BANK=keep SEEDS=1-400 npx vitest run src/harness/lock-rate.probe.test.ts --reporter=default  # 165 clears, 149 lit, 124 locked
```

It was tried in this form on seeds 1 to 20 and 1 to 10 and gave the same counts as the runs above. The 400 games were played by the same code in ten processes; one process needs about half an hour.

### 2. How can a held ball stay solid? (D-30)

**Take a static body, but only while a second ball is on the table.** `holdBall()` stays as it is; one private function decides:

```ts
// in PlanckWorld. Called at the end of holdBall(), addBall() and removeBall().
/** A held ball is solid only while another ball is there: alone it stays out of the simulation. */
private refreshHeld(): void {
  const solid = this.balls.length > 1;
  for (let i = 0; i < this.balls.length; i++) {
    const entry = this.balls[i];
    if (!entry || !this.held.has(entry.id) || solid === entry.body.isActive()) continue;
    if (solid) { entry.body.setType("static"); entry.body.setActive(true); }
    else { entry.body.setActive(false); entry.body.setType("dynamic"); }
  }
}
// releaseBall(): "is it held" asks `this.held`, no longer `isActive()`. An active body goes
// setActive(false), setType("dynamic"), setTransform(cup) first, then on as today.
```

Checked against `node_modules/planck/dist/planck.mjs` 1.5.1:

| Option | What the engine does | Verdict |
|---|---|---|
| Static while a second ball is there | `setActive(false)` drops proxies and contacts (2637-2661); `setType()` zeroes the speed, drops the contacts and wakes the body (2571-2602). A static body is never integrated (4283), counts for collision against a dynamic one (2930-2933) and always takes part in the TOI solver (4445-4446) | **Use.** One-ball games never reach the new branch |
| Static for every hold | The proxy stays in the tree, so later contacts come in another order | **Rejected:** all 24 one-ball games differ, from step 930 to 7,659 `[MEASURED]` |
| Stay dynamic, reset place and speed each step | The hit would push it for one step and give the other ball a wrong rebound `[ASSUMED]` | Not tried; not needed |
| A second, static body in the cup | Same effect, but two bodies for one id | Not tried; more parts for nothing |

What was measured on the chosen one:

- **One ball:** 24 whole games (`aiming` and `saucer`, seeds 1 to 12), place, speed, angle and score of every step identical to today `[MEASURED]`.
- **Whole unit suite** in a scratch copy with this change and the fix of R2-IN-01: 3,499 of 3,500 tests pass, among them `replay-v11`, `replay-targets` and `replay-missions` `[MEASURED]`. The one that fails has to change on purpose: `hold-release.test.ts:43`, "keeps the ball in its place for 240 steps, and another ball passes through it".
- **Hits on the held ball:** 2,016 shots from 72 directions at 1 to 20 m/s. 1,797 hit. The other ball never came nearer than 0.184 m center to center (two radii are 0.200) and gained at most 0.03 m/s. Control with today's code: 0 hits, the ball passes through `[MEASURED]`.
- **Rounding:** the static body drifts by up to 9.2e-16 m in the TOI solver. So put it back on the cup's center before the release, or the eject is not bit-equal to the one of an untouched ball `[MEASURED]`.
- **Catch with a ball beside the cup:** the caught ball is put up to 0.079 m into the other one. It is pushed out in one step, at most 1.1 m/s within 30 steps. No fling `[MEASURED]`.
- **Eject into a ball that lies against the cup:** clear after 30 steps `[MEASURED]`.
- **A ball can balance on the held one**, but only within 0.1 mm of the exact middle. It wakes and falls when the held ball goes (`Contact.destroy`, 5911-5914) `[MEASURED]`. After a tilt the locked ball is sent off, so this cannot hang.
- The event is right without a change: `ball-ball`, smaller id first, with the impulse. All rule listeners ignore the kind `"ball"`.

Update the doc comment of `holdBall()` in `src/physics/types.ts:211-217`: it says "other balls pass through it".

### 3. Every place that assumes one ball (D-31, D-34)

From the ledgers of Phases 8 to 10, checked against today's code. **New** marks places no ledger names. All `[VERIFIED]` by reading the lines given.

**Session, `src/game/game-session.ts`**

| # | Line | What it assumes | Needed |
|---|---|---|---|
| S1 | 540-546, 615-627 | Each saved ball goes through `backstop()` and `reServe()`: fed at once, whatever is in the chute. The save is spent by the first one, so a second drain in the same step is lost | Queue, fed when the chute is free |
| S2 | 548 | Turn over when the ledger is empty | And the queue is empty |
| S3 | 748-749 | The save's clock follows `activeBallId` | The multiball save has a clock of its own |
| S4 | 418, 638, 751 | One `kickedBall`, one grace | Fine: the lock ends the save (D-10), the post stays down (D-14). End the grace at the lock |
| S5 | 760-770 | Roles per ball already. A launched ball stays `plunger` until it clears the chute | Use this as "the second ball left the chute" |
| S6 | 799-833 | The search waits until **every** ball lies still, and gives up all at once. **New** as a time problem: see question 4 | Count per ball |
| S7 | 842-846 | `isStuck()` leaves out the plunger zone, so a ball there is never given up. **New** | Question 4 |
| S8 | 871, 1126 | The first ball with role `plunger`. The hint would show for a saved ball | Hint off from lock to end of multiball |
| S9 | 1139-1144 | `activeBallId` takes the older of two resting balls. **New:** when that is the lower one, neither leaves the chute | The upper one, and never one that starts by itself |
| S10 | 1168-1174 | The mission clock runs with two balls in play and none held | One more condition (D-25) |
| S11 | 1233-1257 | `serveBall()` resets counters, tilt, inlanes, skill shot and save; `reServe()` disarms the skill shot. Both tell the targets | A third path that does none of it (D-08, D-09) |

**Rules**

| # | Line | What it assumes | Needed |
|---|---|---|---|
| R1 | `reactive-elements.ts:268`, 405-407, 483, 515 | One `pendingBall` per element: of two balls that hit a bumper in one step only the later one is kicked | A list per element |
| R2 | `reactive-elements.ts:266`, 278, 444, 500 | One cooldown per element: the second ball is not kicked for 6 steps, and scores no lane for 30 | Per ball |
| R3 | `reactive-elements.ts:134` | **New:** `RuleHooks.onSwitch()` has no ball id, so nobody can say whose orbit a bumper ends (R4) | Add the id. `tsc` then names every wrapper |
| R4 | `orbits.ts`, `table-targets.ts:283`, 317, 335, 353, 367, 388, 476, 547, 670 | One bat touch for the table. A bumper hit, a catch, a re-serve or a ball in the chute takes it from the other ball | A flag per ball; the lamp is lit when any ball has it |
| R5 | `table-targets.ts:284`, 324, `drop-bank.ts:136-139` | One number of the shot. **New:** with a number per ball, line 136 (`shot < chainShot`) drops the sweep of the ball whose bat touch is older | A chain per ball |
| R6 | `table-targets.ts:222`, 382-394, 525 | One launch. A second launch takes over kept turns, and `launching` marks the crossings of **both** balls | A launch per ball |
| R7 | `table-targets.ts:316-326` | `onServe()` raises the bank, ends the spinner's pay and the orbits | Not called for the second ball |
| R8 | `table-targets.ts:524-525` | A pass too slow to turn the plate decides whose turns are left (R2-IN-01) | Below |
| R9 | `table-targets.ts:531` | The lit time stands for any held ball | Discretion: stands only when no ball is in play |
| R10 | `table-targets.ts:224`, 547-548 | One orbit age: two orbits in one step show as one | Fine for the text; the sound is P2 |
| R11 | `table-targets.ts:269` | A second saucer throws | Stays |
| R12 | `saucer.ts:44`, 48 | One ball held, one awaited. A ball that was sent off and lies near the cup can be caught again when a second one is sent off meanwhile | Rare, no hang; name it in a test |
| R13 | `missions.ts:210` | `saucerUse(false, ...)`: no lock; a catch in multiball starts a mission | D-07 |
| R14 | `missions.ts:327` | A catch in the step of a start is the one that started it | Add the lock's hold |
| R15 | `missions.ts:182` | "Lives for a ball" | Now "for a turn": comment only |

**Drawing, HUD, sound**

| # | Line | What it assumes | Needed |
|---|---|---|---|
| P1 | `interpolate.ts:58-59` | Same place in the list, else no interpolation. `removeBall()` moves the last ball up (`planck-world.ts:720`), so the ball that is left stands still for a frame | Look up by id, two balls: a nested loop, no map |
| P2 | `presentation-observer.ts:309` | At most one orbit per step to withdraw | Withdraw all |
| P3 | `presentation-observer.ts:328-349` | **New:** one `drain` with flash and shake per drained ball, and one `ballSave` per save | One per step, by the table of the UI contract |
| P4 | `presentation-observer.ts` | **New:** `launch` comes from the plunger's release counter, so an automatic launch is silent | Count it (Pattern 3) |
| P5 | `lamps.ts:443-453` | One goal at a time | The contract's table |
| P6 | `lamps.ts:1195-1217` | A held ball or one on the plunger ends the award hold of an arrow that the other ball earned | Per ball |
| P7 | `lamps.ts:1036-1038` | Warning follows the one hold | Fine. A hold without an end must report more than `SAUCER_WARN_STEPS` |
| P8 | `hud.ts:577` | Hint for the ball on the plunger | As S8 |
| P9 | `hud.ts`, `startOn` | The start message fits the fixed hold | The lock's text has its own rule |
| P10 | `moving-parts.ts:112`, 139-150 | One ball sinks or rises. A second catch within 6 steps lets the first jump to full size | Harmless (6%); per ball if cheap |
| P11 | `lamps.ts:164` | `LAMP_COUNT = 19` | 22 |

**Harness**

| # | Line | What it assumes |
|---|---|---|
| H1 | `scripted-game.ts:207-209`, `full-table-game.ts:387-393` | One ball while a turn runs. With two: balls in the world = balls in the ledger, 1 to 2 while playing |
| H2 | `full-table-game.ts:408`, 424, `mission-players.ts:227`, 243 | `getBalls()[0]` is the ball. A player needs "any ball about to reach this bat" and the id of the ball it traps |
| H3 | `soak.ts:850` | Judges ball 0 only. Two balls need `prev` per ball, and `standing` walls once per step |
| H4 | `table-variants.ts:90` | Loops over all balls already |
| H5 | `aimed-flip.ts:106`, `drain-bot.ts:200`, `root-shot.ts:277`, 290, `trap-sweep.ts:136`, `replay-scenarios.ts:201`, 537 | One ball by design. **Leave them alone:** several drive closed recordings |
| H6 | `replay-record.ts:100`, 115, `replay-scenarios.ts:870`, 894 | Both younger sets name `TABLE_SPEC` (D-34). Freeze one list, `V11_FULL_TABLE_SPEC`, in `spec.ts` as `V11_TABLE_SPEC` was in 09-04, and use it in all four places; the two replay tests read it through their set. Both sets have the same elements, so one list does for both |

Already ready for two balls: `BallLedger`, `BallPaths` (4 places each), nudge, `isBankClear()`, sub-stepping, the renderer's ball loops and shadows, `ContactFlash`.

**R8, whose turns a turning plate pays.** The failing test of the ledger was put in and run: **it fails today**, with awards of 100 in the log `[MEASURED]`. With the reviewer's fix (`cross()` returns whether the pass was fast enough) it passes, and so do the other 144 tests of its file and all replays `[MEASURED]`:

```ts
// spinner.ts: cross(speed): boolean. False below SPINNER_MIN_RATE, else true, also when the plate is faster.
if (!rule.plate.cross(Math.hypot(b.vx, b.vy))) continue;
rule.turnsAre = this.launchOf(b.id) ? "kept" : "paid";   // R6: the launch of this ball
```

The first half of the row ("a serve ends the pay") needs no code: the second ball does not come through `onServe()` (R7).

### 4. From a tilt with a held ball to the next serve (D-28)

**Measured worst case: 859 of 1,200 steps, over 1,281 tilts** `[PROTO]`. The limit can stay. Each count runs from the step of the tilt to the next serve or game over and holds the 120 steps of `TILT · NO BONUS`.

| Where the balls were | Tilts | Median | 99% | Longest |
|---|---|---|---|---|
| Locked, second ball at rest on the plunger | 193 | 356 | 492 | 855 |
| Locked, second ball in the chute | 329 | 555 | 820 | 847 |
| Multiball, one held, one in play | 232 | 471 | 741 | 794 |
| Multiball, both in play | 499 | 385 | 709 | **859** |
| One of them in the chute or on the plunger, or one in the queue | 28 | 510 | 781 | 781 |

It holds with three rules. Without the second one the game **hangs**: as a control the prototype kept today's ball search only, and a tilt with the second ball on the plunger had not ended after 20,000 steps.

1. The locked ball warns from the step of the tilt on and goes off 60 steps later.
2. **A ball at rest in `PLUNGER_ZONE` is given up on that step**, as a ball given up by the search (ring and soft tone, as the UI contract says). Only when the tilt came with a lock or in multiball, so that the one-ball game stays as it is. Also on every later step of that tilt: a weak plunge falls back after up to 422 steps.
3. The queue is emptied, nothing is fed.

**One gap that the measurement does not close.** Today the search waits until every ball lies still. If one ball gets stuck while the other rolls for 739 steps, the sum is 739 + 3 x 240 + 120 = **1,579** `[COMPUTED]`. The search had to kick in one of the 1,281 tilts (both balls lay still, 531 steps in all), so a stuck ball is rare but real. **Count still steps and kicks per ball.** Then a ball that is stuck from the start takes 840, and one that is ejected and gets stuck 60 + 185 + 720 + 120 = 1,085. With one ball both ways are the same, so the recordings do not change.

### 5. Two balls in the chute (D-15, D-16)

`[MEASURED]` with the shipped table and ball (`PLUNGER_REST` (3.05, 6.30), zone y 5.6 to 6.4):

- **Fed onto a resting ball**, the two part within one step: the old one lies at y 6.10, the new one at 6.30. **Both count as resting in the plunger zone**, and nothing moves after that.
- **Launching the lower one** at full charge: it reaches y 4.97, the upper one y 1.25. **Neither leaves the chute.** The same at half and at no charge.
- **Launching the upper one** works: it is out after 78 steps, and the lower one still lies ready.
- **Fed too early**, 1 to 60 steps after a full launch: the two do not touch. The danger is only a ball that comes back.
- A launched ball is out after 82 steps at full charge, 124 at 60 steps of hold, 236 at 52. At 50 and less it falls back and lies still after 176 to 422 steps.

**The chute is free when every ball that is not held has `b.x + b.radius < CHUTE_X`.** That is the test that already starts the ball save and moves the role to `inPlay`. It has no upper edge on purpose: a ball over the open top of the lane may still fall in. The longest wait for it was 265 steps `[PROTO]`.

**A ball in play falls into the chute by itself.** In one-ball play 5 times in 14.1 minutes; in the prototype 40 times in 124 multiballs, about every third one. CONTEXT.md and the UI contract do not say who launches it. Recommended: **in multiball every ball at rest on the plunger starts by itself**, except the second ball before the start. Otherwise the mission line says `SHOOT THE SAUCER`, no hint shows, and the ball lies there. See Open Question 2.

**D-16 taken word for word can lock up.** "Never feed or launch while another ball is in the chute" holds for every ball the game feeds. But a ball that falls in from the field can land on one that waits, and then neither may ever start. So the launch needs one exception: two balls that both lie still, the upper one goes first. Feeding keeps the rule without exception.

**When to launch by itself: after 12 steps of rest** (`PLUNGER_HINT_SETTLE_STEPS`), the upper ball first, and only when every ball in the chute lies still. The number matters:

| Steps of rest before a full plunge | Way | First bat after |
|---|---|---|
| 0, 1, 2 | Hits the left sling twice | 382 steps, 3.2 s |
| **3, 5, 12, 30, 80, 200** | **The approved way: left orbit, sling, left inlane, left bat** | **312 steps, 2.6 s** |

The same for all eight combinations of fallen targets `[MEASURED]`. A launch on the first step of rest, the natural way to write it, would play the wrong way every time.

### 6. What the scripted players say about the jackpot (D-19, D-32)

All of this is `[PROTO]`: the rules of D-07 to D-27 in a rough form, 40,000 + 20,000 each, D-06 on. The rules do not exist yet, so none of it replaces the measurement of D-32.

| Player | Games | Points per game | Points per 60 s | Games with multiball | Jackpot share |
|---|---|---|---|---|---|
| Idle | 100 | 43,500 ± 1,500 | 101,700 | 0 | 0 |
| Bumpers only | 400 | 396,600 ± 15,000 | 274,100 ± 5,300 | 27.8% | 4.1% |
| **Aiming** | 400 | **520,300 ± 21,100** | **328,400 ± 6,600** | 31.0% | 6.4% |
| Saucer only | 200 | 739,300 ± 37,700 | 296,900 ± 6,500 | 26.0% | 3.2% |

| Check | Asked | Prototype | Phase 10 |
|---|---|---|---|
| Aiming against bumpers, per game | at least 1.15 | 1.31 | 1.29 |
| Aiming against idle, per game | at least 4 | 12.0 | 9.3 |
| Saucer against aiming, per minute | at most 1.15 | 0.90 | 0.96 |
| Saucer against aiming, per game | not judged | 1.42 | 1.55 |

- **The values fit.** The jackpot does not make the player who only shoots the saucer worse: per minute he falls behind further, because he does not relight.
- **No upper limit is needed.** To see many multiballs, the lock was lit all the time: 1.83 jackpots each over 605, at most 7 (the seventh pays 160,000). 26 had none, 231 one, 223 two, 125 more.
- A multiball lasts 19 s in the median and 22 s on average, 82 s at the longest. The save brought back about one ball each.
- If the first lock came with two fallen targets (Open Question 1), jackpots would weigh about twice as much. That was not played.
- One game now scatters by about 422,000 points (274,000 in Phase 10), so 400 games give an error of 21,000.

**Not measurable before the rules exist:** the new `REFERENCE`; whether a person relights; how the rank from the first jackpot shifts the bonus in the final order of events; the two judged sides of the gate. The prototype's players flip with either bat for any ball and trap one ball at a time, so they play multiball worse than a person.

### 7. Where the frame time goes at pixel ratio 2 (D-36)

`[MEASURED]` on `together`, 1440 x 900, Intel Iris Xe, headless Chrome. Parts of the drawing were left out in turns with the full frame, 40 rounds of 8 frames. The first table is the first run, the second table the second one, in which a frame at ratio 2 took only 4.6 ms, so the two are not to be added. The computer was at 13 to 18% load at the start of the first run and at 51 to 65% afterwards. A control with nothing left out gave -0.10 to 0.20 ms, so differences below about 0.3 ms say nothing.

| Left out | Ratio 1 | Ratio 2 |
|---|---|---|
| All of the drawing, only the pixel read back | 2.90 of 4.44 | 6.78 of 9.30 |
| **Lamps** | 0.58 | **1.69** |
| **Both balls** | 0.15 | **1.11** |
| **Particles** | 0.34 | **1.11** |
| Flashes | 0.17 | 0.58 |
| The picture of the table | 0.08 | 0.50 |
| Bats | 0.14 | 0.36 |
| Fill of the whole canvas before it | 0.01 | 0.33 |
| Targets, spinner, shadows | under 0.1 each | under 0.15 each |

One frame makes 38 strokes, 30 fills and 14 pictures. The strokes are what costs.

| Saving, tried | Ratio 1 | Ratio 2 | Note |
|---|---|---|---|
| Bake the two closed rings (UI contract) | 0.46 | 0.25 | The contract measured 0.49 and 0.59 |
| Bake the ball as one picture | 0.62 | 0.35 | Two balls. A picture between two pixels is a little softer than a drawn circle, so it needs a before and after picture and the user's yes: BALL-06 was approved by eye |
| Fill the canvas only when the view shakes | 0.22 | 0.10 | In the noise. No change of the picture |
| **All three** | **1.05** | **0.73** | |

**The limit of 6.9 ms is still open.** Three runs of `node .planning/phases/10-missions-ranks/look/shots.mjs --ref WORK --bench together` gave 10.69, 10.94 and 13.59 ms at the 99th percentile at ratio 2 (10.90, 10.56 and 10.59 at ratio 1). But reading one pixel alone took 4.25 to 6.51 there, and the load was 51 to 65%. So these numbers do not say whether a frame of the game passes. What can be planned: bake the rings, compare in pairs, and measure the 99th percentile on a quiet computer at the end; if it stays over, the user decides (D-36). **Do not plan on reaching 6.9 ms at ratio 2:** the three savings together are 0.7 ms, and the last quiet measurement was 1.1 ms over.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Lock progress, lit, locked, multiball, save, jackpot, last chance | Rules: `src/game/multiball.ts` (new, pure) | — | Like `missions.ts`: no world, no clock of its own, fed by `composeGame()` |
| Feeding, queue, who is on the table, end of the turn | Rules: `GameSession` with `BallLedger` | `multiball.ts` answers "saved or lost" | The session is the only one that adds and removes balls |
| Launching a saved ball | Control: `PlungerController` | Session names the ball | One place turns charge into an impulse, and its counter feeds the sound |
| Hold without an end, early warning | Rules: `Saucer`, `TableTargets` | `multiball.ts` through `HoldRules` | The world is written only in `service()` |
| Solid held ball | Physics: `PlanckWorld` | — | The only file that may import `planck` |
| Kicks, cooldowns, orbits, sweep per ball | Rules: `ReactiveElements`, `Orbits`, `DropBank`, `TableTargets` | — | State of the ball belongs to the rule that uses it |
| Lamps, HUD, sounds, particles | Presentation | — | Reads getters and counters, never writes rules |
| Two-ball soak, players, recording | Harness | — | Test code only |

## Standard Stack

No new package. Everything stays as pinned in `package.json`: `planck` 1.5.1, TypeScript 5.9.3, Vite 8.4.5, Vitest 4, jsdom 31.0.1 `[VERIFIED: package.json]`.

**Installation:** none.

## Package Legitimacy Audit

Not applicable: this phase installs nothing.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
 keys ──> top of a fixed step (composeGame.beforeStep)
            bats ─> plunger edges ─> start ─> nudge/tilt ─> session.tick()
                                                              │ roles: second ball clear of the chute?
                                                              v
                                               multiball.tick() ── yes ─> START: save 10 s + 2 s, jackpot lit,
                                                              │                  saucer: warn now, eject in 60
                                                              │ ball at rest 12 steps and to start by itself
                                                              v
                                               plunger.launchFull(upper ball)
                                                              │
                                                missions.tick(clock runs AND no lock, no multiball)
            ───────────────── world.step(1/120) ─────────────────
 contacts ─> router ─> kicks, lanes, bat touches, hits, drains   (recorded with the ball's id)
            bottom of the step (composeGame.afterStep)
            reactive.service()  kicks per ball
            targets.service()   bank ─> clear ─> multiball.onBankClear()
                                orbit ─> multiball.onOrbit() ─> jackpot lit
                                saucer catch ─> lock? jackpot? mission? plain   (one order, one place)
            session.service()   each drain, ascending id:
                                  saved by multiball? ─> queue
                                  one of two?         ─> nothing lost ─> multiball over ─> last chance
                                  last one, queue empty ─> tally ─> next ball / game over
                                queue not empty AND chute free ─> feed one ball
            observer, lamps, HUD  read counters and ages
```

### Recommended Project Structure

```
src/game/multiball.ts            # lock, multiball, save, jackpot, last chance (new)
src/game/multiball.test.ts       # unit (new)
src/game/multiball.table.test.ts # every state x every event x 0, 1, 2 balls (new)
src/harness/two-balls.ts         # two-ball soak and its gate files (new)
src/harness/multiball-game.ts    # the game that is recorded (new)
```

### Pattern 1: one pure module, attached like the missions
**What:** `Multiball` implements `SessionTargets`, is built and ticked only in `composeGame()`, and stands **before** the missions, because it decides whether a catch is theirs. States: `none`, `locked`, `running`. `lit`, `progress` and `jackpotLit` are values, not states. The last chance is a countdown.
**Why:** the missions are built this way and tests exist for that form. Multiball is a count of balls, no new `GameState` (CONTEXT.md, Discretion).
**Lifetimes:** progress, lit lock and number of locks live for a game; the phase, the save, the queue and the jackpot for a turn. Name them at each field, as `missions.ts` does.

### Pattern 2: one decision at the saucer
`saucerUse()` gets its real first argument and one more answer. Order: locked by a lit lock; jackpot; mission; plain. During multiball "mission" is never an answer. A catch that collects the last chance starts no mission (UI contract, Notes, rule 1).

### Pattern 3: a feed path of its own
- `feedExtraBall()` adds to a queue in the session. `service()` feeds one ball per step at most, and only when `isChuteFree()`.
- The feed does nothing but `addBall()` and `ledger.add(id, "plunger")`. No `onServe()`, no `onReServe()`, no arm, no reset.
- The turn ends when `ledger.size === 0 && queued === 0`.
- Launch by itself through a new `PlungerController.launchFull(ballId)` that shares the impulse formula and has a counter of its own (sound `launch` at 1, no meter). The player's own charge goes on untouched.

### Pattern 4: a hold without an end
`Saucer.extendHold()` refuses a hold that is not longer than the warning (`saucer.ts:36-39`), so neither "forever" nor "warn now" can be said today. Add `holdOpen()` and `releaseSoon()`. `getHoldLeft()` must stay above `SAUCER_WARN_STEPS` while it is open, because lamps read it. `releaseSoon()` counts the warning on its own step.

### Pattern 5: the switch (D-33)
`lockRules` in `ComposeOptions`, default true, off without `missionRules`. Every scenario of the closed sets passes `false`, and `replay-scenarios.test.ts` asks each for the option, as 10-01 did for `missionRules`. The per-ball groundwork is **not** behind it: it must be equal by itself. (D-06 is not used any more, so nothing changes at the bank.)

### Suggested waves
1. **Groundwork, nothing visible:** element list (H6); ball id in `onSwitch` and per-ball kicks, orbits, sweep, launch, R2-IN-01; solid hold; feed queue and launch; interpolation by id; ledger checks and the two-ball soak. Gate: all three closed sets equal.
2. **Rules:** lock and second ball; save, relaunch, end; jackpot and rank; tilt, search, state table, watchdog; missions in multiball.
3. **Presentation:** baked rings first, then lamps, HUD, sounds.
4. **Play session 1**, then values, players and `REFERENCE`.
5. **Proof:** the game to record, frame measurement, review, play session 2, recording.

### Anti-Patterns to Avoid
- **A static body for every hold.** Breaks every one-ball recording (question 2).
- **Calling `serveBall()` or `reServe()` for the second ball.** Raises the bank, ends the orbits, arms or disarms the skill shot.
- **`Map` or `Set` per step for per-ball state.** Use the fixed places of the ledger; the frame and step rules forbid allocation.
- **Testing `getBallCount() === 2` for "multiball".** A saved ball in the queue counts too, and during the lock there are two balls but no multiball.
- **Handling balls in the order of `getBalls()`** where points depend on it: after a removal the order is not the order of ids.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Ball against ball | Own overlap test and rebound | Planck's contacts; `ball-ball` events exist | 3,468 hits, no crossing |
| Which ball drained first | A new list | `BallLedger.takeDrain()` | Ascending id, one report per ball, tested |
| "Has it left the chute" | A new line or sensor | `x + radius < CHUTE_X`, role `inPlay` | Same test as the save; a sensor would change contact order |
| Orbit rule for the relight | A second definition | The paid orbit of `TableTargets` | D-18 |
| Rank for the first jackpot | A second ladder | `Ranks.onJackpot()` | Built and tested |
| Hits no ball made, for the state table | A fifth test world | `src/harness/table-with-hits.ts` | Made for this (R1-IN-04) |
| Judging the players | New limits by hand | `REFERENCE`, `limitsOf()` | User decision A of Phase 10 |

**Key insight:** almost every part exists for one ball and was written with two in mind. The work is in the state between the parts: who owns the bat touch, the queue, the end of the turn.

## Common Pitfalls

### Pitfall 1: the saved ball takes another way
**What goes wrong:** the ball is launched on the step it was fed and hits the left sling twice.
**Why:** a ball needs 3 steps to settle.
**How to avoid:** 12 steps of rest. Test the way for 3 and 12 steps, with 2 as the failing control.

### Pitfall 2: two balls in the chute block each other
**What goes wrong:** the lower one is launched, both come back, for ever.
**How to avoid:** the upper one, and only when all in the chute lie still.
**Warning signs:** steps with two balls in the chute that do not end. The prototype had 1,424 such steps in 124 multiballs, and every one ended.

### Pitfall 3: the ball on the plunger after a tilt
**What goes wrong:** the game never goes on. Nothing on a dead table moves that ball.
**How to avoid:** rule 2 of question 4, with today's search as the failing control.

### Pitfall 4: an equal replay proves less than it seems
**What goes wrong:** the closed sets pass while the mission clock or the queue is broken.
**Why:** `mission-game` shows no last second, no grace, no time-out, no rank above 2 (header of `replay-missions.test.ts`), and no replay notices a changed step order.
**How to avoid:** `missions.test.ts`, `missions.table.test.ts` and `compose-game.test.ts` belong in every run that touches those parts.

### Pitfall 5: `nudge` has a second ball
**What goes wrong:** a rule "two balls means multiball" or a ledger check on every ball breaks the `nudge` replay, which adds one that is not in the ledger.
**How to avoid:** ask the ledger, never the world.

### Pitfall 6: comparing one ball's way with and without a second
**What goes wrong:** the test fails for a good reason: balls that touch each other or the same bat move each other (08-06).
**How to avoid:** keep them apart in such a test.

### Pitfall 7: the reference looks broken
**What goes wrong:** the players' gate fails on the first commit with the rules on.
**Why:** jackpots change the means, and one game scatters more.
**How to avoid:** plan the 400-game measurement in the wave that turns the rules on. Until then run that wave's gates without the players, and say so.

### Pitfall 8: values in the approved table
**What goes wrong:** changing an existing value in `tuning.ts` fails `approved-table.test.ts` and both younger sets.
**How to avoid:** new names for new values. D-26's 10 s is a new constant.

## Code Examples

### Values quoted from the code

The plan uses these as they are. Anything else named in capitals in this file (`MISSION_RESUME_STEPS`, `V11_FULL_TABLE_SPEC`) is new.

| Text in the code | Where |
|---|---|
| `export const SAUCER_HOLD_STEPS = 120;` | `[VERIFIED: src/game/tuning.ts:473]` |
| `export const SAUCER_WARN_STEPS = 60;` | `[VERIFIED: src/game/tuning.ts:482]` |
| `export const MISSION_GRACE_STEPS = 240;` | `[VERIFIED: src/game/tuning.ts:526]` |
| `export const PLUNGER_HINT_SETTLE_STEPS = 12;` | `[VERIFIED: src/game/tuning.ts:551]` |
| `export const BALL_SEARCH_STEPS = 240;` | `[VERIFIED: src/game/tuning.ts:204]` |
| `export const BALL_SEARCH_KICKS = 2;` | `[VERIFIED: src/game/tuning.ts:225]` |
| `export const TILT_FORFEIT_HOLD_STEPS = 120;` | `[VERIFIED: src/game/tuning.ts:308]` |
| `export const BALL_SAVE_BLINK_STEPS = 240;` | `[VERIFIED: src/game/tuning.ts:334]` |
| `export const KICKER_REARM_STEPS = 6;` | `[VERIFIED: src/game/tuning.ts:35]` |
| `export const SENSOR_REARM_STEPS = 30;` | `[VERIFIED: src/game/tuning.ts:95]` |
| `export const SPINNER_MIN_RATE = 0.8;` | `[VERIFIED: src/game/tuning.ts:393]` |
| `export const CHUTE_X = 2.9;` | `[VERIFIED: src/table/spec.ts:302]` |
| `export type BallRole = "plunger" \| "inPlay" \| "held";` | `[VERIFIED: src/game/ball-ledger.ts:28]` |
| `export const LEDGER_PLACES = 4;` | `[VERIFIED: src/game/ball-ledger.ts:34]` |
| `export type GameState = "game-over" \| "playing" \| "tilted" \| "bonus";` | `[VERIFIED: src/game/game-session.ts:206]` |
| `export type SaucerUse = "lock" \| "mission" \| "plain";` | `[VERIFIED: src/game/missions.ts:90]` |

### The chute is free

```ts
/** Whether nothing is in the chute or over its open top. The test that starts the ball save. */
private isChuteFree(): boolean {
  const balls = this.world.getBalls();
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (b && !this.isHeld(b.id) && !(b.x + b.radius < CHUTE_X)) return false;
  }
  return true;
}
```

### The timer of a mission at the lock (D-26, "jumps at the lock")

```ts
/** At the lock: at least 10 s for afterwards, also for one in its grace. The clock stands until then. */
freezeForLock(): void {
  if (!this.running) return;
  this.countdown = Math.max(this.countdown, MISSION_RESUME_STEPS + MISSION_GRACE_STEPS);
}
```

`countdown` holds clock and grace in one number `[VERIFIED: src/game/missions.ts:109-110]`, so one line covers both cases. `MISSION_RESUME_STEPS` = 1,200 is new.

### Drawing by id

```ts
let p = c;
for (let k = 0; k < prev.length; k++) if (prev[k]?.id === c.id) { p = prev[k]!; break; }
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Held ball out of the simulation | Static body while a second ball is there | This phase | `holdBall()` comment and one test change |
| `onSwitch(kind, id, bank)` | With the ball's id | This phase | Every wrapper of the hooks changes, `tsc` names them |
| `.planning/research/ARCHITECTURE.md`, Part 3: the second ball enters the saucer too | The second ball only leaves the chute | CONTEXT.md D-11 | Do not follow that flow |

**Outdated:** `PITFALLS.md` on keeping a lock after a tilt and on capping returned balls: overruled by D-27 and D-12.

## The UI contract against the code

Read in full. Nothing in it is impossible. What the planner has to know:

| Point | Finding |
|---|---|
| "First ball still in the cup for 60 steps", "warns from the step of the tilt" | Not possible with today's `Saucer`; Pattern 4 adds it |
| A saved ball "starts by itself" | Must lie 3 steps or more (question 5). The contract's "for a moment" allows 12 |
| A ball in play that falls back onto the plunger in multiball | Not covered. Open Question 2 |
| `launch` at strength 1 for a saved ball | Needs a counter; today only the player's release is counted (P4) |
| Award hold of the arrow, "60 steps [CODE]" | In code a held ball ends it at once (`lamps.ts:1213`); with two balls it must follow the ball that paid |
| Two jackpots at least 1 s apart | True: the cup is occupied for 120 steps |
| All high caps are 12 of 16 | True: 8 today `[VERIFIED: src/audio/recipes.test.ts:211]` |
| Baking the two rings changes no pixel | The same way of baking as the diamonds; not compared here |
| Rules 1 to 4 under "Notes for Others" | All four fit the code and the measurements. Rule 3 is needed for D-16 |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | A person reaches multiball at a rate in the order of the scripted player's | Question 1 | The first lock is tuned too easy or too hard. Play session 1 decides |
| A2 | The prototype's order of players (aiming ahead of bumpers and, per minute, of the saucer) holds for the real rules | Question 6 | Values have to change; D-32 measures it |
| A3 | A baked ball looks the same to the user | Question 7 | The saving falls away |
| A4 | Counting the ball search per ball keeps every tilt below 1,200 steps | Question 4 | The limit changes with a reason (D-28). The gate shows it |

## Open Questions (RESOLVED)

1. **For the user, before planning the lock: how is the first lock lit?**
   - **RESOLVED 2026-12-26 by the user:** with the second fallen target, counted over the game (D-01). D-06 is not used and TARG-02 stays.
   - Known: with the approved D-06 an aiming player starts multiball in 31% of games, not in about 50%. Two fallen targets instead of the whole bank would give 61 to 66%.
   - Unclear: whether 31% is good enough, or the first lock should come with two targets. That changes LOCK-01 and is not approved in advance.
   - Recommendation: ask now, in one line: "Multiball comes in 18% of games, 31% with the change you approved. A: leave it at 31% and judge by playing. B: the first lock of a game already lights after two fallen targets, about 65%." With B, D-06 and the change of TARG-02 are not needed. If nobody can be asked, plan D-06 as approved, keep "targets needed for the first lock" as a value in `tuning.ts`, and ask at play session 1 with both builds side by side.
   - Whatever the answer: D-06 asks to tell the user the measured number.
2. **A ball in play that falls into the chute during multiball.** **RESOLVED 2026-12-26 by the user:** it starts by itself (D-43, and the exception in D-16). Happens in about every third one. Recommendation: it starts by itself like a saved ball, costs nothing and is no save. That includes the one exception to D-16 for two balls lying in the chute (question 5). Tell the user at play session 1.
3. **Does the frame at pixel ratio 2 stay below 6.9 ms?** **RESOLVED as a measurement in the phase (D-36):** Needs a quiet computer. Recommendation: bake the rings in the first presentation plan, measure at the end, let the user decide.
4. **The baked ball.** **RESOLVED: not planned,** only offered to the user if question 3 ends over the limit. Worth 0.35 ms at ratio 2. Recommendation: only if question 3 stays open at the end, with pictures before and after.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | all | ✓ | 26.15.1 | — |
| Planck, Vite, Vitest | build, tests | ✓ | 1.5.1, 8.4.5, 4.x | — |
| Chrome (headless) | frame cost, pictures, HUD widths | ✓ | used by `shots.mjs` today | — |
| A quiet computer | 99th percentile (D-36) | ✗ | 13 to 87% load during this session | Compare in pairs; ask the user to close programs |
| The user at 60 and 144 Hz | D-41 | on request | — | none, blocking-human |

**Missing dependencies with no fallback:** none that blocks the start.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4, node environment, jsdom for page checks |
| Config file | `vitest.config.ts` (unit), `vitest.gate.config.ts` (gates), `vitest.record.config.ts` (recorder, never before the user's approval) |
| Quick run command | `npx vitest run src/harness/replay-v11.test.ts src/harness/replay-targets.test.ts src/harness/replay-missions.test.ts src/harness/approved-table.test.ts src/harness/compose-game.test.ts src/game src/physics --reporter=default` |
| Presentation run | `npx vitest run src/ui src/app src/audio src/render src/sandbox/presentation-observer.test.ts src/sandbox/cue-pipeline.test.ts --reporter=default` |
| Full suite command | `npm run check` (per wave), `npm run check -- --build --sizes` (phase gate) |

The unit suite took 373 s with five workers on a busy computer `[MEASURED]`. The quick run was not timed.

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| D-31, D-33 | One-ball games equal in all three closed sets, with `lockRules` off | integration | quick run | ✅ extend |
| D-30 | A held ball is solid with a second ball, untouched without one; control: today's hold lets it through | unit | `npx vitest run src/physics/hold-release.test.ts` | ✅ change one test |
| D-31 | Kicks, cooldowns, orbits, sweep, launch per ball; R2-IN-01 | unit | `npx vitest run src/game/reactive-elements.test.ts src/game/table-targets.test.ts src/game/orbits.test.ts src/game/drop-bank.test.ts` | ✅ extend |
| LOCK-01 | The second fallen target of the game lights the first, two banks each later one; kept over a drain, a tilt and into the next ball; new game starts empty | unit, composed game | `npx vitest run src/game/multiball.test.ts` | ❌ W0 |
| MBALL-01 | Lock, feed when free, weak plunge changes nothing, start on the step the second ball clears the chute, warning at once | composed game | `npx vitest run src/game/multiball.table.test.ts` | ❌ W0 |
| MBALL-02 | One of two costs nothing; both in one step end the turn once | composed game | same | ❌ W0 |
| MBALL-03 | Saved at step 1,439, lost at 1,440; armed once; queue; way after 12 steps equal to the approved one, control with 2 | unit, composed game | `npx vitest run src/game/multiball.test.ts src/harness/plunge-guide.test.ts` | ❌ W0, ✅ |
| MBALL-04 | Every state x every event x 0, 1, 2 balls; from a tilt to the next serve at most 1,200 steps; control: a ball on the plunger hangs with today's search; mission frozen, 10 s at least | composed game | `npx vitest run src/game/multiball.table.test.ts src/game/missions.table.test.ts` | ❌ W0, ✅ |
| MBALL-04 | Watchdog: with only the launcher acting, every game ends; balls in the world = balls in the ledger on every step; no tally with a ball in play | gate | `npm run soak` | ❌ W0 |
| MBALL-05 | Two balls never cross a wall, a bumper or a bat in at least 600 simulated seconds; both balls judged; ball-to-ball hits above 0; control with CCD off fails | gate | `npm run soak` | ❌ W0 |
| MBALL-05 | The recorded game has a lock, a ball-to-ball hit and a jackpot, says so when one is missing, equal at 60, 120 and 144 Hz | integration | `npx vitest run src/harness/multiball-game.test.ts` | ❌ W0 |
| MBALL-05 | Drawn between its own two places on every frame after a drain | unit | `npx vitest run src/render/interpolate.test.ts` | ✅ extend |
| JACK-01, RANK-01 | 40,000 + 20,000 each, starts low again; relit by a paid orbit only; last chance 360 steps not counting a hold; first of a game promotes | unit, composed game | `npx vitest run src/game/multiball.test.ts src/game/ranks.test.ts` | ❌ W0, ✅ |
| D-32 | Players measured with 400 games, ratios kept | gate | `npm run soak`, `npx vitest run src/harness/mission-scores.test.ts` | ✅ measure again |
| D-37 | A jackpot plays to its end with both balls in the bumpers | unit | `npx vitest run src/audio/voice-pool.test.ts src/sandbox/cue-pipeline.test.ts` | ✅ extend |
| D-38, UI 1 to 27 | Lamps, HUD, sounds | unit | presentation run | ✅ extend |
| UI 28, D-36 | Frame cost in pairs, then the 99th percentile | script | `shots.mjs --pairs`, `--bench` | ✅ extend scenes |
| Feel, frequency, values, looks | Play sessions 1 and 2 | manual, blocking-human | — | only a person can judge |

### Sampling Rate
- **Per task commit:** quick run, `npx tsc --noEmit`, and the test file of the part
- **Per wave merge:** `npm run check`
- **Phase gate:** `npm run check -- --build --sizes` green and every failing control failing, before `/gsd-verify-work`
- **Every wave:** `git status --porcelain -- src/harness/recordings` empty until the recording at the end

### Wave 0 Gaps
- [ ] `src/game/multiball.test.ts`: LOCK-01, MBALL-02, MBALL-03, JACK-01
- [ ] `src/game/multiball.table.test.ts`: MBALL-01, MBALL-04, on `table-with-hits.ts`
- [ ] `src/harness/two-balls.ts` with gate files and an `[activity]` line named in `scripts/check.mjs`: MBALL-05, watchdog
- [ ] `src/harness/multiball-game.ts` with its test: MBALL-05
- [ ] Framework install: none

## Security Domain

A static page without a server, accounts or network calls. The phase stores nothing new and adds no input.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | yes, small | `applyImpulse`, `holdBall`, `releaseBall` refuse numbers that are not finite; the new launch goes through the same check |
| V6 Cryptography | no | — |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A state that never ends (tilt, queue, open hold) | Denial of service | Step limits, state table, watchdog, each with a failing control |
| Farming: jackpots without a limit | Tampering with the score | One per lit jackpot, relit only by a paid orbit, cup occupied for 1 s; saturating score |
| Text injected into the page | Tampering | `textContent` only, numbers through `formatScore` |
| A recording written over | Repudiation | Closed sets, recorder writes only missing files |
| Allocation per step | Denial of service | Fixed places, index loops |

## Project Constraints (from CLAUDE.md)

- Browser game without install; procedural graphics and synthesized sound only, no files.
- Stable 60 fps in physics and drawing is not negotiable.
- Planck.js 1.5.1, Canvas 2D, TypeScript 5.9.3, Vite 8.4.5, raw Web Audio, no framework. No Matter.js, no Phaser, no state-machine library, no audio files.
- Bats are dynamic bodies on a motorized joint, never kinematic. The ball is a bullet.
- Fixed step at 120 Hz, drawing interpolated, vectors reused, no allocation per frame.
- Vite does not check types: `tsc --noEmit` has to run.
- Changes to files go through a GSD command.
- From the user's profile: one recommendation instead of a menu, state exact versions, ask before adding a dependency, show that a fix holds.

## Sources

### Primary (HIGH confidence)
- `node_modules/planck/dist/planck.mjs` 1.5.1: `setType`, `setActive`, `shouldCollide`, `solveWorld`, `solveWorldTOI`, `Contact.destroy` (lines given above)
- `src/` at `fbcd1d5`, every file named in question 3
- Runs of this session, see below
- Ledgers and reviews of Phases 8, 9 and 10; `10-MEASUREMENTS.md`; `10 look/LOOK.md`

### Secondary (MEDIUM confidence)
- The prototype of this session

### Tertiary (LOW confidence)
- None. No web source was used: every question is about this code and the installed engine.

### How it was measured

On 2026-12-26, Intel Core i7-1260P, Node 26.15.1. Nothing in the repo was changed; scripts and copies lay in a temporary folder and are not kept.

| What | How | Size |
|---|---|---|
| Lock rate | Appendix; the variations change the player's choice of shot, its `NOISE_STEPS`, or the count of targets | 400 games each |
| One-ball equality | `playMissionGame` with each form of `holdBall()`, a hash of every step | 24 games; the unit suite of 3,500 tests |
| Hits on a held ball | A ball thrown from 0.45 m, 72 directions, 7 speeds, 4 offsets | 2,016 shots, and as many as a control |
| Two free balls | Random places, both bats sweeping, both paths compared with every wall in every step | 1,500 cases to 20 m/s, 1,200 to 60 m/s: 3,468 hits, 0 crossings, never nearer than 0.184 m. Control with CCD off: 55 crossings in 200 cases |
| Chute, launches | The table alone; for the ways with `composeGame()` | every row once, it is deterministic |
| Tilts | Prototype, lock always lit, tilt at a random step after a lock | 1,281 tilts from 600 seeds |
| Players | Prototype | 400, 400, 200 and 100 games |
| Two-ball games without a player | Prototype, lock always lit, only the launcher acts | 100 of 100 games end, 75 multiballs, longest 8,371 steps |
| Frame | A copy of `shots.mjs` and `scenes.js` that leaves out one part at a time | 40 x 8 frames each |

The prototype differs from the plan above: one sweep chain and one launch for the table, no lamps, no messages, no last-chance pause in the sounds, a launch after 0 steps of rest. The last point sends saved balls the longer way, so its multiballs are not exactly those of the plan.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, nothing changes
- Architecture: HIGH, the critical parts were tried
- Pitfalls: HIGH, each one was made to happen or stands in a ledger
- Jackpot values: MEDIUM, prototype
- Frame at ratio 2: LOW for the 99th percentile, MEDIUM for the shares

**Research date:** 2026-12-26
**Valid until:** the first change to `src/game`, `src/table` or `src/physics`; the numbers belong to this commit

## Appendix: the probe for question 1

```ts
import { it } from "vitest";
import { TableTargets } from "../game/table-targets";
import { playMissionGame } from "./mission-players";

const env = (globalThis as any).process.env;
const [first, last] = (env.SEEDS ?? "1-20").split("-").map(Number);
/** D-06: until the first clear of the game nothing raises the bank. One world per game. */
const rules = TableTargets.prototype as any;
const raise = rules.raiseBank;
if (env.BANK === "keep") {
  rules.raiseBank = function (this: any) {
    if (this.getClearCount() > 0) raise.call(this);
  };
}
it("how often an aiming player lights the first lock and then locks a ball", () => {
  let clears = 0, lit = 0, locked = 0;
  for (let seed = first; seed <= last; seed++) {
    let was = 0, isLit = false, isLocked = false, inGame = 0;
    playMissionGame("aiming", seed, {
      onStep: ({ targets }) => {
        const catches = targets.getCatchCount();
        if (isLit && catches > was) isLocked = true;
        was = catches;
        inGame = targets.getClearCount();
        isLit ||= inGame > 0;
      },
    });
    clears += inGame; lit += +isLit; locked += +isLocked;
  }
  console.log(JSON.stringify({ games: last - first + 1, clears, lit, locked }));
}, 3_600_000);
```
