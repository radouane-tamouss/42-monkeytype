import { z } from "zod";

import { submitScore } from "../ape/games";
import { LocalStorageWithSchema } from "../utils/local-storage-with-schema";

const stored = new LocalStorageWithSchema({
  key: "guessBest",
  schema: z.object({ score: z.number() }),
  fallback: { score: 0 },
});

export function getGuessBest(): number {
  return stored.get().score;
}

/** Keeps the score if it beats the best one. Returns whether it did. */
export function saveGuessBest(score: number): boolean {
  void submitScore("guess", score);
  if (score <= getGuessBest()) return false;
  stored.set({ score });
  return true;
}
