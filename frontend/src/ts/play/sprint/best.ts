import { z } from "zod";

import { LocalStorageWithSchema } from "../../utils/local-storage-with-schema";

const stored = new LocalStorageWithSchema({
  key: "sprintBest",
  schema: z.object({ wpm: z.number() }),
  fallback: { wpm: 0 },
});

export function getSprintBest(): number {
  return stored.get().wpm;
}

/** Keeps the speed if it beats the best one. Returns whether it did. */
export function saveSprintBest(wpm: number): boolean {
  if (wpm <= getSprintBest()) return false;
  stored.set({ wpm });
  return true;
}
