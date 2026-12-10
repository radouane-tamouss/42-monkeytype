export type RaceDifficulty = "easy" | "normal" | "expert";
type Phase = "grid" | "countdown" | "racing" | "finished";
export type RaceCar = {
  id: string;
  name: string;
  progress: number;
  isYou: boolean;
  finished: boolean;
  finishMs: number | null;
};
type RaceSnapshot = {
  phase: Phase;
  countdown: number;
  elapsedMs: number;
  index: number;
  current: string;
  cars: RaceCar[];
  place: number;
  wpm: number;
  accuracy: number;
  completed: boolean;
};
const speeds = {
  easy: [25, 32, 38],
  normal: [45, 55, 65],
  expert: [75, 90, 105],
};
const LIMIT_MS = 180_000;
const MAX_EXTRA = 8;

function correctPrefix(a: string, b: string): number {
  let length = 0;
  while (length < a.length && a[length] === b[length]) {
    length++;
  }
  return length;
}

export class RaceEngine {
  private phase: Phase = "grid";
  private startsAt = 0;
  private elapsedMs = 0;
  private index = 0;
  private current = "";
  private attempts = 0;
  private errors = 0;
  private cars: RaceCar[] = [];
  private difficulty: RaceDifficulty | null;
  private length: number;
  readonly words: string[];

  /** Without a difficulty there are no computer cars (multiplayer). */
  constructor(words: string[], difficulty: RaceDifficulty | null) {
    if (words.length === 0) throw new Error("Race needs words");
    this.words = words;
    this.difficulty = difficulty;
    this.length = words.join(" ").length;
    const bots = difficulty === null ? [] : ["apex", "drift", "turbo"];
    this.cars = ["you", ...bots].map((name) => ({
      id: name,
      name,
      progress: 0,
      isYou: name === "you",
      finished: false,
      finishMs: null,
    }));
  }

  start(now: number, countdownMs = 3000): void {
    if (this.phase !== "grid") return;
    this.startsAt = now + countdownMs;
    this.phase = "countdown";
  }

  tick(now: number): void {
    if (this.phase === "grid" || this.phase === "finished") return;
    if (now < this.startsAt) return;
    this.phase = "racing";
    this.elapsedMs = Math.min(
      LIMIT_MS,
      Math.max(this.elapsedMs, now - this.startsAt),
    );
    this.cars.slice(1).forEach((car, index) => {
      const wpm = speeds[this.difficulty ?? "normal"][index] ?? 40;
      const duration = (this.length / (wpm * 5)) * 60_000;
      car.progress = Math.min(1, this.elapsedMs / duration);
      if (car.progress === 1) {
        car.finished = true;
        car.finishMs = duration;
      }
    });
    if (this.elapsedMs >= LIMIT_MS) this.phase = "finished";
  }

  /**
   * `value` is the word being typed. A trailing space moves on, but only past
   * a correct word.
   */
  input(value: string, now: number): void {
    this.tick(now);
    if (this.phase !== "racing") return;
    const word = this.words[this.index] ?? "";
    const space = value.indexOf(" ");
    const typed = (space === -1 ? value : value.slice(0, space)).slice(
      0,
      word.length + MAX_EXTRA,
    );
    for (let i = correctPrefix(typed, this.current); i < typed.length; i++) {
      this.attempts++;
      if (typed[i] !== word[i]) this.errors++;
    }
    this.current = typed;

    const last = this.index === this.words.length - 1;
    if (typed === word && (last || space !== -1)) {
      this.index++;
      this.current = "";
    }

    const player = this.cars[0];
    if (player === undefined) return;
    const done = this.words
      .slice(0, this.index)
      .reduce((sum, item) => sum + item.length + 1, 0);
    player.progress = Math.min(
      1,
      (done + correctPrefix(this.current, this.words[this.index] ?? "")) /
        this.length,
    );
    if (this.index === this.words.length) {
      player.finished = true;
      player.finishMs = this.elapsedMs;
      this.phase = "finished";
    }
  }

  snapshot(now: number): RaceSnapshot {
    const player = this.cars[0];
    return {
      phase: this.phase,
      countdown: Math.max(1, Math.ceil((this.startsAt - now) / 1000)),
      elapsedMs: this.elapsedMs,
      index: this.index,
      current: this.current,
      cars: this.cars.map((car) => ({ ...car })),
      place:
        1 +
        this.cars
          .slice(1)
          .filter(
            (car) =>
              car.progress > (player?.progress ?? 0) ||
              (car.finished &&
                (car.finishMs ?? Infinity) <= (player?.finishMs ?? Infinity)),
          ).length,
      wpm:
        this.elapsedMs > 0
          ? Math.round(
              ((player?.progress ?? 0) * this.length) /
                5 /
                (this.elapsedMs / 60_000),
            )
          : 0,
      accuracy:
        this.attempts === 0
          ? 100
          : Math.round((1 - this.errors / this.attempts) * 100),
      completed: player?.finished ?? false,
    };
  }
}
