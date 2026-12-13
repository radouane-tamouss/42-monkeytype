import { seededRandom } from "./seeded-random";
import { spellingWords } from "./spelling-words";

export const SNAKE_WIDTH = 13;
export const SNAKE_HEIGHT = 9;
/** A golden apple grows you this much, and is gone after this many moves. */
export const GOLD_GROWTH = 3;
export const GOLD_MOVES = 14;
const GOLD_EVERY = 4;
const ROCK_EVERY = 3;
/** A typo makes you this much hungrier. */
const TYPO_MS = 800;

const words = spellingWords.filter(
  (word) => word.length >= 3 && word.length <= 5 && /^[a-z]+$/.test(word),
);

export type Cell = { x: number; y: number };
export type SnakeChoice = { cell: Cell; word: string };
export type SnakeMove = "move" | "eat" | "gold";

/** How long you last without eating: shorter as you eat more. */
export function hungerLimit(eaten: number): number {
  return Math.max(6000, 14_000 - eaten * 300);
}

const same = (a: Cell, b: Cell): boolean => a.x === b.x && a.y === b.y;

/**
 * A snake that moves when you type one of the words next to its head. It dies
 * of hunger, or when it has nowhere left to go.
 */
export class SnakeGame {
  /** head first */
  body: Cell[] = [
    { x: 4, y: 4 },
    { x: 3, y: 4 },
    { x: 2, y: 4 },
  ];
  rocks: Cell[] = [];
  food: Cell;
  gold: (Cell & { moves: number }) | null = null;
  choices: SnakeChoice[] = [];
  typed = "";
  score = 0;
  eaten = 0;
  dead: "hunger" | "trapped" | null = null;
  starvesAt: number;
  private growth = 0;
  private readonly random: () => number;

  constructor(seed: number) {
    this.random = seededRandom(seed);
    this.food = { x: 8, y: 4 };
    this.starvesAt = hungerLimit(0);
    this.offer();
  }

  get head(): Cell {
    return this.body[0] as Cell;
  }

  advanceTo(t: number): void {
    if (this.dead === null && t >= this.starvesAt) this.dead = "hunger";
  }

  /** One typed letter. A full word moves the snake at once. */
  press(t: number, char: string): SnakeMove | "miss" | null {
    this.advanceTo(t);
    if (this.dead !== null || !/^[a-z]$/.test(char)) return null;
    const next = this.typed + char;
    const hit = this.choices.find((choice) => choice.word === next);
    if (hit !== undefined) {
      this.typed = "";
      return this.moveTo(t, hit.cell);
    }
    if (this.choices.some((choice) => choice.word.startsWith(next))) {
      this.typed = next;
      return null;
    }
    this.typed = "";
    this.starvesAt -= TYPO_MS;
    return "miss";
  }

  clear(): void {
    this.typed = "";
  }

  /** Cells next to the head that can be moved to. */
  open(): Cell[] {
    const { x, y } = this.head;
    // the tail moves out of the way, unless the snake is growing
    const body = this.growth > 0 ? this.body : this.body.slice(0, -1);
    return [
      { x, y: y - 1 },
      { x: x + 1, y },
      { x, y: y + 1 },
      { x: x - 1, y },
    ].filter(
      (cell) =>
        cell.x >= 0 &&
        cell.x < SNAKE_WIDTH &&
        cell.y >= 0 &&
        cell.y < SNAKE_HEIGHT &&
        !body.some((it) => same(it, cell)) &&
        !this.rocks.some((it) => same(it, cell)),
    );
  }

  private moveTo(t: number, cell: Cell): SnakeMove {
    this.body.unshift(cell);
    if (this.growth > 0) this.growth--;
    else this.body.pop();

    let move: SnakeMove = "move";
    if (this.gold !== null) {
      if (same(cell, this.gold)) {
        this.score += 100;
        this.growth += GOLD_GROWTH;
        this.gold = null;
        move = "gold";
      } else if (--this.gold.moves <= 0) {
        this.gold = null;
      }
    }
    if (same(cell, this.food)) {
      this.eaten++;
      this.score += 10 * (1 + Math.floor(this.body.length / 10));
      this.growth++;
      this.food = this.freeCell() ?? this.food;
      if (this.eaten % ROCK_EVERY === 0) {
        const rock = this.freeCell(3);
        if (rock !== undefined) this.rocks.push(rock);
      }
      if (this.eaten % GOLD_EVERY === 0) {
        const gold = this.freeCell();
        if (gold !== undefined) this.gold = { ...gold, moves: GOLD_MOVES };
      }
      move = "eat";
    }
    if (move !== "move") this.starvesAt = t + hungerLimit(this.eaten);
    this.offer();
    return move;
  }

  /** New words around the head, each starting with its own letter. */
  private offer(): void {
    const letters = new Set<string>();
    this.choices = this.open().map((cell) => {
      let word = "";
      do {
        word = words[Math.floor(this.random() * words.length)] as string;
      } while (letters.has(word.charAt(0)));
      letters.add(word.charAt(0));
      return { cell, word };
    });
    if (this.choices.length === 0) this.dead = "trapped";
  }

  /** An empty cell, at least `away` steps from the head. */
  private freeCell(away = 2): Cell | undefined {
    const free: Cell[] = [];
    for (let x = 0; x < SNAKE_WIDTH; x++) {
      for (let y = 0; y < SNAKE_HEIGHT; y++) {
        const cell = { x, y };
        const taken = [
          ...this.body,
          ...this.rocks,
          this.food,
          ...(this.gold === null ? [] : [this.gold]),
        ].some((it) => same(it, cell));
        const distance = Math.abs(x - this.head.x) + Math.abs(y - this.head.y);
        if (!taken && distance >= away) free.push(cell);
      }
    }
    return free[Math.floor(this.random() * free.length)];
  }
}
