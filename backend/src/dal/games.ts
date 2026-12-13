import {
  GameBoard,
  GameBoardEntry,
  GameLevel,
  ScoreGame,
} from "@monkeytype/schemas/games";
import { NitroScope } from "@monkeytype/schemas/nitro";

import * as db from "../init/db";
import * as UserDAL from "./user";

export type GameScore = {
  uid: string;
  game: ScoreGame;
  level: GameLevel;
  /** UTC day, like 2026-12-13 */
  day: string;
  score: number;
  accuracy: number;
  timestamp: number;
};

const BOARD_SIZE = 50;
/** Taken before hiding banned students, so removing them can't empty a board. */
const CANDIDATES = 1000;
const BEST_FIRST = { score: -1, accuracy: -1, timestamp: 1 } as const;

function getCollection(): ReturnType<typeof db.collection<GameScore>> {
  return db.collection<GameScore>("game_scores");
}

export async function createIndicies(): Promise<void> {
  await getCollection().createIndex(
    { uid: 1, game: 1, level: 1, day: 1 },
    { unique: true },
  );
  await getCollection().createIndex({ game: 1, level: 1, day: 1, score: -1 });
}

/** The day keeps a student's best game. Returns whether this one is it. */
export async function saveScore(run: GameScore): Promise<boolean> {
  const { uid, game, level, day } = run;
  const previous = await getCollection().findOne({ uid, game, level, day });
  const better =
    previous === null ||
    run.score > previous.score ||
    (run.score === previous.score && run.accuracy > previous.accuracy);
  if (better) {
    await getCollection().replaceOne({ uid, game, level, day }, run, {
      upsert: true,
    });
  }
  return better;
}

export async function getBoard(
  game: ScoreGame,
  level: GameLevel,
  scope: NitroScope,
  day: string,
  uid: string,
): Promise<GameBoard> {
  const scores =
    scope === "daily"
      ? await getCollection()
          .find({ game, level, day })
          .sort(BEST_FIRST)
          .limit(CANDIDATES)
          .toArray()
      : await getCollection()
          .aggregate<GameScore>([
            { $match: { game, level } },
            { $sort: BEST_FIRST },
            { $group: { _id: "$uid", best: { $first: "$$ROOT" } } },
            { $replaceRoot: { newRoot: "$best" } },
            { $sort: BEST_FIRST },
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

  const ranked: GameBoardEntry[] = [];
  for (const score of scores) {
    const user = byUid.get(score.uid);
    if (user === undefined || user.banned === true || user.lbOptOut === true) {
      continue;
    }
    ranked.push({
      rank: ranked.length + 1,
      uid: score.uid,
      name: user.name,
      score: score.score,
      accuracy: score.accuracy,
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
