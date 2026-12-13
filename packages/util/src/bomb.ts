import { seededRandom } from "./seeded-random";

export const BOMB_LIVES = 2;
export const BOMB_MAX_LIVES = 3;
/** Use all of these across your words to win a life back. */
export const BOMB_ALPHABET = "abcdefghilmnoprstuvwy";

export type BombRefusal = "letters" | "used" | "unknown";
export type BombResult = BombRefusal | "defused" | "life" | "boom";

/** Time to answer: shorter every round. */
export function fuseMs(round: number): number {
  return Math.max(4000, 10_000 - round * 200);
}

/** How many of the common words must hold a fragment for it to be asked. */
function rarest(round: number): number {
  if (round < 6) return 40;
  return round < 18 ? 20 : 8;
}

/** Two and three letter pieces, with the number of words holding each. */
function countFragments(words: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const word of words) {
    const found = new Set<string>();
    for (const size of [2, 3]) {
      for (let i = 0; i + size <= word.length; i++) {
        found.add(word.slice(i, i + size));
      }
    }
    for (const part of found) {
      if (/^[a-z]+$/.test(part)) counts.set(part, (counts.get(part) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * Type a word holding the bomb's letters before the fuse burns down. A word
 * works only once a game; running out of lives ends it.
 */
export class BombGame {
  lives = BOMB_LIVES;
  round = 0;
  score = 0;
  fragment = "";
  typed = "";
  collected = new Set<string>();
  /** when the current fragment was asked */
  askedAt = 0;
  private readonly used = new Set<string>();
  private readonly fragments: Map<string, number>;
  private readonly random: () => number;
  private readonly dictionary: ReadonlySet<string>;

  /**
   * @param dictionary every word that is accepted
   * @param common everyday words, which the fragments are picked from
   */
  constructor(
    seed: number,
    lists: { dictionary: ReadonlySet<string>; common: string[] },
  ) {
    this.dictionary = lists.dictionary;
    this.random = seededRandom(seed);
    this.fragments = countFragments(lists.common);
    this.ask(0);
  }

  get over(): boolean {
    return this.lives <= 0;
  }

  /** 1 to 0 as the fuse burns. */
  fuse(t: number): number {
    const left = 1 - (t - this.askedAt) / fuseMs(this.round);
    return Math.min(1, Math.max(0, left));
  }

  advanceTo(t: number): "boom" | null {
    if (this.over || this.fuse(t) > 0) return null;
    this.lives--;
    this.typed = "";
    if (!this.over) this.ask(t);
    return "boom";
  }

  press(t: number, char: string): "boom" | null {
    const late = this.advanceTo(t);
    if (late === null && !this.over && /^[a-z]$/.test(char)) {
      this.typed += char;
    }
    return late;
  }

  erase(): void {
    this.typed = this.typed.slice(0, -1);
  }

  /** Hands in the typed word. A refused one costs only time. */
  submit(t: number): BombResult | null {
    const late = this.advanceTo(t);
    if (late !== null) return late;
    const word = this.typed;
    if (this.over || word === "") return null;
    this.typed = "";
    if (!word.includes(this.fragment)) return "letters";
    if (this.used.has(word)) return "used";
    if (!this.dictionary.has(word)) return "unknown";

    this.used.add(word);
    this.score += word.length * 10 + Math.round(this.fuse(t) * 50);
    for (const letter of word) {
      if (BOMB_ALPHABET.includes(letter)) this.collected.add(letter);
    }
    let result: BombResult = "defused";
    if (this.collected.size === BOMB_ALPHABET.length) {
      this.collected.clear();
      this.lives = Math.min(BOMB_MAX_LIVES, this.lives + 1);
      result = "life";
    }
    this.round++;
    this.ask(t);
    return result;
  }

  private ask(t: number): void {
    const min = rarest(this.round);
    let pool = [...this.fragments].filter(([, count]) => count >= min);
    // a small word list may have nothing that common
    if (pool.length === 0) pool = [...this.fragments];
    let next = this.fragment;
    while (next === this.fragment && pool.length > 1) {
      next = (
        pool[Math.floor(this.random() * pool.length)] as [string, number]
      )[0];
    }
    this.fragment = next || (pool[0]?.[0] ?? "");
    this.askedAt = t;
  }
}
