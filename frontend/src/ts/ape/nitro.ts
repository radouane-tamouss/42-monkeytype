import type {
  NitroBoard,
  NitroDifficulty,
  NitroStart,
  NitroRun,
  NitroRunResult,
  NitroScope,
} from "@monkeytype/schemas/nitro";

import { authenticatedFetch } from "./adapters/authenticated-fetch";

/** A new race with its own seed, so each one has different words and traffic. */
export async function startNitroRace(
  difficulty: NitroDifficulty,
): Promise<NitroStart | null> {
  return await authenticatedFetch<NitroStart>("/nitro/start", {
    method: "POST",
    body: JSON.stringify({ difficulty }),
  });
}

/** Tells the server the first key was pressed, so it can time the race. */
export async function beginNitroRace(): Promise<void> {
  await authenticatedFetch<null>("/nitro/begin", { method: "POST" });
}

export async function fetchNitroBoard(
  scope: NitroScope,
  difficulty: NitroDifficulty,
): Promise<NitroBoard | null> {
  return await authenticatedFetch<NitroBoard>(
    `/nitro/leaderboard?scope=${scope}&difficulty=${difficulty}`,
  );
}

/** Sends the keys of a finished race, the server works out the score. */
export async function submitNitroRun(
  run: NitroRun,
): Promise<NitroRunResult | null> {
  return await authenticatedFetch<NitroRunResult>("/nitro/run", {
    method: "POST",
    body: JSON.stringify(run),
  });
}
