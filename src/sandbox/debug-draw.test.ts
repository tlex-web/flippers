import { describe, expect, it } from "vitest";

import { PlanckWorld } from "../physics/planck-world";
import { createRecordingContext, type Recorder } from "../render/test/recording-context";
import { DebugRenderer } from "./debug-draw";

/**
 * The debug view shows what is solid: a standing drop target like a wall, a fallen one
 * dashed like a sensor (09-14, 09-UI-SPEC "Debug view"). Drawn on a recording context.
 */

/** The dash pattern of every sensor in the debug view (CSS px). */
const SENSOR_DASH = [10, 8];

/** A renderer over a stand-in canvas, and what it drew. */
function makeRig() {
  const rec = createRecordingContext();
  const canvas = { width: 0, height: 0, style: {}, getContext: () => rec.ctx };
  const renderer = new DebugRenderer(canvas as unknown as HTMLCanvasElement);
  return { rec, renderer, world: new PlanckWorld() };
}

/** The dash pattern in force at each stroke in `color`, in order. */
function dashesOf(rec: Recorder, color: string): unknown[] {
  const out: unknown[] = [];
  let stroke: unknown;
  let dash: unknown;
  for (const e of rec.log) {
    if (e.kind === "set" && e.name === "strokeStyle") stroke = e.value;
    if (e.kind !== "call") continue;
    if (e.name === "setLineDash") dash = e.args[0];
    if (e.name === "stroke" && stroke === color) out.push(dash);
  }
  return out;
}

const TARGET = "#ff6b1a";
const WALL = "#3d5a80";
const SPINNER = "#c08b6b";

describe("DebugRenderer: the drop targets", () => {
  it("a fallen target is dashed like a sensor, a standing one is solid", () => {
    const { rec, renderer, world } = makeRig();
    const isTargetUp = (id: number): boolean => id !== 721;
    renderer.draw(world, [], 0, undefined, { isTargetUp });
    expect(dashesOf(rec, TARGET)).toEqual([[], SENSOR_DASH, []]);
    // The same pattern as a real sensor's, and no wall is touched by it.
    expect(dashesOf(rec, SPINNER)).toEqual([SENSOR_DASH]);
    const walls = dashesOf(rec, WALL);
    expect(walls.length).toBeGreaterThan(3);
    for (const dash of walls) expect(dash).toEqual([]);
  });

  it("asks only about the targets", () => {
    const { renderer, world } = makeRig();
    const asked: number[] = [];
    const isTargetUp = (id: number): boolean => asked.push(id) > 0;
    renderer.draw(world, [], 0, undefined, { isTargetUp });
    expect(asked).toEqual([720, 721, 722]);
  });

  it("without the argument every target is solid", () => {
    const { rec, renderer, world } = makeRig();
    renderer.draw(world, [], 0);
    expect(dashesOf(rec, TARGET)).toEqual([[], [], []]);
  });
});
