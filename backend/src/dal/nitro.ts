import {
  NitroBoardEntry,
  NitroDifficulty,
  NitroScope,
} from "@monkeytype/schemas/nitro";
import { Filter } from "mongodb";

import * as db from "../init/db";
import * as UserDAL from "./user";

export type NitroScore = {
  uid: string;
  /** UTC day of the race, like 2026-12-12 */
  day: string;
  difficulty: NitroDifficulty;
  /** the best race of that day */
  distanceM: number;
  wordsDone: number;
  typos: number;
  crashes: number;
  timestamp: number;
  /** when the student last finished a race that day, best or not */
  lastRunAt: number;
};

const BOARD_SIZE = 50;
/** Taken before hiding banned students, so removing them can't empty a board. */
const CANDIDATES = 1000;

function getCollection(): ReturnType<typeof db.collection<NitroScore>> {
  return db.collection<NitroScore>("nitro_scores");
}

export async function createIndicies(): Promise<void> {
  // one best race per student, day and difficulty (it used to be per day)
  await getCollection()
    .dropIndex("uid_1_day_1")
    .catch(() => undefined);
  await getCollection().createIndex(
    { uid: 1, day: 1, difficulty: 1 },
    { unique: true },
  );
  await getCollection().createIndex({ day: 1, difficulty: 1, distanceM: -1 });
}

/** Races from before there were difficulties were all played on hard. */
function level(difficulty: NitroDifficulty): Filter<NitroScore> {
  return difficulty === "hard"
    ? { $or: [{ difficulty }, { difficulty: { $exists: false } }] }
    : { difficulty };
}

export async function getScore(
  uid: string,
  day: string,
  difficulty: NitroDifficulty,
): Promise<NitroScore | null> {
  return await getCollection().findOne({ uid, day, ...level(difficulty) });
}

/**
 * Records a finished race. The day keeps the best one, and when the last race
 * ended is always updated. Returns whether this race is the new best.
 */
export async function saveRun(
  run: Omit<NitroScore, "lastRunAt">,
  previous: NitroScore | null,
): Promise<boolean> {
  const better = previous === null || run.distanceM > previous.distanceM;
  const document: NitroScore = better
    ? { ...run, lastRunAt: run.timestamp }
    : { ...previous, lastRunAt: run.timestamp };
  await getCollection().replaceOne(
    { uid: run.uid, day: run.day, ...level(run.difficulty) },
    document,
    { upsert: true },
  );
  return better;
}

/** Best first. Ties go to whoever got there first. */
export async function getBoard(
  scope: NitroScope,
  day: string,
  uid: string,
  difficulty: NitroDifficulty,
): Promise<{ entries: NitroBoardEntry[]; me: NitroBoardEntry | null }> {
  const scores =
    scope === "daily"
      ? await getCollection()
          .find({ day, ...level(difficulty) })
          .sort({ distanceM: -1, timestamp: 1 })
          .limit(CANDIDATES)
          .toArray()
      : await getCollection()
          .aggregate<NitroScore>([
            { $match: level(difficulty) },
            { $sort: { distanceM: -1, timestamp: 1 } },
            { $group: { _id: "$uid", best: { $first: "$$ROOT" } } },
            { $replaceRoot: { newRoot: "$best" } },
            { $sort: { distanceM: -1, timestamp: 1 } },
            { $limit: CANDIDATES },
          ])
          .toArray();

  const users = await UserDAL.getUsersCollection()
    .find(
      { uid: { $in: scores.map((it) => it.uid) } },
      {
        projection: {
          uid: true,
          name: true,
          banned: true,
          lbOptOut: true,
          ftAvatar: true,
          ftCampus: true,
          ftPromo: true,
        },
      },
    )
    .toArray();
  const byUid = new Map(users.map((it) => [it.uid, it]));

  const ranked: NitroBoardEntry[] = [];
  for (const score of scores) {
    const user = byUid.get(score.uid);
    if (user === undefined || user.banned === true || user.lbOptOut === true) {
      continue;
    }
    ranked.push({
      rank: ranked.length + 1,
      uid: score.uid,
      name: user.name,
      distanceM: score.distanceM,
      wordsDone: score.wordsDone,
      day: score.day,
      ...(user.ftAvatar !== undefined && { ftAvatar: user.ftAvatar }),
      ...(user.ftCampus !== undefined && { ftCampus: user.ftCampus }),
      ...(user.ftPromo !== undefined && { ftPromo: user.ftPromo }),
    });
  }
  return {
    entries: ranked.slice(0, BOARD_SIZE),
    me: ranked.find((it) => it.uid === uid) ?? null,
  };
}
