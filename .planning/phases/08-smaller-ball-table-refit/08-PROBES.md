# Phase 08: Probe Scripts

The scripts behind the numbers in `08-RESEARCH.md` (see its Measurement Record for arguments and seeds). They ran in a scratch clone of `6ddb732` that will not survive a cleanup, so they are kept here. They are prototypes: port what a plan needs to `src/harness/` and give it tests; do not import from this file.

## Build and run

```bash
# build.sh
cd "$(dirname "$0")"; for f in "$@"; do npx vite build --config probe/vite.config.mjs --ssr probe/$f.ts 2>&1 | grep -iE "error|cannot" ; done; ls -la probe/dist | tail -5
```

```js
// probe/vite.config.mjs
export default { configFile: false, define: { "import.meta.env.VITE_BALL_RADIUS_M": "process.env.VITE_BALL_RADIUS_M" }, logLevel: "warn", ssr: { noExternal: true }, build: { ssr: true, outDir: "probe/dist", emptyOutDir: false, minify: false, target: "node22", rollupOptions: { output: { entryFileNames: "[name].mjs" } } } };
```

## Change to `src/physics/planck-world.ts` in the clone (`NOPRIME=1` turns the hidden step off)

```diff
diff --git a/src/physics/planck-world.ts b/src/physics/planck-world.ts
index 54fd7e4..18ad04b 100644
--- a/src/physics/planck-world.ts
+++ b/src/physics/planck-world.ts
@@ -659,7 +659,7 @@ export class PlanckWorld implements PhysicsWorld {
     // first high-speed step. Arm CCD now by forcing one real contact on init.
     // (No-op work when CCD is off — the negative control WANTS to tunnel.)
     // https://github.com/piqnt/planck.js/issues/167
-    if (this.bulletEnabled) {
+    if (this.bulletEnabled && !(globalThis as any).NOPRIME && !(globalThis as any).process?.env?.NOPRIME) {
       this.primeBallCcd(body, spec.x, spec.y, vx, vy, radius);
     }
 
```

## The first candidate layout inside the real source (clone `fit`)

```diff
diff --git a/src/physics/planck-world.ts b/src/physics/planck-world.ts
index 54fd7e4..18ad04b 100644
--- a/src/physics/planck-world.ts
+++ b/src/physics/planck-world.ts
@@ -659,7 +659,7 @@ export class PlanckWorld implements PhysicsWorld {
     // first high-speed step. Arm CCD now by forcing one real contact on init.
     // (No-op work when CCD is off — the negative control WANTS to tunnel.)
     // https://github.com/piqnt/planck.js/issues/167
-    if (this.bulletEnabled) {
+    if (this.bulletEnabled && !(globalThis as any).NOPRIME && !(globalThis as any).process?.env?.NOPRIME) {
       this.primeBallCcd(body, spec.x, spec.y, vx, vy, radius);
     }
 
diff --git a/src/table/spec.ts b/src/table/spec.ts
index 6b19a9e..c90a783 100644
--- a/src/table/spec.ts
+++ b/src/table/spec.ts
@@ -173,7 +173,8 @@ export const PROOF_BOX_WORLD = {
  * ------------------------------------------------------------------------- */
 
 /** Cabinet width (meters). Playfield x ∈ [0, 2.9]; launch chute x ∈ [2.9, 3.4]. */
-export const WIDTH_M = 3.4;
+const FIT = ({ 0.12: { pv: 0.78, ch: 0.34 }, 0.1: { pv: 0.81, ch: 0.3 }, 0.09: { pv: 0.825, ch: 0.27 } } as Record<number, { pv: number; ch: number }>)[BALL_RADIUS_M] ?? { pv: 0.78, ch: 0.34 };
+export const WIDTH_M = 2.9 + FIT.ch;
 
 /** Cabinet height (meters). Portrait ≈ 1.9 : 1. */
 export const HEIGHT_M = 6.4;
@@ -231,7 +232,7 @@ export const DRAIN_Y = 6.05;
  * Plunger rest position, centred in the 0.5 m lane. The ball rests on the chute
  * floor (y = HEIGHT_M), so its center is one radius above it at any ball size.
  */
-export const PLUNGER_REST: Vec2 = { x: 3.15, y: HEIGHT_M - BALL_RADIUS_M };
+export const PLUNGER_REST: Vec2 = { x: 2.9 + FIT.ch / 2, y: HEIGHT_M - BALL_RADIUS_M };
 
 /** Region a ball parked on the plunger stays inside until launched. */
 export const PLUNGER_ZONE = {
@@ -247,7 +248,7 @@ export const PLUNGER_ZONE = {
  * bumper gap below is sized against this value so the ball always weaves through
  * the cluster.
  */
-export const BUMPER_RADIUS_M = 1.1 * BALL_RADIUS_M;
+export const BUMPER_RADIUS_M = 0.22;
 
 /**
  * Upper-left bumper of the three-bumper cluster. The upper-right one is its
@@ -314,9 +315,9 @@ const INLANE_Y = 4.6;
  * left hinge.
  */
 const LEFT_SLING: readonly Vec2[] = [
-  { x: 0.86, y: 3.85 },
-  { x: 0.86, y: INLANE_Y },
-  { x: 0.944, y: 4.102 }, // t = 0.28 up the pre-trim hypotenuse (06.3 D-14)
+  { x: 0.56, y: 3.85 },
+  { x: 0.56, y: INLANE_Y },
+  { x: 0.644, y: 4.102 }, // t = 0.28 up the pre-trim hypotenuse (06.3 D-14)
 ];
 
 /**
@@ -340,12 +341,12 @@ export const OPEN_FIELD_REGION = {
 } as const;
 
 /** Left flipper hinge. The right hinge is its mirror. */
-const LEFT_PIVOT: Vec2 = { x: 0.69, y: 5.45 };
+const LEFT_PIVOT: Vec2 = { x: FIT.pv, y: 5.45 };
 
 /** Left funnel wall: guides a ball off the left side down onto the left bat. */
 const LEFT_FUNNEL: readonly Vec2[] = [
   { x: 0.0, y: 4.5 },
-  { x: 0.6, y: 5.37 },
+  { x: FIT.pv + 0.02, y: 5.33 },
 ];
 
 /** x of the left funnel wall at height y (linear on its one segment). */
@@ -362,13 +363,15 @@ function leftFunnelXAt(y: number): number {
  */
 const LEFT_INLANE: readonly Vec2[] = [
   { x: leftFunnelXAt(INLANE_Y) + 0.02, y: INLANE_Y }, // ≈ 0.0890; 0.0165 m off the wall, perpendicular
-  { x: 0.84, y: INLANE_Y },
+  { x: 0.54, y: INLANE_Y },
 ];
 
 /** Left trough wall: below the left bat, closing the outlane toward the drain. */
 const LEFT_TROUGH: readonly Vec2[] = [
-  { x: 0.62, y: 5.62 },
-  { x: 1.05, y: HEIGHT_M },
+  { x: FIT.pv + 0.02, y: 5.33 },
+  { x: FIT.pv - 0.055, y: 5.405 },
+  { x: FIT.pv - 0.07, y: 5.62 },
+  { x: FIT.pv + 0.36, y: HEIGHT_M },
 ];
 
 /**
@@ -393,7 +396,7 @@ export const TABLE_SPEC: TableSpec = [
       // Rounded top-left corner: (0, 1.0) sweeping up to (1.0, 0).
       { center: { x: 1.0, y: 1.0 }, radius: 1.0, a0: Math.PI, a1: 1.5 * Math.PI },
       // Rounded top-right corner: (2.4, 0) sweeping down to (3.4, 1.0).
-      { center: { x: 2.4, y: 1.0 }, radius: 1.0, a0: -0.5 * Math.PI, a1: 0 },
+      { center: { x: WIDTH_M - 1, y: 1.0 }, radius: 1.0, a0: -0.5 * Math.PI, a1: 0 },
       { x: WIDTH_M, y: HEIGHT_M },
     ],
     loop: true,
@@ -464,8 +467,8 @@ export const TABLE_SPEC: TableSpec = [
     id: 600,
     kind: "drain",
     path: [
-      { x: 0.86, y: DRAIN_Y },
-      { x: 2.04, y: DRAIN_Y },
+      { x: FIT.pv + 0.17, y: DRAIN_Y },
+      { x: 2.73 - FIT.pv, y: DRAIN_Y },
     ],
     sensor: true,
   },
```

## `probe/along.ts`

```ts
import { V1, make, parseP, R } from "./lib";
import { flip } from "./rootshot";
const p = parseP(V1, process.argv.slice(2)); const t = make(p);
for (const id of [0, 1] as const) { const s: string[] = []; for (let k = 20; k <= 160; k += 10) { const r = flip(t, id, "inlane", k, 3.85, { x: 0.6, y: 4.5 }); s.push(`${k}:${r.along.toFixed(2)}/${r.sp.toFixed(1)}${r.cleared ? (r.first ? "x" : "+") : "-"}`); } console.log(`r=${R} bat${id} ${s.join(" ")}`); }

```

## `probe/bot.ts`

```ts
import { CollisionRouter, ReactiveElements, PlanckWorld, LIVE, R, FIXED_DT, mulberry32, make, tipGap, HEIGHT_M, type TableSpec } from "./lib";
import { build, kvOf } from "./cfg";
/** Scripted player: launches at a random useful power and flips with human-like timing noise. No save, no post kick, no nudge. */
export interface Ball { t: number; flips: number; bat: number; sling: number; bump: number; ownBat: boolean; q: string; trapped: boolean; vmax: number; roll: number; lane: number; orbL: number; orbR: number }
export function play(table: TableSpec, seed: number, noise: number, miss: number, cap = 240): Ball {
  const rng = mulberry32(seed); const gauss = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const w = new PlanckWorld({ table }); const router = new CollisionRouter(w); const re = new ReactiveElements(w, router, LIVE);
  const o: Ball = { t: 0, flips: 0, bat: 0, sling: 0, bump: 0, ownBat: false, q: "", trapped: false, vmax: 0, roll: 0, lane: 0, orbL: 0, orbR: 0 };
  let drained = false; const cool: Record<string, number> = {}; let step = 0;
  router.register((e) => { if (e.elementKind === "drain") { drained = true; return; } const k = e.elementKind + e.elementId; const fresh = step - (cool[k] ?? -99) > 6; cool[k] = step; if (!fresh) return; if (e.elementKind === "flipper") o.bat++; else if (e.elementKind === "slingshot") o.sling++; else if (e.elementKind === "bumper") o.bump++; else if (e.elementKind === "rollover") o.roll++; else if (e.elementKind === "lane") o.lane++; });
  const cx = w.getElements().find((e) => e.id === 110)!.vertices[0]!.x; const right = Math.max(...w.getBoundarySegments().map((s) => s.a.x)); const px = (cx + right) / 2;
  const f = w.getFlippers(); for (const b of f) w.setFlipperMotor(b.id, 0);
  const lch = () => 8.8 + rng() * 3.1;
  w.addBall({ x: px, y: HEIGHT_M - R, vx: 0, vy: -lch(), radius: R });
  const st = [0, 1].map(() => ({ fire: -1, until: -1, up: false, tgt: 0.2 + 0.25 * rng() })); let entered = -1; let still = 0; let py = 9;
  for (step = 0; step < 14400 * 4; step++) {
    const b = w.getBalls()[0]!;
    for (let i = 0; i < 2; i++) {
      const bat = f[i]!, s = st[i]!; const rest = bat.restLimitAngle; const ux = Math.cos(rest), uy = Math.sin(rest); const nx = i === 0 ? uy : -uy, ny = i === 0 ? -ux : ux;
      const L = 4; const bx = b.x + b.vx * L * FIXED_DT, by = b.y + b.vy * L * FIXED_DT; // what the ball does next
      const d = (bx - bat.pivotX) * ux + (by - bat.pivotY) * uy, h = (bx - bat.pivotX) * nx + (by - bat.pivotY) * ny; // h = height over bat axis
      if (!s.up && s.fire < 0 && h > -0.05 && h < R + 0.07 + 0.06 && d < 0.5 + R * 0.6) {
        const vAlong = b.vx * ux + b.vy * uy; const vn = b.vx * nx + b.vy * ny;
        const ready = vn < -1.2 ? d > 0.02 : d >= s.tgt || (d > 0.02 && vAlong < 0.05 && Math.hypot(b.vx, b.vy) < 0.3);
        if (ready) { if (rng() < miss) { s.fire = step + 40; s.until = -2; } else { s.fire = step + Math.max(0, Math.round(1.5 + noise * gauss())); s.until = -1; } }
      }
      if (s.fire >= 0 && step >= s.fire) { if (s.until === -2) { s.fire = -1; s.until = -1; } else { w.setFlipperMotor(bat.id, 1); s.up = true; s.until = step + 18 + Math.floor(rng() * 10); s.fire = -1; o.flips++; } }
      if (s.up && step >= s.until) { w.setFlipperMotor(bat.id, -1); s.up = false; s.tgt = 0.1 + 0.35 * rng(); }
    }
    w.step(FIXED_DT); router.dispatch(); re.service();
    const c = w.getBalls()[0]!; const v = Math.hypot(c.vx, c.vy); if (v > o.vmax && entered >= 0) o.vmax = v;
    if (entered < 0) { if (c.x + R < cx) entered = step; else if (c.y > HEIGHT_M - R - 0.02 && v < 0.05) w.applyImpulse(c.id, 0, -lch() * Math.PI * R * R); }
    else if (c.x > cx && c.y > HEIGHT_M - R - 0.02 && v < 0.05) w.applyImpulse(c.id, 0, -lch() * Math.PI * R * R); // fell back in the chute
    if (py > 1.3 && c.y <= 1.3) { if (c.x < 0.7) o.orbL++; else if (c.x > 2.2 && c.x < cx) o.orbR++; } py = c.y;
    if (drained) { o.t = (step - entered) * FIXED_DT; o.ownBat = o.bat > 0; return o; }
    still = v < 0.03 && c.x < cx ? still + 1 : 0; if (still > 600) { o.trapped = true; o.q = `(${c.x.toFixed(2)},${c.y.toFixed(2)})`; o.t = (step - entered) * FIXED_DT; return o; }
    if (entered >= 0 && (step - entered) * FIXED_DT > cap) { o.t = cap; o.q = "cap"; return o; }
  }
  o.trapped = true; o.q = "never"; return o;
}
if (process.argv[1]?.includes("bot")) {
  const a = process.argv.slice(2), kv = kvOf(a); const p = build(a); const t = make(p); const n = Number(kv.n ?? 300), noise = Number(kv.noise ?? 4), miss = Number(kv.miss ?? 0.1), seed = Number(kv.seed ?? 1000);
  const bs: Ball[] = []; for (let i = 0; i < n; i++) bs.push(play(t, seed + i, noise, miss));
  const ts = bs.map((b) => b.t).sort((x, y) => x - y); const q = (f: number) => ts[Math.floor(f * (n - 1))]!; const m = (g: (b: Ball) => number) => bs.reduce((x, b) => x + g(b), 0) / n;
  const T = m((b) => b.t); const se = Math.sqrt(bs.reduce((x, b) => x + (b.t - T) ** 2, 0) / n / n);
  console.log(`r=${R} gap=${tipGap(p).toFixed(3)}=${(tipGap(p) / 2 / R).toFixed(2)}w ${a.join(" ")} :: median ${q(0.5).toFixed(1)}s mean ${T.toFixed(1)}±${se.toFixed(1)}s q25 ${q(0.25).toFixed(1)} | noBat ${(100 * bs.filter((b) => !b.ownBat).length / n).toFixed(0)}% <5s ${(100 * bs.filter((b) => b.t < 5).length / n).toFixed(0)}% | per ball: flips ${m((b) => b.flips).toFixed(1)} batHits ${m((b) => b.bat).toFixed(1)} sling ${m((b) => b.sling).toFixed(1)} bump ${m((b) => b.bump).toFixed(1)} orbL ${m((b) => b.orbL).toFixed(1)} orbR ${m((b) => b.orbR).toFixed(1)} vmax ${Math.max(...bs.map((b) => b.vmax)).toFixed(1)} trapped ${bs.filter((b) => b.trapped).map((b) => b.q).join("")} cap ${bs.filter((b) => b.q === "cap").length}`);
}

```

## `probe/cfg.ts`

```ts
import { V1, parseP, R, type P } from "./lib";
export function kvOf(a: string[]): Record<string, string> { const kv: Record<string, string> = {}; for (const s of a) { const [k, v] = s.split("="); kv[k!] = v!; } return kv; }
export function build(a: string[]): P {
  const kv = kvOf(a); const p: P = parseP(V1, a);
  if (kv.fdx !== undefined) { p.fEndX = p.pivX + Number(kv.fdx); p.fEndY = p.pivY + Number(kv.fdy ?? -0.105); }
  if (kv.dx) { const d = Number(kv.dx); p.sX += d; p.sCx += d; }
  if (kv.dy) { const d = Number(kv.dy); p.sTop += d; p.sBot += d; p.sCy += d; }
  if (kv.tfollow) { const d = p.pivX - 0.69; p.tX += d; p.tBx += d; }
  if (kv.bank) { const x = 0.07, y0 = Number(kv.by ?? 2.2), y1 = y0 + 0.62; p.extra = [{ id: 700, kind: "wall", path: [{ x: 0, y: y0 - 0.02 }, { x, y: y0 }, { x, y: y1 }, { x: 0, y: y1 + 0.02 }] } as any]; }
  return p;
}

```

## `probe/chute.ts`

```ts
import { CollisionRouter, ReactiveElements, PlanckWorld, LIVE, R, FIXED_DT, HEIGHT_M, make } from "./lib"; import { build, kvOf } from "./cfg"; import { PLUNGER_MIN_SPEED, PLUNGER_MAX_SPEED } from "../src/physics/constants";
const a = process.argv.slice(2); const kv = kvOf(a); const p = build(a); const t = make(p); const w0 = p.chuteW ?? 0.5; const px = 2.9 + w0 / 2;
let out = ""; let minExit = -1; const map: Record<string, number> = {}; const sides: number[] = [0, 0];
for (let n = 0; n <= 81; n += 1) {
  const v = PLUNGER_MIN_SPEED + (PLUNGER_MAX_SPEED - PLUNGER_MIN_SPEED) * Math.min(1, n * 1.5 * FIXED_DT);
  const w = new PlanckWorld({ table: t }); for (const f of w.getFlippers()) w.setFlipperMotor(f.id, 0); const router = new CollisionRouter(w); const re = new ReactiveElements(w, router, LIVE); let first = "";
  router.register((e) => { if (!first && ["rollover", "bumper", "slingshot", "lane"].includes(e.elementKind as string)) first = String(e.elementId); });
  w.addBall({ x: px, y: HEIGHT_M - R, vx: 0, vy: 0, radius: R }); for (let i = 0; i < 30; i++) { w.step(FIXED_DT); router.dispatch(); re.service(); } first = "";
  w.applyImpulse(w.getBalls()[0]!.id, 0, -v * Math.PI * R * R); let ex = false;
  for (let i = 0; i < 900 && !first; i++) { w.step(FIXED_DT); router.dispatch(); re.service(); const b = w.getBalls()[0]!; if (b.x + R < 2.9) ex = true; if (b.y < 1.9 && !ex && b.x < 2.9) ex = true; if (b.y > HEIGHT_M - R - 0.01 && b.x > 2.9 && i > 30) break; }
  if (ex && minExit < 0) minExit = n; const k = first || (ex ? "none" : "back"); map[k] = (map[k] ?? 0) + 1; out += ({ "400": "L", "401": "M", "402": "R", back: ".", none: "-" } as any)[k] ?? "o";
}
// two balls
const w = new PlanckWorld({ table: t }); w.addBall({ x: px, y: HEIGHT_M - R, radius: R }); w.addBall({ x: px + 0.01, y: HEIGHT_M - 4 * R, radius: R }); for (let i = 0; i < 600; i++) w.step(FIXED_DT);
const [b1, b2] = w.getBalls() as any; const tilt = Math.atan2(Math.abs(b1.x - b2.x), Math.abs(b1.y - b2.y)) * 180 / Math.PI;
const low = b1.y > b2.y ? b1 : b2; const lowId = low.id; w.applyImpulse(lowId, 0, -PLUNGER_MAX_SPEED * Math.PI * R * R); const ex = new Set<number>(); let order = ""; for (let i = 0; i < 400; i++) { w.step(FIXED_DT); for (const b of w.getBalls()) if (b.x + R < 2.9 && !ex.has(b.id)) { ex.add(b.id); order += b.id === lowId ? "lower " : "upper "; } }
console.log(`r=${R} chute=${w0} (${(w0 / 2 / R).toFixed(2)}w) first switch by charge 0..81: ${out} exit>=${minExit} | two balls: lean ${tilt.toFixed(0)}deg dy ${(Math.abs(b1.y - b2.y) / 2 / R).toFixed(2)}w; launching the lower: exits ${order || "none"}`);

```

## `probe/gapmain.ts`

```ts
import { V1, make, R } from "./lib"; import { rests, gapTable } from "./gaps"; import { build } from "./cfg";
const p = build(process.argv.slice(2)); const t = make(p);
for (const pose of ["rest", "up"] as const) {
  console.log(`r=${R} pose=${pose} rests: ` + rests(t, pose).map((q) => `(${q.x.toFixed(3)},${q.y.toFixed(3)}) ${q.by} ${q.margin.toFixed(1)}deg`).join(" | "));
  console.log(`   gaps <0.75: ` + gapTable(t, pose, 0.75).filter((g) => g.cls !== "joined").map((g) => `${g.pair}:${g.gap.toFixed(3)}${g.cls === "open" ? "" : g.cls === "closed" ? "c" : "F!"}`).join(" "));
}

```

## `probe/gaps.ts`

```ts
import { resolve } from "../src/table/resolve";
import { R, FLIPPER_HALF_WIDTH_M as HW, type TableSpec, type Vec2 } from "./lib";
/** Every solid as a capsule: segment a-b with radius rho. */
export interface Cap { name: string; el: number; a: Vec2; b: Vec2; rho: number }
export function caps(table: TableSpec, pose: "rest" | "up"): Cap[] {
  const o: Cap[] = [];
  for (const e of resolve(table)) {
    if (e.sensor) continue;
    if (e.mount) { const s = (pose === "rest" ? 1 : -1) * Math.PI / 8; const ang = e.mount.mirror ? Math.PI - s : s; const c = Math.cos(ang), n = Math.sin(ang), p = e.mount.pivot; o.push({ name: `bat${e.id}`, el: e.id, a: { x: p.x + 0.07 * c, y: p.y + 0.07 * n }, b: { x: p.x + 0.43 * c, y: p.y + 0.43 * n }, rho: HW }); }
    else if (e.circle) o.push({ name: `c${e.id}`, el: e.id, a: e.circle.center, b: e.circle.center, rho: e.circle.radius });
    else e.segments.forEach((s, i) => o.push({ name: `${e.id}.${i}`, el: e.id, a: s.a, b: s.b, rho: 0 }));
  }
  return o;
}
export function near(p: Vec2, k: Cap): Vec2 { const dx = k.b.x - k.a.x, dy = k.b.y - k.a.y, l = dx * dx + dy * dy; const t = l > 0 ? Math.max(0, Math.min(1, ((p.x - k.a.x) * dx + (p.y - k.a.y) * dy) / l)) : 0; return { x: k.a.x + t * dx, y: k.a.y + t * dy }; }
const d2 = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
type Curve = { l?: [Vec2, Vec2]; c?: [Vec2, number] };
function curves(k: Cap): Curve[] {
  const q = k.rho + R; const L = d2(k.a, k.b); const o: Curve[] = [{ c: [k.a, q] }];
  if (L > 0) { o.push({ c: [k.b, q] }); const nx = -(k.b.y - k.a.y) / L * q, ny = (k.b.x - k.a.x) / L * q; o.push({ l: [{ x: k.a.x + nx, y: k.a.y + ny }, { x: k.b.x + nx, y: k.b.y + ny }] }, { l: [{ x: k.a.x - nx, y: k.a.y - ny }, { x: k.b.x - nx, y: k.b.y - ny }] }); }
  return o;
}
function isect(u: Curve, v: Curve): Vec2[] {
  if (u.l && v.l) { const [p, p2] = u.l, [q, q2] = v.l; const rx = p2.x - p.x, ry = p2.y - p.y, sx = q2.x - q.x, sy = q2.y - q.y; const den = rx * sy - ry * sx; if (Math.abs(den) < 1e-12) return []; const t = ((q.x - p.x) * sy - (q.y - p.y) * sx) / den, w = ((q.x - p.x) * ry - (q.y - p.y) * rx) / den; return t >= -1e-9 && t <= 1 + 1e-9 && w >= -1e-9 && w <= 1 + 1e-9 ? [{ x: p.x + t * rx, y: p.y + t * ry }] : []; }
  if (u.c && v.c) { const [p, r1] = u.c, [q, r2] = v.c; const d = d2(p, q); if (d < 1e-9 || d > r1 + r2 || d < Math.abs(r1 - r2)) return []; const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - a * a)); const mx = p.x + a * (q.x - p.x) / d, my = p.y + a * (q.y - p.y) / d; return [{ x: mx + h * (q.y - p.y) / d, y: my - h * (q.x - p.x) / d }, { x: mx - h * (q.y - p.y) / d, y: my + h * (q.x - p.x) / d }]; }
  const l = (u.l ?? v.l)!, [c, r] = (u.c ?? v.c)!; const dx = l[1].x - l[0].x, dy = l[1].y - l[0].y, fx = l[0].x - c.x, fy = l[0].y - c.y; const a = dx * dx + dy * dy, b = 2 * (fx * dx + fy * dy), cc = fx * fx + fy * fy - r * r; const D = b * b - 4 * a * cc; if (D < 0) return []; return [-1, 1].map((s) => (-b + s * Math.sqrt(D)) / (2 * a)).filter((t) => t >= -1e-9 && t <= 1 + 1e-9).map((t) => ({ x: l[0].x + t * dx, y: l[0].y + t * dy }));
}
/** A rest point: free ball centre on two supports whose normals straddle "up" within slackDeg (friction ~4 deg). margin>0 = degrees it is held by. */
export interface Rest { x: number; y: number; by: string; margin: number }
export function rests(table: TableSpec, pose: "rest" | "up", slackDeg = 4.1): Rest[] {
  const ks = caps(table, pose); const o: Rest[] = []; const loops = resolve(table).filter((e) => e.loop && e.id !== 100).map((e) => e.vertices);
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const A = ks[i]!, B = ks[j]!;
    for (const u of curves(A)) for (const v of curves(B)) for (const c of isect(u, v)) {
      if (c.x < 0 || c.x > 3.5 || c.y < 0 || c.y > 6.4) continue;
      const pa = near(c, A), pb = near(c, B); if (Math.abs(d2(c, pa) - A.rho - R) > 1e-6 || Math.abs(d2(c, pb) - B.rho - R) > 1e-6) continue;
      if (ks.some((k) => d2(c, near(c, k)) < k.rho + R - 1e-6)) continue;
      if (loops.some((v) => { let f = false; for (let m = 0, n = v.length - 1; m < v.length; n = m++) { const a = v[m]!, b = v[n]!; if (a.y > c.y !== b.y > c.y && c.x < ((b.x - a.x) * (c.y - a.y)) / (b.y - a.y) + a.x) f = !f; } return f; })) continue;
      const ang = (p: Vec2) => Math.atan2(c.x - p.x, -(c.y - p.y)) * 180 / Math.PI; // 0 = supported from straight below, + = pushed right
      const x1 = ang(pa), x2 = ang(pb); const lo = Math.min(x1, x2), hi = Math.max(x1, x2); if (hi - lo >= 180) continue;
      const m = Math.min(-lo, hi); if (m < -slackDeg) continue; if (hi - lo < 1e-3) continue;
      if (!o.some((q) => Math.hypot(q.x - c.x, q.y - c.y) < 1e-4)) o.push({ x: c.x, y: c.y, by: `${A.name}+${B.name}`, margin: m });
    }
  }
  return o;
}
function segd(p: Cap, q: Cap): number { const cr = (a: Vec2, b: Vec2, c: Vec2) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); if (cr(p.a, p.b, q.a) * cr(p.a, p.b, q.b) < 0 && cr(q.a, q.b, p.a) * cr(q.a, q.b, p.b) < 0) return 0; return Math.min(d2(p.a, near(p.a, q)), d2(p.b, near(p.b, q)), d2(q.a, near(q.a, p)), d2(q.b, near(q.b, p))); }
/** Nearest gap per element pair, below `max`. */
export function gapTable(table: TableSpec, pose: "rest" | "up", max: number): { pair: string; gap: number; cls: string }[] {
  const ks = caps(table, pose); const m = new Map<string, number>();
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const A = ks[i]!, B = ks[j]!; if (A.el === B.el) continue; const g = segd(A, B) - A.rho - B.rho; const k = `${A.el}-${B.el}`; if (g < (m.get(k) ?? 99)) m.set(k, g); }
  return [...m].filter(([, g]) => g < max).sort((a, b) => a[1] - b[1]).map(([pair, gap]) => ({ pair, gap, cls: gap <= 1e-6 ? "joined" : gap < 2 * R ? "closed" : gap < 2 * R + 0.05 ? "FORBIDDEN" : "open" }));
}

```

## `probe/lib.ts`

```ts
import { CollisionRouter } from "../src/app/collision-router";
import { ReactiveElements, type RulesGate } from "../src/game/reactive-elements";
import { mulberry32 } from "../src/harness/prng";
import { BALL_RADIUS_M, FIXED_DT, FLIPPER_HALF_WIDTH_M, ballMass } from "../src/physics/constants";
import { PlanckWorld } from "../src/physics/planck-world";
import type { Segment, Vec2 } from "../src/physics/types";
import { TABLE_SPEC, mirrorPath, mirrorX, HEIGHT_M, WIDTH_M } from "../src/table/spec";
import type { TableSpec } from "../src/table/spec";
export { CollisionRouter, ReactiveElements, mulberry32, BALL_RADIUS_M, FIXED_DT, FLIPPER_HALF_WIDTH_M, ballMass, PlanckWorld, TABLE_SPEC, mirrorPath, mirrorX, HEIGHT_M, WIDTH_M };
export type { Segment, Vec2, TableSpec, RulesGate };
export const R = BALL_RADIUS_M;
if (process.env.NOPRIME) (globalThis as any).NOPRIME = true;

/** Lower-table parameters. Defaults = v1.0. */
export interface P {
  pivX: number; pivY: number;          // left hinge
  fTopX: number; fTopY: number;        // funnel start
  fEndX: number; fEndY: number;        // funnel end
  sX: number; sTop: number; sBot: number; // sling vertical face x, top y, bottom y
  sCx: number; sCy: number;            // sling inner corner
  tX: number; tY: number; tBx: number; // trough top and bottom x
  bump: number;                        // bumper radius
  noSling?: boolean; oldBump?: boolean; join?: boolean;
  extra?: TableSpec;
  chuteW?: number;                     // chute width (cabinet shrinks)
}
export const V1: P = { pivX: 0.69, pivY: 5.45, fTopX: 0, fTopY: 4.5, fEndX: 0.6, fEndY: 5.37, sX: 0.86, sTop: 3.85, sBot: 4.6, sCx: 0.944, sCy: 4.102, tX: 0.62, tY: 5.62, tBx: 1.05, bump: 0.22 };
export function make(p: P): TableSpec {
  const out: any[] = [];
  const funnel = [{ x: p.fTopX, y: p.fTopY }, { x: p.fEndX, y: p.fEndY }];
  const trough = p.join ? [{ x: p.fEndX, y: p.fEndY }, { x: p.pivX - 0.055, y: p.pivY - 0.045 }, { x: p.tX, y: p.tY }, { x: p.tBx, y: HEIGHT_M }] : [{ x: p.tX, y: p.tY }, { x: p.tBx, y: HEIGHT_M }];
  const sling = [{ x: p.sX, y: p.sTop }, { x: p.sX, y: p.sBot }, { x: p.sCx, y: p.sCy }];
  const fx = p.fTopX + ((p.fEndX - p.fTopX) * (p.sBot - p.fTopY)) / (p.fEndY - p.fTopY);
  const inl = [{ x: Math.max(0, fx) + 0.02, y: p.sBot }, { x: p.sX - 0.02, y: p.sBot }];
  for (const e of TABLE_SPEC as any[]) {
    if (e.id === 120) out.push({ ...e, path: funnel });
    else if (e.id === 121) out.push({ ...e, path: funnel.map(mirrorX) });
    else if (e.id === 130) out.push({ ...e, path: trough });
    else if (e.id === 131) out.push({ ...e, path: trough.map(mirrorX) });
    else if (e.id === 300) { if (!p.noSling) out.push({ ...e, path: sling }); }
    else if (e.id === 301) { if (!p.noSling) out.push({ ...e, path: mirrorPath(sling) }); }
    else if (e.id === 500) out.push({ ...e, path: inl });
    else if (e.id === 501) out.push({ ...e, path: mirrorPath(inl) });
    else if (e.id === 600) { const xd = p.tX + ((p.tBx - p.tX) * (6.05 - p.tY)) / (HEIGHT_M - p.tY) - 0.01; out.push({ ...e, path: [{ x: xd, y: 6.05 }, { x: 2.9 - xd, y: 6.05 }] }); }
    else if (e.kind === "bumper") out.push({ ...e, radius: p.oldBump ? 1.1 * R : p.bump });
    else if (e.id === 0) { if (p.extra) out.push(...p.extra); out.push({ ...e, pivot: { x: p.pivX, y: p.pivY } }); }
    else if (e.id === 1) out.push({ ...e, pivot: mirrorX({ x: p.pivX, y: p.pivY }) });
    else if (e.id === 100 && p.chuteW) { const w = 2.9 + p.chuteW; out.push({ ...e, path: [{ x: 0, y: HEIGHT_M }, e.path[1], { center: { x: w - 1, y: 1 }, radius: 1, a0: -0.5 * Math.PI, a1: 0 }, { x: w, y: HEIGHT_M }] }); }
    else out.push(e);
  }
  return out;
}
export const LIVE: RulesGate = { isLive: () => true, award: () => undefined };
export function distSeg(p: Vec2, s: Segment): number {
  const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, l = dx * dx + dy * dy;
  const t = l > 0 ? Math.max(0, Math.min(1, ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / l)) : 0;
  return Math.hypot(p.x - (s.a.x + t * dx), p.y - (s.a.y + t * dy));
}
/** Tip-to-tip gap at rest. */
export function tipGap(p: P): number { return 2 * (1.45 - p.pivX - 0.43 * Math.cos(Math.PI / 8)) - 0.14; }
export function parseP(base: P, args: string[]): P {
  const o: any = { ...base };
  for (const a of args) { const [k, v] = a.split("="); if (k && v !== undefined && k in { ...V1, noSling: 1, oldBump: 1, chuteW: 1, join: 1 }) o[k] = v === "true" ? true : Number(v); }
  return o;
}

```

## `probe/pads.ts`

```ts
import { PlanckWorld, CollisionRouter, R, FIXED_DT, FLIPPER_HALF_WIDTH_M, make, distSeg } from "./lib"; import { build, kvOf } from "./cfg";
const a = process.argv.slice(2); const p = build(a); const t = make(p); const kv = kvOf(a);
type Pt = { x: number; y: number; v: number }; const paths: Pt[][][] = [[], []]; const bankHit = [0, 0]; const orb = [0, 0, 0, 0];
for (const id of [0, 1] as const) for (let d = 0.02; d <= 0.5; d += 0.01) for (const roll of [0, 1, 2]) {
  const w = new PlanckWorld({ table: t }); const router = new CollisionRouter(w); for (let i = 0; i < 30; i++) { w.setFlipperMotor(0, -1); w.setFlipperMotor(1, -1); w.step(FIXED_DT); }
  const b = w.getFlippers()[id]!; const ux = Math.cos(b.angle), uy = Math.sin(b.angle); const nx = id === 0 ? uy : -uy, ny = id === 0 ? -ux : ux; const off = FLIPPER_HALF_WIDTH_M + R + 0.002;
  w.addBall({ x: b.pivotX + d * ux + off * nx, y: b.pivotY + d * uy + off * ny, vx: roll * ux, vy: roll * uy, radius: R }); w.drainEvents(); let done = false, away = false; const path: Pt[] = []; let py = 9;
  router.register((e) => { if (away && !done && ["wall", "chute", "bumper", "slingshot"].includes(e.elementKind as string)) { done = true; if (e.elementId === 700) bankHit[id]!++; } });
  for (let i = 0; i < 300 && !done; i++) { w.setFlipperMotor(id, 1); w.step(FIXED_DT); const c = w.getBalls()[0]!; if (c.y < b.pivotY - 0.45) away = true; router.dispatch(); if (away && !done) { path.push({ x: c.x, y: c.y, v: Math.hypot(c.vx, c.vy) }); if (c.vy > 0) done = true; } if (py > 1.6 && c.y <= 1.6) { if (c.x < 0.7) orb[id * 2]!++; if (c.x > 2.2 && c.x < 2.9) orb[id * 2 + 1]!++; } py = c.y; }
  paths[id]!.push(path);
}
const w = new PlanckWorld({ table: t }); const segs = w.getBoundarySegments(); const cs = w.getElements().filter((e) => e.circle && !e.sensor).map((e) => e.circle!);
const cand: { x: number; y: number; c: number; n0: number; n1: number; v: number }[] = [];
for (let x = 0.15; x < 2.8; x += 0.05) for (let y = 2.0; y < 4.8; y += 0.05) {
  const c = Math.min(...segs.map((s) => distSeg({ x, y }, s)), ...cs.map((q) => Math.hypot(x - q.center.x, y - q.center.y) - q.radius)); if (c < 0.13) continue;
  const q = [0, 1].map((i) => paths[i]!.map((pp) => pp.filter((z) => Math.hypot(z.x - x, z.y - y) < 0.1)).filter((m) => m.length)); const vs = q.flat().map((m) => m[0]!.v).sort((m, n) => m - n);
  cand.push({ x: +x.toFixed(2), y: +y.toFixed(2), c, n0: q[0]!.length, n1: q[1]!.length, v: vs[vs.length >> 1] ?? 0 });
}
console.log(`r=${R} bank hits bat0 ${bankHit[0]} bat1 ${bankHit[1]} of ${paths[0]!.length}; orbit (y 1.6) left<-bat0 ${orb[0]} right<-bat0 ${orb[1]} left<-bat1 ${orb[2]} right<-bat1 ${orb[3]}`);
const show = (n: string, f: (c: (typeof cand)[0]) => boolean) => console.log(`  ${n}: ` + cand.filter(f).sort((m, k) => k.n0 + k.n1 - m.n0 - m.n1).slice(0, 4).map((c) => `(${c.x},${c.y}) clr ${c.c.toFixed(2)} bat0 ${c.n0} bat1 ${c.n1} v~${c.v.toFixed(1)}`).join(" | "));
show("right side x>2.35 y<3.6", (c) => c.x > 2.35 && c.y < 3.6); show("left side x<0.55 y<3.6", (c) => c.x < 0.55 && c.y < 3.6); show("center y>3.75", (c) => Math.abs(c.x - 1.45) < 0.3 && c.y > 3.75); show("between upper bumpers", (c) => Math.abs(c.x - 1.45) < 0.2 && c.y < 2.9);

{ const X = 1.45, Y = 4.35; const q = [0, 1].map((i) => paths[i]!.map((pp) => pp.filter((z) => Math.hypot(z.x - X, z.y - Y) < 0.1)).filter((m) => m.length)); const vs = q.flat().map((m) => m[0]!.v).sort((m, n) => m - n); console.log(`  exact (1.45,4.35): clr ${Math.min(...segs.map((s) => distSeg({ x: X, y: Y }, s)), ...cs.map((c) => Math.hypot(X - c.center.x, Y - c.center.y) - c.radius)).toFixed(2)} bat0 ${q[0]!.length} bat1 ${q[1]!.length} v~${vs[vs.length >> 1]!.toFixed(1)}`); }

```

## `probe/pinch.ts`

```ts
import { PlanckWorld, R, FIXED_DT, TABLE_SPEC, make, type TableSpec } from "./lib"; import { build, kvOf } from "./cfg";
export function inl(t: TableSpec, id: 0 | 1, k: number, drop: { x: number; y: number }, trace?: string[]) {
  const w = new PlanckWorld({ table: t }); const st = (a: number, b: number) => { w.setFlipperMotor(0, a as any); w.setFlipperMotor(1, b as any); w.step(FIXED_DT); };
  for (let i = 0; i < 30; i++) st(-1, -1); w.drainEvents(); w.addBall({ x: id === 0 ? drop.x : 2.9 - drop.x, y: drop.y, vx: 0, vy: 1, radius: R }); if (trace) { const f = w.getFlippers()[id]!; trace.push(`bat after add ${f.angle.toFixed(4)}`); }
  for (let i = 0; i < k; i++) st(-1, -1); w.drainEvents(); const sp: number[] = []; const b0 = { ...w.getBalls()[0]! };
  for (let i = 0; i < 25; i++) { if (id === 0) st(1, -1); else st(-1, 1); const b = w.getBalls()[0]!; const ev = w.drainEvents().map((e) => `${e.elementKind}${e.elementId}:${e.normalImpulse.toFixed(2)}`); sp.push(Math.hypot(b.vx, b.vy)); if (trace) trace.push(`${i} (${b.x.toFixed(3)},${b.y.toFixed(3)}) v(${b.vx.toFixed(1)},${b.vy.toFixed(1)}) bat ${(w.getFlippers()[id]!.angle * 57.3).toFixed(1)} N${w.lastSubStepCount} ${ev.join(" ")}`); }
  let s = 0; for (let i = 0; i + 3 <= sp.length; i++) s = Math.max(s, Math.min(...sp.slice(i, i + 3))); return { s, b0 };
}
if (process.argv[1]?.includes("pinch")) {
  const a = process.argv.slice(2), kv = kvOf(a); const p = build(a); const v1 = !!kv.v1; const T = v1 ? TABLE_SPEC : make(p); const N: any = kv.ghost ? (T as any[]).map((e) => (e.id === 300 || e.id === 301 ? { id: e.id, kind: 'lane', path: e.path, loop: true, sensor: true } : e)) : T.filter((e) => e.id !== 300 && e.id !== 301); const drop = { x: kv.dropx ? Number(kv.dropx) : v1 ? 0.6 : Math.min(0.6, p.sX - R - 0.06), y: 4.5 };
  for (const id of [0, 1] as const) { const bad: string[] = []; let worst = 0, wk = 0, live = 0; for (let k = 36; k <= 110; k++) { const c = inl(N, id, k, drop), f = inl(T, id, k, drop); const r = f.s / Math.max(c.s, 1); if (r > worst) { worst = r; wk = k; } if (f.s >= 0.5 * c.s) live++; if (r > 1.1) bad.push(`k${k}:${f.s.toFixed(1)}/${c.s.toFixed(1)}`); }
    console.log(`r=${R} prime=${!process.env.NOPRIME} bat${id} worst ${worst.toFixed(3)} at k=${wk} live ${live}/75 over1.1: ${bad.join(" ")}`); if (kv.trace && worst > 1.1) { for (const [n, t] of [["sling", T], ["none", N]] as const) { const tr: string[] = []; inl(t, id, wk, drop, tr); console.log(n + "\n  " + tr.slice(0, 16).join("\n  ")); } } }
}

```

## `probe/pocket.ts`

```ts
import { R } from "./lib";
// ball over funnel end E (relative to pivot) and hinge cap; angle >0 = rolls onto the bat, <0 = held in the pocket
const cap = (deg: number) => { const a = deg * Math.PI / 180; return { x: 0.07 * Math.cos(a), y: 0.07 * Math.sin(a) }; };
function ang(ex: number, ey: number, deg: number) { const B = cap(deg); const dx = ex - B.x, dy = ey - B.y, e = Math.hypot(dx, dy); if (e > 2 * R + 0.07) return NaN; const c = (e * e + (R + 0.07) ** 2 - R * R) / (2 * e * (R + 0.07)); if (c > 1) return 99; return (Math.acos(c) - Math.atan2(-dx, -dy)) * 180 / Math.PI; }
const o: string[] = [];
for (const ey of [-0.12]) for (const ex of [0.02]) { const up = cap(-22.5 - 2.8); const clr = Math.hypot(ex - up.x, ey - up.y) - 0.07; o.push(`(${ex},${ey}) hold ${ang(ex, ey, 22.5).toFixed(1)} clr ${clr.toFixed(3)}`); }
console.log(`r=${R}\n` + o.map((s, i) => s + ((i + 1) % 5 ? " | " : "\n")).join(""));

```

## `probe/pre.ts`

```ts
import { PlanckWorld, R, FIXED_DT, TABLE_SPEC } from "./lib";
for (const id of [0, 1] as const) { const run = (sl: boolean) => { const w = new PlanckWorld({ table: sl ? TABLE_SPEC : TABLE_SPEC.filter((e) => e.id !== 300 && e.id !== 301) }); const st = () => { w.setFlipperMotor(0, -1); w.setFlipperMotor(1, -1); w.step(FIXED_DT); }; for (let i = 0; i < 30; i++) st(); w.drainEvents(); w.addBall({ x: id ? 2.3 : 0.6, y: 4.5, vx: 0, vy: 1, radius: R }); const o: any[] = []; for (let i = 0; i < 110; i++) { st(); const b = w.getBalls()[0]!; o.push({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, av: b.angle, e: w.drainEvents().map((e) => `${e.elementKind}${e.elementId}:${e.normalImpulse.toFixed(4)}`).join(" ") }); } return o; };
  const a = run(true), b = run(false); const k = a.findIndex((q, i) => Math.hypot(q.x - b[i].x, q.y - b[i].y) > 1e-12); console.log(`bat${id} prime=${!process.env.NOPRIME} sling/no-sling paths first differ at step ${k}`); if (k >= 0) for (let i = Math.max(0, k - 3); i < k + 4; i++) console.log(i, JSON.stringify(a[i]), "\n   ", JSON.stringify(b[i]));
  console.log("  contacts with a sling before the flip:", a.map((q, i) => (/sling/.test(q.e) ? i + ":" + q.e : "")).filter(Boolean).slice(0, 5).join(" | ") || "none"); const fl = a.map((q, i) => (/flipper/.test(q.e) ? i : -1)).filter((i) => i >= 0); console.log("  first bat contact", fl[0], "sep at 109", Math.hypot(a[109].x - b[109].x, a[109].y - b[109].y).toFixed(3)); }

```

## `probe/reach.ts`

```ts
import { CollisionRouter, PlanckWorld, R, FIXED_DT, FLIPPER_HALF_WIDTH_M, make } from "./lib"; import { build, kvOf } from "./cfg";
// flights before the first solid contact, from flips along the whole bat (at rest and rolling)
const a = process.argv.slice(2); const p = build(a); const t = make(p);
const hits: Record<string, Record<string, number>> = {}; const G = 0.1; const grid = [0, 1].map(() => new Map<string, number>()); let shots = [0, 0]; const orb = [[0, 0], [0, 0]]; const wall: number[][] = [[], []];
for (const id of [0, 1] as const) for (let d = 0.02; d <= 0.5; d += 0.01) for (const roll of [0, 1, 2]) {
  const w = new PlanckWorld({ table: t }); const router = new CollisionRouter(w); for (let i = 0; i < 30; i++) { w.setFlipperMotor(0, -1); w.setFlipperMotor(1, -1); w.step(FIXED_DT); }
  const b = w.getFlippers()[id]!; const ux = Math.cos(b.angle), uy = Math.sin(b.angle); const nx = id === 0 ? uy : -uy, ny = id === 0 ? -ux : ux; const off = FLIPPER_HALF_WIDTH_M + R + 0.002;
  w.addBall({ x: b.pivotX + d * ux + off * nx, y: b.pivotY + d * uy + off * ny, vx: roll * ux, vy: roll * uy, radius: R }); w.drainEvents(); let first = ""; let live = true; let away = 0; let hx = 0, hy = 0;
  router.register((e) => { if (!first && away > 0 && ["wall", "chute", "bumper", "slingshot"].includes(e.elementKind as string)) { first = `${e.elementKind}${e.elementId}`; hx = e.point.x; hy = e.point.y; } });
  shots[id]!++; const seen = new Set<string>(); let prevy = 9;
  for (let i = 0; i < 240 && live; i++) { w.setFlipperMotor(id, 1); w.step(FIXED_DT); const c = w.getBalls()[0]!; if (c.y < b.pivotY - 0.45) away = 1; router.dispatch(); if (first || (away && c.vy > 0)) live = false; if (away) seen.add(`${Math.floor(c.x / G)},${Math.floor(c.y / G)}`); if (prevy > 1.9 && c.y <= 1.9 && away) { if (c.x < 0.7) orb[id]![0]!++; else if (c.x > 2.2 && c.x < 2.9) orb[id]![1]!++; } prevy = c.y; }
  for (const s of seen) grid[id]!.set(s, (grid[id]!.get(s) ?? 0) + 1); const h = (hits[`bat${id}`] ??= {}); h[first || "none"] = (h[first || "none"] ?? 0) + 1; if (first === "wall100") wall[id]!.push(+(hx < 1 ? hy : -hy).toFixed(2)); if (first === "chute110") wall[id]!.push(+hy.toFixed(2) + 100);
}
console.log(`r=${R} ${a.join(" ")} shots ${shots} orbit entries (left,right) bat0 ${orb[0]} bat1 ${orb[1]}`); console.log(JSON.stringify(hits));
const hist = (v: number[]) => { const h: Record<string, number> = {}; v.forEach((x) => { const k = x > 50 ? "chute y" + (Math.floor((x - 100) * 5) / 5).toFixed(1) : (x < 0 ? "topR" : "left y" + (Math.floor(x * 5) / 5).toFixed(1)); h[k] = (h[k] ?? 0) + 1; }); return JSON.stringify(h); };
console.log("bat0 wall hits " + hist(wall[0]!) + "\nbat1 wall hits " + hist(wall[1]!));
if (kvOf(a).map) for (let y = 12; y < 52; y += 1) { let s = (y * G).toFixed(1) + " "; for (const id of [0, 1]) { for (let x = 0; x < 29; x++) { const v = grid[id]!.get(`${x},${y}`) ?? 0; s += v === 0 ? "." : v < 4 ? "1" : v < 8 ? "4" : v < 16 ? "8" : "#"; } s += "   "; } console.log(s); }

```

## `probe/rootshot.ts`

```ts
import { CollisionRouter, ReactiveElements, PlanckWorld, LIVE, R, FIXED_DT, FLIPPER_HALF_WIDTH_M, distSeg, type Vec2, type TableSpec } from "./lib";
/** Same protocol as src/harness/root-shot.test.ts; returns rest and inlane parts apart. */
export interface RS { rest: [number, number]; inl: [number, number]; own: number; opp: number; oppDown: number; timeouts: number; kept: [number, number]; offTip: number; gated: number; stuck: number; byD: Record<string, [number, number]>; ownIds: string[]; blk: Record<string, number>; pre: number; onb: [number, number]; }
const SET = 30, KMIN = 36, KMAX = 110, DMIN = 0.25, DMAX = 0.45, WIN = 60;
export function flip(table: TableSpec, id: 0 | 1, place: number | "inlane", k: number, clearY: number, drop: { x: number; y: number }) {
  const w = new PlanckWorld({ table });
  const router = new CollisionRouter(w);
  const re = new ReactiveElements(w, router, LIVE);
  const own = id === 0 ? 300 : 301;
  let armed = false; let first: { id: number; x: number; y: number } | null = null; let ownT = false;
  router.register((e) => { if (!armed || e.elementKind !== "slingshot" || first) return; first = { id: e.elementId, x: e.point.x, y: e.point.y }; ownT = e.elementId === own; });
  const step = (a: number, b: number) => { w.setFlipperMotor(0, a as any); w.setFlipperMotor(1, b as any); w.step(FIXED_DT); router.dispatch(); re.service(); };
  for (let i = 0; i < SET; i++) step(-1, -1);
  const bat = w.getFlippers().find((f) => f.id === id)!;
  const ux = Math.cos(bat.angle), uy = Math.sin(bat.angle); let nx = uy, ny = -ux; if (ny > 0) { nx = -nx; ny = -ny; }
  if (typeof place === "number") { const off = FLIPPER_HALF_WIDTH_M + R + 0.002; w.addBall({ x: bat.pivotX + place * ux + off * nx, y: bat.pivotY + place * uy + off * ny, vx: 0, vy: 0, radius: R }); }
  else { const s: Vec2 = { x: id === 0 ? drop.x : 2.9 - drop.x, y: drop.y }; for (const g of w.getBoundarySegments()) if (distSeg(s, g) < R) throw new Error("spawn too close"); w.addBall({ x: s.x, y: s.y, vx: 0, vy: 1, radius: R }); }
  for (let i = 0; i < k; i++) step(-1, -1);
  const b0 = w.getBalls()[0]!; const f0 = w.getFlippers().find((f) => f.id === id)!;
  const along = (b0.x - f0.pivotX) * Math.cos(f0.angle) + (b0.y - f0.pivotY) * Math.sin(f0.angle);
  const sp = Math.hypot(b0.vx, b0.vy);
  armed = true; let cleared = false; let minY = 9;
  for (let i = 0; i < WIN; i++) { if (id === 0) step(1, -1); else step(-1, 1); const b = w.getBalls()[0]; if (!b) break; minY = Math.min(minY, b.y); if (b.y <= clearY && b.vy < 0) { cleared = true; break; } }
  return { along, cleared, ownT, first: first as { id: number; x: number; y: number } | null, sp, minY };
}
export function evalRoot(table: TableSpec, clearY = 3.85, drop = { x: 0.6, y: 4.5 }): RS {
  const o: RS = { rest: [0, 0], inl: [0, 0], own: 0, opp: 0, oppDown: 0, timeouts: 0, kept: [0, 0], offTip: 0, gated: 0, stuck: 0, byD: {}, ownIds: [], blk: {}, pre: 0, onb: [0, 0] };
  const cls = (id: number, lab: string, r: ReturnType<typeof flip>) => { o.gated++; if (r.ownT) { o.own++; o.ownIds.push(`${id}:${lab}@${r.along.toFixed(2)}`); } else if (r.first) { o.opp++; if (!r.cleared) o.oppDown++; } else if (!r.cleared) o.timeouts++; };
  const root = (part: "rest" | "inl", r: ReturnType<typeof flip>, d: string) => { const ok = !r.first && r.cleared; if (r.along < 0) o.pre++; else { o.onb[1]++; if (ok) o.onb[0]++; } o[part][1]++; if (ok) o[part][0]++; const q = (o.byD[d] ??= [0, 0]); q[1]++; if (ok) q[0]++; if (!ok) { const c = r.first ? (r.ownT ? "own" : "opp") : "short"; o.blk[c] = (o.blk[c] ?? 0) + 1; } };
  for (const id of [0, 1] as const) {
    for (const d of [0.25, 0.3, 0.35, 0.4, 0.45]) for (const k of [0, 2, 4, 6, 8, 10]) cls(id, `r${d}/${k}`, flip(table, id, d, k, clearY, drop));
    for (const d of [0.05, 0.1, 0.15, 0.2]) for (const k of [0, 2, 4, 6, 8, 10]) root("rest", flip(table, id, d, k, clearY, drop), `d${d}`);
    for (let k = KMIN; k <= KMAX; k++) {
      const r = flip(table, id, "inlane", k, clearY, drop);
      if (r.along > DMAX) o.offTip++; else if (r.along >= DMIN) { o.kept[id]++; cls(id, `i${k}`, r); } else { if (r.sp < 0.02) o.stuck++; root("inl", r, "inl"); }
    }
  }
  return o;
}
export const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
export function line(o: RS): string {
  const c = o.rest[0] + o.inl[0], t = o.rest[1] + o.inl[1];
  return `clear ${c}/${t}=${pct(c, t)}% (rest ${o.rest[0]}/${o.rest[1]}, inl ${o.inl[0]}/${o.inl[1]}) own ${o.own} opp ${o.opp}/${o.oppDown}dn tmo ${o.timeouts} kept ${o.kept} off ${o.offTip} onBat ${o.onb[0]}/${o.onb[1]}=${pct(o.onb[0], o.onb[1])}% preBat ${o.pre} blk ${JSON.stringify(o.blk)}`;
}

```

## `probe/rs-main.ts`

```ts
import { V1, make, parseP, R, tipGap } from "./lib";
import { evalRoot, line } from "./rootshot";
const p = parseP(V1, process.argv.slice(2));
console.log(`r=${R} prime=${!process.env.NOPRIME} gap=${tipGap(p).toFixed(3)} ${process.argv.slice(2).join(" ")}\n  slings: ${line(evalRoot(make(p)))}\n  none  : ${line(evalRoot(make({ ...p, noSling: true })))}`);

```

## `probe/sink.ts`

```ts
import { PlanckWorld, FIXED_DT, mulberry32 } from "./lib"; import { OPEN_PROOF_BOX } from "../src/harness/open-proof-box";
const [rs, n] = [Number(process.argv[2]), Number(process.argv[3] ?? 4000)];
for (const ccd of [true, false]) for (const sub of [true, false]) { let line = `r=${rs} ccd=${ccd} sub=${sub}:`; for (const [lo, hi] of [[3, 12], [12, 20], [20, 40], [40, 105]] as const) { let sink = 0, hit = 0, sweeping = 0; const rng = mulberry32(0x5eed);
  for (let i = 0; i < n; i++) { const w = new PlanckWorld({ table: OPEN_PROOF_BOX, ballRadius: rs, bullet: ccd, subStepping: sub }); const id = 0; w.setFlipperMotor(0, -1); w.setFlipperMotor(1, 0); for (let k = 0; k < 12; k++) w.step(FIXED_DT); // bat 0 at its rest limit, the other motor stopped
    const f = w.getFlippers()[id]!; const v = lo + rng() * (hi - lo); const d = 0.12 + rng() * 0.33; const lead = Math.floor(rng() * 5); // raise takes ~3 steps
    // ball falls onto the point d of the level bat, arriving `lead` steps after the raise starts
    const y0 = f.pivotY - 0.07 - rs - v * FIXED_DT * lead - 0.01 - rng() * v * FIXED_DT; const x0 = f.pivotX + d; if (y0 < rs + 0.01) { i--; if (lead > 0) { /* too fast for the box: draw again */ } continue; }
    w.addBall({ x: x0, y: y0, vx: 0, vy: v, radius: rs }); w.setFlipperMotor(0, 1); w.drainEvents(); let prev = 0; let crossed = false, touched = false, sw = false; let pa = f.angle;
    for (let k = 0; k < 30; k++) { w.step(FIXED_DT); const b = w.getBalls()[0]!, g = w.getFlippers()[0]!; const om = Math.abs(g.angle - pa) / FIXED_DT; pa = g.angle; const ev = w.drainEvents(); if (!touched && ev.some((e) => e.elementKind === "flipper" && e.elementId === 0)) { touched = true; sw = om > 15; } const c = Math.cos(g.angle), s = Math.sin(g.angle); const al = (b.x - g.pivotX) * c + (b.y - g.pivotY) * s, h = -(b.x - g.pivotX) * s + (b.y - g.pivotY) * c; const side = Math.sign(h); if (al > 0 && al < g.length) { if (prev !== 0 && side !== prev) crossed = true; prev = side; } else prev = 0; }
    if (touched) hit++; if (sw) sweeping++; if (crossed) sink++; }
  line += ` ${lo}-${hi}: through ${sink} (hit ${hit}, sweeping at first hit ${sweeping})`; } console.log(line); }

```

## `probe/sweep.ts`

```ts
import { V1, make, parseP, R, tipGap, type P } from "./lib";
import { evalRoot, line, pct, type RS } from "./rootshot";
// args: key=value; dx = sling shift, fg = "auto" funnel end follows hinge; seg = none-control too
const a = process.argv.slice(2); const kv: Record<string, string> = {}; for (const s of a) { const [k, v] = s.split("="); kv[k!] = v!; }
let p: P = parseP(V1, a);
if (kv.fdx !== undefined) { p.fEndX = p.pivX + Number(kv.fdx); p.fEndY = p.pivY + Number(kv.fdy ?? -0.105); }
if (kv.dx) { const d = Number(kv.dx); p.sX += d; p.sCx += d; }
if (kv.dy) { const d = Number(kv.dy); p.sTop += d; p.sBot += d; p.sCy += d; }
if (kv.tfollow) { const d = p.pivX - 0.69; p.tX += d; p.tBx += d; }
const drop = { x: kv.dropx ? Number(kv.dropx) : Math.min(0.6, p.sX - R - 0.06), y: 4.5 };
const clearY = Math.min(3.85, p.sTop);
const o = evalRoot(make(p), clearY, drop);
let n = ""; if (kv.none) { const q = evalRoot(make({ ...p, noSling: true }), clearY, drop); n = ` | none ${pct(q.rest[0] + q.inl[0], q.rest[1] + q.inl[1])}% (rest ${q.rest}, inl ${q.inl}) onBat ${pct(q.onb[0], q.onb[1])}%`; }
console.log(`r=${R} gap=${tipGap(p).toFixed(3)} ${a.join(" ")} :: ${line(o)}${kv.byd ? " " + JSON.stringify(o.byD) : ""}${n}${kv.ids ? " " + o.ownIds.join(",") : ""}`);

```

## `probe/trap.ts`

```ts
import { CollisionRouter, ReactiveElements, PlanckWorld, LIVE, R, FIXED_DT, mulberry32, distSeg, make, type TableSpec, type Vec2 } from "./lib";
import { build, kvOf } from "./cfg";
/** Seeded idle-bat drops. rules=1 kicks live. region: field (OPEN_FIELD_REGION) or whole playfield. */
export function drops(table: TableSpec, n: number, seed: number, rules: boolean, whole: boolean, secs = 40) {
  const w0 = new PlanckWorld({ table }); const walls = w0.getBoundarySegments(); const cs = w0.getElements().flatMap((e) => (e.circle && !e.sensor ? [e.circle] : []));
  const rng = mulberry32(seed); const reg = whole ? { x0: 0, x1: 2.9, y0: 0, y1: 5.4 } : { x0: 0.45, x1: 2.45, y0: 2, y1: 4 };
  const stuck: string[] = []; let tsum = 0, tn = 0; const times: number[] = [];
  for (let i = 0; i < n; i++) {
    let p: Vec2; do { p = { x: reg.x0 + rng() * (reg.x1 - reg.x0), y: reg.y0 + rng() * (reg.y1 - reg.y0) }; } while (walls.some((s) => distSeg(p, s) < R + 0.05) || cs.some((c) => Math.hypot(p.x - c.center.x, p.y - c.center.y) < c.radius + R + 0.05) || inside(p, walls));
    const w = new PlanckWorld({ table }); for (const f of w.getFlippers()) w.setFlipperMotor(f.id, 0);
    const router = new CollisionRouter(w); const re = rules ? new ReactiveElements(w, router, LIVE) : null; let dr = false; router.register((e) => { if (e.elementKind === "drain") dr = true; });
    w.addBall({ x: p.x, y: p.y, vx: 0, vy: 0, radius: R }); const N = Math.round(secs / FIXED_DT); let s = 0;
    for (; s < N && !dr; s++) { w.step(FIXED_DT); router.dispatch(); re?.service(); if (s === 0) { /* */ } }
    if (!dr && w.getBalls()[0]!.x > 2.9) { /* fell back on the plunger: not a trap */ } else if (!dr) { const b = w.getBalls()[0]!; stuck.push(`(${b.x.toFixed(2)},${b.y.toFixed(2)})`); } else { tsum += s * FIXED_DT; tn++; times.push(s * FIXED_DT); }
  }
  times.sort((a, b) => a - b);
  return { stuck, mean: tsum / tn, max: times[times.length - 1] ?? 0 };
}
// reject points inside the closed slings / under the troughs
function inside(p: Vec2, _w: unknown): boolean { return (p.y < 1 && p.x < 1 && Math.hypot(p.x - 1, p.y - 1) > 1 - R - 0.05) || (p.y < 1 && p.x > 2.4 && Math.hypot(p.x - 2.4, p.y - 1) > 1 - R - 0.05) || (p.y > 4.5 && (p.x < 0.95 * Math.max(0, p.y - 4.55) || p.x > 2.9 - 0.95 * Math.max(0, p.y - 4.55) || p.x < 0.55 * (p.y - 4.5) / 0.87 + 0.02 || p.x > 2.9 - 0.55 * (p.y - 4.5) / 0.87 - 0.02)); }
if (process.argv[1]?.includes("trap")) {
  const a = process.argv.slice(2), kv = kvOf(a); const t = make(build(a)); const n = Number(kv.n ?? 150);
  const out: string[] = []; const seeds = (kv.seeds ?? "1,2,3").split(",").map(Number);
  for (const whole of [false, true]) for (const rules of [false, true]) { const c = seeds.map((s) => drops(t, n, s, rules, whole)); const h: Record<string, number> = {}; c.forEach((q) => q.stuck.forEach((z) => (h[z] = (h[z] ?? 0) + 1))); out.push(`${whole ? "whole" : "field"}/${rules ? "live" : "dead"} ${c.map((q) => q.stuck.length).join(",")} of ${n} mean ${(c.reduce((x, q) => x + q.mean, 0) / c.length).toFixed(1)}s ${Object.entries(h).slice(0, 6).map(([k, v]) => k + "x" + v).join(" ")}`); }
  console.log(`r=${R} ${a.join(" ")} :: ${out.join(" || ")}`);
}

```
