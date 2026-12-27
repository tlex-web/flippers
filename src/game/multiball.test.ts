import { describe, expect, it } from "vitest";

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
 * The rules of the lock and of Double Dawn by themselves (plans 11-07 and 11-09, LOCK-01,
 * MBALL-03): what lights the lock, how long that lasts, what a catch does, and how long lost
 * balls come back. That hits, balls and keys of the real table reach them is in
 * multiball.table.test.ts.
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
 * one is.
 */
type Event =
  "target" | "bank" | "catch" | "start" | "one left" | "tilt" | "lost" | "serve" | "game" | "step";

/** The rules beside real missions, in the order in which the session tells them. */
function makeRig() {
  let clears = 0;
  let owed = 0;
  const ranks = new Ranks(new BestRank(null));
  const missions: Missions = new Missions({ award: () => {} }, ranks, () =>
    multiball.getCatchUse(),
  );
  const multiball: Multiball = new Multiball(
    { award: () => {}, lockBall: () => void owed++ },
    { getClearCount: () => clears },
    missions,
    ranks,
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
  const tick = (inPlay = false, held = false): void => {
    multiball.tick(inPlay, held);
    missions.tick(true);
  };
  const happen = (event: Event): void => {
    switch (event) {
      case "target":
        return target();
      case "bank":
        target(720);
        target(721);
        return target(722, true);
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
      case "step":
        return tick();
    }
  };
  const play = (...events: Event[]): void => events.forEach(happen);
  /** The lock ahead: whether it is lit, how much is done, and whether it is the first one. */
  const ahead = () => ({
    lit: multiball.isLockLit(),
    progress: multiball.getLockProgress(),
    first: multiball.isFirstLock(),
  });
  /** Everything a reader can ask. */
  const all = () => ({
    ...ahead(),
    phase: multiball.getPhase(),
    flags: [multiball.isActive(), multiball.isRunning(), multiball.isHoldOpen()],
    saved: multiball.isDrainSaved(),
    lamp: multiball.getSaveLampPhase(),
    uses: [multiball.getSaucerUse(), multiball.getCatchUse()],
    ages: [multiball.getLockAge(), multiball.getStartAge(), multiball.getEndAge()],
    counts: [
      multiball.getLockLitCount(),
      multiball.getLockCount(),
      multiball.getStartCount(),
      multiball.getEndCount(),
    ],
  });
  play("game");
  return { missions, multiball, send, target, tick, play, ahead, all, owed: () => owed };
}

/** The first ball of a game locked, and then the second one in play. */
const LOCKED: readonly Event[] = ["target", "target", "catch"];
const RUNNING: readonly Event[] = [...LOCKED, "step", "start"];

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
  function after(before: number, ids: readonly number[], clearsBank = false) {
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
    expect(after(before, [720, 721])).toEqual(LIT_ONCE);
    expect(after(before, [721, 720])).toEqual(LIT_ONCE);
  });

  it("three on one step light it once, and that bank does not count for the next lock", () => {
    expect(after(0, [720, 721, 722], true)).toEqual(LIT_ONCE);
    expect(after(0, [722, 721, 720], true)).toEqual(LIT_ONCE);
    expect(after(1, [720, 721, 722], true)).toEqual(LIT_ONCE);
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
      const situations: readonly (readonly Event[])[] = [
        [],
        ["target"],
        ["target", "target"],
        LOCKED,
        RUNNING,
        [...FIRST_LOCK_OVER, "bank"],
      ];
      for (const events of situations) {
        const { play, all, multiball } = makeRig();
        play(...events);
        const before = all();
        for (let i = 0; i < 20; i++) multiball.onSwitch(kind);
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
    // A catch starts missions again.
    expect(rig.multiball.getSaucerUse()).toBe("mission");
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
