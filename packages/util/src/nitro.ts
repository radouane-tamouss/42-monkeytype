/**
 * Nitro, a typing racer: the same race runs in the browser and on the server.
 *
 * A race is a seed plus the keys pressed (with their time), nothing else. The
 * server plays the keys back to get the score, so a score can't be made up.
 * Only integers, `+`, `-`, `*` and `/` are used, which every JavaScript engine
 * computes the same way.
 */

export const NITRO_LANES = 3;
export const NITRO_DURATION_MS = 60_000;
/** How many words are shown ahead of the current one in each lane. */
export const NITRO_WORDS_AHEAD = 4;
export const NITRO_STEP_MS = 10;
export const NITRO_MAX_KEYS = 1500;

export type NitroKey = {
  /** milliseconds after the start */
  t: number;
  /** a letter, or a space to jump */
  c: string;
};

export type NitroCar = { posCm: number; lane: number; hit?: boolean };

/** A car this far ahead (in cm) touches the player's car. */
export const NITRO_HIT_CM = 900;

export const NITRO_BASE_SPEED = 1200; // cm/s
export const NITRO_MAX_SPEED = 6500;
const BASE_SPEED = NITRO_BASE_SPEED;
const MAX_SPEED = NITRO_MAX_SPEED;
const DECAY_PER_STEP = 1.2; // cm/s lost every step: stop typing and you slow down
const LETTER_BOOST = 14; // every right letter pushes the car
const BOOST_BASE = 40;
const BOOST_PER_LETTER = 20;
const NEAR_MISS_BOOST = 250; // jumping over a car
const TYPO_PENALTY = 100; // a wrong key costs a little speed
const CRASH_KEEP_PERCENT = 40;
const STUN_MS = 600;
const JUMP_MS = 700;
const MAX_CHARGES = 3;
const START_CHARGES = 1;
const WORDS_PER_CHARGE = 4;
const FIRST_CAR_CM = 7000;
const CAR_GAP_MIN_CM = 6000;
const CAR_GAP_START_CM = 9000;
const CAR_GAP_SPREAD_CM = 6000;
const CARS_AHEAD_CM = 20_000;

const WORDS = [
  "ace",
  "bag",
  "bit",
  "cat",
  "dog",
  "end",
  "fix",
  "gap",
  "hex",
  "ink",
  "jam",
  "key",
  "log",
  "map",
  "net",
  "ops",
  "pop",
  "raw",
  "set",
  "tab",
  "bash",
  "boot",
  "byte",
  "call",
  "char",
  "code",
  "core",
  "data",
  "disk",
  "drop",
  "edit",
  "exit",
  "file",
  "flag",
  "fork",
  "free",
  "grep",
  "hash",
  "heap",
  "init",
  "jump",
  "kill",
  "link",
  "loop",
  "make",
  "node",
  "norm",
  "open",
  "pipe",
  "port",
  "push",
  "read",
  "root",
  "sort",
  "swap",
  "task",
  "text",
  "undo",
  "void",
  "wait",
  "yank",
  "zero",
  "brake",
  "build",
  "clang",
  "close",
  "debug",
  "error",
  "force",
  "input",
  "label",
  "merge",
  "parse",
  "queue",
  "stack",
  "shell",
  "table",
  "union",
  "value",
  "write",
  "array",
  "break",
  "clone",
  "float",
  "index",
  "limit",
  "macro",
  "owner",
  "print",
  "turbo",
  "nitro",
  "wheel",
  "track",
  "lane",
  "boost",
  "pedal",
  "pilot",
  "static",
  "struct",
  "return",
  "malloc",
  "buffer",
  "branch",
  "commit",
  "engine",
  "fusion",
  "gadget",
  "kernel",
  "layout",
  "module",
  "object",
  "packet",
  "rocket",
  "socket",
  "thread",
  "update",
  "vector",
  "window",
  "checker",
  "compile",
  "execute",
  "monitor",
  "pointer",
  "process",
  "network",
  "variable",
  "function",
];

/** Small seeded generator: the same seed always gives the same numbers. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return (z ^ (z >>> 14)) >>> 0;
  };
}

/** The seed of a text, like the day of the daily race. */
export function nitroSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  return hash;
}

export const NITRO_DIFFICULTIES = ["easy", "normal", "hard"] as const;
export type NitroDifficulty = (typeof NITRO_DIFFICULTIES)[number];

type Rules = {
  /** longest word that can show up */
  maxWord: number;
  /** extra space between cars, in cm */
  extraGap: number;
  /** most often two lanes are blocked, in percent */
  maxDouble: number;
  decay: number;
  typoPenalty: number;
};

const RULES: Record<NitroDifficulty, Rules> = {
  easy: {
    maxWord: 5,
    extraGap: 4000,
    maxDouble: 0,
    decay: 0.8,
    typoPenalty: 60,
  },
  normal: {
    maxWord: 7,
    extraGap: 1500,
    maxDouble: 20,
    decay: 1,
    typoPenalty: 80,
  },
  hard: {
    maxWord: 99,
    extraGap: 0,
    maxDouble: 35,
    decay: DECAY_PER_STEP,
    typoPenalty: TYPO_PENALTY,
  },
};

/** No double blockers while you find your keys. */
const WARM_UP_CM = 20_000;

/** Shares the first letters out between the lanes, so no two lanes can start alike. */
function splitByFirstLetter(words: string[]): string[][] {
  const byLetter = new Map<string, string[]>();
  for (const word of words) {
    const letter = word.charAt(0);
    byLetter.set(letter, [...(byLetter.get(letter) ?? []), word]);
  }
  const lanes: string[][] = Array.from({ length: NITRO_LANES }, () => []);
  const letters = [...byLetter.values()].sort(
    (a, b) =>
      b.length - a.length || (a[0] as string).localeCompare(b[0] as string),
  );
  for (const group of letters) {
    const smallest = lanes.reduce((best, lane) =>
      lane.length < best.length ? lane : best,
    );
    smallest.push(...group);
  }
  return lanes;
}

export class NitroRace {
  /** time in the race, in milliseconds */
  timeMs = 0;
  posCm = 0;
  speedCmS = BASE_SPEED;
  lane = 1;
  /** the word to type in each lane */
  words: string[] = [];
  /** the words coming next in each lane, so you can read ahead */
  upcoming: string[][] = [];
  /** lane of the word being typed, or -1 */
  target = -1;
  typed = 0;
  charges = START_CHARGES;
  crashes = 0;
  wordsDone = 0;
  typos = 0;
  combo = 0;
  /** when the last crash happened, for the animation */
  lastCrashMs = -100_000;
  lastCrashLane = -1;
  nearMisses = 0;
  /** when the last car was jumped over */
  lastNearMissMs = -100_000;
  /** when a wrong key was pressed last */
  lastTypoMs = -100_000;
  cars: NitroCar[] = [];

  private jumpUntilMs = 0;
  private stunUntilMs = 0;
  private nextCar = 0;
  private lastKeyMs = 0;
  private readonly rules: Rules;
  private readonly lanePools: string[][];
  private readonly wordRandom: () => number;
  private readonly carRandom: () => number;

  readonly difficulty: NitroDifficulty;

  constructor(seed: number, difficulty: NitroDifficulty = "hard") {
    this.difficulty = difficulty;
    this.rules = RULES[difficulty];
    this.lanePools = splitByFirstLetter(
      WORDS.filter((word) => word.length <= this.rules.maxWord),
    );
    this.wordRandom = createRandom(seed);
    this.carRandom = createRandom(seed ^ 0x9e3779b9);
    for (let lane = 0; lane < NITRO_LANES; lane++) {
      this.words.push(this.randomWord(lane));
    }
    for (let lane = 0; lane < NITRO_LANES; lane++) {
      const queue: string[] = [];
      this.upcoming.push(queue);
      for (let i = 0; i < NITRO_WORDS_AHEAD; i++) {
        queue.push(this.randomWord(lane));
      }
    }
    this.addCars();
  }

  get finished(): boolean {
    return this.timeMs >= NITRO_DURATION_MS;
  }

  get jumping(): boolean {
    return this.jumpUntilMs > this.timeMs;
  }

  get stunned(): boolean {
    return this.stunUntilMs > this.timeMs;
  }

  /** whole metres driven, the score */
  get distanceM(): number {
    return Math.floor(this.posCm / 100);
  }

  /** cars around the player, from `behindCm` behind to `rangeCm` ahead */
  nearbyCars(rangeCm: number, behindCm: number): NitroCar[] {
    const found: NitroCar[] = [];
    for (let i = Math.max(0, this.nextCar - 8); i < this.cars.length; i++) {
      const car = this.cars[i] as NitroCar;
      const distance = car.posCm - this.posCm;
      if (distance > rangeCm) break;
      if (distance >= -behindCm) found.push(car);
    }
    return found;
  }

  /** cars still ahead of the player and within `rangeCm` */
  carsAhead(rangeCm: number): NitroCar[] {
    const visible: NitroCar[] = [];
    for (let i = this.nextCar; i < this.cars.length; i++) {
      const car = this.cars[i] as NitroCar;
      if (car.posCm - this.posCm > rangeCm) break;
      visible.push(car);
    }
    return visible;
  }

  /** Runs the race forward to `timeMs` (never past the end). */
  advanceTo(timeMs: number): void {
    const end = Math.min(timeMs, NITRO_DURATION_MS);
    while (this.timeMs + NITRO_STEP_MS <= end) this.step();
    if (end >= NITRO_DURATION_MS) this.timeMs = NITRO_DURATION_MS;
  }

  /** A key pressed `timeMs` after the start. Keys must come in order. */
  press(timeMs: number, key: string): void {
    if (timeMs < this.lastKeyMs || timeMs >= NITRO_DURATION_MS) return;
    this.lastKeyMs = timeMs;
    this.advanceTo(timeMs - (timeMs % NITRO_STEP_MS));
    if (this.stunned || this.finished) return;

    if (key === " ") {
      if (this.charges > 0 && !this.jumping) {
        this.charges--;
        this.jumpUntilMs = this.timeMs + JUMP_MS;
      }
      return;
    }
    if (key === "\b") {
      // drop the word, to start another one
      this.target = -1;
      this.typed = 0;
      return;
    }
    if (!/^[a-z]$/.test(key)) return;

    if (this.target < 0) {
      const lane = this.words.findIndex((word) => word.startsWith(key));
      if (lane < 0) {
        this.typo();
        return;
      }
      this.target = lane;
      this.typed = 1;
      this.pushCar();
    } else if ((this.words[this.target] as string)[this.typed] === key) {
      this.typed++;
      this.pushCar();
    } else {
      // a wrong letter keeps you on your word: type the right one next
      this.typo();
      return;
    }
    const word = this.words[this.target] as string;
    if (this.typed === word.length) this.completeWord(word);
  }

  private typo(): void {
    this.typos++;
    this.lastTypoMs = this.timeMs;
    this.speedCmS = Math.max(
      BASE_SPEED,
      this.speedCmS - this.rules.typoPenalty,
    );
  }

  private pushCar(): void {
    this.speedCmS = Math.min(MAX_SPEED, this.speedCmS + LETTER_BOOST);
  }

  private completeWord(word: string): void {
    this.lane = this.target;
    this.speedCmS = Math.min(
      MAX_SPEED,
      this.speedCmS + BOOST_BASE + BOOST_PER_LETTER * word.length,
    );
    this.wordsDone++;
    this.combo++;
    if (this.combo % WORDS_PER_CHARGE === 0) {
      this.charges = Math.min(MAX_CHARGES, this.charges + 1);
    }
    const queue = this.upcoming[this.target] as string[];
    // the lane's next word, always
    this.words[this.target] = queue.shift() as string;
    queue.push(this.randomWord(this.target));
    this.target = -1;
    this.typed = 0;
  }

  private step(): void {
    this.timeMs += NITRO_STEP_MS;
    this.speedCmS = Math.max(BASE_SPEED, this.speedCmS - this.rules.decay);
    this.posCm += this.speedCmS / 100;

    while (this.nextCar < this.cars.length) {
      const car = this.cars[this.nextCar] as NitroCar;
      if (car.posCm - this.posCm > NITRO_HIT_CM) break;
      this.nextCar++;
      if (car.lane !== this.lane) continue;
      if (this.jumping) {
        this.nearMisses++;
        this.lastNearMissMs = this.timeMs;
        this.speedCmS = Math.min(MAX_SPEED, this.speedCmS + NEAR_MISS_BOOST);
      } else {
        car.hit = true;
        this.crash(car.lane);
      }
    }
    this.addCars();
  }

  private crash(lane: number): void {
    this.crashes++;
    this.lastCrashMs = this.timeMs;
    this.lastCrashLane = lane;
    this.combo = 0;
    this.target = -1;
    this.typed = 0;
    this.stunUntilMs = this.timeMs + STUN_MS;
    this.speedCmS = Math.max(
      BASE_SPEED,
      Math.floor((this.speedCmS * CRASH_KEEP_PERCENT) / 100),
    );
  }

  private addCars(): void {
    for (;;) {
      const last = this.cars[this.cars.length - 1];
      if (last !== undefined && last.posCm > this.posCm + CARS_AHEAD_CM) return;
      // the road gets busier the further you go
      const metres = last === undefined ? 0 : Math.floor(last.posCm / 100);
      const gap =
        Math.max(CAR_GAP_MIN_CM, CAR_GAP_START_CM - metres) +
        this.rules.extraGap +
        (this.carRandom() % CAR_GAP_SPREAD_CM);
      const posCm = last === undefined ? FIRST_CAR_CM : last.posCm + gap;
      const lane = this.carRandom() % NITRO_LANES;
      this.cars.push({ posCm, lane });
      // sometimes two lanes are blocked, one always stays free
      const doublePercent =
        posCm < WARM_UP_CM
          ? 0
          : Math.min(this.rules.maxDouble, Math.floor(posCm / 4000));
      if (this.carRandom() % 100 < doublePercent) {
        const other = (lane + 1 + (this.carRandom() % 2)) % NITRO_LANES;
        this.cars.push({ posCm, lane: other });
      }
    }
  }

  /** Every word on the road, so none shows up twice. */
  private shown(): Set<string> {
    return new Set([...this.words, ...this.upcoming.flat()]);
  }

  /** A word for a lane. Each lane has its own first letters, so a letter picks one lane. */
  private randomWord(lane: number): string {
    const pool = this.lanePools[lane] as string[];
    const shown = this.shown();
    let word = pool[this.wordRandom() % pool.length] as string;
    for (let tries = 0; tries < 40 && shown.has(word); tries++) {
      word = pool[this.wordRandom() % pool.length] as string;
    }
    return word;
  }
}

export type NitroOutcome = {
  distanceM: number;
  wordsDone: number;
  typos: number;
  crashes: number;
};

/** Plays a whole race back from its keys. */
export function replayNitro(
  seed: number,
  keys: NitroKey[],
  difficulty: NitroDifficulty = "hard",
): NitroOutcome {
  const race = new NitroRace(seed, difficulty);
  for (const key of keys) race.press(key.t, key.c);
  race.advanceTo(NITRO_DURATION_MS);
  return {
    distanceM: race.distanceM,
    wordsDone: race.wordsDone,
    typos: race.typos,
    crashes: race.crashes,
  };
}

/**
 * Whether the keys could come from a person: in order, not too many, not too
 * fast and not too even. Returns what is wrong, empty when it looks human.
 */
export function nitroKeyProblems(keys: NitroKey[]): string[] {
  const problems: string[] = [];
  if (keys.length > NITRO_MAX_KEYS) return ["too many keys"];

  let previous = 0;
  const gaps: number[] = [];
  for (const [index, key] of keys.entries()) {
    if (!Number.isInteger(key.t) || key.t < previous) {
      return ["keys out of order"];
    }
    if (key.t >= NITRO_DURATION_MS) return ["key after the end"];
    if (!/^[a-z \b]$/.test(key.c)) return ["unknown key"];
    if (index > 0) gaps.push(key.t - previous);
    previous = key.t;
  }
  if (gaps.length < 30) return problems;

  const average = gaps.reduce((total, gap) => total + gap, 0) / gaps.length;
  if (average < 45) problems.push("typing faster than a person");
  const squares = gaps.map((gap) => (gap - average) ** 2);
  const variation =
    Math.sqrt(squares.reduce((a, b) => a + b, 0) / gaps.length) / average;
  if (variation < 0.2) problems.push("keys are evenly spaced like a script");
  if (gaps.filter((gap) => gap < 12).length > gaps.length * 0.05) {
    problems.push("too many keys pressed at once");
  }
  return problems;
}
