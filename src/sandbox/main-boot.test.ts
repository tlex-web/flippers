// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import indexHtml from "../../index.html?raw";
import { BESTRANK_KEY } from "../game/ranks";

// The real page boot (RANK-03): index.html's body, then main.ts, then one frame. Every other
// test of the best rank hands its own storage to the parts, so none of them notices when
// main.ts hands them another one, or none. Only the canvas, the frame clock and matchMedia,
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

/** Load the page as after a reload and run its first frame. */
async function loadPage(): Promise<void> {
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
  const first = frames[0];
  if (!first) throw new Error("main.ts asked for no frame");
  first(performance.now() + 16);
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
