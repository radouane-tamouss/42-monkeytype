import { seededRandom } from "./seeded-random";
import { spellingWords } from "./spelling-words";

/** Quick games that differ only in what they ask. */
export const ARCADE_IDS = [
  "mirror",
  "vowels",
  "code",
  "flash",
  "symbols",
  "math",
  "binary",
  "hex",
  "sequence",
  "alphabet",
  "capitals",
  "digits",
  "pin",
  "rewind",
  "initials",
  "longest",
  "twin",
  "gap",
  "double",
  "skipping",
  "zip",
  "tobinary",
  "tohex",
  "roman",
  "ascii",
  "operators",
  "missing",
  "clock",
  "shell",
  "spellout",
] as const;
export type ArcadeId = (typeof ARCADE_IDS)[number];

export const ARCADE_LIVES = 3;

export type ArcadeQuestion = {
  prompt: string;
  /** one right answer */
  answer: string;
  accepts: (typed: string) => boolean;
  limitMs: number;
  /** the prompt is hidden after this long */
  showMs?: number;
};
export type ArcadeResult = "right" | "skipped" | "timeout";

type Random = () => number;

const words = spellingWords.filter((word) => /^[a-z]{3,9}$/.test(word));

const symbols = [
  "->",
  "!=",
  "==",
  "<=",
  ">=",
  "&&",
  "||",
  "++",
  "--",
  "+=",
  "-=",
  "<<",
  ">>",
  "{}",
  "[]",
  "()",
  "*ptr",
  "&x",
  "!x",
  "i++;",
  "a[i]",
  "p->next",
  "if (!p)",
  "x >>= 2;",
  "return (0);",
  "*s++ = '\\0';",
  "while (*s)",
  "(void *)0",
  "#include <stdio.h>",
  "sizeof(int *)",
  "n %= 10;",
  "c >= 'a' && c <= 'z'",
  "arr[i][j] ^= 1;",
  "&node->prev",
  "~mask | 0x0f",
];

function between(random: Random, min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}

function pick<T>(random: Random, items: readonly T[]): T {
  return items[Math.floor(random() * items.length)] as T;
}

function word(random: Random, min: number, max: number): string {
  let found = "";
  while (found.length < min || found.length > max) found = pick(random, words);
  return found;
}

const commands: [string, string][] = [
  ["list files", "ls"],
  ["list every file, hidden too", "ls -a"],
  ["change directory to src", "cd src"],
  ["go up one directory", "cd .."],
  ["print the current directory", "pwd"],
  ["make a directory called obj", "mkdir obj"],
  ["remove the file a.out", "rm a.out"],
  ["copy a.c to b.c", "cp a.c b.c"],
  ["rename a.c to b.c", "mv a.c b.c"],
  ["print the file main.c", "cat main.c"],
  ["create an empty file x.h", "touch x.h"],
  ["search for main in f.c", "grep main f.c"],
  ["make run.sh executable", "chmod +x run.sh"],
  ["read the manual of write", "man 2 write"],
  ["count the lines of f.c", "wc -l f.c"],
  ["stage every change", "git add ."],
  ["show what changed", "git status"],
  ["commit with message fix", 'git commit -m "fix"'],
  ["send your commits", "git push"],
  ["get the latest commits", "git pull"],
  ["compile main.c with warnings", "cc -wall main.c"],
  ["check the norm", "norminette"],
  ["build with the Makefile", "make"],
  ["check a.out for leaks", "valgrind ./a.out"],
];

const ones = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const tens = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];

/** A number below a thousand, in words. */
function inWords(value: number): string {
  if (value < 20) return ones[value] as string;
  if (value < 100) {
    const unit = value % 10;
    const ten = tens[Math.floor(value / 10)] as string;
    return unit === 0 ? ten : `${ten} ${ones[unit]}`;
  }
  const rest = value % 100;
  const head = `${ones[Math.floor(value / 100)]} hundred`;
  return rest === 0 ? head : `${head} ${inWords(rest)}`;
}

const numerals: [number, string][] = [
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

function roman(value: number): string {
  let left = value;
  let written = "";
  for (const [worth, sign] of numerals) {
    while (left >= worth) {
      written += sign;
      left -= worth;
    }
  }
  return written;
}

/** Different words, so none of them can be mistaken for another. */
function several(
  random: Random,
  count: number,
  min: number,
  max: number,
): string[] {
  const found = new Set<string>();
  while (found.size < count) found.add(word(random, min, max));
  return [...found];
}

function digitsOf(random: Random, length: number): string {
  let digits = "";
  while (digits.length < length) digits += String(between(random, 0, 9));
  return digits;
}

function exact(
  prompt: string,
  answer: string,
  limitMs: number,
  showMs?: number,
): ArcadeQuestion {
  return {
    prompt,
    answer,
    accepts: (typed) => typed === answer,
    limitMs,
    showMs,
  };
}

const masked = (text: string): string => text.replace(/[aeiou]/g, "_");

const questions: Record<
  ArcadeId,
  (random: Random, level: number) => ArcadeQuestion
> = {
  mirror: (random, level) => {
    const max = Math.min(8, 3 + Math.floor(level / 3));
    const it = word(random, 3, max);
    return exact(it, it.split("").reverse().join(""), 9000);
  },
  vowels: (random, level) => {
    const max = Math.min(9, 4 + Math.floor(level / 3));
    let it = "";
    do {
      it = word(random, 4, max);
    } while (it.replace(/[aeiou]/g, "").length < 2);
    const shape = masked(it);
    return {
      prompt: shape,
      answer: it,
      // any word with these consonants in these places
      accepts: (typed) => masked(typed) === shape && words.includes(typed),
      limitMs: 10_000,
    };
  },
  code: (random, level) => {
    const it = word(random, 3, level < 8 ? 4 : 6);
    const moved = it
      .split("")
      .map((c) => String.fromCharCode(((c.charCodeAt(0) - 96) % 26) + 97))
      .join("");
    return exact(moved, it, 18_000);
  },
  flash: (random, level) => {
    const it = word(random, Math.min(7, 3 + Math.floor(level / 3)), 9);
    return exact(it, it, 8000, Math.max(300, 1100 - level * 50));
  },
  symbols: (random, level) => {
    const reach = Math.min(symbols.length, 14 + level * 2);
    const it = pick(random, symbols.slice(0, reach));
    return exact(it, it, 4000 + it.length * 500);
  },
  math: (random, level) => {
    const size = 9 + level * 4;
    const sign = pick(random, level < 4 ? ["+", "-"] : ["+", "-", "×"]);
    if (sign === "×") {
      const a = between(random, 2, Math.min(12, 4 + level / 2));
      const b = between(random, 2, 12);
      return exact(`${a} × ${b}`, String(a * b), 10_000);
    }
    const a = between(random, 2, size);
    const b = between(random, 1, a);
    return exact(
      `${a} ${sign} ${b}`,
      String(sign === "+" ? a + b : a - b),
      9000,
    );
  },
  binary: (random, level) => {
    const bits = Math.min(8, 3 + Math.floor(level / 3));
    const value = between(random, 1, 2 ** bits - 1);
    return exact(value.toString(2).padStart(bits, "0"), String(value), 15_000);
  },
  hex: (random, level) => {
    const value = between(random, 1, Math.min(255, 15 + level * 12));
    return exact(
      `0x${value.toString(16).toUpperCase()}`,
      String(value),
      15_000,
    );
  },
  sequence: (random, level) => {
    const start = between(random, 1, 9);
    const step = between(random, 2, 3 + Math.min(level, 12));
    const kind = between(random, 0, level < 4 ? 0 : 3);
    const terms = [0, 1, 2, 3, 4].map((i) => {
      if (kind === 0) return start + step * i;
      if (kind === 1) return start * 2 ** i;
      if (kind === 2) return (start + i) ** 2;
      // each gap grows by the step
      return start + (step * i * (i + 1)) / 2;
    });
    const last = terms.pop() as number;
    return exact(`${terms.join("  ")}  ?`, String(last), 14_000);
  },
  alphabet: (random, level) => {
    const count = level < 6 ? 3 : level < 14 ? 4 : 5;
    const found = new Set<string>();
    while (found.size < count) found.add(word(random, 3, 5));
    const shown = [...found];
    const answer = [...shown].sort().join(" ");
    // never already in order
    if (shown.join(" ") === answer) shown.reverse();
    return exact(shown.join("  "), answer, 5000 + count * 3000);
  },
  capitals: (random, level) => {
    const it = word(random, 3, Math.min(9, 4 + Math.floor(level / 3)))
      .split("")
      .map((c) => (random() < 0.5 ? c.toUpperCase() : c))
      .join("");
    return exact(it, it, 9000);
  },
  digits: (random, level) => {
    const it = digitsOf(random, Math.min(12, 3 + Math.floor(level / 2)));
    return exact(it, it, 3000 + it.length * 700);
  },
  pin: (random, level) => {
    const it = digitsOf(random, Math.min(10, 3 + Math.floor(level / 2)));
    return exact(it, it, 10_000, 600 + it.length * 250);
  },
  rewind: (random, level) => {
    const shown = several(random, Math.min(5, 2 + Math.floor(level / 5)), 3, 5);
    const answer = [...shown].reverse().join(" ");
    return exact(shown.join("  "), answer, 4000 + shown.length * 2500);
  },
  initials: (random, level) => {
    const count = Math.min(8, 3 + Math.floor(level / 3));
    const shown = several(random, count, 3, 6);
    const answer = shown.map((it) => it.charAt(0)).join("");
    return exact(shown.join("  "), answer, 3000 + count * 1200);
  },
  longest: (random, level) => {
    const count = Math.min(6, 3 + Math.floor(level / 4));
    let shown: string[] = [];
    let top: string[] = [];
    do {
      shown = several(random, count, 3, 9);
      const length = Math.max(...shown.map((it) => it.length));
      top = shown.filter((it) => it.length === length);
    } while (top.length !== 1);
    return exact(shown.join("  "), top[0] as string, 8000);
  },
  twin: (random, level) => {
    const shown = several(random, Math.min(9, 4 + Math.floor(level / 3)), 3, 6);
    const twice = pick(random, shown);
    const at = between(random, 0, shown.length);
    shown.splice(at, 0, twice);
    return exact(shown.join("  "), twice, 9000);
  },
  gap: (random, level) => {
    const it = word(random, 4, Math.min(8, 4 + Math.floor(level / 4)));
    const at = between(random, 0, it.length - 1);
    const [head, tail] = [it.slice(0, at), it.slice(at + 1)];
    return {
      prompt: `${head}_${tail}`,
      answer: it.charAt(at),
      // any letter that makes a word
      accepts: (typed) =>
        typed.length === 1 && words.includes(`${head}${typed}${tail}`),
      limitMs: 7000,
    };
  },
  double: (random, level) => {
    const it = word(random, 3, Math.min(7, 3 + Math.floor(level / 3)));
    const answer = it
      .split("")
      .map((c) => c + c)
      .join("");
    return exact(it, answer, 5000 + it.length * 900);
  },
  skipping: (random, level) => {
    const it = word(random, 5, Math.min(9, 5 + Math.floor(level / 3)));
    const answer = it
      .split("")
      .filter((_, i) => i % 2 === 0)
      .join("");
    return exact(it, answer, 10_000);
  },
  zip: (random, level) => {
    const size = Math.min(6, 3 + Math.floor(level / 4));
    const [a, b] = several(random, 2, size, size) as [string, string];
    const mixed = a
      .split("")
      .map((c, i) => c + b.charAt(i))
      .join("");
    return exact(mixed, `${a} ${b}`, 16_000);
  },
  tobinary: (random, level) => {
    const value = between(random, 2, Math.min(255, 7 + level * 8));
    return exact(String(value), value.toString(2), 20_000);
  },
  tohex: (random, level) => {
    const value = between(random, 10, Math.min(255, 20 + level * 12));
    return exact(String(value), value.toString(16), 18_000);
  },
  roman: (random, level) => {
    const value = between(random, 1, Math.min(199, 12 + level * 6));
    return exact(roman(value), String(value), 12_000);
  },
  ascii: (random, level) => {
    const set = level < 6 ? "A0a" : "A0aBbZz9 !*";
    const char =
      level < 3 ? pick(random, ["A", "0", "a"]) : pick(random, set.split(""));
    const moved = level < 3 ? 0 : between(random, 0, 3);
    const code = char.charCodeAt(0) + moved;
    const shown = moved === 0 ? `'${char}'` : `'${char}' + ${moved}`;
    return exact(shown, String(code), 15_000);
  },
  operators: (random, level) => {
    const sign = pick(
      random,
      level < 5 ? ["%", "/"] : ["%", "/", "&", "|", "^", "<<"],
    );
    const top = 9 + level * 3;
    const a = between(random, 5, top);
    const b = sign === "<<" ? between(random, 1, 3) : between(random, 2, 9);
    const value =
      sign === "%"
        ? a % b
        : sign === "/"
          ? Math.floor(a / b)
          : sign === "&"
            ? a & b
            : sign === "|"
              ? a | b
              : sign === "^"
                ? a ^ b
                : a << b;
    return exact(`${a} ${sign} ${b}`, String(value), 14_000);
  },
  missing: (random, level) => {
    const a = between(random, 2, 9 + level * 3);
    const b = between(random, 2, 9 + level * 2);
    return random() < 0.5
      ? exact(`${a} + ?  =  ${a + b}`, String(b), 10_000)
      : exact(`?  -  ${b}  =  ${a}`, String(a + b), 10_000);
  },
  clock: (random, level) => {
    const from = between(random, 0, 23) * 60 + between(random, 0, 11) * 5;
    const add = between(random, 1, 6 + Math.min(18, level)) * 5;
    const written = (minutes: number): string =>
      [Math.floor(minutes / 60) % 24, minutes % 60]
        .map((it) => String(it).padStart(2, "0"))
        .join(":");
    return exact(`${written(from)}  + ${add} min`, written(from + add), 16_000);
  },
  shell: (random, level) => {
    const reach = Math.min(commands.length, 8 + level * 2);
    const [task, command] = pick(random, commands.slice(0, reach));
    return exact(task, command, 6000 + command.length * 500);
  },
  spellout: (random, level) => {
    const value = between(random, 0, Math.min(999, 15 + level * level * 3));
    const answer = inWords(value);
    return exact(String(value), answer, 4000 + answer.length * 500);
  },
};

/**
 * Answer before the time runs out. Each right answer makes the next one harder
 * and quicker; a skip or a timeout costs a life.
 */
export class ArcadeGame {
  lives = ARCADE_LIVES;
  level = 1;
  score = 0;
  typed = "";
  question!: ArcadeQuestion;
  askedAt = 0;
  /** what the last missed question wanted */
  missed = "";
  private readonly id: ArcadeId;
  private readonly random: Random;

  constructor(id: ArcadeId, seed: number) {
    this.id = id;
    this.random = seededRandom(seed);
    this.ask(0);
  }

  get over(): boolean {
    return this.lives <= 0;
  }

  get limitMs(): number {
    const faster = Math.max(0.55, 1 - (this.level - 1) * 0.02);
    return this.question.limitMs * faster;
  }

  /** 1 to 0 as the time for this question runs out. */
  left(t: number): number {
    const left = 1 - (t - this.askedAt) / this.limitMs;
    return Math.min(1, Math.max(0, left));
  }

  visible(t: number): boolean {
    const { showMs } = this.question;
    return showMs === undefined || t - this.askedAt < showMs;
  }

  advanceTo(t: number): "timeout" | null {
    if (this.over || this.left(t) > 0) return null;
    this.miss(t);
    return "timeout";
  }

  /** One typed character. A right answer counts at once. */
  press(t: number, char: string): ArcadeResult | null {
    const late = this.advanceTo(t);
    if (late !== null) return late;
    if (this.over || this.typed.length >= 40) return null;
    // capitals only matter where the answer has some
    const { answer } = this.question;
    this.typed += answer === answer.toLowerCase() ? char.toLowerCase() : char;
    if (!this.question.accepts(this.typed)) return null;
    this.score += this.level * 10 + Math.round(this.left(t) * 50);
    this.level++;
    this.ask(t);
    return "right";
  }

  erase(): void {
    this.typed = this.typed.slice(0, -1);
  }

  skip(t: number): ArcadeResult | null {
    const late = this.advanceTo(t);
    if (late !== null) return late;
    if (this.over) return null;
    this.miss(t);
    return "skipped";
  }

  private miss(t: number): void {
    this.missed = this.question.answer;
    this.lives--;
    this.typed = "";
    if (!this.over) this.ask(t);
  }

  private ask(t: number): void {
    const last = this.question?.prompt;
    do {
      this.question = questions[this.id](this.random, this.level);
    } while (this.question.prompt === last);
    this.typed = "";
    this.askedAt = t;
  }
}
