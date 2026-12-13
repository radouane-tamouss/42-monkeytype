import { seededRandom } from "./seeded-random";
import { spellingWords } from "./spelling-words";

export const SWEEPER_WIDTH = 8;
export const SWEEPER_HEIGHT = 6;
export const SWEEPER_MAX_MS = 45_000;
const START_MS = 30_000;
const OPEN_MS = 3000;
const TYPO_MS = 2000;
const CLEAR_MS = 15_000;

const words = spellingWords.filter((word) => /^[a-z]{3,5}$/.test(word));

export type SweeperCell = {
  word: string;
  mine: boolean;
  open: boolean;
  flag: boolean;
  /** mines in the cells around this one */
  near: number;
};
export type SweeperMove = "open" | "flag" | "clear" | "boom";

export function mineCount(level: number): number {
  return Math.min(16, 5 + level);
}

/**
 * A minefield opened by typing the words on its cells. Every cleared field
 * brings one with more mines; it ends on a mine, or when the time runs out.
 */
export class SweeperGame {
  cells: SweeperCell[] = [];
  level = 1;
  score = 0;
  typed = "";
  over: "mine" | "time" | null = null;
  endsAt = START_MS;
  private mined = false;
  private readonly random: () => number;

  constructor(seed: number) {
    this.random = seededRandom(seed);
    this.lay();
  }

  advanceTo(t: number): void {
    if (this.over === null && t >= this.endsAt) this.over = "time";
  }

  /** The cells touching the one at `index`. */
  around(index: number): number[] {
    const x = index % SWEEPER_WIDTH;
    const y = Math.floor(index / SWEEPER_WIDTH);
    const found: number[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const [nx, ny] = [x + dx, y + dy];
        if (
          (dx !== 0 || dy !== 0) &&
          nx >= 0 &&
          nx < SWEEPER_WIDTH &&
          ny >= 0 &&
          ny < SWEEPER_HEIGHT
        ) {
          found.push(ny * SWEEPER_WIDTH + nx);
        }
      }
    }
    return found;
  }

  /**
   * One typed letter. A full word opens its cell, or with `flag` marks it as a
   * mine instead.
   */
  press(t: number, char: string, flag = false): SweeperMove | "miss" | null {
    this.advanceTo(t);
    if (this.over !== null || !/^[a-z]$/.test(char)) return null;
    const next = this.typed + char;
    const closed = this.cells.filter((cell) => !cell.open);
    const hit = closed.find((cell) => cell.word === next);
    if (hit !== undefined) {
      this.typed = "";
      if (flag || hit.flag) {
        // typing a flagged word only takes the flag away, never opens it
        hit.flag = !hit.flag;
        return "flag";
      }
      return this.open(t, this.cells.indexOf(hit));
    }
    if (closed.some((cell) => cell.word.startsWith(next))) {
      this.typed = next;
      return null;
    }
    this.typed = "";
    this.endsAt -= TYPO_MS;
    return "miss";
  }

  clear(): void {
    this.typed = "";
  }

  private open(t: number, index: number): SweeperMove {
    if (!this.mined) this.mine(index);
    const cell = this.cells[index] as SweeperCell;
    if (cell.mine) {
      cell.open = true;
      this.over = "mine";
      return "boom";
    }
    // an empty cell opens its neighbours too
    const queue = [index];
    for (const at of queue) {
      const current = this.cells[at] as SweeperCell;
      if (current.open) continue;
      current.open = true;
      current.flag = false;
      this.score += 10 * this.level;
      if (current.near === 0) queue.push(...this.around(at));
    }
    this.endsAt = Math.min(t + SWEEPER_MAX_MS, this.endsAt + OPEN_MS);
    if (this.cells.every((it) => it.mine || it.open)) {
      // the time left is worth points
      this.score += Math.ceil((this.endsAt - t) / 1000) * 10;
      this.level++;
      this.endsAt = Math.min(t + SWEEPER_MAX_MS, this.endsAt + CLEAR_MS);
      this.lay();
      return "clear";
    }
    return "open";
  }

  /** A new field of words. The mines come with the first cell opened. */
  private lay(): void {
    this.mined = false;
    this.cells = [];
    for (let i = 0; i < SWEEPER_WIDTH * SWEEPER_HEIGHT; i++) {
      let word = "";
      // no word may start another one, or it couldn't be typed
      do {
        word = words[Math.floor(this.random() * words.length)] as string;
      } while (
        this.cells.some(
          (it) => it.word.startsWith(word) || word.startsWith(it.word),
        )
      );
      this.cells.push({
        word,
        mine: false,
        open: false,
        flag: false,
        near: 0,
      });
    }
  }

  /** Lays the mines away from the first cell, so it is always a safe start. */
  private mine(first: number): void {
    this.mined = true;
    const safe = new Set([first, ...this.around(first)]);
    const free = this.cells.map((_, i) => i).filter((i) => !safe.has(i));
    for (let n = 0; n < mineCount(this.level); n++) {
      const [at] = free.splice(Math.floor(this.random() * free.length), 1);
      (this.cells[at as number] as SweeperCell).mine = true;
    }
    for (const [i, cell] of this.cells.entries()) {
      cell.near = this.around(i).filter(
        (at) => (this.cells[at] as SweeperCell).mine,
      ).length;
    }
  }
}
