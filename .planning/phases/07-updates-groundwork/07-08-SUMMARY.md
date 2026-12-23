---
phase: 07-updates-groundwork
plan: 08
subsystem: testing
tags: [ball-size, headless, check, flip-04, soak, checkpoint]

requires:
  - phase: 07-01
    provides: npm run check and the nine v1.0 recordings
  - phase: 07-06
    provides: "[activity] lines, and the finding that the FLIP-04 gate never flung a ball at a bat"
  - phase: 07-07
    provides: VITE_BALL_RADIUS_M, the build setting for the ball size
provides:
  - src/sandbox/ball-size.test.ts, one headless ball served, plunged and drained at the configured size
  - npm run check -- --sizes, that test at 0.12, 0.10 and 0.09 m, side by side
  - A FLIP-04 gate whose 210 drops all hit a bat first, and which fails when they do not
  - The user's approval of the four builds
affects: [07 phase review, phase 8 ball rescale]

actuals:
  tokens: 5339
  tasks: 2
  commits: 2
plan_head_before: b9deadd33c79ab6e3981b9d733e3edc132dab201
plan_head_after: 53733f98039598639edbcebb9c9a8fedcc730333

tech-stack:
  added: []
  patterns:
    - "A check that asks for a ball size also reads the size back from the [activity] line"
    - "A gate that aims at something counts the cases that hit it first, and requires all of them"

key-files:
  created:
    - src/sandbox/ball-size.test.ts
  modified:
    - scripts/check.mjs
    - src/harness/flipper-tunnel.gate.test.ts

key-decisions:
  - "The FLIP-04 gate runs in the proof box without its thin wall and fails unless every case touches a bat first (user decision, 07-08)"
  - "npm run check -- --sizes plays one headless ball at 0.12, 0.10 and 0.09 m and fails when a run used another size than the one asked for"

patterns-established:
  - "Aim is an assertion: count first contacts, not only contacts"

# Copied from the plan's requirements field.
requirements-completed: [MAINT-01, MAINT-02]

coverage:
  - id: D1
    description: "At 0.12, 0.10 and 0.09 m a headless ball rests on the plunger, leaves the chute at full speed and drains"
    requirement: "MAINT-02"
    verification:
      - kind: integration
        ref: "npm run check -- --build --sizes (size-0.12, size-0.10, size-0.09)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A size check fails when it ran with another ball size than the one asked for"
    requirement: "MAINT-01"
    verification:
      - kind: other
        ref: "check.mjs not passing the size, in a copy: all three size checks fail and say they ran at 0.2 m"
        status: pass
    human_judgment: false
  - id: D3
    description: "The user played a browser build with no setting, and at 0.12, 0.10 and 0.09 m"
    requirement: "MAINT-02"
    verification:
      - kind: manual_procedural
        ref: "Task 2 checkpoint, answered 'approved'"
        status: pass
    human_judgment: true
    rationale: "Drawing, sound and keys together are only proven by playing. The user approved all four builds."
  - id: D4
    description: "The FLIP-04 gate flings the ball straight at a bat in all 210 cases, and fails when it does not"
    requirement: "MAINT-01"
    verification:
      - kind: integration
        ref: "src/harness/flipper-tunnel.gate.test.ts (batFirst=210)"
        status: pass
      - kind: other
        ref: "Two mutations in copies: wall 3 back, and CCD with sub-stepping off. Both exit 1"
        status: pass
    human_judgment: false
  - id: D5
    description: "Play at 0.2 m is unchanged on the last code commit of the phase"
    requirement: "MAINT-01"
    verification:
      - kind: integration
        ref: "src/harness/replay-v1.test.ts, inside npm run check -- --build --sizes"
        status: pass
    human_judgment: false

duration: 7min
completed: 2026-12-23
status: complete
---

# Phase 7 Plan 08: Ball Size Check and FLIP-04 Gate Summary

**One headless ball serves, launches and drains at 0.12, 0.10 and 0.09 m in `npm run check -- --sizes`, the user approved all four browser builds, and the FLIP-04 gate now really flings its ball at a bat in all 210 cases**

The gate still has one limit, found while fixing it: the first, fastest hit almost always meets a bat that is held still (see Issues Encountered).

## Performance

- **Duration:** 7 min of measured work: 3 min to the Task 1 commit, 4 min from the first gate edit to its commit. The checkpoint and the reading before each part are not included.
- **Started:** 2026-12-23T01:38:51Z
- **Last code commit:** 2026-12-23T08:57:35Z
- **Tasks:** 2 of 2
- **Files:** 3 changed (1 created, 2 modified)
- **Size:** about 5,339 tokens of diff (chars/4). The estimate was 45,000.

## Task Commits

1. **Task 1: Headless size check at 0.12, 0.10 and 0.09 m** - `53d6685` (test)
2. **Task 2: Play one browser game at each size** - no code; the answers are below
3. **FLIP-04 gate change, approved at the checkpoint** - `53733f9` (test)

## The User's Answer

The whole reply was: "approved, build the gate without the wall".

| Build | Answer |
|---|---|
| No setting (0.2 m) | approved |
| 0.12 m | approved |
| 0.10 m | approved |
| 0.09 m | approved |

There were no further remarks, so nothing about feel goes to Phase 8 from here. The second half of the reply approves the gate change.

## Check Results

`npm run check -- --build --sizes` on the code of `53733f9`: exit 0, nothing skipped. It also exited 0 twice at `53d6685`.

| Check | Result |
|---|---|
| typecheck | exit 0, 15.5 s |
| lint | exit 0, 21.8 s |
| format | exit 0, 15.7 s |
| soak | exit 0, 18.6 s |
| build | exit 0, 2.2 s |
| dev-server | exit 0, 8.4 s |
| size-0.12 | exit 0, 6.0 s |
| size-0.10 | exit 0, 5.7 s |
| size-0.09 | exit 0, 5.6 s |
| test | exit 0, 31.6 s |

`npm audit --audit-level=high` finds 0 vulnerabilities. The nine v1.0 recordings are tracked and were never modified, deleted or renamed.

```
[activity] ball-size ball=0.12: restSteps=120 exitStep=85 drainStep=1063 contacts=68 flips=22
[activity] ball-size ball=0.1: restSteps=120 exitStep=86 drainStep=380 contacts=23 flips=8
[activity] ball-size ball=0.09: restSteps=120 exitStep=86 drainStep=333 contacts=39 flips=6
[activity] ball-size ball=0.2: restSteps=120 exitStep=83 drainStep=1410 contacts=245 flips=30
```

The last line comes from the ordinary suite.

### Task 1 mutations

Each ran in a copy outside the repo.

| Mutation | Result |
|---|---|
| Plunge held for 1 step, at 0.2 m | exit 1, part 2 fails: launched at 3.24 m/s, full speed is 11.94 m/s |
| Bats left idle, at 0.10 m | exit 1, part 3 fails: the ball does not drain within 7200 steps |
| `check.mjs` does not pass the size | all three size checks fail |

```
size-0.12 exit 0 2.2s FAILED: asked for 0.12 m, ran at 0.2 m
size-0.10 exit 0 2.1s FAILED: asked for 0.10 m, ran at 0.2 m
size-0.09 exit 0 2.2s FAILED: asked for 0.09 m, ran at 0.2 m
```

## The FLIP-04 Gate

The proof box's thin wall (id 3) covers most of the bat and stopped every drop. The gate now runs in the same box without that wall, with the same 0.2 m ball, seed, cases, duration and speed. It counts the cases whose first contact is a bat and requires all of them.

| | With the wall (07-06) | Without it |
|---|---|---|
| Cases whose first contact is a bat | 0 of 210 | 210 of 210 |
| Cases touching a bat at all | 32 | 210 |
| Bat contacts | 4,658 | 19,071 |
| Fastest arrival at a bat | 12.8 m/s | 104.7 m/s |
| Balls through a bat | 0 | 0 |

```
[activity] flipper-tunnel ball=0.2: flips=10790 flipper=19071 wall=77092 batFirst=210
```

| Proof | Result |
|---|---|
| Wall 3 put back | exit 1: `cases whose first contact is a bat: expected +0 to be 210` |
| CCD and sub-stepping both off, wall left out | exit 1, 205 of 210 cases go through a bat |
| `npm run soak` at 0.12, 0.10 and 0.09 m | 4 of 4 gates pass at each size |
| Counts at those sizes | `flipper-tunnel` and `soak` print exactly their 0.2 m counts. The two table gates differ, because they use the table's ball. |
| Three more seeds (0xb0a7, 1, 2), measured before the change | 210 of 210 hit a bat first, 0 failures |

In the second mutation the assertion that stops the test is the 600 s floor (18.4 s simulated), because a failing case ends early. The 205 bat escapes are printed above it.

## Files Created/Modified

- `src/sandbox/ball-size.test.ts` - serve, plunge and drain at the configured size; about 0.3 s, with its own 30 s limit
- `scripts/check.mjs` - `--sizes`, and the test check now requires a `ball-size` line
- `src/harness/flipper-tunnel.gate.test.ts` - the open box, the first-contact count, a corrected header

## Decisions Made

- `contacts` counts only contacts after the release and leaves out the drain sensor. `flips` counts coils that fired.
- A size check also fails when its activity line names no size.
- The gate's header states what the first hit does not cover, because the old text claimed a bat in full sweep.

## Deviations from Plan

**1. The four dev servers became four production builds.** Vite 8.4.5 refuses a second dev server for the same project. Each size was built to its own folder outside the repo, the size was confirmed in each bundle, and the builds were served on ports 5180 to 5183. All pages and scripts answered 200. The servers were stopped after the answer and the ports are free.

**2. The FLIP-04 gate change was not in the plan.** It was open in `deferred-items.md`, and the user approved it at the checkpoint. It is a separate, test-only commit.

**3. The mutations ran in copies**, not in the working tree.

**Total deviations:** 1 change of method forced by Vite, 1 user-approved addition, 1 change of method for the mutations. **Impact:** no game code changed in this plan.

## Issues Encountered

**The gate's fastest hit almost always meets a bat that is held still.** The ball reaches the bat on the second step, but the seeded delay before the bat starts is up to 59 steps. Measured at the gate's own seed:

| Hits | Count |
|---|---|
| First hits, all at 104.7 m/s, on a bat turning under 2 rad/s | 205 of 210 |
| First hits on a bat in full sweep | 5 of 210 |
| All hits on a bat turning faster than 15 rad/s | 2,602, in 204 cases |
| Of those, with the ball faster than 20 m/s | 508 |
| Of those, with the ball faster than 40 m/s | 16 |

So the gate proves well that a fling does not go through a held bat, and that slower rebounds do not go through a sweeping one. It proves little about a 105 m/s fling into a bat in full sweep. Fixing that means changing the launch or the delay in `soak.ts`, which was not approved. It is open in `deferred-items.md`.

**The `.env.local` acceptance check of 07-07 is still not run.** The guard for secret files blocks it. The steps to run it by hand are in 07-07-SUMMARY.md.

## For the Phase Review

Each needs a row with an owner:

1. `flipper-tunnel.gate.test.ts` and `soak.ts`: the first hit meets a held bat in 205 of 210 cases (above).
2. `flipper-tunnel.test.ts`: the short green test and the CCD-on arm of the isolation test still run in the box with wall 3, with 181 and 21 bat contacts.
3. `soak.ts`: the comment on `flipperNegativeControl` says the CCD-on gate never uses it. It does.
4. The 07-07 `.env.local` check.
5. The four resting spots below, for Phase 8.

## For Phase 8

- **Resting spots with idle bats**, on the old layout:

  | Ball | Where it stops |
  |---|---|
  | 0.10 m | beside the left hinge, (0.695, 5.317) |
  | 0.12 m | beside the right hinge, near (2.20, 5.30) |
  | 0.10 m | beside the right hinge, near (2.20, 5.32) |
  | 0.09 m | beside the right hinge, near (2.21, 5.33) |

  They come from the plan's scratch runs. This plan only confirmed again that the 0.10 m ball never drains with idle bats.
- **Removing the hidden world step in `addBall`** will change the FLIP-04 gate: that step moves the bat before the first hit, so expect new counts there.
- **Physics cost on the real table**, 20,000 timed steps per size: median 0.022 to 0.026 ms, worst 1.13 ms, of 8.3 ms per step. At most 2 sub-steps at 0.2 m and 3 at the small sizes.
- **Browser frames** in about 8 s of scripted play per build: median 16.6 to 16.7 ms, 99th percentile 18.0 to 18.5 ms, worst 22.3 ms, no console messages. No scripted run reached game over.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All eight plans have run. The phase is not closed: the review, `07-REVIEW-DISPOSITION.md` and the verification come next.
- There are 15 code commits since `3602164`. 07-01 has four instead of three (`29ad21e`, the 60 s limits the user approved), and the gate change is one more than the plan lists.
- Nothing was pushed.

---
*Phase: 07-updates-groundwork*
*Completed: 2026-12-23*

## Self-Check: PASSED

All 3 files exist, and both commits are ancestors of HEAD.
