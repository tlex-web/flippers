---
phase: "12"
slug: "first-light-finale"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2027-01-01"
---

# Phase 12 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail. Register authored at plan time (`<threat_model>` blocks in 12-01 to 12-19), checked by the security auditor.

**Phase:** 12, first-light-finale. **Closed:** 44/44, one of them (T-12-35) through a risk that the user accepted, and one (T-12-43) by the orchestrator after round 2. **Open at or above high:** 0. **Inherited:** T-09-32 and T-11-44 stay accepted risks, T-11-38 is closed. **ASVS level:** 1, block on high. **Audited at:** `55a59a4`. Line numbers are those of `959cb19`, which came during the audit: since `55a59a4` it changes one comment in `hud.ts` and two test files, and the built script is the same file.

The 19 plans have 44 threats: 15 high, 20 medium, 9 low, all with the disposition mitigate (counted by command). T-12-SC stands in all of them and is one row here.

"Read" = looked at the place in this audit. "Run" = ran a command or test in this audit. "Record" = the proof is a planning record. "Saved output" = I read what the last full check printed (`gate.mjs`, commit `1b7367f`, 25 parts, all ok). "Broken" = one rule changed in a copy outside the repo and the repo's own tests run against it. "I" below is the auditor.

### Threat verification

| ID | Category | Component | Severity | Disposition | Status | Evidence |
|---|---|---|---|---|---|---|
| T-12-01 | Denial of Service | lamps that flash more than three times in a second | medium | mitigate | closed | Read: `limited()` at `lamps.ts:1467`, asked for every lamp right before the fade, `:1447`. Run: 100,000 steps and the games of seeds 109 and 127, each with its control, `lamps.test.ts:5632-5658`. Broken: without the limit 8 of 14 fail. The warning of the cup comes after the limit on purpose, one rise per hold |
| T-12-02 | Denial of Service | a limit that keeps lamps dark that should be on | low | mitigate | closed | Read: the history starts at -120, `lamps.ts:1302`. Run: a lamp lit on update 1, 60 or 119 is at full light 4 updates on, `lamps.test.ts:5558`. Broken: with a history from 0 all three fail |
| T-12-03 | Tampering | text written as markup (Double Dawn) | low | mitigate | closed | Run: grep finds no `innerHTML` or the like in `src` or `index.html` but in one test that loads the page. Read: `textContent` alone, `hud.ts:848`, from fixed strings and `formatScore()` |
| T-12-04 | Denial of Service | a live region written on every frame | low | mitigate | closed | Read: written on a change of code or value, `hud.ts:847`. Run: "stays without a second write (T-12-04)", `hud.test.ts:2333`. Broken: written more often, 15 fail. No screen reader was run |
| T-12-05 | Tampering | an unknown id or NaN that throws a ring | low | mitigate | closed | Read: a table of the shots that can pay, `effects.ts:439`. That is another form than the plan's check of `reward()` and lets nothing else through. Run: ten wrong ids, NaN and Infinity among them, throw nothing, `particles.test.ts:703`. Broken: 1 fails |
| T-12-06 | Denial of Service | a payoff that makes the frame too long | medium | mitigate | closed | Read: 12 sparks as before, one ring and its core. Run: six payoffs at once make no gradient and no layer, `table-renderer.test.ts:2749`. Record: 0.16 / 0.17 ms in pairs, load 32 %. The second half of the ring's life was not measured |
| T-12-07 | Tampering | a recorded game with the rules of the finale | high | mitigate | closed | Read: off in every scenario, `replay-scenarios.ts:182,264`, `full-table-game.ts:287`, `multiball-game.ts:189`; asked for at `replay-scenarios.test.ts:99`. Broken: each of the four places fails by name, as `nudge: the option finaleRules: expected undefined to be false`. At `:264` it is a place in a list and no name; the test sees the named option |
| T-12-08 | Repudiation | a recording written over | high | mitigate | closed | Run: `git log --full-history -m --diff-filter=MDRT` on the recordings is empty, the tree is clean, file counts 10, 8, 2, 2, 2. Read: five sets `closed: true`, `replay-record.ts:101-147`, flag `wx` in `replays.record.ts:156`. Broken: an opened set fails 3 |
| T-12-09 | Denial of Service | a third ball through a lit lock | high | mitigate | closed | Read: `missions.ts:125`. Run: all 32 cases, `missions.test.ts:146`. Broken: the old order fails 10, with `seed=1001 step=1787: 3 balls while playing`. Saved output: 60 whole games from Dawnwarden, each judged on the number of balls |
| T-12-10 | Tampering | mission values raised twice or for ever | medium | mitigate | closed | Read: one flag, `missions.ts:231-240`, set back with the queue. Run: `missions.test.ts:795,842`. Broken: without the reset the next game pays 100,000 for 50,000, 1 fails |
| T-12-11 | Elevation of Privilege | a start at the top rank in the shipped game | medium | mitigate | closed | Run: I followed every import from `main.ts`: 63 files, `top-rank.ts` is not among them, and its text is not in the built script. Read: no option of `composeGame()` knows it. No test of the repo guards this |
| T-12-12 | Denial of Service | a save that never ends after the handover | high | mitigate | closed | Read: 1,440 at the handover, `multiball.ts:398`. Run: 5,640 steps save and none after, `multiball.test.ts:1146`; a drain on the step of the end is lost, `multiball.table.test.ts:3516`. Broken: an age of -1 fails 2, an end one step later fails 15 |
| T-12-13 | Denial of Service | a held ball or lit mode that outlives a tilt or turn | high | mitigate | closed | Read: `onTilt()` at `multiball.ts:245` goes through `endTurn()` with `lose()` at `:417`. Run: rows for each place of both balls, `multiball.table.test.ts:2896`; longest way from a tilt 1,076 of 1,200 steps. Broken: 7 fail |
| T-12-14 | Tampering | points while not live, or a score that is no whole number | medium | mitigate | closed | Read: both payments go through `table.award()`, `multiball.ts:331,348`, with gate, integer check and saturation at `game-session.ts:1443`. Broken: without the gate 4 fail in `game-session.test.ts`, without the integer check 1. The tilt tests of the multiball table do not notice a missing gate, because the mode is over by then |
| T-12-15 | Denial of Service | a state from which the game does not go on | high | mitigate | closed | Run: 1,680 rows are counted, 261 are played on the first and the last ball, 15 reasons for the others, `multiball.table.test.ts:4252`. Saved output: `multiball-watchdog/c`, 60 games, 60 ends, 60 First Lights, 45 ended on time and 15 by a tilt, longest way from a tilt 627 steps |
| T-12-16 | Repudiation | a proof that plays nothing | medium | mitigate | closed | Read: `REQUIRED_FINALE`, `multiball-watchdog.ts:341`; label `check.mjs:114`; a count of 0 throws, `activity.ts:89`. Run: three controls fail as they should, `multiball-watchdog.test.ts:155-200` |
| T-12-17 | Tampering | text written as markup (First Light) | low | mitigate | closed | As T-12-03. Read: the texts of First Light are fixed strings or `formatScore()` |
| T-12-18 | Spoofing | a text that promises First Light too early | medium | mitigate | closed | Read: it follows `getSaucerUse()`, `hud.ts:740,834`. Run: `hud.test.ts:2380,3627`. Broken: a text that follows the light alone fails 9 |
| T-12-19 | Denial of Service | flashing light in start, end, blinks and laps | medium | mitigate | closed | As T-12-01, for all 26 lamps. Run: two games from Dawnwarden (seeds 12 and 27), each with a control without the limit that fails, `lamps.test.ts:5685`. Read: each lamp has one turn at the start |
| T-12-20 | Denial of Service | a frame that takes too long with everything lit | medium | mitigate | closed | Read: the stars are baked, `lamps.ts:1112-1128`. Run: no gradient, blur, filter or new layer, `table-renderer.test.ts:3312`. Record: the light costs 0.96 / 1.09 ms in pairs, load 43 %. **The time of a whole frame was taken under load only**, see T-12-35 |
| T-12-21 | Denial of Service | more high voices than the pool has | medium | mitigate | closed | Run: 14 of 16 voices, `recipes.test.ts:228`; with a full pool every part plays to its end, `cue-pipeline.test.ts:1922`. Broken: with the start at middle rank 3 fail |
| T-12-22 | Denial of Service | sound levels that add up to something painful | low | mitigate | closed | Read: one jackpot cue per step, `presentation-observer.ts:561`; cap 1, peaks 0.5 and 0.45, the loudest cue has 0.8. Record: the chord reached 0.86 at 44.1 kHz and was brought to 0.49. **The user said nothing about the other new sounds**, and I heard none |
| T-12-23 | Repudiation | a probe that checks nothing | medium | mitigate | closed | Read: required counts, `first-light-probe.ts:121`; limits by formula, `mission-scores.ts:241`. Run: six controls fail for their reason. Saved output: 13.35 jackpots in both parts, limits 11.68 to 15.32 |
| T-12-24 | Denial of Service | a gate file that never ends | low | mitigate | closed | Read: 200,000 steps at most, `mission-players.ts:96`; 20 games per file and `stopWhen`, `first-light-probe.ts:184,109`. Run: the cap fails and names player and seed, `mission-players.test.ts:91` |
| T-12-25 | Repudiation | a reference that no measurement supports | medium | mitigate | closed | Read: all ten means with their errors in `mission-scores.ts:189-217` are those of `12-MEASUREMENTS.md`, with commit `2040ab2` and seeds 1 to 400. The 1,600 games were not played again |
| T-12-26 | Tampering | the new default reaches a recorded game | high | mitigate | closed | Read: default on, `compose-game.ts:256`. Run: the four older sets are equal bit for bit, among them 42,110, 43,237 and 23,283 rows. Broken: as T-12-07. Record: full check on `64635a9`, the commit that changes the default |
| T-12-27 | Tampering | a recording before the approval or into an older set | high | mitigate | closed | Run: only `1b7367f` (18:13) ever touched the folder, the approval was committed at 18:01 (`3626b33`). Read: a trial inside the repo is refused, `replays.record.ts:125,155`. Record: the trial ran outside of it |
| T-12-28 | Repudiation | a recorded game that lacks what it stands for | medium | mitigate | closed | Run: every part is there with seed 370, and four controls fail, `first-light-game.test.ts:118,180,187`. The one that never reaches the top names 11 of the 12 parts. Saved output: the counts, 16 jackpots at all four shots |
| T-12-29 | Repudiation | a time under load that is read as a result | medium | mitigate | closed | Read: `look/LOOK.md:143-144`, paired differences with the load in the same line; single times are marked "none of these times is a result" |
| T-12-30 | Denial of Service | Chrome or a server that stays behind | low | mitigate | closed | Read: ended by the id of the own process, `shots.mjs:230`, in a `finally`. Run: no process of these tools is left |
| T-12-31 | Repudiation | a file nobody read, or a control that no longer fails | medium | mitigate | closed | Run: all 57 changed files up to `8396421` are on the list, and all 32 acceptance rows are there. Read: 14 controls with the result of that run. A list does not prove the reading, and the review says which hand-broken rules it did not break again |
| T-12-32 | Tampering | code changed while it is being reviewed | medium | mitigate | closed | Run: no difference in `src`, `scripts` or `index.html` from `8396421` to `749a966` |
| T-12-33 | Repudiation | a finding or inherited row without an end | medium | mitigate | closed | Run: all 6 findings and all 14 inherited rows have a row in the ledger, and none says open |
| T-12-34 | Tampering | a fix that changes an approved game | high | mitigate | closed | Run: all five sets are equal today. Read: the fixes of 12-16 and 12-18 change comments, one sound, one text and tests, no rule. Record: replays and full check after each group |
| T-12-35 | Denial of Service | frames that take too long in the busiest moment | medium | mitigate, rest accepted by the user | closed (accepted risk AR-12-01) | Cheap pictures and paired costs are there (T-12-06, T-12-20). **The 99th percentile on a quiet computer was never taken**, and no limit was shown to be kept. The user decided on what is left: "Accept it as it is (Recommended)", `look/LOOK.md:262`. See below |
| T-12-36 | Repudiation | a limit that is called kept without a measurement | medium | mitigate | closed | Run: the plan's command works out "not measured on a quiet computer, for the user to decide", exit 0. Two false copies exit 1: one says "kept", one says "kept" with a load of 5 % and the real times. No document of this phase claims a limit. Two older lines read otherwise, see below |
| T-12-37 | Spoofing | an acceptance the user did not give | high | mitigate | closed | Read: `blocking-human` stop, `12-17-PLAN.md:124`. Run: the command finds the decision, exit 0. The quote equals the answer in the coordinator's background copied to me; that copy says its author is not established |
| T-12-38 | Spoofing | an answer, approval or rate the user did not give | high | mitigate | closed | Read: `blocking-human` stop, `12-18-PLAN.md:146`; silence is written as "not commented". Run: verdict check, exit 0. "defaults approved, look ok" equals the user's message copied to me. See below |
| T-12-39 | Tampering | the start at Dawnwarden in the shipped game | high | mitigate | closed | Read: changed in the copy only, `play-session.mjs:65`. Run: `ranks.ts:110` starts at 1, and no commit ever set 5. My own build of the repo gives `index-BUf_P49v.js`, the name on record for the approved game. **That port 5180 was compared with a plain build is not on record** |
| T-12-40 | Information Disclosure | servers during the session | low | mitigate | closed | Read: no host for Vite, `play-session.mjs:781`, start page on `localhost`, `:800`. Run: ports 5170 to 5189 are free, and no `flippers-` folder is left. How the servers were stopped is not on record |
| T-12-41 | Spoofing | a recording without an approval | high | mitigate | closed | Run: the verdict command, exit 0. The recording names `7d881a8`, two minutes after the commit with the approval. Record: the command ran before the recorder |
| T-12-42 | Tampering | a rule changed after the approval, or an older set written over | high | mitigate | closed | Run: no difference in `src`, `scripts` or `index.html` from `655a04c` to `7d881a8`. After it only tests, `check.mjs`, the new set, the closing of it and comments. File counts and history as T-12-08 |
| T-12-43 | Repudiation | a finding of the automatic review that nobody owns | medium | mitigate | closed | Read: the owner rule stands in `12-REVIEW-LEDGER.md:190` and in `12-19-SUMMARY.md`: a named owner, three allowed ends, no third round. Round 2 is done: 3 findings, all `fixed` in `dd7e499`, `open: 0` in `12-REVIEW-DISPOSITION.md`. See below |
| T-12-SC | Tampering | npm installs, all 19 plans | high | mitigate | closed | Run: no commit touches `package.json` or `package-lock.json` since `9fde6bc`, and no plan lists them in `files_modified` |

### Inherited rows

| ID | Severity | Status | What stands today |
|---|---|---|---|
| T-09-32, a frame too slow for 60 or 144 Hz | medium | accepted risk (AR-11-01, AR-11-02, now AR-12-01) | AR-11-02 made Phase 12 responsible for measuring it. Phase 12 tried for an hour and met no quiet moment. Neither limit was shown to be kept |
| T-11-44, frames that take too long on a fast screen | medium | accepted risk (AR-11-01, now AR-12-01) | The same. Double Dawn took 32.29 / 37.07 ms at the 99th percentile, load 64 % |
| T-11-38, a debug build must not reach the game | high | closed | As T-12-39, and the two lock counts in `tuning.ts` have not changed |

### Accepted risks

| Id | Threat | What is accepted | Accepted by | Date |
|---|---|---|---|---|
| AR-12-01 | T-12-35, and with it T-09-32 and T-11-44 | In the busiest moments of First Light and Double Dawn a frame may take longer than the screen allows, at 60 Hz and at 144 Hz, and how often is not known. Neither 16.7 ms nor 6.9 ms was shown to be kept. Measured at 55 to 91 % load, 99th percentile at pixel ratio 1 / 2: First Light 34.70 / 32.71 ms, Double Dawn 32.29 / 37.07 ms, the fullest step of a real test game 30.59 / 34.94 ms. All are over both limits, and the load makes them rather too high | The user, "Accept it as it is (Recommended)" (`look/LOOK.md`, "The user's decision") | 2026-12-31 |

"No stutter" at 60 and 144 Hz is what the user said after the play session. It is an impression and no measurement.

### Notes on single rows

- **Frame time (T-12-35, T-12-36, T-09-32, T-11-44).** This is the last phase of v1.1, and when I looked the backlog had no row for it, `PROJECT.md` still said "Open: Phase 12 measures it", and MBALL-05 in `REQUIREMENTS.md` was ticked since Phase 11 with the words "at a stable 60 fps", which was never shown on a quiet computer. The orchestrator has since added the backlog row "Frame time on a quiet computer" and corrected both lines.
- **T-12-38, what the approval rests on.** The user was asked "Do you approve the game, so that I can record it once" and wrote "defaults approved, look ok". The rates and "No second look needed (Recommended)" are picked options of a second question. I know them from the records and from a background text whose author is not established. What the rate page showed, and whether motion was reduced, is not known. The records say all of this.
- **T-12-38 and T-12-41, which build was approved.** The user never saw `655a04c` itself but game 3, the same code with a start at Dawnwarden. I built that variant from today's code: `index-nEaVO-H1.js`, and its SHA-256 starts with `aae349b5bf25a7a9`, as on record. So the waiver covers this code.
- **T-12-43.** I was asked to judge the owner rule alone, and it stands. While I worked, round 2 was finished: `12-REVIEW-DISPOSITION.md` has 3 findings, all info, all `fixed` in `dd7e499`, `open: 0`. The orchestrator set the row to closed on that ground, not the auditor. The fixes of round 2 are one test and comments; the built script is the same file as before, and nobody reads them in a third round.
- **T-12-11.** The rule holds today, but only a comment in `top-rank.ts` asks for it. A test that follows the imports of `main.ts` would keep it. This is a suggestion and no gap: the plan promised no test.

- **T-12-37 to T-12-40, added by the orchestrator, who led these conversations.** "Accept it as it is (Recommended)", "60 and 144 Hz", "No stutter", "Both from game 3 (Recommended)" and "No second look needed (Recommended)" are options that the user picked in question dialogs of the session, and "defaults approved, look ok" is typed by the user. Port 5180 served `index-bYGZHbbt.js`, the name that the plain build of the same code has in `12-REVIEW-LEDGER.md`. The server of the session ran in the orchestrator's own session, was stopped there as its own task, and its folder was deleted after a look for links. What the rate page showed stays unknown.

**Unregistered flags:** none. No SUMMARY has a "Threat Flags" section.

### What I ran, and what I did not check

- **28 test files in five groups, 2,546 tests, all passed:** 456 (rules, switch, recorder), 174 (all five recording sets, scenarios, game to record), 712 (state table, watchdog, probe), 556 (lamps, particles, renderer, sounds), 648 (HUD, sound pipeline, presentation, players). Then `hud.test.ts` and `game-session.test.ts` on `959cb19`, 495 tests, passed.
- **19 breaks of one rule each in a copy outside the repo.** Every one made tests fail for its reason. Unbroken, the copy passed 604 tests of four of these files.
- **Two more breaks were not noticed by the tests I had picked.** One is the gate of T-12-14, which `game-session.test.ts` holds. The other let a target pay between the catch and the start; no ball is in play then, so it changes nothing.
- **A mistake of mine:** two batches of breaks ran at the same time in the same copy for some minutes, against the rule of one Vitest at a time. I threw both results away and ran all of them again one by one. The repo was not touched.
- **The record checks of plans 12-04, 12-12 and 12-15 to 12-19 again,** as far as they can still be run. In 12-12 the search for the commit "First Light is on" finds a later document now; the commit itself, `64635a9`, has both files. Those of 12-13 (no file of the new set yet), 12-15 (an old form of `12-REVIEW.md`), 12-16 (no disposition yet), the one that wants no change in `src/table` (12-19 changed a comment there) and 12-18 (running servers) belong to their own moment.
- **Two production builds in the copy,** for T-12-39 and T-12-41. The copy is deleted, its link to `node_modules` was removed first and alone, and I stopped no process.

Not checked:

- **Not run:** the whole suite, the soak gates, `npm run check`, types, lint, size checks, the recorder, `measure-players.mjs`, the seed search, `hud-widths.mjs`, `shots.mjs` and any frame measurement. For these I rely on records and on the saved output.
- **Not seen or heard:** no browser, no sound, no screen reader, no picture opened.
- **No scan for new threats,** as asked. I did not judge the findings of round 2 or of the UI audit.
- **Weaker evidence than the plan promised, closed all the same:** T-12-20 (time under load only), T-12-22 (no word of the user on most new sounds), T-12-31 (a list does not prove reading), T-12-37 and T-12-38 (author of the copied answers not established, rate page not on record), T-12-39 (comparison of port 5180 not on record), T-12-40 (how the servers ended not on record).

**threats_open:** 0

## Security Audit 2027-01-01

| Metric | Count |
|---|---|
| Threats found | 44 |
| Closed | 44 |
| Open | 0 |
