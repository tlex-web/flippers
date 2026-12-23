/**
 * The replays stored in `recordings/v1.0/` (MAINT-01/MAINT-02, plan 07-01).
 *
 * Each scenario returns its rows as plain doubles. `replay-v1.test.ts` compares
 * them with the stored v1.0 play bit for bit, and `replays.record.ts` writes the
 * ones that are missing. Every `run` throws when nothing happened in it, so a
 * scenario that went quiet can neither be recorded nor compared.
 *
 * Do not re-tune a scenario to make a comparison pass: its recording is the
 * reference for how v1.0 plays.
 */

import type { GameState } from "../game/game-session";
import { ContactFlash } from "../render/contact-flash";
import { playScriptedGame } from "./scripted-game";

export interface ReplayScenario {
  readonly name: string;
  readonly columns: readonly string[];
  /** Render rates (Hz) to replay at. One entry when the render loop is not used. */
  readonly cadences: readonly number[];
  /** Play it with render frames of `frameMs` and return one row per recorded step. */
  run(frameMs: number): number[][];
}

/** The three render rates every loop-driven replay must match at. */
const RENDER_RATES: readonly number[] = [60, 120, 144];

/** The `state` column holds an index in this list. Append only: the order is stored. */
const GAME_STATES: readonly GameState[] = ["game-over", "playing", "tilted", "bonus"];

function stateIndex(state: GameState): number {
  const i = GAME_STATES.indexOf(state);
  if (i < 0) throw new Error(`no recorded index for game state "${state}"`);
  return i;
}

/** Throw when `count` is zero: a replay in which nothing happened proves nothing. */
function requireActivity(scenario: string, what: string, count: number): void {
  if (!(count > 0)) throw new Error(`${scenario}: no ${what}, so the replay proves nothing`);
}

/** The whole scripted game, one row per fixed step. */
const game: ReplayScenario = {
  name: "game",
  columns: [
    "ballId",
    "x",
    "y",
    "vx",
    "vy",
    "angle",
    "leftAngle",
    "rightAngle",
    "score",
    "state",
    "ballNumber",
    "events",
    "impulseSum",
    "flashes",
    "flashId",
  ],
  cadences: RENDER_RATES,
  run(frameMs) {
    const rows: number[][] = [];
    let events = 0;
    let impulseSum = 0;
    let flashes = 0;
    let flashId = -1;
    playScriptedGame(
      frameMs,
      ({ world, session }) => {
        const ball = world.getBalls()[0];
        const [left, right] = world.getFlippers();
        rows.push([
          ball?.id ?? -1,
          ball?.x ?? NaN,
          ball?.y ?? NaN,
          ball?.vx ?? NaN,
          ball?.vy ?? NaN,
          ball?.angle ?? NaN,
          left?.angle ?? NaN,
          right?.angle ?? NaN,
          session.getScore(),
          stateIndex(session.getState()),
          session.getBall(),
          events,
          impulseSum,
          flashes,
          flashId,
        ]);
      },
      ({ router }) => {
        router.register((e) => {
          events++;
          impulseSum += e.normalImpulse;
        });
        new ContactFlash(router, {
          record(id) {
            flashes++;
            flashId = id;
          },
        });
      },
    );
    requireActivity("game", "collision events", events);
    requireActivity("game", "contact flashes", flashes);
    return rows;
  },
};

export const REPLAY_SCENARIOS: readonly ReplayScenario[] = [game];
