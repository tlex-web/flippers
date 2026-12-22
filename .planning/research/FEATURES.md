# Feature Research: v1.1 Rescale & Progression

**Domain:** Original space-themed browser pinball: new targets, missions, ranks and 2-ball multiball on a shipped single table
**Researched:** 2026-12-22
**Confidence:** MEDIUM overall. Conventions are cross-checked across several rulesheets, glossaries and framework docs. Counts, timers and point values are design recommendations to tune by playing.

This replaces the v1.0 feature research, which is in git history. Nothing here is taken from the ruleset that file leaned on.

> **Correction (2026-12-22, checked in `planck-world.ts`):** the resting gap between the bat tips is 0.585 m, not the 0.46 m used below, which came from a stale comment in `spec.ts`. The bat tip circle is centred at 0.43 m, not 0.50 m. The gap is 1.5 ball diameters today and 2.4 at r = 0.12, so the reason given for starting at 0.12 does not hold. See `SUMMARY.md`, disagreement 4.

**Confidence labels**

| Label | Meaning |
|---|---|
| HIGH | Read directly in this repo, or arithmetic on repo constants |
| MEDIUM | At least two independent sources agree |
| LOW | One source, a forum opinion, or a search summary |
| DESIGN | Our recommendation. It follows from the evidence but is not itself a sourced fact |

## The recommendation in one screen

1. **Everything runs through the saucer.** It starts missions, locks the ball, collects jackpots and starts the finale. Fixed priority: finale, then lock, then mission.
2. **Four missions plus a finale.** Each mission teaches one table element. One runs at a time, on a timer of about 40 s. Failure costs only the attempt.
3. **Five ranks.** Each finished mission, and the first jackpot of the game, moves the player up one. Any four of those five reach the top rank, which lights the finale.
4. **One lock starts multiball.** Clear the drop bank to light the lock, then shoot the saucer. It holds the ball and a second goes to the plunger. When that ball leaves the chute, the saucer releases the first.
5. **A running mission continues in multiball with its timer frozen.** No mission can start during multiball.
6. **The ball cannot shrink alone.** Every gap is sized to today's 0.40 m ball, so the tip gap, lanes and inlanes have to be judged in ball diameters.

## Bat-to-ball proportions

### Real tables compared with ours

| Measure | Real table | Ours today | Confidence |
|---|---|---|---|
| Ball diameter | 1-1/16 in (27 mm), about 80 g | 0.40 m | MEDIUM [1][2] / HIGH |
| Bat length | 3 in nominal; one summary says 80 mm | 0.50 m | MEDIUM [3][4] / HIGH |
| Bat length in ball radii | 5.6 (3 in) to 5.9 (80 mm) | 2.5 | MEDIUM / HIGH |
| Playfield width | 20.25 in | 2.9 m, without the chute | MEDIUM [5][6] / HIGH |
| Ball diameter as share of width | 5.2% | 13.8% | MEDIUM / HIGH |
| Bat length as share of width | 14.8% | 17.2% | MEDIUM / HIGH |
| Gap between bat ends | "just over 2 in", about 1.9 ball diameters | about 0.46 m, 1.15 diameters | LOW [6] / HIGH |

The bat is already close to real scale against the playfield. The ball is the outlier, which supports the decision to shrink the ball and leave the bats alone.

### Candidate sizes

HIGH: arithmetic on current constants. Pixel sizes assume the 6.4 m table fills the given height.

| Ball radius | Bat in ball radii | Ball on screen, 900 px / 720 px | Today's 0.46 m tip gap | Today's 0.50 m lanes |
|---|---|---|---|---|
| 0.20 m (now) | 2.5 | 56 / 45 px | 1.15 diameters | 1.25 diameters |
| 0.15 m | 3.3 | 42 / 34 px | 1.5 | 1.7 |
| 0.12 m | 4.2 | 34 / 27 px | 1.9 | 2.1 |
| 0.10 m | 5.0 | 28 / 23 px | 2.3 | 2.5 |
| 0.0885 m (real ratio) | 5.65 | 25 / 20 px | 2.6 | 2.8 |

**Recommendation (DESIGN):** build and play 0.15, 0.12 and 0.10. Start at 0.12: with no geometry change the tip gap lands at the real-table proportion. Below 0.10, readability drops and every gap needs refitting.

### What players notice

| Ball too large | Ball too small |
|---|---|
| Reads as light, "like a pingpong ball" (LOW [7]) | Hard to see and follow; players blame drains on not seeing it (LOW [8]) |
| Shots feel blocked and few angles exist off the bat. Our own case: 10 of 139 root flips clear the sling (HIGH) | Lanes look wrong: "almost seems two balls could fit through at the same time" (LOW [7]) |
| Little room for new targets | The same speed looks faster, because the ball crosses more of its own diameters per frame (DESIGN) |

Two findings shape the work:

- **Contrast matters as much as size.** Players called one simulated ball "super-puny" because it mirrored a black playfield until its edges vanished (LOW [7]). A dark space table has the same risk, so a smaller ball needs a bright rim and a clear highlight.
- **Players judge the ball against the gaps around it.** Several complaints were about the ball, flippers and playfield not matching each other (LOW [7]).

### Rescale features

| Feature | Class | Complexity | Depends on |
|---|---|---|---|
| Smaller ball chosen by playing builds, feel re-approved by hand | Table stakes | HIGH | `BALL_RADIUS_M`, every calibrated feel, soak and containment gate |
| Tip gap, lanes, inlanes and plunger lane re-judged in ball diameters | Table stakes | HIGH | `table/spec.ts` clearance and wedge rules |
| Launch and nudge strength preserved | Table stakes | LOW | `PLUNGER_*_IMPULSE`, `NUDGE_IMPULSE`. Mass scales with radius squared, so unchanged impulses at 0.12 m hit about 2.8 times harder |
| Ball stays readable: rim, highlight, shadow | Table stakes | LOW | Ball sprite, `render/sprites.ts` |
| Short speed trail on fast balls, off under reduced motion | Differentiator | LOW-MEDIUM | Renderer, existing reduced-motion handling |

**Watch ball time.** Today's tip gap is very forgiving. At 1.9 diameters more balls drain down the middle and games get shorter, just as missions start to need time. Measure median ball time before and after.

## Drop targets, saucer and spinner

### Drop-target bank

| Feature | Class | Complexity | Notes and dependencies |
|---|---|---|---|
| Target drops on a hit and stays down | Table stakes | MEDIUM | Standard definition, MEDIUM [9][10]. First element whose collider switches on and off during play |
| Points per target, plus a larger award for clearing the bank | Table stakes | LOW | Same pattern as the existing rollover bank |
| Bank resets shortly after it is cleared | Table stakes | LOW | One framework documents 500 ms and 1 s examples, LOW [11]. Use about 0.75 s so the clear is seen |
| Bank resets at the start of each ball | Table stakes | LOW | Framework default, LOW [11]. A ball-save re-serve is the same ball and must not reset it |
| A target never rises into a ball | Table stakes | MEDIUM | Delay the reset until the space is clear. A real physics hazard in our engine |
| Clearing the bank lights something elsewhere | Table stakes | LOW | Banks light locks and spinners on several unrelated machines, MEDIUM [12][13]. Ours lights the lock |
| Drop and reset sounds, animated travel | Table stakes | LOW | Cue queue, recipes, contact flash |
| Sweep bonus when one shot drops two or more | Differentiator | LOW | "Sweeping" is a known term, LOW [9]. Needs a short time window |

**Use three targets (DESIGN).** Three fit a 2.9 m playfield and clear in a few shots.

### Capture saucer

| Feature | Class | Complexity | Notes and dependencies |
|---|---|---|---|
| Holds the ball, then ejects it in a set direction | Table stakes | MEDIUM-HIGH | MEDIUM [9][14]. `PhysicsWorld` can add, remove and push a ball but cannot hold one, so this needs a new capability |
| Eject is safe and repeatable | Table stakes | MEDIUM | One 2-ball game is criticised for kicking a ball "straight into the drain" with no save, LOW [15]. Aim at a flipper and prove it with seeded ejects |
| A warning before the eject | Table stakes | LOW | Lamp flash and rising sound for about 0.5 s |
| Hold length fits the message | Table stakes | LOW | About 1.5 s for a mission start, 0.5 s otherwise (DESIGN) |
| Lamps show what the saucer will do now | Table stakes | LOW | Separate mission, lock and jackpot inserts. Lamps are extra rows in `buildLampShapes` |
| A fast ball can skip over it | Table stakes | MEDIUM | Capture below a speed limit, so the shot takes skill. Too strict and it feels broken |
| Points even when nothing is lit | Table stakes | LOW | No shot should score zero |

### Orbit spinner

| Feature | Class | Complexity | Notes and dependencies |
|---|---|---|---|
| Points and a tick for every rotation | Table stakes | LOW-MEDIUM | MEDIUM [9][10]. More spins for a faster ball, slowing down naturally |
| Ball passes through with almost no slowdown | Table stakes | LOW | Sensor plus an angular-velocity model. No solid body needed |
| Lit and unlit values far apart | Table stakes | LOW | Real examples: 2,000 against 300, LOW [12]; one game builds up to 1,000 per spin, LOW [13] |
| Inlane lights the spinner for a short time | Differentiator | LOW | Lanes feeding a lit spinner have precedent, LOW [12]. Reuses inlanes 500/501 and gives a two-shot combo |
| Pitch rises with spin speed | Differentiator | LOW | Must be rate-limited to fit the 16-voice pool |

**Placement conflicts with the launch path (HIGH).** The comments in `spec.ts` say a full-power plunge goes over the top and drops down the left orbit, while a weak plunge can fall back on the right. Launches can therefore spin a spinner on either side.

- Spins before the skill shot resolves should score but not advance missions or the lock.
- A spinner switch would currently settle and disarm the skill shot, because the first scoring switch decides it.

**A missing part (HIGH).** The orbits have no switches today: only rollovers, inlanes, bumpers and slings report scoring hits. An orbit mission or orbit jackpot needs a completion sensor on each orbit, added during the refit.

### Starting point values (DESIGN, tune later)

They sit beside the current bumper 1,000, rollover bank 10,000 and skill shot 5,000 to 25,000.

| Event | Points |
|---|---|
| Drop target / bank cleared | 1,500 / 12,000 |
| Spinner per spin, unlit / lit | 100 / 1,000 |
| Saucer, nothing lit | 2,500 |
| Mission complete | 50,000, plus 25,000 for each one already finished |
| Jackpot | 40,000, plus 20,000 for each one already scored in this multiball |
| Finale jackpot | 75,000 |

## Missions

### What the genre does

- **Modes are timed goals.** Common definitions describe specific goals inside a limited time. MEDIUM [9][10]
- **A lit scoop or saucer starts them.** On one well-regarded six-mode table, most modes start at the scoop. LOW [16]
- **They end three ways:** "completed", "time out", or "the ball drains, whichever occurs first". LOW [16]
- **Timers run 20 to 45 s there,** and several reset on each successful shot. LOW [16]
- **Counts vary with table size.** That table has 6 modes; another has 5 themed rounds and a final one; a recent large game has 13. MEDIUM [16][17][18]
- **Casual players rarely reach modes.** A designer's essay calls modes the most rewarding part of play but "far too rare" for non-experts, and wants activation learnable "WITHOUT READING". A designer on a rules forum adds that many players do not read on-screen instructions. MEDIUM [19][20]

### How many: four, plus a finale

- One reference puts average play at about 47 s per ball and 2.5 to 3 minutes per game. LOW [21]
- A mission here should cost about 10 to 15 s to reach the saucer and 25 to 35 s to play. That is roughly three attempts in an average game, with one or two completed (DESIGN).
- With four, a first visitor sees about half the content and a good player can finish the set in one game. With six or more, most visitors never see the rest.
- The table has about four distinct things to aim at: bumpers, spinner, drop bank and orbits. A fifth mission would repeat one.

### Proposed missions (original)

**Theme.** The table is a dark relay station at the edge of the map. The player is the new keeper, bringing its lights back. The theme matches the mechanic: progress is literally lamps coming on.

| Order | Name | Objective | Teaches |
|---|---|---|---|
| 1 | **Stoke the Coils** | 10 bumper hits | Upper playfield; easiest, as the ball goes there anyway |
| 2 | **Crank the Dynamo** | 20 spins | Orbit with the spinner |
| 3 | **Clear the Shutters** | 5 drop targets, so the bank resets once | Drop bank |
| 4 | **Trace the Cable** | 3 orbit shots, either side | Both orbits; hardest |
| Finale | **First Light** | Every main shot is a jackpot | Everything |

### Mission features

| Feature | Class | Complexity | Notes and dependencies |
|---|---|---|---|
| Saucer starts the next mission; lit from the first ball | Table stakes | MEDIUM | Needs the saucer. No qualifying step, so a first-time player reaches a mission quickly |
| One mission at a time, from data definitions | Table stakes | MEDIUM | Name, switch kinds or ids, target count, time and lamps. Fed by `RuleHooks.onSwitch` |
| Needed shots blink; everything else goes quiet | Table stakes | MEDIUM | See lamp language below |
| Status text with name and count, such as `STOKE THE COILS 4/10` | Table stakes | LOW-MEDIUM | DOM HUD. The side panel reserves 23 characters, so keep strings within that or re-measure |
| Visible countdown, with a sound in the last 5 s | Table stakes | LOW | Step clock only, never wall clock |
| Timer pauses while the ball is held or on the plunger | Table stakes | LOW | Otherwise the player loses time they cannot use |
| Short grace after zero, about 2 s | Table stakes | LOW | A shot already travelling should count. Hidden grace is standard for ball saves, MEDIUM [11][22] |
| Completion: big sound, lamp sweep, points and rank-up together | Table stakes | LOW-MEDIUM | Cue queue, particles, shake, count-up |
| Failure is quiet and cheap | Table stakes | LOW | No points lost and no rank lost. The saucer relights at once |
| Failed mission moves to the back of the queue | Differentiator | LOW | One hard shot never blocks progress |
| Mission survives a ball save | Table stakes | LOW | A re-serve is the same ball in the current rules |
| Mission ends when the ball is really lost | Table stakes | LOW | Convention [16]; keeps one clean reset point |
| Attract screen names the goal: "Shoot the lit saucer" | Differentiator | LOW | Existing attract state and hint line |

### Lamp language

| Lamp state | Meaning |
|---|---|
| Off | Nothing to gain |
| Blinking | Shoot this now |
| Steady | Done, or a value currently on |

- Use one colour each for mission, lock and jackpot, plus a different insert shape, so colour is never the only signal.
- Keep the existing 2 Hz blink. The lamp code documents it as the WCAG 2.3.1 limit choice (HIGH).
- **Existing exception (HIGH):** the skill-shot lamp is steady while rotating and blinks when frozen. That is acceptable before launch, but should be an explicit decision.

## Rank ladder

### What the genre does

At least two well-known space tables already use a naval or officer ladder. One advances by a lit "advance rank" shot and pays an end-of-ball bonus per rank level (LOW [23]). **Avoid any naval or military ladder.** It is both unoriginal and close to existing games.

### Recommendation: five ranks

| Rank | Name | Bonus multiplier |
|---|---|---|
| 1 (start) | **Stowaway** | 1x |
| 2 | **Wickhand** | 2x |
| 3 | **Lampwright** | 3x |
| 4 | **Skykeeper** | 4x |
| 5 | **Dawnwarden** | 5x, and lights First Light |

**How it advances:** first completion of each mission, or the first jackpot of the game, is worth one rank. That is five chances for four promotions, so multiball is a real route up and one hard mission can be skipped.

**Why five:** each step is visible inside a short game, one completed mission always earns something, and the top is reachable. A longer ladder leaves most players near the bottom.

| Feature | Class | Complexity | Notes and dependencies |
|---|---|---|---|
| Current rank always on the HUD | Table stakes | LOW | New DOM line in both side and bar modes |
| Rank-up moment with sound and lamps | Table stakes | LOW | Cue queue |
| Rank survives a drain and resets each game | Table stakes | LOW | Decided |
| Best rank saved beside the high score | Table stakes | LOW | Same guarded pattern as `HighScore`, separate versioned key. Best rank and best score may come from different games |
| Rank sets the bonus multiplier | Differentiator | LOW | A cap of 5x or 10x is common, LOW [10]. Adds one tally row to `BonusTally` |
| Rank shown as a column of lamps | Differentiator | LOW-MEDIUM | Suits the theme; five more lamp rows |
| Finale at the top rank | Differentiator | MEDIUM | See below |

### The finale: First Light

End in a finale. A wizard mode after completing the other goals is the expected ending, and "everything is lit" is a common form. MEDIUM [9][10]

- The saucer starts it with the same hold-and-serve sequence as multiball, so it stays at two balls.
- Every lamp is on, every main shot scores a jackpot, and it runs about 45 s with a full ball save.
- It ends on time, or when one ball is left. The save stops with it.
- Afterwards the missions reset with higher values. Rank stays at Dawnwarden for that game.
- Cost is moderate because it reuses multiball, jackpots and lamps. Build it last.

## Lock, multiball and jackpot

### What the genre does

- **Locking leads to multiball.** Usually two or three balls, physically held or counted virtually. MEDIUM [9][10]
- **One lock can be enough.** On one table, after a lit 2-ball lock, "multiball starts when the next ball is plunged". LOW [12]
- **It ends when one ball is left,** often with a few seconds to finish a lit shot. MEDIUM [10][17][24]
- **It opens with a ball save.** Two frameworks both default to 10 s; one puts no limit on the number of balls saved. MEDIUM [11][22]
- **Newer players want early multiball.** Designers and players say at least one should be easy to reach. LOW [20]
- **Jackpots repeat.** Common designs raise the value each time, or relight it with another shot. MEDIUM [17][24]

### Recommended sequence

1. Clearing the drop bank lights **LOCK** at the saucer. The first lock of a game needs one bank, later ones two.
2. A lit saucer shot holds the ball. The status reads `BALL HELD · LAUNCH`.
3. A second ball goes to the plunger and the player launches it normally. The held ball is safe, so nobody is rushed.
4. When that ball leaves the chute, the saucer releases the first ball and multiball starts.

**Why not count two locks:** a ball waiting in the saucer through normal play would block missions, since both use the same saucer. It would also raise the question of what happens to it when the other ball drains. Starting on one lock removes both problems.

### Features

| Feature | Class | Complexity | Notes and dependencies |
|---|---|---|---|
| Drop bank lights the lock; lit state carries across balls | Table stakes | LOW | Drop bank, lamps |
| Held ball plus second serve | Table stakes | HIGH | `GameSession` is built around one `activeBallId` and "at most one ball ever exists" |
| Two balls collide and stay contained | Table stakes | HIGH | Ball-ball events exist, but soak gates were written for the single-ball game |
| Drain only ends the ball when the last one is lost | Table stakes | MEDIUM | Session drain path |
| Ball save of 10 s from the second ball leaving the chute, unlimited saves | Table stakes | MEDIUM | `BallSave` is one save per ball, so this is a separate mode of it |
| Saved balls launch themselves during multiball | Table stakes | MEDIUM | The player is busy with the other ball. The plunger is manual today, so auto-launch is new |
| First jackpot lit at once, at the saucer | Table stakes | LOW | Immediate goal for a new player |
| Relight by any orbit shot; value rises each time | Table stakes | LOW-MEDIUM | Needs the orbit sensors. Two-step loop: orbit, saucer, repeat |
| Jackpot capture releases the ball quickly, about 0.5 s | Table stakes | LOW | Doubles as a short breather |
| Ends at one ball, plus about 3 s to collect a lit jackpot | Table stakes | LOW | Convention above |
| Distinct lighting and sound layer | Differentiator | LOW-MEDIUM | Lamps and synth audio. Stay within the voice pool |
| Each jackpot louder and brighter than the last | Differentiator | LOW | Scale existing cues with the jackpot count |
| Third jackpot in one multiball pays double | Differentiator | LOW | Cheap version of a super jackpot |

**Original label:** call the multiball **Double Dawn**. "Lock", "multiball" and "jackpot" are generic terms and should stay, because players already know them.

## Stacking rules

### What the genre does

Practice varies, so pick one rule and state it. On one table mode timers stop during multiball but the modes can still be played (LOW [16]). Two recent games let a running mode carry into multiball but block new ones from starting (MEDIUM [18][25]). The same shape suits us.

### Interaction matrix (DESIGN unless noted)

| Situation | Rule |
|---|---|
| Mission running, lock is made | Multiball starts. The mission stays active, its timer freezes and its shots still count |
| Multiball running, mission not started | No mission can start. The saucer is the jackpot shot |
| Mission still active when multiball ends | Its timer resumes from where it stopped, with at least 10 s |
| Lock and mission both lit | The saucer takes the lock. The mission stays lit for later |
| Drop bank cleared during multiball | Points only. It does not light a lock until multiball ends |
| Finale ready | It outranks lock and mission. It cannot start during multiball |
| Finale running | Missions and locks are off |
| Ball save, single ball | Unchanged: one per ball, with the kickback. The mission continues |
| Lock made while the single-ball save is running | That save ends. The multiball save replaces it |
| Multiball save | Timed, unlimited, auto-launch. No save after it apart from the jackpot grace |
| Skill shot | Once per ball, as decided in v1.0. The second ball's launch does not arm it |
| Missions and the skill shot | Launch switches do not advance a mission or the lock until the skill shot has resolved |
| Nudge | Moves every free ball. A held ball ignores it |
| Tilt | Everything goes dead, both balls drain, and a held ball is ejected first. Costs one ball number, the bonus and the current mission. Rank and score stay |
| End-of-ball bonus | Paid once, after the last ball drains. Rank multiplies it. Forfeited on tilt, as now |
| Draining one of two balls | No bonus and no ball lost. A small sound only |
| Lamp conflicts | Finale, then jackpot, then lock, then mission, then ordinary lamps |

Losing the bonus on a tilt is the convention (MEDIUM [9][10]). No source found states how a tilt treats two balls, so that row is a design call.

**Ball search (HIGH):** the tilted ball search follows only the active ball. With two balls it must watch both, or a tilt could hang the game.

## Anti-features

| Category | Feature | Why it is tempting | Why not | Instead |
|---|---|---|---|---|
| Rescale | Exact real ball ratio | Authentic | About 20 to 25 px on screen, and every gap needs refitting | Choose by play between 0.10 and 0.15 m |
| Rescale | Zoom or a ball-following camera | Makes a small ball bigger | Hides targets. One designer advises a fixed view of most of the table, LOW [26] | Keep the full-table view |
| Targets | Timed bank that resets if not finished | Tension | Punishes new players and needs explaining | Bank stays down until cleared or the next ball |
| Targets | Penalty for hitting an unlit target | Strategy | Unreadable in a two-minute visit | Every hit scores something |
| Missions | Mission-select menu | Player choice | Stops play and adds controls | Fixed order; failures go to the back |
| Missions | More than one mission at once | Depth | Blinking lamps stop meaning "shoot this" | One mission, optionally with multiball |
| Missions | Qualifying steps before a mission | Longer game | Many visitors would never see one | Saucer lit from the start |
| Missions | Story text or cutscenes | Theme | Nobody reads while a ball moves | Name, count and lamps |
| Ranks | Naval or military titles | Familiar | Already used by existing space tables | The lamp-keeper ladder |
| Ranks | Demotion | Stakes | Discouraging, with little gain | Rank only goes up |
| Ranks | Permanent unlocks or XP | Retention | A second save system; decided against | Best rank only |
| Multiball | Three or more balls | Spectacle | Decided at two; more physics risk | Escalating lights and sound |
| Multiball | Ball held through normal play | Traditional | Blocks the shared saucer | One-lock start |
| Multiball | Add-a-ball or restart rules | Generous | More states for little visible gain | 10 s ball save |
| Rules | Playfield multipliers and combos | Expert scoring | Hard to explain; needs balancing | Rank multiplier only |
| Theme | Alien invasion, planet-by-planet progress, black holes, wormholes, hyperspace | Obvious space ideas | Strongly tied to existing tables | The relay-station theme |

## Feature dependencies

```
[Smaller ball + refit]
    ├──> [Orbit sensors] ──> [Trace the Cable], [Jackpot relight]
    ├──> [Spinner]       ──> [Crank the Dynamo]
    ├──> [Drop bank]     ──> [Clear the Shutters], [Lock lit]
    └──> [Saucer: hold + safe eject]
              ├──> [Mission engine] ──> [Ranks] ──> [Best rank], [Bonus multiplier]
              └──> [Lock] ──> [Second ball] ──> [Multiball] ──> [Jackpot]
                                   └── needs [multi-ball session, multiball save, auto-launch]

[Ranks at top] + [Multiball] ──> [Finale: First Light]
[Mission engine] ──shares saucer priority with──> [Lock]
```

- **Everything needs the refit first.** The bank, saucer and orbit sensors should be placed in the same layout pass, or the feel gates get recalibrated twice.
- **Write the saucer priority rule with the mission engine,** even though locks come later. It avoids reworking the saucer.
- **Every mission shot must be makeable.** Check by harness sweep from both bats after the rescale. An orbit no flipper can reach would sink the hardest mission.
- **The first-jackpot promotion arrives with multiball.** Until then the ladder has four promotions from four missions, which still works.
- **Ranks do not depend on multiball; the finale does.**

## MVP definition

### Launch with (v1.1)

- [ ] Smaller ball with gaps, launch and nudge refitted, feel approved by hand
- [ ] Three-target bank, saucer, spinner and two orbit sensors
- [ ] Mission engine with the four missions, lamp guidance, status text and timer
- [ ] Five ranks, HUD line and saved best rank
- [ ] One-lock start, 2-ball multiball with ball save and auto-launch, relighting jackpot
- [ ] The stacking matrix, covered by tests

### Add once the core works (still v1.1)

- [ ] First Light finale: the promised end of the ladder
- [ ] Rank bonus multiplier: gives rank a use at every drain
- [ ] Inlane-lit spinner, sweep bonus, escalating jackpot effects

### Later

- [ ] Extra ball (`XBALL-01`): fits as a rank 4 award, but the ball save already softens drains
- [ ] Super jackpot, combos, more missions

## Prioritization

| Feature | User value | Cost | Priority |
|---|---|---|---|
| Ball rescale and refit | HIGH | HIGH | P1 |
| Drop bank | HIGH | MEDIUM | P1 |
| Saucer with safe eject | HIGH | MEDIUM-HIGH | P1 |
| Spinner and orbit sensors | HIGH | LOW-MEDIUM | P1 |
| Mission engine and four missions | HIGH | MEDIUM | P1 |
| Lamp guidance and mission HUD | HIGH | MEDIUM | P1 |
| Ranks and best rank | MEDIUM | LOW | P1 |
| Lock and 2-ball multiball | HIGH | HIGH | P1 |
| Multiball save and auto-launch | HIGH | MEDIUM | P1 |
| Jackpot with relight | HIGH | LOW-MEDIUM | P1 |
| Finale | MEDIUM | MEDIUM | P2 |
| Rank bonus multiplier | MEDIUM | LOW | P2 |
| Spinner lighting, sweep bonus, escalating effects | MEDIUM | LOW | P2 |
| Speed trail | LOW-MEDIUM | LOW-MEDIUM | P2 |
| Extra ball | LOW | LOW | P3 |

## Deferred requirement IDs from v1.0

| ID | Covered by |
|---|---|
| RANK-01 | Five-rank ladder |
| MISS-01 | Mission engine and four missions |
| LOCK-01 | One-lock start and jackpot |
| SCOOP-01 | Capture saucer |
| MBALL-01 | 2-ball multiball |
| BONUS-01 | **Changed.** It tied the multiplier to the drop bank. Here rank sets the multiplier and the bank lights the lock, so each element has one job |
| XBALL-01 | **Not included.** `PROJECT.md` does not list it for v1.1 |

## Approach compared with other tables

| Topic | Six-mode 1998 table [16] | 13-mode recent game [18] | 1980s 2-ball game [15] | Ours |
|---|---|---|---|---|
| Mode start | Mostly the scoop | Travel, then a lit shot | None | Saucer, always lit when idle |
| Mode count | 6 | 13 | None | 4 plus finale |
| Modes in multiball | Continue, timers stopped | Continue, none can be added | Not applicable | Continue, timer frozen, none can start |
| Multiball save | "Generous" in the larger multiballs | Not stated for its 2-ball mode | None | 10 s |
| Jackpot | Varies by mode | Lit shots | Relock one ball, then a timed ramp shot | Saucer, relit by an orbit |

## Originality check

- **Method:** web searches for the mission, rank, theme and multiball names alongside "pinball", 2026-12-22.
- **Result:** no pinball use found for the mission names, *First Light*, *Double Dawn*, or the rank names. Only absence of evidence, so confidence is LOW. Do a final check before release.
- **Near matches:** 1930s machines titled *Beacon*, *Lighthouse* and *Light House*. Do not use those as the table name.
- **Generic by design:** counting bumper hits, clearing a bank and spinning a spinner are common objectives across many tables. The theme, names, ladder and the way they combine are ours.
- **Rank-linked bonus:** one existing game pays a fixed bonus per rank. Ours multiplies the earned bonus, as ordinary bonus multipliers do.

## Open questions

1. **Bonus multiplier:** accept rank-driven instead of bank-driven (`BONUS-01`)? Recommended: yes.
2. **Extra ball:** leave out of v1.1? Recommended: yes.
3. **Spinner side:** left or right orbit? Settle in the refit, from launch paths and flipper reach.
4. **Real ball time on our table:** not measured here. Mission timers and the count of four assume something near the published average.
5. **Saucer capture speed and eject line:** need a prototype. No source gave usable numbers.
6. **Tip gap:** the real-table figure rests on one homebrew guide. Treat 1.9 diameters as a starting point.

## Sources

All fetched or searched 2026-12-22. Items marked (summary) were read only through search results.

1. Marco Specialties, standard 1-1/16 in ball: https://www.marcospecialties.com/pinball-parts/PB116 (summary)
2. Arcade Express, 27 mm ball: https://www.arcadexpress.com/en/pinball/1109-standard-steel-pinball-27mm-1-1-16-pinball.html (summary)
3. PinWiki glossary, 2 in and 3 in flippers: https://www.pinwiki.com/wiki/index.php/Glossary
4. Kineticist summary of a Pinball News flipper review, 80 mm: https://jt.kineticist.com/items/0870d8cd-44f8-4af1-a98f-125fbffb8e73 (summary)
5. Pinball Nirvana, real table sizes: https://pinballnirvana.com/forums/threads/real-game-size-dimensions-in-vp.3855/post-39344 (summary)
6. "Making a Working Lower Third Playfield", homebrew guide: https://docs.google.com/document/d/1EofavsFcqD-e_u6qEUXPjYjNl5-cFJHTEE8hLCGogsg/mobilebasic
7. Digital Pinball Fans, "Ball size" thread: https://digitalpinballfans.com/threads/ball-size.4378
8. Mac Pinball History, criticism of ball visibility: https://macpinballhistory.blogspot.com/2012/12/why-do-at-times-hate-farsight.html (summary)
9. Pinball Primer glossary: https://pinballprimer.org/glossary.html
10. Wikipedia, Pinball and its glossary: https://en.wikipedia.org/wiki/Pinball and https://en.wikipedia.org/wiki/Glossary_of_pinball_terms
11. Mission Pinball Framework reference: https://missionpinball.org/latest/config/drop_target_banks/, https://missionpinball.org/latest/config/multiballs/ and https://missionpinball.org/latest/config/ball_saves/
12. Pinball Primer, Devil's Dare: https://pinballprimer.org/devilsdare_GrNkY.html
13. Spinner lighting on Flash and Stars: https://md.kineticist.com/games/pinball/flash and https://jeff-z.com/pinball/stars/rules/rules.html (summary)
14. PinWiki glossary, saucer: as [3]
15. Pinball Primer, Pin-Bot: https://pinballprimer.org/pinbot_G41Z8.html
16. Monster Bash rulesheet: https://www.bmigaming.com/Games/Rulesheets/monster_bash.txt
17. Pinball Primer, Attack from Mars: https://pinballprimer.org/afm_G4do5.html
18. Winchester Mystery House rulesheet: https://pinballrulesheets.com/barrels-of-fun/winchester-mystery-house-rulesheet.html
19. Game Developer, "Casual pinball": https://gamedeveloper.com/design/casual-pinball
20. Tilt Forums, "Pinball Game Theory": https://tiltforums.com/t/pinball-game-theory/7613?page=2
21. SAGE encyclopedia entry on pinball: https://sk.sagepub.com/ency/edvol/embed/play/chpt/pinball
22. P3 Tech Tips, ball saver: https://clempo2.github.io/P3TechTips/BallSaver.html
23. Star Trek: The Next Generation rank rules, search summary; a community rulesheet is at https://www.bmigaming.com/Games/Rulesheets/star_trek_the_next_generation.txt (not opened)
24. Medieval Madness rulesheet: https://www.bmigaming.com/Games/Rulesheets/medieval_madness.txt, and Attack from Mars rulesheet: https://www.bmigaming.com/Games/Rulesheets/attack_from_mars.txt (second is summary only)
25. Star Wars: Fall of the Empire rulesheet: https://pinballrulesheets.com/stern/star-wars-fall-of-the-empire-rulesheet.html
26. Game Developer, "The Unique Design Challenge of Pinball Simulations": https://www.gamedeveloper.com/design/designer-s-notebook-the-unique-design-challenge-of-pinball-simulations

Repo files read: `.planning/PROJECT.md`, `.planning/milestones/v1.0-REQUIREMENTS.md`, `src/table/spec.ts`, `src/game/tuning.ts` and `src/game/ball-save.ts`; in part, `src/game/game-session.ts`, `src/game/bonus.ts`, `src/game/skill-shot.ts`, `src/render/lamps.ts`, `src/ui/hud.ts`, `src/physics/types.ts` and `src/physics/constants.ts`.

---
*Feature research for: original space pinball, v1.1 Rescale & Progression*
*Researched: 2026-12-22*
