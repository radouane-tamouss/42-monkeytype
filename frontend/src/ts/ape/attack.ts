import { authenticatedFetch } from "./adapters/authenticated-fetch";
import type { AttackDifficulty } from "../play/attack/config";

export type AttackBoardEntry = {
  uid: string;
  name: string;
  score: number;
  wave: number;
  wpm: number;
  acc: number;
  difficulty: AttackDifficulty;
  timestamp: number;
  rank: number;
  ftAvatar?: string;
  ftCampus?: string;
  ftPromo?: string;
  discordAvatar?: string;
};

export type AttackRunPayload = {
  difficulty: AttackDifficulty;
  score: number;
  wave: number;
  wpm: number;
  acc: number;
  elapsedMs: number;
};

export type AttackLeaderboardPage = {
  entries: AttackBoardEntry[];
  count: number;
};

export async function fetchAttackLeaderboard(
  difficulty: AttackDifficulty,
  page = 0,
  pageSize = 50,
): Promise<AttackLeaderboardPage> {
  const data = await authenticatedFetch<AttackLeaderboardPage>(
    `/attack/leaderboard?difficulty=${difficulty}&page=${page}&pageSize=${pageSize}`,
  );
  return data ?? { entries: [], count: 0 };
}

export async function fetchAttackRank(
  difficulty: AttackDifficulty,
): Promise<AttackBoardEntry | null> {
  return authenticatedFetch<AttackBoardEntry | null>(
    `/attack/rank?difficulty=${difficulty}`,
  );
}

export async function submitAttackResult(
  run: AttackRunPayload,
): Promise<number | null> {
  const data = await authenticatedFetch<{ rank: number }>("/attack/result", {
    method: "POST",
    body: JSON.stringify(run),
  });
  return data?.rank ?? null;
}
