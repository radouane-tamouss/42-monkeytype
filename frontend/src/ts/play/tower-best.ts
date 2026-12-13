import { z } from "zod";

import { submitScore } from "../ape/games";
import { LocalStorageWithSchema } from "../utils/local-storage-with-schema";

const stored = new LocalStorageWithSchema({
  key: "towerBest",
  schema: z.object({ score: z.number() }),
  fallback: { score: 0 },
});

export function getTowerBest(): number {
  return stored.get().score;
}

/** Keeps the score if it beats the best one. Returns whether it did. */
export function saveTowerBest(score: number): boolean {
  void submitScore("tower", score);
  if (score <= getTowerBest()) return false;
  stored.set({ score });
  return true;
}
