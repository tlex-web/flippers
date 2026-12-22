# Pitfalls Research

**Domain:** Adding a ball rescale, drop targets, a saucer, a spinner, missions/ranks and 2-ball multiball to a shipped, calibrated browser pinball game (Planck.js 1.5.0, fixed 120 Hz)
**Milestone:** v1.1 Rescale & Progression
**Researched:** 2026-12-22, against HEAD `2b217ec`
**Confidence:** HIGH for the rescale and two-ball findings (read in the code and measured), MEDIUM for element design, MEDIUM/LOW for rules and presentation (mostly inferred)

## How to read this

Every claim carries one tag:

- **[Code]** read in the current source.
- **[Measured]** run for this research in a throwaway copy of HEAD, with `BALL_RADIUS_M` overridden and nothing else changed. The project tree was not touched. Numbers describe the *unrefitted* table, so they show what breaks, not what the finished table will do.
- **[Source]** external documentation, linked at the end.
- **[Inferred]** design reasoning, not tested here.

Phase names used below: **Rescale** (ball, refit, retune), **Elements** (drop targets, saucer, spinner), **Missions** (missions, ranks, guidance), **Multiball** (lock, 2 balls, jackpot).

`r` is the ball radius in metres. Today `r = 0.2`, and the bat is 0.5 m, so a real-table ratio of 5.6 is `r ≈ 0.09`.

## The five that matter most

1. **The soak gates stay green on a broken table.** At `r = 0.1` with no refit, all four soak gates pass while 42 other tests fail and seeded drops trap (Pitfall 1).
2. **Shrinking the ball does not by itself fix root shots, and a small shrink makes them worse** (Pitfall 2).
3. **`addBall()` steps the whole world.** Harmless with one ball; with two it jumps the live ball forward a step and can swallow a hit (Pitfall 5).
4. **`GameSession` assumes one ball in about ten places**, including a single-slot drain record. An untracked second ball never drains (Pitfall 6).
5. **`setSensor()` is the wrong way to drop or raise a target.** A sleeping ball stays hanging in mid-air (Pitfall 9).

---

## Critical Pitfalls

### Pitfall 1: Tests that go green (or stay green) for the wrong reason after `BALL_RADIUS_M` changes

**What goes wrong:**
The rescale is declared safe because the headline gates pass, while the table is unplayable.

- **[Measured]** `r = 0.1`, no refit: `npm run soak` 4/4 green. The normal suite has 42 new failures (36 at `r = 0.12`). One of them is a seeded drop still in play after 30 s at (2.20, 5.32).
- **[Code]** `CONTACT_SLOP` in `src/harness/soak.ts` is a fixed 0.05 m, justified in its comment as "a quarter of the 0.2 m radius". At `r = 0.09` it is 55% of the radius, so the escape check only sees a ball whose centre comes within 4 cm of a wall.
- **[Measured]** Several RED controls stop being red at `r = 0.1`: the CCD-off flipper negative control no longer tunnels, the pre-fix sling no longer pinches (ratio 1.000), and the un-held-flipper cradle control no longer trips. Their green partners prove nothing until re-aimed.
- **[Measured]** The own-sling gate reports 0 failures at every radius tried, but the inlane flips it was built to test fall from 17/17 to 0/0 at `r = 0.1`. Only the liveness floor catches it.
- **[Code]** Some fixtures hardcode the old size: `containment.test.ts` (`RADIUS = 0.2`), `reactive-elements.test.ts` (`BALL_R = 0.2`), `game-session.test.ts` and `skill-shot.test.ts` (`radius: 0.2`). They keep passing against a ball that no longer exists.

**Why it happens:**
The soak proves containment ("never escapes"), not playability. Thresholds and aim points were calibrated at `r = 0.2` and written as literals.

**How to avoid:**
- Make every tolerance and aim point a function of the radius (`CONTACT_SLOP = min(0.05, 0.25 * r)` or tighter), and replace literal 0.2 test radii with the constant.
- Triage the failing tests one by one into *recalibrate*, *real regression* or *obsolete*, in a table in the phase record. Never bulk-update expected values.
- For each gate, re-prove its RED control at the new radius **before** trusting its green.
- Add a playability gate beside the soak: N seeded dead-bat and live drops must all drain within a bound, with a non-zero count of each element hit.
- Rule for every gate: assert a non-vacuity count (flips kept, contacts seen, kicks fired).

**Warning signs:** a gate passes unchanged after the constant changes; a RED control needs loosening to stay red; "gated N" drops in a printed summary; a diff that only edits expected numbers.

**Phase to address:** Rescale, as its first plan, before any tuning.

---

### Pitfall 2: Assuming a smaller ball fixes the root shot

**What goes wrong:**
The milestone's headline goal is missed because the size is picked by look, then the slings are left alone.

**[Measured]** The existing root-shot probe on the current table, radius changed only:

| r (m) | bat / r | Root-strip flips that clear | Same, slings removed |
|---|---|---|---|
| 0.20 (today) | 2.5 | 10/139 (7%) | 118/139 (85%) |
| 0.16 | 3.1 | 3/154 (2%) | 122/154 (79%) |
| 0.14 | 3.6 | 3/171 (2%) | 131/171 (77%) |
| 0.12 | 4.2 | 43/196 (22%) | 152/196 (78%) |
| 0.10 | 5.0 | 60/198 (30%) | 125/198 (63%) |
| 0.09 | 5.6 | 40/180 (22%) | 130/180 (72%) |

The probe's sample also shifts with radius (Pitfall 1), so treat the trend as reliable and the exact rows as rough. Two things follow: `r` of 0.14 or more gains nothing, and even at 0.10 the slings are still what blocks most shots.

**Why it happens:**
The gap between bat and sling was sized for the old ball. The shot column narrows with the ball, but a root flip still rises almost vertically into the sling.

**How to avoid:**
- Treat ball size and sling/hinge refit as one change, tuned together.
- Offer hand-play candidates only in roughly `r = 0.09` to `0.12`. Do not spend a playtest round on 0.14 and up.
- Set the acceptance number up front as a share of the no-sling ceiling, not as 100%. Real tables also block the sharpest base backhands (the pending todo says so).
- Report the table above for each candidate build next to the by-hand verdict.

**Warning signs:** a playtest build with only `BALL_RADIUS_M` changed; a size chosen before the slings move; a success criterion of "root shots clear".

**Phase to address:** Rescale.

---

### Pitfall 3: Raw impulses silently scale with 1/r²

**What goes wrong:**
Mass is `π r²`, so any constant stored as an impulse becomes a much larger velocity change.

**[Measured/Code]** with today's constants:

| Constant | r = 0.2 | r = 0.12 | r = 0.1 | r = 0.09 |
|---|---|---|---|---|
| `PLUNGER_MAX_IMPULSE` 1.5 | 11.9 m/s | 33.2 | 47.7 | 58.9 |
| `PLUNGER_MIN_IMPULSE` 0.4 (the "dribble") | 3.2 | 8.8 | 12.7 | 15.7 |
| `NUDGE_IMPULSE` 0.15 and `BALL_SEARCH_IMPULSE` | 1.19 | 3.32 | 4.77 | 5.89 |
| `SLING_MIN_IMPULSE` 0.02 (hit threshold) | 0.16 | 0.44 | 0.64 | 0.79 |

- The threshold moves the *other* way in effect: soft sling hits stop scoring, and `src/render/contact-flash.ts` reuses it, so soft wall hits stop flashing.
- **[Code]** Not affected: bumper, sling and post kicks. They are stored as target speeds and multiplied by `ballMass()`. Cue strength is also normalised by mass. "Fixing" these too would double-correct them.
- **[Code]** Not affected in metres: gravity and linear damping do not depend on mass. **[Measured]** A free ball's per-step travel is identical at every radius. What changes is how it *reads*: the same m/s is twice as many ball-widths per second at half the radius.

**How to avoid:**
- Store all five as speeds (m/s) and multiply by `ballMass()` at the point of use, the way the kick law already does. Do this **at `r = 0.2` first**, as a pure refactor, with the determinism replays proving bit-identical output. Then change the radius.
- Update the worked numbers in the doc comments in the same commit; they are used as evidence by later phases.

**Warning signs:** a tap launches the ball onto the playfield; one nudge crosses the table; slings feel dead on slow hits.

**Phase to address:** Rescale, first refactor plan, before the radius moves.

---

### Pitfall 4: Losing "heavy, not floaty" in the retune

**What goes wrong:**
The flipper feel approved by hand is replaced by one approved by numbers.

**[Measured]** Exit speed of a resting ball flipped off the open proof box, m/s:

| Contact point from hinge | r = 0.2 | r = 0.14 | r = 0.1 | r = 0.09 |
|---|---|---|---|---|
| 0.1 m (root) | 11.3 | 8.8 | 8.6 | 8.3 |
| 0.2 m | 14.0 | 12.6 | 12.7 | 12.5 |
| 0.3 m | 14.5 | 13.8 | 13.3 | 13.3 |
| 0.4 m | 13.1 | 14.0 | 13.0 | 13.0 |

So the bat's real transfer barely changes from mid-bat to tip, and root shots lose about a quarter of their speed. The feel shift is mainly perceptual: at 0.3 m the ball goes from about 36 to about 67 ball-widths per second, and there is more table for it to cross. **[Inferred]** The likely complaint is "too fast / twitchy", not "too weak".

**How to avoid:**
- Tune in this order: impulses to speeds, radius, geometry, then feel. Change `FLIPPER_UP_SPEED`, gravity and damping only if a hand test asks for it, and one at a time.
- Keep v1.0 playable for side-by-side comparison (the deployed build or a tag).
- Make the by-hand check blocking, and repeat it once after the last geometry change. An approval from before the refit does not carry over.
- Do not raise bat mass or torque to compensate for a lighter ball. **[Code]** 500 N·m already exceeds need by about 1700 times.

**Warning signs:** several feel constants changed in one commit; tests updated before anyone has played it; the ball "zips" or is hard to track.

**Phase to address:** Rescale, with a closing re-check at the end of Elements (new geometry changes ball speed and return paths).

---

### Pitfall 5: `addBall()` runs a hidden step of the whole world

**What goes wrong:**
**[Code]** `primeBallCcd()` calls `world.step(FIXED_DT)` inside `addBall()`, with solid contact events suppressed and with no flipper sub-stepping. Today at most one ball exists, so nobody notices. With a live ball:

- **[Measured]** The live ball travels 0.1008 m in the step where another ball is added, against 0.0506 m normally: a visible one-frame lurch.
- **[Measured]** If the live ball's bumper hit falls inside that hidden step, the hit is never reported: no kick, no score (1 of 60 add timings in the probe).
- **[Inferred]** A bat at full speed also sweeps through that step at N = 1, which is the case sub-stepping exists to prevent.

**Why it happens:**
The step was added as a guard for planck.js issue 167. **[Source]** That issue was closed after the reporter concluded "its not a bug with planck"; the cause was contact filtering in their own project. **[Measured]** With priming switched off, first-step wall escapes were 0/33 and head-on balls passing through each other 0/48, at speeds of 10 to 120 m/s and at `r = 0.2` and `0.1`.

**How to avoid:**
- Remove the priming step, keeping those probes as permanent tests with a CCD-off RED control.
- Do it **in the Rescale phase**. **[Code]** The FLIP-04 calibration depends on the post-prime bat angle, so removal shifts seeded results. That cost is already being paid in Rescale and would be a second full recalibration later.
- If it must stay, step only when no other ball is live.

**Warning signs:** the ball in play hiccups when a ball is served; a kick goes missing only during multiball.

**Phase to address:** Rescale (removal). Multiball verifies with a "live ball trajectory is unchanged by an `addBall` elsewhere" test.

---

### Pitfall 6: Single-ball assumptions in `GameSession`

**What goes wrong:**
**[Measured]** With today's session, a second ball that reaches the bottom stays there for good: state `playing`, 0 drains, the ball parked at (1.45, 6.19).

**[Code]** The places that assume one ball:

| Where | Assumption | Two-ball failure |
|---|---|---|
| `onEvent` | only `active` can drain | the other ball is never removed |
| `drained` (one slot) | one drain per step | two balls draining on one step: one is lost |
| `service()` | a drain ends the ball | the first multiball drain ends the turn with a ball still up |
| `"bonus"` state | no ball on the table | flippers cut while a ball is in play |
| `serveBall()` | a serve is a new ball | used for a replacement ball, it wipes bonus counters, inlane flags and tilt, and re-arms the skill shot and save |
| `BallSave.update(activeBallX)`, `trySave` | the save follows one ball | the second ball is unprotected, or the timer starts from the wrong ball |
| `ballSearch()` | watches `active` only | a second stuck ball hangs a tilted game |
| `restSteps`, plunger `ballId` | one ball in the lane | wrong ball launched, hint wrong |
| `onNudge` | applies to every ball | also shoves a ball held in the saucer |
| `onStart()` | table is empty | a leftover ball leaks into the next game |

**Why it happens:** the code documents "at most one ball ever exists" as a guarantee, and later features were built on it.

**How to avoid:**
- Introduce one ball ledger: each tracked id is `plunger`, `inPlay` or `held`. Everything above reads it.
- Assert the invariant each step in tests and soaks: `world.getBalls().length === ledger.size`, `bonus` implies no ball in play, `game-over` implies an empty table.
- Drains go into a fixed-size list, processed in ascending id order.
- Split "new ball for the player" (`serveBall`) from "another ball on the table" (`feedBall`). Only the first resets per-ball state.
- Land the ledger as a refactor **with one ball**, with both determinism replays bit-identical, before any second ball exists.

**Warning signs:** new code reading `activeBallId` or `getBalls()[0]`; a boolean such as `isMultiball` used in place of a count; the bonus screen appearing over a moving ball.

**Phase to address:** the ledger refactor belongs in Elements, where the saucer first makes "held" a real state. Multiball then only adds a count.

---

### Pitfall 7: Undefined answers for a held ball when the turn ends

**What goes wrong:**
Tilt, drain, game over and restart each meet a locked ball with no rule, so the game hangs with nothing in play or leaks a ball. **[Source]** The Mission Pinball Framework docs warn about exactly this: a wrong lock/replace setting can leave "no balls active on the playfield" and the game stuck.

**How to avoid:** write the policy before coding. Suggested defaults **[Inferred]**:

| Event | Suggested rule |
|---|---|
| Ball captured for a lock | hold it, then feed one replacement to the plunger; the ball number does not change |
| Ball in play drains, one ball locked | the turn ends as normal; the lock is remembered as a count and shown as lit on the next ball |
| Tilt with a locked ball | the turn is over when the *in-play* ball drains; the locked ball does not need to drain; the lock is kept |
| Tilt with a ball in a mission hold | eject it so it can drain (flippers dead) |
| Tilt during multiball | both balls must drain or be searched before the turn ends |
| Last ball lost with a lock | game over; clear the lock and remove the body |
| Start pressed | assert an empty table, clear locks, missions and targets |

- Choose between keeping a physical body in the saucer across turns and remembering the lock as a number. The number is simpler: no body to nudge, hit, search or leak.
- Table-test every row against every state (`playing`, `tilted`, `bonus`, `game-over`) times 0, 1 and 2 balls.
- Add a liveness watchdog to the soak: from any state, with the flippers idle and Space pressed periodically, the game reaches game over within a bounded number of steps.

**Warning signs:** the plan says "handle tilt" with no table; any state where no ball is in play, none is on the plunger and no timer is running.

**Phase to address:** decided in the Elements discussion (mission hold) and the Multiball discussion (lock); enforced by the watchdog in both.

---

### Pitfall 8: Gaps that change meaning, and new traps

**What goes wrong:**
Every clearance was chosen around a 0.4 m ball. A smaller one passes where it was blocked and stops where it used to roll.

- **[Measured]** Dead-bat drops still in play after 40 s: 6 of 150 at `r = 0.2`, 25 at 0.12, 19 at 0.1, 23 at 0.09. Nearly all sit in the hinge pockets near (0.70, 5.32) and (2.20, 5.32). That is the same pocket 06.2 worked around; it gets about four times worse. (The probe holds the bats at rest with no keys pressed.)
- **[Measured]** The mean drain time of those drops halves, from 4.1 s to about 2.1 s. **[Code]** The tip gap of about 0.46 m is 1.15 ball-widths today and 2.3 at `r = 0.1`, so the centre drain becomes brutal unless the hinges move inward.
- **[Code]** `BUMPER_RADIUS_M` is `1.1 * BALL_RADIUS_M`, so the bumpers shrink with the ball and the cluster opens up. Arc tessellation, the drain trigger depth, the chute-exit line and the soak's spawn filter also follow the radius.
- **[Code]** `PLUNGER_REST` (y 6.2) is `HEIGHT_M` minus the old radius. A smaller ball is served in mid-air, falls and bounces.
- **[Code]** Lane widths, the inlane passage, the post radius (0.09) and the trough gaps are plain literals that will not follow.
- New elements add new corner pairs: target bank to wall, saucer lip to guide, and the top edge of a standing target, which can hold a ball.

**Why it happens:** v1.0's history repeats: 06.1, 06.2 and 06.3 were all geometry problems fixed one spot at a time.

**How to avoid:**
- Generate a gap table from `resolve()`: every pair of solid supports closer than some bound, classified as *closed* (`< 2r`), *forbidden* (between `2r` and `2r + 0.05`) or *open*. Fail the build on a forbidden gap. This turns the comment-only "Rule 1" and "Wedge rule" in `spec.ts` into a test.
- Express intent in the spec as ball-widths (`lane = 2r * k`), so the next size change moves everything.
- Trap sweep as a gate: a grid of rest positions plus seeded drops, with live bats, dead bats, targets up and targets down. Zero stuck.
- Reserve space for the bank, saucer and spinner during the refit, even if they are built later, so Elements does not reopen the geometry.
- Extend ball search to live play as a safety net **[Inferred]**: a ball still for several seconds outside the plunger, not held, with no flipper key down. The key test is what separates a trap from a cradle. **[Code]** Today search runs only while tilted.

**Warning signs:** a fix that moves one vertex; clearances quoted in metres rather than ball-widths; the forbidden list growing when an element is added.

**Phase to address:** Rescale (gap test, trap sweep, reserved space); Elements re-runs both.

---

### Pitfall 9: Drop targets: raising onto a ball, and the `setSensor` trap

**What goes wrong:**
- **[Measured]** `fixture.setSensor(true)` on a target supporting a sleeping ball leaves the ball hanging in the air, asleep, for good. Planck wakes the fixture's own (static) body, not the ball. `setSensor(false)` under a sleeping ball likewise leaves the two overlapped. A resting ball falls asleep after about 60 steps.
- **[Measured]** `destroyFixture()` and `setFilterData()` with a zero mask both work: the ball wakes and falls.
- **[Measured]** Raising a target through a ball does not launch it (peak speed 0) but shoves it up to about one radius in a single step, toward whichever side its centre is on. That can push it *behind* the bank, and a one-step jump of that size can trip swept containment as a false escape.
- **[Code]** `getBoundarySegments()` and `getElements()` are static. Soaks and drawing would go on treating a dropped target as a wall.

**How to avoid:**
- Toggle targets with the filter mask, never `setSensor`. Pin the choice with the sleeping-ball test. (`setFilterData` keeps the fixture and its order, so it is the safer of the two for replays.)
- Raise only when clear: if any ball's disk overlaps a target's swept area, defer the reset and re-check each step. Bound nothing by a timeout; the ball always leaves or gets searched.
- Reset per bank as one action, a fixed number of steps after completion, so a ball still touching the last target has gone.
- Close the space behind the bank, or make sure a ball there can roll out.
- Score on the down edge only. Two targets struck on one step both count; bank completion fires once.
- Make the containment boundary query aware of target state, or test targets with a dedicated check.

**Warning signs:** a ball motionless in open space; a soak "escape" at the moment of a reset; a bank that never resets while a ball is parked near it.

**Phase to address:** Elements.

---

### Pitfall 10: Saucer capture that misses fast balls or re-catches its own eject

**What goes wrong:**
- **[Measured/Code]** At 14 m/s a ball moves about 0.12 m per step, so its centre is inside a 0.12 m-radius saucer for only about two steps. A rule that needs the centre inside for several steps, or that needs a low speed, feels like the saucer rejects good shots.
- **[Code]** Sensors report only when an overlap *begins*. A ball ejected but still overlapping never re-triggers, and one that rolls straight back does. Both are bugs, in opposite directions.
- **[Code]** `PhysicsWorld` has no way to hold a ball. Zeroing velocity from a service step each tick lets gravity move it slightly every step, and a held ball still takes nudge impulses and hits from the other ball.
- **[Source]** Real tables have the same failure: ejects bouncing off a post straight back into the hole.

**How to avoid:**
- Decide capture on begin-overlap plus a speed limit set from *measured* shot speeds, with a rim that slows the ball. Aim for a target such as "at least 90% of on-line shots at typical flip speed are caught", tested over a grid of speeds and offsets.
- Add an explicit hold and release to the adapter interface, giving the exact release velocity. Between hold and release the ball ignores nudges and contacts.
- After an eject, ignore that ball until it has fully left *and* a minimum number of steps has passed. Both, not either.
- Sweep the eject: with small variations in velocity and bats idle, it must reach a flipper, must not return to the saucer and must not go straight down the drain.
- Decide what happens when a second ball arrives at an occupied saucer.
- Count hold time in steps, never wall-clock.

**Warning signs:** capture works in the debugger but not on hard shots; the ball "stutters" on the lip; the same mission starts twice.

**Phase to address:** Elements.

---

### Pitfall 11: Two balls in the plunger lane

**What goes wrong:**
**[Measured]** in today's 0.5 m chute:

- `r ≤ 0.125`: two balls sit *side by side* on the floor. Launching one works and leaves the other behind.
- `r = 0.14`: they settle diagonally.
- One on top of the other (every size): launching the lower ball passes its momentum to the upper one. The lower climbs about 1.3 m and falls back; the upper leaves. If the session launched `activeBallId`, the wrong ball is now in play.
- Serving onto an occupied spot does not explode; it stacks the balls silently.

**How to avoid:**
- Narrow the chute to between `2r + 0.05` and well under `4r`, so balls can only stack.
- Never feed the plunger while a ball is in `PLUNGER_ZONE` or falling in the chute; queue the feed.
- After a launch, let the ledger follow whichever ball leaves the chute.
- Start multiball by ejecting the locked ball from the saucer while the other is already in play, so the plunger is not needed.
- Consider a one-way gate at the chute top so a ball in play cannot fall back in. **[Code]** The chute is currently open at the top.

**Warning signs:** "Hold Space to launch" shows with a ball already in play; a full plunge gives a weak dribble.

**Phase to address:** chute width in Rescale; feed queue in Multiball.

---

### Pitfall 12: Mission state that cannot finish, or never ends

**What goes wrong:**
An objective needs a shot the current state makes impossible, or a mission survives into the next ball or game. **[Inferred]** unless tagged.

- *Unreachable:* "complete the bank" while the bank is waiting to reset; "hit the saucer" while it is lit for lock instead; a side whose shot the refit made unmakeable.
- *Same shot, two meanings:* the saucer both starts missions and locks balls. Without a priority rule one of them silently wins.
- *Stacked timers:* a mission timer, the ball save and the multiball window all running, with a saucer hold in the middle eating the mission's time.
- *Leaks:* **[Code]** the codebase already has two reset scopes that differ. `resetLights()` is called from `main.ts` on start, not by the session, and rollover lights persist across balls while bonus counters do not. Each new piece of state needs a declared scope.
- *Best rank and high score:* **[Code]** the stored score key is `flippers.hiscore.v1`. If missions and jackpots raise typical scores a lot, old records become trivial; if the rescale lowers them, they become unbeatable.

**How to avoid:**
- Missions are data; one pure engine runs them. A test enumerates every mission and drives each to complete, time-out, drain, tilt and game over, asserting the state returns to idle each time.
- Prove reachability in the simulator: for every element a mission can ask for, some seeded flip from either bat hits it at a minimum rate. A mission using an unreachable element fails the build.
- A single declared table of state lifetimes: *step*, *ball*, *game* or *stored*. One `resetFor(scope)` in the session clears them, so nothing depends on `main.ts` remembering.
- One mission at a time. Timers pause while a ball is held, on the plunger or in the bonus, and count steps.
- Define saucer priority in one function, for example: multiball ready, then lock lit, then start mission, then a plain award.
- Decide once whether the score economy changed enough to start a `v2` high-score key.

**Warning signs:** `if (mission === "...")` outside the engine; a mission that can only be ended by draining; a second game that starts with a lamp lit.

**Phase to address:** Missions. The reachability test needs the refit and Elements geometry final first.

---

## Moderate Pitfalls

### Pitfall 13: One pending kick and one cooldown per kicker

**[Code]** Each kicker has one `pendingBall` and one `armedAtStep`. **[Measured]** Two balls striking bumper 202 together: one is kicked at 5.4 m/s and scores 1,000, the other drifts off at 1.0 m/s with nothing. The ball feels dead on a live bumper. Key the cooldown per ball (two slots is enough) and queue a kick per ball. The same applies to sensor cooldowns: `SENSOR_REARM_STEPS` is 30, so a second ball through a lane within 0.25 s does not count. **Phase:** Multiball.

### Pitfall 14: Determinism that depends on insertion order

**[Measured]** The same two-ball script replays identically, but adding the two balls in the other order gives a completely different game within 300 steps. **[Source]** Box2D bases simulation order on creation order. So:

- Which ball is added first must come from simulation state, never from render timing, audio or DOM callbacks.
- **[Code]** `removeBall` swap-removes, so array index is not identity. Always look up by id and iterate in a defined order when the order affects rules.
- The 60/120/144 Hz replay must actually contain a lock, a multiball start, a ball-to-ball contact and a jackpot, and must assert that it did. A key script tuned for the old table may drain early and still "match". **[Measured]** At `r = 0.12`, three of the existing game and presentation replays failed outright because their scripts no longer play the same game.

**Phase:** Rescale re-scripts the replays; Multiball extends them.

### Pitfall 15: Sub-step count and fast-ball sensor misses

- **[Measured]** The flip sub-step count rises from 2 to 3 for `r ≤ 0.12`, and the cap follows the radius (**[Code]** 4 today, about 8 at `r = 0.1`). The doc comments and `substep.test.ts` say 2 and 4. Cost is small (Performance Traps).
- **[Measured]** A line sensor is checked once per step, so a fast ball can jump it. Misses start between 40 and 60 m/s at `r = 0.2`, and between 25 and 30 m/s at `r = 0.1`. Normal play peaks near 16 m/s, so there is margin, but about half what there was. An unscaled plunger (47 m/s, Pitfall 3) would skip rollovers.
- **[Measured]** With CCD off, sub-stepping alone no longer holds at `r = 0.1`. With CCD on, it does. The *isolation* proof needs re-aiming; do not read it as a gameplay tunnel.

**Phase:** Rescale. Keep a test that peak play speed stays below about half the miss speed.

### Pitfall 16: Spinner exploits

**[Inferred]**, with one code fact: **[Code]** a full plunge rides the top arc and drops down the left orbit. A spinner in that lane would pay on every plunge, and as the first switch it would *disarm the skill shot*, because any switch other than the lit rollover ends it.

- Put the spinner in the other orbit, or ignore it until the skill shot is resolved.
- Make it a sensor: it reads ball speed and never pushes the ball. No energy can come from it.
- Set spins from the crossing speed with a hard cap, decay them on the step clock, and score per spin. A second pass sets the spin to the higher value rather than adding.
- Require a full crossing, so a ball rocking on the line scores once.
- Bound points per second in a test, and compare them with a jackpot.

**Phase:** Elements.

### Pitfall 17: Ball save during multiball

**[Inferred]** Common failures: the save re-arms on every feed and becomes endless; one save covers two drains or none; it returns a ball to the plunger while the other needs the flippers; it keeps multiball alive so jackpots can be farmed. **[Source]** MPF models this as a separate, timed multiball save that starts with multiball. Use a separate short window with a fixed number of returns; re-feed from the saucer or an auto-launch, not a manual plunge; and end multiball for good when one ball remains after the window. **[Code]** `trySave()` accepts only the active ball, so the center-post kickback ignores the second ball until it is changed. **Phase:** Multiball.

### Pitfall 18: Jackpot and mission farming

**[Inferred]** Watch for: one easy repeatable shot being the best strategy; a jackpot that re-lights itself from the same spot; bumper objectives completing while the player does nothing; locks relit at once after multiball. Require a different shot between jackpots, re-lock with rising cost, and run a scripted "do nothing" and "spam one shot" bot, asserting that neither beats a simple aimed-play bot. **Phase:** Missions sets the point budget; Multiball checks it.

### Pitfall 19: Cue overload in the 16-voice pool

**[Code]** The per-kind caps of the 18 existing cues already add up to 32, twice the pool. When it is full, the *oldest* voice is stolen, with no priority. The longest and most important sounds (fanfares, a jackpot) are usually the oldest, so bumper chatter would cut them off. `CueQueue` also drops the *newest* cue on overflow.

- Add a priority to each recipe: steal the lowest priority first, then the oldest. Add it before the new cues.
- Keep new cue kinds few; reuse one "award" figure at different pitches.
- One headline sound at a time: jackpot over mission complete over target.
- The per-spin spinner tick needs a cap of 1 or 2.
- Test: with both balls in the bumpers, a jackpot plays to its end.

Shake, flashes and particles need the same treatment. **[Code]** Particle capacity is fixed at 160. Keep reduced motion and the flash limits intact during multiball.

**Phase:** Elements for priority; Multiball for the stress test.

### Pitfall 20: HUD overload and no idea what to shoot

- **[Code]** There is one status line with a strict priority order and a 1.5 s hold. Mission, progress, timer, rank, lock and jackpot all want it.
- **[Code]** Its width is reserved for 23 characters, measured once at boot to choose side or bar layout. A longer string clips, or puts the panel over the table: the exact 06.4 problem.
- **[Code]** The v1.0 audit lists the bar as unmeasured at 320 to 345 px, with row 2 overflowing at 7-digit scores. Missions will make 7-digit scores normal.
- **[Code]** The line is an `aria-live` region. A countdown there would be read out every second.
- **[Inferred]** Players look at the ball, not the panel. Text alone will not teach the rules.

**How to avoid:** guide on the playfield first (a lit arrow at the shot, one colour for "shoot this", at most two lit goals), and use text only to name it. Give mission progress its own fixed-height row with a tested character budget, and keep it out of the live region except on start and finish. Measure at 320, 345 and 375 px with worst-case strings before approval. Ask someone new to play and say what they should shoot for.

**Phase:** Missions, with a UI contract first.

## Minor Pitfalls

- **Survivor stutter on a drain.** **[Code]** Interpolation pairs balls by index, and `removeBall` swaps the last ball into the gap, so the surviving ball is drawn un-interpolated for a frame. Pair by id. *Multiball.*
- **"Ball N" during multiball.** The counter must not move when a ball is locked or fed. *Multiball.*
- **Observer cues fire on every drain.** **[Code]** The drain sound and apron flash key on `getDrainCount()`. A first multiball drain should sound lighter than losing the ball. *Multiball.*
- **Give-up cue in the wrong place.** Known v1.0 item (06.2 WR-01); a second ball makes it more visible. Fix it with the ledger work. *Elements.*
- **Skill shot calibration.** **[Measured]** Nine skill-shot tests fail at the new radius: the hold-to-lane mapping is part of the plunger tune. Re-derive it last. *Rescale.*
- **Collision kinds.** **[Code]** Anything that is not a ball or flipper is typed `ball-wall`. Branch on `elementKind`, and add the new kinds to every consumer (flash, lamps, cues, draw) in one commit. *Elements.*

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Change `BALL_RADIUS_M` and patch tests until green | a playable build in an hour | gates that prove nothing (Pitfall 1) | throwaway size-picking builds only |
| Put a compensating density on the ball instead of storing speeds | one-line fix for impulses | hides mass from every later calculation | never |
| `isMultiball` flag beside `activeBallId` | fast first demo | every rule grows a branch; drains get lost | never |
| Mission logic inside `GameSession` | no new module | the 1,027-line session becomes the bottleneck and the review hot spot | never |
| Build missions before the geometry is final | visible progress | shots and reachability redone | never (already decided) |
| Leave review findings "info, deferred" | the phase closes | v1.0 ended with 28 open rows and six extra phases | only with a named phase that will take them |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Collision bus to world | changing targets or balls inside a listener | record in the listener, act in `service()` (existing rule) |
| `onPostStep` order | adding a third service with an unstated order | fix and document it: dispatch, reactive, elements, missions, session, then presentation |
| `applyImpulse` | passing speeds from tuning directly | multiply by `ballMass()`; or add a `kickTo` helper |
| `RuleHooks.onSwitch` | new kinds end the skill shot or are missed by bonus and missions | decide per kind: ends the skill shot? counts for bonus? counts for missions? |
| `localStorage` | best rank stored without validation | same guarded, canonical, versioned form as `high-score.ts` |
| Presentation getters | the sim starts reading a counter meant for display | keep them read-only; the presented and bare replays must match |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Worrying about physics cost | time spent optimising the wrong thing | **[Measured]** a step with rules costs about 0.06 ms with one ball, 0.06 to 0.08 with two (p99 under 0.6 ms, desktop, Node) | not at two balls |
| Redrawing targets and lamps with gradients or blur each frame | frame drops only in multiball | bake sprites for up, down and lit states; keep the renderer's no-`shadowBlur`, no-allocation rule | effects peak with two balls in the bumpers |
| Re-baking the static layer when a target drops | a hitch on every hit | targets are dynamic sprites, not part of the static bake | immediately |
| Per-event allocation in missions | GC pauses | reuse the pooled-record pattern | long sessions |
| Catch-up steps after a stall | a burst of cues at once | existing 250 ms clamp; coalesce cues per frame | tab refocus in multiball |

60 fps was not measured here. Measure it in the browser at the worst moment (both balls in the bumpers, a jackpot, bar layout, high DPI).

## Security Mistakes

Little new attack surface: no server, accounts or input beyond keys.

| Mistake | Risk | Prevention |
|---------|------|------------|
| Trusting a stored best rank | a bad value crashes boot or shows nonsense | range-check against the ladder; fall back silently |
| Writing mission text with `innerHTML` | needless injection path | `textContent` only, as now |
| Ripped rank or mission names | copyright problem for a portfolio piece | original names, checked in review |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Ball too small to follow | the table feels random; worse on narrow windows, where everything shrinks | check on-screen ball size in bar layout; add contrast or a trail before enlarging it |
| Saucer hold too long | the game keeps stopping | short holds (about 0.5 to 1 s) **[Inferred]**, skippable like the bonus |
| Rank lost at game over with no record | progress feels pointless | show rank earned and best rank on the game-over screen |
| Multiball starts with no warning | the player loses a ball at once | a clear cue, a short delay and a visible save |
| Reward text covers the ball | drains blamed on the HUD | never over the lower third |
| Everything lit | nothing stands out | at most two lit goals |

## "Looks Done But Isn't" Checklist

- [ ] **Rescale:** every RED control is red at the *new* radius, not just every gate green.
- [ ] **Rescale:** feel approved by hand *after* the last geometry change, at 60 and 144 Hz.
- [ ] **Rescale:** root-strip clearance reported against its no-sling ceiling.
- [ ] **Rescale:** no literal 0.2 radius left in tests, harness or comments.
- [ ] **Drop targets:** a sleeping ball on a target falls when it drops; a ball in the way delays the reset.
- [ ] **Saucer:** hard shots are caught; the eject never comes straight back and never goes straight to the drain.
- [ ] **Spinner:** a full plunge still leaves the skill shot alive.
- [ ] **Missions:** each one tested to completion, time-out, drain, tilt and game over; a second game starts clean.
- [ ] **Lock:** tilt, last-ball drain and restart with a ball locked.
- [ ] **Multiball:** both balls draining on the same step; one draining while the other is held.
- [ ] **Multiball:** the determinism script contains a lock, a ball-to-ball hit and a jackpot, and asserts it.
- [ ] **Multiball:** the soak runs two balls. **[Code]** `soak.ts` checks only `getBalls()[0]` today.
- [ ] **HUD:** measured at 320, 345 and 375 px with the longest mission text and an 8-digit score.
- [ ] **Audio:** the jackpot is not cut off by bumpers.

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Vacuous gates found late | HIGH | freeze features, re-prove every control, re-run every phase's gates |
| Ball size regretted after Elements | HIGH, or MEDIUM with a spec in ball-widths | change the constant, run the gap test and trap sweep, repeat the hand check |
| Feel rejected at the end | MEDIUM | compare with v1.0 side by side; revert constants one at a time |
| Single-ball code found in Multiball | MEDIUM | stop and land the ledger as a one-ball refactor first |
| Soft-lock after release | LOW | live ball search frees it; then fix the geometry |
| Mission leak | LOW | add the state to the lifetime table and `resetFor` |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| 1 Vacuous gates | Rescale, first | RED controls red at the new radius; test triage table |
| 2 Root shot not fixed by size | Rescale | clearance share per candidate, slings refitted |
| 3 Raw impulses | Rescale, before the radius | bit-identical replay at `r = 0.2` after the refactor |
| 4 Feel lost | Rescale; re-check after Elements | blocking hand check against v1.0 |
| 5 Hidden step in `addBall` | Rescale | live trajectory unchanged by an `addBall` |
| 6 Single-ball session | Elements (ledger) | one-ball replay bit-identical; ledger invariant each step |
| 7 Held ball at turn end | Elements and Multiball discussions | state-by-event test table; liveness watchdog |
| 8 Gaps and traps | Rescale; re-run in Elements | gap test; zero stuck in the trap sweep |
| 9 Drop-target toggling | Elements | sleeping-ball and blocked-reset tests |
| 10 Saucer capture | Elements | capture grid; eject sweep |
| 11 Two in the chute | Rescale (width), Multiball (queue) | two-ball chute test |
| 12 Mission state | Missions | every mission times every ending; reachability |
| 13 Shared kicker slot | Multiball | two balls on one bumper both kicked |
| 14 Insertion order | Rescale, Multiball | non-vacuous 60/120/144 Hz replay |
| 15 Sub-steps, sensors | Rescale | peak speed against miss speed |
| 16 Spinner | Elements | points-per-second bound; skill shot survives |
| 17 Multiball save | Multiball | bounded returns |
| 18 Farming | Missions, Multiball | scripted bots compared |
| 19 Cues | Elements, Multiball | priority steal; jackpot completes |
| 20 HUD and guidance | Missions (UI contract) | measured widths; a new player can name the goal |

**Process warnings from v1.0:** the six inserted phases came from geometry fixed one spot at a time, HUD layout, and review findings left open. Give each phase a fixed number of review rounds, close info-level rows in the same phase, and plan one re-verification at the end of the milestone.

**Phases that need deeper research when planned:** Rescale (refit geometry) and Elements (hold/release API, saucer rim shape). Missions needs a design discussion rather than research. Multiball is mostly policy once the ledger exists.

## Gaps

- Refit geometry was not explored; the measurements use the current table with only the radius changed.
- Two balls cradled on one raised bat were not usefully tested: the probe's balls rolled off. Two balls launched together from one bat behaved normally (exit speeds within about 15% of the single-ball case).
- 60 fps, audio and layout were not checked in a browser.
- The hold/release mechanism inside Planck was not prototyped.
- Exploit and guidance advice is design judgement, not evidence. The searches found little on tilt with locked balls or stuck-reset rules.
- In the scratch copy, one particle test also failed at the original radius, most likely a 5 s timeout under load. It is excluded from the counts above and was not investigated.

## Sources

- Project code at HEAD `2b217ec`: `src/physics/planck-world.ts`, `src/physics/constants.ts`, `src/table/spec.ts`, `src/table/resolve.ts`, `src/game/game-session.ts`, `reactive-elements.ts`, `tuning.ts`, `ball-save.ts`, `src/control/plunger-controller.ts`, `src/app/cue-queue.ts`, `src/audio/voice-pool.ts`, `recipes.ts`, `src/render/interpolate.ts`, `src/ui/hud.ts`, `index.html`, `src/harness/*`, `src/sandbox/main.ts` (HIGH)
- Project history: `.planning/RETROSPECTIVE.md`, `.planning/milestones/v1.0-MILESTONE-AUDIT.md`, `.planning/todos/pending/2026-11-24-rescale-bat-to-ball-for-root-shots.md` (HIGH)
- Planck 1.5.0 distributed source, `setSensor`, `setFilterData`, `refilter`, `solveWorldTOI` (HIGH)
- [planck.js issue 167](https://github.com/piqnt/planck.js/issues/167): closed; the reporter found it was not a Planck bug (HIGH)
- [Box2D simulation docs](https://box2d.org/documentation/md_simulation.html): simulation order follows creation order. These describe v3; Planck follows 2.4, so only the general principle is used, backed by the measurement in Pitfall 14 (MEDIUM)
- [MPF multiball_locks](https://missionpinball.org/latest/config/multiball_locks/) and [multiball with a traditional ball lock](https://missionpinball.org/latest/game_logic/multiballs/multiball_with_traditional_ball_lock/): stuck game with no ball in play; balls in play unchanged by a lock (MEDIUM)
- [MPF multiballs](https://missionpinball.org/latest/config/multiballs/): timed save that starts with multiball (MEDIUM)
- [Pinside saucer thread](https://pinside.com/pinball/forum/topic/pulling-my-hair-out-video-to-issue?hl=boat): an eject bouncing back into the hole; seen in a search summary, not read in full (LOW)

---
*Pitfalls research for: adding rescale, targets, missions and multiball to a shipped browser pinball game*
*Researched: 2026-12-22*
