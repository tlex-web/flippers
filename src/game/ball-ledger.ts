/**
 * BallLedger: which balls the session tracks, and what each of them is doing (09 D-20).
 *
 * `GameSession` puts a ball in when it feeds one and takes it out when the ball leaves the
 * table. Serving, draining, ball save, ball search and the plunger all ask this list, so the
 * session and the table have one answer to "how many balls are there". Before Phase 9 the
 * session had one field for the one ball.
 *
 * Roles:
 * - `"plunger"`: from the feed until the ball has cleared the launch chute, and again while
 *   it rests on the plunger after a weak plunge;
 * - `"held"`: from its catch in the saucer until it is sent off (09-16). Nothing moves it;
 * - `"inPlay"`: everywhere else.
 * The session decides when a role changes. The ledger only remembers it.
 *
 * Drains: the bus listener reports a ball with `recordDrain()`, and the session works
 * through the reports with `takeDrain()` after the batch, in ascending id, so that the
 * order never hangs on the order of the contacts. A report is a mark on the ball's own
 * place: there is one per ball at most, and it goes when the ball goes.
 *
 * A ball that starts by itself (11 D-15, D-43) carries a mark for it. It is the ball's own and
 * no question to the rules at the moment of the start, because a saved ball has to start by
 * itself also when the multiball ended while it waited.
 *
 * Pure: no world, no clock. One record for each of the `LEDGER_PLACES` places, built once;
 * nothing is allocated afterwards.
 */

import type { BallId } from "../physics/types";

/** What a tracked ball is doing. */
export type BallRole = "plunger" | "inPlay" | "held";

/**
 * Balls the ledger can hold. The game has one ball so far; the other places are for the
 * phases that add more.
 */
export const LEDGER_PLACES = 4;

/**
 * What the ledger answers when there is no such ball, and what a rule names when it knows of
 * none. Never a ball's id.
 */
export const NO_BALL: BallId = -1;

/** What the ledger knows of the ball at one place. */
interface BallRecord {
  id: BallId;
  role: BallRole;
  /** Reported drained and not taken yet. */
  drained: boolean;
  /** Gets its full plunge without the player. */
  startsItself: boolean;
}

const emptyRecord = (): BallRecord => ({
  id: NO_BALL,
  role: "inPlay",
  drained: false,
  startsItself: false,
});

export class BallLedger {
  /** The balls in the order they came, front to back; records from `count` on are free. */
  private readonly records: BallRecord[] = Array.from({ length: LEDGER_PLACES }, emptyRecord);

  private count = 0;

  /** Number of tracked balls. */
  get size(): number {
    return this.count;
  }

  /** Put a ball at the end of the list. Throws when it is full or holds the ball already. */
  add(id: BallId, role: BallRole): void {
    if (id < 0 || this.has(id)) throw new Error(`the ledger cannot take ball ${id}`);
    const free = this.records[this.count];
    if (!free) throw new Error(`the ledger is full (${LEDGER_PLACES} balls)`);
    free.id = id;
    free.role = role;
    free.drained = false;
    free.startsItself = false;
    this.count++;
  }

  /** Take a ball off the list, with all that was known of it; the others move up. */
  remove(id: BallId): void {
    const at = this.placeOf(id);
    const gone = this.records[at];
    if (!gone) return;
    this.records.copyWithin(at, at + 1, this.count);
    this.count--;
    this.records[this.count] = gone;
  }

  /** Whether the ball is tracked. */
  has(id: BallId): boolean {
    return this.placeOf(id) >= 0;
  }

  /** Id of the ball at place `i` (0 is the one that came first), or -1. */
  at(i: number): BallId {
    return i < this.count ? (this.records[i]?.id ?? NO_BALL) : NO_BALL;
  }

  /** What the ball is doing, or null when it is not tracked. */
  roleOf(id: BallId): BallRole | null {
    return this.recordOf(id)?.role ?? null;
  }

  /** Give a tracked ball another role; ignored for any other ball. */
  setRole(id: BallId, role: BallRole): void {
    const ball = this.recordOf(id);
    if (ball) ball.role = role;
  }

  /** The ball that came first among those with `role`, or -1. */
  firstWithRole(role: BallRole): BallId {
    for (let i = 0; i < this.count; i++) if (this.records[i]?.role === role) return this.at(i);
    return NO_BALL;
  }

  /** Whether the ball gets its plunge without the player (11 D-15). False for any other ball. */
  startsItself(id: BallId): boolean {
    return this.recordOf(id)?.startsItself ?? false;
  }

  /** Say whether a tracked ball starts by itself; ignored for any other ball. */
  setStartsItself(id: BallId, on: boolean): void {
    const ball = this.recordOf(id);
    if (ball) ball.startsItself = on;
  }

  /** Report a tracked ball drained; ignored for any other ball and for a second report. */
  recordDrain(id: BallId): void {
    const ball = this.recordOf(id);
    if (ball) ball.drained = true;
  }

  /** The drained ball with the smallest id, whose report ends with this call, or -1. */
  takeDrain(): BallId {
    let first: BallRecord | null = null;
    for (let i = 0; i < this.count; i++) {
      const ball = this.records[i];
      if (ball?.drained && (!first || ball.id < first.id)) first = ball;
    }
    if (!first) return NO_BALL;
    first.drained = false;
    return first.id;
  }

  /** The record of a tracked ball, or null. */
  private recordOf(id: BallId): BallRecord | null {
    return this.records[this.placeOf(id)] ?? null;
  }

  /** Place of a ball in the list, or -1. */
  private placeOf(id: BallId): number {
    for (let i = 0; i < this.count; i++) if (this.records[i]?.id === id) return i;
    return -1;
  }
}
