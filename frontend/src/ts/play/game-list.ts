import { ARCADE_IDS } from "@monkeytype/util/arcade";

import { arcadeGames } from "./arcade-info";

export type ListedGame = {
  id: string;
  title: string;
  /** the boards it has: difficulties, or word counts */
  levels?: { id: string; text: string }[];
  /** whether it has a board for today besides the all-time one */
  daily: boolean;
};

const level = (...ids: string[]): { id: string; text: string }[] =>
  ids.map((id) => ({ id, text: id }));

const named = (id: string, title: string): ListedGame => ({
  id,
  title,
  daily: true,
});

/** Every game with a leaderboard, in the order of the Play page. */
export const listedGames: ListedGame[] = [
  {
    id: "race",
    title: "race",
    levels: ["10", "25", "50"].map((id) => ({ id, text: `${id} words` })),
    daily: false,
  },
  {
    id: "attack",
    title: "attack",
    levels: level("easy", "normal", "expert"),
    daily: false,
  },
  { ...named("nitro", "nitro"), levels: level("easy", "normal", "hard") },
  { ...named("spelling", "spelling"), levels: level("easy", "normal", "hard") },
  named("sprint", "c sprint"),
  named("chain", "chain pop"),
  named("snake", "word snake"),
  named("tower", "word tower"),
  named("sweeper", "word sweeper"),
  named("bomb", "word bomb"),
  named("dungeon", "word dungeon"),
  named("guess", "word guess"),
  named("last-letter", "last letter"),
  named("memory", "word memory"),
  named("scramble", "word scramble"),
  ...ARCADE_IDS.map((id) => named(id, arcadeGames[id].title)),
];
