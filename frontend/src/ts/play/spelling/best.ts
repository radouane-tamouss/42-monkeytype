import type { SpellingDifficulty } from "@monkeytype/util/spelling";
import { z } from "zod";

import { LocalStorageWithSchema } from "../../utils/local-storage-with-schema";

const stored = new LocalStorageWithSchema({
  key: "spellingBest",
  schema: z.object({
    easy: z.number(),
    normal: z.number(),
    hard: z.number(),
  }),
  fallback: { easy: 0, normal: 0, hard: 0 },
});

export function getSpellingBest(difficulty: SpellingDifficulty): number {
  return stored.get()[difficulty];
}

/** Keeps the score if it beats the best one. Returns whether it did. */
export function saveSpellingBest(
  difficulty: SpellingDifficulty,
  score: number,
): boolean {
  if (score <= getSpellingBest(difficulty)) return false;
  stored.set({ ...stored.get(), [difficulty]: score });
  return true;
}
