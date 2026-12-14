// what search engines read about each public page.
// No imports: the SEO build script reads this file with plain node.

export const SITE_NAME = "42 Monkeytype";

export type SeoPage = {
  path: string;
  title: string;
  description: string;
};

export const seoPages: SeoPage[] = [
  {
    path: "/play",
    title: "Free Typing Games for 42 Students",
    description:
      "Free typing games for 42 students: racing, word puzzles, snake, tower, dungeon, memory and more. Have fun while you type faster.",
  },
  {
    path: "/play/race",
    title: "Typing Race Game Online",
    description:
      "Free online typing race. Type the words to drive your car and beat computer opponents. Sign in with 42 to play.",
  },
  {
    path: "/play/attack",
    title: "Typing Attack Game, Shoot Words by Typing",
    description:
      "Destroy incoming ships by typing their words in this free typing shooter game. Sign in with 42 to play.",
  },
  {
    path: "/play/nitro",
    title: "Nitro Typing Car Game",
    description:
      "Drive a car by typing: switch lanes, jump the traffic and go as far as you can. A free online typing driving game.",
  },
  {
    path: "/play/spelling",
    title: "Spelling Bee Game Online",
    description:
      "Listen to the word and spell it. A free online spelling bee typing game with three levels.",
  },
  {
    path: "/play/sprint",
    title: "C Typing Practice for Programmers",
    description:
      "Type real C code against the clock. Free typing practice for programmers and 42 students.",
  },
  {
    path: "/play/chain",
    title: "Chain Pop, Word Block Typing Game",
    description:
      "Type a block's word to pop every block of the same colour before the rows reach the top. Free and addictive.",
  },
  {
    path: "/play/action/slice",
    title: "Fruit Slicer Typing Game",
    description:
      "Slice flying fruit by typing its word and dodge the bombs. A free typing game for 42 students.",
  },
  {
    path: "/play/action/zombies",
    title: "Zombie Typing Game",
    description:
      "Shoot the zombies by typing their words before they reach your castle. A free typing game.",
  },
  {
    path: "/play/action/balloons",
    title: "Balloon Pop Typing Game",
    description:
      "Pop every balloon by typing its word before it floats away. A free typing game.",
  },
  {
    path: "/play/snake",
    title: "Typing Snake Game",
    description:
      "The classic snake game played by typing words. Free online, no download.",
  },
  {
    path: "/play/tower",
    title: "Word Tower Stacking Typing Game",
    description:
      "Time your last letter to stack blocks as high as you can. A free online typing and timing game.",
  },
  {
    path: "/play/sweeper",
    title: "Typing Minesweeper Online",
    description:
      "Minesweeper played with your keyboard: type a cell's word to open it. Free online word game.",
  },
  {
    path: "/play/bomb",
    title: "Word Bomb Game Online",
    description:
      "Type a word containing the letters before the bomb explodes. Free word bomb game, play alone.",
  },
  {
    path: "/play/dungeon",
    title: "Typing RPG Dungeon Game",
    description:
      "Fight monsters floor after floor by typing words. A free online typing adventure game.",
  },
  {
    path: "/play/guess",
    title: "Unlimited Word Guess Game",
    description:
      "Guess the hidden five letter word in six tries, then another. Free and unlimited.",
  },
  {
    path: "/play/last-letter",
    title: "Last Letter Word Chain Game",
    description:
      "Each word starts with the last letter of the one before. Beat the clock in this free word chain game.",
  },
  {
    path: "/play/memory",
    title: "Word Memory Game",
    description:
      "Remember the words and type them back in order. A free memory and typing game online.",
  },
  {
    path: "/play/scramble",
    title: "Word Scramble Game Online",
    description:
      "Unscramble the letters before time runs out. Free online word scramble.",
  },
];

/** The page of one of the quick games, which share a screen. */
export function quickGamePage(
  id: string,
  game: { title: string; rule: string },
): SeoPage {
  const name = game.title.replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    path: `/play/arcade/${id}`,
    title: `${name} Typing Game`,
    description: `${game.rule} A free typing game for 42 students.`,
  };
}
