import { describe, expect, it } from "vitest";

import { promoteToTop } from "../harness/top-rank";
import type { SessionTargets } from "./game-session";
import { Missions } from "./missions";
import { Multiball } from "./multiball";
import { BestRank, Ranks } from "./ranks";
import type { SwitchKind } from "./reactive-elements";
import {
  LOCK_BANKS,
  LOCK_FIRST_TARGETS,
  MULTIBALL_SAVE_GRACE_STEPS,
  MULTIBALL_SAVE_STEPS,
} from "./tuning";

/**
 * The rules of the lock, of Double Dawn and of First Light by themselves (plans 11-07, 11-09,
 * 11-10 and 12-06, LOCK-01, MBALL-03, JACK-01, FINAL-01): what lights the lock, how long that
 * lasts, what a catch does, how long lost balls come back, and what a jackpot pays and when. That
 * hits, balls and keys of the real table reach them is in multiball.table.test.ts.
 */

/** Every kind of switch. A new one fails tsc until it is here. */
const KINDS = Object.keys({
  bumper: 0,
  slingshot: 0,
  rollover: 0,
  lane: 0,
  target: 0,
  spinner: 0,
  orbit: 0,
  saucer: 0,
} satisfies Record<SwitchKind, 0>) as SwitchKind[];

/** Clock and grace of a mission in steps. */
const MISSION_CLOCK = 4800;

/**
 * What can happen to the rules. `"target"` is one fallen target. `"bank"` is three of them, the
 * last of which clears the bank. `"start"` is the step on which the second ball is in play.
 * `"one left"` is what the session says when one of two balls is lost, and `"lost"` that the last
 * one is. `"step"` is one with a ball in play, and `"held step"` one with the only ball held.
 * `"top"` is the promotion to the top rank, which lights First Light with its rules on.
 */
type Event =
  | "target"
  | "bank"
  | "orbit"
  | "catch"
  | "start"
  | "one left"
  | "tilt"
  | "lost"
  | "serve"
  | "game"
  | "game over"
  | "step"
  | "held step"
  | "top";

/** The rules beside real missions, in the order in which the session tells them. */
function makeRig(finaleRules = false) {
  let clears = 0;
  let owed = 0;
  /** What the multiball paid. */
  const paid: number[] = [];
  const ranks = new Ranks(new BestRank(null));
  const missions: Missions = new Missions({ award: () => {} }, ranks, () =>
    multiball.getCatchUse(),
  );
  const multiball: Multiball = new Multiball(
    { award: (points) => void paid.push(points), lockBall: () => void owed++ },
    { getClearCount: () => clears },
    missions,
    ranks,
    finaleRules,
  );
  const both: readonly SessionTargets[] = [multiball, missions];
  const send = (kind: SwitchKind, id = 0): void => {
    for (const rules of both) rules.onSwitch(kind, id, 0);
  };
  /** The bank counts a clear before anybody hears of its last target. */
  const target = (id = 720, clearsBank = false): void => {
    if (clearsBank) clears++;
    send("target", id);
  };
  const tick = (inPlay = true, held = false): void => {
    multiball.tick(inPlay, held);
    missions.tick(!multiball.isActive());
  };
  const happen = (event: Event): void => {
    switch (event) {
      case "target":
        return target();
      case "bank":
        target(720);
        target(721);
        return target(722, true);
      case "orbit":
        return send("orbit", 740);
      case "catch":
        return send("saucer", 750);
      case "start":
        return tick(true, true);
      case "one left":
        return multiball.onBallsLeft(1);
      case "tilt":
        return both.forEach((rules) => rules.onTilt());
      case "lost":
        return both.forEach((rules) => rules.onBallLost());
      case "serve":
        return both.forEach((rules) => rules.onServe());
      case "game":
        return both.forEach((rules) => rules.onGameStart());
      case "game over":
        return both.forEach((rules) => rules.onGameOver());
      case "step":
        return tick();
      case "held step":
        return tick(false, true);
      case "top":
        return promoteToTop(ranks);
    }
  };
  const play = (...events: Event[]): void => events.forEach(happen);
  /** The lock ahead: whether it is lit, how much is done, and whether it is the first one. */
  const ahead = () => ({
    lit: multiball.isLockLit(),
    progress: multiball.getLockProgress(),
    first: multiball.isFirstLock(),
  });
  /** The jackpot as a reader sees it. */
  const jackpot = () => ({
    lit: multiball.isJackpotLit(),
    last: [multiball.isLastChance(), multiball.getLastChanceLeft()],
    next: multiball.getJackpotValue(),
    paid: [multiball.getLastJackpot(), multiball.getJackpotNumber(), multiball.didJackpotPromote()],
    counts: [multiball.getJackpotCount(), multiball.getRelitCount()],
    ages: [multiball.getJackpotAge(), multiball.getRelitAge()],
  });
  /** First Light as a reader sees it. */
  const finale = () => {
    const { firstLight } = multiball;
    return {
      flags: [firstLight.isLit(), firstLight.isOn(), firstLight.isRunning()],
      left: firstLight.getStepsLeft(),
      paid: [firstLight.getJackpots(), firstLight.getTotal(), firstLight.getJackpotCount()],
      ages: [firstLight.getStartAge(), firstLight.getEndAge()],
      counts: [firstLight.getCatchCount(), firstLight.getStartCount(), firstLight.getEndCount()],
    };
  };
  /** Everything a reader can ask. */
  const all = () => ({
    ...ahead(),
    jackpot: jackpot(),
    phase: multiball.getPhase(),
    flags: [multiball.isActive(), multiball.isRunning(), multiball.isHoldOpen()],
    saved: multiball.isDrainSaved(),
    lamp: multiball.getSaveLampPhase(),
    uses: [multiball.getSaucerUse(), multiball.getCatchUse()],
    ages: [multiball.getLockAge(), multiball.getStartAge(), multiball.getEndAge()],
    finale: finale(),
    counts: [
      multiball.getLockLitCount(),
      multiball.getLockCount(),
      multiball.getStartCount(),
      multiball.getEndCount(),
    ],
  });
  play("game");
  return {
    missions,
    multiball,
    ranks,
    paid,
    send,
    target,
    tick,
    play,
    ahead,
    jackpot,
    finale,
    all,
    owed: () => owed,
  };
}

/** The first ball of a game locked, and then the second one in play. */
const LOCKED: readonly Event[] = ["target", "target", "catch"];
const RUNNING: readonly Event[] = [...LOCKED, "step", "start"];
/** One of its two balls is lost while the jackpot is lit. */
const LAST_CHANCE: readonly Event[] = [...RUNNING, "one left"];
/** At the top rank: caught for First Light, then its clock on the first of 5,640 steps. */
const CAUGHT: readonly Event[] = ["top", "catch"];
const FIRST_LIGHT: readonly Event[] = [...CAUGHT, "held step", "start"];
/** The same `n` steps later. */
const after = (events: readonly Event[], n: number, step: Event = "step"): Event[] => [
  ...events,
  ...Array<Event>(n).fill(step),
];

/** The first lock of a game lit and used, its multiball played, and the next ball served. */
const FIRST_LOCK_OVER: readonly Event[] = [
  "target",
  "target",
  "catch",
  "step",
  "start",
  "lost",
  "serve",
];

describe("Multiball: what lights the first lock of a game (LOCK-01, 11 D-01, D-02)", () => {
  it("two targets, and two banks for each later one", () => {
    expect([LOCK_FIRST_TARGETS, LOCK_BANKS]).toEqual([2, 2]);
  });

  it.each<[string, Event[], boolean, number]>([
    ["nothing", [], false, 0],
    ["one target", ["target"], false, 1],
    ["two targets on one step", ["target", "target"], true, 0],
    ["two targets a while apart", ["target", "step", "step", "target"], true, 0],
    ["a target on each of two balls", ["target", "lost", "serve", "target"], true, 0],
    ["one target, then a drain", ["target", "lost", "serve"], false, 1],
    ["one target, then a tilt", ["target", "tilt", "lost", "serve"], false, 1],
    ["a whole bank", ["bank"], true, 0],
    ["one target, then a whole bank on one step", ["target", "bank"], true, 0],
    ["one target, then a new game", ["target", "lost", "game"], false, 0],
  ])("%s", (_, events, lit, progress) => {
    const rig = makeRig();
    rig.play(...events);
    expect(rig.ahead()).toEqual({ lit, progress, first: true });
    expect(rig.multiball.getLockLitCount()).toBe(lit ? 1 : 0);
  });

  it.each([
    [720, 720],
    [720, 721],
    [721, 720],
    [722, 720],
  ])("target %d and then %d, which may be the same one after the bank rose", (one, other) => {
    const { target, ahead } = makeRig();
    target(one);
    expect(ahead()).toEqual({ lit: false, progress: 1, first: true });
    target(other);
    expect(ahead()).toEqual({ lit: true, progress: 0, first: true });
  });
});

describe("Multiball: what lights each later lock (LOCK-01, 11 D-01, D-03)", () => {
  it.each<[string, Event[], boolean, number]>([
    ["nothing", [], false, 0],
    ["one target", ["target"], false, 0],
    ["seven targets that clear no bank", Array<Event>(7).fill("target"), false, 0],
    ["one bank", ["bank"], false, 1],
    ["one bank, then a drain", ["bank", "lost", "serve"], false, 1],
    ["one bank, then a tilt", ["bank", "tilt", "lost", "serve"], false, 1],
    ["one bank and two more targets", ["bank", "target", "target"], false, 1],
    ["two banks", ["bank", "bank"], true, 0],
    ["a bank on each of two balls", ["bank", "lost", "serve", "bank"], true, 0],
    ["three banks", ["bank", "bank", "bank"], true, 0],
  ])("%s", (_, events, lit, progress) => {
    const rig = makeRig();
    rig.play(...FIRST_LOCK_OVER);
    expect(rig.ahead()).toEqual({ lit: false, progress: 0, first: false });
    rig.play(...events);
    expect(rig.ahead()).toEqual({ lit, progress, first: false });
  });

  it.each<[string, Event[]]>([
    ["while a ball is locked", ["catch", "bank", "step", "start", "lost", "serve"]],
    ["while Double Dawn runs", ["catch", "step", "start", "bank", "lost", "serve"]],
    ["in both", ["catch", "bank", "step", "start", "bank", "bank", "lost", "serve"]],
    ["while the lock is lit", ["bank", "catch", "step", "start", "lost", "serve"]],
    ["while a ball is locked, before a tilt", ["catch", "bank", "tilt", "lost", "serve"]],
  ])("a bank cleared %s counts for nothing, then or later", (_, events) => {
    const rig = makeRig();
    rig.play("target", "target", ...events);
    expect(rig.ahead()).toEqual({ lit: false, progress: 0, first: false });
    // The next hit must not find an old clear.
    rig.play("target");
    expect(rig.ahead(), "after one more target").toEqual({ lit: false, progress: 0, first: false });
    rig.play("bank");
    expect(rig.ahead(), "after one more bank").toEqual({ lit: false, progress: 1, first: false });
  });

  it("the bank whose second target lit the first lock does not count for the next one", () => {
    const rig = makeRig();
    rig.play("bank");
    expect(rig.ahead()).toEqual({ lit: true, progress: 0, first: true });
    expect(rig.multiball.getLockLitCount()).toBe(1);
    rig.play("catch", "step", "start", "lost", "serve", "target");
    expect(rig.ahead()).toEqual({ lit: false, progress: 0, first: false });
    rig.play("bank");
    expect(rig.ahead().progress).toBe(1);
  });

  it("the third lock needs two banks as well", () => {
    const rig = makeRig();
    rig.play(...FIRST_LOCK_OVER, "bank", "bank", "catch", "step", "start", "lost", "serve");
    expect(rig.multiball.getLockCount()).toBe(2);
    rig.play("target", "target", "bank");
    expect(rig.ahead()).toEqual({ lit: false, progress: 1, first: false });
    rig.play("bank");
    expect(rig.ahead().lit).toBe(true);
  });
});

describe("Multiball: two targets on one step count in ascending id (LOCK-01, ordering)", () => {
  /** The first `before` targets on steps of their own, then `ids` on one step. */
  function targetsAfter(before: number, ids: readonly number[], clearsBank = false) {
    const rig = makeRig();
    for (let i = 0; i < before; i++) {
      rig.target();
      rig.tick();
    }
    ids.forEach((id, i) => rig.target(id, clearsBank && i === ids.length - 1));
    return {
      ...rig.ahead(),
      lits: rig.multiball.getLockLitCount(),
      age: rig.multiball.getLockAge(),
    };
  }
  const LIT_ONCE = { lit: true, progress: 0, first: true, lits: 1, age: 0 };

  it.each([
    ["from progress 0", 0],
    ["from progress 1, where the first of them lights it", 1],
  ])("%s, and the other way round it is the same", (_, before) => {
    expect(targetsAfter(before, [720, 721])).toEqual(LIT_ONCE);
    expect(targetsAfter(before, [721, 720])).toEqual(LIT_ONCE);
  });

  it("three on one step light it once, and that bank does not count for the next lock", () => {
    expect(targetsAfter(0, [720, 721, 722], true)).toEqual(LIT_ONCE);
    expect(targetsAfter(0, [722, 721, 720], true)).toEqual(LIT_ONCE);
    expect(targetsAfter(1, [720, 721, 722], true)).toEqual(LIT_ONCE);
  });
});

describe("Multiball: a lit lock (11 D-02, D-04, D-27)", () => {
  it.each<[string, Event[]]>([
    ["five targets", Array<Event>(5).fill("target")],
    ["two banks", ["bank", "bank"]],
    ["five targets and two banks", [...Array<Event>(5).fill("target"), "bank", "bank"]],
    ["a drain and the next ball", ["lost", "serve"]],
    ["a tilt, the drain and the next ball", ["tilt", "lost", "serve"]],
  ])("is changed by none of: %s", (_, events) => {
    const rig = makeRig();
    rig.play("target", "target");
    const before = rig.ahead();
    expect(before.lit).toBe(true);
    rig.play(...events);
    expect(rig.ahead()).toEqual(before);
    expect(rig.multiball.getLockLitCount()).toBe(1);
    rig.play("catch");
    expect(rig.multiball.getPhase()).toBe("locked");
  });

  it.each<[string, Event[]]>([
    ["with a lit lock", ["target", "target"]],
    ["with progress for a later lock", [...FIRST_LOCK_OVER, "bank"]],
    ["with a later lock lit", [...FIRST_LOCK_OVER, "bank", "bank"]],
    ["with a locked ball", ["target", "target", "catch"]],
    ["with Double Dawn running", ["target", "target", "catch", "step", "start"]],
  ])("a new game %s starts with none, and with the first lock ahead", (_, events) => {
    const rig = makeRig();
    rig.play(...events, "game");
    expect(rig.ahead()).toEqual({ lit: false, progress: 0, first: true });
    expect(rig.multiball.getPhase()).toBe("none");
    expect([rig.multiball.getLockAge(), rig.multiball.getStartAge()]).toEqual([-1, -1]);
    rig.play("target");
    expect(rig.ahead()).toEqual({ lit: false, progress: 1, first: true });
    rig.play("target");
    expect(rig.ahead()).toEqual({ lit: true, progress: 0, first: true });
  });
});

describe("Multiball: how long ago something counted for the lock", () => {
  it("is 0 at the end of the step of a target that counted, and goes on", () => {
    const { multiball, play } = makeRig();
    expect(multiball.getLockAge()).toBe(-1);
    play("step", "step");
    expect(multiball.getLockAge()).toBe(-1);
    play("target");
    expect(multiball.getLockAge()).toBe(0);
    play("step", "step");
    expect(multiball.getLockAge()).toBe(2);
    play("target");
    expect(multiball.getLockAge()).toBe(0);
    // With the lock lit nothing counts any more.
    play("step", "target", "bank");
    expect(multiball.getLockAge()).toBe(1);
  });

  it("for a later lock a bank counts and a single target does not", () => {
    const { multiball, play } = makeRig();
    play(...FIRST_LOCK_OVER, "target");
    expect(multiball.getLockAge()).toBe(-1);
    play("bank");
    expect(multiball.getLockAge()).toBe(0);
    play("step", "target");
    expect(multiball.getLockAge()).toBe(1);
  });

  it.each<[string, Event]>([
    ["the lock is used", "catch"],
    ["the turn ended", "lost"],
    ["a tilt", "tilt"],
    ["a new game", "game"],
  ])("is -1 after %s", (_, event) => {
    const { multiball, play } = makeRig();
    play("target", "target", "step", event);
    expect(multiball.getLockAge()).toBe(-1);
    play("step");
    expect(multiball.getLockAge()).toBe(-1);
  });
});

describe("Multiball: the phases, and what the session and the saucer hear of them", () => {
  it("a catch locks one ball and asks for one more, and the second ball in play starts it", () => {
    const { multiball, play, tick, owed } = makeRig();
    play("target", "target");
    expect([multiball.getPhase(), owed()]).toEqual(["none", 0]);
    play("catch");
    expect([multiball.getPhase(), multiball.getLockCount(), owed()]).toEqual(["locked", 1, 1]);
    // The second ball waits on the plunger for as long as the player likes.
    for (let i = 0; i < 500; i++) tick(false, true);
    expect([multiball.getPhase(), multiball.getStartAge()]).toEqual(["locked", -1]);
    tick(true, true);
    expect([multiball.getPhase(), multiball.getStartAge()]).toEqual(["running", 0]);
    tick(true, true);
    tick(true, false);
    expect([multiball.getPhase(), multiball.getStartAge()]).toEqual(["running", 2]);
    expect([multiball.getStartCount(), owed()]).toEqual([1, 1]);
  });

  it.each<[string, readonly Event[], object]>([
    ["none", [], { active: false, running: false, saved: false, open: false }],
    ["locked", LOCKED, { active: true, running: false, saved: true, open: true }],
    ["running", RUNNING, { active: true, running: true, saved: true, open: false }],
  ])("%s", (phase, events, expected) => {
    const { multiball, play } = makeRig();
    play(...events);
    expect(multiball.getPhase()).toBe(phase);
    expect({
      active: multiball.isActive(),
      running: multiball.isRunning(),
      saved: multiball.isDrainSaved(),
      open: multiball.isHoldOpen(),
    }).toEqual(expected);
  });

  it.each<[string, Event, readonly Event[]]>([
    ["a tilt with a locked ball", "tilt", LOCKED],
    ["a tilt in Double Dawn", "tilt", RUNNING],
    ["the lost last ball in Double Dawn", "lost", RUNNING],
  ])("%s ends it, and the lock ahead needs two banks", (_, end, events) => {
    const { multiball, play, ahead } = makeRig();
    play(...events, end);
    expect([multiball.getPhase(), multiball.getStartAge()]).toEqual(["none", -1]);
    expect(ahead()).toEqual({ lit: false, progress: 0, first: false });
    // The ball of a tilt still rolls.
    play("start", "step");
    expect(multiball.getPhase()).toBe("none");
  });

  it.each(KINDS.filter((kind) => kind !== "target" && kind !== "saucer"))(
    "a %s changes nothing in any phase",
    (kind) => {
      const situations: (readonly Event[])[] = [
        [],
        ["target"],
        ["target", "target"],
        LOCKED,
        RUNNING,
        LAST_CHANCE,
        [...FIRST_LOCK_OVER, "bank"],
      ];
      // An orbit lights an unlit jackpot.
      if (kind !== "orbit") situations.push([...RUNNING, "catch"]);
      for (const events of situations) {
        const { play, all, multiball } = makeRig();
        play(...events);
        const before = all();
        for (let i = 0; i < 20; i++) multiball.onSwitch(kind, 0);
        expect(all(), `after ${events.join(", ") || "nothing"}`).toEqual(before);
      }
    },
  );
});

describe("Multiball: what a catch does (11 D-07)", () => {
  /** Where the missions stand. */
  const MISSION = {
    "no mission": (): void => {},
    "a mission running": (rig: ReturnType<typeof makeRig>): void => rig.play("catch", "step"),
    "a mission in its grace": (rig: ReturnType<typeof makeRig>): void => {
      rig.play("catch");
      for (let i = 0; i < MISSION_CLOCK; i++) rig.play("step");
      expect(rig.missions.isInGrace()).toBe(true);
    },
  };
  type Situation = keyof typeof MISSION;
  const at = (situation: Situation, ...events: Event[]) => {
    const rig = makeRig();
    MISSION[situation](rig);
    rig.play(...events);
    return rig;
  };

  it.each([
    ["no mission", "mission"],
    ["a mission running", "plain"],
    ["a mission in its grace", "mission"],
  ] as const)("the next one, with %s: %s, and lock with a lit lock", (situation, use) => {
    expect(at(situation).multiball.getSaucerUse()).toBe(use);
    expect(at(situation, "target").multiball.getSaucerUse()).toBe(use);
    expect(at(situation, "target", "target").multiball.getSaucerUse()).toBe("lock");
  });

  it.each<[string, Event[], string]>([
    ["with a locked ball it is plain", ["target", "target", "catch", "step"], "plain"],
    ["in Double Dawn it is the jackpot", [...RUNNING], "jackpot"],
    ["and plain once that is collected", [...RUNNING, "catch", "step"], "plain"],
  ])("the next one, when a mission could start: %s", (_, events, use) => {
    const { multiball, missions, play } = at("no mission", ...events);
    expect(missions.isReady()).toBe(true);
    expect(multiball.getSaucerUse()).toBe(use);
    play("catch");
    expect(multiball.getCatchUse()).toBe(use);
    expect(missions.getStartCount()).toBe(0);
  });

  it("asking changes nothing", () => {
    for (const situation of Object.keys(MISSION) as Situation[]) {
      const { multiball, missions, all } = at(situation, "target", "target");
      const read = () => ({
        ...all(),
        mission: missions.getMission(),
        starts: missions.getStartCount(),
      });
      const before = read();
      for (let i = 0; i < 10; i++) multiball.getSaucerUse();
      expect(read(), situation).toEqual(before);
    }
  });

  it.each<[string, Situation, Event[], string]>([
    ["with a lit lock", "no mission", ["target", "target"], "lock"],
    ["with a lit lock and a mission", "a mission running", ["target", "target"], "lock"],
    ["with a lit lock in the grace", "a mission in its grace", ["target", "target"], "lock"],
    ["that starts a mission", "no mission", [], "mission"],
    ["in the grace", "a mission in its grace", [], "mission"],
    ["while a mission runs", "a mission running", [], "plain"],
  ])("the one of this step, %s", (_, situation, events, use) => {
    const { multiball, play } = at(situation, ...events);
    expect(multiball.getCatchUse(), "before the catch").toBe("plain");
    expect(multiball.getSaucerUse()).toBe(use);
    play("catch");
    expect(multiball.getCatchUse()).toBe(use);
    // The catch has changed what the next one would do, if it was used for something.
    expect(multiball.getSaucerUse()).toBe("plain");
    play("step");
    expect(multiball.getCatchUse(), "on the next step").toBe("plain");
  });

  it.each(["no mission", "a mission running", "a mission in its grace"] as const)(
    "a lock starts no mission and fails none, with %s",
    (situation) => {
      const { missions, play } = at(situation, "target", "target");
      const read = () => [missions.getMission(), missions.getStartCount(), missions.getFailCount()];
      const before = read();
      play("catch");
      expect(read()).toEqual(before);
    },
  );
});

describe("Multiball: the time of a mission from the lock on (11 D-25, D-26)", () => {
  /** A mission `steps` steps old, and the lock lit. */
  function missionAt(steps: number) {
    const rig = makeRig();
    rig.play("catch", ...after([], steps), "target", "target");
    return rig;
  }
  const time = ({ missions }: ReturnType<typeof makeRig>) => [
    missions.getStepsLeft(),
    missions.isInGrace(),
  ];

  it.each([
    ["20 s", 2400, 2400],
    ["3 s", 4440, 1200],
    ["its grace", 4900, 1200],
  ])("with %s left it stands from the step of the lock to the end of multiball", (_, at, left) => {
    const rig = missionAt(at);
    for (const events of [
      ["catch"],
      after([], 50, "held step"),
      ["start"],
      after([], 50),
      ["catch"],
      after([], 50, "held step"),
      ["orbit", "one left"],
    ] as const) {
      rig.play(...events);
      expect(time(rig), `after ${events[0]}`).toEqual([left, false]);
    }
    rig.play(...after([], 100));
    expect(rig.multiball.isLastChance()).toBe(true);
    expect(time(rig)).toEqual([left - 100, false]);
  });

  it("only the lock gives it time: no other catch does", () => {
    const rig = missionAt(2000);
    rig.play("catch", "step", "start", "one left", ...after([], 2700));
    expect(time(rig)).toEqual([100, false]);
    rig.play("catch", "step");
    expect(time(rig)).toEqual([99, false]);
  });
});

describe("Multiball: the ball save of Double Dawn (MBALL-03, 11 D-12, D-13, D-17)", () => {
  /** Double Dawn, `age` steps after its start. */
  function running(age = 0) {
    const rig = makeRig();
    rig.play(...RUNNING, ...Array<Event>(age).fill("step"));
    expect(rig.multiball.getStartAge()).toBe(age);
    return rig;
  }
  /** Each value that `read` gives from now on over `steps` steps, with the step it began on. */
  function changes<T>({ play }: ReturnType<typeof makeRig>, steps: number, read: () => T) {
    const seen: [number, T][] = [];
    for (let i = 0; i <= steps; i++) {
      if (i > 0) play("step");
      const now = read();
      if (seen.at(-1)?.[1] !== now) seen.push([i, now]);
    }
    return seen;
  }

  it("lasts 10 seconds, and 2 more that nobody sees", () => {
    expect([MULTIBALL_SAVE_STEPS, MULTIBALL_SAVE_GRACE_STEPS]).toEqual([1200, 240]);
  });

  it("a drain 1,439 steps after the start is saved, and one after 1,440 is not", () => {
    expect(running(1439).multiball.isDrainSaved()).toBe(true);
    expect(running(1440).multiball.isDrainSaved()).toBe(false);
    const rig = running();
    expect(changes(rig, 5000, () => rig.multiball.isDrainSaved())).toEqual([
      [0, true],
      [1440, false],
    ]);
  });

  it("the lamp is steady to step 959, blinks to 1,199 and is dark from 1,200 on", () => {
    const rig = running();
    expect(changes(rig, 5000, () => rig.multiball.getSaveLampPhase())).toEqual([
      [0, "steady"],
      [960, "blink"],
      [1200, "off"],
    ]);
  });

  it("while a ball is locked the lamp is steady and a drain is saved, however long that takes", () => {
    const rig = makeRig();
    rig.play("target", "target");
    expect([rig.multiball.getSaveLampPhase(), rig.multiball.isDrainSaved()]).toEqual([
      "off",
      false,
    ]);
    rig.play("catch");
    expect(changes(rig, 5000, () => rig.multiball.getSaveLampPhase())).toEqual([[0, "steady"]]);
    expect(rig.multiball.isDrainSaved()).toBe(true);
    // The time begins with the second ball in play.
    rig.play("start");
    expect(rig.multiball.getStartAge()).toBe(0);
    rig.play(...Array<Event>(1439).fill("step"));
    expect(rig.multiball.isDrainSaved()).toBe(true);
    rig.play("step");
    expect(rig.multiball.isDrainSaved()).toBe(false);
  });

  it("saving balls does not make it longer", () => {
    const rig = running();
    const { multiball, play } = rig;
    const saved = changes(rig, 1500, () => {
      const answer = multiball.isDrainSaved();
      // A saved ball that is fed is no re-serve, but even that would change nothing.
      multiball.onReServe();
      return answer;
    });
    expect(saved).toEqual([
      [0, true],
      [1440, false],
    ]);
    play("start");
    expect([multiball.getStartCount(), multiball.isDrainSaved()]).toEqual([1, false]);
  });

  it.each<[string, readonly Event[], Event]>([
    ["a tilt with a locked ball", LOCKED, "tilt"],
    ["a tilt with a steady lamp", RUNNING, "tilt"],
    ["a tilt with a blinking lamp", [...RUNNING, ...Array<Event>(1000).fill("step")], "tilt"],
    ["the last ball", RUNNING, "lost"],
    ["a new game", RUNNING, "game"],
  ])("%s ends it at once, lamp and all", (_, events, end) => {
    const { multiball, play } = makeRig();
    play(...events);
    expect(multiball.getSaveLampPhase()).not.toBe("off");
    play(end);
    expect([multiball.getSaveLampPhase(), multiball.isDrainSaved()]).toEqual(["off", false]);
    play("step");
    expect([multiball.getSaveLampPhase(), multiball.isDrainSaved()]).toEqual(["off", false]);
  });
});

describe("Multiball: it is over when one ball is left in all (MBALL-02, 11 D-03, D-22)", () => {
  /** What shows whether and when it ended. */
  const end = ({ multiball }: ReturnType<typeof makeRig>) => ({
    phase: multiball.getPhase(),
    start: multiball.getStartAge(),
    ends: multiball.getEndCount(),
    age: multiball.getEndAge(),
  });

  it("one ball left ends it on that step, and the age of the end goes on", () => {
    const rig = makeRig();
    rig.play(...RUNNING, "step", "step");
    expect(end(rig)).toEqual({ phase: "running", start: 2, ends: 0, age: -1 });
    rig.play("one left");
    expect(end(rig)).toEqual({ phase: "none", start: -1, ends: 1, age: 0 });
    expect([rig.multiball.isRunning(), rig.multiball.isActive()]).toEqual([false, false]);
    expect([rig.multiball.isDrainSaved(), rig.multiball.getSaveLampPhase()]).toEqual([
      false,
      "off",
    ]);
    rig.play("step", "step", "step");
    expect(end(rig)).toEqual({ phase: "none", start: -1, ends: 1, age: 3 });
  });

  it.each([0, 2, 3])("%i balls left do not end it", (left) => {
    const rig = makeRig();
    rig.play(...RUNNING, "step");
    const before = rig.all();
    rig.multiball.onBallsLeft(left);
    expect(rig.all()).toEqual(before);
  });

  it.each<[string, readonly Event[]]>([
    ["with nothing going on", []],
    ["with a lit lock", ["target", "target"]],
    ["with a locked ball", LOCKED],
    ["a second time", [...RUNNING, "one left", "step"]],
  ])("one ball left %s changes nothing", (_, events) => {
    const rig = makeRig();
    rig.play(...events);
    const before = rig.all();
    rig.play("one left");
    expect(rig.all()).toEqual(before);
  });

  it.each<Event>(["lost", "tilt", "game"])("%s ends it too, but is no end of its own", (event) => {
    const rig = makeRig();
    rig.play(...RUNNING, "step", event);
    expect(end(rig)).toEqual({ phase: "none", start: -1, ends: 0, age: -1 });
  });

  it.each<Event>(["lost", "tilt", "game"])("the age of an end is gone after %s", (event) => {
    const rig = makeRig();
    rig.play(...RUNNING, "one left", "step");
    expect(rig.multiball.getEndAge()).toBe(1);
    rig.play(event, "step");
    expect([rig.multiball.getEndAge(), rig.multiball.getEndCount()]).toEqual([-1, 1]);
  });

  it("counting for the next lock starts at zero then (11 D-03)", () => {
    const rig = makeRig();
    rig.play(...RUNNING, "bank", "target", "one left");
    expect(rig.ahead()).toEqual({ lit: false, progress: 0, first: false });
    rig.play("target", "target");
    expect(rig.ahead(), "after two targets").toEqual({ lit: false, progress: 0, first: false });
    rig.play("bank");
    expect(rig.ahead(), "after a bank").toEqual({ lit: false, progress: 1, first: false });
    rig.play("bank");
    expect(rig.ahead(), "after two banks").toEqual({ lit: true, progress: 0, first: false });
  });

  it("the next multiball of the same game has a whole save of its own", () => {
    const rig = makeRig();
    const { multiball, play } = rig;
    play(...RUNNING, ...Array<Event>(2000).fill("step"), "one left");
    play("bank", "bank", "catch", "step", "start");
    expect(multiball.getStartCount()).toBe(2);
    expect([multiball.getStartAge(), multiball.getSaveLampPhase()]).toEqual([0, "steady"]);
    play(...Array<Event>(1439).fill("step"));
    expect(multiball.isDrainSaved()).toBe(true);
    play("step");
    expect(multiball.isDrainSaved()).toBe(false);
    play("one left");
    expect(multiball.getEndCount()).toBe(2);
  });
});

describe("Multiball: what a jackpot pays, and whom it promotes (JACK-01, 11 D-18 to D-21)", () => {
  /** An orbit that brings the jackpot back, and the catch that collects it. */
  const AGAIN: readonly Event[] = ["step", "orbit", "step", "catch"];

  it("40,000 to 140,000 for six in a row, and only the first one promotes", () => {
    const { multiball, ranks, paid, play } = makeRig();
    play(...RUNNING);
    const promoted: boolean[] = [];
    const next: number[] = [];
    for (let i = 0; i < 6; i++) {
      next.push(multiball.getJackpotValue());
      play(...(i === 0 ? (["catch"] as const) : AGAIN));
      expect([multiball.getLastJackpot(), multiball.getJackpotNumber()]).toEqual([paid[i], i + 1]);
      promoted.push(multiball.didJackpotPromote());
    }
    expect(paid).toEqual([40_000, 60_000, 80_000, 100_000, 120_000, 140_000]);
    expect(next).toEqual(paid);
    expect(promoted).toEqual([true, false, false, false, false, false]);
    expect(ranks.getRank()).toBe(2);
    expect(multiball.getRelitCount()).toBe(5);
  });

  it("names the shots that paid the latest eight, the newest first, and -1 for any other (12-03, 12 D-29)", () => {
    const { multiball, play } = makeRig();
    const shots = (...backs: number[]) => backs.map((back) => multiball.getJackpotShot(back));
    play(...RUNNING);
    expect([multiball.getJackpotShot(), ...shots(0, 1, 7)]).toEqual([-1, -1, -1, -1]);
    play("catch");
    expect([multiball.getJackpotShot(), ...shots(0, 1, 7)]).toEqual([750, 750, -1, -1]);
    // Cups that the table does not have, to tell one jackpot from the next.
    for (let id = 751; id < 760; id++) {
      play("step", "orbit", "step");
      multiball.onSwitch("saucer", id);
      expect(shots(0, 1)).toEqual([id, id - 1]);
    }
    expect(multiball.getJackpotCount()).toBe(10);
    expect(shots(0, 1, 2, 3, 4, 5, 6, 7)).toEqual([759, 758, 757, 756, 755, 754, 753, 752]);
    expect(shots(-1, 8, 9, 0.5, NaN, Infinity)).toEqual([-1, -1, -1, -1, -1, -1]);
    // A catch that pays nothing is no shot of a jackpot.
    play("step", "catch", "lost", "game over", "game");
    expect(shots(0)).toEqual([759]);
  });

  it("the next multiball of the game starts at 40,000 and promotes nobody", () => {
    const { multiball, ranks, paid, play } = makeRig();
    play(...RUNNING, "catch", ...AGAIN, "one left");
    // Between the two: the next one is the first of the next multiball.
    expect(multiball.getJackpotValue()).toBe(40_000);
    expect([multiball.getJackpotNumber(), multiball.getLastJackpot()]).toEqual([2, 60_000]);
    play("bank", "bank", "catch");
    expect([multiball.getJackpotNumber(), multiball.getJackpotValue()]).toEqual([0, 40_000]);
    play("step", "start", "catch");
    expect(paid).toEqual([40_000, 60_000, 40_000]);
    expect([multiball.didJackpotPromote(), ranks.getRank()]).toEqual([false, 2]);
    expect([multiball.getJackpotNumber(), multiball.getJackpotCount()]).toEqual([1, 3]);
  });

  it("a new game starts at 40,000 and promotes again", () => {
    const { multiball, ranks, paid, play, jackpot } = makeRig();
    const fresh = jackpot();
    play(...RUNNING, "catch", ...AGAIN, "step", "lost", "game over", "game");
    expect(jackpot()).toEqual({ ...fresh, counts: [2, 1] });
    expect(ranks.getRank()).toBe(1);
    play(...RUNNING, "catch");
    expect(paid).toEqual([40_000, 60_000, 40_000]);
    expect([multiball.didJackpotPromote(), ranks.getRank()]).toEqual([true, 2]);
  });

  it("at rank 5 the first one pays and promotes nobody", () => {
    const { multiball, ranks, paid, play } = makeRig();
    for (let i = 0; i < 4; i++) ranks.promote();
    play(...RUNNING, "catch");
    expect(paid).toEqual([40_000]);
    expect([multiball.didJackpotPromote(), ranks.getRank()]).toEqual([false, 5]);
  });

  it("with an unlit one a catch is plain: no points, no promotion, no mission (empty)", () => {
    const { multiball, missions, ranks, paid, play, jackpot } = makeRig();
    play(...RUNNING, "catch", "step");
    const before = jackpot();
    play("catch");
    expect([multiball.getCatchUse(), multiball.getSaucerUse()]).toEqual(["plain", "plain"]);
    expect(jackpot()).toEqual(before);
    expect([paid.length, ranks.getRank(), missions.getStartCount()]).toEqual([1, 2, 0]);
  });

  it.each<[string, Event[], number[], number, boolean]>([
    [
      "unlit before: the catch collects what the orbit has lit",
      ["orbit", "catch"],
      [60_000],
      1,
      false,
    ],
    ["two orbits light it once", ["orbit", "orbit"], [], 1, true],
    [
      "one that comes after the catch lights it for the next",
      ["orbit", "catch", "orbit"],
      [60_000],
      2,
      true,
    ],
  ])("on one step, %s (ordering)", (_, events, paidNow, relits, lit) => {
    const { multiball, paid, play } = makeRig();
    play(...RUNNING, "catch", "step", ...events);
    expect(paid.slice(1)).toEqual(paidNow);
    expect([multiball.getRelitCount(), multiball.isJackpotLit()]).toEqual([relits, lit]);
  });

  it("lit before an orbit and a catch on one step: one jackpot, and only a later orbit lights it", () => {
    const { multiball, paid, play } = makeRig();
    play(...RUNNING, "step", "orbit", "catch");
    expect(paid).toEqual([40_000]);
    expect([multiball.getRelitCount(), multiball.isJackpotLit()]).toEqual([0, false]);
    play("step", "orbit");
    expect([multiball.getRelitCount(), multiball.isJackpotLit()]).toEqual([1, true]);
  });

  it.each<[string, readonly Event[]]>([
    ["without a multiball", []],
    ["with a lit lock", ["target", "target"]],
    ["while a ball is locked", LOCKED],
    ["after a multiball that ended with it unlit", [...RUNNING, "catch", "one left"]],
  ])("an orbit lights nothing %s", (_, events) => {
    const { play, all } = makeRig();
    play(...events);
    const before = all();
    expect(before.jackpot.lit).toBe(false);
    play("orbit");
    expect(all()).toEqual(before);
  });
});

describe("Multiball: the last chance for a lit jackpot (JACK-01, 11 D-23)", () => {
  it("begins with 360 steps on the step on which one ball is left, and needs a lit jackpot", () => {
    const { multiball, play, jackpot } = makeRig();
    play(...RUNNING, "step");
    expect(jackpot()).toMatchObject({ lit: true, last: [false, 0] });
    play("one left");
    expect(jackpot()).toMatchObject({ lit: true, last: [true, 360], next: 40_000 });
    expect([multiball.getPhase(), multiball.getSaucerUse()]).toEqual(["none", "jackpot"]);

    const unlit = makeRig();
    unlit.play(...RUNNING, "catch", "step", "one left");
    expect(unlit.jackpot()).toMatchObject({ lit: false, last: [false, 0], next: 40_000 });
    expect(unlit.multiball.getSaucerUse()).toBe("mission");
  });

  it("is worth what the next jackpot of that multiball was", () => {
    const { paid, play, jackpot } = makeRig();
    play(...RUNNING, "catch", "step", "orbit", "step", "one left");
    expect(jackpot()).toMatchObject({ lit: true, last: [true, 360], next: 60_000 });
    play("step", "catch");
    expect(paid).toEqual([40_000, 60_000]);
    expect(jackpot()).toMatchObject({ paid: [60_000, 2, false], next: 40_000 });
  });

  it("is over after 360 steps, and stays over", () => {
    const { multiball, play, jackpot } = makeRig();
    play(...LAST_CHANCE);
    for (let i = 1; i < 360; i++) {
      play("step");
      expect(jackpot(), `step ${i}`).toMatchObject({ lit: true, last: [true, 360 - i] });
    }
    for (let i = 360; i < 800; i++) {
      play("step");
      expect(jackpot(), `step ${i}`).toMatchObject({ lit: false, last: [false, 0] });
      expect(multiball.getSaucerUse()).toBe("mission");
    }
  });

  it.each([
    [1, "jackpot", [40_000], 0],
    [359, "jackpot", [40_000], 0],
    [360, "jackpot", [40_000], 0],
    [361, "mission", [], 1],
  ])("a catch on step %i of it is a %s (boundary)", (step, use, points, missionStarts) => {
    const { multiball, missions, paid, play } = makeRig();
    play(...after(LAST_CHANCE, step), "catch");
    expect(multiball.getCatchUse()).toBe(use);
    expect(paid).toEqual(points);
    expect(missions.getStartCount()).toBe(missionStarts);
    expect([multiball.isJackpotLit(), multiball.isLastChance()]).toEqual([false, false]);
  });

  it.each([0, 100, 359])("stands still while the ball is held, after %i steps of it", (before) => {
    const { multiball, play, paid } = makeRig();
    play(...after(LAST_CHANCE, before));
    for (let i = 0; i < 120; i++) {
      play("held step");
      expect(multiball.getLastChanceLeft()).toBe(360 - before);
      expect(multiball.isLastChance()).toBe(true);
    }
    play(...after([], 360 - before), "catch");
    expect(paid).toEqual([40_000]);
  });

  it("an orbit changes neither light nor time, and after it lights nothing", () => {
    const { play, jackpot, paid } = makeRig();
    play(...after(LAST_CHANCE, 100));
    const before = jackpot();
    play("orbit");
    expect(jackpot()).toEqual(before);
    play(...after([], 260), "orbit");
    expect(jackpot()).toMatchObject({ lit: false, last: [false, 0], counts: [0, 0] });
    play("step", "orbit", "catch");
    expect(paid).toEqual([]);

    const collected = makeRig();
    collected.play(...after(LAST_CHANCE, 100), "catch", "step", "orbit");
    expect(collected.jackpot()).toMatchObject({ lit: false, last: [false, 0], counts: [1, 0] });
  });

  it("a catch that collects it starts no mission, also when one could, and the next one may", () => {
    const { multiball, missions, ranks, play } = makeRig();
    play(...after(LAST_CHANCE, 10));
    expect([missions.isReady(), multiball.getSaucerUse()]).toEqual([true, "jackpot"]);
    play("catch");
    expect([multiball.getCatchUse(), multiball.getSaucerUse()]).toEqual(["jackpot", "mission"]);
    expect([missions.getStartCount(), ranks.getRank()]).toEqual([0, 2]);
    expect(missions.getHoldSteps()).toBe(120);
    play("held step", "step", "catch");
    expect([multiball.getCatchUse(), missions.getStartCount()]).toEqual(["mission", 1]);
  });

  it("a lock used in it ends it, and its Double Dawn starts with a jackpot of 40,000", () => {
    const { multiball, paid, play, jackpot } = makeRig();
    play(...RUNNING, "catch", "step", "orbit", "one left", "step", "bank", "bank");
    expect(multiball.isLastChance()).toBe(true);
    expect(multiball.getSaucerUse()).toBe("lock");
    play("catch");
    expect(multiball.getPhase()).toBe("locked");
    expect(jackpot()).toMatchObject({ lit: false, last: [false, 0], next: 40_000 });
    play("held step", "start");
    expect(jackpot()).toMatchObject({ lit: true, last: [false, 0], next: 40_000 });
    play("catch");
    expect(paid).toEqual([40_000, 40_000]);
  });

  it.each<Event>(["tilt", "lost", "game"])("%s ends it on that step", (event) => {
    const { multiball, paid, play, jackpot } = makeRig();
    play(...after(LAST_CHANCE, 5), event);
    expect(jackpot()).toMatchObject({ lit: false, last: [false, 0] });
    expect(multiball.getSaucerUse()).not.toBe("jackpot");
    play("step", "catch");
    expect(paid).toEqual([]);
  });
});

describe("Multiball: how long the ages of the jackpot live (JACK-01)", () => {
  const ages = ({ multiball }: ReturnType<typeof makeRig>) => [
    multiball.getJackpotAge(),
    multiball.getRelitAge(),
  ];
  /** A jackpot three steps ago, and an orbit one step ago. */
  const BOTH: readonly Event[] = [...RUNNING, "catch", "step", "step", "orbit", "step"];

  it("each is 0 at the end of its own step and goes on", () => {
    const rig = makeRig();
    rig.play(...RUNNING);
    expect(ages(rig)).toEqual([-1, -1]);
    rig.play("catch");
    expect(ages(rig)).toEqual([0, -1]);
    rig.play("step", "step", "orbit");
    expect(ages(rig)).toEqual([2, 0]);
    rig.play("step", "catch");
    expect(ages(rig)).toEqual([0, 1]);
    // The end of the multiball stops neither.
    rig.play("step", "one left", "step");
    expect(ages(rig)).toEqual([2, 3]);
  });

  it("that of a jackpot goes on into the tally and the next ball, that of an orbit does not", () => {
    const rig = makeRig();
    rig.play(...BOTH, "lost");
    expect(ages(rig)).toEqual([3, -1]);
    rig.play("step", "serve", "step");
    expect(ages(rig)).toEqual([5, -1]);
    expect(rig.multiball.didJackpotPromote()).toBe(true);
  });

  it.each<Event>(["tilt", "game over", "game"])("both end with: %s", (event) => {
    const rig = makeRig();
    rig.play(...BOTH, event);
    expect(ages(rig)).toEqual([-1, -1]);
    rig.play("step");
    expect(ages(rig)).toEqual([-1, -1]);
  });

  it("what the latest jackpot paid stays for the readers until the next game", () => {
    const rig = makeRig();
    rig.play(...BOTH, "lost", "game over");
    expect(rig.jackpot().paid).toEqual([40_000, 1, true]);
    rig.play("game");
    expect(rig.jackpot().paid).toEqual([0, 0, false]);
  });
});

describe("Multiball: First Light is a mode of it (FINAL-01, 12 D-02 to D-15)", () => {
  /** First Light, `age` steps after its start. */
  function running(age = 0) {
    const rig = makeRig(true);
    rig.play(...after(FIRST_LIGHT, age));
    expect(rig.multiball.firstLight.getStartAge()).toBe(age);
    return rig;
  }

  it("is a multiball for everybody who asks, and never a Double Dawn", () => {
    const { multiball, play, owed } = makeRig(true);
    play("top");
    expect(multiball.getSaucerUse()).toBe("firstLight");
    play("catch");
    const read = () => ({
      phase: multiball.getPhase(),
      flags: [multiball.isActive(), multiball.isRunning(), multiball.isHoldOpen()],
      jackpot: [multiball.isJackpotLit(), multiball.getJackpotValue(), multiball.getSaucerUse()],
      age: multiball.getStartAge(),
    });
    expect(read()).toEqual({
      phase: "locked",
      flags: [true, false, true],
      jackpot: [false, 75_000, "plain"],
      age: -1,
    });
    expect(owed()).toBe(1);
    play("held step", "start");
    const going = {
      phase: "running",
      flags: [true, true, false],
      jackpot: [true, 75_000, "jackpot"],
      age: -1,
    };
    expect(read()).toEqual(going);
    play(...after([], 5639));
    expect(read(), "on its last step").toEqual(going);
    play("step");
    expect(read()).toEqual({ ...going, jackpot: [false, 40_000, "plain"], age: 1440 });
    expect([multiball.getLockCount(), multiball.getStartCount(), owed()]).toEqual([0, 0, 1]);
  });

  it("saves every ball from the catch to its last step, and none from the step of its end on", () => {
    const { multiball, play } = makeRig(true);
    play(...CAUGHT);
    expect(multiball.isDrainSaved()).toBe(true);
    play("held step", "start");
    const lost: number[] = [];
    const lamps: [number, string][] = [];
    for (let age = 0; age < 8000; age++) {
      if (!multiball.isDrainSaved()) lost.push(age);
      const lamp = multiball.getSaveLampPhase();
      if (lamps.at(-1)?.[1] !== lamp) lamps.push([age, lamp]);
      play("step");
    }
    expect([lost[0], lost.length]).toEqual([5640, 8000 - 5640]);
    expect(lamps).toEqual([
      [0, "steady"],
      [5160, "blink"],
      [5400, "off"],
    ]);
  });

  it("the lamp and the save wait with the clock while no ball is in play", () => {
    const { multiball, play, tick } = running(5399);
    expect(multiball.getSaveLampPhase()).toBe("blink");
    for (let i = 0; i < 2000; i++) tick(false, false);
    expect([multiball.getSaveLampPhase(), multiball.isDrainSaved()]).toEqual(["blink", true]);
    play("step");
    expect([multiball.getSaveLampPhase(), multiball.isDrainSaved()]).toEqual(["off", true]);
  });

  it.each(KINDS)("a %s pays 75,000 exactly when it is a main shot", (kind) => {
    const { multiball, paid, send, all } = running(100);
    const before = all();
    send(kind, 7);
    if (kind === "orbit" || kind === "target" || kind === "saucer") {
      expect(paid).toEqual([75_000]);
      expect(multiball.getJackpotShot()).toBe(7);
    } else {
      expect(paid).toEqual([]);
      expect(all()).toEqual(before);
    }
  });

  it("each shot of a step pays, what they paid together is kept, and the next step starts anew", () => {
    const { multiball, paid, target, send, play } = running();
    target(720);
    target(721);
    send("orbit", 740);
    send("orbit", 741);
    send("saucer", 750);
    expect(paid).toEqual([75_000, 75_000, 75_000, 75_000, 75_000]);
    expect(multiball.getLastJackpot()).toBe(375_000);
    const shots = [0, 1, 2, 3, 4, 5].map((back) => multiball.getJackpotShot(back));
    expect(shots).toEqual([750, 741, 740, 721, 720, -1]);
    play("step", "orbit");
    expect(multiball.getLastJackpot()).toBe(75_000);
    expect([multiball.getJackpotCount(), multiball.firstLight.getTotal()]).toEqual([6, 450_000]);
  });

  it("a bank cleared in it counts for no lock, also not for the first target after it", () => {
    const rig = makeRig(true);
    rig.play(...FIRST_LOCK_OVER, "bank");
    expect(rig.ahead()).toEqual({ lit: false, progress: 1, first: false });
    rig.play(...FIRST_LIGHT, "bank", "bank", ...after([], 5640));
    expect(rig.multiball.firstLight.getEndCount()).toBe(1);
    expect(rig.ahead()).toEqual({ lit: false, progress: 1, first: false });
    rig.play("one left", "target");
    expect(rig.ahead(), "one more target").toEqual({ lit: false, progress: 1, first: false });
    rig.play("bank");
    expect(rig.ahead().lit).toBe(true);
  });

  it("it waits while a ball is locked, in Double Dawn and in the last chance", () => {
    const { multiball, play } = makeRig(true);
    play(...LOCKED, "top");
    const use = () => [multiball.firstLight.isLit(), multiball.getSaucerUse()];
    expect(use()).toEqual([true, "plain"]);
    play("held step", "start");
    expect(use()).toEqual([true, "jackpot"]);
    play("one left");
    expect([multiball.isLastChance(), ...use()]).toEqual([true, true, "jackpot"]);
    play(...after([], 361));
    expect(use()).toEqual([true, "firstLight"]);
  });

  it("with the switch off the top rank changes nothing", () => {
    const { multiball, finale, play } = makeRig();
    play("top");
    const before = finale();
    expect([multiball.getSaucerUse(), before.flags]).toEqual(["mission", [false, false, false]]);
    play("catch", ...after([], 6000));
    expect(finale()).toEqual(before);
  });
});

describe("Multiball: how First Light ends (FINAL-01, 12 D-14 to D-19)", () => {
  /** Complete the next mission with made-up hits. Returns what it paid. */
  function nextMission({ missions, send }: ReturnType<typeof makeRig>): number {
    send("saucer", 750);
    const completions = missions.getCompletionCount();
    for (let i = 0; missions.getCompletionCount() === completions; i++) {
      if (i > 100) throw new Error("the mission did not end");
      for (const kind of KINDS) if (kind !== "saucer" && kind !== "target") send(kind);
    }
    return missions.getLastAward();
  }

  it("on time: counted once, with its total, and the missions start afresh at higher values", () => {
    const rig = makeRig(true);
    const { missions, multiball, play } = rig;
    play(...FIRST_LIGHT, "orbit", "step", "orbit", ...after([], 5638));
    expect(multiball.firstLight.getEndCount()).toBe(0);
    play("step");
    expect(rig.finale()).toEqual({
      flags: [false, false, false],
      left: 0,
      paid: [2, 150_000, 2],
      ages: [-1, 0],
      counts: [1, 1, 1],
    });
    expect(multiball.firstLight.didRaise()).toBe(true);
    // Its two balls are a Double Dawn that ends like every other.
    expect([multiball.getStartCount(), multiball.getEndCount()]).toEqual([0, 0]);
    play("one left");
    expect([multiball.getPhase(), multiball.getEndCount()]).toEqual(["none", 1]);
    expect(nextMission(rig)).toBe(100_000);
    expect(missions.getRank()).toBe(5);
  });

  it.each<[string, readonly Event[]]>([
    ["right after the catch", CAUGHT],
    ["on its first step", FIRST_LIGHT],
    ["in the middle", after(FIRST_LIGHT, 3000)],
    ["in its grace", after(FIRST_LIGHT, 5500)],
    ["before the step on which its time is out", after(FIRST_LIGHT, 5639)],
  ])("a tilt %s loses it, and has the missions start afresh all the same", (_, events) => {
    const rig = makeRig(true);
    const { missions, multiball, play } = rig;
    play(...events);
    const starts = events === CAUGHT ? 0 : 1;
    play("tilt");
    const lost = {
      flags: [false, false, false],
      left: 0,
      paid: [0, 0, 0],
      ages: [-1, -1],
      counts: [1, starts, 0],
    };
    expect(rig.finale()).toEqual(lost);
    expect([multiball.getPhase(), multiball.isDrainSaved()]).toEqual(["none", false]);
    play("step", "lost", "serve", ...after([], 6000));
    expect(rig.finale(), "nothing of it goes on").toEqual(lost);
    expect([nextMission(rig), missions.getRank()]).toEqual([100_000, 5]);
  });

  it("a tilt before the catch leaves it lit, and the missions as they are", () => {
    const rig = makeRig(true);
    expect(nextMission(rig)).toBe(50_000);
    rig.play("top", "tilt", "lost", "serve");
    expect(rig.finale().flags).toEqual([true, false, false]);
    expect(rig.missions.getDoneCount()).toBe(1);
  });

  it.each<Event>(["lost", "game over"])("%s while it is on ends it too", (event) => {
    // The session saves every ball, so this is only to be safe: a mode that outlives its turn
    // would save balls for good.
    const { multiball, missions, play, finale } = makeRig(true);
    play(...FIRST_LIGHT, event);
    expect(finale()).toMatchObject({ flags: [false, false, false], ages: [-1, -1] });
    expect([multiball.isDrainSaved(), missions.getDoneCount()]).toEqual([false, 0]);
  });

  it("one ball left ends nothing while it runs", () => {
    const { play, all } = makeRig(true);
    play(...FIRST_LIGHT, "orbit");
    const before = all();
    play("one left");
    expect(all()).toEqual(before);
  });

  it.each<[Event, number]>([
    ["lost", 0],
    ["tilt", -1],
    ["game over", -1],
    ["game", -1],
  ])("after %s the age of its end is %i", (event, age) => {
    const { play, finale } = makeRig(true);
    play(...after(FIRST_LIGHT, 5640));
    expect(finale().ages).toEqual([-1, 0]);
    play(event);
    expect(finale().ages).toEqual([-1, age]);
  });
});
