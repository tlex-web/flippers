---
phase: "11"
slug: "lock-multiball-jackpot"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-28"
---

# Phase 11 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail. Register authored at plan time (`<threat_model>` blocks in 11-01 to 11-22), checked by the security auditor.

**Phase:** 11, lock-multiball-jackpot. **Closed:** 54/54, one of them (T-11-44) through a risk that the user accepted. **Inherited:** T-09-32, medium, below the threshold, accepted by the user in both halves; Phase 12 measures it. **ASVS level:** 1, block on high. **Audited at:** `a306f91`

The 22 plans have 54 threats: 23 high, 26 medium, 5 low, all with the disposition mitigate. T-11-SC stands in all of them and is one row here. The auditor closed 52. T-11-48 waited for the second code review and T-11-44 for its entry under "Accepted risks", see "Notes on single rows".

"Read" = looked at the place in this audit. "Run" = ran a command or test in this audit. "Record" = the proof is a planning record. "Broken" = one rule changed in memory and the repo's own tests run against it. "I" below is the auditor.

### Threat verification

| ID | Category | Component | Severity | Disposition | Status | Evidence |
|---|---|---|---|---|---|---|
| T-11-01 | Tampering | a recorded game that runs with the new rules | high | mitigate | closed | Read: `lockRules: false` by name, `replay-scenarios.ts:169,250` and `full-table-game.ts:286`; asked for at `replay-scenarios.test.ts:94-105`. Run: passes. Broken: without the line at `:169`, 2 fail with `the option lockRules: expected undefined to be false` |
| T-11-02 | Repudiation | a recording written over so that a check passes | high | mitigate | closed | Run: `git log --full-history -m --diff-filter=MDRT` on the recordings is empty, the tree is clean, the file counts are 10, 8, 2 and 2. Read: all four sets `closed: true` in `replay-record.ts`, flag `wx` in `replays.record.ts`. Run: "all four are refused by name, and none is open" |
| T-11-03 | Tampering | a place or speed that is no finite number reaches the solver | medium | mitigate | closed | Read: first line of both functions, `planck-world.ts:928,983`. Run: "bad calls change nothing" with its control, `hold-release.test.ts:501-549` |
| T-11-04 | Tampering | one-ball games that play differently | high | mitigate | closed | Read: solid only with more than one ball, `refreshHeld()` in `planck-world.ts`. Run: the three older sets are equal bit for bit: 32 replays (42,110 rows), 17 (43,237), 3 (23,283) |
| T-11-05 | Denial of Service | a held ball that can never be released | high | mitigate | closed | Read: `releaseBall()` asks `this.held`, `planck-world.ts:988`. Run: tested solid and not solid, `hold-release.test.ts:194,208`. Broken: when it asks the body, 4 of 50 fail |
| T-11-06 | Tampering | a wrapper that drops the ball id | medium | mitigate | closed | Run: the plan's count is 0 (18 before). The control "hooks that drop the ball take the shot of ball A away too" passes, `compose-game.test.ts:931` |
| T-11-07 | Denial of Service | places that fill up with balls that are long gone | high | mitigate | closed | Read: `keep()` on every step, `table-targets.ts:560-562` and `reactive-elements.ts:434-435`; a fifth ball throws, `per-ball.ts:47`. Run: 500 ids, `reactive-elements.test.ts:1225`. Broken: without the three calls in `table-targets.ts`, 3 fail, two of them with `no place for ...` |
| T-11-08 | Tampering | points that a ball earns with the shot of the other one | medium | mitigate | closed | Read: launch, kept turns and sweep by ball id, `table-targets.ts` (`followLaunch`, `settleKeptTurns`, `serviceBank`). Run: the other ball interferes in each, `table-targets.test.ts:600,828,1381` |
| T-11-09 | Tampering | a changed score through the fix of the slow pass | high | mitigate | closed | Read: only a pass that turns the plate claims the turns, `table-targets.ts:581`. Run: both younger sets are equal. Broken: the old rule fails "a pass too slow to turn the plate does not bring the pay back" |
| T-11-10 | Denial of Service | a queue that is never fed, or a ball that nobody starts | high | mitigate | closed | Read: one test for the chute, `game-session.ts:663`; 12 steps of rest and the upper ball first, `:1350-1353`; the mark is in `ball-ledger.ts`. Run: with the lower ball first neither leaves in 600 steps; after 2 steps of rest the ball takes another way. Broken: feeding into a busy chute fails 8 tests. Only the first of these controls hangs, the plan says "each" |
| T-11-11 | Denial of Service | a tilted table that waits for a ball for ever | high | mitigate | closed | Read: search per ball and give-up on the plunger in `ballSearch()`, queue emptied at `game-session.ts:861`. Run: next serve 424 steps after such a tilt; without the rule still tilted after 20,000 |
| T-11-12 | Tampering | a launch at another strength or an impulse that is no number | medium | mitigate | closed | Read: one `plunge()` for release and own start, only for a ball at rest in the zone, `plunger-controller.ts:234`, through `applyImpulse()` with its finite check. Run: same impulse as a release at charge 1 |
| T-11-13 | Denial of Service | a ball that leaves the table while the other one plays on | high | mitigate | closed | Read: 2 x 105 cases of 3 s are 630 s, and each ball that is not held is judged on every step (`two-balls.ts`, `twoBallGate`). Run: the short form with 30 cases finds no crossing, and three controls find crossings. Record: both gates, exit 0 on `5ffe267` and again before `9304cfb` |
| T-11-14 | Repudiation | a gate that is green because nothing happened in it | medium | mitigate | closed | Read: `reportActivity()` throws on a count of 0; labels at `check.mjs:110-113,192-199,213-216` |
| T-11-15 | Denial of Service | a hold without an end that nobody ends | high | mitigate | closed | Read: open only while `locked`, `multiball.ts:352`; `releaseSoon()` at `table-targets.ts:518`; `lockBall()` always owes a second ball. Run: the state table (150 kinds of row), longest way from a tilt 1,076 of 1,200 steps; an open hold that ignores the tilt does not end |
| T-11-16 | Tampering | a lock lit by targets that count twice or later | medium | mitigate | closed | Read: the count is stored before any return, `multiball.ts:224`. Broken: stored after it, 7 of 145 fail |
| T-11-17 | Tampering | two places that decide about a catch | medium | mitigate | closed | Read: `saucerUse()` at `missions.ts:101`; getters at `multiball.ts:361,374`. Run: all 16 inputs, `missions.test.ts:86-116` |
| T-11-18 | Denial of Service | a frame that takes longer than the screen allows | medium | mitigate | closed | Read: rings, suns and rays are baked, `lamps.ts:824-986`. Run: no gradient and no blur in `draw()`, `table-renderer.test.ts:306-321,1196`. Record: paired medians all negative, under load. This shows that the cost did not grow, not that a frame fits, see T-11-44 |
| T-11-19 | Repudiation | a time measured under load and sold as the cost of the game | low | mitigate | closed | Read: `look/LOOK.md` has the load beside each run and compares paired medians only |
| T-11-20 | Denial of Service | a multiball that never ends because each returned ball renews the save | high | mitigate | closed | Read: one age, set only in `start()`, `multiball.ts:324`. Run: `multiball.test.ts:663`. Broken: a save that starts afresh fails 55 tests, some because the turn never ends |
| T-11-21 | Denial of Service | a ball owed while the turn ends, or a turn that waits for nobody's ball | high | mitigate | closed | Read: one sum of table and owed decides, `service()` up to `game-session.ts:613`. Run: rows for the other ball owed, on the plunger and in the cup, `multiball.table.test.ts:1749-1806`, and the control at `:1719` |
| T-11-22 | Tampering | two rank objects or a second reset | medium | mitigate | closed | Read: one object, `compose-game.ts:304`; reset only at `missions.ts:202`. Run: two games in one test, `multiball.table.test.ts:579` |
| T-11-23 | Tampering | a jackpot paid while not live, or a score that is no whole number | medium | mitigate | closed | Read: `multiball.ts:258` pays through `award()`, with live gate, integer check and saturation in `game-session.ts`. Run: nothing paid after a tilt, `multiball.table.test.ts:550` |
| T-11-24 | Denial of Service | a mission whose time never runs again | medium | mitigate | closed | Read: `!multiball.isActive()`, `compose-game.ts:398`. Run: `multiball.table.test.ts:789`. Broken: without it 5 fail |
| T-11-25 | Denial of Service | a state from which no event leads on | high | mitigate | closed | Run: state table with its broken rules; six watchdog games end, and two controls hang. Record: 120 games in the two gates |
| T-11-26 | Tampering | points for a ball that comes out of the cup after a tilt | medium | mitigate | closed | Run: `toNextServe()` compares the score on every step after a tilt, `multiball.table.test.ts`. Read: `isLive()` gate in `award()` |
| T-11-27 | Repudiation | a reference that no measurement stands behind | medium | mitigate | closed | Read: date, commit `22ee806` and seeds 1 to 400 stand at `REFERENCE` in `mission-scores.ts`; its five means and errors are those of `11-MEASUREMENTS.md`. `measure-players.mjs` is in the repo |
| T-11-28 | Tampering | recorded games that get the new rules through the changed default | high | mitigate | closed | Read: default now true, `compose-game.ts:238`. Run: as T-11-01, and the closed sets are equal today |
| T-11-29 | Denial of Service | a game that never ends blocks the measurement | medium | mitigate | closed | Read: cap of 200,000 steps, `mission-players.ts:90`. Run: it fails and names player and seed, `mission-players.test.ts:72` |
| T-11-30 | Tampering | markup in a text of the HUD | medium | mitigate | closed | Run: grep finds no `innerHTML` or the like in `src` or `index.html` but one test that loads the page. Read: `hud.ts` writes `textContent`; `statusText()` has fixed strings and `formatScore()` |
| T-11-31 | Denial of Service | a player who does not know that a ball waits | medium | mitigate | closed | Read: fourth in order, `hud.ts:671-672`. Run: a wait of 7,200 steps with `BALL LOCKED · LAUNCH` and `LAUNCH THE BALL`, covered only by a warning, `game-e2e.test.ts:1463` |
| T-11-32 | Denial of Service | a screen reader flooded by a clock | low | mitigate | closed | Read: two live regions, status line and mute, `index.html:549,570`. Run: the mission line has none, `hud-layout.test.ts:441`. No screen reader was run |
| T-11-33 | Tampering | a lamp or effect that changes the game | medium | mitigate | closed | Read: getters only, `lamps.ts:171`, `hud.ts:133`, `presentation-observer.ts:176`. Run: presented and bare game equal at 60 and 144 Hz and with reduced motion, `presentation.determinism.test.ts:1122` |
| T-11-34 | Denial of Service | flicker that can cause a seizure | high | mitigate | closed | Read: period of 60 steps, `lamps.ts:215`; a jackpot has a ring and sparks and no flash, `effects.ts:405`. Run: 2 Hz, each sunrise lamp once, at most three times in a second for any lamp, `lamps.test.ts:4117-4253`. Broken: with the arrows back in the lap it is `expected 4 to be 3` |
| T-11-35 | Denial of Service | a full voice pool that swallows the important sound | medium | mitigate | closed | Run: high kinds take 12 of 16 voices, `recipes.test.ts:224`; full pool, `cue-pipeline.test.ts:1183`, and its control with middle rank |
| T-11-36 | Tampering | a strength that is no number reaches the audio graph | low | mitigate | closed | Read: a comparison that NaN fails, then `impulseStrength()`, `ball-clack.ts:52-55`. Run: `ball-clack.test.ts:60`, `cue-queue.test.ts:250` |
| T-11-37 | Spoofing | an answer the user did not give | high | mitigate | closed | Read: `blocking-human` stop, `11-16-PLAN.md:145`; what got no comment is written as "not commented". Run: the plan's check of nine decision lines, exit 0. The quotes agree in all records; the user's own message of session 1 was not available to me |
| T-11-38 | Tampering | the quick numbers ending up in the shipped game | high | mitigate | closed | Read: changed in the exported copy only, `play-session.mjs:93-103`. Run: `tuning.ts:578,581` have 2 and 2, and no commit ever set 1. Record: port 5180 was byte for byte a plain build |
| T-11-39 | Information Disclosure | servers during session 1 | low | mitigate | closed | Read: no host for Vite, `play-session.mjs:763-765`; start page on `localhost`, `:778`. Record: ended by process id, folder deleted. Run: ports 5179 to 5189 are free |
| T-11-40 | Repudiation | a wish that is lost, or a change nobody asked for | medium | mitigate | closed | Read: a row per answer in `11-MEASUREMENTS.md`, "After session 1"; the one wish is `7dd8568`, with the user's words in the message |
| T-11-41 | Tampering | a tuned value that breaks the ratios or an ending unseen | medium | mitigate | closed | Run: `tuning.ts` has not changed since the measured commit `22ee806`, so there was nothing to measure again. Read: the other rule files changed only by a getter, the stored places of lost balls, the default switch and comments. Record: full check exit 0 |
| T-11-42 | Tampering | a recording made before the approval | high | mitigate | closed | Run: only `9304cfb` (15:22) ever touched the folder. The recording names `ac02a28` (14:50), the commit with the approval. Record: the trial ran in a clone outside the repo |
| T-11-43 | Repudiation | a recorded game in which two balls never meet | medium | mitigate | closed | Run: all 15 parts above 0 with seed 1710, a hit of two balls among them. Three controls without lock, hit or jackpot fail by name, `multiball-game.test.ts` |
| T-11-44 | Denial of Service | frames that take too long on a fast screen | medium | mitigate, rest accepted by the user | closed (accepted risk AR-11-01) | Savings and paired comparison are there. **The 99th percentile on a quiet computer was never taken** (load 53%). The user decided on what is left: "Accept it as it is". See below |
| T-11-45 | Repudiation | a limit that is called kept without a valid measurement | medium | mitigate | closed | Run: the plan's command works out "not measured on a quiet computer, for the user to decide", exit 0. Two false copies that claim "kept" exit 1. No record and no text in `src` claims that 6.9 ms are kept |
| T-11-46 | Spoofing | an acceptance the user did not give | high | mitigate | closed | Read: `blocking-human` stop, `11-19-PLAN.md:158`. Run: the command finds the decision, exit 0. The quote equals the answer in the coordinator's background copied to me; that copy says its author is not established |
| T-11-47 | Repudiation | a review that names files nobody read | medium | mitigate | closed | Run: 106 of 106 changed files up to `abcd523` are on the list. Record: the reading was split when room ran out. A list does not prove the reading |
| T-11-48 | Tampering | a fix that brings a new fault in just before the approval | high | mitigate | closed | Two of three parts are there. Red runs: Record, and with the fix taken out again R1-WR-01 fails 5 tests, R1-IN-06 1, R1-IN-07 2. Full check with sizes: Record, exit 0 on `5ffe267`. Round 2 has read the fixes since: `11-REVIEW.md` covers `c70cfc2..a306f91`, no critical finding. See "Notes on single rows" |
| T-11-49 | Spoofing | an approval, or a refresh rate, that the user did not give | high | mitigate | closed | Read: `blocking-human` stop, `11-21-PLAN.md:135`; rate meter in `play-session.mjs`. Run: verdict check, exit 0. "approved 60 and 144, looks good" equals the user's message copied to me and names both rates. What the meter showed is not on record |
| T-11-50 | Tampering | a rule changed after the approval, or an older set written over while recording | high | mitigate | closed | Run: no difference in `src`, `scripts` or `index.html` from the played build `da78a7d` to `ac02a28`. After it only tests, harness, `check.mjs`, the new set and a comment in `spec.ts`. File counts and history as T-11-02 |
| T-11-51 | Repudiation | a finding of the automatic review that nobody owns | medium | mitigate | closed | Read: owner, three allowed ends and "no third round" in `11-REVIEW-LEDGER.md` and `11-21-SUMMARY.md`. Since then all five findings of round 2 have an end in `11-REVIEW-DISPOSITION.md`, none is open |
| T-11-52 | Information Disclosure | servers during session 2 | low | mitigate | closed | Read: as T-11-39. Record: process 44952 stopped, folder `flippers-play-RgLB3e` deleted. Run: ports free, no `flippers-` folder left in the temporary folder |
| T-11-53 | Repudiation | a finding or an inherited row that vanishes | medium | mitigate | closed | Run: all 9 findings and all 15 inherited rows are in the ledger. Read: the one rejection, R1-IN-01, quotes D-23 word for word as in `11-CONTEXT.md:55` |
| T-11-SC | Tampering | npm installs, all 22 plans | high | mitigate | closed | Run: no commit touches `package.json` or `package-lock.json` since `2b13376`, and no plan lists them in `files_modified` |

### Trust boundaries

| Boundary | Data crossing |
|---|---|
| New code to closed recordings | the switch `lockRules` and its default |
| Rules to physics engine | places, speeds and impulses |
| Collision bus to rules, contacts to score | ball ids that decide whose state changes and who is paid |
| Rules to session and cup | how long a ball is held, who comes back, what is owed |
| Rules to score and rank | jackpots and promotions, one gate each |
| Player to game | any key at any moment, also none |
| Physics to play area | two balls that must stay on the table |
| Game to page, rules to lamps and sound | numbers, texts, counters and ages, read only |
| Presentation to the player's eyes | blinks, sunrise, contrast |
| Measurement to decision | players' scores, frame times with their load |
| User's words to records and code | answers, one wish, acceptance, approval with its rates |
| Build with quick numbers to shipped code | two lock counts |
| User approval to the recorded commit | one build, one recording set |
| Review to fixes | findings, ledger rows |
| Local servers to the network | builds and pictures on this computer |

### Accepted risks

| Id | Threat | What is accepted | Accepted by | Date |
|---|---|---|---|---|
| AR-11-01 | T-11-44, and the 144 Hz half of T-09-32 | A 144 Hz screen may drop a frame now and then in the busiest moments of multiball, and how often is not known. The limit of 6.9 ms was not shown to be kept: the only measurements were made on a computer that was 53 % busy (17.43 ms at pixel ratio 1, 15.99 ms at ratio 2, 99th percentile; other runs up to 17.73 and 20.18 ms) | The user, "Accept it as it is" (`look/LOOK.md`, "The user's decision") | 2026-12-27 |
| AR-11-02 | the 60 Hz half of T-09-32 | The busiest moment was not shown to stay under 16.7 ms on a quiet computer. Under load the 99th percentile was 11.79 to 20.18 ms on 2026-12-27 and 22.94 to 42.25 ms on 2026-12-28 (`11-UAT.md`, test 1). Phase 12 stays responsible for measuring it | The user, "No stutter, accept it" (`11-UAT.md`) | 2026-12-28 |

The user also approved the game at 60 and 144 Hz by playing it on 2026-12-28 ("approved 60 and 144, looks good"). That is no measurement.

### Notes on single rows

- **T-11-48, how it was closed.** The auditor found it open: its third part is "round 2 reads the fixes", and round 2 ran at the same time as the audit. The auditor asked for an `11-REVIEW.md` that covers `abcd523..9304cfb` without an open critical finding. That page now stands (21 files, no critical finding, 1 warning, 4 notes). The orchestrator set the row to closed on that ground, not the auditor. The fixes of round 2, `9fde6bc`, are tests and comments; the built script is the same file as before, and nobody reads them in a third round (11 D-42).
- **T-09-32 (Phase 9, medium), what stands today.** The 144 Hz half is AR-11-01. **The 60 Hz half was open until the user was asked about it on 2026-12-28 and answered "No stutter, accept it": AR-11-02. Phase 12 measures it.** How it stood before: One frame at 60 Hz is 16.7 ms, and the 99th percentile at ratio 1 was 17.43 ms. The message to the user had both numbers in a table, but no sentence said that the time is over the limit for 60 Hz too, and the choice itself spoke of 144 Hz only. What speaks for the game: the scene is heavier than play can be, the computer was busy, one of the runs gave 11.79 ms, and the user played at both rates.
- **T-11-34, after round 2.** At most three times in a second holds for lap, sunrise and blinks. With the light of a bat touch an orbit arrow came on four times in 2 of 211 seeded games (11-REVIEW IN-01, Phase 12). The arrow is small, so the rule of WCAG 2.3.1 about flashing areas is not touched, and no flash of the table exists. The row stays closed.

**Unregistered flags:** none. No SUMMARY has a "Threat Flags" section.

### What I ran, and what I did not check

- **72 test files in three groups, 3,966 tests, all passed:** 208 (recordings and harness), 2,166 (rules, physics, plunger, two balls, watchdog), 1,592 (HUD, drawing, sound, presentation, players' limits). All four recording sets are among them.
- **11 controls with one rule broken in memory,** each failing for its reason. Without a change the same setup passes 145 tests.
- **The record checks of plans 11-03, 11-12, 11-16, 11-19, 11-20, 11-21 and 11-22 again,** all as they should be. Not among them are those that need the running servers.
- My temporary files are deleted, and I stopped no process.

Not checked:

- **Not run:** `npm test`, `npm run check`, the soak gates, build, dev server, size checks, the recorder, `hud-widths.mjs`, `shots.mjs`, `measure-players.mjs` and any frame measurement. For these I rely on the records.
- **Not seen or heard:** no browser, no sound, no screen reader, no picture opened.
- **No scan for new threats,** as asked. I did not judge the findings of `11-UI-REVIEW.md`, and I did not read the new version of `11-VALIDATION.md`.
- **Weaker evidence, closed all the same:** T-11-13 and T-11-25 (long gates are Record), T-11-37 (quotes compared between records only), T-11-38 (plain build on port 5180), T-11-39 and T-11-52 (how the servers were stopped), T-11-47.

**threats_open:** 0

## Security Audit 2026-12-28

| Metric | Count |
|---|---|
| Threats found | 54 |
| Closed | 54 |
| Open | 0 |
