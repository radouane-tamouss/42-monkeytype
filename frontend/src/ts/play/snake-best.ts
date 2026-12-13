import { z } from "zod";

import { submitScore } from "../ape/games";
import { LocalStorageWithSchema } from "../utils/local-storage-with-schema";

const stored = new LocalStorageWithSchema({
  key: "snakeBest",
  schema: z.object({ score: z.number() }),
  fallback: { score: 0 },
});

export function getSnakeBest(): number {
  return stored.get().score;
}

/** Keeps the score if it beats the best one. Returns whether it did. */
export function saveSnakeBest(score: number): boolean {
  void submitScore("snake", score);
  if (score <= getSnakeBest()) return false;
  stored.set({ score });
  return true;
}
