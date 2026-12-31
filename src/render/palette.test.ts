import { describe, expect, it } from "vitest";

import * as palette from "./palette";
import { contrast } from "./test/contrast";

/**
 * The colors Phases 9 to 12 add (09 D-21, 09-UI-SPEC acceptance 7 and 8, 10 D-15, 11 D-40, 12 D-21):
 * no new color has a second meaning, the lit ones can be seen, and red stays with the drain.
 */

/** The lightest background on the playfield, measured in the baked layer beside a new part. */
const LIGHTEST = "#151f43";

/** Every constant these phases add. */
const NEW = [
  "SPINNER_PLATE",
  "SPINNER_COIL",
  "ORBIT_LIT",
  "ORBIT_UNLIT",
  "TARGET_FACE",
  "TARGET_BODY",
  "TARGET_SLOT",
  "TARGET_SLOT_RIM",
  "FLASH_TARGET",
  "SAUCER_LIT",
  "SAUCER_UNLIT",
  "SAUCER_HOLE",
  "SAUCER_WAVE",
  "GOAL_LIT",
  "DAWN_LIT",
  "FIRST_LIT",
] as const;

/** What a player has to find at a glance. The lit spinner shares the inlanes' teal on purpose. */
const LIT = [
  "SPINNER_PLATE",
  "INLANE_LIT",
  "ORBIT_LIT",
  "TARGET_FACE",
  "SAUCER_LIT",
  "SAUCER_WAVE",
  "GOAL_LIT",
  "DAWN_LIT",
  "FIRST_LIT",
] as const;

/** Every source file of the game, without the tests. */
const SOURCES = import.meta.glob<string>(["/src/**/*.ts", "!/src/**/*.test.ts"], {
  query: "?raw",
  import: "default",
  eager: true,
});

describe("the colors of the new targets (09 D-21)", () => {
  it.each(NEW)("%s has a value no other palette constant has", (name) => {
    const value = palette[name].toLowerCase();
    const same = Object.entries<unknown>(palette)
      .filter(([, v]) => typeof v === "string" && v.toLowerCase() === value)
      .map(([k]) => k);
    expect(same).toEqual([name]);
  });

  it.each(LIT)("%s has a contrast of at least 3 against the lightest background", (name) => {
    expect(contrast(palette[name], LIGHTEST)).toBeGreaterThanOrEqual(3);
  });

  it("control: the coil lines on the plate would fail that limit against the background", () => {
    expect(contrast(palette.SPINNER_COIL, LIGHTEST)).toBeLessThan(3);
    expect(contrast(palette.SPINNER_COIL, palette.SPINNER_PLATE)).toBeGreaterThanOrEqual(3);
  });

  it("a standing target and an empty slot differ by brightness too, not only by color (09-14)", () => {
    // The front against the hole it leaves, and the slot's rim against the hole beside it.
    expect(contrast(palette.TARGET_FACE, palette.TARGET_SLOT)).toBeGreaterThanOrEqual(7);
    expect(contrast(palette.TARGET_BODY, palette.TARGET_SLOT)).toBeGreaterThanOrEqual(2);
    expect(contrast(palette.TARGET_SLOT_RIM, palette.TARGET_SLOT)).toBeGreaterThanOrEqual(2.5);
  });

  it("the hole of the saucer is darker than any place on the playfield, and its unlit ring is not lit (09-19)", () => {
    expect(contrast(palette.SAUCER_HOLE, palette.BG_BOTTOM)).toBeLessThan(1.1);
    expect(contrast(palette.SAUCER_HOLE, LIGHTEST)).toBeGreaterThanOrEqual(1.2);
    expect(contrast(palette.SAUCER_LIT, palette.SAUCER_UNLIT)).toBeGreaterThanOrEqual(2);
    // The ball lies in the hole: its rim has to stand out from it.
    expect(contrast(palette.BALL_RIM, palette.SAUCER_HOLE)).toBeGreaterThanOrEqual(7);
  });

  it("10-UI-SPEC acceptance 13: the goal color stands in palette.ts and lamps.ts only, and there is none for a dark goal", () => {
    const named = Object.entries(SOURCES)
      .filter(([, text]) => /\bGOAL_LIT\b/.test(text))
      .map(([path]) => path);
    expect(named.sort()).toEqual(["/src/render/lamps.ts", "/src/render/palette.ts"]);
    expect(contrast(palette.GOAL_LIT, LIGHTEST)).toBeCloseTo(14.4, 1);
    // Play session 1: "they crowd the table a bit indeed". A dark goal lamp is not drawn (10-09).
    expect(Object.keys(palette).filter((name) => name.startsWith("GOAL_"))).toEqual(["GOAL_LIT"]);
  });

  it("11-UI-SPEC acceptance 8: the dawn has a contrast of at least 5, and the three lamps and the two particles of a jackpot alone use it", () => {
    expect(contrast(palette.DAWN_LIT, LIGHTEST)).toBeCloseTo(5.8, 1);
    expect(contrast(palette.DAWN_LIT, LIGHTEST)).toBeGreaterThanOrEqual(5);
    const named = Object.entries(SOURCES)
      .filter(([, text]) => /\bDAWN_LIT\b/.test(text))
      .map(([path]) => path);
    expect(named.sort()).toEqual([
      "/src/render/lamps.ts",
      "/src/render/palette.ts",
      "/src/render/table-renderer.ts",
    ]);
    // The renderer sets it once, for the ring and the sparks of a jackpot (11-14), and nowhere
    // else: once in its import and once there.
    const renderer = SOURCES["/src/render/table-renderer.ts"] ?? "";
    expect(renderer.match(/\bDAWN_LIT\b/g)).toHaveLength(2);
    expect(renderer).toMatch(
      /strokeStyle = DAWN_LIT;\s+this\.drawJackpotRings\(\w+, a, 1\);\s+this\.drawSparks\(\w+, a, SPARK_JACKPOT\);\s+ctx\.strokeStyle = LAMP_HOTSPOT;\s+this\.drawJackpotRings\(\w+, a, JACKPOT_RING_CORE\);\s+this\.drawGlints/,
    );
    // Dark, a sun or a ray is not drawn, so there is no color for it.
    expect(Object.keys(palette).filter((name) => name.startsWith("DAWN_"))).toEqual(["DAWN_LIT"]);
  });

  it("12-UI-SPEC acceptance 11: the first gold has a contrast of at least 5, and only the four stars use it", () => {
    expect(palette.FIRST_LIT).toBe("#ffb21f");
    expect(contrast(palette.FIRST_LIT, LIGHTEST)).toBeCloseTo(8.9, 1);
    expect(contrast(palette.FIRST_LIT, LIGHTEST)).toBeGreaterThanOrEqual(5);
    const named = Object.entries(SOURCES)
      .filter(([, text]) => /\bFIRST_LIT\b/.test(text))
      .map(([path]) => path);
    expect(named.sort()).toEqual(["/src/render/lamps.ts", "/src/render/palette.ts"]);
    // Once in its import and once in the shape of a star, and nowhere by its value.
    expect(SOURCES["/src/render/lamps.ts"]?.match(/\bFIRST_LIT\b/g)).toHaveLength(2);
    const byValue = Object.entries(SOURCES).filter(([, text]) => /ffb21f/i.test(text));
    expect(byValue.map(([path]) => path)).toEqual(["/src/render/palette.ts"]);
    // Dark, a star is not drawn, so there is no color for it.
    expect(Object.keys(palette).filter((name) => name.startsWith("FIRST_"))).toEqual(["FIRST_LIT"]);
  });

  it("red is imported only where the drain is drawn", () => {
    const importers = (name: string): string[] =>
      Object.entries(SOURCES)
        .filter(([, text]) =>
          [...text.matchAll(/import\s*\{([^}]*)\}\s*from\s*"[^"]*\/palette"/g)].some(([, names]) =>
            (names ?? "").split(",").some((n) => n.trim() === name),
          ),
        )
        .map(([path]) => path);
    expect(importers("DRAIN")).toEqual(["/src/render/static-layer.ts"]);
    expect(importers("FLASH_DRAIN")).toEqual(["/src/render/table-renderer.ts"]);
    // No other way to the two names either.
    const wildcards = Object.entries(SOURCES).filter(([, text]) =>
      /import\s*\*[^;]*\/palette"/.test(text),
    );
    expect(wildcards.map(([path]) => path)).toEqual([]);
  });
});
