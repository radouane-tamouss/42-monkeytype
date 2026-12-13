// only type imports here: the SEO build script reads this file with plain node
import type { ArcadeId } from "@monkeytype/util/arcade";

import type { FaSolidIcon } from "../types/font-awesome";

export type ArcadeInfo = {
  title: string;
  icon: FaSolidIcon;
  /** on the Play page */
  blurb: string;
  rule: string;
};

export const arcadeGames: Record<ArcadeId, ArcadeInfo> = {
  mirror: {
    title: "mirror words",
    icon: "fa-exchange-alt",
    blurb: "Type every word backwards",
    rule: "Type the word backwards, last letter first.",
  },
  vowels: {
    title: "lost vowels",
    icon: "fa-puzzle-piece",
    blurb: "Fill the missing vowels back in",
    rule: "The vowels are gone. Type the whole word; other everyday words that fit count too.",
  },
  code: {
    title: "secret code",
    icon: "fa-user-secret",
    blurb: "Crack a shifted word",
    rule: "Each letter was moved one forward (a became b). Type the real word.",
  },
  flash: {
    title: "flash words",
    icon: "fa-eye",
    blurb: "See it once, then type it",
    rule: "The word shows for a moment. Type it after it disappears.",
  },
  symbols: {
    title: "symbol storm",
    icon: "fa-terminal",
    blurb: "Type C snippets, symbols and all",
    rule: "Type exactly what you see, spaces and symbols included.",
  },
  math: {
    title: "quick math",
    icon: "fa-calculator",
    blurb: "Sums against the clock",
    rule: "Type the result of the sum.",
  },
  binary: {
    title: "binary",
    icon: "fa-microchip",
    blurb: "Read bits as numbers",
    rule: "Type the decimal value of the binary number. 101 is 5.",
  },
  hex: {
    title: "hex",
    icon: "fa-hashtag",
    blurb: "Read hexadecimal numbers",
    rule: "Type the decimal value of the hexadecimal number. 0x1F is 31.",
  },
  sequence: {
    title: "next number",
    icon: "fa-sort-numeric-up",
    blurb: "Find the pattern",
    rule: "Type the number that comes next.",
  },
  alphabet: {
    title: "alphabetise",
    icon: "fa-sort-alpha-down",
    blurb: "Type the words in ABC order",
    rule: "Type the words in alphabetical order, with a space between them.",
  },
  capitals: {
    title: "shift happens",
    icon: "fa-font",
    blurb: "Type the capitals too",
    rule: "Type the word with exactly the same capital letters.",
  },
  digits: {
    title: "number row",
    icon: "fa-keyboard",
    blurb: "Long numbers, fast",
    rule: "Type the number.",
  },
  pin: {
    title: "number memory",
    icon: "fa-lock",
    blurb: "Remember the code",
    rule: "The number shows for a moment. Type it after it disappears.",
  },
  rewind: {
    title: "rewind",
    icon: "fa-backward",
    blurb: "Words in reverse order",
    rule: "Type the words from last to first, with a space between them.",
  },
  initials: {
    title: "initials",
    icon: "fa-id-badge",
    blurb: "Only the first letters",
    rule: "Type the first letter of each word, as one word.",
  },
  longest: {
    title: "longest word",
    icon: "fa-ruler",
    blurb: "Spot the longest",
    rule: "Type only the longest word.",
  },
  twin: {
    title: "find the twin",
    icon: "fa-clone",
    blurb: "One word is there twice",
    rule: "Type the word that appears twice.",
  },
  gap: {
    title: "one letter",
    icon: "fa-question",
    blurb: "Fill the single gap",
    rule: "Type the one missing letter.",
  },
  double: {
    title: "double tap",
    icon: "fa-copy",
    blurb: "Every letter twice",
    rule: "Type the word with every letter doubled. cat is ccaatt.",
  },
  skipping: {
    title: "every other",
    icon: "fa-shoe-prints",
    blurb: "Skip a letter, keep one",
    rule: "Type the 1st, 3rd, 5th letter and so on.",
  },
  zip: {
    title: "unzip",
    icon: "fa-code-branch",
    blurb: "Two words, mixed",
    rule: "Two words take turns letter by letter. Type the first, a space, then the second.",
  },
  tobinary: {
    title: "to binary",
    icon: "fa-toggle-on",
    blurb: "Turn numbers into bits",
    rule: "Type the number in binary. 5 is 101.",
  },
  tohex: {
    title: "to hex",
    icon: "fa-palette",
    blurb: "Turn numbers into hex",
    rule: "Type the number in hexadecimal. 31 is 1f.",
  },
  roman: {
    title: "roman numbers",
    icon: "fa-landmark",
    blurb: "Read roman numerals",
    rule: "Type the value of the roman numeral. XIV is 14.",
  },
  ascii: {
    title: "ascii",
    icon: "fa-table",
    blurb: "Know your char codes",
    rule: "Type the ASCII code. 'A' is 65, '0' is 48, 'a' is 97.",
  },
  operators: {
    title: "c operators",
    icon: "fa-percent",
    blurb: "Think like the compiler",
    rule: "Type what the C expression gives, with whole numbers.",
  },
  missing: {
    title: "missing number",
    icon: "fa-equals",
    blurb: "Solve for the gap",
    rule: "Type the number the question mark stands for.",
  },
  clock: {
    title: "time travel",
    icon: "fa-clock",
    blurb: "Add minutes to a time",
    rule: "Type the new time as hh:mm.",
  },
  shell: {
    title: "shell master",
    icon: "fa-dollar-sign",
    blurb: "Type the right command",
    rule: "Type the command that does it, without capitals.",
  },
  spellout: {
    title: "spell the number",
    icon: "fa-spell-check",
    blurb: "Numbers into words",
    rule: "Write the number in words, with spaces. 42 is forty two.",
  },
};
