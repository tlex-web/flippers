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
 * Each field names how long it lives (D-14): game or page. Allocation-free after
 * construction.
 */

/** The highest rank, Dawnwarden. */
export const MAX_RANK = 5;

/** The best rank reached: 0 for none, else 1 to `MAX_RANK`. */
export class BestRank {
  /** Lives as long as the page. Only ever raised. */
  private best = 0;

  /** The best rank, or 0 for none. */
  getBest(): number {
    return this.best;
  }

  /** Offer a rank. Returns whether it is a new best; anything that is no rank is not. */
  submit(rank: number): boolean {
    if (!Number.isInteger(rank) || rank > MAX_RANK || rank <= this.best) return false;
    this.best = rank;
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
