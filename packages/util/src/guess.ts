import { seededRandom } from "./seeded-random";

export const GUESS_LENGTH = 5;
export const GUESS_TRIES = 6;

/** right place, in the word elsewhere, not in the word */
export type GuessMark = "hit" | "near" | "out";
export type GuessRow = { word: string; marks: GuessMark[] };
export type GuessResult = "short" | "unknown" | "wrong" | "solved" | "lost";

/** A letter is "near" only as often as the answer still has it to give. */
export function markGuess(answer: string, word: string): GuessMark[] {
  const marks: GuessMark[] = Array.from({ length: word.length }, () => "out");
  const left = new Map<string, number>();
  for (let i = 0; i < answer.length; i++) {
    const letter = answer.charAt(i);
    if (word.charAt(i) === letter) marks[i] = "hit";
    else left.set(letter, (left.get(letter) ?? 0) + 1);
  }
  for (let i = 0; i < word.length; i++) {
    const letter = word.charAt(i);
    const spare = left.get(letter) ?? 0;
    if (marks[i] !== "hit" && spare > 0) {
      marks[i] = "near";
      left.set(letter, spare - 1);
    }
  }
  return marks;
}

/**
 * Find the hidden word in six tries. Every word found brings another, and the
 * run goes on until one isn't.
 */
export class GuessGame {
  answer = "";
  rows: GuessRow[] = [];
  typed = "";
  solved = false;
  lost = false;
  streak = 0;
  score = 0;
  private readonly used = new Set<string>();
  private readonly random: () => number;
  private readonly dictionary: ReadonlySet<string>;
  private readonly answers: string[];

  constructor(
    seed: number,
    lists: { dictionary: ReadonlySet<string>; answers: string[] },
  ) {
    this.dictionary = lists.dictionary;
    this.answers = lists.answers;
    this.random = seededRandom(seed);
    this.next();
  }

  press(char: string): void {
    if (this.solved || this.lost || !/^[a-z]$/.test(char)) return;
    if (this.typed.length < GUESS_LENGTH) this.typed += char;
  }

  erase(): void {
    this.typed = this.typed.slice(0, -1);
  }

  /** Hands in the typed word. A refused one costs nothing. */
  submit(): GuessResult | null {
    if (this.solved || this.lost) return null;
    const word = this.typed;
    if (word.length < GUESS_LENGTH) return "short";
    if (!this.dictionary.has(word)) return "unknown";

    this.rows.push({ word, marks: markGuess(this.answer, word) });
    this.typed = "";
    if (word === this.answer) {
      this.solved = true;
      this.streak++;
      // fewer tries and a longer streak score more
      this.score +=
        (GUESS_TRIES + 1 - this.rows.length) * 100 + (this.streak - 1) * 50;
      return "solved";
    }
    if (this.rows.length === GUESS_TRIES) {
      this.lost = true;
      return "lost";
    }
    return "wrong";
  }

  /** The best that is known about each letter guessed. */
  letters(): Map<string, GuessMark> {
    const rank = { out: 0, near: 1, hit: 2 };
    const found = new Map<string, GuessMark>();
    for (const row of this.rows) {
      for (const [i, mark] of row.marks.entries()) {
        const letter = row.word.charAt(i);
        const known = found.get(letter);
        if (known === undefined || rank[mark] > rank[known]) {
          found.set(letter, mark);
        }
      }
    }
    return found;
  }

  /** A fresh word, after one was solved or to start. */
  next(): void {
    if (this.used.size >= this.answers.length) this.used.clear();
    let answer = "";
    do {
      answer = this.answers[
        Math.floor(this.random() * this.answers.length)
      ] as string;
    } while (this.used.has(answer));
    this.used.add(answer);
    this.answer = answer;
    this.rows = [];
    this.typed = "";
    this.solved = false;
  }
}
