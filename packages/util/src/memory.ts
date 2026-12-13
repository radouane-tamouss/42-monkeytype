import { seededRandom } from "./seeded-random";
import { spellingWords } from "./spelling-words";

export const MEMORY_LIVES = 3;
const FIRST_COUNT = 3;

const words = spellingWords.filter((word) => /^[a-z]{3,6}$/.test(word));

export type MemoryResult = "right" | "cleared" | "wrong";

/** How long a level's words stay up: a little less for each one, higher up. */
export function showMs(count: number): number {
  return 1000 + count * Math.max(450, 900 - count * 30);
}

/**
 * Words are shown, then typed back from memory in order. Each level has one
 * more; a wrong word costs a life and the level starts over with new ones.
 */
export class MemoryGame {
  level = 1;
  lives = MEMORY_LIVES;
  score = 0;
  words: string[] = [];
  /** how many of them have been typed back */
  done = 0;
  typed = "";
  private readonly random: () => number;

  constructor(seed: number) {
    this.random = seededRandom(seed);
    this.draw();
  }

  get over(): boolean {
    return this.lives <= 0;
  }

  press(char: string): void {
    if (!this.over && /^[a-z]$/.test(char)) this.typed += char;
  }

  erase(): void {
    this.typed = this.typed.slice(0, -1);
  }

  submit(): MemoryResult | null {
    const word = this.typed;
    if (this.over || word === "") return null;
    this.typed = "";
    if (word !== this.words[this.done]) {
      this.lives--;
      if (!this.over) this.draw();
      return "wrong";
    }
    this.score += word.length * this.level;
    this.done++;
    if (this.done < this.words.length) return "right";
    this.level++;
    this.draw();
    return "cleared";
  }

  /** New words for this level, none twice. */
  private draw(): void {
    const next = new Set<string>();
    while (next.size < FIRST_COUNT + this.level - 1) {
      next.add(words[Math.floor(this.random() * words.length)] as string);
    }
    this.words = [...next];
    this.done = 0;
  }
}
