import { seededRandom } from "./seeded-random";
import { sprintSnippets } from "./sprint-snippets";

export const SPRINT_SECONDS = 60;

/** Type code exactly. A wrong key doesn't move on; indentation is free. */
export class SprintGame {
  text: string;
  pos = 0;
  correct = 0;
  errors = 0;
  private readonly snippets: string[];
  private readonly random: () => number;

  constructor(snippets: string[], random: () => number = Math.random) {
    if (snippets.length < 2) throw new Error("Sprint needs snippets");
    this.snippets = snippets;
    this.random = random;
    this.text = this.draw("");
  }

  /** One typed character, "\n" for Enter. Returns whether it was right. */
  type(char: string): boolean {
    if (char !== this.text[this.pos]) {
      this.errors++;
      return false;
    }
    this.correct++;
    this.pos++;
    // the editor would indent the new line for you
    if (char === "\n") {
      while (this.text[this.pos] === "\t") this.pos++;
    }
    if (this.pos >= this.text.length) {
      this.text = this.draw(this.text);
      this.pos = 0;
    }
    return true;
  }

  /** Words per minute, five characters to a word. */
  wpm(seconds: number): number {
    return seconds <= 0 ? 0 : Math.round((this.correct / 5 / seconds) * 60);
  }

  get accuracy(): number {
    const typed = this.correct + this.errors;
    return typed === 0 ? 100 : Math.floor((this.correct / typed) * 100);
  }

  private draw(previous: string): string {
    const others = this.snippets.filter((it) => it !== previous);
    return others[Math.floor(this.random() * others.length)] as string;
  }
}

export const SPRINT_MAX_KEYS = 2000;

export type SprintKey = { t: number; c: string };

/** The game a seed gives, the same in the browser and on the server. */
export function createSprintGame(seed: number): SprintGame {
  return new SprintGame(sprintSnippets, seededRandom(seed));
}

export type SprintOutcome = { score: number; accuracy: number };

export function replaySprint(seed: number, keys: SprintKey[]): SprintOutcome {
  const game = createSprintGame(seed);
  for (const key of keys) game.type(key.c);
  return { score: game.wpm(SPRINT_SECONDS), accuracy: game.accuracy };
}

/**
 * Whether the keys could come from a person: in order, not too many, not too
 * fast and not too even. Returns what is wrong, empty when it looks human.
 */
export function sprintKeyProblems(keys: SprintKey[]): string[] {
  const problems: string[] = [];
  if (keys.length > SPRINT_MAX_KEYS) return ["too many keys"];

  let previous = 0;
  const gaps: number[] = [];
  for (const [index, key] of keys.entries()) {
    if (!Number.isInteger(key.t) || key.t < previous) {
      return ["keys out of order"];
    }
    if (key.t >= SPRINT_SECONDS * 1000) return ["key after the end"];
    if (key.c.length !== 1) return ["unknown key"];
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
