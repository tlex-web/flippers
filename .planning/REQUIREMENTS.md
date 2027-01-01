# Requirements: Flippers — Browser Pinball

**Defined:** 2026-12-22
**Milestone:** v1.1 Rescale & Progression
**Core Value:** The moment-to-moment pinball loop — plunger, flippers, ball physics, and bumpers — feels satisfying, weighty, and true to real pinball. If the physics and flipper feel are wrong, nothing else matters.

v1.0 requirements (28, all shipped) are archived in `milestones/v1.0-REQUIREMENTS.md`. IDs continue from there. IDs that v1.0 deferred (SCOOP-01, MISS-01, RANK-01, BONUS-01, LOCK-01, MBALL-01) are reused here with sharper wording.

Points, timers and counts marked "about" are starting values to tune by playing.

## v1.1 Requirements

### Maintenance

- [x] **MAINT-01**: The project builds on Vite 8.4.5 with `npm audit fix` applied, `npm audit` reports no critical or high advisory, and all tests and soak gates pass
- [x] **MAINT-02**: The game runs on Planck.js 1.5.1 with all tests, soak gates and replays passing, in its own commit

### Rescale

- [x] **BALL-01**: Player plays with a smaller ball whose radius the user picked by playing builds at 0.12, 0.10 and 0.09 m (v1.0: 0.20 m)
- [x] **BALL-02**: At least half of the flips from the root of the bat (d < 0.25 m) clear the slingshot in the 06.3 root-shot probe (v1.0: 10 of 139), and mid-bat-to-tip flips keep zero own-sling failures
- [x] **BALL-03**: Plunger, nudge, bumper, slingshot and kickback speeds match v1.0 at the new ball size, unless the user retunes one by hand
- [x] **BALL-04**: The user approves flipper feel ("heavy, not floaty") and how often the ball drains, by hand at 60 and 144 Hz on the refitted table
- [x] **BALL-05**: The ball never escapes and does not get stuck: soak gates pass, every deliberately failing control still fails at the new size, and idle-flipper drops still in play after 40 s are no more frequent than in v1.0 (6 of 150)
- [x] **BALL-06**: Player can follow the smaller ball easily against the dark playfield (bright rim and highlight), approved by eye

### Targets

- [x] **TARG-01**: Player can knock down each of three drop targets; a hit scores, animates and sounds, and the target stays down
- [x] **TARG-02**: Clearing the bank pays a larger award, then the bank resets; it also resets for each new ball (not on a ball-save re-serve) and never rises into a ball
- [x] **SCOOP-01**: Player can shoot the ball into a saucer that holds it, warns with light and sound, then ejects it toward a flipper; seeded ejects never go straight down the drain
- [x] **SPIN-01**: Player can spin a spinner in the right orbit; each turn scores and ticks, faster shots spin it longer, and the ball is not slowed
- [x] **SPIN-02**: Launching the ball past the spinner or an orbit sensor never ends or awards the skill shot
- [x] **ORB-01**: Player scores for completing an orbit shot on either side

### Missions

- [x] **MISS-01**: Player can start a mission by shooting the lit saucer, which is lit from the first ball; one mission runs at a time
- [x] **MISS-02**: Player can complete four original missions: Stoke the Coils (about 10 bumper hits), Crank the Dynamo (15 spins), Clear the Shutters (2 drop targets) and Trace the Cable (about 3 orbit shots)
- [x] **MISS-03**: Player can see what to shoot: the needed shots blink, and the HUD shows the mission name, progress count and time left in both side and bar layouts
- [x] **MISS-04**: Player gets a fair timer: about 40 s, paused while the ball is held or on the plunger, with a warning sound in the last 5 s and a short grace after zero
- [x] **MISS-05**: A failed mission costs only the attempt: no points or rank are lost, the saucer relights, and that mission moves to the back of the queue. A ball save keeps the mission running; losing the ball ends it
- [x] **MISS-06**: Player gets a clear payoff for completing a mission: points, sound and a lamp sweep, together with any rank-up

### Ranks

- [x] **RANK-01**: Player climbs five original ranks (Stowaway, Wickhand, Lampwright, Skykeeper, Dawnwarden); the first completion of each mission and the first jackpot of the game each earn one promotion
- [x] **RANK-02**: Player can always see the current rank on the HUD; it survives a drain and resets with each new game
- [x] **RANK-03**: Player's best rank is saved in the browser beside the high score, and blocked storage never breaks play
- [x] **BONUS-01**: Player's end-of-ball bonus is multiplied by rank, from 1x to 5x (replaces the v1.0 idea of a drop-bank multiplier)

### Multiball

- [x] **LOCK-01**: Player can light the lock with fallen drop targets (two of them, counted over the game, for the first lock of a game; two cleared banks for each later one), then lock a ball in the saucer; a lit lock carries over to the next ball
- [x] **MBALL-01**: Player can start 2-ball multiball ("Double Dawn") by launching a second ball while the first is held; the saucer releases the first once the second leaves the chute
- [x] **MBALL-02**: Draining one of two balls costs nothing; multiball ends at one ball, and the turn ends only when the last ball drains
- [x] **MBALL-03**: Player gets a ball save of about 10 s at the start of multiball, and saved balls relaunch by themselves
- [x] **MBALL-04**: A running mission continues through multiball with its timer frozen and none can start; tilt, drain, game over and restart with a held or second ball never hang the game
- [x] **MBALL-05**: Two balls collide believably and never escape, at a stable 60 fps, and a replay containing a lock, a ball-to-ball hit and a jackpot is bit-identical at 60, 120 and 144 Hz. _The 60 fps of the busiest moment were never shown on a quiet computer; the user played it without a stutter and accepted that (2026-12-28, 2026-12-31)_
- [x] **JACK-01**: Player can score a jackpot at the saucer as soon as multiball starts, relight it with an orbit shot, and earn more for each one

### Extras

- [x] **COMBO-01**: Player can light the spinner for higher points by rolling through an inlane, for a short time
- [x] **COMBO-02**: Player earns a sweep bonus for dropping two or more targets with one shot
- [x] **FINAL-01**: Player who reaches Dawnwarden can start the finale, First Light, at the saucer: about 45 s with two balls and a full ball save, where every main shot scores a jackpot. Afterwards missions reset with higher values. Built last; first to cut

## Future Requirements

Deferred. Tracked but not in this roadmap.

- **XBALL-01**: Extra ball / "Shoot Again" reward hooked into the ball-count loop
- **JACK-02**: Super jackpot
- **BALL-07**: Short speed trail on fast balls, off under reduced motion
- **MISS-07**: More missions beyond the first four
- **AUD-02**: A ball-search coil cue through the cue queue (`getBallSearchCount()` has no consumer yet)

Open v1.0 review rows and gate-robustness gaps (see `milestones/v1.0-MILESTONE-AUDIT.md`) are handled only where a v1.1 phase touches the same code.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Longer bats | Decided 2026-12-22: the ball shrinks instead. Longer bats would push the hinges outward and squeeze the inlanes |
| Exact real-table ball ratio as a goal | The size is picked by play; 0.09 m is the floor, because a ball below about 0.085 m could get behind the trough |
| Zoomed or ball-following camera | Hides the targets the player needs to see |
| Three or more balls | Decided at two; more physics risk for little gain |
| A ball held in the saucer through normal play | The saucer also starts missions, so a held ball would block them |
| Mission-select menu, or several missions at once | Stops play, and blinking lamps would stop meaning "shoot this" |
| Story text or cutscenes | Nobody reads while a ball is moving |
| Naval or military ranks, demotion, permanent unlocks | Close to existing space tables; discouraging; needs a second save system |
| Multiple tables, level editor, touch controls, online leaderboards, audio files | Unchanged from v1.0 (see PROJECT.md) |

## Open Decisions

Settled during phase discussion, not blocking the roadmap:

- Whether the new score scale needs a fresh high-score key: no, the user keeps `flippers.hiscore.v1` (2026-12-25, Phase 10 D-41)
- Whether ball search should also run during live play (today only while tilted): only if the trap sweep cannot match v1.0
- The 50% target in BALL-02 is met: on the table that ships, 83 of 152 flips from the root of the bat clear the slingshot (55%). On the v1.0 layout the candidate sizes cleared 17 to 32%

## Traceability

Each requirement maps to exactly one phase of `ROADMAP.md`.

| Requirement | Phase | Status |
|-------------|-------|--------|
| MAINT-01 | Phase 7 | Complete |
| MAINT-02 | Phase 7 | Complete |
| BALL-01 | Phase 8 | Complete |
| BALL-02 | Phase 8 | Complete |
| BALL-03 | Phase 8 | Complete |
| BALL-04 | Phase 8 | Complete |
| BALL-05 | Phase 8 | Complete |
| BALL-06 | Phase 8 | Complete |
| TARG-01 | Phase 9 | Complete |
| TARG-02 | Phase 9 | Complete |
| SCOOP-01 | Phase 9 | Complete |
| SPIN-01 | Phase 9 | Complete |
| SPIN-02 | Phase 9 | Complete |
| ORB-01 | Phase 9 | Complete |
| MISS-01 | Phase 10 | Complete |
| MISS-02 | Phase 10 | Complete |
| MISS-03 | Phase 10 | Complete |
| MISS-04 | Phase 10 | Complete |
| MISS-05 | Phase 10 | Complete |
| MISS-06 | Phase 10 | Complete |
| RANK-01 | Phase 10 | Complete |
| RANK-02 | Phase 10 | Complete |
| RANK-03 | Phase 10 | Complete |
| BONUS-01 | Phase 10 | Complete |
| LOCK-01 | Phase 11 | Complete |
| MBALL-01 | Phase 11 | Complete |
| MBALL-02 | Phase 11 | Complete |
| MBALL-03 | Phase 11 | Complete |
| MBALL-04 | Phase 11 | Complete |
| MBALL-05 | Phase 11 | Complete |
| JACK-01 | Phase 11 | Complete |
| COMBO-01 | Phase 9 | Complete |
| COMBO-02 | Phase 9 | Complete |
| FINAL-01 | Phase 12 | Complete |

RANK-01 maps to Phase 10, where the ladder is built. Its promotion for the first jackpot of a game can only be connected in Phase 11, so RANK-01 is checked again there.

**Coverage:**
- v1.1 requirements: 34 total
- Mapped to phases: 34 ✓
- Unmapped: 0

---
*Requirements defined: 2026-12-22*
*Last updated: 2026-12-25, MISS-02: 2 drop targets, confirmed by the user at play session 1 of Phase 10*
