import {
  AttackDifficulty,
  AttackDifficultySchema,
} from "@monkeytype/schemas/attack";
import { parseWithSchema as parseJsonWithSchema } from "@monkeytype/util/json";
import { z } from "zod";

import * as RedisClient from "../init/redis";

const MAX_RESULTS = 50;
const EXPIRATION_SECONDS = 60 * 60 * 24 * 90; // 90 days

export const AttackLeaderboardEntrySchema = z.object({
  uid: z.string(),
  name: z.string(),
  score: z.number().int().nonnegative(),
  wave: z.number().int().positive(),
  wpm: z.number().nonnegative(),
  acc: z.number().nonnegative().max(100),
  difficulty: AttackDifficultySchema,
  timestamp: z.number().int().nonnegative(),
  ftAvatar: z.string().optional(),
  ftCampus: z.string().optional(),
  ftPromo: z.string().optional(),
  discordAvatar: z.string().optional(),
});

export type AttackLeaderboardEntry = z.infer<
  typeof AttackLeaderboardEntrySchema
>;

export type AttackLeaderboardRow = AttackLeaderboardEntry & {
  rank: number;
};

const scoresNs = "monkeytype:attack-leaderboard:scores";
const resultsNs = "monkeytype:attack-leaderboard:results";

function keys(difficulty: AttackDifficulty): {
  scoresKey: string;
  resultsKey: string;
} {
  return {
    scoresKey: `${scoresNs}:${difficulty}`,
    resultsKey: `${resultsNs}:${difficulty}`,
  };
}

/**
 * Keep the player's best score for a difficulty. Returns 1-based rank, or -1
 * when Redis is down.
 */
export async function submitAttackScore(
  entry: AttackLeaderboardEntry,
): Promise<number> {
  const connection = RedisClient.getConnection();
  if (!connection) return -1;

  const { scoresKey, resultsKey } = keys(entry.difficulty);
  const existing = await connection.hget(resultsKey, entry.uid);
  if (existing !== null) {
    try {
      const previous = parseJsonWithSchema(
        existing,
        AttackLeaderboardEntrySchema,
      );
      if (entry.score <= previous.score) {
        const rank = await connection.zrevrank(scoresKey, entry.uid);
        return rank === null ? -1 : rank + 1;
      }
    } catch {
      // replace a corrupt entry
    }
  }

  const expiration = Math.floor(Date.now() / 1000) + EXPIRATION_SECONDS;
  const rank = await connection.addResult(
    2,
    scoresKey,
    resultsKey,
    MAX_RESULTS,
    expiration,
    entry.uid,
    entry.score,
    JSON.stringify(AttackLeaderboardEntrySchema.parse(entry)),
  );
  return rank === null ? -1 : rank + 1;
}

export async function getAttackLeaderboard(
  difficulty: AttackDifficulty,
  page = 0,
  pageSize = 10,
): Promise<{ entries: AttackLeaderboardRow[]; count: number }> {
  const connection = RedisClient.getConnection();
  if (!connection) return { entries: [], count: 0 };

  const { scoresKey, resultsKey } = keys(difficulty);
  const minRank = page * pageSize;
  const maxRank = minRank + pageSize - 1;

  const [results, , count] = await connection.getResults(
    2,
    scoresKey,
    resultsKey,
    minRank,
    maxRank,
    "false",
    "",
  );

  if (results === undefined) {
    return { entries: [], count: 0 };
  }

  const entries: AttackLeaderboardRow[] = [];
  for (const [index, json] of results.entries()) {
    try {
      const parsed = parseJsonWithSchema(json, AttackLeaderboardEntrySchema);
      entries.push({ ...parsed, rank: minRank + index + 1 });
    } catch {
      // skip corrupt rows
    }
  }

  const total = typeof count === "number" ? count : Number(count);
  return { entries, count: Number.isFinite(total) ? total : 0 };
}

/**
 * Best entry + 1-based rank for a user on a difficulty board, or null if
 * they have no score / Redis is down.
 */
export async function getAttackRank(
  uid: string,
  difficulty: AttackDifficulty,
): Promise<AttackLeaderboardRow | null> {
  const connection = RedisClient.getConnection();
  if (!connection) return null;

  const { scoresKey, resultsKey } = keys(difficulty);
  const [rank, json] = await Promise.all([
    connection.zrevrank(scoresKey, uid),
    connection.hget(resultsKey, uid),
  ]);
  if (rank === null || json === null) return null;

  try {
    const parsed = parseJsonWithSchema(json, AttackLeaderboardEntrySchema);
    return { ...parsed, rank: rank + 1 };
  } catch {
    return null;
  }
}
