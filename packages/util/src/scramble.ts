import { seededRandom } from "./seeded-random";
import { spellingWords } from "./spelling-words";

export const SCRAMBLE_START_MS = 40_000;
export const SCRAMBLE_MAX_MS = 60_000;
const SOLVE_MS = 4000;
const SKIP_MS = 5000;

const words = spellingWords.filter((word) => /^[a-z]{4,7}$/.test(word));
const sorted = (word: string): string => word.split("").sort().join("");

export type ScrambleResult = "solved" | "wrong";

/**
 * Put the letters back in order. Every word solved buys time and skipping costs
 * it; the run ends with the clock.
 */
export class ScrambleGame {
  answer = "";
  jumbled = "";
  typed = "";
  score = 0;
  solved = 0;
  streak = 0;
  over = false;
  endsAt = SCRAMBLE_START_MS;
  private readonly random: () => number;
  private readonly dictionary: ReadonlySet<string>;

  constructor(seed: number, dictionary: ReadonlySet<string>) {
    this.random = seededRandom(seed);
    this.dictionary = dictionary;
    this.draw();
  }

  advanceTo(t: number): void {
    if (t >= this.endsAt) this.over = true;
  }

  /** One typed letter. Using all of them hands the word in. */
  press(t: number, char: string): ScrambleResult | null {
    this.advanceTo(t);
    if (this.over || !/^[a-z]$/.test(char)) return null;
    this.typed += char;
    if (this.typed.length < this.answer.length) return null;

    const word = this.typed;
    this.typed = "";
    // any real word made of the same letters counts
    const right =
      word === this.answer ||
      (sorted(word) === sorted(this.answer) && this.dictionary.has(word));
    if (!right) {
      this.streak = 0;
      return "wrong";
    }
    this.solved++;
    this.streak++;
    this.score += word.length * 10 + Math.min(this.streak - 1, 10) * 5;
    this.endsAt = Math.min(t + SCRAMBLE_MAX_MS, this.endsAt + SOLVE_MS);
    this.draw();
    return "solved";
  }

  erase(): void {
    this.typed = this.typed.slice(0, -1);
  }

  /** Gives up on a word, for time. Returns what it was. */
  skip(t: number): string | null {
    this.advanceTo(t);
    if (this.over) return null;
    const missed = this.answer;
    this.streak = 0;
    this.typed = "";
    this.endsAt -= SKIP_MS;
    this.draw();
    return missed;
  }

  /** Longer words the more you solve. */
  private draw(): void {
    const max = Math.min(7, 4 + Math.floor(this.solved / 5));
    let next = this.answer;
    while (next === this.answer || next.length > max || next.length < max - 1) {
      next = words[Math.floor(this.random() * words.length)] as string;
    }
    this.answer = next;

    const letters = next.split("");
    // a word of one repeated letter could never look jumbled
    do {
      for (let i = letters.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [letters[i], letters[j]] = [letters[j] as string, letters[i] as string];
      }
      this.jumbled = letters.join("");
    } while (this.jumbled === next && new Set(letters).size > 1);
  }
}
