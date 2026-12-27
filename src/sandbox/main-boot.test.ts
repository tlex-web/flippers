// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import indexHtml from "../../index.html?raw";
import { BESTRANK_KEY } from "../game/ranks";

// The real page boot (RANK-03): index.html's body, then main.ts, then one frame. Every other
// test of the best rank hands its own storage to the parts, so none of them notices when
// main.ts hands them another one, or none. The same goes for the HUD and the rules of the
// multiball (11-13). Only the canvas, the frame clock and matchMedia,
// which jsdom does not have, are stood in for.

vi.setConfig({ testTimeout: 30_000 });

/** A 2D context that takes every call and every property. */
function blankContext(): unknown {
  const stored = new Map<PropertyKey, unknown>();
  const answer: unknown = new Proxy(function () {}, {
    get: (_, key) => {
      if (stored.has(key)) return stored.get(key);
      if (key === Symbol.toPrimitive) return () => 0;
      return answer;
    },
    set: (_, key, value) => {
      stored.set(key, value);
      return true;
    },
    apply: () => answer,
  });
  return answer;
}

/** What `window.localStorage` answers. Node has one of its own, so each test says which. */
function localStorageGetter(get: () => unknown): void {
  Object.defineProperty(window, "localStorage", { configurable: true, get });
}

/** Load the page as after a reload and run its first frame. Returns what runs the next one. */
async function loadPage(): Promise<() => void> {
  vi.resetModules();
  const page = new DOMParser().parseFromString(indexHtml, "text/html");
  page.querySelectorAll("script").forEach((script) => script.remove());
  document.body.innerHTML = page.body.innerHTML;
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => frames.push(frame));
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => blankContext() as never,
  );
  await import("./main");
  let now = performance.now();
  const next = (): void => {
    const frame = frames.shift();
    if (!frame) throw new Error("main.ts asked for no frame");
    frame((now += 17));
  };
  next();
  return next;
}

const bestRankLine = (): string | null | undefined =>
  document.getElementById("hud-best-rank")?.textContent;

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the best rank on the page after a reload (RANK-03)", () => {
  it("shows the rank the browser has stored", async () => {
    const stored = new Map([[BESTRANK_KEY, "4"]]);
    localStorageGetter(() => ({
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    }));
    await loadPage();
    expect(bestRankLine()).toBe("BEST SKYKEEPER");
  });

  it("loads and shows none when storage is blocked", async () => {
    localStorageGetter(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    await loadPage();
    expect(bestRankLine()).toBe("");
    expect(document.getElementById("hud-score")?.textContent).toBe("0");
  });
});

describe("the multiball on the page (11 D-39, T-11-31)", () => {
  it("both lines read the rules of the game that main.ts plays", async () => {
    localStorageGetter(() => null);
    const next = await loadPage();
    const text = (id: string) => document.getElementById(id)?.textContent;
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Enter" }));
    next();
    expect([text("hud-status"), text("hud-mission")]).toEqual(["", "SHOOT THE SAUCER"]);
    // The same module that main.ts has loaded.
    const { Multiball } = await import("../game/multiball");
    vi.spyOn(Multiball.prototype, "getPhase").mockReturnValue("locked");
    next();
    expect(text("hud-status")).toBe("BALL LOCKED · LAUNCH");
    expect(text("hud-mission")).toBe("LAUNCH THE BALL");
  });

  it("the lamps and the observer read them too (11-14)", async () => {
    localStorageGetter(() => null);
    const next = await loadPage();
    const { Multiball } = await import("../game/multiball");
    // Only the lamps ask what a catch would do, and only the observer counts the jackpots.
    const use = vi.spyOn(Multiball.prototype, "getSaucerUse");
    const count = vi.spyOn(Multiball.prototype, "getJackpotCount");
    for (let n = 0; n < 3; n++) next();
    expect(use).toHaveBeenCalled();
    expect(count).toHaveBeenCalled();
  });

  it("draws the plunger of a ball that starts by itself, at the render point of the frame (11-17)", async () => {
    localStorageGetter(() => null);
    const next = await loadPage();
    const { PlungerMotion } = await import("../render/plunger-motion");
    const { TableRenderer } = await import("../render/table-renderer");
    const update = vi.spyOn(PlungerMotion.prototype, "update");
    const pullAt = vi.spyOn(PlungerMotion.prototype, "pullAt").mockReturnValue(0.625);
    const draw = vi.spyOn(TableRenderer.prototype, "draw");
    next();
    expect(update).toHaveBeenCalled();
    const frame = draw.mock.lastCall?.[0];
    expect(frame?.plungerPull).toBe(0.625);
    expect(frame?.plungerCharge).toBe(0);
    expect(pullAt).toHaveBeenLastCalledWith(0, frame?.alpha);
  });
});
