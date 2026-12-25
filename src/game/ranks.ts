/**
 * Ranks: the ladder of five ranks a game climbs (10 D-24, RANK-01), and the best rank
 * ever reached.
 *
 * A pure module: no world, no clock, no random source. A rank is a number from 1 (Stowaway)
 * to `MAX_RANK` (Dawnwarden), and 0 before the first game. The names stand in `src/ui/hud.ts`.
 *
 * Every promotion goes up by one, never above `MAX_RANK`, and offers the new rank to the
 * best rank on the same step (D-25). A new game starts at 1 again, and until then the rank
 * of the last game stands.
 *
 * Storage contract (D-25, costly to change): the best rank is stored as one digit, "1" to
 * "5", under the single versioned key `BESTRANK_KEY` (`flippers.bestrank.v1`), beside the
 * high score, which keeps its own. Nothing else is stored. Renaming the key or changing its
 * format later drops every saved rank unless code reads the old one.
 *
 * Read in the constructor, and written on the step of a promotion that beats the best, so
 * closing the tab does not lose it. It is read again right before that write, because another
 * tab may have stored a better one since (10-REVIEW-ROUND1, R1-WR-02). The stored text can be
 * changed by anyone at the keyboard: anything but one such digit counts as none, before it
 * becomes a number. `getItem` and `setItem` each run in a try/catch of their own. A failure is
 * silent, the value in memory stands and play goes on, as with the high score
 * (`high-score.ts`). `main.ts` guards the `window.localStorage` getter itself and passes null
 * when it throws.
 *
 * Each field names how long it lives (D-14): game or page. Allocation-free after
 * construction.
 */

import type { StorageLike } from "./high-score";

/** The highest rank, Dawnwarden. */
export const MAX_RANK = 5;

/** The one storage key of the best rank (D-25, versioned; locked). */
export const BESTRANK_KEY = "flippers.bestrank.v1";

/** One digit from 1 to 5 and nothing around it, not even a line break at the end. */
const RANK_DIGIT = /^[1-5]$/;

/** Parse a stored best rank: 1 to `MAX_RANK`, or 0 for anything that is not exactly one rank. */
export function parseBestRank(raw: string | null): number {
  return raw !== null && RANK_DIGIT.test(raw) ? Number(raw) : 0;
}

/** The best rank over an injected, possibly throwing or absent, storage: 0 for none. */
export class BestRank {
  private readonly storage: StorageLike | null;
  /** Lives as long as the page, and in the storage beyond it. Only ever raised. */
  private best: number;

  constructor(storage: StorageLike | null) {
    this.storage = storage;
    this.best = this.readStored();
  }

  /** The stored rank now, 0 for none. A throwing read counts as none (silent, D-25). */
  private readStored(): number {
    try {
      return parseBestRank(this.storage === null ? null : this.storage.getItem(BESTRANK_KEY));
    } catch {
      return 0;
    }
  }

  /** The best rank, or 0 for none. */
  getBest(): number {
    return this.best;
  }

  /**
   * Offer a rank. Returns whether it is a new best, also over what another tab stored by now:
   * then the value in memory changes first and the storage is written once. Anything that is no
   * rank changes nothing.
   */
  submit(rank: number): boolean {
    if (!Number.isInteger(rank) || rank > MAX_RANK || rank <= this.best) return false;
    this.best = Math.max(this.best, this.readStored());
    if (rank <= this.best) return false;
    this.best = rank;
    if (this.storage !== null) {
      try {
        this.storage.setItem(BESTRANK_KEY, String(rank));
      } catch {
        // QuotaExceededError and the like: silent per D-25; the value in memory stands.
      }
    }
    return true;
  }
}

/** What the ladder needs from the best rank. */
export type BestRankSink = Pick<BestRank, "getBest" | "submit">;

export class Ranks {
  private readonly best: BestRankSink;
  /** Lives for a game, and after it until the next start: 0 before the first one. */
  private rank = 0;
  /** Lives for a game: whether its first jackpot has promoted. */
  private jackpot = false;
  /** Lives as long as the page. Only goes up. */
  private promotions = 0;

  constructor(best: BestRankSink) {
    this.best = best;
  }

  /** A new game: Stowaway again, and its first jackpot promotes again. */
  reset(): void {
    this.rank = 1;
    this.jackpot = false;
  }

  /** Go up by one rank. Returns whether there was one left; before the first game there is none. */
  promote(): boolean {
    if (this.rank < 1 || this.rank >= MAX_RANK) return false;
    this.rank++;
    this.promotions++;
    this.best.submit(this.rank);
    return true;
  }

  /**
   * A jackpot: the first one of a game promotes (D-24). Returns whether it did. Nothing in the
   * game calls this before Phase 11, which brings the jackpot.
   */
  onJackpot(): boolean {
    if (this.jackpot) return false;
    this.jackpot = true;
    return this.promote();
  }

  /** The rank of this game, or of the last one: 1 to `MAX_RANK`, 0 before the first game. */
  getRank(): number {
    return this.rank;
  }

  /** The best rank ever reached, 0 for none. */
  getBest(): number {
    return this.best.getBest();
  }

  /** Promotions since construction. */
  getPromotionCount(): number {
    return this.promotions;
  }
}
