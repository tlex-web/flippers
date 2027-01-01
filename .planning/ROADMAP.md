# Roadmap: Flippers — Browser Pinball

## Milestones

- ✅ **v1.0 MVP** — Phases 1-6, 06.1-06.4.1.1 (shipped 2026-11-25) — [archive](milestones/v1.0-ROADMAP.md)
- ✅ **v1.1 Rescale & Progression** — Phases 7-12 (shipped 2027-01-01) — [archive](milestones/v1.1-ROADMAP.md)

## Phases

<details>
<summary>✅ v1.0 MVP (Phases 1-6, 06.1-06.4.1.1) — SHIPPED 2026-11-25</summary>

- [x] Phase 1: Physics Core Spike (7/7 plans) — completed 2026-07-15
- [x] Phase 2: Flippers & Feel (6/6 plans) — completed 2026-07-16
- [x] Phase 3: Table, Plunger & Event Bus (6/6 plans) — completed 2026-11-20
- [x] Phase 4: Reactive Elements & Game Rules (15/15 plans) — completed 2026-11-21
- [x] Phase 5: Rendering & Audio (8/8 plans) — completed 2026-11-22
- [x] Phase 6: Juice & Polish (14/14 plans) — completed 2026-11-23
- [x] Phase 06.1: Bat/sling pinch (WR-03) + review hygiene (5/5 plans, INSERTED) — completed 2026-11-23
- [x] Phase 06.2: Ball-search soft-lock + 06.1 review triage (6/6 plans, INSERTED) — completed 2026-11-23
- [x] Phase 06.3: Slingshot deflection on flipper-root shots (3/3 plans, INSERTED) — completed 2026-11-24
- [x] Phase 06.4: Narrow-viewport HUD, sling face rim, D-13 wording (4/4 plans, INSERTED) — completed 2026-11-24
- [x] Phase 06.4.1: Bar-mode control hints, HUD status min-width, favicon (3/3 plans, INSERTED) — completed 2026-11-24
- [x] Phase 06.4.1.1: Ready-only bar hint, 11px type, 06.4.1 re-verify (7/7 plans, INSERTED) — completed 2026-11-25

</details>

<details>
<summary>✅ v1.1 Rescale & Progression (Phases 7-12) — SHIPPED 2027-01-01</summary>

- [x] Phase 7: Updates & Groundwork (8/8 plans) — completed 2026-12-23
- [x] Phase 8: Smaller Ball & Table Refit (18/18 plans) — completed 2026-12-24
- [x] Phase 9: New Targets (25/25 plans) — completed 2026-12-25
- [x] Phase 10: Missions & Ranks (14/14 plans) — completed 2026-12-26
- [x] Phase 11: Lock, Multiball & Jackpot (22/22 plans) — completed 2026-12-28
- [x] Phase 12: First Light Finale (19/19 plans) — completed 2027-01-01

</details>

Next milestone: not yet planned. Start it with `/gsd-new-milestone`. Continue phase numbering from 13.

## Backlog

What stayed open at the close of v1.1. Nothing here stops the game from working. New features that were put off (extra ball, super jackpot, more missions, ball trail) stand in `PROJECT.md` under "Active".

"Ledger" means the table "Backlog of v1.1" in `milestones/v1.1-phases/12-first-light-finale/12-REVIEW-LEDGER.md`. "Audit" means `milestones/v1.1-MILESTONE-AUDIT.md`.

### Weighs most

| Name | What it is | From |
|---|---|---|
| Frame time on a quiet computer | Neither 16.7 ms (60 Hz) nor 6.9 ms (144 Hz) was shown to be kept in the busiest moments of Double Dawn and First Light, because the computer was never quiet. The user accepted that and saw no stutter. To measure it: `node .planning/milestones/v1.1-phases/12-first-light-finale/look/shots.mjs --ref HEAD --wait 60 --bench first-light-busiest,multiball-busiest,first-light-played` | Ledger |
| No README | The project is a portfolio piece and has no README.md | Audit |

### Game and sound

| Name | What it is | From |
|---|---|---|
| AUD-02 | A ball-search kick is silent, also the one that frees two wedged balls. `getBallSearchCount()` has no consumer in the game | Audit |
| High score of a second tab | A second tab can store a lower high score over a higher one, because `HighScore.submit()` does not read the stored one again before it writes. `BestRank` does | Ledger |
| UI-10 | The last chance runs while the saved ball waits for its start. Asked, not commented by the user, so the rule stays | Ledger |
| `jackpot` at 44.1 kHz | The peak of the jackpot sound hangs on the sample rate: 0.56 at 44.1 kHz, 0.48 at 48 kHz | Ledger |
| Asked and not commented | First Light: following both balls with the whole table lit, and hearing each jackpot | Audit |

### Looks

| Name | What it is | From |
|---|---|---|
| UI-03 | The shadow of the second sun is faint in small windows | Ledger |
| UI-04 | The rays outshine the climbing light of the sunrise | Ledger |
| UI-05 | The hard steps in the glow of the rays | Ledger |
| UI-06 | A frozen mission time looks much like a running one. The time of First Light uses the same look while it stands | Ledger |
| UI-07 | Suns and balls with deuteranopia in small windows, seen and accepted in Phase 11 | Ledger |
| Waiting star | The star of a First Light that waits is weak at 812x375 | Ledger |
| Waiting suns | The suns of a lit lock that waits beside First Light are two purple spots at 812x375 | Ledger |
| What First Light waits for | `FIRST LIGHT WAITS` does not say why | Ledger |
| Lit table without colors | With protanopia or deuteranopia the marks of the lit table are all yellow, and only their shape tells them apart | Ledger |
| Bonus panel | Parts of the table show through the bonus panel. Every row can be read | Ledger |
| Mission line | The mission line looks much like the rank line above it | Ledger |
| Glow of a new high score | `hud-best-pulse` in `index.html`, from v1.0, ignores `prefers-reduced-motion` | Audit |
| Score bar on Apple fonts | Never seen with Menlo or SF Mono on a real Mac or iPhone. Accepted by the user | Audit |

### Tests and tooling

| Name | What it is | From |
|---|---|---|
| Time limits under load | On a busy computer the unit stage fails on time limits and passes when repeated alone: `hold-release`, `lamps` and `hud` in the audit of 2027-01-01, `trap-sweep` ("holds more than 6 of 150 balls for every seed", split it by seed) and `loop.tabblur` in Phase 10 | Ledger, audit |
| `npm audit` | 2 moderate advisories in dev tooling (minimatch, @isaacs/nonrecursive-glob-match), fix available | Audit |
| v1.0 review rows | Open: 06.2 WR-02, IN-01, IN-03; 06.4 IN-02, IN-04, IN-05, IN-06; 06.4.1 WR-01, WR-02, IN-01, IN-02 (favicon gate); 06.4.1.1 IN-01 to IN-06. Taken only where new work touches the same code | `milestones/v1.0-phases/`, the `REVIEW-DISPOSITION.md` of each phase |
| v1.0 papers | Phases 1 and 2 have no VALIDATION.md, Phase 2 has no SECURITY.md | v1.0 audit |
| `#ef476f` | One color for the drain, the velocity arrow and the full meter | 03-UI-REVIEW.md |
