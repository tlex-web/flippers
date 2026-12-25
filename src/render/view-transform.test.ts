import { describe, it, expect } from "vitest";

import { BALL_RADIUS_M, PIXELS_PER_METER } from "../physics/constants";
import { resolve } from "../table/resolve";
import { TABLE_SPEC } from "../table/spec";
import {
  barOrColumn,
  columnWidth,
  computeView,
  heightUnderBar,
  HUD_BAR_GAP_CSS,
  HUD_SIDE_GAP_CSS,
  METER_MARGIN_X_M,
  PULLBACK_MARGIN_Y_M,
  sideHudClears,
  sideHudFits,
  tableBounds,
  VIEW_FILL,
  VIEW_PAD_CSS,
  type HudLayout,
  type ViewTransform,
  type WorldBounds,
} from "./view-transform";

/**
 * RND-02 backing-store sizing (research Finding 1, T-05-06): the CSS fit comes
 * first and the backing follows the display.
 */

const bounds = tableBounds(resolve(TABLE_SPEC));

/** The debug renderer's old backing formula: world box at 400 px/m times dpr. */
function oldBackingArea(dpr: number): number {
  const boxWpx = (bounds.maxX - bounds.minX) * PIXELS_PER_METER + VIEW_PAD_CSS * 2;
  const boxHpx = (bounds.maxY - bounds.minY) * PIXELS_PER_METER + VIEW_PAD_CSS * 2;
  return Math.round(boxWpx * dpr) * Math.round(boxHpx * dpr);
}

function sameView(a: ViewTransform, b: ViewTransform): void {
  expect(a.backingW).toBe(b.backingW);
  expect(a.backingH).toBe(b.backingH);
  expect(a.cssW).toBe(b.cssW);
  expect(a.cssH).toBe(b.cssH);
  expect(a.scale).toBe(b.scale);
  expect(a.offX).toBe(b.offX);
  expect(a.offY).toBe(b.offY);
  expect(a.dpr).toBe(1);
}

describe("computeView (RND-02)", () => {
  const v = computeView(bounds, 1280, 684, 1.5);

  it("sizes the backing to css * dpr, never more than one pixel over", () => {
    expect(v.backingW).toBeLessThanOrEqual(v.cssW * 1.5 + 1);
    expect(v.backingH).toBeLessThanOrEqual(v.cssH * 1.5 + 1);
  });

  it("fills under a tenth of the old 400 px/m backing at 1280x684 dpr 1.5", () => {
    expect(v.backingW * v.backingH).toBeLessThan(oldBackingArea(1.5) / 10);
  });

  it("keeps the aspect ratio within one pixel", () => {
    expect(Math.abs(v.backingH - (v.backingW * v.cssH) / v.cssW)).toBeLessThanOrEqual(1);
  });

  it("fits inside 96% of the viewport with one axis binding", () => {
    expect(v.cssW).toBeLessThanOrEqual(VIEW_FILL * 1280 + 1e-9);
    expect(v.cssH).toBeLessThanOrEqual(VIEW_FILL * 684 + 1e-9);
    const bindsW = Math.abs(v.cssW - VIEW_FILL * 1280) < 1e-6;
    const bindsH = Math.abs(v.cssH - VIEW_FILL * 684) < 1e-6;
    expect(bindsW || bindsH).toBe(true);
  });

  it("maps every bounds corner inside the backing store", () => {
    const xs = [bounds.minX, bounds.maxX];
    const ys = [bounds.minY, bounds.maxY];
    for (const x of xs) {
      for (const y of ys) {
        const px = x * v.scale + v.offX;
        const py = y * v.scale + v.offY;
        expect(px).toBeGreaterThanOrEqual(0);
        expect(px).toBeLessThanOrEqual(v.backingW);
        expect(py).toBeGreaterThanOrEqual(0);
        expect(py).toBeLessThanOrEqual(v.backingH);
      }
    }
  });

  it("treats dpr NaN, 0 and -2 exactly like dpr 1", () => {
    const one = computeView(bounds, 1280, 684, 1);
    sameView(computeView(bounds, 1280, 684, Number.NaN), one);
    sameView(computeView(bounds, 1280, 684, 0), one);
    sameView(computeView(bounds, 1280, 684, -2), one);
  });

  it("gives a 0 x 0 viewport a finite scale and a backing of at least 1 x 1", () => {
    const z = computeView(bounds, 0, 0, 1);
    expect(Number.isFinite(z.scale)).toBe(true);
    expect(Number.isFinite(z.offX)).toBe(true);
    expect(Number.isFinite(z.offY)).toBe(true);
    expect(z.backingW).toBeGreaterThanOrEqual(1);
    expect(z.backingH).toBeGreaterThanOrEqual(1);
  });

  it("doubles the backing at dpr 2, within one pixel per axis", () => {
    const one = computeView(bounds, 1280, 684, 1);
    const two = computeView(bounds, 1280, 684, 2);
    expect(Math.abs(two.backingW - one.backingW * 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(two.backingH - one.backingH * 2)).toBeLessThanOrEqual(1);
  });
});

describe("HUD layout: side panel, bar or column (06.4, 10 D-20, D-30; GAME-01, MISS-03, RND-02)", () => {
  /** The panel in its side form, right and bottom edge (CSS px), as 10-UI-SPEC measured it. */
  const CONSOLAS = { right: 16 + 280.5, bottom: 16 + 373.1 };
  const COURIER_NEW = { right: 16 + 299, bottom: 16 + 373.1 };
  /** The bar's height (CSS px), the same in every font and state. */
  const BAR_H = 122.8;

  /** The layout and the table that applyView picks for a vw x vh window. */
  function choose(
    vw: number,
    vh: number,
    panel = CONSOLAS,
    dpr = 1,
  ): { layout: HudLayout; view: ViewTransform } {
    const full = computeView(bounds, vw, vh, dpr);
    if (sideHudFits(full, vw, vh, panel.right, panel.bottom)) return { layout: "side", view: full };
    return barOrColumn(bounds, vw, vh, dpr, panel.right, BAR_H);
  }

  /** The ball across, in CSS px. */
  const ballPx = (view: ViewTransform): number => (2 * BALL_RADIUS_M * view.scale) / view.dpr;

  it("UI acceptance 3: side, bar or column for each window of the contract", () => {
    const layouts = (panel: typeof CONSOLAS): Record<string, HudLayout> =>
      Object.fromEntries(
        [
          [1440, 900],
          [1024, 768],
          [768, 1024],
          [812, 375],
          [900, 700],
          [375, 812],
          [345, 700],
          [320, 568],
        ].map(([vw = 0, vh = 0]) => [`${vw}x${vh}`, choose(vw, vh, panel).layout]),
      );
    const expected = {
      "1440x900": "side",
      "1024x768": "side",
      "768x1024": "bar",
      "812x375": "column",
      "900x700": "column",
      "375x812": "bar",
      "345x700": "bar",
      "320x568": "bar",
    };
    expect(layouts(CONSOLAS)).toEqual(expected);
    // The wider panel does not clear the table at 1024 px any more.
    expect(layouts(COURIER_NEW)).toEqual({ ...expected, "1024x768": "column" });
  });

  it("UI acceptance 3: never the side panel below 405 px of height, at any width", () => {
    for (let vw = 320; vw <= 2560; vw += 20) {
      for (let vh = 100; vh <= 405; vh += 5) {
        expect(choose(vw, vh).layout, `${vw}x${vh}`).not.toBe("side");
      }
    }
    expect(choose(1440, 406).layout).toBe("side");
  });

  it("asks for the panel's edge and 16 px on both sides of it", () => {
    const view = computeView(bounds, 1440, 900, 1);
    const room = (1440 - view.cssW) / 2 - 16;
    expect(sideHudFits(view, 1440, 900, room, 884)).toBe(true);
    expect(sideHudFits(view, 1440, 900, room + 0.1, 884)).toBe(false);
    expect(sideHudFits(view, 1440, 900, room, 884.1)).toBe(false);
  });

  it("UI-06: at 812x375 the canvas is about 192 x 362 px and the ball at least 10 px across", () => {
    const { view } = choose(812, 375);
    // The contract counts the canvas's border, 1 px on each side.
    expect(Math.abs(view.cssW + 2 - 192)).toBeLessThanOrEqual(1);
    expect(Math.abs(view.cssH + 2 - 362)).toBeLessThanOrEqual(1);
    expect(ballPx(view)).toBeGreaterThanOrEqual(10);
    // Under the bar it was too small to follow.
    expect(ballPx(computeView(bounds, 812, heightUnderBar(375, BAR_H), 1))).toBeLessThan(7.5);
    // The pixel ratio changes neither the choice nor the size on the screen.
    const sharp = choose(812, 375, CONSOLAS, 3);
    expect(sharp.layout).toBe("column");
    expect(sharp.view.cssW).toBeCloseTo(view.cssW, 9);
  });

  it("leaves the window's height minus the bar and its gap under the bar", () => {
    expect(heightUnderBar(812, 102)).toBe(702);
  });

  it("uses a 16 px side gap and an 8 px bar gap", () => {
    expect(HUD_SIDE_GAP_CSS).toBe(16);
    expect(HUD_BAR_GAP_CSS).toBe(8);
  });

  it("lets the table beside the column use the whole width that is left of the window", () => {
    expect(columnWidth(812, 296.5)).toBe(483.5);
    // Narrow enough that the width limits the table, and a bar so high that it cannot win.
    const { layout, view } = barOrColumn(bounds, 500, 800, 1, 296.5, 700);
    expect(layout).toBe("column");
    expect(view.cssW).toBeCloseTo(columnWidth(500, 296.5), 9);
  });

  it("gives the larger table to the player, and a tie to the bar", () => {
    let bars = 0;
    let columns = 0;
    for (let vw = 340; vw <= 1200; vw += 20) {
      for (let vh = 320; vh <= 1200; vh += 40) {
        const bar = computeView(bounds, vw, vh - BAR_H - 8, 1);
        const w = vw - CONSOLAS.right - 32;
        const column = w > 0 ? computeView(bounds, w / VIEW_FILL, vh, 1) : null;
        const chosen = barOrColumn(bounds, vw, vh, 1, CONSOLAS.right, BAR_H);
        const wins = column !== null && column.scale > bar.scale;
        expect(chosen, `${vw}x${vh}`).toEqual(
          wins ? { layout: "column", view: column } : { layout: "bar", view: bar },
        );
        if (wins) columns++;
        else bars++;
      }
    }
    expect(Math.min(bars, columns)).toBeGreaterThan(50);
    // A bar that takes no height leaves the same table: the tie.
    expect(barOrColumn(bounds, 1440, 500, 1, CONSOLAS.right, -8).layout).toBe("bar");
    expect(barOrColumn(bounds, 1440, 500, 1, CONSOLAS.right, -7.9).layout).toBe("column");
  });

  it("takes the bar without a comparison when there is no room beside the panel", () => {
    // Under this bar no table is left. A column 0 px wide would still win the comparison.
    expect(columnWidth(328, 296)).toBe(0);
    expect(barOrColumn(bounds, 328, 568, 1, 296, 600).layout).toBe("bar");
    expect(barOrColumn(bounds, 320, 568, 1, 296, 600).layout).toBe("bar");
    expect(barOrColumn(bounds, 330, 568, 1, 296, 600).layout).toBe("column");
  });

  it("never lets panel, bar or column overlap the canvas, which fits every window of a grid", () => {
    const seen = new Set<HudLayout>();
    for (const panel of [CONSOLAS, COURIER_NEW]) {
      for (let vw = 320; vw <= 2560; vw += 40) {
        for (let vh = 320; vh <= 1600; vh += 40) {
          const at = `${vw}x${vh}`;
          const { layout, view } = choose(vw, vh, panel);
          seen.add(layout);
          expect(ballPx(view), at).toBeGreaterThan(5);
          if (layout === "bar") {
            expect(BAR_H + HUD_BAR_GAP_CSS + view.cssH, at).toBeLessThanOrEqual(vh);
            expect(view.cssW, at).toBeLessThanOrEqual(vw);
            continue;
          }
          // Centered, or right beside the column when the center has no room (index.html).
          const centered = (vw - view.cssW) / 2;
          const left =
            layout === "side" ? centered : Math.max(centered, panel.right + HUD_SIDE_GAP_CSS);
          expect(left, at).toBeGreaterThanOrEqual(panel.right + HUD_SIDE_GAP_CSS);
          expect(left + view.cssW, at).toBeLessThanOrEqual(vw - HUD_SIDE_GAP_CSS + 1e-9);
          expect(view.cssH, at).toBeLessThanOrEqual(vh);
          if (layout === "side") {
            expect(panel.bottom + HUD_SIDE_GAP_CSS, at).toBeLessThanOrEqual(vh);
          }
        }
      }
    }
    expect([...seen].sort()).toEqual(["bar", "column", "side"]);
  });

  /** Which side of a vw x vh viewport limits the size of a table with bounds `b`. */
  function limitingSide(b: WorldBounds, vw: number, vh: number): "width" | "height" {
    const boxW = (b.maxX - b.minX) * PIXELS_PER_METER + VIEW_PAD_CSS * 2;
    const boxH = (b.maxY - b.minY) * PIXELS_PER_METER + VIEW_PAD_CSS * 2;
    return vw / boxW <= vh / boxH ? "width" : "height";
  }

  /**
   * On a 375x812 phone the bar takes about 131 px of the height. A table that the width
   * still limits under the bar keeps its size. A slimmer one is limited by the
   * height there, so it gets a little smaller and must still end above the bottom.
   * Returns the limiting side without and with the bar.
   */
  function checkPhone(b: WorldBounds): string {
    const [vw, vh] = [375, 812];
    const under = heightUnderBar(vh, BAR_H);
    const full = computeView(b, vw, vh, 1);
    const bar = computeView(b, vw, under, 1);
    const sides = [limitingSide(b, vw, vh), limitingSide(b, vw, under)] as const;
    if (sides[0] === "width" && sides[1] === "width") {
      expect(bar.cssW).toBe(full.cssW);
      expect(bar.cssH).toBe(full.cssH);
      expect(bar.cssW).toBeCloseTo(VIEW_FILL * vw, 9);
    } else {
      expect(bar.cssW).toBeLessThan(full.cssW);
      expect(bar.cssH).toBeLessThan(full.cssH);
      expect(bar.cssH).toBeCloseTo(VIEW_FILL * under, 9);
    }
    expect(bar.cssW / bar.cssH).toBeCloseTo(full.cssW / full.cssH, 9);
    expect(BAR_H + HUD_BAR_GAP_CSS + bar.cssH).toBeLessThanOrEqual(vh);
    return sides.join(", ");
  }

  it("at 375x812 in bar mode the table keeps its size if the width limits it, else it shrinks to fit under the bar", () => {
    checkPhone(bounds);
  });

  // Both cases on fixed bounds, so neither depends on the ball size of the build:
  // the cabinets of the 0.2 m and the 0.10 m ball.
  it.each([
    { cabinetM: 3.4, limits: "width, width" },
    { cabinetM: 3.2, limits: "width, height" },
  ])("at 375x812 a $cabinetM m cabinet is limited by: $limits", ({ cabinetM, limits }) => {
    const b = {
      minX: 0,
      minY: 0,
      maxX: cabinetM + METER_MARGIN_X_M,
      maxY: 6.4 + PULLBACK_MARGIN_Y_M,
    };
    expect(checkPhone(b)).toBe(limits);
  });

  it("selects the bar for a number that is none", () => {
    const view = computeView(bounds, 1440, 900, 1);
    const NONE = Number.NaN;
    expect(sideHudClears(view, 1440, NONE)).toBe(false);
    expect(sideHudClears(view, NONE, 296)).toBe(false);
    expect(sideHudFits(view, 1440, 900, 296, NONE)).toBe(false);
    expect(sideHudFits(view, 1440, NONE, 296, 389)).toBe(false);
    for (const [vw, vh, panelRight, barH] of [
      [NONE, 375, 296, 122],
      [812, NONE, 296, 122],
      [812, 375, NONE, 122],
      [812, 375, 296, NONE],
      [Infinity, 375, 296, 122],
      [812, 375, -Infinity, 122],
    ] as const) {
      const { layout, view: table } = barOrColumn(bounds, vw, vh, 1, panelRight, barH);
      expect(layout, [vw, vh, panelRight, barH].join()).toBe("bar");
      expect(Number.isFinite(table.scale) && table.scale > 0).toBe(true);
    }
  });
});
