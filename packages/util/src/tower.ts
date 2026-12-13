import { seededRandom } from "./seeded-random";
import { spellingWords } from "./spelling-words";

/** The picture is this wide; blocks are measured in the same units. */
export const TOWER_WIDTH = 100;
const BASE_WIDTH = 40;
/** A drop this close to the block below counts as perfect. */
const PERFECT = 2;
/** This many perfect drops in a row widen the tower again. */
const GROW_EVERY = 3;
const GROW_BY = 4;

const words = spellingWords.filter((word) => /^[a-z]{3,7}$/.test(word));

export type TowerBlock = { x: number; width: number };
export type TowerDrop = "perfect" | "placed" | "fell";

/** Seconds for the swinging block to cross the picture: faster higher up. */
export function crossingMs(floor: number): number {
  return Math.max(1100, 3200 - floor * 70);
}

/** How long a block can swing before it drops by itself. */
export function patienceMs(floor: number): number {
  return Math.max(3500, 9000 - floor * 180);
}

/**
 * A block swings over the tower. Its word's last letter drops it; what hangs
 * over the block below is cut off, and a clean miss ends the game.
 */
export class TowerGame {
  blocks: TowerBlock[] = [
    { x: (TOWER_WIDTH - BASE_WIDTH) / 2, width: BASE_WIDTH },
  ];
  word = "";
  typed = "";
  score = 0;
  streak = 0;
  over = false;
  /** when the swinging block appeared */
  spawnedAt = 0;
  private readonly random: () => number;

  constructor(seed: number) {
    this.random = seededRandom(seed);
    this.word = this.draw();
  }

  get floor(): number {
    return this.blocks.length - 1;
  }

  get top(): TowerBlock {
    return this.blocks[this.blocks.length - 1] as TowerBlock;
  }

  /** Left edge of the swinging block at time `t`. */
  swing(t: number): number {
    const room = TOWER_WIDTH - this.top.width;
    const passes = (t - this.spawnedAt) / crossingMs(this.floor);
    // there and back, starting from alternate sides
    const at = (passes + (this.floor % 2)) % 2;
    return (at <= 1 ? at : 2 - at) * room;
  }

  /** 1 to 0 before the block drops by itself. */
  patience(t: number): number {
    const left = 1 - (t - this.spawnedAt) / patienceMs(this.floor);
    return Math.min(1, Math.max(0, left));
  }

  advanceTo(t: number): TowerDrop | null {
    const deadline = this.spawnedAt + patienceMs(this.floor);
    if (this.over || t < deadline) return null;
    return this.drop(deadline);
  }

  /** One typed letter. A wrong one starts the word again. */
  press(t: number, char: string): TowerDrop | "miss" | null {
    const late = this.advanceTo(t);
    if (late !== null) return late;
    if (this.over || !/^[a-z]$/.test(char)) return null;
    const next = this.typed + char;
    if (!this.word.startsWith(next)) {
      this.typed = "";
      return "miss";
    }
    this.typed = next;
    return next === this.word ? this.drop(t) : null;
  }

  private drop(t: number): TowerDrop {
    const below = this.top;
    const x = this.swing(t);
    const perfect = Math.abs(x - below.x) <= PERFECT;
    const left = perfect ? below.x : Math.max(x, below.x);
    let width = perfect
      ? below.width
      : Math.min(x, below.x) + below.width - left;
    if (width <= 0) {
      this.over = true;
      return "fell";
    }
    this.streak = perfect ? this.streak + 1 : 0;
    if (perfect && this.streak % GROW_EVERY === 0) {
      width = Math.min(BASE_WIDTH, width + GROW_BY);
    }
    this.blocks.push({
      x: Math.min(left, TOWER_WIDTH - width),
      width,
    });
    this.score += 10 + this.streak * 10;
    this.spawnedAt = t;
    this.typed = "";
    this.word = this.draw();
    return perfect ? "perfect" : "placed";
  }

  /** Longer words higher up. */
  private draw(): string {
    const floor = this.blocks.length - 1;
    const [min, max] = floor < 8 ? [3, 4] : floor < 20 ? [4, 5] : [5, 7];
    let word = this.word;
    while (word === this.word || word.length < min || word.length > max) {
      word = words[Math.floor(this.random() * words.length)] as string;
    }
    return word;
  }
}
