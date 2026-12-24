# Phase 9: What became of the review findings

This file holds the planned review round, 09-23. Its findings are in `09-REVIEW-ROUND1.md`, with ids that start with `R1-`.
`09-REVIEW-DISPOSITION.md` belongs to the automatic review after the last plan alone. The round never writes to it, and that review never writes here.

## Round 1

Reviewed on `8c70267`. 17 findings: none critical, 1 warning, 16 notes.

| Id | Severity | Disposition | Commit, reason or phase |
|---|---|---|---|
| R1-WR-01 | warning | fixed | `fix(09-24): R1-WR-01`. `onServe()` drops the turns that are left from the ball before; the next crossing pays again. Three tests in `table-targets.test.ts` failed before, one of them a real game (1,200 instead of 500 points). The game of seed 287 is the same on every step, points included |
| R1-IN-13 | info | fixed | `fix(09-24): R1-IN-13`. The recorder plays every scenario again, reads each kept file and compares it, the stored table included. Trial folders, 8 files each: a second run keeps all 8 (exit 0). A `nudge.txt` cut to 36 bytes, a changed digit in `game.txt` and a cut-off `approved-table.jsonl` each end with exit 1; the old code kept the cut file and ended with exit 0. Links are followed before the folder is judged: a link into the repo and a folder below that link are refused before anything is written |
| R1-IN-12 | info | fixed | `fix(09-24): R1-IN-12, R1-IN-14`. `npm run check` asks for `drop-bank/flips` and `drop-bank/random`, and for the cases `green`, `bank` and `saucer` of `reactive-soak`. The gates in parts name every part since `39d53bc`. With one of these lines taken out of a stored output the runner names it; the old lists found nothing |
| R1-IN-14 | info | fixed | `fix(09-24): R1-IN-12, R1-IN-14`. The four gates fail on a trapped ball, and the saucer gates on an eject that drains before a bat. All are 0: 800 balls with 565 catches with the bank up, 800 with 563 with it down. Control, the cup at y 4.35 with an eject of 1.0 m/s: 1, 3, 1 and 4 straight drains, and all four files fail |
| R1-IN-01 | info | fixed | `fix(09-24): R1-IN-01`. `onHold` and `onRelease` are required. Every wrapper around the session in the tests passes them on. A `@ts-expect-error` in `compose-game.test.ts` pins it: with the old interface `tsc` fails there |
| R1-IN-03 | info | fixed | `fix(09-24): R1-IN-03`. Both are gone with their tests. The notes for Phase 11 in ROADMAP.md need neither: a lock and a second ball enter and leave the ledger one by one, and a moved ball is stored by `update()` |
| R1-IN-09 | info | fixed | `fix(09-24): R1-IN-09`. Every soak prints its aim point, `aim=0.035,2.150` on the table. The launches of a seed are the same, and so is the recorded `soak-cases` |
| R1-IN-16 | info | fixed | `fix(09-24): R1-IN-16`. The sweep stays and plays seed 4, which no other test plays: 150 new balls in the same time, 0 stuck at 0.10, 0.12 and 0.09 m |
| R1-IN-15 | info | fixed | `test(09-24): R1-IN-15`. New `root-shot-down.test.ts` plays the probe with all three targets down under the same cap: 17 contacts, 0 knocked down, as with the bank standing. `npm run check` asks for `root-shot/down` |
| R1-IN-04 | info | fixed | `fix(09-24): R1-IN-04, 05, 08, 10, 11`, comment only: the user confirmed the place in play session 1 |
| R1-IN-05 | info | fixed | The same commit wraps `skill-shot.ts`; `table-targets.ts` went with R1-WR-01 |
| R1-IN-08 | info | fixed | The same commit, comments only. The header of `main.ts` names `targets.service()` between the kicks and the session |
| R1-IN-10 | info | fixed | The same commit: the row in 09-VALIDATION.md and the "Teeth" of the test say that the control assumes a bat touch, and that the near lanes show the condition in play |
| R1-IN-11 | info | fixed | The same commit: 19 and 12, room for 4 and 3 shots, and 3 and 8 without the condition. The limits of 15 and 9 are the same |
