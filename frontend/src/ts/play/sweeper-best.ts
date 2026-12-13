import { z } from "zod";

import { submitScore } from "../ape/games";
import { LocalStorageWithSchema } from "../utils/local-storage-with-schema";

const stored = new LocalStorageWithSchema({
  key: "sweeperBest",
  schema: z.object({ score: z.number() }),
  fallback: { score: 0 },
});

export function getSweeperBest(): number {
  return stored.get().score;
}

/** Keeps the score if it beats the best one. Returns whether it did. */
export function saveSweeperBest(score: number): boolean {
  void submitScore("sweeper", score);
  if (score <= getSweeperBest()) return false;
  stored.set({ score });
  return true;
}
