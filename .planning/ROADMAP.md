# Roadmap: Flippers — Browser Pinball

## Milestones

- ✅ **v1.0 MVP** — Phases 1-6, 06.1-06.4.1.1 (shipped 2026-11-25) — [archive](milestones/v1.0-ROADMAP.md)
- 🚧 **v1.1 Rescale & Progression** — Phases 7-12 (in progress)

## Phases

<details>
<summary>✅ v1.0 MVP (Phases 1-6, 06.1-06.4.1.1) — SHIPPED 2026-11-25</summary>

- [x] Phase 1: Physics Core Spike (7/7 plans) — completed 2026-07-15
- [x] Phase 2: Flippers & Feel (6/6 plans) — completed 2026-07-16
- [x] Phase 3: Table, Plunger & Event Bus (6/6 plans) — completed 2026-11-20
- [x] Phase 4: Reactive Elements & Game Rules (15/15 plans) — completed 2026-11-21
- [x] Phase 5: Rendering & Audio (8/8 plans) — completed 2026-11-22
- [x] Phase 6: Juice & Polish (14/14 plans) — completed 2026-11-23
- [x] Phase 06.1: Bat/sling pinch (WR-03) + review hygiene (5/5 plans, INSERTED) — completed 2026-11-23
- [x] Phase 06.2: Ball-search soft-lock + 06.1 review triage (6/6 plans, INSERTED) — completed 2026-11-23
- [x] Phase 06.3: Slingshot deflection on flipper-root shots (3/3 plans, INSERTED) — completed 2026-11-24
- [x] Phase 06.4: Narrow-viewport HUD, sling face rim, D-13 wording (4/4 plans, INSERTED) — completed 2026-11-24
- [x] Phase 06.4.1: Bar-mode control hints, HUD status min-width, favicon (3/3 plans, INSERTED) — completed 2026-11-24
- [x] Phase 06.4.1.1: Ready-only bar hint, 11px type, 06.4.1 re-verify (7/7 plans, INSERTED) — completed 2026-11-25

</details>

### 🚧 v1.1 Rescale & Progression (In Progress)

**Milestone Goal:** Fix the bat-to-ball proportions so shots from the whole bat are usable, then build an original mission, rank and multiball game on the refitted table.

The order follows what depends on what. Every shot, target and mission sits on the table geometry, so the ball shrinks and the table is refitted first. Refactoring comes before that in its own phase, where replays at today's ball size can prove it changed nothing. Targets follow, then the missions that use them, then multiball, which needs the saucer, the missions and the drop bank. The finale is last and nothing depends on it, so v1.1 can ship without it.

- [x] **Phase 7: Updates & Groundwork** - Vite and Planck updated, and the code made ready for a new ball size, with play unchanged (completed 2026-12-23)
- [x] **Phase 8: Smaller Ball & Table Refit** - A smaller ball on a table refitted around it, with the feel approved by hand (completed 2026-12-24)
- [x] **Phase 9: New Targets** - Drop-target bank, spinner, orbit shots, capture saucer and combo shots (completed 2026-12-25)
- [x] **Phase 10: Missions & Ranks** - Four missions started at the saucer, five ranks and a rank-driven bonus (completed 2026-12-26)
- [x] **Phase 11: Lock, Multiball & Jackpot** - One lock starts 2-ball multiball with a ball save and a relighting jackpot (completed 2026-12-28)
- [x] **Phase 12: First Light Finale** - A two-ball finale for players who reach the top rank (first to cut) (completed 2027-01-01)

**Phase-close rule (all v1.1 phases).** v1.0 needed six inserted phases, mostly for geometry fixed one spot at a time, HUD layout, and review rows left open. So a phase closes only when:

- Every review finding it raised, info-level included, is fixed, rejected with a written reason, or handed to a named later v1.1 phase. "Deferred" with no owner does not count.
- Review rounds are capped at a number set when the phase is planned.
- Any phase that adds or moves geometry re-runs the whole-table gap table and trap sweep, not a check of the changed spot.
- Open v1.0 review rows come in only where the phase touches the same code. They are listed per phase below.

## Phase Details

### Phase 7: Updates & Groundwork
**Goal**: The game runs on current packages and its code no longer assumes a 0.2 m ball, while the table plays exactly as it did in v1.0.
**Depends on**: Nothing
**Requirements**: MAINT-01, MAINT-02
**Success Criteria** (what must be TRUE):
  1. The game builds and runs on Vite 8.4.5 with `npm audit fix` applied, `npm audit` reports no critical or high advisory, and all tests and soak gates pass.
  2. The game runs on Planck.js 1.5.1, updated in its own commit, with all tests, soak gates and replays passing.
  3. The table plays exactly as before the refactor: at 0.2 m, every replay is bit-identical to the one recorded just before the change, at 60, 120 and 144 Hz.
  4. One build setting starts a playable game at 0.12, 0.10 or 0.09 m, and a build without it still uses 0.2 m.
  5. Test and soak tolerances follow the ball radius, every gate reports how much it actually checked (flips, contacts, kicks), and no review finding is left open without an owner (phase-close rule).

**Research**: Not needed. These are internal refactors with replay proof.
**Planning notes**:
  - Vite 8.4.5 has not been tried in this repo; research only looked at 8.1.7. Planck 1.5.1 passed the tests and soak gates in a scratch copy.
  - The refactor stores launch, nudge, ball-search and sling-threshold impulses as speeds, derives the plunger rest position from the radius, gives each physics world its own radius (the proof box stays at 0.2 m), and makes tests import the radius instead of repeating 0.2. Criteria 3 to 5 prepare BALL-01, BALL-03 and BALL-05.
  - Nothing here may change play on purpose. A change that alters a replay belongs in the next phase.

**Plans**: 8/8 plans complete (8 waves)

Plans:
**Wave 1**
- [x] 07-01-PLAN.md — Record v1.0 play as exact doubles, compare it in every test run, and add `npm run check` [wave 1]

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 07-02-PLAN.md — Vite 8.4.5, `npm audit fix` and Planck 1.5.1, one commit each [wave 2]

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 07-03-PLAN.md — Hits stored as speeds; the plunger rest height follows the ball radius [wave 3]

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 07-04-PLAN.md — Each physics world has its own ball radius; the proof box stays at 0.2 m [wave 4]

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 07-05-PLAN.md — Tests and soak tolerances follow the ball radius [wave 5]

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 07-06-PLAN.md — Every gate and probe reports what it checked and fails at zero [wave 6]

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 07-07-PLAN.md — The build setting `VITE_BALL_RADIUS_M` [wave 7]

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 07-08-PLAN.md — Size check at 0.12, 0.10 and 0.09 m: headless, then one browser game each [wave 8]

**Cross-cutting constraints:** <!-- gsd:generated -->
- At 0.2 m every one of the nine v1.0 recordings still matches bit for bit, at 60, 120 and 144 Hz

**UI hint**: no

### Phase 8: Smaller Ball & Table Refit
**Goal**: Players can use the whole bat: a smaller ball on a table refitted around it, still heavy rather than floaty, with room kept for every new target.
**Depends on**: Phase 7
**Requirements**: BALL-01, BALL-02, BALL-03, BALL-04, BALL-05, BALL-06
**Success Criteria** (what must be TRUE):
  1. The user has played builds at 0.12, 0.10 and 0.09 m, picked the shipped size with the refitted slings in place, and can follow the ball easily against the dark playfield.
  2. At least half of the flips from the root of the bat clear the slingshot in the 06.3 probe, and mid-bat-to-tip flips keep zero own-sling failures. A measured shortfall goes to the user as a decision (see below).
  3. After the last geometry change, the user approves flipper feel and how often the ball drains, by hand at 60 and 144 Hz. Plunger, nudge, bumper, slingshot and kickback speeds match v1.0 unless the user retuned one.
  4. The table is sound as a whole: a generated gap table shows no gap a ball can wedge in, idle-flipper drops still in play after 40 s are at most 6 of 150, soak gates pass, and every deliberately failing control still fails at the new size.
  5. The refitted table has reserved, ball-tested space for the drop bank, saucer, right-orbit spinner and both orbit sensors, so the next phase adds them without moving walls. No review finding is left open without an owner (phase-close rule).

**Decision point (BALL-02)**: The 50% target has not been shown to be reachable. On the v1.0 layout the candidate sizes clear 17 to 32%, and 63 to 78% with no slings at all. Set the number of refit rounds when planning. If the best refit still falls short, stop and give the user the measured share, the no-sling ceiling for that layout and the options. Do not lower the target quietly, and do not keep refitting without limit.
**Research**: Needed when planned: sling and hinge refit geometry, and drain rate. No research file explored either.
**Planning notes**:
  - Ball size, slings, hinges and hinge pockets, lanes, drain gap and chute width are one change, tuned together. A first round on the old layout may narrow the range, but the size is not picked there.
  - The drain gap is 0.585 m at rest: 1.5 ball widths today, and 2.4 to 3.3 at the candidate sizes. Left alone, the center drain gets much harsher.
  - The chute must be narrow enough that two balls can only stack, never sit side by side; multiball needs this later. Bumpers keep their 0.22 m radius instead of shrinking with the ball. Today they still shrink (`BUMPER_RADIUS_M` in `spec.ts` is 1.1 times the ball), so fix this before comparing sizes by eye.
  - The hidden world step inside `addBall` is removed here as its own commit, before the size changes. Look into the `sling-pinch` failure it causes first; the fallback is to skip the step only while another ball is live.
  - Re-prove each deliberately failing control at the new size before trusting its passing partner, and sort failing tests one by one (recalibrate, real regression, obsolete). Never bulk-update expected values.
  - Keep the `v1.0` tag playable for side-by-side comparison. It points at `be2a2e4`, the shipped commit, since 2026-12-23; before that it pointed at a commit without a table. New v1.0 replays are recorded on `ec3f8e2`, which has the recorder.
  - v1.0 review rows in reach: 06.3 IN-02 to IN-07 (sling geometry, comments and fixtures).
  - Resting spots found while planning Phase 7, with idle bats on the old layout: beside the left hinge at (0.695, 5.317) for 0.10 m, and beside the right hinge near (2.20, 5.30) for 0.12 m, (2.20, 5.32) for 0.10 m and (2.21, 5.33) for 0.09 m. The refit has to clear them.
  - Handed over from Phase 7 (details in its 07-REVIEW.md and deferred-items.md). Do the first three before the size changes, so the flipper gates can be trusted at the new size:
    - Give sub-stepping a control in which the bat is already sweeping when the ball arrives (07 WR-01). Today nothing shows that it protects the ball from a rotating bat: with CCD on, the FLIP-04 gate passes without it.
    - Drive and aim at both bats in the soaks (07 WR-03), have the bat in full sweep at the first hit, and fix the driver that leaves the bat at rest in 50 of 210 FLIP-04 gate cases (07 IN-13, two causes). Then raise that gate's `sweptCases` floor from 70% to 90%.
    - Add the side-of-bat check to the FLIP-04 gate and take its speed from what play can reach. The gate misses a ball that sinks through a bat over several steps. At 0.2 m the first ones appear at 16 to 20 m/s; none up to 16 m/s.
    - Check the ball radius in `addBall`, and size its sub-steps from the smallest live ball (07 IN-02).
    - Changes to launches or bat driving in `soak.ts` must be opt-in: the `soak-cases` recording runs through it.
  - Caps set when planning (2026-12-23): 2 refit rounds and 2 review rounds. Only the user can raise one. Both review rounds come before session 2 and use their own ledger, `08-REVIEW-LEDGER.md`. The automatic review after the last plan covers what is left; the session that runs `/gsd-execute-phase 8` owns its findings.

**Plans**: 18/18 plans complete in 14 waves

Plans:
**Wave 1**
- [x] 08-01-PLAN.md — Soak gates drive a bat that keeps sweeping, on both sides of the table [wave 1]
- [x] 08-02-PLAN.md — The ball gets a rim and an outline that show everywhere on the table [wave 1]
- [x] 08-03-PLAN.md — Open v1.0 review rows about slings (06.3 IN-03, IN-04, IN-06, IN-07) [wave 1]

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 08-04-PLAN.md — Bat gates see a ball that goes through a moving bat; a control shows that sub-stepping prevents it [wave 2]
- [x] 08-05-PLAN.md — Gap table and resting-spot search over the whole table, proven on the v1.0 hinge pocket [wave 2]

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 08-06-PLAN.md — Hidden world step in `addBall` removed in its own commit, after the test it would break [wave 3]

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 08-07-PLAN.md — Root-shot measurement frozen with its v1.0 result; BALL-03 speeds under test [wave 4]
- [x] 08-08-PLAN.md — Trap sweep and drain bot, with v1.0 baselines written down [wave 4]

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 08-09-PLAN.md — Refit round 1 of 2, at 0.12, 0.10 and 0.09 m, with space reserved for Phase 9 [wave 5]

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 08-10-PLAN.md — Failing tests sorted one by one; a green suite at each size [wave 6]

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 08-11-PLAN.md — Session 1: the user plays v1.0 and the three refitted tables and picks the size [wave 7]

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 08-12-PLAN.md — Refit round 2 of 2 and session 1b, only as far as session 1 asks for it [wave 8]

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 08-13-PLAN.md — The approved size ships; the v1.0 replay comparison is retired, or kept if the user says so [wave 9]

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 08-14-PLAN.md — The v1.0 table and the hidden step leave the game's code [wave 10]

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 08-15-PLAN.md — Probes, replay scenarios and the recorder follow the shipped table [wave 11]

**Wave 12** *(blocked on Wave 11 completion)*
- [x] 08-16-PLAN.md — Review round 1 of 2 [wave 12]

**Wave 13** *(blocked on Wave 12 completion)*
- [x] 08-17-PLAN.md — Review round 2 of 2, and the final numbers [wave 13]

**Wave 14** *(blocked on Wave 13 completion)*
- [x] 08-18-PLAN.md — Session 2: approval at 60 and 144 Hz, then the v1.1 replay set [wave 14]

**UI hint**: no

### Phase 9: New Targets
**Goal**: Players have new things to aim at: a drop-target bank, a spinner, orbit shots, a saucer that holds the ball, and combos that reward linking them.
**Depends on**: Phase 8
**Requirements**: TARG-01, TARG-02, SCOOP-01, SPIN-01, SPIN-02, ORB-01, COMBO-01, COMBO-02
**Success Criteria** (what must be TRUE):
  1. Player can knock down each of three drop targets, earns a sweep bonus for dropping two or more with one shot, and gets a larger award for clearing the bank. The bank then resets, and resets for each new ball but not on a ball-save re-serve, and never rises into a ball.
  2. Player can spin the right-orbit spinner, with each turn scoring and ticking and faster shots spinning it longer without slowing the ball. Rolling through an inlane lights it for higher points for a short time, and completing an orbit on either side scores.
  3. Player can launch past the spinner and orbit sensors at any power without ending or awarding the skill shot.
  4. Player can shoot the ball into the saucer, which holds it, warns with light and sound, then ejects it toward a flipper. Across seeded ejects none goes straight down the drain, and a tilt with a ball held never hangs the game.
  5. With every target in place, the gap table, trap sweep and soak gates pass with targets both up and down, the user confirms the approved feel still holds, and no review finding is left open without an owner (phase-close rule).

**Research**: Needed when planned: saucer capture speed, rim and eject line. Research produced no usable numbers, so prototype it.
**Planning notes**:
  - Build in order of rising physics risk: spinner and orbit sensors, drop bank, combos, ball ledger, saucer.
  - The one-ball ledger in `GameSession` (each ball is on the plunger, in play or held) lands as a refactor with one ball, proven by bit-identical replays, before the saucer uses it.
  - Switch drop targets with the collision filter, not `setSensor()`, which leaves a sleeping ball hanging in mid-air.
  - Give sounds a priority in the 16-voice pool before adding new ones, so later fanfares are not cut off by bumpers.
  - v1.0 review rows in reach: 06.2 WR-01 (a search give-up plays the drain cue in the wrong place), WR-03 and IN-02.
  - Two review findings that Phase 8 had handed over here are fixed in Phase 8 after all, on the user's decision (`08-REVIEW-LEDGER.md`). Nothing is left to decide, but the new targets build on the result:
    - The ball save's center post is a wide bar below the bats that kicks the ball up through the gap between them (R1-WR-04). 77% of the early drains come back above the bats; on v1.0 it was 84%.
    - A sling scores and kicks only for a ball in front of its kick face (R1-WR-05).
  - Handed over from Phase 7 (07 IN-10): before changing the wiring in `main.ts`, move the input-free composition into one shared harness function. `ball-size.test.ts`, `replay-scenarios.ts` and `scripted-game.ts` each hold a copy.
  - Handed over from Phase 8 (`08-REVIEW-LEDGER.md`):
    - The place kept free for the saucer, (1.45, 4.35), is a default the user did not comment on. Decide the final place after testing capture and eject.
    - Cross shots may meet the other sling at most 30 times and be knocked down at most twice (17 and 0 today). Look at this cap again if the drop bank changes it.
    - Two tests hold on to the table the user approved. Decide when planning how to explain a difference that one of them finds; never write over the nine recordings or `approved-table.jsonl`.
      - `replay-v11.test.ts` compares nine replays bit for bit. It fails when the path of a recorded ball changes. A new target in a place that no recorded ball reaches leaves it green, so a pass does not show that play is unchanged everywhere.
      - `approved-table.test.ts` compares every element of the approved table and every value in `src/game/tuning.ts`. New ones may be added. One that is moved, changed or missing fails and is named. It does not see the order of the elements, wall materials or `src/physics/constants.ts`.
  - Look findings of `08-UI-REVIEW.md`, handed over from Phase 8. None was fixed there, because the user had approved the look. Settle them together with the look of the new targets and lights:
    - UI-01: the ball save's kick fills the bar with the bats' color (`POST_BODY` equals `FLIPPER_BODY`), so it looks like a third bat. New in Phase 8: the fill is older, the bat-like shape is not.
    - UI-02: the unlit bar (`SAVE_UNLIT`) is barely visible on the playfield. Older than Phase 8 (the color); the larger shape shows it more.
    - UI-03: the lit bar's glow reaches the tips of the bats. Look at the glow's radius, not at the bar's place. New in Phase 8.
    - UI-04: the highlight on the lit bar looks like a white streak along half its top edge. New in Phase 8 (older code, new shape).
    - UI-05: the white stars compete with the smaller ball, most of all in small windows. Older than Phase 8 (the stars); the smaller ball made it worse.

**Plans**: 25/25 plans complete in 25 waves

They run one after the other: each is checked on the whole tree, so a half-finished file of a second plan would turn the check of the first one red.

Plans:
**Wave 1**
- [x] 09-01-PLAN.md — One shared composition for the game and all harnesses (07 IN-10) [wave 1]

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 09-02-PLAN.md — Sounds get a rank in the voice pool, so bumpers cannot cut off a fanfare [wave 2]

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 09-03-PLAN.md — Look findings UI-01 to UI-05, and a tool that takes before and after pictures [wave 3]

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 09-04-PLAN.md — The approved table gets a list of its own; the replays run on it and on the shipped table [wave 4]

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 09-05-PLAN.md — Spinner from the table to the score, unseen by the skill shot [wave 5]

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 09-06-PLAN.md — Inlanes light the spinner; orbit shots pay on both sides [wave 6]

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 09-07-PLAN.md — Spinner and orbits proven with aimed shots, 82 launches and the drain bot [wave 7]

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 09-08-PLAN.md — Look, tick and lamp of the spinner [wave 8]

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 09-09-PLAN.md — Rules of the drop bank: hit, clear, reset and sweep [wave 9]

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 09-10-PLAN.md — Look, sound and message of the orbit shots [wave 10]

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 09-11-PLAN.md — The bank and its guide wall on the shipped table, with a permanent plunge test [wave 11]

**Wave 12** *(blocked on Wave 11 completion)*
- [x] 09-12-PLAN.md — The one-ball ledger, and 06.2 WR-01, WR-03 and IN-02 [wave 12]

**Wave 13** *(blocked on Wave 12 completion)*
- [x] 09-13-PLAN.md — All whole-table checks and soaks with the targets up, down and switching [wave 13]

**Wave 14** *(blocked on Wave 13 completion)*
- [x] 09-14-PLAN.md — A target is seen, heard and felt, and slides into the wall [wave 14]

**Wave 15** *(blocked on Wave 14 completion)*
- [x] 09-15-PLAN.md — Sounds and messages for clear, sweep and reset; a cue for a lost ball [wave 15]

**Wave 16** *(blocked on Wave 15 completion)*
- [x] 09-16-PLAN.md — The saucer catches, holds, ejects and pays [wave 16]

**Wave 17** *(blocked on Wave 16 completion)*
- [x] 09-17-PLAN.md — What the game does while a ball is held; no event can hang it [wave 17]

**Wave 18** *(blocked on Wave 17 completion)*
- [x] 09-18-PLAN.md — What the saucer catches, where it ejects, and what it does to the length of a ball [wave 18]

**Wave 19** *(blocked on Wave 18 completion)*
- [x] 09-19-PLAN.md — Look, sounds and lamp of the saucer [wave 19]

**Wave 20** *(blocked on Wave 19 completion)*
- [x] 09-20-PLAN.md — All new parts in one picture: reduced motion, missing parts, frame cost [wave 20]

**Wave 21** *(blocked on Wave 20 completion)*
- [x] 09-21-PLAN.md — Play session 1: place of the saucer, full plunge and guide wall (the user decides) [wave 21]

**Wave 22** *(blocked on Wave 21 completion)*
- [x] 09-22-PLAN.md — What session 1 decided; a whole game with every new part; the recorder gets named sets [wave 22]

**Wave 23** *(blocked on Wave 22 completion)*
- [x] 09-23-PLAN.md — Code review of the whole phase, and all ten failing controls once more [wave 23]

**Wave 24** *(blocked on Wave 23 completion)*
- [x] 09-24-PLAN.md — Fixes for the review, every finding and handed-over row with an owner [wave 24]

**Wave 25** *(blocked on Wave 24 completion)*
- [x] 09-25-PLAN.md — Play session 2 at 60 and 144 Hz (the user approves), recordings and close [wave 25]

**UI hint**: yes

### Phase 10: Missions & Ranks
**Goal**: Players always have a goal: they start missions at the saucer, can see what to shoot, and climb a rank ladder that pays off at the end of every ball.
**Depends on**: Phase 9
**Requirements**: MISS-01, MISS-02, MISS-03, MISS-04, MISS-05, MISS-06, RANK-01, RANK-02, RANK-03, BONUS-01
**Success Criteria** (what must be TRUE):
  1. Player can start a mission by shooting the lit saucer from the first ball on, one at a time, and can complete all four: Stoke the Coils, Crank the Dynamo, Clear the Shutters and Trace the Cable. Seeded flips show every shot a mission asks for can be made.
  2. Player can see what to shoot: the needed shots blink, and the HUD shows mission name, count and time left in both side and bar layouts. Nothing clips or covers the playfield at 320, 345 or 375 px with the longest mission text and an 8-digit score.
  3. Player gets a fair try: the timer pauses while the ball is held or on the plunger, warns in the last 5 s and allows a short grace. Failing costs only the attempt, a ball save keeps the mission running, and completing it pays points, sound and a lamp sweep together with any rank-up.
  4. Player climbs from Stowaway to Dawnwarden, always sees the current rank, and gets an end-of-ball bonus multiplied from 1x to 5x by it. Rank survives a drain and resets with a new game. The best rank is still there after a page reload, and blocked storage never breaks play.
  5. Every mission returns to idle after completion, time-out, drain, tilt and game over, a second game starts clean, and no review finding is left open without an owner (phase-close rule).

**Research**: Not needed. It needs a design discussion and a UI contract (`/gsd-ui-phase 10`) first.
**Planning notes**:
  - RANK-01's fifth promotion, for the first jackpot of a game, cannot happen until jackpots exist. Here the ladder is proven with the four missions, which already reach all five ranks, and the jackpot promotion is tested as an input. The next phase connects it and RANK-01 is checked again there.
  - Write the saucer priority as one function now: lock before mission, with the lock never lit yet. The finale adds its own entry later, so cutting it changes nothing here.
  - Once mission points are set, the user decides whether the new score scale needs a fresh high-score key.
  - v1.0 review rows in reach: 06.4 WR-01 and IN-01 (bar row 2 below about 345 px), and the bar-hint check at 320 and 345 px from the 06.4.1.1 UI review.
  - Look findings of `08-UI-REVIEW.md`, handed over from Phase 8. None was fixed there, because the user had approved the look:
    - UI-06: short landscape windows leave a very small table: at 812 x 375 the canvas is 136 x 256 px and the ball about 7 px across. Older than Phase 8 (the layout is from 06.4); the smaller ball makes it matter more.
    - UI-07: the developer readout (FPS, PHYS, KE) shows on the production page in side-panel layouts. Older than Phase 8.

**Plans**: 14/14 plans complete in 14 waves

They run one after the other: each is checked on the whole tree, so a half-finished file of a second plan would turn the check of the first one red. The user plays twice: in 10-08, as soon as missions, HUD, ranks, lamps and sounds work, and in 10-14 at the end. Code review has at most two rounds: 10-13, and the automatic one after 10-14.

Plans:
**Wave 1**
- [x] 10-01-PLAN.md — The switch for the mission rules, off in every recorded scenario; held ball, clock and new game as questions to the session [wave 1]

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 10-02-PLAN.md — One mission from the cup to score, rank and HUD, then all four with their queue; best rank in the browser [wave 2]

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 10-03-PLAN.md — 40 seconds, grace, the longer hold, and every mission to every ending [wave 3]

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 10-04-PLAN.md — The bonus counts targets, spins and orbits and is multiplied by the rank [wave 4]

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 10-05-PLAN.md — Rank line, mission line and status line in side panel and bar [wave 5]

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 10-06-PLAN.md — Six goal lamps and the sweep after a completion [wave 6]

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 10-07-PLAN.md — Five sounds, one headline at a time [wave 7]

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 10-08-PLAN.md — Play session 1: is the goal clear, do counts and time fit (the user decides) [wave 8]

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 10-09-PLAN.md — What session 1 decided; seeded flips for every shot; four scripted players [wave 9]

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 10-10-PLAN.md — A whole game with missions at three render rates, and an open recording set for it [wave 10]

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 10-11-PLAN.md — Column layout, choice by width and height, 06.4 IN-01 and WR-01, UI-06, UI-07, the page measured [wave 11]

**Wave 12** *(blocked on Wave 11 completion)*
- [x] 10-12-PLAN.md — UI-08 and UI-09, pictures before and after, frame cost [wave 12]

**Wave 13** *(blocked on Wave 12 completion)*
- [x] 10-13-PLAN.md — Code review round 1, all controls once more, every finding with an end [wave 13]

**Wave 14** *(blocked on Wave 13 completion)*
- [x] 10-14-PLAN.md — Play session 2 at 60 and 144 Hz (the user approves), recording and close [wave 14]

**UI hint**: yes

### Phase 11: Lock, Multiball & Jackpot
**Goal**: Players can earn and enjoy "Double Dawn", a two-ball multiball with jackpots, and nothing they do with two balls can hang or break the game.
**Depends on**: Phase 10
**Requirements**: LOCK-01, MBALL-01, MBALL-02, MBALL-03, MBALL-04, MBALL-05, JACK-01
**Success Criteria** (what must be TRUE):
  1. Player can light the lock with fallen drop targets (two of them, counted over the game, for the first lock of a game; two cleared banks for each later one), keep it lit into the next ball, lock a ball in the saucer and launch a second. The saucer releases the first once the second leaves the chute.
  2. For about 10 s from the start, drained balls come back and relaunch by themselves. After that, draining one of two balls costs nothing, and the turn ends only when the last ball drains.
  3. Player can score a jackpot at the saucer as soon as multiball starts, relight it with an orbit shot and earn more for each one. The first jackpot of a game earns a promotion.
  4. A running mission continues with its timer frozen and none can start. Tilt, drain, game over and restart with a held or second ball always lead to a playable state, proven for every combination by a state-by-event test table and a watchdog.
  5. Two balls collide believably and never escape, at a stable 60 fps measured in the browser at the busiest moment. A replay that provably contains a lock, a ball-to-ball hit and a jackpot is bit-identical at 60, 120 and 144 Hz, and no review finding is left open without an owner (phase-close rule).

**Research**: Needed when planned: save, lock and tilt rules. This is mostly design policy, to settle with the user.
**Planning notes**:
  - The first wave is groundwork with no visible change: a drain list instead of one slot, kicks and cooldowns kept per ball, drawing matched by ball id, a separate path for feeding an extra ball, and a two-ball soak. Single-ball replays must stay bit-identical before any multiball rule lands.
  - That groundwork is not its own phase because no requirement belongs to it alone.
  - Two balls that touch each other or the same bat change each other's path (08-06). A test that compares one ball's path with and without a second one has to keep them apart.
  - Handed over from Phase 8: a second ball needs a reset of the ball save, and the chute stacks two balls, one above the other.
  - Never feed the plunger while a ball is in the chute. The multiball save is armed once per multiball, never by a returned ball.
  - Check that neither doing nothing nor repeating one shot outscores simple aimed play, and that a jackpot sound is never cut off by bumpers.
  - Handed over from Phase 10: every row "Phase 11" in `10-REVIEW-LEDGER.md`, "Handed on to later phases". Before the first new element, both recording sets get an element list of their own. The user still has to say where the tilt `WARNING` stands in the status line.

**Plans**: 22/22 plans complete in 19 waves

The first four waves are groundwork that nobody can see. Most plans run one after the other, because each ends with a full check that uses the whole computer. Where two share a wave, they touch no common file and the next plan starts with the full check. The user plays twice: in 11-16, as soon as lock, multiball and jackpot work with lamps, texts and sounds, and in 11-21 at the end. Code review has at most two rounds: 11-20 with its fixes in 11-22, and the automatic one after 11-21. 11-22 has the highest number, because it was split off from 11-20 later, but it runs before 11-21, the last plan.

Plans:
**Wave 1**
- [x] 11-01-PLAN.md — The two younger recording sets get a table of their own, the switch for this phase, balls drawn by their id [wave 1]
- [x] 11-02-PLAN.md — A held ball is solid while a second one is on the table [wave 1]

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 11-03-PLAN.md — Every switch names its ball; kicks, cooldowns and orbit shots per ball [wave 2]

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 11-04-PLAN.md — Launch, spinner turns and sweep per ball, with the open spinner row of Phase 9 [wave 3]
- [x] 11-05-PLAN.md — The queue for extra balls, a ball that starts by itself, ball search per ball [wave 3]

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 11-06-PLAN.md — A soak with two balls, and the groundwork closed with a full check [wave 4]

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 11-07-PLAN.md — Two targets light the lock, a catch locks the ball, a second one starts Double Dawn [wave 5]
- [x] 11-08-PLAN.md — Frame time saved first, then the shapes of the new lamps [wave 5]

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 11-09-PLAN.md — The save of 10 + 2 seconds, relaunch by itself, and one lost ball that costs nothing [wave 6]

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 11-10-PLAN.md — Jackpot, last chance, promotion, and missions that wait [wave 7]

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 11-11-PLAN.md — Tilt with two balls, every state against every event, and a watchdog [wave 8]

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 11-12-PLAN.md — The scripted players with 400 games each, and the rules switched on [wave 9]

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 11-13-PLAN.md — Texts, order of the status line, frozen time [wave 10]

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 11-14-PLAN.md — The lamps at work, two sunrises, the light of a jackpot [wave 11]

**Wave 12** *(blocked on Wave 11 completion)*
- [x] 11-15-PLAN.md — Eight sounds, and a jackpot that nothing cuts off [wave 12]

**Wave 13** *(blocked on Wave 12 completion)*
- [x] 11-16-PLAN.md — Play session 1: feel, frequency and values (the user decides) [wave 13]

**Wave 14** *(blocked on Wave 13 completion)*
- [x] 11-17-PLAN.md — What session 1 decided, measured again [wave 14]

**Wave 15** *(blocked on Wave 14 completion)*
- [x] 11-18-PLAN.md — A whole game with lock, two balls that meet and jackpots at three frame rates, and an open set for it [wave 15]

**Wave 16** *(blocked on Wave 15 completion)*
- [x] 11-19-PLAN.md — Pictures at three sizes and with color blindness, frame cost (the user decides if the limit is missed) [wave 16]

**Wave 17** *(blocked on Wave 16 completion)*
- [x] 11-20-PLAN.md — Code review round 1: every changed file read, all controls once more [wave 17]

**Wave 18** *(blocked on Wave 17 completion)*
- [x] 11-22-PLAN.md — An end for every finding of round 1 and every row that earlier phases handed over [wave 18]

**Wave 19** *(blocked on Wave 18 completion)*
- [x] 11-21-PLAN.md — Play session 2 at 60 and 144 Hz (the user approves), recording and close [wave 19]

**Cross-cutting constraints:** <!-- gsd:generated -->
- Games with one ball are equal bit for bit in all three closed sets

**UI hint**: yes

### Phase 12: First Light Finale
**Goal**: Players who reach the top rank get a finale worth playing for: two balls, a full ball save and a jackpot on every main shot.
**Depends on**: Phase 10, Phase 11
**Requirements**: FINAL-01
**Success Criteria** (what must be TRUE):
  1. A player at Dawnwarden can start First Light at the saucer and play about 45 s with two balls and a full ball save, where every main shot scores a jackpot.
  2. When the finale ends, missions reset with higher values and play carries on.
  3. Tilt, drain, game over and restart during the finale never hang the game, a game that never reaches it replays bit-identically to one from before this phase, and no review finding is left open without an owner (phase-close rule).

**Research**: Not needed. It reuses multiball, jackpots and lamps.
**Planning notes**:
  - First to cut. It has its own phase so that dropping it means removing this phase and moving FINAL-01 to Future Requirements, with no change to any other phase.
  - Handed over from Phase 11: every row "Phase 12" in `11-REVIEW-LEDGER.md`, "Handed on to later phases". If this phase is dropped, the rows that do not belong to the finale need another owner: two lamps, three looks and the frame time.

**Plans**: 19/19 plans complete in 13 waves

Wave 1 holds the inherited fixes and stands without the finale: if the phase is cut after it, the game is complete. Where several plans share a wave, they touch no common file, and the next wave with a single plan starts with the full check on the joined tree. The new rules stay switched off until 12-12 has measured the scripted players. The user is needed at the end only: in 12-17 if the frame time is over a limit or no quiet moment comes, and in 12-18 to play and approve. Code review has at most two rounds: 12-15 with its fixes in 12-16, before the user plays, and the automatic one after 12-19.

Plans:
**Wave 1**
- [x] 12-01-PLAN.md — No lamp flashes more than three times in a second, and the lap of light ends with every tilt [wave 1]
- [x] 12-02-PLAN.md — What to shoot in Double Dawn stays readable while a mission runs [wave 1]
- [x] 12-03-PLAN.md — A bigger payoff for a jackpot, at the shot that paid it [wave 1]

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 12-04-PLAN.md — The switch for the finale, off by name in every recorded game [wave 2]

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 12-05-PLAN.md — The order at the saucer, missions that start afresh at double value, clock and numbers of First Light [wave 3]

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 12-06-PLAN.md — First Light in the rules: start, 45 seconds, jackpots, save, end, tilt [wave 4]

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 12-07-PLAN.md — Every state against every event, a watchdog from Dawnwarden, games below it unchanged [wave 5]

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 12-08-PLAN.md — Texts, ranks of the status line and mission line of First Light [wave 6]
- [x] 12-09-PLAN.md — Four stars and the light of the whole table [wave 6]
- [x] 12-10-PLAN.md — Two sounds, a pitch for each shot, ticks [wave 6]
- [x] 12-11-PLAN.md — A probe from Dawnwarden in the soak, and the script for the long measurement [wave 6]

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 12-12-PLAN.md — 1,600 games measured, new references, the finale switched on [wave 7]

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 12-13-PLAN.md — The game to record, an open set for it, the recorder tried elsewhere [wave 8]
- [x] 12-14-PLAN.md — Pictures at three sizes and with color blindness, what the light costs [wave 8]

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 12-15-PLAN.md — Code review round 1: every changed file read, all controls once more [wave 9]

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 12-16-PLAN.md — An end for every finding and every row that Phase 11 handed over [wave 10]

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 12-17-PLAN.md — Frame time on a quiet computer (the user decides if a limit is missed or no quiet moment comes) [wave 11]

**Wave 12** *(blocked on Wave 11 completion)*
- [x] 12-18-PLAN.md — Play session at 60 and 144 Hz with a build that starts at Dawnwarden (the user approves) [wave 12]

**Wave 13** *(blocked on Wave 12 completion)*
- [x] 12-19-PLAN.md — The approved game recorded once, and the phase closed [wave 13]

**UI hint**: yes

## Progress

**Execution Order:**
Phases execute in numeric order: 7 → 8 → 9 → 10 → 11 → 12

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 7. Updates & Groundwork | 8/8 | Complete    | 2026-12-23 |
| 8. Smaller Ball & Table Refit | 18/18 | Complete    | 2026-12-24 |
| 9. New Targets | 25/25 | Complete    | 2026-12-25 |
| 10. Missions & Ranks | 14/14 | Complete    | 2026-12-26 |
| 11. Lock, Multiball & Jackpot | 22/22 | Complete    | 2026-12-28 |
| 12. First Light Finale | 19/19 | Complete    | 2027-01-01 |
