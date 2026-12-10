import { RaceWordCount, RaceWordCountSchema } from "@monkeytype/schemas/race";
import { parseWithSchema as parseJsonWithSchema } from "@monkeytype/util/json";
import { z } from "zod";

import * as UserDAL from "../dal/user";
import * as RedisClient from "../init/redis";

const MAX_RESULTS = 50;
const EXPIRATION_SECONDS = 60 * 60 * 24 * 90; // 90 days

const EntrySchema = z.object({
  uid: z.string(),
  name: z.string(),
  wpm: z.number().nonnegative(),
  acc: z.number().nonnegative().max(100),
  words: RaceWordCountSchema,
  timestamp: z.number().int().nonnegative(),
  ftAvatar: z.string().optional(),
  ftCampus: z.string().optional(),
  ftPromo: z.string().optional(),
  discordAvatar: z.string().optional(),
});

type Entry = z.infer<typeof EntrySchema>;
type Row = Entry & { rank: number };

function keys(words: RaceWordCount): {
  scoresKey: string;
  resultsKey: string;
} {
  return {
    scoresKey: `monkeytype:race-leaderboard:scores:${words}`,
    resultsKey: `monkeytype:race-leaderboard:results:${words}`,
  };
}

/**
 * Keeps the player's best speed for a race length. Returns the 1-based rank,
 * or -1 when they are not listed (opted out, below the board, no Redis).
 */
export async function submitRaceScore(
  uid: string,
  run: { words: RaceWordCount; wpm: number; acc: number },
): Promise<number> {
  const connection = RedisClient.getConnection();
  if (!connection) return -1;

  const user = await UserDAL.getPartialUser(uid, "race result", [
    "name",
    "ftAvatar",
    "ftCampus",
    "ftPromo",
    "discordAvatar",
    "lbOptOut",
  ]);
  if (user.lbOptOut === true) return -1;

  const { scoresKey, resultsKey } = keys(run.words);
  const entry: Entry = EntrySchema.parse({
    uid,
    name: user.name,
    ...run,
    timestamp: Date.now(),
    ftAvatar: user.ftAvatar,
    ftCampus: user.ftCampus,
    ftPromo: user.ftPromo,
    discordAvatar: user.discordAvatar,
  });
  // the script only replaces a lower score, and returns null otherwise
  const rank = await connection.addResult(
    2,
    scoresKey,
    resultsKey,
    MAX_RESULTS,
    Math.floor(Date.now() / 1000) + EXPIRATION_SECONDS,
    uid,
    entry.wpm,
    JSON.stringify(entry),
  );
  if (rank !== null) return rank + 1;
  const current = await connection.zrevrank(scoresKey, uid);
  return current === null ? -1 : current + 1;
}

export async function getRaceLeaderboard(
  words: RaceWordCount,
  page: number,
  pageSize: number,
): Promise<{ entries: Row[]; count: number }> {
  const connection = RedisClient.getConnection();
  if (!connection) return { entries: [], count: 0 };

  const { scoresKey, resultsKey } = keys(words);
  const minRank = page * pageSize;
  const [results, , count] = await connection.getResults(
    2,
    scoresKey,
    resultsKey,
    minRank,
    minRank + pageSize - 1,
    "false",
    "",
  );

  const entries: Row[] = [];
  for (const [index, json] of (results ?? []).entries()) {
    try {
      const parsed = parseJsonWithSchema(json, EntrySchema);
      entries.push({ ...parsed, rank: minRank + index + 1 });
    } catch {
      // skip corrupt rows
    }
  }

  const total = Number(count);
  return { entries, count: Number.isFinite(total) ? total : 0 };
}

export async function getRaceRank(
  uid: string,
  words: RaceWordCount,
): Promise<Row | null> {
  const connection = RedisClient.getConnection();
  if (!connection) return null;

  const { scoresKey, resultsKey } = keys(words);
  const [rank, json] = await Promise.all([
    connection.zrevrank(scoresKey, uid),
    connection.hget(resultsKey, uid),
  ]);
  if (rank === null || json === null) return null;

  try {
    return { ...parseJsonWithSchema(json, EntrySchema), rank: rank + 1 };
  } catch {
    return null;
  }
}
