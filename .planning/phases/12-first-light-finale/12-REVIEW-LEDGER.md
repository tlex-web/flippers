# Phase 12: What became of the review findings

This file holds round 1 of the review, plans 12-15 (reading) and 12-16 (repair). Its findings are in `12-REVIEW-ROUND1.md`, with ids that start with `R1-`.
`12-REVIEW-DISPOSITION.md` belongs to the automatic review alone. This plan never writes there, and that review never writes here. It is the second round, and there is no third one (D-41).

## Round 1

Reviewed on `8396421`. 6 findings: none critical, no warning, 6 notes.

| Id | Severity | Disposition | Commit, reason or owner |
|---|---|---|---|
| R1-IN-01 | info | fixed | `66766c0`, comments only. The three places in `first-light.ts` say now that the age of the end goes on over a lost ball, into the tally and the next ball, and what ends it: a tilt, game over, a new game and the next catch. That is what "its age goes on over lost balls, the tally and the next ball" in `multiball.table.test.ts` has shown since 12-06 |
| R1-IN-02 | info | fixed | `be42125`, comments only. `first-light-probe.ts` and `mission-scores.ts` say now that the probe judges how many jackpots a First Light brings and prints its points, and that nothing judges the points. The note at the seed of `first-light-game.ts` says at which length the search gave a game up. No judge was added for the points: unit tests hold the 75,000 of a jackpot, the other 157,000 come from parts with tests of their own, and "What this gate does not see, and what does" in 12-MEASUREMENTS.md says already that the probe judges the jackpots |
| R1-IN-03 | info | fixed | `be42125`. Wrapped: the five comments that the review names, and a sixth of the same kind in `presentation.determinism.test.ts`. The title of the test prints "a shift of 20 percent is found". `1b7367f` (12-19), a comment only: the one at `V11_FULL_TABLE_SPEC` in `src/table/spec.ts` names `v1.1-first-light` and `replay-first-light.test.ts` |
| R1-IN-04 | info | fixed | `69e76e1` (12-18). Both chords were served at the play session, and the user chose "Both from game 3 (Recommended)". The chord is the one under "Prepared for 12-18": 2 dB softer, two notes 1.65 ms later, and at most 0.49 at 44.1 and at 48 kHz. The same dependence of `jackpot` is in the backlog |
| R1-IN-05 | info | fixed | `655a04c` (12-18). The same answer of the user. The text waits for a free line and starts again when something covers it, until it has stood for 180 steps once. Tests hold what ends it: a tilt, game over with a new game right after it, and the next catch for First Light |
| R1-IN-06 | info | fixed | `1b610bf`. "a whole First Light, with its lamps, sounds, texts and payoffs attached" in `presentation.determinism.test.ts` plays 6,600 steps from Dawnwarden: the catch, the start, 37 jackpots at the cup and at all three targets, 34 saved balls, the end on time, the Double Dawn behind it and the next mission. It plays them without a presentation, with all of it at 144 Hz, and at 60 Hz with reduced motion, and compares every step. It is shorter than the 23,507 steps of the game to record and has renderer, audio and particles on it too. Tried in a copy: a `LampTracker` that takes one step off the clock of First Light once passes the ten older tests that were run there, and fails this one. For that every step also writes down the time left and the age of the end; with score and balls alone the fault stayed unseen. It took 19 s with one worker, and 34 s while the memory was full |

No fix of 12-16 changed a rule, a value, a light, a text or a sound: the built script of `1b610bf` is the same file as that of the reviewed code (`index-bYGZHbbt.js`). So nothing was measured again and no new seed was looked for. The two fixes of 12-18 change one sound and how long one text stands, and no ball and no point.

## Prepared for 12-18

**Both are in `src` since the play session of 2026-12-31** (`69e76e1`, `655a04c`). What follows was written before it and is kept as the record: "today" is the game of `1b610bf`.

Two changes that only the user can ask for. Both were tried in a copy outside the repo. Neither touches a rule, a ball or a recording.

### R1-IN-04: the chord of `firstLight`

**The question:** is the chord at the end of the start too loud?

**Why it differs.** The browser starts each of the three sawtooths of the chord at a place in its wave that depends on the sample rate. At 44.1 kHz their peaks fall together, at 48 kHz they do not. The three notes stand almost exactly at 2 to 3 to 4, so they keep that place for the whole chord. Less volume alone lowers both rates and leaves them apart.

**The change:** the two lower notes come 1.65 ms later, which nobody can hear, and all three are 2 dB softer. Three lines of `src/audio/recipes.ts`:

```ts
      brassNote(523, 0.86865, RELAY_CHORD_ENV, -7),
      brassNote(784, 0.86865, RELAY_CHORD_ENV, -9),
      brassNote(1047, 0.867, RELAY_CHORD_ENV, -9),
```

| Rate | Highest sample today | With the change | Behind the compressor today | With the change | Average level of the chord today | With the change |
|---|---|---|---|---|---|---|
| 44.1 kHz | 0.86 | **0.49** | 0.67 | 0.54 | 0.237 | 0.162 |
| 48 kHz | 0.53 | **0.49** | 0.57 | 0.54 | 0.192 | 0.155 |
| 88.2 kHz | 0.50 | 0.50 | 0.55 | 0.55 | 0.186 | 0.159 |
| 96 kHz | 0.53 | 0.48 | 0.57 | 0.53 | 0.192 | 0.150 |

The contract says 0.49. The chord gets 3.3 dB softer at 44.1 kHz and 1.9 dB at 48 kHz, so it is softer for everybody. It is one of the best of 817 combinations of delays from 0 to 2.4 ms, and the same at six moments of the start. Measured in headless Chrome with the game's own `AudioEngine`. Another browser may start its waves elsewhere, and nobody has listened to it.

**What goes with it:** the row of `firstLight` in the recipe test "the start is a hum that wakes up, four notes that stay, and a wide chord with a bell" in `recipes.test.ts`, the only one of 386 tests in `src/audio` and `cue-pipeline.test.ts` that failed with it, and the numbers of the chord in 12-UI-SPEC, "Sound Contract". `jackpot` hangs on the rate in the same way since Phase 11 (0.56 at 44.1 kHz, 0.48 at 48 kHz) and is not part of this.

### R1-IN-05: how long `MISSIONS PAY DOUBLE` can be read

**The question:** was it understood after First Light that the missions pay double?

**The change:** the text keeps its rank 15, but it waits for a free line instead of being over 540 steps after the end. When something covers it, it starts again, until it has stood for its 180 steps once. A tilt, game over and the next catch for First Light end it as today.

The same 42 games as in the review (aiming player from Dawnwarden, seeds 1 to 42), four variants on the same steps:

| | Read for 180 steps on end | When, at the latest |
|---|---|---|
| Today | 29 of 42 | 539 steps after the end |
| Rank 11, in front of `BONUS n` (the proposal of the review) | 36 of 42 | 539 |
| **It waits, rank 15** | **42 of 42** | 1,662 steps, 13.9 s after the end. The other 41 within 1,084 steps, 9 s |
| It waits, and rank 11 | 42 of 42 | 887 |

A higher rank alone does not do it, because a jackpot of the Double Dawn can still cover the text. The last row is a little quicker and changes two things for it.

**What goes with it:** 12-UI-SPEC, rank 15 of the status order and the sentence below it. In `hud.test.ts` a new test for both balls lost 191 steps after the end failed before (`[ 'MISSIONS PAY DOUBLE', 133 ]` for 180), and one older test has to name the exception: "UI acceptance 15: the lower one of two comes back for the rest of its time, and for no more". All others of the 454 tests in `src/ui`, `game-e2e.test.ts` and `presentation.determinism.test.ts` passed with it.

```diff
@@ -256,7 +256,8 @@
  *     again, and for as long after 8;
  * 14. `lock`: lit, or what is missing, `LOCK_STATUS_STEPS` from the target or bank that counted
  *     or until the lock is used. Lit, it does not show while a catch starts First Light (12 D-02);
- * 15. `missionsDouble`, after the first `firstLightEnd` of a game (12 D-17);
+ * 15. `missionsDouble`, after the first `firstLightEnd` of a game (12 D-17). It waits for a free
+ *     line and starts again when something covers it, until it has stood for its whole time;
  * 16. `missionTimeUp`;
  * 17. `bankCleared`, then `sweep`, then `orbit`;
  * 18. `oneBall`, the end of the multiball;
@@ -585,6 +586,10 @@
   private lastState: GameState = "game-over";
   /** The resolved status the status line was last written from. */
   private lastCode: StatusCode = "none";
+  /** The age of the end when `missionsDouble` came on the line, -1 while it is not there. */
+  private doubleSince = -1;
+  /** Whether the latest end of First Light has had that text for its whole time. */
+  private doubleRead = false;
   private lastValue = 0;
   /** The best-line inputs last written (with `lastState`). */
   private lastBest = 0;
@@ -723,6 +728,10 @@
       paid?.didJackpotPromote() ? jackpotAge : -1,
     );
     const finaleAge = paid?.firstLight.getEndAge() ?? -1;
+    // The one text that waits for a free line, because nothing else says it (12 D-17).
+    if (finaleAge < FIRST_LIGHT_STATUS_STEPS) this.doubleRead = false;
+    else if (this.doubleSince >= 0 && !isFresh(finaleAge - this.doubleSince))
+      this.doubleRead = true;
     const multiball = state === "playing" ? this.multiball : null;
     const startAge = multiball?.getStartAge() ?? -1;
     // At game over the rank stands, so a lit First Light counts in play alone.
@@ -797,7 +806,11 @@
         : multiball.isFirstLock()
           ? LOCK_ONE_TARGET
           : LOCK_ONE_BANK;
-    } else if (paid?.firstLight.didRaise() && isFresh(finaleAge - FIRST_LIGHT_STATUS_STEPS)) {
+    } else if (
+      paid?.firstLight.didRaise() &&
+      finaleAge >= FIRST_LIGHT_STATUS_STEPS &&
+      !this.doubleRead
+    ) {
       code = "missionsDouble";
     } else if (timeUpOn) {
       code = "missionTimeUp";
@@ -828,6 +841,8 @@
     } else {
       code = "none";
     }
+    if (code !== "missionsDouble") this.doubleSince = -1;
+    else if (this.doubleSince < 0) this.doubleSince = finaleAge;
     if (first || code !== this.lastCode || value !== this.lastValue) {
       this.status.textContent = statusText(code, value);
     }
```

## Items Phase 11 handed over

Every row that `11-REVIEW-LEDGER.md` gave to Phase 12. That ledger is not edited.

| Id | What became of it | Commit or owner |
|---|---|---|
| saucerUse entry | First Light has an entry of its own in `saucerUse()`. It comes before lock, jackpot, mission and plain catch, but only while no ball is locked, no multiball runs and no last chance is open (D-02) | `6243d36`, and `b93b31d` in the game |
| higher mission values | After the end, and after a First Light lost to a tilt, the missions start afresh and pay 100,000 plus 50,000 for each different one done since, a repeat 100,000 (D-16 to D-18). A second First Light raises nothing | `000056f`, `b93b31d`, `1e4cba1` |
| what is there to use | Used: the hold without an end, the queue that feeds and starts balls by itself, the save, the rays, the time that stands with `data-frozen`. Not used: the suns, which go on telling the truth about the lock, and the sunrise, in whose place First Light has a start of its own. `Missions.freezeForLock()` is not needed, because a mission that runs at the catch ends (D-04) | `b93b31d`, `8dcb829` (12-06), `de6df8f` (12-08), `675ec24`, `d5191af` (12-09) |
| recording set | Recorded once and closed on 2026-12-31, after the user's approval ("defaults approved, look ok"). The set `v1.1-first-light` has a game, a hand, a seed (370) and columns of its own. Nothing in `multiball-game.ts` changed but the name of the switch, which is off in all four older sets | `d646b70`, `a3d00cd`, `ee46d88` (12-13), `ebd5767` (12-04). Recorded and closed: `1b7367f` (12-19) |
| what multiball-game does not show | Each of the eight points has a test today. The new game adds next to nothing to them. See the table below | `multiball.test.ts`, `multiball.table.test.ts`, `missions.test.ts` of Phase 11, `825eb78` (12-07) |
| states and events | Five new states in `STATES`: First Light lit, a ball held for it, running, in its grace, and the two balls behind it. 14 states against 6 events make 1,680 rows, and the test of the row count holds them | `825eb78` (12-07) |
| sounds | Two new sounds of high rank, `firstLight` and `firstLightEnd`: 14 of the 16 voices. Both and the jackpot play to their end with a full pool | `0dc0c3e`, `887431f`, `affdffd` (12-10) |
| lamps three times | The limit of three in a second is set in one place, `LampTracker.limited()`, for all 26 lamps, those of First Light too. A made-up game of 100,000 steps and games from Dawnwarden hold it | `b83a43f` (12-01), `b2dea07`, `675ec24`, `d5191af` (12-09) |
| players and frame | **Players:** 1,600 whole games again, all three limits of 11 D-32 hold for the means (1.325, 16.53, 0.983), and the user decided on 2026-12-31 what the gate judges. **Frame:** neither 16.7 ms (60 Hz) nor 6.9 ms (144 Hz) was shown to be kept. No quiet moment came within an hour, and under 55 to 91 % load the busiest moments took 32.29 to 37.07 ms at the 99th percentile. The user accepted that on 2026-12-31: "Accept it as it is (Recommended)", and said "No stutter" at 60 and 144 Hz, which is an impression and no measurement | `64635a9`, `9314ed1`. Frame time: `010a98b` and the decision in `look/LOOK.md`, "The busiest moments" (12-17) |
| lap over a tilt | The lap of light ends with a tilt that ends the turn on its own step. "ends the lap of light too" in `cue-pipeline.test.ts` failed before | `3dc8f55` (12-01) |
| bat touch | The user's "Fix in Phase 12" (2026-12-28) is done: with the light of a bat touch on top an arrow comes on three times, and the fourth waits. Same place as "lamps three times" | `b83a43f` (12-01) |
| what to shoot | With a mission running, the status line of Double Dawn says `JACKPOT LIT n` while it is lit and `SHOOT AN ORBIT` while it is not, below every message about an event | `1ace9da` (12-02) |
| payoff | The ring of a jackpot stands at the shot that paid, at first 0.050 m wide instead of 0.020, for 48 steps instead of 24 and with a white core, in Double Dawn too. It can be seen at 812x375 | `45a343a`, `596724a` (12-03) |
| self-start plunger | Stays as it is (D-30): a longer pull needs a longer rest, which changes every game with two balls. First Light alone could have got one. The user was asked at the play session of 2026-12-31 whether it should pull longer there, and left it: "defaults approved" | No commit. Settled in **12-18** |

**What `multiball-game` does not show, point by point.** The new game is `first-light-game` with seed 370. It adds the finale and little of this list, so an equal replay proves nothing about seven of the eight points either. Their tests are the proof.

| Point | Test that shows it | The new game |
|---|---|---|
| A save that is one step shorter | `multiball.test.ts`: "a drain 1,439 steps after the start is saved, and one after 1,440 is not". For First Light "saves every ball from the catch to its last step, and none from the step of its end on" | Its three saved balls are far from the last step: one of Double Dawn, 712 steps after its start, and two of First Light, 2,410 and 4,151 steps after its start. But it plays a First Light to its end, so one that is a step longer or shorter differs in the rows |
| A last chance that is one step shorter | `multiball.table.test.ts`: "left alone it is over after 360 steps" | Nothing. It has no last chance |
| An orbit that would lengthen the last chance | `multiball.table.test.ts`: "an orbit pays its points, and changes neither its time nor its light" | Nothing. It has no last chance |
| Which of two balls on each other starts first | `multiball.table.test.ts`: "one that falls onto a ball that waits there starts first, and both get out" | Nothing. Two balls never wait on each other in it |
| A second lock by two banks | `multiball.table.test.ts`: "single targets count for nothing, two banks light the lock, and it has a fresh save" | Nothing. It has one lock |
| A tilt with a locked ball | `multiball.table.test.ts`: "the second ball ..." for the first lock and a later one, and "(8) a tilt on the step after the catch" for First Light | Nothing. The hand never nudges |
| A jackpot that is lit at the end of Double Dawn | `multiball.test.ts`: "begins with 360 steps on the step on which one ball is left, and needs a lit jackpot" | Nothing. Its one Double Dawn before First Light ends with a dark jackpot |
| The last seconds and the grace of a mission | `missions.test.ts`: "shows the seconds rounded up on every step, 0 only in the grace" and "the grace lasts 240 steps, and on the step after it the mission has failed" | Nothing. The one mission that fails in it is lost with its ball and not by time |

## Backlog of v1.1

This is the last phase of v1.1. What stays open has no later phase, so it stands here by name. The first six rows are those that Phase 11 left, unchanged. Super jackpot (JACK-02), extra ball (XBALL-01) and more missions (MISS-07) are Future Requirements in `REQUIREMENTS.md`.

| Name | What it is |
|---|---|
| UI-03 | The shadow of the second sun is faint in small windows |
| UI-04 | The rays outshine the climbing light of the sunrise |
| UI-05 | The hard steps in the glow of the rays |
| UI-06 | A frozen mission time looks much like a running one. The time of First Light uses the same look while it stands |
| UI-07 | Suns and balls with deuteranopia in small windows, seen and accepted in `look/LOOK.md` of Phase 11 |
| UI-10 | The last chance runs while the saved ball waits for its start (11 R1-IN-01). The user was asked in session 2 of Phase 11 and did not comment, so 11 D-23 stays |
| `jackpot` at 44.1 kHz | The peak of `jackpot` hangs on the sample rate since Phase 11, as that of the chord of `firstLight` did (R1-IN-04): 0.56 at 44.1 kHz and 0.48 at 48 kHz |
| Waiting star | The star of a First Light that waits is weak at 812x375. It does what the contract asks (0.4), and whether a player understands it was asked in 12-18 and not commented. The pictures of both stars, in the small window too, got "look ok" |
| Waiting suns | The two suns of a lit lock that waits beside First Light (0.4) are two purple spots at 812x375. Seen in 12-14 (`look/LOOK.md`), named by the UI audit of 2027-01-01. The user was not asked about them |
| What First Light waits for | `FIRST LIGHT WAITS` does not say why: Double Dawn, the last chance and a locked ball have the same text. Named by the UI audit of 2027-01-01. The contract wants this text, and the user did not comment on the texts |
| Lit table without colors | With protanopia or deuteranopia stars, arrows, chevrons and rollovers of the lit table are all yellow, and only their shape tells them apart. Seen and accepted in `look/LOOK.md` (12-14), named by the UI audit |
| Frame time on a quiet computer | Neither 16.7 ms (60 Hz) nor 6.9 ms (144 Hz) was shown to be kept in the busiest moments of Double Dawn and First Light, because the computer was never quiet (T-09-32, T-11-44, T-12-35). The user accepted that and noticed no stutter. The command waits ready in `look/LOOK.md`, "The busiest moments" |
| Names before release | PROJECT.md asks for a last look whether another pinball game uses the names First Light, Double Dawn, and those of missions and ranks. It belongs to the close of v1.1 |
| Trap sweep over its time | `trap-sweep.test.ts`, "holds more than 6 of 150 balls for every seed", ran out of its 60 s once on a very busy computer (Phase 10). If it happens again, split it by seed |
| Tab blur over its time | `loop.tabblur.test.ts`, "recovers: normal frames after the spike resume clean, bounded stepping", ran out of its 5 s once beside the tests of another project (Phase 10). If it happens again, give the file the limit of the heavy suites |
| High score of a second tab | A second tab can store a lower high score over a higher one, because `HighScore.submit()` does not read the stored one again before it writes (Phase 10, as R1-WR-02 there) |
| Bonus panel | Parts of the table show through the bonus panel, but every row can be read (Phase 10, V-2) |
| Mission line | The mission line looks much like the rank line above it (Phase 10, V-1) |

The last five rows are those of `10-REVIEW-LEDGER.md`, which has the details. That ledger is not edited.

## The automatic review after this phase

**Owner of what the automatic review finds: the session that runs `/gsd-execute-phase 12`.** It is the second and last round. Before that session marks the phase complete, it gives every row in 12-REVIEW-DISPOSITION.md one of three ends: `fixed`, `skipped` with a reason, or `deferred` to the backlog of v1.1 by name. It may fix tests, tools and comments. A finding against a rule, a value, the look, a sound or a recording is not fixed at that point, because the approved game is recorded: it goes to the backlog, or to the user at a `blocking-human` stop if it hurts play today. Fixes are not reviewed in a third round.

**What became of it (2027-01-01):** round 2 read the 19 files changed after `8396421` and found 0 critical, 0 warnings and 3 info, none of them a fault in the game. All three are `fixed` in `dd7e499`, one test and two comments, see `12-REVIEW-DISPOSITION.md`. No finding went to the user, and none to the backlog. The UI audit of the same day (`12-UI-REVIEW.md`, 20 of 24) brought the three rows "Waiting suns", "What First Light waits for" and "Lit table without colors".
