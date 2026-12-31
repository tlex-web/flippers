/// <reference types="vite/client" />
import { JSDOM } from "jsdom";
import { describe, it, expect, vi } from "vitest";

import indexHtml from "../../index.html?raw";
import { BONUS_MAX_ROWS } from "../game/bonus";
import { MISSIONS, NO_MISSION } from "../game/missions";
import {
  BANK_CLEAR_POINTS,
  MISSION_POINTS,
  MISSION_STEP_POINTS,
  ORBIT_POINTS,
  SKILL_SHOT_MAX_POINTS,
  SWEEP_THREE_POINTS,
} from "../game/tuning";
import { FlipperInput } from "../input/flipper-input";
import { PlungerInput } from "../input/plunger-input";
import { HUD_BAR_GAP_CSS, HUD_SIDE_GAP_CSS } from "../render/view-transform";
import {
  ballText,
  bestRankText,
  bestText,
  HINT_READY_ATTR,
  FROZEN_TIME_ATTR,
  LOW_TIME_ATTR,
  MISSION_NAMES,
  missionCountText,
  missionText,
  missionTimeText,
  RANK_NAMES,
  rankText,
  statusText,
  type StatusCode,
} from "./hud";

/**
 * HUD bar and column (06.4, 10 D-20, D-30; GAME-01, MISS-03): main.ts sets data-hud on #sandbox
 * when the side panel has no room, and index.html turns the panel into a bar above the table or
 * a column beside it. These are string checks on the style block (the project's raw-import
 * idiom); the pixels are measured by look/hud-widths.mjs of Phase 10.
 */

const style = /<style>([\s\S]*?)<\/style>/.exec(indexHtml)?.[1] ?? "";

/** The bar-mode container selector, escaped for a RegExp. */
const BAR = String.raw`#sandbox\[data-hud="bar"\]`;
const COLUMN = String.raw`#sandbox\[data-hud="column"\]`;
/** Both of them in one selector. */
const BOTH = String.raw`#sandbox:is\(\[data-hud="bar"\], \[data-hud="column"\]\)`;

/**
 * A rule of the layout `container` for `sel` (a RegExp source under it) whose block holds
 * `decl`. The selector may sit anywhere in a selector list, and the rule may name both layouts.
 */
function layoutRule(container: string, sel: string, decl: string): RegExp {
  return new RegExp(String.raw`(?:${container}|${BOTH})\s+${sel}(?:\s*,[^{]*)?\s*\{[^}]*${decl}`);
}
const barRule = (sel: string, decl: string): RegExp => layoutRule(BAR, sel, decl);
const columnRule = (sel: string, decl: string): RegExp => layoutRule(COLUMN, sel, decl);

/** The number of code points in `s` (what a reader counts as characters). */
const cp = (s: string): number => [...s].length;

/** The place of the longest of `texts`. */
const longest = (texts: readonly string[]): number => {
  const lengths = texts.map(cp);
  return lengths.indexOf(Math.max(...lengths));
};

/**
 * The worst-case value for every status code (06.4 WR-02). Exhaustive, so a
 * new StatusCode fails tsc here until its worst case is listed. Fixed texts
 * take 0; the skill shot is capped; BONUS has no cap, but 9,999,999,999,999
 * renders as 23 code points and any reachable bonus is far below it. For a
 * list of texts the value is the number of the longest one.
 */
const WORST: Record<StatusCode, number> = {
  none: 0,
  tilt: 0,
  tiltNoBonus: 0,
  newHighScore: 0,
  ballLocked: 0,
  lastChance: 0,
  doubleDawn: 0,
  oneBall: 0,
  shootOrbit: 0,
  firstLightLaunch: 0,
  firstLightStart: 0,
  // 188 jackpots, more than any First Light has time for.
  firstLightEnd: 14_100_000,
  firstLightLit: 1 + longest([1, 2].map((which) => statusText("firstLightLit", which))),
  missionsDouble: 0,
  jackpot: 1_000_000,
  jackpotLit: 1_000_000,
  lock: 1 + longest([1, 2, 3].map((which) => statusText("lock", which))),
  ballSaved: 0,
  attract: 0,
  gameOver: 0,
  warning: 0,
  skillShot: SKILL_SHOT_MAX_POINTS,
  bonus: 9_999_999_999_999,
  orbit: ORBIT_POINTS,
  bankCleared: BANK_CLEAR_POINTS,
  sweep: SWEEP_THREE_POINTS,
  missionStarted: longest(MISSIONS.map((_, mission) => statusText("missionStarted", mission))),
  missionDone: MISSION_POINTS + MISSION_STEP_POINTS * (MISSIONS.length - 1),
  rankUp: longest(RANK_NAMES) + 1,
  missionTimeUp: 0,
};

/** A synthetic keydown with a spied `preventDefault` (the src/input test idiom). */
function ev(code: string, repeat = false) {
  return { code, repeat, preventDefault: vi.fn() };
}

/** Each key cap the bar-mode hint shows, and the event code it names. */
const KEY_CODE = {
  Space: "Space",
  "←": "ArrowLeft",
  "→": "ArrowRight",
} as const;

/** The bar-mode hint's inner markup ("" when it is missing). */
function hintBody(): string {
  const m = /<p id="hud-hint" class="hud-hint">([\s\S]*?)<\/p>/.exec(indexHtml);
  expect(m).not.toBeNull();
  return m?.[1] ?? "";
}

/** The declarations of the first block that `re` captures, by property. */
function declarations(re: RegExp): Readonly<Record<string, string>> {
  const body = (re.exec(style)?.[1] ?? "").replace(/\/\*[\s\S]*?\*\//g, "");
  return Object.fromEntries(
    [...body.matchAll(/([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]?.trim()]),
  );
}

/** The first number captured by `re` in the style block (NaN when absent). */
function num(re: RegExp): number {
  return Number(re.exec(style)?.[1]);
}

describe("index.html narrow-viewport HUD bar (06.4; GAME-01)", () => {
  it("stacks #sandbox in a column with a gap equal to HUD_BAR_GAP_CSS", () => {
    expect(style).toMatch(new RegExp(String.raw`${BAR}\s*\{[^}]*flex-direction:\s*column`));
    expect(style).toMatch(
      new RegExp(String.raw`${BAR}\s*\{[^}]*[\s;{]gap:\s*${HUD_BAR_GAP_CSS}px`),
    );
  });

  it("puts the bar-mode .hud in normal flow above the canvas", () => {
    expect(style).toMatch(new RegExp(String.raw`${BAR}\s+\.hud\s*\{[^}]*position:\s*static`));
    expect(style).toMatch(new RegExp(String.raw`${BAR}\s+\.hud\s*\{[^}]*order:\s*-1`));
  });

  it("keeps the base .hud a fixed side panel", () => {
    expect(style).toMatch(/^\s*\.hud\s*\{[^}]*position:\s*fixed/m);
  });

  it("UI acceptance 4: the bar has exactly four rows, and nothing in a fifth", () => {
    expect(style).toMatch(barRule(String.raw`\.hud`, String.raw`display:\s*grid`));
    expect(style).toMatch(
      barRule(
        String.raw`\.hud`,
        String.raw`grid-template-areas:\s*"rank\s+rank"\s*"score\s+mute"\s*"mission\s+mission"\s*"status\s+status";`,
      ),
    );
    const cells: Readonly<Record<string, string>> = {
      "hud-rank-line": "rank",
      "hud-score": "score",
      "hud-controls": "mute",
      "hud-mission-line": "mission",
      "hud-status": "status",
      "hud-hint": "status",
    };
    for (const [name, area] of Object.entries(cells)) {
      expect(style).toMatch(barRule(String.raw`\.${name}`, String.raw`grid-area:\s*${area};`));
    }
    // Whatever else stands in the panel is out of the grid: hidden, or taken out of the flow.
    const markup = indexHtml.slice(indexHtml.indexOf('<div id="hud" '));
    const { document } = new JSDOM(markup.slice(0, markup.indexOf('<div id="hud-bonus" '))).window;
    const panel = document.querySelector("#hud");
    const others = [...(panel?.children ?? [])]
      .map((el) => el.classList[0] ?? el.tagName)
      .filter((name) => !(name in cells));
    expect(others).toEqual(["hud-label", "visually-hidden", "hud-controls-note"]);
  });

  it("takes the SCORE label out of view in the bar, but leaves it to assistive tech", () => {
    const label = String.raw`\.hud-label`;
    for (const decl of [
      String.raw`position:\s*absolute`,
      String.raw`width:\s*1px`,
      String.raw`height:\s*1px`,
      String.raw`margin:\s*-1px`,
      String.raw`overflow:\s*hidden`,
      String.raw`clip-path:\s*inset\(50%\)`,
    ]) {
      expect(style).toMatch(barRule(label, decl));
    }
    expect(style).not.toMatch(barRule(label, String.raw`(?:display:\s*none|visibility:)`));
    expect(indexHtml).toMatch(/<div class="hud-label">SCORE<\/div>/);
  });

  it("UI acceptance 4: each row has one height in every state, 122.8 px for the bar", () => {
    /** Font size times line height of a base rule, with what the bar changes. */
    const height = (name: string): number => {
      const base = declarations(
        new RegExp(String.raw`^      (?:[^{}]*,\s*)?\.${name}(?:,[^{]*)?\s*\{([^}]*)\}`, "m"),
      );
      const bar = declarations(new RegExp(String.raw`${BAR}\s+\.${name}\s*\{([^}]*)\}`));
      const size = Number.parseFloat(bar["font-size"] ?? base["font-size"] ?? "");
      const line = Number(bar["line-height"] ?? base["line-height"]);
      expect(size * line, name).toBeGreaterThan(0);
      return size * line;
    };
    expect(height("hud-rank-line")).toBe(20);
    expect(height("hud-mission-line")).toBe(20);
    expect(height("hud-score")).toBeCloseTo(33.6, 9);
    expect(height("hud-status")).toBeCloseTo(19.2, 9);
    // An empty line keeps its height by a reserve of the same size. The score is never empty.
    const lines = /^ {6}\.hud-rank-line,\s*\.hud-mission-line\s*\{([^}]*)\}/m.exec(style)?.[1];
    expect(lines).toMatch(/line-height:\s*1\.25;/);
    expect(lines).toMatch(/min-height:\s*1\.25em;/);
    expect(lines).toMatch(/white-space:\s*nowrap;/);
    expect(style).toMatch(/^\s*\.hud-status\s*\{[^}]*min-height:\s*1\.2em;/m);
    // Padding 8 + 8, border 1 + 1, three gaps of 4, which the bar takes from the base rule.
    expect(style).toMatch(/^ {6}\.hud\s*\{[^}]*row-gap:\s*4px;/m);
    expect(style).not.toMatch(barRule(String.raw`\.hud`, String.raw`row-gap:`));
    expect(style).toMatch(barRule(String.raw`\.hud`, String.raw`padding:\s*8px 12px;`));
    const rows = ["hud-rank-line", "hud-score", "hud-mission-line", "hud-status"].map(height);
    expect(rows.reduce((sum, h) => sum + h, 16 + 2 + 3 * 4)).toBeCloseTo(122.8, 9);
  });

  it("no rule of a layout hides a line or a cell of it", () => {
    for (const [, selector = "", body = ""] of style.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
      if (!/display:\s*none/.test(body)) continue;
      expect(selector).not.toMatch(/hud-(?:rank|ball|best|mission|score|status)/);
    }
  });

  it("gives the status row its grid area and a line-height", () => {
    expect(style).toMatch(barRule(String.raw`\.hud-status`, String.raw`grid-area:\s*status`));
    expect(style).toMatch(barRule(String.raw`\.hud-status`, String.raw`line-height:`));
  });

  it("keeps only the Mute row of the controls list, in the mute cell", () => {
    expect(style).toMatch(barRule(String.raw`\.hud-controls`, String.raw`grid-area:\s*mute`));
    // By class, not by position (06.4 IN-03).
    expect(style).toMatch(
      barRule(
        String.raw`\.hud-controls\s*>\s*:not\(\.hud-controls-mute\)`,
        String.raw`display:\s*none`,
      ),
    );
    expect(indexHtml.match(/class="hud-controls-mute"/g)?.length).toBe(2);
    expect(indexHtml).toMatch(
      /<dt class="hud-controls-mute">Mute<\/dt>\s*<dd class="hud-controls-mute">[\s\S]*?id="hud-mute"[\s\S]*?<\/dd>/,
    );
  });

  it("06.4 IN-01: bar and column drop the word Mute while MUTED shows, and the side panel does not", () => {
    const word = /([^{}]*:has\(\.hud-mute:not\(:empty\)\)[^{}]*)\{([^}]*)\}/g;
    const rules = [...style.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(word)];
    // One rule, held to the two layouts: without its first part it hides every label of the list.
    expect(rules.map(([, selector]) => selector?.trim().replace(/\s+/g, " "))).toEqual([
      '#sandbox:is([data-hud="bar"], [data-hud="column"]) .hud-controls:has(.hud-mute:not(:empty)) > dt',
    ]);
    expect(rules[0]?.[2]?.trim()).toBe("display: none;");
    // The cell is a flex row: in the grid of the list, the column of the word would stay.
    for (const rule of [barRule, columnRule]) {
      expect(style).toMatch(rule(String.raw`\.hud-controls`, String.raw`display:\s*flex;`));
    }
    expect(style).toMatch(/^ {6}\.hud-controls\s*\{[^}]*display:\s*grid;/m);
    // MuteView writes the marker, and nothing else may stand in it.
    expect(indexHtml).toContain('<span id="hud-mute" class="hud-mute"></span>');
  });

  it("the score and MUTED fit side by side at 320 px, up to 0.63 em per character", () => {
    const score = declarations(new RegExp(String.raw`${BAR}\s+\.hud-score\s*\{([^}]*)\}`));
    const mute = declarations(/^\s*\.hud-mute\s*\{([^}]*)\}/m);
    const [scorePx, spacing] = [score["font-size"], mute["letter-spacing"]].map((v = "") =>
      Number.parseFloat(v),
    ) as [number, number];
    // Key cap: one letter at 12 px, at least 1.2em, padding 4 + 4, border 1 + 1. Then 4 + 4.
    const cap = Math.max(0.63 * 12, 1.2 * 12) + 10;
    const muted = cap + 8 + 5 * (0.63 + spacing) * 12;
    expect(cp("99,999,999") * 0.63 * scorePx + 12 + muted).toBeLessThanOrEqual(320 - 42);
  });

  it("hides the Windows note and the dev readout", () => {
    expect(style).toMatch(barRule(String.raw`\.hud-controls-note`, String.raw`display:\s*none`));
    expect(style).toMatch(barRule(String.raw`\.hud-diag`, String.raw`display:\s*none`));
  });

  it("never lets flex shrink the canvas", () => {
    expect(style).toMatch(/#stage\s*\{[^}]*flex:\s*none/);
  });

  it("sizes #sandbox with 100vh then the 100dvh override", () => {
    expect(style).toMatch(/#sandbox\s*\{[^}]*min-height:\s*100vh;[^}]*min-height:\s*100dvh/);
  });

  it("has no width-based media query (the layout switch is measured)", () => {
    expect(style).not.toMatch(/@media[^{]*width/);
  });
});

/** The column beside the table in a short window (10-11, 10 D-30, UI-06). */
describe("index.html HUD column (10-11; MISS-03)", () => {
  const container = declarations(new RegExp(String.raw`${COLUMN}\s*\{([^}]*)\}`));
  const panel = declarations(new RegExp(String.raw`${COLUMN}\s+\.hud\s*\{([^}]*)\}`));

  it("stands beside the table, which is centered in the window when there is room", () => {
    expect(container["display"]).toBe("grid");
    expect(container["grid-template-columns"]).toBe("minmax(max-content, 1fr) auto minmax(0, 1fr)");
    // In the flow, or its track would not know its width.
    expect(panel["position"]).toBe("static");
    expect(panel["grid-area"]).toBe("1 / 1");
    expect(style).toMatch(new RegExp(String.raw`${COLUMN}\s+#stage\s*\{[^}]*grid-area:\s*1 \/ 2;`));
  });

  it("has the place, the padding and the gap to the table of the side panel", () => {
    const side = declarations(/^ {6}\.hud\s*\{([^}]*)\}/m);
    expect([side["top"], side["left"]]).toEqual(["16px", "16px"]);
    expect(panel["margin"]).toBe(`${HUD_SIDE_GAP_CSS}px`);
    expect([panel["align-self"], panel["justify-self"]]).toEqual(["start", "start"]);
    expect(panel["padding"]).toBeUndefined();
    expect(side["padding"]).toBe("12px 16px");
    // The width of the side panel comes from the reserve of the status line, so it stays.
    expect(style).not.toMatch(columnRule(String.raw`\.hud-status`, "min-width"));
  });

  it("shows what the bar shows in five rows, with the SCORE label in view and a score of 32 px", () => {
    expect(panel["grid-template-areas"]).toMatch(
      /^"label\s+mute"\s*"score\s+score"\s*"rank\s+rank"\s*"mission\s+mission"\s*"status\s+status"$/,
    );
    for (const [name, area] of Object.entries({
      "hud-label": "label",
      "hud-controls": "mute",
      "hud-score": "score",
      "hud-rank-line": "rank",
      "hud-mission-line": "mission",
      "hud-status": "status",
      "hud-hint": "status",
    })) {
      expect(style, name).toMatch(
        columnRule(String.raw`\.${name}`, String.raw`grid-area:\s*${area};`),
      );
    }
    expect(style).not.toMatch(columnRule(String.raw`\.hud-label`, "clip-path"));
    expect(style).not.toMatch(columnRule(String.raw`\.hud-score`, "font-size"));
  });

  it("leaves out the controls list but for Mute, the Windows note and the readout", () => {
    for (const sel of [
      String.raw`\.hud-controls\s*>\s*:not\(\.hud-controls-mute\)`,
      String.raw`\.hud-controls-note`,
      String.raw`\.hud-diag`,
    ]) {
      expect(style, sel).toMatch(columnRule(sel, String.raw`display:\s*none`));
    }
  });
});

/**
 * Rank line and mission line (10-05, 10 D-17 to D-19): the markup in the order of the side
 * panel, and the CSS that holds each line at one height.
 */
describe("index.html rank line and mission line (10-05; MISS-03, RANK-02)", () => {
  const hud = indexHtml.slice(
    indexHtml.indexOf('<div id="hud" '),
    indexHtml.indexOf('<div id="hud-bonus" '),
  );

  it("stand between the score and the status line, their cells from left to right", () => {
    expect([...hud.matchAll(/ class="([^"]+)"/g)].map((m) => m[1]).slice(0, 16)).toEqual([
      "hud",
      "hud-label",
      "hud-score",
      "hud-rank-line",
      "hud-rank",
      "hud-ball",
      "hud-best-rank",
      "hud-mission-line",
      "hud-mission",
      "hud-best",
      "hud-mission-count",
      "hud-mission-time",
      "hud-status",
      "hud-hint",
      "hud-controls",
      "hud-controls-mute",
    ]);
  });

  it("lie each in one grid cell over the full width, not in the columns of score and Mute", () => {
    expect(style).toMatch(/^ {6}\.hud-rank-line,\s*\.hud-mission-line\s*\{[^}]*display:\s*grid;/m);
    expect(style).toMatch(
      /^ {6}\.hud-rank,\s*\.hud-ball,\s*\.hud-best-rank\s*\{[^}]*grid-area:\s*1 \/ 1;/m,
    );
    expect(style).toMatch(/^ {6}\.hud-ball,\s*\.hud-best-rank\s*\{[^}]*justify-self:\s*end;/m);
    expect(style).toMatch(
      /\.hud-mission-line\s*\{[^}]*grid-template-columns:\s*1fr auto auto;\s*column-gap:\s*12px;/,
    );
    expect(style).toMatch(
      /\.hud-rank-line,\s*\.hud-mission-line\s*\{[^}]*font-variant-numeric:\s*tabular-nums;/,
    );
    expect(style).toMatch(/^ {6}\.hud-mission,\s*\.hud-best\s*\{[^}]*grid-area:\s*1 \/ 1;/m);
  });

  it("have the colors of the contract, and the low time neither moves nor blinks", () => {
    const color = (name: string): string | undefined => {
      const rules = [...style.matchAll(/^ {6}((?:\.[\w-]+,\s*)*\.[\w-]+)\s*\{([^}]*)\}/gm)];
      return rules
        .filter(([, selector]) => selector?.split(/,\s*/).includes(`.${name}`))
        .map(([, , body]) => /[\s;{]color:\s*([^;]+);/.exec(body ?? "")?.[1])
        .filter((c) => c !== undefined)
        .at(-1);
    };
    expect(["hud", "hud-ball", "hud-best-rank", "hud-best", "hud-mission"].map(color)).toEqual([
      "var(--text)",
      "var(--text-soft)",
      "var(--text-soft)",
      "var(--text-soft)",
      "var(--goal)",
    ]);
    // Rank, count and time take the color of the panel.
    expect(["hud-rank", "hud-mission-count", "hud-mission-time"].map(color)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(LOW_TIME_ATTR).toBe("data-low");
    // Weight and color, and nothing else: a monospace bold is as wide as the regular one.
    const low = new RegExp(String.raw`\.hud-mission-time\[${LOW_TIME_ATTR}="true"\]\s*\{([^}]*)\}`);
    expect(declarations(low)).toEqual({ "font-weight": "700", color: "var(--status)" });
  });

  it("the frozen time is muted and as light as the count (UI acceptance 17, 11 D-25)", () => {
    expect(FROZEN_TIME_ATTR).toBe("data-frozen");
    const frozen = new RegExp(
      String.raw`\.hud-mission-time\[${FROZEN_TIME_ATTR}="true"\]\s*\{([^}]*)\}`,
    );
    expect(declarations(frozen)).toEqual({ "font-weight": "400", color: "var(--text-muted)" });
  });

  it("are never announced: the page has two live regions, status line and mute (T-10-14)", () => {
    expect(indexHtml.match(/aria-live=/g)).toHaveLength(2);
    const live = [...indexHtml.matchAll(/<[^>]*\bid="([^"]+)"[^>]*aria-live=/g)].map((m) => m[1]);
    expect(live).toEqual(["hud-status", "hud-mute-live"]);
    const lines = hud.slice(hud.indexOf("hud-rank-line"), hud.indexOf('id="hud-status"'));
    expect(lines).toContain("hud-mission-time");
    expect(lines).not.toMatch(/role=|aria-/);
  });
});

/**
 * The bonus panel (10-04, 10 D-26 to D-28): a slot for every row a tally can have, the rank
 * row under them, and TOTAL on a line of its own.
 */
describe("index.html bonus panel (10-04; BONUS-01)", () => {
  /** The markup of the panel, each tag on one line. */
  const panel = indexHtml
    .slice(indexHtml.indexOf('<div id="hud-bonus" '), indexHtml.indexOf('<div id="hud-diag"'))
    .replace(/\s+/g, " ")
    .replace(/ >/g, ">");

  it("has a hidden slot with label and value for each row, then the rank row, then TOTAL", () => {
    expect([...panel.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1])).toEqual([
      "hud-bonus",
      ...Array.from({ length: BONUS_MAX_ROWS }, (_, i) => [
        `hud-bonus-row-${i}`,
        `hud-bonus-label-${i}`,
        `hud-bonus-value-${i}`,
      ]).flat(),
      "hud-bonus-rank-row",
      "hud-bonus-rank",
      "hud-bonus-multiplier",
      "hud-bonus-total-row",
      "hud-bonus-total",
    ]);
    const slots = panel.match(/<div id="hud-bonus-(?:row-\d|rank-row)"[^>]*>/g) ?? [];
    expect(slots).toHaveLength(BONUS_MAX_ROWS + 1);
    for (const slot of slots) expect(slot).toMatch(/ hidden data-revealed="false">$/);
  });

  it("stays silent: the panel is aria-hidden and has no live region", () => {
    expect(panel).toMatch(/^<div id="hud-bonus"[^>]* aria-hidden="true">/);
    expect(panel).not.toMatch(/aria-live|role=/);
  });

  it("keeps the hidden rule for every line of the panel that sets a display", () => {
    expect(style).toMatch(
      /\.hud-bonus\[hidden\],\s*\.hud-bonus-row\[hidden\]\s*\{\s*display:\s*none/,
    );
    const lines = panel.match(/<div id="hud-bonus-[^>]*>/g) ?? [];
    expect(lines).toHaveLength(BONUS_MAX_ROWS + 2);
    for (const line of lines) expect(line).toMatch(/class="hud-bonus-row[ "]/);
  });

  it("sets the rank row in bold lantern white, a color of its own", () => {
    expect(style).toMatch(/:root\s*\{[^}]*--goal:\s*#fff1d6;/);
    const rank = /^\s*\.hud-bonus-rank-row\s*\{([^}]*)\}/m.exec(style)?.[1];
    expect(rank).toMatch(/font-weight:\s*700;/);
    expect(rank).toMatch(/color:\s*var\(--goal\);/);
    expect(panel).toMatch(/id="hud-bonus-rank-row" class="hud-bonus-row hud-bonus-rank-row"/);
  });

  it("gives TOTAL a flex line of its own, outside the columns of the rows", () => {
    const total = /^\s*\.hud-bonus-total\s*\{([^}]*)\}/m.exec(style)?.[1];
    expect(total).toMatch(/display:\s*flex;/);
    expect(total).toMatch(/justify-content:\s*space-between;/);
    expect(total).toMatch(/[\s;{]gap:\s*12px;/);
    // Same weight as .hud-bonus-row, which sets a grid, so it has to come after it.
    expect(style.search(/^\s*\.hud-bonus-total\s*\{/m)).toBeGreaterThan(
      style.search(/^\s*\.hud-bonus-row\s*\{/m),
    );
  });
});

/** The place and size of the bonus panel in each layout (10-11, 10-UI-SPEC, "Bonus panel"). */
describe("index.html bonus panel beside bar and column (10-11; BONUS-01)", () => {
  const side = declarations(/^ {6}\.hud-bonus\s*\{([^}]*)\}/m);
  /** What the column has for itself: the last block for it, after the one it shares. */
  const column = declarations(
    new RegExp(String.raw`(?<!,\s*)${COLUMN}\s+\.hud-bonus\s*\{([^}]*)\}`),
  );

  it("is 288 px wide with its border and has 16 px of padding", () => {
    for (const rule of [barRule, columnRule]) {
      for (const decl of [
        String.raw`box-sizing:\s*border-box;`,
        String.raw`[\s;{]width:\s*288px;`,
        String.raw`padding:\s*16px;`,
      ]) {
        expect(style).toMatch(rule(String.raw`\.hud-bonus`, decl));
      }
    }
    expect([side["min-width"], side["padding"], side["width"]]).toEqual([
      "240px",
      "16px 24px",
      undefined,
    ]);
  });

  /** What the bar has for itself. */
  const bar = declarations(new RegExp(String.raw`(?<!,\s*)${BAR}\s+\.hud-bonus\s*\{([^}]*)\}`));

  it("has its middle at half the window's height in all three layouts", () => {
    expect([side["position"], side["top"], side["left"], side["transform"]]).toEqual([
      "fixed",
      "50%",
      "50%",
      "translate(-50%, -50%)",
    ]);
    expect([bar["top"], bar["left"], bar["position"]]).toEqual([undefined, undefined, undefined]);
    // The column places it anew, in the box of #sandbox, which is as high as the window.
    expect([column["top"], column["transform"]]).toEqual([undefined, "translateY(-50%)"]);
    const box = declarations(new RegExp(String.raw`${COLUMN}\s*\{([^}]*)\}`));
    expect(box["position"]).toBe("relative");
  });

  it("moves down in a low window with a bar, just far enough to keep 8 px clear of it", () => {
    // The table and its border of 1 px begin 8 px below the bar, and bar, gap and table together
    // are centered in the window: this is where the table begins, seen from the window's middle.
    const top = `(var(--bar-height) + ${HUD_BAR_GAP_CSS}px - var(--table-height) - 2px) / 2`;
    const transform = bar["transform"]?.replace(/\s+/g, " ").replace("( ", "(").replace(" )", ")");
    expect(transform).toBe(`translate(-50%, max(-50%, ${top}))`);
  });

  it("is centered on the table in the column layout, starts at the edge of a narrower one, and moves left where the window ends", () => {
    // The columns from the table on: 0 is the table's edge, 100% the window's.
    expect(column["position"]).toBe("absolute");
    expect(column["grid-column"]).toBe("2 / -1");
    const centered = "max(0px, (var(--table-width) + 2px - 288px) / 2)";
    expect(column["left"]).toBe(`min(${centered}, 100% - 288px - 16px)`);
    expect(style).toMatch(/#stage\s*\{[^}]*border:\s*1px solid/);
  });
});

/**
 * Bar-mode control hint (06.4.1, 06.4-UI-REVIEW fix 1; ready-only per 06.4.1.1
 * D-01, D-03): a static line after #hud-status that shares the status cell. It
 * is hidden by default and shows only while HudView, not the status text, marks
 * it data-ready (the ball in play rests on the plunger and no status shows), so
 * a narrow-window player learns the launch keys at the plunger and the bar
 * never changes height.
 */
describe("index.html bar-mode control hint, ready-only (06.4.1, 06.4.1.1 D-01, D-03; GAME-01)", () => {
  it("keeps the hint the next element after #hud-status (reading order)", () => {
    // The status div is empty, and the next tag after it opens the hint.
    const next = /id="hud-status"[^>]*><\/div>\s*(<[^>]*>)/.exec(indexHtml)?.[1];
    expect(next).toBe('<p id="hud-hint" class="hud-hint">');
  });

  it("is static: no role and no aria-live", () => {
    expect(indexHtml.match(/<p id="hud-hint" class="hud-hint"/g)?.length).toBe(1);
    expect(indexHtml).not.toMatch(/<p id="hud-hint" class="hud-hint"[^>]*\b(role|aria-)/);
  });

  it('reads "Hold Space to launch · ← → flip" in at most 31 code points', () => {
    const text = hintBody()
      .replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    expect(text).toBe("Hold Space to launch · ← → flip");
    expect(cp(text)).toBeLessThanOrEqual(31);
  });

  it("shows exactly the Space, ← and → caps, none with a data-code", () => {
    const caps = [...hintBody().matchAll(/<kbd([^>]*)>([^<]*)<\/kbd\s*>/g)];
    expect(caps.map((m) => m[2])).toEqual(Object.keys(KEY_CODE));
    for (const m of caps) {
      expect(m[1]).not.toMatch(/data-code/);
    }
  });

  it("names live bindings: Space launches, ← and → flip", () => {
    const plunger = new PlungerInput();
    plunger.handleKeyDown(ev(KEY_CODE.Space));
    expect(plunger.drainEdges().press).toBe(true);

    const left = new FlipperInput();
    left.handleKeyDown(ev(KEY_CODE["←"]));
    expect(left.drainEdges().leftPress).toBe(true);

    const right = new FlipperInput();
    right.handleKeyDown(ev(KEY_CODE["→"]));
    expect(right.drainEdges().rightPress).toBe(true);
  });

  it("hides the hint beside the full controls list of the side panel", () => {
    expect(style).toMatch(/^\s*\.hud-hint\s*\{[^}]*display:\s*none/m);
  });

  it("shares the status cell in bar and column and never widens the grid", () => {
    const hint = String.raw`\.hud-hint`;
    for (const decl of [
      String.raw`display:\s*block`,
      String.raw`grid-area:\s*status`,
      String.raw`min-width:\s*0`,
      String.raw`margin:\s*0`,
      String.raw`overflow:\s*hidden`,
      String.raw`white-space:\s*nowrap`,
      String.raw`text-overflow:\s*ellipsis`,
      String.raw`font-size:\s*12px`,
      String.raw`line-height:\s*1\.6`,
    ]) {
      expect(style).toMatch(barRule(hint, decl));
      expect(style).toMatch(columnRule(hint, decl));
    }
  });

  it("hides the bar hint by default, by visibility (06.4.1.1 D-03)", () => {
    for (const rule of [barRule, columnRule]) {
      expect(style).toMatch(rule(String.raw`\.hud-hint`, String.raw`visibility:\s*hidden`));
    }
  });

  it("shows the bar hint only on the ready attribute, by visibility, never display (06.4.1.1 D-03)", () => {
    expect(HINT_READY_ATTR).toBe("data-ready");
    for (const container of [BAR, COLUMN]) {
      const m = new RegExp(
        String.raw`${container}\s+\.hud-hint\[${HINT_READY_ATTR}="true"\][^{}]*\{([^}]*)\}`,
      ).exec(style);
      expect(m).not.toBeNull();
      expect(m?.[1]).toMatch(/visibility:\s*visible/);
      expect(m?.[1]).not.toMatch(/display:/);
    }
  });

  it("couples no :empty selector to the hint (06.4.1-UI-REVIEW fix 3)", () => {
    expect(style).not.toMatch(/:empty[^{]*\.hud-hint/);
    expect(style).not.toMatch(/\.hud-hint[^{]*:empty/);
  });

  it("gives the hint the status row's line box, so the bar keeps one height", () => {
    const statusFont = num(/^\s*\.hud-status\s*\{[^}]*font-size:\s*([\d.]+)px/m);
    const statusLine = num(/^\s*\.hud-status\s*\{[^}]*line-height:\s*([\d.]+)/m);
    expect(statusFont * statusLine).toBeGreaterThan(0);
    for (const rule of [barRule, columnRule]) {
      const hintFont = num(rule(String.raw`\.hud-hint`, String.raw`font-size:\s*([\d.]+)px`));
      const hintLine = num(rule(String.raw`\.hud-hint`, String.raw`line-height:\s*([\d.]+)`));
      expect(hintFont * hintLine).toBeCloseTo(statusFont * statusLine, 9);
      // Neither layout gives the status line another line box.
      expect(style).toMatch(rule(String.raw`\.hud-status`, String.raw`grid-area:\s*status`));
      const [own = ""] =
        rule(String.raw`\.hud-status`, String.raw`line-height:[^;]*`).exec(style) ?? [];
      expect(own === "" || own.endsWith(`line-height: ${statusLine}`)).toBe(true);
    }
  });

  it("styles the hint's caps with the controls kbd rule", () => {
    expect(style).toMatch(/\.hud-controls kbd,[^{]*\.hud-hint kbd\s*[,{]/);
  });
});

/**
 * Side panel status reserve (06.4.1, 06.4 WR-02): applyView measures the side
 * panel once at boot with an empty status line, so the base .hud-status
 * reserves the longest status in CSS and the panel is already at its widest.
 */
describe("side panel status reserve (06.4.1; 06.4 WR-02)", () => {
  /** The base (line-anchored, not under #sandbox) .hud-status block. */
  const BASE_STATUS = /^\s*\.hud-status\s*\{([^}]*)\}/m;

  const widest = Math.max(
    ...(Object.keys(WORST) as StatusCode[]).map((c) => cp(statusText(c, WORST[c]))),
  );

  it("finds the widest status at its worst case: 23 code points", () => {
    expect(widest).toBe(23);
  });

  it("has a text for the worst case of each code, at most 20 characters for the missions", () => {
    const codes = ["missionStarted", "missionDone", "rankUp", "missionTimeUp"] as const;
    // HIT 10 BUMPERS, MISSION DONE 125,000, RANK UP DAWNWARDEN, TIME UP.
    expect(codes.map((c) => cp(statusText(c, WORST[c])))).toEqual([14, 20, 18, 7]);
  });

  it("reserves calc(N * (1ch + Xem)) with N the widest status", () => {
    const body = BASE_STATUS.exec(style)?.[1] ?? "";
    const m = /min-width:\s*calc\(\s*(\d+)\s*\*\s*\(\s*1ch\s*\+\s*([\d.]+)em\s*\)\s*\)/.exec(body);
    expect(m).not.toBeNull();
    expect(Number(m?.[1])).toBe(widest);
  });

  it("uses the status letter-spacing as the em factor", () => {
    const body = BASE_STATUS.exec(style)?.[1] ?? "";
    const reserveEm = /min-width:\s*calc\([^;]*\+\s*([\d.]+)em/.exec(body)?.[1];
    const spacingEm = /letter-spacing:\s*([\d.]+)em/.exec(body)?.[1];
    expect(spacingEm).toBe("0.12");
    expect(reserveEm).toBe(spacingEm);
  });

  it("resets the reserve in bar mode", () => {
    expect(style).toMatch(barRule(String.raw`\.hud-status`, String.raw`min-width:\s*auto`));
  });
});

/**
 * A font-size declaration's value, up to the first `;` or `}`, so the last
 * declaration of a block written without a semicolon is still seen
 * (06.4.1.1-REVIEW IN-02).
 */
const FONT_SIZE_DECL = /font-size:\s*([^;}]+)[;}]/g;

/**
 * The same for the `font` shorthand; the lookbehind skips `font-size` and
 * `font-family` (06.4.1.1-REVIEW IN-02).
 */
const FONT_SHORTHAND_DECL = /(?<![\w-])font:\s*([^;}]+)[;}]/g;

/**
 * Type scale floor (06.4.1.1 D-06, 06.4.1-UI-REVIEW fix 2): no HUD text is set
 * below 12 px. Every font-size in the style block is a px value (so the floor
 * is checkable), every font shorthand inherits, and no inline style sets a font.
 */
describe("type scale floor (06.4.1.1 D-06)", () => {
  it("uses no font-size below 12 px (06.4.1.1 D-06)", () => {
    const sizes = [...style.matchAll(FONT_SIZE_DECL)].map((m) => m[1]?.trim() ?? "");
    expect(sizes.length).toBeGreaterThan(0);
    for (const s of sizes) {
      expect(s, s).toMatch(/^[\d.]+px$/);
      expect(Number.parseFloat(s), s).toBeGreaterThanOrEqual(12);
    }
    const shorthands = [...style.matchAll(FONT_SHORTHAND_DECL)].map((m) => m[1]?.trim() ?? "");
    for (const s of shorthands) {
      expect(s, s).toBe("inherit");
    }
    expect(indexHtml).not.toMatch(/style="[^"]*font/);
  });

  it("catches a final declaration with no semicolon (06.4.1.1-REVIEW IN-02)", () => {
    const css = ".a { color: red; font-size: 10px }\n.b { font: 10px/1 monospace }";
    expect([...css.matchAll(FONT_SIZE_DECL)].map((m) => m[1]?.trim())).toEqual(["10px"]);
    expect([...css.matchAll(FONT_SHORTHAND_DECL)].map((m) => m[1]?.trim())).toEqual([
      "10px/1 monospace",
    ]);
  });

  it("sets the three former 11 px labels to 12 px", () => {
    for (const sel of [
      String.raw`\.hud-label`,
      String.raw`\.hud-controls-note`,
      String.raw`\.hud-bonus-heading`,
    ]) {
      expect(style, sel).toMatch(
        new RegExp(String.raw`^\s*${sel}\s*\{[^}]*font-size:\s*12px`, "m"),
      );
    }
  });
});

/**
 * Side panel width after the 12 px floor (06.4.1.1 D-07): none of the three
 * raised declarations can set the side panel's width, so the panel stays as
 * wide as the status reserve and the vh 900 side/bar switch point holds. The
 * pixel re-measure is the 06.4.1.1-03 UAT; this pins why it cannot move.
 */
describe("side panel width after the 12 px floor (06.4.1.1 D-07)", () => {
  /** The base (line-anchored, not under #sandbox) .hud-status block. */
  const BASE_STATUS = /^\s*\.hud-status\s*\{([^}]*)\}/m;

  /** The markup after the style block (no CSS selectors). */
  const markup = indexHtml.slice(indexHtml.indexOf("</style>"));

  it("keeps the SCORE label narrower than the 23ch status reserve for any monospace ch", () => {
    const label = /<div class="hud-label">([^<]*)<\/div>/.exec(markup)?.[1] ?? "";
    expect(cp(label)).toBeGreaterThan(0);
    const labelPx = num(/^\s*\.hud-label\s*\{[^}]*font-size:\s*([\d.]+)px/m);
    const labelEm = num(/^\s*\.hud-label\s*\{[^}]*letter-spacing:\s*([\d.]+)em/m);

    const status = BASE_STATUS.exec(style)?.[1] ?? "";
    const statusPx = Number(/font-size:\s*([\d.]+)px/.exec(status)?.[1]);
    const reserveN = Number(/min-width:\s*calc\(\s*(\d+)\s*\*/.exec(status)?.[1]);
    const statusEm = Number(/letter-spacing:\s*([\d.]+)em/.exec(status)?.[1]);

    for (const v of [labelPx, labelEm, statusPx, reserveN, statusEm]) {
      expect(v).toBeGreaterThan(0);
    }
    // A monospace ch is about 0.5em to 0.7em of its font-size.
    for (const r of [0.5, 0.6, 0.7]) {
      const labelWidth = cp(label) * (r * labelPx + labelEm * labelPx);
      const reserve = reserveN * (r * statusPx + statusEm * statusPx);
      expect(labelWidth, `ch = ${r}em`).toBeLessThan(reserve);
    }
  });

  it("keeps the longest rank line, mission line and high score narrower than the status reserve", () => {
    const status = declarations(BASE_STATUS);
    const lines = declarations(/^ {6}\.hud-rank-line,\s*\.hud-mission-line\s*\{([^}]*)\}/m);
    expect([status["font-size"], lines["font-size"]]).toEqual(["16px", "16px"]);
    expect(style).not.toMatch(
      /\.hud-(?:rank|ball|best|mission)[^{}]*\{[^}]*(?:min-width|letter-spacing)/,
    );
    const GAP = 12;
    /** The cells of a line at their longest, each two of them with a gap between them. */
    const LONGEST: Readonly<Record<string, readonly string[]>> = {
      "rank in a game": [rankText("playing", 5), ballText("playing", 3)],
      "ranks after a game": [rankText("game-over", 5), bestRankText("game-over", 5)],
      // Empty cells take no width, but their gaps do.
      "high score": [bestText("game-over", 99_999_999), "", ""],
      saucer: [missionText("playing", 1, NO_MISSION), "", ""],
      ...Object.fromEntries(
        MISSIONS.map(({ goal }, m) => [
          MISSION_NAMES[m],
          [missionText("playing", 1, m), missionCountText(m, goal), missionTimeText(m, 40)],
        ]),
      ),
    };
    expect(LONGEST["CRANK THE DYNAMO"]).toEqual(["CRANK THE DYNAMO", "15/15", "40s"]);
    expect(LONGEST["CLEAR THE SHUTTERS"]).toEqual(["CLEAR THE SHUTTERS", "2/2", "40s"]);
    expect(LONGEST["rank in a game"]).toEqual(["RANK DAWNWARDEN", "BALL 3 / 3"]);
    expect(LONGEST["ranks after a game"]).toEqual(["DAWNWARDEN", "BEST DAWNWARDEN"]);
    for (const r of [0.5, 0.6, 0.7]) {
      const reserve = 23 * (r + 0.12) * 16;
      for (const [line, cells] of Object.entries(LONGEST)) {
        const width = cp(cells.join("")) * r * 16 + (cells.length - 1) * GAP;
        expect(width, `${line}, ch = ${r}em`).toBeLessThan(reserve);
      }
    }
    // The bar at 320 px: 8 + 8 margin, 12 + 12 padding, 1 + 1 border. Up to 0.63 em per character.
    for (const cells of Object.values(LONGEST)) {
      const width = cp(cells.join("")) * 0.63 * 16 + (cells.length - 1) * GAP;
      expect(width, cells.join(" ")).toBeLessThanOrEqual(320 - 42);
    }
  });

  it("sets the score at 28 px in the bar and at 32 px in the side panel", () => {
    expect(style).toMatch(/^\s*\.hud-score\s*\{[^}]*font-size:\s*32px;/m);
    expect(style).toMatch(barRule(String.raw`\.hud-score`, String.raw`font-size:\s*28px;`));
  });

  it("keeps the Windows note out of the panel's intrinsic width (contain: inline-size)", () => {
    expect(style).toMatch(/^\s*\.hud-controls-note\s*\{[^}]*contain:\s*inline-size/m);
  });

  it("keeps the BONUS heading in the #hud-bonus overlay, not the #hud side panel", () => {
    const heading = markup.indexOf('class="hud-bonus-heading"');
    const bonus = markup.indexOf('id="hud-bonus"');
    expect(bonus).toBeGreaterThan(-1);
    expect(heading).toBeGreaterThan(bonus);

    // The bound is structural (06.4.1.1-REVIEW IN-03): #hud ends before the
    // overlay's opening tag, and the slice closes every div it opens, so the
    // overlay is #hud's sibling, not a descendant. Rewording the HTML comment
    // above the overlay changes nothing here.
    const hudStart = markup.indexOf('<div id="hud" class="hud">');
    const hudEnd = markup.indexOf('<div id="hud-bonus"');
    expect(hudStart).toBeGreaterThan(-1);
    expect(hudEnd).toBeGreaterThan(hudStart);
    const hud = markup.slice(hudStart, hudEnd);
    const opens = hud.match(/<div\b/g)?.length ?? 0;
    const closes = hud.match(/<\/div>/g)?.length ?? 0;
    expect(opens).toBeGreaterThan(0);
    expect(closes).toBe(opens);
    expect(hud).not.toMatch(/hud-bonus-heading/);
  });
});
