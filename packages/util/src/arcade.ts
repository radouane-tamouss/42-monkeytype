import {
  babies,
  bugs,
  capitalCities,
  chessPieces,
  colours,
  complexities,
  compounds,
  hands,
  httpCodes,
  morse,
  nato,
  Pair,
  ports,
  rhymes,
  shapes,
  sounds,
  vimKeys,
} from "./arcade-data";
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
  "chmod",
  "strlen",
  "index",
  "loop",
  "sizeof",
  "pointers",
  "logic",
  "camel",
  "sort",
  "tally",
  "swapends",
  "sorted",
  "consonants",
  "vowelcount",
  "shortest",
  "lonely",
  "endings",
  "atbash",
  "flashsum",
  "glance",
  "blink",
  "arrows",
  "compass",
  "opposites",
  "oddone",
  "percent",
  "average",
  "largest",
  "digitsum",
  "seconds",
  "rounding",
  "prime",
  "gcd",
  "bits",
  "ternary",
  "trace",
  "snakecase",
  "header",
  "substr",
  "printf",
  "rhyme",
  "compound",
  "babies",
  "sounds",
  "capitalcity",
  "piglatin",
  "leet",
  "morse",
  "nato",
  "junk",
  "fingers",
  "phone",
  "spot",
  "absent",
  "simon",
  "rps",
  "crowd",
  "algebra",
  "dice",
  "coins",
  "pieces",
  "blackjack",
  "change",
  "bugfix",
  "vim",
  "http",
  "ports",
  "bigo",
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

const permissions = ["r", "w", "x"];

/** C types and their size on the usual 64-bit machine. */
const types: [string, number][] = [
  ["char", 1],
  ["int", 4],
  ["short", 2],
  ["float", 4],
  ["long", 8],
  ["double", 8],
  ["char *", 8],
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

const headers: [string, string][] = [
  ["printf", "stdio.h"],
  ["malloc", "stdlib.h"],
  ["write", "unistd.h"],
  ["strlen", "string.h"],
  ["isalpha", "ctype.h"],
  ["open", "fcntl.h"],
  ["va_start", "stdarg.h"],
  ["INT_MAX", "limits.h"],
  ["size_t", "stddef.h"],
  ["bool", "stdbool.h"],
  ["sqrt", "math.h"],
  ["errno", "errno.h"],
  ["signal", "signal.h"],
  ["assert", "assert.h"],
  ["waitpid", "sys/wait.h"],
  ["pthread_create", "pthread.h"],
  ["opendir", "dirent.h"],
  ["gettimeofday", "sys/time.h"],
  ["stat", "sys/stat.h"],
  ["mmap", "sys/mman.h"],
];

const opposites: [string, string][] = [
  ["up", "down"],
  ["left", "right"],
  ["hot", "cold"],
  ["open", "close"],
  ["true", "false"],
  ["push", "pop"],
  ["start", "stop"],
  ["read", "write"],
  ["yes", "no"],
  ["high", "low"],
  ["fast", "slow"],
  ["day", "night"],
  ["big", "small"],
  ["front", "back"],
  ["above", "below"],
  ["inside", "outside"],
  ["empty", "full"],
  ["first", "last"],
];

const arrows: [string, string][] = [
  ["↑", "u"],
  ["→", "r"],
  ["↓", "d"],
  ["←", "l"],
];

const compassPoints = ["north", "east", "south", "west"];
/** quarter turns to the right */
const turns: [string, number][] = [
  ["right", 1],
  ["left", 3],
  ["back", 2],
];

function shuffled<T>(random: Random, items: readonly T[]): T[] {
  const mixed = [...items];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = between(random, 0, i);
    [mixed[i], mixed[j]] = [mixed[j] as T, mixed[i] as T];
  }
  return mixed;
}

/** Different numbers from the range. */
function numbers(
  random: Random,
  count: number,
  min: number,
  max: number,
): number[] {
  const found = new Set<number>();
  while (found.size < count) found.add(between(random, min, max));
  return [...found];
}

function commonDivisor(a: number, b: number): number {
  return b === 0 ? a : commonDivisor(b, a % b);
}

function isPrime(value: number): boolean {
  for (let by = 2; by * by <= value; by++) {
    if (value % by === 0) return false;
  }
  return value > 1;
}

const last = (text: string): string => text.charAt(text.length - 1);

/** A word whose first and last letters differ. */
function uneven(random: Random, max: number): string {
  let it = "";
  do {
    it = word(random, 3, max);
  } while (it.startsWith(last(it)));
  return it;
}

const alphabet = "abcdefghijklmnopqrstuvwxyz";
const keyRows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
/** the keys of an old phone, from 2 */
const phoneKeys = ["abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz"];
/** lookalikes, one hidden among many of the other */
const lookalikes: Pair[] = [
  ["q", "p"],
  ["b", "d"],
  ["n", "m"],
  ["u", "v"],
  ["c", "e"],
  ["E", "F"],
  ["O", "Q"],
  ["5", "S"],
];
const digitLooks: Record<string, string> = {
  a: "4",
  e: "3",
  i: "1",
  o: "0",
  s: "5",
  t: "7",
};

/** One of a list: the first few early on, more of it with each level. */
function from(random: Random, level: number, list: Pair[]): Pair {
  return pick(random, list.slice(0, Math.min(list.length, 7 + level)));
}

/** The key one to the right on a qwerty keyboard, if there is one. */
function rightKey(char: string): string | undefined {
  const row = keyRows.find((it) => it.includes(char));
  return row?.[row.indexOf(char) + 1];
}

function tap(char: string): string {
  const key = phoneKeys.findIndex((it) => it.includes(char));
  return String(key + 2).repeat((phoneKeys[key] as string).indexOf(char) + 1);
}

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
  chmod: (random, level) => {
    const modes = level < 5 ? [4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
    const digits = [0, 1, 2].map(() => pick(random, modes));
    const letters = digits
      .map((n) => permissions.map((c, i) => (n & (4 >> i) ? c : "-")).join(""))
      .join("");
    return exact(letters, digits.join(""), 14_000);
  },
  strlen: (random, level) => {
    const max = Math.min(9, 4 + Math.floor(level / 3));
    const count = level < 6 ? 1 : level < 14 ? 2 : 3;
    const text = several(random, count, 3, max).join(" ");
    // from the fourth level on, the string ends with an escape, which is one char
    const end = level < 4 ? "" : pick(random, ["", "\\n", "\\t"]);
    return exact(
      `strlen("${text}${end}")`,
      String(text.length + (end === "" ? 0 : 1)),
      7000 + count * 3000,
    );
  },
  index: (random, level) => {
    const it = word(random, 4, Math.min(9, 4 + Math.floor(level / 3)));
    const at = between(random, 0, it.length - 1);
    return exact(`"${it}"[${at}]`, it.charAt(at), 8000);
  },
  loop: (random, level) => {
    const from = level < 4 ? 0 : between(random, 0, 5);
    const step = between(random, 1, 2 + Math.min(6, Math.floor(level / 2)));
    const end = from + between(random, 3, 10 + level * 2);
    return exact(
      `for (i = ${from}; i < ${end}; i += ${step}) n++;`,
      String(Math.ceil((end - from) / step)),
      16_000,
    );
  },
  sizeof: (random, level) => {
    const [type, bytes] = pick(random, level < 4 ? types.slice(0, 2) : types);
    const length = between(random, 2, 6 + level);
    return exact(
      `${type} a[${length}];  sizeof(a)`,
      String(length * bytes),
      12_000,
    );
  },
  pointers: (random, level) => {
    const size = Math.min(7, 3 + Math.floor(level / 4));
    const items = Array.from({ length: size }, () =>
      between(random, 0, 9 + level * 3),
    );
    const at = between(random, 0, size - 1);
    const add = level < 5 ? 0 : between(random, 1, 9);
    const read = at === 0 ? "*a" : `*(a + ${at})`;
    return exact(
      `int a[] = {${items.join(", ")}};  ${read}${add === 0 ? "" : ` + ${add}`}`,
      String((items[at] as number) + add),
      12_000,
    );
  },
  logic: (random, level) => {
    const count = Math.min(5, 2 + Math.floor(level / 4));
    let sum = 0;
    const parts = Array.from({ length: count }, () => {
      const a = between(random, 0, 9);
      const b = between(random, 0, 9);
      const [sign, holds] = pick(random, [
        [">", a > b],
        ["<", a < b],
        ["==", a === b],
        ["!=", a !== b],
      ] as const);
      if (holds) sum++;
      return `(${a} ${sign} ${b})`;
    });
    return exact(parts.join(" + "), String(sum), 6000 + count * 3000);
  },
  camel: (random, level) => {
    const count = Math.min(5, 2 + Math.floor(level / 5));
    const parts = several(random, count, 3, 5);
    const answer = parts
      .map((it, i) => (i === 0 ? it : it.charAt(0).toUpperCase() + it.slice(1)))
      .join("");
    return exact(parts.join("_"), answer, 4000 + count * 2500);
  },
  sort: (random, level) => {
    const count = Math.min(6, 3 + Math.floor(level / 4));
    const found = new Set<number>();
    while (found.size < count) {
      found.add(between(random, 1, 20 + level * 10));
    }
    const shown = [...found];
    const answer = [...shown].sort((a, b) => a - b).join(" ");
    // never already in order
    if (shown.join(" ") === answer) shown.reverse();
    return exact(shown.join("  "), answer, 5000 + count * 2500);
  },
  tally: (random, level) => {
    const count = Math.min(6, 2 + Math.floor(level / 4));
    const text = several(random, count, 3, 8).join(" ");
    const letter = pick(random, text.split(" ").join("").split(""));
    return exact(
      `count "${letter}" in: ${text}`,
      String(text.split(letter).length - 1),
      6000 + count * 2000,
    );
  },
  swapends: (random, level) => {
    const it = uneven(random, Math.min(9, 4 + Math.floor(level / 3)));
    const answer = `${last(it)}${it.slice(1, -1)}${it.charAt(0)}`;
    return exact(it, answer, 9000);
  },
  sorted: (random, level) => {
    const it = word(random, 3, Math.min(8, 3 + Math.floor(level / 3)));
    const answer = it.split("").sort().join("");
    return exact(it, answer, 6000 + it.length * 1200);
  },
  consonants: (random, level) => {
    const it = word(random, 4, Math.min(9, 4 + Math.floor(level / 3)));
    return exact(it, it.replace(/[aeiou]/g, ""), 10_000);
  },
  vowelcount: (random, level) => {
    const count = Math.min(4, 1 + Math.floor(level / 4));
    const text = several(random, count, 3, 9).join("  ");
    const found = text.match(/[aeiou]/g)?.length ?? 0;
    return exact(text, String(found), 6000 + count * 2500);
  },
  shortest: (random, level) => {
    const count = Math.min(6, 3 + Math.floor(level / 4));
    let shown: string[] = [];
    let low: string[] = [];
    do {
      shown = several(random, count, 3, 9);
      const length = Math.min(...shown.map((it) => it.length));
      low = shown.filter((it) => it.length === length);
    } while (low.length !== 1);
    return exact(shown.join("  "), low[0] as string, 8000);
  },
  lonely: (random, level) => {
    const count = Math.min(6, 3 + Math.floor(level / 4));
    const [alone, ...pairs] = several(random, count, 3, 6) as [
      string,
      ...string[],
    ];
    const shown = shuffled(random, [alone, ...pairs, ...pairs]);
    return exact(shown.join("  "), alone, 6000 + count * 2000);
  },
  endings: (random, level) => {
    const count = Math.min(8, 3 + Math.floor(level / 3));
    const shown = several(random, count, 3, 6);
    const answer = shown.map(last).join("");
    return exact(shown.join("  "), answer, 3000 + count * 1300);
  },
  atbash: (random, level) => {
    const it = word(random, 3, level < 8 ? 4 : 6);
    const flipped = it
      .split("")
      .map((c) => String.fromCharCode(219 - c.charCodeAt(0)))
      .join("");
    return exact(flipped, it, 22_000);
  },
  flashsum: (random, level) => {
    const count = Math.min(5, 2 + Math.floor(level / 5));
    const shown = numbers(random, count, 1, 9 + level);
    const sum = shown.reduce((a, b) => a + b, 0);
    return exact(shown.join("  "), String(sum), 12_000, 900 + count * 500);
  },
  glance: (random, level) => {
    const count = Math.min(5, 2 + Math.floor(level / 5));
    const text = several(random, count, 3, 5).join(" ");
    return exact(text, text, 5000 + count * 2500, 700 + count * 500);
  },
  blink: (random, level) => {
    const length = Math.min(8, 3 + Math.floor(level / 3));
    let text = "";
    while (text.length < length) {
      text += pick(random, "bcdfghjklmnpqrstvwxz".split(""));
    }
    return exact(text, text, 8000, 500 + length * 200);
  },
  arrows: (random, level) => {
    const length = Math.min(12, 3 + Math.floor(level / 2));
    const shown = Array.from({ length }, () => pick(random, arrows));
    return exact(
      shown.map(([sign]) => sign).join(" "),
      shown.map(([, key]) => key).join(""),
      4000 + length * 800,
    );
  },
  compass: (random, level) => {
    const count = Math.min(6, 2 + Math.floor(level / 4));
    const from = between(random, 0, 3);
    const made = Array.from({ length: count }, () => pick(random, turns));
    const end = made.reduce((at, [, by]) => (at + by) % 4, from);
    return exact(
      `facing ${compassPoints[from]}: ${made.map(([turn]) => turn).join(", ")}`,
      compassPoints[end] as string,
      6000 + count * 2500,
    );
  },
  opposites: (random, level) => {
    const reach = Math.min(opposites.length, 8 + level);
    const pair = pick(random, opposites.slice(0, reach));
    const side = between(random, 0, 1);
    return exact(pair[side] as string, pair[1 - side] as string, 6000);
  },
  oddone: (random, level) => {
    const count = Math.min(8, 3 + Math.floor(level / 3));
    const half = 10 + level * 5;
    const even = numbers(random, count, 5, half).map((it) => it * 2);
    const odd = between(random, 5, half) * 2 + 1;
    const shown = shuffled(random, [...even, odd]);
    return exact(shown.join("  "), String(odd), 9000);
  },
  percent: (random, level) => {
    const rates = level < 5 ? [10, 25, 50] : [5, 10, 20, 25, 50, 75];
    const rate = pick(random, rates);
    const whole = between(random, 1, 5 + level) * 20;
    return exact(`${rate}% of ${whole}`, String((whole * rate) / 100), 12_000);
  },
  average: (random, level) => {
    const count = level < 8 ? 3 : 5;
    const middle = between(random, 10, 20 + level * 3);
    const shown = [middle];
    while (shown.length < count) {
      const off = between(random, 1, 9);
      shown.push(middle - off, middle + off);
    }
    return exact(
      `average of  ${shuffled(random, shown).join("  ")}`,
      String(middle),
      8000 + count * 2500,
    );
  },
  largest: (random, level) => {
    const count = Math.min(7, 3 + Math.floor(level / 4));
    const low = 10 ** Math.min(5, 1 + Math.floor(level / 5));
    const shown = numbers(random, count, low, low * 10 - 1);
    return exact(shown.join("  "), String(Math.max(...shown)), 9000);
  },
  digitsum: (random, level) => {
    const it = digitsOf(random, Math.min(9, 3 + Math.floor(level / 3)));
    const sum = it.split("").reduce((total, c) => total + Number(c), 0);
    return exact(it, String(sum), 5000 + it.length * 1200);
  },
  seconds: (random, level) => {
    const minutes = between(random, 1, 3 + Math.min(level, 20));
    const rest = between(random, 0, 11) * 5;
    return exact(
      `${minutes} min ${rest} s  in seconds`,
      String(minutes * 60 + rest),
      14_000,
    );
  },
  rounding: (random, level) => {
    const to = pick(random, level < 4 ? [10] : [10, 100, 1000]);
    const value = between(random, to, to * (20 + level * 5));
    return exact(
      `${value}  to the nearest ${to}`,
      String(Math.round(value / to) * to),
      10_000,
    );
  },
  prime: (random, level) => {
    const from = between(random, 2, 12 + level * 4);
    let next = from + 1;
    while (!isPrime(next)) next++;
    return exact(`first prime after ${from}`, String(next), 14_000);
  },
  gcd: (random, level) => {
    const shared = between(random, 2, 6 + Math.min(level, 14));
    let a = 0;
    let b = 0;
    do {
      a = between(random, 2, 9);
      b = between(random, 2, 9);
    } while (a === b || commonDivisor(a, b) !== 1);
    return exact(`gcd(${shared * a}, ${shared * b})`, String(shared), 15_000);
  },
  bits: (random, level) => {
    const value = between(random, 1, Math.min(255, 7 + level * 8));
    const set = value.toString(2).split("1").length - 1;
    return exact(`1 bits in ${value}`, String(set), 15_000);
  },
  ternary: (random, level) => {
    const x = between(random, 1, 9 + level);
    const limit = between(random, 1, 9 + level);
    const step = between(random, 1, 9);
    const sign = pick(random, [">", "<", ">=", "=="] as const);
    const holds = {
      ">": x > limit,
      "<": x < limit,
      ">=": x >= limit,
      "==": x === limit,
    }[sign];
    return exact(
      `x = ${x};  x ${sign} ${limit} ? x + ${step} : x - ${step}`,
      String(holds ? x + step : x - step),
      14_000,
    );
  },
  trace: (random, level) => {
    const value = {
      a: between(random, 1, 9),
      b: between(random, 1, 9),
    };
    const lines = [`a = ${value.a}, b = ${value.b}`];
    const count = Math.min(4, 2 + Math.floor(level / 6));
    for (let i = 0; i < count; i++) {
      const [to, from] = pick(random, [
        ["a", "b"],
        ["b", "a"],
      ] as const);
      const sign = pick(random, ["+=", "-=", "="] as const);
      if (sign === "+=") value[to] += value[from];
      else if (sign === "-=") value[to] -= value[from];
      else value[to] = value[from] + 1;
      lines.push(`${to} ${sign} ${from}${sign === "=" ? " + 1" : ""}`);
    }
    const asked = pick(random, ["a", "b"] as const);
    return exact(
      `${lines.join("; ")};  ${asked}?`,
      String(value[asked]),
      10_000 + count * 3000,
    );
  },
  snakecase: (random, level) => {
    const count = Math.min(5, 2 + Math.floor(level / 5));
    const parts = several(random, count, 3, 5);
    const shown = parts
      .map((it, i) => (i === 0 ? it : it.charAt(0).toUpperCase() + it.slice(1)))
      .join("");
    return exact(shown, parts.join("_"), 4000 + count * 2500);
  },
  header: (random, level) => {
    const reach = Math.min(headers.length, 8 + level);
    const [name, file] = pick(random, headers.slice(0, reach));
    return exact(`#include for ${name}`, file, 6000 + file.length * 500);
  },
  substr: (random, level) => {
    const it = word(random, 4, Math.min(9, 5 + Math.floor(level / 3)));
    const at = between(random, 1, it.length - 1);
    return exact(`printf("%s", "${it}" + ${at});`, it.slice(at), 12_000);
  },
  printf: (random, level) => {
    const value = between(random, 1, 20 + level * 10);
    const kind = between(random, 0, level < 4 ? 1 : 4);
    const [format, given, out] = (
      [
        ["%05d", value, String(value).padStart(5, "0")],
        ["%+d", value, `+${value}`],
        ["%x", value, value.toString(16)],
        ["%X", value, value.toString(16).toUpperCase()],
        ["%c", `'A' + ${value % 26}`, String.fromCharCode(65 + (value % 26))],
      ] as const
    )[kind] as readonly [string, string | number, string];
    return exact(`printf("${format}", ${given});`, out, 14_000);
  },
  rhyme: (random) => {
    const [ending, group] = pick(random, rhymes);
    const shown = pick(random, group);
    return {
      prompt: shown,
      answer: group.find((it) => it !== shown) as string,
      // any other everyday word with the same ending
      accepts: (typed) =>
        typed !== shown &&
        (group.includes(typed) ||
          (typed.endsWith(ending) && words.includes(typed))),
      limitMs: 10_000,
    };
  },
  compound: (random, level) => {
    const [first, second] = from(random, level, compounds);
    return exact(`${first} + ___`, second, 9000);
  },
  babies: (random, level) => {
    const [animal, baby] = from(random, level, babies);
    return exact(`a baby ${animal} is a`, baby, 9000);
  },
  sounds: (random, level) => {
    const [sound, animal] = from(random, level, sounds);
    return exact(`"${sound}!"`, animal, 7000);
  },
  capitalcity: (random, level) => {
    const [country, city] = from(random, level, capitalCities);
    return exact(`capital of ${country}`, city, 10_000);
  },
  piglatin: (random, level) => {
    const it = word(random, 3, Math.min(8, 3 + Math.floor(level / 3)));
    const start = it.search(/[aeiou]/);
    const answer =
      start === 0
        ? `${it}way`
        : `${it.slice(Math.max(0, start))}${it.slice(0, Math.max(0, start))}ay`;
    return exact(it, answer, 6000 + answer.length * 900);
  },
  leet: (random, level) => {
    let it = "";
    do {
      it = word(random, 4, Math.min(9, 5 + Math.floor(level / 3)));
    } while (it.split("").filter((c) => c in digitLooks).length < 2);
    const shown = it
      .split("")
      .map((c) => digitLooks[c] ?? c)
      .join("");
    return exact(shown, it, 10_000);
  },
  morse: (random, level) => {
    const it = word(random, 3, level < 6 ? 3 : 5);
    const shown = it
      .split("")
      .map((c) => morse[alphabet.indexOf(c)])
      .join("   ");
    return exact(shown, it, 8000 + it.length * 4000);
  },
  nato: (random, level) => {
    const length = Math.min(8, 3 + Math.floor(level / 3));
    const spelled = Array.from({ length }, () => between(random, 0, 25));
    return exact(
      spelled.map((i) => nato[i]).join("  "),
      spelled.map((i) => alphabet.charAt(i)).join(""),
      4000 + length * 1200,
    );
  },
  junk: (random, level) => {
    const it = word(random, 3, Math.min(9, 4 + Math.floor(level / 3)));
    const noise = "0123456789#$%&*?!".split("");
    const shown = it
      .split("")
      .map((c) => c + pick(random, noise))
      .join("");
    return exact(`${pick(random, noise)}${shown}`, it, 9000);
  },
  fingers: (random, level) => {
    let it = "";
    do {
      it = word(random, 3, Math.min(7, 3 + Math.floor(level / 3)));
    } while (it.split("").some((c) => rightKey(c) === undefined));
    return exact(it.split("").map(rightKey).join(""), it, 16_000);
  },
  phone: (random, level) => {
    const it = word(random, 3, level < 6 ? 3 : 5);
    return exact(it.split("").map(tap).join(" "), it, 8000 + it.length * 4000);
  },
  spot: (random, level) => {
    const pair = pick(random, lookalikes);
    const side = between(random, 0, 1);
    const many = pair[side] as string;
    const odd = pair[1 - side] as string;
    const length = Math.min(30, 8 + level * 2);
    const at = between(random, 0, length - 1);
    const shown = Array.from({ length }, (_, i) => (i === at ? odd : many));
    return exact(shown.join(""), odd, 9000);
  },
  absent: (random, level) => {
    const length = Math.min(18, 6 + level);
    const start = between(random, 0, alphabet.length - length);
    const run = alphabet.slice(start, start + length);
    const at = between(random, 1, length - 2);
    return exact(
      `${run.slice(0, at)}${run.slice(at + 1)}`,
      run.charAt(at),
      10_000,
    );
  },
  simon: (random, level) => {
    const length = Math.min(8, 3 + Math.floor(level / 3));
    const shown = Array.from({ length }, () => pick(random, colours));
    return exact(
      shown.join("  "),
      shown.map((it) => it.charAt(0)).join(""),
      7000 + length * 600,
      800 + length * 400,
    );
  },
  rps: (random, level) => {
    const hand = pick(random, hands);
    const lose = level >= 4 && random() < 0.5;
    const answer = lose
      ? hand.beats
      : (hands.find((it) => it.beats === hand.name)?.name as string);
    return exact(`${lose ? "lose to" : "beat"}  ${hand.name}`, answer, 6000);
  },
  crowd: (random, level) => {
    const [wanted, ...others] = shuffled(random, shapes).slice(0, 4) as [
      string,
      ...string[],
    ];
    const size = Math.min(30, 8 + level * 2);
    const count = between(random, 1, Math.floor(size / 2));
    const shown = shuffled(random, [
      ...Array.from({ length: count }, () => wanted),
      ...Array.from({ length: size - count }, () => pick(random, others)),
    ]);
    return exact(
      `count ${wanted} :  ${shown.join(" ")}`,
      String(count),
      7000 + count * 700,
    );
  },
  algebra: (random, level) => {
    const [a, b] = shuffled(random, shapes).slice(0, 2) as [string, string];
    const x = between(random, 2, 6 + level);
    const y = between(random, 2, 6 + level);
    return exact(
      `${a} + ${a} = ${2 * x}   ${a} + ${b} = ${x + y}   ${b} = ?`,
      String(y),
      14_000,
    );
  },
  dice: (random, level) => {
    const count = Math.min(8, 2 + Math.floor(level / 3));
    const thrown = Array.from({ length: count }, () => between(random, 1, 6));
    return exact(
      thrown.map((it) => "⚀⚁⚂⚃⚄⚅".charAt(it - 1)).join(" "),
      String(thrown.reduce((a, b) => a + b, 0)),
      5000 + count * 1500,
    );
  },
  coins: (random, level) => {
    const kinds = shuffled(random, [1, 5, 10, 20, 25, 50]).slice(
      0,
      Math.min(4, 2 + Math.floor(level / 5)),
    );
    let total = 0;
    const shown = kinds.map((coin) => {
      const count = between(random, 1, 3 + Math.min(6, Math.floor(level / 3)));
      total += coin * count;
      return `${count} × ${coin}¢`;
    });
    return exact(
      shown.join("  +  "),
      String(total),
      8000 + kinds.length * 3000,
    );
  },
  pieces: (random, level) => {
    const count = Math.min(7, 2 + Math.floor(level / 3));
    const taken = Array.from({ length: count }, () =>
      pick(random, chessPieces),
    );
    return exact(
      taken.map(([sign]) => sign).join(" "),
      String(taken.reduce((sum, [, worth]) => sum + worth, 0)),
      7000 + count * 1500,
    );
  },
  blackjack: (random, level) => {
    const count = Math.min(5, 2 + Math.floor(level / 5));
    const ranks = "A 2 3 4 5 6 7 8 9 10 J Q K".split(" ");
    const hand = Array.from({ length: count }, () => pick(random, ranks));
    let total = hand.reduce(
      (sum, it) => sum + (it === "A" ? 11 : Number(it) || 10),
      0,
    );
    // an ace drops to one rather than go over
    let aces = hand.filter((it) => it === "A").length;
    while (total > 21 && aces > 0) {
      total -= 10;
      aces--;
    }
    return exact(hand.join("  "), String(total), 7000 + count * 1500);
  },
  change: (random, level) => {
    const count = between(random, 1, 2 + Math.min(7, Math.floor(level / 2)));
    const price = between(random, 2, 9 + level);
    const paid = Math.ceil((count * price + 1) / 50) * 50;
    return exact(
      `${count} × ${price} dh,  you pay ${paid} dh,  change?`,
      String(paid - count * price),
      14_000,
    );
  },
  bugfix: (random, level) => {
    const [line, missing] = from(random, level, bugs);
    return exact(line, missing, 9000);
  },
  vim: (random, level) => {
    const [task, keys] = from(random, level, vimKeys);
    return exact(`vim: ${task}`, keys, 8000);
  },
  http: (random, level) => {
    const [code, meaning] = from(random, level, httpCodes);
    return exact(`http ${code}`, meaning, 6000 + meaning.length * 500);
  },
  ports: (random, level) => {
    const [service, port] = from(random, level, ports);
    return exact(`default port of ${service}`, port, 9000);
  },
  bigo: (random, level) => {
    const [what, cost] = from(random, level, complexities);
    return exact(`O( ? )  for ${what}`, cost, 10_000);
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
