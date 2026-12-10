import { describe, expect, it, beforeEach } from "vitest";

import {
  AttackEngine,
  createAttackWordPicker,
  createLetterPicker,
  filterAttackWords,
  filterWordsOfLength,
  __testing,
} from "../../src/ts/play/attack/engine";

describe("filterAttackWords", () => {
  it("keeps letters-only words in the difficulty length band", () => {
    const words = ["a", "to", "cat", "word", "longerword", "don't", "Hi"];
    expect(filterAttackWords(words, "easy")).toEqual([
      "to",
      "cat",
      "word",
      "hi",
    ]);
    expect(filterAttackWords(words, "expert")).toEqual(["word", "longerword"]);
  });
});

describe("filterWordsOfLength", () => {
  it("keeps exact-length letter words", () => {
    expect(filterWordsOfLength(["a", "to", "cat", "be", "don't"], 2)).toEqual([
      "to",
      "be",
    ]);
  });
});

describe("AttackEngine", () => {
  beforeEach(() => {
    __testing.resetNextId();
  });

  it("starts with one target and full lives", () => {
    const engine = new AttackEngine();
    engine.start("easy", () => "cat");
    const snap = engine.getSnapshot();
    expect(snap.phase).toBe("playing");
    expect(snap.lives).toBe(5);
    expect(snap.targets).toHaveLength(1);
    expect(snap.targets[0]?.word).toBe("cat");
  });

  it("locks and destroys a word letter by letter", () => {
    const engine = new AttackEngine();
    engine.start("easy", () => "cat");
    expect(engine.handleKey("c")).toBe(true);
    expect(engine.getSnapshot().lockedId).not.toBeNull();
    expect(engine.handleKey("a")).toBe(true);
    expect(engine.handleKey("t")).toBe(true);
    const snap = engine.getSnapshot();
    expect(snap.targets).toHaveLength(0);
    expect(snap.wordsDestroyed).toBe(1);
    expect(snap.score).toBeGreaterThan(0);
    expect(snap.combo).toBe(1);
  });

  it("reports the impact without changing the target’s approach", () => {
    const engine = new AttackEngine();
    engine.start("easy", () => "cat");
    __testing.setAllTargetY(engine, 0.5);
    engine.handleKey("c");
    expect(engine.getSnapshot().targets[0]?.y).toBe(0.5);
    expect(engine.drainFx()).toMatchObject([{ kind: "hit", y: 0.5 }]);
  });

  it("keeps typed letters and breaks combo on a wrong letter", () => {
    const engine = new AttackEngine();
    engine.start("easy", () => "cat");
    engine.handleKey("c");
    engine.handleKey("x");
    const snap = engine.getSnapshot();
    expect(snap.lockedId).toBe(snap.targets[0]?.id);
    expect(snap.combo).toBe(0);
    expect(snap.targets[0]?.matched).toBe(1);
    engine.handleKey("a");
    engine.handleKey("t");
    expect(engine.getSnapshot().wordsDestroyed).toBe(1);
  });

  it("loses a life when a target breaches", () => {
    const engine = new AttackEngine();
    engine.start("easy", () => "cat");
    const id = engine.getSnapshot().targets[0]?.id;
    expect(id).toBeDefined();
    __testing.setAllTargetY(engine, 1);
    engine.tick(16);
    const snap = engine.getSnapshot();
    expect(snap.lives).toBe(4);
    expect(snap.targets.every((t) => t.id !== id)).toBe(true);
  });

  it("ends the run when lives hit zero", () => {
    const engine = new AttackEngine();
    engine.start("expert", () => "ab");
    for (let i = 0; i < 500; i++) engine.tick(200);
    expect(engine.getSnapshot().phase).toBe("over");
    expect(engine.getSnapshot().lives).toBe(0);
  });

  it("clears the first formation before the next wave", () => {
    const engine = new AttackEngine();
    engine.start("normal", () => "cat");
    const kinds = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const [target] = engine.getSnapshot().targets;
      if (target !== undefined) {
        kinds.add(target.kind);
        for (const char of target.word) engine.handleKey(char);
      }
      engine.tick(50);
      if (engine.getSnapshot().waveBreakMs > 0) break;
    }

    expect(kinds.has("fighter") || kinds.has("scout")).toBe(true);
    const cleared = engine.getSnapshot();
    expect(cleared.wave).toBe(1);
    expect(cleared.targets).toHaveLength(0);
    expect(cleared.waveBreakMs).toBeGreaterThan(0);
    expect(engine.handleKey("a")).toBe(false);

    for (let i = 0; i < 28; i++) engine.tick(50);
    expect(engine.getSnapshot().wave).toBe(2);
  });

  it("releases letter drones when a carrier reaches mid-screen", () => {
    const engine = new AttackEngine();
    engine.start(
      "expert",
      () => "ship",
      () => "go",
      () => "x",
    );
    __testing.forceCarrierAtMid(engine);
    engine.tick(16);
    const drones = engine
      .getSnapshot()
      .targets.filter((t) => t.kind === "drone");
    expect(drones.length).toBeGreaterThan(0);
    expect(drones.every((d) => d.word === "x")).toBe(true);
    expect(engine.drainFx().some((fx) => fx.kind === "launch")).toBe(true);
  });

  it("fires 2-letter shuttles from launchers", () => {
    const engine = new AttackEngine();
    engine.start(
      "normal",
      () => "ship",
      () => "go",
      () => "x",
    );
    const targets = (
      engine as unknown as {
        targets: {
          id: number;
          word: string;
          matched: number;
          kind: string;
          x: number;
          y: number;
          speed: number;
          released: boolean;
          nextLaunchMs: number;
        }[];
      }
    ).targets;
    targets.length = 0;
    targets.push({
      id: 99,
      word: "ship",
      matched: 0,
      kind: "launcher",
      x: 50,
      y: 0.3,
      speed: 0.05,
      released: false,
      nextLaunchMs: 0,
    });
    engine.tick(16);
    const shuttles = engine
      .getSnapshot()
      .targets.filter((t) => t.kind === "shuttle");
    expect(shuttles).toHaveLength(1);
    expect(shuttles[0]?.word).toBe("go");
  });

  it("returns to menu via goToMenu", () => {
    const engine = new AttackEngine();
    engine.start("normal", () => "word");
    engine.goToMenu();
    expect(engine.getSnapshot().phase).toBe("menu");
    expect(engine.getSnapshot().targets).toHaveLength(0);
  });
});

describe("createAttackWordPicker", () => {
  it("falls back when the pool is empty", () => {
    expect(createAttackWordPicker([])()).toBe("type");
  });
});

describe("createLetterPicker", () => {
  it("returns a single letter", () => {
    expect(createLetterPicker()()).toMatch(/^[a-z]$/);
  });
});
