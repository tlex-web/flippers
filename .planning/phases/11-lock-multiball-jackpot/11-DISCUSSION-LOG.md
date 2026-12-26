# Phase 11: Lock, Multiball & Jackpot - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-26
**Phase:** 11-lock-multiball-jackpot
**Areas discussed:** Status line, Ball save and relaunch, Jackpot value and ending, Bank and lock rules, Tilt and mission leftovers

The advisor step of the workflow (one research agent and one comparison table per area) was skipped. The v1.1 research already covers these areas, and the user's global instructions ask for one recommendation instead of comparison tables. The user picked all four areas offered and took the recommended option in every question.

---

## Status line

| Option | Description | Selected |
|--------|-------------|----------|
| Behind NEW HIGH SCORE (Recommended) | Only TILT and NEW HIGH SCORE rank above it. A covered message comes back for whatever is left of its time | ✓ |
| Keep it last | No change to the order. The player relies on the warning sound | |

**User's choice:** Behind NEW HIGH SCORE
**Notes:** Open since the Phase 10 UI review (E-1), which needed the user's yes.

---

## Ball save and relaunch

### Center post during the 10 s

| Option | Description | Selected |
|--------|-------------|----------|
| Post stays down (Recommended) | Every saved ball drains and comes back through the chute | ✓ |
| Post rises and kicks | Center drains are kicked back up as often as needed during the 10 s | |

### Where a relaunch sends the ball

| Option | Description | Selected |
|--------|-------------|----------|
| Full plunge to the left bat (Recommended) | The route approved in Phase 9, at the left bat after about 2.6 s | ✓ |
| Softer, into the bumpers | Lands in the upper playfield and scores there, harder to predict | |

### A drain just after the lamp goes out

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, hidden 2 s grace (Recommended) | The lamp goes out at 10 s, drains in the next 2 s are still saved | ✓ |
| No, 10 s is the end | The lamp tells the exact truth | |

**Notes:** Stated as defaults and not asked: the 10 s start when the second ball leaves the chute, there is no limit on returns, and the second launch has no skill shot.

---

## Jackpot value and ending

### When the value goes back to 40,000

| Option | Description | Selected |
|--------|-------------|----------|
| At each new multiball (Recommended) | Every multiball climbs on its own from 40,000 | ✓ |
| Only with a new game | The value carries on from one multiball to the next | |

### One ball drains while the jackpot is lit

| Option | Description | Selected |
|--------|-------------|----------|
| 3 s left to collect (Recommended) | Blinks for about 3 more seconds and can't be relit | ✓ |
| Gone at once | Multiball and jackpot end on the same step | |

### Hold after a jackpot

| Option | Description | Selected |
|--------|-------------|----------|
| 1 s, as usual (Recommended) | The approved hold with its 0.5 s warning | ✓ |
| About 0.5 s | Faster, needs a shorter warning of its own | |

**Notes:** The first overview named 0.5 s as the default, from the v1.1 research. The recommendation changed to 1 s because the code needs a hold that is longer than the warning, which lasts 0.5 s. The user was told.

---

## Bank and lock rules

### A bank cleared during multiball

| Option | Description | Selected |
|--------|-------------|----------|
| Points only (Recommended) | Counting for the next lock starts once multiball is over | ✓ |
| Counts for the next lock | A good multiball can lead almost straight into another one | |

### One of two banks done, then a drain

| Option | Description | Selected |
|--------|-------------|----------|
| Kept for the next ball (Recommended) | Progress lasts for the whole game | ✓ |
| Lost with the ball | Both banks have to be cleared with the same ball | |

### How often an aiming player reaches multiball

| Option | Description | Selected |
|--------|-------------|----------|
| About every second game (Recommended) | Seen within a few games and still earned | ✓ |
| Almost every game | A normal part of play, needs easier rules | |
| About one game in five | A rare highlight | |

### What may be loosened if it is rarer

| Option | Description | Selected |
|--------|-------------|----------|
| Targets stay down (Recommended) | Until the first lock of a game is lit. Changes TARG-02 | ✓ |
| Two of three are enough | For the first lock of a game. Changes LOCK-01 | |
| Nothing, ask me first | Planning waits for the user's answer | |

---

## Tilt and mission leftovers

### Tilt while a ball is locked

| Option | Description | Selected |
|--------|-------------|----------|
| Lock is lost (Recommended) | The next lock needs two banks again | ✓ |
| Lit again next ball | Multiball had not started, so the lamp is lit again | |

### Mission time after multiball

| Option | Description | Selected |
|--------|-------------|----------|
| What was left, at least 10 s (Recommended) | Enough for one real try after the switch back to one ball | ✓ |
| Exactly what was left | Strict and simple | |

---

## Claude's Discretion

No question was answered with "you decide". What Claude settled without asking is in CONTEXT.md, in the decisions that are not marked *User* and under "Claude's Discretion". One of them was named to the user during the discussion: the other ball bounces off a ball held in the cup (D-30).

## Deferred Ideas

None.

---

## After the research (2026-12-26)

### How the first lock of a game lights

400 scripted games per rule, share of games in which an aiming player locks a ball. The goal was about 50%.

| Option | Description | Selected |
|--------|-------------|----------|
| Two targets (Recommended) | 66%. Changes LOCK-01, TARG-02 stays | ✓ |
| Full bank, targets stay | 31%. The change approved as D-06 | |
| Full bank, as today | 18% | |

### Who launches a ball that falls back into the lane during multiball

| Option | Description | Selected |
|--------|-------------|----------|
| By itself (Recommended) | Full plunge, costs nothing, does not use the save | ✓ |
| The player | By hand, a saved ball waits behind it | |
