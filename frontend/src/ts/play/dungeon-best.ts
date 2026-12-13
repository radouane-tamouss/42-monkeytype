import { z } from "zod";

import { submitScore } from "../ape/games";
import { LocalStorageWithSchema } from "../utils/local-storage-with-schema";

const stored = new LocalStorageWithSchema({
  key: "dungeonBest",
  schema: z.object({ score: z.number() }),
  fallback: { score: 0 },
});

export function getDungeonBest(): number {
  return stored.get().score;
}

/** Keeps the score if it beats the best one. Returns whether it did. */
export function saveDungeonBest(score: number): boolean {
  void submitScore("dungeon", score);
  if (score <= getDungeonBest()) return false;
  stored.set({ score });
  return true;
}
