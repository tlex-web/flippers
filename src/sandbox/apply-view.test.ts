/// <reference types="vite/client" />
import { describe, it, expect } from "vitest";

import indexHtml from "../../index.html?raw";
import mainSrc from "./main.ts?raw";

// Raw-source structural guard for the DOM glue in main.ts (`applyView`, 06.4,
// 10 D-30, T-06.4-02, T-10-28). main.ts boots the DOM and the environment is node, so it cannot
// be executed here; the pure predicates are covered in src/render. The checks
// are functions of a source string so the mutation tests below can prove each
// guard fails on a plausible regression.

/** Code only: comment lines and trailing // comments removed. */
function stripComments(src: string): string {
  return src
    .split("\n")
    .filter((l) => {
      const t = l.trim();
      return !(t.startsWith("//") || t.startsWith("*") || t.startsWith("/*"));
    })
    .map((l) => l.replace(/\s\/\/.*$/, ""))
    .join("\n");
}

/** Text from the `{` at `open` to its matching `}` (inclusive). */
function braceBlock(code: string, open: number): string {
  let depth = 0;
  for (let i = open; i < code.length; i++) {
    if (code[i] === "{") depth++;
    else if (code[i] === "}" && --depth === 0) return code.slice(open, i + 1);
  }
  throw new Error("unbalanced braces");
}

function applyViewBody(code: string): string {
  const head = "const applyView = (): void => {";
  const at = code.indexOf(head);
  if (at < 0) throw new Error("applyView not found");
  return braceBlock(code, at + head.length - 1);
}

function frameBody(code: string): string {
  const at = code.indexOf("function frame(");
  if (at < 0) throw new Error("frame not found");
  return braceBlock(code, code.indexOf("{", at));
}

const count = (s: string, needle: string): number => s.split(needle).length - 1;

function layoutReadViolations(src: string): string[] {
  const code = stripComments(src);
  const body = applyViewBody(code);
  const out: string[] = [];
  if (count(code, "getBoundingClientRect") !== 2) out.push("total reads != 2");
  if (count(body, "getBoundingClientRect") !== 2) out.push("reads outside applyView");
  return out;
}

/** What the CSS of the bonus panel needs to know of the table that is drawn (10-12). */
function placeViolations(src: string, html: string): string[] {
  const body = applyViewBody(stripComments(src));
  const values = {
    "--table-width": "view.cssW",
    "--table-height": "view.cssH",
    "--bar-height": "barHeight",
  };
  const out: string[] = [];
  const drawn = body.indexOf("tr.resize(view);");
  for (const [name, value] of Object.entries(values)) {
    const set = `sandbox.style.setProperty("${name}", \`\${${value}}px\`);`;
    if (body.indexOf(set) < drawn || drawn < 0) out.push(`${name} not set from ${value}`);
    if (!html.includes(`var(${name})`)) out.push(`${name} not used`);
  }
  return out;
}

/** The three layouts in the order in which applyView tries them, each measured as it needs. */
function orderingViolations(src: string): string[] {
  const body = applyViewBody(stripComments(src));
  const out: string[] = [];
  const side = body.indexOf('setAttribute("data-hud", "side")');
  const panelRead = body.indexOf("const panel = hud.getBoundingClientRect();");
  if (side < 0 || side > body.indexOf("getBoundingClientRect")) {
    out.push("side not set before first read");
  }
  if (panelRead < 0 || !/sideHudFits\(full, vw, vh, panel\.right, panel\.bottom\)/.test(body)) {
    out.push("side not chosen by both edges of the panel");
  }
  const bar = body.indexOf('setAttribute("data-hud", "bar")');
  const choice =
    /const barHeight = hud\.getBoundingClientRect\(\)\.height;\s*const \{ layout, view \} = barOrColumn\(\s*bounds,\s*vw,\s*vh,\s*dpr,\s*panel\.right,\s*barHeight,?\s*\);/.exec(
      body,
    );
  if (bar < 0) out.push("bar not set");
  if (!choice || choice.index < bar) out.push("choice not by the bar's height after bar set");
  const column = body.indexOf(
    'if (layout === "column") sandbox.setAttribute("data-hud", "column");',
  );
  if (column < 0 || !choice || column < choice.index) out.push("column not set by the choice");
  if (!body.includes("tr.resize(full);") || !body.includes("tr.resize(view);")) {
    out.push("table not sized for its layout");
  }
  return out;
}

function attributeViolations(src: string, html: string): string[] {
  const set = new Set(
    [...stripComments(src).matchAll(/setAttribute\("data-hud", "([^"]+)"\)/g)].map((m) => m[1]),
  );
  const style = html
    .slice(html.indexOf("<style"), html.indexOf("</style>"))
    .replace(/\/\*[\s\S]*?\*\//g, "");
  // #sandbox[data-hud="bar"] as well as #sandbox:is([data-hud="bar"], [data-hud="column"]).
  const used = [...style.matchAll(/#sandbox(?:\[data-hud="[^"]+"\]|:is\([^)]*\))/g)].flatMap(
    ([selector]) => [...selector.matchAll(/\[data-hud="([^"]+)"\]/g)].map((m) => m[1]),
  );
  const out: string[] = [];
  for (const v of used) if (!set.has(v)) out.push(`css value ${v} never set`);
  for (const v of ["bar", "column"]) {
    if (!used.includes(v)) out.push(`no ${v} rule`);
    if (!set.has(v)) out.push(`${v} never set`);
  }
  return out;
}

function invocationViolations(src: string): string[] {
  const code = stripComments(src);
  const out: string[] = [];
  // Right before the listener: the handler of the pixel ratio has a call of its own, which must
  // not count for the one at boot (06.4 WR-01).
  if (!/\bapplyView\(\);\s*window\.addEventListener\("resize", applyView\);/.test(code)) {
    out.push("no boot call");
  }
  if (!code.includes('addEventListener("resize", applyView)')) out.push("no resize listener");
  const dpr = code.indexOf("const onDprChange");
  if (dpr < 0 || !braceBlock(code, code.indexOf("{", dpr)).includes("applyView()")) {
    out.push("not called from dpr handler");
  }
  if (frameBody(code).includes("applyView")) out.push("applyView in frame");
  if (/requestAnimationFrame\([^)]*applyView/.test(code)) out.push("applyView in rAF");
  return out;
}

/** UI-07 (10 D-31): the readout is hidden in the markup, and only `?debug=1` shows it. */
function readoutViolations(src: string, html: string): string[] {
  const code = stripComments(src);
  const out: string[] = [];
  const tag = /<div id="hud-diag"[^>]*>/.exec(html)?.[0] ?? "";
  if (!/\shidden(?=[\s>])/.test(tag)) out.push("readout not hidden in the markup");
  if (/\.hud-diag[^{}]*\{[^}]*display:(?!\s*none)/.test(html)) out.push("css shows the readout");
  if (!code.includes('const debug = new URLSearchParams(location.search).get("debug") === "1";')) {
    out.push("debug mode not ?debug=1");
  }
  const show = 'requireElement("hud-diag").removeAttribute("hidden");';
  const branch = code.indexOf("if (debug) {");
  if (branch < 0 || !braceBlock(code, code.indexOf("{", branch)).includes(show)) {
    out.push("not shown in debug mode");
  }
  if (count(code, show) > 1 || count(code, '"hud-diag"') !== 2) {
    out.push("touched outside debug mode");
  }
  return out;
}

describe("UI acceptance 24: the FPS readout shows only with ?debug=1 (UI-07)", () => {
  const show = 'requireElement("hud-diag").removeAttribute("hidden");';

  it("is hidden in the markup, and only the debug branch of main.ts shows it", () => {
    expect(readoutViolations(mainSrc, indexHtml)).toEqual([]);
  });

  it("fails when hidden is taken out of the markup", () => {
    const html = indexHtml.replace(/(<div id="hud-diag"[^>]*) hidden/, "$1");
    expect(html).not.toBe(indexHtml);
    expect(readoutViolations(mainSrc, html)).toEqual(["readout not hidden in the markup"]);
  });

  it("fails when the readout is shown outside the debug branch, too or instead", () => {
    expect(mainSrc).toContain(show);
    const boot = "  requestAnimationFrame(frame);\n}\n";
    expect(mainSrc).toContain(boot);
    const too = mainSrc.replace(boot, `  ${show}\n${boot}`);
    expect(readoutViolations(too, indexHtml)).toEqual(["touched outside debug mode"]);
    const instead = mainSrc.replace(show, "").replace(boot, `  ${show}\n${boot}`);
    expect(readoutViolations(instead, indexHtml)).toEqual(["not shown in debug mode"]);
  });

  it("fails when any query shows it, or a rule of its own beats hidden", () => {
    expect(readoutViolations(mainSrc.replace(' === "1";', " !== null;"), indexHtml)).toEqual([
      "debug mode not ?debug=1",
    ]);
    const html = indexHtml.replace("</style>", ".hud-diag { display: block; }</style>");
    expect(readoutViolations(mainSrc, html)).toEqual(["css shows the readout"]);
  });
});

describe("applyView DOM glue (raw-source guard)", () => {
  it("layout reads happen only inside applyView, exactly twice (T-06.4-02)", () => {
    expect(layoutReadViolations(mainSrc)).toEqual([]);
  });

  it("asks for the side panel by both its edges, then for bar or column by the bar's height", () => {
    expect(orderingViolations(mainSrc)).toEqual([]);
  });

  it("every index.html data-hud selector value is set by main.ts, and bar and column have rules", () => {
    expect(attributeViolations(mainSrc, indexHtml)).toEqual([]);
  });

  it("tells the CSS of the bonus panel the size of table and bar", () => {
    expect(placeViolations(mainSrc, indexHtml)).toEqual([]);
  });

  it("runs on boot, resize and dpr change, never from the frame", () => {
    expect(invocationViolations(mainSrc)).toEqual([]);
  });

  describe("guards fail on plausible mutations", () => {
    const m = (from: string, to: string): string => {
      expect(mainSrc).toContain(from);
      return mainSrc.replace(from, to);
    };
    it("extra layout read in the frame", () => {
      const s = m(
        "function frame(nowMs: number): void {",
        "function frame(nowMs: number): void {\n hud.getBoundingClientRect();",
      );
      expect(layoutReadViolations(s)).not.toEqual([]);
    });
    it("third layout read inside applyView", () => {
      const s = m(
        "const dpr = window.devicePixelRatio || 1;\n      sandbox",
        "const dpr = window.devicePixelRatio || 1;\n hud.getBoundingClientRect();\n      sandbox",
      );
      expect(layoutReadViolations(s)).not.toEqual([]);
    });
    it("a layout read moved out of applyView", () => {
      const read = "const panel = hud.getBoundingClientRect();";
      const s = m(read, "").replace(
        "const applyView = (): void => {",
        `${read}\n    const applyView = (): void => {`,
      );
      expect(layoutReadViolations(s)).toEqual(["reads outside applyView"]);
    });
    it("bar fit using the bottom instead of the height", () => {
      expect(
        orderingViolations(m("getBoundingClientRect().height", "getBoundingClientRect().bottom")),
      ).toEqual(["choice not by the bar's height after bar set", "column not set by the choice"]);
    });
    it("side attribute set after measuring", () => {
      const s = m('sandbox.setAttribute("data-hud", "side");', "");
      expect(orderingViolations(s)).toEqual(["side not set before first read"]);
    });
    it("side chosen without a look at the height (10 D-20)", () => {
      const s = m(
        "sideHudFits(full, vw, vh, panel.right, panel.bottom)",
        "sideHudClears(full, vw, panel.right)",
      );
      expect(orderingViolations(s)).toEqual(["side not chosen by both edges of the panel"]);
    });
    it("bar measured before it is set", () => {
      const set = 'sandbox.setAttribute("data-hud", "bar");';
      const s = m(set, "").replace("tr.resize(view);", `${set}\n      tr.resize(view);`);
      expect(orderingViolations(s)).toContain("choice not by the bar's height after bar set");
    });
    it("the table of the choice left out", () => {
      expect(orderingViolations(m("tr.resize(view);", "tr.resize(full);"))).toEqual([
        "table not sized for its layout",
      ]);
    });
    it("the size of another table given to the CSS, or none", () => {
      expect(placeViolations(m("${view.cssW}px", "${full.cssW}px"), indexHtml)).toEqual([
        "--table-width not set from view.cssW",
      ]);
      expect(
        placeViolations(m('"--bar-height"', '"--bar"'), indexHtml.replaceAll("--table-height", "")),
      ).toEqual(["--table-height not used", "--bar-height not set from barHeight"]);
    });
    it("column never set", () => {
      const s = m('if (layout === "column") sandbox.setAttribute("data-hud", "column");', "");
      expect(orderingViolations(s)).toEqual(["column not set by the choice"]);
      expect(attributeViolations(s, indexHtml)).toContain("column never set");
    });
    it.each(["bar", "column"])("attribute value %s renamed in main.ts", (value) => {
      const s = m(`"data-hud", "${value}"`, '"data-hud", "narrow"');
      expect(attributeViolations(s, indexHtml)).toContain(`css value ${value} never set`);
    });
    it.each(["bar", "column"])("attribute value %s renamed in index.html", (value) => {
      const h = indexHtml.replaceAll(`[data-hud="${value}"]`, '[data-hud="narrow"]');
      expect(attributeViolations(mainSrc, h)).toEqual(
        expect.arrayContaining(["css value narrow never set", `no ${value} rule`]),
      );
    });
    it("a value in :is() that main.ts never sets", () => {
      const h = indexHtml.replace(
        "</style>",
        '#sandbox:is([data-hud="bar"], [data-hud="wide"]) .hud { top: 0; }</style>',
      );
      expect(attributeViolations(mainSrc, h)).toEqual(["css value wide never set"]);
    });
    it("boot call removed, with the call in the handler of the pixel ratio still there (06.4 WR-01)", () => {
      const s = m(
        'applyView();\n    window.addEventListener("resize", applyView);',
        'window.addEventListener("resize", applyView);',
      );
      expect(s).toContain("applyView();\n      armDprWatch();");
      expect(invocationViolations(s)).toEqual(["no boot call"]);
    });
    it("applyView dropped from the handler of the pixel ratio", () => {
      const s = m("applyView();\n      armDprWatch();", "armDprWatch();");
      expect(invocationViolations(s)).toEqual(["not called from dpr handler"]);
    });
    it("applyView asked for by requestAnimationFrame", () => {
      const s = `${mainSrc}\nrequestAnimationFrame(applyView);\n`;
      expect(invocationViolations(s)).toEqual(["applyView in rAF"]);
    });
    it("applyView dropped from resize listener", () => {
      expect(
        invocationViolations(
          m('addEventListener("resize", applyView)', 'addEventListener("resize", () => {})'),
        ),
      ).not.toEqual([]);
    });
    it("applyView called from the frame", () => {
      const s = m(
        "function frame(nowMs: number): void {",
        "function frame(nowMs: number): void {\n applyView();",
      );
      expect(invocationViolations(s)).not.toEqual([]);
    });
  });
});
