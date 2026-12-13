import { z } from "zod";

import { submitScore } from "../ape/games";
import { LocalStorageWithSchema } from "../utils/local-storage-with-schema";

const stored = new LocalStorageWithSchema({
  key: "memoryBest",
  schema: z.object({ score: z.number() }),
  fallback: { score: 0 },
});

export function getMemoryBest(): number {
  return stored.get().score;
}

/** Keeps the score if it beats the best one. Returns whether it did. */
export function saveMemoryBest(score: number): boolean {
  void submitScore("memory", score);
  if (score <= getMemoryBest()) return false;
  stored.set({ score });
  return true;
}
