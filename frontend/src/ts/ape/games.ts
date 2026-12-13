import type {
  GameBoard,
  GameLevel,
  GameRunResult,
  GameStart,
  ScoreGame,
} from "@monkeytype/schemas/games";
import type { NitroScope } from "@monkeytype/schemas/nitro";

import { authenticatedFetch } from "./adapters/authenticated-fetch";

async function post<T>(path: string, body?: unknown): Promise<T | null> {
  return await authenticatedFetch<T>(path, {
    method: "POST",
    body: JSON.stringify(body ?? {}),
  });
}

export async function startGame(
  game: ScoreGame,
  level: GameLevel,
): Promise<GameStart | null> {
  return await post<GameStart>(`/games/${game}/start`, { level });
}

export async function beginGame(game: ScoreGame): Promise<void> {
  await post(`/games/${game}/begin`);
}

/** Sends what was typed, the server works out the score. */
export async function submitGame(
  game: ScoreGame,
  run: { answers: string[] } | { keys: { t: number; c: string }[] },
): Promise<GameRunResult | null> {
  return await post<GameRunResult>(`/games/${game}/run`, run);
}

export async function fetchGameBoard(
  game: ScoreGame,
  scope: NitroScope,
  level: GameLevel,
): Promise<GameBoard | null> {
  return await authenticatedFetch<GameBoard>(
    `/games/${game}/leaderboard?scope=${scope}&level=${level}`,
  );
}
