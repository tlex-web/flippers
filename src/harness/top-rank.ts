/**
 * A start at the top rank, for tests and tools only (plan 12-05).
 *
 * First Light is lit at Dawnwarden, and few games get there by their own play. This file brings a
 * game there at once. The game that ships must not be able to do that: nothing that
 * `src/sandbox/main.ts` loads may import this file, and no option of the game knows it.
 */

import { MAX_RANK, type Ranks } from "../game/ranks";

/**
 * Promote four times, from Stowaway to Dawnwarden. Call it after the start step of a game: before
 * the first one there is no rank to go up from, and each start sets the rank back to 1. Throws when
 * the first promotion does nothing, because a game that is not at the top would show no First Light
 * and no reason for it.
 */
export function promoteToTop(ranks: Pick<Ranks, "promote">): void {
  if (!ranks.promote()) throw new Error("no promotion: no game has started, or it is at the top");
  for (let rank = 3; rank <= MAX_RANK; rank++) ranks.promote();
}
