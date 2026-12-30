/**
 * HMR-tunable game-rule numbers (Phase 4).
 *
 * The rules twin of `src/physics/constants.ts`: every value that decides how the
 * table reacts and scores lives here, as a plain exported const, so Vite HMR
 * re-applies an edit instantly during the by-feel pass ("change a number, feel
 * it"). Engine-agnostic: plain numbers only, no engine import. Every value is
 * documented with where it came from.
 */

import { BALL_RADIUS_M, V1_BALL_RADIUS_M, ballMass } from "../physics/constants";
import type { Vec2 } from "../physics/types";

/**
 * Bumper kick target (m/s): on the trigger step the ball's outward speed along
 * bumper-center -> ball-center is raised to this value; the tangential velocity
 * is kept, and a ball already leaving faster is not slowed (R1).
 *
 * Probe-bounded on the real table (04-RESEARCH R1): 5.5 / 4.5 m/s kicks kept
 * every seeded ball draining with dead flippers and peaked at 7.47 m/s, while
 * 7 / 6 m/s trapped 3 of 12 balls in the bumper cluster. Restitution alone
 * cannot add energy (Planck mixes restitution by max, with a 1 m/s velocity
 * threshold), so the pop has to be an applied impulse.
 */
export const BUMPER_KICK_SPEED = 5.5;

/**
 * Per-element re-arm cooldown, in FIXED steps (6 steps = 50 ms at 120 Hz),
 * never wall-clock. One touch produces a post-solve event every step it
 * persists, a zero-impulse TOI duplicate on the first step and up to 4 sub-step
 * repeats while a flipper moves; the cooldown collapses that burst into one
 * trigger, like a real coil recycling (R3). A ball resting on a bumper is
 * re-kicked every cooldown, which throws it clear.
 */
export const KICKER_REARM_STEPS = 6;

/**
 * Points per distinct bumper touch. An original, conventional magnitude (not
 * copied from any table; assumption A1, cosmetic).
 */
export const BUMPER_POINTS = 1000;

/**
 * Slingshot kick target (m/s): on a face hit the ball's speed along the kick
 * face's outward normal is raised to this value; the tangential velocity is
 * kept and a ball already leaving faster is not slowed (R2, same law as the
 * bumper). Probe-bounded together with BUMPER_KICK_SPEED (04-RESEARCH
 * Pitfall 4): 5.5 / 4.5 m/s kept all 12 seeded drops draining, peak 7.47 m/s.
 */
export const SLING_KICK_SPEED = 4.5;

/**
 * Slowest hit that counts as a real strike, as the velocity change (m/s) the
 * contact gives the ball: about 0.16 m/s. Contact flashes use it too.
 *
 * Written as the v1.0 impulse (0.02 kg·m/s) over the v1.0 ball's mass, and it
 * stays a division: a rounded decimal would not convert back to exactly 0.02,
 * and a hit right at the threshold would score differently from v1.0.
 */
export const SLING_MIN_SPEED = 0.02 / ballMass(V1_BALL_RADIUS_M);

/**
 * `SLING_MIN_SPEED` as a solver normal impulse (kg·m/s) on the shipped ball,
 * the form a collision event reports. Derived, never tuned: change the speed.
 * On the 0.2 m ball it is 0.02, above the probed rolling contact on the face
 * (0.0015 per step) and a ball resting on a bumper (0.0048), below a 1 m/s-class
 * hit (0.0393), so only a real strike kicks (04-RESEARCH Pitfall 2).
 */
export const SLING_MIN_IMPULSE = SLING_MIN_SPEED * ballMass(BALL_RADIUS_M);

/**
 * Maximum distance (m) from the contact point to the kick-face segment for a
 * slingshot contact to fire. Planck reports a contact about 0.01 m outside the
 * side the ball touches, so 0.05 m accepts every hit on the face (R2).
 *
 * The distance is measured to the nearest point of the face, its ends included,
 * so the inner face kicks as well within about 0.049 m of the right corner, along
 * the kick face's normal. The inlane face never does: the ball's center must also
 * lie in front of the kick face's line (the user's decision of 2026-12-23,
 * R1-WR-05). The cases in `reactive-elements.test.ts` pin both.
 */
export const SLING_FACE_TOL = 0.05;

/**
 * Points per slingshot kick. An original, conventional magnitude (assumption
 * A1, cosmetic).
 */
export const SLING_POINTS = 500;

/**
 * Per-sensor re-arm cooldown, in FIXED steps (30 steps = 0.25 s at 120 Hz),
 * for rollovers and inlanes (R3). Sensors already fire once per overlap begin,
 * so this only guards a ball rattling on the line from double-scoring.
 */
export const SENSOR_REARM_STEPS = 30;

/**
 * Points per top-rollover pass. An original, conventional magnitude
 * (assumption A1, cosmetic).
 */
export const ROLLOVER_POINTS = 1000;

/**
 * Bonus when all three top rollovers are lit; the three lights then reset
 * (R4/R12, assumption A1).
 */
export const ROLLOVER_BANK_BONUS = 10000;

/**
 * Points per inlane pass. Inlanes score but do not light (assumption A1/A7).
 */
export const INLANE_POINTS = 2000;

// ---------------------------------------------------------------------------
// Nudge (R9, GAME-03)
// ---------------------------------------------------------------------------

/** A nudge direction, one per nudge key (KeyX, Period, ArrowUp). */
export type NudgeDir = "left" | "right" | "up";

/**
 * Velocity change (m/s) an accepted nudge gives every live ball: about 1.19 m/s,
 * enough to save an outlane drift, small enough not to become free ball control
 * (R9, assumption A3, by-feel). It is applied through `applyImpulse` as this
 * speed times the ball's mass (velocity only, never a position write, so a nudge
 * can never teleport the ball or carry it through a wall).
 *
 * Written as the v1.0 impulse (0.15 kg·m/s) over the v1.0 ball's mass, and it
 * stays a division: a rounded decimal would not convert back to exactly 0.15, and
 * `v1-speeds.test.ts` checks that it does, so that the speed stays v1.0's.
 */
export const NUDGE_SPEED = 0.15 / ballMass(V1_BALL_RADIUS_M);

/**
 * Minimum gap between accepted nudges, in FIXED steps (30 steps = 0.25 s at
 * 120 Hz), never wall-clock. A nudge inside the window does nothing (spam guard,
 * T-04-14); the accumulating tilt meter punishes sustained shaking.
 */
export const NUDGE_COOLDOWN_STEPS = 30;

/**
 * Unit direction of the impulse each nudge key gives the ball, in playfield
 * coordinates (+x right, +y down-table). Reaction model (assumption A2):
 * shoving the cabinet left throws the ball RIGHT relative to the playfield
 * (KeyX -> +x), shoving right throws it left (Period -> -x), and a forward shove
 * throws it up-table (ArrowUp -> -y). Flip a sign here if it feels backwards.
 */
export const NUDGE_DIRS: Readonly<Record<NudgeDir, Vec2>> = {
  left: { x: 1, y: 0 },
  right: { x: -1, y: 0 },
  up: { x: 0, y: -1 },
};

// ---------------------------------------------------------------------------
// Tilt (R10, R11, GAME-03)
// ---------------------------------------------------------------------------
//
// An accumulate-and-decay meter, counted in fixed steps (never a wall clock).
// Worked numbers with these defaults and the 30-step nudge cooldown (decay
// 0.5 * FIXED_DT per step, so 0.125 per 30 steps): nudges 30 steps apart give
// levels 1.0, 1.875, 2.75 (the 3rd WARNS), then 3.625 (the 4th TILTS). One
// nudge every 240 steps (2 s) decays fully between nudges and peaks at 1.0, so
// it never warns. Assumption A4, by-feel at the 04-07 human check.

/** Meter level each accepted nudge adds. */
export const TILT_NUDGE_COST = 1.0;

/** Meter decay per second, applied per fixed step as TILT_DECAY_PER_S * FIXED_DT. */
export const TILT_DECAY_PER_S = 0.5;

/**
 * WARNING fires on the rising edge of level >= this (inclusive). Three rapid
 * nudges warn, matching the factory "3 actuations" warning default (R10).
 */
export const TILT_WARNING_LEVEL = 2.0;

/** TILT fires at level >= this (inclusive): a fourth rapid nudge tilts. */
export const TILT_LEVEL = 3.0;

/**
 * How long, in FIXED steps, the HUD shows WARNING after a warning edge
 * (120 steps = 1 s at 120 Hz). Read through `GameSession.isWarning()` (04-07).
 */
export const WARNING_FLASH_STEPS = 120;

// ---------------------------------------------------------------------------
// Ball search (tilted soft-lock, 06.2)
// ---------------------------------------------------------------------------
//
// Runs only while tilted, when the flippers, nudges and kickers are all dead
// and nothing else can free a ball that came to rest (6590dce IN-04). On v1.0's
// table that happened in a dead bat's hinge pocket or on a bumper apex. The refitted
// table has no such pocket, and none of the balls dropped on it stayed
// (table-gaps, trap-sweep), so this is a safety net now. Real-pinball ball-search
// convention: kick the ball, and if that fails, give it up and end the ball. Counted
// in fixed steps, never a wall clock.

/**
 * Consecutive still fixed steps (240 = 2 s at 120 Hz) outside PLUNGER_ZONE
 * before a tilted ball is searched. Probe: the longest still run of any ball
 * that went on to drain was 114 steps over 1,077 dead-bat drops, so this is
 * 2.1x the worst legitimate pause (research A1, HMR-tunable).
 */
export const BALL_SEARCH_STEPS = 240;

/**
 * "Still" speed (m/s): a ball below it counts toward BALL_SEARCH_STEPS. A
 * pocketed ball sleeps at 0. Same scale as PLUNGER_REST_SPEED_EPS.
 */
export const BALL_SEARCH_SPEED_EPS = 0.05;

/**
 * Search kick as a velocity change (m/s), applied horizontally toward
 * PLAYFIELD_CENTER_X through `applyImpulse` as this speed times the ball's mass
 * (velocity only, never a position write). Equal to NUDGE_SPEED, about 1.19 m/s.
 * Probe on v1.0's table: it frees both hinge pockets (drain in 101 steps) and all
 * three bumper apexes; kicks up, down or away from the centre re-trap the hinge ball, 8 of 8.
 */
export const BALL_SEARCH_KICK_SPEED = NUDGE_SPEED;

/**
 * Search kicks before a still tilted ball is given up and recorded as drained
 * (the tilted ball is forfeit anyway).
 */
export const BALL_SEARCH_KICKS = 2;

// ---------------------------------------------------------------------------
// Skill shot (PLSH-05)
// ---------------------------------------------------------------------------
//
// The lit top rollover rotates while the served ball rests in the plunger lane
// and freezes on the Space press edge; the ball's first scoring switch after
// launch decides the shot (D-01, D-03). The table already maps the plunger
// charge to a lane (D-01 probe: N=62 charging steps, 0.775, goes to 401), so a
// learned hold length is the skill. There is no meter sweet-spot band and no
// random source.

/**
 * The skill-shot lanes in rotation order: the three top rollovers (spec ids
 * 400..402). Rotation starts at the first entry on every arm (D-01).
 */
export const SKILL_SHOT_LANES: readonly number[] = [400, 401, 402];

/**
 * Fixed steps each lane stays lit before the rotation moves on (72 steps =
 * 0.6 s at 120 Hz), counted from the serve (D-01, UI-SPEC rotation rate).
 */
export const SKILL_SHOT_ROTATE_STEPS = 72;

/** Value of the first skill shot of a game (D-04). */
export const SKILL_SHOT_BASE_POINTS = 5000;

/** Added to the value for each skill shot already made this game (D-04). */
export const SKILL_SHOT_STEP_POINTS = 5000;

/** Cap on one skill shot's value (D-04). */
export const SKILL_SHOT_MAX_POINTS = 25000;

// ---------------------------------------------------------------------------
// Bonus (PLSH-06)
// ---------------------------------------------------------------------------
//
// End-of-ball bonus (D-11, D-12, D-13). Per-ball counters advance only from
// live registered rollover, inlane and bank switches, and with the mission rules
// from targets, spinner turns and orbits too (10 D-27); on the drain the session
// holds the serve in a rule-level "bonus" state for a counted number of fixed
// steps while the tally is shown, then credits it. Tally timing (UI-SPEC): each
// included row is revealed BONUS_ROW_STEPS after the previous one and counts up
// over the same span, then TOTAL holds for BONUS_TOTAL_HOLD_STEPS. A tilted
// ball forfeits its bonus with a fixed TILT_FORFEIT_HOLD_STEPS hold. The sum of
// the rows is multiplied by the rank at the drain, x 1 to x 5, and from x 2 on that
// has a row of its own above TOTAL (BONUS-01, 10 D-26).

/** Bonus value of one rollover pass this ball (D-11, research A5). */
export const BONUS_ROLLOVER_UNIT = 1000;

/** Bonus value of one inlane pass this ball (D-11, research A5). */
export const BONUS_INLANE_UNIT = 2000;

/** Bonus value of one completed bank of 3 rollovers this ball (D-11). */
export const BONUS_BANK_UNIT = 5000;

/** Bonus value of one drop target hit this ball (10 D-27). */
export const BONUS_TARGET_UNIT = 1000;

/** Bonus value of one scored spinner turn this ball (10 D-27). */
export const BONUS_SPIN_UNIT = 100;

/** Bonus value of one paid orbit this ball (10 D-27). */
export const BONUS_ORBIT_UNIT = 2000;

/**
 * Fixed steps per tally row (48 steps = 0.4 s at 120 Hz): row i is revealed at
 * elapsed 48 * i and counts up to its value over the next 48 steps (UI-SPEC).
 */
export const BONUS_ROW_STEPS = 48;

/** Fixed steps the TOTAL holds after the last row, the rank row included (120 steps = 1 s, UI-SPEC). */
export const BONUS_TOTAL_HOLD_STEPS = 120;

/** Fixed steps the tally holds when every row is zero (60 steps = 0.5 s). */
export const BONUS_EMPTY_HOLD_STEPS = 60;

/**
 * Fixed steps a tilted ball's forfeit holds TILT · NO BONUS (120 steps = 1 s,
 * D-13). Not shortened by a flipper press, so the message can be read.
 */
export const TILT_FORFEIT_HOLD_STEPS = 120;

// ---------------------------------------------------------------------------
// Ball save (PLSH-07)
// ---------------------------------------------------------------------------
//
// The timed ball save (D-08, D-09, D-10). The timer starts on the first fixed
// step the ball clears the launch chute (its center plus BALL_RADIUS_M left of
// CHUTE_X), not at the serve, so a held plunger never burns it and a weak
// plunge that falls straight back never starts it. While it runs, a drain costs
// no ball (the backstop re-serve) or the center-post kickback saves it (06-08).
// One save per ball; every serve re-arms it, the backstop re-serve does not.
// The kickback spends the save but does not always keep the ball in play (a
// dead-center kick can fall straight back through the bat gap, a kick-up can
// come back down seconds later), so a drain of the kicked ball is still
// backstopped through the rest of the original save window, and for at least
// KICKBACK_GRACE_STEPS after the kick: the kick can only improve on the
// guaranteed save, never make it worse (06-REVIEW CR-01).

/** Fixed steps the save runs once started (840 steps = 7 s at 120 Hz, D-09). */
export const BALL_SAVE_STEPS = 840;

/**
 * Remaining steps at or below which the save lamp blinks instead of glowing
 * steady (240 steps = 2 s at 120 Hz, D-10, UI-SPEC).
 */
export const BALL_SAVE_BLINK_STEPS = 240;

/**
 * Minimum fixed steps after a center-post kickback during which a drain of the
 * kicked ball is still a backstop re-serve, counted once as the kickback (240
 * steps = 2 s at 120 Hz, 06-REVIEW CR-01). The grace also runs through the rest
 * of the original save window when that is longer, so this floor only matters
 * for a kick late in the window. The headless probe saw kicked balls that fall
 * straight back drain 32 to 115 steps after the kick, so 2 s covers them with
 * margin.
 */
export const KICKBACK_GRACE_STEPS = 240;

/**
 * Center-post kickback target speed (m/s, D-07). The ball's speed toward the middle
 * between the hinges is raised to this, its speed across that line is kept. A test
 * bounds the ball at 15 m/s afterwards; 20 m/s breaks that bound (the RED control).
 * Starts at the bumper's 5.5 m/s; tune by feel within the bound.
 */
export const KICKBACK_SPEED = 5.5;

// ---------------------------------------------------------------------------
// Spinner (SPIN-01)
// ---------------------------------------------------------------------------
//
// A ball that crosses the spinner's line turns the plate at a rate that follows its
// speed and dies away by a fixed factor per step (09 D-08). The plate starts half a turn
// on, and each whole number it passes is one spin. That gives 2 turns at the 2.8 m/s of a
// launch, 6 at 7 m/s and 9 at the 9.7 m/s of a clean shot, and never more than 12. The
// spin lasts at most 256 steps, 2.1 s (09-RESEARCH, "3. Spinner").

/** Points per full turn (D-09). */
export const SPINNER_POINTS = 100;

/** Points per full turn while the spinner is lit (D-09). */
export const SPINNER_LIT_POINTS = 1000;

/**
 * Fixed steps an inlane pass lights the spinner for (720 = 6 s at 120 Hz, D-10), the step
 * of the pass included. Another pass starts them again and does not add to them.
 */
export const SPINNER_LIT_STEPS = 720;

/** How many of the last lit steps the lamp blinks for (240 = 2 s at 120 Hz, D-10). */
export const SPINNER_LIT_BLINK_STEPS = 240;

/** Turns per second for each m/s of the ball's speed as it crosses the line (D-08). */
export const SPINNER_RATE_PER_SPEED = 1.35;

/** Speed (m/s) above which the plate turns no faster. It caps one pass at 12 turns (D-08). */
export const SPINNER_MAX_SPEED = 13;

/**
 * What is left of the rate after each fixed step. A plain number and not a `Math.exp`,
 * so that no browser rounds it differently.
 */
export const SPINNER_DECAY = 0.988;

/** Turns per second below which the plate stops. */
export const SPINNER_MIN_RATE = 0.8;

/**
 * Fixed steps (30 = 0.25 s at 120 Hz) a stopped plate takes to come to rest at half a
 * turn. It passes no whole number on the way, so no turn is seen that did not score.
 */
export const SPINNER_SETTLE_STEPS = 30;

// ---------------------------------------------------------------------------
// Orbits (ORB-01)
// ---------------------------------------------------------------------------

/** Points for a bat shot that goes up through either orbit lane (D-11). */
export const ORBIT_POINTS = 5000;

// ---------------------------------------------------------------------------
// Drop bank (TARG-01, TARG-02, COMBO-02)
// ---------------------------------------------------------------------------
//
// Three targets on the left wall. A real hit on the front drops one at once, and it stays
// down (09 D-01, D-02).

/** Points for dropping one target (D-04). */
export const TARGET_POINTS = 1500;

/**
 * Slowest hit that drops a target, as the velocity change (m/s) the contact gives the
 * ball along the face's normal, its rebound included. In bot play 24 contacts lay below
 * 0.5 m/s, 3 between 0.5 and 2, and 84 above 2, so this separates a shot (4.5 to 15 m/s)
 * from a ball that rolls down the wall (D-02; 09-RESEARCH, "5. Sweep").
 */
export const TARGET_MIN_SPEED = 1.5;

/** `TARGET_MIN_SPEED` as a normal impulse (kg·m/s) on the shipped ball. Derived, never tuned. */
export const TARGET_MIN_IMPULSE = TARGET_MIN_SPEED * ballMass(BALL_RADIUS_M);

/**
 * Largest upward part of the contact normal (0 is level, 1 straight up) that still is a hit
 * on the front. The upper bevel of a target points up by 0.96, so a ball that falls on it
 * drops nothing (D-02).
 */
export const TARGET_MAX_UP = 0.3;

/** Points for the drop that clears the bank, on top of the target's. Every clear pays it (D-04). */
export const BANK_CLEAR_POINTS = 12000;

/** Fixed steps from the clear until the three targets rise together (90 = 0.75 s, D-05). */
export const BANK_RESET_STEPS = 90;

/**
 * Free space (m) between a ball's edge and the box around the three targets that the bank
 * needs to rise (D-05). A target that rises inside a ball throws it 0.07 m aside in one
 * step (09-RESEARCH, "Pattern 3").
 */
export const BANK_CLEARANCE_M = 0.02;

/**
 * Most fixed steps from one drop to the next within a sweep (60 = 0.5 s at 120 Hz, D-06). Of
 * 38 later drops of a shot 25 came within 55 steps, the next one after 67, so the limit lies
 * in a gap (09-RESEARCH, "5. Sweep").
 */
export const SWEEP_CHAIN_STEPS = 60;

/** Points for two targets with one shot, on top of the targets' own (D-06). */
export const SWEEP_TWO_POINTS = 5000;

/** Points for three targets with one shot, those of the first two included (D-06). */
export const SWEEP_THREE_POINTS = 10000;

// ---------------------------------------------------------------------------
// Saucer (SCOOP-01)
// ---------------------------------------------------------------------------
//
// The cup in the open center catches a ball, holds it and sends it to the left bat. Its
// place and capture radius are SAUCER_Y and SAUCER_RADIUS_M in src/table/spec.ts.

/** Points for each catch while the game is live (D-18). */
export const SAUCER_POINTS = 2500;

/** Fixed steps from the catch to the eject (120 = 1 s at 120 Hz, D-16). */
export const SAUCER_HOLD_STEPS = 120;

/**
 * The same for a catch that starts a mission, so that its name can be read (180 = 1.5 s at
 * 120 Hz, 10 D-05). Every other catch keeps `SAUCER_HOLD_STEPS`, which the user approved.
 */
export const MISSION_START_HOLD_STEPS = 180;

/** How many of the last steps of the hold are the warning (60 = 0.5 s at 120 Hz, D-16). */
export const SAUCER_WARN_STEPS = 60;

/**
 * Speed (m/s) at which the ball leaves the cup, level and to the left, the same every time
 * (D-17). It falls onto the left bat, slowly enough to be trapped: of 121 variations by 20%
 * and 10 degrees around it all met that bat first, and all could be trapped (09-16). Test it
 * again whenever the saucer moves.
 */
export const SAUCER_EJECT_SPEED = 0.85;

// ---------------------------------------------------------------------------
// Missions (MISS-01 to MISS-06)
// ---------------------------------------------------------------------------
//
// A catch in the saucer starts a mission, and a number of scored switches of one kind
// completes it. All of these are starting values, to be tuned by playing. How often each
// count was reached is measured in 10-RESEARCH.md, "Mission counts" (707 played starts).

/** Bumper hits that complete Stoke the Coils (D-08). */
export const MISSION_COILS_HITS = 10;

/**
 * Paid turns of the spinner that complete Crank the Dynamo (D-08). It was 20 until the first
 * play session, where the user said "reduce it to 10 or 15" (2026-12-25).
 */
export const MISSION_DYNAMO_SPINS = 15;

/**
 * Fallen drop targets that complete Clear the Shutters (D-08). MISS-02 first spoke of about 5,
 * but only 1 of the 707 starts reached 5, while 12 to 31% reach 2. The user confirmed 2 at the
 * first play session (2026-12-25).
 */
export const MISSION_SHUTTERS_TARGETS = 2;

/** Paid orbit shots that complete Trace the Cable (D-08). */
export const MISSION_CABLE_ORBITS = 3;

/** Fixed steps on the clock of a mission, from the eject on (4800 = 40 s at 120 Hz, D-10). */
export const MISSION_CLOCK_STEPS = 4800;

/**
 * Fixed steps after the clock in which hits still count, while the display shows 0 (240 = 2 s
 * at 120 Hz, D-12).
 */
export const MISSION_GRACE_STEPS = 240;

/** How many of the last seconds of the clock tick and are shown as low (D-12). */
export const MISSION_LAST_SECONDS = 5;

/** Points for a completed mission, and all that a repeat in the same game pays (D-21). */
export const MISSION_POINTS = 50000;

/** Points on top for each different mission completed before in this game (D-21). */
export const MISSION_STEP_POINTS = 25000;

// ---------------------------------------------------------------------------
// Bar hint (06.4.1.1)
// ---------------------------------------------------------------------------
//
// Presentation timing that rides on the step clock, so it stays deterministic.
// Nothing in the sim reads it: only the bar hint's ready signal waits on it.

/**
 * Consecutive fixed steps (12 = 100 ms at 120 Hz) the ball in play must rest in
 * PLUNGER_ZONE before `GameSession.isBallOnPlunger()` reports true, so the bar
 * hint rides out the bounce apexes of a weak-plunge fall-back (rest windows of
 * at most 3 steps in the 06.4.1.1-REVIEW CR-01 trace). A served ball rests from
 * its first step, so a serve pays only this window (06.4.1.1 D-10).
 */
export const PLUNGER_HINT_SETTLE_STEPS = 12;

// ---------------------------------------------------------------------------
// A ball that starts by itself (Phase 11, D-15, D-43)
// ---------------------------------------------------------------------------

/**
 * Fixed steps (12 = 100 ms at 120 Hz) for which every ball in the launch chute has to lie still
 * before a saved ball gets its full plunge. The number decides the way of the ball: after 3 or
 * more steps of rest it takes the approved one, left orbit, left inlane, left bat. After fewer it
 * has not settled yet and hits the left sling twice (11-RESEARCH, question 5;
 * plunge-guide.test.ts).
 */
export const SELF_START_REST_STEPS = 12;

// ---------------------------------------------------------------------------
// Lock, multiball and jackpot (LOCK-01, MBALL-01, JACK-01)
// ---------------------------------------------------------------------------
//
// Fallen targets and cleared banks light the lock in the saucer. A catch with a lit lock keeps
// the ball, and a second one starts Double Dawn, the multiball with two balls.

/**
 * Fallen targets that light the first lock of a game, counted over all of its balls (11 D-01). In
 * 400 scripted games of an aiming player a ball was locked in 65.8% with this rule, against 17.8%
 * when the first lock needs a whole bank too (11-RESEARCH, question 1). The user chose it.
 */
export const LOCK_FIRST_TARGETS = 2;

/** Cleared banks that light each later lock (11 D-01). */
export const LOCK_BANKS = 2;

/**
 * Fixed steps for which balls lost in multiball come back, counted from the step on which the
 * second ball leaves the chute (1,200 = 10 s at 120 Hz, 11 D-12). The save lamp shows this time,
 * and it blinks in the last `BALL_SAVE_BLINK_STEPS` of it.
 */
export const MULTIBALL_SAVE_STEPS = 1200;

/**
 * Fixed steps after that in which they still come back, while the lamp is dark (240 = 2 s at
 * 120 Hz, 11 D-13).
 */
export const MULTIBALL_SAVE_GRACE_STEPS = 240;

/** Points of the first jackpot of each multiball (11 D-19, chosen by the user). */
export const JACKPOT_POINTS = 40_000;

/** Points by which each further jackpot of the same multiball pays more, without a limit (11 D-19). */
export const JACKPOT_STEP_POINTS = 20_000;

/**
 * Fixed steps for which a jackpot that is lit when multiball ends can still be collected (360 = 3 s
 * at 120 Hz, 11 D-23). They stand still while the ball that is left is held.
 */
export const LAST_CHANCE_STEPS = 360;

/**
 * Fixed steps that a running mission has left at least when a ball is locked (1,200 = 10 s at
 * 120 Hz, 11 D-26). Its clock stands then until multiball is over.
 */
export const MISSION_RESUME_STEPS = 1200;

// ---------------------------------------------------------------------------
// First Light (Phase 12, FINAL-01)
// ---------------------------------------------------------------------------
//
// The finale at the top rank: two balls, a ball save for the whole time, and a jackpot for every
// main shot. Afterwards the missions start afresh and pay more. The numbers stand without `_`,
// because the play-session tool finds a value only in that form.

/**
 * Fixed steps on the clock of First Light, from the step on which the second ball leaves the chute
 * (5,400 = 45 s at 120 Hz, 12 D-06). It counts only while a ball is in play.
 */
export const FIRST_LIGHT_STEPS = 5400;

/**
 * Fixed steps after that in which balls are still saved and main shots still pay, while the display
 * shows 0 (240 = 2 s at 120 Hz, 12 D-08).
 */
export const FIRST_LIGHT_GRACE_STEPS = 240;

/** Points of each jackpot of First Light, on top of what its shot pays. They do not rise (12 D-10). */
export const FIRST_LIGHT_JACKPOT_POINTS = 75000;

/** `MISSION_POINTS` for the rest of a game that has had its First Light (12 D-17). */
export const MISSION_RAISED_POINTS = 100000;

/** `MISSION_STEP_POINTS` for the rest of such a game, for each mission done since (12 D-17). */
export const MISSION_RAISED_STEP_POINTS = 50000;
