import { seededRandom } from "./seeded-random";
import { spellingWords } from "./spelling-words";

export const SPELLING_LIVES = 3;

export type SpellingDifficulty = "easy" | "normal" | "hard";

const lengths: Record<SpellingDifficulty, [number, number]> = {
  easy: [3, 4],
  normal: [5, 6],
  hard: [7, 14],
};

/** Words that sound like another one: you can't tell which was meant. */
const soundAlikes = new Set(
  [
    "there their to too two for four fore know no new knew see sea be bee by buy",
    "bye right write here hear would wood one won your youre its some sum son",
    "sun our hour meet meat peace piece week weak wait weight way weigh through",
    "threw break brake whole hole plain plane principal principle role roll",
    "steel steal tail tale main mane mail male sight site cite which witch",
  ]
    .join(" ")
    .split(" "),
);

export function spellingPool(
  words: string[],
  difficulty: SpellingDifficulty,
): string[] {
  const [min, max] = lengths[difficulty];
  return words.filter(
    (word) =>
      word.length >= min &&
      word.length <= max &&
      /^[a-z]+$/.test(word) &&
      !soundAlikes.has(word),
  );
}

export type SpellingAnswer = { correct: boolean; word: string };

/** Hear a word, type it. A wrong spelling costs a life. */
export class SpellingGame {
  score = 0;
  lives = SPELLING_LIVES;
  word: string;

  private readonly pool: string[];
  private readonly random: () => number;

  constructor(pool: string[], random: () => number = Math.random) {
    this.pool = pool;
    this.random = random;
    if (pool.length < 2) throw new Error("Spelling needs words");
    this.word = this.draw("");
  }

  get over(): boolean {
    return this.lives === 0;
  }

  /** Checks the spelling, then moves to the next word. */
  answer(typed: string): SpellingAnswer {
    const word = this.word;
    const correct = typed.trim().toLowerCase() === word;
    if (this.over) return { correct, word };
    if (correct) this.score++;
    else this.lives--;
    if (!this.over) this.word = this.draw(word);
    return { correct, word };
  }

  private draw(previous: string): string {
    let next = previous;
    for (let tries = 0; next === previous && tries < 50; tries++) {
      next = this.pool[Math.floor(this.random() * this.pool.length)] as string;
    }
    return next;
  }
}

/** The game a seed gives, the same in the browser and on the server. */
export function createSpellingGame(
  seed: number,
  difficulty: SpellingDifficulty,
): SpellingGame {
  return new SpellingGame(
    spellingPool(spellingWords, difficulty),
    seededRandom(seed),
  );
}

/** Nobody hears a word and types it faster than this. */
export const SPELLING_MIN_ANSWER_MS = 1000;
export const SPELLING_MAX_ANSWERS = 1000;

export type SpellingOutcome = { score: number; accuracy: number };

/** Plays the answers back. Null unless they make one finished game. */
export function replaySpelling(
  seed: number,
  difficulty: SpellingDifficulty,
  answers: string[],
): SpellingOutcome | null {
  const game = createSpellingGame(seed, difficulty);
  for (const answer of answers) {
    if (game.over) return null;
    game.answer(answer);
  }
  if (!game.over) return null;
  return {
    score: game.score,
    accuracy: Math.floor((game.score / answers.length) * 100),
  };
}
