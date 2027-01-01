import { describe, it, expect } from "vitest";

import { BONUS_MAX_ROWS, bonusDurationSteps, BonusCounters, BonusTally } from "../game/bonus";
import type { GameState } from "../game/game-session";
import { MISSIONS, NO_MISSION, type SaucerUse } from "../game/missions";
import type { MultiballPhase } from "../game/multiball";
import { MAX_RANK } from "../game/ranks";
import {
  BANK_CLEAR_POINTS,
  MISSION_LAST_SECONDS,
  MISSION_POINTS,
  MISSION_STEP_POINTS,
  ORBIT_POINTS,
  SWEEP_TWO_POINTS,
  WARNING_FLASH_STEPS,
} from "../game/tuning";
import {
  composeGame,
  NO_FLIPPER_EDGES,
  NO_GAME_EDGES,
  NO_PLUNGER_EDGES,
  type ComposedGame,
} from "../harness/compose-game";
import { playMissionGame } from "../harness/mission-players";
import { madeUpHit, TableWithHits } from "../harness/table-with-hits";
import { promoteToTop } from "../harness/top-rank";
import type { GameEdges } from "../input/game-input";
import type { PlungerEdges } from "../input/plunger-input";
import { FIXED_DT } from "../physics/constants";
import type { BallId, Vec2 } from "../physics/types";
import { PLUNGER_REST, RESERVED_SPACE, SAUCER_RADIUS_M } from "../table/spec";
import {
  ballText,
  bestRankText,
  bestText,
  BonusView,
  COUNT_UP_SNAP,
  COUNT_UP_TAU_S,
  DiagView,
  diagText,
  formatScore,
  HINT_READY_ATTR,
  HudView,
  LOCK_STATUS_STEPS,
  MISSION_NAMES,
  missionCountText,
  missionText,
  missionTimeText,
  MuteView,
  muteAnnouncement,
  muteText,
  NEW_BEST_STATUS_STEPS,
  RANK_NAMES,
  rankText,
  STATUS_TRANSIENT_STEPS,
  statusText,
  type AttrSink,
  type BonusSource,
  type DiagData,
  type HudFirstLight,
  type HudMissions,
  type HudMultiball,
  type HudSource,
  type HudTargets,
  type TextSink,
} from "./hud";

/**
 * HUD contract. Score (plan 04-01 Task 3, GAME-01): boundary formatting and
 * write-on-change. Ball and status (plan 04-07 Task 2, GAME-02/03): every
 * mapping, and the per-line write-on-change rule against fake sinks that count
 * writes.
 */

/** Fake text node whose setter counts every write. */
class CountingSink implements TextSink {
  writes = 0;
  private text: string | null = null;
  get textContent(): string | null {
    return this.text;
  }
  set textContent(value: string | null) {
    this.writes++;
    this.text = value;
  }
}

/** A settable session source. */
class FakeSource implements HudSource {
  score = 0;
  ball = 0;
  state: GameState = "game-over";
  played = false;
  warning = false;
  step = 0;
  skillCount = 0;
  skillValue = 0;
  skillStep = -1;
  bonusTotal = 0;
  bonusForfeit = false;
  saveCount = 0;
  saveStep = -1;
  best = 0;
  newBest = false;
  gameOverStep = -1;
  onPlunger = false;
  getScore(): number {
    return this.score;
  }
  getBall(): number {
    return this.ball;
  }
  getState(): GameState {
    return this.state;
  }
  hasPlayed(): boolean {
    return this.played;
  }
  isWarning(): boolean {
    return this.warning;
  }
  getStep(): number {
    return this.step;
  }
  getSkillShotCount(): number {
    return this.skillCount;
  }
  getLastSkillValue(): number {
    return this.skillValue;
  }
  getLastSkillStep(): number {
    return this.skillStep;
  }
  getBonusTotal(): number {
    return this.bonusTotal;
  }
  isBonusForfeit(): boolean {
    return this.bonusForfeit;
  }
  getSaveCount(): number {
    return this.saveCount;
  }
  getLastSaveStep(): number {
    return this.saveStep;
  }
  getBest(): number {
    return this.best;
  }
  isNewBest(): boolean {
    return this.newBest;
  }
  getGameOverStep(): number {
    return this.gameOverStep;
  }
  isBallOnPlunger(): boolean {
    return this.onPlunger;
  }
}

/** Settable awards of the new targets: ages in step ends, -1 for none. */
class FakeTargets implements HudTargets {
  orbitAge = -1;
  clearAge = -1;
  sweepAge = -1;
  sweepValue = 0;
  getOrbitAge(): number {
    return this.orbitAge;
  }
  getClearAge(): number {
    return this.clearAge;
  }
  getSweepAge(): number {
    return this.sweepAge;
  }
  getLastSweepValue(): number {
    return this.sweepValue;
  }
}

/** Settable missions: a game as Stowaway without a mission. */
class FakeMissions implements HudMissions {
  mission = NO_MISSION;
  progress = 0;
  seconds = 0;
  rank = 1;
  bestRank = 0;
  startAge = -1;
  completionAge = -1;
  timeOutAge = -1;
  award = 0;
  promoted = false;
  getMission(): number {
    return this.mission;
  }
  getProgress(): number {
    return this.progress;
  }
  getSecondsLeft(): number {
    return this.seconds;
  }
  getRank(): number {
    return this.rank;
  }
  getBestRank(): number {
    return this.bestRank;
  }
  getStartAge(): number {
    return this.startAge;
  }
  getCompletionAge(): number {
    return this.completionAge;
  }
  getTimeOutAge(): number {
    return this.timeOutAge;
  }
  getLastAward(): number {
    return this.award;
  }
  wasPromoted(): boolean {
    return this.promoted;
  }
}

/** A settable First Light: not lit, and none before. */
class FakeFirstLight implements HudFirstLight {
  lit = false;
  on = false;
  /** Whether its clock counts. It stands before the start and while no ball is in play. */
  counts = false;
  seconds = 0;
  jackpots = 0;
  startAge = -1;
  endAge = -1;
  total = 0;
  raised = false;
  isLit(): boolean {
    return this.lit;
  }
  isOn(): boolean {
    return this.on;
  }
  isClockRunning(): boolean {
    return this.counts;
  }
  getSecondsLeft(): number {
    return this.seconds;
  }
  getJackpots(): number {
    return this.jackpots;
  }
  getStartAge(): number {
    return this.startAge;
  }
  getEndAge(): number {
    return this.endAge;
  }
  getTotal(): number {
    return this.total;
  }
  didRaise(): boolean {
    return this.raised;
  }
}

/** A settable lock and multiball: nothing lit, locked or running. */
class FakeMultiball implements HudMultiball {
  phase: MultiballPhase = "none";
  lockLit = false;
  firstLock = true;
  lockAge = -1;
  startAge = -1;
  endAge = -1;
  lastChance = false;
  jackpotLit = false;
  jackpotValue = 40_000;
  relitAge = -1;
  lastJackpot = 0;
  jackpotAge = -1;
  promoted = false;
  saucerUse: SaucerUse = "mission";
  readonly firstLight = new FakeFirstLight();
  getSaucerUse(): SaucerUse {
    return this.saucerUse;
  }
  getPhase(): MultiballPhase {
    return this.phase;
  }
  isLockLit(): boolean {
    return this.lockLit;
  }
  isFirstLock(): boolean {
    return this.firstLock;
  }
  getLockAge(): number {
    return this.lockAge;
  }
  getStartAge(): number {
    return this.startAge;
  }
  getEndAge(): number {
    return this.endAge;
  }
  isLastChance(): boolean {
    return this.lastChance;
  }
  isJackpotLit(): boolean {
    return this.jackpotLit;
  }
  getJackpotValue(): number {
    return this.jackpotValue;
  }
  getRelitAge(): number {
    return this.relitAge;
  }
  getLastJackpot(): number {
    return this.lastJackpot;
  }
  getJackpotAge(): number {
    return this.jackpotAge;
  }
  didJackpotPromote(): boolean {
    return this.promoted;
  }
}

/** A view over three counting sinks. */
function makeView(): {
  view: HudView;
  score: CountingSink;
  ball: CountingSink;
  status: CountingSink;
} {
  const score = new CountingSink();
  const ball = new CountingSink();
  const status = new CountingSink();
  return { view: new HudView(score, ball, status), score, ball, status };
}

describe("formatScore (GAME-01 boundary)", () => {
  it.each([
    [0, "0"],
    [999, "999"],
    [1000, "1,000"],
    [1234567, "1,234,567"],
    [Number.MAX_SAFE_INTEGER, "9,007,199,254,740,991"],
  ])("formats %d as %s", (score, text) => {
    expect(formatScore(score)).toBe(text);
  });
});

describe("HudView write-on-change", () => {
  it("the first update writes once, even for score 0", () => {
    const { view, score: sink } = makeView();
    view.update(new FakeSource());
    expect(sink.writes).toBe(1);
    expect(sink.textContent).toBe("0");
  });

  it("100 further updates at an unchanged score write nothing", () => {
    const { view, score: sink } = makeView();
    const src = new FakeSource();
    view.update(src);
    for (let i = 0; i < 100; i++) view.update(src);
    expect(sink.writes).toBe(1);
  });

  it("a changed score writes exactly once", () => {
    const { view, score: sink } = makeView();
    const src = new FakeSource();
    view.update(src);
    src.score = 1000;
    view.update(src);
    view.update(src);
    expect(sink.writes).toBe(2);
    expect(sink.textContent).toBe("1,000");
  });
});

describe("statusText (GAME-02/03, 06-UI-SPEC status line)", () => {
  it.each([
    ["tilt", 0, "TILT"],
    ["skillShot", 5000, "SKILL SHOT 5,000"],
    ["skillShot", 25000, "SKILL SHOT 25,000"],
    ["attract", 0, "PRESS ENTER TO START"],
    ["gameOver", 0, "GAME OVER · PRESS ENTER"],
    ["warning", 0, "WARNING"],
    // The texts of the lock and of Double Dawn (11-UI-SPEC, "Copywriting Contract").
    ["ballLocked", 0, "BALL LOCKED · LAUNCH"],
    ["lock", 1, "LOCK LIT AT THE SAUCER"],
    ["lock", 2, "LOCK: 1 MORE TARGET"],
    ["lock", 3, "LOCK NEEDS 1 MORE BANK"],
    ["doubleDawn", 0, "DOUBLE DAWN MULTIBALL"],
    ["jackpot", 40_000, "JACKPOT 40,000"],
    ["jackpot", 1_000_000, "JACKPOT 1,000,000"],
    ["jackpotLit", 60_000, "JACKPOT LIT 60,000"],
    ["jackpotLit", 1_000_000, "JACKPOT LIT 1,000,000"],
    ["shootOrbit", 0, "SHOOT AN ORBIT"],
    ["lastChance", 0, "JACKPOT · LAST CHANCE"],
    ["oneBall", 0, "BACK TO ONE BALL"],
    // The texts of First Light (12-UI-SPEC, "Copywriting Contract").
    ["firstLightLit", 1, "FIRST LIGHT AT SAUCER"],
    ["firstLightLit", 2, "FIRST LIGHT WAITS"],
    ["firstLightLaunch", 0, "FIRST LIGHT · LAUNCH"],
    ["firstLightStart", 0, "ALL JACKPOTS LIT"],
    ["firstLightEnd", 975_000, "FIRST LIGHT 975,000"],
    ["firstLightEnd", 14_100_000, "FIRST LIGHT 14,100,000"],
    ["firstLightEnd", 0, "FIRST LIGHT OVER"],
    ["missionsDouble", 0, "MISSIONS PAY DOUBLE"],
    ["firstLightLit", 0, ""],
    // A number that is no state of the lock never becomes an "undefined" on the page.
    ["lock", 0, ""],
    ["lock", 4, ""],
    // HudView marks the bar hint ready (data-ready) only when the status code
    // is none, and the hint shares the status cell, so none must stay the
    // empty string (06.4.1.1 D-03).
    ["none", 0, ""],
  ] as const)("(%s, %d) reads %j", (code, value, text) => {
    expect(statusText(code, value)).toBe(text);
  });

  it("the longest new text, SKILL SHOT 25,000, is 17 characters, under the 23-character prompt (UI E3)", () => {
    expect(statusText("skillShot", 25000)).toHaveLength(17);
    expect(statusText("gameOver", 0)).toHaveLength(23);
  });
});

describe("HudView status priority resolution (06-UI-SPEC rows 1, 5, 6, 7, 8)", () => {
  /** A view mid-game on ball 1 with a 5,000 skill shot awarded at step 1000, now at step 1000. */
  function awarded() {
    const v = makeView();
    const src = new FakeSource();
    src.state = "playing";
    src.ball = 1;
    src.played = true;
    src.step = 1000;
    src.skillCount = 1;
    src.skillValue = 5000;
    src.skillStep = 1000;
    v.view.update(src);
    return { ...v, src };
  }

  it("shows SKILL SHOT <value> right after an award", () => {
    const { status } = awarded();
    expect(status.textContent).toBe("SKILL SHOT 5,000");
  });

  it("still shows it on the last step of the window (step = award + 179)", () => {
    const { view, src, status } = awarded();
    src.step = 1000 + STATUS_TRANSIENT_STEPS - 1;
    view.update(src);
    expect(status.textContent).toBe("SKILL SHOT 5,000");
  });

  it("falls back to the next row at step = award + 180", () => {
    const { view, src, status } = awarded();
    src.step = 1000 + STATUS_TRANSIENT_STEPS;
    view.update(src);
    expect(status.textContent).toBe("");
  });

  it("the window is 180 fixed steps (1.5 s at 120 Hz)", () => {
    expect(STATUS_TRANSIENT_STEPS).toBe(180);
  });

  it("no skill shot yet (count 0) shows nothing even with the step inside a stale window", () => {
    const { view, src, status } = awarded();
    src.skillCount = 0;
    view.update(src);
    expect(status.textContent).toBe("");
  });

  it("tilted shows TILT even inside the skill window", () => {
    const { view, src, status } = awarded();
    src.state = "tilted";
    view.update(src);
    expect(status.textContent).toBe("TILT");
  });

  it("game over inside the skill window shows the GAME OVER prompt, not SKILL SHOT (06-REVIEW IN-01)", () => {
    const { view, src, status } = awarded();
    src.state = "game-over";
    src.step = 1020;
    view.update(src);
    expect(status.textContent).toBe(statusText("gameOver", 0));
  });

  it("a skill step cleared to -1 (the ball was lost) shows nothing on the next ball", () => {
    const { view, src, status } = awarded();
    src.skillStep = -1;
    src.step = 50; // 50 < -1 + STATUS_TRANSIENT_STEPS: only `skillStep >= 0` hides SKILL SHOT
    view.update(src);
    expect(status.textContent).toBe("");
  });

  it("WARNING outranks SKILL SHOT, which shows again for what is left of its window (11 D-38)", () => {
    const { view, src, status } = awarded();
    src.warning = true;
    view.update(src);
    expect(status.textContent).toBe("WARNING");
    src.step = 1000 + STATUS_TRANSIENT_STEPS - 1;
    src.warning = false;
    view.update(src);
    expect(status.textContent).toBe("SKILL SHOT 5,000");
    src.step++;
    view.update(src);
    expect(status.textContent).toBe("");
  });

  it("game-over shows the attract prompt before any game and the game-over prompt after one", () => {
    const { view, status } = makeView();
    const src = new FakeSource();
    view.update(src);
    expect(status.textContent).toBe("PRESS ENTER TO START");
    src.played = true;
    view.update(src);
    expect(status.textContent).toBe("GAME OVER · PRESS ENTER");
  });

  it("50 updates with an unchanged source write the status sink once", () => {
    const { view, src, status } = awarded();
    for (let i = 0; i < 50; i++) view.update(src);
    expect(status.writes).toBe(1);
  });

  it("a step change inside the skill window writes nothing", () => {
    const { view, src, status } = awarded();
    for (let s = 1001; s < 1000 + STATUS_TRANSIENT_STEPS; s++) {
      src.step = s;
      view.update(src);
    }
    expect(status.writes).toBe(1);
  });

  it("the window expiring writes exactly once", () => {
    const { view, src, status } = awarded();
    src.step = 1000 + STATUS_TRANSIENT_STEPS;
    view.update(src);
    src.step++;
    view.update(src);
    expect(status.writes).toBe(2);
  });

  it("a second award with a new value inside the window rewrites once with the new value", () => {
    const { view, src, status } = awarded();
    src.step = 1100;
    src.skillCount = 2;
    src.skillValue = 25000;
    src.skillStep = 1100;
    view.update(src);
    view.update(src);
    expect(status.writes).toBe(2);
    expect(status.textContent).toBe("SKILL SHOT 25,000");
  });
});

describe("ballText (GAME-02)", () => {
  it.each([
    [1, "BALL 1 / 3"],
    [2, "BALL 2 / 3"],
    [3, "BALL 3 / 3"],
  ])("playing on ball %d reads %s", (ball, text) => {
    expect(ballText("playing", ball)).toBe(text);
  });
  it("tilted on ball 2 reads BALL 2 / 3", () => {
    expect(ballText("tilted", 2)).toBe("BALL 2 / 3");
  });
  it.each([0, 1, 2, 3])("game-over at ball %d is empty", (ball) => {
    expect(ballText("game-over", ball)).toBe("");
  });
});

describe("HudView per-line write-on-change (R5, T-04-19)", () => {
  /** A view whose source is mid-game on ball 1, after its first update. */
  function playing() {
    const v = makeView();
    const src = new FakeSource();
    src.state = "playing";
    src.ball = 1;
    src.played = true;
    src.score = 500;
    v.view.update(src);
    return { ...v, src };
  }

  it("the first update writes each of the three sinks exactly once", () => {
    const { score, ball, status } = playing();
    expect(score.writes).toBe(1);
    expect(ball.writes).toBe(1);
    expect(status.writes).toBe(1);
    expect(score.textContent).toBe("500");
    expect(ball.textContent).toBe("BALL 1 / 3");
    expect(status.textContent).toBe("");
  });

  it("the first update writes all three even at the default inputs (attract)", () => {
    const { view, score, ball, status } = makeView();
    view.update(new FakeSource());
    expect([score.writes, ball.writes, status.writes]).toEqual([1, 1, 1]);
    expect(status.textContent).toBe("PRESS ENTER TO START");
  });

  it("100 further unchanged updates write nothing to any sink", () => {
    const { view, src, score, ball, status } = playing();
    for (let i = 0; i < 100; i++) view.update(src);
    expect([score.writes, ball.writes, status.writes]).toEqual([1, 1, 1]);
  });

  it("changing only the ball rewrites only the ball sink", () => {
    const { view, src, score, ball, status } = playing();
    src.ball = 2;
    view.update(src);
    view.update(src);
    expect([score.writes, ball.writes, status.writes]).toEqual([1, 2, 1]);
    expect(ball.textContent).toBe("BALL 2 / 3");
  });

  it("changing only the warning flag rewrites only the status sink", () => {
    const { view, src, score, ball, status } = playing();
    src.warning = true;
    view.update(src);
    view.update(src);
    expect([score.writes, ball.writes, status.writes]).toEqual([1, 1, 2]);
    expect(status.textContent).toBe("WARNING");
  });

  it("changing only the score rewrites only the score sink", () => {
    const { view, src, score, ball, status } = playing();
    src.score = 1500;
    view.update(src);
    view.update(src);
    expect([score.writes, ball.writes, status.writes]).toEqual([2, 1, 1]);
    expect(score.textContent).toBe("1,500");
  });
});

describe("diagText (G-04-6)", () => {
  it("rounds FPS and PHYS to integers and KE to three decimals", () => {
    expect(diagText({ fps: 59.6, physicsHz: 119.7, kineticEnergy: 0.01234 })).toBe(
      "FPS 60 | PHYS 120 Hz | KE 0.012 J",
    );
  });
  it("formats all-zero inputs", () => {
    expect(diagText({ fps: 0, physicsHz: 0, kineticEnergy: 0 })).toBe(
      "FPS 0 | PHYS 0 Hz | KE 0.000 J",
    );
  });
});

describe("DiagView write-on-change (G-04-6, T-04-25)", () => {
  /** A view over one counting sink, after its first update. */
  function started() {
    const sink = new CountingSink();
    const view = new DiagView(sink);
    const d: DiagData = { fps: 60, physicsHz: 120, kineticEnergy: 0.5 };
    view.update(d);
    return { sink, view, d };
  }

  it("the first update writes exactly once", () => {
    const { sink } = started();
    expect(sink.writes).toBe(1);
    expect(sink.textContent).toBe("FPS 60 | PHYS 120 Hz | KE 0.500 J");
  });

  it("further updates with the same three numbers write nothing", () => {
    const { sink, view, d } = started();
    for (let i = 0; i < 100; i++) view.update(d);
    expect(sink.writes).toBe(1);
  });

  it.each([
    ["fps", { fps: 58 }, "FPS 58 | PHYS 120 Hz | KE 0.500 J"],
    ["physicsHz", { physicsHz: 119 }, "FPS 60 | PHYS 119 Hz | KE 0.500 J"],
    ["kineticEnergy", { kineticEnergy: 1.25 }, "FPS 60 | PHYS 120 Hz | KE 1.250 J"],
  ] as const)("changing only %s writes exactly once more", (_name, change, text) => {
    const { sink, view, d } = started();
    Object.assign(d, change);
    view.update(d);
    view.update(d);
    expect(sink.writes).toBe(2);
    expect(sink.textContent).toBe(text);
  });
});

describe("MuteView write-on-change (05-REVIEW IN-03)", () => {
  it("shows MUTED only while muted", () => {
    expect(muteText(true)).toBe("MUTED");
    expect(muteText(false)).toBe("");
  });

  it("writes on the first update and on each change, never on a steady frame", () => {
    const sink = new CountingSink();
    const view = new MuteView(sink);
    view.update(false);
    expect(sink.writes).toBe(1);
    expect(sink.textContent).toBe("");
    view.update(false);
    expect(sink.writes).toBe(1);
    view.update(true);
    expect(sink.writes).toBe(2);
    expect(sink.textContent).toBe("MUTED");
    view.update(true);
    expect(sink.writes).toBe(2);
    view.update(false);
    expect(sink.writes).toBe(3);
    expect(sink.textContent).toBe("");
  });

  it("announces both mute and unmute, never the initial state (05-REVIEW IN-02)", () => {
    expect(muteAnnouncement(true)).toBe("Muted");
    expect(muteAnnouncement(false)).toBe("Sound on");
    const sink = new CountingSink();
    const live = new CountingSink();
    const view = new MuteView(sink, live);
    view.update(false);
    expect(live.writes).toBe(0);
    view.update(true);
    expect(live.writes).toBe(1);
    expect(live.textContent).toBe("Muted");
    view.update(true);
    expect(live.writes).toBe(1);
    view.update(false);
    expect(live.writes).toBe(2);
    expect(live.textContent).toBe("Sound on");
  });
});

describe("HudView bonus rows (plan 06-05 Task 2, 06-UI-SPEC rows 2 and 3, PLSH-06)", () => {
  it("ballText reads BALL n / 3 during the bonus tally", () => {
    expect(ballText("bonus", 2)).toBe("BALL 2 / 3");
    expect(ballText("bonus", 3)).toBe("BALL 3 / 3");
  });

  it("statusText: BONUS <total> with separators, and TILT · NO BONUS", () => {
    expect(statusText("bonus", 12000)).toBe("BONUS 12,000");
    expect(statusText("bonus", 0)).toBe("BONUS 0");
    expect(statusText("tiltNoBonus", 0)).toBe("TILT · NO BONUS");
  });

  /** A source in the bonus state on ball 2 with an 8,000 tally. */
  function inBonus(): FakeSource {
    const src = new FakeSource();
    src.state = "bonus";
    src.ball = 2;
    src.played = true;
    src.step = 500;
    src.bonusTotal = 8000;
    return src;
  }

  it("a bonus source shows BONUS 8,000, written once for the whole tally", () => {
    const { view, status, ball } = makeView();
    const src = inBonus();
    view.update(src);
    expect(status.textContent).toBe("BONUS 8,000");
    expect(ball.textContent).toBe("BALL 2 / 3");
    const writes = status.writes;
    for (let i = 0; i < 264; i++) {
      src.step++;
      view.update(src);
    }
    expect(status.writes).toBe(writes);
    expect(status.textContent).toBe("BONUS 8,000");
  });

  it("a forfeit source shows TILT · NO BONUS", () => {
    const { view, status } = makeView();
    const src = inBonus();
    src.bonusTotal = 0;
    src.bonusForfeit = true;
    view.update(src);
    expect(status.textContent).toBe("TILT · NO BONUS");
  });

  it("tilted still wins (row 1)", () => {
    const { view, status } = makeView();
    const src = inBonus();
    src.state = "tilted";
    src.bonusForfeit = true;
    view.update(src);
    expect(status.textContent).toBe("TILT");
  });

  it("a skill transient inside a bonus shows BONUS (row 3 outranks row 5)", () => {
    const { view, status } = makeView();
    const src = inBonus();
    src.skillCount = 1;
    src.skillValue = 5000;
    src.skillStep = src.step;
    view.update(src);
    expect(status.textContent).toBe("BONUS 8,000");
  });

  it("the tally ending rewrites the status once (BONUS to the next row)", () => {
    const { view, status } = makeView();
    const src = inBonus();
    view.update(src);
    const writes = status.writes;
    src.state = "playing";
    src.ball = 3;
    view.update(src);
    expect(status.writes).toBe(writes + 1);
    expect(status.textContent).toBe("");
  });
});

describe("HudView BALL SAVED row (plan 06-10 Task 2, 06-UI-SPEC row 5, D-10)", () => {
  /** A view mid-game on ball 1 at the given step, already written once (plain play). */
  function playing(stepAt: number) {
    const v = makeView();
    const src = new FakeSource();
    src.state = "playing";
    src.ball = 1;
    src.played = true;
    src.step = stepAt;
    v.view.update(src);
    return { ...v, src };
  }

  /** Record a save at `at` (the session's save counter and step). */
  function save(src: FakeSource, at: number): void {
    src.saveCount++;
    src.saveStep = at;
  }

  it("statusText(ballSaved) reads BALL SAVED", () => {
    expect(statusText("ballSaved", 0)).toBe("BALL SAVED");
  });

  it("a save at step 100 shows BALL SAVED through step 279 and not at 280", () => {
    const { view, src, status } = playing(100);
    save(src, 100);
    view.update(src);
    expect(status.textContent).toBe("BALL SAVED");
    src.step = 100 + STATUS_TRANSIENT_STEPS - 1;
    view.update(src);
    expect(status.textContent).toBe("BALL SAVED");
    src.step = 100 + STATUS_TRANSIENT_STEPS;
    view.update(src);
    expect(status.textContent).toBe("");
  });

  it("no save yet (count 0) shows nothing even with the step inside a stale window", () => {
    const { view, src, status } = playing(100);
    src.saveStep = 100;
    view.update(src);
    expect(status.textContent).toBe("");
  });

  it("a skill shot at 150 is newer than a save at 100 and shows SKILL SHOT", () => {
    const { view, src, status } = playing(170);
    save(src, 100);
    src.skillCount = 1;
    src.skillValue = 5000;
    src.skillStep = 150;
    view.update(src);
    expect(status.textContent).toBe("SKILL SHOT 5,000");
  });

  it("a save at 160 is newer than a skill shot at 150 and shows BALL SAVED", () => {
    const { view, src, status } = playing(170);
    src.skillCount = 1;
    src.skillValue = 5000;
    src.skillStep = 150;
    save(src, 160);
    view.update(src);
    expect(status.textContent).toBe("BALL SAVED");
  });

  it("the newer save keeps showing after the older skill shot's window has expired", () => {
    const { view, src, status } = playing(160);
    src.skillCount = 1;
    src.skillValue = 5000;
    src.skillStep = 100;
    save(src, 160);
    view.update(src);
    expect(status.textContent).toBe("BALL SAVED");
    src.step = 100 + STATUS_TRANSIENT_STEPS;
    view.update(src);
    expect(status.textContent).toBe("BALL SAVED");
  });

  it("WARNING outranks BALL SAVED, which shows again after it (11 D-38)", () => {
    const { view, src, status } = playing(100);
    src.warning = true;
    save(src, 100);
    view.update(src);
    expect(status.textContent).toBe("WARNING");
    src.warning = false;
    view.update(src);
    expect(status.textContent).toBe("BALL SAVED");
  });

  it("tilted shows TILT inside the save window (row 1 outranks row 5)", () => {
    const { view, src, status } = playing(100);
    save(src, 100);
    src.state = "tilted";
    view.update(src);
    expect(status.textContent).toBe("TILT");
  });

  it("a bonus tally inside the save window shows BONUS (row 3 outranks row 5)", () => {
    const { view, src, status } = playing(100);
    save(src, 100);
    src.state = "bonus";
    src.bonusTotal = 8000;
    view.update(src);
    expect(status.textContent).toBe("BONUS 8,000");
  });

  it("a forfeit hold inside the save window shows TILT · NO BONUS (row 2 outranks row 5)", () => {
    const { view, src, status } = playing(100);
    save(src, 100);
    src.state = "bonus";
    src.bonusForfeit = true;
    view.update(src);
    expect(status.textContent).toBe("TILT · NO BONUS");
  });

  it("game over inside the save window shows the GAME OVER prompt, not BALL SAVED (06-REVIEW WR-01)", () => {
    const { view, src, status } = playing(100);
    save(src, 100);
    src.state = "game-over";
    src.step = 120;
    view.update(src);
    expect(status.textContent).not.toBe("BALL SAVED");
    expect(status.textContent).toBe(statusText("gameOver", 0));
  });

  it("a save step cleared to -1 (the ball was lost) shows nothing on the next ball", () => {
    const { view, src, status } = playing(100);
    save(src, 100);
    src.saveStep = -1;
    src.step = 120;
    view.update(src);
    expect(status.textContent).toBe("");
  });

  it("write-on-change: one write when BALL SAVED appears, none inside the window, one when it expires", () => {
    const { view, src, status } = playing(100);
    const before = status.writes;
    save(src, 100);
    view.update(src);
    expect(status.writes).toBe(before + 1);
    for (let s = 101; s < 100 + STATUS_TRANSIENT_STEPS; s++) {
      src.step = s;
      view.update(src);
    }
    expect(status.writes).toBe(before + 1);
    src.step = 100 + STATUS_TRANSIENT_STEPS;
    view.update(src);
    src.step++;
    view.update(src);
    expect(status.writes).toBe(before + 2);
  });
});

/** Fake element attributes: records every set/remove call. */
class FakeAttrSink implements AttrSink {
  readonly attrs = new Map<string, string>();
  calls = 0;
  setAttribute(name: string, value: string): void {
    this.calls++;
    this.attrs.set(name, value);
  }
  removeAttribute(name: string): void {
    this.calls++;
    this.attrs.delete(name);
  }
  get hidden(): boolean {
    return this.attrs.has("hidden");
  }
  get revealed(): string | undefined {
    return this.attrs.get("data-revealed");
  }
}

/** A settable bonus source over a real tally. */
class FakeBonusSource implements BonusSource {
  state: GameState = "playing";
  elapsed = 0;
  readonly tally = new BonusTally();
  getState(): GameState {
    return this.state;
  }
  getBonusTally(): Readonly<BonusTally> {
    return this.tally;
  }
  getBonusElapsed(): number {
    return this.elapsed;
  }
  /** Enter the bonus state with these counts, in the order of the rows (elapsed 0). */
  enter(...counts: number[]): void {
    this.enterAt(1, ...counts);
  }
  /** The same at rank `rank`. */
  enterAt(rank: number, ...counts: number[]): void {
    const c = new BonusCounters(true);
    const kinds = ["rollovers", "inlanes", "banks", "targets", "spins", "orbits"] as const;
    kinds.forEach((kind, i) => (c[kind] = counts[i] ?? 0));
    this.tally.snapshot(c, rank);
    this.state = "bonus";
    this.elapsed = 0;
  }
}

/** A bonus view over fake sinks: the overlay, `slots` rows (label, value), rank row and TOTAL. */
function makeBonusView(slots = BONUS_MAX_ROWS): {
  view: BonusView;
  overlay: FakeAttrSink;
  rows: FakeAttrSink[];
  labels: CountingSink[];
  values: CountingSink[];
  rankRow: FakeAttrSink;
  rank: CountingSink;
  multiplier: CountingSink;
  totalRow: FakeAttrSink;
  total: CountingSink;
  writes: () => number;
} {
  const overlay = new FakeAttrSink();
  const rows = Array.from({ length: slots }, () => new FakeAttrSink());
  const labels = rows.map(() => new CountingSink());
  const values = rows.map(() => new CountingSink());
  const rankRow = new FakeAttrSink();
  const rank = new CountingSink();
  const multiplier = new CountingSink();
  const totalRow = new FakeAttrSink();
  const total = new CountingSink();
  const writes = (): number =>
    overlay.calls +
    totalRow.calls +
    total.writes +
    rankRow.calls +
    rank.writes +
    multiplier.writes +
    rows.reduce((n, r) => n + r.calls, 0) +
    labels.reduce((n, s) => n + s.writes, 0) +
    values.reduce((n, s) => n + s.writes, 0);
  return {
    view: new BonusView(overlay, rows, labels, values, totalRow, total, {
      row: rankRow,
      name: rank,
      multiplier,
    }),
    overlay,
    rows,
    labels,
    values,
    rankRow,
    rank,
    multiplier,
    totalRow,
    total,
    writes,
  };
}

describe("BonusView overlay (plan 06-06 Task 1, 06-UI-SPEC bonus overlay, D-12)", () => {
  it("outside bonus the overlay is hidden; entering bonus removes hidden once", () => {
    const { view, overlay } = makeBonusView();
    const src = new FakeBonusSource();
    view.update(src);
    expect(overlay.hidden).toBe(true);
    src.enter(3, 0, 1);
    view.update(src);
    expect(overlay.hidden).toBe(false);
    const callsAfterEntry = overlay.calls;
    for (let i = 0; i < 10; i++) view.update(src);
    expect(overlay.calls).toBe(callsAfterEntry);
    src.state = "playing";
    view.update(src);
    expect(overlay.hidden).toBe(true);
  });

  it("a forfeit tally keeps the overlay hidden", () => {
    const { view, overlay } = makeBonusView();
    const src = new FakeBonusSource();
    src.state = "bonus";
    src.tally.markForfeit();
    view.update(src);
    expect(overlay.hidden).toBe(true);
  });

  it("rows ROLLOVERS 3 and LANE SETS 1 get labels, the other rows are hidden, and at elapsed 0 only row 0 is revealed", () => {
    const { view, rows, labels, totalRow } = makeBonusView();
    const src = new FakeBonusSource();
    src.enter(3, 0, 1);
    view.update(src);
    expect(labels[0]?.textContent).toBe("ROLLOVERS × 3");
    expect(labels[1]?.textContent).toBe("LANE SETS × 1");
    expect(rows[0]?.hidden).toBe(false);
    expect(rows[1]?.hidden).toBe(false);
    expect(rows.slice(2).map((r) => r.hidden)).toEqual([true, true, true, true]);
    expect(rows[0]?.revealed).toBe("true");
    expect(rows[1]?.revealed).toBe("false");
    expect(totalRow.revealed).toBe("false");
  });

  it("row 0 counts 1,500 at elapsed 24 and 3,000 at 48, when row 1 is revealed at 0; TOTAL 8,000 shows at 96", () => {
    const { view, rows, values, totalRow, total } = makeBonusView();
    const src = new FakeBonusSource();
    src.enter(3, 0, 1);
    view.update(src);
    src.elapsed = 24;
    view.update(src);
    expect(values[0]?.textContent).toBe("1,500");
    src.elapsed = 48;
    view.update(src);
    expect(values[0]?.textContent).toBe("3,000");
    expect(rows[1]?.revealed).toBe("true");
    expect(values[1]?.textContent).toBe("0");
    expect(totalRow.revealed).toBe("false");
    src.elapsed = 96;
    view.update(src);
    expect(values[1]?.textContent).toBe("5,000");
    expect(totalRow.revealed).toBe("true");
    expect(total.textContent).toBe("8,000");
  });

  it("with reducedMotion a revealed row shows its full value at once", () => {
    const { view, values } = makeBonusView();
    const src = new FakeBonusSource();
    src.enter(3, 0, 1);
    view.update(src, true);
    expect(values[0]?.textContent).toBe("3,000");
    src.elapsed = 48;
    view.update(src, true);
    expect(values[1]?.textContent).toBe("5,000");
  });

  it("an all-zero tally hides every item row and shows TOTAL 0 revealed from elapsed 0", () => {
    const { view, overlay, rows, totalRow, total } = makeBonusView();
    const src = new FakeBonusSource();
    src.enter(0, 0, 0);
    view.update(src);
    expect(overlay.hidden).toBe(false);
    expect(rows.map((r) => r.hidden)).toEqual(rows.map(() => true));
    expect(totalRow.revealed).toBe("true");
    expect(total.textContent).toBe("0");
  });

  it("an INLANES row reads INLANES × 2 and n = 1 keeps the same form", () => {
    const { view, labels } = makeBonusView();
    const src = new FakeBonusSource();
    src.enter(1, 2, 0);
    view.update(src);
    expect(labels[0]?.textContent).toBe("ROLLOVERS × 1");
    expect(labels[1]?.textContent).toBe("INLANES × 2");
  });

  it("write-on-change: 30 updates at an unchanged source and elapsed write nothing after the first", () => {
    const { view, writes } = makeBonusView();
    const src = new FakeBonusSource();
    src.enter(3, 2, 1);
    src.elapsed = 30;
    view.update(src);
    const first = writes();
    expect(first).toBeGreaterThan(0);
    for (let i = 0; i < 30; i++) view.update(src);
    expect(writes()).toBe(first);
  });

  it("a counted step that does not change any shown integer writes nothing", () => {
    const { view, writes } = makeBonusView();
    const src = new FakeBonusSource();
    src.enter(0, 0, 0);
    view.update(src);
    const first = writes();
    for (let e = 1; e < 60; e++) {
      src.elapsed = e;
      view.update(src);
    }
    expect(writes()).toBe(first);
  });
});

/** The words of the table in 10-UI-SPEC.md, "Bonus panel", in its order. */
const ROW_WORDS = ["ROLLOVERS", "INLANES", "LANE SETS", "TARGETS", "SPINS", "ORBITS"];

describe("BonusView: six rows and the rank row (10-04, BONUS-01, 10 D-26 to D-28)", () => {
  const TALLIES = [1, 2, 3, 4, 5].flatMap((rank) =>
    [0, 1, 2, 3, 4, 5, 6].map((rows) => ({ rank, rows })),
  );

  it.each(TALLIES)("UI acceptance 10: rank $rank, $rows rows", ({ rank, rows: n }) => {
    const {
      view,
      rows,
      labels,
      values,
      rankRow,
      rank: name,
      multiplier,
      ...rest
    } = makeBonusView();
    const src = new FakeBonusSource();
    src.enterAt(rank, ...ROW_WORDS.map((_, i) => (i < n ? i + 1 : 0)));
    const hasRank = rank >= 2 && n > 0;
    const duration = bonusDurationSteps(src.tally.places, false);
    expect(duration).toBeLessThanOrEqual(456);

    /** The step on which each line was first seen, from top to bottom. */
    const seen: Record<string, number> = {};
    for (src.elapsed = 0; src.elapsed < duration; src.elapsed++) {
      view.update(src);
      const lines: [string, FakeAttrSink][] = rows.map((row, i) => [
        labels[i]?.textContent ?? `slot ${i}`,
        row,
      ]);
      lines.push([`${name.textContent} ${multiplier.textContent}`, rankRow]);
      lines.push(["TOTAL", rest.totalRow]);
      for (const [line, row] of lines) {
        if (row.hidden || row.revealed !== "true") continue;
        seen[line] ??= src.elapsed;
      }
      // Laid out from the first step, so that nothing moves.
      expect(rows.map((row) => row.hidden)).toEqual(rows.map((_, i) => i >= n));
      expect(rankRow.hidden).toBe(!hasRank);
    }

    const expected = ROW_WORDS.slice(0, n).map((word, i): [string, number] => [
      `${word} × ${i + 1}`,
      48 * i,
    ]);
    const RANKS = ["STOWAWAY", "WICKHAND", "LAMPWRIGHT", "SKYKEEPER", "DAWNWARDEN"];
    if (hasRank) expected.push([`${RANKS[rank - 1]} × ${rank}`, 48 * n]);
    expected.push(["TOTAL", 48 * (n + (hasRank ? 1 : 0))]);
    expect(Object.entries(seen)).toEqual(expected);

    // None is dropped: the values on the panel, times the rank, are the total on it.
    const parse = (text: string | null): number => Number((text ?? "").replace(/,/g, ""));
    const sum = values.slice(0, n).reduce((acc, value) => acc + parse(value.textContent), 0);
    expect(parse(rest.total.textContent)).toBe(sum * rank);
    expect(parse(rest.total.textContent)).toBe(src.tally.total);
  });

  it("the rank row counts nothing up: its texts are written once, and shown together", () => {
    const { view, rankRow, rank, multiplier } = makeBonusView();
    const src = new FakeBonusSource();
    src.enterAt(4, 0, 0, 0, 2);
    for (src.elapsed = 0; src.elapsed < 216; src.elapsed++) {
      view.update(src);
      expect([rank.textContent, multiplier.textContent]).toEqual(["SKYKEEPER", "× 4"]);
      expect(rankRow.revealed).toBe(src.elapsed >= 48 ? "true" : "false");
    }
    expect([rank.writes, multiplier.writes]).toEqual([1, 1]);
  });

  it("a tally without a rank row after one with it hides the row, and the next one starts afresh", () => {
    const { view, rankRow, rank, totalRow } = makeBonusView();
    const src = new FakeBonusSource();
    src.enterAt(2, 1);
    src.elapsed = 100;
    view.update(src);
    expect([rankRow.hidden, rankRow.revealed, totalRow.revealed]).toEqual([false, "true", "true"]);
    src.enterAt(1, 1);
    src.elapsed = 48;
    view.update(src);
    expect([rankRow.hidden, totalRow.revealed]).toEqual([true, "true"]);
    src.enterAt(3, 1);
    view.update(src);
    expect([rankRow.hidden, rankRow.revealed, totalRow.revealed]).toEqual([
      false,
      "false",
      "false",
    ]);
    expect(rank.textContent).toBe("LAMPWRIGHT");
  });

  it("with reduced motion each value stands at once, and every time is the same", () => {
    const trace = (reducedMotion: boolean) => {
      const { view, rows, values, rankRow, totalRow } = makeBonusView();
      const src = new FakeBonusSource();
      src.enterAt(5, 1, 2, 3, 4, 5, 6);
      const steps: string[] = [];
      for (src.elapsed = 0; src.elapsed < 456; src.elapsed++) {
        view.update(src, reducedMotion);
        steps.push([...rows, rankRow, totalRow].map((r) => r.revealed).join());
        if (!reducedMotion) continue;
        rows.forEach((row, i) => {
          const full = formatScore(src.tally.values[i] ?? NaN);
          expect(values[i]?.textContent).toBe(row.revealed === "true" ? full : "0");
        });
      }
      return steps;
    };
    expect(trace(true)).toEqual(trace(false));
  });

  it("throws when it has fewer slots than a tally can have rows", () => {
    expect(() => makeBonusView(3)).toThrow("6 rows");
    expect(() => makeBonusView(5)).toThrow("6 rows");
    expect(() => makeBonusView(6)).not.toThrow();
  });

  it("no label says BANKS any more, and the drop bank keeps its word (10 D-28)", () => {
    const { view, labels } = makeBonusView();
    const src = new FakeBonusSource();
    src.enter(1, 1, 1, 1, 1, 1);
    view.update(src);
    expect(labels.map((label) => label.textContent)).toEqual(ROW_WORDS.map((w) => `${w} × 1`));
    expect(statusText("bankCleared", BANK_CLEAR_POINTS)).toBe("BANK CLEARED 12,000");
  });
});

describe("HudView score count-up (plan 06-06 Task 2, D-14, PLSH-06)", () => {
  /** A view whose score line already shows `start` (snapped by a default-dt update). */
  function shownAt(start: number): { view: HudView; score: CountingSink; src: FakeSource } {
    const { view, score } = makeView();
    const src = new FakeSource();
    src.score = start;
    view.update(src);
    return { view, score, src };
  }

  /** Parse a formatted score line back to an integer. */
  function parse(text: string | null): number {
    return Number((text ?? "").replace(/,/g, ""));
  }

  it("the chase constants are the UI-SPEC values: tau 0.20 s, snap 10", () => {
    expect(COUNT_UP_TAU_S).toBe(0.2);
    expect(COUNT_UP_SNAP).toBe(10);
  });

  it("0 -> 10,000 at dt = FIXED_DT rises monotonically, never exceeds 10,000 and lands exactly on it", () => {
    const { view, score, src } = shownAt(0);
    src.score = 10000;
    const seen: number[] = [];
    let changes = 0;
    let lastText = score.textContent;
    for (let i = 0; i < 2000; i++) {
      view.update(src, FIXED_DT);
      const text = score.textContent;
      if (text !== lastText) changes++;
      lastText = text;
      seen.push(parse(text));
    }
    expect(seen[0]).toBeGreaterThan(0);
    expect(seen[0]).toBeLessThan(10000);
    for (let i = 1; i < seen.length; i++) {
      expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1] ?? 0);
      expect(seen[i]).toBeLessThanOrEqual(10000);
    }
    expect(score.textContent).toBe("10,000");
    // Written only when the rounded value changed: 1 initial write + one per change.
    expect(score.writes).toBe(1 + changes);
  });

  it("one update with dt = 0.2 s from 0 to 10,000 shows round(10,000 * (1 - e^-1)) = 6,321", () => {
    const { view, score, src } = shownAt(0);
    src.score = 10000;
    view.update(src, 0.2);
    expect(score.textContent).toBe("6,321");
    expect(Math.round(10000 * (1 - Math.exp(-1)))).toBe(6321);
  });

  it("target 9,995 from shown 9,990 snaps at once (difference 5 <= snap)", () => {
    const { view, score, src } = shownAt(9990);
    expect(score.textContent).toBe("9,990");
    src.score = 9995;
    view.update(src, FIXED_DT);
    expect(score.textContent).toBe("9,995");
  });

  it("a drop in target (new game, 48,250 -> 0) snaps to 0 in one update with no intermediate value", () => {
    const { view, score, src } = shownAt(48250);
    const before = score.writes;
    src.score = 0;
    view.update(src, FIXED_DT);
    expect(score.textContent).toBe("0");
    expect(score.writes).toBe(before + 1);
  });

  it("reducedMotion snaps every change", () => {
    const { view, score, src } = shownAt(0);
    src.score = 10000;
    view.update(src, FIXED_DT, true);
    expect(score.textContent).toBe("10,000");
    src.score = 23456;
    view.update(src, FIXED_DT, true);
    expect(score.textContent).toBe("23,456");
  });

  it("the default dt (+Infinity) snaps, as before the count-up", () => {
    const { view, score, src } = shownAt(0);
    src.score = 10000;
    view.update(src);
    expect(score.textContent).toBe("10,000");
  });

  it("a frame with no fixed steps (dt 0) leaves the shown value and writes nothing", () => {
    const { view, score, src } = shownAt(0);
    src.score = 10000;
    view.update(src, FIXED_DT);
    const text = score.textContent;
    const writes = score.writes;
    for (let i = 0; i < 10; i++) view.update(src, 0);
    expect(score.textContent).toBe(text);
    expect(score.writes).toBe(writes);
  });

  it("the shown value is always an integer and getScore() is never touched", () => {
    const { view, score, src } = shownAt(0);
    src.score = 1234567;
    for (let i = 0; i < 50; i++) {
      view.update(src, FIXED_DT);
      expect(Number.isInteger(parse(score.textContent))).toBe(true);
      expect(src.score).toBe(1234567);
    }
  });
});

describe("HudView best line and NEW HIGH SCORE (plan 06-11 Task 2, 06-UI-SPEC row 4, PLSH-08)", () => {
  /** A view with the best line and its attribute sinks over a settable source. */
  function makeBestView(state: GameState, best: number) {
    const score = new CountingSink();
    const ball = new CountingSink();
    const status = new CountingSink();
    const bestLine = new CountingSink();
    const bestAttr = new FakeAttrSink();
    const view = new HudView(score, ball, status, bestLine, bestAttr);
    const src = new FakeSource();
    src.state = state;
    src.best = best;
    return { view, src, status, bestLine, bestAttr };
  }

  it("statusText(newHighScore) reads NEW HIGH SCORE and NEW_BEST_STATUS_STEPS is 360", () => {
    expect(statusText("newHighScore", 0)).toBe("NEW HIGH SCORE");
    expect(NEW_BEST_STATUS_STEPS).toBe(360);
  });

  it("game-over with a best of 48,250 writes HIGH SCORE 48,250", () => {
    const { view, src, bestLine } = makeBestView("game-over", 48250);
    view.update(src);
    expect(bestLine.textContent).toBe("HIGH SCORE 48,250");
  });

  it("playing writes an empty best line", () => {
    const { view, src, bestLine } = makeBestView("game-over", 48250);
    view.update(src);
    src.state = "playing";
    src.ball = 1;
    src.played = true;
    view.update(src);
    expect(bestLine.textContent).toBe("");
  });

  it("a best of 0 in game-over writes an empty line, never HIGH SCORE 0", () => {
    const { view, src, bestLine } = makeBestView("game-over", 0);
    view.update(src);
    expect(bestLine.textContent).toBe("");
  });

  it.each<[number, string]>([
    [99_999_999, "HIGH SCORE 99,999,999"],
    [123_456_789, "HIGH SCORE 123,456,789"],
  ])("a best of %d formats with separators as %s", (best, text) => {
    const { view, src, bestLine } = makeBestView("game-over", best);
    view.update(src);
    expect(bestLine.textContent).toBe(text);
  });

  it("an 8-digit best line (21 characters) is shorter than the 23-character game-over prompt", () => {
    expect(bestText("game-over", 99_999_999)).toHaveLength(21);
    expect(statusText("gameOver", 0)).toHaveLength(23);
  });

  it("a new best sets data-new=true and the next playing state removes it", () => {
    const { view, src, bestAttr } = makeBestView("playing", 1000);
    src.ball = 3;
    src.played = true;
    view.update(src);
    expect(bestAttr.attrs.has("data-new")).toBe(false);
    src.state = "game-over";
    src.best = 5000;
    src.newBest = true;
    src.gameOverStep = 900;
    src.step = 900;
    view.update(src);
    expect(bestAttr.attrs.get("data-new")).toBe("true");
    src.state = "playing";
    src.newBest = false;
    src.ball = 1;
    src.step = 1200;
    view.update(src);
    expect(bestAttr.attrs.has("data-new")).toBe(false);
  });

  it("a game over that is not a new best leaves data-new unset", () => {
    const { view, src, bestAttr } = makeBestView("game-over", 5000);
    src.played = true;
    view.update(src);
    expect(bestAttr.attrs.has("data-new")).toBe(false);
  });

  it("NEW HIGH SCORE shows from getGameOverStep() through +359 and the game-over prompt from +360", () => {
    const { view, src, status } = makeBestView("game-over", 5000);
    src.played = true;
    src.newBest = true;
    src.gameOverStep = 900;
    src.step = 900;
    view.update(src);
    expect(status.textContent).toBe("NEW HIGH SCORE");
    src.step = 900 + NEW_BEST_STATUS_STEPS - 1;
    view.update(src);
    expect(status.textContent).toBe("NEW HIGH SCORE");
    src.step = 900 + NEW_BEST_STATUS_STEPS;
    view.update(src);
    expect(status.textContent).toBe("GAME OVER · PRESS ENTER");
  });

  it("the best line is written once per change, not per update", () => {
    const { view, src, bestLine } = makeBestView("game-over", 48250);
    view.update(src);
    const writes = bestLine.writes;
    for (let s = 1; s < 50; s++) {
      src.step = s;
      view.update(src);
    }
    expect(bestLine.writes).toBe(writes);
    src.best = 50000;
    view.update(src);
    expect(bestLine.writes).toBe(writes + 1);
    expect(bestLine.textContent).toBe("HIGH SCORE 50,000");
  });
});

describe("HudView ORBIT row (09-10, D-24, 09-UI-SPEC status line rank 8)", () => {
  /** A playing session and an orbit of a chosen age, with every status sink write counted. */
  function rig() {
    const src = new FakeSource();
    src.state = "playing";
    src.ball = 1;
    src.step = 5000;
    const targets = new FakeTargets();
    const status = new CountingSink();
    const view = new HudView(
      new CountingSink(),
      new CountingSink(),
      status,
      null,
      null,
      null,
      targets,
    );
    const show = (orbitAge: number): string | null => {
      targets.orbitAge = orbitAge;
      view.update(src);
      return status.textContent;
    };
    return { src, status, show };
  }

  it("statusText(orbit) reads ORBIT 5,000, 11 characters", () => {
    expect(statusText("orbit", ORBIT_POINTS)).toBe("ORBIT 5,000");
    expect(statusText("orbit", ORBIT_POINTS)).toHaveLength(11);
  });

  it("shows for exactly 180 steps after the award, by its age and not by the session's step", () => {
    const { src, status, show } = rig();
    expect(show(-1)).toBe("");
    let shown = 0;
    for (let age = 0; age < 400; age++) {
      src.step += 7; // the session's clock has no say in it
      const text = show(age);
      expect(text, `age ${age}`).toBe(age < STATUS_TRANSIENT_STEPS ? "ORBIT 5,000" : "");
      if (text !== "") shown++;
    }
    expect(shown).toBe(180);
    expect(status.writes).toBe(3); // empty, the text, empty again
  });

  it("is gone with the ball, and never shows outside play", () => {
    const { src, show } = rig();
    expect(show(20)).toBe("ORBIT 5,000");
    expect(show(-1)).toBe("");
    for (const state of ["game-over", "bonus", "tilted"] as const) {
      src.state = state;
      expect(show(20), state).not.toContain("ORBIT");
    }
  });

  it("yields to every message above it and covers the ones below, for what is left of each", () => {
    const { src, show } = rig();
    const above: readonly (readonly [string, (s: FakeSource) => void])[] = [
      ["TILT", (s) => (s.state = "tilted")],
      ["TILT · NO BONUS", (s) => Object.assign(s, { state: "bonus", bonusForfeit: true })],
      ["BONUS 8,000", (s) => Object.assign(s, { state: "bonus", bonusTotal: 8000 })],
      ["BALL SAVED", (s) => Object.assign(s, { saveCount: 1, saveStep: s.step })],
      [
        "SKILL SHOT 10,000",
        (s) => Object.assign(s, { skillCount: 1, skillStep: s.step, skillValue: 10_000 }),
      ],
    ];
    for (const [text, set] of above) {
      const other = rig();
      expect(other.show(20)).toBe("ORBIT 5,000");
      set(other.src);
      expect(other.show(21)).toBe(text);
    }
    // Covered for 100 steps, it shows for the 80 that are left.
    Object.assign(src, { skillCount: 1, skillStep: src.step - 80, skillValue: 5000 });
    expect(show(0)).toBe("SKILL SHOT 5,000");
    src.step += 100;
    expect(show(100)).toBe("ORBIT 5,000");
    expect(show(180)).toBe("");

    src.warning = true;
    expect(show(10)).toBe("WARNING");
    src.warning = false;
    expect(show(130)).toBe("ORBIT 5,000");
  });

  it("hides the bar hint while it shows, and a view without the targets never shows it", () => {
    const { src } = rig();
    const without = new CountingSink();
    new HudView(new CountingSink(), new CountingSink(), without).update(src);
    expect(without.textContent).toBe("");

    src.onPlunger = true;
    const flags: string[] = [];
    const targets = new FakeTargets();
    targets.orbitAge = 170;
    const view = new HudView(
      new CountingSink(),
      new CountingSink(),
      new CountingSink(),
      null,
      null,
      { setAttribute: () => flags.push("ready"), removeAttribute: () => flags.push("off") },
      targets,
    );
    view.update(src);
    targets.orbitAge = 180;
    view.update(src);
    expect(flags).toEqual(["off", "ready"]);
  });
});

describe("HudView status line, highest first (09 D-24, 10 D-18, D-22, 11 D-38, D-39, 11-UI-SPEC)", () => {
  /** What a frame reads, set by one message or by several on top of each other. */
  interface Moment {
    readonly src: FakeSource;
    readonly targets: FakeTargets;
    readonly missions: FakeMissions;
    readonly multiball: FakeMultiball;
  }

  /** The missions with a sink for all of their cells, which are tested elsewhere. */
  function linesOf(missions: FakeMissions) {
    const cell = new CountingSink();
    return {
      missions,
      rank: cell,
      bestRank: cell,
      mission: cell,
      count: cell,
      time: cell,
      timeAttr: new FakeAttrSink(),
    };
  }

  /** A session on ball 1 at step 5000, with no message. */
  function moment(): Moment {
    const src = new FakeSource();
    Object.assign(src, { state: "playing", ball: 1, played: true, step: 5000 });
    return {
      src,
      targets: new FakeTargets(),
      missions: new FakeMissions(),
      multiball: new FakeMultiball(),
    };
  }

  /** A view that stays, and what its status line reads after each update. */
  function watch({ src, targets, missions, multiball }: Moment) {
    const status = new CountingSink();
    const sink = new CountingSink();
    const lines = linesOf(missions);
    const view = new HudView(sink, sink, status, null, null, null, targets, lines, multiball);
    const read = (): string | null => {
      view.update(src);
      return status.textContent;
    };
    return { read, status };
  }

  /** The status line of a new view at that moment. */
  const shown = (m: Moment): string | null => watch(m).read();

  /** One message: its rank in the contract, and what the rules say when it is `age` steps old. */
  interface Message {
    readonly rank: number;
    readonly text: string;
    /** Its length in steps, or 0 for one that no clock ends. */
    readonly lasts: number;
    /** Set what brings it up. An age below 0: it has not come yet. */
    readonly put: (m: Moment, age: number) => void;
  }

  const playing = (m: Moment): void => void (m.src.state = "playing");
  /** In play or in the tally, whichever it is. */
  const notOver = (m: Moment): void => {
    if (m.src.state === "game-over") m.src.state = "playing";
  };

  /**
   * Every message of the status line, highest first (12-UI-SPEC, "Status line, highest first").
   * Two in one rank stand in the order in which they win. BALL SAVED and SKILL SHOT share a rank:
   * the newer one. MISSION DONE and RANK UP are two ages of one completion here; a jackpot that
   * promotes has a test of its own.
   */
  const MESSAGES: readonly Message[] = [
    { rank: 1, text: "TILT", lasts: 0, put: ({ src }) => void (src.state = "tilted") },
    {
      rank: 1,
      text: "TILT · NO BONUS",
      lasts: 0,
      put: ({ src }) => Object.assign(src, { state: "bonus", bonusForfeit: true }),
    },
    {
      rank: 2,
      text: "NEW HIGH SCORE",
      lasts: 360,
      put: ({ src }, age) =>
        Object.assign(src, {
          state: "game-over",
          best: 9,
          newBest: true,
          gameOverStep: src.step - age,
        }),
    },
    {
      rank: 3,
      text: "WARNING",
      lasts: 120,
      put: (m, age) => {
        notOver(m);
        m.src.warning = age >= 0 && age < WARNING_FLASH_STEPS;
      },
    },
    {
      rank: 4,
      text: "BALL LOCKED · LAUNCH",
      lasts: 0,
      put: (m) => {
        playing(m);
        m.multiball.phase = "locked";
        m.multiball.firstLight.on = false;
      },
    },
    {
      rank: 4,
      text: "FIRST LIGHT · LAUNCH",
      lasts: 0,
      put: (m) => {
        playing(m);
        m.multiball.phase = "locked";
        m.multiball.firstLight.on = true;
      },
    },
    {
      rank: 5,
      text: "DROP 2 TARGETS",
      lasts: 180,
      put: (m, age) => {
        playing(m);
        Object.assign(m.missions, { mission: 2, startAge: age, seconds: 40 });
      },
    },
    {
      rank: 6,
      text: "JACKPOT · LAST CHANCE",
      lasts: 0,
      put: (m) => {
        playing(m);
        Object.assign(m.multiball, { lastChance: true, jackpotLit: true });
      },
    },
    {
      rank: 7,
      text: "JACKPOT 1,000,000",
      lasts: 180,
      put: (m, age) => {
        notOver(m);
        Object.assign(m.multiball, { jackpotAge: age, lastJackpot: 1_000_000 });
      },
    },
    {
      rank: 8,
      text: "DOUBLE DAWN MULTIBALL",
      lasts: 180,
      put: (m, age) => {
        playing(m);
        m.multiball.startAge = age;
      },
    },
    {
      rank: 8,
      text: "ALL JACKPOTS LIT",
      lasts: 360,
      put: (m, age) => {
        playing(m);
        m.multiball.startAge = -1;
        Object.assign(m.multiball.firstLight, { on: true, startAge: age, endAge: -1 });
      },
    },
    ...[
      { text: "FIRST LIGHT 14,100,000", total: 14_100_000 },
      { text: "FIRST LIGHT OVER", total: 0 },
    ].map(({ text, total }) => ({
      rank: 8,
      text,
      lasts: 360,
      put: (m: Moment, age: number): void => {
        notOver(m);
        m.multiball.startAge = -1;
        const is = { on: false, startAge: -1, endAge: age, total, raised: false };
        Object.assign(m.multiball.firstLight, is);
      },
    })),
    {
      rank: 9,
      text: "MISSION DONE 125,000",
      lasts: 180,
      put: (m, age) => {
        notOver(m);
        Object.assign(m.missions, { completionAge: age, award: 125_000, promoted: false });
      },
    },
    {
      rank: 10,
      text: "RANK UP DAWNWARDEN",
      lasts: 180,
      put: (m, age) => {
        notOver(m);
        const completionAge = age < 0 ? -1 : age + 180;
        Object.assign(m.missions, { completionAge, award: 125_000, promoted: true, rank: 5 });
      },
    },
    {
      rank: 11,
      text: "BONUS 8,000",
      lasts: 0,
      put: ({ src }) => Object.assign(src, { state: "bonus", bonusTotal: 8000 }),
    },
    {
      rank: 12,
      text: "BALL SAVED",
      lasts: 180,
      put: (m, age) => {
        playing(m);
        Object.assign(m.src, { saveCount: 1, saveStep: age < 0 ? -1 : m.src.step - age });
      },
    },
    {
      rank: 12,
      text: "SKILL SHOT 10,000",
      lasts: 180,
      put: (m, age) => {
        playing(m);
        const skillStep = age < 0 ? -1 : m.src.step - age;
        Object.assign(m.src, { skillCount: 1, skillStep, skillValue: 10_000 });
      },
    },
    {
      rank: 13,
      text: "JACKPOT LIT 1,000,000",
      lasts: 180,
      put: (m, age) => {
        playing(m);
        Object.assign(m.multiball, { jackpotLit: true, relitAge: age, jackpotValue: 1_000_000 });
      },
    },
    ...[
      { text: "LOCK LIT AT THE SAUCER", is: { lockLit: true, firstLock: true } },
      { text: "LOCK: 1 MORE TARGET", is: { lockLit: false, firstLock: true } },
      { text: "LOCK NEEDS 1 MORE BANK", is: { lockLit: false, firstLock: false } },
    ].map(({ text, is }) => ({
      rank: 14,
      text,
      lasts: 360,
      put: (m: Moment, age: number): void => {
        playing(m);
        // A catch would do anything but start First Light: else LOCK LIT gives way.
        Object.assign(m.multiball, { lockAge: age, saucerUse: "lock", ...is });
      },
    })),
    {
      rank: 15,
      text: "MISSIONS PAY DOUBLE",
      lasts: 180,
      put: (m, age) => {
        playing(m);
        const endAge = age < 0 ? -1 : age + 360;
        Object.assign(m.multiball.firstLight, { endAge, total: 975_000, raised: true });
      },
    },
    {
      rank: 16,
      text: "TIME UP",
      lasts: 180,
      put: (m, age) => {
        playing(m);
        m.missions.timeOutAge = age;
      },
    },
    {
      rank: 17,
      text: "BANK CLEARED 12,000",
      lasts: 180,
      put: (m, age) => {
        playing(m);
        m.targets.clearAge = age;
      },
    },
    {
      rank: 17,
      text: "SWEEP 5,000",
      lasts: 180,
      put: (m, age) => {
        playing(m);
        Object.assign(m.targets, { sweepAge: age, sweepValue: SWEEP_TWO_POINTS });
      },
    },
    {
      rank: 17,
      text: "ORBIT 5,000",
      lasts: 180,
      put: (m, age) => {
        playing(m);
        m.targets.orbitAge = age;
      },
    },
    {
      rank: 18,
      text: "BACK TO ONE BALL",
      lasts: 180,
      put: (m, age) => {
        playing(m);
        m.multiball.endAge = age;
      },
    },
    // A text about a state, below every text about an event (12 D-20, D-28).
    {
      rank: 19,
      text: "JACKPOT LIT 60,000",
      lasts: 0,
      put: (m) => {
        playing(m);
        Object.assign(m.multiball, { phase: "running", jackpotLit: true, jackpotValue: 60_000 });
        m.missions.mission = 1;
      },
    },
    {
      rank: 19,
      text: "SHOOT AN ORBIT",
      lasts: 0,
      put: (m) => {
        playing(m);
        Object.assign(m.multiball, { phase: "running", jackpotLit: false });
        m.missions.mission = 1;
      },
    },
    ...[
      { text: "FIRST LIGHT AT SAUCER", saucerUse: "firstLight" },
      { text: "FIRST LIGHT WAITS", saucerUse: "jackpot" },
    ].map(({ text, saucerUse }) => ({
      rank: 20,
      text,
      lasts: 0,
      put: (m: Moment): void => {
        playing(m);
        Object.assign(m.multiball, { saucerUse });
        m.multiball.firstLight.lit = true;
      },
    })),
    {
      rank: 21,
      text: "JACKPOT LIT 40,000",
      lasts: 0,
      put: (m) => {
        playing(m);
        Object.assign(m.multiball, { phase: "running", jackpotLit: true, jackpotValue: 40_000 });
      },
    },
    {
      rank: 22,
      text: "GAME OVER · PRESS ENTER",
      lasts: 0,
      put: ({ src }) => Object.assign(src, { state: "game-over", played: true }),
    },
    {
      rank: 22,
      text: "PRESS ENTER TO START",
      lasts: 0,
      put: ({ src }) => Object.assign(src, { state: "game-over", played: false }),
    },
    { rank: 23, text: "", lasts: 0, put: playing },
  ];

  /** Every message with every one below it. */
  const PAIRS = MESSAGES.flatMap((upper, i) =>
    MESSAGES.slice(i + 1).map((lower) => [upper, lower]),
  );

  it("UI acceptance 18: has the 23 ranks of the contract, and no text is longer than 23 characters (11 D-39, 12 D-23)", () => {
    expect([...new Set(MESSAGES.map(({ rank }) => rank))]).toEqual(
      Array.from({ length: 23 }, (_, i) => i + 1),
    );
    for (const { text } of MESSAGES) expect(text.length, text).toBeLessThanOrEqual(23);
    expect(statusText("bankCleared", BANK_CLEAR_POINTS)).toHaveLength(19);
    expect(statusText("sweep", SWEEP_TWO_POINTS)).toHaveLength(11);
    const texts = MESSAGES.map(({ text }) => text).filter((text) =>
      /FIRST LIGHT|ALL JACK|PAY/.test(text),
    );
    expect(texts).toHaveLength(7);
    expect(Math.max(...texts.map(({ length }) => length))).toBe(22);
  });

  it("each message shows alone, letter for letter, from its first step to its last", () => {
    expect(shown(moment())).toBe("");
    for (const { text, lasts, put } of MESSAGES) {
      const m = moment();
      const { read } = watch(m);
      for (let age = 0; age < Math.max(lasts, 1); age++) {
        put(m, age);
        expect(read(), `${text}, age ${age}`).toBe(text);
      }
      if (lasts === 0) continue;
      put(m, lasts);
      expect(read(), `${text}, age ${lasts}`).not.toBe(text);
    }
    expect([STATUS_TRANSIENT_STEPS, LOCK_STATUS_STEPS]).toEqual([180, 360]);
  });

  it("UI acceptance 14: of every two messages the higher one shows, whichever is newer", () => {
    expect(PAIRS).toHaveLength(630);
    for (const [upper, lower] of PAIRS) {
      if (!upper || !lower) continue;
      const last = ({ lasts }: Message): number => Math.max(lasts - 1, 0);
      const ages = [[0, last(lower)]];
      // Of BALL SAVED and SKILL SHOT the newer one is the higher one.
      if (upper.rank !== 12 || lower.rank !== 12) ages.push([last(upper), 0]);
      for (const [age = 0, below = 0] of ages) {
        const m = moment();
        lower.put(m, below);
        upper.put(m, age);
        expect(shown(m), `${upper.text} at ${age} over ${lower.text} at ${below}`).toBe(upper.text);
      }
    }
    // And with all of them set at once, from the lowest to the highest.
    const m = moment();
    for (const [i, { text, put }] of [...MESSAGES.entries()].reverse()) {
      put(m, i); // the lower, the older, for BALL SAVED and SKILL SHOT
      expect(shown(m), `${text} over all below`).toBe(text);
    }
  });

  it("UI acceptance 15: the lower one of two comes back for the rest of its time, and for no more. MISSIONS PAY DOUBLE alone has waited and gets all of it", () => {
    const REST = 60;
    let pairs = 0;
    for (const [upper, lower] of PAIRS) {
      // Only what a clock ends in play. The tally is one of the states tested below.
      if (!upper?.lasts || !lower?.lasts || upper.rank === 2) continue;
      // One completion, one First Light (a start ends what the one before left), one clock of the
      // lock, and the newer one of two.
      if (upper.rank === 9 && lower.rank === 10) continue;
      if (/^FIRST LIGHT|^ALL/.test(upper.text) && lower.rank === 15) continue;
      if (upper.rank === lower.rank && upper.rank !== 17) continue;
      // The start of Double Dawn brings JACKPOT LIT up by itself: a test of its own. That of First
      // Light keeps it away.
      if (/^DOUBLE|^ALL/.test(upper.text) && lower.rank === 13) continue;
      const m = moment();
      const { read } = watch(m);
      const texts: Record<string, number> = {};
      const back = lower.rank === 15 ? lower.lasts : REST;
      for (let t = 0; t < upper.lasts + back + REST; t++) {
        lower.put(m, Math.max(t - upper.lasts + lower.lasts - REST, -1));
        upper.put(m, t);
        const text = read() ?? "";
        const right = t < upper.lasts ? upper.text : t < upper.lasts + back ? lower.text : "";
        expect(text, `${upper.text} over ${lower.text}, step ${t}`).toBe(right);
        texts[text] = (texts[text] ?? 0) + 1;
      }
      expect(texts).toEqual({ [upper.text]: upper.lasts, [lower.text]: back, "": REST });
      pairs++;
    }
    expect(pairs).toBe(194);
  });

  it("a warning covers what no clock ends for its 120 steps only (UI acceptance 15, 16)", () => {
    for (const { rank, text, lasts, put } of MESSAGES) {
      if (lasts > 0 || (rank !== 4 && rank !== 6)) continue;
      const m = moment();
      const { read, status } = watch(m);
      put(m, 0);
      expect(read()).toBe(text);
      for (let age = 0; age < 400; age++) {
        m.src.warning = age < WARNING_FLASH_STEPS;
        expect(read(), `${text}, step ${age}`).toBe(age < 120 ? "WARNING" : text);
      }
      expect(status.writes).toBe(3);
    }
  });

  it("a tilt, a tally and game over hide every text of the multiball but a paid jackpot and what First Light brought", () => {
    const ends = [4, 6, 8, 13, 14, 15, 18, 19, 20, 21];
    const hidden = MESSAGES.filter(
      ({ rank, text }) => ends.includes(rank) && !/^FIRST LIGHT (14|OVER)/.test(text),
    );
    expect(hidden).toHaveLength(16);
    const states = [
      [{ state: "tilted" }, "TILT"],
      [{ state: "bonus", bonusForfeit: true }, "TILT · NO BONUS"],
      [{ state: "bonus", bonusTotal: 8000 }, "BONUS 8,000"],
      [{ state: "game-over" }, "GAME OVER · PRESS ENTER"],
    ] as const;
    for (const [state, text] of states) {
      for (const { text: over, put } of hidden) {
        const m = moment();
        put(m, 0);
        expect(shown(m)).toBe(over);
        Object.assign(m.src, state);
        expect(shown(m), `${over}, then ${text}`).toBe(text);
      }
      // The paid jackpot goes on in the tally alone.
      const m = moment();
      Object.assign(m.multiball, { jackpotAge: 100, lastJackpot: 60_000 });
      Object.assign(m.src, state);
      expect(shown(m)).toBe(text === "BONUS 8,000" ? "JACKPOT 60,000" : text);
      // And the end of First Light, but not what follows it (rank 15 below 11).
      for (const total of [975_000, 0]) {
        const m = moment();
        Object.assign(m.multiball.firstLight, { endAge: 100, total, raised: true });
        Object.assign(m.src, state);
        const end = total > 0 ? "FIRST LIGHT 975,000" : "FIRST LIGHT OVER";
        expect(shown(m)).toBe(text === "BONUS 8,000" ? end : text);
      }
    }
  });

  it.each([
    // The later promotion decides. Ages at step 0; what shows, and the steps it stands for.
    [
      "the jackpot alone",
      -1,
      false,
      0,
      true,
      [
        ["JACKPOT 40,000", 180],
        ["RANK UP WICKHAND", 180],
      ],
    ],
    ["a jackpot without a promotion", -1, false, 0, false, [["JACKPOT 40,000", 180]]],
    [
      "a mission that promoted 100 steps before a jackpot that did not",
      100,
      true,
      0,
      false,
      [
        ["JACKPOT 40,000", 180],
        ["RANK UP WICKHAND", 80],
      ],
    ],
    [
      "a mission that promoted 100 steps before a jackpot that did too",
      100,
      true,
      0,
      true,
      [
        ["JACKPOT 40,000", 180],
        ["RANK UP WICKHAND", 180],
      ],
    ],
    [
      "a jackpot that promoted 100 steps before a mission that did too",
      0,
      true,
      100,
      true,
      [
        ["JACKPOT 40,000", 80],
        ["MISSION DONE 50,000", 100],
        ["RANK UP WICKHAND", 180],
      ],
    ],
    [
      "a jackpot that promoted 100 steps before a mission that did not",
      0,
      false,
      100,
      true,
      [
        ["JACKPOT 40,000", 80],
        ["MISSION DONE 50,000", 100],
        ["RANK UP WICKHAND", 80],
      ],
    ],
    [
      "both on one step",
      0,
      true,
      0,
      true,
      [
        ["JACKPOT 40,000", 180],
        ["RANK UP WICKHAND", 180],
      ],
    ],
  ] as const)(
    "RANK UP follows whichever promoted last: %s",
    (_, done, up, paid, jackpotUp, want) => {
      const m = moment();
      Object.assign(m.missions, { award: 50_000, promoted: up, rank: 2 });
      Object.assign(m.multiball, { lastJackpot: 40_000, promoted: jackpotUp });
      const { read } = watch(m);
      const texts: [string, number][] = [];
      for (let t = 0; t < 600; t++) {
        m.missions.completionAge = done < 0 ? -1 : done + t;
        m.multiball.jackpotAge = paid + t;
        const text = read() ?? "";
        const at = texts.at(-1);
        if (at?.[0] === text) at[1]++;
        else texts.push([text, 1]);
      }
      expect(texts.pop()?.[0]).toBe("");
      expect(texts).toEqual(want);
    },
  );

  it("JACKPOT LIT follows the start of Double Dawn for 180 steps, but only while it is lit", () => {
    const m = moment();
    const { read } = watch(m);
    for (const lit of [true, false]) {
      m.multiball.jackpotLit = lit;
      for (let age = 0; age < 500; age++) {
        m.multiball.startAge = age;
        const text = lit && age < 360 ? "JACKPOT LIT 40,000" : "";
        expect(read(), `age ${age}`).toBe(age < 180 ? "DOUBLE DAWN MULTIBALL" : text);
      }
    }
    // Collected after an orbit: the age of the relight goes on, and nothing is lit.
    Object.assign(m.multiball, { startAge: 1000, relitAge: 20, jackpotLit: true });
    expect(read()).toBe("JACKPOT LIT 40,000");
    m.multiball.jackpotLit = false;
    expect(read()).toBe("");
  });

  /** Double Dawn with nothing new, with mission 1 or without one. */
  function dawn(jackpotLit: boolean, mission = 1): Moment {
    const m = moment();
    Object.assign(m.multiball, { phase: "running", startAge: 1000, jackpotLit });
    Object.assign(m.multiball, { jackpotValue: 60_000 });
    Object.assign(m.missions, { mission, seconds: 40 });
    return m;
  }

  it.each([
    ["lit, a mission runs", true, 1, "JACKPOT LIT 60,000"],
    ["lit, no mission", true, NO_MISSION, "JACKPOT LIT 60,000"],
    ["unlit, a mission runs", false, 1, "SHOOT AN ORBIT"],
    ["unlit, no mission: the mission line says it", false, NO_MISSION, ""],
  ])(
    "Double Dawn says what to shoot for as long as it is so: %s (12 D-28)",
    (_, lit, mission, text) => {
      const m = dawn(lit, mission);
      const { read, status } = watch(m);
      for (let age = 1000; age < 3000; age++) {
        m.multiball.startAge = age;
        m.src.step++;
        expect(read(), `age ${age}`).toBe(text);
      }
      expect(status.writes).toBe(1);
    },
  );

  it("without a mission SHOOT AN ORBIT stands in the mission line, and in no state in both", () => {
    for (const lit of [true, false]) {
      for (const mission of [NO_MISSION, 0, 1, 2, 3]) {
        const m = dawn(lit, mission);
        const cell = new CountingSink();
        const [other, status] = [new CountingSink(), new CountingSink()];
        const lines = { ...linesOf(m.missions), mission: cell };
        const view = new HudView(other, other, status, null, null, null, null, lines, m.multiball);
        view.update(m.src);
        const orbit = [status, cell].map(({ textContent }) => textContent === "SHOOT AN ORBIT");
        expect(orbit, `lit ${lit}, mission ${mission}`).toEqual(
          lit ? [false, false] : [mission !== NO_MISSION, mission === NO_MISSION],
        );
      }
    }
  });

  it("UI acceptance 21: every message with a clock covers the lasting text for its own time, and then it is back", () => {
    const covered: string[] = [];
    for (const { rank, text: over, lasts, put } of MESSAGES) {
      // Rank 2 belongs to game over. An orbit that lights the jackpot has a test of its own. In
      // First Light none of the two shows.
      if (lasts === 0 || rank === 2 || rank === 13 || over === "ALL JACKPOTS LIT") continue;
      for (const lit of [true, false]) {
        const m = dawn(lit);
        const { read, status } = watch(m);
        const text = lit ? "JACKPOT LIT 60,000" : "SHOOT AN ORBIT";
        expect(read()).toBe(text);
        for (let age = 0; age < lasts + 200; age++) {
          put(m, age);
          expect(read(), `${over} over ${text}, step ${age}`).toBe(age < lasts ? over : text);
        }
        expect(status.writes, over).toBe(3);
      }
      covered.push(over);
    }
    expect(covered).toHaveLength(19);
    expect(covered).toEqual(
      expect.arrayContaining([
        "BANK CLEARED 12,000",
        "SWEEP 5,000",
        "ORBIT 5,000",
        "TIME UP",
        "BACK TO ONE BALL",
      ]),
    );
  });

  it("after a relight JACKPOT LIT covers the ranks below 13 for 180 steps, and then stays without a second write (T-12-04)", () => {
    const m = dawn(false);
    const { read, status } = watch(m);
    expect(read()).toBe("SHOOT AN ORBIT");
    m.multiball.jackpotLit = true;
    for (let age = 0; age < 1000; age++) {
      m.multiball.relitAge = age;
      // The orbit that lit it, and a bank on the same step.
      m.targets.orbitAge = age;
      m.targets.clearAge = age < 180 ? age : -1;
      expect(read(), `step ${age}`).toBe("JACKPOT LIT 60,000");
      expect(status.writes, `step ${age}`).toBe(2);
    }
    // Behind those 180 steps an event is above it again.
    m.targets.clearAge = 0;
    expect(read()).toBe("BANK CLEARED 12,000");
  });

  it.each<[string, (m: Moment) => void, string]>([
    ["a ball is locked", (m) => void (m.multiball.phase = "locked"), "BALL LOCKED · LAUNCH"],
    [
      "the last chance",
      (m) => void Object.assign(m.multiball, { phase: "none", lastChance: true }),
      "JACKPOT · LAST CHANCE",
    ],
    ["one ball", (m) => void (m.multiball.phase = "none"), ""],
    ["a tilt", (m) => void (m.src.state = "tilted"), "TILT"],
    ["the tally", (m) => void Object.assign(m.src, { state: "bonus", bonusTotal: 8 }), "BONUS 8"],
    ["game over", (m) => void (m.src.state = "game-over"), "GAME OVER · PRESS ENTER"],
  ])("neither of the two lasting texts shows with %s (12 D-28)", (_, change, text) => {
    for (const lit of [true, false]) {
      for (const mission of [NO_MISSION, 1]) {
        const m = dawn(lit, mission);
        change(m);
        expect(shown(m), `lit ${lit}, mission ${mission}`).toBe(text);
      }
    }
  });

  /** First Light is lit, and a catch would start it, or do what `saucerUse` says. */
  function lit(saucerUse: SaucerUse = "firstLight", m = moment()): Moment {
    Object.assign(m.multiball, { saucerUse });
    m.multiball.firstLight.lit = true;
    m.missions.rank = MAX_RANK;
    return m;
  }

  it("UI acceptance 22: a lit First Light stands for as long as it is lit, and says whether a catch starts it (12 D-20)", () => {
    for (const [use, text] of [
      ["firstLight", "FIRST LIGHT AT SAUCER"],
      ["jackpot", "FIRST LIGHT WAITS"],
      ["lock", "FIRST LIGHT WAITS"],
      ["mission", "FIRST LIGHT WAITS"],
      ["plain", "FIRST LIGHT WAITS"],
    ] as const) {
      const m = lit(use);
      const { read, status } = watch(m);
      for (let i = 0; i < 1000; i++) {
        m.src.step++;
        expect(read(), use).toBe(text);
      }
      expect(status.writes).toBe(1);
      m.multiball.firstLight.lit = false;
      expect(read()).toBe("");
    }
  });

  it("UI acceptance 22: every message with a clock covers it for its own time, and then it is back", () => {
    let covered = 0;
    for (const { rank, text: over, lasts, put } of MESSAGES) {
      // Not after a game, and not in one text with itself: what is on is not lit.
      if (lasts === 0 || rank === 2 || over === "ALL JACKPOTS LIT") continue;
      // The put of these says that the catch would lock: LOCK LIT gives way else.
      const text = rank === 14 ? "FIRST LIGHT WAITS" : "FIRST LIGHT AT SAUCER";
      const m = lit(rank === 14 ? "lock" : "firstLight");
      const { read, status } = watch(m);
      expect(read()).toBe(text);
      for (let age = 0; age < lasts + 100; age++) {
        put(m, age);
        expect(read(), `${over} over ${text}, step ${age}`).toBe(age < lasts ? over : text);
      }
      expect(status.writes, over).toBe(3);
      covered++;
    }
    expect(covered).toBe(20);
  });

  it.each([
    ["jackpot lit, a mission runs", true, 1, "JACKPOT LIT 60,000"],
    ["jackpot unlit, a mission runs", false, 1, "SHOOT AN ORBIT"],
    ["jackpot lit, no mission", true, NO_MISSION, "FIRST LIGHT WAITS"],
    ["jackpot unlit, no mission", false, NO_MISSION, "FIRST LIGHT WAITS"],
  ])("Double Dawn with First Light lit: %s (12 D-20, D-28)", (_, jackpotLit, mission, text) => {
    const m = lit(jackpotLit ? "jackpot" : "plain", dawn(jackpotLit, mission));
    expect(shown(m)).toBe(text);
  });

  it("after the end its sum stands for 360 steps, and what follows the first one of a game for 180 more (UI acceptance 24)", () => {
    for (const [total, raised, want] of [
      [975_000, true, ["FIRST LIGHT 975,000", "MISSIONS PAY DOUBLE"]],
      [975_000, false, ["FIRST LIGHT 975,000", ""]],
      [0, true, ["FIRST LIGHT OVER", "MISSIONS PAY DOUBLE"]],
      [0, false, ["FIRST LIGHT OVER", ""]],
    ] as const) {
      const m = moment();
      const { read, status } = watch(m);
      Object.assign(m.multiball.firstLight, { total, raised });
      for (let age = 0; age < 700; age++) {
        m.multiball.firstLight.endAge = age;
        expect(read(), `age ${age}`).toBe(age < 360 ? want[0] : age < 540 ? want[1] : "");
      }
      expect(status.writes).toBe(raised ? 3 : 2);
    }
  });

  /**
   * What the line says from the step of an end on, step by step, each text with its steps.
   * `change` sets what else happens at that age.
   */
  function fromTheEnd(
    steps: number,
    change: (m: Moment, age: number) => void,
    { read, m } = endOf(true),
  ): [string, number][] {
    const said: [string, number][] = [];
    for (let age = 0; age < steps; age++) {
      m.multiball.firstLight.endAge = age;
      change(m, age);
      const text = read() ?? "";
      const last = said.at(-1);
      if (last?.[0] === text) last[1]++;
      else said.push([text, 1]);
    }
    return said;
  }

  /** A view that stays, over a First Light that has just ended. */
  function endOf(raised: boolean): ReturnType<typeof watch> & { m: Moment } {
    const m = moment();
    Object.assign(m.multiball.firstLight, { total: 975_000, raised, endAge: 0 });
    return { ...watch(m), m };
  }

  const SUM: [string, number] = ["FIRST LIGHT 975,000", 360];
  const DOUBLE: [string, number] = ["MISSIONS PAY DOUBLE", 180];

  it.each<[string, number, number, [string, number][]]>([
    ["from before its turn", 300, 500, [["WARNING", 200], DOUBLE]],
    ["on its first step", 360, 400, [["WARNING", 40], DOUBLE]],
    ["in the middle", 460, 500, [["MISSIONS PAY DOUBLE", 100], ["WARNING", 40], DOUBLE]],
    ["on its last step", 539, 600, [["MISSIONS PAY DOUBLE", 179], ["WARNING", 61], DOUBLE]],
    ["on the step after its last one", 540, 600, [DOUBLE, ["WARNING", 60]]],
    ["for ten seconds", 400, 1600, [["MISSIONS PAY DOUBLE", 40], ["WARNING", 1200], DOUBLE]],
  ])(
    "MISSIONS PAY DOUBLE that is covered %s stands for its whole time once (12-18, R1-IN-05)",
    (_, from, to, want) => {
      const said = fromTheEnd(2000, ({ src }, age) => void (src.warning = age >= from && age < to));
      const sum: [string, number] = [SUM[0], Math.min(from, 360)];
      expect(said).toEqual([sum, ...want, ["", expect.any(Number)]]);
    },
  );

  it("MISSIONS PAY DOUBLE starts again as often as something covers it, and says nothing in between", () => {
    const said = fromTheEnd(1200, ({ src }, age) => {
      src.warning = [450, 600, 770].some((from) => age >= from && age < from + 20);
    });
    expect(said).toEqual([
      SUM,
      ["MISSIONS PAY DOUBLE", 90],
      ["WARNING", 20],
      ["MISSIONS PAY DOUBLE", 130],
      ["WARNING", 20],
      ["MISSIONS PAY DOUBLE", 150],
      ["WARNING", 20],
      DOUBLE,
      ["", expect.any(Number)],
    ]);
  });

  it.each([
    ["read", 700],
    ["on the line", 450],
    ["not shown yet", 100],
  ])(
    "a catch for a second First Light ends it, the first one's text being %s, and the second one has none",
    (_, caught) => {
      const view = endOf(true);
      fromTheEnd(caught, () => {}, view);
      // What the catch does (`first-light.test.ts`), and the time until its end.
      const { firstLight } = view.m.multiball;
      Object.assign(firstLight, { endAge: -1, total: 0, raised: false, on: true });
      for (let i = 0; i < 600; i++) expect(view.read()).toBe("");
      Object.assign(firstLight, { total: 975_000, on: false });
      expect(fromTheEnd(1500, () => {}, view)).toEqual([SUM, ["", 1140]]);
    },
  );

  it("read to its end in one game, it comes again after the First Light of the next one", () => {
    const view = endOf(true);
    const { firstLight } = view.m.multiball;
    const want = [SUM, DOUBLE, ["", 60]];
    expect(fromTheEnd(600, () => {}, view)).toEqual(want);
    // What game over and the next start do (`first-light.test.ts`), and then its own First Light.
    Object.assign(firstLight, { endAge: -1, total: 0, raised: false });
    expect(view.read()).toBe("");
    Object.assign(firstLight, { total: 975_000, raised: true });
    expect(fromTheEnd(600, () => {}, view)).toEqual(want);
  });

  it("in First Light the line says nothing of a lit or unlit jackpot, although the rules call it lit (12 D-28)", () => {
    for (const jackpotLit of [true, false]) {
      for (const mission of [NO_MISSION, 1]) {
        // As after a relight and after a start of Double Dawn, which First Light has neither of.
        for (const ages of [{}, { relitAge: 10 }, { startAge: 200 }]) {
          const m = dawn(jackpotLit, mission);
          Object.assign(m.multiball, { startAge: -1, jackpotValue: 75_000, ...ages });
          Object.assign(m.multiball.firstLight, { on: true, counts: true, seconds: 30 });
          expect(shown(m)).toBe("");
          // From the step of the end on they are back.
          m.multiball.firstLight.on = false;
          const text = mission === 1 ? "SHOOT AN ORBIT" : "";
          expect(shown(m)).toBe(jackpotLit ? "JACKPOT LIT 75,000" : text);
        }
      }
    }
  });

  it("while a catch starts First Light LOCK LIT gives way, and the two about its progress stay (12 D-02)", () => {
    for (const [lockLit, firstLock, text] of [
      [true, true, "LOCK LIT AT THE SAUCER"],
      [true, false, "LOCK LIT AT THE SAUCER"],
      [false, true, "LOCK: 1 MORE TARGET"],
      [false, false, "LOCK NEEDS 1 MORE BANK"],
    ] as const) {
      const m = lit();
      const { read } = watch(m);
      Object.assign(m.multiball, { lockLit, firstLock });
      const until = lockLit ? 0 : 360;
      for (let age = 0; age < 400; age++) {
        Object.assign(m.multiball, { lockAge: age });
        expect(read(), `${text}, step ${age}`).toBe(age < until ? text : "FIRST LIGHT AT SAUCER");
        // The bank that lit it shows as ever.
        m.targets.clearAge = 0;
        expect(read()).toBe(age < until ? text : "BANK CLEARED 12,000");
        m.targets.clearAge = -1;
      }
      // First Light waits, so the catch would lock: the text is there as before.
      Object.assign(m.multiball, { lockAge: 0, saucerUse: "lock" });
      expect(read()).toBe(text);
    }
  });

  it("a tilt, the tally, game over and attract say nothing of a lit First Light, although the rank stands", () => {
    for (const use of ["firstLight", "plain"] as const) {
      const states = [
        [{ state: "tilted" }, "TILT"],
        [{ state: "bonus", bonusForfeit: true }, "TILT · NO BONUS"],
        [{ state: "bonus", bonusTotal: 8000 }, "BONUS 8,000"],
        [{ state: "game-over" }, "GAME OVER · PRESS ENTER"],
        [{ state: "game-over", played: false }, "PRESS ENTER TO START"],
      ] as const;
      for (const [state, text] of states) {
        const m = lit(use);
        Object.assign(m.src, state);
        expect(shown(m)).toBe(text);
      }
    }
  });

  it("a warning on the step of a mission start shows for its 120 steps, then the start for its last 60 (11 D-38)", () => {
    const { src, targets, missions } = moment();
    const status = new CountingSink();
    const sink = new CountingSink();
    const view = new HudView(sink, sink, status, null, null, null, targets, linesOf(missions));
    missions.mission = 0;
    const steps = { WARNING: 0, "HIT 10 BUMPERS": 0, "": 0 };
    for (let age = 0; age < 300; age++) {
      missions.startAge = age;
      src.warning = age < WARNING_FLASH_STEPS;
      view.update(src);
      const text = age < 120 ? "WARNING" : age < 180 ? "HIT 10 BUMPERS" : "";
      expect(status.textContent, `step ${age}`).toBe(text);
      steps[text]++;
    }
    expect(steps).toEqual({ WARNING: 120, "HIT 10 BUMPERS": 60, "": 120 });
    expect(status.writes).toBe(3);
  });

  it("a newer SKILL SHOT covers BALL SAVED, and both cover a cleared bank", () => {
    const m = moment();
    m.targets.clearAge = 0;
    Object.assign(m.src, { saveCount: 1, saveStep: 4900, skillCount: 1, skillValue: 5000 });
    m.src.skillStep = 4901;
    expect(shown(m)).toBe("SKILL SHOT 5,000");
    m.src.skillStep = 4899;
    expect(shown(m)).toBe("BALL SAVED");
  });

  it.each([
    ["clearAge", "BANK CLEARED 12,000"],
    ["sweepAge", "SWEEP 5,000"],
  ] as const)("by its %s, %s shows for exactly 180 steps and is written once", (age, text) => {
    const { src, targets } = moment();
    const status = new CountingSink();
    const sink = new CountingSink();
    const view = new HudView(sink, sink, status, null, null, null, targets);
    view.update(src);
    targets.sweepValue = SWEEP_TWO_POINTS;
    let steps = 0;
    for (let n = 0; n < 400; n++) {
      src.step += 7; // the session's clock has no say in it
      targets[age] = n;
      view.update(src);
      expect(status.textContent, `age ${n}`).toBe(n < STATUS_TRANSIENT_STEPS ? text : "");
      if (status.textContent !== "") steps++;
    }
    expect(steps).toBe(180);
    expect(status.writes).toBe(3); // empty, the text, empty again
  });

  it("is gone with the ball, and never shows outside play", () => {
    for (const state of ["game-over", "bonus", "tilted"] as const) {
      const m = moment();
      Object.assign(m.targets, { clearAge: 5, sweepAge: 5, sweepValue: 5000, orbitAge: 5 });
      m.src.state = state;
      expect(shown(m), state).not.toMatch(/BANK|SWEEP|ORBIT/);
    }
    // The rules set the ages to -1 when the ball is lost. The value stays.
    const m = moment();
    m.targets.sweepValue = 5000;
    expect(shown(m)).toBe("");
  });

  it("no text of the missions is longer than 20 characters, whatever a code can carry", () => {
    expect(MISSIONS.map((_, m) => statusText("missionStarted", m))).toEqual([
      "HIT 10 BUMPERS",
      "MAKE 15 SPINS",
      "DROP 2 TARGETS",
      "SHOOT 3 ORBITS",
    ]);
    const awards = MISSIONS.map((_, done) => MISSION_POINTS + done * MISSION_STEP_POINTS);
    expect(awards.map((points) => statusText("missionDone", points))).toEqual([
      "MISSION DONE 50,000",
      "MISSION DONE 75,000",
      "MISSION DONE 100,000",
      "MISSION DONE 125,000",
    ]);
    expect([2, 3, 4, 5].map((rank) => statusText("rankUp", rank))).toEqual([
      "RANK UP WICKHAND",
      "RANK UP LAMPWRIGHT",
      "RANK UP SKYKEEPER",
      "RANK UP DAWNWARDEN",
    ]);
    expect(statusText("missionTimeUp", 0)).toBe("TIME UP");
    // Numbers that name nothing.
    for (const n of [-1, 0, 6, 1.5]) expect(statusText("rankUp", n)).toBe("");
    for (const n of [-1, 4, 1.5]) expect(statusText("missionStarted", n)).toBe("");
  });

  it("UI acceptance 9: the start message covers a completion, a save and a skill shot, and each shows what is left of it", () => {
    const m = moment();
    const { src, missions } = m;
    Object.assign(missions, { mission: 1, award: 75_000, promoted: true, rank: 3 });
    const texts: string[] = [];
    // The completion is 60 steps older than the start, the save 90 younger, the skill shot 100.
    for (let age = 0; age < 500; age++) {
      Object.assign(missions, { startAge: age, completionAge: age + 60 });
      Object.assign(src, { step: 5000 + age });
      if (age >= 90) Object.assign(src, { saveCount: 1, saveStep: 5090 });
      if (age >= 100) Object.assign(src, { skillCount: 1, skillStep: 5100, skillValue: 5000 });
      const text = shown(m) ?? "";
      if (!texts.at(-1)?.startsWith(`${text}:`)) texts.push(`${text}:${age}`);
    }
    expect(texts).toEqual(["MAKE 15 SPINS:0", "RANK UP LAMPWRIGHT:180", ":300"]);
    // The save and the skill shot, with no completion in the way.
    Object.assign(missions, { startAge: 180, completionAge: -1 });
    Object.assign(src, { step: 5180, saveStep: 5110, skillStep: 5100 });
    expect(shown(m)).toBe("BALL SAVED");
    src.step = 5290;
    expect(shown(m)).toBe("");
    Object.assign(src, { step: 5279, saveStep: -1 });
    expect(shown(m)).toBe("SKILL SHOT 5,000");
  });

  it("a completion shows for 180 steps, and only a promotion for 180 more, each written once", () => {
    for (const state of ["playing", "bonus"] as const) {
      for (const promoted of [true, false]) {
        const { src, targets, missions } = moment();
        Object.assign(src, { state, bonusTotal: 8000 });
        const status = new CountingSink();
        const sink = new CountingSink();
        const lines = linesOf(missions);
        const view = new HudView(sink, sink, status, null, null, null, targets, lines);
        Object.assign(missions, { award: 50_000, promoted, rank: 2 });
        const after = state === "bonus" ? "BONUS 8,000" : "";
        for (let age = 0; age < 400; age++) {
          missions.completionAge = age;
          view.update(src);
          const text =
            age < 180 ? "MISSION DONE 50,000" : promoted && age < 360 ? "RANK UP WICKHAND" : after;
          expect(status.textContent, `${state}, age ${age}`).toBe(text);
        }
        expect(status.writes).toBe(promoted ? 3 : 2);
      }
    }
  });

  it("a tilt, its forfeit and game over hide all four, and the tally those that end with the ball", () => {
    const m = moment();
    const { src, missions } = m;
    Object.assign(missions, { mission: 0, startAge: 5, timeOutAge: 5 });
    src.state = "bonus";
    expect(shown(m)).toBe("BONUS 0");
    Object.assign(missions, { completionAge: 5, award: 50_000 });
    src.bonusForfeit = true;
    expect(shown(m)).toBe("TILT · NO BONUS");
    src.state = "tilted";
    expect(shown(m)).toBe("TILT");
    src.state = "game-over";
    expect(shown(m)).toBe("GAME OVER · PRESS ENTER");
  });

  it("the instruction goes with its mission: once that is over, nothing asks for its hits", () => {
    const m = moment();
    Object.assign(m.missions, { mission: 0, startAge: 100 });
    expect(shown(m)).toBe("HIT 10 BUMPERS");
    Object.assign(m.missions, { mission: NO_MISSION, completionAge: 0, award: 50_000 });
    expect(shown(m)).toBe("MISSION DONE 50,000");
  });

  it("a sweep that clears the bank shows the bank, then what is left of its own 180 steps", () => {
    const m = moment();
    Object.assign(m.targets, { clearAge: 179, sweepAge: 120, sweepValue: 5000 });
    expect(shown(m)).toBe("BANK CLEARED 12,000");
    Object.assign(m.targets, { clearAge: 180, sweepAge: 121 });
    expect(shown(m)).toBe("SWEEP 5,000");
    Object.assign(m.targets, { clearAge: 239, sweepAge: 180 });
    expect(shown(m)).toBe("");
  });

  it("would read SWEEP 10,000 for a sweep of three, 12 characters, which three targets never show", () => {
    const m = moment();
    Object.assign(m.targets, { sweepAge: 0, sweepValue: 10_000 });
    expect(shown(m)).toBe("SWEEP 10,000");
    expect(shown(m)).toHaveLength(12);
    // In the game the third target of a sweep always clears the bank too.
    m.targets.clearAge = 0;
    expect(shown(m)).toBe("BANK CLEARED 12,000");
  });
});

describe("HudView bar hint ready flag (06.4.1.1 D-01, D-03)", () => {
  it("marks the hint data-ready while playing on the plunger with no status, and clears it on launch (D-01)", () => {
    const hint = new FakeAttrSink();
    const view = new HudView(
      new CountingSink(),
      new CountingSink(),
      new CountingSink(),
      null,
      null,
      hint,
    );
    const src = new FakeSource();
    src.state = "playing";
    src.ball = 1;
    src.onPlunger = true;
    view.update(src);
    expect(hint.attrs.get(HINT_READY_ATTR)).toBe("true");
    src.onPlunger = false;
    view.update(src);
    expect(hint.attrs.get(HINT_READY_ATTR)).toBeUndefined();
  });

  /** A view with a hint sink over a source playing ball 1, not yet updated. */
  function hintRig(): { view: HudView; hint: FakeAttrSink; src: FakeSource } {
    const hint = new FakeAttrSink();
    const view = new HudView(
      new CountingSink(),
      new CountingSink(),
      new CountingSink(),
      null,
      null,
      hint,
    );
    const src = new FakeSource();
    src.state = "playing";
    src.ball = 1;
    src.played = true;
    src.step = 100;
    return { view, hint, src };
  }

  it.each([
    // state, warning, onPlunger, expected data-ready
    ["playing", false, true, "true"],
    ["playing", true, true, undefined], // WARNING wins
    ["playing", false, false, undefined], // launched
    ["tilted", false, true, undefined],
    ["bonus", false, true, undefined],
    ["game-over", false, true, undefined],
  ] as const)(
    "%s warning=%s onPlunger=%s -> data-ready %s (D-01, D-03: the status always wins)",
    (state, warning, onPlunger, want) => {
      const { view, hint, src } = hintRig();
      src.state = state;
      src.warning = warning;
      src.onPlunger = onPlunger;
      view.update(src);
      expect(hint.attrs.get(HINT_READY_ATTR)).toBe(want);
    },
  );

  it("BALL SAVED hides the hint on the plunger until its window ends (D-03)", () => {
    const { view, hint, src } = hintRig();
    src.onPlunger = true;
    src.saveCount = 1;
    src.saveStep = src.step;
    view.update(src);
    expect(hint.attrs.get(HINT_READY_ATTR)).toBeUndefined();
    src.step = src.saveStep + STATUS_TRANSIENT_STEPS;
    view.update(src);
    expect(hint.attrs.get(HINT_READY_ATTR)).toBe("true");
  });

  it("SKILL SHOT hides the hint on the plunger until its window ends (D-03)", () => {
    const { view, hint, src } = hintRig();
    src.onPlunger = true;
    src.skillCount = 1;
    src.skillValue = 5000;
    src.skillStep = src.step;
    view.update(src);
    expect(hint.attrs.get(HINT_READY_ATTR)).toBeUndefined();
    src.step = src.skillStep + STATUS_TRANSIENT_STEPS;
    view.update(src);
    expect(hint.attrs.get(HINT_READY_ATTR)).toBe("true");
  });

  it.each([
    ["none", "true"],
    ["locked", undefined],
    ["running", undefined],
  ] as const)(
    "in the phase %s of the multiball data-ready is %s (11 D-15, D-43)",
    (phase, want) => {
      const hint = new FakeAttrSink();
      const multiball = new FakeMultiball();
      const sink = new CountingSink();
      const view = new HudView(sink, sink, sink, null, null, hint, null, null, multiball);
      const src = new FakeSource();
      Object.assign(src, { state: "playing", ball: 1, played: true, onPlunger: true });
      multiball.phase = phase;
      view.update(src);
      expect(hint.attrs.get(HINT_READY_ATTR)).toBe(want);
    },
  );

  it("write-on-change: unchanged inputs add no hint write (D-03)", () => {
    const { view, hint, src } = hintRig();
    src.onPlunger = true;
    view.update(src);
    const calls = hint.calls;
    for (let i = 0; i < 10; i++) {
      src.step++;
      view.update(src);
    }
    expect(hint.calls).toBe(calls);
    expect(hint.attrs.get(HINT_READY_ATTR)).toBe("true");
  });

  it("shows on every serve with no latch, one write per change (D-01, D-04)", () => {
    const { view, hint, src } = hintRig();
    // Ball 1 served: resting on the plunger.
    src.onPlunger = true;
    view.update(src);
    expect(hint.attrs.get(HINT_READY_ATTR)).toBe("true");
    let calls = hint.calls;
    // Each transition is followed by a steady frame, which must not write.
    const expectWrite = (want: string | undefined): void => {
      view.update(src);
      src.step++;
      view.update(src);
      expect(hint.calls).toBe(calls + 1);
      expect(hint.attrs.get(HINT_READY_ATTR)).toBe(want);
      calls = hint.calls;
    };
    // Launch: the ball leaves the zone.
    src.onPlunger = false;
    expectWrite(undefined);
    // A weak plunge falls back to rest.
    src.onPlunger = true;
    expectWrite("true");
    // Launch again and drain into the bonus tally (no ball in play).
    src.onPlunger = false;
    src.state = "bonus";
    src.bonusTotal = 8000;
    expectWrite(undefined);
    // Ball 2 served.
    src.state = "playing";
    src.ball = 2;
    src.onPlunger = true;
    expectWrite("true");
    // Ball 2 drains into another bonus tally.
    src.state = "bonus";
    src.onPlunger = false;
    expectWrite(undefined);
    // Ball 3 served.
    src.state = "playing";
    src.ball = 3;
    src.onPlunger = true;
    expectWrite("true");
  });
});

describe("rank line and mission line (10 D-17, D-19, MISS-03, MISS-06, RANK-02)", () => {
  const IN_GAME = ["playing", "tilted", "bonus"] as const;

  /** A view over all cells, and what stands in the two lines after an update. */
  function makeLines() {
    const src = new FakeSource();
    const missions = new FakeMissions();
    const other = new CountingSink();
    const ball = new CountingSink();
    const best = new CountingSink();
    const rank = new CountingSink();
    const bestRank = new CountingSink();
    const mission = new CountingSink();
    const count = new CountingSink();
    const time = new CountingSink();
    const timeAttr = new FakeAttrSink();
    const lines = { missions, rank, bestRank, mission, count, time, timeAttr };
    const multiball = new FakeMultiball();
    const view = new HudView(other, ball, other, best, null, null, null, lines, multiball);
    const cells = [rank, ball, bestRank, mission, best, count, time];
    /** Ball or best rank, and mission or high score: each two share a cell, and one is empty. */
    const shared = (a: CountingSink, b: CountingSink): string => {
      const [x, y] = [a.textContent ?? "?", b.textContent ?? "?"];
      expect(x === "" || y === "", `"${x}" and "${y}" in one cell`).toBe(true);
      return x + y;
    };
    const shown = (): (string | null)[] => {
      view.update(src);
      return [
        rank.textContent,
        shared(ball, bestRank),
        shared(mission, best),
        count.textContent,
        time.textContent,
      ];
    };
    const writes = (): number => cells.reduce((n, c) => n + c.writes, timeAttr.calls);
    const low = (): string | undefined => timeAttr.attrs.get("data-low");
    const frozen = (): string | undefined => timeAttr.attrs.get("data-frozen");
    const cellsOf = { rank, bestRank, mission, count, time };
    return { src, missions, multiball, view, shown, writes, low, frozen, ...cellsOf };
  }

  const RUNNING = { mission: 2, progress: 1, seconds: 31 };
  const PLAY = { state: "playing", ball: 1, played: true, best: 48_250 } as const;
  const OVER = { state: "game-over", played: true, best: 48_250 } as const;

  /** The rows of the UI contract, "What each state shows": state, session, missions, cells. */
  const STATES: readonly [string, Partial<FakeSource>, Partial<FakeMissions>, string[]][] = [
    [
      "before the first game",
      { state: "game-over", best: 48_250 },
      { rank: 0, bestRank: 4 },
      ["", "BEST SKYKEEPER", "HIGH SCORE 48,250", "", ""],
    ],
    [
      "on the plunger",
      { ...PLAY, onPlunger: true },
      { bestRank: 4 },
      ["RANK STOWAWAY", "BALL 1 / 3", "SHOOT THE SAUCER", "", ""],
    ],
    [
      "play, no mission",
      { ...PLAY },
      { bestRank: 4 },
      ["RANK STOWAWAY", "BALL 1 / 3", "SHOOT THE SAUCER", "", ""],
    ],
    [
      "a mission starts",
      { ...PLAY },
      { mission: 2, seconds: 40 },
      ["RANK STOWAWAY", "BALL 1 / 3", "CLEAR THE SHUTTERS", "0/2", "40s"],
    ],
    [
      "a mission runs",
      { ...PLAY },
      RUNNING,
      ["RANK STOWAWAY", "BALL 1 / 3", "CLEAR THE SHUTTERS", "1/2", "31s"],
    ],
    [
      "the last 5 s",
      { ...PLAY },
      { ...RUNNING, seconds: 5 },
      ["RANK STOWAWAY", "BALL 1 / 3", "CLEAR THE SHUTTERS", "1/2", "5s"],
    ],
    [
      "the grace",
      { ...PLAY },
      { ...RUNNING, seconds: 0 },
      ["RANK STOWAWAY", "BALL 1 / 3", "CLEAR THE SHUTTERS", "1/2", "0s"],
    ],
    [
      "a mission with the ball on the plunger",
      { ...PLAY, onPlunger: true },
      RUNNING,
      ["RANK STOWAWAY", "BALL 1 / 3", "CLEAR THE SHUTTERS", "1/2", "31s"],
    ],
    [
      "tilt",
      { ...PLAY, state: "tilted" },
      { bestRank: 4 },
      ["RANK STOWAWAY", "BALL 1 / 3", "", "", ""],
    ],
    [
      "tally",
      { ...PLAY, state: "bonus" },
      { rank: 2, bestRank: 4 },
      ["RANK WICKHAND", "BALL 1 / 3", "", "", ""],
    ],
    [
      "game over",
      { ...OVER },
      { rank: 2, bestRank: 4 },
      ["WICKHAND", "BEST SKYKEEPER", "HIGH SCORE 48,250", "", ""],
    ],
  ];

  it.each(STATES)("UI acceptance 6: %s", (_, session, rules, cells) => {
    const { src, missions, shown } = makeLines();
    Object.assign(src, session);
    Object.assign(missions, rules);
    expect(shown()).toEqual(cells);
  });

  it("UI acceptance 6: from each state to each other one, no text of the first is left over", () => {
    expect(STATES).toHaveLength(11);
    for (const [from, session, rules] of STATES) {
      for (const [to, nextSession, nextRules, cells] of STATES) {
        const { src, missions, shown } = makeLines();
        Object.assign(src, session);
        Object.assign(missions, rules);
        shown();
        Object.assign(src, new FakeSource(), nextSession);
        Object.assign(missions, new FakeMissions(), nextRules);
        expect(shown(), `${from}, then ${to}`).toEqual(cells);
      }
    }
  });

  it("names the five ranks, after RANK in a game and alone after it", () => {
    const names = ["STOWAWAY", "WICKHAND", "LAMPWRIGHT", "SKYKEEPER", "DAWNWARDEN"];
    expect(RANK_NAMES).toEqual(names);
    expect(RANK_NAMES).toHaveLength(MAX_RANK);
    names.forEach((name, i) => {
      for (const state of IN_GAME) expect(rankText(state, i + 1)).toBe(`RANK ${name}`);
      expect(rankText("game-over", i + 1)).toBe(name);
    });
  });

  it("names the best rank outside a game only, and only one above Stowaway", () => {
    expect([1, 2, 3, 4, 5].map((best) => bestRankText("game-over", best))).toEqual([
      "",
      "BEST WICKHAND",
      "BEST LAMPWRIGHT",
      "BEST SKYKEEPER",
      "BEST DAWNWARDEN",
    ]);
    for (const state of IN_GAME) expect(bestRankText(state, 4)).toBe("");
  });

  it("shows both ranks after a game, also when they are equal", () => {
    const { src, missions, shown } = makeLines();
    Object.assign(src, OVER);
    Object.assign(missions, { rank: 3, bestRank: 3 });
    expect(shown().slice(0, 2)).toEqual(["LAMPWRIGHT", "BEST LAMPWRIGHT"]);
  });

  it("with nothing stored, every cell is empty before the first game", () => {
    const { missions, shown } = makeLines();
    missions.rank = 0;
    expect(shown()).toEqual(["", "", "", "", ""]);
  });

  it.each([0, -1, MAX_RANK + 1, 1.5, Number.NaN])("rank %d has no text (T-10-13)", (rank) => {
    for (const state of [...IN_GAME, "game-over"] as const) {
      expect(rankText(state, rank)).toBe("");
      expect(bestRankText(state, rank)).toBe("");
    }
  });

  it("names the four missions in the order of the rules, with progress, goal and time", () => {
    expect(MISSION_NAMES).toEqual([
      "STOKE THE COILS",
      "CRANK THE DYNAMO",
      "CLEAR THE SHUTTERS",
      "TRACE THE CABLE",
    ]);
    expect(MISSIONS.map((_, m) => missionText("playing", 1, m))).toEqual(MISSION_NAMES);
    expect(MISSIONS.map((_, m) => missionCountText(m, 1))).toEqual(["1/10", "1/15", "1/2", "1/3"]);
    expect([40, 9, 0].map((s) => missionTimeText(0, s))).toEqual(["40s", "9s", "0s"]);
  });

  it("reads SHOOT THE SAUCER while playing without a mission, and nothing outside play", () => {
    expect(missionText("playing", 1, NO_MISSION)).toBe("SHOOT THE SAUCER");
    for (const state of ["tilted", "bonus", "game-over"] as const) {
      expect(missionText(state, 1, NO_MISSION)).toBe("");
      expect(missionText(state, 1, 0)).toBe("");
    }
    // Rank 0: the mission rules are off, so the saucer starts nothing.
    expect(missionText("playing", 0, NO_MISSION)).toBe("");
    // With two balls it is not always the saucer (11-UI-SPEC, "Mission line").
    expect(missionText("playing", 1, NO_MISSION, "launch")).toBe("LAUNCH THE BALL");
    expect(missionText("playing", 1, NO_MISSION, "orbit")).toBe("SHOOT AN ORBIT");
    expect(missionText("playing", 1, 0, "orbit")).toBe("STOKE THE COILS");
    expect(missionText("tilted", 1, NO_MISSION, "launch")).toBe("");
    // A number that is no mission never becomes an "undefined" on the page.
    for (const none of [NO_MISSION, MISSIONS.length]) {
      expect(missionText("playing", 1, none)).toBe("SHOOT THE SAUCER");
      expect(missionCountText(none, 3)).toBe("");
      expect(missionTimeText(none, 3)).toBe("");
    }
  });

  it.each([
    ["before the lock", "none", false, "SHOOT THE SAUCER"],
    ["in the last chance", "none", true, "SHOOT THE SAUCER"],
    ["with a ball locked", "locked", false, "LAUNCH THE BALL"],
    ["in Double Dawn with the jackpot lit", "running", true, "SHOOT THE SAUCER"],
    ["in Double Dawn without it", "running", false, "SHOOT AN ORBIT"],
  ] as const)("UI acceptance 17: %s it reads as in the contract", (_, phase, jackpotLit, text) => {
    const { src, missions, multiball, shown } = makeLines();
    Object.assign(src, PLAY);
    Object.assign(multiball, { phase, jackpotLit });
    expect(shown().slice(2)).toEqual([text, "", ""]);
    // A mission that runs keeps its name, count and time, and none of these goes over a tally.
    Object.assign(missions, RUNNING);
    expect(shown().slice(2)).toEqual(["CLEAR THE SHUTTERS", "1/2", "31s"]);
    Object.assign(missions, { mission: NO_MISSION });
    for (const state of ["tilted", "bonus"] as const) {
      src.state = state;
      expect(shown().slice(2)).toEqual(["", "", ""]);
    }
  });

  it("writes the call once for each change, and never behind the name of a mission", () => {
    const { src, missions, multiball, view, mission } = makeLines();
    Object.assign(src, PLAY);
    const steps: [Partial<FakeMultiball>, number, number][] = [
      [{}, NO_MISSION, 1],
      [{ phase: "locked" }, NO_MISSION, 2],
      [{ phase: "running", jackpotLit: true }, NO_MISSION, 3],
      [{ jackpotLit: false }, NO_MISSION, 4],
      [{}, 0, 5],
      [{ jackpotLit: true }, 0, 5],
      [{ phase: "none", jackpotLit: false }, 0, 5],
      [{}, NO_MISSION, 6],
    ];
    for (const [rules, number, writes] of steps) {
      Object.assign(multiball, rules);
      missions.mission = number;
      for (let i = 0; i < 5; i++) view.update(src);
      expect(mission.writes).toBe(writes);
    }
  });

  it("UI acceptance 8: data-low is set exactly from 5 s down to the end of the mission", () => {
    const rig = makeLines();
    Object.assign(rig.src, PLAY);
    expect(MISSION_LAST_SECONDS).toBe(5);
    rig.shown();
    // Without a mission the seconds are 0 too, and nothing is low.
    expect([rig.missions.seconds, rig.low()]).toEqual([0, undefined]);
    for (let seconds = 40; seconds >= 0; seconds--) {
      Object.assign(rig.missions, { mission: 0, seconds });
      expect(rig.shown()[4]).toBe(`${seconds}s`);
      expect(rig.low(), `${seconds} s`).toBe(seconds <= 5 ? "true" : undefined);
    }
    // A catch in the grace starts the next mission at 40 s.
    Object.assign(rig.missions, { mission: 1, seconds: 40 });
    rig.shown();
    expect(rig.low()).toBeUndefined();
    for (const end of [{ mission: NO_MISSION, seconds: 0 }, { mission: 1 }]) {
      Object.assign(rig.missions, { mission: 1, seconds: 3 });
      rig.src.state = "playing";
      rig.shown();
      expect(rig.low()).toBe("true");
      // Once by the rules, once by a state in which the line is empty.
      Object.assign(rig.missions, end);
      if (end.mission === 1) rig.src.state = "tilted";
      rig.shown();
      expect(rig.low()).toBeUndefined();
    }
  });

  it("UI acceptance 17: data-frozen from the lock to the end of multiball, never beside data-low", () => {
    const { src, missions, multiball, shown, low, frozen, writes } = makeLines();
    Object.assign(src, PLAY);
    Object.assign(missions, { mission: 1, seconds: 3 });
    /** What the time shows: its text, low and frozen. */
    const time = (): unknown[] => [shown()[4], low(), frozen()];
    expect(time()).toEqual(["3s", "true", undefined]);
    // The rules give it at least 10 s on the step of the lock.
    Object.assign(multiball, { phase: "locked" });
    missions.seconds = 10;
    expect(time()).toEqual(["10s", undefined, "true"]);
    Object.assign(multiball, { phase: "running", jackpotLit: true });
    const before = writes();
    expect(time()).toEqual(["10s", undefined, "true"]);
    expect(writes()).toBe(before);
    // Not even if the rules left it less.
    missions.seconds = 2;
    expect(time()).toEqual(["2s", undefined, "true"]);
    Object.assign(multiball, { phase: "none", lastChance: true });
    expect(time()).toEqual(["2s", "true", undefined]);

    // Without a mission too, and in no state but play.
    for (const phase of ["locked", "running"] as const) {
      for (const mission of [NO_MISSION, 1]) {
        for (const state of ["playing", "tilted", "bonus", "game-over"] as const) {
          Object.assign(multiball, { phase });
          Object.assign(missions, { mission });
          src.state = "playing";
          shown();
          expect(frozen()).toBe("true");
          src.state = state;
          shown();
          const want = state === "playing" ? "true" : undefined;
          expect([low(), frozen()], `${phase}, ${state}`).toEqual([undefined, want]);
        }
      }
    }
  });

  describe("First Light in the mission line (UI acceptance 20, 12 D-22)", () => {
    /** The rig in First Light: held, with the clock standing at 45 s. */
    function inFirstLight() {
      const rig = makeLines();
      Object.assign(rig.src, PLAY);
      Object.assign(rig.missions, { rank: MAX_RANK });
      const { firstLight } = rig.multiball;
      Object.assign(rig.multiball, { phase: "locked" });
      Object.assign(firstLight, { on: true, seconds: 45 });
      /** The three cells, then low and frozen. */
      const line = (): unknown[] => [...rig.shown().slice(2), rig.low(), rig.frozen()];
      return { ...rig, firstLight, line };
    }

    it("held, running, in its last seconds, in the grace, and while no ball is in play", () => {
      const { multiball, firstLight, line } = inFirstLight();
      expect(line()).toEqual(["FIRST LIGHT", "0 JACKPOTS", "45s", undefined, "true"]);
      Object.assign(multiball, { phase: "running", jackpotLit: true });
      firstLight.counts = true;
      expect(line()).toEqual(["FIRST LIGHT", "0 JACKPOTS", "45s", undefined, undefined]);
      for (let seconds = 44; seconds >= 0; seconds--) {
        firstLight.seconds = seconds;
        const low = seconds <= 5 ? "true" : undefined;
        expect(line()).toEqual(["FIRST LIGHT", "0 JACKPOTS", `${seconds}s`, low, undefined]);
        // Both balls are gone: the clock stands, and is not urgent.
        firstLight.counts = false;
        expect(line()).toEqual(["FIRST LIGHT", "0 JACKPOTS", `${seconds}s`, undefined, "true"]);
        firstLight.counts = true;
      }
      // The end: an ordinary Double Dawn with a dark jackpot, whose time stands as ever.
      Object.assign(firstLight, { on: false, counts: false, endAge: 0 });
      multiball.jackpotLit = false;
      expect(line()).toEqual(["SHOOT AN ORBIT", "", "", undefined, "true"]);
    });

    it.each([
      [0, "0 JACKPOTS"],
      [1, "1 JACKPOT"],
      [2, "2 JACKPOTS"],
      [13, "13 JACKPOTS"],
      [99, "99 JACKPOTS"],
      [100, "99 JACKPOTS"],
      [120, "99 JACKPOTS"],
    ])("%d jackpots read %j (UI acceptance 20)", (jackpots, text) => {
      const { firstLight, line, count } = inFirstLight();
      line();
      firstLight.jackpots = jackpots;
      expect(line()[1]).toBe(text);
      // Above 99 nothing changes, so nothing is written.
      const { writes } = count;
      firstLight.jackpots = Math.max(jackpots, 99) + 1;
      line();
      expect(count.writes - writes).toBe(jackpots < 99 ? 1 : 0);
    });

    it("leaves no text of a mission behind, and a mission none of it, also with the same numbers", () => {
      const { missions, multiball, firstLight, line, src } = inFirstLight();
      const shutters = { mission: 2, progress: 1, seconds: 45 };
      firstLight.jackpots = 1;
      const [on, off] = [
        ["FIRST LIGHT", "1 JACKPOT", "45s", undefined, "true"],
        ["CLEAR THE SHUTTERS", "1/2", "45s", undefined, undefined],
      ];
      for (let i = 0; i < 2; i++) {
        Object.assign(missions, { mission: NO_MISSION, progress: 0, seconds: 0 });
        multiball.phase = "locked";
        firstLight.on = true;
        expect(line()).toEqual(on);
        Object.assign(missions, shutters);
        multiball.phase = "none";
        firstLight.on = false;
        expect(line()).toEqual(off);
      }
      // A tilt and the tally: empty, and without a mark on the time.
      for (const state of ["tilted", "bonus", "game-over"] as const) {
        Object.assign(missions, { mission: NO_MISSION });
        Object.assign(multiball, { phase: "locked" });
        firstLight.on = true;
        src.state = "playing";
        expect(line()).toEqual(on);
        src.state = state;
        expect(line().slice(1)).toEqual(["", "", undefined, undefined]);
      }
    });
  });

  it("writes each cell only when its own numbers change", () => {
    const { src, missions, view, shown, rank, bestRank, mission, count, time } = makeLines();
    Object.assign(src, PLAY);
    const cells = { rank, bestRank, mission, count, time };
    /** Which of the five cells were written since the last call. */
    let before = { rank: 0, bestRank: 0, mission: 0, count: 0, time: 0 };
    const written = (): string[] => {
      for (let i = 0; i < 5; i++) {
        src.step++;
        view.update(src);
      }
      const now = {
        rank: rank.writes,
        bestRank: bestRank.writes,
        mission: mission.writes,
        count: count.writes,
        time: time.writes,
      };
      const names = (Object.keys(cells) as (keyof typeof now)[]).filter((k) => {
        expect(now[k] - before[k], k).toBeLessThanOrEqual(1);
        return now[k] !== before[k];
      });
      before = now;
      return names;
    };
    expect(written()).toEqual(["rank", "bestRank", "mission", "count", "time"]);
    expect(written()).toEqual([]);
    missions.bestRank = 3; // it has no text during a game
    expect(written()).toEqual([]);
    Object.assign(missions, { mission: 2, seconds: 40 });
    expect(written()).toEqual(["mission", "count", "time"]);
    missions.progress = 1;
    expect(written()).toEqual(["count"]);
    missions.seconds = 39;
    expect(written()).toEqual(["time"]);
    missions.rank = 2;
    expect(written()).toEqual(["rank"]);
    expect(shown()).toEqual(["RANK WICKHAND", "BALL 1 / 3", "CLEAR THE SHUTTERS", "1/2", "39s"]);
  });

  it.each(STATES)("writes nothing in 100 further updates: %s (T-10-15)", (_, session, rules) => {
    const { src, missions, view, writes } = makeLines();
    Object.assign(src, session);
    Object.assign(missions, rules);
    view.update(src);
    const first = writes();
    expect(first).toBe(9);
    for (let i = 0; i < 100; i++) {
      src.step++;
      view.update(src);
    }
    expect(writes()).toBe(first);
  });

  it("changes nothing on a page without the two lines", () => {
    const { view, ball, status } = makeView();
    const src = new FakeSource();
    src.state = "playing";
    src.ball = 1;
    view.update(src);
    expect([ball.textContent, status.textContent]).toEqual(["BALL 1 / 3", ""]);
  });
});

/** A HUD with all of its cells over a real game. */
function hudOf({ session, targets, missions, multiball }: ComposedGame) {
  const other = new CountingSink();
  const cells = {
    ball: new CountingSink(),
    status: new CountingSink(),
    rank: new CountingSink(),
    bestRank: new CountingSink(),
    mission: new CountingSink(),
    count: new CountingSink(),
    time: new CountingSink(),
  };
  const { ball, status, rank, bestRank, mission, count, time } = cells;
  const [timeAttr, hint] = [new FakeAttrSink(), new FakeAttrSink()];
  const lines = { missions, rank, bestRank, mission, count, time, timeAttr };
  const view = new HudView(other, ball, status, other, null, hint, targets, lines, multiball);
  return { cells, timeAttr, hint, update: () => view.update(session) };
}

/**
 * First Light on the HUD of the game of main.ts (`composeGame`), with its switch on (12-08, FINAL-01,
 * 12 D-14, D-20, D-22). The test moves the balls; what a catch, a plunge, a target and a drain
 * do is up to the rules. Every step is read.
 */
describe("First Light on the HUD of a game that is played (FINAL-01, 12 D-14, D-20, D-22)", () => {
  const CUP = RESERVED_SPACE.saucer.center;
  /** Places in play where a held ball touches nothing. */
  const OVER_CUP: Vec2 = { x: CUP.x, y: 3.5 };
  const ASIDE: Vec2 = { x: 2.3, y: 3.2 };
  const TARGET_Y = { 720: 2.28, 721: 2.51, 722: 2.74 } as const;
  const FULL_PLUNGE = 100;
  const WEAK_PLUNGE = 40;

  interface Keys {
    readonly game?: Partial<GameEdges>;
    readonly plunger?: Partial<PlungerEdges>;
    readonly plungerHeld?: boolean;
  }

  /** A started game whose first ball hangs still over the cup. */
  function play() {
    const world = new TableWithHits();
    const options = { lockRules: true, finaleRules: true, session: { ballSaveSteps: 0 } };
    const game = composeGame(world, options);
    const { session, targets, multiball } = game;
    const hud = hudOf(game);
    /** What the status line said, in order, each with the steps it stood for. */
    const said: [string, number][] = [];
    /** Called at the end of each step, with what the status line says then. */
    const watch: { each: (text: string) => void } = { each: () => {} };

    const step = (keys: Keys = {}): void => {
      game.beforeStep(
        NO_FLIPPER_EDGES,
        { ...NO_PLUNGER_EDGES, ...keys.plunger },
        keys.plungerHeld ?? false,
        { ...NO_GAME_EDGES, ...keys.game },
      );
      world.step(FIXED_DT);
      game.afterStep();
      hud.update();
      const text = hud.cells.status.textContent ?? "";
      const last = said.at(-1);
      if (last?.[0] === text) last[1]++;
      else said.push([text, 1]);
      watch.each(text);
    };
    const steps = (n: number): void => {
      for (let i = 0; i < n; i++) step();
    };
    const until = (done: () => boolean, cap: number, what: string): void => {
      for (let i = 0; !done(); i++) {
        if (i >= cap) throw new Error(`${what}: not within ${cap} steps`);
        step();
      }
    };
    const park = (id: BallId, at: Vec2 = OVER_CUP): void => world.holdBall(id, at.x, at.y);
    /** Ends with the step of the catch. */
    const catchBall = (id: BallId): void => {
      park(id);
      step();
      park(id, { x: CUP.x, y: CUP.y - SAUCER_RADIUS_M - 0.01 });
      step();
      world.releaseBall(id, 0, 2);
      step();
      expect(targets.getHeldBallId()).toBe(id);
    };
    const eject = (id: BallId): void => {
      until(() => !targets.isHolding(), 200, "eject");
      park(id);
    };
    /** One step in which these targets fall. */
    const hitTargets = (...ids: (keyof typeof TARGET_Y)[]): void => {
      for (const id of ids) world.hits.push(madeUpHit("target", id, { x: 0.07, y: TARGET_Y[id] }));
      step();
    };
    const drain = (...ids: BallId[]): void => {
      for (const id of ids) world.hits.push(madeUpHit("drain", 600, undefined, id));
      step();
    };
    /** Charge for `charge` steps and let go. */
    const plunge = (charge: number): void => {
      step({ plunger: { press: true }, plungerHeld: true });
      for (let i = 1; i < charge; i++) step({ plungerHeld: true });
      step({ plunger: { release: true } });
    };
    /** With one ball in the cup: launch the other one. Ends with the step on which two play. */
    const launch = (): BallId => {
      const second = session.activeBallId;
      plunge(FULL_PLUNGE);
      until(() => multiball.isRunning(), 120, "start");
      park(second, ASIDE);
      return second;
    };

    step({ game: { start: true } });
    const first = session.activeBallId;
    park(first);
    steps(2);
    return {
      ...{ game, world, hud, said, watch, first },
      ...{ step, steps, until, park, catchBall, eject, hitTargets, drain, plunge, launch },
    };
  }

  /** The same at Skykeeper, with the ten hits of the first mission still to make. */
  function beforeTheTop() {
    const w = play();
    const { missions, ranks } = w.game;
    for (let rank = 2; rank < MAX_RANK; rank++) ranks.promote();
    w.catchBall(w.first);
    w.eject(w.first);
    expect([missions.getRank(), missions.getMission()]).toEqual([MAX_RANK - 1, 0]);
    return w;
  }

  it("tracer: from the promotion to the start, the page says what to do next (UI acceptance 19, 22)", () => {
    const w = beforeTheTop();
    const { game, world, hud, said, watch, first, step, steps } = w;
    const { session, multiball } = game;
    const { firstLight } = multiball;
    const { status, mission } = hud.cells;
    steps(200);

    // The ten hits of the mission that brings the rank.
    for (let i = 0; i < 10; i++) {
      said.length = 0;
      world.hits.push(madeUpHit("bumper", 200));
      step();
    }
    expect([game.missions.getRank(), firstLight.isLit()]).toEqual([MAX_RANK, true]);
    steps(499);
    expect(said).toEqual([
      ["MISSION DONE 50,000", 180],
      ["RANK UP DAWNWARDEN", 180],
      ["FIRST LIGHT AT SAUCER", 140],
    ]);
    expect(mission.textContent).toBe("SHOOT THE SAUCER");

    // The whole bank at once lights the lock, which has to wait.
    said.length = 0;
    w.hitTargets(720, 721, 722);
    expect([multiball.isLockLit(), multiball.getSaucerUse()]).toEqual([true, "firstLight"]);
    steps(499);
    expect(said).toEqual([
      ["BANK CLEARED 12,000", 180],
      ["FIRST LIGHT AT SAUCER", 320],
    ]);

    // The catch. The second ball waits for more than a minute, and two plunges are too weak.
    said.length = 0;
    let waited = 0;
    let warned = 0;
    watch.each = (text) => {
      if (!firstLight.isOn()) return;
      waited++;
      const warning = session.isWarning();
      if (warning) warned++;
      expect(text, `step ${waited}`).toBe(warning ? "WARNING" : "FIRST LIGHT · LAUNCH");
      expect(hud.hint.attrs.size, "no hint").toBe(0);
    };
    w.catchBall(first);
    expect(status.textContent).toBe("FIRST LIGHT · LAUNCH");
    steps(3000);
    const heightOf = (id: BallId): number => world.getBalls().find((b) => b.id === id)?.y ?? NaN;
    const [second, rest] = [session.activeBallId, heightOf(session.activeBallId)];
    for (let i = 0; i < 2; i++) {
      w.plunge(WEAK_PLUNGE);
      let highest = rest;
      for (let n = 0; n < 600; n++) {
        step();
        highest = Math.min(highest, heightOf(second));
      }
      expect(highest, "the ball went up").toBeLessThan(rest - 0.5);
      expect(heightOf(second), "and came down again").toBeCloseTo(rest, 2);
    }
    for (let i = 0; i < 3; i++) {
      step({ game: { nudgeUp: true } });
      steps(60);
    }
    steps(7300 - waited);
    // The step of the third nudge counts already, and its text comes at the end of it.
    expect([warned, firstLight.isRunning()]).toEqual([WARNING_FLASH_STEPS - 1, false]);
    watch.each = () => {};
    w.launch();
    expect([firstLight.isRunning(), status.textContent]).toEqual([true, "ALL JACKPOTS LIT"]);
  });

  it("it waits through a Double Dawn and its last chance, and the ball that collects brings no wrong text", () => {
    const w = play();
    const { game, hud, said, first, steps } = w;
    const { multiball, ranks } = game;
    w.hitTargets(720, 721);
    w.catchBall(first);
    // The rank comes while the ball is locked.
    promoteToTop(ranks);
    steps(20);
    expect([multiball.firstLight.isLit(), hud.cells.status.textContent]).toEqual([
      true,
      "BALL LOCKED · LAUNCH",
    ]);
    const second = w.launch();
    said.length = 0;
    w.eject(first);
    w.until(() => multiball.getStartAge() === 1500, 1500, "end of the save");
    w.drain(second);
    steps(399);
    expect(said).toEqual([
      ["DOUBLE DAWN MULTIBALL", 179],
      ["JACKPOT LIT 40,000", 180],
      ["FIRST LIGHT WAITS", 1141],
      ["JACKPOT · LAST CHANCE", 360],
      ["FIRST LIGHT AT SAUCER", 40],
    ]);
  });

  it("the jackpot of a last chance that brings the rank: its ball still lies in the cup, and the next catch counts", () => {
    const w = play();
    const { game, said, first, steps } = w;
    const { multiball, ranks, missions, targets } = game;
    for (let rank = 2; rank < MAX_RANK; rank++) ranks.promote();
    w.hitTargets(720, 721);
    w.catchBall(first);
    const second = w.launch();
    w.eject(first);
    w.until(() => multiball.getStartAge() === 1500, 1500, "end of the save");
    w.drain(second);
    steps(50);
    said.length = 0;
    w.catchBall(first);
    expect([missions.getRank(), targets.isHolding()]).toEqual([MAX_RANK, true]);
    expect(multiball.getSaucerUse()).toBe("firstLight");
    w.eject(first);
    steps(400);
    expect(said.slice(0, 3)).toEqual([
      ["JACKPOT · LAST CHANCE", 2],
      ["JACKPOT 40,000", 180],
      ["RANK UP DAWNWARDEN", 180],
    ]);
    expect(said.slice(3).map(([text]) => text)).toEqual(["FIRST LIGHT AT SAUCER"]);
  });

  /**
   * A game at Dawnwarden with a lock lit by the whole bank, and First Light started: caught,
   * launched, and both balls hang still in play.
   */
  function started(onCatch: (w: ReturnType<typeof play>) => void = () => {}, w = play()) {
    const { targets, multiball, ranks } = w.game;
    promoteToTop(ranks);
    w.hitTargets(720, 721, 722);
    w.until(() => targets.isTargetUp(720), 600, "the bank is up");
    onCatch(w);
    w.catchBall(w.first);
    w.steps(100);
    const second = w.launch();
    w.eject(w.first);
    expect(multiball.firstLight.isRunning()).toBe(true);
    return { ...w, second };
  }

  /** The balls in play, in the order of the table. */
  const inPlay = ({ world, game }: ReturnType<typeof play>): BallId[] =>
    world
      .getBalls()
      .map(({ id }) => id)
      .filter((id) => game.session.getBallRole(id) === "inPlay");

  /** Until two balls have come back by themselves. Each is held still once it is in play. */
  function comeBack(w: ReturnType<typeof play>): void {
    const back = new Set<BallId>();
    const places = [OVER_CUP, ASIDE];
    const both = (): boolean => {
      for (const id of inPlay(w)) {
        if (!back.has(id)) w.park(id, places[back.size]);
        back.add(id);
      }
      return back.size === 2;
    };
    w.until(both, 600, "both balls are back");
  }

  /** A whole First Light with 7 jackpots, and what each step from its catch to its end said. */
  function played() {
    /** The steps from the catch to the one before the end: how many were as named. */
    const seen = { on: 0, empty: 0, both: 0, standing: 0, wrong: [] as string[] };
    const status = new Set<string>();
    /** What count and time said, each text once when it came. */
    const [counts, times]: [string[], string[]] = [[], []];
    const push = (list: string[], text: string): void => {
      if (list.at(-1) !== text) list.push(text);
    };
    /** Writes of the three cells and of the two marks, from the step before the catch on. */
    const writes = { mission: 0, count: 0, time: 0, marks: 0 };
    const w = started(({ game, hud, watch }) => {
      const { firstLight } = game.multiball;
      const { cells, timeAttr, hint } = hud;
      const { mission, count, time } = cells;
      const now = [mission.writes, count.writes, time.writes, timeAttr.calls] as const;
      watch.each = (text) => {
        if (!firstLight.isOn()) return;
        writes.mission = mission.writes - now[0];
        writes.count = count.writes - now[1];
        writes.time = time.writes - now[2];
        writes.marks = timeAttr.calls - now[3];
        seen.on++;
        status.add(text);
        if (text === "") seen.empty++;
        push(counts, cells.count.textContent ?? "?");
        push(times, cells.time.textContent ?? "?");
        const [low, frozen] = ["data-low", "data-frozen"].map((name) => timeAttr.attrs.has(name));
        if (low && frozen) seen.both++;
        if (frozen) seen.standing++;
        const wrong = (what: string): void => void seen.wrong.push(`step ${seen.on}: ${what}`);
        if (/JACKPOT LIT|SHOOT AN ORBIT|LOCK|DAWN|TIME UP/.test(text)) wrong(text);
        if (cells.mission.textContent !== "FIRST LIGHT") wrong("mission line");
        if (frozen === firstLight.isClockRunning()) wrong("data-frozen");
        if (low !== (firstLight.isClockRunning() && firstLight.getSecondsLeft() <= 5)) wrong("low");
        if (hint.attrs.size > 0) wrong("hint");
      };
    });
    const { targets, multiball } = w.game;
    const { firstLight } = multiball;
    w.until(() => firstLight.getStartAge() === 400, 400, "end of the start message");
    w.said.length = 0;
    w.hitTargets(720);
    w.steps(199);
    w.hitTargets(721, 722);
    w.steps(199);
    w.until(() => targets.isTargetUp(720), 600, "the bank is up");
    w.hitTargets(720, 721, 722);
    w.steps(199);
    // Both are lost on one step, come back and start by themselves.
    w.drain(w.first, w.second);
    comeBack(w);
    w.until(() => firstLight.isInGrace(), 5400, "the grace");
    w.steps(20);
    w.hitTargets(720);
    w.until(() => !firstLight.isOn(), 300, "the end");
    return { ...w, seen, status, counts, times, writes };
  }

  it("a whole First Light: count and time of every step, and no word of a lit or dark jackpot (UI acceptance 20, 23, 25)", () => {
    const { game, hud, said, seen, status, counts, times, writes } = played();
    const { multiball } = game;
    expect(seen.wrong).toEqual([]);
    // Both balls were away for a while, so more steps than the clock has.
    expect(seen.on).toBeGreaterThan(5640 + 100);
    expect([seen.both, seen.standing > 100 + 60]).toEqual([0, true]);
    expect(counts).toEqual(["0 JACKPOTS", "1 JACKPOT", "3 JACKPOTS", "6 JACKPOTS", "7 JACKPOTS"]);
    expect(times).toEqual(Array.from({ length: 46 }, (_, i) => `${45 - i}s`));
    // Each cell once for each text, and the marks: frozen twice on and off, low on.
    expect(writes).toEqual({ mission: 1, count: 5, time: 46, marks: 5 });

    // What the line said: nothing between two jackpots, but for the balls that came back.
    expect(seen.empty).toBeGreaterThan(3000);
    expect([...status]).toEqual([
      "FIRST LIGHT · LAUNCH",
      "ALL JACKPOTS LIT",
      "",
      "JACKPOT 75,000",
      "JACKPOT 150,000",
      "JACKPOT 225,000",
      "BALL SAVED",
    ]);
    const [end, ...texts] = said.filter(([text]) => text !== "").reverse();
    expect(texts.reverse()).toEqual([
      ["JACKPOT 75,000", 180],
      ["JACKPOT 150,000", 180],
      ["JACKPOT 225,000", 180],
      ["BALL SAVED", 180],
      ["JACKPOT 75,000", 180],
    ]);
    expect(end).toEqual(["FIRST LIGHT 525,000", 1]);
    // And the mission line is that of the Double Dawn that goes on.
    const { mission, count, time } = hud.cells;
    expect(multiball.getPhase()).toBe("running");
    expect([mission, count, time].map((c) => c.textContent)).toEqual(["SHOOT AN ORBIT", "", ""]);
    expect([...hud.timeAttr.attrs.keys()]).toEqual(["data-frozen"]);
  });

  it("both balls lost right after the end: the sum and the double pay go on over the tally into the next ball (UI acceptance 24)", () => {
    const w = played();
    const { game, said, steps } = w;
    said.length = 0;
    steps(29);
    w.drain(...inPlay(w));
    expect(game.session.getState()).toBe("bonus");
    const { ball } = w.hud.cells;
    w.until(() => ball.textContent === "BALL 2 / 3", 330, "the next ball while the sum stands");
    steps(700);
    expect(said).toEqual([
      ["FIRST LIGHT 525,000", 359],
      ["MISSIONS PAY DOUBLE", 180],
      ["", expect.any(Number)],
    ]);
  });

  it("both balls lost 191 steps after the end: the tally covers MISSIONS PAY DOUBLE, and the next ball has it for its whole time (12-18, R1-IN-05)", () => {
    const w = played();
    const { game, said, steps } = w;
    said.length = 0;
    steps(190);
    w.drain(...inPlay(w));
    expect(game.multiball.firstLight.getEndAge()).toBe(191);
    w.until(() => game.session.getBall() === 2, 1200, "the next ball");
    steps(700);
    expect(said).toEqual([
      ["FIRST LIGHT 525,000", 359],
      [expect.stringMatching(/^BONUS /), expect.any(Number)],
      ["MISSIONS PAY DOUBLE", 180],
      ["", expect.any(Number)],
    ]);
  });

  /** One of two balls in play goes through an orbit and lights the jackpot, 4 steps at the most. */
  function relight(w: ReturnType<typeof play>): void {
    const [ball] = inPlay(w);
    if (ball === undefined) throw new Error("no ball in play");
    w.park(ball, { x: 0.35, y: 1.81 });
    w.steps(1);
    w.world.hits.push(madeUpHit("flipper", 0, undefined, ball));
    w.world.releaseBall(ball, 0, -5);
    w.until(() => w.game.multiball.isJackpotLit(), 5, "the orbit");
    w.park(ball);
  }

  /** Behind the end of a First Light: a lit jackpot has the line while MISSIONS PAY DOUBLE is due. */
  function waiting(w = play()) {
    const s = started(() => {}, w);
    const { firstLight } = s.game.multiball;
    s.until(() => !firstLight.isOn(), 5700, "the end");
    s.until(() => firstLight.getEndAge() === 340, 340, "the last steps of the sum");
    relight(s);
    s.said.length = 0;
    s.until(() => firstLight.getEndAge() === 400, 60, "the text is due");
    expect(s.said.at(-1)).toEqual(["JACKPOT LIT 40,000", 41]);
    return s;
  }

  it("behind a lit jackpot it waits, and then stands for its whole time", () => {
    const { game, said, steps } = waiting();
    const { multiball } = game;
    // The age of the end when the orbit lit it. Its text stands from there for 180 steps, and the
    // sum has the line up to 360.
    const lit = multiball.firstLight.getEndAge() - multiball.getRelitAge();
    steps(700);
    expect(said.slice(1)).toEqual([
      ["JACKPOT LIT 40,000", lit + 180 - 360],
      ["MISSIONS PAY DOUBLE", 180],
      ["JACKPOT LIT 40,000", expect.any(Number)],
    ]);
  });

  it("a tilt while it waits ends it: neither this ball nor the next one says it", () => {
    const w = waiting();
    const { game, hud, said, step, steps } = w;
    for (let i = 0; game.session.getState() !== "tilted"; i++) {
      if (i > 200) throw new Error("no tilt");
      step({ game: { nudgeUp: i % 20 === 0 } });
    }
    for (const id of inPlay(w)) w.world.releaseBall(id, 0, 0);
    w.until(() => hud.cells.ball.textContent === "BALL 2 / 3", 1200, "the next ball");
    steps(900);
    expect(said.map(([text]) => text)).not.toContain("MISSIONS PAY DOUBLE");
    expect(said.map(([text]) => text)).toContain("TILT");
  });

  it("game over while it waits ends it, a new game right after does not say it, and its own First Light does", () => {
    const w = play();
    const { game, hud, said, step, steps, park } = w;
    const { session, multiball } = game;
    const { firstLight } = multiball;
    for (const ball of [2, 3]) {
      w.drain(session.activeBallId);
      w.until(() => session.getBall() === ball, 1200, `ball ${ball}`);
      park(session.activeBallId);
      steps(2);
    }
    const last = waiting({ ...w, first: session.activeBallId });
    last.drain(...inPlay(last));
    w.until(() => session.getState() === "game-over", 1200, "game over");
    expect(firstLight.getEndAge()).toBe(-1);

    step({ game: { start: true } });
    expect([session.getState(), session.getBall()]).toEqual(["playing", 1]);
    park(session.activeBallId);
    steps(900);
    expect(said.map(([text]) => text)).not.toContain("MISSIONS PAY DOUBLE");

    const next = started(() => {}, { ...w, first: session.activeBallId });
    next.until(() => !firstLight.isOn(), 5700, "the end");
    said.length = 0;
    steps(900);
    expect(hud.cells.ball.textContent).toBe("BALL 1 / 3");
    expect(said).toEqual([
      ["FIRST LIGHT OVER", 359],
      ["MISSIONS PAY DOUBLE", 180],
      ["", expect.any(Number)],
    ]);
  });

  it("without a jackpot it is over with these words, and then the texts of Double Dawn follow", () => {
    const w = started();
    const { game, hud, said, steps } = w;
    const { firstLight } = game.multiball;
    const { mission, count } = hud.cells;
    w.until(() => firstLight.isInGrace(), 5400, "the grace");
    expect([mission.textContent, count.textContent]).toEqual(["FIRST LIGHT", "0 JACKPOTS"]);
    // One ball drops back into the chute, so the other one has to wait there when the time is out.
    w.park(w.first, { x: PLUNGER_REST.x, y: 3 });
    w.drain(w.second);
    w.until(() => !firstLight.isOn(), 240, "the end");
    expect(game.session.getOwedBalls()).toBe(1);
    said.length = 1;
    said[0] = ["FIRST LIGHT OVER", 1];
    steps(100);
    expect(mission.textContent).toBe("SHOOT AN ORBIT");
    w.world.releaseBall(w.first, 0, 0);
    comeBack(w);
    steps(600);
    expect(said).toEqual([
      ["FIRST LIGHT OVER", 360],
      ["MISSIONS PAY DOUBLE", 180],
      ["", expect.any(Number)],
    ]);
    expect([mission.textContent, hud.hint.attrs.size]).toEqual(["SHOOT AN ORBIT", 0]);
    // An orbit lights the jackpot of the Double Dawn, which starts at 40,000 again.
    relight(w);
    said.length = 0;
    steps(500);
    expect(said).toEqual([["JACKPOT LIT 40,000", 500]]);
    expect(mission.textContent).toBe("SHOOT THE SAUCER");
  });

  it.each([
    ["while its start stands", false, "ALL JACKPOTS LIT"],
    ["while its sum stands", true, "FIRST LIGHT 525,000"],
  ])("a tilt %s ends every text of it, and none comes back with the next ball", (_, over, text) => {
    const w = over ? played() : started();
    const { game, hud, said, step, steps } = w;
    expect(hud.cells.status.textContent).toBe(text);
    said.length = 0;
    for (let i = 0; game.session.getState() !== "tilted"; i++) {
      if (i > 300) throw new Error("no tilt");
      step({ game: { nudgeUp: i % 40 === 0 } });
    }
    for (const id of inPlay(w)) w.world.releaseBall(id, 0, 0);
    const { ball, mission } = hud.cells;
    w.until(() => ball.textContent === "BALL 2 / 3", 1200, "the next ball");
    steps(600);
    expect(said.map(([line]) => line)).toEqual([text, "WARNING", "TILT", "TILT · NO BONUS", ""]);
    expect(mission.textContent).toBe("SHOOT THE SAUCER");
  });

  it("without the rules of the finale every cell says the same on the same steps as before them (12 D-31)", () => {
    let hud: ReturnType<typeof hudOf> | undefined;
    let [before, steps, changes, hash] = ["", 0, 0, 0x811c9dc5];
    const texts = new Set<string>();
    playMissionGame("aiming", 31, {
      lockRules: true,
      finaleRules: false,
      onStep: (game) => {
        // At Dawnwarden from the first step on, where First Light would be lit.
        if (!hud) {
          promoteToTop(game.ranks);
          hud = hudOf(game);
        }
        hud.update();
        steps++;
        const { cells, timeAttr, hint } = hud;
        const attrs = [...timeAttr.attrs.keys(), "/", ...hint.attrs.keys()];
        const now = [...Object.values(cells).map((c) => c.textContent), ...attrs].join("|");
        texts.add(cells.status.textContent ?? "");
        if (now === before) return;
        before = now;
        changes++;
        // FNV-1a over the step and all texts, taken on d55cc72, before First Light had a text.
        for (const c of `${steps}:${now}\n`) {
          hash = Math.imul(hash ^ (c.codePointAt(0) ?? 0), 0x01000193) >>> 0;
        }
      },
    });
    expect([...texts]).toEqual(expect.arrayContaining(["SHOOT AN ORBIT", "JACKPOT LIT 60,000"]));
    expect([steps, changes, hash.toString(16)]).toEqual([10_427, 77, "6dfd4b4"]);
  }, 60_000);
});
