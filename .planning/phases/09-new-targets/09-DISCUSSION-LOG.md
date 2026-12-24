# Phase 9: New Targets - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md. This log preserves the alternatives considered.

**Date:** 2026-12-24
**Phase:** 9-New Targets
**Mode:** `--auto`. Every choice below was made by Claude as the recommended default. The user answered no question.
**Areas discussed:** Drop bank, Spinner and orbits, Saucer catch and place, Saucer hold and eject, Look and sound, Proof of approved play

No advisor agents were started: `.planning/research/` already covers these areas, and plan-phase does its own research.

---

## Drop bank

| Option | Description | Selected |
|--------|-------------|----------|
| Front-face hits only | Launches and balls trickling down the wall drop nothing | ✓ |
| Any contact | Simpler, but a full plunge down the left orbit could clear targets | |

| Option | Description | Selected |
|--------|-------------|----------|
| Sweep = 0.5 s chain without a bat touch | Matches "one shot" as a player sees it | ✓ |
| Sweep = same physics step only | Almost never happens | |

## Spinner and orbits

| Option | Description | Selected |
|--------|-------------|----------|
| Orbit counts on the way up | Launches never score, a loop counts once | ✓ |
| Orbit counts from one side to the other | Truer to the word, but only 11 and 8 of 144 flips even enter a lane | |

| Option | Description | Selected |
|--------|-------------|----------|
| Either inlane lights the spinner | Matches COMBO-01, easy to discover | ✓ |
| Left inlane only | Purer combo, half as often | |

## Saucer catch and place

| Option | Description | Selected |
|--------|-------------|----------|
| Center (1.45, 4.35), judged by measurement | Both bats reach it, already kept free | ✓ |
| Another place now | Would need a new reach and refit study | |

| Option | Description | Selected |
|--------|-------------|----------|
| Aim decides | Good shots are always caught | ✓ |
| Speed limit | Shots arrive at about 13 m/s, so a limit would reject good ones | |

## Saucer hold and eject

| Option | Description | Selected |
|--------|-------------|----------|
| Always to the left bat | Learnable, sets up the spinner and right orbit | ✓ |
| Alternate between the bats | More variety, less predictable | |

| Option | Description | Selected |
|--------|-------------|----------|
| Hold about 1 s, warning in the last 0.5 s | Readable without stopping the game | ✓ |
| Hold 1.5 s or more | Only useful once a mission name has to be read | |

## Look and sound

| Option | Description | Selected |
|--------|-------------|----------|
| Text for bank, sweep and orbit only | Rare events, short messages | ✓ |
| Text for every new hit | Floods the one status line | |

| Option | Description | Selected |
|--------|-------------|----------|
| Fix UI-01 to UI-05 here | The roadmap gives them to this phase | ✓ |
| Leave the approved look alone | Would hand the findings on again | |

## Proof of approved play

| Option | Description | Selected |
|--------|-------------|----------|
| Replay on the table without the new elements | Old recordings stay valid as they are | ✓ |
| Explain each difference by hand | Weaker, and more work in every later phase | |

---

## Claude's Discretion

Target bounce, exact colors and animation lengths, sound recipes, saucer rim and radius, height of the orbit sensors.

## Deferred Ideas

New targets in the end-of-ball bonus, bank lights the lock, longer mission hold, new high-score key.
