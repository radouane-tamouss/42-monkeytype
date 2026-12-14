import { ACTION_IDS } from "@monkeytype/util/action";
import { ARCADE_IDS } from "@monkeytype/util/arcade";

import { actionGames } from "./action-info";
import { arcadeGames, categories, CategoryId } from "./arcade-info";

export type ListedGame = {
  id: string;
  title: string;
  category: CategoryId;
  /** the boards it has: difficulties, or word counts */
  levels?: { id: string; text: string }[];
  /** whether it has a board for today besides the all-time one */
  daily: boolean;
};

const level = (...ids: string[]): { id: string; text: string }[] =>
  ids.map((id) => ({ id, text: id }));

const named = (
  id: string,
  title: string,
  category: CategoryId,
): ListedGame => ({ id, title, category, daily: true });

const games: ListedGame[] = [
  {
    id: "race",
    title: "race",
    category: "action",
    levels: ["10", "25", "50"].map((id) => ({ id, text: `${id} words` })),
    daily: false,
  },
  ...ACTION_IDS.map((id) => named(id, actionGames[id].title, "action")),
  {
    id: "attack",
    title: "attack",
    category: "action",
    levels: level("easy", "normal", "expert"),
    daily: false,
  },
  {
    ...named("nitro", "nitro", "action"),
    levels: level("easy", "normal", "hard"),
  },
  {
    ...named("spelling", "spelling", "words"),
    levels: level("easy", "normal", "hard"),
  },
  named("sprint", "c sprint", "code"),
  named("chain", "chain pop", "action"),
  named("snake", "word snake", "action"),
  named("tower", "word tower", "action"),
  named("sweeper", "word sweeper", "action"),
  named("bomb", "word bomb", "action"),
  named("dungeon", "word dungeon", "action"),
  named("guess", "word guess", "words"),
  named("last-letter", "last letter", "words"),
  named("memory", "word memory", "memory"),
  named("scramble", "word scramble", "words"),
  ...ARCADE_IDS.map((id) =>
    named(id, arcadeGames[id].title, arcadeGames[id].category),
  ),
];

/** The arcade games from this one on get a "new" badge. */
const newFrom = ARCADE_IDS.indexOf("chmod");
const newGames = new Set<string>([...ACTION_IDS, ...ARCADE_IDS.slice(newFrom)]);

export const isNewGame = (id: string): boolean => newGames.has(id);

/** Every game with a leaderboard, in the order of the Play page. */
export const listedGames: ListedGame[] = categories.flatMap((category) =>
  games.filter((it) => it.category === category.id),
);

export const gamesByCategory = categories.map((category) => ({
  ...category,
  games: listedGames.filter((it) => it.category === category.id),
}));
