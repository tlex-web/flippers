---
phase: 09-new-targets
round: 2
reviewed: 2026-12-24T22:55:00Z
depth: deep
diff_base: 8c70267
reviewed_commit: 6e9b56c
files_reviewed: 62
files_reviewed_list:
  - scripts/check.mjs
  - src/game/ball-ledger.test.ts
  - src/game/ball-ledger.ts
  - src/game/ball-paths.test.ts
  - src/game/ball-paths.ts
  - src/game/drop-bank.table.test.ts
  - src/game/reactive-elements.test.ts
  - src/game/reactive-elements.ts
  - src/game/reactive-table.test.ts
  - src/game/skill-shot.ts
  - src/game/table-targets.test.ts
  - src/game/table-targets.ts
  - src/game/v1-speeds.test.ts
  - src/harness/activity.test.ts
  - src/harness/activity.ts
  - src/harness/approved-table.test.ts
  - src/harness/approved-table.ts
  - src/harness/bank-down-a.gate.test.ts
  - src/harness/bank-down-b.gate.test.ts
  - src/harness/bank-down-bot-a.gate.test.ts
  - src/harness/bank-down-bot-b.gate.test.ts
  - src/harness/bank-down-post-a.gate.test.ts
  - src/harness/bank-down-post-b.gate.test.ts
  - src/harness/compose-game.test.ts
  - src/harness/compose-game.ts
  - src/harness/drain-bot.test.ts
  - src/harness/drain-bot.ts
  - src/harness/orbit-shots.test.ts
  - src/harness/pads.test.ts
  - src/harness/reactive-table-soak-down.gate.test.ts
  - src/harness/reactive-table-soak-gate.ts
  - src/harness/reactive-table-soak.gate.test.ts
  - src/harness/reactive-world.ts
  - src/harness/replay-record.test.ts
  - src/harness/replay-record.ts
  - src/harness/replays.record.ts
  - src/harness/root-shot-controls.test.ts
  - src/harness/root-shot-down.test.ts
  - src/harness/root-shot.test.ts
  - src/harness/root-shot.ts
  - src/harness/saucer-a-down.gate.test.ts
  - src/harness/saucer-a-up.gate.test.ts
  - src/harness/saucer-a.gate.test.ts
  - src/harness/saucer-b-down.gate.test.ts
  - src/harness/saucer-b-up.gate.test.ts
  - src/harness/saucer-b.gate.test.ts
  - src/harness/saucer-gate.ts
  - src/harness/saucer.test.ts
  - src/harness/scripted-game.ts
  - src/harness/soak.ts
  - src/harness/table-soak-down.gate.test.ts
  - src/harness/table-soak-gate.ts
  - src/harness/table-soak.gate.test.ts
  - src/render/lamps.test.ts
  - src/render/moving-parts.ts
  - src/render/save-post.test.ts
  - src/sandbox/ball-size.test.ts
  - src/sandbox/game-e2e.test.ts
  - src/sandbox/main.ts
  - src/sandbox/skill-shot-e2e.test.ts
  - src/table/spec.ts
  - src/ui/hud.ts
  - vitest.gate.config.ts
findings:
  critical: 0
  warning: 0
  info: 6
  total: 6
  necessity: 0
status: issues_found
---

# Phase 9: Code Review, Round 2

The change is `git diff 8c70267..6e9b56c -- src scripts vitest.gate.config.ts`, the eleven source commits of plan 09-24. The reviewer wrote none of it and changed no source file.

**Nothing was run**, because the user was playing on the same computer. Every finding is from reading. Where a run would prove one, the command and the expected result stand with it, marked "not run". All numbers of runs quoted from the ledger or the SUMMARY are the author's.

The list of 62 files counts `saucer-a.gate.test.ts` as renamed to `saucer-gate.ts`, as git does. It is in the list above by both names.

**Result:** the fix of R1-WR-01 does what it says in every order of events that the game can reach, but for one corner of a turn or two (R2-IN-01). No moved assertion, control or activity line is lost. The recorder cannot write over a file, and a kept file that differs makes it fail. Two ways are left in which it ends green without the set being what its header promises (R2-IN-04, R2-IN-05). Neither has to hold up session 2; both should be settled before the recording.

## Info

### Shipped code

### R2-IN-01: A pass too slow to turn the plate still decides who gets the turns that are left

**File:** `src/game/table-targets.ts:493-494`, `src/game/spinner.ts:53-61`
**Severity:** information. **Not run.** **Can a player notice it:** in theory 100 or 200 points and a tick; in practice no.
**Issue:** `service()` calls `rule.plate.cross(speed)` and then always sets `turnsAre` to `"kept"` or `"paid"`. `cross()` does nothing for a pass below `SPINNER_MIN_RATE / SPINNER_RATE_PER_SPEED` = 0.59 m/s. So a pass that adds no turn takes over the turns of an earlier one. That goes wrong both ways:

1. **Turns of the ball before pay.** Ball 1 crosses at 13 m/s and drains, the tally is skipped, and `onServe()` marks the turns as lost. Ball 2 is launched at once and rolls over the line at the top of its way at 0.5 m/s. `turnsAre` is `"kept"`, then `"paid"` once the ball is in the field, and what is left of ball 1's turns pays for ball 2.
2. **Earned turns go unpaid.** A ball crosses in the field (`"paid"`), drains, and the ball save puts it back. `onReServe()` rightly leaves the turns alone, because it is the same ball. It is launched again, crosses at any speed (`"kept"`) and falls back into the chute (`"lost"`). The turns that were still to come from the first pass are dropped with the others.

The plate turns for 256 steps at the most. The charge can be held through the tally, so a launch is possible right after the serve, but drain and flight still have to fit in. With 150 steps gone, `17.55 * 0.988^150` = 2.9 turns per second are left, which is one or two more turns. 150 is an estimate, not a measured shortest way.
**Why the tests do not see it:** the test "a serve ends their pay, and the next crossing pays again" waits until the plate rests before the next pass, and passes at 7 m/s. No test passes at a speed below 0.59 m/s while the plate turns, and none has a re-serve between two passes.
**Proof, not run:** in `describe("TableTargets: turns left over from a lost ball (R1-WR-01)")`:

```ts
it("a pass too slow to turn the plate does not bring the pay back", () => {
  const rig = makeRig();
  rig.pass(13);
  rig.run(30);
  rig.session.onServe();
  rig.log.length = 0;
  rig.pass(0.5);
  rig.run(TO_REST);
  expect(rig.log).toEqual([]);
});
```

`npx vitest run src/game/table-targets.test.ts -t "too slow"` should fail today, with several awards of 100 in the log.
**Fix:** let `cross()` return whether the pass was fast enough to turn the plate (`rate >= SPINNER_MIN_RATE`, also when the plate is already faster), and change `turnsAre` only then:

```ts
if (!rule.plate.cross(Math.hypot(b.vx, b.vy))) continue;
rule.turnsAre = this.launching ? "kept" : "paid";
```

That settles case 1, and case 2 for a slow second pass. For a fast second pass the old and new turns are one motion and cannot be told apart; one sentence at `turnsAre` is enough there. If nothing is to change before session 2, this can wait for Phase 11, which has to open this rule anyway (last row of the ledger).

### Recorder

### R2-IN-04: The recorder ends green with part of a set when the run is filtered

**File:** `src/harness/replays.record.ts:30-32` and `137-184`
**Severity:** information, to be settled before the recording in 09-25. **Not run.** **Can a player notice it:** no.
**Issue:** the header says now: "So a set is whole and of one state when this ends without an error." Each scenario is a test of its own, and no code looks at the folder as a whole. With a name filter the other scenarios are skipped, Vitest counts a skip as no failure, and the run ends with exit 0 and one file. The same holds for a stray file in the folder that is no part of the set.
**Case:** a scenario fails or times out, somebody repeats just that one with `-t`, it is written, exit 0. Whether the others are of the same state was not compared in that run.
**Why the tests do not see it:** no test runs the recorder. The nine trial runs of 09-24 were all unfiltered. In 09-25 the count of eight files and `replay-targets.test.ts` do catch a missing file, so this is a second net and a wrong sentence, not an open hole.
**Proof, not run:** `REPLAY_SET=v1.1-targets REPLAY_TRIAL_FOLDER=<empty folder outside the repo> npm run record:replays -- -t nudge` should end with exit 0 and leave `nudge.txt` alone in the folder.
**Fix:** a check in `afterAll` at the top level of the file, which also runs when tests are filtered:

```ts
afterAll(() => {
  const files = [...SET.scenarios.map((name) => `${name}.txt`), "approved-table.jsonl"];
  const missing = files.filter((file) => !fs.existsSync(`${FOLDER}/${file}`));
  if (missing.length > 0) throw new Error(`${SET.name} is not whole: ${missing.join(", ")}`);
});
```

Or take the sentence back to what holds: "when an unfiltered run ends without an error". In either case the last run before the commit has to be an unfiltered one.

### R2-IN-05: The recorder accepts a changed source tree, and a second run cannot tell

**File:** `src/harness/replays.record.ts:24-26` and `120-135`
**Severity:** information, to be settled before the recording in 09-25. **Not run.** **Can a player notice it:** no.
**Issue:** "Record a set once, from a clean checkout" is a sentence only; "This file cannot check that" is meant for the approval. `recordedOn()` compares Planck, Vite and the ball. R1-IN-13 also said "No header names the commit"; the ledger does not answer that half.
The new comparison does not help here, because the fresh run plays the same changed tree. It prints "the same as a fresh run" for eight files.
**Case:** in task 3 of 09-25 a look fix may be taken back, and other files are edited just before the recording. A value in `tuning.ts` that was left changed goes into `approved-table.jsonl` and, where a ball meets it, into the rows. The recorder, its second run and `replay-targets.test.ts` all pass on that tree. Once only the recordings are committed, a clean checkout fails, and the set has already been committed as the reference.
**Why the checks do not see it:** task 1 of 09-25 asks for a clean source tree when the session starts. The last command of task 3 (09-25-PLAN.md, line 288) asks `git status` for `src/harness/recordings` only.
**Fix:** without a change of code, right before the recording:

```bash
test -z "$(git status --porcelain -- src package.json package-lock.json)" && REPLAY_SET=v1.1-targets npm run record:replays
```

Better in the recorder, for a run without a trial folder: refuse when that `git status` prints anything outside the set's own folder, and write the commit into the header as `commit=<hash>`. `encodeRecording()` takes any extra key, and `KEPT_META` must leave it out, as it does with `node`.

### Tests and gates

### R2-IN-02: The compile check for the two hooks fails to notice when only one becomes optional

**File:** `src/harness/compose-game.test.ts:239-248`
**Severity:** information. **Not run.** **Can a player notice it:** no.
**Issue:** `forgetful` leaves out both `onHold` and `onRelease`, under one `@ts-expect-error`. One required hook is enough for the error. If `onRelease` is made optional again, `onHold` still gives it and `tsc` passes. A wrapper that forgets `onRelease` alone is the worse one: the session then holds the ball as `"held"` for good, so no nudge moves it, the clock of the save stands still and the ball search never sees it.
**Why the tests do not see it:** this line is the test. Taking out the whole fix is noticed, half of it is not.
**Proof, not run:** write `onRelease?(ballId: BallId): void;` in `reactive-elements.ts` and `this.hooks.onRelease?.(held)` in `table-targets.ts`, then `npx tsc --noEmit`. It should end with exit 0.
**Fix:** two constants, each with one hook missing and its own `@ts-expect-error`.

### R2-IN-03: A trapped ball fails the gates with the bank down, but not the drain bot on the table that ships

**File:** `src/harness/drain-bot-a.gate.test.ts:20-26`, `src/harness/drain-bot-b.gate.test.ts:20-26`, `src/harness/saucer-gate.ts:71-76`, `src/harness/bank-down-bot-a.gate.test.ts:27-28`, `src/harness/bank-down-bot-b.gate.test.ts:27-28`
**Severity:** information. **Not run.** **Can a player notice it:** only if a later change makes such a pocket; then as a ball that stays lying until it is nudged.
**Issue:** `3dc4edf` gave the limit to the four files that R1-IN-14 named. The same 800 seeds with the targets standing (`drain-bot-a` and `-b`) still print `trapped` and pass with any number. The saucer gates judge the shipped table too, but on seeds 1000 to 1799; seeds 5000 to 5399 are judged only with the bank down.
Beside it, `gaveUp` (still in play after 240 s) is judged nowhere, and it is only in the `[drain-bot]` and `[saucer-bot]` lines, which `npm run check` does not show when it passes. A ball that jitters in a pocket at more than 0.03 m/s ends there and not in `trapped`.
**Why the tests do not see it:** they are the tests. The trap sweeps do look for pockets, with idle bats.
**Fix:** `expect(r.trapped, "balls that stayed lying").toEqual([])` in both drain-bot gates, and the header line "This part fails only when the bot did not play" with it. Put `gaveUp` into the activity line of all eight bot gates, and give it a limit once a run has shown the number. Expected 0, not looked up.
**Proof of today's numbers, not run:** `npm run soak -- src/harness/drain-bot-a.gate.test.ts src/harness/drain-bot-b.gate.test.ts`.

### R2-IN-06: Two tests are left out at 0.12 m, where by the author's own list they pass

**File:** `src/render/save-post.test.ts:47-50` and `193-194`, `src/render/lamps.test.ts:1857-1858` and `1915-1918`
**Severity:** information. **Not run.** **Can a player notice it:** no.
**Issue:** both reasons speak of the 0.09 m ball ("0.0012 m at 0.09 m", "A 0.09 m ball takes longer to drain"), and the ledger names both as failures at 0.09 m only. The condition is `=== 0.1`, so they are gone at 0.12 m as well. There they judged something: the bar follows the size of the ball, and so does its glow.
**Why the tests do not see it:** no check runs the unit suite at these sizes, so it costs nothing today.
**Proof, not run:** in a checkout of `8866caf`, `VITE_BALL_RADIUS_M=0.12 npx vitest run src/render/save-post.test.ts src/render/lamps.test.ts`. If the ledger is right, both tests pass.
**Fix:** leave them out below 0.1 m only (`BALL_RADIUS_M < 0.1`), with the same printed lines. Or say in the comment that the other size was dropped on purpose.

## The turns of the plate, order by order

Read in `TableTargets.service()`, `onServe()`, `followLaunch()`, `GameSession.service()`, `endBonus()` and `composeGame()`. In a step the targets run before the session, so a serve comes after the turns of that step.

| Order | What happens | Right |
|---|---|---|
| Serve with a resting plate | `"lost"`, nothing kept; the first crossing sets it anew | yes |
| Spin, drain, tally runs or is skipped, serve | nothing in the tally (`paySpin()` asks `isLive()`), then `"lost"` | yes |
| Spin, tilt, drain, serve | nothing while tilted, then `"lost"`. The hold after a tilt is 120 steps and an empty tally 60, both shorter than the 256 steps of a plate, so R1-WR-01 also covers these two without a key press. The text for the user names only the skipped count | yes |
| Last ball, game over, new game | `onStart()` calls `serveBall()`, so the old turns are `"lost"` | yes |
| Re-serve after a ball save | turns stay `"paid"`: the same ball | yes, but see R2-IN-01, case 2 |
| Launch over the line, into the field | `"kept"`, all paid once the whole ball is left of the chute wall | yes |
| Launch over the line, back into the chute, launched again | `"lost"` and `keptTurns` 0, then `"kept"` anew | yes |
| Launch over the line, tilt, then into the field | settled as `"paid"`, but `paySpin()` pays nothing | yes |
| Shot from the field that falls into the chute | stays `"paid"`, because only `"kept"` turns are settled | yes |
| `launching` left over from the ball before | the served ball lies in the chute and sets it again on the next step | yes |
| Ball given up by the ball search | the turn is forfeited, then as with a tilt | yes |
| Kept turns at a serve | cannot happen with one ball: to drain it has to leave the chute, and that settles them. The reset of `keptTurns` in `onServe()` is therefore not pinned by a test, and need not be | yes |

The three new tests fail without the fix, by reading: the plate still turns in all three, and each compares the log or the score.

## The other shipped changes

| Question | Answer |
|---|---|
| Callers of `BallLedger.clear()` and `BallPaths.forget()` | none left in `src`. `remove()` gives a place back, and the saucer moves the ball before `paths.update()` |
| Wrappers that do not pass on `onHold` and `onRelease` | none around a session: `table-targets.test.ts`, `drop-bank.table.test.ts`, `compose-game.test.ts` (3), `orbit-shots.test.ts`, `game-e2e.test.ts`, `skill-shot-e2e.test.ts` (3) all hand both on. The empty ones stand in rigs without a session |
| `skill-shot.ts`, `spec.ts`, `moving-parts.ts`, `hud.ts`, `main.ts` | comments only. The order named in `main.ts` is that of `composeGame()` |

## Moved tests, old against new

Compared line by line with `git show 8c70267:<file>`.

| Old file | New files | Result |
|---|---|---|
| `saucer-a`, `saucer-b` | `saucer-gate.ts`, four gate files | same seeds (1000 and 1000 + balls), tables, labels, counts and limits. Two assertions more |
| `bank-down-a`, `bank-down-b` | `bank-down-bot-a`, `-b`, `bank-down-post-a`, `-b` | same seeds (1000, 5000), limits (0.67, 6) and labels. One assertion more in each bot file |
| `table-soak`, `reactive-table-soak` | one body each in `*-gate.ts`, two gate files each | same assertions, soft ones too, same required activity, 900 s |
| `root-shot` | `root-shot`, `root-shot-controls`, `root-shot-down`, constants in `root-shot.ts` | both failing controls moved whole, with their activity lines. The printed line of the table no longer has the ceiling; the line of the goal still has it |
| `pads`, trap sweep | same file, seed 4 for 1 | `trap-sweep.test.ts` plays seeds 1 to 3 over that region, so these balls are new |

**A missing part is noticed.** Each of the 18 gate files prints a label of its own or a name that no other gate file prints, and `check.mjs` asks for all of them, for the four parts of `root-shot` in the unit suite and at every size, and for `root-shot/down` in the unit suite. A gate file called with the wrong part leaves a label out. A skipped test fails the check through `vitestProblems()`. `line.split(" ")[1]` is the full label, because `reportActivity()` allows no space in it.

## The recorder, what holds

| Question | Answer |
|---|---|
| Can it write over a file | no: `wx`, and an existing file is only read |
| Can a cut, damaged or older file be kept | no: number of rows, each cell and the header are compared with a fresh run, the table as text. Only `node` may differ |
| Can it write to a closed set | no: `openRecordingSet()` throws when the file is loaded |
| Can a trial write into the repo | not by a relative path, an empty value, another case of letters, a link or a folder below one: both sides are real paths. The check is repeated after `mkdir`, before the write |
| Can another ball or other packages be recorded | no: `recordedOn()` runs in each scenario and now for the table too |

## Other new tests and numbers

| Question | Answer |
|---|---|
| `scripted-game.ts`: a ball in the cup is no mismatch | right: `"held"` is a role of the ledger, and an untracked ball is still `null` |
| Aim point in the activity line | the value that launches use (`thin`), left out for the two drives that do not aim at a wall. No random draw was added, so the launches are the same |
| `root-shot-down.test.ts` | does what its name says, with the liveness floor and the same cap |
| 6 failures at 0.09 m and 10 at 0.12 m in the note of the size checks | agree with the table in the ledger. The failures themselves were not run |
| `orbit-shots.test.ts` | room of 4 and 3 follows from 19 and 12 against 15 and 9 |

## Not reached

- No test, gate, control or recorder run. The author's numbers (134 s, 17 contacts, 565 and 563 catches, seed 287 the same with and without the fix, the nine trial runs) are taken as they stand.
- The ledger's reasons for the 16 failures at other ball sizes were not checked one by one.
- The shortest real way from a spin through drain and serve to the next pass was estimated and not measured (R2-IN-01).

---

_Reviewer: Claude, by the rules of gsd-code-reviewer. Depth: deep, by reading only._
