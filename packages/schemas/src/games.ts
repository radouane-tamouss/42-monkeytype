import { z } from "zod";

/** The small games that share one leaderboard shape. */
export const ScoreGameSchema = z.enum(["spelling", "sprint"]);
export type ScoreGame = z.infer<typeof ScoreGameSchema>;

/** C sprint has one level, normal. */
export const GameLevelSchema = z.enum(["easy", "normal", "hard"]);
export type GameLevel = z.infer<typeof GameLevelSchema>;

/** A finished game. The server replays it on the seed it gave out. */
export const SpellingRunSchema = z.object({
  answers: z.array(z.string().max(30)).min(1).max(1000),
});
export const SprintRunSchema = z.object({
  keys: z
    .array(
      z.object({
        t: z.number().int().nonnegative().max(60_000),
        c: z.string().length(1),
      }),
    )
    .max(2000),
});

export type GameStart = { seed: number };

export type GameBoardEntry = {
  rank: number;
  uid: string;
  name: string;
  /** words spelled, or words per minute */
  score: number;
  accuracy: number;
  day: string;
  ftAvatar?: string;
  ftCampus?: string;
  ftPromo?: string;
};

export type GameBoard = {
  entries: GameBoardEntry[];
  me: GameBoardEntry | null;
};

export type GameRunResult = {
  score: number;
  newBest: boolean;
  rank: number | null;
};
