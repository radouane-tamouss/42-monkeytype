import { seededRandom } from "./seeded-random";
import { spellingWords } from "./spelling-words";

export const DUNGEON_HEALTH = 30;
const HEAL = 8;
const REST = 6;
const MAX_COMBO = 5;
/** A typo brings the monster's next hit this much closer. */
const TYPO_MS = 500;

export const DUNGEON_MOVES = ["strike", "smash", "heal"] as const;
export type DungeonMove = (typeof DUNGEON_MOVES)[number];

const lengths: Record<DungeonMove, [number, number]> = {
  strike: [3, 4],
  heal: [5, 6],
  smash: [7, 9],
};
const damage: Record<DungeonMove, number> = { strike: 6, smash: 16, heal: 0 };

const words = spellingWords.filter((word) => /^[a-z]+$/.test(word));
const byMove = Object.fromEntries(
  DUNGEON_MOVES.map((move) => {
    const [min, max] = lengths[move];
    return [move, words.filter((w) => w.length >= min && w.length <= max)];
  }),
) as Record<DungeonMove, string[]>;

export type Monster = {
  kind: number;
  boss: boolean;
  health: number;
  maxHealth: number;
  attack: number;
  /** time between its hits */
  everyMs: number;
  hitsAt: number;
};
export type DungeonResult = DungeonMove | "kill" | "hit" | "miss";

/** Every fifth floor has a boss, with twice the health. */
function monsterAt(floor: number, t: number): Monster {
  const boss = floor % 5 === 0;
  const health = (18 + floor * 6) * (boss ? 2 : 1);
  const everyMs = Math.max(3000, 7000 - floor * 200);
  return {
    kind: (floor - 1) % 5,
    boss,
    health,
    maxHealth: health,
    attack: 3 + Math.ceil(floor * 0.8),
    everyMs,
    hitsAt: t + everyMs,
  };
}

/**
 * Fight down a dungeon by typing: each move has its own word. The monster hits
 * on a timer, and the run ends when your health does.
 */
export class DungeonGame {
  health = DUNGEON_HEALTH;
  floor = 1;
  score = 0;
  combo = 0;
  typed = "";
  monster: Monster = monsterAt(1, 0);
  offers: Record<DungeonMove, string> = { strike: "", smash: "", heal: "" };
  private readonly random: () => number;

  constructor(seed: number) {
    this.random = seededRandom(seed);
    for (const move of DUNGEON_MOVES) this.draw(move);
  }

  get over(): boolean {
    return this.health <= 0;
  }

  advanceTo(t: number): "hit" | null {
    let result: "hit" | null = null;
    while (!this.over && t >= this.monster.hitsAt) {
      this.health = Math.max(0, this.health - this.monster.attack);
      this.monster.hitsAt += this.monster.everyMs;
      result = "hit";
    }
    return result;
  }

  /** One typed letter. A full word makes its move at once. */
  press(t: number, char: string): DungeonResult | null {
    const hit = this.advanceTo(t);
    if (this.over || !/^[a-z]$/.test(char)) return hit;
    const next = this.typed + char;
    const move = DUNGEON_MOVES.find((it) => this.offers[it] === next);
    if (move !== undefined) return this.make(t, move);
    if (DUNGEON_MOVES.some((it) => this.offers[it].startsWith(next))) {
      this.typed = next;
      return hit;
    }
    this.typed = "";
    this.combo = 0;
    this.monster.hitsAt -= TYPO_MS;
    return "miss";
  }

  clear(): void {
    this.typed = "";
  }

  private make(t: number, move: DungeonMove): DungeonResult {
    this.typed = "";
    this.draw(move);
    if (move === "heal") {
      this.health = Math.min(DUNGEON_HEALTH, this.health + HEAL);
    } else {
      this.monster.health -= damage[move] + this.combo;
    }
    this.combo = Math.min(MAX_COMBO, this.combo + 1);
    if (this.monster.health > 0) return move;

    this.score += this.floor * (this.monster.boss ? 200 : 100);
    this.floor++;
    this.health = Math.min(DUNGEON_HEALTH, this.health + REST);
    this.monster = monsterAt(this.floor, t);
    return "kill";
  }

  /** A new word, with a first letter no other move starts with. */
  private draw(move: DungeonMove): void {
    const pool = byMove[move];
    const taken = new Set(
      DUNGEON_MOVES.filter((it) => it !== move).map((it) =>
        this.offers[it].charAt(0),
      ),
    );
    let word = this.offers[move];
    while (word === this.offers[move] || taken.has(word.charAt(0))) {
      word = pool[Math.floor(this.random() * pool.length)] as string;
    }
    this.offers[move] = word;
  }
}
