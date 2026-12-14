import { ACTION_IDS } from "./action";
import { ARCADE_IDS } from "./arcade";

/** Games played in the browser, whose board takes the score it reports. */
export const SCORE_GAMES: readonly string[] = [
  "chain",
  "snake",
  "tower",
  "sweeper",
  "bomb",
  "dungeon",
  "guess",
  "last-letter",
  "memory",
  "scramble",
  ...ACTION_IDS,
  ...ARCADE_IDS,
];

/** No real run gets near this: anything above is made up. */
export const MAX_SCORE = 1_000_000;

export function isScore(score: unknown): score is number {
  return (
    typeof score === "number" &&
    Number.isInteger(score) &&
    score > 0 &&
    score <= MAX_SCORE
  );
}
