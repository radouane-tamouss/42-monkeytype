import { z } from "zod";

import { submitScore } from "../ape/games";
import { LocalStorageWithSchema } from "../utils/local-storage-with-schema";

const stored = new LocalStorageWithSchema({
  key: "lastLetterBest",
  schema: z.object({ score: z.number() }),
  fallback: { score: 0 },
});

export function getLastLetterBest(): number {
  return stored.get().score;
}

/** Keeps the score if it beats the best one. Returns whether it did. */
export function saveLastLetterBest(score: number): boolean {
  void submitScore("last-letter", score);
  if (score <= getLastLetterBest()) return false;
  stored.set({ score });
  return true;
}
