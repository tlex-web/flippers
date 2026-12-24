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
 * Pure: no world, no clock. `LEDGER_PLACES` places in arrays that are built once, nothing is
 * allocated afterwards.
 */

import type { BallId } from "../physics/types";

/** What a tracked ball is doing. */
export type BallRole = "plunger" | "inPlay" | "held";

/**
 * Balls the ledger can hold. The game has one ball so far; the other places are for the
 * phases that add more.
 */
export const LEDGER_PLACES = 4;

/** What the ledger answers when there is no such ball. Never a ball's id. */
const NO_BALL: BallId = -1;

export class BallLedger {
  /** Ids in the order the balls came, front to back; places from `count` on are free. */
  private readonly ids: BallId[] = new Array<BallId>(LEDGER_PLACES).fill(NO_BALL);

  /** Role of the ball at the same place. */
  private readonly roles: BallRole[] = new Array<BallRole>(LEDGER_PLACES).fill("inPlay");

  /** Whether the ball at the same place was reported drained and not taken yet. */
  private readonly drained: boolean[] = new Array<boolean>(LEDGER_PLACES).fill(false);

  private count = 0;

  /** Number of tracked balls. */
  get size(): number {
    return this.count;
  }

  /** Put a ball at the end of the list. Throws when it is full or holds the ball already. */
  add(id: BallId, role: BallRole): void {
    if (id < 0 || this.has(id)) throw new Error(`the ledger cannot take ball ${id}`);
    if (this.count >= LEDGER_PLACES) throw new Error(`the ledger is full (${LEDGER_PLACES} balls)`);
    this.ids[this.count] = id;
    this.roles[this.count] = role;
    this.drained[this.count] = false;
    this.count++;
  }

  /** Take a ball off the list, with its drain report; the others move up. */
  remove(id: BallId): void {
    const at = this.placeOf(id);
    if (at < 0) return;
    this.count--;
    for (let i = at; i < this.count; i++) {
      this.ids[i] = this.ids[i + 1] ?? NO_BALL;
      this.roles[i] = this.roles[i + 1] ?? "inPlay";
      this.drained[i] = this.drained[i + 1] ?? false;
    }
  }

  /** Forget every ball and every drain. */
  clear(): void {
    this.count = 0;
  }

  /** Whether the ball is tracked. */
  has(id: BallId): boolean {
    return this.placeOf(id) >= 0;
  }

  /** Id of the ball at place `i` (0 is the one that came first), or -1. */
  at(i: number): BallId {
    return i < this.count ? (this.ids[i] ?? NO_BALL) : NO_BALL;
  }

  /** What the ball is doing, or null when it is not tracked. */
  roleOf(id: BallId): BallRole | null {
    const at = this.placeOf(id);
    return at < 0 ? null : (this.roles[at] ?? null);
  }

  /** Give a tracked ball another role; ignored for any other ball. */
  setRole(id: BallId, role: BallRole): void {
    const at = this.placeOf(id);
    if (at >= 0) this.roles[at] = role;
  }

  /** The ball that came first among those with `role`, or -1. */
  firstWithRole(role: BallRole): BallId {
    for (let i = 0; i < this.count; i++) if (this.roles[i] === role) return this.at(i);
    return NO_BALL;
  }

  /** Report a tracked ball drained; ignored for any other ball and for a second report. */
  recordDrain(id: BallId): void {
    const at = this.placeOf(id);
    if (at >= 0) this.drained[at] = true;
  }

  /** The drained ball with the smallest id, whose report ends with this call, or -1. */
  takeDrain(): BallId {
    let first = -1;
    for (let i = 0; i < this.count; i++) {
      if (this.drained[i] && (first < 0 || this.at(i) < this.at(first))) first = i;
    }
    if (first < 0) return NO_BALL;
    this.drained[first] = false;
    return this.at(first);
  }

  /** Place of a ball in the list, or -1. */
  private placeOf(id: BallId): number {
    for (let i = 0; i < this.count; i++) if (this.ids[i] === id) return i;
    return -1;
  }
}
