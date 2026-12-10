import type { AttackResult } from "@monkeytype/schemas/attack";

import {
  ATTACK_DIFFICULTIES,
  SHIP_SPEED,
  type AttackDifficulty,
  type AttackDifficultyConfig,
  type AttackShipKind,
} from "./config";

export type AttackTarget = {
  id: number;
  word: string;
  matched: number;
  kind: AttackShipKind;
  /** Lane position as a percent of the arena height. */
  x: number;
  /** Approach progress from entry (0) to breach (1). */
  y: number;
  speed: number;
  /** Carrier already dropped its drones. */
  released: boolean;
  /** Launcher countdown until next shuttle (ms). */
  nextLaunchMs: number;
};

export type AttackPhase = "menu" | "playing" | "over";

export type AttackFx =
  | { kind: "hit"; targetId: number; x: number; y: number }
  | { kind: "destroy"; targetId: number; x: number; y: number }
  | { kind: "miss" }
  | { kind: "breach"; x: number; y: number }
  | { kind: "launch"; x: number; y: number };

export type AttackSnapshot = {
  phase: AttackPhase;
  difficulty: AttackDifficulty;
  lives: number;
  score: number;
  combo: number;
  wave: number;
  waveBreakMs: number;
  targets: AttackTarget[];
  lockedId: number | null;
  wordsDestroyed: number;
  correctChars: number;
  totalKeypresses: number;
  elapsedMs: number;
};

export type AttackWordPicker = () => string;

const WAVE_BREAK_MS = 1400;
const CARRIER_RELEASE_Y = 0.45;
const formations = [
  [50, 34, 66, 18, 82],
  [18, 82, 34, 66, 50],
  [82, 66, 50, 34, 18],
] as const;

let nextId = 1;

function cloneTargets(targets: AttackTarget[]): AttackTarget[] {
  return targets.map((t) => ({ ...t }));
}

function isMainShip(kind: AttackShipKind): boolean {
  return (
    kind === "fighter" ||
    kind === "scout" ||
    kind === "launcher" ||
    kind === "carrier"
  );
}

export class AttackEngine {
  private phase: AttackPhase = "menu";
  private difficulty: AttackDifficulty = "normal";
  private config: AttackDifficultyConfig = ATTACK_DIFFICULTIES.normal;
  private lives = 0;
  private score = 0;
  private combo = 0;
  private wave = 1;
  private waveBreakMs = 0;
  private launched = 0;
  private targets: AttackTarget[] = [];
  private lockedId: number | null = null;
  private wordsDestroyed = 0;
  private correctChars = 0;
  private totalKeypresses = 0;
  private elapsedMs = 0;
  private spawnAccumMs = 0;
  private pickWord: AttackWordPicker = () => "type";
  private pickShuttle: AttackWordPicker = () => "go";
  private pickDrone: AttackWordPicker = () => "a";
  private pendingFx: AttackFx[] = [];

  getSnapshot(): AttackSnapshot {
    return {
      phase: this.phase,
      difficulty: this.difficulty,
      lives: this.lives,
      score: this.score,
      combo: this.combo,
      wave: this.wave,
      waveBreakMs: this.waveBreakMs,
      targets: cloneTargets(this.targets),
      lockedId: this.lockedId,
      wordsDestroyed: this.wordsDestroyed,
      correctChars: this.correctChars,
      totalKeypresses: this.totalKeypresses,
      elapsedMs: this.elapsedMs,
    };
  }

  /** Drain FX queued since the last call (hit beams, destroys, misses). */
  drainFx(): AttackFx[] {
    const fx = this.pendingFx;
    this.pendingFx = [];
    return fx;
  }

  goToMenu(): void {
    this.phase = "menu";
    this.targets = [];
    this.lockedId = null;
    this.combo = 0;
    this.pendingFx = [];
  }

  start(
    difficulty: AttackDifficulty,
    pickWord: AttackWordPicker,
    pickShuttle: AttackWordPicker = () => "go",
    pickDrone: AttackWordPicker = () => "a",
  ): void {
    this.difficulty = difficulty;
    this.config = ATTACK_DIFFICULTIES[difficulty];
    this.pickWord = pickWord;
    this.pickShuttle = pickShuttle;
    this.pickDrone = pickDrone;
    this.phase = "playing";
    this.lives = this.config.lives;
    this.score = 0;
    this.combo = 0;
    this.wave = 1;
    this.waveBreakMs = 0;
    this.launched = 0;
    this.targets = [];
    this.lockedId = null;
    this.wordsDestroyed = 0;
    this.correctChars = 0;
    this.totalKeypresses = 0;
    this.elapsedMs = 0;
    this.spawnAccumMs = this.config.spawnIntervalMs * 0.35;
    this.pendingFx = [];
    this.spawnTarget();
  }

  /** Advance the simulation by `dtMs` milliseconds. */
  tick(dtMs: number): void {
    if (this.phase !== "playing") return;
    if (dtMs <= 0) return;

    const capped = Math.min(dtMs, 50);
    if (this.waveBreakMs > 0) {
      this.waveBreakMs = Math.max(0, this.waveBreakMs - capped);
      if (this.waveBreakMs === 0) {
        this.wave += 1;
        this.launched = 0;
        this.spawnAccumMs = 0;
        this.spawnTarget();
      }
      return;
    }

    this.elapsedMs += capped;
    this.spawnAccumMs += capped;

    const speedMul = Math.pow(this.config.speedScalePerWave, this.wave - 1);
    for (const target of this.targets) {
      target.y += target.speed * speedMul * (capped / 1000);
      if (target.kind === "launcher" && !target.released) {
        target.nextLaunchMs -= capped;
      }
    }

    this.releaseCarriers();
    this.fireLaunchers();

    const breached = this.targets.filter((t) => t.y >= 1);
    if (breached.length > 0) {
      for (const t of breached) {
        if (this.lockedId === t.id) this.lockedId = null;
        this.lives -= 1;
        this.combo = 0;
        this.pendingFx.push({ kind: "breach", x: t.x, y: 1 });
      }
      const breachedIds = new Set(breached.map((t) => t.id));
      this.targets = this.targets.filter((t) => !breachedIds.has(t.id));
      if (this.lives <= 0) {
        this.lives = 0;
        this.phase = "over";
        this.targets = [];
        this.lockedId = null;
        return;
      }
    }

    if (this.launched >= this.config.shipsPerWave) {
      if (this.targets.length === 0) this.waveBreakMs = WAVE_BREAK_MS;
      return;
    }

    // Later waves arrive in pairs, with a short gap between each pair.
    const cadence = this.wave === 1 ? 1 : this.launched % 2 === 1 ? 0.55 : 1.45;
    const spawnEvery =
      this.config.spawnIntervalMs *
      Math.pow(this.config.spawnScalePerWave, this.wave - 1) *
      cadence;
    if (this.spawnAccumMs >= spawnEvery) {
      this.spawnAccumMs = this.spawnTarget() ? 0 : spawnEvery;
    }
  }

  /**
   * Handle a printable character. Returns whether the key affected the game.
   */
  handleKey(key: string): boolean {
    if (this.phase !== "playing" || this.waveBreakMs > 0) return false;
    if (key.length !== 1) return false;
    const char = key.toLowerCase();
    if (!/[a-z]/.test(char)) return false;

    this.totalKeypresses += 1;

    if (this.lockedId === null) {
      const candidates = this.targets.filter(
        (t) => t.matched === 0 && t.word.startsWith(char),
      );
      if (candidates.length === 0) {
        this.combo = 0;
        this.pendingFx.push({ kind: "miss" });
        return true;
      }
      candidates.sort((a, b) => b.y - a.y);
      const pick = candidates[0];
      if (pick === undefined) return true;
      this.lockedId = pick.id;
      pick.matched = 1;
      this.correctChars += 1;
      this.hitTarget(pick);
      return true;
    }

    const locked = this.targets.find((t) => t.id === this.lockedId);
    if (locked === undefined) {
      this.lockedId = null;
      return this.handleKey(char);
    }

    const expected = locked.word[locked.matched];
    if (expected === char) {
      locked.matched += 1;
      this.correctChars += 1;
      this.hitTarget(locked);
      return true;
    }

    this.combo = 0;
    this.pendingFx.push({ kind: "miss" });
    return true;
  }

  private hitTarget(target: AttackTarget): void {
    if (target.matched >= target.word.length) {
      this.destroyTarget(target.id);
      return;
    }

    this.pendingFx.push({
      kind: "hit",
      targetId: target.id,
      x: target.x,
      y: target.y,
    });
  }

  private destroyTarget(id: number): void {
    const target = this.targets.find((t) => t.id === id);
    if (target === undefined) return;

    this.pendingFx.push({
      kind: "destroy",
      targetId: target.id,
      x: target.x,
      y: target.y,
    });

    this.targets = this.targets.filter((t) => t.id !== id);
    if (this.lockedId === id) this.lockedId = null;

    this.combo += 1;
    this.wordsDestroyed += 1;
    const lengthBonus = target.word.length * 10;
    const comboBonus = Math.floor(this.combo * 2);
    this.score += lengthBonus + comboBonus;
  }

  private releaseCarriers(): void {
    for (const carrier of this.targets) {
      if (
        carrier.kind !== "carrier" ||
        carrier.released ||
        carrier.y < CARRIER_RELEASE_Y
      ) {
        continue;
      }
      carrier.released = true;
      const count = this.config.dronesPerCarrier;
      for (let i = 0; i < count; i++) {
        if (this.targets.length >= this.config.maxTargets) break;
        const lane =
          ((((carrier.x - 20 + (i * 40) / Math.max(count - 1, 1)) % 80) + 80) %
            80) +
          10;
        this.pushShip({
          kind: "drone",
          word: this.pickDrone(),
          x: lane,
          y: Math.min(carrier.y + 0.02, 0.92),
        });
      }
      this.pendingFx.push({ kind: "launch", x: carrier.x, y: carrier.y });
    }
  }

  private fireLaunchers(): void {
    for (const launcher of this.targets) {
      if (launcher.kind !== "launcher" || launcher.nextLaunchMs > 0) continue;
      if (this.targets.length >= this.config.maxTargets) {
        launcher.nextLaunchMs = this.config.shuttleIntervalMs;
        continue;
      }
      launcher.nextLaunchMs = this.config.shuttleIntervalMs;
      this.pushShip({
        kind: "shuttle",
        word: this.pickShuttle(),
        x: Math.min(90, Math.max(10, launcher.x + (Math.random() * 16 - 8))),
        y: Math.min(launcher.y + 0.04, 0.9),
      });
      this.pendingFx.push({ kind: "launch", x: launcher.x, y: launcher.y });
    }
  }

  private chooseKind(): AttackShipKind {
    const { carrierFromWave, launcherFromWave } = this.config;
    if (
      this.wave >= carrierFromWave &&
      this.launched === 0 &&
      this.config.dronesPerCarrier > 0
    ) {
      return "carrier";
    }
    if (
      this.wave >= launcherFromWave &&
      this.launched > 0 &&
      this.launched % 3 === 0
    ) {
      return "launcher";
    }
    if (this.launched % 3 === 1) return "scout";
    return "fighter";
  }

  private pushShip(options: {
    kind: AttackShipKind;
    word: string;
    x: number;
    y: number;
  }): void {
    if (options.word.length === 0) return;
    this.targets.push({
      id: nextId++,
      word: options.word,
      matched: 0,
      kind: options.kind,
      x: options.x,
      y: options.y,
      speed: this.config.baseSpeed * SHIP_SPEED[options.kind],
      released: false,
      nextLaunchMs:
        options.kind === "launcher" ? this.config.shuttleIntervalMs * 0.55 : 0,
    });
  }

  private spawnTarget(): boolean {
    if (this.targets.length >= this.config.maxTargets) return false;
    if (this.launched >= this.config.shipsPerWave) return false;

    const formation =
      formations[(this.wave - 1) % formations.length] ?? formations[0];
    const lane = formation[this.launched % formation.length];
    if (
      lane === undefined ||
      this.targets.some((target) => target.x === lane && target.y < 0.4)
    ) {
      return false;
    }

    const kind = this.chooseKind();
    const word = this.pickWord();
    if (word.length === 0) return false;

    this.pushShip({ kind, word, x: lane, y: 0 });
    this.launched += 1;
    return true;
  }
}

/** A finished game, as the leaderboard takes it. */
export function toAttackRun(final: AttackSnapshot): AttackResult {
  return {
    difficulty: final.difficulty,
    score: final.score,
    wave: final.wave,
    wpm:
      final.elapsedMs === 0
        ? 0
        : Math.round((final.correctChars / 5) * (60_000 / final.elapsedMs)),
    acc:
      final.totalKeypresses === 0
        ? 0
        : Math.round((final.correctChars / final.totalKeypresses) * 100),
    // frame times are fractional, the server takes whole milliseconds
    elapsedMs: Math.max(Math.round(final.elapsedMs), 1),
  };
}

/** Filter a language word list down to letters-only words in a length band. */
export function filterAttackWords(
  words: string[],
  difficulty: AttackDifficulty,
): string[] {
  const { minLen, maxLen } = ATTACK_DIFFICULTIES[difficulty];
  return words
    .map((w) => w.toLowerCase())
    .filter(
      (w) => w.length >= minLen && w.length <= maxLen && /^[a-z]+$/.test(w),
    );
}

export function filterWordsOfLength(words: string[], length: number): string[] {
  return words
    .map((w) => w.toLowerCase())
    .filter((w) => w.length === length && /^[a-z]+$/.test(w));
}

export function createAttackWordPicker(pool: string[]): AttackWordPicker {
  if (pool.length === 0) {
    return () => "type";
  }
  return () => pool[Math.floor(Math.random() * pool.length)] as string;
}

export function createLetterPicker(): AttackWordPicker {
  const letters = "abcdefghijklmnopqrstuvwxyz";
  return () => letters[Math.floor(Math.random() * letters.length)] as string;
}

export const __testing = {
  resetNextId: (): void => {
    nextId = 1;
  },
  setAllTargetY: (engine: AttackEngine, y: number): void => {
    for (const target of (engine as unknown as { targets: { y: number }[] })
      .targets) {
      target.y = y;
    }
  },
  forceCarrierAtMid: (engine: AttackEngine): void => {
    const targets = (
      engine as unknown as {
        targets: AttackTarget[];
        config: AttackDifficultyConfig;
      }
    ).targets;
    const carrier = targets.find((t) => t.kind === "carrier");
    if (carrier !== undefined) {
      carrier.y = CARRIER_RELEASE_Y;
      carrier.released = false;
      return;
    }
    targets.push({
      id: nextId++,
      word: "carrier",
      matched: 0,
      kind: "carrier",
      x: 50,
      y: CARRIER_RELEASE_Y,
      speed: 0.05,
      released: false,
      nextLaunchMs: 0,
    });
  },
  isMainShip,
};
