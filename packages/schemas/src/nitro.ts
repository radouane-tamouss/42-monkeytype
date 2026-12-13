import { z } from "zod";

export const NitroDifficultySchema = z.enum(["easy", "normal", "hard"]);
export type NitroDifficulty = z.infer<typeof NitroDifficultySchema>;

export const NitroScopeSchema = z.enum(["daily", "alltime"]);
export type NitroScope = z.infer<typeof NitroScopeSchema>;

/** A finished race: every key pressed. The server knows the race's seed. */
export const NitroRunSchema = z.object({
  keys: z
    .array(
      z.object({
        t: z.number().int().nonnegative().max(60_000),
        c: z.string().length(1),
      }),
    )
    .max(1500),
});
export type NitroRun = z.infer<typeof NitroRunSchema>;

export const NitroBoardEntrySchema = z.object({
  rank: z.number().int().positive(),
  uid: z.string(),
  name: z.string(),
  distanceM: z.number().int().nonnegative(),
  wordsDone: z.number().int().nonnegative(),
  day: z.string(),
  ftAvatar: z.string().optional(),
  ftCampus: z.string().optional(),
  ftPromo: z.string().optional(),
});
export type NitroBoardEntry = z.infer<typeof NitroBoardEntrySchema>;

export type NitroBoard = {
  day: string;
  difficulty: NitroDifficulty;
  entries: NitroBoardEntry[];
  me: NitroBoardEntry | null;
};

export type NitroStart = {
  day: string;
  difficulty: NitroDifficulty;
  /** this race's own road: its words and traffic */
  seed: number;
  /** the student's best distance today, if they raced */
  bestM: number | null;
};

export type NitroRunResult = {
  distanceM: number;
  wordsDone: number;
  typos: number;
  crashes: number;
  bestM: number;
  newBest: boolean;
  rank: number | null;
};
