/**
 * Table palette (RND-01, A1 art direction). One meaning per color: the drain
 * apron is the only red element, the full charge meter has its own color and
 * there is no velocity arrow. Every value is a fixed string built once at module
 * load; intensity changes go through `globalAlpha`, never through new color
 * strings (Pitfall 3). Tuned at UAT, here only.
 */

/** Top of the space background gradient. */
export const BG_TOP = "#05061a";
/** Bottom of the space background gradient. */
export const BG_BOTTOM = "#0b0420";
/** Violet nebula cloud (center stop). */
export const NEBULA_VIOLET = "rgba(123, 44, 191, 0.22)";
/** Violet nebula cloud fade-out (outer stop, same hue at zero alpha). */
export const NEBULA_VIOLET_FADE = "rgba(123, 44, 191, 0)";
/** Teal nebula cloud (center stop). */
export const NEBULA_TEAL = "rgba(0, 180, 216, 0.14)";
/** Teal nebula cloud fade-out (outer stop, same hue at zero alpha). */
export const NEBULA_TEAL_FADE = "rgba(0, 180, 216, 0)";
/** Background stars. */
export const STAR = "#e8eefc";
/** Solid guide walls (the bright neon line). */
export const WALL = "#4cc9f0";
/** Soft halo behind the solid guide walls. */
export const WALL_GLOW = "rgba(76, 201, 240, 0.18)";
/** The launch chute walls. */
export const CHUTE = "#7b8cde";
/** The drain apron, the only red element on the table. */
export const DRAIN = "#ff4d6d";
/** Pop bumper body (outer gradient stop). */
export const BUMPER_BODY = "#3a0ca3";
/** Pop bumper cap (inner gradient stop and bake-time glow). */
export const BUMPER_CAP = "#f72585";
/** Pop bumper rubber ring. */
export const BUMPER_RING = "#ff9ecf";
/** Slingshot body fill. */
export const SLING_BODY = "#2b2d42";
/** Slingshot rubber on the kicking face. */
export const SLING_RUBBER = "#ffb703";
/** Slingshot rim on the passive (non-kick) faces: SLING_BODY's slate hue, lightened (06.4). */
export const SLING_RIM = "#7d82a8";
/** Top rollover insert, unlit. */
export const ROLLOVER_UNLIT = "#2d4a14";
/** Top rollover insert, lit. */
export const ROLLOVER_LIT = "#b5ff3b";
/** Inlane guide insert. */
export const LANE = "#2ec4b6";
/** Flipper bat body (center of its cross-section gradient). */
export const FLIPPER_BODY = "#d0d6f9";
/** Flipper bat edge (sides of its cross-section gradient). */
export const FLIPPER_EDGE = "#8e7dbe";
/** Ball core (light side of its gradient). */
export const BALL_CORE = "#ffffff";
/** Ball edge (shadow side of its gradient). */
export const BALL_EDGE = "#8d99ae";
/** Fixed specular glint on the ball. */
export const BALL_GLINT = "rgba(255, 255, 255, 0.85)";
/** Bright rim just inside the ball's edge: shows the ball on the dark playfield. */
export const BALL_RIM = "#f4fbff";
/** Dark line just outside the ball's edge: separates it from a light bat or a bright wall. */
export const BALL_OUTLINE = "#10131f";
/** Charge meter frame and quarter ticks. */
export const METER_FRAME = "#9fb3c8";
/** Charge meter fill while charging. */
export const METER_FILL = "#ffd166";
/** Charge meter fill at full charge. */
export const METER_FULL = "#fff3b0";
/** Plunger tip and rod. */
export const PLUNGER = "#c9d6e3";

/** Flash colors used by 05-04, one per hit family. */
/** Bumper hit flash. */
export const FLASH_BUMPER = "#ff9ecf";
/** Slingshot hit flash. */
export const FLASH_SLING = "#ffd166";
/** Rollover or lane pass flash. */
export const FLASH_SENSOR = "#d9ff66";
/** Wall hit flash. */
export const FLASH_WALL = "#a5f3ff";
/** Flipper hit flash. */
export const FLASH_FLIPPER = "#ffffff";
/** Drain flash. */
export const FLASH_DRAIN = "#ff4d6d";

/** Phase-6 lamp, post, shadow and depth colors (06-UI-SPEC "New palette constants"). */
/** Skill-shot chevron, unlit lens (30% value of the lit color). */
export const SKILL_UNLIT = "#4d3f1f";
/** Skill-shot chevron, lit. Equal to METER_FILL on purpose: the meter and the lane it aims at share one meaning, launch aim. */
export const SKILL_LIT = "#ffd166";
/** Inlane arrow, unlit lens. */
export const INLANE_UNLIT = "#0e3b37";
/** Inlane arrow, lit (equal to LANE): this inlane scored on this ball. */
export const INLANE_LIT = "#2ec4b6";
/** Ball-save ring lens, unlit: light enough to follow all the way round (phase 9, UI-02). */
export const SAVE_UNLIT = "#6b4590";
/** Ball save: lamp, post body and rim, post flash and save sparks (a violet no other lit element uses). */
export const SAVE_LIT = "#c77dff";
/** Lit-lamp white hot-spot. */
export const LAMP_HOTSPOT = "#ffffff";
/** Faint specular rim on every unlit lens (baked). */
export const LAMP_RIM = "rgba(232, 238, 252, 0.18)";
/** Ball-shadow sprite, center stop. */
export const SHADOW_CORE = "rgba(0, 0, 0, 0.4)";
/** Ball-shadow sprite, 50 percent stop. */
export const SHADOW_MID = "rgba(0, 0, 0, 0.25)";
/** Ball-shadow sprite, edge stop. */
export const SHADOW_FADE = "rgba(0, 0, 0, 0)";
/** Bake-time drop shadows under bumpers, slings and walls. */
export const DROP_SHADOW = "rgba(0, 0, 0, 0.35)";
/** Baked vignette, clear inner stop. */
export const VIGNETTE_CLEAR = "rgba(0, 0, 0, 0)";
/** Baked vignette, darkened edge stop. */
export const VIGNETTE_EDGE = "rgba(0, 0, 0, 0.4)";
/** Baked lower-center light falloff, center stop (the CHUTE lavender hue). */
export const LIGHT_POOL = "rgba(123, 140, 222, 0.08)";
/** Baked lower-center light falloff, outer stop (same hue at zero alpha). */
export const LIGHT_POOL_FADE = "rgba(123, 140, 222, 0)";

/** Colors of the new targets (phase 9, D-21, 09-UI-SPEC "New constants"). */
/** Spinner plate and its axle, in copper. */
export const SPINNER_PLATE = "#b98563";
/** Winding lines on the front of the spinner plate. */
export const SPINNER_COIL = "#4a2f22";
/** Orbit arrow, lit, and the glint and motes of its award: an orbit pays now. */
export const ORBIT_LIT = "#35d05a";
/** Orbit arrow, unlit lens. */
export const ORBIT_UNLIT = "#1c5a2a";
/** Front of a standing drop target, and the sparks of a hit on it: hit it. */
export const TARGET_FACE = "#ff7a1f";
/** Side of a standing drop target. */
export const TARGET_BODY = "#8a3a12";
/** The dark slot a drop target leaves when it is down. */
export const TARGET_SLOT = "#02020a";
/** Edge of that slot. */
export const TARGET_SLOT_RIM = "#8a4a22";
/** Hit flash on the front of a drop target. */
export const FLASH_TARGET = "#ffd0b0";
/** Saucer ring, lit, and the sparks of an eject: a catch pays now. */
export const SAUCER_LIT = "#1f6bff";
/** Saucer ring, unlit lens. */
export const SAUCER_UNLIT = "#203f8c";
/** The hole of the saucer, in which a held ball lies. */
export const SAUCER_HOLE = "#02030c";
/** The ring that runs outward from the saucer: a ball was caught (phase 10, D-32). */
export const SAUCER_WAVE = "#8fb8ff";

/** Goal lamp (phase 10, D-15), lit: shoot this now. Dark, it is not drawn at all (10-09). */
export const GOAL_LIT = "#fff1d6";

/** The two-ball game (phase 11, D-40): the suns of the lock and the rays of the jackpot, lit. */
export const DAWN_LIT = "#ff6699";

/**
 * First gold (phase 12, D-20, D-21), lit: the stars of First Light. At the saucer one says that First
 * Light can be started there, and while it runs all four say that this shot pays a jackpot. Dark, a
 * star is not drawn at all.
 */
export const FIRST_LIT = "#ffb21f";

/** Line widths (meters; drawn after the world transform). */
/** Bright wall and chute line. */
export const WALL_LINE_M = 0.014;
/** Wide low-alpha glow pass under walls, chute and drain. */
export const WALL_GLOW_LINE_M = 0.05;
/** Sensor inserts (lanes, drain apron) and the meter frame. */
export const SENSOR_LINE_M = 0.012;
/** Rubber: bumper rings, sling faces, rollover inserts. */
export const RUBBER_LINE_M = 0.03;
/** Slingshot passive-face rim (half of RUBBER_LINE_M, 06.4). */
export const SLING_RIM_LINE_M = 0.015;

// Ball outline widths: a share of the ball radius, but never thinner than a floor in device pixels.
/** Bright ball rim, as a share of the ball radius. */
export const BALL_RIM_SHARE = 0.09;
/** Thinnest the bright ball rim gets (device px). */
export const BALL_RIM_MIN_PX = 1.5;
/** Dark ball outline, as a share of the ball radius. */
export const BALL_OUTLINE_SHARE = 0.07;
/** Thinnest the dark ball outline gets (device px). */
export const BALL_OUTLINE_MIN_PX = 1;
