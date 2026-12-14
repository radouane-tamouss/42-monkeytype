import type { ActionId } from "@monkeytype/util/action";

import { z } from "zod";

import { submitScore } from "../ape/games";
import { LocalStorageWithSchema } from "../utils/local-storage-with-schema";

const stored = new LocalStorageWithSchema({
  key: "actionBest",
  schema: z.record(z.string(), z.number()),
  fallback: {},
});

export function getActionBest(id: ActionId): number {
  return stored.get()[id] ?? 0;
}

/** Keeps the score if it beats the best one. Returns whether it did. */
export function saveActionBest(id: ActionId, score: number): boolean {
  void submitScore(id, score);
  if (score <= getActionBest(id)) return false;
  stored.set({ ...stored.get(), [id]: score });
  return true;
}
