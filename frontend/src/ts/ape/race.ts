import type {
  RaceLobby,
  RaceProgress,
  RaceResult,
  RaceRoom,
  RaceWordCount,
} from "@monkeytype/schemas/race";

import { authenticatedFetch } from "./adapters/authenticated-fetch";

export type RaceBoardEntry = {
  uid: string;
  name: string;
  wpm: number;
  acc: number;
  words: RaceWordCount;
  timestamp: number;
  rank: number;
  ftAvatar?: string;
  ftCampus?: string;
  ftPromo?: string;
  discordAvatar?: string;
};

export async function fetchRaceLeaderboard(
  words: string,
  page = 0,
  pageSize = 50,
): Promise<{ entries: RaceBoardEntry[]; count: number }> {
  const data = await authenticatedFetch<{
    entries: RaceBoardEntry[];
    count: number;
  }>(`/race/leaderboard?words=${words}&page=${page}&pageSize=${pageSize}`);
  return data ?? { entries: [], count: 0 };
}

export async function fetchRaceRank(
  words: string,
): Promise<RaceBoardEntry | null> {
  return authenticatedFetch<RaceBoardEntry | null>(`/race/rank?words=${words}`);
}

async function post<T>(path: string, body?: unknown): Promise<T | null> {
  return authenticatedFetch<T>(path, {
    method: "POST",
    body: JSON.stringify(body ?? {}),
  });
}

export async function submitRaceResult(
  run: RaceResult,
): Promise<number | null> {
  const data = await post<{ rank: number }>("/race/result", run);
  return data?.rank ?? null;
}

/** Multiplayer. Every call returns null when the server says no. */
export const raceRooms = {
  lobby: async () => post<RaceLobby>("/race/lobby"),
  create: async (wordCount: RaceWordCount) =>
    post<RaceRoom>("/race/rooms", { wordCount }),
  join: async (code: string) =>
    post<RaceRoom>(`/race/rooms/${encodeURIComponent(code)}/join`),
  start: async (code: string, words: string[]) =>
    post<RaceRoom>(`/race/rooms/${code}/start`, { words }),
  poll: async (code: string, progress: RaceProgress) =>
    post<RaceRoom>(`/race/rooms/${code}/poll`, progress),
  leave: async () => post<null>("/race/leave"),
};
