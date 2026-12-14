import { seededRandom } from "./seeded-random";
import { spellingWords } from "./spelling-words";

/** Games where things move across the screen and their words stop them. */
export const ACTION_IDS = ["slice", "zombies", "balloons"] as const;
export type ActionId = (typeof ACTION_IDS)[number];

export const ACTION_LIVES = 3;
/** how long ice slows everything down */
export const FREEZE_MS = 4000;
const SLOWED = 0.35;
/** a longer pause, like a hidden tab, doesn't count */
const MAX_STEP_MS = 100;

export type ThingKind = "plain" | "bomb" | "big" | "gold" | "ice";

export type Thing = {
  key: number;
  kind: ThingKind;
  word: string;
  /** words left to type before it goes */
  hp: number;
  /** game time it appeared, and how long it takes to get across */
  born: number;
  life: number;
  /** where it travels: its column, or its row */
  lane: number;
  /** slice: how high it is thrown, and how far it drifts */
  reach: number;
  drift: number;
};

export type Place = { x: number; y: number };
export type Pop = Place & { kind: ThingKind; points: number; at: number };
export type ActionResult = "miss" | "typed" | "hit" | "kill" | "bomb";

const words = spellingWords.filter((word) => /^[a-z]{3,9}$/.test(word));

type Rules = {
  /** ms between new things, at first and at the fastest */
  every: [number, number];
  /** ms to get across, at first and at the fastest */
  life: [number, number];
  special: [ThingKind, number][];
};

const rules: Record<ActionId, Rules> = {
  slice: {
    every: [1700, 700],
    life: [6500, 3800],
    special: [
      ["bomb", 0.14],
      ["gold", 0.06],
      ["ice", 0.05],
    ],
  },
  zombies: {
    every: [2600, 1100],
    life: [13_000, 7000],
    special: [
      ["big", 0.18],
      ["ice", 0.06],
    ],
  },
  balloons: {
    every: [1900, 750],
    life: [9000, 4800],
    special: [
      ["gold", 0.07],
      ["ice", 0.07],
    ],
  },
};

export class ActionGame {
  lives = ACTION_LIVES;
  score = 0;
  kills = 0;
  combo = 0;
  typed = "";
  things: Thing[] = [];
  /** the last things taken out, for the page to animate */
  pops: Pop[] = [];
  /** game time, which ice slows down */
  clock = 0;
  private last = 0;
  private frozenUntil = 0;
  private nextAt = 0;
  private made = 0;
  private readonly id: ActionId;
  private readonly random: () => number;

  constructor(id: ActionId, seed: number) {
    this.id = id;
    this.random = seededRandom(seed);
    this.spawn();
  }

  get over(): boolean {
    return this.lives <= 0;
  }

  get level(): number {
    return 1 + Math.floor(this.kills / 8);
  }

  get frozen(): boolean {
    return this.last < this.frozenUntil;
  }

  /** How far across it is, 0 to 1. */
  progress(thing: Thing): number {
    return Math.min(1, Math.max(0, (this.clock - thing.born) / thing.life));
  }

  /** Where to draw it, as parts of the board from the top left. */
  place(thing: Thing): Place {
    const p = this.progress(thing);
    if (this.id === "zombies") return { x: 1 - p, y: thing.lane };
    if (this.id === "balloons") return { x: thing.lane, y: 1 - p };
    // thrown up from the bottom and falling back
    return {
      x: thing.lane + thing.drift * p,
      y: 1 - thing.reach * 4 * p * (1 - p),
    };
  }

  /** Moves everything on to the real time `t`. Returns whether a life went. */
  advanceTo(t: number): boolean {
    const step = Math.min(MAX_STEP_MS, Math.max(0, t - this.last));
    this.clock += step * (this.frozen ? SLOWED : 1);
    this.last = t;
    if (this.over) return false;

    let hurt = false;
    this.things = this.things.filter((thing) => {
      if (this.progress(thing) < 1) return true;
      // bombs are meant to fall, bonuses are only missed
      if (thing.kind === "plain" || thing.kind === "big") {
        this.lives--;
        this.combo = 0;
        hurt = true;
      }
      return false;
    });
    if (!this.things.some((it) => it.word.startsWith(this.typed))) {
      this.typed = "";
    }
    if (this.clock >= this.nextAt || this.things.length === 0) this.spawn();
    return hurt;
  }

  press(t: number, char: string): ActionResult | null {
    this.advanceTo(t);
    if (this.over) return null;
    const next = this.typed + char.toLowerCase();
    const aimed = this.things.filter((it) => it.word.startsWith(next));
    if (aimed.length === 0) {
      this.combo = 0;
      return "miss";
    }
    this.typed = next;
    const thing = aimed.find((it) => it.word === next);
    if (thing === undefined) return "typed";
    this.typed = "";

    if (thing.hp > 1) {
      thing.hp--;
      thing.word = this.freshWord(thing);
      // the shot knocks it back
      thing.born += thing.life * 0.08;
      return "hit";
    }
    const place = this.place(thing);
    this.things = this.things.filter((it) => it !== thing);
    if (thing.kind === "bomb") {
      this.lives--;
      this.combo = 0;
      this.pop(place, thing.kind, 0);
      return "bomb";
    }
    this.kills++;
    this.combo++;
    const times = Math.min(5, 1 + Math.floor(this.combo / 5));
    const points =
      next.length * 10 * times * (thing.kind === "gold" ? 5 : 1) +
      (thing.kind === "big" ? 100 : 0);
    this.score += points;
    if (thing.kind === "ice") this.frozenUntil = t + FREEZE_MS;
    this.pop(place, thing.kind, points);
    return "kill";
  }

  clear(): void {
    this.typed = "";
  }

  private pop(place: Place, kind: ThingKind, points: number): void {
    this.pops = [
      ...this.pops.slice(-5),
      { ...place, kind, points, at: this.last },
    ];
  }

  /** 0 at the start, 1 once the game is as fast as it gets */
  private get pressure(): number {
    return Math.min(1, (this.level - 1) / 10);
  }

  private between([from, to]: [number, number]): number {
    return from + (to - from) * this.pressure;
  }

  /** A word starting with a letter no other word on screen starts with. */
  private freshWord(self?: Thing, max = 0): string {
    const taken = new Set(
      this.things.filter((it) => it !== self).map((it) => it.word.charAt(0)),
    );
    const longest = max > 0 ? max : Math.min(9, 4 + Math.floor(this.level / 2));
    let word = "";
    do {
      word = words[Math.floor(this.random() * words.length)] as string;
    } while (word.length > longest || taken.has(word.charAt(0)));
    return word;
  }

  /** A column away from the ones just used, so words don't cover each other. */
  private freeColumn(): number {
    const recent = this.things.slice(-3).map((it) => it.lane);
    let best = 0;
    let room = -1;
    for (let i = 0; i < 6; i++) {
      const lane = 0.05 + this.random() * 0.85;
      const gap = Math.min(1, ...recent.map((it) => Math.abs(it - lane)));
      if (gap > room) {
        best = lane;
        room = gap;
      }
    }
    return best;
  }

  private spawn(): void {
    this.nextAt = this.clock + this.between(rules[this.id].every);
    if (this.things.length >= Math.min(8, 3 + Math.floor(this.level / 2))) {
      return;
    }
    let kind: ThingKind = "plain";
    let roll = this.random();
    for (const [special, chance] of rules[this.id].special) {
      if (roll < chance) {
        // nothing special first, so the game can be learnt
        if (this.made > 3) kind = special;
        break;
      }
      roll -= chance;
    }
    this.made++;
    const slower = kind === "big" ? 1.5 : 1;
    this.things.push({
      key: this.made,
      kind,
      word: this.freshWord(),
      hp: kind === "big" ? 3 : 1,
      born: this.clock,
      life: this.between(rules[this.id].life) * slower,
      // rows for the walkers, columns for the rest, kept off the edges
      lane:
        this.id === "zombies"
          ? (Math.floor(this.random() * 4) + 0.5) / 4
          : this.freeColumn(),
      reach: 0.55 + this.random() * 0.3,
      drift: this.random() * 0.2 - 0.05,
    });
  }
}
