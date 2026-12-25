---
phase: "10"
slug: "missions-ranks"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-26"
---

# Phase 10 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail. Register authored at plan time (`<threat_model>` blocks in 10-01 to 10-14), checked by the security auditor.

**Phase:** 10, missions-ranks. **Closed:** 39/39. **ASVS level:** 1, block on high. **Audited at:** `185c74a`

The 14 plans have 52 rows. T-10-SC stands in all of them and is one row here: 39 threats, 13 high, 18 medium, 8 low. All have the disposition mitigate. The auditor closed 38. T-10-34 waited for the second code review and was closed after it, see "Notes on single rows".

"Read" = looked at the place in this audit. "Run" = ran a command or test in this audit. "Record" = the proof is a planning record. "I" below is the auditor.

### Threat verification

| ID | Category | Component | Severity | Disposition | Status | Evidence |
|---|---|---|---|---|---|---|
| T-10-01 | Tampering | a scenario that loses the switch, or a recording written over | high | mitigate | closed | Run: `replay-scenarios.test.ts:131,162` asks all ten recorded scenarios for the option itself; both older sets replay bit for bit (32 and 17 replays). `git log --full-history -m --diff-filter=MDRT` on the recordings is empty |
| T-10-02 | Denial of Service | a clock that stands still or runs in a state nobody tried | medium | mitigate | closed | Read: one answer from the ledger, `game-session.ts:1157-1174`, used by the clock (`compose-game.ts:352`) and the spinner's light (`table-targets.ts:531`). Run: `game-session.test.ts:2264-2385` tries each place of the ball |
| T-10-03 | Tampering | the stored best rank | medium | mitigate | closed | Read: `^[1-5]$` is tested before the text becomes a number, `ranks.ts:38-43`, also on the second read before a write (`:77`). Run: 21 hostile values, `ranks.test.ts:120-145` |
| T-10-04 | Denial of Service | storage that throws or is full | high | mitigate | closed | Read: guards around the getter (`main.ts:556-562`), the read (`ranks.ts:58-62`) and the write (`:81-86`). Run: no storage, a throwing read and a throwing write, `ranks.test.ts:274` |
| T-10-05 | Tampering | markup from a text | low | mitigate | closed | Run: grep finds no `innerHTML` or the like in `src` or `index.html`. Read: `hud.ts` writes `textContent` only. The local page of `play-session.mjs` has three `innerHTML` writes with fixed strings and a number |
| T-10-06 | Tampering | points past the limits of `award()` | low | mitigate | closed | Read: `missions.ts:231-232` awards two constants, at most 125,000. Integer check and saturation at `game-session.ts:1200-1220` |
| T-10-07 | Denial of Service | a mission or a hold that never ends | high | mitigate | closed | Read: countdowns in whole steps, `missions.ts:152-162`, `saucer.ts:87-99`. Run: 80 rows in `missions.table.test.ts`; tilt to next serve at most 425 steps with a hold of 120 and 485 with 180, limit 1,200 (`saucer.table.test.ts:52`) |
| T-10-08 | Tampering | an ending that fires twice or a point that is paid after a tilt | medium | mitigate | closed | Read: `fail()` returns without a running mission, `missions.ts:244-252`; `award()` pays only while live. Run: shared steps and three controls, `missions.table.test.ts:554-683` |
| T-10-09 | Repudiation | a seed changed so that a test no longer sees its fault | medium | mitigate | closed | Read: two seeds changed, `lamps.test.ts:2219` (10-03-SUMMARY) and `FULL_TABLE_SEED` (10-10-SUMMARY), each with its reason. Both tests demand that their parts happen, with the mission rules on; Run: they pass |
| T-10-10 | Tampering | bonus rows that leak past the switch into a closed recording | high | mitigate | closed | Read: off by default (`bonus.ts:84`, `game-session.ts:471`), set only at `compose-game.ts:271`. Run: replays equal. Record: left on, the replay fails from row 5393 (10-04-SUMMARY, seen again in round 1) |
| T-10-11 | Denial of Service | a tally that never ends or cuts off a row | medium | mitigate | closed | Read: `bonusDurationSteps()`, `bonus.ts:202-207`; a bat press ends it, `game-session.ts:536`. Run: 35 cases and the limit of 456 steps, `bonus.test.ts:59-84` |
| T-10-12 | Tampering | a total that is credited twice or differs from the panel | medium | mitigate | closed | Read: `game-session.ts:656` credits the field that `hud.ts:821-823` shows. Run: panel, score and "once only" in a real game, `game-e2e.test.ts:831`, and `game-session.test.ts:2510` |
| T-10-13 | Tampering | a best rank from storage used as an index into the names | medium | mitigate | closed | Read: `hud.ts:328-341` returns "" where there is no name. Run: 0, -1, 6, 1.5 and NaN, `hud.test.ts:2120` |
| T-10-14 | Denial of Service | a clock read out every second by a screen reader | medium | mitigate | closed | Read: two live regions in `index.html`, status line and mute. Run: the count (`hud-layout.test.ts:425`) and the status line over a whole mission (`game-e2e.test.ts:1171`). No screen reader was run |
| T-10-15 | Denial of Service | a string or a DOM write per frame | low | mitigate | closed | Read: numbers are compared before a text is built, `hud.ts:599-637`. Run: no write in 100 further updates in each state, `hud.test.ts:2224` |
| T-10-16 | Denial of Service | flashing that harms a player | medium | mitigate | closed | Run: goal blink at 2 Hz, each lamp once per lap, no lap with reduced motion, `lamps.test.ts:2626,2704,3034`. A lamp with a blink of its own can come on three times in one second beside the lap; the test at `:2795` pins 3, the limit of WCAG 2.3.1 |
| T-10-17 | Tampering | presentation that changes the game | high | mitigate | closed | Run: presented and bare runs with a completed mission are equal at 60 and 144 Hz and with reduced motion, `presentation.determinism.test.ts:994`. Read: lamps, observer and HUD hold getters only |
| T-10-18 | Denial of Service | a flood of ticks or fanfares that fills the voice pool | medium | mitigate | closed | Read: cap 1 in all five recipes, `recipes.ts:905-997`; ticks only from 5 to 1 s, `presentation-observer.ts:419`. Run: high caps 8 of 16 (`recipes.test.ts:211`), full pool (`audio-engine.test.ts:261`), five ticks (`cue-pipeline.test.ts:713`) |
| T-10-19 | Tampering | the approved high-score sound changed by a shared helper | medium | mitigate | closed | Read: the recipe is the same as in `823fa0b`, and the helper's defaults keep the old numbers, `recipes.ts:182-199`. Run: compared value by value, `recipes.test.ts:644` |
| T-10-20 | Spoofing | an answer the user did not give | high | mitigate | closed | Read: `blocking-human` stop without `auto_select`, 10-08-PLAN.md:151; both replies quoted, the sounds "not commented". Run: the plan's check of the nine decision lines, exit 0. The user said "10 or 15" spins; the orchestrator chose 15 and told the user |
| T-10-21 | Tampering | the low counts ending up in the shipped game | high | mitigate | closed | Read: numbers change in the exported copy only, `play-session.mjs:97-106`. Run: 10-08 touches no file of `src`, and `tuning.ts` never held the low counts. Record: port 5180 had the script name of a plain build |
| T-10-22 | Information Disclosure | servers during the session | low | mitigate | closed | Read: `play-session.mjs:754` sets no host (Vite's default is this machine only), `:767` binds to localhost. Record: process 19900 stopped, folder deleted. Run: ports 5179 to 5189 are free |
| T-10-23 | Repudiation | a requirement reworded to fit the code | high | mitigate | closed | Run: the plan's comparison of line, constant and wording, exit 0: `2, "yes"`, 2, "2 drop targets". MISS-02 still says "about 20 spins" while the game asks for 15; left so on purpose (10-MEASUREMENTS.md, "After session 1") |
| T-10-24 | Denial of Service | a scripted game that never ends and hangs the soak run | medium | mitigate | closed | Read: cap of 200,000 steps, then an error with player and seed, `mission-players.ts:82,261`; decision "A" did not change it. Run: `mission-players.test.ts`, "a game that does not end within the cap ..." |
| T-10-25 | Repudiation | a limit moved until it passes | medium | mitigate | closed | Read: the plan stopped, the user chose "A"; means of 400 games and limits in `mission-scores.ts:100-139`, ratios as a test. Run: I computed the limits again, they are those of the record. The gate can miss a shift of about 15%, which the user was told |
| T-10-26 | Tampering | a closed set written over, or a set recorded before the approval | high | mitigate | closed | Read: three sets closed, `replay-record.ts:82,99,114`; trials inside the repo refused and flag `wx`, `replays.record.ts:104-150`. Run: `replay-record.test.ts:306,317`. The recording names `eeaa463`, the commit with the approval |
| T-10-27 | Repudiation | a proof game in which nothing of this phase happens | medium | mitigate | closed | Run: all 18 parts above 0 with seed 1402. The seeds 519 and 1412 fail and name what is missing, `full-table-game.test.ts` |
| T-10-28 | Denial of Service | a window size that leaves no table or an endless relayout | medium | mitigate | closed | Read: `view-transform.ts:146-240`, two layout reads in `applyView`, none in the frame. Run: grid of sizes (`view-transform.test.ts:243`), NaN and Infinity (`:325`), source guards with mutations (`apply-view.test.ts`) |
| T-10-29 | Information Disclosure | the developer readout on the public page | low | mitigate | closed | Read: `hidden` at `index.html:616`, removed only in the branch for `?debug=1`, `main.ts:287-296`. Run: "UI acceptance 24" with its mutations |
| T-10-30 | Information Disclosure | the measuring server | low | mitigate | closed | Read: `hud-widths.mjs:815` binds to 127.0.0.1; at the end Chrome is stopped by its process id, the servers closed and the folder deleted (`:628,885-894`). Run: no folder of the tool is left |
| T-10-31 | Denial of Service | a frame that no longer keeps up | medium | mitigate | closed | Run: the plan's check of the medians, exit 0: 0.17 / 0.33 and 0.34 / 0.42 ms against 0.5; the drawing code has not changed since. Record: whether a whole frame stays under 6.9 ms is not answered, see below |
| T-10-32 | Information Disclosure | the picture server | low | mitigate | closed | Read: `shots.mjs:135,228` bind to 127.0.0.1; Chrome is stopped by process id (`:144`), servers and folder go at `:297-305`. Run: no folder of the tool is left |
| T-10-33 | Repudiation | a review that names files nobody read, or a finding that vanishes | medium | mitigate | closed | Run: 88 of 88 changed files at `73409d5` are on the list, and all seven findings have a ledger row. A list does not prove the reading |
| T-10-34 | Tampering | a fix that brings a new fault in just before the approval | high | mitigate | closed | Open at the time of the audit, closed afterwards, see below. Read: round 2 (`10-REVIEW.md`, commit `3acb061`, diff base `669810f`) read all six fixes: no critical finding, no warning, three notes. Failing tests are named in the ledger. Record: the full check with sizes exit 0 on `4aaec88` and `4682943` |
| T-10-35 | Spoofing | an approval, or a refresh rate, that the user did not give | high | mitigate | closed | Read: `blocking-human` stop, 10-14-PLAN.md:143; rate meter, `play-session.mjs:346`. Run: the verdict check, exit 0. The quote equals the user's message copied in at the start of this audit; it names both rates, no measured rate is on record |
| T-10-36 | Tampering | a rule changed after the approval, or an older set written over while recording | high | mitigate | closed | Run: no difference in `src`, `scripts` or `index.html` from `4aaec88` to `eeaa463`; after that only tests, harness files that do not ship, `check.mjs` and the new set. The plan's check of the three sets: 10, 8 and 2 files, none changed or edited |
| T-10-37 | Repudiation | a finding of the automatic review that nobody owns | medium | mitigate | closed | Read: owner, three allowed ends and "no third round" in 10-REVIEW-LEDGER.md and in 10-14-SUMMARY.md. After the audit: the review ran, and its three notes are fixed in 10-REVIEW-DISPOSITION.md |
| T-10-38 | Information Disclosure | servers during the session | low | mitigate | closed | Read: as T-10-22. Record: process 32508 stopped, folder deleted (10-14-SUMMARY). Run: the ports are free and no `flippers-` folder is left in the temporary folder |
| T-10-SC | Tampering | npm installs, all 14 plans | high | mitigate | closed | Run: no commit touches `package.json` or `package-lock.json` since `823fa0b`, the last one is `f6dd378` (Phase 7). No plan lists them in `files_modified` |

### Trust boundaries

| Boundary | Data crossing |
|---|---|
| New rules to stored references | mission rules, bonus rows and holds that could reach a recorded scenario |
| Browser storage to rules | one text under `flippers.bestrank.v1`, which anyone at the keyboard can change |
| Rules to score | points, through `gate.award`, and the multiplied total, credited once per ball |
| Rules to page | names, numbers and ranks as text |
| Rule state to the next ball and the next game | mission, queue, clock, ages, rank |
| Rules to picture and sound | counters and ages, read only |
| Window size to layout | any size and pixel ratio, also nonsense values |
| User words to decisions, rules and requirement text | session answers, counts, approval, refresh rates |
| Build with low counts to shipped code | four mission counts |
| User approval to the recorded commit | one build, one recording set |
| Recorder to stored references | replay files, `approved-table.jsonl` |
| Review to fixes | findings, ledger rows |
| Local servers and tools to this computer and the network | local builds, pictures, headless Chrome |

### Notes on single rows

- **T-10-34, how it was closed.** The auditor found it open: its third part is "round 2 reads the fixes", and round 2 ran at the same time as the audit. The auditor asked for a `10-REVIEW.md` that covers `50fc776`, `00108d2`, `4d5dde0`, `27b68e2`, `6710b5c` and `4aaec88` without an open critical finding. That page now stands, and it found none. The orchestrator set the row to closed on that ground, not the auditor. The three notes of round 2 were fixed in `dd8fd31` and `2b13376`: one test and comments. Nobody reads these two in a third round (10 D-42); the built script is the same file as the approved one.
- **T-10-25, what stands today.** The ratio aiming to bumpers (1.29 for at least 1.15) was proven once, on `3d0cceb`. Every soak run then checks that the means have not moved. At the limits the ratio would be 0.96. Since `3d0cceb` no rule has changed apart from the `BestRank` fix.
- **T-10-31, what stands today.** The plan limited what the new lamps add, and that is kept. One sweep run at 88% load gave 0.61 ms. The 99th percentile could not be measured, because the computer was busy. **T-09-32 of Phase 9 stays open, medium, not blocking, owner Phase 11** (10-REVIEW-LEDGER.md:57).

**Accepted risks:** none. No threat has the disposition accept or transfer.
**Unregistered flags:** none. No SUMMARY has a "Threat Flags" section.
**Weaker evidence, closed all the same:** T-10-21 (the script name of the served build is Record only), T-10-22 and T-10-38 (how the servers were stopped), T-10-33.

### What I ran, and what I did not check

- **Run:** 27 test files in two groups, 1,656 tests, all passed, with all three recording sets among them. The gate of the idle player: 100 games, 43,507 points, 0 missions completed, as recorded. With one of its two files it exits 1, as it should.
- **Not run:** `npm run check`, the soak gates of the other three players, build, dev server, size checks, `hud-widths.mjs`, `shots.mjs`, the recorder and any frame measurement. For these I rely on the records.
- **Not seen or heard:** no browser, no sound, no screen reader, no picture opened.
- **No scan for new threats,** as asked.
- **Work beside mine:** `src/sandbox/main-boot.test.ts`, `10-UI-REVIEW.md` and a change in `10-VALIDATION.md` appeared during the audit. They are not mine, and I did not read them. I changed nothing in the repo and deleted my temporary files.

**threats_open:** 0

## Security Audit 2026-12-25

| Metric | Count |
|---|---|
| Threats found | 39 |
| Closed | 39 |
| Open | 0 |
