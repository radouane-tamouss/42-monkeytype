import { seededRandom } from "./seeded-random";
import { spellingWords } from "./spelling-words";

export const CHAIN_COLUMNS = 6;
export const CHAIN_ROWS = 9;
export const CHAIN_COLOURS = 4;
const START_ROWS = 4;
/** A pop this soon after the last one keeps the combo going. */
const COMBO_MS = 3000;
const MAX_COMBO = 5;
/** A group this big stops the rows for a while. */
export const FREEZE_SIZE = 5;
export const FREEZE_MS = 4000;

const words = spellingWords.filter(
  (word) => word.length >= 3 && word.length <= 5 && /^[a-z]+$/.test(word),
);

export type ChainTile = { id: number; word: string; colour: number };

export type ChainPop = {
  tiles: { id: number; column: number; row: number; colour: number }[];
  points: number;
};

/** Time between new rows: it shrinks as the game goes on. */
export function rowDelay(rowsAdded: number): number {
  return Math.max(2500, 7000 - rowsAdded * 180);
}

/**
 * Columns of word blocks, row 0 at the bottom. Typing a block's word pops it
 * with every touching block of its colour; new rows push up from below.
 */
export class ChainGame {
  columns: ChainTile[][] = Array.from({ length: CHAIN_COLUMNS }, () => []);
  typed = "";
  score = 0;
  combo = 0;
  popped = 0;
  misses = 0;
  over = false;
  /** when the next row comes up, in ms from the start */
  nextRowAt: number;
  frozenUntil = 0;
  private rowsAdded = 0;
  private lastPopAt = -COMBO_MS;
  private nextId = 1;
  private readonly random: () => number;

  constructor(seed: number) {
    this.random = seededRandom(seed);
    for (let i = 0; i < START_ROWS; i++) this.addRow();
    this.rowsAdded = 0;
    this.nextRowAt = rowDelay(0);
  }

  /** Brings up the rows that are due at time `t`. */
  advanceTo(t: number): void {
    while (!this.over && t >= this.nextRowAt) {
      this.addRow();
      this.nextRowAt += rowDelay(this.rowsAdded);
    }
  }

  /**
   * One typed letter. A full word pops at once; a letter that leads to no
   * word is a miss and breaks the combo.
   */
  press(t: number, char: string): ChainPop | "miss" | null {
    this.advanceTo(t);
    if (this.over || !/^[a-z]$/.test(char)) return null;
    const next = this.typed + char;
    const tiles = this.columns.flat();
    const hit = tiles.find((tile) => tile.word === next);
    if (hit !== undefined) {
      this.typed = "";
      return this.pop(t, hit);
    }
    if (tiles.some((tile) => tile.word.startsWith(next))) {
      this.typed = next;
      return null;
    }
    this.typed = "";
    this.combo = 0;
    this.misses++;
    return "miss";
  }

  /** Gives up on the word being typed. */
  clear(): void {
    this.typed = "";
  }

  /** The block and all blocks of its colour that touch it, directly or not. */
  group(tile: ChainTile): ChainTile[] {
    const found = new Set<ChainTile>([tile]);
    for (const current of found) {
      const column = this.columns.findIndex((it) => it.includes(current));
      const row = this.columns[column]?.indexOf(current) ?? -1;
      for (const [c, r] of [
        [column - 1, row],
        [column + 1, row],
        [column, row - 1],
        [column, row + 1],
      ] as const) {
        const other = this.columns[c]?.[r];
        if (other?.colour === current.colour) found.add(other);
      }
    }
    return [...found];
  }

  private pop(t: number, hit: ChainTile): ChainPop {
    const group = this.group(hit);
    const gone = group.map((tile) => {
      const column = this.columns.findIndex((it) => it.includes(tile));
      const row = this.columns[column]?.indexOf(tile) ?? 0;
      return { id: tile.id, column, row, colour: tile.colour };
    });
    this.combo =
      t - this.lastPopAt <= COMBO_MS ? Math.min(MAX_COMBO, this.combo + 1) : 1;
    this.lastPopAt = t;
    const points = group.length * group.length * 10 * this.combo;
    this.score += points;
    this.popped += group.length;
    if (group.length >= FREEZE_SIZE) {
      this.nextRowAt += FREEZE_MS;
      this.frozenUntil = t + FREEZE_MS;
    }
    // what was above falls down
    this.columns = this.columns.map((column) =>
      column.filter((tile) => !group.includes(tile)),
    );
    // an emptied board is filled again at once
    if (this.columns.every((column) => column.length === 0)) this.addRow();
    return { tiles: gone, points };
  }

  private addRow(): void {
    this.rowsAdded++;
    for (const column of this.columns) {
      column.unshift({
        id: this.nextId++,
        word: this.drawWord(),
        colour: Math.floor(this.random() * CHAIN_COLOURS),
      });
    }
    if (this.columns.some((column) => column.length > CHAIN_ROWS)) {
      this.over = true;
    }
  }

  /** No word on the board may start another one, or it couldn't be typed. */
  private drawWord(): string {
    const used = this.columns.flat().map((tile) => tile.word);
    let word = "";
    do {
      word = words[Math.floor(this.random() * words.length)] as string;
    } while (used.some((it) => it.startsWith(word) || word.startsWith(it)));
    return word;
  }
}
