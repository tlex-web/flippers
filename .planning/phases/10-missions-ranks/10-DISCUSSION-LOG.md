# Phase 10: Missions & Ranks - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md. This log preserves the alternatives considered.

**Date:** 2026-12-25
**Phase:** 10-Missions & Ranks
**Mode:** `--auto`. Every choice below was made by Claude as the recommended default. The user answered no question.
**Areas discussed:** Mission start and queue, Timer and endings, Guidance and HUD, Ranks, Bonus and points, Inherited look findings, Proof of approved play

No advisor agents were started: `.planning/research/` already covers these areas.

---

## Mission start and queue

| Option | Description | Selected |
|--------|-------------|----------|
| Queue refills after all four, no promotion | There is always a goal, and "first completion" in RANK-01 implies repeats | ✓ |
| Saucer only pays 2,500 after all four | Simpler, but the best players run out of goals until Phase 12 | |

| Option | Description | Selected |
|--------|-------------|----------|
| Hold 1.5 s at a mission start only | Time to read the name, approved hold unchanged elsewhere | ✓ |
| Hold 1.5 s always | One value, but changes approved play | |

## Timer and endings

| Option | Description | Selected |
|--------|-------------|----------|
| Clock runs again when the ball clears the chute | Same test as the ball save, no time lost on a weak plunge | ✓ |
| Clock runs again at the launch | Loses time to a ball that falls back | |

| Option | Description | Selected |
|--------|-------------|----------|
| Catch in the grace starts the next mission | The display shows 0, so the player expects it | ✓ |
| Catch in the grace is a plain catch | Shot feels wasted | |

## Guidance and HUD

| Option | Description | Selected |
|--------|-------------|----------|
| Own inserts in one mission color | One sign for "shoot this", no clash with Phase 9 lamps | ✓ |
| Blink the existing lamps | Fewer lamps, but the spinner bolt already blinks for something else | |

| Option | Description | Selected |
|--------|-------------|----------|
| Own fixed row for name, count and time | Status line stays free, nothing jumps | ✓ |
| Status line | No new row, but too narrow and read aloud every second | |

## Ranks

| Option | Description | Selected |
|--------|-------------|----------|
| Save the best rank at the promotion | Survives closing the tab, at most four writes per game | ✓ |
| Save at game over like the high score | Same moment for both, but loses the rank of an unfinished game | |

## Bonus and points

| Option | Description | Selected |
|--------|-------------|----------|
| Add rows for targets, spins and orbits | Phase 9 handed them over, and the multiplier gets something to multiply | ✓ |
| Only the multiplier | Shorter tally, but the new shots never show in it | |

| Option | Description | Selected |
|--------|-------------|----------|
| High-score key left to the user, proposal: keep it | The roadmap gives this decision to the user. Later the same day the user wrote "Keep the key and the session": the key stays, and so do the play sessions | ✓ |
| Start a new key now | Phase 11 changes the scale again | |

## Inherited look findings

| Option | Description | Selected |
|--------|-------------|----------|
| Fix UI-06 to UI-09 as proposed, show before and after | The roadmap and the ledger give them to this phase | ✓ |
| Leave the approved look alone | Would hand the findings on again | |

## Proof of approved play

| Option | Description | Selected |
|--------|-------------|----------|
| One switch for all new rules, plus a new set after approval | Old recordings stay valid, Phases 11 and 12 get a base | ✓ |
| Explain each difference by hand | Weaker, and more work in every later phase | |

---

## Claude's Discretion

Insert shape, color and places, HUD row layout, wording, sound recipes, the sweep with reduced motion, module split of the engine.

## Deferred Ideas

Rank or mission lamps on the playfield, lock priority and jackpot promotion (Phase 11), element list for `v1.1-targets` (Phase 11), higher values after the finale (Phase 12).
