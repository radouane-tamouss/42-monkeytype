import { z } from "zod";

import { submitScore } from "../ape/games";
import { LocalStorageWithSchema } from "../utils/local-storage-with-schema";

const stored = new LocalStorageWithSchema({
  key: "chainBest",
  schema: z.object({ score: z.number() }),
  fallback: { score: 0 },
});

export function getChainBest(): number {
  return stored.get().score;
}

/** Keeps the score if it beats the best one. Returns whether it did. */
export function saveChainBest(score: number): boolean {
  void submitScore("chain", score);
  if (score <= getChainBest()) return false;
  stored.set({ score });
  return true;
}
