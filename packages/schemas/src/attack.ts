import { z } from "zod";

export const AttackDifficultySchema = z.enum(["easy", "normal", "expert"]);
export type AttackDifficulty = z.infer<typeof AttackDifficultySchema>;

export const AttackResultSchema = z.object({
  difficulty: AttackDifficultySchema,
  score: z.number().int().nonnegative().max(1_000_000),
  wave: z.number().int().positive().max(500),
  wpm: z.number().nonnegative().max(500),
  acc: z.number().nonnegative().max(100),
  elapsedMs: z.number().int().positive().max(3_600_000),
});
export type AttackResult = z.infer<typeof AttackResultSchema>;
