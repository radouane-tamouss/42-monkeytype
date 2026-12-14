import { ArcadeId } from "@monkeytype/util/arcade";
import { z } from "zod";

import { submitScore } from "../ape/games";
import { LocalStorageWithSchema } from "../utils/local-storage-with-schema";

export { arcadeGames } from "./arcade-info";
export type { ArcadeInfo } from "./arcade-info";

const stored = new LocalStorageWithSchema({
  key: "arcadeBest",
  schema: z.record(z.string(), z.number()),
  fallback: {},
});

export function getArcadeBest(id: ArcadeId): number {
  return stored.get()[id] ?? 0;
}

/** Keeps the score if it beats the best one. Returns whether it did. */
export function saveArcadeBest(id: ArcadeId, score: number): boolean {
  void submitScore(id, score);
  if (score <= getArcadeBest(id)) return false;
  stored.set({ ...stored.get(), [id]: score });
  return true;
}
