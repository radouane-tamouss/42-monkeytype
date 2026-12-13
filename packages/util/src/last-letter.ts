import { seededRandom } from "./seeded-random";

export const LAST_LETTER_START_MS = 20_000;
export const LAST_LETTER_MAX_MS = 30_000;
/** Time bought by each letter of a word, before the run gets long. */
const LETTER_MS = 700;
const starts = "abcdefghilmnoprstw";

export type LastLetterRefusal = "start" | "short" | "used" | "unknown";
export type LastLetterResult = LastLetterRefusal | "taken" | "over";

/**
 * Each word starts with the last letter of the one before. Words buy time, less
 * of it as the chain grows, until the clock runs out.
 */
export class LastLetterGame {
  letter: string;
  typed = "";
  score = 0;
  words: string[] = [];
  over = false;
  endsAt = LAST_LETTER_START_MS;
  private readonly used = new Set<string>();
  private readonly dictionary: ReadonlySet<string>;

  constructor(seed: number, dictionary: ReadonlySet<string>) {
    this.dictionary = dictionary;
    const random = seededRandom(seed);
    this.letter = starts.charAt(Math.floor(random() * starts.length));
  }

  /** Longer words are asked for as the chain grows. */
  get minLength(): number {
    return Math.min(5, 3 + Math.floor(this.words.length / 12));
  }

  advanceTo(t: number): void {
    if (t >= this.endsAt) this.over = true;
  }

  press(t: number, char: string): void {
    this.advanceTo(t);
    if (!this.over && /^[a-z]$/.test(char)) this.typed += char;
  }

  erase(): void {
    this.typed = this.typed.slice(0, -1);
  }

  /** Hands in the typed word. A refused one costs only time. */
  submit(t: number): LastLetterResult | null {
    this.advanceTo(t);
    if (this.over) return "over";
    const word = this.typed;
    if (word === "") return null;
    this.typed = "";
    if (!word.startsWith(this.letter)) return "start";
    if (word.length < this.minLength) return "short";
    if (this.used.has(word)) return "used";
    if (!this.dictionary.has(word)) return "unknown";

    this.used.add(word);
    this.words.push(word);
    this.letter = word.charAt(word.length - 1);
    this.score += word.length * word.length;
    const bought = (word.length * LETTER_MS) / (1 + this.words.length / 20);
    this.endsAt = Math.min(t + LAST_LETTER_MAX_MS, this.endsAt + bought);
    return "taken";
  }
}
