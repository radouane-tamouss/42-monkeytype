import { z } from "zod";

import { submitScore } from "../ape/games";
import { LocalStorageWithSchema } from "../utils/local-storage-with-schema";

const stored = new LocalStorageWithSchema({
  key: "scrambleBest",
  schema: z.object({ score: z.number() }),
  fallback: { score: 0 },
});

export function getScrambleBest(): number {
  return stored.get().score;
}

/** Keeps the score if it beats the best one. Returns whether it did. */
export function saveScrambleBest(score: number): boolean {
  void submitScore("scramble", score);
  if (score <= getScrambleBest()) return false;
  stored.set({ score });
  return true;
}
